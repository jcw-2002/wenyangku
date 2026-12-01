"""陶泥纹创数字平台后端 · FastAPI 应用

启动：uvicorn main:app --host 0.0.0.0 --port 8000
同时托管前端静态站点（同域 /api 调用）。
"""
import os
import json
import uuid
import mimetypes
mimetypes.add_type('image/webp', '.webp')
import jwt
from datetime import datetime, timedelta
from fastapi import FastAPI, Request, Depends, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from typing import Optional

from db import init_db, get_conn, now, now_utc_iso, gen_order_no
from pay_router import create_pay_router

SECRET = os.environ.get('WX_SECRET', 'wenxuge-secret-2026')
ALGO = 'HS256'
TOKEN_EXP = timedelta(days=7)
ADMIN_KEY = os.environ.get('WX_ADMIN_KEY', 'wenxuge-admin-2026')

ROOT = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.environ.get('WX_FRONTEND') or os.path.join(ROOT, 'dist')
# 上传图片直接落到前端目录的 uploads/，由同一个 StaticFiles 挂载对外提供 /uploads/xxx
UPLOAD_DIR = os.path.join(FRONTEND_DIR, 'uploads')
if not os.path.isdir(FRONTEND_DIR):
    raise RuntimeError(
        '未找到前端产物目录：%s\n请先运行  python scripts/build_dist.py  生成 dist/，'
        '或用环境变量 WX_FRONTEND 指定前端目录。' % FRONTEND_DIR
    )

if not os.environ.get('WX_SECRET'):
    print('[warn] 正在使用内置默认 JWT 密钥，生产环境请设置环境变量 WX_SECRET（建议 ≥32 字符随机串）')
if not os.environ.get('WX_ADMIN_KEY'):
    print('[warn] 正在使用内置默认管理员密钥，生产环境请设置环境变量 WX_ADMIN_KEY')

init_db()

app = FastAPI(title='陶泥纹创数字平台 API')
app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'], allow_credentials=True,
    allow_methods=['*'], allow_headers=['*'],
)

security = HTTPBearer(auto_error=False)
pwd_ctx = __import__('passlib.context', fromlist=['CryptContext']).CryptContext(schemes=['pbkdf2_sha256'])


