/* ============================================================
   独立通话 App：iOS 电话三 tab + 联系人详情 + 液态玻璃
   依赖 js/wechat/call.js 的通话内核与现有角色/群组数据
   ============================================================ */
(function () {
  var state = {
    tab: 'calls',
    callFilter: 'all',
    callQuery: '',
    contactQuery: '',
    dial: '',
    detailKind: '',
    detailId: ''
  };
  var toastTimer = 0;

  function byId(id) { return document.getElementById(id); }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }
  function characters() {
    try { return (typeof window.getCharacters === 'function') ? (window.getCharacters() || []) : []; }
    catch (e) { return []; }
  }
  function groups() {
    try { return (typeof window.getGroups === 'function') ? (window.getGroups() || []) : []; }
    catch (e) { return []; }
  }
  function findChar(id) {
    var list = characters();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].id) === String(id)) return list[i];
    }
    return null;
  }
  function findGroup(id) {
    var list = groups();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].id) === String(id)) return list[i];
    }
    return null;
  }
  function charName(c) { return (c && (c.name || c.remark)) || '未命名角色'; }
  function charAvatarUrl(c) { return (c && (c.avatarData || c.avatar)) || ''; }
  function groupMembers(g) {
    if (!g) return [];
    var ids = Array.isArray(g.members) ? g.members : [];
    return ids.map(findChar).filter(Boolean);
  }
  function groupAvatarUrl(g) {
    if (!g) return '';
    if (g.avatar) return g.avatar;
    var members = groupMembers(g);
    return members.length ? charAvatarUrl(members[0]) : '';
  }
  function initial(name) {
    var s = String(name || '').trim();
    return s ? Array.from(s)[0] : '?';
  }
  function avatarHtml(name, url, cls, letterCls) {
    var klass = 'callapp-avatar' + (cls ? ' ' + cls : '');
    if (url) {
      return '<span class="' + klass + '"><img src="' + esc(url) + '" alt="" loading="lazy" /></span>';
    }
    return '<span class="' + klass + '"><span class="' + (letterCls || '') + '">' + esc(initial(name)) + '</span></span>';
  }
  function recordList() {
    try {
      var raw = JSON.parse(localStorage.getItem('momo_call_records_v1') || '{}');
      var list = Array.isArray(raw) ? raw : Object.keys(raw || {}).map(function (key) { return raw[key]; });
      return list.filter(function (r) { return r && r.id; }).sort(function (a, b) {
        return Number(b.startedAt || b.createdAt || 0) - Number(a.startedAt || a.createdAt || 0);
      });
    } catch (e) { return []; }
  }
  function getRecord(id) {
    var list = recordList();
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i];
    return null;
  }
  function formatDuration(ms) {
    var sec = Math.max(0, Math.round(Number(ms || 0) / 1000));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }
  function recordDate(ts) {
    var d = new Date(Number(ts || 0));
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var y = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var hh = d.getHours();
    var mm = d.getMinutes() < 10 ? '0' + d.getMinutes() : d.getMinutes();
    var hhText = hh < 10 ? '0' + hh : hh;
    if (day.getTime() === y.getTime()) return '今天 ' + hhText + ':' + mm;
    if (day.getTime() === y.getTime() - 86400000) return '昨天 ' + hhText + ':' + mm;
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function recordTitle(rec) {
    if (!rec) return '未知来电';
    if (rec.groupId) {
      var g = findGroup(rec.groupId);
      return rec.groupName || (g && g.name) || '群聊';
    }
    var c = findChar(rec.charId);
    return rec.charName || (c && c.name) || '未知联系人';
  }
  function recordAvatar(rec) {
    if (!rec) return avatarHtml('?', '', '');
    if (rec.groupId) {
      var g = findGroup(rec.groupId);
      return avatarHtml(recordTitle(rec), groupAvatarUrl(g), 'is-group');
    }
    var c = findChar(rec.charId);
    return avatarHtml(recordTitle(rec), c ? charAvatarUrl(c) : '', '');
  }
  function recordSub(rec) {
    var dir = rec.kind === 'video'
      ? (rec.direction === 'incoming' ? '视频呼入' : '视频呼出')
      : (rec.groupId
        ? '群聊通话'
        : (rec.direction === 'incoming' ? '呼入' : (rec.direction === 'outgoing' ? '呼出' : '通话')));
    var duration = Number(rec.duration || 0) > 1000 ? ' · ' + formatDuration(rec.duration) : '';
    return dir + ' · ' + recordDate(rec.startedAt || rec.createdAt) + duration;
  }
  function dialCode(c) {
    var custom = customNumber(c);
    if (custom) return custom;
    var s = String((c && c.id) || (c && c.name) || '');
    var h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return String(Math.abs(h) % 10000).padStart(4, '0');
  }
  function numberStore() {
    try {
      var raw = JSON.parse(localStorage.getItem('momo_call_dial_numbers_v1') || '{}');
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch (e) { return {}; }
  }
  function customNumber(c) {
    if (!c) return '';
    var map = numberStore();
    var value = map[String(c.id)];
    return value ? String(value) : '';
  }
  function numberDigits(c) {
    return dialCode(c).replace(/\D/g, '');
  }
  function cleanNumber(value) {
    return String(value == null ? '' : value)
      .replace(/[^\d+\-() ]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 20);
  }
  function saveNumberStore(map) {
    try { localStorage.setItem('momo_call_dial_numbers_v1', JSON.stringify(map)); return true; }
    catch (e) { return false; }
  }
  function matchesDial(raw) {
    var digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return [];
    var exact = [];
    var prefix = [];
    characters().forEach(function (c) {
      var code = numberDigits(c);
      if (code === digits) exact.push(c);
      else if (code.indexOf(digits) === 0) prefix.push(c);
    });
    return exact.concat(prefix);
  }
  function profileText(c) {
    if (!c) return '';
    var text = c.intro || c.persona || c.description || c.desc || '';
    return String(text || '').replace(/[#*_>`]/g, '').trim().slice(0, 600);
  }
  function toast(message) {
    var el = byId('callapp-toast');
    if (!el) return;
    el.textContent = String(message || '');
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 1800);
  }

  function updateHeader() {
    var title = byId('callapp-title');
    var action = byId('callapp-header-action');
    if (title) title.textContent = state.tab === 'calls' ? '通话' : (state.tab === 'contacts' ? '通讯录' : '拨号键盘');
    if (action) {
      action.textContent = state.tab === 'calls' ? '筛选' : (state.tab === 'contacts' ? '搜索' : '清空');
    }
    var tabs = document.querySelectorAll('.callapp-tab');
    tabs.forEach(function (el) {
      el.classList.toggle('is-active', el.getAttribute('data-tab') === state.tab);
    });
    var nav = document.getElementById('callapp-tabbar');
    var navIndex = ['calls', 'contacts', 'keypad'].indexOf(state.tab);
    if (nav && window.LiquidTextTabs && navIndex >= 0) window.LiquidTextTabs.sync(nav, navIndex);
    var panels = {
      calls: byId('callapp-panel-calls'),
      contacts: byId('callapp-panel-contacts'),
      keypad: byId('callapp-panel-keypad')
    };
    Object.keys(panels).forEach(function (key) {
      if (panels[key]) panels[key].classList.toggle('is-active', key === state.tab);
    });
  }

  function renderCalls() {
    var list = byId('callapp-call-list');
    var empty = byId('callapp-call-empty');
    var count = byId('callapp-calls-count');
    if (!list || !empty) return;
    var all = recordList();
    if (state.callFilter !== 'all') {
      all = all.filter(function (rec) {
        if (state.callFilter === 'outgoing') return rec.direction !== 'incoming';
        return rec.direction === 'incoming';
      });
    }
    var query = state.callQuery.trim().toLowerCase();
    if (query) {
      all = all.filter(function (rec) {
        return recordTitle(rec).toLowerCase().indexOf(query) >= 0;
      });
    }
    if (count) count.textContent = all.length + ' 条';
    if (!all.length) {
      list.innerHTML = '';
      list.hidden = true;
      empty.hidden = false;
      var titleEl = empty.querySelector('.callapp-empty-title');
      var copyEl = empty.querySelector('.callapp-empty-copy');
      if (state.callQuery) {
        if (titleEl) titleEl.textContent = '没有找到这通电话';
        if (copyEl) copyEl.textContent = '换个名字试试，或者去通讯录直接找人。';
      } else if (state.callFilter !== 'all') {
        if (titleEl) titleEl.textContent = state.callFilter === 'outgoing' ? '还没有呼出记录' : '还没有呼入记录';
        if (copyEl) copyEl.textContent = '切回全部，看看其他通话。';
      } else {
        if (titleEl) titleEl.textContent = '还没有通话记录';
        if (copyEl) copyEl.textContent = '去通讯录选一个人，打第一通电话。';
      }
      return;
    }
    empty.hidden = true;
    list.hidden = false;
    list.innerHTML = all.map(function (rec) {
      return '<div class="callapp-row" role="button" tabindex="0" onclick="CallApp.openRecord(\'' + esc(rec.id) + '\')">' +
        recordAvatar(rec) +
        '<div class="callapp-row-main"><div class="callapp-row-name">' + esc(recordTitle(rec)) + '</div>' +
        '<div class="callapp-row-sub">' + esc(recordSub(rec)) + '</div></div>' +
        '<span class="callapp-row-side">' + esc(recordDate(rec.startedAt || rec.createdAt).replace(/今天 |昨天 /, '')) + '</span>' +
        '<button type="button" class="callapp-row-call" aria-label="回拨" onclick="event.stopPropagation();CallApp.callRecord(\'' + esc(rec.id) + '\')">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>' +
        '</button></div>';
    }).join('');
  }

  function recentChars() {
    var ids = [];
    recordList().forEach(function (rec) {
      if (!rec.groupId && rec.charId && ids.indexOf(String(rec.charId)) < 0) ids.push(String(rec.charId));
    });
    var found = ids.map(findChar).filter(Boolean);
    if (found.length >= 4) return found.slice(0, 6);
    var rest = characters().filter(function (c) { return found.indexOf(c) < 0; });
    return found.concat(rest).slice(0, 6);
  }

  function renderContacts() {
    var body = byId('callapp-contacts-body');
    if (!body) return;
    var query = state.contactQuery.trim().toLowerCase();
    var chars = characters().filter(function (c) {
      if (!query) return true;
      return (charName(c) + ' ' + (c.tag || '') + ' ' + (c.intro || '')).toLowerCase().indexOf(query) >= 0;
    }).sort(function (a, b) { return charName(a).localeCompare(charName(b), 'zh-Hans-CN'); });
    var gs = groups().filter(function (g) {
      if (!query) return true;
      return String(g.name || '').toLowerCase().indexOf(query) >= 0;
    }).sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'zh-Hans-CN'); });
    var favorites = query ? [] : recentChars();
    var html = '';

    if (favorites.length) {
      html += '<div class="callapp-contact-section-title" style="padding-left:7px;margin-top:2px;">常用</div><div class="callapp-favorites">' +
        favorites.map(function (c) {
          return '<button type="button" class="callapp-fav" onclick="CallApp.openContact(\'' + esc(c.id) + '\')">' +
            avatarHtml(charName(c), charAvatarUrl(c), '') +
            '<span class="callapp-fav-name">' + esc(charName(c)) + '</span></button>';
        }).join('') + '</div>';
    }

    if (chars.length) {
      html += '<div class="callapp-contact-section"><div class="callapp-contact-section-title">角色</div><div class="callapp-contact-list">' +
        chars.map(function (c) {
          var saved = customNumber(c);
          var sub = saved || c.tag || (c.intro ? String(c.intro).slice(0, 30) : '');
          return '<div class="callapp-row" role="button" tabindex="0" onclick="CallApp.openContact(\'' + esc(c.id) + '\')">' +
            avatarHtml(charName(c), charAvatarUrl(c), '') +
            '<div class="callapp-row-main"><div class="callapp-row-name">' + esc(charName(c)) + '</div>' +
            (sub ? '<div class="callapp-row-sub">' + esc(sub) + '</div>' : '') + '</div>' +
            '<span class="callapp-chevron" aria-hidden="true"></span></div>';
        }).join('') + '</div></div>';
    }

    if (gs.length) {
      html += '<div class="callapp-contact-section"><div class="callapp-contact-section-title">群聊</div><div class="callapp-contact-list">' +
        gs.map(function (g) {
          var members = groupMembers(g);
          return '<div class="callapp-row" role="button" tabindex="0" onclick="CallApp.openGroup(\'' + esc(g.id) + '\')">' +
            avatarHtml(g.name || '群聊', groupAvatarUrl(g), 'is-group') +
            '<div class="callapp-row-main"><div class="callapp-row-name">' + esc(g.name || '群聊') + '</div>' +
            '<div class="callapp-row-sub">' + members.length + ' 位成员</div></div>' +
            '<span class="callapp-chevron" aria-hidden="true"></span></div>';
        }).join('') + '</div></div>';
    }

    if (!chars.length && !gs.length) {
      html = '<div class="callapp-empty" style="padding-top:56px;"><div class="callapp-empty-icon">👤</div>' +
        '<div class="callapp-empty-title">' + (query ? '没有找到联系人' : '通讯录还是空的') + '</div>' +
        '<div class="callapp-empty-copy">' + (query ? '换个名字试试。' : '先去微信创建一个角色，再回来打电话。') + '</div></div>';
    }
    body.innerHTML = html;
  }

  function renderDial() {
    var display = byId('callapp-dial-display');
    var match = byId('callapp-dial-match');
    if (!display || !match) return;
    var digits = state.dial;
    display.textContent = digits || '输入号码';
    display.classList.toggle('is-placeholder', !digits);
    display.classList.toggle('is-long', digits.length > 10);
    if (!digits) {
      match.innerHTML = '<span>输入号码后自动匹配联系人</span>';
      return;
    }
    var found = matchesDial(digits);
    if (!found.length) {
      match.innerHTML = '<span>没有匹配的号码</span>';
      return;
    }
    if (found.length > 1) {
      match.innerHTML = '<span>' + found.length + ' 个匹配 · 继续输入或去通讯录选人</span>';
      return;
    }
    var c = found[0];
    match.innerHTML = '<span class="callapp-dial-match-card">' +
      avatarHtml(charName(c), charAvatarUrl(c), '') +
      '<span class="callapp-dial-match-name">' + esc(charName(c)) + '</span></span>';
  }

  function renderDetail() {
    var wrap = byId('callapp-detail');
    var inner = byId('callapp-detail-inner');
    var title = byId('callapp-detail-title');
    if (!wrap || !inner) return;
    if (state.detailKind === 'contact') {
      var c = findChar(state.detailId);
      if (!c) { closeDetail(); return; }
      var name = charName(c);
      var tag = c.tag || c.relation || '';
      var profile = profileText(c);
      var code = dialCode(c);
      var savedNumber = customNumber(c);
      var editBtn = byId('callapp-detail-edit');
      if (editBtn) editBtn.textContent = '改号码';
      wrap.classList.remove('is-group');
      if (title) title.textContent = '联系人';
      inner.innerHTML =
        '<div class="callapp-detail-hero">' +
          '<div class="callapp-detail-avatar">' + (charAvatarUrl(c) ? '<img src="' + esc(charAvatarUrl(c)) + '" alt="" />' : esc(initial(name))) + '</div>' +
          '<div class="callapp-detail-name">' + esc(name) + '</div>' +
          (tag ? '<div class="callapp-detail-sub">' + esc(tag) + '</div>' : '') +
          '<div class="callapp-detail-tagrow"><span class="callapp-detail-chip">' + (savedNumber ? '号码 ' + esc(savedNumber) : '速拨 ' + esc(code)) + '</span>' +
          (c.tag ? '<span class="callapp-detail-chip">' + esc(c.tag) + '</span>' : '') + '</div>' +
        '</div>' +
        '<div class="callapp-detail-actions">' +
          '<button type="button" class="callapp-detail-action" onclick="CallApp.messageContact(\'' + esc(c.id) + '\')"><span class="callapp-detail-action-circle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.4a8.6 8.6 0 0 1-12.8 7.4L3 20l1.2-4.7A8.6 8.6 0 1 1 21 11.4z"></path></svg></span><span>发消息</span></button>' +
          '<button type="button" class="callapp-detail-action is-call" onclick="CallApp.callContact(\'' + esc(c.id) + '\')"><span class="callapp-detail-action-circle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path></svg></span><span>打电话</span></button>' +
          '<button type="button" class="callapp-detail-action" onclick="CallApp.videoContact(\'' + esc(c.id) + '\')"><span class="callapp-detail-action-circle"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="12" height="12" rx="2"></rect><path d="m15 10 5-3v10l-5-3"></path></svg></span><span>视频</span></button>' +
          '<button type="button" class="callapp-detail-action" onclick="CallApp.soft(\'更多操作还在路上\')"><span class="callapp-detail-action-circle"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.3"></circle><circle cx="12" cy="12" r="1.3"></circle><circle cx="19" cy="12" r="1.3"></circle></svg></span><span>更多</span></button>' +
        '</div>' +
        '<div class="callapp-detail-card"><div class="callapp-detail-card-title">备注</div><div class="callapp-detail-card-copy">' + esc(c.note || c.remark || '还没有备注。') + '</div></div>' +
        (profile ? '<div class="callapp-detail-card"><div class="callapp-detail-card-title">角色资料</div><div class="callapp-detail-card-copy">' + esc(profile) + '</div></div>' : '') +
        '<div class="callapp-detail-card"><div class="callapp-detail-card-title">通话号码</div>' +
          '<div class="callapp-number-editor">' +
            '<input class="callapp-number-input" id="callapp-number-input" type="tel" inputmode="tel" maxlength="20" autocomplete="off" spellcheck="false" value="' + esc(code) + '" placeholder="输入号码" onkeydown="if(event.key===\'Enter\'){event.preventDefault();CallApp.saveDialNumber(\'' + esc(c.id) + '\')}" />' +
            '<button type="button" class="callapp-number-save" onclick="CallApp.saveDialNumber(\'' + esc(c.id) + '\')">保存</button>' +
          '</div>' +
          '<div class="callapp-number-meta"><span>' + (savedNumber ? '已保存到本机' : '当前是默认分配的速拨号') + '</span>' +
            (savedNumber ? '<button type="button" class="callapp-number-reset" onclick="CallApp.resetDialNumber(\'' + esc(c.id) + '\')">恢复默认</button>' : '') +
          '</div>' +
          '<div class="callapp-detail-card-copy" style="margin-top:10px;">在拨号键盘输入 <b style="color:#fff;">' + esc(code) + '</b> 可以直接拨给 ' + esc(name) + '。</div>' +
        '</div>' +
        '<div class="callapp-detail-card">' +
          '<button type="button" class="callapp-detail-item" onclick="CallApp.messageContact(\'' + esc(c.id) + '\')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.4a8.6 8.6 0 0 1-12.8 7.4L3 20l1.2-4.7A8.6 8.6 0 1 1 21 11.4z"></path></svg><span>发送信息</span><b>打开微信聊天</b></button>' +
          '<div class="callapp-detail-divider"></div>' +
          '<button type="button" class="callapp-detail-item" onclick="CallApp.incomingContact(\'' + esc(c.id) + '\')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path></svg><span>让 TA 打电话过来</span><b>模拟来电</b></button>' +
        '</div>';
    } else if (state.detailKind === 'group') {
      var g = findGroup(state.detailId);
      if (!g) { closeDetail(); return; }
      var members = groupMembers(g);
      var groupEditBtn = byId('callapp-detail-edit');
      if (groupEditBtn) groupEditBtn.textContent = '编辑';
      wrap.classList.add('is-group');
      if (title) title.textContent = '群聊';
      inner.innerHTML =
        '<div class="callapp-detail-hero">' +
          '<div class="callapp-detail-avatar">' + (groupAvatarUrl(g) ? '<img src="' + esc(groupAvatarUrl(g)) + '" alt="" />' : esc(initial(g.name || '群'))) + '</div>' +
          '<div class="callapp-detail-name">' + esc(g.name || '群聊') + '</div>' +
          '<div class="callapp-detail-sub">' + members.length + ' 位可通话成员 · 群聊语音通话</div>' +
          '<div class="callapp-detail-tagrow"><span class="callapp-detail-chip">群聊</span><span class="callapp-detail-chip">' + members.length + ' 人</span></div>' +
        '</div>' +
        '<div class="callapp-detail-actions">' +
          '<button type="button" class="callapp-detail-action is-call" onclick="CallApp.groupCall(\'' + esc(g.id) + '\')"><span class="callapp-detail-action-circle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path></svg></span><span>群通话</span></button>' +
          '<button type="button" class="callapp-detail-action" onclick="CallApp.messageGroup(\'' + esc(g.id) + '\')"><span class="callapp-detail-action-circle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.4a8.6 8.6 0 0 1-12.8 7.4L3 20l1.2-4.7A8.6 8.6 0 1 1 21 11.4z"></path></svg></span><span>发消息</span></button>' +
          '<button type="button" class="callapp-detail-action" onclick="CallApp.soft(\'群视频还没接上\')"><span class="callapp-detail-action-circle"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="12" height="12" rx="2"></rect><path d="m15 10 5-3v10l-5-3"></path></svg></span><span>视频</span></button>' +
          '<button type="button" class="callapp-detail-action" onclick="CallApp.soft(\'更多操作还在路上\')"><span class="callapp-detail-action-circle"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.3"></circle><circle cx="12" cy="12" r="1.3"></circle><circle cx="19" cy="12" r="1.3"></circle></svg></span><span>更多</span></button>' +
        '</div>' +
        '<div class="callapp-detail-card"><div class="callapp-detail-card-title">成员 · 点头像看详情</div><div class="callapp-group-members">' +
          members.map(function (c) {
            return '<button type="button" class="callapp-group-member" onclick="CallApp.openContact(\'' + esc(c.id) + '\')">' +
              avatarHtml(charName(c), charAvatarUrl(c), '') +
              '<span>' + esc(charName(c)) + '</span></button>';
          }).join('') + '</div></div>' +
        '<button type="button" class="callapp-group-cta" onclick="CallApp.groupCall(\'' + esc(g.id) + '\')">选择成员发起群聊通话</button>';
    }
  }

  function openDetail() {
    var wrap = byId('callapp-detail');
    if (!wrap) return;
    renderDetail();
    wrap.classList.add('is-open');
    wrap.setAttribute('aria-hidden', 'false');
  }
  function closeDetail() {
    var wrap = byId('callapp-detail');
    if (!wrap) return;
    wrap.classList.remove('is-open');
    wrap.setAttribute('aria-hidden', 'true');
    state.detailKind = '';
    state.detailId = '';
  }

  function render() {
    if (!byId('page-call-app')) return;
    updateHeader();
    renderCalls();
    renderContacts();
    renderDial();
    if (state.detailKind && state.detailId) renderDetail();
  }

  function setTab(tab) {
    if (!tab) return;
    state.tab = tab;
    updateHeader();
    if (tab === 'keypad') renderDial();
  }
  function headerAction() {
    if (state.tab === 'calls') {
      state.callFilter = state.callFilter === 'all' ? 'outgoing' : (state.callFilter === 'outgoing' ? 'incoming' : 'all');
      renderCalls();
      toast(state.callFilter === 'all' ? '显示全部通话' : (state.callFilter === 'outgoing' ? '只看呼出' : '只看呼入'));
    } else if (state.tab === 'contacts') {
      focusSearch();
    } else {
      clearDial();
    }
  }
  function focusSearch() {
    if (state.tab === 'calls') {
      var input = byId('callapp-search-calls');
      if (input) input.focus();
    } else {
      state.tab = 'contacts';
      updateHeader();
      var ci = byId('callapp-search-contacts');
      if (ci) ci.focus();
    }
  }
  function searchCalls(value) { state.callQuery = String(value || ''); renderCalls(); }
  function searchContacts(value) { state.contactQuery = String(value || ''); renderContacts(); }

  function openContact(id) {
    if (!findChar(id)) { toast('这个联系人已经不在通讯录里了'); return; }
    state.detailKind = 'contact';
    state.detailId = String(id);
    openDetail();
  }
  function openGroup(id) {
    if (!findGroup(id)) { toast('这个群已经不存在了'); return; }
    state.detailKind = 'group';
    state.detailId = String(id);
    openDetail();
  }
  function backFromDetail() {
    closeDetail();
    render();
  }
  function detailEdit() {
    if (state.detailKind === 'contact') {
      var input = byId('callapp-number-input');
      if (input) {
        input.focus();
        input.select();
        input.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } else {
        toast('号码输入框还没准备好');
      }
    } else if (state.detailKind === 'group') {
      if (typeof window.openGroupTitleEditor === 'function') window.openGroupTitleEditor(state.detailId);
      else toast('群设置还没加载好');
    }
  }

  function callContact(id) {
    var c = findChar(id);
    if (!c) { toast('这个联系人已经不在通讯录里了'); return; }
    if (typeof window.openVoiceCallWithChar !== 'function' || !window.openVoiceCallWithChar(c.id, { fromCallApp: true })) {
      toast('通话还没准备好，刷新一下再试');
    }
  }
  function videoContact(id) {
    var c = findChar(id);
    if (!c) { toast('这个联系人已经不在通讯录里了'); return; }
    if (typeof window.openVideoCallWithChar !== 'function' || !window.openVideoCallWithChar(c.id, { fromCallApp: true })) {
      toast('视频通话还没准备好，刷新一下再试');
    }
  }
  function callGroup(id) {
    if (typeof window.openGroupCallPickerForGroup === 'function') {
      if (!window.openGroupCallPickerForGroup(id)) toast('这个群暂时不能发起通话');
    } else {
      toast('群通话还没准备好');
    }
  }
  function messageContact(id) {
    var c = findChar(id);
    if (!c) { toast('这个联系人已经不在通讯录里了'); return; }
    closeDetail();
    try {
      if (typeof window.setActiveCharacter === 'function') window.setActiveCharacter(c.id);
      setTimeout(function () {
        if (typeof window.openPage === 'function') window.openPage('page-chat');
      }, 30);
    } catch (e) { toast('打开聊天失败了'); }
  }
  function messageGroup(id) {
    closeDetail();
    try {
      if (typeof window.enterGroupChat === 'function') window.enterGroupChat(id);
      else if (typeof window.__momEnsurePage === 'function') {
        window.__momEnsurePage('page-chat', function () {
          if (typeof window.enterGroupChat === 'function') window.enterGroupChat(id);
          else toast('打开群聊失败了');
        });
      }
      else toast('打开群聊失败了');
    } catch (e) { toast('打开群聊失败了'); }
  }
  function incomingContact(id) {
    if (typeof window.openIncomingVoiceCallFromChar !== 'function' ||
        !window.openIncomingVoiceCallFromChar(id, { fromCallApp: true, reason: '想听听你的声音。' })) {
      toast('模拟来电还没准备好');
    }
  }
  function saveDialNumber(id) {
    var c = findChar(id);
    if (!c) { toast('这个联系人已经不在通讯录里了'); return; }
    var input = byId('callapp-number-input');
    if (!input) { toast('号码输入框还没准备好'); return; }
    var value = cleanNumber(input.value);
    var digits = value.replace(/\D/g, '');
    if (!value || digits.length < 3) {
      toast('号码至少要有 3 位数字');
      input.focus();
      return;
    }
    if (digits.length > 20 || value.length > 20) {
      toast('号码最多 20 位');
      input.focus();
      return;
    }
    if (value.indexOf('+') > 0) {
      toast('“+”只能放在号码开头');
      input.focus();
      return;
    }
    var map = numberStore();
    var duplicateName = '';
    characters().forEach(function (other) {
      if (String(other.id) === String(c.id) || duplicateName) return;
      if (numberDigits(other) === digits) duplicateName = charName(other);
    });
    if (duplicateName) {
      toast('这个号码已经存给 ' + duplicateName + ' 了，换一个');
      input.focus();
      return;
    }
    map[String(c.id)] = value;
    if (!saveNumberStore(map)) { toast('保存失败，本机存储不可用'); return; }
    input.value = value;
    renderDetail();
    renderContacts();
    renderDial();
    toast('号码已保存');
  }
  function resetDialNumber(id) {
    var c = findChar(id);
    if (!c) { toast('这个联系人已经不在通讯录里了'); return; }
    var map = numberStore();
    delete map[String(c.id)];
    if (!saveNumberStore(map)) { toast('恢复失败，本机存储不可用'); return; }
    renderDetail();
    renderContacts();
    renderDial();
    toast('已恢复默认速拨号');
  }
  function openRecord(id) {
    if (typeof window.openCallRecord === 'function') window.openCallRecord(id, { fromCallApp: true });
    else toast('通话记录还没准备好');
  }
  function callRecord(id) {
    var rec = getRecord(id);
    if (!rec) { toast('这通记录已经不在了'); return; }
    if (rec.groupId) {
      if (typeof window.openGroupVoiceCallForGroup === 'function') {
        if (!window.openGroupVoiceCallForGroup(rec.groupId, rec.memberIds, { fromCallApp: true })) toast('这个群暂时不能回拨');
      } else {
        toast('群通话还没准备好');
      }
      return;
    }
    var c = findChar(rec.charId);
    if (!c) {
      toast('这个联系人已经不在通讯录里了');
      return;
    }
    if (rec.kind === 'video') videoContact(c.id);
    else callContact(c.id);
  }

  function dial(key) {
    if (state.dial.length >= 20) return;
    state.dial += String(key);
    renderDial();
  }
  function clearDial() {
    state.dial = '';
    renderDial();
  }
  function backspaceDial() {
    state.dial = state.dial.slice(0, -1);
    renderDial();
  }
  function callDialed() {
    var found = matchesDial(state.dial);
    if (!state.dial) { toast('先输入一个号码'); return; }
    if (!found.length) { toast('没有找到这个号码'); return; }
    if (found.length > 1) {
      state.contactQuery = state.dial;
      var input = byId('callapp-search-contacts');
      if (input) input.value = state.dial;
      setTab('contacts');
      renderContacts();
      toast('有 ' + found.length + ' 个匹配，去通讯录里选一个');
      return;
    }
    callContact(found[0].id);
  }

  function goHome() {
    closeDetail();
    if (typeof window.openPage === 'function') window.openPage('page-home');
  }
  function soft(message) { toast(message); }

  window.callAppSoftAction = function (label) {
    var line = document.getElementById('call-incoming-line');
    var old = line ? line.textContent : '';
    if (line) {
      line.textContent = String(label) + '还没接上，先听电话。';
      setTimeout(function () { if (line) line.textContent = old || '正在呼叫，等待对方接听…'; }, 1600);
    }
  };

  window.CallApp = {
    render: render,
    setTab: setTab,
    headerAction: headerAction,
    goHome: goHome,
    focusSearch: focusSearch,
    searchCalls: searchCalls,
    searchContacts: searchContacts,
    openContact: openContact,
    openGroup: openGroup,
    backFromDetail: backFromDetail,
    detailEdit: detailEdit,
    callContact: callContact,
    videoContact: videoContact,
    callGroup: callGroup,
    messageContact: messageContact,
    messageGroup: messageGroup,
    incomingContact: incomingContact,
    saveDialNumber: saveDialNumber,
    resetDialNumber: resetDialNumber,
    getDialNumber: function (id) { var c = findChar(id); return c ? dialCode(c) : ''; },
    openRecord: openRecord,
    callRecord: callRecord,
    dial: dial,
    clearDial: clearDial,
    backspaceDial: backspaceDial,
    callDialed: callDialed,
    soft: soft,
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    dialCode: dialCode
  };

  window.addEventListener('momo:call-ended', function () {
    var page = byId('page-call-app');
    if (page && page.classList.contains('active')) {
      setTimeout(function () {
        renderCalls();
        renderContacts();
      }, 180);
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    var page = byId('page-call-app');
    if (page && page.classList.contains('active')) render();
  });

  var callBottomNav = byId('callapp-tabbar');
  if (callBottomNav && window.LiquidTextTabs) {
    window.LiquidTextTabs.attach(callBottomNav, {
      buttons: '.callapp-tab',
      activeIndex: 0,
      onChange: function (index) { setTab(['calls', 'contacts', 'keypad'][index] || 'calls'); }
    });
  }
})();
