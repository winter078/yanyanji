// ==========================================================================
// 🐱 表情包与贴图系统 (1:1 高保真复刻 · 分组管理 / 颜文字 / 离线保真 / 双向神经常驻)
// ==========================================================================

let currentStickerCategory = '默认';
let currentDrawerCategory = '__all__';
let currentStickerSubTab = 'stickers'; // 'stickers' | 'kaomoji'
let isStickerManageMode = false;
let selectedStickerIds = new Set();
let currentStickerSearchKw = '';
let editingStickerId = null;
let pendingStickerImageData = '';
let stickerBatchItems = [];
let stickerBatchBusy = false;
const STICKER_BATCH_CHUNK = 12;

const KAOMOJI_LIBRARY = {
  "撒娇卖萌": ["(｡･ω･｡)ﾉ♡", "(っ˘з(˘⌣˘ )", "(⁄ ⁄•⁄ω⁄•⁄ ⁄)", "(,,•́ . •̀,,)", "₍ᐢ..ᐢ₎♡", "(✿◡‿◡)"],
  "委屈心碎": ["(つД\u0060)", "(ノへ￣、)", "(p′︵‵。)", "(｡í _ ì｡)", "(இдஇ; )", "(T_T)"],
  "炸毛咬人": ["ヽ(#\u0060Д´)ﾉ", "( \u0060皿´ )", "(ง •̀_•́)ง", "(╯°Д°)╯︵ ┻━┻", "(｀・ω・´)", "(*｀へ´*)"],
  "亲亲抱抱": ["(づ￣ ³￣)づ", "(*˘︶˘*).｡.:*♡", "(づ｡◕‿‿◕｡)づ", "(´ε｀ )♡", "(つ≧▽≦)つ"],
  "困觉摸鱼": ["(¯﹃¯...)", "( - . - )zzz", "(。-ω-)zzz", "(=￣ω￣=)", "_( :3」∠)_"]
};

// 获取已被user删除的黑名单 ID，防止删了又死灰复燃
function getDeletedStickerIds() {
  try {
    const raw = localStorage.getItem('momo_deleted_sticker_ids');
    if (raw) return new Set(JSON.parse(raw));
  } catch(e){}
  return new Set();
}

function addDeletedStickerId(id) {
  try {
    const deleted = getDeletedStickerIds();
    deleted.add(id);
    localStorage.setItem('momo_deleted_sticker_ids', JSON.stringify(Array.from(deleted)));
  } catch(e){}
}

function getStickerCategories() {
  const defaultCats = ['默认'];
  let cats = defaultCats;
  try {
    const saved = localStorage.getItem('momo_sticker_categories_v6');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) cats = parsed;
    }
  } catch(e){}
  if (!cats.length) cats = ['默认'];
  return cats;
}

function saveStickerCategories(cats) {
  try {
    localStorage.setItem('momo_sticker_categories_v6', JSON.stringify(cats));
  } catch(e){}
}

function isBuiltInStickerId(id) {
  return /^st_[1-4]$/.test(String(id || '')) || /^st_cat_momo_/.test(String(id || ''));
}

function getAllStickersData() {
  let list = [];
  let isNewVersion = false;
  try {
    const savedV10 = localStorage.getItem('momo_stickers_v10');
    if (savedV10) {
      const parsed = JSON.parse(savedV10);
      if (Array.isArray(parsed)) {
        list = parsed;
        isNewVersion = true;
      }
    }
  } catch(e){}

  const deletedIds = getDeletedStickerIds();

  // 上一版把早期预置表情归档后从可见库移除，误伤了用户的旧库存。
  // 这里只做一次恢复：当前库为空时，把归档的旧表情合并回来；用户后来再删就不会复活。
  if (isNewVersion && list.length === 0 && !localStorage.getItem('momo_stickers_presets_restored_v1')) {
    try {
      let recovered = [];
      const archivedRaw = localStorage.getItem('momo_stickers_presets_archived_v1');
      const archived = archivedRaw ? JSON.parse(archivedRaw) : [];
      if (Array.isArray(archived)) recovered = recovered.concat(archived);
      // 兼容早期只写在 v8/v7/momo_stickers 里的用户导入；只收非内置项。
      ['momo_stickers_v8', 'momo_stickers_v7', 'momo_stickers'].forEach(function (key) {
        try {
          const raw = localStorage.getItem(key);
          const legacy = raw ? JSON.parse(raw) : null;
          if (Array.isArray(legacy)) {
            recovered = recovered.concat(legacy
              .filter(s => s && s.name && s.url && !isBuiltInStickerId(s.id))
              .map((s, i) => Object.assign({}, s, { id: s.id || ('st_recovered_' + key + '_' + i) }))
            );
          }
        } catch (e) {}
      });
      if (recovered.length) {
        list = recovered;
        saveAllStickersData(list);
      }
      localStorage.setItem('momo_stickers_presets_restored_v1', '1');
    } catch(e){}
  }

  // 用户确认后的一次性清理：只移除代码预置 ID（st_1..4 / st_cat_momo_*），
  // 用户自己上传的 st_local_* / st_时间戳_* 不在匹配范围。清完不再恢复。
  if (!localStorage.getItem('momo_stickers_builtin_cleaned_v1')) {
    const builtins = list.filter(s => s && isBuiltInStickerId(s.id));
    if (builtins.length) {
      list = list.filter(s => !(s && isBuiltInStickerId(s.id)));
      saveAllStickersData(list);
    }
    try {
      localStorage.removeItem('momo_stickers_presets_archived_v1');
      localStorage.setItem('momo_stickers_presets_restored_v1', '1');
      localStorage.setItem('momo_stickers_builtin_cleaned_v1', '1');
    } catch(e){}
  }

  if (!isNewVersion) {
    let customList = [];
    try {
      const oldSaved = localStorage.getItem('momo_stickers_v8') || localStorage.getItem('momo_stickers_v7') || localStorage.getItem('momo_stickers');
      if (oldSaved) {
        const oldParsed = JSON.parse(oldSaved);
        if (Array.isArray(oldParsed)) {
          customList = oldParsed.filter(s => s && s.id && s.name && s.url && !isBuiltInStickerId(s.id));
        }
      }
    } catch(e){}

    // 旧版本只迁移用户自己存过的表情，不再把代码里的预设塞回来。
    list = customList;
    saveAllStickersData(list);

    try {
      localStorage.removeItem('momo_stickers_v8');
      localStorage.removeItem('momo_stickers_v7');
    } catch(e){}
  }

  const seenId = new Set();
  const seenName = new Set();
  const deduped = [];
  list.forEach(item => {
    if (!item || !item.id || !item.name || !item.url || deletedIds.has(item.id)) return;
    const name = String(item.name).trim();
    if (!name) return;
    if (!seenId.has(item.id) && !seenName.has(name)) {
      seenId.add(item.id);
      seenName.add(name);
      deduped.push({
        id: String(item.id),
        name: name,
        category: String(item.category || '默认'),
        url: String(item.url),
        note: String(item.note || '').trim()
      });
    }
  });

  return deduped;
}

function saveAllStickersData(list) {
  try {
    localStorage.setItem('momo_stickers_v10', JSON.stringify(list));
  } catch(e){
    console.warn('[Stickers] saveAllStickersData error', e);
  }
}

function findStickerById(id) {
  if (!id) return null;
  return getAllStickersData().find(s => s.id === String(id)) || null;
}

function findStickerByName(name) {
  const clean = String(name || '').replace(/[\[\]]/g, '').trim();
  if (!clean) return null;
  const list = getAllStickersData();
  return list.find(s => s.name === clean) ||
    list.find(s => s.name.includes(clean) || clean.includes(s.name)) ||
    null;
}

