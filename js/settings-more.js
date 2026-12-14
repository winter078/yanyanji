/* 第二批设置页：群聊设定 / 外观美化 / 插件中心 / 角色卡编辑
   前三个把具体设置搬到直达子页，首页只留分组标题；
   角色卡编辑不做目录页，只在顶部加三段定位。全部沿用原有 id 与点击函数。 */
(function () {
  "use strict";

  function makeItemPage(anchor, cfg) {
    var sec = document.createElement("section");
    sec.className = "view-page settings-more-item-page";
    sec.id = cfg.id;
    sec.style.background = "var(--bg-base)";

    var header = document.createElement("header");
    header.className = "ios-setting-nav";
    var back = document.createElement("button");
    back.type = "button";
    back.className = "ios-nav-action";
    back.textContent = "‹";
    back.addEventListener("click", function () {
      if (typeof window.openPage === "function") window.openPage(cfg.backPage);
    });
    var title = document.createElement("div");
    title.className = "ios-nav-title";
    title.textContent = cfg.title;
    var done = document.createElement("button");
    done.type = "button";
    done.className = "ios-nav-action";
    done.textContent = "完成";
    done.addEventListener("click", function () {
      if (typeof cfg.onDone === "function") cfg.onDone();
    });
    header.appendChild(back);
    header.appendChild(title);
    header.appendChild(done);

    var body = document.createElement("div");
    body.className = cfg.bodyClass || "page-generic-body";

    sec.appendChild(header);
    sec.appendChild(body);
    anchor.insertAdjacentElement("afterend", sec);
    return { section: sec, body: body };
  }

  function buildSections(items) {
    var sections = [];
    var byTitle = {};
    items.forEach(function (item) {
      if (!byTitle[item.section]) {
        byTitle[item.section] = { title: item.section, items: [] };
        sections.push(byTitle[item.section]);
      }
      byTitle[item.section].items.push({
        title: item.title,
        subtitle: item.subtitle,
        search: item.search || "",
        onClick: function () {
          if (typeof window.openPage === "function") window.openPage(item.pageId);
        }
      });
    });
    return sections;
  }

  function replaceScreen(node, keepNodes) {
    while (node.firstChild) node.removeChild(node.firstChild);
    keepNodes.forEach(function (child) {
      node.appendChild(child);
    });
  }

  // ---------------- 群聊设定：5 组 12 项 ----------------
  var GROUP_ITEMS = [
    {
      key: "name",
      section: "群资料",
      title: "群名与故事背景",
      subtitle: "群名、群聊故事背景",
      search: "群名 故事背景 群资料",
      index: 4
    },
    {
      key: "members",
      section: "成员与权限",
      title: "群成员",
      subtitle: "搜索、邀请与成员名单",
      search: "群成员 成员 搜索 邀请 名单",
      index: 2
    },
    {
      key: "roles",
      section: "成员与权限",
      title: "群主与管理员",
      subtitle: "角色、头衔与权限",
      search: "群主 管理员 头衔 权限",
      index: 3
    },
    {
      key: "session",
      section: "聊天与输出",
      title: "会话管理",
      subtitle: "置顶群聊、清理聊天记录",
      search: "会话 置顶 清理 删除记录",
      index: 0
    },
    {
      key: "preset",
      section: "聊天与输出",
      title: "聊天预设",
      subtitle: "这个群独立的一套预设",
      search: "聊天预设 提示词 群聊预设",
      index: 1
    },
    {
      key: "output",
      section: "聊天与输出",
      title: "输出设定",
      subtitle: "角色旁白、通话动描",
      search: "输出 旁白 通话 动描",
      index: 5
    },
    {
      key: "limits",
      section: "聊天与输出",
      title: "每人每轮条数",
      subtitle: "中控安排每条消息的条数范围",
      search: "每人 每轮 条数 消息条数",
      index: 7
    },
    {
      key: "relations",
      section: "关系与剧情",
      title: "人物关系",
      subtitle: "只画这个群里的关系",
      search: "人物关系 关系 剧情 群关系",
      index: 6
    },
    {
      key: "timegap",
      section: "关系与剧情",
      title: "时间检测",
      subtitle: "离开几天怎么算",
      search: "时间检测 空档 断层 补聊",
      index: 8
    },
    {
      key: "proactive",
      section: "关系与剧情",
      title: "群主动消息",
      subtitle: "开关、间隔、群语音",
      search: "主动消息 主动 冒泡 群语音 来电",
      index: 9
    },
    {
      key: "worldbook",
      section: "记忆与心声",
      title: "世界书开关",
      subtitle: "群聊只读可用的书",
      search: "世界书 条目 开关",
      index: 10
    },
    {
      key: "memory",
      section: "记忆与心声",
      title: "记忆卡片",
      subtitle: "AI 总结与你写的",
      search: "记忆卡片 记忆 总结 群记忆",
      index: 11
    }
  ];

  GROUP_ITEMS.forEach(function (item) {
    item.pageId = "page-group-setting-" + item.key;
  });

  function bootGroup() {
    if (window.__groupSettingsFlattened) return;
    var page = document.getElementById("page-group-setting");
    if (!page) return;
    var screen = page.querySelector(".ios-setting-screen");
    if (!screen) return;

    var source = Array.prototype.slice.call(screen.children);
    var anchor = page;
    GROUP_ITEMS.forEach(function (item) {
      var made = makeItemPage(anchor, {
        id: item.pageId,
        title: item.title,
        backPage: "page-group-setting",
        bodyClass: "ios-setting-screen",
        onDone: function () {
          if (typeof window.closeGroupSettings === "function") window.closeGroupSettings();
        }
      });
      anchor = made.section;
      var node = source[item.index];
      if (node) {
        node.classList.add("settings-block-anchor");
        made.body.appendChild(node);
      }
    });

    replaceScreen(screen, []);
    var directory = window.buildSettingsFlatDirectory({
      label: "本群设置",
      total: GROUP_ITEMS.length + " 项",
      placeholder: "搜群设置，比如：成员 / 世界书 / 记忆",
      sections: buildSections(GROUP_ITEMS)
    });
    screen.appendChild(directory.home);
    window.__groupSettingsFlattened = true;
  }

  // ---------------- 外观美化：4 组 10 项 ----------------
  var THEME_ITEMS = [
    {
      key: "skin",
      section: "皮肤与整体",
      title: "聊天皮肤包",
      subtitle: "气泡 / 聊天背景 / 输入栏 / 字体",
      search: "聊天皮肤 聊天皮肤包 气泡 聊天背景 输入栏 字体 默认皮肤包 微信 POP QQ KKT Messages 复古 复古蓝 暖棕 蓝灰 拟物",
      nodeId: "skin-pack-card"
    },
    {
      key: "shell",
      section: "皮肤与整体",
      title: "软件皮肤包",
      subtitle: "微信极简白 / QQ / Discord 四页外壳",
      search: "软件皮肤 软件皮肤包 外壳 微信 QQ Discord 极简白 消息 列表 动态 我 信息 通讯录 发现 左栏 方框",
      nodeId: "shell-skin-card"
    },
    {
      key: "system",
      section: "皮肤与整体",
      title: "系统外观模式",
      subtitle: "深色模式与跟随系统",
      search: "系统外观 深色 浅色 跟随系统",
      index: 2
    },
    {
      key: "desk",
      section: "皮肤与整体",
      title: "桌面独立深浅",
      subtitle: "只改桌面这一屏",
      search: "桌面 独立 深浅 桌面外观",
      index: 3
    },
    {
      key: "region",
      section: "皮肤与整体",
      title: "分区换肤",
      subtitle: "聊天、联系人、动态分别改",
      search: "分区换肤 分区 换肤 颜色",
      index: 4
    },
    {
      key: "chat-skin",
      section: "聊天外观",
      title: "聊天界面精修",
      subtitle: "气泡、字号、输入框",
      search: "聊天界面 气泡 字号 输入框",
      index: 6
    },
    {
      key: "chat-dark",
      section: "聊天外观",
      title: "聊天深色压暗",
      subtitle: "微调浓度，不晃眼",
      search: "深色压暗 压暗 浓度 暗色",
      index: 8
    },
    {
      key: "code",
      section: "聊天外观",
      title: "代码显示",
      subtitle: "完整 / 摘要 / 收起",
      search: "代码 代码显示 代码卡 高亮 复制 放大",
      nodeId: "code-display-card"
    },
    {
      key: "desk-bg",
      section: "背景与存档",
      title: "桌面背景图",
      subtitle: "只作用于桌面",
      search: "桌面背景 背景图 壁纸",
      index: 7
    },
    {
      key: "presets",
      section: "背景与存档",
      title: "外观多重保存",
      subtitle: "固化当前外观、套用预设",
      search: "多重保存 预设 固化 外观保存",
      index: 9
    },
    {
      key: "float",
      section: "快捷与悬浮",
      title: "悬浮球",
      subtitle: "小手机内悬浮、音乐、快捷入口",
      search: "悬浮 悬浮球 快捷入口 歌词 音乐 浮窗",
      nodeId: "float-settings-card"
    }
  ];

  THEME_ITEMS.forEach(function (item) {
    item.pageId = "page-theme-" + item.key;
  });

  function bootTheme() {
    if (window.__themeSettingsFlattened) return;
    var page = document.getElementById("page-theme");
    if (!page) return;
    var screen = page.querySelector(".page-generic-body");
    if (!screen) return;

    var source = Array.prototype.slice.call(screen.children);
    var visual = THEME_ITEMS.map(function (item) {
      return item.nodeId ? document.getElementById(item.nodeId) : source[item.index];
    }).filter(Boolean);
    var keep = source.filter(function (node) { return visual.indexOf(node) === -1 && node; });

    var anchor = page;
    THEME_ITEMS.forEach(function (item) {
      var made = makeItemPage(anchor, {
        id: item.pageId,
        title: item.title,
        backPage: "page-theme",
        bodyClass: "page-generic-body",
        onDone: function () {
          if (typeof window.openPage === "function") window.openPage("page-theme");
        }
      });
      anchor = made.section;
      var node = item.nodeId ? document.getElementById(item.nodeId) : source[item.index];
      if (node) {
        node.classList.add("settings-block-anchor");
        made.body.appendChild(node);
      }
    });

    replaceScreen(screen, keep);
    var directory = window.buildSettingsFlatDirectory({
      label: "外观设置",
      total: THEME_ITEMS.length + " 项",
      placeholder: "搜外观，比如：皮肤 / 背景 / 压暗",
      sections: buildSections(THEME_ITEMS)
    });
    screen.appendChild(directory.home);
    window.__themeSettingsFlattened = true;
  }

  // ---------------- 插件中心：2 组 6 项 ----------------
  var PLUGIN_ITEMS = [
    {
      key: "mode",
      section: "角色与工作包",
      title: "角色模式",
      subtitle: "纯 RP / 人机恋 · 按角色",
      search: "角色模式 纯RP 人机恋 模式",
      index: 1
    },
    {
      key: "toolbox",
      section: "角色与工作包",
      title: "能力状态",
      subtitle: "当前角色能接哪些能力",
      search: "能力状态 工具箱 能力 工具",
      index: 2
    },
    {
      key: "workpack",
      section: "角色与工作包",
      title: "角色工作包",
      subtitle: "文档 / SOP / 截图接活",
      search: "角色工作包 工作包 文档 SOP 截图",
      index: 3
    },
    {
      key: "life",
      section: "生活与任务",
      title: "生活记录与记忆",
      subtitle: "经期 / 账本 / 日记 / 记忆",
      search: "生活记录 记忆 经期 账本 日记",
      index: 4
    },
    {
      key: "tasks",
      section: "生活与任务",
      title: "最近任务",
      subtitle: "接过的活与失败重试",
      search: "最近任务 任务 失败 重试",
      index: 5
    },
    {
      key: "advanced",
      section: "生活与任务",
      title: "高级 · 更新感知",
      subtitle: "App 更新日志与角色感知",
      search: "高级 更新 日志 版本 感知",
      index: 6
    }
  ];

  PLUGIN_ITEMS.forEach(function (item) {
    item.pageId = "page-plugins-" + item.key;
  });

  function bootPlugins() {
    if (window.__pluginSettingsFlattened) return;
    var page = document.getElementById("page-plugins");
    if (!page) return;
    var screen = page.querySelector(".page-generic-body");
    if (!screen) return;

    var source = Array.prototype.slice.call(screen.children);
    var visual = [];
    PLUGIN_ITEMS.forEach(function (item) { visual.push(source[item.index]); });
    var keep = source.filter(function (node) { return visual.indexOf(node) === -1 && node; });

    var anchor = page;
    PLUGIN_ITEMS.forEach(function (item) {
      var made = makeItemPage(anchor, {
        id: item.pageId,
        title: item.title,
        backPage: "page-plugins",
        bodyClass: "page-generic-body",
        onDone: function () {
          if (typeof window.openPage === "function") window.openPage("page-plugins");
        }
      });
      anchor = made.section;
      var node = source[item.index];
      if (node) {
        node.classList.add("settings-block-anchor");
        made.body.appendChild(node);
      }
    });

    replaceScreen(screen, keep);
    var directory = window.buildSettingsFlatDirectory({
      label: "插件与能力",
      total: PLUGIN_ITEMS.length + " 项",
      placeholder: "搜能力，比如：工作包 / 记忆 / 更新",
      sections: buildSections(PLUGIN_ITEMS)
    });
    screen.appendChild(directory.home);
    window.__pluginSettingsFlattened = true;
  }

  // ---------------- 角色卡编辑：顶部三段定位 ----------------
  function bootChar() {
    if (window.__charEditorSectioned) return;
    var page = document.getElementById("page-char-setting");
    if (!page) return;
    var body = page.querySelector(".page-generic-body");
    if (!body) return;
    var children = Array.prototype.slice.call(body.children);
    var basicCard = children[1];
    var voiceCard = children[6];
    var voiceList = children[7];
    var personalityCard = children[8];
    var relationsCard = children[9];
    var actions = children[10];
    if (!basicCard || !voiceCard || !personalityCard || !actions) return;

    // 把「声音」整段挪到「人设关系」之后，和顶部三段顺序一致
    body.insertBefore(voiceCard, actions);
    body.insertBefore(voiceList, actions);

    function sectionTitle(text, id) {
      var wrap = document.createElement("div");
      wrap.className = "char-edit-section";
      wrap.id = id;
      var label = document.createElement("div");
      label.className = "settings-flat-title";
      label.textContent = text;
      wrap.appendChild(label);
      return wrap;
    }

    var basicTitle = sectionTitle("基本资料", "char-sec-basic");
    var relationTitle = sectionTitle("人设关系", "char-sec-relation");
    var voiceTitle = sectionTitle("声音", "char-sec-voice");
    body.insertBefore(basicTitle, basicCard);
    body.insertBefore(relationTitle, personalityCard);
    body.insertBefore(voiceTitle, voiceCard);

    // scrollIntoView 会连外层 .phone-screen 一起带动，iOS 上留下底部白条。
    // 这里只滚角色页自己的 .page-generic-body，并把外壳滚动位置钉回 0。
    var shell = page.closest(".phone-screen");
    function resetShellScroll() {
      if (shell && shell.scrollTop) shell.scrollTop = 0;
    }
    if (shell) {
      shell.addEventListener("scroll", resetShellScroll, { passive: true });
      resetShellScroll();
    }

    var tabs = document.createElement("div");
    tabs.className = "char-edit-tabs liquid-tabs liquid-soft";
    tabs.setAttribute("role", "tablist");
    var pill = document.createElement("div");
    pill.className = "liquid-tabs-pill";
    pill.setAttribute("aria-hidden", "true");
    tabs.appendChild(pill);
    var tabKeys = [
      { key: "basic", text: "基本资料" },
      { key: "relation", text: "人设关系" },
      { key: "voice", text: "声音" }
    ];
    var buttons = {};
    var currentKey = "basic";
    var liquid = null;
    var navLockUntil = 0;
    var spyLocked = false;

    function keyIndex(key) {
      for (var i = 0; i < tabKeys.length; i++) {
        if (tabKeys[i].key === key) return i;
      }
      return 0;
    }

    function scrollToSection(key) {
      resetShellScroll();
      var target = document.getElementById("char-sec-" + key);
      if (!target) return;
      var bodyRect = body.getBoundingClientRect();
      var targetRect = target.getBoundingClientRect();
      var top = body.scrollTop + targetRect.top - bodyRect.top - 4;
      body.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }

    function setActive(key) {
      currentKey = key;
      Object.keys(buttons).forEach(function (k) {
        buttons[k].classList.toggle("is-active", k === key);
        buttons[k].setAttribute("aria-selected", k === key ? "true" : "false");
      });
      if (liquid) liquid.setActive(keyIndex(key), { animate: true, silent: true, source: "sync" });
    }

    function activateFromDrag(index) {
      var tab = tabKeys[index];
      if (!tab) return;
      navLockUntil = Date.now() + 1200;
      spyLocked = true;
      setActive(tab.key);
      scrollToSection(tab.key);
    }

    function ensureLiquid() {
      if (liquid || !window.LiquidTabs || !tabs.offsetWidth) return;
      try {
        liquid = new window.LiquidTabs(tabs, {
          initial: keyIndex(currentKey),
          bindClicks: false,
          maxStretch: 1.34,
          stretchSpeed: 24,
          edgeMax: 6,
          contentFollow: 0,
          contentFade: 0,
          onChange: activateFromDrag
        });
        liquid.refresh();
        setActive(currentKey);
      } catch (e) {
        liquid = null;
      }
    }

    tabKeys.forEach(function (tab) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "char-edit-tab liquid-tab";
      btn.textContent = tab.text;
      btn.setAttribute("role", "tab");
      btn.addEventListener("click", function () {
        navLockUntil = Date.now() + 1000;
        spyLocked = true;
        setActive(tab.key);
        scrollToSection(tab.key);
      });
      tabs.appendChild(btn);
      buttons[tab.key] = btn;
    });

    page.insertBefore(tabs, body);
    setActive("basic");

    if (window.ResizeObserver) {
      var tabObserver = new ResizeObserver(ensureLiquid);
      tabObserver.observe(tabs);
    }
    window.addEventListener("load", ensureLiquid, { once: true });
    setTimeout(ensureLiquid, 700);

    var ticking = false;
    ["touchstart", "wheel", "pointerdown"].forEach(function (evt) {
      body.addEventListener(evt, function () { spyLocked = false; }, { passive: true });
    });
    body.addEventListener("scroll", function () {
      if (spyLocked) return;
      if (Date.now() < navLockUntil) return;
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        var current = "basic";
        var bodyRect = body.getBoundingClientRect();
        var threshold = bodyRect.top + 44;
        tabKeys.forEach(function (tab) {
          var el = document.getElementById("char-sec-" + tab.key);
          if (el && el.getBoundingClientRect().top <= threshold) current = tab.key;
        });
        setActive(current);
      });
    }, { passive: true });

    window.__charEditorSectioned = true;
  }

  function boot() {
    bootGroup();
    bootTheme();
    bootPlugins();
    bootChar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
