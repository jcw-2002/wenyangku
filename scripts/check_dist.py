# -*- coding: utf-8 -*-
"""部署前自检：扫描 dist/ 内的资源引用，找出缺失文件与绝对路径引用。"""
import os
import re
import sys

DIST = r"D:/code/wenyangku/wenyangku/dist"
EXTS = (".html", ".js", ".css")

SKIP_PREFIX = ("http://", "https://", "#", "data:", "javascript:", "mailto:", "tel:", "//")

files = []
for dp, dn, fns in os.walk(DIST):
    dn[:] = [d for d in dn if d != "__pycache__"]
    for fn in fns:
        if fn.endswith(EXTS):
            files.append(os.path.join(dp, fn))

pat_attr = re.compile(r'(?:src|href)\s*=\s*["\']([^"\']+)["\']')
pat_str = re.compile(r'["\'](assets/[^"\']+)["\']')

missing, absrefs = [], []
for f in files:
    s = open(f, encoding="utf-8", errors="ignore").read()
    rel = os.path.relpath(f, DIST).replace(os.sep, "/")
    for u in pat_attr.findall(s) + pat_str.findall(s):
        u = u.strip()
        if not u or u.startswith(SKIP_PREFIX):
            continue
        if "${" in u:            # JS 模板字符串，运行时才填充
            continue
        if u.startswith("/"):
            absrefs.append((rel, u))
            continue
        # JS 里的资源路径以站点根目录为基准（JS 被各页面引入），HTML/CSS 以自身目录为基准
        base = "" if (rel.endswith(".js") and u.startswith("assets/")) else os.path.dirname(rel)
        target = os.path.normpath(os.path.join(base, u.split("?")[0].split("#")[0])).replace(os.sep, "/")
        if not os.path.exists(os.path.join(DIST, target)):
            missing.append((rel, u))

print("扫描文件数:", len(files))
print("绝对路径引用:", len(absrefs))
for a in absrefs[:15]:
    print("   ", a)
print("缺失资源:", len(missing))
for m in missing[:30]:
    print("   ", m)
sys.exit(0)
