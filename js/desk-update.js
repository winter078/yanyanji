/* 更新提醒：小手机是从主屏图标打开的固定页面，不主动刷新就永远是老版本。
   这里定期问一下线上版本（/ver），跟当前页面加载到的版本不一样，就在底部弹一条
   「有新版本 · 刷新」，点一下带着新参数重新加载，不必再杀后台重开。
   拿不到版本（没网、旧部署还没这个接口）就一直安静等着，不报错、不打扰。 */
(function () {
  if (window.__momUpd) return;
  window.__momUpd = true;

  var mine = '';
  var bar = null, shownBuild = '', closedAt = 0, lastCheck = 0, busy = false;

  function buildBar() {
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = '__mom_upd';
    bar.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 122px);transform:translate(-50%,150%);' +
      'z-index:2147482000;display:flex;align-items:center;gap:10px;max-width:calc(100% - 24px);box-sizing:border-box;' +
      'padding:9px 10px 9px 14px;border-radius:20px;background:rgba(24,24,26,.94);color:#fff;' +
      'font:600 13px/1.2 -apple-system,"PingFang SC",sans-serif;letter-spacing:.2px;' +
      'box-shadow:0 6px 22px rgba(0,0,0,.28);transition:transform .28s cubic-bezier(.22,1,.36,1),opacity .2s;';
    var txt = document.createElement('span');
    txt.textContent = '新版已经好了';
    txt.style.cssText = 'white-space:nowrap;opacity:.92;font-weight:500';
    var go = document.createElement('span');
    go.textContent = '点我刷新';
    go.style.cssText = 'white-space:nowrap;padding:5px 12px;border-radius:14px;background:#fff;color:#111;font-weight:700;';
    go.addEventListener('click', function (e) { e.stopPropagation(); reload(); });
    var x = document.createElement('span');
    x.textContent = '×';
    x.style.cssText = 'padding:0 4px;font-weight:400;opacity:.6;font-size:15px;line-height:1';
    x.addEventListener('click', function (e) {
      e.stopPropagation();
      closedAt = Date.now();
      hide();
    });
    bar.appendChild(txt);
    bar.appendChild(go);
    bar.appendChild(x);
    document.body.appendChild(bar);
    return bar;
  }

  function show(build) {
    if (shownBuild === build) return;
    shownBuild = build;
    var b = buildBar();
    b.style.transform = 'translate(-50%,0)';
    b.style.opacity = '1';
  }

  function hide() {
    if (!bar) return;
    bar.style.transform = 'translate(-50%,150%)';
    bar.style.opacity = '0';
  }

  function reload() {
    try {
      var u = new URL(location.href);
      u.searchParams.set('u', String(Date.now()));   /* 带个新参数，保证不是从缓存里翻出来的旧页 */
      location.replace(u.toString());
    } catch (e) {
      location.reload();
    }
  }

  function check() {
    if (busy) return;
    if (document.visibilityState === 'hidden') return;
    if (closedAt && Date.now() - closedAt < 30 * 60 * 1000) return;   /* 点过「×」就给半小时清净 */
    busy = true;
    lastCheck = Date.now();
    var url = '/ver?_=' + Date.now();
    var done = false;
    var finish = function () { if (!done) { done = true; busy = false; } };
    try {
      fetch(url, { cache: 'no-store', credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          finish();
          if (!d || !d.build) return;
          if (String(d.build) !== mine) show(String(d.build));
        })
        .catch(finish);
    } catch (e) { finish(); }
    setTimeout(finish, 8000);
  }

  function readMine() {
    try { mine = String(window.__BUILD__ || ''); } catch (e) { mine = ''; }
    return mine;
  }

  function boot() {
    /* 不知道自己这版是几号就不比了，免得在本地/测试环境乱弹 */
    if (!readMine()) {
      var n = 0;
      var t = setInterval(function () {
        n++;
        if (readMine() || n > 20) {
          clearInterval(t);
          if (mine) startChecking();
        }
      }, 300);
      return;
    }
    startChecking();
  }

  function startChecking() {
    setTimeout(check, 5000);
    setInterval(function () {
      if (Date.now() - lastCheck >= 90000) check();
    }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && Date.now() - lastCheck >= 8000) check();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
