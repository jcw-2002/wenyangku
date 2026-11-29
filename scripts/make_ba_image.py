# -*- coding: utf-8 -*-
"""生成"修复前 vs 修复后"对比图 —— 按详情页主图真实显示尺寸渲染。

详情页主图槽位约 684 CSS px（detail.css: .detail-hero 右列 480px + main-svg-wrap 92%），
旧的 480px 源图放大到 684 就会糊；新的 1400px 源图缩到 684 则锐利。
再给一组"2x 视网膜 1:1"局部放大，呈现高 DPI 屏下的真实观感。
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"
OLD = SITE / "_pre_hd_backup"
WORK = ROOT / "_work"

DISP = 684          # 详情页主图实际显示尺寸（CSS px）
PAD = 18
LABEL_H = 34
SAMPLES = ["p17", "p25"]
ZOOM_SAMPLES = ["p17", "p25", "p33", "p46"]

try:
    font = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 22)
    font_s = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 17)
except Exception:
    font = font_s = ImageFont.load_default()


def load(sid, new=False):
    p = (SITE / f"{sid}.webp") if new else (OLD / f"{sid}.png")
    return Image.open(p).convert("RGB")


# ---------- 主对比：模拟浏览器在 684 CSS px 下的渲染 ----------
cols = len(SAMPLES)
W = PAD + cols * (DISP + PAD)
H = LABEL_H * 2 + 2 * (DISP + PAD) + PAD
canvas = Image.new("RGB", (W, H), (250, 247, 240))
d = ImageDraw.Draw(canvas)

d.text((PAD, 7), "修复前：480px 源图 → 浏览器放大到 684px 显示（边缘发虚、细节糊成一片）",
       fill=(176, 58, 48), font=font_s)
y1 = LABEL_H + PAD // 2
for i, sid in enumerate(SAMPLES):
    im = load(sid).resize((DISP, DISP), Image.Resampling.BICUBIC)   # 浏览器放大的近似
    x = PAD + i * (DISP + PAD)
    canvas.paste(im, (x, y1))
    d.text((x + 6, y1 + DISP + 4), f"{sid}  480×480", fill=(120, 120, 120), font=font_s)

y2label = y1 + DISP + PAD + 22
d.text((PAD, y2label), "修复后：1400px 高清重建 → 缩到 684px 显示（线条锐利、图案清晰）",
       fill=(26, 116, 66), font=font_s)
y2 = y2label + LABEL_H
for i, sid in enumerate(SAMPLES):
    im = load(sid, new=True).resize((DISP, DISP), Image.Resampling.LANCZOS)
    x = PAD + i * (DISP + PAD)
    canvas.paste(im, (x, y2))
    d.text((x + 6, y2 + DISP + 4), f"{sid}  1400×1400", fill=(120, 120, 120), font=font_s)

out = WORK / "before_after_final.png"
canvas.save(out)
print("主对比 ->", out, canvas.size)

# ---------- 视网膜 1:1 局部：2x 屏下真实物理像素 ----------
RETINA = DISP * 2       # 1368 物理像素
ROI = 420               # 裁切区域（1:1 物理像素呈现）
tiles = []
for sid in ZOOM_SAMPLES:
    o = load(sid).resize((RETINA, RETINA), Image.Resampling.BICUBIC)
    n = load(sid, new=True).resize((RETINA, RETINA), Image.Resampling.LANCZOS)
    box = (RETINA // 2 - ROI // 2, RETINA // 2 - ROI // 2,
           RETINA // 2 + ROI // 2, RETINA // 2 + ROI // 2)
    tiles.append((o.crop(box), n.crop(box)))

W2 = PAD + len(tiles) * (ROI + PAD)
H2 = LABEL_H + 2 * (ROI + PAD) + PAD
c2 = Image.new("RGB", (W2, H2), (250, 247, 240))
d2 = ImageDraw.Draw(c2)
d2.text((PAD, 7), "2x 视网膜屏 1:1 物理像素局部对比（上=修复前   下=修复后）",
        fill=(40, 40, 40), font=font_s)
for i, (o, n) in enumerate(tiles):
    x = PAD + i * (ROI + PAD)
    c2.paste(o, (x, LABEL_H))
    c2.paste(n, (x, LABEL_H + ROI + PAD))
out2 = WORK / "before_after_zoom.png"
c2.save(out2)
print("视网膜局部 ->", out2, c2.size)
