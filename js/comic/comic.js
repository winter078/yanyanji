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

  /* ---------------- 内置示例书（第一次打开别是空的） ---------------- */
  var SAMPLE_FLAG = 'momo_comic_sample_v1';
  var FONT = 'PingFang SC,Helvetica,Arial,sans-serif';

  function sampleSvg(no, body) {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="780" height="1170" viewBox="0 0 780 1170">' +
        '<rect width="780" height="1170" fill="#f7f4ee"/>' +
        '<text x="62" y="88" font-family="' + FONT + '" font-size="25" fill="#a8a091">看漫画 · 用法</text>' +
        body +
        '<text x="62" y="1104" font-family="' + FONT + '" font-size="23" fill="#b6ae9f">' + no + ' / 6</text>' +
        '<path d="M62 1060 h656" stroke="#e2dbcd" stroke-width="2"/>' +
      '</svg>';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function samplePages() {
    var t = function (x, y, size, weight, fill, txt) {
      return '<text x="' + x + '" y="' + y + '" font-family="' + FONT + '" font-size="' + size +
        '" font-weight="' + (weight || 400) + '" fill="' + fill + '">' + txt + '</text>';
    };
    var m = function (x, y, size, fill, txt) {
      return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="' + FONT +
        '" font-size="' + size + '" fill="' + fill + '">' + txt + '</text>';
    };

    var p1 =
      m(390, 400, 108, '#232220', '看漫画') +
      '<path d="M330 438 h120" stroke="#cfc6b6" stroke-width="3" stroke-linecap="round"/>' +
      m(390, 508, 31, '#6f6a60', '第一次打开 · 就这 6 页') +
      '<g stroke="#c6bdac" stroke-width="4" fill="none" stroke-linejoin="round">' +
        '<path d="M268 700 h112 v168 h-112z"/><path d="M400 700 h112 v168 h-112z"/>' +
        '<path d="M380 716 v136"/><path d="M300 738 h56M300 772 h56M300 806 h40"/>' +
        '<path d="M424 738 h56M424 772 h56"/>' +
      '</g>' +
      m(390, 960, 27, '#8e877a', '翻到最后一页，就会用了');

    var p2 =
      t(62, 236, 50, 700, '#232220', '① 点右上角「导入」') +
      t(62, 296, 28, 400, '#7d776c', '手机里的漫画图片，选进来就归成一本') +
      '<rect x="150" y="372" width="480" height="600" rx="34" fill="#fffdf9" stroke="#ddd4c4" stroke-width="3"/>' +
      '<path d="M150 470 h480" stroke="#e8e0d1" stroke-width="3"/>' +
      t(190, 438, 26, 400, '#4a463f', '‹ 看漫画') +
      '<rect x="512" y="404" width="92" height="42" rx="21" fill="#efe7d8" stroke="#c9bfae" stroke-width="2"/>' +
      m(558, 433, 24, '#4a463f', '导入') +
      '<path d="M558 556 v-62" stroke="#6f6a60" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M548 542 l10 14 10-14" stroke="#6f6a60" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      m(390, 1024, 27, '#8a8274', '书架空着的时候，就点这个');

    var p3 =
      t(62, 236, 50, 700, '#232220', '② 一次挑一话') +
      t(62, 296, 28, 400, '#7d776c', '几十张一起选，不用一张张来') +
      '<g>' +
        '<rect x="92" y="392" width="180" height="240" rx="14" fill="#fffdf9" stroke="#ddd4c4" stroke-width="3"/>' +
        '<rect x="300" y="392" width="180" height="240" rx="14" fill="#fffdf9" stroke="#ddd4c4" stroke-width="3"/>' +
        '<rect x="508" y="392" width="180" height="240" rx="14" fill="#fffdf9" stroke="#ddd4c4" stroke-width="3"/>' +
      '</g>' +
      '<g stroke="#d9d0bf" stroke-width="4" fill="none">' +
        '<path d="M116 424 h132M116 456 h132M116 488 h96"/>' +
        '<path d="M324 424 h132M324 456 h132M324 488 h96"/>' +
        '<path d="M532 424 h132M532 456 h132M532 488 h96"/>' +
      '</g>' +
      '<text x="86" y="380" font-family="' + FONT + '" font-size="24" fill="#b0a795">001</text>' +
      '<text x="294" y="380" font-family="' + FONT + '" font-size="24" fill="#b0a795">002</text>' +
      '<text x="502" y="380" font-family="' + FONT + '" font-size="24" fill="#b0a795">003</text>' +
      m(390, 760, 30, '#5d584f', '文件名带数字最省事') +
      m(390, 806, 26, '#9a9282', '第1话_01、第1话_02 … 会按顺序进书架');

    var p4 =
      t(62, 236, 50, 700, '#232220', '③ 左右滑，就是翻页') +
      t(62, 296, 28, 400, '#7d776c', '点屏幕左边上一页，点右边下一页') +
      '<rect x="150" y="392" width="480" height="560" rx="26" fill="#fffdf9" stroke="#ddd4c4" stroke-width="3"/>' +
      '<g stroke="#c6bdac" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M228 672 h-34 m12-14 l-14 14 14 14"/>' +
        '<path d="M552 672 h34 m-12-14 l14 14 -14 14"/>' +
      '</g>' +
      m(390, 700, 30, '#8a8274', '‹  滑  ›') +
      m(390, 1024, 27, '#7d776c', '看长图时，上下滚也没问题');

    var p5 =
      t(62, 236, 50, 700, '#232220', '④ 记得你读到哪') +
      t(62, 296, 28, 400, '#7d776c', '退出去再进来，还在原来那一页') +
      '<rect x="150" y="392" width="220" height="292" rx="18" fill="#fffdf9" stroke="#ddd4c4" stroke-width="3"/>' +
      m(260, 560, 44, '#ddd5c6', '册') +
      '<rect x="150" y="640" width="70" height="38" rx="10" fill="#3a3833"/>' +
      m(185, 666, 20, '#f7f4ee', '2/3') +
      t(410, 470, 34, 700, '#3a3833', '2 / 3') +
      t(410, 518, 26, 400, '#8a8274', '封面左下角就是进度') +
      '<path d="M410 560 h280" stroke="#e8e0d1" stroke-width="2"/>' +
      t(410, 610, 26, 400, '#8a8274', '不想从头再看一遍') +
      t(410, 652, 26, 400, '#8a8274', '就靠它') +
      m(390, 860, 28, '#5d584f', '一页页往下翻，进度实时存');

    var p6 =
      t(62, 236, 50, 700, '#232220', '⑤ 不想要了，长按') +
      t(62, 296, 28, 400, '#7d776c', '按住封面 0.6 秒，确认就删掉整本') +
      '<rect x="290" y="392" width="200" height="266" rx="18" fill="#fffdf9" stroke="#ddd4c4" stroke-width="3"/>' +
      '<circle cx="390" cy="500" r="26" fill="none" stroke="#c6bdac" stroke-width="4"/>' +
      '<path d="M390 500 v-14 M390 500 h16" stroke="#c6bdac" stroke-width="4" stroke-linecap="round"/>' +
      m(390, 720, 28, '#8a8274', '这本示例看完就能删') +
      '<path d="M120 806 h540" stroke="#e8e0d1" stroke-width="2"/>' +
      m(390, 886, 40, '#232220', '去导入你喜欢的漫画吧') +
      m(390, 944, 26, '#9a9282', '右上角「导入」等你');

    return [
      sampleSvg(1, p1), sampleSvg(2, p2), sampleSvg(3, p3),
      sampleSvg(4, p4), sampleSvg(5, p5), sampleSvg(6, p6)
    ];
  }

  function seedSample() {
    if (books.length) return;
    try { if (localStorage.getItem(SAMPLE_FLAG)) return; } catch (e) {}
    try { localStorage.setItem(SAMPLE_FLAG, '1'); } catch (e) {}
    addBookFromSources('示例 · 怎么用', samplePages());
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
          '<span>点下面或右上角「导入」，选手机里的漫画图片<br>一次可以选很多张，按文件名顺序排好</span>' +
          '<button class="mc-empty-btn" onclick="comicPick()">选图片导入</button>' +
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
    seedSample();
  }
  // 本文件是懒加载进来的，可能晚于 DOMContentLoaded，所以要看 readyState
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
