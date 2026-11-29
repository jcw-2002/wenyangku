# -*- coding: utf-8 -*-
"""打包整站部署包：把 dist/ 全部内容打包，用于全新部署 / 整站覆盖。

用法： python scripts/make_full_zip.py [输出路径]
图片（webp/jpg/png）本身已是压缩格式，这里用 compresslevel=1 兼顾速度与体积。
"""
import os
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")

README = """陶泥纹创数字平台 —— 整站部署包
================================================

一、站点性质
纯静态站点：只有 HTML / CSS / JS / 图片，不需要数据库、不需要 Python/Node 环境。
只要把压缩包内的内容全部放到网站根目录（即 index.html 所在的目录）即可访问。

二、目录结构（压缩包内）
index.html            首页（纹样库、素材库、练泥工艺、产品介绍、团队动态、关于）
detail.html           纹样详情页
product.html          产品页
styles.css            主样式
script.js             首页脚本（纹样库筛选、灯箱、团队动态时间轴等）
data.js               纹样数据（97 件）
detail.js             详情页脚本
products.js           产品数据
craft.js              练泥工艺脚本
config.js / api.js / admin.html   后台与配置（保留即可，非静态功能不影响访问）
assets/               全部图片资源（纹样、线稿、产品、教程、团队动态配图等）
├── patterns/  纹样色彩版 97 张
├── line/      纹样线稿 74 张
├── products/  产品图 111 张
├── mockups/   产品场景图
├── craft/     练泥工艺图
├── news/      团队动态配图 23 张（本次新增）
└── tutorial/  纹样使用教程五步图 flow1~flow5（本次新增）

三、部署步骤
1. 把压缩包完整解压，得到 index.html 和 assets/ 等文件；
2. 用 FTP / 宝塔面板 / 服务器面板，把这些文件全部上传到网站根目录
   （与原来 index.html 同级，覆盖同名文件）；
3. 注意：assets 目录必须与 index.html 放在同一级，不要多套一层文件夹；
4. 服务器需支持 .webp 图片（Nginx / Apache / 宝塔默认都支持，无需额外配置）；
5. 上传完成后，浏览器按 Ctrl + F5（Mac 为 Cmd + Shift + R）强制刷新。

四、本次更新的内容（供核对）
- 纹样库：去掉分类筛选按钮，只保留统一列表（97 件）；民族纹样置前
  · assets/patterns/p58.webp ~ p97.webp（色彩版 40 张）
  · assets/line/p58.webp ~ p97.webp（对应线稿 40 张，卡片内与色彩版并排显示）
- 纹样使用教程：五步横排图 flow1~flow5
  · 第三步换成「阴阳雕刻」标注图（红色阴刻 / 白色阳刻），第四步换成陶像雕刻成品图
  · 教程图支持点击放大
- 练泥工艺：第二步「碎泥」换成新实拍视频
  · assets/craft/step2.mp4 与封面 step2.jpg
- 纹样介绍：删除蜡染、刺绣、苗绣、织锦、银饰等表述，工艺统一显示「陶艺雕刻」
- 首页滚动纹样：按主色滚动，先彩色、再蓝色、最后白色
- 团队动态：11 条新闻做成横向双列时间轴
  · assets/news/n01-*.webp ~ n11-*.webp（23 张配图）

五、关于后端（重要）
本包是纯静态包，浏览功能全部可用，不需要后端。
只有下面 4 个功能需要后端接口（同源 /api）：登录注册、定制服务提交、合作咨询提交、后台管理页 admin.html。
静态托管（Nginx / 宝塔 / 对象存储 / GitHub Pages 等）下，这 4 个功能点击会无响应或报错，
属正常现象；其余浏览、搜索纹样、查看详情、看产品、看团队动态都不受影响。
若以后要启用这些功能：后端是仓库里的 Python 服务（main.py，默认 8000 端口），
把前端与其同源部署，或在 config.js 里把 API_BASE 改成后端地址即可。

六、部署后验收清单
1. 打开域名 → 首页轮播、纹样库卡片图片正常显示；
2. 点「纹样库」→ 民族纹样在最前，卡片内是「色彩版 | 线稿」并排；筛选按钮第一个是「民族」；
3. 点任一纹样 → 进入详情页，大图与线稿正常；
4. 首页「纹样使用教程」→ 五张图横向一排；
5. 点导航「团队动态」→ 11 条新闻排成横向双列时间轴，一排两条，配图可点开放大；
6. 点「产品介绍」→ 产品图正常加载。

七、常见问题
· 样式/布局没变化 → 浏览器缓存，Ctrl + F5 强制刷新；
· 图片全部不显示 → assets 目录没和 index.html 放在同一级，或上传时被套了一层子文件夹；
· 图片显示不出来但路径对 → 服务器未开启 .webp 支持（Nginx/宝塔默认支持，极少见）；
· 页面空白 → 检查是否把压缩包里的文件夹整个当成根目录上传了，应上传「文件夹里面的内容」。

八、版本标记
页面引用 styles.css?v=26 / script.js?v=26，data.js?v=16，detail.js?v=11。
共 {count} 个文件，解压后约 {size_mb:.0f} MB。
"""


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else r"D:/code/wenyangku/陶泥纹创_整站部署包.zip"
    items = []
    total_bytes = 0
    for dirpath, dirnames, filenames in os.walk(DIST):
        dirnames[:] = [d for d in dirnames if d != "__pycache__"]
        for fn in sorted(filenames):
            if fn.startswith("_probe") or fn.startswith("_shot"):
                continue
            path = os.path.join(dirpath, fn)
            arc = os.path.relpath(path, DIST).replace("\\", "/")
            items.append((path, arc))
            total_bytes += os.path.getsize(path)

    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=1) as z:
        for path, arc in items:
            z.write(path, arc)
        z.writestr("部署说明.txt", README.format(count=len(items) + 1,
                                                 size_mb=total_bytes / 1024 / 1024))

    size = os.path.getsize(out) / 1024 / 1024
    print("zip: %s" % out)
    print("files=%d  srcSize=%.0fMB  zipSize=%.2fMB" % (len(items) + 1, total_bytes / 1024 / 1024, size))


if __name__ == "__main__":
    main()
