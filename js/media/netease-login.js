// 网易云扫码登录（登录态存在本机 localStorage，不上传服务器）
// 流程：/api/music/qr-key 取 unikey → 画二维码 → 轮询 /api/music/qr-check → 803 成功拿到 cookie

(function () {
  'use strict';

  var LS_COOKIE = 'momo_netease_cookie';
  var LS_NICK = 'momo_netease_nick';
  var LS_UID = 'momo_netease_uid';
  var LS_PROFILE = 'momo_netease_profile_v1';

  var pollTimer = null;
  var currentKey = '';
  var expireAt = 0;
  var profileFetching = false;
  var profileLastTryAt = 0;

  function getCookie() {
    try { return localStorage.getItem(LS_COOKIE) || ''; } catch (e) { return ''; }
  }
  function getNick() {
    try { return localStorage.getItem(LS_NICK) || ''; } catch (e) { return ''; }
  }

  window.__mzNeteaseCookie = getCookie;
  window.__mzNeteaseLogged = function () { return !!getCookie(); };

  function getUidFromCookie(c) {
    // MUSIC_U 形如 MUSIC_U=xxxx，昵称拿不到时至少能判断登录态
    var m = /MUSIC_U=([^;]+)/.exec(c || '');
    return m ? m[1].slice(0, 6) : '';
  }

  function readProfileCache() {
    try {
      var raw = localStorage.getItem(LS_PROFILE);
      var p = raw ? JSON.parse(raw) : null;
      return p && typeof p === 'object' ? p : null;
    } catch (e) { return null; }
  }

  function saveProfileCache(p) {
    try { localStorage.setItem(LS_PROFILE, JSON.stringify(p)); } catch (e) {}
  }

  function clearProfileCache() {
    try { localStorage.removeItem(LS_PROFILE); } catch (e) {}
  }

  function updateVipBadge() {
    var badge = document.getElementById('mz-mine-vip');
    if (!badge) return;
    var logged = !!getCookie();
    var p = readProfileCache();
    var vip = !!(logged && p && p.loggedIn && p.vip);
    badge.classList.toggle('on', vip);
    badge.textContent = 'VIP';
    if (!logged) {
      badge.title = '登录网易云后显示会员状态';
    } else if (p && p.loginExpired) {
      badge.title = '网易云登录已失效，重新扫码后显示';
    } else if (vip) {
      badge.title = '网易云' + (p.vipName || '黑胶VIP') + '已生效';
    } else if (p && p.loggedIn) {
      badge.title = '当前账号未开通黑胶VIP';
    } else {
      badge.title = '正在读取网易云会员状态';
    }
  }

  async function refreshProfile(force) {
    var cookie = getCookie();
    if (!cookie) {
      clearProfileCache();
      updateVipBadge();
      return;
    }
    var cached = readProfileCache();
    if (!force && cached && cached.loggedIn && Date.now() - Number(cached.checkedAt || 0) < 10 * 60 * 1000) {
      updateVipBadge();
      return;
    }
    if (profileFetching) return;
    if (!force && Date.now() - profileLastTryAt < 30 * 1000) return;

    profileFetching = true;
    profileLastTryAt = Date.now();
    try {
      var r = await fetch('/api/music/profile?cb=' + Date.now(), {
        cache: 'no-store',
        headers: { 'x-netease-cookie': cookie }
      });
      var d = await r.json().catch(function () { return {}; });
      if (d && d.loggedIn) {
        saveProfileCache({
          loggedIn: true,
          vip: !!d.vip,
          vipType: d.vipType || 0,
          vipName: d.vipName || '',
          nickname: d.nickname || '',
          avatarUrl: d.avatarUrl || '',
          checkedAt: Date.now()
        });
        if (!getNick() && d.nickname) {
          try { localStorage.setItem(LS_NICK, d.nickname); } catch (e) {}
        }
      } else if (d && d.loginExpired) {
        saveProfileCache({
          loggedIn: false,
          loginExpired: true,
          vip: false,
          checkedAt: Date.now()
        });
      }
    } catch (e) {
      // 网络失败时保留上一次状态，避免把已点亮的 VIP 误判成灰
    }
    profileFetching = false;
    updateVipBadge();
    refreshCard();
  }

  function localHero() {
    var name = '';
    var src = '';
    try {
      var d = window.appData || {};
      name = d.userName || '';
      src = d.heroAvatar || d.userAvatar || '';
    } catch (e) {}
    if (!src) {
      try { src = localStorage.getItem('momo_hero_avatar') || ''; } catch (e) {}
    }
    return { name: name || '我', avatar: src };
  }

  function paintHeroAvatar(src) {
    var img = document.getElementById('mz-mine-avatar');
    if (!img) return;
    var wrap = img.parentNode;
    var ph = wrap ? wrap.querySelector('.mz-mine-avatar-ph') : null;
    if (src) {
      img.style.display = '';
      img.setAttribute('data-done', '1');
      if (img.getAttribute('src') !== src) img.src = src;
      img.setAttribute('alt', '');
      if (ph && ph.parentNode) ph.parentNode.removeChild(ph);
    } else {
      img.removeAttribute('src');
      img.style.display = 'none';
      if (wrap && !ph) {
        var s = document.createElement('span');
        s.className = 'mz-mine-avatar-ph';
        s.textContent = '我';
        wrap.appendChild(s);
      }
    }
  }

  function refreshCard() {
    var logged = !!getCookie();
    var p = readProfileCache();
    var nameEl = document.getElementById('mz-mine-name');
    var btn = document.getElementById('mz-mine-nc');
    var msg = document.getElementById('mz-mine-nc-msg');

    if (logged) {
      var nick = (p && p.nickname) || getNick() || '';
      if (nameEl && nick && nameEl.textContent !== nick) nameEl.textContent = nick;
      if (p && p.avatarUrl) paintHeroAvatar(p.avatarUrl);
      if (btn) {
        if (btn.textContent !== '退出') btn.textContent = '退出';
        if (!btn.classList.contains('on')) btn.classList.add('on');
      }
      if (msg) {
        if (p && p.loginExpired) {
          if (msg.style.display === 'none') msg.style.display = '';
          if (msg.textContent !== '网易云登录失效了，点右上角重新连') {
            msg.textContent = '网易云登录失效了，点右上角重新连';
          }
        } else if (msg.style.display !== 'none') {
          msg.style.display = 'none';
          msg.textContent = '';
        }
      }
    } else {
      var lh = localHero();
      if (nameEl && nameEl.textContent !== lh.name) nameEl.textContent = lh.name;
      paintHeroAvatar(lh.avatar);
      if (btn) {
        if (btn.textContent !== '连网易云') btn.textContent = '连网易云';
        if (btn.classList.contains('on')) btn.classList.remove('on');
      }
      if (msg) {
        msg.style.display = 'none';
        msg.textContent = '';
      }
    }
    updateVipBadge();
  }

  window.mzNeteaseRepaint = refreshCard;

  window.mzNeteaseHeroTap = function () {
    if (getCookie()) {
      if (window.confirm('要断开网易云吗？断开后会员歌和你的歌单会一起消失。')) {
        if (typeof window.mzNeteaseLogout === 'function') window.mzNeteaseLogout(true);
      }
      return;
    }
    if (typeof window.mzNeteaseOpen === 'function') window.mzNeteaseOpen();
  };

  /* ---------------- 我的歌单 ---------------- */
  var LS_PL = 'momo_netease_playlists_v1';
  var plFetching = false;
  var plLastTryAt = 0;
  var plSig = '';

  function readPlCache() {
    try {
      var raw = localStorage.getItem(LS_PL);
      var d = raw ? JSON.parse(raw) : null;
      return d && Array.isArray(d.items) ? d : null;
    } catch (e) { return null; }
  }

  function savePlCache(items) {
    try { localStorage.setItem(LS_PL, JSON.stringify({ at: Date.now(), items: items })); } catch (e) {}
  }

  function clearPlCache() {
    try { localStorage.removeItem(LS_PL); } catch (e) {}
  }

  function metaText(p) {
    var n = Number(p.trackCount || 0);
    var songs = n > 0 ? n + ' 首' : '歌单';
    if (p.special) return songs;
    if (p.subscribed) return songs + ' · 收藏的';
    return songs;
  }

  function makePlRow(p) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mz-nc-pl-row';

    if (p.cover) {
      var img = document.createElement('img');
      img.className = 'mz-nc-pl-cover';
      img.loading = 'lazy';
      img.src = p.cover;
      img.alt = '';
      img.addEventListener('error', function () {
        var ph = document.createElement('span');
        ph.className = 'mz-nc-pl-cover ph';
        ph.textContent = '♪';
        if (img.parentNode) img.parentNode.replaceChild(ph, img);
      });
      btn.appendChild(img);
    } else {
      var ph0 = document.createElement('span');
      ph0.className = 'mz-nc-pl-cover ph';
      ph0.textContent = '♪';
      btn.appendChild(ph0);
    }

    var main = document.createElement('span');
    main.className = 'mz-nc-pl-main';
    var name = document.createElement('span');
    name.className = 'mz-nc-pl-name';
    name.textContent = p.name || '未命名歌单';
    var meta = document.createElement('span');
    meta.className = 'mz-nc-pl-meta';
    meta.textContent = metaText(p);
    main.appendChild(name);
    main.appendChild(meta);
    btn.appendChild(main);

    var arrow = document.createElement('span');
    arrow.className = 'mz-nc-pl-arrow';
    arrow.textContent = '›';
    btn.appendChild(arrow);

    btn.addEventListener('click', function () {
      if (typeof window.mzOpenRecPlaylist === 'function') {
        window.mzOpenRecPlaylist(p.id, p.name);
      } else if (typeof window.mzToast === 'function') {
        window.mzToast('歌单页还没加载好，稍等一下再点');
      }
    });
    return btn;
  }

  function renderPlaylists(items, note) {
    var wrap = document.getElementById('mz-nc-pl');
    var list = document.getElementById('mz-nc-pl-list');
    var title = document.getElementById('mz-nc-pl-title');
    if (!wrap || !list) return;

    if (!getCookie()) {
      wrap.style.display = 'none';
      list.innerHTML = '';
      plSig = '';
      var q0 = document.getElementById('mz-nc-quick');
      if (q0) q0.style.display = 'none';
      return;
    }
    wrap.style.display = '';
    renderQuick();

    var arr = Array.isArray(items) ? items : [];
    var sig = arr.map(function (p) { return p.id + ':' + (p.trackCount || 0) + ':' + (p.name || ''); }).join('|') + '#' + (note || '');
    if (sig === plSig) return;
    plSig = sig;

    if (title) {
      title.textContent = arr.length ? ('网易云歌单 · ' + arr.length) : '网易云歌单';
    }
    list.innerHTML = '';
    if (!arr.length) {
      var em = document.createElement('div');
      em.className = 'mz-nc-pl-empty';
      em.textContent = note || '这个账号还没有自己的歌单';
      list.appendChild(em);
      return;
    }
    if (note) {
      var nt = document.createElement('div');
      nt.className = 'mz-nc-pl-empty';
      nt.textContent = note;
      list.appendChild(nt);
    }
    arr.forEach(function (p) { list.appendChild(makePlRow(p)); });
  }

  async function loadPlaylists(force) {
    var cookie = getCookie();
    if (!cookie) {
      clearPlCache();
      plSig = '';
      renderPlaylists([], '');
      return;
    }
    var cached = readPlCache();
    var cachedItems = cached && cached.items ? cached.items : null;
    if (cachedItems) renderPlaylists(cachedItems, '');
    else renderPlaylists([], '正在读你的歌单…');

    if (!force && cached && Date.now() - Number(cached.at || 0) < 10 * 60 * 1000) return;
    if (plFetching) return;
    if (!force && Date.now() - plLastTryAt < 20 * 1000) return;

    plFetching = true;
    plLastTryAt = Date.now();
    try {
      var r = await fetch('/api/music/my-playlists?cb=' + Date.now(), {
        cache: 'no-store',
        headers: { 'x-netease-cookie': cookie }
      });
      var d = await r.json().catch(function () { return {}; });
      if (d && d.loggedIn && Array.isArray(d.playlists)) {
        savePlCache(d.playlists);
        renderPlaylists(d.playlists, '');
        plFetching = false;
        return;
      }
      if (d && d.loginExpired) {
        renderPlaylists(cachedItems || [], '网易云登录失效了，重新扫码后歌单会回来');
        plFetching = false;
        return;
      }
      renderPlaylists(cachedItems || [], '歌单没读出来，点右上角刷新再试一次');
    } catch (e) {
      renderPlaylists(cachedItems || [], '网络不通，歌单没读出来');
    }
    plFetching = false;
  }

  window.mzNeteaseReloadPlaylists = function () {
    plLastTryAt = 0;
    loadPlaylists(true);
  };

  /* ---------------- 收藏的歌曲 / 最近播放 ---------------- */
  var LS_RECENT = 'momo_netease_recent_v1';
  var recentFetching = false;

  function readRecentCache() {
    try {
      var raw = localStorage.getItem(LS_RECENT);
      var d = raw ? JSON.parse(raw) : null;
      return d && Array.isArray(d.tracks) ? d : null;
    } catch (e) { return null; }
  }

  function saveRecentCache(tracks) {
    try { localStorage.setItem(LS_RECENT, JSON.stringify({ at: Date.now(), tracks: tracks })); } catch (e) {}
  }

  function clearRecentCache() {
    try { localStorage.removeItem(LS_RECENT); } catch (e) {}
  }

  function likedPlaylist() {
    var c = readPlCache();
    var items = c && c.items ? c.items : [];
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].special) return items[i];
    }
    return null;
  }

  function renderQuick() {
    var wrap = document.getElementById('mz-nc-quick');
    if (!wrap) return;
    if (!getCookie()) {
      wrap.style.display = 'none';
      return;
    }
    wrap.style.display = '';

    var likedMeta = document.getElementById('mz-nc-liked-meta');
    var recentMeta = document.getElementById('mz-nc-recent-meta');

    if (likedMeta) {
      var lp = likedPlaylist();
      var n = lp ? Number(lp.trackCount || 0) : 0;
      likedMeta.textContent = n > 0 ? (n + ' 首') : '点开看看';
    }
    if (recentMeta) {
      var rc = readRecentCache();
      var rn = rc && rc.tracks ? rc.tracks.length : 0;
      recentMeta.textContent = rn > 0 ? (rn + ' 首 · 最近一周') : '最近一周的歌';
    }
  }

  function openTracks(title, tracks, sub) {
    if (typeof window.mzOpenTrackSheet === 'function') {
      window.mzOpenTrackSheet('网易云', title, sub || (tracks.length + ' 首 · 点一首开始'), tracks);
      return true;
    }
    if (typeof window.mzToast === 'function') window.mzToast('歌单页还没加载好，等一秒再点');
    return false;
  }

  window.mzNeteaseOpenLiked = function () {
    var lp = likedPlaylist();
    if (!lp) {
      if (typeof window.mzToast === 'function') window.mzToast('还没读到你的收藏，点「刷新」再试');
      return;
    }
    if (typeof window.mzOpenRecPlaylist === 'function') {
      window.mzOpenRecPlaylist(lp.id, '收藏的歌曲');
    }
  };

  window.mzNeteaseOpenRecent = async function () {
    var cookie = getCookie();
    if (!cookie) return;
    var cached = readRecentCache();
    if (cached && cached.tracks && cached.tracks.length && Date.now() - Number(cached.at || 0) < 10 * 60 * 1000) {
      openTracks('最近播放', cached.tracks, cached.tracks.length + ' 首 · 最近一周听的');
      return;
    }
    if (recentFetching) return;
    if (typeof window.mzToast === 'function') window.mzToast('正在读最近播放…');
    recentFetching = true;
    try {
      var r = await fetch('/api/music/recent?cb=' + Date.now(), {
        cache: 'no-store',
        headers: { 'x-netease-cookie': cookie }
      });
      var d = await r.json().catch(function () { return {}; });
      var tracks = (d && Array.isArray(d.tracks)) ? d.tracks : [];
      if (!tracks.length) {
        if (typeof window.mzToast === 'function') window.mzToast('最近还没有播放记录');
        recentFetching = false;
        return;
      }
      saveRecentCache(tracks);
      recentFetching = false;
      openTracks('最近播放', tracks, tracks.length + ' 首 · 最近一周听的');
      renderQuick();
      return;
    } catch (e) {
      if (typeof window.mzToast === 'function') window.mzToast('最近播放没读出来，网络不太好');
    }
    recentFetching = false;
  };

  function closeMask() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    var m = document.getElementById('mz-nc-mask');
    if (m) m.remove();
  }

  function setStatus(t, cls) {
    var el = document.getElementById('mz-nc-qr-status');
    if (!el) return;
    el.innerText = t;
    el.className = 'mz-nc-qr-status' + (cls ? ' ' + cls : '');
  }

  function drawQR(payload) {
    var box = document.getElementById('mz-nc-qr-box');
    if (!box) return;
    if (typeof window.qrcode !== 'function') {
      box.innerHTML = '<div style="color:#bbb;font-size:12px;padding:20px;text-align:center">二维码组件没加载上<br>刷新一下页面再试</div>';
      return;
    }
    try {
      var qr = window.qrcode(0, 'M');
      qr.addData(payload);
      qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      var svg = box.querySelector('svg');
      if (svg) {
        svg.style.width = '100%';
        svg.style.height = '100%';
        svg.style.display = 'block';
        svg.removeAttribute('width');
        svg.removeAttribute('height');
      }
    } catch (e) {
      box.innerHTML = '<div style="color:#ff8a8a;font-size:12px;padding:16px">二维码生成失败：' + (e && e.message ? e.message : e) + '</div>';
    }
  }

  async function newKey() {
    setStatus('正在向网易云要二维码…');
    var box = document.getElementById('mz-nc-qr-box');
    if (box) box.innerHTML = '';
    try {
      var r = await fetch('/api/music/qr-key?cb=' + Date.now(), { cache: 'no-store' });
      var d = await r.json().catch(function () { return {}; });
      if (!d || !d.unikey) {
        setStatus('拿不到二维码：' + ((d && d.message) || '接口没返回'), 'bad');
        return;
      }
      currentKey = d.unikey;
      expireAt = Date.now() + 120000;
      drawQR(d.payload);
      setStatus('用网易云音乐 App 扫这个码');
      startPoll();
    } catch (e) {
      setStatus('网络不通：' + (e && e.message ? e.message : e), 'bad');
    }
  }

  function startPoll() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async function () {
      if (!currentKey) return;
      if (Date.now() > expireAt) { closeMask(); return; }
      try {
        var r = await fetch('/api/music/qr-check?key=' + encodeURIComponent(currentKey) + '&cb=' + Date.now(), { cache: 'no-store' });
        var d = await r.json().catch(function () { return {}; });
        var code = d && d.code;
        if (code === 802) {
          setStatus('扫到了，在手机上点一下「确认登录」', 'warn');
        } else if (code === 803) {
          if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
          if (!d.cookie) {
            setStatus('登录了但没拿到登录态，再扫一次', 'bad');
            return;
          }
          try {
            localStorage.setItem(LS_COOKIE, d.cookie);
            if (d.nickname) localStorage.setItem(LS_NICK, d.nickname);
            localStorage.setItem(LS_UID, getUidFromCookie(d.cookie));
          } catch (e) {}
          setStatus('登录成功，正在刷新…', 'ok');
          refreshCard();
          refreshProfile(true);
          loadPlaylists(true);
          setTimeout(function () {
            closeMask();
            if (typeof window.mzToast === 'function') window.mzToast('网易云已连上');
          }, 700);
        } else if (code === 800) {
          setStatus('二维码过期了，换一张…', 'warn');
          newKey();
        } else if (code === 801) {
          setStatus('等着你扫码…');
        }
      } catch (e) {}
    }, 2000);
  }

  window.mzNeteaseOpen = function () {
    closeMask();
    var mask = document.createElement('div');
    mask.id = 'mz-nc-mask';
    mask.className = 'mz-nc-mask';
    mask.innerHTML =
      '<div class="mz-nc-card">' +
      '  <div class="mz-nc-title">登录网易云</div>' +
      '  <div class="mz-nc-sub">用手机上的网易云音乐扫一下，登录态只存这台小手机里</div>' +
      '  <div class="mz-nc-qr-box" id="mz-nc-qr-box"></div>' +
      '  <div class="mz-nc-qr-status" id="mz-nc-qr-status">准备中…</div>' +
      '  <button class="mz-nc-refresh" onclick="mzNeteaseRefreshQR()">换一张码</button>' +
      '  <button class="mz-nc-close" onclick="mzNeteaseClose()">关掉</button>' +
      '</div>';
    document.body.appendChild(mask);
    mask.addEventListener('click', function (ev) {
      if (ev.target === mask) closeMask();
    });
    newKey();
  };

  window.mzNeteaseRefreshQR = function () { currentKey = ''; newKey(); };
  window.mzNeteaseClose = closeMask;

  window.mzNeteaseLogout = function (skipConfirm) {
    if (!skipConfirm && !confirm('要断开网易云吗？断开后会员歌又会放不了。')) return;
    try {
      localStorage.removeItem(LS_COOKIE);
      localStorage.removeItem(LS_NICK);
      localStorage.removeItem(LS_UID);
    } catch (e) {}
    clearProfileCache();
    refreshCard();
    clearPlCache();
    clearRecentCache();
    plSig = '';
    renderPlaylists([], '');
    var q = document.getElementById('mz-nc-quick');
    if (q) q.style.display = 'none';
    if (typeof window.mzToast === 'function') window.mzToast('已断开网易云');
  };

  window.mzNeteaseRefreshVip = function () { refreshProfile(true); };

  window.mzNeteaseInit = function () {
    refreshCard();
    refreshProfile();
    loadPlaylists(false);
    var badge = document.getElementById('mz-mine-vip');
    if (badge && !badge.__mzVipBound) {
      badge.__mzVipBound = true;
      badge.addEventListener('click', function () { refreshProfile(true); });
    }
    // 老版本可能挂在这，从「我的」页定时对一次状态，避免切页后不显示
    setInterval(refreshCard, 3000);
    setInterval(function () { loadPlaylists(false); }, 3000);
    setInterval(function () { refreshProfile(); }, 5 * 60 * 1000);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.mzNeteaseInit);
  } else {
    window.mzNeteaseInit();
  }
})();
