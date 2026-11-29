# -*- coding: utf-8 -*-
"""打包线上增量更新包：页面文件 + 团队动态/民族纹样/线稿/教程图片。

用法： python scripts/make_update_zip.py [输出路径]
默认输出 D:/code/wenyangku/团队动态更新包.zip
"""
import os
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")

PAGE_FILES = [
    "index.html", "product.html", "detail.html",
    "styles.css", "script.js", "data.js", "detail.js", "craft.js",
]

ASSET_GROUPS = [
    ("assets/news", "*.webp"),
    # 首页滚动条缩略图（240px，97 张共约 1.6MB）。少了这批，滚动条会退回加载原图。
    ("assets/strip", "*.webp"),
]

# 教程当前只用 flow1~5（旧的 guide*/step* 已废弃，不打包）；另含碎泥新视频与封面
EXPLICIT_FILES = (["assets/tutorial/flow%d.webp" % i for i in range(1, 6)]
                  + ["assets/craft/step2.mp4", "assets/craft/step2.jpg"])

PREFIX_RANGES = [
    ("assets/patterns", "p", 58, 97, ".webp"),
    ("assets/line", "p", 58, 97, ".webp"),
]

README = """陶泥纹创数字平台 —— 新增素材与页面 · 增量包
================================================

【先选对包】
· 服务器上是【全新部署 / 站点文件不全】→ 请用「陶泥纹创_整站部署包.zip」（约 108MB，全站文件）。
· 服务器上【已有本站旧版本】，只是补上这几天新增的内容 → 用本包（约 12MB），覆盖上传即可。

本包只包含：这几天新增的图片素材 + 更新后的页面与脚本文件。

一、本包内容
1. 纹样使用教程：第三步是「阴阳雕刻」标注图（红色阴刻 / 白色阳刻），
   文案为「对照图纸分阴阳雕刻：红色区域阴刻，白色区域阳刻，下刀前先定好深浅与层次」；
   第四步换成「下身纹样 | 阴刻与阳刻标注」示意图（蓝色虚线=阴刻、红色实线=阳刻，
   含腰带几何纹 / 连续珠圈 / 太阳纹 / 菱形几何纹四处放大对照）；教程图均可点击放大。
2. 练泥工艺：第二步「碎泥」视频换成新的实拍视频，封面同步更新。
3. 纹样库：去掉分类筛选按钮，只保留一个统一列表（共 97 件），素材库专题入口改为关键词检索。
4. 纹样介绍：删除蜡染、刺绣、苗绣、织锦、银饰等表述，工艺统一显示「陶艺雕刻」，
   介绍改为「纹样形态 + 寓意」；相关纹样名称、页脚链接、搜索提示同步调整。
5. 首页滚动纹样：97 件全部按主色分组循环——先彩色 42 件，再蓝色 40 件，最后白色 15 件。
6. 团队动态：11 条新闻为横向双列时间轴（一排两个时间段），图片可放大。

二、文件清单（共 {count} 个）
- 页面与脚本：index.html、product.html、detail.html、styles.css、script.js、data.js、detail.js、craft.js
- assets/news/        团队动态配图 23 张
- assets/strip/       滚动条缩略图 97 张（240px，新增）
- assets/patterns/    民族纹样色彩版 40 张（p58 ~ p97）
- assets/line/        对应线稿 40 张（p58 ~ p97）
- assets/tutorial/    教程五步图 5 张（flow1 ~ flow5，含新的第三、四步图）
- assets/craft/       碎泥视频 step2.mp4 与新封面 step2.jpg

三、上传方式
把压缩包内所有文件按原目录结构覆盖上传到网站根目录（与 index.html 同级），
不要只上传 index.html，否则样式与图片不会更新。
提示：本包不含站点原有图片（纹样 p1~p57、线稿、产品图、其它工艺图等），
这些在服务器上已存在且未改动，无需重复上传。

四、刷新
上传完成后，浏览器按 Ctrl + F5（Mac 为 Cmd + Shift + R）强制刷新；
本次脚本已升级到 script.js?v=29 / data.js?v=18 / craft.js?v=3，碎泥视频地址也带了 ?v=3，
浏览器和 CDN 都会重新拉取，不会再出现"文件传上去了但看到的还是旧视频"。

版本标记：script.js v=29，data.js v=18，craft.js v=3，detail.js v=11
注意：此前发出的旧更新包全部作废，以本包为准。
"""


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else r"D:/code/wenyangku/团队动态更新包.zip"
    items = []

    for name in PAGE_FILES:
        path = os.path.join(DIST, name)
        if os.path.exists(path):
            items.append((path, name))

    for sub, pat in ASSET_GROUPS:
        folder = os.path.join(DIST, sub)
        if not os.path.isdir(folder):
            continue
        for fn in sorted(os.listdir(folder)):
            if fn.lower().endswith(".webp"):
                items.append((os.path.join(folder, fn), sub + "/" + fn))

    for arc in EXPLICIT_FILES:
        path = os.path.join(DIST, arc.replace("/", os.sep))
        if os.path.exists(path):
            items.append((path, arc))

    for sub, prefix, lo, hi, ext in PREFIX_RANGES:
        folder = os.path.join(DIST, sub)
        if not os.path.isdir(folder):
            continue
        for i in range(lo, hi + 1):
            fn = "%s%02d%s" % (prefix, i, ext)
            path = os.path.join(folder, fn)
            if os.path.exists(path):
                items.append((path, sub + "/" + fn))

    total = len(items) + 1
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for path, arc in items:
            z.write(path, arc)
        z.writestr("更新说明.txt", README.format(count=total))

    size = os.path.getsize(out) / 1024 / 1024
    print("zip: %s" % out)
    print("files=%d  size=%.2fMB" % (total, size))


if __name__ == "__main__":
    main()
