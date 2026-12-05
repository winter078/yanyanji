/* 字卡独立 App：聊天匹配仍走本地词库；智能导入可选接模型，只用于整理字卡 */
(function () {
  'use strict';

  var GLOBAL_KEY = 'momo_wordcards_global_v1';
  var GLOBAL_EXTRA_KEY = 'momo_wordcards_global_extra_v2';
  var GLOBAL_EXTRA_VERSION = '20261202-1';
  var GLOBAL_EXTRA_GROUPS = [
    { id: 'g_alias', name: '称呼、爱称' },
    { id: 'g_remind', name: '叮嘱、部分问题、想你' },
    { id: 'g_withyou', name: '我想和你' },
    { id: 'g_status', name: '状态和报备、感受' },
    { id: 'g_mood', name: '情绪、需求和语气' },
    { id: 'g_lovewords', name: '情话' },
    { id: 'g_time', name: '时间、天气、频率' },
    { id: 'g_body', name: '身体部位、颜色' }
  ];
  var CATEGORY_SHORT = {
    g_greet: '日常',
    g_care: '关心',
    g_night: '晚安',
    g_char_default: '专属语气',
    g_alias: '称呼',
    g_remind: '叮嘱',
    g_withyou: '我想和你',
    g_status: '状态',
    g_mood: '情绪',
    g_lovewords: '情话',
    g_time: '时间',
    g_body: '身体'
  };
  function categoryChipName(group) {
    return CATEGORY_SHORT[group.id] || group.name;
  }
  var CHAR_KEY_PREFIX = 'momo_wordcards_char_v1_';
  var SETTINGS_KEY_PREFIX = 'momo_wordcards_settings_v1_';
  var MEMORY_KEY_PREFIX = 'momo_wordcards_memory_v1_';
  var HISTORY_KEY_PREFIX = 'momo_wordcards_history_v1_';
  var AVATAR_KEY_PREFIX = 'momo_wordcards_avatar_v1_';
  var SELF_AVATAR_KEY = 'momo_wordcards_self_avatar_v1';
  var RECENT_LIMIT = 12;
  var SKIN_KEY = 'momo_wordcards_skin_v1';
  try {
    var savedWcSkin = localStorage.getItem(SKIN_KEY);
    if (savedWcSkin === 'pop-day') localStorage.setItem(SKIN_KEY, 'pop');
    if (savedWcSkin === 'qq-night' || savedWcSkin === 'qq-blue') localStorage.setItem(SKIN_KEY, 'qq');
  } catch (e) {}
  // 偷词只做偶发彩蛋：12% 概率，且最近 5 条用户消息内不再偷
  var STEAL_CHANCE = 0.12;
  var STEAL_COOLDOWN_TURNS = 5;
  var STEAL_MIN_CHARS = 3;
  var STOLEN_GROUP_ID = 'g_stolen';
  var STICKER_KEY = 'momo_stickers_v10';
  var STICKER_CATEGORY_KEY = 'momo_sticker_categories_v6';
  var STICKER_REPLY_CHANCE = 0.33;
  var stickerCache = null;

  var WC_SKINS = [
    { id: 'wechat', label: '微信', sub: '默认 · 绿色气泡', thumb: '微信' },
    { id: 'pop', label: 'POP', sub: '黑白极简 · 日夜自动 · 微信一起换', thumb: 'POP' },
    { id: 'qq', label: 'QQ', sub: '蓝白极简 · 日夜自动 · 微信一起换', thumb: 'QQ' },
    { id: 'kkt', label: 'KKT 黄白', sub: 'Kakao 风 · 日夜自动 · 微信一起换', thumb: 'KKT 黄白' },
    { id: 'sms-glass', label: '短信 · 液态玻璃', sub: '雨窗玻璃 · 日夜自动 · 微信一起换', thumb: '短信' }
  ];

  var wcState = {
    charId: '',
    view: 'list',
    tab: 'global',
    category: '',
    skin: '',
    modalType: '',
    editingGroupId: '',
    editingCardId: '',
    quote: null,
    animMsgRole: '',
    cardSticker: null,
    stickerMode: '',
    stickerCat: '__all__',
    stickerQuery: '',
    importItems: [],
    importImage: '',
    importBusy: false
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function attr(value) {
    return esc(value).replace(/\n/g, '&#10;');
  }

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('[WordCards] 写入失败:', e);
    }
  }

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function nowLabel() {
    try {
      return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  function toast(message) {
    if (typeof window.showToast === 'function') window.showToast(message);
  }

  /* ---------- 表情包：只读微信表情库，字卡自己的消息不出这个 App ---------- */

  function invalidateStickerCache() {
    stickerCache = null;
  }

  function stickerLibrary() {
    if (stickerCache) return stickerCache;
    var raw = readJson(STICKER_KEY, []);
    var items = [];
    var byId = {};
    if (Array.isArray(raw)) {
      raw.forEach(function (item) {
        if (!item || !item.id || !item.name || !item.url) return;
        var clean = {
          id: String(item.id),
          name: String(item.name).trim(),
          category: String(item.category || '默认').trim() || '默认',
          url: String(item.url),
          note: String(item.note || '').trim()
        };
        if (!clean.name || byId[clean.id]) return;
        byId[clean.id] = clean;
        items.push(clean);
      });
    }
    stickerCache = { items: items, byId: byId };
    return stickerCache;
  }

  function findLibrarySticker(id) {
    return stickerLibrary().byId[String(id || '')] || null;
  }

  function stickerReplyMode(charId) {
    var saved = String(getSettings(charId).stickerReplyMode || '');
    return (saved === 'always' || saved === 'off') ? saved : 'sometimes';
  }

  function pickReplySticker(charId) {
    var items = stickerLibrary().items;
    if (!items.length) return null;
    var settings = getSettings(charId);
    var recent = Array.isArray(settings.recentStickers) ? settings.recentStickers : [];
    var pool = items.filter(function (item) { return recent.indexOf(item.id) === -1; });
    if (!pool.length) pool = items;
    var picked = pool[Math.floor(Math.random() * pool.length)];
    if (!picked) return null;
    settings.recentStickers = [picked.id].concat(settings.recentStickers || []).filter(function (id) { return id !== picked.id; }).slice(0, RECENT_LIMIT);
    saveSettings(charId, settings);
    return picked;
  }

  function stickerMarker(sticker) {
    var id = String(sticker && sticker.id || '').replace(/[\]|]/g, '');
    var name = String(sticker && sticker.name || '表情包').replace(/[\]|]/g, '').slice(0, 40) || '表情包';
    return '[STICKER:' + id + '|' + name + ']';
  }

  function parseStickerMarker(text) {
    var match = String(text || '').trim().match(/^\[STICKER:([^|\]]+)\|([^\]]*)\]$/);
    if (!match) return null;
    return { id: match[1], name: match[2] || '表情包' };
  }

  function displayCardText(text) {
    var sticker = parseStickerMarker(text);
    return sticker ? '[表情] ' + sticker.name : String(text || '');
  }

  function stickerCategories() {
    var saved = readJson(STICKER_CATEGORY_KEY, []);
    var categories = [];
    function add(name) {
      var clean = String(name || '').trim();
      if (clean && categories.indexOf(clean) === -1) categories.push(clean);
    }
    if (Array.isArray(saved)) saved.forEach(add);
    stickerLibrary().items.forEach(function (item) { add(item.category); });
    if (!categories.length) categories.push('默认');
    return categories;
  }

  function stickerUrlHtml(sticker, className) {
    if (!sticker || !sticker.url) return '';
    return '<img class="' + className + '" src="' + attr(sticker.url) + '" alt="' + attr(sticker.name) + '" loading="lazy" draggable="false">';
  }


  function findSkin(id) {
    for (var i = 0; i < WC_SKINS.length; i++) {
      if (WC_SKINS[i].id === id) return WC_SKINS[i];
    }
    return null;
  }

  function readWordCardSkin() {
    var saved = '';
    try { saved = localStorage.getItem(SKIN_KEY) || ''; } catch (e) {}
    return findSkin(saved) ? saved : 'wechat';
  }

  function applyWordCardSkin(id) {
    var skin = findSkin(id) ? id : 'wechat';
    wcState.skin = skin;
    var page = document.getElementById('page-wordcards');
    if (page) page.setAttribute('data-wc-skin', skin);
    return skin;
  }

  function currentWordCardSkin() {
    return findSkin(wcState.skin) ? wcState.skin : readWordCardSkin();
  }

  window.wcCurrentSkinId = function () { return readWordCardSkin(); };

  window.wcSetStickerReplyMode = function (mode) {
    var clean = (mode === 'always' || mode === 'off') ? mode : 'sometimes';
    var settings = getSettings(wcState.charId);
    settings.stickerReplyMode = clean;
    saveSettings(wcState.charId, settings);
    renderApp();
    toast(clean === 'off' ? '回复只出文字字卡' : (clean === 'always' ? '每次回复优先发表情' : '回复会偶尔带表情'));
  };

  // 给微信整套皮肤联动用：只落盘和换皮肤，不弹第二条 toast
  window.wcApplySharedSkin = function (id) {
    var skin = findSkin(id) ? id : 'wechat';
    try { localStorage.setItem(SKIN_KEY, skin); } catch (e) {}
    applyWordCardSkin(skin);
    if (document.getElementById('wc-app-body')) renderApp();
    return skin;
  };

  window.wcSetSkin = function (id) {
    var skin = findSkin(id);
    if (!skin) return;
    if (skin.id === 'pop' || skin.id === 'qq' || skin.id === 'kkt' || skin.id === 'sms-glass') {
      if (typeof window.applySkinPack === 'function') {
        try {
          window.applySkinPack(skin.id);
        } catch (e) {
          console.warn('[wordcards] 整套皮肤切换失败，先只换字卡', e);
        }
      }
      // 不管整套联动有没有出错，字卡自己的皮肤都要落在当前这个 App 上
      try { localStorage.setItem(SKIN_KEY, skin.id); } catch (e2) {}
      applyWordCardSkin(skin.id);
      if (document.body && skin.id === 'pop') document.body.setAttribute('data-pop-skin', 'pop');
      renderApp();
      toast('已换「' + skin.label + '」：微信和字卡一起换，日夜自动');
      return;
    }
    var activePack = '';
    try { activePack = localStorage.getItem('momo_skin_pack') || ''; } catch (e) {}
    if ((activePack === 'pop' || activePack === 'qq' || activePack === 'kkt' || activePack === 'sms-glass') && typeof window.revertSkinPack === 'function') {
      try { window.revertSkinPack(true); } catch (e3) { console.warn('[wordcards] 退出整套皮肤失败', e3); }
    }
    try { localStorage.setItem(SKIN_KEY, skin.id); } catch (e) {}
    applyWordCardSkin(skin.id);
    renderApp();
    toast('已换「' + skin.label + '」皮肤');
  };

  function getCharacters() {
    try {
      if (window.appData && Array.isArray(window.appData.characters) && window.appData.characters.length) {
        return window.appData.characters;
      }
    } catch (e) {}
    var raw = readJson('momo_characters', []);
    return Array.isArray(raw) ? raw : [];
  }

  function findChar(charId) {
    try {
      if (typeof window.findCharacterById === 'function') {
        var found = window.findCharacterById(charId);
        if (found) return found;
      }
    } catch (e) {}
    var list = getCharacters();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i] && list[i].id) === String(charId)) return list[i];
    }
    return null;
  }

  function activeCharId() {
    try {
      if (typeof window.activeChatCharId === 'function') {
        var id = window.activeChatCharId();
        if (id) return String(id);
      }
    } catch (e) {}
    var saved = localStorage.getItem('momo_active_char') || '';
    if (saved) return saved;
    var list = getCharacters();
    return list.length ? String(list[0].id || '') : '';
  }

  function charLabel(charId) {
    var c = findChar(charId);
    return (c && c.name) || '当前角色';
  }

  function sharedCharAvatar(charId) {
    var c = findChar(charId);
    return (c && c.avatar) || '';
  }

  function charAvatar(charId) {
    var key = AVATAR_KEY_PREFIX + (charId || 'default');
    try {
      var raw = localStorage.getItem(key);
      if (raw !== null) return raw;
      var snapshot = sharedCharAvatar(charId);
      localStorage.setItem(key, snapshot || '');
      return snapshot || '';
    } catch (e) {
      return sharedCharAvatar(charId);
    }
  }

  function sharedSelfAvatar() {
    try {
      if (typeof window.getChatSelfAvatar === 'function') {
        var av = window.getChatSelfAvatar(wcState.charId);
        if (av) return av;
      }
    } catch (e) {}
    try {
      if (window.appData && window.appData.heroAvatar) return window.appData.heroAvatar;
    } catch (e) {}
    try {
      return localStorage.getItem('momo_hero_avatar') || '';
    } catch (e) {
      return '';
    }
  }

  function selfAvatar() {
    try {
      var raw = localStorage.getItem(SELF_AVATAR_KEY);
      if (raw !== null) return raw;
      var snapshot = sharedSelfAvatar();
      localStorage.setItem(SELF_AVATAR_KEY, snapshot || '');
      return snapshot || '';
    } catch (e) {
      return sharedSelfAvatar();
    }
  }

  function makeCard(id, text, keywords, fallback) {
    return {
      id: id,
      text: text,
      keywords: keywords || [],
      weight: 1,
      enabled: true,
      fallback: !!fallback
    };
  }

  function defaultGlobalDeck() {
    return {
      version: 1,
      groups: [
        {
          id: 'g_greet',
          name: '日常',
          cards: [
            makeCard('wc_g_here', '我在。', ['在吗', '在不在', '人呢', '理我'], true),
            makeCard('wc_g_listen', '嗯，我在听。', ['听我说', '我跟你说', '想和你说', '你有空吗'], true),
            makeCard('wc_g_any', '想说什么都可以，我在。', ['想说', '聊聊', '陪我'], true)
          ]
        },
        {
          id: 'g_care',
          name: '关心',
          cards: [
            makeCard('wc_g_day', '今天还好吗？', ['今天', '怎么样', '还好吗'], false),
            makeCard('wc_g_tired', '辛苦了。', ['累', '加班', '忙', '辛苦'], false),
            makeCard('wc_g_rest', '先歇一会儿，别硬撑。', ['累', '困', '熬夜', '撑不住'], false),
            makeCard('wc_g_alone', '别一个人扛着。', ['难过', '烦', '哭', '压力'], false),
            makeCard('wc_g_slow', '慢慢说，不着急。', ['急', '慌', '怎么办', '来不及'], false)
          ]
        },
        {
          id: 'g_night',
          name: '晚安',
          cards: [
            makeCard('wc_g_sleep', '早点睡，明天再说。', ['晚安', '睡了', '熬夜'], false),
            makeCard('wc_g_dream', '晚安，做个好梦。', ['晚安', '好梦', '睡了'], false)
          ]
        }
      ].concat(GLOBAL_EXTRA_GROUPS.map(function (group) {
        return { id: group.id, name: group.name, cards: [] };
      }))
    };
  }

  function defaultCharDeck() {
    return {
      version: 1,
      groups: [
        { id: 'g_char_default', name: '专属语气', cards: [] }
      ]
    };
  }

  function normalizeDeck(raw, isGlobal) {
    var source = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : (isGlobal ? defaultGlobalDeck() : defaultCharDeck());
    var groups = Array.isArray(source.groups) ? source.groups : [];
    var out = { version: 1, groups: [] };

    groups.forEach(function (group, gi) {
      if (!group || typeof group !== 'object') return;
      var cards = Array.isArray(group.cards) ? group.cards : [];
      var outCards = [];
      cards.forEach(function (card, ci) {
        if (!card || typeof card !== 'object') return;
        var text = String(card.text || '').trim();
        if (!text) return;
        outCards.push({
          id: String(card.id || ('wc_' + (isGlobal ? 'g' : 'c') + '_' + gi + '_' + ci)),
          text: text,
          keywords: Array.isArray(card.keywords)
            ? card.keywords.map(function (k) { return String(k).trim(); }).filter(Boolean)
            : [],
          weight: Number(card.weight) > 0 ? Number(card.weight) : 1,
          enabled: card.enabled !== false,
          fallback: card.fallback === true
        });
      });
      out.groups.push({
        id: String(group.id || ('g_' + gi)),
        name: String(group.name || '未命名分类'),
        cards: outCards
      });
    });

    return out;
  }

  function ensureGlobalExtraGroups(deck) {
    if (readJson(GLOBAL_EXTRA_KEY, '') === GLOBAL_EXTRA_VERSION) return deck;
    var changed = false;
    GLOBAL_EXTRA_GROUPS.forEach(function (group) {
      var exists = deck.groups.some(function (item) {
        return item.id === group.id || item.name === group.name;
      });
      if (!exists) {
        deck.groups.push({ id: group.id, name: group.name, cards: [] });
        changed = true;
      }
    });
    if (changed) writeJson(GLOBAL_KEY, deck);
    writeJson(GLOBAL_EXTRA_KEY, GLOBAL_EXTRA_VERSION);
    return deck;
  }

  function deckKey(kind, charId) {
    return kind === 'global' ? GLOBAL_KEY : (CHAR_KEY_PREFIX + (charId || 'default'));
  }

  function getDeck(kind, charId) {
    var key = deckKey(kind, charId);
    var raw = readJson(key, null);
    var isGlobal = kind === 'global';
    if (!raw || typeof raw !== 'object') {
      raw = isGlobal ? defaultGlobalDeck() : defaultCharDeck();
      writeJson(key, raw);
    }
    var deck = normalizeDeck(raw, isGlobal);
    return isGlobal ? ensureGlobalExtraGroups(deck) : deck;
  }

  function saveDeck(kind, charId, deck) {
    writeJson(deckKey(kind, charId), normalizeDeck(deck, kind === 'global'));
  }

  function settingsKey(charId) {
    return SETTINGS_KEY_PREFIX + (charId || 'default');
  }

  function getSettings(charId) {
    var raw = readJson(settingsKey(charId), null);
    var out = (raw && typeof raw === 'object') ? raw : {};
    if (!Array.isArray(out.recent)) out.recent = [];
    return out;
  }

  function saveSettings(charId, settings) {
    writeJson(settingsKey(charId), settings);
  }

  function getMemory(charId) {
    try {
      return localStorage.getItem(MEMORY_KEY_PREFIX + (charId || 'default')) || '';
    } catch (e) {
      return '';
    }
  }

  function setMemory(charId, text) {
    try {
      if (String(text || '').length) {
        localStorage.setItem(MEMORY_KEY_PREFIX + (charId || 'default'), text);
      } else {
        localStorage.removeItem(MEMORY_KEY_PREFIX + (charId || 'default'));
      }
    } catch (e) {}
  }

  function getHistory(charId) {
    var raw = readJson(HISTORY_KEY_PREFIX + (charId || 'default'), []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (m) {
      return m && (m.role === 'user' || m.role === 'assistant' || m.role === 'system') && String(m.content || '').trim();
    }).slice(-200);
  }

  function saveHistory(charId, list) {
    writeJson(HISTORY_KEY_PREFIX + (charId || 'default'), list.slice(-200));
  }

  function appendHistory(charId, role, text, extra) {
    var list = getHistory(charId);
    var msg = { role: role, content: String(text || ''), time: nowLabel(), timestamp: Date.now() };
    if (extra && typeof extra === 'object') {
      for (var key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) msg[key] = extra[key];
      }
    }
    list.push(msg);
    saveHistory(charId, list);
    // 新消息才播一次进口气泡动效；系统提示不抢掉前面那条消息的动画
    if (role === 'user' || role === 'assistant') wcState.animMsgRole = role;
    return msg;
  }

  function countCards(deck) {
    if (!deck || !Array.isArray(deck.groups)) return 0;
    return deck.groups.reduce(function (sum, group) {
      return sum + (Array.isArray(group.cards) ? group.cards.length : 0);
    }, 0);
  }

  function currentDeckKind() {
    return wcState.tab === 'global' ? 'global' : 'char';
  }

  function currentDeck() {
    return getDeck(currentDeckKind(), wcState.charId);
  }

  function saveCurrentDeck(deck) {
    saveDeck(currentDeckKind(), wcState.charId, deck);
  }

  function normalizeText(value) {
    return String(value || '').toLowerCase().replace(/[\s，。！？、,.!?~～…—\-]+/g, '');
  }

  function matchCards(deck, text) {
    var normalized = normalizeText(text);
    var matched = [];
    if (!normalized || !deck || !Array.isArray(deck.groups)) return matched;
    deck.groups.forEach(function (group) {
      (group.cards || []).forEach(function (card) {
        if (!card.enabled || !Array.isArray(card.keywords) || !card.keywords.length) return;
        var hit = card.keywords.some(function (keyword) {
          var key = normalizeText(keyword);
          return key && normalized.indexOf(key) !== -1;
        });
        if (hit) matched.push(card);
      });
    });
    return matched;
  }

  function allEnabled(deck) {
    var list = [];
    if (!deck || !Array.isArray(deck.groups)) return list;
    deck.groups.forEach(function (group) {
      (group.cards || []).forEach(function (card) {
        if (card.enabled) list.push(card);
      });
    });
    return list;
  }

  function weightedPick(cards) {
    if (!cards.length) return null;
    var total = cards.reduce(function (sum, card) {
      return sum + Math.max(0.1, Number(card.weight) || 1);
    }, 0);
    var roll = Math.random() * total;
    for (var i = 0; i < cards.length; i++) {
      roll -= Math.max(0.1, Number(cards[i].weight) || 1);
      if (roll <= 0) return cards[i];
    }
    return cards[cards.length - 1];
  }

  function pickWordCard(text, options) {
    var opts = options || {};
    var charId = opts.charId || wcState.charId || activeCharId();
    var charDeck = getDeck('char', charId);
    var globalDeck = getDeck('global', '');
    var settings = getSettings(charId);
    var candidates = [];
    var source = '';

    if (opts.manual) {
      candidates = allEnabled(charDeck).concat(allEnabled(globalDeck));
      source = 'manual';
    } else {
      var charMatched = matchCards(charDeck, text);
      if (charMatched.length) {
        candidates = charMatched;
        source = 'char';
      } else {
        var globalMatched = matchCards(globalDeck, text);
        if (globalMatched.length) {
          candidates = globalMatched;
          source = 'global';
        } else {
          var charFallback = allEnabled(charDeck).filter(function (card) { return card.fallback; });
          var globalFallback = allEnabled(globalDeck).filter(function (card) { return card.fallback; });
          var fallback = charFallback.concat(globalFallback);
          if (!fallback.length) fallback = allEnabled(globalDeck);
          candidates = fallback;
          source = 'fallback';
        }
      }
    }

    if (!candidates.length) return null;

    var recent = settings.recent || [];
    var pool = candidates.filter(function (card) { return recent.indexOf(card.id) === -1; });
    if (!pool.length) pool = candidates;

    var picked = weightedPick(pool);
    if (!picked) return null;

    settings.recent = [picked.id].concat(settings.recent.filter(function (id) { return id !== picked.id; })).slice(0, RECENT_LIMIT);
    saveSettings(charId, settings);

    return {
      card: picked,
      source: source,
      charId: charId
    };
  }

  function stealUserMessage(charId, text) {
    var clean = String(text || '').trim();
    if (!clean) return null;

    var charDeck = getDeck('char', charId);
    var group = null;
    var duplicate = false;
    charDeck.groups.forEach(function (item) {
      if (item.id === STOLEN_GROUP_ID) group = item;
      (item.cards || []).forEach(function (card) {
        if (String(card.text || '').trim() === clean) duplicate = true;
      });
    });
    if (duplicate) return null;

    if (!group) {
      group = { id: STOLEN_GROUP_ID, name: '它顺走的话', cards: [] };
      charDeck.groups.push(group);
    }
    if (group.name === '它顺走的') group.name = '它顺走的话';

    var card = {
      id: uid('stolen_user'),
      text: clean,
      keywords: [],
      weight: 1,
      enabled: true,
      fallback: true
    };
    group.cards.push(card);
    saveDeck('char', charId, charDeck);
    return { id: card.id, text: clean, card: card };
  }

  function stealCooldownReady(charId) {
    var history = getHistory(charId);
    var lastStolen = -1;
    for (var i = history.length - 1; i >= 0; i--) {
      if (history[i] && history[i].kind === 'stolen') {
        lastStolen = i;
        break;
      }
    }
    if (lastStolen < 0) return true;
    var userCount = 0;
    for (var j = lastStolen + 1; j < history.length; j++) {
      if (history[j] && history[j].role === 'user') userCount++;
    }
    return userCount >= STEAL_COOLDOWN_TURNS;
  }

  function maybeStealUserMessage(charId, text) {
    var clean = String(text || '').trim();
    if (clean.length < STEAL_MIN_CHARS) return null;
    if (!stealCooldownReady(charId)) return null;
    if (Math.random() >= STEAL_CHANCE) return null;
    return stealUserMessage(charId, clean);
  }

  function repairLegacyStolenCards() {
    var MARKER = 'momo_wordcards_steal_repair_v1';
    try {
      if (localStorage.getItem(MARKER) === '1') return;
      var globalDeck = getDeck('global', '');
      var globalTexts = {};
      var globalIds = {};
      globalDeck.groups.forEach(function (group) {
        (group.cards || []).forEach(function (card) {
          globalTexts[String(card.text || '').trim()] = true;
          globalIds[String(card.id || '')] = true;
        });
      });
      if (!globalDeck.groups.length) {
        globalDeck.groups.push({ id: 'g_global_default', name: '日常', cards: [] });
      }
      var target = globalDeck.groups[0];

      var charKeys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && key.indexOf(CHAR_KEY_PREFIX) === 0) charKeys.push(key);
      }
      charKeys.forEach(function (key) {
        var raw = readJson(key, null);
        if (!raw || typeof raw !== 'object') return;
        var deck = normalizeDeck(raw, false);
        var group = null;
        deck.groups.forEach(function (item) {
          if (item.id === STOLEN_GROUP_ID) group = item;
        });
        if (!group) return;

        var keep = [];
        (group.cards || []).forEach(function (card) {
          var id = String(card.id || '');
          var text = String(card.text || '').trim();
          var isLegacy = id.indexOf('stolen_') === 0 && id.indexOf('stolen_user_') !== 0;
          if (isLegacy) {
            var restoredId = id.replace(/^stolen_/, '');
            if (!globalTexts[text] && !globalIds[restoredId]) {
              target.cards.push({
                id: restoredId,
                text: text,
                keywords: card.keywords || [],
                weight: card.weight || 1,
                enabled: card.enabled !== false,
                fallback: card.fallback === true
              });
              globalTexts[text] = true;
              globalIds[restoredId] = true;
            }
          } else {
            keep.push(card);
          }
        });
        group.cards = keep;
        if (group.name === '它顺走的') group.name = '它顺走的话';
        if (!keep.length) {
          deck.groups = deck.groups.filter(function (item) { return item.id !== STOLEN_GROUP_ID; });
        }
        var charId = key.slice(CHAR_KEY_PREFIX.length);
        saveDeck('char', charId, deck);
      });
      saveDeck('global', '', globalDeck);
      localStorage.setItem(MARKER, '1');
    } catch (e) {
      console.warn('[wordcards] 旧顺走卡修复失败', e);
    }
  }

  function avatarHtml(src, name) {
    if (src) {
      return '<img class="wc-msg-avatar" src="' + attr(src) + '" alt="' + attr(name || '') + '">';
    }
    return '<div class="wc-msg-avatar wc-msg-avatar-fallback">' + esc(String(name || '?').slice(0, 1)) + '</div>';
  }

  function decisionCardHtml(msg) {
    var d = (msg && msg.decision && typeof msg.decision === 'object') ? msg.decision : {};
    var q = String(d.q || '');
    var options = Array.isArray(d.options) ? d.options : [];
    var selected = Array.isArray(d.selected) ? d.selected : [];
    var isUser = msg.role === 'user';
    var status = isUser ? '已发送' : (charLabel(wcState.charId) + '已选择');
    var optionHtml = options.map(function (opt) {
      var picked = selected.indexOf(opt) !== -1;
      return '<div class="decision-card-option' + (picked ? ' selected' : '') + '">' +
        (picked ? '<span class="decision-option-check">✓</span>' : '') +
        '<span>' + esc(opt) + '</span>' +
      '</div>';
    }).join('');
    return '' +
      '<div class="msg-decision-card wc-decision-card">' +
        '<div class="decision-card-head"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8Z"></path></svg><span>决策</span></div>' +
        '<div class="decision-card-question">' + esc(q) + '</div>' +
        '<div class="decision-card-options">' + optionHtml + '</div>' +
        '<div class="decision-card-status">' + esc(status) + '</div>' +
      '</div>';
  }

  function renderChatMsg(msg) {
    if (msg.role === 'system') {
      if (msg.kind !== 'stolen') return '';
      return '<div class="wc-chat-pill">对方顺走了你的“' + esc(msg.content) + '”</div>';
    }
    var isUser = msg.role === 'user';
    var avatar = isUser ? selfAvatar() : charAvatar(wcState.charId);
    var name = isUser ? '我' : charLabel(wcState.charId);
    var sticker = parseStickerMarker(msg.content);
    var stickerItem = sticker ? findLibrarySticker(sticker.id) : null;
    var decision = (msg.decision && String(msg.decision.q || '').trim()) ? msg.decision : null;
    var quote = msg.quote && String(msg.quote.text || '').trim()
      ? '<div class="wc-quote-block"><span class="wc-quote-sender">' + esc(msg.quote.sender || (msg.quote.role === 'user' ? '我' : name)) + '：</span>' + esc(displayCardText(msg.quote.text)) + '</div>'
      : '';
    var bubbleInner = decision
      ? decisionCardHtml(msg)
      : (sticker
        ? (stickerItem ? stickerUrlHtml(stickerItem, 'wc-msg-sticker') : '<span class="wc-sticker-missing">表情包已不在库里</span>')
        : esc(msg.content));
    return '' +
      '<div class="wc-msg ' + (isUser ? 'user' : 'bot') + ' ' + (sticker ? 'is-sticker' : '') + '" data-wc-content="' + attr(displayCardText(msg.content)) + '">' +
        avatarHtml(avatar, name) +
        '<div class="wc-msg-bubble' + (sticker ? ' is-sticker' : '') + (decision ? ' is-decision' : '') + '">' + quote + bubbleInner + '</div>' +
      '</div>';
  }

  function playChatEnter(el, role) {
    if (!el || (role !== 'user' && role !== 'assistant')) return;
    var enterClass = role === 'user' ? 'wc-msg-in-user' : 'wc-msg-in-bot';
    el.classList.add(enterClass);
    el.addEventListener('animationend', function () {
      el.classList.remove('wc-msg-in-user', 'wc-msg-in-bot');
    }, { once: true });
  }

  // 发消息/回消息只往列表尾部补一条，不整页重绘，输入框和键盘不会被拆掉
  function appendChatMessageToView(msg) {
    if (!msg) return false;
    var scroll = document.getElementById('wc-chat-scroll');
    if (!scroll || wcState.view !== 'chat') return false;
    var empty = scroll.querySelector('.wc-chat-empty');
    if (empty) empty.remove();
    var before = scroll.lastElementChild;
    scroll.insertAdjacentHTML('beforeend', renderChatMsg(msg));
    var el = scroll.lastElementChild;
    if (!el || el === before) return false;
    wcState.animMsgRole = '';
    playChatEnter(el, msg.role);
    scroll.scrollTop = scroll.scrollHeight;
    requestAnimationFrame(function () {
      if (scroll.isConnected) scroll.scrollTop = scroll.scrollHeight;
    });
    return true;
  }

  function removeChatQuoteBar() {
    var bar = document.querySelector('.wc-chat-quote-bar');
    if (bar) bar.remove();
  }


  function renderChatView() {
    var list = getHistory(wcState.charId);
    var quote = wcState.quote && String(wcState.quote.text || '').trim() ? wcState.quote : null;
    var quoteBar = quote
      ? '<div class="wc-chat-quote-bar">' +
          '<div class="wc-chat-quote-main">' +
            '<div class="wc-chat-quote-label">引用 ' + esc(quote.sender || '我') + '</div>' +
            '<div class="wc-chat-quote-text">' + esc(displayCardText(quote.text)) + '</div>' +
          '</div>' +
          '<button type="button" class="wc-chat-quote-close" onclick="wcClearQuote()" aria-label="取消引用">×</button>' +
        '</div>'
      : '';
    var empty = '' +
      '<div class="wc-chat-empty">' +
        '<div class="wc-chat-empty-title">这里不接 API</div>' +
        '<div class="wc-chat-empty-desc">输入一句发出去，点「回复」让它从字卡和表情库里自己挑一句或一张回你。不喜欢字卡的人，可以完全不开这个 App。</div>' +
      '</div>';
    return '' +
      '<div class="wc-chat-view">' +
        '<div class="wc-chat-scroll" id="wc-chat-scroll">' +
          (list.length ? list.map(renderChatMsg).join('') : empty) +
        '</div>' +
        quoteBar +
        '<div class="wc-chat-inputbar-v2" id="wc-chat-inputbar">' +
          '<button type="button" class="wc-circle-btn wc-plus-toggle" onclick="wcTogglePlus()" title="更多功能" aria-label="更多功能">' +
            '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>' +
          '</button>' +
          '<div class="wc-pill-input-box">' +
            '<textarea id="wc-chat-input" class="wc-capsule-textarea" rows="1" maxlength="200" placeholder="发消息" oninput="wcInputChanged(this)" onfocus="wcClosePlus()" onkeydown="wcChatKeydown(event)"></textarea>' +
            '<button type="button" class="wc-inline-mic" title="语音输入" aria-label="语音输入" onclick="wcVoiceHint()">' +
              '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M6 11v1a6 6 0 0 0 12 0v-1"></path><path d="M12 18v3"></path></svg>' +
            '</button>' +
          '</div>' +
          '<button type="button" class="wc-circle-btn wc-emoji-outside" onclick="wcOpenStickerPicker(\'send\')" title="表情包" aria-label="表情包">' +
            '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"></circle><path d="M8.5 14s1.3 1.8 3.5 1.8 3.5-1.8 3.5-1.8"></path><line x1="9" y1="9.5" x2="9.01" y2="9.5"></line><line x1="15" y1="9.5" x2="15.01" y2="9.5"></line></svg>' +
          '</button>' +
          '<button type="button" class="wc-circle-btn wc-reply-key" onclick="wcReply()" title="让 TA 回一句" aria-label="让 TA 回一句">' +
            '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10 4 15l5 5"></path><path d="M4 15h9a6 6 0 0 0 6-6V4"></path></svg>' +
          '</button>' +
          '<div class="wc-bar-action-slot">' +
            '<button type="button" class="wc-send-text-btn" onclick="wcSendText()">发送</button>' +
          '</div>' +
        '</div>' +
        '<div class="plus-action-drawer-v3 wc-plus-drawer plus-grid-drawer" id="wc-plus-drawer">' +
          '<div class="plus-grid-pages">' +
            '<div class="plus-grid-page plus-grid-page-single">' +
              '<div class="plus-grid-item" onclick="wcClosePlus();wcQuickAdd()">' +
                '<div class="plus-grid-icon"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="3"></rect><path d="M12 9v6M9 12h6"></path></svg></div>' +
                '<div class="plus-grid-text">新建字卡</div>' +
              '</div>' +
              '<div class="plus-grid-item" onclick="wcClosePlus();wcSwitchView(\'library\')">' +
                '<div class="plus-grid-icon"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="3"></rect><path d="M3 10h18M9 10v10"></path></svg></div>' +
                '<div class="plus-grid-text">字卡库</div>' +
              '</div>' +
              '<div class="plus-grid-item" onclick="wcClosePlus();wcSwitchView(\'memory\')">' +
                '<div class="plus-grid-icon"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6.5A2.5 2.5 0 0 0 4 20.5z"></path><path d="M4 20.5V5.5M8 7h8M8 11h6"></path></svg></div>' +
                '<div class="plus-grid-text">记忆总结</div>' +
              '</div>' +
              '<div class="plus-grid-item" onclick="wcClosePlus();wcOpenDecisionComposer()">' +
                '<div class="plus-grid-icon"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8Z"></path></svg></div>' +
                '<div class="plus-grid-text">决策</div>' +
              '</div>' +
              '<div class="plus-grid-item" onclick="wcClosePlus();wcSwitchView(\'settings\')">' +
                '<div class="plus-grid-icon"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="3"></circle><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"></path></svg></div>' +
                '<div class="plus-grid-text">字卡设定</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function bindChatLongPress() {
    var scroll = document.getElementById('wc-chat-scroll');
    if (!scroll) return;
    var timer = 0;
    var startX = 0;
    var startY = 0;
    var moved = false;

    function clearTimer() {
      if (timer) {
        clearTimeout(timer);
        timer = 0;
      }
    }

    function quoteMessage(msgEl) {
      if (!msgEl) return;
      var text = String(msgEl.getAttribute('data-wc-content') || '').trim();
      if (!text) return;
      var isUser = msgEl.classList.contains('user');
      window.wcStartQuote({
        role: isUser ? 'user' : 'assistant',
        sender: isUser ? '我' : charLabel(wcState.charId),
        text: text
      });
    }

    scroll.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      var msgEl = e.target && e.target.closest ? e.target.closest('.wc-msg') : null;
      if (!msgEl || msgEl.classList.contains('system')) return;
      startX = e.clientX;
      startY = e.clientY;
      moved = false;
      clearTimer();
      timer = setTimeout(function () {
        timer = 0;
        if (moved) return;
        quoteMessage(msgEl);
      }, 500);
    }, { passive: true });

    scroll.addEventListener('pointermove', function (e) {
      if (!timer) return;
      if (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8) {
        moved = true;
        clearTimer();
      }
    }, { passive: true });

    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (name) {
      scroll.addEventListener(name, clearTimer, { passive: true });
    });

    scroll.addEventListener('contextmenu', function (e) {
      var msgEl = e.target && e.target.closest ? e.target.closest('.wc-msg') : null;
      if (!msgEl) return;
      e.preventDefault();
      quoteMessage(msgEl);
    });
  }

  function renderCardContent(card) {
    var sticker = parseStickerMarker(card.text);
    if (!sticker) return '<div class="wc-card-text">' + esc(card.text) + '</div>';
    var item = findLibrarySticker(sticker.id);
    var image = item ? stickerUrlHtml(item, 'wc-card-sticker-img') : '';
    return '' +
      '<div class="wc-card-sticker">' +
        (image || '<span class="wc-card-sticker-missing">表情包已不在库里</span>') +
        '<span class="wc-card-sticker-name">' + esc(sticker.name) + '</span>' +
      '</div>';
  }

  function renderGroupHtml(group) {
    var cards = Array.isArray(group.cards) ? group.cards : [];
    var cardsHtml = cards.length ? cards.map(function (card) {
      var isSticker = !!parseStickerMarker(card.text);
      return '' +
        '<div class="wc-card ' + (card.enabled ? '' : 'is-off') + '">' +
          '<div class="wc-card-main">' +
            renderCardContent(card) +
            '<div class="wc-card-meta">' +
              (String(card.id || '').indexOf('stolen_user_') === 0
                ? '你发过的话 · 之后可能会被拿出来用'
                : ((isSticker ? '表情卡 · ' : '') + (card.keywords.length ? '关键词：' + esc(card.keywords.join(' / ')) : '无关键词 · 只在手动抽卡出现'))) +
            '</div>' +
          '</div>' +
          '<div class="wc-card-actions">' +
            '<button type="button" class="wc-mini-btn" onclick="wcToggleCard(\'' + attr(group.id) + '\',\'' + attr(card.id) + '\')">' + (card.enabled ? '停用' : '启用') + '</button>' +
            '<button type="button" class="wc-mini-btn" onclick="wcOpenCardEditor(\'' + attr(group.id) + '\',\'' + attr(card.id) + '\')">编辑</button>' +
            '<button type="button" class="wc-mini-btn danger" onclick="wcDeleteCard(\'' + attr(group.id) + '\',\'' + attr(card.id) + '\')">删除</button>' +
          '</div>' +
        '</div>';
    }).join('') : '<div class="wc-empty-line">还没有卡，点「＋ 字卡」写一句。</div>';

    return '' +
      '<div class="wc-group">' +
        '<div class="wc-group-head">' +
          '<div class="wc-group-title-wrap">' +
            '<div class="wc-group-name">' + esc(group.name) + '</div>' +
            '<div class="wc-group-count">' + cards.length + ' 张</div>' +
          '</div>' +
          '<div class="wc-group-actions">' +
            '<button type="button" class="wc-mini-btn" onclick="wcOpenGroupEditor(\'' + attr(group.id) + '\')">改名</button>' +
            '<button type="button" class="wc-mini-btn accent" onclick="wcOpenCardEditor(\'' + attr(group.id) + '\',\'\')">＋ 字卡</button>' +
            '<button type="button" class="wc-mini-btn danger" onclick="wcDeleteGroup(\'' + attr(group.id) + '\')">删分类</button>' +
          '</div>' +
        '</div>' +
        cardsHtml +
      '</div>';
  }

  function renderGroupsInner(deck) {
    var activeCategory = wcState.category;
    var groups = activeCategory ? deck.groups.filter(function (g) { return g.id === activeCategory; }) : deck.groups;
    if (!groups.length) {
      return '<div class="wc-empty-state">' +
        '<div class="wc-empty-title">这个板块还没有分类</div>' +
        '<div class="wc-empty-desc">先建一个分类，再写几张这个角色会说的话。</div>' +
        '<button type="button" class="wc-primary-btn" onclick="wcOpenGroupEditor()">新建第一类</button>' +
      '</div>';
    }
    return groups.map(renderGroupHtml).join('');
  }

  function renderLibraryView() {
    var charDeck = getDeck('char', wcState.charId);
    var globalDeck = getDeck('global', '');
    var deck = wcState.tab === 'global' ? globalDeck : charDeck;
    if (wcState.category && !deck.groups.some(function (g) { return g.id === wcState.category; })) {
      wcState.category = '';
    }
    var activeCategory = wcState.category;
    var showChips = deck.groups.length > 1;
    var categoryHtml = showChips
      ? ('<button type="button" data-wc-cat="" class="wc-category-chip ' + (!activeCategory ? 'active' : '') + '" onclick="wcPickCategory(\'\')">全部</button>' +
        deck.groups.map(function (group) {
          return '<button type="button" data-wc-cat="' + attr(group.id) + '" class="wc-category-chip ' + (group.id === activeCategory ? 'active' : '') + '" onclick="wcPickCategory(\'' + attr(group.id) + '\')">' + esc(categoryChipName(group)) + '</button>';
        }).join(''))
      : '';

    return '' +
      '<div class="wc-library-scroll">' +
        '<div class="wc-app-intro">' +
          '<div class="wc-app-intro-title">两个板块，各自分类</div>' +
          '<div class="wc-app-intro-desc">通用板块给所有角色共用，角色板块只给当前角色。每个板块里再分「日常」「关心」「晚安」这类分类，卡放在分类里，找起来不混。聊天匹配只在本地跑；智能导入可以选模型帮忙分类，不配也能按关键词粗分。</div>' +
        '</div>' +
        '<div class="wc-tabs">' +
          '<button type="button" class="wc-tab ' + (wcState.tab === 'global' ? 'active' : '') + '" onclick="wcSwitchTab(\'global\')">通用 <span>' + countCards(globalDeck) + '</span></button>' +
          '<button type="button" class="wc-tab ' + (wcState.tab === 'char' ? 'active' : '') + '" onclick="wcSwitchTab(\'char\')">角色 <span>' + countCards(charDeck) + '</span></button>' +
        '</div>' +
        '<div class="wc-board-scope">' + (wcState.tab === 'global' ? '通用板块 · 所有角色共用' : '角色板块 · ' + esc(charLabel(wcState.charId))) + '</div>' +
        (showChips ? ('<div class="wc-category-strip">' + categoryHtml + '</div>') : '') +
        '<div class="wc-toolbar">' +
          '<button type="button" class="wc-tool-btn" onclick="wcOpenGroupEditor()">＋ 新建分类</button>' +
          '<button type="button" class="wc-tool-btn accent" onclick="wcOpenCardEditor(\'\',\'\')">＋ 新建字卡</button>' +
          '<button type="button" class="wc-tool-btn smart" onclick="wcOpenImportModal()">智能导入</button>' +
        '</div>' +
        '<div class="wc-groups" id="wc-groups">' + renderGroupsInner(deck) + '</div>' +
        '<div class="wc-memory-entry" onclick="wcSwitchView(\'memory\')">' +
          '<div class="wc-memory-entry-main">' +
            '<div class="wc-memory-entry-title">记忆总结</div>' +
            '<div class="wc-memory-entry-desc">只存在字卡里；想给 API 对话用，可以复制过去自己粘贴。</div>' +
          '</div>' +
          '<span class="wc-memory-entry-arrow">›</span>' +
        '</div>' +
      '</div>';
  }

  function renderMemoryView() {
    var memory = getMemory(wcState.charId);
    return '' +
      '<div class="wc-memory-scroll">' +
        '<div class="wc-memory-head">' +
          '<div class="wc-memory-title">记忆总结 · ' + esc(charLabel(wcState.charId)) + '</div>' +
          '<div class="wc-memory-desc">这块只存在字卡 App 里，不会自动写进微信 / API 聊天的总结。想给 API 对话用，点「复制」，再去那边自己粘贴。也可以什么都不写，只让字卡自己记着。</div>' +
        '</div>' +
        '<textarea id="wc-memory-textarea" class="wc-memory-textarea" maxlength="4000" placeholder="写这个角色和你的重要记忆、关系变化、不能忘的约定..." oninput="wcSaveMemory(true)">' + esc(memory) + '</textarea>' +
        '<div class="wc-memory-actions">' +
          '<button type="button" class="wc-memory-btn primary" onclick="wcSaveMemory(false)">保存</button>' +
          '<button type="button" class="wc-memory-btn" onclick="wcCopyMemory()">复制</button>' +
          '<button type="button" class="wc-memory-btn danger" onclick="wcClearMemory()">清空</button>' +
        '</div>' +
        '<div class="wc-memory-status" id="wc-memory-status">' + (memory ? '已保存在本机' : '还没有记忆总结') + '</div>' +
        '<div class="wc-memory-foot">只保存在本机 · 不参与字卡匹配 · 不会自动同步到 API 聊天</div>' +
      '</div>';
  }

  function renderSettingsView() {
    var active = (document.body && document.body.getAttribute('data-pop-skin') === 'pop') ? 'pop' : currentWordCardSkin();
    var av = charAvatar(wcState.charId);
    var charName = charLabel(wcState.charId);
    var replyMode = stickerReplyMode(wcState.charId);
    var stickerCount = stickerLibrary().items.length;
    var replyModes = [
      { id: 'sometimes', label: '偶尔', sub: '约三分之一' },
      { id: 'always', label: '每次', sub: '有表情就发' },
      { id: 'off', label: '不发', sub: '只回文字' }
    ];
    var replyModeHtml = replyModes.map(function (item) {
      return '<button type="button" class="wc-sticker-reply-btn ' + (item.id === replyMode ? 'active' : '') + '" onclick="wcSetStickerReplyMode(\'' + item.id + '\')">' +
        '<span class="wc-sticker-reply-name">' + esc(item.label) + '</span>' +
        '<span class="wc-sticker-reply-sub">' + esc(item.sub) + '</span>' +
      '</button>';
    }).join('');
    var cards = WC_SKINS.map(function (skin) {
      return '' +
        '<button type="button" class="wc-skin-card ' + (skin.id === active ? 'active' : '') + '" data-wc-skin-option="' + attr(skin.id) + '" onclick="wcSetSkin(\'' + attr(skin.id) + '\')">' +
          '<span class="wc-skin-thumb" data-skin="' + attr(skin.id) + '" aria-hidden="true"></span>' +
          '<span class="wc-skin-main">' +
            '<span class="wc-skin-name">' + esc(skin.label) + '</span>' +
            '<span class="wc-skin-sub">' + esc(skin.sub) + '</span>' +
          '</span>' +
          '<span class="wc-skin-check" aria-hidden="true">✓</span>' +
        '</button>';
    }).join('');

    return '' +
      '<div class="wc-settings-scroll">' +
        '<div class="wc-settings-head">' +
          '<div class="wc-settings-title">字卡设定</div>' +
          '<div class="wc-settings-desc">大多数皮肤只换这个字卡 App；「POP」是整套，会把微信也一起换成黑白极简。</div>' +
        '</div>' +
        '<div class="wc-avatar-section">' +
          '<div class="wc-avatar-section-head">' +
            '<div class="wc-skin-section-title">字卡头像</div>' +
            '<div class="wc-skin-current-label">只改这个 App</div>' +
          '</div>' +
          '<div class="wc-avatar-row">' +
            '<div class="wc-avatar-preview">' +
              (av ? '<img src="' + attr(av) + '" alt="" />' : '<span>' + esc(String(charName || '?').slice(0, 1)) + '</span>') +
            '</div>' +
            '<div class="wc-avatar-info">' +
              '<div class="wc-avatar-name">' + esc(charName) + '</div>' +
              '<div class="wc-avatar-desc">微信里的头像不会跟着改，字卡自己存一份。</div>' +
            '</div>' +
          '</div>' +
          '<div class="wc-avatar-actions">' +
            '<label class="wc-avatar-btn primary">换一张<input type="file" accept="image/*" onchange="wcPickAvatar(event)" /></label>' +
            '<button type="button" class="wc-avatar-btn" onclick="wcResetAvatar()">字母头像</button>' +
          '</div>' +
        '</div>' +
        '<div class="wc-skin-section">' +
          '<div class="wc-skin-section-head">' +
            '<div class="wc-skin-section-title">回复表情</div>' +
            '<div class="wc-skin-current-label">' + (stickerCount ? ('表情库 ' + stickerCount + ' 张') : '表情库为空') + '</div>' +
          '</div>' +
          '<div class="wc-reply-sticker-desc">' + (stickerCount
            ? '点「回复」时，TA 会像抽文字字卡一样，从你导入的表情库里自己抽一张发出来，不用再单独选。'
            : '表情库还是空的，先去微信表情包添加几张；不加也不影响文字字卡照常回复。') + '</div>' +
          '<div class="wc-sticker-reply-row">' + replyModeHtml + '</div>' +
        '</div>' +
        '<div class="wc-skin-section">' +
          '<div class="wc-skin-section-head">' +
            '<div class="wc-skin-section-title">皮肤包</div>' +
            '<div class="wc-skin-current-label">当前：' + esc(findSkin(active).label) + '</div>' +
          '</div>' +
          '<div class="wc-skin-list">' + cards + '</div>' +
        '</div>' +
        '<div class="wc-settings-note">换肤只影响背景、顶栏、气泡和字卡卡片的颜色；字卡内容、角色和记忆都不会变。</div>' +
      '</div>';
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function chatListTime(msg) {
    if (!msg) return '';
    var ts = Number(msg.timestamp || 0);
    if (!ts) return String(msg.time || '');
    var d = new Date(ts);
    var now = new Date();
    if (sameDay(d, now)) {
      return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
    var yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (sameDay(d, yesterday)) return '昨天';
    var dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var msgStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var diffDays = Math.round((dayStart - msgStart) / 86400000);
    if (diffDays > 1 && diffDays < 7) return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function chatListSortAt(msg) {
    if (!msg) return 0;
    if (msg.timestamp) return Number(msg.timestamp) || 0;
    var match = String(msg.time || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return 0;
    var d = new Date();
    d.setHours(Number(match[1]) || 0, Number(match[2]) || 0, 0, 0);
    if (d.getTime() > Date.now() + 5 * 60 * 1000) d.setDate(d.getDate() - 1);
    return d.getTime();
  }

  function chatListPreview(msg) {
    if (!msg) return '还没有聊天，点进去开始';
    if (msg.decision && msg.decision.q) return '[决策] ' + msg.decision.q;
    var sticker = parseStickerMarker(msg.content);
    if (sticker) return '[表情] ' + sticker.name;
    return String(msg.content || '').replace(/\s+/g, ' ').trim() || '[消息]';
  }

  function chatListAvatar(charId, name) {
    var src = charAvatar(charId);
    if (src) return '<img class="wc-conversation-avatar-img" src="' + attr(src) + '" alt="" />';
    return '<span class="wc-conversation-avatar-fallback">' + esc(String(name || '?').slice(0, 1)) + '</span>';
  }

  function renderConversationListView() {
    var chars = getCharacters();
    if (!chars.length) {
      return '<div class="wc-chat-list-empty">' +
        '<div class="wc-empty-title">还没有角色</div>' +
        '<div class="wc-empty-desc">先在微信里创建角色，再回来这里找她聊天。</div>' +
      '</div>';
    }
    var items = chars.map(function (c, index) {
      var id = String(c && c.id || '');
      var name = (c && c.name) || '未命名角色';
      var history = getHistory(id);
      var last = history.length ? history[history.length - 1] : null;
      return {
        id: id,
        name: name,
        order: index,
        last: last,
        lastAt: chatListSortAt(last),
        time: chatListTime(last),
        preview: chatListPreview(last)
      };
    });
    items.sort(function (a, b) {
      return (b.lastAt - a.lastAt) || (a.order - b.order);
    });
    var rows = items.map(function (item) {
      return '' +
        '<button type="button" class="wc-conversation-row" onclick="wcOpenConversation(\'' + attr(item.id) + '\')" aria-label="和' + attr(item.name) + '聊天">' +
          '<span class="wc-conversation-avatar">' + chatListAvatar(item.id, item.name) + '</span>' +
          '<span class="wc-conversation-main">' +
            '<span class="wc-conversation-line">' +
              '<span class="wc-conversation-name">' + esc(item.name) + '</span>' +
              '<span class="wc-conversation-time">' + esc(item.time) + '</span>' +
            '</span>' +
            '<span class="wc-conversation-preview">' + esc(item.preview) + '</span>' +
          '</span>' +
        '</button>';
    }).join('');
    return '<div class="wc-chat-list-scroll">' + rows + '</div>';
  }

  function updateCharSelect() {
    var select = document.getElementById('wc-char-select');
    if (!select) return;
    var chars = getCharacters();
    if (!chars.length) {
      select.innerHTML = '<option value="">当前角色</option>';
      select.value = '';
      return;
    }
    select.innerHTML = chars.map(function (c) {
      var id = String(c.id || '');
      var name = c.name || '未命名角色';
      return '<option value="' + attr(id) + '">' + esc(name) + '</option>';
    }).join('');
    if (!wcState.charId || !chars.some(function (c) { return String(c.id || '') === String(wcState.charId); })) {
      wcState.charId = String(chars[0].id || '');
    }
    select.value = wcState.charId;
  }

  function syncViewTabs() {
    var map = { chat: 'wc-tab-chat', library: 'wc-tab-library', memory: 'wc-tab-memory', settings: 'wc-tab-settings' };
    var activeView = (wcState.view === 'chat' || wcState.view === 'list') ? 'chat' : wcState.view;
    Object.keys(map).forEach(function (view) {
      var el = document.getElementById(map[view]);
      if (el) el.classList.toggle('active', activeView === view);
    });
    var nav = document.getElementById('wc-bottom-tabs');
    if (nav) nav.style.display = wcState.view === 'chat' ? 'none' : 'flex';
    var navIndex = activeView === 'chat' ? 0 : (activeView === 'library' ? 1 : (activeView === 'memory' ? 2 : 3));
    if (nav && window.LiquidTextTabs) window.LiquidTextTabs.sync(nav, navIndex);
  }

  function syncChatBarWidth() {
    var page = document.getElementById('page-wordcards');
    var bar = document.getElementById('wc-chat-inputbar');
    if (!page || !bar) return;
    var width = Math.round(page.getBoundingClientRect().width);
    if (width > 0) bar.style.width = width + 'px';
  }

  function cloneWcPageScene(view) {
    var page = document.getElementById('page-wordcards');
    if (!page) return null;
    var scene = document.createElement('div');
    scene.className = 'wc-page-scene';
    scene.dataset.wcSceneView = view;
    scene.setAttribute('aria-hidden', 'true');
    var children = Array.prototype.slice.call(page.children);
    children.forEach(function (node) {
      if (!node || node.classList.contains('wc-page-scene')) return;
      if (node.id === 'wc-app-body') {
        var bodyClone = document.createElement('div');
        bodyClone.className = 'wc-slide-body';
        bodyClone.style.cssText = node.style.cssText;
        var bodyKids = Array.prototype.slice.call(node.children);
        bodyKids.forEach(function (kid) {
          bodyClone.appendChild(kid.cloneNode(true));
        });
        scene.appendChild(bodyClone);
        return;
      }
      scene.appendChild(node.cloneNode(true));
    });
    scene.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
    var srcFields = page.querySelectorAll('input,textarea,select');
    var dstFields = scene.querySelectorAll('input,textarea,select');
    for (var i = 0; i < srcFields.length && i < dstFields.length; i++) {
      var src = srcFields[i];
      var dst = dstFields[i];
      try {
        if (src.tagName === 'SELECT') dst.value = src.value;
        else if (src.type === 'checkbox' || src.type === 'radio') dst.checked = src.checked;
        else dst.value = src.value;
      } catch (e) {}
    }
    ['.wc-chat-list-scroll', '.wc-chat-scroll', '.wc-library-scroll', '.wc-settings-scroll'].forEach(function (sel) {
      var from = page.querySelector(sel);
      var to = scene.querySelector(sel);
      if (from && to) to.scrollTop = from.scrollTop;
    });
    return scene;
  }

  function cleanupWcPageScenes() {
    window.__wcPageSceneSeq = (window.__wcPageSceneSeq || 0) + 1;
    if (window.__wcPageSceneAnims) {
      try {
        window.__wcPageSceneAnims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
      } catch (e) {}
      window.__wcPageSceneAnims = null;
    }
    var page = document.getElementById('page-wordcards');
    if (page) {
      page.classList.remove('is-wc-sliding');
      page.querySelectorAll('.wc-page-scene').forEach(function (el) { el.remove(); });
    }
  }

  function runWcPageSlide(oldScene, newScene, opening, newView) {
    if (!oldScene || !newScene) return;
    var page = document.getElementById('page-wordcards');
    if (!page) return;
    if ((window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
        typeof oldScene.animate !== 'function' || typeof newScene.animate !== 'function') {
      return;
    }
    var seq = (window.__wcPageSceneSeq || 0) + 1;
    window.__wcPageSceneSeq = seq;
    page.appendChild(oldScene);
    page.appendChild(newScene);
    page.classList.add('is-wc-sliding');
    oldScene.style.zIndex = opening ? '30' : '31';
    newScene.style.zIndex = opening ? '31' : '30';
    oldScene.style.transform = 'translate3d(0,0,0)';
    newScene.style.transform = opening ? 'translate3d(100%,0,0)' : 'translate3d(-28%,0,0)';
    oldScene.style.willChange = 'transform';
    newScene.style.willChange = 'transform';
    if (newView === 'chat') {
      var chatScroll = newScene.querySelector('.wc-chat-scroll');
      if (chatScroll) chatScroll.scrollTop = chatScroll.scrollHeight;
    }
    var duration = 380;
    var easing = 'cubic-bezier(.32,.72,0,1)';
    var oldAnim = oldScene.animate(
      [{ transform: 'translate3d(0,0,0)' }, { transform: opening ? 'translate3d(-28%,0,0)' : 'translate3d(100%,0,0)' }],
      { duration: duration, easing: easing, fill: 'forwards' }
    );
    var newAnim = newScene.animate(
      [{ transform: newScene.style.transform }, { transform: 'translate3d(0,0,0)' }],
      { duration: duration, easing: easing, fill: 'forwards' }
    );
    window.__wcPageSceneAnims = [oldAnim, newAnim];
    var done = false;
    var finish = function () {
      if (done || seq !== window.__wcPageSceneSeq) return;
      done = true;
      window.__wcPageSceneAnims = null;
      try { oldAnim.cancel(); } catch (e) {}
      try { newAnim.cancel(); } catch (e) {}
      try { oldScene.remove(); } catch (e) {}
      try { newScene.remove(); } catch (e) {}
      if (page) page.classList.remove('is-wc-sliding');
    };
    Promise.all([oldAnim.finished, newAnim.finished]).then(finish, finish);
    setTimeout(finish, duration + 80);
  }

  function renderApp() {
    var body = document.getElementById('wc-app-body');
    if (!body) return;
    var page = document.getElementById('page-wordcards');
    var prevView = wcState.__renderedView;
    var nextView = wcState.view;
    var pageActive = !!(page && page.classList.contains('active'));
    var wcSlide = pageActive && (
      (prevView === 'list' && nextView === 'chat') ||
      (prevView === 'chat' && nextView === 'list')
    );
    cleanupWcPageScenes();
    if (wcSlide && prevView === 'list') {
      var oldListScroll = body.querySelector('.wc-chat-list-scroll');
      wcState.listScroll = oldListScroll ? oldListScroll.scrollTop : 0;
    }
    var oldScene = null;
    if (wcSlide) oldScene = cloneWcPageScene(prevView);
    var animMsgRole = wcState.animMsgRole;
    wcState.animMsgRole = '';

    applyWordCardSkin(currentWordCardSkin());

    var title = document.getElementById('wc-nav-title');
    if (title) {
      var titleMap = { list: '字卡', library: '字卡库', memory: '记忆', settings: '设定' };
      title.textContent = wcState.view === 'chat' ? charLabel(wcState.charId) : (titleMap[wcState.view] || '字卡');
    }

    var appBar = document.querySelector('#page-wordcards .wc-app-bar');
    if (appBar) appBar.style.display = (wcState.view === 'library' || wcState.view === 'memory' || wcState.view === 'settings') ? '' : 'none';

    var addBtn = document.getElementById('wc-nav-add');
    if (addBtn) addBtn.style.visibility = wcState.view === 'library' ? 'visible' : 'hidden';

    updateCharSelect();
    syncViewTabs();

    // 换肤、切表情模式都会重绘设定页；先记住滚动位置，避免每次点一下就被弹回顶部
    var keepSettingsScroll = null;
    if (wcState.view === 'settings') {
      var oldSettingsScroll = body.querySelector('.wc-settings-scroll');
      if (oldSettingsScroll) keepSettingsScroll = oldSettingsScroll.scrollTop;
    }

    // 字卡库重绘（切通用/角色、换肤）也保持原位置，别让胶囊和列表跳走
    var keepLibraryScroll = null;
    if (wcState.view === 'library') {
      var oldLibraryScroll = body.querySelector('.wc-library-scroll');
      if (oldLibraryScroll) keepLibraryScroll = oldLibraryScroll.scrollTop;
    }

    if (wcState.view === 'list') {
      body.innerHTML = renderConversationListView();
      var listScrollEl = body.querySelector('.wc-chat-list-scroll');
      if (listScrollEl && wcState.listScroll != null) {
        listScrollEl.scrollTop = wcState.listScroll;
        requestAnimationFrame(function () {
          if (listScrollEl.isConnected) listScrollEl.scrollTop = wcState.listScroll;
        });
      }
    } else if (wcState.view === 'library') {
      body.innerHTML = renderLibraryView();
      if (keepLibraryScroll != null) {
        var newLibraryScroll = body.querySelector('.wc-library-scroll');
        if (newLibraryScroll) {
          newLibraryScroll.scrollTop = keepLibraryScroll;
          requestAnimationFrame(function () {
            if (newLibraryScroll.isConnected) newLibraryScroll.scrollTop = keepLibraryScroll;
          });
        }
      }
    } else if (wcState.view === 'memory') {
      body.innerHTML = renderMemoryView();
    } else if (wcState.view === 'settings') {
      body.innerHTML = renderSettingsView();
      if (keepSettingsScroll != null) {
        var newSettingsScroll = body.querySelector('.wc-settings-scroll');
        if (newSettingsScroll) {
          newSettingsScroll.scrollTop = keepSettingsScroll;
          requestAnimationFrame(function () {
            if (newSettingsScroll.isConnected) newSettingsScroll.scrollTop = keepSettingsScroll;
          });
        }
      }
    } else {
      body.innerHTML = renderChatView();
      if (animMsgRole === 'user' || animMsgRole === 'assistant') {
        var msgEls = body.querySelectorAll('.wc-msg');
        var lastMsgEl = msgEls.length ? msgEls[msgEls.length - 1] : null;
        if (lastMsgEl) {
          var enterClass = animMsgRole === 'user' ? 'wc-msg-in-user' : 'wc-msg-in-bot';
          lastMsgEl.classList.add(enterClass);
          lastMsgEl.addEventListener('animationend', function () {
            lastMsgEl.classList.remove('wc-msg-in-user', 'wc-msg-in-bot');
          }, { once: true });
        }
      }
      bindChatLongPress();
      syncChatBarWidth();
      requestAnimationFrame(syncChatBarWidth);
      setTimeout(function () {
        var scroll = document.getElementById('wc-chat-scroll');
        if (scroll) scroll.scrollTop = scroll.scrollHeight;
      }, 0);
    }
    if (wcSlide) {
      runWcPageSlide(oldScene, cloneWcPageScene(wcState.view), prevView === 'list', wcState.view);
    }
    wcState.__renderedView = wcState.view;
  }

  function ensureGroup(deck) {
    if (deck.groups.length) return deck.groups[0];
    var group = {
      id: uid('g'),
      name: wcState.tab === 'global' ? '通用' : '专属语气',
      cards: []
    };
    deck.groups.push(group);
    saveCurrentDeck(deck);
    return group;
  }

  function openWcModal() {
    var modal = document.getElementById('wordcard-modal');
    if (modal) modal.classList.add('open');
  }

  window.closeWordCardModal = function () {
    var modal = document.getElementById('wordcard-modal');
    if (modal) modal.classList.remove('open');
    wcState.cardSticker = null;
    if (window.wcCloseStickerPicker) window.wcCloseStickerPicker();
  };

  window.openWordCardApp = function (view, charId) {
    var requested = String(view || '');
    wcState.charId = String(charId || wcState.charId || activeCharId() || '');
    if (requested === 'library' || requested === 'memory' || requested === 'settings') {
      wcState.view = requested;
    } else if (requested === 'chat' && wcState.charId) {
      wcState.view = 'chat';
    } else {
      wcState.view = 'list';
    }
    wcState.tab = 'global';
    wcState.category = '';
    wcState.quote = null;
    invalidateStickerCache();
    applyWordCardSkin(readWordCardSkin());
    renderApp();
    if (typeof window.openPage === 'function') window.openPage('page-wordcards');
  };

  window.openWordCardLibrary = function () {
    window.openWordCardApp('library');
  };

  window.wcOpenConversation = function (charId) {
    wcState.charId = String(charId || '');
    wcState.view = 'chat';
    wcState.category = '';
    wcState.quote = null;
    renderApp();
  };

  window.wcNavBack = function () {
    if (wcState.view === 'chat') {
      wcState.view = 'list';
      renderApp();
      return;
    }
    if (window.wcCloseStickerPicker) window.wcCloseStickerPicker();
    if (typeof window.openPage === 'function') window.openPage('page-home');
  };

  window.wcSwitchView = function (view) {
    if (view === 'chat' || view === 'list') {
      wcState.view = 'list';
    } else {
      wcState.view = (view === 'library' || view === 'memory' || view === 'settings') ? view : 'list';
    }
    renderApp();
  };

  window.wcSwitchChar = function (charId) {
    wcState.charId = String(charId || '');
    wcState.tab = 'char';
    wcState.category = '';
    wcState.quote = null;
    renderApp();
  };

  window.wcStartQuote = function (quote) {
    if (!quote || !String(quote.text || '').trim()) return;
    wcState.quote = {
      role: quote.role === 'user' ? 'user' : 'assistant',
      sender: String(quote.sender || (quote.role === 'user' ? '我' : charLabel(wcState.charId))),
      text: String(quote.text || '').trim()
    };
    renderApp();
    setTimeout(function () {
      var input = document.getElementById('wc-chat-input');
      if (input) input.focus();
    }, 0);
    toast('已引用，输入要回的那句话');
  };

  window.wcClearQuote = function () {
    wcState.quote = null;
    renderApp();
  };

  window.wcSwitchTab = function (tab) {
    wcState.tab = tab === 'global' ? 'global' : 'char';
    wcState.category = '';
    renderApp();
  };

  window.wcPickCategory = function (categoryId) {
    var deck = currentDeck();
    wcState.category = deck.groups.some(function (g) { return g.id === categoryId; }) ? categoryId : '';

    // 只换胶囊选中态和下方分类内容，不整页重绘；否则滚动位置和列表会一起跳
    var strip = document.querySelector('.wc-category-strip');
    if (strip) {
      Array.prototype.forEach.call(strip.querySelectorAll('.wc-category-chip'), function (chip) {
        var id = chip.getAttribute('data-wc-cat') || '';
        chip.classList.toggle('active', id === (wcState.category || ''));
      });
    }
    var groupsEl = document.getElementById('wc-groups');
    if (groupsEl) groupsEl.innerHTML = renderGroupsInner(deck);
  };

  window.wcQuickAdd = function () {
    if (wcState.view !== 'library') {
      wcState.view = 'library';
      wcState.tab = 'char';
      renderApp();
    }
    window.wcOpenCardEditor('', '');
  };

  window.wcChatKeydown = function (event) {
    if (!event) return;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      window.wcSendText();
    }
  };

  window.wcSendText = function () {
    var input = document.getElementById('wc-chat-input');
    var text = input ? String(input.value || '').trim() : '';
    if (!text) return;

    var quote = wcState.quote;
    var userMsg = appendHistory(wcState.charId, 'user', text, quote ? { quote: quote } : null);
    wcState.quote = null;
    removeChatQuoteBar();
    var stolen = maybeStealUserMessage(wcState.charId, text);
    var stolenMsg = stolen
      ? appendHistory(wcState.charId, 'system', stolen.text, { kind: 'stolen', cardId: stolen.id })
      : null;

    var appended = appendChatMessageToView(userMsg);
    if (stolenMsg) appendChatMessageToView(stolenMsg);
    if (!appended) renderApp();

    if (input) {
      input.value = '';
      input.style.height = 'auto';
      input.focus();
    }
  };

  window.wcReply = function () {
    var charId = wcState.charId;
    var mode = stickerReplyMode(charId);
    var hasStickers = stickerLibrary().items.length > 0;
    var stickerFirst = false;

    if (hasStickers && mode !== 'off') {
      stickerFirst = mode === 'always' || Math.random() < STICKER_REPLY_CHANCE;
    }

    if (stickerFirst) {
      var firstSticker = pickReplySticker(charId);
      if (firstSticker) {
        var firstReply = appendHistory(charId, 'assistant', stickerMarker(firstSticker), { sticker: true, directSticker: true, autoSticker: true });
        if (!appendChatMessageToView(firstReply)) renderApp();
        return;
      }
    }

    var result = pickWordCard('', { charId: charId, manual: true });
    if (result && result.card) {
      var cardReply = appendHistory(charId, 'assistant', result.card.text, { wordcard: true, manual: true });
      if (!appendChatMessageToView(cardReply)) renderApp();
      return;
    }

    if (hasStickers) {
      var fallbackSticker = pickReplySticker(charId);
      if (fallbackSticker) {
        var fallbackReply = appendHistory(charId, 'assistant', stickerMarker(fallbackSticker), { sticker: true, directSticker: true, autoSticker: true });
        if (!appendChatMessageToView(fallbackReply)) renderApp();
        return;
      }
    }

    toast('字卡库和表情库都还是空的，去「字卡库」写几张，或先导入表情。');
  };

  window.wcVoiceHint = function () {
    toast('字卡里直接打字就行，不用按住说话。');
  };

  window.wcInputChanged = function (el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(90, el.scrollHeight || 20) + 'px';
  };

  window.wcTogglePlus = function () {
    var drawer = document.getElementById('wc-plus-drawer');
    if (!drawer) return;
    var willOpen = !drawer.classList.contains('open');
    drawer.style.display = '';
    drawer.classList.toggle('open', willOpen);
    if (willOpen) window.wcCloseStickerPicker();
    if (!willOpen) {
      setTimeout(function () {
        if (drawer && !drawer.classList.contains('open')) drawer.style.display = 'none';
      }, 320);
    }
  };

  window.wcClosePlus = function () {
    var drawer = document.getElementById('wc-plus-drawer');
    if (!drawer) return;
    drawer.classList.remove('open');
    setTimeout(function () {
      if (drawer && !drawer.classList.contains('open')) drawer.style.display = 'none';
    }, 320);
  };

  /* ---------- 决策卡：发起弹层 + 随机选择 ---------- */

  function pickWcDecisionOptions(decision) {
    var options = (decision.options || []).slice();
    for (var i = options.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = options[i];
      options[i] = options[j];
      options[j] = tmp;
    }
    if (decision.multi && options.length > 1) {
      var count = Math.random() < 0.45 ? 2 : 1;
      return options.slice(0, Math.min(count, options.length));
    }
    return options.length ? [options[0]] : [];
  }

  function sendWcDecisionMessage(decision) {
    var charId = wcState.charId;
    var decisionUserMsg = appendHistory(charId, 'user', '[决策] ' + decision.q, {
      decision: {
        q: decision.q,
        options: decision.options.slice(),
        multi: !!decision.multi,
        selected: []
      }
    });
    if (wcState.charId === charId && wcState.view === 'chat') {
      if (!appendChatMessageToView(decisionUserMsg)) renderApp();
    }
    setTimeout(function () {
      if (wcState.charId !== charId) return;
      var decisionBotMsg = appendHistory(charId, 'assistant', '[决策] ' + decision.q, {
        decision: {
          q: decision.q,
          options: decision.options.slice(),
          multi: !!decision.multi,
          selected: pickWcDecisionOptions(decision)
        }
      });
      if (wcState.view === 'chat') {
        if (!appendChatMessageToView(decisionBotMsg)) renderApp();
      }
    }, 650);
  }

  window.wcOpenDecisionComposer = function () {
    var old = document.getElementById('wc-decision-composer');
    if (old) old.remove();
    var overlay = document.createElement('div');
    overlay.id = 'wc-decision-composer';
    overlay.className = 'decision-composer-mask';
    overlay.innerHTML = '' +
      '<div class="decision-composer-card">' +
        '<div class="decision-composer-head">' +
          '<div class="decision-composer-title">决策</div>' +
          '<button type="button" class="decision-composer-close" aria-label="关闭">×</button>' +
        '</div>' +
        '<div class="decision-field-label">问题</div>' +
        '<textarea id="wc-decision-question" class="decision-question" maxlength="120" placeholder="想问什么？"></textarea>' +
        '<label class="decision-multi-row"><input type="checkbox" id="wc-decision-multi"><span>允许多选</span></label>' +
        '<div class="decision-field-label">选项</div>' +
        '<div id="wc-decision-option-list" class="decision-option-list"></div>' +
        '<button type="button" id="wc-decision-add-option" class="decision-add-option">＋ 添加选项</button>' +
        '<button type="button" id="wc-decision-send" class="decision-send">发送</button>' +
      '</div>';
    document.body.appendChild(overlay);

    var qEl = overlay.querySelector('#wc-decision-question');
    var multiEl = overlay.querySelector('#wc-decision-multi');
    var listEl = overlay.querySelector('#wc-decision-option-list');
    var addBtn = overlay.querySelector('#wc-decision-add-option');
    var sendBtn = overlay.querySelector('#wc-decision-send');
    var closeBtn = overlay.querySelector('.decision-composer-close');

    function addOption(value, focus) {
      if (listEl.children.length >= 6) {
        toast('最多 6 个选项');
        return;
      }
      var row = document.createElement('div');
      row.className = 'decision-option-row';
      var input = document.createElement('input');
      input.type = 'text';
      input.className = 'decision-option-input';
      input.maxLength = 40;
      input.placeholder = '填写选项';
      input.value = value || '';
      row.appendChild(input);
      listEl.appendChild(row);
      if (!value && focus !== false) {
        setTimeout(function () {
          try { input.focus({ preventScroll: true }); } catch (e) {}
        }, 40);
      }
    }

    function close() {
      try {
        if (document.activeElement && overlay.contains(document.activeElement)) document.activeElement.blur();
      } catch (e) {}
      overlay.remove();
      document.removeEventListener('keydown', onKey);
    }

    function onKey(e) {
      if (e.key === 'Escape') close();
    }

    document.addEventListener('keydown', onKey);
    addOption('', false);
    addOption('', false);
    closeBtn.onclick = close;
    overlay.onclick = function (e) {
      if (e.target === overlay) close();
    };
    addBtn.onclick = function () { addOption(); };
    sendBtn.onclick = function () {
      var q = String(qEl.value || '').trim();
      var options = Array.prototype.map.call(
        listEl.querySelectorAll('.decision-option-input'),
        function (input) { return String(input.value || '').trim(); }
      ).filter(Boolean);
      if (!q) {
        toast('先写一个问题');
        qEl.focus({ preventScroll: true });
        return;
      }
      if (options.length < 2) {
        toast('至少填两个选项');
        return;
      }
      sendWcDecisionMessage({
        q: q,
        options: options,
        multi: !!multiEl.checked,
        selected: []
      });
      close();
    };
  };

  /* ---------- 表情包选择器（发送 / 做成表情卡） ---------- */

  function ensureStickerSheet() {
    var sheet = document.getElementById('wc-sticker-sheet');
    if (sheet) return sheet;
    sheet = document.createElement('div');
    sheet.id = 'wc-sticker-sheet';
    sheet.className = 'wc-sticker-sheet';
    sheet.innerHTML = '' +
      '<div class="wc-sticker-backdrop"></div>' +
      '<div class="wc-sticker-panel" role="dialog" aria-modal="true" aria-labelledby="wc-sticker-title">' +
        '<div class="wc-sticker-head">' +
          '<div class="wc-sticker-head-copy">' +
            '<div class="wc-sticker-title" id="wc-sticker-title">表情包</div>' +
            '<div class="wc-sticker-sub" id="wc-sticker-sub">只读取微信表情库，不会发到微信</div>' +
          '</div>' +
          '<button type="button" class="wc-sticker-close" aria-label="关闭">×</button>' +
        '</div>' +
        '<input id="wc-sticker-search" class="wc-sticker-search" type="search" placeholder="搜表情名" autocomplete="off">' +
        '<div class="wc-sticker-cats" id="wc-sticker-cats"></div>' +
        '<div class="wc-sticker-grid" id="wc-sticker-grid"></div>' +
      '</div>';
    document.body.appendChild(sheet);
    sheet.querySelector('.wc-sticker-backdrop').addEventListener('click', function () {
      window.wcCloseStickerPicker();
    });
    sheet.querySelector('.wc-sticker-close').addEventListener('click', function () {
      window.wcCloseStickerPicker();
    });
    sheet.querySelector('#wc-sticker-search').addEventListener('input', function () {
      wcState.stickerQuery = String(this.value || '');
      renderStickerPicker();
    });
    return sheet;
  }

  function syncStickerSheetSkin() {
    var sheet = document.getElementById('wc-sticker-sheet');
    var page = document.getElementById('page-wordcards');
    if (!sheet || !page) return;
    var rect = page.getBoundingClientRect();
    if (rect.width && rect.height) {
      sheet.style.left = rect.left + 'px';
      sheet.style.top = rect.top + 'px';
      sheet.style.width = rect.width + 'px';
      sheet.style.height = rect.height + 'px';
    }
    var computed = window.getComputedStyle(page);
    ['--wc-panel', '--wc-panel-soft', '--wc-text', '--wc-sub', '--wc-line', '--wc-accent'].forEach(function (name) {
      var value = computed.getPropertyValue(name);
      if (value) sheet.style.setProperty(name, value.trim());
    });
  }

  function renderStickerPicker() {
    var sheet = document.getElementById('wc-sticker-sheet');
    if (!sheet) return;
    var catsEl = document.getElementById('wc-sticker-cats');
    var gridEl = document.getElementById('wc-sticker-grid');
    var subEl = document.getElementById('wc-sticker-sub');
    if (!catsEl || !gridEl) return;

    var all = stickerLibrary().items;
    var categories = stickerCategories();
    var activeCat = wcState.stickerCat || '__all__';
    var chips = '<button type="button" class="wc-sticker-cat' + (activeCat === '__all__' ? ' active' : '') + '" data-cat="__all__">全部</button>';
    chips += categories.map(function (cat) {
      return '<button type="button" class="wc-sticker-cat' + (activeCat === cat ? ' active' : '') + '" data-cat="' + attr(cat) + '">' + esc(cat) + '</button>';
    }).join('');
    catsEl.innerHTML = chips;
    Array.prototype.forEach.call(catsEl.querySelectorAll('.wc-sticker-cat'), function (chip) {
      chip.onclick = function () {
        wcState.stickerCat = chip.getAttribute('data-cat') || '__all__';
        renderStickerPicker();
      };
    });

    var query = String(wcState.stickerQuery || '').trim().toLowerCase();
    var items = all.filter(function (item) {
      if (activeCat !== '__all__' && item.category !== activeCat) return false;
      if (!query) return true;
      return (item.name + ' ' + item.category + ' ' + item.note).toLowerCase().indexOf(query) !== -1;
    });

    if (subEl) {
      subEl.textContent = wcState.stickerMode === 'card'
        ? '选一张表情，保存后它就是你字卡库里的一张卡'
        : '只读取微信表情库，不会把表情发到微信';
    }
    if (!items.length) {
      gridEl.innerHTML = all.length
        ? '<div class="wc-sticker-empty"><div class="wc-sticker-empty-title">没有匹配的表情</div><div class="wc-sticker-empty-desc">换个分类或关键词试试。</div></div>'
        : '<div class="wc-sticker-empty"><div class="wc-sticker-empty-title">表情库还是空的</div><div class="wc-sticker-empty-desc">先去微信「表情包」里添加几张，再回字卡用。</div></div>';
      return;
    }
    gridEl.innerHTML = items.map(function (item) {
      return '<button type="button" class="wc-sticker-item" data-id="' + attr(item.id) + '" title="' + attr(item.name) + '">' +
        stickerUrlHtml(item, 'wc-sticker-thumb') +
        '<span class="wc-sticker-name">' + esc(item.name) + '</span>' +
      '</button>';
    }).join('');
    Array.prototype.forEach.call(gridEl.querySelectorAll('.wc-sticker-item'), function (btn) {
      btn.onclick = function () { window.wcPickSticker(btn.getAttribute('data-id')); };
    });
  }

  function cardStickerDraftHtml(sticker) {
    var item = sticker ? findLibrarySticker(sticker.id) : null;
    return '' +
      '<div class="wc-card-sticker-draft-main">' +
        (item ? stickerUrlHtml(item, 'wc-card-sticker-draft-img') : '<span class="wc-card-sticker-draft-empty">?</span>') +
        '<div class="wc-card-sticker-draft-copy">' +
          '<div class="wc-card-sticker-draft-title">表情包 · ' + esc(sticker ? sticker.name : '未选择') + '</div>' +
          '<div class="wc-hint">' + (item ? '这张卡被抽到时，会直接发这个表情。' : '这个表情已经从微信库里删掉了，这张卡可能发不出来。') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="wc-card-sticker-draft-actions">' +
        '<button type="button" class="wc-mini-btn" onclick="wcOpenStickerPicker(\'card\')">换一个</button>' +
        '<button type="button" class="wc-mini-btn" onclick="wcClearCardSticker()">改回文字</button>' +
      '</div>';
  }

  function syncCardStickerDraft() {
    var textWrap = document.getElementById('wc-card-text-wrap');
    var stickerWrap = document.getElementById('wc-card-sticker-wrap');
    if (!textWrap || !stickerWrap) return;
    if (wcState.cardSticker) {
      textWrap.hidden = true;
      stickerWrap.hidden = false;
      stickerWrap.innerHTML = cardStickerDraftHtml(wcState.cardSticker);
    } else {
      textWrap.hidden = false;
      stickerWrap.hidden = true;
      stickerWrap.innerHTML = '';
    }
  }

  window.wcOpenStickerPicker = function (mode) {
    wcState.stickerMode = mode === 'card' ? 'card' : 'send';
    wcState.stickerCat = '__all__';
    wcState.stickerQuery = '';
    if (window.wcClosePlus) window.wcClosePlus();
    invalidateStickerCache();
    var sheet = ensureStickerSheet();
    syncStickerSheetSkin();
    var search = document.getElementById('wc-sticker-search');
    if (search) search.value = '';
    var title = document.getElementById('wc-sticker-title');
    if (title) title.textContent = wcState.stickerMode === 'card' ? '选表情做字卡' : '发表情';
    renderStickerPicker();
    if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
    sheet.classList.add('is-open');
  };

  window.wcCloseStickerPicker = function () {
    var sheet = document.getElementById('wc-sticker-sheet');
    if (sheet) sheet.classList.remove('is-open');
    wcState.stickerMode = '';
  };

  window.wcPickSticker = function (id) {
    var item = findLibrarySticker(id);
    if (!item) return;
    if (wcState.stickerMode === 'card') {
      wcState.cardSticker = { id: item.id, name: item.name };
      var textEl = document.getElementById('wc-card-text');
      if (textEl) textEl.value = stickerMarker(item);
      syncCardStickerDraft();
      window.wcCloseStickerPicker();
      toast('已选表情，保存后就是一张表情卡');
      return;
    }
    window.wcCloseStickerPicker();
    var stickerMsg = appendHistory(wcState.charId, 'user', stickerMarker(item), { sticker: true, directSticker: true });
    if (!appendChatMessageToView(stickerMsg)) renderApp();
  };

  window.wcClearCardSticker = function () {
    wcState.cardSticker = null;
    var textEl = document.getElementById('wc-card-text');
    if (textEl) textEl.value = '';
    syncCardStickerDraft();
    if (textEl) textEl.focus();
  };

  window.wcSaveMemory = function (silent) {
    var ta = document.getElementById('wc-memory-textarea');
    if (!ta) return;
    setMemory(wcState.charId, String(ta.value || ''));
    var status = document.getElementById('wc-memory-status');
    if (status) status.textContent = String(ta.value || '').trim() ? '已保存在本机' : '还没有记忆总结';
    if (!silent) toast('记忆总结已保存在字卡里');
  };

  window.wcCopyMemory = function () {
    var text = getMemory(wcState.charId);
    if (!text.trim()) {
      toast('还没有记忆总结，先写一点');
      return;
    }

    function done() {
      toast('已复制：去 API 对话的总结里自己粘贴');
    }

    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done();
      } catch (e) {
        toast('复制失败，可以长按手动复制');
      }
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  };

  window.wcClearMemory = function () {
    if (!confirm('清空这个角色的记忆总结？只清字卡里的这一份，不影响 API 聊天。')) return;
    setMemory(wcState.charId, '');
    var ta = document.getElementById('wc-memory-textarea');
    if (ta) ta.value = '';
    var status = document.getElementById('wc-memory-status');
    if (status) status.textContent = '还没有记忆总结';
    toast('已清空');
  };

  function setWcModalPrimaryLabel(label) {
    var btn = document.getElementById('wc-modal-primary');
    if (btn) btn.textContent = label;
  }

  var wcImportAutoTimer = null;

  var IMPORT_KEYWORDS = [
    '晚安', '睡了', '好梦', '早点睡', '困', '熬夜',
    '累', '辛苦', '加班', '忙', '撑不住', '难过', '哭', '压力', '烦', '别怕', '抱抱', '没事',
    '想你', '爱你', '喜欢你', '亲亲', '撒娇', '乖', '黏',
    '宝宝', '老婆', '老公', '亲爱的', '宝贝',
    '早安', '午安', '在吗', '在不在', '干嘛', '今天', '吃了吗',
    '饿', '吃饭', '早餐', '午饭', '晚饭', '夜宵',
    '下雨', '天气', '冷', '热', '风', '太阳', '雪',
    '疼', '不舒服', '姨妈', '月经', '身体'
  ];

  var IMPORT_CATEGORY_RULES = [
    { re: /晚安|睡了|好梦|早点睡|困|熬夜/, cat: /晚安|睡/ },
    { re: /累|辛苦|加班|忙|撑不住|难过|哭|压力|烦|别怕|抱抱|没事/, cat: /关心|安慰/ },
    { re: /想你|爱你|喜欢你|亲亲|撒娇|乖|黏/, cat: /情话|想你|撒娇|爱/ },
    { re: /宝宝|老婆|老公|亲爱的|宝贝|称呼/, cat: /称呼|爱称/ },
    { re: /早安|午安|在吗|在不在|干嘛|今天|吃了吗/, cat: /日常|问候/ },
    { re: /饿|吃饭|早餐|午饭|晚饭|夜宵|吃/, cat: /日常|吃/ },
    { re: /下雨|天气|冷|热|风|太阳|雪/, cat: /天气|时间/ },
    { re: /疼|不舒服|姨妈|月经|身体|睡|熬夜/, cat: /身体|健康|状态/ }
  ];

  function importCategoryGroups(deck) {
    return (deck && Array.isArray(deck.groups) ? deck.groups : []).filter(function (group) {
      return group && group.id !== STOLEN_GROUP_ID;
    });
  }

  function normalizeImportText(value) {
    return String(value || '').toLowerCase().replace(/\s+/g, '').replace(/[，。！？、,.!?~～…—\-]/g, '');
  }

  function splitImportText(raw) {
    var lines = String(raw || '').replace(/\r/g, '').split('\n');
    var out = [];
    lines.forEach(function (line) {
      var text = String(line || '').trim()
        .replace(/^[\-•·*#>]+/, '')
        .replace(/^\d+[.、)）]\s*/, '')
        .replace(/^["“”'‘’]+|["“”'‘’]+$/g, '')
        .trim();
      if (!text) return;
      if (text.length > 160) {
        text.split(/[。！？!?；;]/).forEach(function (part) {
          var piece = part.trim();
          if (piece) out.push(piece.slice(0, 300));
        });
      } else {
        out.push(text.slice(0, 300));
      }
    });
    return out.filter(Boolean).slice(0, 30);
  }

  function extractImportKeywords(text) {
    var normalized = normalizeImportText(text);
    var out = [];
    IMPORT_KEYWORDS.forEach(function (word) {
      if (normalized.indexOf(normalizeImportText(word)) >= 0 && out.indexOf(word) < 0) out.push(word);
    });
    return out.slice(0, 4);
  }

  function localImportCategory(text, deck) {
    var groups = importCategoryGroups(deck);
    var normalized = normalizeImportText(text);
    var best = null;
    var bestScore = 0;
    groups.forEach(function (group) {
      var score = 0;
      if (normalized.indexOf(normalizeImportText(group.name)) >= 0) score += 2;
      (group.cards || []).forEach(function (card) {
        (card.keywords || []).forEach(function (keyword) {
          var key = normalizeImportText(keyword);
          if (key && normalized.indexOf(key) >= 0) score += 3;
        });
      });
      IMPORT_CATEGORY_RULES.forEach(function (rule) {
        if (rule.re.test(text) && rule.cat.test(group.name)) score += 6;
      });
      if (score > bestScore) {
        bestScore = score;
        best = group;
      }
    });
    if (best && bestScore > 0) return best.name;
    var fallback = groups.filter(function (group) { return /日常|问候/.test(group.name); })[0];
    return fallback ? fallback.name : '其他';
  }

  function localClassifyImport(text, deck) {
    return splitImportText(text).map(function (line) {
      return {
        text: line,
        category: localImportCategory(line, deck),
        keywords: extractImportKeywords(line)
      };
    });
  }

  function parseImportCards(raw) {
    var text = String(raw || '').trim()
      .replace(/<(?:think|thinking|thought)>[\s\S]*?<\/(?:think|thinking|thought)>/gi, '')
      .replace(/```(?:json)?/gi, '')
      .replace(/```/g, '')
      .trim();
    var start = text.indexOf('{');
    var end = text.lastIndexOf('}');
    var arrStart = text.indexOf('[');
    var arrEnd = text.lastIndexOf(']');
    var parsed = null;
    try {
      if (start >= 0 && end > start) parsed = JSON.parse(text.slice(start, end + 1));
      else if (arrStart >= 0 && arrEnd > arrStart) parsed = JSON.parse(text.slice(arrStart, arrEnd + 1));
    } catch (e) {}
    var cards = [];
    if (Array.isArray(parsed)) cards = parsed;
    else if (parsed && Array.isArray(parsed.cards)) cards = parsed.cards;
    else if (parsed && Array.isArray(parsed.items)) cards = parsed.items;
    else if (parsed && parsed.cards && typeof parsed.cards === 'object') cards = [parsed.cards];
    var out = [];
    var seen = {};
    cards.forEach(function (item) {
      if (typeof item === 'string') item = { text: item };
      if (!item || typeof item !== 'object') return;
      var cardText = String(item.text || item.content || item.sentence || '').trim();
      if (!cardText) return;
      cardText = cardText.slice(0, 300);
      var key = normalizeImportText(cardText);
      if (!key || seen[key]) return;
      seen[key] = true;
      var category = String(item.category || item.group || '').trim() || '其他';
      var keywords = Array.isArray(item.keywords)
        ? item.keywords
        : String(item.keywords || '').split(/[,，、\n]+/);
      keywords = keywords.map(function (keyword) { return String(keyword || '').trim(); }).filter(Boolean).slice(0, 4);
      out.push({ text: cardText, category: category.slice(0, 20), keywords: keywords });
    });
    if (!out.length) throw new Error('模型看完了，但没按字卡格式返回；再试一次，或换识图模型。');
    return out.slice(0, 30);
  }

  async function requestWordCardClassify(text, image) {
    var app = window.appData || {};
    var apiKey = String(app.apiKey || '').trim();
    var apiBase = String(app.apiBase || '').trim();
    if (!apiKey || !apiBase) throw new Error('还没有配置模型 Key');
    var hasImage = !!image;
    var model = hasImage
      ? (String(app.visionModel || '').trim() || String(app.model || '').trim())
      : (String(app.model || '').trim() || 'gpt-4o');
    if (!model) throw new Error('还没有配置模型');
    if (hasImage && !String(app.visionModel || '').trim() && /deepseek|r1/i.test(model)) {
      throw new Error('当前主模型看不了图；去设置里填一个识图模型，或者把截图里的字粘贴出来。');
    }
    var base = apiBase.replace(/\/+$/, '');
    if (!base.endsWith('/chat/completions')) base += '/chat/completions';

    var deck = currentDeck();
    var categories = importCategoryGroups(deck).map(function (group) {
      var samples = (group.cards || []).slice(0, 2).map(function (card) { return card.text; }).join(' / ');
      return '- ' + group.name + (samples ? '（示例：' + samples + '）' : '');
    }).join('\n');

    var system = [
      '你是字卡整理助手。把用户给的内容拆成一张张“角色会说的话”字卡。',
      '1. 只保留适合当聊天回复的短句，一句一张；不要保留标题、序号、说明、网址和无关段落。',
      '2. 每张卡优先从现有分类里选最合适的一个；都不合适时，新建 2~4 个字的分类。',
      '3. 给每张卡 1~4 个触发关键词，是用户聊天时可能发出来的词。',
      '4. 最多 30 张；内容不够分就少给，不要硬凑。',
      '5. 只输出严格 JSON：{"cards":[{"text":"...","category":"...","keywords":["..."]}]}，不要 markdown，不要解释。'
    ].join('\n');

    var prompt = '当前板块：' + (wcState.tab === 'global' ? '通用' : '角色') +
      '\n现有分类：\n' + (categories || '- 日常') +
      '\n\n待整理内容：\n' + String(text || '') +
      (hasImage ? '\n\n（另外附了一张截图，请先读清截图里的文字，再和上面的文字一起整理；看不清的不要编。）' : '');

    var userContent = prompt;
    if (hasImage) {
      userContent = [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: String(image) } }
      ];
    }

    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, hasImage ? 90000 : 45000);
    try {
      var resp = await fetch(base, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: userContent }
          ],
          temperature: 0.3,
          max_tokens: 1800,
          stream: false
        })
      });
      if (!resp.ok) {
        var detail = '';
        try { detail = (await resp.text()).slice(0, 220); } catch (e) {}
        throw new Error('模型接口 ' + resp.status + (detail ? (' · ' + detail) : ''));
      }
      var data = await resp.json();
      var raw = data && data.choices && data.choices[0] && data.choices[0].message
        ? String(data.choices[0].message.content || '')
        : '';
      return parseImportCards(raw);
    } catch (err) {
      if (err && (err.name === 'AbortError' || /abort/i.test(String(err.message || '')))) {
        throw new Error(hasImage ? '看截图超时了；换一张小一点的截图再试。' : '分类超时了，再试一次。');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  function shrinkImportImage(dataUrl) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        img.onload = function () {
          try {
            var maxSide = 1600;
            var scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
            var canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
            canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
            var ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.9));
          } catch (e) {
            resolve(dataUrl);
          }
        };
        img.onerror = function () { resolve(dataUrl); };
        img.src = dataUrl;
      } catch (e) {
        resolve(dataUrl);
      }
    });
  }

  function renderImportImage() {
    var box = document.getElementById('wc-import-image');
    if (!box) return;
    if (!wcState.importImage) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = '<div class="wc-import-image-card">' +
      '<img src="' + attr(wcState.importImage) + '" alt="" />' +
      '<button type="button" class="wc-mini-btn danger" onclick="wcImportClearImage()">移除截图</button>' +
    '</div>';
  }

  function handleImportImageFile(file) {
    if (!file || !/^image\//.test(String(file.type || ''))) {
      toast('这个文件不是图片');
      return;
    }
    var reader = new FileReader();
    reader.onload = async function () {
      wcState.importImage = await shrinkImportImage(String(reader.result || ''));
      renderImportImage();
      setTimeout(function () { window.wcRunImportClassify(); }, 30);
    };
    reader.readAsDataURL(file);
  }

  function renderImportPreview() {
    var box = document.getElementById('wc-import-preview');
    if (!box) return;
    var items = wcState.importItems || [];
    if (!items.length) {
      box.innerHTML = '';
      return;
    }
    var categoryOptions = importCategoryGroups(currentDeck()).map(function (group) {
      return '<option value="' + attr(group.name) + '"></option>';
    }).join('');
    box.innerHTML = '<div class="wc-import-preview-head">已分成 ' + items.length + ' 张，确认分类和关键词</div>' +
      '<datalist id="wc-import-cats">' + categoryOptions + '</datalist>' +
      items.map(function (item, index) {
        return '<div class="wc-import-item" data-wc-import-item="' + index + '">' +
          '<textarea class="wc-import-item-text" rows="2" maxlength="300" placeholder="字卡内容" oninput="wcImportEditText(' + index + ',this.value)">' + esc(item.text) + '</textarea>' +
          '<div class="wc-import-item-meta">' +
            '<input class="wc-input wc-import-cat" list="wc-import-cats" value="' + attr(item.category) + '" placeholder="分类" oninput="wcImportEditCategory(' + index + ',this.value)">' +
            '<input class="wc-input wc-import-kw" value="' + attr((item.keywords || []).join('，')) + '" placeholder="关键词，用逗号分开" oninput="wcImportEditKeywords(' + index + ',this.value)">' +
            '<button type="button" class="wc-mini-btn danger" onclick="wcImportRemove(' + index + ')">删</button>' +
          '</div>' +
        '</div>';
      }).join('');
  }

  function syncImportItemsFromDom() {
    var nodes = document.querySelectorAll('[data-wc-import-item]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var index = Number(node.getAttribute('data-wc-import-item'));
      var item = wcState.importItems[index];
      if (!item) continue;
      var textEl = node.querySelector('.wc-import-item-text');
      var catEl = node.querySelector('.wc-import-cat');
      var kwEl = node.querySelector('.wc-import-kw');
      item.text = String(textEl ? textEl.value : (item.text || '')).trim();
      item.category = String(catEl ? catEl.value : (item.category || '')).trim();
      item.keywords = String(kwEl ? kwEl.value : (item.keywords || []).join('，'))
        .split(/[,，、\n]+/)
        .map(function (keyword) { return keyword.trim(); })
        .filter(Boolean)
        .slice(0, 4);
    }
  }

  function setImportBusy(busy) {
    wcState.importBusy = !!busy;
    var btn = document.getElementById('wc-import-run');
    if (btn) {
      btn.disabled = !!busy;
      btn.textContent = busy ? '分类中…' : '开始分类';
    }
    var status = document.getElementById('wc-import-status');
    if (status) status.textContent = busy ? '正在读文字、分分类…' : '';
  }

  window.wcImportClearImage = function () {
    wcState.importImage = '';
    renderImportImage();
  };

  window.wcImportPickImage = function (event) {
    var input = event && event.target;
    var file = input && input.files && input.files[0];
    if (file) handleImportImageFile(file);
    if (input) input.value = '';
  };

  window.wcImportPaste = function (event) {
    var clipboard = event && event.clipboardData;
    if (!clipboard) return;
    var items = clipboard.items || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image/') === 0) {
        event.preventDefault();
        var file = items[i].getAsFile();
        if (file) handleImportImageFile(file);
        return;
      }
    }
    var pasted = '';
    try { pasted = String(clipboard.getData('text/plain') || ''); } catch (e) {}
    if (pasted.trim()) {
      if (wcImportAutoTimer) clearTimeout(wcImportAutoTimer);
      wcImportAutoTimer = setTimeout(function () {
        wcImportAutoTimer = null;
        if (document.getElementById('wc-import-text') && !wcState.importBusy) window.wcRunImportClassify();
      }, 600);
    }
  };

  window.wcImportEditText = function (index, value) {
    var item = wcState.importItems[index];
    if (item) item.text = String(value || '');
  };

  window.wcImportEditCategory = function (index, value) {
    var item = wcState.importItems[index];
    if (item) item.category = String(value || '');
  };

  window.wcImportEditKeywords = function (index, value) {
    var item = wcState.importItems[index];
    if (item) item.keywords = String(value || '').split(/[,，、\n]+/).map(function (keyword) {
      return keyword.trim();
    }).filter(Boolean).slice(0, 4);
  };

  window.wcImportRemove = function (index) {
    wcState.importItems.splice(index, 1);
    renderImportPreview();
  };

  window.wcRunImportClassify = async function () {
    if (wcState.importBusy) return;
    var textEl = document.getElementById('wc-import-text');
    var text = String(textEl ? textEl.value : '').trim();
    var image = String(wcState.importImage || '');
    if (!text && !image) {
      toast('先粘贴文字，或者丢一张截图');
      return;
    }
    setImportBusy(true);
    var usedLocal = false;
    try {
      var app = window.appData || {};
      var hasApi = !!(String(app.apiKey || '').trim() && String(app.apiBase || '').trim());
      var cards;
      if (hasApi) {
        try {
          cards = await requestWordCardClassify(text, image);
        } catch (err) {
          if (image) throw err;
          usedLocal = true;
          cards = localClassifyImport(text, currentDeck());
          toast('模型没分成，先按关键词粗分；可以手动改分类。');
        }
      } else {
        if (image) throw new Error('看截图需要先在设置里填模型 Key 和识图模型；也可以把截图里的字粘贴到上面。');
        usedLocal = true;
        cards = localClassifyImport(text, currentDeck());
      }
      wcState.importItems = cards || [];
      renderImportPreview();
      if (wcState.importItems.length && !usedLocal) {
        toast('已分成 ' + wcState.importItems.length + ' 张，确认后导入');
      }
    } catch (err) {
      toast(String((err && err.message) || err || '分类失败'));
    } finally {
      setImportBusy(false);
    }
  };

  window.wcOpenImportModal = function () {
    wcState.modalType = 'import';
    wcState.editingGroupId = '';
    wcState.editingCardId = '';
    wcState.cardSticker = null;
    wcState.importItems = [];
    wcState.importImage = '';
    wcState.importBusy = false;
    if (wcImportAutoTimer) { clearTimeout(wcImportAutoTimer); wcImportAutoTimer = null; }
    if (window.wcCloseStickerPicker) window.wcCloseStickerPicker();

    var title = document.getElementById('wc-modal-title');
    if (title) title.textContent = '智能导入字卡';
    setWcModalPrimaryLabel('导入');

    var body = document.getElementById('wc-modal-body');
    if (body) {
      body.innerHTML = '' +
        '<div class="wc-import-intro">把复制的一段话、聊天记录、台词，或者一张截图丢进来。我会拆成一张张字卡，并放进最合适的分类。</div>' +
        '<div class="wc-import-scope">导入到：' + (wcState.tab === 'global' ? '通用板块 · 所有角色共用' : '角色板块 · ' + esc(charLabel(wcState.charId))) + '</div>' +
        '<label class="wc-label">文字</label>' +
        '<textarea id="wc-import-text" class="wc-textarea wc-import-text" rows="6" maxlength="6000" placeholder="粘贴文字；也可以直接按 Ctrl+V 粘贴截图" onpaste="wcImportPaste(event)"></textarea>' +
        '<div class="wc-import-row">' +
          '<label class="wc-import-file">选截图<input type="file" accept="image/*" onchange="wcImportPickImage(event)"></label>' +
          '<button type="button" class="wc-import-run" id="wc-import-run" onclick="wcRunImportClassify()">开始分类</button>' +
        '</div>' +
        '<div id="wc-import-image" class="wc-import-image-wrap"></div>' +
        '<div class="wc-import-status" id="wc-import-status"></div>' +
        '<div class="wc-hint">粘贴后会自动先分一遍；有模型时按意思分，没配模型也能按关键词粗分。截图识别需要识图模型。</div>' +
        '<div id="wc-import-preview" class="wc-import-preview"></div>';
    }
    openWcModal();
  };

  window.wcOpenGroupEditor = function (groupId) {
    var deck = currentDeck();
    var group = groupId ? deck.groups.filter(function (g) { return g.id === groupId; })[0] : null;
    wcState.modalType = 'group';
    wcState.editingGroupId = group ? group.id : '';
    wcState.editingCardId = '';
    wcState.cardSticker = null;
    if (window.wcCloseStickerPicker) window.wcCloseStickerPicker();

    var title = document.getElementById('wc-modal-title');
    if (title) title.textContent = group ? '改分类名' : '新建分类';
    setWcModalPrimaryLabel('保存');
    var body = document.getElementById('wc-modal-body');
    if (body) {
      body.innerHTML = '' +
        '<label class="wc-label">分类名</label>' +
        '<input id="wc-group-name" class="wc-input" maxlength="20" value="' + attr(group ? group.name : '') + '" placeholder="例如：日常 / 关心 / 吃醋">' +
        '<div class="wc-hint">分类只是给你自己看的，不影响匹配；关键词才决定什么时候回。</div>';
    }
    openWcModal();
  };

  window.wcOpenCardEditor = function (groupId, cardId) {
    var deck = currentDeck();
    var group = groupId ? deck.groups.filter(function (g) { return g.id === groupId; })[0] : null;
    if (!group && !cardId && wcState.category) {
      group = deck.groups.filter(function (g) { return g.id === wcState.category; })[0];
    }
    if (!group) group = ensureGroup(deck);
    var card = cardId ? (group.cards || []).filter(function (c) { return c.id === cardId; })[0] : null;

    wcState.modalType = 'card';
    wcState.editingGroupId = group.id;
    wcState.editingCardId = card ? card.id : '';
    wcState.cardSticker = card ? parseStickerMarker(card.text) : null;
    if (window.wcCloseStickerPicker) window.wcCloseStickerPicker();

    var title = document.getElementById('wc-modal-title');
    if (title) title.textContent = card ? '编辑字卡' : '新建字卡';
    setWcModalPrimaryLabel('保存');
    var body = document.getElementById('wc-modal-body');
    if (body) {
      var groupOptions = deck.groups.map(function (g) {
        return '<option value="' + attr(g.id) + '"' + (g.id === group.id ? ' selected' : '') + '>' + esc(g.name) + '</option>';
      }).join('');
      var stickerDraft = wcState.cardSticker;

      body.innerHTML = '' +
        '<label class="wc-label">字卡内容</label>' +
        '<div class="wc-card-type-row">' +
          '<button type="button" class="wc-card-sticker-pick" onclick="wcOpenStickerPicker(\'card\')">😀 从表情包选</button>' +
          '<span class="wc-hint">写一句话，或者选一张表情做卡。</span>' +
        '</div>' +
        '<div id="wc-card-text-wrap"' + (stickerDraft ? ' hidden' : '') + '>' +
          '<textarea id="wc-card-text" class="wc-textarea" rows="4" maxlength="300" placeholder="写一句这个角色真的会说的话">' + esc(card && !stickerDraft ? card.text : '') + '</textarea>' +
        '</div>' +
        '<div id="wc-card-sticker-wrap" class="wc-card-sticker-draft"' + (stickerDraft ? '' : ' hidden') + '>' +
          (stickerDraft ? cardStickerDraftHtml(stickerDraft) : '') +
        '</div>' +
        '<label class="wc-label">关键词（逗号分隔）</label>' +
        '<input id="wc-card-keywords" class="wc-input" value="' + attr(card && card.keywords ? card.keywords.join('，') : '') + '" placeholder="例如：累，困，晚安">' +
        '<div class="wc-hint">你发的话里包含任意一个关键词，就优先从这些卡里抽；不填关键词就只在你点「回复」时出现。</div>' +
        '<label class="wc-label">放在分类</label>' +
        '<select id="wc-card-group" class="wc-select">' + groupOptions + '</select>' +
        '<div class="wc-hint">当前板块：' + (wcState.tab === 'global' ? '通用' : '角色') + '。要换板块，先回字卡库切换通用 / 角色。</div>' +
        '<label class="wc-check-row"><input type="checkbox" id="wc-card-enabled"' + (!card || card.enabled !== false ? ' checked' : '') + '> 启用这张卡</label>';
    }
    openWcModal();
  };

  window.saveWordCardModal = function () {
    var deck = currentDeck();

    if (wcState.modalType === 'import') {
      syncImportItemsFromDom();
      var importDeck = currentDeck();
      var items = (wcState.importItems || []).filter(function (item) {
        return String(item.text || '').trim();
      });
      if (!items.length) {
        toast('还没有分好的字卡');
        return;
      }
      var existing = {};
      importDeck.groups.forEach(function (group) {
        (group.cards || []).forEach(function (card) {
          var key = normalizeImportText(card.text);
          if (key) existing[key] = true;
        });
      });
      var added = 0;
      var skipped = 0;
      items.forEach(function (item) {
        var text = String(item.text || '').trim().slice(0, 300);
        if (!text) return;
        var key = normalizeImportText(text);
        if (!key || existing[key]) {
          skipped++;
          return;
        }
        var category = String(item.category || '').trim().slice(0, 20) || '其他';
        var group = importDeck.groups.filter(function (entry) {
          return entry && entry.id !== STOLEN_GROUP_ID && entry.name === category;
        })[0];
        if (!group) {
          group = { id: uid('g'), name: category, cards: [] };
          importDeck.groups.push(group);
        }
        var keywords = (Array.isArray(item.keywords) ? item.keywords : String(item.keywords || '').split(/[,，、\n]+/))
          .map(function (keyword) { return String(keyword || '').trim(); })
          .filter(Boolean)
          .slice(0, 4);
        group.cards = group.cards || [];
        group.cards.push({
          id: uid('wc'),
          text: text,
          keywords: keywords,
          weight: 1,
          enabled: true,
          fallback: false
        });
        existing[key] = true;
        added++;
      });
      if (!added) {
        toast(skipped ? '这些字卡已经在库里了' : '没有可导入的字卡');
        return;
      }
      saveCurrentDeck(importDeck);
      window.closeWordCardModal();
      renderApp();
      toast('已导入 ' + added + ' 张' + (skipped ? ('，跳过 ' + skipped + ' 张重复') : ''));
      return;
    }

    if (wcState.modalType === 'group') {
      var nameEl = document.getElementById('wc-group-name');
      var name = nameEl ? String(nameEl.value || '').trim() : '';
      if (!name) {
        toast('分类名不能为空');
        return;
      }
      if (wcState.editingGroupId) {
        var editGroup = deck.groups.filter(function (g) { return g.id === wcState.editingGroupId; })[0];
        if (editGroup) editGroup.name = name;
      } else {
        var newGroupId = uid('g');
        deck.groups.push({ id: newGroupId, name: name, cards: [] });
        wcState.category = newGroupId;
      }
      saveCurrentDeck(deck);
      window.closeWordCardModal();
      renderApp();
      toast('分类已保存');
      return;
    }

    if (wcState.modalType !== 'card') return;

    var textEl = document.getElementById('wc-card-text');
    var text = wcState.cardSticker ? stickerMarker(wcState.cardSticker) : (textEl ? String(textEl.value || '').trim() : '');
    if (!text) {
      toast(wcState.cardSticker ? '这张表情卡还没选好表情' : '字卡内容不能为空');
      return;
    }

    var keywordsEl = document.getElementById('wc-card-keywords');
    var keywords = keywordsEl ? String(keywordsEl.value || '').split(/[,，\n]+/).map(function (k) { return k.trim(); }).filter(Boolean) : [];
    var groupEl = document.getElementById('wc-card-group');
    var targetGroupId = groupEl ? groupEl.value : wcState.editingGroupId;
    var enabledEl = document.getElementById('wc-card-enabled');
    var enabled = enabledEl ? !!enabledEl.checked : true;

    var group = deck.groups.filter(function (g) { return g.id === targetGroupId; })[0];
    if (!group) group = ensureGroup(deck);

    if (wcState.editingCardId) {
      var sourceGroup = null;
      var sourceIndex = -1;
      for (var gi = 0; gi < deck.groups.length; gi++) {
        var cardsInGroup = deck.groups[gi].cards || [];
        for (var ci = 0; ci < cardsInGroup.length; ci++) {
          if (cardsInGroup[ci].id === wcState.editingCardId) {
            sourceGroup = deck.groups[gi];
            sourceIndex = ci;
            break;
          }
        }
        if (sourceGroup) break;
      }
      if (sourceGroup) {
        var editCard = sourceGroup.cards[sourceIndex];
        if (sourceGroup !== group) {
          sourceGroup.cards.splice(sourceIndex, 1);
          group.cards = group.cards || [];
          group.cards.push(editCard);
        }
        editCard.text = text;
        editCard.keywords = keywords;
        editCard.enabled = enabled;
      }
    } else {
      group.cards = group.cards || [];
      group.cards.push({
        id: uid('wc'),
        text: text,
        keywords: keywords,
        weight: 1,
        enabled: enabled,
        fallback: false
      });
    }

    saveCurrentDeck(deck);
    window.closeWordCardModal();
    renderApp();
    toast('字卡已保存');
  };

  window.wcDeleteGroup = function (groupId) {
    var deck = currentDeck();
    var group = deck.groups.filter(function (g) { return g.id === groupId; })[0];
    if (!group) return;
    if (!confirm('删除分类「' + group.name + '」和里面的 ' + (group.cards || []).length + ' 张卡？')) return;
    deck.groups = deck.groups.filter(function (g) { return g.id !== groupId; });
    if (wcState.category === groupId) wcState.category = '';
    saveCurrentDeck(deck);
    renderApp();
  };

  window.wcDeleteCard = function (groupId, cardId) {
    var deck = currentDeck();
    var group = deck.groups.filter(function (g) { return g.id === groupId; })[0];
    if (!group) return;
    var card = (group.cards || []).filter(function (c) { return c.id === cardId; })[0];
    if (!card) return;
    if (!confirm('删除这张字卡？\n\n' + card.text)) return;
    group.cards = (group.cards || []).filter(function (c) { return c.id !== cardId; });
    saveCurrentDeck(deck);
    renderApp();
  };

  window.wcToggleCard = function (groupId, cardId) {
    var deck = currentDeck();
    var group = deck.groups.filter(function (g) { return g.id === groupId; })[0];
    if (!group) return;
    var card = (group.cards || []).filter(function (c) { return c.id === cardId; })[0];
    if (!card) return;
    card.enabled = !card.enabled;
    saveCurrentDeck(deck);
    renderApp();
  };

  function setWordCardAvatar(charId, dataUrl) {
    try {
      localStorage.setItem(AVATAR_KEY_PREFIX + (charId || 'default'), String(dataUrl || ''));
    } catch (e) {
      toast('这张图太大了，换一张小一点的');
      return false;
    }
    return true;
  }

  window.wcPickAvatar = function (event) {
    var file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file) return;
    if (!/^image\//.test(file.type || '')) {
      toast('只能选图片');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var size = 256;
          var canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          var ctx = canvas.getContext('2d');
          var scale = Math.max(size / img.width, size / img.height);
          var dw = img.width * scale;
          var dh = img.height * scale;
          ctx.fillStyle = '#d8d8dc';
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
          var data = canvas.toDataURL('image/jpeg', 0.86);
          if (!setWordCardAvatar(wcState.charId, data)) return;
          renderApp();
          toast('字卡头像已换，只影响字卡');
        } catch (e) {
          toast('头像处理失败，换一张试试');
        }
      };
      img.onerror = function () { toast('图片读不出来，换一张试试'); };
      img.src = String(reader.result || '');
    };
    reader.onerror = function () { toast('图片读不出来，换一张试试'); };
    reader.readAsDataURL(file);
  };

  window.wcResetAvatar = function () {
    setWordCardAvatar(wcState.charId, '');
    renderApp();
    toast('已改成字母头像，微信那边没动');
  };

  repairLegacyStolenCards();
  applyWordCardSkin(readWordCardSkin());
  window.addEventListener('resize', function () {
    if (document.getElementById('wc-chat-inputbar')) syncChatBarWidth();
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(syncChatBarWidth, 260);
  });

  window.renderWordCardApp = renderApp;

  window.WordCards = {
    GLOBAL_KEY: GLOBAL_KEY,
    CHAR_KEY_PREFIX: CHAR_KEY_PREFIX,
    SETTINGS_KEY_PREFIX: SETTINGS_KEY_PREFIX,
    MEMORY_KEY_PREFIX: MEMORY_KEY_PREFIX,
    HISTORY_KEY_PREFIX: HISTORY_KEY_PREFIX,
    SKIN_KEY: SKIN_KEY,
    getSkin: currentWordCardSkin,
    setSkin: window.wcSetSkin,
    getDeck: getDeck,
    saveDeck: saveDeck,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getMemory: getMemory,
    setMemory: setMemory,
    getHistory: getHistory,
    saveHistory: saveHistory,
    pickWordCard: pickWordCard,
    activeCharId: activeCharId,
    countCards: countCards,
    normalizeDeck: normalizeDeck
  };

  var wcBottomNav = document.getElementById('wc-bottom-tabs');
  if (wcBottomNav && window.LiquidTextTabs) {
    window.LiquidTextTabs.attach(wcBottomNav, {
      buttons: '.wc-bottom-tab',
      activeIndex: 0,
      onChange: function (index) {
        wcSwitchView(['chat', 'library', 'memory', 'settings'][index] || 'chat');
      }
    });
  }
})();
