/* 商家后台 / 购物车 / 下单 · shop.html 单页应用（hash 路由）
   #cart            购物车（勾选、改数量、删除）
   #checkout        结算（收货人 / 电话 / 地址，后端按数据库价格算钱）
   #pay/{id}        模拟收银台（仿支付宝，一个「确认支付」按钮）
   #success/{id}    支付成功页
   #orders          我的订单（待支付 / 已支付 / 已发货 / 已完成）
   #merchant        商家后台 · 商品管理
   #merchant-orders 商家后台 · 订单发货
   依赖 api.js（gzApi / gzUpload / gzToast / gzMoney）。 */
(function () {
  var view = document.getElementById('shopView');
  var mask = document.getElementById('prodMask');

  var state = {
    role: 'buyer',
    merchant: null,
    products: [],
    cart: [],
    orders: [],
    morders: [],
    mcounts: {},
    msuggestions: [],
    sugCounts: {},
    editing: null
  };

  /* ================= 通用工具 ================= */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toast(msg) { if (window.gzToast) gzToast(msg); }
  function money(cents) { return window.gzMoney ? gzMoney(cents) : String((Number(cents) || 0) / 100); }
  function goLogin() {
    location.replace('index.html?redirect=' + encodeURIComponent('shop.html' + (location.hash || '#cart')));
  }
  function isLoginError(err) { return String((err && err.message) || '').indexOf('登录') !== -1; }
  function isApprovedMerchant() {
    return state.role === 'merchant' && state.merchant && state.merchant.status === 'approved';
  }
  function shopNameOf(merchant) {
    return (merchant && merchant.shop_name) ? merchant.shop_name : '自营';
  }
  function shortTime(raw) {
    if (!raw) return '';
    var text = String(raw);
    var d = new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(text) ? text : text.replace(' ', 'T') + 'Z');
    if (isNaN(d.getTime())) return text;
    return d.toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).replace(/\//g, '-');
  }
  function statusClass(st) {
    return { '待支付': 's-wait', '已支付': 's-paid', '已发货': 's-ship',
             '已完成': 's-done', '已退款': 's-refund' }[st] || 's-wait';
  }

  /* ================= 顶部区域 ================= */
  function paintUser() {
    var auth = window.gzGetAuth ? gzGetAuth() : null;
    var name = auth && auth.user ? (auth.user.name || auth.user.account) : '用户';
    var el = document.getElementById('shopUser');
    el.textContent = name;
    el.title = '已登录：' + name;
  }

  function paintShopCard() {
    var m = state.merchant || {};
    var logo = document.getElementById('shopLogo');
    var title = document.getElementById('shopName');
    var meta = document.getElementById('shopMeta');

    if (isApprovedMerchant()) {
      logo.textContent = '';
      if (m.logo) {
        var img = new Image();
        img.alt = m.shop_name || '店铺 Logo';
        img.onerror = function () { logo.textContent = (m.shop_name || '店').charAt(0); };
        img.src = m.logo;
        logo.appendChild(img);
      } else {
        logo.textContent = (m.shop_name || '店').charAt(0);
      }
      title.textContent = m.shop_name || '商家后台';
      var parts = ['商家后台'];
      if (m.phone) parts.push('电话 ' + m.phone);
      parts.push('商品 ' + state.products.length + ' 件');
      meta.textContent = parts.join(' · ');
      document.title = (m.shop_name || '商家') + ' · 商家后台 | 陶泥纹创数字平台';
    } else {
      logo.textContent = '购';
      title.textContent = '我的商城';
      meta.textContent = '购物车 · 我的订单 · 模拟支付';
      document.title = '我的商城 | 陶泥纹创数字平台';
    }
  }

  function paintBadge() {
    var badge = document.getElementById('cartBadge');
    var total = state.cart.reduce(function (n, i) { return n + (Number(i.quantity) || 0); }, 0);
    badge.textContent = total > 99 ? '99+' : String(total);
    badge.hidden = total === 0;
  }

  function paintTabs(routeName) {
    var merchantTab = document.getElementById('merchantTab');
    merchantTab.hidden = !isApprovedMerchant();
    var active = { cart: 'cart', checkout: 'cart', pay: 'orders', success: 'orders',
                   orders: 'orders', merchant: 'merchant', 'merchant-orders': 'merchant',
                   'merchant-suggestions': 'merchant' }[routeName] || '';
    Array.prototype.forEach.call(document.querySelectorAll('.shop-tab'), function (tab) {
      tab.classList.toggle('active', tab.dataset.route === active);
    });
    var navShop = document.getElementById('navShopLink');
    if (navShop) {
      navShop.textContent = active === 'merchant' ? '商家后台' : '我的商城';
      navShop.classList.toggle('active', true);
    }
  }

  document.getElementById('shopLogout').addEventListener('click', function () {
    if (window.gzClearAuth) gzClearAuth();
    location.href = 'index.html';
  });

  /* ================= 空态 / 提示块 ================= */
  function noticeBox(icon, title, text, actions) {
    return '<div class="shop-notice">'
      + '<div class="shop-notice-icon">' + esc(icon) + '</div>'
      + '<h2>' + esc(title) + '</h2>'
      + '<p>' + text + '</p>'
      + '<div class="shop-notice-actions">' + (actions || '') + '</div>'
      + '</div>';
  }

  function renderNotMerchant() {
    var m = state.merchant;
    if (!m) {
      view.innerHTML = noticeBox('店', '你还没有开店',
        '在首页点「申请开店」，填写店铺名、Logo、电话和简介，<br/>管理员审核通过后即可在这里上架商品。',
        '<a class="solid-btn" href="index.html">回首页申请开店</a>'
        + '<a class="ghost-btn" href="shop.html#cart">去购物车</a>');
    } else if (m.status === 'pending') {
      view.innerHTML = noticeBox('审', '入驻申请审核中',
        '店铺「' + esc(m.shop_name) + '」已提交，等待平台管理员审核。<br/>审核通过后刷新页面即可进入商家后台。',
        '<a class="solid-btn" href="shop.html#cart">去购物车</a>'
        + '<button class="ghost-btn" type="button" onclick="location.reload()">刷新状态</button>');
    } else {
      view.innerHTML = noticeBox('!', '入驻申请未通过',
        '店铺「' + esc(m.shop_name) + '」的申请被驳回'
        + (m.reject_reason ? '，原因：' + esc(m.reject_reason) : '') + '。<br/>回首页修改资料后可重新提交。',
        '<a class="solid-btn" href="index.html">回首页重新申请</a>'
        + '<button class="ghost-btn" type="button" onclick="location.reload()">刷新状态</button>');
    }
  }

  /* ================= 购物车 ================= */
  async function loadCart() {
    var d = await gzApi('/cart');
    state.cart = (d && d.items) || [];
    paintBadge();
  }

  function cartRowHtml(item) {
    var img = (item.images && item.images[0]) || item.image || 'assets/logo.png';
    var warn = '';
    if (item.status !== 'active') warn = '<span class="cart-warn">已下架</span>';
    else if ((item.stock || 0) <= 0) warn = '<span class="cart-warn">已售罄</span>';
    else if (item.stock_short) warn = '<span class="cart-warn">库存仅剩 ' + item.stock + ' 件</span>';
    return '<div class="cart-row' + (item.available ? '' : ' is-dead') + '" data-id="' + item.id + '">'
      + '<label class="cart-check"><input type="checkbox" data-act="cart-toggle" data-id="' + item.id + '"'
      +   (item.selected ? ' checked' : '') + (item.available ? '' : ' disabled') + ' /></label>'
      + '<div class="cart-thumb"><img src="' + esc(img) + '" alt="' + esc(item.name) + '" /></div>'
      + '<div class="cart-main">'
      +   '<a class="cart-name" href="product.html?id=' + esc(item.product_id) + '">' + esc(item.name) + '</a>'
      +   '<p class="cart-meta">' + esc(item.merchant_name) + ' · 单价 ¥' + esc(item.price_text) + esc(item.unit || '')
      +     ' · 库存 ' + (item.stock || 0) + warn + '</p>'
      + '</div>'
      + '<div class="cart-qty">'
      +   '<button type="button" data-act="cart-minus" data-id="' + item.id + '">−</button>'
      +   '<span>' + item.quantity + '</span>'
      +   '<button type="button" data-act="cart-plus" data-id="' + item.id + '">+</button>'
      + '</div>'
      + '<div class="cart-line">¥' + esc(item.line_total_text) + '</div>'
      + '<button type="button" class="cart-del" data-act="cart-del" data-id="' + item.id + '">删除</button>'
      + '</div>';
  }

  function selectedItems() {
    return state.cart.filter(function (i) { return i.selected && i.available; });
  }

  function renderCartView() {
    paintBadge();
    var items = state.cart;
    if (!items.length) {
      view.innerHTML = noticeBox('车', '购物车还是空的',
        '去首页或有商家新品的展区逛逛，把喜欢的陶艺加进购物车。',
        '<a class="solid-btn" href="index.html#products">去挑商品</a>'
        + '<a class="ghost-btn" href="index.html#merchantNew">看商家新品</a>');
      return;
    }
    // 按店铺分组（同一次结算只能是一个店铺）
    var groups = [];
    var map = {};
    items.forEach(function (i) {
      if (!map[i.group_key]) { map[i.group_key] = { name: i.merchant_name, items: [] }; groups.push(map[i.group_key]); }
      map[i.group_key].items.push(i);
    });
    var sel = selectedItems();
    var total = sel.reduce(function (n, i) { return n + i.price * i.quantity; }, 0);
    var groupKeys = {};
    sel.forEach(function (i) { groupKeys[i.group_key] = 1; });
    var mixed = Object.keys(groupKeys).length > 1;

    view.innerHTML = ''
      + '<div class="shop-section-head">'
      +   '<div><h2>购物车</h2><p>同一店铺的商品可一起结算；一次只能结算一个店铺。</p></div>'
      +   '<a class="mbtn" href="index.html#products">继续挑选</a>'
      + '</div>'
      + groups.map(function (g) {
          return '<section class="cart-group">'
            + '<div class="cart-group-head"><span class="cart-shop">' + esc(g.name) + '</span>'
            + '<span class="cart-group-count">' + g.items.length + ' 件</span></div>'
            + g.items.map(cartRowHtml).join('')
            + '</section>';
        }).join('')
      + '<div class="cart-bar">'
      +   '<div class="cart-bar-left"><b>已选 ' + sel.length + ' 件</b>'
      +     (mixed ? '<span class="cart-warn">已跨店铺，请只勾选同一店铺的商品</span>' : '')
      +   '</div>'
      +   '<div class="cart-bar-right"><span class="cart-bar-total">合计 <b>¥' + esc(money(total)) + '</b></span>'
      +     '<button type="button" class="solid-btn" data-act="cart-checkout"' + (sel.length ? '' : ' disabled') + '>去结算</button>'
      +   '</div>'
      + '</div>';
  }

  async function renderCart() {
    view.innerHTML = '<p class="shop-loading">购物车加载中...</p>';
    try {
      await loadCart();
    } catch (err) {
      if (isLoginError(err)) { goLogin(); return; }
      view.innerHTML = noticeBox('!', '购物车加载失败', esc(err.message), '<button class="solid-btn" type="button" onclick="location.reload()">重试</button>');
      return;
    }
    renderCartView();
  }

  async function cartSetQty(id, quantity) {
    var item = state.cart.filter(function (i) { return i.id === id; })[0];
    if (!item) return;
    var next = Math.max(1, Math.min(Number(item.stock) || 1, quantity));
    if (next === Number(item.quantity)) return;
    try {
      var d = await gzApi('/cart/' + id, { method: 'PUT', body: { quantity: next } });
      if (d && d.message) toast(d.message);
      await loadCart();
      renderCartView();
    } catch (err) {
      toast('修改数量失败：' + err.message);
    }
  }

  async function cartToggle(id, checked) {
    var item = state.cart.filter(function (i) { return i.id === id; })[0];
    if (!item) return;
    try {
      if (checked) {
        var others = state.cart.filter(function (i) {
          return i.selected && i.available && i.group_key !== item.group_key;
        });
        if (others.length) {
          for (var k = 0; k < others.length; k++) {
            await gzApi('/cart/' + others[k].id, { method: 'PUT', body: { selected: false } });
          }
          toast('一次只能结算同一店铺的商品，已取消其它店铺的勾选');
        }
      }
      await gzApi('/cart/' + id, { method: 'PUT', body: { selected: !!checked } });
      await loadCart();
      renderCartView();
    } catch (err) {
      toast('操作失败：' + err.message);
    }
  }

  /* ================= 聚合收银台二维码（电脑端） ================= */
  var payqrMask = document.getElementById('payqrMask');
  var payqrBody = document.getElementById('payqrBody');
  var payqrTimer = null;
  var payqrState = null;

  function cashierUrl(path) {
    if (!path) return '';
    if (/^https?:\/\//i.test(path)) return path;
    return window.location.origin + path;
  }

  function stopPayPoll() {
    if (payqrTimer) { clearInterval(payqrTimer); payqrTimer = null; }
  }

  function closePayModal() {
    stopPayPoll();
    payqrMask.classList.remove('open');
    payqrMask.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function openPayModal(order) {
    payqrState = order || {};
    payqrMask.classList.add('open');
    payqrMask.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    stopPayPoll();
    var st = payqrState.status_code || payqrState.status || 'pending';
    if (st === 'paid') { paintPaid(payqrState); return; }
    if (st === 'refunded') { paintRefunded(payqrState); return; }
    paintWaiting(payqrState);
    startPayPoll();
  }

  function paintWaiting(order) {
    var url = cashierUrl(order.cashier_path);
    payqrBody.innerHTML = ''
      + '<h2 class="payqr-title">聚合收银台</h2>'
      + '<p class="payqr-sub">微信 / 支付宝 扫码支付 · 演示环境</p>'
      + '<p class="payqr-amount"><i>¥</i>' + esc(order.amount_text || money(order.amount_cents)) + '</p>'
      + '<p class="payqr-order">订单号 ' + esc(order.order_no || '') + '</p>'
      + '<div class="payqr-qr" id="payqrQr"><span class="payqr-tip">二维码生成中…</span></div>'
      + '<p class="payqr-hint">请用手机扫码，在收银台选择【微信支付】或【支付宝支付】</p>'
      + '<p class="payqr-tip">手机与电脑需在同一网络；单人调试可用下方备用按钮</p>'
      + '<div class="payqr-status" id="payqrStatus"><span class="dot"></span><span>等待扫码支付…</span></div>'
      + '<div class="payqr-actions">'
      +   '<a class="payqr-btn ghost" href="' + esc(url) + '" target="_blank" rel="noopener">在新窗口打开收银台（演示备用）</a>'
      +   '<a class="payqr-btn ghost" href="shop.html#orders">稍后支付 · 去我的订单</a>'
      + '</div>';

    var box = document.getElementById('payqrQr');
    if (!box) return;
    if (!url) {
      box.innerHTML = '<span class="payqr-tip">缺少收银台地址，请到订单页重新打开</span>';
      return;
    }
    if (!window.QRCode) {
      box.innerHTML = '<span class="payqr-tip">二维码库未加载，请用备用按钮打开</span>';
      return;
    }
    box.innerHTML = '';
    try {
      new QRCode(box, {
        text: url, width: 196, height: 196,
        colorDark: '#1f1410', colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.M
      });
    } catch (e) {
      box.innerHTML = '<span class="payqr-tip">二维码生成失败，请用备用按钮打开</span>';
    }
  }

  function paintPaid(order) {
    stopPayPoll();
    var channelText = order.pay_channel_text
      || { wechat: '微信支付', alipay: '支付宝' }[order.pay_channel] || '';
    payqrBody.innerHTML = ''
      + '<div class="payqr-success">'
      +   '<div class="payqr-check">✓</div>'
      +   '<h3>支付成功 ✅</h3>'
      +   '<p class="payqr-amount"><i>¥</i>' + esc(order.amount_text || money(order.amount_cents)) + '</p>'
      +   '<div class="payqr-meta">'
      +     '订单号：<b>' + esc(order.order_no || '') + '</b><br/>'
      +     '支付方式：<b>' + esc(channelText || '—') + '</b><br/>'
      +     '交易流水号：<b>' + esc(order.transaction_id || '—') + '</b><br/>'
      +     '支付时间：<b>' + esc(order.paid_at || '—') + '</b>'
      +   '</div>'
      +   '<div class="payqr-actions">'
      +     '<a class="payqr-btn" href="shop.html#orders">查看我的订单</a>'
      +     '<button type="button" class="payqr-btn ghost" id="payqrDone">关闭</button>'
      +   '</div>'
      + '</div>';
    var done = document.getElementById('payqrDone');
    if (done) done.addEventListener('click', closePayModal);
  }

  function paintRefunded(order) {
    stopPayPoll();
    payqrBody.innerHTML = ''
      + '<div class="payqr-success">'
      +   '<div class="payqr-check">↩</div>'
      +   '<h3>订单已退款</h3>'
      +   '<p class="payqr-amount"><i>¥</i>' + esc(order.amount_text || money(order.amount_cents)) + '</p>'
      +   '<div class="payqr-status refunded">该订单已退款，无需再次支付</div>'
      +   '<div class="payqr-actions">'
      +     '<a class="payqr-btn ghost" href="shop.html#orders">查看我的订单</a>'
      +   '</div>'
      + '</div>';
  }

  function startPayPoll() {
    stopPayPoll();
    payqrTimer = setInterval(async function () {
      var order = payqrState;
      if (!order || !order.order_no) return;
      try {
        var d = await gzApi('/pay/orders/' + encodeURIComponent(order.order_no));
        var st = d.status_code || d.pay_status || 'pending';
        if (st === 'paid') { payqrState = d; paintPaid(d); }
        else if (st === 'refunded') { payqrState = d; paintRefunded(d); }
      } catch (err) {
        // 轮询失败（网络抖动）下一轮继续；登录失效才停止
        if (isLoginError(err)) stopPayPoll();
      }
    }, 2000);
  }

  document.getElementById('payqrClose').addEventListener('click', closePayModal);
  payqrMask.addEventListener('click', function (e) {
    if (e.target === payqrMask) closePayModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && payqrMask.classList.contains('open')) closePayModal();
  });

  /* ================= 结算 ================= */
  async function renderCheckout() {
    view.innerHTML = '<p class="shop-loading">结算信息加载中...</p>';
    try {
      await loadCart();
    } catch (err) {
      if (isLoginError(err)) { goLogin(); return; }
      view.innerHTML = noticeBox('!', '加载失败', esc(err.message), '');
      return;
    }
    var sel = selectedItems();
    if (!sel.length) {
      view.innerHTML = noticeBox('车', '还没有勾选商品', '回购物车勾选要结算的商品再来。',
        '<a class="solid-btn" href="shop.html#cart">回购物车</a>');
      return;
    }
    var groupKeys = {};
    sel.forEach(function (i) { groupKeys[i.group_key] = 1; });
    if (Object.keys(groupKeys).length > 1) {
      view.innerHTML = noticeBox('!', '一次只能结算同一店铺', '购物车里勾选了多个店铺的商品，请只保留同一店铺的勾选。',
        '<a class="solid-btn" href="shop.html#cart">回购物车调整</a>');
      return;
    }
    var total = sel.reduce(function (n, i) { return n + i.price * i.quantity; }, 0);
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem('gz_receiver') || '{}') || {}; } catch (e) { saved = {}; }

    view.innerHTML = ''
      + '<div class="shop-section-head"><div><h2>确认订单</h2>'
      +   '<p>收货信息只填这三项；金额由后端按数据库价格计算。</p></div>'
      +   '<a class="mbtn" href="shop.html#cart">回购物车</a></div>'
      + '<div class="checkout-grid">'
      +   '<div class="checkout-card">'
      +     '<h3>收货信息</h3>'
      +     '<label class="co-label">收货人</label>'
      +     '<input class="co-input" id="coName" maxlength="40" placeholder="请输入收货人姓名" value="' + esc(saved.name || '') + '" />'
      +     '<label class="co-label">联系电话</label>'
      +     '<input class="co-input" id="coPhone" maxlength="32" placeholder="请输入手机号" value="' + esc(saved.phone || '') + '" />'
      +     '<label class="co-label">收货地址</label>'
      +     '<input class="co-input" id="coAddr" maxlength="300" placeholder="省 / 市 / 区 + 详细地址" value="' + esc(saved.address || '') + '" />'
      +     '<p class="co-tip" id="coTip"></p>'
      +     '<button class="solid-btn co-submit" type="button" id="coSubmit">提交订单</button>'
      +   '</div>'
      +   '<div class="checkout-card">'
      +     '<h3>商品清单 <span class="co-shop">' + esc(sel[0].merchant_name) + '</span></h3>'
      +     '<div class="co-items">'
      +       sel.map(function (i) {
              var img = (i.images && i.images[0]) || i.image || 'assets/logo.png';
              return '<div class="co-item"><img src="' + esc(img) + '" alt="' + esc(i.name) + '" />'
                + '<div class="co-item-main"><b>' + esc(i.name) + '</b>'
                + '<span>¥' + esc(i.price_text) + ' × ' + i.quantity + '</span></div>'
                + '<em>¥' + esc(money(i.price * i.quantity)) + '</em></div>';
            }).join('')
      +     '</div>'
      +     '<div class="co-total"><span>应付金额</span><b>¥' + esc(money(total)) + '</b></div>'
      +   '</div>'
      + '</div>';

    var submit = document.getElementById('coSubmit');
    var tip = document.getElementById('coTip');
    var submitting = false;

    submit.addEventListener('click', async function () {
      if (submitting) return;
      var name = document.getElementById('coName').value.trim();
      var phone = document.getElementById('coPhone').value.trim();
      var address = document.getElementById('coAddr').value.trim();
      if (!name) { tip.textContent = '请填写收货人'; return; }
      if (!phone) { tip.textContent = '请填写联系电话'; return; }
      if (!address) { tip.textContent = '请填写收货地址'; return; }

      // 提交按钮点一次就禁用，配合后端 request_id 幂等
      submitting = true;
      submit.disabled = true;
      submit.textContent = '提交中...';
      tip.textContent = '';
      try { localStorage.setItem('gz_receiver', JSON.stringify({ name: name, phone: phone, address: address })); } catch (e) { /* 忽略 */ }

      var requestId = 'so-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      try {
        // 走聚合收银台：后端按数据库单价重新算钱，返回 order_no / pay_token / 收银台路径
        var d = await gzApi('/pay/orders', {
          method: 'POST',
          body: {
            cart_item_ids: sel.map(function (i) { return i.id; }),
            receiver_name: name,
            receiver_phone: phone,
            address: address,
            request_id: requestId
          }
        });
        await loadCart().catch(function () {});
        location.hash = '#cart';
        openPayModal(d);
      } catch (err) {
        tip.textContent = '下单失败：' + err.message;
        submit.disabled = false;
        submit.textContent = '提交订单';
        submitting = false;
        if (isLoginError(err)) { goLogin(); }
      }
    });
  }

  /* ================= 模拟收银台 ================= */
  async function getOrder(id) {
    return gzApi('/shop/orders/' + id);
  }

  async function renderPay(rawId) {
    var id = parseInt(rawId, 10);
    if (!id) { location.hash = '#orders'; return; }
    view.innerHTML = '<p class="shop-loading">订单加载中...</p>';
    var order;
    try {
      order = await getOrder(id);
    } catch (err) {
      if (isLoginError(err)) { goLogin(); return; }
      view.innerHTML = noticeBox('!', '订单加载失败', esc(err.message), '<a class="solid-btn" href="shop.html#orders">回我的订单</a>');
      return;
    }
    if (order.status !== '待支付') {
      view.innerHTML = noticeBox('✓', '订单已' + order.status.replace('已', '') + '',
        '订单 ' + esc(order.order_no) + ' 当前状态：' + esc(order.status) + '，无需重复支付。',
        '<a class="solid-btn" href="shop.html#orders">查看我的订单</a>');
      return;
    }
    var first = order.items[0] || {};
    var summary = order.items.length > 1
      ? (first.product_name + ' 等 ' + order.item_count + ' 件')
      : (first.product_name + ' × ' + (first.quantity || 1));

    view.innerHTML = ''
      + '<div class="pay-shell">'
      +   '<div class="pay-head"><span class="pay-brand">支付宝</span><span class="pay-env">模拟收银台 · 演示环境</span></div>'
      +   '<div class="pay-body">'
      +     '<p class="pay-amount"><i>¥</i>' + esc(order.total_text) + '</p>'
      +     '<p class="pay-order">订单号 ' + esc(order.order_no) + '</p>'
      +     '<div class="pay-info">'
      +       '<div><span>收款方</span><b>陶泥纹创数字平台' + (order.merchant_name && order.merchant_name !== '自营' ? ' · ' + esc(order.merchant_name) : '') + '</b></div>'
      +       '<div><span>商品</span><b>' + esc(summary) + '</b></div>'
      +       '<div><span>收货人</span><b>' + esc(order.receiver_name) + ' ' + esc(order.receiver_phone) + '</b></div>'
      +       '<div><span>收货地址</span><b>' + esc(order.address) + '</b></div>'
      +     '</div>'
      +     '<button type="button" class="pay-btn" id="payConfirm">确认支付</button>'
      +     '<button type="button" class="pay-cancel" id="payCancel">稍后支付</button>'
      +     '<p class="pay-tip">点击「确认支付」即视为支付成功，仅用于比赛演示</p>'
      +   '</div>'
      + '</div>';

    var btn = document.getElementById('payConfirm');
    btn.addEventListener('click', async function () {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = '支付中...';
      try {
        await gzApi('/shop/orders/' + id + '/pay', { method: 'POST', body: {} });
        location.hash = '#success/' + id;
      } catch (err) {
        toast('支付失败：' + err.message);
        btn.disabled = false;
        btn.textContent = '确认支付';
      }
    });
    document.getElementById('payCancel').addEventListener('click', function () {
      location.hash = '#orders';
    });
  }

  async function renderSuccess(rawId) {
    var id = parseInt(rawId, 10);
    if (!id) { location.hash = '#orders'; return; }
    var order;
    try {
      order = await getOrder(id);
    } catch (err) {
      if (isLoginError(err)) { goLogin(); return; }
      view.innerHTML = noticeBox('!', '订单加载失败', esc(err.message), '');
      return;
    }
    view.innerHTML = ''
      + '<div class="paid-shell">'
      +   '<div class="paid-mark">✓</div>'
      +   '<h2>支付成功</h2>'
      +   '<p class="paid-amount">¥' + esc(order.total_text) + '</p>'
      +   '<p class="paid-line">订单号 ' + esc(order.order_no) + ' · ' + esc(order.merchant_name) + '</p>'
      +   '<p class="paid-tip">在「我的订单」可查看状态，收到货后点「确认收货」完成交易。</p>'
      +   '<div class="paid-actions">'
      +     '<a class="solid-btn" href="shop.html#orders">查看我的订单</a>'
      +     '<a class="ghost-btn" href="index.html#products">继续购物</a>'
      +   '</div>'
      + '</div>';
  }

  /* ================= 我的订单 ================= */
  function orderItemsHtml(order) {
    var completed = order.status === '已完成';
    return order.items.map(function (it) {
      // 「去评价」只对已完成的订单开放；评过的显示「已评价」
      var review = '';
      if (completed) {
        review = it.reviewed
          ? '<span class="ord-review is-done">已评价</span>'
          : '<a class="ord-review" href="product.html?id=' + encodeURIComponent(it.product_id) + '#review">去评价</a>';
      }
      return '<div class="ord-item">'
        + '<img src="' + esc(it.product_image || 'assets/logo.png') + '" alt="' + esc(it.product_name) + '" />'
        + '<div class="ord-item-main"><b>' + esc(it.product_name) + '</b>'
        + '<span>¥' + esc(it.price_text) + ' × ' + it.quantity + '</span></div>'
        + '<em>¥' + esc(it.line_total_text) + '</em>'
        + review
        + '</div>';
    }).join('');
  }

  function orderActionsHtml(order) {
    if (order.status === '待支付') {
      return '<button type="button" class="mbtn primary" data-act="goto-pay" data-id="' + order.id
        + '" data-order-no="' + esc(order.order_no || '') + '">去支付</button>';
    }
    if (order.status === '已支付') {
      return '<span class="ord-hint">等待商家发货</span>';
    }
    if (order.status === '已发货') {
      return '<button type="button" class="mbtn primary" data-act="confirm-receipt" data-id="' + order.id + '">确认收货</button>';
    }
    if (order.status === '已退款') {
      return '<span class="ord-hint">已退款</span>';
    }
    return '<span class="ord-hint">交易已完成</span>';
  }

  async function renderOrders() {
    view.innerHTML = '<p class="shop-loading">订单加载中...</p>';
    try {
      // 聚合收银台订单接口：额外返回 pay_status / 支付渠道 / 交易流水号
      var d = await gzApi('/pay/my-orders');
      state.orders = (d && d.items) || [];
    } catch (err) {
      if (isLoginError(err)) { goLogin(); return; }
      view.innerHTML = noticeBox('!', '订单加载失败', esc(err.message), '');
      return;
    }
    if (!state.orders.length) {
      view.innerHTML = noticeBox('单', '还没有订单', '挑一件喜欢的陶艺，下单后就能在这里看到物流状态。',
        '<a class="solid-btn" href="index.html#products">去逛逛</a>');
      return;
    }
    view.innerHTML = '<div class="shop-section-head"><div><h2>我的订单</h2>'
      + '<p>待支付 → 已支付 → 已发货 → 已完成。</p></div></div>'
      + '<div class="order-list">'
      + state.orders.map(function (o) {
          return '<article class="order-card">'
            + '<div class="order-top"><span class="order-no">订单号 ' + esc(o.order_no) + '</span>'
            +   '<span class="order-status ' + statusClass(o.status) + '">' + esc(o.status) + '</span></div>'
            + '<div class="order-items">' + orderItemsHtml(o) + '</div>'
            + (o.pay_status && o.pay_status !== 'pending'
              ? '<div class="ord-pay">支付方式 <b>' + esc(o.pay_channel_text || '—') + '</b>'
                + ' · 交易号 <b>' + esc(o.transaction_id || '—') + '</b>'
                + ' · 支付时间 <b>' + esc(o.paid_at || '—') + '</b></div>'
              : '')
            + '<div class="order-bottom">'
            +   '<div class="order-addr">收货：' + esc(o.receiver_name) + ' ' + esc(o.receiver_phone) + '<br/>' + esc(o.address) + '</div>'
            +   '<div class="order-tail"><div class="order-total">合计 <b>¥' + esc(o.total_text) + '</b></div>'
            +     '<div class="order-actions">' + orderActionsHtml(o) + '</div></div>'
            + '</div></article>';
        }).join('')
      + '</div>';
  }

  /* ================= 商家后台 · 商品管理 ================= */
  function merchantSubTabs(active) {
    var todo = state.mcounts && state.mcounts['已支付'] ? state.mcounts['已支付'] : 0;
    var sugTodo = state.sugCounts && state.sugCounts['待回复'] ? state.sugCounts['待回复'] : 0;
    return '<div class="shop-topnav m-subtabs">'
      + '<a class="shop-tab' + (active === 'products' ? ' active' : '') + '" href="shop.html#merchant">商品管理</a>'
      + '<a class="shop-tab' + (active === 'orders' ? ' active' : '') + '" href="shop.html#merchant-orders">订单发货'
      + (todo ? '<b class="tab-badge">' + todo + '</b>' : '') + '</a>'
      + '<a class="shop-tab' + (active === 'suggestions' ? ' active' : '') + '" href="shop.html#merchant-suggestions">商品建议'
      + (sugTodo ? '<b class="tab-badge">' + sugTodo + '</b>' : '') + '</a>'
      + '</div>';
  }

  function itemHtml(p) {
    var imgs = (p.images && p.images.length) ? p.images : (p.image ? [p.image] : []);
    var img = imgs[0] || 'assets/logo.png';
    var active = p.status === 'active';
    var catText = { yazhou: '牙舟陶类', tutao: '贵州砂陶类', taotao: '贵州土陶类', other: '其他手作' }[p.category] || (p.category || '未分类');
    return '<article class="mprod-item">'
      + '<div class="mprod-thumb"><img src="' + esc(img) + '" alt="' + esc(p.name) + '" loading="lazy" /></div>'
      + '<div class="mprod-main">'
      +   '<div class="mprod-title"><h3>' + esc(p.name) + '</h3>'
      +     '<span class="mstat-badge ' + (active ? 'on' : 'off') + '">' + (active ? '在售' : '已下架') + '</span></div>'
      +   '<p class="mprod-meta"><em>¥' + esc(money(p.price)) + '</em>' + esc(p.unit || '/件')
      +     ' · 库存 ' + (Number(p.stock) || 0) + ' · ' + esc(catText)
      +     (p.craft ? ' · ' + esc(p.craft) : '') + '</p>'
      +   '<p class="mprod-desc">' + esc(p.description || '（暂无描述）') + '</p>'
      + '</div>'
      + '<div class="mprod-actions">'
      +   '<button class="mbtn" type="button" data-act="prod-edit" data-id="' + p.id + '">编辑</button>'
      +   '<button class="mbtn ' + (active ? '' : 'primary') + '" type="button" data-act="prod-toggle" data-id="' + p.id + '">'
      +     (active ? '下架' : '上架') + '</button>'
      + '</div></article>';
  }

  function renderMerchantProducts() {
    var all = state.products;
    var on = all.filter(function (p) { return p.status === 'active'; }).length;
    view.innerHTML = merchantSubTabs('products')
      + '<div class="shop-section-head">'
      +   '<div><h2>商品管理</h2><p>上架、编辑或下架商品；在售商品会展示在首页「商家新品」区。</p></div>'
      +   '<button class="solid-btn" type="button" data-act="new-prod">+ 新建商品</button>'
      + '</div>'
      + '<div class="mstat-row">'
      +   '<div class="mstat"><b>' + all.length + '</b><span>商品总数</span></div>'
      +   '<div class="mstat"><b>' + on + '</b><span>在售中</span></div>'
      +   '<div class="mstat"><b>' + (all.length - on) + '</b><span>已下架</span></div>'
      + '</div>'
      + (all.length
          ? '<div class="mprod-list">' + all.map(itemHtml).join('') + '</div>'
          : '<div class="shop-empty">还没有商品，点右上角「新建商品」开始上架吧。</div>');
    paintShopCard();
  }

  async function renderMerchant() {
    view.innerHTML = '<p class="shop-loading">商品加载中...</p>';
    try {
      var d = await gzApi('/merchant/products');
      state.products = (d && d.items) || [];
    } catch (err) {
      if (isLoginError(err)) { goLogin(); return; }
      view.innerHTML = noticeBox('!', '商品加载失败', esc(err.message), '');
      return;
    }
    renderMerchantProducts();
  }

  /* ================= 商家后台 · 订单发货 ================= */
  async function renderMerchantOrders() {
    view.innerHTML = '<p class="shop-loading">订单加载中...</p>';
    try {
      var d = await gzApi('/merchant/orders');
      state.morders = (d && d.items) || [];
      state.mcounts = (d && d.counts) || {};
    } catch (err) {
      if (isLoginError(err)) { goLogin(); return; }
      view.innerHTML = noticeBox('!', '订单加载失败', esc(err.message), '');
      return;
    }
    var pending = state.morders.filter(function (o) { return o.status === '已支付'; });
    view.innerHTML = merchantSubTabs('orders')
      + '<div class="shop-section-head"><div><h2>订单发货</h2>'
      +   '<p>含自己商品的订单会显示在这里；「已支付」的订单点「发货」即可。</p></div>'
      +   '<span class="mstat-badge on">待发货 ' + pending.length + '</span></div>'
      + (state.morders.length
        ? '<div class="order-list">' + state.morders.map(function (o) {
            var actions = o.status === '已支付'
              ? '<button type="button" class="mbtn primary" data-act="ship-order" data-id="' + o.id + '">发货</button>'
              : (o.status === '待支付' ? '<span class="ord-hint">买家未支付</span>' : '<span class="ord-hint">已' + esc(o.status.replace('已', '')) + '</span>');
            return '<article class="order-card">'
              + '<div class="order-top"><span class="order-no">订单号 ' + esc(o.order_no) + '</span>'
              +   '<span class="order-status ' + statusClass(o.status) + '">' + esc(o.status) + '</span></div>'
              + '<div class="order-items">' + orderItemsHtml(o) + '</div>'
              + '<div class="order-bottom">'
              +   '<div class="order-addr">收货：' + esc(o.receiver_name) + ' ' + esc(o.receiver_phone)
              +     '<br/>' + esc(o.address) + '<br/><span class="ord-hint">下单 ' + esc(shortTime(o.created_at)) + '</span></div>'
              +   '<div class="order-tail"><div class="order-total">合计 <b>¥' + esc(o.total_text) + '</b></div>'
              +     '<div class="order-actions">' + actions + '</div></div>'
              + '</div></article>';
          }).join('') + '</div>'
        : '<div class="shop-empty">还没有含自己商品的订单。</div>');
  }

  /* ================= 商家后台 · 商品建议 ================= */
  var SUG_STATUS_CLASS = { '待回复': 'is-wait', '考虑中': 'is-think', '已采纳': 'is-done', '暂不采纳': 'is-no' };

  function sugManageHtml(s) {
    var statuses = ['待回复', '考虑中', '已采纳', '暂不采纳'];
    var options = statuses.map(function (st) {
      return '<option value="' + st + '"' + (s.status === st ? ' selected' : '') + '>' + st + '</option>';
    }).join('');
    return '<article class="sug-manage" data-id="' + s.id + '">'
      + '<div class="sug-manage-head">'
      +   '<div><span class="sug-product">' + esc(s.product_name || '商品') + '</span>'
      +     '<h3>' + esc(s.title) + '</h3></div>'
      +   '<span class="sug-votes">+1 × ' + (s.votes_count || 0) + '</span>'
      + '</div>'
      + '<p class="sug-manage-body">' + esc(s.content) + '</p>'
      + '<div class="sug-manage-meta">提交于 ' + esc(shortTime(s.created_at))
      +   '<span class="sug-badge ' + (SUG_STATUS_CLASS[s.status] || 'is-wait') + '">' + esc(s.status) + '</span></div>'
      + '<div class="sug-manage-controls">'
      +   '<select class="sug-status" aria-label="建议状态">' + options + '</select>'
      +   '<input class="sug-reply" maxlength="200" placeholder="回复一句，会显示在商品详情页" value="' + esc(s.reply || '') + '" />'
      +   '<button class="mbtn primary" type="button" data-act="sug-save" data-id="' + s.id + '">保存</button>'
      + '</div>'
      + '</article>';
  }

  async function renderMerchantSuggestions() {
    view.innerHTML = '<p class="shop-loading">建议加载中...</p>';
    try {
      var d = await gzApi('/merchant/suggestions');
      state.msuggestions = (d && d.items) || [];
      state.sugCounts = (d && d.counts) || {};
    } catch (err) {
      if (isLoginError(err)) { goLogin(); return; }
      view.innerHTML = noticeBox('!', '建议加载失败', esc(err.message), '');
      return;
    }
    var items = state.msuggestions;
    var pending = state.sugCounts['待回复'] || 0;
    view.innerHTML = merchantSubTabs('suggestions')
      + '<div class="shop-section-head"><div><h2>商品建议</h2>'
      +   '<p>买家在商品详情页提的建议会汇总在这里，改状态并回复一句，前台立即显示。</p></div>'
      +   '<span class="mstat-badge on">待回复 ' + pending + '</span></div>'
      + (items.length
        ? '<div class="sug-manage-list">' + items.map(sugManageHtml).join('') + '</div>'
        : '<div class="shop-empty">还没有买家提建议。买家可在商品详情页「改进建议」标签提交。</div>');
  }

  /* ================= 商品编辑弹窗 ================= */
  var form = document.getElementById('prodForm');
  var tipEl = document.getElementById('prodTip');
  var submitBtn = document.getElementById('prodSubmit');
  var imagesWrap = document.getElementById('prodImages');

  function setThumb(thumb, url) {
    thumb.textContent = '';
    if (!url) { thumb.textContent = '+'; return; }
    var img = new Image();
    img.alt = '预览';
    img.onerror = function () { thumb.textContent = '无效图'; };
    img.src = url;
    thumb.appendChild(img);
  }

  function buildImageRows(urls) {
    urls = urls || [];
    imagesWrap.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      (function (idx) {
        var row = document.createElement('div');
        row.className = 'prod-img-row';

        var thumb = document.createElement('div');
        thumb.className = 'prod-img-thumb';

        var field = document.createElement('div');
        field.className = 'auth-field';
        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'prod-img-url';
        input.maxLength = 500;
        input.placeholder = idx === 0 ? '主图地址，如 /uploads/xxx 或 https://…' : '第 ' + (idx + 1) + ' 张图地址（可留空）';
        field.appendChild(input);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'prod-img-btn';
        btn.textContent = '选图上传';

        var file = document.createElement('input');
        file.type = 'file';
        file.accept = 'image/*';
        file.hidden = true;

        row.appendChild(thumb);
        row.appendChild(field);
        row.appendChild(btn);
        row.appendChild(file);
        imagesWrap.appendChild(row);

        input.value = urls[idx] || '';
        setThumb(thumb, input.value);

        input.addEventListener('input', function () { setThumb(thumb, input.value.trim()); });
        btn.addEventListener('click', function () { file.click(); });
        file.addEventListener('change', async function () {
          var f = file.files && file.files[0];
          if (!f) return;
          btn.disabled = true;
          btn.textContent = '上传中';
          try {
            var d = await gzUpload(f);
            input.value = d.url;
            setThumb(thumb, d.url);
            btn.textContent = '已上传';
            tipEl.textContent = '';
          } catch (err) {
            btn.textContent = '选图上传';
            tipEl.textContent = '上传失败：' + err.message;
          } finally {
            btn.disabled = false;
            file.value = '';
            setTimeout(function () { if (btn.textContent === '已上传') btn.textContent = '选图上传'; }, 1500);
          }
        });
      })(i);
    }
  }

  function openEditor(p) {
    state.editing = p || null;
    document.getElementById('prodTitle').textContent = p ? '编辑商品' : '新建商品';
    submitBtn.textContent = p ? '保存修改' : '创建商品';
    tipEl.textContent = '';
    form.reset();
    document.getElementById('prodName').value = p ? p.name || '' : '';
    document.getElementById('prodPrice').value = p ? money(p.price) : '';
    document.getElementById('prodStock').value = p ? (Number(p.stock) || 0) : 50;
    document.getElementById('prodUnit').value = p ? (p.unit || '/件') : '/件';
    document.getElementById('prodCraft').value = p ? p.craft || '' : '';
    document.getElementById('prodSpec').value = p ? p.spec || '' : '';
    document.getElementById('prodDesc').value = p ? p.description || '' : '';
    var cat = document.getElementById('prodCat');
    cat.value = (p && p.category) ? p.category : '';
    if (cat.value !== ((p && p.category) || '')) cat.value = '';

    var imgs = p ? ((p.images && p.images.length) ? p.images : (p.image ? [p.image] : [])) : [];
    buildImageRows(imgs);

    mask.classList.add('open');
    mask.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(function () { document.getElementById('prodName').focus(); }, 60);
  }

  function closeEditor() {
    mask.classList.remove('open');
    mask.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    state.editing = null;
  }

  document.getElementById('prodClose').addEventListener('click', closeEditor);
  mask.addEventListener('click', function (e) { if (e.target === mask) closeEditor(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && mask.classList.contains('open')) closeEditor();
  });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var name = document.getElementById('prodName').value.trim();
    var priceRaw = document.getElementById('prodPrice').value.trim();
    var stockRaw = document.getElementById('prodStock').value.trim();
    var images = Array.prototype.map.call(imagesWrap.querySelectorAll('.prod-img-url'), function (el) {
      return el.value.trim();
    }).filter(Boolean);

    if (!name) { tipEl.textContent = '请填写商品名称'; return; }
    if (priceRaw === '' || isNaN(Number(priceRaw)) || Number(priceRaw) < 0) { tipEl.textContent = '请填写正确的价格（元）'; return; }
    if (stockRaw === '' || isNaN(Number(stockRaw)) || Number(stockRaw) < 0) { tipEl.textContent = '请填写正确的库存'; return; }
    if (!images.length) { tipEl.textContent = '至少需要 1 张商品图片'; return; }
    if (images.length > 3) { tipEl.textContent = '商品图片最多 3 张'; return; }

    var body = {
      name: name,
      price: Math.round(Number(priceRaw) * 100),   // 元 → 分
      stock: Math.floor(Number(stockRaw)),
      unit: document.getElementById('prodUnit').value.trim() || '/件',
      images: images,
      description: document.getElementById('prodDesc').value.trim(),
      category: document.getElementById('prodCat').value,
      craft: document.getElementById('prodCraft').value.trim(),
      spec: document.getElementById('prodSpec').value.trim()
    };

    tipEl.textContent = '';
    var isEdit = !!state.editing;
    var editingId = isEdit ? state.editing.id : null;
    submitBtn.disabled = true;
    var label = submitBtn.textContent;
    submitBtn.textContent = '保存中...';
    try {
      if (isEdit) {
        await gzApi('/merchant/products/' + editingId, { method: 'PUT', body: body });
      } else {
        await gzApi('/merchant/products', { method: 'POST', body: body });
      }
      closeEditor();
      await renderMerchant();
      toast(isEdit ? '商品已更新' : '商品已创建，正在首页展示');
    } catch (err) {
      tipEl.textContent = '保存失败：' + err.message;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = label;
    }
  });

  /* ================= 事件委托 ================= */
  async function onViewClick(e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el || el.tagName === 'INPUT') return;
    var act = el.dataset.act;
    var id = parseInt(el.dataset.id, 10);

    if (act === 'cart-minus' || act === 'cart-plus') {
      var item = state.cart.filter(function (i) { return i.id === id; })[0];
      if (!item) return;
      await cartSetQty(id, Number(item.quantity) + (act === 'cart-plus' ? 1 : -1));
      return;
    }
    if (act === 'cart-del') {
      if (!confirm('把这个商品从购物车移除？')) return;
      try {
        await gzApi('/cart/' + id, { method: 'DELETE' });
        await loadCart();
        renderCartView();
        toast('已移出购物车');
      } catch (err) { toast('删除失败：' + err.message); }
      return;
    }
    if (act === 'cart-checkout') {
      var sel = selectedItems();
      if (!sel.length) { toast('请先勾选要结算的商品'); return; }
      var keys = {};
      sel.forEach(function (i) { keys[i.group_key] = 1; });
      if (Object.keys(keys).length > 1) { toast('一次只能结算同一店铺的商品'); return; }
      location.hash = '#checkout';
      return;
    }
    if (act === 'goto-pay') {
      // 待支付订单重新弹出聚合二维码；老订单若无 pay_token 则回退到原模拟收银台
      var found = state.orders.filter(function (o) { return o.id === id; })[0];
      if (found && found.cashier_path) { openPayModal(found); return; }
      var orderNo = el.dataset.orderNo || '';
      if (orderNo) {
        try {
          var payData = await gzApi('/pay/orders/' + encodeURIComponent(orderNo));
          if (payData.cashier_path && (payData.status_code === 'pending')) {
            openPayModal(payData);
            return;
          }
        } catch (err) { /* 忽略，走旧收银台 */ }
      }
      location.hash = '#pay/' + id;
      return;
    }
    if (act === 'confirm-receipt') {
      if (!confirm('确认已经收到货了吗？确认后订单完成。')) return;
      el.disabled = true;
      try {
        await gzApi('/shop/orders/' + id + '/confirm', { method: 'POST', body: {} });
        toast('已确认收货，交易完成');
        await renderOrders();
      } catch (err) {
        el.disabled = false;
        toast('操作失败：' + err.message);
      }
      return;
    }
    if (act === 'new-prod') { openEditor(null); return; }
    if (act === 'prod-edit') {
      var p = state.products.filter(function (x) { return x.id === id; })[0];
      if (p) openEditor(p);
      return;
    }
    if (act === 'prod-toggle') {
      var prod = state.products.filter(function (x) { return x.id === id; })[0];
      if (!prod) return;
      var next = prod.status === 'active' ? 'off' : 'active';
      if (next === 'off' && !confirm('下架后买家在首页将看不到「' + prod.name + '」，确定下架吗？')) return;
      el.disabled = true;
      var label = el.textContent;
      el.textContent = '处理中...';
      try {
        await gzApi('/merchant/products/' + id + '/status', { method: 'POST', body: { status: next } });
        prod.status = next;
        renderMerchantProducts();
        toast(next === 'active' ? '已上架，首页可见' : '已下架');
      } catch (err) {
        el.disabled = false;
        el.textContent = label;
        toast('操作失败：' + err.message);
      }
      return;
    }
    if (act === 'sug-save') {
      var card = el.closest('.sug-manage');
      if (!card) return;
      var statusSel = card.querySelector('.sug-status');
      var replyInput = card.querySelector('.sug-reply');
      el.disabled = true;
      var saveLabel = el.textContent;
      el.textContent = '保存中...';
      try {
        await gzApi('/merchant/suggestions/' + id + '/status', {
          method: 'POST',
          body: { status: statusSel.value, reply: replyInput.value.trim() }
        });
        toast('已保存，前台已更新');
        await renderMerchantSuggestions();
      } catch (err) {
        el.disabled = false;
        el.textContent = saveLabel;
        toast('保存失败：' + err.message);
      }
      return;
    }
    if (act === 'ship-order') {
      if (!confirm('确认已发货？买家会看到「已发货」并可确认收货。')) return;
      el.disabled = true;
      el.textContent = '发货中...';
      try {
        await gzApi('/shop/orders/' + id + '/ship', { method: 'POST', body: {} });
        toast('已发货');
        await renderMerchantOrders();
      } catch (err) {
        el.disabled = false;
        el.textContent = '发货';
        toast('发货失败：' + err.message);
      }
      return;
    }
  }

  function onViewChange(e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.act === 'cart-toggle') {
      cartToggle(parseInt(el.dataset.id, 10), el.checked);
    }
  }

  view.addEventListener('click', onViewClick);
  view.addEventListener('change', onViewChange);

  /* ================= 路由 ================= */
  function currentRoute() {
    var raw = (location.hash || '').replace(/^#/, '');
    var seg = raw.split('/');
    return { name: seg[0] || '', id: seg[1] || '' };
  }

  function renderRoute() {
    var r = currentRoute();
    if (!r.name) {
      location.replace('shop.html#' + (isApprovedMerchant() ? 'merchant' : 'cart'));
      return;
    }
    paintTabs(r.name);
    switch (r.name) {
      case 'cart': renderCart(); break;
      case 'checkout': renderCheckout(); break;
      case 'pay': renderPay(r.id); break;
      case 'success': renderSuccess(r.id); break;
      case 'orders': renderOrders(); break;
      case 'merchant':
        if (!isApprovedMerchant()) { renderNotMerchant(); return; }
        renderMerchant(); break;
      case 'merchant-orders':
        if (!isApprovedMerchant()) { renderNotMerchant(); return; }
        renderMerchantOrders(); break;
      case 'merchant-suggestions':
        if (!isApprovedMerchant()) { renderNotMerchant(); return; }
        renderMerchantSuggestions(); break;
      default:
        view.innerHTML = noticeBox('·', '页面不存在', '地址可能输错了，回购物车或商家后台看看。',
          '<a class="solid-btn" href="shop.html#cart">购物车</a>');
    }
    window.scrollTo({ top: 0 });
  }

  window.addEventListener('hashchange', function () {
    if (mask.classList.contains('open')) closeEditor();
    renderRoute();
  });

  /* ================= 启动 ================= */
  async function boot() {
    var auth = window.gzGetAuth ? gzGetAuth() : null;
    if (!auth || !auth.token) { goLogin(); return; }
    paintUser();

    var d;
    try {
      d = await gzApi('/merchant/me');
    } catch (err) {
      if (isLoginError(err)) {
        if (window.gzClearAuth) gzClearAuth();
        goLogin();
        return;
      }
      view.innerHTML = noticeBox('!', '加载失败', esc(err.message),
        '<button class="solid-btn" type="button" onclick="location.reload()">重试</button>');
      return;
    }
    state.role = (d && d.role) || 'buyer';
    state.merchant = (d && d.merchant) || null;

    // 预加载购物车（角标用），失败不阻塞页面
    try { await loadCart(); } catch (err) { /* 忽略 */ }

    if (isApprovedMerchant()) {
      try {
        var pd = await gzApi('/merchant/products');
        state.products = (pd && pd.items) || [];
      } catch (err) { state.products = []; }
    }
    paintShopCard();
    renderRoute();
  }

  boot();
})();
