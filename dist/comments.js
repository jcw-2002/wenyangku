/* 商品详情页 · 评论改造 + 精选评论 + 商品改进建议（被 product.html 引入）
   - 三个标签：精选评论（已购、按有用数+有图加权，前 5 条）/ 全部评论（按时间）/ 改进建议（按票数）
   - 评分 1~5 星、配图 1~3 张（复用 /api/upload）
   - 「有用」「+1 我也想要」一人一次并高亮
   - is_verified 由后端根据该用户是否有该商品的已完成订单判定
   - 商家可置顶自己商品的 1 条评论（显示「商家精选」）
   - 评论里出现「希望 / 建议 / 如果能」时，提交后弹出页面内自定义弹窗，可一键转成建议
   依赖 api.js（gzApi / gzUpload / gzToast）。 */
(function () {
  var params = new URLSearchParams(location.search);
  var id = parseInt(params.get('id') || '1', 10);
  if (!id || isNaN(id)) id = 1;
  var productId = String(id);
  var loginHref = 'index.html?redirect=' + encodeURIComponent('product.html?id=' + id + '#review');

  var auth = window.gzGetAuth ? gzGetAuth() : null;
  var logged = !!(auth && auth.token && auth.user);
  var displayName = logged ? (auth.user.name || auth.user.account || '用户') : '';

  var state = {
    tab: 'featured',
    items: [],
    featured: [],
    pinned: null,
    isMerchant: false,
    suggestions: [],
    rating: 5,
    activeReply: null,
    pendingConvert: ''
  };

  var el = {
    count: document.getElementById('pdCommentCount'),
    login: document.getElementById('pdLogin'),
    tabs: document.getElementById('pdTabs'),
    tabFeatured: document.getElementById('pdTabFeatured'),
    tabAll: document.getElementById('pdTabAll'),
    tabSug: document.getElementById('pdTabSug'),
    list: document.getElementById('pdCommentList'),
    panel: document.getElementById('pdSuggestionPanel'),
    sugList: document.getElementById('pdSugList'),
    sugForm: document.getElementById('pdSugForm'),
    sugTitle: document.getElementById('pdSugTitle'),
    sugContent: document.getElementById('pdSugContent'),
    sugSubmit: document.getElementById('pdSugSubmit'),
    sugTip: document.getElementById('pdSugTip'),
    stars: document.getElementById('pdStars'),
    starText: document.getElementById('pdStarText'),
    input: document.getElementById('pdCommentInput'),
    imageList: document.getElementById('pdImageList'),
    submit: document.getElementById('pdCommentSubmit'),
    tip: document.getElementById('pdCommentTip'),
    convertMask: document.getElementById('pdConvertMask'),
    convertOk: document.getElementById('pdConvertOk'),
    convertCancel: document.getElementById('pdConvertCancel')
  };
  if (!el.list) return;

  /* ---------- 工具 ---------- */
  var STATUS_CLASS = { '待回复': 'is-wait', '考虑中': 'is-think', '已采纳': 'is-done', '暂不采纳': 'is-no' };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toast(msg) { if (window.gzToast) gzToast(msg); }
  function formatTime(raw) {
    if (!raw) return '';
    var text = String(raw);
    var d = new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(text) ? text : text.replace(' ', 'T') + 'Z');
    if (isNaN(d.getTime())) return text;
    return d.toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).replace(/\//g, '-');
  }
  function empty(text) {
    el.list.textContent = '';
    var p = document.createElement('p');
    p.className = 'pd-comment-empty';
    p.textContent = text;
    el.list.appendChild(p);
  }

  /* ---------- 登录态 UI ---------- */
  if (el.login) {
    el.login.href = loginHref;
    if (logged) {
      el.login.textContent = displayName;
      el.login.classList.add('logged');
      el.login.title = '已登录：' + displayName;
    }
  }
  if (logged) {
    el.input.disabled = false;
    el.submit.disabled = false;
    el.sugSubmit.disabled = false;
    el.tip.textContent = '以 ' + displayName + ' 的身份评论，已购订单会自动认证';
    el.sugTip.textContent = '以 ' + displayName + ' 的身份提交建议';
  } else {
    el.input.disabled = true;
    el.submit.disabled = true;
    el.sugTitle.disabled = true;
    el.sugContent.disabled = true;
    el.sugSubmit.disabled = true;
    el.tip.textContent = '请先登录后评论，点此登录';
    el.tip.classList.add('is-link');
    el.tip.addEventListener('click', function () { location.href = loginHref; });
    el.sugTip.textContent = '登录后可提交建议';
    el.sugTip.classList.add('is-link');
    el.sugTip.addEventListener('click', function () { location.href = loginHref; });
  }

  /* ---------- 星级 ---------- */
  function setRating(n) {
    state.rating = n;
    Array.prototype.forEach.call(el.stars.querySelectorAll('.pd-star'), function (b) {
      b.classList.toggle('is-on', Number(b.dataset.star) <= n);
    });
    el.starText.textContent = n + ' 星';
  }
  if (el.stars) {
    el.stars.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.pd-star') : null;
      if (b) setRating(Number(b.dataset.star));
    });
  }
  setRating(5);

  /* ---------- 评论配图（1~3 张） ---------- */
  function imageRows() {
    if (!el.imageList) return;
    el.imageList.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      (function (idx) {
        var row = document.createElement('div');
        row.className = 'pd-img-row';

        var thumb = document.createElement('div');
        thumb.className = 'pd-img-thumb';
        thumb.textContent = '+';

        var field = document.createElement('div');
        field.className = 'pd-img-field';
        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'pd-img-url';
        input.maxLength = 500;
        input.placeholder = idx === 0 ? '配图地址（选填，/uploads/xxx 或 https://…）' : '第 ' + (idx + 1) + ' 张（选填）';
        field.appendChild(input);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pd-img-btn';
        btn.textContent = '选图';

        var file = document.createElement('input');
        file.type = 'file';
        file.accept = 'image/*';
        file.hidden = true;

        row.appendChild(thumb);
        row.appendChild(field);
        row.appendChild(btn);
        row.appendChild(file);
        el.imageList.appendChild(row);

        function paint() {
          var url = input.value.trim();
          thumb.textContent = '';
          if (!url) { thumb.textContent = '+'; return; }
          var img = new Image();
          img.alt = '配图预览';
          img.onerror = function () { thumb.textContent = '无效图'; };
          img.src = url;
          thumb.appendChild(img);
        }
        input.addEventListener('input', paint);
        btn.addEventListener('click', function () { file.click(); });
        file.addEventListener('change', async function () {
          var f = file.files && file.files[0];
          if (!f) return;
          btn.disabled = true;
          btn.textContent = '上传中';
          try {
            var d = await gzUpload(f);
            input.value = d.url;
            paint();
            btn.textContent = '已上传';
          } catch (err) {
            btn.textContent = '选图';
            if (String(err.message || '').indexOf('登录') !== -1) { location.href = loginHref; return; }
            toast('上传失败：' + err.message);
          } finally {
            btn.disabled = false;
            file.value = '';
            setTimeout(function () { if (btn.textContent === '已上传') btn.textContent = '选图'; }, 1500);
          }
        });
      })(i);
    }
  }
  imageRows();

  function collectImages() {
    return Array.prototype.map.call(el.imageList.querySelectorAll('.pd-img-url'), function (i) {
      return i.value.trim();
    }).filter(Boolean);
  }

  /* ---------- 标签切换 ---------- */
  function setTab(tab) {
    state.tab = tab;
    Array.prototype.forEach.call(el.tabs.querySelectorAll('.pd-tab'), function (b) {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    var isSug = tab === 'suggestions';
    el.list.hidden = isSug;
    el.panel.hidden = !isSug;
    renderTab();
  }

  el.tabs.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.pd-tab') : null;
    if (!b) return;
    setTab(b.dataset.tab);
  });

  function renderTabs() {
    var featuredCount = state.featured.length + (state.pinned ? 1 : 0);
    el.tabFeatured.textContent = featuredCount ? String(featuredCount) : '0';
    el.tabAll.textContent = String(state.items.length);
    el.tabSug.textContent = String(state.suggestions.length);
    if (el.count) el.count.textContent = state.items.length ? '（' + state.items.length + '）' : '';
  }

  function renderTab() {
    if (state.tab === 'suggestions') { renderSuggestions(); return; }
    if (state.tab === 'all') { renderAll(); return; }
    renderFeatured();
  }

  /* ---------- 评论卡片 ---------- */
  function badgeHtml(item) {
    var html = '';
    if (item.is_pinned) html += '<span class="pd-badge is-pinned">商家精选</span>';
    if (item.is_verified) html += '<span class="pd-badge is-verified">已购认证</span>';
    else html += '<span class="pd-badge is-unverified">未认证购买</span>';
    return html;
  }

  function starsHtml(rating) {
    var n = Number(rating) || 0;
    if (!n) return '';
    var s = '';
    for (var i = 1; i <= 5; i++) s += '<i class="' + (i <= n ? 'on' : '') + '">★</i>';
    return '<span class="pd-comment-stars" title="' + n + ' 星">' + s + '</span>';
  }

  function imagesHtml(images) {
    if (!images || !images.length) return '';
    return '<div class="pd-comment-images">' + images.map(function (u) {
      return '<a href="' + esc(u) + '" target="_blank" rel="noopener"><img src="' + esc(u) + '" alt="评论配图" loading="lazy" /></a>';
    }).join('') + '</div>';
  }

  function commentCard(item, depth, opts) {
    opts = opts || {};
    var article = document.createElement('article');
    article.className = 'pd-comment-item' + (depth ? ' is-reply' : '');
    if (depth) article.style.paddingLeft = Math.min(depth, 3) * 24 + 'px';

    var avatar = document.createElement('span');
    avatar.className = 'pd-comment-avatar';
    var name = item.user_name || '用户';
    avatar.textContent = (name.charAt(0) || '用').toUpperCase();

    var main = document.createElement('div');
    main.className = 'pd-comment-main';

    var meta = document.createElement('div');
    meta.className = 'pd-comment-meta';
    var nameEl = document.createElement('b');
    nameEl.className = 'pd-comment-name';
    nameEl.textContent = name;
    var timeEl = document.createElement('time');
    timeEl.className = 'pd-comment-time';
    timeEl.dateTime = item.created_at || '';
    timeEl.textContent = formatTime(item.created_at);
    meta.appendChild(nameEl);
    meta.appendChild(timeEl);
    if (!depth) {
      var badges = document.createElement('span');
      badges.className = 'pd-badges';
      badges.innerHTML = badgeHtml(item);
      meta.appendChild(badges);
      if (item.is_verified && item.rating) meta.insertAdjacentHTML('beforeend', starsHtml(item.rating));
    }

    var contentEl = document.createElement('p');
    contentEl.className = 'pd-comment-content';
    contentEl.textContent = item.content || '';

    main.appendChild(meta);
    main.appendChild(contentEl);
    if (depth === 0) main.insertAdjacentHTML('beforeend', imagesHtml(item.images));

    // 操作区：有用 / 回复 / 删除 / 置顶
    var actions = document.createElement('div');
    actions.className = 'pd-comment-item-actions';

    var helpfulBtn = document.createElement('button');
    helpfulBtn.type = 'button';
    helpfulBtn.className = 'pd-helpful' + (item.is_helpful ? ' is-on' : '');
    helpfulBtn.innerHTML = '有用 <b>' + (item.helpful_count || 0) + '</b>';
    helpfulBtn.title = item.is_helpful ? '取消「有用」' : '这条评论对我有用';
    helpfulBtn.addEventListener('click', function () { toggleHelpful(item.id, helpfulBtn); });
    actions.appendChild(helpfulBtn);

    if (logged) {
      var replyBtn = document.createElement('button');
      replyBtn.type = 'button';
      replyBtn.className = 'pd-comment-link-btn';
      replyBtn.textContent = '回复';
      replyBtn.addEventListener('click', function () { openReplyEditor(item, main); });
      actions.appendChild(replyBtn);
    }

    if (item.is_mine) {
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'pd-comment-link-btn is-danger';
      delBtn.textContent = '删除';
      delBtn.addEventListener('click', function () { deleteComment(item.id, delBtn); });
      actions.appendChild(delBtn);
    }

    if (state.isMerchant && !depth) {
      var pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'pd-comment-link-btn' + (item.is_pinned ? ' is-pinned' : '');
      pinBtn.textContent = item.is_pinned ? '取消置顶' : '置顶';
      pinBtn.title = '商家可以把一条评论置顶展示为「商家精选」';
      pinBtn.addEventListener('click', function () { togglePin(item.id, pinBtn); });
      actions.appendChild(pinBtn);
    }

    main.appendChild(actions);
    article.appendChild(avatar);
    article.appendChild(main);
    return article;
  }

  function renderListInto(container, nodes) {
    container.textContent = '';
    nodes.forEach(function (n) { container.appendChild(n); });
  }

  function renderFeatured() {
    var list = [];
    if (state.pinned) list.push(state.pinned);
    state.featured.forEach(function (c) {
      if (!state.pinned || c.id !== state.pinned.id) list.push(c);
    });
    el.list.textContent = '';
    if (!list.length) {
      empty('还没有精选评论。买家完成订单后在这里评价，会自动进入精选。');
      return;
    }
    list.forEach(function (c) {
      el.list.appendChild(commentCard(c, 0, { featured: true }));
    });
  }

  function buildTree(items) {
    var map = {};
    items.forEach(function (item) {
      item.children = [];
      map[item.id] = item;
    });
    var roots = [];
    items.forEach(function (item) {
      if (item.parent_id && map[item.parent_id]) map[item.parent_id].children.push(item);
      else roots.push(item);
    });
    roots.sort(function (a, b) { return b.id - a.id; });
    var flat = [];
    function walk(nodes, depth) {
      nodes.forEach(function (node) {
        flat.push({ item: node, depth: depth });
        node.children.sort(function (a, b) { return a.id - b.id; });
        walk(node.children, depth + 1);
      });
    }
    walk(roots, 0);
    return flat;
  }

  function renderAll() {
    el.list.textContent = '';
    if (!state.items.length) { empty('暂无评论，来抢沙发吧'); return; }
    buildTree(state.items).forEach(function (row) {
      el.list.appendChild(commentCard(row.item, row.depth));
    });
  }

  /* ---------- 回复 ---------- */
  function closeReplyEditor() {
    if (state.activeReply && state.activeReply.parentNode) {
      state.activeReply.parentNode.removeChild(state.activeReply);
    }
    state.activeReply = null;
  }

  function openReplyEditor(item, container) {
    closeReplyEditor();
    var editor = document.createElement('div');
    editor.className = 'pd-comment-reply-editor';

    var ta = document.createElement('textarea');
    ta.maxLength = 500;
    ta.placeholder = '回复 @' + (item.user_name || '用户') + '...';

    var actions = document.createElement('div');
    actions.className = 'pd-comment-reply-actions';

    var status = document.createElement('span');
    status.className = 'pd-comment-reply-tip';
    status.textContent = '回复 @' + (item.user_name || '用户');

    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'pd-comment-link-btn';
    cancel.textContent = '取消';

    var send = document.createElement('button');
    send.type = 'button';
    send.className = 'solid-btn';
    send.textContent = '发表回复';

    actions.appendChild(status);
    actions.appendChild(cancel);
    actions.appendChild(send);
    editor.appendChild(ta);
    editor.appendChild(actions);
    container.appendChild(editor);
    state.activeReply = editor;
    try { ta.focus({ preventScroll: true }); } catch (e) { ta.focus(); }

    cancel.addEventListener('click', closeReplyEditor);
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeReplyEditor();
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') send.click();
    });

    send.addEventListener('click', async function () {
      var content = ta.value.trim();
      if (!content) { status.textContent = '回复内容不能为空'; ta.focus(); return; }
      send.disabled = true;
      ta.disabled = true;
      send.textContent = '提交中...';
      try {
        await gzApi('/comments', {
          method: 'POST',
          body: { product_id: productId, content: content, parent_id: item.id, rating: 5 }
        });
        closeReplyEditor();
        await loadComments();
        toast('回复成功');
      } catch (err) {
        if (String(err.message || '').indexOf('登录') !== -1) { location.href = loginHref; return; }
        status.textContent = '回复失败：' + err.message;
        send.disabled = false;
        ta.disabled = false;
        send.textContent = '发表回复';
      }
    });
  }

  /* ---------- 有用 / 置顶 / 删除 ---------- */
  function patchLocal(commentId, patch) {
    var pools = [state.items, state.featured];
    if (state.pinned) pools.push([state.pinned]);
    pools.forEach(function (pool) {
      (pool || []).forEach(function (c) {
        if (c.id === commentId) Object.keys(patch).forEach(function (k) { c[k] = patch[k]; });
      });
    });
  }

  async function toggleHelpful(commentId, btn) {
    if (!logged) { location.href = loginHref; return; }
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      var d = await gzApi('/comments/' + commentId + '/helpful', { method: 'POST', body: {} });
      patchLocal(commentId, { is_helpful: d.helpful, helpful_count: d.helpful_count });
      btn.classList.toggle('is-on', !!d.helpful);
      btn.innerHTML = '有用 <b>' + d.helpful_count + '</b>';
      btn.title = d.helpful ? '取消「有用」' : '这条评论对我有用';
      renderTab();
    } catch (err) {
      if (String(err.message || '').indexOf('登录') !== -1) { location.href = loginHref; return; }
      toast('操作失败：' + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  async function togglePin(commentId, btn) {
    btn.disabled = true;
    try {
      var d = await gzApi('/comments/' + commentId + '/pin', { method: 'POST', body: {} });
      toast(d.pinned ? '已置顶，前台显示「商家精选」' : '已取消置顶');
      await loadComments();
    } catch (err) {
      btn.disabled = false;
      toast('置顶失败：' + err.message);
    }
  }

  async function deleteComment(commentId, btn) {
    if (!confirm('删除后，这条评论下的所有回复也会一并删除，确定删除吗？')) return;
    btn.disabled = true;
    try {
      await gzApi('/comments/' + commentId, { method: 'DELETE' });
      closeReplyEditor();
      await loadComments();
      toast('评论已删除');
    } catch (err) {
      btn.disabled = false;
      if (String(err.message || '').indexOf('登录') !== -1) { location.href = loginHref; return; }
      toast('删除失败：' + err.message);
    }
  }

  /* ---------- 建议 ---------- */
  function suggestionCard(s) {
    var statusCls = STATUS_CLASS[s.status] || 'is-wait';
    return '<article class="pd-sug-item">'
      + '<div class="pd-sug-head"><h4>' + esc(s.title) + '</h4>'
      + '<span class="sug-badge ' + statusCls + '">' + esc(s.status) + '</span></div>'
      + '<p class="pd-sug-body">' + esc(s.content) + '</p>'
      + '<div class="pd-sug-meta">' + esc(s.user_name || '用户') + ' · ' + esc(formatTime(s.created_at))
      + (s.status !== '待回复' ? ' · 商家已处理' : ' · 等待商家回复') + '</div>'
      + (s.reply ? '<div class="pd-sug-reply"><b>商家回复</b><span>' + esc(s.reply) + '</span></div>' : '')
      + '<div class="pd-sug-foot">'
      + '<button type="button" class="pd-vote-btn' + (s.voted ? ' is-on' : '') + '" data-vote="' + s.id + '">'
      + '+1 我也想要 <b>' + (s.votes_count || 0) + '</b></button></div>'
      + '</article>';
  }

  function renderSuggestions() {
    if (!state.suggestions.length) {
      el.sugList.innerHTML = '<p class="pd-comment-empty">还没有建议，来提第一条吧</p>';
      return;
    }
    el.sugList.innerHTML = state.suggestions.map(suggestionCard).join('');
  }

  el.sugList.addEventListener('click', async function (e) {
    var btn = e.target.closest ? e.target.closest('[data-vote]') : null;
    if (!btn) return;
    if (!logged) { location.href = loginHref; return; }
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      var d = await gzApi('/suggestions/' + btn.dataset.vote + '/vote', { method: 'POST', body: {} });
      var sid = parseInt(btn.dataset.vote, 10);
      state.suggestions.forEach(function (s) {
        if (s.id === sid) { s.voted = d.voted; s.votes_count = d.votes_count; }
      });
      state.suggestions.sort(function (a, b) {
        return (b.votes_count || 0) - (a.votes_count || 0) || b.id - a.id;
      });
      renderSuggestions();
      renderTabs();
    } catch (err) {
      btn.disabled = false;
      if (String(err.message || '').indexOf('登录') !== -1) { location.href = loginHref; return; }
      toast('操作失败：' + err.message);
    }
  });

  el.sugSubmit.addEventListener('click', async function () {
    if (!logged) { location.href = loginHref; return; }
    var title = el.sugTitle.value.trim();
    var content = el.sugContent.value.trim();
    if (title.length < 2) { el.sugTip.textContent = '标题至少 2 个字符'; el.sugTip.classList.remove('is-link'); return; }
    if (!content) { el.sugTip.textContent = '请填写建议内容'; return; }
    el.sugSubmit.disabled = true;
    var label = el.sugSubmit.textContent;
    el.sugSubmit.textContent = '提交中...';
    el.sugTip.classList.remove('is-link');
    try {
      await gzApi('/suggestions', {
        method: 'POST',
        body: { product_id: productId, title: title, content: content }
      });
      el.sugTitle.value = '';
      el.sugContent.value = '';
      el.sugTip.textContent = '建议已提交，等待商家回复';
      await loadSuggestions();
      renderTabs();
      toast('建议已提交');
    } catch (err) {
      if (String(err.message || '').indexOf('登录') !== -1) { location.href = loginHref; return; }
      el.sugTip.textContent = '提交失败：' + err.message;
    } finally {
      el.sugSubmit.disabled = !logged;
      el.sugSubmit.textContent = label;
    }
  });

  /* ---------- 评论转建议 ---------- */
  function openConvert(content) {
    state.pendingConvert = content;
    el.convertMask.classList.add('open');
    el.convertMask.setAttribute('aria-hidden', 'false');
  }
  function closeConvert() {
    el.convertMask.classList.remove('open');
    el.convertMask.setAttribute('aria-hidden', 'true');
  }
  el.convertCancel.addEventListener('click', closeConvert);
  el.convertMask.addEventListener('click', function (e) { if (e.target === el.convertMask) closeConvert(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && el.convertMask.classList.contains('open')) closeConvert();
  });
  el.convertOk.addEventListener('click', function () {
    var content = state.pendingConvert || '';
    closeConvert();
    setTab('suggestions');
    if (el.sugTitle && !el.sugTitle.disabled) {
      el.sugTitle.value = content.slice(0, 15);
      el.sugContent.value = content.slice(0, 500);
      try { el.sugTitle.focus({ preventScroll: true }); } catch (e2) { el.sugTitle.focus(); }
      el.panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast('已带入内容，补个标题就能提交');
    }
  });

  /* ---------- 发表评论 ---------- */
  el.submit.addEventListener('click', async function () {
    if (!logged) { location.href = loginHref; return; }
    var content = el.input.value.trim();
    if (!content) { el.tip.textContent = '评论内容不能为空'; el.input.focus(); return; }
    if (content.length > 500) { el.tip.textContent = '评论内容不能超过 500 字'; return; }
    el.submit.disabled = true;
    el.input.disabled = true;
    var label = el.submit.textContent;
    el.submit.textContent = '提交中...';
    el.tip.textContent = '';
    try {
      var d = await gzApi('/comments', {
        method: 'POST',
        body: {
          product_id: productId,
          content: content,
          rating: state.rating,
          images: collectImages()
        }
      });
      el.input.value = '';
      Array.prototype.forEach.call(el.imageList.querySelectorAll('.pd-img-url'), function (i) { i.value = ''; });
      imageRows();
      setRating(5);
      el.tip.textContent = d.is_verified
        ? '评论发表成功，已认证购买'
        : '评论发表成功（未检测到已完成的购买，标记为未认证购买）';
      await loadComments();
      // 评论里带「希望 / 建议 / 如果能」时，问要不要也发成建议
      if (/希望|建议|如果能/.test(content)) openConvert(content);
    } catch (err) {
      if (String(err.message || '').indexOf('登录') !== -1) { location.href = loginHref; return; }
      el.tip.textContent = '评论失败：' + err.message;
    } finally {
      el.submit.disabled = false;
      el.input.disabled = false;
      el.submit.textContent = label;
    }
  });

  /* ---------- 加载 ---------- */
  async function loadComments() {
    try {
      var d = await gzApi('/comments?product_id=' + encodeURIComponent(productId));
      state.items = (d && d.items) || [];
      state.featured = (d && d.featured) || [];
      state.pinned = (d && d.pinned) || null;
      state.isMerchant = !!(d && d.is_merchant);
      renderTabs();
      renderTab();
    } catch (err) {
      empty('评论加载失败：' + err.message);
    }
  }

  async function loadSuggestions() {
    try {
      var d = await gzApi('/suggestions?product_id=' + encodeURIComponent(productId));
      state.suggestions = (d && d.items) || [];
      renderTabs();
      if (state.tab === 'suggestions') renderSuggestions();
    } catch (err) {
      el.sugList.innerHTML = '<p class="pd-comment-empty">建议加载失败：' + esc(err.message) + '</p>';
    }
  }

  renderTab();
  loadComments();
  loadSuggestions();

  // 从订单页「去评价」跳过来（#review）：滚到评论区并聚焦输入框
  if (location.hash === '#review') {
    var section = document.getElementById('review');
    if (section) {
      setTimeout(function () {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (logged && el.input) {
          try { el.input.focus({ preventScroll: true }); } catch (e) { el.input.focus(); }
        }
      }, 240);
    }
  }

  if (logged) {
    gzApi('/auth/me').then(function (d) {
      if (!d || !d.user) {
        if (window.gzClearAuth) gzClearAuth();
        location.reload();
      }
    }).catch(function () {});
  }
})();
