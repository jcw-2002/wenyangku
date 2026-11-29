# -*- coding: utf-8 -*-
"""去除陶瓷瓶效果图右下角「豆包AI生成」水印。

水印是"半透明白色文字"叠加在图上的，位置在所有图里完全一致。
因此采用两段式方案，而不是单纯 inpaint（inpaint 会把桌面边缘抹成锯齿）：

1. 用背景平滑的样本图估计水印 alpha 图（归一化形状）。
2. 对每张图求解最佳幅度 k：alpha = k * shape，用逆混合
   true = (obs - alpha*255) / (1 - alpha) 还原，k 由
   "水印区域的图像梯度总量最小" 自动确定（k 偏小则残留ghost，偏大则噪声放大，两端都会抬高梯度）。
3. 对极少数 alpha 很高的笔画核心做一次窄幅 inpaint 兜底。
"""
import cv2
import numpy as np
from pathlib import Path
import sys

RAW = Path("_work/raw_vase")
OUT = Path("_work/clean")
OUT.mkdir(parents=True, exist_ok=True)
TARGET = 1024
APPLY = "--apply" in sys.argv
DENOISE = "--no-denoise" not in sys.argv

# 水印候选框（含余量，1920x1920 图坐标，检测确认）
X1, X2, Y1, Y2 = 1552, 1918, 1788, 1912
BH, BW = Y2 - Y1, X2 - X1

# 背景平滑的样本图（用于估计 alpha 形状）
SMOOTH = [1, 3, 5, 6, 7, 13, 15, 20, 21, 24]


def detect(roi, thr=5):
    g = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
    bg = cv2.medianBlur(g, 61)
    _, m1 = cv2.threshold(cv2.subtract(g, bg), thr, 255, cv2.THRESH_BINARY)
    _, m2 = cv2.threshold(cv2.absdiff(g, bg), thr + 4, 255, cv2.THRESH_BINARY)
    return cv2.morphologyEx(cv2.bitwise_or(m1, m2), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))


def inpaint_clean(img, thr=5, dil=7):
    out = img.copy()
    roi = out[Y1:Y2, X1:X2]
    m = cv2.dilate(detect(roi, thr), np.ones((dil, dil), np.uint8))
    out[Y1:Y2, X1:X2] = cv2.inpaint(roi, m, 4, cv2.INPAINT_TELEA)
    return out


def build_alpha_shape():
    shapes = []
    for n in SMOOTH:
        raw = cv2.imread(str(RAW / f"img{n:02d}.jpg")).astype(np.float32)
        cln = inpaint_clean(cv2.imread(str(RAW / f"img{n:02d}.jpg"))).astype(np.float32)
        r, c = raw[Y1:Y2, X1:X2], cln[Y1:Y2, X1:X2]
        a = np.clip((r - c) / np.clip(255.0 - c, 25, None), 0, 1)
        shapes.append(a)
    a = np.percentile(np.stack(shapes), 80, axis=0)
    a /= max(a.max(), 1e-6)
    a = cv2.GaussianBlur(a, (3, 3), 0)          # 抹掉估计噪声
    return np.clip(a / max(a.max(), 1e-6), 0, 1)


ALPHA_SHAPE = None
CORE = None


def unblend(img, k):
    out = img.astype(np.float32).copy()
    a = np.clip(ALPHA_SHAPE * k, 0, 0.985)
    roi = out[Y1:Y2, X1:X2]
    m = (a.max(axis=2) > 0.03)[..., None]
    rec = np.where(m, (roi - a * 255.0) / (1.0 - a), roi)
    roi[:] = np.clip(rec, 0, 255)
    return out.astype(np.uint8)


def gradient_energy(img):
    """水印区域经轻微平滑后的梯度总量：ghost 残留与噪声放大都会抬高它。"""
    g = cv2.cvtColor(img[Y1:Y2, X1:X2], cv2.COLOR_BGR2GRAY).astype(np.float32)
    g = cv2.GaussianBlur(g, (0, 0), 1.6)
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    mag = np.sqrt(gx * gx + gy * gy)
    sel = CORE > 0.25
    return float(mag[sel].mean()) if sel.any() else 0.0


def solve_k(img):
    ks = np.arange(0.30, 1.75, 0.02)
    vals = [(k, gradient_energy(unblend(img, k))) for k in ks]
    return min(vals, key=lambda t: t[1])


def denoise_region(img):
    """逆混合会把该处的 JPEG 噪声放大成斑块，用边缘保持的 bilateral 轻扫一遍。
    只在 alpha>0.05 的区域生效，桌面硬边由 bilateral 自己保住。"""
    if not DENOISE:
        return img
    roi = img[Y1:Y2, X1:X2]
    sm = cv2.bilateralFilter(roi, 9, 22, 9)
    w = cv2.GaussianBlur((CORE > 0.05).astype(np.float32), (3, 3), 0)[..., None]
    img[Y1:Y2, X1:X2] = (roi * (1 - w) + sm * w).astype(np.uint8)
    return img


def finish(img):
    """对 alpha 极高的笔画核心做一次窄幅 inpaint（此时周围已被逆混合修正，填充值可靠）。"""
    core = CORE > 0.80
    if core.any():
        m = np.zeros((BH, BW), np.uint8)
        m[core] = 255
        m = cv2.dilate(m, np.ones((7, 7), np.uint8))
        roi = img[Y1:Y2, X1:X2]
        img[Y1:Y2, X1:X2] = cv2.inpaint(roi, m, 3, cv2.INPAINT_TELEA)
    return denoise_region(img)


def main():
    global ALPHA_SHAPE, CORE
    ALPHA_SHAPE = build_alpha_shape()
    CORE = ALPHA_SHAPE.max(axis=2)
    np.save("_work/shape1.npy", ALPHA_SHAPE)
    print(f"alpha 形状: 峰值=1.00  >0.25 像素={int((CORE > .25).sum())}  >0.80 像素={int((CORE > .80).sum())}\n")

    for i in range(1, 29):
        img = cv2.imread(str(RAW / f"img{i:02d}.jpg"))
        before = gradient_energy(img)
        k, mid = solve_k(img)
        img = unblend(img, k)
        img = finish(img)
        after = gradient_energy(img)
        out = cv2.resize(img, (TARGET, TARGET), interpolation=cv2.INTER_AREA)
        if APPLY:
            cv2.imwrite(str(OUT / f"img{i:02d}.png"), out)
        print(f"img{i:02d}: k={k:.2f}  梯度 {before:7.2f} -> {after:6.2f}  (中间态 {mid:6.2f})")


if __name__ == "__main__":
    main()
