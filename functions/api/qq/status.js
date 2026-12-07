import {
  json,
  kvOf,
  getAuthToken,
  readTokenRecord,
  readSession,
  bindKey,
  packKey,
  maskOpenid
} from '../../_lib/qq.js';

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: json(200, {}, request).headers });
  }
  const kv = kvOf(env);
  if (!kv) return json(500, { error: 'missing_kv' }, request);

  const token = getAuthToken(request);
  if (!token) return json(401, { error: 'missing_token' }, request);
  const record = await readTokenRecord(kv, token);
  if (!record) return json(404, { error: 'unknown_token' }, request);

  let bound = false;
  let binding = null;
  let session = null;
  const pack = await kv.get(packKey(record.charId), 'json');
  if (record.openid) {
    const current = await kv.get(await bindKey(record.openid), 'json');
    if (current && current.tokenHash === record.hash) {
      binding = current;
      bound = true;
      session = await readSession(kv, record.openid);
    }
  }

  const recent = session && Array.isArray(session.turns)
    ? session.turns.filter(m => m && m.role && m.content).slice(-8).map(m => ({
        role: m.role,
        content: String(m.content || '').slice(0, 300),
        time: m.time || ''
      }))
    : [];

  return json(200, {
    ok: true,
    charId: record.charId,
    charName: record.charName,
    bound,
    openidMask: record.openid ? maskOpenid(record.openid) : '',
    boundAt: record.boundAt || null,
    lastAt: (session && session.lastAt) || record.lastAt || null,
    worldbookCount: pack && Array.isArray(pack.worldbook) ? pack.worldbook.length : 0,
    memoryCount: pack && Array.isArray(pack.memories) ? pack.memories.length : 0,
    recent
  }, request);
}

export async function onRequestGet(context) {
  return onRequest(context);
}

export async function onRequestPost(context) {
  return onRequest(context);
}
