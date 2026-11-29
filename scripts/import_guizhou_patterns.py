# -*- coding: utf-8 -*-
"""
从《贵州民族纹样图集(1).docx》批量导入纹样：
  · 抽取 word/media/imageN.jpeg → assets/patterns/pXX.webp（最长边 1000，q85）
  · 解析「N. 【民族】名称」标题 + 说明段落 → 生成 data.js 的 PATTERNS_RAW 条目
  · 新条目插入到 PATTERNS_RAW 最前面（配合 data.js 的排序 → 民族在前、新加的更前）
用法：python scripts/import_guizhou_patterns.py
"""
import io
import os
import re
import zipfile

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCX = r"D:\Users\123\Desktop\贵州民族纹样图集(1).docx"
OUT_DIR = os.path.join(ROOT, "assets", "patterns")
DATA_JS = os.path.join(ROOT, "data.js")
START_ID = 58  # p58 ~ p97

# ---------- 1. 解析 docx ----------
z = zipfile.ZipFile(DOCX)
xml = z.read("word/document.xml").decode("utf-8")
rels = z.read("word/_rels/document.xml.rels").decode("utf-8")
rid2media = dict(re.findall(r'Id="(rId\d+)"[^>]*Target="(media/[^"]+)"', rels))

paras = re.findall(r"<w:p [^>]*>.*?</w:p>|<w:p>.*?</w:p>", xml, re.S)
stream = []  # (text, media or None)
for p in paras:
    imgs = [rid2media.get(x, x) for x in re.findall(r'r:embed="(rId\d+)"', p)]
    txt = "".join(re.findall(r"<w:t[^>]*>(.*?)</w:t>", p, re.S))
    txt = txt.replace("&amp;", "&").strip()
    if imgs:
        for im in imgs:
            stream.append(("__IMG__", im))
    if txt:
        stream.append((txt, None))

items = []          # [(title, desc, image_name)]
pending_img = None
buf_title = None
for txt, img in stream:
    if img:
        pending_img = img
        continue
    m = re.match(r"^\d+\s*[.、]\s*【(.+?)】\s*(.+)$", txt)
    if m:
        buf_title = (m.group(1).strip(), m.group(2).strip())
        continue
    if buf_title and txt:
        items.append((buf_title[0], buf_title[1], txt, pending_img))
        buf_title, pending_img = None, None

print("解析条目:", len(items))

# ---------- 2. 图片转 webp ----------
os.makedirs(OUT_DIR, exist_ok=True)
img_map = {}
for i, (ethnic, name, desc, media) in enumerate(items):
    pid = "p%02d" % (START_ID + i)
    if not media:
        print("!! 缺少图片:", name)
        continue
    raw = z.read("word/" + media)
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    w, h = im.size
    scale = 900.0 / max(w, h)
    if scale < 1:
        im = im.resize((int(round(w * scale)), int(round(h * scale))), Image.LANCZOS)
    out = os.path.join(OUT_DIR, pid + ".webp")
    im.save(out, "WEBP", quality=76, method=6)
    img_map[pid] = os.path.getsize(out) // 1024

# ---------- 3. 生成字段 ----------
def pick_region(desc):
    table = [
        ("丹寨", "黔东南·丹寨"), ("雷山", "黔东南·雷山"), ("台江", "黔东南·台江"),
        ("施洞", "黔东南·施洞"), ("榕江", "黔东南·榕江"), ("黄平", "黔东南·黄平"),
        ("安顺", "黔中·安顺"), ("贵定", "黔南·贵定"), ("三都", "黔南·三都"),
        ("织金", "黔西北·织金"), ("黔西", "黔西北·黔西"), ("威宁", "黔西北·威宁"),
        ("务川", "黔北·务川"), ("黔西北", "黔西北"), ("黔东南", "黔东南"),
    ]
    for k, v in table:
        if k in desc:
            return v
    return "贵州"

def pick_craft(name, desc):
    t = name + desc
    if "银饰" in t or "银压领" in t:
        return "银饰"
    if "织锦" in t or "挑花" in t or "数纱" in t:
        return "织锦"
    if "刺绣" in t or "破线绣" in t or "辫绣" in t or "缠绣" in t or "平绣" in t:
        return "苗绣"
    if "蜡染" in t:
        return "蜡染"
    return "蜡染"

def pick_meaning(desc):
    for s in re.split(r"[。！]", desc):
        if "寓意" in s:
            seg = s.split("寓意", 1)[1]
            seg = re.split(r"[，,；;]", seg)[0].strip("。、 ")
            if 2 <= len(seg) <= 24:
                return "寓意" + seg
    first = re.split(r"[。！]", desc)[0]
    return first[:24]

