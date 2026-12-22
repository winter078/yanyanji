// 中转站余额代理：浏览器不让跨域问别的站，所以把 Base URL + Key 丢进来，这里去问。
// 优先走 OpenAI 兼容的 billing 接口（one-api / new-api 系中转站普遍实现了这两条）：
//   GET {base}/v1/dashboard/billing/subscription  -> hard_limit_usd（总额）
//   GET {base}/v1/dashboard/billing/usage?start_date&end_date -> total_usage（美分）
// Key 只在这次请求里转发，不写日志、不落库。

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, must-revalidate',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS, DELETE',
    },
  });
}

function ymd(d) {
  const p = (n) => (n < 10 ? '0' : '') + n;
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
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
    return { status: res.status, data, text: text.slice(0, 300) };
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
      'Access-Control-Allow-Methods': 'POST, OPTIONS, DELETE',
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

  const now = new Date();
  const today = ymd(now);
  const tomorrow = ymd(new Date(now.getTime() + 24 * 3600 * 1000));

  let sub;
  try {
    sub = await getJson(base + '/v1/dashboard/billing/subscription', apiKey, 12000);
  } catch (e) {
    return jsonResponse({ error: '连不上这个站，检查地址或网络' }, 502);
  }
  if (sub.status === 401 || sub.status === 403) return jsonResponse({ error: 'Key 不对，或者这个 Key 没有查余额的权限' }, 200);
  if (sub.status === 404) return jsonResponse({ error: '这个站没开放余额接口（没有 /v1/dashboard/billing）' }, 200);
  if (sub.status !== 200 || !sub.data || typeof sub.data !== 'object') {
    return jsonResponse({ error: '余额接口返回异常（HTTP ' + sub.status + '）' }, 200);
  }

  const d = sub.data;
  const num = (v) => {
    const n = Number(v);
    return isFinite(n) ? n : null;
  };
  const totalUsd = num(d.hard_limit_usd) != null ? num(d.hard_limit_usd)
    : (num(d.system_hard_limit_usd) != null ? num(d.system_hard_limit_usd) : null);
  const unlimited = !!(d.unlimited || (totalUsd != null && totalUsd >= 1e7));

  let usedUsd = null;
  let todayUsd = null;
  try {
    const life = await getJson(base + '/v1/dashboard/billing/usage?start_date=2020-01-01&end_date=' + tomorrow, apiKey, 12000);
    if (life.status === 200 && life.data && typeof life.data === 'object') {
      const cents = num(life.data.total_usage);
      if (cents != null) usedUsd = Math.round(cents) / 100;
    }
  } catch (e) {}
  try {
    const t = await getJson(base + '/v1/dashboard/billing/usage?start_date=' + today + '&end_date=' + tomorrow, apiKey, 12000);
    if (t.status === 200 && t.data && typeof t.data === 'object') {
      const cents = num(t.data.total_usage);
      if (cents != null) todayUsd = Math.round(cents) / 100;
    }
  } catch (e) {}

  let remainUsd = null;
  if (!unlimited && totalUsd != null && usedUsd != null) {
    remainUsd = Math.max(0, Math.round((totalUsd - usedUsd) * 100) / 100);
  }

  return jsonResponse({
    ok: true,
    baseUrl: base,
    totalUsd,
    usedUsd,
    remainUsd,
    todayUsd,
    unlimited,
    currency: 'USD',
    checkedAt: new Date().toISOString(),
  });
}
