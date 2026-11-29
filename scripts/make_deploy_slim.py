# -*- coding: utf-8 -*-
"""把 dist/ 压成可部署的瘦身包 _work/dist_slim/。

背景：CloudStudio 部署对包体敏感，dist/ 约 98MB 时经常报
`sandbox not ready within 120s`；压到 ~87MB 后一次成功。

做法：图片按最长边限制到 1600px，PNG 走 optimize、JPEG 走 q82；
视频与其他文件原样复制。全程只读 dist/，不改源文件。
"""
import shutil
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "dist"
DST = ROOT / "_work" / "dist_slim"
MAX_EDGE = 1600


def main():
    if DST.exists():
        shutil.rmtree(DST)
    DST.mkdir(parents=True)

    n_img = 0
    for p in sorted(SRC.rglob("*")):
        if not p.is_file():
            continue
        out = DST / p.relative_to(SRC)
        out.parent.mkdir(parents=True, exist_ok=True)

        if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"):
            try:
                im = Image.open(p)
                im.load()
                if max(im.size) > MAX_EDGE:
                    r = MAX_EDGE / max(im.size)
                    im = im.resize((int(im.size[0] * r), int(im.size[1] * r)),
                                   Image.LANCZOS)
                if out.suffix.lower() == ".png":
                    im.save(out, "PNG", optimize=True)
                elif out.suffix.lower() == ".webp":
                    im.save(out, "WEBP", quality=86, method=6)
                else:
                    im.convert("RGB").save(out, "JPEG", quality=82, optimize=True)
                n_img += 1
                continue
            except Exception:
                pass
        shutil.copy2(p, out)

    src_sz = sum(f.stat().st_size for f in SRC.rglob("*") if f.is_file())
    dst_sz = sum(f.stat().st_size for f in DST.rglob("*") if f.is_file())
    n = sum(1 for f in DST.rglob("*") if f.is_file())
    print(f"原 dist : {src_sz/1048576:.1f} MB")
    print(f"瘦身版  : {dst_sz/1048576:.1f} MB  ({n} 文件, 处理 {n_img} 张图)")
    print("输出:", DST)


if __name__ == "__main__":
    main()
