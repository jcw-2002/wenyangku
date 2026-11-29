# -*- coding: utf-8 -*-
"""
生成「淡紫色调」中国地图素材（SVG 矢量 + PNG 透明底 + 白底）

数据源：阿里 DataV GeoAtlas 标准行政区划边界
        （34 个省级区域，含台湾省 / 香港 / 澳门 / 钓鱼岛·赤尾屿）+ 九段线
投影：Web Mercator，正北朝上
布局：横版主图 + 右下角南海诸岛（九段线）插图，符合国家地图标准表达
说明：不依赖 clipPath/mask，几何裁剪在生成阶段完成，任何 SVG 工具都能正确打开
"""
import json
import math
from PIL import Image, ImageDraw, ImageChops

SRC = "cn_full.json"
OUT_SVG = "china_map_purple.svg"
OUT_PNG = "china_map_purple.png"
OUT_PNG_W = "china_map_purple_white.png"

# ---------- 配色（淡紫色调） ----------
C_LAND   = "#E8DCF8"   # 陆地填充：淡紫
C_PROV   = "#CBB1E9"   # 省界线：中淡紫
C_BORDER = "#9F7FD0"   # 国界/海岸：紫
C_DASH   = "#8A66BE"   # 九段线：深紫
C_BOX    = "#C3A9E6"   # 插图边框

W, H = 1600, 1200
MAIN_BOX = (60, 90, 1120, 1080)       # 主图区域 (x0,y0,x1,y1)
INSET_BOX = (1150, 640, 1550, 1090)   # 南海诸岛插图区域
MAIN_LAT_MIN = 17.55                  # 主图南界（南海诸岛交给插图）
INSET_LL = (108.0, 3.2, 122.6, 23.6)  # 插图经纬范围


# ---------- 投影 ----------
def merc(lon, lat):
    return lon, math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def load():
    d = json.load(open(SRC, encoding="utf-8"))
    provs, jd = [], None
    for f in d["features"]:
        g = f.get("geometry")
        if not g:
            continue
        if str(f["properties"].get("adcode")).startswith("100000_"):
            jd = g
        else:
            provs.append((f["properties"].get("name"), g))
    return provs, jd


def rings(geom):
    polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
    for poly in polys:
        for i, ring in enumerate(poly):
            yield ring, (i == 0)


def ring_bbox_ll(ring):
    xs = [c[0] for c in ring]; ys = [c[1] for c in ring]
    return min(xs), min(ys), max(xs), max(ys)


class Frame:
    """mercator -> 目标矩形（等比 + 居中 + 正北朝上）"""
    def __init__(self, bb, box):
        x0, y0, x1, y1 = bb
        bx0, by0, bx1, by1 = box
        bw, bh = bx1 - bx0, by1 - by0
        sx, sy = x1 - x0, y1 - y0
        self.s = min(bw / sx, bh / sy)
        self.ox = bx0 + (bw - sx * self.s) / 2 - x0 * self.s
        self.oy = by0 + (bh - sy * self.s) / 2
        self.ymax = y1

    def __call__(self, lon, lat):
        x, y = merc(lon, lat)
        return self.ox + x * self.s, self.oy + (self.ymax - y) * self.s


# ---------- 多边形矩形裁剪（Sutherland–Hodgman） ----------
def clip_rect(poly, rect):
    x0, y0, x1, y1 = rect

    def clip(poly, inside, inter):
        out = []
        n = len(poly)
        if n == 0:
            return out
        for i in range(n):
            cur, prv = poly[i], poly[i - 1]
            ic, ip = inside(cur), inside(prv)
            if ic:
                if not ip:
                    out.append(inter(prv, cur))
                out.append(cur)
            elif ip:
                out.append(inter(prv, cur))
        return out

    def edge(axis, val, ge):
        def inside(p):
            return p[axis] >= val if ge else p[axis] <= val
        def inter(a, b):
            da = a[axis] - b[axis]
            t = 0.0 if da == 0 else (val - b[axis]) / da
            return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        return inside, inter

    for axis, val, ge in ((0, x0, True), (0, x1, False), (1, y0, True), (1, y1, False)):
        poly = clip(poly, *edge(axis, val, ge))
        if not poly:
            return []
    return poly


def simplify(pts, mind):
    out = []
    for p in pts:
        if not out or (abs(p[0] - out[-1][0]) + abs(p[1] - out[-1][1])) >= mind:
            out.append(p)
    return out


