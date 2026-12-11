/* 此时此刻 · 故事设定：首页直接列 16 个具体设置项
   点一项就进对应编辑页；只做 DOM 重排，所有原 id / 函数保持不变。 */
(function () {
  "use strict";

  if (window.__storySettingsLayouted) return;
  window.__storySettingsLayouted = true;

  var ITEMS = [
    {
      key: "skin",
      section: "场景与外观",
      title: "剧场皮肤",
      subtitle: "雾面玻璃 / 月白 / 原生",
      search: "剧场皮肤 皮肤 玻璃 月白 原生",
      indices: [0]
    },
    {
      key: "background",
      section: "场景与外观",
      title: "剧场背景",
      subtitle: "壁纸 / 自调纯色 / 图片",
      search: "剧场背景 壁纸 纯色 图片 压暗",
      indices: [1]
    },
    {
      key: "outline",
      section: "场景与外观",
      title: "剧情大纲",
      subtitle: "AI 自动更新大纲",
      search: "剧情大纲 大纲 scenario 自动更新",
      indices: [2]
    },
    {
      key: "time",
      section: "场景与外观",
      title: "时间与现实",
      subtitle: "故事时间和现实怎么对应",
      search: "时间 现实 映射 时钟",
      indices: [9]
    },
    {
      key: "offline",
      section: "身份与开局",
      title: "线下开局",
      subtitle: "故事从哪一段开始",
      search: "线下开局 开局 起点",
      indices: [4]
    },
    {
      key: "mask",
      section: "身份与开局",
      title: "面具",
      subtitle: "你在这个故事里的身份",
      search: "面具 身份 小号",
      indices: [5]
    },
    {
      key: "pov",
      section: "叙事与输出",
      title: "叙事人称",
      subtitle: "第一人称 / 第三人称",
      search: "叙事人称 人称 第一人称 第三人称 pov",
      indices: [7]
    },
    {
      key: "style",
      section: "叙事与输出",
      title: "文风预设",
      subtitle: "故事专属的文风提示词",
      search: "文风 预设 提示词 风格",
      indices: [8]
    },
    {
      key: "words",
      section: "叙事与输出",
      title: "回应字数",
      subtitle: "每轮回复的字数区间",
      search: "回应字数 字数 区间 长短",
      indices: [10]
    },
    {
      key: "output",
      section: "叙事与输出",
      title: "输出方式",
      subtitle: "流式 / 分段 / 动描",
      search: "输出方式 流式 分段 动描",
      indices: [13]
    },
    {
      key: "context",
      section: "记忆与上下文",
      title: "上下文深度",
      subtitle: "带多少轮历史进故事",
      search: "上下文 深度 历史 轮数",
      indices: [3]
    },
    {
      key: "worldbook",
      section: "记忆与上下文",
      title: "世界书",
      subtitle: "这剧场生效的书与条目",
      search: "世界书 条目 设定",
      indices: [6]
    },
    {
      key: "summary",
      section: "记忆与上下文",
      title: "记忆总结",
      subtitle: "每隔几轮总结一次",
      search: "记忆总结 总结 记忆 轮数",
      indices: [11]
    },
    {
      key: "psyche",
      section: "记忆与上下文",
      title: "心理预演",
      subtitle: "剧场专属角色心理预演",
      search: "心理预演 心理 角色 预演",
      indices: [12]
    },
    {
      key: "script",
      section: "剧本管理",
      title: "剧本导出与清空",
      subtitle: "导出 / 清空线下剧本",
      search: "剧本 导出 清空 线下剧本",
      indices: [14]
    },
    {
      key: "console",
      section: "其他",
      title: "控制台和 token",
      subtitle: "本故事用量 / 全局调用日志",
      search: "控制台 token 用量 消耗 调用日志 接口 报错",
      action: function () {
        if (typeof window.openStoryTokenConsole === "function") window.openStoryTokenConsole();
      }
    }
  ];

  var GROUP_FIRST = {
    scene: "skin",
    identity: "offline",
    narrative: "pov",
    memory: "context",
    script: "script"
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
        onClick: item.action || function () { openStorySettingsItem(item.key); }
      });
    });
    return sections;
  }

  function boot() {
    var page = document.getElementById("page-story-setting");
    if (!page) return;
    var screen = page.querySelector(".story-setting-screen");
    if (!screen) return;

    page.classList.add("story-settings-page");
    var source = Array.prototype.slice.call(screen.children);

    var anchor = page;
    ITEMS.forEach(function (item) {
      if (item.action) return;
      var section = document.createElement("section");
      section.className = "view-page story-settings-page";
      section.id = "page-story-setting-" + item.key;
      section.innerHTML =
        '<header class="ios-setting-nav">' +
          '<button class="ios-nav-action" onclick="openPage(\'page-story-setting\')">‹</button>' +
          '<div class="ios-nav-title">' + item.title + '</div>' +
          '<button class="ios-nav-action" onclick="storySettingsDone()">完成</button>' +
        '</header>' +
        '<div class="story-setting-screen" id="story-settings-' + item.key + '-screen"></div>';
      anchor.insertAdjacentElement("afterend", section);
      anchor = section;

      var target = section.querySelector(".story-setting-screen");
      item.indices.forEach(function (index) {
        var node = source[index];
        if (node) target.appendChild(node);
      });
    });

    // 原页面只留具体设置入口
    while (screen.firstChild) screen.removeChild(screen.firstChild);

    var directory = window.buildSettingsFlatDirectory({
      label: "故事设定项",
      total: ITEMS.length + " 项",
      placeholder: "搜故事设定，比如：文风 / 记忆 / 剧本",
      sections: buildSections()
    });
    screen.appendChild(directory.home);
  }

  function openStorySettingsItem(key) {
    if (key === "mask" && typeof window.renderStoryMasks === "function") {
      try { window.renderStoryMasks(); } catch (e) {}
    }
    if (key === "worldbook" && typeof window.mountWorldBookInline === "function") {
      try { window.mountWorldBookInline("page-story-setting-worldbook", "theater"); } catch (e) {}
    }
    if (typeof openPage === "function") openPage("page-story-setting-" + key);
  }

  function storySettingsDone() {
    if (typeof saveStorySettings === "function") saveStorySettings();
    if (typeof openPage === "function") openPage("page-story-setting");
  }

  window.openStorySettingsItem = openStorySettingsItem;
  window.openStorySettingsCategory = function (key) {
    openStorySettingsItem(GROUP_FIRST[key] || "skin");
  };
  window.storySettingsDone = storySettingsDone;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
