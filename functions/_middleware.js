// /phone 注入：按 Apple 自己的说明修顶部状态栏
// 依据（WebKit Bugzilla 317153 官方回复）：black-translucent 已弃用，“清掉这个链，状态栏会自动取网页颜色”
// 依据（Bugzilla 325446 / iOS 26 色调机制）：状态栏颜色来自“贴边固定/粘滞元素的 background-color”；
// 若贴边层只有 background-image 没有 background-color，就回退成系统默认（深色模式下就是黑玻璃）
// 本页情况：壁纸挂在 body 的 background-image 上、没有给贴边层 background-color → 所以永远是黑玻璃
// 修复：把 html/body 的 background-color 设成当前主题的底色（浅色 #f7f8fa / 深色 #15171b），并随主题切换

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

const TINT = `<script id="__fs_tint">(function(){
  var LIGHT='#f7f8fa', DARK='#15171b';
  function pick(){
    var root=document.getElementById('phone-screen-root');
    var cls=(root&&root.className)||'';
    if(cls.indexOf('desk-theme-light')!==-1) return LIGHT;
    if(cls.indexOf('desk-theme-dark')!==-1) return DARK;
    return document.documentElement.classList.contains('dark')? DARK : LIGHT;
  }
  function apply(){
    var c=pick();
    try{ document.documentElement.style.setProperty('background-color', c, 'important'); }catch(e){}
    try{ if(document.body) document.body.style.setProperty('background-color', c, 'important'); }catch(e){}
  }
  function boot(){
    apply(); setInterval(apply,500);
    var root=document.getElementById('phone-screen-root');
    if(root&&window.MutationObserver){ new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:['class']}); }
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

  html = html.replace(/<meta[^>]+name=["']apple-mobile-web-app-status-bar-style["'][^>]*>/gi, '');
  if (/<meta[^>]+name=["']viewport["'][^>]*>/i.test(html)) {
    html = html.replace(/(<meta[^>]+name=["']viewport["'][^>]*>)/i, function (m0) { return m0 + META; });
  } else if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/(<head[^>]*>)/i, function (m0) { return m0 + META; });
  }

  html = html.replace(/<meta[^>]+name=["']color-scheme["'][^>]*>/gi, '');
  html = html.replace('<html lang="zh-CN" style="background:#f5f5f7;color-scheme:light">', '<html lang="zh-CN">');
  html = html.replace('<html lang="zh-CN" style="background:#15171b;color-scheme:dark">', '<html lang="zh-CN">');

  if (html.indexOf('</body>') !== -1) {
    html = html.replace('</body>', TINT + '</body>');
  } else {
    html += TINT;
  }

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}