# ---------------- 鉴权依赖 ----------------
def get_current_user(cred: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    if not cred:
        return None
    try:
        payload = jwt.decode(cred.credentials, SECRET, algorithms=[ALGO])
        uid = payload.get('uid')
        if uid is None:
            return None
        conn = get_conn(); row = conn.execute('SELECT id,account,name,role FROM users WHERE id=?', (uid,)).fetchone(); conn.close()
        if not row:
            return None
        # 每次请求都从数据库读最新 role：管理员审核通过后，前端刷新即可获得商家权限
        return {'id': row['id'], 'account': row['account'], 'name': row['name'], 'role': row['role']}
    except Exception:
        return None


def require_user(user=Depends(get_current_user)):
    if not user:
        raise HTTPException(status_code=401, detail='请先登录')
    return user


def require_merchant(user=Depends(require_user)):
    if user.get('role') != 'merchant':
        raise HTTPException(status_code=403, detail='请先完成商家入驻并通过审核')
    return user


def _my_merchant(conn, uid):
    return conn.execute('SELECT * FROM merchants WHERE user_id=?', (uid,)).fetchone()


def require_admin(request: Request):
    key = request.headers.get('X-Admin-Key', '')
    if key != ADMIN_KEY:
        raise HTTPException(status_code=403, detail='管理员密钥错误')
    return True


# ---------------- 请求模型 ----------------
class AuthIn(BaseModel):
    account: str
    password: str
    name: Optional[str] = None


class ConsultIn(BaseModel):
    name: Optional[str] = None
    contact: Optional[str] = None
    message: str


class CustomIn(BaseModel):
    name: str
    contact: str
    usage: Optional[str] = None
    style: Optional[str] = None
    requirement: str


class OrderIn(BaseModel):
    pattern_id: str
    contact: Optional[str] = None


class CommentIn(BaseModel):
    product_id: str
    content: str
    parent_id: Optional[int] = None
    rating: Optional[int] = 5
    images: Optional[list[str]] = None


class SuggestionIn(BaseModel):
    product_id: str
    title: str
    content: str


class SuggestionStatusIn(BaseModel):
    status: str
    reply: Optional[str] = None


class MerchantApplyIn(BaseModel):
    shop_name: str
    logo: Optional[str] = None
    phone: Optional[str] = None
    intro: Optional[str] = None


class MerchantReviewIn(BaseModel):
    reason: Optional[str] = None


class ProductIn(BaseModel):
    name: str
    price: int  # 分
    stock: int = 0
    images: Optional[list[str]] = None
    description: Optional[str] = None
    unit: Optional[str] = '/件'
    category: Optional[str] = None
    sub_category: Optional[str] = None
    craft: Optional[str] = None
    spec: Optional[str] = None


class ProductStatusIn(BaseModel):
    status: str


class CartIn(BaseModel):
    product_id: int
    quantity: int = 1


class CartUpdateIn(BaseModel):
    quantity: Optional[int] = None
    selected: Optional[bool] = None


class CartSelectIn(BaseModel):
    ids: list[int]
    selected: bool = True


class ShopOrderIn(BaseModel):
    receiver_name: str
    receiver_phone: str
    address: str
    # 二选一：购物车条目 ID 列表（勾选结算），或直接商品 + 数量（详情页立即购买）
    cart_item_ids: Optional[list[int]] = None
    product_id: Optional[int] = None
    quantity: Optional[int] = None
    # 幂等键：同一次提交重复请求只生成一张订单
    request_id: Optional[str] = None


def _money(cents):
    """分 → 展示用字符串：4550 → '45.5'。"""
    cents = int(cents or 0)
    return ('%.2f' % (cents / 100)).rstrip('0').rstrip('.')


def _clean_images(images):
    """只保留非空字符串，最多 3 张；支持相对路径 /uploads/xxx 和外部 URL。"""
    if not images:
        return []
    cleaned = [str(x).strip() for x in images if str(x).strip()]
    if len(cleaned) > 3:
        raise HTTPException(400, '商品图片最多 3 张')
    for url in cleaned:
        if len(url) > 500:
            raise HTTPException(400, '图片地址过长')
    return cleaned


def _clean_comment_images(images):
    """评论配图：最多 3 张，只保留非空字符串。"""
    if not images:
        return []
    cleaned = [str(x).strip() for x in images if str(x).strip()]
    if len(cleaned) > 3:
        raise HTTPException(400, '评论图片最多 3 张')
    for url in cleaned:
        if len(url) > 500:
            raise HTTPException(400, '图片地址过长')
    return cleaned


def _product_out(row):
    """DB 行 → 前端结构：images 解析为数组，price 保持分，另给 price_text。"""
    d = dict(row)
    try:
        imgs = json.loads(d.get('images') or '[]')
    except Exception:
        imgs = []
    if not imgs and d.get('image'):
        imgs = [d['image']]
    d['images'] = imgs
    d['price_text'] = _money(d.get('price'))
    return d


# ---------------- 账号 ----------------
@app.post('/api/auth/register')
def register(body: AuthIn):
    account = body.account.strip()
    if len(account) < 3:
        raise HTTPException(400, '账号至少 3 个字符')
    if len(body.password) < 6:
        raise HTTPException(400, '密码至少 6 位')
    conn = get_conn()
    if conn.execute('SELECT 1 FROM users WHERE account=?', (account,)).fetchone():
        conn.close()
        raise HTTPException(400, '该账号已注册，请直接登录')
    name = body.name.strip() if body.name else account
    h = pwd_ctx.hash(body.password)
    cur = conn.execute('INSERT INTO users(account,password,name,created_at) VALUES(?,?,?,?)',
                       (account, h, name, now()))
    uid = cur.lastrowid
    conn.commit(); conn.close()
    token = jwt.encode({'uid': uid, 'exp': datetime.utcnow() + TOKEN_EXP}, SECRET, algorithm=ALGO)
    return {'token': token, 'user': {'id': uid, 'account': account, 'name': name, 'role': 'buyer'}}


@app.post('/api/auth/login')
def login(body: AuthIn):
    conn = get_conn()
    row = conn.execute('SELECT * FROM users WHERE account=?', (body.account.strip(),)).fetchone()
    conn.close()
    if not row or not pwd_ctx.verify(body.password, row['password']):
        raise HTTPException(401, '账号或密码错误')
    token = jwt.encode({'uid': row['id'], 'exp': datetime.utcnow() + TOKEN_EXP}, SECRET, algorithm=ALGO)
    return {'token': token, 'user': {'id': row['id'], 'account': row['account'], 'name': row['name'], 'role': row['role']}}


@app.get('/api/auth/me')
def me(user=Depends(get_current_user)):
    if not user:
        return {'user': None}
    return {'user': user}


# ---------------- 纹样数据 API ----------------
@app.get('/api/patterns')
def list_patterns(cat: Optional[str] = None, q: Optional[str] = None):
    conn = get_conn()
    sql = 'SELECT * FROM patterns'
    args = []
    where = []
    if cat:
        where.append('cat=?'); args.append(cat)
    if q:
        where.append('(name LIKE ? OR meaning LIKE ? OR tags LIKE ? OR ethnic LIKE ?)')
        like = f'%{q}%'
        args += [like, like, like, like]
    if where:
        sql += ' WHERE ' + ' AND '.join(where)
    rows = conn.execute(sql, args).fetchall()
    conn.close()
    return {'items': [dict(r) for r in rows]}


@app.get('/api/patterns/{pid}')
def get_pattern(pid: str):
    conn = get_conn()
    row = conn.execute('SELECT * FROM patterns WHERE id=?', (pid,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, '纹样不存在')
    return dict(row)


# ---------------- 咨询留言 ----------------
@app.post('/api/consult')
def create_consult(body: ConsultIn, user=Depends(get_current_user)):
    conn = get_conn()
    uid = user['id'] if user else None
    conn.execute('INSERT INTO consults(user_id,name,contact,message,created_at) VALUES(?,?,?,?,?)',
                 (uid, body.name or (user['name'] if user else '访客'), body.contact or '', body.message, now()))
    conn.commit(); conn.close()
    return {'ok': True}


# ---------------- 商品评论 ----------------
COMMENT_SELECT = '''SELECT c.id, c.product_id, c.parent_id, c.user_id, c.content, c.created_at,
                           c.rating, c.images, c.is_verified, c.helpful_count, c.is_pinned,
                           c.order_item_id,
                           COALESCE(NULLIF(u.name, ''), '用户') AS user_name,
                           EXISTS(SELECT 1 FROM comment_helpful h
                                  WHERE h.comment_id = c.id AND h.user_id = ?) AS is_helpful
                    FROM comments c LEFT JOIN users u ON u.id = c.user_id'''


def _comment_out(row, uid):
    d = dict(row)
    try:
        d['images'] = json.loads(d.get('images') or '[]')
    except Exception:
        d['images'] = []
    d['is_mine'] = bool(uid and d['user_id'] == uid)
    d['is_helpful'] = bool(d.get('is_helpful'))
    d['is_verified'] = 1 if d.get('is_verified') else 0
    d['is_pinned'] = 1 if d.get('is_pinned') else 0
    d.pop('user_id', None)
    return d


def _product_merchant_id(conn, product_id):
    try:
        pid = int(product_id)
    except (TypeError, ValueError):
        return None
    row = conn.execute('SELECT merchant_id FROM products WHERE id=?', (pid,)).fetchone()
    return row['merchant_id'] if row else None


def _is_my_product(conn, user, product_id):
    """当前用户是否是该商品的商家（用于置顶 / 建议回复）。"""
    if not user or user.get('role') != 'merchant':
        return False
    m = _my_merchant(conn, user['id'])
    if not m:
        return False
    return _product_merchant_id(conn, product_id) == m['id']


@app.get('/api/comments')
def list_comments(product_id: str, user=Depends(get_current_user)):
    """评论列表 + 精选（已购，按有用数给有图加权）+ 商家置顶那条。"""
    uid = user['id'] if user else -1
    conn = get_conn()
    rows = conn.execute(
        COMMENT_SELECT + ' WHERE c.product_id = ? ORDER BY c.id DESC', (uid, product_id)
    ).fetchall()
    items = [_comment_out(r, uid) for r in rows]

    # 精选：只取已购（is_verified=1）的一级评论；有图加权 3 分，再按有用数与时间排
    featured_rows = conn.execute(
        COMMENT_SELECT + ''' WHERE c.product_id = ? AND c.is_verified = 1 AND c.parent_id IS NULL
                              ORDER BY (c.helpful_count
                                        + CASE WHEN COALESCE(c.images,'[]') NOT IN ('', '[]') THEN 3 ELSE 0 END) DESC,
                                       c.helpful_count DESC, c.id DESC
                              LIMIT 5''',
        (uid, product_id)
    ).fetchall()
    featured = [_comment_out(r, uid) for r in featured_rows]

    pinned = next((i for i in items if i['is_pinned']), None)
    is_merchant = _is_my_product(conn, user, product_id)
    conn.close()
    return {'items': items, 'featured': featured, 'pinned': pinned, 'is_merchant': is_merchant}


@app.post('/api/comments')
def create_comment(body: CommentIn, user=Depends(require_user)):
    product_id = (body.product_id or '').strip()
    content = (body.content or '').strip()
    if not product_id:
        raise HTTPException(400, '商品参数不能为空')
    if len(product_id) > 64:
        raise HTTPException(400, '商品参数不合法')
    if not content:
        raise HTTPException(400, '评论内容不能为空')
    if len(content) > 500:
        raise HTTPException(400, '评论内容不能超过 500 字')
    rating = 5 if body.rating is None else int(body.rating)
    if rating < 1 or rating > 5:
        raise HTTPException(400, '评分只能是 1~5 星')
    images = _clean_comment_images(body.images)

    conn = get_conn()
    conn.execute('BEGIN IMMEDIATE')
    try:
        if body.parent_id is not None:
            parent = conn.execute('SELECT product_id FROM comments WHERE id=?', (body.parent_id,)).fetchone()
            if not parent or parent['product_id'] != product_id:
                raise HTTPException(400, '回复的评论不存在或不属于该商品')

        # 是否已购：不信前端，服务端查该用户是否有含此商品的「已完成」订单
        is_verified = 0
        order_item_id = None
        if body.parent_id is None:
            try:
                pid_int = int(product_id)
            except (TypeError, ValueError):
                pid_int = None
            if pid_int is not None:
                hit = conn.execute(
                    '''SELECT oi.id FROM shop_order_items oi
                       JOIN shop_orders o ON o.id = oi.order_id
                       WHERE o.user_id=? AND oi.product_id=? AND o.status='已完成' AND oi.reviewed=0
                       ORDER BY oi.id LIMIT 1''',
                    (user['id'], pid_int)
                ).fetchone()
                if hit:
                    is_verified = 1
                    order_item_id = hit['id']

        cur = conn.execute(
            '''INSERT INTO comments
               (product_id,user_id,parent_id,content,rating,images,is_verified,order_item_id,created_at)
               VALUES(?,?,?,?,?,?,?,?,?)''',
            (product_id, user['id'], body.parent_id, content, rating,
             json.dumps(images, ensure_ascii=False), is_verified, order_item_id, now_utc_iso())
        )
        comment_id = cur.lastrowid
        if order_item_id:
            # 同一订单条目只允许评价一次
            conn.execute('UPDATE shop_order_items SET reviewed=1 WHERE id=?', (order_item_id,))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'id': comment_id, 'is_verified': is_verified}


@app.post('/api/comments/{comment_id}/helpful')
def toggle_comment_helpful(comment_id: int, user=Depends(require_user)):
    """「有用」一人一次：再点一次取消，计数同步减一。"""
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        row = conn.execute('SELECT id FROM comments WHERE id=?', (comment_id,)).fetchone()
        if not row:
            raise HTTPException(404, '评论不存在')
        exist = conn.execute(
            'SELECT id FROM comment_helpful WHERE comment_id=? AND user_id=?', (comment_id, user['id'])
        ).fetchone()
        if exist:
            conn.execute('DELETE FROM comment_helpful WHERE id=?', (exist['id'],))
            conn.execute('UPDATE comments SET helpful_count=MAX(0, helpful_count-1) WHERE id=?', (comment_id,))
            helpful = False
        else:
            conn.execute(
                'INSERT INTO comment_helpful(comment_id,user_id,created_at) VALUES(?,?,?)',
                (comment_id, user['id'], now())
            )
            conn.execute('UPDATE comments SET helpful_count=helpful_count+1 WHERE id=?', (comment_id,))
            helpful = True
        count = conn.execute('SELECT helpful_count FROM comments WHERE id=?', (comment_id,)).fetchone()['helpful_count']
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'helpful': helpful, 'helpful_count': count}


