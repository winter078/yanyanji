// /phone 注入：
// 1) html/body background-color 跟主题底色（iOS 取色 → 不再压黑玻璃）
// 2) 关掉 .desk-light-top-scrim：那条 48px 深色渐变恰好定位在内容顶端（安全区下方），
//    它就是「状态栏下面那条灰」的来源；百宝箱没这层所以干净。
// 3) css 链接统一换版本号：以前 ?v= 写死，改了 CSS 她设备上永远拿旧的（多次“没变化”的元凶）

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
const KILL = '<style id="__fs_killscrim">.desk-light-top-scrim{display:none!important;visibility:hidden!important;opacity:0!important}</style>';
const TINT = '<script id="__fs_tint">' + [
  '(function(){',
  'var LIGHT="#f7f8fa", DARK="#15171b";',
  'function isLight(){var root=document.getElementById("phone-screen-root");var cls=(root&&root.className)||"";if(cls.indexOf("desk-theme-light")!==-1)return true;if(cls.indexOf("desk-theme-dark")!==-1)return false;return !document.documentElement.classList.contains("dark");}',
  'function apply(){var c=isLight()?LIGHT:DARK;try{document.documentElement.style.setProperty("background-color",c,"important");}catch(e){}try{if(document.body)document.body.style.setProperty("background-color",c,"important");}catch(e){}}',
  'function boot(){apply();setInterval(apply,500);var root=document.getElementById("phone-screen-root");if(root&&window.MutationObserver){new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:["class"]});}}',
  'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",boot);}else{boot();}',
  '})();',
  '</scr' + 'ipt>'
].join('');

const V = '20261229fs1';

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
