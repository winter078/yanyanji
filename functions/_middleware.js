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
  // 编辑态的顶部一排按钮（组件/桌面/删页/新页/完成）会被状态栏顶住、右边还会被切，收进抽屉
  + 'body.ios-edit-mode .desktop-edit-toolbar{display:none!important}'
  // 图标上的 ✕ 挪进格子里面，别被网格/圆角切到；大组件再往里推一点，不压图片角
  + 'html.ios .ios-delete-badge{top:4px!important;left:4px!important;width:20px!important;height:20px!important;font-size:11px!important;line-height:1!important}'
  + 'html.ios .ios-app-card:not([class*="item-span-1"]) > .ios-delete-badge{top:10px!important;left:10px!important;width:22px!important;height:22px!important}'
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
  '    var a=im.indexOf("url(");',
  '    if(a>=0){',
  '      var b=im.indexOf(")",a+4);',
  '      if(b>a){',
  '        var q=im.slice(a+4,b).split(String.fromCharCode(34)).join("").split(String.fromCharCode(39)).join(""); ', // fs: url parse
  '        if(q) return q;',
  '      }',
  '    }',
  '  }',
  '  try{',
  '    var imgs=document.querySelectorAll("#page-home img, .phone-screen img");',
  '    var best="", bestA=0;',
  '    for(var j=0;j<imgs.length;j++){',
  '      var e=imgs[j]; var r=e.getBoundingClientRect();',
  '      var area=r.width*r.height;',
  '      var src=e.currentSrc||e.src||"";',
  '      if(src&&r.width>=200&&r.height>=200&&area>bestA){ best=src; bestA=area; }',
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
  '      var rr=0,gg=0,bb=0,n=0;',
  '      for(var i=0;i<d.length;i+=4){ rr+=d[i]; gg+=d[i+1]; bb+=d[i+2]; n++; }',
  '      if(n){ var c=[rr/n,gg/n,bb/n]; cache[url]=c; cb(c); }',
  '    }catch(e){}',
  '  };',
  '  im.onerror=function(){};',
  '  im.src=url;',
  '}',
  'function parseColor(c){',
  '  if(!c||c.indexOf("rgb")!==0) return null;',
  '  var l=c.indexOf("("), r=c.lastIndexOf(")");',
  '  if(l<0||r<0) return null;',
  '  var arr=c.slice(l+1,r).split(",");',
  '  if(arr.length<3) return null;',
  '  var a=arr.length>3?parseFloat(arr[3]):1;',
  '  if(a<0.85) return null;',
  '  return [parseFloat(arr[0]),parseFloat(arr[1]),parseFloat(arr[2])];',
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
  '        var cc=parseColor(getComputedStyle(el).backgroundColor||"");',
  '        if(cc) return cc;',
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

