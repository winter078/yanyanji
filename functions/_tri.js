// 三图卡补丁：① 把内置三图卡也放进「大组件」分类（onclick 走 insertWidgetToCurrentPage('triptych')，
// 组件库美化层认这个类型，会自动画预览）；② 浅色主题下三图卡原来是暖米色，改成跟横向相片同一套冷白玻璃底。
export const TRI = '<script id="__fs_tri">' + `(function () {
  if (window.__fsTri) return;
  window.__fsTri = 1;

  var PPE = '#phone-screen-root.desk-theme-light #page-home ';

  // 浅色主题里三图卡原来是暖米色渐变（#fdfbf7 → #eeebe4），放在冷调浅色桌面上很跳，
  // 这里改成跟「横向相片 / 音乐 / 倒数日」同一套冷白玻璃底。
  // 只作用于没开拍立得皮肤的卡片（.fs-fpt 那套是透明底，不能盖）。
  var CSS = PPE + '.photo-widget.pw-trip:not(.fs-fpt){'
    + 'background:linear-gradient(145deg,rgba(255,255,255,.88) 0%,rgba(238,243,249,.72) 100%)!important;'
    + 'border:1px solid rgba(255,255,255,.94)!important;'
    + 'box-shadow:0 12px 28px rgba(38,50,68,.14),inset 0 1px 0 rgba(255,255,255,.96)!important;'
    + '-webkit-backdrop-filter:blur(18px) saturate(118%)!important;'
    + 'backdrop-filter:blur(18px) saturate(118%)!important}'
    + PPE + '.pw-trip:not(.fs-fpt) .trip-photo{background:rgba(38,50,68,.07)!important;box-shadow:inset 0 0 0 1px rgba(38,50,68,.05)!important}'
    + PPE + '.pw-trip:not(.fs-fpt) .trip-caption{color:#27313d!important}'
    + PPE + '.pw-trip:not(.fs-fpt) .trip-caption.is-placeholder{color:rgba(39,49,61,.34)!important}'
    + PPE + '.pw-trip:not(.fs-fpt) .trip-empty{color:rgba(39,49,61,.30)!important}';

  function css() {
    if (document.getElementById('__fs_tri_css')) return;
    var st = document.createElement('style');
    st.id = '__fs_tri_css';
    st.textContent = CSS;
    document.head.appendChild(st);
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

  // 把内置三图卡也放一份到「大组件」分类里。
  // onclick 写 insertWidgetToCurrentPage('triptych')，组件库美化层才认得这个类型、会自动画预览。
  function addLib() {
    var list = document.querySelector('#widget-add-center-modal [data-wpanel="large"] .widget-lib-list');
    if (!list) return;
    if (list.querySelector('[data-triitem]')) { updateCount(); return; }
    var d = document.createElement('div');
    d.className = 'widget-select-item';
    d.setAttribute('data-triitem', '1');
    d.setAttribute('data-wide', '1');
    // 用 setAttribute 写，避免字符串里出现反斜杠（打包成模板字符串时会被吃掉）
    d.setAttribute('onclick', "insertWidgetToCurrentPage('triptych')");
    d.innerHTML = '<div class="widget-select-icon"></div>'
      + '<div class="widget-select-info"><div class="widget-select-name">三图卡 · 三张照片</div>'
      + '<div class="widget-select-desc">三张竖图 + 一行文案</div></div>'
      + '<div class="widget-select-span">整行·高</div>';
    list.appendChild(d);
    updateCount();
  }

  function hookLib() {
    if (window.__fsTriHooked) return;
    if (typeof window.openAddWidgetModal !== 'function') return;
    window.__fsTriHooked = 1;
    var orig = window.openAddWidgetModal;
    window.openAddWidgetModal = function () {
      var r = orig.apply(this, arguments);
      setTimeout(addLib, 60);
      setTimeout(addLib, 300);
      return r;
    };
  }

  css();
  try {
    var tries = 0;
    (function wait() {
      if (window.__fsTriHooked || ++tries > 40) return;
      hookLib();
      setTimeout(wait, 400);
    })();
  } catch (e) {}
})();
` + '</scr' + 'ipt>';
