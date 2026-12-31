import { FSW } from './_fsw.js';
// 小组件库：两列预览卡，预览区按真实组件的长相绘制（黑头倒数日 / 深色专辑 / 名片 / 气泡）
const CSS = '<style id="__fs_wlpv_css">' + [
  '#widget-add-center-modal .widget-lib-list{display:grid!important;grid-template-columns:1fr 1fr!important;gap:10px!important}',
  '#widget-add-center-modal .widget-select-item{display:grid!important;grid-template-columns:1fr auto auto!important;grid-template-areas:"i i i" "n s a"!important;gap:8px 6px!important;align-items:center!important;padding:8px!important;background:#ffffff!important;border-radius:18px!important;box-shadow:0 1px 3px rgba(20,24,35,.07)!important}',
  '#widget-add-center-modal .widget-select-item[data-wide="1"]{grid-column:span 2!important}',
  '#widget-add-center-modal .widget-select-icon{grid-area:i!important;width:100%!important;height:auto!important;aspect-ratio:1/1!important;border-radius:14px!important;overflow:hidden!important;position:relative!important;background:#f1f2f5!important;display:block!important;padding:0!important;font-size:0!important;line-height:0!important;box-shadow:none!important;border:none!important}',
  '#widget-add-center-modal .widget-select-item[data-wide="1"] .widget-select-icon{aspect-ratio:2.55/1!important}',
  '#widget-add-center-modal .widget-select-info{grid-area:n!important;min-width:0!important;display:block!important}',
  '#widget-add-center-modal .widget-select-name{font:600 12.5px/1.3 -apple-system,sans-serif!important;color:#17181c!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}',
  '#widget-add-center-modal .widget-select-desc{display:none!important}',
  '#widget-add-center-modal .widget-select-span{grid-area:s!important;margin:0!important;padding:0!important;background:none!important;font:500 10.5px/1 -apple-system,sans-serif!important;color:#9aa1ad!important;flex:0 0 auto!important}',
  '#widget-add-center-modal .widget-select-item[data-wide="0"] .widget-select-span{display:none!important}',
  '#widget-add-center-modal .widget-select-item::after{grid-area:a!important;content:"添加"!important;font:600 11px/1 -apple-system,sans-serif!important;color:#ffffff!important;background:#17181c!important;border-radius:999px!important;padding:6px 11px!important}',
  '.pv{position:absolute;left:0;top:0;width:100%;height:100%;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column}',
  '.pv .bar{background:#c6ccd8;border-radius:3px}',
  '.pv .ph{background:linear-gradient(150deg,#e3e8f0 0%,#ccd4e1 55%,#bcc5d3 100%)}',
  '.pv .av{border-radius:50%;background:linear-gradient(150deg,#e0e5ed,#c4ccda)}'
].join('') + '</style>';

