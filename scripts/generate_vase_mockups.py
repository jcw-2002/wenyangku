"""
为每个纹样生成「纹样贴于白瓷瓶」的效果图（回退版 / 釉下彩观感）。

流程：
1. 读取纹样并去除背景（边缘 flood-fill）。
2. 生成白色瓷瓶（圆肚、短颈、微撇口）。
3. 保留纹样本色，轻微降饱和/明度，使其像釉下彩贴在白瓷上。
4. 透视变形贴合瓶身曲面，叠加曲率暗角。
"""
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PATTERNS_DIR = ROOT / "assets" / "patterns"
OUT_DIR = ROOT / "assets" / "mockups" / "vase"
OUT_DIR.mkdir(parents=True, exist_ok=True)

W, H = 1024, 1024
CX = W // 2


def smoothstep(t):
    return t * t * (3 - 2 * t)


def vase_half_width(y: float) -> float:
    """圆肚、短颈、微撇口的经典白瓷瓶轮廓。"""
    t = (y - 80) / 820.0
    if t <= 0:
        return 100
    if t >= 1:
        return 120
    pts = [
        (0.00, 98),   # 口沿外撇
        (0.07, 72),   # 颈
        (0.18, 115),  # 肩开始
        (0.34, 265),  # 腹最宽
        (0.52, 260),  # 腹
        (0.72, 195),  # 下收
        (0.90, 135),  # 近底
        (1.00, 120),  # 底
    ]
    for i in range(len(pts) - 1):
        t0, w0 = pts[i]
        t1, w1 = pts[i + 1]
        if t0 <= t <= t1:
            k = (t - t0) / (t1 - t0)
            return w0 + (w1 - w0) * smoothstep(k)
    return pts[-1][1]


def remove_background(img_bgr: np.ndarray, tol: int = 22) -> np.ndarray:
    """用边缘 flood-fill 去除背景，返回 RGBA。"""
    h, w = img_bgr.shape[:2]
    blur = cv2.medianBlur(img_bgr, 5)
    flood_mask = np.zeros((h + 2, w + 2), np.uint8)
    seeds = []
    step = max(16, w // 64)
    for x in range(0, w, step):
        seeds.append((x, 0))
        seeds.append((x, h - 1))
    for y in range(0, h, step):
        seeds.append((0, y))
        seeds.append((w - 1, y))
    for sx, sy in seeds:
        if flood_mask[sy + 1, sx + 1] == 0:
            cv2.floodFill(
                blur, flood_mask, (sx, sy), (255, 255, 255),
                (tol, tol, tol), (tol, tol, tol), flags=4 | (255 << 8)
            )
    bg = flood_mask[1:-1, 1:-1]
    fg = 255 - bg
    kernel = np.ones((3, 3), np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, kernel, iterations=1)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, kernel, iterations=1)
    rgba = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGBA)
    rgba[:, :, 3] = fg
    return rgba


def create_vase_base():
    """生成白瓷瓶底图与瓶身 mask（暖白色、圆肚、短颈）。"""
    base = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    bg_arr = np.zeros((H, W, 3), dtype=np.uint8)
    for y in range(H):
        ratio = y / H
        r = int(242 - ratio * 6)
        g = int(238 - ratio * 4)
        b = int(232 - ratio * 2)
        bg_arr[y, :] = (r, g, b)
    base.paste(Image.fromarray(bg_arr), (0, 0))

    ys = np.linspace(80, 900, 300)
    left_pts = [(int(CX - vase_half_width(y)), int(y)) for y in ys]
    right_pts = [(int(CX + vase_half_width(y)), int(y)) for y in reversed(ys)]
    outline = left_pts + right_pts

    body = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(body)
    draw.polygon(outline, fill=(250, 247, 242, 255))

    mouth_w, mouth_h = 100, 22
    mouth_top = 60
    draw.ellipse(
        [CX - mouth_w // 2, mouth_top, CX + mouth_w // 2, mouth_top + mouth_h],
        fill=(242, 238, 232, 255)
    )
    draw.ellipse(
        [CX - mouth_w // 2 + 6, mouth_top + 4, CX + mouth_w // 2 - 6, mouth_top + mouth_h - 4],
        fill=(210, 204, 196, 255)
    )

    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.ellipse([CX - 150, 880, CX + 150, 920], fill=(0, 0, 0, 60))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=22))
    base = Image.alpha_composite(base, shadow)
    base = Image.alpha_composite(base, body)

    shade = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    spx = shade.load()
    for y in range(80, 900):
        hw = vase_half_width(y)
        left = int(CX - hw)
        right = int(CX + hw)
        for x in range(left, right):
            u = (x - CX) / (hw or 1)
            dark = int(34 * max(0, -u) + 10 * (u ** 2))
            spx[x, y] = (0, 0, 0, dark)
    shade = shade.filter(ImageFilter.GaussianBlur(radius=20))
    base = Image.alpha_composite(base, shade)

    highlight = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hdraw = ImageDraw.Draw(highlight)
    for y in range(160, 850):
        hw = vase_half_width(y)
        x = int(CX + hw * 0.42)
        alpha = int(34 * (1 - ((y - 505) / 350) ** 2))
        if alpha > 0:
            w = max(6, int(hw / 22))
            hdraw.line([(x, y), (x + w, y)], fill=(255, 255, 255, alpha), width=w)
    highlight = highlight.filter(ImageFilter.GaussianBlur(radius=16))
    base = Image.alpha_composite(base, highlight)

    mask = np.zeros((H, W), dtype=np.uint8)
    for y in range(80, 900):
        hw = int(vase_half_width(y))
        left = max(0, CX - hw)
        right = min(W, CX + hw)
        mask[y, left:right] = 255

    return base, mask


