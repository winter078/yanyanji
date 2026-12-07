import {
  json,
  kvOf,
  clean,
  verifyQQSignature,
  signQQValidation,
  bindKey,
  sessionKey,
  codeKey,
  tokenKey,
  eventKey,
  packKey,
  readPack,
  readSession,
  writeSession,
  sendReply,
  callLLM,
  sanitizeReply,
  sha256Hex
} from '../../_lib/qq.js';

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, request);
  if (!env.QQ_APP_SECRET) return json(503, { error: 'missing_qq_secret' }, request);

  const raw = await request.text();
  if (!raw) return json(400, { error: 'empty_body' }, request);

  const valid = await verifyQQSignature(request, raw, env.QQ_APP_SECRET);
  if (!valid) return json(401, { error: 'bad_signature' }, request);

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (e) {
    return json(400, { error: 'bad_json' }, request);
  }

  if (payload.op === 13) {
    const d = payload.d || {};
    const signature = await signQQValidation(d.event_ts, d.plain_token, env.QQ_APP_SECRET);
    return json(200, { plain_token: d.plain_token, signature }, request);
  }

  if (payload.op !== 0) return json(200, { op: 12 }, request);
  if (payload.t !== 'C2C_MESSAGE_CREATE') return json(200, { op: 12 }, request);

  const d = payload.d || {};
  const openid = clean(d.author && d.author.user_openid, 200);
  const msgId = clean(d.id, 200);
  const content = clean(d.content, 2000);
  if (!openid || !msgId || !content) return json(200, { op: 12 }, request);

  const kv = kvOf(env);
  if (!kv) return json(500, { error: 'missing_kv' }, request);

  const work = async () => {
    const seen = await kv.get(eventKey(msgId));
    if (seen) return;
    await kv.put(eventKey(msgId), '1', { expirationTtl: 600 });
    await handleMessage({ env, kv, openid, msgId, content });
  };

  if (typeof context.waitUntil === 'function') {
    context.waitUntil(work().catch(() => {}));
  } else {
    work().catch(() => {});
  }

  return json(200, { op: 12 }, request);
}

async function handleMessage(ctx) {
  const { env, kv, openid, msgId, content } = ctx;
  const text = content.replace(/^\/+/, '').trim();

  const bindMatch = text.match(/^(?:绑定|綁定|bind|绑定码)\s*([0-9]{6})$/i);
  if (bindMatch) {
    await handleBind(ctx, bindMatch[1]);
    return;
  }

  if (/^(?:解绑|解除绑定|unbind)$/i.test(text)) {
    await handleUnbind(ctx);
    return;
  }

  if (/^(?:帮助|help|菜单)$/i.test(text)) {
    await safeSend(env, kv, openid, msgId,
      '在 QQ 里直接发消息就能聊。绑定：在小手机「设置 → QQ 接入」生成 6 位码，再发「绑定 123456」。解绑：发「解绑」。');
    return;
  }

  const bind = await kv.get(await bindKey(openid), 'json');
  if (!bind) {
    await safeSend(env, kv, openid, msgId,
      '我还没接上角色。先在小手机「设置 → QQ 接入」生成 6 位绑定码，再发「绑定 123456」。');
    return;
  }

  if (/^(?:状态|status)$/i.test(text)) {
    await safeSend(env, kv, openid, msgId, '已经连着 ' + clean(bind.charName, 40) + '。直接发消息就能聊。');
    return;
  }

  const pack = await readPack(kv, bind.charId);
  if (!pack) {
    await safeSend(env, kv, openid, msgId, '角色包丢了，回小手机重新生成一次绑定码。');
    return;
  }

  const session = await readSession(kv, openid);
  const turns = session && Array.isArray(session.turns) ? session.turns : [];
  let answer = '';
  try {
    const result = await callLLM(env, kv, bind.charId, pack, turns, text);
    answer = sanitizeReply(result.text) || '我在。';
  } catch (e) {
    answer = '我这边刚刚断了一下，再发一次好不好。';
  }

  await writeSession(kv, openid, turns.concat([
    { id: 'u:' + msgId, source: 'qq', role: 'user', content: text.slice(0, 1200), time: new Date().toISOString(), ts: Date.now() },
    { id: 'a:' + msgId, source: 'qq', role: 'assistant', content: answer.slice(0, 1200), time: new Date().toISOString(), ts: Date.now() }
  ]), { charId: bind.charId });

  await safeSend(env, kv, openid, msgId, answer);
}

