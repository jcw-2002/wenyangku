# -*- coding: utf-8 -*-
"""比对 blobs 中的 p17 候选文件 与 站内 480px 版，判断是否为真高清原图。"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"
WORK = ROOT / "_work"

CANDS = {
    "blob44d13": r"C:/Users/123/.workbuddy/blobs/44/44d13ba1e80266b6045946d3baf2dc9a0caa266abd17ea95c9c3e0abfbfe9225.png",
    "blobf8":    r"C:/Users/123/.workbuddy/blobs/f8/f887bf6046d0105380facd8e821af7f1eef756766a1873fa451e2dea000db012.png",
    "blobf76f":  r"C:/Users/123/.workbuddy/blobs/f7/f76f06fa68d43513d5be5a2af9ba5320383280177918b277814d5853544c09c1.png",
    "blob82":    r"C:/Users/123/.workbuddy/blobs/82/82f968a811aafa8d375aa2cc5a0fb7df751902761001986e7827c5a659aed899.jpg",
}

def uniq(im):
    return len(np.unique(np.asarray(im.convert("RGB")).reshape(-1, 3), axis=0))

site = Image.open(SITE / "p17.png").convert("RGB")
print("站内 p17:", site.size, f"唯一色={uniq(site)}")
print()

site_up = site.resize((1024, 1024), Image.LANCZOS)
sa = np.asarray(site_up).astype(np.float32)

tiles = []
for name, p in CANDS.items():
    im = Image.open(p)
    mode = im.mode
    rgb = im.convert("RGB")
    # 与站内放大版做逐像素 MSE（同尺寸 1024）
    if rgb.size != (1024, 1024):
        rgb = rgb.resize((1024, 1024), Image.LANCZOS)
    a = np.asarray(rgb).astype(np.float32)
    mse = ((a - sa) ** 2).mean()
    psnr = 10 * np.log10(255 ** 2 / (mse + 1e-9))
    print(f"{name:<10} {im.size} mode={mode:<5} 唯一色={uniq(im):>7}  "
          f"vs站内放大MSE={mse:8.1f} PSNR={psnr:5.1f}dB  {Path(p).stat().st_size/1024:.0f}KB")
    tiles.append((name, im.convert("RGB")))

# 生成对比图：站内480放大 vs 每个候选，中心 300px 区域
C = 1024 // 2
T = 300
def crop1024(im):
    if im.size != (1024, 1024):
        im = im.resize((1024, 1024), Image.LANCZOS)
    return im.crop((C - T // 2, C - T // 2, C + T // 2, C + T // 2))

parts = [("站内480->1024", site_up)] + tiles
Z = 1.1
tw = int(T * Z)
canvas = Image.new("RGB", (tw * len(parts) + 10 * (len(parts) - 1), tw + 8), (255, 255, 255))
x = 0
for nm, im in parts:
    canvas.paste(crop1024(im).resize((tw, tw), Image.NEAREST), (x, 4))
    x += tw + 10
out = WORK / "p17_candidates_cmp.png"
canvas.save(out)
print("\n对比图(从左到右: 站内480放大, " + ", ".join(n for n, _ in tiles) + ")")
print("->", out)
