/* =====================================================
   陶泥纹创数字平台 - 纹样详情页交互
   完整支持：视图切换 / 缩放 / 配色 / 贴图预览 / 收藏 / 相似推荐
   ===================================================== */

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// ========== 路由：读取 URL 参数 ==========
const params = new URLSearchParams(window.location.search);
const patternId = params.get('id') || 'p01';
let pattern = PATTERNS_RAW.find(p => p.id === patternId);
if (!pattern) pattern = PATTERNS_RAW[0];

let currentView = 'color';
let zoomLevel = 100;
const favs = new Set(JSON.parse(localStorage.getItem('gz_favs') || '[]'));

// ========== DOM 填充 ==========
function fillMeta() {
  document.title = `${pattern.name} | 陶泥纹创数字平台`;
  $('#breadName').textContent = pattern.name;
  const catNames = { ethnic: '民族纹样', craft: '工艺纹样', theme: '主题纹样', history: '历史纹样', region: '地域纹样', creative: '创意装饰纹样' };
  $('#infoCat').textContent = catNames[pattern.cat] || '纹样';
  $('#infoName').textContent = pattern.name;
  $('#infoAlias').textContent = pattern.alias || '';
  $('#infoEthnic').textContent = pattern.ethnic;
  $('#infoRegion').textContent = pattern.region;
  $('#infoCraft').textContent = pattern.craft;
  $('#infoEra').textContent = pattern.era;
  $('#infoCarrier').textContent = pattern.carrier || pattern.source.split('的')[0] || '';
  $('#infoMeaning').textContent = pattern.meaning || '';
  $('#infoSource').textContent = pattern.source;
  $('#infoBackground').textContent = pattern.background;

  // 标签
  const tagList = $('#tagList');
  tagList.innerHTML = (pattern.tags || []).map(t => `<span class="tag">${t}</span>`).join('');
  tagList.addEventListener('click', e => {
    const tag = e.target.closest('.tag');
    if (tag) window.location.href = `index.html#library&tag=${encodeURIComponent(tag.textContent)}`;
  });
}

// ========== 主图渲染 ==========
function renderMainView() {
  const container = $('#mainImageSVG');
  if (currentView === 'line' && pattern.lineImage) {
    // 线稿版：AI 线描稿（仅部分纹样已收录）
    container.innerHTML = `<img src="${pattern.lineImage}" alt="${pattern.name} 线稿版" class="main-pattern-img line-mode">`;
  } else if (currentView === 'carve' && pattern.carveImage) {
    // 阴阳雕刻版：红色阳刻（凸起）/ 蓝色阴刻（凹陷）示意图
    container.innerHTML = `<img src="${pattern.carveImage}" alt="${pattern.name} 阴阳雕刻版" class="main-pattern-img carve-mode">`;
  } else if (currentView === 'detail') {
    // 细节：用高清图片并初始放大
    container.innerHTML = `<img src="${pattern.image}" alt="${pattern.name} 细节" class="main-pattern-img detail-mode">`;
    zoomLevel = 150;
  } else {
    // 彩色视图：AI 生成的精美纹样图
    container.innerHTML = `<img src="${pattern.image}" alt="${pattern.name}" class="main-pattern-img">`;
  }
}

// 线稿版 / 阴阳雕刻版标签仅在已收录对应素材时显示
function setupViewTabs() {
  const tabLine = $('#tabLine');
  if (tabLine) tabLine.hidden = !pattern.lineImage;
  const tabCarve = $('#tabCarve');
  if (tabCarve) tabCarve.hidden = !pattern.carveImage;
}

// ========== 缩放 ==========
function applyZoom() {
  $('#zoomArea').style.transform = `scale(${zoomLevel / 100})`;
  $('#zoomArea').style.transformOrigin = 'center center';
}

// ========== 配色方案 ==========
function renderPalette() {
  const grid = $('#paletteGrid');
  const colors = pattern.colors || ['#c92a23','#7a1410','#ffe7a8','#d6a64b','#f6d6b8','#1f1410'];
  // 生成 6 组配色变化
  const schemes = [
    { name: '原生', colors: colors },
    { name: '暖调', colors: colors.map(c => shiftHue(c, 15)) },
    { name: '冷调', colors: colors.map(c => shiftHue(c, -30)) },
    { name: '复古', colors: colors.map(c => desaturate(c, 0.4)) },
    { name: '高亮', colors: colors.map(c => lighten(c, 0.2)) },
    { name: '深色', colors: colors.map(c => darken(c, 0.2)) },
  ];
  grid.innerHTML = schemes.map(s => `
    <div class="palette-card">
      <div class="palette-swatch" onclick="copyPaletteColors(${JSON.stringify(s.colors).replace(/"/g, '&quot;')})">
        <div class="swatch-primary" style="background:${s.colors[0]}" data-hex="${s.colors[0]}"></div>
        ${s.colors.slice(1).map((c,i) => `<div style="flex:1;background:${c};${i===3?'border-radius:0 0 14px 0':''}"></div>`).join('')}
      </div>
      <div class="palette-name"><b>${s.name}</b>${s.colors.length} 色</div>
    </div>
  `).join('');
}

