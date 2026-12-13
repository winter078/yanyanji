(function () {
  'use strict';

  var STORAGE_KEY = 'momo_fav_quotes_v1';
  var MAX_ITEMS = 500;
  var state = { v: 1, items: [] };
  var filterKey = 'all';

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

  function load() {
    var items = [];
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        items = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.items) ? parsed.items : []);
      }
    } catch (e) {
      items = [];
    }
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

  function isMeMessage(item, group) {
    if (!item) return false;
    return item.role === 'user' || item.speakerId === 'me';
  }

  function contextFor(item, group) {
    if (isMeMessage(item, group)) {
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

  function copy(id) {
    var item = state.items.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    var text = item.text;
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

  function groupItems() {
    var map = {};
    var order = [];
    state.items.slice().sort(function (a, b) { return b.at - a.at; }).forEach(function (item) {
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
    var count = state.items.length;
    el.textContent = String(count);
    el.style.display = count ? 'inline-flex' : 'none';
  }

  function setFilter(key) {
    filterKey = key || 'all';
    render();
  }

  function renderFilters(groups) {
    var box = document.getElementById('fav-filters');
    if (!box) return;
    var total = state.items.length;
    var chips = [{ key: 'all', name: '全部', count: total }].concat(groups.map(function (g) {
      return { key: g.key, name: g.name, count: g.items.length };
    }));
    box.innerHTML = chips.map(function (chip) {
      return '<button type="button" class="fav-filter-chip' + (filterKey === chip.key ? ' active' : '') +
        '" onclick="MomoFavorites.setFilter(\'' + esc(chip.key).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + '\')">' +
        esc(chip.name) + '<span>' + chip.count + '</span></button>';
    }).join('');
  }

  function renderGroups(groups) {
    var box = document.getElementById('fav-groups');
    if (!box) return;
    var list = filterKey === 'all' ? groups : groups.filter(function (g) { return g.key === filterKey; });
    if (!list.length) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = list.map(function (g) {
      var head = '<div class="fav-group-head">' +
        '<span class="fav-group-avatar">' + esc(g.key === 'me' ? '✎' : (g.name || '收').slice(0, 1)) + '</span>' +
        '<span class="fav-group-name">' + esc(g.name) + '</span>' +
        '<span class="fav-group-count">' + g.items.length + ' 句</span>' +
        '</div>';
      var cards = g.items.map(function (item) {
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
    var groups = groupItems();
    renderFilters(groups);
    renderGroups(groups);
    var empty = document.getElementById('fav-empty');
    var emptyTitle = document.getElementById('fav-empty-title');
    var emptyDesc = document.getElementById('fav-empty-desc');
    var totalEl = document.getElementById('fav-total');
    if (totalEl) totalEl.textContent = String(state.items.length);
    var hasAny = state.items.length > 0;
    var hasVisible = filterKey === 'all' ? hasAny : groups.some(function (g) { return g.key === filterKey; });
    if (empty) empty.style.display = hasVisible ? 'none' : '';
    if (!hasVisible && emptyTitle && emptyDesc) {
      if (hasAny) {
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
      if (e && e.key === STORAGE_KEY) {
        load();
        refreshEntryCount();
        render();
      }
    });
  }

  window.MomoFavorites = {
    storageKey: STORAGE_KEY,
    addFromChat: addFromChat,
    add: addQuote,
    remove: remove,
    copy: copy,
    setFilter: setFilter,
    openPage: openFavPage,
    render: render,
    refresh: function () { load(); refreshEntryCount(); render(); },
    items: function () { return state.items.slice(); }
  };
  window.openFavQuotesPage = openFavPage;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
