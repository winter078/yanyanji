// 双头像组件（fs-skin-duo）放大：卡片改成两行高，头像/气泡/小字按卡面尺寸自适应放大
export const DDUO = '<script id="__fs_duo">' + `(function(){
  if(window.__fsDuoFit) return;
  window.__fsDuoFit = 1;

  var CSS = '#page-home .photo-widget.fs-skin-duo{grid-row:span 2!important}'
    + '#page-home .photo-widget.fs-skin-duo .fsd-col{gap:var(--fsd-gap,5px)!important}'
    + '#page-home .photo-widget.fs-skin-duo .fsd-av,'
    + '#page-home .photo-widget.fs-skin-duo .fsd-av.pw-photo{width:var(--fsd-av,64px)!important;height:var(--fsd-av,64px)!important;border-radius:50%!important;flex:0 0 auto!important}'
    + '#page-home .photo-widget.fs-skin-duo .fsd-av img{width:100%!important;height:100%!important;object-fit:cover!important}'
    + '#page-home .photo-widget.fs-skin-duo .fsd-bubble{font-size:var(--fsd-bf,14px)!important;padding:var(--fsd-bpad,7px) var(--fsd-bpadx,12px)!important;border-radius:var(--fsd-br,13px)!important;max-width:var(--fsd-bmax,120px)!important;line-height:1!important}'
    + '#page-home .photo-widget.fs-skin-duo .fsd-lb{font-size:var(--fsd-lf,12.5px)!important}';

  function css() {
    if (document.getElementById('__fs_duo_css')) return;
    var st = document.createElement('style');
    st.id = '__fs_duo_css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function fit(c) {
    var gr = c.style.gridRow || '';
    if (gr.indexOf('span 2') < 0) {
      var base = 'auto';
      if (gr) {
        var p = gr.split('/')[0] || '';
        p = p.split(' ').join('');
        if (p && p.indexOf('span') < 0) base = p;
      }
      c.style.gridRow = base + ' / span 2';
    }
    var h = c.clientHeight || 0;
    var w = c.clientWidth || 0;
    if (!h || !w) return;
    var av = Math.round(Math.max(44, Math.min(96, h * 0.40)));
    var cap = Math.round(w * 0.26);
    if (av > cap) av = cap;
    c.style.setProperty('--fsd-av', av + 'px');
    c.style.setProperty('--fsd-bf', Math.round(Math.max(11, Math.min(18, h * 0.082))) + 'px');
    c.style.setProperty('--fsd-bpad', Math.round(Math.max(4, Math.min(9, h * 0.045))) + 'px');
    c.style.setProperty('--fsd-bpadx', Math.round(Math.max(9, Math.min(16, h * 0.072))) + 'px');
    c.style.setProperty('--fsd-br', Math.round(Math.max(9, Math.min(16, h * 0.07))) + 'px');
    c.style.setProperty('--fsd-lf', Math.round(Math.max(10, Math.min(16, h * 0.074)) * 10) / 10 + 'px');
    c.style.setProperty('--fsd-gap', Math.round(Math.max(3, Math.min(10, h * 0.038))) + 'px');
    c.style.setProperty('--fsd-bmax', Math.round(w * 0.36) + 'px');
  }

  function all() {
    css();
    var list = document.querySelectorAll('.photo-widget.fs-skin-duo');
    for (var i = 0; i < list.length; i++) fit(list[i]);
  }

  var tm = 0;
  function soon() {
    if (tm) return;
    tm = setTimeout(function(){ tm = 0; all(); }, 60);
  }

  all();
  setTimeout(all, 300);
  setTimeout(all, 1200);
  setTimeout(all, 2600);
  setInterval(all, 1500);
  window.addEventListener('resize', soon);
  window.addEventListener('orientationchange', function(){ setTimeout(all, 200); });
  try {
    var mo = new MutationObserver(soon);
    var host = document.getElementById('page-home') || document.body;
    mo.observe(host, { childList: true, subtree: true });
  } catch (e) {}
})();
` + '</scr' + 'ipt>';
