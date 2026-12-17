// 用量控制台：拦截所有大模型请求，统计调用次数 / token / 失败 / 耗时，并提供接口探测
(function() {
  if (window.__momoTokenMonitorInstalled) return;
  window.__momoTokenMonitorInstalled = true;
  window.__momoTokenMonitorVersion = '20261217-2210a';

  const LOG_KEY = 'momo_token_log_v1';
  const AGG_KEY = 'momo_token_agg_v1';
  const MAX_LOG = 500;
  const KEEP_DAYS = 60;
  const CALL_LOG_FILTER = { failOnly: false, kind: 'all', scope: 'all' };

  function todayKey(ts) {
    const d = new Date(ts || Date.now());
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function emptyBucket() {
    return { calls: 0, pt: 0, ct: 0, tt: 0, fail: 0, ms: 0, exact: 0, cr: 0, cw: 0, cachePt: 0, cacheCalls: 0 };
  }

  function numOrNull(value) {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function pickNum(obj, keys) {
    if (!obj || typeof obj !== 'object') return null;
    for (let i = 0; i < keys.length; i++) {
      const value = numOrNull(obj[keys[i]]);
      if (value !== null) return value;
    }
    return null;
  }

  // 不同供应商的缓存字段口径不同：
  // OpenAI / DeepSeek 的 prompt_tokens 已含缓存命中；Anthropic 的 input_tokens 不含。
  // 这里统一成「输入总量 pt + 缓存读 cr + 缓存写 cw」，并保留 cacheVisible 区分「0」和「没回字段」。
  function normalizeUsage(usage) {
    if (!usage || typeof usage !== 'object') return null;
    const details = usage.prompt_tokens_details || usage.input_tokens_details || null;
    let cr = pickNum(usage, ['cache_read_input_tokens', 'cache_read_tokens', 'cached_tokens', 'prompt_cache_hit_tokens', 'prompt_cache_hit']);
    if (cr === null && details) cr = pickNum(details, ['cached_tokens', 'cache_read_tokens']);
    const cw = pickNum(usage, ['cache_creation_input_tokens', 'cache_creation_tokens']);
    const cacheVisible = cr !== null || cw !== null;
    const promptTotal = numOrNull(usage.prompt_tokens);
    const inputOnly = numOrNull(usage.input_tokens);
    const completion = numOrNull(usage.completion_tokens);
    const outputOnly = numOrNull(usage.output_tokens);
    const total = numOrNull(usage.total_tokens);
    const cacheMiss = pickNum(usage, ['prompt_cache_miss_tokens', 'prompt_cache_miss']);
    const ct = completion !== null ? completion : (outputOnly !== null ? outputOnly : 0);
    let pt = 0;
    if (promptTotal !== null) pt = promptTotal;
    else if (inputOnly !== null) pt = inputOnly + (cr || 0) + (cw || 0);
    else if (cr !== null && cacheMiss !== null) pt = cr + cacheMiss + (cw || 0);
    else if (cr !== null || cw !== null) pt = (cr || 0) + (cw || 0);
    const tt = total !== null ? Math.max(total, pt + ct) : pt + ct;
    if (!pt && !ct && !tt && !cacheVisible) return null;
    return { pt: pt, ct: ct, tt: tt, cr: cr || 0, cw: cw || 0, cacheVisible: cacheVisible };
  }

  function normalizeBucket(bucket) {
    const b = bucket && typeof bucket === 'object' ? bucket : emptyBucket();
    ['calls', 'pt', 'ct', 'tt', 'fail', 'ms', 'exact', 'cr', 'cw', 'cachePt', 'cacheCalls'].forEach(function(key) {
      b[key] = Number(b[key]) || 0;
    });
    return b;
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) { return fallback; }
  }

  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function loadAgg() {
    const agg = loadJSON(AGG_KEY, null);
    if (!agg || !agg.total) return { total: emptyBucket(), byDay: {}, byModel: {}, byKind: {} };
    agg.total = normalizeBucket(agg.total);
    agg.byDay = agg.byDay || {};
    agg.byModel = agg.byModel || {};
    agg.byKind = agg.byKind || {};
    ['byDay', 'byModel', 'byKind'].forEach(function(group) {
      Object.keys(agg[group]).forEach(function(key) {
        agg[group][key] = normalizeBucket(agg[group][key]);
      });
    });
    return agg;
  }

  function bump(bucket, item) {
    bucket.calls += 1;
    bucket.ms += item.ms || 0;
    if (!item.ok) bucket.fail += 1;
    if (item.pt || item.ct || item.tt) {
      bucket.exact += 1;
      bucket.pt += item.pt || 0;
      bucket.ct += item.ct || 0;
      bucket.tt += item.tt || (item.pt || 0) + (item.ct || 0);
    }
    if (item.cacheVisible) {
      bucket.cacheCalls += 1;
      bucket.cr += Number(item.cr) || 0;
      bucket.cw += Number(item.cw) || 0;
      bucket.cachePt += Number(item.pt) || 0;
    }
  }

  function record(item) {
    const agg = loadAgg();
    bump(agg.total, item);
    const day = todayKey(item.ts);
    agg.byDay[day] = agg.byDay[day] || emptyBucket();
    bump(agg.byDay[day], item);
    const model = item.model || '未知模型';
    agg.byModel[model] = agg.byModel[model] || emptyBucket();
    bump(agg.byModel[model], item);
    const kind = item.kind || 'chat';
    agg.byKind[kind] = agg.byKind[kind] || emptyBucket();
    bump(agg.byKind[kind], item);
    const keys = Object.keys(agg.byDay).sort();
    while (keys.length > KEEP_DAYS) {
      delete agg.byDay[keys.shift()];
    }
    saveJSON(AGG_KEY, agg);

    let log = loadJSON(LOG_KEY, []);
    if (!Array.isArray(log)) log = [];
    log.unshift(item);
    if (log.length > MAX_LOG) log = log.slice(0, MAX_LOG);
    saveJSON(LOG_KEY, log);
    if (window.__momoTokenConsoleVisible) refreshTokenConsole();
    if (window.__momoCallLogVisible) refreshCallLog();
    return item;
  }

  function addUsageDelta(bucket, delta) {
    if (!bucket) return;
    bucket.pt = (Number(bucket.pt) || 0) + delta.pt;
    bucket.ct = (Number(bucket.ct) || 0) + delta.ct;
    bucket.tt = (Number(bucket.tt) || 0) + delta.tt;
    bucket.exact = (Number(bucket.exact) || 0) + delta.exact;
    bucket.cr = (Number(bucket.cr) || 0) + (delta.cr || 0);
    bucket.cw = (Number(bucket.cw) || 0) + (delta.cw || 0);
    bucket.cachePt = (Number(bucket.cachePt) || 0) + (delta.cachePt || 0);
    bucket.cacheCalls = (Number(bucket.cacheCalls) || 0) + (delta.cacheCalls || 0);
  }

  // 流式请求在响应头回来时就要先记一条日志（否则会吞掉逐字输出），
  // 等最后一个 SSE chunk 带回 usage 后，再用 reqId 回填这一条的输入 / 输出 token。
  function updateUsage(reqId, usage) {
    if (!reqId || !usage || typeof usage !== 'object') return false;
    const next = normalizeUsage(usage);
    if (!next) return false;

    let log = loadJSON(LOG_KEY, []);
    if (!Array.isArray(log)) return false;
    let item = null;
    for (let i = 0; i < log.length; i++) {
      if (log[i] && log[i].reqId === reqId) { item = log[i]; break; }
    }
    if (!item) return false;

    const oldPt = Number(item.pt) || 0;
    const oldCt = Number(item.ct) || 0;
    const oldTt = Number(item.tt) || 0;
    const oldCr = Number(item.cr) || 0;
    const oldCw = Number(item.cw) || 0;
    const oldCacheVisible = !!item.cacheVisible;
    if (oldPt === next.pt && oldCt === next.ct && oldTt === next.tt &&
        oldCr === next.cr && oldCw === next.cw && oldCacheVisible === next.cacheVisible) return false;

    const delta = {
      pt: next.pt - oldPt,
      ct: next.ct - oldCt,
      tt: next.tt - oldTt,
      exact: (oldPt || oldCt || oldTt) ? 0 : 1,
      cr: next.cr - oldCr,
      cw: next.cw - oldCw,
      cachePt: next.cacheVisible ? next.pt - (oldCacheVisible ? oldPt : 0) : (oldCacheVisible ? -oldPt : 0),
      cacheCalls: (next.cacheVisible ? 1 : 0) - (oldCacheVisible ? 1 : 0)
    };
    item.pt = next.pt;
    item.ct = next.ct;
    item.tt = next.tt;
    item.cr = next.cr;
    item.cw = next.cw;
    item.cacheVisible = next.cacheVisible;
    item.cacheChecked = true;

    const agg = loadAgg();
    addUsageDelta(agg.total, delta);
    const day = todayKey(item.ts);
    agg.byDay[day] = agg.byDay[day] || emptyBucket();
    addUsageDelta(agg.byDay[day], delta);
    const model = item.model || '未知模型';
    agg.byModel[model] = agg.byModel[model] || emptyBucket();
    addUsageDelta(agg.byModel[model], delta);
    const kind = item.kind || 'chat';
    agg.byKind[kind] = agg.byKind[kind] || emptyBucket();
    addUsageDelta(agg.byKind[kind], delta);

    saveJSON(AGG_KEY, agg);
    saveJSON(LOG_KEY, log);
    if (window.__momoTokenConsoleVisible) refreshTokenConsole();
    if (window.__momoCallLogVisible) refreshCallLog();
    return true;
  }

  window.MomoTokenMonitor = { updateUsage: updateUsage, parseUsage: parseUsage };

  function parseUsage(json) {
    const usage = json && (json.usage || (json.message && json.message.usage) || (json.response && json.response.usage));
    return normalizeUsage(usage);
  }

  function extractUsageFromText(text) {
    if (!text) return null;
    const trimmed = text.trim();
    if (!trimmed) return null;
    try {
      if (trimmed.charAt(0) === '{') return parseUsage(JSON.parse(trimmed));
    } catch (e) {}
    // SSE 兜底：从 data 行里找最后一个带 usage 的对象
    let found = null;
    trimmed.split('\n').forEach(function(line) {
      const body = line.trim().replace(/^data:\s*/, '');
      if (!body || body === '[DONE]' || body.charAt(0) !== '{') return;
      try {
        const parsed = parseUsage(JSON.parse(body));
        if (!parsed) return;
        if (!found) {
          found = parsed;
        } else {
          // Anthropic 流式会把 input/cache 放在 message_start、output 放在 message_delta。
          // 这里取各字段最大值合并，避免后一个只带 output 的事件把缓存字段冲掉。
          found.pt = Math.max(found.pt || 0, parsed.pt || 0);
          found.ct = Math.max(found.ct || 0, parsed.ct || 0);
          found.cr = Math.max(found.cr || 0, parsed.cr || 0);
          found.cw = Math.max(found.cw || 0, parsed.cw || 0);
          found.tt = Math.max(found.tt || 0, parsed.tt || 0, found.pt + found.ct);
          found.cacheVisible = found.cacheVisible || parsed.cacheVisible;
        }
      } catch (e) {}
    });
    return found;
  }

  const CALL_URL_RE = /\/chat\/completions|\/responses$|\/completions$|\/messages$|\/models(?:$|\?)|\/quota|\/balance|\/credits|\/usage$|\/images\/(?:generations|edits)/i;

  function safeUrlPath(url) {
    try {
      return new URL(url, location.href).pathname || '';
    } catch (e) { return ''; }
  }

  function urlHost(url) {
    try { return new URL(url, location.href).host || ''; } catch (e) { return ''; }
  }

  function classifyCall(url) {
    const path = safeUrlPath(url);
    if (/\/models(?:\/|$)/i.test(path)) return { kind: 'models', label: '模型列表' };
    if (/\/quota|\/balance|\/credits|\/usage/i.test(path)) return { kind: 'quota', label: '额度' };
    if (/\/images\/(?:generations|edits)/i.test(path)) return { kind: 'other', label: '图像' };
    return { kind: 'chat', label: '对话' };
  }

  function isQuotaError(status, errorText) {
    return Number(status) === 429 || /rate limit|too many requests|quota|balance|credit|billing|额度|余额|insufficient/i.test(String(errorText || ''));
  }

  function extractErrorText(text) {
    const raw = String(text || '').trim();
    if (!raw) return '';
    try {
      const json = JSON.parse(raw);
      const msg = (json && json.error && (json.error.message || json.error)) || json.message || json.msg || '';
      if (msg) return String(msg).slice(0, 220);
    } catch (e) {}
    return raw.replace(/\s+/g, ' ').slice(0, 220);
  }

  function buildLogItem(url, model, status, ok, ms, usage, errorText, scope) {
    const call = classifyCall(url);
    return {
      id: 'tkl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      reqId: '',
      ts: Date.now(),
      at: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
      model: model || call.label,
      kind: call.kind,
      kindLabel: call.label,
      status: status,
      ok: !!ok,
      ms: ms,
      pt: usage ? usage.pt : 0,
      ct: usage ? usage.ct : 0,
      tt: usage ? usage.tt : 0,
      cr: usage ? usage.cr : 0,
      cw: usage ? usage.cw : 0,
      cacheVisible: usage ? !!usage.cacheVisible : false,
      cacheChecked: !!usage,
      err: ok ? '' : extractErrorText(errorText),
      quota: !ok && isQuotaError(status, errorText),
      host: urlHost(url),
      path: safeUrlPath(url),
      scope: scope || 'app'
    };
  }

  const originalFetch = window.fetch;
  window.fetch = function(input, init) {
    const url = (typeof input === 'string') ? input : ((input && input.url) || '');
    if (!CALL_URL_RE.test(url)) return originalFetch.apply(this, arguments);

    const call = classifyCall(url);
    let model = '';
    try {
      const body = init && init.body;
      if (typeof body === 'string') model = JSON.parse(body).model || '';
    } catch (e) {}
    if (!model) {
      try { model = (window.appData && window.appData.model) || ''; } catch (e) {}
    }
    if (!model) model = call.label;

    const scope = (init && init.momoScope) || window.__momoTokenScope || 'app';
    const tokenReqId = String((init && init.momoTokenId) || '');
    const momoCtx = (init && init.momoContext) ? init.momoContext : null;
    if (momoCtx && window.MomoCtxInspector && typeof window.MomoCtxInspector.capture === 'function') {
      try {
        momoCtx.ts = Date.now();
        window.MomoCtxInspector.capture(momoCtx);
      } catch (e) {}
    }
    const startedAt = (window.performance && performance.now) ? performance.now() : Date.now();
    const requestPromise = originalFetch.apply(this, arguments);

    return requestPromise.then(async function(response) {
      const ms = Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - startedAt);
      let usage = null;
      let bodyText = '';
      // 流式响应不能在这里 clone().text() 等整段结束，否则会把 SSE 缓冲成一次性吐字，
      // 聊天里“边生成边显示”就失效了；流式请求只记一条不带 token 的日志。
      const isStream = String(response.headers.get('content-type') || '').toLowerCase().indexOf('text/event-stream') >= 0;
      if (!isStream) {
        try {
          bodyText = await response.clone().text();
          usage = response.ok ? extractUsageFromText(bodyText) : null;
        } catch (e) {}
      }
      if (usage && window.MomoCtxInspector && typeof window.MomoCtxInspector.setUsage === 'function') {
        try {
          window.MomoCtxInspector.setUsage({
            prompt_tokens: usage.pt,
            completion_tokens: usage.ct,
            total_tokens: usage.tt
          });
        } catch (e) {}
      }
      const item = buildLogItem(url, model, response.status, response.ok, ms, usage, bodyText, scope);
      item.reqId = tokenReqId;
      record(item);
      return response;
    }, function(error) {
      const ms = Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - startedAt);
      const item = buildLogItem(url, model, 0, false, ms, null, error && error.message ? error.message : String(error || ''), scope);
      item.reqId = tokenReqId;
      record(item);
      throw error;
    });
  };

  // ===== 展示 =====
  function fmtNum(n) {
    const v = Number(n) || 0;
    if (v >= 1000000) return (v / 1000000).toFixed(2) + 'M';
    if (v >= 10000) return (v / 10000).toFixed(2) + '万';
    return String(v);
  }

  function fmtTime(ts) {
    try {
      const d = new Date(ts);
      return (String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' +
        String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
    } catch (e) { return ''; }
  }

  function textOf(id) { const el = document.getElementById(id); return el; }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function fmtDuration(ms) {
    const v = Number(ms) || 0;
    if (v >= 1000) return (v / 1000).toFixed(1) + 's';
    return Math.round(v) + 'ms';
  }

  function logKind(item) {
    if (item && item.kind) return item.kind;
    if (item && item.quota) return 'quota';
    if (item && /模型列表/.test(item.model || '')) return 'models';
    return 'chat';
  }

  function logKindLabel(item) {
    if (item && item.kindLabel) return item.kindLabel;
    if (logKind(item) === 'models') return '模型列表';
    if (logKind(item) === 'quota') return '额度';
    if (logKind(item) === 'other') return '图像';
    return '对话';
  }

  function logModelName(item) {
    return (item && item.model) || logKindLabel(item) || '未知模型';
  }

  function callLogRate(total, fail) {
    const calls = Number(total) || 0;
    if (!calls) return '—';
    return Math.round(((calls - (Number(fail) || 0)) / calls) * 100) + '%';
  }

  function callLogDayKeys(count) {
    const keys = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(base.getTime() - i * 86400000);
      keys.push(todayKey(d.getTime()));
    }
    return keys;
  }

  function callLogDayLabel(key) {
    if (key === todayKey()) return '今天';
    const parts = String(key || '').split('-');
    return parts.length === 3 ? (Number(parts[1]) + '/' + Number(parts[2])) : key;
  }

  function ensureCallLogStyle() {
    if (document.getElementById('momo-call-log-style')) return;
    const style = document.createElement('style');
    style.id = 'momo-call-log-style';
    style.textContent = [
      '#page-call-log .cl-wrap{padding:12px 14px 40px;}',
      '#page-call-log .cl-card{background:var(--bg-elevated);border:1px solid var(--color-border);border-radius:18px;padding:16px;margin-bottom:12px;}',
      '#page-call-log .cl-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;text-align:center;}',
      '#page-call-log .cl-kpi b{display:block;font-size:23px;font-weight:800;line-height:1.15;color:var(--color-text-primary);font-variant-numeric:tabular-nums;}',
      '#page-call-log .cl-kpi span{display:block;margin-top:5px;font-size:10px;color:var(--color-text-secondary);}',
      '#page-call-log .cl-ok{color:#07c160!important;}',
      '#page-call-log .cl-bad{color:#ff3b30!important;}',
      '#page-call-log .cl-chart-head{display:flex;justify-content:space-between;gap:8px;margin:14px 0 4px;font-size:10.5px;color:var(--color-text-secondary);}',
      '#page-call-log .cl-chart{display:flex;align-items:flex-end;gap:8px;height:128px;padding:8px 0 0;}',
      '#page-call-log .cl-col{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:6px;}',
      '#page-call-log .cl-stack{width:100%;max-width:34px;height:96px;border-radius:10px;background:rgba(148,163,184,.10);overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;}',
      '#page-call-log .cl-stack.empty{background:transparent;border-bottom:1px solid rgba(148,163,184,.28);border-radius:0;}',
      '#page-call-log .cl-fail-bar{background:#ff3b30;width:100%;}',
      '#page-call-log .cl-ok-bar{background:#3a3a3c;width:100%;}',
      '#page-call-log .cl-col-count{font-size:11px;font-weight:700;color:var(--color-text-primary);}',
      '#page-call-log .cl-col-day{font-size:9.5px;color:var(--color-text-secondary);}',
      '#page-call-log .cl-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px;}',
      '#page-call-log .cl-chip{border:1px solid var(--color-border);background:var(--bg-base);color:var(--color-text-secondary);border-radius:999px;padding:6px 11px;font-size:11px;font-weight:650;cursor:pointer;}',
      '#page-call-log .cl-chip.active{background:var(--color-text-primary);color:var(--bg-base);border-color:var(--color-text-primary);}',
      '#page-call-log .cl-filters{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 10px;}',
      '#page-call-log .cl-note{font-size:10px;color:var(--color-text-secondary);line-height:1.5;margin-top:10px;}',
      '#page-call-log .cl-row{border:1px solid var(--color-border);background:var(--bg-elevated);border-radius:16px;padding:12px 13px;margin-bottom:9px;}',
      '#page-call-log .cl-row-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;}',
      '#page-call-log .cl-row-title{display:flex;align-items:center;gap:7px;min-width:0;flex:1;}',
      '#page-call-log .cl-state{width:18px;height:18px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;flex-shrink:0;}',
      '#page-call-log .cl-state.ok{color:#07c160;border:1px solid rgba(7,193,96,.45);}',
      '#page-call-log .cl-state.bad{color:#ff3b30;border:1px solid rgba(255,59,48,.45);}',
      '#page-call-log .cl-type{font-size:11px;color:var(--color-text-secondary);flex-shrink:0;}',
      '#page-call-log .cl-model{font-size:12.5px;font-weight:700;color:var(--color-text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '#page-call-log .cl-when{font-size:10.5px;color:var(--color-text-secondary);flex-shrink:0;font-variant-numeric:tabular-nums;}',
      '#page-call-log .cl-meta{display:flex;flex-wrap:wrap;gap:8px;margin-top:7px;font-size:10.5px;color:var(--color-text-secondary);line-height:1.4;}',
      '#page-call-log .cl-token-split{color:var(--color-text-primary);font-weight:650;font-variant-numeric:tabular-nums;}',
      '#page-call-log .cl-error{margin-top:7px;padding:7px 9px;border-radius:9px;background:rgba(255,59,48,.08);color:#ff6b61;font-size:10.5px;line-height:1.45;word-break:break-word;}',
      '#page-call-log .cl-empty{padding:28px 10px;text-align:center;font-size:12px;color:var(--color-text-secondary);}',
      '#page-call-log .cl-warn{color:#ff3b30;font-weight:700;}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function buildAggFromLog(log) {
    const agg = { total: emptyBucket(), byDay: {}, byModel: {}, byKind: {} };
    (log || []).forEach(function(item) {
      bump(agg.total, item);
      const day = todayKey(item.ts);
      agg.byDay[day] = agg.byDay[day] || emptyBucket();
      bump(agg.byDay[day], item);
      const model = item.model || '未知模型';
      agg.byModel[model] = agg.byModel[model] || emptyBucket();
      bump(agg.byModel[model], item);
      const kind = item.kind || 'chat';
      agg.byKind[kind] = agg.byKind[kind] || emptyBucket();
      bump(agg.byKind[kind], item);
    });
    return agg;
  }

  function renderCallLogStats(agg, log, scope) {
    const total = agg.total || emptyBucket();
    const today = agg.byDay[todayKey()] || emptyBucket();
    const kindCounts = { chat: { calls: 0, fail: 0 }, models: { calls: 0, fail: 0 }, quota: { calls: 0, fail: 0 }, other: { calls: 0, fail: 0 } };
    log.forEach(function(item) {
      const key = logKind(item);
      const bucket = kindCounts[key] || kindCounts.chat;
      bucket.calls += 1;
      if (!item.ok) bucket.fail += 1;
    });
    if (agg.byKind) {
      Object.keys(kindCounts).forEach(function(key) {
        if (agg.byKind[key] && agg.byKind[key].calls) kindCounts[key] = { calls: agg.byKind[key].calls, fail: agg.byKind[key].fail || 0 };
      });
    }
    // 额度类错误既可能是独立额度接口，也可能是对话接口返回的 429。
    const quotaItems = log.filter(function(item) { return item.quota || logKind(item) === 'quota'; });
    const quotaFail = quotaItems.filter(function(item) { return !item.ok; }).length;
    const probeCalls = log.filter(function(item) { return item && item.scope === 'probe'; }).length;
    if (quotaItems.length) {
      kindCounts.quota.calls = Math.max(kindCounts.quota.calls || 0, quotaItems.length);
      kindCounts.quota.fail = Math.max(kindCounts.quota.fail || 0, quotaFail);
    }
    const chartKeys = callLogDayKeys(7);
    const chartMax = Math.max.apply(null, chartKeys.map(function(key) {
      const b = agg.byDay[key] || emptyBucket();
      return (b.calls || 0);
    }).concat([1]));
    const chartHtml = chartKeys.map(function(key) {
      const b = agg.byDay[key] || emptyBucket();
      const calls = b.calls || 0;
      const fail = b.fail || 0;
      const ok = Math.max(0, calls - fail);
      const okH = calls ? Math.max(ok ? 3 : 0, Math.round((ok / chartMax) * 90)) : 0;
      const failH = calls ? Math.max(fail ? 3 : 0, Math.round((fail / chartMax) * 90)) : 0;
      return '<div class="cl-col">' +
        '<div class="cl-stack' + (calls ? '' : ' empty') + '">' +
          '<div class="cl-fail-bar" style="height:' + failH + 'px;"></div>' +
          '<div class="cl-ok-bar" style="height:' + okH + 'px;"></div>' +
        '</div>' +
        '<div class="cl-col-count">' + calls + '</div>' +
        '<div class="cl-col-day">' + callLogDayLabel(key) + '</div>' +
      '</div>';
    }).join('');

    const firstDay = Object.keys(agg.byDay || {}).sort()[0];
    const rate = callLogRate(total.calls, total.fail);
    const sinceText = firstDay ? ('统计自 ' + callLogDayLabel(firstDay) + ' 起累计') : '还没有调用记录';
    const scopeNote = scope === 'story'
      ? '<div class="cl-note">只统计从故事设定里发起的模型调用；这次更新之前的旧记录没有标记，不计入本故事。</div>'
      : '';
    const usageNote = (!total.exact && total.calls)
      ? '<div class="cl-note">当前接口没有回传 token 用量，先看调用次数、耗时和报错；接口回传 usage 后会自动补上 tokens。</div>'
      : '';
    const cacheRate = (total.cacheCalls && total.cachePt) ? Math.round((total.cr / total.cachePt) * 100) : null;
    const cacheNote = total.cacheCalls
      ? '<div class="cl-note">缓存命中 ' + (cacheRate === null ? '—' : cacheRate + '%') + ' · 读 ' + fmtNum(total.cr) + ' / 可统计输入 ' + fmtNum(total.cachePt) + (total.cw ? ' · 写 ' + fmtNum(total.cw) : '') + '</div>'
      : (total.calls ? '<div class="cl-note">当前接口没有回传缓存字段；不能判定为没命中。</div>' : '');
    return '<div class="cl-card">' +
      '<div class="cl-kpis">' +
        '<div class="cl-kpi"><b>' + fmtNum(total.calls) + '</b><span>累计</span></div>' +
        '<div class="cl-kpi"><b>' + fmtNum(today.calls) + '</b><span>今日</span></div>' +
        '<div class="cl-kpi"><b class="' + (total.calls && (total.fail / total.calls) > .5 ? 'cl-warn' : 'cl-ok') + '">' + rate + '</b><span>成功率</span></div>' +
        '<div class="cl-kpi"><b>' + (total.calls ? fmtDuration(total.ms / total.calls) : '—') + '</b><span>平均耗时</span></div>' +
      '</div>' +
      '<div class="cl-chart-head"><span>近 7 天调用</span><span>深色 = 成功 · 红色 = 失败</span></div>' +
      '<div class="cl-chart">' + chartHtml + '</div>' +
      '<div class="cl-chips">' +
        '<span class="cl-chip" style="cursor:default;">对话 ' + kindCounts.chat.calls + ' · 失败 ' + kindCounts.chat.fail + '</span>' +
        '<span class="cl-chip" style="cursor:default;">模型列表 ' + kindCounts.models.calls + '</span>' +
        '<span class="cl-chip" style="cursor:default;">额度 ' + quotaItems.length + ' · 失败 ' + (kindCounts.quota.fail || 0) + '</span>' +
        (probeCalls ? '<span class="cl-chip" style="cursor:default;">体检 ' + probeCalls + ' 次</span>' : '') +
      '</div>' +
      '<div class="cl-note">' + sinceText + '；下方明细只保留最近 ' + MAX_LOG + ' 条。</div>' +
      '<div class="cl-note">「输入」是这一轮发给模型的上下文，「输出」是角色这次生成；中转不回 usage 时只记调用次数。</div>' +
      scopeNote + usageNote + cacheNote +
    '</div>';
  }

  function renderCallLogList(log, agg) {
    const filtered = log.filter(function(item) {
      if (CALL_LOG_FILTER.failOnly && item.ok) return false;
      if (CALL_LOG_FILTER.scope !== 'all' && (item.scope || 'app') !== CALL_LOG_FILTER.scope) return false;
      if (CALL_LOG_FILTER.kind !== 'all') {
        if (CALL_LOG_FILTER.kind === 'quota') return !!(item.quota || logKind(item) === 'quota');
        if (logKind(item) !== CALL_LOG_FILTER.kind) return false;
      }
      return true;
    });
    const filters = '<div class="cl-filters">' +
      '<button class="cl-chip ' + (!CALL_LOG_FILTER.failOnly ? 'active' : '') + '" onclick="setCallLogFilter(\'failOnly\',false)">全部</button>' +
      '<button class="cl-chip ' + (CALL_LOG_FILTER.failOnly ? 'active' : '') + '" onclick="setCallLogFilter(\'failOnly\',true)">仅失败</button>' +
      '</div><div class="cl-filters">' +
      '<button class="cl-chip ' + (CALL_LOG_FILTER.kind === 'all' ? 'active' : '') + '" onclick="setCallLogFilter(\'kind\',\'all\')">全部</button>' +
      '<button class="cl-chip ' + (CALL_LOG_FILTER.kind === 'chat' ? 'active' : '') + '" onclick="setCallLogFilter(\'kind\',\'chat\')">对话</button>' +
      '<button class="cl-chip ' + (CALL_LOG_FILTER.kind === 'models' ? 'active' : '') + '" onclick="setCallLogFilter(\'kind\',\'models\')">模型列表</button>' +
      '<button class="cl-chip ' + (CALL_LOG_FILTER.kind === 'quota' ? 'active' : '') + '" onclick="setCallLogFilter(\'kind\',\'quota\')">额度</button>' +
      (log.some(function(item) { return logKind(item) === 'other'; }) ? '<button class="cl-chip ' + (CALL_LOG_FILTER.kind === 'other' ? 'active' : '') + '" onclick="setCallLogFilter(\'kind\',\'other\')">其他</button>' : '') +
      '</div>' +
      (log.some(function(item) { return item && item.scope === 'probe'; })
        ? '<div class="cl-filters">' +
            '<button class="cl-chip ' + (CALL_LOG_FILTER.scope === 'all' ? 'active' : '') + '" onclick="setCallLogFilter(\'scope\',\'all\')">全部范围</button>' +
            '<button class="cl-chip ' + (CALL_LOG_FILTER.scope === 'probe' ? 'active' : '') + '" onclick="setCallLogFilter(\'scope\',\'probe\')">体检</button>' +
          '</div>'
        : '');

    if (!filtered.length) {
      return filters + '<div class="cl-card"><div class="cl-empty">没有符合条件的调用记录。</div></div>';
    }

    const rows = filtered.slice(0, MAX_LOG).map(function(item) {
      const ok = !!item.ok;
      const kind = logKind(item);
      const kindLabel = item.quota ? '额度' : logKindLabel(item);
      const state = ok ? 'ok' : 'bad';
      const stateText = ok ? 'HTTP ' + (item.status || 200) : (item.status ? 'HTTP ' + item.status : '失败');
      const model = escapeHtml(logModelName(item));
      const when = escapeHtml(fmtTime(item.ts));
      const host = escapeHtml(item.host || '');
      const err = item.err ? '<div class="cl-error">' + escapeHtml(item.err) + '</div>' : '';
      let cacheText = '';
      if (item.cacheChecked) {
        if (item.cacheVisible) {
          const cacheRate = item.pt ? Math.round(((Number(item.cr) || 0) / item.pt) * 100) : null;
          cacheText = ' · 缓存 ' + fmtNum(item.cr) + (cacheRate === null ? '' : '（' + cacheRate + '%）');
          if (item.cw) cacheText += ' · 写 ' + fmtNum(item.cw);
        } else {
          cacheText = ' · 缓存字段未回传';
        }
      }
      const tokenHtml = (item.pt || item.ct)
        ? '<span class="cl-token-split">输入 ' + fmtNum(item.pt) + cacheText + ' · 输出 ' + fmtNum(item.ct) + ' tokens</span>'
        : (item.tt ? '<span class="cl-token-split">合计 ' + fmtNum(item.tt) + ' tokens</span>' : '');
      const scopeBadge = item.scope === 'probe' ? '<span class="cl-scope">体检</span>' : '';
      return '<div class="cl-row">' +
        '<div class="cl-row-top">' +
          '<div class="cl-row-title">' +
            '<span class="cl-state ' + state + '">' + (ok ? '✓' : '×') + '</span>' +
            '<span class="cl-type">' + escapeHtml(kindLabel) + '</span>' +
            scopeBadge +
            '<span class="cl-model">' + model + '</span>' +
          '</div>' +
          '<span class="cl-when">' + when + '</span>' +
        '</div>' +
        '<div class="cl-meta">' +
          '<span style="color:' + (ok ? '#07c160' : '#ff3b30') + ';font-weight:700;">' + stateText + '</span>' +
          '<span>' + fmtDuration(item.ms) + '</span>' +
          (host ? '<span>' + host + '</span>' : '') +
          tokenHtml +
        '</div>' + err +
      '</div>';
    }).join('');

    return filters + rows;
  }

  window.refreshCallLog = function() {
    const page = document.getElementById('page-call-log');
    if (!page) return;
    ensureCallLogStyle();
    const root = document.getElementById('call-log-root');
    if (!root) return;
    const isStory = window.__callLogScope === 'story';
    window.__momoCallLogVisible = page.classList.contains('active');
    let log = loadJSON(LOG_KEY, []);
    if (!Array.isArray(log)) log = [];
    if (isStory) log = log.filter(function(item) { return item && item.scope === 'story'; });
    const agg = isStory ? buildAggFromLog(log) : loadAgg();
    const header = document.getElementById('call-log-total');
    if (header) header.textContent = (isStory ? '本故事累计 ' : '累计 ') + fmtNum(agg.total.calls || log.length) + ' 次';
    const title = document.getElementById('call-log-title');
    if (title) title.textContent = isStory ? '控制台和 token' : '调用日志';
    const back = document.getElementById('call-log-back');
    if (back) back.textContent = isStory ? '‹ 返回' : '‹ 设置';
    const clear = document.getElementById('call-log-clear');
    if (clear) clear.style.visibility = isStory ? 'hidden' : '';
    root.innerHTML = renderCallLogStats(agg, log, window.__callLogScope) + '<div class="cl-card" style="padding:12px;">' + renderCallLogList(log, agg) + '</div>';
  };

  window.setCallLogFilter = function(key, value) {
    if (key === 'failOnly') CALL_LOG_FILTER.failOnly = !!value;
    if (key === 'kind') CALL_LOG_FILTER.kind = value || 'all';
    if (key === 'scope') CALL_LOG_FILTER.scope = value || 'all';
    window.refreshCallLog();
  };

  window.openCallLog = function(backPage, scope) {
    window.__callLogBackPage = backPage || 'page-api';
    window.__callLogScope = scope || 'all';
    CALL_LOG_FILTER.scope = 'all';
    if (typeof window.openPage === 'function') window.openPage('page-call-log');
    window.__momoCallLogVisible = true;
    setTimeout(function() { window.refreshCallLog(); }, 120);
  };

  window.callLogBack = function() {
    if (typeof window.openPage === 'function') window.openPage(window.__callLogBackPage || 'page-api');
  };

  window.openStoryTokenConsole = function() {
    if (typeof window.openCallLog === 'function') window.openCallLog('page-story-setting', 'story');
  };

  function renderBucket(model, bucket, maxTokens) {
    const pct = maxTokens > 0 ? Math.max(2, Math.round((bucket.tt / maxTokens) * 100)) : 2;
    return '<div style="margin-bottom:8px;">' +
      '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--color-text-primary);margin-bottom:4px;gap:8px;">' +
        '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + model + '</span>' +
        '<span style="color:var(--color-text-secondary);flex-shrink:0;">' + bucket.calls + ' 次 · ' + fmtNum(bucket.tt) + ' tokens' + (bucket.fail ? ' · ' + bucket.fail + ' 失败' : '') + '</span>' +
      '</div>' +
      '<div style="height:5px;border-radius:999px;background:rgba(148,163,184,0.16);overflow:hidden;">' +
        '<div style="height:5px;width:' + pct + '%;border-radius:999px;background:#a78bfa;"></div>' +
      '</div>' +
    '</div>';
  }

  window.refreshTokenConsole = function() {
    const card = document.getElementById('token-console-card');
    if (!card) return;
    window.__momoTokenConsoleVisible = true;

    const agg = loadAgg();
    const today = agg.byDay[todayKey()] || emptyBucket();
    const callsEl = textOf('token-today-calls');
    const tokensEl = textOf('token-today-tokens');
    const failEl = textOf('token-today-fail');
    const avgEl = textOf('token-today-avg');
    if (callsEl) callsEl.textContent = fmtNum(today.calls);
    if (tokensEl) tokensEl.textContent = today.exact ? fmtNum(today.tt) : (today.calls ? '未返回' : '0');
    if (failEl) failEl.textContent = fmtNum(today.fail);
    if (avgEl) avgEl.textContent = today.calls ? Math.round(today.ms / today.calls) + 'ms' : '—';

    const totalEl = textOf('token-total-summary');
    if (totalEl) {
      totalEl.textContent = '累计 ' + fmtNum(agg.total.calls) + ' 次调用 · ' + fmtNum(agg.total.tt) + ' tokens · ' +
        (agg.total.calls ? Math.round(agg.total.ms / agg.total.calls) + 'ms 平均' : '暂无数据');
    }

    const cacheCard = document.getElementById('token-cache-card');
    if (cacheCard) {
      const bucket = today.calls ? today : agg.total;
      const label = today.calls ? '今日' : '累计';
      const labelEl = document.getElementById('token-cache-label');
      const rateEl = document.getElementById('token-cache-rate');
      const barEl = document.getElementById('token-cache-bar');
      const detailEl = document.getElementById('token-cache-detail');
      if (labelEl) labelEl.textContent = '缓存命中 · ' + label;
      if (!bucket.calls) {
        if (rateEl) rateEl.textContent = '—';
        if (barEl) barEl.style.width = '0%';
        if (detailEl) detailEl.textContent = '今天还没有调用';
      } else if (!bucket.cacheCalls) {
        if (rateEl) rateEl.textContent = '—';
        if (barEl) barEl.style.width = '0%';
        if (detailEl) detailEl.textContent = '接口没回传缓存字段，不等于没命中';
      } else {
        const cacheRate = bucket.cachePt ? Math.round(((bucket.cr || 0) / bucket.cachePt) * 100) : null;
        if (rateEl) rateEl.textContent = cacheRate === null ? '—' : cacheRate + '%';
        if (barEl) barEl.style.width = (cacheRate === null ? 0 : Math.max(0, Math.min(100, cacheRate))) + '%';
        if (detailEl) {
          detailEl.textContent = label + '读 ' + fmtNum(bucket.cr) + ' / 可统计输入 ' + fmtNum(bucket.cachePt) +
            (bucket.cw ? ' · 写 ' + fmtNum(bucket.cw) : '') + ' · ' + bucket.cacheCalls + ' 次有回传';
        }
      }
    }

    const modelList = textOf('token-model-list');
    if (modelList) {
      const models = Object.keys(agg.byModel).sort(function(a, b) { return (agg.byModel[b].tt || 0) - (agg.byModel[a].tt || 0); });
      if (!models.length) {
        modelList.innerHTML = '<div style="font-size:11.5px;color:var(--color-text-secondary);padding:4px 0;">还没有调用记录。</div>';
      } else {
        const maxTokens = Math.max.apply(null, models.map(function(m) { return agg.byModel[m].tt || 0; }).concat([1]));
        modelList.innerHTML = models.slice(0, 6).map(function(m) { return renderBucket(m, agg.byModel[m], maxTokens); }).join('');
      }
    }

    const recentList = textOf('token-recent-list');
    if (recentList) {
      let log = loadJSON(LOG_KEY, []);
      if (!Array.isArray(log)) log = [];
      if (!log.length) {
        recentList.innerHTML = '<div style="font-size:11.5px;color:var(--color-text-secondary);padding:4px 0;">还没有调用记录。</div>';
      } else {
        recentList.innerHTML = log.slice(0, 8).map(function(item) {
          const stateColor = item.ok ? '#34d399' : '#f87171';
          const stateText = item.ok ? '成功' : (item.status === 0 ? '失败' : 'HTTP ' + item.status);
          return '<div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.10);">' +
            '<span style="color:var(--color-text-secondary);flex-shrink:0;">' + fmtTime(item.ts) + '</span>' +
            '<span style="color:var(--color-text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + (item.model || '未知模型') + '</span>' +
            '<span style="color:var(--color-text-secondary);flex-shrink:0;">' + (item.ms || 0) + 'ms</span>' +
            '<span style="color:' + stateColor + ';flex-shrink:0;">' + stateText + '</span>' +
          '</div>';
        }).join('');
      }
    }
  };

  window.clearTokenStats = function() {
    if (!confirm('确定清空用量统计吗？只删除统计数字，不影响任何聊天和数据。')) return;
    try { localStorage.removeItem(LOG_KEY); localStorage.removeItem(AGG_KEY); } catch (e) {}
    window.refreshTokenConsole();
    window.refreshCallLog();
  };

  // ===== 接口探测 =====
  function setProbeState(text, color) {
    const el = document.getElementById('token-probe-status');
    if (!el) return;
    el.style.display = '';
    el.style.color = color || 'var(--color-text-secondary)';
    el.textContent = text;
  }

  window.probeMainModel = async function() {
    const data = window.appData || {};
    const base = String(data.apiBase || '').trim().replace(/\/+$/, '');
    const key = String(data.apiKey || '').trim();
    const model = String(data.model || '').trim();
    if (!base || !key) { setProbeState('还没有填写 Base URL 或 API Key，先去上面填。', '#fbbf24'); return; }
    setProbeState('正在探测主模型…', 'var(--color-text-secondary)');
    const btn = document.getElementById('token-probe-btn');
    if (btn) { btn.disabled = true; btn.textContent = '探测中…'; }
    const started = Date.now();
    let ok = false;
    let detail = '';
    try {
      const res = await window.fetch(base + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
        body: JSON.stringify({ model: model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 1, temperature: 0 })
      });
      const ms = Date.now() - started;
      ok = res.ok;
      if (res.ok) {
        detail = '主模型「' + model + '」可用 · HTTP ' + res.status + ' · ' + ms + 'ms';
      } else {
        let body = '';
        try { body = (await res.text()).slice(0, 160); } catch (e) {}
        detail = '主模型返回 HTTP ' + res.status + ' · ' + ms + 'ms' + (body ? ' · ' + body : '');
      }
    } catch (err) {
      detail = '连不上 ' + base + '：' + (err && err.message ? err.message : err);
    }
    if (btn) { btn.disabled = false; btn.textContent = '测主模型'; }
    setProbeState(detail, ok ? '#34d399' : '#f87171');
  };

  window.probeLocalService = async function() {
    setProbeState('正在探测本机服务 3010…', 'var(--color-text-secondary)');
    const started = Date.now();
    try {
      const res = await originalFetch('http://127.0.0.1:3010/api/search/status', { method: 'GET' });
      const ms = Date.now() - started;
      let summary = 'HTTP ' + res.status;
      try {
        const json = await res.json();
        if (json && (json.ready === false || json.ok === false)) summary += ' · 未就绪';
        else summary += ' · 在线';
      } catch (e) {}
      setProbeState('本机服务 ' + summary + ' · ' + ms + 'ms', res.ok ? '#34d399' : '#f87171');
    } catch (err) {
      setProbeState('本机服务 3010 没响应（浏览器控制台 / 搜索 / 天气会不可用）：' + (err && err.message ? err.message : err), '#f87171');
    }
  };

  window.__momoTokenConsoleVisible = false;

  // 卡片进入视口时自动刷新一次，离开则停止实时刷新
  function watchVisibility() {
    const card = document.getElementById('token-console-card');
    if (!card) return false;
    if (window.IntersectionObserver) {
      const observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          window.__momoTokenConsoleVisible = !!entry.isIntersecting;
          if (entry.isIntersecting) window.refreshTokenConsole();
        });
      }, { threshold: 0.08 });
      observer.observe(card);
    }
    return true;
  }

  function watchCallLogVisibility() {
    const page = document.getElementById('page-call-log');
    if (!page) return false;
    ensureCallLogStyle();
    if (window.MutationObserver) {
      const observer = new MutationObserver(function() {
        if (page.classList.contains('active')) window.refreshCallLog();
      });
      observer.observe(page, { attributes: true, attributeFilter: ['class'] });
    }
    return true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      watchVisibility();
      watchCallLogVisibility();
    });
  } else {
    watchVisibility();
    watchCallLogVisibility();
  }
})();