// 编辑态抽屉：把「加组件 / 加一页 / 删本页 / 完成」收进一张底部卡片，右上角只留一个 ⋯
const EDITUI = '<script id="__fs_editui">' + `
(function(){
if(window.__fsEditsheet)return; window.__fsEditsheet=true;
var BTN='display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 16px;border-radius:16px;margin-top:10px;font:600 15px/1.15 -apple-system,sans-serif;cursor:pointer';
function mk(t,id,css){var e=document.createElement(t);if(id)e.id=id;if(css)e.style.cssText=css;return e;}
function build(){
 if(document.getElementById('__fs_editfab'))return;
 var fab=mk('div','__fs_editfab','position:fixed;right:12px;top:calc(env(safe-area-inset-top,0px) + 10px);width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.82);-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6);border:.5px solid rgba(255,255,255,.95);box-shadow:0 6px 20px rgba(20,24,35,.2);display:none;align-items:center;justify-content:center;z-index:8999;font:700 17px/1 -apple-system,sans-serif;color:#17181c;letter-spacing:1px');
 fab.textContent='\u22ef';
 var mask=mk('div','__fs_editmask','position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(10,12,16,.26);z-index:9000;opacity:0;visibility:hidden;transition:opacity .2s;pointer-events:none');
 var sheet=mk('div','__fs_editsheet','position:fixed;left:12px;right:12px;bottom:0;z-index:9001;background:#ffffff;border-radius:26px 26px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px));box-shadow:0 -12px 44px rgba(20,24,35,.2);transform:translateY(112%);transition:transform .26s cubic-bezier(.22,1,.36,1);font-family:-apple-system,sans-serif;box-sizing:border-box');
 var head=mk('div','','display:flex;align-items:flex-start;justify-content:space-between;padding:4px 2px 8px');
 var tl=mk('div','','font:700 17px/1.2 -apple-system,sans-serif;color:#17181c');
 tl.textContent='\u684c\u9762\u8bbe\u7f6e';
 var sb=mk('div','','font:500 11px/1 -apple-system,sans-serif;color:#9aa1ad;margin-top:6px');
 sb.textContent='\u7f16\u8f91\u6a21\u5f0f \u00b7 \u957f\u6309\u56fe\u6807\u53ef\u62d6\u52a8';
 var lf=mk('div','');lf.appendChild(tl);lf.appendChild(sb);
 var x=mk('div','','width:30px;height:30px;border-radius:50%;background:#f2f3f6;color:#6b7280;display:flex;align-items:center;justify-content:center;font:400 15px/1 -apple-system,sans-serif;cursor:pointer');
 x.textContent='\u2715';
 x.onclick=function(){closeSheet();};
 head.appendChild(lf);head.appendChild(x);
 sheet.appendChild(head);
 function row(label,hint,primary,fn){
  var r=mk('div','',BTN+(primary?';background:#17181c;color:#ffffff':';background:#f4f5f8;color:#17181c'));
  var a=mk('span','');a.textContent=label;r.appendChild(a);
  if(hint){var b=mk('span','','font:500 11.5px/1 -apple-system,sans-serif;color:'+(primary?'rgba(255,255,255,.62)':'#9aa1ad'));b.textContent=hint;r.appendChild(b);}
  r.onclick=function(){try{if(fn)fn();}catch(e){}closeSheet();};
  return r;
 }
 sheet.appendChild(row('\u6dfb\u52a0\u7ec4\u4ef6','\u5c0f\u7ec4\u4ef6',false,function(){var i=window.getDesktopPageIndex?getDesktopPageIndex():0;if(window.openAddWidgetModal)openAddWidgetModal(i);}));
 sheet.appendChild(row('\u65b0\u589e\u4e00\u9875\u684c\u9762','\u5411\u53f3\u52a0',false,function(){if(window.addNewDesktopPage)addNewDesktopPage();}));
 sheet.appendChild(row('\u5220\u9664\u5f53\u524d\u9875','\u4ec5\u9650\u7a7a\u9875',false,function(){var i=window.getDesktopPageIndex?getDesktopPageIndex():0;if(window.deleteDesktopPage)deleteDesktopPage(i);}));
 sheet.appendChild(row('\u5b8c\u6210','\u9000\u51fa\u7f16\u8f91',true,function(){if(window.exitIosEditMode)exitIosEditMode();}));
 document.body.appendChild(mask);document.body.appendChild(sheet);document.body.appendChild(fab);
 var stop=function(e){ if(e&&e.stopPropagation) e.stopPropagation(); };
 [fab,sheet,mask].forEach(function(el){
  ['pointerdown','touchstart','mousedown','click'].forEach(function(t){ el.addEventListener(t,stop,false); });
 });
 fab.onclick=function(){openSheet();};
 mask.onclick=function(){closeSheet();};
}
function openSheet(){
 var m=document.getElementById('__fs_editmask'),s=document.getElementById('__fs_editsheet');
 if(!m||!s)return;
 m.style.visibility='visible';m.style.opacity='1';m.style.pointerEvents='auto';
 s.style.transform='translateY(0)';
}
function closeSheet(){
 var m=document.getElementById('__fs_editmask'),s=document.getElementById('__fs_editsheet');
 if(!m||!s)return;
 m.style.opacity='0';m.style.visibility='hidden';m.style.pointerEvents='none';
 s.style.transform='translateY(112%)';
}
function sync(){
 var f=document.getElementById('__fs_editfab'); if(!f)return;
 var on=document.body.classList.contains('ios-edit-mode');
 f.style.display=on?'flex':'none';
 if(!on)closeSheet();
}
function boot(){
 build(); sync();
 try{new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});}catch(e){}
 setInterval(sync,700);
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',boot);}else{boot();}
})();
` + '</scr'+'ipt>';

