/* QQ 官方机器人中继公共库：签名、KV 存取、模型调用、发消息。
   这个文件不直接对外暴露路由，只给 functions/api/qq/* 用。 */

const QQ_API = 'https://api.bot.qq.com';
const KV_PREFIX = 'qq:';
const TOKEN_TTL = 60 * 60 * 24 * 30;
const PACK_TTL = 60 * 60 * 24 * 30;
const SESSION_TTL = 60 * 60 * 24 * 7;
const MAX_PACK_BYTES = 240 * 1024;
const ED25519_PKCS8_PREFIX = new Uint8Array([
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b,
  0x65, 0x70, 0x04, 0x22, 0x04, 0x20
]);

const keyCache = new Map();

export function json(status, data, request) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  };
  const cors = corsHeaders(request);
  if (cors) Object.assign(headers, cors);
  return new Response(JSON.stringify(data), { status, headers });
}

export function corsHeaders(request) {
  const origin = request && request.headers ? request.headers.get('Origin') : '';
  if (!origin) return null;
  const allowed =
    origin === 'https://momo-phone.pages.dev' ||
    origin === 'https://momo-phone.pages.dev/phone' ||
    origin === 'http://127.0.0.1:8777' ||
    origin === 'http://localhost:8777' ||
    origin.startsWith('http://127.0.0.1:') ||
    origin.startsWith('http://localhost:');
  if (!allowed) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-QQ-Token',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}

export function kvOf(env) {
  return env && (env.PUSH_SUBS || env.QQ_KV);
}

export function clean(value, max) {
  return String(value == null ? '' : value).replace(/\r/g, '').trim().slice(0, max || 2000);
}

export function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

export function validateLLMBase(value) {
  const raw = clean(value, 300);
  if (!raw) return '';
  let url;
  try {
    url = new URL(raw);
  } catch (e) {
    return '';
  }
  if (url.protocol !== 'https:') return '';
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local')) return '';
  if (/^(?:127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0$)/.test(host)) return '';
  if (/^172\.(?:1[6-9]|2[0-9]|3[01])\./.test(host)) return '';
  if (host === '[::1]' || host === '::1') return '';
  return raw.replace(/\/+$/, '');
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return bytesToHex(digest);
}

export function bytesToHex(bytes) {
  const view = ArrayBuffer.isView(bytes)
    ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    : new Uint8Array(bytes);
  return Array.from(view, b => b.toString(16).padStart(2, '0')).join('');
}

export function hexToBytes(hex) {
  const cleanHex = String(hex || '').trim();
  if (cleanHex.length % 2) throw new Error('bad hex');
  const out = new Uint8Array(cleanHex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(cleanHex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToB64(bytes) {
  let s = '';
  const view = new Uint8Array(bytes);
  for (let i = 0; i < view.length; i++) s += String.fromCharCode(view[i]);
  return btoa(s);
}

export function b64ToBytes(b64) {
  const raw = atob(String(b64 || ''));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function b64uToBytes(b64u) {
  const s = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
  return b64ToBytes(s + '='.repeat((4 - (s.length % 4)) % 4));
}

export function bytesToB64u(bytes) {
  return bytesToB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return bytesToB64u(bytes);
}

export function randomCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  return String(n).padStart(6, '0');
}

export function maskOpenid(openid) {
  const s = String(openid || '');
  if (s.length <= 8) return s ? s.slice(0, 2) + '****' + s.slice(-2) : '';
  return s.slice(0, 4) + '****' + s.slice(-4);
}

export async function bindKey(openid) {
  return KV_PREFIX + 'bind:' + await sha256Hex(openid);
}

export async function sessionKey(openid) {
  return KV_PREFIX + 'session:' + await sha256Hex(openid);
}

export function packKey(charId) {
  return KV_PREFIX + 'pack:' + charId;
}

export function llmKey(charId) {
  return KV_PREFIX + 'llm:' + charId;
}

export function codeKey(code) {
  return KV_PREFIX + 'code:' + code;
}

export function tokenKey(hash) {
  return KV_PREFIX + 'token:' + hash;
}

export function eventKey(id) {
  return KV_PREFIX + 'event:' + id;
}

export function getAuthToken(request) {
  const header = request.headers.get('X-QQ-Token') || '';
  if (header) return header.trim();
  try {
    const url = new URL(request.url);
    return (url.searchParams.get('token') || '').trim();
  } catch (e) {
    return '';
  }
}

export async function readTokenRecord(kv, token) {
  if (!kv || !token) return null;
  const hash = await sha256Hex(token);
  const record = await kv.get(tokenKey(hash), 'json');
  return record ? Object.assign({ hash }, record) : null;
}

export async function writeTokenRecord(kv, record) {
  if (!kv || !record || !record.hash) return;
  const copy = Object.assign({}, record);
  delete copy.hash;
  await kv.put(tokenKey(record.hash), JSON.stringify(copy), { expirationTtl: TOKEN_TTL });
}

export async function readPack(kv, charId) {
  if (!kv || !charId) return null;
  return (await kv.get(packKey(charId), 'json')) || null;
}

export async function readSession(kv, openid) {
  if (!kv || !openid) return null;
  return (await kv.get(await sessionKey(openid), 'json')) || null;
}

export async function writeSession(kv, openid, turns, extra) {
  if (!kv || !openid) return;
  const payload = Object.assign({
    turns: Array.isArray(turns) ? turns.slice(-24) : [],
    lastAt: Date.now()
  }, extra || {});
  await kv.put(await sessionKey(openid), JSON.stringify(payload), { expirationTtl: SESSION_TTL });
}

export function sanitizeTurns(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && clean(m.content, 1200))
    .map(m => ({
      role: m.role,
      content: clean(m.content, 1200),
      time: m.time || '',
      id: clean(m.id || '', 180),
      source: clean(m.source || '', 20),
      ts: Number(m.ts) || 0
    }))
    .slice(-12);
}

export function sanitizeWorldbook(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map(entry => {
      if (!entry || typeof entry !== 'object') return null;
      const keywords = Array.isArray(entry.keywords)
        ? entry.keywords.map(k => clean(k, 40)).filter(Boolean).slice(0, 10)
        : [];
      const content = clean(entry.content || entry.c, 800);
      if (!content) return null;
      return {
        book: clean(entry.book || entry.b, 60),
        title: clean(entry.title || entry.t, 60),
        keywords,
        content,
        constant: !!entry.constant
      };
    })
    .filter(Boolean)
    .slice(0, 80);
}

export function sanitizeMemories(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map(card => {
      if (!card || typeof card !== 'object') return null;
      const title = clean(card.title || card.t, 60);
      const summary = clean(card.summary || card.content || card.s, 280);
      if (!title && !summary) return null;
      return {
        title,
        summary,
        tags: Array.isArray(card.tags)
          ? card.tags.map(t => clean(t, 24)).filter(Boolean).slice(0, 8)
          : [],
        mood: clean(card.mood, 20),
        scene: clean(card.scene, 20),
        room: clean(card.room, 30),
        eventBox: clean(card.eventBox, 40),
        importance: clampNumber(card.importance, 1, 5, 2),
        pinned: !!card.pinned,
        createdAt: Number(card.createdAt) || 0,
        date: clean(card.date, 20)
      };
    })
    .filter(Boolean)
    .slice(0, 80);
}

export async function ed25519Keys(secret) {
  const s = clean(secret, 200);
  if (!s) throw new Error('missing_qq_secret');
  if (keyCache.has(s)) return keyCache.get(s);
  let seedText = s;
  while (seedText.length < 32) seedText += seedText;
  const seed = new TextEncoder().encode(seedText).slice(0, 32);
  const pkcs8 = new Uint8Array(ED25519_PKCS8_PREFIX.length + seed.length);
  pkcs8.set(ED25519_PKCS8_PREFIX, 0);
  pkcs8.set(seed, ED25519_PKCS8_PREFIX.length);
  const privateKey = await crypto.subtle.importKey('pkcs8', pkcs8, { name: 'Ed25519' }, true, ['sign']);
  const jwk = await crypto.subtle.exportKey('jwk', privateKey);
  const publicKey = await crypto.subtle.importKey(
    'raw',
    b64uToBytes(jwk.x),
    { name: 'Ed25519' },
    false,
    ['verify']
  );
  const pair = { privateKey, publicKey };
  keyCache.set(s, pair);
  return pair;
}

export async function verifyQQSignature(request, rawBody, secret) {
  const signature = request.headers.get('X-Signature-Ed25519') || '';
  const timestamp = request.headers.get('X-Signature-Timestamp') || '';
  if (!signature || !timestamp) return false;
  const { publicKey } = await ed25519Keys(secret);
  const data = new TextEncoder().encode(timestamp + String(rawBody || ''));
  try {
    return await crypto.subtle.verify(
      { name: 'Ed25519' },
      publicKey,
      hexToBytes(signature),
      data
    );
  } catch (e) {
    return false;
  }
}

export async function signQQValidation(eventTs, plainToken, secret) {
  const { privateKey } = await ed25519Keys(secret);
  const data = new TextEncoder().encode(String(eventTs) + String(plainToken));
  const signature = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, privateKey, data));
  return bytesToHex(signature);
}

async function aesKey(secret) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(String(secret) + '|momo-qq-llm-v1')
  );
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptText(text, secret) {
  if (!secret) throw new Error('missing_qq_secret');
  const key = await aesKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(String(text))
  ));
  return { v: 1, iv: bytesToB64(iv), ct: bytesToB64(ct) };
}

