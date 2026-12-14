/* 测试版专用：只读诊断 + 一个“填空隙”试验，不影响正式版 */
(function () {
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
    if (!on) {
      d.classList.remove('momo-test-fill');
      d.style.removeProperty('background-color');
      d.style.removeProperty('background-image');
      d.style.removeProperty('background-size');
      d.style.removeProperty('background-position');
      d.style.removeProperty('background-repeat');
      return;
    }
    var dockColor = dock ? getComputedStyle(dock).backgroundColor : '';
    var psColor = ps ? getComputedStyle(ps).backgroundColor : '';
    var bodyColor = getComputedStyle(document.body).backgroundColor;
    var fillColor = isOpaque(dockColor) ? dockColor : (isOpaque(psColor) ? psColor : bodyColor);
    d.classList.add('momo-test-fill');
    d.style.setProperty('background-color', fillColor, 'important');
    var psImage = ps ? getComputedStyle(ps).backgroundImage : 'none';
    if (!isOpaque(dockColor) && psImage && psImage !== 'none') {
      d.style.setProperty('background-image', psImage, 'important');
      d.style.setProperty('background-size', '100% ' + ((window.screen && window.screen.height) || 844) + 'px', 'important');
      d.style.setProperty('background-position', 'center bottom', 'important');
      d.style.setProperty('background-repeat', 'no-repeat', 'important');
    } else {
      d.style.setProperty('background-image', 'none', 'important');
    }
  }

  ready(function () {
    var pill = el('div', '', '');
    pill.id = 'momo-test-pill';
    pill.innerHTML = '<b>测试版</b><button type="button">数据</button>';

    var panel = el('div', '', '');
    panel.id = 'momo-test-panel';
    panel.innerHTML =
      '<h4>测试版 · 只读数据</h4>' +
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
})();
