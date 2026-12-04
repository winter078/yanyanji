/* 聊天设定：首页直接列 17 个具体设置项，点一项就进对应编辑页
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
      subtitle: "去人设页修改",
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

  function openChatSettingsItem(key) {
    if (key === "appearance" && typeof window.mountChatAppearanceInline === "function") {
      try { window.mountChatAppearanceInline(); } catch (e) {}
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