function parseStickerContent(content) {
  const raw = String(content || '').trim();
  if (!raw) return null;

  if (raw.startsWith('[STICKER:') && raw.endsWith(']')) {
    const body = raw.slice(9, -1);
    if (body.includes('|')) {
      const parts = body.split('|');
      const byId = findStickerById(parts[0]);
      const byName = findStickerByName(parts.slice(1).join('|'));
      return byId || byName || { name: parts.slice(1).join('|') || '表情包', url: '', category: '' };
    }
    const parts = body.split(':');
    const name = parts[0] || '表情包';
    const maybeUrl = parts.slice(1).join(':');
    const item = findStickerByName(name);
    return item || { name: name, url: maybeUrl || '', category: '' };
  }

  if ((raw.startsWith('[表情包:') || raw.startsWith('[表情:')) && raw.endsWith(']')) {
    const name = raw.replace(/^\[(表情包|表情):\s*/, '').replace(/\]$/, '').trim();
    const item = findStickerByName(name);
    return item || { name: name || '表情包', url: '', category: '' };
  }

  return null;
}

window.getAllStickersData = getAllStickersData;

window.getStickerDisplay = function(content) {
  const parsed = parseStickerContent(content);
  if (!parsed) return null;
  return {
    name: parsed.name || '表情包',
    category: parsed.category || '',
    note: parsed.note || '',
    url: parsed.url || ''
  };
};

window.getStickerSummaryForAi = function() {
  const list = getAllStickersData();
  if (!list || list.length === 0) return '暂无自定义表情包。';
  const catMap = {};
  list.forEach(s => {
    if (!catMap[s.category]) catMap[s.category] = [];
    catMap[s.category].push(s.note ? (s.name + '（' + s.note + '）') : s.name);
  });
  const lines = [];
  for (const cat in catMap) {
    lines.push('- 【' + cat + '组】: ' + catMap[cat].join('、 '));
  }
  return lines.join('\n');
};

window.findStickerUrlByName = function(name) {
  const item = findStickerByName(name);
  return item ? item.url : null;
};

// 聊天时如果模型支持看图，就把“她刚发的这一张”原图交给它；历史里的旧表情仍只送文字。
window.getStickerImageForAi = function(content) {
  const parsed = parseStickerContent(content);
  if (!parsed) return '';
  const item = (parsed.id ? findStickerById(parsed.id) : null) || findStickerByName(parsed.name);
  return String((item && item.url) || parsed.url || '');
};

// 上下文里的表情包只给模型看“名称/分类/说明”，用【表情包记录】标明这是系统标注，不是台词。
function stickerAiMeta(name, category, note) {
  const cleanName = String(name || '未知表情').trim() || '未知表情';
  const cat = String(category || '').trim();
  const extra = String(note || '').trim();
  return '【表情包记录：' + cleanName + (cat ? '（' + cat + '）' : '') + (extra ? '｜' + extra : '') + '】';
}

// 兼容模型把上下文里的标注当成台词照抄：把「表情包：xxx」/【表情包记录：xxx】统一还原成标准可渲染标签。
window.normalizeStickerMarkup = function(content) {
  const raw = String(content || '');
  if (!raw) return raw;
  return raw.replace(/[\[【「『“]\s*(?:系统标注[·・:：]?\s*)?(?:表情包记录|表情包|表情)\s*[：:]\s*([^\]】」』”\n]+?)\s*[\]】」』”]/g, function(_, name) {
    const clean = String(name || '').trim();
    return clean ? ('\n[表情包: ' + clean + ']\n') : '';
  });
};

// 渲染用：把正文里夹着的表情包标签拆出来，前面的话仍是文字气泡，表情单独成像。
window.splitStickerInlineParts = function(content) {
  const raw = String(content || '');
  if (!raw) return [];
  const re = /[\[【「『“]\s*(?:系统标注[·・:：]?\s*)?(?:表情包记录|表情包|表情)\s*[：:]\s*([^\]】」』”\n]+?)\s*[\]】」』”]/g;
  const parts = [];
  let last = 0;
  let m;
  while ((m = re.exec(raw)) !== null) {
    const before = raw.slice(last, m.index).replace(/[ \t]+$/, '').trim();
    if (before) parts.push({ type: 'text', text: before });
    const name = String(m[1] || '').trim();
    if (name) parts.push({ type: 'sticker', name: name });
    last = m.index + m[0].length;
  }
  const after = raw.slice(last).trim();
  if (after) parts.push({ type: 'text', text: after });
  return parts.length ? parts : [{ type: 'text', text: raw }];
};

// 聊天上下文里的旧表情只送文字：名称 / 分类 / 说明；只有“她刚发的这一张”会在请求里额外带原图，历史不重复喂图。
window.stickerContentToAiText = function(content) {
  let raw = String(content || '');
  if (!raw) return raw;

  // 旧记录/旧格式：模型曾经把「表情包：xxx」直接当正文存下来，喂给模型前也标成系统记录。
  raw = raw.replace(/[「“]\s*(?:表情包记录|表情包|表情)\s*[：:]\s*([^」”\n]+?)\s*[」”]/g, function(_, name) {
    return stickerAiMeta(name);
  });

  return raw
    .replace(/\[STICKER:([^\]]*)\]/g, function(_, body) {
      let name = body;
      let url = '';
      if (body.includes('|')) {
        const parts = body.split('|');
        name = parts.slice(1).join('|');
        const item = findStickerById(parts[0]) || findStickerByName(name);
        if (item) return stickerAiMeta(item.name, item.category, item.note);
        return stickerAiMeta(name);
      }
      if (body.includes(':') && /^(https?:|data:image)/.test(body.split(':').slice(1).join(':'))) {
        name = body.split(':')[0];
        url = body.split(':').slice(1).join(':');
      }
      const item = findStickerByName(name) || (url ? { name: name, category: '', note: '' } : null);
      if (!item) return stickerAiMeta(name);
      return stickerAiMeta(item.name, item.category, item.note);
    })
    .replace(/\[(?:表情包|表情):([^\]]*)\]/g, function(_, name) {
      const item = findStickerByName(name);
      if (!item) return stickerAiMeta(name);
      return stickerAiMeta(item.name, item.category, item.note);
    });
};

// ================= 抽屉与分类 Tab =================

window.toggleStickerDrawer = function() {
  const drawer = document.getElementById('sticker-drawer');
  if (!drawer) return;
  const pageChat = document.getElementById('page-chat');
  const isOpen = drawer.classList.contains('open');
  if (isOpen) {
    drawer.classList.remove('open');
    if (pageChat) pageChat.classList.remove('sticker-open');
    if (isStickerManageMode) window.toggleStickerManageMode();
  } else {
    const plusD = document.getElementById('plus-drawer');
    if (plusD) plusD.classList.remove('open');
    window.hideChatStickerSuggest && window.hideChatStickerSuggest();

    // 面板在输入栏下方展开，收起软键盘，输入栏留在面板上方
    const chatInput = document.getElementById('chat-input');
    if (chatInput && document.activeElement === chatInput) chatInput.blur();

    // 抽屉只负责「挑一张发出去」，管理相关的入口都在「微信-我-表情包库」
    currentStickerSearchKw = '';
    const searchBox = document.getElementById('sticker-search-input');
    if (searchBox) searchBox.value = '';

    drawer.classList.add('open');
    if (pageChat) pageChat.classList.add('sticker-open');
    window.initStickerCategoryTabs();
    window.renderStickers();
  }
};

// 「微信-我-表情包库」整页：导入 / 新建分类 / 管理 / 编辑 / 删除都在这里
window.renderStickerPage = function() {
  currentStickerSearchKw = '';
  const box = document.getElementById('sk-search');
  if (box) box.value = '';
  window.initStickerCategoryTabs();
  window.renderStickers();
};

