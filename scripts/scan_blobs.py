# -*- coding: utf-8 -*-
"""
1) 决定性测试：把 blob82 缩到 480 与站内 p17 比对（若近乎一致 => 站内 p17 就是它缩小版）
2) 定向扫描 .workbuddy/blobs 与 clipboard-images，对全部 57 张纹样找高清源
"""
from pathlib import Path
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"

CAND = {
    "blob82(jpg,1024)": r"C:/Users/123/.workbuddy/blobs/82/82f968a811aafa8d375aa2cc5a0fb7df751902761001986e7827c5a659aed899.jpg",
    "blob44d13(png,1024)": r"C:/Users/123/.workbuddy/blobs/44/44d13ba1e80266b6045946d3baf2dc9a0caa266abd17ea95c9c3e0abfbfe9225.png",
    "blobf76f(png,1024)": r"C:/Users/123/.workbuddy/blobs/f7/f76f06fa68d43513d5be5a2af9ba5320383280177918b277814d5853544c09c1.png",
}

site = Image.open(SITE / "p17.png").convert("RGB")
sa = np.asarray(site).astype(np.float32)

print("=" * 74)
print("[1] 决定性测试：候选图缩小到 480 后与站内 p17 的差异")
print("=" * 74)
for nm, p in CAND.items():
    im = Image.open(p).convert("RGB").resize((480, 480), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    mse = ((a - sa) ** 2).mean()
    psnr = 10 * np.log10(255 ** 2 / (mse + 1e-9))
    verdict = "★ 就是它(站内=缩小版)" if psnr > 30 else ("接近" if psnr > 24 else "不同")
    print(f"{nm:<22} MSE={mse:8.2f} PSNR={psnr:5.2f}dB  -> {verdict}")

# ---------- 2) 定向扫描 ----------
def fp(im, n=48):
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
        im = Image.alpha_composite(bg, im)
    im = im.convert("RGB")
    w, h = im.size
    s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2))
    im = im.resize((n, n), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255.0
    g = a.mean(2)
    g = (g - g.mean()) / (g.std() + 1e-6)
    return g

refs = {}
for i in range(1, 58):
    f = SITE / f"p{i:02d}.png"
    refs[f"p{i:02d}"] = fp(Image.open(f))

dirs = [Path(r"C:/Users/123/.workbuddy/blobs"),
        Path(r"C:/Users/123/.workbuddy/clipboard-images")]
cands = []
for d in dirs:
    if d.exists():
        for p in d.rglob("*"):
            if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp", ".bmp"):
                cands.append(p)

print()
print("=" * 74)
print(f"[2] 定向扫描 {len(cands)} 个附件文件 × 57 张纹样")
print("=" * 74)

hits = []
for p in cands:
    try:
        im = Image.open(p)
        w, h = im.size
        if max(w, h) < 600:
            continue
        g = fp(im)
    except Exception:
        continue
    for pid, rg in refs.items():
        d = float(np.abs(g - rg).mean())
        if d < 0.18:
            hits.append((d, pid, f"{w}x{h}", str(p)))

hits.sort()
if hits:
    for d, pid, wh, p in hits[:40]:
        print(f"  d={d:.4f}  站内{pid}  候选{wh}  {p}")
else:
    print("  未找到（阈值 d<0.18）")
print(f"共 {len(hits)} 条命中")
