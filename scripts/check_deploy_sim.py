# -*- coding: utf-8 -*-
"""模拟容器运行环境：目录里只有 main.py / db.py / requirements.txt / dist/，数据库全新。
验证：能否从 dist/data.js 播种、前端能否托管、源码是否泄露。"""
import os, sys, threading, time, json, urllib.request, urllib.error

SIM = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '_work', '_deploy_sim')
os.chdir(SIM)
sys.path.insert(0, SIM)

FRESH_DB = os.path.join(os.path.dirname(SIM), '_sim_fresh.db')
if os.path.exists(FRESH_DB):
    os.remove(FRESH_DB)
os.environ['WX_DB'] = FRESH_DB          # 全新空库
os.environ['PORT'] = '8012'

import main                             # 导入即 init_db()，应自动播种
import uvicorn
PORT = 8012
BASE = f'http://127.0.0.1:{PORT}'
cfg = uvicorn.Config(main.app, host='127.0.0.1', port=PORT, log_level='warning')
server = uvicorn.Server(cfg)
threading.Thread(target=server.run, daemon=True).start()
for _ in range(60):
    try:
        urllib.request.urlopen(BASE + '/api/patterns', timeout=1); break
    except Exception:
        time.sleep(0.3)

def get(path, raw=False):
    try:
        with urllib.request.urlopen(BASE + path, timeout=10) as r:
            b = r.read()
            return r.status, (b if raw else b.decode('utf-8', 'ignore'))
    except urllib.error.HTTPError as e:
        return e.code, ''
    except Exception as e:
        return 0, str(e)

ok = fail = 0
def check(label, cond, extra=''):
    global ok, fail
    if cond: ok += 1; print(f'  [PASS] {label} {extra}')
    else:    fail += 1; print(f'  [FAIL] {label} {extra}')

print(f'工作目录（模拟容器）：{SIM}')
print(f'数据库（全新空库）：{FRESH_DB}\n')

s, body = get('/api/patterns')
n = len(json.loads(body).get('items', [])) if s == 200 and body else 0
check('空库自动从 dist/data.js 播种', s == 200 and n == 57, f'-> {s}, {n} 条纹样')

s, body = get('/')
check('GET / 托管前端页面', s == 200 and '陶泥纹创数字平台' in body, f'-> {s}, {len(body)} 字节')
s, body = get('/detail.html')
check('GET /detail.html 可访问', s == 200 and '古纹赋陶' in body, f'-> {s}')
s, body = get('/assets/patterns/p17.webp?v=7', raw=True)
check('GET 纹样图片（1400px WebP）', s == 200 and len(body) > 100000, f'-> {s}, {len(body)} 字节')
s, body = get('/docs')
check('GET /docs Swagger 文档', s == 200, f'-> {s}')

print('\n--- 源码/数据泄露检查（dist/data.js 是前端必需资源，不算泄露）---')
leak = []
for p in ['/main.py', '/db.py', '/requirements.txt', '/wenxuge.db',
          '/.venv/pyvenv.cfg', '/scripts/build_dist.py', '/Dockerfile', '/DEPLOY.md']:
    s, _ = get(p)
    if s == 200:
        leak.append(p)
check('容器内无源码/数据库泄露', not leak, ('-> 泄露: ' + ', '.join(leak)) if leak else '-> 全部 404')

server.should_exit = True
time.sleep(0.8)
if os.path.exists(FRESH_DB):
    os.remove(FRESH_DB)

print(f'\n===== 模拟部署结果：{ok} 通过 / {fail} 失败 =====')
sys.exit(0 if fail == 0 else 1)
