# -*- coding: utf-8 -*-
"""把《泥璞天成团队动态栏目新闻稿.docx》生成「团队动态」栏目的一条竖向时间轴。

- 解析 docx：按「一、二、三…」拆分条目，抽出发布时间 / 来源 / 原文链接 / 正文 / 配图；
- 配图导出到 assets/news/nXX-N.webp（最长边 1000px，WebP q80）；
- 按发布时间**从早到晚**升序排列，写回到 index.html 的团队动态区块
  （用 <!-- NEWS-TIMELINE:START/END --> 标记包裹，可反复重跑）。
"""
import html
import io
import os
import re
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DOCX = Path(r"D:\Users\123\Desktop\泥璞天成团队动态栏目新闻稿.docx")
OUT_IMG = ROOT / "assets" / "news"
INDEX = ROOT / "index.html"

SEC_RE = re.compile(r"^([一二三四五六七八九十]+)、(.+)$")
DATE_RE = re.compile(r"(\d{4})年(\d{1,2})月(\d{1,2})日")
TAG_MAP = {
    "一": "国际舞台", "二": "非遗推广", "三": "交流学习", "四": "媒体报道",
    "五": "创新创业", "六": "出海问计", "七": "理论宣讲", "八": "国际交流",
    "九": "成果展示", "十": "国际交流", "十一": "一带一路",
}


def paras_of(docx_path):
    z = zipfile.ZipFile(docx_path)
    xml = z.read("word/document.xml").decode("utf-8")
    rels = z.read("word/_rels/document.xml.rels").decode("utf-8")
    rel = dict(re.findall(r'Id="(rId\d+)"[^>]*Target="(media/[^"]+)"', rels))
    out = []
    for p in re.findall(r"<w:p [^>]*>.*?</w:p>|<w:p>.*?</w:p>", xml, re.S):
        imgs = [rel.get(x, x) for x in re.findall(r'r:embed="(rId\d+)"', p)]
        imgs = [x.split("/")[-1] for x in imgs if x.startswith("media/")]
        txt = "".join(re.findall(r"<w:t[^>]*>(.*?)</w:t>", p, re.S)).strip()
        out.append((txt, imgs))
    return z, out


def convert(z, src_name, dst_path, max_side=1000, quality=80):
    im = Image.open(io.BytesIO(z.read("word/media/" + src_name)))
    if im.mode in ("P", "RGBA", "LA"):
        im = im.convert("RGBA")
    else:
        im = im.convert("RGB")
    w, h = im.size
    s = max_side / float(max(w, h))
    if s < 1:
        im = im.resize((int(round(w * s)), int(round(h * s))), Image.LANCZOS)
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    if im.mode == "RGBA":
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        im = bg
    im.save(dst_path, "WEBP", quality=quality, method=6)
    return os.path.getsize(dst_path)


def build_items(z, paras):
    items, cur = [], None
    for txt, imgs in paras:
        m = SEC_RE.match(txt)
        if m:
            cur = {"no": m.group(1), "title": m.group(2).strip(),
                   "date": "", "source": "", "url": "", "blocks": [],
                   "imgs": [], "captions": {}}
            items.append(cur)
            continue
        if cur is None:
            continue
        if not txt and not imgs:
            continue
        if txt.startswith("发布时间："):
            cur["date"] = txt[5:].strip()
        elif txt.startswith("原始报道链接："):
            cur["url"] = html.unescape(txt[7:].strip())
        elif txt.startswith("原始报道："):
            cur["source"] = txt.strip()
        elif txt.startswith("素材来源："):
            cur["source"] = txt.strip()
        elif txt.startswith("图："):
            if cur["imgs"]:
                cur["captions"][cur["imgs"][-1][1]] = txt[2:].strip()
        else:
            for src in imgs:
                cur["imgs"].append(src)
            if txt:
                cur["blocks"].append(txt)
    return items


def sort_key(it):
    m = DATE_RE.search(it["date"])
    return tuple(int(x) for x in m.groups()) if m else (9999, 99, 99)


def esc(s):
    return html.escape(s, quote=False)


