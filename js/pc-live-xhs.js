/* 小紫书电脑版：读取手机版 momo_xhs_v1，把用户发过的笔记、个人资料接到宽屏。 */
(function () {
  'use strict';
  var KEY = 'momo_xhs_v1';
  function read() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (!s || !Array.isArray(s.notes)) return { notes: [], profile: {}, liked: {}, collected: {} };
      return s;
    } catch (e) { return { notes: [], profile: {}, liked: {}, collected: {} }; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function initial(name) { var s = String(name || '?').trim(); return s ? Array.from(s)[0] : '?'; }
  function timeText(ts) {
    var d = new Date(Number(ts) || 0); if (isNaN(d.getTime())) return '';
    var now = Date.now(); var diff = Math.max(0, now - d.getTime());
    if (diff < 3600e3) return Math.max(1, Math.round(diff / 60000)) + ' 分钟前';
    if (diff < 86400e3) return Math.round(diff / 3600e3) + ' 小时前';
    if (diff < 7 * 86400e3) return Math.round(diff / 86400e3) + ' 天前';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function fmtCount(n) {
    n = Number(n || 0);
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  }
  function noteImage(n) { return n && Array.isArray(n.images) && n.images[0] ? n.images[0] : ''; }
  function noteAuthor(n, profile) {
    if (n && n.author && n.author.isMe) return profile.name || '我';
    return (n && n.author && n.author.name) || '有人';
  }
  function noteColor(n) { return (n && n.author && n.author.color) || '#8b7773'; }
  function noteTag(n) {
    if (n && Array.isArray(n.tags) && n.tags.length) return String(n.tags[0]).replace(/^#/, '');
    if (n && n.category) return n.category;
    return '笔记';
  }
  function heartSvg() {
    return '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.3-7.5-9.4A3.6 3.6 0 0 1 12 7a3.6 3.6 0 0 1 7.5 3.6C19.5 15.7 12 20 12 20z"/></svg>';
  }
  function card(n, profile, idx) {
    var img = noteImage(n);
    var ratio = Number(n.ratio || 1);
    var shape = ratio >= 1.15 ? 'h1' : ratio >= 0.95 ? 'h2' : ratio >= 0.82 ? 'h3' : 'h4';
    var author = noteAuthor(n, profile);
    return '<article class="note" data-note-id="' + esc(n.id) + '">' +
      '<div class="thumb ' + shape + '">' + (img ? '<img src="' + esc(img) + '" alt="">' : '<div class="thumb-empty"></div>') + '<span class="tag">' + esc(noteTag(n)) + '</span>' + (n.bgm ? '<span class="video"><i></i>♪</span>' : '') + '</div>' +
      '<div class="note-title">' + esc(n.title || '无标题') + '</div>' +
      '<div class="note-foot"><span class="av" style="--av:' + esc(noteColor(n)) + '">' + esc(initial(author)) + '</span><span class="name">' + esc(author) + '</span><span class="like">' + heartSvg() + fmtCount(n.likes) + '</span></div>' +
      '</article>';
  }
  function empty(text, sub) { return '<div class="pc-xhs-empty"><b>' + esc(text) + '</b><span>' + esc(sub) + '</span></div>'; }

  function renderFeed(state) {
    var feed = q('.feed');
    var notes = state.notes.slice().sort(function (a, b) { return Number(b.createdAt || 0) - Number(a.createdAt || 0); });
    if (!feed) return;
    if (!notes.length) { feed.innerHTML = empty('小紫书还没有笔记', '在手机版发一条，这里就会出现'); return; }
    var cols = [[], [], [], [], []];
    notes.forEach(function (n, i) { cols[i % 5].push(n); });
    feed.innerHTML = cols.map(function (col) {
      return '<div class="col">' + col.map(function (n, i) { return card(n, state.profile || {}, i); }).join('') + '</div>';
    }).join('');
  }

  function renderProfile(state) {
    var profile = state.profile || {};
    var own = state.notes.filter(function (n) { return n.author && n.author.isMe; }).sort(function (a, b) { return Number(b.createdAt || 0) - Number(a.createdAt || 0); });
    var name = profile.name || '我';
    var handle = profile.handle || '@momo';
    var bio = profile.bio || '';
    var h1 = q('.profile-name-row h1'); if (h1) h1.textContent = name;
    var ph = q('.profile-handle'); if (ph) ph.innerHTML = '小紫书号：' + esc(handle) + ph.innerHTML.replace(/^[^<]*/, '');
    var pb = q('.profile-bio'); if (pb) pb.textContent = bio || '还没有写简介';
    var avatar = q('.profile-avatar'); if (avatar && profile.avatar) avatar.style.backgroundImage = 'url("' + String(profile.avatar).replace(/"/g, '\\"') + '")';
    var notesTab = q('.profile-tabs a b'); if (notesTab) notesTab.textContent = own.length;
    var stats = qa('.profile-stats .stat b');
    if (stats[0]) stats[0].textContent = own.length;
    if (stats[1]) stats[1].textContent = fmtCount(own.reduce(function (s, n) { return s + Number(n.likes || 0); }, 0));
    if (stats[2]) stats[2].textContent = fmtCount(own.reduce(function (s, n) { return s + Number(n.likes || 0) + Number(n.collects || 0); }, 0));
    var grid = q('.profile-grid');
    if (grid) {
      if (!own.length) grid.innerHTML = empty('还没有发过笔记', '手机版发布的笔记会出现在这里');
      else grid.innerHTML = own.slice(0, 18).map(function (n) {
        var img = noteImage(n);
        var author = noteAuthor(n, profile);
        return '<article class="pnote" data-note-id="' + esc(n.id) + '"><div class="thumb">' + (img ? '<img src="' + esc(img) + '" alt="">' : '') + '<span class="tag">' + esc(noteTag(n)) + '</span></div><div class="note-title">' + esc(n.title || '无标题') + '</div><div class="note-foot"><span class="av" style="--av:' + esc(noteColor(n)) + '">' + esc(initial(author)) + '</span><span class="name">' + esc(author) + '</span><span class="like">' + heartSvg() + fmtCount(n.likes) + '</span></div></article>';
      }).join('');
    }
  }

  function renderDetail(state) {
    var id = new URLSearchParams(location.search).get('id');
    var n = state.notes.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!n) n = state.notes[0];
    if (!n) return;
    var img = noteImage(n);
    var author = noteAuthor(n, state.profile || {});
    var media = q('.note-media img'); if (media && img) media.src = img;
    var tag = q('.note-media .media-tag'); if (tag) tag.textContent = noteTag(n);
    var pages = q('.note-media .media-page'); if (pages) pages.textContent = '1 / ' + Math.max(1, (n.images || []).length);
    var title = q('.note-title-main'); if (title) title.textContent = n.title || '无标题';
    var body = q('.note-body');
    if (body) body.innerHTML = String(n.content || '').split(/\n+/).filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') || '<p>（没有正文）</p>';
    var pa = q('.panel-author b'); if (pa) pa.textContent = author;
    var ph = q('.panel-author span'); if (ph) ph.textContent = '小紫书号：' + ((state.profile && state.profile.handle) || '@momo') + ' · ' + timeText(n.createdAt);
    var pv = q('.panel-avatar'); if (pv && n.author && n.author.avatar) pv.src = n.author.avatar;
    var acts = qa('.note-bottom .act');
    if (acts[0]) acts[0].innerHTML = heartSvg() + fmtCount(n.likes);
    if (acts[1]) acts[1].innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>' + fmtCount(n.collects);
    if (acts[2]) acts[2].innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H9l-4 3V6a1 1 0 0 1 1-1z"/></svg>' + fmtCount((n.comments || []).length);
    var comments = q('.note-comments');
    if (comments && Array.isArray(n.comments) && n.comments.length) {
      comments.innerHTML = '<div class="comments-head">共 ' + n.comments.length + ' 条评论</div>' + n.comments.map(function (c) {
        return '<div class="comment"><span class="c-avatar">' + esc(initial(c.name || '有')) + '</span><div><div class="c-name">' + esc(c.name || '有人') + '<span class="c-time">' + esc(c.time || '') + '</span></div><div class="c-text">' + esc(c.text || '') + '</div></div></div>';
      }).join('');
    }
  }

  var state = read();
  function hydratePage() {
    renderFeed(state);
    renderProfile(state);
    if (document.body.dataset.view === 'note') renderDetail(state);
  }

  async function boot() {
    hydratePage();
    try {
      if (window.SupabaseSync && window.SupabaseSync._state && window.SupabaseSync._state.session) {
        await window.SupabaseSync.pull({ force: true, noReload: true });
        state = read();
        hydratePage();
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  // 点卡片进详情，把笔记 id 带过去；不再打开写死的示例。
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('.note, .pnote');
    if (!el) return;
    e.preventDefault();
    var id = el.getAttribute('data-note-id');
    if (id) location.href = '?view=note&id=' + encodeURIComponent(id);
  });
})();
