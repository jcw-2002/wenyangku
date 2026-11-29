# -*- coding: utf-8 -*-
"""
生成「淡紫色调」国家轮廓素材：越南 / 老挝 / 法国（本土+科西嘉）

数据源：Natural Earth 1:50m Admin 0 Countries（ne50.json）
投影：Web Mercator，正北朝上
画布：统一 1600x1200，国家轮廓居中最大化，四周留白 PAD
输出：每个国家 SVG（矢量，透明底）+ PNG（透明底）+ PNG（白底）

配色与中国地图素材保持一致（淡紫同色系）：
    陆地 #E8DCF8 / 国界·海岸 #9F7FD0
"""
import json
import math
import os
from PIL import Image, ImageDraw

SRC = "ne50.json"
W, H = 1600, 1200
PAD = 120                     # 内容到画布边缘的留白

C_LAND = "#E8DCF8"            # 陆地填充：淡紫
C_BORDER = "#9F7FD0"          # 国界/海岸：紫

# keep: 只保留 bbox 中心落在该经纬矩形内的多边形（用于法国剔除海外领地）
COUNTRIES = [
    dict(key="vietnam", name="Vietnam", label="越南", keep=None),
    dict(key="laos",    name="Laos",    label="老挝", keep=None),
    dict(key="france",  name="France",  label="法国", keep=(-6.5, 40.5, 11.0, 52.0)),
]


# ---------------- 投影 ----------------
def merc(lon, lat):
    return lon, math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


class Frame:
    """mercator -> 画布像素（等比 + 居中 + 正北朝上）"""

    def __init__(self, bb, box):
        x0, y0, x1, y1 = bb
        bx0, by0, bx1, by1 = box
        bw, bh = bx1 - bx0, by1 - by0
        sx, sy = (x1 - x0) or 1e-9, (y1 - y0) or 1e-9
        self.s = min(bw / sx, bh / sy)
        self.ox = bx0 + (bw - sx * self.s) / 2 - x0 * self.s
        self.oy = by0 + (bh - sy * self.s) / 2
        self.ymax = y1

    def __call__(self, lon, lat):
        x, y = merc(lon, lat)
        return self.ox + x * self.s, self.oy + (self.ymax - y) * self.s


# ---------------- 几何工具 ----------------
def polygons(geom):
    return [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]


def rings_of(poly):
    """产出一 (ring, is_exterior)"""
    for i, ring in enumerate(poly):
        yield ring, (i == 0)


def ring_bbox(ring):
    xs = [c[0] for c in ring]
    ys = [c[1] for c in ring]
    return min(xs), min(ys), max(xs), max(ys)


def close_ring(ring):
    if ring and tuple(ring[0]) != tuple(ring[-1]):
        return list(ring) + [ring[0]]
    return list(ring)


def simplify(pts, mind):
    out = []
    for p in pts:
        if not out or (abs(p[0] - out[-1][0]) + abs(p[1] - out[-1][1])) >= mind:
            out.append(p)
    if len(out) >= 3 and out[0] != out[-1]:
        out.append(out[0])
    return out


def pick_polygons(feat, keep):
    """按 keep 矩形筛选多边形；keep=None 表示全要"""
    ps = polygons(feat["geometry"])
    if keep is None:
        return ps
    x0, y0, x1, y1 = keep
    out = []
    for poly in ps:
        bx0, by0, bx1, by1 = ring_bbox(poly[0])
        cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
        if x0 <= cx <= x1 and y0 <= cy <= y1:
            out.append(poly)
    return out


