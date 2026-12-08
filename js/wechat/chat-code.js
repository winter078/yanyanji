// =========================================================
// 聊天 / 管家里的代码块：识别 fenced code、着色、折叠、复制、放大
// 外观页「代码显示」：完整 / 摘要 / 收起 / 关闭
// CSS 只负责长相，代码块识别和高亮在这里做。
// =========================================================
(function () {
  'use strict';

  var KEY = 'momo_code_display_v1';
  var DEFAULT_MODE = 'summary';
  var VALID_MODES = { full: 1, summary: 1, collapsed: 1 };
  var cfg = null;
  var seq = 0;
  var store = Object.create(null);

  var LANG_ALIASES = {
    js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    py: 'python', python3: 'python',
    sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash',
    html: 'xml', htm: 'xml', xhtml: 'xml',
    md: 'markdown', mkd: 'markdown',
    yml: 'yaml',
    rs: 'rust', 'c++': 'cpp', cs: 'csharp', kt: 'kotlin'
  };

  var LANG_LABELS = {
    javascript: 'Javascript', typescript: 'TypeScript', python: 'Python',
    json: 'JSON', bash: 'Bash', xml: 'HTML', css: 'CSS', sql: 'SQL',
    markdown: 'Markdown', yaml: 'YAML', java: 'Java', go: 'Go', rust: 'Rust',
    cpp: 'C++', c: 'C', csharp: 'C#', kotlin: 'Kotlin', php: 'PHP',
    ruby: 'Ruby', swift: 'Swift', diff: 'Diff', plaintext: 'Text'
  };

  var SAMPLE = [
    'const loveCode = true;',
    '',
    'function applySkin(pack) {',
    '  // 调用皮肤包',
    '  const theme = buildTheme(pack);',
    '  applyTheme(theme);',
    '  saveSkin(pack.id, theme);',
    '  return true;',
    '}'
  ].join('\n');

  function readCfg() {
    if (cfg) return cfg;
    var parsed = null;
    try { parsed = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
    var enabled = parsed && typeof parsed.enabled === 'boolean' ? parsed.enabled : true;
    var mode = parsed && VALID_MODES[parsed.mode] ? parsed.mode : DEFAULT_MODE;
    cfg = { enabled: enabled, mode: mode };
    return cfg;
  }

  function writeCfg(next) {
    cfg = { enabled: !!next.enabled, mode: VALID_MODES[next.mode] ? next.mode : DEFAULT_MODE };
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {}
    applyMode();
  }

  function applyMode() {
    var c = readCfg();
    var mode = c.enabled ? c.mode : 'off';
    try { document.documentElement.setAttribute('data-code-mode', mode); } catch (e) {}
  }

  function enabled() { return !!readCfg().enabled; }
  function mode() { var c = readCfg(); return c.enabled ? c.mode : 'off'; }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function canonicalLang(lang) {
    var raw = String(lang || '').trim().toLowerCase();
    if (!raw) return 'plaintext';
    return LANG_ALIASES[raw] || raw;
  }

  function labelFor(lang, canonical) {
    if (LANG_LABELS[canonical]) return LANG_LABELS[canonical];
    if (String(lang || '').trim()) return String(lang).trim();
    return 'Code';
  }

  function highlightCode(code, canonical) {
    if (window.hljs && typeof window.hljs.highlight === 'function') {
      try {
        var has = typeof window.hljs.getLanguage === 'function' ? window.hljs.getLanguage(canonical) : true;
        if (has) {
          return window.hljs.highlight(code, { language: canonical, ignoreIllegals: true }).value;
        }
      } catch (e) {}
    }
    return escapeHtml(code);
  }

  function hasCode(text) {
    return /(^|\n)[ \t]{0,3}(`{3,}|~{3,})/.test(String(text == null ? '' : text));
  }

  // 逐行扫描，避免正则把没闭合的流式代码整段吞掉。
  function split(text) {
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    var out = [];
    var buf = [];

    function flush() {
      if (!buf.length) return;
      var value = buf.join('\n');
      if (value) out.push({ type: 'text', text: value });
      buf = [];
    }

    for (var i = 0; i < lines.length; i++) {
      var open = lines[i].match(/^[ \t]{0,3}(`{3,}|~{3,})[ \t]*([A-Za-z0-9_+#.\-]*)[ \t]*$/);
      if (!open) { buf.push(lines[i]); continue; }

      var fenceChar = open[1].charAt(0);
      var fenceLen = open[1].length;
      var closeAt = -1;
      for (var j = i + 1; j < lines.length; j++) {
        var close = lines[j].match(/^[ \t]{0,3}(`{3,}|~{3,})[ \t]*$/);
        if (close && close[1].charAt(0) === fenceChar && close[1].length >= fenceLen) {
          closeAt = j;
          break;
        }
      }
      // 没闭合就按普通文字处理，流式输出时不会把后半段聊天吞进代码卡。
      if (closeAt < 0) { buf.push(lines[i]); continue; }

      flush();
      var lang = (open[2] || '').trim();
      var code = lines.slice(i + 1, closeAt).join('\n');
      out.push({ type: 'code', lang: lang, code: code, raw: lines.slice(i, closeAt + 1).join('\n') });
      i = closeAt;
    }
    flush();
    return out;
  }

  function icon(name) {
    if (name === 'copy') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="12" rx="2"></rect><path d="M15 9V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"></path></svg>';
    }
    if (name === 'expand') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4H5a1 1 0 0 0-1 1v4"></path><path d="M15 4h4a1 1 0 0 1 1 1v4"></path><path d="M9 20H5a1 1 0 0 1-1-1v-4"></path><path d="M15 20h4a1 1 0 0 0 1-1v-4"></path><path d="M9 9l-3-3M15 9l3-3M9 15l-3 3M15 15l3 3"></path></svg>';
    }
    if (name === 'close') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
    }
    return '';
  }

  function buildCard(block, opts) {
    var code = String((block && block.code) || '');
    var lang = String((block && block.lang) || '');
    var canonical = canonicalLang(lang);
    var label = labelFor(lang, canonical);
    var html = highlightCode(code, canonical);
    var key = 'mc_' + (seq++);
    store[key] = { code: code, label: label, canonical: canonical, html: html };

    var card = document.createElement('div');
    card.className = 'msg-code-card';
    card.setAttribute('data-code-key', key);
    card.setAttribute('data-code-lang', canonical);
    if (opts && opts.preview) card.classList.add('is-preview');
    card.innerHTML =
      '<div class="msg-code-head" data-code-action="toggle" role="button" tabindex="0" aria-label="展开或收起代码">' +
        '<span class="msg-code-lang">' + escapeHtml(label) + '</span>' +
        '<span class="msg-code-state">查看</span>' +
        '<span class="msg-code-tools">' +
          '<button type="button" class="msg-code-tool" data-code-action="copy" aria-label="复制代码" title="复制代码">' + icon('copy') + '</button>' +
          '<button type="button" class="msg-code-tool" data-code-action="expand" aria-label="放大代码" title="放大查看">' + icon('expand') + '</button>' +
        '</span>' +
      '</div>' +
      '<div class="msg-code-body"><pre><code class="hljs">' + html + '</code></pre></div>' +
      '<div class="msg-code-more"><button type="button" data-code-action="more">展开全部</button></div>';
    return card;
  }

  function buildCardHtml(block, opts) {
    return buildCard(block, opts).outerHTML;
  }

  function measure(card) {
    if (!card || !card.classList || !card.classList.contains('msg-code-card')) return;
    if (mode() !== 'summary' || card.classList.contains('is-expanded')) {
      card.classList.remove('is-truncated');
      return;
    }
    var body = card.querySelector('.msg-code-body');
    if (!body) return;
    var over = body.scrollHeight - body.clientHeight > 2;
    card.classList.toggle('is-truncated', over);
  }

  function measureAll() {
    var cards = document.querySelectorAll('.msg-code-card');
    for (var i = 0; i < cards.length; i++) measure(cards[i]);
  }

  function scheduleMeasure() {
    if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(measureAll);
    else setTimeout(measureAll, 30);
  }

  function toast(text) {
    if (typeof window.wxToast === 'function') { try { window.wxToast(text); return; } catch (e) {} }
    if (typeof window.showToast === 'function') { try { window.showToast(text); return; } catch (e) {} }
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) toast('已复制');
      return ok;
    } catch (e) {
      return false;
    }
  }

  function copyText(text, btn) {
    var done = function (ok) {
      if (!ok) { toast('复制失败'); return; }
      if (btn) {
        btn.classList.add('is-copied');
        setTimeout(function () { btn.classList.remove('is-copied'); }, 1200);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }).catch(function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  }

  function cardOf(el) {
    while (el && el !== document.body) {
      if (el.classList && el.classList.contains('msg-code-card')) return el;
      el = el.parentNode;
    }
    return null;
  }

  function setState(card) {
    var state = card.querySelector('.msg-code-state');
    if (!state) return;
    state.textContent = card.classList.contains('is-expanded') ? '收起' : '查看';
  }

  function toggleCard(card) {
    card.classList.toggle('is-expanded');
    setState(card);
    measure(card);
    if (card.classList.contains('is-expanded')) card.classList.remove('is-truncated');
    scheduleMeasure();
  }

  function viewer() {
    var el = document.getElementById('mom-code-viewer');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'mom-code-viewer';
    el.className = 'code-viewer-mask';
    el.innerHTML =
      '<div class="code-viewer-card" role="dialog" aria-modal="true" aria-label="代码查看">' +
        '<div class="code-viewer-head">' +
          '<span class="code-viewer-lang">Code</span>' +
          '<span class="code-viewer-tools">' +
            '<button type="button" class="msg-code-tool" data-code-action="viewer-copy" aria-label="复制代码">' + icon('copy') + '</button>' +
            '<button type="button" class="msg-code-tool" data-code-action="viewer-close" aria-label="关闭代码查看">' + icon('close') + '</button>' +
          '</span>' +
        '</div>' +
        '<div class="code-viewer-body"><pre><code class="hljs"></code></pre></div>' +
      '</div>';
    document.body.appendChild(el);
    return el;
  }

  function openViewer(card) {
    var key = card.getAttribute('data-code-key');
    var rec = store[key];
    if (!rec) return;
    var el = viewer();
    el.setAttribute('data-code-key', key);
    var langEl = el.querySelector('.code-viewer-lang');
    var codeEl = el.querySelector('.code-viewer-body code');
    if (langEl) langEl.textContent = rec.label;
    if (codeEl) codeEl.innerHTML = rec.html;
    el.classList.add('open');
    try { el.scrollTop = 0; } catch (e) {}
  }

  function closeViewer() {
    var el = document.getElementById('mom-code-viewer');
    if (el) el.classList.remove('open');
  }

  function viewerCopy() {
    var el = document.getElementById('mom-code-viewer');
    if (!el) return;
    var rec = store[el.getAttribute('data-code-key')];
    if (rec) copyText(rec.code, el.querySelector('[data-code-action="viewer-copy"]'));
  }

  function onCodeClick(e) {
    var actionEl = e.target && e.target.closest ? e.target.closest('[data-code-action]') : null;
    if (!actionEl) return;
    var action = actionEl.getAttribute('data-code-action');
    if (action === 'viewer-copy') { e.preventDefault(); viewerCopy(); return; }
    if (action === 'viewer-close') { e.preventDefault(); closeViewer(); return; }
    var card = cardOf(actionEl);
    if (!card) return;
    var key = card.getAttribute('data-code-key');
    var rec = store[key];
    if (action === 'copy') {
      e.preventDefault();
      e.stopPropagation();
      if (rec) copyText(rec.code, actionEl);
      return;
    }
    if (action === 'expand') {
      e.preventDefault();
      e.stopPropagation();
      openViewer(card);
      return;
    }
    if (action === 'more' || action === 'toggle') {
      e.preventDefault();
      e.stopPropagation();
      toggleCard(card);
    }
  }

  function syncUI() {
    var c = readCfg();
    var sw = document.getElementById('code-display-enabled');
    if (sw) {
      sw.classList.toggle('active', !!c.enabled);
      sw.setAttribute('aria-checked', c.enabled ? 'true' : 'false');
    }
    var box = document.getElementById('code-display-modes');
    if (box) {
      box.classList.toggle('is-disabled', !c.enabled);
      var btns = box.querySelectorAll('[data-code-mode]');
      for (var i = 0; i < btns.length; i++) {
        var on = btns[i].getAttribute('data-code-mode') === c.mode;
        btns[i].classList.toggle('active', on);
        btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    renderPreview();
  }

  function renderPreview() {
    var host = document.getElementById('code-display-preview');
    if (!host) return;
    host.innerHTML = '';
    var c = readCfg();
    var line = document.createElement('div');
    line.className = 'code-preview-line';
    line.textContent = '我看看怎么回事。';
    host.appendChild(line);
    if (c.enabled) {
      host.appendChild(buildCard({ type: 'code', lang: 'javascript', code: SAMPLE }, { preview: true }));
    } else {
      var raw = document.createElement('div');
      raw.className = 'code-preview-raw';
      raw.textContent = '```javascript\n' + SAMPLE + '\n```';
      host.appendChild(raw);
    }
    scheduleMeasure();
  }

  function refreshRendered() {
    try {
      if (typeof window.loadChatHistory === 'function') window.loadChatHistory();
    } catch (e) {}
    try {
      if (window.Butler && typeof window.Butler.render === 'function') window.Butler.render();
    } catch (e) {}
    scheduleMeasure();
  }

  function setEnabled(value) {
    var c = readCfg();
    var next = !!value;
    if (c.enabled === next) { syncUI(); return; }
    writeCfg({ enabled: next, mode: c.mode });
    syncUI();
    refreshRendered();
  }

  function toggleEnabled() {
    setEnabled(!readCfg().enabled);
  }

  function resetExpandedCards() {
    var cards = document.querySelectorAll('.msg-code-card');
    for (var i = 0; i < cards.length; i++) {
      cards[i].classList.remove('is-expanded');
      cards[i].classList.remove('is-truncated');
      setState(cards[i]);
    }
  }

  function setMode(value) {
    if (!VALID_MODES[value]) return;
    var c = readCfg();
    writeCfg({ enabled: c.enabled, mode: value });
    resetExpandedCards();
    syncUI();
    scheduleMeasure();
  }

  function mountViewerEvents() {
    document.addEventListener('click', onCodeClick, false);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeViewer();
    }, false);
  }

  function observeCards() {
    if (!window.MutationObserver || !document.body) return;
    var pending = false;
    var obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      scheduleMeasure();
      setTimeout(function () { pending = false; }, 30);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  function boot() {
    applyMode();
    syncUI();
    mountViewerEvents();
    observeCards();
    setTimeout(syncUI, 240);
  }

  window.CodeView = {
    enabled: enabled,
    mode: mode,
    split: split,
    hasCode: hasCode,
    buildCard: buildCard,
    buildCardHtml: buildCardHtml,
    measure: measure,
    measureAll: measureAll,
    setEnabled: setEnabled,
    setMode: setMode,
    toggleEnabled: toggleEnabled,
    syncUI: syncUI,
    refresh: refreshRendered,
    openViewer: function (key) {
      var card = document.querySelector('.msg-code-card[data-code-key="' + String(key).replace(/"/g, '\\"') + '"]');
      if (card) openViewer(card);
    },
    closeViewer: closeViewer
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
