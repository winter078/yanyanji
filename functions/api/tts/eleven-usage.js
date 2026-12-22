// ElevenLabs 额度代理：浏览器把本地存的 Key 丢进来，这里换成 xi-api-key 头去问订阅用量。
// 只回传额度相关字段（套餐、已用字符、总额、重置时间），不回传邮箱、账号等任何身份信息。
const SUBSCRIPTION_URL = 'https://api.elevenlabs.io/v1/user/subscription';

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

function upstreamMessage(status, data) {
  if (status === 401) return 'ElevenLabs API Key 不对或已失效';
  const detail = data && data.detail;
  let msg = '';
  if (typeof detail === 'string') msg = detail;
  else if (detail && typeof detail === 'object') msg = detail.message || detail.status || '';
  if (!msg && data) msg = data.message || (data.error && (data.error.message || data.error.code)) || '';
  if (msg) return String(msg).slice(0, 180);
  if (status === 401) return 'ElevenLabs API Key 不对或已失效';
  if (status === 403) return '这个 Key 没有查看用量的权限';
  if (status === 429) return '请求太频繁，等一下再刷新';
  if (status >= 500) return 'ElevenLabs 服务暂时不可用';
  return 'ElevenLabs 返回 ' + status;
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

  const apiKey = String(body.apiKey || '').trim();
  if (!apiKey) return jsonResponse({ error: '还没填 ElevenLabs API Key' }, 400);

  let res;
  try {
    res = await fetch(SUBSCRIPTION_URL, {
      method: 'GET',
      headers: { 'xi-api-key': apiKey, Accept: 'application/json' },
    });
  } catch (e) {
    return jsonResponse({ error: '连不上 ElevenLabs，稍后再试' }, 502);
  }

  let data = null;
  try { data = await res.json(); } catch (e) {}

  if (!res.ok) {
    return jsonResponse({ error: upstreamMessage(res.status, data) }, res.status === 429 ? 429 : 502);
  }

  const used = Number(data && data.character_count);
  const limit = Number(data && data.character_limit);
  const resetUnix = Number(data && data.next_character_count_reset_unix);
  if (!isFinite(used) || !isFinite(limit) || limit <= 0) {
    return jsonResponse({ error: 'ElevenLabs 没返回额度字段，可能这个 Key 权限有限' }, 502);
  }

  return jsonResponse({
    tier: String((data && data.tier) || 'unknown'),
    status: String((data && data.status) || ''),
    characterCount: used,
    characterLimit: limit,
    remaining: Math.max(0, limit - used),
    remainingPercent: Math.round((Math.max(0, limit - used) / limit) * 1000) / 10,
    resetAt: isFinite(resetUnix) && resetUnix > 0 ? new Date(resetUnix * 1000).toISOString() : '',
    checkedAt: new Date().toISOString(),
  });
}
