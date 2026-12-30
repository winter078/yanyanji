// /phone 注入：
// 目标：iPhone 主屏图标打开时，顶部那块和页面连成一片，不漏壁纸、不叠灰层。
// 方案（状态栏改实色模式，让顶部 47pt 由页面给色，而不是系统在半透明白底上再压渐变）：
//   1) status-bar-style 统一为 default
//   2) 顶部取色跟着当前页面：桌面采样壁纸顶行，App 页/媒体页一律采样页面里靠顶的实际底色
//      （以前媒体页固定回主题色，浅色主题下会在深色媒体页顶上留一条白边）
//   3) 关掉页面自绘的 .desk-light-top-scrim（顶部那条深色渐变）
//   4) 内容区 top 锁 0：真机实测 ih844（满屏），状态栏盖在最上面 47 上，
//      页面自己按 sat47 把内容下移 47 只剩 797，四行图标就会被挤掉。锁 0 后 844 能整块装下。
//      （不要再动 #page-home 的 padding，之前多给 20px 就又把最后一行挤下去）
//   5) App 页（.view-page）单独再让 47：桌面满屏，但 App 页的头栏（返回键）必须落在状态栏下面，
//      否则设置/控制台/外观这些页的返回键会被状态栏盖住。
//   6) 顶部那 47 由 #__fs_satbar 这条独立遮条填色（颜色=页面里 58px 处的实际底色），
//      不改 .phone-screen 的底色/壁纸，避免和桌面壁纸、主题渐变打架。
//   7) 例外：抖音页整页满铺（top 0，视频铺到顶），只把 .dy-top 头栏下让 47，并隐藏遮条。
//   8) 壁纸和页面元素都不动，不存在“盖一层色上去”。

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="default">';
const BOOTBG = '<style id="__fs_bootbg">html{background:#f5f5f7}html.dark{background:#15171b}</style>';
const KILL = '<style id="__fs_killscrim">'
  + '.desk-light-top-scrim{display:none!important;visibility:hidden!important;opacity:0!important}'
  + 'html.ios .view-container{top:0!important}'
  + 'html.ios.sb-native .view-container{top:0!important}'
  + 'html.ios .view-page:not(#page-home):not(#page-douyin){top:max(env(safe-area-inset-top,0px),47px)!important}'
  + 'html.ios #page-douyin{top:0!important}'
  + 'html.ios #page-douyin .dy-top{padding-top:max(env(safe-area-inset-top,0px),47px)!important;height:auto!important;box-sizing:border-box!important}'
  + 'html.ios .phone-screen{background-size:100% var(--mom-screen-h,844px)!important;background-position:center top!important}'
  + 'html.ios .home-dock-bar{margin-bottom:max(env(safe-area-inset-bottom,0px),20px)!important}'
  + '</style>';

const MEDIA = '"page-douyin","page-xhs","page-watch","page-gallery-photos","page-comic","page-reader"';