def main():
    provs, jd = load()
    geo_all = [g for _, g in provs]

    # 主图范围
    mnx = min(ring_bbox_ll(r)[0] for g in geo_all for r, _ in rings(g))
    mxx = max(ring_bbox_ll(r)[2] for g in geo_all for r, _ in rings(g))
    mny = max(min(ring_bbox_ll(r)[1] for g in geo_all for r, _ in rings(g)), MAIN_LAT_MIN)
    mxy = max(ring_bbox_ll(r)[3] for g in geo_all for r, _ in rings(g))
    bb_main_m = (mnx, merc(0, mny)[1], mxx, merc(0, mxy)[1])
    f_main = Frame(bb_main_m, MAIN_BOX)

    # 插图范围
    bb_inset_m = (INSET_LL[0], merc(0, INSET_LL[1])[1], INSET_LL[2], merc(0, INSET_LL[3])[1])
    f_inset = Frame(bb_inset_m, INSET_BOX)

    # 与插图范围相交的省份
    def hits(g, box):
        for r, _ in rings(g):
            a = ring_bbox_ll(r)
            if not (a[2] < box[0] or a[0] > box[2] or a[3] < box[1] or a[1] > box[3]):
                return True
        return False

    prov_inset = [g for _, g in provs if hits(g, INSET_LL)]

    # 主图内容框（用于 PNG 遮罩 & SVG 无裁剪）
    _x0, _y0, _x1, _y1 = bb_main_m
    MC = (f_main.ox + _x0 * f_main.s, f_main.oy,
          f_main.ox + _x1 * f_main.s, f_main.oy + (_y1 - _y0) * f_main.s)

    def main_rings(g):
        """主图用：剔除完全位于南界以南的岛礁"""
        for r, ext in rings(g):
            if ring_bbox_ll(r)[3] >= MAIN_LAT_MIN - 0.02:
                yield r, ext

    def sub(a, b):
        return (a[0] - b[0], a[1] - b[1])

    def d_main(g, nd=0, mind=1.2):
        parts = []
        for r, ext in main_rings(g):
            pts = simplify([f_main(lon, lat) for lon, lat in r], mind)
            if len(pts) >= 3:
                parts.append("M" + " ".join(f"{p[0]:.{nd}f} {p[1]:.{nd}f}" for p in pts) + "Z")
        return "".join(parts)

    def d_inset(g, nd=1, mind=0.9):
        parts = []
        for r, ext in rings(g):
            pts = [f_inset(lon, lat) for lon, lat in r]
            pts = clip_rect(pts, INSET_BOX)
            if len(pts) < 3:
                continue
            pts = simplify(pts, mind)
            if len(pts) >= 3:
                parts.append("M" + " ".join(f"{p[0]:.{nd}f} {p[1]:.{nd}f}" for p in pts) + "Z")
        return "".join(parts)

    # ================= SVG =================
    ix0, iy0, ix1, iy1 = INSET_BOX
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">']
    svg.append('<g stroke-linejoin="round" stroke-linecap="round" fill-rule="evenodd">')

    # 主图：外轮廓加粗（描边外扩 + 陆地色内收 → 国界双色边）
    svg.append(f'<g fill="{C_BORDER}" stroke="{C_BORDER}" stroke-width="10">')
    for _, g in provs:
        svg.append(f'<path d="{d_main(g)}"/>')
    svg.append('</g>')
    svg.append(f'<g fill="{C_LAND}" stroke="{C_LAND}" stroke-width="5">')
    for _, g in provs:
        svg.append(f'<path d="{d_main(g)}"/>')
    svg.append('</g>')
    svg.append(f'<g fill="none" stroke="{C_PROV}" stroke-width="0.9">')
    for _, g in provs:
        svg.append(f'<path d="{d_main(g)}"/>')
    svg.append('</g>')

    # 插图：南海诸岛（已几何裁剪，无需 clipPath）
    svg.append(f'<rect x="{ix0}" y="{iy0}" width="{ix1-ix0}" height="{iy1-iy0}" rx="12" fill="#FFFFFF" fill-opacity="0.5"/>')
    svg.append(f'<g fill="{C_LAND}" stroke="{C_LAND}" stroke-width="3">')
    for g in prov_inset:
        svg.append(f'<path d="{d_inset(g)}"/>')
    svg.append(f'<path d="{d_inset(jd)}"/>')
    svg.append('</g>')
    svg.append(f'<g fill="none" stroke="{C_DASH}" stroke-width="2.6">')
    svg.append(f'<path d="{d_inset(jd)}"/>')
    svg.append('</g>')
    svg.append(f'<g fill="none" stroke="{C_BORDER}" stroke-width="0.9">')
    for g in prov_inset:
        svg.append(f'<path d="{d_inset(g)}"/>')
    svg.append('</g>')
    svg.append(f'<rect x="{ix0}" y="{iy0}" width="{ix1-ix0}" height="{iy1-iy0}" rx="12" fill="none" stroke="{C_BOX}" stroke-width="2" stroke-dasharray="7 5"/>')
    svg.append('</g></svg>')
    open(OUT_SVG, "w", encoding="utf-8").write("\n".join(svg))
    print("SVG ->", OUT_SVG)

    # ================= PNG（4x 超采样，透明底） =================
    SS = 4
    cw, ch = W * SS, H * SS
    img = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))

    def poly_list(g, fr, rings_iter):
        out = []
        for r, ext in rings_iter(g):
            pts = [(int(p[0] * SS), int(p[1] * SS)) for p in (fr(lon, lat) for lon, lat in r)]
            if len(pts) >= 3:
                out.append((pts, ext))
        return out

    # ---- 主图 ----
    lay = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    dr = ImageDraw.Draw(lay)
    for _, g in provs:
        for pts, ext in poly_list(g, f_main, main_rings):
            if ext:
                dr.polygon(pts, fill=C_BORDER)
                dr.line(pts + [pts[0]], fill=C_BORDER, width=10 * SS, joint="curve")
    for _, g in provs:
        for pts, ext in poly_list(g, f_main, main_rings):
            if ext:
                dr.polygon(pts, fill=C_LAND)
                dr.line(pts + [pts[0]], fill=C_LAND, width=5 * SS, joint="curve")
    for _, g in provs:                       # 挖空洞
        for pts, ext in poly_list(g, f_main, main_rings):
            if not ext:
                dr.polygon(pts, fill=(0, 0, 0, 0))
    for _, g in provs:                       # 省界线
        for pts, ext in poly_list(g, f_main, main_rings):
            dr.line(pts + [pts[0]], fill=C_PROV, width=max(1, int(0.9 * SS)), joint="curve")
    img.alpha_composite(lay)

    # ---- 插图 ----
    def inset_pts(g):
        out = []
        for r, ext in rings(g):
            pts = [f_inset(lon, lat) for lon, lat in r]
            pts = clip_rect(pts, INSET_BOX)
            if len(pts) >= 3:
                out.append(([(int(p[0] * SS), int(p[1] * SS)) for p in pts], ext))
        return out

    ilay = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    idr = ImageDraw.Draw(ilay)
    idr.rounded_rectangle((ix0 * SS, iy0 * SS, ix1 * SS, iy1 * SS), radius=12 * SS, fill=(255, 255, 255, 150))
    for g in prov_inset + [jd]:
        for pts, ext in inset_pts(g):
            idr.polygon(pts, fill=C_LAND)
            idr.line(pts + [pts[0]], fill=C_LAND, width=int(2.4 * SS), joint="curve")
    for pts, ext in inset_pts(jd):
        idr.line(pts + [pts[0]], fill=C_DASH, width=int(2.6 * SS), joint="curve")
    for g in prov_inset:
        for pts, ext in inset_pts(g):
            idr.line(pts + [pts[0]], fill=C_BORDER, width=max(1, int(0.9 * SS)), joint="curve")
    img.alpha_composite(ilay)

    # ---- 插图外框（叠加在裁剪边界上） ----
    ovl = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    ImageDraw.Draw(ovl).rounded_rectangle((ix0 * SS, iy0 * SS, ix1 * SS, iy1 * SS),
                                          radius=12 * SS, outline=C_BOX, width=int(2 * SS))
    img.alpha_composite(ovl)

    img = img.resize((W, H), Image.LANCZOS)
    img.save(OUT_PNG)
    print("PNG ->", OUT_PNG, img.size)
    bg = Image.new("RGB", (W, H), "#FFFFFF")
    bg.paste(img, (0, 0), img)
    bg.save(OUT_PNG_W)
    print("PNG(白底) ->", OUT_PNG_W)


if __name__ == "__main__":
    main()
