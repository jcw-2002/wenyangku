# -*- coding: utf-8 -*-
"""
把 data.js 中 PATTERNS_RAW 数组重排为：
  1) 创意装饰 creative (p17-p50)
  2) p01-p16
  3) p51-p57 (苗族传统线稿)
保持每个条目的原文一字不改，仅调整顺序。
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data.js"

text = SRC.read_text(encoding="utf-8")
lines = text.split("\n")

# 定位数组边界
start = next(i for i, l in enumerate(lines) if l.strip().startswith("const PATTERNS_RAW = ["))
end = next(i for i in range(start + 1, len(lines)) if lines[i].strip() == "];")

header = lines[:start + 1]          # 含 'const PATTERNS_RAW = ['
body = lines[start + 1:end]         # 数组条目区
footer = lines[end:]                # '];' 及之后

# 按 '  { id: \'pXX\'' 切分条目
item_re = re.compile(r"^\s*\{ id: 'p(\d+)'")
items = []   # (pid, [lines])
cur_id = None
cur = []
for l in body:
    m = item_re.match(l)
    if m:
        if cur_id is not None:
            items.append((cur_id, cur))
        cur_id = int(m.group(1))
        cur = [l]
    else:
        if cur_id is not None:
            cur.append(l)
        # 数组开头到第一个条目之间的内容忽略
if cur_id is not None:
    items.append((cur_id, cur))

assert len(items) == 57, f"期望 57 条，实际 {len(items)}"

# 规范化每个条目：去掉首尾空行，条目不结尾加逗号由原文保证
def clean(ls):
    # 去掉条目尾部附带的空行与注释行（如 p16 与 p51 之间的说明注释）
    while ls and (ls[-1].strip() == "" or ls[-1].strip().startswith("//")):
        ls = ls[:-1]
    return ls

items = [(pid, clean(ls)) for pid, ls in items]

by_id = {pid: ls for pid, ls in items}

creative = [pid for pid in range(17, 51)]     # p17-p50
base_1_16 = [pid for pid in range(1, 17)]     # p01-p16
base_51_57 = [pid for pid in range(51, 58)]   # p51-p57

new_order = creative + base_1_16 + base_51_57
assert sorted(new_order) == sorted(by_id.keys()), "重排后条目集合不一致"

out_body = []
for pid in new_order:
    out_body.extend(by_id[pid])
    out_body.append("")   # 条目之间留一个空行

# 去掉尾部多余空行
while out_body and out_body[-1].strip() == "":
    out_body.pop()

new_lines = header + out_body + footer
SRC.write_text("\n".join(new_lines), encoding="utf-8")

order = [f"p{pid:02d}" for pid in new_order]
print("新顺序:", " ".join(order))
print(f"共 {len(new_order)} 条；creative={len(creative)} p01-16={len(base_1_16)} p51-57={len(base_51_57)}")
