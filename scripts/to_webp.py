# -*- coding: utf-8 -*-
"""
1) assets/patterns/pXX.png -> pXX.webp (q93)  [PNG 主文件保留]
2) data.js: assets/patterns/pXX.png?v=6 -> assets/patterns/pXX.webp?v=7
3) script.js: 5 处硬编码纹样引用同步替换
"""
import re
from pathlib import Path
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "assets" / "patterns"
QUALITY = 93

print("=" * 70)
print("[1] PNG -> WebP 转换")
print("=" * 70)
png_kb = webp_kb = 0
n = 0
for i in range(1, 58):
    png = SITE / f"p{i:02d}.png"
    webp = SITE / f"p{i:02d}.webp"
    im = Image.open(png).convert("RGB")
    im.save(webp, "WEBP", quality=QUALITY, method=6)
    png_kb += png.stat().st_size / 1024
    webp_kb += webp.stat().st_size / 1024
    n += 1
print(f"转换 {n} 张：PNG {png_kb/1024:.1f} MB -> WebP {webp_kb/1024:.1f} MB "
      f"(缩减 {100*(1-webp_kb/png_kb):.1f}%)")

print()
print("=" * 70)
print("[2] 更新引用 (.png?v=6 -> .webp?v=7)")
print("=" * 70)
pat = re.compile(r"assets/patterns/(p\d+)\.png\?v=6")
for name in ["data.js", "script.js"]:
    f = ROOT / name
    txt = f.read_text(encoding="utf-8")
    new, cnt = pat.subn(r"assets/patterns/\1.webp?v=7", txt)
    if cnt:
        f.write_text(new, encoding="utf-8")
    print(f"{name}: 替换 {cnt} 处")

# 校验 data.js 剩余 .png 引用
left = re.findall(r"assets/patterns/p\d+\.png", (ROOT / "data.js").read_text(encoding="utf-8"))
print("data.js 残留 .png 引用:", len(left))
