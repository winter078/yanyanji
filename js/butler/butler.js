(function () {
  'use strict';

  // 小手机内置管家：只做功能介绍、世界书分类和本地数据整理。
  // 它不是角色，不参与恋爱/RP；所有写入都先出预览，用户点确认才执行。

  var THREAD_KEY = 'momo_butler_thread_v1';
  var WINDOWS_KEY = 'momo_butler_windows_v1';
  var WINDOWS_LIMIT = 24;
  var UNDO_KEY = 'momo_butler_undo_v1';
  var SETTINGS_KEY = 'momo_butler_settings_v1';
  var THREAD_MAX = 40;
  var windows = [];
  var activeWindowId = '';
  var renameTargetId = '';
  var STANDARD_CATS = ['世界观', '人物', '规则', '剧情', '文风', '备查'];
  var DEFAULT_PERSONA = '说话直接、简短，不卖萌；先给结论，再给步骤。';
  var PERSONA_PRESETS = {
    direct: DEFAULT_PERSONA,
    soft: '语气温和耐心，先安抚再给步骤；不卖萌、不暧昧。',
    sharp: '说话冷静克制，可以轻微揶揄，但不骂人、不人身攻击；先给结论。',
    brief: '只说必要的结论和步骤，不解释原理，不闲聊。'
  };

  var FEATURES = [
    {
      title: '管家与模型',
      keys: ['管家', '接API', '接 API', 'API吗', 'API', '接api', '模型', '大模型', 'token', '收费', '上传'],
      where: '桌面「管家」App → 右上角设置；默认模型在桌面「设置」App',
      steps: '管家默认跟随「设置」里的模型；也可以在管家右上角设置里单独填一套 API，只影响管家，不动角色聊天。配了模型：问答和世界书分类会调用模型，回答更细，也会产生 token；没配模型：只跑内置手册和关键词规则，能查入口，但不能真正读世界书内容。',
      note: '只有你主动提问或点整理时，当前问题、最近几句对话和要整理的书目摘要才会发给模型；本地数据不会整包上传。'
    },
    {
      title: '世界书',
      keys: ['世界书', '书箱', '信封', '分类', '标签', '收件人'],
      where: '桌面第一屏的「世界书」App（✨ 图标）',
      steps: '点右上「＋」新建一本书，填书名、简介、分类标签和收件人；已经建好的书，点信封进入详情，右上「改」就能改标签。书箱上方有分类筛选。也可以直接跟我说“帮我写一本……”，我会先出草稿，你确认后再放进书箱。',
      note: '聊天里只想控制生效范围：聊天设定 → 世界书开关 → 下面的「书箱与分类」可直接进书箱。'
    },
    {
      title: '聊天与聊天设定',
      keys: ['聊天设定', '聊天设置', '世界书开关', '记忆卡片', '提示词', '角色设定'],
      where: '微信聊天页右上角「…」',
      steps: '「…」里有聊天设定：世界书开关、记忆卡片、提示词预设、角色设定和聊天外观都在这里。世界书开关只控制当前聊天用哪些书，不负责改分类。',
      note: '要给世界书分类、改收件人，走「聊天设定 → 世界书开关 → 书箱与分类」。'
    },
    {
      title: '角色与群聊',
      keys: ['角色', '群聊', '新建角色', '角色卡', '小号', '通讯录'],
      where: '微信通讯录 / 聊天页',
      steps: '通讯录里可以新建、编辑角色；聊天页可以切小号、拉群聊、发起语音通话。角色设定和世界观是分开的，角色卡管人物，世界书管背景和规则。',
      note: ''
    },
    {
      title: '外观主题',
      keys: ['外观', '主题', '壁纸', '深色', '浅色', '字体', '图标'],
      where: '桌面「外观」App',
      steps: '外观 App 里改壁纸、主题色、深色/浅色和图标质感。聊天页的字体、气泡和背景在「聊天设定 → 聊天外观」。',
      note: ''
    },
    {
      title: '设置 / API',
      keys: ['设置', 'API', 'Key', '模型', '接口', '端点', 'token'],
      where: '桌面「设置」App',
      steps: '设置里填 API Key、接口地址和聊天模型；生图模型、视觉模型、伴读模型也在里面。管家和聊天共用这一套模型配置。',
      note: '没配模型时，管家只能用手册回答，不能读世界书内容做智能分类。'
    },
    {
      title: '预设 / 提示词',
      keys: ['预设', '提示词', 'prompt', '酒馆', '聊天预设', '世界书导入'],
      where: '桌面「预设」App；聊天设定 → 提示词预设',
      steps: '预设 App 管理聊天提示词、条目开关和本地存档。导入 .nuopreset 或带 blocks / prompts 的聊天预设，会走这里，不会当成世界书。',
      note: ''
    },
    {
      title: '应用商店 / 插件',
      keys: ['应用商店', '插件', '下载', '安装', '扩展'],
      where: '桌面「应用商店」「插件中心」App',
      steps: '应用商店装新 App；插件中心管高级扩展。装完的 App 会回桌面，长按可拖动或删除。',
      note: ''
    },
    {
      title: '音乐 / 伴读 / 一起看',
      keys: ['音乐', '歌词', '一起听', '伴读', '阅读', '一起看', '看电影'],
      where: '桌面「音乐」「伴读阅读」「一起看」App',
      steps: '音乐 App 管播放、歌词和一起听；伴读导入电子书后角色会评论；一起看是双人同步观影。三个都支持角色参与。',
      note: ''
    },
    {
      title: '小紫书 / 我说 / 长椅 / 论坛',
      keys: ['小紫书', '笔记', '我说', '长椅', '论坛', '发帖', '树洞'],
      where: '桌面对应 App',
      steps: '小紫书是双列笔记和发布；我说是纸页/录音式记录；长椅是角色树洞和自动发帖；论坛是偏公共讨论的板块。',
      note: ''
    },
    {
      title: '生活工具',
      keys: ['记账', '健康', '倒数日', '相册', '照片', '日历', '开销'],
      where: '桌面对应 App',
      steps: '记账、健康、倒数日、相册都在桌面。相册支持分类、收藏和角色看图；健康 App 管周期和身体记录。',
      note: ''
    },
    {
      title: '本地数据',
      keys: ['本地数据', '存储', '缓存', '备份', '导出', '清理', '占用'],
      where: '微信「我」→ 设置 / 存储中心（也是桌面「设置」App）',
      steps: '设置页往下有「📦 存储中心」：能看到本地占用、导出完整备份、导入备份和持久化保护。清理前先导出备份；换设备或手动清站点数据后，要靠备份导入恢复。',
      note: '管家不会直接删数据；真要清理，先扫描给方案，你确认后再动。'
    }
  ];

  var GUIDE_BLOCK = FEATURES.map(function (f, i) {
    return (i + 1) + '. ' + f.title + '｜入口：' + f.where + '｜步骤：' + f.steps + (f.note ? '｜补充：' + f.note : '');
  }).join('\n');

  var thread = [];
  var busy = false;

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function fmt(s) { return esc(s).replace(/\n/g, '<br>'); }

  function toast(msg) {
    if (window.wxToast) return window.wxToast(msg);
    if (window.showToast) return window.showToast(msg);
    try { console.log('[管家]', msg); } catch (e) {}
  }

  function app() { return window.appData || {}; }

  function settings() {
    var def = { separate: false, apiKey: '', apiBase: '', model: '', persona: DEFAULT_PERSONA };
    try {
      var raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      if (!raw || typeof raw !== 'object') return def;
      return {
        separate: !!raw.separate,
        apiKey: String(raw.apiKey || ''),
        apiBase: String(raw.apiBase || ''),
        model: String(raw.model || ''),
        persona: String(raw.persona || DEFAULT_PERSONA)
      };
    } catch (e) { return def; }
  }

  function saveSettingsStore(s) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {}
  }

  function mainModelConfig() {
    var a = app();
    return {
      key: String(a.apiKey || '').trim(),
      base: String(a.apiBase || '').trim().replace(/\/+$/, ''),
      model: String(a.model || '').trim(),
      source: 'main'
    };
  }

  function effectiveConfig() {
    var s = settings();
    if (s.separate) {
      return {
        key: String(s.apiKey || '').trim(),
        base: String(s.apiBase || '').trim().replace(/\/+$/, ''),
        model: String(s.model || '').trim(),
        source: 'butler'
      };
    }
    return mainModelConfig();
  }

  function books() {
    try { return (window.WB && typeof window.WB.books === 'function') ? (window.WB.books() || []) : []; } catch (e) { return []; }
  }

  function categoryOf(book) {
    try { return (window.WB && window.WB.category) ? window.WB.category(book) : (String(book && book.category || '').trim() || '未分类'); } catch (e) { return '未分类'; }
  }

  function chars() {
    try {
      if (typeof window.getCharacters === 'function') return window.getCharacters() || [];
    } catch (e) {}
    try { return JSON.parse(localStorage.getItem('momo_characters') || '[]') || []; } catch (e2) { return []; }
  }

  function facts() {
    var bs = books();
    var catMap = {};
    bs.forEach(function (b) {
      var c = categoryOf(b);
      catMap[c] = (catMap[c] || 0) + 1;
    });
    var cats = Object.keys(catMap).sort(function (a, b) { return catMap[b] - catMap[a]; });
    var cfg = effectiveConfig();
    var configured = !!(cfg.key && cfg.base && cfg.model);
    return {
      books: bs.length,
      chars: chars().length,
      categories: cats,
      categoryCount: cats.length,
      model: cfg.model,
      source: cfg.source,
      separate: cfg.source === 'butler',
      configured: configured
    };
  }

  function factsLine() {
    var f = facts();
    return '现在读到 ' + f.books + ' 本世界书、' + f.chars + ' 个角色。';
  }

  function loadThread() {
    try {
      var raw = JSON.parse(localStorage.getItem(THREAD_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (m) { return m && (m.role === 'user' || m.role === 'assistant'); }).slice(-THREAD_MAX);
    } catch (e) { return []; }
  }

  function newWindowId() {
    return 'bw_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function cleanMessages(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (m) { return m && (m.role === 'user' || m.role === 'assistant'); }).slice(-THREAD_MAX);
  }

  function titleFromText(text) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) return '新的对话';
    return s.length > 20 ? s.slice(0, 20) + '…' : s;
  }

  function titleFromMessages(list) {
    if (!Array.isArray(list)) return '新的对话';
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m && m.role === 'user' && !m.welcome && m.text) return titleFromText(m.text);
    }
    return '新的对话';
  }

  function currentWindow() {
    for (var i = 0; i < windows.length; i++) {
      if (windows[i].id === activeWindowId) return windows[i];
    }
    return windows[0] || null;
  }

  function writeWindowsStore() {
    try {
      localStorage.setItem(WINDOWS_KEY, JSON.stringify({
        v: 1,
        activeId: activeWindowId,
        windows: windows
      }));
    } catch (e) {
      toast('窗口存档空间不够了，先删掉几个旧窗口');
    }
  }

  function adoptWindows() {
    try {
      var raw = JSON.parse(localStorage.getItem(WINDOWS_KEY) || 'null');
      var list = raw && Array.isArray(raw.windows) ? raw.windows : null;
      if (list && list.length) {
        windows = list.map(function (w) {
          var msgs = cleanMessages(w.messages);
          var name = String(w.name || '').trim() || titleFromMessages(msgs);
          return {
            id: w.id || newWindowId(),
            name: name,
            named: !!w.named,
            createdAt: Number(w.createdAt) || Date.now(),
            updatedAt: Number(w.updatedAt) || Date.now(),
            messages: msgs
          };
        });
        activeWindowId = raw.activeId || '';
        var hasActive = false;
        for (var i = 0; i < windows.length; i++) {
          if (windows[i].id === activeWindowId) { hasActive = true; break; }
        }
        if (!hasActive) activeWindowId = windows[0].id;
        return;
      }
    } catch (e) {}

    // 老的单线程自动升级成第一个窗口，不丢原来的对话
    var legacy = loadThread();
    var now = Date.now();
    var createdAt = legacy.length && legacy[0].at ? legacy[0].at : now;
    var updatedAt = legacy.length && legacy[legacy.length - 1].at ? legacy[legacy.length - 1].at : now;
    var first = {
      id: newWindowId(),
      name: titleFromMessages(legacy),
      named: false,
      createdAt: createdAt,
      updatedAt: updatedAt,
      messages: legacy
    };
    windows = [first];
    activeWindowId = first.id;
    writeWindowsStore();
  }

  function loadWindowsState() {
    windows = [];
    activeWindowId = '';
    adoptWindows();
    var w = currentWindow();
    thread = w ? w.messages.slice() : [];
  }

  function saveThread() {
    var w = currentWindow();
    if (w) {
      w.messages = thread.slice(-THREAD_MAX);
      w.updatedAt = Date.now();
      writeWindowsStore();
    }
    try { localStorage.setItem(THREAD_KEY, JSON.stringify(thread.slice(-THREAD_MAX))); } catch (e) {}
  }

  function maybeAutoName() {
    var w = currentWindow();
    if (!w || w.named) return;
    var firstUser = null;
    for (var i = 0; i < thread.length; i++) {
      if (thread[i] && thread[i].role === 'user') { firstUser = thread[i]; break; }
    }
    if (!firstUser) return;
    var next = titleFromText(firstUser.text);
    if (next && next !== w.name) w.name = next;
  }

  function timeLabel(ts) {
    var t = Number(ts) || Date.now();
    var diff = Date.now() - t;
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.max(1, Math.floor(diff / 60000)) + ' 分钟前';
    var d = new Date(t);
    var now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    var hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    if (sameDay) return '今天 ' + hm;
    var y = new Date(now.getTime() - 86400000);
    if (d.getFullYear() === y.getFullYear() && d.getMonth() === y.getMonth() && d.getDate() === y.getDate()) return '昨天 ' + hm;
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function visibleCount(w) {
    if (!w || !Array.isArray(w.messages)) return 0;
    return w.messages.filter(function (m) { return m && !m.welcome && (m.role === 'user' || m.role === 'assistant'); }).length;
  }

  function renderHeader() {
    var w = currentWindow();
    var nameEl = $('butler-current-title');
    if (nameEl) nameEl.textContent = (w && w.name) || '新的对话';
    var titleBtn = $('butler-title-btn');
    if (titleBtn) titleBtn.title = '窗口存档 · 共 ' + windows.length + ' 个窗口';
  }

  function sortedWindows() {
    return windows.slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  }

  function renderArchiveList() {
    var listEl = $('butler-archive-list');
    if (!listEl) return;
    var countEl = $('butler-archive-count');
    if (countEl) countEl.textContent = '共 ' + windows.length + ' 个';
    var currentEl = $('butler-archive-current-name');
    var w = currentWindow();
    if (currentEl) currentEl.textContent = (w && w.name) || '新的对话';

    var rows = sortedWindows();
    listEl.innerHTML = rows.map(function (item) {
      var active = item.id === activeWindowId;
      var count = visibleCount(item);
      return '<div class="butler-archive-row' + (active ? ' is-current' : '') + '" data-id="' + esc(item.id) + '" role="button" tabindex="0">' +
        '<div class="butler-archive-main">' +
          '<div class="butler-archive-name"><span class="butler-archive-name-text">' + esc(item.name || '新的对话') + '</span>' +
            (active ? '<span class="butler-archive-badge">当前</span>' : '') +
          '</div>' +
          '<div class="butler-archive-meta">' + count + ' 条对话 · ' + timeLabel(item.updatedAt) + '</div>' +
        '</div>' +
        '<div class="butler-archive-acts">' +
          '<button type="button" class="butler-archive-act" data-act="rename" title="重命名">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>' +
          '</button>' +
          '<button type="button" class="butler-archive-act danger" data-act="delete" title="删除窗口">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6l-1-14"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>' +
          '</button>' +
        '</div>' +
      '</div>';
    }).join('') || '<div class="butler-archive-empty">还没有窗口，点上面「新建窗口」开一个。</div>';
  }

  function openArchive() {
    closeSettings();
    renderHeader();
    renderArchiveList();
    var mask = $('butler-archive-mask');
    if (mask) mask.classList.add('show');
  }

  function closeArchive() {
    var mask = $('butler-archive-mask');
    if (mask) mask.classList.remove('show');
  }

  function createNewWindow() {
    if (busy) { toast('等管家这次回答完再开新窗口'); return; }
    var cur = currentWindow();
    if (cur && visibleCount(cur) === 0 && !cur.named) {
      closeArchive();
      toast('当前窗口还是空的，直接在这里继续说就行');
      return;
    }
    saveThread();
    if (windows.length >= WINDOWS_LIMIT) {
      toast('窗口最多留 ' + WINDOWS_LIMIT + ' 个，先删掉几个旧窗口');
      return;
    }
    var now = Date.now();
    var w = {
      id: newWindowId(),
      name: '新的对话',
      named: false,
      createdAt: now,
      updatedAt: now,
      messages: [welcome()]
    };
    windows.unshift(w);
    activeWindowId = w.id;
    thread = w.messages.slice();
    saveThread();
    renderHeader();
    render();
    closeArchive();
    toast('已开一个新窗口');
  }

  function switchWindow(id) {
    if (busy) { toast('等管家这次回答完再切窗口'); return; }
    if (!id || id === activeWindowId) { closeArchive(); return; }
    var target = null;
    for (var i = 0; i < windows.length; i++) {
      if (windows[i].id === id) { target = windows[i]; break; }
    }
    if (!target) return;
    saveThread();
    activeWindowId = id;
    thread = target.messages.slice();
    ensureThread();
    renderHeader();
    render();
    closeArchive();
    toast('已回到「' + (target.name || '新的对话') + '」');
  }

  function deleteWindow(id) {
    if (busy) { toast('等管家这次回答完再删窗口'); return; }
    if (windows.length <= 1) { toast('至少留一个窗口'); return; }
    var target = null;
    for (var i = 0; i < windows.length; i++) {
      if (windows[i].id === id) { target = windows[i]; break; }
    }
    if (!target) return;
    if (!confirm('删除窗口「' + (target.name || '新的对话') + '」？里面的对话会一起删掉。')) return;
    var wasActive = target.id === activeWindowId;
    windows = windows.filter(function (w) { return w.id !== id; });
    try {
      var undo = JSON.parse(localStorage.getItem(UNDO_KEY) || 'null');
      if (undo && undo.windowId === id) localStorage.removeItem(UNDO_KEY);
    } catch (eUndo) {}
    if (wasActive) {
      activeWindowId = sortedWindows()[0].id;
      thread = currentWindow().messages.slice();
      ensureThread();
      renderHeader();
      render();
      closeArchive();
    } else {
      writeWindowsStore();
      renderHeader();
      renderArchiveList();
    }
    toast('窗口已删除');
  }

  function openRename(id) {
    var targetId = id || activeWindowId;
    var target = null;
    for (var i = 0; i < windows.length; i++) {
      if (windows[i].id === targetId) { target = windows[i]; break; }
    }
    if (!target) return;
    renameTargetId = target.id;
    var input = $('butler-rename-input');
    if (input) input.value = target.name || '新的对话';
    var mask = $('butler-rename-mask');
    if (mask) mask.classList.add('show');
    setTimeout(function () {
      if (input) { input.focus(); input.select(); }
    }, 30);
  }

  function closeRename() {
    var mask = $('butler-rename-mask');
    if (mask) mask.classList.remove('show');
    renameTargetId = '';
  }

  function confirmRename() {
    var input = $('butler-rename-input');
    var next = String(input ? input.value : '').replace(/\s+/g, ' ').trim();
    if (!next) { toast('名字不能为空'); if (input) input.focus(); return; }
    if (next.length > 24) next = next.slice(0, 24);
    var target = null;
    for (var i = 0; i < windows.length; i++) {
      if (windows[i].id === renameTargetId) { target = windows[i]; break; }
    }
    if (!target) { closeRename(); return; }
    target.name = next;
    target.named = true;
    writeWindowsStore();
    closeRename();
    renderHeader();
    renderArchiveList();
    toast('窗口已命名');
  }

  function modelLine() {
    var f = facts();
    if (f.configured && f.separate) return '模型：管家单独接的「' + f.model + '」，问答和世界书分类走这套 API。';
    if (f.configured) return '模型：跟随小手机「设置」（' + f.model + '）。';
    if (f.separate) return '模型：管家独立模型还没填全，现在只用本地手册；去右上角设置补 Key、接口和模型名。';
    return '模型：还没接，现在只用本地手册；去「设置」填好 API 后，我才能读世界书内容做细分类。';
  }

  function welcomeText() {
    return '你好，我是小手机的管家。\n' + factsLine() + '\n' + modelLine() +
      '\n功能找不到、不知道怎么用，直接问我；世界书乱，也可以让我先扫一遍，给你一版分类方案。任何改动都会先出预览，你点确认我才写进去。';
  }

  function welcome() {
    return {
      role: 'assistant',
      text: welcomeText(),
      welcome: true,
      at: Date.now()
    };
  }

  function ensureThread() {
    if (!thread.length) {
      thread = [welcome()];
    } else {
      // 书箱/角色数和模型状态会变，欢迎语每次打开都刷新，但不影响后面的对话
      thread = thread.map(function (m) { return m && m.welcome ? welcome() : m; });
    }
    saveThread();
  }

  function statusText() {
    var f = facts();
    if (f.configured && f.separate) return '管家独立模型 · ' + f.model;
    if (f.configured) return '跟随主设置 · ' + f.model;
    if (f.separate) return '独立模型未填全 · 只用手册';
    return '未接模型 · 只用本地手册';
  }

  function renderStatus() {
    var sub = $('butler-status');
    if (sub) sub.textContent = statusText();
  }

  function renderUndo() {
    var btn = $('butler-undo-btn');
    if (!btn) return;
    var has = false;
    try {
      var raw = JSON.parse(localStorage.getItem(UNDO_KEY) || 'null');
      var sameWindow = !!(raw && (!raw.windowId || raw.windowId === activeWindowId));
      has = !!(raw && sameWindow && (
        (raw.type === 'create_book' && raw.bookId) ||
        (Array.isArray(raw.changes) && raw.changes.length)
      ));
    } catch (e) {}
    btn.style.display = has ? 'inline-flex' : 'none';
  }

  function renderMsg(m) {
    var isUser = m.role === 'user';
    var html = '<div class="butler-msg ' + (isUser ? 'user' : 'bot') + '">';
    html += '<div class="butler-ava">' + (isUser ? '你' : '管') + '</div>';
    html += '<div class="butler-main"><div class="butler-bubble">' + fmt(m.text || '') + (m.typing ? '<span class="butler-typing"><i></i><i></i><i></i></span>' : '') + '</div>';
    if (m.plan) html += renderPlan(m.plan);
    html += '</div></div>';
    return html;
  }

  function renderPlan(plan) {
    if (plan && plan.type === 'create_book') return renderBookPlan(plan);
    var applied = !!plan.applied;
    var rows = (plan.changes || []).map(function (c, idx) {
      return '<label class="butler-plan-row">' +
        '<input class="butler-plan-check" type="checkbox" data-id="' + esc(c.id) + '"' + (applied ? ' disabled' : ' checked') + '>' +
        '<div class="butler-plan-copy"><b>' + esc(c.title || '未命名') + '</b>' +
        '<span><em>' + esc(c.old || '未分类') + '</em><i>→</i><strong>' + esc(c.category || '未分类') + '</strong>' +
        (c.reason ? '<small>' + esc(c.reason) + '</small>' : '') + '</span></div></label>';
    }).join('');
    var html = '<div class="butler-plan" data-plan-id="' + esc(plan.id) + '">';
    html += '<div class="butler-plan-head"><span>世界书分类方案</span><b>' + (plan.changes || []).length + ' 本</b></div>';
    html += '<div class="butler-plan-list">' + rows + '</div>';
    if (applied) {
      html += '<div class="butler-plan-note">已应用 ' + (plan.appliedCount || 0) + ' 本，需要回退可以点右上角「撤销」。</div>';
    } else {
      html += '<div class="butler-plan-note">只改分类标签，不删词条、不改内容。应用前会自动留一份快照。</div>';
      html += '<div class="butler-plan-actions"><button type="button" onclick="Butler.cancelPlan(\'' + esc(plan.id) + '\')">先不改</button><button type="button" class="primary" onclick="Butler.applyPlan(\'' + esc(plan.id) + '\')">确认应用</button></div>';
    }
    html += '</div>';
    return html;
  }

  function render() {
    var box = $('butler-thread');
    if (!box) return;
    box.innerHTML = thread.map(renderMsg).join('');
    renderUndo();
    renderHeader();
    var scroll = $('butler-scroll');
    if (scroll) {
      requestAnimationFrame(function () { scroll.scrollTop = scroll.scrollHeight; });
    }
  }

  function open() {
    closeSettings();
    closeArchive();
    closeRename();
    loadWindowsState();
    ensureThread();
    bind();
    render();
    renderUndo();
    renderStatus();
    renderHeader();
  }

  function addAssistant(text, extra) {
    var m = { role: 'assistant', text: text, at: Date.now() };
    if (extra && extra.plan) m.plan = extra.plan;
    thread.push(m);
    saveThread();
    return m;
  }

  function addUser(text) {
    thread.push({ role: 'user', text: text, at: Date.now() });
    maybeAutoName();
    saveThread();
  }

  function typingOn() {
    var id = 'typing_' + Date.now();
    thread.push({ role: 'assistant', typing: true, id: id, text: '' });
    render();
    return id;
  }

  function typingOff(id) {
    thread = thread.filter(function (m) { return m.id !== id; });
  }

  function recentContext() {
    return thread.filter(function (m) { return !m.typing && m.text; }).slice(-6).map(function (m) {
      return (m.role === 'user' ? '用户：' : '管家：') + String(m.text).slice(0, 500);
    }).join('\n');
  }

  function apiConfig() {
    var c = effectiveConfig();
    var key = c.key;
    var base = c.base;
    var model = c.model;
    if (!key || !base || !model) return null;
    if (!/\/chat\/completions$/i.test(base)) base += '/chat/completions';
    return { key: key, base: base, model: model, source: c.source };
  }

  async function callModel(messages, maxTokens, temperature, timeoutMs) {
    var cfg = apiConfig();
    if (!cfg) throw new Error('还没有配置模型。在管家右上角设置里填好 Key、接口和模型名。');
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, timeoutMs || 90000);
    try {
      var resp = await fetch(cfg.base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.key },
        body: JSON.stringify({
          model: cfg.model,
          messages: messages,
          temperature: (typeof temperature === 'number' ? temperature : 0.3),
          max_tokens: maxTokens || 500,
          stream: false
        }),
        signal: controller ? controller.signal : undefined
      });
      if (!resp.ok) {
        var txt = '';
        try { txt = await resp.text(); } catch (e) {}
        throw new Error('模型返回 ' + resp.status + (txt ? '：' + txt.slice(0, 120) : ''));
      }
      var data = await resp.json();
      var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!content) throw new Error('模型没有返回内容');
      return String(content).trim();
    } finally {
      clearTimeout(timer);
    }
  }

  function guideSystemPrompt() {
    var f = facts();
    var s = settings();
    var persona = String(s.persona || DEFAULT_PERSONA).trim() || DEFAULT_PERSONA;
    return '你是「小手机」的内置管家，负责介绍小手机功能、回答使用问题，并在用户要求时整理世界书，或按用户需求写一本新世界书草稿。\n' +
      '你不是角色，不要角色扮演、不要暧昧、不要叫用户宝宝。语气按下面的【管家语气】执行。\n' +
      '回答规则：\n' +
      '1. 先给结论，再给入口路径和步骤；能用一句说清就一句。\n' +
      '2. 只依据下面的功能手册和当前状态回答；手册没有的，直接说“这个我不确定”，不要编造。\n' +
      '3. 涉及删除、批量修改、清理数据、新建世界书时，明确说会先出预览、确认后才执行。\n' +
      '4. 用户问“世界书怎么分类”时，告诉他：桌面世界书 App → 新建/点信封 → 右上改 → 分类标签；也可以在聊天设定 → 世界书开关 → 书箱与分类进入。\n' +
      '5. 用户要你写世界书时，不要直接说“已经写好了”，要说“我先出一版草稿，你确认后再放进书箱”。\n\n' +
      '【管家语气】\n' + persona + '\n人设只改语气和称呼；不能骂人、歧视、性暗示或角色扮演。\n\n' +
      '【功能手册】\n' + GUIDE_BLOCK + '\n\n' +
      '【当前状态】\n' + factsLine() + '\n模型：' +
      (f.configured ? ((f.separate ? '管家独立模型' : '跟随主设置') + '，' + f.model) : '未配置，只能用手册回答') + '\n' +
      '【最近对话】\n' + recentContext();
  }

  function overviewAnswer() {
    return '小手机主要分这几块：\n' +
      '· 聊天：微信 App，角色、群聊、通话、聊天设定都在里面。\n' +
      '· 世界书：桌面「世界书」App，管背景、人物、规则和收件范围。\n' +
      '· 角色：微信通讯录里新建和编辑，角色卡管人物，世界书管背景。\n' +
      '· 外观：桌面「外观」App，改壁纸、主题色和深浅色。\n' +
      '· 设置：桌面「设置」App，填 API Key、接口和模型。\n' +
      '· 生活工具：音乐、伴读、一起看、小紫书、我说、记账、健康、相册。\n' +
      '想先看哪一块？也可以直接问“世界书在哪”“聊天设定怎么进”。';
  }

  function localGuideAnswer(text) {
    var q = String(text || '');
    var scored = FEATURES.map(function (f) {
      var score = 0;
      f.keys.forEach(function (k) { if (q.indexOf(k) !== -1) score += k.length >= 2 ? 2 : 1; });
      return { f: f, score: score };
    }).sort(function (a, b) { return b.score - a.score; });
    var top = scored[0];
    if (top && top.score > 0) {
      if (top.f.title === '管家与模型') return top.f.steps + (top.f.note ? '\n' + top.f.note : '');
      return '入口：' + top.f.where + '\n' + top.f.steps + (top.f.note ? '\n' + top.f.note : '');
    }
    if (/小手机|功能导览|有哪些功能|能做什么|怎么用|怎么玩|介绍一下/.test(q)) return overviewAnswer();
    if (/世界书|书箱/.test(q)) {
      var wb = FEATURES.filter(function (f) { return f.title === '世界书'; })[0];
      if (wb) return wb.where + '\n' + wb.steps + (wb.note ? '\n' + wb.note : '');
    }
    return '我暂时没在手册里找到这一项。你可以说得更具体一点，比如“世界书在哪”“聊天设定怎么进”“本地数据怎么备份”。';
  }

  async function answerQuestion(text) {
    if (!apiConfig()) return localGuideAnswer(text);
    try {
      var reply = await callModel([
        { role: 'system', content: guideSystemPrompt() },
        { role: 'user', content: text }
      ], 650, 0.3);
      return reply;
    } catch (e) {
      return localGuideAnswer(text) + '\n\n（模型这次没接上：' + String((e && e.message) || '未知错误') + '）';
    }
  }

  function wantsCreateBook(text) {
    var q = String(text || '');
    if (!/世界书|书箱/.test(q)) return false;
    var askHow = /怎么|如何|在哪|入口|是什么|什么意思|长什么样/.test(q);
    var askDo = /帮我|给我|替我|写一本|写个|写一个|新建|创建|生成|做一本|加一本|想要一本/.test(q);
    if (!askDo) return false;
    if (askHow && !/帮我|给我|替我/.test(q)) return false;
    return true;
  }

  function wantsPlan(text) {
    var q = String(text || '');
    if (!/世界书|书箱|标签|分类/.test(q)) return false;
    var askHow = /怎么|如何|在哪|什么意思|是什么|入口/.test(q);
    var askDo = /帮我|整理|归类|分一下|分类一下|扫一遍|检查|清理|重复/.test(q);
    return askDo && !(askHow && !askDo);
  }

  function summaryForBook(b) {
    var entries = b.entries || [];
    var samples = entries.slice(0, 4).map(function (e) {
      return '· ' + String(e.title || '').slice(0, 24) + '：' + String(e.content || '').replace(/\s+/g, ' ').slice(0, 70);
    });
    return {
      id: b.id,
      title: String(b.title || '未命名').slice(0, 60),
      desc: String(b.desc || '').slice(0, 90),
      current: categoryOf(b),
      entries: entries.length,
      sample: samples.join('\n').slice(0, 320)
    };
  }

  function heuristicCategory(b) {
    var title = String(b.title || '');
    var desc = String(b.desc || '');
    var body = (b.entries || []).map(function (e) { return String(e.title || '') + ' ' + String(e.content || '').slice(0, 160); }).join(' ');
    var text = (title + ' ' + title + ' ' + desc + ' ' + desc + ' ' + body).slice(0, 1400);
    var rules = [
      { cat: '规则', words: ['规则', '禁止', '必须', '称呼', '语言', '格式', '边界', '系统', '不得', '只能', '设定要求'] },
      { cat: '人物', words: ['角色', '姓名', '年龄', '外貌', '性格', '经历', '关系', '家庭', '朋友', '喜好', '职业'] },
      { cat: '剧情', words: ['剧情', '事件', '时间线', '章节', '故事', '回忆', '过去', '后来', '曾经', '约会', '旅行'] },
      { cat: '世界观', words: ['世界', '地图', '国家', '城市', '组织', '历史', '背景', '魔法', '科技', '种族', '宗门', '王朝', '宇宙'] },
      { cat: '文风', words: ['文风', '语气', '说话', '修辞', '描写', '风格', '用词', '行文', '口癖'] }
    ];
    var best = null;
    var bestScore = 0;
    rules.forEach(function (r) {
      var score = 0;
      r.words.forEach(function (w) { if (text.indexOf(w) !== -1) score += 1; });
      if (score > bestScore) { bestScore = score; best = r.cat; }
    });
    if (best) return best;
    var current = categoryOf(b);
    if (STANDARD_CATS.indexOf(current) !== -1) return current;
    return '备查';
  }

  function normalCategory(s) {
    var c = String(s || '').replace(/[\s\r\n]+/g, '').slice(0, 10);
    return c || '未分类';
  }

  function extractJson(content) {
    var s = String(content || '').replace(/```json|```/gi, '').trim();
    var a = s.indexOf('{');
    var b = s.lastIndexOf('}');
    if (a === -1 || b <= a) return null;
    try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
  }

  function resolveRecipient(name) {
    var n = String(name || '').trim();
    if (!n) return '';
    var list = chars();
    var exact = list.filter(function (c) { return String(c.name || '').trim() === n; })[0];
    if (exact) return exact.id;
    var loose = list.filter(function (c) {
      var cn = String(c.name || '').trim();
      return cn && (cn.indexOf(n) !== -1 || n.indexOf(cn) !== -1);
    })[0];
    return loose ? loose.id : '';
  }

  function bookRecipientText(ids) {
    if (!Array.isArray(ids) || !ids.length || ids.indexOf('*') !== -1) return '所有角色';
    var names = ids.map(function (id) {
      var c = chars().filter(function (x) { return x.id === id; })[0];
      return c ? String(c.name || '').trim() : '';
    }).filter(Boolean);
    return names.length ? names.join('、') : '所有角色';
  }

  function sanitizeBookDraft(raw, sourceText) {
    var book = (raw && raw.book) ? raw.book : (raw || {});
    var title = String(book.title || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 40);
    if (!title) throw new Error('模型没给出书名');
    var desc = String(book.desc || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 220) || '由管家根据你的描述生成。';
    var category = normalCategory(book.category || '世界观');
    var recipientName = String(book.recipientName || '').trim().slice(0, 20);
    var rid = resolveRecipient(recipientName);
    var entries = (Array.isArray(book.entries) ? book.entries : []).slice(0, 10).map(function (e, i) {
      e = e || {};
      return {
        title: String(e.title || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 32),
        content: String(e.content || '').trim().slice(0, 700),
        constant: e.constant !== false
      };
    }).filter(function (e) { return e.title && e.content; });
    if (!entries.length) throw new Error('模型没写出可用词条');
    return {
      title: title,
      desc: desc,
      category: category,
      recipients: rid ? [rid] : ['*'],
      recipientName: rid ? recipientName : '',
      note: '由管家生成，可在世界书 App 里继续改',
      entries: entries,
      sourceText: String(sourceText || '').slice(0, 200)
    };
  }

  async function aiBookDraft(text) {
    var charList = chars().slice(0, 24).map(function (c) {
      return { id: c.id, name: String(c.name || '').trim(), tag: String(c.tag || '').trim() };
    });
    var prompt = '你是小手机的内置管家。用户想新建一本世界书，请把需求写成可直接放进书箱的草稿。\n' +
      '规则：\n' +
      '1. 只写设定内容，不要写“以下是”“这本书讲的是”之类的话。\n' +
      '2. 写 4～8 条词条，每条标题 2～12 个字，内容 60～300 字，具体、能直接用于聊天。\n' +
      '3. 词条默认 constant=true，确保角色聊天时能读到。\n' +
      '4. category 只能从「世界观、人物、规则、剧情、文风、备查」里选一个。\n' +
      '5. 如果用户点名了下面的现有角色，recipientName 填角色名；否则填空字符串，表示所有角色。\n' +
      '6. 不写违法、色情、现实政治内容。\n' +
      '严格输出 JSON，不要 markdown、不要解释别的：\n' +
      '{"reply":"一句话说明你写了什么","book":{"title":"书名","desc":"一句话简介","category":"世界观","recipientName":"","entries":[{"title":"条目标题","content":"条目内容","constant":true}]}}\n\n' +
      '用户原话：' + text + '\n\n' +
      '最近对话：\n' + recentContext() + '\n\n' +
      '现有角色：\n' + JSON.stringify(charList, null, 1);
    var raw = await callModel([
      { role: 'system', content: '你只输出严格 JSON。不要角色扮演。' },
      { role: 'user', content: prompt }
    ], 2400, 0.45);
    var data = extractJson(raw);
    if (!data) throw new Error('世界书草稿格式不对');
    return data;
  }

  function makeBookPlan(text) {
    var q = String(text || '').trim();
    if (!apiConfig()) {
      addAssistant('写一本新世界书要先接模型。去管家右上角设置，或桌面「设置」里填好 Key、接口和模型名，再回来跟我说“帮我写一本……”。\n如果不想接模型，也可以去世界书 App 右上角「＋」手动新建。');
      render();
      return;
    }
    var topic = q
      .replace(/^(请|麻烦)?\s*(帮我|给我|替我)?\s*/g, '')
      .replace(/^(写一本|写个|写一个|新建|创建|生成|做一本|加一本|想要一本)\s*/g, '')
      .replace(/^想要一本\s*/g, '')
      .replace(/世界书|书箱/g, '')
      .replace(/^关于\s*/g, '')
      .replace(/[，。！？、,.!?\s]/g, '');
    if (topic.length < 2) {
      addAssistant('可以。先告诉我三个信息：想写什么题材（比如末日废土、校园、娱乐圈）、给哪个角色用、想要偏规则还是偏剧情。\n你说个大概，我先出一版草稿给你看。');
      render();
      return;
    }
    return aiBookDraft(text).then(function (raw) {
      var draft = sanitizeBookDraft(raw, text);
      var reply = String((raw && raw.reply) || '').trim();
      var head = reply ? reply + '\n' : '';
      head += '我写了一版《' + draft.title + '》，共 ' + draft.entries.length + ' 条。下面是预览；确认后才放进书箱，不会改现有书。';
      var plan = { id: 'bookplan_' + Date.now(), type: 'create_book', draft: draft, applied: false };
      addAssistant(head, { plan: plan });
      render();
    }).catch(function (e) {
      addAssistant('这次没写成：' + String((e && e.message) || '未知错误') + '\n你可以把题材、给谁用、想要几条再说具体一点，我重写一版。');
      render();
    });
  }

  function renderBookPlan(plan) {
    var d = plan.draft || {};
    var entries = d.entries || [];
    var applied = !!plan.applied;
    var rows = entries.slice(0, 3).map(function (e) {
      var body = String(e.content || '').replace(/\s+/g, ' ');
      return '<div class="butler-book-entry"><b>' + esc(e.title || '未命名') + '</b>' +
        '<span>' + esc(body.slice(0, 96)) + (body.length > 96 ? '…' : '') + '</span></div>';
    }).join('');
    var html = '<div class="butler-plan butler-book-plan" data-plan-id="' + esc(plan.id) + '">';
    html += '<div class="butler-plan-head"><span>世界书草稿</span><b>' + entries.length + ' 条</b></div>';
    html += '<div class="butler-book-body">';
    html += '<div class="butler-book-title">《' + esc(d.title || '未命名') + '》</div>';
    html += '<div class="butler-book-meta"><span>' + esc(d.category || '世界观') + '</span><span>' + esc(bookRecipientText(d.recipients)) + '</span></div>';
    if (d.desc) html += '<div class="butler-book-desc">' + esc(d.desc) + '</div>';
    html += '<div class="butler-book-entries">' + rows + '</div>';
    if (entries.length > 3) html += '<div class="butler-book-more">还有 ' + (entries.length - 3) + ' 条，放进书箱后可以逐条看</div>';
    if (applied) {
      if (plan.cancelled) {
        html += '<div class="butler-plan-note">已取消，这本没有写进书箱。</div>';
      } else {
        html += '<div class="butler-plan-note">已放进书箱' + (plan.bookId ? '，要回退点右上角「撤销」。' : '。') + '</div>';
      }
    } else {
      html += '<div class="butler-plan-note">只新增一本，不改现有书；写入后可在世界书 App 里继续改。</div>';
      html += '<div class="butler-plan-actions"><button type="button" onclick="Butler.cancelPlan(\'' + esc(plan.id) + '\')">先不写</button><button type="button" class="primary" onclick="Butler.applyPlan(\'' + esc(plan.id) + '\')">放进书箱</button></div>';
    }
    html += '</div></div>';
    return html;
  }

  function applyBookPlan(msg) {
    if (!msg || !msg.plan || msg.plan.applied) return;
    var draft = msg.plan.draft;
    var created = null;
    try {
      if (!window.WB || typeof window.WB.createBook !== 'function') throw new Error('世界书新建接口没准备好');
      created = window.WB.createBook(draft);
    } catch (e) {
      toast('写入失败：' + ((e && e.message) || '未知错误'));
      return;
    }
    var undoOk = true;
    try {
      localStorage.setItem(UNDO_KEY, JSON.stringify({
        type: 'create_book',
        bookId: created.id,
        title: created.title,
        windowId: activeWindowId
      }));
    } catch (e2) {
      undoOk = false;
    }
    msg.plan.applied = true;
    msg.plan.cancelled = false;
    msg.plan.bookId = created.id;
    msg.text = '已把《' + created.title + '》放进书箱，分类是「' + (created.category || '未分类') + '」。要改内容，去世界书 App 点开这本书继续改。' +
      (undoOk ? '\n要回退点右上角「撤销」。' : '\n撤销快照没存下，可以在世界书里手动删。');
    saveThread();
    render();
    toast('已放进书箱');
  }

  async function aiPlan(text) {
    var list = books().slice(0, 30);
    var summaries = list.map(summaryForBook);
    var prompt = '你是小手机的内置管家，现在只做一件事：给世界书分类。\n' +
      '分类只能从「世界观、人物、规则、剧情、文风、备查」里选，也可以用一个 2–6 字的自定义标签。\n' +
      '只改分类标签，不删词条、不改内容。已有的分类如果合适就保留。\n' +
      '请阅读书名、简介、收件人和条目摘要，判断每本书主要讲什么；只输出需要改的书。\n' +
      '严格输出 JSON，不要 markdown、不要解释别的：\n' +
      '{"reply":"一句话说明你按什么分类","changes":[{"id":"书id","category":"分类","reason":"15字内理由"}]}\n\n' +
      '用户原话：' + text + '\n\n' +
      '世界书列表：\n' + JSON.stringify(summaries, null, 1);
    var raw = await callModel([
      { role: 'system', content: '你只输出严格 JSON。不要角色扮演。' },
      { role: 'user', content: prompt }
    ], 700, 0.2);
    var data = extractJson(raw);
    if (!data || !Array.isArray(data.changes)) throw new Error('分类结果格式不对');
    return data;
  }

  function buildChanges(rawChanges) {
    var byId = {};
    books().forEach(function (b) { byId[b.id] = b; });
    var changes = [];
    var seen = {};
    (rawChanges || []).forEach(function (c) {
      if (!c || !c.id || seen[c.id] || !byId[c.id]) return;
      var b = byId[c.id];
      var old = categoryOf(b);
      var next = normalCategory(c.category);
      if (!next || next === old) return;
      seen[c.id] = true;
      changes.push({
        id: b.id,
        title: b.title || '未命名',
        old: old,
        category: next,
        reason: String(c.reason || '').slice(0, 30)
      });
    });
    return changes;
  }

  function localPlan() {
    var changes = [];
    books().forEach(function (b) {
      var old = categoryOf(b);
      var next = heuristicCategory(b);
      if (next && next !== old) {
        changes.push({ id: b.id, title: b.title || '未命名', old: old, category: next, reason: '按标题和内容关键词归类' });
      }
    });
    return changes;
  }

  async function makePlan(text) {
    var bs = books();
    var scanned = bs.length;
    if (!bs.length) {
      addAssistant('书箱还是空的。先去桌面「世界书」App 新建一本，填好书名、简介和分类标签，再回来找我整理。');
      render();
      return;
    }
    var changes = [];
    var reply = '';
    if (apiConfig()) {
      try {
        var ai = await aiPlan(text);
        changes = buildChanges(ai.changes);
        reply = '我扫了 ' + scanned + ' 本，' + (String(ai.reply || '').trim() || '按每本书的内容分了一版。');
      } catch (e) {
        changes = localPlan();
        reply = '模型这次没给出可用的分类结果，我先按本地关键词扫了 ' + scanned + ' 本；你可以直接改，或稍后重试。';
      }
    } else {
      changes = localPlan();
      reply = '现在还没配模型，我先按书名和内容里的关键词扫了 ' + scanned + ' 本。配好模型后，我能读得更细。';
    }
    if (!changes.length) {
      addAssistant('我扫了 ' + scanned + ' 本，这些书的分类已经够了，没有需要改的。\n如果想把某本改成别的标签，可以去世界书详情右上角「改」。' + (apiConfig() ? '' : '\n（配好模型后我可以读内容再判断。）'));
      render();
      return;
    }
    reply += '\n有 ' + changes.length + ' 本建议调整。下面是预览：勾掉不想改的，点「确认应用」才会写入；应用前会自动留一份快照。';
    var plan = { id: 'plan_' + Date.now(), changes: changes, applied: false };
    addAssistant(reply, { plan: plan });
    render();
  }

  function findPlan(id) {
    for (var i = 0; i < thread.length; i++) {
      if (thread[i].plan && thread[i].plan.id === id) return thread[i];
    }
    return null;
  }

  function applyPlan(id) {
    var msg = findPlan(id);
    if (!msg || !msg.plan || msg.plan.applied) return;
    if (msg.plan.type === 'create_book') {
      applyBookPlan(msg);
      return;
    }
    var checks = document.querySelectorAll('[data-plan-id="' + id + '"] .butler-plan-check:checked');
    var ids = {};
    Array.prototype.forEach.call(checks, function (el) { ids[el.getAttribute('data-id')] = true; });
    var chosen = (msg.plan.changes || []).filter(function (c) { return ids[c.id]; });
    if (!chosen.length) { toast('至少留一本再应用'); return; }
    try {
      localStorage.setItem(UNDO_KEY, JSON.stringify({
        at: Date.now(),
        windowId: activeWindowId,
        changes: chosen.map(function (c) { return { id: c.id, title: c.title, old: c.old, next: c.category }; })
      }));
    } catch (eBackup) {
      toast('本地快照没存下，这次先不写入。可以先备份或清理一点空间。');
      return;
    }
    var applied = [];
    try {
      applied = (window.WB && typeof window.WB.applyCategories === 'function')
        ? window.WB.applyCategories(chosen.map(function (c) { return { id: c.id, category: c.category }; }))
        : [];
    } catch (e2) {
      toast('写入失败：' + ((e2 && e2.message) || '未知错误'));
      return;
    }
    msg.plan.applied = true;
    msg.plan.appliedCount = applied.length;
    msg.text = applied.length
      ? '已把 ' + applied.length + ' 本世界书归到新分类。词条和内容都没动；要回退点右上角「撤销」。'
      : '这些书已经是目标分类，没有需要改的。';
    saveThread();
    render();
    toast(applied.length ? '已整理 ' + applied.length + ' 本' : '没有需要改的');
  }

  function cancelPlan(id) {
    var msg = findPlan(id);
    if (!msg || !msg.plan) return;
    msg.plan.applied = true;
    msg.plan.appliedCount = 0;
    if (msg.plan.type === 'create_book') msg.plan.cancelled = true;
    msg.text = (msg.plan.type === 'create_book')
      ? '好，这本先不写。需要的话把题材和给谁用再说一遍，我重写一版。'
      : '好，这次没有改。需要的话随时再让我扫一遍。';
    saveThread();
    render();
  }

  function undoLast() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(UNDO_KEY) || 'null'); } catch (e) {}
    if (!raw) { toast('没有可撤销的整理'); renderUndo(); return; }
    if (raw.windowId && raw.windowId !== activeWindowId) {
      toast('这条撤销属于另一个窗口，回那个窗口再撤销');
      renderUndo();
      return;
    }
    if (raw.type === 'create_book') {
      if (!raw.bookId) { toast('没有可撤销的新书'); renderUndo(); return; }
      var removed = false;
      try {
        removed = !!(window.WB && typeof window.WB.removeBook === 'function' && window.WB.removeBook(raw.bookId));
      } catch (eBook) {
        toast('撤销失败：' + ((eBook && eBook.message) || '未知错误'));
        return;
      }
      if (!removed) { toast('这本书已经不在书箱里了'); renderUndo(); return; }
      try { localStorage.removeItem(UNDO_KEY); } catch (e2) {}
      addAssistant('已撤销，刚才由管家新建的《' + String(raw.title || '世界书') + '》已经从书箱移除。');
      render();
      toast('已撤销新建');
      return;
    }
    if (!Array.isArray(raw.changes) || !raw.changes.length) { toast('没有可撤销的整理'); renderUndo(); return; }
    var changes = raw.changes.map(function (c) { return { id: c.id, category: c.old || '未分类' }; });
    var applied = [];
    try {
      applied = (window.WB && typeof window.WB.applyCategories === 'function')
        ? window.WB.applyCategories(changes)
        : [];
    } catch (e) {
      toast('撤销失败：' + ((e && e.message) || '未知错误'));
      return;
    }
    try { localStorage.removeItem(UNDO_KEY); } catch (e2) {}
    addAssistant('已撤销上次整理，恢复到改动前的分类。');
    render();
    toast('已撤销 ' + applied.length + ' 本');
  }

  async function send() {
    if (busy) return;
    var input = $('butler-input');
    var text = String((input && input.value) || '').trim();
    if (!text) return;
    if (input) input.value = '';
    busy = true;
    var sendBtn = $('butler-send');
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = '稍等'; }
    addUser(text);
    var typingId = typingOn();
    try {
      if (wantsCreateBook(text)) {
        typingOff(typingId);
        render();
        await makeBookPlan(text);
      } else if (wantsPlan(text)) {
        typingOff(typingId);
        render();
        await makePlan(text);
      } else {
        var reply = await answerQuestion(text);
        typingOff(typingId);
        addAssistant(reply);
        render();
      }
    } catch (e) {
      typingOff(typingId);
      addAssistant('这次没处理成：' + String((e && e.message) || '未知错误') + '\n你可以换个说法，或者直接去对应 App 手动操作。');
      render();
    } finally {
      typingOff(typingId);
      busy = false;
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '发送'; }
      saveThread();
      render();
    }
  }

  function ask(text) {
    var input = $('butler-input');
    if (input) input.value = text;
    send();
  }

  function clearThread() {
    if (busy) { toast('等管家这次回答完再清空'); return; }
    var w = currentWindow();
    var name = (w && w.name) || '当前窗口';
    if (!window.confirm('清空「' + name + '」里的对话？其他窗口不会动，世界书、角色和聊天数据也不动。')) return;
    thread = [];
    if (w && !w.named) w.name = '新的对话';
    ensureThread();
    render();
    closeSettings();
    closeArchive();
    toast('当前窗口已清空');
  }

  function setSettingsHint(text) {
    var hint = $('butler-api-hint');
    if (hint) hint.textContent = text || '';
  }

  function settingsHint(s) {
    if (!s.separate) {
      var m = mainModelConfig();
      return m.key && m.base && m.model
        ? '跟随主设置：' + m.model
        : '主设置还没填全，管家会只用手册。';
    }
    var miss = [];
    if (!s.apiKey) miss.push('Key');
    if (!s.apiBase) miss.push('接口地址');
    if (!s.model) miss.push('模型名');
    return miss.length ? '独立模型还差：' + miss.join('、') : '独立模型：' + s.model;
  }

  function readSettingsForm() {
    var sep = $('butler-separate');
    return {
      separate: !!(sep && sep.checked),
      apiKey: String(($('butler-api-key') || {}).value || '').trim(),
      apiBase: String(($('butler-api-base') || {}).value || '').trim(),
      model: String(($('butler-api-model') || {}).value || '').trim(),
      persona: String(($('butler-persona') || {}).value || '').trim() || DEFAULT_PERSONA
    };
  }

  function previewSeparate(on) {
    var fields = $('butler-api-fields');
    if (fields) fields.style.display = on ? 'block' : 'none';
    setSettingsHint(settingsHint(readSettingsForm()));
  }

  function refreshSettingsUI() {
    var s = settings();
    if ($('butler-separate')) $('butler-separate').checked = s.separate;
    if ($('butler-api-key')) $('butler-api-key').value = s.apiKey;
    if ($('butler-api-base')) $('butler-api-base').value = s.apiBase;
    if ($('butler-api-model')) $('butler-api-model').value = s.model;
    if ($('butler-persona')) $('butler-persona').value = s.persona;
    previewSeparate(s.separate);
  }

  function openSettings() {
    closeArchive();
    closeRename();
    refreshSettingsUI();
    var sheet = $('butler-settings-sheet');
    if (sheet) sheet.classList.add('show');
  }

  function closeSettings() {
    var sheet = $('butler-settings-sheet');
    if (sheet) sheet.classList.remove('show');
  }

  function copyMainConfig() {
    var m = mainModelConfig();
    if (!m.key && !m.base && !m.model) {
      toast('主设置里还没有模型配置');
      return;
    }
    if ($('butler-api-key')) $('butler-api-key').value = m.key;
    if ($('butler-api-base')) $('butler-api-base').value = m.base;
    if ($('butler-api-model')) $('butler-api-model').value = m.model;
    setSettingsHint(settingsHint(readSettingsForm()));
    toast('已带入主设置，可再改其中一项');
  }

  function usePersona(key) {
    var text = PERSONA_PRESETS[key] || DEFAULT_PERSONA;
    if ($('butler-persona')) $('butler-persona').value = text;
  }

  function saveSettings(silent) {
    var s = readSettingsForm();
    if (s.separate && (!s.apiKey || !s.apiBase || !s.model)) {
      setSettingsHint('独立模型要填全：Key、接口地址、模型名。');
      toast('独立模型还没填全');
      return false;
    }
    saveSettingsStore(s);
    renderStatus();
    if (!silent) {
      ensureThread();
      render();
      closeSettings();
      toast('管家设置已保存');
    }
    return true;
  }

  async function testSettings() {
    if (!saveSettings(true)) return;
    if (!apiConfig()) {
      setSettingsHint('当前线路还没填全，先补 Key、接口地址和模型名。');
      return;
    }
    setSettingsHint('测试中…');
    try {
      var reply = await callModel([
        { role: 'user', content: '只回复：连接成功' }
      ], 18, 0, 15000);
      setSettingsHint('连接成功 · ' + (String(reply || '').slice(0, 36) || '模型有响应'));
    } catch (e) {
      setSettingsHint('连接失败：' + String((e && e.message) || '未知错误').slice(0, 100));
    }
  }

  function openMainApi() {
    closeSettings();
    openPage('page-api');
  }

  function bind() {
    var input = $('butler-input');
    if (input && !input.__butlerBound) {
      input.__butlerBound = true;
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          send();
        }
      });
    }
    var sendBtn = $('butler-send');
    if (sendBtn && !sendBtn.__butlerBound) {
      sendBtn.__butlerBound = true;
      sendBtn.addEventListener('click', send);
    }
    var list = $('butler-archive-list');
    if (list && !list.__butlerBound) {
      list.__butlerBound = true;
      list.addEventListener('click', function (e) {
        var row = e.target.closest ? e.target.closest('.butler-archive-row') : null;
        if (!row) return;
        e.stopPropagation();
        var id = row.getAttribute('data-id');
        var act = e.target.closest ? e.target.closest('[data-act]') : null;
        if (act) {
          if (act.getAttribute('data-act') === 'rename') openRename(id);
          else deleteWindow(id);
          return;
        }
        switchWindow(id);
      });
    }
    var renameInput = $('butler-rename-input');
    if (renameInput && !renameInput.__butlerBound) {
      renameInput.__butlerBound = true;
      renameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); confirmRename(); }
      });
    }
  }

  function boot() {
    loadWindowsState();
    ensureThread();
    bind();
    renderUndo();
    render();
    renderStatus();
    renderHeader();
  }

  window.Butler = {
    open: open,
    ask: ask,
    send: send,
    applyPlan: applyPlan,
    cancelPlan: cancelPlan,
    undoLast: undoLast,
    clear: clearThread,
    facts: facts,
    guide: FEATURES,
    openSettings: openSettings,
    closeSettings: closeSettings,
    openArchive: openArchive,
    closeArchive: closeArchive,
    newWindow: createNewWindow,
    openWindow: switchWindow,
    renameWindow: openRename,
    confirmRename: confirmRename,
    closeRename: closeRename,
    deleteWindow: deleteWindow,
    previewSeparate: previewSeparate,
    copyMainConfig: copyMainConfig,
    usePersona: usePersona,
    saveSettings: saveSettings,
    testSettings: testSettings,
    openMainApi: openMainApi,
    settings: settings
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