function updateStickerDrawerHeader() {
  const all = getAllStickersData();
  const cats = getStickerCategories();
  const totalEl = document.getElementById('sticker-ref-total');
  const boundEl = document.getElementById('sticker-ref-bound');
  if (totalEl) totalEl.innerText = '常用表情（' + all.length + '）';
  if (boundEl) boundEl.innerText = '已绑定' + cats.length + '组';
}

function paintDrawerTabs() {
  const tabsBar = document.getElementById('sticker-category-tabs-bar');
  if (!tabsBar) return;
  tabsBar.innerHTML = '';

  const cats = getStickerCategories();
  const all = getAllStickersData();
  if (currentDrawerCategory !== '__all__' && !cats.includes(currentDrawerCategory)) {
    currentDrawerCategory = '__all__';
  }

  const items = [{ key: '__all__', label: '全部', count: all.length }];
  cats.forEach(cat => {
    items.push({
      key: cat,
      label: cat,
      count: all.filter(s => String(s.category || '默认') === cat).length
    });
  });

  items.forEach(item => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'sticker-ref-tab' + (item.key === currentDrawerCategory ? ' is-active' : '');
    tab.innerText = item.label + ' (' + item.count + ')';
    tab.title = item.label + ' · ' + item.count + ' 张';
    tab.onclick = () => {
      currentDrawerCategory = item.key;
      window.renderStickers();
    };
    tabsBar.appendChild(tab);
  });
}

function renderDrawerStickerPanel() {
  updateStickerDrawerHeader();
  paintDrawerTabs();

  const container = document.getElementById('sticker-list-container');
  if (!container) return;
  container.innerHTML = '';

  const all = getAllStickersData();
  let filtered = all;
  if (currentStickerSearchKw) {
    const kw = currentStickerSearchKw.toLowerCase();
    filtered = all.filter(s =>
      String(s.name || '').toLowerCase().includes(kw) ||
      String(s.note || '').toLowerCase().includes(kw) ||
      String(s.category || '').toLowerCase().includes(kw)
    );
  } else if (currentDrawerCategory !== '__all__') {
    filtered = all.filter(s => String(s.category || '默认') === currentDrawerCategory);
  }

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'sticker-ref-empty';
    empty.innerHTML = '<span class="sticker-ref-empty-icon">🐶</span>' +
      (currentStickerSearchKw
        ? '没有找到匹配「' + currentStickerSearchKw + '」的表情'
        : '这个分类还没有表情，点右上角「添加表情」导入一组吧');
    container.appendChild(empty);
    return;
  }

  filtered.forEach(s => {
    const card = document.createElement('div');
    card.className = 'sticker-ref-card';
    card.title = s.name + (s.note ? ' · ' + s.note : '');

    const img = document.createElement('img');
    img.src = s.url;
    img.alt = s.name || '表情包';
    img.loading = 'lazy';
    img.setAttribute('referrerpolicy', 'no-referrer');
    img.onerror = () => {
      img.onerror = null;
      img.remove();
      const ph = document.createElement('div');
      ph.style.cssText = 'flex:1; min-height:0; display:flex; align-items:center; justify-content:center; font-size:24px; color:#b0b0b6;';
      ph.innerText = '🐱';
      card.insertBefore(ph, card.firstChild);
    };
    card.appendChild(img);

    const label = document.createElement('div');
    label.className = 'sticker-ref-card-name';
    label.innerText = s.name || '表情包';
    card.appendChild(label);

    card.onclick = () => window.sendStickerMessage(s);
    container.appendChild(card);
  });
}

function paintCatTabs(barId, allowCreate) {
  const tabsBar = document.getElementById(barId);
  if (!tabsBar) return;
  tabsBar.innerHTML = '';

  const cats = getStickerCategories();
  if (!cats.includes(currentStickerCategory)) {
    currentStickerCategory = cats[0] || '默认';
  }

  cats.forEach(cat => {
    const tab = document.createElement('button');
    tab.type = 'button';
    const isAct = (cat === currentStickerCategory);
    tab.style.cssText = 'background: none; border: none; font-size: 14px; font-weight: ' + (isAct ? '800' : '500') + '; color: ' + (isAct ? 'var(--stickers-accent)' : 'var(--text-secondary)') + '; padding: 6px 4px 8px; cursor: pointer; white-space: nowrap; position: relative; transition: all 0.15s ease; flex-shrink: 0;';
    tab.innerText = cat;

    if (isAct) {
      const underline = document.createElement('div');
      underline.style.cssText = 'position: absolute; bottom: 0; left: 10%; width: 80%; height: 2.5px; background: var(--stickers-accent); border-radius: 2px;';
      tab.appendChild(underline);
    }

    tab.onclick = () => {
      currentStickerCategory = cat;
      window.initStickerCategoryTabs();
      window.renderStickers();
    };
    tabsBar.appendChild(tab);
  });

  if (!allowCreate) return;

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.style.cssText = 'background: var(--bg-surface); border: 1px solid var(--border-default); width: 26px; height: 26px; border-radius: 8px; color: var(--stickers-accent); font-size: 16px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-left: 4px;';
  addBtn.innerText = '+';
  addBtn.title = '新建分类';
  addBtn.onclick = () => window.openStickerNewCatModal();
  tabsBar.appendChild(addBtn);
}

window.initStickerCategoryTabs = function() {
  paintDrawerTabs();
  paintCatTabs('sk-cat-tabs', true);
};

// ================= 表情卡片列表 =================

