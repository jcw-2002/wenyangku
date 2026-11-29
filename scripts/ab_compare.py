# -*- coding: utf-8 -*-
"""
模拟对比：详情页主图显示宽度约 684~720 CSS px。
方案A：现状 —— 浏览器把 480px 放大到 720px（双线性）
方案B：高清 —— 预先生成 1440px 高清资产，浏览器缩到 720px 显示
画质差异一目了然。
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"
WORK = ROOT / "_work"

DISP = 720          # 详情页主图显示尺寸
TILE = 300          # 对比裁切块

for sid in ["p17", "p25"]:
    src = Image.open(SITE / f"{sid}.png").convert("RGB")
    W = src.size[0]

    # A: 浏览器放大 480 -> 720
    a = src.resize((DISP, DISP), Image.Resampling.BILINEAR)

    # B: 高清资产 1440，再缩到显示尺寸 720
    hd = src.resize((1440, 1440), Image.LANCZOS).filter(
        ImageFilter.UnsharpMask(radius=1.4, percent=70, threshold=2))
    b = hd.resize((DISP, DISP), Image.LANCZOS)

    # 取同一内容区域：中心 300x300
    c = DISP // 2
    a_c = a.crop((c - TILE // 2, c - TILE // 2, c + TILE // 2, c + TILE // 2))
    b_c = b.crop((c - TILE // 2, c - TILE // 2, c + TILE // 2, c + TILE // 2))

    # 拼图：左A 右B，放大 1.6 倍便于肉眼看
    Z = 1.6
    tw = int(TILE * Z)
    canvas = Image.new("RGB", (tw * 2 + 20, tw + 46), (255, 255, 255))
    canvas.paste(a_c.resize((tw, tw), Image.NEAREST), (0, 40))
    canvas.paste(b_c.resize((tw, tw), Image.NEAREST), (tw + 20, 40))
    p = WORK / f"ab_{sid}.png"
    canvas.save(p)
    print(f"{sid}: A(现状480放大) | B(高清1440)  -> {p}")

print("\n提示：AB 图为局部放大 1.6 倍，便于比较线条锐利度。")