function copyPaletteColors(colors) {
  navigator.clipboard?.writeText(colors.join(', ')).then(() => showToast('配色已复制到剪贴板'));
}

// 简单颜色变换（CSS 层面不可靠，改用 HSL）
function shiftHue(hex, deg) {
  const [h, s, l] = hexToHSL(hex);
  return hslToHex(((h + deg) % 360 + 360) % 360, s, l);
}
function desaturate(hex, amt) {
  const [h, s, l] = hexToHSL(hex);
  return hslToHex(h, Math.max(0, s - amt * s), l);
}
function lighten(hex, amt) {
  const [h, s, l] = hexToHSL(hex);
  return hslToHex(h, s, Math.min(1, l + amt));
}
function darken(hex, amt) {
  const [h, s, l] = hexToHSL(hex);
  return hslToHex(h, s, Math.max(0, l - amt));
}
function hexToHSL(hex) {
  let r = 0, g = 0, b = 0;
  hex = hex.replace('#', '');
  if (hex.length === 3) { r = parseInt(hex[0]+hex[0],16)/255; g = parseInt(hex[1]+hex[1],16)/255; b = parseInt(hex[2]+hex[2],16)/255; }
  else { r = parseInt(hex.substring(0,2),16)/255; g = parseInt(hex.substring(2,4),16)/255; b = parseInt(hex.substring(4,6),16)/255; }
  const max = Math.max(r,g,b), min = Math.min(r,g,b);
  let h = 0, s = 0, l = (max+min)/2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d/(2-max-min) : d/(max+min);
    if (max === r) h = ((g-b)/d + (g<b?6:0)) * 60;
    else if (max === g) h = ((b-r)/d + 2) * 60;
    else h = ((r-g)/d + 4) * 60;
  }
  return [h, s, l];
}
function hslToHex(h, s, l) {
  const c = (1 - Math.abs(2*l-1)) * s;
  const x = c * (1 - Math.abs((h/60)%2 - 1));
  const m = l - c/2;
  let r=0,g=0,b=0;
  if (h<60){r=c;g=x;}else if(h<120){r=x;g=c;}else if(h<180){g=c;b=x;}else if(h<240){g=x;b=c;}else if(h<300){r=x;b=c;}else{r=c;b=x;}
  r = Math.round((r+m)*255); g = Math.round((g+m)*255); b = Math.round((b+m)*255);
  return `#${[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('')}`;
}

// ========== 贴图预览 ==========
function renderMockups() {
  const thumbHTML = `<img src="${pattern.image}" alt="${pattern.name}" style="width:100%;height:100%;object-fit:cover;display:block;">`;
  const targets = ['mockPatternCeramic', 'mockPatternFabric', 'mockPatternPackage', 'mockPatternPoster'];
  targets.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = thumbHTML;
  });
}

// ========== 古纹赋陶・器物效果图 ==========
function renderVaseMockup() {
  const img = document.getElementById('vaseImg');
  if (!img) return;
  const vaseSrc = `assets/mockups/vase/${pattern.id}.png?v=5`;
  img.src = vaseSrc;
  img.alt = `${pattern.name} 白瓷浮雕效果图`;
  const desc = document.getElementById('vaseDesc');
  if (desc) {
    const craft = pattern.craft ? pattern.craft.split('（')[0] : '传统手工';
    desc.textContent = `「${pattern.name}」纹样以${craft}为灵感，阴刻于圆肚白瓷瓶之上。光影勾勒出纹样的凹凸层次，瓷胎温润素雅，呈现出含蓄内敛的东方器韵。`;
  }
}

async function downloadVase() {
  try {
    const src = `assets/mockups/vase/${pattern.id}.png?v=5`;
    const res = await fetch(src);
    if (!res.ok) throw new Error('效果图加载失败（' + res.status + '）');
    const blob = await res.blob();
    triggerDownload(blob, `陶泥纹创数字平台-${pattern.name}-器物效果图.png`);
    showToast(`${pattern.name} 器物效果图已开始下载`);
  } catch (e) {
    showToast('下载失败：' + e.message);
  }
}

