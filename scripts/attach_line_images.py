# -*- coding: utf-8 -*-
"""把《贵州民族纹样图集(2)》的 40 张 AI 线稿挂到已导入的新纹样（p58~p97）上。

- 线稿文件已导出到 assets/line/pXX.webp（与项目原有的线稿目录一致）
- 在 data.js 每个条目的 image 行后面插入 lineImage 字段
- 带防重入保护：已插入过就报错退出，不重复插入
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data.js")
LINE_DIR = os.path.join(ROOT, "assets", "line")

IDS = ["p%02d" % n for n in range(58, 98)]


def main():
    src = open(DATA, encoding="utf-8").read()

    already = src.count("lineImage: 'assets/line/p58.webp")
    if already:
        sys.exit("已存在 p58 的 lineImage，疑似重复执行，请先恢复 data.js 备份")

    missing = [pid for pid in IDS if not os.path.exists(os.path.join(LINE_DIR, pid + ".webp"))]
    if missing:
        sys.exit("缺少线稿文件: %s" % ", ".join(missing))

    changed = 0
    for pid in IDS:
        pat = re.compile(
            r"(\{ id: '%s',.*?\n    image: 'assets/patterns/%s\.webp\?v=1',\n)"
            % (pid, pid),
            re.S,
        )
        m = pat.search(src)
        if not m:
            sys.exit("找不到条目 %s 的 image 行" % pid)
        ins = "%s    lineImage: 'assets/line/%s.webp?v=1',\n" % (m.group(1), pid)
        src = src[: m.start()] + ins + src[m.end():]
        changed += 1

    open(DATA, "w", encoding="utf-8", newline="").write(src)
    print("已为 %d 个条目写入 lineImage" % changed)


if __name__ == "__main__":
    main()
