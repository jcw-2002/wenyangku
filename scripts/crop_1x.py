# -*- coding: utf-8 -*-
"""裁出 1:1 原像素区域，用于判断源图本身是否已经发虚。"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"
WORK = ROOT / "_work"

for sid, box in [("p17", (170, 170, 330, 330)), ("p25", (150, 150, 330, 330))]:
    im = Image.open(SITE / f"{sid}.png").convert("RGB")
    c = im.crop(box)
    p = WORK / f"crop_{sid}_1x.png"
    c.save(p)
    print(f"{sid} 1:1 裁切 {c.size} -> {p}")

# 同时给 p30 (1200px 高清) 做同样尺寸裁切作参照
im = Image.open(SITE / "p30.png").convert("RGB")
c = im.crop((420, 420, 580, 580))
c.save(WORK / "crop_p30_1x.png")
print("p30 1:1 裁切", c.size, "-> 参照(1200px 源)")