TAG_DICT = ["蝴蝶妈妈", "蝴蝶", "铜鼓", "太阳", "鱼", "鸟", "锦鸡", "神牛", "龙",
            "凤", "窝妥", "漩涡", "螺旋", "团花", "花卉", "芒纹", "银饰", "织锦",
            "挑花", "祭祀", "祖神", "芦笙", "面具", "铜钱", "卷草", "双鱼", "日月",
            "刺绣", "方巾", "背扇", "嫁衣", "蝙蝠", "蕨叶", "回纹", "几何"]

def pick_tags(name, desc, craft, ethnic):
    tags = []
    core = re.sub(r"[（(].*?[)）]", "", name).rstrip("纹")
    if len(core) >= 2:
        tags.append(core)
    tags.append(craft)
    tags.append(ethnic)
    for k in TAG_DICT:
        if k in (name + desc) and k not in tags:
            tags.append(k)
        if len(tags) >= 6:
            break
    return tags[:6]

COLORS = {
    "蜡染": "['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410']",
    "苗绣": "['#7a1410', '#c92a23', '#d6a64b', '#1c3a6e', '#fbf6ec']",
    "织锦": "['#b78236', '#d6a64b', '#1c3a6e', '#fbf6ec', '#3a2620']",
    "银饰": "['#8a8f98', '#c9ced6', '#1f1410', '#d6a64b', '#fbf6ec']",
}

ids = ["p%02d" % (START_ID + i) for i in range(len(items))]

def js_escape(s):
    return s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", "")

entries = []
for i, (ethnic, name, desc, media) in enumerate(items):
    pid = ids[i]
    craft = pick_craft(name, desc)
    region = pick_region(desc)
    alias_m = re.search(r"[（(](.+?)[)）]", name)
    alias = alias_m.group(1) if alias_m else ""
    meaning = pick_meaning(desc)
    tags = pick_tags(name, desc, craft, ethnic)
    similar = [ids[(i + k) % len(ids)] for k in range(1, 7)]
    entries.append(
        "  { id: '%s', name: '%s', alias: '%s', cat: 'ethnic', sub: '%s', ethnic: '%s', region: '%s', craft: '%s', era: '传统',\n"
        "    image: 'assets/patterns/%s.webp?v=1',\n"
        "    source: '《贵州民族纹样图集》用户提供的%s传统纹样素材',\n"
        "    meaning: '%s',\n"
        "    background: '%s',\n"
        "    tags: [%s], colors: %s, similar: [%s] },"
        % (pid, js_escape(name), js_escape(alias), ethnic, ethnic, region, craft,
           pid,
           ethnic,
           js_escape(meaning),
           js_escape(desc),
           ", ".join("'%s'" % js_escape(t) for t in tags),
           COLORS[craft],
           ", ".join("'%s'" % s for s in similar))
    )

block = (
    "  /* ↓↓↓ 《贵州民族纹样图集》批量导入（%d 件，苗族/布依族；图片 p58~p97） ↓↓↓ */\n" % len(items)
    + "\n".join(entries)
    + "\n  /* ↑↑↑ 图集导入结束 ↑↑↑ */\n"
)

# ---------- 4. 写回 data.js ----------
src = open(DATA_JS, encoding="utf-8").read()
anchor = "const PATTERNS_RAW = [\n"
assert anchor in src, "未找到 PATTERNS_RAW 锚点"
assert "图集导入结束" not in src, "已导入过，避免重复插入"
src = src.replace(anchor, anchor + block, 1)

old_sort = "  .sort((a, b) => (a.cat === 'creative' ? 1 : 0) - (b.cat === 'creative' ? 1 : 0))"
new_sort = ("  // 展示顺序：民族纹样（含图集新增）→ 其它传统纹样 → 创意装饰垫底\n"
            "  .sort((a, b) => rank(a) - rank(b))")
assert old_sort in src, "未找到排序代码"
src = src.replace(old_sort, new_sort, 1)

helper = ("// 展示权重：民族 0（图集新增排在其数组最前，稳定排序保持在前）/ 其它传统 1 / 创意装饰 2\n"
          "function rank(p) {\n"
          "  if (p.cat === 'creative') return 2;\n"
          "  if (p.cat === 'ethnic') return 0;\n"
          "  return 1;\n"
          "}\n\n")
src = src.replace("const PATTERNS = PATTERNS_RAW", helper + "const PATTERNS = PATTERNS_RAW", 1)

open(DATA_JS, "w", encoding="utf-8").write(src)
print("写入 data.js 完成，新增 %d 条（%s ~ %s）" % (len(items), ids[0], ids[-1]))
print("图片总大小:", sum(img_map.values()), "KB")