function renderGridInto(containerId, opts) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';

  const manageHere = !!(opts && opts.manage && isStickerManageMode);
  const allList = getAllStickersData();
  let filtered = allList.filter(s => s.category === currentStickerCategory);

  if (currentStickerSearchKw) {
    const kw = currentStickerSearchKw.toLowerCase();
    filtered = allList.filter(s =>
      String(s.name || '').toLowerCase().includes(kw) ||
      String(s.note || '').toLowerCase().includes(kw) ||
      String(s.category || '').toLowerCase().includes(kw)
    );
  }

  // 首格：+ 上传 卡片（只有「表情包库」页里出现）
  if (opts && opts.upload && !manageHere && !currentStickerSearchKw) {
    const uploadCard = document.createElement('div');
    uploadCard.style.cssText = 'aspect-ratio: 1; background: var(--bg-surface); border: 1px dashed var(--border-default); border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; cursor: pointer; transition: all 0.15s ease;';
    uploadCard.innerHTML = '<span style="font-size: 24px; color: var(--stickers-accent); font-weight: 300;">+</span><span style="font-size: 11.5px; color: var(--text-secondary); font-weight: 600;">上传</span>';
    uploadCard.onclick = () => window.openStickerEditor();
    container.appendChild(uploadCard);
  }

  if (filtered.length === 0) {
    const emptyTip = document.createElement('div');
    emptyTip.style.cssText = 'grid-column: span 4; text-align: center; padding: 30px 10px; color: var(--text-muted); font-size: 13px; line-height: 1.7;';
    emptyTip.innerText = (opts && opts.upload)
      ? '这个分类下还没有表情。点「+ 上传」，给它选一张图，再写一个名字就行。'
      : '这个分类下还没有表情。去「微信 - 我 - 表情包库」加一张。';
    container.appendChild(emptyTip);
    return;
  }

  filtered.forEach(s => {
    const card = document.createElement('div');
    card.style.cssText = 'aspect-ratio: 1; background: var(--bg-surface); border: 1px solid var(--border-default); border-radius: 12px; position: relative; overflow: hidden; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.3);';

    const img = document.createElement('img');
    img.src = s.url;
    img.alt = s.name;
    img.setAttribute('referrerpolicy', 'no-referrer');
    img.style.cssText = 'width: 100%; height: 100%; object-fit: contain; padding: 4px; box-sizing: border-box; display: block;';
    img.onerror = () => {
      img.onerror = null;
      img.style.display = 'none';
      const placeholder = document.createElement('div');
      placeholder.style.cssText = 'font-size: 26px; color: var(--text-secondary); display: flex; align-items: center; justify-content: center; height: 100%;';
      placeholder.innerText = '🐱';
      card.appendChild(placeholder);
    };
    card.appendChild(img);

    const badge = document.createElement('div');
    badge.style.cssText = 'position: absolute; bottom: 4px; left: 4px; right: 4px; background: rgba(0,0,0,0.72); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); border-radius: 6px; padding: 2px 4px; font-size: 10px; color: #ffffff; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: none;';
    badge.innerText = s.name;
    card.appendChild(badge);

    if (manageHere) {
      const isSelected = selectedStickerIds.has(s.id);
      const checkCircle = document.createElement('div');
      checkCircle.style.cssText = 'position: absolute; top: 5px; right: 5px; width: 20px; height: 20px; border-radius: 50%; border: 1.5px solid ' + (isSelected ? 'var(--stickers-accent)' : 'var(--border-default)') + '; background: ' + (isSelected ? 'var(--stickers-accent)' : 'rgba(0,0,0,0.5)') + '; color: #ffffff; font-size: 11px; font-weight: 800; display: flex; align-items: center; justify-content: center; z-index: 10;';
      checkCircle.innerText = isSelected ? '✓' : '';
      card.appendChild(checkCircle);

      if (isSelected) {
        card.style.borderColor = 'var(--stickers-accent)';
        card.style.background = 'var(--stickers-accent-soft)';
      }

      card.onclick = (e) => {
        e.stopPropagation();
        if (selectedStickerIds.has(s.id)) selectedStickerIds.delete(s.id);
        else selectedStickerIds.add(s.id);
        updateManageToolbarUI();
        window.renderStickers();
      };
    } else {
      if (opts && opts.edit) {
        // 编辑入口：只改用户写的名称、分类和说明，不动图片。
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.style.cssText = 'position: absolute; top: 4px; left: 4px; width: 20px; height: 20px; border-radius: 50%; background: rgba(0,0,0,0.65); border: 1px solid var(--border-default); color: var(--stickers-accent); font-size: 11px; font-weight: 800; display: flex; align-items: center; justify-content: center; cursor: pointer; z-index: 10; opacity: 0.75;';
        editBtn.innerText = '✎';
        editBtn.title = '编辑名称 / 分类 / 说明';
        editBtn.onclick = (e) => {
          e.stopPropagation();
          window.openStickerEditor(s.id);
        };
        card.appendChild(editBtn);

        // 快捷一键删除叉叉
        const quickDelBtn = document.createElement('button');
        quickDelBtn.type = 'button';
        quickDelBtn.style.cssText = 'position: absolute; top: 4px; right: 4px; width: 20px; height: 20px; border-radius: 50%; background: rgba(0,0,0,0.65); border: 1px solid var(--border-default); color: var(--danger-primary); font-size: 11px; font-weight: 800; display: flex; align-items: center; justify-content: center; cursor: pointer; z-index: 10; opacity: 0.7;';
        quickDelBtn.innerText = '✕';
        quickDelBtn.title = '删除此表情包';
        quickDelBtn.onclick = (e) => {
          e.stopPropagation();
          window.deleteSingleSticker(s.id, s.name);
        };
        card.appendChild(quickDelBtn);
      }

      if (opts && opts.send) card.onclick = () => window.sendStickerMessage(s);
      else if (opts && opts.edit) card.onclick = () => window.openStickerEditor(s.id);
    }

    container.appendChild(card);
  });
}

window.renderStickers = function() {
  // 聊天表情键盘：白色分类面板 + 四列卡片
  renderDrawerStickerPanel();
  // 微信-我-表情包库：上传 / 编辑 / 删除 / 多选管理
  renderGridInto('sk-grid', { upload: true, edit: true, send: false, manage: true });
};

// 一键删除单个表情
window.deleteSingleSticker = function(stickerId, name) {
  if (!confirm('确定删除表情包「' + name + '」吗？')) return;
  addDeletedStickerId(stickerId);
  let list = getAllStickersData();
  list = list.filter(s => s.id !== stickerId);
  saveAllStickersData(list);
  window.renderStickers();
};

// 发送表情包：历史里只存 id + 名称，不存图片本体；全局库所有角色都能解析。
window.sendStickerMessage = function(sticker) {
  if (window.__groupMode && typeof window.groupSendStickerMessage === 'function') {
    window.groupSendStickerMessage(sticker);
    const drawer = document.getElementById('sticker-drawer');
    if (drawer && drawer.classList.contains('open')) window.toggleStickerDrawer();
    return;
  }
  const content = '[STICKER:' + sticker.id + '|' + sticker.name + ']';
  renderMessageBubble('user', content);
  appData.chatHistory.push({
    role: 'user',
    content: content,
    time: getNowStr()
  });
  safeSaveChatHistory();
  const drawer = document.getElementById('sticker-drawer');
  if (drawer && drawer.classList.contains('open')) window.toggleStickerDrawer();

  const chatInput = document.getElementById('chat-input');
  if (chatInput) chatInput.focus();
};

// ================= 管理模式 =================

window.toggleStickerManageMode = function() {
  isStickerManageMode = !isStickerManageMode;
  selectedStickerIds.clear();

  const manageBtn = document.getElementById('sk-manage-btn');
  const toolbar = document.getElementById('sk-manage-toolbar');

  if (isStickerManageMode) {
    if (manageBtn) {
      manageBtn.innerText = '完成';
      manageBtn.style.color = 'var(--danger-primary)';
    }
    if (toolbar) toolbar.style.display = 'flex';
  } else {
    if (manageBtn) {
      manageBtn.innerText = '管理';
      manageBtn.style.color = 'var(--text-secondary)';
    }
    if (toolbar) toolbar.style.display = 'none';
  }

  updateManageToolbarUI();
  window.renderStickers();
};

function updateManageToolbarUI() {
  const countLabel = document.getElementById('sk-sel-count');
  if (countLabel) countLabel.innerText = selectedStickerIds.size + ' 条';
}

window.toggleSelectAllStickers = function() {
  const allList = getAllStickersData();
  const currentList = allList.filter(s => s.category === currentStickerCategory);

  if (selectedStickerIds.size >= currentList.length) {
    selectedStickerIds.clear();
  } else {
    currentList.forEach(s => selectedStickerIds.add(s.id));
  }
  updateManageToolbarUI();
  window.renderStickers();
};

window.deleteSelectedStickers = function() {
  if (selectedStickerIds.size === 0) {
    alert('请先点击卡片勾选要删除的表情包哦。');
    return;
  }
  const deleteCount = selectedStickerIds.size;
  if (!confirm('确定删除选中的 ' + deleteCount + ' 个表情吗？')) return;

  selectedStickerIds.forEach(id => addDeletedStickerId(id));
  let list = getAllStickersData();
  list = list.filter(s => !selectedStickerIds.has(s.id));
  saveAllStickersData(list);
  selectedStickerIds.clear();
  updateManageToolbarUI();
  window.renderStickers();
  alert('✨ 已成功删除 ' + deleteCount + ' 个表情包！');
};

window.clearAllCurrentCategoryStickers = function() {
  if (!confirm('确定清空「' + currentStickerCategory + '」分类下的所有表情包吗？')) return;
  let list = getAllStickersData();
  const currentItems = list.filter(s => s.category === currentStickerCategory);
  currentItems.forEach(item => addDeletedStickerId(item.id));
  list = list.filter(s => s.category !== currentStickerCategory);
  saveAllStickersData(list);
  selectedStickerIds.clear();
  updateManageToolbarUI();
  window.renderStickers();
  alert('✨ 已清空「' + currentStickerCategory + '」分类下的所有表情！');
};

