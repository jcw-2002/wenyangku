# -*- coding: utf-8 -*-
"""去除豆包生成图右下角「豆包生成」水印（inpaint 版）。

水印位置（1920x1920 图，程序检测确认）：
  文字块约 x[1580,1895] y[1805,1890]，距右缘约 25px、距底约 30px。

方法：在候选框内用局部阈值提取文字笔画掩膜（暗字/亮字两种极性），
膨胀后用 TELEA inpaint 修复，适配渐变背景，不产生条带痕迹。
"""
import cv2
import numpy as np
from pathlib import Path
import shutil

RAW = Path("_work/raw")
OUT = Path("_work/clean")
OUT.mkdir(exist_ok=True)

# 水印候选框（含余量）
X1, X2, Y1, Y2 = 1560, 1915, 1795, 1900


def build_mask(crop: np.ndarray) -> np.ndarray:
    """在候选框内提取文字掩膜。"""
    g = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
    mask = np.zeros(g.shape, np.uint8)
    for polarity in ("dark", "light"):
        if polarity == "dark":
            _, th = cv2.threshold(g, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
        else:
            _, th = cv2.threshold(g, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        n, lab, stats, _ = cv2.connectedComponentsWithStats(th)
        for i in range(1, n):
            x, y, w, h, area = stats[i]
            # 文字笔画尺寸过滤
            if 8 <= w <= 260 and 10 <= h <= 95 and area >= 40:
                mask[lab == i] = 255
    return mask


def remove_watermark(img: np.ndarray) -> tuple[np.ndarray, int]:
    crop = img[Y1:Y2, X1:X2].copy()
    mask = build_mask(crop)
    n_px = int((mask > 0).sum())
    if n_px < 100:
        # 掩膜提取失败：整框膨胀修复（保险）
        mask = np.full(crop.shape[:2], 255, np.uint8)
        n_px = -1
    else:
        mask = cv2.dilate(mask, np.ones((9, 9), np.uint8))
    crop = cv2.inpaint(crop, mask, 5, cv2.INPAINT_TELEA)
    img[Y1:Y2, X1:X2] = crop
    return img, n_px


def edge_density(g, y1, y2, x1, x2):
    r = g[y1:y2, x1:x2]
    gr = cv2.morphologyEx(r, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8))
    return (gr > 25).mean()


def main():
    # 备份
    backup = RAW.parent / "raw_backup"
    backup.mkdir(exist_ok=True)
    results = []
    for i in range(1, 29):
        src = RAW / f"img{i:02d}.jpg"
        img = cv2.imread(str(src))
        g_before = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        d_before = edge_density(g_before, Y1, Y2, X1, X2)
        img2, n_px = remove_watermark(img)
        g_after = cv2.cvtColor(img2, cv2.COLOR_BGR2GRAY)
        d_after = edge_density(g_after, Y1, Y2, X1, X2)
        cv2.imwrite(str(OUT / f"img{i:02d}.png"), img2)
        results.append((i, d_before, d_after, n_px))
    for i, db, da, n in results:
        flag = "OK" if da < 0.03 or da < db * 0.5 else "CHECK"
        print(f"img{i:02d}: 边缘密度 {db:.4f} -> {da:.4f}  掩膜px={n}  {flag}")


if __name__ == "__main__":
    main()
