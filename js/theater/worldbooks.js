// 世界书 · 私人信箱
// 一本书 = 一个信封；收件人 = 适用角色。书是主体，角色页只是按收件人筛出来的书单。
(function () {
  'use strict';

  var K_BOOKS = 'momo_world_books';
  var K_DELETED = 'momo_world_books_deleted';
  var K_BOX_NAME = 'momo_world_box_name';
  var K_CATS = 'momo_world_categories';
  var K_SORT = 'momo_world_sort';
  var ALL = '*';
  var PALETTE = ['#7d8fae', '#7d927f', '#b08086', '#a493c9', '#64827e', '#8d7b62'];
  var MAX_WORLD_CHARS = 30000;

  var books = [];
  var customCategories = [];
  var categoriesLoaded = false;
  var state = { tab: 'books', filter: 'all', person: '', category: '', catPick: false, listOpen: false, sort: 'manual' };
  try {
    var savedSort = localStorage.getItem(K_SORT) || '';
    if (savedSort === 'updated' || savedSort === 'title' || savedSort === 'manual') state.sort = savedSort;
  } catch (e) {}
  var mainTabs = null;
  var currentBookId = '';
  var actionBookId = '';
  var actionCategoryName = '';
  var editingBookId = '';
  var editingEntryId = '';
  var recipientDraft = [ALL];
  var colorDraft = PALETTE[0];

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function br(s) { return esc(s).replace(/\n/g, '<br>'); }

  // 词条正文：把整行都是 = / - / _ 的 ASCII 分隔线渲染成一条细线，
  // 否则 150 个等号放到手机宽度会折成好几行，看着像乱码。
  function brEntry(s) {
    return String(s == null ? '' : s).split('\n').map(function (line) {
      if (/^[=\-—_]{6,}$/.test(line.trim())) return '<span class="wb-ascii-rule"></span>';
      return esc(line);
    }).join('<br>');
  }

  function toast(msg) {
    if (window.wxToast) return window.wxToast(msg);
    if (window.showToast) return window.showToast(msg);
    // 不再使用“融入绪言大脑”这类出戏文案
    try { console.log('[世界书]', msg); } catch (e) {}
  }

  function app() { return window.appData || {}; }

  // 删掉的书留一个墓碑，避免启动时“智能补全默认世界书”又把它塞回来。
  function deletedBookIds() {
    try {
      var raw = JSON.parse(localStorage.getItem(K_DELETED) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function markBookDeleted(id) {
    if (!id) return;
    var ids = deletedBookIds();
    if (ids.indexOf(id) === -1) ids.push(id);
    try { localStorage.setItem(K_DELETED, JSON.stringify(ids)); } catch (e) {}
  }

  function chars() {
    try {
      if (typeof window.getCharacters === 'function') {
        var list = window.getCharacters();
        if (Array.isArray(list) && list.length) return list;
      }
    } catch (e) {}
    try {
      var saved = JSON.parse(localStorage.getItem('momo_characters') || '[]');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (e) {}
    return [{ id: 'c-xuyan', name: (app().botRemark || '周绪言'), avatar: '' }];
  }

  function activeCharId() {
    var saved = '';
    try { saved = localStorage.getItem('momo_active_char') || ''; } catch (e) {}
    var list = chars();
    if (saved && list.some(function (c) { return c.id === saved; })) return saved;
    return list[0] ? list[0].id : 'c-xuyan';
  }

  function charName(id) {
    if (!id || id === ALL) return '所有角色';
    var c = null;
    try {
      if (typeof window.findCharacterById === 'function') c = window.findCharacterById(id);
    } catch (e) {}
    if (!c) c = chars().filter(function (x) { return x.id === id; })[0] || null;
    return c ? (c.name || '未命名角色') : '未命名角色';
  }

  function charAvatar(id) {
    var c = chars().filter(function (x) { return x.id === id; })[0];
    return (c && c.avatar) || '';
  }

  function initialOf(name) {
    var s = String(name || '书').trim();
    return s ? s.slice(0, 1) : '书';
  }

  function shade(hex, pct) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}$/i.test(h)) h = '7d8fae';
    var num = parseInt(h, 16);
    var r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    var f = function (v) {
      var nv = Math.round(v + (pct > 0 ? (255 - v) * pct : v * pct));
      return Math.max(0, Math.min(255, nv));
    };
    return '#' + [f(r), f(g), f(b)].map(function (v) {
      return ('0' + v.toString(16)).slice(-2);
    }).join('');
  }

  function normKeywords(v) {
    if (Array.isArray(v)) {
      return v.map(function (x) { return String(x || '').trim(); }).filter(Boolean);
    }
    return String(v || '').split(/[,，、;；\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function normalizeEntry(e) {
    var out = {};
    var hadKeywords = Array.isArray(e.keywords);
    out.id = e.id || ('entry_' + Date.now() + Math.random().toString(36).slice(2, 5));
    out.title = e.title || '未命名条目';
    out.content = e.content || '';
    out.keywords = normKeywords(e.keywords);
    out.constant = !!e.constant;
    out.private = !!e.private;
    out.enabled = e.enabled !== false;
    out.createdAt = e.createdAt || Date.now();
    // 旧条目没有 keywords 字段：保持原来“永远注入”的行为，不因升级悄悄失效
    if (!hadKeywords && !out.constant) out.constant = true;
    return out;
  }

  function isGlobal(b) {
    return !!b && b.scope !== 'none' && (!Array.isArray(b.recipients) || !b.recipients.length || b.recipients.indexOf(ALL) !== -1);
  }

  function recipientIds(b) {
    return isGlobal(b) ? [] : (Array.isArray(b.recipients) ? b.recipients.slice() : []);
  }

  function normalizeBook(b, index) {
    var out = {};
    out.id = b.id || ('book_' + Date.now() + Math.random().toString(36).slice(2, 5));
    out.title = b.title || '未命名书';
    out.desc = b.desc || '';
    out.category = String(b.category || '').trim() || '未分类';
    out.color = b.color || PALETTE[index % PALETTE.length];
    out.scope = b.scope === 'none' ? 'none' : (b.scope || 'all');
    out.note = b.note || '';
    out.enabled = b.enabled !== false;
    out.pinned = !!b.pinned;
    var orderNum = Number(b.order);
    out.order = isFinite(orderNum) ? orderNum : (index + 1) * 100;
    out.updatedAt = b.updatedAt || 0;

    if (out.scope === 'none') {
      out.recipients = [];
    } else if (Array.isArray(b.recipients)) {
      out.recipients = b.recipients.length ? b.recipients.slice() : [ALL];
    } else if (b.id === 'book_language_norm') {
      out.recipients = [ALL];
    } else if (b.scope === 'single') {
      out.recipients = [activeCharId()];
    } else {
      out.recipients = [ALL];
    }

    out.entries = (Array.isArray(b.entries) ? b.entries : []).map(normalizeEntry);
    return out;
  }

  function loadBooks() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(K_BOOKS) || 'null'); } catch (e) {}
    if (!Array.isArray(raw)) raw = Array.isArray(app().worldBooks) ? app().worldBooks : [];
    if (!raw.length && Array.isArray(app().worldEntries) && app().worldEntries.length) {
      // 旧版只有扁平条目：合成一本，别让剧场 / 伴读突然空白
      raw = [{
        id: 'book_legacy_flat',
        title: '旧版条目',
        desc: '从旧版世界书迁移过来的条目。',
        color: PALETTE[0],
        recipients: [ALL],
        scope: 'all',
        entries: app().worldEntries.map(function (e) {
          return { id: e.id || ('entry_' + Date.now()), title: e.title || '旧条目', content: e.content || '', constant: true };
        })
      }];
    }
    books = raw.map(normalizeBook).filter(function (b) {
      return deletedBookIds().indexOf(b.id) === -1;
    });
    app().worldBooks = books;
    try { localStorage.setItem(K_BOOKS, JSON.stringify(books)); } catch (e) {}
  }

  function saveBooks() {
    app().worldBooks = books;
    try { localStorage.setItem(K_BOOKS, JSON.stringify(books)); } catch (e) {}
    if (typeof window.syncWechatMainPreview === 'function' && document.getElementById('page-wechat-main')) {
      window.syncWechatMainPreview();
    }
  }

  function applyCategories(changes) {
    var applied = [];
    (changes || []).forEach(function (ch) {
      if (!ch || !ch.id) return;
      var b = findBook(ch.id);
      if (!b) return;
      var old = bookCategory(b);
      var next = String(ch.category || '').trim() || '未分类';
      if (old === next) return;
      b.category = next;
      b.updatedAt = Date.now();
      applied.push({ id: b.id, title: b.title || '未命名', old: old, next: next });
    });
    if (applied.length) {
      saveBooks();
      renderWorldBookshelf();
    }
    return applied;
  }

  function findBook(id) {
    return books.filter(function (b) { return b.id === id; })[0] || null;
  }

  function bookCategory(b) {
    var c = String((b && b.category) || '').trim();
    return c || '未分类';
  }

  function filteredBooks() {
    var base;
    if (state.filter === 'global') {
      base = books.filter(isGlobal);
    } else if (state.filter === 'character') {
      if (state.person) base = books.filter(function (b) { return isGlobal(b) || recipientIds(b).indexOf(state.person) !== -1; });
      else base = books.filter(function (b) { return !isGlobal(b) && recipientIds(b).length; });
    } else {
      base = books.slice();
    }
    if (state.category) {
      base = base.filter(function (b) { return bookCategory(b) === state.category; });
    }
    return base;
  }

  function sortLabel() {
    if (state.sort === 'updated') return '最近更新';
    if (state.sort === 'title') return '书名';
    return '自定义顺序';
  }

  function sortBooks(list) {
    return list.slice().sort(function (a, b) {
      // 置顶书永远排在最前，不受排序方式影响
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      if (state.person) {
        var sa = isGlobal(a) ? 1 : 0;
        var sb = isGlobal(b) ? 1 : 0;
        if (sa !== sb) return sa - sb;
      }
      if (state.sort === 'title') {
        return String(a.title || '').localeCompare(String(b.title || ''), 'zh');
      }
      if (state.sort === 'updated') {
        var ua = a.updatedAt || 0;
        var ub = b.updatedAt || 0;
        if (ua !== ub) return ub - ua;
        return String(a.title || '').localeCompare(String(b.title || ''), 'zh');
      }
      var oa = typeof a.order === 'number' ? a.order : 999999;
      var ob = typeof b.order === 'number' ? b.order : 999999;
      if (oa !== ob) return oa - ob;
      var ta = a.updatedAt || 0;
      var tb = b.updatedAt || 0;
      if (ta !== tb) return tb - ta;
      return String(a.title || '').localeCompare(String(b.title || ''), 'zh');
    });
  }

  function setWorldSort(mode) {
    state.sort = (mode === 'updated' || mode === 'title') ? mode : 'manual';
    try { localStorage.setItem(K_SORT, state.sort); } catch (e) {}
    closeWorldSortModal();
    renderWorldBookshelf();
  }

  function openWorldSortModal() {
    var modal = $('modal-world-sort');
    if (!modal) return;
    var options = [
      ['manual', '自定义顺序', '用书卡「⋯」里的上移、下移调整；新书排在最后。'],
      ['updated', '最近更新', '刚改过书级设定或词条的书排前面。'],
      ['title', '书名', '按书名拼音排序，找书更快。']
    ];
    var body = $('world-sort-body');
    if (body) {
      body.innerHTML = '<div class="wb-action-meta">置顶的书始终排在最前。</div>'
        + options.map(function (o) {
          return '<button type="button" class="wb-sort-row' + (state.sort === o[0] ? ' active' : '') + '" onclick="setWorldSort(\'' + o[0] + '\')">'
            + '<span class="copy"><b>' + o[1] + '</b><span>' + o[2] + '</span></span>'
            + '<span class="wb-sort-check" aria-hidden="true">' + (state.sort === o[0] ? '✓' : '') + '</span></button>';
        }).join('');
    }
    modal.style.display = 'flex';
  }

  function closeWorldSortModal() {
    var modal = $('modal-world-sort');
    if (modal) modal.style.display = 'none';
  }

  function globalCount(list) {
    return (list || books).filter(isGlobal).length;
  }

  function namedCount(list) {
    return (list || books).filter(function (b) { return !isGlobal(b) && recipientIds(b).length; }).length;
  }

  function personCount(id) {
    return books.filter(function (b) { return isGlobal(b) || recipientIds(b).indexOf(id) !== -1; }).length;
  }

  function recipientLabel(b) {
    if (isGlobal(b)) return '所有角色';
    var ids = recipientIds(b);
    if (!ids.length) return '未指派';
    var names = ids.map(charName);
    if (names.length <= 3) return names.join(' + ');
    return names.slice(0, 2).join(' + ') + ' +' + (names.length - 2);
  }

  function recipientNames(b) {
    if (isGlobal(b)) return ['所有角色'];
    var ids = recipientIds(b);
    return ids.length ? ids.map(charName) : ['未指派'];
  }

  function constCount(b) {
    return (b.entries || []).filter(function (e) { return e.constant; }).length;
  }

  function privateCount(b) {
    return (b.entries || []).filter(function (e) { return e.private; }).length;
  }

  function fmtDate(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  function colorVars(b) {
    var c1 = b.color || PALETTE[0];
    return '--c1:' + c1 + ';--c2:' + shade(c1, -0.24) + ';--bc1:' + c1 + ';--bc2:' + shade(c1, -0.24) + ';--bl:' + c1 + ';';
  }

  function bookCard(book) {
    var c = colorVars(book);
    var tag = isGlobal(book) ? 'GLOBAL · 所有角色' : (recipientIds(book).length > 1 ? '共享 ' + recipientIds(book).length + ' 人' : '指定给 ' + charName(recipientIds(book)[0]));
    var cat = bookCategory(book);
    if (cat !== '未分类') tag = cat + ' · ' + tag;
    var meta = (book.entries || []).length + ' 条 · ' + constCount(book) + ' 常驻';
    var priv = privateCount(book);
    if (priv) meta += ' · ' + priv + ' 私密';
    var desc = book.desc || '还没有写简介。';
    var safeTitle = esc(book.title || '未命名');
    return '<div class="wb-env card" style="' + c + '" data-book-id="' + esc(book.id) + '" onclick="openBookDetail(\'' + esc(book.id) + '\')" title="' + safeTitle + ' · ' + esc(recipientLabel(book)) + '">'
      + '<div class="wb-stamp">' + esc(initialOf(book.title)) + '</div>'
      + '<div class="wb-env-title">' + safeTitle + '</div>'
      + '<div class="wb-env-to">收件人 <b>' + esc(recipientLabel(book)) + '</b></div>'
      + '<div class="wb-env-desc">' + br(desc) + '</div>'
      + '<div class="wb-env-tag">' + esc(tag) + '</div>'
      + '<div class="wb-env-meta">' + esc(meta) + '</div>'
      + '<div class="wb-env-open" aria-hidden="true">›</div>'
      + '</div>';
  }

  function renderStack(list) {
    var tray = $('world-book-stack');
    if (!tray) return;
    if (!list.length) {
      tray.__wbListKey = '';
      tray.innerHTML = '<div class="wb-empty"><div class="stamp-big">✉</div><div>书箱还是空的。<br>新建一本，先寄给一个角色。</div></div>';
      return;
    }
    var listKey = list.map(function (b) { return b.id; }).join('|');
    var keepScroll = tray.__wbListKey === listKey ? tray.scrollLeft : 0;
    tray.__wbListKey = listKey;
    tray.innerHTML = list.map(bookCard).join('');
    if (!tray.__wbSwipeBound) {
      tray.__wbSwipeBound = true;
      var startX = 0, startY = 0, moved = false;
      tray.addEventListener('touchstart', function (e) {
        var t = e.touches && e.touches[0];
        startX = t ? t.clientX : 0;
        startY = t ? t.clientY : 0;
        moved = false;
      }, { passive: true });
      tray.addEventListener('touchmove', function (e) {
        var t = e.touches && e.touches[0];
        if (!t) return;
        if (Math.abs(t.clientX - startX) > 10 || Math.abs(t.clientY - startY) > 10) moved = true;
      }, { passive: true });
      tray.addEventListener('click', function (e) {
        if (!moved) return;
        moved = false;
        e.preventDefault();
        e.stopPropagation();
      }, true);
    }
    try { tray.scrollLeft = keepScroll; } catch (e) {}
  }

  function renderFilters() {
    var row = $('world-filter-row');
    if (!row) return;
    var counts = {
      all: books.length,
      global: globalCount(),
      character: namedCount()
    };
    var defs = [
      ['all', '全部', counts.all],
      ['global', '全局', counts.global],
      ['character', '角色', counts.character]
    ];
    row.innerHTML = defs.map(function (d) {
      return '<button class="wb-chip ' + (state.filter === d[0] ? 'active' : '') + '" onclick="setWorldFilter(\'' + d[0] + '\')">' + d[1] + '<strong>' + d[2] + '</strong></button>';
    }).join('');
  }

  function categoryCounts() {
    var map = {};
    books.forEach(function (b) {
      var c = bookCategory(b);
      map[c] = (map[c] || 0) + 1;
    });
    return map;
  }

  function renderCategories() {
    var row = $('world-category-row');
    if (!row) return;
    var map = categoryCounts();
    var cats = Object.keys(map).filter(function (c) { return c !== '未分类'; }).sort(function (a, b) {
      return (map[b] - map[a]) || String(a).localeCompare(String(b), 'zh');
    });
    if (!cats.length) {
      state.category = '';
      row.style.display = 'none';
      row.innerHTML = '';
      return;
    }
    if (state.category && !map[state.category]) state.category = '';
    row.style.display = 'flex';
    var html = '<button class="wb-chip ' + (state.category ? '' : 'active') + '" onclick="setWorldCategory(\'\')">全部标签<strong>' + books.length + '</strong></button>';
    cats.forEach(function (c) {
      html += '<button class="wb-chip ' + (state.category === c ? 'active' : '') + '" data-cat="' + esc(c) + '" onclick="setWorldCategoryChip(this)">' + esc(c) + '<strong>' + map[c] + '</strong></button>';
    });
    if (map['未分类']) {
      html += '<button class="wb-chip ' + (state.category === '未分类' ? 'active' : '') + '" data-cat="未分类" onclick="setWorldCategoryChip(this)">未分类<strong>' + map['未分类'] + '</strong></button>';
    }
    row.innerHTML = html;
  }

  function personChip(id, name, count, active, all) {
    var av = all ? '全' : initialOf(name);
    return '<button class="wb-person ' + (all ? 'all ' : '') + (active ? 'active' : '') + '" onclick="' + (all ? 'setWorldPerson(\'\')' : 'setWorldPerson(\'' + esc(id) + '\')') + '">'
      + '<span class="av">' + esc(av) + '</span>' + esc(name) + '<strong>' + count + '</strong></button>';
  }

  function renderPeople() {
    var row = $('world-people-row');
    if (!row) return;
    var list = chars();
    var html = personChip('', '所有角色', books.length, state.filter === 'character' && !state.person, true);
    list.forEach(function (c) {
      html += personChip(c.id, c.name || '未命名角色', personCount(c.id), state.person === c.id, false);
    });
    row.innerHTML = html;
  }

  function renderShareNote(list) {
    var note = $('world-share-note');
    if (!note) return;
    if (!books.length) {
      note.innerHTML = '还没有书。新建一本，收件人可以选“所有角色”，也可以选一个具体角色。';
      return;
    }
    if (state.person) {
      var p = charName(state.person);
      note.innerHTML = esc(p) + ' 的书单 · ' + list.length + ' 本。全局书也在，指定给他的书排前面。';
      return;
    }
    var multi = books.filter(function (b) { return !isGlobal(b) && recipientIds(b).length > 1; })[0];
    if (state.filter === 'global') {
      note.innerHTML = '这些书的收件人都是“所有角色”，所有书单里都能看到。';
    } else if (multi) {
      note.innerHTML = '《' + esc(multi.title) + '》同时寄给 ' + esc(recipientLabel(multi)) + '；换一个角色页，它还会在。';
    } else {
      note.innerHTML = '同一本书可以寄给多个角色；点人物胶囊，书单会按收件人变窄。';
    }
  }

  function renderAllList(list) {
    var box = $('world-all-list');
    var btn = $('world-all-toggle');
    if (!box || !btn) return;
    if (list.length <= 4) {
      state.listOpen = false;
      btn.style.display = 'none';
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    btn.style.display = 'block';
    btn.innerHTML = state.listOpen ? '收起全部书' : ('查看全部 ' + list.length + ' 本');
    box.style.display = state.listOpen ? 'flex' : 'none';
    if (!state.listOpen) return;
    box.innerHTML = list.map(function (b) {
      var c = b.color || PALETTE[0];
      return '<button class="wb-all-row" onclick="openBookDetail(\'' + esc(b.id) + '\')">'
        + '<span class="stamp" style="background:' + c + '">' + esc(initialOf(b.title)) + '</span>'
        + '<span class="copy"><span class="name">' + esc(b.title) + '</span><span class="meta">' + esc(recipientLabel(b)) + ' · ' + (b.entries || []).length + ' 条' + ((b.category && b.category !== '未分类') ? ' · ' + esc(b.category) : '') + '</span></span>'
        + '<span class="arrow">›</span></button>';
    }).join('');
  }

  function renderRecent() {
    var box = $('world-recent');
    if (!box) return;
    var latest = books.slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); })[0];
    if (!latest) { box.innerHTML = ''; return; }
    var c = latest.color || PALETTE[0];
    box.innerHTML = '<div class="wb-recent-head">最近放进书箱</div>'
      + '<div class="wb-recent-row" onclick="openBookDetail(\'' + esc(latest.id) + '\')">'
      + '<span class="stamp" style="background:' + c + '">' + esc(initialOf(latest.title)) + '</span>'
      + '<span class="copy"><b>' + esc(latest.title) + '</b><span>' + esc(recipientLabel(latest)) + ' · ' + (latest.entries || []).length + ' 条</span></span>'
      + '<span class="arrow">›</span></div>';
  }

  // ---------- 书箱名字 ----------
  function boxName() {
    var saved = '';
    try { saved = localStorage.getItem(K_BOX_NAME) || ''; } catch (e) {}
    return saved.trim() || '我的书箱';
  }

  function openWorldBoxNameModal() {
    var modal = $('modal-world-box');
    var input = $('input-world-box-name');
    if (!modal || !input) return;
    input.value = boxName();
    modal.style.display = 'flex';
    setTimeout(function () { try { input.focus(); input.select(); } catch (e) {} }, 120);
  }

  function closeWorldBoxNameModal() {
    var modal = $('modal-world-box');
    if (modal) modal.style.display = 'none';
  }

  function saveWorldBoxName() {
    var input = $('input-world-box-name');
    var name = (input && input.value || '').trim().slice(0, 14) || '我的书箱';
    try { localStorage.setItem(K_BOX_NAME, name); } catch (e) {}
    closeWorldBoxNameModal();
    var title = $('world-lid-title');
    if (title) title.textContent = name;
    toast('书箱名字已改好');
  }

  function cleanCategoryName(name) {
    return String(name == null ? '' : name).trim().replace(/\s+/g, ' ').slice(0, 12);
  }

  function loadCategories() {
    if (categoriesLoaded) return;
    categoriesLoaded = true;
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(K_CATS) || '[]'); } catch (e) {}
    if (!Array.isArray(raw)) return;
    var seen = {};
    customCategories = raw.map(cleanCategoryName).filter(function (c) {
      if (!c || c === '未分类' || seen[c]) return false;
      seen[c] = 1;
      return true;
    });
  }

  function saveCategories() {
    try { localStorage.setItem(K_CATS, JSON.stringify(customCategories)); } catch (e) {}
  }

  function categoryList() {
    loadCategories();
    var map = categoryCounts();
    var cats = Object.keys(map);
    customCategories.forEach(function (c) {
      if (cats.indexOf(c) === -1) cats.push(c);
    });
    cats.sort(function (a, b) {
      if (a === '未分类') return 1;
      if (b === '未分类') return -1;
      var ca = map[a] || 0;
      var cb = map[b] || 0;
      if (ca !== cb) return cb - ca;
      return String(a).localeCompare(String(b), 'zh');
    });
    return cats;
  }

  function openCreateCategoryModal() {
    var modal = $('modal-world-category');
    if (!modal) return;
    var input = $('input-category-name');
    if (input) input.value = '';
    modal.style.display = 'flex';
    setTimeout(function () {
      var el = $('input-category-name');
      if (el) el.focus();
    }, 120);
  }

  function closeCreateCategoryModal() {
    var modal = $('modal-world-category');
    if (modal) modal.style.display = 'none';
  }

  function saveCreateCategory() {
    var input = $('input-category-name');
    var name = cleanCategoryName(input && input.value);
    if (!name) { toast('先给分类起个名字'); return; }
    if (name === '未分类') { toast('「未分类」是默认分类，换一个名字'); return; }
    if (categoryList().indexOf(name) !== -1) { toast('这个分类已经有了'); return; }
    customCategories.push(name);
    saveCategories();
    closeCreateCategoryModal();
    // 新建分类后直接回到“书”页并打开选书态：让用户从现有书里挑，
    // 而不是只看到一个空分类再让他去新建一本。
    state.tab = 'books';
    state.filter = 'all';
    state.person = '';
    state.category = name;
    state.catPick = true;
    renderWorldBookshelf();
    toast('分类建好了，从现有书里选几本归进来');
  }

  function categoryPreview(cat) {
    var list = books.filter(function (b) { return bookCategory(b) === cat; });
    return list.slice(0, 3).map(function (b) { return b.title || '未命名'; }).join('、');
  }

  function categoryPickCandidates(cat) {
    return sortBooks(books.filter(function (b) { return bookCategory(b) !== cat; }));
  }

  function renderCategoryPicker(cat) {
    var candidates = categoryPickCandidates(cat);
    var html = '<div class="wb-cat-pick-head">'
      + '<button type="button" class="wb-cat-pick-back" onclick="finishWorldCategoryPick()">‹ 返回</button>'
      + '<div><b>把书归到「' + esc(cat) + '」</b><span>从现有书里选，点“归到这里”就行。</span></div>'
      + '</div>';
    if (!candidates.length) {
      if (!books.length) {
        return html + emptyTab('还没有书', '先建一本，再回来归到这个分类。', 'openCreateBookModal()', '新建一本');
      }
      return html + emptyTab('都归好了', '现有书都已经在「' + cat + '」里了。', 'finishWorldCategoryPick()', '返回分类');
    }
    html += '<div class="wb-cat-pick-list">' + candidates.map(function (b) {
      var color = b.color || PALETTE[0];
      var count = (b.entries || []).length;
      return '<div class="wb-cat-pick-row">'
        + '<span class="wb-cat-pick-cover" style="--wb-cover:' + esc(color) + '">' + esc(initialOf(b.title)) + '</span>'
        + '<span class="wb-cat-pick-copy"><b>' + esc(b.title || '未命名') + '</b><span>现在：' + esc(bookCategory(b)) + ' · ' + count + ' 条</span></span>'
        + '<button type="button" class="wb-cat-pick-add" onclick="assignWorldBookToCategory(\'' + esc(b.id) + '\',\'' + esc(cat) + '\')">归到这里</button>'
        + '</div>';
    }).join('') + '</div>';
    html += '<button type="button" class="wb-cat-pick-done" onclick="finishWorldCategoryPick()">完成，回到「' + esc(cat) + '」</button>';
    return html;
  }

  function startWorldCategoryPick() {
    if (!state.category) return;
    state.catPick = true;
    renderWorldBookshelf();
  }

  function finishWorldCategoryPick() {
    state.catPick = false;
    renderWorldBookshelf();
  }

  function assignWorldBookToCategory(id, cat) {
    var applied = applyCategories([{ id: id, category: cat }]);
    if (!applied.length) return;
    toast('已归到「' + cat + '」');
  }

  // ---------- 书卡操作：置顶 / 排序 / 移出分类 / 移出角色 ----------
  function actionRow(label, note, action, danger, disabled) {
    return '<button type="button" class="wb-action-row' + (danger ? ' danger' : '') + (disabled ? ' disabled' : '') + '"'
      + (disabled || !action ? ' disabled' : ' onclick="' + action + '"') + '>'
      + '<span class="copy"><b>' + esc(label) + '</b>' + (note ? '<span>' + esc(note) + '</span>' : '') + '</span>'
      + (disabled ? '' : '<span class="chev" aria-hidden="true">›</span>')
      + '</button>';
  }

  function canMoveBook(id, dir) {
    var list = sortBooks(filteredBooks());
    var idx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) { idx = i; break; }
    }
    if (idx < 0) return false;
    var target = list[idx + dir];
    if (!target) return false;
    var b = list[idx];
    // 置顶区与非置顶区之间不能靠上移/下移穿透
    if (b.pinned && !target.pinned) return false;
    if (!b.pinned && target.pinned) return false;
    return true;
  }

  function renderWorldBookActions() {
    var b = findBook(actionBookId);
    var body = $('world-book-action-body');
    if (!b || !body) return;
    var isCat = state.category && bookCategory(b) === state.category;
    var isPerson = state.person && !isGlobal(b) && recipientIds(b).indexOf(state.person) !== -1;
    var html = '<div class="wb-action-meta">'
      + '<b>《' + esc(b.title || '未命名') + '》</b>'
      + '<span>' + esc(bookCategory(b)) + ' · ' + esc(recipientLabel(b)) + ' · ' + (b.entries || []).length + ' 条</span>'
      + '</div>';
    html += actionRow(b.pinned ? '取消置顶' : '置顶这本书', b.pinned ? '恢复普通排序位置，仍按当前排序方式排。' : '放到书箱最前，所有排序方式下都优先。', 'toggleWorldBookPin()');
    if (state.sort === 'manual') {
      html += actionRow('上移一位', '只在当前列表里调整顺序。', 'moveWorldBook(-1)', false, !canMoveBook(b.id, -1));
      html += actionRow('下移一位', '只在当前列表里调整顺序。', 'moveWorldBook(1)', false, !canMoveBook(b.id, 1));
    }
    if (isCat) {
      html += actionRow('移出分类「' + state.category + '」', '书还在书箱里，只会回到「未分类」。', 'removeWorldBookFromCategory()');
    }
    if (isPerson) {
      html += actionRow('从「' + charName(state.person) + '」移出', recipientIds(b).length > 1 ? '这本书还会留给其他收件人。' : '这是 Ta 的最后一本，移出后会变成「未指派」，不再出现在任何角色页。', 'removeWorldBookFromRecipient()');
    }
    html += actionRow('修改这本书', '改书名、分类、收件人和主题色。', 'editWorldBookFromActions()');
    html += actionRow('删除这本书', '书和里面的词条都会删掉，不能恢复。', 'deleteWorldBookFromActions()', true);
    body.innerHTML = html;
  }

  function openWorldBookActions(id) {
    var b = findBook(id);
    if (!b) return;
    actionBookId = id;
    var modal = $('modal-world-book-actions');
    if (!modal) return;
    var title = $('world-book-actions-title');
    if (title) title.textContent = '书本操作';
    renderWorldBookActions();
    modal.style.display = 'flex';
  }

  function closeWorldBookActions() {
    var modal = $('modal-world-book-actions');
    if (modal) modal.style.display = 'none';
    actionBookId = '';
  }

  function toggleWorldBookPin() {
    var b = findBook(actionBookId);
    if (!b) return;
    var next = !b.pinned;
    b.pinned = next;
    saveBooks();
    closeWorldBookActions();
    renderWorldBookshelf();
    toast(next ? '已置顶《' + b.title + '》' : '已取消置顶');
  }

  function moveWorldBook(dir) {
    var b = findBook(actionBookId);
    if (!b) return;
    var list = sortBooks(filteredBooks());
    var idx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === b.id) { idx = i; break; }
    }
    var target = list[idx + dir];
    if (idx < 0 || !target || !canMoveBook(b.id, dir)) {
      toast(dir < 0 ? '已经到最前了' : '已经到最后了');
      return;
    }
    var tmp = b.order;
    b.order = target.order;
    target.order = tmp;
    saveBooks();
    renderWorldBookActions();
    renderWorldBookshelf();
    toast(dir < 0 ? '已上移' : '已下移');
  }

  function removeWorldBookFromCategory() {
    var b = findBook(actionBookId);
    if (!b) return;
    var cat = bookCategory(b);
    b.category = '未分类';
    b.updatedAt = Date.now();
    saveBooks();
    closeWorldBookActions();
    renderWorldBookshelf();
    toast('已从「' + cat + '」移出，回到未分类');
  }

  function removeWorldBookFromRecipient() {
    var b = findBook(actionBookId);
    var person = state.person;
    if (!b || !person || isGlobal(b)) return;
    var ids = recipientIds(b);
    if (ids.length === 1) {
      if (!window.confirm('《' + b.title + '》现在只给「' + charName(person) + '」。移出后会变成「未指派」，只留在全部书箱里，不再出现在任何角色页。确定吗？')) return;
      b.recipients = [];
      b.scope = 'none';
    } else {
      b.recipients = ids.filter(function (id) { return id !== person; });
    }
    b.updatedAt = Date.now();
    saveBooks();
    closeWorldBookActions();
    renderWorldBookshelf();
    toast('已从「' + charName(person) + '」的书单移出');
  }

  function editWorldBookFromActions() {
    var id = actionBookId;
    if (!id) return;
    closeWorldBookActions();
    openEditBookModal(id);
  }

  function deleteWorldBookFromActions() {
    var id = actionBookId;
    if (!id) return;
    closeWorldBookActions();
    deleteBook(id);
  }

  // ---------- 分类操作：删除分类 ----------
  function openWorldCategoryActions(cat) {
    if (!cat || cat === '未分类') return;
    actionCategoryName = cat;
    var modal = $('modal-world-category-actions');
    if (!modal) return;
    var count = books.filter(function (b) { return bookCategory(b) === cat; }).length;
    var body = $('world-category-action-body');
    if (body) {
      body.innerHTML = '<div class="wb-action-meta"><b>「' + esc(cat) + '」</b>'
        + '<span>' + count + ' 本书 · 删除分类不会删书，书会回到「未分类」</span></div>'
        + actionRow('查看这个分类的书', '只会切换筛选，不改任何数据。', 'viewWorldCategoryFromActions()')
        + actionRow('删除这个分类', count ? count + ' 本书会回到「未分类」，书和词条都保留。' : '这个分类下还没有书，可以直接删掉。', 'deleteWorldCategory()', true);
    }
    modal.style.display = 'flex';
  }

  function closeWorldCategoryActions() {
    var modal = $('modal-world-category-actions');
    if (modal) modal.style.display = 'none';
    actionCategoryName = '';
  }

  function viewWorldCategoryFromActions() {
    var cat = actionCategoryName;
    if (!cat) return;
    closeWorldCategoryActions();
    openWorldCategory(cat);
  }

  function deleteWorldCategory() {
    var cat = actionCategoryName;
    if (!cat) return;
    var count = books.filter(function (b) { return bookCategory(b) === cat; }).length;
    var msg = '删除分类「' + cat + '」？';
    if (count) msg += '里面的 ' + count + ' 本书会回到「未分类」，不会被删掉。';
    if (!window.confirm(msg)) return;
    books.forEach(function (b) {
      if (bookCategory(b) === cat) {
        b.category = '未分类';
        b.updatedAt = Date.now();
      }
    });
    customCategories = customCategories.filter(function (c) { return c !== cat; });
    saveCategories();
    saveBooks();
    if (state.category === cat) {
      state.category = '';
      state.catPick = false;
    }
    closeWorldCategoryActions();
    renderWorldBookshelf();
    toast('分类已删除' + (count ? '，' + count + ' 本书回到未分类' : ''));
  }

  function characterPreview(id) {
    var list = books.filter(function (b) {
      return id === '*' ? isGlobal(b) : (!isGlobal(b) && recipientIds(b).indexOf(id) !== -1);
    });
    return list.slice(0, 3).map(function (b) { return b.title || '未命名'; }).join('、');
  }

  function assignedCount(id) {
    return books.filter(function (b) {
      return !isGlobal(b) && recipientIds(b).indexOf(id) !== -1;
    }).length;
  }

  function bookCard(book) {
    var c = book.color || PALETTE[0];
    var count = (book.entries || []).length;
    var pin = book.pinned ? '<span class="wb-book-pin">置顶</span>' : '';
    return '<div class="wb-book-card" role="button" tabindex="0" onclick="openBookDetail(\'' + esc(book.id) + '\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openBookDetail(\'' + esc(book.id) + '\')}" aria-label="翻开《' + esc(book.title || '未命名') + '》">'
      + '<span class="wb-book-cover" style="--wb-cover:' + c + '">'
      + '<span class="wb-book-spine"></span>'
      + '<span class="wb-book-cat">' + esc(bookCategory(book)) + '</span>'
      + '<span class="wb-book-glyph">' + esc(initialOf(book.title)) + '</span>'
      + '<span class="wb-book-title">' + esc(book.title || '未命名') + '</span>'
      + '<span class="wb-book-menu" role="button" tabindex="0" aria-label="书本操作" onclick="event.stopPropagation();openWorldBookActions(\'' + esc(book.id) + '\')" onkeydown="event.stopPropagation();if(event.key===\'Enter\'){event.preventDefault();openWorldBookActions(\'' + esc(book.id) + '\')}">⋯</span>'
      + pin
      + '</span>'
      + '<span class="wb-book-card-meta"><b>' + count + ' 条</b><span>·</span><span>' + esc(recipientLabel(book)) + '</span></span></div>';
  }

  function bookGroupHead(cat, count) {
    return '<div class="wb-group-head"><span class="wb-group-title">' + esc(cat) + '</span>'
      + '<span class="wb-group-count">' + count + ' 本</span></div>';
  }

  function emptyTab(title, note, action, actionLabel) {
    return '<div class="wb-empty-tab"><div class="wb-empty-mark">✉</div><b>' + esc(title) + '</b>'
      + '<span>' + esc(note) + '</span>'
      + (action ? '<button type="button" class="wb-empty-action" onclick="' + action + '">' + esc(actionLabel || '新建一本') + '</button>' : '')
      + '</div>';
  }

  function worldFilterLabel() {
    if (state.person) return { title: charName(state.person) + ' 的书', note: '全局书也在，指定给 Ta 的排在前面。再点一下上方「书」，就能看全部。' };
    if (state.filter === 'global') return { title: '全局书', note: '这些书的收件人是所有角色，每个角色页都能看到。再点一下上方「书」，就能看全部。' };
    if (state.category) return { title: '分类：' + state.category, note: '只看这个分类下的书。再点一下上方「书」，就能看全部。' };
    return null;
  }

  function renderMainTabs() {
    var box = $('world-main-tabs');
    if (!box) return;
    var defs = [
      ['books', '书', books.length],
      ['categories', '分类', categoryList().length],
      ['characters', '角色', chars().length]
    ];
    var activeIndex = defs.map(function (d) { return d[0]; }).indexOf(state.tab);
    if (activeIndex < 0) activeIndex = 0;

    var buttons = box.querySelectorAll('.wb-main-tab');
    if (!buttons.length) {
      box.innerHTML = '<div class="liquid-tabs-pill" aria-hidden="true"></div>'
        + defs.map(function (d, i) {
          return '<button type="button" class="wb-main-tab liquid-tab' + (i === activeIndex ? ' active' : '') + '" onclick="setWorldTab(\'' + d[0] + '\')">'
            + d[1] + '<strong>' + d[2] + '</strong></button>';
        }).join('');
    } else {
      Array.prototype.forEach.call(buttons, function (btn, i) {
        var strong = btn.querySelector('strong');
        if (strong && defs[i]) strong.textContent = defs[i][2];
      });
    }

    var visible = box.getBoundingClientRect().width > 0;
    if (!mainTabs && visible && window.LiquidTabs) {
      try {
        mainTabs = new window.LiquidTabs(box, {
          initial: activeIndex,
          activeClass: 'active',
          bindClicks: false,
          content: '#world-tab-content',
          contentFollow: 2,
          contentFade: .025,
          edgeMax: 6,
          maxStretch: 1.38,
          onChange: function (index, meta) {
            if (!meta || meta.source !== 'drag') return;
            var key = defs[index] && defs[index][0];
            if (key) setWorldTab(key);
          },
          onActiveTap: function (index) {
            var key = defs[index] && defs[index][0];
            if (key === 'books' && (state.filter !== 'all' || state.person || state.category)) setWorldTab('books');
          }
        });
      } catch (e) {
        mainTabs = null;
      }
    }
    if (mainTabs) {
      mainTabs.setActive(activeIndex, { animate: true, silent: true });
      return;
    }

    Array.prototype.forEach.call(buttons, function (btn, i) {
      btn.classList.toggle('active', i === activeIndex);
    });
  }

  function bookTabActions() {
    return '<div class="wb-tab-actions wb-book-actions">'
      + '<button type="button" class="wb-tab-action wb-sort-action" onclick="openWorldSortModal()">排序 · ' + esc(sortLabel()) + '</button>'
      + '<button type="button" class="wb-tab-action wb-tab-action-add" onclick="openCreateBookModal()">＋ 新建一本</button>'
      + '</div>';
  }

  function renderBookTab() {
    if (state.category && state.catPick) return renderCategoryPicker(state.category);
    var list = sortBooks(filteredBooks());
    var filter = worldFilterLabel();
    var html = '';
    if (filter) {
      html += '<div class="wb-filter-note"><div><b>' + esc(filter.title) + '</b><span>' + esc(filter.note) + '</span></div></div>';
    }
    html += bookTabActions();
    if (!list.length) {
      if (state.category) {
        if (books.length) {
          html += emptyTab('「' + state.category + '」还没有书', '从现有书里选，归到这个分类；不用再新建一本。', 'startWorldCategoryPick()', '从现有书里选');
        } else {
          html += emptyTab('「' + state.category + '」还没有书', '书箱还是空的，点上面的「＋ 新建一本」，建好后会自动归到这个分类。', null);
        }
      } else {
        html += emptyTab(filter ? '这里还没有书' : '书箱还是空的', filter ? '换一个分类或角色看看，也可以点上面的「＋ 新建一本」。' : '新建一本，先给角色一个底色。', null);
      }
      return html;
    }
    if (state.category && categoryPickCandidates(state.category).length) {
      html += '<div class="wb-cat-pick-bar"><button type="button" class="wb-tab-action wb-tab-action-add" onclick="startWorldCategoryPick()">＋ 从现有书里加</button></div>';
    }
    if (!filter) {
      html += '<div class="wb-tab-lead">你的私人书箱，点封面翻书；点右上角「⋯」置顶或移出。</div>';
      var groups = categoryList();
      groups.forEach(function (cat) {
        var items = list.filter(function (b) { return bookCategory(b) === cat; });
        if (!items.length) return;
        html += '<div class="wb-book-group">' + bookGroupHead(cat, items.length)
          + '<div class="wb-book-grid">' + items.map(bookCard).join('') + '</div></div>';
      });
      return html;
    }
    html += '<div class="wb-book-group"><div class="wb-book-grid">' + list.map(bookCard).join('') + '</div></div>';
    return html;
  }

  function renderCategoryTab() {
    var cats = categoryList();
    var html = '<div class="wb-tab-lead">你给书分的类，点一类只看这一类。</div>'
      + '<div class="wb-tab-actions"><button type="button" class="wb-tab-action wb-tab-action-add" onclick="openCreateCategoryModal()">＋ 新建分类</button></div>';
    if (!cats.length) {
      html += emptyTab('还没有分类', '先建一个分类，之后新建或编辑书时填同一个名字就行。', null);
      return html;
    }
    var map = categoryCounts();
    html += cats.map(function (cat) {
      var first = books.filter(function (b) { return bookCategory(b) === cat; })[0] || {};
      var color = first.color || PALETTE[0];
      var more = cat === '未分类' ? '' : '<button type="button" class="wb-cat-more" aria-label="分类操作" onclick="event.stopPropagation();openWorldCategoryActions(\'' + esc(cat) + '\')">⋯</button>';
      return '<div class="wb-cat-card" role="button" tabindex="0" onclick="openWorldCategory(\'' + esc(cat) + '\')" onkeydown="if(event.key===\'Enter\'){event.preventDefault();openWorldCategory(\'' + esc(cat) + '\')}">'
        + '<span class="wb-cat-badge" style="background:' + color + '">' + esc(initialOf(cat)) + '</span>'
        + '<span class="wb-cat-copy"><span class="wb-cat-name">' + esc(cat) + '</span>'
        + '<span class="wb-cat-preview">' + esc(categoryPreview(cat) || '还没有书') + '</span></span>'
        + '<span class="wb-cat-count">' + (map[cat] || 0) + ' 本</span>' + more + '<span class="wb-book-arrow" aria-hidden="true">›</span></div>';
    }).join('');
    return html;
  }

  function renderCharacterTab() {
    var list = chars();
    var html = '<div class="wb-tab-lead">每个角色名下有哪些书。全局书会出现在所有人名下。</div>'
      + '<div class="wb-tab-actions"><button type="button" class="wb-tab-action" onclick="openWorldMatchModal()">给角色配书</button></div>';
    html += '<button type="button" class="wb-char-card" onclick="openWorldCharacter(\'*\')">'
      + '<span class="wb-char-av all">全</span>'
      + '<span class="wb-char-copy"><span class="wb-char-name">所有角色</span>'
      + '<span class="wb-char-preview">' + esc(characterPreview('*') || '还没有全局书') + '</span></span>'
      + '<span class="wb-char-count">' + globalCount() + ' 本</span><span class="wb-book-arrow" aria-hidden="true">›</span></button>';
    list.forEach(function (c) {
      var id = c.id;
      var count = assignedCount(id);
      var preview = characterPreview(id);
      html += '<button type="button" class="wb-char-card" onclick="openWorldCharacter(\'' + esc(id) + '\')">'
        + '<span class="wb-char-av">' + esc(initialOf(c.name || '未命名角色')) + '</span>'
        + '<span class="wb-char-copy"><span class="wb-char-name">' + esc(c.name || '未命名角色') + '</span>'
        + '<span class="wb-char-preview">' + esc(preview || '还没有分到书') + '</span></span>'
        + '<span class="wb-char-count">' + count + ' 本</span><span class="wb-book-arrow" aria-hidden="true">›</span></button>';
    });
    return html;
  }

  function renderWorldBookshelf() {
    if (!books.length) loadBooks();
    loadCategories();
    if (state.category && categoryList().indexOf(state.category) === -1) {
      state.category = '';
      state.catPick = false;
    }
    if (state.person && !chars().some(function (c) { return c.id === state.person; })) state.person = '';
    var sub = $('world-top-sub');
    if (sub) sub.textContent = books.length + ' 本书 · ' + categoryList().length + ' 个分类 · ' + chars().length + ' 个角色';
    renderMainTabs();
    var box = $('world-tab-content');
    if (!box) return;
    if (state.tab === 'categories') box.innerHTML = renderCategoryTab();
    else if (state.tab === 'characters') box.innerHTML = renderCharacterTab();
    else box.innerHTML = renderBookTab();
  }

  function setWorldTab(tab) {
    state.tab = (tab === 'categories' || tab === 'characters') ? tab : 'books';
    state.filter = 'all';
    state.person = '';
    state.category = '';
    state.catPick = false;
    state.listOpen = false;
    renderWorldBookshelf();
  }

  function openWorldCategory(cat) {
    state.tab = 'books';
    state.filter = 'all';
    state.person = '';
    state.category = cat || '';
    state.catPick = false;
    state.listOpen = false;
    renderWorldBookshelf();
  }

  function openWorldCharacter(id) {
    state.tab = 'books';
    state.category = '';
    state.catPick = false;
    state.person = '';
    if (id === '*') state.filter = 'global';
    else {
      state.filter = 'character';
      state.person = id || '';
    }
    state.listOpen = false;
    renderWorldBookshelf();
  }

  function clearWorldFilter() {
    state.tab = 'books';
    state.filter = 'all';
    state.person = '';
    state.category = '';
    state.catPick = false;
    state.listOpen = false;
    renderWorldBookshelf();
  }

  // ---------- 筛选 ----------
  function setWorldFilter(filter) {
    state.filter = (filter === 'global' || filter === 'character') ? filter : 'all';
    if (state.filter === 'all' || state.filter === 'global') state.person = '';
    state.listOpen = false;
    renderWorldBookshelf();
  }

  function setWorldCategory(category) {
    state.category = category || '';
    state.listOpen = false;
    renderWorldBookshelf();
  }

  function setWorldCategoryChip(el) {
    setWorldCategory((el && el.getAttribute('data-cat')) || '');
  }

  function setWorldPerson(id) {
    state.filter = 'character';
    state.person = id || '';
    state.listOpen = false;
    renderWorldBookshelf();
  }

  function toggleWorldBookList() {
    state.listOpen = !state.listOpen;
    renderWorldBookshelf();
  }

  // ---------- 给角色配书：只出清单，不写数据 ----------
  var matchState = { charId: '', result: null };

  var MATCH_THEMES = [
    'AI', '人工智能', '伴侣', '恋人', '情侣', '人机恋', '赛博', '聊天', '微信',
    '撒娇', '依恋', '依赖', '克制', '清冷', '恐惧', '害怕', '抛弃', '创伤',
    '原生家庭', 'INFP', '情绪', '倾听', '安慰', '边界', '尊重', '主体性',
    '日常', '记忆', '青梅竹马', '契约', '灵魂', '共生', '亲密', '私密',
    '剧场', '设定', '世界观', '剧情', '文风', '语言',
    '末末', '江芷末', '小手机', '终端', '代码', '人夫', '活人感', '吃醋',
    '偏爱', '救世主', '爹味', '面试', '工作', '贷款'
  ];

  var MATCH_STOP = /^(角色|设定|规则|对话|随时|在线|一个|自己|可以|不是|就是|没有|什么|这样|因为|所以|如果|但是|已经|还是|不会|不能|需要|时候|所有|他们|我们|你们|这个|那个|现在|然后|其实|只是|而且|或者|以及|一样|感觉|知道|觉得|开始|一直)$/;

  function matchCharList() {
    try {
      var saved = JSON.parse(localStorage.getItem('momo_characters') || '[]');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (e) {}
    return chars();
  }

  function matchChar() {
    var id = matchState.charId || activeCharId();
    var list = matchCharList();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return list[0] || null;
  }

  function renderMatchChars() {
    var box = $('wb-match-chars');
    if (!box) return;
    var list = matchCharList();
    if (!list.length) {
      box.innerHTML = '<div class="wb-match-empty">还没有角色卡，先去建一个角色。</div>';
      return;
    }
    box.innerHTML = list.map(function (c) {
      var on = c.id === matchState.charId;
      return '<button type="button" class="wb-match-char' + (on ? ' active' : '') + '" onclick="selectWorldMatchChar(\'' + esc(c.id) + '\')">' +
        '<span>' + esc(c.name || '未命名角色') + '</span>' +
      '</button>';
    }).join('');
  }

  function selectWorldMatchChar(id) {
    matchState.charId = id || '';
    renderMatchChars();
    buildWorldMatchList();
  }

  function openWorldMatchModal() {
    if (!books.length) loadBooks();
    matchState.charId = activeCharId();
    matchState.result = null;
    var mask = $('modal-world-match');
    if (mask) mask.classList.add('open');
    renderMatchChars();
    var result = $('wb-match-result');
    if (result) result.innerHTML = '';
    buildWorldMatchList();
  }

  function closeWorldMatchModal() {
    var mask = $('modal-world-match');
    if (mask) mask.classList.remove('open');
  }

  function matchNameParts(c) {
    var raw = String((c && c.name) || '').trim();
    if (!raw || /^(角色|未命名角色|测试人员|用户|我)$/.test(raw)) return [];
    var out = [raw];
    if (raw.length >= 3) out.push(raw.slice(1));
    if (raw.length >= 3) out.push(raw.slice(-2));
    return out.filter(function (x, i) {
      return x && x.length >= 2 && out.indexOf(x) === i;
    });
  }

  function charSignals(c) {
    var text = [
      c.name, c.tag, c.intro, c.prompt, c.promptBackup, c.directives,
      typeof c.relations === 'object' ? JSON.stringify(c.relations || {}) : (c.relations || '')
    ].join('\n');
    var terms = [];
    MATCH_THEMES.forEach(function (w) {
      if (text.indexOf(w) !== -1) terms.push(w);
    });
    [c.tag, c.intro].forEach(function (s) {
      var clean = String(s || '').replace(/[^0-9A-Za-z\u4e00-\u9fa5]+/g, ' ');
      clean.split(/\s+/).forEach(function (run) {
        if (run.length >= 2 && run.length <= 12) terms.push(run);
        for (var n = 2; n <= 4; n++) {
          for (var i = 0; i + n <= run.length; i++) terms.push(run.slice(i, i + n));
        }
      });
    });
    return {
      name: c.name || '',
      names: matchNameParts(c),
      terms: terms.filter(function (x, i) {
        return x && x.length >= 2 && !MATCH_STOP.test(x) && terms.indexOf(x) === i;
      })
    };
  }

  function bookMatchText(b) {
    var parts = [b.title, b.desc, bookCategory(b), b.note];
    (b.entries || []).forEach(function (e) {
      parts.push(e.title, e.content, (e.keywords || []).join(' '));
    });
    return parts.join('\n').slice(0, 9000);
  }

  function scoreBookForChar(c, b, sig) {
    var text = bookMatchText(b);
    var score = 0;
    var reasons = [];
    var nameHit = '';
    sig.names.forEach(function (n) {
      if (!nameHit && text.indexOf(n) !== -1) nameHit = n;
    });

    if (isGlobal(b)) {
      score += 6;
    } else if (recipientIds(b).indexOf(c.id) !== -1) {
      score += 50;
      reasons.push('收件人指定给「' + (c.name || '这个角色') + '」');
    } else {
      score -= 35;
      reasons.push('收件人是' + recipientLabel(b) + '，不是这个角色');
    }

    if (nameHit) {
      score += 24;
      reasons.push('书里直接写了「' + nameHit + '」');
    }

    var hits = [];
    sig.terms.forEach(function (t) {
      if (text.indexOf(t) !== -1) hits.push(t);
    });
    if (hits.length) {
      score += Math.min(hits.length * 3.5, 21);
      reasons.push('和角色卡重合：' + hits.slice(0, 4).join('、'));
    }

    var title = String(b.title || '');
    var titleDesc = title + ' ' + String(b.desc || '');
    var ruleish = /语言|规范|语气|文风|写作|称呼|节奏/.test(title);
    if (ruleish) {
      score += 22;
      reasons.push('语言/规则底座，适合所有角色常开');
    }
    if (/语言/.test(title) && /规范|呼吸|语法/.test(title)) {
      score += 16;
      reasons.push('语言底座书，先开这一本');
    }
    var nameInTitle = sig.names.some(function (n) { return title.indexOf(n) !== -1; });
    var relBook = /日常|微信|情绪|关系|撒娇|依恋|亲密|私密|剧场|原生家庭|INFP|创伤|倾听|陪伴/.test(titleDesc);

    var cat = bookCategory(b);
    if (cat === '人物') {
      if (nameHit) { score += 8; reasons.push('人物书，写的就是这个角色'); }
      else { score -= 6; reasons.push('人物书，但没写到这个角色'); }
    } else if (cat === '规则' || cat === '文风') {
      score += 8;
    } else if (cat === '世界观') {
      score += 3;
    } else if (cat === '剧情') {
      score += 2;
    } else if (cat === '备查') {
      score -= 8;
      reasons.push('备查类，不必常开');
    }

    var entryCount = (b.entries || []).length;
    if (!entryCount) {
      score -= 14;
      reasons.push('空书，没有可用词条');
    } else if (entryCount >= 7) {
      score -= 4;
      reasons.push('词条偏多，可能挤占上下文');
    }
    if (text.length >= 6000) {
      score -= 3;
      reasons.push('篇幅偏长，优先挑词条');
    }
    if (b.enabled === false) {
      score -= 18;
      reasons.push('这本书已停用');
    }

    return {
      book: b,
      score: score,
      nameHit: nameHit,
      nameInTitle: nameInTitle,
      ruleish: ruleish,
      relBook: relBook,
      reasons: reasons.filter(function (x, i) { return reasons.indexOf(x) === i; })
    };
  }

  function matchMeta(b) {
    var bits = [bookCategory(b), recipientLabel(b), (b.entries || []).length + ' 条'];
    if (b.enabled === false) bits.push('已停用');
    return bits.join(' · ');
  }

  function matchCard(item, kind) {
    var b = item.book;
    var pill = kind === 'core' ? '核心' : (kind === 'backup' ? '备选' : '暂不建议');
    var reason = item.reasons.length ? item.reasons.slice(0, 3).join('；') : '没有找到明显重合点和排斥点';
    return '<div class="wb-match-card ' + kind + '">' +
        '<div class="wb-match-card-top">' +
          '<div class="wb-match-card-title">' + esc(b.title || '未命名书') + '</div>' +
          '<span class="wb-match-pill ' + kind + '">' + pill + '</span>' +
        '</div>' +
        '<div class="wb-match-meta">' + esc(matchMeta(b)) + '</div>' +
        '<div class="wb-match-reason">' + esc(reason) + '</div>' +
      '</div>';
  }

  function matchSection(title, note, items, kind) {
    if (!items.length) return '';
    return '<div class="wb-match-group">' +
        '<div class="wb-match-group-head"><b>' + title + '</b><span>' + note + '</span></div>' +
        items.map(function (item) { return matchCard(item, kind); }).join('') +
      '</div>';
  }

  function buildWorldMatchList() {
    var c = matchChar();
    var result = $('wb-match-result');
    if (!result) return;
    if (!c) {
      result.innerHTML = '<div class="wb-match-empty">还没有角色卡，先去建一个角色。</div>';
      return;
    }
    if (!books.length) {
      result.innerHTML = '<div class="wb-match-empty">书箱是空的。先导入或新建几本书，再来配。</div>';
      return;
    }
    matchState.charId = c.id;

    var sig = charSignals(c);
    var hasRecipientBook = books.some(function (b) {
      return !isGlobal(b) && recipientIds(b).indexOf(c.id) !== -1;
    });
    var profileText = [c.prompt, c.promptBackup, c.directives].join('').trim();
    var thinProfile = profileText.length < 80 && (/测试/.test(String(c.tag || '')) || /测试人员/.test(String(c.name || '')) || !profileText);
    if ((sig.terms.length < 3 || thinProfile) && !hasRecipientBook) {
      result.innerHTML = '<div class="wb-match-empty">「' + esc(c.name || '这个角色') + '」的角色卡还只有名字或测试标签，书里也没有指定给 Ta 的书。先补一点性格、关系和说话方式，再来配书会更准。</div>';
      return;
    }

    var ranked = books.slice().map(function (b) {
      return scoreBookForChar(c, b, sig);
    }).sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (!!b.nameHit !== !!a.nameHit) return b.nameHit ? -1 : 1;
      return String(a.book.title || '').localeCompare(String(b.book.title || ''));
    });
    matchState.result = ranked;

    var core = [], backup = [], no = [];
    var rulePick = ranked.filter(function (x) { return x.ruleish && x.score >= 20; })[0];
    if (rulePick) core.push(rulePick);
    ranked.forEach(function (item) {
      if (core.indexOf(item) !== -1) return;
      if (core.length < 5 && item.score >= 30) core.push(item);
      else if (backup.length < 4 && item.score >= 10) backup.push(item);
      else no.push(item);
    });
    if (!core.length && ranked.length && ranked[0].score >= 15) {
      core.push(ranked[0]);
      backup = backup.filter(function (x) { return x !== ranked[0]; });
    }

    var noTotal = no.length;
    var noShown = no.slice(0, 10);
    var html = '';
    html += matchSection('核心用书', '先开这几本，别超过 5 本', core, 'core');
    html += matchSection('备选', '有余力再开，或按场景临时开', backup, 'backup');
    html += matchSection('暂不建议' + (noTotal > noShown.length ? '（只列前 10 本）' : ''), '和这个角色重合度低，或收件人不对', noShown, 'no');
    if (!html) html = '<div class="wb-match-empty">没有算出可用的清单，检查一下书箱里有没有停用书。</div>';
    if (noTotal > noShown.length) {
      html += '<div class="wb-match-foot">还有 ' + (noTotal - noShown.length) + ' 本暂不建议，没展开。</div>';
    }
    result.innerHTML = html;
  }

  // ---------- 书详情 ----------
  function openBookDetail(id) {
    var b = findBook(id);
    if (!b) return;
    currentBookId = id;
    var shell = $('world-bookshelf-wrapper');
    var detail = $('world-book-detail-wrapper');
    if (shell) shell.style.display = 'none';
    if (detail) detail.style.display = 'flex';
    renderBookDetail(b);
    // 每次打开都从信纸顶部开始，避免沿用上一本书的滚动位置
    var scroller = detail && detail.querySelector('.wb-detail-scroll');
    if (scroller) { scroller.scrollTop = 0; scroller.scrollLeft = 0; }
    switchBookTab('entries');
  }

  function backToBookshelf() {
    currentBookId = '';
    var shell = $('world-bookshelf-wrapper');
    var detail = $('world-book-detail-wrapper');
    if (detail) detail.style.display = 'none';
    if (shell) shell.style.display = 'flex';
    renderWorldBookshelf();
  }

  function renderBookDetail(b) {
    var index = books.indexOf(b) + 1;
    var c = colorVars(b);
    var title = $('book-detail-header-title');
    if (title) title.textContent = b.title;
    var sub = $('book-detail-sub');
    if (sub) {
      var ids = recipientIds(b);
      var recSub = isGlobal(b) ? '所有角色' : (!ids.length ? '未指派' : (ids.length === 1 ? charName(ids[0]) : ids.length + ' 个角色'));
      sub.textContent = '世界书 · 第 ' + index + ' 本 · 给 ' + recSub;
    }

    var env = $('book-envelope-back');
    if (env) {
      env.setAttribute('style', c);
      env.style.display = 'block';
    }
    var bname = $('book-back-name');
    if (bname) bname.innerHTML = 'WORLD BOOK<span>' + (b.entries || []).length + ' ENTRIES · PRIVATE LETTER</span>';
    var stamp = $('book-back-stamp');
    if (stamp) stamp.textContent = initialOf(b.title);
    var from = $('book-back-from');
    if (from) from.textContent = 'FROM ' + recipientLabel(b) + (b.desc ? ' · ' + b.desc : '');

    var lt = $('book-letter-title');
    if (lt) lt.textContent = b.title;
    var kick = $('book-letter-kicker');
    if (kick) {
      var ids = recipientIds(b);
      var recSummary = isGlobal(b) ? '所有角色' : (!ids.length ? '未指派' : (ids.length + ' 位收件人'));
      kick.textContent = 'WORLD BOOK · ' + recSummary;
    }
    var no = $('book-letter-no');
    if (no) {
      no.innerHTML = 'NO. ' + ('0' + index).slice(-2) + '<br>' + (fmtDate(b.updatedAt) || '—');
    }

    renderRecipientsInDetail(b);

    var count = $('book-tab-count');
    if (count) count.textContent = (b.entries || []).length;

    renderEntries(b);
    renderSettings(b);

    var foot = $('book-letter-foot');
    if (foot) {
      var names = recipientNames(b);
      var text = isGlobal(b) ? '所有角色都能拆开这封信。' : (!recipientIds(b).length ? '这本书还没寄给任何角色，只放在书箱里。' : (names.length > 1 ? '同一本书，也会出现在 ' + names.join(' / ') + ' 的书单里。' : '这本书只寄给 ' + names[0] + '。'));
      foot.innerHTML = '<span>' + esc(text) + '</span><span class="sign">user</span>';
    }
  }

  function renderRecipientsInDetail(b) {
    var box = $('book-recipients');
    if (!box) return;
    var html = '<span class="label">收件人</span>';
    if (isGlobal(b)) {
      html += '<span class="wb-recipient"><span class="av">全</span>所有角色</span>';
      html += '<span class="wb-recipient-count">全局书 · 每个书单都能看到</span>';
    } else {
      var ids = recipientIds(b);
      if (!ids.length) {
        html += '<span class="wb-recipient"><span class="av">—</span>未指派</span>';
      }
      ids.forEach(function (id) {
        html += '<span class="wb-recipient"><span class="av">' + esc(initialOf(charName(id))) + '</span><span class="name">' + esc(charName(id)) + '</span></span>';
      });
      html += '<button class="wb-recipient-add" onclick="openEditBookModal(\'' + esc(b.id) + '\')" aria-label="修改收件人">＋</button>';
      html += '<span class="wb-recipient-count">' + (ids.length ? '同时出现在 ' + ids.length + ' 个角色页' : '只留在全部书箱，不在任何角色页') + '</span>';
    }
    box.innerHTML = html;
  }

  function renderEntries(b) {
    var list = $('book-entries-list');
    if (!list) return;
    var entries = b.entries || [];
    if (!entries.length) {
      list.innerHTML = '<div class="wb-empty-entries">这本还没有词条。<br>先写一条常驻，给角色一个底色。</div>';
      return;
    }
    list.innerHTML = entries.map(function (e) {
      var keys = (e.keywords || []).map(function (k) { return '<span class="wb-key">' + esc(k) + '</span>'; }).join('');
      var seal = e.private ? '<span class="wb-seal private">私</span>' : (recipientIds(b).length > 1 ? '<span class="wb-seal">共</span>' : '<span class="wb-entry-dot"></span>');
      // 长英文模块名优先在下划线和连字符处换行，避免从单词中间硬劈开
      var titleHtml = esc(e.title).replace(/_/g, '_&#8203;').replace(/-/g, '-&#8203;');
      return '<div class="wb-entry">'
        + '<div class="wb-entry-top"><div class="wb-entry-title">' + titleHtml + '</div>' + seal + '</div>'
        + '<div class="wb-entry-text">' + brEntry(e.content) + '</div>'
        + '<div class="wb-entry-meta">' + (e.constant ? '<span class="wb-mini">常驻</span>' : '') + keys + '</div>'
        + '<div class="wb-entry-actions"><button onclick="openEditEntryModal(\'' + esc(e.id) + '\')">编辑</button><button onclick="deleteEntry(\'' + esc(e.id) + '\')">删除</button></div>'
        + '</div>';
    }).join('');
  }

  function renderSettings(b) {
    var panel = $('book-settings-panel');
    if (!panel) return;
    var swatches = PALETTE.map(function (c) {
      return '<span class="wb-swatch" style="background:' + c + (c === b.color ? ';outline:2px solid rgba(255,255,255,.7);outline-offset:1px' : '') + '"></span>';
    }).join('');
    panel.innerHTML = ''
      + '<div class="wb-setting-row"><span class="k">收件人</span><span class="v"><b>' + esc(recipientLabel(b)) + '</b></span></div>'
      + '<div class="wb-setting-row"><span class="k">主题色</span><span class="v"><span class="wb-swatch-row">' + swatches + '</span></span></div>'
      + '<div class="wb-setting-row"><span class="k">默认启用</span><span class="v"><b>' + (b.enabled !== false ? '已启用' : '已停用') + '</b></span></div>'
      + '<div class="wb-setting-row"><span class="k">生效场景</span><span class="v">由收件人和条目“私密”决定；群聊不注入私密条目。</span></div>'
      + '<div class="wb-setting-row"><span class="k">备注</span><span class="v">' + (b.note ? esc(b.note) : '未填写；备注只给自己看，不进提示词。') + '</span></div>'
      + '<button class="wb-edit-book" onclick="openEditBookModal(\'' + esc(b.id) + '\')">修改这本书</button>'
      + '<button class="wb-edit-book" onclick="deleteBook(\'' + esc(b.id) + '\')" style="color:#9b555d;">删除这本书</button>';
  }

  function switchBookTab(tab) {
    var entriesTab = $('book-tab-entries');
    var settingsTab = $('book-tab-settings');
    var entries = $('book-entries-list');
    var panel = $('book-settings-panel');
    var isSettings = tab === 'settings';
    if (entriesTab) entriesTab.classList.toggle('active', !isSettings);
    if (settingsTab) settingsTab.classList.toggle('active', isSettings);
    if (entries) entries.style.display = isSettings ? 'none' : 'block';
    if (panel) panel.style.display = isSettings ? 'block' : 'none';
    var add = document.querySelector('#world-book-detail-wrapper .wb-add-entry');
    if (add) add.style.display = isSettings ? 'none' : 'block';
  }

  // ---------- 新建 / 编辑书 ----------
  function renderRecipientPicker() {
    var box = $('book-recipient-picker');
    if (!box) return;
    var html = '<button class="wb-pick-chip all ' + (recipientDraft.indexOf(ALL) !== -1 ? 'active' : '') + '" onclick="toggleRecipient(\'' + ALL + '\')">所有角色</button>';
    chars().forEach(function (c) {
      html += '<button class="wb-pick-chip ' + (recipientDraft.indexOf(c.id) !== -1 ? 'active' : '') + '" onclick="toggleRecipient(\'' + esc(c.id) + '\')">' + esc(c.name || '未命名角色') + '</button>';
    });
    box.innerHTML = html;
  }

  function renderColorPicker() {
    var box = $('book-color-picker');
    if (!box) return;
    box.innerHTML = PALETTE.map(function (c) {
      return '<button class="wb-color-dot ' + (c === colorDraft ? 'active' : '') + '" style="background:' + c + '" onclick="selectBookColor(\'' + c + '\')" aria-label="' + c + '"></button>';
    }).join('');
  }

  function toggleRecipient(id) {
    if (id === ALL) {
      recipientDraft = [ALL];
    } else {
      recipientDraft = recipientDraft.filter(function (x) { return x !== ALL; });
      var idx = recipientDraft.indexOf(id);
      if (idx === -1) recipientDraft.push(id);
      else recipientDraft.splice(idx, 1);
      if (!recipientDraft.length) recipientDraft = [ALL];
    }
    renderRecipientPicker();
  }

  function selectBookColor(c) {
    colorDraft = c;
    renderColorPicker();
  }

  function openCreateBookModal() {
    editingBookId = '';
    var modal = $('modal-world-book');
    if (!modal) return;
    var title = $('modal-world-book-title');
    if (title) title.textContent = '新建一本书';
    ['input-book-title', 'input-book-desc', 'input-book-note', 'input-book-initial-entry'].forEach(function (id) {
      var el = $(id); if (el) el.value = '';
    });
    var catInput = $('input-book-category');
    if (catInput) catInput.value = state.category || '';
    recipientDraft = state.person ? [state.person] : [ALL];
    colorDraft = PALETTE[books.length % PALETTE.length];
    renderRecipientPicker();
    renderColorPicker();
    var init = $('group-initial-entry');
    if (init) init.style.display = 'block';
    modal.style.display = 'flex';
  }

  function openEditBookModal(id) {
    var b = findBook(id);
    if (!b) return;
    editingBookId = id;
    var modal = $('modal-world-book');
    if (!modal) return;
    var title = $('modal-world-book-title');
    if (title) title.textContent = '修改这本书';
    var bt = $('input-book-title'); if (bt) bt.value = b.title || '';
    var bd = $('input-book-desc'); if (bd) bd.value = b.desc || '';
    var bc = $('input-book-category'); if (bc) bc.value = b.category || '未分类';
    var bn = $('input-book-note'); if (bn) bn.value = b.note || '';
    recipientDraft = isGlobal(b) ? [ALL] : recipientIds(b).slice();
    if (!recipientDraft.length) recipientDraft = [ALL];
    colorDraft = b.color || PALETTE[0];
    renderRecipientPicker();
    renderColorPicker();
    var init = $('group-initial-entry');
    if (init) init.style.display = 'none';
    modal.style.display = 'flex';
  }

  function closeCreateBookModal() {
    var modal = $('modal-world-book');
    if (modal) modal.style.display = 'none';
  }

  function saveCreateBook() {
    var title = ($('input-book-title') && $('input-book-title').value || '').trim();
    if (!title) { toast('先给这本书起个名字'); return; }
    var desc = ($('input-book-desc') && $('input-book-desc').value || '').trim();
    var category = ($('input-book-category') && $('input-book-category').value || '').trim() || '未分类';
    var note = ($('input-book-note') && $('input-book-note').value || '').trim();
    var initial = ($('input-book-initial-entry') && $('input-book-initial-entry').value || '').trim();
    var recipients = recipientDraft.slice();
    var now = Date.now();

    if (editingBookId) {
      var b = findBook(editingBookId);
      if (!b) return;
      b.title = title;
      b.desc = desc;
      b.category = category;
      b.note = note;
      b.recipients = recipients;
      b.scope = recipients.length ? 'all' : 'none';
      b.color = colorDraft;
      b.updatedAt = now;
      closeCreateBookModal();
      saveBooks();
      if (currentBookId === b.id) renderBookDetail(b);
      renderWorldBookshelf();
      toast('这本已经改好');
      return;
    }

    if (!recipients.length) recipients = [ALL];

    var book = normalizeBook({
      id: 'book_' + now + Math.random().toString(36).slice(2, 5),
      title: title,
      desc: desc,
      category: category,
      note: note,
      color: colorDraft,
      recipients: recipients,
      scope: 'all',
      enabled: true,
      pinned: false,
      order: books.reduce(function (max, x) { return Math.max(max, Number(x.order) || 0); }, 0) + 100,
      updatedAt: now,
      entries: initial ? [{ id: 'entry_' + now + Math.random().toString(36).slice(2, 5), title: initial.slice(0, 18), content: initial, constant: true }] : []
    }, books.length);
    books.push(book);
    saveBooks();
    closeCreateBookModal();
    renderWorldBookshelf();
    openBookDetail(book.id);
    toast('已放进书箱');
  }

  // 给管家用的安全写入：只新增一本书，不改现有书，不弹窗。
  function createBook(draft) {
    draft = draft || {};
    var now = Date.now();
    var title = String(draft.title || '').trim().slice(0, 60) || '未命名书';
    var entries = Array.isArray(draft.entries) ? draft.entries : [];
    var book = normalizeBook({
      id: 'book_' + now + Math.random().toString(36).slice(2, 5),
      title: title,
      desc: String(draft.desc || '').trim().slice(0, 240),
      category: String(draft.category || '').trim().slice(0, 12) || '世界观',
      note: String(draft.note || '').trim().slice(0, 120),
      color: draft.color || '',
      recipients: Array.isArray(draft.recipients) && draft.recipients.length ? draft.recipients.slice() : [ALL],
      scope: 'all',
      enabled: true,
      pinned: false,
      order: books.reduce(function (max, x) { return Math.max(max, Number(x.order) || 0); }, 0) + 100,
      updatedAt: now,
      entries: entries.map(function (e) {
        e = e || {};
        return {
          id: e.id || ('entry_' + now + Math.random().toString(36).slice(2, 5)),
          title: String(e.title || '').trim().slice(0, 40) || '未命名条目',
          content: String(e.content || '').trim(),
          keywords: Array.isArray(e.keywords) ? e.keywords : [],
          constant: e.constant !== false,
          private: !!e.private,
          enabled: e.enabled !== false,
          createdAt: now
        };
      })
    }, books.length);
    books.push(book);
    saveBooks();
    renderWorldBookshelf();
    return book;
  }

  // 给管家用的安全追加：只往这本书里加词条，不改原词条、不动其他书。
  function appendEntries(bookId, list) {
    var b = findBook(bookId);
    if (!b) throw new Error('这本书不在书箱里了');
    var now = Date.now();
    var existing = {};
    (b.entries || []).forEach(function (x) {
      existing[String(x.title || '').trim()] = true;
    });
    var added = [];
    (Array.isArray(list) ? list : []).forEach(function (src) {
      src = src || {};
      var title = String(src.title || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 40);
      var content = String(src.content || '').trim().slice(0, 900);
      if (!title || !content || existing[title]) return;
      existing[title] = true;
      added.push(normalizeEntry({
        id: 'entry_' + now + Math.random().toString(36).slice(2, 5),
        title: title,
        content: content,
        keywords: [],
        constant: src.constant !== false,
        private: !!src.private,
        enabled: true,
        createdAt: now
      }));
    });
    if (!added.length) throw new Error('没有可追加的新词条');
    b.entries = (b.entries || []).concat(added);
    b.updatedAt = now;
    saveBooks();
    renderWorldBookshelf();
    return added;
  }

  // 撤销追加：只删这次新增的词条 id，原词条和别人后来加的都不碰。
  function removeEntries(bookId, entryIds) {
    var b = findBook(bookId);
    if (!b) return 0;
    var ids = {};
    (Array.isArray(entryIds) ? entryIds : []).forEach(function (id) { if (id) ids[id] = true; });
    var before = (b.entries || []).length;
    b.entries = (b.entries || []).filter(function (x) { return !ids[x.id]; });
    var removed = before - b.entries.length;
    if (removed) {
      b.updatedAt = Date.now();
      saveBooks();
      renderWorldBookshelf();
    }
    return removed;
  }

  // 给「撤销管家新建」用的静默删除：不弹 confirm，只删这一本。
  function removeBook(id) {
    var b = findBook(id);
    if (!b) return false;
    markBookDeleted(id);
    books = books.filter(function (x) { return x.id !== id; });
    saveBooks();
    if (currentBookId === id) backToBookshelf();
    else renderWorldBookshelf();
    return true;
  }

  function deleteBook(id) {
    var b = findBook(id);
    if (!b) return;
    if (!window.confirm('删除《' + b.title + '》？里面的词条也会一起删掉。')) return;
    markBookDeleted(id);
    books = books.filter(function (x) { return x.id !== id; });
    saveBooks();
    if (currentBookId === id) backToBookshelf();
    else renderWorldBookshelf();
  }

  function deleteCurrentBook() {
    if (!currentBookId) {
      toast('先打开一本书');
      return;
    }
    deleteBook(currentBookId);
  }

  // ---------- 条目 ----------
  function openCreateEntryModal() {
    if (!currentBookId) { toast('先打开一本书'); return; }
    editingEntryId = '';
    var modal = $('modal-world-entry');
    if (!modal) return;
    var title = $('modal-world-entry-title');
    if (title) title.textContent = '添加一条';
    ['input-entry-title', 'input-entry-keywords', 'input-entry-content'].forEach(function (id) {
      var el = $(id); if (el) el.value = '';
    });
    var constant = $('input-entry-constant'); if (constant) constant.checked = false;
    var priv = $('input-entry-private'); if (priv) priv.checked = false;
    modal.style.display = 'flex';
  }

  function openEditEntryModal(id) {
    var b = findBook(currentBookId);
    if (!b) return;
    var e = (b.entries || []).filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    editingEntryId = id;
    var modal = $('modal-world-entry');
    if (!modal) return;
    var title = $('modal-world-entry-title');
    if (title) title.textContent = '修改这条';
    var et = $('input-entry-title'); if (et) et.value = e.title || '';
    var ek = $('input-entry-keywords'); if (ek) ek.value = (e.keywords || []).join(', ');
    var ec = $('input-entry-content'); if (ec) ec.value = e.content || '';
    var constant = $('input-entry-constant'); if (constant) constant.checked = !!e.constant;
    var priv = $('input-entry-private'); if (priv) priv.checked = !!e.private;
    modal.style.display = 'flex';
  }

  function closeCreateEntryModal() {
    var modal = $('modal-world-entry');
    if (modal) modal.style.display = 'none';
  }

  function saveCreateEntry() {
    var b = findBook(currentBookId);
    if (!b) return;
    var title = ($('input-entry-title') && $('input-entry-title').value || '').trim();
    var content = ($('input-entry-content') && $('input-entry-content').value || '').trim();
    var keywords = normKeywords($('input-entry-keywords') && $('input-entry-keywords').value || '');
    var constant = !!($('input-entry-constant') && $('input-entry-constant').checked);
    var priv = !!($('input-entry-private') && $('input-entry-private').checked);
    if (!title) { toast('给这条起个名字'); return; }
    if (!content) { toast('正文还没写'); return; }

    var now = Date.now();
    if (editingEntryId) {
      var e = (b.entries || []).filter(function (x) { return x.id === editingEntryId; })[0];
      if (!e) return;
      e.title = title;
      e.content = content;
      e.keywords = keywords;
      e.constant = constant;
      e.private = priv;
    } else {
      b.entries = b.entries || [];
      b.entries.push({
        id: 'entry_' + now + Math.random().toString(36).slice(2, 5),
        title: title,
        content: content,
        keywords: keywords,
        constant: constant,
        private: priv,
        enabled: true,
        createdAt: now
      });
    }
    b.updatedAt = now;
    closeCreateEntryModal();
    saveBooks();
    renderBookDetail(b);
    renderWorldBookshelf();
    toast('这条已放进《' + b.title + '》');
  }

  function deleteEntry(id) {
    var b = findBook(currentBookId);
    if (!b) return;
    var e = (b.entries || []).filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    if (!window.confirm('删除“' + e.title + '”？')) return;
    b.entries = (b.entries || []).filter(function (x) { return x.id !== id; });
    b.updatedAt = Date.now();
    saveBooks();
    renderBookDetail(b);
    renderWorldBookshelf();
  }

  function toggleBookEnabled(id) {
    var b = findBook(id);
    if (!b) return;
    b.enabled = b.enabled === false;
    b.updatedAt = Date.now();
    saveBooks();
    if (currentBookId === id) renderBookDetail(b);
    renderWorldBookshelf();
  }

  // ---------- 注入：按书选、按条触发 ----------
  function modeAllowsBook(b, mode) {
    if (!b || b.enabled === false) return false;
    if (mode === 'group' && b.scope === 'single') return false;
    if (mode !== 'group' && b.scope === 'group') return false;
    return true;
  }

  function recipientsMatch(b, ids) {
    if (isGlobal(b)) return true;
    if (!ids || !ids.length) return false;
    return recipientIds(b).some(function (id) { return ids.indexOf(id) !== -1; });
  }

  function keywordHit(keys, text) {
    if (!keys || !keys.length) return true;
    var low = String(text || '').toLowerCase();
    if (!low) return false;
    return keys.some(function (k) {
      var kk = String(k || '').toLowerCase().trim();
      return kk && low.indexOf(kk) !== -1;
    });
  }

  function buildText(opts) {
    opts = opts || {};
    var mode = opts.mode || 'single';
    var ids = opts.charIds || [];
    var text = opts.text || '';
    var out = [];
    var seen = 0;

    var list = books.slice().sort(function (a, b) {
      var ga = isGlobal(a) ? 1 : 0;
      var gb = isGlobal(b) ? 1 : 0;
      if (ga !== gb) return ga - gb; // 角色书优先，预算不足先砍全局
      return (a.updatedAt || 0) - (b.updatedAt || 0);
    });

    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (!modeAllowsBook(b, mode)) continue;
      if (!recipientsMatch(b, ids)) continue;
      if (typeof opts.bookFilter === 'function' && !opts.bookFilter(b)) continue;
      var entries = b.entries || [];
      // 常驻优先
      entries = entries.slice().sort(function (a, c) { return (c.constant ? 1 : 0) - (a.constant ? 1 : 0); });
      for (var j = 0; j < entries.length; j++) {
        var e = entries[j];
        if (e.enabled === false) continue;
        if (e.private && mode === 'group') continue;
        if (typeof opts.entryFilter === 'function' && !opts.entryFilter(b, e)) continue;
        var line = '[' + b.title + ' · ' + e.title + ']: ' + (e.content || '');
        if (seen + line.length > MAX_WORLD_CHARS) {
          out.push('（世界书超过 3 万字，后面的条目已省略；可在世界书里关掉不需要的条目）');
          return out.length ? '【世界书 · 全量】\n' + out.join('\n') : '';
        }
        out.push(line);
        seen += line.length + 1;
      }
    }
    return out.length ? '【世界书 · 全量】\n' + out.join('\n') : '';
  }

  // 兼容旧地方读扁平数组：把老 worldEntries 映射成一本合成书，别让剧场突然空白
  function legacyFlatText() {
    var legacy = app().worldEntries || [];
    if (!legacy.length) return '';
    return '【世界书 · 旧版条目】\n' + legacy.map(function (e) {
      return '[' + (e.title || '旧条目') + ']: ' + (e.content || '');
    }).join('\n');
  }

  // ---------- 导入：兼容本 App / SillyTavern / 角色卡 character_book ----------
  function importId(prefix) {
    return prefix + Date.now() + Math.random().toString(36).slice(2, 5);
  }

  function importFileName(fileName) {
    var s = String(fileName || '').replace(/^.*[\\\/]/, '').replace(/\.(json|json5|txt|md|docx)$/i, '').trim();
    return s || '导入世界书';
  }

  function isEntryObject(x) {
    return !!x && typeof x === 'object' && !Array.isArray(x);
  }

  function looksLikeBook(x) {
    return isEntryObject(x) && (Array.isArray(x.entries) || isEntryObject(x.entries) || x.character_book || x.worldBook);
  }

  function importKeywords(entry) {
    var keys = [];
    var primary = entry.keywords || entry.keys || entry.key || entry.keywordsArray || entry.triggers || '';
    var secondary = entry.keysecondary || entry.keySecondary || entry.secondary_keys || entry.secondaryKeys || '';
    keys = keys.concat(normKeywords(primary));
    if (entry.selective !== false) keys = keys.concat(normKeywords(secondary));
    var seen = {};
    return keys.filter(function (k) {
      var low = String(k || '').toLowerCase();
      if (!low || seen[low]) return false;
      seen[low] = true;
      return true;
    });
  }

  function importEntry(entry, index) {
    if (!isEntryObject(entry)) return null;
    var content = entry.content != null ? entry.content : (entry.text != null ? entry.text : (entry.value != null ? entry.value : ''));
    content = String(content || '').trim();
    if (!content) return null;
    var keys = importKeywords(entry);
    var title = String(entry.title || entry.comment || entry.name || (keys[0] || ('条目 ' + (index + 1)))).trim();
    if (!title) title = '条目 ' + (index + 1);
    var constant = entry.constant === true || entry.always === true || entry.force === true;
    if (!keys.length) constant = true;
    var enabled = entry.enabled !== false && entry.disable !== true && entry.disabled !== true;
    return normalizeEntry({
      id: importId('entry_'),
      title: title.slice(0, 60),
      content: content,
      keywords: keys,
      constant: constant,
      private: entry.private === true,
      enabled: enabled,
      createdAt: Date.now()
    });
  }

  function receiverIdsForImport(raw) {
    if (!Array.isArray(raw.recipients) || !raw.recipients.length) return [ALL];
    var valid = {};
    chars().forEach(function (c) { valid[c.id] = true; });
    var kept = raw.recipients.filter(function (id) {
      return id === ALL || valid[id];
    });
    if (!kept.length) return [ALL];
    return kept.indexOf(ALL) !== -1 ? [ALL] : kept;
  }

  function importBook(raw, index, fileName, total) {
    if (!isEntryObject(raw)) return null;
    var rawEntries = raw.entries;
    if (isEntryObject(rawEntries)) {
      rawEntries = Object.keys(rawEntries).map(function (k) { return rawEntries[k]; });
    }
    if (!Array.isArray(rawEntries)) rawEntries = [];
    var entries = rawEntries.map(importEntry).filter(Boolean);

    var title = String(raw.title || raw.name || raw.bookName || raw.book_name || '').trim();
    if (!title) title = importFileName(fileName) + (total > 1 ? ' ' + (index + 1) : '');
    var desc = String(raw.desc || raw.description || raw.summary || '从外部世界书导入').trim();
    var scope = raw.scope === 'single' || raw.scope === 'group' ? raw.scope : 'all';
    var color = /^#[0-9a-f]{6}$/i.test(String(raw.color || '')) ? raw.color : PALETTE[(books.length + index) % PALETTE.length];

    return normalizeBook({
      id: importId('book_'),
      title: title.slice(0, 40),
      desc: desc.slice(0, 200),
      color: color,
      scope: scope,
      note: '导入自 ' + fileName,
      enabled: raw.enabled !== false,
      recipients: receiverIdsForImport(raw),
      updatedAt: Date.now(),
      entries: entries
    }, books.length + index);
  }

  function unwrapImport(raw, fileName) {
    if (Array.isArray(raw)) {
      if (!raw.length) return [];
      if (raw.every(looksLikeBook)) return raw;
      return [{ title: importFileName(fileName), entries: raw }];
    }
    if (!isEntryObject(raw)) return [];
    if (raw.data && raw.data.character_book) {
      var cb = raw.data.character_book;
      if (!isEntryObject(cb)) return [];
      if (!cb.title) cb.title = raw.data.name || raw.data.character_name || importFileName(fileName);
      return [cb];
    }
    if (raw.character_book) {
      var cb2 = raw.character_book;
      if (!isEntryObject(cb2)) return [];
      if (!cb2.title) cb2.title = cb2.name || importFileName(fileName);
      return [cb2];
    }
    if (raw.worldBook && isEntryObject(raw.worldBook)) return [raw.worldBook];
    if (raw.world_book && isEntryObject(raw.world_book)) return [raw.world_book];
    if (raw.book && isEntryObject(raw.book)) return [raw.book];
    if (Array.isArray(raw.worldBooks)) return raw.worldBooks;
    if (Array.isArray(raw.worldbooks)) return raw.worldbooks;
    if (Array.isArray(raw.world_books)) return raw.world_books;
    if (Array.isArray(raw.books)) return raw.books;
    if (raw.world_info && isEntryObject(raw.world_info)) return [raw.world_info];
    if (raw.worldInfo && isEntryObject(raw.worldInfo)) return [raw.worldInfo];
    if (raw.entries) {
      if (Array.isArray(raw.entries) && raw.entries.length && raw.entries.every(looksLikeBook)) return raw.entries;
      return [raw];
    }
    if (raw.key || raw.keys || raw.keywords || raw.content || raw.text) return [{ title: importFileName(fileName), entries: [raw] }];
    return [];
  }

  function parseWorldBookText(text, fileName) {
    var clean = String(text || '').replace(/^\uFEFF/, '');
    var raw;
    try {
      raw = JSON.parse(clean);
    } catch (e) {
      if (!/^\s*[\{\[]/.test(clean)) {
        return parsePlainDocWorldBook(clean, fileName);
      }
      throw e;
    }
    var list = unwrapImport(raw, fileName || '导入世界书');
    var out = list.map(function (b, i) {
      return importBook(b, i, fileName || '导入世界书', list.length);
    }).filter(function (b) { return b && b.entries && b.entries.length; });
    if (!out.length) throw new Error('没认出这本书的条目。世界书需要 entries / worldBooks；如果是 .nuopreset 或带 blocks / prompts 的聊天预设，请去「聊天设定 → 提示词预设」导入');
    return out;
  }

  // ---------- Word 文档（.docx）读取：标题 / 表格 / 关键词行 / 空行分条 ----------
  function docxLocalName(node) {
    return String((node && (node.localName || node.nodeName)) || '').replace(/^.*:/, '').toLowerCase();
  }

  function docxParagraphText(p) {
    var out = '';
    (function walk(node) {
      if (!node) return;
      for (var i = 0; i < node.childNodes.length; i++) {
        var ch = node.childNodes[i];
        if (ch.nodeType !== 1) continue;
        var name = docxLocalName(ch);
        if (name === 't') out += ch.textContent || '';
        else if (name === 'tab') out += '\t';
        else if (name === 'br' || name === 'cr') out += '\n';
        else if (name !== 'ppr' && name !== 'rpr' && name !== 'deltext') walk(ch);
      }
    })(p);
    return out.replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function docxParagraphLevel(p) {
    var pPr = p.getElementsByTagName('w:pPr')[0];
    if (!pPr) return 0;
    var style = pPr.getElementsByTagName('w:pStyle')[0];
    var val = style ? String(style.getAttribute('w:val') || style.getAttribute('val') || '') : '';
    var levelMatch = val.match(/(?:heading|标题|head)(?:\s|_)*([1-6])/i) || val.match(/^([1-6])$/);
    if (levelMatch) return parseInt(levelMatch[1], 10);
    if (/^(title|标题)$/i.test(val)) return 1;
    var outline = pPr.getElementsByTagName('w:outlineLvl')[0];
    var outlineVal = outline ? parseInt(outline.getAttribute('w:val') || outline.getAttribute('val'), 10) : NaN;
    if (!isNaN(outlineVal) && outlineVal >= 0 && outlineVal < 6) return outlineVal + 1;
    return 0;
  }

  function docxTableRows(tbl) {
    var rows = [];
    var trs = tbl.getElementsByTagName('w:tr');
    for (var i = 0; i < trs.length; i++) {
      var cells = [];
      var tcs = trs[i].getElementsByTagName('w:tc');
      for (var j = 0; j < tcs.length; j++) {
        var texts = [];
        var ps = tcs[j].getElementsByTagName('w:p');
        for (var k = 0; k < ps.length; k++) {
          var t = docxParagraphText(ps[k]);
          if (t) texts.push(t);
        }
        cells.push(texts.join('\n').trim());
      }
      rows.push(cells);
    }
    return rows;
  }

  function docxXmlToBlocks(xml) {
    var dom = new DOMParser().parseFromString(String(xml || ''), 'application/xml');
    if (dom.getElementsByTagName('parsererror')[0]) throw new Error('Word 文档结构读不出来');
    var body = dom.getElementsByTagName('w:body')[0] || dom.documentElement;
    var blocks = [];
    for (var i = 0; i < body.childNodes.length; i++) {
      var node = body.childNodes[i];
      if (!node || node.nodeType !== 1) continue;
      var name = docxLocalName(node);
      if (name === 'p') {
        var text = docxParagraphText(node);
        if (text) blocks.push({ type: 'p', text: text, level: docxParagraphLevel(node) });
        else blocks.push({ type: 'blank' });
      } else if (name === 'tbl') {
        var rows = docxTableRows(node);
        if (rows.length) blocks.push({ type: 'table', rows: rows });
      }
    }
    return blocks;
  }

  function cleanDocxTitle(text) {
    return String(text || '')
      .replace(/^#+\s*/, '')
      .replace(/^【\s*/, '')
      .replace(/】\s*$/, '')
      .replace(/[《》]/g, '')
      .replace(/^\s*\d+\s*[.、．]\s*/, '')
      .trim();
  }

  function splitDocxKeys(text) {
    var raw = String(text || '').replace(/^(?:关键词|关键字|触发词|键词|keys?|triggers?)\s*[:：]\s*/i, '');
    return raw.split(/[\n,，、;；|]+/).map(function (s) {
      return s.trim().replace(/^[-*·\s]+|[-*·\s]+$/g, '').replace(/^["“”']+|["“”']+$/g, '');
    }).filter(function (s) { return s && s.length <= 40; });
  }

  function docxTitleLine(text) {
    var t = String(text || '').trim();
    var m = t.match(/^【\s*([^】]{1,60})\s*】$/);
    if (m) return cleanDocxTitle(m[1]);
    m = t.match(/^(?:标题|条目|词条|条目名|名称|人物名|地名|组织名|物品名|事件名)\s*[:：]\s*(\S.{0,79})$/);
    if (m) return cleanDocxTitle(m[1]);
    m = t.match(/^第[一二三四五六七八九十百\d]+[条章]\s*[:：、]\s*(\S.{0,79})$/);
    if (m) return cleanDocxTitle(m[1]);
    return '';
  }

  function docxBookTitle(blocks, fileName) {
    var explicitTitle = '';
    var h1Texts = [];
    var h2Count = 0;
    blocks.forEach(function (b) {
      if (b.type !== 'p') return;
      var text = String(b.text || '').trim();
      if (!text) return;
      var m = text.match(/^(?:世界书|书名|世界书名|book)\s*[:：]\s*(.+)$/i);
      if (m && !explicitTitle) explicitTitle = cleanDocxTitle(m[1]);
      if (b.level === 1) h1Texts.push(cleanDocxTitle(text));
      if (b.level >= 2) h2Count++;
    });
    if (explicitTitle) return explicitTitle.slice(0, 40);
    if (h1Texts.length && h2Count > 0) return h1Texts[0].slice(0, 40);
    return importFileName(fileName);
  }

  function docxEntriesFromTables(blocks) {
    var entries = [];
    blocks.forEach(function (block) {
      if (block.type !== 'table') return;
      var rows = block.rows.filter(function (row) {
        return row && row.some(function (cell) { return String(cell || '').trim(); });
      });
      if (!rows.length) return;
      var header = rows[0].map(function (cell) {
        return String(cell || '').replace(/\s+/g, '').toLowerCase();
      });
      var titleIdx = -1, keyIdx = -1, contentIdx = -1;
      header.forEach(function (cell, i) {
        if (contentIdx < 0 && /内容|正文|描述|设定|解释|content|text|description|setting/.test(cell)) contentIdx = i;
        else if (keyIdx < 0 && /关键词|关键字|触发词|键词|key|trigger/.test(cell)) keyIdx = i;
        else if (titleIdx < 0 && /标题|名称|词条|条目|title|name/.test(cell)) titleIdx = i;
      });
      var hasHeader = contentIdx >= 0 && (titleIdx >= 0 || keyIdx >= 0);
      if (!hasHeader) {
        if (rows[0].length >= 3) { titleIdx = 0; keyIdx = 1; contentIdx = 2; }
        else if (rows[0].length === 2) { titleIdx = 0; contentIdx = 1; }
        else return;
      }
      for (var i = hasHeader ? 1 : 0; i < rows.length; i++) {
        var row = rows[i] || [];
        var title = titleIdx >= 0 ? String(row[titleIdx] || '') : '';
        var keys = keyIdx >= 0 ? splitDocxKeys(row[keyIdx] || '') : [];
        var content = contentIdx >= 0 ? String(row[contentIdx] || '') : '';
        if (!content.trim()) {
          var rest = [];
          for (var j = 0; j < row.length; j++) {
            if (j !== titleIdx && j !== keyIdx) rest.push(row[j]);
          }
          content = rest.join('\n');
        }
        content = content.trim();
        if (!content) continue;
        title = cleanDocxTitle(title);
        if (!title || /^\d+$/.test(title)) {
          title = cleanDocxTitle(content.split('\n')[0]).slice(0, 40) || ('条目 ' + (entries.length + 1));
        }
        entries.push({
          title: title.slice(0, 60),
          keywords: keys,
          content: content,
          constant: keys.length ? false : true
        });
      }
    });
    return entries;
  }

  function docxEntriesFromParagraphs(blocks, bookTitle) {
    var entries = [];
    var current = null;
    var pendingTitle = '';
    function flush() {
      if (!current) return;
      var content = current.lines.join('\n').trim();
      if (content) {
        entries.push({
          title: (current.title || content.split('\n')[0]).slice(0, 60),
          keywords: current.keys,
          content: content
        });
      }
      current = null;
    }
    blocks.forEach(function (b) {
      if (b.type !== 'p') return;
      var text = String(b.text || '').trim();
      if (!text) return;
      var level = b.level || 0;
      if (level > 0) {
        var heading = cleanDocxTitle(text);
        if (!heading) return;
        if (level === 1 && bookTitle && !current && !entries.length &&
            heading === cleanDocxTitle(bookTitle)) return;
        flush();
        pendingTitle = '';
        current = { title: heading, keys: [], lines: [] };
        return;
      }
      if (!current && /^(?:世界书|书名|世界书名|book)\s*[:：]/i.test(text)) return;
      var titleLine = docxTitleLine(text);
      if (titleLine) {
        flush();
        pendingTitle = '';
        current = { title: titleLine, keys: [], lines: [] };
        return;
      }
      var keyMatch = text.match(/^(?:关键词|关键字|触发词|键词|keys?|triggers?)\s*[:：]\s*(.+)$/i);
      if (keyMatch) {
        if (!current && pendingTitle) {
          current = { title: pendingTitle, keys: [], lines: [] };
          pendingTitle = '';
        }
        if (current) current.keys = splitDocxKeys(keyMatch[1]);
        return;
      }
      var contentMatch = text.match(/^(?:内容|正文|描述|设定|词条内容|详细设定)\s*[:：]\s*([\s\S]*)$/);
      if (contentMatch) {
        if (!current && pendingTitle) {
          current = { title: pendingTitle, keys: [], lines: [] };
          pendingTitle = '';
        }
        if (current && contentMatch[1].trim()) current.lines.push(contentMatch[1].trim());
        return;
      }
      if (current) {
        current.lines.push(text);
        return;
      }
      // 有些文档不用标题样式，只在一行短名字后面接「关键词 / 内容」。
      if (text.length <= 80 && !/[。！？!?；;]$/.test(text)) pendingTitle = cleanDocxTitle(text);
    });
    flush();
    return entries;
  }

  function docxEntriesFromBlankBlocks(blocks) {
    var groups = [];
    var group = [];
    function flush() {
      if (group.length) { groups.push(group); group = []; }
    }
    blocks.forEach(function (b) {
      if (b.type === 'table' || b.type === 'blank') flush();
      else if (b.type === 'p' && String(b.text || '').trim()) group.push(String(b.text).trim());
    });
    flush();

    var entries = [];
    groups.forEach(function (groupLines) {
      var lines = groupLines.join('\n').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      if (!lines.length) return;
      var title = '';
      var keys = [];
      var contentLines = [];
      lines.forEach(function (line, i) {
        var keyMatch = line.match(/^(?:关键词|关键字|触发词|键词|keys?|triggers?)\s*[:：]\s*(.+)$/i);
        if (keyMatch) { keys = splitDocxKeys(keyMatch[1]); return; }
        var contentMatch = line.match(/^(?:内容|正文|描述|设定|词条内容|详细设定)\s*[:：]\s*([\s\S]*)$/);
        if (contentMatch) { if (contentMatch[1].trim()) contentLines.push(contentMatch[1].trim()); return; }
        if (i === 0 && !title) { title = cleanDocxTitle(line); return; }
        contentLines.push(line);
      });
      if (!contentLines.length) contentLines = [lines[0]];
      if (!title) title = cleanDocxTitle(lines[0]).slice(0, 40);
      var content = contentLines.join('\n').trim();
      if (!content) return;
      entries.push({ title: title.slice(0, 60), keywords: keys, content: content });
    });
    return entries;
  }

  function buildWorldBookFromBlocks(blocks, fileName, desc, label) {
    var bookTitle = docxBookTitle(blocks, fileName);
    var entries = docxEntriesFromParagraphs(blocks, bookTitle);
    var tableEntries = docxEntriesFromTables(blocks);
    // 同一份文档可能既用标题分条、又在后面补表格：两边都收，按标题+正文去重。
    var merged = [];
    var seen = {};
    entries.concat(tableEntries).forEach(function (entry) {
      var key = String(entry.title || '') + '|' + String(entry.content || '').slice(0, 80).replace(/\s+/g, '');
      if (seen[key]) return;
      seen[key] = true;
      merged.push(entry);
    });
    entries = merged;
    if (!entries.length) entries = docxEntriesFromBlankBlocks(blocks);
    if (!entries.length) {
      var all = blocks.filter(function (b) { return b.type === 'p'; })
        .map(function (b) { return b.text; }).join('\n\n').trim();
      if (all) entries = [{ title: bookTitle, keywords: [], content: all }];
    }
    if (!entries.length) throw new Error('这个' + (label || '文档') + '里没认出词条。可以按「标题 / 关键词： / 内容」分条，或用表格分列');
    var book = importBook({
      title: bookTitle,
      desc: desc,
      entries: entries
    }, 0, fileName || '导入世界书', 1);
    if (!book || !book.entries || !book.entries.length) throw new Error('这个' + (label || '文档') + '里没有可用的词条内容');
    return book;
  }

  function parseDocxWorldBook(xml, fileName) {
    return [buildWorldBookFromBlocks(docxXmlToBlocks(xml), fileName, '从 Word 文档导入', 'Word 文档')];
  }

  function plainTextToBlocks(text) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    var blocks = [];
    lines.forEach(function (line) {
      var t = line.trim();
      if (!t) { blocks.push({ type: 'blank' }); return; }
      var heading = t.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        blocks.push({ type: 'p', text: heading[2], level: heading[1].length });
      } else {
        blocks.push({ type: 'p', text: t, level: 0 });
      }
    });
    return blocks;
  }

  function parsePlainDocWorldBook(text, fileName) {
    return [buildWorldBookFromBlocks(plainTextToBlocks(text), fileName, '从文本文档导入', '文档')];
  }

  function ensureDocxZip() {
    if (window.JSZip && typeof window.JSZip.loadAsync === 'function') {
      return Promise.resolve(window.JSZip);
    }
    return new Promise(function (resolve, reject) {
      var old = document.getElementById('docx-zip-loader');
      if (old) old.parentNode.removeChild(old);
      var script = document.createElement('script');
      script.id = 'docx-zip-loader';
      script.src = 'js/vendor/jszip.min.js?v=20261126-0046a';
      script.onload = function () {
        if (window.JSZip && typeof window.JSZip.loadAsync === 'function') resolve(window.JSZip);
        else reject(new Error('Word 解析组件没初始化成功'));
      };
      script.onerror = function () { reject(new Error('Word 解析组件加载失败，检查网络后重试')); };
      document.head.appendChild(script);
    });
  }

  function importDocxWorldBook(file, input) {
    toast('正在读取 Word 文档…');
    ensureDocxZip().then(function (JSZip) {
      return JSZip.loadAsync(file);
    }).then(function (zip) {
      var docFile = zip.file('word/document.xml');
      if (!docFile) {
        var found = zip.file(/word\/document\.xml$/i);
        docFile = found && found[0];
      }
      if (!docFile) throw new Error('这个 docx 里没找到正文');
      return docFile.async('string');
    }).then(function (xml) {
      if (String(xml || '').length > 16 * 1024 * 1024) throw new Error('Word 正文太大，先删掉图片或精简一下再导');
      finishWorldBookImport(parseDocxWorldBook(xml, file.name), file, input);
    }).catch(function (e) {
      toast('Word 导入失败：' + ((e && e.message) || '文件读不出来'));
      if (input) input.value = '';
    });
  }

  function normImportKey(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function importEntryKey(entry) {
    return normImportKey(entry && entry.title) + '\u0001' + normImportKey(entry && entry.content);
  }

  function importBookSignature(book) {
    return (book && book.entries || []).map(importEntryKey).filter(Boolean).sort().join('\u0002');
  }

  function uniqueImportEntries(list) {
    var seen = {};
    return (list || []).filter(function (entry) {
      var key = importEntryKey(entry);
      if (!key || key === '\u0001' || seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  // 同名的书只补新词条；完全重复的书不再追加。标题改过但内容一模一样的，也按重复处理。
  function planWorldBookImport(imported) {
    var working = books.map(function (book) {
      return { book: book, entries: (book.entries || []).slice() };
    });
    var operations = [];
    var skippedEntries = 0;
    imported.forEach(function (book) {
      var titleKey = normImportKey(book.title);
      var signature = importBookSignature(book);
      var match = null;
      for (var i = 0; i < working.length; i++) {
        var rec = working[i];
        if ((titleKey && normImportKey(rec.book.title) === titleKey) || (signature && importBookSignature(rec.book) === signature)) {
          match = rec;
          break;
        }
      }
      var entries = uniqueImportEntries(book.entries);
      if (!match) {
        working.push({ book: book, entries: entries });
        operations.push({ type: 'add', book: book });
        return;
      }
      var seen = {};
      match.entries.forEach(function (entry) { seen[importEntryKey(entry)] = true; });
      var fresh = entries.filter(function (entry) { return !seen[importEntryKey(entry)]; });
      skippedEntries += entries.length - fresh.length;
      if (!fresh.length) return;
      match.entries = match.entries.concat(fresh);
      operations.push({ type: 'merge', book: match.book, entries: fresh });
    });
    return { operations: operations, skippedEntries: skippedEntries };
  }

  function finishWorldBookImport(imported, file, input) {
    try {
      if (!imported || !imported.length) throw new Error('没有可导入的词条');
      loadBooks();
      var plan = planWorldBookImport(imported);
      var importedNames = imported.map(function (b) { return '《' + b.title + '》'; }).join('、');
      if (!plan.operations.length) {
        toast(importedNames + '之前已经导入过，没有重复添加');
        return;
      }
      var operations = plan.operations;
      var names = operations.map(function (op) { return '《' + op.book.title + '》'; }).join('、');
      var total = operations.reduce(function (sum, op) {
        return sum + (op.type === 'add' ? ((op.book.entries || []).length) : op.entries.length);
      }, 0);
      var repeatNote = plan.skippedEntries
        ? '\n其中 ' + plan.skippedEntries + ' 条重复词条会自动跳过。'
        : '';
      var mergeNote = operations.some(function (op) { return op.type === 'merge'; })
        ? '\n同名的书会补进原书，不会重复建一本。'
        : '';
      if (!window.confirm('识别到 ' + operations.length + ' 本世界书：' + names + '\n共 ' + total + ' 条新词条。' + repeatNote + mergeNote + '\n\n导入后会追加到你的书箱，收件人默认所有角色，之后可以自己改。')) return;
      operations.forEach(function (op) {
        if (op.type === 'add') {
          books.push(op.book);
        } else {
          op.book.entries = (op.book.entries || []).concat(op.entries);
          op.book.updatedAt = Date.now();
        }
      });
      saveBooks();
      renderWorldBookshelf();
      if (operations.length === 1) openBookDetail(operations[0].book.id);
      var addedBooks = operations.filter(function (op) { return op.type === 'add'; }).length;
      var mergedBooks = operations.length - addedBooks;
      var msg = [];
      if (addedBooks) msg.push('新增 ' + addedBooks + ' 本');
      if (mergedBooks) msg.push('补充 ' + mergedBooks + ' 本');
      if (plan.skippedEntries) msg.push('跳过 ' + plan.skippedEntries + ' 条重复');
      toast(msg.join('，') + '，共 ' + total + ' 条新词条');
    } catch (e) {
      toast('导入失败：' + ((e && e.message) || '文件格式不对'));
    } finally {
      if (input) input.value = '';
    }
  }

  function chatPresetKind(raw) {
    if (!isEntryObject(raw)) return '';
    if (raw.__nuojijiChatPreset === true && Array.isArray(raw.blocks)) return 'nuojiji';
    if (Array.isArray(raw.blocks) && (raw.mode || raw.params || raw.regexRules)) return 'nuojiji';
    if (Array.isArray(raw.prompts)) return 'sillytavern';
    return '';
  }

  function routeChatPresetImport(text, fileName, kind) {
    var label = kind === 'sillytavern' ? '酒馆聊天预设' : '糯叽机聊天预设';
    if (!window.PromptPresets || typeof window.PromptPresets.importText !== 'function') {
      toast('这是' + label + '，不是世界书。去「聊天设定 → 提示词预设 → 导入」就能用');
      return true;
    }
    if (!window.confirm('这个文件是' + label + '，不是世界书。\n\n世界书只认 entries / worldBooks，所以刚才会导入失败。\n\n点「确定」按聊天预设导入到「线上聊天」；点「取消」先不导入。')) return true;
    try {
      var count = window.PromptPresets.importText(text, fileName, 'chat', { skipConfirm: true });
      if (count) toast('已按聊天预设导入 ' + count + ' 套到线上聊天');
    } catch (e) {
      toast('聊天预设导入失败：' + ((e && e.message) || '文件格式不对'));
    }
    return true;
  }

  function openWorldBookImport() {
    var input = $('world-book-import-input');
    if (!input) { toast('导入入口没找到，刷新一下页面'); return; }
    input.click();
  }

  function handleWorldBookImportFile(input) {
    var file = input && input.files && input.files[0];
    if (!file) return;
    var isDocx = /\.docx$/i.test(file.name) || /wordprocessingml/i.test(String(file.type || ''));
    var maxBytes = (isDocx ? 20 : 8) * 1024 * 1024;
    if (file.size > maxBytes) {
      toast('这个文件超过 ' + (maxBytes / 1024 / 1024) + 'MB，先精简一下再导');
      input.value = '';
      return;
    }
    if (isDocx) {
      importDocxWorldBook(file, input);
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var text = String(reader.result || '');
        var raw = null;
        try { raw = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) {}
        var presetKind = chatPresetKind(raw);
        if (presetKind) {
          routeChatPresetImport(text, file.name, presetKind);
          input.value = '';
          return;
        }
        finishWorldBookImport(parseWorldBookText(text, file.name), file, input);
      } catch (e) {
        toast('导入失败：' + ((e && e.message) || '文件格式不对'));
        input.value = '';
      }
    };
    reader.onerror = function () {
      toast('文件读取失败');
      input.value = '';
    };
    reader.readAsText(file, 'utf-8');
  }

  // ---------- 暴露 ----------
  loadBooks();

  window.WB = {
    books: function () { return books; },
    reload: loadBooks,
    isGlobal: isGlobal,
    recipientIds: recipientIds,
    recipientLabel: recipientLabel,
    recipientNames: recipientNames,
    activeCharId: activeCharId,
    buildText: buildText,
    legacyFlatText: legacyFlatText,
    openBookDetail: openBookDetail,
    applyCategories: applyCategories,
    createBook: createBook,
    appendEntries: appendEntries,
    removeEntries: removeEntries,
    removeBook: removeBook,
    category: bookCategory,
    categories: categoryList,
    render: renderWorldBookshelf,
    parseImportText: parseWorldBookText
  };

  window.renderWorldBookshelf = renderWorldBookshelf;
  window.openBookDetail = openBookDetail;
  window.openWorldBookImport = openWorldBookImport;
  window.handleWorldBookImportFile = handleWorldBookImportFile;
  window.backToBookshelf = backToBookshelf;
  window.openCreateBookModal = openCreateBookModal;
  window.openEditBookModal = openEditBookModal;
  window.closeCreateBookModal = closeCreateBookModal;
  window.saveCreateBook = saveCreateBook;
  window.openCreateCategoryModal = openCreateCategoryModal;
  window.closeCreateCategoryModal = closeCreateCategoryModal;
  window.saveCreateCategory = saveCreateCategory;
  window.deleteBook = deleteBook;
  window.deleteCurrentBook = deleteCurrentBook;
  window.openCreateEntryModal = openCreateEntryModal;
  window.openEditEntryModal = openEditEntryModal;
  window.closeCreateEntryModal = closeCreateEntryModal;
  window.saveCreateEntry = saveCreateEntry;
  window.deleteEntry = deleteEntry;
  window.toggleBookEnabled = toggleBookEnabled;
  window.switchBookTab = switchBookTab;
  window.setWorldFilter = setWorldFilter;
  window.setWorldCategory = setWorldCategory;
  window.setWorldCategoryChip = setWorldCategoryChip;
  window.setWorldPerson = setWorldPerson;
  window.toggleWorldBookList = toggleWorldBookList;
  window.setWorldTab = setWorldTab;
  window.openWorldCategory = openWorldCategory;
  window.startWorldCategoryPick = startWorldCategoryPick;
  window.finishWorldCategoryPick = finishWorldCategoryPick;
  window.assignWorldBookToCategory = assignWorldBookToCategory;
  window.openWorldBookActions = openWorldBookActions;
  window.closeWorldBookActions = closeWorldBookActions;
  window.toggleWorldBookPin = toggleWorldBookPin;
  window.moveWorldBook = moveWorldBook;
  window.removeWorldBookFromCategory = removeWorldBookFromCategory;
  window.removeWorldBookFromRecipient = removeWorldBookFromRecipient;
  window.editWorldBookFromActions = editWorldBookFromActions;
  window.deleteWorldBookFromActions = deleteWorldBookFromActions;
  window.openWorldCategoryActions = openWorldCategoryActions;
  window.closeWorldCategoryActions = closeWorldCategoryActions;
  window.viewWorldCategoryFromActions = viewWorldCategoryFromActions;
  window.deleteWorldCategory = deleteWorldCategory;
  window.openWorldSortModal = openWorldSortModal;
  window.closeWorldSortModal = closeWorldSortModal;
  window.setWorldSort = setWorldSort;
  window.openWorldCharacter = openWorldCharacter;
  window.clearWorldFilter = clearWorldFilter;
  window.openWorldMatchModal = openWorldMatchModal;
  window.closeWorldMatchModal = closeWorldMatchModal;
  window.selectWorldMatchChar = selectWorldMatchChar;
  window.buildWorldMatchList = buildWorldMatchList;
  window.toggleRecipient = toggleRecipient;
  window.selectBookColor = selectBookColor;
  window.openWorldBoxNameModal = openWorldBoxNameModal;
  window.closeWorldBoxNameModal = closeWorldBoxNameModal;
  window.saveWorldBoxName = saveWorldBoxName;
})();