window.exportSelectedStickers = function() {
  const allList = getAllStickersData();
  let exportItems = [];
  if (selectedStickerIds.size > 0) {
    exportItems = allList.filter(s => selectedStickerIds.has(s.id));
  } else {
    exportItems = allList.filter(s => s.category === currentStickerCategory);
  }

  const jsonStr = JSON.stringify(exportItems, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '绪言与user表情包_' + currentStickerCategory + '_' + Date.now() + '.json';
  a.click();
  URL.revokeObjectURL(url);
};

window.openMoveStickersModal = function() {
  if (selectedStickerIds.size === 0) {
    alert('请先勾选要移动的表情包。');
    return;
  }
  const selectEl = document.getElementById('select-move-sticker-cat');
  if (selectEl) {
    selectEl.innerHTML = '';
    const cats = getStickerCategories();
    cats.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.innerText = c;
      if (c === currentStickerCategory) opt.disabled = true;
      selectEl.appendChild(opt);
    });
  }

  const tip = document.getElementById('sticker-move-count-tip');
  if (tip) tip.innerText = '将选中的 ' + selectedStickerIds.size + ' 条表情移动到：';

  const modal = document.getElementById('modal-sticker-move');
  if (modal) modal.style.display = 'flex';
};

window.closeStickerMoveModal = function() {
  const modal = document.getElementById('modal-sticker-move');
  if (modal) modal.style.display = 'none';
};

window.submitMoveSelectedStickers = function() {
  const targetCat = document.getElementById('select-move-sticker-cat').value;
  if (!targetCat) return;

  const list = getAllStickersData();
  list.forEach(s => {
    if (selectedStickerIds.has(s.id)) {
      s.category = targetCat;
    }
  });
  saveAllStickersData(list);
  window.closeStickerMoveModal();
  selectedStickerIds.clear();
  updateManageToolbarUI();
  window.renderStickers();
  alert('✨ 已成功移动到「' + targetCat + '」！');
};

window.openStickerNewCatModal = function() {
  const input = document.getElementById('input-new-cat-name');
  if (input) input.value = '';
  const modal = document.getElementById('modal-sticker-new-cat');
  const editor = document.getElementById('modal-sticker-editor');
  if (modal) {
    modal.style.zIndex = (editor && editor.style.display === 'flex') ? '700' : '';
    modal.style.display = 'flex';
  }
};

window.closeStickerNewCatModal = function() {
  const modal = document.getElementById('modal-sticker-new-cat');
  if (modal) {
    modal.style.display = 'none';
    modal.style.zIndex = '';
  }
};

window.submitAddNewStickerCategory = function() {
  const input = document.getElementById('input-new-cat-name');
  const catName = input ? input.value.trim() : '';
  if (!catName) {
    alert('分类名称不能为空哦。');
    return;
  }
  const cats = getStickerCategories();
  if (cats.includes(catName)) {
    alert('该分类已经存在啦。');
    return;
  }
  cats.push(catName);
  saveStickerCategories(cats);
  currentStickerCategory = catName;
  window.closeStickerNewCatModal();
  window.initStickerCategoryTabs();
  const editor = document.getElementById('modal-sticker-editor');
  if (editor && editor.style.display === 'flex') fillStickerEditorCategories(catName);
  window.renderStickers();
};

window.openStickerImportModal = function() {
  const select = document.getElementById('select-import-sticker-cat');
  if (select) {
    select.innerHTML = '';
    const cats = getStickerCategories();
    cats.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.innerText = c;
      if (c === currentStickerCategory) opt.selected = true;
      select.appendChild(opt);
    });
  }
  document.getElementById('input-import-sticker-name').value = '';
  document.getElementById('input-import-sticker-urls').value = '';

  const modal = document.getElementById('modal-sticker-import');
  if (modal) modal.style.display = 'flex';
};

window.closeStickerImportModal = function() {
  const modal = document.getElementById('modal-sticker-import');
  if (modal) modal.style.display = 'none';
};

function fillStickerEditorCategories(selectedCat) {
  const select = document.getElementById('select-editor-sticker-cat');
  if (!select) return;
  select.innerHTML = '';
  const cats = getStickerCategories();
  if (selectedCat && !cats.includes(selectedCat)) cats.push(selectedCat);
  cats.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.innerText = c;
    if (c === (selectedCat || currentStickerCategory)) opt.selected = true;
    select.appendChild(opt);
  });
}

function setStickerEditorPreview(dataUrl) {
  const preview = document.getElementById('sticker-editor-preview');
  const empty = document.getElementById('sticker-editor-empty');
  if (!preview || !empty) return;
  if (dataUrl) {
    preview.src = dataUrl;
    preview.style.display = 'block';
    empty.style.display = 'none';
  } else {
    preview.removeAttribute('src');
    preview.style.display = 'none';
    empty.style.display = 'flex';
  }
}

window.openStickerEditor = function(id) {
  editingStickerId = id || null;
  const item = id ? findStickerById(id) : null;
  pendingStickerImageData = item ? item.url : '';

  const title = document.getElementById('sticker-editor-title');
  const saveBtn = document.getElementById('btn-save-sticker');
  if (title) title.innerText = item ? '编辑表情包' : '新增表情包';
  if (saveBtn) saveBtn.innerText = item ? '保存修改' : '存进表情库';

  fillStickerEditorCategories(item ? item.category : currentStickerCategory);
  const nameInput = document.getElementById('input-editor-sticker-name');
  const noteInput = document.getElementById('input-editor-sticker-note');
  if (nameInput) nameInput.value = item ? item.name : '';
  if (noteInput) noteInput.value = item ? (item.note || '') : '';
  setStickerEditorPreview(pendingStickerImageData);

  const modal = document.getElementById('modal-sticker-editor');
  if (modal) modal.style.display = 'flex';
  const sheet = modal && modal.querySelector('.hero-modal-sheet');
  if (sheet) sheet.scrollTop = 0;
};

window.closeStickerEditor = function() {
  const modal = document.getElementById('modal-sticker-editor');
  if (modal) modal.style.display = 'none';
  editingStickerId = null;
  pendingStickerImageData = '';
};

// 本地图片统一压缩：GIF 保留动图；普通图缩到 360px，避免 base64 把 localStorage 撑爆。
function stickerFileToDataUrl(file) {
  return new Promise(function(resolve) {
    const reader = new FileReader();
    reader.onload = function(evt) {
      const raw = evt.target.result;
      if (file.type === 'image/gif' || !file.type || file.type.indexOf('image/') !== 0) {
        resolve(raw);
        return;
      }
      const img = new Image();
      img.onload = function() {
        try {
          const max = 360;
          const ratio = Math.min(1, max / Math.max(img.width || max, img.height || max));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round((img.width || max) * ratio));
          canvas.height = Math.max(1, Math.round((img.height || max) * ratio));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/png'));
        } catch (err) {
          resolve(raw);
        }
      };
      img.onerror = function() { resolve(raw); };
      img.src = raw;
    };
    reader.onerror = function() { resolve(''); };
    reader.readAsDataURL(file);
  });
}

window.handleImportSticker = function(e) {
  const files = e.target.files;
  if (!files || files.length === 0) return;
  const file = files[0];
  stickerFileToDataUrl(file).then(function(dataUrl) {
    if (!dataUrl) return;
    pendingStickerImageData = dataUrl;
    setStickerEditorPreview(dataUrl);
  });
  e.target.value = '';
};