def render_html(items):
    parts = ['  <ol class="timeline" id="teamTimeline">']
    for idx, it in enumerate(items, 1):
        m = DATE_RE.search(it["date"])
        y, mo, d = (m.groups() if m else ("", "", ""))
        tag = TAG_MAP.get(it["no"], "团队动态")
        title = it["title"]
        # 去掉标题里过长的书名号来源，保持卡片标题干净
        title = re.sub(r"（[^）]*）$", "", title).strip()
        imgs = it["imgs"]
        n_images = len(imgs)

        body = "\n".join("          <p>%s</p>" % esc(p) for p in it["blocks"])

        if imgs:
            figs = []
            for i, src in enumerate(imgs, 1):
                name = "n%02d-%d" % (idx, i)
                cap = it["captions"].get(src, "")
                alt = cap or (title + "（图 %d）" % i)
                cap_html = "<figcaption>%s</figcaption>" % esc(cap) if cap else ""
                figs.append(
                    '            <figure class="tl-figure">'
                    '<img src="assets/news/%s.webp?v=1" alt="%s" loading="lazy" />'
                    '%s</figure>' % (name, esc(alt), cap_html)
                )
            media = ('          <div class="tl-media tl-media-%d">\n%s\n          </div>'
                     % (n_images, "\n".join(figs)))
        else:
            media = ""

        src_line = ('          <p class="tl-source">%s</p>' % esc(it["source"])) if it["source"] else ""
        # 左侧已显示日期；仅当含有时间或日期区间时才额外显示完整「发布时间」
        need_date_line = '至' in it["date"]
        date_line = ('        <p class="tl-date-line">发布时间：%s</p>' % esc(it["date"])) if need_date_line else ""
        link = ('          <a class="tl-origin" href="%s" target="_blank" rel="noopener">查看原文 →</a>'
                % esc(it["url"])) if it["url"] else ""

        parts.append("""    <li class="tl-item">
      <div class="tl-when"><span class="tl-md">%02d.%02d</span><span class="tl-y">%s</span></div>
      <div class="tl-rail"><span class="tl-dot"></span></div>
      <article class="tl-card">
        <span class="tl-tag">%s</span>
        <h3 class="tl-title">%s</h3>
%s
%s
%s
        <div class="tl-body-wrap">
          <div class="tl-body">
%s
          </div>
          <button type="button" class="tl-more" aria-expanded="false">展开全文</button>
        </div>
        <div class="tl-foot">%s</div>
      </article>
    </li>""" % (int(mo or 0), int(d or 0), y, esc(tag), esc(title),
                date_line, src_line, media, body, link))
    parts.append("  </ol>")
    return "\n".join(parts)


def main():
    z, paras = paras_of(DOCX)
    items = build_items(z, paras)
    items.sort(key=sort_key)

    OUT_IMG.mkdir(parents=True, exist_ok=True)
    total = 0
    for idx, it in enumerate(items, 1):
        for i, src in enumerate(it["imgs"], 1):
            out = OUT_IMG / ("n%02d-%d.webp" % (idx, i))
            total += convert(z, src, out)
    print("条目 %d 条，配图 %d 张，共 %.2f MB"
          % (len(items), sum(len(i["imgs"]) for i in items), total / 1024 / 1024))

    frag = render_html(items)
    src_text = INDEX.read_text(encoding="utf-8")
    start, end = "<!-- NEWS-TIMELINE:START -->", "<!-- NEWS-TIMELINE:END -->"
    if start in src_text and end in src_text:
        new = re.sub(re.escape(start) + r".*?" + re.escape(end),
                     start + "\n" + frag + "\n    " + end, src_text, flags=re.S)
    else:
        # 首次：替换团队动态里的占位网格 <div class="team-grid" id="teamGrid"> … 结束注释
        pat = re.compile(
            r'[ \t]*<div class="team-grid" id="teamGrid">.*?'
            r'<!-- ↑↑↑ 补充内容到这里结束 ↑↑↑ -->', re.S)
        if not pat.search(src_text):
            raise SystemExit("找不到团队动态占位区块")
        new = pat.sub(lambda m: ("    %s\n%s\n    %s" % (start, frag, end)),
                      src_text, count=1)
    INDEX.write_text(new, encoding="utf-8", newline="")
    print("index.html 已更新")

    for it in items:
        print("  %-8s %-4s %s  (图 %d)" % (it["date"][:12], it["no"], it["title"][:26], len(it["imgs"])))


if __name__ == "__main__":
    main()
