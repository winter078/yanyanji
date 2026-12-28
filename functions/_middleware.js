// /phone 入口的边缘注入（最终版，不含任何探针）：
// 1) black-translucent：让内容伸到状态栈下方，视口给到 844
// 2) 干掉浅色桌面顶部那条 44% 深的 scrim（这才是“顶部带黑”的真相）

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

const TOPFIX = `<style id="__fs_topfix">#phone-screen-root.desk-theme-light #page-home .desk-light-top-scrim{display:none !important;background:none !important;}body::after{content:none !important;display:none !important;}</style>`;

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

  if (html.indexOf('apple-mobile-web-app-status-bar-style') === -1) {
    if (/<meta[^>]+name=["']viewport["'][^>]*>/i.test(html)) {
      html = html.replace(/(<meta[^>]+name=["']viewport["'][^>]*>)/i, function (m0) { return m0 + META; });
    } else if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/(<head[^>]*>)/i, function (m0) { return m0 + META; });
    }
  }

  if (html.indexOf('</head>') !== -1) {
    html = html.replace('</head>', TOPFIX + '</head>');
  } else {
    html = TOPFIX + html;
  }

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}
