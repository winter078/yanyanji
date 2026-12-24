// /api/music/my-playlists
// 用前端带上来的网易云登录态，读取这个账号自己的歌单列表。
// 返回只包含歌单的名字/封面/歌曲数，不含 cookie，也不缓存。
// 登录态失效时返回 loggedIn:false，由前端提示重新扫码。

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

function normalizePlaylist(pl) {
  if (!pl || !pl.id) return null;
  const special = Number(pl.specialType || 0);
  return {
    id: String(pl.id),
    name: String(pl.name || (special === 5 ? '我喜欢的音乐' : '未命名歌单')),
    cover: https(pl.coverImgUrl || pl.picUrl || ''),
    trackCount: Number(pl.trackCount || 0),
    playCount: Number(pl.playCount || 0),
    creator: String((pl.creator && (pl.creator.nickname || pl.creator.userName)) || ''),
    special: special === 5,
    subscribed: !!pl.subscribed
  };
}

export async function onRequestGet(context) {
  const cookie = normalizeCookie(context.request.headers.get('x-netease-cookie'));

  if (!cookie) {
    return json({ loggedIn: false, playlists: [] });
  }

  try {
    const acc = await ne(cookie, '/api/nuser/account/get');
    if (!acc.ok) {
      return json({ error: 'upstream_' + acc.status, message: '网易云没有返回账号资料', playlists: [] }, 502);
    }
    const account = acc.data && acc.data.account;
    const profile = acc.data && acc.data.profile;
    if (!account || !profile) {
      return json({ loggedIn: false, loginExpired: true, playlists: [] });
    }
    const uid = String(profile.userId || account.id || '');
    if (!uid) return json({ loggedIn: false, loginExpired: true, playlists: [] });

    const list = await ne(cookie, '/api/user/playlist?uid=' + encodeURIComponent(uid) + '&limit=500&offset=0');
    const raw = (list.data && Array.isArray(list.data.playlist)) ? list.data.playlist : [];
    const playlists = raw.map(normalizePlaylist).filter(Boolean);

    // 「我喜欢的音乐」网易云经常不给 trackCount，单独补一次红心数量
    const liked = playlists.find(function (p) { return p.special && !p.trackCount; });
    if (liked) {
      try {
        const like = await ne(cookie, '/api/song/like?uid=' + encodeURIComponent(uid));
        const ids = (like.data && Array.isArray(like.data.ids)) ? like.data.ids : [];
        if (ids.length) liked.trackCount = ids.length;
      } catch (e) {}
    }

    return json({
      loggedIn: true,
      uid: uid,
      nickname: String(profile.nickname || account.userName || ''),
      playlists: playlists
    });
  } catch (e) {
    return json({ error: 'network', message: String((e && e.message) || e), playlists: [] }, 502);
  }
}
