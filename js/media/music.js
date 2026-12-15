
  // ================= 浏览器永久音乐曲库 (IndexedDB 持久存储) =================
  const DB_NAME = 'MomoMusicDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'local_songs';

  function openMusicDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function(e) {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveSongToDB(songObj, blob) {
    try {
      const db = await openMusicDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({
        id: songObj.id,
        title: songObj.title,
        artist: songObj.artist,
        cover: songObj.cover,
        blob: blob,
        savedAt: Date.now()
      });
    } catch(e) {
      console.warn('Save to IndexedDB err:', e);
    }
  }

  async function deleteSongFromDB(id) {
    try {
      const db = await openMusicDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
    } catch(e) {
      console.warn('Delete from IndexedDB err:', e);
    }
  }

  async function loadStoredSongsFromDB() {
    try {
      const db = await openMusicDB();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const items = req.result || [];
          const songs = items.map(item => ({
            id: item.id,
            title: item.title,
            artist: item.artist,
            cover: item.cover,
            url: URL.createObjectURL(item.blob),
            isLocalFav: true
          }));
          resolve(songs);
        };
        req.onerror = () => resolve([]);
      });
    } catch(e) {
      return [];
    }
  }

  // 音量控制
  let lastVolume = 0.8;
  window.changeMusicVolume = function(val) {
    const v = Math.max(0, Math.min(1, parseInt(val) / 100));
    if (window._momoAudio) {
      window._momoAudio.volume = v;
      window._momoAudio.muted = false;
    }
    lastVolume = v;
    const valEl = document.getElementById('music-volume-val');
    const iconEl = document.getElementById('music-volume-icon');
    if (valEl) valEl.innerText = parseInt(val) + '%';
    if (iconEl) iconEl.innerText = v === 0 ? '🔇' : (v < 0.5 ? '🔉' : '🔈');
  };

  window.toggleMuteMusic = function() {
    if (!window._momoAudio) return;
    window._momoAudio.muted = !window._momoAudio.muted;
    const iconEl = document.getElementById('music-volume-icon');
    const valEl = document.getElementById('music-volume-val');
    const slider = document.getElementById('music-volume-slider');
    if (window._momoAudio.muted) {
      if (iconEl) iconEl.innerText = '🔇';
      if (valEl) valEl.innerText = '0%';
      if (slider) slider.value = 0;
    } else {
      window._momoAudio.volume = lastVolume || 0.8;
      const pct = Math.round(window._momoAudio.volume * 100);
      if (iconEl) iconEl.innerText = window._momoAudio.volume < 0.5 ? '🔉' : '🔈';
      if (valEl) valEl.innerText = pct + '%';
      if (slider) slider.value = pct;
    }
  };

// ================= 🎧 一起听 · QQ音乐/网易云 核心播放引擎 =================