window.submitStickerEditor = function() {
  const nameInput = document.getElementById('input-editor-sticker-name');
  const noteInput = document.getElementById('input-editor-sticker-note');
  const catSelect = document.getElementById('select-editor-sticker-cat');
  const name = nameInput ? nameInput.value.trim() : '';
  const note = noteInput ? noteInput.value.trim() : '';
  const category = (catSelect && catSelect.value) || currentStickerCategory || '默认';

  if (!name) {
    alert('请给这个表情包写一个名称。角色在聊天里只认这行字。');
    if (nameInput) nameInput.focus();
    return;
  }
  if (!pendingStickerImageData) {
    alert('请先选一张图片，再给它写名称。');
    return;
  }

  const list = getAllStickersData();
  const duplicate = list.find(s => s.name === name && s.id !== editingStickerId);
  if (duplicate) {
    alert('已经有一个叫「' + name + '」的表情包了，换个名字吧。');
    return;
  }

  const cats = getStickerCategories();
  if (!cats.includes(category)) {
    cats.push(category);
    saveStickerCategories(cats);
  }

  if (editingStickerId) {
    const item = list.find(s => s.id === editingStickerId);
    if (!item) {
      alert('这个表情包已经不在库里了。');
      return;
    }
    item.name = name;
    item.category = category;
    item.note = note;
    item.url = pendingStickerImageData;
  } else {
    list.unshift({
      id: 'st_local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name: name,
      category: category,
      note: note,
      url: pendingStickerImageData
    });
  }

  saveAllStickersData(list);
  currentStickerCategory = category;
  window.closeStickerEditor();
  window.initStickerCategoryTabs();
  window.renderStickers();
};

// ================= 批量导入：多选本地图片 → 自动名字 → 一次导入 =================

function stickerBatchEscape(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stickerNameFromFile(file, index) {
  const raw = String((file && file.name) || '').replace(/\.[^.]+$/, '').trim();
  let name = raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  const generic = /^(img|image|dsc|dscf|screenshot|screen shot|photo|pxl|mmexport|wechat|微信图片|未命名|无标题|untitled|sticker|表情包?)[\s_-]*\d*$/i;
  if (!name || generic.test(name) || name.length < 2) name = '表情' + String(index + 1).padStart(2, '0');
  return name.slice(0, 24);
}

function stickerBatchStatus(text) {
  const el = document.getElementById('batch-sticker-status');
  if (el) el.innerText = text;
}

function stickerBatchCategory() {
  const select = document.getElementById('select-batch-sticker-cat');
  return (select && select.value) || currentStickerCategory || '默认';
}

function fillStickerBatchCategories(selected) {
  const select = document.getElementById('select-batch-sticker-cat');
  if (!select) return;
  select.innerHTML = '';
  const cats = getStickerCategories();
  if (selected && !cats.includes(selected)) cats.push(selected);
  cats.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.innerText = c;
    if (c === (selected || currentStickerCategory)) opt.selected = true;
    select.appendChild(opt);
  });
}

function updateStickerBatchButtons() {
  const ai = document.getElementById('btn-batch-ai');
  const save = document.getElementById('btn-batch-import');
  const has = stickerBatchItems.length > 0;
  if (ai) {
    ai.disabled = !has || stickerBatchBusy;
    ai.style.opacity = (!has || stickerBatchBusy) ? '0.45' : '1';
    ai.innerText = stickerBatchBusy ? '正在识图…' : 'AI 起名';
  }
  if (save) {
    save.disabled = !has || stickerBatchBusy;
    save.style.opacity = (!has || stickerBatchBusy) ? '0.45' : '1';
  }
}

window.renderStickerBatchList = function() {
  const list = document.getElementById('batch-sticker-list');
  const count = document.getElementById('batch-sticker-count');
  if (!list) return;
  if (count) {
    const batches = Math.max(1, Math.ceil(stickerBatchItems.length / STICKER_BATCH_CHUNK));
    count.innerText = stickerBatchItems.length
      ? ('共 ' + stickerBatchItems.length + ' 张 · 预计 ' + batches + ' 次识图（每批最多 ' + STICKER_BATCH_CHUNK + ' 张）')
      : '还没有选图';
  }
  if (!stickerBatchItems.length) {
    list.innerHTML = '<div style="grid-column:1/-1; padding:26px 12px; text-align:center; color:var(--color-text-secondary); font-size:12.5px; border:1px dashed var(--border-default); border-radius:12px;">点下面的「选择图片」，一次选多张</div>';
    updateStickerBatchButtons();
    return;
  }
  list.innerHTML = stickerBatchItems.map(function(item, index) {
    return '<div style="border:1px solid var(--color-border); border-radius:12px; padding:8px; background:var(--bg-elevated-solid); min-width:0;">' +
      '<div style="position:relative; width:100%; aspect-ratio:1/1; border-radius:9px; overflow:hidden; background:var(--glass-faint);">' +
        '<img src="' + stickerBatchEscape(item.url) + '" alt="" style="width:100%; height:100%; object-fit:contain; display:block;" />' +
        '<button type="button" onclick="removeBatchSticker(' + index + ')" title="移除" style="position:absolute; top:4px; right:4px; width:22px; height:22px; border:none; border-radius:50%; background:rgba(0,0,0,0.55); color:#fff; font-size:13px; line-height:1; cursor:pointer;">×</button>' +
      '</div>' +
      '<input type="text" maxlength="24" value="' + stickerBatchEscape(item.name) + '" oninput="updateBatchStickerName(' + index + ', this.value)" style="width:100%; margin-top:7px; padding:7px 8px; border:1px solid var(--color-border); border-radius:8px; background:var(--bg-surface); color:var(--color-text-primary); font-size:12px; text-align:center; box-sizing:border-box;" />' +
    '</div>';
  }).join('');
  updateStickerBatchButtons();
};

window.openStickerBatchImport = function() {
  window.closeStickerImportModal();
  stickerBatchItems = [];
  stickerBatchBusy = false;
  fillStickerBatchCategories(currentStickerCategory || '默认');
  window.renderStickerBatchList();
  stickerBatchStatus('名字先按文件名填好；想更好听就点「AI 起名」，不想改也可以直接全部导入。');
  const modal = document.getElementById('modal-sticker-batch');
  if (modal) modal.style.display = 'flex';
};

window.closeStickerBatchImport = function() {
  const modal = document.getElementById('modal-sticker-batch');
  if (modal) modal.style.display = 'none';
};

window.handleBatchStickerFiles = function(e) {
  const fileList = e && e.target && e.target.files;
  if (!fileList || !fileList.length) return;
  const files = Array.from(fileList).filter(function(f) {
    return f && (!f.type || f.type.indexOf('image/') === 0);
  });
  if (e.target) e.target.value = '';
  if (!files.length) {
    alert('这些文件里没有图片。');
    return;
  }
  const baseIndex = stickerBatchItems.length;
  const remain = Math.max(0, 60 - baseIndex);
  if (!remain) {
    alert('这一批已经到 60 张上限了，先导入再选新的吧。');
    return;
  }
  if (files.length > remain) {
    alert('一次最多先收 60 张，这次只加前 ' + remain + ' 张。');
    files.length = remain;
  }
  stickerBatchStatus('正在读取 ' + files.length + ' 张图片…');
  window.renderStickerBatchList();
  (async function() {
    for (let i = 0; i < files.length; i++) {
      const dataUrl = await stickerFileToDataUrl(files[i]);
      if (!dataUrl) continue;
      stickerBatchItems.push({
        name: stickerNameFromFile(files[i], baseIndex + i),
        category: stickerBatchCategory(),
        note: '',
        url: dataUrl
      });
      if (i % 4 === 3 || i === files.length - 1) window.renderStickerBatchList();
    }
    stickerBatchStatus(stickerBatchItems.length
      ? ('已选 ' + stickerBatchItems.length + ' 张。名字不对可以点输入框改；不用写说明。')
      : '没有读到图片，换几张再试。');
    window.renderStickerBatchList();
  })();
};

window.updateBatchStickerName = function(index, value) {
  const item = stickerBatchItems[index];
  if (item) item.name = String(value || '').slice(0, 24);
};