@app.post('/api/comments/{comment_id}/pin')
def toggle_comment_pin(comment_id: int, user=Depends(require_merchant)):
    """商家置顶：只能置顶自己商品的评论，同商品只保留一条。"""
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        c = conn.execute('SELECT * FROM comments WHERE id=?', (comment_id,)).fetchone()
        if not c:
            raise HTTPException(404, '评论不存在')
        if not _is_my_product(conn, user, c['product_id']):
            raise HTTPException(403, '只能置顶自己商品的评论')
        if c['is_pinned']:
            conn.execute('UPDATE comments SET is_pinned=0 WHERE id=?', (comment_id,))
            pinned = False
        else:
            # 先清零该商品的其它置顶，保证只留一条
            conn.execute('UPDATE comments SET is_pinned=0 WHERE product_id=? AND is_pinned=1',
                         (c['product_id'],))
            conn.execute('UPDATE comments SET is_pinned=1 WHERE id=?', (comment_id,))
            pinned = True
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'pinned': pinned}


@app.delete('/api/comments/{comment_id}')
def delete_comment(comment_id: int, user=Depends(require_user)):
    conn = get_conn()
    row = conn.execute('SELECT user_id FROM comments WHERE id=?', (comment_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, '评论不存在')
    if row['user_id'] != user['id']:
        conn.close()
        raise HTTPException(403, '只能删除自己发表的评论')
    conn.execute('BEGIN IMMEDIATE')
    try:
        # 先删掉子树评论的「有用」记录，避免留下孤儿行
        conn.execute(
            '''WITH RECURSIVE subtree(id) AS (
                   SELECT id FROM comments WHERE id=?
                   UNION ALL
                   SELECT c.id FROM comments c JOIN subtree s ON c.parent_id = s.id
               )
               DELETE FROM comment_helpful WHERE comment_id IN (SELECT id FROM subtree)''',
            (comment_id,)
        )
        before = conn.total_changes
        conn.execute(
            '''WITH RECURSIVE subtree(id) AS (
                   SELECT id FROM comments WHERE id=?
                   UNION ALL
                   SELECT c.id FROM comments c JOIN subtree s ON c.parent_id = s.id
               )
               DELETE FROM comments WHERE id IN (SELECT id FROM subtree)''',
            (comment_id,)
        )
        deleted = conn.total_changes - before
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'deleted': deleted}


# ---------------- 商品改进建议 ----------------
SUGGESTION_STATUSES = ('待回复', '考虑中', '已采纳', '暂不采纳')


@app.get('/api/suggestions')
def list_suggestions(product_id: str, user=Depends(get_current_user)):
    uid = user['id'] if user else -1
    conn = get_conn()
    rows = conn.execute(
        '''SELECT s.id, s.product_id, s.user_id, s.title, s.content, s.status, s.reply,
                  s.votes_count, s.created_at, s.replied_at,
                  COALESCE(NULLIF(u.name, ''), '用户') AS user_name,
                  EXISTS(SELECT 1 FROM suggestion_votes v
                         WHERE v.suggestion_id = s.id AND v.user_id = ?) AS voted
           FROM suggestions s LEFT JOIN users u ON u.id = s.user_id
           WHERE s.product_id = ?
           ORDER BY s.votes_count DESC, s.id DESC''',
        (uid, product_id)
    ).fetchall()
    items = []
    for r in rows:
        d = dict(r)
        d['is_mine'] = bool(user and d['user_id'] == user['id'])
        d['voted'] = bool(d.get('voted'))
        d.pop('user_id', None)
        items.append(d)
    conn.close()
    return {'items': items}


@app.post('/api/suggestions')
def create_suggestion(body: SuggestionIn, user=Depends(require_user)):
    product_id = (body.product_id or '').strip()
    title = (body.title or '').strip()
    content = (body.content or '').strip()
    if not product_id:
        raise HTTPException(400, '商品参数不能为空')
    if len(title) < 2:
        raise HTTPException(400, '建议标题至少 2 个字符')
    if len(title) > 60:
        raise HTTPException(400, '建议标题不能超过 60 个字符')
    if not content:
        raise HTTPException(400, '建议内容不能为空')
    if len(content) > 500:
        raise HTTPException(400, '建议内容不能超过 500 字')
    try:
        pid_int = int(product_id)
    except (TypeError, ValueError):
        raise HTTPException(400, '商品参数不合法')
    conn = get_conn()
    if not conn.execute('SELECT 1 FROM products WHERE id=?', (pid_int,)).fetchone():
        conn.close()
        raise HTTPException(404, '商品不存在')
    cur = conn.execute(
        'INSERT INTO suggestions(product_id,user_id,title,content,status,created_at)'
        " VALUES(?,?,?,?, '待回复', ?)",
        (product_id, user['id'], title, content, now())
    )
    sid = cur.lastrowid
    conn.commit()
    conn.close()
    return {'ok': True, 'id': sid}


