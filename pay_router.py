"""聚合收银台二维码 · 极简演示支付路由（不接任何真实支付 SDK）

设计要点：
- 订单仍然只存 shop_orders 一张表：
    * status    —— 履约状态（待支付/已支付/已发货/已完成/已退款），旧逻辑继续用；
    * pay_status—— 资金状态（pending/paid/refunded），聚合收银台专用。
  两者在「确认支付」的同一条原子 UPDATE 里一起改，避免两套订单数据不一致。
- 电脑端下单后拿到 pay_token，拼成 /mobile_cashier.html?order_no=&token= 二维码；
  手机扫码没有登录态，收银台靠 pay_token 鉴权。
- 所有金额都来自数据库商品单价，前端传什么价格都不采信。
"""
import secrets
from datetime import datetime
from typing import Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from db import get_conn, now, gen_pay_token

PAY_PENDING = 'pending'
PAY_PAID = 'paid'
PAY_REFUNDED = 'refunded'
PAY_STATUSES = (PAY_PENDING, PAY_PAID, PAY_REFUNDED)
PAY_CHANNELS = ('wechat', 'alipay')
PAY_CHANNEL_TEXT = {'wechat': '微信支付', 'alipay': '支付宝'}
PAY_STATUS_TEXT = {PAY_PENDING: '待支付', PAY_PAID: '已支付', PAY_REFUNDED: '已退款'}

STATUS_UNPAID = '待支付'
STATUS_PAID = '已支付'
STATUS_REFUNDED = '已退款'


class PayOrderIn(BaseModel):
    """下单入参：与 /api/shop/orders 完全一致（收货信息 + 购物车/单品二选一 + 幂等键）。"""
    receiver_name: str
    receiver_phone: str
    address: str
    cart_item_ids: Optional[list[int]] = None
    product_id: Optional[int] = None
    quantity: Optional[int] = None
    request_id: Optional[str] = None


class PayConfirmIn(BaseModel):
    pay_channel: str


def _money(cents):
    cents = int(cents or 0)
    return ('%.2f' % (cents / 100)).rstrip('0').rstrip('.')


def _token_ok(saved, given):
    """常量时间比较，避免时序侧信道。"""
    if not saved or not given:
        return False
    return secrets.compare_digest(str(saved), str(given))


def _transaction_id(channel):
    """模拟第三方流水号：WX_DEMO_20261202153012AB12CD / ALI_DEMO_…"""
    prefix = 'WX_DEMO_' if channel == 'wechat' else 'ALI_DEMO_'
    return prefix + datetime.now().strftime('%Y%m%d%H%M%S') + secrets.token_hex(3).upper()


def _cashier_path(order_no, token):
    return '/mobile_cashier.html?order_no=%s&token=%s' % (
        quote(str(order_no), safe=''), quote(str(token), safe=''))


def _mask_name(name):
    s = (name or '').strip()
    if not s:
        return ''
    return s[0] + '*' * max(1, len(s) - 1)


def _mask_phone(phone):
    s = ''.join(ch for ch in str(phone or '') if ch.isdigit())
    if len(s) >= 7:
        return s[:3] + '****' + s[-4:]
    return '****' if s else ''


def _status_text(pay_status):
    return PAY_STATUS_TEXT.get(pay_status or PAY_PENDING, '待支付')


def _order_summary(conn, row):
    """收银台展示用：商品摘要 + 明细，不泄露收货全量信息。"""
    items = conn.execute(
        '''SELECT product_name, price, quantity FROM shop_order_items
           WHERE order_id=? ORDER BY id''', (row['id'],)
    ).fetchall()
    lines = [{
        'name': it['product_name'],
        'price_text': _money(it['price']),
        'quantity': it['quantity'],
        'line_total_text': _money((it['price'] or 0) * (it['quantity'] or 0)),
    } for it in items]
    count = sum(int(it['quantity'] or 0) for it in items)
    if not lines:
        summary = '订单商品'
    elif len(lines) == 1:
        summary = '%s × %d' % (lines[0]['name'], lines[0]['quantity'])
    else:
        summary = '%s 等 %d 件' % (lines[0]['name'], count)
    merchant_name = '自营'
    if row['merchant_id']:
        m = conn.execute('SELECT shop_name FROM merchants WHERE id=?', (row['merchant_id'],)).fetchone()
        if m:
            merchant_name = m['shop_name']
    return summary, count, lines, merchant_name


