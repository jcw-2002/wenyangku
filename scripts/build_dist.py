# -*- coding: utf-8 -*-
"""构建静态站点发布目录 dist/（排除备份、缓存、后端文件）。

注意：沙箱不允许删除目录（回收站不可用），所以这里不做 rmtree，
直接原地覆盖复制。文件集合固定，覆盖即可保证 dist 与源一致。
"""
import shutil
import sys
from pathlib import Path

ROOT = Path(".")
DIST = Path("dist")

STATIC_FILES = [
    "index.html", "detail.html", "admin.html", "product.html",
    # 商家后台：购物车/结算/收银台/我的订单后续都挂在 shop.html 的 hash 路由上
    "shop.html", "shop.css", "shop.js", "shop-entry.js",
    # 聚合收银台：手机扫码打开的独立页面 + 本地二维码库（断网也能出码）
    "mobile_cashier.html", "qrcode.min.js",
    # qrcode.html 已无二维码，只保留一个自动跳回首页的空壳：
    # 静态托管是覆盖式上传、不删旧文件，靠同名覆盖才能让线上残留的旧扫码页失效。
    "qrcode.html",
    "styles.css", "detail.css",
    "data.js", "script.js", "detail.js", "api.js", "config.js",
    # 商品详情页的评论/精选/改进建议逻辑（从 product.html 内联脚本抽出来的）
    "comments.js",
    # 以下三个是后来新增的，曾一度漏在列表外，导致 dist/ 里长期停留在旧版本
    # （因为是覆盖式复制，不删旧文件，漏掉的文件永远不会被更新）。务必保留。
    "products.js", "craft.js",
]
# 说明：二维码图片 site-qrcode.png 已删除，站上不再展示任何二维码。
ASSET_FILES = [
    "assets/logo.png", "assets/hero-bg.jpg",
    "assets/mockups/bag.png", "assets/mockups/box.png",
    "assets/mockups/ceramic.png", "assets/mockups/poster.png",
]
PATTERN_GLOB = "p*.webp"      # 纹样已改为 WebP（高清版）
LINE_GLOB = "p*.webp"        # 线稿版素材（WebP q95）
CARVE_GLOB = "p*.webp"       # 阴阳雕刻版素材（WebP q92）
VASE_GLOB = "p*.png"          # 陶瓷瓶贴图仍为 PNG


def main():
    DIST.mkdir(exist_ok=True)
    # 运行时上传目录（/api/upload 写入 dist/uploads）。
    # 构建只保证目录存在，绝不清空，否则演示前上传的图片会被覆盖掉。
    (DIST / "uploads").mkdir(exist_ok=True)

    missing = []
    for f in STATIC_FILES + ASSET_FILES:
        src = ROOT / f
        if not src.exists():
            missing.append(f)
            continue
        dst = DIST / f
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)

    for rel, glob in [("assets/patterns", PATTERN_GLOB),
                      ("assets/line", LINE_GLOB),
                      ("assets/carve", CARVE_GLOB),
                      ("assets/mockups/vase", VASE_GLOB),
                      # 产品图：之前不在清单内（靠手工拷贝），新增产品图后会漏同步。
                      ("assets/products", "*.webp"),
                      # 纹样使用教程配图（flow1~flow5.webp / step*.webp / guide*.webp）
                      ("assets/tutorial", "*.webp"),
                      # 团队动态时间轴配图（n01-1.webp …）
                      ("assets/news", "*.webp"),
                      # 练泥工艺视频与封面。曾经漏在清单外，导致 dist/ 里的 step2.mp4
                      # 长期停留在旧版（换了视频线上却不变）。务必保留这两行。
                      ("assets/craft", "*.mp4"),
                      ("assets/craft", "*.jpg"),
                      # 首页滚动条缩略图（scripts/make_strip_thumbs.py 生成，240px WebP）
                      ("assets/strip", "*.webp")]:
        (DIST / rel).mkdir(parents=True, exist_ok=True)
        for p in sorted((ROOT / rel).glob(glob)):
            shutil.copy2(p, DIST / rel / p.name)

    # 清理上一版遗留的纹样 p*.png：全站已改用 .webp，这些 png 无任何引用。
    # （注意与 assets/mockups/vase/p*.png 无关，那批是陶瓷瓶贴图，必须保留。）
    stale = 0
    for p in (DIST / "assets/patterns").glob("p*.png"):
        p.unlink()
        stale += 1
    if stale:
        print(f"cleaned {stale} stale pattern png")

    if missing:
        print("MISSING:", missing)

    n_pat = len(list((DIST / "assets/patterns").glob("*.webp")))
    n_pat_png = len(list((DIST / "assets/patterns").glob("*.png")))
    n_line = len(list((DIST / "assets/line").glob("*.webp")))
    n_carve = len(list((DIST / "assets/carve").glob("*.webp")))
    n_vase = len(list((DIST / "assets/mockups/vase").glob("*.png")))
    n_prod = len(list((DIST / "assets/products").glob("*.webp")))
    n_news = len(list((DIST / "assets/news").glob("*.webp")))
    print(f"patterns={n_pat}(webp) +{n_pat_png}(png 遗留)  line={n_line}  carve={n_carve}  vase={n_vase}  products={n_prod}  news={n_news}")
    print("dist ready:", DIST.resolve())


if __name__ == "__main__":
    main()
