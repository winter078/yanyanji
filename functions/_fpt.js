// 三格拍立得组件：把内置三图卡（pw-trip，4×2）用 CSS 重绘成三张斜贴白框相纸 + 顶部胶带 + 透明卡片底。
// 不新造 widget 类型：换图直接复用 App 内置的 triggerPickWidgetPhoto(id, idx)，照片仍存 IndexedDB。
// "开了拍立得皮肤"的 widget id 记在 localStorage: momo_fpt_ids_v1。
export const FPT = '<script id="__fs_fpt">' + `(function () {
  if (window.__fsFpt) return;
  window.__fsFpt = 1;

  var KEY = 'momo_desktop_layout_v5';
  var MKEY = 'momo_fpt_ids_v1';
  var PPE = '#phone-screen-root #page-home ';

  var CSS = PPE + '.photo-widget.pw-trip.fs-fpt{background:none!important;border:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;overflow:visible!important}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-inner{height:100%;display:flex;flex-direction:column;justify-content:center;gap:0;padding:0;box-sizing:border-box;overflow:visible}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-photos{display:flex;align-items:center;justify-content:center;gap:1%;flex:1 1 auto;min-height:0;overflow:visible}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-caption{display:none!important}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-photo{position:relative;flex:0 1 30%;max-width:30%;aspect-ratio:1/1.33;height:auto;background:#fbfbfb!important;border-radius:2px!important;box-shadow:0 7px 16px rgba(28,32,44,.22),0 1px 0 rgba(255,255,255,.9) inset!important;overflow:visible!important;transform-origin:50% 35%}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-photo:nth-child(1){transform:rotate(-7deg) translateY(2.5%)}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-photo:nth-child(2){transform:rotate(0.6deg) translateY(-1.5%)}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-photo:nth-child(3){transform:rotate(7deg) translateY(2.5%)}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .fpt-fit{position:absolute!important;left:5.5%!important;right:5.5%!important;top:4.6%!important;bottom:17%!important;overflow:hidden!important;background:#e9eaf0!important;border-radius:1px!important}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .fpt-fit img,.photo-widget.pw-trip.fs-fpt .trip-photo>img{position:absolute!important;left:0!important;right:0!important;top:0!important;bottom:0!important;width:100%!important;height:100%!important;object-fit:cover!important;border-radius:0!important;display:block!important}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-empty{position:absolute!important;left:5.5%!important;right:5.5%!important;top:5%!important;bottom:17%!important;height:auto!important;background:#f1f2f4!important;display:flex!important;align-items:center!important;justify-content:center!important;font-size:0!important}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-empty span{display:none!important}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-empty::after{content:"轻点添加照片";font:600 var(--fpt-tx,10px)/1.2 -apple-system,sans-serif;color:#b3b9c4;white-space:nowrap}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-photo::after{content:"";position:absolute;left:50%;top:-5.5%;width:54%;height:11%;margin-left:-27%;background:rgba(222,225,231,.95);border-radius:1px;box-shadow:0 1px 2px rgba(20,24,35,.10);transform:rotate(-2.5deg)}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-photo:nth-child(2)::after{transform:rotate(1.5deg)}'
    + PPE + '.photo-widget.pw-trip.fs-fpt .trip-photo:nth-child(3)::after{transform:rotate(3deg)}'
    + '.fpt-pv{background:#eceef2!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:5%!important;overflow:hidden!important}'
    + '.fpt-pv i{display:block;width:26%;height:64%;background:#fff;border-radius:2px;box-shadow:0 2px 6px rgba(28,32,44,.18);font-style:normal}'
    + '.fpt-pv i:nth-child(1){transform:rotate(-8deg)}'
    + '.fpt-pv i:nth-child(2){transform:rotate(1deg) translateY(-3%)}'
    + '.fpt-pv i:nth-child(3){transform:rotate(8deg)}';

  function css() {
    if (document.getElementById('__fs_fpt_css')) return;
    var st = document.createElement('style');
    st.id = '__fs_fpt_css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function ids() {
    try {
      var a = JSON.parse(localStorage.getItem(MKEY) || '{}');
      return (a && typeof a === 'object') ? a : {};
    } catch (e) { return {}; }
  }
  function saveIds(o) {
    try { localStorage.setItem(MKEY, JSON.stringify(o)); } catch (e) {}
  }

  // 把照片包进 .fpt-fit 内框，做出相纸白边（照片会被裁在内框里）
  function wrap(c) {
    var ph = c.querySelectorAll('.trip-photo');
    for (var i = 0; i < ph.length; i++) {
      var f = ph[i];
      var img = f.querySelector(':scope > img');
      if (!img) continue;
      var box = f.querySelector(':scope > .fpt-fit');
      if (!box) {
        box = document.createElement('div');
        box.className = 'fpt-fit';
        f.appendChild(box);
      }
      if (img.parentNode !== box) box.appendChild(img);
    }
  }

  function scan() {
    css();
    var o = ids();
    var cards = document.querySelectorAll('[data-photo-widget-id]');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var id = c.getAttribute('data-photo-widget-id');
      if (o[id]) {
        if (!c.classList.contains('fs-fpt')) c.classList.add('fs-fpt');
        wrap(c);
        var h = c.clientHeight || 0;
        var t = Math.round(Math.max(8, Math.min(13, h * 0.062)) * 10) / 10;
        c.style.setProperty('--fpt-tx', t + 'px');
      } else if (c.classList.contains('fs-fpt')) {
        c.classList.remove('fs-fpt');
      }
    }
  }

  function updateCount() {
    var tabs = document.querySelectorAll('#widget-add-center-modal .widget-lib-tab');
    for (var i = 0; i < tabs.length; i++) {
      var cat = tabs[i].getAttribute('data-wcat');
      var pn = document.querySelector('#widget-add-center-modal [data-wpanel="' + cat + '"]');
      var n = pn ? pn.querySelectorAll('.widget-select-item').length : 0;
      var sp = tabs[i].querySelector('.count');
      if (sp) sp.textContent = String(n);
    }
  }

  function addLib() {
    var list = document.querySelector('#widget-add-center-modal [data-wpanel="large"] .widget-lib-list');
    if (!list) return;
    if (list.querySelector('[data-fptitem]')) { updateCount(); return; }
    var html = '<div class="widget-select-item" data-fptitem="1" data-wide="1" onclick="__fsFptAdd()">'
      + '<div class="widget-select-icon fpt-pv"><i></i><i></i><i></i></div>'
      + '<div class="widget-select-info"><div class="widget-select-name">三格拍立得 · 透明底</div>'
      + '<div class="widget-select-desc">三张白框相纸斜贴，点照片换图</div></div>'
      + '<div class="widget-select-span">整行·高</div></div>';
    list.insertAdjacentHTML('beforeend', html);
    updateCount();
  }

  function hookLib() {
    if (window.__fsFptHooked) return;
    if (typeof window.openAddWidgetModal !== 'function') return;
    window.__fsFptHooked = 1;
    var orig = window.openAddWidgetModal;
    window.openAddWidgetModal = function () {
      var r = orig.apply(this, arguments);
      setTimeout(addLib, 40);
      setTimeout(addLib, 260);
      return r;
    };
  }

  window.__fsFptAdd = function () {
    // 组件库这个弹层要靠 openAddWidgetModal(pageIndex) 记下“往哪一页加”，
    // 少这一步 insertWidgetToCurrentPage 会直接 return。
    try {
      if (typeof window.openAddWidgetModal === 'function') {
        window.openAddWidgetModal((typeof window.getDesktopPageIndex === 'function') ? window.getDesktopPageIndex() : 0);
      }
    } catch (e) {}
    var before = {};
    try {
      var d0 = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d0 && d0.pages) {
        for (var p = 0; p < d0.pages.length; p++) {
          var w0 = d0.pages[p].widgets || [];
          for (var q = 0; q < w0.length; q++) if (w0[q] && w0[q].id) before[w0[q].id] = 1;
        }
      }
    } catch (e) {}
    try { window.insertWidgetToCurrentPage('triptych'); } catch (e) { return; }
    var d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    if (!d || !d.pages) return;
    var pi = (typeof window.getDesktopPageIndex === 'function') ? window.getDesktopPageIndex() : 0;
    var pg = d.pages[pi] || d.pages[0];
    if (!pg) return;
    var ws = pg.widgets || [];
    var target = null;
    for (var i = ws.length - 1; i >= 0; i--) {
      if (ws[i] && ws[i].id && !before[ws[i].id]) { target = ws[i]; break; }
    }
    if (!target) return;
    var o = ids();
    o[target.id] = 1;
    saveIds(o);
    try {
      var m = document.getElementById('widget-add-center-modal');
      if (m && typeof window.closeAddWidgetModal === 'function') window.closeAddWidgetModal();
    } catch (e) {}
    scan();
    setTimeout(scan, 80);
    setTimeout(scan, 400);
    setTimeout(scan, 1200);
  };

  var tm = 0;
  function soon() {
    if (tm) return;
    tm = setTimeout(function () { tm = 0; scan(); }, 60);
  }

  scan();
  setTimeout(scan, 300);
  setTimeout(scan, 1200);
  setTimeout(scan, 2600);
  setInterval(scan, 1500);
  window.addEventListener('resize', soon);
  window.addEventListener('orientationchange', function () { setTimeout(scan, 200); });
  try {
    var mo = new MutationObserver(soon);
    var host = document.getElementById('page-home') || document.body;
    mo.observe(host, { childList: true, subtree: true });
  } catch (e) {}
  try {
    var tries = 0;
    (function wait() {
      if (window.__fsFptHooked || ++tries > 40) return;
      hookLib();
      setTimeout(wait, 400);
    })();
  } catch (e) {}
})();
` + '</scr' + 'ipt>';
