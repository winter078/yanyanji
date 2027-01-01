import { WLPREV } from './_wlpv.js';
import { BUILD } from './_ver.js';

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
  + '#__mom_strip{background-image:none!important;background-color:transparent!important}#__mom_fade,#__momNoGradient{display:none!important}'
  + 'body.ios-edit-mode .desktop-edit-toolbar{display:none!important}'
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
  '        var q=im.slice(a+4,b).split(String.fromCharCode(34)).join("").split(String.fromCharCode(39)).join("");',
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

const WALLFIT = '<script id="__fs_wallfit">' + `
(function(){
 if(window.__fsWallfit) return; window.__fsWallfit=true;
 function num(x){ var v=parseFloat(x); return isNaN(v)?0:v; }
 function fix(){
   try{
     var list=document.querySelectorAll('#phone-screen-root,#page-home,#page-home *,#page-home img,.device-wrapper img,.phone-screen img');
     for(var i=0;i<list.length;i++){
       var e=list[i]; if(!e || !e.getBoundingClientRect) continue;
       var r=e.getBoundingClientRect();
       if(r.width < window.innerWidth*0.9 || r.height < window.innerHeight*0.5) continue;
       var cs=getComputedStyle(e); var bi=cs.backgroundImage;
       if(!bi || bi==='none' || bi.indexOf('url(')<0) continue;
       var sz=cs.backgroundSize||''; if(sz.indexOf('px')<0) continue;
       var parts=sz.split(' '); var h=parts.length>1?parts[1]:parts[0];
       if(h.indexOf('px')<0) continue;
       var hv=num(h);
       if(hv>0 && hv < r.height-2){ e.style.setProperty('background-size','100% 100%','important'); }
     }
   }catch(e0){}
 }
 fix();
 window.addEventListener('resize',fix);
 document.addEventListener('visibilitychange',fix);
 setTimeout(fix,600); setTimeout(fix,1500); setTimeout(fix,3000);
 var n=0; var t=setInterval(function(){ if(document.visibilityState!=='visible') return; fix(); if(++n>20) clearInterval(t); },1200);
})();
` + '</scr' + 'ipt>';

const GAPFILL = '<script id="__fs_gapfill">' + `
(function(){
 if(window.__fsGapFill) return; window.__fsGapFill=true;
 function urlOf(el){ var bi=''; try{ bi=getComputedStyle(el).backgroundImage||''; }catch(e){ return ''; }
   var a=bi.indexOf('url('); if(a<0) return '';
   var b=bi.indexOf(')',a+4); if(b<=a) return '';
   return bi.slice(a+4,b).split('"').join('').split("'").join(''); }
 function findWall(H){
   var all=document.querySelectorAll('div,section,main,body');
   var best=null;
   for(var i=0;i<all.length;i++){ var el=all[i];
     if(!el||!el.getBoundingClientRect) continue;
     var r=el.getBoundingClientRect();
     if(r.width < window.innerWidth*0.9) continue;
     if(r.bottom < H*0.5 || r.bottom > H-6) continue;
     var u=urlOf(el); if(!u) continue;
     var cn=(el.className&&(''+el.className))||'';
     var pref=(el.id==='phone-screen-root')?2:((el.id==='page-home'||cn.indexOf('phone-screen')>=0)?1:0);
     var score=r.bottom*10+pref*100;
     if(!best||score>best.score) best={el:el,r:r,u:u,score:score,bottom:r.bottom};
   }
   return best;
 }
 function pxNums(sz){ var m=/([0-9.]+)px/g,out=[],t; while((t=m.exec(sz))) out.push(parseFloat(t[1])); return out; }
 function paint(){
   try{
     var H=window.innerHeight;
     var box=document.getElementById('__fs_gapband');
     var w=findWall(H);
     if(!w){ if(box) box.style.display='none'; return; }
     var bottom=Math.round(w.bottom), gap=Math.round(H-bottom);
     if(gap<=6){ if(box) box.style.display='none'; return; }
     if(!box){ box=document.createElement('div'); box.id='__fs_gapband'; document.body.appendChild(box); }
     var cs=getComputedStyle(w.el), sz=cs.backgroundSize||'', pos=cs.backgroundPosition||'';
     var nums=pxNums(sz), imgH=H, shifted=(pos.indexOf('bottom')>=0);
     if(nums.length && sz.indexOf('cover')<0 && sz.indexOf('contain')<0) imgH=nums[nums.length-1];
     box.style.cssText='position:fixed;left:0;right:0;top:'+bottom+'px;height:'+gap+'px;pointer-events:none;z-index:1;'
       +'background-repeat:no-repeat;display:block;'
       +'background-image:url("'+w.u+'");'
       +'background-size:100% '+imgH+'px;'
       +'background-position:center -'+(shifted?Math.max(0,imgH-H):bottom)+'px;';
   }catch(e){}
 }
 paint(); setTimeout(paint,700); setTimeout(paint,1800); setTimeout(paint,3500);
 window.addEventListener('resize',paint);
 document.addEventListener('visibilitychange',paint);
 var n=0,t=setInterval(function(){ if(document.visibilityState!=='visible')return; paint(); if(++n>40) clearInterval(t); },1200);
})();
` + '</scr' + 'ipt>';