const TINT = '<script id="__fs_tint">' + [
  '(function(){',
  'var LIGHT=[247,248,250], DARK=[21,23,27];',
  'var MEDIA=[' + MEDIA + '];',
  'var FULL=["page-douyin"];',
  'var cache={};',
  'function isLight(){',
  '  var root=document.getElementById("phone-screen-root");',
  '  var cls=(root&&root.className)||"";',
  '  if(cls.indexOf("desk-theme-light")!==-1) return true;',
  '  if(cls.indexOf("desk-theme-dark")!==-1) return false;',
  '  return !document.documentElement.classList.contains("dark");',
  '}',
  'function hex(c){',
  '  var f=function(v){v=Math.max(0,Math.min(255,Math.round(v)));return (v<16?"0":"")+v.toString(16);};',
  '  return "#"+f(c[0])+f(c[1])+f(c[2]);',
  '}',
  'function setTop(c){',
  '  var h=hex(c);',
  '  try{var m=document.querySelector("meta[name=theme-color]"); if(!m){m=document.createElement("meta");m.setAttribute("name","theme-color");document.head.appendChild(m);} m.setAttribute("content",h);}catch(e){}',
  '  try{document.documentElement.style.setProperty("background-color",h,"important");}catch(e){}',
  '  try{if(document.body)document.body.style.setProperty("background-color",h,"important");}catch(e){}',
  '}',
  'function wallpaperUrl(){',
  '  var cands=[document.getElementById("phone-screen-root")];',
  '  try{var all=document.querySelectorAll(".view-page.active, #page-home, #chat-wallpaper-bg"); for(var i=0;i<all.length;i++) cands.push(all[i]);}catch(e){}',
  '  for(var k=0;k<cands.length;k++){',
  '    var el=cands[k]; if(!el) continue;',
  '    var im=getComputedStyle(el).backgroundImage||"";',
  '    var m=/url\\(([^)]+)\\)/.exec(im);',
  '    if(m&&m[1]){ var q=m[1].split(String.fromCharCode(34)).join("").split(String.fromCharCode(39)).join(""); if(q) return q; }',
  '  }',
  '  return "";',
  '}',
  'function sampleImage(url,cb){',
  '  if(cache[url]){cb(cache[url]);return;}',
  '  var im=new Image();',
  '  im.onload=function(){',
  '    try{',
  '      var w=im.width,h=im.height;',
  '      var rows=Math.max(4,Math.round(h*0.012));',
  '      var cw=Math.min(w,180);',
  '      var cv=document.createElement("canvas"); cv.width=cw; cv.height=rows;',
  '      var g=cv.getContext("2d");',
  '      g.drawImage(im,0,0,w,rows,0,0,cw,rows);',
  '      var d=g.getImageData(0,0,cw,rows).data;',
  '      var r=0,gg=0,b=0,n=0;',
  '      for(var i=0;i<d.length;i+=4){ r+=d[i]; gg+=d[i+1]; b+=d[i+2]; n++; }',
  '      if(n){ var c=[r/n,gg/n,b/n]; cache[url]=c; cb(c); }',
  '    }catch(e){}',
  '  };',
  '  im.onerror=function(){};',
  '  im.src=url;',
  '}',
  'function sampleTop(){',
  '  try{',
  '    var x=Math.round(window.innerWidth/2);',
  '    var y=Math.round(Math.min(58, window.innerHeight-2));',
  '    var el=document.elementFromPoint(x,y);',
  '    var g=0;',
  '    while(el&&el!==document.documentElement&&g++<14){',
  '      var c=getComputedStyle(el).backgroundColor||"";',
  '      var m=/^rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/.exec(c);',
  '      if(m&&(!m[4]||parseFloat(m[4])>=0.85)){',
  '        var r=+m[1],gg=+m[2],b=+m[3];',
  '        return [r,gg,b];',
  '      }',
  '      el=el.parentElement;',
  '    }',
  '  }catch(e){}',
  '  return null;',
  '}',
  'function apply(){',
  '  var theme=isLight()?LIGHT:DARK;',
  '  var home=document.getElementById("page-home");',
  '  if(home&&home.classList.contains("active")){',
  '    var bh=bar(); if(bh) bh.style.display="none";',
  '    var u=wallpaperUrl();',
  '    if(u){ sampleImage(u,function(c){ var act=document.getElementById("page-home"); if(act&&act.classList.contains("active")) setTop(c); }); if(cache[u]) setTop(cache[u]); return; }',
  '    setTop(theme);',
  '    return;',
  '  }',
  '  var act=document.querySelector(".view-page.active");',
  '  var id=act?act.id:"";',
  '  if(id&&FULL.indexOf(id)!==-1){ var bf=bar(); if(bf) bf.style.display="none"; setTop(sampleTop()||DARK); return; }',
  '  if(id&&MEDIA.indexOf(id)!==-1){ var cm=sampleTop()||theme; setTop(cm); var b1=bar(); if(b1){b1.style.display="block";b1.style.background=hex(cm);} return; }',
  '  var c2=sampleTop()||theme; setTop(c2); var b2=bar(); if(b2){b2.style.display=id?"block":"none"; b2.style.background=hex(c2);}',
  '}',
  'function bar(){',
  '  var b=document.getElementById("__fs_satbar");',
  '  if(!b&&document.body){ b=document.createElement("div"); b.id="__fs_satbar"; b.style.cssText="position:fixed;left:0;right:0;top:0;height:47px;pointer-events:none;z-index:6;display:none"; document.body.appendChild(b); }',
  '  return b;',
  '}',
  'function boot(){apply();setInterval(apply,500);}',
  'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",boot);}else{boot();}',
  '})();',
  '</scr'+'ipt>'
].join('');

