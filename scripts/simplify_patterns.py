"""
纹样简化实验（K=8 色彩量化）——⚠️ 仅输出到预览目录，绝不覆盖原图。

历史教训：本脚本早期版本直接把结果写回 assets/patterns/pXX.png，
把 57 张纹样全部量化成了"发糊"的低色深图（2026-09-10 事故）。
现已强制改为输出到 assets/patterns/_simplify_preview/，
即使误运行也不会破坏 assets/patterns/ 下的正式素材。

如确需替换正式素材，请手动确认预览效果后再拷贝，并先备份。
"""
import cv2
import numpy as np
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "patterns" / "original_backup_2026_09_10"
# 安全护栏：输出目录必须与正式素材目录不同
DST = ROOT / "assets" / "patterns" / "_simplify_preview"
K = 8

assert DST.name != "patterns", "禁止直接写入 assets/patterns/"


def simplify_image(img: np.ndarray, k: int = K) -> np.ndarray:
    # 1. 双边滤波：平滑同时保留边缘
    smooth = cv2.bilateralFilter(img, d=9, sigmaColor=75, sigmaSpace=75)
    # 2. K-Means 色彩量化
    Z = smooth.reshape((-1, 3)).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 10, 1.0)
    _, labels, centers = cv2.kmeans(
        Z, k, None, criteria, 10, cv2.KMEANS_RANDOM_CENTERS
    )
    quant = centers[labels.flatten()].reshape(smooth.shape)
    # 3. 轻锐化
    kernel = np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]])
    sharp = cv2.filter2D(quant, -1, kernel)
    return np.clip(sharp, 0, 255).astype(np.uint8)


def main():
    files = sorted(SRC.glob("p*.png"))
    if not files:
        print(f"未找到源图：{SRC}")
        return
    DST.mkdir(parents=True, exist_ok=True)
    print(f"从备份读取 {len(files)} 张，输出到预览目录（不影响正式素材）...")
    print(f"  -> {DST}")
    for p in files:
        img = cv2.imread(str(p))
        if img is None:
            print(f"  x 无法读取 {p.name}")
            continue
        out = simplify_image(img)
        cv2.imwrite(str(DST / p.name), out)
        print(f"  ok {p.name}")
    print("完成。请先对比预览效果，确认后再手动替换正式素材。")


if __name__ == "__main__":
    main()
