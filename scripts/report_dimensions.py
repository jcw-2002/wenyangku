# -*- coding: utf-8 -*-
"""盘点：站内 57 张纹样 vs D:\\纹样 各处素材 的实际尺寸。"""
import os
from pathlib import Path
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"
SRC = Path("D:/纹样")


def info(p):
    try:
        im = Image.open(p)
        return im.size, im.mode, p.stat().st_size
    except Exception as e:
        return None, str(e), p.stat().st_size if p.exists() else 0


print("=" * 78)
print("站内 assets/patterns  (57 张)")
print("=" * 78)
rows = []
for i in range(1, 58):
    f = SITE / f"p{i:02d}.png"
    (w, h), mode, sz = info(f)
    rows.append((i, w, h, mode, sz))
    if w < 800:
        flag = "  <-- 低清"
    else:
        flag = ""
    print(f"p{i:02d}  {w:>5}x{h:<5} {mode:<5} {sz/1024:>8.1f} KB{flag}")

lo = [r for r in rows if r[1] < 800]
print(f"\n站内合计: {len(rows)} 张，其中 <800px 的有 {len(lo)} 张")
print("低清清单:", " ".join(f"p{r[0]:02d}({r[1]}px)" for r in lo))

print()
print("=" * 78)
print("D:\\纹样  —  根目录 webp")
print("=" * 78)
for f in sorted(SRC.glob("*.webp")):
    (w, h), mode, sz = info(f)
    tag = " [1200]" if "_fw1200" in f.name else ""
    print(f"{w:>5}x{h:<5} {sz/1024:>8.1f} KB{tag}  {f.name}")

for sub in ["苗族纹样", "新建文件夹"]:
    d = SRC / sub
    if not d.exists():
        continue
    print()
    print("=" * 78)
    print(f"D:\\纹样\\{sub}")
    print("=" * 78)
    for f in sorted(d.iterdir()):
        if f.is_file():
            (w, h), mode, sz = info(f)
            print(f"{w:>5}x{h:<5} {mode:<5} {sz/1024:>8.1f} KB  {f.name}")
