/* =====================================================
   陶泥纹创数字平台 - 交互逻辑
   ===================================================== */

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const state = {
  filter: 'all',
  keyword: '',
  visible: 12,        // 初始显示 12 张
  step: 8,            // 每次加载 8 张
  favs: new Set(JSON.parse(localStorage.getItem('gz_favs') || '[]')),
};

// ---------- 英雄区：背景由 CSS 控制，保留函数占位 ----------
function paintHero() {
  const bg = $('#heroBg');
  if (!bg) return;
  // 背景渐变与光斑粒子均已由 styles.css 实现，此处不再覆盖
}

// ---------- 走马灯 ----------
// 按主色分组滚动：彩色 42 件全部走完 → 蓝色 40 件 → 白色 15 件（顺序由 STRIP_ORDER 预生成）
function paintStrip() {
  const track = $('#stripTrack');
  if (!track) return;
  const byId = {};
  PATTERNS.forEach(p => { byId[p.id] = p; });
  const order = (typeof STRIP_ORDER !== 'undefined' && STRIP_ORDER.length)
    ? STRIP_ORDER
    : PATTERNS.map(p => p.id);
  const list = order.map(id => byId[id]).filter(Boolean);
  // 缩略图 assets/strip/pXX.webp（240px，约 16KB）：97 张全量滚动也只占 1.5MB
  const items = list.map(p => {
    const thumb = `assets/strip/${p.id}.webp`;
    return `<div class="strip-item"><img src="${thumb}" alt="${p.name}" width="110" height="110" onerror="this.onerror=null;this.src='${p.image}'"></div>`;
  }).join('');
  // 重复一次实现无缝循环
  track.innerHTML = items + items;
  // 滚动时长随条目数线性增长，保持恒定速度（约 110px/秒；单卡 110px + 间距 14px）
  track.style.animationDuration = Math.max(40, Math.round(list.length * 1.13)) + 's';
}

// ---------- 卡片 ----------
function cardHTML(p) {
  const isFav = state.favs.has(p.id);
  const favBtn = `<button class="card-fav ${isFav ? 'active' : ''}" data-fav="${p.id}" title="收藏" aria-label="收藏">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <polygon points="12,3 15,10 22,11 17,16 18,23 12,19 6,23 7,16 2,11 9,10"/>
            </svg>
          </button>`;
  // 已收录线稿的纹样：卡片内「色彩版 / 线稿」左右并排对比展示
  const art = p.lineImage ? `
        <div class="card-art card-art-pair">
          <div class="card-pair-cell"><img src="${p.image}" alt="${p.name}" loading="lazy"><span class="card-pair-label">色彩版</span></div>
          <div class="card-pair-cell is-line"><img src="${p.lineImage}" alt="${p.name} 线稿" loading="lazy"><span class="card-pair-label">线稿</span></div>
          <span class="card-tag">${p.sub}</span>
          ${favBtn}
        </div>` : `
        <div class="card-art">
          <img class="card-img" src="${p.image}" alt="${p.name}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;">
          <span class="card-tag">${p.sub}</span>
          ${favBtn}
        </div>`;
  return `
    <a href="detail.html?id=${p.id}&v=11" style="text-decoration:none;color:inherit;">
      <article class="card" data-id="${p.id}">${art}
        <div class="card-body">
          <h3 class="card-title">${p.name}</h3>
          <div class="card-meta">
            <span>${p.ethnic}</span><span class="dot"></span>
            <span>${p.region}</span><span class="dot"></span>
            <span>${p.craft}</span>
          </div>
        </div>
      </article>
    </a>`;
}

// ---------- 搜索：分类别名 / 同义词 ----------
// 分类显示名（用于把“民族纹样”等说法映射回分类）
const CAT_NAMES = {
  ethnic:  '民族纹样',
  creative:'创意装饰纹样',
  craft:   '工艺纹样',
  theme:   '主题纹样',
  history: '历史纹样',
  region:  '地域纹样'
};
// 查询里只要包含这些词，就视为在按该分类搜
const CAT_KEYWORDS = {
  ethnic:  ['民族', '民艺', '民族风', '少数民族', '族群'],
  creative:['创意', '装饰纹样', '装饰图案', '装饰', '现代', '几何装饰'],
  craft:   ['工艺', '技法', '手艺', '非遗技艺'],
  theme:   ['主题'],
  history: ['历史', '传统', '古纹'],
  region:  ['地域', '地区', '地方']
};
// 这些“虚词”在搜索时会被剥离，再做关键词匹配
const SEARCH_STOP = ['纹样', '图案', '图样', '是什么', '哪些', '那种', '那些',
  '的', '我', '想要', '想', '找', '搜', '一下', '可以', '请问', '帮我', '一个', '推荐'];

