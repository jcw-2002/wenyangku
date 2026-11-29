# -*- coding: utf-8 -*-
"""WebP 质量校验：对比 PNG 源与不同质量 WebP 在 100% 与显示尺寸下的差异。"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"
WORK = ROOT / "_work"

src = Image.open(SITE / "p17.png").convert("RGB")
sa = np.asarray(src).astype(np.float32)

print(f"{'质量':<10}{'体积KB':>9}{'PSNR(dB)':>10}{'最大像素差':>12}")
print("-" * 44)
imgs = {}
for q in (88, 90, 92, 93, 95, 97):
    p = WORK / f"q{q}.webp"
    src.save(p, "WEBP", quality=q, method=6)
    a = np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
    mse = ((a - sa) ** 2).mean()
    psnr = 10 * np.log10(255 ** 2 / (mse + 1e-9))
    print(f"q{q:<9}{p.stat().st_size/1024:>9.0f}{psnr:>10.2f}{np.abs(a-sa).max():>12.0f}")
    imgs[q] = Image.open(p).convert("RGB")

# 视觉对比：中心 320px，放大到显示尺寸(684)再对比
DISP = 684
cx, cy = src.size[0] // 2, src.size[1] // 2
half = 160
Z = 1.5
tw = int(320 * Z)
names = [("PNG(源)", src)] + [(f"q{q}", imgs[q]) for q in (90, 95, 97)]
canvas = Image.new("RGB", (tw * len(names) + 10 * (len(names) - 1), tw + 8), (255, 255, 255))
x = 0
for nm, im in names:
    disp = im.resize((DISP, DISP), Image.LANCZOS)          # 模拟显示尺寸
    crop = disp.crop((DISP//2 - 160, DISP//2 - 160, DISP//2 + 160, DISP//2 + 160))
    canvas.paste(crop.resize((tw, tw), Image.NEAREST), (x, 4))
    x += tw + 10
out = WORK / "webp_quality_cmp.png"
canvas.save(out)
print("\n视觉对比(左->右: PNG源, q90, q95, q97) ->", out)
