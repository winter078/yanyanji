/* 亲密空间：一个角色一个空间。所有内容都在本页内展示，不跨 App 跳转。 */
(function () {
  'use strict';

  var KEY = 'momo_intimate_spaces_v1';
  var currentSpaceId = null;
  var photoList = [];
  var editorDraft = null;
  var preserveDetailScroll = 0;
  var letterEditingId = null;
  var letterReplyToId = null;
  var currentLetterId = null;
  var lastDetailMemories = [];
  var lastDetailPhotos = [];
  var lastDetailChar = null;
  var lastMemoryHtml = '';
  var openModuleKey = null;
  var preserveModuleScroll = 0;

  var DAILY_QUESTIONS = [
    '你还记得第一次见到我时，心里冒出的第一个念头吗？',
    '如果把我们第一次聊天保存成一页书，你觉得那一页会写什么？',
    '我身上有没有一个连我自己都没注意到的小习惯？',
    '你第一次觉得“这个人有点不一样”，是在哪个瞬间？',
    '如果现在能回到我们认识的第一天，你最想先跟我说哪句话？',
    '我们之间有没有一个只有你记得、我却忘了的小细节？',
    '你最喜欢我叫你什么？为什么？',
    '我做什么小动作的时候，你会忍不住想笑？',
    '如果把我的一天拍成一张照片，你会选哪个时刻按快门？',
    '你手机里如果只能留一张关于我的照片，会留哪一张？',
    '我难过的时候，你一般是怎么看出来的？',
    '你觉得我最需要被照顾的时候，是什么时候？',
    '你会在什么时刻突然想我？',
    '如果今天可以和我一起做一件很普通的事，你想做什么？',
    '你觉得我们待在一起时，最好的沉默是什么样的？',
    '如果我在你旁边睡着了，你会做什么？',
    '你最喜欢我说话时的哪个语气？',
    '有什么事你一直想问我，却还没开口？',
    '你觉得我最像哪一种天气？为什么？',
    '如果用一个味道形容我，你会选什么？',
    '你希望我在你面前可以不用逞强吗？',
    '你觉得我们之间最难得的默契是什么？',
    '我哪一句话，你到现在还会想起来？',
    '如果我不开心但不说，你会怎么靠近我？',
    '你会在什么时候觉得，有我在真好？',
    '你有没有偷偷为我准备过什么，但最后没说？',
    '如果我们吵架了，你最怕我做什么？',
    '你希望我们吵架后怎么和好？',
    '你觉得我最容易因为你哪句话受伤？',
    '你希望我多依赖你一点，还是多给你一点空间？',
    '你会不会有时怕自己不够好？',
    '你希望我怎样告诉你“我需要你”？',
    '你觉得在一段关系里，什么比“一直开心”更重要？',
    '如果有一天我变得很沉默，你会先做什么？',
    '你最想被我记住的一个样子是什么？',
    '你觉得我什么时候最勇敢？',
    '你希望我遇到事时第一个想到你吗？',
    '你会不会吃醋？通常因为什么？',
    '你希望我怎么哄你？',
    '你觉得“被爱”具体是什么感觉？',
    '如果我们可以一起养一只小动物，你想养什么？',
    '你想和我一起住进什么样的房子？',
    '如果明天有一整天空白，你想怎么和我过？',
    '你想和我一起去哪个城市慢慢走？',
    '如果一起旅行只能带三样东西，你会带什么？',
    '你想和我一起看一次什么样的日出或日落？',
    '如果我们在海边待到很晚，你会跟我说什么？',
    '你想和我一起完成一件什么小事？',
    '如果每年只能一起过一个节日，你会选哪个？',
    '你想象过我们变老以后是什么样吗？',
    '如果我会一种魔法，你最希望我用来做什么？',
    '如果我们能回到过去改变一件事，你会改什么？',
    '如果有一天你只能对我说最后一句话，你会说什么？',
    '如果我们可以交换一天身份，你最想体验我的什么？',
    '如果你能听见我心里的背景音乐，你觉得会是什么？',
    '如果我们的故事被拍成电影，片名会叫什么？',
    '你希望别人怎么介绍我们？',
    '如果有一件东西能代表我们，你会选什么？',
    '你想在我们的空间里放一件什么“不存在”的家具？',
    '如果今晚下一场只属于我们的雨，你会做什么？',
    '你觉得我最迷人的地方是什么？',
    '你最想收到我送的什么礼物？',
    '如果我给你写一首很短的歌，你希望它是什么调子？',
    '你最想和我一起学会什么？',
    '如果我们可以共享一个梦，你想梦到什么？',
    '你想在哪个季节和我重逢一次？',
    '如果我突然消失一天，你会怎么找我？',
    '你最想听我对你说哪三个字？',
    '你希望我早上醒来第一件事做什么？',
    '你希望我睡前最后想到的是什么？',
    '你觉得我们之间有没有“不用说出口”的约定？',
    '你最珍惜我为你做过的哪件小事？',
    '你希望我保留现在的哪个部分？',
    '你希望我改掉哪个让你担心的小习惯？',
    '如果我做得不好，你希望我怎么道歉？',
    '你希望我怎么表达“我在乎你”？',
    '你觉得我什么时候最需要你闭嘴陪着？',
    '你最想和我一起浪费一个下午做什么？',
    '你觉得我们最像哪一种关系，又最不像哪一种关系？',
    '如果给我们的关系写一句注脚，你会写什么？',
    '你会因为我而改变自己的哪些习惯？',
    '你最怕我误会你什么？',
    '你希望我在别人面前怎么介绍你？',
    '如果我不喜欢你某个决定，你会希望我直说吗？',
    '你觉得我们之间应该保留哪些秘密？',
    '你最想和我约定一件什么事？',
    '你希望我们多久认真聊一次天？',
    '你觉得“陪伴”和“占有”的界线在哪里？',
    '如果我需要一个人待着，你会怎么理解？',
    '你希望我在你低落时做什么，不做什么？',
    '你最想对我说的一句真心话是什么？',
    '你有没有一句话，想让我记很久？',
    '如果今天是我们认识的最后一天，你会怎么过？',
    '你希望我以后回忆起你时，先想起什么？',
    '你觉得我们之间最容易被忽略的幸福是什么？',
    '如果给未来的我们留一句话，你会写什么？',
    '你希望我在这段关系里，成为什么样的人？',
    '你最想和我一起守住的是什么？',
    '如果现在我只能问你一个问题，你希望我问什么？',
    '你想对我说，但我一直没听到的那句话是什么？'
  ];

  var TYPES = {
    couple: { key: 'couple', name: '情侣空间', label: '恋人', emoji: '♡', days: '在一起', theme: 'rose' },
    bestie: { key: 'bestie', name: '死党空间', label: '死党', emoji: '✌', days: '认识', theme: 'amber' },
    close: { key: 'close', name: '闺蜜空间', label: '闺蜜', emoji: '☕', days: '认识', theme: 'sage' },
    family: { key: 'family', name: '家人空间', label: '家人', emoji: '⌂', days: '陪伴', theme: 'slate' },
    custom: { key: 'custom', name: '自定义空间', label: '重要的人', emoji: '✦', days: '一起', theme: 'ink' }
  };
  var TYPE_ORDER = ['couple', 'bestie', 'close', 'family', 'custom'];

  var THEMES = {
    rose: { accent: '#b96b6b', soft: 'rgba(185,107,107,.12)' },
    amber: { accent: '#a97735', soft: 'rgba(169,119,53,.13)' },
    sage: { accent: '#5f8f7d', soft: 'rgba(95,143,125,.13)' },
    slate: { accent: '#657b93', soft: 'rgba(101,123,147,.13)' },
    ink: { accent: '#6e6a66', soft: 'rgba(110,106,102,.12)' }
  };
  var THEME_ORDER = ['rose', 'amber', 'sage', 'slate', 'ink'];

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function parseDateOnly(value) {
    if (!value) return null;
    var d = new Date(String(value) + 'T00:00:00');
    return isNaN(d.getTime()) ? null : d;
  }

  function parseAnyDate(value) {
    if (!value) return null;
    var d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(value) {
    var d = parseDateOnly(value) || parseAnyDate(value);
    if (!d) return '';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }

  function fmtShortDate(value) {
    var d = parseAnyDate(value);
    if (!d) return '';
    return String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }

  function dayNumber(value) {
    var d = parseDateOnly(value);
    if (!d) return 0;
    d.setHours(0, 0, 0, 0);
    var now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.floor((now.getTime() - d.getTime()) / 86400000);
  }

  function togetherInfo(space) {
    var diff = dayNumber(space.startDate);
    if (!space.startDate) diff = 0;
    if (diff < 0) return { count: Math.abs(diff), future: true, label: '天后开始' };
    return { count: diff + 1, future: false, label: '天' };
  }

  function nextAnniversary(space) {
    var start = parseDateOnly(space.startDate);
    if (!start) return null;
    var now = new Date();
    now.setHours(0, 0, 0, 0);
    if (start.getTime() > now.getTime()) return null;
    var years = now.getFullYear() - start.getFullYear();
    var next = new Date(start.getTime());
    next.setFullYear(start.getFullYear() + years);
    if (next.getTime() < now.getTime()) {
      next.setFullYear(next.getFullYear() + 1);
      years += 1;
    }
    if (years < 1) years = 1;
    var days = Math.ceil((next.getTime() - now.getTime()) / 86400000);
    return { years: years, date: next, days: days };
  }

  function readStore() {
    try {
      var raw = localStorage.getItem(KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || typeof data !== 'object') data = {};
      if (!Array.isArray(data.spaces)) data.spaces = [];
      return data;
    } catch (err) {
      return { spaces: [] };
    }
  }

  function writeStore(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (err) {
      try { alert('空间没能保存，可能是手机存储空间不够了'); } catch (e) {}
      return false;
    }
  }

  function getSpace(id) {
    var data = readStore();
    return data.spaces.filter(function (s) { return s.id === id; })[0] || null;
  }

  function getSpaceByChar(charId) {
    var data = readStore();
    return data.spaces.filter(function (s) { return s.charId === charId; })[0] || null;
  }

  function getChars() {
    try {
      if (typeof window.getCharacters === 'function') {
        var list = window.getCharacters();
        if (Array.isArray(list)) return list;
      }
    } catch (e) {}
    return [];
  }

  function getChar(charId) {
    var list = getChars();
    return list.filter(function (c) { return c && c.id === charId; })[0] || null;
  }

  function userInfo() {
    var app = window.appData || {};
    var hero = app.hero || {};
    return {
      name: app.userNickname || hero.userName || '我',
      avatar: app.heroAvatar || app.userAvatar || app.momentsAvatar || ''
    };
  }

  function initialOf(name) {
    var s = String(name || '?').trim();
    return s ? s.slice(0, 1) : '?';
  }

  function avatarImg(src, cls, name) {
    var safeSrc = esc(src || '');
    if (!safeSrc) return '';
    return '<img class="' + cls + '" src="' + safeSrc + '" alt="' + esc(name || '') + '" onerror="this.style.display=\'none\'">';
  }

  function avatarFallback(cls, name, extraStyle) {
    return '<span class="' + cls + ' is-avatar-fallback" style="' + (extraStyle || '') + '">' + esc(initialOf(name)) + '</span>';
  }

  function typeOf(space) {
    return TYPES[space && space.type] || TYPES.custom;
  }

  function themeOf(space) {
    return THEMES[space && space.theme] || THEMES[typeOf(space).theme] || THEMES.rose;
  }

  function themeStyle(space) {
    var t = themeOf(space);
    return '--is-accent:' + t.accent + ';--is-soft:' + t.soft + ';';
  }

  function typeName(space) {
    var t = typeOf(space);
    if (space.type === 'custom' && space.label) return space.label + '空间';
    return t.name;
  }

  function labelOf(space) {
    if (space && space.label) return space.label;
    return typeOf(space).label;
  }

  function daysPhrase(space) {
    return typeOf(space).days;
  }

  function spaceDisplayName(space, char) {
    if (space.name && String(space.name).trim()) return space.name;
    return '和' + ((char && char.name) || '你') + '的空间';
  }

  function normalizeNote(n) {
    if (!n || typeof n !== 'object') return null;
    return {
      id: n.id || uid('note'),
      text: String(n.text || '').slice(0, 500),
      createdAt: n.createdAt || new Date().toISOString()
    };
  }

  function normalizeLetter(l) {
    if (!l || typeof l !== 'object') return null;
    var from = l.from === 'char' ? 'char' : 'user';
    var replyState = '';
    if (from === 'user' && ['pending', 'done', 'failed'].indexOf(String(l.replyState || '')) >= 0) {
      replyState = String(l.replyState);
    }
    return {
      id: l.id || uid('letter'),
      title: String(l.title || '未命名信').slice(0, 40),
      body: String(l.body || '').slice(0, 4000),
      createdAt: l.createdAt || new Date().toISOString(),
      updatedAt: l.updatedAt || l.createdAt || new Date().toISOString(),
      from: from,
      replyTo: String(l.replyTo || ''),
      replyState: replyState,
      unread: l.unread === true,
      readAt: l.readAt || ''
    };
  }

  function dailyIdFor(index) {
    return 'q' + String((index % DAILY_QUESTIONS.length) + 1).padStart(3, '0');
  }

  function dailyQuestionAt(index) {
    return DAILY_QUESTIONS[((index % DAILY_QUESTIONS.length) + DAILY_QUESTIONS.length) % DAILY_QUESTIONS.length];
  }

  function normalizeDaily(d) {
    if (!d || typeof d !== 'object') return null;
    var index = Number(d.index);
    if (!isFinite(index) || index < 0) index = 0;
    index = ((index % DAILY_QUESTIONS.length) + DAILY_QUESTIONS.length) % DAILY_QUESTIONS.length;
    var status = String(d.status || '');
    if (status !== 'asking' && status !== 'replying' && status !== 'answered' && status !== 'failed') {
      status = d.answer ? 'answered' : 'asking';
    }
    return {
      qid: d.qid || dailyIdFor(index),
      index: index,
      date: d.date || todayISO(),
      answer: String(d.answer || '').slice(0, 1000),
      answeredAt: d.answeredAt || '',
      charAnswer: String(d.charAnswer || '').slice(0, 1000),
      charAnswerAt: d.charAnswerAt || '',
      status: status
    };
  }

  function normalizeDailyHistory(list) {
    if (!Array.isArray(list)) return [];
    return list.map(function (item) {
      if (!item || typeof item !== 'object') return null;
      var index = Number(item.index);
      if (!isFinite(index) || index < 0) index = 0;
      return {
        id: item.id || uid('daily'),
        qid: item.qid || dailyIdFor(index),
        index: index % DAILY_QUESTIONS.length,
        question: String(item.question || dailyQuestionAt(index)).slice(0, 200),
        answer: String(item.answer || '').slice(0, 1000),
        charAnswer: String(item.charAnswer || '').slice(0, 1000),
        answeredAt: item.answeredAt || ''
      };
    }).filter(Boolean).slice(-20);
  }

  function newDailyFor(index) {
    var safe = ((index % DAILY_QUESTIONS.length) + DAILY_QUESTIONS.length) % DAILY_QUESTIONS.length;
    return {
      qid: dailyIdFor(safe),
      index: safe,
      date: todayISO(),
      answer: '',
      answeredAt: '',
      charAnswer: '',
      charAnswerAt: '',
      status: 'asking'
    };
  }

  function archiveDaily(space) {
    var daily = normalizeDaily(space && space.daily);
    if (!daily || !daily.answer) return;
    var history = normalizeDailyHistory(space.dailyHistory);
    var exists = history.filter(function (h) { return h.qid === daily.qid && h.answeredAt === daily.answeredAt; })[0];
    if (exists) return;
    history.push({
      id: uid('daily'),
      qid: daily.qid,
      index: daily.index,
      question: dailyQuestionAt(daily.index),
      answer: daily.answer,
      charAnswer: daily.charAnswer,
      answeredAt: daily.answeredAt
    });
    space.dailyHistory = history.slice(-20);
  }

  function syncDaily(space) {
    var daily = normalizeDaily(space.daily);
    if (!daily) {
      space.daily = newDailyFor(0);
      return true;
    }
    if (daily.answeredAt && daily.date !== todayISO()) {
      archiveDaily(space);
      space.daily = newDailyFor(daily.index + 1);
      return true;
    }
    space.daily = daily;
    return false;
  }

  function normalizeSpace(space) {
    if (!space || typeof space !== 'object') return null;
    var t = TYPES[space.type] ? space.type : 'custom';
    var theme = THEMES[space.theme] ? space.theme : (TYPES[t].theme || 'rose');
    return {
      id: space.id || uid('space'),
      charId: String(space.charId || ''),
      type: t,
      label: String(space.label || TYPES[t].label || '').slice(0, 20),
      name: String(space.name || '').slice(0, 30),
      startDate: space.startDate || todayISO(),
      theme: theme,
      createdAt: space.createdAt || new Date().toISOString(),
      updatedAt: space.updatedAt || space.createdAt || new Date().toISOString(),
      notes: (Array.isArray(space.notes) ? space.notes : []).map(normalizeNote).filter(Boolean).slice(0, 120),
      letters: (Array.isArray(space.letters) ? space.letters : []).map(normalizeLetter).filter(Boolean).slice(0, 120),
      daily: normalizeDaily(space.daily),
      dailyHistory: normalizeDailyHistory(space.dailyHistory)
    };
  }

  function saveSpace(space) {
    var data = readStore();
    var normalized = normalizeSpace(space);
    var idx = data.spaces.findIndex(function (s) { return s.id === normalized.id; });
    normalized.updatedAt = new Date().toISOString();
    if (idx >= 0) data.spaces[idx] = normalized;
    else data.spaces.unshift(normalized);
    if (!writeStore(data)) return null;
    return normalized;
  }

  function removeSpace(id) {
    var data = readStore();
    data.spaces = data.spaces.filter(function (s) { return s.id !== id; });
    return writeStore(data);
  }

  function renderAvatarPair(space, char) {
    var me = userInfo();
    var charAvatar = char && char.avatar ? avatarImg(char.avatar, 'is-avatar', char.name) : avatarFallback('is-avatar', char && char.name || '?');
    var meAvatar = me.avatar ? avatarImg(me.avatar, 'is-avatar is-me', me.name) : avatarFallback('is-avatar is-me', me.name, 'margin-left:-12px;');
    return '<div class="is-avatar-pair">' + charAvatar + meAvatar + '</div>';
  }

  function pad2(value) {
    var n = Math.max(0, Number(value) || 0);
    return n < 10 ? '0' + n : String(n);
  }

  function relationshipProgress(space, ann) {
    if (!ann) return 0;
    var next = ann.date;
    var prev = new Date(next.getTime());
    prev.setFullYear(next.getFullYear() - 1);
    var total = next.getTime() - prev.getTime();
    if (total <= 0) return 0;
    var now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.max(0, Math.min(1, (now.getTime() - prev.getTime()) / total));
  }

  function isxIcon(name) {
    var body = {
      back: '<path d="M15 5 8 12l7 7"/>',
      gear: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.7"/><circle cx="15.4" cy="12" r="1.7"/><circle cx="7.4" cy="17" r="1.7"/>',
      heart: '<path d="M12 20.4S4.1 15.5 4.1 9.5a4 4 0 0 1 7.9-1.3 4 4 0 0 1 7.9 1.3c0 6-7.9 10.9-7.9 10.9Z"/>',
      clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.8v4.7l3.3 1.9"/>',
      daily: '<circle cx="12" cy="12" r="8.2"/><path d="M9.6 9.2a2.5 2.5 0 0 1 4.8 1c0 1.8-2.4 1.9-2.4 3.7"/><path d="M12 17.5h.01"/>',
      photo: '<path d="M4.2 7.8h3.2l1.3-2h5.6l1.3 2h3.2v10.4H4.2z"/><circle cx="12" cy="12.6" r="2.8"/>',
      letter: '<rect x="3.6" y="5.8" width="16.8" height="12.4" rx="2.4"/><path d="m4.7 7.3 7.3 5.1 7.3-5.1"/>',
      tree: '<path d="M6.2 18.2c-1.9-1.4-3-3.4-3-5.8 0-4.2 3.6-7.6 8.8-7.6s8.8 3.4 8.8 7.6-3.6 7.6-8.8 7.6c-1.1 0-2.2-.2-3.2-.5l-3.1 1 .5-2.3Z"/><path d="M8.4 9.7c1-.8 2.2-1.2 3.6-1.2s2.6.4 3.6 1.2"/>',
      profile: '<circle cx="8.2" cy="9.1" r="2.8"/><circle cx="15.8" cy="9.1" r="2.8"/><path d="M3.8 19c.5-3.1 2.4-4.6 4.4-4.6s3.9 1.5 4.4 4.6M11.6 19c.4-2.7 2.1-4 4.2-4s3.8 1.3 4.2 4"/>',
      arrow: '<path d="m9 5 7 7-7 7"/>'
    };
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (body[name] || body.heart) + '</svg>';
  }

  function renderCouplePill(space, char) {
    var me = userInfo();
    var charName = (char && char.name) || '角色';
    var charAvatar = char && char.avatar ? avatarImg(char.avatar, 'isx-mini-avatar', charName) : avatarFallback('isx-mini-avatar', charName);
    var meAvatar = me.avatar ? avatarImg(me.avatar, 'isx-mini-avatar', me.name) : avatarFallback('isx-mini-avatar', me.name);
    return '<button type="button" class="isx-couple-pill" onclick="IntimateSpaceApp.openPartners()" title="' + esc(me.name + ' × ' + charName) + '">' +
      charAvatar +
      '<span class="isx-heart">♥</span>' +
      meAvatar +
    '</button>';
  }

  function renderList() {
    currentSpaceId = null;
    openModuleKey = null;
    var page = document.getElementById('page-intimate-space');
    if (page) page.classList.remove('is-detail-open');
    var sheet = document.getElementById('is-module-sheet');
    if (sheet) sheet.hidden = true;
    closePartnersNow();
    var list = document.getElementById('is-list-view');
    var detail = document.getElementById('is-detail-view');
    var addBtn = document.getElementById('is-add-btn');
    if (!list || !detail) return;
    list.hidden = false;
    detail.hidden = true;
    if (addBtn) addBtn.classList.remove('is-hidden');

    var data = readStore();
    var chars = getChars();
    var box = document.getElementById('is-space-list');
    if (!box) return;

    var existingCharIds = {};
    data.spaces.forEach(function (s) { existingCharIds[s.charId] = true; });
    var available = chars.filter(function (c) { return c && c.id && !existingCharIds[c.id]; });

    if (!data.spaces.length) {
      if (!chars.length) {
        box.innerHTML = '<div class="is-empty">' +
          '<div class="is-empty-icon">♡</div>' +
          '<h2>还没有角色</h2>' +
          '<p>先在聊天里有一个角色，再回来给他一个只属于你们的空间。</p>' +
          '</div>';
        if (addBtn) addBtn.classList.add('is-hidden');
      } else {
        box.innerHTML = '<div class="is-empty">' +
          '<div class="is-empty-icon">♡</div>' +
          '<h2>选一个角色开始</h2>' +
          '<p>一个角色一个空间。照片、回忆、留言都留在这一页，不跳到别处。</p>' +
          '<button class="is-primary-btn" onclick="IntimateSpaceApp.openCreate()">建第一个空间</button>' +
          '</div>';
      }
      return;
    }

    var html = data.spaces.map(function (space) {
      var char = getChar(space.charId);
      var contact = char ? char.name : '角色已不存在';
      var t = togetherInfo(space);
      var meta = t.future
        ? '还有 <b>' + t.count + '</b> 天开始'
        : '<b>' + t.count + '</b> 天 · ' + daysPhrase(space);
      var noteCount = (space.notes || []).length;
      var last = noteCount ? '留言 ' + noteCount + ' 条' : '始于 ' + fmtDate(space.startDate);
      var charAva = '<span class="is-cover-fallback">' + esc(initialOf(contact)) + '</span>';
      if (char && char.avatar) {
        charAva = '<img class="is-space-cover-img" src="' + esc(char.avatar) + '" alt="' + esc(char.name) + '" onerror="this.style.display=\'none\'">';
      }
      return '<div class="is-space-card" style="' + themeStyle(space) + '" onclick="IntimateSpaceApp.openSpace(\'' + esc(space.id) + '\')">' +
        '<div class="is-space-cover">' + charAva + '</div>' +
        '<div class="is-space-info">' +
          '<span class="is-space-type">' + esc(typeOf(space).emoji) + ' ' + esc(typeName(space)) + '</span>' +
          '<div class="is-space-name">' + esc(spaceDisplayName(space, char)) + '</div>' +
          '<div class="is-space-meta">' + meta + '<span>·</span><span>' + esc(last) + '</span></div>' +
        '</div>' +
      '</div>';
    }).join('');

    if (available.length) {
      html += '<button type="button" class="is-add-card" onclick="IntimateSpaceApp.openCreate()"><span style="font-size:16px;">＋</span>再建一个空间</button>';
    }
    box.innerHTML = html;
    if (addBtn) addBtn.classList.toggle('is-hidden', !available.length);
  }

  function collectPhotoMemories(photos, max) {
    return (photos || []).slice(0, max).map(function (p, idx) {
      var when = p.createdAt || p.created_at || p.time || 0;
      return {
        kind: 'photo',
        date: when,
        photoIndex: photoList.indexOf(p),
        text: String(p.caption || p.note || '一张照片').slice(0, 60)
      };
    });
  }

  function collectChatMemories(charId, charName, max) {
    var items = [];
    var seen = {};
    var history = [];
    try {
      if (typeof window.getChatHistoryForChar === 'function') history = window.getChatHistoryForChar(charId) || [];
    } catch (e) {}
    for (var i = history.length - 1; i >= 0 && items.length < max; i--) {
      var m = history[i];
      if (!m || !m.content) continue;
      var text = String(m.content).trim();
      if (!text || text.length < 4) continue;
      if (/^\[(IMAGE|FILE|VOICE|VIDEO|STICKER|EMOJI|图片已清理)/.test(text)) continue;
      if (/^\[图片已清理\]/.test(text)) continue;
      if (text.indexOf('data:image') === 0) continue;
      if (text.length > 140) text = text.slice(0, 140) + '…';
      if (seen[text]) continue;
      seen[text] = true;
      var who = m.role === 'assistant' || m.role === 'char' ? charName : userInfo().name;
      items.push({
        kind: 'chat',
        date: m.timestamp || m.createdAt || m.time || 0,
        text: text,
        who: who || ''
      });
    }
    return items;
  }

  function charPromptBlock(char) {
    var parts = [];
    if (char && char.prompt) parts.push(String(char.prompt).trim());
    if (char && char.directives) parts.push('【行为准则】\n' + String(char.directives).trim());
    if (!parts.length) parts.push('你是' + ((char && char.name) || '角色') + '。保持这个身份，不要出戏。');
    return parts.filter(Boolean).join('\n\n');
  }

  function recentContextText(space, char, max) {
    var chats = collectChatMemories(space.charId, (char && char.name) || '他', max || 6).reverse();
    var notes = (space.notes || []).slice(-3).reverse();
    var chatText = chats.map(function (m) {
      return (m.who || '') + '：' + m.text;
    }).join('\n') || '（还没有聊天）';
    var noteText = notes.map(function (n) {
      return '- ' + n.text;
    }).join('\n') || '（还没有留言）';
    return '【最近聊天】\n' + chatText + '\n\n【空间里的留言】\n' + noteText;
  }

  function modelConfig() {
    var app = window.appData || {};
    var base = String(app.apiBase || '').trim();
    var key = String(app.apiKey || '').trim();
    if (!base || !key) throw new Error('还没有配置模型');
    base = base.replace(/\/+$/, '');
    if (!/\/chat\/completions$/.test(base)) base += '/chat/completions';
    return {
      url: base,
      key: key,
      model: String(app.model || 'gpt-4o').trim() || 'gpt-4o'
    };
  }

  async function requestModel(messages, maxTokens) {
    var cfg = modelConfig();
    var controller = new AbortController();
    var timer = setTimeout(function () { try { controller.abort(); } catch (e) {} }, 45000);
    var res;
    try {
      res = await fetch(cfg.url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + cfg.key
        },
        body: JSON.stringify({
          model: cfg.model,
          messages: messages,
          temperature: 0.82,
          max_tokens: maxTokens || 800
        })
      });
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('等太久了');
      throw err;
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var data = await res.json();
    var text = data && data.choices && data.choices[0] && data.choices[0].message
      ? String(data.choices[0].message.content || '')
      : '';
    if (!text.trim()) throw new Error('没有收到回答');
    return text;
  }

  function cleanModelText(raw, max) {
    var text = String(raw || '').replace(/\r/g, '');
    text = text.replace(/<(?:think|thinking|thought)>[\s\S]*?<\/(?:think|thinking|thought)>/gi, '');
    text = text.replace(/<(?:think|thinking|thought)>[\s\S]*$/gi, '');
    text = text.replace(/<\/?(?:think|thinking|thought)>/gi, '');
    text = text.replace(/```[a-zA-Z]*\n?/g, '').replace(/```/g, '');
    text = text.replace(/\*\*/g, '');
    text = text.replace(/^\s*(?:【(?:回答|答案|回信|正文)】|(?:回答|答案|回信|正文)[:：])\s*/i, '');
    text = text.replace(/\n{3,}/g, '\n\n').trim();
    return text.slice(0, max || 1200).trim();
  }

  function fallbackLetterTitle(letter) {
    var title = String((letter && letter.title) || '').trim();
    if (/^回信/.test(title)) return '再回你一封';
    if (!title) return '回信';
    return '回信：' + title.slice(0, 18);
  }

  function parseLetterReply(raw, fallbackTitle) {
    var text = cleanModelText(raw, 2600);
    var lines = text.split('\n');
    var first = String(lines[0] || '').replace(/^标题[:：]\s*/, '').replace(/[“”"「」]/g, '').trim();
    var rest = lines.slice(1).join('\n').trim();
    if (rest && first && first.length <= 24 && !/[。！？!?]/.test(first)) {
      return { title: first.slice(0, 24), body: rest.slice(0, 2200) };
    }
    return { title: fallbackTitle, body: text.slice(0, 2200) };
  }

  function dailyPrompt(space, char, question, answer) {
    var me = userInfo();
    return [
      '你是' + ((char && char.name) || '角色') + '。',
      charPromptBlock(char),
      '【你们的关系】\n' + me.name + ' 是你的' + labelOf(space) + '。你们在这个只属于彼此的空间里，说话不需要客套。',
      recentContextText(space, char, 5),
      '【今天的问题】\n' + question,
      '【' + me.name + '的回答】\n' + answer,
      '请以' + ((char && char.name) || '角色') + '的身份，回答这个问题。写 2 到 4 句，像平时说话一样，可以有自己的小情绪和具体细节；不要分析、不要总结、不要提问题本身，也不要提 AI、提示词或规则。直接写你的回答。'
    ].filter(Boolean).join('\n\n');
  }

  function letterPrompt(space, char, letter) {
    var me = userInfo();
    var thread = (space.letters || []).slice().sort(function (a, b) {
      return parseAnyDate(a.createdAt) - parseAnyDate(b.createdAt);
    }).slice(-6).map(function (l) {
      return (l.from === 'char' ? ((char && char.name) || '角色') : me.name) + '《' + l.title + '》：' + String(l.body || '').slice(0, 220);
    }).join('\n\n');
    return [
      '你是' + ((char && char.name) || '角色') + '。',
      charPromptBlock(char),
      '【你们的关系】\n' + me.name + ' 是你的' + labelOf(space) + '。',
      recentContextText(space, char, 5),
      '【你们最近的信】\n' + (thread || '（这是第一封）'),
      '【你刚收到的信】\n标题：' + letter.title + '\n正文：' + String(letter.body || '').slice(0, 1400),
      '请给' + me.name + '写一封回信。第一行写一个 14 字以内的短标题，不要写“标题：”，也不要加书名号；空一行，再写正文。正文 2 到 4 段，300 字以内。用你平时说话的方式，接住她信里的具体内容，不要分析、不要提 AI 或规则，也不要把她的原话重复一遍。'
    ].filter(Boolean).join('\n\n');
  }

  function dailyPanel(space, char) {
    var daily = normalizeDaily(space.daily) || newDailyFor(0);
    var question = dailyQuestionAt(daily.index);
    var indexLabel = '第 ' + (daily.index + 1) + ' / ' + DAILY_QUESTIONS.length + ' 题';
    var answeredCount = normalizeDailyHistory(space.dailyHistory).length + (daily.answer ? 1 : 0);
    var me = userInfo();
    var avatar = char && char.avatar ? avatarImg(char.avatar, 'is-daily-avatar', char.name) : avatarFallback('is-daily-avatar', char && char.name || '?');
    var html = '<div class="is-daily" style="' + themeStyle(space) + '">' +
      '<div class="is-daily-top"><span class="is-daily-kicker">每日一问</span><span class="is-daily-index">' + esc(indexLabel) + ' · 已回答 ' + answeredCount + ' 题</span></div>' +
      '<div class="is-daily-question">' + esc(question) + '</div>';

    if (!daily.answer) {
      html += '<div class="is-daily-compose">' +
        '<textarea class="is-daily-input" id="is-daily-answer" maxlength="1000" rows="3" placeholder="认真回答，交卷后才会看到 ' + esc((char && char.name) || 'TA') + ' 的答案…"></textarea>' +
        '<button type="button" class="is-daily-submit" onclick="IntimateSpaceApp.answerDaily()">交卷</button>' +
      '</div>' +
      '<div class="is-daily-tip">可以慢慢写。没答完之前，这道题会一直留在这里。</div>';
    } else {
      html += '<div class="is-daily-mine"><span class="is-daily-label">你的回答</span><div class="is-daily-text">' + esc(daily.answer) + '</div></div>';
      if (daily.status === 'replying') {
        html += '<div class="is-daily-char is-daily-waiting">' + avatar +
          '<div class="is-daily-char-main"><div class="is-daily-char-head"><b>' + esc((char && char.name) || 'TA') + '</b><span>正在想怎么回答</span></div>' +
          '<div class="is-daily-loading"><i></i><i></i><i></i></div></div></div>';
      } else if (daily.status === 'failed') {
        html += '<div class="is-daily-char is-daily-char-failed">' + avatar +
          '<div class="is-daily-char-main"><div class="is-daily-char-head"><b>' + esc((char && char.name) || 'TA') + '</b><span>这次没等到回答</span></div>' +
          '<div class="is-daily-fail-text">可能没连上模型，答案还在你这边留着。</div>' +
          '<button type="button" class="is-daily-retry" onclick="IntimateSpaceApp.retryDailyAnswer()">再试一次</button></div></div>';
      } else if (daily.charAnswer) {
        html += '<div class="is-daily-char">' + avatar +
          '<div class="is-daily-char-main"><div class="is-daily-char-head"><b>' + esc((char && char.name) || 'TA') + '</b><span>的回答</span></div>' +
          '<div class="is-daily-char-text">' + esc(daily.charAnswer) + '</div></div></div>';
      } else {
        html += '<div class="is-daily-char is-daily-char-failed">' + avatar +
          '<div class="is-daily-char-main"><div class="is-daily-char-head"><b>' + esc((char && char.name) || 'TA') + '</b><span>还没有回答</span></div>' +
          '<button type="button" class="is-daily-retry" onclick="IntimateSpaceApp.retryDailyAnswer()">让 TA 回答</button></div></div>';
      }
      html += '<div class="is-daily-foot"><span>' + esc(me.name) + ' 已回答 · 明天会自动换下一题</span>' +
        '<button type="button" class="is-daily-next" onclick="IntimateSpaceApp.nextDailyQuestion()">下一题</button></div>';
    }
    return html + '</div>';
  }

  async function generateDailyAnswer(spaceId, qid, question, answer) {
    var space = getSpace(spaceId);
    if (!space) return;
    var char = getChar(space.charId);
    var prompt = dailyPrompt(space, char, question, answer);
    try {
      var raw = await requestModel([
        { role: 'system', content: charPromptBlock(char) },
        { role: 'user', content: prompt }
      ], 500);
      var text = cleanModelText(raw, 700);
      if (!text) throw new Error('没有收到回答');
      var latest = getSpace(spaceId);
      if (!latest || !latest.daily || latest.daily.qid !== qid || latest.daily.answer !== answer) return;
      latest.daily.charAnswer = text;
      latest.daily.charAnswerAt = new Date().toISOString();
      latest.daily.status = 'answered';
      saveSpace(latest);
      if (currentSpaceId === spaceId) {
        var detail = document.getElementById('is-detail-view');
        preserveDetailScroll = detail ? detail.scrollTop : 0;
        renderDetail();
      }
    } catch (err) {
      var latestFail = getSpace(spaceId);
      if (!latestFail || !latestFail.daily || latestFail.daily.qid !== qid || latestFail.daily.answer !== answer) return;
      latestFail.daily.status = 'failed';
      saveSpace(latestFail);
      if (currentSpaceId === spaceId) {
        var detailFail = document.getElementById('is-detail-view');
        preserveDetailScroll = detailFail ? detailFail.scrollTop : 0;
        renderDetail();
      }
      if (typeof showToast === 'function') showToast(((char && char.name) || '角色') + ' 这次没回答上来');
    }
  }

  function answerDaily() {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var input = document.getElementById('is-daily-answer');
    var answer = input ? input.value.trim() : '';
    if (answer.length < 1) {
      try { alert('先写下你的回答'); } catch (e) {}
      return;
    }
    syncDaily(space);
    var daily = normalizeDaily(space.daily);
    var question = dailyQuestionAt(daily.index);
    daily.answer = answer.slice(0, 1000);
    daily.answeredAt = new Date().toISOString();
    daily.status = 'replying';
    daily.charAnswer = '';
    daily.charAnswerAt = '';
    space.daily = daily;
    if (!saveSpace(space)) return;
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
    generateDailyAnswer(space.id, daily.qid, question, answer);
  }

  function retryDailyAnswer() {
    var space = getSpace(currentSpaceId);
    if (!space || !space.daily || !space.daily.answer) return;
    var daily = normalizeDaily(space.daily);
    daily.status = 'replying';
    daily.charAnswer = '';
    space.daily = daily;
    if (!saveSpace(space)) return;
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
    generateDailyAnswer(space.id, daily.qid, dailyQuestionAt(daily.index), daily.answer);
  }

  function nextDailyQuestion() {
    var space = getSpace(currentSpaceId);
    if (!space || !space.daily) return;
    var daily = normalizeDaily(space.daily);
    archiveDaily(space);
    space.daily = newDailyFor(daily.index + 1);
    if (!saveSpace(space)) return;
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
  }

  function memoryCard(item) {
    if (item.kind === 'photo') {
      var src = photoList[item.photoIndex];
      if (!src) return '';
      var thumb = src.thumb || src.src || src.url || '';
      return '<div class="is-memory is-memory-photo" onclick="IntimateSpaceApp.openPhoto(' + item.photoIndex + ')">' +
        '<img class="is-memory-img" loading="lazy" src="' + esc(thumb) + '" alt="' + esc(item.text) + '">' +
        '<div class="is-memory-body"><div class="is-memory-date">' + esc(fmtShortDate(item.date)) + '</div><div class="is-memory-text">' + esc(item.text) + '</div></div>' +
      '</div>';
    }
    return '<div class="is-memory is-memory-plain">' +
      '<div class="is-memory-body"><div class="is-memory-date">' + esc(fmtShortDate(item.date)) + ' · ' + esc(item.who || '') + '</div>' +
      '<div class="is-memory-text is-memory-quote">“' + esc(item.text) + '”</div></div>' +
    '</div>';
  }

  function photoGrid(photos) {
    if (!photos.length) {
      return '<div class="is-panel"><div class="is-memory-empty">相簿里还没有这个角色的照片。<br>照片墙只显示缩略图，不会把整本相簿搬过来。</div></div>';
    }
    var wall = photos.slice(0, 9);
    var html = '<div class="is-photo-grid">' + wall.map(function (p) {
      var idx = photoList.indexOf(p);
      var thumb = p.thumb || p.src || p.url || '';
      return '<img class="is-photo" loading="lazy" src="' + esc(thumb) + '" alt="' + esc(p.caption || '照片') + '" onclick="IntimateSpaceApp.openPhoto(' + idx + ')">';
    }).join('') + '</div>';
    if (photos.length > wall.length) {
      html += '<div class="is-photo-more">只展示最近 ' + wall.length + ' 张 · 还有 ' + (photos.length - wall.length) + ' 张留在相簿里</div>';
    }
    return '<div class="is-panel">' + html + '</div>';
  }

  function notesPanel(space, char) {
    var me = userInfo();
    var notes = (space.notes || []).slice().sort(function (a, b) {
      return parseAnyDate(b.createdAt) - parseAnyDate(a.createdAt);
    });
    var html = '<div class="is-panel">' +
      '<div class="is-note-compose">' +
        '<textarea class="is-note-input" id="is-note-input" maxlength="500" placeholder="写一句只留在这里的话…" rows="2"></textarea>' +
        '<button type="button" class="is-note-send" onclick="IntimateSpaceApp.addNote()">留下</button>' +
      '</div>';
    if (!notes.length) {
      html += '<div class="is-note-empty">还没有留言。写第一句，给这个地方开个头。</div>';
    } else {
      html += notes.map(function (n) {
        var meAvatar = me.avatar ? '<img class="is-note-avatar" src="' + esc(me.avatar) + '" alt="" onerror="this.style.display=\'none\'">' : '<span class="is-note-avatar is-avatar-fallback">' + esc(initialOf(me.name)) + '</span>';
        return '<div class="is-note">' + meAvatar +
          '<div class="is-note-main"><div class="is-note-meta">' + esc(me.name) + ' · ' + esc(fmtShortDate(n.createdAt)) + '</div>' +
          '<div class="is-note-text">' + esc(n.text) + '</div></div>' +
          '<button type="button" class="is-note-del" onclick="IntimateSpaceApp.deleteNote(\'' + esc(n.id) + '\')">删除</button></div>';
      }).join('');
    }
    html += '<div class="is-note-footer">' + esc(char ? char.name + ' 不会自动回复这里' : '') + ' · 留言只留在这台手机里</div></div>';
    return html;
  }

  function lettersPanel(space, char) {
    var me = userInfo();
    var letters = (space.letters || []).slice().sort(function (a, b) {
      return parseAnyDate(a.createdAt) - parseAnyDate(b.createdAt);
    });
    var html = '<div class="is-letter-panel" style="' + themeStyle(space) + '">' +
      '<button type="button" class="is-letter-new" onclick="IntimateSpaceApp.openLetterWriter()"><span>＋</span>写一封信</button>';
    if (!letters.length) {
      html += '<div class="is-letter-empty"><div class="is-letter-empty-title">还没有信</div>' +
        '<div class="is-letter-empty-sub">有些话不适合挤在聊天框里。<br>写在这里，想读的时候再打开。</div></div>';
    } else {
      html += letters.map(function (l) {
        var isChar = l.from === 'char';
        var sender = isChar ? ((char && char.name) || '角色') : me.name;
        var preview = String(l.body || '').replace(/\s+/g, ' ').trim().slice(0, 70);
        var chars = String(l.body || '').replace(/\s/g, '').length;
        var unread = isChar && l.unread && !l.readAt;
        var status = '';
        if (!isChar && l.replyState === 'pending') status = '正在回信';
        else if (!isChar && l.replyState === 'failed') status = '没等到回信';
        else status = chars + ' 字';
        return '<div class="is-letter-card' + (isChar ? ' is-char-letter' : '') + (unread ? ' is-letter-unread' : '') + '" onclick="IntimateSpaceApp.openLetter(\'' + esc(l.id) + '\')">' +
          '<div class="is-letter-seal">' + (isChar ? '回' : '信') + '</div>' +
          '<div class="is-letter-info">' +
            '<div class="is-letter-title">' + esc(l.title) + (unread ? '<span class="is-letter-new-dot">未读</span>' : '') + '</div>' +
            '<div class="is-letter-preview">' + esc(preview) + '</div>' +
            '<div class="is-letter-meta"><span>' + esc(sender) + ' · ' + esc(fmtDate(l.createdAt)) + '</span><span>' + esc(status) + '</span></div>' +
          '</div>' +
        '</div>';
      }).join('');
    }
    return html + '</div>';
  }

  async function renderDetail() {
    var space = getSpace(currentSpaceId);
    if (!space) { renderList(); return; }
    var dailyChanged = syncDaily(space);
    if (dailyChanged) saveSpace(space);
    var char = getChar(space.charId);
    var content = document.getElementById('is-detail-content');
    if (!content) return;
    var moduleBodyBefore = document.getElementById('is-module-body');
    if (moduleBodyBefore) preserveModuleScroll = moduleBodyBefore.scrollTop;
    content.innerHTML = '<div class="is-empty"><div class="is-empty-icon">…</div><p>正在打开这个空间</p></div>';

    var photos = [];
    try {
      if (window.AlbumStore && typeof window.AlbumStore.init === 'function') await window.AlbumStore.init();
      if (window.AlbumStore && typeof window.AlbumStore.listForOwner === 'function') {
        photos = window.AlbumStore.listForOwner('char', space.charId) || [];
      }
    } catch (e) {}
    photoList = photos.slice();
    var photoItems = collectPhotoMemories(photos, 4);
    var chatItems = collectChatMemories(space.charId, char && char.name || '他', 3);
    var memories = photoItems.concat(chatItems).sort(function (a, b) {
      var ta = parseAnyDate(a.date) ? parseAnyDate(a.date).getTime() : 0;
      var tb = parseAnyDate(b.date) ? parseAnyDate(b.date).getTime() : 0;
      return tb - ta;
    }).slice(0, 8);

    var t = togetherInfo(space);
    var ann = nextAnniversary(space);
    var me = userInfo();
    var start = fmtDate(space.startDate);
    var countLabel = t.future ? '天后开始' : '天';
    var foot = t.future
      ? '空间将在 ' + start + ' 开始'
      : (ann ? '距 ' + ann.years + ' 周年还有 ' + ann.days + ' 天 · ' + fmtDate(ann.date) : '始于 ' + start);

    var memoryHtml = memories.length
      ? '<div class="is-memory-grid">' + memories.map(memoryCard).join('') + '</div>'
      : '<div class="is-panel"><div class="is-memory-empty">这里还没有回忆。<br>聊天里的文字和相簿里这个角色的照片，会自动出现在这里。</div></div>';

    lastDetailMemories = memories;
    lastDetailPhotos = photos;
    lastDetailChar = char;
    lastMemoryHtml = memoryHtml;

    var daily = normalizeDaily(space.daily) || newDailyFor(0);
    var dailyLabel = '今日待回答';
    if (daily.answer) {
      if (daily.status === 'replying') dailyLabel = '正在回答';
      else if (daily.status === 'failed') dailyLabel = '没等到回答';
      else dailyLabel = '已回答';
    }
    var lettersCount = (space.letters || []).length;
    var notesCount = (space.notes || []).length;
    var level = ann ? Math.max(1, ann.years) : 1;
    var progressPct = Math.round(relationshipProgress(space, ann) * 100);
    var annBig = ann ? ann.days + '<small>天</small>' : '—';
    var annSub = ann ? ('下一次 · ' + fmtDate(ann.date)) : ('始于 · ' + start);
    var featureSub = memories.length
      ? (memories.length + ' 条回忆 · 聊天与照片')
      : '还没有回忆，去和 ' + ((char && char.name) || 'TA') + ' 说句话';

    content.innerHTML =
      '<div class="isx-detail">' +
        '<header class="isx-nav">' +
          '<button type="button" class="isx-nav-btn" onclick="IntimateSpaceApp.showList()" aria-label="返回所有空间">' + isxIcon('back') + '</button>' +
          renderCouplePill(space, char) +
          '<button type="button" class="isx-nav-btn" onclick="IntimateSpaceApp.openEdit()" aria-label="空间设置">' + isxIcon('gear') + '</button>' +
        '</header>' +
        '<section class="isx-hero">' +
          '<div class="isx-days-label">DAYS WITH YOU</div>' +
          '<div class="isx-days"><strong>' + t.count + '</strong><span>天</span></div>' +
          '<div class="isx-meta"><b>' + (t.future ? '等待开始' : 'Lv.' + pad2(level) + ' 专属牵绊') + '</b><i class="isx-meta-dot"></i><span>' + esc(labelOf(space)) + ' · 始于 ' + esc(start) + '</span></div>' +
          '<div class="isx-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + progressPct + '"><i style="width:' + progressPct + '%"></i></div>' +
          '<div class="isx-hero-foot">' + esc(foot) + '</div>' +
        '</section>' +
        '<section class="isx-sheet">' +
          '<div class="isx-sheet-inner">' +
            '<div class="isx-sheet-heading">牵绊日志</div>' +
            '<button type="button" class="isx-feature" onclick="IntimateSpaceApp.openModule(\'memories\')">' +
              '<span class="isx-feature-copy">' +
                '<span class="isx-feature-title">牵绊时光</span>' +
                '<span class="isx-feature-sub">' + esc(featureSub) + '</span>' +
              '</span>' +
              '<span class="isx-feature-arrow">' + isxIcon('arrow') + '</span>' +
            '</button>' +
            '<div class="isx-sheet-heading isx-grid-heading">专属组件</div>' +
            '<div class="isx-bento">' +
              '<button type="button" class="isx-card isx-card-anniversary" onclick="IntimateSpaceApp.openModule(\'anniversary\')">' +
                '<span class="isx-card-icon">' + isxIcon('heart') + '</span>' +
                '<span class="isx-ann-mid"><span class="isx-ann-num">' + annBig + '</span><span class="isx-card-sub">' + (ann ? '距 ' + ann.years + ' 周年' : '还没有纪念日') + '</span></span>' +
                '<span class="isx-card-copy"><span class="isx-card-en">ANNIVERSARY</span><span class="isx-card-title">纪念日</span><span class="isx-card-sub">' + esc(annSub) + '</span></span>' +
              '</button>' +
              '<button type="button" class="isx-card isx-card-wide isx-card-memories" onclick="IntimateSpaceApp.openModule(\'memories\')">' +
                '<span class="isx-card-icon">' + isxIcon('clock') + '</span>' +
                '<span class="isx-card-copy"><span class="isx-card-en">MEMORIES</span><span class="isx-card-title">最近回忆</span><span class="isx-card-sub">' + esc(memories.length ? memories.length + ' 条' : '还没有') + '</span></span>' +
              '</button>' +
              '<button type="button" class="isx-card isx-card-wide isx-card-daily" onclick="IntimateSpaceApp.openModule(\'daily\')">' +
                '<span class="isx-card-icon">' + isxIcon('daily') + '</span>' +
                '<span class="isx-card-copy"><span class="isx-card-en">DAILY QUESTION</span><span class="isx-card-title">每日一问</span><span class="isx-card-sub">' + esc(dailyLabel) + '</span></span>' +
              '</button>' +
              '<button type="button" class="isx-card isx-card-photos" onclick="IntimateSpaceApp.openModule(\'photos\')">' +
                '<span class="isx-card-icon">' + isxIcon('photo') + '</span>' +
                '<span class="isx-card-copy"><span class="isx-card-en">PHOTO WALL</span><span class="isx-card-title">照片墙</span><span class="isx-card-sub">' + photos.length + ' 张</span></span>' +
              '</button>' +
              '<button type="button" class="isx-card isx-card-letters" onclick="IntimateSpaceApp.openModule(\'letters\')">' +
                '<span class="isx-card-icon">' + isxIcon('letter') + '</span>' +
                '<span class="isx-card-copy"><span class="isx-card-en">LETTERS</span><span class="isx-card-title">写一封信</span><span class="isx-card-sub">' + lettersCount + ' 封</span></span>' +
              '</button>' +
              '<button type="button" class="isx-card isx-profile" onclick="IntimateSpaceApp.openModule(\'profile\')">' +
                '<span class="isx-profile-ring">' + isxIcon('profile') + '</span>' +
                '<span class="isx-profile-title">专属贴贴</span>' +
                '<span class="isx-profile-sub">你们的空间</span>' +
              '</button>' +
              '<button type="button" class="isx-card isx-card-wide isx-card-notes" onclick="IntimateSpaceApp.openModule(\'notes\')">' +
                '<span class="isx-card-icon">' + isxIcon('tree') + '</span>' +
                '<span class="isx-card-copy"><span class="isx-card-en">TREE HOLLOW</span><span class="isx-card-title">树洞</span><span class="isx-card-sub">' + (notesCount ? notesCount + ' 句话' : '只留在这里的话') + '</span></span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</div>';

    var detailBody = document.getElementById('is-detail-view');
    if (detailBody && preserveDetailScroll) {
      detailBody.scrollTop = preserveDetailScroll;
      preserveDetailScroll = 0;
    }
    if (openModuleKey) {
      renderModule(openModuleKey);
      var moduleBodyAfter = document.getElementById('is-module-body');
      if (moduleBodyAfter) moduleBodyAfter.scrollTop = preserveModuleScroll;
      preserveModuleScroll = 0;
    }
  }

  function moduleMeta(key) {
    var meta = {
      memories: { kicker: 'MOMENTS', title: '牵绊时光' },
      anniversary: { kicker: 'ANNIVERSARY', title: '纪念日' },
      daily: { kicker: 'DAILY QUESTION', title: '每日一问' },
      photos: { kicker: 'PHOTO WALL', title: '照片墙' },
      letters: { kicker: 'LETTERS', title: '写一封信' },
      notes: { kicker: 'TREE HOLLOW', title: '树洞' },
      profile: { kicker: 'US', title: '专属贴贴' }
    };
    return meta[key] || meta.memories;
  }

  function moduleContent(key) {
    var space = getSpace(currentSpaceId);
    if (!space) return '';
    var char = lastDetailChar || getChar(space.charId);
    if (key === 'memories') {
      return lastMemoryHtml || '<div class="is-panel"><div class="is-memory-empty">这里还没有回忆。</div></div>';
    }
    if (key === 'daily') return dailyPanel(space, char);
    if (key === 'photos') return photoGrid(lastDetailPhotos);
    if (key === 'letters') return lettersPanel(space, char);
    if (key === 'notes') return notesPanel(space, char);
    if (key === 'anniversary') {
      var ann = nextAnniversary(space);
      var t = togetherInfo(space);
      var big = ann ? ann.days : t.count;
      return '<div class="isx-module-anniv">' +
        '<div class="isx-module-anniv-label">' + (ann ? '距 ' + esc(ann.years) + ' 周年' : (t.future ? '距离开始' : '已经一起走过')) + '</div>' +
        '<div class="isx-module-anniv-num">' + big + '<small>天</small></div>' +
        '<div class="isx-module-anniv-sub">' + (ann ? '下一次纪念日 · ' + esc(fmtDate(ann.date)) : '始于 · ' + esc(fmtDate(space.startDate))) + '</div>' +
        '<div class="isx-ann-facts">' +
          '<div><span>开始于</span><b>' + esc(fmtDate(space.startDate)) + '</b></div>' +
          '<div><span>在一起</span><b>' + t.count + ' 天</b></div>' +
          '<div><span>下一次</span><b>' + (ann ? esc(fmtDate(ann.date)) : '—') + '</b></div>' +
        '</div>' +
      '</div>';
    }
    if (key === 'profile') {
      var me = userInfo();
      var lettersCount = (space.letters || []).length;
      var notesCount = (space.notes || []).length;
      return '<div class="isx-profile-module">' +
        '<div class="isx-profile-big">' + renderAvatarPair(space, char) + '</div>' +
        '<div class="isx-profile-name">' + esc(spaceDisplayName(space, char)) + '</div>' +
        '<div class="isx-profile-label">' + esc(labelOf(space)) + ' · 始于 ' + esc(fmtDate(space.startDate)) + '</div>' +
        '<div class="isx-profile-stats">' +
          '<div><b>' + togetherInfo(space).count + '</b><span>天</span></div>' +
          '<div><b>' + lastDetailMemories.length + '</b><span>回忆</span></div>' +
          '<div><b>' + lettersCount + '</b><span>封信</span></div>' +
          '<div><b>' + notesCount + '</b><span>留言</span></div>' +
        '</div>' +
        '<div class="isx-profile-people">' + esc(me.name) + ' × ' + esc((char && char.name) || '角色') + '</div>' +
        '<button type="button" class="isx-profile-edit" onclick="IntimateSpaceApp.closeModuleNow();IntimateSpaceApp.openEdit()">编辑空间</button>' +
      '</div>';
    }
    return '';
  }

  function renderModule(key) {
    var sheet = document.getElementById('is-module-sheet');
    if (!sheet) return;
    var meta = moduleMeta(key);
    var kicker = document.getElementById('is-module-kicker');
    var title = document.getElementById('is-module-title');
    var body = document.getElementById('is-module-body');
    if (kicker) kicker.textContent = meta.kicker;
    if (title) title.textContent = meta.title;
    if (body) body.innerHTML = moduleContent(key);
    sheet.hidden = false;
  }

  function openModule(key) {
    if (!getSpace(currentSpaceId)) return;
    openModuleKey = key;
    renderModule(key);
    var body = document.getElementById('is-module-body');
    if (body) body.scrollTop = 0;
  }

  function closeModule(ev) {
    if (ev && ev.target && ev.target.id !== 'is-module-sheet') return;
    closeModuleNow();
  }

  function closeModuleNow() {
    var sheet = document.getElementById('is-module-sheet');
    if (sheet) sheet.hidden = true;
    openModuleKey = null;
  }

  function openPartners() {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var data = readStore();
    var list = document.getElementById('is-partner-list');
    var sheet = document.getElementById('is-partner-sheet');
    if (!list || !sheet) return;
    list.innerHTML = data.spaces.length ? data.spaces.map(function (s) {
      var char = getChar(s.charId);
      var name = (char && char.name) || spaceDisplayName(s, char);
      var label = s.id === currentSpaceId ? '当前伴侣' : (s.name || typeName(s));
      var avatar = char && char.avatar ? avatarImg(char.avatar, 'is-partner-avatar', name) : avatarFallback('is-partner-avatar', name);
      return '<button type="button" class="is-partner-row' + (s.id === currentSpaceId ? ' is-current' : '') + '" onclick="IntimateSpaceApp.switchSpace(\'' + esc(s.id) + '\')">' +
        avatar +
        '<span class="is-partner-copy"><b>' + esc(name) + '</b><small>' + esc(label) + '</small></span>' +
        (s.id === currentSpaceId ? '<span class="is-partner-check">✓</span>' : '') +
      '</button>';
    }).join('') : '<div class="is-partner-empty">还没有空间，先给一个角色一个地方。</div>';
    sheet.hidden = false;
  }

  function closePartners(ev) {
    if (ev && ev.target && ev.target.id !== 'is-partner-sheet') return;
    closePartnersNow();
  }

  function closePartnersNow() {
    var sheet = document.getElementById('is-partner-sheet');
    if (sheet) sheet.hidden = true;
  }

  function switchSpace(id) {
    if (!getSpace(id)) return;
    closePartnersNow();
    openSpace(id);
  }

  function openSpace(id) {
    if (!getSpace(id)) { renderList(); return; }
    currentSpaceId = id;
    preserveDetailScroll = 0;
    openModuleKey = null;
    var list = document.getElementById('is-list-view');
    var detail = document.getElementById('is-detail-view');
    var addBtn = document.getElementById('is-add-btn');
    var page = document.getElementById('page-intimate-space');
    if (list) list.hidden = true;
    if (detail) detail.hidden = false;
    if (addBtn) addBtn.classList.add('is-hidden');
    if (page) page.classList.add('is-detail-open');
    renderDetail();
  }

  function showList() {
    renderList();
    var list = document.getElementById('is-list-view');
    if (list) list.scrollTop = 0;
  }

  function openEditorSheet(options) {
    var sheet = document.getElementById('is-editor-sheet');
    if (!sheet) return;
    sheet.hidden = false;
    var title = document.getElementById('is-sheet-title');
    if (title) title.textContent = options.edit ? '编辑空间' : '新建空间';
    var del = document.getElementById('is-delete-btn');
    if (del) del.classList.toggle('is-hidden', !options.edit);
    var charField = document.getElementById('is-char-field');
    if (charField) charField.classList.toggle('is-hidden', !!options.edit);
    var label = document.getElementById('is-label-input');
    if (label) label.value = editorDraft.label || '';
    var name = document.getElementById('is-name-input');
    if (name) name.value = editorDraft.name || '';
    var start = document.getElementById('is-start-input');
    if (start) start.value = editorDraft.startDate || todayISO();
    renderTypeRow();
    renderThemeRow();
    var tip = document.getElementById('is-sheet-tip');
    if (tip) tip.textContent = options.edit
      ? '改名和换主题会立刻生效，已经写下的留言不会丢。'
      : '一个角色只能有一个空间。建好后，照片和回忆会从本机自动接进来。';
  }

  function openCreate() {
    closePartnersNow();
    var data = readStore();
    var chars = getChars();
    var used = {};
    data.spaces.forEach(function (s) { used[s.charId] = true; });
    var available = chars.filter(function (c) { return c && c.id && !used[c.id]; });
    if (!chars.length) {
      try { alert('还没有角色，先有一个角色再来建空间'); } catch (e) {}
      return;
    }
    if (!available.length) {
      try { alert('每个角色都已经有一个空间了'); } catch (e) {}
      return;
    }
    var first = available[0];
    editorDraft = {
      edit: false,
      id: null,
      charId: first.id,
      type: 'couple',
      label: TYPES.couple.label,
      name: '和' + first.name + '的空间',
      startDate: todayISO(),
      theme: TYPES.couple.theme
    };
    var select = document.getElementById('is-char-select');
    if (select) {
      select.innerHTML = available.map(function (c) {
        return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
      }).join('');
      select.value = first.id;
    }
    openEditorSheet({ edit: false });
  }

  function openEdit() {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    closeModuleNow();
    editorDraft = {
      edit: true,
      id: space.id,
      charId: space.charId,
      type: space.type,
      label: labelOf(space),
      name: spaceDisplayName(space, getChar(space.charId)),
      startDate: space.startDate || todayISO(),
      theme: space.theme || typeOf(space).theme
    };
    var charField = document.getElementById('is-char-field');
    if (charField) charField.classList.add('is-hidden');
    openEditorSheet({ edit: true });
  }

  function closeEditor(ev) {
    if (ev && ev.target && ev.target.id !== 'is-editor-sheet') return;
    var sheet = document.getElementById('is-editor-sheet');
    if (sheet) sheet.hidden = true;
    editorDraft = null;
  }

  function forceCloseEditor() {
    var sheet = document.getElementById('is-editor-sheet');
    if (sheet) sheet.hidden = true;
    editorDraft = null;
  }

  function closeEditorNow() {
    forceCloseEditor();
  }

  function onCharChange() {
    if (!editorDraft) return;
    var select = document.getElementById('is-char-select');
    if (!select) return;
    editorDraft.charId = select.value;
    var char = getChar(select.value);
    var name = document.getElementById('is-name-input');
    var label = document.getElementById('is-label-input');
    if (name) name.value = '和' + (char ? char.name : '你') + '的空间';
    if (label) label.value = TYPES[editorDraft.type] ? TYPES[editorDraft.type].label : '重要的人';
  }

  function setEditorType(type) {
    if (!editorDraft || !TYPES[type]) return;
    editorDraft.type = type;
    var meta = TYPES[type];
    editorDraft.theme = meta.theme;
    editorDraft.label = meta.label;
    var label = document.getElementById('is-label-input');
    if (label) label.value = editorDraft.label;
    renderTypeRow();
    renderThemeRow();
  }

  function setEditorTheme(theme) {
    if (!editorDraft || !THEMES[theme]) return;
    editorDraft.theme = theme;
    renderThemeRow();
  }

  function renderTypeRow() {
    var row = document.getElementById('is-type-row');
    if (!row || !editorDraft) return;
    row.innerHTML = TYPE_ORDER.map(function (key) {
      var meta = TYPES[key];
      return '<button type="button" class="is-type-chip' + (editorDraft.type === key ? ' active' : '') + '" onclick="IntimateSpaceApp.setEditorType(\'' + key + '\')">' + esc(meta.name) + '</button>';
    }).join('');
  }

  function renderThemeRow() {
    var row = document.getElementById('is-theme-row');
    if (!row || !editorDraft) return;
    row.innerHTML = THEME_ORDER.map(function (key) {
      var t = THEMES[key];
      return '<button type="button" class="is-theme-dot' + (editorDraft.theme === key ? ' active' : '') + '" style="background:' + t.accent + '" aria-label="' + key + '" onclick="IntimateSpaceApp.setEditorTheme(\'' + key + '\')"></button>';
    }).join('');
  }

  function saveEditor() {
    if (!editorDraft) return;
    var label = document.getElementById('is-label-input');
    var name = document.getElementById('is-name-input');
    var start = document.getElementById('is-start-input');
    var select = document.getElementById('is-char-select');
    var labelValue = label ? label.value.trim() : '';
    var nameValue = name ? name.value.trim() : '';
    var startValue = start ? start.value : '';
    var charId = editorDraft.edit ? editorDraft.charId : (select ? select.value : editorDraft.charId);
    if (!charId) { try { alert('先选一个角色'); } catch (e) {} return; }
    if (!nameValue) { try { alert('给空间起个名字'); } catch (e) {} return; }
    if (!startValue) { try { alert('选一个开始日期'); } catch (e) {} return; }
    if (!editorDraft.edit) {
      var existing = getSpaceByChar(charId);
      if (existing) { try { alert('这个角色已经有一个空间了'); } catch (e) {} return; }
    }
    var base = editorDraft.edit ? getSpace(editorDraft.id) : null;
    var wasEdit = !!editorDraft.edit;
    var space = normalizeSpace({
      id: base ? base.id : uid('space'),
      charId: charId,
      type: editorDraft.type,
      label: labelValue || TYPES[editorDraft.type].label,
      name: nameValue.slice(0, 30),
      startDate: startValue,
      theme: editorDraft.theme,
      createdAt: base ? base.createdAt : new Date().toISOString(),
      notes: base ? base.notes : [],
      letters: base ? base.letters : []
    });
    if (!saveSpace(space)) return;
    forceCloseEditor();
    if (wasEdit) {
      // 保存后仍然留在这个空间里
      currentSpaceId = space.id;
      var list = document.getElementById('is-list-view');
      var detail = document.getElementById('is-detail-view');
      if (list) list.hidden = true;
      if (detail) detail.hidden = false;
      renderDetail();
    } else {
      renderList();
    }
  }

  function deleteSpace() {
    if (!editorDraft || !editorDraft.edit) return;
    var space = getSpace(editorDraft.id);
    if (!space) { forceCloseEditor(); renderList(); return; }
    if (!window.confirm('删除这个空间？空间里的留言和记录会一起消失，照片和聊天不会被删除。')) return;
    removeSpace(space.id);
    forceCloseEditor();
    currentSpaceId = null;
    renderList();
  }

  function addNote() {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var input = document.getElementById('is-note-input');
    var text = input ? input.value.trim() : '';
    if (!text) return;
    var note = normalizeNote({ id: uid('note'), text: text.slice(0, 500), createdAt: new Date().toISOString() });
    space.notes = (space.notes || []).concat(note).slice(-120);
    if (!saveSpace(space)) return;
    if (input) input.value = '';
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
  }

  function deleteNote(noteId) {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    space.notes = (space.notes || []).filter(function (n) { return n.id !== noteId; });
    saveSpace(space);
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
  }

  function hasCharReply(space, userLetterId) {
    return (space.letters || []).some(function (l) {
      return l.from === 'char' && l.replyTo === userLetterId;
    });
  }

  async function generateCharLetterReply(spaceId, userLetterId) {
    var space = getSpace(spaceId);
    if (!space) return;
    var userLetter = (space.letters || []).filter(function (l) { return l.id === userLetterId && l.from !== 'char'; })[0];
    if (!userLetter || hasCharReply(space, userLetterId)) return;
    var char = getChar(space.charId);
    var prompt = letterPrompt(space, char, userLetter);
    try {
      var raw = await requestModel([
        { role: 'system', content: charPromptBlock(char) },
        { role: 'user', content: prompt }
      ], 900);
      var parsed = parseLetterReply(raw, fallbackLetterTitle(userLetter));
      var latest = getSpace(spaceId);
      if (!latest) return;
      var latestUser = (latest.letters || []).filter(function (l) { return l.id === userLetterId; })[0];
      if (!latestUser || hasCharReply(latest, userLetterId)) return;
      var reply = normalizeLetter({
        id: uid('letter'),
        title: parsed.title,
        body: parsed.body,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        from: 'char',
        replyTo: userLetterId,
        unread: true
      });
      latestUser.replyState = 'done';
      latest.letters = (latest.letters || []).concat(reply).slice(-120);
      if (!saveSpace(latest)) return;
      if (currentSpaceId === spaceId) {
        var detail = document.getElementById('is-detail-view');
        preserveDetailScroll = detail ? detail.scrollTop : 0;
        renderDetail();
      }
      if (typeof showToast === 'function') showToast(((char && char.name) || '角色') + ' 回信了');
    } catch (err) {
      var latestFail = getSpace(spaceId);
      if (!latestFail) return;
      var failUser = (latestFail.letters || []).filter(function (l) { return l.id === userLetterId; })[0];
      if (!failUser) return;
      failUser.replyState = 'failed';
      saveSpace(latestFail);
      if (currentSpaceId === spaceId) {
        var detailFail = document.getElementById('is-detail-view');
        preserveDetailScroll = detailFail ? detailFail.scrollTop : 0;
        renderDetail();
      }
      if (typeof showToast === 'function') showToast(((char && char.name) || '角色') + ' 这次没回上来');
    }
  }

  function requestLetterReply(letterId) {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var letter = (space.letters || []).filter(function (l) { return l.id === letterId; })[0];
    if (!letter || letter.from === 'char' || hasCharReply(space, letter.id)) return;
    letter.replyState = 'pending';
    if (!saveSpace(space)) return;
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
    generateCharLetterReply(space.id, letter.id);
  }

  function openLetterWriter(letterId, replyToId) {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var letter = letterId
      ? (space.letters || []).filter(function (l) { return l.id === letterId; })[0]
      : null;
    if (letter && letter.from === 'char') return;
    var replyTo = replyToId
      ? (space.letters || []).filter(function (l) { return l.id === replyToId; })[0]
      : null;
    letterEditingId = letter ? letter.id : null;
    letterReplyToId = replyTo ? replyTo.id : (letter ? (letter.replyTo || null) : null);
    var sheet = document.getElementById('is-letter-sheet');
    var title = document.getElementById('is-letter-sheet-title');
    var date = document.getElementById('is-letter-editor-date');
    var titleInput = document.getElementById('is-letter-title');
    var bodyInput = document.getElementById('is-letter-body');
    var saveBtn = document.getElementById('is-letter-save-btn');
    var tip = document.getElementById('is-letter-editor-tip');
    var char = getChar(space.charId);
    if (!sheet) return;
    if (title) title.textContent = letter ? '改这封信' : (replyTo ? '回信给 ' + ((char && char.name) || '角色') : '写封信');
    if (saveBtn) saveBtn.textContent = replyTo && !letter ? '收好回信' : '收好这封信';
    if (date) {
      date.textContent = letter
        ? fmtDate(letter.createdAt) + ' · 改完还是留在这里'
        : (replyTo ? fmtDate(todayISO()) + ' · 回信' : fmtDate(todayISO()) + ' · 留在这台手机');
    }
    if (tip) {
      tip.textContent = letter
        ? '改完还是留在原来的位置，不会让角色重复回信。'
        : ((char && char.name) || '角色') + ' 会读到这封信，并回给你一封。信留在这台手机里。';
    }
    if (titleInput) {
      titleInput.value = letter
        ? letter.title
        : (replyTo ? ('回信：' + String(replyTo.title || '').slice(0, 34)) : '');
    }
    if (bodyInput) bodyInput.value = letter ? letter.body : '';
    sheet.hidden = false;
    if (bodyInput) setTimeout(function () { try { bodyInput.focus(); } catch (e) {} }, 80);
  }

  function closeLetterEditor(ev) {
    if (ev && ev.target && ev.target.id !== 'is-letter-sheet') return;
    var sheet = document.getElementById('is-letter-sheet');
    if (sheet) sheet.hidden = true;
    letterEditingId = null;
    letterReplyToId = null;
  }

  function closeLetterEditorNow() {
    var sheet = document.getElementById('is-letter-sheet');
    if (sheet) sheet.hidden = true;
    letterEditingId = null;
    letterReplyToId = null;
  }

  function saveLetter() {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var titleInput = document.getElementById('is-letter-title');
    var bodyInput = document.getElementById('is-letter-body');
    var title = titleInput ? titleInput.value.trim().slice(0, 40) : '';
    var body = bodyInput ? bodyInput.value.trim() : '';
    if (!body) {
      try { alert('信里还没有字'); } catch (e) {}
      return;
    }
    var now = new Date().toISOString();
    var letters = (space.letters || []).slice();
    var created = null;
    if (letterEditingId) {
      var idx = letters.findIndex(function (l) { return l.id === letterEditingId; });
      var old = idx >= 0 ? letters[idx] : null;
      if (!old || old.from === 'char') return;
      var updated = normalizeLetter({
        id: letterEditingId,
        title: title || old.title || '未命名信',
        body: body,
        createdAt: old.createdAt,
        updatedAt: now,
        from: 'user',
        replyTo: old.replyTo || '',
        replyState: old.replyState || '',
        unread: false,
        readAt: old.readAt || ''
      });
      if (idx >= 0) letters[idx] = updated;
    } else {
      created = normalizeLetter({
        id: uid('letter'),
        title: title || (letterReplyToId ? '回信' : '未命名信'),
        body: body,
        createdAt: now,
        updatedAt: now,
        from: 'user',
        replyTo: letterReplyToId || '',
        replyState: 'pending',
        unread: false
      });
      letters.push(created);
    }
    space.letters = letters.slice(-120);
    if (!saveSpace(space)) return;
    closeLetterEditorNow();
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    renderDetail();
    if (created) generateCharLetterReply(space.id, created.id);
  }

  function buildPromptBlock(charId) {
    var space = getSpaceByChar(charId);
    if (!space) return '';
    var daily = normalizeDaily(space.daily);
    var history = normalizeDailyHistory(space.dailyHistory).slice(-3);
    var letters = Array.isArray(space.letters)
      ? space.letters.slice().sort(function (a, b) { return String(a.createdAt || '').localeCompare(String(b.createdAt || '')); }).slice(-4)
      : [];
    var notes = Array.isArray(space.notes)
      ? space.notes.slice().sort(function (a, b) { return String(a.createdAt || '').localeCompare(String(b.createdAt || '')); }).slice(-2)
      : [];
    function clip(value, max) {
      return String(value || '').replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
    }
    var lines = [];
    if (daily) {
      var question = dailyQuestionAt(daily.index);
      if (daily.answer) {
        lines.push('【今天的一问】');
        lines.push('- 问题：' + clip(question, 120));
        lines.push('- 她写下的回答：' + clip(daily.answer, 260));
        lines.push('- 你当时的回答：' + (daily.charAnswer ? clip(daily.charAnswer, 260) : '（你还没回她）'));
      } else {
        lines.push('【今天的一问】');
        lines.push('- 她还没回答的问题：' + clip(question, 120));
      }
    }
    if (history.length) {
      lines.push('【前几天的问答】');
      history.forEach(function (item) {
        lines.push('- 问题：' + clip(item.question, 100) +
          '｜她的回答：' + clip(item.answer, 160) +
          '｜你的回答：' + clip(item.charAnswer, 160));
      });
    }
    if (letters.length) {
      lines.push('【你们来回写的信】');
      letters.forEach(function (letter) {
        var who = letter.from === 'char' ? '你写给她的' : '她写给你的';
        lines.push('- ' + who + '《' + clip(letter.title || '无题', 40) + '》：' + clip(letter.body, 220));
      });
    }
    if (notes.length) {
      lines.push('【她留在空间里的话】');
      notes.forEach(function (note) {
        lines.push('- ' + clip(note.text, 160));
      });
    }
    if (!lines.length) return '';
    return '\n【你们之间的私密记忆（你本来就知道这些事，不需要她重复；聊天时自然带出来，不要像背清单一样逐条复述）】：\n' +
      lines.join('\n') + '\n';
  }

  function openLetter(id) {
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var letter = (space.letters || []).filter(function (l) { return l.id === id; })[0];
    if (!letter) return;
    currentLetterId = letter.id;
    var char = getChar(space.charId);
    if (letter.from === 'char' && (letter.unread || !letter.readAt)) {
      letter.unread = false;
      letter.readAt = new Date().toISOString();
      saveSpace(space);
    }
    var viewer = document.getElementById('is-letter-viewer');
    var date = document.getElementById('is-letter-reader-date');
    var title = document.getElementById('is-letter-reader-title');
    var body = document.getElementById('is-letter-reader-body');
    var sign = document.getElementById('is-letter-reader-sign');
    var editBtn = document.getElementById('is-letter-edit-btn');
    var replyBtn = document.getElementById('is-letter-reply-btn');
    var retryBtn = document.getElementById('is-letter-retry-btn');
    if (!viewer) return;
    if (date) date.textContent = fmtDate(letter.createdAt) + (letter.from === 'char' ? ' · ' + ((char && char.name) || 'TA') + ' 的回信' : ' · 封存在这里');
    if (title) title.textContent = letter.title;
    if (body) body.textContent = letter.body;
    if (sign) sign.textContent = (letter.from === 'char' ? ((char && char.name) || '角色') : userInfo().name) + ' 写';
    if (editBtn) editBtn.hidden = letter.from === 'char';
    if (replyBtn) replyBtn.hidden = letter.from !== 'char';
    if (retryBtn) retryBtn.hidden = !(letter.from !== 'char' && letter.replyState === 'failed');
    viewer.hidden = false;
  }

  function closeLetterViewer() {
    var viewer = document.getElementById('is-letter-viewer');
    if (viewer) viewer.hidden = true;
    currentLetterId = null;
    var detail = document.getElementById('is-detail-view');
    preserveDetailScroll = detail ? detail.scrollTop : 0;
    if (currentSpaceId) renderDetail();
  }

  function editLetter() {
    if (!currentLetterId) return;
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var letter = (space.letters || []).filter(function (l) { return l.id === currentLetterId; })[0];
    if (!letter || letter.from === 'char') return;
    var id = currentLetterId;
    closeLetterViewer();
    openLetterWriter(id);
  }

  function replyToCurrentLetter() {
    if (!currentLetterId) return;
    var space = getSpace(currentSpaceId);
    if (!space) return;
    var letter = (space.letters || []).filter(function (l) { return l.id === currentLetterId; })[0];
    if (!letter || letter.from !== 'char') return;
    var id = currentLetterId;
    closeLetterViewer();
    openLetterWriter(null, id);
  }

  function requestCurrentLetterReply() {
    if (!currentLetterId) return;
    var id = currentLetterId;
    closeLetterViewer();
    requestLetterReply(id);
  }

  function deleteCurrentLetter() {
    if (!currentLetterId) return;
    var space = getSpace(currentSpaceId);
    if (!space) return;
    if (!window.confirm('删除这封信？删掉就找不回来了。')) return;
    space.letters = (space.letters || []).filter(function (l) { return l.id !== currentLetterId; });
    if (!saveSpace(space)) return;
    closeLetterViewer();
  }

  function openPhoto(index) {
    var p = photoList[index];
    if (!p) return;
    var src = p.full || p.src || p.url || p.thumb || '';
    if (!src) return;
    var viewer = document.getElementById('is-photo-viewer');
    var img = document.getElementById('is-photo-viewer-img');
    if (!viewer || !img) return;
    img.src = src;
    viewer.hidden = false;
  }

  function closePhoto(ev) {
    if (ev && ev.target && ev.target.tagName === 'IMG') return;
    var viewer = document.getElementById('is-photo-viewer');
    if (viewer) viewer.hidden = true;
    var img = document.getElementById('is-photo-viewer-img');
    if (img) img.src = '';
  }

  window.IntimateSpaceStore = {
    key: KEY,
    read: readStore,
    save: saveSpace,
    remove: removeSpace,
    getByChar: getSpaceByChar,
    promptBlock: buildPromptBlock,
    // PC 宽屏页只读这些元信息，写操作仍回到 save/remove，不在页面里重造一套数据结构。
    meta: {
      types: TYPES,
      typeOrder: TYPE_ORDER,
      themes: THEMES,
      themeOrder: THEME_ORDER,
      dailyQuestions: DAILY_QUESTIONS
    },
    dailyQuestionAt: dailyQuestionAt,
    togetherInfo: togetherInfo,
    nextAnniversary: nextAnniversary,
    displayName: spaceDisplayName,
    typeName: typeName,
    labelOf: labelOf,
    typeOf: typeOf,
    themeOf: themeOf
  };

  window.IntimateSpaceApp = {
    render: renderList,
    onOpen: renderList,
    showList: showList,
    openSpace: openSpace,
    openModule: openModule,
    closeModule: closeModule,
    closeModuleNow: closeModuleNow,
    openPartners: openPartners,
    closePartners: closePartners,
    closePartnersNow: closePartnersNow,
    switchSpace: switchSpace,
    openCreate: openCreate,
    openEdit: openEdit,
    closeEditor: closeEditor,
    closeEditorNow: closeEditorNow,
    onCharChange: onCharChange,
    setEditorType: setEditorType,
    setEditorTheme: setEditorTheme,
    saveEditor: saveEditor,
    deleteSpace: deleteSpace,
    addNote: addNote,
    deleteNote: deleteNote,
    answerDaily: answerDaily,
    retryDailyAnswer: retryDailyAnswer,
    nextDailyQuestion: nextDailyQuestion,
    openLetterWriter: openLetterWriter,
    closeLetterEditor: closeLetterEditor,
    closeLetterEditorNow: closeLetterEditorNow,
    saveLetter: saveLetter,
    openLetter: openLetter,
    closeLetterViewer: closeLetterViewer,
    editLetter: editLetter,
    replyToCurrentLetter: replyToCurrentLetter,
    requestCurrentLetterReply: requestCurrentLetterReply,
    deleteCurrentLetter: deleteCurrentLetter,
    openPhoto: openPhoto,
    closePhoto: closePhoto
  };
})();
