// /phone 注入：
// 目标：iPhone 主屏图标打开时，顶部那块和页面连成一片，不漏壁纸、不叠灰层；
// 以及各 App 页头栏高度统一（返回键都落在同一条线上）。
//   0) 状态栏声明恢复为 black-translucent（全屏 844）：这是“添加到主桌面那一刻”一次的，
//      声明成 default 会让新图标装成 797（状态栏单独占一条，永远顶不到最上面）。
//   1) 顶部取色跟着当前页面：桌面采样壁纸顶行，App 页/媒体页一律采样页面里靠顶的实际底色
//   2) 关掉页面自绘的 .desk-light-top-scrim（顶部那条深色渐变）
//   3) 内容区 top 锁 0（桌面满屏 844），App 页再让 47 避开状态栏
//   4) 顶部那 47 由 #__fs_satbar 遮条填色（颜色=桌面取壁纸、页面取 58px 处实际底色）
//   5) 例外：抖音页整页满铺（top 0），只把 .dy-top 头栏下让 47，并隐藏遮条
//   6) 所有 App 页的页面顶部内边距归零、头栏内边距统一 6px（个别带补偿），
//      让返回键落在状态栏下 6px 同一条线上（HDR 样式块）
//   7) 几何再用内联 !important 钉一遍（GEOM），并持续纠偏
//   8) 桌面图标区一律 overflow:hidden，不许内部滑、每次进桌面 scrollTop 归 0；
//      桌面这页整页也不许滑/弹（和 21:52 她认可的那版一致）
//   9) 实测 env(safe-area-inset-top)=0（797 半屏窗口）时，不再额外让 47、不画遮条、拿掉 44 垫层
//  10) 自检小字已撤（VER 块保留但不注入）
//  11) 取色不许回读 html/body 自身的底色（会把自己上一次的结果吃回去，锁成白条）：
//      多档 y 采样 + 跳过 html/body + 取不到就用 data-theme/class 判深浅；
//      BOOTBG 也认 data-theme，不再只认 class dark
//  12) 桌面顶部一律先按“桌面自己那套深浅”垫上底色（浅色壁纸就是浅色），
//      再用壁纸顶行的真实颜色覆盖；壁纸既可能是 background-image、也可能是 img 图层，两种都认。
//      决不允许出现“壁纸是浅色、顶上一条是黑”的那种情况

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
const BOOTBG = '<style id="__fs_bootbg">html{background:#f5f5f7}html.dark,html[data-theme="dark"],html[data-desk-theme="dark"]{background:#15171b}html[data-theme="light"],html[data-desk-theme="light"]{background:#f5f5f7}</style>';
const KILL = '<style id="__fs_killscrim">'
  + '.desk-light-top-scrim{display:none!important;visibility:hidden!important;opacity:0!important}'
  + 'html.ios #page-home .ios-dynamic-grid{overflow:hidden!important;overscroll-behavior:none!important;touch-action:pan-x!important;padding-bottom:0!important;scrollbar-width:none}'
  + 'html.ios #page-home .ios-dynamic-grid::-webkit-scrollbar{width:0;height:0;display:none}'
  + 'html,body{overscroll-behavior:none!important}'
  + 'html.ios .view-container{top:0!important}'
  + 'html.ios.sb-native .view-container{top:0!important}'
  + 'html.ios.fs-def .desktop-status-bar{display:none!important;height:0!important;flex:0 0 0px!important}'
  + 'html.ios.fs-def #__fs_satbar{display:none!important}'
  + 'html.ios.fs-def .view-page:not(#page-home):not(#page-douyin){top:0!important}'
  + 'html.ios.fs-def #page-douyin .dy-top{padding-top:0!important}'
  + 'html.ios .view-page:not(#page-home):not(#page-douyin){top:max(env(safe-area-inset-top,0px),47px)!important}'
  + 'html.ios #page-douyin{top:0!important}'
  + 'html.ios #page-douyin .dy-top{padding-top:max(env(safe-area-inset-top,0px),47px)!important;height:auto!important;box-sizing:border-box!important}'
  + 'html.ios .phone-screen{background-size:100% var(--mom-screen-h,844px)!important;background-position:center top!important}'
  + 'html.ios .home-dock-bar{margin-bottom:max(env(safe-area-inset-bottom,0px),20px)!important}'
  + '</style>';