const FITGRID = '<script id="__fs_fitgrid">' + `
(function(){
 if(window.__fsFitGrid) return; window.__fsFitGrid=true;
 function px(v){ var n=parseFloat(v); return isNaN(n)?0:n; }
 function dockTop(){ var d=document.querySelector('.home-dock-bar'); if(!d) return 0;
   var r=d.getBoundingClientRect(); return r.height? r.top : 0; }
 function rowsOf(g){
   var tops=[];
   for(var i=0;i<g.children.length;i++){ var r=g.children[i].getBoundingClientRect();
     if(!r.height) continue; var t=Math.round(r.top);
     var seen=false; for(var j=0;j<tops.length;j++){ if(Math.abs(tops[j]-t)<3){seen=true;break;} }
     if(!seen) tops.push(t); }
   return tops.length;
 }
 function fit(g){
   if(!g || !g.getBoundingClientRect) return;
   try{
     g.style.removeProperty('row-gap'); g.style.removeProperty('padding-top'); g.style.removeProperty('padding-bottom'); g.style.removeProperty('min-height');
     g.removeAttribute('data-fsfitted');
     var need=g.scrollHeight-g.clientHeight;
     if(need<=4) return;
     var cs=getComputedStyle(g);
     var gap0=px(cs.rowGap);
     var n=rowsOf(g); var gaps=Math.max(1,n-1);
     if(gap0>6){
       var gapN=Math.max(6, gap0-Math.ceil(need/gaps));
       if(gapN<gap0){ g.style.setProperty('row-gap', gapN+'px','important'); need=g.scrollHeight-g.clientHeight; }
     }
     if(need>4){
       g.style.setProperty('padding-bottom','0px','important');
       g.style.setProperty('padding-top','2px','important');
       need=g.scrollHeight-g.clientHeight;
     }
     if(need>4){
       var kids=g.children;
       for(var q=0;q<kids.length;q++){ kids[q].style.setProperty('margin-top','0px','important'); kids[q].style.setProperty('margin-bottom','0px','important'); }
       need=g.scrollHeight-g.clientHeight;
     }
     if(need<=4){ g.setAttribute('data-fsfitted','1'); return; }
     var dt=dockTop(); if(dt>0){
       var r=g.getBoundingClientRect();
       var avail=Math.max(0, dt-4-r.top);
       var grow=Math.min(need, Math.max(0, avail-r.height));
       if(grow>2){
         g.style.setProperty('min-height', Math.round(r.height+grow)+'px','important');
         var p=g.parentElement;
         if(p){ var pr=p.getBoundingClientRect();
           if(pr.height && pr.height < r.height+grow){ p.style.setProperty('min-height', Math.round(r.height+grow)+'px','important'); } }
         need=g.scrollHeight-g.clientHeight;
       }
     }
     if(need<=4) g.setAttribute('data-fsfitted','1');
   }catch(e){}
 }
 function run(){
   var host=document.getElementById('page-home'); if(!host) return;
   var grids=host.querySelectorAll('.ios-dynamic-grid');
   for(var i=0;i<grids.length;i++){ fit(grids[i]); }
 }
 run();
 setTimeout(run,900); setTimeout(run,2200); setTimeout(run,4000);
 window.addEventListener('resize',run);
 document.addEventListener('visibilitychange',run);
 var n=0,t=setInterval(function(){ if(document.visibilityState!=='visible')return; if(n>7){clearInterval(t);return;} run(); n++; },1600);
})();
` + '</scr' + 'ipt>';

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
  + 'html.ios ' + WX + ' .wechat-main-header{height:58px!important;min-height:58px!important;padding:6px 20px 8px!important}'
  + 'html.ios ' + WX + ' .wechat-main-title{font-size:24px!important;letter-spacing:-0.8px!important}'
  + 'html.ios ' + WX + ' .ig-add-btn,html.ios ' + WX + ' .ig-avatar-btn{width:30px!important;height:30px!important}'
  + 'html.ios ' + IG + ' .moments-header{height:52px!important;min-height:52px!important;padding:6px 16px 6px!important}'
  + 'html.ios ' + IG + ' .moments-cover-container{height:336px!important;margin:0 0 40px!important}'
  + 'html.ios ' + IG + ' .moments-cover-bg{height:336px!important;border-radius:0 0 26px 26px!important}'
  + 'html.ios ' + IG + ' .moments-user-badge{bottom:-30px!important;right:18px!important}'
  + 'html.ios ' + IG + ' .moments-avatar-box{width:68px!important;height:68px!important;border-width:4px!important}'
  + 'html.ios ' + IG + ' .moments-user-name{font-size:25px!important}'
  + 'html.ios ' + IG + ' .ig-moments-bio{margin-top:2px!important}'
  + 'html.ios ' + IG + ' .moments-feed-wrap{padding-top:4px!important}'
  + 'html.ios ' + WL + '.widget-lib-mask{align-items:flex-end!important}'
  + 'html.ios ' + WL + ' .widget-lib-sheet{max-height:min(78vh,calc(100% - 88px))!important;margin-top:0!important;border-radius:24px 24px 0 0!important;border-bottom-left-radius:0!important;border-bottom-right-radius:0!important}'
  + 'html.ios ' + WL + ' .widget-lib-head{padding:16px 14px 12px!important;gap:8px!important;align-items:center!important}'
  + 'html.ios ' + WL + ' .widget-lib-head-actions{gap:6px!important;padding-top:0!important}'
  + 'html.ios ' + WL + ' .widget-lib-count{font-size:13px!important;min-width:0!important}'
  + 'html.ios ' + WL + ' .widget-lib-add{width:34px!important;height:34px!important;font-size:20px!important}'
  + 'html.ios ' + WL + ' .widget-lib-close{width:34px!important;height:34px!important;font-size:15px!important}'
  + 'html.ios ' + WL + ' .widget-lib-body{flex:1 1 auto!important;min-height:0!important;max-height:none!important;overflow-y:auto!important;padding-bottom:calc(20px + env(safe-area-inset-bottom,0px))!important}'
  + '</style>';

