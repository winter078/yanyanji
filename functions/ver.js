import { BUILD } from './_ver.js';

/* 只告诉前端"线上现在是什么版本"，不缓存，1 个请求几十字节。
   小手机自己会拿它跟自己加载到的版本比，不一样就在顶部弹一条"有新版本 · 刷新"。 */
export async function onRequest() {
  var body = JSON.stringify({ build: BUILD, at: Date.now() });
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store, no-cache, must-revalidate, max-age=0',
      'access-control-allow-origin': '*'
    }
  });
}
