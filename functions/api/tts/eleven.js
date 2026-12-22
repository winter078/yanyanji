// ElevenLabs 语音代理：浏览器不直接跨域请求 api.elevenlabs.io，Key 只在请求内存里转发，不落服务端。
// 前端把 Key、voiceId、文本丢进来，这里换成 xi-api-key 头去要 mp3，再把音频原样吐回去。
const ELEVEN_BASE = 'https://api.elevenlabs.io/v1/text-to-speech/';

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
  if (status === 403) return 'ElevenLabs 这个 Key 没有语音权限';
  if (status === 404) return 'ElevenLabs 找不到这个 voice ID';
  if (status === 422) return 'ElevenLabs 参数不对（文本或音色 ID）';
  if (status === 429) return 'ElevenLabs 额度用完或请求太频繁';
  if (status >= 500) return 'ElevenLabs 服务暂时不可用';
  return String(raw || '').trim().slice(0, 180) || ('ElevenLabs 返回 ' + status);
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
  const voiceId = String(body.voiceId || '').trim();
  const text = String(body.text || '').trim().slice(0, 3000);
  const model = String(body.model || 'eleven_multilingual_v2').trim();
  const speed = Number(body.speed) || 1;

  if (!apiKey) return jsonResponse({ error: '还没填 ElevenLabs API Key' }, 400);
  if (!voiceId) return jsonResponse({ error: '还没填 ElevenLabs 音色 ID' }, 400);
  if (!/^[A-Za-z0-9]{8,40}$/.test(voiceId)) return jsonResponse({ error: '音色 ID 看着不对，应该是 20 位左右的字母数字' }, 400);
  if (!text) return jsonResponse({ error: '没有要读的文字' }, 400);

  const url = ELEVEN_BASE + encodeURIComponent(voiceId) + '?output_format=mp3_44100_128';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  let upstream;
  try {
    upstream = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: model,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0,
          use_speaker_boost: true,
          speed: Math.max(0.7, Math.min(1.2, speed)),
        },
      }),
    });
  } catch (e) {
    clearTimeout(timer);
    const msg = e && e.name === 'AbortError' ? 'ElevenLabs 语音超时，60 秒没返回' : ('连不上 ElevenLabs：' + (e && e.message ? e.message : e));
    return jsonResponse({ error: msg }, 504);
  }
  clearTimeout(timer);

  const type = upstream.headers.get('content-type') || '';
  if (!upstream.ok || /json/i.test(type)) {
    const raw = await upstream.text().catch(() => '');
    let data = null;
    try { data = JSON.parse(raw); } catch (e) {}
    return jsonResponse({ error: upstreamMessage(upstream.status, data, raw) }, upstream.status || 502);
  }

  const audio = await upstream.arrayBuffer();
  if (!audio || !audio.byteLength) return jsonResponse({ error: 'ElevenLabs 没有返回音频' }, 502);
  return new Response(audio, {
    status: 200,
    headers: {
      'Content-Type': type || 'audio/mpeg',
      'Content-Length': String(audio.byteLength),
      'Cache-Control': 'no-store, must-revalidate',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
