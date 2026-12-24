/* ==========================================================================
   📚 看漫画 · 书架 + 阅读器（本地图片导入，图片进 IndexedDB）
   - 书单：localStorage['momo_comic_v1'] = { books: [{ id, name, pages:[pageId], last, createdAt }] }
   - 图片：IndexedDB 'momo-comic' / store 'pages'，key = pageId，value = Blob
   ========================================================================== */
(function () {
  'use strict';

  var LS_KEY = 'momo_comic_v1';
  var DB_NAME = 'momo-comic';
  var STORE = 'pages';

  var dbPromise = null;
  var urlCache = {};       // pageId -> objectURL
  var books = [];
  var cur = null;          // 当前打开的书
  var idx = 0;             // 当前页（0 起）
  var chromeOn = true;
  var longPressTimer = null;
  var longPressFired = false;

  /* ---------------- IndexedDB ---------------- */
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }
  function putPage(id, blob) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(blob, id);
        tx.oncomplete = function () { resolve(id); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function getPage(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readonly');
        var r = tx.objectStore(STORE).get(id);
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }
  function delPages(ids) {
    if (!ids || !ids.length) return Promise.resolve();
    return openDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE, 'readwrite');
        var st = tx.objectStore(STORE);
        ids.forEach(function (id) { st.delete(id); });
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    });
  }

  /* ---------------- 书单读写 ---------------- */
  function loadBooks() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return [];
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.books)) return [];
      return data.books;
    } catch (e) { return []; }
  }
  function saveBooks() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({ books: books }));
    } catch (e) {
      if (typeof window.mzToast === 'function') window.mzToast('书架满了，存不下更多书了');
    }
  }

  /* ---------------- 小工具 ---------------- */
  function uid() {
    return 'bk' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function naturalSort(a, b) {
    return String(a).localeCompare(String(b), 'zh', { numeric: true, sensitivity: 'base' });
  }
  function el(id) { return document.getElementById(id); }
  function pageUrl(pageId) {
    if (!pageId) return Promise.resolve('');
    if (urlCache[pageId]) return Promise.resolve(urlCache[pageId]);
    return getPage(pageId).then(function (blob) {
      if (!blob) return '';
      var u = URL.createObjectURL(blob);
      urlCache[pageId] = u;
      return u;
    }).catch(function () { return ''; });
  }
  function releaseUrls(book) {
    if (!book || !book.pages) return;
    book.pages.forEach(function (pid) {
      if (urlCache[pid]) {
        try { URL.revokeObjectURL(urlCache[pid]); } catch (e) {}
        delete urlCache[pid];
      }
    });
  }
  function blobFromSource(src) {
    if (src instanceof Blob) return Promise.resolve(src);
    if (typeof src === 'string') {
      return fetch(src).then(function (r) { return r.blob(); });
    }
    return Promise.resolve(null);
  }

  /* ---------------- 书架 ---------------- */
  function renderShelf() {
    var body = el('mc-body');
    if (!body) return;
    if (!books.length) {
      body.innerHTML =
        '<div class="mc-empty">' +
          '<div class="mc-empty-ico">册</div>' +
          '<p>书架还是空的</p>' +
          '<span>点右上角「导入」，选手机里的漫画图片<br>一次可以选很多张，按文件名顺序排好</span>' +
        '</div>';
      return;
    }
    books.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    body.innerHTML = '<div class="mc-shelf">' + books.map(function (b) {
      var p = b.pages.length;
      var at = Math.min((b.last || 0) + 1, p);
      return '<div class="mc-book" data-id="' + b.id + '">' +
        '<div class="mc-cover"><div class="mc-cover-ph">册</div>' +
          '<span class="mc-prog">' + at + '/' + p + '</span>' +
        '</div>' +
        '<div class="mc-book-name">' + esc(b.name) + '</div>' +
        '<div class="mc-book-meta">' + p + ' 页</div>' +
      '</div>';
    }).join('') + '</div>';

    Array.prototype.forEach.call(body.querySelectorAll('.mc-book'), function (node) {
      var id = node.getAttribute('data-id');
      var book = books.filter(function (b) { return b.id === id; })[0];
      if (book && book.pages.length) {
        pageUrl(book.pages[0]).then(function (u) {
          if (!u) return;
          var cover = node.querySelector('.mc-cover');
          if (!cover) return;
          var ph = cover.querySelector('.mc-cover-ph');
          if (ph) ph.remove();
          cover.insertAdjacentHTML('afterbegin', '<img src="' + u + '" alt="">');
        });
      }
      node.addEventListener('pointerdown', function () {
        longPressFired = false;
        clearTimeout(longPressTimer);
        longPressTimer = setTimeout(function () {
          longPressFired = true;
          if (window.confirm('删掉《' + (book ? book.name : '这本') + '》吗？')) deleteBook(id);
        }, 650);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
        node.addEventListener(ev, function () { clearTimeout(longPressTimer); });
      });
      node.addEventListener('click', function (e) {
        if (longPressFired) { longPressFired = false; return; }
        e.preventDefault();
        openBook(id);
      });
    });
  }

  function deleteBook(id) {
    var book = books.filter(function (b) { return b.id === id; })[0];
    if (!book) return;
    releaseUrls(book);
    delPages(book.pages);
    books = books.filter(function (b) { return b.id !== id; });
    saveBooks();
    renderShelf();
    if (typeof window.mzToast === 'function') window.mzToast('删掉了');
  }

  /* ---------------- 导入 ---------------- */
  function pickFiles() {
    var input = el('mc-file');
    if (input) input.click();
  }
  function onFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    files.sort(function (a, b) { return naturalSort(a.name, b.name); });
    var name = guessBookName(files);
    if (typeof window.mzToast === 'function') window.mzToast('正在收进书架…');
    addBookFromSources(name, files).then(function () {
      var input = el('mc-file');
      if (input) input.value = '';
      if (typeof window.mzToast === 'function') window.mzToast('收好了：' + name);
    });
  }
  function guessBookName(files) {
    var base = files[0].name.replace(/\.[^.]+$/, '');
    var cleaned = base.replace(/[\s_-]*(\d+|第[0-9一二三四五六七八九十百]+[页话話章集])[\s_\-.)）]*$/i, '').trim();
    return cleaned || base || '未命名';
  }
  function addBookFromSources(name, sources) {
    var id = uid();
    var pages = [];
    var chain = Promise.resolve();
    sources.forEach(function (src, i) {
      chain = chain.then(function () {
        return blobFromSource(src).then(function (blob) {
          if (!blob) return;
          var pid = id + '-' + i;
          return putPage(pid, blob).then(function () { pages.push(pid); });
        });
      });
    });
    return chain.then(function () {
      if (!pages.length) return;
      books.push({ id: id, name: name || '未命名', pages: pages, last: 0, createdAt: Date.now() });
      saveBooks();
      renderShelf();
    });
  }

  /* ---------------- 阅读器 ---------------- */
  function openBook(id) {
    var book = books.filter(function (b) { return b.id === id; })[0];
    if (!book) return;
    cur = book;
    idx = Math.max(0, Math.min(book.last || 0, book.pages.length - 1));
    var reader = el('mc-reader');
    if (reader) reader.classList.add('on');
    var rname = el('mc-rname');
    if (rname) rname.textContent = book.name;
    var range = el('mc-rrange');
    if (range) {
      range.min = 1;
      range.max = book.pages.length || 1;
    }
    chromeOn = true;
    paintChrome();
    paintPage();
  }
  function closeBook() {
    cur = null;
    var reader = el('mc-reader');
    if (reader) reader.classList.remove('on');
    renderShelf();
  }
  function paintPage() {
    if (!cur) return;
    var stage = el('mc-stage');
    var pid = cur.pages[idx];
    if (stage) stage.innerHTML = '<div class="mc-loading">载入中…</div>';
    pageUrl(pid).then(function (u) {
      if (!stage || !cur) return;
      stage.innerHTML = u ? '<img src="' + u + '" alt="">' : '<div class="mc-loading">这一页读不出来</div>';
      stage.scrollTop = 0;
    });
    var total = cur.pages.length;
    var pg = el('mc-rpage');
    if (pg) pg.textContent = (idx + 1) + ' / ' + total;
    var range = el('mc-rrange');
    if (range) range.value = idx + 1;
    cur.last = idx;
    saveBooks();
  }
  function go(delta) {
    if (!cur) return;
    var next = idx + delta;
    if (next < 0) {
      if (typeof window.mzToast === 'function') window.mzToast('已经是第一页了');
      return;
    }
    if (next > cur.pages.length - 1) {
      if (typeof window.mzToast === 'function') window.mzToast('这本看完了');
      return;
    }
    idx = next;
    paintPage();
  }
  function seek(v) {
    if (!cur) return;
    var n = parseInt(v, 10) - 1;
    if (isNaN(n)) return;
    idx = Math.max(0, Math.min(n, cur.pages.length - 1));
    paintPage();
  }
  function paintChrome() {
    var head = el('mc-rhead');
    var foot = el('mc-rfoot');
    [head, foot].forEach(function (n) {
      if (!n) return;
      if (chromeOn) n.classList.remove('mc-hide');
      else n.classList.add('mc-hide');
    });
  }
  function toggleChrome() {
    chromeOn = !chromeOn;
    paintChrome();
  }
  function renameBook() {
    if (!cur) return;
    var name = window.prompt('改个名字', cur.name);
    if (name == null) return;
    name = String(name).trim();
    if (!name) return;
    cur.name = name;
    saveBooks();
    var rname = el('mc-rname');
    if (rname) rname.textContent = name;
  }

  /* ---------------- 手势：点中间切浮层、左右滑动翻页 ---------------- */
  function bindStage() {
    var stage = el('mc-stage');
    if (!stage) return;
    var sx = 0, sy = 0, moved = false;

    stage.addEventListener('touchstart', function (e) {
      var t = e.touches[0];
      sx = t.clientX; sy = t.clientY; moved = false;
    }, { passive: true });

    stage.addEventListener('touchmove', function (e) {
      var t = e.touches[0];
      if (Math.abs(t.clientX - sx) > 12 || Math.abs(t.clientY - sy) > 12) moved = true;
    }, { passive: true });

    stage.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0];
      var dx = t.clientX - sx;
      var dy = t.clientY - sy;
      if (Math.abs(dx) > 56 && Math.abs(dy) < 46) {
        if (dx < 0) go(1); else go(-1);
        return;
      }
      if (!moved) onTap(t.clientX);
    }, { passive: true });

    stage.addEventListener('click', function (e) {
      if (e.pointerType === 'touch') return;
      onTap(e.clientX);
    });
  }
  function onTap(x) {
    var w = window.innerWidth || 390;
    var ratio = x / w;
    if (ratio < 0.34) { go(-1); return; }
    if (ratio > 0.66) { go(1); return; }
    toggleChrome();
  }

  /* ---------------- 退出 App ---------------- */
  function exitApp() {
    var reader = el('mc-reader');
    if (reader && reader.classList.contains('on')) { closeBook(); return; }
    if (typeof window.openPage === 'function') window.openPage('page-home');
  }

  /* ---------------- 对外入口 ---------------- */
  window.renderComicApp = function () {
    if (!books.length) books = loadBooks();
    renderShelf();
  };
  window.exitComicApp = exitApp;
  window.comicPick = pickFiles;
  window.comicOnFiles = onFiles;
  window.comicOpenBook = openBook;
  window.comicCloseBook = closeBook;
  window.comicSeek = seek;
  window.comicRenameBook = renameBook;
  window.comicGo = go;
  window.comicToggleChrome = toggleChrome;
  // 测试 / 以后接别的入口用
  window.comicAddPages = function (name, sources) {
    return addBookFromSources(name, sources || []);
  };

  function init() {
    books = loadBooks();
    bindStage();
  }
  // 本文件是懒加载进来的，可能晚于 DOMContentLoaded，所以要看 readyState
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
