/* 上下文解剖：记录每轮请求读了什么、世界书注入了多少。
   默认关闭；开启后聊天页右下角出现小胶囊，点开看本轮构成。
   只存字数、条数和 token，不存聊天原文或世界书正文。 */
(function () {
  'use strict';

  var SETTINGS_KEY = 'momo_ctx_inspector_v1';
  var LAST_KEY = 'momo_ctx_last_v1';
  var CAPSULE_ID = 'ci-capsule';
  var MASK_ID = 'ci-mask';
  var state = { enabled: false };

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) { return fallback; }
  }

  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function ensureStyle() {
    if (document.getElementById('ci-style')) return;
    var style = document.createElement('style');
    style.id = 'ci-style';
    style.textContent = [
      '.ci-capsule{position:absolute;right:12px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:80;display:inline-flex;align-items:center;gap:6px;max-width:calc(100% - 24px);padding:6px 10px;border-radius:999px;border:1px solid rgba(167,139,250,.34);background:rgba(28,28,30,.76);color:#f5f5f7;font-size:11px;font-weight:700;line-height:1;letter-spacing:.1px;box-shadow:0 6px 20px rgba(0,0,0,.24);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);cursor:pointer;white-space:nowrap;}',
      '.ci-capsule:active{transform:scale(.97);}',
      '.ci-capsule .ci-dot{width:6px;height:6px;border-radius:50%;background:#a78bfa;box-shadow:0 0 8px rgba(167,139,250,.7);flex:0 0 auto;}',
      '.ci-capsule-text{overflow:hidden;text-overflow:ellipsis;}',
      'html[data-theme="light"] .ci-capsule{background:rgba(255,255,255,.86);color:#1c1c1e;border-color:rgba(126,87,194,.32);}',
      '.ci-mask{position:absolute;inset:0;z-index:2147483000;background:rgba(0,0,0,.46);display:flex;align-items:flex-end;justify-content:center;animation:ci-fade .18s ease-out;}',
      '@keyframes ci-fade{from{opacity:0}to{opacity:1}}',
      '.ci-sheet{width:100%;max-height:82%;overflow:auto;-webkit-overflow-scrolling:touch;background:#18181b;color:var(--color-text-primary,#f5f5f7);border-radius:22px 22px 0 0;padding:14px 16px calc(18px + env(safe-area-inset-bottom,0px));box-sizing:border-box;box-shadow:0 -12px 40px rgba(0,0,0,.34);animation:ci-up .22s cubic-bezier(.22,.9,.3,1);}',
      '@keyframes ci-up{from{transform:translateY(28px);opacity:.6}to{transform:translateY(0);opacity:1}}',
      'html[data-theme="light"] .ci-sheet{background:#f6f6f9;color:#1c1c1e;}',
      'html[data-theme="light"] .ci-close{background:#fff;}',
      '.ci-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px;}',
      '.ci-title{font-size:17px;font-weight:800;letter-spacing:.2px;}',
      '.ci-sub{font-size:11px;color:var(--color-text-secondary,#9a9aa2);margin-top:4px;}',
      '.ci-close{width:30px;height:30px;border-radius:50%;border:1px solid var(--color-border,rgba(255,255,255,.14));background:var(--bg-base,#111);color:var(--color-text-secondary,#aaa);font-size:18px;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto;}',
      '.ci-summary{display:flex;gap:14px;align-items:stretch;padding:14px;border:1px solid var(--color-border,rgba(255,255,255,.10));border-radius:16px;background:linear-gradient(135deg,rgba(167,139,250,.12),rgba(96,165,250,.06));}',
      '.ci-summary-main{min-width:110px;display:flex;flex-direction:column;justify-content:center;}',
      '.ci-summary-label{font-size:10px;color:var(--color-text-secondary,#9a9aa2);}',
      '.ci-summary-value{font-size:30px;font-weight:850;line-height:1.1;color:var(--color-text-primary,#fff);font-variant-numeric:tabular-nums;margin-top:4px;}',
      '.ci-summary-value span{font-size:10px;font-weight:600;color:var(--color-text-secondary,#9a9aa2);margin-left:4px;}',
      '.ci-summary-side{flex:1;display:grid;grid-template-columns:1fr;gap:6px;border-left:1px solid var(--color-border,rgba(255,255,255,.10));padding-left:14px;}',
      '.ci-summary-side>div{display:flex;justify-content:space-between;gap:8px;font-size:10.5px;line-height:1.2;}',
      '.ci-summary-side b{font-size:11.5px;font-weight:750;color:var(--color-text-primary,#fff);}',
      '.ci-summary-side span{color:var(--color-text-secondary,#9a9aa2);text-align:right;}',
      '.ci-tagline{font-size:9.5px;color:var(--color-text-secondary,#9a9aa2);margin:8px 2px 0;}',
      '.ci-section-title{font-size:11.5px;font-weight:800;color:var(--color-text-primary,#fff);margin:16px 2px 8px;}',
      '.ci-row{margin-bottom:10px;}',
      '.ci-row-head{display:flex;justify-content:space-between;gap:8px;font-size:10.5px;color:var(--color-text-secondary,#a9a9b0);margin-bottom:4px;}',
      '.ci-row-head span:first-child{color:var(--color-text-primary,#eee);font-weight:650;}',
      '.ci-bar{height:6px;border-radius:999px;background:rgba(148,163,184,.16);overflow:hidden;}',
      '.ci-bar i{display:block;height:100%;border-radius:999px;opacity:.9;}',
      '.ci-world-list{border:1px solid var(--color-border,rgba(255,255,255,.10));border-radius:14px;overflow:hidden;background:var(--bg-base,#111);}',
      '.ci-world-item{display:flex;justify-content:space-between;gap:10px;padding:9px 11px;border-bottom:1px solid var(--color-border,rgba(255,255,255,.07));font-size:10.5px;line-height:1.35;}',
      '.ci-world-item:last-child{border-bottom:0;}',
      '.ci-world-name{color:var(--color-text-primary,#eee);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.ci-world-chars{color:var(--color-text-secondary,#9a9aa2);flex:0 0 auto;}',
      '.ci-world-empty{font-size:10.5px;color:var(--color-text-secondary,#9a9aa2);padding:12px;border:1px dashed var(--color-border,rgba(255,255,255,.12));border-radius:12px;text-align:center;}',
      '.ci-note{font-size:9.5px;line-height:1.55;color:var(--color-text-secondary,#9a9aa2);margin:14px 2px 0;}',
      '.ci-foot{font-size:9.5px;line-height:1.5;color:var(--color-text-secondary,#8a8a92);margin-top:10px;padding-top:10px;border-top:1px solid var(--color-border,rgba(255,255,255,.08));}',
      '.ci-empty{padding:26px 8px;text-align:center;font-size:12px;line-height:1.7;color:var(--color-text-secondary,#9a9aa2);}',
      '.ctx-switch{width:44px;height:26px;border-radius:999px;border:1px solid var(--color-border,rgba(255,255,255,.14));background:rgba(120,120,128,.28);padding:2px;box-sizing:border-box;cursor:pointer;flex:0 0 auto;transition:background .18s;}',
      '.ctx-switch.on{background:#34c759;border-color:rgba(52,199,89,.65);}',
      '.ctx-switch .ctx-switch-knob{display:block;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 2px 5px rgba(0,0,0,.25);transition:transform .18s;}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function loadState() {
    var s = loadJSON(SETTINGS_KEY, {});
    state.enabled = !!s.enabled;
  }

  function saveState() {
    saveJSON(SETTINGS_KEY, { enabled: !!state.enabled });
  }

  function num(v) {
    v = Number(v);
    return isFinite(v) && v > 0 ? Math.round(v) : 0;
  }

  function clip(v, max) {
    var s = String(v == null ? '' : v);
    return s.length > max ? s.slice(0, max) + '…' : s;
  }

  function estimateTokens(chars) {
    chars = num(chars);
    return chars ? Math.round(chars / 1.5) : 0;
  }

  function fmt(n) {
    n = num(n);
    if (n >= 1000000) return (n / 1000000).toFixed(2) + 'M';
    if (n >= 10000) return (n / 10000).toFixed(2) + '万';
    return String(n);
  }

  function fmtChars(n) {
    n = num(n);
    if (n >= 10000) return (n / 10000).toFixed(2) + '万字';
    return n + ' 字';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function sanitize(meta) {
    meta = meta || {};
    var items = [];
    var rawItems = Array.isArray(meta.worldItems) ? meta.worldItems : [];
    for (var i = 0; i < rawItems.length && i < 30; i++) {
      var it = rawItems[i] || {};
      items.push({ t: clip(it.t, 90), c: num(it.c) });
    }
    return {
      ts: num(meta.ts) || Date.now(),
      model: clip(meta.model, 90),
      promptChars: num(meta.promptChars),
      systemChars: num(meta.systemChars),
      worldChars: num(meta.worldChars),
      worldEntries: num(meta.worldEntries),
      worldOver: !!meta.worldOver,
      worldItems: items,
      historyChars: num(meta.historyChars),
      currentChars: num(meta.currentChars),
      messageCount: num(meta.messageCount),
      outputChars: 0,
      pt: 0,
      ct: 0,
      tt: 0,
      exact: false
    };
  }

  function getLast() {
    return loadJSON(LAST_KEY, null);
  }

  function capture(meta) {
    if (!state.enabled) return;
    var rec = sanitize(meta);
    saveJSON(LAST_KEY, rec);
    renderCapsule();
    renderSettingsUI();
  }

  function setUsage(usage) {
    if (!state.enabled || !usage) return;
    var rec = getLast();
    if (!rec) return;
    var pt = num(usage.prompt_tokens || usage.input_tokens);
    var ct = num(usage.completion_tokens || usage.output_tokens);
    var tt = num(usage.total_tokens) || (pt + ct);
    if (!pt && !ct && !tt) return;
    rec.pt = pt;
    rec.ct = ct;
    rec.tt = tt;
    rec.exact = !!(pt || ct || tt);
    saveJSON(LAST_KEY, rec);
    renderCapsule();
    renderSettingsUI();
    var mask = document.getElementById(MASK_ID);
    if (mask) renderPanel(mask.querySelector('.ci-sheet'));
  }

  function setOutputChars(n) {
    if (!state.enabled) return;
    var rec = getLast();
    if (!rec) return;
    rec.outputChars = num(n);
    saveJSON(LAST_KEY, rec);
    renderSettingsUI();
  }

  function totalInputTokens(rec) {
    if (!rec) return 0;
    return rec.exact ? (rec.pt || 0) : estimateTokens(rec.promptChars);
  }

  function capsuleText(rec) {
    if (!rec) return '↑ -- · 书 --';
    var total = totalInputTokens(rec);
    var prefix = rec.exact ? '↑' : '↑≈';
    return prefix + fmt(total) + ' · 书' + fmt(estimateTokens(rec.worldChars));
  }

  function ensureCapsule() {
    var chat = document.getElementById('page-chat');
    if (!chat) return null;
    var el = document.getElementById(CAPSULE_ID);
    if (!el || el.parentNode !== chat) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      el = document.createElement('button');
      el.id = CAPSULE_ID;
      el.type = 'button';
      el.className = 'ci-capsule';
      el.addEventListener('click', function () { openPanel(); });
      chat.appendChild(el);
    }
    el.style.display = state.enabled ? '' : 'none';
    var rec = getLast();
    el.innerHTML = '<span class="ci-dot"></span><span class="ci-capsule-text">' + esc(capsuleText(rec)) + '</span>';
    return el;
  }

  function renderCapsule() {
    var el = ensureCapsule();
    if (!el) return;
    el.style.display = state.enabled ? '' : 'none';
  }

  function renderSettingsUI() {
    var sw = document.getElementById('ctx-inspector-switch');
    if (sw) {
      sw.classList.toggle('on', state.enabled);
      sw.setAttribute('aria-checked', state.enabled ? 'true' : 'false');
      var knob = sw.querySelector('.ctx-switch-knob');
      if (knob) knob.style.transform = state.enabled ? 'translateX(18px)' : 'translateX(0)';
    }
    var lastEl = document.getElementById('ctx-inspector-last');
    if (!lastEl) return;
    var rec = getLast();
    if (!state.enabled) {
      lastEl.innerHTML = '已关闭。打开后聊天页右下角出现小胶囊，点开看本轮读到的构成。只记字数、条数和 token，不保存聊天原文。';
      return;
    }
    if (!rec) {
      lastEl.innerHTML = '已开启。下一次角色回复后，这里会显示本轮输入构成和世界书注入量。';
      return;
    }
    var total = totalInputTokens(rec);
    var prefix = rec.exact ? '' : '≈';
    lastEl.innerHTML = '已开启 · 最近一轮输入 <b>' + prefix + fmt(total) + '</b> tokens · 世界书 <b>' +
      rec.worldEntries + '</b> 条 / ' + fmtChars(rec.worldChars) +
      '（≈' + fmt(estimateTokens(rec.worldChars)) + '）';
  }

  function row(label, chars, color, maxChars, actualTokens) {
    chars = num(chars);
    var pct = maxChars > 0 ? Math.max(1.5, Math.min(100, Math.round(chars / maxChars * 100))) : 0;
    var tok = actualTokens ? ('≈' + fmt(estimateTokens(chars))) : ('≈' + fmt(estimateTokens(chars)));
    return '<div class="ci-row">' +
      '<div class="ci-row-head"><span>' + esc(label) + '</span><span>' + fmtChars(chars) + ' · ' + tok + '</span></div>' +
      '<div class="ci-bar"><i style="width:' + pct + '%;background:' + color + ';"></i></div>' +
    '</div>';
  }

  function panelHtml(rec) {
    if (!rec) {
      return '<div class="ci-empty">还没有记录。先在聊天里让角色回一句话，再回来点胶囊。<br><br>如果刚打开开关，下一轮生成会开始记录。</div>';
    }
    var total = totalInputTokens(rec);
    var prefix = rec.exact ? '' : '≈';
    var systemOther = Math.max(0, rec.systemChars - rec.worldChars);
    var maxChars = Math.max(rec.worldChars, systemOther, rec.historyChars, rec.currentChars, 1);
    var worldItems = rec.worldItems || [];
    var itemsHtml = '';
    if (worldItems.length) {
      itemsHtml = '<div class="ci-world-list">' + worldItems.map(function (it) {
        return '<div class="ci-world-item"><span class="ci-world-name">' + esc(it.t) + '</span><span class="ci-world-chars">' + fmtChars(it.c) + '</span></div>';
      }).join('') + '</div>';
    } else {
      itemsHtml = '<div class="ci-world-empty">这轮没有触发世界书条目。</div>';
    }
    return '<div class="ci-summary">' +
      '<div class="ci-summary-main"><div class="ci-summary-label">本轮输入</div><div class="ci-summary-value">' + prefix + fmt(total) + '<span>tokens</span></div></div>' +
      '<div class="ci-summary-side"><div><b>' + fmtChars(rec.promptChars) + '</b><span>请求总字数</span></div><div><b>' + fmtChars(rec.currentChars) + '</b><span>你这轮的话</span></div><div><b>' + fmtChars(rec.historyChars) + '</b><span>聊天记录</span></div></div>' +
    '</div>' +
    '<div class="ci-tagline">' + (rec.exact ? '接口返回了精确 usage' : '接口没回传 usage，按中文约 1.5 字 / token 估算') + '</div>' +
    '<div class="ci-section-title">输入构成</div>' +
    row('世界书', rec.worldChars, '#a78bfa', maxChars) +
    row('角色 / 记忆 / 指令', systemOther, '#60a5fa', maxChars) +
    row('聊天记录', rec.historyChars, '#34d399', maxChars) +
    row('本轮消息', rec.currentChars, '#fbbf24', maxChars) +
    '<div class="ci-section-title">世界书注入 · ' + rec.worldEntries + ' 条 / ' + fmtChars(rec.worldChars) + (rec.worldOver ? ' · 已触顶' : '') + '</div>' +
    itemsHtml +
    '<div class="ci-note">字数来自本地实际拼接的请求，token 优先用接口返回值。世界书条目会按当前角色、开关和关键词触发，不是整本全塞。</div>' +
    '<div class="ci-foot">模型：' + esc(rec.model || '未知') + ' · 消息 ' + rec.messageCount + ' 条' +
      (rec.ct ? ' · 输出 ' + fmt(rec.ct) + ' tokens' : '') + '</div>';
  }

  function closePanel() {
    var mask = document.getElementById(MASK_ID);
    if (mask && mask.parentNode) mask.parentNode.removeChild(mask);
  }

  function renderPanel(sheet) {
    if (!sheet) return;
    var rec = getLast();
    sheet.innerHTML = '<div class="ci-head"><div><div class="ci-title">上下文解剖</div><div class="ci-sub">这一轮角色到底读了多少</div></div><button type="button" class="ci-close" aria-label="关闭">×</button></div>' + panelHtml(rec);
    var close = sheet.querySelector('.ci-close');
    if (close) close.addEventListener('click', closePanel);
  }

  function openPanel() {
    ensureStyle();
    var host = document.querySelector('.phone-screen') || document.body;
    closePanel();
    var mask = document.createElement('div');
    mask.id = MASK_ID;
    mask.className = 'ci-mask';
    var sheet = document.createElement('div');
    sheet.className = 'ci-sheet';
    mask.appendChild(sheet);
    host.appendChild(mask);
    renderPanel(sheet);
    mask.addEventListener('click', function (e) { if (e.target === mask) closePanel(); });
  }

  function toggle() {
    state.enabled = !state.enabled;
    saveState();
    renderCapsule();
    renderSettingsUI();
    try {
      const msg = state.enabled ? '上下文解剖已打开：聊天页右下角会显示本轮 token' : '上下文解剖已关闭';
      if (typeof window.showToast === 'function') window.showToast(msg);
      else if (typeof window.wxToast === 'function') window.wxToast(msg);
    } catch (e) {}
  }

  function boot() {
    ensureStyle();
    loadState();
    renderSettingsUI();
    ensureCapsule();
    var chat = document.getElementById('page-chat');
    if (chat && window.MutationObserver) {
      var obs = new MutationObserver(function () {
        if (chat.classList.contains('active')) renderCapsule();
      });
      obs.observe(chat, { attributes: true, attributeFilter: ['class'] });
    }
    setInterval(function () {
      ensureCapsule();
      if (state.enabled) renderCapsule();
    }, 1500);
  }

  window.MomoCtxInspector = {
    capture: capture,
    setUsage: setUsage,
    setOutputChars: setOutputChars,
    toggle: toggle,
    openPanel: openPanel,
    closePanel: closePanel,
    renderSettingsUI: renderSettingsUI,
    getLast: getLast,
    estimateTokens: estimateTokens,
    isEnabled: function () { return state.enabled; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
