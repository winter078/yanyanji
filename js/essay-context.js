// ==========================================================================
// 小作文信号层
// 只负责算“今天/这条消息/最近关系状态像不像小作文时机”，不替角色决定怎么爱。
// 输出给提示词；真正写不写、写成什么语气，仍由角色卡和世界书决定。
// ==========================================================================
(function () {
  'use strict';

  var STATE_KEY = 'momo_essay_state_v1';
  var DAY_MS = 24 * 60 * 60 * 1000;
  var USER_ESSAY_COOLDOWN_MS = 30 * 60 * 1000;
  var CONFLICT_COOLDOWN_MS = 6 * 60 * 60 * 1000;
  var COLD_WAR_COOLDOWN_MS = 24 * 60 * 60 * 1000;
  var COLD_WAR_MIN_HOURS = 12;
  var lastSignals = null;
  var lastPromptNow = null;
  var warnedBirthdays = {};

  function safeParse(raw, fallback) {
    try {
      var value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (e) {
      return fallback;
    }
  }

  function startOfDay(value) {
    var d = value instanceof Date ? new Date(value.getTime()) : new Date(value);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function dateKey(now) {
    var d = startOfDay(now || new Date());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function readState() {
    try { return safeParse(localStorage.getItem(STATE_KEY), {}); } catch (e) { return {}; }
  }

  function saveState(state) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state || {})); } catch (e) {}
  }

  function currentId(opts) {
    if (opts && opts.charId) return String(opts.charId);
    try {
      if (window.getActiveCharacter) {
        var c = window.getActiveCharacter();
        if (c && c.id) return String(c.id);
      }
    } catch (e) {}
    try { return String((window.appData && window.appData.activeCharId) || 'default'); } catch (e) { return 'default'; }
  }

  function currentChar(opts) {
    if (opts && opts.char) return opts.char;
    try { return window.getActiveCharacter ? window.getActiveCharacter() : null; } catch (e) { return null; }
  }

  function currentHistory(opts) {
    if (opts && Array.isArray(opts.history)) return opts.history;
    try {
      var h = (window.appData && window.appData.chatHistory) || [];
      if (typeof window.scopeActiveChatHistoryToMask === 'function') return window.scopeActiveChatHistoryToMask(h);
      return h;
    } catch (e) { return []; }
  }

  function normalizeTs(value) {
    var n = Number(value) || 0;
    if (n && n < 100000000000) n *= 1000;
    return n;
  }

  function messageTs(m) {
    return normalizeTs(m && (m.timestamp || m.createdAt || m.at));
  }

  function stripMarkup(text) {
    return String(text == null ? '' : text)
      .replace(/\[\[?(?:IMAGE|STICKER|表情包|表情|VOICE|语音|TEXTCARD|FILECARD|ARTIFACT|SHARECARD|ALBUMIMG|SEARCHCARD|RECALL)[^\]]*\]?\]/gi, '')
      .replace(/\[\[?ALBUMIMG[^\]]*\]?\]/gi, '')
      .trim();
  }

  function getLastUser(history) {
    var list = Array.isArray(history) ? history : [];
    for (var i = list.length - 1; i >= 0; i--) {
      var m = list[i];
      if (!m || m.role !== 'user' || m.recalled || m.hiddenFromAI) continue;
      var text = stripMarkup(m.content);
      if (!text) continue;
      return { message: m, index: i, text: text, ts: messageTs(m) };
    }
    return null;
  }

  function cnDigit(s) {
    var map = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
    return map[s] || 0;
  }

  function parseCNMonth(s) {
    var t = String(s || '').replace(/月$/, '');
    if (t === '正') return 1;
    if (t === '冬') return 11;
    if (t === '腊') return 12;
    if (t === '十') return 10;
    if (t === '十一') return 11;
    if (t === '十二') return 12;
    return cnDigit(t);
  }

  function parseCNDay(s) {
    var t = String(s || '').replace(/[日号]$/, '');
    if (!t) return 0;
    if (t === '三十') return 30;
    if (t === '二十') return 20;
    if (t.indexOf('廿') === 0) return 20 + (cnDigit(t.slice(1)) || 0);
    if (t.indexOf('二十') === 0) return 20 + (cnDigit(t.slice(2)) || 0);
    if (t.indexOf('十') === 0) return 10 + (cnDigit(t.slice(1)) || 0);
    if (t.indexOf('初') === 0) return cnDigit(t.slice(1)) || 0;
    return cnDigit(t);
  }

  function validMonthDay(month, day, calendar) {
    if (!month || month < 1 || month > 12 || !day || day < 1) return false;
    if (calendar === 'lunar') return day <= 30;
    var max = new Date(2000, month, 0).getDate();
    return day <= max;
  }

  function normalizeBirthday(value) {
    if (!value) return null;
    if (typeof value === 'object') {
      var m = parseInt(value.month, 10);
      var d = parseInt(value.day, 10);
      var cal = value.calendar === 'lunar' ? 'lunar' : 'solar';
      if (validMonthDay(m, d, cal)) return { month: m, day: d, calendar: cal, year: parseInt(value.year, 10) || 0 };
      return null;
    }
    if (typeof value === 'string') {
      var directText = value.trim();
      if (!directText) return null;
      var parsedDirect = parseBirthdayText(directText);
      if (parsedDirect) return parsedDirect;
      return parseBirthdayText('生日：' + directText);
    }
    return null;
  }

  function parseBirthdayText(text) {
    var src = String(text == null ? '' : text);
    if (!src) return null;
    var m = src.match(/生日[^。\n]{0,28}(公历|阳历|农历|阴历)?\s*(?:(\d{4})\s*年)?\s*(\d{1,2})\s*月\s*(\d{1,2})\s*(?:日|号)?/);
    if (m) {
      var cal1 = /农历|阴历/.test(m[0]) ? 'lunar' : 'solar';
      var month1 = parseInt(m[3], 10);
      var day1 = parseInt(m[4], 10);
      if (validMonthDay(month1, day1, cal1)) return { month: month1, day: day1, calendar: cal1, year: parseInt(m[2], 10) || 0 };
    }
    m = src.match(/生日[^。\n]{0,28}(?:(\d{4})\s*年)?\s*(\d{1,2})\s*[\/.\-]\s*(\d{1,2})/);
    if (m) {
      var cal2 = /农历|阴历/.test(m[0]) ? 'lunar' : 'solar';
      var month2 = parseInt(m[2], 10);
      var day2 = parseInt(m[3], 10);
      if (validMonthDay(month2, day2, cal2)) return { month: month2, day: day2, calendar: cal2, year: parseInt(m[1], 10) || 0 };
    }
    m = src.match(/生日[^。\n]{0,32}(农历|阴历)\s*([正冬腊一二三四五六七八九十]+)月\s*([初十廿一二三四五六七八九十]+)(?:日|号)?/);
    if (m) {
      var month3 = parseCNMonth(m[2]);
      var day3 = parseCNDay(m[3]);
      if (validMonthDay(month3, day3, 'lunar')) return { month: month3, day: day3, calendar: 'lunar', year: 0 };
    }
    return null;
  }

  function validateCharacterBirthday(char) {
    if (!char) return null;
    var direct = normalizeBirthday(char.birthday || char.birthdayDate || char.birthDate);
    if (direct) return direct;
    var text = [char.prompt, char.intro, char.desc, char.persona, char.profile].filter(Boolean).join('\n');
    var parsed = parseBirthdayText(text);
    if (!parsed) {
      var key = String(char.id || char.name || 'unknown');
      if (!warnedBirthdays[key]) {
        warnedBirthdays[key] = true;
        try {
          console.warn('[小作文] 角色生日没读到：' + (char.name || key) + ' 的人设卡里请写成“生日：X月X日”或“生日：农历八月十五”。这次不会触发角色生日。');
        } catch (e) {}
      }
    }
    return parsed;
  }

  function charBirthday(char) {
    return validateCharacterBirthday(char);
  }

  function lunarToday(now) {
    try {
      var fmt = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'numeric', day: 'numeric' });
      var parts = fmt.formatToParts(startOfDay(now));
      var monthPart = parts.filter(function (p) { return p.type === 'month'; })[0];
      var dayPart = parts.filter(function (p) { return p.type === 'day'; })[0];
      if (!monthPart || !dayPart) return null;
      var rawMonth = String(monthPart.value || '');
      return {
        month: parseInt(rawMonth.replace(/^闰/, ''), 10),
        day: parseInt(dayPart.value, 10),
        leap: rawMonth.indexOf('闰') === 0
      };
    } catch (e) { return null; }
  }

  function isBirthdayToday(birthday, now) {
    if (!birthday) return false;
    if (birthday.calendar === 'lunar') {
      var lp = lunarToday(now);
      return !!(lp && !lp.leap && lp.month === birthday.month && lp.day === birthday.day);
    }
    var d = startOfDay(now);
    return d.getMonth() + 1 === birthday.month && d.getDate() === birthday.day;
  }

  function readDaysMatter() {
    try {
      var list = safeParse(localStorage.getItem('momo_days_matter_data'), []);
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function parseYmd(text) {
    var m = String(text || '').match(/(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})/);
    if (!m) return null;
    var y = parseInt(m[1], 10);
    var mo = parseInt(m[2], 10);
    var d = parseInt(m[3], 10);
    if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { year: y, month: mo, day: d };
  }

  function anniversaryToday(now) {
    var list = readDaysMatter();
    var d = startOfDay(now);
    var found = [];
    list.forEach(function (item) {
      if (!item || !item.date) return;
      var ymd = parseYmd(item.date);
      if (!ymd || ymd.year > d.getFullYear()) return;
      if (ymd.month !== d.getMonth() + 1 || ymd.day !== d.getDate()) return;
      var title = String(item.title || '').trim();
      if (!title || !/[恋爱|在一起|纪念|周年|相遇|我们]/i.test(title)) return;
      var days = Math.round((d.getTime() - new Date(ymd.year, ymd.month - 1, ymd.day).getTime()) / DAY_MS);
      found.push({
        title: title,
        years: Math.max(0, d.getFullYear() - ymd.year),
        days: Math.max(0, days),
        note: String(item.note || '').trim(),
        pinned: !!item.isPinned,
        date: item.date
      });
    });
    found.sort(function (a, b) {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.years - a.years;
    });
    return found[0] || null;
  }

  function calendarContext(now) {
    try {
      if (typeof window.getCalendarContext === 'function') return window.getCalendarContext(new Date(now));
    } catch (e) {}
    return null;
  }

  function calendarOccasions(now) {
    var ctx = calendarContext(now);
    var out = [];
    if (!ctx || !Array.isArray(ctx.ongoing)) return out;
    ctx.ongoing.forEach(function (item) {
      var ev = item && item.event;
      var phase = item && item.phase;
      if (!ev) return;
      // 多天节日只在小作文上认第一天，避免春节七天每天一篇。
      if (phase && phase.dayNo && phase.dayNo > 1 && (ev.duration || 1) > 1) return;
      if (ev.kind === 'birthday') {
        out.push({ kind: 'userBirthday', name: '她的生日', detail: '今天就是她的生日' });
      } else {
        out.push({ kind: 'festival', name: ev.name || '节日', detail: ev.lunarLabel ? ('（' + ev.lunarLabel + '）') : '' });
      }
    });
    return out;
  }

  function isLongFestival(name) {
    return /^(元旦|跨年夜|跨年|新年)$/.test(String(name || '')) || /跨年/.test(String(name || ''));
  }

  function occasionNow(opts, now) {
    var ann = anniversaryToday(now);
    if (ann) {
      return {
        kind: 'anniversary',
        mode: 'long',
        long: true,
        key: 'anniversary:' + ann.title + ':' + ann.date,
        name: ann.title,
        detail: ann.years > 0 ? ('第 ' + ann.years + ' 周年，已经 ' + ann.days + ' 天') : ('今天刚好 ' + ann.days + ' 天'),
        note: ann.note
      };
    }
    var birthday = charBirthday(currentChar(opts));
    if (birthday && isBirthdayToday(birthday, now)) {
      return {
        kind: 'charBirthday',
        mode: 'long',
        long: true,
        key: 'charBirthday:' + (currentId(opts)),
        name: '他的生日',
        detail: '今天就是他的生日'
      };
    }
    var list = calendarOccasions(now);
    var userB = list.filter(function (x) { return x.kind === 'userBirthday'; })[0];
    if (userB) {
      return {
        kind: 'userBirthday',
        mode: 'long',
        long: true,
        key: 'userBirthday:' + dateKey(now),
        name: userB.name,
        detail: userB.detail
      };
    }
    var festival = list.filter(function (x) { return x.kind === 'festival'; })[0];
    if (festival) {
      var festivalLong = isLongFestival(festival.name);
      return {
        kind: 'festival',
        mode: festivalLong ? 'long' : 'short',
        long: festivalLong,
        key: 'festival:' + festival.name + ':' + dateKey(now),
        name: festival.name,
        detail: festival.detail
      };
    }
    return null;
  }

  function analyzeUnresolvedEssay(text) {
    var src = String(text || '');
    var emotionRe = /委屈|难受|想哭|哭|难过|害怕|不安|焦虑|累|撑不住|崩溃|想你|舍不得|失望|心寒|没人懂|孤独|不舒服|在意|介意|其实|只是|希望|能不能|可不可以|会不会|我怕|我不敢|没说|憋|忍|算了|没事|随便|不用了|不想说|不知道|怎么办|心里话|掏心窝/g;
    var questionRe = /[？?]|吗|呢|是不是|为什么|怎么办|你会不会|能不能|可不可以|要不要/;
    var hits = [];
    var m;
    while ((m = emotionRe.exec(src))) {
      if (hits.indexOf(m[0]) < 0) hits.push(m[0]);
    }
    var hasQuestion = questionRe.test(src);
    var masking = /算了|没事|随便|不用了|不想说|不知道|我没事|没关系/.test(src);
    return {
      hits: hits,
      hasQuestion: hasQuestion,
      masking: masking,
      needsLongReply: hits.length >= 2 || (hits.length >= 1 && (hasQuestion || masking))
    };
  }

  function detectUserEssay(history) {
    var last = getLastUser(history);
    if (!last) return null;
    var raw = String(last.text || '');
    if (/https?:\/\/|```|\[\[?(?:FILE|ARTIFACT|SHARECARD|SEARCHCARD)/i.test(raw)) return null;
    var text = stripMarkup(raw);
    var length = text.replace(/\s+/g, '').length;
    if (length < 60) return null;
    var paragraphs = text.split(/\n{2,}/).map(function (s) { return s.trim(); }).filter(Boolean).length;
    var sentences = (text.match(/[。！？!?…]/g) || []).length;
    var explicit = /小作文|写给你|写给你看|说点心里话|心里话|想和你说|跟你说点|这封信|写封信|长篇|认真说|掏心窝/.test(text);
    var likely = (explicit && length >= 80) || (length >= 200 && (paragraphs >= 2 || sentences >= 3));
    if (!likely) return null;
    var unresolved = analyzeUnresolvedEssay(text);
    return {
      kind: 'userEssay',
      length: length,
      paragraphs: paragraphs,
      sentences: sentences,
      explicit: explicit,
      hits: unresolved.hits,
      hasQuestion: unresolved.hasQuestion,
      masking: unresolved.masking,
      needsLongReply: unresolved.needsLongReply
    };
  }

  function isDismissiveText(text) {
    var t = String(text || '').replace(/\s+/g, '');
    if (!t) return true;
    if (t.length <= 12 && /^(嗯|哦|好|行|随便|知道了|忙|再说|不想说|算了|没事)/.test(t)) return true;
    return /随便你|不想说|别烦|没空|不想聊|没什么好说/.test(t);
  }

  function isMetaConflictMention(text) {
    return /怕[^。\n]{0,16}(吵架|争吵)|不想[^。\n]{0,8}(吵架|争吵)|不是[^。\n]{0,8}(吵架|争吵)|别[^。\n]{0,4}(吵架|争吵)/.test(String(text || ''));
  }

  function detectConflict(history, now) {
    var list = Array.isArray(history) ? history : [];
    var users = [];
    for (var i = list.length - 1; i >= 0 && users.length < 12; i--) {
      var m = list[i];
      if (!m || m.role !== 'user' || m.recalled || m.hiddenFromAI) continue;
      var text = stripMarkup(m.content);
      if (!text) continue;
      users.push({ text: text, ts: messageTs(m), index: i });
    }
    if (!users.length) return null;
    var nowMs = (now instanceof Date ? now : new Date()).getTime();
    var re = /吵架|争吵|生气|气死|失望|寒心|分手|滚|别理我|不想说|随便你|受够|你根本|你从来|凭什么|冷战|道歉/;
    var argued = users.filter(function (u) {
      if (isMetaConflictMention(u.text)) return false;
      return re.test(u.text) && u.ts && nowMs - u.ts <= 72 * 60 * 60 * 1000;
    })[0];
    if (!argued) return null;
    var after = users.filter(function (u) { return u.ts > argued.ts; });
    var last = users[0];
    var dismissive = isDismissiveText(last.text);
    var lastIsNormal = after.length > 0 && !dismissive && last.text.length > 20 && !re.test(last.text);
    if (lastIsNormal) return null;
    var ageHours = argued.ts ? Math.max(0, (nowMs - argued.ts) / (60 * 60 * 1000)) : 0;
    var level = ageHours < 12 ? 1 : (ageHours < 48 ? 2 : 3);
    var names = { 1: '当天火头', 2: '一天左右', 3: '两天以上' };
    return {
      kind: 'conflict',
      level: level,
      levelName: names[level],
      ageHours: Math.round(ageHours),
      count: users.filter(function (u) { return re.test(u.text); }).length,
      dismissive: dismissive
    };
  }

  function detectColdWar(history, now, opts) {
    if (opts && opts.proactive === false) return null;
    var last = getLastUser(history);
    if (!last || !last.ts) return null;
    var nowMs = (now instanceof Date ? now : new Date()).getTime();
    var hours = (nowMs - last.ts) / (60 * 60 * 1000);
    if (hours < COLD_WAR_MIN_HOURS) return null;
    var h = (now instanceof Date ? now : new Date()).getHours();
    if (h >= 23 || h < 7) return null;
    try {
      if (typeof window.getTimeGapPlan === 'function') {
        var plan = window.getTimeGapPlan(currentId(opts));
        if (plan && plan.mode === 'daily') return null;
      }
    } catch (e) {}
    var list = Array.isArray(history) ? history : [];
    var ignored = 0;
    for (var i = last.index + 1; i < list.length; i++) {
      var m = list[i];
      if (m && m.role === 'assistant' && !m.hiddenFromAI) ignored++;
    }
    var dismissive = isDismissiveText(last.text) || String(last.text || '').length <= 12;
    if (ignored < 1 && !dismissive) return null;
    var level = (hours >= 48 || ignored >= 3) ? 3 : ((hours >= 24 || ignored >= 2) ? 2 : 1);
    var names = { 1: '轻度冷落', 2: '明显冷落', 3: '长时间冷落' };
    return {
      kind: 'coldWar',
      level: level,
      levelName: names[level],
      hours: Math.round(hours),
      ignored: ignored,
      dismissive: dismissive
    };
  }

  function stateFor(id) {
    var state = readState();
    return state[id] || {};
  }

  function canUse(kind, id, now, opts) {
    var s = stateFor(id);
    var nowMs = (now instanceof Date ? now : new Date()).getTime();
    if (kind === 'occasion') return !s.occasionDate || s.occasionDate !== dateKey(now);
    if (kind === 'userEssay') return !s.userEssayAt || nowMs - s.userEssayAt >= USER_ESSAY_COOLDOWN_MS;
    if (kind === 'conflict') return !s.conflictAt || nowMs - s.conflictAt >= CONFLICT_COOLDOWN_MS;
    if (kind === 'coldWar') return !s.coldWarAt || nowMs - s.coldWarAt >= COLD_WAR_COOLDOWN_MS;
    return true;
  }

  function buildPromptBlock(opts) {
    opts = opts || {};
    var now = opts.now ? new Date(opts.now) : new Date();
    var id = currentId(opts);
    var history = currentHistory(opts);
    var signals = {};
    lastPromptNow = now;

    if (canUse('occasion', id, now, opts)) {
      var occasion = occasionNow(opts, now);
      if (occasion) signals.occasion = occasion;
    }
    if (!opts.proactive) {
      var userEssay = detectUserEssay(history);
      if (userEssay && canUse('userEssay', id, now, opts)) signals.userEssay = userEssay;
      var conflict = detectConflict(history, now);
      if (conflict && canUse('conflict', id, now, opts)) signals.conflict = conflict;
    }
    var coldWar = detectColdWar(history, now, opts);
    if (coldWar && canUse('coldWar', id, now, opts)) signals.coldWar = coldWar;

    if (!signals.occasion && !signals.userEssay && !signals.conflict && !signals.coldWar) {
      lastSignals = null;
      return { block: '', force: false, any: false, signals: null };
    }
    lastSignals = signals;

    var lines = ['【小作文时机（系统按真实日期和最近聊天算出的信号，不要自己编日期）】：'];
    if (signals.occasion) {
      if (signals.occasion.mode === 'long') {
        lines.push('- 今天是【' + signals.occasion.name + '】' + (signals.occasion.detail ? '（' + signals.occasion.detail + '）' : '') + '。这是长文时机，本轮可以用一篇小作文，不要用普通短消息带过。');
      } else {
        lines.push('- 今天是【' + signals.occasion.name + '】' + (signals.occasion.detail ? '（' + signals.occasion.detail + '）' : '') + '。这只是普通节日，发一句短的祝福/记得就好，不要写小作文，不要用 [[ESSAY]]。');
      }
    }
    if (signals.userEssay) {
      if (signals.userEssay.needsLongReply) {
        lines.push('- 她这条消息像长文（约 ' + signals.userEssay.length + ' 字，' + signals.userEssay.paragraphs + ' 段），而且里面还有没落地的情绪/问题（命中：' + signals.userEssay.hits.join('、') + '）。这只是说这轮可以用长文接住，不是必须；短句能接住就用短句。');
      } else {
        lines.push('- 她这条消息像长文（约 ' + signals.userEssay.length + ' 字，' + signals.userEssay.paragraphs + ' 段），但更像把事情讲完了，没有明显没落地的情绪/问题。不要为了对称也写一篇；优先短句回应，除非你确实有非说不可的。');
      }
    }
    if (signals.conflict) {
      if (signals.conflict.level === 1) {
        lines.push('- 冲突等级 1/3（' + signals.conflict.levelName + '，约 ' + signals.conflict.ageHours + ' 小时前）：只回一句认下/接住，不要写小作文，不要长篇解释或机械道歉。');
      } else if (signals.conflict.level === 2) {
        lines.push('- 冲突等级 2/3（' + signals.conflict.levelName + '，她只回“嗯/随便”或没接话）：把话挑明，用短句/几条说清你在意什么、哪里不舒服；不要写小作文，不要只丢一句“对不起”。');
      } else {
        lines.push('- 冲突等级 3/3（' + signals.conflict.levelName + '，长时间不说）：可以写一篇小作文，把没说开的委屈和问题一次说清；不要威胁或道德绑架。');
      }
    }
    if (signals.coldWar) {
      if (signals.coldWar.level === 1) {
        lines.push('- 冷落等级 1/3（' + signals.coldWar.levelName + '，她已 ' + signals.coldWar.hours + ' 小时没回，你连发 ' + signals.coldWar.ignored + ' 条没被接住）：轻轻问一句，不要长篇，不要质问。');
      } else if (signals.coldWar.level === 2) {
        lines.push('- 冷落等级 2/3（' + signals.coldWar.levelName + '，她已 ' + signals.coldWar.hours + ' 小时没回，你连发 ' + signals.coldWar.ignored + ' 条没被接住）：用短句把被晾着的感觉说清楚，不要写小作文。');
      } else {
        lines.push('- 冷落等级 3/3（' + signals.coldWar.levelName + '，她已 ' + signals.coldWar.hours + ' 小时没回，你连发 ' + signals.coldWar.ignored + ' 条没被接住）：可以写一篇委屈/控诉，但不要威胁或道德绑架。');
      }
    }
    if (signals.conflict && signals.coldWar) {
      lines.push('- 冲突和冷落同时出现时，只按等级更高的那个动作，不要写两篇、不要重复控诉。');
    }
    var longSignal = (signals.occasion && signals.occasion.mode === 'long') ||
      (signals.userEssay && signals.userEssay.needsLongReply) ||
      (signals.conflict && signals.conflict.level === 3) ||
      (signals.coldWar && signals.coldWar.level === 3);
    if (longSignal) {
      lines.push('- 这条信号优先于上面的“连发短消息”规则：如果写小作文，整篇只占一个气泡，不要执行连发条数。');
    }
    lines.push('');
    lines.push('【小作文写法】：');
    lines.push('- 触发时只写一篇；正文第一行单独写 [[ESSAY]]，整篇只占一个气泡，不要拆成多条短消息。');
    lines.push('- 小作文里不要夹 [图片]/[表情包]/[语音] 这类标记；不要把同一件事反复说三遍，也不要为了凑字数硬写。');
    lines.push('- 没触发就不要写，保持原来的短消息节奏。');
    lines.push('- 角色卡/世界书如果对这些时机有更具体的写法，以它为准；但日期只能用上面给的真实日期，不要自己编。');
    return {
      block: lines.join('\n'),
      force: !!(signals.occasion && signals.occasion.mode === 'long'),
      any: true,
      signals: signals
    };
  }

  function extractMarker(text) {
    var raw = String(text == null ? '' : text);
    var marker = /\[\[?(?:ESSAY|小作文)\]?\]/i.test(raw);
    var clean = raw.replace(/\[\[?(?:ESSAY|小作文)\]?\]/gi, '').replace(/\n{3,}/g, '\n\n').trim();
    return { text: clean, marker: marker };
  }

  function markSent(nowInput) {
    if (!lastSignals) return;
    var id = currentId({});
    var state = readState();
    var s = state[id] || {};
    var now = nowInput ? new Date(nowInput) : (lastPromptNow || new Date());
    var nowMs = now.getTime();
    if (lastSignals.occasion) s.occasionDate = dateKey(now);
    if (lastSignals.userEssay) s.userEssayAt = nowMs;
    if (lastSignals.conflict) s.conflictAt = nowMs;
    if (lastSignals.coldWar) s.coldWarAt = nowMs;
    state[id] = s;
    saveState(state);
  }

  function shouldForceBubble() {
    if (!lastSignals) return false;
    if (lastSignals.occasion && lastSignals.occasion.mode === 'long') return true;
    if (lastSignals.userEssay && lastSignals.userEssay.needsLongReply) return true;
    if (lastSignals.conflict && lastSignals.conflict.level === 3) return true;
    if (lastSignals.coldWar && lastSignals.coldWar.level === 3) return true;
    return false;
  }

  function getLastSignals() {
    return lastSignals;
  }

  window.EssayContext = {
    buildPromptBlock: buildPromptBlock,
    extractMarker: extractMarker,
    markSent: markSent,
    shouldForceBubble: shouldForceBubble,
    getLastSignals: getLastSignals,
    parseBirthdayText: parseBirthdayText,
    validateCharacterBirthday: validateCharacterBirthday,
    detectUserEssay: detectUserEssay,
    detectConflict: detectConflict,
    detectColdWar: detectColdWar,
    anniversaryToday: anniversaryToday,
    occasionNow: occasionNow,
    dateKey: dateKey
  };

  setTimeout(function () {
    try {
      if (typeof window.getActiveCharacter === 'function') {
        var c = window.getActiveCharacter();
        if (c) validateCharacterBirthday(c);
      }
    } catch (e) {}
  }, 1200);
})();
