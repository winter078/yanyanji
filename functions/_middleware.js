// /phone 入口的边缘注入：
// 1) 补回 black-translucent（iOS 主屏网页 App 靠这条才会把内容伸到状态栈下面）
// 2) 干掉浅色桌面上那条 44% 深的顶部 scrim（这才是“带黑”的真相），并清掉之前的临时诊断标签
// 正式版就这两条，不再保留探针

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

  // 1) 状态栈样式
  if (html.indexOf('apple-mobile-web-app-status-bar-style') === -1) {
    if (/<meta[^>]+name=["']viewport["'][^>]*>/i.test(html)) {
      html = html.replace(/(<meta[^>]+name=["']viewport["'][^>]*>)/i, function (m0) { return m0 + META; });
    } else if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/(<head[^>]*>)/i, function (m0) { return m0 + META; });
    }
  }

  // 2) 干掉顶部压黑渐变 + 清临时诊断标签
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
