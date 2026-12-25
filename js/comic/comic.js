/* ==========================================================================
   📚 看漫画 · 书架 + 阅读器（本地图片导入，图片进 IndexedDB）
   - 书单：localStorage['momo_comic_v1'] = { books: [{ id, name, tag, cover, pages:[pageId], last, createdAt }] }
   - 图片：IndexedDB 'momo-comic' / store 'pages'，key = pageId，value = Blob
   ========================================================================== */
(function () {
  'use strict';

  var LS_KEY = 'momo_comic_v1';
  var MODE_KEY = 'momo_comic_mode_v1';
  var DB_NAME = 'momo-comic';
  var STORE = 'pages';
  var PDF_STORE = 'pdfs';
  var DB_VER = 2;
  var PDF_PREFIX = 'pdf:';   // 页 id：pdf:<fileKey>:<pageIndex>，阅读时按需渲染

  var dbPromise = null;
  var urlCache = {};       // pageId -> objectURL
  var pdfSuspect = {};     // PDF key -> true：这本在这台设备上画不动，改走卡片
  var books = [];
  var cur = null;          // 当前打开的书
  var idx = 0;             // 当前页（0 起）
  var mode = 'h';          // 'h' 左右翻页 / 'v' 上下滚动
  var chromeOn = true;
  var longPressTimer = null;
  var longPressFired = false;
  var scrollTick = false;
  var shelfTag = '全部';
  var shelfKw = '';

  /* ---------------- IndexedDB ---------------- */
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        if (!db.objectStoreNames.contains(PDF_STORE)) db.createObjectStore(PDF_STORE);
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

  function putPdf(id, blob) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(PDF_STORE, 'readwrite');
        tx.objectStore(PDF_STORE).put(blob, id);
        tx.oncomplete = function () { resolve(id); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function getPdf(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(PDF_STORE, 'readonly');
        var r = tx.objectStore(PDF_STORE).get(id);
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }
  function delPdfs(ids) {
    if (!ids || !ids.length) return Promise.resolve();
    return openDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(PDF_STORE, 'readwrite');
        var st = tx.objectStore(PDF_STORE);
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
  function findBook(id) {
    for (var i = 0; i < books.length; i++) if (books[i].id === id) return books[i];
    return null;
  }
  function pageUrl(pageId) {
    if (!pageId) return Promise.resolve('');
    if (urlCache[pageId]) return Promise.resolve(urlCache[pageId]);
    if (isPdfPageId(pageId)) {
      var pinfo = parsePdfPage(pageId);
      if (!pinfo) return Promise.resolve('');
      // 这一页如果已经被拆成图片存好了，直接拿来用（这是常态：打开书时先拆，拆完就永久是图片）
      return getPage(pageId).catch(function () { return null; }).then(function (saved) {
        if (saved) {
          var u0 = URL.createObjectURL(saved);
          urlCache[pageId] = u0;
          pdfUrlOrder.push(pageId);
          trimPdfUrls();
          return u0;
        }
        // 还没拆到这一页：先现场画一张顶上
        return withTimeout(renderPdfPageBlob(pinfo.key, pinfo.idx, PDF_RENDER_W), PDF_RENDER_WAIT, 'PDF 渲染超时')
          .then(function (b) {
            if (!b) throw new Error('没画出这一页');
            var pu = URL.createObjectURL(b);
            urlCache[pageId] = pu;
            pdfUrlOrder.push(pageId);
            trimPdfUrls();
            return pu;
          }).catch(function () {
            pdfSuspect[pinfo.key] = true;
            if (cur && cur.pages[idx] === pageId) setTimeout(function () { paintPage(); }, 0);
            return '';
          });
      });
    }
    return getPage(pageId).then(function (blob) {
      if (!blob) return '';
      var u = URL.createObjectURL(blob);
      urlCache[pageId] = u;
      return u;
    }).catch(function () { return ''; });
  }
  function withTimeout(p, ms, msg) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error(msg || '超时')); }, ms);
      p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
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
  /* ---------------- PDF 页：按需渲染（不整本转图，避免 iOS 内存爆） ---------------- */
  var PDF_RENDER_W = 780;      // 阅读时渲染的目标像素宽（390pt×2 = 780）
  // 扫描件单页常常是 2480×3508 的 300dpi 图，pdf.js 直接解码要吃掉几十 MB，
  // iOS Safari 扛不住会整页被系统 kill。这个上限让它在解码阶段就缩到 1280×1280 像素内。
  var PDF_MAX_IMG = 1280 * 1280;
  var PDF_RENDER_WAIT = 20000; // 单页渲染超过这个时间就当作这台设备扛不动
  var pdfDocs = {};            // key -> Promise<PDFDocumentProxy>（同时只留一本）
  var pdfUrlOrder = [];        // 已渲染页 URL 的顺序，超出上限回收
  var PDF_URL_MAX = 8;
  var curPid = '';
  var coverUrls = {};          // bookId -> 封面小图 objectURL

  function isPdfPageId(pid) {
    return typeof pid === 'string' && pid.indexOf(PDF_PREFIX) === 0;
  }
  function parsePdfPage(pid) {
    if (!isPdfPageId(pid)) return null;
    var rest = pid.slice(PDF_PREFIX.length);
    var k = rest.lastIndexOf(':');
    if (k < 0) return null;
    return { key: rest.slice(0, k), idx: parseInt(rest.slice(k + 1), 10) || 0 };
  }
  function dropPdfDocs(exceptKey) {
    Object.keys(pdfDocs).forEach(function (k) {
      if (k === exceptKey) return;
      var p = pdfDocs[k];
      delete pdfDocs[k];
      p.then(function (doc) { try { doc.destroy(); } catch (e) {} }).catch(function () {});
    });
  }
  function pdfDocFor(key) {
    if (pdfDocs[key]) return pdfDocs[key];
    dropPdfDocs(key);
    pdfDocs[key] = getPdf(key).then(function (blob) {
      if (!blob) throw new Error('PDF 文件不在了');
      return loadPdfLib().then(function (lib) {
        // 用 blob URL 让 pdf.js 自己按需读，不把整本书读成 ArrayBuffer
        var url = URL.createObjectURL(blob);
        // 注意：getDocument 千万不要加 maxImageSize —— 实测它会让整页图像被直接跳过，
        // 画出来是一张纯白页。限尺寸只能加在 pg.render() 上。
        return lib.getDocument({
          url: url,
          isEvalSupported: false,
          disableFontFace: true,
          disableAutoFetch: true,
          disableStream: true
        }).promise;
      });
    });
    pdfDocs[key].catch(function () { delete pdfDocs[key]; });
    return pdfDocs[key];
  }
  // 渲染单页成 JPEG blob，targetW = 目标像素宽
  function renderPdfPageBlob(key, pageIdx, targetW) {
    return pdfDocFor(key).then(function (doc) {
      var no = Math.max(1, Math.min(pageIdx + 1, doc.numPages));
      return doc.getPage(no);
    }).then(function (pg) {
      var base = pg.getViewport({ scale: 1 });
      var scale = Math.min(2.4, Math.max(0.5, targetW / base.width));
      var vp = pg.getViewport({ scale: scale });
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return pg.render({
        canvasContext: ctx,
        viewport: vp,
        maxImageSize: PDF_MAX_IMG,
        background: '#ffffff'
      }).promise.then(function () {
        try { pg.cleanup(); } catch (e) {}
        return new Promise(function (resolve) {
          canvas.toBlob(function (b) {
            canvas.width = 0;
            canvas.height = 0;   // 立刻放掉画布内存
            resolve(b);
          }, 'image/jpeg', 0.82);
        });
      });
    });
  }
  function trimPdfUrls() {
    if (pdfUrlOrder.length <= PDF_URL_MAX) return;
    var drop = pdfUrlOrder.slice(0, pdfUrlOrder.length - PDF_URL_MAX);
    pdfUrlOrder = pdfUrlOrder.slice(-PDF_URL_MAX);
    drop.forEach(function (id) {
      if (id === curPid) { pdfUrlOrder.push(id); return; }
      var u = urlCache[id];
      if (u) {
        try { URL.revokeObjectURL(u); } catch (e) {}
        delete urlCache[id];
      }
    });
  }
  // 书架封面：小图，单独缓存，不污染页面缓存
  function pdfCoverUrl(bookId, key, pageIdx) {
    if (coverUrls[bookId]) return Promise.resolve(coverUrls[bookId]);
    return renderPdfPageBlob(key, pageIdx, 360).then(function (b) {
      if (!b) return '';
      var u = URL.createObjectURL(b);
      coverUrls[bookId] = u;
      return u;
    }).catch(function () { return ''; });
  }

  /* ---------------- PDF → 图片：整章转存一次，以后就是普通图片 ---------------- */
  // 思路：不再「每次翻页都现场去解 86MB 的 PDF」，而是在打开这一章时逐页拆成 JPEG 存进库存。
  // 拆一页存一页，中途退出下次从没拆的那页接着来；拆完把 PDF 原件删掉，手机不占空间。
  var PDF_CONV_W = 1100;        // 拆图宽度：字看得清，又不至于一页几十 MB
  var pdfConvRunning = {};      // key -> state
  var pdfConvFailed = {};       // key -> true：这一章拆不动了，别再自动重试（避免死循环）

  function pdfPageIdFor(key, i) { return PDF_PREFIX + key + ':' + i; }

  // 拆完一本就把它的 pdf 文档对象丢掉，把那几十 MB 内存还给系统
  function dropOnePdfDoc(key) {
    if (!pdfDocs[key]) return;
    var p = pdfDocs[key];
    delete pdfDocs[key];
    p.then(function (doc) { try { doc.destroy(); } catch (e) {} }).catch(function () {});
  }

  // 用手里这份 blob 直接建 doc，省掉再从库里读一次的 86MB 内存
  function pdfDocFromBlob(key, blob) {
    if (pdfDocs[key]) return pdfDocs[key];
    dropPdfDocs(key);
    pdfDocs[key] = loadPdfLib().then(function (lib) {
      var url = URL.createObjectURL(blob);
      // 同样注意：getDocument 不能加 maxImageSize，否则整页图像会被跳过画成白页
      return lib.getDocument({
        url: url,
        isEvalSupported: false,
        disableFontFace: true,
        disableAutoFetch: true,
        disableStream: true
      }).promise;
    });
    pdfDocs[key].catch(function () { delete pdfDocs[key]; });
    return pdfDocs[key];
  }

  function convertPdfChapter(key, total, blob, onProgress) {
    if (pdfConvRunning[key]) return pdfConvRunning[key].p;
    var state = { done: 0, total: total || 0, p: null };
    pdfConvRunning[key] = state;
    var docP = blob ? pdfDocFromBlob(key, blob) : pdfDocFor(key);
    state.p = docP.then(function (doc) {
      var n = doc.numPages || total || 0;
      state.total = n;
      var i = 0;
      function step() {
        if (i >= n) return Promise.resolve();
        var pid = pdfPageIdFor(key, i);
        var at = i;
        i++;
        return getPage(pid).catch(function () { return null; }).then(function (exist) {
          if (exist) {
            state.done++;
            if (onProgress) onProgress(state);
            return null;
          }
          return renderPdfPageBlob(key, at, PDF_CONV_W).then(function (b) {
            if (!b) throw new Error('第 ' + (at + 1) + ' 页没画出来');
            return putPage(pid, b).then(function () {
              state.done++;
              if (onProgress) onProgress(state);
            });
          });
        }).then(function () {
          // 每 4 页把主线程让出来一次，别让 iOS 一口气攒爆内存
          if (i % 4 === 0) return new Promise(function (r) { setTimeout(r, 0); });
        }).then(step);
      }
      return step().then(function () { return state.done; });
    });
    state.p.then(function () { delete pdfConvRunning[key]; },
                 function () { delete pdfConvRunning[key]; });
    return state.p;
  }

  function pdfProgEl() {
    var d = el('mc-pdfprog');
    if (d) return d;
    var page = el('page-comic');
    if (!page) return null;
    d = document.createElement('div');
    d.className = 'mc-pdfprog';
    d.id = 'mc-pdfprog';
    d.innerHTML =
      '<div class="mc-pdfprog-t" id="mc-pdfprog-t">准备中…</div>' +
      '<div class="mc-pdfprog-bar"><i id="mc-pdfprog-i"></i></div>' +
      '<div class="mc-pdfprog-s">拆一次就好，以后翻这章跟普通图片一样快</div>';
    page.appendChild(d);
    return d;
  }
  function showPdfProg(txt, pct) {
    var d = pdfProgEl();
    if (!d) return;
    d.classList.add('on');
    var t = el('mc-pdfprog-t'), b = el('mc-pdfprog-i');
    if (t) t.textContent = txt;
    if (b) b.style.width = Math.max(2, Math.min(100, pct || 0)) + '%';
  }
  function hidePdfProg() {
    var d = el('mc-pdfprog');
    if (d) d.classList.remove('on');
  }

  // 阅读器里遇到没拆完的一章：就地拆
  function preparePdfChapter(ch, key) {
    if (!ch || !key) return;
    if (pdfConvRunning[key]) return;
    showPdfProg('正在把这章转成图片 0 / ' + (ch.n || 0), 0);
    convertPdfChapter(key, ch.n, null, function (st) {
      showPdfProg('正在把这章转成图片 ' + st.done + ' / ' + st.total,
        st.total ? (st.done / st.total * 100) : 0);
    }).then(function (d) {
      ch.conv = d;
      saveBooks();
      hidePdfProg();
      dropOnePdfDoc(key);
      if (d >= (ch.n || 0)) delPdfs([key]).catch(function () {});
      if (cur && chapterOfPdfKey(key)) paintPage();
    }).catch(function (e) {
      hidePdfProg();
      pdfConvFailed[key] = true;
      if (typeof window.mzToast === 'function') {
        window.mzToast('这章没拆完：' + ((e && e.message) || '未知原因'));
      }
      if (cur) paintPage();
    });
  }


  function blobFromSource(src) {
    if (src instanceof Blob) return Promise.resolve(src);
    if (typeof src === 'string') {
      return fetch(src).then(function (r) { return r.blob(); });
    }
    return Promise.resolve(null);
  }

  /* ---------------- 内置示例书（第一次打开就有书架，不是白板） ---------------- */
  var SAMPLE_FLAG = 'momo_comic_sample_v3';
  var OLD_NAMES = ['示例 · 怎么用', '示例漫画'];
  var FONT = 'PingFang SC,Helvetica,Arial,sans-serif';

  var SAMPLES = [
    { name: '夜航船', tag: '悬疑', total: 6 },
    { name: '雨天便利店', tag: '日常', total: 5 },
    { name: '空白练习本', tag: '练习', total: 4 }
  ];

  function svgData(inner, w, h) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h +
      '" viewBox="0 0 ' + w + ' ' + h + '">' + inner + '</svg>'
    );
  }
  function m(x, y, size, fill, txt) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="' + FONT +
      '" font-size="' + size + '" fill="' + fill + '">' + txt + '</text>';
  }

  function sampleCover(s, i) {
    var art;
    if (i % 3 === 0) {
      art =
        '<circle cx="300" cy="286" r="112" fill="none" stroke="#c6bda9" stroke-width="7"/>' +
        '<path d="M120 470 H480" stroke="#d8cfbb" stroke-width="7"/>' +
        '<path d="M120 512 H480" stroke="#e3dac7" stroke-width="7"/>' +
        '<path d="M300 214 v58" stroke="#b3aa9c" stroke-width="6" stroke-linecap="round"/>';
    } else if (i % 3 === 1) {
      art =
        '<rect x="156" y="196" width="288" height="286" rx="12" fill="none" stroke="#c6bda9" stroke-width="7"/>' +
        '<path d="M156 398 H444" stroke="#d8cfbb" stroke-width="6"/>' +
        '<path d="M210 128 v42 M262 108 v62 M314 128 v42 M366 108 v62" stroke="#d8cfbb" stroke-width="6" stroke-linecap="round"/>';
    } else {
      art =
        '<path d="M136 180 H464 M136 258 H464 M136 336 H464 M136 414 H464" stroke="#ddd4c1" stroke-width="6"/>' +
        '<path d="M182 158 V438 M278 158 V438 M374 158 V438" stroke="#ddd4c1" stroke-width="6"/>' +
        '<path d="M182 158 L374 438" stroke="#b6ada0" stroke-width="6" stroke-linecap="round"/>';
    }
    return svgData(
      '<rect width="600" height="800" fill="#f4f1ea"/>' + art +
      '<text x="52" y="640" font-family="' + FONT + '" font-size="56" fill="#2a2925">' + esc(s.name) + '</text>',
      600, 800);
  }

  function samplePage(s, no) {
    var body;
    if (no === 1) {
      body =
        m(390, 470, 46, '#2a2925', esc(s.name)) +
        '<path d="M330 512 h120" stroke="#cfc6b6" stroke-width="3" stroke-linecap="round"/>' +
        m(390, 574, 24, '#8e877a', esc(s.tag) + ' · 占位漫画') +
        m(390, 644, 24, '#a8a091', '随便翻，试试手势和翻页') +
        m(390, 694, 24, '#a8a091', '右上 ⇄ 切上下滚动 · ⋯ 里能改名删除');
    } else {
      body =
        m(390, 700, 240, '#2a2925', String(no)) +
        m(390, 790, 29, '#8e877a', '第 ' + no + ' 页 / 共 ' + s.total + ' 页') +
        (no === s.total
          ? m(390, 866, 25, '#a8a091', '这本到底了 · 去导入你自己的漫画')
          : m(390, 866, 25, '#a8a091', '继续翻'));
    }
    return svgData(
      '<rect width="780" height="1170" fill="#f7f4ee"/>' + body +
      '<text x="62" y="1104" font-family="' + FONT + '" font-size="23" fill="#b6ae9f">' + no + ' / ' + s.total + '</text>' +
      '<path d="M62 1060 h656" stroke="#e2dbcd" stroke-width="2"/>',
      780, 1170);
  }

  function samplePages(s) {
    var out = [];
    for (var i = 1; i <= s.total; i++) out.push(samplePage(s, i));
    return out;
  }

  /* ---------------- 「空白练习本」= 使用说明：把漫画搬到手机上 ---------------- */
  var TUT_FLAG = 'momo_comic_tut_v1';
  var TUT_NAME = '空白练习本';

  function tutPage(blocks, no, total) {
    var y = 172;
    var out = '<rect width="780" height="1170" fill="#f7f4ee"/>';
    out += '<path d="M72 96 h636" stroke="#e2dbcd" stroke-width="2"/>';
    blocks.forEach(function (b) {
      if (b.gap) { y += b.gap; return; }
      if (b.hr) {
        out += '<path d="M72 ' + y + ' h120" stroke="#d8cfbb" stroke-width="4" stroke-linecap="round"/>';
        y += 46; return;
      }
      if (b.h) {
        String(b.h).split('\n').forEach(function (line) {
          out += '<text x="72" y="' + y + '" font-family="' + FONT + '" font-size="60" fill="#2a2925">' + esc(line) + '</text>';
          y += 86;
        });
        return;
      }
      if (b.s) {
        String(b.s).split('\n').forEach(function (line) {
          out += '<text x="72" y="' + y + '" font-family="' + FONT + '" font-size="38" fill="#2a2925">' + esc(line) + '</text>';
          y += 62;
        });
        return;
      }
      if (b.n) {
        y += 16;
        out += '<circle cx="104" cy="' + (y - 12) + '" r="27" fill="#ece5d6"/>';
        out += '<text x="104" y="' + (y - 1) + '" text-anchor="middle" font-family="' + FONT + '" font-size="27" fill="#5a5347">' + esc(b.n) + '</text>';
        out += '<text x="150" y="' + y + '" font-family="' + FONT + '" font-size="34" fill="#2a2925">' + esc(b.t) + '</text>';
        y += 70; return;
      }
      if (b.p) {
        String(b.p).split('\n').forEach(function (line) {
          out += '<text x="72" y="' + y + '" font-family="' + FONT + '" font-size="30" fill="#3b382f">' + esc(line) + '</text>';
          y += 56;
        });
        y += 18; return;
      }
      if (b.u) {
        out += '<text x="150" y="' + y + '" font-family="' + FONT + '" font-size="28" fill="#6b6455">' + esc(b.u) + '</text>';
        y += 48; return;
      }
      if (b.q) {
        out += '<text x="72" y="' + y + '" font-family="' + FONT + '" font-size="30" fill="#2a2925">Q　' + esc(b.q) + '</text>';
        y += 46;
        String(b.a).split('\n').forEach(function (line) {
          out += '<text x="72" y="' + y + '" font-family="' + FONT + '" font-size="28" fill="#6b6455">' + esc(line) + '</text>';
          y += 44;
        });
        y += 26; return;
      }
      if (b.note) {
        out += '<text x="72" y="' + y + '" font-family="' + FONT + '" font-size="24" fill="#a09989">' + esc(b.note) + '</text>';
        y += 44; return;
      }
    });
    out += '<path d="M72 1060 h636" stroke="#e2dbcd" stroke-width="2"/>';
    out += '<text x="72" y="1104" font-family="' + FONT + '" font-size="23" fill="#b6ae9f">' + no + ' / ' + total + '</text>';
    out += '<text x="708" y="1104" text-anchor="end" font-family="' + FONT + '" font-size="23" fill="#b6ae9f">' + esc(TUT_NAME) + '</text>';
    return svgData(out, 780, 1170);
  }

  var TUT_BLOCKS = [
    [
      { note: '看漫画 · 使用说明' },
      { gap: 104 },
      { h: '把漫画\n搬到手机上' },
      { hr: 1 },
      { gap: 8 },
      { p: '手机自己解不动整本的扫描件，\n会直接闪退。\n让电脑先把它转成图片，\n再整本搬到手机上。' },
      { gap: 26 },
      { note: '共 6 页 · 最后一页是常见问题' }
    ],
    [
      { s: '第一步 · 在电脑上转好' },
      { gap: 20 },
      { n: '1', t: '电脑 Chrome 打开' },
      { u: 'momo-phone.pages.dev/phone' },
      { gap: 14 },
      { n: '2', t: '进「看漫画」，点导入' },
      { p: '选你的 PDF。一个 PDF 就是一话，\n整本 86MB 也可以。' },
      { n: '3', t: '等它一页页转成图片' },
      { p: '封面出现图，就说明转好了。' },
      { gap: 10 },
      { note: '这一步一定在电脑上做。' }
    ],
    [
      { s: '第二步 · 导出成一个文件' },
      { gap: 20 },
      { n: '1', t: '在书架长按这本书' },
      { n: '2', t: '点「导出这本书」' },
      { gap: 8 },
      { p: '会下载一个 书名.mcbook 文件。\n一本书一个文件，话数都带在里面。' },
      { gap: 18 },
      { note: '没转完也能导出，会边导出边补转，慢一点。' }
    ],
    [
      { s: '第三步 · 传到手机' },
      { gap: 20 },
      { n: '1', t: '把 .mcbook 发给自己' },
      { p: '微信发给自己，或文件传输助手。' },
      { n: '2', t: '在手机上存到「文件」' },
      { p: '点开它 → 用其他应用打开 →\n存到「文件」App。' },
      { n: '3', t: '回小手机导入' },
      { p: '看漫画 → 导入 → 选这个 .mcbook。' },
      { gap: 10 },
      { note: '整本连章节一次进书架，不用解压。' }
    ],
    [
      { s: '为什么不直接在\n手机上传' },
      { gap: 20 },
      { p: '整本扫描件要浏览器全部读进内存。\n手机内存不够，页面会被系统杀掉，\n就是直接闪退，连进度条都出不来。' },
      { p: '电脑内存大，一本几十秒就转完。\n转完以后翻页走的是图片，很轻，\n就不会再崩了。' },
      { gap: 10 },
      { note: '只需要搬一次，之后一直能看。' }
    ],
    [
      { s: '常见问题' },
      { gap: 22 },
      { q: '找不到下载的文件？', a: '在电脑的「下载」文件夹，\n或浏览器右上角的下载记录里。' },
      { q: '微信里打不开？', a: '点右上角「用其他应用打开」，\n先存到「文件」，再回小手机导入。' },
      { q: '一次能搬几本？', a: '一个文件就是一本。\n多本分别导出、分别导入。' },
      { q: '以前导入失败的旧书？', a: '删掉它，按这三步重走一次。' }
    ]
  ];

  function tutSources() {
    var total = TUT_BLOCKS.length;
    return TUT_BLOCKS.map(function (blocks, i) { return tutPage(blocks, i + 1, total); });
  }

  function upgradeTutorial() {
    try { if (localStorage.getItem(TUT_FLAG)) return; } catch (e) {}
    var b = null;
    for (var i = 0; i < books.length; i++) if (books[i].name === TUT_NAME) { b = books[i]; break; }
    var srcs = tutSources();
    if (!b) {
      addBookFromSources(TUT_NAME, srcs, { tag: '练习', chapter: '把漫画搬到手机上', cover: srcs[0] }, true).then(function () {
        try { localStorage.setItem(TUT_FLAG, '1'); } catch (e) {}
        renderShelf();
      });
      return;
    }
    var id = b.id;
    var oldPages = (b.pages || []).slice();
    var pages = [];
    var chain = Promise.resolve();
    srcs.forEach(function (src, i) {
      chain = chain.then(function () {
        return blobFromSource(src).then(function (blob) {
          if (!blob) return;
          var pid = id + '-t' + i;
          return putPage(pid, blob).then(function () { pages.push(pid); });
        });
      });
    });
    chain.then(function () {
      if (!pages.length) return;
      b.pages = pages;
      b.chapters = [{ id: 'ct1', title: '把漫画搬到手机上', n: pages.length }];
      b.last = 0;
      b.tag = '练习';
      b.cover = srcs[0];
      saveBooks();
      renderShelf();
      try { localStorage.setItem(TUT_FLAG, '1'); } catch (e) {}
      var keep = {};
      pages.forEach(function (p) { keep[p] = 1; });
      delPages(oldPages.filter(function (p) { return !keep[p]; }));
    });
  }

  function migrateSample() {
    var stale = books.filter(function (b) { return OLD_NAMES.indexOf(b.name) >= 0; });
    if (!stale.length) return;
    stale.forEach(function (b) { releaseUrls(b); delPages(b.pages); });
    books = books.filter(function (b) { return OLD_NAMES.indexOf(b.name) < 0; });
    saveBooks();
  }

  function seedSamples() {
    if (books.length) return Promise.resolve();
    try { if (localStorage.getItem(SAMPLE_FLAG)) return; } catch (e) {}
    try { localStorage.setItem(SAMPLE_FLAG, '1'); } catch (e) {}
    var chain = Promise.resolve();
    SAMPLES.forEach(function (s, i) {
      chain = chain.then(function () {
        return addBookFromSources(s.name, samplePages(s), { tag: s.tag, cover: sampleCover(s, i) }, true);
      });
    });
    return chain.then(function () { renderShelf(); });
  }

  /* ---------------- 内置真人短篇（免费的原创样片，看效果用） ---------------- */
  var DEMO_FLAG = 'momo_comic_demo_v1';
  var DEMO = { name: '月光信', tag: '短篇', total: 5, dir: 'assets/comic/moonlight/' };

  function seedDemo() {
    for (var i = 0; i < books.length; i++) if (books[i].name === DEMO.name) return;
    try { if (localStorage.getItem(DEMO_FLAG)) return; } catch (e) {}
    var src = [];
    for (var k = 1; k <= DEMO.total; k++) src.push(DEMO.dir + k + '.jpg');
    addBookFromSources(DEMO.name, src, { tag: DEMO.tag, cover: DEMO.dir + '1.jpg' }, true).then(function () {
      try { localStorage.setItem(DEMO_FLAG, '1'); } catch (e) {}
      renderShelf();
    });
  }

  /* ---------------- 书架首页 ---------------- */
  function allTags() {
    var seen = {};
    var out = ['全部'];
    books.forEach(function (b) {
      var t = b.tag || '导入';
      if (!seen[t]) { seen[t] = 1; out.push(t); }
    });
    return out;
  }

  function cardHTML(b) {
    var p = b.pages.length;
    var at = Math.min((b.last || 0) + 1, p);
    ensureChapters(b);
    var meta = at + ' / ' + p + ' 页';
    if (b.chapters.length > 1) meta = chTitle(b, chIndexOfPage(b, at - 1)) + ' · ' + meta;
    return '<div class="mc-hs-card" data-id="' + b.id + '">' +
      '<div class="mc-hs-cover" data-cover="' + b.id + '"><span class="mc-cover-ph">册</span></div>' +
      '<div class="mc-hs-info">' +
        '<span class="mc-hs-tag">' + esc(b.tag || '导入') + '</span>' +
        '<div class="mc-hs-name">' + esc(b.name) + '</div>' +
        '<div class="mc-hs-meta">' + esc(meta) + '</div>' +
      '</div>' +
    '</div>';
  }

  function renderShelf() {
    var body = el('mc-body');
    if (!body) return;
    if (!books.length) {
      body.innerHTML =
        '<div class="mc-empty">' +
          '<div class="mc-empty-ico">册</div>' +
          '<p>书架还是空的</p>' +
          '<span>点右上角「导入」，选漫画图片或 PDF<br>图片一次可选很多张，PDF 一个文件就是一话</span>' +
          '<button class="mc-empty-btn" onclick="comicPick()">选文件导入</button>' +
        '</div>';
      return;
    }
    var list = books.slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    var tabs = allTags();
    body.innerHTML =
      '<div class="mc-search">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.2"/><path d="M15.4 15.4L20 20"/></svg>' +
        '<input id="mc-search-input" type="search" placeholder="搜书名" autocomplete="off" value="' + esc(shelfKw) + '">' +
      '</div>' +
      '<div class="mc-sec"><b>接着看</b><em>' + list.length + ' 本</em></div>' +
      '<div class="mc-hs" id="mc-hs">' + list.slice(0, 4).map(cardHTML).join('') + '</div>' +
      '<div class="mc-sec"><b>书架</b><em id="mc-count"></em></div>' +
      '<div class="mc-tabs" id="mc-tabs">' + tabs.map(function (t) {
        return '<button class="mc-tab' + (t === shelfTag ? ' on' : '') + '" data-tag="' + esc(t) + '">' + esc(t) + '</button>';
      }).join('') + '</div>' +
      '<div class="mc-shelf" id="mc-grid"></div>';

    bindShelf(body);
    paintCovers(body);
    renderGrid();
  }

  function visibleBooks() {
    var kw = shelfKw.toLowerCase();
    var list = books.filter(function (b) {
      if (shelfTag !== '全部' && (b.tag || '导入') !== shelfTag) return false;
      if (kw && String(b.name).toLowerCase().indexOf(kw) < 0) return false;
      return true;
    });
    return list.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }

  function renderGrid() {
    var grid = el('mc-grid');
    if (!grid) return;
    var list = visibleBooks();
    var cnt = el('mc-count');
    if (cnt) cnt.textContent = '共 ' + list.length + ' 本';
    if (!list.length) {
      grid.innerHTML = '<div class="mc-none">没有找到这本，换个词或者切回「全部」</div>';
      return;
    }
    grid.innerHTML = list.map(function (b) {
      var p = b.pages.length;
      var at = Math.min((b.last || 0) + 1, p);
      ensureChapters(b);
      var meta = (b.tag || '导入') + ' · ' + p + ' 页';
      if (b.chapters.length > 1) meta = (b.tag || '导入') + ' · ' + b.chapters.length + ' 话 · ' + p + ' 页';
      return '<div class="mc-book" data-id="' + b.id + '">' +
        '<div class="mc-cover" data-cover="' + b.id + '"><span class="mc-cover-ph">册</span>' +
          '<span class="mc-prog">' + at + '/' + p + '</span>' +
        '</div>' +
        '<div class="mc-book-name">' + esc(b.name) + '</div>' +
        '<div class="mc-book-meta">' + esc(meta) + '</div>' +
      '</div>';
    }).join('') +
      '<div class="mc-addcard" onclick="comicPick()"><span>＋</span>导入</div>';
    paintCovers(grid);
    bindBooks(grid);
  }

  function paintCovers(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('[data-cover]'), function (node) {
      var book = findBook(node.getAttribute('data-cover'));
      if (!book) return;
      function put(u) {
        if (!u || !node) return;
        var ph = node.querySelector('.mc-cover-ph');
        if (ph) ph.remove();
        if (!node.querySelector('img')) node.insertAdjacentHTML('afterbegin', '<img src="' + u + '" alt="">');
      }
      if (book.cover) { put(book.cover); return; }
      if (!book.pages.length) return;
      var first = book.pages[0];
      if (isPdfPageId(first)) {
        // 书架不渲染 PDF 封面：86MB 的扫描本一渲染就把 iOS 内存吃光，
        // 后面点开书必崩。这里只挂个角标。
        node.classList.add('is-pdf');
        return;
      }
      pageUrl(first).then(put);
    });
  }

  function bindShelf(body) {
    var box = body.querySelector('.mc-hs');
    if (box) {
      Array.prototype.forEach.call(box.querySelectorAll('.mc-hs-card'), function (node) {
        node.addEventListener('click', function () { openBook(node.getAttribute('data-id')); });
      });
    }
    var tabs = body.querySelector('#mc-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var btn = e.target.closest('.mc-tab');
        if (!btn) return;
        shelfTag = btn.getAttribute('data-tag');
        Array.prototype.forEach.call(tabs.querySelectorAll('.mc-tab'), function (n) {
          n.classList.toggle('on', n === btn);
        });
        renderGrid();
      });
    }
    var input = body.querySelector('#mc-search-input');
    if (input) {
      input.addEventListener('input', function () {
        shelfKw = input.value.trim();
        renderGrid();
      });
    }
  }

  /* ---------------- 书架长按：这本的操作 ---------------- */
  var bkTarget = null;
  function openBkSheet(id) {
    var b = findBook(id);
    if (!b) return;
    bkTarget = b;
    var box = el('mc-bk');
    var t = el('mc-bk-title');
    if (t) t.textContent = '《' + b.name + '》  ' + (b.chapters ? (ensureChapters(b).length) : 0) + ' 话';
    if (box) box.classList.add('on');
  }
  function closeBkSheet() {
    var box = el('mc-bk');
    if (box) box.classList.remove('on');
  }
  function bkAppend() {
    var b = bkTarget;
    closeBkSheet();
    if (!b) return;
    cur = b;
    if (typeof window.mzToast === 'function') window.mzToast('选几个文件追加到《' + b.name + '》…');
    var input = el('mc-file-next');
    if (input) input.click();
  }
  function bkRename() {
    var b = bkTarget;
    closeBkSheet();
    if (!b) return;
    var nm = window.prompt('改个名字', b.name);
    if (nm == null) return;
    nm = String(nm).trim();
    if (!nm) return;
    b.name = nm;
    saveBooks();
    renderShelf();
    if (cur && cur.id === b.id) { var rn = el('mc-rname'); if (rn) rn.textContent = nm; }
  }
  function bkExport() {
    var b = bkTarget;
    closeBkSheet();
    if (!b) return;
    exportBookPack(b);
  }
  function bkDelete() {    var b = bkTarget;
    closeBkSheet();
    if (!b) return;
    if (!window.confirm('删掉《' + b.name + '》吗？')) return;
    deleteBook(b.id);
  }

  function bindBooks(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('.mc-book'), function (node) {
      var id = node.getAttribute('data-id');
      node.addEventListener('pointerdown', function () {
        longPressFired = false;
        clearTimeout(longPressTimer);
        longPressTimer = setTimeout(function () {
          longPressFired = true;
          openBkSheet(id);
        }, 550);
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

  function dropBookPdfs(book) {
    if (!book) return;
    var keys = [];
    (book.chapters || []).forEach(function (c) { if (c && c.pdf) keys.push(c.pdf); });
    if (keys.length) delPdfs(keys);
    keys.forEach(function (k) {
      if (!pdfDocs[k]) return;
      var p = pdfDocs[k];
      delete pdfDocs[k];
      p.then(function (d) { try { d.destroy(); } catch (e) {} }).catch(function () {});
    });
    if (coverUrls[book.id]) {
      try { URL.revokeObjectURL(coverUrls[book.id]); } catch (e) {}
      delete coverUrls[book.id];
    }
  }

  function deleteBook(id) {
    var book = findBook(id);
    if (!book) return;
    releaseUrls(book);
    delPages(book.pages);
    dropBookPdfs(book);
    books = books.filter(function (b) { return b.id !== id; });
    saveBooks();
    if (books.length && allTags().indexOf(shelfTag) < 0) shelfTag = '全部';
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
    var input = el('mc-file');
    // 书籍包（.mcbook）：电脑上转好的一整本，选一个文件就直接进书架
    var packs = files.filter(isBookPack);
    if (packs.length) {
      if (input) input.value = '';
      if (typeof window.mzToast === 'function') window.mzToast('正在导入书籍包…');
      var pkChain = Promise.resolve();
      packs.forEach(function (f) {
        pkChain = pkChain.then(function () {
          return importBookPack(f).then(function (n) {
            if (typeof window.mzToast === 'function') window.mzToast('书进来了 · ' + n + ' 页');
          });
        });
      });
      pkChain.catch(function (e) {
        if (typeof window.mzToast === 'function') window.mzToast('书籍包读不了：' + ((e && e.message) || '未知原因'));
      });
    }
    files = files.filter(function (f) { return !isBookPack(f); });
    if (!files.length) return;
    // PDF 走单独通道：一个 PDF = 一话
    var pdfs = files.filter(isPdf);
    if (pdfs.length) {
      importPdfs(pdfs, false).then(function (n) {
        if (input) input.value = '';
        if (typeof window.mzToast === 'function') {
          window.mzToast(n ? ('PDF 收好了 · ' + n + ' 页') : '这个 PDF 没读出页面');
        }
      }).catch(function (e) {
        if (input) input.value = '';
        if (typeof window.mzToast === 'function') window.mzToast('PDF 读不了：' + ((e && e.message) || '未知错误'));
      });
    }
    files = files.filter(function (f) { return !isPdf(f); });
    if (!files.length) return;
    var name = guessBookName(files);
    // 同名书已存在：当成新的一话接到后面（一章一章导入同一部漫画时不用手动操作）
    var same = null;
    if (name && name !== '未命名') {
      for (var i = 0; i < books.length; i++) {
        if (books[i].name === name) { same = books[i]; break; }
      }
    }
    if (same) {
      var t = guessChapterTitle(files) || ('第 ' + (ensureChapters(same).length + 1) + ' 话');
      if (typeof window.mzToast === 'function') window.mzToast('《' + name + '》已有，收成「' + t + '」…');
      appendChapter(same, files, t).then(function (n) {
        if (input) input.value = '';
        if (!n) {
          if (typeof window.mzToast === 'function') window.mzToast('这批图片读不出来');
          return;
        }
        if (cur && cur.id === same.id) {
          idx = same.pages.length - n;
          paintPage();
        }
        renderShelf();
        if (typeof window.mzToast === 'function') window.mzToast('《' + name + '》加了「' + t + '」· ' + n + ' 页');
      });
      return;
    }
    if (typeof window.mzToast === 'function') window.mzToast('正在收进书架…');
    addBookFromSources(name, files, { tag: '导入' }).then(function () {
      if (input) input.value = '';
      if (typeof window.mzToast === 'function') window.mzToast('收好了：' + name);
    });
  }
  // 从文件名猜书名：去掉 [汉化组]、第X话、尾部序号
  function guessBookName(files) {
    var base = String(files[0].name || '').replace(/\.[^.]+$/, '');
    var cleaned = base
      .replace(/\[[^\]]*\]|【[^】]*】|\([^)]*\)|（[^）]*）/g, ' ')
      .replace(/第\s*[0-9一二三四五六七八九十百零〇两]+\s*[话話章节集回卷]/g, ' ')
      .replace(/[\s_-]*(\d+)[\s_\-.)）]*$/g, ' ')
      .replace(/[\s_\-.:：]+$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return cleaned || base || '未命名';
  }

  /* ---------------- 章节 ---------------- */
  // 旧书没有 chapters，按「第 1 话」补上；单章书页数对不上时以 pages 为准
  function ensureChapters(b) {
    if (!b) return [];
    if (!Array.isArray(b.chapters) || !b.chapters.length) {
      b.chapters = [{ id: 'c1', title: '第 1 话', n: b.pages.length }];
      return b.chapters;
    }
    if (b.chapters.length === 1) b.chapters[0].n = b.pages.length;
    return b.chapters;
  }
  function chStart(b, i) {
    var s = 0;
    for (var k = 0; k < i; k++) s += (b.chapters[k].n || 0);
    return s;
  }
  function chIndexOfPage(b, pi) {
    if (!b || !b.chapters || !b.chapters.length) return 0;
    var s = 0;
    for (var k = 0; k < b.chapters.length; k++) {
      s += (b.chapters[k].n || 0);
      if (pi < s) return k;
    }
    return b.chapters.length - 1;
  }
  function chTitle(b, i) {
    var c = b && b.chapters ? b.chapters[i] : null;
    return c ? (c.title || ('第 ' + (i + 1) + ' 话')) : '';
  }
  function guessChapterTitle(files) {
    for (var i = 0; i < files.length; i++) {
      var mt = String(files[i].name || '').match(/第\s*([0-9一二三四五六七八九十百零〇两]+)\s*[话話章集回]/);
      if (mt) return '第 ' + mt[1] + ' 话';
    }
    return '';
  }
  // PDF 章的标题：优先「第X话」；和已有章撞名时改用完整文件名（一次导入合成一本时会撞）
  function chapterTitleFor(book, file) {
    var t = guessChapterTitle([file]) || '';
    var base = String((file && file.name) || '').replace(/\.[^.]+$/, '');
    if (!t) return base;
    var dup = false;
    ((book && book.chapters) || []).forEach(function (c) { if (c && c.title === t) dup = true; });
    return dup ? base : t;
  }
  // 把一批图作为新的一话接到这本书后面
  function appendChapter(book, sources, title) {
    var ids = [];
    var chain = Promise.resolve();
    sources.forEach(function (src, i) {
      chain = chain.then(function () {
        return blobFromSource(src).then(function (blob) {
          if (!blob) return;
          var pid = book.id + '-' + (book.pages.length + i);
          return putPage(pid, blob).then(function () { ids.push(pid); });
        });
      });
    });
    return chain.then(function () {
      if (!ids.length) return 0;
      var base = book.pages.length;
      if (!Array.isArray(book.chapters) || !book.chapters.length) {
        book.chapters = [{ id: 'c1', title: '第 1 话', n: base }];
      }
      book.pages = book.pages.concat(ids);
      var n = book.chapters.length;
      book.chapters.push({
        id: 'c' + (n + 1) + '-' + Date.now().toString(36),
        title: title || ('第 ' + (n + 1) + ' 话'),
        n: ids.length
      });
      saveBooks();
      return ids.length;
    });
  }
  /* ---------------- PDF：一个 PDF = 一话 ---------------- */
  var PDF_LIB_SRC = 'js/vendor/pdf.min.js';
  var PDF_WORKER_SRC = 'js/vendor/pdf.worker.min.js';
  var pdfLibPromise = null;
  function loadPdfLib() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfLibPromise) return pdfLibPromise;
    pdfLibPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = PDF_LIB_SRC;
      s.async = true;
      s.onload = function () {
        if (!window.pdfjsLib) { reject(new Error('PDF 组件没加载成功')); return; }
        try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC; } catch (e) {}
        resolve(window.pdfjsLib);
      };
      s.onerror = function () { reject(new Error('PDF 组件没加载成功')); };
      document.head.appendChild(s);
    });
    return pdfLibPromise;
  }
  function isPdf(f) {
    return /\.pdf$/i.test(String((f && f.name) || '')) || (f && f.type === 'application/pdf');
  }
  // 只读元信息：页数 + 首页宽高（不渲染任何页，86MB 的整本也能瞬间登记）
  function getPdfMeta(file) {
    return loadPdfLib().then(function (lib) {
      var url = URL.createObjectURL(file);
      function cleanup(doc) {
        try { if (doc) doc.destroy(); } catch (e) {}
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 20000);
      }
      return lib.getDocument({
        url: url,
        isEvalSupported: false,
        disableFontFace: true,
        disableAutoFetch: true,
        disableStream: true
      }).promise.then(function (doc) {
        return doc.getPage(1).then(function (pg) {
          var vp = pg.getViewport({ scale: 1 });
          var meta = { pages: doc.numPages, w: Math.round(vp.width) || 700, h: Math.round(vp.height) || 1000 };
          cleanup(doc);
          return meta;
        }).catch(function () {
          var meta = { pages: doc.numPages, w: 700, h: 1000 };
          cleanup(doc);
          return meta;
        });
      }).catch(function (e) {
        cleanup(null);
        throw e;
      });
    });
  }
  // 把若干 PDF 各当成一话收进去；intoCurrent 时接到当前这本后面
  // 中文数字转阿拉伯（一 ~ 九百九十九够用）
  function cnNum(s) {
    s = String(s == null ? '' : s);
    if (!s) return 0;
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    var d = { '零': 0, '〇': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
    var n = 0, cur = 0, seen = false;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (d[ch] !== undefined) { cur = d[ch]; seen = true; }
      else if (ch === '十') { n += (cur || 1) * 10; cur = 0; seen = true; }
      else if (ch === '百') { n += (cur || 1) * 100; cur = 0; seen = true; }
      else return 0;
    }
    return seen ? n + cur : 0;
  }
  // 从文件名里取话数，用来排顺序：先认「第X话」，再认尾部数字
  function chapterNoOf(file) {
    var base = String((file && file.name) || '').replace(/\.[^.]+$/, '');
    var m = base.match(/第\s*([0-9一二三四五六七八九十百零〇两]+)\s*[话話章节集回卷]/);
    if (m) { var v = cnNum(m[1]); if (v) return v; }
    var nums = base.match(/\d+/g);
    if (nums && nums.length) return parseInt(nums[nums.length - 1], 10) || 0;
    var t = base.match(/([0-9一二三四五六七八九十百零〇两]+)\s*$/);
    if (t) return cnNum(t[1]) || 0;
    return 0;
  }
  function findBookByName(nm) {
    if (!nm) return null;
    for (var i = 0; i < books.length; i++) if (books[i].name === nm) return books[i];
    return null;
  }
  // 一次导入多个 PDF：默认「一次导入 = 一本书」，一个 PDF = 一话
  // 只有这些书名全都已经在书架里（= 在给几本已有的书补话）时，才按书名分开接续
  function importPdfs(pdfs, intoCurrent) {
    if (!pdfs.length) return Promise.resolve(0);
    var groups = [];
    if (intoCurrent) {
      groups.push({ name: null, files: pdfs.slice() });
    } else {
      var map = {};
      pdfs.forEach(function (file) {
        var nm = guessBookName([file]) || '未命名';
        if (!map[nm]) { map[nm] = { name: nm, files: [] }; groups.push(map[nm]); }
        map[nm].files.push(file);
      });
      if (groups.length > 1) {
        var allExist = true;
        for (var q = 0; q < groups.length; q++) {
          if (!findBookByName(groups[q].name)) { allExist = false; break; }
        }
        if (!allExist) {
          // 合成一本：书名优先取能用的那个（跳过纯数字 / 未命名）
          var pick = '';
          for (var r = 0; r < groups.length; r++) {
            var gn = groups[r].name;
            if (gn && gn !== '未命名' && !/^[\d\s._-]+$/.test(gn)) { pick = gn; break; }
          }
          var allFiles = [];
          groups.forEach(function (g) { allFiles = allFiles.concat(g.files); });
          groups = [{ name: pick || groups[0].name, files: allFiles }];
        }
      }
    }
    groups.forEach(function (g) {
      g.files.sort(function (a, b) {
        var x = chapterNoOf(a), y = chapterNoOf(b);
        if (x && y && x !== y) return x - y;
        return naturalSort(a.name, b.name);
      });
    });
    var total = 0, gi = 0, totalGroups = groups.length;
    var chain = Promise.resolve();
    groups.forEach(function (g) {
      gi++;
      chain = chain.then(function () {
        return importOneGroup(g, intoCurrent, gi, totalGroups).then(function (n) { total += n; });
      });
    });
    return chain.then(function () {
      renderShelf();
      return total;
    });
  }
  /* ---------------- 书籍包 .mcbook：电脑上转好，一个文件搬到手机 ---------------- */
  // 格式：'MCBOOK1'(7B) + 清单长度(4B, LE) + 清单 JSON + 每页图片二进制（按清单顺序）
  // 手机端不用解压、不用一张张选图，选一个文件就整本进书架。
  var PACK_MAGIC = 'MCBOOK1';

  function isBookPack(f) {
    var n = String((f && f.name) || '');
    return /\.mcbook$/i.test(n);
  }

  function exportBookPack(book) {
    if (!book || !book.pages || !book.pages.length) {
      if (typeof window.mzToast === 'function') window.mzToast('这本书还没有页');
      return;
    }
    ensureChapters(book);
    var chMeta = (book.chapters || []).map(function (c) { return { title: c.title, n: c.n }; });
    var pageMeta = [];
    var parts = [];
    var chain = Promise.resolve();
    if (typeof window.mzToast === 'function') window.mzToast('正在打包《' + book.name + '》…');
    book.pages.forEach(function (pid) {
      chain = chain.then(function () {
        return getPage(pid).catch(function () { return null; }).then(function (blob) {
          if (blob) return blob;
          // 还有没拆完的 PDF 页：现场补拆一张再打包
          if (!isPdfPageId(pid)) return null;
          var info = parsePdfPage(pid);
          if (!info) return null;
          return renderPdfPageBlob(info.key, info.idx, PDF_CONV_W).catch(function () { return null; });
        }).then(function (blob) {
          if (!blob) return;
          pageMeta.push({ size: blob.size, type: blob.type || 'image/jpeg' });
          parts.push(blob);
        });
      });
    });
    chain.then(function () {
      if (!pageMeta.length) throw new Error('这本书没有可导出的页');
      var manifest = {
        v: 1,
        name: book.name,
        tag: book.tag || '导入',
        cover: book.cover || '',
        chapters: chMeta,
        pages: pageMeta
      };
      var json = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
      var head = new Uint8Array(11);
      for (var i = 0; i < 7; i++) head[i] = PACK_MAGIC.charCodeAt(i);
      var len = json.size;
      head[7] = len & 255; head[8] = (len >> 8) & 255; head[9] = (len >> 16) & 255; head[10] = (len >> 24) & 255;
      return new Blob([head, json].concat(parts), { type: 'application/octet-stream' });
    }).then(function (blob) {
      var name = String(book.name || '漫画').replace(/[\\/:*?"<>|]/g, '_') + '.mcbook';
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 120000);
      if (typeof window.mzToast === 'function') {
        window.mzToast('打包好了：' + name + ' · ' + (blob.size / 1024 / 1024).toFixed(1) + 'MB，去「文件」里找它发给手机');
      }
    }).catch(function (e) {
      if (typeof window.mzToast === 'function') window.mzToast('打包失败：' + ((e && e.message) || '未知原因'));
    });
  }

  function importBookPack(file) {
    return file.arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf);
      var magic = '';
      for (var i = 0; i < 7; i++) magic += String.fromCharCode(bytes[i]);
      if (magic !== PACK_MAGIC) throw new Error('这不是书籍包');
      var len = (bytes[7] | (bytes[8] << 8) | (bytes[9] << 16) | (bytes[10] << 24)) >>> 0;
      var manifest = JSON.parse(new TextDecoder('utf-8').decode(bytes.subarray(11, 11 + len)));
      var offset = 11 + len;
      var id = uid();
      var pages = [];
      var chain = Promise.resolve();
      (manifest.pages || []).forEach(function (pm, i) {
        chain = chain.then(function () {
          var blob = new Blob([bytes.subarray(offset, offset + pm.size)], { type: pm.type || 'image/jpeg' });
          offset += pm.size;
          var pid = id + '-' + i;
          return putPage(pid, blob).then(function () { pages.push(pid); });
        });
      });
      return chain.then(function () {
        if (!pages.length) throw new Error('这个包是空的');
        var book = {
          id: id,
          name: manifest.name || '导入的书',
          tag: manifest.tag || '导入',
          pages: pages,
          chapters: [],
          last: 0,
          createdAt: Date.now()
        };
        if (manifest.cover) book.cover = manifest.cover;
        var base = 0;
        (manifest.chapters || []).forEach(function (c, ci) {
          var n = Math.min(c.n || 0, pages.length - base);
          if (n <= 0) return;
          book.chapters.push({ id: 'c' + (ci + 1) + '-' + Date.now().toString(36), title: c.title || ('第 ' + (ci + 1) + ' 话'), n: n });
          base += n;
        });
        if (!book.chapters.length) book.chapters = [{ id: 'c1', title: '第 1 话', n: pages.length }];
        if (findBookByName(book.name)) book.name = book.name + '（导入）';
        books.push(book);
        saveBooks();
        renderShelf();
        return pages.length;
      });
    });
  }

  function importOneGroup(g, intoCurrent, gi, totalGroups) {
    var files = g.files;
    var book = null;
    if (intoCurrent && cur) book = cur;
    else if (g.name && g.name !== '未命名') book = findBookByName(g.name);
    var done = 0;
    var chain = Promise.resolve();
    files.forEach(function (file, fi) {
      chain = chain.then(function () {
        if (typeof window.mzToast === 'function') {
          var label = totalGroups > 1
            ? ('《' + (g.name || '未命名') + '》 ' + (fi + 1) + '/' + files.length + ' 话')
            : ((fi + 1) + ' / ' + files.length + ' 个文件');
          window.mzToast('正在登记 ' + label + '…');
        }
        return getPdfMeta(file).then(function (meta) {
          if (!book) {
            book = {
              id: uid(),
              name: g.name || (intoCurrent && cur ? cur.name : '未命名'),
              tag: '导入',
              pages: [],
              chapters: [],
              last: 0,
              createdAt: Date.now()
            };
            books.push(book);
          }
          var title = chapterTitleFor(book, file);
          var base0 = book.pages.length;
          if (!Array.isArray(book.chapters) || !book.chapters.length) {
            if (base0 > 0) book.chapters = [{ id: 'c1', title: '第 1 话', n: base0 }];
            else book.chapters = [];
          }
          var key = book.id + '-p' + (book.chapters.length + 1) + '-' + Date.now().toString(36);
          // 存 PDF 只是为了「中途断了还能接着拆」，存不进去也不影响拆图，所以失败不阻断
          return putPdf(key, file).catch(function () { return null; }).then(function () {
            var ids = [];
            for (var p = 0; p < meta.pages; p++) ids.push(PDF_PREFIX + key + ':' + p);
            book.pages = book.pages.concat(ids);
            var n = book.chapters.length;
            book.chapters.push({
              id: 'c' + (n + 1) + '-' + Date.now().toString(36),
              title: title || ('第 ' + (n + 1) + ' 话'),
              n: meta.pages,
              pdf: key,
              pw: meta.w,
              ph: meta.h
            });
            var chNew = book.chapters[book.chapters.length - 1];
            saveBooks();
            renderShelf();
            done += meta.pages;
            // 导入完顺手把这章拆成图片：以后看书不用再解 PDF，也能随时中断续拆
            var bkLabel = (book && book.name) ? ('《' + book.name + '》') : '';
            showPdfProg('正在转成图片 ' + bkLabel + ' 0 / ' + meta.pages, 0);
            return convertPdfChapter(key, meta.pages, file, function (st) {
              showPdfProg('正在转成图片 ' + bkLabel + ' ' + st.done + ' / ' + st.total,
                st.total ? (st.done / st.total * 100) : 0);
            }).then(function (d) {
              chNew.conv = d;
              saveBooks();
              hidePdfProg();
              dropOnePdfDoc(key);
              if (d >= meta.pages) delPdfs([key]).catch(function () {});
            }).catch(function (e) {
              hidePdfProg();
              if (typeof window.mzToast === 'function') {
                window.mzToast('这一话只转了一部分，打开时会接着转');
              }
            });
          });
        });
      });
    });
    return chain.then(function () {
      if (book && cur && cur.id === book.id && done) {
        idx = book.pages.length - done;
        paintPage();
      }
      return done;
    });
  }
  function pickNextFiles() {
    closeMenu();
    if (!cur) return;
    var input = el('mc-file-next');
    if (input) input.click();
  }
  function onNextFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    var input = el('mc-file-next');
    if (input) input.value = '';
    if (!files.length || !cur) return;
    files.sort(function (a, b) { return naturalSort(a.name, b.name); });
    var pdfs = files.filter(isPdf);
    if (pdfs.length) {
      importPdfs(pdfs, true).then(function (n) {
        if (typeof window.mzToast === 'function') window.mzToast(n ? ('PDF 加好了 · ' + n + ' 页') : '这个 PDF 没读出页面');
      }).catch(function (e) {
        if (typeof window.mzToast === 'function') window.mzToast('PDF 读不了：' + ((e && e.message) || '未知错误'));
      });
    }
    files = files.filter(function (f) { return !isPdf(f); });
    if (!files.length) return;
    var book = cur;
    ensureChapters(book);
    var title = guessChapterTitle(files) || ('第 ' + (book.chapters.length + 1) + ' 话');
    if (typeof window.mzToast === 'function') window.mzToast('正在导入「' + title + '」…');
    appendChapter(book, files, title).then(function (n) {
      if (!n) {
        if (typeof window.mzToast === 'function') window.mzToast('这批图片读不出来');
        return;
      }
      idx = book.pages.length - n;
      paintPage();
      if (typeof window.mzToast === 'function') window.mzToast('加好了：' + title + ' · ' + n + ' 页');
    });
  }

  function addBookFromSources(name, sources, meta, quiet) {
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
      var book = {
        id: id,
        name: name || '未命名',
        tag: (meta && meta.tag) || '导入',
        pages: pages,
        chapters: [{ id: 'c1', title: (meta && meta.chapter) || '第 1 话', n: pages.length }],
        last: 0,
        createdAt: Date.now()
      };
      if (meta && meta.cover) book.cover = meta.cover;
      books.push(book);
      saveBooks();
      if (!quiet) renderShelf();
    });
  }

  /* ---------------- 阅读器的显示设置：背景 / 亮度 / 方向 ---------------- */
  var BG_KEY = 'momo_comic_bg';
  var DIM_KEY = 'momo_comic_dim';
  var DIR_KEY = 'momo_comic_dir';
  var readerBg = '';
  var readerDim = 0;
  var readerDir = 'ltr';

  function applyReaderPrefs() {
    var r = el('mc-reader');
    if (r) {
      if (readerBg) r.setAttribute('data-mcbg', readerBg);
      else r.removeAttribute('data-mcbg');
    }
    var dimmer = el('mc-dimmer');
    if (dimmer) dimmer.style.opacity = String(readerDim / 100);
    var range = el('mc-dim-range');
    if (range) range.value = readerDim;
    Array.prototype.forEach.call(document.querySelectorAll('#mc-swatches .mc-swatch'), function (n) {
      n.classList.toggle('on', n.getAttribute('data-bg') === readerBg);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#mc-dirs .mc-dir'), function (n) {
      n.classList.toggle('on', n.getAttribute('data-dir') === readerDir);
    });
  }
  function setReaderBg(v) {
    readerBg = (v === readerBg) ? '' : v;
    try { localStorage.setItem(BG_KEY, readerBg); } catch (e) {}
    applyReaderPrefs();
  }
  function setReaderDim(v) {
    readerDim = Math.max(0, Math.min(60, parseInt(v, 10) || 0));
    try { localStorage.setItem(DIM_KEY, String(readerDim)); } catch (e) {}
    applyReaderPrefs();
  }
  function setReaderDir(v) {
    readerDir = (v === 'rtl') ? 'rtl' : 'ltr';
    try { localStorage.setItem(DIR_KEY, readerDir); } catch (e) {}
    applyReaderPrefs();
    if (typeof window.mzToast === 'function') {
      window.mzToast(readerDir === 'rtl' ? '改成从右往左翻' : '改成从左往右翻');
    }
  }

  /* ---------------- 目录 / 设置面板 ---------------- */
  function closeSheets() {
    ['mc-toc', 'mc-set'].forEach(function (id) {
      var n = el(id);
      if (n) n.classList.remove('on');
    });
  }
  var tocMode = 'ch';
  var tocCh = 0;
  function openToc() {
    closeMenu();
    if (!cur) return;
    var sheet = el('mc-toc');
    var grid = el('mc-toc-grid');
    if (!sheet || !grid) return;
    closeSheets();
    ensureChapters(cur);
    tocMode = cur.chapters.length > 1 ? 'ch' : 'pages';
    tocCh = chIndexOfPage(cur, idx);
    renderToc();
    sheet.classList.add('on');
  }
  function tocBack() {
    if (!cur) return;
    tocMode = 'ch';
    renderToc();
  }
  function tocOpenChapter(i) {
    if (!cur) return;
    tocMode = 'pages';
    tocCh = Math.max(0, Math.min(i, cur.chapters.length - 1));
    renderToc();
  }
  function renderToc() {
    if (!cur) return;
    ensureChapters(cur);
    var chList = el('mc-ch-list');
    var grid = el('mc-toc-grid');
    var back = el('mc-toc-back');
    var title = el('mc-toc-title');
    var cnt = el('mc-toc-count');
    if (!chList || !grid) return;
    var curCh = chIndexOfPage(cur, idx);
    if (tocMode === 'ch') {
      if (back) back.hidden = true;
      if (title) title.textContent = '目录';
      if (cnt) cnt.textContent = cur.chapters.length + ' 话 · ' + cur.pages.length + ' 页';
      chList.hidden = false;
      grid.hidden = true;
      chList.innerHTML = cur.chapters.map(function (c, i) {
        return '<button class="mc-ch-row' + (i === curCh ? ' on' : '') + '" data-ch="' + i + '">' +
          '<span class="mc-ch-name">' + esc(c.title || ('第 ' + (i + 1) + ' 话')) + '</span>' +
          '<em class="mc-ch-meta">' + (c.n || 0) + ' 页</em>' +
          '<span class="mc-ch-arrow">›</span>' +
        '</button>';
      }).join('');
      Array.prototype.forEach.call(chList.querySelectorAll('.mc-ch-row'), function (row) {
        row.addEventListener('click', function () {
          tocOpenChapter(parseInt(row.getAttribute('data-ch'), 10) || 0);
        });
      });
      return;
    }
    if (tocCh < 0 || tocCh >= cur.chapters.length) tocCh = curCh;
    var ch = cur.chapters[tocCh];
    var from = chStart(cur, tocCh);
    var n = ch.n || 0;
    if (back) back.hidden = cur.chapters.length < 2;
    if (title) title.textContent = ch.title || ('第 ' + (tocCh + 1) + ' 话');
    if (cnt) cnt.textContent = n + ' 页';
    chList.hidden = true;
    grid.hidden = false;
    var html = '';
    for (var k = 0; k < n; k++) {
      var pi = from + k;
      html += '<button class="mc-toc-item' + (pi === idx ? ' on' : '') + '" data-i="' + pi + '">' +
        '<span class="mc-toc-th">' + (k + 1) + '</span><em>' + (k + 1) + '</em></button>';
    }
    grid.innerHTML = html;
    Array.prototype.forEach.call(grid.querySelectorAll('.mc-toc-item'), function (node) {
      var i = parseInt(node.getAttribute('data-i'), 10);
      var th = node.querySelector('.mc-toc-th');
      var pid = cur.pages[i];
      if (isPdfPageId(pid)) {
        // PDF 页只显示页码，不在目录里逐页渲染（整本渲染会撑爆内存）
        if (th) th.classList.add('is-pdf');
      } else {
        pageUrl(pid).then(function (u) {
          if (!u || !th) return;
          var old = th.querySelector('img');
          if (old) old.remove();
          var img = document.createElement('img');
          img.src = u;
          img.alt = '';
          th.appendChild(img);
        });
      }
      node.addEventListener('click', function () {
        seek(String(i + 1));
        closeSheets();
      });
    });
    setTimeout(function () {
      // 只滚目录自己，绝不能用 scrollIntoView（会把整个页面滚歪）
      var on = grid.querySelector('.mc-toc-item.on');
      if (!on) return;
      var gr = grid.getBoundingClientRect();
      var or = on.getBoundingClientRect();
      grid.scrollTop += (or.top - gr.top) - (grid.clientHeight - or.height) / 2;
    }, 40);
  }
  function openSettings() {
    closeMenu();
    closeSheets();
    applyReaderPrefs();
    var s = el('mc-set');
    if (s) s.classList.add('on');
  }

  /* ---------------- 阅读器 ---------------- */
  function openBook(id) {
    var book = findBook(id);
    if (!book) return;
    ensureChapters(book);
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
    applyReaderPrefs();
    paintPage();
    startPdfTicker();
  }
  var pdfTicker = null;
  // 兜底心跳：滚动/切页各种时序下漏掉的 PDF 页，1.2 秒补一次
  function startPdfTicker() {
    stopPdfTicker();
    pdfTicker = setInterval(function () {
      if (!cur) { stopPdfTicker(); return; }
      if (mode === 'v') fillVisiblePdfPages();
    }, 1200);
  }
  function stopPdfTicker() {
    if (pdfTicker) { clearInterval(pdfTicker); pdfTicker = null; }
  }
  function closeBook() {
    cur = null;
    stopPdfTicker();
    closeSheets();
    var reader = el('mc-reader');
    if (reader) reader.classList.remove('on');
    renderShelf();
  }
  function paintPage() {
    if (!cur) return;
    var stage = el('mc-stage');
    if (!stage) return;
    var pid0 = cur.pages[idx];
    if (isPdfPageId(pid0)) {
      var p0 = parsePdfPage(pid0);
      var ch0 = p0 ? chapterOfPdfKey(p0.key) : null;
      // 这一章还没拆成图片：就地开始拆，屏幕上显示进度
      if (ch0 && !((ch0.conv || 0) >= (ch0.n || 0)) && !pdfConvFailed[p0.key]) {
        paintPdfPreparing(stage, ch0);
        syncBar();
        cur.last = idx;
        saveBooks();
        preparePdfChapter(ch0, p0.key);
        return;
      }
      if (!p0 || pdfSuspect[p0.key] || (ch0 && pdfConvFailed[p0.key] && !((ch0.conv || 0) >= (ch0.n || 0)))) {
        paintPdfCard(stage, pid0);
        syncBar();
        cur.last = idx;
        saveBooks();
        return;
      }
    }
    if (mode === 'v') paintFlow(stage); else paintSingle(stage);
    syncBar();
    cur.last = idx;
    saveBooks();
  }
  // 兜底卡片：只有拆图中途断掉时才出现
  function paintPdfCard(stage, pid) {
    var info = parsePdfPage(pid);
    var ch = info ? chapterOfPdfKey(info.key) : null;
    var total = ch ? ch.n : cur.pages.length;
    var at = cur.pages.indexOf(pid) + 1;
    stage.innerHTML =
      '<div class="mc-pdfcard">' +
        '<div class="mc-pdfcard-ico">PDF</div>' +
        '<div class="mc-pdfcard-t">这一章还要再拆一次图</div>' +
        '<p>共 ' + total + ' 页，你现在在第 ' + (at > 0 ? at : 1) + ' 页。上次拆到一半断了，接着拆就行，已经拆好的会跳过。</p>' +
        '<button class="mc-pdfcard-main" onclick="comicPrepPdf()">接着拆成图片</button>' +
        '<button class="mc-pdfcard-sub" onclick="comicOpenPdfNative()">用系统阅读器打开</button>' +
      '</div>';
  }
  // 拆图进行中的样子
  function paintPdfPreparing(stage, ch) {
    stage.innerHTML =
      '<div class="mc-pdfcard mc-pdfcard-prep">' +
        '<div class="mc-pdfcard-ico">PDF</div>' +
        '<div class="mc-pdfcard-t">正在把这章转成图片</div>' +
        '<p>共 ' + (ch.n || 0) + ' 页。只转这一次，以后翻这一章就跟普通图片一样快；中途退出下次接着转。</p>' +
      '</div>';
  }
  function prepCurrentPdf() {
    if (!cur) return;
    var pid = cur.pages[idx];
    var info = parsePdfPage(pid);
    if (!info) return;
    var ch = chapterOfPdfKey(info.key);
    if (!ch) return;
    delete pdfSuspect[info.key];
    delete pdfConvFailed[info.key];
    ch.conv = 0;
    paintPage();
  }
  function pdfInline() {
    prepCurrentPdf();
  }
  function chapterOfPdfKey(key) {
    if (!cur || !cur.chapters) return null;
    for (var i = 0; i < cur.chapters.length; i++) {
      if (cur.chapters[i].pdf === key) return cur.chapters[i];
    }
    return null;
  }
  function isIOSDevice() {
    var ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
  }
  function openPdfNative() {
    if (!cur) return;
    var pid = cur.pages[idx];
    var info = parsePdfPage(pid);
    if (!info) return;
    if (typeof window.mzToast === 'function') window.mzToast('正在打开 PDF…');
    getPdf(info.key).then(function (blob) {
      if (!blob) {
        if (typeof window.mzToast === 'function') window.mzToast('这本 PDF 没读出来');
        return;
      }
      var u = URL.createObjectURL(blob);
      // iOS 上新开窗口基本会被拦，直接在当前标签打开，交给系统 PDF 预览
      if (isIOSDevice()) { window.location.href = u; return; }
      var win = null;
      try { win = window.open(u, '_blank'); } catch (e) { win = null; }
      if (!win) window.location.href = u;
      else setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} }, 120000);
    });
  }
  function paintSingle(stage) {
    var pid = cur.pages[idx];
    curPid = pid || '';
    stage.innerHTML = '<div class="mc-loading">载入中…</div>';
    pageUrl(pid).then(function (u) {
      if (!stage || !cur || mode !== 'h') return;
      stage.innerHTML = u ? '<img src="' + u + '" alt="">' : '<div class="mc-loading">这一页读不出来</div>';
      stage.scrollTop = 0;
    });
  }
  // PDF 页先用章节的宽高比撑出占位高度，滚动位置才不会跑偏
  function pdfPageAspect(pid) {
    var info = parsePdfPage(pid);
    if (!info || !cur) return '';
    var ch = null;
    for (var i = 0; i < cur.chapters.length; i++) {
      if (cur.chapters[i].pdf === info.key) { ch = cur.chapters[i]; break; }
    }
    if (!ch || !ch.pw || !ch.ph) return '';
    return String(ch.pw) + ' / ' + String(ch.ph);
  }
  var pdfFillBusy = false;
  var pdfFillPending = false;
  // 上下滚动模式：只渲染当前页附近几页，不一次性开整本
  function fillVisiblePdfPages() {
    if (!cur || mode !== 'v') return;
    if (pdfFillBusy) { pdfFillPending = true; return; }
    var stage = el('mc-stage');
    if (!stage) return;
    var flow = stage.querySelector('.mc-flow');
    if (!flow) return;
    var need = [];
    for (var d = -2; d <= 3; d++) {
      var i = idx + d;
      if (i < 0 || i >= cur.pages.length) continue;
      var pid = cur.pages[i];
      if (!isPdfPageId(pid)) continue;
      var node = flow.querySelector('img[data-page="' + i + '"]');
      if (!node || node.getAttribute('src')) continue;
      if (urlCache[pid]) { node.src = urlCache[pid]; continue; }
      need.push({ i: i, pid: pid });
    }
    if (!need.length) { pdfFillPending = false; return; }
    pdfFillBusy = true;
    var item = need[0];
    var job = pageUrl(item.pid);
    // 单页渲染超过 8 秒就当失败，别把队列永久卡住
    var guard = new Promise(function (res) { setTimeout(function () { res(null); }, 8000); });
    Promise.race([job, guard]).then(function (u) {
      var node = flow.querySelector('img[data-page="' + item.i + '"]');
      if (u && node) node.src = u;
    }, function () {}).then(function () {
      pdfFillBusy = false;
      if (pdfFillPending || need.length > 1) {
        pdfFillPending = false;
        setTimeout(fillVisiblePdfPages, 40);
      }
    });
  }
  function paintFlow(stage) {
    stage.innerHTML = '<div class="mc-flow"></div>';
    curPid = cur.pages[idx] || '';
    var flow = stage.querySelector('.mc-flow');
    cur.pages.forEach(function (pid, i) {
      var img = document.createElement('img');
      img.setAttribute('data-page', String(i));
      img.loading = 'lazy';
      img.alt = '';
      flow.appendChild(img);
      if (isPdfPageId(pid)) {
        var ar = pdfPageAspect(pid);
        img.style.aspectRatio = ar || '1 / 1.42';
        if (urlCache[pid]) img.src = urlCache[pid];   // 之前渲染过就直接用
        return;   // 没渲染过的 PDF 页等滚到附近再渲染
      }
      pageUrl(pid).then(function (u) {
        if (u && img.parentNode) img.src = u;
      });
    });
    requestAnimationFrame(function () {
      scrollToPage(idx);
      fillVisiblePdfPages();
    });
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
    if (pg) {
      var t = '';
      if (cur.chapters && cur.chapters.length > 1) {
        t = chTitle(cur, chIndexOfPage(cur, idx));
        if (t.length > 6) t = t.slice(0, 6) + '…';
        t = t + ' · ';
      }
      pg.textContent = t + (idx + 1) + ' / ' + total;
      pg.setAttribute('title', chTitle(cur, chIndexOfPage(cur, idx)));
    }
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
    dropBookPdfs(b);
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
        var step = dx < 0 ? 1 : -1;
        if (readerDir === 'rtl') step = -step;
        go(step);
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
          curPid = cur.pages[idx] || '';
          syncBar();
          cur.last = idx;
          saveBooks();
        }
        fillVisiblePdfPages();
      });
    }, { passive: true });
  }
  function onTap(x) {
    var w = window.innerWidth || 390;
    var ratio = x / w;
    var rtl = readerDir === 'rtl';
    if (ratio < 0.34) { go(rtl ? 1 : -1); return; }
    if (ratio > 0.66) { go(rtl ? -1 : 1); return; }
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
  window.comicTag = function (t) { shelfTag = t || '全部'; renderShelf(); };
  window.comicOpenToc = openToc;
  window.comicTocBack = tocBack;
  window.comicOpenChapter = tocOpenChapter;
  window.comicPickNext = pickNextFiles;
  window.comicOnNextFiles = onNextFiles;
  window.comicOpenSettings = openSettings;
  window.comicOpenPdfNative = openPdfNative;
  window.comicPdfInline = pdfInline;
  window.comicPrepPdf = prepCurrentPdf;
  window.comicCloseSheets = closeSheets;
  window.comicSetBg = setReaderBg;
  window.comicSetDim = setReaderDim;
  window.comicSetDir = setReaderDir;
  window.comicBkClose = closeBkSheet;
  window.comicBkAppend = bkAppend;
  window.comicBkRename = bkRename;
  window.comicBkDelete = bkDelete;
  window.comicBkExport = bkExport;
  // 测试 / 以后接别的入口用
  window.comicAddPages = function (name, sources, meta) {
    return addBookFromSources(name, sources || [], meta || { tag: '导入' });
  };

  function loadReaderPrefs() {
    try {
      var b = localStorage.getItem(BG_KEY);
      if (b === 'night' || b === 'dim' || b === 'paper' || b === 'gray') readerBg = b;
      var d = parseInt(localStorage.getItem(DIM_KEY) || '0', 10);
      if (!isNaN(d)) readerDim = Math.max(0, Math.min(60, d));
      var dir = localStorage.getItem(DIR_KEY);
      if (dir === 'rtl') readerDir = 'rtl';
    } catch (e) {}
    applyReaderPrefs();
  }
  function bindReaderControls() {
    var sw = el('mc-swatches');
    if (sw) {
      sw.addEventListener('click', function (e) {
        var b = e.target.closest('.mc-swatch');
        if (b) setReaderBg(b.getAttribute('data-bg'));
      });
    }
    var dirs = el('mc-dirs');
    if (dirs) {
      dirs.addEventListener('click', function (e) {
        var b = e.target.closest('.mc-dir');
        if (b) setReaderDir(b.getAttribute('data-dir'));
      });
    }
    var rg = el('mc-dim-range');
    if (rg) rg.addEventListener('input', function () { setReaderDim(rg.value); });
  }

  function init() {
    books = loadBooks();
    books.forEach(function (b) { ensureChapters(b); });
    saveBooks();
    try {
      var m = localStorage.getItem(MODE_KEY);
      if (m === 'v' || m === 'h') mode = m;
    } catch (e) {}
    bindStage();
    loadReaderPrefs();
    bindReaderControls();
    migrateSample();
    Promise.resolve(seedSamples()).then(function () {
      seedDemo();
      upgradeTutorial();
    });
    document.addEventListener('click', function () { closeMenu(); });
  }
  // 本文件是懒加载进来的，可能晚于 DOMContentLoaded，所以要看 readyState
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
