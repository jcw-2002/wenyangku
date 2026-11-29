# -*- coding: utf-8 -*-
"""从彩色纹样图自动生成线稿版（白底墨线）。

适用对象：创意装饰分类的矢量插画风纹样（色块 + 描边），
用颜色量化去噪后取单像素轮廓，再轻度加粗，得到与手绘线稿观感一致的线稿。

输出：assets/line/{pid}.webp（与彩色版同尺寸 1400×1400，位置天然对齐）
"""
import cv2
import numpy as np
from pathlib import Path

ROOT = Path(r"D:\code\wenyangku")
SRC = ROOT / "assets" / "patterns"
OUT = ROOT / "assets" / "line"
OUT.mkdir(parents=True, exist_ok=True)

# 已有豆包手绘线稿的纹样：不覆盖
KEEP_EXISTING = {"p33", "p34", "p36", "p37", "p38", "p46"}

INK = (0x20, 0x26, 0x3a)  # BGR -> #3a2620 墨色


def to_line(path, K=12, lo=30, hi=70, min_area=15, ink=INK):
    img = cv2.imread(str(path))
    h, w = img.shape[:2]

    # 1) 中值滤波 + 颜色量化，消除渐变/压缩噪点，保留色块结构
    blur = cv2.medianBlur(img, 5)
    Z = blur.reshape(-1, 3).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(Z, K, None, criteria, 4, cv2.KMEANS_PP_CENTERS)
    q = centers[labels.flatten()].reshape(img.shape).astype(np.uint8)
    q = cv2.medianBlur(q, 3)

    # 2) 单像素轮廓（Canny 在量化灰度图上）
    g = cv2.cvtColor(q, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(g, lo, hi, L2gradient=True)

    # 3) 去掉面积过小的碎点（噪点）
    n, lab, stats, _ = cv2.connectedComponentsWithStats(edges, 8)
    clean = np.zeros_like(edges)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] >= min_area:
            clean[lab == i] = 255

    # 4) 十字膨胀 1 次 —— 线宽约 2px @1400，缩放到页面尺寸后仍清晰
    cross = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8)
    clean = cv2.dilate(clean, cross, iterations=1)

    # 5) 白底 + 墨色线
    canvas = np.full((h, w, 3), 255, np.uint8)
    canvas[clean > 0] = ink
    return canvas


def main():
    # 只处理创意装饰分类里的纹样（从 data.js 读取）
    import re
    txt = (ROOT / "data.js").read_text(encoding="utf-8")
    entries = re.split(r"\n\s*\{\s*id: ", txt)
    creative = []
    for e in entries[1:]:
        pid = e.split("'")[1]
        c = re.search(r"cat: '(\w+)'", e)
        if c and c.group(1) == "creative":
            creative.append(pid)

    print(f"创意装饰纹样 {len(creative)} 个")

    made, skipped, missing = [], [], []
    for pid in creative:
        if pid in KEEP_EXISTING:
            skipped.append(pid)
            continue
        src = SRC / f"{pid}.webp"
        if not src.exists():
            missing.append(pid)
            continue
        canvas = to_line(src)
        out = OUT / f"{pid}.webp"
        cv2.imwrite(str(out), canvas, [cv2.IMWRITE_WEBP_QUALITY, 92])
        ink = (cv2.cvtColor(canvas, cv2.COLOR_BGR2GRAY) < 200).mean() * 100
        made.append((pid, out.stat().st_size // 1024, ink))

    print(f"新生成 {len(made)} 个：")
    for pid, kb, ink in made:
        print(f"  {pid}: {kb}KB  ink={ink:.1f}%")
    print(f"保留原手绘线稿 {len(skipped)} 个: {skipped}")
    if missing:
        print("缺失源图:", missing)


if __name__ == "__main__":
    main()
