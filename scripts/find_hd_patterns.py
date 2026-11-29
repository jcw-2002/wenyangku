# -*- coding: utf-8 -*-
"""全盘按内容搜索纹样高清原图（宽度 >= 700 才计入）。"""
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

SKIP_DIRS = {
    "Windows", "$Recycle.Bin", "System Volume Information", "node_modules",
    "site-packages", ".git", ".venv", "__pycache__", "Cache", "Code Cache",
    "GPUCache", "Temp", "ProgramData", "Program Files", "Program Files (x86)",
    "AppData", "dist", "build", "miniconda3", "anaconda3",
}
SKIP_SUBSTR = ("\\Windows", "\\$Recycle", "\\node_modules", "site-packages", "\\.git")

TARGETS = [f"p{i:02d}" for i in range(17, 51)]


def fp(path, n=48):
    im = Image.open(path)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
        im = Image.alpha_composite(bg, im)
    im = im.convert("RGB")
    w, h = im.size
    s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2))
    im = im.resize((n, n), Image.LANCZOS)
    a = np.asarray(im).astype(float) / 255.0
    g = a.mean(2)
    g = (g - g.mean()) / (g.std() + 1e-6)
    return g, a


def main():
    root = Path("D:/code/wenyangku")
    ref = {t: fp(root / "assets" / "patterns" / f"{t}.png") for t in TARGETS}
    cnt = big = 0
    hits = []
    for drv in ("C:/", "D:/"):
        for cur, dirs, files in os.walk(drv):
            dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
            if any(s in cur for s in SKIP_SUBSTR):
                dirs[:] = []
                continue
            for f in files:
                if not f.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff")):
                    continue
                p = os.path.join(cur, f)
                cnt += 1
                try:
                    w, h = Image.open(p).size
                except Exception:
                    continue
                if w < 700:
                    continue
                big += 1
                try:
                    g, a = fp(p)
                except Exception:
                    continue
                for t, (tg, ta) in ref.items():
                    d = float(np.abs(g - tg).mean() + np.abs(a - ta).mean() * 0.5)
                    if d < 0.30:
                        hits.append([t, p, [w, h], round(d, 4)])
                        break
    print(f"扫描图片文件 {cnt} 个，其中宽度>=700 的 {big} 个")
    print(f"命中高清匹配: {len(hits)}")
    for t, p, sz, d in sorted(hits):
        print(f"  {t}  {sz[0]}x{sz[1]}  d={d}  {p}")
    (root / "_work" / "disk_hd_hits.json").write_text(
        json.dumps(hits, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
