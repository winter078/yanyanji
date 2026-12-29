// /phone 注入：
// 1) html/body background-color 跟主题底色（iOS 取色 → 不再压黑玻璃）
// 2) 干掉 .desk-light-top-scrim：那条 48px 的深色渐变就定位在页面内容顶端（=安全区下面），
//    这就是「状态栏下面那条灰」的真正来源，不是壁纸。百宝箱没有这层，所以它干净。
// 3) 给所有 css 链接换版本号：以前 ?v= 是写死的，改了 CSS 她设备上永远是旧的（这也是多次“没变化”的原因）

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
const V = '20261229fs1';

const KILL = `<style id="__fs_killscrim">.desk-light-top-scrim{display:none!important;visibility:hidden!important;opacity:0!important}</style>`;

const TINT = `<script id="__fs_tint">(function(){
  var LIGHT='#f7f8fa', DARK='#15171b';
  function isLight(){
    var root=document.getElementById('phone-screen-root');
    var cls=(root&&root.className)||'';
    if(cls.indexOf('desk-theme-light')!==-1) return true;
    if(cls.indexOf('desk-theme-dark')!==-1) return false;
    return !document.documentElement.classList.contains('dark');
  }
  function apply(){
    var c=isLight()?LIGHT:DARK;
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
  if (p !== '/phone' && p !== '/phone.html') return context.next();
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

  // css / js 链接统一换版本号，绕开浏览器缓存
  html = html.replace(/(href|src)="((?:css|js)/[^"]+\.(?:css|js))(?:\?v=[^"]*)?"/g, function (m, attr, path) {
    return attr + '="' + path + '?v=' + V + '"';
  });

  if (html.indexOf('</head>') !== -1) html = html.replace('</head>', KILL + '</head>');
  if (html.indexOf('</body>') !== -1) html = html.replace('</body>', TINT + '</body>'); else html += TINT;

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}
