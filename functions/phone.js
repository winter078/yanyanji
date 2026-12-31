// 注入 `/phone` 的空闲收敛层（见 IDLE）。
// 只挂在路由函数上，root 的 _middleware.js 仍然照常改写返回的 HTML。
//
// 只收我们自己的注入块：靠注册时的调用栈分辨 ——
// 注入块是页面内联脚本（栈里是页面地址），App 自己的代码在 /js/*.js 里（栈里有 /js/）。
// 「活动」只认真实操作（点、滑、按键、聚焦），不认 DOM 变动 —— 页面自己每秒都在动，认 DOM 就永远拦不住。
//
// 另：页面壳（HTML）原来每次打开都全量重下（193KB gzip）。这里加 ETag：
// 内容没变就回 304，回访不再下 193KB，只留一个往返。注入层改了就升 IDLE_VER，ETag 跟着变。
import { BUILD } from './_ver.js';

const IDLE_VER = 3;

const IDLE = `<script id="__fs_idle">
(function(){
if(window.__fsIdle)return; window.__fsIdle=1;
var act=0,scrollT=0,bootUntil=Date.now()+10000,IV=window.setInterval,host=location.host;
function mark(){act=Date.now();}
["pointerdown","pointermove","mousedown","touchstart","keydown","wheel","click","change","focusin"].forEach(function(t){window.addEventListener(t,mark,{passive:true,capture:true});});
["scroll","touchmove"].forEach(function(t){window.addEventListener(t,function(){act=Date.now();scrollT=Date.now();},{passive:true,capture:true});});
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
    // 开屏后前 10 秒照旧（首屏对齐要即时）
    if(t<bootUntil){ st.last=t; try{fn();}catch(e){} return; }
    // 手指还在滑 → 先不做测量，等停下来再修
    if(t-scrollT<220) return;
    // 刚点过/滑过 → 按块的原有节奏；完全静止 → 3.8s 才巡检一次
    if(t-act>1500&&t-st.last<3800) return;
    st.last=t;
    if(st.busy) return; st.busy=true;
    try{fn();}catch(e){}finally{st.busy=false;}
  },d);
};
document.addEventListener("visibilitychange",function(){ if(!document.hidden){ mark(); bootUntil=Date.now()+2000; } });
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
  var etag = '"' + BUILD + '-i' + IDLE_VER + '"';
  var headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('etag', etag);
  // no-store 完全不缓存 → 每次重下 193KB；no-cache 允许存住，但每次问一句“还是那份吗”
  headers.set('cache-control', 'no-cache');
  var inm = context.request.headers.get('if-none-match') || '';
  if (inm.indexOf(etag) >= 0) {
    return new Response(null, { status: 304, headers: headers });
  }
  return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
}
