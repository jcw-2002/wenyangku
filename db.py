"""陶泥纹创数字平台后端 · 数据库层（SQLite，零额外依赖）

- 自动建表：users / patterns / consults / customs / orders
  + 商城相关：merchants / products / cart_items / shop_orders / shop_order_items
  + 互动相关：comments 扩展 / comment_helpful / suggestions / suggestion_votes
- 首次运行时从前端 data.js 解析纹样元数据并写入 patterns 表
- products.js 里的静态商品每次启动用 INSERT OR IGNORE 灌库（幂等，不覆盖商家改过的数据）
"""
import os
import re
import json
import sqlite3
import secrets
from decimal import Decimal, ROUND_HALF_UP
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# WX_DB 可指定数据库位置（容器部署时指向挂载卷，保证数据持久化）
DB_PATH = os.environ.get('WX_DB') or os.path.join(BASE_DIR, 'wenxuge.db')


def _data_js_path():
    """优先用项目根的 data.js；部署打包后只有 dist/data.js 时也能初始化。"""
    for p in (os.path.join(BASE_DIR, 'data.js'),
              os.path.join(BASE_DIR, 'dist', 'data.js')):
        if os.path.exists(p):
            return p
    return ''

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    account    TEXT UNIQUE NOT NULL,
    password   TEXT NOT NULL,
    name       TEXT,
    role       TEXT NOT NULL DEFAULT 'buyer',
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS patterns (
    id         TEXT PRIMARY KEY,
    name       TEXT,
    alias      TEXT,
    cat        TEXT,
    sub        TEXT,
    ethnic     TEXT,
    region     TEXT,
    craft      TEXT,
    era        TEXT,
    image      TEXT,
    source     TEXT,
    meaning    TEXT,
    background TEXT,
    tags       TEXT,
    colors     TEXT,
    similar    TEXT,
    price      INTEGER
);
CREATE TABLE IF NOT EXISTS consults (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER,
    name       TEXT,
    contact    TEXT,
    message    TEXT,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customs (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER,
    name       TEXT,
    contact    TEXT,
    usage      TEXT,
    style      TEXT,
    requirement TEXT,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no   TEXT UNIQUE NOT NULL,
    user_id    INTEGER,
    pattern_id TEXT,
    pattern_name TEXT,
    price      INTEGER,
    status     TEXT NOT NULL,
    contact    TEXT,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS comments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id TEXT NOT NULL,
    user_id    INTEGER NOT NULL,
    parent_id  INTEGER,
    content    TEXT NOT NULL,
    rating     INTEGER NOT NULL DEFAULT 5,
    images     TEXT NOT NULL DEFAULT '[]',
    is_verified INTEGER NOT NULL DEFAULT 0,
    helpful_count INTEGER NOT NULL DEFAULT 0,
    is_pinned  INTEGER NOT NULL DEFAULT 0,
    order_item_id INTEGER,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_product_id ON comments(product_id);

-- 商家入驻：一个用户最多一条申请记录，管理员审核后 users.role 变为 merchant
CREATE TABLE IF NOT EXISTS merchants (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER UNIQUE NOT NULL,
    shop_name     TEXT NOT NULL,
    logo          TEXT,
    phone         TEXT,
    intro         TEXT,
    status        TEXT NOT NULL DEFAULT 'pending',  -- pending / approved / rejected
    reject_reason TEXT,
    created_at    TEXT NOT NULL,
    reviewed_at   TEXT
);
CREATE INDEX IF NOT EXISTS idx_merchants_status ON merchants(status);

-- 商品：merchant_id 为 NULL 表示自营；price 单位统一为「分」
CREATE TABLE IF NOT EXISTS products (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    merchant_id  INTEGER,
    name         TEXT NOT NULL,
    unit         TEXT DEFAULT '/件',
    price        INTEGER NOT NULL DEFAULT 0,
    stock        INTEGER NOT NULL DEFAULT 0,
    status       TEXT NOT NULL DEFAULT 'active',  -- active（上架）/ off（下架）
    image        TEXT,
    images       TEXT NOT NULL DEFAULT '[]',
    description  TEXT,
    category     TEXT,
    sub_category TEXT,
    craft        TEXT,
    spec         TEXT,
    created_at   TEXT,
    updated_at   TEXT
);
CREATE INDEX IF NOT EXISTS idx_products_merchant ON products(merchant_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);

CREATE TABLE IF NOT EXISTS cart_items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity   INTEGER NOT NULL DEFAULT 1,
    selected   INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_cart_user ON cart_items(user_id);

-- 商城订单（与旧版权购买 orders 表完全独立）
CREATE TABLE IF NOT EXISTS shop_orders (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no       TEXT UNIQUE NOT NULL,
    user_id        INTEGER NOT NULL,
    merchant_id    INTEGER,              -- NULL 表示自营订单
    receiver_name  TEXT NOT NULL,
    receiver_phone TEXT NOT NULL,
    address        TEXT NOT NULL,
    total_amount   INTEGER NOT NULL,     -- 分
    status         TEXT NOT NULL DEFAULT '待支付',  -- 待支付/已支付/已发货/已完成/已退款
    pay_request_id TEXT UNIQUE,          -- 幂等键，防重复提交
    -- 聚合收银台（演示）支付字段：与 status 履约状态解耦，pay_status 只表示钱
    amount_cents   INTEGER NOT NULL DEFAULT 0,     -- 应付金额（分），与 total_amount 同步
    pay_status     TEXT NOT NULL DEFAULT 'pending',-- pending / paid / refunded
    pay_channel    TEXT,                 -- wechat / alipay / NULL
    transaction_id TEXT,                 -- 模拟第三方流水号 WX_DEMO_… / ALI_DEMO_…
    pay_token      TEXT,                 -- 手机端收银台免登录令牌
    paid_at        TEXT,
    shipped_at     TEXT,
    completed_at   TEXT,
    created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shop_orders_user ON shop_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_shop_orders_merchant ON shop_orders(merchant_id);
CREATE INDEX IF NOT EXISTS idx_shop_orders_status ON shop_orders(status);

-- 订单明细：保存下单时的商品名/价格快照，商品后续改名改价不影响历史订单
CREATE TABLE IF NOT EXISTS shop_order_items (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id      INTEGER NOT NULL,
    product_id    INTEGER NOT NULL,
    product_name  TEXT NOT NULL,
    product_image TEXT,
    price         INTEGER NOT NULL,      -- 分
    quantity      INTEGER NOT NULL,
    merchant_id   INTEGER,
    reviewed      INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shop_order_items_order ON shop_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_shop_order_items_merchant ON shop_order_items(merchant_id);

-- 评论「有用」：唯一索引保证一人一次
CREATE TABLE IF NOT EXISTS comment_helpful (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    comment_id INTEGER NOT NULL,
    user_id    INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(comment_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_comment_helpful_user ON comment_helpful(user_id);

-- 商品改进建议
CREATE TABLE IF NOT EXISTS suggestions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id  TEXT NOT NULL,
    user_id     INTEGER NOT NULL,
    title       TEXT NOT NULL,
    content     TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT '待回复',  -- 待回复/考虑中/已采纳/暂不采纳
    reply       TEXT,
    votes_count INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL,
    replied_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_suggestions_product ON suggestions(product_id);

CREATE TABLE IF NOT EXISTS suggestion_votes (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    suggestion_id INTEGER NOT NULL,
    user_id       INTEGER NOT NULL,
    created_at    TEXT NOT NULL,
    UNIQUE(suggestion_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_suggestion_votes_user ON suggestion_votes(user_id);
"""


def get_conn():
    # timeout 只影响「抢写锁」的等待；WAL 下读不阻塞写、写不阻塞读，
    # 电脑端每 2 秒轮询（读）与手机端确认支付（写）可以并发，不会 database is locked。
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    # 先设等待时长，再切 WAL：并发启动时切模式不会因瞬时锁而失败
    conn.execute('PRAGMA busy_timeout=10000')
    conn.execute('PRAGMA journal_mode=WAL')
    conn.execute('PRAGMA synchronous=NORMAL')
    return conn


def _ensure_columns(conn, table, columns):
    """兼容旧库：缺列时 ALTER TABLE 补上（幂等，可反复执行）。"""
    existing = {r['name'] for r in conn.execute(f'PRAGMA table_info({table})').fetchall()}
    for name, decl in columns.items():
        if name not in existing:
            conn.execute(f'ALTER TABLE {table} ADD COLUMN {name} {decl}')


def _ensure_comment_schema(conn):
    """兼容旧库：comments 表补齐评论改造所需字段和索引。"""
    _ensure_columns(conn, 'comments', {
        'parent_id': 'INTEGER',
        'rating': "INTEGER NOT NULL DEFAULT 5",
        'images': "TEXT NOT NULL DEFAULT '[]'",
        'is_verified': 'INTEGER NOT NULL DEFAULT 0',
        'helpful_count': 'INTEGER NOT NULL DEFAULT 0',
        'is_pinned': 'INTEGER NOT NULL DEFAULT 0',
        'order_item_id': 'INTEGER',
    })
    conn.execute('CREATE INDEX IF NOT EXISTS idx_comments_parent_id ON comments(parent_id)')


def _ensure_user_schema(conn):
    """兼容旧库：users 补 role（老用户默认 buyer）。"""
    _ensure_columns(conn, 'users', {'role': "TEXT NOT NULL DEFAULT 'buyer'"})


def _ensure_shop_order_schema(conn):
    """兼容旧库：shop_orders 补齐聚合收银台所需字段（幂等，不破坏既有数据）。

    既有 status 是「待支付/已支付/已发货/已完成」的履约状态，被商家发货、确认收货、
    评论校验复用，不能改成英文三态；因此新增 pay_status 单独表示资金状态。
    """
    _ensure_columns(conn, 'shop_orders', {
        'amount_cents': 'INTEGER NOT NULL DEFAULT 0',
        'pay_status': "TEXT NOT NULL DEFAULT 'pending'",
        'pay_channel': 'TEXT',
        'transaction_id': 'TEXT',
        'pay_token': 'TEXT',
    })
    # 老订单没有 amount_cents：用 total_amount 回填（同一单位「分」）
    conn.execute('UPDATE shop_orders SET amount_cents=total_amount '
                 'WHERE total_amount IS NOT NULL AND (amount_cents IS NULL OR amount_cents=0)')
    # 老订单已支付/已发货/已完成但 pay_status 还是默认 pending 的，回填为 paid
    conn.execute("UPDATE shop_orders SET pay_status='paid' "
                 "WHERE pay_status='pending' AND status IN ('已支付','已发货','已完成')")
    conn.execute("UPDATE shop_orders SET pay_status='refunded' WHERE status='已退款'")
    conn.execute('CREATE INDEX IF NOT EXISTS idx_shop_orders_pay_status ON shop_orders(pay_status)')
    conn.execute('CREATE INDEX IF NOT EXISTS idx_shop_orders_pay_token ON shop_orders(pay_token)')


def init_db():
    conn = get_conn()
    conn.executescript(SCHEMA)
    _ensure_user_schema(conn)
    _ensure_comment_schema(conn)
    _ensure_shop_order_schema(conn)
    conn.commit()
    # 仅当 patterns 为空时才导入，避免重复
    cur = conn.execute('SELECT COUNT(*) AS c FROM patterns')
    if cur.fetchone()['c'] == 0:
        seed_patterns(conn)
    # 静态商品每次启动都 INSERT OR IGNORE：新库首次全量灌入，老库不覆盖已改动的数据
    seed_products(conn)
    conn.close()


def _parse_array(raw):
    """把 ['a','b'] 或 ["a","b"] 解析为列表"""
    if not raw:
        return []
    items = re.findall(r"['\"]([^'\"]*)['\"]", raw)
    return items


def seed_patterns(conn):
    """从 data.js 的 PATTERNS_RAW 解析纹样并写入数据库"""
    data_js = _data_js_path()
    if not data_js:
        print('[seed] 未找到 data.js（含 dist/data.js），跳过纹样导入')
        return
    text = open(data_js, encoding='utf-8').read()
    # 截取 PATTERNS_RAW 数组范围
    start = text.find('const PATTERNS_RAW')
    end = text.find('const TOPICS')
    if start < 0 or end < 0:
        print('[seed] 未定位 PATTERNS_RAW，跳过')
        return
    block = text[start:end]

    # 按单个纹样对象切分：以 { id: 'pXX' 开始，到最近的 }, 结束
    entries = re.findall(r"\{\s*id:\s*'p\d+'.*?\},\s*", block, re.DOTALL)
    count = 0
    for e in entries:
        def grab(key):
            m = re.search(key + r":\s*'([^']*)'", e)
            if not m:
                m = re.search(key + r':\s*"([^"]*)"', e)
            return m.group(1) if m else ''
        pid = grab('id')
        if not pid:
            continue
        cat = grab('cat')
        price = 99 if cat == 'creative' else 299
        tags = _parse_array(re.search(r'tags:\s*(\[[^\]]*\])', e).group(1) if re.search(r'tags:\s*(\[[^\]]*\])', e) else '')
        colors = _parse_array(re.search(r'colors:\s*(\[[^\]]*\])', e).group(1) if re.search(r'colors:\s*(\[[^\]]*\])', e) else '')
        similar = _parse_array(re.search(r'similar:\s*(\[[^\]]*\])', e).group(1) if re.search(r'similar:\s*(\[[^\]]*\])', e) else '')
        conn.execute(
            '''INSERT OR REPLACE INTO patterns
               (id,name,alias,cat,sub,ethnic,region,craft,era,image,source,meaning,background,tags,colors,similar,price)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
            (pid, grab('name'), grab('alias'), cat, grab('sub'), grab('ethnic'),
             grab('region'), grab('craft'), grab('era'), grab('image'),
             grab('source'), grab('meaning'), grab('background'),
             json.dumps(tags, ensure_ascii=False),
             json.dumps(colors, ensure_ascii=False),
             json.dumps(similar, ensure_ascii=False), price)
        )
        count += 1
    conn.commit()
    print(f'[seed] 已导入 {count} 个纹样到数据库')


def _products_js_path():
    """优先项目根 products.js；部署打包后回退到 dist/products.js。"""
    for p in (os.path.join(BASE_DIR, 'products.js'),
              os.path.join(BASE_DIR, 'dist', 'products.js')):
        if os.path.exists(p):
            return p
    return ''


def _parse_js_object(text):
    """解析单个 JS 对象字面量的顶层 key: value（字符串/数字）。"""
    obj = {}
    i, n = 0, len(text)
    while i < n:
        while i < n and text[i] in ' \t\r\n,;':
            i += 1
        if i >= n:
            break
        m = re.match(r'([A-Za-z_$][\w$]*)\s*:', text[i:])
        if not m:
            i += 1
            continue
        key = m.group(1)
        i += m.end()
        while i < n and text[i] in ' \t\r\n':
            i += 1
        if i >= n:
            break
        ch = text[i]
        if ch in ('"', "'"):
            quote = ch
            i += 1
            buf = []
            while i < n:
                c = text[i]
                if c == '\\' and i + 1 < n:
                    nxt = text[i + 1]
                    buf.append({'n': '\n', 'r': '\r', 't': '\t'}.get(nxt, nxt))
                    i += 2
                    continue
                if c == quote:
                    i += 1
                    break
                buf.append(c)
                i += 1
            obj[key] = ''.join(buf)
        else:
            m2 = re.match(r'-?\d+(?:\.\d+)?', text[i:])
            if not m2:
                i += 1
                continue
            raw = m2.group(0)
            i += m2.end()
            obj[key] = float(raw) if '.' in raw else int(raw)
    return obj


def _parse_js_objects(block):
    """把 [{...}, {...}] 的数组内容切成对象并解析。"""
    items = []
    i, n = 0, len(block)
    while i < n:
        start = block.find('{', i)
        if start < 0:
            break
        j = start + 1
        quote = None
        depth = 1
        while j < n:
            ch = block[j]
            if quote:
                if ch == '\\':
                    j += 2
                    continue
                if ch == quote:
                    quote = None
            else:
                if ch in ('"', "'"):
                    quote = ch
                elif ch == '{':
                    depth += 1
                elif ch == '}':
                    depth -= 1
                    if depth == 0:
                        break
            j += 1
        if j >= n:
            break
        obj = _parse_js_object(block[start + 1:j])
        if obj:
            items.append(obj)
        i = j + 1
    return items


def _yuan_to_cents(value):
    """元（字符串/数字）→ 分；45.5 → 4550。"""
    try:
        return int((Decimal(str(value)) * 100).quantize(Decimal('1'), rounding=ROUND_HALF_UP))
    except Exception:
        return 0


def seed_products(conn):
    """把 products.js 的静态商品灌入 products 表；INSERT OR IGNORE 保证重启幂等。"""
    path = _products_js_path()
    if not path:
        print('[seed] 未找到 products.js（含 dist/products.js），跳过商品导入')
        return
    text = open(path, encoding='utf-8').read()
    start = text.find('const PRODUCTS')
    if start < 0:
        print('[seed] 未定位 PRODUCTS，跳过商品导入')
        return
    left = text.find('[', start)
    right = text.find('];', left)
    if left < 0 or right < 0:
        print('[seed] PRODUCTS 数组格式不符合预期，跳过商品导入')
        return
    items = _parse_js_objects(text[left + 1:right])
    ts = now()
    inserted = 0
    for it in items:
        try:
            pid = int(it.get('id'))
        except (TypeError, ValueError):
            continue
        name = it.get('name') or ''
        if not name:
            continue
        img = it.get('img') or ''
        images = json.dumps([img] if img else [], ensure_ascii=False)
        cur = conn.execute(
            '''INSERT OR IGNORE INTO products
               (id,merchant_id,name,unit,price,stock,status,image,images,description,
                category,sub_category,craft,spec,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',
            (pid, None, name, it.get('unit') or '/件', _yuan_to_cents(it.get('price')),
             50, 'active', img, images, it.get('desc') or '',
             it.get('cat') or '', it.get('sub') or '', it.get('craft') or '',
             it.get('spec') or '', ts, ts)
        )
        inserted += cur.rowcount
    conn.commit()
    print(f'[seed] 静态商品解析 {len(items)} 条，新插入 {inserted} 条')


def now():
    return datetime.now().strftime('%Y-%m-%d %H:%M:%S')


def now_utc_iso():
    """UTC ISO 时间；前端按 Asia/Shanghai 展示，避免服务器时区差异。"""
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def gen_order_no():
    return 'WX' + datetime.now().strftime('%Y%m%d%H%M%S') + str(abs(hash(datetime.now())) % 1000).zfill(3)


def gen_pay_token():
    """手机端收银台免登录令牌：URL 安全随机串，无法被猜出。"""
    return secrets.token_urlsafe(24)


if __name__ == '__main__':
    init_db()
    print('数据库初始化完成：', DB_PATH)
