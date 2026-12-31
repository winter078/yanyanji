// 小组件库的缩略图：按类型画迷你骨架，让人一眼看出这个组件是什么排版
const CSS = '<style id="__fs_wlpv_css">'
  + 'html.ios .widget-select-item .widget-select-icon[data-fspv]{position:relative!important;display:block!important;flex:0 0 auto!important;padding:0!important;border-radius:12px!important;overflow:hidden!important;background:#e8ebf0!important;color:transparent!important;font-size:0!important;line-height:0!important;box-shadow:inset 0 0 0 1px rgba(20,24,35,.07)!important}'
  + 'html.ios .widget-select-item .widget-select-icon[data-fspv] .fsvp{position:absolute!important;left:0!important;top:0!important;width:100%!important;height:100%!important;box-sizing:border-box!important;overflow:hidden!important}'
  + '.fsvp .fsvb{display:block;background:#b6bfcd;border-radius:2px}'
  + '.fsvp .fsvi{display:block;background:linear-gradient(150deg,#e3e8f0 0%,#ccd4e1 55%,#bcc5d3 100%)}'
  + '.fsvp .fsvr{border-radius:50%}'
  + '.fsvp .fsvs{display:flex;align-items:flex-end;gap:1.5px}'
  + '.fsvp .fsvs i{display:block;width:2px;border-radius:1px;background:#adb7c6}'
  + '</style>';

const SKEL = {
  'hero': '<div class="fsvp" style="padding:5px 6px;text-align:center"><div class="fsvi fsvr" style="width:14px;height:14px;margin:0 auto"></div><div class="fsvb" style="width:58%;height:3px;margin:4px auto 0"></div><div class="fsvb" style="width:38%;height:3px;margin:3px auto 0;opacity:.7"></div><div style="width:44%;height:8px;border-radius:4px;background:#d3dae5;margin:5px auto 0"></div></div>',
  'photo-wide': '<div class="fsvp"><div class="fsvi" style="position:absolute;left:0;top:0;width:100%;height:100%"></div><div style="position:absolute;left:7px;top:8px;width:26px;height:3px;border-radius:2px;background:rgba(255,255,255,.95)"></div><div style="position:absolute;left:7px;top:14px;width:16px;height:3px;border-radius:2px;background:rgba(255,255,255,.68)"></div><div style="position:absolute;right:9px;bottom:7px;width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:9px solid rgba(255,255,255,.8)"></div></div>',
  'note': '<div class="fsvp" style="padding:8px"><div class="fsvb" style="width:78%;height:3px"></div><div class="fsvb" style="width:60%;height:3px;margin-top:5px;opacity:.85"></div><div class="fsvb" style="width:70%;height:3px;margin-top:5px;opacity:.62"></div><div style="position:absolute;right:7px;bottom:7px;width:9px;height:9px;border-radius:3px;background:#d7dde7"></div></div>',
  'music': '<div class="fsvp" style="padding:7px 7px 12px"><div class="fsvi" style="width:24px;height:24px;border-radius:7px"></div><div class="fsvb" style="width:44%;height:3px;margin-top:5px"></div><div class="fsvb" style="width:30%;height:3px;margin-top:4px;opacity:.65"></div><div class="fsvs" style="position:absolute;right:7px;top:7px"><i style="height:5px"></i><i style="height:9px"></i><i style="height:6px"></i><i style="height:11px"></i><i style="height:7px"></i></div><div style="position:absolute;left:7px;right:7px;bottom:6px;display:flex;justify-content:space-between"><div style="width:12px;height:3px;border-radius:2px;background:#d3dae5"></div><div style="width:12px;height:3px;border-radius:2px;background:#d3dae5"></div><div style="width:12px;height:3px;border-radius:2px;background:#d3dae5"></div></div></div>',
  'countdown': '<div class="fsvp" style="padding:7px"><div style="display:flex"><div class="fsvi fsvr" style="width:11px;height:11px"></div><div class="fsvi fsvr" style="width:11px;height:11px;margin-left:-3px;box-shadow:0 0 0 1.5px #e8ebf0"></div></div><div class="fsvb" style="width:56%;height:9px;border-radius:3px;margin-top:6px;background:#a9b4c4"></div><div class="fsvb" style="width:42%;height:3px;margin-top:5px;opacity:.65"></div></div>',
  'role': '<div class="fsvp" style="padding:7px"><div style="display:flex;gap:5px;align-items:center"><div class="fsvi fsvr" style="width:15px;height:15px;flex:0 0 15px"></div><div style="flex:1"><div class="fsvb" style="width:86%;height:3px"></div><div class="fsvb" style="width:56%;height:3px;margin-top:4px;opacity:.7"></div></div></div><div class="fsvb" style="width:70%;height:3px;margin-top:6px;opacity:.55"></div><div style="width:34%;height:7px;border-radius:4px;background:#d7dde7;margin-top:6px"></div></div>',
  'chat': '<div class="fsvp" style="padding:7px"><div style="width:70%;height:11px;border-radius:7px 7px 7px 2px;background:#cfd7e3"></div><div style="width:58%;height:11px;border-radius:7px 7px 2px 7px;background:#2b2e35;margin:4px 0 0 auto"></div><div class="fsvb" style="width:36%;height:3px;margin-top:6px;opacity:.55"></div></div>',
  'triptych': '<div class="fsvp" style="padding:6px"><div style="display:flex;gap:3px;height:34px"><div class="fsvi" style="flex:1;border-radius:4px"></div><div class="fsvi" style="flex:1;border-radius:4px"></div><div class="fsvi" style="flex:1;border-radius:4px"></div></div><div class="fsvb" style="width:62%;height:3px;margin-top:6px;opacity:.6"></div></div>',
  'days-cover': '<div class="fsvp" style="padding:7px"><div class="fsvb" style="width:52%;height:13px;border-radius:3px;background:#a9b4c4"></div><div class="fsvb" style="width:74%;height:3px;margin-top:6px;opacity:.65"></div><div class="fsvb" style="width:50%;height:3px;margin-top:4px;opacity:.45"></div></div>',
  'photo-single': '<div class="fsvp"><div class="fsvi" style="position:absolute;left:0;top:0;width:100%;height:100%"></div><div style="position:absolute;left:7px;bottom:7px;width:30px;height:4px;border-radius:2px;background:rgba(255,255,255,.9)"></div></div>',
  'photo-pair': '<div class="fsvp" style="padding:6px"><div style="display:flex;gap:3px;height:30px"><div class="fsvi" style="flex:1;border-radius:4px"></div><div class="fsvi" style="flex:1;border-radius:4px"></div></div><div class="fsvb" style="width:56%;height:3px;margin-top:6px;opacity:.6"></div></div>'
};

