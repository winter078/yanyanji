// 挂在 `/phone` 路由上的优化：
// 1) IDLE：注入块的短周期轮询在静止时降频 / 滑动期间不做测量。
// 2) DEFER：把「只有进 App 才用」的 JS 模块从首屏直载里摘出来，首屏之后异步补载。
// 3) CSSSAFE：头里 74 个同步样式表，只留首屏必须的，其余改成不阻塞渲染；并加兵险。
// 4) SHELL304：给页面壳发 last-modified/etag，命中则直接回 304（根中间件对非 ok 响应原样透传）。
// 注意：SHELL_LM 是注入层版本时间（必须是过去的固定时间，未来时间浏览器不认），改动任何注入代码（含 _middleware 的注入块）都要同步改它，否则老壳会被复用。
import { BUILD } from './_ver.js';

const IDLE_VER = 10;
const CSS_MARK = '<!--fs-lc8-->';
const SHELL_LM = 'Fri, 01 Jan 2027 00:20:00 GMT';

const DEFER = [
  'js/settings-hub.js', 'js/settings-more.js', 'js/settings-directory.js', 'js/story-settings.js', 'js/chat-settings.js',
  'js/help-center.js', 'js/model-probe.js', 'js/api-presets.js', 'js/context-inspector.js', 'js/relay-balance.js',
  'js/relay-stats.js', 'js/relay-logs.js', 'js/eleven-quota.js', 'js/codex-quota.js', 'js/token-monitor.js',
  'js/storage-center.js', 'js/desktop/ledger.js', 'js/desktop/ledger-app.js', 'js/desktop/photos.js',
  'js/desktop/album-store.js', 'js/theater/memory-engine.js', 'js/wechat/moments.js', 'js/wechat/characters.js',
  'js/wechat/social-profile.js', 'js/wechat/work-pack.js', 'js/wechat/image-presets.js', 'js/app-changelog.js',
  'js/media/companion.js', 'js/image-crop.js', 'js/life/life-write.js', 'js/wechat/qq-bridge.js', 'js/wechat/image-gen.js'
];

const CSS_KEEP = [
  'css/base.css', 'css/desktop.css', 'css/app-store.css', 'css/touch.css', 'css/motion.css', 'css/perf.css',
  'css/drawer-fix.css', 'css/days.css', 'css/paper-theme.css', 'css/masks.css', 'css/liquid-controls.css',
  'css/liquid-text-tabs.css', 'css/liquid-bottom.css',
  'templates/liquid-controls/', 'templates/liquid-tabs/'
];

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
    if(t<bootUntil){ st.last=t; try{fn();}catch(e){} return; }
    if(t-scrollT<220) return;
    if(t-act>1500&&t-st.last<3800) return;
    st.last=t;
    if(st.busy) return; st.busy=true;
    try{fn();}catch(e){}finally{st.busy=false;}
  },d);
};
document.addEventListener("visibilitychange",function(){ if(!document.hidden){ mark(); bootUntil=Date.now()+2000; } });
})();
</scr`+`ipt>`;

function deferBlock(late) {
  return `<script id="__fs_defer">