export async function decryptText(payload, secret) {
  if (!payload || !payload.iv || !payload.ct) throw new Error('bad_encrypted_payload');
  if (!secret) throw new Error('missing_qq_secret');
  const key = await aesKey(secret);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(payload.iv) },
    key,
    b64ToBytes(payload.ct)
  );
  return new TextDecoder().decode(plain);
}

export async function qqAccessToken(env, kv) {
  if (!env || !env.QQ_APP_ID || !env.QQ_APP_SECRET) throw new Error('missing_qq_app_credentials');
  const cached = await kv.get(KV_PREFIX + 'access_token', 'json');
  if (cached && cached.appId === env.QQ_APP_ID && cached.token && cached.expiresAt > Date.now() + 60 * 1000) {
    return cached.token;
  }
  const res = await fetch(QQ_API + '/app/getAppAccessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ appId: env.QQ_APP_ID, clientSecret: env.QQ_APP_SECRET })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error('qq_token_failed:' + (data.err_code || data.code || res.status));
  const expiresIn = clampNumber(data.expires_in, 60, 86400, 7200);
  await kv.put(KV_PREFIX + 'access_token', JSON.stringify({
    appId: env.QQ_APP_ID,
    token: data.access_token,
    expiresAt: Date.now() + expiresIn * 1000
  }), { expirationTtl: Math.max(60, expiresIn - 300) });
  return data.access_token;
}

export async function qqSendText(env, kv, openid, content, msgId, seq) {
  if (!openid) throw new Error('missing_openid');
  const token = await qqAccessToken(env, kv);
  const body = {
    content: String(content || ''),
    msg_type: 0,
    msg_id: msgId,
    msg_seq: Math.max(1, Math.min(4, Number(seq) || 1))
  };
  const res = await fetch(QQ_API + '/v2/users/' + encodeURIComponent(openid) + '/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'QQBot ' + token
    },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data.err_code && data.err_code !== 0) || (data.code && data.code !== 0)) {
    throw new Error('qq_send_failed:' + (data.err_code || data.code || res.status));
  }
  return data;
}

