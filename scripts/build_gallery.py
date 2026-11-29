# -*- coding: utf-8 -*-
"""生成一个「素材总览」单页 assets-gallery.html，把 dist/assets 下的图片全部摊在一页上。

用法： python scripts/build_gallery.py
输出： dist/assets-gallery.html（同时在项目根目录留一份）
"""
import shutil
from pathlib import Path

ROOT = Path("dist")
OUT = ROOT / "assets-gallery.html"

GROUPS = [
    ("products", "产品图", "assets/products", "*.webp"),
    ("patterns", "纹样图", "assets/patterns", "*.webp"),
    ("line", "线稿素材", "assets/line", "*.webp"),
    ("carve", "阴阳雕刻", "assets/carve", "*.webp"),
    ("craft", "工艺流程", "assets/craft", "*.jpg"),
    ("mockups", "效果图", "assets/mockups", "*.png"),
    ("country-maps", "地图素材", "assets/country-maps", "*.png"),
]

TPL_HEAD = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>素材总览 · 陶泥纹创数字平台</title>
<style>
  :root { --bg:#f7f2e8; --ink:#2a2118; --muted:#8a7c68; --line:#e0d5c2; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink);
         font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif; }
  header { position:sticky; top:0; z-index:9; background:#1f2b45; color:#f6efe3;
           padding:14px 24px; display:flex; align-items:center; gap:20px; flex-wrap:wrap; }
  header b { font-size:17px; letter-spacing:1px; }
  header nav { display:flex; gap:6px; flex-wrap:wrap; }
  header nav a { color:#cfe0ff; text-decoration:none; font-size:13px;
                 padding:5px 12px; border-radius:999px; border:1px solid rgba(207,224,255,.35); }
  header nav a:hover { background:rgba(214,166,75,.2); color:#e8c36a; }
  header .count { margin-left:auto; font-size:13px; color:#9fb0d6; }
  main { padding:28px 24px 60px; max-width:1500px; margin:0 auto; }
  section { margin-bottom:44px; }
  h2 { font-size:19px; margin:0 0 16px; display:flex; align-items:baseline; gap:10px; }
  h2 span { font-size:12px; font-weight:400; color:var(--muted); }
  .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:16px; }
  figure { margin:0; background:#fff; border:1px solid var(--line); border-radius:10px; overflow:hidden; }
  figure img { width:100%%; height:150px; object-fit:cover; display:block; background:#efe7d8; }
  figcaption { font-size:11px; color:var(--muted); padding:7px 9px;
               text-align:center; word-break:break-all; }
  @media (max-width:640px){ main{padding:18px 12px 40px;} .grid{grid-template-columns:repeat(2,1fr);} }
</style>
</head>
<body>
  <header>
    <b>素材总览</b>
    <nav>
%s
    </nav>
    <span class="count">共 %d 张</span>
  </header>
  <main>
%s
  </main>
</body>
</html>
"""


def build():
    secs, total = [], 0
    used = []
    for key, title, folder, pat in GROUPS:
        d = ROOT / folder
        if not d.exists():
            continue
        files = sorted(d.glob(pat))
        if not files:
            continue
        total += len(files)
        used.append((key, title))
        cards = "\n".join(
            '        <figure><img loading="lazy" src="{}/{}" alt="{}" />'
            '<figcaption>{}</figcaption></figure>'.format(folder, f.name, f.name, f.name)
            for f in files
        )
        secs.append(
            '    <section id="{}">\n'
            '      <h2>{} <span>{} 张</span></h2>\n'
            '      <div class="grid">\n{}\n      </div>\n'
            '    </section>'.format(key, title, len(files), cards)
        )

    nav = "\n".join(
        '      <a href="#{}">{}</a>'.format(k, t) for k, t in used
    )
    OUT.write_text(TPL_HEAD % (nav, total, "\n".join(secs)), encoding="utf-8")
    shutil.copy(OUT, Path("assets-gallery.html"))
    print("图片总数: {} -> {}".format(total, OUT))


if __name__ == "__main__":
    build()