// ========== 相似纹样 ==========
function renderSimilar() {
  const grid = $('#similarGrid');
  const ids = pattern.similar || [];
  const items = ids.map(id => PATTERNS_RAW.find(p => p.id === id)).filter(Boolean);
  grid.innerHTML = items.map(p => `
    <article class="similar-card" onclick="window.location.href='detail.html?id=${p.id}&v=11'">
      <div class="card-art"><img src="${p.image}" alt="${p.name}" style="width:100%;height:100%;object-fit:cover;display:block;"></div>
      <div class="card-body">
        <h4>${p.name}</h4>
        <span>${p.ethnic} · ${p.region}</span>
      </div>
    </article>
  `).join('');
}

// ========== 真实文件下载 ==========
// 当前视图对应的图片源与文件名后缀（线稿版 / 阴阳雕刻版有独立素材）
function currentImageSrc() {
  if (currentView === 'line' && pattern.lineImage) return pattern.lineImage;
  if (currentView === 'carve' && pattern.carveImage) return pattern.carveImage;
  return pattern.image;
}
function currentViewSuffix() {
  if (currentView === 'line' && pattern.lineImage) return '-线稿版';
  if (currentView === 'carve' && pattern.carveImage) return '-阴阳雕刻版';
  return '';
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

async function downloadSVG() {
  try {
    // 图片类纹样（如图集导入的实拍/线描稿）没有矢量数据，直接改下载图片
    if (typeof pattern.render !== 'function') { await downloadPNG(); return; }
    let svg = pattern.render(1200).trim();
    if (!svg.includes('xmlns=')) {
      svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `陶泥纹创数字平台-${pattern.name}.svg`);
    showToast(`${pattern.name}.svg 已开始下载`);
  } catch (e) {
    showToast('SVG 下载失败：' + e.message);
  }
}

async function downloadPNG() {
  try {
    const res = await fetch(currentImageSrc());
    if (!res.ok) throw new Error('图片加载失败（' + res.status + '）');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas 导出失败')), 'image/png');
    });
    triggerDownload(pngBlob, `陶泥纹创数字平台-${pattern.name}${currentViewSuffix()}.png`);
    showToast(`${pattern.name}${currentViewSuffix()}.png 已开始下载`);
    URL.revokeObjectURL(url);
  } catch (e) {
    showToast('PNG 下载失败：' + e.message);
  }
}

async function downloadJPG() {
  try {
    const res = await fetch(currentImageSrc());
    if (!res.ok) throw new Error('图片加载失败（' + res.status + '）');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    const max = Math.min(img.width, 3000);
    canvas.width = max;
    canvas.height = Math.round(img.height * (max / img.width));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpgBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas 导出失败')), 'image/jpeg', 0.92);
    });
    triggerDownload(jpgBlob, `陶泥纹创数字平台-${pattern.name}${currentViewSuffix()}.jpg`);
    showToast(`${pattern.name}${currentViewSuffix()}.jpg 已开始下载`);
    URL.revokeObjectURL(url);
  } catch (e) {
    showToast('JPG 下载失败：' + e.message);
  }
}