const GEOM = '<script id="__fs_geom">' + [
  '(function(){',
  'if(window.__fsGeom)return; window.__fsGeom=true;',
  'var busy=false;',
  'function fix(){',
  '  if(busy) return; busy=true;',
  '  try{',
  '    var vc=document.querySelector(".view-container");',
  '    if(vc&&vc.style.getPropertyValue("top")!=="0") vc.style.setProperty("top","0","important");',
  '    var de=document.documentElement;',
  '    var ios=de.classList.contains("ios")||de.classList.contains("standalone");',
  '    var satTop=-1; try{ var pr=document.getElementById("__fs_satprobe"); if(!pr){ pr=document.createElement("div"); pr.id="__fs_satprobe"; pr.style.cssText="position:fixed;left:0;top:0;width:1px;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none"; de.appendChild(pr); } satTop=pr.offsetHeight; }catch(e){}',
  '    var def=(satTop>=0&&satTop<20);',
  '    try{ if(def&&!de.classList.contains("fs-def")) de.classList.add("fs-def"); if(!def&&de.classList.contains("fs-def")) de.classList.remove("fs-def"); }catch(e){}',
  '    var onHome=false; try{ var hm=document.getElementById("page-home"); onHome=!!(hm&&hm.classList.contains("active")); }catch(e){}',
  '    try{ if(onHome){ de.style.setProperty("overflow","hidden","important"); if(document.body) document.body.style.setProperty("overflow","hidden","important"); } else { de.style.removeProperty("overflow"); if(document.body) document.body.style.removeProperty("overflow"); } }catch(e){}',
  '    try{ if(onHome){ var gg=document.querySelector("#page-home .ios-dynamic-grid"); if(gg){ if(gg.style.getPropertyValue("overflow")!=="hidden") gg.style.setProperty("overflow","hidden","important"); if(gg.scrollTop!==0) gg.scrollTop=0; if(gg.scrollLeft!==0) gg.scrollLeft=0; } } }catch(e){}',
  '    var pages=document.querySelectorAll(".view-page");',
  '    for(var i=0;i<pages.length;i++){',
  '      var p=pages[i];',
  '      if(p.id==="page-home"){ if(p.style.getPropertyValue("padding-top")!=="0") p.style.setProperty("padding-top","0","important"); continue; }',
  '      var want=(ios&&!def&&p.id!=="page-douyin")?"47px":"0";',
  '      if(p.style.getPropertyValue("top")!==want) p.style.setProperty("top",want,"important");',
  '    }',
  '  }catch(e){}',
  '  busy=false;',
  '}',
  'fix();',
  'setTimeout(fix,80); setTimeout(fix,300); setTimeout(fix,800); setTimeout(fix,1600); setTimeout(fix,3000);',
  'document.addEventListener("DOMContentLoaded",fix);',
  'window.addEventListener("load",fix);',
  'window.addEventListener("resize",fix);',
  'try{ new MutationObserver(function(){ setTimeout(fix,0); }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["class","style"]}); }catch(e){}',
  'setInterval(fix,700);',
  '})();',
  '</scr'+'ipt>'].join('');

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
  'function themeFallback(){',
  '  try{',
  '    var de=document.documentElement;',
  '    var dt=(de.getAttribute("data-theme")||de.getAttribute("data-desk-theme")||de.getAttribute("data-mode")||"").toLowerCase();',
  '    if(dt.indexOf("dark")!==-1) return DARK;',
  '    if(dt.indexOf("light")!==-1) return LIGHT;',
  '    if(de.classList.contains("dark")) return DARK;',
  '  }catch(e){}',
  '  return isLight()?LIGHT:DARK;',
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
  'function setPs(c){',
  '  try{var ps=document.getElementById("phone-screen-root"); if(ps) ps.style.setProperty("background-color",hex(c),"important");}catch(e){}',
  '}',
  'function wallpaperUrl(){',
  '  var cands=[document.getElementById("phone-screen-root")];',
  '  try{var all=document.querySelectorAll(".view-page.active, #page-home, #chat-wallpaper-bg"); for(var i=0;i<all.length;i++) cands.push(all[i]);}catch(e){}',
  '  for(var k=0;k<cands.length;k++){',
  '    var el=cands[k]; if(!el) continue;',
  '    var im=getComputedStyle(el).backgroundImage||"";',
  '    var m=/url\(([^)]+)\)/.exec(im);',
  '    if(m&&m[1]){ var q=m[1].split(String.fromCharCode(34)).join("").split(String.fromCharCode(39)).join(""); if(q) return q; }',
  '  }',
  '  try{',
  '    var imgs=document.querySelectorAll("#page-home img, .phone-screen img, [class*=wall] img");',
  '    var best="", bestA=0;',
  '    for(var j=0;j<imgs.length;j++){',
  '      var e=imgs[j]; var r=e.getBoundingClientRect();',
  '      var a=r.width*r.height;',
  '      var src=e.currentSrc||e.src||"";',
  '      if(src&&r.width>=200&&r.height>=200&&a>bestA){ best=src; bestA=a; }',
  '    }',
  '    if(best) return best;',
  '  }catch(e){}',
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
  '    var de=document.documentElement, bd=document.body;',
  '    var ys=[58,92,120,160];',
  '    for(var q=0;q<ys.length;q++){',
  '      var y=Math.round(Math.min(ys[q], window.innerHeight-2));',
  '      var el=document.elementFromPoint(Math.round(window.innerWidth/2), y);',
  '      var g=0;',
  '      while(el&&el!==de&&el!==bd&&g++<14){',
  '        var c=getComputedStyle(el).backgroundColor||"";',
  '        var m=/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(c);',
  '        if(m&&(!m[4]||parseFloat(m[4])>=0.85)){',
  '          return [+m[1],+m[2],+m[3]];',
  '        }',
  '        el=el.parentElement;',
  '      }',
  '    }',
  '  }catch(e){}',
  '  return null;',
  '}',
  'function deskPaint(c){',
  '  setTop(c); setPs(c);',
  '  var b=bar(); if(b){ b.style.display="block"; b.style.background=hex(c); }',
  '}',
  'function apply(){',
  '  var theme=themeFallback();',
  '  var home=document.getElementById("page-home");',
  '  if(home&&home.classList.contains("active")){',
  '    var desk=isLight()?LIGHT:DARK;',
  '    var u=wallpaperUrl();',
  '    deskPaint(desk);',
  '    if(u){',
  '      var cu=cache[u];',
  '      if(cu){ deskPaint(cu); return; }',
  '      sampleImage(u,function(c){ var act=document.getElementById("page-home"); if(act&&act.classList.contains("active")) deskPaint(c); });',
  '    }',
  '    return;',
  '  }',
  '  var act=document.querySelector(".view-page.active");',
  '  var id=act?act.id:"";',
  '  if(id&&FULL.indexOf(id)!==-1){ var bf=bar(); if(bf) bf.style.display="none"; setTop(sampleTop()||theme); return; }',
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

