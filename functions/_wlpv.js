import { FSW } from './_fsw.js';
// 组件库：两列预览卡；每个预览框严格按该组件在桌面上的真实宽高比复刻（390 屏实测）
const CSS = '<style id="__fs_wlpv_css">' + [
  '#widget-add-center-modal .widget-lib-list{display:grid!important;grid-template-columns:1fr 1fr!important;gap:10px!important}',
  '#widget-add-center-modal .widget-select-item{display:grid!important;grid-template-columns:1fr auto auto!important;grid-template-areas:"i i i" "n s a"!important;gap:8px 6px!important;align-items:center!important;padding:8px!important;background:#ffffff!important;border-radius:18px!important;box-shadow:0 1px 3px rgba(20,24,35,.07)!important}',
  '#widget-add-center-modal .widget-select-item[data-wide="1"]{grid-column:span 2!important}',
  '#widget-add-center-modal .widget-select-icon{grid-area:i!important;width:100%!important;height:auto!important;border-radius:14px!important;overflow:hidden!important;position:relative!important;background:#f1f2f5!important;display:block!important;padding:0!important;font-size:0!important;line-height:0!important;box-shadow:none!important;border:none!important}',
  '#widget-add-center-modal .widget-select-info{grid-area:n!important;min-width:0!important;display:block!important}',
  '#widget-add-center-modal .widget-select-name{font:600 12.5px/1.3 -apple-system,sans-serif!important;color:#17181c!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}',
  '#widget-add-center-modal .widget-select-desc{display:none!important}',
  '#widget-add-center-modal .widget-select-span{grid-area:s!important;margin:0!important;padding:0!important;background:none!important;font:500 10.5px/1 -apple-system,sans-serif!important;color:#9aa1ad!important;flex:0 0 auto!important}',
  '#widget-add-center-modal .widget-select-item[data-wide="0"] .widget-select-span{display:none!important}',
  '#widget-add-center-modal .widget-select-item::after{grid-area:a!important;content:"添加"!important;font:600 11px/1 -apple-system,sans-serif!important;color:#ffffff!important;background:#17181c!important;border-radius:999px!important;padding:6px 11px!important}',
  '.fsstage{position:absolute;left:0;top:0;transform-origin:0 0;overflow:hidden;border-radius:14px}',
  '.pv{position:absolute;left:0;top:0;width:100%;height:100%;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column}',
  '.pv .bar{background:#c6ccd8;border-radius:3px}',
  '.pv .ph{background:linear-gradient(150deg,#e3e8f0 0%,#ccd4e1 55%,#bcc5d3 100%)}',
  '.pv .av{border-radius:50%;background:linear-gradient(150deg,#e0e5ed,#c4ccda)}'
].join('') + '</style>';

