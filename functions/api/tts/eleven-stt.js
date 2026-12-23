// ElevenLabs 语音识别代理：浏览器把录音（base64）丢进来，这里组装成 multipart 去问 Scribe。
// Key 只在请求内存里转发，不落服务端；返回只带文字与语种，不带任何账号信息。
const STT_URL = 'https://api.elevenlabs.io/v1/speech-to-text';
const MAX_BYTES = 8 * 1024 * 1024;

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

function upstreamMessage(status, data, raw) {
  const detail = data && data.detail;
  let msg = '';
  if (typeof detail === 'string') msg = detail;
  else if (detail && typeof detail === 'object') msg = detail.message || detail.status || '';
  if (!msg && data) msg = data.message || (data.error && (data.error.message || data.error.code)) || '';
  if (msg) return String(msg).slice(0, 180);
  if (status === 401) return 'ElevenLabs API Key 不对或已失效';
  if (status === 403) return '这个 Key 没有语音识别权限';
  if (status === 422) return '这段录音 ElevenLabs 读不了，再录一次试试';
  if (status === 429) return '识别请求太频繁或额度用完了';
  if (status >= 500) return 'ElevenLabs 服务暂时不可用';
  return String(raw || '').trim().slice(0, 180) || ('ElevenLabs 返回 ' + status);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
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
  const audio = String(body.audio || '');
  const mime = String(body.mime || 'audio/webm').trim() || 'audio/webm';
  const model = String(body.model || 'scribe_v2').trim() || 'scribe_v2';
  const language = String(body.language || '').trim();

  if (!apiKey) return jsonResponse({ error: '还没填 ElevenLabs API Key' }, 400);
  if (!audio) return jsonResponse({ error: '没有拿到录音' }, 400);
  if (audio.length > MAX_BYTES * 1.4) return jsonResponse({ error: '这段录音太长了，切成短一点再说' }, 413);

  let bytes;
  try { bytes = base64ToBytes(audio); } catch (e) { return jsonResponse({ error: '录音数据坏了' }, 400); }
  if (!bytes.length) return jsonResponse({ error: '录音是空的' }, 400);
  if (bytes.length > MAX_BYTES) return jsonResponse({ error: '这段录音太大了' }, 413);

  const form = new FormData();
  const ext = mime.indexOf('mp4') >= 0 ? 'm4a' : (mime.indexOf('ogg') >= 0 ? 'ogg' : 'webm');
  form.append('file', new Blob([bytes], { type: mime }), 'call.' + ext);
  form.append('model_id', model);
  form.append('tag_audio_events', 'false');
  form.append('timestamps_granularity', 'none');
  if (language) form.append('language_code', language);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  let res;
  try {
    res = await fetch(STT_URL, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey, Accept: 'application/json' },
      body: form,
      signal: controller.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    return jsonResponse({ error: controller.signal.aborted ? '识别超时了，再说一次' : '连不上 ElevenLabs，稍后再试' }, 502);
  }
  clearTimeout(timer);

  let raw = '';
  let data = null;
  try { raw = await res.text(); } catch (e) {}
  try { data = raw ? JSON.parse(raw) : null; } catch (e) {}

  if (!res.ok) {
    return jsonResponse({ error: upstreamMessage(res.status, data, raw) }, res.status === 429 ? 429 : 502);
  }

  const text = String((data && data.text) || '').trim();
  return jsonResponse({
    text,
    language: String((data && data.language_code) || ''),
    chars: text.length,
    bytes: bytes.length,
  });
}
