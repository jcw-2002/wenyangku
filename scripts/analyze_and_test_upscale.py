# -*- coding: utf-8 -*-
"""分析低清纹样特征，判断适合的放大策略；并生成放大样例做对比。"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"
WORK = ROOT / "_work"
WORK.mkdir(exist_ok=True)

samples = ["p17", "p25", "p33", "p46", "p30", "p41", "p05"]

print(f"{'id':<5}{'尺寸':<12}{'唯一色':>8}{'边缘占比':>10}{'均值梯度':>10}  说明")
print("-" * 72)
for sid in samples:
    f = SITE / f"{sid}.png"
    im = Image.open(f).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    # 唯一色
    flat = a.reshape(-1, 3)
    uniq = len(np.unique(flat, axis=0))
    # 梯度
    g = np.asarray(im.convert("L")).astype(np.float32)
    gx = np.abs(np.diff(g, axis=1)).mean()
    gy = np.abs(np.diff(g, axis=0)).mean()
    grad = (gx + gy) / 2
    # 边缘占比（相邻差 > 25 的比例）
    dx = np.abs(np.diff(g, axis=1))
    edge = (dx > 25).mean()
    kind = "平面矢量感" if edge < 0.06 and uniq < 20000 else "渐变/照片感"
    print(f"{sid:<5}{str(im.size):<12}{uniq:>8}{edge*100:>9.1f}%{grad:>10.1f}  {kind}")

print()
print("=" * 72)
print("放大样例：p17 (480 -> 1440)")
print("=" * 72)
src = Image.open(SITE / "p17.png").convert("RGB")
print("原图:", src.size, "唯一色:", len(np.unique(np.asarray(src).reshape(-1, 3), axis=0)))

T = 1440
up_l = src.resize((T, T), Image.LANCZOS)
up_s = up_l.filter(ImageFilter.UnsharpMask(radius=1.6, percent=55, threshold=3))

for name, im in [("lanczos", up_l), ("lanczos+usm", up_s)]:
    p = WORK / f"test_p17_{name}.png"
    im.save(p)
    print(f"{name:<14} {im.size}  {p.stat().st_size/1024:.0f} KB")

# 裁一块放大对比（原图 200x200 区域）
box = (140, 140, 340, 340)
crop_src = src.crop(box).resize((400, 400), Image.NEAREST)  # 原图最近邻放大作为"浏览器也救不回"的参照
crop_s = up_s.crop((box[0]*3, box[1]*3, box[2]*3, box[3]*3))
cmp_img = Image.new("RGB", (820, 400), (255, 255, 255))
cmp_img.paste(crop_src, (0, 0))
cmp_img.paste(crop_s, (420, 0))
cmp_img.save(WORK / "upscale_p17_compare.png")
print("对比图 ->", WORK / "upscale_p17_compare.png")
