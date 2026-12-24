// /api/music/recent
// 用前端带上来的网易云登录态，读取这个账号「最近播放」的歌（默认最近一周）。
// 只返回歌名/歌手/封面这类展示信息，不含 cookie，也不缓存。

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
  return cookie;
}

function https(url) {
  return String(url || '').replace(/^http:/, 'https:');
}

async function ne(cookie, path) {
  const resp = await fetch('https://music.163.com' + path, {
    headers: {
      'User-Agent': UA,
      'Referer': 'https://music.163.com/',
      'Cookie': cookie,
      'Accept': 'application/json, text/plain, */*'
    }
  });
  const text = await resp.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) {}
  return { ok: resp.ok, status: resp.status, data: data };
}

function artistNames(track) {
  const list = (track && (track.artists || track.ar)) || [];
  return list.map(function (a) { return a && a.name ? a.name : ''; }).filter(Boolean).join('/');
}

function normalizeTrack(track) {
  if (!track || !track.id) return null;
  const album = track.album || track.al || null;
  const cover = (album && (album.picUrl || album.blurPicUrl)) || (track.album && track.album.picUrl) || '';
  const fee = track.fee !== undefined ? Number(track.fee) || 0 : 0;
  return {
    id: 'ne-' + String(track.id),
    neId: String(track.id),
    source: 'netease',
    title: String(track.name || '未命名'),
    artist: (artistNames(track) || '网易云音乐') + ' · 网易云',
    album: String((album && album.name) || ''),
    cover: https(cover),
    duration: Number(track.duration || track.dt || 0),
    fee: fee
  };
}

export async function onRequestGet(context) {
  const cookie = normalizeCookie(context.request.headers.get('x-netease-cookie'));
  const url = new URL(context.request.url);
  const limit = Math.min(Number(url.searchParams.get('limit')) || 50, 100);

  if (!cookie) return json({ loggedIn: false, tracks: [] });

  try {
    const acc = await ne(cookie, '/api/nuser/account/get');
    const account = acc.data && acc.data.account;
    const profile = acc.data && acc.data.profile;
    if (!account || !profile) {
      return json({ loggedIn: false, loginExpired: true, tracks: [] });
    }
    const uid = String(profile.userId || account.id || '');
    if (!uid) return json({ loggedIn: false, loginExpired: true, tracks: [] });

    const rec = await ne(cookie, '/api/v1/play/record?uid=' + encodeURIComponent(uid) + '&type=1&limit=' + limit);
    if (!rec.ok) {
      return json({ error: 'upstream_' + rec.status, message: '网易云没有返回最近播放', tracks: [] }, 502);
    }
    const week = (rec.data && Array.isArray(rec.data.weekData)) ? rec.data.weekData : [];
    const all = (rec.data && Array.isArray(rec.data.allData)) ? rec.data.allData : [];
    const source = week.length ? week : all;

    const tracks = [];
    const seen = Object.create(null);
    source.forEach(function (item) {
      const song = item && item.song;
      const t = normalizeTrack(song);
      if (!t || seen[t.id]) return;
      seen[t.id] = 1;
      tracks.push(t);
    });

    return json({
      loggedIn: true,
      uid: uid,
      total: source.length,
      tracks: tracks.slice(0, limit)
    });
  } catch (e) {
    return json({ error: 'network', message: String((e && e.message) || e), tracks: [] }, 502);
  }
}
