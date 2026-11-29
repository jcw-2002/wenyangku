# 陶泥纹创数字平台后端部署指南

后端是 **FastAPI + SQLite**，单进程即可运行，同时同域托管前端 `dist/`。
部署完成后，**一个网址就是完整站点**（页面 + `/api`），无需额外配跨域。

---

## 0. 部署前：生成前端产物

后端只托管 `dist/`（不会、也不能托管项目根目录，否则数据库和源码会被公网下载）。

```bash
cd D:/code/wenyangku
python scripts/build_dist.py
```

产物：`dist/`（index.html、detail.html、assets/… 约 75MB）。

---

## 1. 环境变量（生产必改）

| 变量 | 说明 | 默认值（**生产必须覆盖**） |
|---|---|---|
| `PORT` | 监听端口，云平台一般自动注入 | `8000` |
| `WX_SECRET` | JWT 签名密钥，≥32 字符随机串 | `wenxuge-secret-2026` ⚠️ |
| `WX_ADMIN_KEY` | 管理后台密钥（请求头 `X-Admin-Key`） | `wenxuge-admin-2026` ⚠️ |
| `WX_DB` | SQLite 路径，容器部署指向挂载卷 | `<项目目录>/wenxuge.db` |
| `WX_FRONTEND` | 前端产物目录 | `<项目目录>/dist` |

生成随机密钥：

```bash
python -c "import secrets;print(secrets.token_urlsafe(48))"
```

不设 `WX_SECRET` 时服务仍能启动，但会打印明确的告警 —— 说明当前用的是人人皆知的默认密钥，
任何人都能伪造登录令牌，**上线前一定要换掉**。

---

## 2. 部署方式

### 方式 A：Docker（通用，推荐）

已内置 `Dockerfile` + `.dockerignore`（只打包后端代码与 `dist/`）。

```bash
# 在项目根目录
docker build -t wenxuge .
docker run -d --name wenxuge \
  -p 8000:8000 \
  -e WX_SECRET="<你的随机串>" \
  -e WX_ADMIN_KEY="<你的随机串>" \
  -v wenxuge-data:/data \
  wenxuge
```

访问 `http://<服务器IP>:8000` 即为完整站点。
`-v` 挂载卷用于持久化 SQLite（否则容器重建数据会丢）。

### 方式 B：Render（免费额度可用，推荐）

仓库里已放好 `render.yaml` 蓝图，**密钥由 Render 自动生成**，不用手填。
`.gitignore` 已排除 `.venv/`、`_work/`、`*.db` 和 400MB 的原始素材 —— 数据库（含用户密码哈希）不会被推上去。

#### B1. 把代码推上 GitHub

先在 GitHub 网页端新建一个**空仓库**（不要勾选 README / .gitignore），拿到仓库地址，然后：

```bash
cd D:/code/wenyangku

git init
git add -A
git commit -m "陶泥纹创数字平台：前端站点 + FastAPI 后端"

git branch -M main
git remote add origin https://github.com/<你的账号>/<仓库名>.git
git push -u origin main
```

首次 `git push` 会要求登录：用 **Personal Access Token** 当密码（GitHub → Settings → Developer settings →
Personal access tokens → 勾选 `repo` 权限），或改用 SSH 地址推送。

推之前建议自查一遍，确认数据库没被跟踪：

```bash
git status --short | grep -i "\.db"   # 应该没有任何输出
```

#### B2. 在 Render 建服务

