/* 更新提醒：小手机是从主屏图标打开的固定页面，不主动刷新就永远是老版本。
   这里定期问一下线上版本（/ver），跟当前页面加载到的版本不一样，就在底部浮出一条
   毛玻璃提示，点一下带着新参数重新加载，不必再杀后台重开。
   拿不到版本（没网、旧部署还没这个接口）就一直安静等着，不报错、不打扰。 */
(function () {
  if (window.__momUpd) return;
  window.__momUpd = true;

  /* 入场动画用 CSS，不靠 JS 从 0 推到 1；即使样式被重画也不会停在透明态 */
  if (!document.getElementById('__mom_upd_kf')) {
    var kf = document.createElement('style');
    kf.id = '__mom_upd_kf';
    kf.textContent = '@keyframes __momUpdIn{from{opacity:0;transform:translate(-50%,16px)}to{opacity:1;transform:translate(-50%,0)}}';
    (document.head || document.documentElement).appendChild(kf);
  }

  var mine = '';
  var bar = null, iconEl = null, goEl = null, txtWrap = null, txt1 = null, txt2 = null;
  var shownBuild = '', closedAt = 0, lastCheck = 0, busy = false;

  var SVG_RELOAD = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1"/><path d="M20.5 4.2V9h-4.8"/></svg>';

  function isLight() {
    var r = document.getElementById('phone-screen-root');
    return !!(r && r.classList.contains('desk-theme-light'));
  }

  /* 深/浅两套皮肤：都是毛玻璃 + 细高光边，不出现刺眼的纯白实心块 */
  function skin() {
    if (isLight()) {
      return {
        bar: 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 122px);transform:translate(-50%,0);' +
          'z-index:2147482000;display:flex;align-items:center;gap:11px;max-width:calc(100% - 28px);box-sizing:border-box;' +
          'padding:10px 12px;border-radius:22px;color:#111;width:max-content;' +
          'background:linear-gradient(180deg,rgba(255,255,255,.94),rgba(244,244,248,.97));' +
          '-webkit-backdrop-filter:blur(18px) saturate(150%);backdrop-filter:blur(18px) saturate(150%);' +
          'border:1px solid rgba(0,0,0,.07);' +
          'box-shadow:0 10px 26px rgba(0,0,0,.16),inset 0 1px 0 rgba(255,255,255,.9);' +
          'opacity:1;animation:__momUpdIn .34s cubic-bezier(.22,1,.36,1) both;' +
          'font:500 13px/1.2 -apple-system,"PingFang SC",sans-serif;-webkit-user-select:none;user-select:none;',
        icon: 'background:transparent;color:rgba(70,70,78,.85)',
        t1: 'color:#111',
        t2: 'color:rgba(60,60,67,.55)',
        go: 'background:rgba(0,0,0,.06);border:1px solid rgba(0,0,0,.06);color:#111',
        x: 'color:rgba(60,60,67,.45)'
      };
    }
    return {
      bar: 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 122px);transform:translate(-50%,0);' +
        'z-index:2147482000;display:flex;align-items:center;gap:11px;max-width:calc(100% - 28px);box-sizing:border-box;' +
        'padding:10px 12px;border-radius:22px;color:#fff;width:max-content;' +
        'background:linear-gradient(150deg,rgba(72,76,90,.78),rgba(26,26,32,.94));' +
        '-webkit-backdrop-filter:blur(18px) saturate(150%);backdrop-filter:blur(18px) saturate(150%);' +
        'border:1px solid rgba(255,255,255,.14);' +
        'box-shadow:0 12px 30px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.10);' +
        'opacity:1;animation:__momUpdIn .34s cubic-bezier(.22,1,.36,1) both;' +
        'font:500 13px/1.2 -apple-system,"PingFang SC",sans-serif;-webkit-user-select:none;user-select:none;',
      icon: 'background:transparent;color:rgba(214,222,255,.9)',
      t1: 'color:#fff',
      t2: 'color:rgba(255,255,255,.52)',
      go: 'background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.12);color:#fff',
      x: 'color:rgba(255,255,255,.4)'
    };
  }

  function paint() {
    if (!bar) return;
    var s = skin();
    bar.style.cssText = s.bar;
    if (iconEl) iconEl.style.cssText = 'flex:none;width:22px;height:22px;border-radius:11px;display:-webkit-box;display:flex;' +
      'align-items:center;justify-content:center;' + s.icon;
    if (t1) t1.style.cssText = 'white-space:nowrap;font-weight:600;font-size:13.5px;letter-spacing:.2px;' + s.t1;
    if (t2) t2.style.cssText = 'white-space:nowrap;font-weight:400;font-size:11px;letter-spacing:.1px;margin-top:2px;' + s.t2;
    if (goEl) goEl.style.cssText = 'flex:none;white-space:nowrap;margin-left:2px;padding:7px 13px;border-radius:15px;font-weight:600;font-size:12.5px;' + s.go;
    if (bar.__x) bar.__x.style.cssText = 'flex:none;width:18px;height:18px;display:-webkit-box;display:flex;align-items:center;' +
      'justify-content:center;font-size:14px;font-weight:400;line-height:1;margin-left:1px;' + s.x;
  }

  function buildBar() {
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = '__mom_upd';

    iconEl = document.createElement('span');
    iconEl.innerHTML = SVG_RELOAD;

    txtWrap = document.createElement('span');
    txtWrap.style.cssText = 'display:-webkit-box;display:flex;flex-direction:column;flex:none';
    txt1 = document.createElement('span');
    txt1.textContent = '新版已经好了';
    txt2 = document.createElement('span');
    txt2.textContent = '轻点即更新';
    txtWrap.appendChild(txt1);
    txtWrap.appendChild(txt2);



    var x = document.createElement('span');
    x.textContent = '\u00d7';
    bar.__x = x;

    bar.appendChild(iconEl);
    bar.appendChild(txtWrap);
    bar.appendChild(x);

    bar.style.webkitTapHighlightColor = 'transparent';
    bar.addEventListener('click', function () { reload(); });
    bar.addEventListener('touchstart', function () { bar.style.filter = 'brightness(.86)'; }, { passive: true });
    bar.addEventListener('touchend', function () { bar.style.filter = ''; }, { passive: true });
    bar.addEventListener('touchcancel', function () { bar.style.filter = ''; }, { passive: true });
    x.addEventListener('click', function (e) {
      e.stopPropagation();
      closedAt = Date.now();
      hide();
    });

    document.body.appendChild(bar);
    paint();
    return bar;
  }

  function show(build) {
    if (shownBuild === build) return;
    shownBuild = build;
    buildBar();
    paint();
  }

  function hide() {
    if (bar) bar.style.display = 'none';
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
    /* 切换深/浅主题时换肤 */
    var r = document.getElementById('phone-screen-root');
    if (r && r.classList) {
      var lastLight = isLight();
      new MutationObserver(function () {
        var now = isLight();
        if (now !== lastLight) { lastLight = now; if (bar) paint(); }
      }).observe(r, { attributes: true, attributeFilter: ['class'] });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
