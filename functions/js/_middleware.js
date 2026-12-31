import { BUILD } from '../_ver.js';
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
// /js/__fs_preset.js：桌面布局预设的运行时代码。真正的源码在 functions/_preset.js 里，
// 以 <script>...</script> 字符串形式导出；这里剥掉壳子，当成模块吐给页面。
// /js/__fs_shot.js：预设缩略图的快照层（保存时抓桌面 DOM，避免缩略图跟真机不一致）。
// /js/__fs_duo.js：双头像组件放大层（卡片两行高，头像/气泡按卡面自适应）。
// /js/__fs_fpt.js：三格拍立得组件（三图卡改绘：斜贴白框相纸 + 胶带 + 透明底）。
// /js/__fs_fptpv.js：三格拍立得在组件库里的预览图。
// /js/__fs_tri.js：三图卡进「大组件」分类 + 浅色主题下的冷色调修正。
// /js/__fs_perf.js：桌面性能层（拖动期间让旧修复层静默、关组件卡模糊、挡弹层查询）。
// /js/app.js、/js/settings-more.js、/js/version-watch.js：在这些常驻脚本尾部挂动态 import，
// 把上面几个模块带起来，不用改 App 本体。

function innerCode(s) {
  var a = s.indexOf('>');
  var b = s.lastIndexOf('</scr');
  return (a > 0 && b > a) ? s.slice(a + 1, b) : '';
}

// 预设层原来读完组件照片不关 IndexedDB 连接，App 导入备份要 deleteDatabase 重建库时会被它卡住，
// 报「导入失败：IndexedDB 被其他页面占用，无法重建」。这里在吐给页面的代码里打补丁：
// 加上 onversionchange 让路 + 读完立刻 close（2.5s 兜底），不改 _preset.js 源文件。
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

function jsResponse(body) {
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/javascript; charset=utf-8',
      'cache-control': 'no-store, must-revalidate'
    }
  });
}

var HOOKS = ['/js/app.js', '/js/settings-more.js', '/js/version-watch.js'];

// App 自己（phone.html 的 init、desktop/drag-grid.js）打开 momo_widget_art_db_v1 后不关连接，
// 备份导入要 deleteDatabase 重建这个库时就会一直 blocked，最后报
// 「导入失败：IndexedDB 被其他页面占用，无法重建」。这里在所有 App 脚本前装一层兜底：
// 1) 任何连接收到 versionchange（有人要重建库）就让开关闭；
// 2) 把 deleteDatabase 换成「开库 → 清空所有表 → 关连接」，效果同样是重置数据，但不会被旧连接卡住。
var GUARD = ';(function(){try{'
  + 'var o=indexedDB.open.bind(indexedDB);'
  + 'indexedDB.open=function(){var r=o.apply(null,arguments);try{r.addEventListener("success",function(){'
  + 'try{r.result.addEventListener("versionchange",function(){try{r.result.close();}catch(e){}});}catch(e){}'
  + '});}catch(e){}return r;};'
  + 'var oc=indexedDB.open.bind(indexedDB);'
  + 'indexedDB.deleteDatabase=function(name){'
  + 'var api={onsuccess:null,onerror:null,onblocked:null,onupgradeneeded:null,result:undefined};'
  + 'api.addEventListener=function(){};api.removeEventListener=function(){};'
  + 'var fin=function(k){setTimeout(function(){try{api[k]&&api[k]({target:api,type:k});}catch(e){}},0);};'
  + 'try{var ro=oc(name);'
  + 'ro.onerror=function(){fin("onerror");};'
  + 'ro.onsuccess=function(){'
  + 'var db=ro.result,names=[],i;'
  + 'try{for(i=0;i<db.objectStoreNames.length;i++)names.push(db.objectStoreNames[i]);}catch(e){}'
  + 'var idx=0;'
  + 'var done=function(){try{db.close();}catch(e){}fin("onsuccess");};'
  + 'var next=function(){'
  + 'if(idx>=names.length)return done();'
  + 'var nm=names[idx++];'
  + 'try{var tx=db.transaction(nm,"readwrite");tx.objectStore(nm).clear();'
  + 'tx.oncomplete=next;tx.onerror=function(){next();};tx.onabort=function(){next();};}catch(e){next();}'
  + '};'
  + 'next();'
  + '};'
  + '}catch(e){fin("onerror");}'
  + 'return api;};'
  + '}catch(e){}})();\n';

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
    return jsResponse('window.__LIVE_BUILD__="' + BUILD + '";');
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
  var res = await context.next();
  if (HOOKS.indexOf(path) >= 0) {
    try {
      var text = await res.text();
      return jsResponse(GUARD + text + TAIL);
    } catch (e) {
      return res;
    }
  }
  return res;
}
