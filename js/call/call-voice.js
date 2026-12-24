/* 通话语音耳朵：按住录音 -> ElevenLabs 识别（走 /api/tts/eleven-stt 代理）-> 得到文字
 * 设计原则：
 * 1. 不替 call.js 做通话逻辑，只负责「录一段声音、换回一句文字」；
 * 2. 没配 ElevenLabs Key、或浏览器不支持录音时 enabled() 直接为 false，通话页继续用原来的浏览器识别；
 * 3. 按下麦克风先把角色正在念的声音掐掉（手动打断），再去听；
 * 4. 每次识别把用量记在本机，方便以后接到控制台的额度卡上。
 * 5. 免提模式（autoListen）：通话中一直听着，角色念话时你一张嘴就打断它、直接开始录你的，
 *    说完静音 0.8 秒自动结束并转成文字——不用按住按钮，这就是「近似真流式」。 */
(function () {
  'use strict';

  var VERSION = '20261224-0350a';
  var CONFIG_KEY = 'momo_tts_config_v1';
  var USAGE_KEY = 'momo_call_voice_usage_v1';
  var MIN_MS = 500;
  var MAX_MS = 60000;

  var rec = {
    media: null,
    stream: null,
    ownStream: false,
    chunks: [],
    mime: '',
    startedAt: 0,
    timer: 0,
    pending: false
  };

  // 免提监听状态
  var TICK_MS = 40;
  var SPEECH_HOLD_MS = 180;   // 连续超过阈值多久算「你在说话」
  var SPEECH_HOLD_AI_MS = 320; // 角色正在念时的门槛（更保守，防回声自触发）
  var SPEECH_GAP_MS = 320;    // 字间/换气的短暂回落不算「停了」
  var SILENCE_MS = 800;       // 静音多久算这句说完
  var AI_GUARD_MS = 420;      // 角色开口后这段时间不判打断（等回声消除稳定）
  var AUTO_MIN_MS = 450;

  var auto = {
    on: false,
    opts: null,
    stream: null,
    ctx: null,
    analyser: null,
    data: null,
    timer: 0,
    floor: 0.012,
    loudSince: 0,
    quietSince: 0,
    speaking: false,
    media: null,
    chunks: [],
    mime: '',
    startedAt: 0,
    aiSpeaking: false,
    aiGuardUntil: 0,
    busyTranscribe: false
  };

  function readJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') || {}; } catch (e) { return {}; }
  }

  function elevenKey() {
    var cfg = readJson(CONFIG_KEY);
    return String(cfg.elevenKey || '').trim();
  }

  function supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }

  function enabled() {
    return supported() && !!elevenKey();
  }

  function interrupt() {
    try {
      if (window.CharVoice && typeof window.CharVoice.stop === 'function') window.CharVoice.stop();
    } catch (e) {}
  }

  function pickMime() {
    if (!window.MediaRecorder || typeof MediaRecorder.isTypeSupported !== 'function') return '';
    var list = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
    for (var i = 0; i < list.length; i++) {
      try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
    }
    return '';
  }

  function openStream() {
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
    });
  }

  function killStream(stream) {
    if (!stream) return;
    try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
  }

  function stopStream() {
    if (rec.stream && rec.ownStream) killStream(rec.stream);
    rec.stream = null;
    rec.ownStream = false;
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var s = String(reader.result || '');
        var i = s.indexOf(',');
        resolve(i >= 0 ? s.slice(i + 1) : s);
      };
      reader.onerror = function () { reject(reader.error || new Error('read-failed')); };
      reader.readAsDataURL(blob);
    });
  }

  function noteUsage(seconds, chars) {
    var u = readJson(USAGE_KEY);
    u.calls = (Number(u.calls) || 0) + 1;
    u.seconds = Math.round(((Number(u.seconds) || 0) + (Number(seconds) || 0)) * 10) / 10;
    u.chars = (Number(u.chars) || 0) + (Number(chars) || 0);
    u.lastAt = Date.now();
    try { localStorage.setItem(USAGE_KEY, JSON.stringify(u)); } catch (e) {}
  }

  // 把一段声音上传到 /api/tts/eleven-stt，换回文字
  function transcribe(chunks, mime, ms) {
    if (!chunks || !chunks.length) return Promise.resolve({ ok: false, error: '没录到声音' });
    var blob = new Blob(chunks, { type: mime || 'audio/webm' });
    if (blob.size < 700) return Promise.resolve({ ok: false, error: '没录到声音' });
    return blobToBase64(blob).then(function (b64) {
      var ctrl = new AbortController();
      var killer = setTimeout(function () { ctrl.abort(); }, 50000);
      return fetch('/api/tts/eleven-stt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: elevenKey(), audio: b64, mime: blob.type || mime || 'audio/webm' }),
        signal: ctrl.signal
      }).then(function (res) {
        clearTimeout(killer);
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || !data || data.error) {
            return { ok: false, error: (data && data.error) || ('识别失败（' + res.status + '）') };
          }
          var text = String(data.text || '').trim();
          if (!text) return { ok: false, error: '没听清，再说一次' };
          var seconds = Math.max(1, Math.round(ms / 1000));
          noteUsage(seconds, text.length);
          return { ok: true, text: text, seconds: seconds, ms: ms, chars: text.length, language: data.language || '' };
        });
      }).catch(function () {
        clearTimeout(killer);
        return { ok: false, error: ctrl.signal.aborted ? '识别太久了，再说一次' : '识别没连上，检查一下网络' };
      });
    }).catch(function () { return { ok: false, error: '录音处理失败了' }; });
  }

  function start() {
    if (rec.media || rec.pending) return Promise.resolve(false);
    if (!enabled()) return Promise.resolve(false);
    interrupt();
    rec.pending = true;
    rec.chunks = [];
    var reuse = !!(auto.stream && auto.stream.active);
    var getter = reuse ? Promise.resolve(auto.stream) : openStream();
    return getter.then(function (stream) {
      rec.pending = false;
      rec.stream = stream;
      rec.ownStream = !reuse;
      var mime = pickMime();
      try {
        rec.media = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
      } catch (e) {
        rec.media = null;
      }
      if (!rec.media) {
        stopStream();
        return false;
      }
      rec.mime = rec.media.mimeType || mime || 'audio/webm';
      rec.media.ondataavailable = function (event) {
        if (event.data && event.data.size > 0) rec.chunks.push(event.data);
      };
      try { rec.media.start(250); } catch (e) {}
      rec.startedAt = Date.now();
      return true;
    }).catch(function () {
      rec.pending = false;
      stopStream();
      return false;
    });
  }

  function isRecording() {
    return !!rec.media;
  }

  function stop() {
    if (rec.pending) {
      rec.pending = false;
      return Promise.resolve({ ok: false, error: '录音还没开起来，再说一次' });
    }
    var media = rec.media;
    if (!media) return Promise.resolve({ ok: false, error: '没有正在录的音' });
    rec.media = null;
    var ms = rec.startedAt ? (Date.now() - rec.startedAt) : 0;
    clearTimeout(rec.timer);
    stopStream();

    return new Promise(function (resolve) {
      var settled = false;
      var done = function () {
        if (settled) return;
        settled = true;
        var chunks = rec.chunks.slice();
        rec.chunks = [];
        if (ms < MIN_MS) return resolve({ ok: false, error: '太短了，没听清' });
        transcribe(chunks, rec.mime, ms).then(resolve);
      };
      try {
        media.onstop = done;
        if (media.state !== 'inactive') media.stop();
        else done();
      } catch (e) {
        done();
      }
      // 兜底：MediaRecorder 不回调 onstop 时也要收尾
      setTimeout(function () { if (media.state === 'inactive') done(); }, 1500);
    });
  }

  function cancel() {
    rec.pending = false;
    var media = rec.media;
    rec.media = null;
    rec.chunks = [];
    clearTimeout(rec.timer);
    stopStream();
    if (media) {
      try { media.onstop = null; if (media.state !== 'inactive') media.stop(); } catch (e) {}
    }
  }

  // ---------- 免提模式 ----------

  function autoOpts(key) {
    if (!auto.opts) return null;
    var fn = auto.opts[key];
    return typeof fn === 'function' ? fn : null;
  }

  function aiSpeakingNow() {
    var fn = autoOpts('isAiSpeaking');
    try { return fn ? !!fn() : false; } catch (e) { return false; }
  }

  function thresholdFor(aiSpeak) {
    if (!aiSpeak) {
      var t0 = auto.floor * 2.8;
      return t0 < 0.018 ? 0.018 : t0;
    }
    // 角色正在念：它自己的声音会漏进麦克风，门槛按「开口前测到的回声」往上抬
    var t = Math.max(auto.floor * 4.2, 0.05, (auto.echoBase || 0) * 1.7);
    return t;
  }

  function readLevel() {
    if (!auto.analyser || !auto.data) return 0;
    auto.analyser.getByteTimeDomainData(auto.data);
    var sum = 0;
    for (var i = 0; i < auto.data.length; i++) {
      var v = (auto.data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / auto.data.length);
  }

  function beginAutoCapture() {
    auto.chunks = [];
    auto.err = '';
    var mime = pickMime();
    try {
      auto.media = mime ? new MediaRecorder(auto.stream, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(auto.stream);
    } catch (e) {
      auto.media = null;
      auto.err = 'ctor:' + (e && e.message ? e.message : e);
    }
    if (!auto.media) return false;
    auto.mime = auto.media.mimeType || mime || 'audio/webm';
    auto.media.ondataavailable = function (event) {
      if (event.data && event.data.size > 0) auto.chunks.push(event.data);
    };
    try { auto.media.start(250); } catch (e) { auto.err = 'start:' + (e && e.message ? e.message : e); }
    auto.startedAt = Date.now();
    auto.quietSince = 0;
    return true;
  }

  function finishAutoCapture() {
    var media = auto.media;
    auto.media = null;
    auto.speaking = false;
    if (!media) return;
    var ms = auto.startedAt ? (Date.now() - auto.startedAt) : 0;
    var done = function () {
      var chunks = auto.chunks.slice();
      auto.chunks = [];
      if (ms < AUTO_MIN_MS || !chunks.length) {
        auto.busyTranscribe = false;
        var tooShort = autoOpts('onTooShort');
        if (tooShort) { try { tooShort(); } catch (e) {} }
        return;
      }
      auto.busyTranscribe = true;
      transcribe(chunks, auto.mime, ms).then(function (res) {
        auto.busyTranscribe = false;
        var cb = autoOpts('onResult');
        if (cb) { try { cb(res, ms); } catch (e) {} }
      }, function () {
        auto.busyTranscribe = false;
        var cb = autoOpts('onResult');
        if (cb) { try { cb({ ok: false, error: '录音处理失败了' }, ms); } catch (e) {} }
      });
    };
    try {
      media.onstop = done;
      if (media.state !== 'inactive') media.stop();
      else done();
    } catch (e) { done(); }
    setTimeout(function () { if (media.state === 'inactive') done(); }, 1200);
  }

  function abortAutoCapture() {
    var media = auto.media;
    auto.media = null;
    auto.speaking = false;
    auto.chunks = [];
    if (media) {
      try { media.onstop = null; if (media.state !== 'inactive') media.stop(); } catch (e) {}
    }
  }

  function tick() {
    if (!auto.on) return;
    auto.ticks = (auto.ticks || 0) + 1;
    auto.log = auto.log || [];
    var now = Date.now();
    var lvl = readLevel();
    var aiSpeak = aiSpeakingNow();
    if (aiSpeak && !auto.aiSpeaking) {
      auto.aiGuardUntil = now + AI_GUARD_MS;
      auto.echoBase = 0;
      auto.echoSamples = 0;
    }
    auto.aiSpeaking = aiSpeak;
    if (aiSpeak && (auto.echoSamples || 0) < 8) {
      auto.echoBase = Math.max(auto.echoBase || 0, lvl);
      auto.echoSamples = (auto.echoSamples || 0) + 1;
    }

    var canStart = autoOpts('canStart');
    var allowed = (canStart ? !!canStart() : true) && !auto.busyTranscribe;

    if (auto.speaking) {
      // 已经在录：等静音
      var quietLimit = thresholdFor(false) * 0.85;
      if (lvl > quietLimit) {
        auto.quietSince = 0;
      } else if (!auto.quietSince) {
        auto.quietSince = now;
      }
      if (auto.quietSince && now - auto.quietSince >= SILENCE_MS) {
        finishAutoCapture();
      }
      return;
    }

    if (!allowed) {
      auto.loudSince = 0;
      if (!aiSpeak) auto.floor = Math.min(0.05, auto.floor * 0.94 + lvl * 0.06);
      return;
    }

    if (now < auto.aiGuardUntil) { auto.loudSince = 0; return; }

    var hold = aiSpeak ? SPEECH_HOLD_AI_MS : SPEECH_HOLD_MS;
    if (lvl > thresholdFor(aiSpeak)) {
      if (!auto.loudSince) auto.loudSince = now;
      auto.quietAt = 0;
    } else {
      // 说话中间本来就有换气/字间空档：短于 GAP_MS 的回落不算「停了」
      if (auto.loudSince) {
        if (!auto.quietAt) auto.quietAt = now;
        if (now - auto.quietAt >= SPEECH_GAP_MS) { auto.loudSince = 0; auto.quietAt = 0; }
      }
      if (!aiSpeak) auto.floor = Math.min(0.05, auto.floor * 0.94 + lvl * 0.06);
    }
    if (auto.loudSince && now - auto.loudSince >= hold) {
      auto.loudSince = 0;
      auto.quietAt = 0;
      var began = beginAutoCapture();
      auto.log.push('trigger began=' + began + ' media=' + !!auto.media + ' err=' + auto.err);
      if (auto.log.length > 40) auto.log.shift();
      if (!began) return;
      auto.speaking = true;
      var onStart = autoOpts('onStart');
      if (onStart) { try { onStart(); } catch (e) { auto.log.push('onStart-err:' + e.message); } }
    }
  }

  function autoListen(opts) {
    if (!enabled()) return Promise.resolve(false);
    auto.opts = opts || {};
    if (auto.on) return Promise.resolve(true);
    return openStream().then(function (stream) {
      auto.stream = stream;
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        auto.ctx = new Ctx();
        var src = auto.ctx.createMediaStreamSource(stream);
        auto.analyser = auto.ctx.createAnalyser();
        auto.analyser.fftSize = 1024;
        auto.analyser.smoothingTimeConstant = 0.2;
        src.connect(auto.analyser);
        auto.data = new Uint8Array(auto.analyser.fftSize);
        if (auto.ctx.state === 'suspended') {
          auto.ctx.resume().catch(function () {});
        }
      } catch (e) {
        killStream(stream);
        auto.stream = null;
        return false;
      }
      auto.on = true;
      auto.floor = 0.012;
      auto.loudSince = 0;
      auto.quietSince = 0;
      auto.speaking = false;
      auto.aiSpeaking = false;
      auto.aiGuardUntil = 0;
      auto.timer = setInterval(tick, TICK_MS);
      return true;
    }).catch(function () { return false; });
  }

  function stopAutoListen() {
    auto.on = false;
    if (auto.timer) { clearInterval(auto.timer); auto.timer = 0; }
    abortAutoCapture();
    if (auto.ctx) {
      try { auto.ctx.close(); } catch (e) {}
      auto.ctx = null;
    }
    auto.analyser = null;
    auto.data = null;
    if (auto.stream) { killStream(auto.stream); auto.stream = null; }
    auto.opts = null;
    auto.busyTranscribe = false;
  }

  // 角色这一轮念完了 / 被打断时通知一声，避免刚开口就自触发
  function markAiSpeaking() {
    auto.aiGuardUntil = Date.now() + AI_GUARD_MS;
    auto.loudSince = 0;
  }

  function usage() {
    var u = readJson(USAGE_KEY);
    return {
      calls: Number(u.calls) || 0,
      seconds: Number(u.seconds) || 0,
      chars: Number(u.chars) || 0,
      lastAt: Number(u.lastAt) || 0
    };
  }

  function resetUsage() {
    try { localStorage.removeItem(USAGE_KEY); } catch (e) {}
  }

  window.CallVoice = {
    version: VERSION,
    enabled: enabled,
    isSupported: supported,
    start: start,
    stop: stop,
    cancel: cancel,
    interrupt: interrupt,
    isRecording: isRecording,
    autoListen: autoListen,
    stopAutoListen: stopAutoListen,
    isAutoListening: function () { return !!auto.on; },
    isAutoTranscribing: function () { return !!auto.busyTranscribe; },
    markAiSpeaking: markAiSpeaking,
    cancelAutoCapture: abortAutoCapture,
    usage: usage,
    resetUsage: resetUsage,
    // 调试用：看当前电平和门限，不参与业务
    _debug: function () {
      return {
        on: auto.on, level: readLevel(), floor: auto.floor,
        threshold: thresholdFor(aiSpeakingNow()), speaking: auto.speaking,
        ctx: auto.ctx ? auto.ctx.state : '', aiSpeaking: aiSpeakingNow(),
        ticks: auto.ticks || 0, timer: !!auto.timer,
        allowed: autoOpts('canStart') ? !!autoOpts('canStart')() : null,
        loudSince: auto.loudSince, guard: auto.aiGuardUntil - Date.now(), err: auto.err || '',
        log: (auto.log || []).slice(-8)
      };
    }
  };
  window.__momoCallVoiceVersion = VERSION;
})();
