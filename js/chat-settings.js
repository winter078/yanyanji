/* 聊天设定：把长列表拆成「总览 + 5 个分类子页」
   只做 DOM 重排与入口，不复制控件，所有原有 id / 函数保持不变。 */
(function () {
  "use strict";

  if (window.__chatSettingsLayouted) return;
  window.__chatSettingsLayouted = true;

  var QUICK = [
    { label: "聊天外观", icon: "外", keywords: "聊天外观 头像 头像框 气泡 聊天页大小", call: "openChatAppearanceSheet()" },
    { label: "聊天预设", icon: "设", keywords: "聊天预设 提示词 预设", call: "openChatPresetPicker('single')" },
    { label: "搜索记录", icon: "搜", keywords: "搜索聊天记录 关键字 时间", call: "openChatSearchPage()" },
    { label: "归档", icon: "档", keywords: "归档 视频通话 语音通话 一起听 记录", call: "openArchivePage()" },
    { label: "记忆卡片", icon: "忆", keywords: "记忆卡片 记忆 总结 宫殿", call: "openPalaceForSingle()" }
  ];

  var CATS = [
    {
      key: "look",
      title: "外观与身份",
      icon: "身",
      note: "头像、气泡、小号、生图、收藏",
      items: [
        { label: "聊天外观", block: "appearance", note: "头像、头像框、气泡" },
        { label: "当前身份 / 小号", block: "identity", note: "角色把你当成谁" },
        { label: "角色生图", block: "charImage", note: "锁脸、画风、参考图" },
        { label: "小红书主页收藏", block: "xhs", note: "最多 6 个主页" },
        { label: "角色头像与备注", block: "avatar", note: "去人设页修改" }
      ]
    },
    {
      key: "chat",
      title: "聊天与输出",
      icon: "聊",
      note: "页面大小、预设、动描与回复",
      items: [
        { label: "聊天页大小", block: "scale", note: "所有皮肤通用" },
        { label: "聊天预设", block: "preset", note: "当前角色独立" },
        { label: "输出设定", block: "output", note: "动描、通话、句子、流式、音效" }
      ]
    },
    {
      key: "active",
      title: "主动与时间",
      icon: "主",
      note: "主动消息、小本子、现实时钟、时间检测",
      items: [
        { label: "角色主动消息", block: "proactive", note: "开关、间隔、勿扰、来电" },
        { label: "小本子", block: "tasks", note: "什么时候该主动找她" },
        { label: "真实时间与作息", block: "realtime", note: "让角色知道现在几点" },
        { label: "时间检测", block: "timegap", note: "补上聊天空档" }
      ]
    },
    {
      key: "memory",
      title: "记忆与上下文",
      icon: "忆",
      note: "上下文深度、世界书、记忆卡片",
      items: [
        { label: "AI 记忆与上下文", block: "memory", note: "读取条数、必读开关" },
        { label: "世界书开关", block: "worldbook", note: "这聊天生效的书与条目" },
        { label: "记忆卡片", block: "memoryCard", note: "这个角色专属的记忆" }
      ]
    },
    {
      key: "session",
      title: "会话与数据",
      icon: "会",
      note: "归档、搜索、置顶、清理、删除角色",
      items: [
        { label: "归档记录", block: "archive", note: "通话与一起听" },
        { label: "会话管理", block: "session", note: "搜索、置顶、清理、删除" }
      ]
    }
  ];

  var BLOCK_MAP = [
    { i: 0, key: "appearance", cat: "look" },
    { i: 1, key: "scale", cat: "chat" },
    { i: 2, key: "preset", cat: "chat" },
    { i: 3, key: "archive", cat: "session" },
    { i: 4, key: "identity", cat: "look" },
    { i: 5, key: "session", cat: "session" },
    { i: 6, key: "xhs", cat: "look" },
    { i: 7, key: "charImage", cat: "look" },
    { i: 8, key: "output", cat: "chat" },
    { i: 9, key: "proactiveLabel", cat: "active" },
    { i: 10, key: "proactive", cat: "active" },
    { i: 11, key: "tasks", cat: "active" },
    { i: 12, key: "realtime", cat: "active" },
    { i: 13, key: "timegap", cat: "active" },
    { i: 14, key: "memory", cat: "memory" },
    { i: 15, key: "worldbook", cat: "memory" },
    { i: 16, key: "memoryCard", cat: "memory" },
    { i: 17, key: "avatar", cat: "look" }
  ];

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function boot() {
    var page = document.getElementById("page-chat-setting");
    if (!page) return;
    var screen = page.querySelector(".ios-setting-screen");
    if (!screen) return;

    page.classList.add("chat-settings-page");

    var source = Array.prototype.slice.call(screen.children);
    var catById = {};
    CATS.forEach(function (cat) { catById[cat.key] = cat; });

    var anchor = page;
    CATS.forEach(function (cat) {
      var sec = document.createElement("section");
      sec.className = "view-page chat-settings-page";
      sec.id = "page-chat-setting-" + cat.key;
      sec.style.background = "var(--bg-base)";
      sec.innerHTML =
        '<header class="ios-setting-nav">' +
          '<button class="ios-nav-action" onclick="openPage(\'page-chat-setting\')">‹</button>' +
          '<div class="ios-nav-title">' + cat.title + '</div>' +
          '<button class="ios-nav-action" onclick="saveChatSettings(); openPage(\'page-chat\');">完成</button>' +
        '</header>' +
        '<div class="ios-setting-screen" id="chat-settings-' + cat.key + '-screen">' +
          '<div class="settings-subchips"></div>' +
        '</div>';
      anchor.insertAdjacentElement("afterend", sec);
      anchor = sec;

      var target = sec.querySelector(".ios-setting-screen");
      var chips = target.querySelector(".settings-subchips");
      cat.items.forEach(function (item) {
        var chip = el("button", "settings-subchip", item.label);
        chip.type = "button";
        chip.setAttribute("data-target-block", item.block);
        chip.onclick = function () { window.openChatSettingsBlock(cat.key, item.block); };
        chips.appendChild(chip);
      });
    });

    BLOCK_MAP.forEach(function (map) {
      var node = source[map.i];
      if (!node) return;
      node.setAttribute("data-settings-block", map.key);
      node.classList.add("settings-block-anchor");
      var targetPage = document.getElementById("page-chat-setting-" + map.cat);
      var targetScreen = targetPage && targetPage.querySelector(".ios-setting-screen");
      if (targetScreen) targetScreen.appendChild(node);
    });

    // 总览页
    var home = el("div", "chat-settings-home");

    var hero = el("div", "settings-hero");
    var eyebrow = el("div", "settings-eyebrow", "当前角色 · 设置中心");
    var title = el("div", "settings-hero-title", "设置总览");
    var sub = el("div", "settings-hero-sub", "常用放上面，细项按类点进去。以后不用在一条长列表里翻。");
    var search = el("div", "settings-search");
    search.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line></svg>' +
      '<input id="chat-settings-filter" type="text" autocomplete="off" placeholder="找设置，比如：动描 / 记忆" />';
    var quickGrid = el("div", "settings-quick-grid");
    QUICK.forEach(function (q) {
      var btn = el("button", "settings-quick-btn");
      btn.type = "button";
      btn.setAttribute("data-search", q.keywords);
      btn.onclick = new Function(q.call);
      var icon = el("span", "settings-quick-icon", q.icon);
      var label = el("span", "", q.label);
      btn.appendChild(icon);
      btn.appendChild(label);
      quickGrid.appendChild(btn);
    });

    hero.appendChild(eyebrow);
    hero.appendChild(title);
    hero.appendChild(sub);
    hero.appendChild(search);
    hero.appendChild(quickGrid);

    var sectionTitle = el("div", "settings-section-title");
    sectionTitle.appendChild(el("span", "", "分类"));
    sectionTitle.appendChild(el("span", "", "5 类 · 18 项"));
    var catList = el("div", "settings-cat-list");
    var empty = el("div", "settings-empty", "没有找到相关设置");

    CATS.forEach(function (cat) {
      var card = el("div", "settings-cat-card");
      card.setAttribute("data-cat", cat.key);
      card.setAttribute("data-search", [cat.title, cat.note].concat(cat.items.map(function (i) { return i.label + " " + i.note; })).join(" "));

      var head = el("div", "settings-cat-head");
      head.setAttribute("role", "button");
      head.setAttribute("aria-expanded", "false");
      head.appendChild(el("span", "settings-cat-icon", cat.icon));

      var copy = el("div", "settings-cat-copy");
      copy.appendChild(el("span", "settings-cat-name", cat.title));
      copy.appendChild(el("span", "settings-cat-note", cat.note));
      head.appendChild(copy);

      var enter = el("button", "settings-cat-enter", "进入");
      enter.type = "button";
      enter.onclick = function (e) {
        e.stopPropagation();
        window.openChatSettingsCategory(cat.key);
      };
      head.appendChild(enter);

      var caret = el("span", "settings-cat-caret", "›");
      head.appendChild(caret);

      var body = el("div", "settings-cat-body");
      body.appendChild(el("div", "settings-cat-body-hint", "点小类目直接跳到对应位置，点「进入」看整页。"));
      cat.items.forEach(function (item) {
        var link = el("button", "settings-cat-link");
        link.type = "button";
        link.setAttribute("data-search", item.label + " " + item.note);
        link.appendChild(el("span", "", item.label + " · " + item.note));
        link.appendChild(el("span", "", "›"));
        link.onclick = function (e) {
          e.stopPropagation();
          window.openChatSettingsBlock(cat.key, item.block);
        };
        body.appendChild(link);
      });

      head.onclick = function () {
        var open = !card.classList.contains("is-open");
        card.classList.toggle("is-open", open);
        head.setAttribute("aria-expanded", open ? "true" : "false");
      };

      card.appendChild(head);
      card.appendChild(body);
      catList.appendChild(card);
    });

    home.appendChild(hero);
    home.appendChild(sectionTitle);
    home.appendChild(catList);
    home.appendChild(empty);
    screen.appendChild(home);

    // 当前角色名
    try {
      if (typeof getActiveCharacter === "function") {
        var active = getActiveCharacter();
        if (active && active.name && active.name !== "角色") eyebrow.textContent = "当前角色 · " + active.name + " · 设置中心";
      }
    } catch (e) {}

    var filter = document.getElementById("chat-settings-filter");
    function applyFilter() {
      var q = (filter.value || "").trim().toLowerCase();
      var visible = 0;
      var visibleQuick = 0;
      Array.prototype.forEach.call(home.querySelectorAll(".settings-quick-btn"), function (btn) {
        var hit = !q || (btn.getAttribute("data-search") || "").toLowerCase().indexOf(q) >= 0;
        btn.style.display = hit ? "" : "none";
        if (hit) visibleQuick++;
      });
      Array.prototype.forEach.call(home.querySelectorAll(".settings-cat-card"), function (card) {
        var own = (card.getAttribute("data-search") || "").toLowerCase().indexOf(q) >= 0;
        var itemHit = false;
        Array.prototype.forEach.call(card.querySelectorAll(".settings-cat-link"), function (link) {
          var hit = !q || (link.getAttribute("data-search") || "").toLowerCase().indexOf(q) >= 0;
          link.style.display = hit ? "" : "none";
          if (q && hit) itemHit = true;
        });
        var show = !q || own || itemHit;
        card.style.display = show ? "" : "none";
        if (show) visible++;
        if (q && show) {
          card.classList.add("is-open");
          var head = card.querySelector(".settings-cat-head");
          if (head) head.setAttribute("aria-expanded", "true");
        }
      });
      empty.style.display = (visible + visibleQuick) ? "none" : "block";
    }
    if (filter) filter.addEventListener("input", applyFilter);
  }

  window.openChatSettingsCategory = function (key) {
    if (typeof openPage === "function") openPage("page-chat-setting-" + key);
  };

  window.openChatSettingsBlock = function (cat, block) {
    if (typeof openPage === "function") openPage("page-chat-setting-" + cat);
    window.setTimeout(function () {
      var node = document.querySelector('[data-settings-block="' + block + '"]');
      if (node) node.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 350);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();

