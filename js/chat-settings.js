/* 聊天设定：首页直接列 18 个具体设置项，点一项就进对应编辑页
   只做 DOM 重排与入口，不复制控件，所有原有 id / 函数保持不变。 */
(function () {
  "use strict";

  if (window.__chatSettingsLayouted) return;
  window.__chatSettingsLayouted = true;

  var ITEMS = [
    {
      key: "appearance",
      section: "外观与身份",
      title: "聊天外观",
      subtitle: "头像、头像框、气泡",
      search: "聊天外观 头像 头像框 气泡 主题",
      indices: [0]
    },
    {
      key: "chat-bg",
      section: "外观与身份",
      title: "聊天背景",
      subtitle: "按角色独立保存",
      search: "聊天背景 壁纸 纯色 图片 背景",
      indices: []
    },
    {
      key: "identity",
      section: "外观与身份",
      title: "当前身份 / 小号",
      subtitle: "角色把你当成谁",
      search: "当前身份 小号 面具 身份",
      indices: [4]
    },
    {
      key: "char-image",
      section: "外观与身份",
      title: "角色生图",
      subtitle: "锁脸、画风、参考图",
      search: "角色生图 锁脸 画风 参考图 生图",
      indices: [7]
    },
    {
      key: "xhs",
      section: "外观与身份",
      title: "小红书主页收藏",
      subtitle: "最多 6 个主页",
      search: "小红书 主页 收藏 xhs",
      indices: [6]
    },
    {
      key: "avatar",
      section: "外观与身份",
      title: "角色头像与备注",
      subtitle: "直接换头像和备注",
      search: "角色头像 备注 人设",
      indices: [17]
    },
    {
      key: "scale",
      section: "聊天与输出",
      title: "聊天页大小",
      subtitle: "所有皮肤通用",
      search: "聊天页大小 字号 缩放 气泡",
      indices: [1]
    },
    {
      key: "preset",
      section: "聊天与输出",
      title: "聊天预设",
      subtitle: "当前角色独立",
      search: "聊天预设 提示词 角色",
      indices: [2]
    },
    {
      key: "output",
      section: "聊天与输出",
      title: "输出设定",
      subtitle: "动描、通话、句子、流式、音效",
      search: "输出设定 动描 通话 句子 流式 音效",
      indices: [8]
    },
    {
      key: "proactive",
      section: "主动与时间",
      title: "角色主动消息",
      subtitle: "开关、间隔、勿扰、来电",
      search: "主动消息 主动 间隔 勿扰 来电",
      indices: [9, 10]
    },
    {
      key: "tasks",
      section: "主动与时间",
      title: "小本子",
      subtitle: "什么时候该主动找你",
      search: "小本子 任务 主动",
      indices: [11]
    },
    {
      key: "realtime",
      section: "主动与时间",
      title: "真实时间与作息",
      subtitle: "让角色知道现在几点",
      search: "真实时间 作息 时钟 现在几点",
      indices: [12]
    },
    {
      key: "timegap",
      section: "主动与时间",
      title: "时间检测",
      subtitle: "补上聊天空档",
      search: "时间检测 空档 断层 补聊",
      indices: [13]
    },
    {
      key: "memory",
      section: "记忆与上下文",
      title: "AI 记忆与上下文",
      subtitle: "读取条数、必读开关",
      search: "记忆 上下文 读取条数 必读",
      indices: [14]
    },
    {
      key: "worldbook",
      section: "记忆与上下文",
      title: "世界书开关",
      subtitle: "这聊天生效的书与条目",
      search: "世界书 条目 开关",
      indices: [15]
    },
    {
      key: "memory-card",
      section: "记忆与上下文",
      title: "记忆卡片",
      subtitle: "这个角色专属的记忆",
      search: "记忆卡片 角色记忆",
      indices: [16]
    },
    {
      key: "archive",
      section: "会话与数据",
      title: "归档记录",
      subtitle: "通话与一起听",
      search: "归档 记录 通话 一起听",
      indices: [3]
    },
    {
      key: "session",
      section: "会话与数据",
      title: "会话管理",
      subtitle: "搜索、置顶、清理、删除",
      search: "会话管理 搜索 置顶 清理 删除角色",
      indices: [5]
    }
  ];

  var BLOCK_TO_PAGE = {
    appearance: "appearance",
    chatBg: "chat-bg",
    identity: "identity",
    charImage: "char-image",
    xhs: "xhs",
    avatar: "avatar",
    scale: "scale",
    preset: "preset",
    output: "output",
    proactiveLabel: "proactive",
    proactive: "proactive",
    tasks: "tasks",
    realtime: "realtime",
    timegap: "timegap",
    memory: "memory",
    worldbook: "worldbook",
    memoryCard: "memory-card",
    archive: "archive",
    session: "session"
  };

  var CAT_FIRST = {
    look: "appearance",
    chat: "scale",
    active: "proactive",
    memory: "memory",
    session: "archive"
  };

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
        onClick: function () { openChatSettingsItem(item.key); }
      });
    });
    return sections;
  }

  function boot() {
    var page = document.getElementById("page-chat-setting");
    if (!page) return;
    var screen = page.querySelector(".ios-setting-screen");
    if (!screen) return;

    page.classList.add("chat-settings-page");

    var source = Array.prototype.slice.call(screen.children);

    var anchor = page;
    ITEMS.forEach(function (item) {
      var sec = document.createElement("section");
      sec.className = "view-page chat-settings-page";
      sec.id = "page-chat-setting-" + item.key;
      sec.style.background = "var(--bg-base)";
      sec.innerHTML =
        '<header class="ios-setting-nav">' +
          '<button class="ios-nav-action" onclick="openPage(\'page-chat-setting\')">‹</button>' +
          '<div class="ios-nav-title">' + item.title + '</div>' +
          '<button class="ios-nav-action" onclick="saveChatSettings(); openPage(\'page-chat\');">完成</button>' +
        '</header>' +
        '<div class="ios-setting-screen" id="chat-settings-' + item.key + '-screen"></div>';
      anchor.insertAdjacentElement("afterend", sec);
      anchor = sec;

      var target = sec.querySelector(".ios-setting-screen");
      item.indices.forEach(function (index) {
        var node = source[index];
        if (!node) return;
        node.classList.add("settings-block-anchor");
        target.appendChild(node);
      });
    });

    if (typeof window.mountChatAppearanceInline === "function") {
      try { window.mountChatAppearanceInline(); } catch (e) {}
    }

    // 原页面只留具体设置入口
    while (screen.firstChild) screen.removeChild(screen.firstChild);

    var directory = window.buildSettingsFlatDirectory({
      label: "设定项",
      total: ITEMS.length + " 项",
      placeholder: "搜具体设定，比如：动描 / 记忆 / 会话",
      sections: buildSections()
    });
    screen.appendChild(directory.home);
  }

  function escapeInlineHtml(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }

  function mountCharacterBasicInline() {
    var page = document.getElementById("page-chat-setting-avatar");
    if (!page) return false;
    var screen = page.querySelector(".ios-setting-screen");
    if (!screen) return false;
    var c = (typeof window.getActiveCharacter === "function") ? window.getActiveCharacter() : null;
    if (!c) {
      screen.innerHTML = '<div class="settings-inline-panel char-basic-inline"><div class="settings-inline-empty">先打开一个角色单聊，再来改头像和备注。</div></div>';
      return true;
    }
    var initial = escapeInlineHtml(String(c.name || "?").slice(0, 1));
    var avatar = c.avatar
      ? '<img id="cb-avatar-preview" src="' + escapeInlineHtml(c.avatar) + '" alt="" />'
      : '<span id="cb-avatar-preview" class="cb-avatar-letter">' + initial + '</span>';
    screen.innerHTML =
      '<div class="settings-inline-panel char-basic-inline">' +
        '<div class="settings-inline-tip">只改这个角色在聊天里的头像和展示名，不会动他的人设和设定。</div>' +
        '<div class="cb-card">' +
          '<div class="cb-avatar-row">' +
            '<div class="cb-avatar" id="cb-avatar-box">' + avatar + '</div>' +
            '<div class="cb-avatar-copy">' +
              '<div class="cb-label">聊天头像</div>' +
              '<div class="cb-sub">在聊天列表、顶栏和气泡里显示</div>' +
              '<button type="button" class="cb-avatar-btn" id="cb-avatar-btn">更换头像</button>' +
              '<input type="file" id="cb-avatar-file" accept="image/*" data-crop-aspect="1" data-crop-shape="circle" style="display:none;" />' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="cb-card">' +
          '<label class="cb-label" for="cb-remark">聊天备注名称</label>' +
          '<div class="cb-sub">在微信顶栏和消息发送者名称里显示，不改角色本名。</div>' +
          '<input type="text" id="cb-remark" class="cb-input" maxlength="24" value="' + escapeInlineHtml(c.name || "") + '" placeholder="例如：阿言" />' +
          '<button type="button" class="cb-save-btn" id="cb-remark-save">保存备注</button>' +
          '<div class="cb-status" id="cb-status"></div>' +
        '</div>' +
      '</div>';

    var avatarBtn = screen.querySelector('#cb-avatar-btn');
    var avatarFile = screen.querySelector('#cb-avatar-file');
    var avatarBox = screen.querySelector('#cb-avatar-box');
    var status = screen.querySelector('#cb-status');
    if (avatarBtn && avatarFile) {
      avatarBtn.addEventListener('click', function () { avatarFile.click(); });
      avatarFile.addEventListener('change', function (ev) {
        var file = ev.target.files && ev.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (e) {
          var url = String(e.target.result || '');
          if (!url) return;
          if (typeof window.updateCharacterAvatar === 'function') window.updateCharacterAvatar(c.id, url);
          if (avatarBox) avatarBox.innerHTML = '<img id="cb-avatar-preview" src="' + escapeInlineHtml(url) + '" alt="" />';
          if (status) status.textContent = '头像已更新';
        };
        reader.readAsDataURL(file);
      });
    }
    var remark = screen.querySelector('#cb-remark');
    var save = screen.querySelector('#cb-remark-save');
    function saveRemark() {
      if (!remark) return;
      var next = String(remark.value || '').trim();
      if (!next) {
        if (status) status.textContent = '备注不能为空';
        return;
      }
      var ok = (typeof window.updateCharacterRemark === 'function') ? window.updateCharacterRemark(c.id, next) : false;
      if (status) status.textContent = ok ? '备注已保存' : '保存失败，请重试';
    }
    if (save) save.addEventListener('click', saveRemark);
    if (remark) remark.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); saveRemark(); }
    });
    return true;
  }

  function openChatSettingsItem(key) {
    if (key === "chat-bg") {
      if (typeof window.openChatBgSheet === "function") window.openChatBgSheet();
      return;
    }
    var inlineMounts = {
      identity: function () { if (window.mountMaskInline) window.mountMaskInline(); },
      avatar: mountCharacterBasicInline,
      worldbook: function () { if (window.mountWorldBookInline) window.mountWorldBookInline('page-chat-setting-worldbook', 'chat'); },
      'memory-card': function () { if (window.mountMemoryInline) window.mountMemoryInline('page-chat-setting-memory-card'); },
      archive: function () { if (window.mountArchiveInline) window.mountArchiveInline(); }
    };
    if (key === "appearance" && typeof window.mountChatAppearanceInline === "function") {
      try { window.mountChatAppearanceInline(); } catch (e) {}
    }
    if (inlineMounts[key]) {
      try { inlineMounts[key](); } catch (e) {}
    }
    if (typeof openPage === "function") openPage("page-chat-setting-" + key);
  }

  window.openChatSettingsItem = openChatSettingsItem;
  window.openChatSettingsCategory = function (key) {
    openChatSettingsItem(CAT_FIRST[key] || "appearance");
  };
  window.openChatSettingsBlock = function (cat, block) {
    openChatSettingsItem(BLOCK_TO_PAGE[block] || CAT_FIRST[cat] || "appearance");
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
