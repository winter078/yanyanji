// /phone 入口的边缘注入：
// 1) black-translucent：内容伸到状态栈下方，视口给到 844
// 2) 干掉浅色桌面顶部那条 44% 深的 scrim。除了 CSS 关，再用脚本持续强制清除，
//    因为 App 切主题时很可能把它用 inline !important 又写回来（inline !important 压得过样式表）

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

const TOPFIX = `<style id="__fs_topfix">#phone-screen-root.desk-theme-light #page-home .desk-light-top-scrim{display:none !important;background:none !important;opacity:0 !important;}body::after{content:none !important;display:none !important;}</style>`;

const KILLSCRIM = `<script id="__fs_killscrim">(function(){
  function kill(){
    var list=document.getElementsByClassName('desk-light-top-scrim');
    for(var i=0;i<list.length;i++){
      try{
        var s=list[i];
        s.style.setProperty('display','none','important');
        s.style.setProperty('background','none','important');
        s.style.setProperty('opacity','0','important');
        s.style.setProperty('visibility','hidden','important');
      }catch(e){}
    }
  }
  function boot(){ kill(); setInterval(kill,600);
    var root=document.getElementById('phone-screen-root');
    if(root&&window.MutationObserver){ new MutationObserver(kill).observe(root,{attributes:true,attributeFilter:['class']}); }
    if(window.MutationObserver&&document.documentElement){ new MutationObserver(kill).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme','style']}); }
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
    html = html.replace('</body>', KILLSCRIM + '</body>');
  } else {
    html += KILLSCRIM;
  }

  const headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}
