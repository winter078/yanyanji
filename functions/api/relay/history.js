// 中转站消耗历史：按天回查 /v1/dashboard/billing/usage，把每天的消耗拿回来。
// 余额接口只有「今天」和「累计」，历史要靠区间查询逐日问一次，所以这个代理专门干这件事。
// POST { baseUrl, apiKey, from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' }  → from 含、to 不含，单次最多 31 天。
// Key 只在这次请求里转发，不写日志、不落库。

const MAX_DAYS = 31;
const CONCURRENCY = 4;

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

function ymd(d) {
  const p = (n) => (n < 10 ? '0' : '') + n;
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
}

function parseYmd(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return isNaN(d.getTime()) ? null : d;
}

function normalizeBase(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  s = s.replace(/\/+$/, '');
  s = s.replace(/\/v1$/i, '');
  return s;
}

async function getJson(url, apiKey, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: 'Bearer ' + apiKey, Accept: 'application/json' },
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) {}
    return { status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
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
  const apiKey = String(body.apiKey || '').trim();
  if (!base) return jsonResponse({ error: '还没填中转站地址' }, 400);
  if (!apiKey) return jsonResponse({ error: '还没填 Key' }, 400);
  if (!/^https?:\/\/[^\s]+$/i.test(base)) return jsonResponse({ error: '地址格式看着不对' }, 400);

  const fromDate = parseYmd(body.from);
  const toDate = parseYmd(body.to);
  if (!fromDate || !toDate) return jsonResponse({ error: '日期格式不对' }, 400);
  const spanDays = Math.round((toDate.getTime() - fromDate.getTime()) / 86400000);
  if (spanDays <= 0) return jsonResponse({ error: '结束日期要在开始日期之后' }, 400);
  if (spanDays > MAX_DAYS) return jsonResponse({ error: '一次最多查 ' + MAX_DAYS + ' 天' }, 400);

  const dates = [];
  for (let i = 0; i < spanDays; i++) {
    dates.push(new Date(fromDate.getTime() + i * 86400000));
  }

  const days = [];
  let failed = 0;
  let authFailed = false;
  let noApi = false;

  let cursor = 0;
  async function worker() {
    while (cursor < dates.length) {
      const idx = cursor++;
      const d = dates[idx];
      const next = new Date(d.getTime() + 86400000);
      const url = base + '/v1/dashboard/billing/usage?start_date=' + ymd(d) + '&end_date=' + ymd(next);
      try {
        const r = await getJson(url, apiKey, 8000);
        if (r.status === 401 || r.status === 403) { authFailed = true; failed++; }
        else if (r.status === 404) { noApi = true; failed++; }
        else if (r.status === 200 && r.data && typeof r.data === 'object') {
          const cents = Number(r.data.total_usage);
          days.push({ d: ymd(d), usd: isFinite(cents) ? Math.round(cents) / 100 : null });
        } else {
          failed++;
        }
      } catch (e) {
        failed++;
      }
    }
  }

  const workers = [];
  for (let i = 0; i < CONCURRENCY; i++) workers.push(worker());
  await Promise.all(workers);

  if (authFailed && !days.length) {
    return jsonResponse({ error: 'Key 不对，或者这个 Key 没有查用量的权限' }, 200);
  }
  if (noApi && !days.length) {
    return jsonResponse({ error: '这个站没开放用量接口（没有 /v1/dashboard/billing）' }, 200);
  }

  days.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  return jsonResponse({ ok: true, from: ymd(fromDate), to: ymd(toDate), days, failed });
}
