// /phone 注入：让“首帧”顶部就是浅色（静态 HTML，不靠 JS）
// 依据：绿带能被看到但换成浅色后变灰 → 顶部是系统层的半透明压暗（约 50%），它盖在页面之上
// 系统是按页面第一帧决定的：第一帧顶上灰 → 白字 + 压暗；对照页第一帧就是浅色 → 深色字 + 无压暗
// 所以这里把浅色顶带写进静态 HTML，首帧就存在

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

const FSTLIGHT = `<style id="__fs_first_light">html{background:#f7f8fa}body{background:#f7f8fa}</style>`;

const STATIC_BAND = `<div id="__fs_band_static" style="position:fixed;left:0;right:0;top:0;height:47px;background:#f7f8fa;z-index:2147483647;pointer-events:none;transform:translateZ(0)"></div>`;

const TOPFIX = `<style id="__fs_topfix">#phone-screen-root.desk-theme-light #page-home .desk-light-top-scrim{display:none !important;background:none !important;opacity:0 !important}#__mom_fade,#__mom_strip{display:none !important;opacity:0 !important}body::after{content:none !important;display:none !important}</style>`;

const NOSCHEME = `<script id="__fs_noscheme">(function(){
  function strip(){
    var list=document.querySelectorAll('meta[name="color-scheme"]');
    for(var i=0;i<list.length;i++){ try{list[i].parentNode.removeChild(list[i]);}catch(e){} }
    var h=document.documentElement;
    if(h&&h.style&&h.style.getPropertyValue('color-scheme')){ try{h.style.removeProperty('color-scheme');}catch(e){} }
  }
  strip();
  setInterval(strip,300);
  function boot(){ strip();
    if(window.MutationObserver){
      new MutationObserver(strip).observe(document.documentElement,{attributes:true,attributeFilter:['style','class']});
      if(document.head){ new MutationObserver(strip).observe(document.head,{childList:true,subtree:true}); }
    }
  }
  if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',boot);}else{boot();}
})();</script>`;

const KILLSCRIM = `<script id="__fs_killscrim">(function(){
  function kill(){
    var list=document.getElementsByClassName('desk-light-top-scrim');
    for(var i=0;i<list.length;i++){
      try{var s=list[i];s.style.setProperty('display','none','important');s.style.setProperty('background','none','important');s.style.setProperty('opacity','0','important');s.style.setProperty('visibility','hidden','important');}catch(e){}
    }
    ['__mom_fade','__mom_strip'].forEach(function(id){
      var e=document.getElementById(id);
      if(e){try{e.style.setProperty('display','none','important');e.style.setProperty('opacity','0','important');}catch(e2){}}
    });
    if(!document.body) return;
    var b=document.getElementById('__fs_band_static');
    if(b){ b.style.setProperty('display','block','important'); b.style.setProperty('background','#f7f8fa','important'); }
  }
  function boot(){ kill(); setInterval(kill,600); }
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
    html = html.replace(/(<head[^>]*>)/i, function (m0) { return m0 + FSTLIGHT; });
  }

  if (/<body[^>]*>/i.test(html)) {
    html = html.replace(/(<body[^>]*>)/i, function (m0) { return m0 + STATIC_BAND; });
  }

  if (html.indexOf('</head>') !== -1) {
    html = html.replace('</head>', TOPFIX + NOSCHEME + '</head>');
  } else {
    html = TOPFIX + NOSCHEME + html;
  }

  if (html.indexOf('</body>') !== -1) {
    html = html.replace('</body>', KILLSCRIM + '</body>');
  } else {
    html += KILLSCRIM;
  }

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}
