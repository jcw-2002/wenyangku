# -*- coding: utf-8 -*-
"""
纹样高清重建：把低分辨率纹样放大到 ~1400px（覆盖详情页 2x 屏所需的 ~1368 物理像素），
并施加边缘感知锐化，使线条在显示尺寸下明显更锐利。

安全措施：
- 首次运行前把原始文件备份到 _pre_hd_backup/（幂等，不覆盖已有备份）
- 已 >=1400px 的文件跳过，因此脚本可重复运行
- 绝不使用色彩量化（上次"变糊"事故的元凶）
"""
from pathlib import Path
import shutil
import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"
BACKUP = SITE / "_pre_hd_backup"

TARGET = 1400        # 目标最长边
MAX_FACTOR = 3.6     # 放大倍数上限
USM_RADIUS = 1.4
USM_PERCENT = 72
USM_THRESHOLD = 3

BACKUP.mkdir(exist_ok=True)
for f in SITE.glob("*.png"):
    if f.name.startswith("_"):
        continue
    dst = BACKUP / f.name
    if not dst.exists():
        shutil.copy2(f, dst)
print(f"原始文件已备份到 {BACKUP}")

print()
print(f"{'文件':<9}{'原尺寸':<13}{'新尺寸':<13}{'倍数':>6}{'原KB':>10}{'新KB':>10}  处理")
print("-" * 78)

changed, skipped = [], []
for i in range(1, 58):
    f = SITE / f"p{i:02d}.png"
    im = Image.open(f)
    w, h = im.size
    maxdim = max(w, h)
    kb_before = f.stat().st_size / 1024

    if maxdim >= TARGET:
        skipped.append(f"p{i:02d}({maxdim}px)")
        print(f"{'p%02d' % i:<9}{f'{w}x{h}':<13}{'—':<13}{'—':>6}{kb_before:>10.0f}{'—':>10}  跳过(已达标)")
        continue

    factor = min(TARGET / maxdim, MAX_FACTOR)
    nw, nh = round(w * factor), round(h * factor)
    im2 = im.convert("RGB").resize((nw, nh), Image.LANCZOS)
    im2 = im2.filter(ImageFilter.UnsharpMask(
        radius=USM_RADIUS, percent=USM_PERCENT, threshold=USM_THRESHOLD))
    im2.save(f, "PNG", optimize=True, compress_level=9)
    kb_after = f.stat().st_size / 1024

    changed.append((f"p{i:02d}", (w, h), (nw, nh)))
    print(f"{'p%02d' % i:<9}{f'{w}x{h}':<13}{f'{nw}x{nh}':<13}{factor:>6.2f}"
          f"{kb_before:>10.0f}{kb_after:>10.0f}  已高清化")

print()
print(f"已处理 {len(changed)} 张，跳过 {len(skipped)} 张")
kb = sum((SITE / f"{n}.png").stat().st_size for n, _, _ in changed) / 1024 / 1024
print(f"处理后 targets 合计 {kb:.1f} MB")