const V = '20270101fs50';

/* 只给“本次真的改过”的样式换版本。
   以前是统一把 69 个样式表都改成 V，等于每发一次版就让整站样式全量重下，
   打开小手机要等好几秒——这才是“好卡”的根。以后改哪个文件，只往这张表里加那一行。 */
const CSS_BUMP = {
  'css/douyin.css': V
};

function bustCss(html) {
  return html.replace(/(href=")(css\/[^"?]+\.css)(\?v=[^"]*)?(")/g, function (m, a, path, q, z) {
    var v = CSS_BUMP[path];
    if (!v) return m;                 /* 没动过的样式保持原有版本号，别让它重下 */
    return a + path + '?v=' + v + z;
  });
}

/* 只在某个 App 里才用到的样式：先按 print 下载，不进首屏的样式计算，
   等桌面画完再统一转 all。文件名没列进来的（桌面/全局样式）一律不动。 */
const LAZY_CSS = {
  'css/wechat.css': 1, 'css/douyin.css': 1, 'css/reader.css': 1,
  'css/music.css': 1, 'css/music-app.css': 1, 'css/say.css': 1,
  'css/call.css': 1, 'css/call-app.css': 1,
  'css/intimate-space.css': 1, 'css/pc-intimate.css': 1,
  'css/games.css': 1, 'css/games-drawtogether.css': 1, 'css/games-social.css': 1, 'css/games-twentq.css': 1,
  'css/xhs.css': 1, 'css/forum.css': 1, 'css/theater.css': 1, 'css/comic.css': 1,
  'css/watch.css': 1, 'css/album.css': 1, 'css/moments.css': 1, 'css/app-store.css': 1,
  'css/health.css': 1, 'css/ledger.css': 1, 'css/ledger-app.css': 1, 'css/eat.css': 1,
  'css/archive.css': 1, 'css/contacts.css': 1, 'css/help-center.css': 1,
  'css/chat-appearance.css': 1, 'css/chat-settings.css': 1,
  'css/chat-code.css': 1, 'css/chat-markdown.css': 1,
  'css/voice-input.css': 1, 'css/voice-note.css': 1,
  'css/xinsheng-preset.css': 1, 'css/image-crop.css': 1, 'css/avatar-vault.css': 1,
  'css/butler.css': 1
};

