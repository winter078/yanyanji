import {
  json,
  kvOf,
  getAuthToken,
  readTokenRecord,
  readSession,
  bindKey,
  clean
} from '../../_lib/qq.js';

function turnId(turn, charId, index) {
  const id = clean(turn && turn.id, 180);
  if (id) return id;
  return 'old:' + charId + ':' + index + ':' + clean(turn && turn.time, 40);
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: json(200, {}, request).headers });
  }
  if (request.method !== 'GET' && request.method !== 'POST') {
    return json(405, { error: 'method_not_allowed' }, request);
  }

  const kv = kvOf(env);
  if (!kv) return json(500, { error: 'missing_kv' }, request);

  const token = getAuthToken(request);
  if (!token) return json(401, { error: 'missing_token' }, request);
  const record = await readTokenRecord(kv, token);
  if (!record) return json(404, { error: 'unknown_token' }, request);

  if (!record.openid) {
    return json(200, { ok: true, bound: false, charId: record.charId, charName: record.charName, turns: [] }, request);
  }
  const current = await kv.get(await bindKey(record.openid), 'json');
  if (!current || current.tokenHash !== record.hash) {
    return json(200, { ok: true, bound: false, charId: record.charId, charName: record.charName, turns: [] }, request);
  }

  const session = await readSession(kv, record.openid);
  const turns = session && Array.isArray(session.turns) ? session.turns : [];
  const out = turns
    .filter(m => m && m.source !== 'seed' && (m.role === 'user' || m.role === 'assistant') && clean(m.content, 1200))
    .map((m, i) => ({
      id: turnId(m, record.charId, i),
      role: m.role,
      content: clean(m.content, 1200),
      time: clean(m.time, 50),
      ts: Number(m.ts) || 0
    }));

  return json(200, {
    ok: true,
    bound: true,
    charId: record.charId,
    charName: record.charName,
    turns: out
  }, request);
}

export async function onRequestGet(context) {
  return onRequest(context);
}

export async function onRequestPost(context) {
  return onRequest(context);
}
