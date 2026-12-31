// 开屏小兔素材：/assets/splash-yanyan-logo.png → 外链透明 PNG（仓库不存二进制）
// 只拦截这一个路径，其余 /assets/* 请求正常回落到静态资源
const UPSTREAM = 'https://aka.doubaocdn.com/s/D6yqGrM8OU';

export async function onRequest(context) {
  const req = context.request;
  try {
    const r = await fetch(UPSTREAM, { cf: { cacheEverything: true, cacheTtl: 604800 } });
    if (r.ok) {
      return new Response(req.method === 'HEAD' ? null : r.body, {
        status: 200,
        headers: {
          'content-type': 'image/png',
          'cache-control': 'public, max-age=600, s-maxage=3600',
          'access-control-allow-origin': '*',
        },
      });
    }
  } catch (e) {}
  return context.next();
}
