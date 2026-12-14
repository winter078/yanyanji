(function () {
  'use strict';
  var root = document.documentElement;

  function isStandaloneIOS() {
    return root.classList.contains('ios') && root.classList.contains('standalone');
  }

  function parseColor(c) {
    var m = String(c || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    var parts = m[1].split(',').map(function (x) { return parseFloat(x); });
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  }

  function opaqueColor(el) {
    if (!el) return '';
    var c = parseColor(getComputedStyle(el).backgroundColor);
    if (c && c.a >= 0.85) return 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')';
    return '';
  }

  function activePage() {
    var pages = document.querySelectorAll('[id^="page-"]');
    var best = null;
    for (var i = 0; i < pages.length; i++) {
      var el = pages[i];
      var s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') continue;
      var r = el.getBoundingClientRect();
      if (r.height < 200 || r.top > 2) continue;
      best = el;
      if (el.id === 'page-home') break;
    }
    return best;
  }

  function headerColor() {
    var probe = document.elementFromPoint(Math.floor(window.innerWidth / 2), 60);
    while (probe && probe !== document.body) {
      var r = probe.getBoundingClientRect();
      var c = parseColor(getComputedStyle(probe).backgroundColor);
      if (r.width >= window.innerWidth * 0.8 && r.height > 0 && r.height <= 190 && r.top <= 8 && c && c.a >= 0.85) {
        return 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')';
      }
      probe = probe.parentElement;
    }
    return '';
  }

  function pageColor(page) {
    var hc = headerColor();
    if (hc) return hc;
    var c = opaqueColor(page);
    if (c) return c;
    var raw = getComputedStyle(root).getPropertyValue('--theme-global-bg').trim();
    if (raw) return raw;
    return '';
  }

  var lastBg = '';
  var homeBg = '';
  function syncSafeTop() {
    if (!isStandaloneIOS()) return;
    var page = activePage();
    if (!page) return;
    if (!homeBg) homeBg = getComputedStyle(document.body).backgroundColor;
    var bg = (page.id === 'page-home')
      ? homeBg
      : pageColor(page);
    if (!bg || bg === lastBg) return;
    lastBg = bg;
    document.body.style.setProperty('background', bg, 'important');
    document.body.style.setProperty('background-color', bg, 'important');
    root.style.setProperty('background', bg, 'important');
    root.style.setProperty('background-color', bg, 'important');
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

  if (document.readyState === 'complete') schedule();
  else document.addEventListener('DOMContentLoaded', schedule);
})();
