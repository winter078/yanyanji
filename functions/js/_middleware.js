import { BUILD } from '../_ver.js';

// /js/build.js：版本监听要的「线上版本」。原文件里没有 __LIVE_BUILD__，
// 所以页面永远判断不出自己是旧版，也就从来不会弹「点我刷新」。
export async function onRequest(context) {
  var url = new URL(context.request.url);
  if (url.pathname !== '/js/build.js') return context.next();
  var body = 'window.__LIVE_BUILD__="' + BUILD + '";';
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/javascript; charset=utf-8',
      'cache-control': 'no-store, must-revalidate'
    }
  });
}