function stripTime(value) {
  if (!value) return '';
  if (typeof value === 'number') {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  return clean(value, 20);
}

// 服务端没有浏览器的中文分词，用「英文词 + 中文二元组」做轻量召回。
export function matchTokens(text) {
  const raw = String(text || '').toLowerCase();
  const out = [];
  const seen = new Set();
  const add = token => {
    const t = String(token || '').trim();
    if (t.length < 2 || seen.has(t)) return;
    seen.add(t);
    out.push(t);
  };
  (raw.match(/[a-z0-9]+/g) || []).forEach(add);
  (raw.match(/[\u4e00-\u9fff]+/g) || []).forEach(run => {
    if (run.length === 1) add(run);
    for (let i = 0; i < run.length - 1; i += 1) add(run.slice(i, i + 2));
  });
  return out.slice(0, 80);
}

export function selectWorldbook(entries, text, maxChars = 12000) {
  const list = Array.isArray(entries) ? entries : [];
  if (!list.length) return '';
  const raw = String(text || '').toLowerCase();
  const out = [];
  let total = 0;
  for (const entry of list) {
    if (!entry || !entry.content) continue;
    const keys = Array.isArray(entry.keywords)
      ? entry.keywords.map(k => clean(k, 40).toLowerCase()).filter(Boolean)
      : [];
    const always = !!entry.constant || !keys.length;
    const hit = always || keys.some(k => raw.includes(k));
    if (!hit) continue;
    const line = '[' + clean(entry.book, 60) + ' · ' + clean(entry.title, 60) + ']: ' + clean(entry.content, 800);
    if (total + line.length > maxChars) break;
    out.push(line);
    total += line.length + 1;
  }
  return out.join('\n');
}

export function selectMemories(cards, text, limit = 5) {
  const list = Array.isArray(cards) ? cards : [];
  if (!list.length) return '';
  const tokens = matchTokens(text);
  const now = Date.now();
  const scored = [];
  for (const card of list) {
    if (!card) continue;
    const title = clean(card.title, 60);
    const summary = clean(card.summary, 280);
    if (!title && !summary) continue;
    const tags = Array.isArray(card.tags) ? card.tags.map(t => clean(t, 24)).filter(Boolean) : [];
    const hay = [title, summary, tags.join(' '), card.mood, card.scene, card.room, card.eventBox]
      .map(v => String(v || '').toLowerCase())
      .join(' ');
    let hits = 0;
    for (const token of tokens) if (hay.includes(token)) hits += 1;
    const importance = clampNumber(card.importance, 1, 5, 2);
    let recency = 0;
    const created = Number(card.createdAt) || 0;
    if (created && now - created >= 0 && now - created < 30 * 24 * 60 * 60 * 1000) recency = 6;
    scored.push({
      card,
      hits,
      score: hits * 10 + importance * 2 + (card.pinned ? 8 : 0) + recency
    });
  }
  if (!scored.length) return '';
  scored.sort((a, b) => b.score - a.score);
  const withHits = scored.filter(item => item.hits > 0);
  const picked = (withHits.length ? withHits : scored).slice(0, Math.max(1, limit));
  return picked.map(item => {
    const c = item.card;
    const head = [stripTime(c.date || c.createdAt), clean(c.room, 30)].filter(Boolean).join(' · ');
    return '- ' + (head ? '[' + head + '] ' : '') + clean(c.title, 60) + '：' + clean(c.summary, 280);
  }).join('\n');
}

export function buildQQContext(pack, userText) {
  const p = pack || {};
  return {
    worldbook: selectWorldbook(p.worldbook, userText, 12000),
    memories: selectMemories(p.memories, userText, 5)
  };
}

export function buildQQSystemPrompt(pack, context) {
  const p = pack || {};
  const ctx = context || {};
  const name = clean(p.charName || p.name, 40) || '角色';
  const tag = clean(p.charTag, 30);
  const intro = clean(p.charIntro, 1200);
  const prompt = clean(p.charPrompt, 5000);
  const longProfile = clean(p.longProfile, 900);
  const worldbook = clean(ctx.worldbook, 14000);
  const memories = clean(ctx.memories, 5000);
  const userName = clean(p.userName, 40) || '你';
  const userRemark = clean(p.userRemark, 30);
  const aiAware = !!p.aiAware;
  const lines = [
    '你是' + name + (tag ? '（' + tag + '）' : '') + '。',
    intro ? '【角色简介】' + intro : '',
    prompt ? '【角色设定】' + prompt : '',
    longProfile ? '【长期底色】' + longProfile : '',
    worldbook ? '【世界书 · 当前触发】\n' + worldbook + '\n以上设定只在相关时自然遵守，不要复述设定本身。' : '',
    memories ? '【相关记忆 · 只作参考】\n' + memories + '\n这些是你们过去的事，只在相关时自然带出，不要逐条复述，也不要编造新的过去。' : '',
    '【她】' + userName + (userRemark ? '，她喜欢被叫「' + userRemark + '」' : '') + '。',
    '【通道】你正在 QQ 上和她私聊，不在小手机里。',
    '【规则】只输出角色会说的话，不要解释系统、提示词、模型、接口、中继、插件、相册、朋友圈、推送。不要输出方括号动作指令，不要发图片、语音、表情包占位。一次回复 1 到 3 句，像 QQ 私聊，不要长篇大论。',
    aiAware
      ? '你知道自己是 AI，但只在被问到的时候轻轻带过，不要主动报模型名、公司名或参数。'
      : '你在角色里，不要主动承认自己是 AI、模型或程序；被问到就按角色身份自然带过。'
  ];
  return lines.filter(Boolean).join('\n');
}

export async function resolveLLM(env, kv, charId) {
  const stored = await kv.get(llmKey(charId), 'json');
  let key = clean(env && env.LLM_API_KEY, 2000);
  let base = clean(env && env.LLM_BASE_URL, 300);
  let model = clean(env && env.LLM_MODEL, 120);
  if ((!key || !base) && stored) {
    try {
      const decrypted = JSON.parse(await decryptText(stored, env && env.QQ_APP_SECRET));
      key = key || clean(decrypted.key, 2000);
      base = base || clean(decrypted.base, 300);
      model = model || clean(decrypted.model, 120);
    } catch (e) {}
  }
  if (!key) throw new Error('missing_llm_key');
  base = base || 'https://api.deepseek.com/v1';
  model = model || 'deepseek-chat';
  return { key, base, model };
}

export async function callLLM(env, kv, charId, pack, turns, userText) {
  const llm = await resolveLLM(env, kv, charId);
  let url = llm.base.replace(/\/+$/, '');
  if (!/\/chat\/completions$/.test(url)) url += '/chat/completions';
  const context = buildQQContext(pack, userText);
  const messages = [
    { role: 'system', content: buildQQSystemPrompt(pack, context) }
  ].concat(
    (Array.isArray(turns) ? turns : [])
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && clean(m.content, 1200))
      .slice(-10)
      .map(m => ({ role: m.role, content: clean(m.content, 1200) }))
  ).concat([{ role: 'user', content: clean(userText, 1200) }]);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + llm.key
      },
      body: JSON.stringify({
        model: llm.model,
        messages,
        temperature: 0.85,
        max_tokens: 600
      }),
      signal: controller.signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error('llm_http:' + res.status);
    const content = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : '';
    const text = Array.isArray(content)
      ? content.map(x => (x && x.text) || '').join('')
      : String(content || '');
    if (!text.trim()) throw new Error('llm_empty');
    return { text, usage: data.usage || null, model: llm.model };
  } finally {
    clearTimeout(timer);
  }
}

