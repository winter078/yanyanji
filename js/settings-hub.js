/* 全局设置：首页直接列具体设置项，点一行就进对应编辑页
   不复制控件，所有原 id / 函数保持不变。 */
(function () {
  "use strict";

  if (window.__settingsHubLayouted) return;
  window.__settingsHubLayouted = true;

  var ITEMS = [
    {
      key: "api",
      section: "API 与模型",
      title: "API 预设与连接",
      subtitle: "预设 · 地址 · Key · 主聊天模型 · 线路体检",
      search: "API 连接 基础地址 Key 主聊天模型 预设 体检 中转 线路 截断 速度",
      indices: [0, 1, 2, 3, 12, 19],
      action: "保存"
    },
    {
      key: "vision",
      section: "API 与模型",
      title: "识图 API",
      subtitle: "识图专属模型",
      search: "识图 看图 图片理解 视觉模型",
      indices: [4]
    },
    {
      key: "reader",
      section: "API 与模型",
      title: "阅读 API",
      subtitle: "阅读伴读专属模型",
      search: "阅读 伴读 读书 文档",
      indices: [5]
    },
    {
      key: "routing",
      section: "API 与模型",
      title: "功能路由",
      subtitle: "记忆 / 游戏 / 游戏生图用哪条线路",
      search: "路由 记忆总结 游戏 猜词 游戏生图 生图 功能分配",
      indices: [6]
    },
    {
      key: "image",
      section: "生成与内容",
      title: "生图 API",
      subtitle: "图像生成独立线路",
      search: "生图 图像生成 画图 绘图",
      indices: [7]
    },
    {
      key: "voice",
      section: "生成与内容",
      title: "角色语音",
      subtitle: "语音生成 · 音色复刻",
      search: "语音 语音API 语音生成 TTS 音色 说话",
      indices: [8]
    },
    {
      key: "web-search",
      section: "生成与内容",
      title: "联网搜索",
      subtitle: "网页搜索与资料",
      search: "联网 搜索 Tavily 网页 查资料",
      indices: [9]
    },
    {
      key: "xhs-parse",
      section: "生成与内容",
      title: "内容平台解析",
      subtitle: "小红书 / 抖音 / 推特",
      search: "小红书 抖音 推特 内容平台 解析 链接",
      indices: [10]
    },
    {
      key: "weather",
      section: "环境与通知",
      title: "天气与位置",
      subtitle: "角色知道你那边的天气",
      search: "天气 位置 城市 和风 下雨",
      indices: [11]
    },
    {
      key: "push",
      section: "环境与通知",
      title: "锁屏通知",
      subtitle: "主屏幕推送",
      search: "通知 推送 锁屏 主屏幕",
      indices: [15]
    },
    {
      key: "qq",
      section: "环境与通知",
      title: "QQ 接入",
      subtitle: "把角色接到 QQ 私聊",
      search: "QQ 机器人 中继 绑定 云端",
      indices: [17]
    },
    {
      key: "sync",
      section: "数据与备份",
      title: "跨设备同步",
      subtitle: "Supabase 云端 · 电脑 / 手机",
      search: "跨设备 同步 云端 Supabase 电脑 手机 角色 世界书 记忆",
      indices: []
    },
    {
      key: "storage",
      section: "数据与备份",
      title: "存储中心",
      subtitle: "占用 · 持久化保护",
      search: "存储 占用 空间 持久化",
      indices: [13]
    },
    {
      key: "token",
      section: "数据与备份",
      title: "用量控制台",
      subtitle: "token · 调用日志",
      search: "用量 token 调用 日志 报错",
      indices: [14]
    },
    {
      key: "backup",
      section: "数据与备份",
      title: "离线备份",
      subtitle: "导出 / 导入完整备份",
      search: "备份 导出 导入 恢复 文件",
      indices: [16]
    },
    {
      key: "clear",
      section: "数据与备份",
      title: "清空聊天与缓存",
      subtitle: "删除聊天记录和历史图片",
      search: "清空 删除 聊天记录 图片 缓存",
      indices: [18]
    }
  ];

  function profileData() {
    var a = window.appData || {};
    var hero = a.hero || {};
    var name = String(hero.userName || '').trim();
    var nick = String(a.userNickname || '').trim();
    if ((!name || name === 'user') && nick && nick !== 'user') name = nick;
    if (!name || name === 'user') name = '未设置名字';
    var avatar = String(a.heroAvatar || a.userAvatar || '').trim();
    try {
      avatar = avatar || localStorage.getItem('momo_hero_avatar') || localStorage.getItem('momo_user_avatar') || '';
    } catch (e) {}
    var subtitle = (nick && nick !== 'user' && nick !== name)
      ? '角色称呼：' + nick
      : '头像、名字与角色称呼';
    return { name: name, nick: nick, avatar: avatar, subtitle: subtitle };
  }

  function firstChar(name) {
    if (!name || name === '未设置名字' || name === 'user') return '我';
    try {
      return Array.from(name)[0] || '我';
    } catch (e) {
      return name.charAt(0) || '我';
    }
  }

  function paintProfileAvatar(img, initial, profile) {
    if (!img || !initial) return;
    initial.textContent = firstChar(profile.name);
    img.onerror = function () {
      img.style.display = 'none';
      initial.style.display = 'flex';
    };
    if (profile.avatar) {
      img.style.display = '';
      img.src = profile.avatar;
      initial.style.display = 'none';
    } else {
      img.removeAttribute('src');
      img.style.display = 'none';
      initial.style.display = 'flex';
    }
  }

  function paintProfileText(nameEl, subEl, profile) {
    if (nameEl) nameEl.textContent = profile.name;
    if (subEl) subEl.textContent = profile.subtitle;
  }

  function refreshProfileCard() {
    var profile = profileData();
    paintProfileText(
      document.getElementById('settings-profile-name'),
      document.getElementById('settings-profile-sub'),
      profile
    );
    paintProfileAvatar(
      document.getElementById('settings-profile-avatar-img'),
      document.getElementById('settings-profile-avatar-initial'),
      profile
    );
    paintProfileAvatar(
      document.getElementById('settings-profile-page-avatar'),
      document.getElementById('settings-profile-page-initial'),
      profile
    );
  }

  function fillProfileForm() {
    var profile = profileData();
    var nameInput = document.getElementById('settings-profile-name-input');
    var nickInput = document.getElementById('settings-profile-nick-input');
    if (nameInput) nameInput.value = profile.name === '未设置名字' ? '' : profile.name;
    if (nickInput) nickInput.value = profile.nick === 'user' ? '' : profile.nick;
    paintProfileText(
      document.getElementById('settings-profile-page-name'),
      null,
      profile
    );
  }

  function openSettingsProfile() {
    fillProfileForm();
    refreshProfileCard();
    if (typeof openPage === 'function') openPage('page-settings-profile');
  }

  function settingsSaveProfile() {
    var nameInput = document.getElementById('settings-profile-name-input');
    var nickInput = document.getElementById('settings-profile-nick-input');
    var name = (nameInput && nameInput.value || '').trim().slice(0, 20);
    var nick = (nickInput && nickInput.value || '').trim().slice(0, 20);
    if (!name) name = nick || 'user';
    if (!nick) nick = name;
    if (!window.appData) window.appData = {};
    if (!window.appData.hero) {
      window.appData.hero = (typeof normalizeHeroData === 'function')
        ? normalizeHeroData(null)
        : {};
    }
    window.appData.hero.userName = name;
    window.appData.hero.name = name;
    window.appData.userNickname = nick;
    try {
      localStorage.setItem('momo_hero_data', JSON.stringify(window.appData.hero));
      localStorage.setItem('momo_user_nick', nick);
    } catch (e) {}
    if (typeof syncMeProfileUI === 'function') syncMeProfileUI();
    refreshProfileCard();
    if (typeof window.wxToast === 'function') window.wxToast('资料已保存');
    else if (typeof window.showToast === 'function') window.showToast('资料已保存');
    if (typeof openPage === 'function') openPage('page-api');
  }

  function buildProfilePage() {
    if (document.getElementById('page-settings-profile')) return;
    var anchor = document.getElementById('page-api');
    if (!anchor) return;
    var page = document.createElement('section');
    page.className = 'view-page settings-profile-page';
    page.id = 'page-settings-profile';
    page.innerHTML =
      '<header class="ios-setting-nav">' +
        '<button class="ios-nav-action" onclick="openPage(\'page-api\')">‹</button>' +
        '<div class="ios-nav-title">个人资料</div>' +
        '<button class="ios-nav-action" onclick="settingsSaveProfile()">保存</button>' +
      '</header>' +
      '<div class="page-generic-body settings-profile-page-body">' +
        '<div class="settings-profile-editor-hero">' +
          '<div class="settings-profile-editor-avatar" onclick="triggerPick(\'heroAvatar\')" title="点击更换头像">' +
            '<img id="settings-profile-page-avatar" alt="" />' +
            '<div class="settings-profile-initial" id="settings-profile-page-initial">我</div>' +
            '<span class="settings-profile-camera" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7.5h3l1.6-2h6.8L17 7.5h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>' +
            '</span>' +
          '</div>' +
          '<div class="settings-profile-editor-name" id="settings-profile-page-name">未设置名字</div>' +
          '<div class="settings-profile-editor-sub">点击头像更换，名字会同步到设置首页</div>' +
        '</div>' +
        '<div class="settings-profile-tip">只改这张资料卡。性格、日常、生日和深层档案仍在「更多资料」里。</div>' +
        '<div class="form-group-card">' +
          '<div class="form-label-title">我的名字</div>' +
          '<input type="text" id="settings-profile-name-input" class="form-input-box" maxlength="20" placeholder="例如：你的名字" />' +
          '<div class="settings-profile-field-help">显示在设置首页，聊天引用也会用这个名字。</div>' +
        '</div>' +
        '<div class="form-group-card">' +
          '<div class="form-label-title">角色怎么称呼我</div>' +
          '<input type="text" id="settings-profile-nick-input" class="form-input-box" maxlength="20" placeholder="例如：小名、昵称" />' +
          '<div class="settings-profile-field-help">角色平时叫你用的名字，优先于上面的全名。</div>' +
        '</div>' +
        '<button type="button" class="settings-profile-more" onclick="openMeProfile()">更多资料：性格、日常、生日与深层档案 ›</button>' +
        '<div class="settings-profile-page-note">保存后，从下一轮聊天开始生效。</div>' +
      '</div>';
    anchor.insertAdjacentElement('afterend', page);
  }

  function createProfileCard() {
    var card = document.createElement('button');
    card.type = 'button';
    card.id = 'settings-profile-card';
    card.className = 'settings-profile-card';
    card.setAttribute('aria-label', '打开个人资料');
    card.innerHTML =
      '<span class="settings-profile-avatar" id="settings-profile-avatar">' +
        '<img id="settings-profile-avatar-img" alt="" />' +
        '<span class="settings-profile-initial" id="settings-profile-avatar-initial">我</span>' +
        '<span class="settings-profile-camera" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7.5h3l1.6-2h6.8L17 7.5h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>' +
        '</span>' +
      '</span>' +
      '<span class="settings-profile-main">' +
        '<span class="settings-profile-name" id="settings-profile-name">未设置名字</span>' +
        '<span class="settings-profile-sub" id="settings-profile-sub">头像、名字与角色称呼</span>' +
      '</span>' +
      '<span class="settings-profile-chevron" aria-hidden="true">›</span>';
    card.addEventListener('click', function () { openSettingsProfile(); });
    var avatar = card.querySelector('.settings-profile-avatar');
    if (avatar) {
      avatar.addEventListener('click', function (e) {
        e.stopPropagation();
        if (typeof triggerPick === 'function') triggerPick('heroAvatar');
      });
    }
    return card;
  }

  window.refreshSettingsProfileCard = refreshProfileCard;
  window.openSettingsProfile = openSettingsProfile;
  window.settingsSaveProfile = settingsSaveProfile;

  function buildSections() {
    var sections = [];
    var byTitle = {};
    ITEMS.forEach(function (item) {
      if (!byTitle[item.section]) {
        byTitle[item.section] = { title: item.section, items: [] };
        sections.push(byTitle[item.section]);
      }
      byTitle[item.section].items.push({
        title: item.title,
        subtitle: item.subtitle,
        search: item.search || "",
        onClick: function () { openSettingsHubItem(item.key); }
      });
    });
    return sections;
  }

  function boot() {
    var page = document.getElementById("page-api");
    if (!page) return;
    var body = page.querySelector(".page-generic-body");
    if (!body) return;

    var source = Array.prototype.slice.call(body.children);

    var anchor = page;
    ITEMS.forEach(function (item) {
      var section = document.createElement("section");
      section.className = "view-page settings-hub-subpage";
      section.id = "page-settings-" + item.key;
      section.style.background = "var(--color-bg-page, var(--bg-base))";
      section.innerHTML =
        '<header class="ios-setting-nav">' +
          '<button class="ios-nav-action" onclick="openPage(\'page-api\')">‹</button>' +
          '<div class="ios-nav-title">' + item.title + '</div>' +
          '<button class="ios-nav-action" onclick="settingsHubDone(\'' + item.key + '\')">' + (item.action || "完成") + '</button>' +
        '</header>' +
        '<div class="page-generic-body settings-subpage-body"></div>';
      anchor.insertAdjacentElement("afterend", section);
      anchor = section;

      var target = section.querySelector(".page-generic-body");
      if (item.key === "sync" && window.SupabaseSync && typeof window.SupabaseSync.panelHtml === "function") {
        target.innerHTML = window.SupabaseSync.panelHtml();
      }
      item.indices.forEach(function (index) {
        var node = source[index];
        if (node) target.appendChild(node);
      });
    });

    // 原 page-api 的直属块已经全部搬走，只留具体设置入口
    while (body.firstChild) body.removeChild(body.firstChild);
    body.classList.add("settings-hub-body");

    buildProfilePage();
    refreshProfileCard();

    var directory = window.buildSettingsFlatDirectory({
      label: "设置项",
      total: ITEMS.length + " 项",
      placeholder: "搜具体设置，比如：语音 / 识图 / 备份",
      sections: buildSections()
    });
    body.appendChild(directory.home);

    // 头像资料卡放在搜索下面、设置列表上面，像系统账号入口。
    var profileCard = createProfileCard();
    var searchBar = directory.home.querySelector('.settings-index-search');
    if (searchBar && searchBar.parentNode === directory.home) {
      directory.home.insertBefore(profileCard, searchBar.nextSibling);
    } else {
      directory.home.insertBefore(profileCard, directory.home.firstChild);
    }
    refreshProfileCard();
  }

  function openSettingsHubItem(key) {
    if (key === "storage" && typeof refreshStorageCenter === "function") {
      setTimeout(refreshStorageCenter, 0);
    }
    if (key === "qq" && window.QQBridge && typeof window.QQBridge.refreshView === "function") {
      setTimeout(function () { window.QQBridge.refreshView(); }, 0);
    }
    if (key === "sync" && window.SupabaseSync && typeof window.SupabaseSync.refreshView === "function") {
      setTimeout(function () { window.SupabaseSync.refreshView(); }, 0);
    }
    if (typeof openPage === "function") openPage("page-settings-" + key);
  }

  function settingsHubDone(key) {
    if ((key === "api" || key === "routing") && typeof saveApiSettings === "function") {
      saveApiSettings();
    }
    if (typeof openPage === "function") openPage("page-api");
  }

  window.openSettingsHubItem = openSettingsHubItem;
  window.settingsHubDone = settingsHubDone;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