1. 注册 / 登录 [render.com](https://render.com)。
2. 右上 **New → Blueprint**。
3. 连接 GitHub 账号，选中刚才那个仓库，**Apply**。
4. Render 读取 `render.yaml` 自动完成：Docker 构建、生成两个随机密钥、设置 `/data/wenxuge.db`。
5. 等 3~5 分钟构建完成，拿到网址 `https://wenxuge-xxxx.onrender.com` —— **这就是完整站点**，页面和 `/api` 同源，无需再配跨域。

> 若 Render 没识别蓝图，也可以 **New → Web Service** 手动建：
> Language 选 **Docker**，Health Check Path 填 `/api/patterns`，
> 再手动加环境变量 `WX_SECRET`、`WX_ADMIN_KEY`（值用 `python -c "import secrets;print(secrets.token_urlsafe(48))"` 生成）。

#### B3. 两个必须知道的限制

- **免费实例会休眠**：约 15 分钟无访问后休眠，下次打开需等 20~50 秒唤醒。
- **免费套餐没有持久磁盘**：容器重启或重新部署后，`/data` 里的**用户账号、订单、留言会重置**
  （纹样数据会自动重新播种，页面展示不受影响）。
  想长期保存数据：升级付费套餐后，把 `render.yaml` 里 `disk:` 那 4 行的注释去掉。

#### B4. 部署完验证

```bash
curl -s https://<你的网址>/api/patterns | head -c 120     # 应返回 57 条纹样
curl -s -o /dev/null -w "%{http_code}\n" https://<你的网址>/main.py   # 应为 404
```


### 方式 C：Railway / Fly.io

同样支持 Dockerfile 直出：新建项目 → 选仓库 → 自动识别 `Dockerfile` → 添加上述环境变量 → 挂载一个 Volume 到 `/data`。

### 方式 D：自己的 Linux 服务器（systemd + Nginx）

```bash
# 1. 拉代码并装依赖
cd /opt/wenxuge
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

# 2. 生成 dist/（本机也要执行一次）
.venv/bin/python scripts/build_dist.py
```

`/etc/systemd/system/wenxuge.service`：

```ini
[Unit]
Description=Wenxuge API
After=network.target

[Service]
WorkingDirectory=/opt/wenxuge
Environment=PORT=8000
Environment=WX_SECRET=<你的随机串>
Environment=WX_ADMIN_KEY=<你的随机串>
Environment=WX_DB=/var/lib/wenxuge/wenxuge.db
ExecStart=/opt/wenxuge/.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo mkdir -p /var/lib/wenxuge && sudo chown $USER /var/lib/wenxuge
sudo systemctl daemon-reload && sudo systemctl enable --now wenxuge
```

Nginx 反代（含 HTTPS，用 certbot 签证书）：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

> 项目里自带的 `Procfile` / `start.sh` 也可直接用于 Heroku 类或裸机启动：
> `PORT=8000 ./start.sh`

### 方式 E：仅本机临时预览

```bash
.venv/Scripts/python.exe -m uvicorn main:app --port 8000
# 打开 http://127.0.0.1:8000
```

---

## 3. 前端如何指向后端

**情况一（推荐）：后端同域托管前端。**
直接用后端地址访问，`config.js` 里 `API_BASE` 保持 `''` 即可，无需改动。

**情况二：前端继续放静态托管，API 指向独立后端。**
改 `config.js`：

```js
window.GZ_CONFIG = {
  API_BASE: 'https://your-backend-host'
};
```

`main.py` 已设 `allow_origins=['*']`，跨域可直接用。
改完要重新部署静态站（并给 `config.js` 引用加版本号绕开 CDN 缓存）。

---

## 4. 上线前安全检查清单

- [ ] `WX_SECRET` 已换成随机长串
- [ ] `WX_ADMIN_KEY` 已换成随机长串
- [ ] 已执行 `python scripts/build_dist.py`，镜像里只有 `dist/`
- [ ] 用浏览器访问 `/main.py`、`/wenxuge.db`、`/.venv/pyvenv.cfg`，**应全部 404**
- [ ] 数据库文件已挂载到持久化卷（否则重启丢数据）
- [ ] 已跑通冒烟测试：`python scripts/smoke_test_backend.py`（应 20/20 通过）

---

## 5. 微信内置浏览器兼容性

很多人扫码后会直接在微信里打开链接，这时用的是**微信内置浏览器（WebView）**，它有一套自己的域名拦截/限速规则，跟手机自带浏览器、Safari、Chrome 都不同。

### 5.1 哪些域名会被拦

微信内置浏览器对以下情形会显示「非微信官方网页，请复制链接到浏览器继续访问」或「已停止访问该网页」之类的拦截页：

- **未在工信部 ICP 备案的境外/沙箱域名**（常见清单）：
  - `*.workbuddy.host`、`*.workbuddy.cn`（WorkBuddy 沙箱）
  - `*.onrender.com`（Render 免费实例）
  - `*.fly.dev`（Fly.io 默认域名）
  - `*.railway.app`（Railway 默认域名）
  - `*.herokuapp.com`
  - `*.vercel.app`、`*.netlify.app`
  - `*.github.io`（Pages）
- **被多人举报过的域名**（一旦进黑名单基本无解）
- 内容含诱导分享/关注/抽奖 等关键词

### 5.2 三种应对方案

**方案 A：用已 ICP 备案的国内域名（体验最好）**

把你的域名（`your-domain.com`）解析到部署平台，国内平台可直接备案（阿里云、腾讯云、华为云都有「备案 + 接入」流程，3~15 天通过），通过后再把部署实例绑到这个域名上即可。备案后微信基本不会拦。

**方案 B：用腾讯生态承载内容**

把作品详情做成：
- 公众号文章 / 图文消息（`mp.weixin.qq.com` 域名）
- 腾讯文档（`docs.qq.com`）
- 微信小程序

这类域名微信全部放行。代价是丢掉完整网站的交互（购买按钮、下单流程），变成长图文。

**方案 C：接受现状，加扫码引导文案（最省事）**

不动部署，但在二维码卡片上加一行小字：**「微信内请复制网址到浏览器打开」**。
把二维码发到群/朋友圈时附一句：「微信里点不开的话，复制链接到浏览器里看」。

### 5.3 判断你的部署实例会不会被拦

```bash
curl -sI https://<你的网址> | head -3
# 看返回的 Server / Via 头，判断托管方是不是上面清单里的任一家。
```

### 5.4 微信内调试小技巧

如果想确认微信里到底是什么行为，可以在「微信开发者工具」里选「公众号网页调试」，输入你的 URL 实测拦截效果；或用手机自带浏览器 / Safari 对照排查（如果其他浏览器能开而微信开不了，100% 是微信拦截）。

---

## 6. 数据备份与迁移

SQLite 数据库 `wenxuge.db` 里存的是**用户账号（哈希）、订单、定制需求、咨询留言**——
这些数据一旦丢失不可恢复。**纹样数据会从 `dist/data.js` 重新播种，不受影响。**

### 6.1 备份

**最简单：直接下载文件**

平台一般会提供持久化卷的浏览器端文件管理（Render 付费、Railway、自己的服务器）。
找到 `wenxuge.db`（路径：`/data/wenxuge.db` 或 `/var/lib/wenxuge/wenxuge.db`），下载到本地即可。

**自己服务器：cron 定时备份**

```bash
# 每天凌晨 3 点把数据库备份到 /backup，保留 30 天
cat > /etc/cron.daily/wenxuge-backup <<'EOS'
#!/bin/sh
set -e
SRC=/var/lib/wenxuge/wenxuge.db
DST=/backup/wenxuge-$(date +%Y%m%d).db
cp -p "$SRC" "$DST"
find /backup -name "wenxuge-*.db" -mtime +30 -delete
EOS
chmod +x /etc/cron.daily/wenxuge-backup
```

**Docker 场景：直接复制容器里的文件出来**

```bash
docker cp wenxuge:/data/wenxuge.db ./wenxuge-$(date +%Y%m%d).db
```

### 6.2 恢复 / 迁移

把 `.db` 文件覆盖到目标机器的目标路径即可（如 `/data/wenxuge.db`），重启服务，**数据立刻生效**。

注意：恢复的数据库版本（SQLite schema）必须与目标 `main.py` 兼容。
代码里的 `db.init_db()` 用的是 `CREATE TABLE IF NOT EXISTS`，向后兼容，但**不能跨大版本往回滚**。

### 6.3 导出全部数据为 CSV（管理后台的延伸）

如果平台不支持下载 `.db` 文件，但有 `/api/admin/overview` 接口，可以写个脚本拉 JSON 下来：

```bash
curl -s -H "X-Admin-Key: $WX_ADMIN_KEY" \
  https://<你的网址>/api/admin/overview > overview.json
```

然后用 `jq` 拆出每个数组转 CSV（自己定）：

```bash
jq -r '.users[] | [.id,.account,.name,.created_at] | @csv' overview.json > users.csv
```

> 注意：`overview` 接口默认只返回最近 20 条（main.py 第 218 行 `LIMIT 20`），历史数据需改 SQL。

---

## 7. 接口一览

| 方法 | 路径 | 鉴权 | 说明 |
|---|---|---|---|
| GET | `/api/patterns` | — | 纹样列表，支持 `?cat=` `?q=` |
| GET | `/api/patterns/{id}` | — | 单个纹样 |
| POST | `/api/auth/register` | — | 注册，返回 token |
| POST | `/api/auth/login` | — | 登录，返回 token |
| GET | `/api/auth/me` | 可选 | 当前用户 |
| POST | `/api/consult` | 可选 | 咨询留言 |
| POST | `/api/custom` | 可选 | 定制需求 |
| POST | `/api/orders` | 需要 | 版权下单 |
| GET | `/api/orders/me` | 需要 | 我的订单 |
| GET | `/api/admin/overview` | `X-Admin-Key` | 管理后台统计 |

交互式文档：`/docs`（FastAPI 自带 Swagger UI）。
