// API 预设与功能路由：预设只存聊天 API 的供应商配置，功能路由单独决定其他能力用哪套预设
(function() {
  const K_PRESETS = 'momo_api_presets_v1';
  const K_ROUTES = 'momo_api_routes_v1';
  const K_ACTIVE = 'momo_api_active_preset';
  const ROUTE_KEYS = ['memory', 'game', 'gameImage', 'image', 'tts', 'asr', 'search'];

  function safeParse(raw, fallback) {
    try {
      const value = JSON.parse(raw || 'null');
      return value === null ? fallback : value;
    } catch (e) {
      return fallback;
    }
  }

  function uid() {
    return 'preset_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  // ===== 内置服务商目录：点一下自动填地址 + 默认模型，只剩贴 Key =====
  var PROVIDERS = [
    { id: 'deepseek', name: 'DeepSeek', host: 'api.deepseek.com', base: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    { id: 'openai', name: 'OpenAI', host: 'api.openai.com', base: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    { id: 'moonshot', name: 'Kimi 月之暗面', host: 'api.moonshot.cn', base: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
    { id: 'zhipu', name: '智谱 GLM', host: 'open.bigmodel.cn', base: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
    { id: 'qwen', name: '通义千问', host: 'dashscope.aliyuncs.com', base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
    { id: 'silicon', name: '硅基流动', host: 'api.siliconflow.cn', base: 'https://api.siliconflow.cn/v1', model: 'deepseek-ai/DeepSeek-V3' },
    { id: 'volc', name: '火山方舟', host: 'ark.cn-beijing.volces.com', base: 'https://ark.cn-beijing.volces.com/api/v3', model: '', hint: '模型填接入点 ID（ep-开头）' },
    { id: 'openrouter', name: 'OpenRouter', host: 'openrouter.ai', base: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
    { id: 'groq', name: 'Groq', host: 'api.groq.com', base: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
    { id: 'relay', name: '中转站', host: '', base: '', model: '', hint: '地址和 Key 一起粘贴即可' }
  ];

  function providerById(id) {
    for (var i = 0; i < PROVIDERS.length; i++) if (PROVIDERS[i].id === id) return PROVIDERS[i];
    return null;
  }

  function providerByUrl(url) {
    var u = String(url || '').toLowerCase();
    if (!u) return null;
    for (var i = 0; i < PROVIDERS.length; i++) {
      var p = PROVIDERS[i];
      if (p.host && u.indexOf(p.host) >= 0) return p;
    }
    return null;
  }

  function maskKey(key) {
    var k = String(key || '');
    if (!k) return '未填 Key';
    if (k.length <= 10) return k.slice(0, 2) + '…';
    return k.slice(0, 4) + '…' + k.slice(-4);
  }

  // 把一段随便粘来的文本拆成 { baseUrl, apiKey, name, model }
  function parseApiText(raw) {
    var text = String(raw || '');
    if (!text.trim()) return null;
    var out = { name: '', baseUrl: '', apiKey: '', model: '', providerId: '' };

    // 「站名 | 地址 | key」这种竖线三列：先按竖线拆
    if (text.indexOf('|') >= 0) {
      var cols = text.split('|').map(function(s) { return s.trim(); }).filter(Boolean);
      for (var i = 0; i < cols.length; i++) {
        var c = cols[i];
        if (!out.baseUrl && /^https?:\/\//i.test(c)) out.baseUrl = c;
        if (!out.name && !/^https?:\/\//i.test(c) && !/[A-Za-z0-9]{12,}/.test(c) && /[\u4e00-\u9fa5A-Za-z]/.test(c)) out.name = c;
      }
      if (!out.baseUrl) {
        var u0 = text.match(/https?:\/\/[^\s"'<>|]+/i);
        if (u0) out.baseUrl = u0[0];
      }
    } else {
      var um = text.match(/https?:\/\/[^\s"'<>|)，。；）\]]+/i);
      if (um) out.baseUrl = um[0];
    }

    if (out.baseUrl) {
      out.baseUrl = out.baseUrl.replace(/[)\]}，。；;'"]+$/, '')
        .replace(/\/+$/, '')
        .replace(/\/chat\/completions$/i, '')
        .replace(/\/completions$/i, '')
        .replace(/\/messages$/i, '')
        .replace(/\/models$/i, '');
    }

    // Key：去掉 URL 片段后再找，优先 sk- 前缀，其次长 token
    var rest = text;
    if (out.baseUrl) rest = rest.split(out.baseUrl).join(' ');
    var km = rest.match(/\b(sk-[A-Za-z0-9_\-]{6,})/);
    if (km) {
      out.apiKey = km[1];
    } else {
      var toks = rest.match(/[A-Za-z0-9][A-Za-z0-9_\-]{19,}/g) || [];
      for (var t = 0; t < toks.length; t++) {
        var cand = toks[t];
        if (/^\d+$/.test(cand)) continue;
        if (/^[a-z]{20,}$/i.test(cand) && !/[-_]/.test(cand)) continue;
        out.apiKey = cand;
        break;
      }
      if (!out.apiKey) {
        var short = rest.match(/\b([A-Za-z0-9_\-]{10,})\b/);
        if (short) out.apiKey = short[1];
      }
    }
    if (out.apiKey) out.apiKey = out.apiKey.replace(/[),，。；;'"|]+$/, '');

    // 认家：先看 URL，再看文本里出现的中文/英文家名
    var prov = providerByUrl(out.baseUrl);
    if (!prov) {
      for (var j = 0; j < PROVIDERS.length; j++) {
        var p = PROVIDERS[j];
        if (p.host && text.toLowerCase().indexOf(p.host) >= 0) { prov = p; break; }
        if (p.id !== 'relay' && text.indexOf(p.name.split(' ')[0]) >= 0) { prov = p; break; }
      }
    }
    if (prov) {
      out.providerId = prov.id;
      if (!out.name) out.name = prov.name;
      if (!out.baseUrl && prov.base) out.baseUrl = prov.base;
      if (!out.model && prov.model) out.model = prov.model;
    }
    if (!out.name) {
      if (out.baseUrl) {
        try { out.name = out.baseUrl.replace(/^https?:\/\//, '').split('/')[0]; } catch (e) { out.name = '新线路'; }
      } else {
        out.name = '';
      }
    }
    if (!out.baseUrl && !out.apiKey) return null;
    return out;
  }

  // ===== 设置页 UI：服务商 chips + 线路卡片 =====
  function renderProviderChips() {
    var box = document.getElementById('api-provider-chips');
    if (!box) return;
    box.innerHTML = PROVIDERS.map(function(p) {
      return '<button type="button" class="ap-chip" onclick="apiUseProvider(\'' + p.id + '\')" title="' + (p.hint || p.base || p.name) + '">' + p.name + '</button>';
    }).join('');
  }

  function renderPresetCards() {
    var box = document.getElementById('api-preset-cards');
    if (!box) return;
    if (!presets.length) { box.innerHTML = ''; return; }
    // 高亮按「第几条」判定，不靠 id 比较：历史上 id 可能重复或为空，
    // 用 id 比会出现「点了第二条、亮在第一条」这种错位。
    var actIdx = activeIndexOf();
    box.innerHTML = presets.map(function(p, i) {
      var active = i === actIdx ? ' is-active' : '';
      var host = String(p.baseUrl || '').replace(/^https?:\/\//, '');
      var sub = host ? host : '还没填地址';
      if (p.defaultModel) sub += ' · ' + p.defaultModel;
      return '<div class="ap-card' + active + '" data-index="' + i + '" data-id="' + (p.id || '') + '">' +
        '<button type="button" class="ap-card-main" onclick="switchApiPresetByIndex(' + i + ')">' +
          '<span class="ap-card-dot"></span>' +
          '<span class="ap-card-text">' +
            '<span class="ap-card-row">' +
              '<span class="ap-card-name">' + (p.name || '未命名线路') + '</span>' +
              (i === actIdx ? '<span class="ap-card-now">当前</span>' : '') +
              '<span class="ap-card-key">' + maskKey(p.apiKey) + '</span>' +
            '</span>' +
            '<span class="ap-card-sub">' + sub + '</span>' +
          '</span>' +
        '</button>' +
        (presets.length > 1 ? '<button type="button" class="ap-card-del" onclick="deletePresetByIndex(' + i + ')" title="删除这条线路">✕</button>' : '') +
      '</div>';
    }).join('');
  }

  // 当前是第几条：优先按 id，找不到就退回对象引用，保证只会亮一条
  function activeIndexOf() {
    if (!presets.length) return -1;
    var idx = -1;
    for (var i = 0; i < presets.length; i++) {
      if (presets[i].id === activeId) { idx = i; break; }
    }
    if (idx < 0) {
      var a = activePreset();
      idx = a ? presets.indexOf(a) : 0;
    }
    return idx < 0 ? 0 : idx;
  }

  // 按对象切换：不经过 id 查找，点哪张就一定是哪张
  function activatePreset(p) {
    if (!p) return;
    try { captureChatForm(); } catch (e) {}
    activeId = p.id;
    persistPresets();
    fillSettingsForm(activeId);
    syncLegacy();
    var sel = document.getElementById('api-preset-select');
    if (sel) sel.value = activeId;
    renderPresetCards();
  }

  window.switchApiPresetByIndex = function(i) {
    var p = presets[i];
    if (!p) return;
    activatePreset(p);
  };

  window.deletePresetByIndex = function(i) {
    var p = presets[i];
    if (!p) return;
    removePreset(p);
  };

  // 空 id / 重复 id 会互相串台，渲染前统一补一个唯一 id
  function ensureIds() {
    var seen = {};
    var changed = false;
    for (var i = 0; i < presets.length; i++) {
      var p = presets[i];
      if (!p.id || seen[p.id]) {
        p.id = uid();
        changed = true;
      }
      seen[p.id] = true;
    }
    if (changed) {
      var stillOk = false;
      for (var k = 0; k < presets.length; k++) if (presets[k].id === activeId) stillOk = true;
      if (!stillOk) activeId = presets[0].id;
      localStorage.setItem(K_PRESETS, JSON.stringify(presets));
      localStorage.setItem(K_ACTIVE, activeId);
    }
  }

  // 模型名里常被粘进 [次][流式抗截断] 这类中文标签，存之前先洗掉。
  // 注意只清中文标签：像 [AG]gemini-3.8-flash-tiered 这种是真实的模型 ID，不能动。
  function cleanModelName(s) {
    var v = String(s || '');
    v = v.replace(/\[[\u4e00-\u9fa5][\u4e00-\u9fa5A-Za-z0-9 _\-]{0,13}\]/g, ' ');
    return v.replace(/\s+/g, ' ').trim();
  }

  // 点服务商：直接起一条预填地址+默认模型的线路
  window.apiUseProvider = function(pid) {
    var prov = providerById(pid);
    if (!prov) return;
    try { captureChatForm(); } catch (e) {}
    var exist = presets.filter(function(p) { return p.baseUrl && providerByUrl(p.baseUrl) && providerByUrl(p.baseUrl).id === pid && pid !== 'relay'; })[0];
    if (exist) {
      switchTo(exist.id);
      var hintEl = document.getElementById('api-paste-hint');
      if (hintEl) {
        hintEl.style.display = 'block';
        hintEl.textContent = '已有「' + (exist.name || prov.name) + '」线路，已切到它，直接贴 Key 即可。';
      }
      return;
    }
    var p = normalizePreset({
      id: uid(),
      name: prov.name,
      baseUrl: prov.base || '',
      apiKey: '',
      defaultModel: prov.model || '',
      visionModel: '',
      readerModel: ''
    });
    presets.push(p);
    activeId = p.id;
    persistPresets();
    syncLegacy();
    renderPresetSelect();
    fillSettingsForm(activeId);
    renderPresetCards();
    var hint = document.getElementById('api-paste-hint');
    if (hint) {
      hint.style.display = 'block';
      hint.textContent = '已建好「' + prov.name + '」：' + (prov.base || '地址待填') + (prov.model ? ' · ' + prov.model : '') + (prov.hint ? '（' + prov.hint + '）' : '') + '。现在贴 Key 就行。';
    }
    var keyEl = document.getElementById('api-key-input');
    if (keyEl) { try { keyEl.focus(); } catch (e) {} }
  };

  // 一键粘贴：解析 → 填进当前空线路，或按识别到的家新建一条
  window.applyApiPaste = function(rawText) {
    var ta = document.getElementById('api-paste-input');
    var raw = (typeof rawText === 'string' && rawText) ? rawText : (ta ? ta.value : '');
    var hint = document.getElementById('api-paste-hint');
    var parsed = parseApiText(raw);
    if (!parsed) {
      if (hint) { hint.style.display = 'block'; hint.textContent = '没认出地址或 Key。贴「https://... 加 sk-...」或「站名 | 地址 | key」都行。'; }
      return null;
    }
    parsed.model = cleanModelName(parsed.model);
    try { captureChatForm(); } catch (e) {}
    var cur = activePreset();
    var curProv = cur ? providerByUrl(cur.baseUrl) : null;
    var sameProv = !!(cur && parsed.providerId && curProv && curProv.id === parsed.providerId);
    var target = null;
    if (cur && !cur.baseUrl && !cur.apiKey) {
      // 当前是一条空线路：直接填进去，不另起一条
      target = cur;
    } else if (cur && cur.baseUrl && !parsed.baseUrl) {
      // 只贴了 Key：写进当前线路，地址保持不变
      target = cur;
    } else if (sameProv) {
      target = cur;
    }
    if (!target) {
      target = normalizePreset({
        id: uid(),
        name: parsed.name || ('线路 ' + (presets.length + 1)),
        baseUrl: parsed.baseUrl || '',
        apiKey: parsed.apiKey || '',
        defaultModel: parsed.model || '',
        visionModel: '',
        readerModel: ''
      });
      presets.push(target);
    } else {
      var genericName = !target.name || /^(默认线路|未命名线路|新线路.*|线路 \d+)$/.test(target.name);
      if (parsed.baseUrl && parsed.name && (genericName || !providerByUrl(target.baseUrl))) target.name = parsed.name;
      if (parsed.baseUrl) target.baseUrl = parsed.baseUrl;
      if (parsed.apiKey) target.apiKey = parsed.apiKey;
      if (parsed.model && !target.defaultModel) target.defaultModel = parsed.model;
    }
    activeId = target.id;
    persistPresets();
    syncLegacy();
    renderPresetSelect();
    fillSettingsForm(activeId);
    renderPresetCards();
    if (hint) {
      hint.style.display = 'block';
      hint.innerHTML = '识别到 <b>' + (target.name || '线路') + '</b>：' + (target.baseUrl || '（无地址）') +
        ' · Key ' + maskKey(target.apiKey) + (target.defaultModel ? ' · ' + target.defaultModel : '') +
        '。已切到这条线路，可以点右上角「保存」。';
    }
    if (ta) ta.value = '';
    return target;
  };

  window.readApiFromClipboard = function() {
    var hint = document.getElementById('api-paste-hint');
    function fail() {
      if (hint) { hint.style.display = 'block'; hint.textContent = '读不到剪贴板（iOS 有时会拦）。在输入框里长按 → 粘贴也一样。'; }
    }
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) { fail(); return; }
      navigator.clipboard.readText().then(function(txt) {
        var ta = document.getElementById('api-paste-input');
        if (ta) ta.value = txt || '';
        window.applyApiPaste(txt || '');
      }).catch(fail);
    } catch (e) { fail(); }
  };

  window.deletePresetById = function(id) {
    var p = getPreset(id);
    if (p) removePreset(p);
  };

  // 按对象删：id 为空或重复时也不会删错另一条
  function removePreset(p) {
    if (!p || presets.length <= 1) return;
    if (!confirm('删除线路「' + (p.name || '未命名') + '」？\n\n聊天记录不受影响，但这套地址和 Key 会被移除。')) return;
    var wasActive = p.id === activeId;
    presets = presets.filter(function(item) { return item !== p; });
    ['memory', 'game', 'gameImage', 'image'].forEach(function(k) {
      if (routes[k] && routes[k].presetId === p.id) routes[k].presetId = '';
    });
    if (wasActive) activeId = presets[0].id;
    persistPresets();
    persistRoutes();
    syncLegacy();
    renderSettings();
  }

  function legacyValues() {
    const a = window.appData || {};
    return {
      baseUrl: a.apiBase || localStorage.getItem('momo_api_base') || 'https://api.deepseek.com/v1',
      apiKey: a.apiKey || localStorage.getItem('momo_api_key') || '',
      defaultModel: a.model || localStorage.getItem('momo_api_model') || 'deepseek-chat',
      visionModel: a.visionModel || localStorage.getItem('momo_api_vision_model') || '',
      readerModel: a.readerModel || localStorage.getItem('momo_api_reader_model') || ''
    };
  }

  function normalizePreset(p) {
    const fallback = legacyValues();
    p = p || {};
    return {
      id: p.id || uid(),
      name: p.name || '未命名线路',
      // 预设只负责聊天 API：地址、Key、主聊天模型。
      // 显式保存为空时保留空值，只有旧数据缺字段才回填默认值。
      baseUrl: typeof p.baseUrl === 'string' ? p.baseUrl : fallback.baseUrl,
      apiKey: p.apiKey || '',
      defaultModel: typeof p.defaultModel === 'string' ? cleanModelName(p.defaultModel) : fallback.defaultModel,
      visionModel: typeof p.visionModel === 'string' ? p.visionModel : '',
      readerModel: typeof p.readerModel === 'string' ? p.readerModel : ''
    };
  }

  function makeDefaultPreset() {
    const v = legacyValues();
    return {
      id: 'preset_default',
      name: '默认线路',
      baseUrl: v.baseUrl,
      apiKey: v.apiKey,
      defaultModel: v.defaultModel,
      visionModel: v.visionModel,
      readerModel: v.readerModel
    };
  }

  let presets = safeParse(localStorage.getItem(K_PRESETS), null);
  if (!Array.isArray(presets) || !presets.length) {
    presets = [makeDefaultPreset()];
    localStorage.setItem(K_PRESETS, JSON.stringify(presets));
  } else {
    presets = presets.map(normalizePreset);
  }

  let activeId = localStorage.getItem(K_ACTIVE) || '';
  if (!presets.some(p => p.id === activeId)) {
    activeId = presets[0].id;
    localStorage.setItem(K_ACTIVE, activeId);
  }
  ensureIds();

  let routes = safeParse(localStorage.getItem(K_ROUTES), null);
  if (!routes || typeof routes !== 'object') routes = {};
  if (!routes.memory || typeof routes.memory !== 'object') {
    routes.memory = { presetId: '', model: '', enabled: true };
  }
  ROUTE_KEYS.forEach(key => {
    if (!routes[key] || typeof routes[key] !== 'object') {
      routes[key] = { presetId: '', model: '', enabled: key === 'memory' };
    }
  });
  if (routes.memory.enabled === false) routes.memory.enabled = true;
  if (!routes.game || typeof routes.game !== 'object') routes.game = { presetId: '', model: '', enabled: true };
  routes.game.enabled = true;
  if (!routes.gameImage || typeof routes.gameImage !== 'object') routes.gameImage = { presetId: '', model: '', enabled: true };
  routes.gameImage.enabled = true;

  function persistPresets() {
    localStorage.setItem(K_PRESETS, JSON.stringify(presets));
    localStorage.setItem(K_ACTIVE, activeId);
    try { renderPresetCards(); } catch (e) {}
  }

  function persistRoutes() {
    localStorage.setItem(K_ROUTES, JSON.stringify(routes));
  }

  // 溢出库读完后再读一次，避免启动早期只拿到 localStorage 的旧预设。
  function reloadFromStorage() {
    const loadedPresets = safeParse(localStorage.getItem(K_PRESETS), null);
    if (Array.isArray(loadedPresets) && loadedPresets.length) {
      presets = loadedPresets.map(normalizePreset);
    }
    ensureIds();
    activeId = localStorage.getItem(K_ACTIVE) || activeId;
    if (!presets.some(p => p.id === activeId)) activeId = presets[0] ? presets[0].id : '';
    const loadedRoutes = safeParse(localStorage.getItem(K_ROUTES), null);
    routes = (loadedRoutes && typeof loadedRoutes === 'object') ? loadedRoutes : {};
    if (!routes.memory || typeof routes.memory !== 'object') routes.memory = { presetId: '', model: '', enabled: true };
    ROUTE_KEYS.forEach(key => {
      if (!routes[key] || typeof routes[key] !== 'object') {
        routes[key] = { presetId: '', model: '', enabled: key === 'memory' };
      }
    });
    if (routes.memory.enabled === false) routes.memory.enabled = true;
    if (!routes.game || typeof routes.game !== 'object') routes.game = { presetId: '', model: '', enabled: true };
    routes.game.enabled = true;
    if (!routes.gameImage || typeof routes.gameImage !== 'object') routes.gameImage = { presetId: '', model: '', enabled: true };
    routes.gameImage.enabled = true;
    renderSettings();
  }

  function getPreset(id) {
    return presets.find(p => p.id === id) || null;
  }

  function activePreset() {
    return getPreset(activeId) || presets[0] || null;
  }

  function fillSettingsForm(id) {
    const p = getPreset(id) || activePreset();
    if (!p) return;
    const nameEl = document.getElementById('api-preset-name-input');
    if (nameEl) nameEl.value = p.name || '';
    const baseEl = document.getElementById('api-base-input');
    if (baseEl) baseEl.value = p.baseUrl || '';
    const keyEl = document.getElementById('api-key-input');
    if (keyEl) keyEl.value = p.apiKey || '';
    const modelEl = document.getElementById('api-model-input');
    if (modelEl) modelEl.value = p.defaultModel || '';
    // 识图模型、阅读伴读模型不归预设管理，切换时保持原值。
  }

  function syncLegacy() {
    const p = activePreset();
    if (!p) return;
    const chatBase = p.baseUrl || 'https://api.deepseek.com/v1';
    const chatModel = p.defaultModel || 'deepseek-chat';
    if (window.appData) {
      window.appData.apiBase = chatBase;
      window.appData.apiKey = p.apiKey || '';
      window.appData.model = chatModel;
    }
    // 只同步聊天 API；识图 / 阅读伴读模型由各自输入框独立保存。
    localStorage.setItem('momo_api_base', chatBase);
    localStorage.setItem('momo_api_key', p.apiKey || '');
    localStorage.setItem('momo_api_model', chatModel);
  }

  function renderPresetSelect() {
    const sel = document.getElementById('api-preset-select');
    if (!sel) return;
    sel.innerHTML = presets.map(p =>
      '<option value="' + p.id + '">' + (p.name || '未命名线路') + '</option>'
    ).join('');
    sel.value = activeId;
  }

  function renderRoutes() {
    const routeSel = document.getElementById('api-route-memory-preset');
    if (routeSel) {
      routeSel.innerHTML = '<option value="">跟随当前预设</option>' +
        presets.map(p => '<option value="' + p.id + '">' + (p.name || '未命名线路') + '</option>').join('');
      routeSel.value = routes.memory.presetId || '';
    }
    const routeModel = document.getElementById('api-route-memory-model');
    if (routeModel) routeModel.value = routes.memory.model || '';

    const gameSel = document.getElementById('api-route-game-preset');
    if (gameSel) {
      gameSel.innerHTML = '<option value="">跟随当前预设</option>' +
        presets.map(p => '<option value="' + p.id + '">' + (p.name || '未命名线路') + '</option>').join('');
      gameSel.value = routes.game.presetId || '';
    }
    const gameModel = document.getElementById('api-route-game-model');
    if (gameModel) gameModel.value = routes.game.model || '';
    const gameStatus = document.getElementById('api-route-game-status');
    if (gameStatus) {
      const configured = !!(routes.game.presetId || (routes.game.model || '').trim());
      gameStatus.innerText = configured ? '已单独指定' : '跟随当前预设';
      gameStatus.style.color = configured ? '#07c160' : 'var(--color-text-secondary)';
    }

    const gameImageSel = document.getElementById('api-route-game-image-preset');
    if (gameImageSel) {
      gameImageSel.innerHTML = '<option value="">跟随游戏线路</option>' +
        presets.map(p => '<option value="' + p.id + '">' + (p.name || '未命名线路') + '</option>').join('');
      gameImageSel.value = routes.gameImage.presetId || '';
    }
    const gameImageModel = document.getElementById('api-route-game-image-model');
    if (gameImageModel) gameImageModel.value = routes.gameImage.model || '';
    const gameImageStatus = document.getElementById('api-route-game-image-status');
    if (gameImageStatus) {
      const model = (routes.gameImage.model || '').trim();
      gameImageStatus.innerText = model ? '已配置' : '待填生图模型';
      gameImageStatus.style.color = model ? '#07c160' : 'var(--color-text-secondary)';
    }

    const imageSel = document.getElementById('api-route-image-preset');
    if (imageSel) {
      imageSel.innerHTML = '<option value="">跟随当前预设</option>' +
        presets.map(p => '<option value="' + p.id + '">' + (p.name || '未命名线路') + '</option>').join('');
      imageSel.value = routes.image.presetId || '';
    }
    const imageModel = document.getElementById('api-route-image-model');
    if (imageModel) imageModel.value = routes.image.model || '';
    const imageStatus = document.getElementById('api-route-image-status');
    if (imageStatus) {
      const model = (routes.image.model || '').trim();
      imageStatus.innerText = model ? '已配置' : '待填生图模型';
      imageStatus.style.color = model ? '#07c160' : 'var(--color-text-secondary)';
    }
  }

  function renderSettings() {
    renderPresetSelect();
    renderProviderChips();
    renderPresetCards();
    fillSettingsForm(activeId);
    renderRoutes();
    syncLegacy();
    try {
      if (window.ModelProbe && typeof window.ModelProbe.renderApi === 'function') window.ModelProbe.renderApi();
    } catch (e) {}
  }

  function captureChatForm() {
    const p = activePreset();
    if (!p) return null;
    const nameEl = document.getElementById('api-preset-name-input');
    const baseEl = document.getElementById('api-base-input');
    const keyEl = document.getElementById('api-key-input');
    const modelEl = document.getElementById('api-model-input');
    p.name = (nameEl && nameEl.value.trim()) || p.name || '未命名线路';
    p.baseUrl = baseEl ? baseEl.value.trim() : '';
    p.apiKey = keyEl ? keyEl.value.trim() : '';
    p.defaultModel = modelEl ? cleanModelName(modelEl.value) : '';

    // 只保存聊天 API。识图 / 阅读伴读模型和功能路由不随预设切换。
    persistPresets();
    return p;
  }

  function captureForm() {
    const p = captureChatForm();
    if (!p) return null;

    const routeSel = document.getElementById('api-route-memory-preset');
    const routeModel = document.getElementById('api-route-memory-model');
    routes.memory = {
      presetId: routeSel ? routeSel.value : (routes.memory.presetId || ''),
      model: routeModel ? routeModel.value.trim() : (routes.memory.model || ''),
      enabled: true
    };

    const gameSel = document.getElementById('api-route-game-preset');
    const gameModel = document.getElementById('api-route-game-model');
    routes.game = {
      presetId: gameSel ? gameSel.value : (routes.game.presetId || ''),
      model: gameModel ? gameModel.value.trim() : (routes.game.model || ''),
      enabled: true
    };

    const gameImageSel = document.getElementById('api-route-game-image-preset');
    const gameImageModel = document.getElementById('api-route-game-image-model');
    routes.gameImage = {
      presetId: gameImageSel ? gameImageSel.value : (routes.gameImage.presetId || ''),
      model: gameImageModel ? gameImageModel.value.trim() : (routes.gameImage.model || ''),
      enabled: true
    };

    const imageSel = document.getElementById('api-route-image-preset');
    const imageModel = document.getElementById('api-route-image-model');
    routes.image = {
      presetId: imageSel ? imageSel.value : (routes.image.presetId || ''),
      model: imageModel ? imageModel.value.trim() : (routes.image.model || ''),
      enabled: true
    };

    persistRoutes();
    renderRoutes();
    return p;
  }

  function switchTo(id) {
    var p = getPreset(id);
    if (!p) return;
    // 切换动作统一走 activatePreset：先写回当前聊天配置，再切、再重画卡片
    activatePreset(p);
  }

  function createPreset() {
    try { captureChatForm(); } catch (e) {}
    // 新建即清空聊天 API 字段，方便直接填一套新线路。
    const p = normalizePreset({
      id: uid(),
      name: '新线路 ' + (presets.length + 1),
      baseUrl: '',
      apiKey: '',
      defaultModel: '',
      visionModel: '',
      readerModel: ''
    });
    presets.push(p);
    activeId = p.id;
    persistPresets();
    syncLegacy();
    renderPresetSelect();
    fillSettingsForm(activeId);
    // 只把新线路补进功能路由的下拉，不重置当前路由选择和模型输入。
    const routeSel = document.getElementById('api-route-memory-preset');
    if (routeSel) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name || '未命名线路';
      routeSel.appendChild(opt);
    }
    const imageSel = document.getElementById('api-route-image-preset');
    if (imageSel) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name || '未命名线路';
      imageSel.appendChild(opt);
    }
    const gameSel = document.getElementById('api-route-game-preset');
    if (gameSel) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name || '未命名线路';
      gameSel.appendChild(opt);
    }
    const gameImageSel = document.getElementById('api-route-game-image-preset');
    if (gameImageSel) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name || '未命名线路';
      gameImageSel.appendChild(opt);
    }
    const nameEl = document.getElementById('api-preset-name-input');
    if (nameEl) {
      nameEl.focus();
      try { nameEl.select(); } catch (e) {}
    }
  }

  function saveCurrentPreset() {
    const p = captureChatForm();
    if (!p) return;
    syncLegacy();
    renderPresetSelect();
    alert('已保存当前聊天预设：' + (p.name || '未命名线路'));
  }

  function deletePreset() {
    if (presets.length <= 1) {
      alert('至少保留一套 API 预设。');
      return;
    }
    const p = activePreset();
    if (!p) return;
    if (!confirm('删除预设「' + p.name + '」？\n\n不会删除聊天记录，但这个预设的地址和 Key 会被移除。')) return;
    presets = presets.filter(item => item.id !== p.id);
    if (routes.memory.presetId === p.id) routes.memory.presetId = '';
    if (routes.game.presetId === p.id) routes.game.presetId = '';
    if (routes.gameImage.presetId === p.id) routes.gameImage.presetId = '';
    if (routes.image.presetId === p.id) routes.image.presetId = '';
    activeId = presets[0].id;
    persistPresets();
    persistRoutes();
    syncLegacy();
    renderSettings();
  }

  function resolve(feature) {
    // 生图有独立的多套生图预设；没有加载独立模块时再退回旧的功能路由。
    if (feature === 'image' && window.ImagePresets && typeof window.ImagePresets.resolve === 'function') {
      return window.ImagePresets.resolve();
    }
    if (feature === 'gameImage') {
      const route = routes.gameImage || {};
      const gameRoute = routes.game || {};
      const routePreset = route.presetId ? getPreset(route.presetId) : (gameRoute.presetId ? getPreset(gameRoute.presetId) : null);
      const preset = routePreset || activePreset();
      if (!preset) {
        return { presetId: '', name: '', baseUrl: '', apiKey: '', model: '', feature: feature, source: 'missing' };
      }
      return {
        presetId: preset.id,
        name: preset.name,
        baseUrl: preset.baseUrl || '',
        apiKey: preset.apiKey || '',
        model: (route.model || '').trim(),
        feature: feature,
        source: route.presetId ? 'route' : (gameRoute.presetId ? 'game-route' : 'active')
      };
    }
    const route = routes[feature] || {};
    const routePreset = route.presetId ? getPreset(route.presetId) : null;
    const preset = routePreset || activePreset();
    if (!preset) {
      return { presetId: '', name: '', baseUrl: '', apiKey: '', model: '', feature: feature, source: 'missing' };
    }
    return {
      presetId: preset.id,
      name: preset.name,
      baseUrl: preset.baseUrl || '',
      apiKey: preset.apiKey || '',
      model: (route.model && route.model.trim()) || (feature === 'image' ? '' : (preset.defaultModel || 'deepseek-chat')),
      feature: feature,
      source: routePreset ? 'route' : 'active'
    };
  }

  window.ApiPresets = {
    list: () => presets.map(p => Object.assign({}, p)),
    active: () => {
      const p = activePreset();
      return p ? Object.assign({}, p) : null;
    },
    activeId: () => activeId,
    getRoutes: () => JSON.parse(JSON.stringify(routes)),
    resolve: resolve,
    reloadFromStorage: reloadFromStorage,
    renderSettings: renderSettings,
    fillSettingsForm: fillSettingsForm,
    captureForm: captureForm,
    captureChatForm: captureChatForm,
    syncLegacy: syncLegacy,
    switchTo: switchTo,
    create: createPreset,
    saveCurrent: saveCurrentPreset,
    remove: deletePreset
  };

  window.switchApiPreset = function(id) { switchTo(id); };
  window.createApiPreset = function() { createPreset(); };
  window.saveApiPreset = function() { saveCurrentPreset(); };
  window.deleteApiPreset = function() { deletePreset(); };
})();
