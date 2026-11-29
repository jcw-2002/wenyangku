# -*- coding: utf-8 -*-
"""分析纹样图片主色，分为 彩色(color) / 蓝色(blue) / 白色(white)，
并把「首页滚动条」的展示顺序（彩色→蓝色→白色）写入 data.js 末尾。

用法： python scripts/classify_tone.py [--write]

判定思路（HSV 统计 + Hasler-Süsstrunk 色彩丰富度）：
  sat  = 有效彩色像素占比（S>0.28 且 V>0.16）
  blue = 彩色像素中蓝/靛色（色相 185°~268°）的占比
  v    = 平均明度
  纯黑白线稿 sat≈0；靛蓝布 blue≈100%、明度低；彩色纹样色相分散、丰富度高。

变化记录：初版只按 sat>=0.14 判彩色，导致偏灰的深色纹样（如 p62、p08）排到了
彩色组最前面，滚动条一开头看起来仍是"黑白图"。现改为按色彩丰富度排序，
并加入 v / blue 联合判定。
"""
import colorsys
import math
import os
import re
import sys
from collections import Counter

from PIL import Image

ROOT = r"D:/code/wenyangku/wenyangku"
DATA = os.path.join(ROOT, "data.js")

s = open(DATA, encoding="utf-8").read()
pairs = re.findall(r"\{ id: '([^']*)', name: '([^']*)'.*?image: 'assets/(patterns/[^']*?)'", s, re.S)


def analyze(path):
    im = Image.open(path).convert("RGB")
    im.thumbnail((112, 112))
    px = list(im.getdata())
    n = float(len(px))
    sat_px = blue_px = white_px = 0
    vsum = 0.0
    rg = []
    yb = []
    for r, g, b in px:
        h, sa, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
        hd = h * 360
        vsum += v
        rg.append(r - g)
        yb.append(0.5 * (r + g) - b)
        if v > 0.86 and sa < 0.14:
            white_px += 1
        if sa > 0.28 and v > 0.16:
            sat_px += 1
            if 185 <= hd <= 268:
                blue_px += 1

    def ms(a):
        m = sum(a) / n
        sd = math.sqrt(sum((x - m) ** 2 for x in a) / n)
        return m, sd

    mrg, srg = ms(rg)
    myb, syb = ms(yb)
    coll = math.sqrt(srg ** 2 + syb ** 2) + 0.3 * math.sqrt(mrg ** 2 + myb ** 2)
    return dict(sat=sat_px / n, blue=(blue_px / sat_px if sat_px else 0.0),
                white=white_px / n, v=vsum / n, coll=coll)


def classify(d):
    if d["sat"] < 0.10:                       # 纯黑白 / 线稿
        return "white"
    if d["blue"] >= 0.55:                     # 靛蓝/藏青主色
        return "blue"
    if d["white"] >= 0.55 and d["sat"] < 0.20:  # 大面积留白
        return "white"
    if d["sat"] < 0.20 and d["v"] < 0.55:     # 深底低饱和（靛蓝布料照片）
        return "blue"
    return "color"


rows = []
for pid, name, rel in pairs:
    path = os.path.join(ROOT, "assets", rel.split("?")[0])
    if not os.path.exists(path):
        continue
    d = analyze(path)
    d["id"] = pid
    d["name"] = name
    d["tone"] = classify(d)
    rows.append(d)

print("总数", len(rows), Counter(r["tone"] for r in rows))

# 滚动顺序：彩色（最鲜艳在前）→ 蓝色 → 白色（最亮在前）
order = []
for tone, key in (("color", lambda x: -x["coll"]),
                  ("blue", lambda x: -x["coll"]),
                  ("white", lambda x: -x["v"])):
    group = sorted([r for r in rows if r["tone"] == tone], key=key)
    order.extend(group)
    print("\n%s（%d 件）:" % (tone, len(group)))
    for r in group[:6]:
        print("  %s %-14s coll=%5.1f sat=%3.0f%% blue=%3.0f%% v=%.2f"
              % (r["id"], r["name"][:14], r["coll"], r["sat"] * 100, r["blue"] * 100, r["v"]))
    if len(group) > 6:
        print("  ... 共 %d 件" % len(group))

if "--write" in sys.argv:
    tone_lines = ",\n  ".join("'%s': '%s'" % (r["id"], r["tone"]) for r in rows)
    order_lines = ", ".join("'%s'" % r["id"] for r in order)
    block = (
        "\n// 纹样主色分组（由 scripts/classify_tone.py 生成）：color 彩色 / blue 蓝色 / white 白色\n"
        "const PATTERN_TONES = {\n  %s\n};\n"
        "\n// 首页滚动条展示顺序（同一份脚本生成）：彩色全部在前 → 蓝色 → 白色\n"
        "const STRIP_ORDER = [%s];\n" % (tone_lines, order_lines)
    )
    s2 = re.sub(r"\n// 纹样主色分组[\s\S]*?\n\};\n", "\n", s)
    s2 = re.sub(r"\n// 首页滚动条展示顺序[\s\S]*?\];\n", "\n", s2)
    open(DATA, "w", encoding="utf-8").write(s2.rstrip() + "\n" + block)
    print("\n已写入 data.js：tone %d 条，order %d 条" % (len(rows), len(order)))
