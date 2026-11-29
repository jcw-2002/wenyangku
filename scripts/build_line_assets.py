# -*- coding: utf-8 -*-
"""把去水印后的线稿图处理成站点素材 assets/line/pXX.webp。

处理：
  1. 按内容包围盒居中；
  2. 缩放，使内容占比与对应彩色版纹样一致（切换视图时视觉大小不跳）；
  3. 输出 1400x1400 白底无损 WebP。

映射关系由 _work/line_map.json 提供。
"""
import os, sys, json, argparse
import numpy as np
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLEAN = os.path.join(ROOT, '_work', 'line_clean')
PAT = os.path.join(ROOT, 'assets', 'patterns')
OUT = os.path.join(ROOT, 'assets', 'line')
SIZE = 1400


def content_bbox_color(img):
    """彩色纹样：非白像素的包围盒。"""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    m = np.abs(g.astype(np.int16) - 255) > 12
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def content_bbox_line(img):
    """线稿：深色线条的包围盒（略微外扩以包含抗锯齿边缘）。"""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    m = g < 200
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--size', type=int, default=SIZE)
    a = ap.parse_args()
    import os.path as P
    mapf = P.join(ROOT, '_work', 'line_map.json')
    mapping = json.load(open(mapf, encoding='utf-8'))
    os.makedirs(OUT, exist_ok=True)

    for src, pid in mapping.items():
        lf = P.join(CLEAN, src.replace('.jpg', '.png'))
        line = cv2.imread(lf, cv2.IMREAD_COLOR)
        pat = cv2.imread(P.join(PAT, pid + '.webp'), cv2.IMREAD_COLOR)
        lx0, ly0, lx1, ly1 = content_bbox_line(line)
        px0, py0, px1, py1 = content_bbox_color(pat)
        pw, ph = pat.shape[1], pat.shape[0]
        target = max(px1 - px0, py1 - py0) / max(pw, ph)     # 彩色版内容占比
        lw, lh = lx1 - lx0, ly1 - ly0
        cur = max(lw, lh) / max(line.shape[1], line.shape[0])
        S = a.size
        # 目标：裁剪出的内容，其最长边在 SxS 画布上占 target 比例
        crop = line[ly0:ly1, lx0:lx1]
        scale = (target * S) / max(lw, lh)
        nw, nh = max(1, int(round(lw * scale))), max(1, int(round(lh * scale)))
        interp = cv2.INTER_AREA if nw < lw else cv2.INTER_CUBIC
        rs = cv2.resize(crop, (nw, nh), interpolation=interp)
        canvas = np.full((S, S, 3), 255, np.uint8)
        oy, ox = (S - nh) // 2, (S - nw) // 2
        canvas[oy:oy + nh, ox:ox + nw] = rs
        out = P.join(OUT, pid + '.webp')
        # q95：与无损在 1:1 密集细线区无可见差异，体积约为其一半
        cv2.imwrite(out, canvas, [cv2.IMWRITE_WEBP_QUALITY, 95])
        kb = os.path.getsize(out) / 1024
        print(f'{src} -> {pid}.webp  {S}x{S}  {kb:7.1f} KB  '
              f'内容占比 彩色={target:.3f} 线稿原={cur:.3f} 缩放={scale:.2f}x')
    print('\n输出目录:', OUT)


if __name__ == '__main__':
    main()