const HDR_PAD = ['.ios-setting-nav','.wechat-header','.wechat-main-header','.callapp-header','.hp-head','.xhs-topbar','.notes-topbar','.album-top','.la-head','.yanyan-header-bar','.moments-header','.rp-topbar','.vault-header','.watch-header','.cm-head','.is-topbar','.char-moments-header','.ig-profile-header','.fm-head','.rd-topbar','.mc-head','.mz-head','.butler-top','.wb-top','.po-topbar','.say-top'];
const HDR_MAR = {'.char-moments-header':'4px','.is-topbar':'6px','.notes-topbar':'2px','.vault-header':'2px','.cm-head':'5px','.fm-head':'11px','.rd-topbar':'14px','.watch-header':'1px','.mc-head':'9px','.wb-top':'25px','.po-topbar':'31px'};
const IG = '#page-moments[data-shell-skin="1"][data-shell-variant="ig"]';
const WX = '#page-wechat-main[data-shell-skin="1"][data-shell-variant="ig"]';
const WL = '#widget-add-center-modal';
const HDR = '<style id="__fs_hdr">'
  + 'html.ios .view-page:not(#page-home){padding-top:0!important}'
  + HDR_PAD.map(function (c) { return 'html.ios .view-page:not(#page-home) ' + c + '{padding-top:6px!important}'; }).join('')
  + 'html.ios .view-page:not(#page-home) .ig-profile-header{transform:translateY(-10px)!important}'
  + Object.keys(HDR_MAR).map(function (c) { return 'html.ios .view-page:not(#page-home) ' + c + '{margin-top:-' + HDR_MAR[c] + '!important}'; }).join('')
  + 'html.ios .games-header{padding-top:2px!important}'
  + 'html.ios #page-say .say-top{top:-37px!important}'
  // Chat 那套大标题外壳：标题 33px 太大，收小并压低头栏
  + 'html.ios ' + WX + ' .wechat-main-header{height:58px!important;min-height:58px!important;padding:6px 20px 8px!important}'
  + 'html.ios ' + WX + ' .wechat-main-title{font-size:24px!important;letter-spacing:-0.8px!important}'
  + 'html.ios ' + WX + ' .ig-add-btn,html.ios ' + WX + ' .ig-avatar-btn{width:30px!important;height:30px!important}'
  // Discover：封面回到原高 336（那张图是她的，不能动），只把封面到列表之间的空隙收紧
  + 'html.ios ' + IG + ' .moments-header{height:52px!important;min-height:52px!important;padding:6px 16px 6px!important}'
  + 'html.ios ' + IG + ' .moments-cover-container{height:336px!important;margin:0 0 40px!important}'
  + 'html.ios ' + IG + ' .moments-cover-bg{height:336px!important;border-radius:0 0 26px 26px!important}'
  + 'html.ios ' + IG + ' .moments-user-badge{bottom:-30px!important;right:18px!important}'
  + 'html.ios ' + IG + ' .moments-avatar-box{width:68px!important;height:68px!important;border-width:4px!important}'
  + 'html.ios ' + IG + ' .moments-user-name{font-size:25px!important}'
  + 'html.ios ' + IG + ' .ig-moments-bio{margin-top:2px!important}'
  + 'html.ios ' + IG + ' .moments-feed-wrap{padding-top:4px!important}'
  // 小组件库：改成跟抽屉一致的底部卡片（往上收、顶圆角、内容区可滚、不再大片空白）
  + 'html.ios ' + WL + '.widget-lib-mask{align-items:flex-end!important}'
  + 'html.ios ' + WL + ' .widget-lib-sheet{max-height:min(78vh,calc(100% - 88px))!important;margin-top:0!important;border-radius:24px 24px 0 0!important;border-bottom-left-radius:0!important;border-bottom-right-radius:0!important}'
  + 'html.ios ' + WL + ' .widget-lib-head{padding:16px 14px 12px!important;gap:8px!important;align-items:center!important}'
  + 'html.ios ' + WL + ' .widget-lib-head-actions{gap:6px!important;padding-top:0!important}'
  + 'html.ios ' + WL + ' .widget-lib-count{font-size:13px!important;min-width:0!important}'
  + 'html.ios ' + WL + ' .widget-lib-add{width:34px!important;height:34px!important;font-size:20px!important}'
  + 'html.ios ' + WL + ' .widget-lib-close{width:34px!important;height:34px!important;font-size:15px!important}'
  + 'html.ios ' + WL + ' .widget-lib-body{flex:1 1 auto!important;min-height:0!important;max-height:none!important;overflow-y:auto!important;padding-bottom:calc(20px + env(safe-area-inset-bottom,0px))!important}'
  + '</style>';

const V = '20261231fs45';