function buildHay(p) {
  return [
    p.name, p.alias, p.sub, p.ethnic, p.region, p.craft, p.era,
    p.meaning, p.background, (p.tags || []).join(' '), CAT_NAMES[p.cat] || '',
    p.desc || ''
  ].join(' ').toLowerCase();
}

function applyFilter() {
  const kw = state.keyword.trim().toLowerCase();
  return PATTERNS.filter(p => {
    if (state.filter !== 'all' && p.cat !== state.filter) return false;
    if (!kw) return true;
    const hay = buildHay(p);
    // 1) 整句直接命中（如“蝴蝶”“蜡染”“苗族”）
    if (hay.includes(kw)) return true;
    // 2) 分类同义词：查询里含“民族/创意装饰/历史…”等，只返回对应分类
    for (const [cat, kws] of Object.entries(CAT_KEYWORDS)) {
      if (kws.some(k => kw.includes(k)) && p.cat === cat) return true;
    }
    // 3) 去掉虚词后，剩余每个片段都要出现在纹样信息里
    const core = kw.split(new RegExp('(' + SEARCH_STOP.join('|') + ')', 'g'))
                  .map(s => s.trim()).filter(Boolean);
    if (core.length && core.every(t => hay.includes(t))) return true;
    return false;
  });
}

