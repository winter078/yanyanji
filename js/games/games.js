/* ============================================================
   小手机 · 游戏中心
   单机游戏：用户 vs AI 角色，不联机、不开房间。
   第一版只开放「你说我猜」；其余先占位，不放进可点击流程。
   ============================================================ */
(function () {
  'use strict';

  var GAME_ORDER = ['wordguess', 'drawguess', 'mystery', 'go', 'werewolf'];

  var GAME_DEFS = {
    wordguess: {
      id: 'wordguess',
      name: '你说我猜',
      short: '你描述，TA 来猜',
      desc: '你看到词，用描述让 TA 猜。五个词，看你们能猜中几个。',
      playable: true
    },
    drawguess: {
      id: 'drawguess',
      name: '你画我猜',
      short: '你画，TA 来猜',
      desc: '在画板上画出来，让 TA 猜。',
      playable: false
    },
    mystery: {
      id: 'mystery',
      name: '推理游戏',
      short: 'AI 当主持人',
      desc: '一个藏起来的真相，你来提问，TA 只回答是、不是、无关。',
      playable: false
    },
    go: {
      id: 'go',
      name: '围棋',
      short: '九路棋盘',
      desc: '和 TA 下一盘九路围棋。',
      playable: false
    },
    werewolf: {
      id: 'werewolf',
      name: '狼人杀',
      short: 'AI 补位',
      desc: '你一张身份牌，其余位置由 TA 们补上。',
      playable: false
    }
  };

  var ICONS = {
    wordguess: '<path d="M5.2 6.8h13.6a2.1 2.1 0 0 1 2.1 2.1v6.5a2.1 2.1 0 0 1-2.1 2.1H10l-4.1 3v-3H5.2A2.1 2.1 0 0 1 3.1 16V8.9A2.1 2.1 0 0 1 5.2 6.8Z"/><path d="M7.8 10.7h8.4M7.8 13.3h5.2"/>',
    drawguess: '<path d="M4.6 5.5h14.8v9.2H4.6z"/><path d="M4.6 18.3h4.3l2.1-3.6H4.6z"/><path d="M15.3 3.1l3.1 3.1-7.7 7.7-4 .9.9-4z"/>',
    mystery: '<circle cx="10.2" cy="10.2" r="5.8"/><path d="M14.5 14.5l4.7 4.7"/><path d="M8.2 8.2c0-1.3 1-2.3 2.3-2.3 1.2 0 2.2 1 2.2 2.2 0 1.6-2 1.5-2 3"/>',
    go: '<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="2.2"/><path d="M8.2 4.6v14.8M12 4.6v14.8M15.8 4.6v14.8M4.6 8.2h14.8M4.6 12h14.8M4.6 15.8h14.8"/><circle cx="8.2" cy="8.2" r="1.35" fill="currentColor" stroke="none"/><circle cx="15.8" cy="15.8" r="1.35" fill="currentColor" stroke="none"/>',
    werewolf: '<path d="M4.2 9.2l2.6-4.8 3 2.3h4.4l3-2.3 2.6 4.8v4.2a6.9 6.9 0 0 1-6.9 6.9h-1.8A6.9 6.9 0 0 1 4.2 13.4z"/><path d="M8.7 12.3h.01M15.3 12.3h.01M9.4 15.6c1.7 1.1 3.5 1.1 5.2 0"/>'
  };

  var RECENT_KEY = 'momo_game_recent_chars_v1';
  var RECORD_KEY = 'momo_game_records_v1';
  var ROUND_TOTAL = 5;
  var ROUND_MS = 75 * 1000;
  var WORDS = [
    ['苹果', '一种水果'], ['西瓜', '夏天常吃的水果'], ['香蕉', '一种黄色水果'],
    ['猫', '一种会喵喵叫的动物'], ['狗', '人类常养的动物'], ['长颈鹿', '脖子很长的动物'],
    ['大象', '鼻子很长的动物'], ['熊猫', '黑白相间的国宝'], ['雨伞', '下雨天会用到'],
    ['眼镜', '戴在眼睛前面'], ['手机', '每天拿在手里的东西'], ['电脑', '有键盘和屏幕'],
    ['冰箱', '家里存放食物的地方'], ['洗衣机', '用来洗衣服'], ['空调', '夏天会开的电器'],
    ['沙发', '客厅里坐的东西'], ['枕头', '睡觉时垫在头下'], ['牙刷', '刷牙用的'],
    ['面包', '早餐常见'], ['火锅', '一群人围着煮'], ['饺子', '过年常吃'],
    ['冰淇淋', '很凉很甜'], ['奶茶', '年轻人爱喝的饮料'], ['咖啡', '提神的饮料'],
    ['太阳', '白天挂在天上'], ['月亮', '晚上会出来'], ['彩虹', '雨后出现的七种颜色'],
    ['雪', '冬天会从天上落下'], ['风', '看不见，吹在脸上'], ['影子', '光下面跟着你'],
    ['医生', '在医院工作'], ['老师', '在学校上课'], ['司机', '开车的人'],
    ['警察', '抓坏人的人'], ['消防员', '灭火的人'], ['快递员', '送包裹的人'],
    ['唱歌', '用声音表演'], ['跳舞', '跟着音乐动身体'], ['跑步', '双脚快速前进'],
    ['游泳', '在水里前进'], ['拍照', '按下快门'], ['看书', '一页一页读'],
    ['看电影', '坐在屏幕前看故事'], ['坐地铁', '在城市下面穿行'], ['等红灯', '停下来等信号']
  ];

  var state = {
    view: 'hub',
    gameId: '',
    charId: '',
    context: 'desktop',
    invited: false,
    chars: [],
    game: null,
    abort: null,
    toastTimer: null
  };

  function root() {
    return document.getElementById('games-root');
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getChars() {
    try {
      var list = (typeof window.getCharacters === 'function') ? window.getCharacters() : [];
      return Array.isArray(list) ? list.filter(function (c) { return c && c.id && !c.deleted; }) : [];
    } catch (e) {
      return [];
    }
  }

  function getChar(id) {
    if (!id) return null;
    var list = getChars();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    try {
      if (typeof window.findCharacterById === 'function') {
        var c = window.findCharacterById(id);
        if (c) return c;
      }
    } catch (e) {}
    return null;
  }

  function charName(c) {
    return (c && (c.name || c.remark || c.nickname)) || '角色';
  }

  function avatarHtml(c, cls) {
    var name = charName(c);
    var url = c && (c.avatar || c.avatarUrl || '');
    if (url) {
      return '<div class="' + cls + '"><img src="' + esc(url) + '" alt="' + esc(name) + '" loading="lazy" decoding="async"></div>';
    }
    return '<div class="' + cls + '">' + esc(name.slice(0, 1) || '角') + '</div>';
  }

  function gameIcon(id) {
    var path = ICONS[id] || ICONS.wordguess;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      var v = raw ? JSON.parse(raw) : fallback;
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function recentIds() {
    var list = readJSON(RECENT_KEY, []);
    return Array.isArray(list) ? list.filter(function (x) { return typeof x === 'string'; }) : [];
  }

  function rememberChar(id) {
    if (!id) return;
    var list = recentIds().filter(function (x) { return x !== id; });
    list.unshift(id);
    writeJSON(RECENT_KEY, list.slice(0, 8));
  }

  function records() {
    var list = readJSON(RECORD_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function saveRecord(score) {
    var list = records();
    list.unshift({
      gameId: 'wordguess',
      charId: state.charId,
      score: score,
      total: ROUND_TOTAL,
      at: Date.now()
    });
    writeJSON(RECORD_KEY, list.slice(0, 30));
  }

  function lastRecord() {
    var list = records();
    return list.length ? list[0] : null;
  }

  function sortedChars() {
    var list = getChars().slice();
    var recent = recentIds();
    list.sort(function (a, b) {
      var ai = recent.indexOf(a.id);
      var bi = recent.indexOf(b.id);
      if (ai < 0 && bi < 0) return 0;
      if (ai < 0) return 1;
      if (bi < 0) return -1;
      return ai - bi;
    });
    return list;
  }

  function showToast(text) {
    var r = root();
    if (!r) return;
    var el = r.querySelector('.games-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'games-toast';
      r.appendChild(el);
    }
    el.textContent = String(text || '');
    el.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  function renderHub() {
    var r = root();
    if (!r) return;
    state.view = 'hub';
    state.gameId = '';
    stopGame(true);
    var active = GAME_DEFS.wordguess;
    var rec = lastRecord();
    var recChar = rec ? getChar(rec.charId) : null;
    var recentLine = rec && recChar
      ? '上次和 ' + esc(charName(recChar)) + ' 玩，猜中 ' + esc(rec.score) + '/' + esc(rec.total)
      : '';

    var nextHtml = GAME_ORDER.slice(1).map(function (id) {
      var g = GAME_DEFS[id];
      return '<div class="games-upnext-item">' +
        '<div class="games-upnext-icon">' + gameIcon(id) + '</div>' +
        '<div><div class="games-upnext-name">' + esc(g.name) + '</div>' +
        '<div class="games-upnext-state">' + esc(g.short) + ' · 制作中</div></div>' +
        '</div>';
    }).join('');

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.close()" aria-label="返回桌面">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">游戏</div><div class="games-sub">和角色玩一局，不用联机</div></div>' +
      '</header>' +
      '<div class="games-body">' +
        '<div class="games-hero"><h1>和角色，<br>来一局</h1><p>选一个游戏，进去再选角色。每一局都只在这台手机上。</p></div>' +
        '<div class="games-section-label">现在能玩</div>' +
        '<div class="games-card" data-game="' + esc(active.id) + '">' +
          '<div class="games-card-icon">' + gameIcon(active.id) + '</div>' +
          '<div class="games-card-main">' +
            '<div class="games-card-name">' + esc(active.name) + '<span class="games-card-badge on">可以玩</span></div>' +
            '<div class="games-card-desc">' + esc(active.desc) + '</div>' +
            '<div class="games-card-foot"><span>' + esc(active.short) + '</span></div>' +
          '</div>' +
          '<div class="games-card-play"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 5.5l10 6.5-10 6.5z"/></svg></div>' +
        '</div>' +
        (recentLine ? '<div class="games-recent-line">' + recentLine + '</div>' : '') +
        '<div class="games-section-label">接下来</div>' +
        '<div class="games-upnext">' + nextHtml + '</div>' +
      '</div>';

    var card = r.querySelector('.games-card[data-game]');
    if (card) {
      card.addEventListener('click', function () {
        var id = card.getAttribute('data-game');
        if (!GAME_DEFS[id] || !GAME_DEFS[id].playable) {
          showToast('这个还在做');
          return;
        }
        state.gameId = id;
        state.invited = state.context === 'chat' || state.context === 'invite';
        renderPrep();
      });
    }
  }

  function renderPrep() {
    var r = root();
    if (!r) return;
    var g = GAME_DEFS[state.gameId];
    if (!g || !g.playable) { renderHub(); return; }
    state.view = 'prep';
    stopGame(true);

    state.chars = sortedChars();
    if (!state.charId || !getChar(state.charId)) {
      state.charId = state.chars.length ? state.chars[0].id : '';
    }
    var selected = getChar(state.charId);
    var hasAI = !!(resolveGameApi().apiKey);
    var invited = !!state.invited && !!selected;
    var recent = recentIds();

    var rolesHtml = state.chars.map(function (c) {
      var on = c.id === state.charId;
      return '<div class="games-role' + (on ? ' selected' : '') + '" data-char="' + esc(c.id) + '">' +
        avatarHtml(c, 'games-role-ava') +
        '<div class="games-role-main"><div class="games-role-name">' + esc(charName(c)) + '</div>' +
        '<div class="games-role-tag">' + esc(c.tag || c.intro || '和 TA 玩一局') + '</div></div>' +
        '<div class="games-role-check">' + (on ? '✓' : '') + '</div>' +
      '</div>';
    }).join('');

    if (!rolesHtml) {
      rolesHtml = '<div class="games-empty">还没有角色。<br>先去微信里加一个角色，再回来玩。</div>';
    }

    var inviteHtml = invited
      ? '<div class="games-invite">' + avatarHtml(selected, 'games-invite-ava') +
          '<div style="flex:1;min-width:0"><div class="games-invite-title">' + esc(charName(selected)) + ' 想和你玩一局</div>' +
          '<div class="games-invite-desc">「' + esc(g.name) + '」已经准备好了，点开始就算接受邀请。</div></div></div>'
      : '';

    var startText = invited ? '接受邀请，开始' : '开始游戏';
    var canStart = !!state.charId && state.chars.length > 0;
    var secondary = state.context === 'desktop'
      ? '<button class="games-secondary" type="button" id="games-invite-btn">让 TA 发邀请到聊天</button>'
      : '';

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">' + esc(g.name) + '</div><div class="games-sub">选择角色，准备开局</div></div>' +
      '</header>' +
      '<div class="games-prep">' +
        '<div class="games-prep-body">' +
          inviteHtml +
          '<div class="games-prep-title">和谁玩？</div>' +
          '<div class="games-prep-desc">' + esc(g.desc) + '</div>' +
          '<div class="games-roles">' + rolesHtml + '</div>' +
          '<div class="games-recent-line">' + (hasAI ? '开局后由 TA 来猜，词只有你看得到。' : '还没配置模型 API，开始后会提示你去设置里填 Key。') + '</div>' +
        '</div>' +
        '<div class="games-footer">' +
          '<button class="games-primary" type="button" id="games-start-btn"' + (canStart ? '' : ' disabled') + '>' + esc(startText) + '</button>' +
          secondary +
        '</div>' +
      '</div>';

    r.querySelectorAll('.games-role').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-char');
        if (!id || id === state.charId) return;
        state.charId = id;
        // 换人就不再是原来那个角色的邀请，避免横幅写着新角色“想和你玩”
        state.invited = false;
        renderPrep();
      });
    });

    var startBtn = r.querySelector('#games-start-btn');
    if (startBtn) startBtn.addEventListener('click', function () { startGame(); });

    var inviteBtn = r.querySelector('#games-invite-btn');
    if (inviteBtn) inviteBtn.addEventListener('click', sendInviteToChat);
  }

  function startGame() {
    var c = getChar(state.charId);
    if (!c) { showToast('先选一个角色'); return; }
    rememberChar(c.id);
    state.game = {
      score: 0,
      round: 0,
      total: ROUND_TOTAL,
      word: '',
      hint: '',
      used: [],
      log: [],
      attempts: 0,
      thinking: false,
      roundOver: false,
      finished: false,
      deadline: 0,
      timerId: null,
      nextId: null
    };
    state.view = 'playing';
    renderPlaying();
    nextRound();
  }

  function renderPlaying() {
    var r = root();
    if (!r) return;
    var c = getChar(state.charId);
    if (!c) { renderPrep(); return; }
    var g = GAME_DEFS[state.gameId] || GAME_DEFS.wordguess;

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">' + esc(g.name) + '</div><div class="games-sub">' + esc(g.short) + '</div></div>' +
      '</header>' +
      '<div class="games-play">' +
        '<div class="games-play-head">' +
          avatarHtml(c, 'games-status-ava') +
          '<div class="games-status-main"><div class="games-status-name">' + esc(charName(c)) + '</div>' +
          '<div class="games-status-sub" id="gw-round-sub">第 1 / ' + ROUND_TOTAL + ' 个词</div></div>' +
          '<div class="games-status-score"><div class="games-score-num" id="gw-score">0</div><div class="games-score-label">猜中</div></div>' +
        '</div>' +
        '<div class="games-timer-row">' +
          '<div class="games-timer-bar"><div class="games-timer-fill" id="gw-timer-fill"></div></div>' +
          '<div class="games-timer-text" id="gw-timer-text">01:15</div>' +
        '</div>' +
        '<div class="games-secret">' +
          '<div class="games-secret-label">你要描述的词 · 只有你看得到</div>' +
          '<div class="games-secret-word" id="gw-secret-word">—</div>' +
          '<div class="games-secret-hint" id="gw-secret-hint">别直接说出这个词，用描述让 TA 猜。</div>' +
        '</div>' +
        '<div class="games-log" id="gw-log"></div>' +
        '<div class="games-skip-row"><button class="games-skip" type="button" id="gw-skip">跳过这个词</button></div>' +
        '<div class="games-inputbar">' +
          '<input class="games-input" id="gw-input" type="text" autocomplete="off" placeholder="描述给 TA 听…">' +
          '<button class="games-send" type="button" id="gw-send">发送</button>' +
        '</div>' +
      '</div>';

    state.dom = {
      log: r.querySelector('#gw-log'),
      secretWord: r.querySelector('#gw-secret-word'),
      secretHint: r.querySelector('#gw-secret-hint'),
      timerFill: r.querySelector('#gw-timer-fill'),
      timerText: r.querySelector('#gw-timer-text'),
      score: r.querySelector('#gw-score'),
      roundSub: r.querySelector('#gw-round-sub'),
      input: r.querySelector('#gw-input'),
      send: r.querySelector('#gw-send'),
      skip: r.querySelector('#gw-skip')
    };

    state.dom.send.addEventListener('click', submitClue);
    state.dom.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitClue();
      }
    });
    state.dom.skip.addEventListener('click', function () { loseRound('你跳过了这个词'); });
  }

  function restorePlayingDom() {
    var game = state.game;
    if (!game) return;
    renderPlaying();
    if (!state.dom) return;
    state.dom.secretWord.textContent = game.word || '—';
    state.dom.secretHint.textContent = game.hint ? '提示：' + game.hint + '。别直接说出这个词。' : '别直接说出这个词，用描述让 TA 猜。';
    state.dom.roundSub.textContent = '第 ' + Math.max(1, game.round) + ' / ' + game.total + ' 个词';
    state.dom.score.textContent = String(game.score);
    (game.log || []).forEach(function (m) { addLog(m.role, m.text); });
    if (game.thinking) typingBubble();
    if (game.roundOver || game.finished) {
      state.dom.input.disabled = true;
      state.dom.send.disabled = true;
      if (state.dom.timerText) state.dom.timerText.textContent = '00:00';
      if (state.dom.timerFill) state.dom.timerFill.style.width = '0%';
    } else {
      state.dom.input.disabled = false;
      state.dom.send.disabled = false;
      startTimer();
    }
  }

  function nextRound() {
    var game = state.game;
    if (!game || game.finished) return;
    clearTimeout(game.nextId);
    game.nextId = null;
    game.round++;
    if (game.round > game.total) { finishGame(); return; }
    game.roundOver = false;
    game.thinking = false;
    game.attempts = 0;
    var pair = pickWord(game.used);
    game.word = pair[0];
    game.hint = pair[1];
    game.used.push(pair[0]);
    game.deadline = Date.now() + ROUND_MS;

    if (state.dom) {
      state.dom.secretWord.textContent = game.word;
      state.dom.secretHint.textContent = '提示：' + game.hint + '。别直接说出这个词。';
      state.dom.roundSub.textContent = '第 ' + game.round + ' / ' + game.total + ' 个词';
      state.dom.input.disabled = false;
      state.dom.send.disabled = false;
      state.dom.input.value = '';
      state.dom.score.textContent = String(game.score);
    }
    addSystem('第 ' + game.round + ' 个词，开始描述');
    startTimer();
    // 不自动 focus 输入框，避免一开局手机键盘弹起、页面高度跟着跳
  }

  function pickWord(used) {
    var pool = WORDS.filter(function (p) { return used.indexOf(p[0]) < 0; });
    if (!pool.length) pool = WORDS;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function startTimer() {
    var game = state.game;
    if (!game) return;
    clearInterval(game.timerId);
    tickTimer();
    game.timerId = setInterval(tickTimer, 250);
  }

  function stopTimer() {
    if (state.game) {
      clearInterval(state.game.timerId);
      state.game.timerId = null;
    }
  }

  function tickTimer() {
    var game = state.game;
    if (!game || state.view !== 'playing' || game.finished || game.roundOver) return;
    var left = Math.max(0, game.deadline - Date.now());
    var ratio = Math.max(0, Math.min(1, left / ROUND_MS));
    if (state.dom && state.dom.timerFill) state.dom.timerFill.style.width = (ratio * 100).toFixed(1) + '%';
    var sec = Math.ceil(left / 1000);
    if (state.dom && state.dom.timerText) {
      state.dom.timerText.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      state.dom.timerText.classList.toggle('low', left <= 15000);
    }
    if (state.dom && state.dom.timerFill) state.dom.timerFill.classList.toggle('low', left <= 15000);
    if (left <= 0) loseRound('时间到');
  }

  function addLog(role, text, extraClass) {
    var game = state.game;
    if (!game) return;
    var log = state.dom && state.dom.log;
    if (!log) return;
    var el = document.createElement('div');
    el.className = 'gw-bubble' + (role === 'user' ? ' user' : role === 'assistant' ? ' guess' : ' system') + (extraClass ? ' ' + extraClass : '');
    el.textContent = String(text || '');
    log.appendChild(el);
    while (log.children.length > 40) log.removeChild(log.firstElementChild);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  function addSystem(text) {
    if (state.game) state.game.log.push({ role: 'system', text: text });
    addLog('system', text);
  }

  function submitClue() {
    var game = state.game;
    if (!game || state.view !== 'playing' || game.finished || game.roundOver) return;
    if (!state.dom || !state.dom.input) return;
    var text = String(state.dom.input.value || '').trim();
    if (!text) return;
    if (game.thinking) {
      showToast('TA 还在想上一个词');
      return;
    }
    state.dom.input.value = '';
    game.attempts++;
    game.log.push({ role: 'user', text: text });
    addLog('user', text);
    askGuess();
  }

  function typingBubble() {
    var log = state.dom && state.dom.log;
    if (!log) return;
    var el = document.createElement('div');
    el.className = 'gw-bubble typing';
    el.id = 'gw-typing';
    el.textContent = 'TA 正在想…';
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  }

  function removeTyping() {
    var el = document.getElementById('gw-typing');
    if (el) el.remove();
  }

  function buildPromptMessages() {
    var game = state.game;
    var c = getChar(state.charId);
    var name = charName(c);
    var prev = game.log.filter(function (m) { return m.role === 'assistant'; }).slice(-6).map(function (m) { return m.text; });
    var system = '你在和用户玩「你说我猜」。用户看得到一个词，会用描述让你猜；你看不到那个词，只能根据用户的描述猜一个中文词或短语。' +
      '规则：只输出一个词或短语，不要解释，不要提问，不要写“我猜是”，不要重复已经猜过的词；实在猜不出就输出“不知道”。' +
      (prev.length ? '你已经猜过：' + prev.join('、') + '。' : '') +
      '你是「' + name + '」，可以有一点自己的说话习惯，但最终只输出猜的词。';
    var messages = [{ role: 'system', content: system }];
    var recent = game.log.filter(function (m) { return m.role === 'user' || m.role === 'assistant'; }).slice(-8);
    recent.forEach(function (m) {
      messages.push({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 160) });
    });
    messages.push({ role: 'user', content: '请根据上面的描述，再猜一个词。只输出词。' });
    return messages;
  }

  async function askGuess() {
    var game = state.game;
    if (!game || game.roundOver || game.finished) return;
    var api = resolveGameApi();
    if (!api.apiKey) {
      addSystem('游戏还没接上模型，先去「设置 → API 与模型 → 功能路由」里给游戏选线路或填 Key。');
      return;
    }
    game.thinking = true;
    if (state.dom) state.dom.send.disabled = true;
    typingBubble();
    var ctrl = new AbortController();
    state.abort = ctrl;
    var timeout = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 45000);
    try {
      var text = await callModel(buildPromptMessages(), 0.55, ctrl.signal);
      clearTimeout(timeout);
      if (state.abort === ctrl) state.abort = null;
      removeTyping();
      if (!game || game.roundOver || game.finished) return;
      game.thinking = false;
      if (state.dom) state.dom.send.disabled = false;
      var guess = parseGuess(text);
      if (!guess) guess = '不知道';
      game.log.push({ role: 'assistant', text: guess });
      addLog('assistant', guess);
      if (isCorrect(guess, game.word)) {
        winRound();
      }
    } catch (e) {
      clearTimeout(timeout);
      if (state.abort === ctrl) state.abort = null;
      removeTyping();
      if (!game || game.roundOver || game.finished) return;
      game.thinking = false;
      if (state.dom) state.dom.send.disabled = false;
      var msg = e && e.name === 'AbortError' ? 'TA 想了太久，没接上话' : ('TA 没接上话：' + (e && e.message ? e.message : '网络错误'));
      addSystem(msg + '，再描述一次试试。');
    }
  }

  function resolveGameApi() {
    var fallback = window.appData || {};
    try {
      if (window.ApiPresets && typeof window.ApiPresets.resolve === 'function') {
        var route = window.ApiPresets.resolve('game');
        if (route && (route.source === 'route' || route.apiKey)) {
          return {
            apiBase: route.baseUrl || '',
            apiKey: route.apiKey || '',
            model: route.model || 'deepseek-chat'
          };
        }
      }
    } catch (e) {}
    return {
      apiBase: fallback.apiBase || '',
      apiKey: fallback.apiKey || '',
      model: fallback.model || 'deepseek-chat'
    };
  }

  function resolveGameImageApi() {
    var game = resolveGameApi();
    try {
      if (window.ApiPresets && typeof window.ApiPresets.resolve === 'function') {
        var route = window.ApiPresets.resolve('gameImage');
        if (route && route.source !== 'missing') {
          return {
            apiBase: route.baseUrl || game.apiBase || '',
            apiKey: route.apiKey || '',
            model: (route.model || '').trim()
          };
        }
      }
    } catch (e) {}
    return { apiBase: game.apiBase || '', apiKey: game.apiKey || '', model: '' };
  }

  function gameImageEndpoint(baseUrl) {
    var base = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (!base) return '';
    if (/\/images\/generations$/i.test(base)) return base;
    if (/\/chat\/completions$/i.test(base)) return base.replace(/\/chat\/completions$/i, '/images/generations');
    return base + '/images/generations';
  }

  async function generateGameImage(word, signal) {
    var api = resolveGameImageApi();
    if (!api.apiKey) throw new Error('游戏生图还没有 Key：先给游戏线路配好 Key');
    if (!api.model) throw new Error('游戏生图还没有模型：去「设置 → API 与模型 → 功能路由 → 游戏生图」填写生图模型');
    var endpoint = gameImageEndpoint(api.apiBase);
    if (!endpoint) throw new Error('游戏生图还没有接口地址');
    var prompt = '白底，黑色简笔线条，只画「' + String(word || '') + '」，不要写任何文字，不要上色，主体居中，画面简单，像手绘猜词卡片。';
    var resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + api.apiKey
      },
      body: JSON.stringify({
        model: api.model,
        prompt: prompt,
        n: 1,
        size: '1024x1024',
        response_format: 'b64_json'
      }),
      signal: signal
    });
    if (!resp.ok) {
      var errText = await resp.text().catch(function () { return ''; });
      throw new Error('生图接口异常 ' + resp.status + (errText ? '：' + errText.slice(0, 120) : ''));
    }
    var data = await resp.json();
    var item = data && data.data && data.data[0];
    if (!item) throw new Error('生图接口没有返回图片数据');
    if (item.b64_json) {
      var b64 = String(item.b64_json);
      return b64.indexOf('data:') === 0 ? b64 : 'data:image/png;base64,' + b64;
    }
    if (item.url) return String(item.url);
    throw new Error('生图接口返回了无法识别的图片字段');
  }

  async function callModel(messages, temperature, signal) {
    var a = resolveGameApi();
    var base = String(a.apiBase || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('还没有配置接口地址');
    if (!/\/chat\/completions$/.test(base)) base += '/chat/completions';
    var resp = await fetch(base, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + a.apiKey
      },
      body: JSON.stringify({
        model: a.model || 'deepseek-chat',
        messages: messages,
        temperature: temperature == null ? 0.6 : temperature,
        max_tokens: 24
      }),
      signal: signal
    });
    if (!resp.ok) throw new Error('接口异常 ' + resp.status);
    var data = await resp.json();
    var txt = data && data.choices && data.choices[0] && data.choices[0].message
      ? String(data.choices[0].message.content || '') : '';
    if (!txt) throw new Error('模型没有返回内容');
    return txt.trim();
  }

  function parseGuess(text) {
    var s = String(text || '').trim();
    var lines = s.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (lines.length) s = lines[lines.length - 1];
    s = s.replace(/^["'“”「『]+|["'“”」』]+$/g, '').trim();
    s = s.replace(/^(?:我猜(?:是|可能|应该)?|答案(?:是|应该)?|应该是|猜是|是)\s*[:：]?\s*/i, '').trim();
    s = s.replace(/[。！？!?，,：:；;、\s]/g, '');
    if (s.length > 18) s = s.slice(0, 18);
    return s;
  }

  function normWord(s) {
    return String(s || '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').toLowerCase();
  }

  function isCorrect(guess, target) {
    var g = normWord(guess);
    var t = normWord(target);
    if (!g || !t) return false;
    if (g === t) return true;
    if (g.indexOf(t) >= 0 && g.length <= t.length + 3) return true;
    if (t.indexOf(g) >= 0 && g.length >= 2 && t.length <= g.length + 3) return true;
    return false;
  }

  function winRound() {
    var game = state.game;
    if (!game || game.roundOver) return;
    game.roundOver = true;
    game.score++;
    if (state.dom) state.dom.score.textContent = String(game.score);
    stopTimer();
    addSystem('猜对了！答案是「' + game.word + '」');
    if (state.dom) {
      state.dom.input.disabled = true;
      state.dom.send.disabled = true;
    }
    game.nextId = setTimeout(nextRound, 1300);
  }

  function loseRound(reason) {
    var game = state.game;
    if (!game || game.roundOver || game.finished) return;
    game.roundOver = true;
    stopTimer();
    removeTyping();
    if (state.abort) { try { state.abort.abort(); } catch (e) {} state.abort = null; }
    game.thinking = false;
    addSystem((reason || '时间到') + '，答案是「' + game.word + '」');
    if (state.dom) {
      state.dom.input.disabled = true;
      state.dom.send.disabled = true;
    }
    game.nextId = setTimeout(nextRound, 1500);
  }

  function finishGame() {
    var game = state.game;
    if (!game) return;
    game.finished = true;
    state.view = 'result';
    stopTimer();
    // 收尾时把还在路上的猜词请求掐掉，避免结算后又冒出旧气泡
    if (state.abort) { try { state.abort.abort(); } catch (e) {} state.abort = null; }
    if (state.dom) { if (state.dom.send) state.dom.send.disabled = false; }
    saveRecord(game.score);
    renderResult();
  }

  function renderResult() {
    var r = root();
    if (!r) return;
    var game = state.game;
    if (!game) { renderHub(); return; }
    var c = getChar(state.charId);
    var name = charName(c);
    var score = game.score;
    var text = score >= 5 ? '五个全中。TA 今天状态很好。'
      : score >= 3 ? '猜中 ' + score + ' 个，配合已经不错了。'
      : score >= 1 ? '猜中 ' + score + ' 个，下次再给 TA 一点提示。'
      : '一个都没中。TA 可能在想别的，换个角色再来一局。';

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">这一局</div><div class="games-sub">' + esc(name) + ' · 你说我猜</div></div>' +
      '</header>' +
      '<div class="games-result">' +
        avatarHtml(c, 'games-result-ava') +
        '<div class="games-result-kicker">' + esc(name) + ' 猜中了</div>' +
        '<div class="games-result-score">' + esc(score) + '<span> / ' + esc(game.total) + '</span></div>' +
        '<div class="games-result-text">' + esc(text) + '</div>' +
        '<div class="games-result-actions">' +
          '<button class="games-primary" type="button" onclick="GamesApp.restart()">再来一局</button>' +
          '<button class="games-secondary" type="button" onclick="GamesApp.changeChar()">换个角色</button>' +
          '<button class="games-secondary" type="button" onclick="GamesApp.exitToHub()">回游戏列表</button>' +
        '</div>' +
      '</div>';
  }

  function stopGame(full) {
    if (state.game) {
      clearInterval(state.game.timerId);
      clearTimeout(state.game.nextId);
      state.game.timerId = null;
      state.game.nextId = null;
    }
    if (state.abort) { try { state.abort.abort(); } catch (e) {} state.abort = null; }
    if (full) state.game = null;
    var typing = document.getElementById('gw-typing');
    if (typing) typing.remove();
  }

  function exitToHub() {
    stopGame(true);
    state.view = 'hub';
    state.gameId = '';
    state.invited = false;
    renderHub();
  }

  function close() {
    stopGame(true);
    state.view = 'hub';
    state.gameId = '';
    state.invited = false;
    if (typeof window.openPage === 'function') window.openPage('page-home');
  }

  function open(opts) {
    opts = opts || {};
    state.context = opts.context || (opts.charId ? 'chat' : 'desktop');
    state.charId = opts.charId || '';
    // 只有对方真的发了邀请卡才显示“想和你玩”；从聊天页快捷入口进来只是预选当前角色
    state.invited = !!opts.invite;
    state.view = opts.gameId && GAME_DEFS[opts.gameId] && GAME_DEFS[opts.gameId].playable ? 'prep' : 'hub';
    state.gameId = state.view === 'prep' ? opts.gameId : '';
    if (typeof window.openPage === 'function') window.openPage('page-games');
    if (state.view === 'prep') renderPrep();
    else renderHub();
  }

  function openFromChat() {
    var c = null;
    try { c = window.getActiveCharacter ? window.getActiveCharacter() : null; } catch (e) {}
    open({ charId: c && c.id ? c.id : '', context: 'chat' });
  }

  function sendInviteToChat() {
    var g = GAME_DEFS[state.gameId];
    var c = getChar(state.charId);
    if (!g || !c) { showToast('先选一个角色'); return; }
    if (typeof window.pushGameInviteCard !== 'function') {
      showToast('聊天还没准备好，稍后再试');
      return;
    }
    try { if (window.setActiveCharacter) window.setActiveCharacter(c.id); } catch (e) {}
    try {
      window.pushGameInviteCard(c.id, g.id, g.name, charName(c));
    } catch (e) {
      showToast('邀请没发出去');
      return;
    }
    showToast('已发到聊天，去微信里点接受');
    setTimeout(function () {
      try {
        if (typeof window.openPage === 'function') window.openPage('page-chat');
        if (typeof window.loadChatHistory === 'function') window.loadChatHistory();
      } catch (e) {}
    }, 350);
  }

  window.GamesApp = {
    open: open,
    openFromChat: openFromChat,
    close: close,
    exitToHub: exitToHub,
    restart: function () { startGame(); },
    changeChar: function () {
      stopGame(true);
      state.view = 'prep';
      state.invited = false;
      renderPrep();
    },
    sendInviteToChat: sendInviteToChat,
    onOpen: function () {
      var r = root();
      if (!r) return;
      if (state.view === 'hub') renderHub();
      else if (state.view === 'prep') renderPrep();
      else if (state.view === 'playing' && state.game) {
        // 页面还在、输入框还在就只把焦点还回去，不要重绘把已有的猜词记录冲掉
        if (document.getElementById('gw-input')) {
          try { state.dom.input = document.getElementById('gw-input'); state.dom.log = document.getElementById('gw-log'); state.dom.send = document.getElementById('gw-send'); } catch (e) {}
        } else {
          restorePlayingDom();
        }
      }
      else if (state.view === 'result') renderResult();
    },
    _state: state
  };

  window.openGameCenterFromChat = openFromChat;

  window.GameImageAPI = {
    resolve: resolveGameImageApi,
    generate: generateGameImage,
    endpoint: gameImageEndpoint
  };
})();