@app.post('/api/suggestions/{sid}/vote')
def toggle_suggestion_vote(sid: int, user=Depends(require_user)):
    """「+1 我也想要」一人一次：再点取消。"""
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        row = conn.execute('SELECT id FROM suggestions WHERE id=?', (sid,)).fetchone()
        if not row:
            raise HTTPException(404, '建议不存在')
        exist = conn.execute(
            'SELECT id FROM suggestion_votes WHERE suggestion_id=? AND user_id=?', (sid, user['id'])
        ).fetchone()
        if exist:
            conn.execute('DELETE FROM suggestion_votes WHERE id=?', (exist['id'],))
            conn.execute('UPDATE suggestions SET votes_count=MAX(0, votes_count-1) WHERE id=?', (sid,))
            voted = False
        else:
            conn.execute(
                'INSERT INTO suggestion_votes(suggestion_id,user_id,created_at) VALUES(?,?,?)',
                (sid, user['id'], now())
            )
            conn.execute('UPDATE suggestions SET votes_count=votes_count+1 WHERE id=?', (sid,))
            voted = True
        count = conn.execute('SELECT votes_count FROM suggestions WHERE id=?', (sid,)).fetchone()['votes_count']
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'voted': voted, 'votes_count': count}


@app.get('/api/merchant/suggestions')
def merchant_suggestions(status: Optional[str] = None, user=Depends(require_merchant)):
    conn = get_conn()
    m = _my_merchant(conn, user['id'])
    if not m:
        conn.close()
        raise HTTPException(403, '商家信息不存在')
    sql = '''SELECT s.*, p.name AS product_name
             FROM suggestions s JOIN products p ON CAST(s.product_id AS INTEGER) = p.id
             WHERE p.merchant_id = ?'''
    args = [m['id']]
    if status:
        sql += ' AND s.status = ?'
        args.append(status)
    sql += " ORDER BY CASE s.status WHEN '待回复' THEN 0 WHEN '考虑中' THEN 1 ELSE 2 END, s.votes_count DESC, s.id DESC"
    rows = conn.execute(sql, args).fetchall()
    items = []
    for r in rows:
        d = dict(r)
        d.pop('user_id', None)
        items.append(d)
    counts = {}
    for st in SUGGESTION_STATUSES:
        counts[st] = conn.execute(
            '''SELECT COUNT(*) c FROM suggestions s
               JOIN products p ON CAST(s.product_id AS INTEGER) = p.id
               WHERE p.merchant_id=? AND s.status=?''', (m['id'], st)
        ).fetchone()['c']
    conn.close()
    return {'items': items, 'counts': counts}


@app.post('/api/merchant/suggestions/{sid}/status')
def merchant_update_suggestion(sid: int, body: SuggestionStatusIn, user=Depends(require_merchant)):
    status = (body.status or '').strip()
    if status not in SUGGESTION_STATUSES:
        raise HTTPException(400, '状态只能是：' + ' / '.join(SUGGESTION_STATUSES))
    reply = (body.reply or '').strip()
    if len(reply) > 200:
        raise HTTPException(400, '回复不能超过 200 字')
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        s = conn.execute('SELECT * FROM suggestions WHERE id=?', (sid,)).fetchone()
        if not s:
            raise HTTPException(404, '建议不存在')
        if not _is_my_product(conn, user, s['product_id']):
            raise HTTPException(403, '只能回复自己商品的建议')
        conn.execute(
            'UPDATE suggestions SET status=?, reply=?, replied_at=? WHERE id=?',
            (status, reply, now() if reply else s['replied_at'], sid)
        )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'status': status}


# ---------------- 商家入驻 ----------------
@app.post('/api/merchant/apply')
def apply_merchant(body: MerchantApplyIn, user=Depends(require_user)):
    shop_name = (body.shop_name or '').strip()
    if len(shop_name) < 2:
        raise HTTPException(400, '店铺名至少 2 个字符')
    if len(shop_name) > 40:
        raise HTTPException(400, '店铺名不能超过 40 个字符')
    logo = (body.logo or '').strip()
    phone = (body.phone or '').strip()
    intro = (body.intro or '').strip()
    if len(logo) > 500 or len(phone) > 32 or len(intro) > 500:
        raise HTTPException(400, '资料内容过长')
    conn = get_conn()
    try:
        row = conn.execute('SELECT * FROM merchants WHERE user_id=?', (user['id'],)).fetchone()
        if row and row['status'] == 'approved':
            raise HTTPException(400, '你已经是商家，无需重复申请')
        if row and row['status'] == 'pending':
            raise HTTPException(400, '申请已提交，请等待管理员审核')
        if row:
            # 被拒绝后允许修改资料重新提交
            conn.execute(
                '''UPDATE merchants
                   SET shop_name=?, logo=?, phone=?, intro=?, status='pending',
                       reject_reason=NULL, reviewed_at=NULL, created_at=?
                   WHERE id=?''',
                (shop_name, logo, phone, intro, now(), row['id'])
            )
            mid = row['id']
        else:
            cur = conn.execute(
                '''INSERT INTO merchants(user_id,shop_name,logo,phone,intro,status,created_at)
                   VALUES(?,?,?,?,?, 'pending', ?)''',
                (user['id'], shop_name, logo, phone, intro, now())
            )
            mid = cur.lastrowid
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'merchant_id': mid, 'status': 'pending'}


@app.get('/api/merchant/me')
def merchant_me(user=Depends(require_user)):
    conn = get_conn()
    row = _my_merchant(conn, user['id'])
    count = 0
    if row:
        count = conn.execute('SELECT COUNT(*) c FROM products WHERE merchant_id=?', (row['id'],)).fetchone()['c']
    conn.close()
    return {
        'role': user['role'],
        'merchant': dict(row) if row else None,
        'product_count': count,
    }


# ---------------- 管理员审核商家（沿用 X-Admin-Key） ----------------
@app.get('/api/admin/merchants')
def admin_list_merchants(status: Optional[str] = None, _=Depends(require_admin)):
    conn = get_conn()
    sql = '''SELECT m.*, u.account, u.name AS user_name, u.role
             FROM merchants m LEFT JOIN users u ON u.id = m.user_id'''
    args = []
    if status:
        sql += ' WHERE m.status=?'
        args.append(status)
    sql += " ORDER BY CASE m.status WHEN 'pending' THEN 0 ELSE 1 END, m.id DESC"
    rows = conn.execute(sql, args).fetchall()
    conn.close()
    return {'items': [dict(r) for r in rows]}


@app.post('/api/admin/merchants/{mid}/approve')
def admin_approve_merchant(mid: int, _=Depends(require_admin)):
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        row = conn.execute('SELECT * FROM merchants WHERE id=?', (mid,)).fetchone()
        if not row:
            raise HTTPException(404, '入驻申请不存在')
        conn.execute(
            "UPDATE merchants SET status='approved', reject_reason=NULL, reviewed_at=? WHERE id=?",
            (now(), mid)
        )
        conn.execute("UPDATE users SET role='merchant' WHERE id=?", (row['user_id'],))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'status': 'approved'}


@app.post('/api/admin/merchants/{mid}/reject')
def admin_reject_merchant(mid: int, body: MerchantReviewIn, _=Depends(require_admin)):
    reason = (body.reason or '').strip()[:200]
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        row = conn.execute('SELECT * FROM merchants WHERE id=?', (mid,)).fetchone()
        if not row:
            raise HTTPException(404, '入驻申请不存在')
        if row['status'] == 'approved':
            raise HTTPException(400, '已通过的商家不能直接驳回')
        conn.execute(
            "UPDATE merchants SET status='rejected', reject_reason=?, reviewed_at=? WHERE id=?",
            (reason, now(), mid)
        )
        conn.execute("UPDATE users SET role='buyer' WHERE id=?", (row['user_id'],))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'status': 'rejected'}