async function handleBind(ctx, code) {
  const { env, kv, openid, msgId } = ctx;
  const failKey = 'qq:bindfail:' + await sha256Hex(openid);
  const fails = Number(await kv.get(failKey) || 0);
  if (fails >= 5) {
    await safeSend(env, kv, openid, msgId, '试太多次了，过十分钟再试。');
    return;
  }

  const record = await kv.get(codeKey(code), 'json');
  if (!record) {
    await kv.put(failKey, String(fails + 1), { expirationTtl: 600 });
    await safeSend(env, kv, openid, msgId, '绑定码不对，或者已经过期了。回小手机重新生成一个。');
    return;
  }

  const pack = await readPack(kv, record.charId);
  if (!pack) {
    await safeSend(env, kv, openid, msgId, '角色包没了，回小手机重新生成一次绑定码。');
    return;
  }

  const now = Date.now();
  await kv.put(await bindKey(openid), JSON.stringify({
    charId: record.charId,
    charName: record.charName,
    tokenHash: record.tokenHash,
    openid,
    createdAt: now,
    boundAt: now,
    lastAt: null
  }), { expirationTtl: 60 * 60 * 24 * 30 });
  await kv.delete(codeKey(code));
  await kv.delete(failKey);

  const tokenRecord = await kv.get(tokenKey(record.tokenHash), 'json');
  if (tokenRecord) {
    tokenRecord.openid = openid;
    tokenRecord.boundAt = now;
    tokenRecord.lastAt = null;
    await kv.put(tokenKey(record.tokenHash), JSON.stringify(tokenRecord), { expirationTtl: 60 * 60 * 24 * 30 });
  }

  const seeded = [];
  (Array.isArray(pack.recent) ? pack.recent : []).slice(-12).forEach((m, i) => {
    if (m && (m.role === 'user' || m.role === 'assistant') && m.content) {
      seeded.push({
        id: 'seed:' + record.charId + ':' + i,
        source: 'seed',
        role: m.role,
        content: String(m.content).slice(0, 1200),
        time: m.time || ''
      });
    }
  });
  await writeSession(kv, openid, seeded, { charId: record.charId });

  await safeSend(env, kv, openid, msgId,
    '绑好了。以后在 QQ 上也能找到我。直接发消息就行，发「解绑」可以断开。');
}

async function handleUnbind(ctx) {
  const { env, kv, openid, msgId } = ctx;
  const bind = await kv.get(await bindKey(openid), 'json');
  if (!bind) {
    await safeSend(env, kv, openid, msgId, '现在还没有绑定角色。');
    return;
  }
  await kv.delete(await bindKey(openid));
  await kv.delete(await sessionKey(openid));
  const tokenRecord = await kv.get(tokenKey(bind.tokenHash), 'json');
  if (tokenRecord) {
    tokenRecord.openid = null;
    tokenRecord.boundAt = null;
    tokenRecord.lastAt = null;
    await kv.put(tokenKey(bind.tokenHash), JSON.stringify(tokenRecord), { expirationTtl: 60 * 60 * 24 * 30 });
  }
  await safeSend(env, kv, openid, msgId, '好，QQ 这边先断开。想再接的时候，回小手机生成新的绑定码。');
}

async function safeSend(env, kv, openid, msgId, text) {
  try {
    await sendReply(env, kv, openid, msgId, text);
  } catch (e) {
    // QQ 发送失败时不再二次报错，避免 webhook 反复重试。
  }
}

export async function onRequestPost(context) {
  return onRequest(context);
}

// 让打包器保留 packKey 的引用，后续做 QQ 记忆写回时直接用。
void packKey;
