/* 陶泥纹创数字平台 · 前端通用工具：鉴权与后端 API 调用
   同时被 index.html 与 detail.html 引入。所有函数挂在 window 上，跨文件可用。 */
(function () {
  const AUTH_KEY = 'gz_user';

  window.gzGetAuth = function () {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); }
    catch (e) { return null; }
  };
  // 登录态变化广播：页面内其它模块（商家入口 / 购物车角标等）监听后立即刷新
  function broadcastAuth(loggedIn) {
    try {
      window.dispatchEvent(new CustomEvent('gz:auth', { detail: { loggedIn: !!loggedIn } }));
    } catch (e) { /* 极老浏览器不支持 CustomEvent，忽略 */ }
  }

  window.gzSetAuth = function (d) { localStorage.setItem(AUTH_KEY, JSON.stringify(d)); broadcastAuth(true); };
  window.gzClearAuth = function () { localStorage.removeItem(AUTH_KEY); broadcastAuth(false); };
  window.gzToken = function () { const a = window.gzGetAuth(); return a && a.token ? a.token : ''; };

  // 可配置后端基址：默认同源（后端托管前端）；独立部署时由 config.js 指定主机
  const GZ_API_BASE = (window.GZ_CONFIG && window.GZ_CONFIG.API_BASE) || '';

  // 统一请求封装：自动带 token、解析 JSON、抛出后端错误
  window.gzApi = async function (path, opts) {
    opts = opts || {};
    const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    const t = window.gzToken();
    if (t) headers['Authorization'] = 'Bearer ' + t;
    const init = { method: opts.method || 'GET', headers: headers };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
    const res = await fetch(GZ_API_BASE + '/api' + path, init);
    let data = null;
    try { data = await res.json(); } catch (e) { /* 可能无响应体 */ }
    if (!res.ok) {
      const msg = (data && (data.detail || data.msg)) || ('请求失败 (' + res.status + ')');
      throw new Error(msg);
    }
    return data;
  };

  // 图片上传：走 multipart，不能用 gzApi 的 JSON 封装。返回 { ok, url: '/uploads/xxx' }
  window.gzUpload = async function (file) {
    if (!file) throw new Error('请选择图片');
    const fd = new FormData();
    fd.append('file', file);
    const headers = {};
    const t = window.gzToken();
    if (t) headers['Authorization'] = 'Bearer ' + t;
    const res = await fetch(GZ_API_BASE + '/api/upload', { method: 'POST', headers: headers, body: fd });
    let data = null;
    try { data = await res.json(); } catch (e) { /* 可能无响应体 */ }
    if (!res.ok) {
      const msg = (data && (data.detail || data.msg)) || ('上传失败 (' + res.status + ')');
      throw new Error(msg);
    }
    return data;
  };

  // 分 → 元，去掉多余的 0：4550 → '45.5'，13000 → '130'
  window.gzMoney = function (cents) {
    const n = Number(cents) || 0;
    return (n / 100).toFixed(2).replace(/\.?0+$/, '') || '0';
  };

  // 极简前置提示（各页共用，样式见 styles.css 的 .gz-toast）
  let toastEl = null, toastTimer = null;
  window.gzToast = function (msg, ms) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'gz-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    // 触发重绘后再加 show，保证连续调用也有动画
    void toastEl.offsetWidth;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 2400);
  };
})();
