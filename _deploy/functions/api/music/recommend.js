// /api/music/recommend
// 首页推荐流：网易云公开的“推荐新歌”和“推荐歌单”。
// 不要求登录；如果前端带了网易云 cookie，会一起带上，推荐会更贴近这个账号。
// 返回结构统一成小手机自己的歌曲对象，前端可以直接播放。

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

function coverOf(track, fallback) {
  const album = track && track.album;
  const albumCover = album && (album.picUrl || album.blurPicUrl);
  return https((track && (track.picUrl || track.cover || track.coverImgUrl)) || albumCover || fallback || '');
}

function feeOf(track) {
  if (!track) return 0;
  if (track.fee !== undefined && track.fee !== null) return Number(track.fee) || 0;
  if (track.privilege && track.privilege.fee !== undefined) return Number(track.privilege.fee) || 0;
  return 0;
}

function normalizeSong(track, fallbackCover, copywriter) {
  if (!track || !track.id) return null;
  return {
    id: 'ne-' + String(track.id),
    neId: String(track.id),
    source: 'netease',
    title: String(track.name || '未命名'),
    artist: (artistNames(track) || '网易云音乐') + ' · 网易云',
    album: String((track.album && track.album.name) || ''),
    cover: coverOf(track, fallbackCover),
    duration: Number(track.duration || track.dt || 0),
    fee: feeOf(track),
    reason: String(copywriter || '')
  };
}

async function fetchJson(url, cookie) {
  const resp = await fetch(url, {
    headers: {
      'User-Agent': UA,
      'Referer': 'https://music.163.com/',
      'Cookie': cookie,
      'Accept': 'application/json, text/plain, */*'
    }
  });
  if (!resp.ok) throw new Error('upstream_' + resp.status);
  const text = await resp.text();
  return JSON.parse(text);
}

export async function onRequestGet(context) {
  const cookie = normalizeCookie(context.request.headers.get('x-netease-cookie'));

  let songs = [];
  let playlists = [];
  const errors = [];

  try {
    const news = await fetchJson('https://music.163.com/api/personalized/newsong?type=recommend', cookie);
    const raw = (news && news.result) || [];
    songs = raw.map(function (item) {
      const track = item && item.song ? item.song : item;
      return normalizeSong(track, item && item.picUrl, item && item.copywriter);
    }).filter(Boolean).slice(0, 12);
  } catch (e) {
    errors.push('songs:' + String((e && e.message) || e));
  }

  try {
    const pl = await fetchJson('https://music.163.com/api/personalized/playlist?limit=10', cookie);
    const raw = (pl && pl.result) || [];
    playlists = raw.map(function (item) {
      if (!item || !item.id) return null;
      return {
        id: String(item.id),
        name: String(item.name || '未命名歌单'),
        cover: https(item.picUrl || item.coverImgUrl || ''),
        playCount: Number(item.playCount || 0),
        trackCount: Number(item.trackCount || 0),
        copywriter: String(item.copywriter || '')
      };
    }).filter(Boolean).slice(0, 10);
  } catch (e) {
    errors.push('playlists:' + String((e && e.message) || e));
  }

  if (!songs.length && !playlists.length) {
    return json({ error: errors.join('; ') || 'empty', songs: [], playlists: [] }, 502);
  }

  return json({
    songs: songs,
    playlists: playlists,
    updatedAt: Date.now(),
    partial: errors.length ? errors.join('; ') : ''
  });
}
