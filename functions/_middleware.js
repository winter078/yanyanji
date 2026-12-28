// /phone 入口的边缘注入 —— 回到 844 满屏，并解决顶部虚黑
// 关键：百宝箱（同样 black-translucent、同样全屏）顶部是干净的，差别只在它没有声明“深色页面”。
// 我们页面第一行就写了 color-scheme:dark，iOS 就按深色页面处理：白字 + 顶上一片黑玻璃。
// 所以这里把页面底色声明统一成浅色，让系统给“浅色页面”那套（深字、不压黑）。

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

const TOPFIX = `<style id="__fs_topfix">#phone-screen-root.desk-theme-light #page-home .desk-light-top-scrim{display:none !important;background:none !important;opacity:0 !important}#__mom_fade,#__mom_strip{display:none !important;opacity:0 !important}body::after{content:none !important;display:none !important}</style>`;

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

  // 页面“深色声明”改成浅色（这是顶部那片黑玻璃的真正开关）
  html = html.replace('<meta name="color-scheme" content="dark" />', '<meta name="color-scheme" content="light" />');
  html = html.replace('<meta name="theme-color" content="#15171b" />', '<meta name="theme-color" content="#f5f5f7" />');
  html = html.replace('<html lang="zh-CN" style="background:#15171b;color-scheme:dark">',
    '<html lang="zh-CN" style="background:#f5f5f7;color-scheme:light">');

  if (html.indexOf('</head>') !== -1) {
    html = html.replace('</head>', TOPFIX + '</head>');
  } else {
    html = TOPFIX + html;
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
