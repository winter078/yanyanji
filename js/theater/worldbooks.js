// 世界书 · 总库
// 书只存一份；标签只给用户看；角色拿到的是「借书证」——按标签和读法取用，不把书领走。
(function () {
  'use strict';

  var K_BOOKS = 'momo_world_books';
  var K_DELETED = 'momo_world_books_deleted';
  var K_BOX_NAME = 'momo_world_box_name';
  var K_CATS = 'momo_world_categories';
  var K_SORT = 'momo_world_sort';
  var K_READ = 'momo_world_read_profiles_v1';
  var ALL = '*';
  var PALETTE = ['#7d8fae', '#7d927f', '#b08086', '#a493c9', '#64827e', '#8d7b62'];
  var MAX_WORLD_CHARS = 60000;

  var books = [];
  var customCategories = [];
  var categoriesLoaded = false;
  var state = { tab: 'books', filter: 'all', person: '', category: '', catPick: false, listOpen: false, sort: 'manual', readChar: '', tagOpen: false };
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
  var batchMode = false;
  var batchIds = {};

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

  // 标签是用户看的索引，不是书的归属。一本书只归一个标签（旧数据里的多标签仍可读取），
  // 书本身只有一份；角色拿到的是“阅读权”，不是把书领走。
  function cleanTags(v) {
    var raw = Array.isArray(v) ? v : String(v || '').split(/[,，、;；\/|]+/);
    var seen = {};
    var out = [];
    raw.forEach(function (x) {
      var name = cleanCategoryName(x);
      if (!name || name === '未分类') return;
      if (seen[name]) return;
      seen[name] = 1;
      out.push(name);
    });
    return out.slice(0, 8);
  }

  function bookTags(b) {
    var tags = cleanTags(b && b.tags);
    if (!tags.length) {
      var cat = String((b && b.category) || '').trim();
      tags = [cat && cat !== '未分类' ? cat : '未分类'];
    }
    return tags;
  }

  function primaryTag(b) {
    return bookTags(b)[0] || '未分类';
  }

  function hasBookTag(b, tag) {
    return bookTags(b).indexOf(tag) !== -1;
  }

  function setBookTags(b, tags) {
    if (!b) return;
    var clean = cleanTags(tags);
    b.tags = clean.length ? clean : ['未分类'];
    b.category = b.tags[0] || '未分类';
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
    var legacyCat = String(b.category || '').trim() || '未分类';
    var tags = cleanTags(b.tags);
    out.tags = tags.length ? tags : (legacyCat === '未分类' ? ['未分类'] : [legacyCat]);
    out.category = out.tags[0] || '未分类';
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
      var old = bookTags(b).join(' / ');
      var next = cleanCategoryName(ch.category) || '未分类';
      if (old === next) return;
      setBookTags(b, [next]);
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
    return primaryTag(b);
  }

  // ---------- 角色借书证：分类授权 + 读法 ----------
  // 规则只记“能读什么、怎么读”，不记“这本书归谁”。
  // level: core(核心) / background(背景) / scene(场景) / flavor(氛围) / off(关闭)
  // position: before(角色定义前) / after(角色定义后) / chat(对话内) / tail(尾段)
  function readWeight(level) {
    if (level === 'core') return 100;
    if (level === 'background') return 70;
    if (level === 'scene') return 40;
    if (level === 'flavor') return 20;
    return 0;
  }

  function defaultLevelForTag(tag) {
    var name = String(tag || '');
    if (/世界观|世界|规则|设定|底层|常识/.test(name)) return 'core';
    if (/关系|人物|背景|身世|时间线|历史/.test(name)) return 'background';
    if (/地点|场景|地图|事件|势力/.test(name)) return 'scene';
    if (/语气|口癖|氛围|风格|禁忌|红线/.test(name)) return 'flavor';
    return 'background';
  }

  function defaultPositionForLevel(level) {
    if (level === 'core') return 'before';
    if (level === 'scene') return 'chat';
    if (level === 'flavor') return 'tail';
    return 'after';
  }

  function readRule(type, key, level, enabled) {
    level = level || 'background';
    return {
      type: type === 'book' ? 'book' : 'tag',
      key: String(key || ''),
      enabled: enabled !== false,
      level: level,
      position: defaultPositionForLevel(level),
      depth: 0,
      order: readWeight(level)
    };
  }

  function profileStore() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(K_READ) || 'null'); } catch (e) {}
    if (!raw || typeof raw !== 'object') raw = { v: 1, chars: {} };
    if (!raw.chars || typeof raw.chars !== 'object') raw.chars = {};
    raw.v = 1;
    return raw;
  }

  function saveProfileStore(store) {
    try { localStorage.setItem(K_READ, JSON.stringify(store || { v: 1, chars: {} })); } catch (e) {}
  }

  function defaultRulesForChar(charId) {
    var tags = categoryList();
    var out = [];
    tags.forEach(function (tag) {
      var list = books.filter(function (b) { return hasBookTag(b, tag); });
      var readable = list.some(function (b) {
        return isGlobal(b) || recipientIds(b).indexOf(charId) !== -1;
      });
      out.push(readRule('tag', tag, defaultLevelForTag(tag), readable));
    });
    return out;
  }

  function readRulesForChar(charId) {
    var store = profileStore();
    var entry = store.chars[charId];
    if (!entry || !Array.isArray(entry.rules)) {
      entry = { rules: defaultRulesForChar(charId) };
      store.chars[charId] = entry;
    }
    // 补上后来新建的标签；已有规则不动，避免把用户关掉的标签又打开。
    var known = {};
    entry.rules.forEach(function (r) { if (r && r.type === 'tag') known[r.key] = 1; });
    categoryList().forEach(function (tag) {
      if (known[tag]) return;
      var list = books.filter(function (b) { return hasBookTag(b, tag); });
      var readable = list.some(function (b) {
        return isGlobal(b) || recipientIds(b).indexOf(charId) !== -1;
      });
      entry.rules.push(readRule('tag', tag, defaultLevelForTag(tag), readable));
    });
    return entry.rules;
  }

  function findReadRule(charId, type, key) {
    var rules = readRulesForChar(charId);
    for (var i = 0; i < rules.length; i++) {
      if (rules[i] && rules[i].type === type && rules[i].key === key) return rules[i];
    }
    return null;
  }

  function saveReadRule(charId, type, key, patch) {
    if (!charId || !key) return null;
    var store = profileStore();
    var entry = store.chars[charId];
    if (!entry || !Array.isArray(entry.rules)) {
      entry = { rules: defaultRulesForChar(charId) };
      store.chars[charId] = entry;
    }
    var rule = null;
    entry.rules.forEach(function (r) {
      if (r && r.type === type && r.key === key) rule = r;
    });
    if (!rule) {
      rule = type === 'book'
        ? readRule('book', key, 'background', true)
        : readRule('tag', key, defaultLevelForTag(key), true);
      entry.rules.push(rule);
    }
    if (patch && typeof patch === 'object') {
      if (patch.enabled != null) rule.enabled = !!patch.enabled;
      if (patch.level) rule.level = patch.level;
      if (patch.position) rule.position = patch.position;
      if (patch.depth != null) rule.depth = Math.max(0, Number(patch.depth) || 0);
      rule.order = readWeight(rule.level);
    }
    saveProfileStore(store);
    return rule;
  }

  // 去掉某条显式规则，让这本书/这个标签回到默认判定。
  function clearReadRule(charId, type, key) {
    if (!charId || !key) return false;
    var store = profileStore();
    var entry = store.chars[charId];
    if (!entry || !Array.isArray(entry.rules)) return false;
    var before = entry.rules.length;
    entry.rules = entry.rules.filter(function (r) {
      return !(r && r.type === type && r.key === key);
    });
    if (entry.rules.length === before) return false;
    saveProfileStore(store);
    return true;
  }

  // 单本书的「加进书单 / 移出书单」。
  // 加书时如果这本书本来就能通过标签读，沿用标签给的读法，不突然降成背景。
  function setBookRead(charId, bookId, enabled) {
    var b = findBook(bookId);
    if (!b || !charId) return null;
    var direct = findReadRule(charId, 'book', bookId);
    if (enabled === false) {
      return saveReadRule(charId, 'book', bookId, { enabled: false });
    }
    var grant = bookGrantForChar(b, charId);
    var level = (direct && direct.level) || (grant && grant.level) || 'background';
    var position = (direct && direct.position) || (grant && grant.position) || defaultPositionForLevel(level);
    return saveReadRule(charId, 'book', bookId, {
      enabled: true,
      level: level,
      position: position
    });
  }

  function rulesForBook(b, charId) {
    var tags = bookTags(b);
    var out = [];
    tags.forEach(function (tag) {
      var r = findReadRule(charId, 'tag', tag);
      if (r) out.push({ rule: r, tag: tag });
    });
    return out;
  }

  function bookGrantForChar(b, charId) {
    if (!b || !charId) return null;
    var direct = findReadRule(charId, 'book', b.id);
    if (direct) {
      return direct.enabled === false ? null : {
        book: b,
        rule: direct,
        level: direct.level || 'background',
        position: direct.position || defaultPositionForLevel(direct.level),
        depth: Number(direct.depth) || 0,
        order: Number(direct.order) || readWeight(direct.level),
        source: 'book'
      };
    }
    var tagRules = rulesForBook(b, charId);
    var best = null;
    var explicitOff = 0;
    tagRules.forEach(function (item) {
      if (item.rule.enabled === false) { explicitOff++; return; }
      if (!best || readWeight(item.rule.level) > readWeight(best.level)) {
        best = {
          book: b,
          rule: item.rule,
          tag: item.tag,
          level: item.rule.level || 'background',
          position: item.rule.position || defaultPositionForLevel(item.rule.level),
          depth: Number(item.rule.depth) || 0,
          order: Number(item.rule.order) || readWeight(item.rule.level),
          source: 'tag'
        };
      }
    });
    // 非全局书（指定收件人 / 不指派）以收件人为准：
    // 标签规则只能调整被选中人的层级，不能把书漏给名单外的人。
    if (!isGlobal(b)) {
      if (recipientIds(b).indexOf(charId) === -1) return null;
      if (best) return best;
      return {
        book: b,
        rule: null,
        level: 'background',
        position: 'after',
        depth: 0,
        order: 70,
        source: 'legacy'
      };
    }

    if (best) return best;
    // 这本书的所有标签都被明确关掉：不再走全局兜底。
    if (tagRules.length && explicitOff === tagRules.length) return null;
    // 旧书兼容：没有新规则时，仍按原来的全局读取。
    return {
      book: b,
      rule: null,
      level: 'background',
      position: 'after',
      depth: 0,
      order: 70,
      source: 'legacy'
    };
  }

  function readableBooksForChar(charId, mode) {
    return books.filter(function (b) {
      if (!modeAllowsBook(b, mode || 'single')) return false;
      return !!bookGrantForChar(b, charId);
    });
  }

  function readersForBook(b) {
    return chars().filter(function (c) { return !!bookGrantForChar(b, c.id); }).map(function (c) { return c.id; });
  }

  function readingTagCount(charId) {
    return readRulesForChar(charId).filter(function (r) {
      return r && r.type === 'tag' && r.enabled !== false;
    }).length;
  }

  function readingBookCount(charId) {
    return books.filter(function (b) {
      if (modeAllowsBook(b, 'single') === false) return false;
      return !!bookGrantForChar(b, charId);
    }).length;
  }

  function fmtWorldTokens(n) {
    n = Number(n) || 0;
    if (n >= 1000000) {
      var m = (n / 1000000).toFixed(1);
      if (m.slice(-2) === '.0') m = m.slice(0, -2);
      return m + 'M';
    }
    if (n >= 10000) {
      var w = (n / 10000).toFixed(1);
      if (w.slice(-2) === '.0') w = w.slice(0, -2);
      return w + '万';
    }
    return String(Math.round(n));
  }

  // 书单总量：按实际注入的「[书名 · 条目名]: 正文」行长度粗估。
  // 这是加进来的书的静态总量，不是某一轮按关键词触发后的实际注入量。
  function tokenTotalForBooks(list) {
    var chars = 0;
    var entries = 0;
    (list || []).forEach(function (b) {
      (b.entries || []).forEach(function (e) {
        if (!e || e.enabled === false) return;
        var line = '[' + (b.title || '') + ' · ' + (e.title || '') + ']: ' + (e.content || '');
        chars += line.length + 1;
        entries += 1;
      });
    });
    return {
      chars: chars,
      entries: entries,
      tokens: Math.round(chars / 1.5)
    };
  }

  function readerCountForTag(tag) {
    return chars().filter(function (c) {
      return books.some(function (b) {
        return hasBookTag(b, tag) && !!bookGrantForChar(b, c.id);
      });
    }).length;
  }

  function filteredBooks() {
    var base;
    if (state.filter === 'global') {
      base = books.filter(isGlobal);
    } else if (state.filter === 'character') {
      if (state.person) base = books.filter(function (b) { return !!bookGrantForChar(b, state.person); });
      else base = books.filter(function (b) { return !isGlobal(b) && recipientIds(b).length; });
    } else {
      base = books.slice();
    }
    if (state.category) {
      base = base.filter(function (b) { return hasBookTag(b, state.category); });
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
      bookTags(b).forEach(function (tag) {
        map[tag] = (map[tag] || 0) + 1;
      });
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
    var list = books.filter(function (b) { return hasBookTag(b, cat); });
    return list.slice(0, 3).map(function (b) { return b.title || '未命名'; }).join('、');
  }

  function categoryPickCandidates(cat) {
    return sortBooks(books.filter(function (b) {
      if (hasBookTag(b, cat)) return false;
      // 一本书只归一个标签：已经被别的标签选走的书，不再出现在选书列表里。
      return !bookTags(b).some(function (t) { return t !== cat && t !== '未分类'; });
    }));
  }

  function renderCategoryPicker(cat) {
    var candidates = categoryPickCandidates(cat);
    var allInCat = books.length > 0 && books.every(function (b) { return hasBookTag(b, cat); });
    var html = '<div class="wb-cat-pick-head">'
      + '<button type="button" class="wb-cat-pick-back" onclick="finishWorldCategoryPick()">‹ 返回</button>'
      + '<div><b>把书归到「' + esc(cat) + '」</b><span>只显示还没有归标签的书；一本书只归一个标签，要换标签先在书详情里移出原标签。</span></div>'
      + '</div>';
    if (!candidates.length) {
      if (!books.length) {
        return html + emptyTab('还没有书', '先建一本，再回来归到这个分类。', 'openCreateBookModal()', '新建一本');
      }
      if (allInCat) {
        return html + emptyTab('都归好了', '现有书都已经在「' + cat + '」里了。', 'finishWorldCategoryPick()', '返回分类');
      }
      return html + emptyTab('没有可归的书了', '现有书都已经被其他标签归走了。要换标签，先在书详情里移出原标签。', 'finishWorldCategoryPick()', '返回分类');
    }
    html += '<div class="wb-cat-pick-list">' + candidates.map(function (b) {
      var color = b.color || PALETTE[0];
      var count = (b.entries || []).length;
      return '<div class="wb-cat-pick-row">'
        + '<span class="wb-cat-pick-cover" style="--wb-cover:' + esc(color) + '">' + esc(initialOf(b.title)) + '</span>'
        + '<span class="wb-cat-pick-copy"><b>' + esc(b.title || '未命名') + '</b><span>现在：' + esc(bookTags(b).join(' / ')) + ' · ' + count + ' 条</span></span>'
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

  function addBookTag(id, cat) {
    var b = findBook(id);
    if (!b) return false;
    var tags = bookTags(b);
    if (tags.indexOf(cat) !== -1) return false;
    // 一本书只归一个标签：已经有别的标签时不允许再追加。
    var other = tags.filter(function (t) { return t !== cat && t !== '未分类'; });
    if (other.length) return false;
    setBookTags(b, [cat]);
    b.updatedAt = Date.now();
    saveBooks();
    renderWorldBookshelf();
    return true;
  }

  function assignWorldBookToCategory(id, cat) {
    var b = findBook(id);
    if (!b) return;
    var tags = bookTags(b);
    if (tags.indexOf(cat) !== -1) {
      toast('这本已经在「' + cat + '」里了');
      return;
    }
    var other = tags.filter(function (t) { return t !== cat && t !== '未分类'; })[0] || '';
    if (other) {
      toast('这本已经归在「' + other + '」，一本书只能有一个标签');
      return;
    }
    if (!addBookTag(id, cat)) return;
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
    var isCat = state.category && hasBookTag(b, state.category);
    var isPerson = state.person && !isGlobal(b) && recipientIds(b).indexOf(state.person) !== -1;
    var html = '<div class="wb-action-meta">'
      + '<b>《' + esc(b.title || '未命名') + '》</b>'
      + '<span>' + esc(bookTags(b).join(' / ')) + ' · ' + (readersForBook(b).length ? readersForBook(b).length + ' 人在读' : '还没人读') + ' · ' + (b.entries || []).length + ' 条</span>'
      + '</div>';
    html += actionRow(b.pinned ? '取消置顶' : '置顶这本书', b.pinned ? '恢复普通排序位置，仍按当前排序方式排。' : '放到书箱最前，所有排序方式下都优先。', 'toggleWorldBookPin()');
    if (state.sort === 'manual') {
      html += actionRow('上移一位', '只在当前列表里调整顺序。', 'moveWorldBook(-1)', false, !canMoveBook(b.id, -1));
      html += actionRow('下移一位', '只在当前列表里调整顺序。', 'moveWorldBook(1)', false, !canMoveBook(b.id, 1));
    }
    if (isCat) {
      html += actionRow('移出标签「' + state.category + '」', '书还在总库里，只去掉这个标签，其他标签保留。', 'removeWorldBookFromCategory()');
    }
    if (isPerson) {
      html += actionRow('从「' + charName(state.person) + '」移出', recipientIds(b).length > 1 ? '这本书还会留给其他旧版收件人。' : '这是旧版收件人关系，移出后不再按旧名单进入 Ta 的书单。', 'removeWorldBookFromRecipient()');
    }
    html += actionRow('修改这本书', '改书名、标签和主题色。', 'editWorldBookFromActions()');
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
    var cat = state.category || primaryTag(b);
    var tags = bookTags(b).filter(function (t) { return t !== cat; });
    setBookTags(b, tags.length ? tags : ['未分类']);
    b.updatedAt = Date.now();
    saveBooks();
    closeWorldBookActions();
    renderWorldBookshelf();
    toast('已从「' + cat + '」移出，其他标签还在');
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
    var count = books.filter(function (b) { return hasBookTag(b, cat); }).length;
    var body = $('world-category-action-body');
    if (body) {
      body.innerHTML = '<div class="wb-action-meta"><b>「' + esc(cat) + '」</b>'
        + '<span>' + count + ' 本书 · 删除标签不会删书，也不会删其他标签</span></div>'
        + actionRow('查看这个标签的书', '只会切换筛选，不改任何数据。', 'viewWorldCategoryFromActions()')
        + actionRow('删除这个标签', count ? count + ' 本书会只去掉这个标签；如果某本书只剩它，会回到「未分类」。' : '这个标签下还没有书，可以直接删掉。', 'deleteWorldCategory()', true);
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
    var count = books.filter(function (b) { return hasBookTag(b, cat); }).length;
    var msg = '删除标签「' + cat + '」？';
    if (count) msg += '有 ' + count + ' 本书还挂着它，只会把这个标签移掉，书和其他标签都还在。';
    if (!window.confirm(msg)) return;
    books.forEach(function (b) {
      if (!hasBookTag(b, cat)) return;
      var tags = bookTags(b).filter(function (t) { return t !== cat; });
      setBookTags(b, tags.length ? tags : ['未分类']);
      b.updatedAt = Date.now();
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
    toast('标签已删除' + (count ? '，' + count + ' 本书仍保留其他标签' : ''));
  }

  function characterPreview(id) {
    var list = id === '*'
      ? books.filter(isGlobal)
      : readableBooksForChar(id, 'single');
    return list.slice(0, 3).map(function (b) { return b.title || '未命名'; }).join('、');
  }

  function assignedCount(id) {
    return id === '*' ? globalCount() : readingBookCount(id);
  }

  function bookCard(book) {
    var c = book.color || PALETTE[0];
    var count = (book.entries || []).length;
    var tags = bookTags(book);
    var tagLabel = tags[0] + (tags.length > 1 ? ' +' + (tags.length - 1) : '');
    var readers = readersForBook(book).length;
    var readerLabel = readers ? readers + ' 人在读' : '还没人借';
    var pin = book.pinned ? '<span class="wb-book-pin">置顶</span>' : '';
    var pick = batchMode;
    var picked = pick && !!batchIds[book.id];
    var tap = (pick ? 'toggleWorldBookBatchSelection' : 'openBookDetail') + '(\'' + esc(book.id) + '\')';
    var corner = pick
      ? '<span class="wb-book-check' + (picked ? ' on' : '') + '" aria-hidden="true">' + (picked ? '✓' : '') + '</span>'
      : '<span class="wb-book-menu" role="button" tabindex="0" aria-label="书本操作" onclick="event.stopPropagation();openWorldBookActions(\'' + esc(book.id) + '\')" onkeydown="event.stopPropagation();if(event.key===\'Enter\'){event.preventDefault();openWorldBookActions(\'' + esc(book.id) + '\')}">⋯</span>';
    return '<div class="wb-book-card' + (pick ? ' wb-batch-mode' : '') + (picked ? ' selected' : '') + '" role="button" tabindex="0" onclick="' + tap + '" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();' + tap + '}" aria-label="' + (pick ? (picked ? '取消选择' : '选择') : '翻开') + '《' + esc(book.title || '未命名') + '》"' + (pick ? ' aria-pressed="' + (picked ? 'true' : 'false') + '"' : '') + '>'
      + '<span class="wb-book-cover" style="--wb-cover:' + c + '">'
      + '<span class="wb-book-spine"></span>'
      + '<span class="wb-book-cat">' + esc(tagLabel) + '</span>'
      + '<span class="wb-book-glyph">' + esc(initialOf(book.title)) + '</span>'
      + '<span class="wb-book-title">' + esc(book.title || '未命名') + '</span>'
      + corner
      + pin
      + '</span>'
      + '<span class="wb-book-card-meta"><b>' + count + ' 条</b><span>·</span><span>' + esc(readerLabel) + '</span></span></div>';
  }

  function bookMiniCard(book, category) {
    var c = book.color || PALETTE[0];
    var tags = bookTags(book);
    var tagLabel = category || (tags[0] + (tags.length > 1 ? ' +' + (tags.length - 1) : ''));
    return '<div class="wb-book-card wb-book-mini" role="button" tabindex="0" onclick="event.stopPropagation();openBookDetail(\'' + esc(book.id) + '\')" onkeydown="event.stopPropagation();if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();openBookDetail(\'' + esc(book.id) + '\')}" aria-label="翻开《' + esc(book.title || '未命名') + '》">'
      + '<span class="wb-book-cover" style="--wb-cover:' + c + '">'
      + '<span class="wb-book-spine"></span>'
      + '<span class="wb-book-cat">' + esc(tagLabel) + '</span>'
      + '<span class="wb-book-glyph">' + esc(initialOf(book.title)) + '</span>'
      + '<span class="wb-book-title">' + esc(book.title || '未命名') + '</span>'
      + '</span></div>';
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
    if (state.person) return { title: charName(state.person) + ' 能读的书', note: '书留在总库；这里只显示 Ta 的借书证覆盖到的书。再点一下上方「书」，就能看全部。' };
    if (state.filter === 'global') return { title: '全局书', note: '这些书对所有角色默认可读；标签和读法仍然各自决定。再点一下上方「书」，就能看全部。' };
    if (state.category) return { title: '标签：' + state.category, note: '只看挂着这个标签的书，可能是几本不同类型。再点一下上方「书」，就能看全部。' };
    return null;
  }

  function renderMainTabs() {
    var box = $('world-main-tabs');
    if (!box) return;
    var defs = [
      ['books', '书', books.length],
      ['categories', '标签', categoryList().length],
      ['characters', '角色', chars().length]
    ];
    var activeKey = (state.tab === 'reading' || state.tab === 'bookPick') ? 'characters' : state.tab;
    var activeIndex = defs.map(function (d) { return d[0]; }).indexOf(activeKey);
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

  function resetWorldBookBatch() {
    batchMode = false;
    batchIds = {};
  }

  function batchSelectedCount() {
    return Object.keys(batchIds).filter(function (id) { return !!findBook(id); }).length;
  }

  function toggleWorldBookBatchMode() {
    batchMode = !batchMode;
    batchIds = {};
    renderWorldBookshelf();
  }

  function toggleWorldBookBatchSelection(id) {
    if (!id) return;
    if (batchIds[id]) delete batchIds[id];
    else batchIds[id] = true;
    renderWorldBookshelf();
  }

  function selectAllVisibleWorldBooks() {
    var list = sortBooks(filteredBooks());
    var allOn = list.length && list.every(function (b) { return !!batchIds[b.id]; });
    if (allOn) {
      list.forEach(function (b) { delete batchIds[b.id]; });
    } else {
      list.forEach(function (b) { batchIds[b.id] = true; });
    }
    renderWorldBookshelf();
  }

  function deleteSelectedWorldBooks() {
    var ids = Object.keys(batchIds).filter(function (id) { return !!findBook(id); });
    if (!ids.length) { toast('先选几本要删的书'); return; }
    var picked = ids.map(findBook).filter(Boolean);
    var names = picked.slice(0, 3).map(function (b) { return '《' + (b.title || '未命名') + '》'; }).join('、')
      + (picked.length > 3 ? ' 等' : '');
    if (!window.confirm('删除选中的 ' + ids.length + ' 本（' + names + '）？书里的词条也会一起删掉，不能恢复。')) return;
    ids.forEach(markBookDeleted);
    books = books.filter(function (b) { return ids.indexOf(b.id) === -1; });
    if (currentBookId && ids.indexOf(currentBookId) !== -1) currentBookId = '';
    saveBooks();
    batchIds = {};
    batchMode = false;
    renderWorldBookshelf();
    toast('已删除 ' + ids.length + ' 本');
  }

  function batchBar() {
    var count = batchSelectedCount();
    var list = sortBooks(filteredBooks());
    var allOn = list.length && list.every(function (b) { return !!batchIds[b.id]; });
    return '<div class="wb-batch-bar">'
      + '<button type="button" class="wb-batch-all" onclick="selectAllVisibleWorldBooks()">' + (allOn ? '取消全选' : '全选当前') + '</button>'
      + '<span class="wb-batch-count">已选 <b>' + count + '</b> 本</span>'
      + '<button type="button" class="wb-batch-delete"' + (count ? '' : ' disabled') + ' onclick="deleteSelectedWorldBooks()">删除选中</button>'
      + '</div>';
  }

  function bookTabActions() {
    return '<div class="wb-tab-actions wb-book-actions">'
      + '<button type="button" class="wb-tab-action wb-sort-action" onclick="openWorldSortModal()">排序 · ' + esc(sortLabel()) + '</button>'
      + '<button type="button" class="wb-tab-action wb-batch-toggle' + (batchMode ? ' active' : '') + '" onclick="toggleWorldBookBatchMode()">' + (batchMode ? '取消选择' : '选择') + '</button>'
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
          if (categoryPickCandidates(state.category).length) {
            html += emptyTab('「' + state.category + '」还没有书', '从现有书里选，归到这个分类；不用再新建一本。', 'startWorldCategoryPick()', '从现有书里选');
          } else {
            html += emptyTab('「' + state.category + '」还没有书', '现有书都已经被其他标签归走了。要换标签，先在书详情里移出原标签。', null);
          }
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
      html += '<div class="wb-tab-lead">总库。每本书只存一份，标签给谁看、角色怎么读，都在「角色」里配。</div>';
      html += '<div class="wb-book-group"><div class="wb-book-grid' + (batchMode ? ' wb-batch-mode' : '') + '">' + list.map(bookCard).join('') + '</div></div>';
      if (batchMode) html += batchBar();
      return html;
    }
    html += '<div class="wb-book-group"><div class="wb-book-grid' + (batchMode ? ' wb-batch-mode' : '') + '">' + list.map(bookCard).join('') + '</div></div>';
    if (batchMode) html += batchBar();
    return html;
  }

  function coverInk(color) {
    var h = String(color || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}$/i.test(h)) return '#fff';
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.62) ? '#17171a' : '#fff';
  }

  function shortBookTitle(title) {
    var s = String(title || '未命名').trim();
    return s.length > 12 ? s.slice(0, 11) + '…' : s;
  }

  function bookMosaic(list, emptyText) {
    var arr = (list || []).slice(0, 4);
    if (!arr.length) {
      return '<span class="wb-cover-empty"><b>＋</b><small>' + esc(emptyText || '还没有书') + '</small></span>';
    }
    return '<span class="wb-cover-mosaic count-' + arr.length + '">' + arr.map(function (b) {
      var color = b.color || PALETTE[0];
      return '<span class="wb-cover-thumb" style="background:' + esc(color) + ';color:' + coverInk(color) + '">'
        + '<b>' + esc(initialOf(b.title)) + '</b>'
        + '<small>' + esc(shortBookTitle(b.title)) + '</small></span>';
    }).join('') + '</span>';
  }

  function readerCategoryForBook(b, charId) {
    var grant = bookGrantForChar(b, charId);
    if (grant && grant.tag) return grant.tag;
    if (grant && grant.source === 'book') return '单独加入';
    return primaryTag(b);
  }

  function readerCategoryLabels(list, charId) {
    var out = [];
    (list || []).forEach(function (b) {
      var t = readerCategoryForBook(b, charId);
      if (t && out.indexOf(t) === -1) out.push(t);
    });
    return out.slice(0, 2).join(' · ');
  }

  function xhsCoverRow(list, emptyText, categoryForBook) {
    var arr = (list || []).slice(0, 4);
    if (!arr.length) {
      return '<div class="wb-xhs-row"><div class="wb-xhs-thumb wb-xhs-empty">'
        + '<span>＋</span><small>' + esc(emptyText || '还没有书') + '</small>'
        + '</div></div>';
    }
    return '<div class="wb-xhs-row">' + arr.map(function (b) {
      var category = typeof categoryForBook === 'function' ? categoryForBook(b) : categoryForBook;
      return bookMiniCard(b, category);
    }).join('') + '</div>';
  }

  function renderCategoryTab() {
    var cats = categoryList();
    var html = '<div class="wb-tab-lead">标签只给你自己看，用来整理和授权；标签名不会进提示词。</div>'
      + '<div class="wb-tab-actions"><button type="button" class="wb-tab-action wb-tab-action-add" onclick="openCreateCategoryModal()">＋ 新建标签</button></div>';
    if (!cats.length) {
      html += emptyTab('还没有标签', '先建一个标签，之后新建或编辑书时选它就行。', null);
      return html;
    }
    var map = categoryCounts();
    html += '<div class="wb-xhs-sections">' + cats.map(function (cat) {
      var sample = books.filter(function (b) { return hasBookTag(b, cat); }).slice(0, 4);
      var count = map[cat] || 0;
      var readers = cat === '未分类' ? 0 : readerCountForTag(cat);
      var sub = cat === '未分类'
        ? '总库旧书 · 默认可读'
        : (readers ? readers + ' 位角色在读' : '还没有角色读');
      var more = cat === '未分类' ? '' : '<button type="button" class="wb-xhs-more" aria-label="标签操作" onclick="event.stopPropagation();openWorldCategoryActions(\'' + esc(cat) + '\')">⋯</button>';
      return '<div class="wb-xhs-section" role="button" tabindex="0" aria-label="标签 ' + esc(cat) + '，' + count + ' 本" onclick="openWorldCategory(\'' + esc(cat) + '\')" onkeydown="if(event.key===\'Enter\'){event.preventDefault();openWorldCategory(\'' + esc(cat) + '\')}">'
        + '<div class="wb-xhs-head"><div class="wb-xhs-headtext">'
        + '<b class="wb-xhs-name">' + esc(cat) + '</b>'
        + '<span class="wb-xhs-meta">' + count + ' 本 · ' + esc(sub) + '</span>'
        + '</div>' + more + '</div>'
        + xhsCoverRow(sample, '还没有书', cat)
        + '</div>';
    }).join('') + '</div>';
    return html;
  }

  function renderCharacterTab() {
    var list = chars();
    var html = '<div class="wb-tab-lead">每个角色一份书单。书还在总库，这里只决定「谁在读哪几本」。</div>';
    var globalBooks = books.filter(isGlobal);
    html += '<div class="wb-xhs-sections">';
    html += '<div class="wb-xhs-section" role="button" tabindex="0" aria-label="所有角色，' + globalCount() + ' 本" onclick="openWorldCharacter(\'*\')" onkeydown="if(event.key===\'Enter\'){event.preventDefault();openWorldCharacter(\'*\')}">'
      + '<div class="wb-xhs-head"><div class="wb-xhs-headtext">'
      + '<b class="wb-xhs-name">所有角色</b>'
      + '<span class="wb-xhs-meta">' + globalCount() + ' 本 · 总库全局</span>'
      + '</div></div>'
      + xhsCoverRow(globalBooks, '还没有全局书')
      + '</div>';
    list.forEach(function (c) {
      var id = c.id;
      var readerBooks = readableBooksForChar(id);
      var cats = readerCategoryLabels(readerBooks, id);
      var tokenStats = tokenTotalForBooks(readerBooks);
      html += '<div class="wb-xhs-section" role="button" tabindex="0" aria-label="' + esc(c.name || '未命名角色') + '，' + readerBooks.length + ' 本，约 ' + tokenStats.tokens + ' tokens" onclick="openWorldReading(\'' + esc(id) + '\')" onkeydown="if(event.key===\'Enter\'){event.preventDefault();openWorldReading(\'' + esc(id) + '\')}">'
        + '<div class="wb-xhs-head"><div class="wb-xhs-headtext">'
        + '<b class="wb-xhs-name">' + esc(c.name || '未命名角色') + '</b>'
        + '<span class="wb-xhs-meta">' + readerBooks.length + ' 本 · ≈<b class="wb-xhs-token">' + fmtWorldTokens(tokenStats.tokens) + ' tokens</b>' + (cats ? ' · ' + esc(cats) : '') + '</span>'
        + '</div></div>'
        + xhsCoverRow(readerBooks, '还没加书', function (b) { return readerCategoryForBook(b, id); })
        + '</div>';
    });
    html += '</div>';
    return html;
  }

  function readLevelLabel(level) {
    if (level === 'core') return '核心';
    if (level === 'scene') return '场景';
    if (level === 'flavor') return '氛围';
    if (level === 'off') return '关闭';
    return '背景';
  }

  function readPositionLabel(pos) {
    if (pos === 'before') return '角色定义前';
    if (pos === 'chat') return '对话内';
    if (pos === 'tail') return '尾段';
    return '角色定义后';
  }

  function readLevelOptions(selected, offLabel) {
    return ['core', 'background', 'scene', 'flavor', 'off'].map(function (level) {
      var label = level === 'off' ? (offLabel || '关闭') : readLevelLabel(level);
      return '<option value="' + level + '"' + (level === selected ? ' selected' : '') + '>' + label + '</option>';
    }).join('');
  }

  function readPositionOptions(selected) {
    return ['before', 'after', 'chat', 'tail'].map(function (pos) {
      return '<option value="' + pos + '"' + (pos === selected ? ' selected' : '') + '>' + readPositionLabel(pos) + '</option>';
    }).join('');
  }

  function tagKeywords(tag) {
    var keys = [];
    books.filter(function (b) { return hasBookTag(b, tag); }).forEach(function (b) {
      (b.entries || []).forEach(function (e) {
        (e.keywords || []).forEach(function (k) {
          var s = String(k || '').trim();
          if (s && keys.indexOf(s) === -1) keys.push(s);
        });
      });
    });
    return keys.slice(0, 4);
  }

  function bookGrantSource(grant) {
    if (!grant) return '';
    if (grant.source === 'book') return '单独借';
    if (grant.source === 'tag') return '来自「' + grant.tag + '」';
    return '旧收件人';
  }

  function exportSafeFileName(s) {
    return String(s || '角色').replace(/[\\/:*?"<>|\r\n]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 40) || '角色';
  }

  function exportDateStamp() {
    var d = new Date();
    var mm = String(d.getMonth() + 1);
    var dd = String(d.getDate());
    if (mm.length < 2) mm = '0' + mm;
    if (dd.length < 2) dd = '0' + dd;
    return String(d.getFullYear()) + mm + dd;
  }

  // 只导出这个角色书单里的书；保留书、词条、关键词和收件人，
  // 导出的 JSON 顶部用 books 数组，现有「导入世界书」也能重新读回来。
  function characterBookExportPayload(charId) {
    var c = chars().filter(function (x) { return x.id === charId; })[0];
    if (!c) return null;
    var list = sortBooks(readableBooksForChar(charId));
    return {
      format: 'momo-world-character-books',
      version: 1,
      app: 'momo-phone',
      exportedAt: new Date().toISOString(),
      character: {
        name: c.name || '未命名角色',
        tag: c.tag || ''
      },
      count: list.length,
      books: list.map(function (b) {
        return {
          id: b.id,
          title: b.title || '未命名书',
          desc: b.desc || '',
          color: b.color || '',
          scope: b.scope || 'all',
          enabled: b.enabled !== false,
          recipients: Array.isArray(b.recipients) && b.recipients.length ? b.recipients.slice() : [ALL],
          note: b.note || '',
          updatedAt: Number(b.updatedAt) || 0,
          entries: (b.entries || []).map(function (e) {
            return {
              id: e.id,
              title: e.title || '',
              content: e.content || '',
              keywords: Array.isArray(e.keywords) ? e.keywords.slice() : [],
              constant: e.constant === true,
              private: e.private === true,
              enabled: e.enabled !== false,
              createdAt: Number(e.createdAt) || 0
            };
          })
        };
      })
    };
  }

  function exportCharacterBooks(charId) {
    var payload = characterBookExportPayload(charId);
    if (!payload) { toast('这个角色不在了'); return false; }
    if (!payload.books.length) { toast('这个角色书单还是空的，没有可导出的书'); return false; }
    var text = JSON.stringify(payload, null, 2);
    var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = exportSafeFileName(payload.character.name) + '-世界书-' + exportDateStamp() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
    toast('已导出 ' + payload.books.length + ' 本世界书');
    return true;
  }

  function renderReadingCard(charId) {
    var c = chars().filter(function (x) { return x.id === charId; })[0];
    if (!c) return emptyTab('这个角色不在了', '回到角色列表，重新选一个。', "setWorldTab('characters')", '返回角色');
    var readerBooks = sortBooks(readableBooksForChar(charId));
    var tokenStats = tokenTotalForBooks(readerBooks);
    var name = c.name || '未命名角色';
    var html = '<div class="wb-reading-head">'
      + '<button type="button" class="wb-cat-pick-back" onclick="setWorldTab(\'characters\')">‹ 返回</button>'
      + '<div><b>' + esc(name) + ' 的书单</b><span>只列 Ta 现在能读的书；书本身还在总库，不会搬走。</span></div>'
      + '</div>';
    html += '<div class="wb-reading-id">'
      + '<span class="wb-char-av">' + esc(initialOf(name)) + '</span>'
      + '<div class="wb-reading-id-copy"><b>' + esc(name) + '</b><span>' + esc(c.tag || c.intro || '角色') + ' · ' + readerBooks.length + ' 本在读</span></div>'
      + '<div class="wb-reading-token"><b>≈' + fmtWorldTokens(tokenStats.tokens) + '</b><span>tokens 总量</span></div>'
      + '</div>';
    html += '<div class="wb-reading-note">看到的就是 Ta 会读的书。总量按内容字数粗估，实际每轮会随读法和关键词变化。右边选读法；选「移除」就把这本书从书单里拿走。</div>';
    html += '<div class="wb-read-actions">'
      + '<button type="button" class="wb-read-add" onclick="openWorldBookPick(\'' + esc(charId) + '\')">＋ 给' + esc(name) + '加书</button>'
      + '<button type="button" class="wb-read-export" onclick="exportCharacterBooks(\'' + esc(charId) + '\')"' + (readerBooks.length ? '' : ' disabled') + ' aria-label="导出' + esc(name) + '的全部世界书">导出全部</button>'
      + '</div>';
    if (!readerBooks.length) {
      html += '<div class="wb-read-empty"><b>书单还是空的</b><span>点上面的「加书」，从总库里挑一本给 Ta。</span></div>';
    } else {
      var groups = {};
      readerBooks.forEach(function (b) {
        var tag = readerCategoryForBook(b, charId);
        if (!groups[tag]) groups[tag] = [];
        groups[tag].push(b);
      });
      var tagOrder = categoryList();
      var keys = Object.keys(groups).sort(function (a, b) {
        var ia = tagOrder.indexOf(a), ib = tagOrder.indexOf(b);
        if (ia === -1) ia = 999;
        if (ib === -1) ib = 999;
        return ia - ib || String(a).localeCompare(String(b), 'zh');
      });
      keys.forEach(function (tag) {
        html += '<div class="wb-read-group-head"><span>' + esc(tag) + '</span><small>' + groups[tag].length + ' 本</small></div>';
        html += '<div class="wb-read-book-list">';
        groups[tag].forEach(function (b) {
          var grant = bookGrantForChar(b, charId);
          if (!grant) return;
          var otherTags = bookTags(b).filter(function (t) { return t !== tag; });
          var tags = otherTags.map(function (t) { return '「' + t + '」'; }).join(' ');
          var level = grant.level || 'background';
          html += '<div class="wb-read-book">'
            + '<span class="wb-read-book-cover" style="background:' + (b.color || PALETTE[0]) + '">' + esc(initialOf(b.title)) + '</span>'
            + '<div class="wb-read-book-copy"><b>' + esc(b.title) + '</b>'
            + '<span>' + esc(bookGrantSource(grant) + (tags ? ' · ' + tags : '')) + '</span></div>'
            + '<div class="wb-read-book-side">'
            + '<select class="wb-read-select" data-type="book" data-key="' + esc(b.id) + '" data-field="level" onchange="worldReadChange(this)" aria-label="《' + esc(b.title) + '》读法">' + readLevelOptions(level, '移除') + '</select>'
            + '</div></div>';
        });
        html += '</div>';
      });
    }
    html += '<div class="wb-reading-foot">这些书同时还在总库：改书里的词条，所有在读这本书的角色一起更新。</div>';
    html += renderTagFold(charId);
    return html;
  }

  function renderTagFold(charId) {
    var tags = categoryList();
    if (!tags.length) return '';
    var open = !!state.tagOpen;
    var html = '<div class="wb-tag-fold">'
      + '<button type="button" class="wb-tag-fold-head" onclick="toggleWorldTagFold()">'
      + '<span><b>按分类批量借</b><small>可选。整类开或关；上面单本设置优先。</small></span>'
      + '<span class="wb-tag-fold-action">' + (open ? '收起' : '展开') + '</span></button>';
    if (open) {
      html += '<div class="wb-tag-fold-body">';
      tags.forEach(function (tag) {
        var rule = findReadRule(charId, 'tag', tag);
        var on = !!(rule && rule.enabled !== false);
        var count = books.filter(function (b) { return hasBookTag(b, tag); }).length;
        var readers = readerCountForTag(tag);
        html += '<button type="button" class="wb-tag-line" onclick="worldTagToggle(\'' + esc(tag) + '\')">'
          + '<span class="wb-tag-line-copy"><b>' + esc(tag) + '</b><span>' + count + ' 本 · ' + readers + ' 人在读</span></span>'
          + '<span class="wb-tag-state' + (on ? ' on' : '') + '">' + (on ? '在读' : '已关') + '</span></button>';
      });
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function openWorldReading(id) {
    if (!id) return;
    state.tab = 'reading';
    state.readChar = id;
    state.tagOpen = false;
    state.filter = 'all';
    state.person = '';
    state.category = '';
    state.catPick = false;
    state.listOpen = false;
    renderWorldBookshelf();
  }

  function renderBookPicker(charId) {
    var c = chars().filter(function (x) { return x.id === charId; })[0];
    if (!c) return emptyTab('这个角色不在了', '回到角色列表，重新选一个。', "setWorldTab('characters')", '返回角色');
    var name = c.name || '未命名角色';
    var pool = sortBooks(books.filter(function (b) { return modeAllowsBook(b, 'single'); }));
    var html = '<div class="wb-reading-head">'
      + '<button type="button" class="wb-cat-pick-back" onclick="openWorldReading(\'' + esc(charId) + '\')">‹ 返回</button>'
      + '<div><b>给' + esc(name) + '加书</b><span>书还在总库；点「加入」只是让 Ta 能读这一本。</span></div>'
      + '</div>';
    if (!pool.length) {
      html += emptyTab('总库还没有书', '先去「书」页新建一本，再回来加给 Ta。', "setWorldTab('books')", '去总库');
      return html;
    }
    html += '<div class="wb-book-pick-list">';
    pool.forEach(function (b) {
      var grant = bookGrantForChar(b, charId);
      var tags = bookTags(b).map(function (t) { return '「' + t + '」'; }).join(' ');
      html += '<div class="wb-book-pick-row">'
        + '<span class="wb-read-book-cover" style="background:' + (b.color || PALETTE[0]) + '">' + esc(initialOf(b.title)) + '</span>'
        + '<div class="wb-book-pick-copy"><b>' + esc(b.title) + '</b><span>' + esc(tags || '未分类') + '</span></div>'
        + (grant
          ? '<span class="wb-book-pick-on">已在读</span>'
          : '<button type="button" class="wb-book-pick-add" onclick="worldBookAdd(\'' + esc(b.id) + '\')">＋ 加入</button>')
        + '</div>';
    });
    html += '</div>';
    html += '<div class="wb-reading-foot">加完点左上角返回；书单会立刻更新。</div>';
    return html;
  }

  function openWorldBookPick(id) {
    if (!id) return;
    state.tab = 'bookPick';
    state.readChar = id;
    state.tagOpen = false;
    state.filter = 'all';
    state.person = '';
    state.category = '';
    state.catPick = false;
    state.listOpen = false;
    renderWorldBookshelf();
  }

  function worldBookAdd(bookId) {
    if (!state.readChar || !bookId) return;
    var rule = setBookRead(state.readChar, bookId, true);
    if (!rule) return;
    var b = findBook(bookId);
    toast('《' + ((b && b.title) || '这本书') + '》已加入 ' + charName(state.readChar) + ' 的书单');
    renderWorldBookshelf();
  }

  function toggleWorldTagFold() {
    state.tagOpen = !state.tagOpen;
    renderWorldBookshelf();
  }

  function worldTagToggle(tag) {
    if (!state.readChar || !tag) return;
    var rule = findReadRule(state.readChar, 'tag', tag);
    var on = !!(rule && rule.enabled !== false);
    saveReadRule(state.readChar, 'tag', tag, { enabled: !on });
    renderWorldBookshelf();
  }

  function worldReadChange(el) {
    if (!el || !state.readChar) return;
    var type = el.getAttribute('data-type') || 'tag';
    var key = el.getAttribute('data-key') || '';
    var field = el.getAttribute('data-field') || '';
    var value = el.value || '';
    if (field === 'level') {
      if (value === 'off') {
        saveReadRule(state.readChar, type, key, { enabled: false });
        if (type === 'book') toast('已从书单移除');
      } else {
        saveReadRule(state.readChar, type, key, { enabled: true, level: value, position: defaultPositionForLevel(value) });
      }
    } else if (field === 'position') {
      saveReadRule(state.readChar, type, key, { position: value });
    }
    renderWorldBookshelf();
  }

  function worldReadToggle(el) {
    if (!el || !state.readChar) return;
    var type = el.getAttribute('data-type') || 'tag';
    var key = el.getAttribute('data-key') || '';
    var rule = findReadRule(state.readChar, type, key);
    saveReadRule(state.readChar, type, key, { enabled: !(rule && rule.enabled !== false) });
    renderWorldBookshelf();
  }

  function renderWorldBookshelf() {
    if (!books.length) loadBooks();
    loadCategories();
    if (state.category && categoryList().indexOf(state.category) === -1) {
      state.category = '';
      state.catPick = false;
    }
    if (state.person && !chars().some(function (c) { return c.id === state.person; })) state.person = '';
    if (state.readChar && !chars().some(function (c) { return c.id === state.readChar; })) {
      state.readChar = '';
      state.tab = 'characters';
    }
    var sub = $('world-top-sub');
    if (sub) sub.textContent = books.length + ' 本书 · ' + categoryList().length + ' 个标签 · ' + chars().length + ' 个角色';
    renderMainTabs();
    var box = $('world-tab-content');
    if (!box) return;
    if (state.tab === 'categories') box.innerHTML = renderCategoryTab();
    else if (state.tab === 'characters') box.innerHTML = renderCharacterTab();
    else if (state.tab === 'reading') box.innerHTML = renderReadingCard(state.readChar);
    else if (state.tab === 'bookPick') box.innerHTML = renderBookPicker(state.readChar);
    else box.innerHTML = renderBookTab();
  }

  function setWorldTab(tab) {
    state.tab = (tab === 'categories' || tab === 'characters') ? tab : 'books';
    state.filter = 'all';
    state.person = '';
    state.category = '';
    state.catPick = false;
    state.listOpen = false;
    state.readChar = '';
    state.tagOpen = false;
    resetWorldBookBatch();
    renderWorldBookshelf();
  }

  function openWorldCategory(cat) {
    state.tab = 'books';
    state.filter = 'all';
    state.person = '';
    state.category = cat || '';
    state.catPick = false;
    state.listOpen = false;
    state.readChar = '';
    resetWorldBookBatch();
    renderWorldBookshelf();
  }

  function openWorldCharacter(id) {
    state.tab = 'books';
    state.category = '';
    state.catPick = false;
    state.person = '';
    state.readChar = '';
    if (id === '*') state.filter = 'global';
    else {
      state.filter = 'character';
      state.person = id || '';
    }
    state.listOpen = false;
    resetWorldBookBatch();
    renderWorldBookshelf();
  }

  function clearWorldFilter() {
    state.tab = 'books';
    state.filter = 'all';
    state.person = '';
    state.category = '';
    state.catPick = false;
    state.listOpen = false;
    resetWorldBookBatch();
    renderWorldBookshelf();
  }

  // ---------- 筛选 ----------
  function setWorldFilter(filter) {
    state.filter = (filter === 'global' || filter === 'character') ? filter : 'all';
    if (state.filter === 'all' || state.filter === 'global') state.person = '';
    state.listOpen = false;
    resetWorldBookBatch();
    renderWorldBookshelf();
  }

  function setWorldCategory(category) {
    state.category = category || '';
    state.listOpen = false;
    resetWorldBookBatch();
    renderWorldBookshelf();
  }

  function setWorldCategoryChip(el) {
    setWorldCategory((el && el.getAttribute('data-cat')) || '');
  }

  function setWorldPerson(id) {
    state.filter = 'character';
    state.person = id || '';
    state.listOpen = false;
    resetWorldBookBatch();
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
    var parts = [b.title, b.desc, bookTags(b).join(' '), b.note];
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

    var tags = bookTags(b);
    if (tags.indexOf('人物') !== -1) {
      if (nameHit) { score += 8; reasons.push('人物书，写的就是这个角色'); }
      else { score -= 6; reasons.push('人物书，但没写到这个角色'); }
    } else if (tags.indexOf('规则') !== -1 || tags.indexOf('文风') !== -1) {
      score += 8;
    } else if (tags.indexOf('世界观') !== -1) {
      score += 3;
    } else if (tags.indexOf('剧情') !== -1) {
      score += 2;
    } else if (tags.indexOf('备查') !== -1) {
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
    var bits = [bookTags(b).join(' / '), readersForBook(b).length + ' 人在读', (b.entries || []).length + ' 条'];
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
    var tags = bookTags(b);
    var readers = readersForBook(b);
    var sub = $('book-detail-sub');
    if (sub) sub.textContent = '世界书 · 第 ' + index + ' 本 · ' + tags.join(' / ') + ' · ' + (readers.length ? readers.length + ' 人在读' : '还没人读');

    var env = $('book-envelope-back');
    if (env) {
      env.setAttribute('style', c);
      env.style.display = 'block';
    }
    var bname = $('book-back-name');
    if (bname) bname.innerHTML = 'WORLD BOOK<span>' + (b.entries || []).length + ' ENTRIES · LIBRARY COPY</span>';
    var stamp = $('book-back-stamp');
    if (stamp) stamp.textContent = initialOf(b.title);
    var from = $('book-back-from');
    if (from) from.textContent = 'FROM 总库 · ' + tags.join(' / ') + (b.desc ? ' · ' + b.desc : '');

    var lt = $('book-letter-title');
    if (lt) lt.textContent = b.title;
    var kick = $('book-letter-kicker');
    if (kick) kick.textContent = 'WORLD BOOK · ' + tags.join(' / ');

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
      var names = readers.map(function (id) { return charName(id); });
      var text = readers.length
        ? (names.length > 2 ? names.slice(0, 2).join(' / ') + ' 等 ' + names.length + ' 位角色正在读这本书。' : names.join(' / ') + ' 正在读这本书。')
        : '现在还没有角色借这本书，书安安静静躺在总库里。';
      foot.innerHTML = '<span>' + esc(text) + '</span><span class="sign">user</span>';
    }
  }

  function renderRecipientsInDetail(b) {
    var box = $('book-recipients');
    if (!box) return;
    var tags = bookTags(b);
    var readers = readersForBook(b);
    var html = '<span class="label">标签</span>';
    tags.forEach(function (tag) {
      html += '<span class="wb-recipient"><span class="av">' + esc(initialOf(tag)) + '</span><span class="name">' + esc(tag) + '</span></span>';
    });
    html += '<button class="wb-recipient-add" onclick="openEditBookModal(\'' + esc(b.id) + '\')" aria-label="修改标签">＋</button>';
    html += '<span class="label" style="margin-left:10px;">谁在读</span>';
    if (!readers.length) {
      html += '<span class="wb-recipient"><span class="av">—</span>还没人借</span>';
    } else {
      readers.forEach(function (id) {
        html += '<span class="wb-recipient"><span class="av">' + esc(initialOf(charName(id))) + '</span><span class="name">' + esc(charName(id)) + '</span></span>';
      });
    }
    html += '<span class="wb-recipient-count">' + (readers.length ? readers.length + ' 位角色正在读；书只有一份，谁都能同时借' : '书在总库；给标签或角色开借书证后才会被读到') + '</span>';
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
      + '<div class="wb-setting-row"><span class="k">标签</span><span class="v"><b>' + esc(bookTags(b).join(' / ')) + '</b></span></div>'
      + '<div class="wb-setting-row"><span class="k">谁在读</span><span class="v">' + (readersForBook(b).length ? esc(readersForBook(b).map(function (id) { return charName(id); }).join(' / ')) : '还没有角色借这本') + '</span></div>'
      + '<div class="wb-setting-row"><span class="k">主题色</span><span class="v"><span class="wb-swatch-row">' + swatches + '</span></span></div>'
      + '<div class="wb-setting-row"><span class="k">默认启用</span><span class="v"><b>' + (b.enabled !== false ? '已启用' : '已停用') + '</b></span></div>'
      + '<div class="wb-setting-row"><span class="k">怎么被读到</span><span class="v">角色借到标签后，按各自的读法（核心 / 背景 / 场景 / 氛围）取用；书本身只有一份。</span></div>'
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
    recipientDraft = [];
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
    var bc = $('input-book-category'); if (bc) bc.value = bookTags(b).join(' / ');
    var bn = $('input-book-note'); if (bn) bn.value = b.note || '';
    recipientDraft = isGlobal(b) ? [ALL] : recipientIds(b).slice();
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
    var tagsRaw = ($('input-book-category') && $('input-book-category').value || '').trim();
    var tags = cleanTags(tagsRaw);
    var editingBook = editingBookId ? findBook(editingBookId) : null;
    if (tags.length > 1) {
      var oldTags = editingBook ? bookTags(editingBook).filter(function (t) { return t !== '未分类'; }) : [];
      // 旧书已经挂了多个标签时，只要标签栏没动就原样保留，避免改简介时误删旧标签。
      if (!(oldTags.length > 1 && tagsRaw === oldTags.join(' / '))) {
        tags = [tags[0]];
        toast('一本书只归一个标签，已用「' + tags[0] + '」');
      }
    }
    if (!tags.length) tags = ['未分类'];
    var category = tags[0];
    var note = ($('input-book-note') && $('input-book-note').value || '').trim();
    var initial = ($('input-book-initial-entry') && $('input-book-initial-entry').value || '').trim();
    var recipients = recipientDraft.slice();
    var now = Date.now();

    if (editingBookId) {
      var b = findBook(editingBookId);
      if (!b) return;
      b.title = title;
      b.desc = desc;
      setBookTags(b, tags);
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

    var book = normalizeBook({
      id: 'book_' + now + Math.random().toString(36).slice(2, 5),
      title: title,
      desc: desc,
      category: category,
      tags: tags,
      note: note,
      color: colorDraft,
      recipients: recipients,
      scope: recipients.length ? 'all' : 'none',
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

  function grantForIds(b, ids) {
    if (!ids || !ids.length) return null;
    var best = null;
    ids.forEach(function (id) {
      var grant = bookGrantForChar(b, id);
      if (!grant) return;
      if (!best || Number(grant.order || 0) > Number(best.order || 0)) best = grant;
    });
    return best;
  }

  function entryVisibleForGrant(e, grant, text, mode) {
    if (!grant) return false;
    if (e.enabled === false) return false;
    if (e.private && mode === 'group') return false;
    var level = grant.level || 'background';
    if (level === 'off') return false;
    // 场景档：只有常驻或关键词命中才插；背景 / 核心 / 氛围按整本书读。
    if (level === 'scene' && !e.constant && !keywordHit(e.keywords, text)) return false;
    return true;
  }

  // 注入优先级：置顶 > 核心 > 背景 > 氛围 > 场景。
  // 场景仍按关键词/常驻决定是否插；这里只决定谁先占 6 万字预算。
  function injectionRank(b, grant) {
    // 内置语言规范是防 AI 腔的底层规则，按核心保留，不跟普通背景一起排队。
    if (b && b.id === 'book_language_norm') return 1;
    if (b && b.pinned) return 0;
    var level = (grant && grant.level) || 'background';
    if (level === 'core') return 1;
    if (level === 'background') return 2;
    if (level === 'flavor') return 3;
    if (level === 'scene') return 4;
    return 5;
  }

  function buildSections(opts) {
    opts = opts || {};
    var mode = opts.mode || 'single';
    var ids = opts.charIds || [];
    var text = opts.text || '';
    var sections = { before: [], after: [], chat: [], tail: [] };
    var seen = 0;
    var over = false;

    // 先把可读的书连同借书证取出来，按“置顶/核心/背景/氛围/场景”排。
    // 同档里先看自定义 order，再看最近更新；新书不再天然排最后被切掉。
    var list = [];
    for (var bi = 0; bi < books.length; bi++) {
      var book = books[bi];
      if (!modeAllowsBook(book, mode)) continue;
      if (typeof opts.bookFilter === 'function' && !opts.bookFilter(book)) continue;
      var bookGrant = grantForIds(book, ids);
      if (!bookGrant) continue;
      list.push({
        book: book,
        grant: bookGrant,
        rank: injectionRank(book, bookGrant),
        order: Number(bookGrant.order) || 0,
        updatedAt: Number(book.updatedAt) || 0
      });
    }
    list.sort(function (a, b) {
      if (a.rank !== b.rank) return a.rank - b.rank;
      if (a.order !== b.order) return b.order - a.order;
      if (a.updatedAt !== b.updatedAt) return b.updatedAt - a.updatedAt;
      var ga = isGlobal(a.book) ? 1 : 0;
      var gb = isGlobal(b.book) ? 1 : 0;
      if (ga !== gb) return ga - gb;
      return String(a.book.title || '').localeCompare(String(b.book.title || ''), 'zh');
    });

    for (var i = 0; i < list.length; i++) {
      var b = list[i].book;
      var grant = list[i].grant;
      var pos = grant.position || 'after';
      if (!sections[pos]) pos = 'after';
      var entries = b.entries || [];
      entries = entries.slice().sort(function (a, c) { return (c.constant ? 1 : 0) - (a.constant ? 1 : 0); });
      for (var j = 0; j < entries.length; j++) {
        var e = entries[j];
        if (!entryVisibleForGrant(e, grant, text, mode)) continue;
        if (typeof opts.entryFilter === 'function' && !opts.entryFilter(b, e)) continue;
        var line = '[' + b.title + ' · ' + e.title + ']: ' + (e.content || '');
        if (seen + line.length > MAX_WORLD_CHARS) {
          over = true;
          break;
        }
        sections[pos].push(line);
        seen += line.length + 1;
      }
      if (over) break;
    }
    sections.over = over;
    return sections;
  }

  function sectionsText(sections, labels) {
    var order = ['before', 'after', 'chat', 'tail'];
    var out = [];
    order.forEach(function (pos) {
      if (!sections[pos] || !sections[pos].length) return;
      var label = (labels && labels[pos]) || ('【世界书 · ' + readPositionLabel(pos) + '】');
      out.push(label + '\n' + sections[pos].join('\n'));
    });
    if (sections.over) out.push('（世界书超过 ' + (MAX_WORLD_CHARS / 10000) + ' 万字，后面的条目已省略；可在世界书里关掉不需要的条目）');
    return out.join('\n\n');
  }

  function buildText(opts) {
    var sections = buildSections(opts);
    var text = sectionsText(sections);
    return text ? text : '';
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
  var pendingImportTarget = null;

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

  function readDocxWorldBook(file) {
    return ensureDocxZip().then(function (JSZip) {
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
      return { books: parseDocxWorldBook(xml, file.name), preset: false };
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
  // 条目按标题分组：新标题追加；同名同文跳过；同名改文记成 updates，由导入模式决定覆盖还是另存一条。
  function planWorldBookImport(imported) {
    var working = books.map(function (book) {
      return { book: book, entries: (book.entries || []).slice() };
    });
    var operations = [];
    var skippedEntries = 0;
    var overwritableEntries = 0;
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
      var byTitle = {};
      (match.entries || []).forEach(function (entry) {
        var key = normImportKey(entry && entry.title);
        if (key && !byTitle[key]) byTitle[key] = entry;
      });
      var fresh = [];
      var updates = [];
      entries.forEach(function (entry) {
        var key = normImportKey(entry && entry.title);
        var old = key ? byTitle[key] : null;
        if (!old) {
          fresh.push(entry);
          return;
        }
        if (normImportKey(old.content) === normImportKey(entry.content)) {
          skippedEntries += 1;
          return;
        }
        updates.push({ entry: entry, target: old });
      });
      overwritableEntries += updates.length;
      if (!fresh.length && !updates.length) return;
      match.entries = match.entries.concat(fresh);
      operations.push({ type: 'merge', book: match.book, entries: fresh, updates: updates });
    });
    return { operations: operations, skippedEntries: skippedEntries, overwritableEntries: overwritableEntries };
  }

  function sharedImportRecipientIds(imported) {
    var first = imported && imported[0];
    if (!first || isGlobal(first)) return [];
    var ids = recipientIds(first);
    if (!ids.length) return [];
    var valid = {};
    chars().forEach(function (c) { valid[c.id] = true; });
    if (!ids.every(function (id) { return !!valid[id]; })) return [];
    var key = ids.slice().sort().join('|');
    var same = imported.every(function (b) {
      return !isGlobal(b) && recipientIds(b).slice().sort().join('|') === key;
    });
    return same ? ids : [];
  }

  function renderWorldImportTarget() {
    var p = pendingImportTarget;
    var modal = $('modal-world-import-target');
    if (!p || !modal) return;
    var ops = p.plan.operations || [];
    var summary = $('world-import-target-summary');
    var modes = $('world-import-target-modes');
    var charsWrap = $('world-import-target-chars-wrap');
    var charBox = $('world-import-target-chars');
    if (!summary || !modes || !charsWrap || !charBox) return;

    var names = ops.slice(0, 4).map(function (op) { return '《' + (op.book.title || '未命名') + '》'; }).join('、');
    if (ops.length > 4) names += ' 等';
    var newCount = ops.reduce(function (sum, op) {
      return sum + (op.type === 'add' ? ((op.book.entries || []).length) : ((op.entries || []).length));
    }, 0);
    var overwriteCount = Number(p.plan.overwritableEntries) || 0;
    var merges = ops.filter(function (op) { return op.type === 'merge'; }).length;
    var lines = [];
    lines.push('识别到 <b>' + ops.length + ' 本</b>：' + esc(names) + '。新增 <b>' + newCount + ' 条</b>词条。');
    if (overwriteCount) {
      lines.push(p.overwrite
        ? '另有 <b>' + overwriteCount + '</b> 条同名但正文不同，导入时会覆盖旧正文；关键词、常驻、私密和启用状态保留旧条目。'
        : '另有 <b>' + overwriteCount + '</b> 条同名但正文不同；当前会作为新条目追加。打开“同名条目覆盖正文”可替换旧正文。');
    }
    if (merges) lines.push('其中 ' + merges + ' 本同名书只补词条，不改原来的收件人。');
    if (p.plan.skippedEntries) lines.push('完全重复的 ' + p.plan.skippedEntries + ' 条词条会自动跳过。');
    lines.push('收件人会一次应用到这批新书，导入后还能单本改。');
    summary.innerHTML = lines.join('<br>');

    var overwriteBtn = $('world-import-overwrite-btn');
    if (overwriteBtn) overwriteBtn.classList.toggle('active', !!p.overwrite);
    var overwriteHint = $('world-import-overwrite-hint');
    if (overwriteHint) {
      overwriteHint.textContent = p.overwrite
        ? '已开启：同名且正文不同的条目会更新旧条目正文，其他属性不动。'
        : '默认关闭。同名但正文改过的条目会作为新条目追加，旧条目不动。';
    }

    var modeList = [['all', '所有角色'], ['pick', '指定角色'], ['none', '不指派']];
    modes.innerHTML = modeList.map(function (item) {
      var on = p.mode === item[0];
      return '<button type="button" class="wb-pick-chip ' + (item[0] === 'all' ? 'all ' : '') + (on ? 'active' : '') + '" onclick="setWorldImportTargetMode(\'' + item[0] + '\')">' + item[1] + '</button>';
    }).join('');

    charsWrap.style.display = p.mode === 'pick' ? 'block' : 'none';
    charBox.innerHTML = chars().map(function (c) {
      var on = p.ids.indexOf(c.id) !== -1;
      return '<button type="button" class="wb-pick-chip' + (on ? ' active' : '') + '" onclick="toggleWorldImportChar(\'' + esc(c.id) + '\')">' + esc(c.name || '未命名角色') + '</button>';
    }).join('');
  }

  function openWorldBookImportTarget(imported, plan, file, input) {
    var modal = $('modal-world-import-target');
    if (!modal) {
      toast('导入选择弹层没找到，刷新一下页面');
      return;
    }
    var shared = sharedImportRecipientIds(imported);
    pendingImportTarget = {
      imported: imported,
      plan: plan,
      file: file,
      input: input,
      mode: shared.length ? 'pick' : 'all',
      ids: shared.slice(),
      overwrite: false
    };
    renderWorldImportTarget();
    modal.style.display = 'flex';
  }

  function closeWorldBookImportTarget() {
    var modal = $('modal-world-import-target');
    if (pendingImportTarget && pendingImportTarget.input) pendingImportTarget.input.value = '';
    pendingImportTarget = null;
    if (modal) modal.style.display = 'none';
  }

  function setWorldImportTargetMode(mode) {
    var p = pendingImportTarget;
    if (!p || ['all', 'pick', 'none'].indexOf(mode) === -1) return;
    p.mode = mode;
    renderWorldImportTarget();
  }

  function toggleWorldImportChar(id) {
    var p = pendingImportTarget;
    if (!p || p.mode !== 'pick' || !id) return;
    var at = p.ids.indexOf(id);
    if (at === -1) p.ids.push(id);
    else p.ids.splice(at, 1);
    renderWorldImportTarget();
  }

  function toggleWorldImportOverwrite() {
    var p = pendingImportTarget;
    if (!p) return;
    p.overwrite = !p.overwrite;
    renderWorldImportTarget();
  }

  function applyWorldBookImport(plan, target, overwrite) {
    var operations = plan.operations || [];
    var addedBooks = 0;
    var mergedBooks = 0;
    var updatedEntries = 0;
    operations.forEach(function (op) {
      if (op.type === 'add') {
        if (target) {
          op.book.scope = target.scope;
          op.book.recipients = target.recipients.slice();
        }
        books.push(op.book);
        addedBooks += 1;
      } else {
        var append = (op.entries || []).slice();
        if (!overwrite) {
          (op.updates || []).forEach(function (update) { append.push(update.entry); });
        } else {
          (op.updates || []).forEach(function (update) {
            if (!update || !update.entry || !update.target) return;
            update.target.content = String(update.entry.content || '');
            updatedEntries += 1;
          });
        }
        if (append.length) op.book.entries = (op.book.entries || []).concat(append);
        op.book.updatedAt = Date.now();
        mergedBooks += 1;
      }
    });
    saveBooks();
    renderWorldBookshelf();
    return { addedBooks: addedBooks, mergedBooks: mergedBooks, updatedEntries: updatedEntries };
  }

  function confirmWorldBookImportTarget() {
    var p = pendingImportTarget;
    if (!p) return;
    var target;
    if (p.mode === 'none') {
      target = { scope: 'none', recipients: [], label: '不指派角色' };
    } else if (p.mode === 'all') {
      target = { scope: 'all', recipients: [ALL], label: '所有角色' };
    } else {
      if (!p.ids.length) {
        toast('先选至少一个角色，或改成「所有角色」');
        return;
      }
      target = {
        scope: p.ids.length > 1 ? 'group' : 'single',
        recipients: p.ids.slice(),
        label: p.ids.map(charName).join('、')
      };
    }
    var operations = p.plan.operations || [];
    var freshTotal = operations.reduce(function (sum, op) {
      return sum + (op.type === 'add' ? ((op.book.entries || []).length) : ((op.entries || []).length));
    }, 0);
    var overwriteCount = Number(p.plan.overwritableEntries) || 0;
    var appendedTotal = freshTotal + (p.overwrite ? 0 : overwriteCount);
    var skipped = p.plan.skippedEntries || 0;
    var stats = applyWorldBookImport(p.plan, target, p.overwrite);
    var firstBookId = operations.length === 1 ? operations[0].book.id : '';
    closeWorldBookImportTarget();
    if (firstBookId) openBookDetail(firstBookId);
    var msg = [];
    if (stats.addedBooks) msg.push('新增 ' + stats.addedBooks + ' 本');
    if (stats.mergedBooks) msg.push('补充 ' + stats.mergedBooks + ' 本');
    if (stats.updatedEntries) msg.push('覆盖 ' + stats.updatedEntries + ' 条同名正文');
    if (skipped) msg.push('跳过 ' + skipped + ' 条完全重复');
    if (appendedTotal) msg.push('共 ' + appendedTotal + ' 条新增词条');
    toast(msg.join('，') || '没有需要导入的内容');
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
      openWorldBookImportTarget(imported, plan, file, input);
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
    input.value = '';
    input.click();
  }

  function readWorldBookFile(file) {
    var isDocx = /\.docx$/i.test(file.name) || /wordprocessingml/i.test(String(file.type || ''));
    if (isDocx) return readDocxWorldBook(file);
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var text = String(reader.result || '');
          var raw = null;
          try { raw = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) {}
          var presetKind = chatPresetKind(raw);
          if (presetKind) {
            routeChatPresetImport(text, file.name, presetKind);
            resolve({ books: [], preset: true });
            return;
          }
          resolve({ books: parseWorldBookText(text, file.name), preset: false });
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = function () { reject(new Error('文件读取失败')); };
      reader.readAsText(file, 'utf-8');
    });
  }

  function handleWorldBookImportFile(input) {
    var files = Array.prototype.slice.call((input && input.files) || []);
    if (!files.length) return;
    var maxBytes = 8 * 1024 * 1024;
    for (var i = 0; i < files.length; i += 1) {
      var maxForFile = /\.docx$/i.test(files[i].name) ? 20 * 1024 * 1024 : maxBytes;
      if (files[i].size > maxForFile) {
        toast('《' + files[i].name + '》超过 ' + (maxForFile / 1024 / 1024) + 'MB，先精简一下再导');
        if (input) input.value = '';
        return;
      }
    }
    Promise.all(files.map(readWorldBookFile)).then(function (results) {
      var imported = [];
      var presets = 0;
      results.forEach(function (result) {
        if (result.preset) presets += 1;
        imported = imported.concat(result.books || []);
      });
      if (!imported.length) {
        if (!presets) toast('没有可导入的词条');
        if (input) input.value = '';
        return;
      }
      finishWorldBookImport(imported, files, input);
    }).catch(function (e) {
      toast('导入失败：' + ((e && e.message) || '文件格式不对'));
      if (input) input.value = '';
    });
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
    buildSections: buildSections,
    sectionsText: sectionsText,
    tags: bookTags,
    readRules: readRulesForChar,
    readRule: findReadRule,
    bookGrant: bookGrantForChar,
    readableBooks: readableBooksForChar,
    setReadRule: saveReadRule,
    setBookRead: setBookRead,
    clearReadRule: clearReadRule,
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
  window.closeWorldBookImportTarget = closeWorldBookImportTarget;
  window.setWorldImportTargetMode = setWorldImportTargetMode;
  window.toggleWorldImportChar = toggleWorldImportChar;
  window.toggleWorldImportOverwrite = toggleWorldImportOverwrite;
  window.confirmWorldBookImportTarget = confirmWorldBookImportTarget;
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
  window.openWorldReading = openWorldReading;
  window.openWorldBookPick = openWorldBookPick;
  window.exportCharacterBooks = exportCharacterBooks;
  window.worldBookAdd = worldBookAdd;
  window.worldReadChange = worldReadChange;
  window.worldReadToggle = worldReadToggle;
  window.toggleWorldTagFold = toggleWorldTagFold;
  window.worldTagToggle = worldTagToggle;
  window.startWorldCategoryPick = startWorldCategoryPick;
  window.finishWorldCategoryPick = finishWorldCategoryPick;
  window.assignWorldBookToCategory = assignWorldBookToCategory;
  window.openWorldBookActions = openWorldBookActions;
  window.toggleWorldBookBatchMode = toggleWorldBookBatchMode;
  window.toggleWorldBookBatchSelection = toggleWorldBookBatchSelection;
  window.selectAllVisibleWorldBooks = selectAllVisibleWorldBooks;
  window.deleteSelectedWorldBooks = deleteSelectedWorldBooks;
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
