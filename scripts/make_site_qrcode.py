# -*- coding: utf-8 -*-
"""生成站点分享二维码（缺省输出 site-qrcode.png）。

站点页面上已不再展示二维码，本脚本保留为离线工具：需要把网址印在物料上、
或发一张二维码图片给别人时，跑一下即可生成。

用法：
    python scripts/make_site_qrcode.py                     # 用默认的当前线上地址
    python scripts/make_site_qrcode.py https://xxx.com/    # 换成指定地址（如 Render 上线后的新网址）

样式：600×600、深藏蓝 (22,49,95) 模块 + 纯白底。
用最高容错等级 H，方便印刷或后期加中心 logo。
"""
import sys
from pathlib import Path

import qrcode
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site-qrcode.png"

DEFAULT_URL = "https://4e0c060704fc4281a962de0452b215fe.app.workbuddy.link/"
NAVY = (22, 49, 95)
SIZE = 600
BORDER = 4


def build(url: str, out: Path = OUT) -> str:
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H)
    qr.add_data(url)
    qr.make(fit=True)

    total = qr.modules_count + BORDER * 2
    # 选一个能把模块画成整数像素的 box_size，避免缩放导致模块粗细不均（影响扫码）
    box = max(1, round(SIZE / total))
    qr.box_size = box
    qr.border = BORDER
    img = qr.make_image(fill_color=NAVY, back_color="white").convert("RGB")

    w, h = img.size
    if w > SIZE:                       # 超了就整体缩小
        img = img.resize((SIZE, SIZE), Image.NEAREST)
        w = h = SIZE
    canvas = Image.new("RGB", (SIZE, SIZE), "white")   # 居中放到 600×600 白底上
    canvas.paste(img, ((SIZE - w) // 2, (SIZE - h) // 2))
    canvas.save(out)
    return f"版本 {qr.version}，模块 {qr.modules_count}×{qr.modules_count}，box_size={box}，输出 {canvas.size}"


if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL
    info = build(url)
    print("二维码已生成 ->", OUT)
    print("编码内容：", url)
    print("参数：", info)
