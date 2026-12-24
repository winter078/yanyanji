// /api/music/playlist?id=歌单id
// 打开首页推荐歌单时，按需读取这个歌单的前 50 首。
// 网易云的 playlist/detail 不登录也能读；没有 cookie 时用游客态。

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

function normalizeCookie(raw) {
  let cookie = String(raw || '').trim();
  if (cookie.length > 4000) cookie = cookie.slice(0, 4000);
  if (cookie && !/appver=/.test(cookie)) cookie = 'appver=8.9.7; os=pc; ' + cookie;
  if (!cookie) cookie = 'appver=8.9.7; os=pc';
  return cookie;
}

function https(url) {
  return String(url || '').replace(/^http:/, 'https:');
}

function artistNames(track) {
  const list = (track && (track.artists || track.ar)) || [];
  return list.map(function (a) { return a && a.name ? a.name : ''; }).filter(Boolean).join('/');
}

function normalizeTrack(track, fallbackCover) {
  if (!track || !track.id) return null;
  const album = track.album || track.al || null;
  const albumCover = album && (album.picUrl || album.blurPicUrl);
  const fee = track.fee !== undefined
    ? Number(track.fee) || 0
    : (track.privilege ? Number(track.privilege.fee) || 0 : 0);
  return {
    id: 'ne-' + String(track.id),
    neId: String(track.id),
    source: 'netease',
    title: String(track.name || '未命名'),
    artist: (artistNames(track) || '网易云音乐') + ' · 网易云',
    album: String((album && album.name) || ''),
    cover: https((track.picUrl || track.cover || '') || albumCover || fallbackCover || ''),
    duration: Number(track.duration || track.dt || 0),
    fee: fee
  };
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const id = (url.searchParams.get('id') || '').trim();
  if (!id || !/^\d+$/.test(id)) return json({ error: 'bad_id', message: '歌单 id 不合法', tracks: [] }, 400);

  const cookie = normalizeCookie(context.request.headers.get('x-netease-cookie'));

  try {
    const resp = await fetch('https://music.163.com/api/playlist/detail?id=' + encodeURIComponent(id) + '&n=100', {
      headers: {
        'User-Agent': UA,
        'Referer': 'https://music.163.com/',
        'Cookie': cookie,
        'Accept': 'application/json, text/plain, */*'
      }
    });
    if (!resp.ok) return json({ error: 'upstream_' + resp.status, tracks: [] }, 502);

    const text = await resp.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) {}
    const pl = data && data.result;
    if (!pl || !Array.isArray(pl.tracks)) {
      return json({ error: 'no_playlist', message: '网易云没有返回这个歌单', tracks: [] }, 502);
    }

    const cover = https(pl.coverImgUrl || (pl.creator && pl.creator.avatarUrl) || '');
    const tracks = pl.tracks.map(function (t) { return normalizeTrack(t, cover); }).filter(Boolean).slice(0, 100);

    return json({
      id: String(pl.id || id),
      name: String(pl.name || '推荐歌单'),
      cover: cover,
      description: String(pl.description || ''),
      trackCount: Number(pl.trackCount || tracks.length),
      tracks: tracks
    });
  } catch (e) {
    return json({ error: 'fetch_failed', message: String((e && e.message) || e), tracks: [] }, 502);
  }
}
