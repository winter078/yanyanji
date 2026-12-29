// /phone 注入：
// 1) html/body background-color 跟主题底色（让 iOS 取到颜色，从此不再压黑玻璃）
// 2) 顶部 0–104px 铺一层“浅色→透明”的接光，把壁纸图己身发灰的顶端接回页面底色（百宝箱是纯色底，所以干净）
// 2) 深色主题下不铺

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

const FIX = `<style id="__fs_top">#__fs_topveil{position:fixed;left:0;right:0;top:0;height:104px;z-index:2147483647;pointer-events:none;background:linear-gradient(180deg,#f7f8fa 0%,#f7f8fa 40%,rgba(247,248,250,.86) 62%,rgba(247,248,250,0) 100%);display:none}#__fs_topveil.on{display:block}</style><div id="__fs_topveil" class="on"></div>`;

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
    var light=isLight();
    var c=light?LIGHT:DARK;
    try{ document.documentElement.style.setProperty('background-color', c, 'important'); }catch(e){}
    try{ if(document.body) document.body.style.setProperty('background-color', c, 'important'); }catch(e){}
    var v=document.getElementById('__fs_topveil');
    if(v){ if(light){v.classList.add('on');} else {v.classList.remove('on');} }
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

  if (/<head[^>]*>/i.test(html)) {
    html = html.replace('</head>', FIX + '</head>');
  }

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
