# 陶泥纹创数字平台 · Guizhou Pattern Library

> 一个以贵州少数民族纹样为主线的文创作品集 / 数字版权小平台。

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue)] ![](https://img.shields.io/badge/FastAPI-Latest-009688) ![](https://img.shields.io/badge/license-Private-lightgrey)

## 项目在做什么

- **作品展示**：纹样、砂陶工艺、文创产品三类内容，含详情页、轮播、视频、版权信息
- **用户系统**：注册、登录、JWT 鉴权（账号存在本地 SQLite）
- **版权购买**：用户下单购买某个纹样的商用授权，订单号自动生成
- **定制需求 / 合作咨询**：留资入口，写入后台可查
- **管理后台**：`/admin.html` + `X-Admin-Key` 头校验，浏览全部用户/订单/定制/留言

> 站点首页、根域名下的 `/`、`/detail.html`、`/admin.html` 和 `/api/*` 共用一个端口、同源部署 —— 微信里不会被跨域问题烦到。

## 30 秒快速启动（仅本机预览）

```bash
# 1) 准备前端产物（首次必跑，后续内容更新时再跑）
python scripts/build_dist.py

# 2) 启动后端（自动建库，监听 8000）
python -m uvicorn main:app --port 8000

# 打开
http://127.0.0.1:8000
```

> 后端会同时托管前端 `dist/`，无需另起静态服务器。

## 完整文档索引

| 场景 | 文档 |
|---|---|
| 想把网站部署到公网，**一个网址搞定** | [DEPLOY.md](./DEPLOY.md) |
| 想用 **Render** 免费一键部署（推荐） | [RENDER-部署清单.md](./RENDER-部署清单.md)（10 分钟照抄清单） |

## 目录速览

```
.
├── main.py                # FastAPI 后端入口（路由 + 静态托管）
├── db.py                  # SQLite 表结构、连接、订单号生成器
├── requirements.txt       # 后端依赖
├── Dockerfile             # 生产镜像（已配好 SQLite 卷挂载点）
├── render.yaml            # Render 蓝图（自动生成密钥）
├── .env.example           # 环境变量模板
├── scripts/
│   ├── build_dist.py      # 把源 HTML/JS/CSS/assets 打包成前端产物 dist/
│   └── make_site_qrcode.py # 离线生成站点二维码（不进站）
├── dist/                  # 前端构建产物（部署时必需）
├── index.html             # 首页
├── detail.html            # 纹样/工艺/产品详情页
├── product.html           # 产品列表页
├── admin.html             # 管理后台
├── api.js                 # 前端鉴权 + fetch 封装
└── assets/                # 原始素材（不进 Git，不进 Docker 镜像）
```

## 技术栈

- **后端**：FastAPI + uvicorn + SQLite（Python 标准库 `sqlite3`）+ passlib（pbkdf2_sha256 哈希）
- **前端**：原生 HTML / CSS / 原生 JS（无构建框架），数据来自 `data.js` 和后端 `/api/patterns`
- **鉴权**：JWT (HS256) + Bearer token，7 天有效期
- **部署**：Docker（推荐）、Render、Railway、自有 Nginx + systemd

## 生产部署必读

部署前**至少**改这两项，否则等于把大门敞开：

- `WX_SECRET` —— JWT 签名密钥，**≥32 字符随机串**
- `WX_ADMIN_KEY` —— 管理后台密钥

```bash
python -c "import secrets;print(secrets.token_urlsafe(48))"
```

完整上线前检查清单见 [DEPLOY.md 第 4 节](./DEPLOY.md)。

## 微信内置浏览器兼容性提示

如果你的访问者主要在微信里打开，**部署到任何未做 ICP 备案的境外/沙箱域名**（如 `onrender.com`、`fly.dev`、`workbuddy.host` 等），
都可能被微信内置浏览器拦截显示「非微信官方网页」。两种规避办法：

1. 把站点绑到一个**已 ICP 备案**的国内域名（云厂商提供备案接入）
2. 在二维码卡片上放一行引导：「微信内请复制网址到浏览器打开」

详见 [DEPLOY.md 「微信兼容性」小节](./DEPLOY.md)。

---

_Updated: 2026-10-15_