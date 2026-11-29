# -*- coding: utf-8 -*-
"""为首页滚动条生成小尺寸缩略图 assets/strip/pXX.webp（240x240，白底居中）。

首页滚动条需要把 97 件纹样全部按颜色顺序循环展示，
直接用原图（平均 320KB）会拖到 30MB，缩略图后总量约 1MB。
"""
import os
import re

from PIL import Image

ROOT = r"D:/code/wenyangku/wenyangku"
OUT = os.path.join(ROOT, "assets", "strip")
SIZE = 240

os.makedirs(OUT, exist_ok=True)

s = open(os.path.join(ROOT, "data.js"), encoding="utf-8").read()
pairs = re.findall(r"\{ id: '([^']*)', name: '([^']*)'.*?image: 'assets/(patterns/[^']*?)'", s, re.S)

total = 0
made = 0
for pid, name, rel in pairs:
    src = os.path.join(ROOT, "assets", rel.split("?")[0])
    if not os.path.exists(src):
        continue
    im = Image.open(src)
    im = im.convert("RGB")
    w, h = im.size
    im.thumbnail((SIZE, SIZE), Image.LANCZOS)
    canvas = Image.new("RGB", (SIZE, SIZE), (255, 255, 255))
    canvas.paste(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2))
    dst = os.path.join(OUT, pid + ".webp")
    canvas.save(dst, "WEBP", quality=78, method=6)
    total += os.path.getsize(dst)
    made += 1
    if made <= 3:
        print(pid, "src %dx%d" % (w, h))

print("缩略图 %d 张，合计 %.2f MB，平均 %.1f KB" % (made, total / 1048576.0, total / made / 1024.0))
