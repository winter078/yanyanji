/* ============================================================
   小手机 · 社交推理游戏
   狼人杀 / 剧本杀：单机，用户 + 通讯录角色补位。
   独立于 games.js，由游戏中心直接调用。
   ============================================================ */
(function () {
  'use strict';

  var S = {
    type: '',
    game: null,
    timer: null,
    root: null
  };

  var FALLBACK_NAMES = ['颜颜', '林小北', '顾星禾', '陆景年', '周子昂', '徐怀安', '林沉香', '张忠'];

  function root() {
    return document.getElementById('games-root');
  }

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
    return (c && (c.name || c.remark || c.nickname)) || '角色';
  }

  function pickCast(count) {
    var chars = getChars();
    var active = null;
    try { active = window.getActiveCharacter ? window.getActiveCharacter() : null; } catch (e) {}
    if (active && active.id) {
      chars = [active].concat(chars.filter(function (c) { return c.id !== active.id; }));
    }
    var out = [];
    for (var i = 0; i < count; i++) {
      var c = chars[i];
      out.push({
        id: c && c.id ? c.id : '',
        name: c ? charName(c) : FALLBACK_NAMES[i % FALLBACK_NAMES.length],
        avatar: c && (c.avatar || c.avatarUrl || '') || ''
      });
    }
    return out;
  }

  function avatar(p, cls) {
    if (p.avatar) return '<div class="' + cls + '"><img src="' + esc(p.avatar) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async"></div>';
    return '<div class="' + cls + '">' + esc(p.name.slice(0, 1)) + '</div>';
  }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function clearTimer() {
    if (S.timer) { clearTimeout(S.timer); S.timer = null; }
  }

  function later(fn, ms) {
    clearTimer();
    S.timer = setTimeout(function () { S.timer = null; fn(); }, ms || 500);
  }

  function renderShell(opts) {
    var r = root();
    if (!r) return null;
    r.innerHTML =
      '<header class="games-header sg-header">' +
        '<button class="games-back" type="button" data-sg-back aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">' + esc(opts.title) + '</div>' +
        '<div class="games-sub">' + esc(opts.sub || '') + '</div></div>' +
        (opts.badge ? '<div class="sg-id-badge">' + opts.badge + '</div>' : '') +
      '</header>' +
      '<div class="sg-page">' + opts.body + '</div>';
    var back = r.querySelector('[data-sg-back]');
    if (back) back.addEventListener('click', function () {
      stop();
      if (window.GamesApp && window.GamesApp.exitToHub) window.GamesApp.exitToHub();
    });
    return r;
  }

  function idBadge(p) {
    return '<div class="sg-id-label">我的身份</div><div class="sg-id-main">' + esc(String(p.seat)) + ' 号 · ' + esc(p.roleName) + '</div>';
  }

  /* ============================================================
     狼人杀
     ============================================================ */
  var WW_ROLE_NAMES = {
    wolf: '狼人', seer: '预言家', witch: '女巫', hunter: '猎人', villager: '村民'
  };

  function wwStart() {
    stop();
    S.type = 'werewolf';
    var cast = pickCast(5);
    var roleDeck = shuffle(['wolf', 'wolf', 'seer', 'witch', 'hunter', 'villager']);
    var players = [{
      seat: 1, name: '你', avatar: '', isUser: true, alive: true,
      role: roleDeck[0], roleName: WW_ROLE_NAMES[roleDeck[0]]
    }];
    cast.forEach(function (c, i) {
      var role = roleDeck[i + 1];
      players.push({
        seat: i + 2, name: c.name, avatar: c.avatar, charId: c.id, isUser: false,
        alive: true, role: role, roleName: WW_ROLE_NAMES[role],
        suspicion: Math.floor(Math.random() * 2)
      });
    });
    S.game = {
      day: 1,
      phase: 'night',
      players: players,
      logs: [],
      witchSaveUsed: false,
      witchPoisonUsed: false,
      seerChecks: {},
      lastNightDead: [],
      votes: {},
      speechIndex: 0,
      winner: '',
      activeSeat: 0
    };
    wwLogSystem('6 人局 · 新手局：狼人 2 / 预言家 / 女巫 / 猎人 / 村民 · 屠边');
    wwRender();
    later(wwNightStart, 500);
  }

  function wwPlayer(seat) {
    var g = S.game;
    if (!g) return null;
    for (var i = 0; i < g.players.length; i++) if (g.players[i].seat === seat) return g.players[i];
    return null;
  }

  function wwAlive(filter) {
    var g = S.game;
    return g.players.filter(function (p) { return p.alive && (!filter || filter(p)); });
  }

  function wwLogSystem(text) {
    if (!S.game) return;
    S.game.logs.push({ kind: 'system', text: text });
  }

  function wwLogSpeech(p, text) {
    if (!S.game) return;
    S.game.logs.push({ kind: 'speech', seat: p.seat, name: p.name, text: text, role: p.role });
  }

  function wwRender() {
    var g = S.game;
    if (!g) return;
    var user = g.players[0];
    var alive = g.players.filter(function (p) { return p.alive; }).length;
    var phaseText = g.phase === 'night' ? '夜晚行动' : (g.phase === 'vote' ? '投票放逐' : (g.phase === 'result' ? '本局结束' : '白天发言'));
    var logs = g.logs.map(wwLogHtml).join('');
    var seats = g.players.map(function (p) {
      var cls = 'sg-seat' + (p.alive ? '' : ' dead') + (p.seat === g.activeSeat ? ' active' : '') + (p.isUser ? ' me' : '');
      return '<div class="' + cls + '" data-seat="' + p.seat + '">' +
        '<span class="sg-seat-no">' + p.seat + '</span>' +
        avatar(p, 'sg-seat-ava') +
        '<span class="sg-seat-name">' + esc(p.name) + '</span>' +
        '<span class="sg-seat-role">' + (p.alive ? (p.isUser ? p.roleName : '') : '出局') + '</span>' +
      '</div>';
    }).join('');
    var action = wwActionHtml();
    var body =
      '<div class="sg-status">' +
        '<div class="sg-day"><div class="sg-day-main">第 ' + g.day + ' 天</div><div class="sg-day-sub">' + phaseText + ' · 存活 ' + alive + '/' + g.players.length + '</div></div>' +
        '<div class="sg-round">' + (g.phase === 'night' ? '天黑请闭眼' : (g.phase === 'vote' ? '请投票' : '白天发言')) + '</div>' +
      '</div>' +
      '<div class="sg-seats">' + seats + '</div>' +
      '<div class="sg-log">' + logs + '</div>' +
      '<div class="sg-action">' + action + '</div>';
    renderShell({ title: '狼人杀', sub: '6 人局 · 新手局', badge: idBadge(user), body: body });
    wwBind();
    var log = document.querySelector('.sg-log');
    if (log) log.scrollTop = log.scrollHeight;
  }

  function wwLogHtml(l) {
    if (l.kind === 'system') {
      return '<div class="sg-sys"><span>☾</span><div>' + esc(l.text) + '</div></div>';
    }
    if (l.kind === 'vote') {
      return '<div class="sg-vote-line"><b>' + esc(l.name) + '</b> 投给 ' + esc(l.target) + '</div>';
    }
    return '<div class="sg-say">' +
      '<div class="sg-say-head"><b>' + esc(l.seat) + ' 号 ' + esc(l.name) + '</b></div>' +
      '<div class="sg-say-text">' + esc(l.text) + '</div></div>';
  }

  function wwActionHtml() {
    var g = S.game;
    if (!g || g.phase === 'result') {
      return g && g.winner ? '<div class="sg-result"><div class="sg-result-title">' + esc(g.winner) + '</div>' +
        '<button class="games-primary" type="button" data-sg-again>再来一局</button>' +
        '<button class="games-secondary" type="button" data-sg-exit>回游戏列表</button></div>' : '';
    }
    if (g.phase === 'night') return '<div class="sg-hint">天黑请闭眼，夜晚行动中…</div>';
    if (g.phase === 'day') return wwDayActionHtml();
    if (g.phase === 'vote') return wwVoteActionHtml();
    return '';
  }

  function wwNightStart() {
    var g = S.game;
    if (!g) return;
    g.phase = 'night';
    g.activeSeat = 0;
    wwLogSystem('天黑请闭眼');
    wwLogSystem('第 ' + g.day + ' 夜');
    wwRender();
    later(wwWolfTurn, 600);
  }

  function wwWolfTurn() {
    var g = S.game;
    if (!g) return;
    var user = g.players[0];
    var targets = wwAlive(function (p) { return p.role !== 'wolf' && p.seat !== 1; });
    if (!targets.length) { wwNoNightKill(); return; }
    if (user.alive && user.role === 'wolf') {
      g.phase = 'night';
      wwLogSystem('你是狼人，选择今晚要刀的人');
      wwRender();
      var box = document.querySelector('.sg-action');
      if (box) box.innerHTML = '<div class="sg-choice-title">今晚刀谁？</div><div class="sg-choice-grid">' +
        targets.map(function (p) { return '<button class="sg-choice" data-ww-kill="' + p.seat + '">' + esc(p.name) + '<small>' + p.seat + ' 号</small></button>'; }).join('') + '</div>';
      wwBindChoices();
      return;
    }
    var pick = wwAiWolfPick(targets);
    g.nightKill = pick.seat;
    wwLogSystem('狼人睁眼，商量后选择了目标');
    wwRender();
    later(wwSeerTurn, 600);
  }

  function wwAiWolfPick(targets) {
    var seer = targets.filter(function (p) { return p.role === 'seer'; })[0];
    if (seer && Math.random() < 0.65) return seer;
    return targets[Math.floor(Math.random() * targets.length)];
  }

  function wwNoNightKill() {
    S.game.nightKill = 0;
    later(wwSeerTurn, 400);
  }

  function wwSeerTurn() {
    var g = S.game;
    if (!g) return;
    var user = g.players[0];
    if (user.alive && user.role === 'seer') {
      wwLogSystem('你是预言家，选择今晚查验的人');
      wwRender();
      var targets = wwAlive(function (p) { return !p.isUser; });
      var box = document.querySelector('.sg-action');
      if (box) box.innerHTML = '<div class="sg-choice-title">查验谁？</div><div class="sg-choice-grid">' +
        targets.map(function (p) { return '<button class="sg-choice" data-ww-check="' + p.seat + '">' + esc(p.name) + '<small>' + p.seat + ' 号</small></button>'; }).join('') + '</div>';
      wwBindChoices();
      return;
    }
    var aiSeer = wwAlive(function (p) { return p.role === 'seer' && !p.isUser; })[0];
    if (aiSeer) {
      var unknown = wwAlive(function (p) { return !p.isUser && !g.seerChecks[p.seat]; });
      if (unknown.length) {
        var chk = unknown[Math.floor(Math.random() * unknown.length)];
        g.seerChecks[chk.seat] = chk.role;
        g.seerLast = { seat: chk.seat, role: chk.role, by: aiSeer.seat };
      }
    }
    wwLogSystem('预言家睁眼，查验了一个人');
    wwRender();
    later(wwWitchTurn, 550);
  }

  function wwChooseKill(seat) {
    S.game.nightKill = seat;
    wwLogSystem('狼人选择了一个目标');
    wwRender();
    later(wwSeerTurn, 400);
  }

  function wwChooseCheck(seat) {
    var g = S.game;
    var p = wwPlayer(seat);
    if (!p) return;
    g.seerChecks[seat] = p.role;
    wwLogSystem('你查验了 ' + p.seat + ' 号 ' + p.name + '：' + (p.role === 'wolf' ? '狼人' : '好人'));
    wwRender();
    later(wwWitchTurn, 500);
  }

  function wwWitchTurn() {
    var g = S.game;
    if (!g) return;
    var user = g.players[0];
    var deadSeat = g.nightKill || 0;
    if (user.alive && user.role === 'witch') {
      var dead = deadSeat ? wwPlayer(deadSeat) : null;
      var html = '<div class="sg-choice-title">' + (dead ? '今晚 ' + dead.seat + ' 号 ' + esc(dead.name) + ' 死了' : '今晚是平安夜') + '</div>';
      if (dead && !g.witchSaveUsed) html += '<button class="sg-choice full" data-ww-witch="save">用解药救 ' + esc(dead.name) + '</button>';
      if (!g.witchPoisonUsed) {
        var poisonTargets = wwAlive(function (p) { return !p.isUser; });
        html += '<div class="sg-choice-title">或者毒一个人</div><div class="sg-choice-grid">' +
          poisonTargets.map(function (p) { return '<button class="sg-choice" data-ww-poison="' + p.seat + '">' + esc(p.name) + '<small>' + p.seat + ' 号</small></button>'; }).join('') + '</div>';
      }
      html += '<button class="sg-choice ghost full" data-ww-witch="none">什么都不做</button>';
      wwLogSystem('你是女巫，今晚可以救人或毒人');
      wwRender();
      var box = document.querySelector('.sg-action');
      if (box) box.innerHTML = html;
      wwBindChoices();
      return;
    }
    var aiWitch = wwAlive(function (p) { return p.role === 'witch' && !p.isUser; })[0];
    if (aiWitch && deadSeat && Math.random() < 0.55) {
      g.witchSaveUsed = true;
      g.nightKill = 0;
      wwLogSystem('女巫用了解药，今晚是平安夜');
    }
    wwRender();
    later(wwResolveNight, 650);
  }

  function wwWitchAction(kind, seat) {
    var g = S.game;
    if (kind === 'save') {
      g.witchSaveUsed = true;
      g.nightKill = 0;
      wwLogSystem('你用解药救了人，今晚是平安夜');
    } else if (kind === 'poison') {
      var p = wwPlayer(seat);
      if (!p) return;
      g.witchPoisonUsed = true;
      g.witchPoisonSeat = seat;
      wwLogSystem('你对 ' + p.seat + ' 号 ' + p.name + ' 用了毒药');
    } else {
      wwLogSystem('你收起了药瓶');
    }
    wwRender();
    later(wwResolveNight, 650);
  }

  function wwResolveNight() {
    var g = S.game;
    if (!g) return;
    var deaths = [];
    if (g.nightKill) deaths.push(g.nightKill);
    if (g.witchPoisonSeat) deaths.push(g.witchPoisonSeat);
    g.witchPoisonSeat = 0;
    g.lastNightDead = deaths.slice();
    deaths.forEach(function (seat) {
      var p = wwPlayer(seat);
      if (p && p.alive) { p.alive = false; p.deadBy = 'night'; }
    });
    var hunter = g.players.filter(function (p) { return !p.alive && p.role === 'hunter' && p.deadBy === 'night' && !p.hunterShot; })[0];
    if (hunter) { hunter.hunterShot = true; wwHunterShot(hunter); return; }
    wwDayStart();
  }

  function wwHunterShot(hunter) {
    var g = S.game;
    var targets = wwAlive(function (p) { return p.seat !== hunter.seat; });
    if (!targets.length) { wwDayStart(); return; }
    if (hunter.isUser) {
      wwRender();
      var box = document.querySelector('.sg-action');
      if (box) box.innerHTML = '<div class="sg-choice-title">你是猎人，开枪带走一个人</div><div class="sg-choice-grid">' +
        targets.map(function (p) { return '<button class="sg-choice" data-ww-shoot="' + p.seat + '">' + esc(p.name) + '<small>' + p.seat + ' 号</small></button>'; }).join('') + '</div>';
      wwBindChoices();
      return;
    }
    var pick = targets[Math.floor(Math.random() * targets.length)];
    pick.alive = false;
    pick.deadBy = 'hunter';
    wwLogSystem('猎人 ' + hunter.seat + ' 号 ' + hunter.name + ' 开枪带走了 ' + pick.seat + ' 号 ' + pick.name);
    later(wwDayStart, 500);
  }

  function wwShoot(seat) {
    var p = wwPlayer(seat);
    if (!p) return;
    p.alive = false;
    p.deadBy = 'hunter';
    wwLogSystem('你开枪带走了 ' + p.seat + ' 号 ' + p.name);
    later(wwDayStart, 500);
  }

  function wwDayStart() {
    var g = S.game;
    if (!g) return;
    g.phase = 'day';
    g.day = g.day || 1;
    g.activeSeat = 0;
    g.speechIndex = 0;
    var deadNames = g.lastNightDead.map(function (seat) { var p = wwPlayer(seat); return p ? p.seat + ' 号 ' + p.name : ''; }).filter(Boolean);
    wwLogSystem(deadNames.length ? '天亮了，昨晚 ' + deadNames.join('、') + ' 死亡' : '天亮了，昨夜是平安夜');
    wwRender();
    if (wwCheckWinner()) return;
    later(wwNextSpeech, 600);
  }

  function wwNextSpeech() {
    var g = S.game;
    if (!g) return;
    var alive = g.players.filter(function (p) { return p.alive; });
    if (g.speechIndex >= alive.length) {
      g.phase = 'day';
      wwRender();
      return;
    }
    var p = alive[g.speechIndex];
    g.activeSeat = p.seat;
    if (p.isUser) {
      wwRender();
      return;
    }
    var line = wwAiSpeech(p, g);
    wwLogSpeech(p, line);
    wwRender();
    g.speechIndex += 1;
    later(wwNextSpeech, 700);
  }

  function wwAiSpeech(p, g) {
    var suspicion = p.suspicion || 0;
    if (p.role === 'seer' && g.seerLast && g.seerLast.by === p.seat) {
      return '我昨晚验了 ' + g.seerLast.seat + ' 号，结果是' + (g.seerLast.role === 'wolf' ? '狼人' : '好人') + '。我先不乱跳，大家听发言。';
    }
    if (p.role === 'wolf') {
      var good = wwAlive(function (x) { return x.role !== 'wolf' && x.seat !== p.seat; });
      var target = good[Math.floor(Math.random() * good.length)];
      return target ? ('我觉得 ' + target.seat + ' 号 ' + target.name + ' 的发言有点飘，先压一手。' ) : '我先过，听听后面怎么说。';
    }
    if (suspicion > 0) return '我暂时没有太多信息，先听后面的人报身份，再决定投票。';
    return '我是好人。现在信息还少，我倾向于从发言比较划水的人里找。';
  }

  function wwDayActionHtml() {
    var g = S.game;
    var user = g.players[0];
    if (!user.alive) return '<div class="sg-hint">你已经出局，可以继续观战。</div><button class="games-primary" type="button" data-ww-skip>继续</button>';
    return '<div class="sg-input-wrap"><input class="games-input sg-input" id="ww-input" type="text" autocomplete="off" placeholder="你的发言…">' +
      '<button class="games-send" type="button" id="ww-send">发送</button></div>' +
      '<div class="sg-mini-row"><button class="sg-mini" type="button" id="ww-pass">过</button>' +
      '<button class="sg-mini" type="button" id="ww-vote-now">发言完，投票</button></div>';
  }

  function wwUserSpeak(text, pass) {
    var g = S.game;
    var user = g.players[0];
    if (text) wwLogSpeech(user, text);
    else wwLogSystem('你选择了过');
    g.phase = 'vote';
    g.votes = {};
    wwRender();
    later(wwVoteStart, 400);
  }

  function wwVoteActionHtml() {
    return '<div class="sg-hint">请在下面选择要放逐的人。</div>';
  }

  function wwVoteStart() {
    var g = S.game;
    if (!g) return;
    g.phase = 'vote';
    var alive = g.players.filter(function (p) { return p.alive; });
    if (g.players[0].alive) {
      wwRender();
      var box = document.querySelector('.sg-action');
      if (box) box.innerHTML = '<div class="sg-choice-title">投票放逐谁？</div><div class="sg-choice-grid">' +
        alive.filter(function (p) { return !p.isUser; }).map(function (p) { return '<button class="sg-choice" data-ww-vote="' + p.seat + '">' + esc(p.name) + '<small>' + p.seat + ' 号</small></button>'; }).join('') + '</div>';
      wwBindChoices();
      return;
    }
    wwAiVotes();
  }

  function wwAiVotes(userVoteSeat) {
    var g = S.game;
    var alive = g.players.filter(function (p) { return p.alive; });
    var counts = {};
    if (userVoteSeat) { counts[userVoteSeat] = (counts[userVoteSeat] || 0) + 1; g.votes[1] = userVoteSeat; }
    alive.filter(function (p) { return !p.isUser; }).forEach(function (p) {
      var pool = alive.filter(function (x) { return x.seat !== p.seat; });
      var target;
      if (p.role === 'wolf') {
        var good = pool.filter(function (x) { return x.role !== 'wolf'; });
        target = good.length ? good[Math.floor(Math.random() * good.length)] : pool[0];
      } else {
        target = pool[Math.floor(Math.random() * pool.length)];
      }
      counts[target.seat] = (counts[target.seat] || 0) + 1;
      g.votes[p.seat] = target.seat;
      var t = wwPlayer(target.seat);
      if (t) S.game.logs.push({ kind: 'vote', name: p.seat + ' 号 ' + p.name, target: t.seat + ' 号 ' + t.name });
    });
    var top = -1, topSeats = [];
    Object.keys(counts).forEach(function (seat) {
      var n = counts[seat];
      if (n > top) { top = n; topSeats = [Number(seat)]; }
      else if (n === top) topSeats.push(Number(seat));
    });
    if (!topSeats.length) { wwLogSystem('平票，无人出局'); wwNextDay(); return; }
    var outSeat = topSeats[Math.floor(Math.random() * topSeats.length)];
    var out = wwPlayer(outSeat);
    if (!out) { wwNextDay(); return; }
    out.alive = false;
    out.deadBy = 'vote';
    wwLogSystem(out.seat + ' 号 ' + out.name + ' 被放逐，身份是' + out.roleName);
    g.activeSeat = out.seat;
    wwRender();
    if (wwCheckWinner()) return;
    if (out.role === 'hunter' && !out.hunterShot) { out.hunterShot = true; later(function () { wwHunterShot(out); }, 500); return; }
    later(wwNextDay, 700);
  }

  function wwNextDay() {
    var g = S.game;
    if (!g) return;
    g.day += 1;
    g.phase = 'night';
    g.nightKill = 0;
    wwRender();
    later(wwNightStart, 500);
  }

  function wwCheckWinner() {
    var g = S.game;
    if (!g || g.phase === 'result') return !!g.winner;
    var wolves = g.players.filter(function (p) { return p.alive && p.role === 'wolf'; }).length;
    var others = g.players.filter(function (p) { return p.alive && p.role !== 'wolf'; }).length;
    if (wolves === 0) { wwFinish('好人阵营胜利'); return true; }
    if (wolves >= others) { wwFinish('狼人阵营胜利'); return true; }
    return false;
  }

  function wwFinish(text) {
    var g = S.game;
    if (!g) return;
    g.phase = 'result';
    g.winner = text;
    wwLogSystem(text);
    wwRender();
  }

  function wwBind() {
    var r = root();
    if (!r) return;
    var send = r.querySelector('#ww-send');
    var input = r.querySelector('#ww-input');
    if (send && input) {
      send.addEventListener('click', function () { wwUserSpeak(input.value.trim(), false); });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); wwUserSpeak(input.value.trim(), false); } });
    }
    var pass = r.querySelector('#ww-pass');
    if (pass) pass.addEventListener('click', function () { wwUserSpeak('', true); });
    var voteNow = r.querySelector('#ww-vote-now');
    if (voteNow) voteNow.addEventListener('click', function () { wwUserSpeak(input && input.value.trim(), false); });
    var skip = r.querySelector('[data-ww-skip]');
    if (skip) skip.addEventListener('click', wwAiVotes);
    r.querySelectorAll('[data-ww-kill]').forEach(function (b) { b.addEventListener('click', function () { wwChooseKill(Number(b.getAttribute('data-ww-kill'))); }); });
    r.querySelectorAll('[data-ww-check]').forEach(function (b) { b.addEventListener('click', function () { wwChooseCheck(Number(b.getAttribute('data-ww-check'))); }); });
    r.querySelectorAll('[data-ww-poison]').forEach(function (b) { b.addEventListener('click', function () { wwWitchAction('poison', Number(b.getAttribute('data-ww-poison'))); }); });
    r.querySelectorAll('[data-ww-witch]').forEach(function (b) { b.addEventListener('click', function () { wwWitchAction(b.getAttribute('data-ww-witch'), 0); }); });
    r.querySelectorAll('[data-ww-shoot]').forEach(function (b) { b.addEventListener('click', function () { wwShoot(Number(b.getAttribute('data-ww-shoot'))); }); });
    r.querySelectorAll('[data-ww-vote]').forEach(function (b) { b.addEventListener('click', function () { wwAiVotes(Number(b.getAttribute('data-ww-vote'))); }); });
    var again = r.querySelector('[data-sg-again]');
    if (again) again.addEventListener('click', wwStart);
    var exit = r.querySelector('[data-sg-exit]');
    if (exit) exit.addEventListener('click', function () { stop(); if (window.GamesApp) window.GamesApp.exitToHub(); });
  }

  function wwBindChoices() {
    wwBind();
  }

  /* ============================================================
     剧本杀
     ============================================================ */
  var MURDER_CASE = {
    title: '雾夜钟声',
    genre: '民国 · 悬疑推理',
    roles: [
      { name: '陈修远', identity: '徐老爷的私人医生，文质彬彬', player: true },
      { name: '徐怀安', identity: '徐老爷的长子，脾气急躁' },
      { name: '林沉香', identity: '徐老爷的续弦妻子，冷静克制' },
      { name: '张忠', identity: '徐府管家，跟随徐老爷多年' }
    ],
    script: '你是徐老爷的私人医生。21:15，你为徐老爷检查身体，发现他身体极其虚弱。22:00，你借口取药离开祈祷室，实际上你利用祈祷室通风口连接钟楼缆绳的巧妙机关，在钟楼定点设置了重物牵引装置。22:20，你返回祈祷室，趁徐老爷因药力昏睡，用银烛台刺穿其心脏，随后从内部锁死房门，利用预留的细钢丝从通风口拉回钥匙，造成密室假象。23:00，装置触发钟响，你伪装赶到现场。',
    timeline: ['21:15 陈修远为徐老爷检查身体', '22:00 陈修远离开祈祷室取药', '22:20 徐老爷死亡，房门从内锁死', '23:00 钟楼钟声响起，众人赶到'],
    clues: [
      { id: 'c1', name: '钟楼齿轮', text: '钟楼齿轮上缠着一小截新换的细钢丝，断口很整齐。' },
      { id: 'c2', name: '通风口', text: '祈祷室通风口内侧有新鲜刮痕，尺寸和钟楼缆绳吻合。' },
      { id: 'c3', name: '银烛台', text: '银烛台尖端有极细的血迹，被擦过，但缝隙里还留着。' },
      { id: 'c4', name: '门锁', text: '房门从内侧锁死，锁孔里没有撬动痕迹。' },
      { id: 'c5', name: '药瓶', text: '徐老爷床头的药瓶少了两片安神药，药效比平时重。' },
      { id: 'c6', name: '钥匙', text: '备用钥匙在祈祷室外的花盆底下，沾着一点湿泥。' },
      { id: 'c7', name: '徐怀安的怀表', text: '怀表停在 22:18，表壳有摔过的痕迹。' },
      { id: 'c8', name: '林沉香的手帕', text: '手帕上有淡淡的檀香味，和祈祷室的味道一样。' },
      { id: 'c9', name: '张忠的账本', text: '账本最后一页记着“钟楼修缮，夜工两人”。' },
      { id: 'c10', name: '窗台脚印', text: '窗台外侧有一枚模糊的男鞋印，鞋底沾着钟楼的铜屑。' },
      { id: 'c11', name: '徐老爷的信', text: '一封没写完的信：“若我出事，去问修远……”' }
    ]
  };

  var SM_PHASES = ['阅读', '介绍', '搜证', '讨论', '深搜', '讨论', '指认'];

  function smStart() {
    stop();
    S.type = 'scriptmurder';
    var cast = pickCast(3);
    var roles = MURDER_CASE.roles.map(function (r, i) {
      var c = cast[i - 1];
      return {
        name: r.name,
        identity: r.identity,
        isUser: !!r.player,
        avatar: r.player ? '' : (c ? c.avatar : ''),
        charId: r.player ? '' : (c ? c.id : '')
      };
    });
    S.game = {
      phase: 0,
      roles: roles,
      found: [],
      logs: [],
      introDone: false,
      accuse: '',
      winner: ''
    };
    smRender();
  }

  function smPhaseName() { return S.game && S.game.phase === 7 ? '真相' : (SM_PHASES[S.game ? S.game.phase : 0] || '阅读'); }

  function smRender() {
    var g = S.game;
    if (!g) return;
    var user = g.roles[0];
    var body =
      '<div class="sm-case-head"><div class="sm-genre">' + esc(MURDER_CASE.genre) + '</div>' +
        '<div class="sm-title">《' + esc(MURDER_CASE.title) + '》</div>' +
        '<div class="sm-progress">' + SM_PHASES.map(function (p, i) {
          var activeIndex = Math.min(g.phase, 6);
          return '<div class="sm-step' + (i < activeIndex ? ' done' : '') + (i === activeIndex ? ' active' : '') + '"><span></span><b>' + esc(p) + '</b></div>';
        }).join('') + '</div></div>' +
      '<div class="sm-cast">' + g.roles.map(function (r) {
        return '<div class="sm-role-card' + (r.isUser ? ' me' : '') + '">' + avatar(r, 'sm-role-ava') +
          '<b>' + esc(r.name) + '</b><small>' + esc(r.identity) + '</small></div>';
      }).join('') + '</div>' +
      '<div class="sm-main">' + smPhaseHtml() + '</div>';
    renderShell({ title: '剧本杀', sub: smPhaseName(), badge: '<div class="sg-id-label">我的角色</div><div class="sg-id-main">' + esc(user.name) + '</div>', body: body });
    smBind();
  }

  function smPhaseHtml() {
    var g = S.game;
    if (g.phase === 0) {
      return '<div class="sm-card"><div class="sm-card-label">你的角色</div><div class="sm-card-name">' + esc(g.roles[0].name) + '</div>' +
        '<div class="sm-card-sub">' + esc(g.roles[0].identity) + '</div><div class="sm-script">' + esc(MURDER_CASE.script) + '</div>' +
        '<button class="games-primary" type="button" data-sm-read>阅读完毕</button></div>';
    }
    if (g.phase === 1) {
      return '<div class="sm-card"><div class="sm-card-label">人物介绍</div>' +
        g.roles.map(function (r) {
          return '<div class="sm-intro"><b>' + esc(r.name) + '</b><span>' + esc(r.identity) + '</span></div>';
        }).join('') +
        '<button class="games-primary" type="button" data-sm-next>进入搜证</button></div>';
    }
    if (g.phase === 2 || g.phase === 4) {
      return smSearchHtml();
    }
    if (g.phase === 3 || g.phase === 5) {
      return smDiscussHtml(g.phase === 5);
    }
    if (g.phase === 6) {
      return '<div class="sm-card"><div class="sm-card-label">最终指认</div><div class="sm-card-sub">选择你认为杀害徐老爷的人。</div>' +
        '<div class="sm-accuse">' + g.roles.map(function (r) {
          return '<button class="sm-accuse-btn" data-sm-accuse="' + esc(r.name) + '">' + esc(r.name) + '<small>' + esc(r.identity) + '</small></button>';
        }).join('') + '</div></div>';
    }
    return smTruthHtml();
  }

  function smSearchHtml() {
    var g = S.game;
    var limit = g.phase === 2 ? 3 : 2;
    var required = g.phase === 2 ? 3 : 5;
    var available = MURDER_CASE.clues.filter(function (c) { return g.found.indexOf(c.id) < 0; });
    var cards = available.map(function (c) {
      return '<button class="sm-clue" data-sm-clue="' + c.id + '"><b>' + esc(c.name) + '</b><span>' + esc(c.text) + '</span></button>';
    }).join('');
    var found = g.found.map(function (id) {
      var c = MURDER_CASE.clues.filter(function (x) { return x.id === id; })[0];
      return c ? '<div class="sm-found"><b>' + esc(c.name) + '</b><span>' + esc(c.text) + '</span></div>' : '';
    }).join('');
    return '<div class="sm-card"><div class="sm-card-label">' + (g.phase === 2 ? '搜证 · 选 3 个地点' : '深搜 · 再选 2 个地点') + '</div>' +
      '<div class="sm-clue-grid">' + cards + '</div>' +
      (found ? '<div class="sm-found-list">' + found + '</div>' : '') +
      '<div class="sm-search-count">已找到 <b>' + g.found.length + '</b> / 11 条线索</div>' +
      '<button class="games-primary" type="button" data-sm-next' + (g.found.length >= required ? '' : ' disabled') + '>进入讨论</button></div>';
  }

  function smDiscussHtml(final) {
    var g = S.game;
    var lines = g.logs.map(function (l) {
      return '<div class="sm-say"><b>' + esc(l.name) + '</b><span>' + esc(l.text) + '</span></div>';
    }).join('');
    return '<div class="sm-card"><div class="sm-card-label">' + (final ? '最后一轮讨论' : '讨论') + '</div>' +
      (lines || '<div class="sm-empty">还没有人发言，先看看搜到的线索。</div>') +
      '<div class="sg-input-wrap"><input class="games-input sg-input" id="sm-input" type="text" autocomplete="off" placeholder="你说点什么…">' +
      '<button class="games-send" type="button" id="sm-send">发言</button></div>' +
      '<button class="games-primary" type="button" data-sm-next>进入' + (final ? '指认' : '深搜') + '</button></div>';
  }

  function smTruthHtml() {
    var g = S.game;
    return '<div class="sm-card sm-truth"><div class="sm-card-label">真相</div>' +
      '<div class="sm-truth-title">真凶是 ' + esc(g.roles[0].name) + '</div>' +
      '<div class="sm-script">' + esc(MURDER_CASE.script) + '</div>' +
      '<div class="sm-truth-line">' + (g.accuse === g.roles[0].name ? '你指认了自己。' : '你指认了 ' + esc(g.accuse || '—') + '，但真正的凶手是你。') + '</div>' +
      '<button class="games-primary" type="button" data-sm-again>再开一局</button>' +
      '<button class="games-secondary" type="button" data-sm-exit>回游戏列表</button></div>';
  }

  function smBind() {
    var r = root();
    if (!r || !S.game) return;
    var g = S.game;
    var read = r.querySelector('[data-sm-read]');
    if (read) read.addEventListener('click', function () { g.phase = 1; smRender(); });
    var next = r.querySelector('[data-sm-next]');
    if (next) next.addEventListener('click', function () {
      if (next.disabled) return;
      if (g.phase === 1) { g.phase = 2; }
      else if (g.phase === 2) { g.phase = 3; smAddDiscussion(false); }
      else if (g.phase === 3) { g.phase = 4; }
      else if (g.phase === 4) { g.phase = 5; smAddDiscussion(true); }
      else if (g.phase === 5) { g.phase = 6; }
      smRender();
    });
    r.querySelectorAll('[data-sm-clue]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-sm-clue');
        if (g.found.indexOf(id) >= 0) return;
        var max = g.phase === 2 ? 3 : 5;
        if (g.found.length >= max) return;
        g.found.push(id);
        smRender();
      });
    });
    r.querySelectorAll('[data-sm-accuse]').forEach(function (b) {
      b.addEventListener('click', function () {
        g.accuse = b.getAttribute('data-sm-accuse');
        g.phase = 7;
        smRender();
      });
    });
    var send = r.querySelector('#sm-send');
    var input = r.querySelector('#sm-input');
    if (send && input) {
      send.addEventListener('click', function () {
        if (!input.value.trim()) return;
        g.logs.push({ name: '你', text: input.value.trim() });
        smRender();
      });
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send.click(); } });
    }
    var again = r.querySelector('[data-sm-again]');
    if (again) again.addEventListener('click', smStart);
    var exit = r.querySelector('[data-sm-exit]');
    if (exit) exit.addEventListener('click', function () { stop(); if (window.GamesApp) window.GamesApp.exitToHub(); });
  }

  function smAddDiscussion(final) {
    var g = S.game;
    var clues = g.found.map(function (id) {
      return MURDER_CASE.clues.filter(function (c) { return c.id === id; })[0];
    }).filter(Boolean);
    g.roles.filter(function (r) { return !r.isUser; }).forEach(function (r, i) {
      var clue = clues[(i + (final ? 2 : 0)) % Math.max(1, clues.length)];
      var line;
      if (r.name === '徐怀安') line = '我觉得张忠最可疑。钟楼修缮那晚只有他在场，账本又刚好记了夜工。';
      else if (r.name === '林沉香') line = '陈医生，你今晚为什么一直看时间？徐老爷出事前，最后见的人是你。';
      else if (r.name === '张忠') line = '我承认我那晚去过钟楼，但我是去关窗。倒是大少爷的怀表停在 22:18，太巧了。';
      if (clue && !final) line = '我看了' + clue.name + '：' + clue.text + ' ' + line;
      g.logs.push({ name: r.name, text: line });
    });
  }

  /* ============================================================
     对外接口
     ============================================================ */
  function stop() {
    clearTimer();
    S.type = '';
    S.game = null;
  }

  function start(gameId) {
    if (gameId === 'werewolf') { wwStart(); return true; }
    if (gameId === 'scriptmurder') { smStart(); return true; }
    return false;
  }

  window.SocialGames = { start: start, stop: stop };
})();
