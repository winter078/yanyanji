// 注入 `/phone` 的空闲收敛层（见 IDLE）。
// 只挂在路由函数上，root 的 _middleware.js 仍然照常改写返回的 HTML；
// 放在这里而不是主中间件，是为了不动那个 300 行的文件也能把脚本推进 <head>。
//
// 只收我们自己的注入块：靠注册时的调用栈分辨 ——
// 注入块是页面内联脚本（栈里是页面地址），App 自己的代码在 /js/*.js 里（栈里有 /js/）。
const IDLE = `<script id="__fs_idle">
(function(){
if(window.__fsIdle)return; window.__fsIdle=1;
var act=0,scrollT=0,IV=window.setInterval,host=location.host;
function mark(){act=Date.now();}
["pointerdown","pointermove","mousedown","touchstart","keydown","wheel"].forEach(function(t){window.addEventListener(t,mark,{passive:true,capture:true});});
["scroll","touchmove"].forEach(function(t){window.addEventListener(t,function(){act=Date.now();scrollT=Date.now();},{passive:true,capture:true});});
try{new MutationObserver(mark).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["class"]});}catch(e){}
function mine(){
  try{
    var s=(new Error()).stack||"";
    if(s.indexOf("/js/")>=0) return false;
    return s.indexOf(host)>=0;
  }catch(e){ return false; }
}
window.setInterval=function(fn,d){
  if(typeof fn!="function"||!(d>0&&d<=1600)) return IV.apply(window,arguments);
  if(!mine()) return IV.apply(window,arguments);
  var st={last:0,busy:false};
  return IV(function(){
    if(document.hidden){ st.last=Date.now(); return; }
    var t=Date.now();
    // 手指还在滑 → 先不做测量，等停下来再修（避免测量和滚动抢同一帧）
    if(t-scrollT<220) return;
    // 完全静止 → 4s 才巡检一次；刚动过界面 → 按块的原有节奏
    if(t-act>1400&&t-st.last<3800) return;
    st.last=t;
    if(st.busy) return; st.busy=true;
    try{fn();}catch(e){}finally{st.busy=false;}
  },d);
};
document.addEventListener("visibilitychange",function(){ if(!document.hidden) mark(); });
})();
</scr`+`ipt>`;

export async function onRequest(context) {
  var res = await context.next();
  if (!res || !res.ok) return res;
  var ct = res.headers.get('content-type') || '';
  if (ct.indexOf('text/html') === -1) return res;
  var html = await res.text();
  if (html.indexOf('__fs_idle') === -1 && html.indexOf('</head>') !== -1) {
    html = html.replace('</head>', IDLE + '</head>');
  }
  var headers = new Headers(res.headers);
  headers.delete('content-length');
  return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
}
