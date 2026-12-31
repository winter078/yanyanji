export const SHOT = '<script id="__fs_shot">' + `/* ===== 预设缩略图快照层 =====
   原来的缩略图是靠布局 JSON 推出来的示意图（照片/图标位置都不准）。
   这层改成「保存那一刻把桌面整块抓下来」存进 IndexedDB，缩略图按原尺寸缩小显示，
   所以照片、图标、位置、壁纸都跟真机一致。 */
(function () {
  if (window.__fsShotReady) return;
  window.__fsShotReady = 1;

  var MINI_DB = 'momo_layout_preset_mini_v1';
  var MINI_STORE = 'mini';
  var AUTO_ID = '__fs_auto_snap';
  var LIST_KEY = 'momo_layout_presets_v1';
  var MINI = {};
  var SEEN = {};
  var LAST = '';      /* 打开这个页面那一刻的桌面快照 */
  var dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    if (!window.indexedDB) return Promise.resolve(null);
    dbPromise = new Promise(function (resolve) {
      try {
        var req = indexedDB.open(MINI_DB, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(MINI_STORE)) db.createObjectStore(MINI_STORE);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbPromise;
  }

  function getList() {
    try {
      var a = JSON.parse(localStorage.getItem(LIST_KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }

  function putMini(id, html) {
    MINI[id] = html;
    openDb().then(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction(MINI_STORE, 'readwrite');
        tx.objectStore(MINI_STORE).put(html, id);
        tx.oncomplete = function () { paint(); };
      } catch (e) {}
    });
  }

  function loadAll() {
    return openDb().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(MINI_STORE, 'readonly');
          var cur = tx.objectStore(MINI_STORE).openCursor();
          cur.onsuccess = function () {
            var c = cur.result;
            if (!c) { resolve(); return; }
            MINI[c.key] = c.value;
            c.continue();
          };
          cur.onerror = function () { resolve(); };
        } catch (e) { resolve(); }
      });
    });
  }

  /* ---------- 抓桌面 ---------- */
  function captureHome() {
    var home = document.getElementById('page-home');
    if (!home) return '';
    var clone;
    try { clone = home.cloneNode(true); } catch (e) { return ''; }
    clone.removeAttribute('id');
    clone.classList.remove('view-page');
    clone.classList.add('__fsp_vp');
    clone.style.display = 'block';
    clone.style.position = 'absolute';
    clone.style.top = '0';
    clone.style.left = '0';
    clone.style.width = '390px';
    clone.style.height = '844px';
    clone.style.paddingTop = '0';

    /* 壁纸挂在屏幕根层，克隆拿不到，改成内联 */
    try {
      var scr = document.getElementById('phone-screen-root') || document.body;
      var ss = window.getComputedStyle(scr);
      if (ss && ss.backgroundImage && ss.backgroundImage !== 'none') {
        clone.style.backgroundImage = ss.backgroundImage;
        clone.style.backgroundSize = ss.backgroundSize || 'cover';
        clone.style.backgroundPosition = ss.backgroundPosition || 'center top';
        clone.style.backgroundRepeat = ss.backgroundRepeat || 'no-repeat';
      }
      var hs = window.getComputedStyle(home);
      if (hs && hs.backgroundColor && hs.backgroundColor !== 'rgba(0, 0, 0, 0)') {
        clone.style.backgroundColor = hs.backgroundColor;
      }
    } catch (e) {}

    /* 去掉交互与删除角标；App 的页面管理器会把所有 .view-page 关掉，类名换私有的躲开 */
    var strip = clone.querySelectorAll('[onclick],[ontouchstart],[ontouchend],[ontouchmove],[ondblclick]');
    for (var i = 0; i < strip.length; i++) {
      strip[i].removeAttribute('onclick');
      strip[i].removeAttribute('ontouchstart');
      strip[i].removeAttribute('ontouchend');
      strip[i].removeAttribute('ontouchmove');
      strip[i].removeAttribute('ondblclick');
    }
    var badges = clone.querySelectorAll('.ios-delete-badge, .ios-edit-done, .drag-hint');
    for (var j = 0; j < badges.length; j++) {
      if (badges[j].parentNode) badges[j].parentNode.removeChild(badges[j]);
    }
    var all = clone.querySelectorAll('*');
    for (var k = 0; k < all.length; k++) {
      var n = all[k];
      if (n.classList && n.classList.contains('view-page')) {
        n.classList.remove('view-page');
        n.classList.add('__fsp_vp');
      }
      if (n.id) n.removeAttribute('id');
    }
    return clone.outerHTML;
  }

  /* ---------- 画 ---------- */
  var CSS = ''
    + '#__fs_preset_page .__fsp_shot{position:relative;width:46px;height:100px;border-radius:11px;overflow:hidden;'
    + 'flex:0 0 auto;background:#dfe3ea;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08),0 1px 3px rgba(0,0,0,.06);}'
    + '#__fs_preset_page .__fsp_shot_in{position:absolute;top:0;left:0;width:390px;height:844px;overflow:hidden;'
    + 'transform:scale(0.1185);transform-origin:top left;pointer-events:none;}'
    + '#__fs_preset_page .__fsp_shot_in *{pointer-events:none !important;}'
    + '#__fs_preset_page .__fsp_shot_in .__fsp_vp{display:block !important;position:absolute !important;'
    + 'top:0 !important;left:0 !important;width:390px !important;height:844px !important;'
    + 'padding-top:0 !important;overflow:hidden !important;}';

  function ensureCss() {
    if (document.getElementById('__fs_shot_css')) return;
    var st = document.createElement('style');
    st.id = '__fs_shot_css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function shotNode(html) {
    var box = document.createElement('div');
    box.className = '__fsp_shot';
    var inner = document.createElement('div');
    inner.className = '__fsp_shot_in';
    inner.innerHTML = html;
    box.appendChild(inner);
    return box;
  }

  /* 新出现的预设（刚存的那套）用 LAST，兜底行也用 LAST */
  function assignNew() {
    if (!LAST) return false;
    var changed = false;
    var list = getList();
    for (var i = 0; i < list.length; i++) {
      var id = list[i].id;
      if (!SEEN[id]) {
        SEEN[id] = 1;
        if (!MINI[id]) { MINI[id] = LAST; putMini(id, LAST); changed = true; }
      }
    }
    return changed;
  }

  function autoRowExists() {
    var box = document.getElementById('__fs_preset_auto');
    return !!(box && box.querySelector('.__fsp_row'));
  }

  function refresh() {
    try {
      var h = captureHome();
      if (h) LAST = h;
    } catch (e) {}
    return LAST;
  }

  function paint() {
    ensureCss();
    assignNew();
    if (LAST && autoRowExists() && !MINI[AUTO_ID]) putMini(AUTO_ID, LAST);
    var box = document.getElementById('__fs_preset_list');
    if (box) {
      var rows = box.querySelectorAll('.__fsp_row');
      var list = getList();
      for (var i = 0; i < rows.length && i < list.length; i++) {
        var html = MINI[list[i].id];
        if (!html) continue;
        var mini = rows[i].querySelector('.__fsp_mini');
        if (mini && rows[i].parentNode) rows[i].replaceChild(shotNode(html), mini);
      }
    }
    var autoBox = document.getElementById('__fs_preset_auto');
    if (autoBox && MINI[AUTO_ID]) {
      var arow = autoBox.querySelector('.__fsp_row');
      if (arow) {
        var amini = arow.querySelector('.__fsp_mini');
        if (amini) arow.replaceChild(shotNode(MINI[AUTO_ID]), amini);
      }
    }
  }

  /* ---------- 挂到预设 API 上：存之前抓、应用之前抓 ---------- */
  function hook() {
    var api = window.__fsPreset;
    if (!api || typeof api.save !== 'function') return false;
    if (api.__shotHooked) return true;
    api.__shotHooked = 1;

    var origSave = api.save;
    api.save = function () {
      var html = '';
      try { html = captureHome(); } catch (e) { html = ''; }
      var before = getList().length;
      var ret = origSave.apply(this, arguments);
      var list = getList();
      if (html && list.length > before) putMini(list[list.length - 1].id, html);
      return ret;
    };

    var origApply = api.applySnap;
    if (typeof origApply === 'function') {
      api.applySnap = function () {
        try {
          var html = captureHome();
          if (html) putMini(AUTO_ID, html);
        } catch (e) {}
        return origApply.apply(this, arguments);
      };
    }
    return true;
  }

  function hookOpenPage() {
    if (window.__fsShotOpenHooked) return;
    if (typeof window.openPage !== 'function') return;
    window.__fsShotOpenHooked = 1;
    var orig = window.openPage;
    window.openPage = function (id) {
      try {
        if (String(id) === '__fs_preset_page') setTimeout(refresh, 60);
      } catch (e) {}
      return orig.apply(this, arguments);
    };
  }

  function hookClicks() {
    if (window.__fsShotClickHooked) return;
    window.__fsShotClickHooked = 1;
    try {
      document.addEventListener('click', function (e) {
        var t = e.target;
        var page = document.getElementById('__fs_preset_page');
        if (!page || !t || !page.contains(t)) return;
        /* 点任何按钮之前先抓一次，保证「存/应用」拿到的是当下的桌面 */
        var h = '';
        try { h = captureHome(); } catch (err) { h = ''; }
        if (h) LAST = h;
        var btn = (t.closest && t.closest('button')) || null;
        var label = btn ? String(btn.textContent || '').trim() : '';
        /* 点「应用」时先把当前桌面存成兜底缩略图（reload 之后就抓不到了） */
        if (h && label === '应用') putMini(AUTO_ID, h);
        /* 点了按钮（存/应用/改名/删）之后补画几次，不依赖观察器是否挂上 */
        setTimeout(paint, 50);
        setTimeout(paint, 350);
        setTimeout(paint, 1000);
        setTimeout(paint, 2000);
      }, true);
    } catch (e) {}
  }

  var mo = null, moTries = 0;
  function attachObserver() {
    if (mo) return;
    var page = document.getElementById('__fs_preset_page');
    if (!page) {
      if (++moTries < 40) setTimeout(attachObserver, 500);
      return;
    }
    try {
      mo = new MutationObserver(function () { setTimeout(paint, 30); });
      mo.observe(page, { childList: true, subtree: true });
    } catch (e) { mo = null; }
    paint();
  }

  function boot() {
    loadAll().then(function () { paint(); });
    hookOpenPage();
    hookClicks();
    var tries = 0;
    (function wait() {
      if (hook() || ++tries > 40) return;
      setTimeout(wait, 400);
    })();
    attachObserver();
    setTimeout(paint, 800);
    setTimeout(paint, 2500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 2000);
  setTimeout(boot, 6000);

  window.__fsShot = { capture: captureHome, paint: paint, mini: MINI };
})();
` + '</scr' + 'ipt>';
