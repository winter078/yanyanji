/* 语音条（真录音）
 * 按住输入框里的波形键说话 -> MediaRecorder 录音 -> 存 IndexedDB -> 聊天里出现一条能播放的语音条。
 * 录音时同时开一次语音识别，尽量拿到文字转写；拿不到就只发一条时长语音，不阻塞。
 * 不做上传：音频只在本机 IndexedDB 里。
 */
(function () {
  'use strict';

  var VERSION = '20261224-0230a';
  var DB_NAME = 'momo_voice_notes';
  var DB_STORE = 'notes';
  var DB_VER = 1;
  var MAX_SECONDS = 60;
  var MIN_MS = 700;
  var MAX_NOTES = 240;
  var MAX_BYTES = 60 * 1024 * 1024;

  var dbPromise = null;
  var memStore = null; // IndexedDB 不可用时的兜底（只在本次会话有效）

  var rec = {
    media: null,
    stream: null,
    chunks: [],
    mime: '',
    startedAt: 0,
    timer: 0,
    cancelled: false,
    active: false,
    speech: null,
    finalText: '',
    interim: ''
  };

  var player = { audio: null, id: '', el: null, url: '' };

  function toast(message) {
    var el = document.createElement('div');
    el.className = 'vn-toast';
    el.innerText = message;
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('is-out'); }, 1800);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2200);
  }

  /* ---------- 本地存储 ---------- */

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('no-idb')); return; }
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          var st = db.createObjectStore(DB_STORE, { keyPath: 'id' });
          st.createIndex('createdAt', 'createdAt');
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('idb-open-failed')); };
    }).catch(function (err) {
      memStore = memStore || new Map();
      throw err;
    });
    return dbPromise;
  }

  function putNote(note) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(note);
        tx.oncomplete = function () { resolve(note); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      memStore = memStore || new Map();
      memStore.set(note.id, note);
      return note;
    });
  }

  function getNote(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readonly');
        var req = tx.objectStore(DB_STORE).get(id);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () {
      return (memStore && memStore.get(id)) || null;
    });
  }

  function allNotes() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readonly');
        var req = tx.objectStore(DB_STORE).getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () { return memStore ? Array.from(memStore.values()) : []; });
  }

  function deleteNote(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(id);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () {
      if (memStore) memStore.delete(id);
      return false;
    });
  }

  // 只留最近的若干条，避免 IndexedDB 越攒越大
  function pruneNotes() {
    return allNotes().then(function (list) {
      if (!list || list.length <= MAX_NOTES) return 0;
      var sorted = list.slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      var keep = [];
      var bytes = 0;
      for (var i = 0; i < sorted.length; i++) {
        var size = (sorted[i].blob && sorted[i].blob.size) || 0;
        if (i >= MAX_NOTES || bytes + size > MAX_BYTES) { keep.push(sorted[i]); continue; }
        bytes += size;
      }
      keep.forEach(function (n) { deleteNote(n.id); });
      return keep.length;
    }).catch(function () { return 0; });
  }

  /* ---------- 录音浮层 ---------- */

  var overlayEl = null;

  function ensureOverlay() {
    if (overlayEl && overlayEl.parentNode) return overlayEl;
    var wrap = document.createElement('div');
    wrap.className = 'vn-overlay';
    wrap.id = 'vn-overlay';

    var card = document.createElement('div');
    card.className = 'vn-card';

    var wave = document.createElement('div');
    wave.className = 'vn-wave';
    for (var i = 0; i < 9; i++) {
      var bar = document.createElement('span');
      bar.style.animationDelay = (i * 0.09).toFixed(2) + 's';
      wave.appendChild(bar);
    }

    var time = document.createElement('div');
    time.className = 'vn-time';
    time.innerText = '0:00';

    var hint = document.createElement('div');
    hint.className = 'vn-hint';
    hint.innerText = '松开发送 · 上滑取消';

    card.appendChild(wave);
    card.appendChild(time);
    card.appendChild(hint);
    wrap.appendChild(card);
    document.body.appendChild(wrap);
    overlayEl = wrap;
    return wrap;
  }

  function setOverlayState(kind) {
    var el = ensureOverlay();
    el.classList.toggle('is-cancel', kind === 'cancel');
    var hint = el.querySelector('.vn-hint');
    if (hint) hint.innerText = kind === 'cancel' ? '松开取消' : '松开发送 · 上滑取消';
  }

  function showOverlay() {
    var el = ensureOverlay();
    el.classList.add('is-open');
    setOverlayState('rec');
  }

  function hideOverlay() {
    if (!overlayEl) return;
    overlayEl.classList.remove('is-open', 'is-cancel');
  }

  function setOverlayTime(ms) {
    if (!overlayEl) return;
    var t = overlayEl.querySelector('.vn-time');
    if (t) t.innerText = formatClock(ms);
  }

  function formatClock(ms) {
    var total = Math.max(0, Math.round(ms / 1000));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' + s : String(s));
  }

  /* ---------- 录音 ---------- */

  function pickMime() {
    if (!window.MediaRecorder || typeof MediaRecorder.isTypeSupported !== 'function') return '';
    var list = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < list.length; i++) {
      try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
    }
    return '';
  }

  function startSpeechRecognition() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    try {
      var r = new SR();
      r.lang = 'zh-CN';
      r.continuous = true;
      r.interimResults = true;
      r.maxAlternatives = 1;
      r.onresult = function (event) {
        var finalPart = '';
        var interim = '';
        for (var i = event.resultIndex; i < event.results.length; i++) {
          var seg = event.results[i][0] ? (event.results[i][0].transcript || '') : '';
          if (event.results[i].isFinal) finalPart += seg;
          else interim += seg;
        }
        if (finalPart) rec.finalText = (rec.finalText + finalPart).trim();
        rec.interim = interim;
      };
      r.onerror = function () {};
      r.onend = function () {
        if (!rec.active) return;
        try { r.start(); } catch (e) {}
      };
      r.start();
      return r;
    } catch (e) {
      return null;
    }
  }

  function stopSpeechRecognition() {
    var r = rec.speech;
    rec.speech = null;
    if (!r) return;
    try { r.onend = null; r.abort(); } catch (e) {}
  }

  function startTimer() {
    clearInterval(rec.timer);
    rec.timer = setInterval(function () {
      var ms = Date.now() - rec.startedAt;
      setOverlayTime(ms);
      if (ms >= MAX_SECONDS * 1000) finish(false, true);
    }, 200);
  }

  function start() {
    if (rec.active || rec.pending) return Promise.resolve(false);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      toast('这个浏览器不支持录音');
      return Promise.resolve(false);
    }
    rec.pending = true;
    rec.cancelled = false;
    rec.chunks = [];
    rec.finalText = '';
    rec.interim = '';
    showOverlay();
    setOverlayTime(0);

    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
    }).then(function (stream) {
      rec.pending = false;
      if (rec.cancelled) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        hideOverlay();
        return false;
      }
      rec.stream = stream;
      rec.mime = pickMime();
      try {
        rec.media = rec.mime ? new MediaRecorder(stream, { mimeType: rec.mime, audioBitsPerSecond: 32000 })
          : new MediaRecorder(stream);
      } catch (e) {
        rec.media = null;
      }
      if (!rec.media) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        rec.stream = null;
        hideOverlay();
        toast('这台设备录不了音');
        return false;
      }
      rec.mime = rec.media.mimeType || rec.mime || 'audio/webm';
      rec.media.ondataavailable = function (event) {
        if (event.data && event.data.size > 0) rec.chunks.push(event.data);
      };
      try { rec.media.start(250); } catch (e) {}
      rec.active = true;
      rec.startedAt = Date.now();
      startTimer();
      rec.speech = startSpeechRecognition();
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {} }
      return true;
    }).catch(function (err) {
      rec.pending = false;
      hideOverlay();
      var name = err && err.name ? err.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') toast('麦克风权限被拒绝了');
      else if (name === 'NotFoundError') toast('没找到麦克风');
      else toast('录音没开起来');
      return false;
    });
  }

  function stopStream() {
    if (rec.stream) {
      try { rec.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      rec.stream = null;
    }
  }

  function finish(cancelled, auto) {
    if (rec.pending) {
      rec.cancelled = true;
      return;
    }
    if (!rec.active && !rec.media) {
      hideOverlay();
      return;
    }
    var ms = rec.startedAt ? (Date.now() - rec.startedAt) : 0;
    rec.active = false;
    clearInterval(rec.timer);
    rec.timer = 0;
    stopSpeechRecognition();
    hideOverlay();
    stopStream();

    var media = rec.media;
    rec.media = null;
    if (!media) return;

    var done = function () {
      if (cancelled) {
        rec.chunks = [];
        toast('已取消');
        return;
      }
      if (ms < MIN_MS) {
        rec.chunks = [];
        toast('说话太短了');
        return;
      }
      var chunks = rec.chunks.slice();
      rec.chunks = [];
      if (!chunks.length) { toast('没录到声音'); return; }
      var blob = new Blob(chunks, { type: rec.mime || 'audio/webm' });
      if (blob.size < 600) { toast('没录到声音'); return; }
      var dur = Math.max(1, Math.min(MAX_SECONDS, Math.round(ms / 1000)));
      var transcript = ((rec.finalText || '') + ' ' + (rec.interim || '')).replace(/\s+/g, ' ').trim();
      var note = {
        id: 'vn' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        blob: blob,
        mime: blob.type,
        dur: dur,
        transcript: transcript,
        createdAt: Date.now()
      };
      putNote(note).then(function () {
        pruneNotes();
        if (typeof window.__momSendVoiceNote === 'function') {
          window.__momSendVoiceNote({ noteId: note.id, duration: dur, transcript: transcript });
        } else {
          toast('聊天页还没准备好，过一会儿再试');
        }
      });
    };

    try {
      media.onstop = done;
      if (media.state !== 'inactive') media.stop();
      else done();
    } catch (e) {
      done();
    }
    if (auto) toast('到 60 秒了，先发出去');
  }

  function cancel() {
    rec.cancelled = true;
    if (rec.pending) return;
    finish(true);
  }

  /* ---------- 播放 ---------- */

  function stopPlayback() {
    if (player.audio) {
      try { player.audio.pause(); } catch (e) {}
    }
    if (player.el) player.el.classList.remove('is-playing');
    if (player.url) {
      try { URL.revokeObjectURL(player.url); } catch (e) {}
    }
    player = { audio: null, id: '', el: null, url: '' };
  }

  function toggle(id, el) {
    if (!id) return;
    if (player.id === id && player.audio) {
      stopPlayback();
      return;
    }
    stopPlayback();
    getNote(id).then(function (note) {
      if (!note || !note.blob) { toast('这条语音的音频在本机找不到了'); return; }
      var url = URL.createObjectURL(note.blob);
      var audio = new Audio();
      audio.preload = 'auto';
      audio.src = url;
      player = { audio: audio, id: id, el: el || null, url: url };
      if (el) el.classList.add('is-playing');
      audio.onended = function () { stopPlayback(); };
      audio.onerror = function () { stopPlayback(); toast('这条语音放不出来'); };
      var started = audio.play();
      if (started && typeof started.catch === 'function') {
        started.catch(function () { stopPlayback(); toast('再点一下试试'); });
      }
    }).catch(function () { toast('这条语音的音频在本机找不到了'); });
  }

  /* ---------- 按住按钮 ---------- */

  function bindButton(btn) {
    if (!btn || btn.__vnBound) return;
    btn.__vnBound = true;
    var startY = 0;
    var pressing = false;

    function onDown(event) {
      if (event.button !== undefined && event.button !== 0) return;
      if (rec.active || rec.pending) return;
      pressing = true;
      startY = event.clientY || 0;
      try { btn.setPointerCapture && btn.setPointerCapture(event.pointerId); } catch (e) {}
      btn.classList.add('is-holding');
      start();
      if (event.cancelable) event.preventDefault();
    }

    function onMove(event) {
      if (!pressing) return;
      var dy = (event.clientY || 0) - startY;
      if (dy < -56) setOverlayState('cancel');
      else setOverlayState('rec');
      if (event.cancelable) event.preventDefault();
    }

    function onUp(event) {
      if (!pressing) return;
      pressing = false;
      btn.classList.remove('is-holding');
      var dy = (event.clientY || 0) - startY;
      if (dy < -56) cancel();
      else finish(false);
      if (event && event.cancelable) event.preventDefault();
    }

    btn.addEventListener('pointerdown', onDown);
    btn.addEventListener('pointermove', onMove);
    btn.addEventListener('pointerup', onUp);
    btn.addEventListener('pointercancel', function () { if (pressing) { pressing = false; btn.classList.remove('is-holding'); cancel(); } });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // 老浏览器兜底
    btn.addEventListener('touchstart', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
  }

  function markPressingButtons() {
    var list = document.querySelectorAll('.wechat-inline-vnote');
    for (var i = 0; i < list.length; i++) bindButton(list[i]);
  }

  function init() {
    markPressingButtons();
    // 聊天页面懒加载慢一点时兜底再找几次；找到就停，不做常驻轮询。
    var tries = 0;
    var timer = setInterval(function () {
      markPressingButtons();
      tries++;
      if (tries > 30) clearInterval(timer);
    }, 700);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.VoiceNote = {
    version: VERSION,
    start: start,
    finish: function () { finish(false); },
    cancel: cancel,
    toggle: toggle,
    stop: stopPlayback,
    getNote: getNote,
    list: allNotes,
    remove: deleteNote,
    isRecording: function () { return !!rec.active; }
  };
  window.__momoVoiceNoteVersion = VERSION;
})();
