/* 首页 · 商家入驻入口 + 商家新品区
   - 导航栏「申请开店 / 入驻审核中 / 重新申请 / 商家后台」随登录态与审核状态联动
   - 申请开店弹窗（Logo 支持填地址或选本地图片走 /api/upload）
   - 首页商家新品区：只展示 status='active' 的商家商品，没有商品时整块隐藏
   依赖 api.js（gzApi / gzUpload / gzToast / gzMoney）。 */
(function () {
  var navEl = document.getElementById('navMerchant');
  var mask = document.getElementById('applyMask');
  if (!navEl && !mask) return;

  var state = { role: 'guest', merchant: null };
  // 未登录时点了「申请开店」：登录/注册成功后自动继续拉起申请弹窗
  var pendingApply = false;
  var STATUS_TEXT = { pending: '入驻审核中', approved: '商家后台', rejected: '重新申请' };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg) { if (window.gzToast) gzToast(msg); }

  /* ---------------- 导航入口 ---------------- */
  function paintNav() {
    if (!navEl) return;
    navEl.hidden = false;
    navEl.className = 'ghost-btn nav-merchant';
    navEl.removeAttribute('title');
    navEl.textContent = '';

    if (state.role === 'guest') {
      navEl.textContent = '申请开店';
      navEl.title = '登录后即可申请开店';
      return;
    }
    var m = state.merchant;
    if (state.role === 'merchant' && (!m || m.status === 'approved')) {
      navEl.textContent = '商家后台';
      navEl.classList.add('is-merchant');
      navEl.title = (m && m.shop_name ? m.shop_name : '我的店铺') + ' · 商品管理';
      return;
    }
    var status = m ? m.status : '';
    if (status === 'pending') {
      navEl.textContent = '入驻审核中';
      navEl.classList.add('is-pending');
      navEl.title = '申请已提交，请等待管理员审核';
    } else if (status === 'rejected') {
      navEl.textContent = '重新申请';
      navEl.title = (m && m.reject_reason) ? ('驳回原因：' + m.reject_reason) : '修改资料后可重新提交';
    } else {
      navEl.textContent = '申请开店';
      navEl.title = '提交店铺资料，审核通过后即可上架商品';
    }
  }

  navEl && navEl.addEventListener('click', function () {
    if (state.role === 'guest') {
      // 未登录：直接拉起登录弹窗，登录/注册成功后自动继续申请开店
      pendingApply = true;
      var loginBtn = document.getElementById('openLogin');
      if (loginBtn) { loginBtn.click(); return; }
      location.href = 'index.html';
      return;
    }
    var m = state.merchant;
    if (state.role === 'merchant' && (!m || m.status === 'approved')) {
      location.href = 'shop.html#merchant';
      return;
    }
    if (m && m.status === 'pending') {
      toast('入驻申请审核中，请耐心等待管理员审核');
      return;
    }
    openApply(m && m.status === 'rejected' ? m : null);
  });

  /* ---------------- 申请开店弹窗 ---------------- */
  var form = document.getElementById('applyForm');
  var rejectEl = document.getElementById('applyReject');
  var logoInput = document.getElementById('applyLogo');
  var logoPreview = document.getElementById('applyLogoPreview');
  var logoFile = document.getElementById('applyLogoFile');
  var logoPick = document.getElementById('applyLogoPick');
  var logoHint = document.getElementById('applyLogoHint');
  var submitBtn = document.getElementById('applySubmit');

  function openApply(m) {
    if (!mask) return;
    form.reset();
    rejectEl.style.display = 'none';
    setPreview('');
    logoHint.textContent = '上传后自动填入地址';
    document.getElementById('applyTitle').textContent = m ? '重新申请开店' : '申请开店';
    document.getElementById('applySub').textContent = m
      ? '修改资料后重新提交，管理员会再次审核'
      : '提交后由平台管理员审核，通过即可上架商品';
    if (m) {
      document.getElementById('applyShopName').value = m.shop_name || '';
      logoInput.value = m.logo || '';
      document.getElementById('applyPhone').value = m.phone || '';
      document.getElementById('applyIntro').value = m.intro || '';
      setPreview(m.logo || '');
      if (m.reject_reason) {
        rejectEl.textContent = '上次驳回原因：' + m.reject_reason;
        rejectEl.style.display = 'block';
      }
    }
    mask.classList.add('open');
    mask.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(function () { document.getElementById('applyShopName').focus(); }, 60);
  }

  function closeApply() {
    if (!mask) return;
    mask.classList.remove('open');
    mask.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function setPreview(url) {
    url = (url || '').trim();
    logoPreview.textContent = '';
    if (!url) { logoPreview.textContent = '暂无'; return; }
    var img = new Image();
    img.alt = '店铺 Logo 预览';
    img.onerror = function () {
      logoPreview.textContent = '';
      logoPreview.textContent = '无效图片';
    };
    img.src = url;
    logoPreview.appendChild(img);
  }

  if (mask) {
    document.getElementById('applyClose').addEventListener('click', closeApply);
    mask.addEventListener('click', function (e) { if (e.target === mask) closeApply(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mask.classList.contains('open')) closeApply(); });

    logoInput.addEventListener('input', function () { setPreview(logoInput.value); });

    logoPick.addEventListener('click', function () { logoFile.click(); });
    logoFile.addEventListener('change', async function () {
      var f = logoFile.files && logoFile.files[0];
      if (!f) return;
      logoPick.disabled = true;
      logoHint.textContent = '上传中...';
      try {
        var d = await gzUpload(f);
        logoInput.value = d.url;
        setPreview(d.url);
        logoHint.textContent = '已上传，可点预览图确认';
      } catch (err) {
        logoHint.textContent = '上传失败：' + err.message;
      } finally {
        logoPick.disabled = false;
        logoFile.value = '';
      }
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var payload = {
        shop_name: document.getElementById('applyShopName').value.trim(),
        logo: logoInput.value.trim(),
        phone: document.getElementById('applyPhone').value.trim(),
        intro: document.getElementById('applyIntro').value.trim()
      };
      if (payload.shop_name.length < 2) { logoHint.textContent = ''; toast('店铺名至少 2 个字符'); return; }
      if (payload.shop_name.length > 40) { toast('店铺名不能超过 40 个字符'); return; }
      submitBtn.disabled = true;
      var label = submitBtn.textContent;
      submitBtn.textContent = '提交中...';
      try {
        await gzApi('/merchant/apply', { method: 'POST', body: payload });
        closeApply();
        toast('申请已提交，等待管理员审核');
        await refresh();
      } catch (err) {
        toast('提交失败：' + err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = label;
      }
    });
  }

  /* ---------------- 状态刷新 ---------------- */
  async function refresh() {
    var auth = window.gzGetAuth ? gzGetAuth() : null;
    if (!auth || !auth.token) {
      state.role = 'guest';
      state.merchant = null;
      paintNav();
      return;
    }
    try {
      var d = await gzApi('/merchant/me');
      state.role = (d && d.role) || 'buyer';
      state.merchant = (d && d.merchant) || null;
    } catch (err) {
      if (String(err.message || '').indexOf('登录') !== -1) {
        if (window.gzClearAuth) gzClearAuth();
        state.role = 'guest';
        state.merchant = null;
      }
    }
    paintNav();
  }

  /* ---------------- 购物车：导航角标 + 卡片加购 ---------------- */
  async function loadCartBadge() {
    var nav = document.getElementById('navCart');
    var count = document.getElementById('navCartCount');
    if (!nav) return;
    var auth = window.gzGetAuth ? gzGetAuth() : null;
    if (!auth || !auth.token) {
      nav.hidden = true;
      if (count) count.hidden = true;
      return;
    }
    nav.hidden = false;
    try {
      var d = await gzApi('/cart');
      var n = (d && d.count) || 0;
      if (count) {
        count.hidden = n === 0;
        count.textContent = n > 99 ? '99+' : String(n);
      }
    } catch (err) { /* 后端未启动等情况忽略 */ }
  }

  async function addToCart(pid, btn) {
    var auth = window.gzGetAuth ? gzGetAuth() : null;
    if (!auth || !auth.token) {
      toast('请先登录后再加入购物车');
      var loginBtn = document.getElementById('openLogin');
      if (loginBtn) { loginBtn.click(); }
      return;
    }
    if (btn && btn.disabled) return;
    if (btn) { btn.disabled = true; btn.textContent = '加入中...'; }
    try {
      var d = await gzApi('/cart', { method: 'POST', body: { product_id: Number(pid), quantity: 1 } });
      toast((d && d.message) || '已加入购物车');
      await loadCartBadge();
    } catch (err) {
      if (String(err.message || '').indexOf('登录') !== -1) {
        if (window.gzClearAuth) gzClearAuth();
        var b = document.getElementById('openLogin');
        if (b) b.click();
        return;
      }
      toast('加入购物车失败：' + err.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '加入购物车'; }
    }
  }

  // 静态商品卡片不重写 HTML，按 href 里的 id 注入「加入购物车」按钮
  function injectAddButtons() {
    var grid = document.getElementById('productGrid');
    if (!grid) return;
    Array.prototype.forEach.call(grid.querySelectorAll('.product-card[href*="product.html?id="]'), function (card) {
      if (card.querySelector('.card-add')) return;
      var m = (card.getAttribute('href') || '').match(/id=(\d+)/);
      var body = card.querySelector('.product-body');
      if (!m || !body) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card-add';
      btn.setAttribute('data-add-cart', m[1]);
      btn.textContent = '加入购物车';
      body.appendChild(btn);
    });
  }

  function bindCartButtons() {
    var handler = function (e) {
      var btn = e.target.closest ? e.target.closest('[data-add-cart]') : null;
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      addToCart(btn.getAttribute('data-add-cart'), btn);
    };
    ['productGrid', 'merchantNewGrid'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('click', handler);
    });
  }

  /* ---------------- 首页 · 商家新品 ---------------- */
  function cardHtml(p) {
    var imgs = (p.images && p.images.length) ? p.images : (p.image ? [p.image] : []);
    var img = imgs[0] || 'assets/logo.png';
    var price = p.price_text || (window.gzMoney ? gzMoney(p.price) : '0');
    var stock = Number(p.stock) || 0;
    return '<a class="product-card mn-card" href="product.html?id=' + encodeURIComponent(p.id) + '">'
      + '<div class="product-img"><img src="' + esc(img) + '" alt="' + esc(p.name) + '" loading="lazy" /></div>'
      + '<div class="product-body">'
      + '<div class="product-head"><h3>' + esc(p.name) + '</h3>'
      + '<span class="product-price">¥' + esc(price) + '<i>' + esc(p.unit || '/件') + '</i></span></div>'
      + '<p class="product-desc">' + esc((p.description || '来自入驻商家的手作陶艺').slice(0, 58)) + '</p>'
      + '<div class="mn-foot"><span class="mn-shop-tag" title="' + esc(p.shop_name || '商家') + '">'
      + esc(p.shop_name || '入驻商家') + '</span>'
      + '<span class="mn-stock">' + (stock > 0 ? ('库存 ' + stock) : '暂时售罄') + '</span></div>'
      + '<button type="button" class="card-add" data-add-cart="' + esc(p.id) + '">加入购物车</button>'
      + '</div></a>';
  }

  async function loadNewProducts() {
    var section = document.getElementById('merchantNew');
    var grid = document.getElementById('merchantNewGrid');
    if (!section || !grid) return;
    try {
      var d = await gzApi('/products?merchant_only=1&limit=8');
      var items = (d && d.items) || [];
      if (!items.length) { section.hidden = true; grid.innerHTML = ''; return; }
      grid.innerHTML = items.map(cardHtml).join('');
      section.hidden = false;
    } catch (err) {
      // 后端未启动时静默隐藏，不影响首页其它内容
      section.hidden = true;
    }
  }

  /* ---------------- 启动 ---------------- */
  document.addEventListener('DOMContentLoaded', function () {
    refresh();
    loadCartBadge();
    loadNewProducts().then(function () { /* 商家新品卡片自带加购按钮 */ });
    injectAddButtons();
    bindCartButtons();
    // 退出登录后同步入口状态与购物车角标
    var logout = document.getElementById('authLogout');
    if (logout) logout.addEventListener('click', function () {
      setTimeout(function () { refresh(); loadCartBadge(); }, 0);
    });
    // 其它标签页登录/登出时同步
    window.addEventListener('storage', function () { refresh(); loadCartBadge(); });
    // 当前页面登录/注册/退出后立即刷新（api.js 的 gzSetAuth / gzClearAuth 会广播）
    window.addEventListener('gz:auth', function () {
      refresh().then(function () {
        if (!pendingApply) return;
        pendingApply = false;
        if (state.role === 'guest') return;
        navEl.click();
      });
      loadCartBadge();
    });
  });
})();
