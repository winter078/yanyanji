/* 聊天提示音：发送一声短“咻”，接收两声轻“叮咚”。纯 Web Audio，无外部音频文件。 */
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

  // 发送：气声“咻”，带一点向上收的尾音，约 0.14 秒
  function send() {
    if (!canPlay('send', 220)) return;
    var c = audio();
    if (!c) return;
    var t = c.currentTime + 0.01;
    var dur = 0.14;
    var sr = c.sampleRate;
    var n = Math.floor(sr * dur);
    var buf = c.createBuffer(1, n, sr);
    var data = buf.getChannelData(0);
    for (var i = 0; i < n; i++) {
      var p = i / n;
      var env = Math.sin(Math.min(1, p / 0.16) * Math.PI / 2) * Math.pow(1 - p, 2.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    var src = c.createBufferSource();
    src.buffer = buf;
    var bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.85;
    bp.frequency.setValueAtTime(650, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.88);
    var gain = c.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.01);

    // 一点点低频“气流”，让声音不那么像白噪音
    var osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(1280, t + dur);
    var og = c.createGain();
    og.gain.setValueAtTime(0.035, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(og);
    og.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  function bell(c, freq, start, dur, vol) {
    var osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    var gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(start);
    osc.stop(start + dur + 0.01);

    // 高八度泛音，模拟小铃声的“叮”
    var h = c.createOscillator();
    h.type = 'sine';
    h.frequency.setValueAtTime(freq * 2.02, start);
    var hg = c.createGain();
    hg.gain.setValueAtTime(0.0001, start);
    hg.gain.linearRampToValueAtTime(vol * 0.18, start + 0.005);
    hg.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.7);
    h.connect(hg);
    hg.connect(c.destination);
    h.start(start);
    h.stop(start + dur + 0.01);
  }

  // 接收：“叮—咚”，高音短、低音稍长，约 0.24 秒
  function receive() {
    if (!canPlay('receive', 380)) return;
    var c = audio();
    if (!c) return;
    var t = c.currentTime + 0.01;
    bell(c, 1046.5, t, 0.11, 0.075);
    bell(c, 784.0, t + 0.095, 0.16, 0.065);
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
