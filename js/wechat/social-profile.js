(function () {
  'use strict';

  var FOLLOW_KEY = 'momo_ig_follow_';
  var currentId = '';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function chars() {
    try {
      if (typeof window.getCharacters === 'function') return window.getCharacters() || [];
    } catch (e) {}
    return [];
  }

  function findChar(id) {
    var list = chars();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) return list[i];
    }
    return null;
  }

  function avatarOf(c) {
    if (c && c.avatar) return c.avatar;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#e7ecf3"/><circle cx="60" cy="46" r="22" fill="#c6ceda"/><path d="M18 106c3-23 21-34 42-34s39 11 42 34" fill="#c6ceda"/></svg>'
    );
  }

  function isFollowing(id) {
    try {
      var v = localStorage.getItem(FOLLOW_KEY + id);
      return v === null ? true : v === '1';
    } catch (e) {}
    return true;
  }

  function setFollowing(id, on) {
    try { localStorage.setItem(FOLLOW_KEY + id, on ? '1' : '0'); } catch (e) {}
  }

  function profileHandle(c) {
    var raw = String(c.netName || c.handle || c.id || c.name || '').trim();
    raw = raw.replace(/^@+/, '').replace(/\s+/g, '_');
    return '@' + (raw || 'friend');
  }

  function todayLabel() {
    var d = new Date();
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function postCount(c) {
    var list = (window.appData && window.appData.moments) || [];
    var n = 0;
    for (var i = 0; i < list.length; i++) {
      var m = list[i] || {};
      if (String(m.authorName || '') === String(c.name || '')) n++;
    }
    return n;
  }

  function followerCount() {
    return chars().length;
  }

  function render(c) {
    if (!c) return;
    var avatarEl = document.getElementById('ig-profile-avatar');
    var activityAvatar = document.getElementById('ig-profile-activity-avatar');
    var src = avatarOf(c);
    if (avatarEl) avatarEl.src = src;
    if (activityAvatar) activityAvatar.src = src;

    var handleEl = document.getElementById('ig-profile-handle');
    if (handleEl) handleEl.textContent = profileHandle(c);

    var bioEl = document.getElementById('ig-profile-bio');
    if (bioEl) {
      var bio = String(c.intro || c.tag || '').trim();
      bioEl.textContent = bio;
      bioEl.style.display = bio ? 'block' : 'none';
    }

    var following = isFollowing(c.id);
    var postsEl = document.getElementById('ig-profile-posts');
    var followersEl = document.getElementById('ig-profile-followers');
    var followingEl = document.getElementById('ig-profile-following');
    if (postsEl) postsEl.textContent = String(postCount(c));
    if (followersEl) followersEl.textContent = String(followerCount());
    if (followingEl) followingEl.textContent = following ? '1' : '0';

    var btn = document.getElementById('ig-profile-follow-btn');
    if (btn) {
      btn.textContent = following ? 'Following ⌄' : 'Follow';
      btn.classList.toggle('ig-profile-btn--following', following);
    }

    var nameEl = document.getElementById('ig-profile-activity-name');
    var noteEl = document.getElementById('ig-profile-activity-note');
    var dateEl = document.getElementById('ig-profile-activity-date');
    if (nameEl) nameEl.textContent = c.name || '好友';
    if (noteEl) noteEl.textContent = '我拍了拍“' + (c.name || '好友') + '”';
    if (dateEl) dateEl.textContent = todayLabel();
  }

  window.openFriendProfile = function (id) {
    var c = findChar(id);
    if (!c) {
      if (typeof openWechatMain === 'function') openWechatMain('contacts');
      return;
    }
    currentId = c.id;
    var page = document.getElementById('page-friend-profile');
    if (page && window.isIgShellActive && window.isIgShellActive()) {
      page.setAttribute('data-shell-skin', '1');
      page.setAttribute('data-shell-variant', 'ig');
    }
    render(c);
    if (typeof openPage === 'function') openPage('page-friend-profile');
    if (typeof window.syncIgShellChrome === 'function') window.syncIgShellChrome();
  };

  window.openContactCard = function (id) {
    if (window.isIgShellActive && window.isIgShellActive()) {
      window.openFriendProfile(id);
      return;
    }
    if (typeof openCharacterEditor === 'function') openCharacterEditor(id);
  };

  window.igToggleFollow = function () {
    var c = findChar(currentId);
    if (!c) return;
    var on = !isFollowing(c.id);
    setFollowing(c.id, on);
    render(c);
  };

  window.igMessageProfileCharacter = function () {
    var c = findChar(currentId);
    if (!c) return;
    if (typeof window.openFriendChat === 'function') window.openFriendChat(c.id);
    else if (typeof openCharacterEditor === 'function') openCharacterEditor(c.id);
  };

  window.igEditProfileCharacter = function () {
    var c = findChar(currentId);
    if (!c) return;
    if (typeof openCharacterEditor === 'function') openCharacterEditor(c.id);
  };

  window.igSyncMomentsProfile = function () {
    var bio = document.getElementById('ig-moments-bio');
    if (!bio) return;
    var text = '';
    try { text = (window.appData && window.appData.wechatMotto) || ''; } catch (e) {}
    bio.textContent = String(text || '').trim();
    bio.style.display = bio.textContent ? 'block' : 'none';
  };

  window.igSyncContactsFavorites = function () {
    var row = document.getElementById('ig-fav-row');
    if (!row) return;
    if (!(window.isIgShellActive && window.isIgShellActive())) {
      row.innerHTML = '';
      return;
    }
    var list = chars();
    var pinned = [];
    try { pinned = JSON.parse(localStorage.getItem('momo_wechat_pins') || '[]') || []; } catch (e) {}
    var first = null;
    for (var i = 0; i < pinned.length; i++) {
      first = list.filter(function (c) { return c.id === pinned[i]; })[0] || null;
      if (first) break;
    }
    if (!first) first = list[0] || null;
    var html = '';
    if (first) {
      html += '<div class="ig-fav-item">' +
        '<button type="button" class="ig-fav-avatar" onclick="window.openFriendProfile(\'' + esc(first.id) + '\')">' +
          '<img src="' + esc(avatarOf(first)) + '" alt="' + esc(first.name) + '" />' +
        '</button>' +
        '<div class="ig-fav-name">' + esc(first.name) + '</div>' +
      '</div>';
    }
    html += '<div class="ig-fav-add-wrap">' +
      '<button type="button" class="ig-fav-add" onclick="if(window.addCharacter) window.addCharacter()" aria-label="新建角色">＋</button>' +
    '</div>';
    row.innerHTML = html;
  };
})();
