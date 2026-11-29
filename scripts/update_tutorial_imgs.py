# -*- coding: utf-8 -*-
"""替换纹样使用教程第三、四步图片：等比缩放后导出 WebP。

第四步 2026-11-05 再次更换为「下身纹样 | 阴刻与阳刻标注」示意图（1080x719 横图，
图上有大量小字标注，所以长边保持原尺寸 1080、质量提到 88，避免字糊）。
"""
from PIL import Image, ImageOps

SRC3 = r"D:/wechat_record/xwechat_files/wxid_2fx558cevr8y22_a351/temp/RWTemp/2026-10/e9f6bbcad09a63e5e513d2e18853f215/6b2ce3a7a233cdb49e805e78578fa21b.jpg"
SRC4 = r"C:/Users/123/.workbuddy/clipboard-images/clipboard-2026-11-05T06-55-02-578Z-ac5d3639.jpg"
OUT_DIR = r"D:/code/wenyangku/wenyangku/assets/tutorial"


def export(src, name, long_side, quality):
    im = Image.open(src)
    im = ImageOps.exif_transpose(im).convert("RGB")
    w, h = im.size
    scale = long_side / float(max(w, h))
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    im = im.resize((nw, nh), Image.LANCZOS)
    out = "%s/%s.webp" % (OUT_DIR, name)
    im.save(out, "WEBP", quality=quality, method=6)
    print("%s  %sx%s -> %sx%s  %dKB" % (name, w, h, nw, nh, round(len(open(out, 'rb').read()) / 1024)))


import os

if os.path.exists(SRC3):
    export(SRC3, "flow3", 900, 84)
else:
    print("跳 flow3：原图已不存在（微信临时目录会清理），保留现有 flow3.webp")
export(SRC4, "flow4", 1400, 84)
