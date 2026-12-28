// 对照页 /phone-clean：页头跟百宝箱一字不差，内容只有一层浅蓝底，用来判断“顶部那片黑”到底来自页面还是来自小手机内容
export async function onRequest(context) {
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#16181b">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>对照页</title>
</head>
<body style="margin:0">
<div style="position:fixed;left:0;top:0;right:0;bottom:0;background:#c9d7e4;color:#111;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:-apple-system,'PingFang SC',sans-serif">
<div style="font-size:34px;font-weight:700">对照页</div>
<div style="font-size:15px;opacity:.65;text-align:center;line-height:1.6">顶部应该是浅蓝、深色时间<br>没有黑玻璃、没有渐变</div>
<div id="diag" style="font-size:13px;opacity:.6"></div>
</div>
<script>
(function(){
  var d=document.getElementById('diag');
  function t(){ var vv=window.visualViewport; d.textContent='ih '+Math.round(window.innerHeight)+'  vv '+(vv?Math.round(vv.height):-1)+'  scr '+Math.round(window.screen.height)+'  cH '+Math.round(document.documentElement.clientHeight); }
  t(); setInterval(t,800);
})();
</script>
</body>
</html>`;
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store, must-revalidate'
    }
  });
}
