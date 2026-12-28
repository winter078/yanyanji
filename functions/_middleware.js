// /phone 入口的边缘注入：
// 1) 补回 black-translucent（iOS 主屏网页 App 靠这条才会把内容伸到状态栈下面）
// 2) 干掉浅色桌面上那条“压黑滤镜”（.desk-light-top-scrim，浅色壁纸下默认是 44% 深灰渐变）
// 3) 临时探针：顶部洋红标尺 + ih/vv/scr/cH/sH 数字，确认后删

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

const TOPFIX = `<style id="__fs_topfix">#phone-screen-root.desk-theme-light #page-home .desk-light-top-scrim{display:none !important;background:none !important;}</style>`;

const PROBE = `<script id="__fs_probe">(function () {
  function num(v) { return typeof v === 'number' ? Math.round(v) : -1; }
  function tick() {
    var d = document.getElementById('__fs_diag');
    if (!d) return;
    var vv = window.visualViewport;
    d.textContent = 'ih ' + num(window.innerHeight) + '  vv ' + num(vv && vv.height) +
      '  scr ' + num(window.screen.height) + '  cH ' + num(document.documentElement.clientHeight) +
      '  sH ' + num(document.documentElement.scrollHeight);
  }
  function boot() {
    if (!document.body) return;
    var d = document.createElement('div');
    d.id = '__fs_diag';
    d.style.cssText = 'position:fixed;left:8px;bottom:44px;z-index:2147483647;background:rgba(0,0,0,.78);color:#fff;font:600 11px/1.3 -apple-system,"PingFang SC",sans-serif;padding:4px 7px;border-radius:7px;pointer-events:none';
    document.body.appendChild(d);
    var m = document.createElement('div');
    m.style.cssText = 'position:fixed;left:0;top:0;right:0;height:6px;background:#ff00ff;z-index:2147483647;pointer-events:none';
    document.body.appendChild(m);
    tick();
    setInterval(tick, 800);
    window.addEventListener('resize', tick);
    window.addEventListener('orientationchange', tick);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();</script>`;

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const p = url.pathname;

  if (p !== '/phone' && p !== '/phone.html') {
    return context.next();
  }

  const res = await context.next();
  if (!res || !res.ok) return res;

  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('text/html')) return res;

  let html = await res.text();

  // 1) 状态栈样式
  if (html.indexOf('apple-mobile-web-app-status-bar-style') === -1) {
    if (/<meta[^>]+name=["']viewport["'][^>]*>/i.test(html)) {
      html = html.replace(/(<meta[^>]+name=["']viewport["'][^>]*>)/i, function (m0) { return m0 + META; });
    } else if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/(<head[^>]*>)/i, function (m0) { return m0 + META; });
    }
  }

  // 2) 干掉浅色桌面顶部那条压黑渐变
  if (html.indexOf('</head>') !== -1) {
    html = html.replace('</head>', TOPFIX + '</head>');
  } else {
    html = TOPFIX + html;
  }

  // 3) 探针
  if (html.indexOf('</body>') !== -1) {
    html = html.replace('</body>', PROBE + '</body>');
  } else {
    html += PROBE;
  }

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}
