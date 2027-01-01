/* 桌面布局预设：外观 → 桌面布局预设 子页 + 存/应用逻辑（由 _middleware 注入 /phone） */
export const PRESET = '<script id="__fs_preset">' + `
/* ===== 桌面布局预设（外观 → 外观设置目录里的一个入口）=====
   一套预设 = 软件摆放 + 小组件及其位置 + 壁纸 + 明暗 + 状态栏 + 个人资料图
   存 localStorage：momo_layout_presets_v1（列表）/ momo_bg_store_v1（壁纸去重仓库）
   应用 = 写回各存储键 + 整页 reload，让 App 自己重排（不走 renderDynamicPages，避免丢图） */
(function () {
  if (window.__fsPresetReady) return;
  window.__fsPresetReady = 1;

  var LIST_KEY = 'momo_layout_presets_v1';
  var BG_KEY = 'momo_bg_store_v1';
  var AUTO_KEY = 'momo_layout_presets_auto_v1';
  var PAGE_ID = '__fs_preset_page';

  /* 参与快照的普通键 */
  var KEYS = [
    'momo_desktop_layout_v5',
    'momo_dock_slots_v1',
    'momo_theme_mode',
    'momo_desk_theme_v1',
    'momo_statusbar_on',
    'momo_hero_banner',
    'momo_hero_avatar',
    'momo_art_square',
    'momo_chat_dim'
  ];

  function rd(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function wr(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  function fp(s) {
    var h = 5381, i = s.length;
    while (i) { h = ((h * 33) ^ s.charCodeAt(i--)) >>> 0; }
    return h.toString(36) + '_' + s.length;
  }

  function bgStore() {
    var o;
    try { o = JSON.parse(rd(BG_KEY) || '{}'); } catch (e) { o = {}; }
    return (o && typeof o === 'object') ? o : {};
  }

  function curBg() { return rd('momo_global_bg') || rd('momo_bg_url') || ''; }

  /* ---------- 组件照片（App 存在 IndexedDB，缩略图要直接取出来用） ---------- */
  var ART = null;
  function loadArt() {
    if (ART || !window.indexedDB) return;
    try {
      var req = indexedDB.open('momo_widget_art_db_v1', 1);
      req.onupgradeneeded = function () {};
      req.onsuccess = function () {
        var db = req.result, map = {};
        try {
          var tx = db.transaction('art', 'readonly');
          var cur = tx.objectStore('art').openCursor();
          cur.onsuccess = function () {
            var c = cur.result;
            if (!c) { ART = map; renderList(); return; }
            map[c.key] = c.value;
            c.continue();
          };
          cur.onerror = function () { ART = map; renderList(); };
        } catch (e) { ART = map; renderList(); }
      };
      req.onerror = function () { ART = {}; };
    } catch (e) { ART = {}; }
  }

  /* 某个组件该显示哪张图 */
  function artOf(w, snap) {
    if (!w) return '';
    var t = String(w.type || '');
    if (t === 'widget-hero' || t === 'widget-hero-profile') return (snap && snap['momo_hero_avatar']) || '';
    if (!ART) return '';
    if (Array.isArray(w.photoIds) && w.photoIds[0]) return ART[w.photoIds[0]] || '';
    if (w.photoId) return ART[w.photoId] || '';
    if (Array.isArray(w.avatarPhotoIds) && w.avatarPhotoIds[0]) return ART[w.avatarPhotoIds[0]] || '';
    if (w.bgPhotoId) return ART[w.bgPhotoId] || '';
    return '';
  }

  function getList() {
    var a;
    try { a = JSON.parse(rd(LIST_KEY) || '[]'); } catch (e) { a = []; }
    return Array.isArray(a) ? a : [];
  }
  function putList(a) { return wr(LIST_KEY, JSON.stringify(a)); }

  function getAuto() {
    var o;
    try { o = JSON.parse(rd(AUTO_KEY) || 'null'); } catch (e) { o = null; }
    return (o && o.snap) ? o : null;
  }

  /* 壁纸进仓库（同图只留一份），返回指纹 */
  function stashBg() {
    var u = curBg();
    if (!u) return '';
    var key = fp(u), store = bgStore();
    store[key] = u;
    if (wr(BG_KEY, JSON.stringify(store))) return key;
    evictBg();
    store = bgStore(); store[key] = u;
    if (wr(BG_KEY, JSON.stringify(store))) return key;
    return '';
  }

  /* 清掉没有任何预设引用的壁纸 */
  function evictBg() {
    var store = bgStore(), used = {};
    getList().forEach(function (p) { if (p && p.snap && p.snap.bg) used[p.snap.bg] = 1; });
    var a = getAuto(); if (a && a.snap && a.snap.bg) used[a.snap.bg] = 1;
    Object.keys(store).forEach(function (k) { if (!used[k]) delete store[k]; });
    try { localStorage.setItem(BG_KEY, JSON.stringify(store)); } catch (e) {}
  }

  function snapNow() {
    var s = { v: 1, ts: Date.now(), bg: '' };
    KEYS.forEach(function (k) { s[k] = rd(k); });
    s.bg = stashBg();
    return s;
  }

  function digest(snap) {
    try {
      var l = JSON.parse(snap && snap['momo_desktop_layout_v5'] || 'null');
      if (!l || !Array.isArray(l.pages)) return '';
      var icons = 0, widgets = 0;
      l.pages.forEach(function (p) {
        if (Array.isArray(p.slots)) icons += p.slots.filter(function (x) { return !!x; }).length;
        if (Array.isArray(p.widgets)) widgets += p.widgets.length;
      });
      return (l.pages.length > 1 ? l.pages.length + ' 页 · ' : '') + icons + ' 图标 · ' + widgets + ' 组件';
    } catch (e) { return ''; }
  }

  /* 小组件占几列几行（跟真机实测比例走，认不出的按 2×2） */
  function spanOf(w) {
    var t = String((w && w.type) || ''), v = String((w && w.variant) || '');
    if (t === 'widget-hero' || t === 'widget-hero-profile') return [4, 3];
    if (t === 'widget-triptych') return [4, 2];
    if (t === 'widget-photo' || t.indexOf('widget-photo-') === 0) {
      if (v === 'wide' || t === 'widget-photo-wide') return [4, 1];
      if (v === 'triptych' || t === 'widget-photo-triptych') return [4, 2];
      return [2, 2];
    }
    if (t === 'widget-countdown' || t === 'widget-days-cover') return [4, 2];
    if (t === 'widget-dialog') return [4, 2];
    return [2, 2];
  }

  /* 缩略图：壁纸打底 + 按布局顺序排的小组件块/图标点 + 底部 dock 条 */
  function buildMini(snap) {
    var box = el('div', '__fsp_mini');
    var lay = null;
    try { lay = JSON.parse(snap && snap['momo_desktop_layout_v5'] || 'null'); } catch (e) { lay = null; }
    var page = (lay && lay.pages && lay.pages[0]) || {};
    var slots = Array.isArray(page.slots) ? page.slots : [];
    var widgets = Array.isArray(page.widgets) ? page.widgets : [];

    var bg = '';
    if (snap && snap.bg) { var st = bgStore(); bg = st[snap.bg] || ''; }
    if (bg) box.style.backgroundImage = 'url("' + bg + '")';
    else box.style.backgroundColor = '#dfe3ea';

    var occ = [];
    function ensure(r) { while (occ.length <= r) occ.push([0, 0, 0, 0]); }
    function fits(r, c, w, h) {
      ensure(r + h - 1);
      for (var i = r; i < r + h; i++) { for (var j = c; j < c + w; j++) { if (occ[i][j]) return false; } }
      return true;
    }
    function fill(r, c, w, h) {
      ensure(r + h - 1);
      for (var i = r; i < r + h; i++) { for (var j = c; j < c + w; j++) { occ[i][j] = 1; } }
    }
    function place(w, h) {
      for (var r = 0; r < 40; r++) {
        for (var c = 0; c <= 4 - w; c++) {
          if (fits(r, c, w, h)) { fill(r, c, w, h); return { r: r, c: c, w: w, h: h }; }
        }
      }
      return null;
    }

    var placed = [];
    widgets.forEach(function (w) {
      var sp = spanOf(w), p = place(sp[0], sp[1]);
      if (p) {
        p.kind = 'w';
        p.url = artOf(w, snap);
        p.hero = String((w && w.type) || '') === 'widget-hero';
        placed.push(p);
      }
    });
    slots.forEach(function (sl) {
      if (!sl) return;
      var p = place(1, 1);
      if (p) { p.kind = 'i'; placed.push(p); }
    });

    var rows = 6;
    placed.forEach(function (p) { if (p.r + p.h > rows) rows = p.r + p.h; });
    if (rows > 9) rows = 9;

    var CW = 22.5, GX = 1.2, CH = 100 / rows;
    placed.forEach(function (p) {
      if (p.r >= rows) return;
      var hh = Math.min(p.h, rows - p.r);
      var node = document.createElement(p.kind === 'w' ? 'b' : 'i');
      node.style.left = (2 + p.c * (CW + GX)) + '%';
      node.style.top = Math.round(2 + p.r * CH) + 'px';
      node.style.width = (p.w * CW + (p.w - 1) * GX) + '%';
      node.style.height = Math.max(6, Math.round(hh * CH - 2.5)) + 'px';
      if (p.kind === 'w' && p.url) {
        node.className = '__fsp_art';
        node.style.backgroundImage = 'url("' + p.url + '")';
      }
      box.appendChild(node);
    });

    var dock = document.createElement('u');
    box.appendChild(dock);
    return box;
  }

  function fmt(ts) {
    try {
      var d = new Date(ts), p = function (n) { return (n < 10 ? '0' : '') + n; };
      var now = new Date();
      var hm = p(d.getHours()) + ':' + p(d.getMinutes());
      if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) return hm;
      return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + hm;
    } catch (e) { return ''; }
  }

  /* ---------- 应用 ---------- */
  function applySnap(s) {
    if (!s) return false;
    var cur = { v: 1, ts: Date.now(), bg: stashBg() };
    KEYS.forEach(function (k) { cur[k] = rd(k); });
    wr(AUTO_KEY, JSON.stringify({ name: '应用前的桌面', ts: cur.ts, snap: cur }));

    var bg = '';
    if (s.bg) { var store = bgStore(); bg = store[s.bg] || ''; }
    wr('momo_global_bg', bg);
    wr('momo_bg_url', bg);
    KEYS.forEach(function (k) {
      if (typeof s[k] === 'string') wr(k, s[k]);
    });
    return true;
  }

  /* ---------- 样式 ---------- */
  var CSS = ''
    + '#__fs_preset_page .__fsp_row{display:flex;align-items:center;justify-content:space-between;gap:9px;'
    + 'background:var(--bg-surface,#fff);border:1px solid var(--color-border,rgba(0,0,0,.07));'
    + 'padding:11px 13px;border-radius:14px;margin-bottom:8px;}'
    + '#__fs_preset_page .__fsp_row:first-child{margin-top:2px;}'
    + '#__fs_preset_page .__fsp_nm{font-size:13px;font-weight:600;color:var(--text-primary,#222);line-height:1.3;'
    + 'min-width:0;flex:1 1 auto;overflow:hidden;}'
    + '#__fs_preset_page .__fsp_tm{display:block;font-size:10px;font-weight:400;color:var(--color-text-secondary,#8a8a8a);'
    + 'margin-top:3px;letter-spacing:-0.2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
    + '#__fs_preset_page .__fsp_b{display:flex;gap:6px;flex:0 0 auto;}'
    + '#__fs_preset_page .__fsp_btn{appearance:none;-webkit-appearance:none;border:1px solid var(--color-border,rgba(0,0,0,.1));'
    + 'background:var(--bg-base,#f2f2f4);color:var(--text-primary,#222);'
    + 'padding:5px 7px;border-radius:10px;font-weight:600;line-height:1.25;white-space:nowrap;font-size:10.5px;}'
    + '#__fs_preset_page .__fsp_btn.main{background:#07c160;border-color:#07c160;color:#fff;}'
    + '#__fs_preset_page .__fsp_btn.warn{color:#e4574c;}'
    + '#__fs_preset_page .__fsp_empty{font-size:11.5px;color:var(--color-text-secondary,#8a8a8a);padding:2px 2px 10px;line-height:1.55;}'
    + '#__fs_preset_page .__fsp_tip{font-size:11.5px;line-height:1.65;color:var(--color-text-secondary,#8a8a8a);margin:8px 0 14px;}'
    + '#__fs_preset_page #__fs_preset_card{padding:14px;border-radius:16px;}'
    + '#__fs_preset_page .__fsp_sep{font-size:12px;font-weight:600;color:var(--color-text-secondary,#8a8a8a);margin:14px 2px 8px;}'
    + '#__fs_preset_page .__fsp_mini{position:relative;width:52px;height:100px;border-radius:11px;overflow:hidden;flex:0 0 auto;'
    + 'background-color:#dfe3ea;background-size:cover;background-position:center top;'
    + 'box-shadow:inset 0 0 0 1px rgba(0,0,0,.08),0 1px 3px rgba(0,0,0,.06);}'
    + '#__fs_preset_page .__fsp_mini i{position:absolute;border-radius:2.5px;background:rgba(255,255,255,.92);'
    + 'box-shadow:0 0 1px rgba(0,0,0,.14);}'
    + '#__fs_preset_page .__fsp_mini b{position:absolute;border-radius:3px;background:rgba(255,255,255,.45);'
    + 'box-shadow:inset 0 0 0 1px rgba(255,255,255,.55);}'
    + '#__fs_preset_page .__fsp_mini b.__fsp_art{background-color:#e8e8ea;background-size:cover;background-position:center;'
    + 'box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);}'
    + '#__fs_preset_page .__fsp_mini u{position:absolute;left:8%;bottom:3px;width:84%;height:9px;border-radius:5px;'
    + 'background:rgba(255,255,255,.5);box-shadow:inset 0 0 0 1px rgba(255,255,255,.45);}';

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  /* ---------- 自建子页 ---------- */
  function ensurePage() {
    var old = document.getElementById(PAGE_ID);
    if (old) return old;

    var sec = el('section', 'view-page settings-more-item-page');
    sec.id = PAGE_ID;
    sec.style.background = 'var(--bg-base)';

    var header = el('header', 'ios-setting-nav');
    var back = el('button', 'ios-nav-action', '‹');
    back.type = 'button';
    back.addEventListener('click', function () { goBack(); });
    var title = el('div', 'ios-nav-title', '桌面布局预设');
    var done = el('button', 'ios-nav-action', '完成');
    done.type = 'button';
    done.addEventListener('click', function () { goBack(); });
    header.appendChild(back); header.appendChild(title); header.appendChild(done);

    var body = el('div', 'page-generic-body');
    body.appendChild(buildCard());

    sec.appendChild(header);
    sec.appendChild(body);

    var host = document.querySelector('.view-container') || document.body;
    host.appendChild(sec);
    return sec;
  }

  function goBack() {
    if (typeof window.openPage === 'function') window.openPage('page-theme');
  }

  function buildCard() {
    var card = el('div', 'form-group-card');
    card.id = '__fs_preset_card';

    var head = el('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;';
    var title = el('div', 'form-label-title', '🗂️ 桌面布局预设');
    title.style.marginBottom = '0';
    head.appendChild(title);
    var saveBtn = el('button', 'wechat-send-btn', '＋ 存一套');
    saveBtn.type = 'button';
    saveBtn.style.cssText = 'padding:5px 12px;font-size:12px;';
    saveBtn.addEventListener('click', function () { saveNew(); });
    head.appendChild(saveBtn);
    card.appendChild(head);

    card.appendChild(el('p', '__fsp_tip', '把现在的软件摆放、小组件、壁纸、明暗和状态栏整体存成一套，以后一键切回来。每套前面的缩略图就是存下来那一刻的桌面。切换前会自动留一份「应用前的桌面」兜底。'));

    var listBox = el('div');
    listBox.id = '__fs_preset_list';
    card.appendChild(listBox);

    var save2 = el('button', '__fsp_btn main', '把当前桌面存为新的一套');
    save2.type = 'button';
    save2.style.cssText = 'display:block;width:100%;padding:10px;font-size:13px;margin-top:2px;';
    save2.addEventListener('click', function () { saveNew(); });
    card.appendChild(save2);

    var autoBox = el('div');
    autoBox.id = '__fs_preset_auto';
    autoBox.style.cssText = 'margin-top:12px;';
    card.appendChild(autoBox);

    return card;
  }

  /* ---------- 列表 ---------- */
  function rowFor(name, sub, buttons, mini) {
    var r = el('div', '__fsp_row');
    if (mini) r.appendChild(mini);
    var nm = el('div', '__fsp_nm');
    nm.appendChild(document.createTextNode(name));
    if (sub) nm.appendChild(el('span', '__fsp_tm', sub));
    r.appendChild(nm);
    var bs = el('div', '__fsp_b');
    buttons.forEach(function (b) { bs.appendChild(b); });
    r.appendChild(bs);
    return r;
  }

  function renderList() {
    var box = document.getElementById('__fs_preset_list');
    if (!box) return;
    box.innerHTML = '';
    var list = getList();
    if (!list.length) {
      box.appendChild(el('div', '__fsp_empty', '还没有预设。点下面按钮，把现在这套存下来当第 1 套。'));
    } else {
      list.forEach(function (p) {
        var b1 = el('button', '__fsp_btn main', '应用');
        b1.type = 'button';
        b1.addEventListener('click', function () { applyById(p.id); });
        var b2 = el('button', '__fsp_btn', '改名');
        b2.type = 'button';
        b2.addEventListener('click', function () { renameById(p.id); });
        var b3 = el('button', '__fsp_btn warn', '删');
        b3.type = 'button';
        b3.addEventListener('click', function () { delById(p.id); });
        var sub = [fmt(p.ts), digest(p.snap)].filter(Boolean).join(' · ');
        box.appendChild(rowFor(p.name || '未命名', sub, [b1, b2, b3], buildMini(p.snap)));
      });
    }

    var auto = document.getElementById('__fs_preset_auto');
    if (!auto) return;
    auto.innerHTML = '';
    var a = getAuto();
    if (!a) return;
    auto.appendChild(el('div', '__fsp_sep', '兜底'));
    var b = el('button', '__fsp_btn', '切回应用前');
    b.type = 'button';
    b.addEventListener('click', function () {
      if (!confirm('把桌面切回上一次应用预设之前的样子？')) return;
      applySnap(a.snap);
      location.reload();
    });
    auto.appendChild(rowFor('应用前的桌面', fmt(a.ts), [b], buildMini(a.snap)));
  }

  /* ---------- 动作 ---------- */
  function saveNew() {
    var name = prompt('给这套桌面起个名字（比如：冬日雪花、纯白极简）', '');
    if (name === null) return;
    name = String(name).trim();
    if (!name) return;
    var s = snapNow();
    var list = getList();
    list.push({ id: 'lp_' + Date.now(), name: name, ts: s.ts, snap: s });
    if (!putList(list)) {
      alert('存不下了（本地空间满了）：壁纸太大或套数太多，先删一两套再试。');
      return;
    }
    renderList();
    alert('已存成：' + name + '\\n下面那一行带缩略图的就是它，以后点「应用」就能切回来。');
  }

  function applyById(id) {
    var p = null;
    getList().forEach(function (x) { if (x.id === id) p = x; });
    if (!p) return;
    if (!confirm('把桌面切到「' + (p.name || '未命名') + '」？\\n当前的摆放会自动备份，能一键切回来。')) return;
    applySnap(p.snap);
    location.reload();
  }

  function renameById(id) {
    var list = getList(), p = null;
    list.forEach(function (x) { if (x.id === id) p = x; });
    if (!p) return;
    var n = prompt('改个名字：', p.name || '');
    if (n === null) return;
    n = String(n).trim();
    if (!n) return;
    p.name = n;
    putList(list);
    renderList();
  }

  function delById(id) {
    var list = getList(), p = null;
    list.forEach(function (x) { if (x.id === id) p = x; });
    if (!p) return;
    if (!confirm('删掉「' + (p.name || '未命名') + '」这套预设？桌面现在的样子不受影响。')) return;
    putList(list.filter(function (x) { return x.id !== id; }));
    evictBg();
    renderList();
  }

  /* ---------- 外观目录里的入口 ---------- */
  function ensureEntry() {
    if (document.getElementById('__fs_preset_entry')) return true;
    var host = document.querySelector('#page-theme .settings-directory-home');
    if (!host) return false;

    var flat = host.querySelector('.settings-flat-section');
    var wrap = el('div', 'settings-flat-section');
    wrap.id = '__fs_preset_entry';
    var t = el('div', 'settings-flat-title', '桌面');
    var card = el('div', 'settings-directory-card');
    var row = el('button', 'settings-directory-row settings-flat-row');
    row.type = 'button';
    row.setAttribute('data-search', '桌面布局预设 桌面布局 预设 软件摆放 小组件 壁纸 一键切换 layout preset');
    var copy = el('span', 'settings-directory-copy');
    copy.appendChild(el('span', 'settings-directory-name', '桌面布局预设'));
    copy.appendChild(el('span', 'settings-directory-sub', '软件摆放 / 小组件 / 壁纸 一键切换'));
    row.appendChild(copy);
    row.appendChild(el('span', 'settings-directory-chevron', '›'));
    row.addEventListener('click', function () {
      ensurePage();
      if (typeof window.openPage === 'function') window.openPage(PAGE_ID);
    });
    card.appendChild(row);
    wrap.appendChild(t);
    wrap.appendChild(card);

    if (flat && flat.parentNode) flat.parentNode.insertBefore(wrap, flat.nextSibling);
    else host.appendChild(wrap);

    var total = host.querySelector('.settings-index-total');
    if (total) {
      var n = parseInt(String(total.textContent).replace(/[^\\d]/g, ''), 10);
      if (!isNaN(n)) total.textContent = (n + 1) + ' 项';
    }
    return true;
  }

  function ensureCss() {
    if (document.getElementById('__fs_preset_css')) return;
    var st = document.createElement('style');
    st.id = '__fs_preset_css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function mount() {
    ensureCss();
    loadArt();
    var okEntry = ensureEntry();
    ensurePage();
    renderList();
    return okEntry;
  }

  var tries = 0;
  function boot() {
    var ok = mount();
    if (ok) return;
    if (++tries > 60) return;
    setTimeout(boot, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 1500);
  setTimeout(boot, 4000);

  window.__fsPreset = { save: saveNew, list: getList, applySnap: applySnap, mount: mount, pageId: PAGE_ID };
})();
` + '</scr' + 'ipt>';
