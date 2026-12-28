// /phone 入口的边缘注入（回退到 844 方案，并多灭两处隐藏渐隐层）
// 1) black-translucent：内容伸到状态栈下方，视口 844（底部不出黑带）
// 2) 灭掉浅色桌面顶部那条 44% scrim
// 3) 灭掉 App 自己的两条顶部渐隐（__mom_fade / __mom_strip），它们会在视口不匹配时现身成一条渐变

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
