# -*- coding: utf-8 -*-
"""新增「贵州土陶类」分类：1 张分类卡片 + 5 件产品（图片 tt01–tt05）。

改动文件：
  index.html    —— cat-tabs 加第三张卡片；product-grid 加 5 张产品卡
  products.js   —— 追加 5 条产品数据（id 105–109，cat="taotao"）
  product.html  —— 详情页分类标签映射补 "taotao"
  script.js     —— 哈希路由支持 #products-taotao

幂等：若已存在 data-cat="taotao"，直接跳过，不重复插入。
"""
import io
from pathlib import Path

ROOT = Path(r"D:\code\wenyangku")

PRODUCTS = [
    dict(id=105, name="绿釉龙凤纹盖罐", price="128", unit="/个",
         img="assets/products/tt01.webp", sub="摆件", spec="高约 16cm",
         desc="手工拉坯成型，罐身满工浮雕龙凤纹与团花卷草，刀法圆熟、层次分明。通体施黄绿釉，釉面温润透亮，窑火之下偶见细密开片。带盖可存茶储物，配同色陶承即成茶席陈设。取「龙凤呈祥」之意，胎体饱满端庄，是兼具实用与吉祥寓意的贵州土陶器物。"),
    dict(id=106, name="鱼化龙纹执壶", price="118", unit="/套",
         img="assets/products/tt02.webp", sub="茶具", spec="壶长约 15cm",
         desc="壶身手工堆塑鱼化龙纹样，鱼身翻卷、龙首昂然，取「鲤鱼跃龙门」的民间吉意。坯体施米黄釉，出窑呈温润蜜蜡色，盖顶点缀窑变蓝斑，自然天成。短流出水利落，断水干净；配套品茗杯同窑同釉，色泽统一。一壶一杯，日常泡茶雅致趁手，也是承载贵州民间泥塑题材的手作器物。"),
    dict(id=107, name="琥珀釉公道杯套装", price="98", unit="/套",
         img="assets/products/tt03.webp", sub="茶具", spec="三件套",
         desc="含一只带把公道杯与两只圈足品茗杯，三件同窑同釉、色泽统一。坯体手工拉坯成型，施琥珀褐釉，釉面莹润，杯身留有一道道细密旋纹，是手作留下的天然印记。公道杯口缘外撇，分茶利落；小杯圈足稳重，握感温厚。整套古朴耐看，是茶席上一眼可辨的土陶组合。"),
    dict(id=108, name="窑变釉陶罐组合", price="108", unit="/组",
         img="assets/products/tt04.webp", sub="摆件", spec="多款",
         desc="一组土陶罐器：绿釉小罐可层层叠置，釉色由青转黛、莹亮如瓷；米黄釉大罐罐身满布细密旋纹，釉薄处透出胎土本色。均为手工拉坯、高温一次烧成，窑变各异，件件不同。可作花器、储物罐或案头陈设，叠放收纳亦不占地方。"),
    dict(id=109, name="双节温茶壶", price="88", unit="/个",
         img="assets/products/tt05.webp", sub="茶具", spec="高约 11cm",
         desc="上下两节结构：上为小茶壶，下为承托水碗，碗中注入热水即可为壶里茶汤保温，是旧时茶桌上的巧思。坯体施米黄釉，釉色温润内敛，久用愈显包浆。整体小巧，单手可握，适合一人独饮。手工拉坯成型，泥料取自贵州本地陶土，质朴耐看。"),
]

TAB_ANCHOR = "        <em>织金白胶泥 · 无烟煤调砂 · 熏烧渗碳</em>\n      </button>\n"
TAB_NEW = TAB_ANCHOR + """      <button type="button" class="cat-tab" data-cat="taotao" role="tab" aria-selected="false">
        <b>贵州土陶类</b><span>5 件</span>
        <em>本地陶土 · 通体施釉 · 高温窑烧</em>
      </button>
"""

GRID_ANCHOR = "      </div>\n</div>\n  </section>\n\n  <!-- 纹样库 -->"