const SKEL = {
  'hero': '<div class="pv" style="background:#fff"><div style="position:absolute;inset:9px;border-radius:13px;background:#f5f6f9"></div><div class="av" style="position:absolute;left:50%;top:20px;transform:translateX(-50%);width:38px;height:38px"></div><div style="position:absolute;left:0;right:0;top:66px;text-align:center;font:600 15px/1.2 -apple-system,sans-serif;color:#17181c">名字</div><div style="position:absolute;left:0;right:0;top:87px;text-align:center;font:500 10px/1 -apple-system,sans-serif;color:#8b93a1">@name</div><div style="position:absolute;left:50%;top:102px;transform:translateX(-50%);background:#fff;border-radius:999px;padding:5px 11px;font:500 10px/1 -apple-system,sans-serif;color:#17181c;box-shadow:0 1px 3px rgba(20,24,35,.1)">📍 城市</div></div>',
  'photo-wide': '<div class="pv"><div class="ph" style="position:absolute;inset:0"></div><div style="position:absolute;left:10px;bottom:10px;background:rgba(255,255,255,.93);border-radius:9px;padding:7px 11px;font:600 11px/1 -apple-system,sans-serif;color:#17181c">一张很宽的照片</div><div style="position:absolute;right:12px;top:12px;width:0;height:0;border-left:9px solid transparent;border-right:9px solid transparent;border-bottom:12px solid rgba(255,255,255,.8)"></div></div>',
  'note': '<div class="pv" style="background:#fdfcf8;padding:14px"><div class="bar" style="height:4px;width:82%"></div><div class="bar" style="height:4px;width:62%;margin-top:9px;opacity:.85"></div><div class="bar" style="height:4px;width:73%;margin-top:9px;opacity:.6"></div><div style="margin-top:auto;font:500 9.5px/1 -apple-system,sans-serif;color:#a4abb6">随手写一句</div></div>',
  'music': '<div class="pv" style="background:#fff;padding:12px"><div style="display:flex;align-items:center;justify-content:space-between"><div style="display:flex;gap:4px"><div style="width:6px;height:6px;border-radius:50%;background:#d6dbe4"></div><div style="width:6px;height:6px;border-radius:50%;background:#d6dbe4"></div><div style="width:6px;height:6px;border-radius:50%;background:#d6dbe4"></div></div><div class="av" style="width:13px;height:13px"></div></div><div class="ph" style="height:58px;border-radius:11px;margin-top:10px"></div><div style="margin-top:10px;font:600 11px/1 -apple-system,sans-serif;color:#17181c">正在听</div><div class="bar" style="height:3px;width:62%;margin-top:7px"></div><div style="margin-top:auto;display:flex;align-items:center;justify-content:space-between"><div style="display:flex;align-items:flex-end;gap:2px"><div style="width:2px;height:6px;border-radius:1px;background:#b6bfcd"></div><div style="width:2px;height:11px;border-radius:1px;background:#b6bfcd"></div><div style="width:2px;height:8px;border-radius:1px;background:#b6bfcd"></div><div style="width:2px;height:14px;border-radius:1px;background:#b6bfcd"></div><div style="width:2px;height:9px;border-radius:1px;background:#b6bfcd"></div></div><div style="display:flex;align-items:center;gap:10px"><div style="width:0;height:0;border-right:8px solid #17181c;border-top:5px solid transparent;border-bottom:5px solid transparent"></div><div style="width:0;height:0;border-left:8px solid #17181c;border-top:5px solid transparent;border-bottom:5px solid transparent"></div></div></div></div>',
  'countdown': '<div class="pv" style="background:#fff"><div style="background:#17181c;color:#ffffff;border-radius:14px 14px 0 0;padding:10px 12px;font:600 11px/1 -apple-system,sans-serif">距离 明天 还有</div><div style="display:flex;align-items:baseline;gap:4px;padding:0 12px;margin-top:12px"><div style="font:700 46px/1 -apple-system,sans-serif;color:#17181c">12</div><div style="font:600 14px/1 -apple-system,sans-serif;color:#17181c">天</div></div><div style="position:absolute;left:12px;right:12px;bottom:12px;display:flex;align-items:center;gap:8px"><div class="av" style="width:18px;height:18px"></div><div class="av" style="width:18px;height:18px;margin-left:-7px;box-shadow:0 0 0 2px #fff"></div><div class="bar" style="height:3px;flex:1"></div></div></div>',
  'days-cover': '<div class="pv" style="background:#fff;padding:14px;justify-content:center"><div style="font:700 54px/1 -apple-system,sans-serif;color:#17181c">12</div><div style="font:600 12px/1 -apple-system,sans-serif;color:#6b7280;margin-top:8px">天·距离那个日子</div><div class="bar" style="height:3px;width:58%;margin-top:13px"></div></div>',
  'role': '<div class="pv" style="background:#fff;padding:14px"><div class="av" style="width:34px;height:34px"></div><div style="font:600 13px/1 -apple-system,sans-serif;color:#17181c;margin-top:10px">名字</div><div style="font:500 10px/1 -apple-system,sans-serif;color:#8b93a1;margin-top:6px">状态一句话</div><div style="margin-top:auto;width:max-content;background:#f1f2f5;border-radius:999px;padding:5px 9px;font:500 9.5px/1 -apple-system,sans-serif;color:#5b636f">认识 128 天</div></div>',
  'chat': '<div class="pv" style="background:#fff;padding:12px"><div style="width:78%;background:#eceef3;border-radius:12px 12px 12px 4px;padding:9px"><div class="bar" style="height:3px;width:92%"></div><div class="bar" style="height:3px;width:62%;margin-top:6px"></div></div><div style="width:64%;background:#17181c;border-radius:12px 12px 4px 12px;padding:9px;margin:9px 0 0 auto"><div style="height:3px;width:80%;background:rgba(255,255,255,.65);border-radius:2px"></div></div><div style="margin-top:auto;font:500 9.5px/1 -apple-system,sans-serif;color:#a4abb6">他发来的一句话</div></div>',
  'triptych': '<div class="pv" style="background:#fff;padding:10px"><div style="display:flex;gap:5px;flex:1"><div class="ph" style="flex:1;border-radius:9px"></div><div class="ph" style="flex:1;border-radius:9px"></div><div class="ph" style="flex:1;border-radius:9px"></div></div><div style="font:500 10px/1 -apple-system,sans-serif;color:#5b636f;margin-top:9px">三张竖图·一句话</div></div>',
  'photo-single': '<div class="pv"><div class="ph" style="position:absolute;inset:0"></div><div style="position:absolute;left:10px;bottom:10px;background:rgba(255,255,255,.92);border-radius:8px;padding:6px 10px;font:600 10px/1 -apple-system,sans-serif;color:#17181c">照片</div></div>',
  'photo-pair': '<div class="pv" style="background:#fff;padding:10px"><div style="display:flex;gap:5px;height:76px"><div class="ph" style="flex:1;border-radius:9px"></div><div class="ph" style="flex:1;border-radius:9px"></div></div><div style="font:600 11px/1 -apple-system,sans-serif;color:#17181c;margin-top:10px">名字</div><div class="bar" style="height:3px;width:52%;margin-top:7px"></div></div>'
};

const WLPREV_CORE = CSS + '<script id="__fs_wlpv">' + `
(function(){
if(window.__fsWlpv)return; window.__fsWlpv=true;
var Q1=String.fromCharCode(39), Q2=String.fromCharCode(34);
var S=${JSON.stringify(SKEL)};
function paint(it){
  try{
    var oc=it.getAttribute("onclick")||"";
    var a=oc.indexOf("insertWidgetToCurrentPage");
    if(a<0) return;
    var b=oc.indexOf(")", a+25);
    if(b<0) return;
    var k=oc.slice(a+26,b).split(Q1).join("").split(Q2).join("").split(" ").join("");
    var html=S[k];
    if(!html) return;
    var icon=it.querySelector(".widget-select-icon");
    if(icon&&icon.getAttribute("data-fspv")!=="1"){ icon.innerHTML=html; icon.setAttribute("data-fspv","1"); }
    it.setAttribute("data-wide",(k==="hero"||k==="photo-wide")?"1":"0");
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

export const WLPREV = WLPREV_CORE + FSW;
