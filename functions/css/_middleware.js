// 给带 ?v=<版本> 的 css 长缓存；另外给 /css/base.css 末尾追加开屏覆盖样式（head 里第一张样式表）
// 开屏样式在 head 解析阶段生效，第一帧就是新视觉，不会闪旧图
// base.css 的 max-age 调到 60s：开屏改色后几分钟内就能在手机上刷到，不用等 10 分钟
import { SPLASH_CSS } from '../_splash.js';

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
      return new Response(css + '\r\n' + SPLASH_CSS, { status: 200, headers: hb });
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