function deferCss(html) {
  return html.replace(/<link[^>]+href="(css\/[^"?]+\.css)(\?v=[^"]*)?"[^>]*>/g, function (m, path) {
    if (!LAZY_CSS[path] && path.indexOf('css/skin-') !== 0) return m;
    if (/\bmedia=/.test(m) || /\bdata-defercss=/.test(m)) return m;
    return m.replace(/\s*\/?>$/, ' media="print" data-defercss="1">');
  });
}

/* 桌面画完一帧后，再把延后的样式表转回 all：首屏不被它们卡住，App 点开时样式也已经到位 */
const DEFER_CSS = '<script>(function(){function go(){var ls=document.querySelectorAll("link[data-defercss]");for(var i=0;i<ls.length;i++){try{ls[i].media="all"}catch(e){}}}'
  + 'if(window.requestIdleCallback){requestIdleCallback(go,{timeout:3000})}else{setTimeout(go,1800)}})();<\/script>';

// 内容哈希（同步 FNV-1a，不依赖 WebCrypto）：返回带双引号的 etag 值
function etagOf(s) {
  var q = String.fromCharCode(34);
  var h = 2166136261;
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return q + s.length.toString(16) + '-' + ('0000000' + h.toString(16)).slice(-8) + q;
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
  html = html.replace(/window\.__BUILD__\s*=\s*"[^"]*"/, 'window.__BUILD__="' + BUILD + '"');
  html = bustCss(html);
  html = deferCss(html);
  if (html.indexOf('</head>') !== -1) html = html.replace('</head>', BOOTBG + KILL + HDR + '</head>');
  if (html.indexOf('</body>') !== -1) html = html.replace('</body>', GEOM + TINT + GAMESFIX + EDITUI + WLPREV + WALLFIT + GAPFILL + FITGRID + DEFER_CSS + '</body>'); else html = html + GEOM + TINT + GAMESFIX + EDITUI + WLPREV + WALLFIT + GAPFILL + FITGRID + DEFER_CSS;
  var headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('cache-control', 'no-cache, must-revalidate');
  var etag = etagOf(html);
  headers.set('etag', etag);
  var inm = context.request.headers.get('if-none-match') || '';
  if (inm.indexOf(etag) !== -1) {
    var h304 = new Headers();
    h304.set('etag', etag);
    h304.set('cache-control', 'no-cache, must-revalidate');
    h304.set('x-fs-shell', '304');
    return new Response(null, { status: 304, headers: h304 });
  }
  return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
}
