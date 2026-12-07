import {
  json,
  clean,
  kvOf,
  packTooLarge,
  encryptText,
  findUniqueCode,
  randomToken,
  sha256Hex,
  packKey,
  llmKey,
  tokenKey,
  codeKey,
  packTtl,
  sanitizeTurns,
  sanitizeWorldbook,
  sanitizeMemories,
  validateLLMBase
} from '../../_lib/qq.js';

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: json(200, {}, request).headers });
  }
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, request);

  const kv = kvOf(env);
  if (!kv) return json(500, { error: 'missing_kv' }, request);
  if (!env.QQ_APP_SECRET) return json(503, { error: 'missing_qq_secret' }, request);

  const raw = await request.text();
  if (!raw || packTooLarge(raw)) return json(413, { error: 'pack_too_large' }, request);
  let body;
  try {
    body = JSON.parse(raw);
  } catch (e) {
    return json(400, { error: 'bad_json' }, request);
  }

  const charId = clean(body.charId, 64);
  const charName = clean(body.charName || (body.pack && body.pack.charName), 40);
  if (!charId || !charName) return json(400, { error: 'missing_char' }, request);

  const srcPack = body.pack && typeof body.pack === 'object' ? body.pack : {};
  const worldbook = sanitizeWorldbook(srcPack.worldbook);
  const memories = sanitizeMemories(srcPack.memories);
  const pack = {
    charId,
    charName,
    charTag: clean(srcPack.charTag, 30),
    charIntro: clean(srcPack.charIntro, 1200),
    charPrompt: clean(srcPack.charPrompt, 5000),
    longProfile: clean(srcPack.longProfile, 900),
    userName: clean(srcPack.userName, 40) || '你',
    userRemark: clean(srcPack.userRemark, 30),
    aiAware: !!srcPack.aiAware,
    worldbook,
    memories,
    recent: sanitizeTurns(srcPack.recent),
    updatedAt: Date.now()
  };
  if (!pack.charPrompt && !pack.charIntro) return json(400, { error: 'empty_char_pack' }, request);

  const llm = body.llm && typeof body.llm === 'object' ? body.llm : {};
  const llmBase = validateLLMBase(llm.base);
  const llmKeyValue = clean(llm.key, 2000);
  const llmModel = clean(llm.model, 120) || 'deepseek-chat';
  if (!llmBase || !llmKeyValue) return json(400, { error: 'missing_llm_config' }, request);

  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const code = await findUniqueCode(kv);
  const encryptedLLM = await encryptText(JSON.stringify({
    base: llmBase,
    key: llmKeyValue,
    model: llmModel
  }), env.QQ_APP_SECRET);

  const now = Date.now();
  await kv.put(packKey(charId), JSON.stringify(pack), { expirationTtl: packTtl() });
  await kv.put(llmKey(charId), JSON.stringify(encryptedLLM), { expirationTtl: packTtl() });
  await kv.put(tokenKey(tokenHash), JSON.stringify({
    charId,
    charName,
    createdAt: now,
    openid: null,
    boundAt: null,
    lastAt: null
  }), { expirationTtl: 60 * 60 * 24 * 30 });
  await kv.put(codeKey(code), JSON.stringify({
    charId,
    charName,
    tokenHash,
    createdAt: now
  }), { expirationTtl: 600 });

  return json(200, {
    ok: true,
    code,
    expiresIn: 600,
    token,
    charId,
    charName,
    llmModel,
    worldbookCount: worldbook.length,
    memoryCount: memories.length,
    note: '把绑定码发到 QQ 机器人私聊，格式：绑定 123456'
  }, request);
}

export async function onRequestOptions(context) {
  return onRequest(context);
}

export async function onRequestPost(context) {
  return onRequest(context);
}