window.removeBatchSticker = function(index) {
  stickerBatchItems.splice(index, 1);
  window.renderStickerBatchList();
  stickerBatchStatus(stickerBatchItems.length ? ('还剩 ' + stickerBatchItems.length + ' 张。') : '已经清空，重新选图吧。');
};

function stickerBatchVisionApi() {
  const app = window.appData || {};
  const key = String(app.apiKey || localStorage.getItem('momo_api_key') || '').trim();
  const base = String(app.apiBase || localStorage.getItem('momo_api_base') || '').trim();
  let model = String(app.visionModel || localStorage.getItem('momo_api_vision_model') || '').trim();
  if (!model) {
    const main = String(app.model || localStorage.getItem('momo_api_model') || '').trim();
    model = (main && !/deepseek|r1/i.test(main)) ? main : '[AG]gemini-3.8-flash-tiered';
  }
  if (!key || !base || !model) return null;
  let url = base.replace(/\/+$/, '');
  if (!url.endsWith('/chat/completions')) url += '/chat/completions';
  return { key: key, url: url, model: model };
}

function parseStickerNameReply(text, count) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const start = s.indexOf('[');
  const end = s.lastIndexOf(']');
  if (start < 0 || end <= start) return [];
  try {
    const arr = JSON.parse(s.slice(start, end + 1));
    if (!Array.isArray(arr)) return [];
    return arr.map(function(it) {
      const name = (typeof it === 'string') ? it : (it && (it.name || it.title || it.label));
      return String(name || '').replace(/[\[\]【】\r\n]/g, '').trim().slice(0, 24);
    }).slice(0, count);
  } catch (e) {
    return [];
  }
}

async function requestStickerNamesForBatch(chunk) {
  const api = stickerBatchVisionApi();
  if (!api) throw new Error('还没填 API Key 或接口地址');
  const count = chunk.length;
  const text = '下面按顺序给你 ' + count + ' 张表情包图片。请为每一张起一个 2～6 个中文字符的短名字，像角色平时会说的：' +
    '体现画面主体 + 情绪/动作，例如「猫猫无语」「兔兔生气」「狗头嘲讽」。' +
    '不要编号，不要解释画面，不要用引号，不要编不存在的字。' +
    '只返回 JSON 数组，长度必须正好是 ' + count + '，格式：[{"name":"猫猫无语"},{"name":"兔兔生气"}]。';
  const content = [{ type: 'text', text: text }];
  chunk.forEach(function(item, index) {
    content.push({ type: 'text', text: '第' + (index + 1) + '张：' });
    content.push({ type: 'image_url', image_url: { url: item.url } });
  });
  const controller = new AbortController();
  const timer = setTimeout(function() { controller.abort(); }, 60000);
  try {
    const res = await fetch(api.url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + api.key
      },
      body: JSON.stringify({
        model: api.model,
        stream: false,
        temperature: 0.25,
        max_tokens: Math.max(400, count * 45),
        messages: [
          { role: 'system', content: '你只负责给表情包起短名字，严格输出 JSON 数组，不解释。' },
          { role: 'user', content: content }
        ]
      })
    });
    if (!res.ok) {
      let body = '';
      try { body = await res.text(); } catch (e) {}
      throw new Error('识图接口 HTTP ' + res.status + (body ? ('：' + body.slice(0, 80)) : ''));
    }
    const data = await res.json();
    let reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (Array.isArray(reply)) reply = reply.map(function(c) { return c && c.text ? c.text : ''; }).join('');
    return parseStickerNameReply(reply, count);
  } finally {
    clearTimeout(timer);
  }
}

window.batchAiNameStickers = async function() {
  if (stickerBatchBusy || !stickerBatchItems.length) return;
  const api = stickerBatchVisionApi();
  if (!api) {
    alert('还没填 API Key / 接口地址，起不了名。先去设置里填好，或者直接用现在的文件名导入。');
    return;
  }
  stickerBatchBusy = true;
  updateStickerBatchButtons();
  const totalBatches = Math.ceil(stickerBatchItems.length / STICKER_BATCH_CHUNK);
  let done = 0;
  try {
    for (let start = 0; start < stickerBatchItems.length; start += STICKER_BATCH_CHUNK) {
      const chunk = stickerBatchItems.slice(start, start + STICKER_BATCH_CHUNK);
      done += 1;
      stickerBatchStatus('正在识图第 ' + done + ' / ' + totalBatches + ' 批（' + chunk.length + ' 张）…');
      const names = await requestStickerNamesForBatch(chunk);
      chunk.forEach(function(item, i) {
        if (names[i]) item.name = names[i];
      });
      window.renderStickerBatchList();
    }
    stickerBatchStatus('名字已经填好。扫一眼，不对的点输入框改，然后「全部导入」。');
  } catch (e) {
    stickerBatchStatus('这次识图没成功，名字先保留文件名；可以直接导入，也可以再点一次。');
    alert('AI 起名失败：' + (e && e.message ? e.message : e) + '\n名字已经保留，可以直接导入或手动改。');
  } finally {
    stickerBatchBusy = false;
    updateStickerBatchButtons();
  }
};

window.submitBatchStickers = function() {
  if (stickerBatchBusy || !stickerBatchItems.length) return;
  const category = stickerBatchCategory();
  const cats = getStickerCategories();
  if (!cats.includes(category)) {
    cats.push(category);
    saveStickerCategories(cats);
  }
  const list = getAllStickersData();
  const usedNames = new Set(list.map(function(s) { return String(s.name || '').trim(); }));
  const now = Date.now();
  let added = 0;
  stickerBatchItems.forEach(function(item, index) {
    if (!item.url) return;
    let base = String(item.name || '').replace(/[\[\]【】\r\n]/g, '').trim().slice(0, 24) || ('表情' + String(index + 1).padStart(2, '0'));
    let name = base;
    let n = 2;
    while (usedNames.has(name)) {
      name = (base + n).slice(0, 24);
      n += 1;
    }
    usedNames.add(name);
    list.unshift({
      id: 'st_batch_' + now + '_' + index + '_' + Math.random().toString(36).slice(2, 5),
      name: name,
      category: category,
      note: '',
      url: item.url
    });
    added += 1;
  });
  saveAllStickersData(list);
  currentStickerCategory = category;
  stickerBatchItems = [];
  window.closeStickerBatchImport();
  window.initStickerCategoryTabs();
  window.renderStickers();
  alert('已导入 ' + added + ' 个表情包到「' + category + '」。说明留空也没关系，角色已经能看原图。');
};

