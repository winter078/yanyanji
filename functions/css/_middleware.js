// 给带 ?v=<版本> 的 css 长缓存：改了版本号才会重新拉，不再每次开页面都回来验一遍
export async function onRequest(context) {
  var res = await context.next();
  try {
    var url = new URL(context.request.url);
    if (res && res.ok && url.search && url.search.indexOf('v=') !== -1) {
      var h = new Headers(res.headers);
      h.set('cache-control', 'public, max-age=31536000, immutable');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
    }
  } catch (e) {}
  return res;
}
