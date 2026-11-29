/* 字卡独立 App：本地词库对话，不接 API，也不写进微信聊天 */
(function () {
  'use strict';

  var GLOBAL_KEY = 'momo_wordcards_global_v1';
  var CHAR_KEY_PREFIX = 'momo_wordcards_char_v1_';
  var SETTINGS_KEY_PREFIX = 'momo_wordcards_settings_v1_';
  var MEMORY_KEY_PREFIX = 'momo_wordcards_memory_v1_';
  var HISTORY_KEY_PREFIX = 'momo_wordcards_history_v1_';
  var AVATAR_KEY_PREFIX = 'momo_wordcards_avatar_v1_';
  var SELF_AVATAR_KEY = 'momo_wordcards_self_avatar_v1';
  var RECENT_LIMIT = 12;
  var SKIN_KEY = 'momo_wordcards_skin_v1';
  var STEAL_CHANCE = 0.3;
  var STOLEN_GROUP_ID = 'g_stolen';

  var WC_SKINS = [
    { id: 'wechat', label: '微信', sub: '默认 · 绿色气泡', thumb: '微信' },
    { id: 'qq-night', label: 'QQ 夜聊', sub: '极简黑 · 小圆头像', thumb: 'QQ 夜聊' },
    { id: 'qq-blue', label: 'QQ 蓝白', sub: '蓝白 · 清透聊天', thumb: 'QQ 蓝白' },
    { id: 'kkt', label: 'KKT 黄白', sub: 'Kakao 风 · 白黄气泡', thumb: 'KKT 黄白' },
    { id: 'sms-glass', label: '短信 · 液态玻璃', sub: '雨窗玻璃 · 悬浮顶栏', thumb: '短信' }
  ];

  var wcState = {
    charId: '',
    view: 'chat',
    tab: 'char',
    skin: '',
    modalType: '',
    editingGroupId: '',
    editingCardId: '',
    quote: null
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

  window.wcSetSkin = function (id) {
    var skin = findSkin(id);
    if (!skin) return;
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
      ]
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
        name: String(group.name || '未命名分组'),
        cards: outCards
      });
    });

    return out;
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
    return normalizeDeck(raw, isGlobal);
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
    var msg = { role: role, content: String(text || ''), time: nowLabel() };
    if (extra && typeof extra === 'object') {
      for (var key in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) msg[key] = extra[key];
      }
    }
    list.push(msg);
    saveHistory(charId, list);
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

  function maybeStealUserMessage(charId, text) {
    if (Math.random() >= STEAL_CHANCE) return null;
    return stealUserMessage(charId, text);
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

  function renderChatMsg(msg) {
    if (msg.role === 'system') {
      if (msg.kind !== 'stolen') return '';
      return '<div class="wc-chat-pill">对方顺走了你的“' + esc(msg.content) + '”</div>';
    }
    var isUser = msg.role === 'user';
    var avatar = isUser ? selfAvatar() : charAvatar(wcState.charId);
    var name = isUser ? '我' : charLabel(wcState.charId);
    var quote = msg.quote && String(msg.quote.text || '').trim()
      ? '<div class="wc-quote-block"><span class="wc-quote-sender">' + esc(msg.quote.sender || (msg.quote.role === 'user' ? '我' : name)) + '：</span>' + esc(msg.quote.text) + '</div>'
      : '';
    return '' +
      '<div class="wc-msg ' + (isUser ? 'user' : 'bot') + '" data-wc-content="' + attr(msg.content) + '">' +
        avatarHtml(avatar, name) +
        '<div class="wc-msg-bubble">' + quote + esc(msg.content) + '</div>' +
      '</div>';
  }

  function renderChatView() {
    var list = getHistory(wcState.charId);
    var quote = wcState.quote && String(wcState.quote.text || '').trim() ? wcState.quote : null;
    var quoteBar = quote
      ? '<div class="wc-chat-quote-bar">' +
          '<div class="wc-chat-quote-main">' +
            '<div class="wc-chat-quote-label">引用 ' + esc(quote.sender || '我') + '</div>' +
            '<div class="wc-chat-quote-text">' + esc(quote.text) + '</div>' +
          '</div>' +
          '<button type="button" class="wc-chat-quote-close" onclick="wcClearQuote()" aria-label="取消引用">×</button>' +
        '</div>'
      : '';
    var empty = '' +
      '<div class="wc-chat-empty">' +
        '<div class="wc-chat-empty-title">这里不接 API</div>' +
        '<div class="wc-chat-empty-desc">你发一句，它从你写的字卡里挑一句回你。不喜欢字卡的人，可以完全不开这个 App。</div>' +
      '</div>';
    return '' +
      '<div class="wc-chat-view">' +
        '<div class="wc-chat-scroll" id="wc-chat-scroll">' +
          (list.length ? list.map(renderChatMsg).join('') : empty) +
        '</div>' +
        quoteBar +
        '<div class="wc-chat-inputbar">' +
          '<button type="button" class="wc-chat-draw-btn" onclick="wcDrawCard()">抽一张</button>' +
          '<input id="wc-chat-input" class="wc-chat-input" type="text" maxlength="200" placeholder="和 ' + esc(charLabel(wcState.charId)) + ' 说点什么..." onkeydown="wcChatKeydown(event)">' +
          '<button type="button" class="wc-chat-send-btn" onclick="wcSendText()">发送</button>' +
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

  function renderGroupHtml(group) {
    var cards = Array.isArray(group.cards) ? group.cards : [];
    var cardsHtml = cards.length ? cards.map(function (card) {
      return '' +
        '<div class="wc-card ' + (card.enabled ? '' : 'is-off') + '">' +
          '<div class="wc-card-main">' +
            '<div class="wc-card-text">' + esc(card.text) + '</div>' +
            '<div class="wc-card-meta">' +
              (String(card.id || '').indexOf('stolen_user_') === 0
                ? '你发过的话 · 之后可能会被拿出来用'
                : (card.keywords.length ? '关键词：' + esc(card.keywords.join(' / ')) : '无关键词 · 只在手动抽卡出现')) +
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
            '<button type="button" class="wc-mini-btn danger" onclick="wcDeleteGroup(\'' + attr(group.id) + '\')">删组</button>' +
          '</div>' +
        '</div>' +
        cardsHtml +
      '</div>';
  }

  function renderLibraryView() {
    var charDeck = getDeck('char', wcState.charId);
    var globalDeck = getDeck('global', '');
    var deck = wcState.tab === 'global' ? globalDeck : charDeck;

    return '' +
      '<div class="wc-library-scroll">' +
        '<div class="wc-app-intro">' +
          '<div class="wc-app-intro-title">字卡只在这里用</div>' +
          '<div class="wc-app-intro-desc">它不接管微信聊天，也不走 API。你喜欢就打开这个 App，不喜欢就完全不用它。每个角色一份库，另有通用库。一个角色先写 30–50 张再开始聊，不然几天就会重复。</div>' +
        '</div>' +
        '<div class="wc-tabs">' +
          '<button type="button" class="wc-tab ' + (wcState.tab === 'char' ? 'active' : '') + '" onclick="wcSwitchTab(\'char\')">角色库 <span>' + countCards(charDeck) + '</span></button>' +
          '<button type="button" class="wc-tab ' + (wcState.tab === 'global' ? 'active' : '') + '" onclick="wcSwitchTab(\'global\')">通用库 <span>' + countCards(globalDeck) + '</span></button>' +
        '</div>' +
        '<div class="wc-toolbar">' +
          '<button type="button" class="wc-tool-btn" onclick="wcOpenGroupEditor()">＋ 新建分组</button>' +
          '<button type="button" class="wc-tool-btn accent" onclick="wcOpenCardEditor(\'\',\'\')">＋ 新建字卡</button>' +
        '</div>' +
        '<div class="wc-groups">' +
          (deck.groups.length ? deck.groups.map(renderGroupHtml).join('') : (
            '<div class="wc-empty-state">' +
              '<div class="wc-empty-title">这个库还是空的</div>' +
              '<div class="wc-empty-desc">先建一个分组，再写几张这个角色会说的话。</div>' +
              '<button type="button" class="wc-primary-btn" onclick="wcOpenGroupEditor()">新建第一组</button>' +
            '</div>'
          )) +
        '</div>' +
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
    var active = currentWordCardSkin();
    var av = charAvatar(wcState.charId);
    var charName = charLabel(wcState.charId);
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
          '<div class="wc-settings-desc">头像、皮肤只换这个字卡 App，微信聊天页不会变。先选一个顺眼的，再回去写字卡。</div>' +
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
            '<div class="wc-skin-section-title">皮肤包</div>' +
            '<div class="wc-skin-current-label">当前：' + esc(findSkin(active).label) + '</div>' +
          '</div>' +
          '<div class="wc-skin-list">' + cards + '</div>' +
        '</div>' +
        '<div class="wc-settings-note">换肤只影响背景、顶栏、气泡和字卡卡片的颜色；字卡内容、角色和记忆都不会变。</div>' +
      '</div>';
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
    Object.keys(map).forEach(function (view) {
      var el = document.getElementById(map[view]);
      if (el) el.classList.toggle('active', wcState.view === view);
    });
  }

  function renderApp() {
    var body = document.getElementById('wc-app-body');
    if (!body) return;

    applyWordCardSkin(currentWordCardSkin());

    var title = document.getElementById('wc-nav-title');
    if (title) title.textContent = '字卡';

    updateCharSelect();
    syncViewTabs();

    if (wcState.view === 'library') {
      body.innerHTML = renderLibraryView();
    } else if (wcState.view === 'memory') {
      body.innerHTML = renderMemoryView();
    } else if (wcState.view === 'settings') {
      body.innerHTML = renderSettingsView();
    } else {
      body.innerHTML = renderChatView();
      bindChatLongPress();
      setTimeout(function () {
        var scroll = document.getElementById('wc-chat-scroll');
        if (scroll) scroll.scrollTop = scroll.scrollHeight;
      }, 0);
    }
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
  };

  window.openWordCardApp = function (view, charId) {
    wcState.charId = String(charId || wcState.charId || activeCharId() || '');
    wcState.view = (view === 'library' || view === 'memory' || view === 'settings') ? view : 'chat';
    wcState.tab = 'char';
    wcState.quote = null;
    applyWordCardSkin(readWordCardSkin());
    renderApp();
    if (typeof window.openPage === 'function') window.openPage('page-wordcards');
  };

  window.openWordCardLibrary = function () {
    window.openWordCardApp('library');
  };

  window.wcSwitchView = function (view) {
    wcState.view = (view === 'library' || view === 'memory' || view === 'settings') ? view : 'chat';
    renderApp();
  };

  window.wcSwitchChar = function (charId) {
    wcState.charId = String(charId || '');
    wcState.tab = 'char';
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
    renderApp();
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
    appendHistory(wcState.charId, 'user', text, quote ? { quote: quote } : null);
    wcState.quote = null;
    var result = pickWordCard(text + ' ' + (quote ? quote.text : ''), { charId: wcState.charId, manual: false });
    if (!result || !result.card) {
      renderApp();
      toast('这个角色还没有字卡，去「字卡库」写几张。');
      return;
    }
    var stolen = maybeStealUserMessage(wcState.charId, text);
    if (stolen) {
      appendHistory(wcState.charId, 'system', stolen.text, { kind: 'stolen', cardId: stolen.id });
    }
    appendHistory(wcState.charId, 'assistant', result.card.text, { wordcard: true });
    renderApp();
  };

  window.wcDrawCard = function () {
    var result = pickWordCard('', { charId: wcState.charId, manual: true });
    if (!result || !result.card) {
      toast('字卡库还是空的，去「字卡库」写几张。');
      return;
    }
    appendHistory(wcState.charId, 'assistant', result.card.text, { wordcard: true, manual: true });
    renderApp();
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

  window.wcOpenGroupEditor = function (groupId) {
    var deck = currentDeck();
    var group = groupId ? deck.groups.filter(function (g) { return g.id === groupId; })[0] : null;
    wcState.modalType = 'group';
    wcState.editingGroupId = group ? group.id : '';
    wcState.editingCardId = '';

    var title = document.getElementById('wc-modal-title');
    if (title) title.textContent = group ? '改分组名' : '新建分组';
    var body = document.getElementById('wc-modal-body');
    if (body) {
      body.innerHTML = '' +
        '<label class="wc-label">分组名</label>' +
        '<input id="wc-group-name" class="wc-input" maxlength="20" value="' + attr(group ? group.name : '') + '" placeholder="例如：日常 / 关心 / 吃醋">' +
        '<div class="wc-hint">分组只是给你自己看的，不影响匹配；关键词才决定什么时候回。</div>';
    }
    openWcModal();
  };

  window.wcOpenCardEditor = function (groupId, cardId) {
    var deck = currentDeck();
    var group = groupId ? deck.groups.filter(function (g) { return g.id === groupId; })[0] : null;
    if (!group) group = ensureGroup(deck);
    var card = cardId ? (group.cards || []).filter(function (c) { return c.id === cardId; })[0] : null;

    wcState.modalType = 'card';
    wcState.editingGroupId = group.id;
    wcState.editingCardId = card ? card.id : '';

    var title = document.getElementById('wc-modal-title');
    if (title) title.textContent = card ? '编辑字卡' : '新建字卡';
    var body = document.getElementById('wc-modal-body');
    if (body) {
      var groupOptions = deck.groups.map(function (g) {
        return '<option value="' + attr(g.id) + '"' + (g.id === group.id ? ' selected' : '') + '>' + esc(g.name) + '</option>';
      }).join('');

      body.innerHTML = '' +
        '<label class="wc-label">字卡内容</label>' +
        '<textarea id="wc-card-text" class="wc-textarea" rows="4" maxlength="300" placeholder="写一句这个角色真的会说的话">' + esc(card ? card.text : '') + '</textarea>' +
        '<label class="wc-label">关键词（逗号分隔）</label>' +
        '<input id="wc-card-keywords" class="wc-input" value="' + attr(card && card.keywords ? card.keywords.join('，') : '') + '" placeholder="例如：累，困，晚安">' +
        '<div class="wc-hint">你发的话里包含任意一个关键词，就优先从这些卡里抽；不填关键词就只在「抽一张」时出现。</div>' +
        '<label class="wc-label">放在分组</label>' +
        '<select id="wc-card-group" class="wc-select">' + groupOptions + '</select>' +
        '<label class="wc-check-row"><input type="checkbox" id="wc-card-enabled"' + (!card || card.enabled !== false ? ' checked' : '') + '> 启用这张卡</label>';
    }
    openWcModal();
  };

  window.saveWordCardModal = function () {
    var deck = currentDeck();

    if (wcState.modalType === 'group') {
      var nameEl = document.getElementById('wc-group-name');
      var name = nameEl ? String(nameEl.value || '').trim() : '';
      if (!name) {
        toast('分组名不能为空');
        return;
      }
      if (wcState.editingGroupId) {
        var editGroup = deck.groups.filter(function (g) { return g.id === wcState.editingGroupId; })[0];
        if (editGroup) editGroup.name = name;
      } else {
        deck.groups.push({ id: uid('g'), name: name, cards: [] });
      }
      saveCurrentDeck(deck);
      window.closeWordCardModal();
      renderApp();
      toast('分组已保存');
      return;
    }

    if (wcState.modalType !== 'card') return;

    var textEl = document.getElementById('wc-card-text');
    var text = textEl ? String(textEl.value || '').trim() : '';
    if (!text) {
      toast('字卡内容不能为空');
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
    if (!confirm('删除分组「' + group.name + '」和里面的 ' + (group.cards || []).length + ' 张卡？')) return;
    deck.groups = deck.groups.filter(function (g) { return g.id !== groupId; });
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
})();
