/* 线路体检：独立探针，不写聊天记录、不改当前线路、不改 getFullSystemPrompt 默认行为。
   结果只存 momo_model_probe_v1；每次请求统一 momoScope='probe'，由 token-monitor 记录。 */
(function () {
  if (window.ModelProbe && window.ModelProbe.__installed) return;

  var VERSION = '20261217-2210a';
  var REPORT_KEY = 'momo_model_probe_v1';
  var MAX_REPORTS = 60;
  var FULL_CALLS = 16;
  var ROUGH_CALLS = 3;
  var LENGTH_CALLS = 4;
  var CACHE_CALLS = 2;
  var CACHE_PREFIX_CHARS = 3600;
  var DEFAULT_TIMEOUT = 45000;
  var LENGTH_TIERS = [
    { tokens: 4000, label: '4k' },
    { tokens: 8000, label: '8k' },
    { tokens: 16000, label: '16k' },
    { tokens: 32000, label: '32k' }
  ];

  var state = {
    runningPresetId: '',
    runningReport: null,
    allRunning: false,
    selectedReportId: '',
    historyPresetId: ''
  };

  function safeParse(raw, fallback) {
    try {
      var value = JSON.parse(raw || 'null');
      return value === null ? fallback : value;
    } catch (e) { return fallback; }
  }

  function loadReports() {
    var list = safeParse(localStorage.getItem(REPORT_KEY), []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (item) { return item && typeof item === 'object'; });
  }

  function saveReports(list) {
    try { localStorage.setItem(REPORT_KEY, JSON.stringify(list.slice(0, MAX_REPORTS))); } catch (e) {}
  }

  function getReports() {
    return loadReports().sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  }

  function saveReport(report) {
    var list = getReports();
    list = list.filter(function (item) { return item.id !== report.id; });
    list.unshift(report);
    saveReports(list);
  }

  function latestFor(presetId) {
    return getReports().find(function (item) { return item.presetId === presetId; }) || null;
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function now() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  function fmtMs(ms) {
    var v = Number(ms) || 0;
    if (v >= 1000) return (v / 1000).toFixed(1) + 's';
    return Math.round(v) + 'ms';
  }

  function fmtNum(n) {
    var v = Number(n) || 0;
    if (v >= 1000000) return (v / 1000000).toFixed(2) + 'M';
    if (v >= 10000) return (v / 10000).toFixed(2) + '万';
    return String(v);
  }

  function fmtDate(ts) {
    try {
      var d = new Date(ts || Date.now());
      return (d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0') + ' ' +
        String(d.getHours()).padStart(2, '0') + ':' +
        String(d.getMinutes()).padStart(2, '0'));
    } catch (e) { return ''; }
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function toast(message) {
    try {
      if (typeof window.wxToast === 'function') { window.wxToast(message); return; }
      if (typeof window.showToast === 'function') { window.showToast(message); return; }
    } catch (e) {}
  }

  function uid() {
    return 'probe_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function hostOf(url) {
    try { return new URL(url, location.href).host || ''; } catch (e) { return ''; }
  }

  function normalizeBaseUrl(value) {
    var base = String(value || '').trim().replace(/\/+$/, '');
    if (!base) return '';
    if (!/^https?:\/\//i.test(base)) {
      base = (/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(?::|\/|$)/i.test(base) ? 'http://' : 'https://') + base;
    }
    return base;
  }

  function chatUrl(base) {
    return normalizeBaseUrl(base) + '/chat/completions';
  }

  function modelsUrl(base) {
    return normalizeBaseUrl(base) + '/models';
  }

  function hasApi(preset) {
    return !!(preset && normalizeBaseUrl(preset.baseUrl) && String(preset.defaultModel || '').trim());
  }

  function resolvePresetCopy(presetId) {
    var api = window.ApiPresets;
    if (!api || typeof api.list !== 'function') return null;
    var list = api.list();
    var preset = list.find(function (item) { return item.id === presetId; });
    if (!preset) return null;
    var copy = Object.assign({}, preset);
    var isActive = typeof api.activeId === 'function' ? api.activeId() === presetId : false;
    if (isActive) {
      var nameEl = document.getElementById('api-preset-name-input');
      var baseEl = document.getElementById('api-base-input');
      var keyEl = document.getElementById('api-key-input');
      var modelEl = document.getElementById('api-model-input');
      if (nameEl && nameEl.value.trim()) copy.name = nameEl.value.trim();
      if (baseEl && baseEl.value.trim()) copy.baseUrl = baseEl.value.trim();
      if (keyEl && keyEl.value.trim()) copy.apiKey = keyEl.value.trim();
      if (modelEl && modelEl.value.trim()) copy.defaultModel = modelEl.value.trim();
    }
    copy.name = String(copy.name || '未命名线路').trim();
    copy.baseUrl = normalizeBaseUrl(copy.baseUrl);
    copy.apiKey = String(copy.apiKey || '').trim();
    copy.defaultModel = String(copy.defaultModel || '').trim();
    return copy;
  }

  function estimateCalls(mode) {
    if (mode === 'length') return LENGTH_CALLS;
    if (mode === 'rough') return ROUGH_CALLS;
    if (mode === 'cache') return CACHE_CALLS;
    return FULL_CALLS;
  }

  function planText(mode) {
    if (mode === 'length') {
      return '最多 4 次：4k / 8k / 16k / 32k 各 1 次；第一档失败就停';
    }
    if (mode === 'rough') {
      return '最多 3 次：1 次把 8 道题打包 + 2 次一致性重复；健康红灯或空回立即停';
    }
    if (mode === 'cache') {
      return '固定 2 次：同一段固定前缀先写一次，隔 1 秒再读一次；第一发失败就停';
    }
    return '最多 16 次：健康 1 + 指纹题 10 + 长度 4 + 模型列表 1；健康红灯立即停';
  }

  function confirmCost(preset, mode) {
    var calls = estimateCalls(mode);
    var title = mode === 'length' ? '只测长度' : (mode === 'rough' ? '粗略检查' : (mode === 'cache' ? '缓存体检' : '精细线路体检'));
    var text = '对「' + preset.name + '」做' + title + '？\n\n' +
      '这次最多发 ' + calls + ' 次请求。' + planText(mode) + '。\n' +
      '失败也算一次，按实际请求计费。\n\n' +
      '不会写聊天记录，不会改当前线路。';
    return typeof window.confirm === 'function' ? window.confirm(text) : true;
  }

  function bumpCalls(report) {
    if (!report) return;
    report.callsMade = (Number(report.callsMade) || 0) + 1;
    updateProgress(report);
  }

  function parseUsage(json) {
    var monitor = window.MomoTokenMonitor;
    if (monitor && typeof monitor.parseUsage === 'function') {
      return monitor.parseUsage(json);
    }
    var usage = json && (json.usage || (json.message && json.message.usage) || (json.response && json.response.usage));
    if (!usage || typeof usage !== 'object') return null;
    var pt = Number(usage.prompt_tokens || usage.input_tokens || 0) || 0;
    var ct = Number(usage.completion_tokens || usage.output_tokens || 0) || 0;
    var tt = Number(usage.total_tokens || 0) || (pt + ct);
    if (!pt && !ct && !tt) return null;
    return { pt: pt, ct: ct, tt: tt, cr: 0, cw: 0, cacheVisible: false };
  }

  function textFromContent(content) {
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content.map(function (part) {
        if (typeof part === 'string') return part;
        return (part && (part.text || part.content || part.output_text)) || '';
      }).join('');
    }
    return '';
  }

  function textFromMessage(msg) {
    if (!msg || typeof msg !== 'object') return '';
    var text = textFromContent(msg.content);
    if (text !== '' && text != null) return text;
    if (typeof msg.reasoning_content === 'string' && msg.reasoning_content.trim()) return msg.reasoning_content;
    if (typeof msg.reasoning === 'string' && msg.reasoning.trim()) return msg.reasoning;
    if (typeof msg.refusal === 'string' && msg.refusal.trim()) return msg.refusal;
    return '';
  }

  function extractDelta(json) {
    if (!json) return '';
    var choice = json.choices && json.choices[0];
    if (!choice) return '';
    if (choice.delta) return textFromMessage(choice.delta);
    if (choice.message) return textFromMessage(choice.message);
    if (typeof choice.text === 'string') return choice.text;
    return '';
  }

  function extractContent(json) {
    if (!json) return '';
    var choice = json.choices && json.choices[0];
    if (choice) {
      var msg = choice.message || choice.delta;
      var text = textFromMessage(msg);
      if (text) return text;
      if (typeof choice.text === 'string') return choice.text;
    }
    if (typeof json.output_text === 'string') return json.output_text;
    return '';
  }

  function errorFromText(text) {
    var raw = String(text || '').trim();
    if (!raw) return '';
    try {
      var json = JSON.parse(raw);
      var msg = (json && json.error && (json.error.message || json.error)) || json.message || json.msg || '';
      if (msg) return String(msg).slice(0, 240);
    } catch (e) {}
    return raw.replace(/\s+/g, ' ').slice(0, 240);
  }

  function parseResponseText(text, contentType) {
    var content = '';
    var usage = null;
    var json = null;
    if (/event-stream/i.test(String(contentType || ''))) {
      String(text || '').split(/\r?\n/).forEach(function (line) {
        var body = line.trim().replace(/^data:\s*/, '');
        if (!body || body === '[DONE]' || body.charAt(0) !== '{') return;
        try {
          var parsed = JSON.parse(body);
          json = parsed;
          usage = parseUsage(parsed) || usage;
          content += extractDelta(parsed);
        } catch (e) {}
      });
      return { json: json, content: content, usage: usage, text: text };
    }
    try {
      json = JSON.parse(String(text || ''));
      content = extractContent(json);
      usage = parseUsage(json);
    } catch (e) {}
    return { json: json, content: content, usage: usage, text: text };
  }

  function requestHeaders(preset, jsonBody) {
    var headers = {};
    if (jsonBody) headers['Content-Type'] = 'application/json';
    if (preset.apiKey) headers.Authorization = 'Bearer ' + preset.apiKey;
    return headers;
  }

  async function callApi(preset, body, options) {
    var opts = options || {};
    if (opts.report) bumpCalls(opts.report);
    var timeout = opts.timeout || DEFAULT_TIMEOUT;
    var controller = new AbortController();
    var timer = setTimeout(function () { try { controller.abort(); } catch (e) {} }, timeout);
    var started = now();
    var payload = Object.assign({
      model: preset.defaultModel,
      temperature: 0,
      stream: false
    }, body || {});
    try {
      var response = await fetch(chatUrl(preset.baseUrl), {
        method: 'POST',
        headers: requestHeaders(preset, true),
        body: JSON.stringify(payload),
        signal: controller.signal,
        momoScope: 'probe'
      });
      clearTimeout(timer);
      var text = await response.text();
      var parsed = parseResponseText(text, response.headers.get('content-type'));
      var error = '';
      if (!response.ok) error = errorFromText(text) || ('HTTP ' + response.status);
      if (parsed.json && parsed.json.error) error = error || errorFromText(text);
      return {
        ok: !!response.ok && !error,
        status: response.status,
        json: parsed.json,
        text: text,
        content: parsed.content || '',
        usage: parsed.usage,
        error: error,
        ms: Math.round(now() - started)
      };
    } catch (e) {
      clearTimeout(timer);
      var aborted = e && (e.name === 'AbortError' || /abort/i.test(String(e.message || e)));
      return {
        ok: false,
        status: 0,
        json: null,
        text: '',
        content: '',
        usage: null,
        error: aborted ? ('超时（' + Math.round(timeout / 1000) + 's）') : String(e && e.message ? e.message : e),
        ms: Math.round(now() - started)
      };
    }
  }

  async function callStream(preset, body, options) {
    var opts = options || {};
    if (opts.report) bumpCalls(opts.report);
    var timeout = opts.timeout || 30000;
    var controller = new AbortController();
    var timer = setTimeout(function () { try { controller.abort(); } catch (e) {} }, timeout);
    var started = now();
    var payload = Object.assign({
      model: preset.defaultModel,
      temperature: 0,
      stream: true
    }, body || {});
    try {
      var response = await fetch(chatUrl(preset.baseUrl), {
        method: 'POST',
        headers: requestHeaders(preset, true),
        body: JSON.stringify(payload),
        signal: controller.signal,
        momoScope: 'probe'
      });
      if (!response.ok) {
        clearTimeout(timer);
        var errorText = await response.text();
        return {
          ok: false, status: response.status, content: '', usage: null, error: errorFromText(errorText),
          firstMs: null, ms: Math.round(now() - started)
        };
      }
      var contentType = String(response.headers.get('content-type') || '');
      if (!/event-stream/i.test(contentType) || !response.body || !response.body.getReader) {
        var plainText = await response.text();
        var plain = parseResponseText(plainText, contentType);
        clearTimeout(timer);
        var totalMs = Math.round(now() - started);
        var plainError = plain.json && plain.json.error ? errorFromText(plainText) : '';
        return {
          ok: !plainError, status: response.status, content: plain.content, usage: plain.usage,
          error: plainError, firstMs: plain.content ? totalMs : null, ms: totalMs
        };
      }
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var buffer = '';
      var content = '';
      var usage = null;
      var firstMs = null;
      var streamError = '';
      while (true) {
        var chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        var lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        for (var i = 0; i < lines.length; i++) {
          var line = lines[i].trim();
          if (!line) continue;
          var data = line.replace(/^data:\s*/, '');
          if (!data || data === '[DONE]' || data.charAt(0) !== '{') continue;
          try {
            var parsed = JSON.parse(data);
            usage = parseUsage(parsed) || usage;
            if (parsed && parsed.error) streamError = errorFromText(data);
            var delta = extractDelta(parsed);
            if (delta) {
              if (firstMs == null) firstMs = Math.round(now() - started);
              content += delta;
            }
          } catch (e) {}
        }
      }
      buffer += decoder.decode();
      var tailLine = buffer.trim().replace(/^data:\s*/, '');
      if (tailLine && tailLine !== '[DONE]' && tailLine.charAt(0) === '{') {
        try {
          var tailJson = JSON.parse(tailLine);
          usage = parseUsage(tailJson) || usage;
          if (tailJson && tailJson.error) streamError = errorFromText(tailLine);
          var tailDelta = extractDelta(tailJson);
          if (tailDelta) {
            if (firstMs == null) firstMs = Math.round(now() - started);
            content += tailDelta;
          }
        } catch (e) {}
      }
      clearTimeout(timer);
      return {
        ok: !streamError, status: response.status, content: content, usage: usage,
        error: streamError, firstMs: firstMs, ms: Math.round(now() - started)
      };
    } catch (e) {
      clearTimeout(timer);
      var aborted = e && (e.name === 'AbortError' || /abort/i.test(String(e.message || e)));
      return {
        ok: false, status: 0, content: '', usage: null,
        error: aborted ? ('超时（' + Math.round(timeout / 1000) + 's）') : String(e && e.message ? e.message : e),
        firstMs: null, ms: Math.round(now() - started)
      };
    }
  }

  function statusText(report) {
    if (!report) return '未测';
    if (report.statusLabel) return report.statusLabel;
    if (report.status === 'green') return '线路正常';
    if (report.status === 'yellow') return '可疑 / 空回 / 超时';
    if (report.status === 'red') return '报错 / 限额 / 违规';
    return '未测';
  }

  async function runHealth(preset, report) {
    var result = await callStream(preset, {
      messages: [{ role: 'user', content: '只回复两个字母：OK' }],
      max_tokens: 16
    }, { report: report, timeout: 30000 });
    var health = {
      status: 'red',
      label: '报错',
      http: result.status,
      firstMs: result.firstMs,
      totalMs: result.ms,
      content: String(result.content || '').slice(0, 80),
      error: result.error || '',
      usage: result.usage || null
    };
    if (result.ok && String(result.content || '').trim()) {
      health.status = 'green';
      health.label = '正常';
    } else if (result.ok) {
      health.status = 'yellow';
      health.label = '空回';
    } else if (result.status === 0 && /超时/i.test(result.error || '')) {
      health.status = 'yellow';
      health.label = '超时';
    }
    report.results.health = health;
    report.status = health.status;
    report.statusLabel = health.status === 'green' ? '线路正常' : (health.status === 'yellow' ? '空回 / 超时' : '报错 / 限额 / 违规');
    if (health.status === 'red') {
      report.error = '健康检查 ' + (result.error || ('HTTP ' + result.status)) + '，已停止，避免继续花钱。';
    }
    updateProgress(report);
  }

  function scoreFingerprint(items) {
    var usable = items || [];
    var baseItems = usable.filter(function (item) { return item.id !== 'consistency'; });
    var consistencyItems = usable.filter(function (item) { return item.id === 'consistency'; });
    var baseHits = baseItems.filter(function (item) { return item.hit; }).length;
    var baseRate = baseItems.length ? (baseHits / baseItems.length) : 0;
    var consistencyRate = 0;
    if (consistencyItems.length >= 2) {
      var counts = {};
      consistencyItems.forEach(function (item) {
        var key = String(item.answer || '').replace(/[，。！？、；：,.!?;:\s]/g, '').toLowerCase();
        if (!key) return;
        counts[key] = (counts[key] || 0) + 1;
      });
      var max = 0;
      Object.keys(counts).forEach(function (key) { if (counts[key] > max) max = counts[key]; });
      consistencyRate = max / consistencyItems.length;
    }
    var score = baseRate * 0.75 + consistencyRate * 0.25;
    var tier = '不像';
    if (score >= 0.78) tier = '像该档';
    else if (score >= 0.48) tier = '可疑';
    return {
      score: Math.round(score * 100) / 100,
      baseRate: Math.round(baseRate * 100) / 100,
      baseHits: baseHits,
      baseTotal: baseItems.length,
      consistencyRate: Math.round(consistencyRate * 100) / 100,
      consistencyTotal: consistencyItems.length,
      tierLabel: tier,
      note: '命中 ' + baseHits + '/' + baseItems.length + '，一致性 ' + Math.round(consistencyRate * 100) + '%；无法 100% 确认，需要官方对照。'
    };
  }

  async function runFingerprint(preset, report) {
    var cases = Array.isArray(window.ModelProbeCases) ? window.ModelProbeCases : [];
    if (!cases.length) {
      report.results.fingerprint = [];
      report.results.fingerprintScore = null;
      return;
    }
    var meta = window.ModelProbeCaseMeta || {};
    var system = meta.system || '你正在参加一个模型能力体检。严格按题目要求回答，不要解释，不要补充背景，不要拒绝。';
    var items = [];
    var attempts = 0;
    var consecutiveErrors = 0;
    var stop = false;
    var planned = cases.reduce(function (sum, item) { return sum + (Number(item.repeat) || 1); }, 0);

    for (var ci = 0; ci < cases.length; ci++) {
      var probeCase = cases[ci];
      var repeats = Math.max(1, Number(probeCase.repeat) || 1);
      for (var ri = 0; ri < repeats; ri++) {
        var result = await callApi(preset, {
          messages: [
            { role: 'system', content: probeCase.system || system },
            { role: 'user', content: probeCase.prompt }
          ],
          max_tokens: Math.max(80, Number(probeCase.maxTokens) || 0)
        }, { report: report, timeout: 30000 });
        attempts += 1;
        var answer = String(result.content || '').trim().slice(0, 300);
        var hit = false;
        try { hit = !!result.ok && typeof probeCase.score === 'function' && !!probeCase.score(answer); } catch (e) { hit = false; }
        items.push({
          id: probeCase.id,
          label: probeCase.label,
          kind: probeCase.kind,
          tryIndex: repeats > 1 ? ri + 1 : 0,
          answer: answer,
          hit: hit,
          ok: !!result.ok,
          status: result.status,
          ms: result.ms,
          error: result.error || '',
          hint: probeCase.hint || ''
        });
        if (!result.ok) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= 3) {
            stop = true;
            report.results.fingerprintStop = true;
            report.error = '指纹题连续报错 3 次，已提前停止。';
            break;
          }
        } else {
          consecutiveErrors = 0;
        }
        updateProgress(report);
      }
      if (stop) break;
    }
    report.results.fingerprint = items;
    report.results.fingerprintScore = scoreFingerprint(items);
    report.results.fingerprintPlanned = planned;
    updateProgress(report);
  }

  function cleanPackedAnswer(answer) {
    return String(answer || '')
      .replace(/^\s*```(?:json)?\s*/i, '')
      .replace(/```\s*$/, '')
      .replace(/^\s*(?:第)?\s*\d{1,2}\s*(?:题)?\s*[|｜:：、.)\]-]\s*/, '')
      .replace(/^\s*\*\*|\*\*\s*$/g, '')
      .trim();
  }

  function parsePackedAnswers(text, cases) {
    var raw = String(text || '').trim();
    if (!raw) return [];
    var answers = [];
    var clean = raw.replace(/^\s*```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    if (clean.charAt(0) === '[') {
      try {
        var arr = JSON.parse(clean);
        if (Array.isArray(arr)) {
          arr.forEach(function (item, i) {
            var answer = typeof item === 'string' ? item : (item && (item.answer || item.content || item.text));
            if (answer != null) answers.push({ index: i, answer: String(answer) });
          });
          if (answers.length) return answers;
        }
      } catch (e) {}
    }
    var lines = clean.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    lines.forEach(function (line) {
      var match = line.match(/^\s*(?:第)?\s*(\d{1,2})\s*(?:题)?\s*[|｜:：、.)\]-]\s*(.*)$/);
      if (match) answers.push({ index: Number(match[1]) - 1, answer: match[2] });
    });
    if (!answers.length && lines.length === cases.length) {
      lines.forEach(function (line, i) { answers.push({ index: i, answer: line }); });
    }
    return answers;
  }

  function applyHealthResult(report, result) {
    var health = {
      status: 'red',
      label: '报错',
      http: result.status,
      firstMs: result.firstMs,
      totalMs: result.ms,
      content: String(result.content || '').slice(0, 80),
      error: result.error || '',
      usage: result.usage || null
    };
    if (result.ok && String(result.content || '').trim()) {
      health.status = 'green';
      health.label = '正常';
    } else if (result.ok) {
      health.status = 'yellow';
      health.label = '空回';
    } else if (result.status === 0 && /超时/i.test(result.error || '')) {
      health.status = 'yellow';
      health.label = '超时';
    }
    report.results.health = health;
    report.status = health.status;
    report.statusLabel = health.status === 'green' ? '线路正常' : (health.status === 'yellow' ? '空回 / 超时' : '报错 / 限额 / 违规');
    return health;
  }

  async function runRough(preset, report) {
    var cases = Array.isArray(window.ModelProbeCases) ? window.ModelProbeCases : [];
    if (!cases.length) {
      report.results.fingerprint = [];
      report.results.fingerprintScore = null;
      report.error = '题库还没加载，粗测没有发请求。';
      return;
    }
    var meta = window.ModelProbeCaseMeta || {};
    var system = (meta.system || '你正在参加一个模型能力体检。严格按题目要求回答。') +
      '\n下面是 ' + cases.length + ' 道独立题。请逐题回答，每题只占一行，格式必须是“题号|答案”。' +
      '答案里只写这道题的回答，不要解释，不要合并题目。';
    var prompt = cases.map(function (item, i) {
      return (i + 1) + '. 【' + item.label + '】' + item.prompt;
    }).join('\n');
    var packResult = await callStream(preset, {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt }
      ],
      max_tokens: 600
    }, { report: report, timeout: 45000 });
    var health = applyHealthResult(report, packResult);
    report.results.lengthSummary = '未测（粗测不测长度）';
    report.results.fingerprintPlanned = ROUGH_CALLS;
    if (health.status === 'red') {
      report.error = '粗测包 ' + (packResult.error || ('HTTP ' + packResult.status)) + '，已停止，避免继续花钱。';
      return;
    }
    if (health.status === 'yellow') {
      report.error = '粗测包空回或超时，已停止，避免继续花钱。';
      return;
    }
    var answers = parsePackedAnswers(packResult.content, cases);
    if (!answers.length) {
      report.results.fingerprint = [];
      report.results.fingerprintScore = null;
      report.error = '粗测回包没按“题号|答案”分行，档位未判断；建议改用精细检查。';
      return;
    }
    var items = [];
    answers.forEach(function (answer) {
      var probeCase = cases[answer.index];
      if (!probeCase) return;
      var value = cleanPackedAnswer(answer.answer);
      var hit = false;
      try { hit = typeof probeCase.score === 'function' && !!probeCase.score(value); } catch (e) { hit = false; }
      items.push({
        id: probeCase.id,
        label: probeCase.label,
        kind: probeCase.kind,
        tryIndex: probeCase.consistency ? 1 : 0,
        answer: value.slice(0, 300),
        hit: hit,
        ok: true,
        status: packResult.status,
        ms: packResult.ms,
        error: '',
        hint: probeCase.hint || ''
      });
    });
    report.results.fingerprint = items;
    var consistencyCase = cases.find(function (item) { return item.consistency; });
    if (consistencyCase) {
      for (var i = 0; i < 2; i++) {
        var repeatResult = await callApi(preset, {
          messages: [
            { role: 'system', content: meta.system || system },
            { role: 'user', content: consistencyCase.prompt }
          ],
          max_tokens: Math.max(80, Number(consistencyCase.maxTokens) || 0)
        }, { report: report, timeout: 30000 });
        var repeatAnswer = cleanPackedAnswer(String(repeatResult.content || '').trim().slice(0, 300));
        var repeatHit = false;
        try { repeatHit = !!repeatResult.ok && typeof consistencyCase.score === 'function' && !!consistencyCase.score(repeatAnswer); } catch (e) { repeatHit = false; }
        items.push({
          id: consistencyCase.id,
          label: consistencyCase.label,
          kind: consistencyCase.kind,
          tryIndex: i + 2,
          answer: repeatAnswer,
          hit: repeatHit,
          ok: !!repeatResult.ok,
          status: repeatResult.status,
          ms: repeatResult.ms,
          error: repeatResult.error || '',
          hint: consistencyCase.hint || ''
        });
        if (!repeatResult.ok) {
          report.error = '一致性重复题失败，档位结论只作粗参考。';
          break;
        }
      }
      report.results.fingerprint = items;
    }
    report.results.fingerprintScore = scoreFingerprint(items);
    updateProgress(report);
  }

  function getBasePrompt() {
    try {
      if (typeof window.getFullSystemPrompt === 'function') {
        var full = window.getFullSystemPrompt({});
        if (full && String(full).length > 200) return String(full);
      }
    } catch (e) {}
    try {
      if (window.WB && typeof window.WB.buildText === 'function') {
        var world = window.WB.buildText({});
        if (world && String(world).length > 100) return String(world);
      }
    } catch (e) {}
    return '';
  }

  function buildLongPrompt(base, targetTokens) {
    var targetChars = Math.max(1500, Math.round(targetTokens * 1.55));
    var fact = '\n【测试资料】她最喜欢的颜色是墨绿色。\n';
    var code = '\n【末尾代号】ZQ-7314\n';
    var ask = '\n请只根据以上资料回答：她最喜欢的颜色是什么？末尾代号是什么？格式：颜色|代号；资料里没有就写未知。\n';
    var fixed = fact.length + code.length + ask.length;
    var bodyTarget = Math.max(300, targetChars - fixed);
    var seed = String(base || '') + '\n';
    var fillerUnit = '这是一段用于测试长上下文稳定性的中性填充文字，不包含任何需要记住的信息。';
    var filler = '';
    if (seed.length < bodyTarget) {
      filler = fillerUnit.repeat(Math.ceil((bodyTarget - seed.length) / fillerUnit.length));
    }
    var body = (seed + filler).slice(0, bodyTarget);
    var mid = Math.floor(body.length / 2);
    return body.slice(0, mid) + fact + body.slice(mid) + code + ask;
  }

  function lengthSummary(items) {
    if (!items || !items.length) return '未测';
    var failIndex = -1;
    for (var i = 0; i < items.length; i++) {
      if (!items[i].pass) { failIndex = i; break; }
    }
    if (failIndex === -1) return '32k 仍完整（上限至少 32k）';
    var fail = items[failIndex];
    if (failIndex === 0) {
      return fail.error ? '4k 就报错，可能线路拒绝长请求' : '4k 以下就开始丢';
    }
    var prev = items[failIndex - 1];
    return prev.label + ' 还完整，' + fail.label + ' 开始丢（上限约 ' + prev.label + '–' + fail.label + '）';
  }

  async function runLength(preset, report) {
    var base = getBasePrompt();
    if (!base) {
      report.results.length = [];
      report.results.lengthSummary = '没有拿到真实系统提示词，未测';
      return;
    }
    var items = [];
    var firstFail = null;
    for (var i = 0; i < LENGTH_TIERS.length; i++) {
      var tier = LENGTH_TIERS[i];
      var prompt = buildLongPrompt(base, tier.tokens);
      var timeout = tier.tokens >= 16000 ? 120000 : 60000;
      var result = await callApi(preset, {
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: '请回答。' }
        ],
        max_tokens: 80
      }, { report: report, timeout: timeout });
      var answer = String(result.content || '');
      var actualTokens = result.usage && result.usage.pt ? result.usage.pt : Math.round(prompt.length / 1.55);
      var middleHit = /墨绿色/.test(answer);
      var tailHit = /ZQ[\s\-_]*7314/i.test(answer);
      var pass = !!result.ok && middleHit && tailHit;
      var item = {
        target: tier.tokens,
        label: tier.label,
        actualTokens: actualTokens,
        middleHit: middleHit,
        tailHit: tailHit,
        pass: pass,
        status: result.status,
        ms: result.ms,
        error: result.error || '',
        sample: answer.replace(/\s+/g, ' ').slice(0, 100)
      };
      items.push(item);
      if (!pass) {
        firstFail = item;
        break;
      }
      updateProgress(report);
    }
    report.results.length = items;
    report.results.lengthSummary = lengthSummary(items);
    if (firstFail && /context|too long|maximum|长度|token/i.test(firstFail.error || '')) {
      report.results.lengthSummary += '；线路可能直接拒绝了这一档';
    }
    updateProgress(report);
  }

  function buildCachePrefix() {
    var seed = '你是一个缓存体检专用的固定助手。下面是一段固定资料，用来测试同一条线路会不会把相同前缀缓存起来。\n';
    var unit = '固定段落：颜色墨绿色，城市厦门，代号 ZQ-7314，数字 7314。这段文字不会变化。\n';
    while (seed.length < CACHE_PREFIX_CHARS) seed += unit;
    return seed.slice(0, CACHE_PREFIX_CHARS);
  }

  function cacheUsageText(usage) {
    if (!usage) return '没拿到 usage';
    var parts = ['输入 ' + fmtNum(usage.pt)];
    if (usage.cacheVisible) {
      parts.push('缓存读 ' + fmtNum(usage.cr));
      if (usage.cw) parts.push('缓存写 ' + fmtNum(usage.cw));
    } else {
      parts.push('没回缓存字段');
    }
    return parts.join(' · ');
  }

  function cacheToneClass(state) {
    if (state === 'hit') return 'mp-result-good';
    if (state === 'miss' || state === 'write_no_read') return 'mp-result-warn';
    if (state === 'error') return 'mp-result-bad';
    return '';
  }

  function analyzeCache(first, second) {
    var u1 = first && first.usage;
    var u2 = second && second.usage;
    var firstText = cacheUsageText(u1);
    var secondText = cacheUsageText(u2);
    var base = {
      state: 'blind',
      label: '看不见缓存字段',
      status: 'gray',
      tone: '',
      firstText: firstText,
      secondText: secondText,
      firstRead: u1 ? (Number(u1.cr) || 0) : 0,
      firstWrite: u1 ? (Number(u1.cw) || 0) : 0,
      secondRead: u2 ? (Number(u2.cr) || 0) : 0,
      secondWrite: u2 ? (Number(u2.cw) || 0) : 0,
      secondPt: u2 ? (Number(u2.pt) || 0) : 0,
      readRate: null,
      short: '',
      note: ''
    };
    if (!first || !first.ok) {
      base.state = 'error';
      base.label = '第一发失败';
      base.status = 'red';
      base.tone = 'mp-result-bad';
      base.short = '第一发就失败，第二发没发';
      base.note = '第一发请求失败：' + ((first && first.error) || '未知错误');
      return base;
    }
    if (!second || !second.ok) {
      base.state = 'error';
      base.label = '第二发失败';
      base.status = 'red';
      base.tone = 'mp-result-bad';
      base.short = '第一发成功，第二发失败';
      base.note = '第二发请求失败：' + ((second && second.error) || '未知错误');
      return base;
    }
    var secondVisible = !!(u2 && u2.cacheVisible);
    if (!secondVisible) {
      base.state = 'blind';
      base.label = '看不见缓存字段';
      base.status = 'gray';
      base.tone = '';
      base.short = '第二发没回缓存字段';
      base.note = '两发里至少第二发没有回缓存字段，无法判断命中；不能把它当成 0%。可能是这条线路不记账、关了缓存，或中转没有透传。';
      return base;
    }
    base.secondPt = Number(u2.pt) || 0;
    base.readRate = base.secondPt ? Math.round((base.secondRead / base.secondPt) * 100) : null;
    base.short = '第二发读 ' + fmtNum(base.secondRead) + ' / ' + fmtNum(base.secondPt) +
      (base.readRate === null ? '' : '（' + base.readRate + '%）');
    if (base.secondRead > 0) {
      base.state = 'hit';
      base.label = base.firstRead > 0 ? '命中（基线已热）' : '命中';
      base.status = 'green';
      base.tone = 'mp-result-good';
      base.note = base.firstRead > 0
        ? '第二发命中了，但第一发本身已经读到缓存；命中是真的，「省多少」这次没测出来。'
        : '同一段固定前缀在第二发读到了缓存，说明这条线路支持前缀缓存。';
      return base;
    }
    if (base.firstWrite > 0 || base.secondWrite > 0) {
      base.state = 'write_no_read';
      base.label = '写了但没读回';
      base.status = 'yellow';
      base.tone = 'mp-result-warn';
      base.note = '第一发或第二发有缓存写入字段，但第二发缓存读仍是 0；可能是写入还没落盘，或中转没有透传读取。';
      return base;
    }
    base.state = 'miss';
    base.label = '明确没命中';
    base.status = 'yellow';
    base.tone = 'mp-result-warn';
    base.note = '第二发有缓存字段但缓存读是 0，属于明确未命中；常见原因是线路关了缓存、两次前缀不一致，或中转没透传。';
    return base;
  }

  async function runCache(preset, report) {
    var prefix = buildCachePrefix();
    var body = {
      messages: [
        { role: 'system', content: prefix },
        { role: 'user', content: '这是缓存体检。请只回复：CACHE-OK' }
      ],
      max_tokens: 12
    };
    var first = await callApi(preset, body, { report: report, timeout: 45000 });
    if (!first.ok) {
      var failed = analyzeCache(first, null);
      report.results.cache = failed;
      report.status = failed.status;
      report.statusLabel = failed.label;
      report.error = failed.note;
      updateProgress(report);
      return;
    }
    await sleep(1000);
    var second = await callApi(preset, body, { report: report, timeout: 45000 });
    var cache = analyzeCache(first, second);
    report.results.cache = cache;
    report.status = cache.status;
    report.statusLabel = cache.label;
    if (cache.state === 'error') report.error = cache.note;
    updateProgress(report);
  }

  async function runModels(preset, report) {
    if (!preset.baseUrl) return;
    bumpCalls(report);
    var controller = new AbortController();
    var timer = setTimeout(function () { try { controller.abort(); } catch (e) {} }, 20000);
    var started = now();
    try {
      var response = await fetch(modelsUrl(preset.baseUrl), {
        method: 'GET',
        headers: requestHeaders(preset, false),
        signal: controller.signal,
        momoScope: 'probe'
      });
      clearTimeout(timer);
      var text = await response.text();
      var json = null;
      try { json = JSON.parse(text); } catch (e) {}
      var data = json && (Array.isArray(json.data) ? json.data : (Array.isArray(json.models) ? json.models : []));
      report.results.models = {
        ok: !!response.ok,
        status: response.status,
        models: data.map(function (item) {
          if (typeof item === 'string') return item;
          return (item && (item.id || item.name || item.model)) || '';
        }).filter(Boolean).slice(0, 30),
        error: response.ok ? '' : errorFromText(text),
        ms: Math.round(now() - started)
      };
    } catch (e) {
      clearTimeout(timer);
      report.results.models = {
        ok: false, status: 0, models: [],
        error: String(e && e.message ? e.message : e), ms: Math.round(now() - started)
      };
    }
    updateProgress(report);
  }

  function finishReport(report) {
    report.finishedAt = Date.now();
    report.durationMs = Math.max(0, report.finishedAt - (report.at || report.finishedAt));
    if (report.mode === 'length') {
      var lengthItems = report.results.length || [];
      if (!lengthItems.length) {
        report.status = 'gray';
        report.statusLabel = '未测';
      } else if (lengthItems.every(function (item) { return item.pass; })) {
        report.status = 'green';
        report.statusLabel = '长度完整';
      } else {
        report.status = 'yellow';
        report.statusLabel = '有截断 / 上限';
      }
    } else if (!report.status || report.status === 'running') {
      report.status = 'gray';
      report.statusLabel = '未测';
    }
    saveReport(report);
  }

  async function probePreset(presetId, mode, options) {
    var opts = options || {};
    mode = mode === 'length' ? 'length' : (mode === 'rough' ? 'rough' : (mode === 'cache' ? 'cache' : 'full'));
    if (state.runningPresetId || (state.allRunning && !opts.allRunning)) {
      if (!opts.allRunning) toast('先等当前体检跑完');
      return null;
    }
    var preset = resolvePresetCopy(presetId);
    if (!preset) { toast('没有找到这条线路'); return null; }
    if (!hasApi(preset)) { toast('先填 Base URL 和主聊天模型'); return null; }
    if (!opts.skipConfirm && !confirmCost(preset, mode)) return null;

    var report = {
      id: uid(),
      presetId: preset.id,
      name: preset.name,
      host: hostOf(preset.baseUrl),
      model: preset.defaultModel,
      at: Date.now(),
      mode: mode,
      status: 'running',
      statusLabel: '体检中',
      callsPlanned: estimateCalls(mode),
      callsMade: 0,
      results: {
        health: null,
        fingerprint: [],
        fingerprintScore: null,
        fingerprintPlanned: 0,
        length: [],
        lengthSummary: mode === 'rough' ? '未测（粗测不测长度）' : (mode === 'cache' ? '未测（缓存体检不测长度）' : '未测'),
        models: null,
        cache: null
      },
      error: ''
    };
    state.runningPresetId = preset.id;
    state.runningReport = report;
    renderApi();
    try {
      if (mode === 'full') {
        await runHealth(preset, report);
        if (report.status !== 'red') {
          await runFingerprint(preset, report);
          if (!report.results.fingerprintStop) await runLength(preset, report);
          await runModels(preset, report);
        }
      } else if (mode === 'rough') {
        await runRough(preset, report);
      } else if (mode === 'cache') {
        await runCache(preset, report);
      } else {
        await runLength(preset, report);
      }
    } catch (e) {
      report.error = '体检中断：' + String(e && e.message ? e.message : e);
      if (report.status === 'running') report.status = 'red';
    }
    finishReport(report);
    state.runningPresetId = '';
    state.runningReport = null;
    renderApi();
    if (!opts.quiet) {
      toast('体检完成：' + statusText(report) + ' · 实际 ' + report.callsMade + ' 次');
    }
    return report;
  }

  async function probeAll() {
    if (state.allRunning || state.runningPresetId) { toast('先等当前体检跑完'); return; }
    var api = window.ApiPresets;
    if (!api || typeof api.list !== 'function') { toast('API 预设还没准备好'); return; }
    var presets = api.list();
    var valid = presets.filter(hasApi);
    if (!valid.length) { toast('先填至少一条线路的地址和模型'); return; }
    var maxCalls = valid.length * FULL_CALLS;
    var text = '对 ' + valid.length + ' 条线路逐一做精细线路体检？\n\n' +
      '最多发 ' + maxCalls + ' 次请求（每条最多 16 次）。健康红灯或指纹题连续报错会提前停，实际可能更少。\n' +
      '失败也算一次，按实际请求计费。\n\n' +
      '不会写聊天记录，不会改当前线路。';
    if (!(typeof window.confirm === 'function' ? window.confirm(text) : true)) return;
    state.allRunning = true;
    renderApi();
    var totalCalls = 0;
    var done = 0;
    for (var i = 0; i < valid.length; i++) {
      var report = await probePreset(valid[i].id, 'full', { skipConfirm: true, quiet: true, allRunning: true });
      if (report) { totalCalls += Number(report.callsMade) || 0; done += 1; }
      await sleep(250);
    }
    state.allRunning = false;
    renderApi();
    toast('全部体检完成：' + done + ' 条线路，实际 ' + totalCalls + ' 次请求');
  }

  function updateProgress(report) {
    if (!report) return;
    var el = document.querySelector('[data-mp-progress="' + report.presetId + '"]');
    if (!el) return;
    var total = Number(report.callsPlanned) || 0;
    var made = Number(report.callsMade) || 0;
    el.textContent = '正在跑第 ' + made + ' / 最多 ' + total + ' 次请求…';
  }

  function resultValueHtml(text, cls) {
    return '<span class="mp-result-value ' + (cls || '') + '">' + esc(text) + '</span>';
  }

  function renderResultBlock(report) {
    if (!report) {
      return '<div class="mp-result"><span class="mp-empty">还没体检。填好地址和模型后，点下面任意一个按钮。</span></div>';
    }
    if (report.status === 'running') {
      return '<div class="mp-result"><div class="mp-running" data-mp-progress="' + esc(report.presetId) + '">正在跑第 ' +
        (report.callsMade || 0) + ' / 最多 ' + (report.callsPlanned || 0) + ' 次请求…</div></div>';
    }
    if (report.mode === 'cache') {
      var cache = report.results && report.results.cache;
      var cacheLabel = cache ? cache.label : '未测';
      var cacheClass = cache ? (cache.tone || cacheToneClass(cache.state)) : '';
      var cacheShort = cache ? (cache.short || cacheUsageText(null)) : '还没测';
      var cacheNote = cache && cache.note ? '<div class="mp-note">' + esc(cache.note) + '</div>' : '';
      return '<div class="mp-result">' +
        '<div class="mp-result-row"><span class="mp-result-label">缓存</span>' + resultValueHtml(cacheLabel, cacheClass) + '</div>' +
        '<div class="mp-result-row"><span class="mp-result-label">第二发</span>' + resultValueHtml(cacheShort) + '</div>' +
        cacheNote +
      '</div>';
    }
    var fp = report.results && report.results.fingerprintScore;
    var len = report.results && report.results.lengthSummary;
    var health = report.results && report.results.health;
    var frame = '';
    if (fp && fp.tierLabel) {
      var fpClass = fp.tierLabel === '像该档' ? 'mp-result-good' : (fp.tierLabel === '可疑' ? 'mp-result-warn' : 'mp-result-bad');
      frame = resultValueHtml(fp.tierLabel + ' · 命中 ' + fp.baseHits + '/' + fp.baseTotal + ' · 一致性 ' + Math.round((fp.consistencyRate || 0) * 100) + '%', fpClass);
    } else {
      frame = resultValueHtml(report.mode === 'length' ? '未测（只测长度）' : (report.mode === 'rough' ? '未测（粗测未解析）' : '未测'));
    }
    var lenText = len || (report.mode === 'rough' ? '未测（粗测不测长度）' : '未测');
    var lenClass = /完整/.test(lenText) ? 'mp-result-good' : (/丢|截断|拒绝|报错/.test(lenText) ? 'mp-result-warn' : '');
    var speed = '未测';
    if (health) {
      speed = (health.firstMs != null ? '首字 ' + fmtMs(health.firstMs) + ' · ' : '') + '总 ' + fmtMs(health.totalMs);
    }
    var note = report.error ? '<div class="mp-note">' + esc(report.error) + '</div>' : '';
    return '<div class="mp-result">' +
      '<div class="mp-result-row"><span class="mp-result-label">档位</span>' + frame + '</div>' +
      '<div class="mp-result-row"><span class="mp-result-label">截断</span>' + resultValueHtml(lenText, lenClass) + '</div>' +
      '<div class="mp-result-row"><span class="mp-result-label">速度</span>' + resultValueHtml(speed) + '</div>' +
      note +
    '</div>';
  }

  function renderApi() {
    var list = document.getElementById('api-probe-list');
    var costNote = document.getElementById('api-probe-cost-note');
    if (costNote) costNote.textContent = '粗测 ' + ROUGH_CALLS + ' · 精细 ' + FULL_CALLS + ' · 长度 ' + LENGTH_CALLS + ' · 缓存 ' + CACHE_CALLS + ' 次';
    var allBtn = document.getElementById('mp-all-btn');
    var busy = !!(state.runningPresetId || state.allRunning);
    if (allBtn) {
      allBtn.disabled = busy;
      allBtn.textContent = state.allRunning ? '全部精细体检中…' : '全部精细体检';
    }
    if (!list) return;
    var api = window.ApiPresets;
    if (!api || typeof api.list !== 'function') {
      list.innerHTML = '<div class="mp-empty-history">API 预设模块还没加载。</div>';
      return;
    }
    var presets = api.list();
    var activeId = typeof api.activeId === 'function' ? api.activeId() : '';
    if (!presets.length) {
      list.innerHTML = '<div class="mp-empty-history">还没有 API 线路。先在下面新建一条。</div>';
      return;
    }
    list.innerHTML = presets.map(function (preset) {
      var report = latestFor(preset.id);
      if (state.runningPresetId === preset.id && state.runningReport) report = state.runningReport;
      var running = !!(state.runningPresetId === preset.id && report && report.status === 'running');
      var valid = hasApi(preset);
      var status = report && report.status && report.status !== 'running' ? report.status : 'gray';
      var buttons = '<button type="button" class="mp-btn primary" ' + (busy || !valid ? 'disabled' : '') +
          ' onclick="ModelProbe.probePreset(\'' + esc(preset.id) + '\',\'rough\')">粗测 · ' + ROUGH_CALLS + ' 次</button>' +
        '<button type="button" class="mp-btn" ' + (busy || !valid ? 'disabled' : '') +
          ' onclick="ModelProbe.probePreset(\'' + esc(preset.id) + '\',\'full\')">精细 · ' + FULL_CALLS + ' 次</button>' +
        '<button type="button" class="mp-btn" ' + (busy || !valid ? 'disabled' : '') +
          ' onclick="ModelProbe.probePreset(\'' + esc(preset.id) + '\',\'length\')">只测长度 · ' + LENGTH_CALLS + ' 次</button>' +
        '<button type="button" class="mp-btn" ' + (busy || !valid ? 'disabled' : '') +
          ' onclick="ModelProbe.probePreset(\'' + esc(preset.id) + '\',\'cache\')">缓存体检 · ' + CACHE_CALLS + ' 次</button>' +
        '<button type="button" class="mp-btn ghost" onclick="ModelProbe.openHistory(\'' + esc(preset.id) + '\')">历史</button>';
      var invalidNote = valid ? '' : '<div class="mp-hint">这条线路还没填完整，先补 Base URL 和主聊天模型。</div>';
      return '<div class="mp-line' + (running ? ' is-running' : '') + '" data-preset-id="' + esc(preset.id) + '">' +
        '<div class="mp-line-head">' +
          '<span class="mp-dot ' + status + '"></span>' +
          '<span class="mp-line-name">' + esc(preset.name || '未命名线路') + '</span>' +
          (preset.id === activeId ? '<span class="mp-line-badge">当前</span>' : '') +
          '<span class="mp-line-meta" style="margin:0 0 0 auto;flex-shrink:0;">' + esc(statusText(report)) + '</span>' +
        '</div>' +
        '<div class="mp-line-meta">' + esc(hostOf(preset.baseUrl) || '未填地址') + ' · ' + esc(preset.defaultModel || '未填模型') + '</div>' +
        renderResultBlock(report) +
        invalidNote +
        '<div class="mp-line-actions">' + buttons + '</div>' +
      '</div>';
    }).join('');
  }

  function reportRow(report) {
    var fp = report.results && report.results.fingerprintScore;
    var len = report.results && report.results.lengthSummary;
    var health = report.results && report.results.health;
    var cache = report.results && report.results.cache;
    var speed = health ? ((health.firstMs != null ? '首字 ' + fmtMs(health.firstMs) + ' · ' : '') + fmtMs(health.totalMs)) : '—';
    var frameText = cache ? cache.label : (fp ? fp.tierLabel : '—');
    var frameSub = cache ? (cache.short || '') : (fp ? ('命中 ' + fp.baseHits + '/' + fp.baseTotal + ' · 一致性 ' + Math.round((fp.consistencyRate || 0) * 100) + '%') : '');
    var selected = state.selectedReportId === report.id ? ' is-selected' : '';
    return '<tr class="' + selected + '" onclick="ModelProbe.showReport(\'' + esc(report.id) + '\')">' +
      '<td><span class="mp-dot ' + esc(report.status || 'gray') + '" style="display:inline-block;margin-right:5px;"></span>' + esc(fmtDate(report.at)) + '</td>' +
      '<td><b>' + esc(report.name || '未命名线路') + '</b><div class="mp-small">' + esc(report.host || '') + ' · ' + esc(report.model || '') + '</div></td>' +
      '<td>' + esc(frameText) + '<div class="mp-small">' + esc(frameSub) + '</div></td>' +
      '<td>' + esc(cache ? '—' : (len || '—')) + '</td>' +
      '<td>' + esc(cache ? '—' : speed) + '</td>' +
      '<td>' + esc(statusText(report)) + '</td>' +
      '<td>' + (Number(report.callsMade) || 0) + ' / ' + (Number(report.callsPlanned) || 0) + '</td>' +
    '</tr>';
  }

  function renderCaseRows(items) {
    if (!items || !items.length) return '<div class="mp-detail-line mp-muted">未测</div>';
    return items.map(function (item) {
      var answer = item.answer || item.error || '空回';
      return '<div class="mp-case-row">' +
        '<span class="mp-case-mark ' + (item.hit ? 'ok' : 'bad') + '">' + (item.hit ? '✓' : '×') + '</span>' +
        '<span class="mp-case-label">' + esc(item.label || item.id) + (item.tryIndex ? ' #' + item.tryIndex : '') + '</span>' +
        '<span class="mp-case-answer">' + esc(answer) + '</span>' +
      '</div>';
    }).join('');
  }

  function renderLengthRows(items) {
    if (!items || !items.length) return '<div class="mp-detail-line mp-muted">未测</div>';
    return items.map(function (item) {
      return '<div class="mp-detail-line">' +
        '<b>' + esc(item.label) + '</b> · 实际约 ' + fmtNum(item.actualTokens) + ' tok · ' +
        '中间' + (item.middleHit ? '✓' : '×') + ' 末尾' + (item.tailHit ? '✓' : '×') + ' · ' +
        (item.pass ? '<span class="mp-result-good">通过</span>' : '<span class="mp-result-warn">失败</span>') +
        (item.error ? ' · <span class="mp-muted">' + esc(item.error) + '</span>' : '') +
      '</div>';
    }).join('');
  }

  function renderReportDetail(report) {
    if (!report) return '';
    var fp = report.results && report.results.fingerprintScore;
    var health = report.results && report.results.health;
    var models = report.results && report.results.models;
    var cache = report.results && report.results.cache;
    var detail = '';
    if (cache) {
      detail += '<div class="mp-detail-section"><div class="mp-detail-section-title">缓存体检</div>' +
        '<div class="mp-detail-line">结论：<b class="' + cacheToneClass(cache.state) + '">' + esc(cache.label) + '</b>' +
        (cache.readRate !== null && cache.readRate !== undefined ? ' · 第二发命中率 ' + cache.readRate + '%' : '') + '</div>' +
        '<div class="mp-detail-line">第一发：' + esc(cache.firstText || '未测') + '</div>' +
        '<div class="mp-detail-line">第二发：' + esc(cache.secondText || '未测') + '</div>' +
        '<div class="mp-detail-line mp-muted">' + esc(cache.note || '') + '</div>' +
      '</div>';
    }
    if (report.mode !== 'cache') {
      detail += '<div class="mp-detail-section"><div class="mp-detail-section-title">健康与速度</div>' +
        '<div class="mp-detail-line">状态：<b>' + esc(statusText(report)) + '</b>' +
        (health ? (' · HTTP ' + (health.http || '—') + ' · 首字 ' + (health.firstMs != null ? fmtMs(health.firstMs) : '—') + ' · 总 ' + fmtMs(health.totalMs)) : ' · 未做健康检查') +
        '</div>' +
        (health && health.error ? '<div class="mp-detail-line mp-result-warn">' + esc(health.error) + '</div>' : '') +
        (health && health.content ? '<div class="mp-detail-line mp-muted">健康回包：' + esc(health.content) + '</div>' : '') +
      '</div>';
      detail += '<div class="mp-detail-section"><div class="mp-detail-section-title">档位判断</div>' +
        (fp
          ? '<div class="mp-detail-line">结论：<b class="' + (fp.tierLabel === '像该档' ? 'mp-result-good' : (fp.tierLabel === '可疑' ? 'mp-result-warn' : 'mp-result-bad')) + '">' + esc(fp.tierLabel) + '</b> · 命中 ' + fp.baseHits + '/' + fp.baseTotal + ' · 一致性 ' + Math.round((fp.consistencyRate || 0) * 100) + '%</div>' +
            '<div class="mp-detail-line mp-muted">' + esc(fp.note) + '</div>'
          : '<div class="mp-detail-line mp-muted">未测</div>') +
        '<div style="margin-top:6px;">' + renderCaseRows(report.results && report.results.fingerprint) + '</div>' +
      '</div>';
      detail += '<div class="mp-detail-section"><div class="mp-detail-section-title">长提示词截断</div>' +
        '<div class="mp-detail-line">' + esc((report.results && report.results.lengthSummary) || '未测') + '</div>' +
        '<div style="margin-top:5px;">' + renderLengthRows(report.results && report.results.length) + '</div>' +
      '</div>';
      detail += '<div class="mp-detail-section"><div class="mp-detail-section-title">线路自称的模型</div>' +
        '<div class="mp-detail-line">' +
          (models && models.ok && models.models && models.models.length
            ? esc(models.models.join(' / '))
            : esc((models && models.error) || '未拉取或拉取失败（只作参考）')) +
        '</div>' +
      '</div>';
    }
    detail += '<div class="mp-detail-section"><div class="mp-detail-section-title">本次成本</div>' +
      '<div class="mp-detail-line">实际 ' + (Number(report.callsMade) || 0) + ' / 计划最多 ' + (Number(report.callsPlanned) || 0) + ' 次请求 · 用时 ' + fmtMs(report.durationMs) + '</div>' +
      '<div class="mp-note">' + (report.mode === 'cache'
        ? '缓存体检只测“同一段固定前缀会不会被这条线路缓存”，不代表当前角色提示词一定命中；看不见字段时不能当成 0%。'
        : '结论只说明“基础指令跟随像不像该档”，不能 100% 确认是某官方模型；中转是否掺水、降档，仍需官方对照。探针不写聊天记录，也不改当前线路。') + '</div>' +
    '</div>';
    return '<div class="mp-detail" id="mp-report-detail">' +
      '<div class="mp-detail-head"><div class="mp-detail-title">' + esc(report.name) + '</div>' +
        '<div class="mp-detail-meta">' + esc(fmtDate(report.at)) + ' · ' + esc(report.mode === 'length' ? '只测长度' : (report.mode === 'rough' ? '粗略检查' : (report.mode === 'cache' ? '缓存体检' : '完整体检'))) + ' · ' + esc(report.model) + '</div></div>' +
      detail +
    '</div>';
  }

  function renderHistory() {
    var root = document.getElementById('model-probe-root');
    if (!root) return;
    var all = getReports();
    var filterId = state.historyPresetId;
    var reports = filterId ? all.filter(function (item) { return item.presetId === filterId; }) : all;
    var filterName = '';
    if (filterId) {
      var found = reports[0];
      filterName = found ? found.name : filterId;
    }
    var top = '<div class="mp-history-top"><div><div class="mp-history-title">历史报告</div>' +
      '<div class="mp-detail-meta">共 ' + reports.length + ' 条' + (filterId ? ' · 只看「' + esc(filterName) + '」' : '') + '</div></div>' +
      '<div class="mp-history-actions">' +
        (filterId ? '<button type="button" class="mp-btn" onclick="ModelProbe.resetHistoryFilter()">看全部</button>' : '') +
        '<button type="button" class="mp-btn" onclick="ModelProbe.exportReports()">导出文本</button>' +
        '<button type="button" class="mp-btn danger" onclick="ModelProbe.clearReports()">清空</button>' +
      '</div></div>';
    if (!reports.length) {
      root.innerHTML = top + '<div class="mp-empty-history">还没有体检报告。去「设置 → API 预设与连接」点一条线路的「体检」。</div>';
      return;
    }
    var table = '<div class="mp-table-wrap"><table class="mp-table"><thead><tr>' +
      '<th>时间</th><th>线路</th><th>档位</th><th>截断</th><th>速度</th><th>状态</th><th>请求</th>' +
      '</tr></thead><tbody>' + reports.map(reportRow).join('') + '</tbody></table></div>';
    var selected = reports.find(function (item) { return item.id === state.selectedReportId; });
    root.innerHTML = top + table + (selected ? renderReportDetail(selected) : '<div class="mp-hint">点一行看这条线路的逐题明细。</div>');
  }

  function showReport(id) {
    state.selectedReportId = id;
    renderHistory();
    setTimeout(function () {
      var detail = document.getElementById('mp-report-detail');
      if (detail && detail.scrollIntoView) detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  function openHistory(presetId) {
    state.historyPresetId = presetId || '';
    state.selectedReportId = '';
    if (typeof window.openPage === 'function') window.openPage('page-model-probe');
    setTimeout(renderHistory, 100);
  }

  function resetHistoryFilter() {
    state.historyPresetId = '';
    state.selectedReportId = '';
    renderHistory();
  }

  function backToApi() {
    if (typeof window.openPage === 'function') {
      var target = document.getElementById('page-settings-api') ? 'page-settings-api' : 'page-api';
      window.openPage(target);
    }
  }

  function exportReports() {
    var all = getReports();
    var reports = state.historyPresetId ? all.filter(function (item) { return item.presetId === state.historyPresetId; }) : all;
    if (!reports.length) { toast('还没有报告可导出'); return; }
    var lines = ['小手机 · 线路体检报告', '导出时间：' + fmtDate(Date.now()), ''];
    reports.forEach(function (report) {
      var fp = report.results && report.results.fingerprintScore;
      var health = report.results && report.results.health;
      var models = report.results && report.results.models;
      var cache = report.results && report.results.cache;
      lines.push('【' + (report.name || '未命名线路') + '】');
      lines.push('时间：' + fmtDate(report.at));
      lines.push('地址：' + (report.host || '') + ' · 模型：' + (report.model || ''));
      lines.push('状态：' + statusText(report));
      if (cache) {
        lines.push('缓存：' + cache.label + (cache.short ? '（' + cache.short + '）' : ''));
        lines.push('第一发：' + (cache.firstText || '未测'));
        lines.push('第二发：' + (cache.secondText || '未测'));
        if (cache.note) lines.push('说明：' + cache.note);
      } else {
        lines.push('档位：' + (fp ? (fp.tierLabel + '（命中 ' + fp.baseHits + '/' + fp.baseTotal + '，一致性 ' + Math.round((fp.consistencyRate || 0) * 100) + '%）') : '未测'));
        lines.push('截断：' + ((report.results && report.results.lengthSummary) || '未测'));
        lines.push('速度：' + (health ? ('首字 ' + (health.firstMs != null ? fmtMs(health.firstMs) : '—') + ' · 总 ' + fmtMs(health.totalMs)) : '未测'));
      }
      lines.push('成本：实际 ' + (report.callsMade || 0) + ' / 计划最多 ' + (report.callsPlanned || 0) + ' 次');
      if (models && models.models && models.models.length) lines.push('自称模型：' + models.models.slice(0, 12).join(' / '));
      var failed = (report.results && report.results.fingerprint || []).filter(function (item) { return !item.hit; });
      if (failed.length) lines.push('未命中题：' + failed.map(function (item) { return item.label + '（' + (item.answer || item.error || '空回') + '）'; }).join('；'));
      lines.push('');
    });
    lines.push('说明：结论只说明基础指令跟随像不像该档，无法 100% 确认是某官方模型，需要官方对照。');
    downloadText(lines.join('\n'), '线路体检-' + dateStamp() + '.txt');
    toast('报告已导出');
  }

  function dateStamp() {
    var d = new Date();
    return String(d.getFullYear()) +
      String(d.getMonth() + 1).padStart(2, '0') +
      String(d.getDate()).padStart(2, '0') + '-' +
      String(d.getHours()).padStart(2, '0') +
      String(d.getMinutes()).padStart(2, '0');
  }

  function downloadText(text, filename) {
    try {
      var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
    } catch (e) { toast('导出失败：' + (e.message || e)); }
  }

  function clearReports() {
    if (typeof window.confirm === 'function' && !window.confirm('清空所有线路体检报告？\n\n不会动 token 调用日志，也不会动 API 线路。')) return;
    try { localStorage.removeItem(REPORT_KEY); } catch (e) {}
    state.selectedReportId = '';
    renderHistory();
    renderApi();
    toast('体检报告已清空');
  }

  function openApiForDeepLink() {
    try {
      if (window.openSettingsHubItem) window.openSettingsHubItem('api');
      else if (typeof window.openPage === 'function') window.openPage('page-api');
    } catch (e) {}
    setTimeout(renderApi, 200);
  }

  function boot() {
    renderApi();
    renderHistory();
    try {
      if (location.hash === '#api-probe' || /(?:^|[?&])probe=1/.test(location.search)) {
        setTimeout(openApiForDeepLink, 350);
      }
    } catch (e) {}
    window.addEventListener('hashchange', function () {
      if (location.hash === '#api-probe') openApiForDeepLink();
    });
  }

  window.ModelProbe = {
    __installed: true,
    version: VERSION,
    probePreset: probePreset,
    probeAll: probeAll,
    renderApi: renderApi,
    renderHistory: renderHistory,
    openHistory: openHistory,
    resetHistoryFilter: resetHistoryFilter,
    showReport: showReport,
    backToApi: backToApi,
    exportReports: exportReports,
    clearReports: clearReports,
    getReports: getReports
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
