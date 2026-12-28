// /phone 入口的边缘注入（方案 B：系统默认状态栈样式，顶部只留系统浅玻璃，不再叠黑）

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="default">';

const TOPFIX = `<style id="__fs_topfix">#phone-screen-root.desk-theme-light #page-home .desk-light-top-scrim{display:none !important;background:none !important;opacity:0 !important;}body::after{content:none !important;display:none !important;}html{height:100% !important;}html body{min-height:100% !important;}</style>`;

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

  // 1) 状态栈样式：统一成 default（避免有些版本的 black-translucent 在页内又叠一层黑玻璃）
  html = html.replace(/<meta[^>]+name=["']apple-mobile-web-app-status-bar-style["'][^>]*>/gi, '');
  if (/<meta[^>]+name=["']viewport["'][^>]*>/i.test(html)) {
    html = html.replace(/(<meta[^>]+name=["']viewport["'][^>]*>)/i, function (m0) { return m0 + META; });
  } else if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/(<head[^>]*>)/i, function (m0) { return m0 + META; });
  }

  // 2) 壁纸高度改为取当前实际视口高（default 样式下 innerHeight 会小于 screen.height）
  html = html.split('Math.round(window.screen.height || 844)')
    .join('Math.min(Math.round(window.screen.height || 844), Math.round(window.innerHeight || 844))');

  // 3) 启动时声明成浅色，让系统给浅玻璃
  html = html.replace('<meta name="theme-color" content="#15171b" />', '<meta name="theme-color" content="#f5f5f7" />');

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
