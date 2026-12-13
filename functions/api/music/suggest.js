// /api/music/suggest?kw=关键词
// 网易云搜索联想（歌手 / 单曲 / 专辑），前端输入两个字后防抖调用。
// 只返回建议，不写前端曲库；点击某条再走 /api/music/search 正式搜索。

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
}

function httpsUrl(url) {
  return String(url || '').replace(/^http:/, 'https:');
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const kw = (url.searchParams.get('kw') || '').trim();
  if (!kw) return json({ error: 'empty_query', items: [] }, 400);

  const upstream = 'https://music.163.com/api/search/suggest/web?csrf_token=&s=' + encodeURIComponent(kw);

  try {
    const resp = await fetch(upstream, {
      headers: {
        'User-Agent': UA,
        'Referer': 'https://music.163.com/',
        'Cookie': 'appver=8.9.7; os=pc',
        'Accept': 'application/json, text/plain, */*'
      }
    });
    if (!resp.ok) return json({ error: 'upstream_' + resp.status, items: [] }, 502);

    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return json({ error: 'not_json', items: [] }, 502);
    }

    const result = (data && data.result) || {};
    const artists = (result.artists || []).map(it => ({
      type: 'artist',
      label: it.name || '',
      sub: '歌手',
      kw: it.name || '',
      cover: httpsUrl(it.picUrl || it.img1v1Url || '')
    })).filter(it => it.label);

    const songs = (result.songs || []).map(it => ({
      type: 'song',
      label: it.name || '',
      sub: (((it.artists || []).map(a => a.name).filter(Boolean).join('/') || '单曲') + ' · 单曲'),
      kw: it.name || '',
      cover: httpsUrl((it.album && it.album.picUrl) || '')
    })).filter(it => it.label);

    const albums = (result.albums || []).map(it => ({
      type: 'album',
      label: it.name || '',
      sub: (((it.artist && it.artist.name) || '专辑') + ' · 专辑'),
      kw: it.name || '',
      cover: httpsUrl(it.picUrl || '')
    })).filter(it => it.label);

    // 歌手优先，其次是歌；专辑只在前面不够 6 条时补位，避免联想全是同名专辑。
    const items = artists.concat(songs).concat(albums).slice(0, 6);
    return json({ items });
  } catch (e) {
    return json({ error: 'fetch_failed', message: String((e && e.message) || e), items: [] }, 502);
  }
}
