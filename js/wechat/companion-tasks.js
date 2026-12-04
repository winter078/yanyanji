/* 小本子：让主动消息有一条可持久、可去重、失败能重试的由头。
 * 只使用现有 localStorage，不依赖新服务器、新 Key。
 */
(function () {
  'use strict';

  var KEY = 'momo_companion_tasks_v1';
  var MAX_TASKS = 240;
  var STALE_RUNNING_MS = 8 * 60 * 1000;
  var EXPIRE_PENDING_MS = 48 * 60 * 60 * 1000;
  var KEEP_DONE_MS = 7 * 24 * 60 * 60 * 1000;
  var KEEP_FAILED_MS = 3 * 24 * 60 * 60 * 1000;

  function nowMs() { return Date.now(); }

  function readState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { version: 1, tasks: [] };
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.tasks)) return { version: 1, tasks: [] };
      return { version: 1, tasks: parsed.tasks.filter(function (t) { return t && t.id && t.charId; }) };
    } catch (e) {
      return { version: 1, tasks: [] };
    }
    }

  function writeState(tasks) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: 1, tasks: tasks.slice(-MAX_TASKS) }));
    } catch (e) {}
  }

  function uid() {
    return 'ct_' + nowMs().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function ymd(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function clean(tasks) {
    var now = nowMs();
    return tasks.filter(function (t) {
      if (!t || !t.charId) return false;
      if (t.status === 'done') return (now - (Number(t.completedAt) || now)) <= KEEP_DONE_MS;
      if (t.status === 'failed') return (now - (Number(t.updatedAt) || now)) <= KEEP_FAILED_MS;
      if (t.status === 'pending' && (now - Number(t.dueAt || 0)) > EXPIRE_PENDING_MS) return false;
      return true;
    });
  }

  function createTask(opts) {
    opts = opts || {};
    var charId = String(opts.charId || '').trim();
    var dueAt = Number(opts.dueAt) || 0;
    if (!charId || !dueAt) return null;
    if (dueAt < nowMs() - EXPIRE_PENDING_MS) return null;

    var state = readState();
    var tasks = clean(state.tasks);
    var dedupeKey = String(opts.dedupeKey || '').trim();
    if (dedupeKey) {
      var existed = tasks.filter(function (t) {
        return t.charId === charId && t.dedupeKey === dedupeKey && t.status !== 'done' && t.status !== 'failed';
      })[0];
      if (existed) {
        existed.title = String(opts.title || existed.title || '').slice(0, 80);
        existed.reason = String(opts.reason || existed.reason || '').slice(0, 180);
        existed.dueAt = dueAt;
        existed.updatedAt = nowMs();
        writeState(tasks);
        return Object.assign({}, existed);
      }
    }

    var task = {
      id: uid(),
      charId: charId,
      kind: String(opts.kind || 'manual'),
      title: String(opts.title || '到点关心一下她').slice(0, 80),
      reason: String(opts.reason || '').slice(0, 180),
      dueAt: dueAt,
      status: 'pending',
      attempts: 0,
      dedupeKey: dedupeKey,
      createdAt: nowMs(),
      updatedAt: nowMs(),
      lastError: ''
    };
    tasks.push(task);
    writeState(tasks);
    return Object.assign({}, task);
  }

  function findTask(tasks, id) {
    for (var i = 0; i < tasks.length; i++) if (tasks[i].id === id) return tasks[i];
    return null;
  }

  function hasPending(charId) {
    var tasks = clean(readState().tasks);
    return tasks.some(function (t) {
      return t.charId === charId && (t.status === 'pending' || t.status === 'running');
    });
  }

  function claimDue(charId, at) {
    var now = Number(at) || nowMs();
    var tasks = clean(readState().tasks);
    var changed = false;
    tasks.forEach(function (t) {
      if (t.charId !== charId) return;
      if (t.status === 'running' && (now - (Number(t.updatedAt) || 0)) > STALE_RUNNING_MS) {
        t.status = 'pending';
        t.updatedAt = now;
        t.lastError = '上次执行中断，已重新排队';
        changed = true;
      }
    });

    var due = tasks.filter(function (t) {
      return t.charId === charId && t.status === 'pending' && Number(t.dueAt) <= now;
    }).sort(function (a, b) { return Number(a.dueAt) - Number(b.dueAt); });

    var picked = due[0] || null;
    if (picked) {
      picked.status = 'running';
      picked.attempts = (Number(picked.attempts) || 0) + 1;
      picked.updatedAt = now;
      changed = true;
    }
    if (changed) writeState(tasks);
    return picked ? Object.assign({}, picked) : null;
  }

  function completeTask(id) {
    var tasks = clean(readState().tasks);
    var t = findTask(tasks, id);
    if (!t) return false;
    t.status = 'done';
    t.completedAt = nowMs();
    t.updatedAt = nowMs();
    writeState(tasks);
    return true;
  }

  function failTask(id, error) {
    var tasks = clean(readState().tasks);
    var t = findTask(tasks, id);
    if (!t) return false;
    t.lastError = String(error && error.message || error || '未知错误').slice(0, 120);
    t.updatedAt = nowMs();
    if ((Number(t.attempts) || 0) >= 3) {
      t.status = 'failed';
    } else {
      t.status = 'pending';
      // 重试间隔：1 分钟后、5 分钟后，避免同一轮连续轰炸。
      t.dueAt = nowMs() + ((Number(t.attempts) || 1) >= 2 ? 5 * 60 * 1000 : 60 * 1000);
    }
    writeState(tasks);
    return true;
  }

  function nextForChar(charId) {
    var tasks = clean(readState().tasks);
    return tasks.filter(function (t) {
      return t.charId === charId && (t.status === 'pending' || t.status === 'running');
    }).sort(function (a, b) { return Number(a.dueAt) - Number(b.dueAt); })[0] || null;
  }

  function pendingCount(charId) {
    var tasks = clean(readState().tasks);
    return tasks.filter(function (t) {
      return t.charId === charId && (t.status === 'pending' || t.status === 'running');
    }).length;
  }

  function listForChar(charId) {
    var tasks = clean(readState().tasks);
    return tasks.filter(function (t) {
      return t.charId === charId && (t.status === 'pending' || t.status === 'running');
    }).sort(function (a, b) { return Number(a.dueAt) - Number(b.dueAt); }).map(function (t) {
      return Object.assign({}, t);
    });
  }

  function updateTask(id, patch) {
    var tasks = clean(readState().tasks);
    var t = findTask(tasks, id);
    if (!t) return false;
    patch = patch || {};
    if (patch.title != null) t.title = String(patch.title).slice(0, 80);
    if (patch.reason != null) t.reason = String(patch.reason).slice(0, 180);
    if (patch.dueAt != null) t.dueAt = Number(patch.dueAt) || t.dueAt;
    t.status = 'pending';
    t.attempts = 0;
    t.lastError = '';
    t.updatedAt = nowMs();
    writeState(tasks);
    return true;
  }

  function removeTask(id) {
    var tasks = clean(readState().tasks);
    var next = tasks.filter(function (t) { return t.id !== id; });
    writeState(next);
    return next.length !== tasks.length;
  }

  function toDateTimeLocalValue(ts) {
    var d = new Date(Number(ts) || nowMs());
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function formatDue(ts) {
    var d = new Date(Number(ts) || 0);
    var now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    var time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (sameDay) return time;
    var tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (d.getFullYear() === tomorrow.getFullYear() && d.getMonth() === tomorrow.getMonth() && d.getDate() === tomorrow.getDate()) {
      return '明天 ' + time;
    }
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + time;
  }

  // ------------------------------------------------------------------------
  // 从聊天里抓“未来有事”的由头：必须同时出现时间词和事件词，避免泛泛而谈。
  // ------------------------------------------------------------------------
  var EVENT_RULES = [
    { re: /考试|测验|笔试/, label: '考试', hour: 9, afterMin: 180 },
    { re: /面试/, label: '面试', hour: 14, afterMin: 150 },
    { re: /答辩/, label: '答辩', hour: 14, afterMin: 120 },
    { re: /开会|会议|例会/, label: '开会', hour: 10, afterMin: 120 },
    { re: /体检|看病|医院|复诊|挂号/, label: '看病', hour: 9, afterMin: 150 },
    { re: /加班/, label: '加班', hour: 19, afterMin: 180 },
    { re: /比赛|球赛/, label: '比赛', hour: 15, afterMin: 180 },
    { re: /演出|演唱会|话剧/, label: '演出', hour: 19, afterMin: 180 },
    { re: /约会|见面|约好/, label: '见面', hour: 18, afterMin: 180 },
    { re: /见客户|客户|提案/, label: '见客户', hour: 10, afterMin: 150 },
    { re: /汇报|路演/, label: '汇报', hour: 10, afterMin: 120 },
    { re: /出差/, label: '出差', hour: 8, afterMin: 240 },
    { re: /飞机|航班|登机/, label: '坐飞机', hour: 9, afterMin: 240 },
    { re: /高铁|火车|动车/, label: '坐车', hour: 9, afterMin: 180 },
    { re: /搬家/, label: '搬家', hour: 9, afterMin: 240 },
    { re: /生日/, label: '生日', hour: 12, afterMin: 0 },
    { re: /纪念日/, label: '纪念日', hour: 12, afterMin: 0 }
  ];

  function parseEvent(text) {
    for (var i = 0; i < EVENT_RULES.length; i++) {
      if (EVENT_RULES[i].re.test(text)) return EVENT_RULES[i];
    }
    return null;
  }

  function weekdayIndex(ch) {
    return ({ '日': 0, '天': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6 })[ch];
  }

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  function detectDate(text, now) {
    var base = null;
    var explicitHour = null;
    var explicitMin = 0;
    var timeWord = '';

    if (/大后天/.test(text)) { base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3); timeWord = 'day'; }
    else if (/后天/.test(text)) { base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2); timeWord = 'day'; }
    else if (/明天|明日/.test(text)) { base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1); timeWord = 'day'; }
    else if (/今晚|今天晚上|今夜/.test(text)) { base = startOfDay(now); timeWord = 'night'; }
    else if (/今天|今日/.test(text)) { base = startOfDay(now); timeWord = 'day'; }
    else if (/下午/.test(text)) { base = startOfDay(now); timeWord = 'afternoon'; }
    else if (/晚上|夜里/.test(text)) { base = startOfDay(now); timeWord = 'night'; }
    else if (/上午|早上|早晨/.test(text)) { base = startOfDay(now); timeWord = 'morning'; }
    else if (/中午|午饭/.test(text)) { base = startOfDay(now); timeWord = 'noon'; }

    if (/晚上|夜里|今晚/.test(text)) timeWord = 'night';
    else if (/下午/.test(text)) timeWord = 'afternoon';
    else if (/上午|早上|早晨/.test(text)) timeWord = 'morning';
    else if (/中午/.test(text)) timeWord = 'noon';

    var wm = text.match(/(?:周|星期|礼拜)([一二三四五六日天])/);
    if (!base && wm) {
      var target = weekdayIndex(wm[1]);
      if (typeof target === 'number') {
        var delta = (target - now.getDay() + 7) % 7;
        if (delta === 0) delta = 7;
        base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta);
        timeWord = 'day';
      }
    }

    var md = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*(?:日|号)?/);
    if (!base && md) {
      var month = parseInt(md[1], 10) - 1;
      var day = parseInt(md[2], 10);
      var candidate = new Date(now.getFullYear(), month, day);
      if (candidate < startOfDay(now)) candidate = new Date(now.getFullYear() + 1, month, day);
      base = candidate;
      timeWord = 'day';
    }

    var tm = text.match(/(\d{1,2})\s*(?:点|:|：)\s*(半|\d{1,2})?/);
    if (tm) {
      explicitHour = parseInt(tm[1], 10);
      var mm = tm[2];
      if (mm === '半') explicitMin = 30;
      else if (mm) explicitMin = parseInt(mm, 10) || 0;
      if (/下午|晚上|夜里/.test(text) && explicitHour < 12) explicitHour += 12;
      if (/中午/.test(text) && explicitHour < 11) explicitHour += 12;
    }

    if (!base) {
      if (explicitHour != null) {
        base = startOfDay(now);
        timeWord = 'explicit';
      } else if (timeWord === 'night') {
        base = startOfDay(now);
      } else {
        return null;
      }
    }
    return { base: base, explicitHour: explicitHour, explicitMin: explicitMin, timeWord: timeWord };
  }

  function eventStart(rule, dateInfo, now) {
    var hour = rule.hour;
    var minute = 0;
    if (dateInfo.explicitHour != null) {
      hour = Math.max(0, Math.min(23, dateInfo.explicitHour));
      minute = Math.max(0, Math.min(59, dateInfo.explicitMin));
    } else {
      if (dateInfo.timeWord === 'night') hour = Math.max(hour, 19);
      if (dateInfo.timeWord === 'afternoon') hour = 15;
      if (dateInfo.timeWord === 'morning') hour = 9;
      if (dateInfo.timeWord === 'noon') hour = 12;
    }
    return new Date(dateInfo.base.getFullYear(), dateInfo.base.getMonth(), dateInfo.base.getDate(), hour, minute);
  }

  function observeUserText(charId, text) {
    charId = String(charId || '').trim();
    text = String(text || '').replace(/\s+/g, ' ').trim();
    if (!charId || !text || text.length > 500) return null;
    var rule = parseEvent(text);
    if (!rule) return null;
    var info = detectDate(text, new Date());
    if (!info) return null;
    var start = eventStart(rule, info, new Date());
    if (isNaN(start.getTime())) return null;

    var due = start.getTime() + rule.afterMin * 60 * 1000;
    var now = nowMs();
    if (due < now) {
      // 事情已经过点了：如果就是今天，别装没发生，过一会儿问一句结果。
      if (ymd(start.getTime()) === ymd(now)) due = now + 10 * 60 * 1000;
      else return null;
    }
    if (due > now + 7 * 24 * 60 * 60 * 1000) return null;

    var snippet = text.length > 60 ? text.slice(0, 60) + '…' : text;
    var title = rule.label === '生日' || rule.label === '纪念日'
      ? '今天是' + rule.label + '，主动陪她过'
      : '问问她' + rule.label + '顺不顺利';
    return createTask({
      charId: charId,
      kind: 'chat-event',
      title: title,
      reason: '她之前说：' + snippet,
      dueAt: due,
      dedupeKey: 'chat:' + rule.label + ':' + ymd(due)
    });
  }

  // ------------------------------------------------------------------------
  // 日历里的生日 / 节日，自动记到小本子；与聊天由头共用同一套队列表。
  // ------------------------------------------------------------------------
  function ensureCalendarTasks(charId) {
    charId = String(charId || '').trim();
    if (!charId || typeof window.getCalendarContext !== 'function') return;
    var ctx;
    try { ctx = window.getCalendarContext(); } catch (e) { return; }
    if (!ctx) return;
    var now = new Date();

    (ctx.upcoming || []).forEach(function (item) {
      if (!item || !item.event || !item.phase) return;
      if (Number(item.phase.days) !== 1) return;
      var event = item.event;
      var due = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0, 0).getTime();
      var reason = '明天是' + event.name + '，她可能一个人过，也可能有安排。';
      createTask({
        charId: charId,
        kind: 'calendar-eve',
        title: '明天是' + event.name + '，问问她怎么过',
        reason: reason,
        dueAt: due < nowMs() ? nowMs() + 10 * 60 * 1000 : due,
        dedupeKey: 'calendar:eve:' + event.key + ':' + ymd(event.start && event.start.getTime ? event.start.getTime() : nowMs())
      });
    });

    (ctx.ongoing || []).forEach(function (item) {
      if (!item || !item.event) return;
      var event = item.event;
      var due = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 10, 0, 0).getTime();
      if (due < nowMs()) due = nowMs() + 10 * 60 * 1000;
      createTask({
        charId: charId,
        kind: 'calendar-day',
        title: '今天是' + event.name + '，主动陪她过',
        reason: '今天是她日历里的' + event.name + '，别装作不知道。',
        dueAt: due,
        dedupeKey: 'calendar:day:' + event.key + ':' + ymd(event.start && event.start.getTime ? event.start.getTime() : nowMs())
      });
    });
  }

  // ------------------------------------------------------------------------
  // 可视化小本子：设置页里的列表、添加、编辑、删除。
  // ------------------------------------------------------------------------
  var editingId = '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function toast(msg) {
    try {
      if (typeof window.showMiniToast === 'function') window.showMiniToast(msg);
    } catch (e) {}
  }

  function activeCharId() {
    try {
      if (typeof window.activeChatCharId === 'function') return window.activeChatCharId() || '';
    } catch (e) {}
    return '';
  }

  function renderPanel(force) {
    var box = document.getElementById('companion-task-panel');
    if (!box) return;
    if (!force && box.contains(document.activeElement)) return;
    var charId = activeCharId();
    if (!charId) {
      box.innerHTML = '<div style="background:var(--bg-surface);border-radius:14px;padding:16px;font-size:13px;color:var(--color-text-secondary);">先选一个角色，小本子才有主人。</div>';
      return;
    }

    var list = listForChar(charId);
    if (editingId && !list.some(function (t) { return t.id === editingId; })) editingId = '';
    var defaultWhen = toDateTimeLocalValue(nowMs() + 2 * 60 * 60 * 1000);
    var rows = list.length ? list.map(function (t) {
      var timeText = formatDue(t.dueAt);
      if (editingId === t.id) {
        return '<div style="padding:12px 0;border-bottom:1px solid var(--border-default);">' +
          '<input id="ct-edit-title" value="' + esc(t.title) + '" placeholder="这件事是什么" style="width:100%;box-sizing:border-box;height:34px;border:1px solid var(--border-default);border-radius:8px;padding:0 10px;font-size:14px;background:var(--bg-base);color:var(--text-primary);" />' +
          '<div style="display:flex;gap:6px;margin-top:8px;align-items:center;">' +
            '<input id="ct-edit-when" type="datetime-local" value="' + toDateTimeLocalValue(t.dueAt) + '" style="flex:1;min-width:0;height:34px;border:1px solid var(--border-default);border-radius:8px;padding:0 8px;font-size:13px;background:var(--bg-base);color:var(--text-primary);" />' +
            '<button type="button" data-ct-action="save" data-id="' + esc(t.id) + '" style="border:none;border-radius:8px;height:34px;padding:0 12px;font-size:13px;font-weight:600;background:var(--success-primary,#22c55e);color:#fff;">保存</button>' +
            '<button type="button" data-ct-action="cancel" style="border:1px solid var(--border-default);border-radius:8px;height:34px;padding:0 10px;font-size:13px;background:var(--bg-base);color:var(--text-secondary);">取消</button>' +
          '</div></div>';
      }
      return '<div style="display:flex;gap:10px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--border-default);">' +
        '<div style="flex:0 0 64px;font-size:12px;font-weight:600;color:var(--color-text-secondary);padding-top:2px;">' + esc(timeText) + '</div>' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:14px;font-weight:600;color:var(--text-primary);line-height:1.35;">' + esc(t.title) + '</div>' +
          (t.reason ? '<div style="font-size:11.5px;color:var(--color-text-secondary);line-height:1.4;margin-top:3px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">' + esc(t.reason) + '</div>' : '') +
        '</div>' +
        '<div style="display:flex;gap:4px;flex:0 0 auto;">' +
          '<button type="button" data-ct-action="edit" data-id="' + esc(t.id) + '" style="border:1px solid var(--border-default);border-radius:7px;background:var(--bg-base);color:var(--text-secondary);font-size:12px;padding:4px 8px;">改</button>' +
          '<button type="button" data-ct-action="delete" data-id="' + esc(t.id) + '" style="border:1px solid rgba(255,59,48,.25);border-radius:7px;background:rgba(255,59,48,.08);color:#ff3b30;font-size:12px;padding:4px 8px;">删</button>' +
        '</div></div>';
    }).join('') : '<div style="padding:14px 0;font-size:12.5px;color:var(--color-text-secondary);">还没有记下事。可以手动加一条，聊天里提到“明天面试 / 今晚演出 / 周五开会”也会自动记进来。</div>';

    box.innerHTML = '<div style="background:var(--bg-surface);border-radius:14px;padding:16px;box-shadow:0 1px 4px rgba(0,0,0,0.04);">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">' +
        '<div style="display:flex;align-items:center;gap:8px;font-size:16px;font-weight:700;color:var(--text-primary);"><span>📒</span><span>小本子</span></div>' +
        '<span style="font-size:11.5px;color:var(--color-text-secondary);">' + list.length + ' 条待办</span>' +
      '</div>' +
      '<div style="font-size:11.5px;color:var(--color-text-secondary);line-height:1.5;margin-top:4px;">记下“什么时候该主动找她”。到点后，主动消息会带着这件事，而不是空泛问候。</div>' +
      '<div style="margin-top:6px;">' + rows + '</div>' +
      '<div style="margin-top:12px;padding:10px;border-radius:10px;background:var(--bg-base);display:flex;flex-direction:column;gap:8px;">' +
        '<input id="ct-new-title" placeholder="例如：问她面试怎么样" style="width:100%;box-sizing:border-box;height:34px;border:1px solid var(--border-default);border-radius:8px;padding:0 10px;font-size:14px;background:var(--bg-surface);color:var(--text-primary);" />' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<input id="ct-new-when" type="datetime-local" value="' + defaultWhen + '" style="flex:1;min-width:0;height:34px;border:1px solid var(--border-default);border-radius:8px;padding:0 8px;font-size:13px;background:var(--bg-surface);color:var(--text-primary);" />' +
          '<button type="button" data-ct-action="add" style="border:none;border-radius:8px;height:34px;padding:0 14px;font-size:13px;font-weight:600;background:linear-gradient(135deg,#a855f7,#7c3aed);color:#fff;white-space:nowrap;">记下</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function bindPanelEvents() {
    if (window.__momCompanionPanelBound) return;
    window.__momCompanionPanelBound = true;
    document.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest('[data-ct-action]') : null;
      if (!el) return;
      var action = el.getAttribute('data-ct-action');
      var id = el.getAttribute('data-id') || '';
      var charId = activeCharId();
      if (!charId) return;
      if (action === 'add') {
        var titleEl = document.getElementById('ct-new-title');
        var whenEl = document.getElementById('ct-new-when');
        var title = titleEl ? String(titleEl.value || '').trim() : '';
        var due = whenEl ? new Date(whenEl.value).getTime() : 0;
        if (!title) { toast('先写一句要记的事'); if (titleEl) titleEl.focus(); return; }
        if (!due || isNaN(due)) { toast('选一个时间'); if (whenEl) whenEl.focus(); return; }
        createTask({ charId: charId, kind: 'manual', title: title, reason: '手动记到小本子', dueAt: due, dedupeKey: '' });
        toast('已记到小本子');
        renderPanel(true);
        return;
      }
      if (action === 'edit') { editingId = id; renderPanel(true); return; }
      if (action === 'cancel') { editingId = ''; renderPanel(true); return; }
      if (action === 'delete') {
        removeTask(id);
        if (editingId === id) editingId = '';
        toast('已删掉');
        renderPanel(true);
        return;
      }
      if (action === 'save') {
        var tEl = document.getElementById('ct-edit-title');
        var wEl = document.getElementById('ct-edit-when');
        var t = tEl ? String(tEl.value || '').trim() : '';
        var d = wEl ? new Date(wEl.value).getTime() : 0;
        if (!t) { toast('标题不能空着'); if (tEl) tEl.focus(); return; }
        if (!d || isNaN(d)) { toast('选一个时间'); if (wEl) wEl.focus(); return; }
        updateTask(id, { title: t, dueAt: d });
        editingId = '';
        toast('已改好');
        renderPanel(true);
      }
    });
  }

  function initPanel() {
    if (typeof document === 'undefined') return;
    bindPanelEvents();
    setTimeout(function () { renderPanel(); }, 1200);
    setInterval(function () { renderPanel(); }, 10000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) renderPanel();
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPanel);
    else initPanel();
  }

  window.MomoCompanionTasks = {
    createTask: createTask,
    hasPending: hasPending,
    claimDue: claimDue,
    completeTask: completeTask,
    failTask: failTask,
    nextForChar: nextForChar,
    pendingCount: pendingCount,
    listForChar: listForChar,
    updateTask: updateTask,
    removeTask: removeTask,
    renderPanel: renderPanel,
    formatDue: formatDue,
    toDateTimeLocalValue: toDateTimeLocalValue,
    observeUserText: observeUserText,
    ensureCalendarTasks: ensureCalendarTasks,
    _key: KEY
  };
})();
