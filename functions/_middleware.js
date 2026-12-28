// /phone 入口的边缘注入：给正式版补回 black-translucent
//
// 背景：iOS 主屏网页 App 只有声明了
//   <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
// 才会把整屏 844pt 交给页面（内容延伸到状态栈下方）；
// 没有这条，系统固定给“屏高−状态栏高”=797，底部 47pt 永远拿不到。
//
// 正式版 phone.html 是 869KB 的单文件，在仓库里改一行不方便，
// 所以先在边缘给 /phone 的 HTML 插一条 meta；之后重做 phone.html 时
// 应该直接写进文件本体，再删掉这个中间件。

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const p = url.pathname;

  // 其他路径（静态资源、/api/*）一律直接放行，不走任何多余処理
  if (p !== '/phone' && p !== '/phone.html') {
    return context.next();
  }

  const res = await context.next();
  if (!res || !res.ok) return res;

  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('text/html')) return res;

  let html = await res.text();
  if (!html.includes('apple-mobile-web-app-status-bar-style')) {
    const meta = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
    if (/<meta[^>]+name=["']viewport["'][^>]*>/i.test(html)) {
      html = html.replace(/(<meta[^>]+name=["']viewport["'][^>]*>)/i, '$1' + meta);
    } else if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/(<head[^>]*>)/i, '$1' + meta);
    }
  }

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}
