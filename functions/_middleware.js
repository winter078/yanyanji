// /phone 入口的边缘注入 —— 页头向百宝箱对齐 + 顶部浅色接光带 + 缓存探针

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

const TOPFIX = `<style id="__fs_topfix">#phone-screen-root.desk-theme-light #page-home .desk-light-top-scrim{display:none !important;background:none !important;opacity:0 !important}#__mom_fade,#__mom_strip{display:none !important;opacity:0 !important}body::after{content:none !important;display:none !important}#__fs_veil{display:none;position:fixed;left:0;right:0;top:0;height:96px;z-index:300;pointer-events:none;background:linear-gradient(180deg,#f7f8fa 0%,#f7f8fa 56%,rgba(247,248,250,.72) 78%,rgba(247,248,250,0) 100%)}#__fs_veil.on{display:block}#__fs_probe{position:fixed;left:0;right:0;top:70px;height:34px;line-height:34px;text-align:center;background:#ff00aa;color:#000;font:700 17px -apple-system,'PingFang SC',sans-serif;z-index:9999;pointer-events:none}</style>`;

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
  var veil=null,probe=null;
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
    if(!veil){ veil=document.getElementById('__fs_veil'); if(!veil){ veil=document.createElement('div'); veil.id='__fs_veil'; document.body.appendChild(veil); } }
    if(!probe){ probe=document.getElementById('__fs_probe'); if(!probe){ probe=document.createElement('div'); probe.id='__fs_probe'; probe.textContent='缓存探针 A'; document.body.appendChild(probe); } }
    var root=document.getElementById('phone-screen-root');
    var light=!!(root&&root.className&&root.className.indexOf('desk-theme-light')!==-1);
    if(veil){ if(light){veil.classList.add('on');} else {veil.classList.remove('on');} }
  }
  function boot(){ kill(); setInterval(kill,600);
    var root=document.getElementById('phone-screen-root');
    if(root&&window.MutationObserver){ new MutationObserver(kill).observe(root,{attributes:true,attributeFilter:['class']}); }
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
