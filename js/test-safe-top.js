(function () {
  'use strict';
  var root = document.documentElement;
  var baseBodyBg = '';
  var themeMeta = null;
  var baseThemeColor = '';

  function isStandaloneIOS() {
    return root.classList.contains('ios') && root.classList.contains('standalone');
  }

  function parseColor(c) {
    var s = String(c || '').trim();
    var m = s.match(/rgba?\(([^)]+)\)/);
    if (m) {
      var parts = m[1].split(',').map(function (x) { return parseFloat(x); });
      if (parts.length >= 3) {
        return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
      }
    }
    m = s.match(/color\(srgb\s+([^\s/]+)\s+([^\s/]+)\s+([^\s/]+)(?:\s*\/\s*([^)]+))?\)/);
    if (m) {
      return {
        r: Math.round(parseFloat(m[1]) * 255),
        g: Math.round(parseFloat(m[2]) * 255),
        b: Math.round(parseFloat(m[3]) * 255),
        a: m[4] === undefined ? 1 : parseFloat(m[4])
      };
    }
    return null;
  }

  function rgb(c) {
    return 'rgb(' + Math.round(c.r) + ', ' + Math.round(c.g) + ', ' + Math.round(c.b) + ')';
  }

  function mix(top, bottom) {
    var a = top.a;
    return {
      r: top.r * a + bottom.r * (1 - a),
      g: top.g * a + bottom.g * (1 - a),
      b: top.b * a + bottom.b * (1 - a),
      a: 1
    };
  }

  /* 从元素往上收集半透明底色，最后压到不透明底上，得到眼睛看到的实色。 */
  function effectiveColor(el, base) {
    if (!el) return '';
    var layers = [];
    var cur = el;
    var stop = null;
    while (cur && cur !== document.documentElement) {
      var c = parseColor(getComputedStyle(cur).backgroundColor);
      if (c && c.a > 0) {
        layers.push(c);
        if (c.a >= 0.985) { stop = c; break; }
      }
      cur = cur.parentElement;
    }
    var bottom = stop || parseColor(base) || parseColor(baseBodyBg);
    if (!bottom) return '';
    var out = { r: bottom.r, g: bottom.g, b: bottom.b, a: 1 };
    for (var i = layers.length - 1; i >= 0; i--) {
      if (layers[i] === stop) continue;
      out = mix(layers[i], out);
    }
    return rgb(out);
  }

  function activePage() {
    var active = document.querySelector('.view-page.active');
    if (active) return active;
    var pages = document.querySelectorAll('[id^="page-"]');
    var best = null;
    for (var i = 0; i < pages.length; i++) {
      var el = pages[i];
      var s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') continue;
      var r = el.getBoundingClientRect();
      if (r.height < 200) continue;
      best = el;
    }
    return best;
  }

  var HEAD_SELECTORS = '.games-header, .wechat-header, .ios-setting-nav, .glass-header, .ledger-header, .vault-header, .moments-header, .album-top, .watch-header, .wb-top, .reader-top, .xz-top';
  function headerOf(page) {
    var heads = page.querySelectorAll(HEAD_SELECTORS);
    for (var i = 0; i < heads.length; i++) {
      var h = heads[i];
      var s = getComputedStyle(h);
      if (s.display === 'none' || s.visibility === 'hidden') continue;
      var r = h.getBoundingClientRect();
      if (r.width >= window.innerWidth * 0.8 && r.height > 20 && r.top < 140) return h;
    }
    /* 没有现成 class 时，用页面上沿最宽的那块当顶栏。 */
    var all = page.querySelectorAll('*');
    for (var j = 0; j < all.length; j++) {
      var el = all[j];
      var rr = el.getBoundingClientRect();
      if (rr.width >= window.innerWidth * 0.8 && rr.height > 20 && rr.height < 200 && rr.top < 10) return el;
    }
    return null;
  }

  function pageColor(page) {
    var base = getComputedStyle(page).backgroundColor;
    var head = headerOf(page);
    if (head) {
      var hc = effectiveColor(head, base);
      if (hc) return hc;
    }
    var c = parseColor(base);
    if (c && c.a >= 0.985) return rgb(c);
    var raw = getComputedStyle(root).getPropertyValue('--theme-global-bg').trim();
    return raw || baseBodyBg;
  }

  function applyColor(bg) {
    document.body.style.setProperty('background', bg, 'important');
    document.body.style.setProperty('background-color', bg, 'important');
    root.style.setProperty('background', bg, 'important');
    root.style.setProperty('background-color', bg, 'important');
    if (themeMeta) themeMeta.setAttribute('content', bg);
  }

  var lastBg = '';
  function syncSafeTop() {
    if (!isStandaloneIOS()) return;
    var page = activePage();
    if (!page) return;
    var bg = (page.id === 'page-home') ? baseBodyBg : pageColor(page);
    if (!bg || bg === lastBg) return;
    lastBg = bg;
    applyColor(bg);
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () { scheduled = false; syncSafeTop(); }, 60);
  }

  function hookOpenPage() {
    if (!window.openPage || window.__fsSafeTopHooked) return;
    window.__fsSafeTopHooked = true;
    var orig = window.openPage;
    window.openPage = function () {
      var ret = orig.apply(this, arguments);
      setTimeout(syncSafeTop, 80);
      setTimeout(syncSafeTop, 400);
      return ret;
    };
  }

  function init() {
    baseBodyBg = getComputedStyle(document.body).backgroundColor;
    themeMeta = document.querySelector('meta[name="theme-color"]');
    if (!themeMeta) {
      themeMeta = document.createElement('meta');
      themeMeta.setAttribute('name', 'theme-color');
      (document.head || root).appendChild(themeMeta);
    }
    baseThemeColor = themeMeta.getAttribute('content') || '';
    hookOpenPage();
    syncSafeTop();
  }

  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('orientationchange', function () { setTimeout(syncSafeTop, 300); }, { passive: true });
  window.addEventListener('pageshow', schedule, { passive: true });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(); });

  var tries = 0;
  var timer = setInterval(function () {
    hookOpenPage();
    syncSafeTop();
    tries++;
    if (tries > 80) clearInterval(timer);
  }, 250);

  if (document.readyState === 'complete') init();
  else document.addEventListener('DOMContentLoaded', init);
})();
