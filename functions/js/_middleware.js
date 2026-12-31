import { BUILD } from '../_ver.js';
import { GUARD } from '../_guard.js';
import { PRESET } from '../_preset.js';
import { SHOT } from '../_preset_shot.js';
import { DDUO } from '../_fduo.js';
import { FPT } from '../_fpt.js';
import { FPTPV } from '../_fptpv.js';
import { TRI } from '../_tri.js';
import { PERF } from '../_perf.js';

// /js/build.js：版本监听要的「线上版本」。原文件里没有 __LIVE_BUILD__，
// 所以页面永远判断不出自己是旧版，也就从来不会弹「点我刷新」。
//
// /js/__fs_preset.js：桌面布局预设的运行时代码（源码在 functions/_preset.js）。
// /js/__fs_shot.js：预设缩略图快照层。
// /js/__fs_duo.js：双头像组件放大层。
// /js/__fs_fpt.js：三格拍立得组件。
// /js/__fs_fptpv.js：三格拍立得在组件库里的预览图。
// /js/__fs_tri.js：三图卡进「大组件」+ 冷色调修正。
// /js/__fs_perf.js：桌面性能层。
// /js/app.js、/js/settings-more.js、/js/version-watch.js：尾部挂动态 import，把模块带起来，不改 App 本体。
// _guard.js 里的 GUARD 会拼在这些脚本的最前面，先装 IndexedDB 兜底（备份导入不被旧连接卡住）。
// /js/desktop/drag-grid.js：App 的组件照片仓库就在这个文件里开库且不关连接，同样在前面拼 GUARD。
//
// 缓存：除了版本探测，其余脚本都给 120s 缓存 —— 不改内容时回访不重下，改了 2 分钟内也能到设备。

function innerCode(s) {
  var a = s.indexOf('>');
  var b = s.lastIndexOf('</scr');
  return (a > 0 && b > a) ? s.slice(a + 1, b) : '';
}

// 预设层原来读完组件照片不关 IndexedDB 连接，导入备份重建这个库时会被它卡住，
// 报「导入失败：IndexedDB 被其他页面占用，无法重建」。这里在吐给页面的代码里打补丁：
// 加上 versionchange 让路 + 读完立刻 close（2.5s 兜底），不改 _preset.js 源文件。
var IDB_PATCH = [
  ['var db = req.result, map = {};',
   'var db = req.result, map = {}, __fsClosed = false;'
   + 'try{db.onversionchange=function(){try{db.close();}catch(e){}};}catch(e){}'
   + 'var __fsDone=function(){if(__fsClosed)return;__fsClosed=true;try{db.close();}catch(e){}ART=map;renderList();};'
   + 'setTimeout(__fsDone,2500);'],
  ['if (!c) { ART = map; renderList(); return; }', 'if (!c) { __fsDone(); return; }'],
  ['cur.onerror = function () { ART = map; renderList(); };', 'cur.onerror = function () { __fsDone(); };'],
  ['} catch (e) { ART = map; renderList(); }', '} catch (e) { __fsDone(); }']
];

function patchPreset(code) {
  var c = code, ok = true;
  for (var i = 0; i < IDB_PATCH.length; i++) {
    if (c.indexOf(IDB_PATCH[i][0]) < 0) { ok = false; break; }
    c = c.split(IDB_PATCH[i][0]).join(IDB_PATCH[i][1]);
  }
  return ok ? c : code;
}

function presetCode() {
  return patchPreset(innerCode(PRESET));
}

function shotCode() {
  return innerCode(SHOT);
}

function duoCode() {
  return innerCode(DDUO);
}

function fptCode() {
  return innerCode(FPT);
}

function fptpvCode() {
  return innerCode(FPTPV);
}

function triCode() {
  return innerCode(TRI);
}

function perfCode() {
  return innerCode(PERF);
}

var INJECT_MAX_AGE = 120;

function jsResponse(body) {
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/javascript; charset=utf-8',
      'cache-control': 'public, max-age=' + INJECT_MAX_AGE
    }
  });
}

// 版本探测必须每次问线上，否则「点我刷新」永远不弹
function verResponse(body) {
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/javascript; charset=utf-8',
      'cache-control': 'no-store, must-revalidate'
    }
  });
}

var HOOKS = ['/js/app.js', '/js/settings-more.js', '/js/version-watch.js'];

var TAIL = '\n;try{import("/js/__fs_perf.js").catch(function(){});}catch(e){}\n'
  + ';try{import("/js/__fs_preset.js").catch(function(){});}catch(e){}\n'
  + ';try{import("/js/__fs_shot.js").catch(function(){});}catch(e){}\n'
  + ';try{import("/js/__fs_duo.js").catch(function(){});}catch(e){}\n'
  + ';try{import("/js/__fs_fpt.js").catch(function(){});}catch(e){}\n'
  + ';try{import("/js/__fs_fptpv.js").catch(function(){});}catch(e){}\n'
  + ';try{import("/js/__fs_tri.js").catch(function(){});}catch(e){}\n';

export async function onRequest(context) {
  var url = new URL(context.request.url);
  var path = url.pathname;
  if (path === '/js/build.js') {
    return verResponse('window.__LIVE_BUILD__="' + BUILD + '";');
  }
  if (path === '/js/__fs_preset.js') {
    return jsResponse(presetCode());
  }
  if (path === '/js/__fs_shot.js') {
    return jsResponse(shotCode());
  }
  if (path === '/js/__fs_duo.js') {
    return jsResponse(duoCode());
  }
  if (path === '/js/__fs_fpt.js') {
    return jsResponse(fptCode());
  }
  if (path === '/js/__fs_fptpv.js') {
    return jsResponse(fptpvCode());
  }
  if (path === '/js/__fs_tri.js') {
    return jsResponse(triCode());
  }
  if (path === '/js/__fs_perf.js') {
    return jsResponse(perfCode());
  }
  if (path === '/js/desktop/drag-grid.js') {
    var dres = await context.next();
    try {
      var dtext = await dres.text();
      return jsResponse(GUARD + dtext);
    } catch (e) {
      return dres;
    }
  }
  var res = await context.next();
  if (HOOKS.indexOf(path) >= 0) {
    try {
      var text = await res.text();
      return jsResponse(GUARD + text + TAIL);
    } catch (e) {
      return res;
    }
  }
  // 其余都是 App 自己的静态脚本：URL 带 ?v=<版本>，内容变了版本就变，可以长缓存；
  // 不带版本号的（少数手写引用）走条件请求，避免把旧内容钉死。
  return cacheable(res, url);
}

// 我们改写过内容的那几个脚本，URL 里的 ?v= 是 App 的版本、不会跟着我们的注入变，
// 所以不能 immutable，只能给一个短缓存，注入改动 2 分钟内到设备。
function withCache(res, sec) {
  try {
    if (!res || !res.ok) return res;
    var h = new Headers(res.headers);
    h.set('cache-control', 'public, max-age=' + sec);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  } catch (e) { return res; }
}

function cacheable(res, url) {
  try {
    if (!res || !res.ok) return res;
    var h = new Headers(res.headers);
    if (url.searchParams.get('v')) h.set('cache-control', 'public, max-age=31536000, immutable');
    else h.set('cache-control', 'public, max-age=0, must-revalidate');
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  } catch (e) { return res; }
}
