/* 通话语音耳朵：按住录音 -> ElevenLabs 识别（走 /api/tts/eleven-stt 代理）-> 得到文字
 * 设计原则：
 * 1. 不替 call.js 做通话逻辑，只负责「录一段声音、换回一句文字」；
 * 2. 没配 ElevenLabs Key、或浏览器不支持录音时 enabled() 直接为 false，通话页继续用原来的浏览器识别；
 * 3. 按下麦克风先把角色正在念的声音掐掉（手动打断），再去听；
 * 4. 每次识别把用量记在本机，方便以后接到控制台的额度卡上。 */
(function () {
  'use strict';

  var VERSION = '20261224-0245a';
  var CONFIG_KEY = 'momo_tts_config_v1';
  var USAGE_KEY = 'momo_call_voice_usage_v1';
  var MIN_MS = 500;
  var MAX_MS = 60000;

  var rec = {
    media: null,
    stream: null,
    chunks: [],
    mime: '',
    startedAt: 0,
    timer: 0,
    pending: false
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

  function stopStream() {
    if (rec.stream) {
      try { rec.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      rec.stream = null;
    }
  }

  function start() {
    if (rec.media || rec.pending) return Promise.resolve(false);
    if (!enabled()) return Promise.resolve(false);
    interrupt();
    rec.pending = true;
    rec.chunks = [];
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
    }).then(function (stream) {
      rec.pending = false;
      rec.stream = stream;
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
      var done = function () {
        var chunks = rec.chunks.slice();
        rec.chunks = [];
        if (ms < MIN_MS) return resolve({ ok: false, error: '太短了，没听清' });
        if (!chunks.length) return resolve({ ok: false, error: '没录到声音' });
        var blob = new Blob(chunks, { type: rec.mime || 'audio/webm' });
        if (blob.size < 700) return resolve({ ok: false, error: '没录到声音' });
        blobToBase64(blob).then(function (b64) {
          var ctrl = new AbortController();
          var killer = setTimeout(function () { ctrl.abort(); }, 50000);
          return fetch('/api/tts/eleven-stt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ apiKey: elevenKey(), audio: b64, mime: blob.type || rec.mime || 'audio/webm' }),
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
          }).catch(function (err) {
            clearTimeout(killer);
            var aborted = ctrl.signal.aborted;
            return { ok: false, error: aborted ? '识别太久了，再说一次' : '识别没连上，检查一下网络' };
          });
        }).then(resolve).catch(function () { resolve({ ok: false, error: '录音处理失败了' }); });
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
    usage: usage,
    resetUsage: resetUsage
  };
  window.__momoCallVoiceVersion = VERSION;
})();