// ========== 事件绑定 ==========
function bindEvents() {
  // 视图切换
  $$('.view-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      if (tab.dataset.view === 'line' && !pattern.lineImage) return;
      if (tab.dataset.view === 'carve' && !pattern.carveImage) return;
      $$('.view-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentView = tab.dataset.view;
      if (currentView !== 'detail') zoomLevel = 100;
      renderMainView();
      applyZoom();
    });
  });

  // 缩放
  $$('.zoom-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const d = btn.dataset.zoom;
      if (d === 'reset') zoomLevel = 100;
      else zoomLevel = Math.max(30, Math.min(300, zoomLevel + parseInt(d)));
      applyZoom();
    });
  });

  // 鼠标滚轮缩放
  $('#zoomArea').addEventListener('wheel', e => {
    e.preventDefault();
    zoomLevel = Math.max(30, Math.min(300, zoomLevel - (e.deltaY > 0 ? 10 : -10)));
    applyZoom();
  }, { passive: false });

  // 贴图标签切换
  $$('.mockup-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.mockup-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const type = tab.dataset.mock;
      document.querySelectorAll('.mockup-frame').forEach(f => f.classList.add('hidden'));
      const target = document.getElementById('mockup' + type.charAt(0).toUpperCase() + type.slice(1));
      if (target) target.classList.remove('hidden');
    });
  });

  // 下载
  $$('.file-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('locked')) {
        showToast('分层源文件需付费会员，请前往授权商城升级');
        return;
      }
      const fmt = btn.dataset.fmt;
      if (fmt === 'svg') downloadSVG();
      else if (fmt === 'png') downloadPNG();
      else if (fmt === 'jpg') downloadJPG();
    });
  });
  $('#btnDownload').addEventListener('click', downloadSVG);

  // 古纹赋陶・器物效果图下载
  const vaseBtn = document.getElementById('btnVaseDownload');
  if (vaseBtn) vaseBtn.addEventListener('click', downloadVase);

  // 版权购买（对接后端 /api/orders）
  const buyBtn = $('#btnBuy');
  const buyPriceEl = $('#buyPrice');
  gzApi('/patterns/' + pattern.id).then(d => {
    if (d && d.price) {
      buyPriceEl.textContent = '¥ ' + d.price;
      const lp = $('#licenseComm .license-price'); if (lp) lp.textContent = '¥ ' + d.price;
    }
  }).catch(() => {});
  buyBtn.addEventListener('click', async () => {
    const auth = gzGetAuth();
    if (!auth || !auth.token) {
      showToast('请先登录后再购买，正在前往首页…');
      setTimeout(() => { window.location.href = 'index.html'; }, 1200);
      return;
    }
    try {
      const d = await gzApi('/orders', { method: 'POST', body: { pattern_id: pattern.id } });
      showToast('购买成功！订单号 ' + d.order_no + '（' + d.pattern_name + ' ¥' + d.price + '）');
    } catch (err) { showToast('购买失败：' + err.message); }
  });

  // 授权选择
  $$('.license-card').forEach(card => {
    card.addEventListener('click', () => {
      $$('.license-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
    });
  });

  // 收藏
  const favBtn = $('#btnFav');
  updateFavBtn();
  favBtn.addEventListener('click', () => {
    if (favs.has(pattern.id)) favs.delete(pattern.id); else favs.add(pattern.id);
    localStorage.setItem('gz_favs', JSON.stringify([...favs]));
    updateFavBtn();
    showToast(favs.has(pattern.id) ? '已加入收藏夹' : '已取消收藏');
  });

  // 复制标签
  $('#btnCopyTags').addEventListener('click', () => {
    const tags = (pattern.tags || []).join('、');
    navigator.clipboard?.writeText(tags).then(() => showToast('标签已复制'));
  });

  // 分享
  $('#btnShare').addEventListener('click', () => {
    const url = window.location.href;
    navigator.clipboard?.writeText(url).then(() => showToast('链接已复制，分享给朋友吧'));
  });

  // 键盘：1 切彩色版，2 切线稿版（若已收录），3 切阴阳雕刻版（若已收录），0 重置缩放
  document.addEventListener('keydown', e => {
    if (e.key === '1') switchTab(0);
    if (e.key === '2' && pattern.lineImage) switchTab(1);
    if (e.key === '3' && pattern.carveImage) switchTab(2);
    if (e.key === '0') { zoomLevel = 100; applyZoom(); }
  });
}

function updateFavBtn() {
  const btn = $('#btnFav');
  const isFav = favs.has(pattern.id);
  btn.querySelector('svg').setAttribute('fill', isFav ? 'currentColor' : 'none');
  btn.querySelector('svg').nextSibling.textContent = isFav ? ' 已收藏' : ' 收藏';
  if (isFav) btn.classList.add('fav-active'); else btn.classList.remove('fav-active');
}

function switchTab(idx) {
  const tabs = $$('.view-tab');
  tabs.forEach(t => t.classList.remove('active'));
  if (tabs[idx]) {
    tabs[idx].classList.add('active');
    currentView = tabs[idx].dataset.view;
  }
  zoomLevel = currentView === 'detail' ? 150 : 100;
  renderMainView();
  applyZoom();
}

// ========== Toast 消息 ==========
function showToast(msg) {
  let toast = document.querySelector('.detail-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'detail-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove('show'), 2200);
}

// Toast 样式直接注入
(function injectToastCSS() {
  const s = document.createElement('style');
  s.textContent = `
    .detail-toast {
      position: fixed; bottom: 30px; left: 50%; transform: translateX(-50%) translateY(20px);
      background: var(--ink); color: #fff; padding: 12px 24px; border-radius: 999px;
      font-size: 14px; z-index: 200; pointer-events: none;
      opacity: 0; transition: all .3s ease;
      box-shadow: 0 10px 30px rgba(0,0,0,.3);
    }
    .detail-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
    #btnFav.fav-active { color: var(--red-500); border-color: var(--red-500); }
    .main-svg-wrap svg { width: 100%; height: 100%; }
    /* 线稿版 / 阴阳雕刻版底色为白，避免容器底色透出 */
    .main-pattern-img.line-mode { background: #fff; }
    .main-pattern-img.carve-mode { background: #fff; }
  `;
  document.head.appendChild(s);
})();

// ========== 启动 ==========
document.addEventListener('DOMContentLoaded', () => {
  fillMeta();
  setupViewTabs();
  renderMainView();
  renderPalette();
  renderVaseMockup();
  renderSimilar();
  bindEvents();
});