# ---------------- 单个国家渲染 ----------------
def build(feat, keep, key, label):
    polys = pick_polygons(feat, keep)

    # 内容范围（经纬 -> mercator）
    mnx = min(ring_bbox(p[0])[0] for p in polys)
    mxx = max(ring_bbox(p[0])[2] for p in polys)
    mny = min(ring_bbox(p[0])[1] for p in polys)
    mxy = max(ring_bbox(p[0])[3] for p in polys)
    bb = (mnx, merc(0, mny)[1], mxx, merc(0, mxy)[1])

    box = (PAD, PAD, W - PAD, H - PAD)
    fr = Frame(bb, box)

    ext_paths, hole_paths = [], []
    for poly in polys:
        for ring, is_ext in rings_of(poly):
            r = close_ring(ring)
            pts = simplify([fr(lon, lat) for lon, lat in r], 1.1)
            if len(pts) < 3:
                continue
            d = "M" + " ".join(f"{p[0]:.1f} {p[1]:.1f}" for p in pts) + "Z"
            (ext_paths if is_ext else hole_paths).append(d)

    # ---- SVG ----
    out_dir = os.path.dirname(os.path.abspath(__file__))
    svg_file = os.path.join(out_dir, f"{key}_map_purple.svg")
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">',
         '<g stroke-linejoin="round" stroke-linecap="round">',
         f'<g fill="{C_BORDER}" stroke="{C_BORDER}" stroke-width="10">']
    for d in ext_paths:
        s.append(f'<path d="{d}"/>')
    s.append('</g>')
    s.append(f'<g fill="{C_LAND}" stroke="{C_LAND}" stroke-width="5">')
    for d in ext_paths:
        s.append(f'<path d="{d}"/>')
    s.append('</g>')
    s.append('</g></svg>')
    open(svg_file, "w", encoding="utf-8").write("\n".join(s))

    # ---- PNG（4x 超采样）----
    SS = 4
    cw, ch = W * SS, H * SS
    img = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)

    def px(d):
        """SVG path -> 像素点列（这里路径都是简单闭合折线，直接复用点数组）"""
        return d

    def to_pts(ring):
        r = close_ring(ring)
        pts = simplify([fr(lon, lat) for lon, lat in r], 1.1)
        return [(int(p[0] * SS), int(p[1] * SS)) for p in pts] if len(pts) >= 3 else None

    all_pts = []
    for poly in polys:
        for ring, is_ext in rings_of(poly):
            p = to_pts(ring)
            if p:
                all_pts.append((p, is_ext))

    for pts, is_ext in all_pts:                        # 1) 外轮廓色（外扩）
        if is_ext:
            dr.polygon(pts, fill=C_BORDER)
            dr.line(pts, fill=C_BORDER, width=10 * SS, joint="curve")
    for pts, is_ext in all_pts:                        # 2) 陆地色（内收，露出国界环）
        if is_ext:
            dr.polygon(pts, fill=C_LAND)
            dr.line(pts, fill=C_LAND, width=5 * SS, joint="curve")
    for pts, is_ext in all_pts:                        # 3) 挖空洞
        if not is_ext:
            dr.polygon(pts, fill=(0, 0, 0, 0))

    img = img.resize((W, H), Image.LANCZOS)
    png_file = os.path.join(out_dir, f"{key}_map_purple.png")
    img.save(png_file)

    bg = Image.new("RGB", (W, H), "#FFFFFF")
    bg.paste(img, (0, 0), img)
    png_w = os.path.join(out_dir, f"{key}_map_purple_white.png")
    bg.save(png_w)

    # 已绘入画布的像素范围（用于报告）
    xs = [p[0] for pts, _ in all_pts for p in pts] or [0]
    ys = [p[1] for pts, _ in all_pts for p in pts] or [0]
    ink = (min(xs) // SS, min(ys) // SS, max(xs) // SS, max(ys) // SS)
    print(f"{label:>4} 多边形 {len(polys):>2} 个 | 经纬 {mnx:.2f}~{mxx:.2f}E {mny:.2f}~{mxy:.2f}N "
          f"| 画面占比 x:{ink[0]}~{ink[2]} y:{ink[1]}~{ink[3]}")


def main():
    d = json.load(open(SRC, encoding="utf-8"))
    by_name = {f["properties"].get("NAME"): f for f in d["features"]}
    for c in COUNTRIES:
        feat = by_name.get(c["name"])
        if feat is None:
            print("!! 未找到", c["name"])
            continue
        build(feat, c["keep"], c["key"], c["label"])


if __name__ == "__main__":
    main()