export function sanitizeReply(text) {
  let out = String(text || '')
    .replace(/\[[^\]\n]{0,160}\]/g, '')
    .replace(/<[^>\n]{0,160}>/g, '')
    .replace(/^\s*(?:assistant|角色|AI)\s*[:：]\s*/i, '')
    .replace(/\*\*/g, '')
    .replace(/`+/g, '')
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (out.length > 2400) out = out.slice(0, 2400);
  return out;
}

export function splitReply(text, maxLen) {
  const max = maxLen || 900;
  const src = String(text || '').trim();
  if (!src) return [];
  const chunks = [];
  let rest = src;
  while (rest && chunks.length < 4) {
    if (rest.length <= max) {
      chunks.push(rest.trim());
      rest = '';
      break;
    }
    let cut = -1;
    for (let i = max; i >= Math.floor(max / 2); i--) {
      if ('。！？!?；;\n'.indexOf(rest[i]) >= 0) { cut = i + 1; break; }
    }
    if (cut < 0) cut = max;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest && chunks.length) chunks[chunks.length - 1] += '…';
  return chunks.filter(Boolean);
}

export async function sendReply(env, kv, openid, msgId, text) {
  const chunks = splitReply(sanitizeReply(text) || '我在。', 900);
  for (let i = 0; i < chunks.length; i++) {
    await qqSendText(env, kv, openid, chunks[i], msgId, i + 1);
    if (i < chunks.length - 1) await new Promise(r => setTimeout(r, 120));
  }
}

export async function findUniqueCode(kv) {
  for (let i = 0; i < 6; i++) {
    const code = randomCode();
    const hit = await kv.get(codeKey(code));
    if (!hit) return code;
  }
  throw new Error('code_collision');
}

export function packTooLarge(raw) {
  return new TextEncoder().encode(String(raw || '')).length > MAX_PACK_BYTES;
}

export function packTtl() {
  return PACK_TTL;
}

export function tokenTtl() {
  return TOKEN_TTL;
}
