// /phone 注入：
// 1) .desk-light-top-scrim 关掉（顶部灰带的来源）
// 2) html/body background-color 只在【桌面页】跟桌面主题；
//    进其他 App 页时跟随当前页自己的底色（否则深色聊天页会被取成浅色 = 顶部白条）
// 3) css 链接换版本号，绕开写死的 ?v= 缓存

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
const KILL = '<style id="__fs_killscrim">.desk-light-top-scrim{display:none!important;visibility:hidden!important;opacity:0!important}</style>';
const TINT = '<script id="__fs_tint">' + [
  '(function(){',
  'var LIGHT="#f7f8fa", DARK="#15171b";',
  'function isLight(){',
  '  var root=document.getElementById("phone-screen-root");',
  '  var cls=(root&&root.className)||"";',
  '  if(cls.indexOf("desk-theme-light")!==-1) return true;',
  '  if(cls.indexOf("desk-theme-dark")!==-1) return false;',
  '  return !document.documentElement.classList.contains("dark");',
  '}',
  'function pageOwnColor(){',
  '  try{',
  '    var b=document.body;',
  '    if(!b) return null;',
  '    var c=getComputedStyle(b).backgroundColor||"";',
  '    if(c && c.indexOf("rgb")===0) return c;',
  '  }catch(e){}',
  '  return null;',
  '}',
  'function setBoth(c){',
  '  try{document.documentElement.style.setProperty("background-color",c,"important");}catch(e){}',
  '  try{if(document.body)document.body.style.setProperty("background-color",c,"important");}catch(e){}',
  '}',
  'function clearBoth(){',
  '  try{document.documentElement.style.removeProperty("background-color");}catch(e){}',
  '  try{if(document.body)document.body.style.removeProperty("background-color");}catch(e){}',
  '}',
  'function apply(){',
  '  var home=document.getElementById("page-home");',
  '  var homeActive=!!(home&&home.classList.contains("active"));',
  '  if(homeActive){ setBoth(isLight()?LIGHT:DARK); return; }',
  '  clearBoth();',
  '  var c=pageOwnColor();',
  '  if(c) setBoth(c);',
  '}',
  'function boot(){apply();setInterval(apply,400);}',
  'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",boot);}else{boot();}',
  '})();',
  '</scr'+'ipt>'
].join('');

const V = '20261229fs2';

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

  html = bustCss(html);

  if (html.indexOf('</head>') !== -1) html = html.replace('</head>', KILL + '</head>');
  if (html.indexOf('</body>') !== -1) html = html.replace('</body>', TINT + '</body>'); else html = html + TINT;

  var headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
}
