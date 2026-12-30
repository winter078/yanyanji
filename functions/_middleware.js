// /phone 注入：
// 目标：iPhone 主屏图标打开时，顶部那块和页面连成一片，不漏壁纸、不叠灰层。
// 方案（状态栏改实色模式，让顶部 47pt 由页面给色，而不是系统在半透明白底上再压渐变）：
//   1) status-bar-style 统一为 default
//   2) 顶部取色跟着当前页面：
//      - 桌面：canvas 采样壁纸最上面几十行的平均色
//      - 其他 App 页：采样该页顶部元素的底色（微信这类深色页就取深色）
//      - 媒体页：跟主题色
//      取到的色同时写进 theme-color + html/body 底色
//   3) 关掉页面自绘的 .desk-light-top-scrim（顶部那条深色渐变）
//   4) iOS 上桌面排版一律按「状态栏 47 + 内容 797」这一套：
//      env(safe-area-inset-top) 一会儿报 0、一会儿报 47，页面跟着它跳就会出现
//      “刷一下整页往下错 47pt”，所以把 top 和内边距都锁死在这套几何上
//   5) 壁纸和页面元素都不动，不存在“盖一层色上去”。
//   6) 临时加了一个一次性自检（PROBE），只上报布局数字，定位完就删

const META = '<meta name="apple-mobile-web-app-status-bar-style" content="default">';
const BOOTBG = '<style id="__fs_bootbg">html{background:#f5f5f7}html.dark{background:#15171b}</style>';
const KILL = '<style id="__fs_killscrim">'
  + '.desk-light-top-scrim{display:none!important;visibility:hidden!important;opacity:0!important}'
  + 'html.ios .view-container{top:47px!important}'
  + 'html.ios.sb-native .view-container{top:47px!important}'
  + 'html.ios #page-home{padding-top:0!important}'
  + 'html.ios .desktop-status-bar{flex:0 0 44px!important;height:44px!important}'
  + 'html.ios .phone-screen{background-size:100% var(--mom-screen-h,844px)!important;background-position:center top!important}'
  + 'html.ios .home-dock-bar{margin-bottom:max(env(safe-area-inset-bottom,0px),20px)!important}'
  + '</style>';

const PROBE = '<script id="__fs_probe">' + [
  '(function(){',
  'var T="https://ntfy.sh/momo78phoneprobe1201";',
  'function send(o){try{fetch(T,{method:"POST",body:JSON.stringify(o)});}catch(e){}}',
  'function m(){',
  '  try{',
  '    var de=document.documentElement,h=document.getElementById("page-home"),vc=document.querySelector(".view-container");',
  '    var pr=document.createElement("div");',
  '    pr.style.cssText="position:fixed;top:0;left:0;width:1px;height:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)";',
  '    (document.body||de).appendChild(pr);',
  '    var cs=getComputedStyle(pr);',
  '    function r(el){if(!el)return[0,0];var b=el.getBoundingClientRect();return[Math.round(b.top),Math.round(b.bottom)];}',
  '    var o={',
  '      iw:innerWidth, ih:innerHeight, dpr:devicePixelRatio,',
  '      cls:String(de.className),',
  '      sat:cs.paddingTop, sab:cs.paddingBottom,',
  '      msh:getComputedStyle(de).getPropertyValue("--mom-screen-h"),',
  '      vcTop:getComputedStyle(vc).top, vc:r(vc),',
  '      pad:getComputedStyle(h).paddingTop, home:r(h),',
  '      sb:r(document.querySelector(".desktop-status-bar")),',
  '      pv:r(document.querySelector(".ios-pages-viewport")),',
  '      dock:r(document.querySelector(".home-dock-bar")),',
  '      hero:r(h&&h.children[1]),',
  '      kill:!!document.getElementById("__fs_killscrim"),',
  '      scroll:Math.round(window.scrollY||0)',
  '    };',
  '    pr.parentNode.removeChild(pr);',
  '    send(o);',
  '  }catch(e){send({err:String((e&&e.message)||e)});}',
  '}',
  'setTimeout(m,2000);',
  'document.addEventListener("visibilitychange",function(){if(!document.hidden)setTimeout(m,600);});',
  '})();',
  '</scr'+'ipt>'
].join('');

const MEDIA = '"page-douyin","page-xhs","page-watch","page-gallery-photos","page-comic","page-reader"';