# ---------------- 商品：公开列表 / 详情 ----------------
@app.get('/api/products')
def list_products(cat: Optional[str] = None, q: Optional[str] = None,
                  merchant_id: Optional[int] = None, merchant_only: int = 0,
                  limit: int = 200, offset: int = 0):
    limit = max(1, min(limit, 200))
    offset = max(0, offset)
    where = ["p.status='active'"]
    args = []
    if cat:
        where.append('p.category=?')
        args.append(cat)
    if merchant_id:
        where.append('p.merchant_id=?')
        args.append(merchant_id)
    if merchant_only:
        where.append('p.merchant_id IS NOT NULL')
    if q:
        where.append('(p.name LIKE ? OR p.description LIKE ?)')
        like = f'%{q}%'
        args += [like, like]
    conn = get_conn()
    total = conn.execute(
        'SELECT COUNT(*) c FROM products p WHERE ' + ' AND '.join(where), args
    ).fetchone()['c']
    rows = conn.execute(
        '''SELECT p.*, m.shop_name
           FROM products p LEFT JOIN merchants m ON m.id = p.merchant_id
           WHERE ''' + ' AND '.join(where) + ' ORDER BY p.id DESC LIMIT ? OFFSET ?',
        args + [limit, offset]
    ).fetchall()
    conn.close()
    return {'items': [_product_out(r) for r in rows], 'total': total}


@app.get('/api/products/{pid}')
def get_product(pid: int):
    conn = get_conn()
    row = conn.execute(
        '''SELECT p.*, m.shop_name
           FROM products p LEFT JOIN merchants m ON m.id = p.merchant_id
           WHERE p.id=?''', (pid,)
    ).fetchone()
    conn.close()
    if not row or row['status'] != 'active':
        raise HTTPException(404, '商品不存在或已下架')
    return _product_out(row)


# ---------------- 商品：商家后台（只能操作自己的） ----------------
def _validate_product(body: ProductIn):
    name = (body.name or '').strip()
    if not name:
        raise HTTPException(400, '商品名称不能为空')
    if len(name) > 60:
        raise HTTPException(400, '商品名称不能超过 60 个字符')
    if body.price < 0:
        raise HTTPException(400, '价格不能为负数')
    if body.stock < 0:
        raise HTTPException(400, '库存不能为负数')
    desc = (body.description or '').strip()
    if len(desc) > 2000:
        raise HTTPException(400, '商品描述不能超过 2000 个字符')
    images = _clean_images(body.images)
    if not images:
        raise HTTPException(400, '商品至少需要 1 张图片')
    return {
        'name': name,
        'price': int(body.price),
        'stock': int(body.stock),
        'images': images,
        'description': desc,
        'unit': (body.unit or '/件').strip()[:20],
        'category': (body.category or '').strip()[:32],
        'sub_category': (body.sub_category or '').strip()[:32],
        'craft': (body.craft or '').strip()[:64],
        'spec': (body.spec or '').strip()[:64],
    }


def _own_product(conn, pid, merchant_id):
    row = conn.execute('SELECT * FROM products WHERE id=?', (pid,)).fetchone()
    if not row:
        raise HTTPException(404, '商品不存在')
    if row['merchant_id'] != merchant_id:
        raise HTTPException(403, '只能操作自己的商品')
    return row


@app.get('/api/merchant/products')
def merchant_products(user=Depends(require_merchant)):
    conn = get_conn()
    m = _my_merchant(conn, user['id'])
    if not m:
        conn.close()
        raise HTTPException(403, '商家信息不存在')
    rows = conn.execute(
        'SELECT * FROM products WHERE merchant_id=? ORDER BY id DESC', (m['id'],)
    ).fetchall()
    conn.close()
    return {'items': [_product_out(r) for r in rows]}


@app.post('/api/merchant/products')
def create_merchant_product(body: ProductIn, user=Depends(require_merchant)):
    d = _validate_product(body)
    conn = get_conn()
    m = _my_merchant(conn, user['id'])
    if not m:
        conn.close()
        raise HTTPException(403, '商家信息不存在')
    images = json.dumps(d['images'], ensure_ascii=False)
    ts = now()
    cur = conn.execute(
        '''INSERT INTO products
           (merchant_id,name,unit,price,stock,status,image,images,description,
            category,sub_category,craft,spec,created_at,updated_at)
           VALUES (?,?,?,?,?, 'active', ?,?,?,?,?,?,?,?,?)''',
        (m['id'], d['name'], d['unit'], d['price'], d['stock'],
         d['images'][0] if d['images'] else '', images, d['description'],
         d['category'], d['sub_category'], d['craft'], d['spec'], ts, ts)
    )
    pid = cur.lastrowid
    conn.commit()
    conn.close()
    return {'ok': True, 'id': pid, 'status': 'active'}


@app.put('/api/merchant/products/{pid}')
def update_merchant_product(pid: int, body: ProductIn, user=Depends(require_merchant)):
    d = _validate_product(body)
    conn = get_conn()
    m = _my_merchant(conn, user['id'])
    if not m:
        conn.close()
        raise HTTPException(403, '商家信息不存在')
    _own_product(conn, pid, m['id'])
    images = json.dumps(d['images'], ensure_ascii=False)
    conn.execute(
        '''UPDATE products
           SET name=?, unit=?, price=?, stock=?, image=?, images=?, description=?,
               category=?, sub_category=?, craft=?, spec=?, updated_at=?
           WHERE id=? AND merchant_id=?''',
        (d['name'], d['unit'], d['price'], d['stock'],
         d['images'][0] if d['images'] else '', images, d['description'],
         d['category'], d['sub_category'], d['craft'], d['spec'], now(),
         pid, m['id'])
    )
    conn.commit()
    conn.close()
    return {'ok': True, 'id': pid}


@app.post('/api/merchant/products/{pid}/status')
def set_merchant_product_status(pid: int, body: ProductStatusIn, user=Depends(require_merchant)):
    if body.status not in ('active', 'off'):
        raise HTTPException(400, '状态只能是 active 或 off')
    conn = get_conn()
    m = _my_merchant(conn, user['id'])
    if not m:
        conn.close()
        raise HTTPException(403, '商家信息不存在')
    _own_product(conn, pid, m['id'])
    conn.execute(
        'UPDATE products SET status=?, updated_at=? WHERE id=? AND merchant_id=?',
        (body.status, now(), pid, m['id'])
    )
    conn.commit()
    conn.close()
    return {'ok': True, 'status': body.status}


# ---------------- 购物车 ----------------
def _cart_item_out(row):
    """购物车行 → 前端结构：带商品名/单价/库存/店铺名，方便前端按店铺分组。"""
    d = dict(row)
    try:
        imgs = json.loads(d.get('images') or '[]')
    except Exception:
        imgs = []
    if not imgs and d.get('image'):
        imgs = [d['image']]
    d['images'] = imgs
    d['price_text'] = _money(d.get('price'))
    d['merchant_name'] = d.get('shop_name') or '自营'
    d['group_key'] = ('merchant-%d' % d['merchant_id']) if d.get('merchant_id') else 'self'
    stock = d.get('stock') or 0
    d['available'] = (d.get('status') == 'active' and stock > 0)
    d['stock_short'] = stock < (d.get('quantity') or 0)
    d['line_total_text'] = _money((d.get('price') or 0) * (d.get('quantity') or 0))
    return d


