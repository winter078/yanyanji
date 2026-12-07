import {
  json,
  kvOf,
  getAuthToken,
  readTokenRecord,
  writeTokenRecord,
  bindKey,
  sessionKey
} from '../../_lib/qq.js';

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: json(200, {}, request).headers });
  }
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, request);

  const kv = kvOf(env);
  if (!kv) return json(500, { error: 'missing_kv' }, request);
  const token = getAuthToken(request);
  if (!token) return json(401, { error: 'missing_token' }, request);
  const record = await readTokenRecord(kv, token);
  if (!record) return json(404, { error: 'unknown_token' }, request);

  if (record.openid) {
    const binding = await kv.get(await bindKey(record.openid), 'json');
    if (binding && binding.tokenHash === record.hash) {
      await kv.delete(await bindKey(record.openid));
      await kv.delete(await sessionKey(record.openid));
    }
  }
  record.openid = null;
  record.boundAt = null;
  record.lastAt = null;
  await writeTokenRecord(kv, record);

  return json(200, { ok: true, unbound: true, charName: record.charName }, request);
}

export async function onRequestPost(context) {
  return onRequest(context);
}