export const WLPREV = CSS + '<script id="__fs_wlpv">' + `
(function(){
if(window.__fsWlpv)return; window.__fsWlpv=true;
var Q1=String.fromCharCode(39), Q2=String.fromCharCode(34);
var S=${JSON.stringify(SKEL)};
function paint(it){
  try{
    if(it.getAttribute("data-fswp")==="1") return;
    var oc=it.getAttribute("onclick")||"";
    var a=oc.indexOf("insertWidgetToCurrentPage");
    if(a<0) return;
    var b=oc.indexOf(")", a+25);
    if(b<0) return;
    var k=oc.slice(a+26,b).split(Q1).join("").split(Q2).join("").split(" ").join("");
    var html=S[k];
    if(!html) return;
    var icon=it.querySelector(".widget-select-icon");
    if(!icon) return;
    var wide=(k==="hero"||k==="photo-wide");
    icon.style.setProperty("width",(wide?84:58)+"px","important");
    icon.style.setProperty("height",(wide?44:58)+"px","important");
    icon.innerHTML=html;
    icon.setAttribute("data-fspv","1");
    it.setAttribute("data-fswp","1");
  }catch(e){}
}
function run(){
  var items=document.querySelectorAll(".widget-select-item");
  for(var i=0;i<items.length;i++) paint(items[i]);
}
if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",run);}else{run();}
setTimeout(run,120); setTimeout(run,600); setTimeout(run,1500); setTimeout(run,3000);
var n=0,t=setInterval(function(){ run(); if(++n>12) clearInterval(t); },1000);
})();
` + '</scr' + 'ipt>';