window.submitImportStickerUrls = function() {
  const targetCat = document.getElementById('select-import-sticker-cat').value || '默认';
  const defaultCustomName = document.getElementById('input-import-sticker-name').value.trim();
  const urlsText = document.getElementById('input-import-sticker-urls').value.trim();

  if (!urlsText) {
    alert('请粘贴图片 URL 链接或“名称 链接”文本哦。');
    return;
  }

  const rawLines = urlsText.split('\n').map(l => l.trim()).filter(Boolean);
  const parsedItems = [];

  for (let line of rawLines) {
    const urlMatch = line.match(/(https?:\/\/[^\s\"\'\<\>]+|data:image\/[^\s\"\'\<\>]+)/);
    if (urlMatch) {
      const url = urlMatch[1].trim();
      let name = line.replace(url, '').replace(/[，,：:\t]/g, ' ').trim();
      if (!name) {
        name = defaultCustomName ? (rawLines.length === 1 ? defaultCustomName : (defaultCustomName + '_' + (parsedItems.length + 1))) : ('贴图_' + (parsedItems.length + 1));
      }
      parsedItems.push({ name, url });
    }
  }

  if (parsedItems.length === 0) {
    alert('未能识别到有效的图片链接，请检查文本。');
    return;
  }

  const cats = getStickerCategories();
  if (!cats.includes(targetCat)) {
    cats.push(targetCat);
    saveStickerCategories(cats);
  }

  const list = getAllStickersData();
  parsedItems.forEach((item, idx) => {
    list.unshift({
      id: 'st_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 6),
      name: item.name,
      category: targetCat,
      note: '',
      url: item.url
    });
  });

  saveAllStickersData(list);
  currentStickerCategory = targetCat;
  window.closeStickerImportModal();
  window.initStickerCategoryTabs();
  window.renderStickers();
  alert('🎉 成功批量导入 ' + parsedItems.length + ' 个表情包到「' + targetCat + '」！');
};

window.handleSearchSticker = function(kw) {
  currentStickerSearchKw = kw.trim();
  window.renderStickers();
};

window.switchStickerSubTab = function(tabKey) {
  currentStickerSubTab = tabKey;
  const btnStickers = document.getElementById('btn-subtab-stickers');
  const btnKaomoji = document.getElementById('btn-subtab-kaomoji');
  const viewStickers = document.getElementById('sticker-tab-content-stickers');
  const viewKaomoji = document.getElementById('sticker-tab-content-kaomoji');

  if (tabKey === 'stickers') {
    if (btnStickers) btnStickers.classList.add('is-active');
    if (btnKaomoji) btnKaomoji.classList.remove('is-active');
    if (viewStickers) viewStickers.style.display = 'block';
    if (viewKaomoji) viewKaomoji.style.display = 'none';
  } else {
    if (btnStickers) btnStickers.classList.remove('is-active');
    if (btnKaomoji) btnKaomoji.classList.add('is-active');
    if (viewStickers) viewStickers.style.display = 'none';
    if (viewKaomoji) viewKaomoji.style.display = 'block';
    renderKaomojiView();
  }
};

function renderKaomojiView() {
  const chips = document.getElementById('kaomoji-category-chips');
  const grid = document.getElementById('kaomoji-grid-container');
  if (!chips || !grid) return;

  chips.innerHTML = '';
  grid.innerHTML = '';

  const catNames = Object.keys(KAOMOJI_LIBRARY);
  let activeCat = chips.getAttribute('data-active-cat') || catNames[0];

  catNames.forEach(name => {
    const chip = document.createElement('button');
    chip.type = 'button';
    const isAct = (name === activeCat);
    chip.style.cssText = 'padding: 5px 12px; border-radius: 14px; font-size: 12px; font-weight: ' + (isAct ? '700' : '500') + '; background: ' + (isAct ? 'var(--stickers-accent-soft)' : 'var(--bg-surface)') + '; border: 1px solid ' + (isAct ? 'var(--stickers-accent-border)' : 'var(--border-default)') + '; color: ' + (isAct ? 'var(--stickers-accent)' : 'var(--text-secondary)') + '; cursor: pointer; white-space: nowrap;';
    chip.innerText = name;
    chip.onclick = () => {
      chips.setAttribute('data-active-cat', name);
      renderKaomojiView();
    };
    chips.appendChild(chip);
  });

  const list = KAOMOJI_LIBRARY[activeCat] || [];
  list.forEach(k => {
    const item = document.createElement('div');
    item.style.cssText = 'background: var(--bg-surface); border: 1px solid var(--border-default); border-radius: 10px; padding: 12px 6px; text-align: center; font-size: 13.5px; color: var(--text-primary); cursor: pointer; transition: all 0.15s ease; box-shadow: 0 2px 6px rgba(0,0,0,0.25);';
    item.innerText = k;
    item.onclick = () => {
      const chatInput = document.getElementById('chat-input');
      if (chatInput) {
        chatInput.value = (chatInput.value ? chatInput.value + ' ' : '') + k;
        chatInput.focus();
      }
      window.toggleStickerDrawer();
    };
    grid.appendChild(item);
  });
}

window.addEventListener('DOMContentLoaded', () => {
  // 启动时归一化一次：迁移旧键、清走早期代码塞进来的预置表情（归档不删）。
  try { getAllStickersData(); } catch (e) { console.warn('[Stickers] init normalize error', e); }
  window.initStickerCategoryTabs();
});

/* ================= 打字联想表情（按关键词浮在输入框上方） ================= */
window.hideChatStickerSuggest = function() {
  const bar = document.getElementById('chat-sticker-suggest');
  if (!bar) return;
  bar.style.display = 'none';
  bar.innerHTML = '';
};

function extractStickerQuery(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  const parts = raw.split(/[\s，,。.!！?？、~～…;；:：""''「」『』（）()\[\]【】]+/).filter(Boolean);
  let q = parts.length ? parts[parts.length - 1] : raw;
  return q.slice(-12);
}

window.getStickerSuggestionsForText = function(text) {
  const q = extractStickerQuery(text);
  if (!q) return [];
  const lower = q.toLowerCase();
  const list = getAllStickersData();
  const scored = [];
  list.forEach(s => {
    if (!s || !s.url) return;
    const name = String(s.name || '').toLowerCase();
    const note = String(s.note || '').toLowerCase();
    const cat = String(s.category || '').toLowerCase();
    let score = 0;
    if (name === lower) score = 9;
    else if (name.includes(lower)) score = 7;
    else if (name.length >= 1 && lower.includes(name)) score = 5;
    else if (note.includes(lower)) score = 3;
    else if (cat.length >= 2 && (cat === lower || lower.includes(cat))) score = 2;
    if (score > 0) scored.push({ sticker: s, score: score });
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 6).map(x => x.sticker);
};

window.refreshChatStickerSuggestions = function(value) {
  const bar = document.getElementById('chat-sticker-suggest');
  if (!bar) return;
  const drawer = document.getElementById('sticker-drawer');
  if (drawer && drawer.classList.contains('open')) {
    window.hideChatStickerSuggest();
    return;
  }
  const input = document.getElementById('chat-input');
  const text = (value === undefined || value === null) ? (input ? input.value : '') : value;
  const list = window.getStickerSuggestionsForText(text);
  bar.innerHTML = '';
  if (!list.length) {
    bar.style.display = 'none';
    return;
  }
  list.forEach(s => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'chat-sticker-suggest-card';
    card.title = s.name || '表情包';
    card.setAttribute('aria-label', '发送表情 ' + (s.name || ''));
    const img = document.createElement('img');
    img.src = s.url;
    img.alt = s.name || '表情包';
    img.loading = 'lazy';
    img.setAttribute('referrerpolicy', 'no-referrer');
    img.onerror = () => { img.onerror = null; card.innerText = '🐱'; };
    card.appendChild(img);
    card.onclick = () => window.sendSuggestedSticker(s.id);
    bar.appendChild(card);
  });
  bar.style.display = 'flex';
};

window.sendSuggestedSticker = function(id) {
  const item = getAllStickersData().find(s => String(s.id) === String(id));
  if (!item) {
    window.hideChatStickerSuggest();
    return;
  }
  const input = document.getElementById('chat-input');
  if (input && input.value) {
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  window.hideChatStickerSuggest();
  window.sendStickerMessage(item);
};

function initChatStickerSuggestBinding() {
  const input = document.getElementById('chat-input');
  if (!input || input.__stickerSuggestBound) return;
  input.__stickerSuggestBound = true;
  let timer = null;
  const refresh = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => window.refreshChatStickerSuggestions(), 60);
  };
  input.addEventListener('input', refresh);
  input.addEventListener('compositionend', refresh);
  input.addEventListener('focus', () => {
    const drawer = document.getElementById('sticker-drawer');
    if (drawer && drawer.classList.contains('open')) window.toggleStickerDrawer();
    refresh();
  });
  const sendBtn = document.getElementById('chat-send-text-btn');
  if (sendBtn) sendBtn.addEventListener('click', () => setTimeout(window.hideChatStickerSuggest, 40));
}

initChatStickerSuggestBinding();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initChatStickerSuggestBinding);
} else {
  setTimeout(initChatStickerSuggestBinding, 200);
}