(function(){
if(window.__fsDefer)return; window.__fsDefer=1;
var urls=${JSON.stringify(late)}, started=false;
function go(){
  if(started) return; started=true;
  for(var i=0;i<urls.length;i++){
    var s=document.createElement('script'); s.src=urls[i]; s.async=false;
    s.setAttribute('data-lazy','1');
    document.body.appendChild(s);
  }
}
if(document.readyState==='complete'){ setTimeout(go,900); }
else { window.addEventListener('load',function(){ setTimeout(go,900); }); }
['pointerdown','touchstart','keydown'].forEach(function(t){ window.addEventListener(t,go,{passive:true,once:true,capture:true}); });
})();
</scr`+`ipt>`;
}

function splitList(html) {
  var m = html.match(/\n(\s*)var list = (\[[^\n]*\]);/);
  if (!m) return null;
  var urls;
  try { urls = JSON.parse(m[2]); } catch (e) { return null; }
  var set = {};
  for (var i = 0; i < DEFER.length; i++) set[DEFER[i]] = 1;
  var keep = [], late = [];
  for (var u = 0; u < urls.length; u++) {
    (set[urls[u].split('?')[0]] ? late : keep).push(urls[u]);
  }
  if (!late.length) return null;
  return { keep: keep, late: late, indent: m[1], raw: m[0] };
}

// 首屏用不到的样式表：只下载、先不参与样式计算（media="print"）。
// 等用户真的要点开某个 App 时再一次性转回 all —— 首页启动只算 13 个样式表，
// 以前是下载完就 onload 切回 all，等于首屏仍要把 90 多个样式表全算一遍。
function deferCss(html) {
  var end = html.indexOf('</head>');
  if (end < 0) return html;
  var head = html.slice(0, end), rest = html.slice(end);
  head = head.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g, function (tag, href) {
    for (var k = 0; k < CSS_KEEP.length; k++) {
      if (href.indexOf(CSS_KEEP[k]) === 0) return tag;
    }
    return '<link rel="stylesheet" href="' + href + '" media="print" data-dcss="1">';
  });
  return CSS_MARK + head + rest;
}

// 第一次点开 App 之前把延后的样式一次性转成 all：只在用户真要进 App 时付这一次成本。
// 必须等 phone.html 里的 installLazyOpenPage 换过 window.openPage 之后再包，否则包的是旧函数、会被覆盖。
// 兜底：8 秒后用户还没点过任何 App，就在空闲时悄悄转一次，绝不让页面出现“永远没样式”。
const CSS_ON = `<script id="__fs_css">
(function(){
if(window.__fsCssOn)return; window.__fsCssOn=1;
var done=false;
function turn(){
  if(done)return; done=true;
  var ls=document.querySelectorAll('link[data-dcss]');
  for(var i=0;i<ls.length;i++){ try{ ls[i].removeAttribute('data-dcss'); ls[i].media='all'; }catch(e){} }
}
window.__fsCssTurn=turn;
function hook(){
  if(done)return;
  if(!window.__momLazyOpenInstalled){ setTimeout(hook,150); return; }
  var f=window.openPage;
  if(typeof f!=='function'||f.__momCssTurn){ setTimeout(hook,150); return; }
  var w=function(page){
    if(typeof page==='string'&&page.indexOf('page-')===0&&page!=='page-home') turn();
    return f.apply(this,arguments);
  };
  w.__momCssTurn=true;
  window.openPage=w;
}
hook();
if(window.requestIdleCallback) setTimeout(function(){ requestIdleCallback(turn,{timeout:5000}); }, 6000);
else setTimeout(turn, 9000);
})();
</scr`+`ipt>`;

// 内容哈希（同步 FNV-1a，不依赖 WebCrypto）：长度 + 32 位散列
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
  var res = await context.next();
  if (!res || !res.ok) return res;
  var ct = res.headers.get('content-type') || '';
  if (ct.indexOf('text/html') === -1) return res;
  var html = await res.text();

  if (html.indexOf('__fs_idle') === -1 && html.indexOf('</head>') !== -1) {
    html = html.replace('</head>', IDLE + '</head>');
  }

  var parts = splitList(html);
  if (parts && html.indexOf('__fs_defer') === -1) {
    html = html.replace(parts.raw, '\n' + parts.indent + 'var list = ' + JSON.stringify(parts.keep) + ';');
    if (html.indexOf('</body>') !== -1) html = html.replace('</body>', deferBlock(parts.late) + '</body>');
    else html = html + deferBlock(parts.late);
  }

  // 用专用标记判重，不用 media="print"（我们自己注入的兵险脚本里也含这个字符）
  if (html.indexOf(CSS_MARK) === -1) html = deferCss(html);

  if (html.indexOf('__fs_css') === -1) {
    if (html.indexOf('</body>') !== -1) html = html.replace('</body>', CSS_ON + '</body>');
    else html = html + CSS_ON;
  }

  var etag = etagOf(html);
  var inm = context.request.headers.get('if-none-match') || '';
  var ims = (context.request.headers.get('if-modified-since') || '').trim();
  if (inm.indexOf(etag) !== -1 || ims === SHELL_LM) {
    return new Response(null, { status: 304, headers: { 'etag': etag, 'last-modified': SHELL_LM, 'cache-control': 'no-cache, must-revalidate', 'x-fs-shell': '304', 'x-fs-build': BUILD + '-i' + IDLE_VER } });
  }

  var headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-cache, must-revalidate');
  headers.set('etag', etag);
  headers.set('last-modified', SHELL_LM);
  headers.set('x-fs-build', BUILD + '-i' + IDLE_VER);
  return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
}
