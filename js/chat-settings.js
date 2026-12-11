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
      key: "mute",
      section: "聊天工具",
      title: "消息免打扰",
      subtitle: "这个聊天不响提示音",
      search: "消息免打扰 静音 提示音 通知",
      indices: []
    },
    {
      key: "video-bg",
      section: "聊天工具",
      title: "视频通话背景",
      subtitle: "换掉通话里的模糊底图",
      search: "视频通话 背景 通话底图 视频",
      indices: []
    },
    {
      key: "stickers",
      section: "聊天工具",
      title: "表情库",
      subtitle: "打开全局表情包库",
      search: "表情 表情库 表情包 贴纸",
      indices: []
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
      key: "interaction",
      section: "主动与时间",
      title: "互动设置",
      subtitle: "点赞、评论、发圈、主动消息",
      search: "互动 点赞 评论 概率 朋友圈 主动消息 追发 闹钟",
      indices: []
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

  function activeCharIdSafe() {
    try { return String((window.getActiveChatCharId ? window.getActiveChatCharId() : "") || ""); } catch (e) { return ""; }
  }

  function activeCharSafe() {
    try { return (typeof window.getActiveCharacter === "function") ? window.getActiveCharacter() : null; } catch (e) { return null; }
  }

  function formatLocalDateTime(ms) {
    var d = new Date(Number(ms) || 0);
    if (!Number(ms)) return "";
    var pad = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function mountMuteInline() {
    var page = document.getElementById("page-chat-setting-mute");
    if (!page) return false;
    var screen = page.querySelector(".ios-setting-screen");
    if (!screen) return false;
    var id = activeCharIdSafe();
    var c = activeCharSafe();
    var muted = !!(window.MomoChatTools && window.MomoChatTools.isMuted(id));
    screen.innerHTML =
      '<div class="settings-inline-panel chat-tool-inline">' +
        '<div class="settings-inline-tip">只影响这个聊天的提示音和聊天内提醒，不会挡住角色发来的消息。</div>' +
        '<div class="ios-card-group">' +
          '<div class="ios-cell-row chat-tool-row">' +
            '<div class="ios-cell-left">' +
              '<span class="ios-cell-main">消息免打扰</span>' +
              '<span class="ios-cell-sub">' + (c && c.name ? escapeInlineHtml(c.name) + ' · ' : '') + '这个聊天不响提示音</span>' +
            '</div>' +
            '<div class="ios-toggle-switch' + (muted ? ' active' : '') + '" id="chat-tool-mute-toggle"><div class="ios-toggle-thumb"></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="chat-tool-status" id="chat-tool-mute-status">' + (muted ? '已静音这个聊天' : '当前会正常响提示音') + '</div>' +
      '</div>';
    var toggle = screen.querySelector("#chat-tool-mute-toggle");
    var status = screen.querySelector("#chat-tool-mute-status");
    if (toggle) toggle.onclick = function () {
      var next = !window.MomoChatTools.isMuted(id);
      window.MomoChatTools.setMuted(id, next);
      toggle.classList.toggle("active", next);
      if (status) status.textContent = next ? "已静音这个聊天" : "当前会正常响提示音";
    };
    return true;
  }

  function mountVideoBgInline() {
    var page = document.getElementById("page-chat-setting-video-bg");
    if (!page) return false;
    var screen = page.querySelector(".ios-setting-screen");
    if (!screen) return false;
    var id = activeCharIdSafe();
    var c = activeCharSafe();
    var current = (window.MomoChatTools && window.MomoChatTools.getVideoBg(id)) || "";
    screen.innerHTML =
      '<div class="settings-inline-panel chat-tool-inline">' +
        '<div class="settings-inline-tip">只换视频通话里角色背后的模糊底图，不动角色头像。建议选一张横向、不太花的图。</div>' +
        '<div class="ios-card-group chat-tool-card">' +
          '<div class="chat-video-bg-preview' + (current ? ' has-image' : '') + '" id="chat-video-bg-preview">' +
            (current ? '<img src="' + escapeInlineHtml(current) + '" alt="" />' : '<span>还没有设置背景</span>') +
          '</div>' +
          '<div class="chat-video-bg-actions">' +
            '<button type="button" class="chat-tool-btn primary" id="chat-video-bg-pick">选择背景</button>' +
            '<button type="button" class="chat-tool-btn" id="chat-video-bg-clear">清除</button>' +
          '</div>' +
          '<input type="file" id="chat-video-bg-file" accept="image/*" style="display:none;" />' +
        '</div>' +
        '<div class="chat-tool-status" id="chat-video-bg-status">' + (current ? '已设置 · 下次视频通话生效' : '未设置 · 视频通话会使用角色头像做底图') + '</div>' +
      '</div>';
    var preview = screen.querySelector("#chat-video-bg-preview");
    var pick = screen.querySelector("#chat-video-bg-pick");
    var clear = screen.querySelector("#chat-video-bg-clear");
    var file = screen.querySelector("#chat-video-bg-file");
    var status = screen.querySelector("#chat-video-bg-status");
    function paint(url) {
      if (!preview) return;
      preview.classList.toggle("has-image", !!url);
      preview.innerHTML = url ? '<img src="' + escapeInlineHtml(url) + '" alt="" />' : '<span>还没有设置背景</span>';
    }
    if (pick && file) {
      pick.onclick = function () { file.click(); };
      file.onchange = function () {
        var f = file.files && file.files[0];
        if (!f) return;
        if (status) status.textContent = "正在压缩图片…";
        window.MomoChatTools.compressImage(f, 720, 0.72).then(function (url) {
          window.MomoChatTools.setVideoBg(id, url);
          paint(url);
          if (status) status.textContent = "已设置 · 下次视频通话生效";
          try { if (typeof window.refreshCallVideoBackground === "function") window.refreshCallVideoBackground(); } catch (e) {}
        }).catch(function () {
          if (status) status.textContent = "这张图没读出来，换一张试试";
        });
        file.value = "";
      };
    }
    if (clear) clear.onclick = function () {
      window.MomoChatTools.setVideoBg(id, "");
      paint("");
      if (status) status.textContent = "已清除 · 视频通话会使用角色头像做底图";
      try { if (typeof window.refreshCallVideoBackground === "function") window.refreshCallVideoBackground(); } catch (e) {}
    };
    return true;
  }

  function mountStickerEntryInline() {
    var page = document.getElementById("page-chat-setting-stickers");
    if (!page) return false;
    var screen = page.querySelector(".ios-setting-screen");
    if (!screen) return false;
    screen.innerHTML =
      '<div class="settings-inline-panel chat-tool-inline">' +
        '<div class="settings-inline-tip">表情包库是全局共用的，所有角色都能发。这里只是聊天详情里的快捷入口，管理和导入还在「微信 → 我 → 表情包库」。</div>' +
        '<div class="ios-card-group">' +
          '<div class="ios-cell-row chat-tool-row" id="chat-tool-open-stickers">' +
            '<div class="ios-cell-left">' +
              '<span class="ios-cell-main">打开表情包库</span>' +
              '<span class="ios-cell-sub">导入、分类、改名字、改说明、删除</span>' +
            '</div>' +
            '<span class="chat-tool-chevron">›</span>' +
          '</div>' +
        '</div>' +
      '</div>';
    var row = screen.querySelector("#chat-tool-open-stickers");
    if (row) row.onclick = function () {
      if (typeof window.renderStickerPage === "function") window.renderStickerPage();
      if (typeof openPage === "function") openPage("page-stickers");
    };
    return true;
  }

  function mountInteractionInline() {
    var page = document.getElementById("page-chat-setting-interaction");
    if (!page) return false;
    var screen = page.querySelector(".ios-setting-screen");
    if (!screen) return false;
    var id = activeCharIdSafe();
    var c = activeCharSafe();
    if (!id) {
      screen.innerHTML = '<div class="settings-inline-panel"><div class="settings-inline-empty">先打开一个角色单聊，再来调互动设置。</div></div>';
      return true;
    }
    var ps = (window.MomoProactive && window.MomoProactive.get) ? window.MomoProactive.get(id) : {};
    var ms = (window.MomentsAuto && window.MomentsAuto.getSettings) ? window.MomentsAuto.getSettings(id) : {};
    var like = Number(ms.likeChance);
    var comment = Number(ms.commentChance);
    if (!Number.isFinite(like)) like = 80;
    if (!Number.isFinite(comment)) comment = 60;
    var autoMoment = ms.autoMomentEnabled === true;
    var momentMin = Number(ms.autoMomentMinH) || 12;
    var momentMax = Number(ms.autoMomentMaxH) || 72;
    if (momentMax < momentMin) momentMax = momentMin;
    var autoMsg = !!ps.bgActive;
    var msgMin = Number(ps.bgIntervalMinH) || 12;
    var msgMax = Number(ps.bgIntervalMaxH) || 72;
    if (msgMax < msgMin) msgMax = msgMin;
    var followUp = !!ps.followUp;
    var alarmAt = Number(ps.alarmAt) || 0;

    screen.innerHTML =
      '<div class="settings-inline-panel interaction-inline">' +
        '<div class="settings-inline-tip">这些开关只影响当前角色。自动行为会按你设的节奏发生，不会一次刷屏。</div>' +

        '<div class="ios-card-group interaction-card">' +
          '<div class="interaction-card-head">点赞与评论</div>' +
          '<div class="interaction-range-row">' +
            '<div class="interaction-range-label"><span>点赞概率</span><strong id="int-like-val">' + like + '%</strong></div>' +
            '<input type="range" id="int-like" min="0" max="100" step="5" value="' + like + '" />' +
          '</div>' +
          '<div class="interaction-range-row">' +
            '<div class="interaction-range-label"><span>评论概率</span><strong id="int-comment-val">' + comment + '%</strong></div>' +
            '<input type="range" id="int-comment" min="0" max="100" step="5" value="' + comment + '" />' +
          '</div>' +
          '<div class="interaction-help">你发朋友圈后，角色按这两个概率决定点不点赞、留不留评论。0% 就是完全不动作。</div>' +
        '</div>' +

        '<div class="ios-card-group interaction-card">' +
          '<div class="ios-cell-row chat-tool-row">' +
            '<div class="ios-cell-left">' +
              '<span class="ios-cell-main">自动发朋友圈</span>' +
              '<span class="ios-cell-sub">按时间自己发，不用等你先聊满多少条</span>' +
            '</div>' +
            '<div class="ios-toggle-switch' + (autoMoment ? ' active' : '') + '" id="int-auto-moment-toggle"><div class="ios-toggle-thumb"></div></div>' +
          '</div>' +
          '<div class="interaction-inline-row">' +
            '<span>间隔</span>' +
            '<input type="number" id="int-moment-min" min="1" max="72" value="' + momentMin + '" />' +
            '<span>到</span>' +
            '<input type="number" id="int-moment-max" min="1" max="72" value="' + momentMax + '" />' +
            '<span>小时</span>' +
          '</div>' +
          '<div class="interaction-action-row">' +
            '<span class="interaction-next" id="int-moment-next">' + (window.MomentsAuto && window.MomentsAuto.nextText ? escapeInlineHtml(window.MomentsAuto.nextText(id)) : '') + '</span>' +
            '<button type="button" class="chat-tool-btn primary" id="int-post-moment-now">立刻发一条</button>' +
          '</div>' +
        '</div>' +

        '<div class="ios-card-group interaction-card">' +
          '<div class="ios-cell-row chat-tool-row">' +
            '<div class="ios-cell-left">' +
              '<span class="ios-cell-main">自动发消息</span>' +
              '<span class="ios-cell-sub">到点让角色主动找你</span>' +
            '</div>' +
            '<div class="ios-toggle-switch' + (autoMsg ? ' active' : '') + '" id="int-auto-msg-toggle"><div class="ios-toggle-thumb"></div></div>' +
          '</div>' +
          '<div class="interaction-inline-row">' +
            '<span>间隔</span>' +
            '<input type="number" id="int-msg-min" min="1" max="72" value="' + msgMin + '" />' +
            '<span>到</span>' +
            '<input type="number" id="int-msg-max" min="1" max="72" value="' + msgMax + '" />' +
            '<span>小时</span>' +
          '</div>' +
          '<div class="interaction-inline-row interaction-alarm-row">' +
            '<span>闹钟</span>' +
            '<input type="datetime-local" id="int-alarm" value="' + formatLocalDateTime(alarmAt) + '" />' +
            '<button type="button" class="chat-tool-mini-btn" id="int-alarm-clear">清除</button>' +
          '</div>' +
          '<div class="ios-cell-row chat-tool-row interaction-followup-row">' +
            '<div class="ios-cell-left">' +
              '<span class="ios-cell-main">追发</span>' +
              '<span class="ios-cell-sub">你一直没回时，角色会自己再补一条；每轮主动消息最多追一次</span>' +
            '</div>' +
            '<div class="ios-toggle-switch' + (followUp ? ' active' : '') + '" id="int-followup-toggle"><div class="ios-toggle-thumb"></div></div>' +
          '</div>' +
          '<div class="interaction-action-row">' +
            '<span class="interaction-next" id="int-msg-next">' + (window.MomoProactive && window.MomoProactive.nextText ? escapeInlineHtml(window.MomoProactive.nextText(id)) : '') + '</span>' +
            '<button type="button" class="chat-tool-btn" id="int-proactive-now">现在发一条</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    var likeInput = screen.querySelector("#int-like");
    var likeVal = screen.querySelector("#int-like-val");
    var commentInput = screen.querySelector("#int-comment");
    var commentVal = screen.querySelector("#int-comment-val");
    var autoMomentToggle = screen.querySelector("#int-auto-moment-toggle");
    var momentMinInput = screen.querySelector("#int-moment-min");
    var momentMaxInput = screen.querySelector("#int-moment-max");
    var momentNext = screen.querySelector("#int-moment-next");
    var postMomentBtn = screen.querySelector("#int-post-moment-now");
    var autoMsgToggle = screen.querySelector("#int-auto-msg-toggle");
    var msgMinInput = screen.querySelector("#int-msg-min");
    var msgMaxInput = screen.querySelector("#int-msg-max");
    var msgNext = screen.querySelector("#int-msg-next");
    var alarmInput = screen.querySelector("#int-alarm");
    var alarmClear = screen.querySelector("#int-alarm-clear");
    var followUpToggle = screen.querySelector("#int-followup-toggle");
    var proactiveNow = screen.querySelector("#int-proactive-now");

    function refreshMomentNext() {
      if (momentNext && window.MomentsAuto && window.MomentsAuto.nextText) momentNext.textContent = window.MomentsAuto.nextText(id);
    }
    function refreshMsgNext() {
      if (msgNext && window.MomoProactive && window.MomoProactive.nextText) msgNext.textContent = window.MomoProactive.nextText(id);
    }
    function saveMomentChance() {
      var like = Math.max(0, Math.min(100, parseInt(likeInput.value, 10) || 0));
      var comment = Math.max(0, Math.min(100, parseInt(commentInput.value, 10) || 0));
      if (likeVal) likeVal.textContent = like + "%";
      if (commentVal) commentVal.textContent = comment + "%";
      if (window.MomentsAuto && window.MomentsAuto.saveSettings) {
        window.MomentsAuto.saveSettings(id, { likeChance: like, commentChance: comment });
      }
    }
    function saveMomentRange() {
      var min = Math.max(1, Math.min(72, parseInt(momentMinInput.value, 10) || 12));
      var max = Math.max(min, Math.min(72, parseInt(momentMaxInput.value, 10) || 72));
      momentMinInput.value = min;
      momentMaxInput.value = max;
      if (window.MomentsAuto && window.MomentsAuto.saveSettings) {
        window.MomentsAuto.saveSettings(id, { autoMomentMinH: min, autoMomentMaxH: max });
      }
      refreshMomentNext();
    }
    function saveMsgRange() {
      var min = Math.max(1, Math.min(72, parseInt(msgMinInput.value, 10) || 12));
      var max = Math.max(min, Math.min(72, parseInt(msgMaxInput.value, 10) || 72));
      msgMinInput.value = min;
      msgMaxInput.value = max;
      if (window.MomoProactive && window.MomoProactive.save) {
        window.MomoProactive.save(id, {
          bgIntervalMinH: min,
          bgIntervalMaxH: max,
          bgIntervalVal: min + Math.floor(Math.random() * (max - min + 1)),
          bgIntervalUnit: "hours"
        });
      }
      refreshMsgNext();
    }
    if (likeInput) {
      likeInput.oninput = function () {
        if (likeVal) likeVal.textContent = likeInput.value + "%";
        saveMomentChance();
      };
    }
    if (commentInput) {
      commentInput.oninput = function () {
        if (commentVal) commentVal.textContent = commentInput.value + "%";
        saveMomentChance();
      };
    }
    if (autoMomentToggle) autoMomentToggle.onclick = function () {
      var next = !autoMomentToggle.classList.contains("active");
      autoMomentToggle.classList.toggle("active", next);
      if (window.MomentsAuto && window.MomentsAuto.saveSettings) {
        window.MomentsAuto.saveSettings(id, { autoMomentEnabled: next });
      }
      refreshMomentNext();
    };
    if (momentMinInput) momentMinInput.onchange = saveMomentRange;
    if (momentMaxInput) momentMaxInput.onchange = saveMomentRange;
    if (postMomentBtn) postMomentBtn.onclick = function () {
      if (postMomentBtn.disabled) return;
      postMomentBtn.disabled = true;
      postMomentBtn.textContent = "发送中…";
      var done = function () {
        postMomentBtn.disabled = false;
        postMomentBtn.textContent = "立刻发一条";
        refreshMomentNext();
      };
      if (window.MomentsAuto && window.MomentsAuto.postNow) {
        Promise.resolve(window.MomentsAuto.postNow()).then(done).catch(done);
      } else {
        done();
      }
    };
    if (autoMsgToggle) autoMsgToggle.onclick = function () {
      var next = !autoMsgToggle.classList.contains("active");
      autoMsgToggle.classList.toggle("active", next);
      if (window.MomoProactive && window.MomoProactive.save) {
        var min = Math.max(1, Math.min(72, parseInt(msgMinInput.value, 10) || 12));
        var max = Math.max(min, Math.min(72, parseInt(msgMaxInput.value, 10) || 72));
        window.MomoProactive.save(id, {
          bgActive: next,
          bgIntervalMinH: min,
          bgIntervalMaxH: max,
          bgIntervalVal: next ? (min + Math.floor(Math.random() * (max - min + 1))) : 1,
          bgIntervalUnit: "hours"
        });
      }
      refreshMsgNext();
    };
    if (msgMinInput) msgMinInput.onchange = saveMsgRange;
    if (msgMaxInput) msgMaxInput.onchange = saveMsgRange;
    if (followUpToggle) followUpToggle.onclick = function () {
      var next = !followUpToggle.classList.contains("active");
      followUpToggle.classList.toggle("active", next);
      if (window.MomoProactive && window.MomoProactive.save) window.MomoProactive.save(id, { followUp: next });
    };
    if (alarmInput) alarmInput.onchange = function () {
      var raw = String(alarmInput.value || "").trim();
      var at = raw ? new Date(raw).getTime() : 0;
      if (!Number.isFinite(at) || at <= 0) at = 0;
      if (window.MomoProactive && window.MomoProactive.save) window.MomoProactive.save(id, { alarmAt: at });
      refreshMsgNext();
    };
    if (alarmClear) alarmClear.onclick = function () {
      alarmInput.value = "";
      if (window.MomoProactive && window.MomoProactive.save) window.MomoProactive.save(id, { alarmAt: 0 });
      refreshMsgNext();
    };
    if (proactiveNow) proactiveNow.onclick = function () {
      if (typeof window.triggerProactiveMessageNow === "function") window.triggerProactiveMessageNow();
      setTimeout(refreshMsgNext, 1800);
    };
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
      archive: function () { if (window.mountArchiveInline) window.mountArchiveInline(); },
      mute: mountMuteInline,
      'video-bg': mountVideoBgInline,
      stickers: mountStickerEntryInline,
      interaction: mountInteractionInline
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
