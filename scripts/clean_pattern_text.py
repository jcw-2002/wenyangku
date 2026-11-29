# -*- coding: utf-8 -*-
"""清理纹样介绍里的「蜡染/苗绣/刺绣/织锦/银饰」等工艺表述。

用法：
    python scripts/clean_pattern_text.py          # 只生成对照报告
    python scripts/clean_pattern_text.py --write  # 写回 data.js
"""
import re
import sys

DATA = r"D:/code/wenyangku/wenyangku/data.js"
REPORT = r"D:/code/wenyangku/wenyangku/_work/clean_report.txt"

KEYWORDS = ["蜡染", "苗绣", "刺绣", "织锦", "银饰"]

# 顺序敏感：先处理固定搭配，再做通用删除
RULES = [
    ("蜡染、刺绣、银饰与建筑彩绘", "建筑彩绘"),
    ("蜡染、刺绣与银饰", "传统纹样"),
    ("蜡染与刺绣", "传统纹样"),
    ("蜡染、刺绣", "传统纹样"),
    ("蜡染中", "纹样中"),
    ("蜡染的", "纹样的"),
    ("刺绣中", "纹样中"),
    ("刺绣的", "纹样的"),
    ("苗绣破线绣", "破线绣"),
    ("施洞苗绣", "施洞纹样"),
    ("彩色丝线刺绣", "彩色丝线"),
    ("丝线刺绣", "丝线纹样"),
    ("平针刺绣", "平针绣制"),
    ("刺绣工艺", "手工工艺"),
    ("刺绣带", "带状纹"),
    ("刺绣团花", "团花"),
    ("织锦带", "带状纹"),
    ("布依族织锦", "布依族纹样"),
    ("织锦方式", "带状平铺方式"),
    ("苗族银饰实物", "苗族传统实物"),
    ("苗族盛装银饰", "苗族盛装"),
    ("全套银饰", "全套饰品"),
    ("银饰中最考究", "饰品中最考究"),
    ("蜡染", ""),
    ("苗绣", ""),
    ("刺绣", ""),
    ("织锦", ""),
    ("银饰", ""),
]

# 清理替换后留下的标点/重复词
TIDY = [
    ("、、", "、"),
    ("，、", "，"),
    ("、。", "。"),
    ("，。", "。"),
    ("。。", "。"),
    ("；。", "。"),
    ("纹样纹样", "纹样"),
    ("的的", "的"),
    ("，其", "，其"),
    ("，以", "，以"),
    ("（）", ""),
    ("、与", "与"),
    ("与、", "与"),
]


def clean(text):
    out = text
    for a, b in RULES:
        out = out.replace(a, b)
    # 苗绣（破线绣）→ 破线绣
    out = re.sub(r"苗绣（([^）]*)）", r"\1", out)
    for a, b in TIDY:
        out = out.replace(a, b)
    out = re.sub(r"^[、，；]+", "", out)
    out = re.sub(r"[、，；]{2,}", "、", out)
    return out.strip()


def main():
    write = "--write" in sys.argv
    src = open(DATA, encoding="utf-8").read()
    changes = []

    def repl_field(m):
        key, quote, val = m.group(1), m.group(2), m.group(3)
        if not any(k in val for k in KEYWORDS):
            return m.group(0)
        new = clean(val)
        if new != val:
            changes.append((key, val, new))
        return "%s: %s%s%s" % (key, quote, new, quote)

    out = re.sub(r"(background|meaning): (['\"])(.*?)\2", repl_field, src)

    # craft：含工艺词的统一改为陶艺雕刻
    def repl_craft(m):
        val = m.group(1)
        if any(k in val for k in KEYWORDS):
            changes.append(("craft", val, "陶艺雕刻"))
            return "craft: '陶艺雕刻'"
        return m.group(0)

    out = re.sub(r"craft: '([^']*)'", repl_craft, out)

    # tags：过滤工艺词
    def repl_tags(m):
        items = re.findall(r"'([^']*)'", m.group(1))
        kept = [t for t in items if not any(k in t for k in KEYWORDS + ["挑花", "锡绣", "贴布绣", "数纱绣", "破线绣", "绉绣", "平绣"])]
        if len(kept) == len(items):
            return m.group(0)
        if not kept:
            kept = ["传统纹样"]
        changes.append(("tags", "、".join(items), "、".join(kept)))
        return "tags: [" + ", ".join("'%s'" % t for t in kept) + "]"

    out = re.sub(r"tags: \[([^\]]*)\]", repl_tags, out)

    # 专题名称与检索词中性化
    topic_swap = [
        ("{ name: '苗绣纹样库', desc: '雷公山下十七个支系'", "{ name: '苗族纹样库', desc: '雷公山下十七个支系'"),
        ("go: { keyword: '苗绣' }", "go: { keyword: '苗族' }"),
        ("{ name: '蜡染纹样库', desc: '安顺·黔西蓝白世界'", "{ name: '蓝白纹样库', desc: '安顺·黔西蓝白世界'"),
        ("go: { keyword: '蜡染' }", "go: { keyword: '蓝' }"),
        ("{ name: '银饰纹样库', desc: '雷山·凯里银匠手稿'", "{ name: '雷山纹样库', desc: '雷山·凯里匠人手稿'"),
        ("go: { keyword: '银饰' }", "go: { keyword: '雷山' }"),
        ("{ name: '织锦纹样库', desc: '侗锦·布依锦·土家锦'", "{ name: '布依纹样库', desc: '侗乡·布依·山间织纹'"),
        ("go: { keyword: '织锦' }", "go: { keyword: '布依' }"),
    ]
    for a, b in topic_swap:
        if a in out:
            changes.append(("TOPIC", a, b))
            out = out.replace(a, b)

    lines = ["共 %d 处改动\n" % len(changes)]
    for i, (k, a, b) in enumerate(changes, 1):
        lines.append("[%d] %s\n  旧: %s\n  新: %s\n" % (i, k, a, b))
    open(REPORT, "w", encoding="utf-8").write("\n".join(lines))
    print("changes=%d  report=%s" % (len(changes), REPORT))

    if write:
        open(DATA, "w", encoding="utf-8").write(out)
        print("data.js 已写回")


if __name__ == "__main__":
    main()