_VASE_BASE, _BODY_MASK = create_vase_base()


def make_colored_pattern(pattern_rgba: np.ndarray) -> np.ndarray:
    """保留纹样本色（轻微降饱和/明度，使其像釉下彩贴在白瓷上），返回 RGBA。"""
    rgba = pattern_rgba.astype(np.float32)
    rgb = rgba[:, :, :3].astype(np.uint8)
    # 轻微降饱和 + 略降明度，避免过于鲜艳，更像瓷上彩绘
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv[:, :, 1] = np.clip(hsv[:, :, 1] * 0.9, 0, 255)
    hsv[:, :, 2] = np.clip(hsv[:, :, 2] * 0.97, 0, 255)
    rgb2 = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32)
    out = np.dstack([rgb2, rgba[:, :, 3:4]])
    return out.astype(np.uint8)


def make_mockup(pattern_path: Path) -> Image.Image:
    img_bgr = cv2.imread(str(pattern_path), cv2.IMREAD_UNCHANGED)
    if img_bgr is None:
        raise ValueError(f"无法读取 {pattern_path}")
    if len(img_bgr.shape) == 3 and img_bgr.shape[2] == 4:
        img_bgr = cv2.cvtColor(img_bgr, cv2.COLOR_BGRA2BGR)
    img_bgr = cv2.resize(img_bgr, (1024, 1024), interpolation=cv2.INTER_LANCZOS4)
    rgba = remove_background(img_bgr, tol=22)
    pattern_rgba = np.array(Image.fromarray(rgba))

    # 保留本色，贴到白瓷瓶（釉下彩观感）
    colored = make_colored_pattern(pattern_rgba)
    colored = Image.fromarray(colored)

    # 透视变形，贴合圆肚瓶身
    src = np.float32([[0, 0], [1024, 0], [1024, 1024], [0, 1024]])
    top_y = 140
    bot_y = 820
    neck_hw = 55
    belly_hw = 235
    dst = np.float32([
        [CX - neck_hw, top_y], [CX + neck_hw, top_y],
        [CX + belly_hw, bot_y], [CX - belly_hw, bot_y]
    ])
    M = cv2.getPerspectiveTransform(src, dst)
    warped = cv2.warpPerspective(
        np.array(colored), M, (W, H),
        borderMode=cv2.BORDER_CONSTANT, borderValue=(250, 247, 242, 0)
    )
    warped = Image.fromarray(warped)

    mask_pil = Image.fromarray(_BODY_MASK)
    warped_alpha = warped.split()[-1]
    masked_alpha = ImageChops.multiply(warped_alpha, mask_pil)
    warped.putalpha(masked_alpha)

    result = Image.alpha_composite(_VASE_BASE, warped)

    vignette = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    vpx = vignette.load()
    for y in range(80, 900):
        for x in range(W):
            if _BODY_MASK[y, x]:
                hw = vase_half_width(y) or 1
                u = (x - CX) / hw
                vpx[x, y] = (0, 0, 0, int(16 * (u ** 2)))
    vignette = vignette.filter(ImageFilter.GaussianBlur(radius=14))
    result = Image.alpha_composite(result, vignette)

    return result.convert("RGB")


def process_all():
    files = sorted(PATTERNS_DIR.glob("p*.png"))
    print(f"找到 {len(files)} 张纹样，开始生成白瓷贴花效果图...")
    for path in files:
        try:
            out = make_mockup(path)
            out.save(OUT_DIR / path.name, "PNG")
            print(f"  ✓ {path.name}")
        except Exception as e:
            print(f"  ✗ {path.name}: {e}")
    print(f"完成。效果图保存到 {OUT_DIR}")


if __name__ == "__main__":
    process_all()
