// 小手机 PWA：Service Worker 注册、首屏资源预热、安装入口
(function () {
  var deferredPrompt = null;
  var swReg = null;
  var regRef = null;
  var warmed = false;

  function isStandalone() {
    if (navigator.standalone) return true;
    return window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  }

  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
  }

  function swUrl() {
    var build = window.__BUILD__ || 'dev';
    return '/sw.js?v=' + encodeURIComponent(build);
  }

  function ensureSW() {
    if (swReg) return Promise.resolve(swReg);
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return Promise.resolve(null);
    swReg = navigator.serviceWorker.register(swUrl(), { scope: '/' }).then(function (reg) {
      regRef = reg;
      return navigator.serviceWorker.ready.then(function () { return reg; });
    }).catch(function (err) {
      try { console.warn('[pwa] sw register failed', err); } catch (e) {}
      return null;
    });
    return swReg;
  }
  window.__ensureMomoSW = ensureSW;

  function postToSW(message) {
    var target = navigator.serviceWorker.controller;
    if (target) {
      try { target.postMessage(message); return true; } catch (e) {}
    }
    if (regRef && regRef.active) {
      try { regRef.active.postMessage(message); return true; } catch (e) {}
    }
    return false;
  }

  function warmCache() {
    if (warmed) return;
    warmed = true;
    var urls = [location.href, '/phone', '/phone.html'];
    try {
      performance.getEntriesByType('resource').forEach(function (entry) {
        urls.push(entry.name);
      });
    } catch (e) {}
    var seen = {};
    urls = urls.filter(function (url) {
      try {
        var u = new URL(url, location.href);
        if (u.origin !== location.origin) return false;
        if (u.pathname.indexOf('/api/') === 0 || u.pathname === '/sw.js') return false;
        var key = u.href;
        if (seen[key]) return false;
        seen[key] = true;
        return /^(http|https):/.test(u.protocol);
      } catch (e) { return false; }
    });
    if (!urls.length) return;
    var sent = postToSW({ type: 'MOMO_CACHE_URLS', urls: urls });
    if (!sent) {
      // SW 刚注册、controller 还没接上时，等 ready 后再发一次
      navigator.serviceWorker.ready.then(function () {
        setTimeout(function () { postToSW({ type: 'MOMO_CACHE_URLS', urls: urls }); }, 500);
      }).catch(function () {});
    }
  }

  function installHint() {
    if (isIOS()) {
      return 'iPhone / iPad：用 Safari 打开本页 → 点底部「分享」→ 选「添加到主屏幕」→ 从桌面图标打开。';
    }
    return '电脑 Chrome / Edge：点地址栏右侧的安装图标；没有的话打开右上角菜单 →「安装应用」或「添加到桌面」。\n安卓 Chrome：右上角菜单 →「安装应用」/「添加到主屏幕」。';
  }

  function updateUI() {
    var status = document.getElementById('pwa-install-status');
    var button = document.getElementById('pwa-install-btn');
    var card = document.getElementById('pwa-install-card');
    if (!status && !button) return;

    if (isStandalone()) {
      if (status) status.textContent = '已安装 · 当前就是独立 App 窗口，断网也能打开已缓存的界面。';
      if (button) { button.textContent = '已安装'; button.disabled = true; button.style.opacity = '.55'; }
      if (card) card.setAttribute('data-pwa-state', 'installed');
      return;
    }

    if (deferredPrompt) {
      if (status) status.textContent = '可以安装到桌面，之后独立全屏打开。';
      if (button) { button.textContent = '安装到桌面'; button.disabled = false; button.style.opacity = '1'; }
      if (card) card.setAttribute('data-pwa-state', 'ready');
      return;
    }

    if (status) {
      status.textContent = isIOS()
        ? 'Safari 分享 → 添加到主屏幕，就能装成独立图标。'
        : '浏览器菜单里找「安装应用 / 添加到桌面」；Chrome、Edge 地址栏右侧也可能有安装图标。';
    }
    if (button) { button.textContent = '查看安装方法'; button.disabled = false; button.style.opacity = '1'; }
    if (card) card.setAttribute('data-pwa-state', 'hint');
  }

  function promptInstall() {
    if (isStandalone()) {
      alert('已经是独立 App 窗口了，不用再装。');
      return;
    }
    if (!deferredPrompt) {
      alert(installHint());
      return;
    }
    var prompt = deferredPrompt;
    deferredPrompt = null;
    prompt.prompt();
    prompt.userChoice.then(function (choice) {
      if (choice && choice.outcome === 'accepted') {
        var status = document.getElementById('pwa-install-status');
        if (status) status.textContent = '已同意安装，等系统把图标放到桌面。';
      }
      updateUI();
    }).catch(function () { updateUI(); });
  }

  window.promptPwaInstall = promptInstall;

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    updateUI();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    updateUI();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', function () { updateUI(); });
  }

  function boot() {
    ensureSW().then(function (reg) {
      updateUI();
      if (reg) {
        setTimeout(warmCache, 1800);
        if (document.readyState === 'complete') setTimeout(warmCache, 300);
        else window.addEventListener('load', function () { setTimeout(warmCache, 300); }, { once: true });
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
