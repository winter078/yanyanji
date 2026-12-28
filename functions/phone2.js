// /phone2：把当前 /phone 原样再登一份，用来验证「新装一个图标会不会就是干净的」
export async function onRequest(context) {
  const url = new URL(context.request.url);
  const res = await fetch(new URL('/phone', url.origin).toString(), {
    headers: { 'accept': 'text/html' }
  });
  const html = await res.text();
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store, must-revalidate'
    }
  });
}
