(function () {
  'use strict';

  // 小手机内置管家：只做功能介绍、世界书分类和本地数据整理。
  // 它不是角色，不参与恋爱/RP；所有写入都先出预览，用户点确认才执行。

  var THREAD_KEY = 'momo_butler_thread_v1';
  var WINDOWS_KEY = 'momo_butler_windows_v1';
  var WINDOWS_LIMIT = 24;
  var UNDO_KEY = 'momo_butler_undo_v1';
  var SETTINGS_KEY = 'momo_butler_settings_v1';
  var MEMORY_KEY = 'momo_butler_memory_v1';
  var TALK_KEY = 'momo_butler_talk_mode_v1';
  var MEMORY_LIMIT = 12;
  var MEMORY_TEXT_MAX = 80;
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
      title: '管家人格',
      keys: ['管家人格', '人格', '人设', '语气', '称呼', '说话方式', '改人格'],
      where: '管家右上角设置 → 管家人格',
      steps: '管家人格是一份可编辑的独立设定，不是记忆；在设置里直接改，或点「直接 / 温和 / 冷静 / 只说重点」套一版再改。对话里说“以后别老给我列一二三点”，我会先把这句整理成一次人格微调，给你看“现在 / 加上”，你点「加进人格」才改。改完下一条消息生效，也能撤销。',
      note: '人格只改管家自己怎么说话、怎么称呼和边界；读别的角色人设卡不会覆盖它，也不会混进记忆宫殿。'
    },
    {
      title: '小记忆',
      keys: ['小记忆', '记住', '记一下', '记下来', '记得我'],
      where: '管家右上角设置 → 关于你 · 小记忆',
      steps: '只记你明确说“记住……”的事。对话里说“记住：我不喜欢被追问”，我会先出一张“小记忆”卡，你点「记下来」才写入；也可以在设置里直接加、删、清空。最多 12 条，每条 80 字，按当前话题最多取 3 条参考。',
      note: '小记忆只给管家自己用，不进角色记忆、世界书或管家人格；写世界书、做皮肤这些动作不会读它。'
    },
    {
      title: '陪我聊聊天',
      keys: ['陪我聊', '聊聊天', '看看聊天', '读聊天', '分析聊天', '聊聊最近'],
      where: '管家对话里直接说',
      steps: '说“陪我聊聊我和周绪言这两天的聊天”，我会先让你点名角色和时间段，只读这位的单聊文字，然后陪你聊我看到的模式，不自动写世界书。你觉得聊清楚了，再说“那你帮我写条约束他的”，我才会按刚才的范围出世界书提案。',
      note: '只读你点名的那个角色、你给的时间段；不碰群聊、别的角色和别的 App；这轮引用只在当前窗口里用，不自动存长期记忆。没点名时我会先问，不会默认读当前打开的角色。'
    },
    {
      title: '陪伴模式',
      keys: ['陪伴模式', '先听我说', '给我建议', '别给建议', '陪我待着', '只听'],
      where: '管家对话里直接说',
      steps: '想先被听见就说“先听我说”，我只接住你这句，不给建议、不列步骤；想让我出主意就说“给我点建议”，我接住情绪后给 2～3 个具体方向；想让我动手就直接说要做的事。当前窗口 12 小时内会记住这个状态，清空对话就回到普通问答。',
      note: '陪伴模式只影响管家怎么回你，不会改人格、记忆、角色或世界书；它也不是恋爱/RP。'
    },
    {
      title: '先聊方向',
      keys: ['先聊方向', '方向', '做吧', '先别做', '写书方向', '皮肤方向', '分类方向'],
      where: '管家对话里直接说',
      steps: '写世界书、做皮肤、整理分类时，我先问清或复述方向，不出草稿；你回“做吧”我才起一版。起完仍然只是一张预览卡，要再点「写进去 / 应用 / 用这套」才会真的改数据。',
      note: '方向没定之前我不会读聊天书稿、不生成皮肤、不扫书箱；想停就说“先不做”。'
    },
    {
      title: '世界书',
      keys: ['世界书', '书箱', '信封', '分类', '标签', '收件人'],
      where: '桌面第一屏的「世界书」App（✨ 图标）',
      steps: '点右上「＋」新建一本书，填书名、简介和分类；建好后在「角色」页点「给 Ta 加书」放进角色书单，书本身留在总库。已经建好的书，点封面进入详情，右上「改」就能改分类和词条。也可以直接跟我说“帮我写一本……”，我会先出草稿，你确认后再放进总库。还能说“我和周绪言这两天总是……，帮我写条约束他的世界书”，我会读他的人设卡、这段聊天和对他生效的书，先跟你讨论怎么加，你点头才写进去。',
      note: '聊天里只想控制生效范围：聊天设定 → 世界书开关，可按分类整组开关，也能单本、单条开关；加书、改分类去桌面「世界书」App。'
    },
    {
      title: '聊天与聊天设定',
      keys: ['聊天设定', '聊天设置', '世界书开关', '记忆卡片', '提示词', '角色设定'],
      where: '微信聊天页右上角「…」',
      steps: '「…」里有聊天设定：世界书开关、记忆卡片、提示词预设、角色设定和聊天外观都在这里。世界书开关只控制当前聊天用哪些书，不负责改分类。',
      note: '要给世界书改分类、改词条，走桌面「世界书」App；聊天设定里只负责开关。'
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
      steps: '外观 App 里改壁纸、主题色、深色/浅色和图标质感；「我的整套」里能套用聊天皮肤包。聊天页的字体、气泡和背景在「聊天设定 → 聊天外观」。也可以跟我说“帮我做一套××皮肤”，我先出配色草稿，你确认后再加进外观。',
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

  var DEFAULT_NAME = '管家';
  var pendingAvatar = null; // null = 没动过；'' = 恢复默认；字符串 = 新选的图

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
    var def = { separate: false, apiKey: '', apiBase: '', model: '', persona: DEFAULT_PERSONA, name: DEFAULT_NAME, avatar: '' };
    try {
      var raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      if (!raw || typeof raw !== 'object') return def;
      return {
        separate: !!raw.separate,
        apiKey: String(raw.apiKey || ''),
        apiBase: String(raw.apiBase || ''),
        model: String(raw.model || ''),
        persona: String(raw.persona || DEFAULT_PERSONA),
        name: String(raw.name || DEFAULT_NAME).trim().slice(0, 8) || DEFAULT_NAME,
        avatar: String(raw.avatar || '')
      };
    } catch (e) { return def; }
  }

  function saveSettingsStore(s) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {}
  }

  function memoryList() {
    try {
      var raw = JSON.parse(localStorage.getItem(MEMORY_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.map(function (m) {
        if (!m || typeof m !== 'object') return null;
        var text = String(m.text || '').replace(/[\r\n]+/g, ' ').trim().slice(0, MEMORY_TEXT_MAX);
        if (!text) return null;
        return { id: String(m.id || ''), text: text, at: Number(m.at || 0) };
      }).filter(Boolean).slice(0, MEMORY_LIMIT);
    } catch (e) { return []; }
  }

  function saveMemoryStore(list) {
    try {
      localStorage.setItem(MEMORY_KEY, JSON.stringify((list || []).slice(0, MEMORY_LIMIT)));
      return true;
    } catch (e) { return false; }
  }

  function cleanMemoryText(text) {
    return String(text || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MEMORY_TEXT_MAX);
  }

  function memoryAdd(text) {
    var body = cleanMemoryText(text);
    if (!body) return null;
    var list = memoryList();
    if (!list.length && !localStorage.getItem(MEMORY_KEY)) list = [];
    if (list.length >= MEMORY_LIMIT) return null;
    var dup = list.filter(function (m) { return m.text === body; })[0];
    if (dup) return { id: dup.id, text: dup.text, at: dup.at, duplicate: true };
    var entry = { id: 'mem_' + Date.now() + '_' + Math.floor(Math.random() * 90 + 10), text: body, at: Date.now() };
    list.push(entry);
    if (!saveMemoryStore(list)) return null;
    return entry;
  }

  function memoryRemove(id) {
    var list = memoryList();
    var before = list.length;
    list = list.filter(function (m) { return String(m.id) !== String(id || ''); });
    if (list.length === before) return false;
    return saveMemoryStore(list);
  }

  function memoryClear() {
    try {
      localStorage.removeItem(MEMORY_KEY);
      return true;
    } catch (e) { return false; }
  }

  function memoryGrams(text) {
    var s = String(text || '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '');
    var out = [];
    var seen = {};
    for (var i = 0; i < s.length - 1; i++) {
      var g = s.slice(i, i + 2);
      if (!seen[g]) { seen[g] = true; out.push(g); }
    }
    return out;
  }

  function memoryRelevant(text, limit) {
    var query = String(text || '');
    var qg = memoryGrams(query);
    if (!qg.length) return [];
    var qClean = query.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '');
    return memoryList().map(function (m) {
      var body = String(m.text || '');
      var score = 0;
      if (qClean && body && qClean.indexOf(body.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '')) !== -1) score += 5;
      var eg = memoryGrams(body);
      qg.forEach(function (g) { if (eg.indexOf(g) !== -1) score += 1; });
      return { m: m, score: score };
    }).filter(function (x) { return x.score > 0; })
      .sort(function (a, b) { return b.score - a.score || Number(b.m.at || 0) - Number(a.m.at || 0); })
      .slice(0, limit || 3)
      .map(function (x) { return x.m; });
  }

  function memoryBlockFor(text) {
    var picked = memoryRelevant(text, 3);
    if (!picked.length) return '';
    return '\n【关于用户的小记忆（只在与当前话题相关时参考；不要硬套，不要主动说“我记得”）】\n' +
      picked.map(function (m) { return '- ' + m.text; }).join('\n') + '\n';
  }

  function talkModeState() {
    try {
      var o = JSON.parse(localStorage.getItem(TALK_KEY) || 'null');
      if (!o || !o.mode) return null;
      if (o.windowId && o.windowId !== activeWindowId) return null;
      if (Date.now() - Number(o.at || 0) > 12 * 3600 * 1000) return null;
      if (o.mode !== 'listen' && o.mode !== 'advice') return null;
      return o;
    } catch (e) {
      return null;
    }
  }

  function setTalkMode(mode) {
    var m = mode === 'listen' || mode === 'advice' ? mode : 'normal';
    try {
      if (m === 'normal') localStorage.removeItem(TALK_KEY);
      else localStorage.setItem(TALK_KEY, JSON.stringify({ mode: m, windowId: activeWindowId, at: Date.now() }));
    } catch (e) {}
    renderStatus();
  }

  function latestTalkMode() {
    var s = talkModeState();
    return s ? s.mode : '';
  }

  function talkModeInstruction(text) {
    var q = String(text || '').trim();
    if (!q) return '';
    if (/世界书|书箱|皮肤|皮肤包|分类|标签|角色卡|模型|API|接口|设置|导出|备份/.test(q)) return '';
    if (/^(先听我说|听我说|你先听|先别给建议|别给建议|不要建议|别分析|先别分析|别讲道理|让我说完|陪我待着|先别急着给|你先别给|别急着给)/.test(q)) return 'listen';
    if (/^(给我点建议|给我建议|给点建议|你说怎么办|你怎么看|帮我分析|给我个方向|别光听)/.test(q)) return 'advice';
    return '';
  }

  function shouldBypassTalkMode(text) {
    var q = String(text || '').trim();
    return /在哪|入口|怎么用|如何用|是什么|什么意思|能做什么|做什么|设置|模型|API|接口|世界书|书箱|皮肤|分类|标签|角色卡|导出|备份|功能/.test(q);
  }

  function talkShortEcho(text) {
    var q = String(text || '')
      .replace(/^(先听我说|听我说|你先听|先别给建议|别给建议|不要建议|别分析|先别分析|别讲道理|让我说完|陪我待着)[：:，,。\s]*/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!q) return '';
    return q.slice(0, 44) + (q.length > 44 ? '…' : '');
  }

  function makeTalkReply(mode, text) {
    var q = String(text || '').trim();
    var persona = String((settings() || {}).persona || DEFAULT_PERSONA || '').trim();
    var isListen = mode === 'listen';
    if (!apiConfig()) {
      var echo = talkShortEcho(q);
      var fallback = isListen
        ? '我在听。' + (echo ? '你说的“' + echo + '”，我先不急着拆。' : '你慢慢说。') + '你想从哪一句开始？'
        : '我现在还没接模型，给不了像样的建议。先把最卡的那一点说具体些；接上模型我再给你 2～3 个能落地的做法。';
      addAssistant(fallback);
      render();
      return Promise.resolve();
    }
    var system = '你在陪末末说话，不是客服，也不是恋爱角色。\n' +
      (isListen
        ? '当前模式：只听。只接住她这句话和情绪，不给建议、不分析、不列步骤、不替她做决定。可以轻轻问一句她最想说的是哪一段。2～4 句，像朋友。'
        : '当前模式：给建议。先接住她的处境，再给 2～3 个具体、能马上试的方向；用短句，不要一二三编号，不要下命令，不要说“你应该”。') +
      '\n【管家人格】\n' + persona + '\n' + memoryBlockFor(q);
    return callModel([
      { role: 'system', content: system },
      { role: 'user', content: q }
    ], 500, 0.65, 50000).then(function (raw) {
      var reply = String(raw || '').trim();
      if (!reply) throw new Error('空回复');
      var m = addAssistant(reply);
      m.talkMode = mode;
      saveThread();
      render();
      return reply;
    }).catch(function (e) {
      addAssistant('这次没接上模型：' + String((e && e.message) || '未知错误') + '\n但我还在，你可以继续说。');
      render();
    });
  }

  function directionFullText(d) {
    var req = String((d && d.request) || '').trim();
    var extra = String((d && d.details) || '').trim();
    if (!extra) return req;
    return req + '。方向：' + extra;
  }

  function directionMissing(kind, request, details) {
    var q = String(request || '') + (details ? '。' + details : '');
    var miss = [];
    if (kind === 'book') {
      var named = characterByName(q);
      var cat = /规则|人物|世界观|剧情|文风|背景|设定/.test(q);
      var topic = /题材|主题|关于|末日|末世|校园|娱乐圈|都市|古风|科幻|奇幻|悬疑|恋爱|日常|修仙|公司|学校|城市|江湖|宫斗|星际|无限流|abo|ABO/.test(q);
      if (!named) miss.push('写给谁用');
      if (!cat) miss.push('偏规则、人物、世界观还是剧情');
      if (!topic) miss.push('具体题材/主题是什么');
    } else if (kind === 'skin') {
      var style = /浅|深|冷|暖|米|白|黑|灰|蓝|绿|粉|紫|橙|黄|棕|海盐|奶油|雾|玻璃|果冻|极简|复古|清新|温柔|安静|夜|晨|木|纸|墨|奶茶|薄荷|酒红|暗|亮/.test(q);
      if (!style) miss.push('想要什么感觉（冷/暖、深/浅，或一个颜色/场景）');
    } else if (kind === 'category') {
      var how = /按内容|按角色|按用途|按标签|按分类|内容分|角色分|用途分|只扫|错标|重复|检查/.test(q);
      if (!how) miss.push('按内容分、按角色分、按用途分，还是只扫错标/重复');
    } else if (kind === 'chat_book') {
      var who = characterByName(q);
      var aspect = /说话|语气|口吻|做决定|替我做|边界|先问|不要|别|总是|每次|管|控制|安排|回应|回消息|冷|敷衍|约束哪|哪方面/.test(q);
      if (!who) miss.push('想约束谁');
      if (!aspect) miss.push('想约束他哪方面（说话方式、做决定、边界，还是具体某件事）');
    }
    return miss;
  }

  function directionReady(kind, request, details) {
    return directionMissing(kind, request, details).length === 0;
  }

  function directionSummary(d) {
    return '我理解：' + directionFullText(d) + '\n\n按这个方向做？回“做吧”我就起一版，还没动数据。';
  }

  function directionPrompt(kind, request, details) {
    var miss = directionMissing(kind, request, details);
    if (!miss.length) return directionSummary({ kind: kind, request: request, details: details });
    var lead = {
      book: '先定个方向：',
      skin: '先说说想要的感觉：',
      category: '先定怎么整理：',
      chat_book: '先定约束范围：'
    }[kind] || '先定个方向：';
    return lead + miss.join('；') + '。说一句就行，先不动数据。';
  }

  function startDirection(text, kind) {
    var q = String(text || '').trim();
    thread.forEach(function (m) {
      if (m.direction && !m.direction.done) {
        m.direction.done = true;
        m.direction.cancelled = true;
      }
      if (m.ask && !m.ask.done) {
        m.ask.done = true;
        m.ask.cancelled = true;
      }
    });
    setTalkMode('normal');
    var d = {
      kind: kind,
      request: q,
      details: '',
      ready: directionReady(kind, q, ''),
      at: Date.now(),
      windowId: activeWindowId,
      done: false,
      cancelled: false
    };
    var prompt = d.ready ? directionSummary(d) : directionPrompt(kind, q, '');
    var m = addAssistant(prompt);
    m.direction = d;
    saveThread();
    render();
  }

  function pendingDirectionMsg() {
    for (var i = thread.length - 1; i >= 0; i--) {
      var d = thread[i] && thread[i].direction;
      if (d && !d.done && !d.cancelled) return thread[i];
    }
    return null;
  }

  function isDirectionCancel(text) {
    var q = String(text || '').trim();
    if (!q || q.length > 30) return false;
    return /^(算了|先不做|先不做吧|不做了|先放放|先等等|先不要|取消|不用了|不弄了|不写了|不做皮肤|先不整理|先不写|先不改|先别做|别做了|先这样)/.test(q);
  }

  function stripDirectionDo(text) {
    var q = String(text || '').replace(/^(好|可以|行|嗯|对|没问题)[，,。！!\s]*/, '');
    var out = q
      .replace(/[，,。！!\s]*(做吧|开始吧|开始做|就按这个方向做|按这个方向做|就按这个方向来|按这个方向来|就按这个做|按这个做|就按这个来|按这个来|就这么做|动手吧|可以做了|来吧|那就做|我们做)[。！!\s]*$/, '')
      .trim();
    if (/^(做|开始)$/.test(out)) return '';
    return out;
  }

  function isDoConfirm(text, ready) {
    var q = String(text || '').trim();
    if (!q) return false;
    if (/做吧|开始吧|开始做|就按这个|按这个方向做|按这个方向来|按这个做|按这个来|就这么做|动手吧|可以做了|来吧|那就做|我们做/.test(q)) return true;
    if (q.length <= 8 && /^(好|可以|行|嗯|对|没问题|ok|OK|做|开始)$/.test(q)) return !!ready;
    return false;
  }

  function addDirectionDetail(oldText, newText) {
    var a = String(oldText || '').trim();
    var b = String(newText || '').trim();
    if (!b) return a;
    if (!a) return b;
    if (a.indexOf(b) !== -1) return a;
    return a + '；' + b;
  }

  async function executeDirection(msg) {
    var d = msg && msg.direction;
    if (!d || d.done !== true) return;
    setTalkMode('normal');
    var full = directionFullText(d);
    if (d.kind === 'book') await makeBookPlan(full);
    else if (d.kind === 'skin') await makeSkinPlan(full);
    else if (d.kind === 'category') await makePlan(full);
    else if (d.kind === 'chat_book') await makeChatBookPlan(full);
  }

  async function handleDirectionReply(msg, text) {
    var d = msg && msg.direction;
    if (!d || d.done) return;
    var q = String(text || '').trim();
    if (isDirectionCancel(q)) {
      d.done = true;
      d.cancelled = true;
      setTalkMode('normal');
      msg.text = '好，先不做。方向先放着也行，想改随时告诉我。';
      saveThread();
      render();
      return;
    }
    var doIt = isDoConfirm(q, d.ready);
    var detail = stripDirectionDo(q);
    if (detail) d.details = addDirectionDetail(d.details, detail);
    d.ready = directionReady(d.kind, d.request, d.details);
    if (doIt) {
      d.done = true;
      saveThread();
      render();
      await executeDirection(msg);
      return;
    }
    msg.text = d.ready ? directionSummary(d) : directionPrompt(d.kind, d.request, d.details);
    saveThread();
    render();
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

  function userDisplayName() {
    try {
      var app = window.appData || {};
      var name = String(app.userNickname || (app.hero && app.hero.userName) || localStorage.getItem('momo_user_nick') || '').trim();
      return name.slice(0, 20) || '你';
    } catch (e) { return '你'; }
  }

  function characterById(id) {
    var list = chars();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id || '') === String(id || '')) return list[i];
    }
    return null;
  }

  function characterByName(text) {
    var q = String(text || '');
    var list = chars();
    var best = null;
    list.forEach(function (c) {
      var name = String(c.name || '').trim();
      var net = String(c.netName || '').trim();
      if (name && q.indexOf(name) !== -1 && (!best || name.length > String(best.name || '').length)) best = c;
      else if (net && net.length >= 2 && q.indexOf(net) !== -1 && !best) best = c;
    });
    // 读聊天只认用户点名的角色，不回退当前打开的角色，避免误读别人。
    return best || null;
  }

  function charNameList(limit) {
    return chars().slice(0, limit || 8).map(function (c) { return String(c.name || '').trim(); }).filter(Boolean);
  }

  function characterCard(c) {
    c = c || {};
    var rels = (Array.isArray(c.relations) ? c.relations : []).slice(0, 10).map(function (r) {
      var other = r && r.to === 'me' ? null : characterById(r && r.to);
      return {
        with: r && r.to === 'me' ? userDisplayName() : (other ? String(other.name || '') : String((r && r.to) || '')),
        relation: String((r && r.label) || '').slice(0, 20)
      };
    }).filter(function (r) { return r.with || r.relation; });
    return {
      id: String(c.id || ''),
      name: String(c.name || c.netName || '未命名角色').trim(),
      tag: String(c.tag || '').trim().slice(0, 20),
      intro: String(c.intro || '').trim().slice(0, 220),
      persona: String(c.prompt || c.promptBackup || '').trim().slice(0, 900),
      relations: rels
    };
  }

  function dayStart(ms) {
    var d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function chatRangeFromText(text) {
    var q = String(text || '');
    var now = Date.now();
    var m = q.match(/最近\s*(\d+)\s*(天|日)/);
    if (m) {
      var n = Math.max(1, Math.min(30, Number(m[1]) || 2));
      return { label: '最近 ' + n + ' 天', start: now - n * 86400000, end: now, fallback: 40 };
    }
    if (/今天/.test(q)) return { label: '今天', start: dayStart(now), end: now, fallback: 30 };
    if (/昨天/.test(q)) {
      var today = dayStart(now);
      return { label: '昨天', start: today - 86400000, end: today, fallback: 30 };
    }
    if (/这两天|最近两天|近两天/.test(q)) return { label: '这两天', start: now - 2 * 86400000, end: now, fallback: 40 };
    if (/这几天|最近几天|这两天/.test(q)) return { label: '这几天', start: now - 4 * 86400000, end: now, fallback: 50 };
    if (/这周|本周/.test(q)) {
      var d = new Date(now);
      var day = d.getDay() || 7;
      return { label: '这周', start: dayStart(now) - (day - 1) * 86400000, end: now, fallback: 50 };
    }
    if (/上周/.test(q)) {
      var d2 = new Date(now);
      var day2 = d2.getDay() || 7;
      var thisMonday = dayStart(now) - (day2 - 1) * 86400000;
      return { label: '上周', start: thisMonday - 7 * 86400000, end: thisMonday, fallback: 50 };
    }
    return { label: '最近一段', start: 0, end: now, fallback: 40 };
  }

  function cleanChatMessage(m) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant')) return '';
    if (m.recalled || m.hiddenFromAI || m.genError || m.media) return '';
    var s = typeof m.content === 'string' ? m.content : '';
    s = s.replace(/\[(?:IMAGE|STICKER|表情|语音)[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s || s.charAt(0) === '[') return '';
    return s.slice(0, 260);
  }

  function msgClock(m) {
    var t = Number(m && (m.timestamp || m.at) || 0);
    if (t > 0) {
      var d = new Date(t);
      return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    }
    return String((m && m.time) || '').slice(-5);
  }

  function chatExcerpts(char, range) {
    var raw = [];
    try {
      if (typeof window.getChatHistoryForChar === 'function') raw = window.getChatHistoryForChar(char.id) || [];
    } catch (e) { raw = []; }
    var picked = [];
    raw.forEach(function (m, i) {
      var text = cleanChatMessage(m);
      if (text) picked.push({ m: m, i: i, text: text });
    });
    var rangeMsgs = picked;
    var hasStamp = picked.some(function (x) { return Number(x.m.timestamp || x.m.at) > 0; });
    if (range && range.start && hasStamp) {
      rangeMsgs = picked.filter(function (x) {
        var t = Number(x.m.timestamp || x.m.at) || 0;
        return t >= range.start && t <= range.end;
      });
    } else if (range && range.start) {
      rangeMsgs = picked.slice(-(range.fallback || 40));
    } else {
      rangeMsgs = picked.slice(-(range.fallback || 40));
    }
    var total = rangeMsgs.length;
    var chosen = rangeMsgs.slice(-60);
    var lines = [];
    var budget = 0;
    for (var i = chosen.length - 1; i >= 0; i--) {
      var x = chosen[i];
      var who = x.m.role === 'user' ? userDisplayName() : char.name;
      var line = '[#' + x.i + ' · ' + msgClock(x.m) + ' · ' + who + '] ' + x.text;
      if (budget + line.length > 9000 && lines.length) break;
      budget += line.length + 1;
      lines.unshift(line);
    }
    return { lines: lines, count: chosen.length, total: total, hasStamp: hasStamp, rawCount: picked.length };
  }

  function booksForCharacter(charId) {
    var out = [];
    var list = books();
    list.forEach(function (b) {
      if (!b || b.enabled === false || b.scope === 'none') return;
      var global = false;
      try { global = !!(window.WB && window.WB.isGlobal && window.WB.isGlobal(b)); } catch (e) {}
      var rec = Array.isArray(b.recipients) ? b.recipients : [];
      if (!global && rec.indexOf(charId) === -1) return;
      out.push(b);
    });
    return out;
  }

  function bookBrief(b) {
    var entries = (b.entries || []).filter(function (e) { return e && e.enabled !== false; });
    return {
      id: b.id,
      title: String(b.title || '未命名书').slice(0, 40),
      category: categoryOf(b),
      desc: String(b.desc || '').replace(/[\r\n]+/g, ' ').slice(0, 120),
      entryCount: entries.length,
      entries: entries.slice(0, 6).map(function (e) {
        return { title: String(e.title || '').slice(0, 30), content: String(e.content || '').replace(/\s+/g, ' ').slice(0, 100) };
      })
    };
  }

  function buildChatBookContext(text, opts) {
    opts = opts || {};
    var char = opts.charId ? characterById(opts.charId) : characterByName(text);
    if (!char) {
      return { error: 'char', names: charNameList(8), named: false };
    }
    var range = opts.range || chatRangeFromText(text);
    var chat = chatExcerpts(char, range);
    if (!chat.count) {
      return { error: 'empty', char: char, range: range };
    }
    var bs = booksForCharacter(char.id);
    return {
      char: char,
      card: characterCard(char),
      range: range,
      messages: chat,
      books: bs.slice(0, 8).map(bookBrief),
      bookCount: bs.length,
      request: String(text || '').slice(0, 200)
    };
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
    return list.filter(function (m) {
      return m && !m.welcome && (m.role === 'user' || m.role === 'assistant');
    }).slice(-THREAD_MAX);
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
    applyIdentity();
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
      messages: []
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

  function ensureThread() {
    // 首页不再塞一条欢迎长文：空会话就是干净的看板，第一句话点发送后才切到正常聊天。
    thread = thread.filter(function (m) { return m && !m.welcome; });
    saveThread();
  }

  function statusText() {
    var f = facts();
    var base;
    if (f.configured && f.separate) base = '管家独立模型 · ' + f.model;
    else if (f.configured) base = '跟随主设置 · ' + f.model;
    else if (f.separate) base = '独立模型未填全 · 只用手册';
    else base = '未接模型 · 只用本地手册';
    var mode = latestTalkMode();
    if (mode === 'listen') return '只听你说 · ' + base;
    if (mode === 'advice') return '给建议 · ' + base;
    return base;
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
        (raw.type === 'book_chat' && raw.bookId) ||
        (raw.type === 'persona_edit' && raw.before) ||
        (raw.type === 'memory_add' && raw.memoryId) ||
        (raw.type === 'create_skin' && raw.packId) ||
        (Array.isArray(raw.changes) && raw.changes.length)
      ));
    } catch (e) {}
    btn.style.display = has ? 'inline-flex' : 'none';
  }

  function renderMsg(m) {
    var isUser = m.role === 'user';
    var html = '<div class="butler-msg ' + (isUser ? 'user' : 'bot') + '">';
    html += '<div class="butler-ava">' + (isUser ? '你' : '管') + '</div>';
    html += '<div class="butler-main">';
    var raw = String(m.text || '');
    var codeMode = !m.typing && window.CodeView && window.CodeView.enabled() && window.CodeView.hasCode(raw);
    if (codeMode) {
      window.CodeView.split(raw).forEach(function (block) {
        if (block.type === 'code') {
          html += window.CodeView.buildCardHtml(block);
        } else {
          var text = String(block.text || '').trim();
          if (text) html += '<div class="butler-bubble">' + fmt(text) + '</div>';
        }
      });
    } else {
      html += '<div class="butler-bubble">' + fmt(raw) + (m.typing ? '<span class="butler-typing"><i></i><i></i><i></i></span>' : '') + '</div>';
    }
    if (m.readRef) html += '<div class="butler-read-note">只读了 ' + esc(m.readRef.charName || '这个角色') + ' · ' + esc(m.readRef.rangeLabel || '最近一段') + ' · ' + (Number(m.readRef.count) || 0) + ' 条单聊文字</div>';
    if (m.plan) html += renderPlan(m.plan);
    html += '</div></div>';
    return html;
  }

  function renderBookChatPlan(plan) {
    var d = plan.draft || {};
    var entries = (d.entries || []).slice(0, 3);
    var isAppend = plan.mode === 'append';
    var head = isAppend ? '按聊天补进世界书' : '按聊天新建世界书';
    var html = '<div class="butler-plan" data-plan-id="' + esc(plan.id) + '">';
    html += '<div class="butler-plan-head"><span>' + head + '</span><b>+' + entries.length + ' 条</b></div>';
    html += '<div class="butler-book-body">';
    html += '<div class="butler-book-title">《' + esc(d.title || '未命名') + '》</div>';
    html += '<div class="butler-book-meta"><span>' + esc(plan.charName || '角色') + '</span><span>' + esc(plan.rangeLabel || '最近一段') + '</span><span>' + (Number(plan.messageCount) || 0) + ' 条聊天</span></div>';
    html += '<div class="butler-book-desc">' + esc(plan.sourceNote || '') + '</div>';
    html += '<div class="butler-book-entries">';
    entries.forEach(function (e) {
      html += '<div class="butler-book-entry"><b>' + esc(e.title || '未命名') + '</b><span>' + esc(e.content || '') + '</span>' +
        (e.source ? '<small class="butler-book-source">' + esc(e.source) + '</small>' : '') + '</div>';
    });
    html += '</div></div>';
    if (plan.applied) {
      html += '<div class="butler-plan-note">' + (plan.cancelled
        ? '这次先没写。'
        : ('已' + (isAppend ? '追加进《' : '新建《') + esc(d.title || '世界书') + '》，要回退点右上角「撤销」。')) + '</div>';
    } else {
      html += '<div class="butler-plan-note">' + (isAppend ? '只追加这几条，不改原词条和别的书。' : '会新建一本，收件人只设这个角色。') + ' 点头后再写。</div>';
      html += '<div class="butler-plan-actions"><button type="button" onclick="Butler.cancelPlan(\'' + esc(plan.id) + '\')">先不写</button><button type="button" class="primary" onclick="Butler.applyPlan(\'' + esc(plan.id) + '\')">写进去</button></div>';
    }
    html += '</div>';
    return html;
  }

  function renderPlan(plan) {
    if (plan && plan.type === 'create_book') return renderBookPlan(plan);
    if (plan && plan.type === 'book_chat') return renderBookChatPlan(plan);
    if (plan && plan.type === 'persona_edit') return renderPersonaPlan(plan);
    if (plan && plan.type === 'memory_add') return renderMemoryPlan(plan);
    if (plan && plan.type === 'create_skin') return renderSkinPlan(plan);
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

  function hasThreadMessages() {
    for (var i = 0; i < thread.length; i++) {
      var m = thread[i];
      if (!m || m.welcome) continue;
      if (m.role !== 'user' && m.role !== 'assistant') continue;
      if (String(m.text || '').trim() || m.typing || m.plan) return true;
    }
    return false;
  }

  function render() {
    var chatting = hasThreadMessages();
    var page = $('page-butler');
    if (page) {
      page.classList.toggle('butler-home-mode', !chatting);
      page.classList.toggle('butler-chatting', chatting);
    }
    var box = $('butler-thread');
    if (!box) return;
    box.innerHTML = thread.map(renderMsg).join('');
    renderUndo();
    renderHeader();
    renderStatus();
    var scroll = $('butler-scroll');
    if (scroll) {
      requestAnimationFrame(function () {
        scroll.scrollTop = chatting ? scroll.scrollHeight : 0;
      });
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

  function guideSystemPrompt(text) {
    var f = facts();
    var s = settings();
    var persona = String(s.persona || DEFAULT_PERSONA).trim() || DEFAULT_PERSONA;
    return '你是「小手机」的内置管家，负责介绍小手机功能、回答使用问题，也会陪用户聊他和别的角色的聊天；用户要求时再整理世界书、写新世界书草稿或做皮肤。\n' +
      '你不是角色，不要角色扮演、不要暧昧、不要叫用户宝宝；可以像熟人一样接话。语气按下面的【管家语气】执行。\n' +
      '回答规则：\n' +
      '1. 先给结论，再给入口路径和步骤；能用一句说清就一句。\n' +
      '2. 只依据下面的功能手册和当前状态回答；手册没有的，直接说“这个我不确定”，不要编造。\n' +
      '3. 涉及删除、批量修改、清理数据、新建世界书时，明确说会先出预览、确认后才执行。\n' +
      '4. 用户问“世界书怎么分类”时，告诉他：桌面世界书 App → 总库 → 新建或点开书 → 改分类；角色要读哪本，在「角色」页加进书单；聊天设定只负责按分类/单本/词条开关。\n' +
      '5. 用户要你写世界书时，不要直接说“已经写好了”，要说“我先出一版草稿，你确认后再放进书箱”。\n' +
      '6. 用户要你做皮肤包时，不要直接说“已经换好了”，要说“我先出一版配色，你确认后再加进外观”。\n' +
      '7. 用户要按聊天记录写或补世界书时，只读他点名的那个角色、他给的时间范围内的单聊文字，以及收件范围里会对他生效的世界书；先讨论再给预览，确认后才写。不要顺手读其他角色、群聊或其他 App。\n\n' +
      '8. 用户说“陪我聊聊我和某人的聊天”时，先让他点名角色和时间段；只读那个人的单聊文字，先陪他聊看到的情况，不自动写世界书、不主动存长期记忆。等他说“那你帮我写条约束他的”，再按刚才的范围出提案。没点名时先问，不要默认读当前打开的角色。\n\n' +
      '9. 只有用户明确说“记住……”时才提议写入小记忆；不要从聊天里自动提炼，也不要声称已经记住。小记忆只作背景，不要硬套。\n\n' +
      '【管家语气】\n' + persona + '\n人格只改说话方式、称呼和边界；不能骂人、歧视、性暗示或角色扮演。\n\n' +
      memoryBlockFor(text) +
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
        { role: 'system', content: guideSystemPrompt(text) },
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
    var askDo = /写一本|写个|写一个|写本|写世界书|新建|创建|生成|做一本|加一本|想要一本|帮我写|给我写|替我写|写一|写套/.test(q);
    if (!askDo) return false;
    if (askHow && !/帮我|给我|替我/.test(q)) return false;
    return true;
  }

  function wantsChatBook(text) {
    var q = String(text || '');
    if (!/世界书|书箱|约束|规则/.test(q)) return false;
    if (!/聊天|对话|这两天|最近|昨天|今天|这周|上周/.test(q)) return false;
    if (!/帮我|给我|替我|写|加|补|改|约束|整理|总结|定/.test(q)) return false;
    if (/怎么|如何|在哪|入口|是什么|什么意思|长什么样/.test(q) && !/帮我|给我|替我/.test(q)) return false;
    return true;
  }

  function wantsChatRead(text) {
    var q = String(text || '');
    if (!q) return false;
    if (/世界书|书箱|约束|规则|写进去|加进书|写条|写一本/.test(q)) return false;
    var hasChat = /聊天|对话|单聊|聊过|说过/.test(q);
    var hasRange = /这两天|这几天|最近|昨天|今天|这周|上周/.test(q);
    var hasLook = /看看|聊聊|读读|翻翻|分析|复盘|说说|怎么了|陪聊|陪我聊|帮我读|你读/.test(q);
    var relational = /我和.*(最近|这两天|这几天)/.test(q) && /总是|吵架|闹|别扭|冷战|不回|冷淡|累|难受|委屈/.test(q);
    if (!relational && !(hasChat && (hasLook || hasRange))) return false;
    if (/怎么|如何|在哪|入口|是什么|什么意思|长什么样/.test(q) && !hasLook) return false;
    return true;
  }

  function buildChatReadContext(text, opts) {
    opts = opts || {};
    var char = opts.charId ? characterById(opts.charId) : characterByName(text);
    if (!char) return { error: 'char', names: charNameList(8) };
    var range = opts.range || chatRangeFromText(text);
    var chat = chatExcerpts(char, range);
    if (!chat.count) return { error: 'empty', char: char, range: range };
    return {
      char: char,
      range: range,
      messages: chat,
      request: String(text || '').slice(0, 200)
    };
  }

  function askForChatChar(text, kind) {
    var names = charNameList(8);
    var msg;
    if (!names.length) {
      msg = '通讯录里还没有角色卡。先建一个角色，或者在微信里和他聊几句，我才有聊天可看。';
    } else {
      msg = '可以。先得知道读谁：现在有 ' + names.join('、') + '。你点一个名字，我就只读这个人的单聊文字，不碰别人。\n时间也可以一起说，比如“周绪言，这两天”。';
    }
    var m = addAssistant(msg);
    m.ask = { kind: kind || 'chat_read', request: String(text || ''), done: false, at: Date.now() };
    saveThread();
    render();
  }

  function pendingAskMsg() {
    for (var i = thread.length - 1; i >= 0; i--) {
      var m = thread[i];
      if (m && m.ask && !m.ask.done && !m.ask.cancelled) return m;
    }
    return null;
  }

  function isAskCancel(text) {
    return /^(算了|不用了|先不|不读了|不看了|取消|不要了|换个话题|先聊别的)[。！!，,\s]*$/.test(String(text || '').trim());
  }

  function isAskNameReply(text) {
    var q = String(text || '').trim();
    if (!q || q.length > 30) return false;
    if (/皮肤|外观|整理|分类|模型|API|角色卡|记账|健康|相册|怎么|如何|在哪|是谁|是什么|为什么/.test(q)) return false;
    return !!characterByName(q);
  }

  function latestReadRef() {
    for (var i = thread.length - 1; i >= 0; i--) {
      var m = thread[i];
      var r = m && m.readRef;
      if (!r || r.windowId !== activeWindowId) continue;
      if (Date.now() - Number(r.at || 0) > 6 * 3600000) return null;
      return r;
    }
    return null;
  }

  function wantsWriteFromRead(text, ref) {
    var q = String(text || '').trim();
    if (!q || q.length > 80 || !ref) return false;
    if (/别写|先不写|不要写|不加|不用写/.test(q)) return false;
    if (!/写|加|补|约束|规则|世界书|书箱/.test(q)) return false;
    if (/怎么|如何|在哪|入口|是什么|什么意思/.test(q) && !/帮我|给我/.test(q)) return false;
    if (/写一本|写个|新建|做一本/.test(q) && !/他|她|这个|刚才|上面|这条|这些/.test(q)) return false;
    var named = characterByName(q);
    if (named) return String(named.id) === String(ref.charId);
    return /他|她|这个|刚才|上面|这条|这些|就按|按你|按这/.test(q);
  }

  function readRefRequest(ref, text) {
    return '根据聊天写世界书。角色：' + String(ref.charName || '') + '。时间范围：' + String(ref.rangeLabel || '') + '。用户接着说：' + String(text || '');
  }

  function makeChatReadReply(text) {
    var ctx = buildChatReadContext(text);
    if (ctx.error === 'char') {
      askForChatChar(text, 'chat_read');
      return Promise.resolve();
    }
    if (ctx.error === 'empty') {
      addAssistant('我看了' + ctx.char.name + '的人设卡，但' + ctx.range.label + '没找到可读的文字聊天。\n你可以说“最近 7 天”或“最近 60 条”，也可以先在微信里和他聊几句再回来。');
      render();
      return Promise.resolve();
    }
    var ref = {
      charId: String(ctx.char.id || ''),
      charName: String(ctx.char.name || ''),
      rangeLabel: String(ctx.range.label || '最近一段'),
      count: Number(ctx.messages.count) || 0,
      request: String(text || '').slice(0, 200),
      at: Date.now(),
      windowId: activeWindowId
    };
    if (!apiConfig()) {
      var mNo = addAssistant('我读到了' + ref.charName + '这' + ref.count + '条单聊文字，但现在还没接模型，我没法真的陪你分析，先不瞎说。\n接好模型后，我只读你点名的这个人、这段范围，陪你把话聊清楚；不会自动写书，也不存长期记忆。');
      mNo.readRef = ref;
      saveThread();
      render();
      return Promise.resolve();
    }
    var s = settings();
    var persona = String(s.persona || DEFAULT_PERSONA).trim() || DEFAULT_PERSONA;
    var prompt = '你现在在陪用户聊他和「' + ref.charName + '」最近这段聊天，不是在做世界书。\n' +
      '只根据下面这段聊天，按你的管家人格说话：\n' +
      '1. 先接住用户现在的感受，不要急着给方案。\n' +
      '2. 说 2～3 个你从聊天里看到的具体模式，可以引一句短原话，但不要大段复述。\n' +
      '3. 最后只问一个方向问题：他更想解决哪一块，或者要不要把其中一条写成约束对方的规则。\n' +
      '不要列一二三，不要用“首先其次最后”，不要写世界书词条，不要心理诊断，不要站队骂人，不要编聊天里没有的事。\n' +
      '不要说自己已经把聊天存进记忆；这轮只在这个窗口里用。\n' +
      '如果小记忆和这段聊天冲突，以聊天为准，不要硬套小记忆。\n\n' +
      '【管家人格】\n' + persona + '\n\n' +
      memoryBlockFor(text) +
      '【聊天范围】\n' + ref.charName + '，' + ref.rangeLabel + '，共 ' + ref.count + ' 条单聊文字\n\n' +
      ctx.messages.lines.join('\n');
    return callModel([
      { role: 'system', content: '你只输出给用户看的自然语言，不要 JSON，不要角色扮演。' },
      { role: 'user', content: prompt }
    ], 900, 0.55, 90000).then(function (reply) {
      var m = addAssistant(String(reply || '').trim() || '我读完了，但这次没组织好话。你再说一句，我接着聊。');
      m.readRef = ref;
      saveThread();
      render();
    }).catch(function (e) {
      var mErr = addAssistant('我读到了' + ref.charName + '这' + ref.count + '条单聊文字，但模型这次没接上：' + String((e && e.message) || '未知错误') + '\n范围先留在这轮；你也可以直接说“写条约束他的”，我再出提案。');
      mErr.readRef = ref;
      saveThread();
      render();
    });
  }

  function wantsCreateSkin(text) {
    var q = String(text || '');
    if (!/皮肤|皮肤包|整套/.test(q)) return false;
    var askHow = /怎么|如何|在哪|入口|是什么|什么意思|长什么样/.test(q);
    if (askHow && !/帮我|给我|替我/.test(q)) return false;
    return /做|设计|生成|新建|创建|写|搞|来一套|来一个|换一套/.test(q);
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

  function sanitizeChatEntries(raw) {
    var list = (Array.isArray(raw) ? raw : []).slice(0, 3);
    var seen = {};
    var entries = [];
    list.forEach(function (e, i) {
      e = e || {};
      var title = String(e.title || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 32);
      var content = String(e.content || '').trim().slice(0, 600);
      var source = String(e.source || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!title || content.length < 12 || seen[title]) return;
      seen[title] = true;
      entries.push({ title: title, content: content, constant: true, source: source });
    });
    if (!entries.length) throw new Error('模型没写出可用的约束词条');
    return entries;
  }

  function composeChatBookPlan(data, ctx, request, feedback) {
    var entries = sanitizeChatEntries(data && data.entries);
    var targetId = String((data && data.targetBookId) || '').trim();
    var targetBook = null;
    (ctx.books || []).forEach(function (b) {
      if (b.id === targetId) targetBook = b;
    });
    if (!targetBook) targetId = '';
    var newBook = (data && data.newBook) || {};
    var draft;
    if (targetBook) {
      draft = {
        title: targetBook.title,
        desc: targetBook.desc || '',
        category: targetBook.category || '规则',
        entries: entries
      };
    } else {
      draft = {
        title: String(newBook.title || (ctx.char.name + ' · 相处约定')).replace(/[\r\n]+/g, ' ').trim().slice(0, 40),
        desc: String(newBook.desc || ('根据和' + ctx.char.name + '的最近聊天整理。')).replace(/[\r\n]+/g, ' ').trim().slice(0, 220),
        category: normalCategory(newBook.category || '规则'),
        entries: entries
      };
    }
    var countText = ctx.messages.count + ' 条';
    if (ctx.messages.total > ctx.messages.count) countText = '最近 ' + ctx.messages.count + ' 条（这段共 ' + ctx.messages.total + ' 条）';
    var sourceNote = '依据：' + ctx.char.name + '的人设卡 · ' + ctx.range.label + ' ' + countText + '聊天 · ' + (ctx.bookCount || 0) + ' 本会对他生效的世界书';
    var reply = String((data && data.reply) || '').trim().slice(0, 500);
    var analysis = String((data && data.analysis) || '').trim().slice(0, 600);
    var text = (reply || ('我看了' + ctx.char.name + '的人设卡和你们' + ctx.range.label + '的聊天。')) +
      (analysis ? '\n\n' + analysis : '') +
      '\n\n你看这版力度合不合适？要更硬、更软，或者换一种说法，直接跟我说；点头我就写进去。';
    return {
      text: text,
      plan: {
        id: 'bookchat_' + Date.now(),
        type: 'book_chat',
        charId: ctx.char.id,
        charName: ctx.char.name,
        range: { label: ctx.range.label, start: ctx.range.start, end: ctx.range.end, fallback: ctx.range.fallback || 40 },
        rangeLabel: ctx.range.label,
        messageCount: ctx.messages.count,
        targetBookId: targetId,
        targetTitle: targetBook ? targetBook.title : '',
        mode: targetBook ? 'append' : 'create',
        draft: draft,
        sourceNote: sourceNote,
        request: String(request || '').slice(0, 200),
        feedback: String(feedback || '').slice(0, 120),
        applied: false,
        cancelled: false
      }
    };
  }

  async function aiChatBookProposal(ctx, feedback, previous) {
    var options = (ctx.books || []).map(function (b) {
      return {
        id: b.id,
        title: b.title,
        category: b.category,
        desc: b.desc,
        entries: b.entries
      };
    });
    var prompt = '你是小手机的内置管家。用户想根据真实聊天，给某个角色补一条或几条世界书约束。\n' +
      '你只能依据下面的人设卡、聊天片段和现有世界书判断；不要编造聊天里没出现的事，不要把猜测写成事实。\n' +
      '先用管家口吻跟用户讨论：用 1～2 句话点出你看到的模式，再给建议。不要直接说“已经写好了”，现在只是提案。\n' +
      '写词条的规则：\n' +
      '1. 只写“相处方式 / 行为边界 / 说话方式”，具体、可执行；不写心理诊断、惩罚、威胁、限制人身自由。\n' +
      '2. 1～3 条词条，标题 2～12 个字，内容 60～220 字，constant=true。\n' +
      '3. 不要把用户的私密原话大段抄进世界书；可以概括触发场景。\n' +
      '4. 现有书里已经有相近规则时，优先追加到最相关的一本，targetBookId 填它的 id；没有合适书就传空字符串，并在 newBook 里给新书名。\n' +
      '5. 新书收件人固定是这个角色本人，category 用「规则」。\n' +
      '严格输出 JSON，不要 markdown、不要解释别的：\n' +
      '{"reply":"我看完后先说的一句","analysis":"你看到的模式和建议","targetBookId":"","newBook":{"title":"书名","desc":"一句简介","category":"规则"},"entries":[{"title":"条目标题","content":"约束内容","source":"来自哪段聊天，15字内"}]}\n\n' +
      '用户原话：' + ctx.request + '\n\n' +
      (feedback ? '用户对上一版的修改意见：' + feedback + '\n上一版词条：' + JSON.stringify(previous || []) + '\n\n' : '') +
      '角色人设卡：\n' + JSON.stringify(ctx.card, null, 1) + '\n\n' +
      '会对他生效的现有世界书：\n' + JSON.stringify(options, null, 1) + '\n\n' +
      '这段聊天（按时间顺序，带原始序号）：\n' + ctx.messages.lines.join('\n');
    var raw = await callModel([
      { role: 'system', content: '你只输出严格 JSON。不要角色扮演。' },
      { role: 'user', content: prompt }
    ], 1500, 0.35);
    var data = extractJson(raw);
    if (!data) throw new Error('世界书提案格式不对');
    return data;
  }

  async function makeChatBookPlan(text) {
    var ctx = buildChatBookContext(text);
    if (ctx.error === 'char') {
      askForChatChar(text, 'chat_write');
      return;
    }
    if (ctx.error === 'empty') {
      addAssistant('我看了' + ctx.char.name + '的人设卡，但' + ctx.range.label + '没找到可读的文字聊天。\n你可以说“最近 7 天”或“最近 60 条”，也可以先在微信里和他聊几句再回来。');
      render();
      return;
    }
    if (!apiConfig()) {
      addAssistant('我可以读' + ctx.char.name + '的人设卡、这段时间的 ' + ctx.messages.count + ' 条聊天和 ' + ctx.bookCount + ' 本世界书，但整理成提案要先接模型。\n去管家右上角设置，或桌面「设置」里填好 Key、接口和模型名，再回来跟我说。');
      render();
      return;
    }
    var data = await aiChatBookProposal(ctx, '', null);
    var built = composeChatBookPlan(data, ctx, text, '');
    addAssistant(built.text, { plan: built.plan });
    render();
  }

  function pendingBookChatMsg() {
    for (var i = thread.length - 1; i >= 0; i--) {
      var p = thread[i] && thread[i].plan;
      if (p && p.type === 'book_chat' && !p.applied && !p.cancelled) return thread[i];
    }
    return null;
  }

  function isBookChatConfirm(text) {
    var q = String(text || '').trim();
    if (!q || q.length > 24) return false;
    if (/改|再|轻|重|硬|软|别|不要|但是|不过|只是|语气|措辞|力度|温和|凶|强|弱|具体|短|长/.test(q)) return false;
    return /^(好|可以|行|嗯|对|同意|确认|没问题|ok|OK|那就|就按|按这个|写吧|写进|加进|放进去|加上)/.test(q);
  }

  function isBookChatFeedback(text) {
    var q = String(text || '').trim();
    if (!q) return false;
    if (/帮我|做皮肤|写一本|整理分类|怎么|在哪|入口|是什么/.test(q)) return false;
    return /改|再|轻|重|硬|软|别|不要|加|删|换|语气|措辞|力度|温和|凶|强|弱|具体|短|长|收一点|放一点/.test(q);
  }

  function isBookChatCancel(text) {
    return /^(不用了|算了|先不写|不写|先不|取消|不要了)[。！!，,\s]*$/.test(String(text || '').trim());
  }

  function personaInstructionFromText(text) {
    var q = String(text || '').trim();
    if (!q || q.length > 60) return '';
    var stripped = q.replace(/^(?:请|麻烦)?\s*(?:帮我)?\s*(?:记住|记一下|记下)\s*[：:，,]?\s*/, '');
    if (stripped !== q && /^(以后|从今|从现在|你以后|以后你|别再|别老|别总|不要老|不要总|说话|你说话|你最好|你可以|叫我|称呼|人格|人设|语气|口吻)/.test(stripped)) q = stripped;
    if (/世界书|书箱|皮肤|外观|角色卡|记忆宫殿|模型|API|撤销|部署|代码|记账|健康|相册/.test(q)) return '';
    if (!/^(以后|从今|从现在|你以后|以后你|别再|别老|别总|不要老|不要总|说话|你说话|你最好|你可以|叫我|称呼|人格|人设|语气|口吻)/.test(q)) return '';
    if (!/别|不要|改|换|叫|称呼|语气|口吻|说话|软|硬|短|长|直接|温和|温柔|冷|暖|主动|少|多|列|总结|反问|说教/.test(q)) return '';
    return q;
  }

  function pendingPersonaMsg() {
    for (var i = thread.length - 1; i >= 0; i--) {
      var p = thread[i] && thread[i].plan;
      if (p && p.type === 'persona_edit' && !p.applied && !p.cancelled) return thread[i];
    }
    return null;
  }

  function isPersonaConfirm(text) {
    var q = String(text || '').trim();
    if (!q || q.length > 16) return false;
    if (/不要|别|先不|不改|不加|不用|换|再/.test(q)) return false;
    return /^(好|可以|行|嗯|对|加上|加进去|就这么定|同意|确认|没问题|ok|OK)/.test(q);
  }

  function isPersonaCancel(text) {
    return /^(不用了|算了|先不改|不改|取消|不要了|先不)[。！!，,\s]*$/.test(String(text || '').trim());
  }

  function makePersonaPlan(instruction) {
    var q = String(instruction || '').trim();
    if (!q) return;
    var s = settings();
    var before = String(s.persona || DEFAULT_PERSONA).trim() || DEFAULT_PERSONA;
    if (before.indexOf(q) !== -1) {
      addAssistant('这条已经在你的管家人格里了。想改得更具体，直接说“把哪句换成哪句”，我再给你一版。');
      render();
      return;
    }
    var after = before + '\n' + q;
    if (after.length > 260) {
      addAssistant('人格卡现在有 ' + before.length + ' 字，塞不下这句了。你可以先去设置里删掉一句旧的，或者把想加的说短一点。');
      render();
      return;
    }
    thread.forEach(function (m) {
      var p = m && m.plan;
      if (p && p.type === 'persona_edit' && !p.applied && !p.cancelled) {
        p.applied = true;
        p.cancelled = true;
      }
    });
    var plan = {
      id: 'persona_' + Date.now(),
      type: 'persona_edit',
      before: before,
      after: after,
      line: q,
      applied: false,
      cancelled: false
    };
    addAssistant('可以，我把这句放进你的管家人格：\n“' + q + '”\n只改它说话的方式，不动记忆、角色和世界书。要加吗？', { plan: plan });
    render();
  }

  function renderPersonaPlan(plan) {
    var html = '<div class="butler-plan butler-persona-plan" data-plan-id="' + esc(plan.id) + '">';
    html += '<div class="butler-plan-head"><span>人格微调</span><b>+1 句</b></div>';
    html += '<div class="butler-persona-diff">';
    html += '<div class="butler-persona-row"><small>现在</small><p class="is-now">' + esc(plan.before || '') + '</p></div>';
    html += '<div class="butler-persona-row"><small>加上</small><p class="is-add">' + esc(plan.line || '') + '</p></div>';
    html += '</div>';
    if (plan.applied) {
      html += '<div class="butler-plan-note">' + (plan.cancelled
        ? '这次先没改。'
        : '已加进管家人格，下一条消息就按这个说话。要回退点右上角「撤销」。') + '</div>';
    } else {
      html += '<div class="butler-plan-note">只改管家自己；记忆、角色卡、世界书都不动。</div>';
      html += '<div class="butler-plan-actions"><button type="button" onclick="Butler.cancelPlan(\'' + esc(plan.id) + '\')">先不改</button><button type="button" class="primary" onclick="Butler.applyPlan(\'' + esc(plan.id) + '\')">加进人格</button></div>';
    }
    html += '</div>';
    return html;
  }

  function applyPersonaPlan(msg) {
    var p = msg && msg.plan;
    if (!p || p.type !== 'persona_edit') return;
    var s = settings();
    var before = String(s.persona || DEFAULT_PERSONA);
    s.persona = String(p.after || '').trim() || DEFAULT_PERSONA;
    saveSettingsStore(s);
    try {
      localStorage.setItem(UNDO_KEY, JSON.stringify({
        at: Date.now(),
        type: 'persona_edit',
        before: before,
        after: s.persona,
        windowId: activeWindowId
      }));
    } catch (eUndo) {}
    p.before = before;
    p.applied = true;
    p.cancelled = false;
    msg.text = '好，管家人格已经更新。下一条消息起，我就按这个说话。';
    saveThread();
    renderStatus();
    render();
    toast('人格已更新');
  }

  function memoryInstructionFromText(text) {
    var q = String(text || '').trim();
    if (!q || q.length > 100) return '';
    var m = q.match(/^(?:请|麻烦)?\s*(?:帮我)?\s*(?:记住|记一下|记下|以后记得|你要记得)\s*[：:，,]?\s*(.*)$/);
    if (!m) return '';
    var core = String(m[1] || '').replace(/[\r\n]+/g, ' ').trim();
    if (!core || core.length > MEMORY_TEXT_MAX) return '';
    if (/密码|密钥|api\s*key|token|身份证|银行卡/.test(core)) return '';
    if (/^(以后|从今|从现在|你以后|别再|别老|别总|不要老|不要总|说话|你说话|你最好|你可以|叫我|称呼|人格|人设|语气|口吻)/.test(core)) return '';
    return core;
  }

  function pendingMemoryMsg() {
    for (var i = thread.length - 1; i >= 0; i--) {
      var p = thread[i] && thread[i].plan;
      if (p && p.type === 'memory_add' && !p.applied && !p.cancelled) return thread[i];
    }
    return null;
  }

  function isMemoryConfirm(text) {
    var q = String(text || '').trim();
    if (!q || q.length > 16) return false;
    if (/不要|别|先不|不记|不用|算了|取消/.test(q)) return false;
    return /^(好|可以|行|记下|记吧|记住|记这一句|确认|没问题|就这么记|ok|OK)/.test(q);
  }

  function isMemoryCancel(text) {
    return /^(不用了|算了|先不记|不记|取消|不要了|先不)[。！!，,\s]*$/.test(String(text || '').trim());
  }

  function makeMemoryPlan(text) {
    var body = cleanMemoryText(text);
    if (!body) return;
    var list = memoryList();
    var exists = list.filter(function (m) { return m.text === body || m.text.indexOf(body) !== -1 || body.indexOf(m.text) !== -1; })[0];
    if (exists) {
      addAssistant('这条已经在小记忆里了：\n“' + exists.text + '”\n要改的话，去设置里删掉旧的那条，再记新的。');
      render();
      return;
    }
    if (list.length >= MEMORY_LIMIT) {
      addAssistant('小记忆现在有 ' + list.length + ' 条，到上限了。先去设置里删一条，再来记这句。');
      render();
      return;
    }
    thread.forEach(function (m) {
      var p = m && m.plan;
      if (p && p.type === 'memory_add' && !p.applied && !p.cancelled) {
        p.applied = true;
        p.cancelled = true;
      }
    });
    var plan = { id: 'memory_' + Date.now(), type: 'memory_add', text: body, applied: false, cancelled: false };
    addAssistant('我把这句记成一条小记忆：\n“' + body + '”\n只给管家自己用，按话题最多取 3 条；不进角色记忆、世界书和人格。要记吗？', { plan: plan });
    render();
  }

  function renderMemoryPlan(plan) {
    var list = memoryList();
    var html = '<div class="butler-plan butler-memory-plan" data-plan-id="' + esc(plan.id) + '">';
    html += '<div class="butler-plan-head"><span>小记忆</span><b>' + list.length + ' / ' + MEMORY_LIMIT + '</b></div>';
    html += '<div class="butler-memory-line">' + esc(plan.text || '') + '</div>';
    if (plan.applied) {
      html += '<div class="butler-plan-note">' + (plan.cancelled
        ? '这次先没记。'
        : '已记下。要回退点右上角「撤销」。') + '</div>';
    } else {
      html += '<div class="butler-plan-note">只让管家在相关话题里参考；不进角色记忆、世界书和人格。</div>';
      html += '<div class="butler-plan-actions"><button type="button" onclick="Butler.cancelPlan(\'' + esc(plan.id) + '\')">先不记</button><button type="button" class="primary" onclick="Butler.applyPlan(\'' + esc(plan.id) + '\')">记下来</button></div>';
    }
    html += '</div>';
    return html;
  }

  function applyMemoryPlan(msg) {
    var p = msg && msg.plan;
    if (!p || p.type !== 'memory_add') return;
    var entry = memoryAdd(p.text);
    if (!entry) {
      toast('没记上：可能到上限了，先去设置里删一条');
      return;
    }
    if (entry.duplicate) {
      p.applied = true;
      msg.text = '这条已经在记忆里了，没有重复记。';
      saveThread();
      render();
      renderMemorySettings();
      return;
    }
    try {
      localStorage.setItem(UNDO_KEY, JSON.stringify({
        at: Date.now(),
        type: 'memory_add',
        memoryId: entry.id,
        text: entry.text,
        windowId: activeWindowId
      }));
    } catch (eUndo) {}
    p.applied = true;
    p.cancelled = false;
    p.memoryId = entry.id;
    msg.text = '好，这句记下了。只给管家自己用，按话题取，不会进角色记忆。';
    saveThread();
    render();
    renderMemorySettings();
    toast('已记下');
  }

  async function refineBookChatPlan(msg, feedback) {
    var p = msg.plan;
    var ctx = buildChatBookContext(p.request, { charId: p.charId, range: p.range });
    if (ctx.error === 'empty') throw new Error('这段聊天现在读不到了');
    if (ctx.error === 'char') throw new Error('角色卡现在找不到了');
    var data = await aiChatBookProposal(ctx, feedback, p.draft && p.draft.entries);
    var built = composeChatBookPlan(data, ctx, p.request, feedback);
    p.draft = built.plan.draft;
    p.targetBookId = built.plan.targetBookId;
    p.targetTitle = built.plan.targetTitle;
    p.mode = built.plan.mode;
    p.sourceNote = built.plan.sourceNote;
    p.feedback = String(((p.feedback || '') + '；' + feedback).slice(-120));
    msg.text = built.text;
    saveThread();
    render();
    toast('改好了，再看看这版');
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

  function skinHex(value, fallback) {
    var s = String(value || '').trim().toLowerCase();
    if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(s)) return fallback;
    if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    return s;
  }

  function skinRgb(hex) {
    var s = skinHex(hex, '#000000').slice(1);
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16)
    };
  }

  function skinMix(a, b, t) {
    var ca = skinRgb(a), cb = skinRgb(b);
    var k = Math.max(0, Math.min(1, t));
    function part(x, y) { return Math.round(x + (y - x) * k).toString(16).padStart(2, '0'); }
    return '#' + part(ca.r, cb.r) + part(ca.g, cb.g) + part(ca.b, cb.b);
  }

  function skinRgba(hex, alpha) {
    var c = skinRgb(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + alpha + ')';
  }

  function skinLum(hex) {
    var c = skinRgb(hex);
    function ch(v) {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }

  function skinContrast(a, b) {
    var x = skinLum(a), y = skinLum(b);
    var hi = Math.max(x, y), lo = Math.min(x, y);
    return (hi + 0.05) / (lo + 0.05);
  }

  function skinInk(preferred, bg) {
    var p = skinHex(preferred, '');
    if (p && skinContrast(p, bg) >= 3.2) return p;
    var darkInk = '#111111', lightInk = '#ffffff';
    return skinContrast(darkInk, bg) >= skinContrast(lightInk, bg) ? darkInk : lightInk;
  }

  function sanitizeSkinDraft(raw, sourceText) {
    var source = (raw && raw.pack) ? raw.pack : (raw || {});
    var label = String(source.label || '管家皮肤').replace(/[\r\n]+/g, ' ').trim().slice(0, 24) || '管家皮肤';
    var sub = String(source.sub || '管家配色 · 浅色/深色').replace(/[\r\n]+/g, ' ').trim().slice(0, 36) || '管家配色 · 浅色/深色';
    var fallbackLight = {
      bg: '#f4efe7', surface: '#fffdf8', surfaceAlt: '#ebe3d6',
      text: '#2b2620', sub: '#6f665b', muted: '#a3998b',
      accent: '#c26b4a', line: '#e2d8c9',
      userBubble: '#c26b4a', userText: '#ffffff',
      botBubble: '#fffdf8', botText: '#2b2620'
    };
    var fallbackDark = {
      bg: '#1f1b17', surface: '#2a241e', surfaceAlt: '#352d25',
      text: '#f2e9dc', sub: '#c2b4a2', muted: '#8f8272',
      accent: '#e08b68', line: '#443a30',
      userBubble: '#e08b68', userText: '#1f120c',
      botBubble: '#332b23', botText: '#f2e9dc'
    };
    var keys = ['bg', 'surface', 'surfaceAlt', 'text', 'sub', 'muted', 'accent', 'line', 'userBubble', 'userText', 'botBubble', 'botText'];
    function cleanPalette(input, fallback) {
      var out = {};
      keys.forEach(function(k) { out[k] = skinHex(input && input[k], fallback[k]); });
      out.surfaceAlt = out.surfaceAlt || skinMix(out.surface, out.bg, 0.35);
      out.line = out.line || skinMix(out.text, out.bg, 0.14);
      out.text = skinInk(out.text, out.bg);
      out.sub = skinContrast(out.sub, out.bg) >= 2.8 ? out.sub : skinMix(out.text, out.bg, 0.42);
      out.muted = skinContrast(out.muted, out.bg) >= 2.0 ? out.muted : skinMix(out.text, out.bg, 0.28);
      out.userText = skinInk(out.userText, out.userBubble);
      out.botText = skinInk(out.botText, out.botBubble);
      return out;
    }
    return {
      label: label,
      sub: sub,
      light: cleanPalette(source.light, fallbackLight),
      dark: cleanPalette(source.dark, fallbackDark),
      sourceText: String(sourceText || '').slice(0, 200)
    };
  }

  function skinListDecl(p) {
    return [
      '--wechat-bg-bar: ' + p.bg + ';',
      '--wechat-bg-chat: ' + p.bg + ';',
      '--sys-bg-primary: ' + p.bg + ';',
      '--sys-bg-secondary: ' + p.surface + ';',
      '--sys-bg-bar: ' + p.bg + ';',
      '--sys-separator: ' + p.line + ';',
      '--bg-base: ' + p.bg + ';',
      '--bg-surface: ' + p.surface + ';',
      '--bg-elevated: ' + p.surfaceAlt + ';',
      '--bg-elevated-solid: ' + p.surfaceAlt + ';',
      '--color-text-primary: ' + p.text + ';',
      '--color-text-secondary: ' + p.sub + ';',
      '--text-primary: ' + p.text + ';',
      '--text-secondary: ' + p.sub + ';',
      '--text-muted: ' + p.muted + ';',
      '--border-default: ' + p.line + ';',
      '--color-border-subtle: ' + skinRgba(p.text, 0.09) + ';',
      '--accent-primary: ' + p.accent + ';',
      '--accent-soft: ' + skinRgba(p.accent, 0.12) + ';',
      '--qq-accent: ' + p.accent + ';',
      '--qq-line: ' + p.line + ';',
      '--qq-search: ' + p.surfaceAlt + ';',
      '--qq-input: ' + p.surfaceAlt + ';',
      '--kkt-blue: ' + p.bg + ';',
      '--kkt-ink: ' + p.text + ';',
      '--kkt-muted: ' + p.sub + ';',
      '--kkt-input: ' + p.surfaceAlt + ';'
    ].join('\n');
  }

  function skinListRules(p, prefix) {
    function sel(s) { return prefix ? prefix + ' ' + s : s; }
    return [
      sel('.wechat-main-header') + ' { background: ' + p.bg + ' !important; border-bottom-color: ' + p.line + ' !important; }',
      sel('.wechat-main-title') + ', ' + sel('.wechat-header-star-btn') + ', ' + sel('.wechat-header-icon-btn') + ' { color: ' + p.text + ' !important; }',
      sel('.wechat-search-wrap') + ' { background: ' + p.bg + ' !important; }',
      sel('.wechat-search-bar') + ' { background: ' + p.surfaceAlt + ' !important; border-color: ' + p.line + ' !important; box-shadow: none !important; }',
      sel('.wechat-search-input') + ' { color: ' + p.text + ' !important; }',
      sel('.wechat-chat-item') + ' { background: ' + p.surface + ' !important; border-bottom-color: ' + p.line + ' !important; }',
      sel('.wechat-chat-item:active') + ' { background: ' + p.surfaceAlt + ' !important; }',
      sel('.wechat-item-name') + ' { color: ' + p.text + ' !important; }',
      sel('.wechat-item-time') + ' { color: ' + p.muted + ' !important; }',
      sel('.wechat-item-lastmsg') + ' { color: ' + p.sub + ' !important; }',
      sel('.wechat-bottom-tabbar') + ' { background: ' + p.surface + ' !important; border-top-color: ' + p.line + ' !important; }',
      sel('.wechat-tab-btn') + ' { color: ' + p.muted + ' !important; }',
      sel('.wechat-tab-btn.active') + ' { color: ' + p.accent + ' !important; }',
      sel('.wx-graph-entry') + ', ' + sel('.contact-card-item') + ', ' + sel('.discover-item') + ', ' + sel('.me-menu-item') + ' { background: ' + p.surface + ' !important; border-color: ' + p.line + ' !important; }'
    ].join('\n');
  }

  function skinChatDecl(p) {
    return [
      '--wechat-bg-chat: ' + p.bg + ';',
      '--wechat-bg-bar: ' + p.bg + ';',
      '--wechat-bg-input: ' + p.surface + ';',
      '--chat-drawer-bg: ' + p.surface + ';',
      '--bubble-bot: ' + p.botBubble + ';',
      '--bubble-bot-text: ' + p.botText + ';',
      '--bubble-user: ' + p.userBubble + ';',
      '--bubble-user-text: ' + p.userText + ';',
      '--bg-base: ' + p.bg + ';',
      '--bg-surface: ' + p.surface + ';',
      '--bg-elevated: ' + p.surfaceAlt + ';',
      '--bg-elevated-solid: ' + p.surfaceAlt + ';',
      '--color-text-primary: ' + p.text + ';',
      '--color-text-secondary: ' + p.sub + ';',
      '--text-primary: ' + p.text + ';',
      '--text-secondary: ' + p.sub + ';',
      '--text-muted: ' + p.muted + ';',
      '--border-default: ' + p.line + ';',
      '--color-border-subtle: ' + skinRgba(p.text, 0.09) + ';',
      '--accent-primary: ' + p.accent + ';',
      '--accent-soft: ' + skinRgba(p.accent, 0.12) + ';',
      '--chat-bubble-outline: ' + p.line + ';'
    ].join('\n');
  }

  function skinChatRules(p, prefix) {
    function sel(s) { return prefix ? prefix + ' ' + s : s; }
    return [
      sel('.wechat-header') + ' { background: ' + p.bg + ' !important; border-bottom-color: ' + p.line + ' !important; }',
      sel('.wechat-header .wechat-title') + ', ' + sel('.wechat-header .wechat-sub-hint') + ', ' + sel('.wechat-header .wechat-back-btn') + ' { color: ' + p.text + ' !important; }',
      sel('.wechat-chat-screen') + ' { background: ' + p.bg + ' !important; }',
      sel('.msg-time-hint') + ' { color: ' + p.muted + ' !important; }',
      sel('.msg-avatar') + ' { border-color: ' + p.line + ' !important; }',
      sel('.wechat-input-bar-v2') + ' { background: ' + p.surface + ' !important; border-top-color: ' + p.line + ' !important; }',
      sel('.chat-circle-btn') + ' { color: ' + p.text + ' !important; }',
      sel('.chat-pill-input-box') + ' { background: ' + p.surfaceAlt + ' !important; border-color: ' + p.line + ' !important; }',
      sel('.chat-capsule-textarea') + ' { color: ' + p.text + ' !important; }',
      sel('.chat-capsule-textarea::placeholder') + ' { color: ' + p.muted + ' !important; }',
      sel('.chat-inner-action-btn') + ' { color: ' + p.muted + ' !important; }',
      sel('.chat-quote-bar') + ', ' + sel('.chat-multi-bar') + ', ' + sel('.plus-action-drawer-v3') + ' { background: ' + p.surface + ' !important; border-color: ' + p.line + ' !important; }'
    ].join('\n');
  }

  function skinListCss(light, dark) {
    var day = skinListDecl(light) + '\n' + skinListRules(light, '');
    var night = 'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] {\n' + skinListDecl(dark) + '\n}\n' +
      skinListRules(dark, 'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"]');
    return day + '\n\n' + night;
  }

  function skinChatCss(light, dark) {
    var day = skinChatDecl(light) + '\n' + skinChatRules(light, '');
    var night = 'html[data-theme="dark"] #page-chat[data-skin="chat-page"] {\n' + skinChatDecl(dark) + '\n}\n' +
      skinChatRules(dark, 'html[data-theme="dark"] #page-chat[data-skin="chat-page"]');
    return day + '\n\n' + night;
  }

  function skinPackFromDraft(draft) {
    var listCss = skinListCss(draft.light, draft.dark);
    var chatCss = skinChatCss(draft.light, draft.dark);
    return {
      id: 'butler-skin-' + Date.now().toString(36),
      label: draft.label,
      sub: draft.sub,
      chrome: '',
      regions: {
        'chat-list': listCss,
        'chat-contacts': listCss,
        'chat-discover': listCss,
        'chat-me': listCss,
        'chat-page': chatCss
      },
      look: {},
      structure: ''
    };
  }

  async function aiSkinDraft(text) {
    var prompt = '你是小手机的外观设计师。用户想要一套聊天皮肤，请根据描述给出配色，不要写 CSS。\n' +
      '规则：\n' +
      '1. 同时给浅色和深色两套配色，都必须是完整可用的十二个颜色。\n' +
      '2. 只输出十六进制颜色，不要写颜色名、rgb 或渐变。\n' +
      '3. 文字和背景要能看清；浅色不要灰得发脏，深色不要纯黑压死。\n' +
      '4. label 是皮肤名，2～10 个字；sub 是一句风格说明，4～18 个字。\n' +
      '5. 不要模仿现实品牌，不要写政治、色情、违法内容。\n' +
      '严格输出 JSON，不要 markdown、不要解释别的：\n' +
      '{"reply":"一句话说明你做了什么样的配色","pack":{"label":"皮肤名","sub":"风格说明","light":{"bg":"#...","surface":"#...","surfaceAlt":"#...","text":"#...","sub":"#...","muted":"#...","accent":"#...","line":"#...","userBubble":"#...","userText":"#...","botBubble":"#...","botText":"#..."},"dark":{"bg":"#...","surface":"#...","surfaceAlt":"#...","text":"#...","sub":"#...","muted":"#...","accent":"#...","line":"#...","userBubble":"#...","userText":"#...","botBubble":"#...","botText":"#..."}}}\n\n' +
      '颜色含义：bg 页面底色，surface 卡片和输入框，surfaceAlt 次级面，text 主文字，sub 次文字，muted 弱文字，accent 强调色，line 分隔线，userBubble 我的气泡，userText 我的气泡文字，botBubble 角色气泡，botText 角色气泡文字。\n\n' +
      '用户原话：' + text + '\n\n最近对话：\n' + recentContext();
    var raw = await callModel([
      { role: 'system', content: '你只输出严格 JSON。不要写 CSS，不要角色扮演。' },
      { role: 'user', content: prompt }
    ], 1600, 0.45);
    var data = extractJson(raw);
    if (!data) throw new Error('皮肤配色格式不对');
    return data;
  }

  function makeSkinPlan(text) {
    var q = String(text || '').trim();
    if (!apiConfig()) {
      addAssistant('做皮肤包要先接模型。去管家右上角设置，或桌面「设置」里填好 Key、接口和模型名，再回来跟我说“帮我做一套××皮肤”。\n如果不想接模型，也可以去外观 App 的「我的整套」里贴 CSS 手动存一套。');
      render();
      return;
    }
    var topic = q
      .replace(/^(请|麻烦)?\s*(帮我|给我|替我)?\s*/g, '')
      .replace(/^(做|设计|生成|新建|创建|写|搞|来)(一套|一个|个)?\s*/g, '')
      .replace(/皮肤包|皮肤|整套/g, '')
      .replace(/^(的|关于|主题是|想要|要)\s*/g, '')
      .replace(/的$/g, '')
      .replace(/[，。！？、,.!?\s]/g, '');
    if (topic.length < 2) {
      addAssistant('可以。先告诉我想要什么感觉：清透、奶油、夜间、复古、海盐蓝这类都行。\n最好再带一句“偏浅还是偏深”，我先出一版浅色＋深色的配色给你看。');
      render();
      return;
    }
    return aiSkinDraft(text).then(function (raw) {
      var draft = sanitizeSkinDraft(raw, text);
      var reply = String((raw && raw.reply) || '').trim();
      var head = reply ? reply + '\n' : '';
      head += '我做了一套《' + draft.label + '》的配色，浅色和深色各一套。下面是预览；确认后才加进外观，不会改你现在的皮肤。';
      var plan = { id: 'skinplan_' + Date.now(), type: 'create_skin', draft: draft, applied: false };
      addAssistant(head, { plan: plan });
      render();
    }).catch(function (e) {
      addAssistant('这次没做出来：' + String((e && e.message) || '未知错误') + '\n你可以把想要的颜色和感觉再说具体一点，我重做一版。');
      render();
    });
  }

  function renderSkinPlan(plan) {
    var d = plan.draft || {};
    var p = d.light || {};
    var applied = !!plan.applied;
    var previewStyle = '--sb-bg:' + p.bg + ';--sb-surface:' + p.surface + ';--sb-bar:' + p.bg + ';--sb-text:' + p.text + ';--sb-sub:' + p.sub + ';--sb-accent:' + p.accent + ';--sb-user:' + p.userBubble + ';--sb-user-text:' + p.userText + ';--sb-bot:' + p.botBubble + ';--sb-bot-text:' + p.botText + ';';
    var swatches = [
      ['页面', p.bg], ['卡片', p.surface], ['强调', p.accent], ['主文字', p.text], ['我的气泡', p.userBubble], ['角色气泡', p.botBubble]
    ].map(function (it) {
      return '<span class="butler-skin-swatch" title="' + esc(it[0]) + '" style="background:' + it[1] + ';"></span>';
    }).join('');
    var html = '<div class="butler-plan butler-skin-plan" data-plan-id="' + esc(plan.id) + '">';
    html += '<div class="butler-plan-head"><span>皮肤包草稿</span><b>浅色 + 深色</b></div>';
    html += '<div class="butler-skin-body">';
    html += '<div class="butler-skin-title">《' + esc(d.label || '管家皮肤') + '》</div>';
    html += '<div class="butler-skin-sub">' + esc(d.sub || '管家配色') + ' · 聊天四屏＋聊天页</div>';
    html += '<div class="butler-skin-preview" style="' + previewStyle + '">';
    html += '<div class="butler-skin-bar"><span class="butler-skin-bar-title">消息</span><span class="butler-skin-bar-dot"></span></div>';
    html += '<div class="butler-skin-chat">';
    html += '<div class="butler-skin-time">今天 14:20</div>';
    html += '<div class="butler-skin-bubble bot">晚上一起吃饭吗？</div>';
    html += '<div class="butler-skin-bubble user">好啊，我等你。</div>';
    html += '</div></div>';
    html += '<div class="butler-skin-swatches">' + swatches + '</div>';
    html += '<div class="butler-skin-note">只换颜色，不改布局和动效；浅色、深色两套都会存进去。</div>';
    if (applied) {
      if (plan.cancelled) {
        html += '<div class="butler-plan-note">已取消，这套没有加进外观。</div>';
      } else {
        html += '<div class="butler-plan-note">已加进外观，当前已套用' + (plan.skinId ? '，要回退点右上角「撤销」。' : '。') + '</div>';
      }
    } else {
      html += '<div class="butler-plan-note">确认后才写入「外观 → 我的整套」，不会动现有皮肤。</div>';
      html += '<div class="butler-plan-actions"><button type="button" onclick="Butler.cancelPlan(\'' + esc(plan.id) + '\')">先不套</button><button type="button" class="primary" onclick="Butler.applyPlan(\'' + esc(plan.id) + '\')">加进外观</button></div>';
    }
    html += '</div></div>';
    return html;
  }

  function applySkinPlan(msg) {
    if (!msg || !msg.plan || msg.plan.applied) return;
    var draft = msg.plan.draft;
    var pack = skinPackFromDraft(draft);
    var prevSkin = '';
    try { prevSkin = localStorage.getItem('momo_skin_pack') || ''; } catch (e0) {}
    var registered = false;
    try {
      if (!window.registerSkinPack || !window.applySkinPack) throw new Error('皮肤包接口没准备好');
      window.registerSkinPack(pack);
      registered = true;
      window.applySkinPack(pack.id);
      var active = '';
      try { active = localStorage.getItem('momo_skin_pack') || ''; } catch (eActive) {}
      if (active !== pack.id) throw new Error('皮肤包没有套上');
    } catch (e) {
      if (registered && window.removeSkinPack) {
        try { window.removeSkinPack(pack.id); } catch (eRemove) {}
      }
      toast('加进外观失败：' + ((e && e.message) || '未知错误'));
      return;
    }
    var undoOk = true;
    try {
      localStorage.setItem(UNDO_KEY, JSON.stringify({
        type: 'create_skin',
        packId: pack.id,
        label: pack.label,
        prevSkin: prevSkin,
        windowId: activeWindowId
      }));
    } catch (e2) {
      undoOk = false;
    }
    msg.plan.applied = true;
    msg.plan.cancelled = false;
    msg.plan.skinId = pack.id;
    msg.text = '已把《' + pack.label + '》加进外观，并套用到聊天四屏和聊天页。' +
      (undoOk ? '\n要回退点右上角「撤销」。' : '\n撤销快照没存下，可以在外观里手动换回原皮肤。');
    saveThread();
    render();
    toast('已加进外观');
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

  function applyBookChatPlan(msg) {
    var p = msg.plan;
    if (!p || p.applied) return;
    var d = p.draft || {};
    var entries = d.entries || [];
    var bookId = p.targetBookId || '';
    var added = [];
    try {
      if (p.mode === 'append') {
        if (!window.WB || typeof window.WB.appendEntries !== 'function') throw new Error('世界书追加接口没准备好');
        added = window.WB.appendEntries(bookId, entries) || [];
      } else {
        if (!window.WB || typeof window.WB.createBook !== 'function') throw new Error('世界书新建接口没准备好');
        var created = window.WB.createBook({
          title: d.title,
          desc: d.desc,
          category: d.category || '规则',
          recipients: [p.charId],
          note: '由管家根据聊天整理，可在世界书 App 里继续改',
          entries: entries
        });
        bookId = created && created.id;
        if (!bookId) throw new Error('新书没建起来');
        added = entries;
      }
    } catch (e) {
      toast('写入失败：' + ((e && e.message) || '未知错误'));
      return;
    }
    try {
      localStorage.setItem(UNDO_KEY, JSON.stringify({
        at: Date.now(),
        type: 'book_chat',
        mode: p.mode === 'append' ? 'append' : 'create',
        bookId: bookId,
        title: d.title || '世界书',
        entryIds: (added || []).map(function (e) { return e && e.id; }).filter(Boolean),
        windowId: activeWindowId
      }));
    } catch (eUndo) {
      toast('写进去了，但撤销快照没存下；可以在世界书 App 里手动删这几条。');
    }
    p.applied = true;
    p.cancelled = false;
    p.bookId = bookId;
    msg.text = p.mode === 'append'
      ? '已把这几条追加进《' + String(d.title || '世界书') + '》，原词条没动。要回退点右上角「撤销」。'
      : '已新建《' + String(d.title || '世界书') + '》，只对' + String(p.charName || '这个角色') + '生效。要回退点右上角「撤销」。';
    saveThread();
    render();
    toast(p.mode === 'append' ? '已写进世界书' : '已新建世界书');
  }

  function applyPlan(id) {
    var msg = findPlan(id);
    if (!msg || !msg.plan || msg.plan.applied) return;
    if (msg.plan.type === 'create_book') {
      applyBookPlan(msg);
      return;
    }
    if (msg.plan.type === 'book_chat') {
      applyBookChatPlan(msg);
      return;
    }
    if (msg.plan.type === 'persona_edit') {
      applyPersonaPlan(msg);
      return;
    }
    if (msg.plan.type === 'memory_add') {
      applyMemoryPlan(msg);
      return;
    }
    if (msg.plan.type === 'create_skin') {
      applySkinPlan(msg);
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
    if (msg.plan.type === 'create_book' || msg.plan.type === 'create_skin' || msg.plan.type === 'book_chat' || msg.plan.type === 'persona_edit' || msg.plan.type === 'memory_add') msg.plan.cancelled = true;
    msg.text = (msg.plan.type === 'create_book')
      ? '好，这本先不写。需要的话把题材和给谁用再说一遍，我重写一版。'
      : (msg.plan.type === 'create_skin')
        ? '好，这套先不套。需要的话把颜色感觉再说一遍，我重做一版。'
        : (msg.plan.type === 'book_chat')
          ? '好，这次先不写。要换语气、改力度，或者换个时间范围，直接跟我说。'
          : (msg.plan.type === 'persona_edit')
            ? '好，人格先不改。想改的时候直接说哪句要换。'
            : (msg.plan.type === 'memory_add')
              ? '好，这条先不记。以后想记，直接说“记住……”。'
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
    if (raw.type === 'memory_add') {
      if (!raw.memoryId) { toast('没有可撤销的小记忆'); renderUndo(); return; }
      if (!memoryRemove(raw.memoryId)) { toast('这条已经不在小记忆里了'); renderUndo(); return; }
      try { localStorage.removeItem(UNDO_KEY); } catch (eMemUndo) {}
      renderMemorySettings();
      addAssistant('已把刚记的那句从管家小记忆里删掉，别的地方没动。');
      render();
      toast('已撤销这条记忆');
      return;
    }
    if (raw.type === 'persona_edit') {
      var sPersona = settings();
      sPersona.persona = String(raw.before || DEFAULT_PERSONA);
      saveSettingsStore(sPersona);
      try { localStorage.removeItem(UNDO_KEY); } catch (e4) {}
      addAssistant('已把管家人格退回上一版。下一条消息起按旧版说话。');
      renderStatus();
      render();
      toast('已撤销人格改动');
      return;
    }
    if (raw.type === 'create_skin') {
      if (!raw.packId) { toast('没有可撤销的皮肤包'); renderUndo(); return; }
      try {
        if (raw.prevSkin && window.getSkinPack && window.getSkinPack(raw.prevSkin) && window.applySkinPack) {
          window.applySkinPack(raw.prevSkin, true);
        } else if (window.revertSkinPack) {
          window.revertSkinPack(true);
        }
      } catch (eSkin) {
        toast('撤销失败：' + ((eSkin && eSkin.message) || '未知错误'));
        return;
      }
      var removedSkin = false;
      try {
        removedSkin = !!(window.removeSkinPack && window.removeSkinPack(raw.packId));
      } catch (eRemoveSkin) {
        toast('撤销失败：' + ((eRemoveSkin && eRemoveSkin.message) || '未知错误'));
        return;
      }
      try { localStorage.removeItem(UNDO_KEY); } catch (e3) {}
      addAssistant(removedSkin
        ? '已撤销，刚才由管家新建的《' + String(raw.label || '皮肤包') + '》已经从外观移除，并切回了原来的皮肤。'
        : '已切回原来的皮肤；《' + String(raw.label || '皮肤包') + '》可能已经不在外观里了。');
      render();
      toast('已撤销皮肤包');
      return;
    }
    if (raw.type === 'book_chat') {
      if (!raw.bookId) { toast('没有可撤销的世界书改动'); renderUndo(); return; }
      var chatOk = false;
      try {
        if (raw.mode === 'append') {
          chatOk = !!(window.WB && typeof window.WB.removeEntries === 'function' && window.WB.removeEntries(raw.bookId, raw.entryIds || []));
        } else {
          chatOk = !!(window.WB && typeof window.WB.removeBook === 'function' && window.WB.removeBook(raw.bookId));
        }
      } catch (eChatBook) {
        toast('撤销失败：' + ((eChatBook && eChatBook.message) || '未知错误'));
        return;
      }
      if (!chatOk) {
        toast(raw.mode === 'append' ? '要撤销的词条已经不在书里了' : '这本书已经不在书箱里了');
        renderUndo();
        return;
      }
      try { localStorage.removeItem(UNDO_KEY); } catch (eChatUndo) {}
      addAssistant(raw.mode === 'append'
        ? '已撤销，刚才由管家追加进《' + String(raw.title || '世界书') + '》的词条已经移除，原词条没动。'
        : '已撤销，刚才由管家新建的《' + String(raw.title || '世界书') + '》已经从书箱移除。');
      render();
      toast('已撤销世界书改动');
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
      var pendingChatBook = pendingBookChatMsg();
      var pendingPersona = pendingPersonaMsg();
      var pendingMemory = pendingMemoryMsg();
      var pendingDirection = pendingDirectionMsg();
      var pendingAsk = pendingAskMsg();
      var readRef = latestReadRef();
      var personaInstruction = personaInstructionFromText(text);
      var memInstruction = memoryInstructionFromText(text);
      var talkMode = talkModeInstruction(text);
      if (pendingChatBook && isBookChatConfirm(text)) {
        typingOff(typingId);
        applyPlan(pendingChatBook.plan.id);
      } else if (pendingChatBook && isBookChatCancel(text)) {
        typingOff(typingId);
        cancelPlan(pendingChatBook.plan.id);
      } else if (pendingChatBook && isBookChatFeedback(text)) {
        typingOff(typingId);
        render();
        await refineBookChatPlan(pendingChatBook, text);
      } else if (pendingPersona && isPersonaConfirm(text)) {
        typingOff(typingId);
        applyPlan(pendingPersona.plan.id);
      } else if (pendingPersona && isPersonaCancel(text)) {
        typingOff(typingId);
        cancelPlan(pendingPersona.plan.id);
      } else if (pendingMemory && isMemoryConfirm(text)) {
        typingOff(typingId);
        applyPlan(pendingMemory.plan.id);
      } else if (pendingMemory && isMemoryCancel(text)) {
        typingOff(typingId);
        cancelPlan(pendingMemory.plan.id);
      } else if (pendingDirection) {
        typingOff(typingId);
        render();
        await handleDirectionReply(pendingDirection, text);
      } else if (pendingAsk && isAskCancel(text)) {
        pendingAsk.ask.done = true;
        pendingAsk.ask.cancelled = true;
        typingOff(typingId);
        addAssistant('好，这次先不读。想聊的时候直接说角色名字和时间段，我只读你点的那个人。');
        render();
      } else if (pendingAsk && isAskNameReply(text)) {
        pendingAsk.ask.done = true;
        var combinedAsk = String(pendingAsk.ask.request || '') + '。' + text;
        typingOff(typingId);
        render();
        if (pendingAsk.ask.kind === 'chat_write' || /世界书|书箱|约束|写条/.test(text)) await makeChatBookPlan(combinedAsk);
        else await makeChatReadReply(combinedAsk);
      } else if (talkMode) {
        typingOff(typingId);
        render();
        setTalkMode(talkMode);
        await makeTalkReply(talkMode, text);
      } else if (personaInstruction) {
        typingOff(typingId);
        render();
        makePersonaPlan(personaInstruction);
      } else if (memInstruction) {
        typingOff(typingId);
        render();
        makeMemoryPlan(memInstruction);
      } else if (readRef && (wantsWriteFromRead(text, readRef) || (wantsChatBook(text) && !characterByName(text)))) {
        typingOff(typingId);
        render();
        setTalkMode('normal');
        await makeChatBookPlan(readRefRequest(readRef, text));
      } else if (wantsChatBook(text)) {
        typingOff(typingId);
        render();
        setTalkMode('normal');
        if (!apiConfig()) await makeChatBookPlan(text);
        else startDirection(text, 'chat_book');
      } else if (wantsChatRead(text)) {
        typingOff(typingId);
        render();
        setTalkMode('normal');
        await makeChatReadReply(text);
      } else if (wantsCreateSkin(text)) {
        typingOff(typingId);
        render();
        setTalkMode('normal');
        if (!apiConfig()) await makeSkinPlan(text);
        else startDirection(text, 'skin');
      } else if (wantsCreateBook(text)) {
        typingOff(typingId);
        render();
        setTalkMode('normal');
        if (!apiConfig()) await makeBookPlan(text);
        else startDirection(text, 'book');
      } else if (wantsPlan(text)) {
        typingOff(typingId);
        render();
        setTalkMode('normal');
        startDirection(text, 'category');
      } else if (latestTalkMode() && !shouldBypassTalkMode(text)) {
        typingOff(typingId);
        render();
        await makeTalkReply(latestTalkMode(), text);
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
    setTalkMode('normal');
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
      persona: String(($('butler-persona') || {}).value || '').trim() || DEFAULT_PERSONA,
      name: String(($('butler-name') || {}).value || '').trim().slice(0, 8) || DEFAULT_NAME,
      avatar: currentAvatar()
    };
  }

  function currentAvatar() {
    if (pendingAvatar !== null) return pendingAvatar || '';
    return settings().avatar || '';
  }

  function paintAvatarBox(box, avatar) {
    if (!box) return;
    if (avatar) {
      box.style.backgroundImage = 'url("' + avatar + '")';
      box.classList.add('has-img');
    } else {
      box.style.backgroundImage = '';
      box.classList.remove('has-img');
    }
  }

  function paintIdPreview(name, avatar) {
    var box = $('butler-id-ava');
    var txt = $('butler-id-ava-txt');
    paintAvatarBox(box, avatar);
    if (txt) txt.textContent = avatar ? '' : (String(name || DEFAULT_NAME).trim().charAt(0) || '管');
  }

  function applyIdentity(s) {
    s = s || settings();
    var name = String(s.name || DEFAULT_NAME).trim().slice(0, 8) || DEFAULT_NAME;
    var avatar = String(s.avatar || '');
    var brand = document.querySelector('#page-butler .butler-brand');
    if (brand) brand.textContent = name;
    var ava = $('butler-home-ava');
    if (ava) {
      paintAvatarBox(ava, avatar);
      var span = ava.querySelector('span');
      if (span) span.textContent = avatar ? '' : (name.charAt(0) || '管');
    }
  }

  function previewName(value) {
    paintIdPreview(value, currentAvatar());
  }

  function pickAvatar() {
    var input = $('butler-avatar-file');
    if (!input) return;
    input.value = '';
    input.click();
  }

  function shrinkImage(file, max, cb) {
    try {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          try {
            var w = img.naturalWidth || img.width;
            var h = img.naturalHeight || img.height;
            var scale = Math.min(1, max / Math.max(w || 1, h || 1));
            var cw = Math.max(1, Math.round((w || max) * scale));
            var ch = Math.max(1, Math.round((h || max) * scale));
            var canvas = document.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            canvas.getContext('2d').drawImage(img, 0, 0, cw, ch);
            cb(canvas.toDataURL('image/jpeg', 0.86));
          } catch (e) { cb(''); }
        };
        img.onerror = function () { cb(''); };
        img.src = String(reader.result || '');
      };
      reader.onerror = function () { cb(''); };
      reader.readAsDataURL(file);
    } catch (e) { cb(''); }
  }

  function onAvatarPick(input) {
    var file = input && input.files && input.files[0];
    if (!file) return;
    if (!/^image\//.test(String(file.type || ''))) { toast('选一张图片吧'); return; }
    shrinkImage(file, 256, function (dataUrl) {
      if (!dataUrl) { toast('这张读不出来，换一张试试'); return; }
      pendingAvatar = dataUrl;
      paintIdPreview(($('butler-name') || {}).value || DEFAULT_NAME, dataUrl);
      toast('头像选好了，点「保存设置」生效');
    });
  }

  function clearAvatar() {
    pendingAvatar = '';
    paintIdPreview(($('butler-name') || {}).value || DEFAULT_NAME, '');
    toast('已恢复默认方块，点保存生效');
  }

  function previewSeparate(on) {
    var fields = $('butler-api-fields');
    if (fields) fields.style.display = on ? 'block' : 'none';
    setSettingsHint(settingsHint(readSettingsForm()));
  }

  function refreshSettingsUI() {
    var s = settings();
    pendingAvatar = null;
    if ($('butler-separate')) $('butler-separate').checked = s.separate;
    if ($('butler-api-key')) $('butler-api-key').value = s.apiKey;
    if ($('butler-api-base')) $('butler-api-base').value = s.apiBase;
    if ($('butler-api-model')) $('butler-api-model').value = s.model;
    if ($('butler-persona')) $('butler-persona').value = s.persona;
    if ($('butler-name')) $('butler-name').value = s.name === DEFAULT_NAME ? '' : s.name;
    paintIdPreview(s.name, s.avatar);
    countPersona(s.persona);
    renderMemorySettings();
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

  function countPersona(value) {
    var el = $('butler-persona-count');
    if (!el) return;
    el.textContent = String(value || '').length + ' / 260';
  }

  function resetPersona() {
    if ($('butler-persona')) $('butler-persona').value = DEFAULT_PERSONA;
    countPersona(DEFAULT_PERSONA);
    toast('已填回默认人格，记得点保存');
  }

  function usePersona(key) {
    var text = PERSONA_PRESETS[key] || DEFAULT_PERSONA;
    if ($('butler-persona')) $('butler-persona').value = text;
    countPersona(text);
  }

  function renderMemorySettings() {
    var list = memoryList();
    var box = $('butler-memory-list');
    var count = $('butler-memory-count');
    if (count) count.textContent = list.length + ' / ' + MEMORY_LIMIT;
    if (!box) return;
    if (!list.length) {
      box.innerHTML = '<div class="butler-memory-empty">还没有小记忆。只记你明确说“记住”的事，别的不自动记。</div>';
      return;
    }
    box.innerHTML = list.map(function (m) {
      return '<div class="butler-memory-row"><span>' + esc(m.text) + '</span>' +
        '<button type="button" onclick="Butler.removeMemory(\'' + esc(m.id) + '\')">删</button></div>';
    }).join('');
  }

  function addMemoryFromInput() {
    var input = $('butler-memory-input');
    var text = cleanMemoryText(input && input.value);
    if (!text) { toast('先写一句要记的'); return; }
    var entry = memoryAdd(text);
    if (!entry) { toast('最多记 ' + MEMORY_LIMIT + ' 条，先删一条再记'); return; }
    if (entry.duplicate) { toast('这条已经记过了'); return; }
    if (input) input.value = '';
    renderMemorySettings();
    toast('记下了');
  }

  function removeMemory(id) {
    if (!memoryRemove(id)) { toast('这条已经不在记忆里了'); renderMemorySettings(); return; }
    renderMemorySettings();
    toast('已删掉这条');
  }

  function clearMemory() {
    if (!memoryList().length) { toast('现在没有小记忆'); return; }
    if (!window.confirm('清空管家的小记忆？只删这里，不动人格、世界书和角色记忆。')) return;
    memoryClear();
    renderMemorySettings();
    toast('小记忆已清空');
  }

  function saveSettings(silent) {
    var s = readSettingsForm();
    if (s.separate && (!s.apiKey || !s.apiBase || !s.model)) {
      setSettingsHint('独立模型要填全：Key、接口地址、模型名。');
      toast('独立模型还没填全');
      return false;
    }
    saveSettingsStore(s);
    pendingAvatar = null;
    applyIdentity(s);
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
    render: render,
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
    pickAvatar: pickAvatar,
    onAvatarPick: onAvatarPick,
    clearAvatar: clearAvatar,
    previewName: previewName,
    applyIdentity: applyIdentity,
    copyMainConfig: copyMainConfig,
    usePersona: usePersona,
    countPersona: countPersona,
    resetPersona: resetPersona,
    addMemoryFromInput: addMemoryFromInput,
    removeMemory: removeMemory,
    clearMemory: clearMemory,
    memoryList: memoryList,
    memoryBlockFor: memoryBlockFor,
    talkMode: latestTalkMode,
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
