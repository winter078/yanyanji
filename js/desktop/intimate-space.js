/* 亲密空间：一个角色一个空间。所有内容都在本页内展示，不跨 App 跳转。 */
(function () {
  'use strict';

  var KEY = 'momo_intimate_spaces_v1';
  var currentSpaceId = null;
  var photoList = [];
  var editorDraft = null;
  var preserveDetailScroll = 0;
  var letterEditingId = null;
  var currentLetterId = null;

  var TYPES = {
    couple: { key: 'couple', name: '情侣空间', label: '恋人', emoji: '♡', days: '在一起', theme: 'rose' },
    bestie: { key: 'bestie', name: '死党空间', label: '死党', emoji: '✌', days: '认识', theme: 'amber' },
    close: { key: 'close', name: '闺蜜空间', label: '闺蜜', emoji: '☕', days: '认识', theme: 'sage' },
    family: { key: 'family', name: '家人空间', label: '家人', emoji: '⌂', days: '陪伴', theme: 'slate' },
    custom: { key: 'custom', name: '自定义空间', label: '重要的人', emoji: '✦', days: '一起', theme: 'ink' }
  };
  var TYPE_ORDER = ['couple', 'bestie', 'close', 'family', 'custom'];

  var THEMES = {
    rose: { accent: '#b96b6b', soft: 'rgba(185,107,107,.12)' },
    amber: { accent: '#a97735', soft: 'rgba(169,119,53,.13)' },
    sage: { accent: '#5f8f7d', soft: 'rgba(95,143,125,.13)' },
    slate: { accent: '#657b93', soft: 'rgba(101,123,147,.13)' },
    ink: { accent: '#6e6a66', soft: 'rgba(110,106,102,.12)' }
  };
  var THEME_ORDER = ['rose', 'amber', 'sage', 'slate', 'ink'];

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function parseDateOnly(value) {
    if (!value) return null;
    var d = new Date(String(value) + 'T00:00:00');
    return isNaN(d.getTime()) ? null : d;
  }

  function parseAnyDate(value) {
    if (!value) return null;
    var d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(value) {
    var d = parseDateOnly(value) || parseAnyDate(value);
    if (!d) return '';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }

  function fmtShortDate(value) {
    var d = parseAnyDate(value);
    if (!d) return '';
    return String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }

  function dayNumber(value) {
    var d = parseDateOnly(value);
    if (!d) return 0;
    d.setHours(0, 0, 0, 0);
    var now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.floor((now.getTime() - d.getTime()) / 86400000);
  }

  function togetherInfo(space) {
    var diff = dayNumber(space.startDate);
    if (!space.startDate) diff = 0;
    if (diff < 0) return { count: Math.abs(diff), future: true, label: '天后开始' };
    return { count: diff + 1, future: false, label: '天' };
  }

  function nextAnniversary(space) {
    var start = parseDateOnly(space.startDate);
    if (!start) return null;
    var now = new Date();
    now.setHours(0, 0, 0, 0);
    if (start.getTime() > now.getTime()) return null;
    var years = now.getFullYear() - start.getFullYear();
    var next = new Date(start.getTime());
    next.setFullYear(start.getFullYear() + years);
    if (next.getTime() < now.getTime()) {
      next.setFullYear(next.getFullYear() + 1);
      years += 1;
    }
    if (years < 1) years = 1;
    var days = Math.ceil((next.getTime() - now.getTime()) / 86400000);
    return { years: years, date: next, days: days };
  }

  function readStore() {
    try {
      var raw = localStorage.getItem(KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== 'object') data = {};
      if (!Array.isArray(data.spaces)) data.spaces = [];
      return data;
    } catch (err) {
      return { spaces: [] };
    }
  }

  function writeStore(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (err) {
      try { alert('空间没能保存，可能是手机存储空间不够了'); } catch (e) {}
      return false;
    }
  }

  function getSpace(id) {
    var data = readStore();
    return data.spaces.filter(function (s) { return s.id === id; })[0] || null;
  }

  function getSpaceByChar(charId) {
    var data = readStore();
    return data.spaces.filter(function (s) { return s.charId === charId; })[0] || null;
  }

  function getChars() {
    try {
      if (typeof window.getCharacters === 'function') {
        var list = window.getCharacters();
        if (Array.isArray(list)) return list;
      }
    } catch (e) {}
    return [];
  }

  function getChar(charId) {
    var list = getChars();
    return list.filter(function (c) { return c && c.id === charId; })[0] || null;
  }

  function userInfo() {
    var app = window.appData || {};
    var hero = app.hero || {};
    return {
      name: app.userNickname || hero.userName || '我',
      avatar: app.heroAvatar || app.userAvatar || app.momentsAvatar || ''
    };
  }

  function initialOf(name) {
    var s = String(name || '?').trim();
    return s ? s.slice(0, 1) : '?';
  }

  function avatarImg(src, cls, name) {
    var safeSrc = esc(src || '');
    if (!safeSrc) return '';
    return '<img class="' + cls + '" src="' + safeSrc + '" alt="' + esc(name || '') + '" onerror="this.style.display=\'none\'">';
  }

  function avatarFallback(cls, name, extraStyle) {
    return '<span class="' + cls + ' is-avatar-fallback" style="' + (extraStyle || '') + '">' + esc(initialOf(name)) + '</span>';
  }

  function typeOf(space) {
    return TYPES[space && space.type] || TYPES.custom;
  }

  function themeOf(space) {
    return THEMES[space && space.theme] || THEMES[typeOf(space).theme] || THEMES.rose;
  }

  function themeStyle(space) {
    var t = themeOf(space);
    return '--is-accent:' + t.accent + ';--is-soft:' + t.soft + ';';
  }

  function typeName(space) {
    var t = typeOf(space);
    if (space.type === 'custom' && space.label) return space.label + '空间';
    return t.name;
  }

  function labelOf(space) {
    if (space && space.label) return space.label;
    return typeOf(space).label;
  }

  function daysPhrase(space) {
    return typeOf(space).days;
  }

  function spaceDisplayName(space, char) {
    if (space.name && String(space.name).trim()) return space.name;
    return '和' + ((char && char.name) || '你') + '的空间';
  }

  function normalizeNote(n) {
    if (!n || typeof n !== 'object') return null;
    return {
      id: n.id || uid('note'),
      text: String(n.text || '').slice(0, 500),
      createdAt: n.createdAt || new Date().toISOString()
    };
  }

  function normalizeLetter(l) {
    if (!l || typeof l !== 'object') return null;
    return {
      id: l.id || uid('letter'),
      title: String(l.title || '未命名信').slice(0, 40),
      body: String(l.body || '').slice(0, 4000),
      createdAt: l.createdAt || new Date().toISOString(),
      updatedAt: l.updatedAt || l.createdAt || new Date().toISOString()
    };
  }

  function normalizeSpace(space) {
    if (!space || typeof space !== 'object') return null;
    var t = TYPES[space.type] ? space.type : 'custom';
    var theme = THEMES[space.theme] ? space.theme : (TYPES[t].theme || 'rose');
    return {
      id: space.id || uid('space'),
      charId: String(space.charId || ''),
      type: t,
      label: String(space.label || TYPES[t].label || '').slice(0, 20),
      name: String(space.name || '').slice(0, 30),
      startDate: space.startDate || todayISO(),
      theme: theme,
      createdAt: space.createdAt || new Date().toISOString(),
      updatedAt: space.updatedAt || space.createdAt || new Date().toISOString(),
      notes: (Array.isArray(space.notes) ? space.notes : []).map(normalizeNote).filter(Boolean).slice(0, 120),
      letters: (Array.isArray(space.letters) ? space.letters : []).map(normalizeLetter).filter(Boolean).slice(0, 120)
    };
  }

  function saveSpace(space) {
    var data = readStore();
    var normalized = normalizeSpace(space);
    var idx = data.spaces.findIndex(function (s) { return s.id === normalized.id; });
    normalized.updatedAt = new Date().toISOString();
    if (idx >= 0) data.spaces[idx] = normalized;
    else data.spaces.unshift(normalized);
    if (!writeStore(data)) return null;
    return normalized;
  }

  function removeSpace(id) {
    var data = readStore();
    data.spaces = data.spaces.filter(function (s) { return s.id !== id; });
    return writeStore(data);
  }

  function renderAvatarPair(space, char) {
    var me = userInfo();
    var charAvatar = char && char.avatar ? avatarImg(char.avatar, 'is-avatar', char.name) : avatarFallback('is-avatar', char && char.name || '?');
    var meAvatar = me.avatar ? avatarImg(me.avatar, 'is-avatar is-me', me.name) : avatarFallback('is-avatar is-me', me.name, 'margin-left:-12px;');
    return '<div class="is-avatar-pair">' + charAvatar + meAvatar + '</div>';
  }

  function renderList() {
    currentSpaceId = null;
    var list = document.getElementById('is-list-view');
    var detail = document.getElementById('is-detail-view');
    var addBtn = document.getElementById('is-add-btn');
    if (!list || !detail) return;
    list.hidden = false;
    detail.hidden = true;
    if (addBtn) addBtn.classList.remove('is-hidden');

    var data = readStore();
    var chars = getChars();
    var box = document.getElementById('is-space-list');
    if (!box) return;

    var existingCharIds = {};
    data.spaces.forEach(function (s) { existingCharIds[s.charId] = true; });
    var available = chars.filter(function (c) { return c && c.id && !existingCharIds[c.id]; });

    if (!data.spaces.length) {
      if (!chars.length) {
        box.innerHTML = '<div class="is-empty">' +
          '<div class="is-empty-icon">♡</div>' +
          '<h2>还没有角色</h2>' +
          '<p>先在聊天里有一个角色，再回来给他一个只属于你们的空间。</p>' +
          '</div>';
        if (addBtn) addBtn.classList.add('is-hidden');
      } else {
        box.innerHTML = '<div class="is-empty">' +
          '<div class="is-empty-icon">♡</div>' +
          '<h2>选一个角色开始</h2>' +
          '<p>一个角色一个空间。照片、回忆、留言都留在这一页，不跳到别处。</p>' +
          '<button class="is-primary-btn" onclick="IntimateSpaceApp.openCreate()">建第一个空间</button>' +
          '</div>';
      }
      return;
    }

    var html = data.spaces.map(function (space) {
      var char = getChar(space.charId);
      var contact = char ? char.name : '角色已不存在';
      var t = togetherInfo(space);
      var meta = t.future
        ? '还有 <b>' + t.count + '</b> 天开始'
        : '<b>' + t.count + '</b> 天 · ' + daysPhrase(space);
      var noteCount = (space.notes || []).length;
      var last = noteCount ? '留言 ' + noteCount + ' 条' : '始于 ' + fmtDate(space.startDate);
      var charAva = '<span class="is-cover-fallback">' + esc(initialOf(contact)) + '</span>';
      if (char && char.avatar) {
        charAva = '<img class="is-space-cover-img" src="' + esc(char.avatar) + '" alt="' + esc(char.name) + '" onerror="this.style.display=\'none\'">';
      }
      return '<div class="is-space-card" style="' + themeStyle(space) + '" onclick="IntimateSpaceApp.openSpace(\'' + esc(space.id) + '\')">' +
        '<div class="is-space-cover">' + charAva + '</div>' +
        '<div class="is-space-info">' +
          '<span class="is-space-type">' + esc(typeOf(space).emoji) + ' ' + esc(typeName(space)) + '</span>' +
          '<div class="is-space-name">' + esc(spaceDisplayName(space, char)) + '</div>' +
          '<div class="is-space-meta">' + meta + '<span>·</span><span>' + esc(last) + '</span></div>' +
        '</div>' +
      '</div>';
    }).join('');

    if (available.length) {
      html += '<button type="button" class="is-add-card" onclick="IntimateSpaceApp.openCreate()"><span style="font-size:16px;">＋</span>再建一个空间</button>';
    }
    box.innerHTML = html;
    if (addBtn) addBtn.classList.toggle('is-hidden', !available.length);
  }

  function collectPhotoMemories(photos, max) {
    return (photos || []).slice(0, max).map(function (p, idx) {
      var when = p.createdAt || p.created_at || p.time || 0;
      return {
        kind: 'photo',
        date: when,
        photoIndex: photoList.indexOf(p),
        text: String(p.caption || p.note || '一张照片').slice(0, 60)
      };
    });
  }

  function collectChatMemories(charId, charName, max) {
    var items = [];
    var seen = {};
    var history = [];
    try {
      if (typeof window.getChatHistoryForChar === 'function') history = window.getChatHistoryForChar(charId) || [];
    } catch (e) {}
    for (var i = history.length - 1; i >= 0 && items.length < max; i--) {
      var m = history[i];
      if (!m || !m.content) continue;
      var text = String(m.content).trim();
      if (!text || text.length < 4) continue;
      if (/^\[(IMAGE|FILE|VOICE|VIDEO|STICKER|EMOJI|图片已清理)/.test(text)) continue;
      if (/^\[图片已清理\]/.test(text)) continue;
      if (text.indexOf('data:image') === 0) continue;
      if (text.length > 140) text = text.slice(0, 140) + '…';
      if (seen[text]) continue;
      seen[text] = true;
      var who = m.role === 'assistant' || m.role === 'char' ? charName : userInfo().name;
      items.push({
        kind: 'chat',
        date: m.timestamp || m.createdAt || m.time || 0,
        text: text,
        who: who || ''
      });
    }
    return items;
  }

  function memoryCard(item) {
    if (item.kind === 'photo') {
      var src = photoList[item.photoIndex];
      if (!src) return '';
      var thumb = src.thumb || src.src || src.url || '';
      return '<div class="is-memory is-memory-photo" onclick="IntimateSpaceApp.openPhoto(' + item.photoIndex + ')">' +
        '<img class="is-memory-img" loading="lazy" src="' + esc(thumb) + '" alt="' + esc(item.text) + '">' +
        '<div class="is-memory-body"><div class="is-memory-date">' + esc(fmtShortDate(item.date)) + '</div><div class="is-memory-text">' + esc(item.text) + '</div></div>' +
      '</div>';
    }
    return '<div class="is-memory is-memory-plain">' +
      '<div class="is-memory-body"><div class="is-memory-date">' + esc(fmtShortDate(item.date)) + ' · ' + esc(item.who || '') + '</div>' +
      '<div class="is-memory-text is-memory-quote">“' + esc(item.text) + '”</div></div>' +
    '</div>';
  }

  function photoGrid(photos) {
    if (!photos.length) {
      return '<div class="is-panel"><div class="is-memory-empty">相簿里还没有这个角色的照片。<br>照片墙只显示缩略图，不会把整本相簿搬过来。</div></div>';
    }
    var wall = photos.slice(0, 9);
    var html = '<div class="is-photo-grid">' + wall.map(function (p) {
      var idx = photoList.indexOf(p);
      var thumb = p.thumb || p.src || p.url || '';
      return '<img class="is-photo" loading="lazy" src="' + esc(thumb) + '" alt="' + esc(p.caption || '照片') + '" onclick="IntimateSpaceApp.openPhoto(' + idx + ')">';
    }).join('') + '</div>';
    if (photos.length > wall.length) {
      html += '<div class="is-photo-more">只展示最近 ' + wall.length + ' 张 · 还有 ' + (photos.length - wall.length) + ' 张留在相簿里</div>';
    }
    return '<div class="is-panel">' + html + '</div>';
  }

  function notesPanel(space, char) {
    var me = userInfo();
    var notes = (space.notes || []).slice().sort(function (a, b) {
      return parseAnyDate(b.createdAt) - parseAnyDate(a.createdAt);
    });
    var html = '<div class="is-panel">' +
      '<div class="is-note-compose">' +
        '<textarea class="is-note-input" id="is-note-input" maxlength="500" placeholder="写一句只留在这里的话…" rows="2"></textarea>' +
        '<button type="button" class="is-note-send" onclick="IntimateSpaceApp.addNote()">留下</button>' +
      '</div>';
    if (!notes.length) {
      html += '<div class="is-note-empty">还没有留言。写第一句，给这个地方开个头。</div>';
    } else {
      html += notes.map(function (n) {
        var meAvatar = me.avatar ? '<img class="is-note-avatar" src="' + esc(me.avatar) + '" alt="" onerror="this.style.display=\'none\'">' : '<span class="is-note-avatar is-avatar-fallback">' + esc(initialOf(me.name)) + '</span>';
        return '<div class="is-note">' + meAvatar +
          '<div class="is-note-main"><div class="is-note-meta">' + esc(me.name) + ' · ' + esc(fmtShortDate(n.createdAt)) + '</div>' +
          '<div class="is-note-text">' + esc(n.text) + '</div></div>' +
          '<button type="button" class="is-note-del" onclick="IntimateSpaceApp.deleteNote(\'' + esc(n.id) + '\')">删除</button></div>';
      }).join('');
    }
    html += '<div class="is-note-footer">' + esc(char ? char.name + ' 不会自动回复这里' : '') + ' · 留言只留在这台手机里</div></div>';
    return html;
  }

  function lettersPanel(space) {
    var letters = (space.letters || []).slice().sort(function (a, b) {
      return parseAnyDate(b.createdAt) - parseAnyDate(a.createdAt);
    });
    var html = '<div class="is-letter-panel" style="' + themeStyle(space) + '">' +
      '<button type="button" class="is-letter-new" onclick="IntimateSpaceApp.openLetterWriter()"><span>＋</span>写一封信</button>';
    if (!letters.length) {
      html += '<div class="is-letter-empty"><div class="is-letter-empty-title">还没有信</div>' +
        '<div class="is-letter-empty-sub">有些话不适合挤在聊天框里。<br>写在这里，想读的时候再打开。</div></div>';
    } else {
      html += letters.map(function (l) {
        var preview = String(l.body || '').replace(/\s+/g, ' ').trim().slice(0, 70);
        var chars = String(l.body || '').replace(/\s/g, '').length;
        return '<div class="is-letter-card" onclick="IntimateSpaceApp.openLetter(\'' + esc(l.id) + '\')">' +
          '<div class="is-letter-seal">信</div>' +
          '<div class="is-letter-info">' +
            '<div class="is-letter-title">' + esc(l.title) + '</div>' +
            '<div class="is-letter-preview">' + esc(preview) + '</div>' +
            '<div class="is-letter-meta"><span>' + esc(fmtDate(l.createdAt)) + '</span><span>' + chars + ' 字</span></div>' +
          '</div>' +
        '</div>';
      }).join('');
    }
    return html + '</div>';
  }

  async function renderDetail() {
    var space = getSpace(currentSpaceId);
    if (!space) { renderList(); return; }
    var char = getChar(space.charId);
    var content = document.getElementById('is-detail-content');
    if (!content) return;
    content.innerHTML = '<div class="is-empty"><div class="is-empty-icon">…</div><p>正在打开这个空间</p></div>';

    var photos = [];
    try {
      if (window.AlbumStore && typeof window.AlbumStore.init === 'function') await window.AlbumStore.init();
      if (window.AlbumStore && typeof window.AlbumStore.listForOwner === 'function') {
        photos = window.AlbumStore.listForOwner('char', space.charId) || [];
      }
    } catch (e) {}
    photoList = photos.slice();
    var photoItems = collectPhotoMemories(photos, 4);
    var chatItems = collectChatMemories(space.charId, char && char.name || '他', 3);
    var memories = photoItems.concat(chatItems).sort(function (a, b) {
      var ta = parseAnyDate(a.date) ? parseAnyDate(a.date).getTime() : 0;
      var tb = parseAnyDate(b.date) ? parseAnyDate(b.date).getTime() : 0;
      return tb - ta;
    }).slice(0, 8);

    var t = togetherInfo(space);
    var ann = nextAnniversary(space);
    var me = userInfo();
    var start = fmtDate(space.startDate);
    var countLabel = t.future ? '天后开始' : '天';
    var foot = t.future
      ? '空间将在 ' + start + ' 开始'
      : (ann ? '距 ' + ann.years + ' 周年还有 ' + ann.days + ' 天 · ' + fmtDate(ann.date) : '始于 ' + start);

    var memoryHtml = memories.length
      ? '<div class="is-memory-grid">' + memories.map(memoryCard).join('') + '</div>'
      : '<div class="is-panel"><div class="is-memory-empty">这里还没有回忆。<br>聊天里的文字和相簿里这个角色的照片，会自动出现在这里。</div></div>';

    content.innerHTML =
      '<div class="is-detail-head">' +
        '<button type="button" class="is-detail-back" onclick="IntimateSpaceApp.showList()">‹ 所有空间</button>' +
        '<button type="button" class="is-detail-edit" onclick="IntimateSpaceApp.openEdit()">编辑</button>' +
      '</div>' +
      '<div class="is-hero" style="' + themeStyle(space) + '">' +
        '<div class="is-hero-top">' + renderAvatarPair(space, char) +
          '<div class="is-hero-name">' +
            '<span class="is-space-type">' + esc(typeOf(space).emoji) + ' ' + esc(typeName(space)) + '</span>' +
            '<h1>' + esc(spaceDisplayName(space, char)) + '</h1>' +
            '<div class="is-hero-label">' + esc(labelOf(space)) + ' · 始于 ' + esc(start) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="is-hero-count"><strong>' + t.count + '</strong><span>' + countLabel + '<br>' + esc(t.future ? '等你们' : daysPhrase(space)) + '</span></div>' +
        '<div class="is-hero-foot"><span>' + esc(foot) + '</span><b>' + esc(me.name) + ' × ' + esc(char && char.name || '他') + '</b></div>' +
      '</div>' +
      '<section class="is-section"><div class="is-section-head"><h2>最近回忆</h2><span>聊天 + 照片</span></div>' + memoryHtml + '</section>' +
      '<section class="is-section"><div class="is-section-head"><h2>照片墙</h2><span>' + photos.length + ' 张</span></div>' + photoGrid(photos) + '</section>' +
      '<section class="is-section"><div class="is-section-head"><h2>写给对方的信</h2><span>' + ((space.letters || []).length) + ' 封</span></div>' + lettersPanel(space) + '</section>' +
      '<section class="is-section"><div class="is-section-head"><h2>想对你说</h2><span>只留在这里</span></div>' + notesPanel(space, char) + '</section>';

    var detailBody = document.getElementById('is-detail-view');
    if (detailBody && preserveDetailScroll) {
      detailBody.scrollTop = preserveDetailScroll;
      preserveDetailScroll = 0;
    }
  }

  function openSpace(id) {
    if (!getSpace(id)) { renderList(); return; }
    currentSpaceId = id;
    preserveDetailScroll = 0;
    var list = document.getElementById('is-list-view');
    var detail = document.getElementById('is-detail-view');
    var addBtn = document.getElementById('is-add-btn');
    if (list) list.hidden = true;
    if (detail) detail.hidden = false;
    if (addBtn) addBtn.classList.add('is-hidden');
    renderDetail();
  }

  function showList() {
    renderList();
    var list = document.getElementById('is-list-view');
    if (list) list.scrollTop = 0;
  }

  function openEditorSheet(options) {
    var sheet = document.getElementById('is-editor-sheet');
    if (!sheet) return;
    sheet.hidden = false;
    var title = document.getElementById('is-sheet-title');
    if (title) title.textContent = options.edit ? '编辑空间' : '新建空间';
    var del = document.getElementById('is-delete-btn');
    if (del) del.classList.toggle('is-hidden', !options.edit);
    var charField = document.getElementById('is-char-field');
    if (charField) charField.classList.toggle('is-hidden', !!options.edit);
    var label = document.getElementById('is-label-input');
    if (label) label.value = editorDraft.label || '';
    var name = document.getElementById('is-name-input');
    if (name) name.value = editorDraft.name || '';
    var start = document.getElementById('is-start-input');
    if (start) start.value = editorDraft.startDate || todayISO();
    renderTypeRow();
    renderThemeRow();
    var tip = document.getElementById('is-sheet-tip');
    if (tip) tip.textContent = options.edit
      ? '改名和换主题会立刻生效，已经写下的留言不会丢。'
      : '一个角色只能有一个空间。建好后，照片和回忆会从本机自动接进来。';
  }

  function openCreate() {
    var data = readStore();
    var chars = getChars();
    var used = {};
    data.spaces.forEach(function (s) { used[s.charId] = true; });
    var available = chars.filter(function (c) { return c && c.id && !used[c.id]; });
    if (!chars.length) {
      try { alert('还没有角色，先有一个角色再来建空间'); } catch (e) {}
      return;
    }
    if (!available.length) {
      try { alert('每个角色都已经有一个空间了'); } catch (e) {}
      return;
    }
    var first = available[0];
    editorDraft = {
      edit: false,
      id: null,
      charId: first.id,
      type: 'couple',
      label: TYPES.couple.label,
      name: '和' + first.name + '的空间',
      startDate: todayISO(),
      theme: TYPES.couple.theme
    };
    var select = document.getElementById('is-char-select');
    if (select) {
      select.innerHTML = available.map(function (c) {
        return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
      }).join('');
      select.value = first.id;
    }
    openEditorSheet({ edit: false });
  }

  function openEdit() {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    editorDraft = {
      edit: true,
      id: space.id,
      charId: space.charId,
      type: space.type,
      label: labelOf(space),
      name: spaceDisplayName(space, getChar(space.charId)),
      startDate: space.startDate || todayISO(),
      theme: space.theme || typeOf(space).theme
    };
    var charField = document.getElementById('is-char-field');
    if (charField) charField.classList.add('is-hidden');
    openEditorSheet({ edit: true });
  }

  function closeEditor(ev) {
    if (ev && ev.target && ev.target.id !== 'is-editor-sheet') return;
    var sheet = document.getElementById('is-editor-sheet');
    if (sheet) sheet.hidden = true;
    editorDraft = null;
  }

  function forceCloseEditor() {
    var sheet = document.getElementById('is-editor-sheet');
    if (sheet) sheet.hidden = true;
    editorDraft = null;
  }

  function closeEditorNow() {
    forceCloseEditor();
  }

  function onCharChange() {
    if (!editorDraft) return;
    var select = document.getElementById('is-char-select');
    if (!select) return;
    editorDraft.charId = select.value;
    var char = getChar(select.value);
    var name = document.getElementById('is-name-input');
    var label = document.getElementById('is-label-input');
    if (name) name.value = '和' + (char ? char.name : '你') + '的空间';
    if (label) label.value = TYPES[editorDraft.type] ? TYPES[editorDraft.type].label : '重要的人';
  }

  function setEditorType(type) {
    if (!editorDraft || !TYPES[type]) return;
    editorDraft.type = type;
    var meta = TYPES[type];
    editorDraft.theme = meta.theme;
    editorDraft.label = meta.label;
    var label = document.getElementById('is-label-input');
    if (label) label.value = editorDraft.label;
    renderTypeRow();
    renderThemeRow();
  }

  function setEditorTheme(theme) {
    if (!editorDraft || !THEMES[theme]) return;
    editorDraft.theme = theme;
    renderThemeRow();
  }

  function renderTypeRow() {
    var row = document.getElementById('is-type-row');
    if (!row || !editorDraft) return;
    row.innerHTML = TYPE_ORDER.map(function (key) {
      var meta = TYPES[key];
      return '<button type="button" class="is-type-chip' + (editorDraft.type === key ? ' active' : '') + '" onclick="IntimateSpaceApp.setEditorType(\'' + key + '\')">' + esc(meta.name) + '</button>';
    }).join('');
  }

  function renderThemeRow() {
    var row = document.getElementById('is-theme-row');
    if (!row || !editorDraft) return;
    row.innerHTML = THEME_ORDER.map(function (key) {
      var t = THEMES[key];
      return '<button type="button" class="is-theme-dot' + (editorDraft.theme === key ? ' active' : '') + '" style="background:' + t.accent + '" aria-label="' + key + '" onclick="IntimateSpaceApp.setEditorTheme(\'' + key + '\')"></button>';
    }).join('');
  }

  function saveEditor() {
    if (!editorDraft) return;
    var label = document.getElementById('is-label-input');
    var name = document.getElementById('is-name-input');
    var start = document.getElementById('is-start-input');
    var select = document.getElementById('is-char-select');
    var labelValue = label ? label.value.trim() : '';
    var nameValue = name ? name.value.trim() : '';
    var startValue = start ? start.value : '';
    var charId = editorDraft.edit ? editorDraft.charId : (select ? select.value : editorDraft.charId);
    if (!charId) { try { alert('先选一个角色'); } catch (e) {} return; }
    if (!nameValue) { try { alert('给空间起个名字'); } catch (e) {} return; }
    if (!startValue) { try { alert('选一个开始日期'); } catch (e) {} return; }
    if (!editorDraft.edit) {
      var existing = getSpaceByChar(charId);
      if (existing) { try { alert('这个角色已经有一个空间了'); } catch (e) {} return; }
    }
    var base = editorDraft.edit ? getSpace(editorDraft.id) : null;
    var wasEdit = !!editorDraft.edit;
    var space = normalizeSpace({
      id: base ? base.id : uid('space'),
      charId: charId,
      type: editorDraft.type,
      label: labelValue || TYPES[editorDraft.type].label,
      name: nameValue.slice(0, 30),
      startDate: startValue,
      theme: editorDraft.theme,
      createdAt: base ? base.createdAt : new Date().toISOString(),
      notes: base ? base.notes : [],
      letters: base ? base.letters : []
    });
    if (!saveSpace(space)) return;
    forceCloseEditor();
    if (wasEdit) {
      // 保存后仍然留在这个空间里
      currentSpaceId = space.id;
      var list = document.getElementById('is-list-view');
      var detail = document.getElementById('is-detail-view');
      if (list) list.hidden = true;
      if (detail) detail.hidden = false;
      renderDetail();
    } else {
      renderList();
    }
  }

  function deleteSpace() {
    if (!editorDraft || !editorDraft.edit) return;
    var space = getSpace(editorDraft.id);
    if (!space) { forceCloseEditor(); renderList(); return; }
    if (!window.confirm('删除这个空间？空间里的留言和记录会一起消失，照片和聊天不会被删除。')) return;
    removeSpace(space.id);
    forceCloseEditor();
    currentSpaceId = null;
    renderList();
  }

  function addNote() {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var input = document.getElementById('is-note-input');
    var text = input ? input.value.trim() : '';
    if (!text) return;
    var note = normalizeNote({ id: uid('note'), text: text.slice(0, 500), createdAt: new Date().toISOString() });
    space.notes = (space.notes || []).concat(note).slice(-120);
    if (!saveSpace(space)) return;
    if (input) input.value = '';
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
  }

  function deleteNote(noteId) {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    space.notes = (space.notes || []).filter(function (n) { return n.id !== noteId; });
    saveSpace(space);
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
  }

  function openLetterWriter(letterId) {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var letter = letterId
      ? (space.letters || []).filter(function (l) { return l.id === letterId; })[0]
      : null;
    letterEditingId = letter ? letter.id : null;
    var sheet = document.getElementById('is-letter-sheet');
    var title = document.getElementById('is-letter-sheet-title');
    var date = document.getElementById('is-letter-editor-date');
    var titleInput = document.getElementById('is-letter-title');
    var bodyInput = document.getElementById('is-letter-body');
    if (!sheet) return;
    if (title) title.textContent = letter ? '改这封信' : '写封信';
    if (date) date.textContent = (letter ? fmtDate(letter.createdAt) : fmtDate(todayISO())) + ' · 只留在这台手机';
    if (titleInput) titleInput.value = letter ? letter.title : '';
    if (bodyInput) bodyInput.value = letter ? letter.body : '';
    sheet.hidden = false;
    if (bodyInput) setTimeout(function () { try { bodyInput.focus(); } catch (e) {} }, 80);
  }

  function closeLetterEditor(ev) {
    if (ev && ev.target && ev.target.id !== 'is-letter-sheet') return;
    var sheet = document.getElementById('is-letter-sheet');
    if (sheet) sheet.hidden = true;
    letterEditingId = null;
  }

  function closeLetterEditorNow() {
    var sheet = document.getElementById('is-letter-sheet');
    if (sheet) sheet.hidden = true;
    letterEditingId = null;
  }

  function saveLetter() {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var titleInput = document.getElementById('is-letter-title');
    var bodyInput = document.getElementById('is-letter-body');
    var title = titleInput ? titleInput.value.trim() : '';
    var body = bodyInput ? bodyInput.value.trim() : '';
    if (!body) {
      try { alert('信里还没有字'); } catch (e) {}
      return;
    }
    var now = new Date().toISOString();
    var letters = (space.letters || []).slice();
    if (letterEditingId) {
      var idx = letters.findIndex(function (l) { return l.id === letterEditingId; });
      var old = idx >= 0 ? letters[idx] : null;
      var updated = normalizeLetter({
        id: letterEditingId,
        title: title || (old && old.title) || '未命名信',
        body: body,
        createdAt: old ? old.createdAt : now,
        updatedAt: now
      });
      if (idx >= 0) letters[idx] = updated;
      else letters.unshift(updated);
    } else {
      letters.unshift(normalizeLetter({ id: uid('letter'), title: title || '未命名信', body: body, createdAt: now, updatedAt: now }));
    }
    space.letters = letters.slice(0, 120);
    if (!saveSpace(space)) return;
    closeLetterEditorNow();
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
  }

  function openLetter(id) {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var letter = (space.letters || []).filter(function (l) { return l.id === id; })[0];
    if (!letter) return;
    currentLetterId = letter.id;
    var viewer = document.getElementById('is-letter-viewer');
    var date = document.getElementById('is-letter-reader-date');
    var title = document.getElementById('is-letter-reader-title');
    var body = document.getElementById('is-letter-reader-body');
    var sign = document.getElementById('is-letter-reader-sign');
    if (!viewer) return;
    if (date) date.textContent = fmtDate(letter.createdAt) + ' · 封存在这里';
    if (title) title.textContent = letter.title;
    if (body) body.textContent = letter.body;
    if (sign) sign.textContent = userInfo().name + ' 写';
    viewer.hidden = false;
  }

  function closeLetterViewer() {
    var viewer = document.getElementById('is-letter-viewer');
    if (viewer) viewer.hidden = true;
    currentLetterId = null;
  }

  function editLetter() {
    if (!currentLetterId) return;
    var id = currentLetterId;
    closeLetterViewer();
    openLetterWriter(id);
  }

  function deleteCurrentLetter() {
    if (!currentLetterId) return;
    var space = getSpace(currentSpaceId);
    if (!space) return;
    if (!window.confirm('删除这封信？删掉就找不回来了。')) return;
    space.letters = (space.letters || []).filter(function (l) { return l.id !== currentLetterId; });
    if (!saveSpace(space)) return;
    closeLetterViewer();
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
  }

  function openPhoto(index) {
    var p = photoList[index];
    if (!p) return;
    var src = p.full || p.src || p.url || p.thumb || '';
    if (!src) return;
    var viewer = document.getElementById('is-photo-viewer');
    var img = document.getElementById('is-photo-viewer-img');
    if (!viewer || !img) return;
    img.src = src;
    viewer.hidden = false;
  }

  function closePhoto(ev) {
    if (ev && ev.target && ev.target.tagName === 'IMG') return;
    var viewer = document.getElementById('is-photo-viewer');
    if (viewer) viewer.hidden = true;
    var img = document.getElementById('is-photo-viewer-img');
    if (img) img.src = '';
  }

  window.IntimateSpaceStore = {
    key: KEY,
    read: readStore,
    save: saveSpace,
    remove: removeSpace,
    getByChar: getSpaceByChar
  };

  window.IntimateSpaceApp = {
    render: renderList,
    onOpen: renderList,
    showList: showList,
    openSpace: openSpace,
    openCreate: openCreate,
    openEdit: openEdit,
    closeEditor: closeEditor,
    closeEditorNow: closeEditorNow,
    onCharChange: onCharChange,
    setEditorType: setEditorType,
    setEditorTheme: setEditorTheme,
    saveEditor: saveEditor,
    deleteSpace: deleteSpace,
    addNote: addNote,
    deleteNote: deleteNote,
    openLetterWriter: openLetterWriter,
    closeLetterEditor: closeLetterEditor,
    closeLetterEditorNow: closeLetterEditorNow,
    saveLetter: saveLetter,
    openLetter: openLetter,
    closeLetterViewer: closeLetterViewer,
    editLetter: editLetter,
    deleteCurrentLetter: deleteCurrentLetter,
    openPhoto: openPhoto,
    closePhoto: closePhoto
  };
})();
