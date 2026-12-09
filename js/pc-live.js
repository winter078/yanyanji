/* 电脑版：把手机版本地数据接到宽屏界面。只读 localStorage / IndexedDB，不改动手机版数据。 */
(function () {
  'use strict';

  var KEY = {
    chars: 'momo_characters',
    active: 'momo_active_char',
    histories: 'momo_chat_histories',
    notes: 'momo_notes_v1',
    days: 'momo_days_matter_data',
    books: 'momo_world_books',
    say: 'momo_say_v1',
    forum: 'momo_forum_posts_v1',
    calls: 'momo_call_records_v1',
    music: 'momo_music_playlist'
  };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (e) { return fallback; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function initial(name) {
    var s = String(name || '?').trim();
    return s ? Array.from(s)[0] : '?';
  }
  function fmtDate(ts, withTime) {
    var d = new Date(Number(ts) || 0);
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var head = '';
    if (day.getTime() === today.getTime()) head = '今天';
    else if (day.getTime() === today.getTime() - 86400000) head = '昨天';
    else head = (d.getMonth() + 1) + '月' + d.getDate() + '日';
    return withTime ? head + ' · ' + hh + ':' + mm : head;
  }
  function fmtFull(ts) {
    var d = new Date(Number(ts) || 0);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function chars() {
    var list = read(KEY.chars, []);
    return Array.isArray(list) ? list.filter(function (c) { return c && (c.id || c.name); }) : [];
  }
  function activeChar() {
    var list = chars();
    var id = read(KEY.active, '') || (list[0] && list[0].id) || '';
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i];
    return list[0] || null;
  }
  function charName(c) { return (c && (c.remark || c.name || c.nickname)) || 'TA'; }
  function charAvatar(c) {
    if (!c) return '';
    return c.avatar || c.avatarUrl || c.avatar_url || (c.profile && (c.profile.avatar || c.profile.avatarUrl)) || '';
  }
  function histories() {
    var map = read(KEY.histories, {});
    return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
  }
  function historyFor(c) {
    if (!c) return [];
    var map = histories();
    var list = map[c.id] || map[String(c.id)] || [];
    return Array.isArray(list) ? list : [];
  }
  function emptyCard(text, sub) {
    return '<div class="pc-live-empty"><b>' + esc(text) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>';
  }

  // ---------- 微信 ----------
  function hydrateWechat() {
    var c = activeChar();
    var stream = q('.chat-stream');
    if (!stream) return;
    document.getElementById('app-title').textContent = c ? charName(c) : '微信';
    document.getElementById('app-sub').textContent = c ? '微信 · 手机版实时记录' : '微信 · 手机版还没有角色';
    var history = historyFor(c).filter(function (m) { return m && m.role !== 'system' && !m.hiddenFromAI; }).slice(-80);
    if (!history.length) {
      stream.innerHTML = emptyCard('手机版还没有聊天记录', c ? '和 ' + charName(c) + ' 说第一句话后，这里会自动出现' : '先在手机版创建一个角色');
      return;
    }
    var html = '';
    var lastDay = '';
    history.forEach(function (m) {
      var ts = Number(m.timestamp || m.time || m.createdAt || 0);
      var day = ts ? fmtDate(ts, false) : '';
      if (day && day !== lastDay) { html += '<div class="chat-day">' + esc(day) + (ts ? ' · ' + String(new Date(ts).getHours()).padStart(2, '0') + ':' + String(new Date(ts).getMinutes()).padStart(2, '0') : '') + '</div>'; lastDay = day; }
      var isUser = m.role === 'user';
      var text = String(m.content == null ? '' : m.content);
      var image = '';
      var body = '';
      if (/^\[IMAGE:/.test(text)) {
        image = text.slice(7, -1);
      } else if (text === '[IMAGE]' || text === '[图片]') {
        image = m.media || m.image || '';
      }
      if (image) body = '<div class="bubble pc-live-media"><img src="' + esc(image) + '" alt="聊天图片"></div>';
      else if (text && text.indexOf('[VOICE') === 0) body = '<div class="bubble">语音 · 手机版播放</div>';
      else body = '<div class="bubble">' + esc(text || '（空消息）').replace(/\n/g, '<br>') + '</div>';
      html += '<div class="msg ' + (isUser ? 'right' : 'left') + '">' + (isUser ? '' : '<div class="avatar">' + esc(initial(charName(c))) + '</div>') + body + '</div>';
    });
    stream.innerHTML = html;
    stream.scrollTop = stream.scrollHeight;
  }

  // ---------- 备忘录 ----------
  function loadNotes() {
    var raw = read(KEY.notes, null);
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.notes)) return raw.notes;
    return [];
  }
  function noteText(n) { return String((n && (n.body || n.content || n.text)) || ''); }
  function noteTime(n) { return Number((n && (n.updatedAt || n.createdAt || n.time)) || 0); }
  function renderNotes() {
    var list = loadNotes().slice().sort(function (a, b) { return noteTime(b) - noteTime(a); });
    var wrap = q('.note-list');
    if (!wrap) return;
    document.getElementById('app-sub').textContent = list.length ? list.length + ' 条笔记 · 来自手机版' : '手机版还没有笔记';
    var foot = q('.notes-side .side-foot');
    if (foot) foot.innerHTML = '<span>' + list.length + ' 条笔记</span><span>本地实时</span>';
    if (!list.length) { wrap.innerHTML = emptyCard('手机版还没有笔记', '在手机版写一条，这里就会同步出现'); q('.notes-editor').innerHTML = emptyCard('没有可显示的笔记'); return; }
    wrap.innerHTML = list.map(function (n, i) {
      return '<div class="note-item' + (i === 0 ? ' active' : '') + '" data-note-id="' + esc(n.id || i) + '"><b>' + esc(n.title || '无标题') + '</b><p>' + esc(noteText(n).slice(0, 60) || '（空）') + '</p><time>' + esc(fmtDate(noteTime(n), true)) + '</time></div>';
    }).join('');
    showNote(list[0]);
    qa('.note-item', wrap).forEach(function (el) {
      el.addEventListener('click', function () {
        qa('.note-item', wrap).forEach(function (x) { x.classList.remove('active'); });
        el.classList.add('active');
        var id = el.getAttribute('data-note-id');
        var n = list.filter(function (x) { return String(x.id || '') === String(id); })[0];
        if (n) showNote(n);
      });
    });
  }
  function showNote(n) {
    var ed = q('.notes-editor');
    if (!ed || !n) return;
    var body = noteText(n).split(/\n+/).filter(Boolean).map(function (p, i) { return '<p' + (i === 0 ? ' class="lead"' : '') + '>' + esc(p) + '</p>'; }).join('');
    ed.innerHTML = '<div class="editor-actions">' +
      '<div class="icon-btn" title="置顶"><svg viewBox="0 0 24 24"><path d="M9 4h6l-1 6 3 3H7l3-3-1-6z"/><path d="M12 13v7"/></svg></div>' +
      '<div class="icon-btn" title="分享"><svg viewBox="0 0 24 24"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 14.5v4A1.5 1.5 0 0 0 6.5 20h11A1.5 1.5 0 0 0 19 18.5v-4"/></svg></div>' +
      '<div class="icon-btn" title="更多"><svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.1" fill="currentColor" stroke="none"/></svg></div></div>' +
      '<div class="crumb">全部备忘录 / ' + esc(n.title || '无标题') + '</div>' +
      '<h1 class="editor-title">' + esc(n.title || '无标题') + '</h1>' +
      '<div class="editor-meta"><span>' + esc(fmtFull(noteTime(n))) + '</span><span>·</span><span>' + esc(noteText(n).length) + ' 字</span>' + (n.pinned ? '<span class="pin-tag">置顶</span>' : '') + '</div>' +
      '<div class="editor-rule"></div><div class="editor-body">' + (body || '<p class="lead">（空笔记）</p>') + '</div>' +
      '<div class="editor-foot"><span>来自手机版 · 只读</span><span class="folio">' + (n.id ? esc(String(n.id).slice(-2)) : '01') + '</span></div>';
  }

  // ---------- 相册 ----------
  function hydrateGallery() {
    if (!window.AlbumStore || typeof window.AlbumStore.init !== 'function') return;
    window.AlbumStore.init().then(function () {
      return window.AlbumStore.getAll();
    }).then(function (photos) {
      photos = Array.isArray(photos) ? photos.filter(function (p) { return p && (p.thumb || p.src); }) : [];
      var sub = q('.gallery-head p');
      if (sub) sub.textContent = photos.length + ' 张照片 · 来自手机版相册';
      document.getElementById('app-sub').textContent = photos.length + ' 张照片 · 来自手机版';
      var allChip = q('.album-chip');
      if (allChip) allChip.innerHTML = '全部 <em>' + photos.length + '</em>';
      var dateLine = q('.gallery-date span:last-child');
      if (dateLine) dateLine.textContent = photos.length ? photos.length + ' 张' : '0 张';
      var masonry = q('.masonry');
      if (!masonry) return;
      if (!photos.length) { masonry.innerHTML = emptyCard('手机版相册还是空的', '在手机版导入照片后，这里会自动出现'); return; }
      var shapes = ['p-a', 'p-b', 'p-a', 'p-c', 'p-b', 'p-b', 'p-a'];
      masonry.innerHTML = photos.slice(0, 24).map(function (p, i) {
        var cap = p.caption || p.scene || '照片';
        var date = p.createdAt || p.time || '';
        return '<div class="photo ' + shapes[i % shapes.length] + '"><img src="' + esc(p.thumb || p.src) + '" alt=""><span class="cap">' + esc(cap) + (date ? ' · ' + esc(fmtDate(date, false)) : '') + '</span></div>';
      }).join('');
    }).catch(function () {});
  }

  // ---------- 世界书 ----------
  function hydrateWorld() {
    var books = read(KEY.books, []);
    if (!Array.isArray(books) || !books.length) return;
    var c = activeChar();
    var book = books[0];
    var entries = Array.isArray(book.entries) ? book.entries : [];
    document.getElementById('app-sub').textContent = books.length + ' 本书 · 来自手机版世界书';
    var toc = q('.toc-list');
    var head = q('.book-head h2');
    var cover = q('.book-head .cover');
    if (head) head.textContent = book.title || '世界书';
    if (cover) cover.textContent = book.title || '书';
    var bookSub = q('.book-head p');
    if (bookSub) bookSub.textContent = (c ? charName(c) : '未指定角色') + ' · 共 ' + entries.length + ' 条';
    if (toc) {
      toc.innerHTML = entries.slice(0, 14).map(function (e, i) {
        return '<div class="toc-item' + (i === 0 ? ' active' : '') + '"><span class="no">' + String(i + 1).padStart(2, '0') + '</span>' + esc(e.title || '未命名条目') + '</div>';
      }).join('') || emptyCard('这本世界书还没有条目');
    }
    var foot = q('.toc-foot');
    if (foot) foot.innerHTML = '<span>共 ' + entries.length + ' 条</span><span>' + books.length + ' 本</span>';
    if (entries[0]) {
      var eb = q('.eyebrow'); var title = q('.chapter-title'); var meta = q('.chapter-meta'); var body = q('.chapter-body');
      if (eb) eb.textContent = '第一条 · 来自手机版';
      if (title) title.textContent = entries[0].title || '未命名条目';
      if (meta) meta.textContent = (book.title || '世界书') + ' · ' + entries.length + ' 条';
      if (body) body.innerHTML = String(entries[0].content || '').split(/\n+/).filter(Boolean).map(function (p, i) { return '<p' + (i === 0 ? ' class="lead"' : '') + '>' + esc(p) + '</p>'; }).join('') || '<p class="lead">（空条目）</p>';
    }
    var navMid = q('.chapter-nav .mid'); if (navMid) navMid.textContent = '01 / ' + entries.length;
    var navNext = q('.chapter-nav a:last-child'); if (navNext) navNext.innerHTML = entries[1] ? '下一章 · ' + esc(entries[1].title || '') + '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>' : '没有下一章';
    var endNext = q('.chapter-end small'); if (endNext) endNext.textContent = entries[1] ? '下一章 · ' + (entries[1].title || '') : '已经是最后一条';
  }

  // ---------- 长椅 ----------
  function hydrateForum() {
    var posts = read(KEY.forum, []);
    if (!Array.isArray(posts)) return;
    var c = activeChar();
    var main = q('.bn-main');
    var feedHead = q('.bn-feed-head');
    if (!main) return;
    document.getElementById('app-sub').textContent = posts.length + ' 条发言 · 来自手机版长椅';
    if (!posts.length) {
      if (feedHead) feedHead.insertAdjacentHTML('afterend', emptyCard('长椅上还没有人说话', '手机版写下第一条后，这里会出现'));
      return;
    }
    var list = posts.slice().sort(function (a, b) { return Number(b.createdAt || 0) - Number(a.createdAt || 0); }).slice(0, 12);
    var html = '<div class="bn-feed-head"><b>广场</b><span>来自手机版 · 按时间</span></div>' + list.map(function (p) {
      var av = p.authorAvatar || '';
      return '<div class="bn-post">' + (av ? '<img src="' + esc(av) + '" alt="">' : '') + '<div class="bn-post-body"><div class="bn-post-head"><b>' + esc(p.authorName || '有人') + '</b><span>' + esc(fmtDate(p.createdAt, true)) + '</span><em>' + esc(p.type === 'ask' ? '求助' : p.type === 'qa' ? '问答' : p.type === 'night' ? '夜话' : '分享') + '</em></div><p>' + esc(p.body || '') + '</p><div class="bn-post-foot"><span>' + (Array.isArray(p.replies) ? p.replies.length : 0) + ' 条回应</span></div></div></div>';
    }).join('') + '<div class="bn-main-foot"><span>' + posts.length + ' 条 · 来自手机版</span><span class="sync">本地</span></div>';
    main.innerHTML = html;
    var me = q('.bn-me span'); if (me) me.textContent = '坐在这里 · ' + posts.filter(function (p) { return p.authorName === '末末' || (p.authorKind === 'me'); }).length + ' 条发言';
    var sideFoot = q('.bn-side-foot span'); if (sideFoot) sideFoot.textContent = posts.length + ' 条 · 本地';
  }

  // ---------- 头像库 ----------
  function hydrateAvatars() {
    var list = chars();
    if (!list.length) return;
    var grid = q('.avp-grid');
    var head = q('.avp-head p');
    var side = q('.avp-side-head span');
    if (head) head.textContent = list.length + ' 位角色 · 头像来自手机版';
    if (side) side.textContent = list.length + ' 位角色 · 本机';
    document.getElementById('app-sub').textContent = list.length + ' 位角色 · 来自手机版';
    if (grid) {
      grid.innerHTML = list.map(function (c, i) {
        var av = charAvatar(c);
        return '<div class="avp-tile' + (i === 0 ? ' active' : '') + '">' + (av ? '<img src="' + esc(av) + '" alt="' + esc(charName(c)) + '">' : '<div class="avp-letter">' + esc(initial(charName(c))) + '</div>') + '<span class="tag">' + esc(charName(c)) + '</span></div>';
      }).join('');
    }
    var sideList = q('.avp-chars');
    if (sideList) {
      sideList.innerHTML = list.map(function (c, i) {
        var av = charAvatar(c);
        return '<a class="avp-char' + (i === 0 ? ' active' : '') + '" href="#"><span class="avp-mini">' + (av ? '<img src="' + esc(av) + '" alt="">' : esc(initial(charName(c)))) + '</span><div><b>' + esc(charName(c)) + '</b><span>手机版角色头像</span></div></a>';
      }).join('');
    }
    var tabMine = q('.avp-tab.active span'); if (tabMine) tabMine.textContent = list.length;
    var tabChar = q('.avp-tab:not(.active) span'); if (tabChar) tabChar.textContent = list.length;
    var sideFoot = q('.avp-side-foot span'); if (sideFoot) sideFoot.textContent = list.length + ' 位角色 · 本地';
    var sideHead = q('.avp-side-head span'); if (sideHead) sideHead.textContent = list.length + ' 位 · 本机';
    var mainFoot = q('.avp-main-foot span'); if (mainFoot) mainFoot.textContent = list.length + ' 位角色 · 手机版同步';
    var headP = q('.avp-head p'); if (headP) headP.textContent = list.length + ' 位角色 · 头像来自手机版';
    var note = q('.avp-main-note'); if (note) note.textContent = '这里的头像跟着手机版角色走，在手机版换一张，这边刷新就会同步。';
    var prev = q('.avp-preview');
    if (prev && list[0]) {
      var av0b = charAvatar(list[0]);
      prev.innerHTML = '<div class="avp-preview-top">' + (av0b ? '<img src="' + esc(av0b) + '" alt="' + esc(charName(list[0])) + '">' : '<div class="avp-letter">' + esc(initial(charName(list[0]))) + '</div>') + '<div><b>' + esc(charName(list[0])) + '</b><span>手机版当前角色</span></div></div><p>来自手机版角色库，只读展示。</p>';
    }
    var currentBox = q('.avp-current');
    if (currentBox && list[0]) {
      var av0c = charAvatar(list[0]);
      currentBox.innerHTML = (av0c ? '<img src="' + esc(av0c) + '" alt="' + esc(charName(list[0])) + '">' : '<div class="avp-letter">' + esc(initial(charName(list[0]))) + '</div>') + '<div><small>CURRENT · 微信 / 主页 / 角色卡</small><b>' + esc(charName(list[0])) + '</b><p>手机版当前角色 · 本地实时</p></div><span>已同步</span>';
    }
    var asideHeadSpan = q('.avp-aside-head span'); if (asideHeadSpan) asideHeadSpan.textContent = list.length + ' 位角色';
    var meta = qa('.avp-meta-row b');
    if (meta[0]) meta[0].textContent = '手机版角色库';
    if (meta[1]) meta[1].textContent = '实时同步';
    if (meta[3]) meta[3].textContent = '微信 / 主页 / 角色卡';
  }

  // ---------- 通话 ----------
  function hydrateCall() {
    var raw = read(KEY.calls, {});
    var list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.keys(raw).map(function (k) { return raw[k]; }) : []);
    list = list.filter(function (r) { return r && (r.charName || r.charId || r.groupName); }).sort(function (a, b) { return Number(b.startedAt || 0) - Number(a.startedAt || 0); });
    var c = activeChar();
    if (!list.length) return;
    document.getElementById('app-sub').textContent = list.length + ' 通 · 来自手机版通话记录';
    var wrap = q('.ca-calls');
    if (!wrap) return;
    wrap.innerHTML = list.slice(0, 8).map(function (r) {
      var name = r.charName || r.groupName || '未知联系人';
      var dir = r.direction === 'incoming' ? '↙' : (r.direction === 'outgoing' ? '↗' : '↘');
      var dur = Number(r.duration || 0);
      var sec = Math.max(0, Math.round(dur / 1000));
      var label = dur > 1000 ? '通话 ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : '通话';
      return '<div class="ca-call' + (r.direction === 'incoming' ? ' missed' : '') + '"><div class="ca-letter">' + esc(initial(name)) + '</div><div><b>' + esc(name) + '</b><span>' + esc(fmtDate(r.startedAt, true)) + ' · ' + label + '</span></div><em class="ca-call-ico">' + dir + '</em><time>' + esc(fmtDate(r.startedAt, false)) + '</time></div>';
    }).join('');
    var sideHead = q('.ca-side-head span'); if (sideHead) sideHead.textContent = '最近 ' + list.length + ' 通';
    var sideFoot = q('.ca-side-foot span'); if (sideFoot) sideFoot.textContent = list.length + ' 通 · ' + new Set(list.map(function (r) { return r.charName || r.groupName || r.charId || ''; })).size + ' 个联系人';
    var statCount = qa('.ca-stats .ca-stat b');
    if (statCount[2]) statCount[2].textContent = list.length + ' 通';
  }

  // ---------- 简版：我说 / 倒数日 / 一起听 ----------
  function hydrateSay() {
    var s = read(KEY.say, null);
    if (!s || !Array.isArray(s.entries) || !s.entries.length) return;
    var entries = s.entries.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    var latest = entries[0];
    document.getElementById('app-sub').textContent = entries.length + ' 页 · 来自手机版我说';
    var title = q('.sy-page-title') || q('.sy-main h1');
    var date = q('.sy-page-date') || q('.sy-main time');
    var body = q('.sy-page-body') || q('.sy-body');
    if (title) title.textContent = latest.title || fmtDate(latest.createdAt || latest.date, true) || '这一页';
    if (date) date.textContent = latest.date || fmtDate(latest.createdAt, true);
    if (body) body.innerHTML = String(latest.text || latest.body || '').split(/\n+/).filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
  }
  function hydrateDays() {
    var list = read(KEY.days, []);
    if (!Array.isArray(list) || !list.length) return;
    function dayDiff(dateStr) {
      var t = new Date(String(dateStr || '') + 'T00:00:00').getTime();
      if (isNaN(t)) return 0;
      var now = new Date();
      var today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      return Math.round((today - t) / 86400000);
    }
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var enriched = list.map(function (d, i) {
      var diff = dayDiff(d.date);
      return { raw: d, diff: diff, past: diff >= 0, color: d.color || ['#d08b80', '#d8b36a', '#7f9fc0', '#8fae9c', '#a493c9'][i % 5] };
    }).sort(function (a, b) { return Math.abs(a.diff) - Math.abs(b.diff); });
    var future = enriched.filter(function (x) { return !x.past; }).sort(function (a, b) { return a.diff - b.diff; });
    var past = enriched.filter(function (x) { return x.past; }).sort(function (a, b) { return b.diff - a.diff; });
    var hero = enriched.filter(function (x) { return x.raw.isPinned; })[0] || future[0] || past[0];

    document.getElementById('app-sub').textContent = list.length + ' 个日子 · 来自手机版倒数日';
    var hp = q('.dm-head p'); if (hp) hp.textContent = list.length + ' 个日子 · ' + future.length + ' 个在等';
    var sh = q('.dm-side-head span'); if (sh) sh.textContent = '共 ' + list.length + ' 个';
    var sf = q('.dm-side-foot span'); if (sf) sf.textContent = list.length + ' 个日子 · ' + list.filter(function (d) { return d.isPinned; }).length + ' 个置顶';
    var mf = q('.dm-main-foot span'); if (mf) mf.textContent = list.length + ' 个日子 · ' + list.filter(function (d) { return d.isPinned; }).length + ' 个置顶';
    var catCount = {};
    list.forEach(function (d) { var k = d.category || '未分类'; catCount[k] = (catCount[k] || 0) + 1; });
    var catsBox = q('.dm-cats');
    if (catsBox) {
      var cats = Object.keys(catCount);
      catsBox.innerHTML = '<a class="dm-cat active" href="#"><i class="dm-dot" style="background:rgba(237,233,225,.35)"></i><b>全部</b><em>' + list.length + '</em></a>' + cats.map(function (k, i) {
        return '<a class="dm-cat" href="#"><i class="dm-dot" style="background:' + ['#d08b80', '#d8b36a', '#7f9fc0', '#8fae9c', '#a493c9'][i % 5] + '"></i><b>' + esc(k) + '</b><em>' + catCount[k] + '</em></a>';
      }).join('') + '<a class="dm-cat add" href="#">＋ 新建分类</a>';
    }
    var allCat = q('.dm-cat em'); if (allCat) allCat.textContent = list.length;
    var filters = qa('.dm-filter');
    if (filters[0]) filters[0].innerHTML = '全部 <em>' + list.length + '</em>';

    if (hero) {
      var title = q('.dm-hero-title'); if (title) title.textContent = hero.raw.title || '未命名';
      var date = q('.dm-hero-date'); if (date) date.textContent = '起始 ' + (hero.raw.date || '');
      var quote = q('.dm-hero-quote'); if (quote) quote.textContent = hero.raw.customQuote || hero.raw.note || '';
      var count = q('.dm-hero-count b'); if (count) count.textContent = Math.abs(hero.diff);
      var prefix = q('.dm-hero-count span'); if (prefix) prefix.textContent = hero.past ? '已经' : '还有';
      var badge = q('.dm-hero-badge'); if (badge) badge.innerHTML = '<span class="dm-pin">' + (hero.raw.isPinned ? '置顶纪念' : '日子') + '</span><span><i></i>' + esc(hero.raw.category || '未分类') + '</span>';
      var faces = q('.dm-hero-faces span'); if (faces) faces.textContent = '来自手机版倒数日';
    }

    function row(x) {
      return '<a class="dm-row ' + (x.past ? 'past' : 'future') + '" href="#" style="--c:' + esc(x.color) + '"><div class="dm-row-main"><div class="dm-row-top"><b>' + esc(x.raw.title || '未命名') + '</b><span class="dm-row-cat">' + esc(x.raw.category || '未分类') + '</span></div><div class="dm-row-date">' + esc(x.raw.date || '') + '</div><div class="dm-row-note">' + esc(x.raw.note || '') + '</div></div><div class="dm-row-right"><span>' + (x.past ? '已经' : '还有') + '</span><b>' + Math.abs(x.diff) + '</b><em>天</em></div></a>';
    }
    var lists = qa('.dm-list');
    if (lists[0]) lists[0].innerHTML = future.map(row).join('') || '<div class="pc-live-empty"><b>还没有在等的日子</b><span>在手机版记一个</span></div>';
    if (lists[1]) lists[1].innerHTML = past.map(row).join('') || '<div class="pc-live-empty"><b>还没有已经过去的日子</b></div>';
    var secs = qa('.dm-sec-label');
    if (secs[0]) secs[0].innerHTML = '接下来 <b>' + future.length + ' 个</b>';
    if (secs[1]) secs[1].innerHTML = '已经 <b>' + past.length + ' 个</b>';
    var counts = qa('.dm-counts b');
    if (counts[0]) counts[0].textContent = past.length;
    if (counts[1]) counts[1].textContent = future.length;
    if (hero) {
      var dhead = q('.dm-detail-head'); if (dhead) dhead.innerHTML = '<span class="dm-badge">' + esc(hero.raw.category || '日子') + '</span><h3>' + esc(hero.raw.title || '未命名') + '</h3><p>目标日 ' + esc(hero.raw.date || '') + '</p>';
      var dcount = q('.dm-detail-count b'); if (dcount) dcount.textContent = Math.abs(hero.diff);
      var dprefix = q('.dm-detail-count span'); if (dprefix) dprefix.textContent = hero.past ? '已经' : '还有';
    }
  }
  function hydrateMusic() {
    var list = read(KEY.music, []);
    if (!Array.isArray(list) || !list.length) return;
    var c = activeChar();
    document.getElementById('app-sub').textContent = list.length + ' 首 · 来自手机版一起听';
    var tracks = qa('.mu-track');
    tracks.forEach(function (el, i) {
      var item = list[i];
      if (!item) { el.style.display = 'none'; return; }
      var b = el.querySelector('b'); var sp = el.querySelector('div span');
      if (b) b.textContent = item.title || item.name || '未命名';
      if (sp) sp.textContent = item.artist || item.singer || '手机版歌单';
    });
    var foot = q('.mu-side-foot span');
    if (foot) foot.textContent = list.length + ' 首 · 手机版歌单';
    var total = q('.mu-tabs .mu-tab em');
    if (total) total.textContent = list.length;
    var first = list[0];
    if (first) {
      var title = q('.mu-title'); if (title) title.textContent = first.title || first.name || '未命名';
      var sub = q('.mu-sub'); if (sub) sub.textContent = (first.artist || first.singer || '手机版歌单') + ' · ' + (c ? charName(c) : '') + ' & 末末';
      var crumb = q('.mu-crumb'); if (crumb) crumb.textContent = '一起听 / 现在在听 / ' + (first.title || '未命名');
      var mini = q('.mu-now-mini div b'); if (mini) mini.textContent = first.title || '未命名';
      var miniSub = q('.mu-now-mini div span'); if (miniSub) miniSub.textContent = first.artist || first.singer || '手机版歌单';
      var mainFoot = q('.mu-main-foot span'); if (mainFoot) mainFoot.textContent = list.length + ' 首 · 手机版歌单';
    }
  }

  function hydratePage() {
    var page = document.body.dataset.page || '';
    if (page === 'wechat') hydrateWechat();
    if (page === 'notes') renderNotes();
    if (page === 'gallery') hydrateGallery();
    if (page === 'world') hydrateWorld();
    if (page === 'forum') hydrateForum();
    if (page === 'avatars') hydrateAvatars();
    if (page === 'call') hydrateCall();
    if (page === 'say') hydrateSay();
    if (page === 'days') hydrateDays();
    if (page === 'music') hydrateMusic();
  }

  async function boot() {
    hydratePage();
    // 已经登录过跨设备同步：先拉云端快照，再用新数据重新铺一遍页面。
    try {
      if (window.SupabaseSync && window.SupabaseSync._state && window.SupabaseSync._state.session) {
        await window.SupabaseSync.pull({ force: true, noReload: true });
        hydratePage();
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
