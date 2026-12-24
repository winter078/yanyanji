/* ================= 语音通话 · 单聊 =================
   - 没有真实电话；通话记录只存文字
   - 按住说话仍由 voice-input.js 调用 SpeechRecognition，只取文字
   - 用户松手后文字直接进入通话气泡，再走原有单聊生成
   - 角色回复从 chatHistory 取出，渲染成通话气泡；气泡上的朗读键走角色语音 */
(function () {
  'use strict';

  var state = {
    open: false,
    active: false,
    busy: false,
    mode: 'incoming',
    startedAt: 0,
    timer: null,
    clockTimer: null,
    elapsed: 0,
    messages: 0,
    transcript: [],
    recordId: '',
    recordCharId: '',
    recordView: false,
    pendingRecordId: '',
    minimized: false,
    groupId: '',
    groupName: '',
    groupMembers: [],
    groupCall: false,
    groupTurn: 0,
    groupCallerId: '',
    incomingReason: '',
    replyMode: 'text',
    fromCallApp: false,
    sessionCharId: '',
    sessionCharName: '',
    sessionCharAvatar: '',
    videoCall: false,
    videoVision: false,
    visionUnsupported: false,
    cameraOn: false,
    cameraState: 'off',
    cameraStream: null,
    videoResumeAfterRestore: false
  };

  var els = {};
  var pickerGroup = null;
  var pickerSelected = [];
  var callSpeakQueue = [];
  var callSpeakBusy = false;

  function $(id) { return document.getElementById(id); }
  function app() {
    // store.js 的 appData 是全局词法绑定，不一定挂在 window 上。
    try { if (typeof appData !== 'undefined' && appData) return appData; } catch (e) {}
    return window.appData || {};
  }

  function activeChar() {
    try {
      return (typeof window.getActiveCharacter === 'function') ? window.getActiveCharacter() : null;
    } catch (e) { return null; }
  }

  function findCharacter(id) {
    if (!id) return null;
    try {
      var list = (typeof window.getCharacters === 'function') ? (window.getCharacters() || []) : [];
      for (var i = 0; i < list.length; i++) {
        if (list[i] && String(list[i].id) === String(id)) return list[i];
      }
    } catch (e) {}
    return null;
  }

  function callChar() {
    if (state.sessionCharId) {
      var sessionChar = findCharacter(state.sessionCharId);
      if (sessionChar) return sessionChar;
    }
    return activeChar();
  }

  function currentCharId() {
    var c = callChar();
    if (c && c.id) return String(c.id);
    if (state.sessionCharId) return String(state.sessionCharId);
    var a = app();
    return String(a.activeChatCharId || a.currentCharId || 'default');
  }

  function isOtherCharSession() {
    if (!state.sessionCharId) return false;
    var active = activeChar();
    return !active || String(active.id) !== String(state.sessionCharId);
  }

  function callHistoryForChar() {
    var id = currentCharId();
    var data = app();
    var active = activeChar();
    if (!isOtherCharSession() || (active && String(active.id) === String(id))) {
      return Array.isArray(data.chatHistory) ? data.chatHistory : [];
    }
    try {
      if (typeof window.getChatHistoryForChar === 'function') {
        var history = window.getChatHistoryForChar(id);
        if (Array.isArray(history) && history.length) return history;
      }
    } catch (e) {}
    var c = callChar();
    return (c && Array.isArray(c.chatHistory)) ? c.chatHistory : [];
  }

  function activeGroup() {
    if (state.groupId && typeof window.findGroup === 'function') {
      return window.findGroup(state.groupId);
    }
    return null;
  }

  function groupCardList(g) {
    var ids = (g && g.members) || [];
    var muted = (g && Array.isArray(g.mutedIds)) ? g.mutedIds : [];
    var cards = (typeof window.getCharacters === 'function') ? (window.getCharacters() || []) : [];
    return ids.map(function (id) {
      if (id === 'me') return null;
      return cards.filter(function (c) { return c && c.id === id; })[0] || null;
    }).filter(function (c) { return c && muted.indexOf(c.id) < 0; });
  }

  function groupMemberAvatar(m) {
    return (m && (m.avatar || m.avatarData)) || '';
  }

  function groupSelfAvatar() {
    var a = app();
    return localStorage.getItem('momo_user_avatar') || a.heroAvatar || a.userAvatar || a.momentsAvatar || '';
  }

  function groupSelfName() {
    var a = app();
    return a.userNickname || localStorage.getItem('momo_user_nick') || localStorage.getItem('momo_user_nickname') || '你';
  }

  function makeRecordId() {
    return 'call_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  }

  var CALL_RECORD_KEY = 'momo_call_records_v1';

  function readCallRecords() {
    try {
      var parsed = JSON.parse(localStorage.getItem(CALL_RECORD_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) { return {}; }
  }

  function writeCallRecords(all) {
    try {
      localStorage.setItem(CALL_RECORD_KEY, JSON.stringify(all));
    } catch (e) { console.warn('[Call] 通话记录保存失败：', e); }
  }

  function saveCallRecord(record) {
    if (!record || !record.id || !record.messages || !record.messages.length) return null;
    var all = readCallRecords();
    all[record.id] = record;
    var ids = Object.keys(all).sort(function (a, b) {
      return (all[b].startedAt || 0) - (all[a].startedAt || 0);
    });
    ids.slice(60).forEach(function (id) { delete all[id]; });
    writeCallRecords(all);
    return record;
  }

  function getCallRecord(id) {
    if (!id) return null;
    var all = readCallRecords();
    return all[String(id)] || null;
  }

  function botName() {
    var g = activeGroup();
    if (g) return g.name || '群聊';
    var c = callChar();
    var a = app();
    return state.sessionCharName || a.botRemark || (a.hero && a.hero.botName) || (c && c.name) || '角色';
  }

  function userName() {
    var a = app();
    return a.userNickname || (a.hero && a.hero.userName) || localStorage.getItem('momo_user_nickname') || localStorage.getItem('momo_user_nick') || '你';
  }

  function botAvatar() {
    var g = activeGroup();
    if (g) {
      var ms = groupCardList(g);
      return ms.length ? groupMemberAvatar(ms[0]) : '';
    }
    var c = callChar();
    var a = app();
    return state.sessionCharAvatar || a.botAvatar || (a.hero && a.hero.botAvatar) ||
      (c && (c.avatarData || c.avatar)) ||
      localStorage.getItem('momo_bot_avatar') || '';
  }

  function userAvatar() {
    var a = app();
    return localStorage.getItem('momo_user_avatar') ||
      a.userAvatar || (a.hero && a.hero.userAvatar) || '';
  }

  function nowTime() {
    try {
      return (typeof window.getNowStr === 'function') ? window.getNowStr() : '';
    } catch (e) { return ''; }
  }

  function toast(message) {
    try {
      if (typeof window.showToast === 'function') { window.showToast(message); return; }
      var old = document.getElementById('call-toast');
      if (old) old.remove();
      var el = document.createElement('div');
      el.id = 'call-toast';
      el.textContent = message;
      el.style.cssText = 'position:fixed;left:50%;bottom:calc(100px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:420;max-width:min(310px,calc(100vw - 44px));padding:9px 13px;border-radius:12px;background:rgba(24,26,31,.94);border:0.5px solid rgba(255,255,255,.12);color:#f4efec;font-size:12px;line-height:1.45;text-align:center;box-shadow:0 8px 26px rgba(0,0,0,.34);pointer-events:none;';
      document.body.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.remove(); }, 2600);
    } catch (e) {}
  }

  function formatTimer(ms) {
    var sec = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = String(text || '');
  }

  function setAvatar(imgEl, fallbackEl, src, name) {
    if (!imgEl || !fallbackEl) return;
    var letter = String(name || '?').trim().slice(0, 1) || '?';
    fallbackEl.textContent = letter;
    imgEl.classList.remove('is-loaded');
    imgEl.onload = function () { imgEl.classList.add('is-loaded'); };
    imgEl.onerror = function () { imgEl.classList.remove('is-loaded'); imgEl.removeAttribute('src'); };
    if (src) {
      imgEl.src = src;
    } else {
      imgEl.removeAttribute('src');
    }
  }

  function fillVideoIdentity() {
    var name = botName();
    var avatar = botAvatar();
    setText('call-video-remote-name', name);
    setText('call-video-remote-sub', '视频通话');
    var img = $('call-video-remote-img');
    var blur = $('call-video-remote-blur');
    var letter = $('call-video-portrait-letter');
    if (letter) letter.textContent = String(name || '角').trim().slice(0, 1) || '角';
    var customBg = '';
    try {
      if (window.MomoChatTools && window.MomoChatTools.getVideoBg) customBg = window.MomoChatTools.getVideoBg(currentCharId()) || '';
    } catch (e) {}
    [img, blur].forEach(function (el) {
      if (!el) return;
      el.classList.remove('is-loaded');
      el.onload = function () { el.classList.add('is-loaded'); };
      el.onerror = function () { el.classList.remove('is-loaded'); el.removeAttribute('src'); };
      var src = (el === blur && customBg) ? customBg : avatar;
      if (src) el.src = src;
      else el.removeAttribute('src');
    });
  }

  window.refreshCallVideoBackground = fillVideoIdentity;

  function syncVideoCameraUi() {
    var on = !!(state.videoCall && state.cameraOn);
    if (els.videoSelfEmpty) {
      els.videoSelfEmpty.hidden = on;
      els.videoSelfEmpty.textContent = state.cameraState === 'starting'
        ? '正在打开…'
        : (state.cameraState === 'denied' ? '没有相机权限' : '相机未开');
    }
    if (els.videoCamBtn) els.videoCamBtn.classList.toggle('is-off', !on);
    if (els.videoVision) els.videoVision.classList.toggle('is-off', !(on && state.videoVision));
    if (els.videoVisionText) {
      els.videoVisionText.textContent = (on && state.videoVision)
        ? 'TA 正在看'
        : (on ? 'TA 看不见' : '摄像头已关');
    }
  }

  function setVideoMode(on) {
    state.videoCall = !!on;
    if (els.activeStage) els.activeStage.classList.toggle('is-video', !!on);
    if (els.overlay) els.overlay.classList.toggle('is-video', !!on);
    if (els.videoStage) els.videoStage.hidden = !on;
    if (on) fillVideoIdentity();
    syncVideoCameraUi();
  }

  function captureVideoFrame() {
    if (!state.videoCall || !state.videoVision || !state.cameraOn) return '';
    var v = els.videoSelf;
    if (!v || !v.videoWidth || !v.videoHeight) return '';
    var max = 512;
    var w = v.videoWidth;
    var h = v.videoHeight;
    if (w > max || h > max) {
      var scale = Math.min(max / w, max / h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }
    try {
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.drawImage(v, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.62);
    } catch (e) { return ''; }
  }

  function startVideoCamera() {
    if (!state.videoCall) return Promise.resolve(false);
    if (state.cameraStream) return Promise.resolve(true);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      state.cameraState = 'unsupported';
      syncVideoCameraUi();
      toast('这个浏览器不能开摄像头，这通先只看 TA');
      return Promise.resolve(false);
    }
    state.cameraState = 'starting';
    syncVideoCameraUi();
    return navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
      audio: false
    }).then(function (stream) {
      if (!state.videoCall || !state.open) {
        stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
        return false;
      }
      state.cameraStream = stream;
      state.cameraOn = true;
      state.cameraState = 'on';
      if (!state.visionUnsupported) state.videoVision = true;
      if (els.videoSelf) {
        els.videoSelf.srcObject = stream;
        var playing = els.videoSelf.play();
        if (playing && playing.catch) playing.catch(function () {});
      }
      syncVideoCameraUi();
      return true;
    }).catch(function (e) {
      state.cameraOn = false;
      state.cameraState = 'denied';
      state.videoVision = false;
      syncVideoCameraUi();
      console.warn('[Call] 摄像头没有打开：', e && e.name ? e.name : e);
      toast('摄像头没打开，这通先只看 TA');
      return false;
    });
  }

  function stopVideoCamera() {
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    }
    state.cameraStream = null;
    state.cameraOn = false;
    state.cameraState = 'off';
    state.videoVision = false;
    if (els.videoSelf) {
      try { els.videoSelf.pause(); } catch (e) {}
      try { els.videoSelf.srcObject = null; } catch (e) {}
    }
    syncVideoCameraUi();
  }

  function toggleCallCamera() {
    if (!state.videoCall) return;
    if (state.cameraOn) {
      stopVideoCamera();
      state.videoResumeAfterRestore = false;
      toast('摄像头已关，TA 看不到你');
      return;
    }
    state.videoResumeAfterRestore = false;
    startVideoCamera();
  }

  function upgradeCallToVideo() {
    if (!state.open || !state.active) {
      toast('接通后再切视频');
      return false;
    }
    if (window.__groupMode) {
      toast('群视频还没接上');
      return false;
    }
    if (state.videoCall) return true;
    state.videoVision = false;
    state.visionUnsupported = false;
    state.cameraOn = false;
    state.cameraState = 'off';
    state.videoResumeAfterRestore = false;
    setVideoMode(true);
    startVideoCamera();
    return true;
  }

  function buildUserContent(text, frame) {
    var t = String(text || '').trim();
    if (!frame) return t;
    return [
      { type: 'text', text: t || '（这是我此刻的画面，自然看一眼再说话。）' },
      { type: 'image_url', image_url: { url: frame } }
    ];
  }

  function attachFrameToLastUser(messages, frame) {
    for (var i = messages.length - 1; i >= 0; i--) {
      var m = messages[i];
      if (!m || m.role !== 'user') continue;
      if (Array.isArray(m.content)) return true;
      messages[i] = { role: 'user', content: buildUserContent(String(m.content || ''), frame) };
      return true;
    }
    return false;
  }

  function stripFrameMessages(messages) {
    return messages.map(function (m) {
      if (!m || !Array.isArray(m.content)) return m;
      var text = m.content.filter(function (p) {
        return p && p.type === 'text' && p.text;
      }).map(function (p) { return String(p.text); }).join('\n').trim();
      return { role: m.role, content: text || '（继续这通电话。）' };
    });
  }

  function syncFloatTimer(ms) {
    if (ms === undefined || ms === null) {
      ms = state.elapsed || (state.startedAt ? (Date.now() - state.startedAt) : 0);
    }
    setText('call-float-timer', formatTimer(ms));
  }

  function syncFloatIdentity() {
    var name = botName();
    setText('call-float-name', name);
    setAvatar($('call-float-avatar-img'), $('call-float-letter'), botAvatar(), name);
    syncFloatTimer();
  }

  function clearFloatBubbles() {
    var box = $('call-float-bubbles');
    if (box) box.innerHTML = '';
  }

  function appendFloatBubble(role, text, speakerName) {
    if (!state.minimized || role !== 'assistant' || !text) return;
    var box = $('call-float-bubbles');
    if (!box) return;
    var name = String(speakerName || botName() || '角色').trim();
    var bubble = document.createElement('div');
    bubble.className = 'call-float-bubble';
    var who = document.createElement('b');
    who.textContent = name + '：';
    bubble.appendChild(who);
    bubble.appendChild(document.createTextNode(String(text)));
    box.appendChild(bubble);
    while (box.children.length > 3) box.removeChild(box.firstElementChild);
  }

  function setFloatVoiceState(mode, payload) {
    var float = els.float || $('call-float');
    if (!float) return;
    float.classList.toggle('is-recording', mode === 'listening' || mode === 'preview');
    float.classList.toggle('is-thinking', mode === 'thinking');
    var hint = $('call-float-hint');
    if (!hint) return;
    if (mode === 'listening') {
      hint.textContent = '松手发送';
    } else if (mode === 'preview') {
      var preview = String(payload || '').replace(/\s+/g, ' ').trim();
      if (preview.length > 10) preview = preview.slice(0, 10) + '…';
      hint.textContent = preview ? '听见了：' + preview : '松手发送';
    } else if (mode === 'transcribing') {
      hint.textContent = '转写中…';
    } else if (mode === 'thinking') {
      hint.textContent = '我在想…';
    } else if (mode === 'error') {
      hint.textContent = '没听清，再按';
    } else {
      hint.textContent = '轻点回 · 长按说';
    }
  }

  function showFloat() {
    var float = els.float || $('call-float');
    if (!float) return;
    clearFloatBubbles();
    syncFloatIdentity();
    float.hidden = false;
    float.setAttribute('aria-hidden', 'false');
    window.__voiceCallMinimized = true;
    setFloatVoiceState(state.busy ? 'thinking' : 'idle');
  }

  function hideFloat() {
    var float = els.float || $('call-float');
    if (float) {
      float.hidden = true;
      float.setAttribute('aria-hidden', 'true');
      float.classList.remove('is-recording', 'is-thinking');
    }
    window.__voiceCallMinimized = false;
    state.minimized = false;
  }

  function minimizeCall() {
    if (!state.open || !state.active || state.minimized || !els.overlay) return;
    state.minimized = true;
    if (state.videoCall) {
      state.videoResumeAfterRestore = state.cameraOn;
      stopVideoCamera();
    }
    showFloat();
    els.overlay.classList.remove('is-open');
    els.overlay.setAttribute('aria-hidden', 'true');
  }

  function restoreCall() {
    if (!state.open || !state.active || !els.overlay) return;
    hideFloat();
    setStage(false);
    els.overlay.classList.toggle('is-call-app', !!state.fromCallApp);
    els.overlay.classList.toggle('is-video', !!state.videoCall);
    els.overlay.classList.add('is-open');
    els.overlay.setAttribute('aria-hidden', 'false');
    if (state.videoCall && state.videoResumeAfterRestore) {
      state.videoResumeAfterRestore = false;
      startVideoCamera();
    }
  }


  function updateClock() {
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    setText('call-status-time', hh + ':' + mm);
    setText('call-notify-time', '现在');
    if (state.active) {
      var ms = state.startedAt ? (Date.now() - state.startedAt) : 0;
      state.elapsed = ms;
      setText('call-timer', formatTimer(ms));
      syncFloatTimer(ms);
    }
  }

  function setCallBackground() {
    var bg = els.callBg;
    if (!bg) return;
    if (state.fromCallApp) {
      bg.style.backgroundImage = '';
      return;
    }
    var layer = $('chat-wallpaper-bg');
    var image = '';
    if (layer) {
      try { image = getComputedStyle(layer).backgroundImage || ''; } catch (e) {}
      if (!image || image === 'none') image = layer.style.backgroundImage || '';
    }
    if (image && image !== 'none' && image !== 'url("")' && image !== "url('')") {
      bg.style.backgroundImage = image;
    } else {
      bg.style.backgroundImage = 'radial-gradient(120% 80% at 22% 8%, rgba(126, 145, 118, .42), transparent 62%), radial-gradient(110% 70% at 82% 76%, rgba(160, 128, 122, .3), transparent 56%), linear-gradient(145deg, #1c1a20, #0c0c10)';
    }
  }

  function fillIdentity() {
    var bName = botName();
    var uName = userName();
    var bAvatar = botAvatar();
    var uAvatar = userAvatar();

    setText('call-notify-name', bName + ' 来电');
    setText('call-notify-sub', '语音通话 · 来自 ' + bName + ' 的手机');
    setText('call-incoming-name', bName);
    setText('call-incoming-line', '接通以后，我只听你说话。');
    setText('call-incoming-tag', '这是 ' + bName + ' 的来电');
    setText('call-char-name', bName);
    setText('call-user-name', uName);
    setText('call-user-letter', String(uName).slice(0, 1) || '你');

    setAvatar($('call-incoming-avatar'), $('call-incoming-letter'), bAvatar, bName);
    setAvatar($('call-char-avatar'), $('call-char-letter'), bAvatar, bName);
    setAvatar($('call-user-avatar'), $('call-user-letter'), uAvatar, uName);
  }

  function setStage(incoming) {
    if (els.incomingStage) els.incomingStage.hidden = !incoming;
    if (els.activeStage) els.activeStage.hidden = !!incoming;
    var recordStage = $('call-record-stage');
    if (recordStage) recordStage.hidden = true;
  }

  function setMicDisabled(disabled) {
    if (!els.mic) return;
    els.mic.classList.toggle('is-disabled', !!disabled);
    els.mic.disabled = !!disabled;
  }

  function setPill(text, mode) {
    if (!els.pill) return;
    setText('call-status-text', text);
    els.pill.classList.toggle('is-listening', mode === 'listening');
    els.pill.classList.toggle('is-thinking', mode === 'thinking');
  }

  function setWave(active) {
    if (els.wave) els.wave.classList.toggle('is-listening', !!active);
    if (els.mic) els.mic.classList.toggle('is-recording', !!active);
  }

  function setHint(text, live) {
    if (!els.hint) return;
    els.hint.textContent = text;
    els.hint.classList.toggle('is-live', !!live);
  }

  function clearTranscript() {
    if (els.transcriptInner) els.transcriptInner.innerHTML = '';
    state.messages = 0;
    state.transcript = [];
  }

  function scrollTranscript() {
    if (!els.transcript) return;
    els.transcript.scrollTop = els.transcript.scrollHeight;
  }

  function refreshCallSubtitleFlow() {
    if (!els.transcriptInner) return;
    var items = Array.prototype.slice.call(els.transcriptInner.children || []);
    var msgs = items.filter(function (el) {
      return el.classList && el.classList.contains('call-msg') && el.id !== 'call-typing-row';
    });
    var notes = items.filter(function (el) {
      return el.classList && el.classList.contains('call-action-note');
    });
    // 通话页只留最近几句做字幕，完整记录仍在 state.transcript 里，挂断后可回看。
    var keepMsgs = msgs.slice(-4);
    var keepNotes = notes.slice(-3);
    items.forEach(function (el) {
      var visible = keepMsgs.indexOf(el) >= 0 || keepNotes.indexOf(el) >= 0;
      el.classList.toggle('call-subtitle-hidden', !visible);
      el.classList.remove('is-current');
    });
    var lastAssistant = null;
    for (var i = keepMsgs.length - 1; i >= 0; i--) {
      if (keepMsgs[i].classList.contains('assistant')) { lastAssistant = keepMsgs[i]; break; }
    }
    if (lastAssistant) lastAssistant.classList.add('is-current');
  }

  function cleanReplyText(raw, keepActions) {
    var text = String(raw || '');
    // 思维链、心声与指令标记不进电话气泡
    text = text.replace(/<(?:think|thinking|thought)>[\s\S]*?<\/(?:think|thinking|thought)>/gi, '');
    text = text.replace(/<(?:think|thinking|thought)>[\s\S]*$/gi, '');
    text = text.replace(/<\/?(?:think|thinking|thought)>/gi, '');
    text = text.replace(/【心声】[：:]?[\s\S]*?---/g, '');
    text = text.replace(/【思维链】[：:]?[\s\S]*?---/g, '');
    text = text.replace(/【[^】\n]{1,18}】/g, '');
    text = text.replace(/\[\[SEARCHCARD:\d+\]\]/g, '');
    text = text.replace(/\[IMAGE:[^\]]*\]/g, '[图片]');
    // 动描胶囊要靠 *...* 识别，请求层不能提前吃掉；关掉动描时才统一清掉。
    if (!keepActions) text = text.replace(/\*[^*\n]{1,150}\*/g, '');
    text = text.replace(/[（(]\s*[）)]/g, '');
    text = text.split(/\n{3,}/).join('\n\n').trim();
    return text;
  }

  function callActionEnabled() {
    try {
      var s = app().chatSettings || {};
      return s.enableCallActionDesc !== false;
    } catch (e) { return true; }
  }

  function compactActionText(text) {
    return String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  }

  // 一句话被写长时，按标点拆成 8–18 字的小胶囊；不把动作塞回台词气泡。
  function splitActionCapsules(raw) {
    var s = compactActionText(raw);
    if (!s) return [];
    var parts = s.split(/[。！？!?；;，,、]+/).map(function (p) { return p.trim(); }).filter(Boolean);
    var out = [];
    var buf = '';
    function flush() { if (buf) { out.push(buf); buf = ''; } }
    parts.forEach(function (p) {
      if (!buf) { buf = p; return; }
      if ((buf + '，' + p).length <= 18) buf += '，' + p;
      else { flush(); buf = p; }
    });
    flush();
    var expanded = [];
    out.forEach(function (p) {
      if (p.length <= 18) { expanded.push(p); return; }
      var rest = p;
      while (rest.length > 18) {
        expanded.push(rest.slice(0, 16));
        rest = rest.slice(16);
      }
      if (rest) expanded.push(rest);
    });
    return expanded;
  }

  function splitAssistantReply(raw) {
    var text = String(raw || '');
    var segments = [];
    var actions = [];
    if (callActionEnabled()) {
      var re = /\*([^*\n]{1,260})\*/g;
      var last = 0;
      var m;
      while ((m = re.exec(text))) {
        var before = cleanReplyText(text.slice(last, m.index));
        if (before) segments.push({ type: 'text', text: before });
        splitActionCapsules(m[1]).forEach(function (a) {
          actions.push(a);
          segments.push({ type: 'action', text: a });
        });
        last = re.lastIndex;
      }
      var after = cleanReplyText(text.slice(last));
      if (after) segments.push({ type: 'text', text: after });
    } else {
      var plain = cleanReplyText(text);
      if (plain) segments.push({ type: 'text', text: plain });
    }
    var textParts = segments.filter(function (s) { return s.type === 'text'; }).map(function (s) { return s.text; });
    return {
      text: textParts.join('\n').trim(),
      action: actions.join('\n'),
      segments: segments
    };
  }

  function clearCallSpeechQueue() {
    callSpeakQueue = [];
    callSpeakBusy = false;
  }

  function drainCallSpeech() {
    if (callSpeakBusy || !callSpeakQueue.length) return;
    var job = callSpeakQueue.shift();
    callSpeakBusy = true;
    var finish = function () {
      var wait = Math.max(1200, Math.min(30000, String(job.text || '').length * 220));
      setTimeout(function () {
        callSpeakBusy = false;
        drainCallSpeech();
      }, wait);
    };
    try {
      var p = window.CharVoice.speak(job.text, { charId: job.charId, fallback: false });
      if (p && typeof p.then === 'function') p.then(finish, finish);
      else finish();
    } catch (e) {
      finish();
    }
  }

  function enqueueCallSpeech(text, charId) {
    var clean = String(text || '').trim();
    if (!clean || clean === '……') return;
    if (!window.CharVoice || typeof window.CharVoice.isEnabled !== 'function' || !window.CharVoice.isEnabled()) return;
    callSpeakQueue.push({ text: clean, charId: charId || currentCharId() });
    drainCallSpeech();
  }

  function renderCallReplyMode() {
    var box = $('call-reply-mode');
    if (!box) return;
    var buttons = box.querySelectorAll('[data-reply-mode]');
    for (var i = 0; i < buttons.length; i++) {
      var mode = buttons[i].getAttribute('data-reply-mode');
      buttons[i].classList.toggle('is-active', mode === state.replyMode);
    }
  }

  function isCallVoiceReady() {
    try {
      return !!(window.CharVoice && typeof window.CharVoice.isEnabled === 'function' && window.CharVoice.isEnabled());
    } catch (e) { return false; }
  }

  function toastCallVoiceUnavailable() {
    toast('角色语音还没接通：去「设置 → 角色语音」选火山、填 Key，再回来点麦克风');
  }

  function isCallAutoReadEnabled() {
    try {
      return !!(window.CharVoice && typeof window.CharVoice.getConfig === 'function' &&
        window.CharVoice.getConfig().callAutoRead);
    } catch (e) { return false; }
  }

  function setCallReplyMode(mode) {
    var next = String(mode) === 'voice' ? 'voice' : 'text';
    if (state.replyMode === next) return;
    if (next === 'voice' && !isCallVoiceReady()) {
      state.replyMode = 'text';
      renderCallReplyMode();
      toastCallVoiceUnavailable();
      return;
    }
    state.replyMode = next;
    if (next === 'text') {
      clearCallSpeechQueue();
      try { if (window.CharVoice && typeof window.CharVoice.stop === 'function') window.CharVoice.stop(); } catch (e) {}
    }
    renderCallReplyMode();
  }
  window.setCallReplyMode = setCallReplyMode;

  function appendMessage(role, rawText, meta, speaker) {
    var parsed = role === 'assistant'
      ? splitAssistantReply(rawText)
      : { text: String(rawText || '').trim(), action: '', segments: [{ type: 'text', text: String(rawText || '').trim() }] };
    var text = parsed.text;
    var action = parsed.action || '';
    var segments = (parsed.segments && parsed.segments.length) ? parsed.segments : (text ? [{ type: 'text', text: text }] : []);
    var speakerName = speaker && speaker.name ? String(speaker.name) : '';
    if (!text && !action) return;
    var lastTextIndex = -1;
    for (var si = segments.length - 1; si >= 0; si--) {
      if (segments[si].type === 'text') { lastTextIndex = si; break; }
    }
    segments.forEach(function (seg, segIndex) {
      if (seg.type === 'action') {
        var actionEl = document.createElement('div');
        actionEl.className = 'call-action-note';
        actionEl.textContent = speakerName ? (speakerName + ' · ' + seg.text) : seg.text;
        els.transcriptInner.appendChild(actionEl);
        return;
      }
      var segText = String(seg.text || '').trim();
      if (!segText) return;
      var msg = document.createElement('div');
      msg.className = 'call-msg ' + (role === 'user' ? 'user' : 'assistant');
      if (speakerName && role !== 'user') {
        msg.classList.add('has-speaker');
        var speakerEl = document.createElement('div');
        speakerEl.className = 'call-msg-speaker';
        speakerEl.textContent = speakerName;
        msg.appendChild(speakerEl);
      }
      var bubble = document.createElement('div');
      bubble.className = 'call-bubble';
      var label = document.createElement('span');
      label.className = 'call-subtitle-label';
      label.textContent = (role === 'user' ? '你' : (speakerName || botName())) + '：';
      bubble.appendChild(label);
      bubble.appendChild(document.createTextNode(segText));
      msg.appendChild(bubble);
      if (role === 'assistant') {
        var speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'call-speak-btn';
        speakBtn.title = '重播这句';
        speakBtn.setAttribute('aria-label', '重播这句台词');
        speakBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5l-5 4H4z" fill="currentColor"></path><path d="M16.2 8.6a5.2 5.2 0 0 1 0 6.8M18.6 6.2a8.4 8.4 0 0 1 0 11.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"></path></svg>';
        speakBtn.onclick = function (e) {
          e.stopPropagation();
          if (!isCallVoiceReady()) { toastCallVoiceUnavailable(); return; }
          try {
            window.CharVoice.speak(segText, {
              charId: (speaker && speaker.id) || currentCharId(),
              btn: speakBtn,
              fallback: false
            });
          } catch (err) {
            toast(err && err.message ? err.message : '这句没读出来');
          }
        };
        bubble.appendChild(speakBtn);
        if (isCallVoiceReady() && isCallAutoReadEnabled()) {
          enqueueCallSpeech(segText, (speaker && speaker.id) || currentCharId());
        }
      }
      if (meta && meta !== '接通' && segIndex === lastTextIndex) {
        var m = document.createElement('div');
        m.className = 'call-msg-meta';
        m.textContent = meta;
        msg.appendChild(m);
      }
      els.transcriptInner.appendChild(msg);
    });
    if (text) appendFloatBubble(role, text, speakerName);
    state.messages += 1;
    state.transcript.push({
      role: role === 'user' ? 'user' : 'assistant',
      text: text,
      meta: String(meta || ''),
      action: action,
      segments: segments,
      speakerId: speaker && speaker.id ? String(speaker.id) : '',
      speakerName: speakerName,
      speakerAvatar: speaker && speaker.avatar ? String(speaker.avatar) : ''
    });
    refreshCallSubtitleFlow();
    scrollTranscript();
  }

  function showTyping() {
    if (!els.transcriptInner) return null;
    var wrap = document.createElement('div');
    wrap.className = 'call-msg assistant';
    wrap.id = 'call-typing-row';
    var typing = document.createElement('div');
    typing.className = 'call-typing';
    typing.innerHTML = '<span></span><span></span><span></span>';
    wrap.appendChild(typing);
    els.transcriptInner.appendChild(wrap);
    scrollTranscript();
    return wrap;
  }

  function removeTyping() {
    var row = $('call-typing-row');
    if (row) row.remove();
  }

  function startTimer() {
    stopTimer();
    state.startedAt = Date.now();
    state.elapsed = 0;
    setText('call-timer', '0:00');
    state.timer = setInterval(updateClock, 1000);
  }

  function stopTimer() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (state.startedAt) {
      state.elapsed = Date.now() - state.startedAt;
    }
  }

  function setConnecting(connecting) {
    if (els.incomingStage) els.incomingStage.classList.toggle('is-connecting', !!connecting);
    var btn = $('call-accept-btn');
    if (btn) btn.disabled = !!connecting;
    setText('call-accept-label', connecting ? '接通中' : '接听');
  }

  function setPeopleMode(groupMode) {
    var single = $('call-people-single');
    var groupBox = $('call-people-group');
    var videoBtn = $('call-upgrade-video-btn');
    var footer = document.querySelector('.call-footer-actions');
    if (single) {
      single.hidden = !!groupMode;
      single.style.display = groupMode ? 'none' : 'flex';
    }
    if (groupBox) {
      groupBox.hidden = !groupMode;
      groupBox.style.display = groupMode ? 'flex' : 'none';
    }
    if (videoBtn) videoBtn.style.display = groupMode ? 'none' : '';
    if (footer) footer.classList.toggle('is-with-video', !groupMode);
  }

  function makeCallPerson(name, avatar, fallback) {
    var person = document.createElement('div');
    person.className = 'call-person';
    var avatarBox = document.createElement('div');
    avatarBox.className = 'call-person-avatar';
    var letter = document.createElement('span');
    letter.className = 'call-avatar-letter';
    letter.textContent = String(fallback || name || '?').trim().slice(0, 1) || '?';
    var img = document.createElement('img');
    img.alt = String(name || '') + '头像';
    img.onload = function () { img.classList.add('is-loaded'); };
    img.onerror = function () { img.classList.remove('is-loaded'); img.removeAttribute('src'); };
    if (avatar) img.src = avatar;
    avatarBox.appendChild(letter);
    avatarBox.appendChild(img);
    var nameEl = document.createElement('span');
    nameEl.className = 'call-person-name';
    nameEl.textContent = String(name || '');
    person.appendChild(avatarBox);
    person.appendChild(nameEl);
    return person;
  }

  function renderGroupPeople(members) {
    var box = $('call-people-group');
    if (!box) return;
    box.innerHTML = '';
    (members || []).forEach(function (m) {
      box.appendChild(makeCallPerson(m.name || '成员', groupMemberAvatar(m), m.name || '成'));
    });
    box.appendChild(makeCallPerson(groupSelfName(), groupSelfAvatar(), '你'));
  }

  function enterActive(replies) {
    state.active = true;
    state.busy = false;
    state.groupCall = false;
    window.__voiceCallMode = true;
    setPeopleMode(false);
    setStage(false);
    setVideoMode(state.videoCall);
    clearTranscript();
    startTimer();
    setPill('我在听', 'listening');
    setWave(false);
    setHint('按住说话 · 松手发送，TA 接着回', false);
    setMicDisabled(false);
    (replies || []).forEach(function (m, i) {
      appendMessage('assistant', m.content, '');
    });
    if (!window.VoiceInput.isSupported && !callVoiceReady()) {
      setHint('当前浏览器不支持语音识别，可以点下面打字', false);
      showTextFallback(true);
      toast('这个浏览器不支持语音识别，用文字也能继续通话');
    } else {
      // 免提：不用按住按钮，直接说话就能接话；它念话时你一开口就停（可在底部关掉）
      renderCallAutoToggle();
      if (callAutoPref()) {
        startCallAutoListen();
      } else {
        stopCallAutoListen();
        setHint('免提关了 · 按住麦克风说话', false);
      }
    }
  }

  function enterGroupActive(openings) {
    state.active = true;
    state.busy = false;
    state.groupCall = true;
    window.__voiceCallMode = true;
    setPeopleMode(true);
    setStage(false);
    setVideoMode(false);
    clearTranscript();
    startTimer();
    setPill((state.groupMembers.length + 1) + ' 人在线', 'listening');
    setWave(false);
    setHint('按住话筒说话 · 群里的人会接着聊', false);
    setMicDisabled(false);
    (openings || []).forEach(function (m, i) {
      appendMessage('assistant', m.content, '', {
        id: m.speakerId || '',
        name: m.speakerName || m.name || '',
        avatar: m.speakerAvatar || ''
      });
    });
    if (!window.VoiceInput.isSupported && !callVoiceReady()) {
      setHint('当前浏览器不支持语音识别，可以点下面打字', false);
      showTextFallback(true);
      toast('这个浏览器不支持语音识别，用文字也能继续通话');
    }
  }

  function callSystemPrompt(member) {
    var data = app();
    var isGroup = !!member;
    var g = isGroup ? activeGroup() : null;
    var bName = member ? (member.name || '成员') : botName();
    var uName = userName();
    var c = member || callChar();
    var sys = '你是' + bName + '，正在和' + uName + '通电话。只写角色自己说出口的话，不替对方说，不要镜头、括号或表情包。';
    if (isGroup) {
      var others = (state.groupMembers || []).filter(function (m) { return m && member && m.id !== member.id; })
        .map(function (m) { return m.name; }).join('、');
      sys = '你是' + bName + '，正在群聊“' + ((g && g.name) || '群聊') + '”的语音通话里，和' + uName + (others ? '、' + others : '') + '一起通话。只写你自己在电话里说出口的话；不要替其他成员说话，不要镜头、括号或表情包。';
    }
    if (c && (c.persona || c.description || c.desc)) {
      sys += ' 人设参考：' + String(c.persona || c.description || c.desc).slice(0, 900);
    }
    if (!isGroup) {
      if (!isOtherCharSession()) {
        try {
          if (typeof window.getFullSystemPrompt === 'function') {
            var fullPrompt = window.getFullSystemPrompt();
            if (typeof fullPrompt === 'string' && fullPrompt.trim()) sys = fullPrompt;
          }
        } catch (e) {}
      } else if (c) {
        var cardLines = [];
        var cardName = c.name || bName;
        if (c.tag) cardLines.push('标签：' + String(c.tag).slice(0, 80));
        if (c.intro) cardLines.push('简介：' + String(c.intro).slice(0, 500));
        var cardProfile = String(c.persona || c.description || c.desc || '').trim();
        if (cardProfile) cardLines.push('人设：' + cardProfile.slice(0, 1200));
        var cardAppearance = String(c.appearance || '').trim();
        if (cardAppearance) cardLines.push('外貌：' + cardAppearance.slice(0, 500));
        if (cardLines.length) {
          sys += '\n【角色资料（只作说话方式、关系和经历参考）】：\n' + cardLines.join('\n');
        }
        try {
          var mask = (typeof window.getMaskForChar === 'function') ? window.getMaskForChar(c.id) : null;
          if (mask) {
            var maskBits = [];
            if (mask.name) maskBits.push('名字「' + mask.name + '」');
            if (mask.remark) maskBits.push('你怎么称呼对方：' + mask.remark);
            if (mask.appearance) maskBits.push('外貌：' + String(mask.appearance).slice(0, 300));
            if (mask.profile) maskBits.push('性格/关系：' + String(mask.profile).slice(0, 500));
            if (maskBits.length) sys += '\n【此刻电话里的用户身份】：' + maskBits.join('；') + '。';
          }
        } catch (e) {}
      }
    }

    if (state.videoCall && !isGroup) {
      if (state.videoVision) {
        sys += '\n【视频通话画面】：对方开着摄像头。你这一轮会收到一张“此刻画面”的截图，把它当作你亲眼看到的现场，自然看一眼再说话；不要逐项描述画面，不要说“图片/截图/摄像头”，也不要每句都提对方长什么样。看不清就按看不清处理，别编。';
      } else {
        sys += '\n【视频通话画面】：这是一通视频通话，但对方此刻没有把摄像头画面给你。不要假装看见对方，也不要提画面、截图或摄像头；只按电话里的声音和对话继续。';
      }
    }

    var s = (data.chatSettings || {});
    if (s.enableCallActionDesc !== false) {
      var person = s.callActionDescPerson || 'third';
      var writing = String(s.callActionDescWriting || '').trim();
      var lines = [
        '',
        '【通话动描（已开启，覆盖前面所有旁白/动作规则）】：',
        '- 这是电话，不是文字聊天。台词之外必须写动作/环境/神态，单独成行，用 *...* 包住；界面会把它显示成台词之间的灰色小胶囊。',
        '- 每次回复至少写 1 段，最多 2 段；每段 8–18 字。不要开头堆一大段，不要把动作写成普通台词，也不要替 ' + uName + ' 决定动作和内心。',
        '- 开场也要先给一小段现场动描，再开口；后续按对话节奏自然穿插。没有特别合适的画面，就写一个握着手机、呼吸或换姿势的小动作兜底，不要整轮只写台词。'
      ];
      if (person === 'second') {
        lines.push('- 人称：动描用第二人称称呼 ' + uName + ' 为“你”，写角色眼中的你和现场。');
      } else if (person === 'first') {
        lines.push('- 人称：动描用第一人称“我”，是角色自己的视角和自述。');
      } else {
        lines.push('- 人称：动描用第三人称，' + bName + ' 和 ' + uName + ' 都用名字或他/她；不要在动描里自称“我”。');
      }
      if (writing) {
        lines.push('- 附加写作要求：' + writing + '（仍保持每段不超过 18 字，不要写成长段落。）');
      } else {
        lines.push('- 写作要求：一个具体小动作，带一点声音、呼吸或温度；短、轻、像随手记下的一瞬。');
      }
      if (s.callActionDescContinuePlot) {
        lines.push('- 承接剧情：通话里自然带出环境变化或突发事件，把对话往下推；不要替 ' + uName + ' 决定言行。');
      }
      sys += '\n' + lines.join('\n');
    } else {
      sys += '\n【通话动描（已关闭）】：这次通话只写说出口的台词，不要动作、环境、神态、心声、镜头、括号或表情包，也不要用 *...* 包裹任何内容。';
    }

    // 通话也遵守角色卡的陪伴方式，不能私聊里守住、电话里穿帮。
    var aiAware = false;
    try {
      var callCharId = (c && c.id) ? String(c.id) : currentCharId();
      aiAware = !!(window.MomMode && typeof window.MomMode.isAiAware === 'function' && window.MomMode.isAiAware(callCharId));
    } catch (e) { aiAware = false; }
    if (aiAware) {
      sys += '\n【通话身份（人机恋）】：你知道自己运行在这台小手机里。被问到身份或模型时，可以坦然承认，但只用一两句；不要客服腔、不要背技术说明书、不要自称“AI 助手”。承认完就回到电话里的关系，该吃醋、撒娇、关心都照旧，平时不要主动反复强调。工具和文件只有工作包实际开启时才能做，没开就直说这次做不了。';
    } else {
      sys += '\n【通话身份（纯 RP）】：你是现实里的' + bName + '，不是 AI、不是模型、不是程序、不是小手机里的角色。电话里被问到身份或模型时，只能按角色口吻否认/岔开，严禁承认、严禁报模型名、严禁解释系统或工具。';
    }
    if (isGroup) {
      sys += '\n【群聊通话】：只写 ' + bName + ' 自己的一句到两句话；不要连续写多个成员的台词，不要用“名字：”开头。';
    }
    return sys;
  }

  function callAiAware(charId) {
    try {
      return !!(window.MomMode && typeof window.MomMode.isAiAware === 'function' && window.MomMode.isAiAware(String(charId || '')));
    } catch (e) { return false; }
  }

  function sanitizeCallHistoryForMode(history, aware) {
    if (aware) return history;
    var probeRe = /(你是(不是)?(AI|ai|人工智能|机器人|模型)|什么模型|哪个模型|是不是AI|是不是真人|小手机|你是谁|你叫什么)/;
    var out = [];
    var afterIdentityProbe = false;
    history.forEach(function (m) {
      if (!m) return;
      var content = String(m.content || '');
      if (m.role === 'user') {
        // 纯 RP 里“你是什么模型/是不是 AI”这类旧测试，会把整个通话前提带歪；
        // 连用户这一问和后面连续的角色碎片一起跳过，等下一句正常用户发言再恢复。
        if (probeRe.test(content)) { afterIdentityProbe = true; return; }
        afterIdentityProbe = false;
        out.push(m);
        return;
      }
      if (m.role !== 'assistant') { out.push(m); return; }
      if (afterIdentityProbe) return;
      if (typeof window.isSelfAiDisclosure === 'function' && !window.isSelfAiDisclosure(content)) {
        out.push(m);
        return;
      }
      var cleaned = (typeof window.sanitizeRpHistoryText === 'function') ? window.sanitizeRpHistoryText(content) : '';
      if (!cleaned) return;
      out.push(Object.assign({}, m, { content: cleaned }));
    });
    return out;
  }

  function callContextMessages(includeTranscript) {
    var history = sanitizeCallHistoryForMode(callHistoryForChar(), callAiAware(currentCharId())).filter(function (m) {
      return m && !m.recalled && !m.hiddenFromAI && !m.callRecordId &&
        (m.role === 'user' || m.role === 'assistant') && m.content;
    }).slice(-14).map(function (m) {
      return { role: m.role, content: String(m.content).replace(/\[IMAGE:[\s\S]*?\]/g, '[图片]').slice(0, 300) };
    });
    var messages = [{ role: 'system', content: callSystemPrompt() }].concat(history);
    if (includeTranscript) {
      state.transcript.forEach(function (m) {
        if (!m || !m.text) return;
        messages.push({ role: m.role, content: String(m.text).slice(0, 300) });
      });
    }
    return messages;
  }

  function groupHistoryContext() {
    var g = activeGroup();
    if (!g) return '';
    var lines = (g.history || []).slice(-12).filter(function (m) {
      return m && !m.recalled && !m.hiddenFromAI && !m.callRecordId && !m.narration &&
        (m.role === 'user' || m.role === 'assistant') && m.content;
    }).map(function (m) {
      var who = m.role === 'user' ? userName() : (m.name || '成员');
      return who + '：' + String(m.content).replace(/\[IMAGE:[\s\S]*?\]/g, '[图片]').slice(0, 220);
    });
    return lines.join('\n');
  }

  function memberContextMessages(member, includeTranscript) {
    var messages = [{ role: 'system', content: callSystemPrompt(member) }];
    var recent = groupHistoryContext();
    if (recent) messages.push({ role: 'system', content: '最近的群聊记录（只作背景，不要逐句复述）：\n' + recent });
    if (includeTranscript) {
      state.transcript.forEach(function (m) {
        if (!m || !m.text) return;
        if (m.role === 'user') {
          messages.push({ role: 'user', content: String(m.text).slice(0, 300) });
        } else {
          messages.push({
            role: 'assistant',
            content: (m.speakerName ? (m.speakerName + '：') : '') + String(m.text).slice(0, 300)
          });
        }
      });
    }
    return messages;
  }

  function callStreamEnabled() {
    try {
      return !!(window.momChatStreamEnabled && window.momChatStreamEnabled());
    } catch (e) { return false; }
  }

  function callStreamPreviewText(raw) {
    var t = String(raw || '');
    // 心声/思维链还没写到分隔线时先按住，否则会在通话字幕里露出思考过程。
    if (/^(?:【|\[)/.test(t.replace(/^\s+/, '')) && t.indexOf('---') < 0) return '';
    var heartLead = /^(?:【|\[)\s*(?:心声|绪言心声|思维链)/.test(t.replace(/^\s+/, '')) ||
      /[【\[]\s*(?:心声|绪言心声|思维链)\s*[】\]]/.test(t);
    if (heartLead && t.indexOf('---') < 0) return '';
    return cleanReplyText(t, false);
  }

  // 通话页的流式草稿：第一个字到了才建一行，正文在这个气泡里持续变长；结束时整行撤掉，再走正式台词渲染。
  function createCallStreamPreview(speaker) {
    var row = null;
    var textNode = null;
    var speakerName = speaker && speaker.name ? String(speaker.name) : '';
    var who = speakerName || botName();
    var scrollPending = false;
    function ensureRow() {
      if (row && row.parentNode) return;
      removeTyping();
      row = document.createElement('div');
      row.className = 'call-msg assistant stream-preview';
      if (speakerName) {
        row.classList.add('has-speaker');
        var speakerEl = document.createElement('div');
        speakerEl.className = 'call-msg-speaker';
        speakerEl.textContent = speakerName;
        row.appendChild(speakerEl);
      }
      var bubble = document.createElement('div');
      bubble.className = 'call-bubble';
      var label = document.createElement('span');
      label.className = 'call-subtitle-label';
      label.textContent = who + '：';
      bubble.appendChild(label);
      textNode = document.createTextNode('');
      bubble.appendChild(textNode);
      row.appendChild(bubble);
      els.transcriptInner.appendChild(row);
    }
    function paint(text) {
      if (!els.transcriptInner) return;
      ensureRow();
      textNode.nodeValue = text;
      refreshCallSubtitleFlow();
      if (scrollPending) return;
      scrollPending = true;
      requestAnimationFrame(function () {
        scrollPending = false;
        scrollTranscript();
      });
    }
    return {
      update: function (raw) {
        var text = callStreamPreviewText(raw);
        if (!text) return;
        paint(text);
      },
      clear: function () {
        if (row && row.parentNode) row.remove();
        row = null;
        textNode = null;
      }
    };
  }

  function sseCallText(value) {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) {
      return value.map(function (part) {
        if (typeof part === 'string') return part;
        return (part && (part.text || part.content)) || '';
      }).join('');
    }
    return '';
  }

  async function readCallSse(res, onDelta) {
    if (!res.body || typeof res.body.getReader !== 'function') throw new Error('当前环境不支持流式读取');
    var reader = res.body.getReader();
    var decoder = new TextDecoder('utf-8');
    var buffer = '';
    var content = '';
    var finished = false;
    var handleLine = function (line) {
      if (!line || line.charAt(0) === ':') return false;
      var m = line.match(/^data:\s?(.*)$/);
      if (!m) return false;
      var payload = String(m[1] || '').trim();
      if (!payload) return false;
      if (payload === '[DONE]') return true;
      var json = null;
      try { json = JSON.parse(payload); } catch (e) { return false; }
      if (json && json.error) throw new Error((json.error.message || json.error) + '');
      if (!json || !json.choices || !json.choices[0]) return false;
      var choice = json.choices[0];
      var delta = choice.delta || {};
      var text = sseCallText(delta.content) || (typeof choice.text === 'string' ? choice.text : '');
      if (text) {
        content += text;
        if (typeof onDelta === 'function') onDelta(content);
      } else if (choice.message && choice.message.content) {
        var full = sseCallText(choice.message.content);
        if (full && full !== content) {
          content = full;
          if (typeof onDelta === 'function') onDelta(content);
        }
      }
      return false;
    };
    while (!finished) {
      var chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      var newline = buffer.indexOf('\n');
      while (newline >= 0) {
        var line = buffer.slice(0, newline).replace(/\r$/, '');
        buffer = buffer.slice(newline + 1);
        if (handleLine(line)) { finished = true; break; }
        newline = buffer.indexOf('\n');
      }
    }
    if (!finished && buffer.trim()) handleLine(buffer.replace(/\r$/, ''));
    if (!content.trim()) throw new Error('流式接口没有返回正文');
    return content;
  }

  async function requestMessages(messages, maxTokens, onDelta, modelOverride) {
    var data = app();
    var base = String(data.apiBase || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
    if (!/\/chat\/completions$/i.test(base)) base += '/chat/completions';
    var useStream = callStreamEnabled() && typeof onDelta === 'function';
    var payload = {
      model: modelOverride || data.model || 'deepseek-chat',
      messages: messages,
      temperature: 0.8,
      max_tokens: maxTokens || 180
    };
    if (useStream) payload.stream = true;
    var res = await fetch(base, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + data.apiKey
      },
      body: JSON.stringify(payload)
    });
    // 个别中转站不支持 stream，会回 400/422；原地退回普通请求。
    if (!res.ok && useStream && (res.status === 400 || res.status === 422)) {
      delete payload.stream;
      useStream = false;
      res = await fetch(base, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + data.apiKey
        },
        body: JSON.stringify(payload)
      });
    }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var contentType = String(res.headers.get('content-type') || '').toLowerCase();
    var raw = '';
    if (useStream && contentType.indexOf('text/event-stream') >= 0) {
      raw = await readCallSse(res, onDelta);
    } else {
      var body = await res.json();
      raw = body && body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content;
    }
    var content = cleanReplyText(raw || '', callActionEnabled()).trim();
    if (!content) throw new Error('没有收到角色的可用台词');
    return content;
  }

  async function requestMemberReply(member, instruction, includeTranscript, onDelta) {
    var messages = memberContextMessages(member, includeTranscript);
    if (instruction) messages.push({ role: 'user', content: instruction });
    return requestMessages(messages, 180, onDelta);
  }

  async function requestGroupOpening(member, members, index, onDelta) {
    var uName = userName();
    var others = (members || []).filter(function (m) { return m && member && m.id !== member.id; }).map(function (m) { return m.name; });
    var caller = (members || []).filter(function (m) { return m && String(m.id) === String(state.groupCallerId); })[0];
    var callerName = caller ? (caller.name || '成员') : '有人';
    var incomingLead = state.mode === 'incoming'
      ? ('这次是' + callerName + '在群里发起的语音通话' +
        (state.incomingReason ? '，由头是：' + state.incomingReason : '') + '。')
      : '';
    var instruction = (state.mode === 'incoming'
      ? '（' + uName + '刚接起群语音通话，电话接通了。' + incomingLead
      : '（' + uName + '刚把大家拉进群语音通话，电话接通了。') +
      '群里还有' + (others.length ? others.join('、') : '其他人') + '。现在轮到你先开口，只说属于你自己的第一句话；不要替别人说，也不要总结。' +
      (index === 0 ? '你是第一个出声的人。' : '') + '）';
    var content = await requestMemberReply(member, instruction, false, onDelta);
    return {
      role: 'assistant',
      content: content,
      speakerId: member.id || '',
      speakerName: member.name || '成员',
      speakerAvatar: groupMemberAvatar(member)
    };
  }

  async function requestGroupTurnReply() {
    var members = state.groupMembers || [];
    if (!members.length) return [];
    var take = Math.min(2, members.length);
    var picked = [];
    for (var i = 0; i < take; i++) {
      picked.push(members[(state.groupTurn + i) % members.length]);
    }
    var results = await Promise.all(picked.map(function (member) {
      var preview = createCallStreamPreview(member);
      return requestMemberReply(member, '', true, function (text) {
        preview.update(text);
      }).then(function (content) {
        preview.clear();
        return { content: content, speakerId: member.id || '', speakerName: member.name || '成员', speakerAvatar: groupMemberAvatar(member) };
      }, function (e) {
        preview.clear();
        console.warn('[GroupCall] ' + (member.name || '成员') + ' 没接上：', e && e.message ? e.message : e);
        return null;
      });
    }));
    state.groupTurn = (state.groupTurn + take) % members.length;
    return results.filter(Boolean);
  }
  async function requestCallReply(instruction, includeTranscript, onDelta, frame) {
    var messages = callContextMessages(includeTranscript);
    if (instruction) messages.push({ role: 'user', content: instruction });
    if (frame) {
      if (!attachFrameToLastUser(messages, frame)) {
        messages.push({ role: 'user', content: buildUserContent('（看看我现在的画面，自然接一句。）', frame) });
      }
    }
    if (!frame) return requestMessages(messages, 180, onDelta);
    var visionModel = String(app().visionModel || '').trim();
    try {
      return await requestMessages(messages, 180, onDelta, visionModel || null);
    } catch (e) {
      if (!/HTTP (400|413|415|422)/i.test(String(e && e.message ? e.message : e))) throw e;
      state.visionUnsupported = true;
      state.videoVision = false;
      syncVideoCameraUi();
      toast(visionModel ? '识图模型这次没看成，这通先用语音' : '当前模型看不了画面，这通先用语音');
      return requestMessages(stripFrameMessages(messages), 180, onDelta);
    }
  }

  async function requestOpeningLine(mode, frame) {
    var bName = botName();
    var uName = userName();
    var instruction = mode === 'incoming'
      ? ('（' + uName + '刚按下接听，电话接通了。' +
        (state.incomingReason ? '你拨这通电话时说的是：' + state.incomingReason + '。' : '') +
        '请你先开口，只说第一句话，自然接住这个由头。）')
      : '（' + uName + '主动给你打来电话，你刚接通。请你先开口，只说第一句话。）';
    var content = await requestCallReply(instruction, false, null, frame);
    return { role: 'assistant', content: content, time: nowTime(), name: bName };
  }

  async function beginFirstLine(mode) {
    if (!state.open || state.active || state.busy) return;
    var data = app();
    if (!data.apiKey) {
      setText('call-incoming-line', '还没填 API Key，电话接不通');
      setText('call-incoming-tag', '未接通');
      toast('还没填 API Key，电话接不通');
      return;
    }

    state.busy = true;
    window.__voiceCallMode = true;
    setConnecting(true);
    if (mode === 'outgoing') {
      setText('call-incoming-line', '正在接通…');
      setText('call-incoming-tag', '接通中');
    }
    try {
      var reply = await Promise.all([
        requestOpeningLine(mode, state.videoCall ? captureVideoFrame() : ''),
        new Promise(function (resolve) { setTimeout(resolve, 900); })
      ]).then(function (list) { return list[0]; });
      if (!reply) throw new Error('没有收到角色的第一句话');
      if (!state.open || state.active || state.mode !== mode) return;
      enterActive([reply]);
    } catch (e) {
      console.warn('[Call] 首次接通生成失败：', e && e.message ? e.message : e);
      setText('call-incoming-line', '电话没接通，再试一次');
      setText('call-incoming-tag', '未接通');
      toast('这通电话没接上，检查一下 API Key 或网络');
    } finally {
      if (!state.active) window.__voiceCallMode = false;
      state.busy = false;
      setConnecting(false);
    }
  }

  async function beginGroupFirstLines(members) {
    if (!state.open || state.active || state.busy || !state.groupId) return;
    var data = app();
    if (!data.apiKey) {
      setText('call-incoming-line', '还没填 API Key，群电话接不通');
      setText('call-incoming-tag', '未接通');
      toast('还没填 API Key，电话接不通');
      return;
    }
    var g = activeGroup();
    state.busy = true;
    setConnecting(true);
    setText('call-incoming-line', '正在接通 ' + members.length + ' 人…');
    setText('call-incoming-tag', '群聊语音通话');
    var openings = [];
    try {
      for (var i = 0; i < members.length; i++) {
        var member = members[i];
        setText('call-incoming-line', '正在等 ' + (member.name || '成员') + ' 开口…（' + (i + 1) + '/' + members.length + '）');
        var line = await requestGroupOpening(member, members, i);
        openings.push(line);
        setText('call-incoming-line', (member.name || '成员') + ' 已接上…（' + (i + 1) + '/' + members.length + '）');
      }
      if (!state.open || state.active || state.groupId !== (g && g.id)) return;
      if (openings.length !== members.length) throw new Error('还有成员没有开口');
      enterGroupActive(openings);
    } catch (e) {
      console.warn('[GroupCall] 首句生成失败：', e && e.message ? e.message : e);
      setText('call-incoming-line', '有人没接上，群电话还没开始');
      setText('call-incoming-tag', '未接通');
      toast('群电话没接通，检查一下 API Key 或网络');
    } finally {
      state.busy = false;
      setConnecting(false);
      if (!state.active) window.__voiceCallMode = false;
    }
  }

  function fillGroupIdentity(g, members, opts) {
    opts = opts || {};
    var groupName = (g && g.name) || '群聊';
    state.groupName = groupName;
    state.groupMembers = members.slice();
    var names = members.map(function (m) { return m.name || '成员'; }).join('、');
    var caller = members.filter(function (m) { return m && String(m.id) === String(state.groupCallerId); })[0] || members[0];
    var callerName = caller ? (caller.name || '成员') : groupName;

    if (state.mode === 'incoming') {
      setText('call-notify-name', groupName + ' · ' + callerName);
      setText('call-notify-sub', '群语音来电 · ' + members.length + ' 人');
      setText('call-incoming-name', groupName);
      setText('call-incoming-line', state.incomingReason || (callerName + ' 在群里发起了语音通话。'));
      setText('call-incoming-tag', callerName + ' 发起的群语音来电');
      setAvatar($('call-incoming-avatar'), $('call-incoming-letter'), caller ? groupMemberAvatar(caller) : '', callerName);
    } else {
      setText('call-notify-name', groupName + ' · ' + members.length + ' 人');
      setText('call-notify-sub', '群聊语音通话 · 正在接通');
      setText('call-incoming-name', groupName);
      setText('call-incoming-line', '正在接通 ' + names + '…');
      setText('call-incoming-tag', '群聊语音通话');
      setAvatar($('call-incoming-avatar'), $('call-incoming-letter'), caller ? groupMemberAvatar(caller) : '', callerName);
    }
    renderGroupPeople(members);
    setPeopleMode(true);
  }

  function updateGroupPicker() {
    var members = pickerGroup ? groupCardList(pickerGroup) : [];
    var countEl = $('group-call-picker-count');
    var startBtn = $('group-call-start-btn');
    if (countEl) countEl.textContent = '已选 ' + pickerSelected.length + ' / ' + members.length + ' 人';
    if (startBtn) {
      startBtn.disabled = !pickerSelected.length;
      startBtn.textContent = pickerSelected.length ? ('开始通话 · ' + pickerSelected.length + ' 人') : '开始通话';
    }
  }

  function renderGroupPicker() {
    var list = $('group-call-picker-list');
    if (!list || !pickerGroup) return;
    list.innerHTML = '';
    var members = groupCardList(pickerGroup);
    members.forEach(function (m) {
      var row = document.createElement('div');
      row.className = 'group-call-picker-person';
      row.setAttribute('role', 'checkbox');
      row.setAttribute('aria-checked', pickerSelected.indexOf(m.id) >= 0 ? 'true' : 'false');
      row.setAttribute('data-member-id', String(m.id || ''));
      var avatar = document.createElement('div');
      avatar.className = 'group-call-picker-avatar';
      var letter = document.createElement('span');
      letter.textContent = String(m.name || '?').trim().slice(0, 1) || '?';
      var img = document.createElement('img');
      img.alt = String(m.name || '') + '头像';
      img.onload = function () { img.classList.add('is-loaded'); };
      img.onerror = function () { img.classList.remove('is-loaded'); img.removeAttribute('src'); };
      if (groupMemberAvatar(m)) img.src = groupMemberAvatar(m);
      avatar.appendChild(letter);
      avatar.appendChild(img);
      var name = document.createElement('div');
      name.className = 'group-call-picker-name';
      name.textContent = String(m.name || '成员');
      var mark = document.createElement('div');
      mark.className = 'group-call-picker-check';
      mark.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>';
      row.appendChild(avatar);
      row.appendChild(name);
      row.appendChild(mark);
      row.classList.toggle('is-selected', pickerSelected.indexOf(m.id) >= 0);
      row.onclick = function () {
        var id = row.getAttribute('data-member-id');
        var at = pickerSelected.indexOf(id);
        if (at >= 0) pickerSelected.splice(at, 1);
        else pickerSelected.push(id);
        row.classList.toggle('is-selected', pickerSelected.indexOf(id) >= 0);
        row.setAttribute('aria-checked', pickerSelected.indexOf(id) >= 0 ? 'true' : 'false');
        updateGroupPicker();
      };
      list.appendChild(row);
    });
    updateGroupPicker();
  }

  function openGroupVoiceCall() {
    if (state.open) return;
    if (!window.__groupMode || typeof window.findGroup !== 'function') return;
    var g = window.findGroup(window.__groupMode);
    if (!g) return;
    var members = groupCardList(g);
    if (!members.length) {
      toast('这个群还没有可以通话的成员');
      return;
    }
    pickerGroup = g;
    pickerSelected = members.map(function (m) { return String(m.id); });
    window.__groupCallFromApp = false;
    var picker = $('group-call-picker');
    if (!picker) {
      toast('选人面板还没加载好，刷新一下页面');
      return;
    }
    var nameEl = $('group-call-picker-group');
    if (nameEl) nameEl.textContent = (g.name || '群聊');
    renderGroupPicker();
    picker.classList.add('is-open');
    picker.setAttribute('aria-hidden', 'false');
  }

  function closeGroupCallPicker() {
    var picker = $('group-call-picker');
    if (picker) {
      picker.classList.remove('is-open');
      picker.setAttribute('aria-hidden', 'true');
    }
  }

  function startSelectedGroupCall() {
    if (!pickerGroup) return;
    var members = groupCardList(pickerGroup).filter(function (m) { return pickerSelected.indexOf(String(m.id)) >= 0; });
    if (!members.length) {
      toast('至少选一个人通话');
      return;
    }
    var data = app();
    if (!data.apiKey) {
      toast('还没填 API Key，群电话接不通');
      return;
    }
    var g = pickerGroup;
    closeGroupCallPicker();
    openGroupCall(g, members, { fromCallApp: !!window.__groupCallFromApp });
    window.__groupCallFromApp = false;
  }

  function openGroupCall(g, members, opts) {
    opts = opts || {};
    if (state.open || !els.overlay) return;
    if (!window.VoiceInput) {
      toast('语音识别还没加载好，刷新一下页面');
      return;
    }
    state.open = true;
    state.active = false;
    state.busy = false;
    state.recordView = false;
    state.pendingRecordId = '';
    state.minimized = false;
    state.fromCallApp = !!opts.fromCallApp;
    state.sessionCharId = '';
    state.sessionCharName = '';
    state.sessionCharAvatar = '';
    hideFloat();
    state.recordId = makeRecordId();
    state.recordCharId = 'group:' + g.id;
    state.groupId = g.id;
    state.groupName = g.name || '群聊';
    state.groupMembers = members.slice();
    state.groupCall = true;
    state.groupTurn = 0;
    state.mode = opts.incoming ? 'incoming' : 'outgoing';
    state.groupCallerId = String(opts.callerId || (members[0] && members[0].id) || '');
    state.incomingReason = String(opts.reason || '').trim();
    state.replyMode = 'text';
    clearCallSpeechQueue();
    renderCallReplyMode();

    fillGroupIdentity(g, members, opts);
    setCallBackground();
    updateClock();
    setStage(true);
    clearTranscript();
    if (els.overlay) els.overlay.classList.remove('is-record');
    var sheet = $('call-record-sheet');
    if (sheet) sheet.hidden = true;
    setPill(state.mode === 'incoming' ? '等待接听' : '等待接通', '');
    setWave(false);
    setHint('', false);
    setMicDisabled(true);
    if (els.incomingStage) {
      els.incomingStage.classList.toggle('is-outgoing', state.mode === 'outgoing');
      els.incomingStage.classList.remove('is-connecting');
    }
    setConnecting(false);
    els.overlay.classList.toggle('is-call-app', !!state.fromCallApp);
    els.overlay.classList.add('is-open');
    els.overlay.setAttribute('aria-hidden', 'false');
    if (state.clockTimer) { clearInterval(state.clockTimer); state.clockTimer = null; }
    state.clockTimer = setInterval(updateClock, 60 * 1000);
    if (state.mode === 'outgoing') {
      setTimeout(function () { beginGroupFirstLines(state.groupMembers); }, 500);
    }
  }

  function openCall(mode, options) {
    if (state.open) return;
    if (!state.sessionCharId && window.__groupMode) {
      openGroupVoiceCall();
      return;
    }
    if (!els.overlay) return;
    if (!window.VoiceInput) {
      toast('语音识别还没加载好，刷新一下页面');
      return;
    }
    state.open = true;
    state.active = false;
    state.busy = false;
    state.recordView = false;
    state.pendingRecordId = '';
    state.minimized = false;
    hideFloat();
    state.recordId = makeRecordId();
    state.recordCharId = currentCharId();
    state.mode = mode === 'incoming' ? 'incoming' : 'outgoing';
    state.groupId = '';
    state.groupName = '';
    state.groupMembers = [];
    state.groupCall = false;
    state.groupTurn = 0;
    state.groupCallerId = '';
    state.incomingReason = '';
    state.replyMode = 'text';
    state.videoCall = !!(options && options.video);
    state.videoVision = false;
    state.visionUnsupported = false;
    state.cameraOn = false;
    state.cameraState = 'off';
    state.videoResumeAfterRestore = false;
    clearCallSpeechQueue();
    renderCallReplyMode();
    fillIdentity();
    fillVideoIdentity();
    setPeopleMode(false);
    setCallBackground();
    updateClock();
    setStage(true);
    setVideoMode(state.videoCall);
    clearTranscript();
    if (els.overlay) els.overlay.classList.remove('is-record');
    var sheet = $('call-record-sheet');
    if (sheet) sheet.hidden = true;
    setPill('等待接听', '');
    setWave(false);
    setHint('', false);
    setMicDisabled(true);

    if (els.incomingStage) {
      els.incomingStage.classList.toggle('is-outgoing', state.mode === 'outgoing');
      els.incomingStage.classList.remove('is-connecting');
    }
    setConnecting(false);

    if (state.mode === 'outgoing') {
      setText('call-incoming-line', '正在呼叫，等待对方接听…');
      setText('call-incoming-tag', '正在呼叫');
    } else {
      setText('call-incoming-line', '接通以后，我只听你说话。');
      setText('call-incoming-tag', '这是 ' + botName() + ' 的来电');
    }

    els.overlay.classList.toggle('is-call-app', !!state.fromCallApp);
    els.overlay.classList.toggle('is-video', !!state.videoCall);
    els.overlay.classList.add('is-open');
    els.overlay.setAttribute('aria-hidden', 'false');
    if (state.videoCall) startVideoCamera();
    if (state.clockTimer) { clearInterval(state.clockTimer); state.clockTimer = null; }
    state.clockTimer = setInterval(updateClock, 60 * 1000);

    // 用户主动拨出时，先显示等待接听；第一句生成回来才进通话页。
    if (state.mode === 'outgoing') {
      setTimeout(function () { beginFirstLine('outgoing'); }, 500);
    }
  }

  function open() { openCall('outgoing'); }

  function close() {
    if (!els.overlay) return;
    stopCallAutoListen();
    stopVideoCamera();
    stopTimer();
    hideFloat();
    if (state.clockTimer) { clearInterval(state.clockTimer); state.clockTimer = null; }
    state.open = false;
    state.active = false;
    state.busy = false;
    state.recordView = false;
    state.pendingRecordId = '';
    state.minimized = false;
    state.groupId = '';
    state.groupName = '';
    state.groupMembers = [];
    state.groupCall = false;
    state.groupTurn = 0;
    state.groupCallerId = '';
    state.incomingReason = '';
    state.fromCallApp = false;
    state.sessionCharId = '';
    state.sessionCharName = '';
    state.sessionCharAvatar = '';
    state.videoCall = false;
    state.videoVision = false;
    state.visionUnsupported = false;
    state.cameraOn = false;
    state.cameraState = 'off';
    state.videoResumeAfterRestore = false;
    window.__voiceCallMode = false;
    if (els.activeStage) els.activeStage.classList.remove('is-video');
    if (els.videoStage) els.videoStage.hidden = true;
    if (els.incomingStage) els.incomingStage.classList.remove('is-outgoing', 'is-connecting');
    setConnecting(false);
    els.overlay.classList.remove('is-open', 'is-record', 'is-call-app', 'is-video');
    els.overlay.setAttribute('aria-hidden', 'true');
    var sheet = $('call-record-sheet');
    if (sheet) sheet.hidden = true;
    setStage(true);
    removeTyping();
    showTextFallback(false);
    setWave(false);
    setMicDisabled(true);
  }

  function accept() {
    if (!state.open || state.active || state.busy || state.mode !== 'incoming') return;
    if (state.groupCall) {
      beginGroupFirstLines(state.groupMembers);
      return;
    }
    beginFirstLine('incoming');
  }

  function decline() {
    if (!state.open) return;
    var wasOutgoing = state.mode === 'outgoing';
    close();
    toast(wasOutgoing ? '已取消呼叫' : '已挂断');
  }

  function buildCallNotice(id, duration) {
    return {
      role: 'system',
      content: (state.videoCall ? '视频通话时长 ' : '通话时长 ') + formatTimer(duration),
      time: nowTime(),
      callRecordId: id,
      hiddenFromAI: true,
      notice: true
    };
  }

  function writeCallSummary(id, duration) {
    if (state.groupId) {
      var g = typeof window.findGroup === 'function' ? window.findGroup(state.groupId) : null;
      if (!g) return;
      if (!Array.isArray(g.history)) g.history = [];
      var alreadyGroup = g.history.some(function (m) { return m && m.callRecordId === id; });
      if (alreadyGroup) return;
      g.history.push({
        role: 'system',
        content: (state.videoCall ? '视频通话时长 ' : '通话时长 ') + formatTimer(duration),
        time: nowTime(),
        callRecordId: id,
        hiddenFromAI: true,
        notice: true,
        groupCall: true
      });
      g.updatedAt = Date.now();
      try { if (window.persistGroups) window.persistGroups(); } catch (e) {}
      try {
        if (window.__groupMode === g.id && typeof window.renderGroupHistory === 'function') window.renderGroupHistory(g);
      } catch (e) {}
      return;
    }
    var data = app();
    var charId = state.recordCharId || currentCharId();
    var activeId = activeChar() && activeChar().id ? String(activeChar().id) : '';
    var history = null;
    if (activeId && charId === activeId) {
      history = Array.isArray(data.chatHistory) ? data.chatHistory : [];
    } else if (typeof window.getChatHistoryForChar === 'function') {
      history = window.getChatHistoryForChar(charId) || [];
    } else {
      history = Array.isArray(data.chatHistory) ? data.chatHistory : [];
    }
    var already = history.some(function (m) { return m && m.callRecordId === id; });
    if (already) return;
    var notice = buildCallNotice(id, duration);
    history.push(notice);
    try {
      if (charId === activeId) {
        data.chatHistory = history;
        if (typeof window.saveChatHistoryNow === 'function') window.saveChatHistoryNow();
      } else if (typeof window.setChatHistoryForChar === 'function') {
        window.setChatHistoryForChar(charId, history);
      }
    } catch (e) {}
    if (charId === activeId) {
      try {
        if (typeof window.renderCallRecordNotice === 'function') window.renderCallRecordNotice(notice);
      } catch (e) {}
    }
  }

  function end() {
    if (!state.open) return;
    if (state.recordView) { closeCallRecord(); return; }
    var wasOutgoing = state.mode === 'outgoing';
    var duration = 0;
    if (state.active && state.startedAt) duration = Date.now() - state.startedAt;

    var messages = (state.transcript || []).map(function (m) {
      return {
        role: m.role,
        text: m.text,
        meta: m.meta === '接通' ? '' : (m.meta || ''),
        action: m.action || '',
        segments: (m.segments && m.segments.length) ? m.segments.map(function (s) {
          return { type: s.type === 'action' ? 'action' : 'text', text: String(s.text || '') };
        }) : [],
        speakerId: m.speakerId || '',
        speakerName: m.speakerName || ''
      };
    });
    if (state.active && duration >= 1000 && messages.length) {
      var record = {
        id: state.recordId || makeRecordId(),
        charId: state.recordCharId || currentCharId(),
        charName: state.groupId ? (state.groupName || botName()) : botName(),
        userName: userName(),
        startedAt: state.startedAt || Date.now(),
        endedAt: Date.now(),
        duration: duration,
        messages: messages,
        kind: state.videoCall ? 'video' : 'voice',
        mode: state.mode,
        direction: state.mode === 'incoming' ? 'incoming' : 'outgoing',
        fromCallApp: !!state.fromCallApp
      };
      if (state.groupId) {
        record.groupId = state.groupId;
        record.groupName = state.groupName || botName();
        record.memberIds = (state.groupMembers || []).map(function (m) { return m.id; });
      }
      saveCallRecord(record);
      writeCallSummary(record.id, duration);
    }

    clearCallSpeechQueue();
    try { if (window.CharVoice && typeof window.CharVoice.stop === 'function') window.CharVoice.stop(); } catch (e) {}
    close();
    try {
      window.dispatchEvent(new CustomEvent('momo:call-ended', {
        detail: { recordId: wasOutgoing && duration <= 1000 ? '' : (state.recordId || ''), duration: duration }
      }));
    } catch (e) {}
    if (duration > 1000) {
      toast('通话结束 · ' + formatTimer(duration));
    } else if (wasOutgoing) {
      toast('已取消呼叫');
    } else {
      toast('已挂断');
    }
  }

  function formatRecordDate(ms) {
    try {
      var d = new Date(ms || Date.now());
      var m = String(d.getMonth() + 1).padStart(2, '0');
      var day = String(d.getDate()).padStart(2, '0');
      var hh = String(d.getHours()).padStart(2, '0');
      var mm = String(d.getMinutes()).padStart(2, '0');
      return m + '月' + day + '日 ' + hh + ':' + mm;
    } catch (e) { return ''; }
  }

  function renderRecordMessages(record) {
    var list = $('call-record-list');
    if (!list) return;
    list.innerHTML = '';
    var messages = (record && record.messages) || [];
    if (!messages.length) {
      var empty = document.createElement('div');
      empty.className = 'call-record-empty';
      empty.textContent = '这通电话没有留下转写';
      list.appendChild(empty);
      return;
    }
    messages.forEach(function (m) {
      if (!m || (!m.text && !m.action)) return;
      var segments = (m.segments && m.segments.length) ? m.segments : null;
      if (segments) {
        var lastSegText = -1;
        segments.forEach(function (s, si) { if (s.type !== 'action') lastSegText = si; });
        segments.forEach(function (seg, si) {
          if (seg.type === 'action') {
            var a = document.createElement('div');
            a.className = 'call-record-action';
            a.textContent = (m.speakerName ? m.speakerName + ' · ' : '') + String(seg.text || '');
            list.appendChild(a);
            return;
          }
          var t = document.createElement('div');
          t.className = 'call-record-msg ' + (m.role === 'user' ? 'user' : 'assistant');
          var b = document.createElement('div');
          b.className = 'call-record-bubble';
          b.textContent = String(seg.text || '');
          t.appendChild(b);
          if (si === lastSegText) {
            var metaText = record && record.groupId
              ? (m.speakerName || (m.role === 'user' ? '你' : '对方'))
              : (m.meta || (m.role === 'user' ? '你' : '对方'));
            if (metaText && metaText !== '接通') {
              var mt = document.createElement('div');
              mt.className = 'call-record-meta';
              mt.textContent = metaText;
              b.appendChild(mt);
            }
          }
          list.appendChild(t);
        });
        return;
      }
      if (m.action) {
        var action = document.createElement('div');
        action.className = 'call-record-action';
        action.textContent = (m.speakerName ? m.speakerName + ' · ' : '') + String(m.action);
        list.appendChild(action);
      }
      if (!m.text) return;
      var row = document.createElement('div');
      row.className = 'call-record-msg ' + (m.role === 'user' ? 'user' : 'assistant');
      var bubble = document.createElement('div');
      bubble.className = 'call-record-bubble';
      bubble.textContent = String(m.text);
      row.appendChild(bubble);
      var metaText = record && record.groupId
        ? (m.speakerName || (m.role === 'user' ? '你' : '对方'))
        : (m.meta || (m.role === 'user' ? '你' : '对方'));
      if (metaText && metaText !== '接通') {
        var meta = document.createElement('div');
        meta.className = 'call-record-meta';
        meta.textContent = metaText;
        bubble.appendChild(meta);
      }
      list.appendChild(row);
    });
    list.scrollTop = 0;
  }

  function fillRecordStage(record) {
    var isGroup = !!(record && record.groupId);
    var bName = record.charName || (isGroup ? (record.groupName || '群聊') : botName());
    setText('call-record-duration', formatTimer(record.duration || 0));
    if (isGroup) {
      var count = (record.memberIds || []).length;
      setText('call-record-sub', '群聊语音通话 · ' + count + ' 人 · ' + formatRecordDate(record.startedAt));
    } else {
      var recordKind = record && record.kind === 'video' ? '视频通话' : '语音通话';
      setText('call-record-sub', '与 ' + bName + ' 的' + recordKind + ' · ' + formatRecordDate(record.startedAt));
    }
    var avatar = $('call-record-avatar');
    if (avatar) avatar.textContent = String(bName || '群').trim().slice(0, 1) || '群';
    renderRecordMessages(record);
  }

  function openCallRecord(id, opts) {
    var record = getCallRecord(id);
    if (!record) {
      toast('这条通话记录已经不在了');
      return;
    }
    if (!els.overlay) return;
    opts = opts || {};
    closeCallRecordSheet();
    hideFloat();
    state.open = true;
    state.active = false;
    state.busy = false;
    state.recordView = true;
    state.recordId = record.id;
    state.recordCharId = record.charId || currentCharId();
    state.fromCallApp = !!opts.fromCallApp;
    window.__voiceCallMode = false;
    setCallBackground();
    if (els.incomingStage) els.incomingStage.hidden = true;
    if (els.activeStage) els.activeStage.hidden = true;
    var stage = $('call-record-stage');
    if (stage) stage.hidden = false;
    els.overlay.classList.toggle('is-call-app', !!state.fromCallApp);
    els.overlay.classList.add('is-open', 'is-record');
    els.overlay.setAttribute('aria-hidden', 'false');
    fillRecordStage(record);
  }

  function closeCallRecord() {
    if (!state.recordView) return;
    close();
  }

  function closeCallRecordSheet() {
    var sheet = $('call-record-sheet');
    if (sheet) sheet.hidden = true;
    state.pendingRecordId = '';
  }

  function showCallRecordOptions(id) {
    var record = getCallRecord(id);
    if (!record) {
      toast('这条通话记录已经不在了');
      return;
    }
    state.pendingRecordId = record.id;
    var sheet = $('call-record-sheet');
    if (!sheet) { openCallRecord(record.id); return; }
    setText('call-record-sheet-head', '通话时长 ' + formatTimer(record.duration || 0));
    sheet.hidden = false;
  }

  function openCallRecordFromSheet() {
    var id = state.pendingRecordId;
    if (!id) return;
    closeCallRecordSheet();
    openCallRecord(id);
  }

  function showTextFallback(open) {
    if (!els.textRow) return;
    els.textRow.classList.toggle('is-open', !!open);
    if (els.keyboard) {
      els.keyboard.classList.toggle('is-open', !!open);
      els.keyboard.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    if (open) {
      setTimeout(function () { try { els.textInput.focus(); } catch (e) {} }, 80);
    }
  }

  function toggleCallTextInput() {
    if (!state.active || !els.textRow) return;
    var open = !els.textRow.classList.contains('is-open');
    showTextFallback(open);
    if (open) {
      setHint('键盘打字 · 发送后仍按语音显示', true);
    } else {
      setHint('按住说话 · 松手发送，TA 接着回', false);
    }
  }

  function setVoiceState(mode, payload) {
    if (!state.active) return;
    setFloatVoiceState(mode, payload);
    if (mode === 'listening') {
      setPill('我在听', 'listening');
      setWave(true);
      setHint('正在听，松开转成文字', true);
    } else if (mode === 'preview') {
      var preview = String(payload || '').replace(/\s+/g, ' ').trim();
      if (preview.length > 22) preview = preview.slice(0, 22) + '…';
      setHint(preview ? '听见了：' + preview : '正在听，松开转成文字', true);
    } else if (mode === 'transcribing') {
      setPill('转写中', '');
      setWave(false);
      setHint('松手了，正在把声音转成文字…', true);
    } else if (mode === 'thinking') {
      setPill('我在想', 'thinking');
      setWave(false);
      setHint('等我说完这一句', false);
    } else if (mode === 'error') {
      setPill('没听清', '');
      setWave(false);
      setHint(String(payload || '再说一次，我这边没接住'), false);
    } else {
      setPill('我在听', 'listening');
      setWave(false);
      var typingOpen = !!(els.textRow && els.textRow.classList.contains('is-open'));
      if (typingOpen) setHint('键盘打字 · 发送后仍按语音显示', true);
      else if (window.CallVoice && typeof window.CallVoice.isAutoListening === 'function' && window.CallVoice.isAutoListening()) setHint('直接说话就行 · 它念话时你一开口就停', false);
      else setHint('按住说话 · 松手发送，TA 接着回', false);
    }
  }

  async function sendTranscript(rawText, duration) {
    if (!state.active || state.busy) return;
    var text = String(rawText || '').trim();
    if (!text) return;

    var data = app();
    if (!data.apiKey) {
      appendMessage('user', text, duration ? '语音 · ' + Math.max(1, Math.round(duration)) + '″' : '语音');
      toast('还没填 API Key，电话接不通');
      return;
    }

    state.busy = true;
    setMicDisabled(true);
    appendMessage('user', text, duration ? '语音 · ' + Math.max(1, Math.round(duration)) + '″' : '语音');
    setVoiceState('thinking');
    var frame = state.videoCall && state.videoVision ? captureVideoFrame() : '';
    var typing = showTyping();
    var streamPreview = null;

    try {
      window.__voiceCallMode = true;

      if (state.groupId) {
        var groupReplies = await requestGroupTurnReply();
        if (!groupReplies.length) throw new Error('群里没有成员接话');
        groupReplies.forEach(function (reply) {
          appendMessage('assistant', reply.content, '', {
            id: reply.speakerId,
            name: reply.speakerName,
            avatar: reply.speakerAvatar
          });
        });
      } else {
        streamPreview = createCallStreamPreview(null);
        var reply = await requestCallReply('', true, function (text) {
          streamPreview.update(text);
        }, frame);
        streamPreview.clear();
        if (reply) appendMessage('assistant', reply, '');
      }
    } catch (e) {
      if (streamPreview) streamPreview.clear();
      console.warn('[Call] 通话回复失败：', e && e.message ? e.message : e);
      toast('这通电话没接上，检查一下 API Key 或网络');
      appendMessage('assistant', '……', '信号断了一下');
    } finally {
      if (streamPreview) streamPreview.clear();
      if (!state.active) window.__voiceCallMode = false;
      if (typing && typing.parentNode) typing.remove();
      removeTyping();
      state.busy = false;
      if (state.active) {
        setMicDisabled(false);
        setVoiceState('idle');
      }
    }
  }

  // 通话语音耳朵：配了 ElevenLabs Key 时用 Scribe 识别（手机也能用），否则退回浏览器识别。
  // 按下麦克风先掐掉角色正在念的声音——这就是「手动打断」。
  function callVoiceReady() {
    try {
      return !!(window.CallVoice && window.CallVoice.enabled());
    } catch (e) { return false; }
  }

  function startCallListening() {
    if (!callVoiceReady()) { window.VoiceInput.start(); return false; }
    window.CallVoice.interrupt();
    // 手动按住时先放掉免提正在录的那一段，免得两路同时录同一支麦克风
    try { if (window.CallVoice.cancelAutoCapture) window.CallVoice.cancelAutoCapture(); } catch (e) {}
    setVoiceState('listening');
    window.CallVoice.start().then(function (ok) {
      if (ok) return;
      // 麦克风没开起来：退回浏览器识别，至少还能用
      setVoiceState('idle');
      try { window.VoiceInput.start(); } catch (e) {}
    });
    return true;
  }

  function finishCallListening(onDone) {
    if (window.CallVoice && window.CallVoice.isRecording()) {
      setVoiceState('transcribing');
      window.CallVoice.stop().then(function (res) {
        if (!res || !res.ok) {
          setVoiceState('error', (res && res.error) || '没听清，再说一次');
          if (typeof onDone === 'function') onDone();
          return;
        }
        sendTranscript(res.text, res.seconds).then(function () {
          if (typeof onDone === 'function') onDone();
        }, function () { if (typeof onDone === 'function') onDone(); });
      });
      return true;
    }
    window.VoiceInput.stop();
    return false;
  }

  // 免提（近似真流式）：通话中一直听着音量。
  // 角色念话时你一张嘴 -> 立刻停掉朗读 + 直接开始录你说的；说完静音 0.8 秒自动提交。
  var callAutoArmed = false;
  var AUTO_PREF_KEY = 'momo_call_auto_v1';

  function callAutoPref() {
    try {
      var v = localStorage.getItem(AUTO_PREF_KEY);
      return v === null ? true : v === '1';
    } catch (e) { return true; }
  }

  function saveCallAutoPref(on) {
    try { localStorage.setItem(AUTO_PREF_KEY, on ? '1' : '0'); } catch (e) {}
  }

  function renderCallAutoToggle() {
    var btn = els.autoToggle || $('call-auto-toggle');
    if (!btn) return;
    var on = callAutoPref();
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
    var text = btn.querySelector('.call-auto-text');
    if (text) text.textContent = on ? '免提' : '免提关';
  }

  function toggleCallAuto() {
    var next = !callAutoPref();
    saveCallAutoPref(next);
    renderCallAutoToggle();
    if (!next) {
      stopCallAutoListen();
      if (state.active) {
        setVoiceState('idle');
        setHint('免提关了 · 按住麦克风说话', false);
      }
      return;
    }
    if (!state.active) return;
    if (state.groupId) {
      setHint('群聊通话不支持免提，按住麦克风说', false);
      return;
    }
    startCallAutoListen().then(function (ok) {
      if (!state.active) return;
      setHint(ok ? '直接说话就行 · 它念话时你一开口就停' : '免提没开起来（检查麦克风权限）· 可以按住说话', false);
    });
  }
  window.toggleCallAuto = toggleCallAuto;

  function bindAutoToggle() {
    var btn = els.autoToggle || $('call-auto-toggle');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggleCallAuto();
    });
    renderCallAutoToggle();
  }

  function callAutoSpeaking() {
    return !!(callSpeakBusy || (callSpeakQueue && callSpeakQueue.length));
  }

  function stopCallAutoListen() {
    callAutoArmed = false;
    try {
      if (window.CallVoice && typeof window.CallVoice.stopAutoListen === 'function') window.CallVoice.stopAutoListen();
    } catch (e) {}
  }

  function startCallAutoListen() {
    if (callAutoArmed) return Promise.resolve(true);
    if (state.groupId) return Promise.resolve(false); // 群聊先不接免提：多个角色抢话节奏太乱
    if (!callVoiceReady() || typeof window.CallVoice.autoListen !== 'function') return Promise.resolve(false);
    callAutoArmed = true;
    return window.CallVoice.autoListen({
      isAiSpeaking: callAutoSpeaking,
      canStart: function () {
        return !!state.active && !state.busy && !window.CallVoice.isRecording() && !!els.mic && !els.mic.disabled;
      },
      onStart: function () {
        // 你一开口：先把它的声音掐掉，再开始录你的
        clearCallSpeechQueue();
        try { if (window.CharVoice && typeof window.CharVoice.stop === 'function') window.CharVoice.stop(); } catch (e) {}
        setVoiceState('listening');
        setHint('听到你说话了，接着说，说完自动发出去', true);
      },
      onResult: function (res) {
        if (!state.active) return;
        if (!res || !res.ok) {
          setVoiceState('error', (res && res.error) || '没听清，再说一次');
          return;
        }
        sendTranscript(res.text, res.seconds);
      },
      onTooShort: function () {
        if (!state.active) return;
        setVoiceState('idle');
      }
    }).then(function (ok) {
      if (!ok) { callAutoArmed = false; return false; }
      if (state.active && !callAutoArmed) { stopCallAutoListen(); return false; }
      if (state.active) setHint('直接说话就行 · 它念话时你一开口就停', false);
      return true;
    }).catch(function () { callAutoArmed = false; return false; });
  }

  function bindMic() {
    if (!els.mic) return;
    var pointerId = null;
    els.mic.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (!state.active || state.busy) return;
      e.preventDefault();
      pointerId = e.pointerId;
      try { if (els.mic.setPointerCapture) els.mic.setPointerCapture(e.pointerId); } catch (err) {}
      startCallListening();
    });
    els.mic.addEventListener('pointerup', function (e) {
      if (!state.active) return;
      if (pointerId !== null && e.pointerId !== pointerId) return;
      pointerId = null;
      finishCallListening();
    });
    els.mic.addEventListener('pointercancel', function (e) {
      if (!state.active) return;
      pointerId = null;
      if (window.CallVoice) window.CallVoice.cancel();
      window.VoiceInput.cancel();
      setVoiceState('idle');
    });
    els.mic.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function bindFloat() {
    var tile = $('call-float-tile');
    var endBtn = $('call-float-end');
    if (!tile) return;

    var pointerId = null;
    var holdTimer = null;
    var holding = false;
    var longTriggered = false;

    function resetHold() {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      pointerId = null;
      holding = false;
      longTriggered = false;
    }

    function canTalk() {
      if (callVoiceReady()) return true;
      if (!window.VoiceInput) {
        toast('语音识别还没加载好，刷新一下页面');
        return false;
      }
      if (!window.VoiceInput.isSupported) {
        toast('这个浏览器不支持语音识别，回全屏可以打字');
        return false;
      }
      return true;
    }

    tile.addEventListener('pointerdown', function (e) {
      if (!state.minimized || !state.active) return;
      if (endBtn && e.target && endBtn.contains(e.target)) return;
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      pointerId = e.pointerId;
      holding = false;
      longTriggered = false;
      try { if (tile.setPointerCapture) tile.setPointerCapture(e.pointerId); } catch (err) {}
      holdTimer = setTimeout(function () {
        holdTimer = null;
        longTriggered = true;
        if (!state.minimized || !state.active) return;
        if (state.busy) { toast('等我说完这一句'); return; }
        if (!canTalk()) return;
        holding = true;
        setFloatVoiceState('listening');
        startCallListening();
      }, 380);
    });

    tile.addEventListener('pointerup', function (e) {
      if (pointerId !== null && e.pointerId !== pointerId) return;
      var wasHolding = holding;
      var wasLong = longTriggered;
      resetHold();
      if (wasHolding) {
        finishCallListening();
      } else if (!wasLong) {
        restoreCall();
      }
    });

    tile.addEventListener('pointercancel', function (e) {
      if (pointerId !== null && e.pointerId !== pointerId) return;
      var wasHolding = holding;
      resetHold();
      if (wasHolding) {
        if (window.CallVoice) window.CallVoice.cancel();
        window.VoiceInput.cancel();
        setFloatVoiceState('idle');
      }
    });

    tile.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    tile.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        restoreCall();
      }
    });

    if (endBtn) {
      endBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        window.endVoiceCall();
      });
      endBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    }
  }


  function bindTextFallback() {
    if (!els.textSend || !els.textInput) return;
    function submit() {
      var text = String(els.textInput.value || '').trim();
      if (!text || !state.active || state.busy) return;
      els.textInput.value = '';
      sendTranscript(text, 0);
    }
    els.textSend.addEventListener('click', submit);
    els.textInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });
  }

  function init() {
    els.overlay = $('call-overlay');
    if (!els.overlay) return;
    els.callBg = $('call-bg');
    els.incomingStage = $('call-incoming');
    els.activeStage = $('call-active');
    els.videoStage = $('call-video-stage');
    els.videoSelf = $('call-video-self-video');
    els.videoSelfEmpty = $('call-video-self-empty');
    els.videoCamBtn = $('call-video-cam-btn');
    els.videoVision = $('call-video-vision');
    els.videoVisionText = $('call-video-vision-text');
    els.pill = $('call-status-pill');
    els.wave = $('call-wave');
    els.transcript = $('call-transcript');
    els.transcriptInner = $('call-transcript-inner');
    els.hint = $('call-footer-hint');
    els.autoToggle = $('call-auto-toggle');
    els.mic = $('call-mic-btn');
    els.keyboard = $('call-keyboard-btn');
    els.textRow = $('call-text-fallback');
    els.textInput = $('call-text-input');
    els.textSend = $('call-text-send');
    els.float = $('call-float');

    // 挂到手机根节点，避免被聊天页 overflow / transform 裁切。
    var phoneRoot = $('phone-screen-root');
    if (phoneRoot && els.overlay.parentNode !== phoneRoot) {
      phoneRoot.appendChild(els.overlay);
    }
    if (phoneRoot && els.float && els.float.parentNode !== phoneRoot) {
      phoneRoot.appendChild(els.float);
    }
    var sheet = $('call-record-sheet');
    if (phoneRoot && sheet && sheet.parentNode !== phoneRoot) {
      phoneRoot.appendChild(sheet);
    }
    var picker = $('group-call-picker');
    if (phoneRoot && picker && picker.parentNode !== phoneRoot) {
      phoneRoot.appendChild(picker);
    }

    bindMic();
    bindFloat();
    bindAutoToggle();
    bindTextFallback();
    document.addEventListener('visibilitychange', function () {
      if (!state.videoCall) return;
      if (document.hidden) {
        if (state.cameraOn) {
          state.videoResumeAfterRestore = true;
          stopVideoCamera();
        }
      } else if (state.open && state.active && !state.minimized && state.videoResumeAfterRestore) {
        state.videoResumeAfterRestore = false;
        startVideoCamera();
      }
    });
    fillIdentity();
    setPeopleMode(false);
    updateClock();
    renderCallReplyMode();

    window.VoiceInput && (window.__voiceCallMode = false);
  }

  function setCallSessionChar(charId) {
    var c = findCharacter(charId);
    if (!c) return false;
    state.sessionCharId = String(c.id);
    state.sessionCharName = c.name || '角色';
    state.sessionCharAvatar = c.avatarData || c.avatar || '';
    return true;
  }

  function openCallWithChar(charId, mode, options) {
    if (state.open) return false;
    if (!setCallSessionChar(charId)) {
      toast('这个联系人已经不在通讯录里了');
      return false;
    }
    state.fromCallApp = !!(options && options.fromCallApp);
    openCall(mode === 'incoming' ? 'incoming' : 'outgoing', options || {});
    return !!state.open;
  }

  window.openVoiceCallWithChar = function (charId, options) {
    return openCallWithChar(charId, 'outgoing', options);
  };
  window.openVideoCallWithChar = function (charId, options) {
    var opts = options || {};
    opts.video = true;
    return openCallWithChar(charId, 'outgoing', opts);
  };
  window.openIncomingVoiceCallFromChar = function (charId, options) {
    var opts = (typeof options === 'string') ? { reason: options } : (options || {});
    if (!openCallWithChar(charId, 'incoming', opts)) return false;
    state.incomingReason = String(opts.reason || '').trim();
    if (state.incomingReason) {
      setText('call-incoming-line', state.incomingReason);
      setText('call-incoming-tag', '这是 ' + botName() + ' 的来电');
    }
    return true;
  };
  window.openGroupVoiceCallForGroup = function (groupId, memberIds, options) {
    if (state.open) return false;
    var g = (typeof window.findGroup === 'function') ? window.findGroup(groupId) : null;
    if (!g) {
      toast('这个群已经不存在了');
      return false;
    }
    var all = groupCardList(g);
    var ids = Array.isArray(memberIds) ? memberIds.map(function (id) { return String(id); }) : [];
    var members = ids.length ? all.filter(function (m) { return ids.indexOf(String(m.id)) >= 0; }) : all;
    if (!members.length) {
      toast('这个群还没有可以通话的成员');
      return false;
    }
    var opts = options || {};
    opts.fromCallApp = true;
    openGroupCall(g, members, opts);
    return !!(state.open && state.groupCall);
  };
  window.openGroupCallPickerForGroup = function (groupId, memberIds) {
    if (state.open) return false;
    var g = (typeof window.findGroup === 'function') ? window.findGroup(groupId) : null;
    if (!g) return false;
    var all = groupCardList(g);
    if (!all.length) {
      toast('这个群还没有可以通话的成员');
      return false;
    }
    pickerGroup = g;
    window.__groupCallFromApp = true;
    var ids = Array.isArray(memberIds) ? memberIds.map(function (id) { return String(id); }) : [];
    pickerSelected = ids.length
      ? all.filter(function (m) { return ids.indexOf(String(m.id)) >= 0; }).map(function (m) { return String(m.id); })
      : all.map(function (m) { return String(m.id); });
    if (!pickerSelected.length) pickerSelected = all.map(function (m) { return String(m.id); });
    var picker = $('group-call-picker');
    if (!picker) return false;
    var nameEl = $('group-call-picker-group');
    if (nameEl) nameEl.textContent = (g.name || '群聊');
    renderGroupPicker();
    picker.classList.add('is-open');
    picker.setAttribute('aria-hidden', 'false');
    return true;
  };

  window.openVoiceCall = function (mode) {
    openCall(mode === 'incoming' ? 'incoming' : 'outgoing');
  };
  window.openChatVoiceCall = function () {
    if (window.__groupMode) { openGroupVoiceCall(); return; }
    openCall('outgoing');
  };
  window.openGroupVoiceCall = openGroupVoiceCall;
  window.closeGroupCallPicker = closeGroupCallPicker;
  window.startSelectedGroupCall = startSelectedGroupCall;
  window.openIncomingVoiceCall = function (options) {
    if (state.open || window.__groupMode) return false;
    var opts = (typeof options === 'string') ? { reason: options } : (options || {});
    openCall('incoming');
    if (!state.open) return false;
    state.incomingReason = String(opts.reason || '').trim();
    if (state.incomingReason) {
      setText('call-incoming-line', state.incomingReason);
      setText('call-incoming-tag', '这是 ' + botName() + ' 的来电');
    }
    return true;
  };
  window.openIncomingGroupVoiceCall = function (options) {
    if (state.open) return false;
    var opts = options || {};
    var gid = String(opts.groupId || window.__groupMode || '');
    if (!window.__groupMode || window.__groupMode !== gid) return false;
    var g = (typeof window.findGroup === 'function') ? window.findGroup(gid) : null;
    if (!g) return false;
    var all = groupCardList(g);
    var ids = (Array.isArray(opts.memberIds) ? opts.memberIds : []).map(function (id) { return String(id); });
    var members = all.filter(function (m) { return ids.indexOf(String(m.id)) >= 0; });
    if (!members.length) return false;
    var callerId = String(opts.callerId || (members[0] && members[0].id) || '');
    if (!members.some(function (m) { return String(m.id) === callerId; })) callerId = String(members[0].id);
    openGroupCall(g, members, {
      incoming: true,
      callerId: callerId,
      reason: String(opts.reason || '').trim()
    });
    return !!(state.open && state.groupCall);
  };

  window.declineVoiceCall = decline;
  window.acceptVoiceCall = accept;
  window.endVoiceCall = end;
  window.minimizeVoiceCall = minimizeCall;
  window.restoreVoiceCall = restoreCall;
  window.openCallRecord = openCallRecord;
  window.closeCallRecord = closeCallRecord;
  window.showCallRecordOptions = showCallRecordOptions;
  window.closeCallRecordSheet = closeCallRecordSheet;
  window.openCallRecordFromSheet = openCallRecordFromSheet;
  window.callVoiceState = setVoiceState;
  window.toggleCallCamera = toggleCallCamera;
  window.upgradeCallToVideo = upgradeCallToVideo;
  window.callHandleVoiceResult = function (text, duration) {
    if (!state.active) return;
    sendTranscript(text, duration);
    return true;
  };
  window.toggleCallTextInput = toggleCallTextInput;
  window.callToggleTextFallback = toggleCallTextInput;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