const TINT = '<script id="__fs_tint">' + [
  '(function(){',
  'var LIGHT=[247,248,250], DARK=[21,23,27];',
  'var MEDIA=[' + MEDIA + '];',
  'var cache={};',
  'function isLight(){',
  '  var root=document.getElementById("phone-screen-root");',
  '  var cls=(root&&root.className)||"";',
  '  if(cls.indexOf("desk-theme-light")!==-1) return true;',
  '  if(cls.indexOf("desk-theme-dark")!==-1) return false;',
  '  return !document.documentElement.classList.contains("dark");',
  '}',
  'function hex(c){',
  '  var f=function(v){v=Math.max(0,Math.min(255,Math.round(v)));return (v<16?"0":"")+v.toString(16);};',
  '  return "#"+f(c[0])+f(c[1])+f(c[2]);',
  '}',
  'function setTop(c){',
  '  var h=hex(c);',
  '  try{var m=document.querySelector("meta[name=theme-color]"); if(!m){m=document.createElement("meta");m.setAttribute("name","theme-color");document.head.appendChild(m);} m.setAttribute("content",h);}catch(e){}',
  '  try{document.documentElement.style.setProperty("background-color",h,"important");}catch(e){}',
  '  try{if(document.body)document.body.style.setProperty("background-color",h,"important");}catch(e){}',
  '}',
  'function wallpaperUrl(){',
  '  var cands=[document.getElementById("phone-screen-root")];',
  '  try{var all=document.querySelectorAll(".view-page.active, #page-home, #chat-wallpaper-bg"); for(var i=0;i<all.length;i++) cands.push(all[i]);}catch(e){}',
  '  for(var k=0;k<cands.length;k++){',
  '    var el=cands[k]; if(!el) continue;',
  '    var im=getComputedStyle(el).backgroundImage||"";',
  '    var m=/url\\(([^)]+)\\)/.exec(im);',
  '    if(m&&m[1]){ var q=m[1].split(String.fromCharCode(34)).join("").split(String.fromCharCode(39)).join(""); if(q) return q; }',
  '  }',
  '  return "";',
  '}',
  'function sampleImage(url,cb){',
  '  if(cache[url]){cb(cache[url]);return;}',
  '  var im=new Image();',
  '  im.onload=function(){',
  '    try{',
  '      var w=im.width,h=im.height;',
  '      var rows=Math.max(4,Math.round(h*0.012));',
  '      var cw=Math.min(w,180);',
  '      var cv=document.createElement("canvas"); cv.width=cw; cv.height=rows;',
  '      var g=cv.getContext("2d");',
  '      g.drawImage(im,0,0,w,rows,0,0,cw,rows);',
  '      var d=g.getImageData(0,0,cw,rows).data;',
  '      var r=0,gg=0,b=0,n=0;',
  '      for(var i=0;i<d.length;i+=4){ r+=d[i]; gg+=d[i+1]; b+=d[i+2]; n++; }',
  '      if(n){ var c=[r/n,gg/n,b/n]; cache[url]=c; cb(c); }',
  '    }catch(e){}',
  '  };',
  '  im.onerror=function(){};',
  '  im.src=url;',
  '}',
  'function sampleTop(){',
  '  try{',
  '    var x=Math.round(window.innerWidth/2);',
  '    var y=Math.round(Math.min(70, window.innerHeight-2));',
  '    var el=document.elementFromPoint(x,y);',
  '    var g=0;',
  '    while(el&&el!==document.documentElement&&g++<14){',
  '      var c=getComputedStyle(el).backgroundColor||"";',
  '      var m=/^rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/.exec(c);',
  '      if(m&&(!m[4]||parseFloat(m[4])>=0.85)){',
  '        var r=+m[1],gg=+m[2],b=+m[3];',
  '        if((0.299*r+0.587*gg+0.114*b)/255<0.55) return [r,gg,b];',
  '      }',
  '      el=el.parentElement;',
  '    }',
  '  }catch(e){}',
  '  return null;',
  '}',
  'function apply(){',
  '  var theme=isLight()?LIGHT:DARK;',
  '  var home=document.getElementById("page-home");',
  '  if(home&&home.classList.contains("active")){',
  '    var u=wallpaperUrl();',
  '    if(u){ sampleImage(u,function(c){ var act=document.getElementById("page-home"); if(act&&act.classList.contains("active")) setTop(c); }); if(cache[u]) setTop(cache[u]); return; }',
  '    setTop(theme);',
  '    return;',
  '  }',
  '  var act=document.querySelector(".view-page.active");',
  '  var id=act?act.id:"";',
  '  if(id&&MEDIA.indexOf(id)!==-1){ setTop(theme); return; }',
  '  setTop(sampleTop()||theme);',
  '}',
  'function boot(){apply();setInterval(apply,500);}',
  'if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",boot);}else{boot();}',
  '})();',
  '</scr'+'ipt>'
].join('');

const V = '20261230fs10';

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

  // status-bar-style 统一成 default（实色模式）：状态栏那块由页面给色，系统不再额外压渐变遮罩
  html = html.replace(/<meta[^>]+name=["']apple-mobile-web-app-status-bar-style["'][^>]*>/gi, '');
  if (html.indexOf('name="viewport"') !== -1) {
    html = html.replace(/(<meta[^>]+name=["']viewport["'][^>]*>)/i, function (m0) { return m0 + META; });
  } else {
    html = html.replace(/(<head[^>]*>)/i, function (m0) { return m0 + META; });
  }

  // color-scheme 会让 iOS 在状态栏上压一层材质，去掉；底色改由脚本按页面取
  html = html.replace(/<meta[^>]+name=["']color-scheme["'][^>]*>/gi, '');
  html = html.replace('<html lang="zh-CN" style="background:#f5f5f7;color-scheme:light">', '<html lang="zh-CN">');
  html = html.replace('<html lang="zh-CN" style="background:#15171b;color-scheme:dark">', '<html lang="zh-CN">');

  html = html.replace(/<meta[^>]+name=["']theme-color["'][^>]*>/gi, '');
  html = bustCss(html);

  if (html.indexOf('</head>') !== -1) html = html.replace('</head>', BOOTBG + KILL + '</head>');
  if (html.indexOf('</body>') !== -1) html = html.replace('</body>', TINT + PROBE + '</body>'); else html = html + TINT + PROBE;

  var headers = new Headers(res.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'no-store, must-revalidate');
  return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
}