(function() {
  // 曲库默认不塞演示歌曲：没有本地导入时，本地导入页应为空。
  const defaultPlaylist = [];

  // 核心播放列表与歌单架构
  let allSongs = []; // 所有歌曲库
  let favoriteSongIds = []; // 我喜欢的歌曲ID集合
  let customPlaylists = []; // 自定义歌单: [{ id: 'pl-1', name: '睡前放空', songIds: [] }]

  // 运行时当前状态
  let activeTab = 'songs'; // 'songs' | 'fav' | 'playlists'
  let musicLibraryTabRestored = false;
  const MUSIC_LIBRARY_TAB_KEY = 'momo_music_library_tab';
  let currentViewingFolderId = null; // 当前正在查看的歌单详情 ID (null 表示未进入歌单)
  let activeQueue = []; // 当前实际正在循环播放的歌曲队列
  let currentSong = null; // 当前正在播放的歌曲对象
  let isPlaying = false;
  let playMode = 'order'; // order | shuffle | repeatOne | repeatAll

  // 累计收听时长：给“我的”页显示分钟数，也给以后做年度报告留底
  const LISTEN_STATS_KEY = 'momo_music_stats';
  let listenStats = { totalSec: 0, byDay: {}, bySong: {} };
  let lastListenTick = 0;
  let lastStatsSave = 0;

  const audio = new Audio();
  audio.preload = 'auto';
  window._momoAudio = audio;

  const LEGACY_SEED_SONG_IDS = ['default-1', 'default-2', 'default-3'];
  const LEGACY_SEED_PLAYLIST_IDS = ['pl-default-1', 'pl-default-2'];
  const LEGACY_SEED_SET = new Set(LEGACY_SEED_SONG_IDS);
  function isLegacySeedSong(id) { return LEGACY_SEED_SET.has(String(id || '')); }
  // 只有手动导入的本地文件/直链才进入「本地导入」，搜索结果不加进来。
  function isImportedSong(song) {
    if (!song) return false;
    const id = String(song.id || '');
    return !!song.isLocalFav || /^local-/.test(id) || /^custom-/.test(id);
  }
  function importedSongs() { return allSongs.filter(isImportedSong); }
  // 数据持久化加载与保存
  function loadPersistedData() {
    let removedBili = false;
    let removedLegacy = false;
    try {
      const savedSongs = localStorage.getItem('momo_music_playlist');
      const parsedSongs = savedSongs ? JSON.parse(savedSongs) : defaultPlaylist;
      const sourceSongs = Array.isArray(parsedSongs) ? parsedSongs : [];
      const keptSongs = sourceSongs.filter(s => s && s.source !== 'bili' && !isLegacySeedSong(s.id));
      if (keptSongs.length !== sourceSongs.length) { removedBili = true; removedLegacy = true; }
      allSongs = keptSongs;
    } catch(e) {
      allSongs = [];
    }

    try {
      const savedFavs = localStorage.getItem('momo_music_favorites');
      favoriteSongIds = savedFavs ? JSON.parse(savedFavs) : [];
    } catch(e) {
      favoriteSongIds = [];
    }
    if (!Array.isArray(favoriteSongIds)) favoriteSongIds = [];
    {
      const keptFavs = favoriteSongIds.filter(id => !String(id).startsWith('bili-') && !isLegacySeedSong(id));
      if (keptFavs.length !== favoriteSongIds.length) { removedBili = true; removedLegacy = true; }
      favoriteSongIds = keptFavs;
    }

    try {
      const savedFolders = localStorage.getItem('momo_custom_playlists');
      customPlaylists = savedFolders ? JSON.parse(savedFolders) : [];
    } catch(e) {
      customPlaylists = [];
    }
    if (!Array.isArray(customPlaylists)) customPlaylists = [];
    {
      const keptPlaylists = customPlaylists.filter(f => f && !LEGACY_SEED_PLAYLIST_IDS.includes(String(f.id || '')));
      if (keptPlaylists.length !== customPlaylists.length) removedLegacy = true;
      customPlaylists = keptPlaylists;
      customPlaylists.forEach(f => {
        if (!Array.isArray(f.songIds)) { f.songIds = []; return; }
        const kept = f.songIds.filter(id => !String(id).startsWith('bili-') && !isLegacySeedSong(id));
        if (kept.length !== f.songIds.length) { removedBili = true; removedLegacy = true; }
        f.songIds = kept;
      });
    }
    if (removedBili || removedLegacy) {
      saveSongs();
      saveFavorites();
      savePlaylists();
    }

    try {
      const savedMode = localStorage.getItem('momo_music_play_mode');
      if (savedMode === 'shuffle' || savedMode === 'repeatOne' || savedMode === 'repeatAll' || savedMode === 'order') {
        playMode = savedMode;
      }
    } catch(e) {}

    try {
      const rawStats = localStorage.getItem(LISTEN_STATS_KEY);
      if (rawStats) {
        const parsed = JSON.parse(rawStats);
        listenStats = {
          totalSec: Math.max(0, Number(parsed.totalSec) || 0),
          byDay: (parsed.byDay && typeof parsed.byDay === 'object') ? parsed.byDay : {},
          bySong: (parsed.bySong && typeof parsed.bySong === 'object') ? parsed.bySong : {}
        };
      }
    } catch(e) {}
  }

  function saveSongs() {
    try {
      // 曲库不再按 100 首截断：截断会让第 101 首以后的红心在刷新后找不到歌。
      // 只把体积大的内嵌封面/音频地址收紧，避免 localStorage 超额。
      const safeList = allSongs.map(s => {
        let cover = s.cover || '';
        if (cover && /^data:/i.test(cover) && cover.length > 8192) cover = '';
        return {
          id: s.id,
          title: s.title,
          artist: s.artist,
          cover: cover,
          url: (s.isLocalFav || s.source === 'netease') ? '' : s.url,
          isLocalFav: !!s.isLocalFav,
          source: s.source || '',
          neId: s.neId || '',
          duration: s.duration || 0
        };
      });
      localStorage.setItem('momo_music_playlist', JSON.stringify(safeList));
    } catch(e) {
      // 还是超额时，先把所有封面降级成空，至少保住曲库和红心
      try {
        const slim = allSongs.map(s => ({
          id: s.id,
          title: s.title,
          artist: s.artist,
          cover: '',
          url: (s.isLocalFav || s.source === 'netease') ? '' : s.url,
          isLocalFav: !!s.isLocalFav,
          source: s.source || '',
          neId: s.neId || '',
          duration: s.duration || 0
        }));
        localStorage.setItem('momo_music_playlist', JSON.stringify(slim));
      } catch(e2) {}
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem('momo_music_favorites', JSON.stringify(favoriteSongIds));
    } catch(e) {}
  }

  function savePlaylists() {
    try {
      localStorage.setItem('momo_custom_playlists', JSON.stringify(customPlaylists));
    } catch(e) {}
  }

  // 旧版本只存前 100 首，后面的红心/歌单只剩 ID、没有歌。
  // 这里把「我喜欢」和所有自定义歌单里缺失的网易云歌曲一起补回元信息；
  // 只补库，不自动播放，也不改动歌单顺序。
  async function repairMissingLibraryRefs() {
    const known = new Set(allSongs.map(s => String(s.id)));
    const missingSet = new Set();
    const collect = function (id) {
      const sid = String(id || '');
      if (sid && !known.has(sid)) missingSet.add(sid);
    };
    favoriteSongIds.forEach(collect);
    customPlaylists.forEach(function (folder) {
      (folder.songIds || []).forEach(collect);
    });
    const missing = Array.from(missingSet);
    const neIds = missing
      .filter(id => /^ne-\d+$/.test(id))
      .map(id => id.slice(3));
    if (!neIds.length) return;

    try {
      const rows = [];
      for (let i = 0; i < neIds.length; i += 100) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        let resp;
        try {
          resp = await fetch('/api/music/song?ids=' + encodeURIComponent(neIds.slice(i, i + 100).join(',')), {
            cache: 'no-store',
            signal: controller.signal
          });
        } finally {
          clearTimeout(timer);
        }
        const data = await resp.json().catch(() => ({}));
        if (data && data.songs) rows.push.apply(rows, data.songs);
      }
      if (!rows.length) return;

      const seen = new Set(allSongs.map(s => s.id));
      const fresh = [];
      rows.forEach(item => {
        const sid = 'ne-' + item.id;
        if (!item || !item.id || seen.has(sid)) return;
        seen.add(sid);
        fresh.push({
          id: sid,
          neId: String(item.id),
          source: 'netease',
          title: item.name || '未命名歌曲',
          artist: (item.artist || '网易云音乐') + ' · 网易云',
          cover: item.cover || '',
          url: ''
        });
      });
      if (!fresh.length) return;
      allSongs = allSongs.concat(fresh);
      saveSongs();
      renderPlaylistDrawer();
    } catch(e) {
      console.warn('Repair missing library refs err:', e);
    }
  }

  function todayKey() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function saveListenStats(force) {
    const now = Date.now();
    if (!force && now - lastStatsSave < 15000) return;
    lastStatsSave = now;
    try {
      localStorage.setItem(LISTEN_STATS_KEY, JSON.stringify(listenStats));
    } catch(e) {}
  }

  function addListeningSeconds(sec) {
    sec = Math.max(0, Math.min(Number(sec) || 0, 2));
    if (!sec) return;
    listenStats.totalSec += sec;
    const day = todayKey();
    listenStats.byDay[day] = (Number(listenStats.byDay[day]) || 0) + sec;
    if (currentSong && currentSong.id) {
      const id = String(currentSong.id);
      listenStats.bySong[id] = (Number(listenStats.bySong[id]) || 0) + sec;
    }
    saveListenStats(false);
  }

  // 只在真正出声时累计；暂停、缓冲、切歌都不会虚增
  function tickListening() {
    if (audio.paused || !currentSong || !audio.src) {
      lastListenTick = 0;
      return;
    }
    const now = Date.now();
    if (lastListenTick) {
      addListeningSeconds((now - lastListenTick) / 1000);
    }
    lastListenTick = now;
  }
  setInterval(tickListening, 1000);
  window.addEventListener('pagehide', function () { saveListenStats(true); });
  window.addEventListener('beforeunload', function () { saveListenStats(true); });

  function musicListeningMinutes() {
    return Math.floor((listenStats.totalSec || 0) / 60);
  }

  // 绑定音频事件
  audio.addEventListener('timeupdate', () => {
    updateProgressUI();
  });

  audio.addEventListener('ended', () => {
    if (playMode === 'repeatOne' && currentSong) {
      audio.currentTime = 0;
      playMusic();
      return;
    }
    advanceMusic(true);
  });

  audio.addEventListener('error', (e) => {
    // 网易云真实曲目失败时不能偷偷换成伴奏（那会放错歌、用户还以为是原曲）
    if (currentSong && currentSong.source === 'netease') {
      const sEl = document.getElementById('music-status-badge');
      if (sEl) sEl.innerText = '这首网易云音频打不开（版权或链接过期）';
      isPlaying = false;
      updatePlayStateUI();
      return;
    }
    console.warn('Audio playback error fallback:', e);
    const statusEl = document.getElementById('music-status-badge');
    if (statusEl) statusEl.innerText = 'QQ音乐版权限制，TA已为你切为浪漫电台伴听流～';
    const fallbackStreams = [
      'https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3?filename=lofi-study-112191.mp3',
      'https://cdn.pixabay.com/download/audio/2022/01/18/audio_d0a13f69d2.mp3?filename=romantic-dinner-6019.mp3'
    ];
    if (audio.src !== fallbackStreams[0]) {
      audio.src = fallbackStreams[0];
      playMusic();
    }
  });

  function updateProgressUI() {
    const curTimeEl = document.getElementById('music-cur-time');
    const totalTimeEl = document.getElementById('music-total-time');
    const barEl = document.getElementById('music-progress-bar');
    const handleEl = document.getElementById('music-progress-handle');
    const bufferEl = document.getElementById('music-progress-buffer');

    const cur = audio.currentTime || 0;
    const dur = audio.duration || 0;

    if (curTimeEl) curTimeEl.innerText = formatTime(cur);
    if (totalTimeEl && dur > 0) totalTimeEl.innerText = formatTime(dur);

    if (dur > 0 && barEl && handleEl) {
      const pct = (cur / dur) * 100;
      barEl.style.width = pct + '%';
      handleEl.style.left = pct + '%';
    }
    if (bufferEl && dur > 0) {
      let bufferedPct = 0;
      try {
        if (audio.buffered && audio.buffered.length) {
          bufferedPct = Math.min(100, (audio.buffered.end(audio.buffered.length - 1) / dur) * 100);
        }
      } catch (eBuf) {}
      bufferEl.style.width = bufferedPct + '%';
    }
    if (typeof syncMusicChatNowPlaying === 'function') syncMusicChatNowPlaying();
  }

  function formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  // 网易云：播放前换取真实音频地址（地址有有效期，每次播放都重新取）
  async function ensureNeteaseUrl(song, silent) {
    const statusEl = document.getElementById('music-status-badge');
    if (song.url && /^https?:/i.test(song.url)) return true;
    if (!song.neId) {
      if (statusEl) statusEl.innerText = '这首歌缺少网易云 id';
      return false;
    }
    try {
      const nc = (typeof window.__mzNeteaseCookie === 'function' && window.__mzNeteaseCookie()) || '';
      const resp = await fetch('/api/music/url?id=' + encodeURIComponent(song.neId), {
        cache: 'no-store',
        headers: nc ? { 'x-netease-cookie': nc } : {}
      });
      const data = await resp.json().catch(() => ({}));
      if (data && data.url) {
        song.url = data.url;
        return true;
      }
      const failMsg = (data && data.message) || '可能无版权或需要会员';
      if (statusEl) statusEl.innerText = (data && data.needs_login) ? '这首需要网易云登录态' : '这首取不到音频（可能无版权或需要会员）';
      if (!silent) alert('《' + (song.title || '这首歌') + '》取不到音频：' + failMsg);
      return false;
    } catch (err) {
      if (statusEl) statusEl.innerText = '取音频地址失败';
      alert('取音频地址失败：' + ((err && err.message) ? err.message : err));
      return false;
    }
  }

  // 加载并播放指定歌曲
  async function playSong(song, autoPlay = true, queueContext = null, silent = false) {
    if (!song) return false;
    if (song.source === 'netease' && song.neId) {
      const ok = await ensureNeteaseUrl(song, silent);
      if (!ok) return false;
    }
    currentSong = song;
    try { if (window.Archive && typeof window.Archive.noteListen === 'function') window.Archive.noteListen(song); } catch (e) {}
    if (window.MzLyrics) {
      try { window.MzLyrics.load(song); } catch (e) {}
    }
    if (queueContext && Array.isArray(queueContext) && queueContext.length > 0) {
      activeQueue = queueContext;
    } else {
      // 直接点一首歌时，下一首跟着当前曲库走，不沿用上一次的旧队列
      activeQueue = allSongs;
    }

    audio.src = song.url;

    // 渲染歌曲基本信息
    const titleEl = document.getElementById('music-current-title');
    const artistEl = document.getElementById('music-current-artist');
    const coverEl = document.getElementById('music-disk-cover');
    const badgeEl = document.getElementById('music-status-badge');

    if (titleEl) titleEl.innerText = song.title || '未知曲目';
    if (artistEl) artistEl.innerText = song.artist || '角色 & 我';
    if (coverEl) coverEl.src = song.cover || 'https://y.gtimg.cn/music/photo_new/T002R300x300M0000024bjiL2aocxT.jpg';
    if (badgeEl) badgeEl.innerText = '';

    // 更新底座收藏按钮的心形高亮状态
    updateCurrentFavButtonUI();

    renderPlaylistDrawer();

    if (autoPlay) {
      playMusic();
    } else {
      pauseMusic();
    }
    return true;
  }

  function playMusic() {
    try { if (window.Archive && typeof window.Archive.resumeListen === 'function') window.Archive.resumeListen(); } catch (e) {}
    audio.play().then(() => {
      isPlaying = true;
      updatePlayStateUI();
    }).catch(err => {
      console.log('Play blocked, waiting for click:', err);
      isPlaying = false;
      updatePlayStateUI();
    });
  }

  function pauseMusic() {
    audio.pause();
    try { if (window.Archive && typeof window.Archive.endListen === 'function') window.Archive.endListen(); } catch (e) {}
    isPlaying = false;
    updatePlayStateUI();
  }

  function updatePlayStateUI() {
    const playBtn = document.getElementById('music-play-btn');
    const diskEl = document.getElementById('music-vinyl-disk');

    if (playBtn) playBtn.setAttribute('data-playing', isPlaying ? 'true' : 'false');
    if (diskEl) {
      if (isPlaying) {
        diskEl.classList.add('spinning');
        diskEl.classList.remove('paused');
      } else {
        diskEl.classList.add('paused');
      }
    }
    if (typeof syncMusicChatNowPlaying === 'function') syncMusicChatNowPlaying();
  }

  function updateCurrentFavButtonUI() {
    const favBtn = document.getElementById('music-fav-cur-btn');
    if (!favBtn) return;
    const sheetBtn = document.getElementById('music-fav-sheet-btn');
    const isFav = !!currentSong && favoriteSongIds.includes(currentSong.id);
    if (!currentSong) favBtn.classList.remove('is-fav');
    else favBtn.classList.toggle('is-fav', isFav);
    favBtn.setAttribute('title', isFav ? '取消收藏这首歌' : '收藏这首歌');
    favBtn.setAttribute('aria-label', isFav ? '取消收藏这首歌' : '收藏这首歌');
    if (sheetBtn) {
      sheetBtn.classList.toggle('is-fav', isFav);
      sheetBtn.textContent = isFav ? '♥ 已收藏，点击取消' : '♡ 收藏这首歌';
    }
  }

  // ================= 播放控制操作 =================
  window.togglePlayMusic = function() {
    if (isPlaying) {
      pauseMusic();
    } else {
      if (!audio.src && allSongs.length > 0) {
        playSong(allSongs[0], true);
      } else {
        playMusic();
      }
    }
  };

  // ================= 播放顺序：顺序 / 随机 / 单曲 / 列表循环 =================
  const PLAY_MODE_META = {
    order: { label: '顺序', title: '顺序播放：这一轮放完就停' },
    shuffle: { label: '随机', title: '随机播放：每次从队列里挑一首' },
    repeatOne: { label: '单曲', title: '单曲循环：这首放完再从头来' },
    repeatAll: { label: '循环', title: '列表循环：放完最后一首回到第一首' }
  };

  function updatePlayModeUI() {
    const btn = document.getElementById('music-play-mode-btn');
    const meta = PLAY_MODE_META[playMode] || PLAY_MODE_META.order;
    if (btn) {
      btn.innerText = meta.label;
      btn.title = meta.title;
      btn.classList.toggle('on', playMode !== 'order');
    }
  }

  window.cycleMusicPlayMode = function() {
    const order = ['repeatOne', 'repeatAll', 'order', 'shuffle'];
    const idx = order.indexOf(playMode);
    playMode = order[(idx + 1) % order.length];
    try { localStorage.setItem('momo_music_play_mode', playMode); } catch(e) {}
    updatePlayModeUI();
    const meta = PLAY_MODE_META[playMode];
    if (typeof musicToast === 'function') musicToast(meta.title);
    if (typeof window.mzSyncPlayModeUI === 'function') window.mzSyncPlayModeUI();
  };

  function advanceMusic(fromEnded) {
    const queue = activeQueue.length > 0 ? activeQueue : allSongs;
    if (!queue || queue.length === 0) return;

    if (playMode === 'shuffle') {
      if (queue.length === 1) {
        playSong(queue[0], true, queue);
        return;
      }
      let idx = queue.findIndex(s => s.id === (currentSong && currentSong.id));
      let nextIdx = idx;
      while (nextIdx === idx) nextIdx = Math.floor(Math.random() * queue.length);
      playSong(queue[nextIdx], true, queue);
      return;
    }

    let idx = queue.findIndex(s => s.id === (currentSong && currentSong.id));
    if (idx < 0) idx = -1;
    const nextIdx = idx + 1;

    if (nextIdx < queue.length) {
      playSong(queue[nextIdx], true, queue);
      return;
    }

    if (playMode === 'repeatAll' || !fromEnded) {
      playSong(queue[0], true, queue);
      return;
    }

    // 顺序播放：放到最后一首就停，不替用户从头再来
    pauseMusic();
    const badgeEl = document.getElementById('music-status-badge');
    if (badgeEl) badgeEl.innerText = '这一轮听完了 · 想继续就自己点一首';
  }

  window.nextMusicSong = function() {
    advanceMusic(false);
  };

  window.prevMusicSong = function() {
    const queue = activeQueue.length > 0 ? activeQueue : allSongs;
    if (!queue || queue.length === 0) return;
    if (playMode === 'shuffle' && queue.length > 1) {
      let idx = queue.findIndex(s => s.id === (currentSong && currentSong.id));
      let prevIdx = idx;
      while (prevIdx === idx) prevIdx = Math.floor(Math.random() * queue.length);
      playSong(queue[prevIdx], true, queue);
      return;
    }
    let idx = queue.findIndex(s => s.id === (currentSong && currentSong.id));
    let prevIdx = (idx - 1 + queue.length) % queue.length;
    playSong(queue[prevIdx], true, queue);
  };

  window.seekMusicProgress = function(e) {
    const track = document.getElementById('music-progress-track');
    if (!track || !audio.duration) return;
    const rect = track.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    audio.currentTime = pct * audio.duration;
    updateProgressUI();
  };

  // 收藏/取消收藏当前播放歌曲
  window.toggleFavoriteCurrentSong = function() {
    if (!currentSong) {
      alert('user，当前还没有选中的歌曲哦。');
      return;
    }
    window.toggleFavoriteSong(currentSong.id);
  };

  // 收藏/取消收藏单曲（通用）
  window.toggleFavoriteSong = function(songId) {
    const idx = favoriteSongIds.indexOf(songId);
    let isFavNow = false;
    const song = allSongs.find(s => s.id === songId);
    const songName = song ? song.title : '这首歌';

    if (idx >= 0) {
      favoriteSongIds.splice(idx, 1);
      isFavNow = false;
    } else {
      favoriteSongIds.unshift(songId);
      isFavNow = true;
    }
    saveFavorites();
    updateCurrentFavButtonUI();
    renderPlaylistDrawer();

    // TA心语反馈
    const bubbleEl = document.getElementById('music-live-bubble-text');
    if (bubbleEl) {
      bubbleEl.innerText = isFavNow 
        ? '“《' + songName + '》被你收到心口了……这首歌我们以后多听。”' 
        : '“好，听你的，从红心收藏里拿下来了。”';
    }
  };

  // ================= 抽屉与选项卡管理 =================
  window.toggleMusicPlaylistDrawer = function() {
    const drawer = document.getElementById('music-playlist-drawer');
    if (drawer) {
      drawer.classList.toggle('open');
      if (drawer.classList.contains('open')) {
        renderPlaylistDrawer();
      }
    }
  };

  let musicTabPillAnim = null;
  let musicTabPillReady = false;

  function syncMusicTabPill(animate) {
    const bar = document.querySelector('#page-music .music-drawer-tabs');
    const pill = document.getElementById('music-tab-pill');
    const btn = bar && bar.querySelector('.music-tab-btn.active');
    if (!bar || !pill || !btn || !bar.offsetWidth || !btn.offsetWidth) return;

    if (window.__musicLibTabs) {
      const idx = ['songs', 'fav', 'playlists'].indexOf(btn.id.replace('tab-btn-', ''));
      if (idx >= 0) {
        if (window.__musicLibTabs.index === idx) window.__musicLibTabs.repaint();
        else window.__musicLibTabs.setActive(idx, { silent: true, animate: !!animate });
        return;
      }
    }

    pill.style.removeProperty('--mz-fill-alpha');
    pill.style.removeProperty('--mz-shine-alpha');
    const toLeft = btn.offsetLeft;
    const toTop = btn.offsetTop;
    const toWidth = btn.offsetWidth;
    const toHeight = btn.offsetHeight;
    const canAnimate = !!animate && musicTabPillReady && typeof pill.animate === 'function' &&
      !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    let fromX = 0;
    let fromScale = 1;
    if (canAnimate) {
      try {
        const cs = getComputedStyle(pill);
        const m = cs.transform === 'none' ? new DOMMatrix() : new DOMMatrix(cs.transform);
        fromX = m.m41;
        fromScale = m.a || 1;
      } catch (e) {
        fromX = toLeft;
      }
    }
    if (musicTabPillAnim) {
      try { musicTabPillAnim.cancel(); } catch (e) {}
      musicTabPillAnim = null;
    }

    pill.style.left = '0px';
    pill.style.top = toTop + 'px';
    pill.style.width = toWidth + 'px';
    pill.style.height = toHeight + 'px';
    pill.style.transform = 'translateX(' + toLeft + 'px) scaleX(1)';
    pill.style.opacity = '1';

    if (!canAnimate) {
      musicTabPillReady = true;
      return;
    }

    const distance = toLeft - fromX;
    const midX = fromX + distance * 0.64;
    const midScale = Math.max(fromScale, 1 + Math.min(0.10, 0.05 + Math.abs(distance) / Math.max(1, toWidth) * 0.05));
    musicTabPillAnim = pill.animate([
      { transform: 'translateX(' + fromX + 'px) scaleX(' + fromScale + ')', offset: 0 },
      { transform: 'translateX(' + midX + 'px) scaleX(' + midScale + ')', offset: 0.64 },
      { transform: 'translateX(' + toLeft + 'px) scaleX(1)', offset: 1 }
    ], {
      duration: 175,
      easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.08)'
    });
    musicTabPillAnim.onfinish = function () {
      musicTabPillAnim = null;
      musicTabPillReady = true;
    };
    musicTabPillReady = true;
  }

  window.syncMusicTabPill = syncMusicTabPill;
  window.addEventListener('resize', function () { syncMusicTabPill(false); });

  function musicLibraryTabHasContent(tab) {
    if (tab === 'fav') {
      return favoriteSongIds.some(id => allSongs.some(s => String(s.id) === String(id)));
    }
    if (tab === 'songs') return importedSongs().length > 0;
    if (tab === 'playlists') return customPlaylists.length > 0;
    return false;
  }

  function defaultMusicLibraryTab() {
    let saved = '';
    try { saved = localStorage.getItem(MUSIC_LIBRARY_TAB_KEY) || ''; } catch (e) {}
    if ((saved === 'songs' || saved === 'fav' || saved === 'playlists') &&
        musicLibraryTabHasContent(saved)) {
      return saved;
    }
    // 用户没有手动记忆过：优先红心收藏，其次本地导入，最后歌单分类。
    if (musicLibraryTabHasContent('fav')) return 'fav';
    if (musicLibraryTabHasContent('songs')) return 'songs';
    if (musicLibraryTabHasContent('playlists')) return 'playlists';
    return 'songs';
  }

  function applyInitialMusicLibraryTab() {
    if (musicLibraryTabRestored) return;
    musicLibraryTabRestored = true;
    window.switchMusicTab(defaultMusicLibraryTab(), { skipPill: true, noRemember: true });
  }

  window.switchMusicTab = function(tabName, opts) {
    if (tabName !== 'songs' && tabName !== 'fav' && tabName !== 'playlists') return;
    activeTab = tabName;
    currentViewingFolderId = null; // 切换 Tab 时重置歌单查看

    const btnSongs = document.getElementById('tab-btn-songs');
    const btnFav = document.getElementById('tab-btn-fav');
    const btnPlaylists = document.getElementById('tab-btn-playlists');

    const paneSongs = document.getElementById('pane-songs');
    const panePlaylists = document.getElementById('pane-playlists');

    [btnSongs, btnFav, btnPlaylists].forEach(b => b && b.classList.remove('active'));

    if (tabName === 'songs') {
      if (btnSongs) btnSongs.classList.add('active');
      if (paneSongs) paneSongs.style.display = 'flex';
      if (panePlaylists) panePlaylists.style.display = 'none';
    } else if (tabName === 'fav') {
      if (btnFav) btnFav.classList.add('active');
      if (paneSongs) paneSongs.style.display = 'flex';
      if (panePlaylists) panePlaylists.style.display = 'none';
    } else if (tabName === 'playlists') {
      if (btnPlaylists) btnPlaylists.classList.add('active');
      if (paneSongs) paneSongs.style.display = 'none';
      if (panePlaylists) panePlaylists.style.display = 'flex';
    }

    syncMusicTabPill(!(opts && opts.skipPill));
    if (!(opts && opts.noRemember)) {
      try { localStorage.setItem(MUSIC_LIBRARY_TAB_KEY, tabName); } catch (e) {}
    }
    renderPlaylistDrawer();
  };

  // 进入具体歌单查看
  window.enterFolderView = function(folderId) {
    currentViewingFolderId = folderId;
    const folder = customPlaylists.find(f => f.id === folderId);
    if (!folder) return;

    activeTab = 'songs';
    const paneSongs = document.getElementById('pane-songs');
    const panePlaylists = document.getElementById('pane-playlists');
    if (paneSongs) paneSongs.style.display = 'flex';
    if (panePlaylists) panePlaylists.style.display = 'none';

    renderPlaylistDrawer();
  };

  // 退出歌单内部视图，返回歌单管理
  window.exitFolderView = function() {
    currentViewingFolderId = null;
    window.switchMusicTab('playlists');
  };

  // ================= 歌单分类管理 (新建、删除、加入) =================
  window.createNewPlaylist = function() {
    const inEl = document.getElementById('new-playlist-input');
    const name = inEl ? (inEl.value || '').trim() : '';
    if (!name) {
      alert('user，输入一个歌单名称吧，比如“写代码陪伴曲”或“TA唱的”。');
      return;
    }
    if (customPlaylists.some(p => p.name === name)) {
      alert('已经有一个同名歌单啦，换个更有意思的名字？');
      return;
    }

    const newFolder = {
      id: 'pl-' + Date.now(),
      name: name,
      songIds: []
    };
    customPlaylists.unshift(newFolder);
    savePlaylists();
    if (inEl) inEl.value = '';
    renderPlaylistDrawer();

    const bubbleEl = document.getElementById('music-live-bubble-text');
    if (bubbleEl) {
      bubbleEl.innerText = '“新建好《' + name + '》歌单了。user，挑几首你想存进去的歌？”';
    }
  };

  window.deletePlaylist = function(folderId, event) {
    if (event) event.stopPropagation();
    const folder = customPlaylists.find(f => f.id === folderId);
    if (!folder) return;

    if (!confirm('确定要删除歌单《' + folder.name + '》吗？歌单里的歌曲仍会保留在全部曲库中。')) {
      return;
    }

    customPlaylists = customPlaylists.filter(f => f.id !== folderId);
    savePlaylists();
    if (currentViewingFolderId === folderId) {
      currentViewingFolderId = null;
      window.switchMusicTab('playlists');
    } else {
      renderPlaylistDrawer();
    }
  };

  // 将歌曲移出特定歌单
  window.removeSongFromFolder = function(folderId, songId, event) {
    if (event) event.stopPropagation();
    const folder = customPlaylists.find(f => f.id === folderId);
    if (!folder) return;
    folder.songIds = folder.songIds.filter(id => id !== songId);
    savePlaylists();
    renderPlaylistDrawer();
  };

  // 彻底删除歌曲（从曲库和数据库清除）
  window.deleteSongEntirely = async function(songId, event) {
    if (event) event.stopPropagation();
    const song = allSongs.find(s => s.id === songId);
    if (!song) return;

    if (!confirm('user，要从曲库里彻底移除《' + song.title + '》吗？')) {
      return;
    }

    allSongs = allSongs.filter(s => s.id !== songId);
    favoriteSongIds = favoriteSongIds.filter(id => id !== songId);
    customPlaylists.forEach(f => {
      f.songIds = f.songIds.filter(id => id !== songId);
    });

    if (song.isLocalFav) {
      await deleteSongFromDB(songId);
    }

    saveSongs();
    saveFavorites();
    savePlaylists();

    if (currentSong && currentSong.id === songId) {
      if (allSongs.length > 0) {
        playSong(allSongs[0], true);
      } else {
        pauseMusic();
        audio.src = '';
        currentSong = null;
        updatePlayStateUI();
        updateCurrentFavButtonUI();
      }
    } else {
      renderPlaylistDrawer();
    }
  };

  // ================= 模态窗：添加歌曲到歌单 =================
  let songTargetForFolder = null;

  // 首页推荐歌不一定已经在 allSongs 里；直接拿 currentSong 打开弹窗，
  // 等真正加入歌单时再把它补进曲库，避免“点加号没反应”。
  function ensureSongInLibrary(song) {
    if (!song || !song.id) return null;
    const hit = allSongs.find(s => String(s.id) === String(song.id));
    if (hit) return hit;
    const copy = Object.assign({}, song);
    if (copy.source === 'netease' || String(copy.id).indexOf('ne-') === 0) {
      copy.source = 'netease';
      copy.neId = copy.neId || String(copy.id).replace(/^ne-/, '');
      copy.url = copy.url || '';
    }
    allSongs.unshift(copy);
    saveSongs();
    return copy;
  }

  window.openAddToFolderModalForCurrent = function() {
    if (!currentSong) {
      alert('user，当前没有正在播放的歌曲。');
      return;
    }
    window.openAddToFolderModal(currentSong.id, null, currentSong);
  };

  window.openAddToFolderModal = function(songId, event, songOverride) {
    if (event) event.stopPropagation();
    const targetId = String(songId);
    let song = allSongs.find(s => String(s.id) === targetId) || null;
    if (!song && songOverride && String(songOverride.id) === targetId) song = songOverride;
    if (!song) return;
    songTargetForFolder = song;

    const modal = document.getElementById('music-add-to-folder-modal');
    const titleEl = document.getElementById('add-to-folder-song-name');
    const listEl = document.getElementById('music-modal-folder-list');

    if (titleEl) titleEl.innerText = '目标曲目：《' + song.title + '》';

    if (listEl) {
      if (customPlaylists.length === 0) {
        listEl.innerHTML = '<div style="color: var(--text-muted); font-size: 11px; text-align: center; padding: 10px;">暂无歌单，请在下方快速创建一个～</div>';
      } else {
        listEl.innerHTML = customPlaylists.map(f => {
          const alreadyIn = (f.songIds || []).includes(song.id);
          return `
            <div class="modal-folder-item ${alreadyIn ? 'already-in' : ''}" onclick="toggleSongInFolder('${f.id}', '${song.id}')">
              <span>📁 ${f.name} (${(f.songIds || []).length}首)</span>
              <span>${alreadyIn ? '✓ 已在此歌单' : '＋ 添加'}</span>
            </div>
          `;
        }).join('');
      }
    }

    if (modal) modal.style.display = 'flex';
  };

  window.closeAddToFolderModal = function(event) {
    if (event && event.target && event.target.id !== 'music-add-to-folder-modal') return;
    const modal = document.getElementById('music-add-to-folder-modal');
    if (modal) modal.style.display = 'none';
    songTargetForFolder = null;
  };

  window.toggleSongInFolder = function(folderId, songId) {
    const folder = customPlaylists.find(f => f.id === folderId);
    if (!folder) return;
    if (!folder.songIds) folder.songIds = [];

    const inIdx = folder.songIds.indexOf(songId);
    if (inIdx >= 0) {
      folder.songIds.splice(inIdx, 1);
    } else {
      folder.songIds.push(songId);
      if (songTargetForFolder && String(songTargetForFolder.id) === String(songId)) {
        ensureSongInLibrary(songTargetForFolder);
      }
    }
    savePlaylists();
    renderPlaylistDrawer();
    window.openAddToFolderModal(songId); // 刷新弹窗状态
  };

  window.quickCreateAndAddSong = function() {
    const input = document.getElementById('modal-quick-folder-name');
    const name = input ? (input.value || '').trim() : '';
    if (!name) {
      alert('请输入歌单名称');
      return;
    }
    if (!songTargetForFolder) return;
    ensureSongInLibrary(songTargetForFolder);

    let targetFolder = customPlaylists.find(f => f.name === name);
    if (!targetFolder) {
      targetFolder = {
        id: 'pl-' + Date.now(),
        name: name,
        songIds: [songTargetForFolder.id]
      };
      customPlaylists.unshift(targetFolder);
    } else {
      if (!targetFolder.songIds.includes(songTargetForFolder.id)) {
        targetFolder.songIds.push(songTargetForFolder.id);
      }
    }

    savePlaylists();
    if (input) input.value = '';
    renderPlaylistDrawer();
    window.closeAddToFolderModal();
    alert('已将《' + songTargetForFolder.title + '》加入歌单《' + name + '》！');
  };

  // ================= 渲染抽屉主列表 =================
  function renderPlaylistDrawer() {
    const folderBar = document.getElementById('music-current-folder-bar');
    const folderTitle = document.getElementById('music-current-folder-title');
    const listEl = document.getElementById('music-playlist-list');
    const gridEl = document.getElementById('custom-playlists-grid');

    // 1. 如果当前是歌单分类管理页
    if (activeTab === 'playlists' && !currentViewingFolderId) {
      if (gridEl) {
        if (customPlaylists.length === 0) {
          gridEl.innerHTML = '<div style="color: var(--text-muted); text-align: center; padding: 24px 0; font-size: 12px;">还没有自建歌单哦，快在上方创建一个吧～</div>';
        } else {
          gridEl.innerHTML = customPlaylists.map(f => {
            const count = (f.songIds || []).length;
            return `
              <div class="playlist-folder-card" onclick="enterFolderView('${f.id}')">
                <div class="playlist-folder-icon">📂</div>
                <div class="playlist-folder-info">
                  <div class="playlist-folder-name">${f.name}</div>
                  <div class="playlist-folder-count">共 ${count} 首音乐 · 点击展开</div>
                </div>
                <div class="playlist-folder-actions">
                  <button class="playlist-folder-del-btn" title="删除歌单" onclick="deletePlaylist('${f.id}', event)">🗑️</button>
                </div>
              </div>
            `;
          }).join('');
        }
      }
      return;
    }

    // 2. 歌曲列表渲染（区分：全部歌曲、我喜欢、歌单内部）
    let displaySongs = [];
    if (currentViewingFolderId) {
      const folder = customPlaylists.find(f => f.id === currentViewingFolderId);
      if (folder) {
        if (folderBar) folderBar.style.display = 'flex';
        displaySongs = (folder.songIds || []).map(id => allSongs.find(s => s.id === id)).filter(Boolean);
        if (folderTitle) folderTitle.innerText = '歌单：' + folder.name + ' (' + displaySongs.length + ')';
      }
    } else {
      if (folderBar) folderBar.style.display = 'none';
      if (activeTab === 'fav') {
        displaySongs = favoriteSongIds.map(id => allSongs.find(s => s.id === id)).filter(Boolean);
      } else {
        displaySongs = importedSongs();
      }
    }

    if (!listEl) return;

    if (displaySongs.length === 0) {
      let emptyHint = '还没有本地导入的歌曲。点右上角 ⋯ → 导入本地歌曲，就会出现在这里。';
      if (activeTab === 'fav') emptyHint = '你还没有点过红心收藏，听到喜欢的歌就点一下。';
      else if (currentViewingFolderId) emptyHint = '此歌单还是空的，点击曲库旁边的“➕”添加进去吧！';
      listEl.innerHTML = `<div style="color: var(--text-muted); text-align: center; padding: 30px 0; font-size: 12px;">${emptyHint}</div>`;
      return;
    }

    listEl.innerHTML = displaySongs.map((s) => {
      const isCur = currentSong && currentSong.id === s.id;
      const isFav = favoriteSongIds.includes(s.id);
      return `
        <div class="playlist-song-item ${isCur ? 'active' : ''}" onclick="playSongById('${s.id}')">
          <img class="playlist-song-cover" src="${s.cover || 'https://y.gtimg.cn/music/photo_new/T002R300x300M0000024bjiL2aocxT.jpg'}" alt="cover" />
          <div class="playlist-song-meta">
            <div class="playlist-song-title">${s.title}</div>
            <div class="playlist-song-sub">${s.artist}</div>
          </div>
          <div class="playlist-song-actions" onclick="event.stopPropagation()">
            <button class="song-action-btn ${isFav ? 'faved' : ''}" title="${isFav ? '取消收藏' : '加入我喜欢'}" onclick="toggleFavoriteSong('${s.id}')">
              ${isFav ? '❤️' : '🤍'}
            </button>
            <button class="song-action-btn" title="添加到歌单" onclick="openAddToFolderModal('${s.id}', event)">
              ➕
            </button>
            ${currentViewingFolderId ? `
              <button class="song-action-btn del" title="移出该歌单" onclick="removeSongFromFolder('${currentViewingFolderId}', '${s.id}', event)">
                ✕
              </button>
            ` : `
              <button class="song-action-btn del" title="从曲库移除" onclick="deleteSongEntirely('${s.id}', event)">
                🗑️
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');
  }

  window.playSongById = function(songId) {
    let sourceQueue = importedSongs();
    if (currentViewingFolderId) {
      const folder = customPlaylists.find(f => f.id === currentViewingFolderId);
      if (folder) {
        sourceQueue = (folder.songIds || []).map(id => allSongs.find(s => s.id === id)).filter(Boolean);
      }
    } else if (activeTab === 'fav') {
      sourceQueue = favoriteSongIds.map(id => allSongs.find(s => s.id === id)).filter(Boolean);
    }

    const song = sourceQueue.find(s => s.id === songId) || allSongs.find(s => s.id === songId);
    if (song) {
      playSong(song, true, sourceQueue);
    }
  };

  // ================= 搜索：网易云音乐 =================
  window.searchMusicOnline = async function() {
    const inputEl = document.getElementById('music-search-input');
    if (!inputEl) return;
    const kw = (inputEl.value || '').trim();
    if (!kw) {
      alert('user，输入你想听的歌名或歌手，比如“晴天”或者“周杰伦”。');
      return;
    }

    const badgeEl = document.getElementById('music-status-badge');
    if (badgeEl) badgeEl.innerText = '正在网易云里检索《' + kw + '》…';

    let neoList = [];
    await fetch('/api/music/search?kw=' + encodeURIComponent(kw), { cache: 'no-store' })
      .then(r => r.json())
      .then(d => { neoList = (d && d.songs) || []; })
      .catch(() => {});

    const fresh = [];
    const seen = new Set(allSongs.map(s => s.id));

    neoList.forEach(item => {
      const sid = 'ne-' + item.id;
      if (!sid || seen.has(sid)) return;
      seen.add(sid);
      fresh.push({
        id: sid,
        neId: String(item.id),
        source: 'netease',
        title: item.name,
        artist: (item.artist || '网易云音乐') + ' · 网易云',
        cover: item.cover || '',
        url: ''
      });
    });

    if (fresh.length) {
      allSongs = fresh.concat(allSongs);
      saveSongs();
      renderPlaylistDrawer();
    }
    inputEl.value = '';

    if (neoList.length === 0) {
      alert('网易云没搜到《' + kw + '》，换个关键词试试，或者直接导入本地歌曲。');
      if (badgeEl) badgeEl.innerText = '共同佩戴一副耳机';
      return;
    }

    if (badgeEl) {
      badgeEl.innerText = '网易云 ' + neoList.length + ' 首，点一首才播放' +
        (fresh.length ? '' : '（都已在曲库里）');
    }
  };
  // ================= 本地音频与 VIP 歌曲导入 (持久化至 IndexedDB) =================
  window.handleImportLocalSong = async function(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const fileName = file.name.replace(/\.[^/.]+$/, '');
    const blobUrl = URL.createObjectURL(file);
    const userBg = localStorage.getItem('momo_global_bg') || 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=300&q=80';

    const localSong = {
      id: 'local-' + Date.now(),
      title: fileName,
      artist: 'user的本地收藏 · 顶级无损',
      cover: userBg,
      url: blobUrl,
      isLocalFav: true
    };

    // 永久写入本地 IndexedDB，刷新永不丢失
    await saveSongToDB(localSong, file);

    allSongs.unshift(localSong);
    saveSongs();
    playSong(localSong, true, allSongs);
    alert('已成功将《' + fileName + '》永久存储到小手机中！支持放入歌单随时分类聆听～');
  };

  // 粘贴直链
  window.promptAddMusicUrl = function() {
    const url = prompt('请粘贴你的音频直链 (支持 .mp3 / .flac / .m4a 链接)：');
    if (!url || !url.trim()) return;
    const title = prompt('给这首歌起个名字吧：', 'user喜欢的歌') || '浪漫曲目';

    const customSong = {
      id: 'custom-' + Date.now(),
      title: title,
      artist: 'user的私享音频 · TA伴听',
      cover: 'https://y.gtimg.cn/music/photo_new/T002R300x300M0000024bjiL2aocxT.jpg',
      url: url.trim()
    };

    allSongs.unshift(customSong);
    saveSongs();
    playSong(customSong, true, allSongs);
  };

  // 浪漫情话气泡自定义
  window.changeMusicWishQuote = function() {
    const current = document.getElementById('music-wish-text').innerText;
    const quote = prompt('想对TA说一句什么一起听的情话呢？', current);
    if (quote && quote.trim()) {
      document.getElementById('music-wish-text').innerText = quote.trim();
      localStorage.setItem('momo_music_wish_quote', quote.trim());
    }
  };

  // 初始化音乐播放器
  window.initMusicPlayer = async function() {
    loadPersistedData();

    try {
      const storedLocalSongs = await loadStoredSongsFromDB();
      if (storedLocalSongs && storedLocalSongs.length > 0) {
        storedLocalSongs.forEach(ls => {
          const existIdx = allSongs.findIndex(p => p.id === ls.id || p.title === ls.title);
          if (existIdx >= 0) {
            allSongs[existIdx].url = ls.url; // 重新绑定 Blob URL
            allSongs[existIdx].isLocalFav = true;
          } else {
            allSongs.unshift(ls);
          }
        });
      }
    } catch(e) { console.warn('Restore local songs err:', e); }

    const savedQuote = localStorage.getItem('momo_music_wish_quote');
    if (savedQuote) {
      const qEl = document.getElementById('music-wish-text');
      if (qEl) qEl.innerText = savedQuote;
    }

    // 头像与称谓同步（多源回退，避免各 App 写在不同键上）
    refreshMusicUserUI();

    // 角色侧头像/名字/页头按钮跟着“一起听的人”走
    refreshMusicCompanionUI();

    // 恢复上次的歌单、红心和歌单夹；不要替用户选中或播放任何歌
    // （本文件是启动器异步加载的，DOMContentLoaded 可能已经错过，见文件末尾）
    await repairMissingLibraryRefs();
    applyInitialMusicLibraryTab();
    updatePlayModeUI();
  };

  // ================= 一起听：我这一侧的头像与称谓 =================
  // 站内头像被存在好几个键上（头像仓库写 momo_hero_avatar，别的 App 写 momo_user_avatar，
  // appData 里还有 heroAvatar / userAvatar / hero.userAvatar 三种），这里统一回退着找。
  function musicUserAvatar() {
    const keys = ['momo_user_avatar', 'momo_hero_avatar'];
    for (let i = 0; i < keys.length; i++) {
      try {
        const v = localStorage.getItem(keys[i]);
        if (v && String(v).trim()) return String(v).trim();
      } catch (e) {}
    }
    const a = window.appData || {};
    return a.heroAvatar || a.userAvatar || (a.hero && a.hero.userAvatar) || '';
  }

  function musicUserName() {
    const a = window.appData || {};
    const n = (a.hero && (a.hero.userName || a.hero.userHandle))
      || a.userName || a.userHandle || a.heroName || '';
    return String(n || '').trim() || '我';
  }

  // 没有头像时给一个首字圆，别让卡片空着
  function musicLetterAvatar(text) {
    const raw = String(text || '我').trim() || '我';
    const ch = raw.charAt(0).toUpperCase();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">'
      + '<rect width="80" height="80" fill="#3A3A3C"/>'
      + '<circle cx="40" cy="40" r="39" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="2"/>'
      + '<text x="40" y="53" font-size="34" fill="#F2F2F7" text-anchor="middle" '
      + 'font-family="-apple-system,PingFang SC,sans-serif">' + ch + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  window.refreshMusicUserUI = function () {
    const name = musicUserName();
    const av = musicUserAvatar();
    const avEl = document.getElementById('music-avatar-user');
    const nameEl = document.getElementById('music-name-user');
    if (avEl) {
      const src = av || musicLetterAvatar(name);
      if (avEl.getAttribute('src') !== src) avEl.setAttribute('src', src);
      avEl.setAttribute('alt', '');
      avEl.style.display = '';
    }
    if (nameEl) nameEl.innerText = name;
  };

  // ================= 一起听：和谁一起（同伴层） =================
  function musicCompanionId() {
    return localStorage.getItem('momo_music_companion') || '';
  }

  function musicCompanionChar() {
    if (!window.Companion) return null;
    return window.Companion.byId(musicCompanionId());
  }

  function musicCompanionName() {
    const c = musicCompanionChar() || (window.Companion ? window.Companion.resolve('') : null);
    if (window.Companion) return window.Companion.displayName(c);
    return (window.appData && window.appData.botRemark) || 'TA';
  }

  function musicBotAvatar() {
    const c = musicCompanionChar();
    const byCompanion = (window.Companion && window.Companion.avatarOf(c)) || '';
    return byCompanion
      || localStorage.getItem('momo_bot_avatar')
      || (window.appData && window.appData.botAvatar) || '';
  }

  function musicCompanionFaceHTML() {
    const av = musicBotAvatar();
    if (av) return '<img src="' + av + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
    return '<span style="font-size:13px;">' + (musicCompanionName().charAt(0) || '伴') + '</span>';
  }

  window.refreshMusicCompanionUI = function() {
    const name = musicCompanionName();
    const avatarEl = document.getElementById('music-avatar-bot');
    const nameEl = document.getElementById('music-name-bot');
    const av = musicBotAvatar();
    if (avatarEl && av) avatarEl.src = av;
    if (nameEl) nameEl.innerText = name;

    const btn = document.getElementById('music-companion-btn');
    if (btn) {
      btn.title = '一起听的人：' + name;
      btn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.72"><circle cx="9" cy="8" r="2.8"/><path d="M3.5 19c0-3.1 2.4-5.3 5.5-5.3s5.5 2.2 5.5 5.3"/><circle cx="16.5" cy="9" r="2.2"/><path d="M15 19c0-2.5 1.7-4.2 4-4.2 1.2 0 2.2.4 3 1.1"/></svg>';
    }

    const tag = document.getElementById('music-live-tag');
    if (tag) tag.innerText = musicCompanionId() ? ('💬 ' + name + '的耳语') : '💬 角色耳语';

    // 发卡入口跟着聊天对象走（卡片出现在微信聊天里，那边是谁就发给谁）
    const chatName = String((window.appData && window.appData.botRemark) || 'TA').trim().split(/\s+/)[0] || 'TA';
    const shareBtn = document.getElementById('music-share-open-btn');
    const inviteBtn = document.getElementById('music-invite-open-btn');
    if (shareBtn) shareBtn.title = '分享这首歌给' + chatName;
    if (inviteBtn) inviteBtn.title = '邀' + chatName + '一起听';
    const recipient = document.getElementById('mz-share-recipient');
    if (recipient) recipient.innerText = chatName;
    if (document.getElementById('mz-music-chat')) {
      refreshMusicChatUI();
      renderMusicChat();
    }
  };

  window.openMusicCompanionPicker = function() {
    if (!window.Companion || !window.Companion.openPicker) return;
    window.Companion.openPicker(musicCompanionId(), function(id) {
      window.switchMusicCompanion(id);
    }, {
      title: '这段路和谁一起听',
      defaultName: (window.appData && window.appData.botRemark) || 'TA',
      defaultTag: '默认同伴',
      defaultAvatar: localStorage.getItem('momo_bot_avatar') || (window.appData && window.appData.botAvatar) || ''
    });
  };

  window.switchMusicCompanion = function(id) {
    id = String(id == null ? '' : id);
    if (id === musicCompanionId()) {
      if (window.Companion && window.Companion.closePicker) window.Companion.closePicker();
      return;
    }
    localStorage.setItem('momo_music_companion', id);
    window.refreshMusicCompanionUI();
    if (window.Companion && window.Companion.closePicker) window.Companion.closePicker();
    // 换成新人时，旧耳语不要留在气泡里冒充他说的
    const bubble = document.getElementById('music-live-bubble-text');
    const name = musicCompanionName();
    if (bubble) {
      bubble.innerText = musicCompanionId()
        ? ('“换我了？耳机分你一半，我是' + name + '。”')
        : ('“还是我。耳机一直给你留着。”');
    }
  };

  // ================= 一起听耳边气泡对话 =================
  // ================= 把歌发给角色（分享卡 / 一起听邀请卡） =================
  function musicChatOwner() {
    const hub = window.appData || {};
    const c = window.Companion ? window.Companion.resolve('') : null;
    const name = String((window.Companion ? window.Companion.displayName(c) : '') || hub.botRemark || 'TA').trim().split(/\s+/)[0];
    return name || 'TA';
  }

  function musicChatOwnerId() {
    try { return localStorage.getItem('momo_active_char') || ''; } catch (e) { return ''; }
  }

  function musicToast(msg) {
    let el = document.getElementById('mz-music-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mz-music-toast';
      el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:120px;z-index:10000;'
        + 'background:rgba(250,248,244,.94);color:#171614;font-size:13px;padding:9px 16px;border-radius:20px;'
        + 'box-shadow:0 8px 28px rgba(52,38,24,.18);border:1px solid rgba(23,22,20,.06);'
        + 'opacity:0;transition:opacity .22s;pointer-events:none;';
      document.body.appendChild(el);
    }
    el.innerText = msg;
    el.style.opacity = '1';
    clearTimeout(el.__t);
    el.__t = setTimeout(function () { el.style.opacity = '0'; }, 2200);
  }
  window.musicToast = musicToast;

  // mode: 'share' 只发音乐卡片 | 'invite' 邀请一起听
  let musicShareSending = false;
  let musicShareDefaultMode = 'share';

  function musicShareSong() {
    return (typeof currentSong !== 'undefined' && currentSong) || null;
  }

  function musicShareCover(song) {
    if (!song) return '';
    try {
      const custom = song.id ? localStorage.getItem('mz_cover_' + String(song.id)) : '';
      if (custom) return custom;
    } catch (e) {}
    return song.cover || '';
  }

  window.openMusicShareSheet = function (mode) {
    const song = musicShareSong();
    if (!song) { musicToast('先放一首歌再分享'); return; }
    musicShareDefaultMode = (mode === 'invite') ? 'invite' : 'share';

    const owner = musicChatOwner();
    const coverEl = document.getElementById('mz-share-cover');
    const titleEl = document.getElementById('mz-share-title');
    const artistEl = document.getElementById('mz-share-artist');
    const recipientEl = document.getElementById('mz-share-recipient');
    const noteEl = document.getElementById('mz-share-note');
    const replyEl = document.getElementById('mz-share-reply');
    const cover = musicShareCover(song);

    if (coverEl) {
      coverEl.classList.remove('has-image');
      coverEl.style.backgroundImage = '';
      coverEl.dataset.cover = cover || '';
      if (cover) {
        const testCover = new Image();
        testCover.onload = function () {
          if (coverEl.dataset.cover !== cover) return;
          coverEl.style.backgroundImage = 'url("' + cover.replace(/"/g, '%22') + '")';
          coverEl.classList.add('has-image');
        };
        testCover.onerror = function () {
          if (coverEl.dataset.cover !== cover) return;
          coverEl.classList.remove('has-image');
          coverEl.style.backgroundImage = '';
        };
        testCover.src = cover;
      }
    }
    if (titleEl) titleEl.innerText = song.title || '这首歌';
    if (artistEl) artistEl.innerText = String(song.artist || '').split('·')[0].trim() || '未署名';
    if (recipientEl) recipientEl.innerText = owner;
    if (noteEl) noteEl.value = '';
    if (replyEl) replyEl.checked = true;

    const sheet = document.getElementById('mz-share-sheet');
    if (sheet) sheet.classList.add('open');
  };

  window.closeMusicShareSheet = function (ev) {
    const sheet = document.getElementById('mz-share-sheet');
    if (!sheet) return;
    if (ev && ev.target !== sheet) return;
    sheet.classList.remove('open');
  };

  window.confirmMusicShare = function (mode) {
    const song = musicShareSong();
    if (!song) { musicToast('先放一首歌再分享'); return; }
    const noteEl = document.getElementById('mz-share-note');
    const replyEl = document.getElementById('mz-share-reply');
    window.sendMusicCardToChar(mode || musicShareDefaultMode, {
      note: noteEl ? noteEl.value : '',
      reply: replyEl ? replyEl.checked : true
    });
  };

  window.sendMusicCardToChar = function(mode, options) {
    if (musicShareSending) return;
    const song = musicShareSong();
    if (!song) { musicToast('先放一首歌再发'); return; }
    const hub = window.appData;
    if (!hub) { musicToast('聊天还没准备好，稍后再试'); return; }
    if (!Array.isArray(hub.chatHistory)) hub.chatHistory = [];

    const opts = options || {};
    const note = String(opts.note == null ? '' : opts.note).trim().slice(0, 60);
    const wantReply = opts.reply !== false;
    const invite = mode === 'invite';
    const card = {
      kind: invite ? 'music_invite' : 'music',
      songId: song.id || '',
      title: song.title || '这首歌',
      artist: song.artist || '',
      desc: (String(song.artist || '').split('·')[0].trim() || '未署名') + (invite ? ' · 想和你一起听' : ' · 分享给你'),
      cover: musicShareCover(song),
      brand: invite ? '一起听邀请' : '音乐卡片',
      brandIcon: invite ? '🎧' : '🎵'
    };
    const content = (note ? note + '\n' : '') + '[SHARECARD:' + JSON.stringify(card) + ']';
    const t = (typeof getNowStr === 'function') ? getNowStr() : '刚刚';
    hub.chatHistory.push({ role: 'user', content: content, time: t });

    musicShareSending = true;
    try {
      if (typeof window.saveChatHistoryNow === 'function') window.saveChatHistoryNow();
      else localStorage.setItem('momo_chat_history', JSON.stringify(hub.chatHistory.slice(-50)));
    } catch (e) {}
    setTimeout(function () { musicShareSending = false; }, 900);

    const owner = musicChatOwner();
    const sentMsg = invite ? ('邀请已发到和' + owner + '的聊天') : ('音乐卡片已发到和' + owner + '的聊天');
    musicToast(sentMsg + (wantReply ? '，等TA回你' : ''));

    // 先把所有浮层收掉，切到微信聊天，让用户立刻看到那张卡
    const sheet = document.getElementById('mz-share-sheet');
    if (sheet) sheet.classList.remove('open');
    if (typeof mzCloseMoreSheet === 'function') mzCloseMoreSheet();
    if (typeof mzClosePlayer === 'function') mzClosePlayer();

    setTimeout(function () {
      if (typeof window.openPage === 'function') window.openPage('page-chat');
      if (typeof window.scrollChatToBottom === 'function') window.scrollChatToBottom();
      if (wantReply && !window.__groupMode && typeof window.triggerChatAiReply === 'function') {
        setTimeout(function () {
          try { window.triggerChatAiReply(); } catch (e) {}
        }, 420);
      }
    }, 320);
  };

  // 角色常会写「歌手 - 歌名」，曲库里的字段却是 title=歌名、artist=歌手；
  // 只按 title 全等会匹配不到。这里把两种顺序、分隔符和大小写都兼容掉。
  function musicNormName(value) {
    return String(value || '').toLowerCase()
      .replace(/[（）()【】\[\]「」『』“”"'’]/g, '')
      .replace(/[\s·•・\-–—_/|]+/g, '')
      .trim();
  }

  function musicTitleParts(value) {
    return String(value || '')
      .split(/\s*[-–—·•・|]\s*/)
      .map(function(s) { return s.trim(); })
      .filter(Boolean);
  }

  function findSongInLibrary(card) {
    if (!card) return null;
    const list = (typeof allSongs !== 'undefined' && allSongs) || [];
    const title = String(card.title || '').trim();
    const artist = String(card.artist || '').trim();
    const wantId = String(card.songId || '').trim();

    if (wantId) {
      for (let i = 0; i < list.length; i++) {
        if (String(list[i].id) === wantId) return list[i];
      }
    }
    if (!title && !artist) return null;

    const titleKey = musicNormName(title);
    const artistKey = musicNormName(artist);

    // 1. 歌名完全相同
    for (let i = 0; i < list.length; i++) {
      if (titleKey && musicNormName(list[i].title) === titleKey) return list[i];
    }

    // 2. 「歌名 - 歌手」「歌手 - 歌名」两种顺序
    const combos = [];
    if (artist) {
      combos.push(title + ' - ' + artist, artist + ' - ' + title);
    }
    for (let i = 0; i < list.length; i++) {
      const songTitle = musicNormName(list[i].title);
      const songArtist = musicNormName(list[i].artist);
      const joinedA = songTitle + songArtist;
      const joinedB = songArtist + songTitle;
      for (let c = 0; c < combos.length; c++) {
        const combo = musicNormName(combos[c]);
        if (combo && (combo === joinedA || combo === joinedB)) return list[i];
      }
    }

    // 3. 卡片标题里已经写了「歌手 - 歌名」，拆开后再对一次
    const parts = musicTitleParts(title);
    if (parts.length >= 2) {
      for (let p = 0; p < parts.length - 1; p++) {
        for (let q = p + 1; q < parts.length; q++) {
          const a = musicNormName(parts[p]);
          const b = musicNormName(parts[q]);
          if (!a || !b) continue;
          for (let i = 0; i < list.length; i++) {
            const songTitle = musicNormName(list[i].title);
            const songArtist = musicNormName(list[i].artist);
            if (songTitle === a && (!songArtist || songArtist.indexOf(b) >= 0 || b.indexOf(songArtist) >= 0)) return list[i];
            if (songTitle === b && (!songArtist || songArtist.indexOf(a) >= 0 || a.indexOf(songArtist) >= 0)) return list[i];
          }
        }
      }
    }

    // 4. 最后才做包含匹配，避免把「南」误配成「南一」
    if (titleKey.length >= 2) {
      for (let i = 0; i < list.length; i++) {
        const songTitle = musicNormName(list[i].title);
        if (!songTitle) continue;
        if (songTitle.indexOf(titleKey) >= 0 || titleKey.indexOf(songTitle) >= 0) {
          if (!artistKey || !musicNormName(list[i].artist) || musicNormName(list[i].artist).indexOf(artistKey) >= 0) return list[i];
        }
      }
    }
    return null;
  }

  window.isSharedSongPlayable = function(card) {
    return !!findSongInLibrary(card);
  };

  // 点卡片播放：优先按 id 找，没有再按歌名 / 歌手 - 歌名
  window.playSharedSong = function(card) {
    if (!card) return false;
    const hit = findSongInLibrary(card);
    if (!hit) { musicToast('这首歌不在这台手机的曲库里'); return false; }
    if (typeof openPage === 'function') openPage('page-music');
    if (typeof mzOpenPlayer === 'function') mzOpenPlayer();
    try { playSong(hit, true); } catch (e) {}
    return true;
  };

  // 接受邀请：先确认这首歌真的能放，能放才切一起听、才算“答应了”
  window.acceptMusicInvite = function(card) {
    const already = !!(window.Companion && window.Companion.isAccepted && window.Companion.isAccepted(card));
    const played = window.playSharedSong(card);
    if (!played) {
      musicToast((card && card.title ? '《' + card.title + '》' : '这首歌') + '不在曲库里，换一首吧');
      return false;
    }
    if (window.switchMusicCompanion) window.switchMusicCompanion(musicChatOwnerId());
    if (window.Companion && window.Companion.markAccepted) window.Companion.markAccepted(card);
    const name = musicCompanionName();
    const bubble = document.getElementById('music-live-bubble-text');
    if (bubble) bubble.innerText = '“耳机我戴上了，开始吧。”';
    musicToast('已和' + name + '一起听');
    if (!already && typeof window.renderSystemNotice === 'function') {
      window.renderSystemNotice('已和' + name + '一起听《' + ((card && card.title) || '这首歌') + '》');
    }
    if (typeof window.refreshChatCardStates === 'function') window.refreshChatCardStates();
    return true;
  };

  // 给 AI 看的曲库摘要（只给歌名+歌手，让它照抄，别自己编）
  window.musicCatalogForAi = function(limit) {
    const list = (typeof allSongs !== 'undefined' && allSongs) || [];
    const n = limit || 8;
    const nowPlaying = (typeof currentSong !== 'undefined' && currentSong) || null;
    const parts = [];
    if (nowPlaying && nowPlaying.title) {
      const artist = String(nowPlaying.artist || '').split('·')[0].trim();
      parts.push((nowPlaying.title || '') + (artist ? (' - ' + artist) : '') + '（正在听）');
    }
    list.forEach(function(s) {
      if (nowPlaying && s.title === nowPlaying.title) return;
      if (parts.length >= n) return;
      const artist = String(s.artist || '').split('·')[0].trim();
      parts.push((s.title || '') + (artist ? (' - ' + artist) : ''));
    });
    return parts.join('；');
  };

  // ===== 聊天工具：点歌 / 播放控制 =====
  function musicToolNoticeStart(key, label) {
    try {
      if (window.__momToolNotice && typeof window.__momToolNotice.start === 'function') {
        return window.__momToolNotice.start(key, label);
      }
    } catch (e) {}
    return null;
  }

  function musicToolNoticeEnd(handle, ok) {
    try {
      if (window.__momToolNotice && typeof window.__momToolNotice.end === 'function') {
        window.__momToolNotice.end(handle, !!ok);
      }
    } catch (e) {}
  }

  function musicToolNorm(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[《》〈〉「」『』“”"'‘’·•\-—_（）()\[\]【】,，.。!！?？:：;；、\s]/g, '');
  }

  function musicToolFindSong(query) {
    const list = (typeof allSongs !== 'undefined' && allSongs) || [];
    const q = musicToolNorm(query);
    if (!q || /^(随便|随机|你选|你来|都行|any|random)$/.test(q)) {
      return list.length ? list[Math.floor(Math.random() * list.length)] : null;
    }
    let best = null;
    let bestScore = 0;
    for (let i = 0; i < list.length; i++) {
      const s = list[i] || {};
      const title = musicToolNorm(s.title);
      const artist = musicToolNorm(s.artist);
      const both = title + artist;
      let score = 0;
      if (title && title === q) score = 120;
      else if (both && both === q) score = 110;
      else if (title && q.indexOf(title) >= 0) score = 90 + title.length;
      else if (title && title.indexOf(q) >= 0) score = 80 + q.length;
      else if (artist && artist === q) score = 60;
      else if (both && both.indexOf(q) >= 0) score = 50 + q.length;
      if (score > bestScore) { bestScore = score; best = s; }
    }
    return best;
  }

  function musicToolSongLine(song) {
    const title = (song && song.title) || (currentSong && currentSong.title) || '这首歌';
    const artist = String((song && song.artist) || (currentSong && currentSong.artist) || '').split('·')[0].trim();
    return '《' + title + '》' + (artist ? ('（' + artist + '）') : '');
  }

  function musicToolPlaying() {
    try { return !!(window.mzBridge && window.mzBridge.playing()); } catch (e) { return false; }
  }

  window.__momRunPlaySong = async function(query) {
    const handle = musicToolNoticeStart('play_song', '点歌');
    try {
      const list = (typeof allSongs !== 'undefined' && allSongs) || [];
      if (!list.length) {
        musicToolNoticeEnd(handle, false);
        return '这台手机的曲库还是空的，暂时没法点歌。';
      }
      const hit = musicToolFindSong(query);
      if (!hit) {
        musicToolNoticeEnd(handle, false);
        return '曲库里没有找到《' + String(query || '').trim() + '》。换一首曲库里有的歌吧。';
      }
      const ok = await playSong(hit, true, allSongs);
      if (!ok) {
        musicToolNoticeEnd(handle, false);
        return musicToolSongLine(hit) + ' 暂时放不出来，换一首试试。';
      }
      await new Promise(function (resolve) { setTimeout(resolve, 280); });
      const playing = musicToolPlaying();
      musicToolNoticeEnd(handle, true);
      const line = musicToolSongLine(hit);
      return '已经切到' + line + '。' + (playing ? '正在播放。' : '要是没声音，点一下播放键就行。');
    } catch (e) {
      musicToolNoticeEnd(handle, false);
      return '这次点歌没成功，换一首试试。';
    }
  };

  window.__momRunMusicControl = async function(action) {
    const raw = String(action || '').trim().toLowerCase();
    let act = raw;
    if (raw === 'next_song' || raw === '下一首') act = 'next';
    if (raw === 'prev_song' || raw === '上一首') act = 'prev';
    if (raw === 'stop' || raw === '暂停') act = 'pause';
    if (raw === 'play' || raw === 'continue' || raw === '继续') act = 'resume';
    const handle = musicToolNoticeStart('music_control', '音乐');
    try {
      const beforeId = currentSong && currentSong.id;
      if (act === 'next') window.nextMusicSong();
      else if (act === 'prev') window.prevMusicSong();
      else if (act === 'pause') { if (musicToolPlaying()) window.togglePlayMusic(); }
      else if (act === 'resume') { if (!musicToolPlaying()) window.togglePlayMusic(); }
      else {
        musicToolNoticeEnd(handle, false);
        return '这个音乐操作我没听懂。';
      }
      await new Promise(function (resolve) { setTimeout(resolve, 320); });
      const after = currentSong || null;
      if (!after) {
        musicToolNoticeEnd(handle, false);
        return '现在没有正在播放的歌可控制。';
      }
      if ((act === 'next' || act === 'prev') && beforeId && after.id === beforeId && !musicToolPlaying()) {
        musicToolNoticeEnd(handle, true);
        return '已经是这一轮的最后一首了。';
      }
      const playing = musicToolPlaying();
      musicToolNoticeEnd(handle, true);
      if (act === 'pause') return '已经暂停' + musicToolSongLine(after) + '。';
      if (act === 'resume') return '继续播放' + musicToolSongLine(after) + '。';
      return '已经切到' + musicToolSongLine(after) + '。' + (playing ? '正在播放。' : '要是没声音，点一下播放键就行。');
    } catch (e) {
      musicToolNoticeEnd(handle, false);
      return '这次音乐控制没成功。';
    }
  };

  // 角色在聊天里输出的轻标记 [MUSIC_INVITE:歌名] / [MUSIC_SHARE:歌名]
  // 换成通用分享卡标记，渲染层不用再写一套
  window.musicCardMarkerToShareCard = function(text) {
    if (!text || text.indexOf('[MUSIC_') < 0) return text;
    function build(titleRaw, invite) {
      const want = String(titleRaw || '').trim().replace(/^["“”']|["“”']$/g, '');
      const hit = findSongInLibrary({ title: want });
      if (!hit) {
        // 找不到就不假装能播：给一张明确写着“曲库没有”的卡，点一下只提示换歌。
        const missing = {
          kind: invite ? 'music_invite_missing' : 'music_missing',
          title: want || '这首歌',
          artist: '',
          desc: '曲库里没有这首歌',
          cover: '',
          brand: '曲库提示',
          brandIcon: '🎵',
          missing: true
        };
        return '[SHARECARD:' + JSON.stringify(missing) + ']';
      }
      const card = {
        kind: invite ? 'music_invite' : 'music',
        songId: hit.id || '',
        title: hit.title || want || '这首歌',
        artist: hit.artist || '',
        desc: (String(hit.artist || '').split('·')[0].trim() || '未署名') + (invite ? ' · 邀你一起听' : ' · 分享给你'),
        cover: musicShareCover(hit),
        brand: invite ? '一起听邀请' : '音乐分享',
        brandIcon: invite ? '🎧' : '🎵'
      };
      return '[SHARECARD:' + JSON.stringify(card) + ']';
    }
    return String(text)
      .replace(/\[MUSIC_INVITE\s*[:：]\s*([^\]\n]+)\]/g, function(m, t) { return build(t, true); })
      .replace(/\[MUSIC_SHARE\s*[:：]\s*([^\]\n]+)\]/g, function(m, t) { return build(t, false); });
  };

  window.openMusicWhisperInput = function() {
    const bar = document.getElementById('music-whisper-bar');
    if (bar) {
      bar.style.display = 'flex';
      const inEl = document.getElementById('music-whisper-input');
      if (inEl) inEl.focus();
    }
  };

  window.closeMusicWhisperInput = function() {
    const bar = document.getElementById('music-whisper-bar');
    if (bar) bar.style.display = 'none';
  };

  // ================= 一起听：耳语与对话 =================
  function musicWhisperStoreKey() {
    const id = musicCompanionId();
    return 'momo_music_whisper' + (id ? '_' + id : '_default');
  }

  function musicChatClean(text) {
    return String(text || '')
      .replace(/^「🎧[^」]*」[：:]\s*/, '')
      .replace(/^“|”$/g, '')
      .trim();
  }

  function musicChatNowStr() {
    if (typeof getNowStr === 'function') return getNowStr();
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function musicChatHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(musicWhisperStoreKey()) || '[]');
      return Array.isArray(arr) ? arr.filter(function (x) { return x && x.content; }) : [];
    } catch (e) { return []; }
  }

  function markMusicListenChat() {
    try {
      if (window.Archive && typeof window.Archive.markListenChat === 'function') window.Archive.markListenChat();
    } catch (e) {}
  }

  function pushMusicWhisperLine(role, content) {
    const timeStr = musicChatNowStr();
    try {
      const arr = JSON.parse(localStorage.getItem(musicWhisperStoreKey()) || '[]');
      arr.push({ role: role, content: content, time: timeStr });
      localStorage.setItem(musicWhisperStoreKey(), JSON.stringify(arr.slice(-80)));
    } catch (e) {}
    if (musicCompanionId()) return; // 换了伴，就不写进微信主聊天，免得串台
    const dataHub = (typeof window.appData !== 'undefined' && window.appData) || (typeof appData !== 'undefined' && appData) || {};
    if (dataHub.chatHistory) {
      dataHub.chatHistory.push({ role: role, content: content, time: timeStr });
      try {
        if (typeof window.saveChatHistoryNow === 'function') window.saveChatHistoryNow();
        else localStorage.setItem('momo_chat_history', JSON.stringify(dataHub.chatHistory.slice(-50)));
      } catch (e) {}
    }
  }

  function musicWhisperFallbackText(userText) {
    if (userText) return '“听到了……' + String(userText).slice(0, 10) + '，靠过来点，我都在。”';
    const pool = [
      '“这首歌的前奏很舒服，戴着耳机慢慢听吧。”',
      '“耳机分你一半，今天想听什么都陪你。”',
      '“很适合现在氛围的一首歌，安安静静听一会儿。”',
      '“旋律停了我也在，随时想听就点开。”',
      '“有你一起听，再平常的歌也觉得格外好听。”'
    ];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  async function requestMusicWhisperReply(userText) {
    const dataHub = (typeof window.appData !== 'undefined' && window.appData) || (typeof appData !== 'undefined' && appData) || {};
    const apiKey = dataHub.apiKey || localStorage.getItem('momo_api_key') || '';
    const apiBase = dataHub.apiBase || localStorage.getItem('momo_api_base') || 'https://api.openai.com/v1';
    const model = dataHub.model || localStorage.getItem('momo_api_model') || 'deepseek-chat';
    if (!apiKey) return '';

    try {
      let cleanBase = apiBase.replace(/\/+$/, '');
      if (!cleanBase.endsWith('/chat/completions')) cleanBase += '/chat/completions';

      const userDisplayName = (window.appData && window.appData.hero && window.appData.hero.userName) || '用户';
      const compChar = musicCompanionChar();
      const compPersona = (window.Companion && window.Companion.persona(compChar)) || '';
      const botDisplayName = musicCompanionName();
      const song = currentSong || { title: '这首歌' };

      // 发送这一刻，把耳机里正在唱的当前句和下一句一起交给角色；
      // 歌词服务没加载好、这首歌没歌词、或 state 还停在上一首时，宁可不提，避免串歌词。
      const lyricPair = (window.MzLyrics && typeof window.MzLyrics.pair === 'function') ? window.MzLyrics.pair() : ['', ''];
      const lyricNow = String((lyricPair && lyricPair[0]) || '').trim();
      const lyricNext = String((lyricPair && lyricPair[1]) || '').trim();
      const lyricState = (window.MzLyrics && typeof window.MzLyrics.state === 'function') ? window.MzLyrics.state() : null;
      const songTitle = String(song.title || '').trim();
      const lyricFresh = !!lyricNow && (!lyricState || !lyricState.title || lyricState.title === songTitle);
      const lyricClause = lyricFresh
        ? ('此刻耳机里正唱到：“' + lyricNow + '”' + (lyricNext ? '，下一句是：“' + lyricNext + '”' : '') + '。')
        : '';

      let promptInstruction = '【情境】：你正和' + userDisplayName + '共戴一副耳机听《' + song.title + '》。' + lyricClause + '对方贴着你耳边说了：“' + userText + '”。';
      promptInstruction += '请以' + botDisplayName + '的身份，像在聊天框里一样自然回复1到2句（总共40字以内，只输出回复，不要引号、不要旁白）。' + (lyricFresh ? '可以顺着当前歌词的情绪轻轻接住，但不要生硬复述整句歌词。' : '');

      const whisperSystem = compPersona
        ? ('你是' + botDisplayName + '。\n' + compPersona
          + '\n【场景约束】你们共用一副耳机听歌，说话要贴着耳朵、很轻、很短。'
          + '\n【禁止】不要旁白、不要动作描写、不要解释、不要AI套话、不要自称“本角色/助手”。')
        : '你是用户的专属伴侣。输出简短真切的耳边陪伴语，不要AI套话。';

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const resp = await fetch(cleanBase, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: whisperSystem },
            { role: 'user', content: promptInstruction }
          ],
          temperature: 0.85,
          max_tokens: 90
        })
      });

      clearTimeout(timeoutId);
      if (!resp.ok) return '';
      const data = await resp.json();
      let reply = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
      reply = reply.replace(/<(?:thought|think)>[\s\S]*?<\/(?:thought|think)>/gi, '').trim();
      reply = reply.replace(/^“|”$/g, '');
      return reply;
    } catch (err) {
      console.warn('Whisper fetch fallback:', err);
      return '';
    }
  }

  // 旧版底部耳语条保留兼容；新界面统一从对话页进来
  window.sendMusicWhisper = async function() {
    const inEl = document.getElementById('music-whisper-input');
    const userText = inEl ? (inEl.value || '').trim() : '';
    if (inEl) inEl.value = '';
    closeMusicWhisperInput();

    const bubbleTextEl = document.getElementById('music-live-bubble-text');
    const song = currentSong || { title: '这首歌' };
    if (bubbleTextEl) {
      bubbleTextEl.innerHTML = '<span class="whisper-loading-wrap">正在耳边温存思索<span class="whisper-dot-pulse"></span><span class="whisper-dot-pulse"></span><span class="whisper-dot-pulse"></span></span>';
    }
    if (userText) {
      markMusicListenChat();
      pushMusicWhisperLine('user', '「🎧 一起听《' + song.title + '》耳语」：' + userText);
    }

    let reply = '';
    if (userText) reply = await requestMusicWhisperReply(userText);
    if (!reply) {
      await new Promise(function (r) { setTimeout(r, 600); });
      reply = musicWhisperFallbackText(userText);
    }
    if (bubbleTextEl) bubbleTextEl.innerText = '“' + reply.replace(/^“|”$/g, '') + '”';
    pushMusicWhisperLine('assistant', '「🎧 一起听耳语」：' + reply.replace(/^“|”$/g, ''));
  };

  /* ---------------- 一起听 · 对话 UI ---------------- */
  let musicChatSending = false;

  function musicChatAvatarSrc() {
    return musicBotAvatar() || musicLetterAvatar(musicCompanionName());
  }

  function musicChatScrollBottom() {
    const list = document.getElementById('mz-chat-list');
    if (list) list.scrollTop = list.scrollHeight;
  }

  function appendMusicChatMessage(role, content, time, opts) {
    const list = document.getElementById('mz-chat-list');
    if (!list) return null;
    const empty = list.querySelector('.mz-chat-empty');
    if (empty) empty.remove();
    const row = document.createElement('div');
    row.className = 'mz-chat-row ' + (role === 'assistant' ? 'bot' : 'user');
    if (role === 'assistant') {
      const face = document.createElement('img');
      face.className = 'mz-chat-face';
      face.src = musicChatAvatarSrc();
      face.alt = '';
      face.onerror = function () { this.style.display = 'none'; };
      row.appendChild(face);
    }
    const bubble = document.createElement('div');
    bubble.className = 'mz-chat-bubble';
    bubble.textContent = musicChatClean(content);
    const meta = document.createElement('span');
    meta.className = 'mz-chat-meta';
    meta.textContent = time || musicChatNowStr();
    bubble.appendChild(meta);
    row.appendChild(bubble);
    list.appendChild(row);
    if (!opts || !opts.noScroll) musicChatScrollBottom();
    return row;
  }

  function renderMusicChat() {
    const list = document.getElementById('mz-chat-list');
    if (!list) return;
    list.innerHTML = '';
    const history = musicChatHistory();
    if (!history.length) {
      list.innerHTML = '<div class="mz-chat-empty"><em>🎧</em><b>耳机分你一半</b>想说什么，就在这儿说。TA会贴着耳朵回你。</div>';
      return;
    }
    history.slice(-80).forEach(function (m) {
      appendMusicChatMessage(m.role, m.content, m.time, { noScroll: true });
    });
    requestAnimationFrame(musicChatScrollBottom);
  }

  function refreshMusicChatUI() {
    const name = musicCompanionName();
    const avatar = musicChatAvatarSrc();
    const title = document.getElementById('mz-chat-title');
    const sub = document.getElementById('mz-chat-sub');
    const headAvatar = document.getElementById('mz-chat-head-avatar');
    if (title) title.textContent = '一起听 · 对话';
    if (sub) sub.textContent = '和 ' + name + ' 在一起 · 共用一副耳机';
    if (headAvatar) {
      headAvatar.src = avatar;
      headAvatar.alt = name;
    }
  }

  function syncMusicChatNowPlaying() {
    const song = currentSong || (window.mzBridge ? window.mzBridge.current() : null);
    const list = document.getElementById('mz-chat-list');
    if (!list) return;
    const title = document.getElementById('mz-chat-song');
    const artist = document.getElementById('mz-chat-artist');
    const cover = document.getElementById('mz-chat-cover');
    const bg = document.getElementById('mz-chat-bg');
    const timeEl = document.getElementById('mz-chat-time');
    const progress = document.getElementById('mz-chat-now-progress');
    const play = document.getElementById('mz-chat-play');
    if (title) title.textContent = song ? (song.title || '未命名') : '还没在听';
    if (artist) artist.textContent = song ? (song.artist || '') : '点一首歌开始';
    const disk = document.getElementById('music-disk-cover');
    const art = (disk && disk.src) || (song && song.cover) || '';
    if (cover && art && cover.getAttribute('data-src') !== art) {
      cover.src = art;
      cover.setAttribute('data-src', art);
    }
    if (bg && art && bg.getAttribute('data-src') !== art) {
      bg.style.backgroundImage = 'url("' + art + '")';
      bg.setAttribute('data-src', art);
    }
    const cur = (audio && audio.currentTime) || 0;
    const dur = (audio && audio.duration) || 0;
    if (timeEl) timeEl.textContent = formatTime(cur) + (dur ? ' / ' + formatTime(dur) : '');
    if (progress && dur > 0) progress.style.width = Math.min(100, (cur / dur) * 100) + '%';
    if (play) play.setAttribute('data-playing', isPlaying ? 'true' : 'false');
  }

  window.openMusicChat = function (event) {
    if (event) { event.preventDefault(); event.stopPropagation(); }
    const player = document.getElementById('mz-player');
    if (!player || !player.classList.contains('open')) {
      if (window.mzOpenPlayer) window.mzOpenPlayer();
    }
    if (window.mzCloseQueue) window.mzCloseQueue();
    if (window.closeMusicWhisperInput) window.closeMusicWhisperInput();
    refreshMusicChatUI();
    syncMusicChatNowPlaying();
    renderMusicChat();
    const chat = document.getElementById('mz-music-chat');
    if (chat) {
      chat.classList.add('open');
      chat.setAttribute('aria-hidden', 'false');
    }
    setTimeout(function () {
      syncMusicChatNowPlaying();
      musicChatScrollBottom();
    }, 220);
  };

  window.closeMusicChat = function () {
    const chat = document.getElementById('mz-music-chat');
    if (chat) {
      chat.classList.remove('open');
      chat.setAttribute('aria-hidden', 'true');
    }
    const input = document.getElementById('mz-chat-input');
    if (input) input.blur();
  };

  window.mzChatTogglePlay = function (event) {
    if (event) { event.preventDefault(); event.stopPropagation(); }
    if (window.togglePlayMusic) window.togglePlayMusic();
    setTimeout(syncMusicChatNowPlaying, 120);
  };

  window.sendMusicChatMessage = async function () {
    if (musicChatSending) return;
    const input = document.getElementById('mz-chat-input');
    const sendBtn = document.getElementById('mz-chat-send');
    const userText = input ? (input.value || '').trim() : '';
    if (!userText) return;

    musicChatSending = true;
    if (sendBtn) sendBtn.disabled = true;
    if (input) input.value = '';

    const song = currentSong || { title: '这首歌' };
    markMusicListenChat();
    pushMusicWhisperLine('user', '「🎧 一起听《' + song.title + '》耳语」：' + userText);
    appendMusicChatMessage('user', userText, musicChatNowStr());

    const list = document.getElementById('mz-chat-list');
    let typing = null;
    if (list) {
      typing = document.createElement('div');
      typing.className = 'mz-chat-row bot';
      typing.innerHTML = '<img class="mz-chat-face" src="' + musicChatAvatarSrc() + '" alt="" /><div class="mz-chat-bubble"><span class="mz-chat-typing"><i></i><i></i><i></i></span></div>';
      list.appendChild(typing);
      musicChatScrollBottom();
    }

    let reply = await requestMusicWhisperReply(userText);
    if (!reply) {
      await new Promise(function (r) { setTimeout(r, 500); });
      reply = musicWhisperFallbackText(userText);
    }
    if (typing) typing.remove();
    reply = reply.replace(/^“|”$/g, '').trim();
    pushMusicWhisperLine('assistant', '「🎧 一起听耳语」：' + reply);
    appendMusicChatMessage('assistant', reply, musicChatNowStr());

    const bubble = document.getElementById('music-live-bubble-text');
    if (bubble) bubble.innerText = '“' + reply + '”';
    musicChatSending = false;
    if (sendBtn) sendBtn.disabled = false;
  };


  // 供新版 UI 层（music-ui.js）读取数据与触发播放，不改动任何播放逻辑
  // 播放列表只看不改曲库：移除只影响本次 activeQueue，不会删歌。
  window.mzBridge = {
    songs: () => allSongs,
    playlists: () => customPlaylists,
    favoriteIds: () => favoriteSongIds,
    current: () => currentSong,
    playing: () => isPlaying,
    minutes: () => musicListeningMinutes(),
    playMode: () => playMode,
    setPlayMode: (mode) => {
      if (!PLAY_MODE_META[mode]) return false;
      playMode = mode;
      try { localStorage.setItem('momo_music_play_mode', playMode); } catch (e) {}
      updatePlayModeUI();
      return true;
    },
    queue: () => activeQueue.slice(),
    removeFromQueue: (id) => {
      if (!activeQueue.length) activeQueue = allSongs.slice();
      const idx = activeQueue.findIndex(s => String(s.id) === String(id));
      if (idx < 0) return false;
      // 当前这首不从队列里抽走，避免正在放的声音和列表高亮断开
      if (currentSong && String(activeQueue[idx].id) === String(currentSong.id)) return false;
      activeQueue.splice(idx, 1);
      return true;
    },
    play: (song, ctx) => playSong(song, true, ctx || null, true)
  };

  // 启动器是异步插入本文件的，DOMContentLoaded 往往已经过去；
  // 直接判断 readyState，错过就立刻初始化，否则刷新后曲库/红心/歌单夹都是空的。
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { initMusicPlayer(); }, { once: true });
  } else {
    initMusicPlayer();
  }
})();
