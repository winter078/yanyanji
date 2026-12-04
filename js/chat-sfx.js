/* 聊天提示音：发送用 iOS 信息的 whoosh，接收用 Tri-tone（1-5-8 marimba）。
   纯 Web Audio 合成，不加载外部音频文件。 */
(function () {
  if (window.ChatSfx) return;

  var KEY = 'momo_chat_sfx';
  var ctx = null;
  var lastAt = { send: 0, receive: 0 };

  function enabled() {
    try { return localStorage.getItem(KEY) !== 'off'; } catch (e) { return true; }
  }

  function setEnabled(on) {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
    return !!on;
  }

  function audio() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') {
      try { ctx.resume(); } catch (e) {}
    }
    return ctx;
  }

  // 第一次用户触摸时就把音频上下文解锁，之后异步收到的回复也能响。
  function unlock() {
    try { audio(); } catch (e) {}
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (evt) {
    window.addEventListener(evt, unlock, { once: true, passive: true });
  });

  function canPlay(kind, gap) {
    if (!enabled()) return false;
    var now = Date.now();
    if (now - (lastAt[kind] || 0) < gap) return false;
    lastAt[kind] = now;
    return true;
  }

  // 发送：iOS 信息那种短促、向上收的气声 whoosh。
  function send() {
    if (!canPlay('send', 240)) return;
    var c = audio();
    if (!c) return;
    var t = c.currentTime + 0.01;
    var dur = 0.24;
    var sr = c.sampleRate;
    var n = Math.floor(sr * dur);
    var buf = c.createBuffer(1, n, sr);
    var data = buf.getChannelData(0);
    for (var i = 0; i < n; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    var src = c.createBufferSource();
    src.buffer = buf;

    // 主体：低一点的气流，慢慢向上扫
    var body = c.createBiquadFilter();
    body.type = 'bandpass';
    body.Q.value = 1.15;
    body.frequency.setValueAtTime(230, t);
    body.frequency.exponentialRampToValueAtTime(1450, t + dur * 0.82);

    var bodyGain = c.createGain();
    bodyGain.gain.setValueAtTime(0.0001, t);
    bodyGain.gain.linearRampToValueAtTime(0.10, t + 0.05);
    bodyGain.gain.linearRampToValueAtTime(0.095, t + 0.09);
    bodyGain.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(body);
    body.connect(bodyGain);
    bodyGain.connect(c.destination);

    // 空气层：更高的细碎风声，让 whoosh 不那么闷
    var air = c.createBiquadFilter();
    air.type = 'bandpass';
    air.Q.value = 0.75;
    air.frequency.setValueAtTime(1500, t);
    air.frequency.exponentialRampToValueAtTime(4200, t + dur * 0.88);

    var airGain = c.createGain();
    airGain.gain.setValueAtTime(0.0001, t);
    airGain.gain.linearRampToValueAtTime(0.04, t + 0.06);
    airGain.gain.linearRampToValueAtTime(0.035, t + 0.11);
    airGain.gain.linearRampToValueAtTime(0.0001, t + dur * 0.98);
    src.connect(air);
    air.connect(airGain);
    airGain.connect(c.destination);

    src.start(t);
    src.stop(t + dur + 0.01);

    // 一点点低频“气流”，收住尾音
    var osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(560, t + dur * 0.9);
    var og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(0.014, t + 0.05);
    og.gain.linearRampToValueAtTime(0.012, t + 0.10);
    og.gain.linearRampToValueAtTime(0.0001, t + dur);
    osc.connect(og);
    og.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  // 一颗 marimba 音：干净的主体 + 少量高次泛音 + 一记很轻的木头起音。
  function marimba(c, freq, start, dur, vol) {
    var partials = [
      { ratio: 1, amp: 1, decay: 1 },
      { ratio: 2.005, amp: 0.30, decay: 0.82 },
      { ratio: 3.01, amp: 0.14, decay: 0.62 },
      { ratio: 4.03, amp: 0.06, decay: 0.46 }
    ];
    partials.forEach(function (p) {
      var osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.ratio, start);
      var gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(vol * p.amp, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur * p.decay);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });

    // 木槌落下的那一下，很短，只留一点质感
    var sr = c.sampleRate;
    var n = Math.max(1, Math.floor(sr * 0.012));
    var buf = c.createBuffer(1, n, sr);
    var data = buf.getChannelData(0);
    for (var i = 0; i < n; i++) {
      var p = i / n;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 3);
    }
    var src = c.createBufferSource();
    src.buffer = buf;
    var bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(Math.min(4800, freq * 4.2), start);
    var clickGain = c.createGain();
    clickGain.gain.setValueAtTime(vol * 0.16, start);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.014);
    src.connect(bp);
    bp.connect(clickGain);
    clickGain.connect(c.destination);
    src.start(start);
    src.stop(start + 0.02);
  }

  // 接收：iOS 的 Tri-tone，1-5-8 marimba，D4 → A4 → D5。
  function receive() {
    if (!canPlay('receive', 420)) return;
    var c = audio();
    if (!c) return;
    var t = c.currentTime + 0.01;
    marimba(c, 293.66, t, 0.26, 0.072);
    marimba(c, 440.00, t + 0.072, 0.24, 0.064);
    marimba(c, 587.33, t + 0.144, 0.22, 0.055);
  }

  function preview(kind) {
    if (kind === 'receive') receive();
    else send();
  }

  window.ChatSfx = {
    send: send,
    receive: receive,
    preview: preview,
    enabled: enabled,
    setEnabled: setEnabled,
    state: function () { return ctx ? ctx.state : 'none'; },
    toggle: function () { return setEnabled(!enabled()); }
  };
})();
