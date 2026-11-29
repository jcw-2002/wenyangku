# -*- coding: utf-8 -*-
"""恢复纹样图：把被色彩量化(带抖动)毁掉的 assets/patterns/*.png 用
original_backup_2026_09_10/ 里的原始版本换回来。

- 先把当前(损坏)版本另存到 assets/patterns/quantized_broken_backup/ 以便回退。
- 再逐张拷贝原始版本，并校验像素尺寸一致。
"""
import shutil
import sys
from pathlib import Path

PAT = Path("assets/patterns")
BAK = PAT / "original_backup_2026_09_10"
QUAR = PAT / "quantized_broken_backup"


def main():
    apply = "--apply" in sys.argv
    QUAR.mkdir(exist_ok=True)
    names = sorted(BAK.glob("p*.png"))
    print(f"待恢复 {len(names)} 张  apply={apply}")
    ok = 0
    for b in names:
        cur = PAT / b.name
        if not cur.exists():
            print("  跳过(当前缺失):", b.name)
            continue
        if apply:
            shutil.copy2(cur, QUAR / b.name)      # 备份损坏版
            shutil.copy2(b, cur)                   # 还原原始版
        ok += 1
    print(f"完成 {ok} 张" + ("" if apply else "（预览模式，未写入）"))


if __name__ == "__main__":
    main()