const HDR_PAD = ['.ios-setting-nav','.wechat-header','.wechat-main-header','.callapp-header','.hp-head','.xhs-topbar','.notes-topbar','.album-top','.la-head','.yanyan-header-bar','.moments-header','.rp-topbar','.vault-header','.watch-header','.cm-head','.is-topbar','.char-moments-header','.ig-profile-header','.fm-head','.rd-topbar','.mc-head','.mz-head','.butler-top','.wb-top','.po-topbar','.say-top'];
const HDR_MAR = {'.char-moments-header':'4px','.is-topbar':'6px','.notes-topbar':'2px','.vault-header':'2px','.cm-head':'5px','.fm-head':'11px','.rd-topbar':'14px','.watch-header':'1px','.mc-head':'9px','.wb-top':'25px','.po-topbar':'31px'};
// 统一各 App 页的头栏高度：页面自身不再留顶部内边距，头栏内边距统一 6px（个别页再补一点偏移），
// 这样所有页的返回键都落在同一条线上（状态栏下 6px），不再有的高有的低。
const HDR = '<style id="__fs_hdr">'
  + 'html.ios .view-page:not(#page-home){padding-top:0!important}'
  + HDR_PAD.map(function (c) { return 'html.ios .view-page:not(#page-home) ' + c + '{padding-top:6px!important}'; }).join('')
  + 'html.ios .view-page:not(#page-home) .ig-profile-header{transform:translateY(-10px)!important}'
  + Object.keys(HDR_MAR).map(function (c) { return 'html.ios .view-page:not(#page-home) ' + c + '{margin-top:-' + HDR_MAR[c] + '!important}'; }).join('')
  + 'html.ios .games-header{padding-top:2px!important}'
  + 'html.ios #page-say .say-top{top:-37px!important}'
  + '</style>';

const VER = '<script id="__fs_ver">' + [
  '(function(){',
  'function put(){',
  '  var old=document.getElementById("__fs_verbadge"); if(old) old.parentNode.removeChild(old);',
  '  var vc=document.querySelector(".view-container");',
  '  var ps=document.getElementById("phone-screen-root");',
  '  var t="fs34 ih"+window.innerHeight+" sat"+(function(){try{var p=document.createElement("div");p.style.cssText="position:fixed;left:0;top:0;height:env(safe-area-inset-top,0px);width:1px;visibility:hidden";document.documentElement.appendChild(p);var h=p.offsetHeight;p.remove();return h;}catch(e){return -1;}})()+" vc"+Math.round(parseFloat(getComputedStyle(vc).top)||0)+" ps"+Math.round(parseFloat(getComputedStyle(ps).paddingTop)||0)+" "+document.documentElement.className;',
  '  var d=document.createElement("div"); d.id="__fs_verbadge"; d.textContent=t;',
  '  d.style.cssText="position:fixed;left:4px;bottom:3px;z-index:99999;font:9px/1 -apple-system,sans-serif;color:rgba(128,128,128,.75);pointer-events:none";',
  '  (document.body||document.documentElement).appendChild(d);',
  '}',
  'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",put);}else{put();}',
  'setTimeout(put,1200);',
  '})();',
  '</scr'+'ipt>'].join('');

const V = '20261230fs34';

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

  // 状态栏声明统一为 black-translucent（全屏）：拿掉原来的声明，换成全屏声明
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

  if (html.indexOf('</head>') !== -1) html = html.replace('</head>', BOOTBG + KILL + HDR + '</head>');
  if (html.indexOf('</body>') !== -1) html = html.replace('</body>', GEOM + TINT + GAMESFIX + '</body>'); else html = html + GEOM + TINT + GAMESFIX;

  var headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
}
