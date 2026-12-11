/* ============================================================
   小手机 · 二十问（1 对 1 · 两轮计时）
   你猜 TA → TA 猜你，最后比用时。
   ============================================================ */
(function () {
  'use strict';

  var S = { game: null, timer: null, tick: null };

  var Q = [
    { key: 'animal', text: '是动物吗？' },
    { key: 'edible', text: '是能吃/喝的吗？' },
    { key: 'plant', text: '是植物吗？' },
    { key: 'alive', text: '是活的生物吗？' },
    { key: 'electronic', text: '是电子产品吗？' },
    { key: 'big', text: '比手掌大吗？' },
    { key: 'home', text: '在家里常见吗？' },
    { key: 'transport', text: '是交通工具吗？' },
    { key: 'round', text: '是圆的吗？' },
    { key: 'glow', text: '会发光吗？' },
    { key: 'wear', text: '是穿/戴在身上的吗？' },
    { key: 'sense', text: '是用来看/听/读的吗？' },
    { key: 'furniture', text: '是家具吗？' },
    { key: 'liquid', text: '是液体吗？' },
    { key: 'paper', text: '是纸做的吗？' },
    { key: 'kitchen', text: '会在厨房出现吗？' },
    { key: 'outside', text: '通常在户外吗？' },
    { key: 'pet', text: '是常见宠物吗？' },
    { key: 'fourLegs', text: '是四条腿吗？' }
  ];

  function word(name, trueKeys) {
    var o = { word: name };
    Q.forEach(function (q) { o[q.key] = false; });
    trueKeys.forEach(function (k) { o[k] = true; });
    return o;
  }

  var WORDS = [
    word('苹果', ['plant', 'edible', 'round', 'home', 'kitchen']),
    word('香蕉', ['plant', 'edible', 'home', 'kitchen']),
    word('西瓜', ['plant', 'edible', 'round', 'big', 'home', 'kitchen']),
    word('猫', ['animal', 'alive', 'home', 'pet', 'fourLegs']),
    word('金鱼', ['animal', 'alive', 'home', 'pet']),
    word('手机', ['electronic', 'home', 'sense', 'glow']),
    word('电视', ['electronic', 'home', 'big', 'sense', 'glow']),
    word('台灯', ['electronic', 'home', 'glow', 'sense']),
    word('书', ['paper', 'home', 'sense']),
    word('雨伞', ['home', 'outside', 'big']),
    word('自行车', ['transport', 'outside', 'big']),
    word('汽车', ['transport', 'outside', 'big']),
    word('飞机', ['transport', 'outside', 'big']),
    word('杯子', ['home', 'kitchen']),
    word('钥匙', ['home']),
    word('眼镜', ['wear', 'home', 'sense']),
    word('帽子', ['wear', 'home']),
    word('面包', ['edible', 'home', 'kitchen']),
    word('牛奶', ['edible', 'liquid', 'home', 'kitchen']),
    word('桌子', ['furniture', 'home', 'big', 'fourLegs']),
    word('球', ['round', 'home', 'outside']),
    word('气球', ['round', 'home', 'outside']),
    word('花', ['plant', 'alive', 'home', 'outside']),
    word('树', ['plant', 'alive', 'outside', 'big']),
    word('太阳', ['outside', 'big', 'round', 'glow']),
    word('月亮', ['outside', 'big', 'round', 'glow'])
  ];

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getChars() {
    try {
      var list = window.getCharacters ? window.getCharacters() : [];
      return Array.isArray(list) ? list.filter(function (c) { return c && c.id && !c.deleted; }) : [];
    } catch (e) { return []; }
  }

  function charName(c) {
    return (c && (c.name || c.remark || c.nickname)) || 'TA';
  }

  function opponent() {
    var chars = getChars();
    var active = null;
    try { active = window.getActiveCharacter ? window.getActiveCharacter() : null; } catch (e) {}
    var c = active && active.id ? active : chars[0];
    return {
      name: c ? charName(c) : 'TA',
      avatar: c && (c.avatar || c.avatarUrl) || ''
    };
  }

  function avatarHtml(p, cls) {
    if (p.avatar) return '<div class="' + cls + '"><img src="' + esc(p.avatar) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async"></div>';
    return '<div class="' + cls + '">' + esc(p.name.slice(0, 1)) + '</div>';
  }

  function pickWord() {
    return WORDS[Math.floor(Math.random() * WORDS.length)];
  }

  function fmt(ms) {
    var sec = Math.max(0, Math.floor((ms || 0) / 1000));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s));
  }

  function norm(v) {
    return String(v == null ? '' : v).replace(/\s+/g, '').replace(/[，。！？、,.!?]/g, '');
  }

  function toast(msg) {
    try {
      if (typeof window.wxToast === 'function') { window.wxToast(msg); return; }
      if (typeof window.showToast === 'function') { window.showToast(msg); return; }
    } catch (e) {}
  }

  function clearTimer() {
    if (S.timer) { clearTimeout(S.timer); S.timer = null; }
  }

  function later(fn, ms) {
    clearTimer();
    S.timer = setTimeout(function () { S.timer = null; fn(); }, ms || 400);
  }

  function stopTick() {
    if (S.tick) { clearInterval(S.tick); S.tick = null; }
  }

  function now() {
    var g = S.game;
    if (!g || !g.startAt) return 0;
    return Date.now() - g.startAt;
  }

  function displayMs() {
    var g = S.game;
    if (!g) return 0;
    if (g.displayMs != null) return g.displayMs;
    return now();
  }

  function startTick() {
    stopTick();
    S.tick = setInterval(function () {
      var el = document.getElementById('tq-clock');
      if (el) el.textContent = fmt(displayMs());
    }, 500);
  }

  function runClock() {
    if (!S.game) return;
    S.game.startAt = Date.now();
    S.game.displayMs = null;
    startTick();
  }

  function freezeClock(ms) {
    if (!S.game) return;
    S.game.displayMs = ms;
    stopTick();
  }

  function shell(body, sub) {
    var r = document.getElementById('games-root');
    if (!r) return null;
    var g = S.game;
    var badge;
    if (g && g.phase === 'final') {
      var total = (g.userTime || 0) + (g.aiTime || 0);
      if (!total && g.displayMs) total = g.displayMs;
      badge = '<div class="tq-clock-badge"><small>本局</small><b>' + fmt(total) + '</b></div>';
    } else {
      badge = '<div class="tq-clock-badge"><small>用时</small><b id="tq-clock">' + fmt(displayMs()) + '</b></div>';
    }
    r.innerHTML =
      '<header class="games-header tq-header">' +
        '<button class="games-back" type="button" data-tq-back aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">二十问</div>' +
        '<div class="games-sub">' + esc(sub) + '</div></div>' +
        badge +
      '</header>' +
      '<div class="tq-page">' + body + '</div>';
    var back = r.querySelector('[data-tq-back]');
    if (back) back.addEventListener('click', function () {
      stop();
      if (window.GamesApp && window.GamesApp.exitToHub) window.GamesApp.exitToHub();
    });
    return r;
  }

  function subText() {
    var g = S.game;
    if (!g) return '1 对 1 · 计时猜词';
    if (g.phase === 'intro') return '1 对 1 · 计时猜词';
    if (g.phase === 'guess1') return '第 1 轮 · 你猜 TA 答';
    if (g.phase === 'round1done') return '第 1 轮完成';
    if (g.phase === 'pick2') return '第 2 轮 · 选一个词';
    if (g.phase === 'final') return g.failed ? '第 1 轮结束' : '两轮结算';
    return '第 2 轮 · TA 猜你答';
  }

  function start() {
    stop();
    var opp = opponent();
    S.game = {
      phase: 'intro',
      opponent: opp,
      round1Word: pickWord(),
      round2Word: null,
      userTime: 0,
      aiTime: 0,
      asked: 0,
      askedAttrs: [],
      guessCount: 0,
      logs: [],
      startAt: 0,
      displayMs: null,
      winner: '',
      failed: false,
      aiGuess: '',
      currentQ: null,
      aiCandidates: [],
      aiAsked: 0,
      aiAskedAttrs: []
    };
    render();
  }

  function render() {
    var g = S.game;
    if (!g) return;
    var body;
    if (g.phase === 'intro') body = introHtml();
    else if (g.phase === 'guess1') body = guess1Html();
    else if (g.phase === 'round1done') body = round1DoneHtml();
    else if (g.phase === 'pick2') body = pick2Html();
    else if (g.phase === 'final') body = finalHtml();
    else body = aiHtml();
    var r = shell(body, subText());
    if (!r) return;
    bind(r);
    var log = r.querySelector('.tq-log');
    if (log) log.scrollTop = log.scrollHeight;
  }

  function introHtml() {
    var g = S.game;
    return '<div class="tq-intro">' +
      '<div class="tq-kicker">1 对 1 · 二十问</div>' +
      '<div class="tq-headline">问 TA 20 个问题，<br>猜出那个词</div>' +
      '<div class="tq-desc">你问，TA 只能回答“是”或“不是”。猜中后交换角色，让 TA 猜你的词，最后比谁用时更少。</div>' +
      '<div class="tq-opponent">' + avatarHtml(g.opponent, 'tq-opp-ava') +
        '<div><b>' + esc(g.opponent.name) + '</b><span>已经想好了一个词</span></div>' +
      '</div>' +
      '<button class="games-primary tq-main-btn" type="button" data-tq-start>开始第 1 轮</button>' +
    '</div>';
  }

  function guess1Html() {
    var g = S.game;
    var left = 20 - g.asked;
    var chips = Q.map(function (q) {
      var used = g.askedAttrs.indexOf(q.key) >= 0;
      return '<button class="tq-q' + (used ? ' used' : '') + '" type="button" data-tq-q="' + q.key + '"' + (used ? ' disabled' : '') + '>' + esc(q.text) + '</button>';
    }).join('');
    return '<div class="tq-status">' +
        '<div class="tq-status-main"><b>TA 心里有一个词</b><span>你问，TA 只能答“是 / 不是”</span></div>' +
        '<div class="tq-status-side"><strong>' + g.asked + '</strong><span>/ 20 问</span></div>' +
      '</div>' +
      '<div class="tq-log">' + logsHtml() + '</div>' +
      '<div class="tq-q-wrap">' + chips + '</div>' +
      '<div class="tq-guessbar">' +
        '<input class="games-input" id="tq-guess-input" type="text" autocomplete="off" placeholder="直接猜词，例如：苹果">' +
        '<button class="games-send" type="button" id="tq-guess-btn">猜</button>' +
      '</div>' +
      '<div class="tq-tip">还可以猜 ' + left + ' 次问题；猜错也算一次。</div>';
  }

  function round1DoneHtml() {
    var g = S.game;
    return '<div class="tq-result">' +
      '<div class="tq-result-kicker">第 1 轮完成</div>' +
      '<div class="tq-result-title">你猜中了</div>' +
      '<div class="tq-answer-word">' + esc(g.round1Word.word) + '</div>' +
      '<div class="tq-result-meta"><span>用时 <b>' + fmt(g.userTime) + '</b></span><span>用了 <b>' + g.asked + '</b> 问</span></div>' +
      '<div class="tq-result-hint">接下来换 TA 猜你。选一个词，TA 会开始提问。</div>' +
      '<button class="games-primary" type="button" data-tq-round2>让 TA 猜我的词</button>' +
    '</div>';
  }

  function pick2Html() {
    var g = S.game;
    return '<div class="tq-pick-head"><b>选一个词</b><span>这个词会给 TA 看，你负责回答“是 / 不是”</span></div>' +
      '<div class="tq-pick-grid">' + WORDS.map(function (w) {
        return '<button class="tq-pick" type="button" data-tq-pick="' + esc(w.word) + '">' + esc(w.word) + '</button>';
      }).join('') + '</div>' +
      '<div class="tq-tip">选好后计时开始。</div>';
  }

  function aiHtml() {
    var g = S.game;
    var qText = g.phase === 'ai-ask' && g.currentQ ? g.currentQ.text : '';
    var actions;
    if (g.phase === 'ai-ask') {
      actions = '<div class="tq-answer-card"><div class="tq-answer-q">TA 问：' + esc(qText) + '</div>' +
        '<div class="tq-answer-row"><button class="tq-ans yes" type="button" data-tq-ans="1">是</button>' +
        '<button class="tq-ans no" type="button" data-tq-ans="0">不是</button></div></div>';
    } else if (g.phase === 'ai-think') {
      actions = '<div class="tq-thinking">TA 正在想下一个问题…</div>';
    } else if (g.phase === 'ai-guess') {
      actions = '<div class="tq-guess-card"><div class="tq-answer-q">TA 猜：<b>' + esc(g.aiGuess) + '</b></div>' +
        '<div class="tq-answer-row"><button class="tq-ai-guess yes" type="button" data-tq-ai-guess="1">猜对了</button>' +
        '<button class="tq-ai-guess no" type="button" data-tq-ai-guess="0">不是</button></div></div>';
    } else {
      actions = '';
    }
    return '<div class="tq-status">' +
        '<div class="tq-status-main"><b>你的词：' + esc(g.round2Word ? g.round2Word.word : '') + '</b><span>你只回答“是 / 不是”，不能说别的</span></div>' +
        '<div class="tq-status-side"><strong>' + g.aiAsked + '</strong><span>/ 12 问</span></div>' +
      '</div>' +
      '<div class="tq-log">' + logsHtml() + '</div>' +
      actions;
  }

  function finalHtml() {
    var g = S.game;
    if (g.failed) {
      return '<div class="tq-result tq-final">' +
        '<div class="tq-result-kicker">第 1 轮结束</div>' +
        '<div class="tq-result-title">20 问用完</div>' +
        '<div class="tq-result-hint">TA 心里想的是</div>' +
        '<div class="tq-fail-word">' + esc(g.round1Word.word) + '</div>' +
        '<div class="tq-result-hint">这次没有猜中，再来一局试试。</div>' +
        '<button class="games-primary" type="button" data-tq-again>再来一局</button>' +
        '<button class="games-secondary" type="button" data-tq-exit>回游戏列表</button>' +
      '</div>';
    }
    var u = g.userTime ? fmt(g.userTime) : '—';
    var a = g.aiTime ? fmt(g.aiTime) : '没猜中';
    var diff = '';
    if (g.userTime && g.aiTime) {
      var d = Math.abs(g.userTime - g.aiTime);
      diff = g.userTime === g.aiTime ? '打平' : (g.userTime < g.aiTime ? '你快 ' + Math.ceil(d / 1000) + ' 秒' : 'TA 快 ' + Math.ceil(d / 1000) + ' 秒');
    }
    return '<div class="tq-result tq-final">' +
      '<div class="tq-result-kicker">两轮结算</div>' +
      '<div class="tq-result-title">' + esc(g.winner) + '</div>' +
      '<div class="tq-score-rows">' +
        '<div class="tq-score-row"><span>你 · ' + esc(g.round1Word.word) + '</span><b>' + u + '</b><em>' + g.asked + ' 问</em></div>' +
        '<div class="tq-score-row"><span>TA · ' + esc(g.round2Word ? g.round2Word.word : '') + '</span><b>' + a + '</b><em>' + g.aiAsked + ' 问</em></div>' +
      '</div>' +
      (diff ? '<div class="tq-result-hint">' + esc(diff) + '</div>' : '') +
      '<button class="games-primary" type="button" data-tq-again>再来一局</button>' +
      '<button class="games-secondary" type="button" data-tq-exit>回游戏列表</button>' +
    '</div>';
  }

  function logsHtml() {
    var g = S.game;
    if (!g.logs.length) return '<div class="tq-empty">还没有问答。点下面的问题开始。</div>';
    return g.logs.map(function (l) {
      if (l.who === 'sys') return '<div class="tq-sys">' + esc(l.text) + '</div>';
      return '<div class="tq-say ' + (l.who === 'me' ? 'me' : 'ai') + '">' +
        '<span>' + (l.who === 'me' ? '你' : esc(g.opponent.name)) + '</span>' +
        '<b>' + esc(l.text) + '</b></div>';
    }).join('');
  }

  function bind(r) {
    var g = S.game;
    if (!g) return;
    var back = r.querySelector('[data-tq-back]');
    if (back) back.addEventListener('click', function () {
      stop();
      if (window.GamesApp && window.GamesApp.exitToHub) window.GamesApp.exitToHub();
    });
    var startBtn = r.querySelector('[data-tq-start]');
    if (startBtn) startBtn.addEventListener('click', startRound1);

    r.querySelectorAll('[data-tq-q]').forEach(function (b) {
      b.addEventListener('click', function () { askQuestion(b.getAttribute('data-tq-q')); });
    });
    var guessBtn = r.querySelector('#tq-guess-btn');
    var guessInput = r.querySelector('#tq-guess-input');
    if (guessBtn && guessInput) {
      guessBtn.addEventListener('click', function () { submitGuess(guessInput.value); });
      guessInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); submitGuess(guessInput.value); }
      });
    }
    var round2 = r.querySelector('[data-tq-round2]');
    if (round2) round2.addEventListener('click', function () { g.phase = 'pick2'; render(); });

    r.querySelectorAll('[data-tq-pick]').forEach(function (b) {
      b.addEventListener('click', function () { startRound2(b.getAttribute('data-tq-pick')); });
    });
    r.querySelectorAll('[data-tq-ans]').forEach(function (b) {
      b.addEventListener('click', function () { answerAi(b.getAttribute('data-tq-ans') === '1'); });
    });
    r.querySelectorAll('[data-tq-ai-guess]').forEach(function (b) {
      b.addEventListener('click', function () { aiGuessResult(b.getAttribute('data-tq-ai-guess') === '1'); });
    });
    var again = r.querySelector('[data-tq-again]');
    if (again) again.addEventListener('click', start);
    var exit = r.querySelector('[data-tq-exit]');
    if (exit) exit.addEventListener('click', function () {
      stop();
      if (window.GamesApp && window.GamesApp.exitToHub) window.GamesApp.exitToHub();
    });
  }

  function startRound1() {
    var g = S.game;
    if (!g) return;
    g.phase = 'guess1';
    g.logs.push({ who: 'sys', text: 'TA 已经想好一个词。开始提问吧。' });
    runClock();
    render();
  }

  function askQuestion(key) {
    var g = S.game;
    if (!g || g.phase !== 'guess1') return;
    if (g.askedAttrs.indexOf(key) >= 0) return;
    if (g.asked >= 20) { loseByLimit(); return; }
    var q = Q.filter(function (x) { return x.key === key; })[0];
    if (!q) return;
    g.askedAttrs.push(key);
    g.asked += 1;
    var yes = !!g.round1Word[key];
    g.logs.push({ who: 'me', text: q.text });
    g.logs.push({ who: 'ai', text: yes ? '是。' : '不是。' });
    if (g.asked >= 20) {
      render();
      later(loseByLimit, 500);
      return;
    }
    render();
  }

  function submitGuess(value) {
    var g = S.game;
    if (!g || g.phase !== 'guess1') return;
    var text = norm(value);
    if (!text) { toast('先输入一个词'); return; }
    if (text === norm(g.round1Word.word)) {
      g.userTime = now();
      freezeClock(g.userTime);
      g.logs.push({ who: 'sys', text: '你猜中了：' + g.round1Word.word });
      g.phase = 'round1done';
      render();
      return;
    }
    g.asked += 1;
    g.logs.push({ who: 'me', text: '我猜是：' + text });
    g.logs.push({ who: 'ai', text: '不是这个词。' });
    if (g.asked >= 20) { render(); later(loseByLimit, 500); return; }
    render();
  }

  function loseByLimit() {
    var g = S.game;
    if (!g) return;
    g.userTime = 0;
    g.failed = true;
    g.winner = 'TA 赢了';
    g.phase = 'final';
    freezeClock(now());
    g.logs.push({ who: 'sys', text: '20 问用完，你没有猜中。' });
    render();
  }

  function startRound2(name) {
    var g = S.game;
    if (!g) return;
    var w = WORDS.filter(function (x) { return x.word === name; })[0];
    if (!w) return;
    g.round2Word = w;
    g.aiCandidates = WORDS.slice();
    g.aiAsked = 0;
    g.aiAskedAttrs = [];
    g.currentQ = null;
    g.aiGuess = '';
    g.logs = [{ who: 'sys', text: 'TA 开始猜你的词：' + w.word }];
    g.phase = 'ai-think';
    runClock();
    render();
    later(aiNext, 550);
  }

  function chooseQuestion() {
    var g = S.game;
    var list = g.aiCandidates;
    if (list.length <= 1) return null;
    var best = null;
    var bestScore = 999;
    Q.forEach(function (q) {
      if (g.aiAskedAttrs.indexOf(q.key) >= 0) return;
      var yes = 0;
      list.forEach(function (w) { if (w[q.key]) yes += 1; });
      if (yes === 0 || yes === list.length) return;
      var score = Math.abs(yes - (list.length - yes));
      if (score < bestScore) { bestScore = score; best = q; }
    });
    return best;
  }

  function aiNext() {
    var g = S.game;
    if (!g || g.phase !== 'ai-think') return;
    if (g.aiAsked >= 12 || g.aiCandidates.length <= 1) { aiMakeGuess(); return; }
    var q = chooseQuestion();
    if (!q) { aiMakeGuess(); return; }
    g.currentQ = q;
    g.logs.push({ who: 'ai', text: q.text });
    g.phase = 'ai-ask';
    render();
  }

  function answerAi(yes) {
    var g = S.game;
    if (!g || g.phase !== 'ai-ask' || !g.currentQ) return;
    var expected = !!g.round2Word[g.currentQ.key];
    if (yes !== expected) {
      toast('按你选的词，这题应该回答“' + (expected ? '是' : '不是') + '”，再答一次');
      return;
    }
    g.logs.push({ who: 'me', text: yes ? '是。' : '不是。' });
    g.aiAskedAttrs.push(g.currentQ.key);
    g.aiAsked += 1;
    g.aiCandidates = g.aiCandidates.filter(function (w) {
      return !!w[g.currentQ.key] === yes;
    });
    g.currentQ = null;
    g.phase = 'ai-think';
    render();
    later(aiNext, 500);
  }

  function aiMakeGuess() {
    var g = S.game;
    if (!g) return;
    var guess = g.aiCandidates[0] || pickWord();
    g.aiGuess = guess.word;
    g.phase = 'ai-guess';
    g.logs.push({ who: 'ai', text: '我猜是：' + guess.word });
    render();
  }

  function aiGuessResult(correct) {
    var g = S.game;
    if (!g || g.phase !== 'ai-guess') return;
    if (correct) {
      g.aiTime = now();
      freezeClock(g.aiTime);
      g.phase = 'final';
      finish();
      return;
    }
    g.aiTime = 0;
    g.phase = 'final';
    finish();
  }

  function finish() {
    var g = S.game;
    g.winner = '你赢了';
    if (g.userTime && g.aiTime) {
      if (g.userTime === g.aiTime) g.winner = '打平';
      else if (g.aiTime < g.userTime) g.winner = 'TA 赢了';
    } else if (!g.userTime) {
      g.winner = 'TA 赢了';
    }
    g.displayMs = g.aiTime || now();
    stopTick();
    render();
  }

  function stop() {
    clearTimer();
    stopTick();
    S.game = null;
  }

  window.TwentyQGame = { start: start, stop: stop };
})();
