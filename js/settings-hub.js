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

    var directory = window.buildSettingsFlatDirectory({
      label: "设置项",
      total: ITEMS.length + " 项",
      placeholder: "搜具体设置，比如：语音 / 识图 / 备份",
      sections: buildSections()
    });
    body.appendChild(directory.home);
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