// 游戏中心是懒加载模块：桌面卡片先 openPage('page-games')，模块下载完再回切一次，
// 但没人调 GamesApp.open()，所以 #games-root 一直是空的（白屏 + “正在打开…”）。
// 这里在页面切到 page-games 且 root 为空时，等 GamesApp 就绪后补一次 open()。
const GAMESFIX = '<script id="__fs_gamesfix">' + [
  '(function(){',
  'if(window.__fsGamesFix)return; window.__fsGamesFix=true;',
  'var pending=false,tries=0;',
  'function loop(){',
  '  var a=document.querySelector(".view-page.active");',
  '  var id=a?a.id:"";',
  '  if(id!=="page-games"){pending=false;return;}',
  '  if(!pending){pending=true;tries=0;}',
  '  tries++;',
  '  var root=document.getElementById("games-root");',
  '  if(!root)return;',
  '  if((root.innerHTML||"").trim()!==""){pending=false;return;}',
  '  var G=window.GamesApp;',
  '  if(G&&typeof G.open==="function"){pending=false;try{G.open({context:"desktop"});}catch(e){}return;}',
  '  if(tries>150)pending=false;',
  '}',
  'setInterval(loop,120);',
  '})();',
  '</scr'+'ipt>'].join('');

const V = '20261230fs17';

function bustCss(html) {
  return html.replace(/(href=")(css\/[^"]+\.css)(\?v=[^"]*)?(")/g, function (m, a, path, q, z) {
    return a + path + '?v=' + V + z;
  });
}

export async function onRequest(context) {
  var url = new URL(context.request.url);
  var p = url.pathname;
  if (p !== '/phone' && p !== '/phone.html') return context.next();
  var res = await context.next();
  if (!res || !res.ok) return res;
  var ct = res.headers.get('content-type') || '';
  if (ct.indexOf('text/html') === -1) return res;
  var html = await res.text();

  // status-bar-style 统一成 default（实色模式）：状态栏那块由页面给色，系统不再额外压渐变遮罩
  html = html.replace(/<meta[^>]+name=["']apple-mobile-web-app-status-bar-style["'][^>]*>/gi, '');
  if (html.indexOf('name="viewport"') !== -1) {
    html = html.replace(/(<meta[^>]+name=["']viewport["'][^>]*>)/i, function (m0) { return m0 + META; });
  } else {
    html = html.replace(/(<head[^>]*>)/i, function (m0) { return m0 + META; });
  }

  // color-scheme 会让 iOS 在状态栏上压一层材质，去掉；底色改由脚本按页面取
  html = html.replace(/<meta[^>]+name=["']color-scheme["'][^>]*>/gi, '');
  html = html.replace('<html lang="zh-CN" style="background:#f5f5f7;color-scheme:light">', '<html lang="zh-CN">');
  html = html.replace('<html lang="zh-CN" style="background:#15171b;color-scheme:dark">', '<html lang="zh-CN">');

  html = html.replace(/<meta[^>]+name=["']theme-color["'][^>]*>/gi, '');
  html = bustCss(html);

  if (html.indexOf('</head>') !== -1) html = html.replace('</head>', BOOTBG + KILL + '</head>');
  if (html.indexOf('</body>') !== -1) html = html.replace('</body>', TINT + GAMESFIX + '</body>'); else html = html + TINT + GAMESFIX;

  var headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
}
