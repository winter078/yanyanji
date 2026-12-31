// 软件图标代理：把 /icons/*.png 换成小兔子图标（源图存放于外链，仓库不存二进制）
// 命中下面的路径时返回外链图；其余 /icons/*（如 splash、_icon-master）原样放行给静态资源
const MAP = {
  '/icons/apple-touch-icon.png': 'https://aka.doubaocdn.com/s/cj9snwMVR5',
  '/icons/icon-192.png': 'https://aka.doubaocdn.com/s/ZZvjRjAgRA',
  '/icons/icon-512.png': 'https://aka.doubaocdn.com/s/fgK2h81IpV',
};

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const upstream = MAP[url.pathname];
  if (!upstream) return context.next();

  try {
    const r = await fetch(upstream, { cf: { cacheEverything: true, cacheTtl: 604800 } });
    if (r.ok) {
      const body = context.request.method === 'HEAD' ? null : r.body;
      return new Response(body, {
        status: 200,
        headers: {
          'content-type': 'image/png',
          'cache-control': 'public, max-age=86400, s-maxage=604800',
          'access-control-allow-origin': '*',
        },
      });
    }
  } catch (e) {}

  return Response.redirect(new URL('/icons/_icon-master.png', url.origin).toString(), 302);
}
