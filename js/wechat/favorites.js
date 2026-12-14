(function () {
  'use strict';

  var STORAGE_KEY = 'momo_fav_quotes_v1';
  var CHAR_STORAGE_KEY = 'momo_char_fav_quotes_v1';
  var MAX_ITEMS = 500;
  var MAX_CHAR_ITEMS = 300;
  var state = { v: 1, items: [], charItems: [] };
  var filterKey = 'all';
  var mode = 'mine';

  function app() {
    return window.appData || {};
  }

  function toast(message) {
    try {
      if (typeof window.wxToast === 'function') { window.wxToast(message); return; }
      if (typeof window.showToast === 'function') { window.showToast(message); return; }
    } catch (e) {}
    try { console.log('[收藏句子]', message); } catch (e) {}
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readStore(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.items) ? parsed.items : []);
    } catch (e) {
      return [];
    }
  }

  function load() {
    var items = readStore(STORAGE_KEY);
    var charItems = readStore(CHAR_STORAGE_KEY);
    state.items = items.filter(function (item) {
      return item && item.text;
    }).map(function (item) {
      return {
        id: String(item.id || ('fav-' + item.at + '-' + Math.random().toString(36).slice(2, 7))),
        charId: String(item.charId || 'default'),
        charName: String(item.charName || '当前角色'),
        text: String(item.text || ''),
        at: Number(item.at || Date.now()),
        source: String(item.source || 'chat'),
        msgId: String(item.msgId || ''),
        groupName: String(item.groupName || ''),
        kind: String(item.kind || 'text')
      };
    });
    state.charItems = charItems.filter(function (item) {
      return item && item.text;
    }).map(function (item) {
      return {
        id: String(item.id || ('cfav-' + item.at + '-' + Math.random().toString(36).slice(2, 7))),
        charId: String(item.charId || 'default'),
        charName: String(item.charName || '当前角色'),
        text: String(item.text || ''),
        note: String(item.note || ''),
        at: Number(item.at || Date.now()),
        source: String(item.source || 'chat'),
        msgId: String(item.msgId || ''),
        groupName: String(item.groupName || '')
      };
    });
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, items: state.items }));
    } catch (e) {
      // 存储满时不丢当前会话里的收藏，下一次操作再尝试收缩
      try {
        state.items = state.items.slice(0, Math.max(20, Math.floor(state.items.length / 2)));
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, items: state.items }));
      } catch (e2) {}
    }
  }

  function saveChar() {
    try {
      localStorage.setItem(CHAR_STORAGE_KEY, JSON.stringify({ v: 1, items: state.charItems }));
    } catch (e) {
      try {
        state.charItems = state.charItems.slice(0, Math.max(20, Math.floor(state.charItems.length / 2)));
        localStorage.setItem(CHAR_STORAGE_KEY, JSON.stringify({ v: 1, items: state.charItems }));
      } catch (e2) {}
    }
  }

  function cleanQuote(raw) {
    var text = String(raw == null ? '' : raw);
    text = text
      .replace(/\[IMAGE:[^\]]*\]/g, '')
      .replace(/\[STICKER:[^\]]*\]/g, '')
      .replace(/\[FILECARD:[\s\S]*?\]/g, '')
      .replace(/\[SHARECARD:[\s\S]*?\]/g, '')
      .replace(/\[TEXTCARD:[\s\S]*?\]/g, '')
      .replace(/\[REACTION:[^\]]*\]/g, '')
      .replace(/\[REMARK:[^\]]*\]/g, '')
      .replace(/\[RECALL\]/g, '')
      .replace(/\[(?:换头像|AVATAR)[:：][^\]]*\]/g, '')
      .replace(/\[语音[:：]([^\]]*)\]/g, '$1')
      .replace(/\[语音\]/g, '')
      .replace(/\[图片\]/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return text;
  }

  function isMeMessage(item) {
    if (!item) return false;
    return item.role === 'user' || item.speakerId === 'me';
  }

  function contextFor(item, group) {
    if (isMeMessage(item)) {
      return {
        charId: 'me',
        charName: '我',
        groupName: group ? String(group.name || '') : ''
      };
    }
    var a = app();
    if (!group) {
      var id = String(a.activeChatCharId || a.currentCharId || '').trim();
      var name = String(item && item.name || a.currentCharName || a.botRemark || '').trim();
      if (!id && window.WB && typeof window.WB.activeCharId === 'function') {
        try { id = String(window.WB.activeCharId() || ''); } catch (e) {}
      }
      if (!name && id && window.WB && typeof window.WB.charName === 'function') {
        try { name = String(window.WB.charName(id) || ''); } catch (e) {}
      }
      return {
        charId: id || 'default',
        charName: name || '当前角色',
        groupName: ''
      };
    }
    var sid = String(item && (item.speakerId || item.charId) || '').trim();
    var nm = String(item && item.name || '').trim();
    if (!nm && sid && window.WB && typeof window.WB.charName === 'function') {
      try { nm = String(window.WB.charName(sid) || ''); } catch (e) {}
    }
    return {
      charId: sid || ('name:' + (nm || '群成员')),
      charName: nm || '群成员',
      groupName: String(group.name || '')
    };
  }

  function addQuote(payload) {
    var text = cleanQuote(payload && payload.text);
    if (!text) return false;
    var charId = String(payload.charId || 'default');
    var charName = String(payload.charName || '当前角色');
    var existing = state.items.filter(function (item) {
      return item.charId === charId && item.text === text;
    })[0];
    if (existing) {
      toast('这句已经在「' + charName + '」里了');
      return false;
    }
    state.items.unshift({
      id: 'fav-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      charId: charId,
      charName: charName,
      text: text,
      at: Date.now(),
      source: String(payload.source || 'chat'),
      msgId: String(payload.msgId || ''),
      groupName: String(payload.groupName || ''),
      kind: String(payload.kind || 'text')
    });
    if (state.items.length > MAX_ITEMS) state.items = state.items.slice(0, MAX_ITEMS);
    save();
    refreshEntryCount();
    render();
    toast('已收藏到「' + charName + '」');
    return true;
  }

  function addFromChat(item, group) {
    if (!item) return false;
    var ctx = contextFor(item, group);
    return addQuote({
      text: item.content,
      charId: ctx.charId,
      charName: ctx.charName,
      groupName: ctx.groupName,
      msgId: item.id || '',
      source: 'chat',
      kind: item.narration ? 'narration' : (item.voice ? 'voice' : 'text')
    });
  }

  // 角色收藏她的话：由角色回复末尾的隐藏标记触发，不额外调用模型。
  function addCharFavorite(payload) {
    var text = cleanQuote(payload && payload.text);
    if (!text) return false;
    var note = cleanQuote(payload && payload.note).replace(/\s+/g, ' ').trim();
    if (note.length > 180) note = note.slice(0, 180);
    var charId = String(payload.charId || 'default');
    var charName = String(payload.charName || '当前角色');
    var existing = state.charItems.filter(function (item) {
      return item.charId === charId && item.text === text;
    })[0];
    if (existing) {
      if (note && existing.note !== note) {
        existing.note = note;
        existing.at = Date.now();
        saveChar();
        render();
      }
      return false;
    }
    state.charItems.unshift({
      id: 'cfav-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      charId: charId,
      charName: charName,
      text: text,
      note: note,
      at: Date.now(),
      source: String(payload.source || 'chat'),
      msgId: String(payload.msgId || ''),
      groupName: String(payload.groupName || '')
    });
    if (state.charItems.length > MAX_CHAR_ITEMS) state.charItems = state.charItems.slice(0, MAX_CHAR_ITEMS);
    saveChar();
    refreshEntryCount();
    render();
    return true;
  }

  function remove(id) {
    var item = state.items.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    if (!window.confirm('删除这句收藏？')) return;
    state.items = state.items.filter(function (x) { return x.id !== id; });
    save();
    refreshEntryCount();
    render();
    toast('已删除');
  }

  function removeChar(id) {
    var item = state.charItems.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    if (!window.confirm('删除这条 TA 的收藏？')) return;
    state.charItems = state.charItems.filter(function (x) { return x.id !== id; });
    saveChar();
    refreshEntryCount();
    render();
    toast('已删除');
  }

  function copyText(text) {
    function fallback() {
      try {
        var t = document.createElement('textarea');
        t.value = text;
        t.style.position = 'fixed';
        t.style.opacity = '0';
        document.body.appendChild(t);
        t.focus();
        t.select();
        document.execCommand('copy');
        document.body.removeChild(t);
        toast('已复制');
      } catch (e) {
        toast('复制失败，可以手动长按选择');
      }
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(function () { toast('已复制'); }).catch(fallback);
      } else {
        fallback();
      }
    } catch (e) {
      fallback();
    }
  }

  function copy(id) {
    var item = state.items.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    copyText(item.text);
  }

  function copyChar(id) {
    var item = state.charItems.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    var text = '“' + item.text + '”';
    if (item.note) text += '\n——' + item.charName + '：' + item.note;
    copyText(text);
  }

  function groupItems(list) {
    var map = {};
    var order = [];
    list.slice().sort(function (a, b) { return b.at - a.at; }).forEach(function (item) {
      var key = item.charId || ('name:' + item.charName);
      if (!map[key]) {
        map[key] = { key: key, name: item.charName || '未命名角色', items: [] };
        order.push(key);
      }
      if (item.charName) map[key].name = item.charName;
      map[key].items.push(item);
    });
    return order.map(function (key) { return map[key]; });
  }

  function formatDate(ms) {
    try {
      var d = new Date(Number(ms) || Date.now());
      var pad = function (n) { return n < 10 ? '0' + n : String(n); };
      return (d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    } catch (e) { return ''; }
  }

  function kindLabel(item) {
    if (item.kind === 'narration') return '旁白';
    if (item.kind === 'voice') return '语音';
    return '句子';
  }

  function refreshEntryCount() {
    var el = document.getElementById('me-fav-count');
    if (!el) return;
    var count = state.items.length + state.charItems.length;
    el.textContent = String(count);
    el.style.display = count ? 'inline-flex' : 'none';
  }

  function setFilter(key) {
    filterKey = key || 'all';
    render();
  }

  function setMode(next) {
    mode = next === 'char' ? 'char' : 'mine';
    filterKey = 'all';
    render();
  }

  function modeList() {
    return mode === 'char' ? state.charItems : state.items;
  }

  function renderModeTabs() {
    var mine = document.getElementById('fav-mode-mine');
    var chars = document.getElementById('fav-mode-char');
    var mineCount = document.getElementById('fav-mode-mine-count');
    var charCount = document.getElementById('fav-mode-char-count');
    if (mine) mine.classList.toggle('active', mode === 'mine');
    if (chars) chars.classList.toggle('active', mode === 'char');
    if (mineCount) mineCount.textContent = String(state.items.length);
    if (charCount) charCount.textContent = String(state.charItems.length);
  }

  function renderFilters(groups, total) {
    var box = document.getElementById('fav-filters');
    if (!box) return;
    var chips = [{ key: 'all', name: '全部', count: total }].concat(groups.map(function (g) {
      return { key: g.key, name: g.name, count: g.items.length };
    }));
    box.innerHTML = chips.map(function (chip) {
      return '<button type="button" class="fav-filter-chip' + (filterKey === chip.key ? ' active' : '') +
        '" onclick="MomoFavorites.setFilter(\'' + esc(chip.key).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + '\')">' +
        esc(chip.name) + '<span>' + chip.count + '</span></button>';
    }).join('');
  }

  function renderGroups(groups, isChar) {
    var box = document.getElementById('fav-groups');
    if (!box) return;
    var list = filterKey === 'all' ? groups : groups.filter(function (g) { return g.key === filterKey; });
    if (!list.length) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = list.map(function (g) {
      var head = '<div class="fav-group-head">' +
        '<span class="fav-group-avatar' + (isChar ? ' char' : '') + '">' + esc(g.name.slice(0, 1) || '收') + '</span>' +
        '<span class="fav-group-name">' + esc(g.name) + '</span>' +
        '<span class="fav-group-count">' + g.items.length + ' 句</span>' +
        '</div>';
      var cards = g.items.map(function (item) {
        if (isChar) {
          var note = item.note
            ? '<div class="fav-char-note"><span>TA 的备注</span><em>' + esc(item.note) + '</em></div>'
            : '';
          return '<div class="fav-quote-card fav-char-card">' +
            '<div class="fav-quote-meta"><span>收藏于 ' + esc(formatDate(item.at)) + '</span></div>' +
            '<div class="fav-quote-text fav-char-quote">“' + esc(item.text) + '”</div>' +
            note +
            '<div class="fav-quote-actions">' +
            '<button type="button" onclick="MomoFavorites.copyChar(\'' + esc(item.id) + '\')">复制</button>' +
            '<button type="button" class="danger" onclick="MomoFavorites.removeChar(\'' + esc(item.id) + '\')">删除</button>' +
            '</div>' +
            '</div>';
        }
        var meta = kindLabel(item) + ' · ' + formatDate(item.at);
        if (item.groupName) meta += ' · ' + item.groupName;
        return '<div class="fav-quote-card">' +
          '<div class="fav-quote-meta"><span>' + esc(meta) + '</span></div>' +
          '<div class="fav-quote-text">' + esc(item.text) + '</div>' +
          '<div class="fav-quote-actions">' +
          '<button type="button" onclick="MomoFavorites.copy(\'' + esc(item.id) + '\')">复制</button>' +
          '<button type="button" class="danger" onclick="MomoFavorites.remove(\'' + esc(item.id) + '\')">删除</button>' +
          '</div>' +
          '</div>';
      }).join('');
      return '<div class="fav-group">' + head + '<div class="fav-group-list">' + cards + '</div></div>';
    }).join('');
  }

  function render() {
    var isChar = mode === 'char';
    var list = modeList();
    var groups = groupItems(list);
    renderModeTabs();
    renderFilters(groups, list.length);
    renderGroups(groups, isChar);
    var empty = document.getElementById('fav-empty');
    var emptyTitle = document.getElementById('fav-empty-title');
    var emptyDesc = document.getElementById('fav-empty-desc');
    var totalEl = document.getElementById('fav-total');
    var totalLabel = document.getElementById('fav-total-label');
    var sub = document.getElementById('fav-summary-sub');
    if (totalEl) totalEl.textContent = String(list.length);
    if (totalLabel) totalLabel.textContent = isChar ? '句 TA 收藏' : '句收藏';
    if (sub) {
      sub.textContent = isChar
        ? '角色在聊天里主动留起你的话，并写下为什么想留。'
        : '聊天里长按气泡 → 收藏句子，会自动按角色分在一起。';
    }
    var hasAny = list.length > 0;
    var hasVisible = filterKey === 'all' ? hasAny : groups.some(function (g) { return g.key === filterKey; });
    if (empty) empty.style.display = hasVisible ? 'none' : '';
    if (!hasVisible && emptyTitle && emptyDesc) {
      if (isChar) {
        emptyTitle.textContent = 'TA 还没收藏你的话';
        emptyDesc.textContent = '聊天里说到让他心里一动的话，他可能会留起来，并写一句理由。';
      } else if (hasAny) {
        emptyTitle.textContent = '这个角色还没有收藏';
        emptyDesc.textContent = '换一个角色，或者在聊天里长按气泡再收藏一句。';
      } else {
        emptyTitle.textContent = '还没有收藏句子';
        emptyDesc.textContent = '在微信聊天里长按任意一句，选「收藏句子」就会出现在这里。';
      }
    }
  }

  function openFavPage() {
    try {
      if (typeof window.openPage === 'function') window.openPage('page-fav-quotes');
    } catch (e) {}
    render();
    setTimeout(render, 80);
  }

  function init() {
    load();
    refreshEntryCount();
    if (document.getElementById('page-fav-quotes') && document.getElementById('page-fav-quotes').classList.contains('active')) {
      render();
    }
    window.addEventListener('storage', function (e) {
      if (e && (e.key === STORAGE_KEY || e.key === CHAR_STORAGE_KEY)) {
        load();
        refreshEntryCount();
        render();
      }
    });
  }

  window.MomoFavorites = {
    storageKey: STORAGE_KEY,
    charStorageKey: CHAR_STORAGE_KEY,
    addFromChat: addFromChat,
    add: addQuote,
    addCharFavorite: addCharFavorite,
    remove: remove,
    removeChar: removeChar,
    copy: copy,
    copyChar: copyChar,
    setFilter: setFilter,
    setMode: setMode,
    openPage: openFavPage,
    render: render,
    refresh: function () { load(); refreshEntryCount(); render(); },
    items: function () { return state.items.slice(); },
    charItems: function () { return state.charItems.slice(); },
    mode: function () { return mode; }
  };
  window.openFavQuotesPage = openFavPage;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
