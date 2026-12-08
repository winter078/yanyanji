/* PC 宽屏 · 亲密空间试点
   数据只走现有 IntimateSpaceStore / getCharacters / appData，不另建 mock。
   页面负责宽屏阅读、选择空间和“想对你说”留言；建空间/编辑仍在手机端。 */
(function () {
  'use strict';

  var root = document.getElementById('pc-intimate-root');
  if (!root) return;

  var body = document.getElementById('pc-intimate-body');
  var letterView = document.getElementById('pc-in-letter-view');
  var letterCard = document.getElementById('pc-in-letter-card');
  var toastEl = document.getElementById('pc-in-toast');
  var state = {
    currentId: '',
    currentLetterId: '',
    prevOverflow: '',
    toastTimer: 0
  };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initial(name) {
    var s = String(name || '?').trim();
    return s ? s.slice(0, 1) : '?';
  }

  function storage() {
    return window.IntimateSpaceStore;
  }

  function spaces() {
    try {
      var data = storage().read();
      return (data && Array.isArray(data.spaces)) ? data.spaces : [];
    } catch (e) { return []; }
  }

  function chars() {
    try {
      return (typeof window.getCharacters === 'function' ? (window.getCharacters() || []) : []);
    } catch (e) { return []; }
  }

  function charById(id) {
    return chars().filter(function (c) { return c && c.id === id; })[0] || null;
  }

  function me() {
    var app = window.appData || {};
    return {
      name: app.userNickname || '我',
      avatar: app.heroAvatar || app.userAvatar || app.momentsAvatar || ''
    };
  }

  function avatarTag(src, cls, name) {
    var s = String(src || '').trim();
    if (s) {
      return '<img class="' + cls + '" src="' + esc(s) + '" alt="' + esc(name || '') + '" onerror="this.style.visibility=\'hidden\'">';
    }
    return '<span class="' + cls + '" aria-label="' + esc(name || '') + '">' + esc(initial(name)) + '</span>';
  }

  function parseDate(value) {
    if (!value) return null;
    var d = new Date(String(value).length <= 10 ? String(value) + 'T00:00:00' : String(value));
    return isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(value, withYear) {
    var d = parseDate(value);
    if (!d) return '未设置';
    var md = String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
    return withYear === false ? md : d.getFullYear() + '.' + md;
  }

  function fmtDateTime(value) {
    var d = parseDate(value);
    if (!d) return '';
    var now = new Date();
    var hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
      return '今天 ' + hm;
    }
    return fmtDate(d) + ' ' + hm;
  }

  function sortedNotes(space) {
    return (space && Array.isArray(space.notes) ? space.notes : [])
      .slice()
      .sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
  }

  function sortedLetters(space) {
    return (space && Array.isArray(space.letters) ? space.letters : [])
      .slice()
      .sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
  }

  function themeAccent(space) {
    try {
      var t = storage().themeOf(space);
      return (t && t.accent) || 'var(--pc-accent)';
    } catch (e) { return 'var(--pc-accent)'; }
  }

  function themeSoft(space) {
    try {
      var t = storage().themeOf(space);
      return (t && t.soft) || 'var(--pc-accent-soft)';
    } catch (e) { return 'var(--pc-accent-soft)'; }
  }

  function typeLabel(space) {
    try {
      var meta = storage().meta.types[space.type] || storage().meta.types.custom;
      return (space.label || meta.label || '重要的人');
    } catch (e) { return space.label || '重要的人'; }
  }

  function typeName(space) {
    try {
      return storage().typeName(space);
    } catch (e) { return '自定义空间'; }
  }

  function displayName(space, char) {
    try {
      return storage().displayName(space, char);
    } catch (e) { return space.name || ('和' + (char && char.name || '你') + '的空间'); }
  }

  function daysInfo(space) {
    try { return storage().togetherInfo(space); }
    catch (e) { return { count: 0, future: false, label: '天' }; }
  }

  function anniversary(space) {
    try { return storage().nextAnniversary(space); }
    catch (e) { return null; }
  }

  function dailyQuestion(space) {
    try {
      var daily = space.daily || {};
      return storage().dailyQuestionAt(Number(daily.index) || 0);
    } catch (e) { return '今天想和 TA 说点什么？'; }
  }

  function currentSpace() {
    var list = spaces();
    return list.filter(function (s) { return s.id === state.currentId; })[0] || list[0] || null;
  }

  function pushSpace(space) {
    var saved = storage().save(space);
    if (!saved) {
      showToast('没有保存成功，可能是本地存储空间不够');
      return false;
    }
    return true;
  }

  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function toastSpaceCard(space, char) {
    var t = daysInfo(space);
    var accent = themeAccent(space);
    var soft = themeSoft(space);
    return '<button type="button" class="pc-in-space-item' + (space.id === state.currentId ? ' active' : '') + '"' +
      ' data-pc-action="select-space" data-id="' + esc(space.id) + '"' +
      ' style="--pc-accent:' + esc(accent) + ';--pc-accent-soft:' + esc(soft) + '">' +
      '<span class="pc-in-faces">' + avatarTag(char && char.avatar, 'pc-in-face-fallback', char && char.name) +
      avatarTag(me().avatar, 'pc-in-face-fallback pc-in-face-me', me().name) + '</span>' +
      '<span class="pc-in-space-copy"><b>' + esc(displayName(space, char)) + '</b>' +
      '<span>' + esc(typeLabel(space)) + ' · ' + esc(t.future ? t.label : ('第 ' + t.count + ' 天')) + '</span></span>' +
      '<span class="pc-in-space-count"><b>' + esc(t.count) + '</b><span>' + esc(t.future ? 'DAYS' : 'DAYS') + '</span></span>' +
      '</button>';
  }

  function renderEmpty() {
    body.innerHTML = '<div class="pc-in-empty">' +
      '<div class="pc-in-empty-mark">亲</div>' +
      '<h2>还没有亲密空间</h2>' +
      '<p>一个角色只能有一个空间。先在手机端选一个角色，给它一个名字和开始日期，这里就会读到你们真实的空间。</p>' +
      '<button type="button" class="pc-in-primary" data-pc-action="open-phone-create">去手机里建第一个空间</button>' +
      '</div>';
  }

  function recentItems(space, char) {
    var notes = sortedNotes(space);
    var letters = sortedLetters(space);
    var items = [];
    if (notes[0]) {
      items.push({
        tag: '想对你说',
        text: notes[0].text,
        meta: fmtDateTime(notes[0].createdAt) + ' · ' + me().name
      });
    }
    if (letters[0]) {
      items.push({
        tag: '信',
        text: '《' + (letters[0].title || '无题') + '》\n' + (letters[0].body || ''),
        meta: fmtDateTime(letters[0].createdAt) + ' · ' + (letters[0].from === 'char' ? (char && char.name || 'TA') : me().name)
      });
    }
    var daily = space.daily;
    if (daily && daily.answer) {
      items.push({
        tag: '每日一问',
        text: daily.answer,
        meta: (daily.answeredAt ? fmtDateTime(daily.answeredAt) : '今天') + ' · 你写的'
      });
    }
    return items.slice(0, 3);
  }

  function renderRecent(space, char) {
    var items = recentItems(space, char);
    if (!items.length) return '';
    return '<section class="pc-in-section">' +
      '<div class="pc-in-section-head"><h2>最近留下</h2><span>真实记录 · 不混入其他角色</span></div>' +
      '<div class="pc-in-recent">' + items.map(function (item) {
        return '<div class="pc-in-recent-card"><div class="tag"><i></i>' + esc(item.tag) + '</div>' +
          '<p>' + esc(item.text) + '</p><div class="meta">' + esc(item.meta) + '</div></div>';
      }).join('') + '</div></section>';
  }

  function renderNotes(space) {
    var notes = sortedNotes(space);
    var name = me().name;
    var list = notes.slice(0, 8).map(function (note) {
      return '<div class="pc-in-note">' + avatarTag(me().avatar, 'pc-in-note-avatar', name) +
        '<div class="pc-in-note-body"><div class="pc-in-note-meta"><b>' + esc(name) + '</b><span>' + esc(fmtDateTime(note.createdAt)) + '</span></div>' +
        '<p>' + esc(note.text) + '</p></div></div>';
    }).join('');
    if (!notes.length) {
      list = '<div class="pc-in-note-empty">这里还没有留言。写一句只留在这个空间里的话，刷新后它还在。</div>';
    }
    return '<section class="pc-in-section">' +
      '<div class="pc-in-section-head"><h2>想对你说</h2><span>' + notes.length + ' 条 · 只在这个空间可见</span></div>' +
      '<div class="pc-in-note-panel"><div class="pc-in-note-list">' + list + '</div>' +
      '<div class="pc-in-compose">' +
      '<textarea id="pc-in-note-input" maxlength="500" placeholder="想对 ' + esc((charById(space.charId) || {}).name || 'TA') + ' 说一句…"></textarea>' +
      '<div class="pc-in-compose-foot"><span>写下的内容会存进这个空间，刷新不丢。</span>' +
      '<button type="button" class="pc-in-primary" data-pc-action="add-note">留在空间里</button></div>' +
      '</div></div></section>';
  }

  function renderLetters(space, char) {
    var letters = sortedLetters(space);
    var html = '';
    if (letters.length) {
      html = '<div class="pc-in-letters">' + letters.slice(0, 6).map(function (letter) {
        var fromName = letter.from === 'char' ? (char && char.name || 'TA') : me().name;
        return '<button type="button" class="pc-in-letter" data-pc-action="open-letter" data-id="' + esc(letter.id) + '">' +
          '<div class="pc-in-letter-top"><span class="pc-in-letter-mark">' + (letter.from === 'char' ? '回' : '封') + '</span>' +
          (letter.unread ? '<span class="pc-in-letter-unread">未读</span>' : '') + '</div>' +
          '<h3>' + esc(letter.title || '无题') + '</h3>' +
          '<p>' + esc(letter.body || '') + '</p>' +
          '<div class="pc-in-letter-meta">' + esc(fromName) + ' · ' + esc(fmtDate(letter.createdAt)) + '</div></button>';
      }).join('') + '</div>';
    } else {
      html = '<div class="pc-in-panel pc-in-note-empty">还没有信。信件仍在手机端写，这里会读到同一份内容。</div>';
    }
    return '<section class="pc-in-section">' +
      '<div class="pc-in-section-head"><h2>信</h2><span>' + letters.length + ' 封 · 最多 4000 字</span></div>' + html + '</section>';
  }

  function renderDaily(space) {
    var daily = space.daily || {};
    var q = dailyQuestion(space);
    var answered = !!daily.answer;
    var charAnswer = daily.charAnswer || '';
    return '<section class="pc-in-daily">' +
      '<div class="pc-in-aside-head"><h2>今天的一问</h2><span>' + (daily.date ? esc(fmtDate(daily.date, false)) : '今天') + '</span></div>' +
      '<p class="pc-in-question">' + esc(q) + '</p>' +
      (answered
        ? '<div class="pc-in-answer"><div class="pc-in-answer-label">你写的</div><p>' + esc(daily.answer) + '</p></div>'
        : '<div class="pc-in-answer"><div class="pc-in-answer-label">还没回答</div><p>这一题还在等你。回手机端答一句，TA 会收到。</p></div>') +
      (charAnswer
        ? '<div class="pc-in-answer char"><div class="pc-in-answer-label">' + esc((charById(space.charId) || {}).name || 'TA') + ' 回的</div><p>' + esc(charAnswer) + '</p></div>'
        : '') +
      '<div class="pc-in-daily-foot"><span>' + (answered ? '已回答' : '待回答') + '</span><em data-pc-action="open-phone-answer">' + (answered ? '去手机端看下一题' : '去手机端回答') + ' ›</em></div>' +
      '</section>';
  }

  function renderInfo(space, char) {
    var t = daysInfo(space);
    var ann = anniversary(space);
    var notesCount = sortedNotes(space).length;
    var lettersCount = sortedLetters(space).length;
    return '<section class="pc-in-panel pc-in-info">' +
      '<div class="pc-in-aside-head"><h2>这个空间</h2><span>' + esc(typeName(space)) + '</span></div>' +
      '<div class="pc-in-info-rows">' +
      '<div class="pc-in-info-row"><span>关系称呼</span><b>' + esc(typeLabel(space)) + '</b></div>' +
      '<div class="pc-in-info-row"><span>角色</span><b>' + esc(char && char.name || '角色已不存在') + '</b></div>' +
      '<div class="pc-in-info-row"><span>开始日期</span><b>' + esc(fmtDate(space.startDate)) + '</b></div>' +
      '<div class="pc-in-info-row"><span>' + (t.future ? '还有' : '已经') + '</span><b>' + t.count + (t.future ? ' 天开始' : ' 天') + '</b></div>' +
      (ann ? '<div class="pc-in-info-row"><span>下一次周年</span><b>' + esc(fmtDate(ann.date)) + ' · ' + ann.days + ' 天后</b></div>' : '') +
      '<div class="pc-in-info-row"><span>留言 / 信</span><b>' + notesCount + ' 条 / ' + lettersCount + ' 封</b></div>' +
      '</div></section>' +
      '<section class="pc-in-panel pc-in-aside-note">空间内容来自本机存储。跨设备是否同步，仍按小手机的备份设置走；这一页不做额外上传。</section>';
  }

  function renderMain(space, char) {
    var t = daysInfo(space);
    var ann = anniversary(space);
    var name = me().name;
    var charName = char && char.name || '角色';
    var themeLabel = '';
    try {
      var theme = storage().meta.themes[space.theme] || {};
      themeLabel = theme.accent ? (' · 主题 ' + String(space.theme || '')) : '';
    } catch (e) {}
    return '<div class="pc-in-crumb">小手机 / 亲密空间 / <b>' + esc(displayName(space, char)) + '</b></div>' +
      '<div class="pc-in-title-row"><div class="pc-in-title-copy">' +
      '<div class="pc-in-kicker"><i></i>INTIMATE SPACE</div>' +
      '<h1>' + esc(displayName(space, char)) + '</h1>' +
      '<p>' + esc(typeName(space)) + ' · ' + esc(typeLabel(space)) + ' · 始于 ' + esc(fmtDate(space.startDate)) + '</p></div>' +
      '<button type="button" class="pc-in-ghost-btn" data-pc-action="open-phone-edit">在手机上管理</button></div>' +
      '<section class="pc-in-hero" style="--pc-accent:' + esc(themeAccent(space)) + ';--pc-accent-soft:' + esc(themeSoft(space)) + '">' +
      '<div class="pc-in-hero-top"><div class="pc-in-hero-faces">' +
      avatarTag(char && char.avatar, 'pc-in-face-fallback', charName) +
      avatarTag(me().avatar, 'pc-in-face-fallback pc-in-face-me', name) + '</div>' +
      '<div class="pc-in-hero-copy"><div class="pc-in-hero-kind">' + esc(typeName(space)) + '</div>' +
      '<h2>' + esc(name + ' × ' + charName) + '</h2>' +
      '<p>' + esc(t.future ? ('还有 ' + t.count + ' 天开始') : ('一起走过 ' + t.count + ' 天')) + '</p></div></div>' +
      '<div class="pc-in-hero-number"><b>' + esc(t.count) + '</b><span>DAYS TOGETHER</span></div>' +
      '<div class="pc-in-hero-foot"><span>' + (ann ? ('距离第 ' + ann.years + ' 年还有 <b>' + ann.days + ' 天</b>') : '还没有设置开始日期') + '</span>' +
      '<span>下一次周年 ' + esc(ann ? fmtDate(ann.date) : '—') + '</span></div></section>' +
      renderRecent(space, char) +
      renderNotes(space) +
      renderLetters(space, char);
  }

  function render() {
    if (root.hidden) return;
    var list = spaces();
    if (!list.length) { renderEmpty(); return; }
    if (!state.currentId || !list.some(function (s) { return s.id === state.currentId; })) {
      state.currentId = list[0].id;
    }
    var space = list.filter(function (s) { return s.id === state.currentId; })[0] || list[0];
    var char = charById(space.charId);
    var t = daysInfo(space);
    var left = '<aside class="pc-in-side"><div class="pc-in-side-head"><h2>空间</h2><span>' + list.length + ' 个</span></div>' +
      '<div class="pc-in-panel"><div class="pc-in-space-list">' + list.map(function (s) { return toastSpaceCard(s, charById(s.charId)); }).join('') + '</div>' +
      '<div class="pc-in-side-foot"><b>一个角色，一个空间。</b><p>空间里的留言、信和每日一问，只属于这段关系，不会串到其他角色。</p></div></div></aside>';
    body.innerHTML = left + '<main class="pc-in-main">' + renderMain(space, char) + '</main>' +
      '<aside class="pc-in-aside">' + renderDaily(space) + renderInfo(space, char) + '</aside>';
  }

  function selectSpace(id) {
    if (!id || id === state.currentId) return;
    state.currentId = id;
    try {
      var url = new URL(location.href);
      url.searchParams.set('pc', 'intimate');
      url.searchParams.set('space', id);
      history.replaceState(null, '', url.toString());
    } catch (e) {}
    render();
    try { root.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }

  function addNote() {
    var space = currentSpace();
    if (!space) return;
    var input = document.getElementById('pc-in-note-input');
    if (!input) return;
    var text = String(input.value || '').replace(/\s+$/g, '');
    if (!text.trim()) { showToast('先写一句再留'); input.focus(); return; }
    var now = new Date().toISOString();
    if (!Array.isArray(space.notes)) space.notes = [];
    space.notes.push({
      id: 'pc_note_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      text: text.slice(0, 500),
      createdAt: now
    });
    if (!pushSpace(space)) return;
    showToast('已经留在空间里');
    render();
  }

  function openLetter(id) {
    var space = currentSpace();
    if (!space) return;
    var letter = sortedLetters(space).filter(function (l) { return l.id === id; })[0];
    if (!letter) return;
    var char = charById(space.charId);
    state.currentLetterId = id;
    var fromName = letter.from === 'char' ? (char && char.name || 'TA') : me().name;
    letterCard.innerHTML = '<button type="button" class="pc-in-letter-close" data-pc-action="close-letter" aria-label="关闭">×</button>' +
      '<div class="meta">' + esc(fmtDate(letter.createdAt)) + ' · ' + esc(fromName) + (letter.from === 'char' ? ' 的回信' : ' 写的') + '</div>' +
      '<h2>' + esc(letter.title || '无题') + '</h2>' +
      '<div class="pc-in-letter-body">' + esc(letter.body || '') + '</div>' +
      '<div class="pc-in-letter-sign">' + esc(fromName) + ' 写</div>';
    letterView.hidden = false;
  }

  function closeLetter() {
    state.currentLetterId = '';
    letterView.hidden = true;
    letterCard.innerHTML = '';
  }

  function openPhoneEditor(mode) {
    var space = currentSpace();
    var id = space ? space.id : '';
    close();
    setTimeout(function () {
      try {
        if (typeof window.openPage === 'function') window.openPage('page-intimate-space');
        // openPage 会在进入页面后再跑一次 onOpen（默认回到列表），
        // 等它跑完再打开详情/新建，否则刚打开的详情会被列表覆盖。
        setTimeout(function () {
          try {
            if (mode === 'create' || !id) {
              if (window.IntimateSpaceApp && typeof window.IntimateSpaceApp.openCreate === 'function') window.IntimateSpaceApp.openCreate();
            } else if (window.IntimateSpaceApp && typeof window.IntimateSpaceApp.openSpace === 'function') {
              window.IntimateSpaceApp.openSpace(id);
            }
          } catch (e) {}
        }, 340);
      } catch (e) {}
    }, 160);
  }

  function open() {
    if (!root.hidden) { render(); return; }
    state.prevOverflow = document.body.style.overflow || '';
    document.body.style.overflow = 'hidden';
    root.hidden = false;
    try {
      var url = new URL(location.href);
      url.searchParams.set('pc', 'intimate');
      if (state.currentId) url.searchParams.set('space', state.currentId);
      history.replaceState(null, '', url.toString());
    } catch (e) {}
    refreshCharacters();
    render();
    try { root.scrollTop = 0; } catch (e) {}
  }

  function close() {
    if (root.hidden) return;
    root.hidden = true;
    closeLetter();
    document.body.style.overflow = state.prevOverflow || '';
    try {
      var url = new URL(location.href);
      url.searchParams.delete('pc');
      url.searchParams.delete('space');
      history.replaceState(null, '', url.pathname + url.hash);
    } catch (e) {}
  }

  function refreshCharacters() {
    try {
      if (typeof window.momoReloadCharactersFromStorage === 'function') window.momoReloadCharactersFromStorage();
    } catch (e) {}
  }

  root.addEventListener('click', function (e) {
    var actionEl = e.target.closest ? e.target.closest('[data-pc-action]') : null;
    if (!actionEl) return;
    var action = actionEl.getAttribute('data-pc-action');
    if (action === 'select-space') {
      e.preventDefault();
      selectSpace(actionEl.getAttribute('data-id'));
    } else if (action === 'add-note') {
      e.preventDefault();
      addNote();
    } else if (action === 'open-letter') {
      e.preventDefault();
      openLetter(actionEl.getAttribute('data-id'));
    } else if (action === 'close-letter') {
      e.preventDefault();
      closeLetter();
    } else if (action === 'open-phone-edit') {
      e.preventDefault();
      openPhoneEditor('edit');
    } else if (action === 'open-phone-create') {
      e.preventDefault();
      openPhoneEditor('create');
    } else if (action === 'open-phone-answer') {
      e.preventDefault();
      openPhoneEditor('edit');
    }
  });

  letterView.addEventListener('click', function (e) {
    if (e.target === letterView) closeLetter();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !letterView.hidden) closeLetter();
  });

  window.PCIntimate = {
    open: open,
    close: close,
    render: render,
    isOpen: function () { return !root.hidden; }
  };

  function bootFromRoute() {
    var params = new URLSearchParams(location.search);
    if (params.get('pc') !== 'intimate') return;
    state.currentId = params.get('space') || '';
    open();
  }

  function boot() {
    var ready = window.momoOverflowReady;
    if (ready && typeof ready.then === 'function') {
      ready.then(function () {
        refreshCharacters();
        bootFromRoute();
      }).catch(function () { bootFromRoute(); });
    } else {
      bootFromRoute();
    }
    setTimeout(function () {
      if (!root.hidden) return;
      var params = new URLSearchParams(location.search);
      if (params.get('pc') === 'intimate') { state.currentId = params.get('space') || ''; open(); }
    }, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
