/* 小手机 ↔ QQ 官方机器人：绑定码、状态、解绑、最近对话。
   只做单角色、纯文字、私聊；不碰微信个人号。 */
(function () {
  'use strict';
  if (window.QQBridge) return;

  var STORE_KEY = 'momo_qq_bridge_v1';
  var st = loadState();
  var pollTimer = null;
  var tickTimer = null;

  function $(id) { return document.getElementById(id); }

  function loadState() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch (e) { return {}; }
  }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function activeChar() {
    try {
      return (typeof window.getActiveCharacter === 'function') ? window.getActiveCharacter() : null;
    } catch (e) { return null; }
  }

  function hero() {
    try { return (window.appData && window.appData.hero) || {}; } catch (e) { return {}; }
  }

  function activeMask() {
    try {
      return (typeof window.getActiveMask === 'function') ? window.getActiveMask() : null;
    } catch (e) { return null; }
  }

  function stripHistory(text) {
    return String(text || '')
      .replace(/\[[^\]\n]{0,160}\]/g, '')
      .replace(/\n+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
  }

  function buildPack(char) {
    var mask = activeMask();
    var h = hero();
    var longProfile = '';
    try {
      if (window.MemoryEngine && typeof window.MemoryEngine.longProfileFor === 'function') {
        var profile = window.MemoryEngine.longProfileFor('single', char.id);
        if (profile && typeof window.MemoryEngine.longProfileDoorplateText === 'function') {
          longProfile = window.MemoryEngine.longProfileDoorplateText(profile, 700) || '';
        }
      }
    } catch (e) {}
    var aiAware = false;
    try {
      aiAware = !!(window.MomMode && typeof window.MomMode.isAiAware === 'function' && window.MomMode.isAiAware(char.id));
    } catch (e) {}

    var recent = [];
    try {
      var history = (typeof window.getChatHistoryForChar === 'function')
        ? (window.getChatHistoryForChar(char.id) || [])
        : [];
      recent = history
        .filter(function (m) {
          if (!m || (m.role !== 'user' && m.role !== 'assistant')) return false;
          if (m.media || m.sayCard || m.isSearchCard) return false;
          var text = stripHistory(m.content);
          return !!text && text !== '[IMAGE]' && text.indexOf('IMAGE') !== 0;
        })
        .map(function (m) {
          return { role: m.role, content: stripHistory(m.content), time: m.time || '' };
        })
        .slice(-10);
    } catch (e) {}

    return {
      charId: String(char.id || ''),
      charName: String(char.name || '未命名角色').slice(0, 40),
      charTag: String(char.tag || '').slice(0, 30),
      charIntro: String(char.intro || '').slice(0, 1200),
      charPrompt: String(char.prompt || '').slice(0, 5000),
      longProfile: longProfile,
      userName: String((mask && mask.name) || h.userName || '你').slice(0, 40),
      userRemark: String((mask && mask.remark) || '').slice(0, 30),
      aiAware: aiAware,
      recent: recent
    };
  }

  function llmConfig() {
    var a = {};
    try { a = window.appData || {}; } catch (e) {}
    var base = String(a.apiBase || '').trim();
    var key = String(a.apiKey || '').trim();
    var model = String(a.model || '').trim() || 'deepseek-chat';
    if (!base || !key) {
      try {
        base = base || String(localStorage.getItem('momo_api_base') || '').trim();
        key = key || String(localStorage.getItem('momo_api_key') || '').trim();
        model = model || String(localStorage.getItem('momo_api_model') || 'deepseek-chat').trim();
      } catch (e) {}
    }
    return { base: base, key: key, model: model };
  }

  function formatTime(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    if (Number.isNaN(d.getTime())) return '';
    var now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    var hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (sameDay) {
      var diff = Math.round((now.getTime() - d.getTime()) / 1000);
      if (diff >= 0 && diff < 60) return '刚刚';
      if (diff >= 60 && diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
      return '今天 ' + hm;
    }
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
  }

  function setStatus(text) {
    var el = $('qq-bridge-status');
    if (el) el.textContent = text;
  }

  function render(data) {
    var char = activeChar();
    var dataBound = !!(data && data.bound);
    var state = dataBound ? '已绑定' : (st.code ? '待绑定' : '未绑定');
    var badge = $('qq-bridge-state');
    if (badge) badge.textContent = state;

    var charEl = $('qq-bridge-char');
    if (charEl) {
      var line = '当前角色：' + (char ? char.name : '还没有选中角色');
      if (dataBound && data && data.charName && (!char || data.charName !== char.name)) {
        line += '｜QQ 连着：' + data.charName;
      }
      charEl.textContent = line;
    }

    var codeBox = $('qq-bridge-code-box');
    var codeEl = $('qq-bridge-code');
    if (codeBox) codeBox.style.display = st.code ? 'block' : 'none';
    if (codeEl) codeEl.textContent = st.code || '000000';

    var bindBtn = $('qq-bridge-bind-btn');
    if (bindBtn) bindBtn.textContent = dataBound ? '重新绑定当前角色' : (st.code ? '重新生成绑定码' : '生成绑定码');

    if (dataBound && data) {
      var bits = ['已绑定'];
      if (data.openidMask) bits.push('QQ ' + data.openidMask);
      if (data.lastAt) bits.push('上次 ' + formatTime(data.lastAt));
      setStatus(bits.join(' · ') + '。发「解绑」也可以断开。');
    } else if (st.code) {
      setStatus('在 QQ 里私聊机器人，发送「绑定 ' + st.code + '」。');
    } else {
      setStatus('还没有绑定。生成绑定码后，去 QQ 私聊机器人。');
    }

    renderRecent(data && data.recent, data && data.charName);
    tick();
  }

  function renderRecent(list, charName) {
    var box = $('qq-bridge-recent');
    if (!box) return;
    box.textContent = '';
    if (!Array.isArray(list) || !list.length) {
      box.style.display = 'none';
      return;
    }
    box.style.display = 'block';
    var title = document.createElement('div');
    title.style.cssText = 'font-size:10.5px;color:var(--color-text-secondary);margin-bottom:7px;';
    title.textContent = 'QQ 最近对话';
    box.appendChild(title);
    list.slice(-6).forEach(function (m) {
      var row = document.createElement('div');
      row.style.cssText = 'font-size:11px;line-height:1.55;color:var(--color-text-secondary);margin-top:4px;word-break:break-word;';
      var who = m.role === 'user' ? '你' : (charName || '角色');
      var name = document.createElement('span');
      name.style.cssText = 'font-weight:700;color:var(--color-text-primary);margin-right:5px;';
      name.textContent = who + '：';
      var body = document.createElement('span');
      body.textContent = String(m.content || '').slice(0, 220);
      row.appendChild(name);
      row.appendChild(body);
      box.appendChild(row);
    });
  }

  function tick() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    var cd = $('qq-bridge-countdown');
    if (!st.code) {
      if (cd) cd.textContent = '10 分钟内有效';
      return;
    }
    var update = function () {
      var left = Number(st.codeExpiresAt || 0) - Date.now();
      if (left <= 0) {
        st.code = '';
        saveState();
        render();
        return;
      }
      if (cd) {
        cd.textContent = left > 60000
          ? (Math.ceil(left / 60000) + ' 分钟后失效')
          : (Math.max(1, Math.ceil(left / 1000)) + ' 秒后失效');
      }
    };
    update();
    tickTimer = setInterval(update, 1000);
  }

  function stopPoll() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function startPoll() {
    stopPoll();
    var tries = 0;
    pollTimer = setInterval(function () {
      tries += 1;
      if (tries > 40 || !st.token || !st.code) {
        stopPoll();
        return;
      }
      refreshStatus(false);
    }, 3000);
  }

  function startBind() {
    var char = activeChar();
    if (!char || !char.id) {
      setStatus('还没有选中角色。先在聊天里选一个角色。');
      return;
    }
    var llm = llmConfig();
    if (!llm.base || !llm.key) {
      setStatus('还没有填模型 API。先去「API 预设与连接」填地址和 Key，再回来生成绑定码。');
      return;
    }
    var btn = $('qq-bridge-bind-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '正在生成…';
    }
    setStatus('正在把角色包发到中继…');
    fetch('/api/qq/bind', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ charId: char.id, charName: char.name, pack: buildPack(char), llm: llm })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new Error(data.error || ('http_' + res.status));
        return data;
      });
    }).then(function (data) {
      if (!data.ok || !data.code || !data.token) throw new Error(data.error || 'bad_bind_response');
      st.token = data.token;
      st.charId = data.charId;
      st.charName = data.charName;
      st.code = data.code;
      st.codeExpiresAt = Date.now() + (Number(data.expiresIn) || 600) * 1000;
      st.bound = false;
      saveState();
      render();
      startPoll();
    }).catch(function (err) {
      var code = String((err && err.message) || '');
      var msg = '生成失败，稍后再试。';
      if (code.indexOf('missing_llm_config') >= 0) msg = '还没有填模型 API。先去「API 预设与连接」填地址和 Key。';
      else if (code.indexOf('missing_qq_secret') >= 0) msg = '中继还没配 QQ Bot Secret。先在 Cloudflare 里配好。';
      else if (code.indexOf('missing_kv') >= 0) msg = '中继 KV 没有绑定，先检查 Cloudflare 环境。';
      else if (code.indexOf('pack_too_large') >= 0) msg = '角色包太大，先把角色设定压短一点。';
      setStatus(msg);
    }).finally(function () {
      if (btn) {
        btn.disabled = false;
        btn.textContent = st.bound ? '重新绑定当前角色' : (st.code ? '重新生成绑定码' : '生成绑定码');
      }
    });
  }

  function refreshStatus(manual) {
    if (!st.token) {
      render();
      if (manual) setStatus('还没有绑定。先点「生成绑定码」，再去 QQ 私聊机器人。');
      return;
    }
    fetch('/api/qq/status?token=' + encodeURIComponent(st.token), {
      headers: { 'X-QQ-Token': st.token }
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || ('http_' + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    }).then(function (data) {
      st.bound = !!data.bound;
      st.charName = data.charName || st.charName;
      if (data.bound) {
        st.code = '';
        stopPoll();
      }
      saveState();
      render(data);
    }).catch(function (err) {
      if (err && err.status === 404) {
        st.token = '';
        st.bound = false;
        st.code = '';
        saveState();
        render();
        setStatus('绑定记录不存在了，请重新生成绑定码。');
        return;
      }
      if (manual) setStatus('状态检查失败，稍后再试。');
    });
  }

  function unbind() {
    if (!st.token) {
      setStatus('现在还没有绑定。');
      return;
    }
    setStatus('正在解绑…');
    fetch('/api/qq/unbind', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-QQ-Token': st.token },
      body: '{}'
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new Error(data.error || ('http_' + res.status));
        return data;
      });
    }).then(function () {
      st.bound = false;
      st.code = '';
      st.codeExpiresAt = 0;
      st.boundAt = null;
      saveState();
      stopPoll();
      render();
      setStatus('已解绑。想再接的时候，重新生成绑定码。');
    }).catch(function () {
      setStatus('解绑失败，稍后再试。');
    });
  }

  window.QQBridge = {
    startBind: startBind,
    refreshStatus: refreshStatus,
    unbind: unbind,
    refreshView: function () { render(); },
    _state: function () { return st; },
    _buildPack: function () { return activeChar() ? buildPack(activeChar()) : null; }
  };

  setTimeout(function () {
    render();
    if (st.token) refreshStatus(false);
  }, 900);
})();
