/* 小手机 · 内部悬浮球
   只做小手机屏幕内：48px 米白玻璃球，点开是音乐 + 歌词 + 自定义快捷入口。
   独立于 chat.js 主链路，不改 appData.model / 当前线路 / 聊天记录。 */
(function () {
  'use strict';

  var KEY = 'momo_float_mode_v1';
  var MAX_ENTRIES = 8;
  var BALL_SIZE = 48;
  var EDGE_X = 10;
  var EDGE_TOP = 40;
  var EDGE_BOTTOM = 20;
  var DEFAULT_STATE = {
    v: 1,
    enabled: false,
    x: 1,
    y: 0.62,
    side: 'right',
    entries: []
  };

  var state = loadState();
  var root = null;
  var ball = null;
  var panel = null;
  var backdrop = null;
  var picker = null;
  var musicTimer = null;
  var tokenTimer = null;
  var drag = null;
  var suppressClick = false;
  var booted = false;

  function $(id) { return document.getElementById(id); }

  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function toast(message) {
    if (typeof window.wxToast === 'function') {
      try { window.wxToast(message); return; } catch (e) {}
    }
    // 设置页不在微信里时，用轻量提示，不额外造弹层
    var tip = $('momo-float-toast');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'momo-float-toast';
      tip.className = 'momo-float-toast';
      document.body.appendChild(tip);
    }
    tip.textContent = message;
    tip.classList.add('is-show');
    clearTimeout(tip._mfTimer);
    tip._mfTimer = setTimeout(function () { tip.classList.remove('is-show'); }, 1800);
  }

  function loadState() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      return normalizeState(raw);
    } catch (e) {
      return normalizeState(null);
    }
  }

  function normalizeState(raw) {
    var next = {
      v: 1,
      enabled: !!(raw && raw.enabled),
      x: 1,
      y: 0.62,
      side: 'right',
      entries: []
    };
    if (!raw || typeof raw !== 'object') return next;
    var rawY = parseFloat(raw.y);
    var rawX = parseFloat(raw.x);
    next.y = isFinite(rawY) ? clamp(rawY, 0.04, 0.96) : 0.62;
    next.side = raw.side === 'left' ? 'left' : 'right';
    next.x = isFinite(rawX) ? clamp(rawX, 0, 1) : (next.side === 'left' ? 0 : 1);
    if (Array.isArray(raw.entries)) {
      var seen = {};
      raw.entries.forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        var id = String(item.id || '').trim();
        if (!id || seen[id]) return;
        var name = String(item.name || '').trim();
        var page = String(item.page || '').trim();
        var kind = item.kind === 'wechat' ? 'wechat' : 'app';
        if (!name) return;
        if (kind !== 'wechat' && !page) return;
        seen[id] = true;
        next.entries.push({
          id: id,
          name: name,
          icon: String(item.icon || '▦'),
          page: kind === 'wechat' ? 'wechat' : page,
          kind: kind
        });
      });
      next.entries = next.entries.slice(0, MAX_ENTRIES);
    }
    return next;
  }

  function saveState() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function candidates() {
    var list = [{ id: 'wechat', name: '微信', icon: '💬', page: 'wechat', kind: 'wechat' }];
    if (typeof window.MomoAppCatalog === 'function') {
      try {
        window.MomoAppCatalog().forEach(function (app) {
          if (!app || !app.page) return;
          if (app.page === 'page-wechat' || app.page === 'wechat') return;
          list.push({
            id: String(app.id || app.page),
            name: String(app.name || '未命名'),
            icon: String(app.icon || '▦'),
            page: String(app.page),
            kind: 'app'
          });
        });
      } catch (e) {}
    } else {
      // 兜底：桌面注册表还没导出时，至少保留几个常用入口
      [
        ['app-music', '音乐', '🎵', 'page-music'],
        ['app-notes', '笔记', '📝', 'page-notes'],
        ['app-world', '世界书', '✨', 'page-world'],
        ['app-theme', '外观', '🖤', 'page-theme'],
        ['app-api', '设置', '⚙️', 'page-api'],
        ['app-butler', '管家', '🫧', 'page-butler']
      ].forEach(function (row) {
        list.push({ id: row[0], name: row[1], icon: row[2], page: row[3], kind: 'app' });
      });
    }
    return list;
  }

  function findCandidate(id) {
    var list = candidates();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function createRoot() {
    var phone = $('phone-screen-root');
    if (!phone || root) return;
    root = document.createElement('div');
    root.id = 'momo-float-root';
    root.className = 'momo-float-root mf-hidden';
    root.innerHTML =
      '<div class="momo-float-backdrop" id="momo-float-backdrop" hidden></div>' +
      '<button class="momo-float-ball" id="momo-float-ball" type="button" aria-label="打开悬浮窗" aria-expanded="false">' +
        '<span class="mf-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
        '<span class="mf-playing-dot" aria-hidden="true"></span>' +
      '</button>' +
      '<div class="momo-float-panel" id="momo-float-panel" role="dialog" aria-label="悬浮窗" hidden>' +
        '<div class="mfp-head">' +
          '<div><div class="mfp-kicker">MOMO FLOAT</div><div class="mfp-title">晚风里的小口袋</div></div>' +
          '<button class="mfp-close" type="button" onclick="MomoFloat.closePanel()" aria-label="收起悬浮窗">×</button>' +
        '</div>' +
        '<div class="mfp-music">' +
          '<div class="mfp-cover" id="mfp-cover"><span>♪</span><img id="mfp-cover-img" alt="" /></div>' +
          '<div class="mfp-meta">' +
            '<button class="mfp-track-title" id="mfp-track-title" type="button" onclick="MomoFloat.openPage(\'page-music\')">还没有在放歌</button>' +
            '<div class="mfp-track-sub" id="mfp-track-sub">点这里去音乐</div>' +
          '</div>' +
          '<div class="mfp-controls">' +
            '<button type="button" onclick="MomoFloat.control(\'prev\')" aria-label="上一首">‹</button>' +
            '<button type="button" class="mfp-play" id="mfp-play" onclick="MomoFloat.control(\'play\')" aria-label="播放或暂停">▶</button>' +
            '<button type="button" onclick="MomoFloat.control(\'next\')" aria-label="下一首">›</button>' +
          '</div>' +
        '</div>' +
        '<div class="mfp-lyrics">' +
          '<div class="mfp-lyric-current" id="mfp-lyric-current">桌面音乐正在放时，这里会跟着走</div>' +
          '<div class="mfp-lyric-next" id="mfp-lyric-next">没有歌词也没关系，留一点白</div>' +
        '</div>' +
        '<button class="mfp-token" id="mfp-token" type="button" onclick="MomoFloat.openToken()" aria-label="查看 Token 用量">' +
          '<span class="mfp-token-ico" aria-hidden="true">T</span>' +
          '<span class="mfp-token-copy">' +
            '<span class="mfp-token-title">TOKEN 用量</span>' +
            '<strong class="mfp-token-main" id="mfp-token-main">今天还没有调用</strong>' +
            '<span class="mfp-token-sub" id="mfp-token-sub">点开看每次调用的耗时和报错</span>' +
          '</span>' +
          '<span class="mfp-token-more">详情 ›</span>' +
        '</button>' +
        '<div class="mfp-entry-label">快捷入口</div>' +
        '<div class="mfp-entry-grid" id="mfp-entry-grid"></div>' +
        '<button class="mfp-manage" type="button" onclick="MomoFloat.openSettings()">管理快捷入口 · 外观 / 悬浮球</button>' +
      '</div>';

    phone.appendChild(root);
    ball = $('momo-float-ball');
    panel = $('momo-float-panel');
    backdrop = $('momo-float-backdrop');

    ball.addEventListener('pointerdown', onBallPointerDown);
    ball.addEventListener('pointermove', onBallPointerMove);
    ball.addEventListener('pointerup', onBallPointerUp);
    ball.addEventListener('pointercancel', onBallPointerCancel);
    ball.addEventListener('click', function (event) {
      if (suppressClick) {
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      event.preventDefault();
      togglePanel();
    });
    backdrop.addEventListener('click', closePanel);
    panel.addEventListener('pointerdown', function (event) { event.stopPropagation(); });
  }

  function isVisible(el) {
    if (!el || el.hidden) return false;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    if (parseFloat(cs.opacity) === 0) return false;
    return el.getClientRects().length > 0;
  }

  function inputFocused() {
    var el = document.activeElement;
    if (!el) return false;
    var tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || !!el.isContentEditable;
  }

  function shouldHide() {
    if (!state.enabled) return true;
    if (inputFocused()) return true;

    if (isVisible($('call-active')) || isVisible($('call-incoming')) || isVisible($('call-record-stage'))) return true;
    if (isVisible(document.querySelector('.call-float'))) return true;

    var masks = document.querySelectorAll(
      '.wx-sheet-mask, .live-sheet-mask, .ios-bottom-sheet-mask, .ios-actionsheet-mask, ' +
      '.rp-msg-menu-mask, .butler-sheet-mask, .butler-archive-mask, .butler-rename-mask, ' +
      '.lg-mask, .voice-hold-overlay, .voice-confirm-overlay'
    );
    for (var i = 0; i < masks.length; i++) {
      if (isVisible(masks[i])) return true;
    }
    return false;
  }

  function refreshVisibility() {
    if (!root) return;
    var hide = shouldHide();
    root.classList.toggle('mf-hidden', hide);
    if (ball) ball.classList.toggle('is-playing', !hide && !!musicState().playing);
    if (hide && panel && !panel.hidden) closePanel();
  }

  function ballFrame() {
    var phone = $('phone-screen-root');
    var rect = phone ? phone.getBoundingClientRect() : { width: 390, height: 844 };
    var half = BALL_SIZE / 2;
    return {
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
      minX: EDGE_X + half,
      maxX: Math.max(EDGE_X + half, rect.width - EDGE_X - half),
      minY: EDGE_TOP + half,
      maxY: Math.max(EDGE_TOP + half, rect.height - EDGE_BOTTOM - half)
    };
  }

  function applyPosition(animate) {
    if (!root) return;
    var frame = ballFrame();
    var cx = clamp(state.x * frame.width, frame.minX, frame.maxX);
    var cy = clamp(state.y * frame.height, frame.minY, frame.maxY);
    root.classList.toggle('is-left', state.side === 'left');
    if (ball) {
      if (animate) {
        ball.style.transition = 'transform .26s cubic-bezier(.2, .9, .26, 1), box-shadow .16s ease';
      } else if (drag && drag.moved) {
        ball.style.transition = 'none';
      } else {
        ball.style.transition = 'transform 0s linear, box-shadow .16s ease';
      }
      ball.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) translate(-50%, -50%)';
    }
    if (panel && !panel.hidden) computePanelTop();
  }

  function applyState() {
    if (!root) return;
    applyPosition();
    refreshVisibility();
    renderSettings();
  }

  function onBallPointerDown(event) {
    if (!state.enabled || !root) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    var rect = $('phone-screen-root').getBoundingClientRect();
    var ballRect = ball.getBoundingClientRect();
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rect: rect,
      offsetX: event.clientX - (ballRect.left + ballRect.width / 2),
      offsetY: event.clientY - (ballRect.top + ballRect.height / 2),
      moved: false
    };
    try { ball.setPointerCapture(event.pointerId); } catch (e) {}
    event.preventDefault();
  }

  function onBallPointerMove(event) {
    if (!drag || drag.id !== event.pointerId) return;
    var dx = event.clientX - drag.startX;
    var dy = event.clientY - drag.startY;
    if (!drag.moved && Math.max(Math.abs(dx), Math.abs(dy)) > 4) {
      drag.moved = true;
      root.classList.add('is-dragging');
      closePanel();
    }
    if (!drag.moved) return;
    event.preventDefault();
    var frame = ballFrame();
    var cx = clamp(event.clientX - drag.rect.left - drag.offsetX, frame.minX, frame.maxX);
    var cy = clamp(event.clientY - drag.rect.top - drag.offsetY, frame.minY, frame.maxY);
    state.x = cx / frame.width;
    state.y = cy / frame.height;
    applyPosition();
  }

  function onBallPointerUp(event) {
    if (!drag || drag.id !== event.pointerId) return;
    var rect = drag.rect;
    var moved = drag.moved;
    if (moved) {
      var frame = ballFrame();
      var cx = clamp(event.clientX - rect.left - drag.offsetX, frame.minX, frame.maxX);
      var cy = clamp(event.clientY - rect.top - drag.offsetY, frame.minY, frame.maxY);
      state.y = cy / frame.height;
      state.side = cx < frame.width / 2 ? 'left' : 'right';
      state.x = state.side === 'left' ? 0 : 1;
      saveState();
      root.classList.remove('is-dragging');
      applyPosition(true);
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 420);
    }
    drag = null;
    try { ball.releasePointerCapture(event.pointerId); } catch (e) {}
  }

  function onBallPointerCancel(event) {
    if (!drag || drag.id !== event.pointerId) return;
    var moved = drag.moved;
    var id = drag.id;
    drag = null;
    if (root) root.classList.remove('is-dragging');
    if (moved && root) {
      state.side = state.x < 0.5 ? 'left' : 'right';
      state.x = state.side === 'left' ? 0 : 1;
      saveState();
      applyPosition(true);
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 420);
    }
    try { ball.releasePointerCapture(id); } catch (e) {}
  }

  function musicState() {
    try {
      if (typeof window.MomoMusicWidgetState === 'function') return window.MomoMusicWidgetState();
    } catch (e) {}
    return { hasTrack: false, title: '', cover: '', playing: false, lyrics: null };
  }

  function renderMusic() {
    if (!panel || panel.hidden) return;
    var st = musicState();
    var title = $('mfp-track-title');
    var sub = $('mfp-track-sub');
    var cover = $('mfp-cover');
    var coverImg = $('mfp-cover-img');
    var play = $('mfp-play');
    if (title) title.textContent = st.hasTrack ? (st.title || '未命名歌曲') : '还没有在放歌';
    if (sub) sub.textContent = st.hasTrack ? (st.playing ? '正在播放' : '已暂停') : '点这里去音乐';
    if (cover) cover.classList.toggle('is-empty', !st.cover);
    if (coverImg) {
      if (st.cover) {
        if (coverImg.getAttribute('src') !== st.cover) coverImg.src = st.cover;
      } else {
        coverImg.removeAttribute('src');
      }
    }
    if (play) play.textContent = st.playing ? 'Ⅱ' : '▶';
    var lyrics = st.lyrics && (st.lyrics[0] || st.lyrics[1]) ? st.lyrics : null;
    $('mfp-lyric-current').textContent = lyrics ? (lyrics[0] || '…') : (st.hasTrack ? '在听歌，但这首没有歌词' : '桌面音乐正在放时，这里会跟着走');
    $('mfp-lyric-next').textContent = lyrics ? (lyrics[1] || '') : (st.hasTrack ? '' : '没有歌词也没关系，留一点白');
  }

  function fmtTokenNum(value) {
    var v = Number(value) || 0;
    if (v >= 1000000) return (v / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (v >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    return String(Math.round(v));
  }

  function tokenDayKey(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function tokenStats() {
    try {
      var agg = JSON.parse(localStorage.getItem('momo_token_agg_v1') || 'null');
      if (!agg || typeof agg !== 'object') return null;
      var total = agg.total || {};
      var today = (agg.byDay || {})[tokenDayKey()] || {};
      return {
        todayCalls: Number(today.calls) || 0,
        todayFail: Number(today.fail) || 0,
        todayTokens: Number(today.tt) || 0,
        todayExact: Number(today.exact) || 0,
        totalCalls: Number(total.calls) || 0,
        totalTokens: Number(total.tt) || 0
      };
    } catch (e) { return null; }
  }

  function renderToken() {
    var main = $('mfp-token-main');
    var sub = $('mfp-token-sub');
    var box = $('mfp-token');
    if (!main || !sub || !box) return;
    var st = tokenStats();
    box.classList.remove('is-fail');
    if (!st || !st.todayCalls) {
      main.textContent = '今天还没有调用';
      sub.textContent = st && st.totalCalls
        ? '累计 ' + fmtTokenNum(st.totalCalls) + ' 次 · ' + (st.totalTokens ? fmtTokenNum(st.totalTokens) + ' tokens' : 'token 未返回')
        : '点开看每次调用的耗时和报错';
      return;
    }
    var tokenText = st.todayExact ? fmtTokenNum(st.todayTokens) + ' tokens' : 'token 未返回';
    main.textContent = '今日 ' + fmtTokenNum(st.todayCalls) + ' 次 · ' + tokenText;
    var failText = st.todayFail ? '今日 ' + fmtTokenNum(st.todayFail) + ' 次失败 · ' : '';
    sub.textContent = failText + '累计 ' + fmtTokenNum(st.totalCalls) + ' 次';
    box.classList.toggle('is-fail', !!st.todayFail);
  }

  function renderEntries() {
    var grid = $('mfp-entry-grid');
    if (!grid) return;
    if (!state.entries.length) {
      grid.innerHTML = '<button class="mfp-entry-empty" type="button" onclick="MomoFloat.openSettings()">' +
        '<span>＋</span><b>添加快捷入口</b><small>0 个也可以，只留音乐和歌词</small></button>';
      return;
    }
    grid.innerHTML = state.entries.map(function (entry) {
      return '<button class="' + (entry.kind === 'wechat' ? 'mfp-entry is-wechat' : 'mfp-entry') + '" type="button" ' +
        'onclick="MomoFloat.launch(\'' + esc(entry.id) + '\')" title="' + esc(entry.name) + '">' +
        '<span class="mfp-entry-icon">' + esc(entry.icon || '▦') + '</span>' +
        '<span class="mfp-entry-name">' + esc(entry.name) + '</span>' +
      '</button>';
    }).join('');
  }

  function renderPanel() {
    if (!panel) return;
    renderMusic();
    renderToken();
    renderEntries();
  }

  function computePanelTop() {
    if (!panel || !root || !ball) return;
    var phone = $('phone-screen-root');
    var h = phone.getBoundingClientRect().height;
    var ph = panel.offsetHeight || 0;
    var phoneRect = phone.getBoundingClientRect();
    var ballRect = ball.getBoundingClientRect();
    var ballCenter = ballRect.top + ballRect.height / 2 - phoneRect.top;
    panel.style.top = clamp(ballCenter - ph / 2, 8, Math.max(8, h - ph - 8)) + 'px';
  }

  function openPanel() {
    if (!state.enabled || !panel) return;
    closePicker();
    renderPanel();
    backdrop.hidden = false;
    panel.hidden = false;
    ball.setAttribute('aria-expanded', 'true');
    root.classList.add('is-open');
    computePanelTop();
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = setInterval(renderMusic, 1000);
    if (tokenTimer) clearInterval(tokenTimer);
    tokenTimer = setInterval(renderToken, 3000);
  }

  function closePanel() {
    if (!panel) return;
    panel.hidden = true;
    if (backdrop) backdrop.hidden = true;
    if (ball) ball.setAttribute('aria-expanded', 'false');
    if (root) root.classList.remove('is-open');
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    if (tokenTimer) { clearInterval(tokenTimer); tokenTimer = null; }
  }

  function togglePanel() {
    if (!panel) return;
    if (panel.hidden) openPanel();
    else closePanel();
  }

  function renderSettings() {
    var toggle = $('float-enabled');
    if (toggle) {
      toggle.classList.toggle('active', !!state.enabled);
      toggle.setAttribute('aria-checked', state.enabled ? 'true' : 'false');
    }
    var count = $('float-settings-count');
    if (count) count.textContent = state.entries.length + ' / ' + MAX_ENTRIES;
    var box = $('float-settings-entries');
    if (!box) return;
    if (!state.entries.length) {
      box.innerHTML = '<div class="float-settings-empty">还没有入口。点下面「＋ 添加快捷入口」，从微信或已装 App 里选。</div>';
      return;
    }
    box.innerHTML = state.entries.map(function (entry) {
      return '<span class="float-settings-chip">' +
        '<i>' + esc(entry.icon || '▦') + '</i>' +
        '<b>' + esc(entry.name) + '</b>' +
        '<button type="button" onclick="MomoFloat.removeEntry(\'' + esc(entry.id) + '\')" aria-label="移除 ' + esc(entry.name) + '">×</button>' +
      '</span>';
    }).join('');
  }

  function openPicker() {
    if (!root) return;
    closePanel();
    if (picker) picker.remove();
    picker = document.createElement('div');
    picker.id = 'momo-float-picker';
    picker.className = 'momo-float-picker';
    picker.innerHTML =
      '<div class="mfp-picker-sheet">' +
        '<div class="mfp-picker-head">' +
          '<div><div class="mfp-kicker">QUICK ENTRIES</div><div class="mfp-picker-title">添加快捷入口</div></div>' +
          '<button type="button" class="mfp-close" onclick="MomoFloat.closePicker()" aria-label="关闭">×</button>' +
        '</div>' +
        '<div class="mfp-picker-tip">只列微信和桌面 App。最多 8 个，随时可以删。</div>' +
        '<div class="mfp-picker-list" id="momo-float-picker-list"></div>' +
        '<button class="mfp-picker-done" type="button" onclick="MomoFloat.closePicker()">完成</button>' +
      '</div>';
    picker.addEventListener('click', function (event) {
      if (event.target === picker) closePicker();
    });
    root.appendChild(picker);
    renderPicker();
  }

  function renderPicker() {
    var list = $('momo-float-picker-list');
    if (!list) return;
    var full = state.entries.length >= MAX_ENTRIES;
    list.innerHTML = candidates().map(function (app) {
      var added = state.entries.some(function (entry) { return entry.id === app.id; });
      var label = added ? '已添加' : (full ? '已满' : '添加');
      return '<div class="mfp-pick-row">' +
        '<span class="mfp-pick-icon">' + esc(app.icon) + '</span>' +
        '<span class="mfp-pick-name"><b>' + esc(app.name) + '</b><small>' + (app.kind === 'wechat' ? '微信' : '桌面 App') + '</small></span>' +
        '<button type="button" class="mfp-pick-add' + (added ? ' is-added' : '') + '" ' +
          (added || full ? 'disabled' : '') + ' data-mf-cid="' + esc(app.id) + '">' + label + '</button>' +
      '</div>';
    }).join('');
    Array.prototype.forEach.call(list.querySelectorAll('[data-mf-cid]'), function (btn) {
      btn.addEventListener('click', function () { addEntry(btn.getAttribute('data-mf-cid')); });
    });
  }

  function closePicker() {
    if (picker) { picker.remove(); picker = null; }
  }

  function addEntry(id) {
    if (state.entries.length >= MAX_ENTRIES) { toast('最多 8 个快捷入口'); return; }
    if (state.entries.some(function (entry) { return entry.id === id; })) { toast('这个入口已经在里面了'); return; }
    var app = findCandidate(id);
    if (!app) { toast('没有找到这个入口'); return; }
    state.entries.push({
      id: app.id,
      name: app.name,
      icon: app.icon,
      page: app.page,
      kind: app.kind
    });
    saveState();
    renderSettings();
    renderPicker();
    renderPanel();
    toast('已添加「' + app.name + '」');
  }

  function removeEntry(id) {
    state.entries = state.entries.filter(function (entry) { return entry.id !== id; });
    saveState();
    renderSettings();
    renderPanel();
  }

  function clearEntries() {
    if (!state.entries.length) { toast('还没有快捷入口'); return; }
    state.entries = [];
    saveState();
    renderSettings();
    renderPanel();
    toast('已清空快捷入口');
  }

  function launch(id) {
    var entry = null;
    for (var i = 0; i < state.entries.length; i++) {
      if (state.entries[i].id === id) { entry = state.entries[i]; break; }
    }
    if (!entry) return;
    closePanel();
    if (entry.kind === 'wechat' || entry.page === 'wechat') {
      if (typeof window.openWechatMain === 'function') {
        window.openWechatMain('chats');
      } else if (typeof window.openPage === 'function') {
        window.openPage('page-wechat');
      }
      return;
    }
    if (typeof window.openPage === 'function' && entry.page) {
      window.openPage(entry.page);
      return;
    }
    toast('这个入口暂时打不开');
  }

  function openPage(pageId) {
    closePanel();
    if (typeof window.openPage === 'function' && pageId) window.openPage(pageId);
  }

  function openToken() {
    closePanel();
    if (typeof window.openCallLog === 'function') {
      window.openCallLog('page-api', 'all');
      return;
    }
    if (typeof window.openPage === 'function') {
      window.openPage('page-api');
      setTimeout(function () {
        var card = $('token-console-card');
        if (card && typeof card.scrollIntoView === 'function') card.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 260);
    }
  }

  function openSettings() {
    closePanel();
    if (typeof window.openPage !== 'function') return;
    if ($('page-theme-float')) window.openPage('page-theme-float');
    else window.openPage('page-theme');
  }

  function control(action) {
    if (typeof window.toggleMusicWidget === 'function') {
      try { window.toggleMusicWidget(action); } catch (e) {}
    }
    setTimeout(renderMusic, 120);
  }

  function toggleEnabled() {
    state.enabled = !state.enabled;
    saveState();
    applyState();
    if (state.enabled) toast('悬浮球已开启');
    else { closePanel(); closePicker(); toast('悬浮球已关闭，配置还在'); }
  }

  function bindGlobal() {
    document.addEventListener('focusin', refreshVisibility, true);
    document.addEventListener('focusout', function () { setTimeout(refreshVisibility, 0); }, true);
    document.addEventListener('visibilitychange', refreshVisibility);
    window.addEventListener('resize', function () {
      applyPosition();
      if (panel && !panel.hidden) computePanelTop();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', applyPosition);
    }
    setInterval(refreshVisibility, 900);
  }

  window.MomoFloat = {
    toggleEnabled: toggleEnabled,
    openPicker: openPicker,
    closePicker: closePicker,
    addEntry: addEntry,
    removeEntry: removeEntry,
    clearEntries: clearEntries,
    launch: launch,
    openPage: openPage,
    openToken: openToken,
    openSettings: openSettings,
    control: control,
    closePanel: closePanel,
    togglePanel: togglePanel,
    refreshSettings: function () { renderSettings(); refreshVisibility(); },
    refresh: function () { applyState(); if (panel && !panel.hidden) renderPanel(); }
  };

  function boot() {
    if (booted) return;
    if (!$('phone-screen-root')) {
      setTimeout(boot, 300);
      return;
    }
    booted = true;
    createRoot();
    applyState();
    bindGlobal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
