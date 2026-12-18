<div id="fsDiag" data-open="0">FS 正在测量…</div>
<script>
(function(){
  var el = document.getElementById('fsDiag');
  if (!el) return;
  var open = false;
  function px(v){ return (v == null || isNaN(v)) ? '?' : Math.round(v * 10) / 10; }
  function safeTop(){
    var v = getComputedStyle(document.documentElement).getPropertyValue('--fs-safe-top');
    if (v) return parseFloat(v);
    var d = document.createElement('div');
    d.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);width:0;pointer-events:none';
    document.body.appendChild(d);
    var h = d.getBoundingClientRect().height;
    d.remove();
    return h;
  }
  function update(){
    var active = document.querySelector('.view-page.active');
    if (active && active.id !== 'page-home') {
      el.style.display = 'none';
      return;
    }
    el.style.display = '';
    var vv = window.visualViewport;
    var st = safeTop();
    var vc = document.querySelector('.view-container');
    var shortText = 'FS ' + px(window.innerHeight);
    var fullText =
      'FS-TEST B  ' + (window.__BUILD__ || '') + '\n' +
      'standalone ' + (window.navigator.standalone ? 'yes' : 'no') + '  dpr ' + px(window.devicePixelRatio) + '\n' +
      'screen ' + px(screen.width) + '×' + px(screen.height) + '\n' +
      'inner  ' + px(window.innerWidth) + '×' + px(window.innerHeight) + '\n' +
      'visual ' + px(vv && vv.width) + '×' + px(vv && vv.height) + '\n' +
      'safe-top ' + px(st) + '  page-top ' + px(vc ? vc.getBoundingClientRect().top : null) + '\n' +
      'page-bottom ' + px(vc ? vc.getBoundingClientRect().bottom : null);
    el.textContent = open ? fullText : shortText;
    el.setAttribute('data-open', open ? '1' : '0');
  }
  update();
  setTimeout(update, 300);
  setTimeout(update, 1200);
  window.addEventListener('resize', update);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', update);
    window.visualViewport.addEventListener('scroll', update);
  }
  el.addEventListener('click', function(){ open = !open; update(); });
  try {
    var pages = document.querySelectorAll('.view-page');
    if (window.MutationObserver) {
      var mo = new MutationObserver(function(){ update(); });
      for (var i = 0; i < pages.length; i++) {
        mo.observe(pages[i], { attributes: true, attributeFilter: ['class'] });
      }
    }
  } catch (e) {}
  setTimeout(function(){
    try {
      var active = document.querySelector('.view-page.active');
      if (active && active.id === 'page-app-store' && typeof window.openPage === 'function') {
        window.openPage('page-home');
      }
    } catch (e) {}
  }, 2800);
})();
</script>
