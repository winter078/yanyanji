// 中转站后台日志：读 new-api / one-api 的后台调用日志，用来回答「最晚几点还在调 API」「哪个模型最花钱」。
// 余额与用量接口给不了调用时刻，只有后台日志有，所以要用户自己的后台登录凭证（Cookie 或访问令牌）。
// 凭证只在这一个请求里转发，不落库、不写日志。
// POST { baseUrl, cookie?, token?, userId?, pageSize?, pages?, fromTs?, toTs? }
//   cookie: 直接贴 `session=...` 或整条 Cookie
//   token : 站点「系统访问令牌」，配合 userId 走 New-Api-User 头
//   fromTs / toTs: 秒级时间戳，可用来只看一段时间
// 返回 { ok, endpoint, total, entries:[{t(ms), model, quota, pt, ct}], note }

const DEFAULT_PAGE_SIZE = 100;
const MAX_PAGES = 10;
const TIMEOUT_MS = 10000;
const CONCURRENCY = 3;

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, must-revalidate',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
  });
}

function normalizeBase(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  s = s.replace(/\/+$/, '');
  s = s.replace(/\/v1$/i, '');
  return s;
}

function authHeaders(body) {
  const h = { Accept: 'application/json' };
  const cookie = String(body.cookie || '').trim();
  const token = String(body.token || '').trim();
  const userId = String(body.userId || '').trim();
  if (cookie) {
    h.Cookie = /(^|;\s*)[^=]+=/.test(cookie) ? cookie : 'session=' + cookie;
  }
  if (token) {
    h.Authorization = 'Bearer ' + token;
    if (userId) h['New-Api-User'] = userId;
    // one-api 的老后台接受这两个自定义头
    if (userId) h['User-Id'] = userId;
  }
  return h;
}

async function getJson(url, headers, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { method: 'GET', headers, signal: ctrl.signal, redirect: 'follow' });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) {}
    return { status: res.status, data, text };
  } finally {
    clearTimeout(timer);
  }
}

// 把不同版本的返回结构拍平成数组
function pickItems(data) {
  if (!data) return null;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  const d = data.data;
  if (d && typeof d === 'object') {
    if (Array.isArray(d.items)) return d.items;
    if (Array.isArray(d.data)) return d.data;
    if (Array.isArray(d.logs)) return d.logs;
  }
  if (Array.isArray(data.items)) return data.items;
  if (Array.isArray(data.logs)) return data.logs;
  return null;
}

function pickTotal(data) {
  const d = (data && data.data) || data || {};
  const t = Number(d.total || d.count || 0);
  return isFinite(t) ? t : 0;
}

function toEntry(it) {
  if (!it || typeof it !== 'object') return null;
  let t = Number(it.created_at || it.createdAt || it.time || it.timestamp || 0);
  if (!isFinite(t) || !t) return null;
  if (t < 1e12) t = t * 1000; // 秒 → 毫秒
  const model = String(it.model_name || it.model || it.modelName || '').trim();
  const quota = Number(it.quota || 0) || 0;
  const pt = Number(it.prompt_tokens || it.promptTokens || 0) || 0;
  const ct = Number(it.completion_tokens || it.completionTokens || 0) || 0;
  return { t, model, quota, pt, ct };
}

async function fetchPage(base, path, headers, page, pageSize, fromTs, toTs) {
  let url = base + path + '?p=' + page + '&page_size=' + pageSize;
  if (fromTs) url += '&start_timestamp=' + fromTs;
  if (toTs) url += '&end_timestamp=' + toTs;
  const r = await getJson(url, headers, TIMEOUT_MS);
  return r;
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
  });
}

export async function onRequestPost({ request }) {
  let body = null;
  try { body = await request.json(); } catch (e) {}
  if (!body || typeof body !== 'object') return jsonResponse({ error: '请求格式不对' }, 400);

  const base = normalizeBase(body.baseUrl);
  if (!base) return jsonResponse({ error: '还没填中转站地址' }, 400);
  if (!/^https?:\/\/[^\s]+$/i.test(base)) return jsonResponse({ error: '地址格式看着不对' }, 400);

  const cookie = String(body.cookie || '').trim();
  const token = String(body.token || '').trim();
  if (!cookie && !token) return jsonResponse({ error: '还没填后台凭证（Cookie 或访问令牌）' }, 400);

  const pageSize = Math.min(200, Math.max(20, Number(body.pageSize) || DEFAULT_PAGE_SIZE));
  const pages = Math.min(MAX_PAGES, Math.max(1, Number(body.pages) || 3));
  const fromTs = Number(body.fromTs) || 0;
  const toTs = Number(body.toTs) || 0;

  const headers = authHeaders(body);
  const candidates = ['/api/log/token', '/api/log/self'];

  let endpoint = '';
  let first = null;
  let authFailed = false;
  let notFound = 0;

  for (const path of candidates) {
    const r = await fetchPage(base, path, headers, 0, pageSize, fromTs, toTs);
    if (r.status === 401 || r.status === 403) { authFailed = true; notFound++; continue; }
    if (r.status === 404) { notFound++; continue; }
    const items = pickItems(r.data);
    if (items) { endpoint = path; first = r; break; }
    if (r.data && (r.data.success === false || r.data.message)) {
      // 后台明确回了业务错误，直接把话说清楚
      return jsonResponse({ error: '后台回了：' + String(r.data.message || '没给数据').slice(0, 120) }, 200);
    }
    notFound++;
  }

  if (!endpoint) {
    if (authFailed) return jsonResponse({ error: '后台凭证失效了，重新贴一次 Cookie 或令牌' }, 200);
    if (notFound >= candidates.length) return jsonResponse({ error: '这个站的日志接口没开放（没有 /api/log/token）' }, 200);
    return jsonResponse({ error: '没读到日志，检查下地址对不对' }, 200);
  }

  const entries = [];
  const total0 = pickTotal(first.data);
  const firstItems = pickItems(first.data) || [];
  firstItems.forEach((it) => { const e = toEntry(it); if (e) entries.push(e); });

  const pageCount = Math.min(pages, Math.max(1, Math.ceil((total0 || firstItems.length) / pageSize)));
  let cursor = 1;
  const extra = [];
  while (cursor < pageCount) { extra.push(cursor++); }

  let i = 0;
  async function worker() {
    while (i < extra.length) {
      const p = extra[i++];
      const r = await fetchPage(base, endpoint, headers, p, pageSize, fromTs, toTs);
      const items = pickItems(r.data) || [];
      items.forEach((it) => { const e = toEntry(it); if (e) entries.push(e); });
    }
  }
  const workers = [];
  for (let k = 0; k < Math.min(CONCURRENCY, extra.length); k++) workers.push(worker());
  await Promise.all(workers);

  // 去重（同一秒同模型同额度视为同一条）+ 倒序
  const seen = new Set();
  const uniq = [];
  for (const e of entries) {
    const key = e.t + '|' + e.model + '|' + e.quota;
    if (seen.has(key)) continue;
    seen.add(key);
    uniq.push(e);
  }
  uniq.sort((a, b) => b.t - a.t);

  let note = '';
  if (total0 > uniq.length) note = '后台一共 ' + total0 + ' 条，这次只取了最近 ' + uniq.length + ' 条';

  return jsonResponse({ ok: true, endpoint, total: total0 || uniq.length, entries: uniq, note });
}
