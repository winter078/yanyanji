// /phone 注入：
// 1) 关掉 .desk-light-top-scrim（顶部灰带来源之一）
// 2) html/body 底色按当前页取色（桌面=主题；App 页=顶部可见元素底色；媒体页=主题）
// 3) 壁纸接色：壁纸既可能挂在 #phone-screen-root，也可能挂在 body（页面 JS 会写到两者），
//    所以两个都补；渐变叠在背景层最前面（在内容之下），不盖任何元素。
//    范围 0–116px：0–60 不透明，86 降到 0.8，116 完全透明。

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
const KILL = '<style id="__fs_killscrim">.desk-light-top-scrim{display:none!important;visibility:hidden!important;opacity:0!important}</style>';
const MEDIA = '"page-douyin","page-xhs","page-watch","page-gallery-photos","page-comic","page-reader"';
const TINT = '<script id="__fs_tint">' + [
  '(function(){',
  'var LIGHT="#f7f8fa", DARK="#15171b";',
  'var BLEND="linear-gradient(180deg,rgba(247,248,250,1) 0px,rgba(247,248,250,1) 60px,rgba(247,248,250,0.8) 86px,rgba(247,248,250,0) 116px)";',
  'var MARK="rgba(247,248,250,0) 116px)";',
  'var MEDIA=[' + MEDIA + '];',
  'function isLight(){',
  '  var root=document.getElementById("phone-screen-root");',
  '  var cls=(root&&root.className)||"";',
  '  if(cls.indexOf("desk-theme-light")!==-1) return true;',
  '  if(cls.indexOf("desk-theme-dark")!==-1) return false;',
  '  return !document.documentElement.classList.contains("dark");',
  '}',
  'function setBoth(c){',
  '  try{document.documentElement.style.setProperty("background-color",c,"important");}catch(e){}',
  '  try{if(document.body)document.body.style.setProperty("background-color",c,"important");}catch(e){}',
  '}',
  'function sampleTop(){',
  '  try{',
  '    var x=Math.round(window.innerWidth/2);',
  '    var y=Math.round(Math.min(70, window.innerHeight-2));',
  '    var el=document.elementFromPoint(x,y);',
  '    var g=0;',
  '    while(el&&el!==document.documentElement&&g++<14){',
  '      var c=getComputedStyle(el).backgroundColor||"";',
  '      var m=/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(c);',
  '      if(m&&(!m[4]||parseFloat(m[4])>=0.85)){',
  '        var r=+m[1],gg=+m[2],b=+m[3];',
  '        return [r,gg,b,(0.299*r+0.587*gg+0.114*b)/255];',
  '      }',
  '      el=el.parentElement;',
  '    }',
  '  }catch(e){}',
  '  return null;',
  '}',
  'function patch(el){',
  '  if(!el) return;',
  '  var cur=getComputedStyle(el).backgroundImage||"";',
  '  if(cur==="none") return;',
  '  if(cur.indexOf(MARK)!==-1) return;',
  '  try{ el.style.setProperty("background-image",BLEND+", "+cur,"important"); }catch(e){}',
  '}',
  'function blendWallpaper(){',
  '  patch(document.getElementById("phone-screen-root"));',
  '  patch(document.body);',
  '}',
  'function apply(){',
  '  var themeColor=isLight()?LIGHT:DARK;',
  '  var home=document.getElementById("page-home");',
  '  if(home&&home.classList.contains("active")){',
  '    setBoth(themeColor);',
  '    if(isLight()) blendWallpaper();',
  '    return;',
  '  }',
  '  var act=document.querySelector(".view-page.active");',
  '  var id=act?act.id:"";',
  '  if(id&&MEDIA.indexOf(id)!==-1){ setBoth(themeColor); return; }',
  '  var s=sampleTop();',
  '  if(s&&s[3]<0.55){ setBoth("rgb("+s[0]+","+s[1]+","+s[2]+")"); return; }',
  '  setBoth(themeColor);',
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