def create_pay_router(*, require_user, require_admin, create_order, order_out):
    """由 main.py 注入现有鉴权依赖与下单/序列化函数，避免与 58KB 的 main.py 循环导入。

    create_order(body, user) -> {'ok': True, 'order': {...}}（已含库存校验与事务）
    order_out(conn, row)     -> 订单前端结构（明细 + 金额文案）
    """
    router = APIRouter(tags=['pay'])

    def _pay_order_out(conn, row, with_items=True):
        d = order_out(conn, row) if with_items else dict(row)
        pay_status = d.get('pay_status') or PAY_PENDING
        if d.get('status') == STATUS_REFUNDED:
            pay_status = PAY_REFUNDED
        d['status_code'] = pay_status
        d['status_text'] = _status_text(pay_status)
        d['pay_channel_text'] = PAY_CHANNEL_TEXT.get(d.get('pay_channel'), '')
        d['amount_cents'] = d.get('amount_cents') or d.get('total_amount') or 0
        if with_items:
            d['amount_text'] = d.get('total_text') or _money(d['amount_cents'])
        else:
            d['amount_text'] = _money(d['amount_cents'])
        token = row['pay_token'] if 'pay_token' in row.keys() else None
        if pay_status == PAY_PENDING and token:
            d['cashier_path'] = _cashier_path(row['order_no'], token)
        else:
            d['cashier_path'] = ''
        return d

    # ---------------- 1. 电脑端创建订单 ----------------
    @router.post('/api/pay/orders')
    def create_pay_order(body: PayOrderIn, user=Depends(require_user)):
        # 复用商城下单：服务端按数据库单价算钱、校验库存、事务内扣减、request_id 幂等
        res = create_order(body, user)
        order = (res or {}).get('order') or {}
        order_no = order.get('order_no')
        if not order_no:
            raise HTTPException(500, '订单创建失败，请稍后重试')

        conn = get_conn()
        try:
            conn.execute('BEGIN IMMEDIATE')
            row = conn.execute('SELECT * FROM shop_orders WHERE order_no=?', (order_no,)).fetchone()
            if not row:
                raise HTTPException(404, '订单不存在')
            token = row['pay_token'] or gen_pay_token()
            amount = row['amount_cents'] or row['total_amount'] or 0
            conn.execute(
                '''UPDATE shop_orders
                      SET pay_token=?, amount_cents=?, total_amount=?
                    WHERE id=?''',
                (token, amount, amount, row['id'])
            )
            conn.commit()
            pay_status = row['pay_status'] if row['pay_status'] in PAY_STATUSES else PAY_PENDING
            if row['status'] == STATUS_REFUNDED:
                pay_status = PAY_REFUNDED
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

        return {
            'ok': True,
            'duplicated': bool((res or {}).get('duplicated')),
            'order_id': row['id'],
            'order_no': order_no,
            'amount_cents': int(amount),
            'amount_text': _money(amount),
            'pay_token': token,
            'status': pay_status,
            'status_text': _status_text(pay_status),
            'cashier_path': _cashier_path(order_no, token),
        }

    # ---------------- 2. 电脑端轮询 / 订单详情（JWT + 归属校验） ----------------
    @router.get('/api/pay/orders/{order_no}')
    def get_pay_order(order_no: str, user=Depends(require_user)):
        conn = get_conn()
        try:
            row = conn.execute('SELECT * FROM shop_orders WHERE order_no=?', (order_no,)).fetchone()
            if not row:
                raise HTTPException(404, '订单不存在')
            if row['user_id'] != user['id']:
                raise HTTPException(403, '无权查看该订单')
            return _pay_order_out(conn, row)
        finally:
            conn.close()

    # ---------------- 3. 手机收银台摘要（token 鉴权，无需 JWT） ----------------
    @router.get('/api/pay/cashier/{order_no}')
    def cashier_summary(order_no: str, token: str = Query('')):
        conn = get_conn()
        try:
            row = conn.execute('SELECT * FROM shop_orders WHERE order_no=?', (order_no,)).fetchone()
            if not row or not _token_ok(row['pay_token'], token):
                raise HTTPException(404, '收银台链接无效或已失效，请回到订单页重新打开')
            pay_status = row['pay_status'] or PAY_PENDING
            if row['status'] == STATUS_REFUNDED:
                pay_status = PAY_REFUNDED
            summary, count, lines, merchant_name = _order_summary(conn, row)
            return {
                'ok': True,
                'order_no': row['order_no'],
                'summary': summary,
                'item_count': count,
                'items': lines,
                'amount_cents': row['amount_cents'] or row['total_amount'] or 0,
                'amount_text': _money(row['amount_cents'] or row['total_amount']),
                'status': pay_status,
                'status_text': _status_text(pay_status),
                'merchant_name': merchant_name,
                'pay_channel': row['pay_channel'] or '',
                'pay_channel_text': PAY_CHANNEL_TEXT.get(row['pay_channel'], ''),
                'transaction_id': row['transaction_id'] or '',
                'paid_at': row['paid_at'] or '',
                'receiver_masked': _mask_name(row['receiver_name']),
                'phone_masked': _mask_phone(row['receiver_phone']),
            }
        finally:
            conn.close()

    # ---------------- 4. 手机端确认模拟支付（token 校验 + 原子更新） ----------------
    @router.post('/api/pay/cashier/{order_no}/confirm')
    def cashier_confirm(order_no: str, body: PayConfirmIn, token: str = Query('')):
        channel = (body.pay_channel or '').strip().lower()
        if channel not in PAY_CHANNELS:
            raise HTTPException(400, '请选择微信支付或支付宝支付')

        conn = get_conn()
        try:
            conn.execute('BEGIN IMMEDIATE')
            row = conn.execute('SELECT * FROM shop_orders WHERE order_no=?', (order_no,)).fetchone()
            if not row or not _token_ok(row['pay_token'], token):
                raise HTTPException(404, '收银台链接无效或已失效')
            if row['status'] == STATUS_REFUNDED or row['pay_status'] == PAY_REFUNDED:
                raise HTTPException(400, '该订单已退款，无需支付')

            ts = now()
            txid = _transaction_id(channel)
            # 单条原子 SQL：只有 pay_status 还是 pending 时才会更新成功，重复点击/并发只会成功一次。
            # 自营订单没有商家后台可发货，沿用旧逻辑支付后直接置「已发货」，买家仍可确认收货。
            cur = conn.execute(
                '''UPDATE shop_orders
                      SET pay_status='paid',
                          status=CASE WHEN merchant_id IS NULL THEN '已发货' ELSE '已支付' END,
                          shipped_at=CASE WHEN merchant_id IS NULL THEN ? ELSE shipped_at END,
                          pay_channel=?, transaction_id=?, paid_at=?
                    WHERE order_no=? AND pay_token=? AND pay_status='pending' ''',
                (ts, channel, txid, ts, order_no, row['pay_token'])
            )
            if cur.rowcount == 1:
                conn.commit()
                return {
                    'ok': True,
                    'already_paid': False,
                    'order_no': order_no,
                    'amount_cents': row['amount_cents'] or row['total_amount'] or 0,
                    'amount_text': _money(row['amount_cents'] or row['total_amount']),
                    'status': PAY_PAID,
                    'status_text': PAY_STATUS_TEXT[PAY_PAID],
                    'pay_channel': channel,
                    'pay_channel_text': PAY_CHANNEL_TEXT[channel],
                    'transaction_id': txid,
                    'paid_at': ts,
                }

            # 影响行数为 0：可能已被支付（重复提交），或状态异常
            latest = conn.execute('SELECT * FROM shop_orders WHERE order_no=?', (order_no,)).fetchone()
            conn.commit()
            if latest and latest['pay_status'] == PAY_PAID:
                return {
                    'ok': True,
                    'already_paid': True,
                    'message': '该订单已完成支付，无需重复付款',
                    'order_no': order_no,
                    'amount_text': _money(latest['amount_cents'] or latest['total_amount']),
                    'status': PAY_PAID,
                    'status_text': PAY_STATUS_TEXT[PAY_PAID],
                    'pay_channel': latest['pay_channel'] or '',
                    'pay_channel_text': PAY_CHANNEL_TEXT.get(latest['pay_channel'], ''),
                    'transaction_id': latest['transaction_id'] or '',
                    'paid_at': latest['paid_at'] or '',
                }
            raise HTTPException(400, '订单当前状态不可支付')
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    # ---------------- 5. 我的订单（JWT） ----------------
    @router.get('/api/pay/my-orders')
    def my_pay_orders(user=Depends(require_user)):
        conn = get_conn()
        try:
            rows = conn.execute(
                'SELECT * FROM shop_orders WHERE user_id=? '
                'ORDER BY created_at DESC, id DESC LIMIT 100',
                (user['id'],)
            ).fetchall()
            return {'items': [_pay_order_out(conn, r) for r in rows]}
        finally:
            conn.close()

    # ---------------- 6. 后台订单管理与模拟退款（X-Admin-Key） ----------------
    @router.get('/api/pay/admin/orders')
    def admin_pay_orders(status: str = Query(''), pay_channel: str = Query(''),
                         order_no: str = Query(''), _=Depends(require_admin)):
        sql = ('SELECT o.*, u.account AS user_account, u.name AS user_name '
               'FROM shop_orders o LEFT JOIN users u ON u.id = o.user_id WHERE 1=1')
        args = []
        if status:
            if status in PAY_STATUSES:
                sql += ' AND o.pay_status=?'
            else:
                sql += ' AND o.status=?'
            args.append(status)
        if pay_channel:
            sql += ' AND o.pay_channel=?'
            args.append(pay_channel)
        if order_no:
            sql += ' AND o.order_no LIKE ?'
            args.append('%' + order_no.strip() + '%')
        sql += ' ORDER BY o.id DESC LIMIT 200'

        conn = get_conn()
        try:
            rows = conn.execute(sql, args).fetchall()
            items = []
            for r in rows:
                d = _pay_order_out(conn, r)
                d['user_account'] = r['user_account'] or ''
                d['user_name'] = r['user_name'] or ''
                items.append(d)
            counts = {st: conn.execute(
                'SELECT COUNT(*) c FROM shop_orders WHERE pay_status=?', (st,)
            ).fetchone()['c'] for st in PAY_STATUSES}
            return {'items': items, 'counts': counts}
        finally:
            conn.close()

    @router.post('/api/pay/admin/orders/{order_no}/refund')
    def admin_refund_order(order_no: str, _=Depends(require_admin)):
        conn = get_conn()
        try:
            conn.execute('BEGIN IMMEDIATE')
            row = conn.execute('SELECT * FROM shop_orders WHERE order_no=?', (order_no,)).fetchone()
            if not row:
                raise HTTPException(404, '订单不存在')
            if row['status'] == STATUS_REFUNDED or row['pay_status'] == PAY_REFUNDED:
                return {'ok': True, 'already_refunded': True, 'message': '该订单已退款'}
            cur = conn.execute(
                "UPDATE shop_orders SET pay_status='refunded', status=? "
                "WHERE order_no=? AND pay_status='paid'",
                (STATUS_REFUNDED, order_no)
            )
            if cur.rowcount != 1:
                raise HTTPException(400, '只有已支付的订单可以退款')
            conn.commit()
            latest = conn.execute('SELECT * FROM shop_orders WHERE order_no=?', (order_no,)).fetchone()
            return {'ok': True, 'order': _pay_order_out(conn, latest)}
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    return router
