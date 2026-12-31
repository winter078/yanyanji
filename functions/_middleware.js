// /phone 注入：桌面顶上不许盖色（让壁纸铺到屏顶），App 页顶上用遮条填色。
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
  '  window.__fsLastImg=im;',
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
  '  var b=bar(); if(b){ b.style.display="none"; }',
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
const HDR = '<style id="__fs_hdr">'
  + 'html.ios .view-page:not(#page-home){padding-top:0!important}'
  + HDR_PAD.map(function (c) { return 'html.ios .view-page:not(#page-home) ' + c + '{padding-top:6px!important}'; }).join('')
  + 'html.ios .view-page:not(#page-home) .ig-profile-header{transform:translateY(-10px)!important}'
  + Object.keys(HDR_MAR).map(function (c) { return 'html.ios .view-page:not(#page-home) ' + c + '{margin-top:-' + HDR_MAR[c] + '!important}'; }).join('')
  + 'html.ios .games-header{padding-top:2px!important}'
  + 'html.ios #page-say .say-top{top:-37px!important}'
  // Chat 那套大标题外壳：标题 33px 太大，把列表挤到下面了，收小并压低头栏
  + 'html.ios #page-wechat-main[data-shell-skin="1"][data-shell-variant="ig"] .wechat-main-header{height:58px!important;min-height:58px!important;padding:6px 20px 8px!important}'
  + 'html.ios #page-wechat-main[data-shell-skin="1"][data-shell-variant="ig"] .wechat-main-title{font-size:24px!important;letter-spacing:-0.8px!important}'
  + 'html.ios #page-wechat-main[data-shell-skin="1"][data-shell-variant="ig"] .ig-add-btn,html.ios #page-wechat-main[data-shell-skin="1"][data-shell-variant="ig"] .ig-avatar-btn{width:30px!important;height:30px!important}'
  // Discover：封面 336 太高，吞掉大半屏，砍到 176；头栏回到 52
  + 'html.ios #page-moments[data-shell-skin="1"][data-shell-variant="ig"] .moments-header{height:52px!important;min-height:52px!important;padding:6px 16px 6px!important}'
  + 'html.ios #page-moments[data-shell-skin="1"][data-shell-variant="ig"] .moments-cover-container{height:176px!important;margin:0 0 54px!important}'
  + 'html.ios #page-moments[data-shell-skin="1"][data-shell-variant="ig"] .moments-cover-bg{height:176px!important;border-radius:0 0 22px 22px!important}'
  + 'html.ios #page-moments[data-shell-skin="1"][data-shell-variant="ig"] .moments-user-badge{bottom:-26px!important;right:16px!important}'
  + 'html.ios #page-moments[data-shell-skin="1"][data-shell-variant="ig"] .moments-avatar-box{width:56px!important;height:56px!important;border-width:3px!important}'
  + 'html.ios #page-moments[data-shell-skin="1"][data-shell-variant="ig"] .moments-user-name{font-size:20px!important}'
  + 'html.ios #page-moments[data-shell-skin="1"][data-shell-variant="ig"] .ig-moments-bio{margin-top:6px!important}'
  + 'html.ios #page-moments[data-shell-skin="1"][data-shell-variant="ig"] .moments-feed-wrap{padding-top:8px!important}'
  + '</style>';

const VER = '<script id="__fs_ver">' + [
  '(function(){',
  'function put(){',
  '  var old=document.getElementById("__fs_verbadge"); if(old) old.parentNode.removeChild(old);',
  '  var vc=document.querySelector(".view-container");',
  '  var ps=document.getElementById("phone-screen-root");',
  '  var t="fs37 ih"+window.innerHeight+" sat"+(function(){try{var p=document.createElement("div");p.style.cssText="position:fixed;left:0;top:0;height:env(safe-area-inset-top,0px);width:1px;visibility:hidden";document.documentElement.appendChild(p);var h=p.offsetHeight;p.remove();return h;}catch(e){return -1;}})()+" vc"+Math.round(parseFloat(getComputedStyle(vc).top)||0)+" ps"+Math.round(parseFloat(getComputedStyle(ps).paddingTop)||0)+" "+document.documentElement.className;',
  '  var d=document.createElement("div"); d.id="__fs_verbadge"; d.textContent=t;',
  '  d.style.cssText="position:fixed;left:4px;bottom:3px;z-index:99999;font:9px/1 -apple-system,sans-serif;color:rgba(128,128,128,.75);pointer-events:none";',
  '  (document.body||document.documentElement).appendChild(d);',
  '}',
  'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",put);}else{put();}',
  'setTimeout(put,1200);',
  '})();',
  '</scr'+'ipt>'].join('');

const V = '20261230fs37';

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
  html = html.replace(/<meta[^>]+name=["']apple-mobile-web-app-status-bar-style["'][^>]*>/gi, '');
  if (html.indexOf('name="viewport"') !== -1) {
    html = html.replace(/(<meta[^>]+name=["']viewport["'][^>]*>)/i, function (m0) { return m0 + META; });
  } else {
    html = html.replace(/(<head[^>]*>)/i, function (m0) { return m0 + META; });
  }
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