// 小组件库的缩略图：把 emoji 换成按类型画的迷你骨架，一眼能看出这个组件是什么排版
const WLPREV = '<style id="__fs_wlpv_css">' + [
  'html.ios .widget-select-item .widget-select-icon[data-fspv]{position:relative!important;display:block!important;flex:0 0 auto!important;padding:0!important;border-radius:12px!important;overflow:hidden!important;background:#ebedf2!important;color:transparent!important;font-size:0!important;line-height:0!important;box-shadow:inset 0 0 0 1px rgba(20,24,35,.06)!important}',
  'html.ios .widget-select-item .widget-select-icon[data-fspv] .fsvp{position:absolute!important;left:0!important;top:0!important;width:100%!important;height:100%!important;box-sizing:border-box!important;overflow:hidden!important}',
  '.fsvp .fsvb{display:block;background:#c3c9d5;border-radius:2px}',
  '.fsvp .fsvi{display:block;background:linear-gradient(150deg,#e6eaf1 0%,#d2d9e4 55%,#c1c9d6 100%)}',
  '.fsvp .fsvr{border-radius:50%}',
  '.fsvp .fsvs{display:flex;align-items:flex-end;gap:1.5px}',
  '.fsvp .fsvs i{display:block;width:2px;border-radius:1px;background:#c3c9d5}'
].join('') + '</style>' + '<script id="__fs_wlpv">' + [
  '(function(){',
  'if(window.__fsWlpv)return; window.__fsWlpv=true;',
  'var Q1=String.fromCharCode(39), Q2=String.fromCharCode(34);',
  'var S={};',
  'S["hero"]=' + Q1 + '<div class="fsvp" style="padding:5px 6px;text-align:center"><div class="fsvi fsvr" style="width:14px;height:14px;margin:0 auto"></div><div class="fsvb" style="width:58%;height:3px;margin:4px auto 0"></div><div class="fsvb" style="width:38%;height:3px;margin:3px auto 0;opacity:.62"></div><div style="width:44%;height:8px;border-radius:4px;background:#dfe4ec;margin:5px auto 0"></div></div>' + Q1 + ';',
  'S["photo-wide"]=' + Q1 + '<div class="fsvp"><div class="fsvi" style="position:absolute;left:0;top:0;width:100%;height:100%"></div><div style="position:absolute;left:7px;top:8px;width:26px;height:3px;border-radius:2px;background:rgba(255,255,255,.92)"></div><div style="position:absolute;left:7px;top:14px;width:16px;height:3px;border-radius:2px;background:rgba(255,255,255,.6)"></div><div style="position:absolute;right:9px;bottom:7px;width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:9px solid rgba(255,255,255,.72)"></div></div>' + Q1 + ';',
  'S["note"]=' + Q1 + '<div class="fsvp" style="padding:8px"><div class="fsvb" style="width:78%;height:3px"></div><div class="fsvb" style="width:60%;height:3px;margin-top:5px;opacity:.78"></div><div class="fsvb" style="width:70%;height:3px;margin-top:5px;opacity:.55"></div><div style="position:absolute;right:7px;bottom:7px;width:9px;height:9px;border-radius:3px;background:#e2e7ef"></div></div>' + Q1 + ';',
  'S["music"]=' + Q1 + '<div class="fsvp" style="padding:7px 7px 12px"><div class="fsvi" style="width:24px;height:24px;border-radius:7px"></div><div class="fsvb" style="width:44%;height:3px;margin-top:5px"></div><div class="fsvb" style="width:30%;height:3px;margin-top:4px;opacity:.6"></div><div class="fsvs" style="position:absolute;right:7px;top:7px"><i style="height:5px"></i><i style="height:9px"></i><i style="height:6px"></i><i style="height:11px"></i><i style="height:7px"></i></div><div style="position:absolute;left:7px;right:7px;bottom:6px;display:flex;justify-content:space-between"><div style="width:12px;height:3px;border-radius:2px;background:#dee3ea"></div><div style="width:12px;height:3px;border-radius:2px;background:#dee3ea"></div><div style="width:12px;height:3px;border-radius:2px;background:#dee3ea"></div></div></div>' + Q1 + ';',
  'S["countdown"]=' + Q1 + '<div class="fsvp" style="padding:7px"><div style="display:flex"><div class="fsvi fsvr" style="width:11px;height:11px"></div><div class="fsvi fsvr" style="width:11px;height:11px;margin-left:-3px;box-shadow:0 0 0 1.5px #ebedf2"></div></div><div class="fsvb" style="width:56%;height:9px;border-radius:3px;margin-top:6px;background:#b6becc"></div><div class="fsvb" style="width:42%;height:3px;margin-top:5px;opacity:.6"></div></div>' + Q1 + ';',
  'S["role"]=' + Q1 + '<div class="fsvp" style="padding:7px"><div style="display:flex;gap:5px;align-items:center"><div class="fsvi fsvr" style="width:15px;height:15px;flex:0 0 15px"></div><div style="flex:1"><div class="fsvb" style="width:86%;height:3px"></div><div class="fsvb" style="width:56%;height:3px;margin-top:4px;opacity:.65"></div></div></div><div class="fsvb" style="width:70%;height:3px;margin-top:6px;opacity:.5"></div><div style="width:34%;height:7px;border-radius:4px;background:#dfe4ec;margin-top:6px"></div></div>' + Q1 + ';',
  'S["chat"]=' + Q1 + '<div class="fsvp" style="padding:7px"><div style="width:70%;height:11px;border-radius:7px 7px 7px 2px;background:#dde2ea"></div><div style="width:58%;height:11px;border-radius:7px 7px 2px 7px;background:#2b2e35;margin:4px 0 0 auto"></div><div class="fsvb" style="width:36%;height:3px;margin-top:6px;opacity:.5"></div></div>' + Q1 + ';',
  'S["triptych"]=' + Q1 + '<div class="fsvp" style="padding:6px"><div style="display:flex;gap:3px;height:34px"><div class="fsvi" style="flex:1;border-radius:4px"></div><div class="fsvi" style="flex:1;border-radius:4px"></div><div class="fsvi" style="flex:1;border-radius:4px"></div></div><div class="fsvb" style="width:62%;height:3px;margin-top:6px;opacity:.55"></div></div>' + Q1 + ';',
  'S["days-cover"]=' + Q1 + '<div class="fsvp" style="padding:7px"><div class="fsvb" style="width:52%;height:13px;border-radius:3px;background:#b3bccb"></div><div class="fsvb" style="width:74%;height:3px;margin-top:6px;opacity:.6"></div><div class="fsvb" style="width:50%;height:3px;margin-top:4px;opacity:.42"></div></div>' + Q1 + ';',
  'S["photo-single"]=' + Q1 + '<div class="fsvp"><div class="fsvi" style="position:absolute;left:0;top:0;width:100%;height:100%"></div><div style="position:absolute;left:7px;bottom:7px;width:30px;height:4px;border-radius:2px;background:rgba(255,255,255,.85)"></div></div>' + Q1 + ';',
  'S["photo-pair"]=' + Q1 + '<div class="fsvp" style="padding:6px"><div style="display:flex;gap:3px;height:30px"><div class="fsvi" style="flex:1;border-radius:4px"></div><div class="fsvi" style="flex:1;border-radius:4px"></div></div><div class="fsvb" style="width:56%;height:3px;margin-top:6px;opacity:.55"></div></div>' + Q1 + ';',
  'function paint(it){',
  '  try{',
  '    if(it.getAttribute("data-fswp")==="1") return;',
  '    var oc=it.getAttribute("onclick")||"";',
  '    var a=oc.indexOf("insertWidgetToCurrentPage");',
  '    if(a<0) return;',
  '    var b=oc.indexOf(")", a+25);',
  '    if(b<0) return;',
  '    var k=oc.slice(a+26,b).split(Q1).join("").split(Q2).join("").split(" ").join("");',
  '    var html=S[k];',
  '    if(!html) return;',
  '    var icon=it.querySelector(".widget-select-icon");',
  '    if(!icon) return;',
  '    var wide=(k==="hero"||k==="photo-wide");',
  '    icon.style.setProperty("width",(wide?84:58)+"px","important");',
  '    icon.style.setProperty("height",(wide?44:58)+"px","important");',
  '    icon.innerHTML=html;',
  '    icon.setAttribute("data-fspv","1");',
  '    it.setAttribute("data-fswp","1");',
  '  }catch(e){}',
  '}',
  'function run(){',
  '  var items=document.querySelectorAll(".widget-select-item");',
  '  for(var i=0;i<items.length;i++) paint(items[i]);',
  '}',
  'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",run);}else{run();}',
  'setTimeout(run,120); setTimeout(run,600); setTimeout(run,1500); setTimeout(run,3000);',
  'var n=0,t=setInterval(function(){ run(); if(++n>12) clearInterval(t); },1000);',
  '})();',
  '</scr'+'ipt>'].join('');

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
  if (html.indexOf('</body>') !== -1) html = html.replace('</body>', GEOM + TINT + GAMESFIX + EDITUI + WLPREV + '</body>'); else html = html + GEOM + TINT + GAMESFIX + EDITUI + WLPREV;
  var headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
}