def card_html(p):
    return f"""      <a class="product-card" data-cat="taotao" data-sub="{p['sub']}" href="product.html?id={p['id']}">
        <div class="product-img"><img src="{p['img']}" alt="{p['name']}" loading="lazy" /></div>
        <div class="product-body">
          <div class="product-head">
            <h3>{p['name']}</h3>
            <span class="product-price">¥{p['price']}<i>{p['unit']}</i></span>
          </div>
          <p class="product-desc">{p['desc']}</p>
        </div>
      </a>
"""


def js_entry(p):
    return f"""  {{
    id: {p['id']},
    name: "{p['name']}",
    price: "{p['price']}",
    unit: "{p['unit']}",
    img: "{p['img']}",
    desc: "{p['desc']}",
    cat: "taotao",
    sub: "{p['sub']}",
    craft: "贵州土陶传统工艺",
    spec: "{p['spec']}"
  }},
"""


def patch(rel, pairs):
    path = ROOT / rel
    text = io.open(path, encoding="utf-8").read()
    for old, new, required in pairs:
        if new in text and old not in text:
            print(f"  [{rel}] 已改过，跳过")
            continue
        if old not in text:
            print(f"  [{rel}] !! 未找到锚点: {old[:40]!r}")
            continue
        text = text.replace(old, new, 1)
        print(f"  [{rel}] 已替换 1 处")
    io.open(path, "w", encoding="utf-8", newline="").write(text)


def main():
    # 1) index.html
    idx = ROOT / "index.html"
    t = io.open(idx, encoding="utf-8").read()
    if 'data-cat="taotao"' in t:
        print("[index.html] 已存在 taotao 分类，跳过")
    else:
        assert TAB_ANCHOR in t, "分类卡锚点未找到"
        t = t.replace(TAB_ANCHOR, TAB_NEW, 1)
        assert GRID_ANCHOR in t, "产品网格锚点未找到"
        t = t.replace(GRID_ANCHOR,
                      "      </div>\n" + "".join(card_html(p) for p in PRODUCTS)
                      + "</div>\n  </section>\n\n  <!-- 纹样库 -->", 1)
        io.open(idx, "w", encoding="utf-8", newline="").write(t)
        print("[index.html] 已加 1 张分类卡 + 5 张产品卡")

    # 2) products.js
    pj = ROOT / "products.js"
    t = io.open(pj, encoding="utf-8").read()
    if 'cat: "taotao"' in t:
        print("[products.js] 已存在 taotao 条目，跳过")
    else:
        tail = '    spec: "四枚 · 单枚约 3-4cm"\n  }\n];'
        assert tail in t, "products.js 尾部锚点未找到"
        t = t.replace(tail, '    spec: "四枚 · 单枚约 3-4cm"\n  },\n'
                      + "".join(js_entry(p) for p in PRODUCTS).rstrip(",\n")
                      + "\n];", 1)
        io.open(pj, "w", encoding="utf-8", newline="").write(t)
        print("[products.js] 已追加 5 条产品数据")

    # 3) product.html 分类标签
    patch("product.html", [(
        "var catLabel = { yazhou: '牙舟陶类', tutao: '贵州砂陶类' }[p.cat] || '陶艺作品';",
        "var catLabel = { yazhou: '牙舟陶类', tutao: '贵州砂陶类', taotao: '贵州土陶类' }[p.cat] || '陶艺作品';",
        True)])

    # 4) script.js 哈希路由
    patch("script.js", [(
        "const mh = location.hash.match(/^#products-(yazhou|tutao|chaju|baijian|shuibei|shipin)$/);\n  if (mh) {\n    const subMap = { chaju: '茶具', baijian: '摆件', shuibei: '水杯', shipin: '饰品' };\n    pick('yazhou', subMap[mh[1]]);",
        "const mh = location.hash.match(/^#products-(yazhou|tutao|taotao|chaju|baijian|shuibei|shipin)$/);\n  if (mh) {\n    const subMap = { chaju: '茶具', baijian: '摆件', shuibei: '水杯', shipin: '饰品' };\n    if (mh[1] === 'taotao') pick('taotao');\n    else pick('yazhou', subMap[mh[1]]);",
        True)])

    print("完成")


if __name__ == "__main__":
    main()
