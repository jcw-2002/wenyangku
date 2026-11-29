# -*- coding: utf-8 -*-
"""后端自测：在独立数据库副本上跑通全部接口，不污染正式数据。"""
import os, shutil, sys, threading, time, json, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, ROOT)

TEST_DB = os.path.join(ROOT, '_work', '_test.db')
shutil.copyfile(os.path.join(ROOT, 'wenxuge.db'), TEST_DB)

import db
db.DB_PATH = TEST_DB            # 关键：测试全程只写副本
import main                     # main 导入时会 init_db()，作用于副本

PORT = 8011
BASE = f'http://127.0.0.1:{PORT}'

import uvicorn
cfg = uvicorn.Config(main.app, host='127.0.0.1', port=PORT, log_level='warning')
server = uvicorn.Server(cfg)
threading.Thread(target=server.run, daemon=True).start()

for _ in range(60):
    try:
        urllib.request.urlopen(BASE + '/api/patterns', timeout=1); break
    except Exception:
        time.sleep(0.3)

def call(method, path, body=None, token=None, admin=None):
    req = urllib.request.Request(BASE + path, method=method)
    req.add_header('Content-Type', 'application/json')
    if token: req.add_header('Authorization', 'Bearer ' + token)
    if admin: req.add_header('X-Admin-Key', admin)
    data = json.dumps(body).encode() if body is not None else None
    try:
        with urllib.request.urlopen(req, data, timeout=15) as r:
            return r.status, json.loads(r.read().decode() or '{}')
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try: return e.code, json.loads(raw or '{}')
        except Exception: return e.code, raw

ok = fail = 0
def check(label, cond, extra=''):
    global ok, fail
    if cond: ok += 1; print(f'  [PASS] {label} {extra}')
    else:    fail += 1; print(f'  [FAIL] {label} {extra}')

print('--- 1. 纹样数据接口 ---')
s, d = call('GET', '/api/patterns')
check('GET /api/patterns', s == 200 and len(d.get('items', [])) == 57, f'-> {s}, {len(d.get("items",[]))} 条')
s, d = call('GET', '/api/patterns?cat=creative')
check('按分类过滤 cat=creative', s == 200 and len(d.get('items', [])) == 34, f'-> {s}, {len(d.get("items",[]))} 条')
s, d = call('GET', '/api/patterns?q=' + urllib.parse.quote('苗'))
check('关键词搜索 q=苗', s == 200, f'-> {s}, {len(d.get("items",[]))} 条')
s, d = call('GET', '/api/patterns/p17')
check('GET /api/patterns/p17', s == 200 and d.get('id') == 'p17', f'-> {s}, name={d.get("name")}')
s, d = call('GET', '/api/patterns/nonexistent')
check('不存在的纹样返回 404', s == 404, f'-> {s}')

print('--- 2. 账号接口 ---')
acct = 'selftest_%d' % int(time.time())
s, d = call('POST', '/api/auth/register', {'account': acct, 'password': 'test123456', 'name': '冒烟测试'})
check('POST /api/auth/register', s == 200 and d.get('token'), f'-> {s}')
tok = d.get('token', '')
s, d = call('POST', '/api/auth/register', {'account': acct, 'password': 'test123456'})
check('重复注册被拒绝', s == 400, f'-> {s} {d.get("detail")}')
s, d = call('POST', '/api/auth/register', {'account': 'ab', 'password': 'test123456'})
check('账号过短被拒绝', s == 400, f'-> {s} {d.get("detail")}')
s, d = call('POST', '/api/auth/login', {'account': acct, 'password': 'test123456'})
check('POST /api/auth/login', s == 200 and d.get('token'), f'-> {s}')
s, d = call('POST', '/api/auth/login', {'account': acct, 'password': 'wrongpass'})
check('错误密码被拒绝 401', s == 401, f'-> {s}')
s, d = call('GET', '/api/auth/me', token=tok)
check('GET /api/auth/me（带 token）', s == 200 and d.get('user'), f'-> {s}, {d.get("user")}')
s, d = call('GET', '/api/auth/me')
check('GET /api/auth/me（无 token）', s == 200 and d.get('user') is None, f'-> {s}')

print('--- 3. 表单接口 ---')
s, d = call('POST', '/api/consult', {'name': '测试', 'contact': '13800000000', 'message': '冒烟测试留言'})
check('POST /api/consult', s == 200 and d.get('ok'), f'-> {s}')
s, d = call('POST', '/api/custom', {'name': '测试', 'contact': '13800000000',
                                    'usage': '服饰', 'style': '几何', 'requirement': '冒烟测试需求'})
check('POST /api/custom', s == 200 and d.get('ok'), f'-> {s}')

print('--- 4. 版权购买接口 ---')
s, d = call('POST', '/api/orders', {'pattern_id': 'p17'})
check('未登录下单被拒绝 401', s == 401, f'-> {s}')
s, d = call('POST', '/api/orders', {'pattern_id': 'p17'}, token=tok)
check('POST /api/orders（已登录）', s == 200 and d.get('order_no'), f'-> {s}, {d.get("order_no")} 价 {d.get("price")}')
s, d = call('GET', '/api/orders/me', token=tok)
check('GET /api/orders/me', s == 200 and len(d.get('items', [])) == 1, f'-> {s}, {len(d.get("items",[]))} 条')

print('--- 5. 管理后台接口 ---')
s, d = call('GET', '/api/admin/overview', admin='wrong-key')
check('错误管理员密钥 403', s == 403, f'-> {s}')
s, d = call('GET', '/api/admin/overview', admin='wenxuge-admin-2026')
check('GET /api/admin/overview', s == 200 and 'counts' in d, f'-> {s}, {d.get("counts")}')

print('--- 6. 静态站点托管 ---')
try:
    with urllib.request.urlopen(BASE + '/', timeout=10) as r:
        html = r.read().decode('utf-8', 'ignore')
    check('GET / 返回前端页面', r.status == 200 and '陶泥纹创数字平台' in html, f'-> 200, {len(html)} 字节')
except Exception as e:
    check('GET / 返回前端页面', False, f'-> {e}')

print('--- 7. 静态托管暴露面检查（安全）---')
SENSITIVE = ['/wenxuge.db', '/main.py', '/db.py', '/requirements.txt',
             '/start.sh', '/Procfile', '/uvicorn.log',
             '/.venv/pyvenv.cfg', '/_work/wenxuge.db.bak_1544', '/scripts/build_dist.py']
exposed = []
for p in SENSITIVE:
    try:
        with urllib.request.urlopen(BASE + p, timeout=8) as r:
            n = len(r.read())
            if r.status == 200 and n > 0:
                exposed.append((p, n))
    except urllib.error.HTTPError as e:
        pass
    except Exception:
        pass
if exposed:
    print('  [WARN] 以下敏感文件可被公网直接下载：')
    for p, n in exposed:
        print(f'         {p}  ({n} 字节)')
else:
    print('  [PASS] 未发现敏感文件直接暴露')

server.should_exit = True
time.sleep(0.8)
os.remove(TEST_DB)
print(f'\n===== 结果：{ok} 通过 / {fail} 失败 =====')
sys.exit(0 if fail == 0 else 1)
