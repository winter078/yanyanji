/* 测试版专用：只读诊断 + 一个“填空隙”试验，不影响正式版 */
window.__MOMO_TEST__ = true;
(function () {
  var TEST_BUILD = 'test-20261214-2150a';
  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function r1(n) { return Math.round(n * 10) / 10; }

  function safeInset(which) {
    var probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;width:1px;opacity:0;pointer-events:none;z-index:-1;' +
      (which === 'top' ? 'top:0;height:env(safe-area-inset-top,0px);' : 'bottom:0;height:env(safe-area-inset-bottom,0px);');
    document.body.appendChild(probe);
    var h = probe.getBoundingClientRect().height;
    probe.remove();
    return h;
  }

  function alphaOf(color) {
    var m = String(color || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return 1;
    var parts = m[1].split(',').map(function (x) { return parseFloat(x.trim()); });
    return parts.length >= 4 ? parts[3] : 1;
  }

  function isOpaque(color) {
    return !!color && color !== 'transparent' && alphaOf(color) >= 0.92;
  }

  function measure() {
    var d = document.documentElement;
    var b = document.body;
    var ps = document.getElementById('phone-screen-root');
    var dw = document.querySelector('.device-wrapper');
    var dock = document.getElementById('home-dock-bar');
    var vv = window.visualViewport;
    var standalone = navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    return {
      '屏幕高 screen.height': (window.screen && window.screen.height) || 0,
      '网页高 innerHeight': window.innerHeight || 0,
      '可视高 visualViewport': vv ? r1(vv.height) : '无',
      'html 高': d.clientHeight,
      'body 高': b.clientHeight,
      '手机屏容器高': ps ? r1(ps.getBoundingClientRect().height) : 0,
      '设备外框高': dw ? r1(dw.getBoundingClientRect().height) : 0,
      '顶部安全区': r1(safeInset('top')),
      '底部安全区': r1(safeInset('bottom')),
      '独立窗口': standalone ? '是' : '否',
      '根底色': getComputedStyle(d).backgroundColor,
      '底栏色': dock ? getComputedStyle(dock).backgroundColor : '没找到',
      '测试填空隙': d.classList.contains('momo-test-fill') ? '开' : '关'
    };
  }

  function applyFill(on) {
    var d = document.documentElement;
    var ps = document.getElementById('phone-screen-root');
    var dock = document.getElementById('home-dock-bar');
    var b = document.body;
    if (!on) {
      d.classList.remove('momo-test-fill');
      d.style.removeProperty('background-color');
      d.style.removeProperty('background-image');
      d.style.removeProperty('background-size');
      d.style.removeProperty('background-position');
      d.style.removeProperty('background-repeat');
      if (b) {
        b.style.removeProperty('background');
        b.style.removeProperty('background-color');
        b.style.removeProperty('background-image');
      }
      return;
    }
    /* 用一眼能看见的洋红，html 和 body 一起刷。
       上次只刷了 html，没变；空壳当时是两个都刷才接上的，这里把 body 补上。 */
    d.classList.add('momo-test-fill');
    d.style.setProperty('background-color', '#ff00ff', 'important');
    d.style.setProperty('background-image', 'none', 'important');
    if (b) {
      b.style.setProperty('background', '#ff00ff', 'important');
      b.style.setProperty('background-color', '#ff00ff', 'important');
      b.style.setProperty('background-image', 'none', 'important');
    }
  }

  ready(function () {
    var pill = el('div', '', '');
    pill.id = 'momo-test-pill';
    pill.innerHTML = '<b>测试版</b><button type="button">数据</button>';

    var panel = el('div', '', '');
    panel.id = 'momo-test-panel';
    panel.innerHTML =
      '<h4>测试版 · ' + TEST_BUILD + ' · 只读数据</h4>' +
      '<pre id="momo-test-numbers"></pre>' +
      '<div class="momo-test-actions">' +
        '<button type="button" id="momo-test-refresh">刷新数据</button>' +
        '<button type="button" id="momo-test-fill">试填空隙</button>' +
        '<button type="button" id="momo-test-close">收起</button>' +
      '</div>' +
      '<small>“试填空隙”只改最底层画布颜色，不改页面布局；刷新页面后会恢复关闭。</small>';

    document.body.appendChild(pill);
    document.body.appendChild(panel);

    var numbers = panel.querySelector('#momo-test-numbers');
    var fillBtn = panel.querySelector('#momo-test-fill');

    function refresh() {
      var data = measure();
      numbers.textContent = Object.keys(data).map(function (k) {
        return k + '：' + data[k];
      }).join('\n');
    }

    pill.querySelector('button').addEventListener('click', function () {
      panel.classList.toggle('open');
      if (panel.classList.contains('open')) refresh();
    });
    panel.querySelector('#momo-test-close').addEventListener('click', function () {
      panel.classList.remove('open');
    });
    panel.querySelector('#momo-test-refresh').addEventListener('click', refresh);
    fillBtn.addEventListener('click', function () {
      var on = !document.documentElement.classList.contains('momo-test-fill');
      applyFill(on);
      fillBtn.classList.toggle('on', on);
      fillBtn.textContent = on ? '恢复原样' : '试填空隙';
      refresh();
    });

    setTimeout(refresh, 1200);
    setTimeout(refresh, 3000);
    window.addEventListener('resize', function () { refresh(); });
    window.addEventListener('orientationchange', function () { setTimeout(refresh, 300); });
  });

  /* 顶部状态栏填色：只在 0~47 加一条颜色，不动任何布局。
     页面内容还是从原来的 47 开始，按钮位置不变。 */
  function paintTopStatus() {
    var ps = document.getElementById('phone-screen-root');
    if (!ps) return;
    /* 设置 / API / 子设置页是直接挂在手机屏上的，原本从 0 开始，顶栏钻进系统状态栏，
       按钮就被盖住。把这类页整体下移到 47，和主容器同一条线；底部仍贴 0。 */
    Array.prototype.forEach.call(ps.children, function (node) {
      if (!node.classList || !node.classList.contains('view-page')) return;
      if (node.style.getPropertyValue('top') !== '47px') node.style.setProperty('top', '47px', 'important');
      if (node.style.getPropertyValue('bottom') !== '0px') node.style.setProperty('bottom', '0px', 'important');
      if (node.style.getPropertyValue('height') !== 'auto') node.style.setProperty('height', 'auto', 'important');
    });
    var fill = document.getElementById('mom-test-top-fill');
    if (!fill) {
      fill = document.createElement('div');
      fill.id = 'mom-test-top-fill';
      fill.style.cssText = 'position:absolute;left:0;right:0;top:0;height:max(env(safe-area-inset-top,0px),47px);pointer-events:none;z-index:0;background:transparent;';
      ps.insertBefore(fill, ps.firstChild);
    }
    var page = document.querySelector('.view-page.active');
    if (!page || page.id === 'page-home') { fill.style.background = 'transparent'; return; }
    var head = page.querySelector('.wechat-header, .ios-setting-nav, .glass-header, .ledger-header, .vault-header, .moments-header, .album-top, .watch-header');
    var bg = head ? getComputedStyle(head).backgroundColor : '';
    if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') {
      var pageBg = getComputedStyle(page).backgroundColor;
      bg = (pageBg && pageBg !== 'rgba(0, 0, 0, 0)') ? pageBg : 'transparent';
    }
    fill.style.background = bg;
  }
  function schedulePaintTopStatus() {
    if (schedulePaintTopStatus.q) return;
    schedulePaintTopStatus.q = true;
    setTimeout(function () { schedulePaintTopStatus.q = false; paintTopStatus(); }, 0);
  }
  ready(function () {
    paintTopStatus();
    setTimeout(paintTopStatus, 300);
    setTimeout(paintTopStatus, 1200);
    try {
      new MutationObserver(schedulePaintTopStatus).observe(document.body, {
        subtree: true, attributes: true, attributeFilter: ['class', 'style']
      });
    } catch (e) {}
    window.addEventListener('resize', schedulePaintTopStatus);
  });
  /* 测试版自己的版本提示：线上 build-test.txt 变了就弹“点我刷新”，
     不用每次删图标重加。刷新时带版本号，绕过 iOS 的页面缓存。 */
  function showTestVersionToast(live) {
    if (document.getElementById('momo-test-version-toast')) return;
    var box = document.createElement('div');
    box.id = 'momo-test-version-toast';
    box.style.cssText = [
      'position:fixed',
      'left:50%',
      'transform:translateX(-50%)',
      'bottom:calc(150px + env(safe-area-inset-bottom))',
      'z-index:2147483001',
      'padding:10px 16px',
      'border-radius:999px',
      'background:#ff00ff',
      'color:#111',
      'font-size:13px',
      'font-weight:700',
      'box-shadow:0 10px 28px rgba(0,0,0,.4)',
      'white-space:nowrap',
      'cursor:pointer'
    ].join(';');
    box.textContent = '测试版新版好了 · 点我刷新';
    box.addEventListener('click', function () {
      var u = new URL(location.href);
      u.searchParams.set('v', live);
      location.href = u.toString();
    });
    if (document.body) document.body.appendChild(box);
  }

  function checkTestVersion() {
    if (document.hidden) return;
    fetch('js/build-test.txt?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (txt) {
        var live = (txt || '').trim();
        if (!live || live === TEST_BUILD) return;
        try {
          if (localStorage.getItem('momo_test_version_seen_v1') === live) return;
          localStorage.setItem('momo_test_version_seen_v1', live);
        } catch (e) {}
        showTestVersionToast(live);
      })
      .catch(function () {});
  }

  if (window.addEventListener) {
    window.addEventListener('load', function () { setTimeout(checkTestVersion, 1200); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) checkTestVersion(); });
  }
  setInterval(checkTestVersion, 45000);
})();
