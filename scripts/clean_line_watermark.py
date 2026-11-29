# -*- coding: utf-8 -*-
"""去除线稿图右下角「豆包AI生成」水印。

与陶瓷瓶效果图不同，线稿图的纹样是圆形/放射形，水印落在**纯白背景**上，
因此不需要逆混合反解 alpha —— 直接用掩膜置白即可完全去除，且无任何残留。

判据（三重保险）：
  1. 水印像素 = 浅灰(160<g<250) 且 7x7 邻域内无深色(<140)线条像素；
  2. 掩膜膨胀 4px 后仍与深色像素保持安全距离；
  3. 处理后复检：水印区不应再检出浅灰结构。

用法：
  python scripts/clean_line_watermark.py --src _work/line_raw --out _work/line_clean
  python scripts/clean_line_watermark.py --src _work/line_raw --out _work/line_clean --apply
"""
import os, sys, glob, argparse
import numpy as np
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def detect_watermark(g):
    dark = (g < 140).astype(np.uint8)
    dark_dil = cv2.dilate(dark, np.ones((7, 7), np.uint8)).astype(bool)
    light = (g > 160) & (g < 250)
    m = (light & ~dark_dil).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros_like(m)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] >= 40:
            keep[lab == i] = 1
    return keep


def zone_of(h, w):
    """水印期望区域：豆包水印按 min(w,h) 等比缩放，右下角固定边距。"""
    s = min(w, h)
    x0 = int(w - 0.20 * s)      # 306/1920 ≈ 0.159，留足余量
    y0 = int(h - 0.11 * s)      # 73+34 /1920 ≈ 0.056，留足余量
    return x0, y0


def process(fp, outdir, apply_):
    name = os.path.basename(fp)
    img = cv2.imread(fp)
    h, w = img.shape[:2]
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    m = detect_watermark(g)
    x0, y0 = zone_of(h, w)
    zone = np.zeros_like(m)
    zone[y0:, x0:] = 1
    m = m & zone
    ys, xs = np.where(m)
    if len(ys) == 0:
        print(f'{name}: 未检出，跳过')
        return None
    bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    # 膨胀掩膜，覆盖抗锯齿边缘
    md = cv2.dilate(m, np.ones((9, 9), np.uint8))

    dark = (g < 140)
    overlap = int((md.astype(bool) & dark).sum())
    if overlap:
        # 水印压在纹样线条上：只置白「浅色像素」，绝不触碰深色线条，
        # 避免把纹样描边一并擦掉。
        md = md & (~dark).astype(np.uint8)
        print(f'{name}: 水印与线条重叠 {overlap}px，改用「仅置白浅色像素」模式')

    out = img.copy()
    bg = np.median(g[md == 0][(g[md == 0] > 248)]) if (md == 0).any() else 255.0
    bg = int(round(bg)) if not np.isnan(bg) else 255
    out[md > 0] = (bg, bg, bg)

    # 复检
    g2 = cv2.cvtColor(out, cv2.COLOR_BGR2GRAY)
    resid = detect_watermark(g2)
    resid[:y0, :] = 0
    resid[:, :x0] = 0
    rr = int(resid.sum())
    print(f'{name}: bbox=x[{bx0},{bx1}) y[{by0},{by1}) {bx1-bx0}x{by1-by0}  '
          f'掩膜={int(m.sum())}px 膨胀后={int(md.sum())}px 背景灰值={bg}  '
          f'处理后残留={rr}px  {"✅" if rr == 0 else "⚠️"}')

    # 4 宫格对比图（原图 / 处理后 / 放大差异）
    if apply_:
        os.makedirs(outdir, exist_ok=True)
        cv2.imwrite(os.path.join(outdir, name.replace('.jpg', '.png')), out)
    visdir = os.path.join(ROOT, '_work', 'wm_check')
    os.makedirs(visdir, exist_ok=True)
    p = 40
    ry0, ry1 = max(0, by0 - p), min(h, by1 + p)
    rx0, rx1 = max(0, bx0 - p), min(w, bx1 + p)
    a = img[ry0:ry1, rx0:rx1]
    b = out[ry0:ry1, rx0:rx1]
    diff = np.clip(np.abs(a.astype(np.int16) - b.astype(np.int16)).sum(axis=2) * 3, 0, 255).astype(np.uint8)
    diff = cv2.cvtColor(diff, cv2.COLOR_GRAY2BGR)
    sep = np.full((a.shape[0], 6, 3), 200, np.uint8)
    row = np.hstack([a, sep, b, sep, diff])
    sc = min(1.0, 1500 / row.shape[1])
    if sc < 1:
        row = cv2.resize(row, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(visdir, name.replace('.jpg', '_4way.png')), row)
    return out


def scan_other(g):
    """全图扫描：是否在别处还有「浅灰且远离深色」的成片结构（其它水印）。"""
    m = detect_watermark(g)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    big = [(stats[i, cv2.CC_STAT_AREA], stats[i, cv2.CC_STAT_LEFT], stats[i, cv2.CC_STAT_TOP],
            stats[i, cv2.CC_STAT_WIDTH], stats[i, cv2.CC_STAT_HEIGHT])
           for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] >= 400]
    big.sort(reverse=True)
    return big


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=os.path.join(ROOT, '_work', 'line_raw'))
    ap.add_argument('--out', default=os.path.join(ROOT, '_work', 'line_clean'))
    ap.add_argument('--glob', default='*.jpg', help='源文件 glob，默认 *.jpg')
    ap.add_argument('--apply', action='store_true')
    a = ap.parse_args()

    for fp in sorted(glob.glob(os.path.join(a.src, a.glob))):
        g = cv2.cvtColor(cv2.imread(fp), cv2.COLOR_BGR2GRAY)
        others = scan_other(g)
        print(f'\n{os.path.basename(fp)} 浅灰成片区域(≥400px)：')
        for area, l, t, ww, hh in others[:6]:
            print(f'    area={area:6d}  x[{l},{l+ww}) y[{t},{t+hh})')
        process(fp, a.out, a.apply)
    print('\n完成' + ('' if a.apply else '（未写盘，加 --apply 输出）'))


if __name__ == '__main__':
    main()