CART_SQL = '''SELECT c.id, c.product_id, c.quantity, c.selected,
                     p.name, p.price, p.stock, p.status, p.image, p.images, p.unit,
                     p.merchant_id, m.shop_name
              FROM cart_items c
              JOIN products p ON p.id = c.product_id
              LEFT JOIN merchants m ON m.id = p.merchant_id'''


@app.get('/api/cart')
def cart_list(user=Depends(require_user)):
    conn = get_conn()
    rows = conn.execute(CART_SQL + ' WHERE c.user_id=? ORDER BY c.id DESC', (user['id'],)).fetchall()
    conn.close()
    items = [_cart_item_out(r) for r in rows]
    return {'items': items, 'count': sum(i['quantity'] for i in items)}


@app.post('/api/cart')
def cart_add(body: CartIn, user=Depends(require_user)):
    qty = max(1, int(body.quantity or 1))
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        p = conn.execute('SELECT id, name, stock, status FROM products WHERE id=?', (body.product_id,)).fetchone()
        if not p:
            raise HTTPException(404, '商品不存在')
        if p['status'] != 'active':
            raise HTTPException(400, '商品已下架')
        if (p['stock'] or 0) <= 0:
            raise HTTPException(400, '商品已售罄')
        row = conn.execute(
            'SELECT id, quantity FROM cart_items WHERE user_id=? AND product_id=?',
            (user['id'], body.product_id)
        ).fetchone()
        want = qty + (row['quantity'] if row else 0)
        final = min(p['stock'], want)
        clipped = final < want
        if row:
            conn.execute('UPDATE cart_items SET quantity=?, selected=1, updated_at=? WHERE id=?',
                         (final, now(), row['id']))
            cid = row['id']
        else:
            cur = conn.execute(
                'INSERT INTO cart_items(user_id,product_id,quantity,selected,created_at,updated_at)'
                ' VALUES(?,?,?,1,?,?)',
                (user['id'], body.product_id, final, now(), now())
            )
            cid = cur.lastrowid
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {
        'ok': True, 'id': cid, 'quantity': final, 'clipped': clipped,
        'message': ('库存仅剩 %d 件，已按上限加入' % final) if clipped else ''
    }


@app.put('/api/cart/{cid}')
def cart_update(cid: int, body: CartUpdateIn, user=Depends(require_user)):
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        row = conn.execute(
            'SELECT c.id, c.product_id, c.quantity FROM cart_items c WHERE c.id=? AND c.user_id=?',
            (cid, user['id'])
        ).fetchone()
        if not row:
            raise HTTPException(404, '购物车条目不存在')
        p = conn.execute('SELECT stock, status FROM products WHERE id=?', (row['product_id'],)).fetchone()
        stock = (p['stock'] if p else 0) or 0
        qty = row['quantity']
        clipped = False
        if body.quantity is not None:
            if (p['status'] if p else '') != 'active':
                raise HTTPException(400, '商品已下架')
            if stock <= 0:
                raise HTTPException(400, '商品已售罄')
            want = max(1, int(body.quantity))
            clipped = want > stock
            qty = min(want, stock)
        if body.selected is not None:
            sel = 1 if body.selected else 0
        else:
            sel = None
        if sel is None:
            conn.execute('UPDATE cart_items SET quantity=?, updated_at=? WHERE id=?', (qty, now(), cid))
        else:
            conn.execute('UPDATE cart_items SET quantity=?, selected=?, updated_at=? WHERE id=?',
                         (qty, sel, now(), cid))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'quantity': qty, 'clipped': clipped,
            'message': ('库存仅剩 %d 件，已按上限调整' % qty) if clipped else ''}


@app.delete('/api/cart/{cid}')
def cart_delete(cid: int, user=Depends(require_user)):
    conn = get_conn()
    cur = conn.execute('DELETE FROM cart_items WHERE id=? AND user_id=?', (cid, user['id']))
    conn.commit()
    deleted = cur.rowcount
    conn.close()
    if not deleted:
        raise HTTPException(404, '购物车条目不存在')
    return {'ok': True}


@app.post('/api/cart/select')
def cart_select(body: CartSelectIn, user=Depends(require_user)):
    ids = [int(x) for x in (body.ids or [])][:200]
    if not ids:
        return {'ok': True, 'updated': 0}
    conn = get_conn()
    ph = ','.join('?' * len(ids))
    cur = conn.execute(
        'UPDATE cart_items SET selected=?, updated_at=? WHERE user_id=? AND id IN (%s)' % ph,
        [1 if body.selected else 0, now(), user['id']] + ids
    )
    conn.commit()
    updated = cur.rowcount
    conn.close()
    return {'ok': True, 'updated': updated}


# ---------------- 商城订单 ----------------
STATUS_UNPAID = '待支付'
STATUS_PAID = '已支付'
STATUS_SHIPPED = '已发货'
STATUS_DONE = '已完成'
STATUS_REFUNDED = '已退款'
SHOP_STATUSES = (STATUS_UNPAID, STATUS_PAID, STATUS_SHIPPED, STATUS_DONE)
PAY_CHANNEL_TEXT = {'wechat': '微信支付', 'alipay': '支付宝'}


def _shop_order_out(conn, row):
    """订单行 → 前端结构：明细、金额文案、店铺名、支付信息。"""
    d = dict(row)
    # 收银台令牌只在支付相关接口按需下发，列表/商家视图不返回
    d.pop('pay_token', None)
    d['amount_cents'] = d.get('amount_cents') or d.get('total_amount') or 0
    if d.get('status') == STATUS_REFUNDED:
        d['pay_status'] = 'refunded'
    elif not d.get('pay_status'):
        d['pay_status'] = ('paid' if d.get('status') in (STATUS_PAID, STATUS_SHIPPED, STATUS_DONE)
                           else 'pending')
    d['pay_channel_text'] = PAY_CHANNEL_TEXT.get(d.get('pay_channel'), '')
    item_rows = conn.execute(
        '''SELECT id, product_id, product_name, product_image, price, quantity, merchant_id, reviewed
           FROM shop_order_items WHERE order_id=? ORDER BY id''', (row['id'],)
    ).fetchall()
    items = []
    for ir in item_rows:
        it = dict(ir)
        it['price_text'] = _money(it['price'])
        it['line_total_text'] = _money((it['price'] or 0) * (it['quantity'] or 0))
        if not it.get('product_image'):
            p = conn.execute('SELECT image FROM products WHERE id=?', (it['product_id'],)).fetchone()
            it['product_image'] = p['image'] if p else ''
        items.append(it)
    d['items'] = items
    d['total_text'] = _money(d.get('total_amount'))
    m = None
    if d.get('merchant_id'):
        m = conn.execute('SELECT shop_name FROM merchants WHERE id=?', (d['merchant_id'],)).fetchone()
    d['merchant_name'] = m['shop_name'] if m else '自营'
    d['item_count'] = sum(i['quantity'] for i in items)
    return d


def _order_brief(conn, oid):
    row = conn.execute('SELECT * FROM shop_orders WHERE id=?', (oid,)).fetchone()
    return _shop_order_out(conn, row) if row else None


