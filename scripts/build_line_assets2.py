# -*- coding: utf-8 -*-
"""第二批线稿素材生成：_work/line_clean2/*.png -> assets/line/pXX.webp
沿用第一批的规则（内容占比对齐彩色版，切换视图不跳），映射见 _work/line_map2.json。
"""
import os, sys, json, argparse
import numpy as np
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLEAN = os.path.join(ROOT, '_work', 'line_clean2')
PAT = os.path.join(ROOT, 'assets', 'patterns')
OUT = os.path.join(ROOT, 'assets', 'line')
SIZE = 1400


def content_bbox_color(img):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    m = np.abs(g.astype(np.int16) - 255) > 12
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def content_bbox_line(img):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    m = g < 200
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--size', type=int, default=SIZE)
    ap.add_argument('--map', default=os.path.join(ROOT, '_work', 'line_map2.json'))
    a = ap.parse_args()
    mapping = json.load(open(a.map, encoding='utf-8'))
    os.makedirs(OUT, exist_ok=True)
    S = a.size
    total = 0
    for src, pid in mapping.items():
        lf = os.path.join(CLEAN, os.path.splitext(src)[0] + '.png')
        line = cv2.imread(lf, cv2.IMREAD_COLOR)
        assert line is not None, f'无法读取 {lf}'
        pat = cv2.imread(os.path.join(PAT, pid + '.webp'), cv2.IMREAD_COLOR)
        assert pat is not None, f'缺少彩色版 {pid}'
        lx0, ly0, lx1, ly1 = content_bbox_line(line)
        px0, py0, px1, py1 = content_bbox_color(pat)
        pw, ph = pat.shape[1], pat.shape[0]
        target = max(px1 - px0, py1 - py0) / max(pw, ph)
        lw, lh = lx1 - lx0, ly1 - ly0
        cur = max(lw, lh) / max(line.shape[1], line.shape[0])
        crop = line[ly0:ly1, lx0:lx1]
        scale = (target * S) / max(lw, lh)
        nw, nh = max(1, int(round(lw * scale))), max(1, int(round(lh * scale)))
        interp = cv2.INTER_AREA if nw < lw else cv2.INTER_CUBIC
        rs = cv2.resize(crop, (nw, nh), interpolation=interp)
        canvas = np.full((S, S, 3), 255, np.uint8)
        oy, ox = (S - nh) // 2, (S - nw) // 2
        canvas[oy:oy + nh, ox:ox + nw] = rs
        out = os.path.join(OUT, pid + '.webp')
        cv2.imwrite(out, canvas, [cv2.IMWRITE_WEBP_QUALITY, 95])
        kb = os.path.getsize(out) / 1024
        total += kb
        print(f'{src:12s} -> {pid}.webp  {kb:7.1f} KB  占比 彩色={target:.3f} 线稿原={cur:.3f} 缩放={scale:.2f}x')
    print(f'\n共 {len(mapping)} 个，合计 {total/1024:.2f} MB  输出: {OUT}')


if __name__ == '__main__':
    main()
