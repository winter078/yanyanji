// 桌面性能层（fs63）：只做二件不改 App 本体的事。
// 1) 拖动/编辑态把组件卡的重模糊、ghost 的 drop-shadow 关掉（iOS 每帧都要重算模糊，是掉帧大头）。
// 2) 拖动的那几百毫秒里让 visibilityState 报 hidden：几个历史修复层（填缝、壁纸对齐、网格贴合）
//    的轮询第一行都是 visibilityState!=='visible' 就 return，这样它们整段跳过，
//    不会在拖动热路径上做全页 getBoundingClientRect。松手立刻恢复，不影响任何功能。
// 3) 组件库弹层关着时，#widget-add-center-modal 开头的查询直接返回空——组件库预览图层每 1.2s 跑一次 paint()，
//    里面读 clientWidth 会强制整页布局，这页一次就是 100ms+ 的长任务。
// 4) 松手/换页后补一次网格几何重算，避免拖动后组件高度没贴回格子。
export const PERF = '<script id="__fs_perf">' + `(function () {
  if (window.__fsPerf) return;
  window.__fsPerf = 1;

  /* ---------- 1) 拖动/编辑态：关模糊 ---------- */
  var SEL = 'body:is(.ios-edit-mode,.desktop-reorder-preview) #phone-screen-root #page-home .photo-widget:not(#__fs_none)';
  var CSS = SEL + '{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}'
    + 'body.desktop-reorder-preview #phone-screen-root #page-home .grid-drag-ghost{filter:none!important;'
    + 'box-shadow:0 16px 26px rgba(16,22,34,.24)!important}'
    + 'body:is(.ios-edit-mode,.desktop-reorder-preview) #phone-screen-root.desk-theme-light #page-home .photo-widget:not(#__fs_none){'
    + 'background-color:rgba(249,251,254,.90)!important}';
  try {
    if (!document.getElementById('__fs_perf_css')) {
      var st0 = document.createElement('style');
      st0.id = '__fs_perf_css';
      st0.textContent = CSS;
      (document.head || document.documentElement).appendChild(st0);
    }
  } catch (e) {}

  /* ---------- 2) 组件库弹层关着时，挡掉弹层内部查询（免得预览层空转强制布局） ---------- */
  var q1 = document.querySelector.bind(document);
  var EMPTY = null;
  function emptyList() {
    if (!EMPTY) EMPTY = document.createElement('div').querySelectorAll('#__fs_none__');
    return EMPTY;
  }
  function gate(sel) {
    if (typeof sel !== 'string') return false;
    if (sel.indexOf('#widget-add-center-modal ') !== 0) return false;
    return !window.__fsAddModalOn;
  }
  try {
    var qa = document.querySelectorAll.bind(document);
    document.querySelector = function (sel) {
      if (gate(sel)) return null;
      return q1.apply(null, arguments);
    };
    document.querySelectorAll = function (sel) {
      if (gate(sel)) return emptyList();
      return qa.apply(null, arguments);
    };
  } catch (e) {}

  function isOpen() {
    var m = document.getElementById('widget-add-center-modal');
    if (!m) return 0;
    var d = m.style.display;
    if (d && d !== 'none') return 1;
    if (m.classList.contains('open') || m.classList.contains('show')) return 1;
    if (m.getAttribute('data-open') === '1') return 1;
    return 0;
  }
  function sync() { window.__fsAddModalOn = isOpen(); }
  function hook() {
    try {
      if (typeof window.openAddWidgetModal === 'function' && !window.__fsPerfOpen) {
        window.__fsPerfOpen = 1;
        var o = window.openAddWidgetModal;
        window.openAddWidgetModal = function () {
          window.__fsAddModalOn = 1;
          var r = o.apply(this, arguments);
          setTimeout(sync, 0);
          setTimeout(sync, 60);
          setTimeout(sync, 300);
          return r;
        };
      }
      if (typeof window.closeAddWidgetModal === 'function' && !window.__fsPerfClose) {
        window.__fsPerfClose = 1;
        var c = window.closeAddWidgetModal;
        window.closeAddWidgetModal = function () {
          window.__fsAddModalOn = 0;
          var r = c.apply(this, arguments);
          setTimeout(sync, 0);
          return r;
        };
      }
      if (!window.__fsPerfMO) {
        var m = document.getElementById('widget-add-center-modal');
        if (m) {
          window.__fsPerfMO = 1;
          try {
            new MutationObserver(function () { sync(); })
              .observe(m, { attributes: true, attributeFilter: ['style', 'class', 'data-open'] });
          } catch (e) {}
          sync();
        }
      }
    } catch (e) {}
  }
  var tries = 0;
  (function wait() {
    hook();
    if ((window.__fsPerfOpen && window.__fsPerfClose && window.__fsPerfMO) || ++tries > 60) return;
    setTimeout(wait, 250);
  })();
  document.addEventListener('click', function () {
    if (window.__fsPerfMO) { sync(); return; }
    setTimeout(sync, 40);
  }, true);

  /* ---------- 3) 拖动期间让历史修复层静默 ---------- */
  try {
    var desc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
    if (desc && desc.get) {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: function () {
          try {
            var bd = document.body;
            if (window.__momoDragActive === true) return 'hidden';
            if (bd && bd.classList.contains('desktop-reorder-preview')) return 'hidden';
          } catch (e) {}
          return desc.get.call(document);
        }
      });
    }
  } catch (e) {}

  /* ---------- 4) 松手/换页后补一次网格几何重算 ---------- */
  var tm = 0;
  function settle(delay) {
    if (tm) clearTimeout(tm);
    tm = setTimeout(function () {
      tm = 0;
      if (window.__momoDragActive) return;
      if (typeof window.__fsSpanRun === 'function') { try { window.__fsSpanRun(); } catch (e) {} }
    }, delay || 360);
  }
  document.addEventListener('pointerup', function () { settle(360); }, true);
  document.addEventListener('touchend', function () { settle(360); }, true);
})();
` + '</scr' + 'ipt>';
