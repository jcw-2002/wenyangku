/* 陶泥纹创数字平台 · 前端配置（可编辑）
 * 把后端 API 基址做成可配置，方便「同源托管」与「指向独立后端」两种部署。
 *
 * API_BASE 说明：
 *   1) 留空 ''  →  同源模式。后端直接托管本前端（如本地 uvicorn 跑在 8000），
 *      前端用相对地址 /api 调用，本地调试即开即用。
 *   2) 填主机地址 →  独立后端模式。把前端部署在任意静态托管（如 CloudStudio 静态站），
 *      而 API 跑在另一台能联网的 Python 主机，例如：
 *          window.GZ_CONFIG.API_BASE = 'https://api.your-host.com';
 *      后端需允许跨域（main.py 已设 allow_origins=['*']），无需改其他代码。
 */
window.GZ_CONFIG = {
  API_BASE: ''
};