const WLPREV_CORE = CSS + '<script id="__fs_wlpv">' + `
(function(){
if(window.__fsWlpv)return; window.__fsWlpv=true;
var S={
  'photo-wide': '<div class="pv"><div class="ph" style="position:absolute;inset:0"></div><div style="position:absolute;left:14px;bottom:14px;background:rgba(255,255,255,.93);border-radius:10px;padding:8px 13px;font:600 12px/1 -apple-system,sans-serif;color:#17181c">一张很宽的照片</div></div>',
  'note': '<div class="pv" style="background:#fdfcf8;padding:16px 16px 14px"><div class="bar" style="height:5px;width:86%"></div><div class="bar" style="height:5px;width:66%;margin-top:12px;opacity:.85"></div><div class="bar" style="height:5px;width:76%;margin-top:12px;opacity:.6"></div><div style="margin-top:auto;font:500 11px/1 -apple-system,sans-serif;color:#a4abb6">随手写一句</div></div>',
  'music': '<div class="pv" style="background:#fff;padding:14px"><div style="display:flex;align-items:center;justify-content:space-between"><div style="display:flex;gap:5px"><div style="width:7px;height:7px;border-radius:50%;background:#d6dbe4"></div><div style="width:7px;height:7px;border-radius:50%;background:#d6dbe4"></div><div style="width:7px;height:7px;border-radius:50%;background:#d6dbe4"></div></div><div class="av" style="width:15px;height:15px"></div></div><div class="ph" style="height:96px;border-radius:14px;margin-top:12px"></div><div style="margin-top:12px;font:600 13px/1 -apple-system,sans-serif;color:#17181c">正在听</div><div class="bar" style="height:4px;width:64%;margin-top:9px"></div><div style="margin-top:auto;display:flex;align-items:center;justify-content:space-between"><div style="display:flex;align-items:flex-end;gap:3px"><div style="width:3px;height:8px;border-radius:2px;background:#b6bfcd"></div><div style="width:3px;height:14px;border-radius:2px;background:#b6bfcd"></div><div style="width:3px;height:10px;border-radius:2px;background:#b6bfcd"></div><div style="width:3px;height:18px;border-radius:2px;background:#b6bfcd"></div><div style="width:3px;height:11px;border-radius:2px;background:#b6bfcd"></div></div><div style="display:flex;align-items:center;gap:12px"><div style="width:0;height:0;border-right:10px solid #17181c;border-top:6px solid transparent;border-bottom:6px solid transparent"></div><div style="width:0;height:0;border-left:10px solid #17181c;border-top:6px solid transparent;border-bottom:6px solid transparent"></div></div></div></div>',
  'countdown': '<div class="pv" style="background:#fff"><div style="background:#17181c;color:#ffffff;border-radius:14px 14px 0 0;padding:13px 14px;font:600 12px/1 -apple-system,sans-serif">距离 明天 还有</div><div style="display:flex;align-items:baseline;gap:5px;padding:16px 14px 0"><div style="font:700 58px/1 -apple-system,sans-serif;color:#17181c">12</div><div style="font:600 16px/1 -apple-system,sans-serif;color:#17181c">天</div></div><div style="margin-top:auto;padding:0 14px 14px;display:flex;align-items:center;gap:9px"><div class="av" style="width:20px;height:20px"></div><div class="av" style="width:20px;height:20px;margin-left:-8px;box-shadow:0 0 0 2px #fff"></div><div class="bar" style="height:4px;flex:1"></div></div></div>',
  'days-cover': '<div class="pv" style="background:#fff;padding:16px"><div style="font:700 60px/1 -apple-system,sans-serif;color:#17181c;margin-top:6px">12</div><div style="font:600 13px/1 -apple-system,sans-serif;color:#6b7280;margin-top:10px">天·距离那个日子</div><div style="margin-top:auto"><div class="bar" style="height:4px;width:60%"></div></div></div>',
  'role': '<div class="pv" style="background:#fff;padding:16px"><div class="av" style="width:40px;height:40px"></div><div style="font:600 15px/1 -apple-system,sans-serif;color:#17181c;margin-top:12px">名字</div><div style="font:500 11px/1 -apple-system,sans-serif;color:#8b93a1;margin-top:8px">状态一句话</div><div style="margin-top:auto;width:max-content;background:#f1f2f5;border-radius:999px;padding:6px 10px;font:500 11px/1 -apple-system,sans-serif;color:#5b636f">认识 128 天</div></div>',
  'chat': '<div class="pv" style="background:#fff;padding:14px"><div style="width:80%;background:#eceef3;border-radius:13px 13px 13px 4px;padding:11px"><div class="bar" style="height:4px;width:92%"></div><div class="bar" style="height:4px;width:62%;margin-top:7px"></div></div><div style="width:66%;background:#17181c;border-radius:13px 13px 4px 13px;padding:11px;margin:10px 0 0 auto"><div style="height:4px;width:80%;background:rgba(255,255,255,.65);border-radius:2px"></div></div><div style="margin-top:auto;font:500 11px/1 -apple-system,sans-serif;color:#a4abb6">他发来的一句话</div></div>',
  'photo-single': '<div class="pv"><div class="ph" style="position:absolute;inset:0"></div><div style="position:absolute;left:12px;bottom:12px;background:rgba(255,255,255,.92);border-radius:9px;padding:7px 11px;font:600 11px/1 -apple-system,sans-serif;color:#17181c">照片</div></div>',
  'photo-pair': '<div class="pv" style="background:#fff;padding:14px"><div style="display:flex;gap:8px;height:96px"><div class="ph" style="flex:1;border-radius:11px"></div><div class="ph" style="flex:1;border-radius:11px"></div></div><div style="font:600 13px/1 -apple-system,sans-serif;color:#17181c;margin-top:13px">名字</div><div style="margin-top:auto"><div class="bar" style="height:4px;width:54%"></div></div></div>',
  'triptych': '<div class="pv" style="background:#fff;padding:14px"><div style="display:flex;gap:8px;flex:1"><div class="ph" style="flex:1;border-radius:12px"></div><div class="ph" style="flex:1;border-radius:12px"></div><div class="ph" style="flex:1;border-radius:12px"></div></div><div style="margin-top:13px;display:flex;align-items:center;justify-content:center"><div style="font:500 13px/1.2 -apple-system,sans-serif;color:#5b636f">三张竖图 · 一句话</div></div></div>'
};
// 桌面实测尺寸：[宽,高]（390 屏）——预览框按这个比例复刻
var SZ={
  'photo-wide':[354,84],
  'triptych':[354,182],
  'note':[171,145],
  'music':[171,186],
  'countdown':[171,186],
  'role':[171,186],
  'chat':[171,186],
  'days-cover':[171,186],
  'photo-single':[171,178],
  'photo-pair':[171,178]
};
function key(it){
  var oc=it.getAttribute("onclick")||"";
  var a=oc.indexOf("("); if(a<0) return "";
  var b=oc.indexOf(")",a+1); if(b<0) return "";
  var s=oc.slice(a+1,b), out="";
  for(var i=0;i<s.length;i++){
    var c=s.charCodeAt(i);
    if((c>=48&&c<=57)||(c>=65&&c<=90)||(c>=97&&c<=122)||c===45||c===95){ out+=s.charAt(i); }
  }
  return out;
}
function fit(it,k){
  var sz=SZ[k]; if(!sz) return;
  var icon=it.querySelector(".widget-select-icon"); if(!icon) return;
  var st=icon.querySelector(".fsstage"); if(!st) return;
  var iw=icon.clientWidth; if(!iw) return;
  var W=sz[0], H=sz[1], kk=iw/W;
  st.style.width=W+"px"; st.style.height=H+"px";
  st.style.transform="scale("+kk+")";
  icon.style.setProperty("height",Math.round(H*kk)+"px","important");
  icon.style.setProperty("aspect-ratio","auto","important");
  icon.setAttribute("data-fvk",String(kk));
}
// 大组件由 FSW 画，这里只把它的高度校到真实值（354×260 / 354×84 / 354×182）
var LG={'hero':[354,260],'duo':[354,84],'profile':[354,182],'quotegrid':[354,182]};
function fitLarge(it,k){
  var sz=LG[k]; if(!sz) return;
  var icon=it.querySelector(".widget-select-icon"); if(!icon) return;
  var iw=icon.clientWidth; if(!iw) return;
  var kk=iw/354;
  var inner=icon.querySelector(".fspv-in");
  if(inner){
    inner.style.setProperty("width","354px","important");
    inner.style.setProperty("height",sz[1]+"px","important");
    inner.style.transform="scale("+kk+")";
    inner.setAttribute("data-fsh",String(sz[1]));
  }
  icon.style.setProperty("aspect-ratio","auto","important");
  icon.style.setProperty("height",Math.round(sz[1]*kk)+"px","important");
}
function paint(it){
  var k=key(it); if(!k) return;
  var sz=SZ[k];
  if(!sz){ fitLarge(it,k); return; }
  it.setAttribute("data-wide",(k==="triptych"||k==="photo-wide")?"1":"0");
  if(k==="triptych"){ var sp=it.querySelector(".widget-select-span"); if(sp) sp.textContent="整行·高"; }
  var icon=it.querySelector(".widget-select-icon"); if(!icon) return;
  if(!icon.querySelector(".fsstage")){
    if(!S[k]) return;
    icon.innerHTML='<div class="fsstage" style="width:'+sz[0]+'px;height:'+sz[1]+'px">'+S[k]+'</div>';
  }
  fit(it,k);
}
function run(){
  var items=document.querySelectorAll("#widget-add-center-modal .widget-select-item");
  for(var i=0;i<items.length;i++){ paint(items[i]); }
}
function later(){ setTimeout(run,60); setTimeout(run,240); setTimeout(run,600); }
if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",run);}else{run();}
later(); setTimeout(run,1200); setTimeout(run,2200); setTimeout(run,3500);
var n=0,t=setInterval(function(){ run(); if(++n>40) clearInterval(t); },800);
document.addEventListener("click",function(e){
  var m=document.getElementById("widget-add-center-modal");
  if(m&&m.contains(e.target)) later();
},true);
window.addEventListener("resize",later);
window.addEventListener("orientationchange",later);
})();
` + '</scr' + 'ipt>';