@app.post('/api/shop/orders')
def create_shop_order(body: ShopOrderIn, user=Depends(require_user)):
    """提交订单：金额一律按数据库价格计算；扣库存用条件 UPDATE 防超卖。"""
    receiver_name = (body.receiver_name or '').strip()
    receiver_phone = (body.receiver_phone or '').strip()
    address = (body.address or '').strip()
    if not receiver_name or not receiver_phone or not address:
        raise HTTPException(400, '请填写收货人、电话和收货地址')
    if len(receiver_name) > 40 or len(receiver_phone) > 32 or len(address) > 300:
        raise HTTPException(400, '收货信息过长')
    request_id = (body.request_id or '').strip() or None
    if request_id and len(request_id) > 64:
        raise HTTPException(400, '请求标识不合法')

    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')

        # 幂等：同一 request_id 只生成一张订单（防连点、防重放）
        if request_id:
            exist = conn.execute('SELECT * FROM shop_orders WHERE pay_request_id=?', (request_id,)).fetchone()
            if exist:
                if exist['user_id'] != user['id']:
                    raise HTTPException(400, '请求标识重复')
                conn.commit()
                return {'ok': True, 'duplicated': True, 'order': _shop_order_out(conn, exist)}

        lines = []
        if body.cart_item_ids:
            ids = [int(x) for x in body.cart_item_ids][:50]
            if not ids:
                raise HTTPException(400, '请选择要结算的商品')
            ph = ','.join('?' * len(ids))
            rows = conn.execute(
                '''SELECT c.id AS cart_id, c.quantity,
                          p.id AS product_id, p.name, p.price, p.stock, p.status, p.merchant_id, p.image
                   FROM cart_items c JOIN products p ON p.id = c.product_id
                   WHERE c.user_id=? AND c.id IN (%s)''' % ph,
                [user['id']] + ids
            ).fetchall()
            if len(rows) != len(ids):
                raise HTTPException(400, '购物车商品已变化，请刷新后重试')
            for r in rows:
                if r['status'] != 'active':
                    raise HTTPException(400, '「%s」已下架，请先移出购物车' % r['name'])
                lines.append({
                    'cart_id': r['cart_id'], 'product_id': r['product_id'], 'name': r['name'],
                    'price': r['price'], 'quantity': max(1, int(r['quantity'])),
                    'merchant_id': r['merchant_id'], 'image': r['image'],
                })
        elif body.product_id:
            r = conn.execute(
                'SELECT id, name, price, stock, status, merchant_id, image FROM products WHERE id=?',
                (body.product_id,)
            ).fetchone()
            if not r:
                raise HTTPException(404, '商品不存在')
            if r['status'] != 'active':
                raise HTTPException(400, '商品已下架')
            lines.append({
                'cart_id': None, 'product_id': r['id'], 'name': r['name'],
                'price': r['price'], 'quantity': max(1, int(body.quantity or 1)),
                'merchant_id': r['merchant_id'], 'image': r['image'],
            })
        else:
            raise HTTPException(400, '请选择要结算的商品')

        # 一次只能结算同一店铺（自营算一组）
        groups = {('m%d' % l['merchant_id']) if l['merchant_id'] else 'self' for l in lines}
        if len(groups) > 1:
            raise HTTPException(400, '一次只能结算同一店铺的商品，请分开下单')

        # 扣库存：影响行数为 0 说明库存不足，整单回滚
        for l in lines:
            cur = conn.execute(
                'UPDATE products SET stock=stock-?, updated_at=? WHERE id=? AND stock>=?',
                (l['quantity'], now(), l['product_id'], l['quantity'])
            )
            if cur.rowcount == 0:
                raise HTTPException(400, '「%s」库存不足，请调整数量后重试' % l['name'])

        total = sum(int(l['price']) * int(l['quantity']) for l in lines)
        order_no = 'SP' + gen_order_no()
        cur = conn.execute(
            '''INSERT INTO shop_orders
               (order_no,user_id,merchant_id,receiver_name,receiver_phone,address,
                total_amount,status,pay_request_id,created_at)
               VALUES(?,?,?,?,?,?,?,?,?,?)''',
            (order_no, user['id'], lines[0]['merchant_id'], receiver_name, receiver_phone,
             address, total, STATUS_UNPAID, request_id, now())
        )
        oid = cur.lastrowid
        for l in lines:
            conn.execute(
                '''INSERT INTO shop_order_items
                   (order_id,product_id,product_name,product_image,price,quantity,merchant_id,reviewed,created_at)
                   VALUES(?,?,?,?,?,?,?,0,?)''',
                (oid, l['product_id'], l['name'], l['image'], l['price'], l['quantity'],
                 l['merchant_id'], now())
            )
            if l['cart_id']:
                conn.execute('DELETE FROM cart_items WHERE id=? AND user_id=?', (l['cart_id'], user['id']))
        conn.commit()
        out = _order_brief(conn, oid)
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'order': out}


@app.get('/api/shop/orders')
def my_shop_orders(status: Optional[str] = None, user=Depends(require_user)):
    conn = get_conn()
    sql = 'SELECT * FROM shop_orders WHERE user_id=?'
    args = [user['id']]
    if status:
        sql += ' AND status=?'
        args.append(status)
    sql += ' ORDER BY id DESC LIMIT 100'
    rows = conn.execute(sql, args).fetchall()
    items = [_shop_order_out(conn, r) for r in rows]
    conn.close()
    return {'items': items}


@app.get('/api/shop/orders/{oid}')
def shop_order_detail(oid: int, user=Depends(require_user)):
    conn = get_conn()
    row = conn.execute('SELECT * FROM shop_orders WHERE id=?', (oid,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, '订单不存在')
    allowed = row['user_id'] == user['id']
    if not allowed and user.get('role') == 'merchant':
        m = _my_merchant(conn, user['id'])
        allowed = bool(m and row['merchant_id'] == m['id'])
    if not allowed:
        conn.close()
        raise HTTPException(403, '无权查看该订单')
    out = _shop_order_out(conn, row)
    conn.close()
    return out


@app.post('/api/shop/orders/{oid}/pay')
def pay_shop_order(oid: int, user=Depends(require_user)):
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        row = conn.execute('SELECT * FROM shop_orders WHERE id=?', (oid,)).fetchone()
        if not row:
            raise HTTPException(404, '订单不存在')
        if row['user_id'] != user['id']:
            raise HTTPException(403, '只能支付自己的订单')
        if row['status'] == STATUS_UNPAID:
            # 老收银台（#pay/{id}）也同步 pay_status，避免「我的订单」资金状态与履约状态不一致
            if row['merchant_id'] is None:
                # 自营订单没有商家后台可点发货，支付后由平台直接置为「已发货」，
                # 这样买家可以继续走「确认收货」，演示链路才完整。
                conn.execute("UPDATE shop_orders SET status=?, paid_at=?, shipped_at=?, pay_status='paid' WHERE id=?",
                             (STATUS_SHIPPED, now(), now(), oid))
            else:
                conn.execute("UPDATE shop_orders SET status=?, paid_at=?, pay_status='paid' WHERE id=?",
                             (STATUS_PAID, now(), oid))
        elif row['status'] not in (STATUS_PAID, STATUS_SHIPPED, STATUS_DONE):
            raise HTTPException(400, '当前订单状态不能支付')
        conn.commit()
        out = _order_brief(conn, oid)
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'order': out}


