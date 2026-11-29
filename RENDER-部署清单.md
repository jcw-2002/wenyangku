# Render 部署照抄清单

> 目标：把 FastAPI 后端发布到公网，拿到一个「前后端合体」的新网址。
> 全程约 10 分钟，只有第 1、2 步需要你动手，因为要用你的 GitHub 身份。

---

## 第 0 步 · 已完成（我替你做好的）

- `git init` 已执行，**185 个文件已暂存**（74MB，其中 140 个来自 `dist/`）
- `.gitignore` 已排除 `.venv/`、`_work/`、`*.db`、400MB 原始素材 —— **数据库不会被推上去**
- `Dockerfile` / `render.yaml` / `.env.example` / `DEPLOY.md` 已就位
- 后端功能测试 20/20 通过，容器环境模拟 6/6 通过

想自己再核对一遍数据库有没有被跟踪：

```bash
git status --short | grep -i "\.db"     # 没有任何输出 = 安全
```

---

## 第 1 步 · 在 GitHub 建一个空仓库

1. 打开 https://github.com/new
2. **Repository name** 填 `wenxuge`
3. 可见性选 **Public**（Render 免费套餐读私有仓库也可以，Public 更省事）
4. ⚠️ **不要**勾选 "Add a README file" / ".gitignore" / "license" —— 必须是纯空仓库
5. 点 **Create repository**，复制页面上那串 `https://github.com/你的账号/wenxuge.git`

---

## 第 2 步 · 本地提交并推送

把下面整段粘进终端。**只需改第 1、2 行的名字邮箱，和第 6 行的仓库地址**：

```bash
cd D:/code/wenyangku

git config user.name  "你的名字"
git config user.email "你的邮箱"

git commit -m "陶泥纹创数字平台：前端站点 + FastAPI 后端"
git branch -M main
git remote add origin https://github.com/你的账号/wenxuge.git
git push -u origin main
```

`git push` 弹窗要密码时，**不要输 GitHub 登录密码**（早就不能用了），要输 **Personal Access Token**：

> GitHub → 右上头像 → Settings → Developer settings（左侧最底）→ Personal access tokens →
> **Tokens (classic)** → Generate new token (classic) → 勾 `repo` → 生成后复制那串 `ghp_...` 当密码用。

推送成功会看到 `185 files changed`。

---

## 第 3 步 · 在 Render 建服务

1. 打开 https://render.com ，用 GitHub 账号注册/登录（免费，不用绑卡）
2. 右上角 **New → Blueprint**
3. 首次会要求授权 GitHub，选 **All repositories** 或指定 `wenxuge` 这一个
4. 选中 `wenxuge` 仓库 → **Apply**
5. Render 自动读取 `render.yaml`：Docker 构建、**自动生成两个随机密钥**（不用你填）、设置数据库路径
6. 等 3~5 分钟，状态变成 **Live**，页面顶部就是这个新网址：

```
https://wenxuge-xxxx.onrender.com
```

**这个新网址就是完整的网站** —— 页面、图片、登录、下单全都在同一个域名下，不用再改任何配置。

---

## 第 4 步 · 验证部署成功

```bash
# 把下面两处的网址换成你 Render 给的地址
curl -s https://wenxuge-xxxx.onrender.com/api/patterns | head -c 120
# 预期：  {"items":[{"id":"p17","name":"青莲曼陀罗", ...

curl -s -o /dev/null -w "%{http_code}\n" https://wenxuge-xxxx.onrender.com/main.py
# 预期：  404        ← 说明源码没有泄露（这是之前修掉的严重漏洞）
```

浏览器再打开新网址首页，点进任意纹样、试着注册登录一次，就全部通了。

---

## 第 5 步 · 无需再换二维码

站上的二维码已全部移除：首页英雄区那张卡片删掉了，独立的「扫码访问」页也清空了内容
（`qrcode.html` 现在只是一个自动跳回首页的空壳，用于覆盖线上残留的旧页面）。
所以部署完之后**不用再改二维码**。

如果以后想把网址做成二维码发人/印物料，可以离线生成（只是本地图片，不会自动放进网站）：

```bash
cd D:/code/wenyangku
python scripts/make_site_qrcode.py https://wenxuge-xxxx.onrender.com/
```

---

## 两个必须知道的限制（免费套餐）

| 现象 | 说明 | 怎么解决 |
|---|---|---|
| 一段时间没人访问后再打开，要等 20~50 秒 | 免费实例会休眠，被访问时自动唤醒 | 可接受；或升级付费套餐 |
| 重新部署后，**注册的用户 / 订单 / 留言会清空** | 免费套餐不支持持久磁盘 | 纹样数据会自动重新播种，页面展示不受影响；要长期保存数据就升级套餐，再把 `render.yaml` 里 `disk:` 那 4 行注释去掉 |

---

## 常见问题

**Q：`git push` 报 `remote origin already exists`**
```bash
git remote set-url origin https://github.com/你的账号/wenxuge.git
```

**Q：`git push` 报 `failed to push some refs` / 提示仓库非空**
说明建仓库时勾了 README。重新建一个纯空仓库，或先执行：
```bash
git pull --rebase origin main
```

**Q：Render 构建失败，日志里是 `COPY dist ./dist ... not found`**
说明 `dist/` 没被提交。本地跑 `python scripts/build_dist.py`，然后
`git add -f dist && git commit -m "add dist" && git push`。

**Q：Render 没识别蓝图，直接让我建 Web Service**
手动建也可以：Language 选 **Docker**，Health Check Path 填 `/api/patterns`，
环境变量加 `WX_SECRET`、`WX_ADMIN_KEY`，值用这条命令各生成一个：
```bash
python -c "import secrets;print(secrets.token_urlsafe(48))"
```