// 桌面网格：跨行（2 行的 2×2 / 整行高）组件不能把自己的底边压进下一行的间距里
const SPANFIT = '<script id="__fs_spanfit">' + `
/* 桌面网格：跨行组件不能压进行距 —— 让组件正好填满它占的网格区域，四边间距一致 */
(function(){
 if(window.__fsSpanFit) return; window.__fsSpanFit=true;
 function px(v){ var n=parseFloat(v); return isNaN(n)?0:n; }
 function spanOf(v){
   var s=String(v||''), parts=s.split('/');
   for(var i=0;i<parts.length;i++){ var p=parts[i]; if(p.indexOf('span')>=0){ var n=px(p.split('span')[1]); if(n) return n; } }
   return 1;
 }
 function run(){
  try{
   var host=document.getElementById('page-home'); if(!host) return;
   var grids=host.querySelectorAll('.ios-dynamic-grid');
   for(var gi=0;gi<grids.length;gi++){
     var g=grids[gi]; var gr=g.getBoundingClientRect(); if(!gr.height) continue;
     var gap=px(getComputedStyle(g).rowGap);
     var rowH=0;
     for(var i=0;i<g.children.length;i++){
       var el=g.children[i], r=el.getBoundingClientRect();
       if(!r.height || spanOf(getComputedStyle(el).gridRow)>1) continue;
       rowH=Math.max(rowH, Math.round(r.height));
     }
     if(!rowH) continue;
     for(var k2=0;k2<g.children.length;k2++){
       var e2=g.children[k2], rr=e2.getBoundingClientRect();
       if(!rr.height) continue;
       var sp=spanOf(getComputedStyle(e2).gridRow);
       if(sp<2) continue;
       var target=rowH*sp+gap*(sp-1);
       /* 更硬的一条：数到它跨行之后的下一行起点，用「那一行起点 - 行距」卡底边 */
       var tops=[];
       for(var m=0;m<g.children.length;m++){
         var o=g.children[m].getBoundingClientRect();
         if(!o.height) continue;
         var t0=Math.round(o.top), dup=false;
         for(var q=0;q<tops.length;q++){ if(Math.abs(tops[q]-t0)<3){ dup=true; break; } }
         if(!dup) tops.push(t0);
       }
       tops.sort(function(a,b){ return a-b; });
       var idx=-1;
       for(var q2=0;q2<tops.length;q2++){ if(Math.abs(tops[q2]-rr.top)<3){ idx=q2; break; } }
       if(idx>=0 && tops[idx+sp]){
         var lim=Math.round(tops[idx+sp]-gap-rr.top);
         if(lim>0 && lim<target) target=lim;
       }
       var cur=Math.round(rr.height);
       var inner=e2.querySelector('.mw-inner') || e2.firstElementChild;
       if(cur>target+1){
         var def=cur-target;
         if(inner && inner!==e2 && def>6){
           var oldK=px(e2.getAttribute('data-fsspk'));
           var baseK=oldK? cur/oldK : cur;      /* 原始高度 */
           var k=target/baseK;
           if(k>0.5 && k<1){
             inner.style.setProperty('zoom', String(Math.round(k*1000)/1000));
             inner.style.setProperty('width', (Math.round(1000/k)/10)+'%');
             e2.setAttribute('data-fsspk', String(Math.round(k*1000)/1000));
           }
         }
         e2.style.setProperty('height', target+'px','important');
         e2.style.setProperty('min-height','0px','important');
         e2.setAttribute('data-fssp','1');
       } else if(e2.getAttribute('data-fssp')==='1' && cur<target-2){
         e2.style.removeProperty('height'); e2.style.removeProperty('min-height');
         e2.removeAttribute('data-fssp'); e2.removeAttribute('data-fsspk');
         if(inner){ inner.style.removeProperty('zoom'); inner.style.removeProperty('width'); }
       }
     }
   }
  }catch(e){}
 }
 run(); setTimeout(run,1100); setTimeout(run,2400); setTimeout(run,4000); setTimeout(run,6000);
 var n=0,t=setInterval(function(){ if(n>8){clearInterval(t);return;} if(document.visibilityState!=='visible')return; run(); n++; },1500);
 window.addEventListener('resize',run);
 document.addEventListener('visibilitychange',run);
})();

/* 打开就自动拿到新版：页面构建号与服务端不一致时自动刷新一次（不弹提示、不用点） */
(function(){
 if(window.__fsAutoUp) return; window.__fsAutoUp=true;
 var T_KEY='__fs_up_last', R_KEY='__fs_up_done';
 function go(){
   try{
     var now=Date.now();
     if(now-Number(sessionStorage.getItem(T_KEY)||0)<15000) return;
     sessionStorage.setItem(T_KEY,String(now));
     fetch('/js/build.js?t='+now,{cache:'no-store'}).then(function(r){ return r.text(); }).then(function(t){
       var m=/__LIVE_BUILD__\\s*=\\s*["']([^"']+)/.exec(t);
       if(!m) return;
       var live=m[1], cur=window.__BUILD__;
       if(!live || !cur || live===cur) return;
       if(sessionStorage.getItem(R_KEY)===live) return;
       sessionStorage.setItem(R_KEY,live);
       location.reload();
     }).catch(function(){});
   }catch(e){}
 }
 setTimeout(go,9000); setTimeout(go,20000);
 document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible') setTimeout(go,600); });
 window.addEventListener('pageshow',function(){ setTimeout(go,800); });
})();
` + '</scr' + 'ipt>';

export const WLPREV = WLPREV_CORE + FSW + SPANFIT;
