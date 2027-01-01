// 给带 ?v=<版本> 的 css 长缓存；另外给 /css/base.css 末尾追加开屏覆盖样式（head 里第一张样式表）
// 开屏样式在 head 解析阶段生效，第一帧就是新视觉，不会闪旧图
// base.css 的 max-age 调到 60s：开屏改色后几分钟内就能在手机上刷到，不用等 10 分钟
import { SPLASH_CSS } from '../_splash.js';

// fs-dim1：切页时“退走的那一页”压一层暗，做出前后层次（苹果的层次感来自这里）
// 命中条件：desktop.js 切页时会给退走的页加 .is-page-transitioning 并摘掉 .active，新页则带 .active
// 纯 CSS，不改任何 JS；全站没有别处用 .view-page::after，不会覆盖
var DIM_CSS = [
  '.view-page.is-page-transitioning:not(.active)::after{',
  "  content:'';",
  '  position:absolute;',
  '  inset:0;',
  '  background:#000;',
  '  opacity:0;',
  '  pointer-events:none;',
  '  z-index:2147483000;',
  '  animation:fsDimIn .38s cubic-bezier(.32,.72,0,1) forwards;',
  '}',
  '@keyframes fsDimIn{from{opacity:0}to{opacity:.14}}',
  '@media (prefers-reduced-motion: reduce){',
  '  .view-page.is-page-transitioning:not(.active)::after{animation:none!important;opacity:0!important}',
  '}'
].join('\r\n');

export async function onRequest(context) {
  var url = new URL(context.request.url);
  var isBase = url.pathname === '/css/base.css';
  var res = await context.next();

  if (isBase && res && res.ok) {
    var ct = res.headers.get('content-type') || '';
    if (ct.indexOf('text/css') !== -1) {
      var css = await res.text();
      var hb = new Headers(res.headers);
      hb.delete('content-length');
      hb.set('cache-control', 'public, max-age=60');
      return new Response(css + '\r\n' + SPLASH_CSS + '\r\n' + DIM_CSS, { status: 200, headers: hb });
    }
  }

  try {
    if (res && res.ok && url.search && url.search.indexOf('v=') !== -1) {
      var h = new Headers(res.headers);
      h.set('cache-control', 'public, max-age=31536000, immutable');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
    }
  } catch (e) {}
  return res;
}
