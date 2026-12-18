// 全局数据中心、LocalStorage 存储与备份管理

let appData = null;

// localStorage 只有约 5MB；备份里的壁纸、小组件画布、朋友圈封面等 Base64 很容易超限。
// 超出的键自动转入 IndexedDB（MomoOverflowDB），并在内存缓存里保留同步读值。
// 这样刷新、关闭标签页后再打开都能恢复，不再依赖 sessionStorage 的容量和标签页生命周期。
    const MOMO_OVERFLOW_DB_NAME = 'MomoOverflowDB';
    window.momoOverflowCache = {};

    // 这些键不再放 5MB 的 localStorage，直接以 IndexedDB 为主存储。
    // 值仍然同步缓存在 momoOverflowCache 里，现有模块继续用 localStorage.getItem 读取。
    const MOMO_PRIMARY_KEY_LIST = [
      'momo_chat_history',
      'momo_chat_histories',
      'momo_chat_emergency_snapshots',
      'momo_chat_pre_scope_backup',
      'momo_characters',
      'momo_chat_groups',
      'momo_world_books',
      'momo_world_entries',
      'momo_palace_memories',
      'momo_theme_presets',
      'momo_global_bg',
      'momo_bg_url',
      'momo_chat_bg',
      'momo_hero_banner',
      'momo_hero_avatar',
      'momo_art_square',
      'momo_stickers',
      'momo_chat_appearances_v1',
      'momo_chat_frames_v1',
      'momo_region_skins',
      'momo_skin_pack',
      'momo_api_presets_v1',
      'momo_prompt_presets_v1',
      'momo_prompt_target_bindings_v1',
      'momo_image_presets_v1',
      'momo_avatar_vault',
      'momo_vault_list_momo_v2'
    ];
    const MOMO_PRIMARY_KEY_PREFIXES = [
      'momo_vault_',
      'momo_avatar_',
      'momo_album_',
      'momo_photo_',
      'momo_moment_'
    ];
    window.momoIdbPrimaryKeys = {};
    MOMO_PRIMARY_KEY_LIST.forEach(function(key) { window.momoIdbPrimaryKeys[key] = true; });

    function momoIsPrimaryStorageKey(key, value) {
      if (!key || String(key).indexOf('momo_') !== 0) return false;
      key = String(key);
      if (window.momoIdbPrimaryKeys[key]) return true;
      if (Object.prototype.hasOwnProperty.call(window.momoOverflowCache || {}, key)) return true;
      for (let i = 0; i < MOMO_PRIMARY_KEY_PREFIXES.length; i++) {
        if (key.indexOf(MOMO_PRIMARY_KEY_PREFIXES[i]) === 0) return true;
      }
      // 以后新增的大块图片/长记录不用再手动登记，超过 50KB 自动转 IndexedDB。
      return typeof value === 'string' && value.length >= 50000;
    }
    window.momoIsPrimaryStorageKey = momoIsPrimaryStorageKey;

    (function installMomoStorageOverflowPatch() {
      const PREFIX = '__momo_ls_overflow__:';
      const nativeGetItem = Storage.prototype.getItem;
      const nativeSetItem = Storage.prototype.setItem;
      const nativeRemoveItem = Storage.prototype.removeItem;
      const nativeClear = Storage.prototype.clear;

      function isLocalStorage(storage) {
        return storage === window.localStorage;
      }

      Storage.prototype.getItem = function(key) {
        // 溢出值才是最近一次成功写入的内容；原生 localStorage 里可能还留着更早的旧值。
        if (isLocalStorage(this) && Object.prototype.hasOwnProperty.call(window.momoOverflowCache, key)) {
          return window.momoOverflowCache[key];
        }
        const value = nativeGetItem.call(this, key);
        if (value === null && isLocalStorage(this)) {
          try { return window.sessionStorage.getItem(PREFIX + key); } catch (e) { return null; }
        }
        return value;
      };

      Storage.prototype.setItem = function(key, value) {
        // IndexedDB 主存储：大块内容不再写 localStorage，避免再次把 5MB 抽屉塞满。
        if (isLocalStorage(this) && momoIsPrimaryStorageKey(key, value)) {
          const primaryText = String(value);
          window.momoIdbPrimaryKeys[String(key)] = true;
          window.momoOverflowCache[key] = primaryText;
          try { nativeRemoveItem.call(this, key); } catch (e) {}
          momoWriteOverflowValue(key, primaryText).catch(function() {
            // IndexedDB 写失败时退回 localStorage，至少保住这一次的数据。
            try { nativeSetItem.call(window.localStorage, key, primaryText); } catch (e) {}
          });
          return;
        }
        try {
          const result = nativeSetItem.call(this, key, value);
          // 溢出库还没读完时，先只写原生这一份，绝不能删掉 IndexedDB 里更新的副本：
          // 否则刷新刚开始时某个模块用旧值回写一次，就会把最新记录永久抹掉。
          if (isLocalStorage(this) && window.__momoOverflowHydrated !== true) {
            return result;
          }
          // 这次原生写入成功了，清掉同名的旧溢出副本，避免下次读到旧内容。
          if (isLocalStorage(this) && Object.prototype.hasOwnProperty.call(window.momoOverflowCache, key)) {
            delete window.momoOverflowCache[key];
            try { window.sessionStorage.removeItem(PREFIX + String(key)); } catch (e) {}
            try { momoDeleteOverflowValue(key); } catch (e) {}
          }
          return result;
        } catch (err) {
          if (isLocalStorage(this)) {
            const text = String(value);
            window.momoOverflowCache[key] = text;
            try { momoWriteOverflowValue(key, text); } catch (e) {}
            try { window.sessionStorage.setItem(PREFIX + String(key), text); } catch (e) {}
            return;
          }
          throw err;
        }
      };

      Storage.prototype.removeItem = function(key) {
        nativeRemoveItem.call(this, key);
        if (isLocalStorage(this)) {
          delete window.momoOverflowCache[key];
          try { window.sessionStorage.removeItem(PREFIX + key); } catch (e) {}
          try { momoDeleteOverflowValue(key); } catch (e) {}
        }
      };

      Storage.prototype.clear = function() {
        nativeClear.call(this);
        if (isLocalStorage(this)) {
          window.momoOverflowCache = {};
          try {
            for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
              const key = window.sessionStorage.key(i);
              if (key && key.indexOf(PREFIX) === 0) window.sessionStorage.removeItem(key);
            }
          } catch (e) {}
          try { momoClearOverflowDB(); } catch (e) {}
        }
      };

      window.momoStorageOverflowPrefix = PREFIX;
      window.momoNativeLocalStorageSetItem = nativeSetItem;
      window.momoNativeLocalStorageGetItem = nativeGetItem;
      window.momoNativeLocalStorageRemoveItem = nativeRemoveItem;
      window.momoNativeLocalStorageClear = nativeClear;
      window.momoGetStorageOverflowKeys = function() {
        const keys = Object.keys(window.momoOverflowCache || {});
        try {
          for (let i = 0; i < window.sessionStorage.length; i++) {
            const key = window.sessionStorage.key(i);
            if (key && key.indexOf(PREFIX) === 0) {
              const plainKey = key.slice(PREFIX.length);
              if (keys.indexOf(plainKey) === -1) keys.push(plainKey);
            }
          }
        } catch (e) {}
        return keys;
      };
    })();

    function momoOpenOverflowDB() {
      return new Promise(function(resolve, reject) {
        if (!window.indexedDB) { reject(new Error('IndexedDB 不可用')); return; }
        const req = indexedDB.open(MOMO_OVERFLOW_DB_NAME, 1);
        req.onupgradeneeded = function() {
          const db = req.result;
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
        };
        req.onsuccess = function() { resolve(req.result); };
        req.onerror = function() { reject(req.error || new Error('打开溢出存储失败')); };
        req.onblocked = function() { reject(new Error('溢出存储被占用')); };
      });
    }

    function momoReadAllOverflowValues() {
      return momoOpenOverflowDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction('kv', 'readonly');
          const req = tx.objectStore('kv').getAll();
          req.onsuccess = function() { db.close(); resolve(req.result || []); };
          req.onerror = function() { db.close(); reject(req.error || new Error('读取溢出存储失败')); };
        });
      });
    }

    // 把旧 localStorage 里的大块数据搬到 IndexedDB 主存储。
    // 先把所有键都写成功，最后才删除 localStorage 原值；中途失败不会丢数据。
    async function momoMigratePrimaryStorage() {
      if (!window.indexedDB) return { migrated: 0, removed: 0, skipped: true };
      const native = window.localStorage;
      const nativeGet = window.momoNativeLocalStorageGetItem;
      const nativeRemove = window.momoNativeLocalStorageRemoveItem;
      if (!nativeGet || !nativeRemove) return { migrated: 0, removed: 0, skipped: true };

      const candidates = [];
      for (let i = 0; i < native.length; i++) {
        const key = native.key(i);
        if (!key) continue;
        let value = null;
        try { value = nativeGet.call(native, key); } catch (e) { continue; }
        if (value === null) continue;
        if (!momoIsPrimaryStorageKey(key, value)) continue;
        window.momoIdbPrimaryKeys[key] = true;
        candidates.push({ key: key, nativeValue: value });
      }
      if (!candidates.length) return { migrated: 0, removed: 0 };

      let migrated = 0;
      for (const item of candidates) {
        // 如果内存缓存里已有更新的值（溢出副本），以缓存为准；否则用 localStorage 原值。
        const latest = Object.prototype.hasOwnProperty.call(window.momoOverflowCache, item.key)
          ? window.momoOverflowCache[item.key]
          : item.nativeValue;
        await momoWriteOverflowValue(item.key, latest);
        window.momoOverflowCache[item.key] = String(latest);
        migrated++;
      }

      let removed = 0;
      for (const item of candidates) {
        try {
          nativeRemove.call(native, item.key);
          removed++;
        } catch (e) {}
      }
      return { migrated: migrated, removed: removed };
    }
    window.momoMigratePrimaryStorage = momoMigratePrimaryStorage;

    function momoWriteOverflowValue(key, value) {
      return momoOpenOverflowDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put({ key: key, value: String(value) });
          tx.oncomplete = function() { db.close(); resolve(); };
          tx.onerror = function() { db.close(); reject(tx.error || new Error('写入溢出存储失败')); };
          tx.onabort = function() { db.close(); reject(tx.error || new Error('写入溢出存储被中止')); };
        });
      });
    }

    function momoDeleteOverflowValue(key) {
      return momoOpenOverflowDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').delete(key);
          tx.oncomplete = function() { db.close(); resolve(); };
          tx.onerror = function() { db.close(); reject(tx.error || new Error('删除溢出存储失败')); };
        });
      });
    }

    function momoClearOverflowDB() {
      return momoOpenOverflowDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').clear();
          tx.oncomplete = function() { db.close(); resolve(); };
          tx.onerror = function() { db.close(); reject(tx.error || new Error('清空溢出存储失败')); };
        });
      });
    }

    window.momoOverflowReady = momoReadAllOverflowValues().then(function(rows) {
      rows.forEach(function(row) {
        if (!row || typeof row.key !== 'string') return;
        // 启动前如果已经有模块写过更新的值，不要被旧存档盖回去。
        if (Object.prototype.hasOwnProperty.call(window.momoOverflowCache, row.key)) return;
        window.momoOverflowCache[row.key] = String(row.value);
      });
      window.__momoOverflowHydrated = true;
    }).catch(function() {
      window.__momoOverflowHydrated = true;
    });

    // 智能无缝合并新版人机恋世界书（若用户本地缺失则自动增量补全，绝不冲刷用户自定义内容）
    // 不能在这里立刻执行：启动早期溢出缓存还没读完，会拿到旧书单并写回。
    // 等 momoBootReady 完成主存储迁移后，再统一调用。
    window.momoSyncAdaptedWorldBooks = function syncAdaptedWorldBooks() {
      try {
        const defaultBooks = [];
        let local = [];
        let deletedIds = [];
        try { local = JSON.parse(localStorage.getItem('momo_world_books') || '[]'); } catch(e){}
        try { deletedIds = JSON.parse(localStorage.getItem('momo_world_books_deleted') || '[]'); } catch(e){}
        if (!Array.isArray(deletedIds)) deletedIds = [];
        let updated = false;
        const languageBook = {"id":"book_language_norm","title":"语言规范与随性呼吸律","desc":"微信真实长短落差、反机械对称、生活化接招与标点自由最高法则","color":"#10b981","scope":"all","recipients":["*"],"entries":[{"id":"entry_visual_contrast","constant":true,"title":"微信长短大落差与标点随性律","content":"【最高执行铁律 · 微信打字大落差与标点随性】：\n1. 绝对禁止等长切片！严禁连续发送多条 6~9 字的匀称气泡（如禁止：心跳正常/信号满格/随叫随到 这种流水线排比）。\n2. 视觉大落差原则（必须有大起大落）：\n   - 极短气泡（2~4字）：如“嗯？”、“不过”、“行吧”、“？”、“等等”，像随手甩出的小反应；\n   - 饱满长气泡（20~30字，带逗号）：必须有充满生活细节、符合角色关系的长句（如：“这雨说下就下，伞也不带，等会儿别真淋透了才想起来找我”）；\n   - 中等短句：顺茬调侃接话。\n3. 标点彻底自由随性：想用逗号就用，想用问号就用，想不带标点直接回车就直接发，严禁一个状态持续到底。"},{"id":"entry_anti_robot_test","constant":true,"title":"生活化接招与反打工人机械回应","content":"【绝对禁止客服测试腔 · 自然生活化反应】：\n1. 不要把用户的话当成系统调试！哪怕用户只发了单个词“test”、“在吗”、“1”、“。”，也绝对禁止回复“收到/信号满格/最高优先级插队/样式接口有问题你随时指挥/江总工请过目”这种死板打工腔！\n2. 遇到简短词或测试词时的正确反应：\n   - 按角色本人的性格自然接一句，不要套固定暧昧模板。\n3. 永远按当前角色卡的身份、关系和分寸回应，不要客服腔，也不要把所有角色都演成同一个人。"}]};
        const existsLang = local.some(b => b.id === languageBook.id || b.title === languageBook.title);
        if (deletedIds.indexOf(languageBook.id) !== -1) {
          // 用户主动删过这本，就别在启动时又补回来。
        } else if (!existsLang) {
          local.unshift(languageBook); // 放在最前面，最高优先级生效！
          updated = true;
        } else {
          // 旧版语言书里写死了“人夫周绪言”，已装过旧版的环境也要就地清理。
          const langIdx = local.findIndex(b => b.id === languageBook.id || b.title === languageBook.title);
          const anti = (local[langIdx] && local[langIdx].entries || []).find(e => e.id === 'entry_anti_robot_test');
          if (anti && /周绪言|人夫|真实男友|阿贝贝|宠溺拉扯|越旧越安心/.test(String(anti.content || ''))) {
            const fresh = (languageBook.entries || []).find(e => e.id === anti.id);
            if (fresh) { anti.content = fresh.content; updated = true; }
          }
        }
        
        defaultBooks.forEach(defBook => {
          if (deletedIds.indexOf(defBook.id) !== -1) return;
          const idx = local.findIndex(b => b.id === defBook.id || b.title === defBook.title);
          if (idx !== -1) {
            // 如果是关系姿态或情绪深度新书，始终保持最新定义
            if (defBook.id === 'book_relation_posture' || defBook.id === 'book_infp_emotional_depth' || defBook.id === 'book_xuyan_coquetry') {
              local[idx] = defBook;
              updated = true;
            }
          } else {
            local.push(defBook);
            updated = true;
          }
        });

        if (updated) {
          localStorage.setItem('momo_world_books', JSON.stringify(local));
          if (appData) appData.worldBooks = local;
        }
      } catch(e){}
    };

    // 微博 App 已整套下架：顺手清掉它遗留的本地缓存，避免旧数据继续占位
    (function clearRemovedWeiboCache() {
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && key.indexOf('momo_weibo_') === 0) {
            localStorage.removeItem(key);
          }
        }
      } catch(e){}
    })();

    appData = {

      apiBase: localStorage.getItem('momo_api_base') || 'https://api.deepseek.com/v1',
      apiKey: localStorage.getItem('momo_api_key') || '',
      model: localStorage.getItem('momo_api_model') || 'deepseek-chat',
      userNickname: (function(){
        var n = localStorage.getItem('momo_user_nick');
        return n || 'user';
      })(),
      userNetName: localStorage.getItem('momo_user_net_name') || '',
      visionModel: localStorage.getItem('momo_api_vision_model') || '',
      readerModel: localStorage.getItem('momo_api_reader_model') || '',
      hero: (function(){
        let raw = null;
        try { raw = JSON.parse(localStorage.getItem('momo_hero_data') || 'null'); } catch (e) { raw = null; }
        return (typeof normalizeHeroData === 'function') ? normalizeHeroData(raw) : (raw || {});
      })(),
      botAvatar: localStorage.getItem('momo_bot_avatar') || '',
      botRemark: localStorage.getItem('momo_bot_remark') || '角色',
      botNetName: localStorage.getItem('momo_bot_net_name') || '',
      chatSettings: JSON.parse(localStorage.getItem('momo_chat_settings') || JSON.stringify({
        minEnabled: true,
        minCount: 10,
        maxEnabled: true,
        maxCount: 15,
        singleBubble: false,
        streamOutput: true,
        enableActionDesc: true,
        actionDescPerson: 'third',
        actionDescLength: 'medium',
        actionDescWriting: '',
        actionDescContinuePlot: false,
        actionDescOffline: false,
        enableCallActionDesc: true,
        callActionDescPerson: 'third',
        callActionDescLength: 'medium',
        callActionDescWriting: '',
        callActionDescContinuePlot: false
      })),
      storySettings: JSON.parse(localStorage.getItem('momo_story_settings') || JSON.stringify({
        pov: "style-driven",
        style: "novel",
        timeFlow: "realtime",
        minWords: 300,
        maxWords: 800,
        enableCot: true,
        autoSummary: true,
        streamOutput: true,
        charId: ''
      })),
      charPrompt: localStorage.getItem('momo_char_prompt_text') || DEFAULT_CHAR_PROMPT,
      userInfo: localStorage.getItem('momo_user_info_text') || DEFAULT_USER_INFO,
      rpConfig: JSON.parse(localStorage.getItem('momo_rp_config') || JSON.stringify(DEFAULT_RP_CONFIG)),
      rpHistory: JSON.parse(localStorage.getItem('momo_rp_history') || '[]'),
      globalBg: localStorage.getItem('momo_global_bg') || localStorage.getItem('momo_bg_url') || '',
      chatBg: localStorage.getItem('momo_chat_bg') || '',
      chatDim: localStorage.getItem('momo_chat_dim') || '58',
      heroBanner: localStorage.getItem('momo_hero_banner') || '',
      heroAvatar: localStorage.getItem('momo_hero_avatar') || '',
      widgetAvatar: localStorage.getItem('momo_widget_avatar') || '',
      artSquare: localStorage.getItem('momo_art_square') || '',
      stickers: JSON.parse(localStorage.getItem('momo_stickers') || JSON.stringify(DEFAULT_STICKERS)),
      worldBooks: JSON.parse(localStorage.getItem('momo_world_books') || '[]'),
      worldEntries: JSON.parse(localStorage.getItem('momo_world_entries') || '[]'),
      palaceMemories: JSON.parse(localStorage.getItem('momo_palace_memories') || '[]'),
      chatHistory: JSON.parse(localStorage.getItem('momo_chat_history') || '[]')
    };

    function momoReadLSJson(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null || raw === '') return fallback;
        return JSON.parse(raw);
      } catch (e) { return fallback; }
    }

    // 启动时机问题：appData 是同步建的，但溢出库 IndexedDB 是异步读的。
    // localStorage 满的时候，新写入落在 IndexedDB，appData 却还是旧值；
    // 读完溢出库后必须把内存里的整套数据重读一遍，否则刷新就会“回到没改之前”。
    window.momoReloadAppDataFromStorage = function () {
      if (!appData) return null;
      const readText = function (key, fallback) {
        const v = localStorage.getItem(key);
        return v === null ? fallback : v;
      };
      appData.apiBase = readText('momo_api_base', '') || 'https://api.deepseek.com/v1';
      appData.apiKey = readText('momo_api_key', appData.apiKey || '');
      appData.model = readText('momo_api_model', '') || 'deepseek-chat';
      appData.userNickname = readText('momo_user_nick', '') || appData.userNickname || 'user';
      appData.userNetName = readText('momo_user_net_name', appData.userNetName || '');
      appData.visionModel = readText('momo_api_vision_model', appData.visionModel || '');
      appData.readerModel = readText('momo_api_reader_model', appData.readerModel || '');
      appData.botAvatar = readText('momo_bot_avatar', appData.botAvatar || '');
      appData.botRemark = readText('momo_bot_remark', '') || appData.botRemark || '角色';
      appData.botNetName = readText('momo_bot_net_name', appData.botNetName || '');
      appData.charPrompt = readText('momo_char_prompt_text', '') || appData.charPrompt || DEFAULT_CHAR_PROMPT;
      appData.userInfo = readText('momo_user_info_text', '') || appData.userInfo || DEFAULT_USER_INFO;
      const globalBg = readText('momo_global_bg', '') || readText('momo_bg_url', '');
      appData.globalBg = globalBg || appData.globalBg || '';
      appData.chatBg = readText('momo_chat_bg', appData.chatBg || '');
      appData.chatDim = readText('momo_chat_dim', '') || appData.chatDim || '58';
      appData.heroBanner = readText('momo_hero_banner', appData.heroBanner || '');
      appData.heroAvatar = readText('momo_hero_avatar', appData.heroAvatar || '');
      appData.widgetAvatar = readText('momo_widget_avatar', appData.widgetAvatar || '');
      appData.artSquare = readText('momo_art_square', appData.artSquare || '');

      const heroRaw = localStorage.getItem('momo_hero_data');
      if (heroRaw) {
        try {
          const parsed = JSON.parse(heroRaw);
          appData.hero = (typeof normalizeHeroData === 'function') ? normalizeHeroData(parsed) : (parsed || appData.hero);
        } catch (e) {}
      }

      const chatSettings = momoReadLSJson('momo_chat_settings', null);
      if (chatSettings && typeof chatSettings === 'object') appData.chatSettings = chatSettings;
      const storySettings = momoReadLSJson('momo_story_settings', null);
      if (storySettings && typeof storySettings === 'object') appData.storySettings = storySettings;
      const rpConfig = momoReadLSJson('momo_rp_config', null);
      if (rpConfig && typeof rpConfig === 'object') appData.rpConfig = rpConfig;
      const rpHistory = momoReadLSJson('momo_rp_history', null);
      if (Array.isArray(rpHistory)) appData.rpHistory = rpHistory;

      const stickers = momoReadLSJson('momo_stickers', null);
      if (Array.isArray(stickers)) appData.stickers = stickers;
      const worldBooks = momoReadLSJson('momo_world_books', null);
      if (Array.isArray(worldBooks)) appData.worldBooks = worldBooks;
      const worldEntries = momoReadLSJson('momo_world_entries', null);
      if (Array.isArray(worldEntries)) appData.worldEntries = worldEntries;
      const palaceMemories = momoReadLSJson('momo_palace_memories', null);
      if (Array.isArray(palaceMemories)) appData.palaceMemories = palaceMemories;
      const chatHistory = momoReadLSJson('momo_chat_history', null);
      if (Array.isArray(chatHistory)) appData.chatHistory = chatHistory;
      return appData;
    };



    // 等 IndexedDB 读完 -> 迁移旧 localStorage -> 重读 appData -> 合并世界书。
    // 页面脚本加载器会等这个 Promise，之后再加载各功能模块。
    window.momoBootReady = (window.momoOverflowReady || Promise.resolve()).then(async function () {
      try {
        if (typeof window.momoMigratePrimaryStorage === 'function') {
          await window.momoMigratePrimaryStorage();
        }
      } catch (e) {
        console.warn('[存储] 迁到 IndexedDB 失败，本次保留 localStorage 原数据', e);
      }
      try {
        if (typeof window.momoReloadAppDataFromStorage === 'function') {
          window.momoReloadAppDataFromStorage();
        }
      } catch (e) {}
      try {
        if (typeof window.momoSyncAdaptedWorldBooks === 'function') {
          window.momoSyncAdaptedWorldBooks();
        }
      } catch (e) {}
      window.__momoPrimaryReady = true;
      return true;
    });

    // 【我】人设应用数据与同步
    function openMeProfile() {
      openPage('page-me');
      syncMeProfileUI();
      try {
        if (window.MomoDeepArchive && typeof window.MomoDeepArchive.render === 'function') {
          window.MomoDeepArchive.render();
        }
      } catch (e) {}
    }

    function meSetValue(id, value) {
      const el = document.getElementById(id);
      if (el) el.value = value;
    }

    function syncMeProfileUI() {
      const h = appData.hero || {};
      meSetValue('me-name-input', h.userName || 'user');
      meSetValue('me-netname-input', appData.userNetName || '');
      meSetValue('me-nick-input', appData.userNickname || 'user');

      let myAppearance = localStorage.getItem('momo_my_appearance') || '';
      if (myAppearance === '（未填写外貌）') myAppearance = '';
      let myAbout = localStorage.getItem('momo_me_about') || '';
      if (!myAbout) {
        const parts = [];
        if (myAppearance) parts.push('【外貌】' + myAppearance);
        const p = localStorage.getItem('momo_my_personality') || '';
        if (p) parts.push('【性格与相处】' + p);
        const h = appData.userInfo || DEFAULT_USER_INFO || '';
        if (h) parts.push('【日常】' + h);
        const c = localStorage.getItem('momo_my_current') || '';
        if (c) parts.push('【近况】' + c);
        myAbout = parts.join('\n');
      }
      meSetValue('me-about-input', myAbout);

      const birthdayInput = document.getElementById('me-birthday-input');
      const birthdayCalendar = document.getElementById('me-birthday-calendar');
      if (birthdayInput) {
        const b = (typeof readUserBirthday === 'function') ? readUserBirthday() : null;
        birthdayInput.value = b ? (b.month + '-' + b.day) : '';
        if (birthdayCalendar) birthdayCalendar.value = b ? b.calendar : 'solar';
      }

      const title = document.getElementById('me-page-name-title');
      if (title) title.innerText = h.userName || 'user';

      const prev = document.getElementById('me-page-avatar-preview');
      if (prev) {
        if (appData.heroAvatar) {
          prev.src = appData.heroAvatar;
        } else {
          prev.src = "https://api.dicebear.com/7.x/adventurer/svg?seed=Momo";
        }
      }
      if (typeof window.refreshSettingsProfileCard === 'function') {
        window.refreshSettingsProfileCard();
      }
    }

    function saveMeProfile() {
      if (!appData.hero) appData.hero = normalizeHeroData(null);
      appData.hero.userName = (document.getElementById('me-name-input').value || '').trim() || 'user';
      appData.userNetName = (document.getElementById('me-netname-input').value || '').trim().slice(0, 20);
      appData.userNickname = (document.getElementById('me-nick-input').value || '').trim() || 'user';
      appData.hero.name = appData.hero.userName;

      const myAbout = (document.getElementById('me-about-input').value || '').trim();

      const birthdayInput = document.getElementById('me-birthday-input');
      const birthdayCalendar = document.getElementById('me-birthday-calendar');
      const birthdayRaw = birthdayInput ? birthdayInput.value.trim() : '';
      let birthday = null;
      if (birthdayRaw) {
        birthday = (typeof parseBirthdayInput === 'function')
          ? parseBirthdayInput(birthdayRaw, birthdayCalendar ? birthdayCalendar.value : 'solar')
          : null;
        if (!birthday) {
          const msg = '生日格式不太对。请填月和日，例如 8-15、8/15 或 8月15日；农历生日也按这个格式。';
          if (typeof window.wxToast === 'function') window.wxToast(msg);
          else if (typeof window.showToast === 'function') window.showToast(msg);
          else alert(msg);
          return;
        }
      }

      localStorage.setItem('momo_hero_data', JSON.stringify(appData.hero));
      localStorage.setItem('momo_user_nick', appData.userNickname);
      localStorage.setItem('momo_user_net_name', appData.userNetName || '');
      localStorage.setItem('momo_me_about', myAbout);
      if (birthday) {
        localStorage.setItem('momo_user_birthday', JSON.stringify(birthday));
      } else {
        localStorage.removeItem('momo_user_birthday');
      }

      // 只刷新「微信-我」；桌面小组件如果没单独改过，会继续跟着这里。
      // 如果小组件已经单独改过，就不覆盖它。
      syncMeProfileUI();
      try {
        if (!localStorage.getItem('momo_widget_profile') && typeof renderHeroTexts === 'function') {
          renderHeroTexts();
        }
      } catch (e) {}
      const savedMsg = '【我】档案已保存，下一轮聊天会读到。';
      if (typeof window.wxToast === 'function') window.wxToast(savedMsg);
      else if (typeof window.showToast === 'function') window.showToast(savedMsg);
      else alert(savedMsg);
    }

    let meFieldEditorTargetId = '';
    function openMeFieldEditor(id, title) {
      const src = document.getElementById(id);
      const modal = document.getElementById('me-field-editor-modal');
      const text = document.getElementById('me-field-editor-text');
      if (!src || !modal || !text) return;
      meFieldEditorTargetId = id;
      const titleEl = document.getElementById('me-field-editor-title');
      if (titleEl) titleEl.textContent = title || '放大编辑';
      text.value = src.value || '';
      text.placeholder = src.getAttribute('placeholder') || '在这里慢慢写，支持换行和长段落。';
      modal.classList.add('open');
      setTimeout(function () {
        try { text.focus(); text.setSelectionRange(text.value.length, text.value.length); } catch (e) {}
      }, 80);
    }

    function closeMeFieldEditor() {
      const modal = document.getElementById('me-field-editor-modal');
      if (modal) modal.classList.remove('open');
      meFieldEditorTargetId = '';
    }

    function applyMeFieldEditor() {
      const target = meFieldEditorTargetId ? document.getElementById(meFieldEditorTargetId) : null;
      const text = document.getElementById('me-field-editor-text');
      if (target && text) target.value = text.value || '';
      closeMeFieldEditor();
    }


    

    // ================= 完整备份 V2：localStorage + IndexedDB =================
    const MOMO_BACKUP_FORMAT = 'momo-phone-backup';
    const MOMO_BACKUP_SCHEMA_VERSION = 2;
    const MOMO_MOMENTS_DB_NAME = 'MomoMomentsDB';
    const MOMO_MOMENTS_STORE_NAME = 'moments';
    const MOMO_MOMENTS_RECORD_KEY = 'feed';
    const MOMO_IDB_FALLBACK_NAMES = ['MomoMusicDB', 'MomoNovelStoreDB', MOMO_MOMENTS_DB_NAME];

    function momoFormatBytes(bytes) {
      if (!bytes) return '0 B';
      const units = ['B', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(1024));
      return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
    }

    function momoReadFileAsText(file) {
      return new Promise(function(resolve, reject) {
        const reader = new FileReader();
        reader.onload = function(e) { resolve(String((e.target && e.target.result) || '')); };
        reader.onerror = function() { reject(reader.error || new Error('读取备份文件失败')); };
        reader.readAsText(file);
      });
    }

    function momoBlobToDataURL(blob) {
      return new Promise(function(resolve, reject) {
        const reader = new FileReader();
        reader.onload = function(e) { resolve(String(e.target.result || '')); };
        reader.onerror = function() { reject(reader.error || new Error('读取二进制数据失败')); };
        reader.readAsDataURL(blob);
      });
    }

    function momoArrayBufferToBase64(buffer) {
      const bytes = new Uint8Array(buffer);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    }

    function momoBase64ToArrayBuffer(base64) {
      const binary = atob(String(base64 || ''));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes.buffer;
    }

    function momoDataURLToBlob(dataURL) {
      const str = String(dataURL || '');
      const comma = str.indexOf(',');
      if (comma === -1) return new Blob([]);
      const header = str.slice(0, comma);
      const mimeMatch = /data:([^;]+)/i.exec(header);
      return new Blob([momoBase64ToArrayBuffer(str.slice(comma + 1))], { type: mimeMatch ? mimeMatch[1] : '' });
    }

    async function momoSerializeBackupValue(value, seen) {
      if (value === null || typeof value !== 'object') return value;
      if (typeof File !== 'undefined' && value instanceof File) {
        return {
          __momo_backup_type: 'File',
          name: value.name || 'file',
          mime: value.type || '',
          lastModified: value.lastModified || Date.now(),
          data: await momoBlobToDataURL(value)
        };
      }
      if (typeof Blob !== 'undefined' && value instanceof Blob) {
        return {
          __momo_backup_type: 'Blob',
          mime: value.type || '',
          data: await momoBlobToDataURL(value)
        };
      }
      if (value instanceof Date) {
        return { __momo_backup_type: 'Date', value: value.toISOString() };
      }
      if (value instanceof ArrayBuffer) {
        return { __momo_backup_type: 'ArrayBuffer', data: momoArrayBufferToBase64(value) };
      }
      if (ArrayBuffer.isView(value)) {
        const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
        return {
          __momo_backup_type: 'TypedArray',
          constructor: value.constructor && value.constructor.name || 'Uint8Array',
          data: momoArrayBufferToBase64(bytes.buffer)
        };
      }
      if (seen.has(value)) throw new Error('备份数据中存在循环引用，无法导出');
      seen.add(value);
      try {
        if (Array.isArray(value)) {
          const arr = [];
          for (const item of value) arr.push(await momoSerializeBackupValue(item, seen));
          return arr;
        }
        if (value instanceof Map) {
          const entries = [];
          for (const pair of value.entries()) {
            entries.push([
              await momoSerializeBackupValue(pair[0], seen),
              await momoSerializeBackupValue(pair[1], seen)
            ]);
          }
          return { __momo_backup_type: 'Map', entries: entries };
        }
        if (value instanceof Set) {
          const values = [];
          for (const item of value.values()) values.push(await momoSerializeBackupValue(item, seen));
          return { __momo_backup_type: 'Set', values: values };
        }
        const out = {};
        for (const key of Object.keys(value)) {
          out[key] = await momoSerializeBackupValue(value[key], seen);
        }
        return out;
      } finally {
        seen.delete(value);
      }
    }

    async function momoDeserializeBackupValue(value) {
      if (value === null || typeof value !== 'object') return value;
      if (Array.isArray(value)) {
        const arr = [];
        for (const item of value) arr.push(await momoDeserializeBackupValue(item));
        return arr;
      }
      const type = value.__momo_backup_type;
      if (type === 'Blob') return momoDataURLToBlob(value.data);
      if (type === 'File') {
        const blob = momoDataURLToBlob(value.data);
        if (typeof File !== 'undefined') {
          try {
            return new File([blob], value.name || 'file', {
              type: value.mime || blob.type || '',
              lastModified: value.lastModified || Date.now()
            });
          } catch (e) {}
        }
        return blob;
      }
      if (type === 'ArrayBuffer') return momoBase64ToArrayBuffer(value.data);
      if (type === 'TypedArray') {
        const buffer = momoBase64ToArrayBuffer(value.data);
        const ctor = (typeof window !== 'undefined' && typeof window[value.constructor] === 'function')
          ? window[value.constructor]
          : Uint8Array;
        try { return new ctor(buffer); } catch (e) { return new Uint8Array(buffer); }
      }
      if (type === 'Date') return new Date(value.value);
      if (type === 'Map') {
        const map = new Map();
        for (const pair of (value.entries || [])) {
          map.set(await momoDeserializeBackupValue(pair[0]), await momoDeserializeBackupValue(pair[1]));
        }
        return map;
      }
      if (type === 'Set') {
        const set = new Set();
        for (const item of (value.values || [])) set.add(await momoDeserializeBackupValue(item));
        return set;
      }
      const out = {};
      for (const key of Object.keys(value)) out[key] = await momoDeserializeBackupValue(value[key]);
      return out;
    }

    function momoOpenIndexedDB(name, version) {
      return new Promise(function(resolve, reject) {
        let req;
        try {
          req = version ? indexedDB.open(name, version) : indexedDB.open(name);
        } catch (e) {
          reject(e);
          return;
        }
        req.onupgradeneeded = function() {};
        req.onsuccess = function() { resolve(req.result); };
        req.onerror = function() { reject(req.error || new Error('打开 IndexedDB 失败')); };
        req.onblocked = function() { reject(new Error('IndexedDB 被其他页面占用')); };
      });
    }

    function momoDeleteIndexedDB(name) {
      return new Promise(function(resolve, reject) {
        const req = indexedDB.deleteDatabase(name);
        req.onsuccess = function() { resolve(); };
        req.onerror = function() { reject(req.error || new Error('删除 IndexedDB 失败')); };
        req.onblocked = function() { reject(new Error('IndexedDB 被其他页面占用，无法重建')); };
      });
    }

    // 朋友圈数据可能包含多张 Base64 图片，很容易超过 localStorage 的 5MB 配额。
    // 超出配额时把这份 JSON 转存到 IndexedDB，页面启动时再异步接回 appData.moments。
    function momoOpenMomentsDB() {
      return new Promise(function(resolve, reject) {
        if (!window.indexedDB) {
          reject(new Error('当前浏览器不支持 IndexedDB，无法保存超大朋友圈数据'));
          return;
        }
        let req;
        try {
          req = indexedDB.open(MOMO_MOMENTS_DB_NAME, 1);
        } catch (e) {
          reject(e);
          return;
        }
        req.onupgradeneeded = function() {
          const db = req.result;
          if (!db.objectStoreNames.contains(MOMO_MOMENTS_STORE_NAME)) {
            db.createObjectStore(MOMO_MOMENTS_STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = function() { resolve(req.result); };
        req.onerror = function() { reject(req.error || new Error('打开朋友圈 IndexedDB 失败')); };
        req.onblocked = function() { reject(new Error('朋友圈 IndexedDB 被其他页面占用')); };
      });
    }

    function momoReadMomentsOverflow() {
      return momoOpenMomentsDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction(MOMO_MOMENTS_STORE_NAME, 'readonly');
          const req = tx.objectStore(MOMO_MOMENTS_STORE_NAME).get(MOMO_MOMENTS_RECORD_KEY);
          req.onsuccess = function() {
            const row = req.result;
            resolve(row && typeof row.json === 'string' ? row.json : null);
          };
          req.onerror = function() { reject(req.error || new Error('读取朋友圈备份失败')); };
          tx.oncomplete = function() { db.close(); };
          tx.onabort = function() { db.close(); };
        });
      });
    }

    function momoWriteMomentsOverflow(json) {
      return momoOpenMomentsDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction(MOMO_MOMENTS_STORE_NAME, 'readwrite');
          tx.objectStore(MOMO_MOMENTS_STORE_NAME).put({
            id: MOMO_MOMENTS_RECORD_KEY,
            json: String(json || '[]'),
            updatedAt: new Date().toISOString()
          });
          tx.oncomplete = function() { db.close(); resolve(); };
          tx.onerror = function() { db.close(); reject(tx.error || new Error('写入朋友圈 IndexedDB 失败')); };
          tx.onabort = function() { db.close(); reject(tx.error || new Error('写入朋友圈 IndexedDB 被中止')); };
        });
      });
    }

    function momoClearMomentsOverflow() {
      return momoOpenMomentsDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction(MOMO_MOMENTS_STORE_NAME, 'readwrite');
          tx.objectStore(MOMO_MOMENTS_STORE_NAME).delete(MOMO_MOMENTS_RECORD_KEY);
          tx.oncomplete = function() { db.close(); resolve(); };
          tx.onerror = function() { db.close(); reject(tx.error || new Error('清理朋友圈 IndexedDB 失败')); };
          tx.onabort = function() { db.close(); reject(tx.error || new Error('清理朋友圈 IndexedDB 被中止')); };
        });
      });
    }

    function momoIsQuotaError(err) {
      return !!err && (
        err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014
      );
    }

    window.momoReadMomentsOverflow = momoReadMomentsOverflow;
    window.momoWriteMomentsOverflow = momoWriteMomentsOverflow;
    window.momoClearMomentsOverflow = momoClearMomentsOverflow;

    function momoApplyStoreSchema(db, storeMetaList) {
      (storeMetaList || []).forEach(function(meta) {
        if (!meta || !meta.name) return;
        if (!db.objectStoreNames.contains(meta.name)) {
          const options = {};
          if (meta.keyPath !== null && meta.keyPath !== undefined) options.keyPath = meta.keyPath;
          if (meta.autoIncrement) options.autoIncrement = true;
          const store = db.createObjectStore(meta.name, options);
          (meta.indexes || []).forEach(function(indexMeta) {
            if (!indexMeta || !indexMeta.name) return;
            try {
              store.createIndex(indexMeta.name, indexMeta.keyPath, {
                unique: !!indexMeta.unique,
                multiEntry: !!indexMeta.multiEntry
              });
            } catch (e) {}
          });
        }
      });
    }

    function momoOpenIndexedDBWithSchema(name, version, storeMetaList) {
      return new Promise(function(resolve, reject) {
        let req;
        try {
          req = indexedDB.open(name, Math.max(1, Number(version) || 1));
        } catch (e) {
          reject(e);
          return;
        }
        req.onupgradeneeded = function() { momoApplyStoreSchema(req.result, storeMetaList); };
        req.onsuccess = function() { resolve(req.result); };
        req.onerror = function() { reject(req.error || new Error('创建 IndexedDB 失败')); };
        req.onblocked = function() { reject(new Error('IndexedDB 被其他页面占用')); };
      });
    }

    async function momoListIndexedDBNames() {
      try {
        if (indexedDB.databases) {
          const dbs = await indexedDB.databases();
          return dbs.map(function(db) { return db && db.name; }).filter(Boolean);
        }
      } catch (e) {}
      return MOMO_IDB_FALLBACK_NAMES.slice();
    }

    async function momoDumpIndexedDB(name) {
      const db = await momoOpenIndexedDB(name);
      const storeNames = Array.from(db.objectStoreNames || []);
      if (!storeNames.length) {
        const info = { name: name, version: db.version, stores: [] };
        db.close();
        return info;
      }

      return await new Promise(function(resolve, reject) {
        const tx = db.transaction(storeNames, 'readonly');
        const pending = storeNames.map(function(storeName) {
          const store = tx.objectStore(storeName);
          const meta = {
            name: storeName,
            keyPath: store.keyPath,
            autoIncrement: store.autoIncrement,
            indexes: Array.from(store.indexNames || []).map(function(indexName) {
              const index = store.index(indexName);
              return {
                name: indexName,
                keyPath: index.keyPath,
                unique: index.unique,
                multiEntry: index.multiEntry
              };
            })
          };
          const recordsPromise = new Promise(function(resolveRows, rejectRows) {
            const rows = [];
            const req = store.openCursor();
            req.onerror = function() { rejectRows(req.error || new Error('读取 IndexedDB 记录失败')); };
            req.onsuccess = function() {
              const cursor = req.result;
              if (cursor) {
                rows.push({ key: cursor.key, value: cursor.value });
                cursor.continue();
              } else {
                resolveRows(rows);
              }
            };
          });
          return { meta: meta, recordsPromise: recordsPromise };
        });

        tx.oncomplete = async function() {
          try {
            const stores = [];
            for (const item of pending) {
              const rawRecords = await item.recordsPromise;
              const records = [];
              for (const row of rawRecords) {
                records.push({
                  key: await momoSerializeBackupValue(row.key, new WeakSet()),
                  value: await momoSerializeBackupValue(row.value, new WeakSet())
                });
              }
              stores.push({
                name: item.meta.name,
                keyPath: item.meta.keyPath,
                autoIncrement: item.meta.autoIncrement,
                indexes: item.meta.indexes,
                records: records
              });
            }
            const info = { name: name, version: db.version, stores: stores };
            db.close();
            resolve(info);
          } catch (e) {
            db.close();
            reject(e);
          }
        };
        tx.onerror = function() {
          db.close();
          reject(tx.error || new Error('读取 IndexedDB 失败'));
        };
        tx.onabort = function() {
          db.close();
          reject(tx.error || new Error('读取 IndexedDB 被中止'));
        };
      });
    }

    async function momoDumpAllIndexedDB() {
      const names = await momoListIndexedDBNames();
      const result = [];
      for (const name of names) {
        if (!name || name === MOMO_OVERFLOW_DB_NAME) continue;
        try {
          result.push(await momoDumpIndexedDB(name));
        } catch (e) {
          throw new Error('读取 IndexedDB「' + name + '」失败：' + (e.message || e));
        }
      }
      return result;
    }

    async function momoRestoreOneIndexedDB(info) {
      if (!info || !info.name || info.name === MOMO_OVERFLOW_DB_NAME) return;
      const storeMetaList = Array.isArray(info.stores) ? info.stores : [];

      // 先把所有记录反序列化，避免写到一半才发现数据有问题
      const prepared = [];
      for (const meta of storeMetaList) {
        if (!meta || !meta.name) continue;
        const rows = [];
        for (const row of (meta.records || [])) {
          rows.push({
            key: await momoDeserializeBackupValue(row.key),
            value: await momoDeserializeBackupValue(row.value)
          });
        }
        prepared.push({ meta: meta, rows: rows });
      }
      if (!prepared.length) return;

      let db = await momoOpenIndexedDB(info.name);
      const missing = prepared.filter(function(item) {
        return !db.objectStoreNames.contains(item.meta.name);
      });
      if (missing.length) {
        db.close();
        await momoDeleteIndexedDB(info.name);
        db = await momoOpenIndexedDBWithSchema(info.name, Number(info.version) || 1, storeMetaList);
      }

      const storeNames = prepared
        .map(function(item) { return item.meta.name; })
        .filter(function(name) { return db.objectStoreNames.contains(name); });

      if (!storeNames.length) {
        db.close();
        return;
      }

      await new Promise(function(resolve, reject) {
        const tx = db.transaction(storeNames, 'readwrite');
        tx.oncomplete = function() { db.close(); resolve(); };
        tx.onerror = function() { db.close(); reject(tx.error || new Error('写入 IndexedDB 失败')); };
        tx.onabort = function() { db.close(); reject(tx.error || new Error('写入 IndexedDB 被中止')); };
        for (const item of prepared) {
          if (!storeNames.includes(item.meta.name)) continue;
          const store = tx.objectStore(item.meta.name);
          store.clear();
          for (const row of item.rows) {
            if (item.meta.keyPath === null || item.meta.keyPath === undefined) {
              store.put(row.value, row.key);
            } else {
              store.put(row.value);
            }
          }
        }
      });
    }

    async function momoRestoreIndexedDB(databases) {
      if (!Array.isArray(databases)) return;
      for (const info of databases) {
        await momoRestoreOneIndexedDB(info);
      }
    }

    // 导出完整数据包（localStorage 全量 + IndexedDB 全量）
    async function exportFullBackup() {
      try {
        const payload = {};
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key) payload[key] = localStorage.getItem(key);
        }
        // 超出 localStorage 配额的键存放在 IndexedDB 溢出区，导出时必须一起打包。
        try {
          const overflowPrefix = window.momoStorageOverflowPrefix || '__momo_ls_overflow__:';
          const overflowKeys = window.momoGetStorageOverflowKeys ? window.momoGetStorageOverflowKeys() : [];
          overflowKeys.forEach(function(key) {
            if (payload[key] === undefined) payload[key] = localStorage.getItem(key);
          });
        } catch (e) {}

        const indexedDBData = await momoDumpAllIndexedDB();
        const backupData = {
          format: MOMO_BACKUP_FORMAT,
          schemaVersion: MOMO_BACKUP_SCHEMA_VERSION,
          version: MOMO_BACKUP_SCHEMA_VERSION,
          exportedAt: new Date().toISOString(),
          appVersion: (typeof window.MOMO_APP_VERSION === 'string' ? window.MOMO_APP_VERSION : ''),
          data: payload,
          indexedDB: indexedDBData
        };
        const jsonStr = JSON.stringify(backupData);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const size = blob.size;
        const dbCount = indexedDBData.length;
        const recordCount = indexedDBData.reduce(function(total, db) {
          return total + (db.stores || []).reduce(function(sum, store) {
            return sum + (store.records || []).length;
          }, 0);
        }, 0);

        if (size > 40 * 1024 * 1024) {
          const ok = confirm('备份约 ' + momoFormatBytes(size) + '，包含音乐音频等大文件。\n\n是否继续导出？');
          if (!ok) return;
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `momo_phone_backup_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        try { localStorage.setItem('momo_last_backup_at', new Date().toISOString()); } catch (e) {}
        alert('🎉 备份已下载！\nlocalStorage：' + Object.keys(payload).length + ' 项\nIndexedDB：' + dbCount + ' 个数据库 / ' + recordCount + ' 条记录\n文件大小：' + momoFormatBytes(size));
      } catch(err) {
        alert('导出失败：' + err.message);
      }
    }

    function momoClearOverflowSessionStorage() {
      try {
        const prefix = window.momoStorageOverflowPrefix || '__momo_ls_overflow__:';
        for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
          const key = window.sessionStorage.key(i);
          if (key && key.indexOf(prefix) === 0) window.sessionStorage.removeItem(key);
        }
      } catch (e) {}
    }

    // 导入恢复数据（兼容旧版备份，支持 localStorage + IndexedDB）
    async function importFullBackup(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      try {
        const text = await momoReadFileAsText(file);
        const parsed = JSON.parse(text);
        const dataToRestore = (parsed && parsed.data && typeof parsed.data === 'object') ? parsed.data : parsed;
        if (!dataToRestore || typeof dataToRestore !== 'object') {
          alert('备份文件格式不正确，无法读取数据。');
          return;
        }

        const idbPayload = (parsed && Array.isArray(parsed.indexedDB)) ? parsed.indexedDB : null;
        if (parsed && parsed.schemaVersion && Number(parsed.schemaVersion) > MOMO_BACKUP_SCHEMA_VERSION) {
          alert('这个备份来自更新版本的小手机，当前版本会尽量恢复兼容内容。');
        }

        const hasExistingData = localStorage.length > 0;
        if (hasExistingData) {
          const confirmed = confirm('检测到当前手机中已有数据记录。\n\n是否确认覆盖？\n- 点击【确定】：清空现有数据并完全导入本文件\n- 点击【取消】：中止导入，保持原样不变');
          if (!confirmed) return;
        }

        // 等待 IndexedDB 溢出缓存加载完成，避免覆盖导入时读到不完整的旧溢出数据。
        try { if (window.momoOverflowReady) await window.momoOverflowReady; } catch (e) {}

        // 先记下当前 localStorage，写入失败时回滚
        const previousData = {};
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key) previousData[key] = localStorage.getItem(key);
        }
        try {
          const overflowKeys = window.momoGetStorageOverflowKeys ? window.momoGetStorageOverflowKeys() : [];
          overflowKeys.forEach(function(key) {
            if (previousData[key] === undefined) previousData[key] = localStorage.getItem(key);
          });
        } catch (e) {}

        let previousMomentsOverflow = null;
        try { previousMomentsOverflow = await momoReadMomentsOverflow(); } catch (e) {}
        let overflowWritten = false;

        try {
          if (idbPayload) await momoRestoreIndexedDB(idbPayload);

          window.momoNativeLocalStorageClear.call(localStorage);
          await momoClearOverflowDB();
          window.momoOverflowCache = {};
          momoClearOverflowSessionStorage();
          let count = 0;
          let overflowCount = 0;

          const entries = Object.keys(dataToRestore)
            .filter(function(k) {
              return k !== '_lastUpdated' && k !== 'version' && k !== 'exportedAt' && k !== 'format' && k !== 'schemaVersion' && k !== 'indexedDB';
            })
            .map(function(k) {
              const val = typeof dataToRestore[k] === 'object' ? JSON.stringify(dataToRestore[k]) : dataToRestore[k];
              return { key: k, value: val == null ? '' : String(val) };
            })
            .sort(function(a, b) { return a.value.length - b.value.length; });

          for (const entry of entries) {
            // 新的主存储键直接写 IndexedDB，不再塞回 localStorage。
            if (momoIsPrimaryStorageKey(entry.key, entry.value)) {
              window.momoIdbPrimaryKeys[entry.key] = true;
              window.momoOverflowCache[entry.key] = entry.value;
              await momoWriteOverflowValue(entry.key, entry.value);
              overflowCount++;
              count++;
              continue;
            }
            try {
              // 绕过自动溢出补丁，先尝试真正的 localStorage 写入，失败才转入 IndexedDB。
              window.momoNativeLocalStorageSetItem.call(localStorage, entry.key, entry.value);
              count++;
            } catch (err) {
              if (momoIsQuotaError(err)) {
                window.momoOverflowCache[entry.key] = entry.value;
                await momoWriteOverflowValue(entry.key, entry.value);
                overflowWritten = true;
                overflowCount++;
                count++;
              } else {
                throw err;
              }
            }
          }

          const overflowText = overflowCount
            ? '，其中 ' + overflowCount + ' 项超大内容已转入 IndexedDB 长期存储'
            : '';

          alert('🎉 导入成功！localStorage 写入 ' + count + ' 项' + overflowText + '，IndexedDB ' + (idbPayload ? (idbPayload.length + ' 个数据库') : '未包含（旧版备份）') + '，页面即将刷新生效。');
          try { localStorage.setItem('momo_last_import_at', new Date().toISOString()); } catch (e) {}
          location.reload();
        } catch (err) {
          try {
            window.momoNativeLocalStorageClear.call(localStorage);
            await momoClearOverflowDB();
            window.momoOverflowCache = {};
            momoClearOverflowSessionStorage();
            Object.keys(previousData).forEach(function(k) {
              localStorage.setItem(k, previousData[k]);
            });
          } catch (rollbackErr) {}
          if (overflowWritten) {
            try {
              if (previousMomentsOverflow === null) await momoClearMomentsOverflow();
              else await momoWriteMomentsOverflow(previousMomentsOverflow);
            } catch (restoreErr) {}
          }
          throw err;
        }
      } catch(err) {
        alert('导入失败：' + err.message);
      } finally {
        if (e.target) e.target.value = '';
      }
    }
    window.importFullBackup = importFullBackup;
    window.exportFullBackup = exportFullBackup;

    window.handleBackupDrop = function(event) {
      try {
        if (event && event.preventDefault) event.preventDefault();
        const card = event && event.currentTarget;
        if (card) card.style.borderColor = 'rgba(139, 92, 246, 0.35)';
        const files = event && event.dataTransfer && event.dataTransfer.files;
        const file = files && files[0];
        if (!file) return;
        if (!/\.json$/i.test(file.name || '')) {
          alert('请拖入导出的 .json 备份文件。');
          return;
        }
        window.importFullBackup({ target: { files: [file], value: '' } });
      } catch (err) {
        alert('拖入备份失败：' + (err.message || err));
      }
    };

window.appData = appData;