function paintGrid() {
  const grid = $('#patternGrid');
  if (!grid) return;
  const list = applyFilter();
  const shown = list.slice(0, state.visible);
  const countEl = $('#resultCount');

  if (countEl) {
    if (!state.keyword.trim()) {
      countEl.textContent = state.filter === 'all'
        ? `共 ${list.length} 件纹样` : `「${CAT_NAMES[state.filter] || ''}」共 ${list.length} 件`;
    } else {
      countEl.textContent = `找到 ${list.length} 件相关纹样` +
        (state.filter !== 'all' ? `（${CAT_NAMES[state.filter] || ''}）` : '');
    }
    countEl.style.display = list.length ? '' : 'none';
  }

  if (shown.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:60px 0;color:#8a6a5a;">
      <p style="font-size:18px;margin:0 0 8px;">未找到相关纹样</p>
      <p style="margin:0;font-size:14px;">试试「蝴蝶」「铜鼓」「太阳」「花卉」等关键词</p>
    </div>`;
    $('#loadMoreBtn').style.display = 'none';
    return;
  }
  grid.innerHTML = shown.map(cardHTML).join('');
  $('#loadMoreBtn').style.display = list.length > shown.length ? '' : 'none';
}

// ---------- 专题 ----------
// 素材库封面：从对应大类的纹样里随机抽一张
function pickTopicCover(t) {
  let pool;
  if (t.go && t.go.cat) {
    pool = PATTERNS.filter(p => p.cat === t.go.cat);
  } else if (t.go && t.go.keyword) {
    const kw = t.go.keyword.toLowerCase();
    pool = PATTERNS.filter(p => buildHay(p).includes(kw));
  } else {
    pool = PATTERNS;
  }
  if (!pool.length) pool = PATTERNS;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return pick.image;
}

function paintTopics() {
  const grid = $('#topicGrid');
  if (!grid) return;
  grid.innerHTML = TOPICS.map((t, i) => {
    // 每个专题从对应大类的纹样库里随机抽一张做封面
    const cover = pickTopicCover(t);
    return `
    <div class="topic" data-topic="${i}" role="button" tabindex="0" title="点击查看「${t.name}」">
      <div class="topic-bg" style="background:${t.bg};">
        <img src="${cover}" alt="${t.name}" style="width:100%;height:100%;object-fit:cover;opacity:.95;">
      </div>
      <div class="topic-overlay"></div>
      <span class="topic-num">${t.count}</span>
      <div class="topic-text">
        <h3>${t.name}</h3>
        <p>${t.desc}</p>
      </div>
      <span class="topic-go">进入浏览 →</span>
    </div>`;
  }).join('');
}

// 素材库：点击专题卡片，跳到纹样库并应用对应筛选
function launchTopic(idx) {
  const t = TOPICS[idx];
  if (!t || !t.go) return;
  const chips = $$('.chip');
  // 分类按钮已移除：分类入口统一转成关键词搜索，结果可见也可一键清空
  if (t.go.cat) {
    state.filter = 'all';
    chips.forEach(c => c.classList.toggle('active', c.dataset.cat === 'all'));
    const kw = CAT_NAMES[t.go.cat] || '';
    state.keyword = kw;
    const si = $('#searchInput'); if (si) si.value = kw;
    const nsi = $('#navSearchInput'); if (nsi) nsi.value = kw;
  } else if (t.go.keyword) {
    state.filter = 'all';
    chips.forEach(c => c.classList.toggle('active', c.dataset.cat === 'all'));
    state.keyword = t.go.keyword;
    const si = $('#searchInput'); if (si) si.value = t.go.keyword;
    const nsi = $('#navSearchInput'); if (nsi) nsi.value = t.go.keyword;
  }
  state.visible = 12;
  paintGrid();
  document.getElementById('library').scrollIntoView({ behavior: 'smooth' });
}

// ---------- 关于区：装饰 ----------
function paintAbout() {
  const art = $('#aboutArt');
  if (!art) return;
  art.innerHTML = `
    <div style="position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:8px;padding:18px;">
      <div style="border-radius:10px;overflow:hidden;background:#fff7e8;"><img src="assets/patterns/p01.webp?v=7" alt="花卉纹" style="width:100%;height:100%;object-fit:cover;"></div>
      <div style="border-radius:10px;overflow:hidden;background:#1c3a6e;"><img src="assets/patterns/p05.webp?v=7" alt="蓝白纹" style="width:100%;height:100%;object-fit:cover;"></div>
      <div style="border-radius:10px;overflow:hidden;background:#1f1410;"><img src="assets/patterns/p07.webp?v=7" alt="器饰纹" style="width:100%;height:100%;object-fit:cover;"></div>
      <div style="border-radius:10px;overflow:hidden;background:#fbf6ec;"><img src="assets/patterns/p06.webp?v=7" alt="带状纹" style="width:100%;height:100%;object-fit:cover;"></div>
    </div>
    <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:130px;height:130px;border-radius:50%;background:#fff7e8;box-shadow:0 10px 30px rgba(122,20,16,.2);display:flex;align-items:center;justify-content:center;overflow:hidden;">
      <img src="assets/patterns/p15.webp?v=7" alt="牡丹" style="width:100%;height:100%;object-fit:cover;">
    </div>`;
}

// ---------- 模态框 ----------
function openModal(id) {
  const p = PATTERNS.find(x => x.id === id);
  if (!p) return;
  // 已收录线稿的纹样：弹窗里「色彩版 / 线稿」左右并排对比
  $('#modalArt').innerHTML = p.lineImage ? `
    <div class="modal-pair">
      <div class="modal-pair-cell"><img src="${p.image}" alt="${p.name}"><span class="card-pair-label">色彩版</span></div>
      <div class="modal-pair-cell is-line"><img src="${p.lineImage}" alt="${p.name} 线稿"><span class="card-pair-label">线稿</span></div>
    </div>` : `
    <img class="modal-img" src="${p.image}" alt="${p.name}" style="width:100%;height:100%;object-fit:contain;display:block;">`;
  $('#modalCat').textContent = `${p.cat === 'ethnic' ? '民族纹样' : p.cat === 'craft' ? '工艺纹样' : p.cat === 'theme' ? '主题纹样' : p.cat === 'history' ? '历史纹样' : p.cat === 'creative' ? '创意装饰纹样' : '地域纹样'} · ${p.sub}`;
  $('#modalTitle').textContent = p.name;
  $('#modalDesc').textContent = p.desc;
  $('#modalEthnic').textContent = p.ethnic;
  $('#modalRegion').textContent = p.region;
  $('#modalCraft').textContent = p.craft;
  $('#modalEra').textContent = p.era;
  $('#modalMask').classList.add('show');
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  $('#modalMask').classList.remove('show');
  document.body.style.overflow = '';
}

// ---------- 收藏 ----------
function toggleFav(id) {
  if (state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
  localStorage.setItem('gz_favs', JSON.stringify([...state.favs]));
  paintGrid();
}

// ---------- 卡片/弹窗：点击「线稿」才展示线稿，再点切回彩色 ----------
function toggleLineView(btn) {
  const p = PATTERNS.find(x => x.id === btn.dataset.toggleLine);
  if (!p || !p.lineImage) return;
  const host = btn.closest('.card-art, .modal-art');
  if (!host) return;
  const img = host.querySelector('img');
  if (!img) return;
  const showLine = !host.classList.contains('show-line');
  host.classList.toggle('show-line', showLine);
  img.src = showLine ? p.lineImage : p.image;
  img.alt = p.name + (showLine ? '·线稿版' : '');
  btn.textContent = btn.classList.contains('card-line-toggle')
    ? (showLine ? '彩色' : '线稿')
    : (showLine ? '彩色版' : '线稿版');
  btn.title = showLine ? '查看彩色版' : '查看线稿版';
}

// ---------- 事件绑定 ----------
function bind() {
  // 分类（纹样库已改为统一列表；分类按钮移除后此段自动跳过）
  const filterBar = $('#filterBar');
  if (filterBar) {
    filterBar.addEventListener('click', e => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      $$('.chip').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      state.filter = btn.dataset.cat;
      state.visible = 12;
      paintGrid();
    });
  }

  // 搜索（纹样库内搜索框）
  let t;
  $('#searchInput').addEventListener('input', e => {
    clearTimeout(t);
    t = setTimeout(() => {
      state.keyword = e.target.value;
      state.visible = 12;
      if ($('#navSearchInput')) $('#navSearchInput').value = e.target.value;
      paintGrid();
    }, 180);
  });

  // 顶部导航搜索：点击图标展开，输入同步到下方搜索栏并触发同一筛选
  const navSearch = $('#navSearch');
  const navSearchBtn = $('#navSearchBtn');
  const navSearchInput = $('#navSearchInput');
  let navScrolled = false;
  if (navSearchBtn && navSearchInput) {
    navSearchBtn.addEventListener('click', () => {
      navSearch.classList.toggle('open');
      if (navSearch.classList.contains('open')) navSearchInput.focus();
    });
    const runNavSearch = (val) => {
      // 同步到底部搜索框，保持两处输入一致
      $('#searchInput').value = val;
      state.keyword = val;
      state.visible = 12;
      // 顶部搜索默认在全部分类下检索
      if (state.filter !== 'all') {
        state.filter = 'all';
        $$('.chip').forEach(c => c.classList.toggle('active', c.dataset.cat === 'all'));
      }
      paintGrid();
      if (val.trim() && !navScrolled) {
        document.getElementById('library').scrollIntoView({ behavior: 'smooth' });
        navScrolled = true;
      }
      if (!val.trim()) navScrolled = false;
    };
    navSearchInput.addEventListener('input', e => runNavSearch(e.target.value));
    navSearchInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); navSearchInput.blur(); }
    });
  }

  // 收藏按钮（阻止链接跳转）
  $('#patternGrid').addEventListener('click', e => {
    const fav = e.target.closest('[data-fav]');
    if (fav) { e.preventDefault(); e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
    // 卡片内「线稿 / 彩色」切换（不跳转）
    const lt = e.target.closest('[data-toggle-line]');
    if (lt) { e.preventDefault(); e.stopPropagation(); toggleLineView(lt); return; }
  });

  // 加载更多
  $('#loadMoreBtn').addEventListener('click', () => {
    state.visible += state.step;
    paintGrid();
  });

  // 素材库：专题卡片点击 / 键盘进入
  const topicGrid = $('#topicGrid');
  if (topicGrid) {
    topicGrid.addEventListener('click', e => {
      const card = e.target.closest('.topic');
      if (card && card.dataset.topic) launchTopic(Number(card.dataset.topic));
    });
    topicGrid.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.topic');
      if (card && card.dataset.topic) { e.preventDefault(); launchTopic(Number(card.dataset.topic)); }
    });
  }

  // 模态
  $('#modalClose').addEventListener('click', closeModal);
  $('#modalMask').addEventListener('click', e => {
    if (e.target.id === 'modalMask') closeModal();
  });
  // 弹窗内「线稿版 / 彩色版」切换
  $('#modalArt').addEventListener('click', e => {
    const lt = e.target.closest('[data-toggle-line]');
    if (lt) { e.preventDefault(); e.stopPropagation(); toggleLineView(lt); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  // 回到顶部
  $('#toTop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // 导航高亮（滚动）
  const sections = ['craft', 'products', 'home', 'library', 'categories', 'team', 'about'].map(id => document.getElementById(id)).filter(Boolean);
  const navLinks = $$('.primary-nav a');
  const onScroll = () => {
    const y = window.scrollY + 120;
    let active = 'home';
    sections.forEach(s => { if (s.offsetTop <= y) active = s.id; });
    navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + active));
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// ---------- 登录 / 注册（对接后端 API，工具函数见 api.js） ----------
function initAuth() {
  const mask = $('#authMask');
  const openBtn = $('#openLogin');
  const closeBtn = $('#authClose');
  const tabs = $$('.auth-tab');
  const forms = $$('.auth-form');
  const loggedBox = $('#authLogged');
  const logoutBtn = $('#authLogout');
  if (!mask) return;

  const getRedirectTarget = () => {
    const raw = new URLSearchParams(location.search).get('redirect');
    if (!raw) return '';
    try {
      const url = new URL(raw, location.href);
      if (url.origin !== location.origin) return '';
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
      return url.href;
    } catch (e) { return ''; }
  };

  const open = () => {
    mask.classList.add('open');
    mask.setAttribute('aria-hidden', 'false');
    renderAuth();
  };
  const close = () => {
    mask.classList.remove('open');
    mask.setAttribute('aria-hidden', 'true');
  };

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  mask.addEventListener('click', e => { if (e.target === mask) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => x.classList.remove('active'));
    forms.forEach(f => f.classList.remove('active'));
    t.classList.add('active');
    $('#form' + (t.dataset.tab === 'login' ? 'Login' : 'Register')).classList.add('active');
  }));

  $('#formLogin').addEventListener('submit', async e => {
    e.preventDefault();
    const account = $('#loginAccount').value.trim();
    const pwd = $('#loginPwd').value;
    if (!account || !pwd) { alert('请输入账号和密码'); return; }
    try {
      const d = await gzApi('/auth/login', { method: 'POST', body: { account, password: pwd } });
      gzSetAuth(d);
      const redirect = getRedirectTarget();
      if (redirect) { location.href = redirect; return; }
      close();
      renderAuth();
      alert('登录成功，欢迎 ' + d.user.name);
    } catch (err) { alert('登录失败：' + err.message); }
  });

  $('#formRegister').addEventListener('submit', async e => {
    e.preventDefault();
    const account = $('#regAccount').value.trim();
    const name = $('#regName').value.trim();
    const pwd = $('#regPwd').value;
    const pwd2 = $('#regPwd2').value;
    if (account.length < 3) { alert('账号至少 3 个字符'); return; }
    if (pwd.length < 6) { alert('密码至少 6 位'); return; }
    if (pwd !== pwd2) { alert('两次输入的密码不一致'); return; }
    try {
      const d = await gzApi('/auth/register', { method: 'POST', body: { account, password: pwd, name: name || undefined } });
      gzSetAuth(d);
      const redirect = getRedirectTarget();
      if (redirect) { location.href = redirect; return; }
      close();
      renderAuth();
      alert('注册成功，已自动登录');
    } catch (err) { alert('注册失败：' + err.message); }
  });

  logoutBtn.addEventListener('click', () => { gzClearAuth(); renderAuth(); });

  function renderAuth() {
    const a = gzGetAuth();
    if (a && a.user) {
      openBtn.textContent = a.user.name || a.user.account;
      openBtn.classList.add('logged');
      forms.forEach(f => f.classList.remove('active'));
      tabs.forEach(x => x.classList.remove('active'));
      loggedBox.style.display = 'block';
      $('#authName').textContent = a.user.name || a.user.account;
      $('#authAvatar').textContent = ((a.user.name || a.user.account)[0] || '用').toUpperCase();
    } else {
      openBtn.textContent = '登录 / 注册';
      openBtn.classList.remove('logged');
      loggedBox.style.display = 'none';
      // 先清空两个标签页/表单的 active，否则停在「注册」时再次打开会同时显示两个表单
      tabs.forEach(x => x.classList.remove('active'));
      forms.forEach(f => f.classList.remove('active'));
      tabs[0].classList.add('active');
      forms[0].classList.add('active');
    }
  }

  renderAuth();

  const redirectTarget = getRedirectTarget();
  if (redirectTarget) {
    const auth = gzGetAuth();
    if (auth && auth.token) {
      gzApi('/auth/me').then(d => {
        if (!d || !d.user) { gzClearAuth(); open(); }
      }).catch(() => {});
    } else {
      open();
    }
  }
}

// ---------- 定制服务 / 合作咨询 ----------
function bindServices() {
  const openMask = (id) => { $(id).classList.add('open'); document.body.style.overflow = 'hidden'; };
  const closeMask = (id) => { $(id).classList.remove('open'); document.body.style.overflow = ''; };

  // 定制服务：打开时重置表单
  $$('.js-custom').forEach(b => b.addEventListener('click', () => {
    $('#customForm').style.display = 'block';
    $('#customDone').style.display = 'none';
    $('#customForm').reset();
    openMask('#customMask');
  }));
  $('#customClose').addEventListener('click', () => closeMask('#customMask'));
  $('#customBack').addEventListener('click', () => closeMask('#customMask'));
  $('#customMask').addEventListener('click', e => { if (e.target.id === 'customMask') closeMask('#customMask'); });
  $('#customForm').addEventListener('submit', async e => {
    e.preventDefault();
    const payload = {
      name: $('#custName').value.trim(),
      contact: $('#custContact').value.trim(),
      usage: $('#custUse').value,
      style: $('#custStyle').value.trim(),
      requirement: $('#custReq').value.trim()
    };
    if (!payload.name || !payload.contact) { alert('请填写称呼和联系方式'); return; }
    try {
      await gzApi('/custom', { method: 'POST', body: payload });
      $('#customForm').style.display = 'none';
      $('#customDone').style.display = 'block';
    } catch (err) { alert('提交失败：' + err.message); }
  });

  // 合作咨询：打开时回到选择页
  const toChoice = () => {
    $('#consultChoice').style.display = 'block';
    $('#consultChat').style.display = 'none';
    $('#consultPhone').style.display = 'none';
  };
  $$('.js-consult').forEach(b => b.addEventListener('click', () => {
    toChoice();
    openMask('#consultMask');
  }));
  $('#consultClose').addEventListener('click', () => closeMask('#consultMask'));
  $('#consultMask').addEventListener('click', e => { if (e.target.id === 'consultMask') closeMask('#consultMask'); });

  // 在线咨询（聊天）
  $('#goOnline').addEventListener('click', () => {
    $('#consultChoice').style.display = 'none';
    $('#consultChat').style.display = 'block';
    const box = $('#chatBox'); box.scrollTop = box.scrollHeight;
    $('#chatInput').focus();
  });
  // 电话咨询
  $('#goPhone').addEventListener('click', () => {
    $('#consultChoice').style.display = 'none';
    $('#consultPhone').style.display = 'block';
  });
  $('#chatBack').addEventListener('click', toChoice);
  $('#phoneBack').addEventListener('click', toChoice);

  // 聊天发送（演示：关键词自动回复）
  const chatBox = $('#chatBox');
  const staffSay = (text) => {
    const d = document.createElement('div');
    d.className = 'chat-msg staff';
    d.textContent = text;
    chatBox.appendChild(d);
    chatBox.scrollTop = chatBox.scrollHeight;
  };
  const sendChat = () => {
    const inp = $('#chatInput');
    const v = inp.value.trim();
    if (!v) return;
    const me = document.createElement('div');
    me.className = 'chat-msg me';
    me.textContent = v;
    chatBox.appendChild(me);
    inp.value = '';
    chatBox.scrollTop = chatBox.scrollHeight;
    const a = gzGetAuth();
    gzApi('/consult', { method: 'POST', body: { name: a && a.user ? a.user.name : '访客', contact: '', message: v } }).catch(() => {});
    setTimeout(() => staffSay(autoReply(v)), 600);
  };
  $('#chatSend').addEventListener('click', sendChat);
  $('#chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendChat(); });

  // 电话：复制 / 拨打
  const PHONE = '15085706529';
  $('#phoneDial').addEventListener('click', () => { window.location.href = 'tel:' + PHONE; });
  $('#phoneCopy').addEventListener('click', () => {
    const btn = $('#phoneCopy');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(PHONE).then(
        () => { btn.textContent = '已复制 ✓'; },
        () => { btn.textContent = '复制失败'; }
      );
    } else {
      const ta = document.createElement('textarea'); ta.value = PHONE; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); btn.textContent = '已复制 ✓'; } catch { btn.textContent = '复制失败'; }
      document.body.removeChild(ta);
    }
    setTimeout(() => { btn.textContent = '复制号码'; }, 1500);
  });

  // Esc 关闭服务类弹窗
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      ['#customMask', '#consultMask'].forEach(id => { if ($(id).classList.contains('open')) closeMask(id); });
    }
  });
}
function autoReply(msg) {
  const m = msg.toLowerCase();
  if (/(定制|设计|纹样|图案|画)/.test(m)) return '关于定制设计，您可以点击顶部「定制服务」留下需求，设计师会为您专属打造～ 也欢迎在这里先描述您的想法。';
  if (/(价格|多少钱|收费|费用|报价)/.test(m)) return '价格根据纹样复杂度、用途与授权范围而定，方便的话留个联系方式，我们给您详细报价。';
  if (/(授权|商用|版权|可商用)/.test(m)) return '我们支持个人与商业授权，纹样均可下载、编辑、商用，具体授权条款可在定制时确认。';
  if (/(合作|商务|品牌|加盟)/.test(m)) return '欢迎合作！我们的商务同事会尽快与您对接，您也可以拨打 150 8570 6529 直接沟通。';
  if (/(联系|电话|拨打|号码)/.test(m)) return '您可以直接拨打 150 8570 6529，工作时间 9:00–18:00（周一至周六）。';
  return '收到～ 您的需求我们已记录，稍后由专人跟进。您也可以直接拨打 150 8570 6529 与我们电话沟通。';
}

// ---------- 启动 ----------
document.addEventListener('DOMContentLoaded', () => {
  paintHero();
  paintStrip();
  paintGrid();
  paintTopics();
  paintAbout();
  bind();
  initAuth();
  bindServices();
});

/* ================= 练泥工艺 · 流程图交互 ================= */
(function () {
  if (typeof CRAFT_STEPS === 'undefined') return;
  const flow = document.getElementById('craftFlow');
  if (!flow) return;

  const video = document.getElementById('craftVideo');
  const badge = document.getElementById('craftBadge');
  const nameEl = document.getElementById('craftName');
  const descEl = document.getElementById('craftDesc');
  const prevBtn = document.getElementById('craftPrev');
  const nextBtn = document.getElementById('craftNext');

  // 生成流程节点
  flow.innerHTML = CRAFT_STEPS.map((s, i) => (
    '<li class="craft-step" data-i="' + i + '" role="button" tabindex="0" aria-label="第' + (i + 1) + '步 ' + s.name + '">' +
      '<span class="craft-step-name">' + s.name + '</span>' +
      '<span class="craft-step-brief">' + s.desc + '</span>' +
    '</li>'
  )).join('');

  const nodes = Array.from(flow.querySelectorAll('.craft-step'));
  let current = -1;

  function show(i, autoplay) {
    i = (i + CRAFT_STEPS.length) % CRAFT_STEPS.length;
    if (i === current) return;
    current = i;
    const s = CRAFT_STEPS[i];
    nodes.forEach((n, k) => n.classList.toggle('active', k === i));
    video.poster = s.poster;
    video.src = s.video;
    badge.textContent = '第 ' + (i + 1) + ' 步 · 共 ' + CRAFT_STEPS.length + ' 步';
    nameEl.textContent = s.name;
    descEl.textContent = s.desc;
    if (autoplay) {
      video.play().catch(function () {});
    } else {
      video.load();
    }
  }

  nodes.forEach((n) => {
    const go = () => show(parseInt(n.dataset.i, 10), true);
    n.addEventListener('click', go);
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  prevBtn.addEventListener('click', () => show(current - 1, true));
  nextBtn.addEventListener('click', () => show(current + 1, true));

  show(0, false);
})();

/* ================= 产品介绍 · 分类切换（含牙舟陶子分类） ================= */
(function () {
  const tabs = document.getElementById('catTabs');
  const grid = document.getElementById('productGrid');
  const subBar = document.getElementById('subTabs');
  if (!tabs || !grid) return;
  const btns = Array.from(tabs.querySelectorAll('.cat-tab'));
  const cards = Array.from(grid.querySelectorAll('.product-card'));
  const SUBS = [['all', '全部'], ['饰品', '饰品'], ['茶具', '茶具'], ['摆件', '摆件'], ['水杯', '水杯']];
  let currentCat = 'yazhou';
  let currentSub = 'all';

  function countSub(sub) {
    return cards.filter(function (c) {
      return c.dataset.cat === 'yazhou' && (sub === 'all' || c.dataset.sub === sub);
    }).length;
  }

  function buildSubBar() {
    if (!subBar) return;
    subBar.innerHTML = SUBS.map(function (s) {
      return '<button type="button" class="sub-tab" data-sub="' + s[0] + '" role="tab" aria-selected="false">'
        + '<b>' + s[1] + '</b><span>' + countSub(s[0]) + ' 件</span></button>';
    }).join('');
    Array.from(subBar.querySelectorAll('.sub-tab')).forEach(function (b) {
      b.addEventListener('click', function () { currentSub = b.dataset.sub; apply(); });
    });
  }

  function apply() {
    btns.forEach(function (b) {
      const on = b.dataset.cat === currentCat;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (subBar) {
      subBar.hidden = currentCat !== 'yazhou';
      if (!subBar.hidden) {
        Array.from(subBar.querySelectorAll('.sub-tab')).forEach(function (b) {
          const on = b.dataset.sub === currentSub;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
      }
    }
    cards.forEach(function (c) {
      const okCat = c.dataset.cat === currentCat;
      const okSub = currentCat !== 'yazhou' || currentSub === 'all' || c.dataset.sub === currentSub;
      c.style.display = okCat && okSub ? '' : 'none';
    });
    const showcase = document.getElementById('jewelryShowcase');
    if (showcase) {
      showcase.classList.toggle('is-visible', currentCat === 'yazhou' && currentSub === showcase.dataset.showsub);
    }
  }

  function pick(cat, sub) { currentCat = cat; currentSub = sub || 'all'; apply(); }

  btns.forEach(function (b) {
    b.addEventListener('click', function () { pick(b.dataset.cat); });
  });
  buildSubBar();
  apply();

  // 支持 #products-yazhou / #products-tutao / #products-chaju / #products-baijian / #products-shuibei / #products-shipin
  const mh = location.hash.match(/^#products-(yazhou|tutao|taotao|chaju|baijian|shuibei|shipin)$/);
  if (mh) {
    const subMap = { chaju: '茶具', baijian: '摆件', shuibei: '水杯', shipin: '饰品' };
    if (mh[1] === 'taotao') pick('taotao');
    else pick('yazhou', subMap[mh[1]]);
    document.getElementById('products').scrollIntoView({ behavior: 'smooth' });
  }
})();

/* ============ 纹样使用教程 · 横向一排 5 张卡片 ============ */
(function () {
  const GUIDE_STEPS = [
    { name: '第一步：选定纹样', img: 'assets/tutorial/flow1.webp',
      desc: '在纹样库按民族、地域、工艺筛选，挑定要用的纹样，确认配色与构图。' },
    { name: '第二步：纹样线稿版', img: 'assets/tutorial/flow2.webp',
      desc: '点开详情看「线稿版」，理清单线轮廓的主次与疏密，作为转印与雕刻的依据。' },
    { name: '第三步：阴阳雕刻版', img: 'assets/tutorial/flow3.webp',
      desc: '对照图纸分阴阳雕刻：红色区域阴刻，白色区域阳刻，下刀前先定好深浅与层次。' },
    { name: '第四步：阴刻与阳刻标注', img: 'assets/tutorial/flow4.webp?v=2',
      desc: '对照实物的凹凸关系逐处核对：蓝色虚线为阴刻，红色实线为阳刻，腰带几何纹、连续珠圈、太阳纹、菱形几何纹一一落到具体位置。' },
    { name: '第五步：烧制成品展示', img: 'assets/tutorial/flow5.webp',
      desc: '修坯阴干后入窑烧制，釉色沉稳，纹样线条流畅、凹凸分明，成品如上图。' },
  ];

  const row = document.getElementById('guideRow');
  if (row) {
    row.innerHTML = GUIDE_STEPS.map(function (s) {
      return '<figure class="guide-card">'
        + '<div class="guide-card-media">'
        + '<img src="' + s.img + '" alt="' + s.name + '" loading="lazy" title="点击放大" />'
        + '</div>'
        + '<figcaption class="guide-card-body">'
        + '<h4>' + s.name + '</h4>'
        + '<p>' + s.desc + '</p>'
        + '</figcaption>'
        + '</figure>';
    }).join('');

    /* 点击教程图放大查看（尤其是竖长图，缩略状态下细节偏小） */
    var gLb = document.createElement('div');
    gLb.className = 'tl-lightbox';
    gLb.innerHTML = '<button type="button" class="tl-lb-close" aria-label="关闭">×</button><img alt="" />';
    document.body.appendChild(gLb);
    gLb.addEventListener('click', function () { gLb.classList.remove('open'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') gLb.classList.remove('open');
    });
    row.addEventListener('click', function (e) {
      var img = e.target.closest('.guide-card img');
      if (!img) return;
      var big = gLb.querySelector('img');
      big.src = img.src;
      big.alt = img.alt;
      gLb.classList.add('open');
    });
  }
})();

/* ============ 团队动态：时间轴（展开全文 + 图片灯箱） ============ */
(function () {
  var tl = document.getElementById('teamTimeline');
  if (!tl) return;

  /* 1) 正文折叠：超过 5 行才折叠并显示「展开全文」 */
  Array.prototype.forEach.call(tl.querySelectorAll('.tl-body'), function (body) {
    var btn = body.parentNode.querySelector('.tl-more');
    var lh = parseFloat(getComputedStyle(body).lineHeight) || 28;
    var maxH = lh * 5;
    var natural = body.scrollHeight;
    var over = natural > maxH + 6;

    function setOpen(open) {
      body.classList.toggle('clamped', !open);
      btn.textContent = open ? '收起全文' : '展开全文';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    if (over) {
      setOpen(false);
    } else {
      body.classList.remove('clamped');
      btn.style.display = 'none';
    }
    btn.addEventListener('click', function () {
      setOpen(body.classList.contains('clamped'));
    });
  });

  /* 2) 图片灯箱 */
  var lb = document.createElement('div');
  lb.className = 'tl-lightbox';
  lb.innerHTML = '<img alt="团队动态图片预览" /><button class="tl-lb-close" aria-label="关闭">×</button>';
  document.body.appendChild(lb);
  var lbImg = lb.querySelector('img');

  function closeLb() { lb.classList.remove('open'); lbImg.src = ''; }

  tl.addEventListener('click', function (e) {
    var img = e.target.closest ? e.target.closest('.tl-figure img') : null;
    if (img) {
      lbImg.src = img.src;
      lb.classList.add('open');
    }
  });
  lb.addEventListener('click', closeLb);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeLb();
  });
})();
