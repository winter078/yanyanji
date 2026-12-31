// 组件库预览补丁：三格拍立得条目的预览图（组件库美化的 key() 只认 onclick="insertWidgetToCurrentPage('xxx')"，
// 我们这条是 __fsFptAdd()，它画不出来，这里按真实卡片长相补一张 354×182 的迷你预览）。
export const FPTPV = '<script id="__fs_fptpv">' + `(function () {
  if (window.__fsFptPv) return;
  window.__fsFptPv = 1;

  // 组件库预览层的 key() 只认 onclick="insertWidgetToCurrentPage('xxx')" 这种写法，
  // 我们这条是 onclick="__fsFptAdd()"，它画不出预览，所以这里自己按真实卡片长相画一张。
  var CSS = '#widget-add-center-modal [data-fptitem] .widget-select-icon.fpt-pv{display:block!important;background:#eef1f6!important;align-items:stretch!important;position:relative!important;width:100%!important;height:auto!important;border-radius:14px!important;overflow:hidden!important;padding:0!important;font-size:0!important;line-height:0!important;box-shadow:none!important}'
    + '#widget-add-center-modal [data-fptitem] .fpt-pv i{display:none!important}'
    + '.fpt-stage{position:absolute!important;left:0!important;top:0!important;width:354px!important;height:182px!important;transform-origin:0 0!important;background:linear-gradient(160deg,#eff2f7 0%,#dfe5ee 100%)!important;overflow:hidden!important}'
    + '.fpt-stage .row{position:absolute!important;left:0!important;right:0!important;top:0!important;bottom:0!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:7px!important}'
    + '.fpt-stage .fr{position:relative!important;width:96px!important;height:128px!important;background:#fdfdfd!important;border-radius:2px!important;box-shadow:0 6px 14px rgba(28,32,44,.20)!important;flex:0 0 auto!important}'
    + '.fpt-stage .fr:nth-child(1){transform:rotate(-7deg) translateY(3px)}'
    + '.fpt-stage .fr:nth-child(2){transform:rotate(0.6deg) translateY(-2px)}'
    + '.fpt-stage .fr:nth-child(3){transform:rotate(7deg) translateY(3px)}'
    + '.fpt-stage .fr::after{content:"";position:absolute;left:50%;top:-6px;width:52px;height:14px;margin-left:-26px;background:rgba(214,219,228,.92);border-radius:1px;transform:rotate(-2deg);box-shadow:0 1px 2px rgba(20,24,35,.10)}'
    + '.fpt-stage .fr:nth-child(2)::after{transform:rotate(1.5deg)}'
    + '.fpt-stage .fr:nth-child(3)::after{transform:rotate(3deg)}'
    + '.fpt-stage .fill{position:absolute!important;left:6px!important;right:6px!important;top:6px!important;bottom:22px!important;background:#f1f2f4!important;border-radius:1px!important;display:flex!important;align-items:center!important;justify-content:center!important;font:600 9px/1.2 -apple-system,sans-serif!important;color:#b3b9c4!important;white-space:nowrap!important}';

  function css() {
    if (document.getElementById('__fs_fptpv_css')) return;
    var st = document.createElement('style');
    st.id = '__fs_fptpv_css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function paint() {
    var it = document.querySelector('#widget-add-center-modal [data-fptitem]');
    if (!it) return;
    var icon = it.querySelector('.widget-select-icon');
    if (!icon) return;
    var iw = icon.clientWidth || 0;
    if (!iw) return;
    css();
    var st = icon.querySelector('.fpt-stage');
    if (!st) {
      var fill = '';
      for (var j = 0; j < 3; j++) fill += '<div class="fr"><div class="fill">轻点添加照片</div></div>';
      icon.innerHTML = '<div class="fpt-stage"><div class="row">' + fill + '</div></div>';
      st = icon.querySelector('.fpt-stage');
    }
    var k = iw / 354;
    st.style.transform = 'scale(' + k + ')';
    icon.style.setProperty('height', Math.round(182 * k) + 'px', 'important');
    icon.style.setProperty('aspect-ratio', 'auto', 'important');
  }

  function soon() {
    setTimeout(paint, 40);
    setTimeout(paint, 260);
    setTimeout(paint, 700);
  }

  try {
    if (typeof window.openAddWidgetModal === 'function' && !window.__fsFptPvHooked) {
      window.__fsFptPvHooked = 1;
      var orig = window.openAddWidgetModal;
      window.openAddWidgetModal = function () {
        var r = orig.apply(this, arguments);
        soon();
        return r;
      };
    }
  } catch (e) {}

  document.addEventListener('click', function (e) {
    var m = document.getElementById('widget-add-center-modal');
    if (m && m.contains(e.target)) soon();
  }, true);
  window.addEventListener('resize', soon);
  window.addEventListener('orientationchange', soon);
  setInterval(paint, 1200);
  paint();
})();
` + '</scr' + 'ipt>';