@app.post('/api/shop/orders/{oid}/ship')
def ship_shop_order(oid: int, user=Depends(require_merchant)):
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        m = _my_merchant(conn, user['id'])
        if not m:
            raise HTTPException(403, '商家信息不存在')
        row = conn.execute('SELECT * FROM shop_orders WHERE id=?', (oid,)).fetchone()
        if not row:
            raise HTTPException(404, '订单不存在')
        if row['merchant_id'] != m['id']:
            raise HTTPException(403, '只能为含自己商品的订单发货')
        if row['status'] != STATUS_PAID:
            raise HTTPException(400, '只有「已支付」的订单可以发货')
        conn.execute('UPDATE shop_orders SET status=?, shipped_at=? WHERE id=?',
                     (STATUS_SHIPPED, now(), oid))
        conn.commit()
        out = _order_brief(conn, oid)
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'order': out}


@app.post('/api/shop/orders/{oid}/confirm')
def confirm_shop_order(oid: int, user=Depends(require_user)):
    conn = get_conn()
    try:
        conn.execute('BEGIN IMMEDIATE')
        row = conn.execute('SELECT * FROM shop_orders WHERE id=?', (oid,)).fetchone()
        if not row:
            raise HTTPException(404, '订单不存在')
        if row['user_id'] != user['id']:
            raise HTTPException(403, '只能确认自己的订单')
        if row['status'] != STATUS_SHIPPED:
            raise HTTPException(400, '只有「已发货」的订单可以确认收货')
        conn.execute('UPDATE shop_orders SET status=?, completed_at=? WHERE id=?',
                     (STATUS_DONE, now(), oid))
        conn.commit()
        out = _order_brief(conn, oid)
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return {'ok': True, 'order': out}


@app.get('/api/merchant/orders')
def merchant_orders(status: Optional[str] = None, user=Depends(require_merchant)):
    conn = get_conn()
    m = _my_merchant(conn, user['id'])
    if not m:
        conn.close()
        raise HTTPException(403, '商家信息不存在')
    sql = 'SELECT * FROM shop_orders WHERE merchant_id=?'
    args = [m['id']]
    if status:
        sql += ' AND status=?'
        args.append(status)
    sql += ' ORDER BY id DESC LIMIT 100'
    rows = conn.execute(sql, args).fetchall()
    items = [_shop_order_out(conn, r) for r in rows]
    counts = {}
    for st in SHOP_STATUSES:
        counts[st] = conn.execute(
            'SELECT COUNT(*) c FROM shop_orders WHERE merchant_id=? AND status=?', (m['id'], st)
        ).fetchone()['c']
    conn.close()
    return {'items': items, 'counts': counts,
            'todo_ship': counts.get(STATUS_PAID, 0)}


# ---------------- 图片上传（本地目录，演示用） ----------------
@app.post('/api/upload')
async def upload_image(file: UploadFile = File(...), user=Depends(require_user)):
    ext_map = {'image/jpeg': '.jpg', 'image/png': '.png',
               'image/webp': '.webp', 'image/gif': '.gif'}
    ext = ext_map.get((file.content_type or '').lower())
    if not ext:
        raw_ext = os.path.splitext(file.filename or '')[1].lower()
        if raw_ext in ('.jpg', '.jpeg', '.png', '.webp', '.gif'):
            ext = '.jpg' if raw_ext == '.jpeg' else raw_ext
    if not ext:
        raise HTTPException(400, '只支持 jpg / png / webp / gif 图片')
    data = await file.read()
    if not data:
        raise HTTPException(400, '图片内容为空')
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(413, '图片不能超过 5MB')
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    fname = uuid.uuid4().hex + ext
    with open(os.path.join(UPLOAD_DIR, fname), 'wb') as f:
        f.write(data)
    return {'ok': True, 'url': '/uploads/' + fname}


# ---------------- 定制需求 ----------------
@app.post('/api/custom')
def create_custom(body: CustomIn, user=Depends(get_current_user)):
    conn = get_conn()
    uid = user['id'] if user else None
    conn.execute('INSERT INTO customs(user_id,name,contact,usage,style,requirement,created_at) VALUES(?,?,?,?,?,?,?)',
                 (uid, body.name, body.contact, body.usage, body.style, body.requirement, now()))
    conn.commit(); conn.close()
    return {'ok': True}


# ---------------- 版权购买 ----------------
@app.post('/api/orders')
def create_order(body: OrderIn, user=Depends(require_user)):
    conn = get_conn()
    row = conn.execute('SELECT id,name,price FROM patterns WHERE id=?', (body.pattern_id,)).fetchone()
    if not row:
        conn.close(); raise HTTPException(404, '纹样不存在')
    order_no = gen_order_no()
    conn.execute('INSERT INTO orders(order_no,user_id,pattern_id,pattern_name,price,status,contact,created_at) VALUES(?,?,?,?,?,?,?,?)',
                 (order_no, user['id'], row['id'], row['name'], row['price'], '待支付', body.contact or '', now()))
    conn.commit(); conn.close()
    return {'ok': True, 'order_no': order_no, 'pattern_name': row['name'], 'price': row['price'], 'status': '待支付'}


@app.get('/api/orders/me')
def my_orders(user=Depends(require_user)):
    conn = get_conn()
    rows = conn.execute('SELECT order_no,pattern_id,pattern_name,price,status,created_at FROM orders WHERE user_id=? ORDER BY id DESC', (user['id'],)).fetchall()
    conn.close()
    return {'items': [dict(r) for r in rows]}


# ---------------- 管理后台（简单密钥鉴权） ----------------
@app.get('/api/admin/overview')
def admin_overview(_=Depends(require_admin)):
    conn = get_conn()
    def cnt(t): return conn.execute(f'SELECT COUNT(*) c FROM {t}').fetchone()['c']
    recent = lambda t, cols: [dict(r) for r in conn.execute(f'SELECT {cols} FROM {t} ORDER BY id DESC LIMIT 20').fetchall()]
    data = {
        'counts': {t: cnt(t) for t in ['users', 'patterns', 'consults', 'customs', 'orders',
                                       'merchants', 'products', 'shop_orders', 'suggestions']},
        'merchants': recent('merchants', 'id,user_id,shop_name,logo,phone,intro,status,reject_reason,created_at,reviewed_at'),
        'consults': recent('consults', 'id,name,contact,message,created_at'),
        'customs': recent('customs', 'id,name,contact,usage,style,requirement,created_at'),
        'orders': recent('orders', 'order_no,pattern_name,price,status,contact,created_at'),
        'shop_orders': [dict(r) for r in conn.execute(
            'SELECT order_no,merchant_id,receiver_name,receiver_phone,address,total_amount,status,created_at'
            ' FROM shop_orders ORDER BY id DESC LIMIT 20').fetchall()],
        'users': recent('users', 'id,account,name,created_at'),
    }
    conn.close()
    return data


# ---------------- 聚合收银台二维码（演示支付，详见 pay_router.py） ----------------
# 复用现有 require_user / require_admin / 商城下单函数，不重复实现金额与库存逻辑
app.include_router(create_pay_router(
    require_user=require_user,
    require_admin=require_admin,
    create_order=create_shop_order,
    order_out=_shop_order_out,
))


# ---------------- 静态站点托管（必须放在 API 路由之后） ----------------
# 只托管前端构建产物 dist/。
# 注意：绝不要 mount 项目根目录，否则 db.py / wenxuge.db / 源码 / 备份会被公网直接下载。
app.mount('/', StaticFiles(directory=FRONTEND_DIR, html=True), name='static')

if __name__ == '__main__':
    import uvicorn
    port = int(os.environ.get('PORT', 8000))
    uvicorn.run(app, host='localhost', port=port)
