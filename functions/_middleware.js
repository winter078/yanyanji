// /phone 入口的边缘注入：
// 1) black-translucent（让内容伸到状态栈下面，视口才给到 844）
// 2) 干掉浅色桌面顶部那条 44% 深的 scrim
// 3) 一次性标尺：顶 0 和 47 处各画一条 8px 纯白横条，用来分辨“剩下的灰”是在页面上方还是页面内

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

const TOPFIX = `<style id="__fs_topfix">#phone-screen-root.desk-theme-light #page-home .desk-light-top-scrim{display:none !important;background:none !important;}body::after{content:none !important;display:none !important;}</style>`;

const RULER = `<script id="__fs_ruler">(function(){
  function boot(){
    if(!document.body) return;
    var a=document.createElement('div');
    a.style.cssText='position:fixed;left:0;top:0;right:0;height:8px;background:#fff;z-index:2147483647;pointer-events:none';
    var b=document.createElement('div');
    b.style.cssText='position:fixed;left:0;top:47px;right:0;height:8px;background:#fff;z-index:2147483647;pointer-events:none';
    document.body.appendChild(a);document.body.appendChild(b);
  }
  if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',boot);}else{boot();}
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

  if (html.indexOf('</body>') !== -1) {
    html = html.replace('</body>', RULER + '</body>');
  } else {
    html += RULER;
  }

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}
