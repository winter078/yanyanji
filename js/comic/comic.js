/* ==========================================================================
   📚 看漫画 · 书架 + 阅读器（本地图片导入，图片进 IndexedDB）
   - 书单：localStorage['momo_comic_v1'] = { books: [{ id, name, pages:[pageId], last, createdAt }] }
   - 图片：IndexedDB 'momo-comic' / store 'pages'，key = pageId，value = Blob
   ========================================================================== */
(function () {
  'use strict';

  var LS_KEY = 'momo_comic_v1';
  var MODE_KEY = 'momo_comic_mode_v1';
  var DB_NAME = 'momo-comic';
  var STORE = 'pages';

  var dbPromise = null;
  var urlCache = {};       // pageId -> objectURL
  var books = [];
  var cur = null;          // 当前打开的书
  var idx = 0;             // 当前页（0 起）
  var mode = 'h';          // 'h' 左右翻页 / 'v' 上下滚动
  var chromeOn = true;
  var longPressTimer = null;
  var longPressFired = false;
  var scrollTick = false;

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
  var SAMPLE_FLAG = 'momo_comic_sample_v2';
  var FONT = 'PingFang SC,Helvetica,Arial,sans-serif';

  function sampleSvg(no, body) {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="780" height="1170" viewBox="0 0 780 1170">' +
        '<rect width="780" height="1170" fill="#f7f4ee"/>' +
        body +
        '<text x="62" y="1104" font-family="' + FONT + '" font-size="23" fill="#b6ae9f">' + no + ' / 6</text>' +
        '<path d="M62 1060 h656" stroke="#e2dbcd" stroke-width="2"/>' +
      '</svg>';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function m(x, y, size, fill, txt) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="' + FONT +
      '" font-size="' + size + '" fill="' + fill + '">' + txt + '</text>';
  }

  function samplePages() {
    var i, body, pages = [];
    for (i = 1; i <= 6; i++) {
      if (i === 1) {
        body =
          m(390, 520, 44, '#6f6a60', '示例漫画') +
          '<path d="M330 560 h120" stroke="#cfc6b6" stroke-width="3" stroke-linecap="round"/>' +
          m(390, 660, 27, '#8e877a', '这是一本占位漫画 · 随便翻') +
          m(390, 726, 25, '#a8a091', '右上 ⇄ 切换左右翻页 / 上下滚动') +
          m(390, 776, 25, '#a8a091', '右边 ⋯ 里能改名、也能删掉它');
      } else {
        body =
          '<text x="390" y="700" text-anchor="middle" font-family="' + FONT + '" font-size="240" font-weight="700" fill="#2a2925">' + i + '</text>' +
          m(390, 790, 29, '#8e877a', '第 ' + i + ' 页 / 共 6 页') +
          (i === 6 ? m(390, 866, 25, '#a8a091', '翻到底了 · 去导入你自己的漫画吧') : m(390, 866, 25, '#a8a091', '继续翻'));
      }
      pages.push(sampleSvg(i, body));
    }
    return pages;
  }

  function migrateSample() {
    var stale = books.filter(function (b) { return b.name === '示例 · 怎么用'; });
    if (!stale.length) return;
    stale.forEach(function (b) { releaseUrls(b); delPages(b.pages); });
    books = books.filter(function (b) { return b.name !== '示例 · 怎么用'; });
    saveBooks();
  }

  function seedSample() {
    if (books.length) return;
    try { if (localStorage.getItem(SAMPLE_FLAG)) return; } catch (e) {}
    try { localStorage.setItem(SAMPLE_FLAG, '1'); } catch (e) {}
    addBookFromSources('示例漫画', samplePages());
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
    if (!stage) return;
    if (mode === 'v') paintFlow(stage); else paintSingle(stage);
    syncBar();
    cur.last = idx;
    saveBooks();
  }
  function paintSingle(stage) {
    var pid = cur.pages[idx];
    stage.innerHTML = '<div class="mc-loading">载入中…</div>';
    pageUrl(pid).then(function (u) {
      if (!stage || !cur || mode !== 'h') return;
      stage.innerHTML = u ? '<img src="' + u + '" alt="">' : '<div class="mc-loading">这一页读不出来</div>';
      stage.scrollTop = 0;
    });
  }
  function paintFlow(stage) {
    stage.innerHTML = '<div class="mc-flow"></div>';
    var flow = stage.querySelector('.mc-flow');
    cur.pages.forEach(function (pid, i) {
      var img = document.createElement('img');
      img.setAttribute('data-page', String(i));
      img.loading = 'lazy';
      img.alt = '';
      flow.appendChild(img);
      pageUrl(pid).then(function (u) {
        if (u && img.parentNode) img.src = u;
      });
    });
    requestAnimationFrame(function () { scrollToPage(idx); });
  }
  function scrollToPage(n) {
    var stage = el('mc-stage');
    if (!stage) return;
    var target = stage.querySelector('.mc-flow img[data-page="' + n + '"]');
    if (target) stage.scrollTop = target.offsetTop;
  }
  function syncBar() {
    if (!cur) return;
    var total = cur.pages.length;
    var pg = el('mc-rpage');
    if (pg) pg.textContent = (idx + 1) + ' / ' + total;
    var range = el('mc-rrange');
    if (range) {
      range.min = 1;
      range.max = total || 1;
      range.value = idx + 1;
    }
    var mb = el('mc-rmode');
    if (mb) {
      mb.textContent = mode === 'v' ? '⇅' : '⇄';
      mb.setAttribute('title', mode === 'v' ? '现在是上下滚动，点一下换左右翻页' : '现在是左右翻页，点一下换上下滚动');
    }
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
    if (mode === 'v') {
      scrollToPage(idx);
      syncBar();
      cur.last = idx;
      saveBooks();
    } else {
      paintPage();
    }
  }
  function seek(v) {
    if (!cur) return;
    var n = parseInt(v, 10) - 1;
    if (isNaN(n)) return;
    idx = Math.max(0, Math.min(n, cur.pages.length - 1));
    if (mode === 'v') {
      scrollToPage(idx);
      syncBar();
      cur.last = idx;
      saveBooks();
    } else {
      paintPage();
    }
  }
  function toggleMode() {
    mode = (mode === 'v') ? 'h' : 'v';
    try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
    if (typeof window.mzToast === 'function') {
      window.mzToast(mode === 'v' ? '改成上下滚动' : '改成一页一页翻');
    }
    if (cur) paintPage();
    else syncBar();
  }
  function menu(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    var m = el('mc-menu');
    if (m) m.classList.toggle('on');
  }
  function closeMenu() {
    var m = el('mc-menu');
    if (m) m.classList.remove('on');
  }
  function deleteCurrent() {
    if (!cur) return;
    var b = cur;
    closeMenu();
    if (!window.confirm('删掉《' + b.name + '》吗？')) return;
    releaseUrls(b);
    delPages(b.pages);
    books = books.filter(function (x) { return x.id !== b.id; });
    saveBooks();
    closeBook();
    if (typeof window.mzToast === 'function') window.mzToast('删掉了');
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
    closeMenu();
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

    stage.addEventListener('scroll', function () {
      if (mode !== 'v' || !cur) return;
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(function () {
        scrollTick = false;
        var flow = stage.querySelector('.mc-flow');
        if (!flow || !cur) return;
        var probe = stage.scrollTop + stage.clientHeight * 0.35;
        var best = 0;
        var imgs = flow.querySelectorAll('img');
        for (var i = 0; i < imgs.length; i++) {
          if (imgs[i].offsetTop <= probe) best = i;
        }
        if (best !== idx) {
          idx = best;
          syncBar();
          cur.last = idx;
          saveBooks();
        }
      });
    }, { passive: true });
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
  window.comicToggleMode = toggleMode;
  window.comicMenu = menu;
  window.comicDeleteCurrent = deleteCurrent;
  // 测试 / 以后接别的入口用
  window.comicAddPages = function (name, sources) {
    return addBookFromSources(name, sources || []);
  };

  function init() {
    books = loadBooks();
    try {
      var m = localStorage.getItem(MODE_KEY);
      if (m === 'v' || m === 'h') mode = m;
    } catch (e) {}
    bindStage();
    migrateSample();
    seedSample();
    document.addEventListener('click', function () { closeMenu(); });
  }
  // 本文件是懒加载进来的，可能晚于 DOMContentLoaded，所以要看 readyState
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
