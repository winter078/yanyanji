// 记忆引擎 v3：意图路由 + 按场景召回 + 情绪/场景加权 + 召回理由 + 防重复 + 三层记忆 + 长期底色每轮常驻 + 长期档案 + 群视角编年史 + 成员片段
// v3 增加：七房间（客厅/卧室/书房/用户房/自我房/阁楼/窗台）、事件盒软分组、房间权重与衰减、链路扩散、确定性反刍、客厅→卧室轻量晋升。
// 不接外部向量库；用固定槽位 + 关键词/时间/房间权重 + 本地轻量向量重排召回，链路只在已选卡上走 1–2 步。
(function () {
  'use strict';

  var LAYERS = { short: 'short', mid: 'mid', core: 'core' };
  var LAYER_LABEL = { short: '短期片段', mid: '中期总结', core: '核心印记' };
  var AI_SELF_RE = /\bAI\b|模型|小手机|(?:我(?:确实|就|真的|其实)?(?:是|不是)\s*(?:AI|人工智能|模型|程序|机器人)|我(?:确实|就|真的|其实)?不是人|AI\s*伴侣|跑在[^\n]{0,16}(?:小)?手机|住在[^\n]{0,8}小手机|系统提示|算力底座|DeepSeek|deepseek|摊牌了)/i;
  var AUTO_EVERY = 24;          // 单聊累计 24 条未总结消息后自动沉淀
  var AUTO_COOLDOWN = 10 * 60 * 1000;
  var MAX_SLICE = 60;
  var MAX_FACETS_PER_CARD = 5;  // 一张卡内部最多 5 个钩子，防止单卡变百科全书
  var SOFT_CARD_LIMIT = 36;     // 已停用：保留常量兼容旧测试；不再按数量自动归档
  var MID_DEEP_EVERY = 4;       // 4 条低重要度中期卡再压成 1 条深层总结；原中期卡保留，可展开
  var PEN_LIMIT = 4;            // 亲笔是最高优先级，每次最多注入 4 条，避免挤爆上下文
  var CORE_LIMIT = 8;           // 每个角色最多 8 条已确认核心，防止核心越堆越乱
  var CORE_CANDIDATE_LIMIT = 6; // 待确认候选最多 6 条
  var CORE_CANDIDATE_TTL = 7 * 24 * 60 * 60 * 1000; // 候选 7 天不确认自动降回中期
  var LONG_PROFILE_KEY = 'momo_palace_profiles';
  var EVIDENCE_KEY = 'momo_memory_evidence_v1'; // 只存她原话的档案，不进聊天提示词
  var MAX_EVIDENCE = 600;
  var MEMORY_VERSIONS_KEY = 'momo_memory_versions_v1'; // 编辑/删除/归档前的旧卡快照，只用于撤销
  var MAX_MEMORY_VERSIONS = 120;
  var EMBED_QUERY_CACHE_KEY = 'momo_embed_query_cache_v1';
  var EMBED_QUERY_CACHE_MAX = 24;
  var EMBED_DEFAULT_BASE = 'https://api.siliconflow.cn/v1';
  var EMBED_DEFAULT_MODEL = 'BAAI/bge-m3';
  var EMBED_DEFAULT_DIM = 512;
  var EMBED_MAX_INPUT = 1200;
  var EMBED_BATCH = 8;
  var LONG_PROFILE_TEXT_MAX = 620;
  var LONG_PROFILE_SECTION_MAX = 96;
  // 长期底色：只放最稳定的三段，每轮都注入；不靠关键词触发，也不占召回名额。
  var LONG_PROFILE_DOORPLATE_MAX = 230;
  var LONG_PROFILE_DOORPLATE_SECTION_MAX = 64;
  var LONG_PROFILE_DOORPLATE_KEYS = ['bond', 'preferences', 'promises'];
  var DOORPLATE_RECENT_RE = /今天|昨天|前天|刚才|刚刚|那天|当时|后来|上次|最近|这周|上周|这个月|上个月/;
  var DOORPLATE_SECTION_RE = {
    bond: /关系|认识|在一起|恋人|男朋友|女朋友|老公|老婆|家人|朋友|室友|搭档|同事|彼此|我们|默认|熟|了解|陪/,
    preferences: /喜欢|讨厌|不爱|爱吃|怕|过敏|雷区|介意|不喜欢|习惯|接受|舒服/,
    promises: /约|答应|承诺|以后|不许|不能|必须|别再/
  };
  var LONG_PROFILE_SECTIONS = [
    { key: 'bond', label: '关系底色' },
    { key: 'events', label: '重要经历' },
    { key: 'promises', label: '约定与承诺' },
    { key: 'preferences', label: '偏好与雷区' },
    { key: 'current', label: '现在进行时' }
  ];
  var MOOD_LABELS = ['开心', '低落', '疲惫', '烦躁', '焦虑', '亲密', '平静'];
  var SCENE_LABELS = ['日常', '关系', '工作', '学习', '生活', '约定', '冲突', '情绪'];
  var ROOM_ORDER = ['living', 'bedroom', 'study', 'user', 'self', 'attic', 'windowsill'];
  var ROOMS = {
    living: { key: 'living', label: '客厅', desc: '日常互动、近期发生的事' },
    bedroom: { key: 'bedroom', label: '卧室', desc: '亲密关系、深层羁绊' },
    study: { key: 'study', label: '书房', desc: '工作、学习、做事' },
    user: { key: 'user', label: '用户房', desc: '她的偏好、习惯、雷区' },
    self: { key: 'self', label: '自我房', desc: '角色自我认同、底线' },
    attic: { key: 'attic', label: '阁楼', desc: '没消化完的冲突和难受' },
    windowsill: { key: 'windowsill', label: '窗台', desc: '约定、期盼、以后要做的事' }
  };

  function normalizeRoom(raw) {
    var s = String(raw || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return '';
    if (/livingroom|living|客厅|日常/.test(s)) return 'living';
    if (/bedroom|卧室|亲密/.test(s)) return 'bedroom';
    if (/study|书房|工作|学习/.test(s)) return 'study';
    if (/userroom|user|用户房|她的房间|偏好|习惯/.test(s)) return 'user';
    if (/selfroom|self|自我房|自我|身份/.test(s)) return 'self';
    if (/attic|阁楼|冲突|未消化|创伤/.test(s)) return 'attic';
    if (/windowsill|窗台|期盼|约定|愿望|以后/.test(s)) return 'windowsill';
    return '';
  }

  function inferRoomForCard(card, text, mood, scene) {
    var s = String(text || '');
    var m = mood || normalizeMood(card && card.mood) || inferMoodFromText(s);
    var sc = scene || normalizeScene(card && card.scene) || inferSceneFromText(s);
    if (!s) return 'living';
    if (/约好|答应|承诺|说好|以后|下次|回头|希望|盼着|等以后|计划/.test(s)) return 'windowsill';
    if (/吵架|争执|冷战|误会|冲突|没说开|憋着|一直没/.test(s)) return 'attic';
    if (/我是谁|我自己|我不想成为|我的底线|我决定|身份|我是不是/.test(s)) return 'self';
    if (m === '亲密' || /喜欢你|爱你|抱抱|亲亲|撒娇|想你/.test(s)) return 'bedroom';
    if (/喜欢|讨厌|怕|过敏|雷区|介意|习惯|偏好|爱吃|不爱吃/.test(s)) return 'user';
    if (sc === '工作' || sc === '学习') return 'study';
    if (sc === '关系') return 'bedroom';
    if (sc === '约定') return 'windowsill';
    if (sc === '冲突') return 'attic';
    return 'living';
  }

  function roomOf(card) {
    if (!card) return 'living';
    var normalized = normalizeRoom(card.room);
    if (normalized) return normalized;
    return inferRoomForCard(card, String(card.summary || card.content || ''), card.mood, card.scene);
  }

  function roomLabel(cardOrKey) {
    var key = typeof cardOrKey === 'string' ? cardOrKey : roomOf(cardOrKey);
    return (ROOMS[key] || ROOMS.living).label;
  }

  function inferEventBoxForCard(card) {
    var explicit = String(card && card.eventBox || '').trim();
    if (explicit) return explicit.slice(0, 24);
    var tags = Array.isArray(card && card.tags) ? card.tags : [];
    var ignore = /^(累|烦|难过|开心|低落|疲惫|日常|私聊|自动记忆|手动记忆|自动中期)$/;
    for (var i = 0; i < tags.length; i++) {
      var t = String(tags[i] || '').trim();
      if (t && !ignore.test(t)) return t.slice(0, 24);
    }
    return '';
  }

  function eventBoxOf(card) {
    return inferEventBoxForCard(card);
  }

  function sameTagList(a, b) {
    var tagsA = Array.isArray(a && a.tags) ? a.tags : [];
    var tagsB = Array.isArray(b && b.tags) ? b.tags : [];
    var set = {};
    var hits = [];
    tagsA.forEach(function (t) { if (t) set[String(t)] = true; });
    tagsB.forEach(function (t) {
      t = String(t || '');
      if (t && set[t]) hits.push(t);
    });
    return hits;
  }

  function linksForCard(card, all) {
    if (!card || !card.id) return [];
    var list = [];
    var cardRoom = roomOf(card);
    var cardBox = eventBoxOf(card);
    var cardMood = normalizeMood(card.mood) || inferMoodFromText(String(card.summary || card.content || ''));
    var cardScene = normalizeScene(card.scene) || inferSceneFromText(String(card.summary || card.content || ''));
    (all || []).forEach(function (other) {
      if (!other || !other.id || other.id === card.id) return;
      if (other.status === 'archived' || other.consolidatedInto) return;
      var strength = 0;
      var types = [];
      var otherBox = eventBoxOf(other);
      if (cardBox && otherBox && cardBox === otherBox) { strength += 0.5; types.push('同一事件盒'); }
      var tagHits = sameTagList(card, other);
      if (tagHits.length) {
        strength += Math.min(0.35, 0.18 + tagHits.length * 0.08);
        types.push('同标签：' + tagHits.slice(0, 2).join('、'));
      }
      var otherMood = normalizeMood(other.mood) || inferMoodFromText(String(other.summary || other.content || ''));
      if (cardMood && otherMood && cardMood === otherMood) { strength += 0.22; types.push('同情绪：' + cardMood); }
      var otherScene = normalizeScene(other.scene) || inferSceneFromText(String(other.summary || other.content || ''));
      if (cardScene && otherScene && cardScene === otherScene) { strength += 0.12; types.push('同场景：' + cardScene); }
      var diff = Math.abs((parseInt(card.createdAt, 10) || 0) - (parseInt(other.createdAt, 10) || 0));
      if (diff && diff <= 6 * 3600000) { strength += 0.22; types.push('同一段时间'); }
      else if (diff && diff <= 24 * 3600000) { strength += 0.12; types.push('隔天发生'); }
      if (cardRoom === 'attic' && roomOf(other) === 'attic') { strength += 0.12; types.push('都在阁楼'); }
      if (strength >= 0.35) {
        list.push({ card: other, strength: Math.min(1, strength), types: types.slice(0, 3) });
      }
    });
    list.sort(function (a, b) { return b.strength - a.strength; });
    return list.slice(0, 4);
  }

  function normalizeMood(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (/开心|高兴|兴奋|轻松|愉快|爽|笑/.test(s)) return '开心';
    if (/疲惫|累|困|没力气|乏力|熬夜/.test(s)) return '疲惫';
    if (/低落|难过|失落|委屈|伤心|想哭|沮丧|崩溃/.test(s)) return '低落';
    if (/烦躁|烦|生气|气死|不爽|火大|恼/.test(s)) return '烦躁';
    if (/焦虑|担心|害怕|紧张|慌|压力|不安/.test(s)) return '焦虑';
    if (/亲密|想你|抱抱|亲亲|撒娇|黏|喜欢你|爱你|心动/.test(s)) return '亲密';
    if (/平静|还好|普通|日常|没事/.test(s)) return '平静';
    return '';
  }

  function normalizeScene(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    if (/冲突|吵架|争执|冷战|道歉|纠正|误会/.test(s)) return '冲突';
    if (/约定|承诺|答应|说好|计划|以后|不许|边界/.test(s)) return '约定';
    if (/工作|加班|项目|老板|同事|上班|下班|开会|甲方|客户|公司|绩效/.test(s)) return '工作';
    if (/学习|考试|作业|上课|复习|论文|课程/.test(s)) return '学习';
    if (/生活|吃|睡|经期|身体|医院|药|疼|减肥|家务|做饭|钱|买/.test(s)) return '生活';
    if (/关系|想你|抱抱|亲亲|撒娇|喜欢|爱|陪|吃醋|朋友|家人|称呼/.test(s)) return '关系';
    if (/情绪|难过|累|烦|焦虑|开心|委屈|压力|安慰/.test(s)) return '情绪';
    if (/日常|闲聊|普通|没事/.test(s)) return '日常';
    return '';
  }

  function inferMoodFromText(text) {
    var s = String(text || '');
    if (!s) return '';
    if (/疲惫|累|困|没力气|乏力|熬夜/.test(s)) return '疲惫';
    if (/低落|难过|失落|委屈|伤心|想哭|沮丧|崩溃/.test(s)) return '低落';
    if (/烦躁|烦|生气|气死|不爽|火大|恼/.test(s)) return '烦躁';
    if (/焦虑|担心|害怕|紧张|慌|压力|不安/.test(s)) return '焦虑';
    if (/亲密|想你|抱抱|亲亲|撒娇|黏|喜欢你|爱你|心动/.test(s)) return '亲密';
    if (/开心|高兴|兴奋|轻松|愉快|爽|笑/.test(s)) return '开心';
    return '';
  }

  function inferSceneFromText(text) {
    var s = String(text || '');
    if (!s) return '';
    if (/冲突|吵架|争执|冷战|道歉|纠正|误会/.test(s)) return '冲突';
    if (/约定|承诺|答应|说好|以后|不许|边界/.test(s)) return '约定';
    if (/工作|加班|项目|老板|同事|上班|下班|开会|甲方|客户|公司|绩效/.test(s)) return '工作';
    if (/学习|考试|作业|上课|复习|论文|课程/.test(s)) return '学习';
    if (/经期|身体|医院|药|疼|减肥|家务|做饭|钱|买|吃|睡/.test(s)) return '生活';
    if (/关系|想你|抱抱|亲亲|撒娇|喜欢|爱|陪|吃醋|朋友|家人|称呼/.test(s)) return '关系';
    if (/情绪|难过|累|烦|焦虑|开心|委屈|压力|安慰/.test(s)) return '情绪';
    return '';
  }

  function currentMoodOf(text) {
    return inferMoodFromText(text) || '平静';
  }

  function currentSceneOf(text) {
    return inferSceneFromText(text) || '日常';
  }

  var SCENE_TO_ROOM = {
    '日常': 'living',
    '关系': 'bedroom',
    '工作': 'study',
    '学习': 'study',
    '生活': 'user',
    '约定': 'windowsill',
    '冲突': 'attic',
    '情绪': 'living'
  };

  function roomRecencyScore(room, days) {
    var cfg = {
      living: { cap: 18, rate: 2 },
      bedroom: { cap: 12, rate: 0.8 },
      study: { cap: 12, rate: 0.8 },
      user: { cap: 10, rate: 0.6 },
      self: { cap: 6, rate: 0.2 },
      attic: { cap: 6, rate: 0.1 },
      windowsill: { cap: 8, rate: 0.1 }
    }[room] || { cap: 18, rate: 2 };
    return Math.max(0, cfg.cap - days * cfg.rate);
  }

  function roomImportanceWeight(room) {
    return { living: 3, bedroom: 5, study: 4, user: 4, self: 5, attic: 5, windowsill: 4 }[room] || 3;
  }

  var ROOM_BASE_SCORE = { living: 5, bedroom: 6, study: 4, user: 4, self: 4, attic: 3, windowsill: 6 };

  function store() {
    try {
      if (typeof appData !== 'undefined' && appData) {
        if (!Array.isArray(appData.palaceMemories)) appData.palaceMemories = [];
        return appData.palaceMemories;
      }
    } catch (e) {}
    return [];
  }

  function saveStore() {
    try {
      localStorage.setItem('momo_palace_memories', JSON.stringify(store()));
    } catch (e) {}
  }

  function cloneCard(card) {
    if (!card) return null;
    try { return JSON.parse(JSON.stringify(card)); } catch (e) { return null; }
  }

  function readMemoryVersions() {
    try {
      var raw = JSON.parse(localStorage.getItem(MEMORY_VERSIONS_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function saveMemoryVersions(list) {
    try { localStorage.setItem(MEMORY_VERSIONS_KEY, JSON.stringify((list || []).slice(-MAX_MEMORY_VERSIONS))); } catch (e) {}
  }

  // 只留“改动前”的旧卡；撤销时按卡 id 放回去，不碰其他卡。
  function snapshotCard(card, action) {
    if (!card || !card.id) return null;
    var copy = cloneCard(card);
    if (!copy) return null;
    var list = readMemoryVersions();
    var last = list[list.length - 1];
    if (last && last.cardId === String(card.id) && JSON.stringify(last.card) === JSON.stringify(copy)) {
      return last;
    }
    list.push({
      id: 'mver_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      cardId: String(card.id),
      action: String(action || 'edit'),
      title: String(card.title || ''),
      at: Date.now(),
      card: copy
    });
    saveMemoryVersions(list);
    return list[list.length - 1];
  }

  function listMemoryVersions(limit) {
    return readMemoryVersions().slice().reverse().slice(0, Math.max(1, parseInt(limit, 10) || 20));
  }

  function restoreMemoryVersion(versionId) {
    var list = readMemoryVersions();
    var rec = list.filter(function (x) { return x && x.id === versionId; })[0];
    if (!rec || !rec.card) return { ok: false, reason: 'not-found' };
    var restored = cloneCard(rec.card);
    if (!restored || !restored.id) return { ok: false, reason: 'bad-card' };
    var all = store();
    var idx = -1;
    for (var i = 0; i < all.length; i++) {
      if (all[i] && all[i].id === restored.id) { idx = i; break; }
    }
    restored.updatedAt = Date.now();
    restored.restoredAt = Date.now();
    normalizeCard(restored);
    if (idx >= 0) all[idx] = restored;
    else all.unshift(restored);
    saveStore();
    rec.restoredAt = Date.now();
    saveMemoryVersions(list);
    try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
    try { if (window.refreshMemoryInline) window.refreshMemoryInline(); } catch (e) {}
    return { ok: true, card: restored, version: rec };
  }


  function readConfig() {
    try { return JSON.parse(localStorage.getItem('momo_palace_config') || '{}') || {}; }
    catch (e) { return {}; }
  }

  function targetKey(scope, targetId) {
    return 'wechat:' + scope + ':' + (targetId || '');
  }

  function pointerFor(scope, targetId) {
    var cfg = readConfig();
    var rec = (cfg.wechatTargets || {})[targetKey(scope, targetId)] || {};
    return Math.max(0, parseInt(rec.pointer, 10) || 0);
  }

  function autoEveryFor(scope, targetId) {
    var cfg = readConfig();
    var rec = (cfg.wechatTargets || {})[targetKey(scope, targetId)] || {};
    return Math.max(6, Math.min(60, parseInt(rec.autoEvery, 10) || parseInt(cfg.autoEvery, 10) || AUTO_EVERY));
  }

  function lastAutoFor(scope, targetId) {
    var cfg = readConfig();
    var rec = (cfg.wechatTargets || {})[targetKey(scope, targetId)] || {};
    return parseInt(rec.lastAutoAt, 10) || 0;
  }

  function setTargetState(scope, targetId, patch) {
    var cfg = readConfig();
    if (!cfg.wechatTargets || typeof cfg.wechatTargets !== 'object') cfg.wechatTargets = {};
    var key = targetKey(scope, targetId);
    cfg.wechatTargets[key] = Object.assign({}, cfg.wechatTargets[key], patch || {});
    try { localStorage.setItem('momo_palace_config', JSON.stringify(cfg)); } catch (e) {}
    try {
      if (typeof palaceConfig !== 'undefined' && palaceConfig) {
        palaceConfig.wechatTargets = cfg.wechatTargets;
      }
    } catch (e) {}
  }

  function longProfileKey(scope, targetId) {
    return 'wechat:' + scope + ':' + String(targetId || '');
  }

  function readLongProfiles() {
    try {
      var raw = JSON.parse(localStorage.getItem(LONG_PROFILE_KEY) || '{}') || {};
      return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    } catch (e) { return {}; }
  }

  function saveLongProfiles(map) {
    try { localStorage.setItem(LONG_PROFILE_KEY, JSON.stringify(map || {})); } catch (e) {}
    try {
      if (typeof appData !== 'undefined' && appData) appData.palaceProfiles = map || {};
    } catch (e) {}
  }

  function readEvidenceArchive() {
    try {
      var raw = JSON.parse(localStorage.getItem(EVIDENCE_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function saveEvidenceArchive(list) {
    try { localStorage.setItem(EVIDENCE_KEY, JSON.stringify((list || []).slice(-MAX_EVIDENCE))); } catch (e) {}
  }

  function archiveEvidenceFromCard(card, incomingFacets) {
    if (!card || !card.id) return [];
    var records = readEvidenceArchive();
    var seen = {};
    records.forEach(function (r) {
      if (r && r.cardId) seen[r.cardId + '|' + memoryTextKey(r.text || '')] = true;
    });
    var added = [];
    (incomingFacets || card.facets || []).forEach(function (raw, idx) {
      var f = normalizeFacet(raw, { importance: card.importance });
      if (!f || !f.evidence) return;
      var dedupe = card.id + '|' + memoryTextKey(f.evidence);
      if (seen[dedupe]) return;
      seen[dedupe] = true;
      var rec = {
        id: 'ev_' + card.id + '_' + idx + '_' + Date.now().toString(36),
        cardId: card.id,
        scope: card.chatScope || 'single',
        targetId: String(card.targetId || ''),
        kind: f.kind,
        text: f.evidence,
        anchors: f.anchors.slice(0, 5),
        level: f.level,
        at: Date.now()
      };
      records.push(rec);
      added.push(rec);
    });
    if (added.length) saveEvidenceArchive(records);
    return added;
  }

  function evidenceForCard(cardId) {
    return readEvidenceArchive().filter(function (r) {
      return r && String(r.cardId) === String(cardId || '');
    });
  }

  function profileDateStr(ts) {
    var d = new Date(parseInt(ts, 10) || Date.now());
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function profileTargetName(scope, targetId, cards) {
    if (scope === 'group') {
      try {
        var groups = (window.getGroups && window.getGroups()) || [];
        var g = groups.filter(function (x) { return x && String(x.id) === String(targetId); })[0];
        if (g && g.name) return g.name;
      } catch (e) {}
      if (cards && cards.length && cards[0].targetName) return cards[0].targetName;
      return '群聊';
    }
    var name = charName(targetId);
    if ((!name || name === '角色') && cards && cards.length && cards[0].targetName) return cards[0].targetName;
    return name || '角色';
  }

  function trimProfileText(text, max) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    var cap = Math.max(1, parseInt(max, 10) || LONG_PROFILE_SECTION_MAX);
    if (s.length > cap) s = s.slice(0, cap) + '…';
    return s;
  }

  function profileSnippet(card, max) {
    return trimProfileText(card && (card.summary || card.content || ''), max || 62);
  }

  function profileCardsFor(scope, targetId) {
    var all = cardsFor(scope, targetId);
    var sorted = all.slice().sort(function (a, b) {
      return (parseInt(b.createdAt, 10) || 0) - (parseInt(a.createdAt, 10) || 0);
    });
    var core = sorted.filter(function (c) { return layerOf(c) === LAYERS.core; });
    var mid = sorted.filter(function (c) { return layerOf(c) === LAYERS.mid; });
    var short = sorted.filter(function (c) { return layerOf(c) === LAYERS.short; });
    var out = [];
    var seen = {};
    core.concat(mid).concat(short.slice(0, 3)).forEach(function (c) {
      if (!c || !c.id || seen[c.id]) return;
      if (!String(c.summary || c.content || '').trim()) return;
      seen[c.id] = true;
      out.push(c);
    });
    return out.slice(0, 14);
  }

  function pickProfileCards(pool, regex, limit, used) {
    var out = [];
    used = used || {};
    (pool || []).forEach(function (c) {
      if (!c || !c.id || out.length >= limit || used[c.id]) return;
      var text = profileSnippet(c, 200);
      if (!text) return;
      if (regex && !regex.test(text)) return;
      used[c.id] = true;
      out.push(c);
    });
    return out;
  }

  function profileSnippets(cards, fallback) {
    return joinProfileSnippets((cards || []).map(function (c) { return profileSnippet(c, 58); }), fallback);
  }

  function joinProfileSnippets(items, fallback) {
    var joined = (items || []).join('；');
    return trimProfileText(joined, LONG_PROFILE_SECTION_MAX) || fallback;
  }

  function buildFallbackLongProfile(scope, targetId, cards) {
    cards = (cards || profileCardsFor(scope, targetId));
    var name = profileTargetName(scope, targetId, cards);
    var me = meName();
    var core = cards.filter(function (c) { return layerOf(c) === LAYERS.core; });
    var mids = cards.filter(function (c) { return layerOf(c) === LAYERS.mid; });
    var importanceSorted = cards.slice().sort(function (a, b) {
      return ((parseInt(b.importance, 10) || 0) - (parseInt(a.importance, 10) || 0)) ||
        ((parseInt(b.createdAt, 10) || 0) - (parseInt(a.createdAt, 10) || 0));
    });
    var used = {};

    var bondCards = core.filter(function (c) { return /关系|在一起|恋人|男朋友|女朋友|老公|老婆|家人|朋友|称呼|身份|认识|第一次/.test(profileSnippet(c, 200)); });
    var bondCard = bondCards[0] || core[0] || mids[0] || null;
    if (bondCard) used[bondCard.id] = true;
    var bond = bondCard ? profileSnippet(bondCard, 78) : '';

    var promiseCards = cards.filter(function (c) { return /约定|答应|承诺|约好|以后|不许|不要|必须|不能|别再|记得|说好/.test(profileSnippet(c, 200)); });
    var prefCards = cards.filter(function (c) { return /喜欢|讨厌|爱吃|不爱吃|习惯|怕|过敏|雷区|介意|不喜欢/.test(profileSnippet(c, 200)); });
    var currentCards = mids.concat(cards.filter(function (c) { return layerOf(c) === LAYERS.short; }))
      .sort(function (a, b) { return (parseInt(b.createdAt, 10) || 0) - (parseInt(a.createdAt, 10) || 0); });

    var promises = pickProfileCards(promiseCards, null, 2, {});
    promises.forEach(function (c) { used[c.id] = true; });
    var preferences = pickProfileCards(prefCards, null, 2, used);
    var events = pickProfileCards(importanceSorted, null, 2, used);
    var current = pickProfileCards(currentCards, null, 2, {});

    return {
      key: longProfileKey(scope, targetId),
      scope: scope,
      targetId: targetId,
      targetName: name,
      sections: {
        bond: bond || ('我和' + me + '还在慢慢熟悉。'),
        events: profileSnippets(events, '还没有特别重要的共同经历。'),
        promises: profileSnippets(promises, '还没有明确约定。'),
        preferences: profileSnippets(preferences, '还在慢慢了解彼此的偏好。'),
        current: profileSnippets(current, '最近没有新的进展。')
      },
      updatedAt: Date.now(),
      updatedStr: profileDateStr(Date.now()),
      source: 'auto',
      cardCount: cards.length
    };
  }

  function normalizeLongProfile(profile) {
    if (!profile || !profile.sections) return null;
    var sections = {};
    LONG_PROFILE_SECTIONS.forEach(function (sec) {
      sections[sec.key] = trimProfileText(profile.sections[sec.key], LONG_PROFILE_SECTION_MAX);
    });
    return Object.assign({}, profile, { sections: sections });
  }

  function longProfileFor(scope, targetId) {
    var map = readLongProfiles();
    var key = longProfileKey(scope, targetId);
    var saved = normalizeLongProfile(map[key]);
    if (saved) return saved;
    var cards = profileCardsFor(scope, targetId);
    if (!cards.length) return null;
    var built = buildFallbackLongProfile(scope, targetId, cards);
    map[key] = built;
    saveLongProfiles(map);
    return built;
  }

  async function refreshLongProfile(scope, targetId, opts) {
    opts = opts || {};
    var cards = profileCardsFor(scope, targetId);
    if (!cards.length) return longProfileFor(scope, targetId);
    var profile = buildFallbackLongProfile(scope, targetId, cards);
    if (opts.useModel) {
      try {
        var sections = await callLongProfileModel(scope, targetId, cards, longProfileFor(scope, targetId));
        if (sections) {
          profile.sections = Object.assign({}, profile.sections, sections);
          profile.source = 'model';
        }
      } catch (e) {
        profile.source = 'fallback';
      }
    }
    profile.updatedAt = Date.now();
    profile.updatedStr = profileDateStr(profile.updatedAt);
    profile.cardCount = cards.length;
    var map = readLongProfiles();
    map[profile.key] = profile;
    saveLongProfiles(map);
    return profile;
  }

  function longProfileText(profile, max) {
    if (!profile || !profile.sections) return '';
    var lines = [];
    LONG_PROFILE_SECTIONS.forEach(function (sec) {
      var text = trimProfileText(profile.sections[sec.key], LONG_PROFILE_SECTION_MAX);
      if (text) lines.push('- ' + sec.label + '：' + text);
    });
    return trimProfileText(lines.join('\n'), max || LONG_PROFILE_TEXT_MAX);
  }

  function longProfileTextSections(profile, keys, max, query) {
    if (!profile || !profile.sections || !keys || !keys.length) return '';
    var terms = queryTerms(query || '');
    var qv = query ? textVector(query) : {};
    var lines = [];
    LONG_PROFILE_SECTIONS.forEach(function (sec) {
      if (keys.indexOf(sec.key) < 0) return;
      var text = trimProfileText(profile.sections[sec.key], LONG_PROFILE_SECTION_MAX);
      if (!text) return;
      // 只带和这句话有关的档案行，避免“她今天累了”却翻出海边和旧约定
      if (query && terms.length) {
        var hit = terms.some(function (t) { return text.indexOf(t) >= 0; }) ||
          cosineSimilarity(qv, textVector(text)) > 0.32;
        if (!hit) return;
      }
      lines.push('- ' + sec.label + '：' + text);
    });
    return trimProfileText(lines.join('\n'), max || LONG_PROFILE_TEXT_MAX);
  }

  function isPlaceholderProfileText(text) {
    var s = trimProfileText(text, 200);
    if (!s) return true;
    return /^我(?:和|与).{0,50}?还在慢慢熟悉。?$/.test(s) ||
      /^还没有特别重要的共同经历。?$/.test(s) ||
      /^还没有明确约定。?$/.test(s) ||
      /^还在慢慢了解彼此的偏好。?$/.test(s) ||
      /^最近没有新的进展。?$/.test(s);
  }

  // 门牌只收“长期成立”的句子；今天/上次/后来这种具体事件留给召回，不要每轮常驻。
  function isDoorplateStableSection(key, text) {
    if (DOORPLATE_RECENT_RE.test(text)) return false;
    var re = DOORPLATE_SECTION_RE[key];
    return !!re && re.test(text);
  }

  // 门牌式长期底色：不走向量召回、不衰减、不占名额，每轮都在。
  // 只放关系底色 / 偏好雷区 / 约定承诺；重要经历和现在进行时仍按场景单独取。
  function longProfileDoorplateText(profile, max) {
    if (!profile || !profile.sections) return '';
    var lines = [];
    var seenText = {};
    var seenVectors = [];
    LONG_PROFILE_DOORPLATE_KEYS.forEach(function (key) {
      var sec = LONG_PROFILE_SECTIONS.filter(function (item) { return item.key === key; })[0];
      if (!sec) return;
      var text = trimProfileText(profile.sections[key], LONG_PROFILE_DOORPLATE_SECTION_MAX);
      if (!text || isPlaceholderProfileText(text) || !isDoorplateStableSection(key, text)) return;
      var keyText = text.replace(/[\s，。；、,.!?！？…]/g, '');
      if (seenText[keyText]) return;
      var vec = textVector(text);
      if (seenVectors.some(function (item) { return cosineSimilarity(vec, item) > 0.88; })) return;
      seenText[keyText] = true;
      seenVectors.push(vec);
      lines.push('- ' + sec.label + '：' + text);
    });
    if (!lines.length) return '';
    return trimProfileText(lines.join('\n'), max || LONG_PROFILE_DOORPLATE_MAX);
  }

  function layerOf(card) {
    if (card && card.layer === LAYERS.core) return LAYERS.core;
    if (card && card.layer === LAYERS.mid) return LAYERS.mid;
    if (card && card.layer === LAYERS.short) return LAYERS.short;
    if (card && card.pinned) return LAYERS.core;
    if (card && (parseInt(card.level, 10) || 0) >= 2) return LAYERS.core;
    if (card && (parseInt(card.level, 10) || 0) === 1) return LAYERS.mid;
    return LAYERS.short;
  }

  function inferMemoryAwareness(text) {
    return AI_SELF_RE.test(String(text || '')) ? 'ai' : 'both';
  }

  function sanitizeRpMemoryText(text) {
    return String(text || '').split('\n').map(function (line) {
      if (!line) return '';
      var sentences = line.match(/[^。！？!?]*[。！？!?]|[^。！？!?]+$/g) || [line];
      return sentences.filter(function (s) { return s && !AI_SELF_RE.test(s); }).join('').trim();
    }).filter(Boolean).join('\n').trim();
  }

  var FACET_GENERIC_RE = /^(日常|聊天|感情|生活|普通|事情|记忆|对话|最近|今天|我们|他们|她们|她|他|我|你|一起|关系)$/;
  var REDLINE_TEXT_RE = /(?:^|[^要])不要|不要马上|不要主动|别再|别让|不许|不准|不能|不喜欢|讨厌|受不了|禁忌|雷区|底线/;
  var FACET_KIND_RE = {
    rule: /不要|不能|别再|别让|不许|不准|禁忌|雷区|底线|受不了|别再犯/,
    preference: /喜欢|不喜欢|讨厌|爱吃|不爱吃|怕|过敏|介意|习惯/,
    impression: /我觉得她|我认为她|我看出她|我印象里她|她像是|她其实是/,
    stance: /我觉得|我认为|我后来|我明白|我看|我相信|我不想|我决定|我答应/
  };

  function facetKindOf(rawKind, voice) {
    var k = String(rawKind || '').toLowerCase().trim();
    if (k === 'rule' || k === '规则' || k === '雷区' || k === '底线') return 'rule';
    if (k === 'preference' || k === '偏好' || k === '喜欢' || k === '讨厌') return 'preference';
    if (k === 'stance' || k === '立场') return 'stance';
    if (k === 'impression' || k === '印象' || k === 'judgment' || k === '判断') return 'impression';
    if (k === 'event' || k === '事件' || k === '经历') return 'event';
    var text = String(voice || '');
    if (FACET_KIND_RE.rule.test(text)) return 'rule';
    if (FACET_KIND_RE.preference.test(text)) return 'preference';
    if (FACET_KIND_RE.impression.test(text)) return 'impression';
    if (FACET_KIND_RE.stance.test(text)) return 'stance';
    return 'event';
  }

  function facetLevelOf(rawLevel, kind, importance) {
    var l = String(rawLevel || '').toLowerCase().trim();
    if (l === 'core' || l === '不能忘' || l === '核心' || l === '重要') return LAYERS.core;
    if (l === 'mid' || l === '中期') return LAYERS.mid;
    if (l === 'short' || l === 'soft' || l === '可以淡' || l === '淡' || l === '普通') return LAYERS.short;
    if (kind === 'rule') return LAYERS.core;
    return (parseInt(importance, 10) || 0) >= 4 ? LAYERS.core : LAYERS.short;
  }

  function firstPersonVoice(text) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    if (/^我/.test(s)) return s;
    // 模型偶尔会写成“她……”，补一个“我记得”把它拉回角色自己的口吻；不改原意
    if (/^(她|他|用户|末末)/.test(s)) return '我记得' + s;
    return s;
  }

  function facetAnchorsOf(raw) {
    var src = raw && (raw.anchors || raw.keywords || raw.tags) || [];
    if (typeof src === 'string') src = src.split(/[,，、\s]+/);
    if (!Array.isArray(src)) src = [];
    var out = [];
    var seen = {};
    src.forEach(function (item) {
      var t = String(item || '').trim().replace(/^#+/, '').slice(0, 16);
      if (!t || t.length < 2 || FACET_GENERIC_RE.test(t) || seen[t]) return;
      seen[t] = true;
      out.push(t);
    });
    return out.slice(0, 5);
  }

  function normalizeFacet(raw, fallback) {
    if (!raw) return null;
    if (typeof raw === 'string') raw = { voice: raw };
    var voice = firstPersonVoice(raw.voice || raw.text || raw.summary || raw.memory || '');
    if (!voice) return null;
    var kind = facetKindOf(raw.kind || raw.type, voice);
    var level = facetLevelOf(raw.level || raw.scope, kind, fallback && fallback.importance);
    var evidence = String(raw.evidence || raw.quote || raw.sourceQuote || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    var status = String(raw.status || 'active').trim();
    if (status !== 'superseded') status = 'active';
    return {
      kind: kind,
      voice: voice.slice(0, 120),
      anchors: facetAnchorsOf(raw),
      level: level,
      evidence: evidence,
      status: status
    };
  }

  function facetsOfCard(card) {
    if (!card || !Array.isArray(card.facets) || !card.facets.length) return [];
    return card.facets.map(function (f) { return normalizeFacet(f, { importance: card.importance }); }).filter(Boolean);
  }

  function mergeFacetList(card, incoming) {
    var out = facetsOfCard(card);
    (incoming || []).forEach(function (raw) {
      var f = normalizeFacet(raw, { importance: card && card.importance });
      if (!f) return;
      var dup = out.some(function (old) {
        if (old.kind !== f.kind) return false;
        if (old.voice === f.voice) return true;
        return cosineSimilarity(textVector(old.voice), textVector(f.voice)) > 0.82;
      });
      if (!dup) out.push(f);
    });
    if (out.length > MAX_FACETS_PER_CARD) {
      // 超过 5 个钩子时先保核心，再按原顺序留较早的；宁可淡的钩子少一条，也别把不能忘的挤掉
      out = out.slice().sort(function (a, b) {
        var ac = a.level === LAYERS.core ? 0 : 1;
        var bc = b.level === LAYERS.core ? 0 : 1;
        return ac - bc;
      });
    }
    if (card) card.facets = out.slice(0, MAX_FACETS_PER_CARD);
    return card && card.facets || [];
  }

  function cardSearchText(card) {
    var summary = String(card && (card.summary || card.content) || '');
    var facets = facetsOfCard(card);
    var extra = facets.map(function (f) {
      return f.voice + ' ' + f.anchors.join(' ');
    }).join(' ');
    return summary + ' ' + extra + ' ' + (Array.isArray(card && card.tags) ? card.tags.join(' ') : '') +
      ' ' + [card && card.mood, card && card.scene, roomLabel(card), eventBoxOf(card)].filter(Boolean).join(' ');
  }

  function facetMatchScore(facet, query, queryVector) {
    var terms = queryTerms(query);
    var anchors = (facet.anchors || []).join(' ');
    var voice = String(facet.voice || '');
    var score = 0;
    terms.forEach(function (t) {
      if (anchors.indexOf(t) >= 0) score += 14;
      else if (voice.indexOf(t) >= 0) score += 5;
    });
    if (query) {
      var cos = cosineSimilarity(queryVector || textVector(query), textVector(voice + ' ' + anchors));
      score += cos * 40;
    }
    if (facet.level === LAYERS.core) score += 8;
    return score;
  }

  function contextSentenceFor(card, facet, query) {
    var summary = String(card && (card.summary || card.content) || '').replace(/\s+/g, ' ').trim();
    if (!summary) return '';
    var terms = queryTerms(query);
    var sentences = summary.match(/[^。！？!?；;]*[。！？!?；;]|[^。！？!?；;]+$/g) || [summary];
    var best = null;
    var bestScore = 0;
    sentences.forEach(function (s) {
      s = s.trim();
      if (!s || s.length < 4) return;
      if (s.indexOf(facet.voice) >= 0) return;
      // 同一句里两个锚点都撞上，基本就是钩子的重述，不再重复贴
      var sharedAnchors = 0;
      (facet.anchors || []).forEach(function (a) { if (a && s.indexOf(a) >= 0) sharedAnchors++; });
      if (sharedAnchors >= 2) return;
      // 和钩子本身高度重合的正文句不再重复贴一遍
      if (cosineSimilarity(textVector(s), textVector(facet.voice)) > 0.42) return;
      var score = 0;
      // 锚点是这条钩子的具体证据，优先于泛泛的 query 词
      var anchorHits = 0;
      (facet.anchors || []).forEach(function (a) {
        if (a && s.indexOf(a) >= 0) { anchorHits++; score += 3; }
      });
      if (!anchorHits) return;
      terms.forEach(function (t) { if (t && s.indexOf(t) >= 0) score += 1; });
      if (score > bestScore) { bestScore = score; best = s; }
    });
    if (!best || bestScore <= 0) return '';
    return best.slice(0, 70);
  }

  function bestFacetFor(card, query, forceFull, excludeRedline) {
    var facets = facetsOfCard(card);
    if (forceFull || !facets.length) return null;
    var active = facets.filter(function (f) { return f.status !== 'superseded'; });
    if (!active.length) active = facets;
    if (excludeRedline) {
      var nonRedline = active.filter(function (f) { return !isRedlineFacet(f); });
      if (nonRedline.length) active = nonRedline;
      else return null;
    }
    if (!query) return active[0];
    var qv = textVector(query);
    var best = null;
    var bestScore = -1;
    active.forEach(function (f) {
      var s = facetMatchScore(f, query, qv);
      if (s > bestScore) { bestScore = s; best = f; }
    });
    return best || active[0];
  }

  function isRedlineFacet(f) {
    if (!f || f.status === 'superseded') return false;
    if (f.kind !== 'rule' && f.kind !== 'preference') return false;
    if (f.level !== LAYERS.core) return false;
    return REDLINE_TEXT_RE.test(f.voice + ' ' + f.evidence);
  }

  function redlineFacetsOf(card) {
    return facetsOfCard(card).filter(isRedlineFacet);
  }

  function normalizeCard(card) {
    if (!card) return false;
    var changed = false;
    if (!card.layer) { card.layer = layerOf(card); changed = true; }
    if (card.pinned && card.layer !== LAYERS.core) { card.layer = LAYERS.core; changed = true; }
    if (card.coreCandidate && !card.pinned && card.layer === LAYERS.core) {
      card.layer = LAYERS.mid;
      card.level = 1;
      changed = true;
    }
    if (!card.importance) {
      card.importance = card.layer === LAYERS.core ? 5 : (card.layer === LAYERS.mid ? 3 : 2);
      changed = true;
    }
    var inferenceText = String(card.summary || card.content || '');
    var mood = normalizeMood(card.mood) || inferMoodFromText(inferenceText);
    var scene = normalizeScene(card.scene) || inferSceneFromText(inferenceText);
    if (mood !== String(card.mood || '')) { card.mood = mood; changed = true; }
    if (scene !== String(card.scene || '')) { card.scene = scene; changed = true; }
    var room = normalizeRoom(card.room) || inferRoomForCard(card, inferenceText, mood, scene);
    if (room !== String(card.room || '')) { card.room = room; changed = true; }
    var eventBox = inferEventBoxForCard(card);
    if (eventBox !== String(card.eventBox || '')) { card.eventBox = eventBox; changed = true; }
    if (!card.awareness) {
      card.awareness = inferMemoryAwareness(String(card.title || '') + '\n' + String(card.summary || card.content || ''));
      changed = true;
    }
    if (Array.isArray(card.facets)) {
      var beforeFacets = JSON.stringify(card.facets);
      card.facets = card.facets.map(function (f) {
        return normalizeFacet(f, { importance: card.importance });
      }).filter(Boolean).slice(0, MAX_FACETS_PER_CARD);
      if (JSON.stringify(card.facets) !== beforeFacets) changed = true;
    }
    return changed;
  }

  function normalizeAll() {
    var cards = store();
    var changed = false;
    cards.forEach(function (c) { if (normalizeCard(c)) changed = true; });
    if (changed) saveStore();
    return cards.length;
  }

  function cardsFor(scope, targetId) {
    normalizeAll();
    var cards = store();
    return cards.filter(function (c) {
      if (!c || c.category !== 'wechat') return false;
      if (c.consolidatedInto) return false;
      if (c.status === 'archived') return false;
      var s = c.chatScope || 'single';
      return s === scope && String(c.targetId || '') === String(targetId || '');
    });
  }

  function penCardsFor(scope, targetId) {
    if (!targetId) return [];
    var source = [];
    try {
      if (window.getPenCardsFor) source = window.getPenCardsFor(scope, targetId) || [];
    } catch (e) {}
    if (!source.length) {
      source = store().filter(function (c) {
        return c && c.category === 'pen' &&
          (c.chatScope || 'single') === scope &&
          String(c.targetId || '') === String(targetId || '') &&
          String(c.summary || c.content || '').trim();
      });
    }
    return source.filter(function (c) {
      return c && c.category === 'pen' && String(c.summary || c.content || '').trim();
    }).sort(function (a, b) {
      return (parseInt(b.createdAt, 10) || 0) - (parseInt(a.createdAt, 10) || 0);
    }).slice(0, PEN_LIMIT);
  }

  function chars() {
    try { return (window.getCharacters && window.getCharacters()) || []; } catch (e) { return []; }
  }

  function charName(id) {
    var c = chars().filter(function (x) { return x.id === id; })[0];
    return c ? (c.name || '角色') : '角色';
  }

  function meName() {
    try {
      if (typeof appData !== 'undefined' && appData) {
        return (appData.hero && appData.hero.userName) || appData.userNickname || 'user';
      }
    } catch (e) {}
    return 'user';
  }

  function queryTerms(query) {
    var text = String(query || '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, ' ').trim();
    if (!text) return [];
    var terms = text.split(/\s+/).filter(function (t) { return t.length >= 2; });
    // 中文没有空格，补 2 字滑动词，避免只能匹配整句
    for (var i = 0; i < text.length - 1; i++) {
      var pair = text.slice(i, i + 2);
      if (/^[\u4e00-\u9fa5]{2}$/.test(pair)) terms.push(pair);
    }
    var stop = /^(我们|你们|他们|一起|上次|上回|之前|那次|那天|那时候|以前|第一次|记得|还记|记不|说过|答应|什么|时候|现在|今天|明天|后天|下次|以后|要不要|可以|还是|真的|就是|有点|觉得|因为|所以|但是|那个|这个|一个|一下|已经|好像|不是|你的|我的|起去|要一|要不|不要|天要|得上|次说|说的|的那)$/;
    terms = terms.filter(function (t) { return t && t.length >= 2 && !stop.test(t); });
    // “好累/有点烦/想哭”这种情绪句，核心词常是单字；不补进去会记不住具体旧事
    if (EMOTION_RE.test(text)) {
      ['累', '烦', '哭', '怕', '痛', '病', '困', '丧', '慌'].forEach(function (ch) {
        if (text.indexOf(ch) >= 0 && terms.indexOf(ch) < 0) terms.push(ch);
      });
    }
    return terms.slice(0, 18);
  }

  var RECENT_HITS_KEY = 'momo_memory_recent_hits_v1';
  var RECALL_RE = /(记得|还记得|记不记得|上次|上回|之前|那次|那天|那时候|以前|第一次|说过|答应|承诺|回忆|想起|是哪天|什么时候|我们.*(聊|说|去|做))/;
  var CORRECT_RE = /(记错|你记错|不是那个|不是这样|并不是|搞错|别乱说|我没说)/;
  var EMOTION_RE = /(难过|好累|累|疲惫|焦虑|害怕|想哭|哭|烦|委屈|崩溃|压力|难受|不开心|失眠|睡不着|心慌|低落|emo)/i;
  var PLAN_RE = /(明天|后天|下次|以后|将来|计划|约|一起去|要不要|安排|周末|下周|什么时候去)/;

  function classifyIntent(text) {
    var t = String(text || '').trim();
    if (!t) return 'casual';
    if (CORRECT_RE.test(t)) return 'correct';
    if (RECALL_RE.test(t)) return 'recall';
    if (EMOTION_RE.test(t)) return 'emotion';
    if (PLAN_RE.test(t)) return 'plan';
    return 'casual';
  }

  function intentLabel(intent) {
    if (intent === 'recall') return '她在追问过去';
    if (intent === 'emotion') return '她在情绪里';
    if (intent === 'correct') return '她在纠正记忆';
    if (intent === 'plan') return '她在说接下来的安排';
    return '日常闲聊';
  }

  function cleanSearchQuery(text, intent) {
    var t = String(text || '').trim();
    if (intent !== 'correct') return t;
    // “不是海边 / 记错了，不是那个”里的否定内容不能拿来召回，否则会翻出错误记忆
    t = t.replace(/(记错|你记错|搞错|别乱说|我没说)[^，。！？!?；;\s]{0,10}/g, ' ');
    t = t.replace(/不是[^，。！？!?；;\s]{0,10}/g, ' ');
    return t.replace(/\s+/g, ' ').trim();
  }

  function readRecentHits() {
    try {
      var map = JSON.parse(localStorage.getItem(RECENT_HITS_KEY) || '{}') || {};
      return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
    } catch (e) { return {}; }
  }

  function recentHitIdsFor(scope, targetId) {
    var map = readRecentHits();
    var list = map[targetKey(scope, targetId)] || [];
    var out = {};
    (Array.isArray(list) ? list : []).slice(0, 8).forEach(function (row) {
      if (row && row.id) out[row.id] = true;
    });
    return out;
  }

  function rememberHits(scope, targetId, cards, reasons) {
    if (!cards || !cards.length) return;
    var map = readRecentHits();
    var key = targetKey(scope, targetId);
    var now = Date.now();
    var list = (map[key] || []).filter(function (row) {
      return row && row.id && cards.every(function (c) { return c.id !== row.id; });
    });
    cards.forEach(function (c) {
      if (!c || !c.id) return;
      list.unshift({ id: c.id, at: now, why: String((reasons && reasons[c.id]) || '').slice(0, 80) });
      c.accessCount = (parseInt(c.accessCount, 10) || 0) + 1;
      c.lastAccessAt = now;
      // 客厅里的日常片段如果被反复想起，就往卧室挪一层：从“最近发生”变成“留下来的人”。
      if (roomOf(c) === 'living' && c.accessCount >= 3 && (parseInt(c.importance, 10) || 0) >= 3) {
        c.room = 'bedroom';
        c.lastRoomChangeAt = now;
      }
    });
    map[key] = list.slice(0, 8);
    try { localStorage.setItem(RECENT_HITS_KEY, JSON.stringify(map)); } catch (e) {}
    try { saveStore(); } catch (e) {}
  }

  function lastRecallMetaFor(scope, targetId, cardId) {
    var map = readRecentHits();
    var list = map[targetKey(scope, targetId)] || [];
    var found = (Array.isArray(list) ? list : []).filter(function (row) {
      return row && String(row.id) === String(cardId) && row.why;
    })[0];
    return found || null;
  }

  function recentReplyVectorsFor(scope, targetId) {
    if (scope !== 'single') return [];
    try {
      return getHistoryForChar(targetId).filter(function (m) {
        return m && m.role === 'assistant' && !m.hiddenFromAI && !m.recalled && String(m.content || '').trim();
      }).slice(-6).map(function (m) {
        return textVector(String(m.content || '').replace(/\[[^\]]*\]/g, ' ').slice(-160));
      });
    } catch (e) { return []; }
  }

  function budgetFor(scope, intent, totalCap) {
    if (scope === 'group') return { core: 2, mid: 2, short: 2, member: 2, total: totalCap };
    if (intent === 'recall') return { core: 2, mid: 1, short: 2, member: 0, total: Math.min(totalCap, 5) };
    if (intent === 'emotion') return { core: 1, mid: 1, short: 2, member: 0, total: Math.min(totalCap, 3) };
    if (intent === 'plan') return { core: 1, mid: 1, short: 2, member: 0, total: Math.min(totalCap, 4) };
    if (intent === 'correct') return { core: 0, mid: 0, short: 1, member: 0, total: Math.min(totalCap, 1) };
    return { core: 0, mid: 1, short: 1, member: 0, total: Math.min(totalCap, 2) };
  }

  // 本地轻量向量：不做神经 embedding，只用中文双字/英文词的一袋特征算余弦相似度。
  // 好处是零依赖、零网络、不会拖慢回复；以后接真 embedding 时只需替换这两个函数。
  function textVector(text) {
    var compact = String(text || '').toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]+/g, '');
    var bag = {};
    if (!compact) return bag;
    if (compact.length === 1) {
      bag[compact] = 1;
      return bag;
    }
    for (var i = 0; i < compact.length - 1; i++) {
      var pair = compact.slice(i, i + 2);
      if (/^[\u4e00-\u9fa5]{2}$/.test(pair) || /^[a-z0-9]{2}$/.test(pair)) {
        bag[pair] = (bag[pair] || 0) + 1;
      }
    }
    return bag;
  }

  function cosineSimilarity(a, b) {
    var keys = Object.keys(a);
    if (!keys.length) return 0;
    var dot = 0;
    var normA = 0;
    var normB = 0;
    keys.forEach(function (k) {
      var av = a[k] || 0;
      var bv = b[k] || 0;
      dot += av * bv;
      normA += av * av;
      if (bv) normB += bv * bv;
    });
    Object.keys(b).forEach(function (k) {
      if (!a[k]) normB += b[k] * b[k];
    });
    if (!normA || !normB) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  // ---------- 可选语义向量：OpenAI 兼容 /embeddings ----------
  var _lastEmbedError = '';
  var _embedInFlight = {};
  var _backfillRunning = false;

  function hashText(text) {
    var s = String(text || '');
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function embeddingConfig() {
    var cfg = readConfig();
    var e = (cfg && cfg.embed && typeof cfg.embed === 'object') ? cfg.embed : {};
    var apiKey = String(e.apiKey || '').trim();
    var model = String(e.model || '').trim();
    var dim = Math.max(64, Math.min(1024, parseInt(e.dim, 10) || EMBED_DEFAULT_DIM));
    return {
      enabled: e.enabled !== false && !!apiKey && !!model,
      baseUrl: String(e.baseUrl || EMBED_DEFAULT_BASE).trim() || EMBED_DEFAULT_BASE,
      apiKey: apiKey,
      model: model,
      dim: dim
    };
  }

  function embeddingEndpoint(baseUrl) {
    var s = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (!s) return '';
    if (/\/embeddings$/i.test(s)) return s;
    return s + '/embeddings';
  }

  function cardEmbedText(card) {
    if (!card) return '';
    var summary = String(card.summary || card.content || '');
    var facets = facetsOfCard(card).map(function (f) {
      return String(f.voice || '') + ' ' + (f.anchors || []).join(' ');
    }).join(' ');
    var tags = Array.isArray(card.tags) ? card.tags.join(' ') : '';
    return (summary + ' ' + facets + ' ' + tags).replace(/\s+/g, ' ').trim().slice(0, EMBED_MAX_INPUT);
  }

  function quantizeEmbedding(raw, dim) {
    if (!Array.isArray(raw) || !raw.length) return null;
    var take = raw.slice(0, Math.max(32, dim || EMBED_DEFAULT_DIM));
    var norm = 0;
    take.forEach(function (v) { var n = Number(v) || 0; norm += n * n; });
    if (!norm) return null;
    norm = Math.sqrt(norm);
    return take.map(function (v) {
      return Math.max(-127, Math.min(127, Math.round((Number(v) || 0) / norm * 127)));
    });
  }

  function cosineEmbedding(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) return 0;
    var len = Math.min(a.length, b.length);
    if (!len) return 0;
    var dot = 0;
    var na = 0;
    var nb = 0;
    for (var i = 0; i < len; i++) {
      var x = Number(a[i]) || 0;
      var y = Number(b[i]) || 0;
      dot += x * y;
      na += x * x;
      nb += y * y;
    }
    if (!na || !nb) return 0;
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  }

  function embedErrorText(err, resp) {
    if (resp) {
      if (resp.status === 401 || resp.status === 403) return '向量接口鉴权失败：Key 不对或没有权限';
      if (resp.status === 404) return '向量接口地址不对：检查 Base URL 是否带 /v1';
      if (resp.status === 429) return '向量接口限流，稍后再试';
      return '向量接口返回 ' + resp.status;
    }
    var msg = String((err && err.message) || err || '未知错误');
    if (/abort|timeout|timed out/i.test(msg)) return '向量接口超时';
    if (/failed to fetch|networkerror|load failed/i.test(msg)) return '接口没开跨域，或网络不通';
    return msg.slice(0, 120);
  }

  async function embedTexts(texts) {
    var cfg = embeddingConfig();
    if (!cfg.enabled) throw new Error('还没配置向量模型');
    var list = (Array.isArray(texts) ? texts : [texts]).map(function (t) {
      return String(t || '').replace(/\s+/g, ' ').trim().slice(0, EMBED_MAX_INPUT);
    }).filter(Boolean);
    if (!list.length) return [];
    var url = embeddingEndpoint(cfg.baseUrl);
    var controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { try { controller.abort(); } catch (e) {} }, 15000) : null;
    var resp = null;
    try {
      resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + cfg.apiKey
        },
        body: JSON.stringify({ model: cfg.model, input: list }),
        signal: controller ? controller.signal : undefined
      });
    } catch (e) {
      if (timer) clearTimeout(timer);
      _lastEmbedError = embedErrorText(e);
      throw new Error(_lastEmbedError);
    }
    if (timer) clearTimeout(timer);
    if (!resp.ok) {
      _lastEmbedError = embedErrorText(null, resp);
      throw new Error(_lastEmbedError);
    }
    var data = null;
    try { data = await resp.json(); } catch (e) { _lastEmbedError = '向量接口返回的不是 JSON'; throw new Error(_lastEmbedError); }
    var rows = (data && Array.isArray(data.data)) ? data.data.slice() : [];
    if (!rows.length && data && Array.isArray(data.embeddings)) {
      rows = data.embeddings.map(function (v) { return { embedding: v }; });
    }
    rows.sort(function (a, b) { return (parseInt(a && a.index, 10) || 0) - (parseInt(b && b.index, 10) || 0); });
    var out = rows.map(function (row) { return quantizeEmbedding(row && row.embedding, cfg.dim); }).filter(Boolean);
    if (out.length !== list.length) {
      _lastEmbedError = '向量条数对不上：返回 ' + out.length + ' 条，请求 ' + list.length + ' 条';
      throw new Error(_lastEmbedError);
    }
    _lastEmbedError = '';
    return out;
  }

  function readEmbedQueryCache() {
    try {
      var raw = JSON.parse(localStorage.getItem(EMBED_QUERY_CACHE_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function saveEmbedQueryCache(list) {
    try {
      var keep = (list || []).slice(-EMBED_QUERY_CACHE_MAX);
      localStorage.setItem(EMBED_QUERY_CACHE_KEY, JSON.stringify(keep));
    } catch (e) {}
  }

  function cachedEmbeddingForText(text) {
    var norm = String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!norm) return null;
    var h = hashText(norm);
    var list = readEmbedQueryCache();
    for (var i = list.length - 1; i >= 0; i--) {
      var item = list[i];
      if (item && item.h === h && item.t === norm && Array.isArray(item.v) && item.v.length) {
        item.at = Date.now();
        return item.v;
      }
    }
    return null;
  }

  function warmQueryEmbedding(text, opts) {
    opts = opts || {};
    var cfg = embeddingConfig();
    if (!cfg.enabled) return Promise.resolve(null);
    var norm = String(text || '').replace(/\s+/g, ' ').trim();
    if (norm.length < 2) return Promise.resolve(null);
    var cached = cachedEmbeddingForText(norm);
    if (cached) return Promise.resolve(cached);
    var h = hashText(norm.toLowerCase());
    if (_embedInFlight[h]) return _embedInFlight[h];
    _embedInFlight[h] = embedTexts([norm]).then(function (vectors) {
      var v = vectors && vectors[0];
      if (!v) return null;
      var list = readEmbedQueryCache().filter(function (x) { return !(x && x.h === h && x.t === norm.toLowerCase()); });
      list.push({ h: h, t: norm.toLowerCase(), v: v, at: Date.now() });
      saveEmbedQueryCache(list);
      return v;
    }).catch(function (e) {
      if (opts.throwOnError) throw e;
      return null;
    }).then(function (v) {
      delete _embedInFlight[h];
      return v;
    });
    return _embedInFlight[h];
  }

  function ensureCardEmbedding(card) {
    if (!card || !card.id) return Promise.resolve(false);
    var cfg = embeddingConfig();
    if (!cfg.enabled) return Promise.resolve(false);
    var text = cardEmbedText(card);
    if (!text) return Promise.resolve(false);
    var h = hashText(text);
    if (Array.isArray(card.emb) && card.emb.length && card.embHash === h && card.embModel === cfg.model) {
      return Promise.resolve(true);
    }
    return embedTexts([text]).then(function (vectors) {
      var v = vectors && vectors[0];
      if (!v) return false;
      var current = store().filter(function (c) { return c && c.id === card.id; })[0];
      if (!current) return false;
      current.emb = v;
      current.embHash = h;
      current.embModel = cfg.model;
      current.embDim = v.length;
      current.embAt = Date.now();
      saveStore();
      return true;
    }).catch(function (e) {
      try { console.warn('[MemoryEngine] 记忆向量生成失败：', e && e.message ? e.message : e); } catch (x) {}
      return false;
    });
  }

  function embeddingStatus() {
    var cfg = embeddingConfig();
    var cards = store().filter(function (c) { return c && c.category === 'wechat' && (c.summary || c.content); });
    var withEmb = 0;
    var stale = 0;
    cards.forEach(function (c) {
      var text = cardEmbedText(c);
      var h = hashText(text);
      if (Array.isArray(c.emb) && c.emb.length && c.embModel === cfg.model) {
        withEmb++;
        if (c.embHash !== h) stale++;
      } else {
        stale++;
      }
    });
    return {
      enabled: cfg.enabled,
      baseUrl: cfg.baseUrl,
      model: cfg.model,
      dim: cfg.dim,
      total: cards.length,
      withEmb: withEmb,
      stale: stale,
      lastError: _lastEmbedError,
      running: _backfillRunning
    };
  }

  function saveEmbeddingConfig(patch) {
    var cfg = readConfig();
    var next = Object.assign({}, cfg.embed || {}, patch || {});
    if (patch && patch.clear) next = {};
    Object.keys(next).forEach(function (k) {
      if (next[k] === '' || next[k] === null || typeof next[k] === 'undefined') delete next[k];
    });
    cfg.embed = next;
    try { localStorage.setItem('momo_palace_config', JSON.stringify(cfg)); } catch (e) {}
    _lastEmbedError = '';
    _embedInFlight = {};
    try { if (window.refreshEmbeddingStatus) window.refreshEmbeddingStatus(); } catch (e) {}
    return embeddingConfig();
  }

  function testEmbedding() {
    var cfg = embeddingConfig();
    if (!cfg.enabled) return Promise.resolve({ ok: false, error: '还没填 Base URL / Key / 模型' });
    var started = Date.now();
    return embedTexts(['今天想你了']).then(function (vectors) {
      var v = vectors && vectors[0];
      return { ok: !!v, dims: v ? v.length : 0, ms: Date.now() - started, error: v ? '' : '没有返回向量' };
    }).catch(function (e) {
      return { ok: false, error: e && e.message ? e.message : '测试失败' };
    });
  }

  async function backfillEmbeddings(onProgress) {
    if (_backfillRunning) return { ok: false, error: '正在补算，别重复点' };
    var cfg = embeddingConfig();
    if (!cfg.enabled) return { ok: false, error: '还没配置向量模型' };
    var targets = store().filter(function (c) {
      if (!c || c.category !== 'wechat') return false;
      var text = cardEmbedText(c);
      if (!text) return false;
      var h = hashText(text);
      return !(Array.isArray(c.emb) && c.emb.length && c.embHash === h && c.embModel === cfg.model);
    });
    if (!targets.length) return { ok: true, total: 0, done: 0, failed: 0 };
    _backfillRunning = true;
    var done = 0;
    var failed = 0;
    var total = targets.length;
    try {
      for (var i = 0; i < targets.length; i += EMBED_BATCH) {
        var batch = targets.slice(i, i + EMBED_BATCH);
        var texts = batch.map(cardEmbedText);
        try {
          var vectors = await embedTexts(texts);
          batch.forEach(function (card, idx) {
            var v = vectors[idx];
            if (!v) { failed++; return; }
            var current = store().filter(function (c) { return c && c.id === card.id; })[0];
            if (!current) { failed++; return; }
            current.emb = v;
            current.embHash = hashText(cardEmbedText(current));
            current.embModel = cfg.model;
            current.embDim = v.length;
            current.embAt = Date.now();
            done++;
          });
          saveStore();
        } catch (e) {
          failed += batch.length;
        }
        if (onProgress) {
          try { onProgress({ done: done, failed: failed, total: total }); } catch (e) {}
        }
      }
      return { ok: true, total: total, done: done, failed: failed };
    } finally {
      _backfillRunning = false;
    }
  }

  function scoreCard(card, query, queryVector, ctx) {
    var layer = layerOf(card);
    var room = roomOf(card);
    var score = layer === LAYERS.core ? 80 : (layer === LAYERS.mid ? 45 : 18);
    score += ROOM_BASE_SCORE[room] || 4;
    if (card.pinned) score += 20;
    score += (parseInt(card.importance, 10) || 0) * roomImportanceWeight(room);
    var age = Date.now() - (parseInt(card.createdAt, 10) || 0);
    var days = Math.max(0, age / 86400000);
    score += roomRecencyScore(room, days);
    var terms = queryTerms(query);
    var title = String(card.title || '');
    var searchText = cardSearchText(card);
    var tags = (Array.isArray(card.tags) ? card.tags : []).join(' ');
    var cv = textVector(title + ' ' + searchText + ' ' + tags);
    var cardMood = normalizeMood(card.mood) || inferMoodFromText(searchText);
    var cardScene = normalizeScene(card.scene) || inferSceneFromText(searchText);
    // 情绪只做小加权，不压过关键词和明确追问的相关性；她低落时，低落/疲惫的旧事更容易被接住
    if (ctx && ctx.currentMood && ctx.currentMood !== '平静' && cardMood && cardMood === ctx.currentMood) {
      score += ctx.intent === 'emotion' ? 9 : 4;
    }
    if (ctx && ctx.currentScene && cardScene && cardScene === ctx.currentScene) {
      score += ctx.intent === 'emotion' ? 5 : 3;
    }
    if (ctx && ctx.currentScene && SCENE_TO_ROOM[ctx.currentScene] === room) {
      score += ctx.intent === 'emotion' ? 4 : 3;
    }
    if (ctx && ctx.intent === 'plan' && room === 'windowsill') score += 6;
    if (ctx && ctx.intent === 'emotion' && room === 'attic' && (ctx.currentMood === '低落' || ctx.currentMood === '焦虑' || ctx.currentMood === '烦躁')) score += 4;
    var boost = (ctx && ctx.intent === 'recall') ? { tag: 10, title: 6, summary: 3 } : { tag: 7, title: 4, summary: 2 };
    terms.forEach(function (t) {
      if (tags.indexOf(t) >= 0) score += boost.tag;
      else if (title.indexOf(t) >= 0) score += boost.title;
      else if (searchText.indexOf(t) >= 0) score += boost.summary;
    });
    if (query) {
      var qv = queryVector || textVector(query);
      score += cosineSimilarity(qv, cv) * 45;
    }
    if (ctx && Array.isArray(ctx.queryEmb) && Array.isArray(card.emb) && card.emb.length) {
      var embSim = cosineEmbedding(ctx.queryEmb, card.emb);
      if (embSim > 0.18) score += embSim * 30;
    }
    // 刚用过 / 最近回复刚说过的细节，闲聊时降权；她明确追问过去时不压，避免“问了你却说没这回事”
    if (ctx && ctx.intent !== 'recall') {
      if (ctx.recentHitIds && ctx.recentHitIds[card.id]) score -= 20;
      if (ctx.recentReplyVectors && ctx.recentReplyVectors.length) {
        var maxReplySim = 0;
        ctx.recentReplyVectors.forEach(function (rv) {
          var sim = cosineSimilarity(cv, rv);
          if (sim > maxReplySim) maxReplySim = sim;
        });
        if (maxReplySim > 0.38) score -= Math.min(26, maxReplySim * 30);
      }
    }
    return score;
  }

  function relevanceScore(card, query, queryVector, ctx) {
    if (!query) return 0;
    var terms = queryTerms(query);
    var title = String(card.title || '');
    var searchText = cardSearchText(card);
    var tags = (Array.isArray(card.tags) ? card.tags : []).join(' ');
    var hits = 0;
    terms.forEach(function (t) {
      if (tags.indexOf(t) >= 0 || title.indexOf(t) >= 0 || searchText.indexOf(t) >= 0) hits++;
    });
    var cv = textVector(title + ' ' + searchText + ' ' + tags);
    var cos = cosineSimilarity(queryVector || textVector(query), cv);
    var embSim = (ctx && Array.isArray(ctx.queryEmb) && Array.isArray(card.emb))
      ? cosineEmbedding(ctx.queryEmb, card.emb) : 0;
    return Math.min(1, (hits ? Math.min(0.85, hits * 0.45) : 0) + cos * 0.5 + embSim * 0.7);
  }

  // 给“为什么想起这条”一个短句：情绪/场景对上、关键词撞上、还是只是说法相近。
  function reasonForCard(card, query, ctx) {
    var bits = [];
    var searchText = cardSearchText(card);
    var cardMood = normalizeMood(card.mood) || inferMoodFromText(searchText);
    var cardScene = normalizeScene(card.scene) || inferSceneFromText(searchText);
    if (ctx && ctx.currentMood && ctx.currentMood !== '平静' && cardMood && cardMood === ctx.currentMood) {
      bits.push('情绪对上：' + cardMood);
    }
    if (ctx && ctx.currentScene && cardScene && cardScene === ctx.currentScene) {
      bits.push('场景对上：' + cardScene);
    }
    if (ctx && ctx.currentScene && SCENE_TO_ROOM[ctx.currentScene] === roomOf(card)) {
      bits.push('房间对上：' + roomLabel(card));
    }
    var title = String(card.title || '');
    var tags = (Array.isArray(card.tags) ? card.tags.join(' ') : '');
    var hits = [];
    queryTerms(query).forEach(function (t) {
      if (t && (tags.indexOf(t) >= 0 || title.indexOf(t) >= 0 || searchText.indexOf(t) >= 0)) hits.push(t);
    });
    var embSim = (ctx && Array.isArray(ctx.queryEmb) && Array.isArray(card.emb))
      ? cosineEmbedding(ctx.queryEmb, card.emb) : 0;
    if (hits.length) bits.push('关键词：' + hits.slice(0, 2).join('、'));
    else if (embSim > 0.5) bits.push('意思相近');
    else if (query) bits.push('说法相近');
    if (card.pinned) bits.push('置顶');
    else if (layerOf(card) === LAYERS.core) bits.push('核心');
    if (!bits.length) bits.push('时间 / 重要度');
    return bits.join(' · ');
  }

  // 顺着已选中的卡走一步：同事件盒、同标签、同情绪、同一段时间，最多带 2 条进来。
  function spreadFromSelected(selected, all, used, ctx, query, limit) {
    var candidates = [];
    var selectedVecs = (selected || []).filter(Boolean).map(function (c) {
      return textVector(String(c.title || '') + ' ' + cardSearchText(c) + ' ' + ((c.tags || []).join(' ')));
    });
    (selected || []).forEach(function (base) {
      if (!base) return;
      linksForCard(base, all).forEach(function (link) {
        if (!link || !link.card || used[link.card.id] || link.strength < 0.45) return;
        var linkVec = textVector(String(link.card.title || '') + ' ' + cardSearchText(link.card) + ' ' + ((link.card.tags || []).join(' ')));
        // 同一段正文换个 id 又贴一遍，就是重复；关联只带“新的那一条”。
        if (selectedVecs.some(function (sv) { return cosineSimilarity(sv, linkVec) > 0.6; })) return;
        var relevance = relevanceScore(link.card, query || '', null, ctx);
        candidates.push({
          card: link.card,
          why: link.types.join(' / '),
          score: link.strength * 80 + relevance * 12 + (parseInt(link.card.importance, 10) || 0) * 2,
          vec: linkVec
        });
      });
    });
    candidates.sort(function (a, b) { return b.score - a.score; });
    var out = [];
    var seen = {};
    var outVecs = [];
    for (var i = 0; i < candidates.length && out.length < Math.max(0, limit || 2); i++) {
      var c = candidates[i];
      if (seen[c.card.id] || used[c.card.id]) continue;
      if (outVecs.some(function (ov) { return cosineSimilarity(ov, c.vec) > 0.6; })) continue;
      seen[c.card.id] = true;
      used[c.card.id] = true;
      outVecs.push(c.vec);
      out.push(c);
    }
    return out;
  }

  function ruminationFor(all, used, ctx, query, selected) {
    if (!ctx || ctx.intent !== 'emotion') return null;
    if (!/又|还是|一直|反复|睡不着|又想起|忘不掉|总想起/.test(String(query || ''))) return null;
    if (ctx.currentMood !== '低落' && ctx.currentMood !== '焦虑' && ctx.currentMood !== '烦躁') return null;
    var selectedVecs = (selected || []).filter(Boolean).map(function (c) {
      return textVector(String(c.title || '') + ' ' + cardSearchText(c) + ' ' + ((c.tags || []).join(' ')));
    });
    var pool = (all || []).filter(function (c) {
      if (!c || !c.id || used[c.id] || roomOf(c) !== 'attic') return false;
      if (relevanceScore(c, query || '', null, ctx) < 0.2) return false;
      var cv = textVector(String(c.title || '') + ' ' + cardSearchText(c) + ' ' + ((c.tags || []).join(' ')));
      return !selectedVecs.some(function (sv) { return cosineSimilarity(sv, cv) > 0.6; });
    }).sort(function (a, b) {
      return (parseInt(b.importance, 10) || 0) - (parseInt(a.importance, 10) || 0);
    });
    if (!pool.length) return null;
    return { card: pool[0], why: '反刍：这件事又冒出来' };
  }

  function pick(pool, n, query, exclude, ctx) {
    var seen = exclude || {};
    var queryVector = query ? textVector(query) : {};
    var candidates = pool.filter(function (c) { return c && !seen[c.id]; })
      .map(function (c) {
        return {
          c: c,
          s: scoreCard(c, query, queryVector, ctx),
          r: relevanceScore(c, query, queryVector, ctx),
          v: textVector(String(c.title || '') + ' ' + cardSearchText(c) + ' ' + ((c.tags || []).join(' ')))
        };
      })
      .sort(function (a, b) { return b.s - a.s; });
    var selected = [];
    var selectedVecs = (ctx && Array.isArray(ctx.selectedVectors)) ? ctx.selectedVectors : [];
    for (var i = 0; i < candidates.length && selected.length < Math.max(0, n); i++) {
      var item = candidates[i];
      // 她明确问某件事时，不拿“完全无关但分数高”的旧片段凑数；想不起来就留空。
      // 计划类句子里，窗台上的约定可以稍微放宽门槛：她提“明天/下次/提醒”时，约定本来就该先被想到。
      var planWindow = ctx && ctx.intent === 'plan' && roomOf(item.c) === 'windowsill' && item.r >= 0.08;
      if (ctx && ctx.requireRelevance && item.r < 0.38 && !planWindow) continue;
      // 同一层里高度相似的两张卡只留一张，避免同一个旧片段换三种说法一起挤进上下文
      if (selectedVecs.some(function (sv) { return cosineSimilarity(sv, item.v) > 0.62; })) continue;
      selected.push(item.c);
      selectedVecs.push(item.v);
      seen[item.c.id] = true;
    }
    return selected;
  }

  function textOf(card, maxChars, mode, query, forceFull, opts) {
    opts = opts || {};
    var summary = String(card.summary || card.content || '').trim();
    if (mode === 'rp') summary = sanitizeRpMemoryText(summary);
    if (!summary) return '';
    var display = summary;
    var redFacets = opts.redline ? redlineFacetsOf(card) : [];
    if (opts.redline) {
      if (redFacets.length) display = redFacets.slice(0, 2).map(function (f) { return f.voice; }).join('；');
    } else {
      var facet = bestFacetFor(card, query, forceFull, true);
      if (facet && facet.voice) {
        var context = contextSentenceFor(card, facet, query);
        display = facet.voice + (context ? '；' + context : '');
      }
    }
    if (mode === 'rp') display = sanitizeRpMemoryText(display);
    display = display.replace(/\s+/g, ' ').trim();
    if (!display) return '';
    var max = maxChars || 260;
    if (display.length > max) display = display.slice(0, max) + '…';
    var date = card.dateStr ? ('（' + card.dateStr + '）') : '';
    var tags = (Array.isArray(card.tags) && card.tags.length) ? card.tags.slice(0, 6) : [];
    if (opts.redline && redFacets.length) {
      tags = [];
      redFacets.slice(0, 2).forEach(function (f) { tags = tags.concat(f.anchors || []); });
      tags = Array.from(new Set(tags)).slice(0, 4);
    } else if (!opts.redline) {
      var facetForTags = bestFacetFor(card, query, forceFull, true);
      if (facetForTags && facetForTags.anchors && facetForTags.anchors.length) tags = facetForTags.anchors.slice(0, 4);
    }
    if (mode === 'rp') tags = tags.filter(function (t) { return !AI_SELF_RE.test(String(t || '')); });
    var tagText = tags.length ? (' [' + tags.join(' / ') + ']') : '';
    return '- ' + display + date + tagText;
  }

  function section(title, cards, maxChars, mode, query, forceFull, opts) {
    if (!cards || !cards.length) return '';
    var lines = cards.map(function (c) {
      var text = textOf(c, maxChars, mode, query, forceFull, opts);
      if (!text) return '';
      var owner = c.ownerCharName ? ('·' + c.ownerCharName + '的片段') : '';
      return text + owner;
    }).filter(Boolean);
    if (!lines.length) return '';
    return '【' + title + '】\n' + lines.join('\n');
  }

  function redlineCardsFor(scope, targetId) {
    return cardsFor(scope, targetId).filter(function (c) {
      if (!c || c.ownerCharId) return false;
      var imp = parseInt(c.importance, 10) || 0;
      if (imp < 3 && !c.pinned) return false;
      if (redlineFacetsOf(c).length) return true;
      var text = String(c.summary || c.content || '') + ' ' + (Array.isArray(c.tags) ? c.tags.join(' ') : '');
      return REDLINE_TEXT_RE.test(text);
    }).sort(function (a, b) {
      return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
        ((parseInt(b.importance, 10) || 0) - (parseInt(a.importance, 10) || 0)) ||
        ((parseInt(b.createdAt, 10) || 0) - (parseInt(a.createdAt, 10) || 0));
    }).slice(0, 5);
  }

  function recall(scope, targetId, opts) {
    opts = opts || {};
    var all = cardsFor(scope, targetId);
    if (opts.mode === 'rp') {
      all = all.filter(function (c) {
        return !!sanitizeRpMemoryText(String(c.summary || c.content || '')).trim();
      });
    }
    var intent = opts.intent || classifyIntent(opts.intentQuery || opts.query || '');
    // 只有“追问过去”才把上一轮也带进检索，帮“那次/那个”找指代；其他场景用当前这句，避免上一轮的话题污染
    var rawQuery = intent === 'recall' ? (opts.query || '') : (opts.intentQuery || opts.query || '');
    var query = cleanSearchQuery(rawQuery, intent);
    var speakerId = opts.speakerId || '';
    var totalCap = Math.max(1, parseInt(opts.limit, 10) || 7);
    var budget = budgetFor(scope, intent, totalCap);
    var total = Math.min(totalCap, budget.total);
    var ctx = {
      intent: intent,
      requireRelevance: intent === 'recall' || intent === 'correct' || intent === 'plan' || intent === 'emotion',
      recentHitIds: recentHitIdsFor(scope, targetId),
      recentReplyVectors: recentReplyVectorsFor(scope, targetId),
      selectedVectors: [],
      currentMood: currentMoodOf(opts.query || opts.intentQuery || ''),
      currentScene: currentSceneOf(opts.query || opts.intentQuery || ''),
      queryEmb: (opts.intentQuery && cachedEmbeddingForText(opts.intentQuery)) ||
        cachedEmbeddingForText(query) || cachedEmbeddingForText(rawQuery) || null
    };
    if (!ctx.queryEmb && query) {
      try { warmQueryEmbedding(opts.intentQuery || query); } catch (e) {}
    }
    var used = {};
    var redlines = redlineCardsFor(scope, targetId);
    // 红线卡只独占“整张卡都只有红线钩子”的情况；一张卡里既有规则又有事件时，
    // 事件仍要能被正常场景取到，不能因为一条规则把整张卡藏起来。
    redlines.forEach(function (c) {
      var active = facetsOfCard(c).filter(function (f) { return f.status !== 'superseded'; });
      if (!active.length) { used[c.id] = true; return; }
      var nonRedline = active.filter(function (f) { return !isRedlineFacet(f); });
      if (!nonRedline.length) used[c.id] = true;
    });
    var chronicle = all.filter(function (c) { return !c.ownerCharId; });
    var corePool = chronicle.filter(function (c) { return layerOf(c) === LAYERS.core; });
    var midPool = chronicle.filter(function (c) { return layerOf(c) === LAYERS.mid; });
    var shortPool = chronicle.filter(function (c) { return layerOf(c) === LAYERS.short; });

    var core = pick(corePool, Math.min(budget.core, total), query, used, ctx);
    // 情绪句只对“核心”做相关性门槛，近期/中期仍允许靠当下的情绪和场景进来；
    // 否则一句“今天好累”会因为措辞对不上标签而什么都想不起来。
    var softCtx = Object.assign({}, ctx, { requireRelevance: intent === 'emotion' ? false : ctx.requireRelevance });
    var mid = pick(midPool, Math.min(budget.mid, total - core.length), query, used, softCtx);
    var shortN = Math.max(0, Math.min(budget.short, total - core.length - mid.length - (speakerId ? budget.member : 0)));
    var short = pick(shortPool, shortN, query, used, softCtx);
    var member = [];
    if (scope === 'group' && speakerId) {
      var memberPool = all.filter(function (c) { return c.ownerCharId === speakerId; });
      member = pick(memberPool, Math.min(budget.member, total - core.length - mid.length - short.length), query, used, softCtx);
    }
    var reasons = {};
    [].concat(core, mid, short, member).forEach(function (c) {
      if (c && c.id) reasons[c.id] = reasonForCard(c, query, ctx);
    });
    var linkedItems = [];
    if (intent === 'recall' || intent === 'emotion' || intent === 'plan') {
      linkedItems = spreadFromSelected([].concat(core, mid, short, member), all, used, ctx, query, 2);
      var rumination = ruminationFor(all, used, ctx, query, [].concat(core, mid, short, member));
      if (rumination) linkedItems.push(rumination);
      linkedItems = linkedItems.slice(0, 3);
    }
    var linked = linkedItems.map(function (item) { return item.card; });
    linkedItems.forEach(function (item) {
      if (item && item.card && item.card.id) reasons[item.card.id] = '关联：' + item.why;
    });
    return { chronicle: { core: core, mid: mid, short: short }, member: member, pen: penCardsFor(scope, targetId), redlines: redlines, linked: linked, all: all, intent: intent, query: query, reasons: reasons };
  }

  function buildText(scope, targetId, opts) {
    opts = opts || {};
    var mode = opts.mode === 'rp' ? 'rp' : 'ai';
    var intent = opts.intent || classifyIntent(opts.intentQuery || opts.query || '');
    var r = recall(scope, targetId, Object.assign({}, opts, { intent: intent }));
    var sections = [];
    sections.push(section('亲笔记录 · 用户亲手写下的重要设定（最高优先级）', r.pen, 320, mode, r.query, true));
    sections.push(section('不能忘的底线 · 只约束你的做法，不要主动复述', r.redlines, 280, mode, '', true, { redline: true }));
    var longProfile = null;
    try { longProfile = longProfileFor(scope, targetId); } catch (e) {}
    var doorplateText = '';
    try { doorplateText = longProfileDoorplateText(longProfile); } catch (e) {}
    if (doorplateText) {
      sections.push('【长期底色 · 每轮都在 · 不是本轮临时召回】\n' + doorplateText);
    }
    var queryTermCount = queryTerms(r.query).length;
    // 关系底色/偏好雷区/约定承诺已经放进每轮常驻门牌；
    // 这里只补“重要经历”和“现在进行时”，避免同一段档案在提示词里出现两次。
    var profileKeys = scope === 'group'
      ? ['events', 'current']
      : (intent === 'recall' && !queryTermCount
          ? ['events', 'current']
          : (intent === 'plan' && !queryTermCount ? ['current'] : []));
    var longText = profileKeys.length
      ? longProfileTextSections(longProfile, profileKeys, intent === 'recall' ? 420 : 320, r.query)
      : '';
    if (longText) sections.push('【长期档案 · 大总结（只取和当前场景有关的部分，不是新卡片）】\n' + longText);
    if (scope === 'group') {
      sections.push(section('群视角编年史 · 核心', r.chronicle.core, 300, mode, r.query));
      sections.push(section('群视角编年史 · 中期', r.chronicle.mid, 240, mode, r.query));
      sections.push(section('群视角编年史 · 近期', r.chronicle.short, 220, mode, r.query));
      if (opts.speakerId) sections.push(section('只属于' + charName(opts.speakerId) + '的片段', r.member, 200, mode, r.query));
    } else {
      sections.push(section('核心印记 · 我一直认定的事', r.chronicle.core, 320, mode, r.query));
      sections.push(section('中期记忆 · 这段时间的模式', r.chronicle.mid, 260, mode, r.query));
      sections.push(section('短期片段 · 最近发生的事', r.chronicle.short, 220, mode, r.query));
    }
    if (r.linked && r.linked.length) {
      sections.push(section('联想链 · 顺着刚才的线索想到', r.linked, 180, mode, r.query));
    }
    var body = sections.filter(Boolean).join('\n\n');
    if (!body) {
      return '【记忆引擎 v3 · 当前场景：' + intentLabel(intent) + '】\n' +
        '这一轮没有和当前话头直接相关的旧记忆；不要为了显得记得就硬翻旧事，想不起来就说想不起来。';
    }
    if (opts.trackHits === true) {
      rememberHits(scope, targetId, []
        .concat(r.chronicle.core, r.chronicle.mid, r.chronicle.short, r.member, r.linked)
        .filter(Boolean), r.reasons);
    }
    var intentRule = {
      recall: '- 她正在追问过去：先直接回答“记得/不记得”，再给 1 个具体细节；不要用“我们经历了很多”糊过去。',
      emotion: '- 她正在情绪里：先接住此刻，最多带 1 个和当下有关的旧细节；不要为了证明你记得她而翻旧账。',
      correct: '- 她在纠正你：以她这次说的为准，旧记忆让位；不要嘴硬，也不要用另一段记忆掩盖。',
      plan: '- 她在说接下来的安排：相关约定/偏好只当提醒，最多带 1 个；不要抢着替她安排。',
      casual: '- 日常闲聊：先回当下，最多自然带 1 个细节；不要每轮都主动回忆。'
    }[intent] || '';
    return '【记忆引擎 v3 · 以下只属于当前对象，不要串到别人 · 当前场景：' + intentLabel(intent) + '】\n' + body +
      '\n\n【记忆使用规则 v3】\n' +
      (intentRule ? intentRule + '\n' : '') +
      '- 她当前这句话是第一位；记忆、角色卡、世界书冲突时，以她这次说的为准。\n' +
      '- 底线和雷区只用来约束你的做法，不要主动复述“你上次说过……”来表功。\n' +
      '- 她难过时不要用“我在/我陪着你/我一直在/我哪都不去/你有我/别难过/会好的/抱抱你”这类空泛保证；先接住她刚说的具体内容，再最多带 1 个具体旧细节。\n' +
      '- 记忆只用来接这句话，不是用来表演“我记得”；宁可少说，不要硬塞。\n' +
      '- 最近 6 条回复里已经说过的具体细节，不要换个说法再说；除非她明确追问同一件事。\n' +
      '- 长期档案是关系的底色；具体细节以亲笔、核心和近期记忆为准，冲突时以她这次说的为准。\n' +
      '- 【长期底色】每轮都在，只用来定称呼、语气和边界；不要主动复述“你上次说过……”来表功，具体细节以当前这句话和实际记忆为准。\n' +
      '- 想不起来就说想不起来，绝不用模糊记忆编造具体事实；不确定是不是发生过，就不要说成发生过。\n' +
      '- 群聊里只把“群视角编年史”当公共经历；标了“只属于某人的片段”的，只有对应成员自己知道。';
  }

  function getHistoryForChar(charId) {
    if (window.getChatHistoryForChar) {
      try { return window.getChatHistoryForChar(charId) || []; } catch (e) {}
    }
    try { return (appData.chatHistory || []); } catch (e) { return []; }
  }

  function saveChatHistoryAfterSummary() {
    try { if (window.saveChatHistoryNow) window.saveChatHistoryNow(); } catch (e) {}
  }

  function memoryApiConfig() {
    if (window.ApiPresets && typeof window.ApiPresets.resolve === 'function') {
      var routed = window.ApiPresets.resolve('memory');
      if (routed && (routed.baseUrl || routed.apiKey)) {
        return {
          baseUrl: routed.baseUrl || 'https://api.deepseek.com/v1',
          apiKey: routed.apiKey || '',
          model: routed.model || 'deepseek-chat'
        };
      }
    }
    var fallback = window.appData || appData || {};
    return {
      baseUrl: fallback.apiBase || 'https://api.deepseek.com/v1',
      apiKey: fallback.apiKey || '',
      model: fallback.model || 'deepseek-chat'
    };
  }

  function stripModelFence(raw) {
    return String(raw || '').replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  }

  function parseFacetArray(obj, memory, keywords, importance) {
    var hasFacets = !!(obj && Object.prototype.hasOwnProperty.call(obj, 'facets'));
    var raw = obj && obj.facets;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch (e) { raw = []; }
    }
    var list = [];
    if (Array.isArray(raw)) {
      list = raw.map(function (f) {
        return normalizeFacet(f, { importance: importance });
      }).filter(Boolean).slice(0, MAX_FACETS_PER_CARD);
    } else if (raw && typeof raw === 'object') {
      var single = normalizeFacet(raw, { importance: importance });
      if (single) list = [single];
    }
    // 兼容旧模型/旧提示词：只有达到“值得记住”的正文才降级成一个钩子；
    // 普通闲聊（importance 1-2）允许没有钩子，不要为了每张卡都有索引而硬造。
    if (!list.length && !hasFacets && memory && (parseInt(importance, 10) || 0) >= 3) {
      list = [normalizeFacet({
        kind: 'event',
        voice: memory,
        anchors: keywords,
        level: (parseInt(importance, 10) || 0) >= 4 ? 'core' : 'soft'
      }, { importance: importance })].filter(Boolean);
    }
    return list;
  }

  function parseMemoryResult(raw) {
    var text = stripModelFence(raw);
    var obj = null;
    var start = text.indexOf('{');
    var end = text.lastIndexOf('}');
    var jsonText = (start >= 0 && end > start) ? text.slice(start, end + 1) : '';
    if (jsonText) {
      try { obj = JSON.parse(jsonText); } catch (e) {}
    }
    if (!obj) {
      try { obj = JSON.parse(text); } catch (e) {}
    }

    var memory = '';
    if (obj && obj.memory !== undefined && obj.memory !== null) {
      if (Array.isArray(obj.memory)) {
        memory = obj.memory.map(function (s) { return String(s || '').trim(); }).filter(Boolean).join('\n');
      } else {
        memory = String(obj.memory).trim();
      }
    }
    // 兼容 JSON 整体被截断、但 memory 字符串本身已经完整的情况
    if (!memory) {
      var complete = text.match(/"memory"\s*:\s*"((?:\\.|[^"\\])*)"/);
      if (complete) memory = complete[1];
    }
    if (!memory) {
      // 纯文本总结可以接受；但 JSON 残片绝不能当总结落库
      if (/\{[\s\S]*"memory"\s*:/.test(text) || (start >= 0 && end > start)) {
        throw new Error('记忆总结 JSON 不完整');
      }
      memory = text;
    }
    memory = memory
      .replace(/\\n/g, '\n')
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\')
      .trim();
    memory = memory.replace(/^(?:\s*["“])|(?:["”]\s*)$/g, '').trim();
    if (!memory) throw new Error('记忆总结为空');

    var keywords = [];
    if (obj && Array.isArray(obj.keywords)) {
      keywords = obj.keywords.map(function (s) { return String(s || '').trim(); }).filter(Boolean);
    } else if (obj && typeof obj.keywords === 'string') {
      keywords = obj.keywords.split(/[,，、\s]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    }
    var importance = obj && obj.importance !== undefined ? parseInt(obj.importance, 10) : 2;
    if (!(importance >= 1 && importance <= 5)) importance = 2;
    var facets = parseFacetArray(obj, memory, keywords, importance);
    // keywords 给旧检索兜底；钩子锚点必须有，合并后更不容易漏
    var facetTerms = [];
    facets.forEach(function (f) { facetTerms = facetTerms.concat(f.anchors || []); });
    keywords = Array.from(new Set(keywords.concat(facetTerms))).slice(0, 8);
    var mood = normalizeMood(obj && obj.mood) || inferMoodFromText(memory);
    var scene = normalizeScene(obj && obj.scene) || inferSceneFromText(memory);
    return { memory: memory, keywords: keywords, importance: importance, facets: facets, mood: mood, scene: scene };
  }

  async function callMemoryModel(charNameValue, conversationText, pending) {
    var api = memoryApiConfig();
    if (!api.apiKey) throw new Error('缺少 API Key');
    var base = String(api.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
    if (!/\/chat\/completions$/.test(base)) base += '/chat/completions';
    var sys = '你是角色「' + charNameValue + '」自己的记忆引擎，不是旁白，也不是聊天记录管理员。' +
      '请只用第一人称「我」记录这段私聊里对角色有意义的事，保留具体动作、物件、约定、情绪变化。' +
      '记忆卡是一张，不是多张；卡片内部可以有几个“钩子”，钩子只负责以后被找到，不替代正文。' +
      '一条记忆只记一个具体场景，不要写“我们聊了很多”“关系更近了”“今天很开心”这种空话。' +
      '不要写分析、不要写“用户说/角色说”的第三人称报告，不要堆砌空泛形容词。' +
      '钩子也必须是「我」的口吻，保留我自己的判断，不要改写成“用户偏好：……”这种报告。';
    var user = '以下是最近 ' + pending + ' 条私聊记录。\n\n' + conversationText +
      '\n\n只输出一个完整 JSON 对象，不要解释、不要代码块、不要前后缀：' +
      '{"memory":"3到5句第一人称短记忆，每句不超过45字","facets":[{"kind":"事件|偏好|规则|立场|印象","voice":"第一人称短句，不超过45字","anchors":["2到5个具体名词或动作"],"level":"不能忘|可以淡","evidence":"她的原话，最多30字"}],"keywords":["4到8个具体名词或动作"],"mood":"开心|低落|疲惫|烦躁|焦虑|亲密|平静","scene":"日常|关系|工作|学习|生活|约定|冲突|情绪","importance":1到5的整数}' +
      '\nmemory 是这张卡的第一人称正文，保留我的看法、语气和结论，不要复制她的原话。' +
      '\n每条记忆至少有一个具体抓手：时间、地点、物件、动作、她的原话或约定；没有具体细节的句子不要写。' +
      '\nmood 只填：开心、低落、疲惫、烦躁、焦虑、亲密、平静；按这段里我的主要情绪，不要写“复杂/说不清”。' +
      '\nscene 只填：日常、关系、工作、学习、生活、约定、冲突、情绪；按这段主要发生在什么场景，不要每张都填“日常”。' +
      '\nfacets 是卡内部的 0 到 4 个钩子，不是多张卡；一条钩子只记一个意思，出现“而且/还有/另外”就拆开。' +
      '\nkind 只填：事件、偏好、规则、立场、印象。规则=以后不能怎么做；偏好=她喜欢/不喜欢什么；立场=我自己的明确看法；印象=我目前觉得她是个怎样的人。' +
      '\nlevel 只填：不能忘、可以淡。她明确说“不喜欢/不要/不能/别再”的进“不能忘”；一次性的小事进“可以淡”；印象必须带条件，写成“我目前觉得……至少在她……的时候”。' +
      '\nanchors 写她以后可能用来提起这件事的词，包括同义词、地点、物件、动作，不要写“日常”“聊天”“感情”这种泛词。' +
      '\nevidence 只摘她原话里最具体的一小段，不要改写；没有原话就留空字符串。' +
      '\n如果这段没有具体钩子，facets 输出空数组 []，不要为了凑数硬写。' +
      '\n如果只是闲聊、接梗、重复吐槽或没有新信息的日常，memory 写 1-2 句就好，facets 输出 []，importance 填 1-2；不要为了显得记得就硬找钩子。' +
      '\nkeywords 写她以后可能用来提起这件事的词，包括同义词、地点、物件、动作，不要写“日常”“聊天”“感情”这种泛词。' +
      '\nimportance 只能是 1-5 的整数：5=关系定义/承诺/禁忌/长期重要，4=重要约定/长期偏好/重大事件，3=值得记住的日常，2=普通日常，1=闲聊。' +
      '\nmemory 必须是字符串，不能是数组；JSON 必须完整闭合。';

    var lastErr = null;
    for (var attempt = 0; attempt < 2; attempt++) {
      var strictHint = attempt ? '\n上次输出不是完整可解析的 JSON。这次务必只输出一个完整 JSON 对象，memory 只写完整句子，facets 只写数组，不要代码块、不要解释。' : '';
      var resp = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + api.apiKey },
        body: JSON.stringify({
          model: api.model,
          messages: [{ role: 'system', content: sys + strictHint }, { role: 'user', content: user }],
          temperature: attempt ? 0.2 : 0.5,
          max_tokens: attempt ? 1200 : 1100
        }),
        momoScope: 'story'
      });
      if (!resp.ok) throw new Error('记忆总结接口异常: ' + (await resp.text()).slice(0, 80));
      var data = await resp.json();
      var choice = (data.choices || [])[0] || {};
      var raw = (choice.message || {}).content || '';
      if (choice.finish_reason === 'length' && attempt === 0) {
        lastErr = new Error('记忆总结被截断');
        continue;
      }
      try {
        return parseMemoryResult(raw);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('记忆总结解析失败');
  }

  function midEveryFor(scope, targetId) {
    var cfg = readConfig();
    var rec = (cfg.wechatTargets || {})[targetKey(scope, targetId)] || {};
    return Math.max(3, Math.min(8, parseInt(rec.midEvery, 10) || parseInt(cfg.midEvery, 10) || 4));
  }

  function parseLongProfileResult(raw) {
    var text = stripModelFence(raw);
    var start = text.indexOf('{');
    var end = text.lastIndexOf('}');
    var jsonText = (start >= 0 && end > start) ? text.slice(start, end + 1) : '';
    var obj = null;
    if (jsonText) {
      try { obj = JSON.parse(jsonText); } catch (e) {}
    }
    if (!obj) throw new Error('长期档案 JSON 解析失败');
    var sections = {};
    var hasValue = false;
    LONG_PROFILE_SECTIONS.forEach(function (sec) {
      var value = obj[sec.key];
      if (Array.isArray(value)) value = value.join('；');
      var clean = trimProfileText(value, LONG_PROFILE_SECTION_MAX);
      if (clean) {
        sections[sec.key] = clean;
        hasValue = true;
      }
    });
    if (!hasValue) throw new Error('长期档案为空');
    return sections;
  }

  async function callLongProfileModel(scope, targetId, cards, previous) {
    var api = memoryApiConfig();
    if (!api.apiKey) throw new Error('缺少 API Key');
    var base = String(api.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
    if (!/\/chat\/completions$/.test(base)) base += '/chat/completions';
    var cname = profileTargetName(scope, targetId, cards);
    var sys = '你是角色「' + cname + '」自己的长期档案整理官，不是旁白，也不是聊天记录管理员。' +
      '你的任务是把已经沉淀的核心/中期记忆压缩成一份固定结构的长期档案，只保留对这段关系仍然有效的底色、事件、约定、偏好和当前进展。' +
      '不要写新剧情，不要编造素材里没有的事实，不要写分析报告，不要使用第三人称。';
    var material = (cards || []).map(function (c, i) {
      return '### 记忆 ' + (i + 1) + '（' + (layerOf(c) === LAYERS.core ? '核心' : (layerOf(c) === LAYERS.mid ? '中期' : '近期')) + '）\n' +
        String(c.summary || c.content || '').trim() +
        '\n关键词：' + ((c.tags || []).join('、') || '无');
    }).join('\n\n');
    var oldText = longProfileText(previous, LONG_PROFILE_TEXT_MAX);
    var user = '角色：' + cname + '\n用户：' + meName() + '\n\n' +
      (oldText ? '旧长期档案（只作为连续性参考；和新素材冲突时以新素材为准）：\n' + oldText + '\n\n' : '') +
      '以下是已经沉淀的记忆素材：\n\n' + material +
      '\n\n请重写成一份固定 5 格的长期档案，不要新增卡片。只输出一个完整 JSON 对象，不要解释、不要代码块、不要前后缀：' +
      '{"bond":"关系底色","events":"重要经历","promises":"约定与承诺","preferences":"偏好与雷区","current":"现在进行时"}' +
      '\n每一格 1 到 2 句第一人称短句，最多 90 字；没有内容就写一句诚实的“暂时没有明确记录”，不要编造。' +
      '\nJSON 必须完整闭合。';
    var resp = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + api.apiKey },
      body: JSON.stringify({
        model: api.model,
        messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
        temperature: 0.3,
        max_tokens: 700
      }),
      momoScope: 'story'
    });
    if (!resp.ok) throw new Error('长期档案接口异常: ' + (await resp.text()).slice(0, 80));
    var data = await resp.json();
    var choice = (data.choices || [])[0] || {};
    var raw = (choice.message || {}).content || '';
    if (choice.finish_reason === 'length') throw new Error('长期档案被截断');
    return parseLongProfileResult(raw);
  }

  async function callMemoryMergeModel(charNameValue, shortCards, opts) {
    opts = opts || {};
    var api = memoryApiConfig();
    if (!api.apiKey) throw new Error('缺少 API Key');
    var base = String(api.baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
    if (!/\/chat\/completions$/.test(base)) base += '/chat/completions';
    var sourceLabel = String(opts.sourceLabel || '短期记忆');
    var targetLabel = String(opts.targetLabel || '中期记忆');
    var memoryRule = String(opts.memoryRule || '180到320字的第一人称中期记忆，保留具体事件与约定');
    var sys = '你是角色「' + charNameValue + '」自己的记忆整理官，不是旁白。' +
      '把几段' + sourceLabel + '融成一段更稳定的' + targetLabel + '，只保留具体事件、约定、关系变化和反复出现的偏好。' +
      '合成后仍然是一张第一人称卡，卡内部留几个能被找到的钩子；不要拆成多张卡。' +
      '旧卡片里的原话会保留下来，你只负责提炼，不要写分析、不要写第三人称报告、不要堆砌空泛形容词。';
    var user = '以下是同一段关系里连续的' + sourceLabel + '分卷：\n\n' +
      shortCards.map(function (c, i) {
        return '### ' + sourceLabel + ' ' + (i + 1) + '（' + (c.dateStr || '') + '）\n' +
          String(c.summary || c.content || '') + '\n关键词：' + ((c.tags || []).join('、') || '无') +
          (Array.isArray(c.facets) && c.facets.length
            ? '\n内部钩子：' + c.facets.map(function (f) { return String(f.voice || ''); }).join(' / ')
            : '');
      }).join('\n\n') +
      '\n\n只输出一个完整 JSON 对象，不要解释、不要代码块、不要前后缀：' +
      '{"memory":"' + memoryRule + '","facets":[{"kind":"事件|偏好|规则|立场|印象","voice":"第一人称短句，不超过45字","anchors":["2到5个具体名词或动作"],"level":"不能忘|可以淡","evidence":"她的原话，最多30字"}],"keywords":["5到8个具体名词或动作"],"mood":"开心|低落|疲惫|烦躁|焦虑|亲密|平静","scene":"日常|关系|工作|学习|生活|约定|冲突|情绪","importance":3到4的整数}' +
      '\nfacets 是这张卡的 0 到 4 个内部钩子，不是多张卡；旧钩子重复的合并，冲突的以更新的一段为准。' +
      '\nmood 只填：开心、低落、疲惫、烦躁、焦虑、亲密、平静；scene 只填：日常、关系、工作、学习、生活、约定、冲突、情绪。' +
      '\nmemory 必须是字符串，不能是数组；JSON 必须完整闭合。';
    var resp = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + api.apiKey },
      body: JSON.stringify({
        model: api.model,
        messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
        temperature: 0.3,
        max_tokens: opts.maxTokens || 1100
      }),
      momoScope: 'story'
    });
    if (!resp.ok) throw new Error(targetLabel + '合并接口异常: ' + (await resp.text()).slice(0, 80));
    var data = await resp.json();
    var choice = (data.choices || [])[0] || {};
    var raw = (choice.message || {}).content || '';
    if (choice.finish_reason === 'length') throw new Error(targetLabel + '合并被截断');
    return parseMemoryResult(raw);
  }

  var midRunning = {};
  var deepRunning = {};

  async function maybeConsolidateMid(scope, targetId, opts) {
    opts = opts || {};
    if (!targetId) return null;
    // 先只做单聊：群聊的名字/视角不同，等单聊稳定后再接群聊
    if (scope !== 'single') return null;
    var cfg = readConfig();
    if (!opts.force && cfg.autoMid === false) return null;
    var key = targetKey(scope, targetId);
    if (midRunning[key]) return null;
    var all = cardsFor(scope, targetId);
    var shorts = all.filter(function (c) {
      return layerOf(c) === LAYERS.short && !c.consolidatedInto;
    }).sort(function (a, b) {
      return (parseInt(a.createdAt, 10) || 0) - (parseInt(b.createdAt, 10) || 0);
    });
    var every = midEveryFor(scope, targetId);
    if (shorts.length < every) return null;
    var picked = shorts.slice(0, every);
    midRunning[key] = true;
    try {
      var result = await callMemoryMergeModel(charName(targetId), picked);
      var cards = store();
      var sameLayer = cards.filter(function (c) {
        return c && c.category === 'wechat' && (c.chatScope || 'single') === scope &&
          String(c.targetId || '') === String(targetId || '') && layerOf(c) === LAYERS.mid;
      }).length;
      var now = new Date();
      var dateStr = now.getFullYear() + '/' + (now.getMonth() + 1) + '/' + now.getDate() + ' ' +
        String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      var startIdx = Math.min.apply(null, picked.map(function (c) { return parseInt(c.startIdx, 10) || 0; }));
      var endIdx = Math.max.apply(null, picked.map(function (c) { return parseInt(c.endIdx, 10) || 0; }));
      var mid = {
        id: 'mem_mid_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        category: 'wechat',
        chatScope: scope,
        targetId: targetId,
        targetName: charName(targetId),
        level: 1,
        layer: LAYERS.mid,
        pinned: false,
        title: '中期总结 ' + (sameLayer + 1),
        dateStr: dateStr,
        summary: result.memory,
        facets: result.facets || [],
        mood: result.mood || inferMoodFromText(result.memory),
        scene: result.scene || inferSceneFromText(result.memory),
        tags: result.keywords.length ? result.keywords : ['自动中期', '私聊'],
        importance: Math.max(3, parseInt(result.importance, 10) || 3),
        awareness: inferMemoryAwareness(result.memory),
        source: 'auto-mid',
        ownerCharId: '',
        sourceCardIds: picked.map(function (c) { return c.id; }),
        sourceCardCount: picked.length,
        compression: 1,
        msgRangeStr: '压缩 ' + picked.map(function (c) { return c.title; }).join(' / ') +
          ' · 消息 ' + (startIdx + 1) + '-' + endIdx,
        createdAt: Date.now()
      };
      cards.unshift(mid);
      normalizeCard(mid);
      archiveEvidenceFromCard(mid);
      // 压缩只新增一张中期卡；原始短期卡留在 store 里，标上 consolidatedInto。
      // 它们不再单独召回，但记忆宫殿可以展开看原文，不删她的旧历史。
      var pickedIds = picked.map(function (c) { return c.id; });
      var consolidatedAt = Date.now();
      cards.forEach(function (c) {
        if (!c || pickedIds.indexOf(c.id) < 0) return;
        c.consolidatedInto = mid.id;
        c.consolidatedAt = consolidatedAt;
        c.consolidationLevel = 1;
        c.status = 'active';
      });
      saveStore();
      setTargetState(scope, targetId, { lastMidAt: Date.now() });
      try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
      // 中期卡够多时，再往上压一层深层总结；同样保留中期原文。
      try { await maybeConsolidateDeep(scope, targetId, { force: opts.force }); } catch (e) {
        console.warn('[MemoryEngine] 深层压缩失败：', e && e.message ? e.message : e);
      }
      return mid;
    } finally {
      delete midRunning[key];
    }
  }

  // 第二层压缩：把几条低重要度的中期总结再压成一条深层总结。
  // 原文同样不删，只标 consolidatedInto；重要卡、候选核心、红线卡不参与，直接留给本子。
  async function maybeConsolidateDeep(scope, targetId, opts) {
    opts = opts || {};
    if (!targetId || scope !== 'single') return null;
    var cfg = readConfig();
    if (!opts.force && cfg.autoMid === false) return null;
    var key = targetKey(scope, targetId);
    if (deepRunning[key]) return null;
    var all = cardsFor(scope, targetId);
    var mids = all.filter(function (c) {
      if (!c || layerOf(c) !== LAYERS.mid) return false;
      if (c.deep || c.pinned || c.coreCandidate) return false;
      if (redlineFacetsOf(c).length) return false;
      if ((parseInt(c.importance, 10) || 0) >= 4) return false;
      return !String(c.summary || c.content || '').trim() ? false : true;
    }).sort(function (a, b) {
      return (parseInt(a.createdAt, 10) || 0) - (parseInt(b.createdAt, 10) || 0);
    });
    if (mids.length < MID_DEEP_EVERY) return null;
    var picked = mids.slice(0, MID_DEEP_EVERY);
    deepRunning[key] = true;
    try {
      var result = await callMemoryMergeModel(charName(targetId), picked, {
        sourceLabel: '中期总结',
        targetLabel: '深层总结',
        memoryRule: '260到420字的第一人称深层总结，保留具体事件、约定、关系变化和反复出现的偏好；重复的日常压成一句',
        maxTokens: 1300
      });
      var cards = store();
      var sameDeep = cards.filter(function (c) {
        return c && c.category === 'wechat' && (c.chatScope || 'single') === scope &&
          String(c.targetId || '') === String(targetId || '') && c.deep;
      }).length;
      var now = new Date();
      var dateStr = now.getFullYear() + '/' + (now.getMonth() + 1) + '/' + now.getDate() + ' ' +
        String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      var deep = {
        id: 'mem_deep_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        category: 'wechat',
        chatScope: scope,
        targetId: targetId,
        targetName: charName(targetId),
        level: 2,
        layer: LAYERS.mid,
        deep: true,
        deepLevel: 1,
        pinned: false,
        title: '深层总结 ' + (sameDeep + 1),
        dateStr: dateStr,
        summary: result.memory,
        facets: result.facets || [],
        mood: result.mood || inferMoodFromText(result.memory),
        scene: result.scene || inferSceneFromText(result.memory),
        tags: (result.keywords && result.keywords.length ? result.keywords : ['自动深层', '私聊']).slice(0, 12),
        importance: 3,
        awareness: inferMemoryAwareness(result.memory),
        source: 'auto-deep',
        ownerCharId: '',
        sourceCardIds: picked.map(function (c) { return c.id; }),
        sourceCardCount: picked.length,
        compression: 2,
        msgRangeStr: '深层压缩 · 合并 ' + picked.length + ' 条中期总结',
        createdAt: Date.now()
      };
      cards.unshift(deep);
      normalizeCard(deep);
      archiveEvidenceFromCard(deep);
      var pickedIds = picked.map(function (c) { return c.id; });
      var consolidatedAt = Date.now();
      cards.forEach(function (c) {
        if (!c || pickedIds.indexOf(c.id) < 0) return;
        c.consolidatedInto = deep.id;
        c.consolidatedAt = consolidatedAt;
        c.consolidationLevel = 2;
        c.status = 'active';
      });
      saveStore();
      setTargetState(scope, targetId, { lastDeepAt: Date.now() });
      try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
      return deep;
    } finally {
      delete deepRunning[key];
    }
  }

  function isBrokenMemoryCard(card) {
    if (!card || card.category !== 'wechat') return false;
    var text = String(card.summary || card.content || '').trim();
    return /^\s*(?:\{|```)/.test(text) && /"?memory"?\s*:/.test(text);
  }

  async function repairBrokenCards(scope, targetId, opts) {
    opts = opts || {};
    if (!targetId || scope !== 'single') return { repaired: 0, failed: 0, total: 0 };
    var max = Math.max(1, Math.min(20, parseInt(opts.max, 10) || 10));
    var cards = store().filter(function (c) {
      return c && c.category === 'wechat' &&
        (c.chatScope || 'single') === scope &&
        String(c.targetId || '') === String(targetId || '') &&
        !c.consolidatedInto && isBrokenMemoryCard(c);
    }).slice(0, max);
    if (!cards.length) return { repaired: 0, failed: 0, total: 0 };

    var hist = getHistoryForChar(targetId);
    var cname = charName(targetId);
    var me = meName();
    var repaired = 0;
    var failed = 0;
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var slice = [];
      if (card.msgIds && card.msgIds.length) {
        var byId = {};
        hist.forEach(function (m) { if (m && m.id) byId[m.id] = m; });
        slice = card.msgIds.map(function (id) { return byId[id]; }).filter(Boolean);
      }
      if (!slice.length && card.startIdx !== undefined && card.endIdx !== undefined) {
        slice = hist.slice(Math.max(0, parseInt(card.startIdx, 10) || 0), Math.max(0, parseInt(card.endIdx, 10) || 0));
      }
      if (!slice.length) {
        failed++;
        continue;
      }
      var lines = slice.map(function (m) {
        var who = m.role === 'user' ? me : (m.name || cname);
        return who + '：' + String(m.content || '').replace(/\s+/g, ' ');
      }).join('\n');
      try {
        var result = await callMemoryModel(cname, lines, slice.length);
        var layer = result.importance >= 5 ? LAYERS.core : (result.importance >= 4 ? LAYERS.mid : LAYERS.short);
        var sameLayer = store().filter(function (c) {
          return c && c.id !== card.id && c.category === 'wechat' &&
            (c.chatScope || 'single') === scope &&
            String(c.targetId || '') === String(targetId || '') &&
            layerOf(c) === layer;
        }).length;
        var prefix = layer === LAYERS.core ? '核心印记 ' : (layer === LAYERS.mid ? '中期总结 ' : '短期片段 ');
        card.summary = result.memory;
        card.facets = result.facets || [];
        card.mood = result.mood || inferMoodFromText(result.memory);
        card.scene = result.scene || inferSceneFromText(result.memory);
        archiveEvidenceFromCard(card, result.facets || []);
        card.tags = result.keywords.length ? result.keywords : ['自动记忆', '私聊'];
        card.importance = result.importance;
        card.layer = layer;
        card.level = layer === LAYERS.core ? 2 : (layer === LAYERS.mid ? 1 : 0);
        card.pinned = layer === LAYERS.core;
        card.title = prefix + (sameLayer + 1);
        card.source = 'auto-single-repaired';
        card.repairedAt = Date.now();
        repaired++;
      } catch (e) {
        failed++;
      }
    }
    saveStore();
    try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
    return { repaired: repaired, failed: failed, total: cards.length };
  }

  function enforceSoftCap(scope, targetId) {
    // 已停用自动归档：旧卡不再因为“超过 36 张”被藏到聊天召回之外。
    // 现在超过软上限只走压缩：短期→中期→深层，原文保留并可在记忆宫殿展开。
    return 0;
  }

  async function maybeAutoSummarizeSingle(charId, opts) {
    opts = opts || {};
    if (!charId) return null;
    var api = memoryApiConfig();
    if (!api.apiKey) return null;
    var cfg = readConfig();
    if (!opts.force && cfg.autoSummary === false) return null;
    var supplied = Array.isArray(opts.messages)
      ? opts.messages.filter(function (m) {
          return m && (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim();
        }).slice(-MAX_SLICE)
      : null;
    var hist = supplied || getHistoryForChar(charId);
    if (!hist.length) return null;
    var pointer = supplied ? 0 : pointerFor('single', charId);
    var pending = supplied ? hist.length : hist.length - pointer;
    var every = Math.max(6, parseInt(opts.every, 10) || autoEveryFor('single', charId));
    if (!supplied && pending < every) return null;
    var lastAt = lastAutoFor('single', charId);
    if (!supplied && !opts.force && lastAt && Date.now() - lastAt < AUTO_COOLDOWN) return null;

    var start = supplied ? 0 : pointer;
    var end = supplied ? hist.length : Math.min(hist.length, start + MAX_SLICE);
    var slice = hist.slice(start, end);
    if (!slice.length) return null;
    var me = meName();
    var cname = charName(charId);
    var lines = slice.map(function (m) {
      var who = m.role === 'user' ? me : (m.name || cname);
      return who + '：' + String(m.content || '').replace(/\s+/g, ' ');
    }).join('\n');

    var result = await callMemoryModel(cname, lines, slice.length);
    slice.forEach(function (m, i) {
      if (!m.id) m.id = 'msg_' + (m.timestamp || (Date.now() + '_' + (start + i) + '_' + Math.random().toString(36).slice(2, 6)));
    });
    var similar = findSimilarMemory('single', charId, result.memory);
    // 完全同一段：说明这批消息已经沉淀过，只推进指针，不改旧卡。
    if (similar && similar.exact) {
      if (!supplied) setTargetState('single', charId, { pointer: end, lastAutoAt: Date.now() });
      return similar.card;
    }
    // 只是相似：新建一张，旧卡一个字都不改；只留 relatedTo 记录，方便之后手动合并。
    var relatedCard = similar ? {
      id: similar.card.id,
      title: String(similar.card.title || ''),
      score: similar.score
    } : null;
    var cards = store();
    var wantsCore = result.importance >= 5;
    pruneCoreCandidates('single', charId);
    var candidateCount = coreCandidatesFor('single', charId).length;
    var asCandidate = wantsCore && candidateCount < CORE_CANDIDATE_LIMIT;
    var layer = asCandidate ? LAYERS.mid : (result.importance >= 4 ? LAYERS.mid : LAYERS.short);
    var sameLayer = cards.filter(function (c) {
      return c && c.category === 'wechat' && (c.chatScope || 'single') === 'single' &&
        c.targetId === charId && layerOf(c) === layer;
    }).length;
    var titlePrefix = asCandidate ? '候选核心 ' : (layer === LAYERS.mid ? '中期总结 ' : '短期片段 ');
    var now = new Date();
    var dateStr = now.getFullYear() + '/' + (now.getMonth() + 1) + '/' + now.getDate() + ' ' +
      String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    var tags = result.keywords.length ? result.keywords.slice(0, 12) : ['自动记忆', '私聊'];
    if (asCandidate) tags = tags.slice(0, 11).concat(['候选核心']);
    var card = {
      id: 'mem_auto_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      category: 'wechat',
      chatScope: 'single',
      targetId: charId,
      targetName: cname,
      level: layer === LAYERS.mid ? 1 : 0,
      layer: layer,
      pinned: false,
      title: titlePrefix + (sameLayer + 1),
      dateStr: dateStr,
      summary: result.memory,
      facets: result.facets || [],
      mood: result.mood || inferMoodFromText(result.memory),
      scene: result.scene || inferSceneFromText(result.memory),
      tags: tags,
      importance: result.importance,
      awareness: inferMemoryAwareness(result.memory),
      source: supplied ? 'qq-sync' : 'auto-single',
      ownerCharId: '',
      relatedTo: relatedCard ? relatedCard.id : '',
      relatedTitle: relatedCard ? relatedCard.title : '',
      relatedScore: relatedCard ? relatedCard.score : 0,
      msgRangeStr: supplied ? 'QQ 消息 · 共' + slice.length + '条' : '消息 ' + (start + 1) + '-' + end + ' · 共' + slice.length + '条',
      startIdx: start,
      endIdx: end,
      msgIds: slice.map(function (m) { return m.id; }).filter(Boolean),
      coreCandidate: asCandidate,
      coreCandidateStatus: asCandidate ? 'pending' : '',
      coreCandidateAt: asCandidate ? Date.now() : 0,
      coreCandidateReason: asCandidate ? '自动总结判断为重要' : '',
      coreConflict: asCandidate ? coreConflictFor('single', charId, result.memory) : null,
      createdAt: Date.now()
    };
    cards.unshift(card);
    normalizeCard(card);
    archiveEvidenceFromCard(card);
    saveStore();
    try { await ensureCardEmbedding(card); } catch (e) {}
    if (!supplied) setTargetState('single', charId, { pointer: end, lastAutoAt: Date.now() });
    try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
    try {
      await maybeConsolidateMid('single', charId);
    } catch (e) {
      console.warn('[MemoryEngine] 自动中期合并失败：', e && e.message ? e.message : e);
    }
    try {
      await refreshLongProfile('single', charId, { useModel: true });
    } catch (e) {
      console.warn('[MemoryEngine] 长期档案更新失败：', e && e.message ? e.message : e);
    }
    return card;
  }

  function setCore(cardId, on) {
    var card = store().filter(function (c) { return c && c.id === cardId; })[0];
    if (!card) return false;
    var scope = card.chatScope || 'single';
    var targetId = String(card.targetId || '');
    if (on) {
      var otherCores = store().filter(function (c) {
        return c && c.id !== cardId && c.category === 'wechat' &&
          (c.chatScope || 'single') === scope &&
          String(c.targetId || '') === targetId &&
          layerOf(c) === LAYERS.core;
      }).length;
      if (otherCores >= CORE_LIMIT) return false;
    }
    var previousLevel = parseInt(card.level, 10) || 0;
    card.pinned = !!on;
    if (on) {
      card.layer = LAYERS.core;
      card.level = 2;
      card.importance = Math.max(5, parseInt(card.importance, 10) || 0);
      if (/^候选核心\s/.test(String(card.title || ''))) {
        card.title = String(card.title).replace(/^候选核心\s*/, '核心印记 ');
      }
      card.coreCandidate = false;
      card.coreCandidateStatus = 'confirmed';
      card.coreCandidateAt = 0;
      card.coreConflict = null;
      card.confirmedAt = Date.now();
    } else {
      var demoted = previousLevel >= 1 ? LAYERS.mid : LAYERS.short;
      card.layer = demoted;
      card.level = demoted === LAYERS.mid ? 1 : 0;
      card.coreCandidate = false;
      card.coreCandidateStatus = '';
      card.coreCandidateAt = 0;
      card.coreConflict = null;
    }
    normalizeCard(card);
    saveStore();
    try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
    return true;
  }

  function memoryDateStr() {
    var d = new Date();
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function memoryTextKey(text) {
    return String(text || '').toLowerCase().replace(/[\s，。！？,.!?;；:：“”"'‘’（）()【】\[\]]/g, '');
  }

  function findSimilarMemory(scope, targetId, text) {
    var candidates = cardsFor(scope, targetId);
    var key = memoryTextKey(text);
    for (var i = 0; i < candidates.length; i++) {
      var card = candidates[i];
      var oldSummary = String(card.summary || card.content || '').trim();
      var oldText = cardSearchText(card).trim();
      if (!oldText) continue;
      if (memoryTextKey(oldSummary) === key || memoryTextKey(oldText) === key) {
        return { card: card, score: 1, exact: true };
      }
    }
    var textVec = textVector(text);
    var best = null;
    candidates.forEach(function (card) {
      var oldSummary = String(card.summary || card.content || '').trim();
      var oldText = cardSearchText(card).trim();
      if (!oldText) return;
      var summaryScore = oldSummary ? cosineSimilarity(textVec, textVector(oldSummary)) : 0;
      var fullScore = cosineSimilarity(textVec, textVector(oldText));
      var score = Math.max(summaryScore, fullScore);
      if (!best || score > best.score) best = { card: card, score: score, exact: false };
    });
    return (best && best.score >= 0.9) ? best : null;
  }

  function coreCardsFor(scope, targetId) {
    return cardsFor(scope, targetId).filter(function (c) {
      return layerOf(c) === LAYERS.core;
    });
  }

  function coreCandidatesFor(scope, targetId) {
    return cardsFor(scope, targetId).filter(function (c) {
      return !!c.coreCandidate && !c.pinned &&
        (!c.coreCandidateStatus || c.coreCandidateStatus === 'pending');
    });
  }

  function demoteCoreCandidate(card, reason) {
    if (!card) return false;
    var had = !!card.coreCandidate;
    card.coreCandidate = false;
    card.coreCandidateStatus = reason || 'expired';
    card.coreCandidateAt = 0;
    card.coreConflict = null;
    card.pinned = false;
    card.layer = LAYERS.mid;
    card.level = 1;
    if (/^候选核心\s/.test(String(card.title || ''))) {
      card.title = String(card.title).replace(/^候选核心\s*/, '中期总结 ');
    }
    card.updatedAt = Date.now();
    return had;
  }

  function pruneCoreCandidates(scope, targetId) {
    var now = Date.now();
    var changed = false;
    store().forEach(function (card) {
      if (!card || card.category !== 'wechat' || !card.coreCandidate || card.pinned) return;
      var s = card.chatScope || 'single';
      if (s !== scope || String(card.targetId || '') !== String(targetId || '')) return;
      if (card.coreCandidateStatus && card.coreCandidateStatus !== 'pending') return;
      var at = parseInt(card.coreCandidateAt, 10) || parseInt(card.createdAt, 10) || 0;
      if (now - at > CORE_CANDIDATE_TTL) {
        demoteCoreCandidate(card, 'expired');
        changed = true;
      }
    });
    if (changed) saveStore();
    return changed;
  }

  function coreConflictFor(scope, targetId, text) {
    var cores = coreCardsFor(scope, targetId);
    if (!cores.length || !String(text || '').trim()) return null;
    var vec = textVector(text);
    var best = null;
    cores.forEach(function (card) {
      var oldText = cardSearchText(card);
      if (!oldText) return;
      var score = cosineSimilarity(vec, textVector(oldText));
      if (!best || score > best.score) best = { card: card, score: score };
    });
    if (!best || best.score < 0.6) return null;
    return {
      id: best.card.id,
      title: String(best.card.title || '').slice(0, 60),
      summary: String(best.card.summary || best.card.content || '').slice(0, 120),
      score: Math.round(best.score * 100) / 100
    };
  }

  function confirmCoreCandidate(cardId) {
    var card = store().filter(function (c) { return c && c.id === cardId; })[0];
    if (!card || !card.coreCandidate) return false;
    var scope = card.chatScope || 'single';
    var targetId = String(card.targetId || '');
    pruneCoreCandidates(scope, targetId);
    var cores = coreCardsFor(scope, targetId);
    if (cores.filter(function (c) { return c.id !== cardId; }).length >= CORE_LIMIT) return false;
    var ok = setCore(cardId, true);
    if (ok) {
      card.coreCandidate = false;
      card.coreCandidateStatus = 'confirmed';
      card.coreCandidateAt = 0;
      card.coreConflict = null;
      card.confirmedAt = Date.now();
      saveStore();
      try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
    }
    return ok;
  }

  function rejectCoreCandidate(cardId) {
    var card = store().filter(function (c) { return c && c.id === cardId; })[0];
    if (!card || !card.coreCandidate) return false;
    demoteCoreCandidate(card, 'rejected');
    saveStore();
    try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
    return true;
  }

  function remember(opts) {
    var o = opts || {};
    var scope = o.scope === 'group' ? 'group' : 'single';
    var targetId = String(o.targetId || '');
    var text = String(o.text || '').trim().slice(0, 500);
    if (!targetId || !text) return { ok: false, reason: 'empty' };
    var targetName = o.targetName || charName(targetId);
    var similar = findSimilarMemory(scope, targetId, text);
    // 完全同一句：说明已经记过，直接告诉她，不重复建卡，也不改旧卡。
    if (similar && similar.exact) {
      return { ok: true, action: 'existing', card: similar.card };
    }
    // 只是“像”但不一样：新建一张，旧卡原样保留；只记一条关联，方便她自己去记忆宫殿手动合并。
    var relatedCard = similar ? {
      id: similar.card.id,
      title: String(similar.card.title || ''),
      score: similar.score
    } : null;
    var cards = cardsFor(scope, targetId);
    var count = cards.length + 1;
    var card = {
      id: 'mem_manual_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      category: 'wechat',
      chatScope: scope,
      targetId: targetId,
      targetName: targetName,
      level: 0,
      layer: LAYERS.short,
      pinned: false,
      title: '记下来 ' + count,
      dateStr: memoryDateStr(),
      summary: text,
      facets: [normalizeFacet({
        kind: 'event',
        voice: text,
        anchors: o.tags || [],
        level: 'soft'
      }, { importance: 3 })].filter(Boolean),
      mood: normalizeMood(o.mood) || inferMoodFromText(text),
      scene: normalizeScene(o.scene) || inferSceneFromText(text),
      tags: (o.tags && o.tags.length ? o.tags : ['手动记忆']).slice(0, 12),
      importance: 3,
      awareness: inferMemoryAwareness(text),
      source: 'manual-chat',
      status: 'active',
      visibility: o.visibility || 'private',
      ownerCharId: scope === 'single' ? targetId : '',
      msgRangeStr: '手动记下',
      relatedTo: relatedCard ? relatedCard.id : '',
      relatedTitle: relatedCard ? relatedCard.title : '',
      relatedScore: relatedCard ? relatedCard.score : 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      hitCount: 1
    };
    store().unshift(card);
    normalizeCard(card);
    saveStore();
    try { ensureCardEmbedding(card); } catch (e) {}
    try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
    return { ok: true, action: 'created', card: card, relatedCard: relatedCard };
  }

  function updateMemory(cardId, patch) {
    var card = store().filter(function (c) { return c && c.id === cardId; })[0];
    if (!card) return false;
    var p = patch || {};
    snapshotCard(card, p.pinned != null ? 'core' : 'edit');
    if (p.summary != null) {
      card.summary = String(p.summary).trim().slice(0, 500);
      // 手动改正文后旧钩子可能对不上，先清掉，读取时退回整段，避免拿错钩子
      card.facets = [];
      card.mood = '';
      card.scene = '';
      card.room = '';
      card.eventBox = '';
    }
    if (p.title != null) card.title = String(p.title).trim().slice(0, 60);
    if (Array.isArray(p.tags)) { card.tags = p.tags.slice(0, 12); card.eventBox = ''; }
    if (p.mood != null) card.mood = normalizeMood(p.mood) || '';
    if (p.scene != null) card.scene = normalizeScene(p.scene) || '';
    if (p.importance != null) card.importance = Math.max(1, Math.min(5, parseInt(p.importance, 10) || 3));
    if (p.pinned != null) return setCore(cardId, !!p.pinned);
    card.updatedAt = Date.now();
    normalizeCard(card);
    saveStore();
    try { ensureCardEmbedding(card); } catch (e) {}
    try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
    return true;
  }

  function archiveMemory(cardId, reason) {
    var card = store().filter(function (c) { return c && c.id === cardId; })[0];
    if (!card) return false;
    snapshotCard(card, 'archive');
    card.status = 'archived';
    card.archivedAt = Date.now();
    card.archiveReason = String(reason || '').slice(0, 80);
    saveStore();
    try { if (window.renderPalaceMemories) window.renderPalaceMemories(); } catch (e) {}
    return true;
  }

  window.MemoryEngine = {
    LAYERS: LAYERS,
    LAYER_LABEL: LAYER_LABEL,
    MOOD_LABELS: MOOD_LABELS,
    SCENE_LABELS: SCENE_LABELS,
    ROOMS: ROOMS,
    ROOM_ORDER: ROOM_ORDER,
    normalizeMood: normalizeMood,
    normalizeScene: normalizeScene,
    normalizeRoom: normalizeRoom,
    roomOf: roomOf,
    roomLabel: roomLabel,
    eventBoxOf: eventBoxOf,
    linksForCard: linksForCard,
    SCENE_TO_ROOM: SCENE_TO_ROOM,
    lastRecallMetaFor: lastRecallMetaFor,
    normalizeAll: normalizeAll,
    normalizeCard: normalizeCard,
    layerOf: layerOf,
    cardsFor: cardsFor,
    recall: recall,
    buildText: buildText,
    sanitizeRpText: sanitizeRpMemoryText,
    inferAwareness: inferMemoryAwareness,
    maybeAutoSummarizeSingle: maybeAutoSummarizeSingle,
    maybeConsolidateMid: maybeConsolidateMid,
    maybeConsolidateDeep: maybeConsolidateDeep,
    repairBrokenCards: repairBrokenCards,
    isBrokenMemoryCard: isBrokenMemoryCard,
    setCore: setCore,
    coreCardsFor: coreCardsFor,
    coreCandidatesFor: coreCandidatesFor,
    pruneCoreCandidates: pruneCoreCandidates,
    confirmCoreCandidate: confirmCoreCandidate,
    rejectCoreCandidate: rejectCoreCandidate,
    CORE_LIMIT: CORE_LIMIT,
    CORE_CANDIDATE_LIMIT: CORE_CANDIDATE_LIMIT,
    LONG_PROFILE_SECTIONS: LONG_PROFILE_SECTIONS,
    longProfileFor: longProfileFor,
    refreshLongProfile: refreshLongProfile,
    longProfileText: longProfileText,
    longProfileDoorplateText: longProfileDoorplateText,
    remember: remember,
    updateMemory: updateMemory,
    archiveMemory: archiveMemory,
    snapshotCard: snapshotCard,
    listMemoryVersions: listMemoryVersions,
    restoreMemoryVersion: restoreMemoryVersion,
    warmQueryEmbedding: warmQueryEmbedding,
    embeddingStatus: embeddingStatus,
    saveEmbeddingConfig: saveEmbeddingConfig,
    testEmbedding: testEmbedding,
    backfillEmbeddings: backfillEmbeddings,
    ensureCardEmbedding: ensureCardEmbedding,
    _debug: { store: store, queryTerms: queryTerms, pointerFor: pointerFor, parseMemoryResult: parseMemoryResult, facetsOfCard: facetsOfCard, cardSearchText: cardSearchText, normalizeFacet: normalizeFacet, bestFacetFor: bestFacetFor, enforceSoftCap: enforceSoftCap, maybeConsolidateDeep: maybeConsolidateDeep, archiveEvidenceFromCard: archiveEvidenceFromCard, evidenceForCard: evidenceForCard, readEvidenceArchive: readEvidenceArchive, longProfileDoorplateText: longProfileDoorplateText, SOFT_CARD_LIMIT: SOFT_CARD_LIMIT, MID_DEEP_EVERY: MID_DEEP_EVERY }
  };

  normalizeAll();

  // 打字停顿就顺手算一次当前句子的向量，发送时同步召回能直接命中缓存；
  // 失败、超时、没配置都只是安静放弃，绝不拦发送。
  var _warmInputTimer = null;
  function scheduleWarmInput(text) {
    try {
      if (!embeddingConfig().enabled) return;
      if (String(text || '').trim().length < 2) return;
      if (_warmInputTimer) clearTimeout(_warmInputTimer);
      _warmInputTimer = setTimeout(function () {
        _warmInputTimer = null;
        warmQueryEmbedding(String(text || ''));
      }, 500);
    } catch (e) {}
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('input', function (e) {
      var t = e && e.target;
      if (t && t.id === 'chat-input') scheduleWarmInput(t.value);
    }, true);
    document.addEventListener('compositionend', function (e) {
      var t = e && e.target;
      if (t && t.id === 'chat-input') scheduleWarmInput(t.value);
    }, true);
  }
})();

