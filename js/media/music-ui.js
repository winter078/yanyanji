/* ============================================================
   music-ui.js —— 音乐模块新版布局的交互层
   只负责：四个 tab 切换、一起听播放页开合、底部迷你条、列表渲染、
   我的/角色的唱片墙。播放内核仍然全部由 music.js 负责，不重复实现。
   回滚：删掉 phone.html 对本文件的 <script>，页面只剩骨架、逻辑回旧版。
   ============================================================ */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const TABS = ['home', 'lib', 'search', 'mine'];
  let activeTab = 'home';
  let lastCover = '';
  let lastTitle = '';

  const REC_KEY = 'mz_rec_home_v2';
  const REC_TTL = 6 * 60 * 60 * 1000;
  const SEARCH_RECENT_KEY = 'mz_search_recent_v1';
  const SEARCH_HOT = ['周杰伦', '晴天', '夜曲', '林俊杰', '陈奕迅', '想见你', '起风了', '告白气球'];
  let recData = null;
  let recLoading = false;
  let recErr = '';
  let recNextTry = 0;
  let homeSig = '';
  let recSheetQueue = [];

  function songs() {
    try { return (window.mzBridge && window.mzBridge.songs()) || []; } catch (e) { return []; }
  }
  function current() {
    try { return window.mzBridge ? window.mzBridge.current() : null; } catch (e) { return null; }
  }
  function isPlaying() {
    try { return !!(window.mzBridge && window.mzBridge.playing()); } catch (e) { return false; }
  }
  /* ---------------- 自定义封面（纯本机存储） ---------------- */
  const COVER_PREFIX = 'mz_cover_';
  const COVER_INDEX = 'mz_cover_index';
  const COVER_BUDGET = 3.2 * 1024 * 1024;   // 自定义封面总占用上限
  const COVER_SIDE = 400;                   // 压到 400×400 jpg

  function coverKey(id) { return COVER_PREFIX + String(id); }

  function customCover(id) {
    if (id === undefined || id === null) return '';
    try { return localStorage.getItem(coverKey(id)) || ''; } catch (e) { return ''; }
  }

  function coverIndex() {
    try { return JSON.parse(localStorage.getItem(COVER_INDEX) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveCoverIndex(o) { try { localStorage.setItem(COVER_INDEX, JSON.stringify(o)); } catch (e) {} }
  function coverTotal(o) {
    return Object.keys(o).reduce(function (n, k) { return n + (o[k].s || 0); }, 0);
  }

  function saveCover(id, dataUrl) {
    const key = String(id);
    const idx = coverIndex();
    idx[key] = { t: Date.now(), s: dataUrl.length };
    let total = coverTotal(idx);
    while (total > COVER_BUDGET) {
      const oldest = Object.keys(idx)
        .filter(function (k) { return k !== key; })
        .sort(function (a, b) { return idx[a].t - idx[b].t; })[0];
      if (!oldest) break;
      try { localStorage.removeItem(coverKey(oldest)); } catch (e) {}
      total -= idx[oldest].s || 0;
      delete idx[oldest];
    }
    try {
      localStorage.setItem(coverKey(key), dataUrl);
    } catch (e) {
      return false;
    }
    saveCoverIndex(idx);
    return true;
  }

  function dropCover(id) {
    const key = String(id);
    const idx = coverIndex();
    try { localStorage.removeItem(coverKey(key)); } catch (e) {}
    if (idx[key]) { delete idx[key]; saveCoverIndex(idx); }
  }

  function fixRowCovers() {
    const list = $('music-playlist-list');
    if (!list) return;
    const rows = list.querySelectorAll('.playlist-song-item');
    for (let i = 0; i < rows.length; i++) {
      const id = rowSongId(rows[i]);
      if (!id) continue;
      const img = rows[i].querySelector('.playlist-song-cover');
      if (!img) continue;
      const want = safeCover(songById(id));
      if (want && img.getAttribute('src') !== want) img.src = want;
    }
  }

  function refreshCovers() {
    lastCover = '';
    syncPlayerView();
    renderHome(true);
    renderMine();
    injectRowWallButtons();
    fixRowCovers();
  }

  window.mzPickCover = function (ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (!current()) return;
    const inp = $('mz-cover-input');
    if (inp) { inp.value = ''; inp.click(); }
  };

  window.mzOnCoverFile = function (ev) {
    const file = ev && ev.target && ev.target.files && ev.target.files[0];
    if (!file) return;
    const s = current();
    if (!s) return;
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        const cv = document.createElement('canvas');
        cv.width = COVER_SIDE;
        cv.height = COVER_SIDE;
        const ctx = cv.getContext('2d');
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, COVER_SIDE, COVER_SIDE);
        let url = cv.toDataURL('image/jpeg', 0.82);
        if (url.length > 240 * 1024) url = cv.toDataURL('image/jpeg', 0.64);
        if (!saveCover(s.id, url)) {
          alert('本机存储快满了，先在别的歌里恢复几张原封面再试');
          return;
        }
        refreshCovers();
      };
      img.onerror = function () { alert('这张图片读不出来，换一张试试'); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  window.mzResetCover = function () {
    const s = current();
    if (!s) return;
    dropCover(s.id);
    refreshCovers();
  };

  function origCover(song) {
    const c = (song && song.cover) || '';
    return c ? String(c).replace(/^http:/, 'https:') : '';
  }

  function safeCover(song) {
    const custom = song ? customCover(song.id) : '';
    return custom || origCover(song);
  }
  // 给别处（小紫书的笔记配乐）复用同一套封面优先级：用户自传 > 歌曲自带 > 空
  window.mzSongCover = safeCover;
  function isVip(song) {
    return !!(song && song.source === 'netease' && song.fee && Number(song.fee) > 0);
  }

  /* ---------------- 子页面切换 ---------------- */
  let mzTabPillAnim = null;
  let mzTabPillReady = false;
  let mzTabMetrics = null;

  function mzTabPillNodes() {
    return {
      bar: document.querySelector('#page-music .mz-tabbar'),
      pill: $('mz-tab-pill'),
      btn: $('mz-tab-' + activeTab)
    };
  }

  function measureMzTabPill() {
    const bar = document.querySelector('#page-music .mz-tabbar');
    if (!bar || !bar.offsetWidth) return;
    const tabs = bar.querySelectorAll('.mz-tab');
    const out = {};
    for (let i = 0; i < tabs.length; i++) {
      const t = tabs[i];
      out[t.id] = {
        left: t.offsetLeft,
        top: t.offsetTop,
        width: t.offsetWidth,
        height: t.offsetHeight
      };
    }
    mzTabMetrics = out;
  }

  function syncMzTabPill(animate, forceMeasure) {
    const n = mzTabPillNodes();
    if (!n.bar || !n.pill || !n.btn) return;
    if (window.__mzBottomTabs) {
      const idx = TABS.indexOf(activeTab);
      if (idx >= 0) {
        if (window.__mzBottomTabs.index === idx) window.__mzBottomTabs.repaint();
        else window.__mzBottomTabs.setActive(idx, { silent: true, animate: !!animate });
        return;
      }
    }
    n.pill.style.removeProperty('--mz-fill-alpha');
    n.pill.style.removeProperty('--mz-shine-alpha');
    if (forceMeasure || !mzTabMetrics) measureMzTabPill();
    const to = mzTabMetrics && mzTabMetrics[n.btn.id];
    if (!to || !to.width || !to.height) return;

    const toLeft = to.left;
    const toTop = to.top;
    const toWidth = to.width;
    const toHeight = to.height;
    const animatePill = !!animate && mzTabPillReady && typeof n.pill.animate === 'function' &&
      !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    let fromX = 0;
    let fromScale = 1;
    if (animatePill) {
      try {
        const cs = getComputedStyle(n.pill);
        const m = cs.transform === 'none' ? new DOMMatrix() : new DOMMatrix(cs.transform);
        fromX = m.m41;
        fromScale = m.a || 1;
      } catch (e) {
        fromX = toLeft;
      }
    }
    if (mzTabPillAnim) {
      try { mzTabPillAnim.cancel(); } catch (e) {}
      mzTabPillAnim = null;
    }

    n.pill.style.left = '0px';
    n.pill.style.top = toTop + 'px';
    n.pill.style.width = toWidth + 'px';
    n.pill.style.height = toHeight + 'px';
    n.pill.style.transform = 'translateX(' + toLeft + 'px) scaleX(1)';
    n.pill.style.opacity = '1';

    if (!animatePill) {
      mzTabPillReady = true;
      return;
    }

    const distance = toLeft - fromX;
    const midX = fromX + distance * 0.62;
    const midScale = Math.max(fromScale, 1 + Math.min(0.14, 0.07 + Math.abs(distance) / Math.max(1, toWidth) * 0.06));
    mzTabPillAnim = n.pill.animate([
      { transform: 'translateX(' + fromX + 'px) scaleX(' + fromScale + ')', offset: 0 },
      { transform: 'translateX(' + midX + 'px) scaleX(' + midScale + ')', offset: 0.62 },
      { transform: 'translateX(' + toLeft + 'px) scaleX(1)', offset: 1 }
    ], {
      duration: 190,
      easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.08)'
    });
    mzTabPillAnim.onfinish = function () {
      mzTabPillAnim = null;
      mzTabPillReady = true;
    };
    mzTabPillReady = true;
  }

  window.mzSyncTabPill = syncMzTabPill;

  /* ---------------- 胶囊栏横向滑动 ---------------- */
  window.mzBindTabSwipe = function (cfg) {
    const bar = cfg && cfg.bar;
    const pill = cfg && cfg.pill;
    if (!bar || !pill || bar.__mzSwipeBound) return;
    bar.__mzSwipeBound = true;

    const selector = cfg.tabSelector || '.mz-tab';
    const maxStretch = Math.max(1.08, Number(cfg.maxStretch) || 1.52);
    const alphaProfile = cfg.alpha || null;

    // 统一交给 LiquidTabs 模板；旧的拖拽段保留为没有模板时的兜底。
    if (window.LiquidTabs) {
      const buttons = Array.prototype.slice.call(bar.querySelectorAll(selector));
      if (buttons.length > 1) {
        let initial = buttons.findIndex(function (b) { return b.classList.contains('active'); });
        if (initial < 0) initial = 0;
        const tabs = new window.LiquidTabs(bar, {
          pill: pill,
          buttons: selector,
          initial: initial,
          maxStretch: maxStretch,
          stretchSpeed: 22,
          displaceFactor: 0.30,
          edgeMax: 8,
          edgeResist: 0.34,
          content: cfg.content || null,
          contentFollow: cfg.contentFollow == null ? 0 : cfg.contentFollow,
          contentFade: cfg.contentFade == null ? 0 : cfg.contentFade,
          readyClass: 'is-ready',
          activeClass: 'active',
          underClass: 'is-under',
          bindClicks: false,
          onPaint: function (p, sx) {
            const light = document.documentElement.getAttribute('data-theme') === 'light';
            const a = (alphaProfile && (light ? alphaProfile.light : alphaProfile.dark)) ||
              { fill: 0.30, fillDrop: 0.26, fillMin: 0.16, shine: 0.36, shineDrop: 0.16, shineMin: 0.20 };
            const over = Math.max(0, sx - 1);
            p.style.setProperty('--mz-fill-alpha',
              Math.max(a.fillMin, a.fill - over * a.fillDrop).toFixed(3));
            p.style.setProperty('--mz-shine-alpha',
              Math.max(a.shineMin, a.shine - over * a.shineDrop).toFixed(3));
          },
          onChange: function (index) {
            const btn = buttons[index];
            if (btn && typeof cfg.onCommit === 'function') cfg.onCommit(btn, false);
          }
        });
        bar.__liquidTabs = tabs;
        if (bar.classList.contains('mz-tabbar')) window.__mzBottomTabs = tabs;
        if (bar.classList.contains('music-drawer-tabs')) window.__musicLibTabs = tabs;
        if (typeof cfg.sync === 'function') cfg.sync();
        return;
      }
    }
    const state = {
      x: 0,
      stretch: 1,
      vx: 0,
      drag: false,
      down: false,
      moved: false,
      pointerId: null,
      startX: 0,
      startY: 0,
      startTime: 0,
      baseX: 0,
      targetX: 0,
      lastX: 0,
      lastT: 0,
      activeIndex: 0
    };
    let barScale = 1;
    let buttons = [];
    let geom = [];
    let pillWidth = 0;
    let dragRaf = 0;
    let springRaf = 0;
    let animating = false;
    let suppressUntil = 0;

    function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
    function currentButtons() {
      return Array.prototype.slice.call(bar.querySelectorAll(selector));
    }
    function currentActive() {
      return bar.querySelector(selector + '.active') || buttons[0];
    }
    function currentIndex() {
      const active = currentActive();
      const i = buttons.indexOf(active);
      return i < 0 ? 0 : i;
    }
    function cancelPillAnim() {
      try { pill.getAnimations().forEach(function (a) { a.cancel(); }); } catch (e) {}
    }
    function themeIsLight() {
      return document.documentElement.getAttribute('data-theme') === 'light';
    }
    function paintAlpha(sx) {
      const light = themeIsLight();
      const a = (alphaProfile && (light ? alphaProfile.light : alphaProfile.dark)) ||
        { fill: 0.30, fillDrop: 0.26, fillMin: 0.16, shine: 0.36, shineDrop: 0.16, shineMin: 0.20 };
      const over = Math.max(0, sx - 1);
      pill.style.setProperty('--mz-fill-alpha',
        Math.max(a.fillMin, a.fill - over * a.fillDrop).toFixed(3));
      pill.style.setProperty('--mz-shine-alpha',
        Math.max(a.shineMin, a.shine - over * a.shineDrop).toFixed(3));
    }
    function setTransform(x, sx, sy) {
      state.x = x;
      state.stretch = sx;
      pill.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0) scaleX(' +
        sx.toFixed(4) + ') scaleY(' + sy.toFixed(4) + ')';
      paintAlpha(sx);
    }
    function keepInsideTrack(x, sx) {
      // 胶囊横向拉伸时两侧会多出一截，靠近轨道边缘必须把中心往回收，
      // 否则胶囊圆角会被裁成直角，看起来就不像液态了。
      const extra = pillWidth * Math.max(0, sx - 1) / 2;
      const minX = geom[0].left + extra;
      const maxX = geom[geom.length - 1].left - extra;
      if (minX >= maxX) return (geom[0].left + geom[geom.length - 1].left) / 2;
      return clamp(x, minX, maxX);
    }
    function updateUnder(x) {
      const center = x + pillWidth / 2;
      let best = 0;
      let dist = Infinity;
      geom.forEach(function (g, i) {
        const d = Math.abs(center - (g.left + g.width / 2));
        if (d < dist) { dist = d; best = i; }
      });
      buttons.forEach(function (b, i) {
        b.classList.toggle('is-under', i === best && i !== state.activeIndex);
      });
    }
    function clearUnder() {
      buttons.forEach(function (b) { b.classList.remove('is-under'); });
    }
    function nearestIndex(x) {
      const center = x + pillWidth / 2;
      let best = 0;
      let dist = Infinity;
      geom.forEach(function (g, i) {
        const d = Math.abs(center - (g.left + g.width / 2));
        if (d < dist) { dist = d; best = i; }
      });
      return best;
    }
    function measure() {
      const r = bar.getBoundingClientRect();
      if (!r.width) return false;
      barScale = r.width / (bar.offsetWidth || r.width) || 1;
      buttons = currentButtons();
      geom = buttons.map(function (b) {
        return { left: b.offsetLeft, width: b.offsetWidth, height: b.offsetHeight };
      });
      return geom.length > 1;
    }
    function startDragLoop() {
      cancelAnimationFrame(dragRaf);
      let renderX = state.x;
      let lastFrame = performance.now();

      function frame(now) {
        if (!state.drag) return;
        const dt = Math.min(Math.max((now - lastFrame) / 16.667, 0.25), 2.5);
        lastFrame = now;

        renderX += (state.targetX - renderX) * (1 - Math.pow(0.66, dt));
        state.vx *= Math.pow(0.90, dt);
        const displacement = Math.min(Math.abs(state.targetX - state.baseX) /
          Math.max(1, pillWidth) * 0.30, 0.18);
        const targetStretch = 1 + Math.max(displacement,
          Math.min(Math.abs(state.vx) / 22, maxStretch - 1));
        state.stretch += (targetStretch - state.stretch) * (1 - Math.pow(0.45, dt));

        const sx = state.stretch;
        const sy = 1 - (sx - 1) * 0.04;
        renderX = keepInsideTrack(renderX, sx);
        setTransform(renderX, sx, sy);
        updateUnder(renderX);
        dragRaf = requestAnimationFrame(frame);
      }
      dragRaf = requestAnimationFrame(frame);
    }
    function springTo(target, initialVelocity) {
      cancelAnimationFrame(dragRaf);
      cancelAnimationFrame(springRaf);
      animating = true;
      let pos = state.x;
      let vel = initialVelocity || 0;
      let residue = Math.max(0, state.stretch - 1);
      let residueVel = 0;
      let last = performance.now();
      const started = last;
      const stiffness = 205;
      const damping = 19;

      function frame(now) {
        let dt = (now - last) / 1000;
        last = now;
        dt = Math.min(dt, 0.032);
        const accel = -stiffness * (pos - target) - damping * vel;
        vel += accel * dt;
        pos += vel * dt;

        const stretchAccel = -300 * residue - 27 * residueVel;
        residueVel += stretchAccel * dt;
        residue += residueVel * dt;

        const motionLift = Math.min(Math.abs(vel) / 760, 0.16);
        const lift = clamp(residue + motionLift, 0, maxStretch - 1);
        const sx = 1 + lift;
        setTransform(keepInsideTrack(pos, sx), sx, 1 - lift * 0.04);

        if ((Math.abs(vel) < 10 && Math.abs(pos - target) < 0.5 && Math.abs(residue) < 0.006) ||
            now - started > 760) {
          setTransform(target, 1, 1);
          animating = false;
          if (cfg.sync) cfg.sync();
          return;
        }
        springRaf = requestAnimationFrame(frame);
      }
      springRaf = requestAnimationFrame(frame);
    }
    function begin(e) {
      if (state.down || state.pointerId !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const btn = e.target && e.target.closest && e.target.closest(selector);
      if (!btn || !bar.contains(btn)) return;
      if (!measure()) return;

      const active = currentActive();
      if (!active) return;
      pillWidth = active.offsetWidth;

      let currentX = active.offsetLeft;
      let currentScale = 1;
      try {
        const cs = getComputedStyle(pill);
        if (cs.transform && cs.transform !== 'none') {
          const m = new DOMMatrix(cs.transform);
          if (m.m41) currentX = m.m41;
          if (m.a) currentScale = m.a;
        }
      } catch (err) {}

      cancelAnimationFrame(springRaf);
      cancelAnimationFrame(dragRaf);
      animating = false;
      cancelPillAnim();

      state.pointerId = e.pointerId;
      state.down = true;
      state.moved = false;
      state.drag = false;
      state.vx = 0;
      state.stretch = Math.max(1, currentScale);
      state.startX = e.clientX;
      state.startY = e.clientY;
      state.startTime = performance.now();
      state.baseX = currentX;
      state.targetX = currentX;
      state.lastX = e.clientX;
      state.lastT = performance.now();
      state.activeIndex = buttons.indexOf(active);

      pill.style.left = '0px';
      pill.style.top = active.offsetTop + 'px';
      pill.style.width = active.offsetWidth + 'px';
      pill.style.height = active.offsetHeight + 'px';
      pill.style.opacity = '1';
      setTransform(currentX, state.stretch, 1 - (state.stretch - 1) * 0.04);
      clearUnder();
    }
    function move(e) {
      if (!state.down || e.pointerId !== state.pointerId) return;
      const dx = (e.clientX - state.startX) / barScale;
      const dy = (e.clientY - state.startY) / barScale;
      let justStarted = false;
      if (!state.moved) {
        if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy) * 1.15) return;
        state.moved = true;
        state.drag = true;
        justStarted = true;
        state.lastT = performance.now() - 16.667;
        bar.classList.add('is-dragging');
        try { bar.setPointerCapture(e.pointerId); } catch (err) {}
      }
      if (e.cancelable) e.preventDefault();

      const now = performance.now();
      const dt = Math.max(now - state.lastT, 8);
      const vx = (((e.clientX - state.lastX) / barScale) / dt) * 16.667;
      state.lastX = e.clientX;
      state.lastT = now;
      state.vx = clamp(vx, -320, 320);
      state.targetX = clamp(state.baseX + dx,
        geom[0].left, geom[geom.length - 1].left);

      if (justStarted) {
        startDragLoop();
        updateUnder(state.x);
      }
    }
    function finish(e, cancelled) {
      if (!state.down || (e && e.pointerId !== state.pointerId)) return;
      const wasMoved = state.moved;
      const dx = e ? (e.clientX - state.startX) / barScale : 0;
      const elapsed = e ? performance.now() - state.startTime : 0;
      const oldIndex = currentIndex();
      let targetIndex = e ? nearestIndex(state.targetX) : oldIndex;

      if (!cancelled && wasMoved && targetIndex === oldIndex &&
          Math.abs(dx) > 18 && elapsed < 500 && Math.abs(dx) / Math.max(1, elapsed) > 0.25) {
        targetIndex = clamp(oldIndex + (dx > 0 ? 1 : -1), 0, buttons.length - 1);
      }
      if (cancelled) targetIndex = oldIndex;

      const targetBtn = buttons[targetIndex] || null;
      const same = targetBtn ? targetBtn.classList.contains('active') : true;
      const targetX = geom[targetIndex] ? geom[targetIndex].left : state.baseX;
      const releaseVx = state.vx;

      state.pointerId = null;
      state.down = false;
      state.moved = false;
      state.drag = false;
      bar.classList.remove('is-dragging');
      try { if (e) bar.releasePointerCapture(e.pointerId); } catch (err) {}
      cancelAnimationFrame(dragRaf);

      if (wasMoved) suppressUntil = performance.now() + 320;
      if (!wasMoved) {
        state.x = state.baseX;
        setTransform(state.baseX, 1, 1);
        clearUnder();
        return;
      }

      if (!cancelled && targetBtn && cfg.onCommit) cfg.onCommit(targetBtn, same);
      if (cancelled && cfg.onCancel) cfg.onCancel();

      buttons.forEach(function (b, i) {
        b.classList.toggle('is-under', i === targetIndex && !b.classList.contains('active'));
      });
      window.setTimeout(clearUnder, 280);
      springTo(targetX, cancelled ? 0 : clamp(releaseVx * 0.55, -120, 120));
    }

    bar.addEventListener('pointerdown', begin);
    bar.addEventListener('pointermove', move, { passive: false });
    bar.addEventListener('pointerup', finish);
    bar.addEventListener('pointercancel', function (e) { finish(e, true); });
    bar.addEventListener('click', function (e) {
      if (performance.now() < suppressUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    if (window.MutationObserver) {
      new MutationObserver(function () {
        if (state.drag || animating) return;
        pill.style.removeProperty('--mz-fill-alpha');
        pill.style.removeProperty('--mz-shine-alpha');
        if (cfg.sync) cfg.sync();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  };

  (function watchMzTabPill() {
    const page = $('page-music');
    if (!page || page.__mzPillWatch) return;
    page.__mzPillWatch = true;
    try {
      new MutationObserver(function () {
        if (!page.classList.contains('active')) return;
        requestAnimationFrame(function () { syncMzTabPill(false, true); });
      }).observe(page, { attributes: true, attributeFilter: ['class'] });
    } catch (e) {}
    window.addEventListener('resize', function () { syncMzTabPill(false, true); });
  })();

  window.mzTab = function (name, opts) {
    if (!TABS.includes(name)) return;
    activeTab = name;
    TABS.forEach((t) => {
      const page = $('mz-page-' + t);
      const btn = $('mz-tab-' + t);
      if (page) page.classList.toggle('active', t === name);
      if (btn) btn.classList.toggle('active', t === name);
    });
    syncMzTabPill(!(opts && opts.skipPill));
    window.mzClosePlayer();
    if (window.mzCloseRecSheet) window.mzCloseRecSheet();
    const target = name;
    setTimeout(function () {
      if (activeTab !== target) return;
      if (target === 'home') renderHome();
      else if (target === 'mine') renderMine();
      else if (target === 'search') {
        assistHide = !!document.querySelector('#mz-search-results .mz-row');
        renderSearchResults();
        renderAssist();
      }
    }, 210);
    if (name === 'lib' && typeof window.syncMusicTabPill === 'function') {
      requestAnimationFrame(function () { window.syncMusicTabPill(false); });
    }
  };

  window.mzBindTabSwipe({
    bar: document.querySelector('#page-music .mz-tabbar'),
    pill: $('mz-tab-pill'),
    tabSelector: '.mz-tab',
    maxStretch: 1.52,
    alpha: {
      light: { fill: 0.30, fillDrop: 0.26, fillMin: 0.16, shine: 0.36, shineDrop: 0.16, shineMin: 0.20 },
      dark: { fill: 0.30, fillDrop: 0.26, fillMin: 0.16, shine: 0.36, shineDrop: 0.16, shineMin: 0.20 }
    },
    sync: function () { window.mzSyncTabPill(false, true); },
    onCommit: function (btn, same) {
      if (same) return;
      window.mzTab(btn.id.replace('mz-tab-', ''), { skipPill: true });
    }
  });

  window.mzBindTabSwipe({
    bar: document.querySelector('#page-music .music-drawer-tabs'),
    pill: $('music-tab-pill'),
    tabSelector: '.music-tab-btn',
    maxStretch: 1.46,
    alpha: {
      light: { fill: 0.88, fillDrop: 0.16, fillMin: 0.78, shine: 0.50, shineDrop: 0.18, shineMin: 0.30 },
      dark: { fill: 0.28, fillDrop: 0.22, fillMin: 0.16, shine: 0.34, shineDrop: 0.20, shineMin: 0.16 }
    },
    sync: function () {
      if (window.syncMusicTabPill) window.syncMusicTabPill(false);
    },
    onCommit: function (btn, same) {
      if (same) return;
      if (window.switchMusicTab) {
        window.switchMusicTab(btn.id.replace('tab-btn-', ''), { skipPill: true });
      }
    }
  });

  /* ---------------- 一起听播放页 ---------------- */
  function syncPlayModeUI() {
    const btn = $('mz-mode-btn');
    if (!btn) return;
    const mode = (window.mzBridge && typeof window.mzBridge.playMode === 'function')
      ? window.mzBridge.playMode()
      : 'order';
    const labels = { repeatOne: '单曲循环', repeatAll: '列表循环', order: '顺序播放', shuffle: '随机播放' };
    btn.setAttribute('data-mode', mode);
    btn.setAttribute('title', (labels[mode] || '顺序播放') + '（点击切换）');
    btn.setAttribute('aria-label', '播放模式：' + (labels[mode] || '顺序播放'));
  }
  window.mzSyncPlayModeUI = syncPlayModeUI;

  window.mzCyclePlayMode = function () {
    if (typeof window.cycleMusicPlayMode === 'function') {
      window.cycleMusicPlayMode();
    } else if (window.mzBridge && typeof window.mzBridge.setPlayMode === 'function') {
      const order = ['repeatOne', 'repeatAll', 'order', 'shuffle'];
      const cur = (window.mzBridge.playMode && window.mzBridge.playMode()) || 'order';
      window.mzBridge.setPlayMode(order[(order.indexOf(cur) + 1) % order.length]);
    }
    syncPlayModeUI();
    queueSig = '';
    renderQueuePanel(true);
  };

  window.mzOpenPlayer = function () {
    const p = $('mz-player');
    if (p) {
      p.classList.add('open');
      p.classList.remove('lyrics-on');
    }
    if (window.closeMusicChat) window.closeMusicChat();
    const cover = $('music-vinyl-disk');
    if (cover) cover.title = '点击进入歌词';
    if (window.refreshMusicUserUI) window.refreshMusicUserUI();
    if (window.refreshMusicCompanionUI) window.refreshMusicCompanionUI();
    bindLyric();
    syncPlayerView();
    syncPlayModeUI();
    if (window.MzLyrics) window.MzLyrics.refresh();
  };
  /* ---------------- 一起听：滚动歌词 ---------------- */
  let lyricBound = false;
  let lyricKey = '';
  let lyricIndex = -1;
  let lyricScrollAnim = 0;

let lyricHoldUntil = 0;
let lyricForceCenter = false;
let lyricTouchMoved = false;
let lyricTouchStartY = 0;
let lyricDragging = false;
let lyricStartTop = 0;

  /* 全屏歌词用 SVG 文字：保留系统原生字形和字重，又不会出现可选文本的下划线/光标 */
function paintLyricSvg(row) {
  const svg = row.querySelector('.mz-lyric-svg');
  if (!svg) return;
  const text = svg.querySelector('text');
  if (!text) return;
  const w = Math.max(1, Math.round(svg.clientWidth || row.clientWidth));
  const cs = getComputedStyle(row);
  const baseSize = parseFloat(cs.fontSize) || 16.5;
  text.style.fontFamily = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  text.style.fontWeight = cs.fontWeight;
  text.style.fontSize = baseSize + 'px';
  text.style.letterSpacing = cs.letterSpacing || '0px';
  const measured = text.getComputedTextLength ? text.getComputedTextLength() : 0;
  // 长句宁可缩字号，也不把字形横向挤扁
  if (measured > w && measured > 0) {
    text.style.fontSize = Math.max(12, Math.floor(baseSize * (w / measured) * 10) / 10) + 'px';
  }
}

function paintLyricRows(rows) {
  for (let i = 0; i < rows.length; i++) paintLyricSvg(rows[i]);
}

function stopLyricScroll() {
  if (lyricScrollAnim) {
    cancelAnimationFrame(lyricScrollAnim);
    lyricScrollAnim = 0;
  }
}

/* 固定行高 + 自己缓动：换行时整块匀速上移，不让原生 smooth 被下一句打断 */
function animateLyricScroll(scroll, target) {
  stopLyricScroll();
  const start = scroll.scrollTop;
  const delta = target - start;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || Math.abs(delta) < 1) {
    scroll.scrollTop = target;
    return;
  }
  const t0 = performance.now();
  const dur = 430;
  function step(now) {
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    scroll.scrollTop = start + delta * e;
    if (p < 1) lyricScrollAnim = requestAnimationFrame(step);
    else lyricScrollAnim = 0;
  }
  lyricScrollAnim = requestAnimationFrame(step);
}

function renderLyric(pair) {
    const player = $('mz-player');
    const useSvg = !!(player && player.classList.contains('lyrics-on'));
    const box = $('music-lyric-box');
    const scroll = $('music-lyric-scroll');
    if (!box || !scroll) return;
    const info = (window.MzLyrics && typeof window.MzLyrics.info === 'function')
      ? window.MzLyrics.info()
      : null;
    const lines = (info && info.lines) || [];
    // 取不到歌词（纯音乐 / 还没返回 / 没有网易云 id）就整块淡出，不要弹"暂无歌词"去打扰
    if (!lines.length) {
      box.classList.remove('show');
      box.classList.add('is-empty');
      scroll.innerHTML = '';
      lyricKey = '';
      lyricIndex = -1;
      stopLyricScroll();
      return;
    }

    const key = (useSvg ? 'svg|' : 'txt|') + lines.join('\u0001');
    if (key !== lyricKey) {
      lyricKey = key;
      stopLyricScroll();
      scroll.innerHTML = '';
      lines.forEach(function (text, i) {
        const row = document.createElement('div');
        row.className = 'mz-lyric-line';
        row.setAttribute('data-i', String(i));
        row.setAttribute('aria-label', text);
        if (useSvg) {
          // 全屏歌词用 SVG 文本，保留原生字形，不向系统暴露可选文本
          row.setAttribute('data-text', text);
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('class', 'mz-lyric-svg');
          svg.setAttribute('aria-hidden', 'true');
          const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          t.setAttribute('x', '50%');
          t.setAttribute('y', '50%');
          t.setAttribute('text-anchor', 'middle');
          t.setAttribute('dominant-baseline', 'middle');
          t.textContent = text;
          svg.appendChild(t);
          row.appendChild(svg);
        } else {
          row.textContent = text;
        }
        scroll.appendChild(row);
      });
      lyricIndex = -1;
    }

    box.classList.remove('is-empty');
    box.classList.add('show');
    let idx = info && typeof info.index === 'number' ? info.index : 0;
    if (idx < 0) idx = 0;
    const rows = scroll.children;
    if (!rows.length) return;
    if (idx >= rows.length) idx = rows.length - 1;

    const old = scroll.querySelector('.mz-lyric-line.cur');
    if (old) old.classList.remove('cur');
    for (let i = 0; i < rows.length; i++) {
      rows[i].classList.remove('near-next', 'near-prev');
    }
    const row = rows[idx];
    row.classList.add('cur');
    if (rows[idx + 1]) rows[idx + 1].classList.add('near-next');
    else if (rows[idx - 1]) rows[idx - 1].classList.add('near-prev');
    paintLyricRows(rows);

    // 用户正在手动滑歌词时先别抢滚动位置，松手几秒后再回到当前句
    if (!lyricForceCenter && Date.now() < lyricHoldUntil) {
      return;
    }
    lyricForceCenter = false;

    // 当前句固定在视口偏上 44%；换行时整块歌词匀速上移。
    const anchor = useSvg ? 0.44 : 0.5;
    const viewportH = box.clientHeight || scroll.clientHeight;
    const target = row.offsetTop - Math.max(0, viewportH * anchor - row.offsetHeight / 2);
    if (lyricIndex === -1 || Math.abs(idx - lyricIndex) > 3) {
      stopLyricScroll();
      scroll.scrollTop = target;
    } else if (idx !== lyricIndex) {
      animateLyricScroll(scroll, target);
    }
    lyricIndex = idx;
  }

  /* 点封面进入全屏歌词，点左上角小封面回播放页 */
  window.mzToggleLyricsMode = function () {
    const p = $('mz-player');
    if (!p || !p.classList.contains('open')) return false;
    const on = !p.classList.contains('lyrics-on');
    p.classList.toggle('lyrics-on', on);
    const cover = $('music-vinyl-disk');
    if (cover) cover.title = on ? '点击返回播放页' : '点击进入歌词';
    const editBtn = $('mz-cover-edit');
    if (editBtn) editBtn.style.display = on ? 'none' : 'flex';
    const dockLyricBtn = $('mz-dock-lyrics-btn');
    if (dockLyricBtn) dockLyricBtn.textContent = on ? '播放页' : '歌词';
    window.mzCloseQueue();

    const relayout = function () {
      lyricIndex = -1;
      stopLyricScroll();
      if (window.MzLyrics && typeof window.MzLyrics.pair === 'function') {
        renderLyric(window.MzLyrics.pair());
      }
    };
    relayout();
    if (window.requestAnimationFrame) requestAnimationFrame(relayout);
    setTimeout(relayout, 340);
    return on;
  };

  function bindLyric() {
    if (!lyricBound) {
      if (typeof window.MzLyrics === 'undefined') return;
      lyricBound = true;
      window.MzLyrics.onUpdate(function (st, pair) { renderLyric(pair); });
      renderLyric(window.MzLyrics.pair());
    }
    const scroll = $('music-lyric-scroll');
    if (scroll && !scroll.__mzTapBound) {
      scroll.__mzTapBound = true;
      // 点歌词从这一句开始播；手指滑动歌词时暂时不要自动回中
      scroll.addEventListener('click', function (e) {
        const p = $('mz-player');
        if (!p || !p.classList.contains('lyrics-on')) return;
        const row = e.target && e.target.closest ? e.target.closest('.mz-lyric-line') : null;
        if (!row) return;
        if (lyricTouchMoved) { lyricTouchMoved = false; return; }
        const i = parseInt(row.getAttribute('data-i'), 10);
        if (isNaN(i)) return;
        lyricForceCenter = true;
        lyricHoldUntil = 0;
        if (window.MzLyrics && typeof window.MzLyrics.seekTo === 'function') {
          window.MzLyrics.seekTo(i);
        }
      });
      // 手动拖动歌词：iOS 上嵌套滚动经常被外层手势吃掉，这里直接算位移改 scrollTop
      scroll.addEventListener('touchstart', function (e) {
        stopLyricScroll();
        lyricTouchMoved = false;
        lyricDragging = false;
        lyricTouchStartY = e.touches && e.touches[0] ? e.touches[0].clientY : 0;
        lyricStartTop = scroll.scrollTop;
        lyricHoldUntil = Date.now() + 3500;
      }, { passive: true });
      scroll.addEventListener('touchmove', function (e) {
        const y = e.touches && e.touches[0] ? e.touches[0].clientY : 0;
        const dy = y - lyricTouchStartY;
        if (!lyricDragging && Math.abs(dy) > 8) {
          lyricDragging = true;
          lyricTouchMoved = true;
        }
        if (!lyricDragging) return;
        scroll.scrollTop = lyricStartTop - dy;
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
      }, { passive: false });
      scroll.addEventListener('touchend', function (e) {
        if (!lyricDragging) return;
        lyricHoldUntil = Date.now() + 3500;
        e.stopPropagation();
      }, { passive: true });
      scroll.addEventListener('wheel', function () {
        stopLyricScroll();
        lyricHoldUntil = Date.now() + 2500;
      }, { passive: true });
      // 屏幕旋转/视口变化后按新宽度重绘，避免画布被 CSS 拉伸
      window.addEventListener('resize', function () {
        const rows = scroll.children;
        if (rows && rows.length) paintLyricRows(rows);
      });
    }
  }

  window.mzClosePlayer = function () {
    stopLyricScroll();
    if (window.closeMusicChat) window.closeMusicChat();
    const p = $('mz-player');
    if (p) {
      p.classList.remove('open');
      p.classList.remove('lyrics-on');
    }
    const cover = $('music-vinyl-disk');
    if (cover) cover.title = '点击进入歌词';
    const dockLyricBtn = $('mz-dock-lyrics-btn');
    if (dockLyricBtn) dockLyricBtn.textContent = '歌词';
    window.mzCloseQueue();
  };

  /* ---------------- 一起听：当前播放列表 ---------------- */
  let queueOpen = false;
  let queueSig = '';

  function queueSongs() {
    try {
      const q = (window.mzBridge && typeof window.mzBridge.queue === 'function')
        ? window.mzBridge.queue()
        : [];
      return (Array.isArray(q) && q.length) ? q : songs();
    } catch (e) { return songs(); }
  }

  function queueSourceLabel(q) {
    const ids = q.map(function (s) { return String(s.id); });
    const fav = ((window.mzBridge && window.mzBridge.favoriteIds()) || []).map(String);
    const all = songs().map(function (s) { return String(s.id); });
    if (fav.length && ids.length === fav.length && ids.every(function (id) { return fav.indexOf(id) >= 0; })) {
      return '来源 我喜欢的歌';
    }
    if (all.length && ids.length === all.length && ids.every(function (id) { return all.indexOf(id) >= 0; })) {
      return '来源 全部歌曲';
    }
    return '来源 当前播放队列';
  }

  function renderQueuePanel(force) {
    const box = $('mz-queue');
    const list = $('mz-queue-list');
    if (!box || !list) return;
    const s = current();
    const q = queueSongs();
    const mode = (window.mzBridge && window.mzBridge.playMode) ? window.mzBridge.playMode() : 'order';
    const sig = (s ? String(s.id) : '-') + '|' + q.map(function (x) { return String(x.id); }).join(',') + '|' + mode;
    if (!force && sig === queueSig) return;
    queueSig = sig;

    const coverEl = $('mz-queue-cover');
    const noteEl = $('mz-queue-note');
    const c = s ? safeCover(s) : '';
    if (coverEl) {
      coverEl.src = c || '';
      coverEl.style.display = c ? 'block' : 'none';
    }
    if (noteEl) noteEl.style.display = c ? 'none' : 'block';

    const titleEl = $('mz-queue-title');
    const artistEl = $('mz-queue-artist');
    if (titleEl) titleEl.textContent = s ? (s.title || '未命名') : '还没在听';
    if (artistEl) artistEl.textContent = s ? (s.artist || '未知歌手') : '点一首歌开始';

    const fromEl = $('mz-queue-from');
    if (fromEl) fromEl.textContent = queueSourceLabel(q);

    document.querySelectorAll('#mz-queue-modes .mz-qmode').forEach(function (btn) {
      const m = btn.getAttribute('data-mode');
      btn.classList.toggle('on', m === mode || (m === 'repeatAll' && mode === 'repeatOne'));
    });

    list.innerHTML = '';
    if (!q.length) {
      const empty = document.createElement('div');
      empty.className = 'mz-queue-empty';
      empty.textContent = '还没有播放队列，先从曲库点一首歌';
      list.appendChild(empty);
      return;
    }

    const curId = s ? String(s.id) : '';
    q.forEach(function (song) {
      const id = String(song.id);
      const isCurrent = curId && id === curId;
      const row = document.createElement('div');
      row.className = 'mz-queue-row' + (isCurrent ? ' is-current' : '');
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '0');

      const art = document.createElement('div');
      art.className = 'mz-queue-item-art';
      const artCover = safeCover(song);
      if (artCover) art.style.backgroundImage = 'url("' + artCover + '")';
      else art.textContent = '♪';

      const info = document.createElement('div');
      info.className = 'mz-queue-item-info';
      const name = document.createElement('b');
      name.textContent = song.title || '未命名';
      const meta = document.createElement('span');
      meta.textContent = song.artist || '';
      info.appendChild(name);
      info.appendChild(meta);

      row.appendChild(art);
      row.appendChild(info);

      if (isCurrent) {
        const now = document.createElement('span');
        now.className = 'mz-queue-now';
        now.textContent = '♪';
        now.title = '正在播放';
        row.appendChild(now);
      } else {
        const del = document.createElement('button');
        del.className = 'mz-queue-x';
        del.type = 'button';
        del.title = '从播放列表移除';
        del.textContent = '✕';
        del.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (window.mzBridge && window.mzBridge.removeFromQueue) {
            window.mzBridge.removeFromQueue(song.id);
            queueSig = '';
            renderQueuePanel(true);
          }
        });
        row.appendChild(del);
        row.addEventListener('click', function () {
          playSongObj(song, q.slice());
        });
        row.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            playSongObj(song, q.slice());
          }
        });
      }
      list.appendChild(row);
    });
  }

  window.mzOpenQueue = function () {
    const p = $('mz-player');
    if (!p || !p.classList.contains('open')) return;
    queueOpen = true;
    const box = $('mz-queue');
    if (box) box.classList.add('open');
    queueSig = '';
    renderQueuePanel(true);
  };

  window.mzCloseQueue = function (ev) {
    const box = $('mz-queue');
    if (!box) return;
    if (ev && ev.target !== box) return;
    queueOpen = false;
    box.classList.remove('open');
  };

  window.mzSetQueueMode = function (mode) {
    if (window.mzBridge && window.mzBridge.setPlayMode) window.mzBridge.setPlayMode(mode);
    queueSig = '';
    renderQueuePanel(true);
  };

  /* ---------------- 一起听：背景跟随封面取色 ---------------- */
  let lastMoodCover = '';

  function applyCoverMood(url) {
    const player = $('mz-player');
    if (!player || !url) return;
    if (url === lastMoodCover) return;
    lastMoodCover = url;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 28;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 28, 28);
        const px = ctx.getImageData(0, 0, 28, 28).data;
        let r = 0, g = 0, b = 0, weight = 0;
        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3] < 120) continue;
          const rr = px[i], gg = px[i + 1], bb = px[i + 2];
          const hi = Math.max(rr, gg, bb), lo = Math.min(rr, gg, bb);
          const li = (hi + lo) / 510;
          const sat = hi ? (hi - lo) / hi : 0;
          if (li < 0.08 || li > 0.95) continue;
          const wt = 1 + sat * 3.2;
          r += rr * wt; g += gg * wt; b += bb * wt; weight += wt;
        }
        if (!weight) return;
        r /= weight * 255; g /= weight * 255; b /= weight * 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
          else if (max === g) h = (b - r) / d + 2;
          else h = (r - g) / d + 4;
          h /= 6;
        }
        const hue = Math.round(h * 360);
        const sat = Math.max(22, Math.min(56, Math.round(s * 100 * 1.25)));
        player.style.setProperty('--mz-cover-h', String(hue));
        player.style.setProperty('--mz-cover-s', sat + '%');
        player.classList.add('has-cover-mood');
      } catch (e) {
        // 封面跨域受限时保留默认底色，不影响播放
      }
    };
    img.src = url;
  }
  window.mzApplyCoverMood = applyCoverMood;

  function syncPlayerView() {
    const s = current();
    const miniCover = $('mz-mini-cover');
    const miniTitle = $('mz-mini-title');
    const miniArtist = $('mz-mini-artist');
    const miniPlay = $('mz-mini-play');
    const bg = $('mz-player-bg');
    const headTitle = $('mz-player-head-title');
    const playBtn = $('music-play-btn');

    if (s) {
      const cover = safeCover(s);
      if (miniTitle) miniTitle.textContent = s.title || '未命名';
      if (miniArtist) miniArtist.textContent = s.artist || '';
      if (miniCover && cover && miniCover.getAttribute('data-src') !== cover) {
        miniCover.src = cover;
        miniCover.style.opacity = '1';
        miniCover.setAttribute('data-src', cover);
      }
      if (bg && cover && cover !== lastCover) {
        bg.style.backgroundImage = 'url("' + cover + '")';
        applyCoverMood(cover);
        lastCover = cover;
      }
      if (headTitle) headTitle.textContent = '一起听';
      if (s.title && s.title !== lastTitle) lastTitle = s.title;

      const diskImg = $('music-disk-cover');
      if (diskImg) {
        const cc = customCover(s.id);
        const nowSrc = diskImg.getAttribute('src') || '';
        if (cc && nowSrc !== cc) diskImg.src = cc;
        else if (!cc && nowSrc.indexOf('data:') === 0) {
          const o = origCover(s);
          if (o) diskImg.src = o;
        }
      }
    } else {
      if (miniTitle) miniTitle.textContent = '还没在听';
      if (miniArtist) miniArtist.textContent = '点一首歌开始';
      if (miniCover) { miniCover.removeAttribute('src'); miniCover.removeAttribute('data-src'); miniCover.style.opacity = '0'; }
      if (bg) bg.style.backgroundImage = '';
    }
    if (miniPlay) miniPlay.setAttribute('data-playing', isPlaying() ? 'true' : 'false');
    const editBtn = $('mz-cover-edit');
    const lyricsOn = $('mz-player') && $('mz-player').classList.contains('lyrics-on');
    if (editBtn) editBtn.style.display = (s && !lyricsOn) ? 'flex' : 'none';
    syncPlayModeUI();
    updateWallButtons();
  }

  window.mzMiniToggle = function () {
    const s = current();
    if (!s) { window.mzTab('home'); return; }
    window.togglePlayMusic && window.togglePlayMusic();
    setTimeout(syncPlayerView, 120);
  };

  window.mzPlayRandom = function () {
    const list = songs();
    if (!list.length) { window.mzTab('search'); return; }
    const pick = list[Math.floor(Math.random() * list.length)];
    playSongObj(pick);
  };

  function playSongObj(song, queue) {
    if (!song) return;
    window.mzOpenPlayer();
    try {
      const q = (Array.isArray(queue) && queue.length) ? queue : songs();
      window.mzBridge.play(song, q.length ? q : null);
    } catch (e) { console.warn('mz play failed', e); }
    setTimeout(syncPlayerView, 300);
  }

  /* ---------------- 列表渲染 ---------------- */
  function makeRow(song, onClick, reason, opts) {
    const row = document.createElement('button');
    row.className = 'mz-row';
    row.type = 'button';

    const cover = document.createElement('div');
    cover.className = 'mz-row-cover';
    const c = safeCover(song);
    if (c) cover.style.backgroundImage = 'url("' + c + '")';

    const txt = document.createElement('div');
    txt.className = 'mz-row-txt';

    const name = document.createElement('div');
    name.className = 'mz-row-name';
    const nameSpan = document.createElement('span');
    nameSpan.textContent = song.title || '未命名';
    nameSpan.style.overflow = 'hidden';
    nameSpan.style.textOverflow = 'ellipsis';
    name.appendChild(nameSpan);
    if (isVip(song) && !(opts && opts.hideVip)) {
      const vip = document.createElement('span');
      vip.className = 'mz-row-vip';
      vip.textContent = '会员';
      name.appendChild(vip);
    }

    const artist = document.createElement('div');
    artist.className = 'mz-row-artist';
    artist.textContent = song.artist || '';

    txt.appendChild(name);
    txt.appendChild(artist);
    if (reason) {
      const why = document.createElement('div');
      why.className = 'mz-row-reason';
      why.textContent = reason;
      txt.appendChild(why);
    }

    const play = document.createElement('span');
    play.className = 'mz-row-play';
    play.textContent = '▶';

    row.appendChild(cover);
    row.appendChild(txt);
    row.appendChild(play);

    row.addEventListener('click', function () { onClick(song); });
    return row;
  }

  function makeTile(song, onClick) {
    const tile = document.createElement('button');
    tile.className = 'mz-tile';
    tile.type = 'button';

    const cover = document.createElement('div');
    cover.className = 'mz-tile-cover';
    const c = safeCover(song);
    if (c) cover.style.backgroundImage = 'url("' + c + '")';
    if (isVip(song)) {
      const b = document.createElement('span');
      b.className = 'mz-tile-badge';
      b.textContent = '会员';
      cover.appendChild(b);
    }

    const name = document.createElement('div');
    name.className = 'mz-tile-name';
    name.textContent = song.title || '未命名';

    const artist = document.createElement('div');
    artist.className = 'mz-tile-artist';
    artist.textContent = song.artist || '';

    tile.appendChild(cover);
    tile.appendChild(name);
    tile.appendChild(artist);
    tile.addEventListener('click', function () { onClick(song); });
    return tile;
  }

  function fillEmpty(el, text) {
    if (!el) return;
    el.innerHTML = '';
    const p = document.createElement('div');
    p.className = 'mz-empty';
    p.textContent = text;
    el.appendChild(p);
  }

  function neteaseCookie() {
    try {
      return (typeof window.__mzNeteaseCookie === 'function' && window.__mzNeteaseCookie()) || '';
    } catch (e) { return ''; }
  }

  function readRecCache() {
    try {
      const d = JSON.parse(localStorage.getItem(REC_KEY) || 'null');
      if (d && Array.isArray(d.songs) && (d.songs.length || (Array.isArray(d.playlists) && d.playlists.length))) {
        recData = d;
        return true;
      }
    } catch (e) {}
    return false;
  }

  function saveRecCache(d) {
    try { localStorage.setItem(REC_KEY, JSON.stringify(d)); } catch (e) {}
  }

  function recAge() {
    return recData && recData.at ? (Date.now() - Number(recData.at)) : Infinity;
  }

  function maybeLoadRec(force) {
    if (recLoading) return;
    if (!force && recData && recAge() < REC_TTL) return;
    if (!force && Date.now() < recNextTry) return;
    fetchRec();
  }

  async function fetchRec(force) {
    if (recLoading) return;
    recLoading = true;
    if (force) recNextTry = 0;
    renderHome(true);
    try {
      const nc = neteaseCookie();
      const resp = await fetch('/api/music/recommend', {
        cache: 'no-store',
        headers: nc ? { 'x-netease-cookie': nc } : {}
      });
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok || !d || (!Array.isArray(d.songs) && !Array.isArray(d.playlists))) {
        throw new Error((d && d.error) || '推荐接口没有返回内容');
      }
      recData = {
        songs: Array.isArray(d.songs) ? d.songs : [],
        playlists: Array.isArray(d.playlists) ? d.playlists : [],
        at: Number(d.updatedAt) || Date.now()
      };
      recErr = d.partial ? '有一部分推荐没接上，先听这些' : '';
      recNextTry = 0;
      saveRecCache(recData);
    } catch (e) {
      recErr = '推荐暂时没接上';
      if (!recData) recData = null;
      recNextTry = Date.now() + 5 * 60 * 1000;
    } finally {
      recLoading = false;
      homeSig = '';
      renderHome(true);
    }
  }

  window.mzRefreshRec = function () {
    if (recLoading) return;
    recNextTry = 0;
    fetchRec(true);
  };

  function formatPlayCount(n) {
    n = Number(n) || 0;
    if (n >= 100000000) return (n / 100000000).toFixed(1) + ' 亿';
    if (n >= 10000) return (n / 10000).toFixed(1) + ' 万';
    return n ? String(n) : '';
  }

  function baseArtist(a) {
    return String(a || '').split(' · ')[0].split('/')[0].trim();
  }

  function recReason(song) {
    const a = baseArtist(song && song.artist);
    if (!a) return '';
    const hit = songs().some(function (s) { return baseArtist(s.artist) === a; });
    return hit ? '因为你常听 ' + a : '';
  }

  function makeFeature(o) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'mz-feature';
    if (!o.cover) card.classList.add('mz-feature-empty');

    const cover = document.createElement('div');
    cover.className = 'mz-feature-cover';
    if (o.cover) cover.style.backgroundImage = 'url("' + String(o.cover).replace(/"/g, '%22') + '")';
    card.appendChild(cover);

    if (o.badge) {
      const badge = document.createElement('span');
      badge.className = 'mz-feature-badge' + (o.gold ? ' gold' : '');
      badge.textContent = o.badge;
      card.appendChild(badge);
    }

    const txt = document.createElement('div');
    txt.className = 'mz-feature-txt';
    const title = document.createElement('div');
    title.className = 'mz-feature-title';
    title.textContent = o.title || '';
    const sub = document.createElement('div');
    sub.className = 'mz-feature-sub';
    sub.textContent = o.sub || '';
    txt.appendChild(title);
    txt.appendChild(sub);
    card.appendChild(txt);

    const play = document.createElement('span');
    play.className = 'mz-feature-play';
    play.textContent = '▶';
    card.appendChild(play);

    card.addEventListener('click', function () { if (o.onClick) o.onClick(); });
    return card;
  }

  function makePlaylistCard(pl, onClick) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'mz-playlist-card';
    card.title = pl.name || '';

    const cover = document.createElement('div');
    cover.className = 'mz-playlist-cover';
    if (pl.cover) cover.style.backgroundImage = 'url("' + String(pl.cover).replace(/"/g, '%22') + '")';

    const name = document.createElement('div');
    name.className = 'mz-playlist-name';
    name.textContent = pl.name || '未命名歌单';

    const meta = document.createElement('div');
    meta.className = 'mz-playlist-meta';
    const count = Number(pl.trackCount) || 0;
    const plays = formatPlayCount(pl.playCount);
    meta.textContent = (count ? count + ' 首' : '歌单') + (plays ? ' · ' + plays + ' 播放' : '');

    card.appendChild(cover);
    card.appendChild(name);
    card.appendChild(meta);
    card.addEventListener('click', function () { onClick(pl); });
    return card;
  }

  function renderHero(list) {
    const box = $('mz-home-hero');
    if (!box) return;
    box.innerHTML = '';

    if (!recData || !recData.songs.length) {
      if (recLoading) {
        for (let i = 0; i < 3; i++) {
          const sk = document.createElement('div');
          sk.className = 'mz-feature mz-feature-skeleton';
          box.appendChild(sk);
        }
      } else {
        box.appendChild(makeFeature({
          badge: '重试',
          title: '推荐没接上',
          sub: '点这里重新加载',
          onClick: function () { window.mzRefreshRec(); }
        }));
        const fallback = list[0];
        if (fallback) {
          box.appendChild(makeFeature({
            badge: '我的',
            cover: safeCover(fallback),
            title: fallback.title || '先听这首',
            sub: '从你已经听过的歌里挑一首',
            onClick: function () { playSongObj(fallback); }
          }));
        }
      }
      return;
    }

    const first = recData.songs[0];
    box.appendChild(makeFeature({
      badge: '每日',
      gold: true,
      cover: safeCover(first),
      title: '每日推荐',
      sub: '今天为你挑的',
      onClick: function () { window.mzOpenHomeDaily(); }
    }));

    const pls = recData.playlists || [];
    if (pls[0]) {
      box.appendChild(makeFeature({
        badge: '歌单',
        cover: pls[0].cover,
        title: '热门歌单',
        sub: '点开听一整张',
        onClick: function () { window.mzOpenRecPlaylist(pls[0].id, pls[0].name); }
      }));
    }

    const roam = recData.songs[Math.min(4, recData.songs.length - 1)] || first;
    box.appendChild(makeFeature({
      badge: '漫游',
      cover: safeCover(roam),
      title: '随机漫游',
      sub: '换一首没听过的',
      onClick: function () { window.mzPlayRoam(); }
    }));
  }

  function renderRecommend() {
    const note = $('mz-home-rec-note');
    const listEl = $('mz-home-recommend');
    if (!listEl) return;
    listEl.innerHTML = '';

    const recSongs = (recData && recData.songs) || [];
    if (note) {
      if (recSongs.length) {
        note.textContent = recSongs.length + ' 首 · 来自网易云今日推荐，每天换一批';
        note.onclick = null;
      } else if (recLoading) {
        note.textContent = '正在为你挑歌…';
        note.onclick = null;
      } else {
        note.textContent = '推荐暂时没接上 · 点这里重试';
        note.onclick = function () { window.mzRefreshRec(); };
      }
    }

    if (!recSongs.length) {
      fillEmpty(listEl, recLoading ? '正在加载今天的推荐…' : '去搜一首，先听你喜欢的');
      return;
    }

    recSongs.slice(0, 10).forEach(function (s) {
      listEl.appendChild(makeRow(s, function (song) {
        playSongObj(song, recSongs);
      }, recReason(s), { hideVip: true }));
    });
  }

  function renderPlaylists() {
    const wrap = $('mz-home-playlists');
    const title = $('mz-home-playlist-title');
    if (!wrap || !title) return;
    wrap.innerHTML = '';

    let pls = (recData && recData.playlists) || [];
    if (!pls.length) {
      title.style.display = 'none';
      wrap.style.display = 'none';
      return;
    }
    pls = pls.length > 1 ? pls.slice(1, 7) : pls.slice(0, 4);
    if (!pls.length) {
      title.style.display = 'none';
      wrap.style.display = 'none';
      return;
    }
    title.style.display = '';
    wrap.style.display = '';
    pls.forEach(function (pl) {
      wrap.appendChild(makePlaylistCard(pl, function (p) {
        window.mzOpenRecPlaylist(p.id, p.name);
      }));
    });
  }

  function renderRecent(list) {
    const recent = $('mz-home-recent');
    const title = $('mz-home-recent-title');
    if (!recent || !title) return;
    recent.innerHTML = '';
    if (!list.length) {
      title.style.display = 'none';
      recent.style.display = 'none';
      return;
    }
    title.style.display = '';
    recent.style.display = '';
    list.slice(0, 8).forEach(function (s) {
      recent.appendChild(makeTile(s, playSongObj));
    });
  }

  function renderHome(force) {
    const list = songs();
    if (!recData) readRecCache();
    maybeLoadRec(false);

    const sig = [
      recData ? (recData.at || 'cached') : 'none',
      recLoading ? 'loading' : 'idle',
      recErr ? 'err' : 'ok',
      list.length,
      list.slice(0, 4).map(function (s) { return s.id; }).join(',')
    ].join('|');
    if (!force && homeSig === sig) return;
    homeSig = sig;

    renderHero(list);
    renderRecommend();
    renderPlaylists();
    renderRecent(list);
  }

  window.mzOpenHomeDaily = function () {
    const recSongs = (recData && recData.songs) || [];
    if (!recSongs.length) {
      window.mzRefreshRec();
      return;
    }
    openRecSheet('DAILY', '每日推荐', recSongs.length + ' 首 · 今天为你挑的', recSongs);
  };

  window.mzPlayHomeRec = function () {
    const recSongs = (recData && recData.songs) || [];
    if (!recSongs.length) {
      window.mzRefreshRec();
      return;
    }
    playSongObj(recSongs[0], recSongs);
  };

  window.mzPlayRoam = function () {
    const recSongs = (recData && recData.songs) || [];
    if (!recSongs.length) {
      window.mzRefreshRec();
      return;
    }
    const cur = current();
    let pick = recSongs[Math.floor(Math.random() * recSongs.length)];
    if (cur && recSongs.length > 1 && pick.id === cur.id) {
      pick = recSongs[(recSongs.indexOf(pick) + 1) % recSongs.length];
    }
    playSongObj(pick, recSongs);
  };

  function openRecSheet(kicker, title, sub, tracks) {
    recSheetQueue = (tracks || []).slice();
    const k = $('mz-rec-kicker');
    const t = $('mz-rec-title');
    const s = $('mz-rec-sub');
    const list = $('mz-rec-list');
    const sheet = $('mz-rec-sheet');
    if (k) k.textContent = kicker || '推荐';
    if (t) t.textContent = title || '推荐';
    if (s) s.textContent = sub || '';
    if (list) {
      list.innerHTML = '';
      if (!recSheetQueue.length) {
        fillEmpty(list, '这个列表还是空的');
      } else {
        recSheetQueue.forEach(function (song) {
          list.appendChild(makeRow(song, function (one) {
            playSongObj(one, recSheetQueue);
            window.mzCloseRecSheet();
          }, '', { hideVip: true }));
        });
      }
    }
    if (sheet) sheet.classList.add('open');
  }

  window.mzCloseRecSheet = function (ev) {
    const sheet = $('mz-rec-sheet');
    if (!sheet) return;
    if (ev && ev.target !== sheet) return;
    sheet.classList.remove('open');
  };

  window.mzPlayRecSheetAll = function () {
    if (!recSheetQueue.length) return;
    playSongObj(recSheetQueue[0], recSheetQueue);
    window.mzCloseRecSheet();
  };

  window.mzOpenRecPlaylist = function (id, name) {
    openRecSheet('歌单', name || '推荐歌单', '正在读取这个歌单…', []);
    const list = $('mz-rec-list');
    if (list) fillEmpty(list, '正在读取这个歌单…');
    const nc = neteaseCookie();
    fetch('/api/music/playlist?id=' + encodeURIComponent(String(id)), {
      cache: 'no-store',
      headers: nc ? { 'x-netease-cookie': nc } : {}
    }).then(function (resp) {
      return resp.json().catch(function () { return {}; }).then(function (d) {
        if (!resp.ok || !d || !Array.isArray(d.tracks)) throw new Error((d && d.message) || '歌单没有返回内容');
        return d;
      });
    }).then(function (d) {
      const tracks = d.tracks || [];
      if (!tracks.length) throw new Error('这个歌单暂时没有可播放的歌');
      openRecSheet('歌单', d.name || name || '推荐歌单', tracks.length + ' 首 · 点一首开始', tracks);
    }).catch(function () {
      if (list) fillEmpty(list, '这个歌单没接上，换一个试试');
      const sub = $('mz-rec-sub');
      if (sub) sub.textContent = '读取失败';
    });
  };

  function renderSearchResults() {
    const el = $('mz-search-results');
    if (!el) return;
    const list = songs().filter(function (s) { return s.source === 'netease'; });
    el.innerHTML = '';
    if (!list.length) {
      fillEmpty(el, '还没有搜索结果，输入歌名点搜索');
      return;
    }
    list.slice(0, 10).forEach(function (s) {
      el.appendChild(makeRow(s, playSongObj));
    });
  }

  /* ---------------- 我的 / 角色的 ---------------- */
  let shelfOwner = 'user';

  const WALL_KEY = { user: 'mz_shelf_user', bot: 'mz_shelf_bot' };

  function wallIds(owner) {
    try {
      const raw = localStorage.getItem(WALL_KEY[owner]);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch (e) { return []; }
  }
  function saveWall(owner, ids) {
    try { localStorage.setItem(WALL_KEY[owner], JSON.stringify(ids.slice(0, 90))); } catch (e) {}
  }

  function wallText(owner, on) {
    if (owner === 'user') return on ? '已在我的唱片墙 · 点此取下' : '摆到我的唱片墙';
    return on ? '已在角色唱片墙 · 点此取下' : '摆到角色的唱片墙';
  }

  function updateWallButtons() {
    const s = current();
    ['user', 'bot'].forEach(function (owner) {
      const b = $('mz-wall-' + owner);
      if (!b) return;
      const on = !!(s && wallIds(owner).indexOf(String(s.id)) >= 0);
      const txt = wallText(owner, on);
      if (b.textContent !== txt) b.textContent = txt;
      b.classList.toggle('on', on);
    });
  }

  window.mzShelfToggle = function (owner) {
    const s = current();
    if (!s) { window.mzTab('search'); return; }
    const ids = wallIds(owner);
    const key = String(s.id);
    const i = ids.indexOf(key);
    if (i >= 0) ids.splice(i, 1);
    else ids.unshift(key);
    saveWall(owner, ids);
    shelfOwner = owner;
    renderMine();
    updateWallButtons();
  };

  function renderWall(owner) {
    const wrap = $(owner === 'user' ? 'mz-shelf-user' : 'mz-shelf-bot');
    if (!wrap) return;
    wrap.innerHTML = '';
    const list = songs();
    const picked = wallIds(owner)
      .map(function (id) { return list.find(function (s) { return String(s.id) === id; }); })
      .filter(Boolean);

    if (!picked.length) {
      fillEmpty(wrap, owner === 'user'
        ? '还没有唱片。播放页右上角 ⋯ → “摆到我的唱片墙”'
        : '角色的唱片墙空着。播放页 ⋯ → “摆到角色的唱片墙”');
      return;
    }
    for (let i = 0; i < picked.length; i += 3) {
      const row = document.createElement('div');
      row.className = 'mz-shelf';
      picked.slice(i, i + 3).forEach(function (s) {
        const d = document.createElement('div');
        d.className = 'mz-disc';
        const c = safeCover(s);
        if (c) d.style.backgroundImage = 'url("' + c + '")';
        row.appendChild(d);
      });
      wrap.appendChild(row);
    }
  }

  window.mzSwitchShelf = function (owner) {
    shelfOwner = owner === 'bot' ? 'bot' : 'user';
    const u = $('mz-shelf-user');
    const b = $('mz-shelf-bot');
    const bu = $('mz-seg-user');
    const bb = $('mz-seg-bot');
    if (u) u.style.display = shelfOwner === 'user' ? 'flex' : 'none';
    if (b) b.style.display = shelfOwner === 'bot' ? 'flex' : 'none';
    if (bu) bu.classList.toggle('active', shelfOwner === 'user');
    if (bb) bb.classList.toggle('active', shelfOwner === 'bot');
  };

  /* ---------------- 资料库：行内“摆到唱片墙” ---------------- */
  let pickSongId = null;

  function rowSongId(row) {
    const oc = row.getAttribute('onclick') || '';
    const m = oc.match(/playSongById\('([^']+)'\)/);
    return m ? m[1] : null;
  }

  function songById(id) {
    return songs().find(function (s) { return String(s.id) === String(id); }) || null;
  }

  function onAnyWall(id) {
    return wallIds('user').indexOf(String(id)) >= 0 || wallIds('bot').indexOf(String(id)) >= 0;
  }

  function injectRowWallButtons() {
    const list = $('music-playlist-list');
    if (!list) return;
    const rows = list.querySelectorAll('.playlist-song-item');
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const id = rowSongId(row);
      if (!id) continue;
      const acts = row.querySelector('.playlist-song-actions');
      if (!acts) continue;
      let btn = acts.querySelector('.mz-row-wall');
      if (!btn) {
        btn = document.createElement('button');
        btn.className = 'song-action-btn mz-row-wall';
        btn.title = '摆到唱片墙';
        btn.textContent = '💿';
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          window.mzOpenWallPicker(id);
        });
        acts.insertBefore(btn, acts.firstChild);
      }
      btn.classList.toggle('on', onAnyWall(id));
      btn.title = onAnyWall(id) ? '已上墙，点击可取下' : '摆到唱片墙';
    }
    fixRowCovers();
  }

  function refreshPickLabels() {
    ['user', 'bot'].forEach(function (o) {
      const b = $('mz-pick-' + o);
      if (!b) return;
      const on = pickSongId ? wallIds(o).indexOf(pickSongId) >= 0 : false;
      const base = o === 'user' ? '我的唱片墙' : '角色的唱片墙';
      const txt = base + (on ? ' · 已上墙，点此取下' : ' · 点此摆上');
      if (b.textContent !== txt) b.textContent = txt;
      b.classList.toggle('on', on);
    });
  }

  window.mzOpenWallPicker = function (songId) {
    pickSongId = String(songId);
    const s = songById(pickSongId);
    const t = $('mz-wall-picker-title');
    if (t) t.textContent = (s && s.title ? '《' + s.title + '》' : '这首歌') + '，摆到哪面墙？';
    refreshPickLabels();
    const m = $('mz-wall-picker');
    if (m) m.classList.add('open');
  };

  window.mzCloseWallPicker = function () {
    const m = $('mz-wall-picker');
    if (m) m.classList.remove('open');
  };

  window.mzPickWall = function (owner) {
    if (!pickSongId) return;
    const ids = wallIds(owner);
    const i = ids.indexOf(pickSongId);
    if (i >= 0) ids.splice(i, 1);
    else ids.unshift(pickSongId);
    saveWall(owner, ids);
    shelfOwner = owner;
    renderMine();
    refreshPickLabels();
    injectRowWallButtons();
  };

  function watchLibList() {
    injectRowWallButtons();
    const list = $('music-playlist-list');
    if (!list || !window.MutationObserver) return;
    new MutationObserver(function () { injectRowWallButtons(); })
      .observe(list, { childList: true, subtree: true });
  }

  function renderMine() {
    const avatar = $('mz-mine-avatar');
    const nameEl = $('mz-mine-name');
    const statEl = $('mz-mine-stat');

    if (avatar && !avatar.getAttribute('data-done')) {
      let src = '';
      try {
        src = (window.appData && (window.appData.heroAvatar || window.appData.userAvatar)) || '';
      } catch (e) {}
      if (!src) {
        try { src = localStorage.getItem('momo_hero_avatar') || ''; } catch (e) {}
      }
      if (src) { avatar.src = src; avatar.setAttribute('data-done', '1'); }
    }
    if (nameEl && (!nameEl.textContent || nameEl.textContent === '我')) {
      let n = '';
      try { n = (window.appData && window.appData.userName) || ''; } catch (e) {}
      if (n) nameEl.textContent = n;
    }
    if (statEl) {
      const mins = (window.mzBridge && typeof window.mzBridge.minutes === 'function')
        ? window.mzBridge.minutes()
        : 0;
      statEl.textContent = '一起听了 ' + mins + ' 分钟';
    }

    renderWall('user');
    renderWall('bot');
    window.mzSwitchShelf(shelfOwner);
  }

  /* ---------------- 更多 sheet ---------------- */
  window.mzOpenMoreSheet = function () {
    const m = $('mz-more-sheet');
    updateWallButtons();
    if (m) m.classList.add('open');
  };
  window.mzCloseMoreSheet = function (ev) {
    const m = $('mz-more-sheet');
    if (!m) return;
    if (ev && ev.target !== m) return;
    m.classList.remove('open');
  };

  /* ---------------- 搜索联想 / 最近 / 热门 ---------------- */
  let assistTimer = 0;
  let assistSeq = 0;
  let assistHide = false;
  const assistCache = Object.create(null);

  function searchInputEl() { return $('music-search-input'); }
  function assistEl() { return $('mz-search-assist'); }

  function recentSearches() {
    try {
      const arr = JSON.parse(localStorage.getItem(SEARCH_RECENT_KEY) || '[]');
      return Array.isArray(arr) ? arr.map(String).filter(Boolean).slice(0, 6) : [];
    } catch (e) { return []; }
  }

  function rememberSearch(kw) {
    kw = String(kw || '').trim();
    if (!kw) return;
    const arr = recentSearches().filter(function (x) { return x !== kw; });
    arr.unshift(kw);
    try { localStorage.setItem(SEARCH_RECENT_KEY, JSON.stringify(arr.slice(0, 6))); } catch (e) {}
  }

  function forgetSearches() {
    try { localStorage.removeItem(SEARCH_RECENT_KEY); } catch (e) {}
    renderAssist();
  }

  function assistChip(label, kw, hot) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mz-assist-chip' + (hot ? ' hot' : '');
    b.textContent = label;
    b.addEventListener('click', function () { pickSearch(kw); });
    return b;
  }

  function assistHead(text, clearable) {
    const h = document.createElement('div');
    h.className = 'mz-assist-head';
    const t = document.createElement('span');
    t.textContent = text;
    h.appendChild(t);
    if (clearable) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'mz-assist-clear';
      c.textContent = '清空';
      c.addEventListener('click', forgetSearches);
      h.appendChild(c);
    }
    return h;
  }

  function assistState(text) {
    const d = document.createElement('div');
    d.className = 'mz-assist-state';
    d.textContent = text;
    return d;
  }

  function pickSearch(kw) {
    const input = searchInputEl();
    if (!input) return;
    input.value = String(kw || '').trim();
    const el = assistEl();
    if (el) el.innerHTML = '';
    try { input.blur(); } catch (e) {}
    if (typeof window.searchMusicOnline === 'function') window.searchMusicOnline();
  }

  function renderSuggestions(items, q) {
    const el = assistEl();
    if (!el) return;
    el.innerHTML = '';
    el.appendChild(assistHead('搜索联想', false));
    if (!items.length) {
      el.appendChild(assistState('没有联想结果，直接搜「' + q + '」'));
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'mz-assist-chip';
      more.textContent = '搜「' + q + '」';
      more.addEventListener('click', function () { pickSearch(q); });
      el.appendChild(more);
      return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'mz-assist-list';
    items.forEach(function (it) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mz-assist-item';
      const ico = document.createElement('span');
      ico.className = 'mz-assist-ico';
      ico.textContent = (it.kind || it.type) === 'artist' ? '人' : '♪';
      const main = document.createElement('span');
      main.className = 'mz-assist-main';
      const label = document.createElement('span');
      label.className = 'mz-assist-label';
      label.textContent = it.label;
      const sub = document.createElement('span');
      sub.className = 'mz-assist-sub';
      sub.textContent = it.sub;
      main.appendChild(label);
      main.appendChild(sub);
      b.appendChild(ico);
      b.appendChild(main);
      b.addEventListener('click', function () { pickSearch(it.kw); });
      wrap.appendChild(b);
    });
    el.appendChild(wrap);
  }

  function renderAssist() {
    const el = assistEl();
    const input = searchInputEl();
    if (!el || !input) return;
    const q = String(input.value || '').trim();
    const resultsEl = $('mz-search-results');
    if (resultsEl) resultsEl.style.display = q.length >= 2 ? 'none' : '';
    el.innerHTML = '';
    if (q.length === 1) {
      el.appendChild(assistState('再输入一个字，开始联想'));
      return;
    }
    if (q.length >= 2) {
      if (assistHide && document.activeElement !== input) {
        el.innerHTML = '';
        return;
      }
      if (assistCache[q]) { renderSuggestions(assistCache[q], q); return; }
      assistSeq++;
      el.appendChild(assistState('正在联想…'));
      const seq = assistSeq;
      fetch('/api/music/suggest?kw=' + encodeURIComponent(q), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (seq !== assistSeq) return;
          const items = (d && d.items) || [];
          assistCache[q] = items;
          if (String(input.value || '').trim() !== q) return;
          renderSuggestions(items, q);
        })
        .catch(function () {
          if (seq !== assistSeq) return;
          if (String(input.value || '').trim() !== q) return;
          renderSuggestions([], q);
        });
      return;
    }

    if (assistHide && document.activeElement !== input) return;

    const recent = recentSearches();
    if (recent.length) {
      el.appendChild(assistHead('最近搜索', true));
      const chips = document.createElement('div');
      chips.className = 'mz-assist-chips';
      recent.forEach(function (w) { chips.appendChild(assistChip(w, w, false)); });
      el.appendChild(chips);
    }
    el.appendChild(assistHead('热门搜索', false));
    const hot = document.createElement('div');
    hot.className = 'mz-assist-chips';
    SEARCH_HOT.forEach(function (w) { hot.appendChild(assistChip(w, w, true)); });
    el.appendChild(hot);
  }

  function hookSearchAssist() {
    const input = searchInputEl();
    const el = assistEl();
    if (!input || !el || input.__mzAssist) return;
    input.__mzAssist = true;
    input.setAttribute('autocomplete', 'off');
    input.addEventListener('input', function () {
      clearTimeout(assistTimer);
      const q = String(input.value || '').trim();
      if (q.length < 2) {
        assistSeq++;
        renderAssist();
        return;
      }
      assistTimer = setTimeout(function () {
        if (String(input.value || '').trim() === q) renderAssist();
      }, 260);
    });
    input.addEventListener('focus', function () {
      assistHide = false;
      renderAssist();
    });
    el.addEventListener('mousedown', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('button')) ev.preventDefault();
    });
  }

  /* ---------------- 搜索联动 ---------------- */
  function hookSearch() {
    const orig = window.searchMusicOnline;
    if (typeof orig !== 'function' || orig.__mzWrapped) return;
    const wrapped = function () {
      const input = searchInputEl();
      const kw = input ? String(input.value || '').trim() : '';
      if (kw) rememberSearch(kw);
      const el = assistEl();
      if (el) el.innerHTML = '';
      assistSeq++;
      assistHide = true;
      const r = orig.apply(this, arguments);
      setTimeout(renderAssist, 120);
      setTimeout(renderSearchResults, 400);
      setTimeout(renderSearchResults, 1500);
      setTimeout(renderSearchResults, 3200);
      setTimeout(function () { renderHome(); syncPlayerView(); renderAssist(); }, 3600);
      return r;
    };
    wrapped.__mzWrapped = true;
    window.searchMusicOnline = wrapped;
  }

  /* ---------------- 定时同步（只做显示，不做播放逻辑） ---------------- */
  let tick = 0;
  setInterval(function () {
    tick++;
    syncPlayerView();
    if (queueOpen) renderQueuePanel();
    if (tick % 20 === 0) {
      if (activeTab === 'home') renderHome();
      else if (activeTab === 'search') renderSearchResults();
      else if (activeTab === 'mine') renderMine();
    }
  }, 700);

  function boot() {
    hookSearch();
    hookSearchAssist();
    assistHide = !!document.querySelector('#mz-search-results .mz-row');
    renderHome();
    renderMine();
    renderAssist();
    syncPlayerView();
    watchLibList();
    setTimeout(function () { syncMzTabPill(false, true); }, 60);
    setTimeout(watchLibList, 800);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 500); });
  } else {
    setTimeout(boot, 500);
  }
})();
