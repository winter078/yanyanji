// ==========================================================================
// 📅 倒数日 Days Matter 核心逻辑 (纯正暗黑系 · 毫秒级编辑与周绪言实时神经同步)
// ==========================================================================

let daysMatterData = [];
let daysMatterCategories = [];
let daysMatterCategoriesReady = false;
let currentDmFilter = 'all';
let currentViewingDmId = null;
let editingDaysTargetId = null;
let dmEditingCatId = null;
let dmNewCatColor = '#ff6b8a';

const DM_CAT_KEY = 'momo_days_matter_categories';
const DM_CAT_COLORS = ['#ff6b8a', '#ffb454', '#7dd3fc', '#a78bfa', '#34d399', '#94a3b8'];

function dmEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// 初始化默认浪漫纪念日数据
function initDefaultDaysMatter() {
  const defaultItems = [
    {
      id: 'dm_1',
      title: '初次相遇',
      date: '2026-01-01',
      category: '',
      isPinned: true,
      note: '美好的故事从这一天开始。',
      customQuote: '日子一秒一秒数着，往后每天都有我陪你。'
    }
  ];

  try {
    const saved = localStorage.getItem('momo_days_matter_data');
    if (saved) {
      daysMatterData = JSON.parse(saved);
      if (!Array.isArray(daysMatterData) || daysMatterData.length === 0) {
        daysMatterData = defaultItems;
      }
    } else {
      daysMatterData = defaultItems;
    }
  } catch(e) {
    daysMatterData = defaultItems;
  }
}

function saveDaysMatterData() {
  try {
    localStorage.setItem('momo_days_matter_data', JSON.stringify(daysMatterData));
  } catch(e){}
}

// 分类是用户自己的数据；旧版那三个预设分类不再硬编码，也不再自动补回。
function normalizeDmCategory(c, idx) {
  if (!c || typeof c !== 'object') return null;
  const id = String(c.id || '').trim();
  const name = String(c.name || '').trim().slice(0, 24);
  if (!id || !name) return null;
  const color = /^#[0-9a-f]{3,8}$/i.test(String(c.color || '')) ? c.color : DM_CAT_COLORS[idx % DM_CAT_COLORS.length];
  return { id: id, name: name, emoji: String(c.emoji || '').slice(0, 4), color: color };
}

function initDaysMatterCategories() {
  if (daysMatterCategoriesReady) return;
  daysMatterCategoriesReady = true;
  let saved = null;
  try { saved = localStorage.getItem(DM_CAT_KEY); } catch(e) {}
  if (saved !== null) {
    try {
      const arr = JSON.parse(saved);
      daysMatterCategories = Array.isArray(arr)
        ? arr.map(normalizeDmCategory).filter(Boolean)
        : [];
    } catch(e) {
      daysMatterCategories = [];
    }
  } else {
    // 首次升级：不迁移旧分类，直接给用户一个空的自定义分类池
    daysMatterCategories = [];
    saveDaysMatterCategories();
  }
}

function saveDaysMatterCategories() {
  try {
    localStorage.setItem(DM_CAT_KEY, JSON.stringify(daysMatterCategories));
  } catch(e){}
}

function findDmCategory(id) {
  if (!id) return null;
  return daysMatterCategories.find(function (c) { return c.id === id; }) || null;
}

function dmCategoryCount(id) {
  return daysMatterData.filter(function (d) { return d.category === id; }).length;
}

function dmUncategorizedCount() {
  return daysMatterData.filter(function (d) { return !findDmCategory(d.category); }).length;
}

function refreshDmCategorySelect(selected) {
  const sel = document.getElementById('input-dm-cat');
  if (!sel) return;
  const cur = selected !== undefined ? selected : sel.value;
  sel.innerHTML = '<option value="">未分类</option>' + daysMatterCategories.map(function (c) {
    return '<option value="' + dmEsc(c.id) + '">' + dmEsc((c.emoji ? c.emoji + ' ' : '') + c.name) + '</option>';
  }).join('');
  sel.value = findDmCategory(cur) ? cur : '';
}

// 供全局/周绪言系统提示词调用的倒数日摘要提取器
window.getDaysMatterSummaryForAi = function() {
  initDefaultDaysMatter();
  if (!daysMatterData || daysMatterData.length === 0) return '暂无倒数日记录。';
  return daysMatterData.map(d => {
    const diff = calculateDaysDiff(d.date);
    const pinTag = d.isPinned ? '【置顶主纪念日】' : '';
    return `- ${pinTag}${d.title}：目标/起始日期为 ${d.date}，截至当前${diff.statusText} ${diff.days} 天。${d.note ? '【专属备忘: ' + d.note + '】' : ''}`;
  }).join('\n');
};

// 健壮计算辅助：防非法日期与时区抖动
function calculateDaysDiff(targetDateStr) {
  try {
    if (!targetDateStr) return { type: 'past', days: 0, statusText: '已经', fullStatus: '已经过去' };
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const cleanDate = targetDateStr.replace(/\//g, '-').trim();
    const parts = cleanDate.split('-');
    const y = parseInt(parts[0]) || now.getFullYear();
    const m = (parseInt(parts[1]) || 1) - 1;
    const d = parseInt(parts[2]) || 1;
    const target = new Date(y, m, d);

    const diffMs = today.getTime() - target.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays >= 0) {
      return {
        type: 'past',
        days: diffDays,
        statusText: '已经',
        fullStatus: '已经过去'
      };
    } else {
      return {
        type: 'future',
        days: Math.abs(diffDays),
        statusText: '还有',
        fullStatus: '距离还有'
      };
    }
  } catch(e) {
    return { type: 'past', days: 0, statusText: '已经', fullStatus: '已经过去' };
  }
}

// 渲染主界面
window.renderDaysMatter = function() {
  initDefaultDaysMatter();
  initDaysMatterCategories();
  if (typeof window.refreshDaysCoverWidgets === 'function') {
    try { window.refreshDaysCoverWidgets(); } catch (e) {}
  }
  const listContainer = document.getElementById('daysmatter-list-container');
  if (!listContainer) return;
  listContainer.innerHTML = '';

  // 过滤目标失效（例如分类被删）时回到全部
  if (currentDmFilter !== 'all' && currentDmFilter !== 'uncategorized' && !findDmCategory(currentDmFilter)) {
    currentDmFilter = 'all';
  }

  // 1. 置顶高光纪念日大卡片
  let pinnedItem = daysMatterData.find(d => d.isPinned) || daysMatterData[0];
  if (pinnedItem) {
    const heroDiff = calculateDaysDiff(pinnedItem.date);
    const heroCatEl = document.getElementById('dm-hero-category');
    const heroTitleEl = document.getElementById('dm-hero-title');
    const heroDateEl = document.getElementById('dm-hero-date');
    const heroNoteEl = document.getElementById('dm-hero-note');
    const heroStatusEl = document.getElementById('dm-hero-status');
    const heroCountEl = document.getElementById('dm-hero-count');

    if (heroCatEl) {
      const heroCat = findDmCategory(pinnedItem.category);
      heroCatEl.innerText = heroCat ? getCategoryName(pinnedItem.category) : '';
      heroCatEl.style.display = heroCat ? '' : 'none';
    }
    if (heroTitleEl) heroTitleEl.innerText = pinnedItem.title;
    if (heroDateEl) heroDateEl.innerText = (heroDiff.type === 'past' ? '起始：' : '目标：') + pinnedItem.date;
    if (heroNoteEl) heroNoteEl.innerText = pinnedItem.note ? `“${pinnedItem.note}”` : '';
    if (heroStatusEl) heroStatusEl.innerText = heroDiff.statusText;
    if (heroCountEl) heroCountEl.innerText = heroDiff.days;

    const heroBox = document.getElementById('daysmatter-hero-card');
    if (heroBox) {
      heroBox.onclick = () => window.openDaysDetailModal(pinnedItem.id);
    }
  }

  // 2. 分类胶囊栏由用户分类动态生成，整体换行，不横向滚动
  renderDmFilterBar();

  // 3. 过滤并按天数渲染列表
  let filtered = daysMatterData.slice();
  if (currentDmFilter === 'uncategorized') {
    filtered = filtered.filter(d => !findDmCategory(d.category));
  } else if (currentDmFilter !== 'all') {
    filtered = filtered.filter(d => d.category === currentDmFilter);
  }

  if (filtered.length === 0) {
    listContainer.innerHTML = '<div style="text-align:center; padding: 40px 10px; color: var(--text-muted); font-size: 13.5px;">该分类下暂无记录，点击右上角「+ 添加」记下一笔吧~</div>';
    return;
  }

  filtered.forEach(item => {
    const diff = calculateDaysDiff(item.date);
    const catColor = getCategoryColor(item.category);

    const card = document.createElement('div');
    card.className = 'dm-item-row';
    card.style.cssText = `
      border: 1px solid var(--border-default);
      border-radius: 14px;
      padding: 12px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: pointer;
      position: relative;
      overflow: hidden;
      transition: all 0.15s ease;
      box-shadow: 0 2px 8px rgba(0,0,0,0.25);
    `;

    // 左侧色条
    const stripe = document.createElement('div');
    stripe.style.cssText = `
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 4px;
      background: ${catColor};
    `;
    card.appendChild(stripe);

    const leftCol = document.createElement('div');
    leftCol.style.cssText = 'display: flex; flex-direction: column; gap: 3px; padding-left: 6px; flex: 1;';
    leftCol.innerHTML = `
      <div style="display: flex; align-items: center; gap: 6px;">
        <span style="font-size: 15px; font-weight: 700; color: var(--text-primary);">${dmEsc(item.title)}</span>
        ${item.isPinned ? '<span style="color: var(--days-accent); font-size: 11px;">📌</span>' : ''}
      </div>
      <div style="font-size: 12px; color: var(--text-muted);">${dmEsc(item.date)} ${item.note ? '· ' + dmEsc(item.note) : ''}</div>
    `;

    const rightActionBox = document.createElement('div');
    rightActionBox.style.cssText = 'display: flex; align-items: center; gap: 8px;';

    // 快捷行内编辑小笔头 (无需先点详情，随时一键直达编辑！)
    const editBtn = document.createElement('button');
    editBtn.style.cssText = 'background: var(--palace-highlight-soft); border: 1px solid var(--palace-highlight); color: var(--palace-highlight); width: 28px; height: 28px; border-radius: 8px; font-size: 13px; cursor: pointer; display: flex; align-items: center; justify-content: center;';
    editBtn.innerText = '✏️';
    editBtn.title = '编辑此条纪念日';
    editBtn.onclick = (e) => {
      e.stopPropagation();
      window.openDirectEditDaysModal(item.id);
    };

    const rightPill = document.createElement('div');
    rightPill.style.cssText = `
      display: flex;
      align-items: baseline;
      gap: 4px;
      background: var(--bg-base);
      border: 1px solid var(--border-default);
      border-radius: 10px;
      padding: 5px 10px;
    `;
    rightPill.innerHTML = `
      <span style="font-size: 11.5px; color: ${diff.type === 'past' ? 'var(--days-past-color)' : 'var(--days-future-color)'}; font-weight: 600;">${diff.statusText}</span>
      <span style="font-size: 20px; font-weight: 900; color: var(--text-primary); font-family: 'SF Pro Display', -apple-system, sans-serif;">${diff.days}</span>
      <span style="font-size: 10px; color: var(--text-muted); font-weight: 700;">天</span>
    `;

    rightActionBox.appendChild(editBtn);
    rightActionBox.appendChild(rightPill);

    card.appendChild(leftCol);
    card.appendChild(rightActionBox);

    // 点击卡片本体展开明信片详情
    card.onclick = () => window.openDaysDetailModal(item.id);

    listContainer.appendChild(card);
  });
};

function getCategoryName(cat) {
  const c = findDmCategory(cat);
  if (!c) return '未分类';
  return (c.emoji ? c.emoji + ' ' : '') + c.name;
}

function getCategoryColor(cat) {
  const c = findDmCategory(cat);
  return c ? c.color : 'var(--days-tag-other)';
}

function renderDmFilterBar() {
  const row = document.getElementById('dm-filter-row');
  if (!row) return;
  const parts = [];
  parts.push('<button type="button" class="dm-filter-pill' + (currentDmFilter === 'all' ? ' on' : '') + '" onclick="filterDaysMatter(\'all\')">全部 (' + daysMatterData.length + ')</button>');
  daysMatterCategories.forEach(function (c) {
    parts.push('<button type="button" class="dm-filter-pill' + (currentDmFilter === c.id ? ' on' : '') + '" onclick="filterDaysMatter(\'' + dmEsc(c.id) + '\')">' +
      dmEsc((c.emoji ? c.emoji + ' ' : '') + c.name) + '</button>');
  });
  const un = dmUncategorizedCount();
  if (daysMatterCategories.length && un > 0) {
    parts.push('<button type="button" class="dm-filter-pill' + (currentDmFilter === 'uncategorized' ? ' on' : '') + '" onclick="filterDaysMatter(\'uncategorized\')">未分类 (' + un + ')</button>');
  }
  parts.push('<button type="button" class="dm-filter-pill add" onclick="openDmCategoryManager()">＋ 分类</button>');
  row.innerHTML = parts.join('');
}

window.filterDaysMatter = function(catKey) {
  if (!catKey || catKey === 'all') {
    currentDmFilter = 'all';
  } else if (catKey === 'uncategorized') {
    currentDmFilter = 'uncategorized';
  } else if (findDmCategory(catKey)) {
    currentDmFilter = catKey;
  } else {
    currentDmFilter = 'all';
  }
  renderDaysMatter();
};

// ---------- 分类管理 ----------
window.openDmCategoryManager = function() {
  initDaysMatterCategories();
  dmEditingCatId = null;
  dmNewCatColor = dmNewCatColor || DM_CAT_COLORS[0];
  renderDmCatColorRow();
  renderDmCatManagerList();
  const modal = document.getElementById('modal-daysmatter-cats');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('open');
  }
};

window.closeDmCategoryManager = function() {
  const modal = document.getElementById('modal-daysmatter-cats');
  if (modal) {
    modal.classList.remove('open');
    modal.style.display = 'none';
  }
  dmEditingCatId = null;
  const hint = document.getElementById('dm-cat-hint');
  if (hint) hint.innerText = '';
  refreshDmCategorySelect();
  if (typeof window.renderDaysMatter === 'function') window.renderDaysMatter();
};

function renderDmCatColorRow() {
  const row = document.getElementById('dm-cat-color-row');
  if (!row) return;
  row.innerHTML = '<span style="font-size:10.5px;color:var(--color-text-secondary);margin-right:2px;">颜色</span>' + DM_CAT_COLORS.map(function (c) {
    return '<button type="button" class="dm-cat-color-swatch' + (dmNewCatColor === c ? ' sel' : '') + '" style="background:' + c + '" onclick="dmPickCatColor(\'' + c + '\')" aria-label="选择分类颜色"></button>';
  }).join('');
}

window.dmPickCatColor = function(color) {
  dmNewCatColor = color;
  renderDmCatColorRow();
};

function renderDmCatManagerList() {
  const list = document.getElementById('dm-cat-list');
  if (!list) return;
  if (!daysMatterCategories.length) {
    list.innerHTML = '<div class="dm-cat-empty">还没有分类。<br>给纪念日起一个只属于你的名字吧。</div>';
    return;
  }
  list.innerHTML = daysMatterCategories.map(function (c) {
    const count = dmCategoryCount(c.id);
    if (dmEditingCatId === c.id) {
      return '<div class="dm-cat-row">' +
        '<span class="dm-cat-dot" style="background:' + dmEsc(c.color) + '"></span>' +
        '<div class="dm-cat-meta"><input class="dm-cat-rename-input" id="dm-cat-rename-input" maxlength="12" value="' + dmEsc(c.name) + '" /></div>' +
        '<div class="dm-cat-actions"><button type="button" class="dm-cat-action" onclick="dmSaveCategoryRename(\'' + dmEsc(c.id) + '\')">保存</button><button type="button" class="dm-cat-action" onclick="dmCancelCategoryRename()">取消</button></div>' +
        '</div>';
    }
    return '<div class="dm-cat-row">' +
      '<span class="dm-cat-dot" style="background:' + dmEsc(c.color) + '"></span>' +
      '<div class="dm-cat-meta"><div class="dm-cat-name">' + dmEsc((c.emoji ? c.emoji + ' ' : '') + c.name) + '</div><div class="dm-cat-count">' + count + ' 条纪念日</div></div>' +
      '<div class="dm-cat-actions"><button type="button" class="dm-cat-action" onclick="dmRenameCategory(\'' + dmEsc(c.id) + '\')">改名</button><button type="button" class="dm-cat-action danger" onclick="dmDeleteCategory(\'' + dmEsc(c.id) + '\')">删除</button></div>' +
      '</div>';
  }).join('');
}

window.dmRenameCategory = function(id) {
  if (!findDmCategory(id)) return;
  dmEditingCatId = id;
  renderDmCatManagerList();
  const input = document.getElementById('dm-cat-rename-input');
  if (input) { input.focus(); input.select(); }
};

window.dmCancelCategoryRename = function() {
  dmEditingCatId = null;
  renderDmCatManagerList();
};

window.dmSaveCategoryRename = function(id) {
  const c = findDmCategory(id);
  const input = document.getElementById('dm-cat-rename-input');
  if (!c || !input) return;
  const name = input.value.trim().slice(0, 12);
  if (!name) {
    alert('分类名字不能是空的。');
    return;
  }
  if (daysMatterCategories.some(function (x) { return x.id !== id && x.name === name; })) {
    alert('已经有一个同名分类了。');
    return;
  }
  c.name = name;
  saveDaysMatterCategories();
  dmEditingCatId = null;
  renderDmCatManagerList();
  renderDmFilterBar();
  refreshDmCategorySelect();
  renderDaysMatter();
  const hint = document.getElementById('dm-cat-hint');
  if (hint) hint.innerText = '已改名为「' + name + '」';
};

window.dmAddCategory = function() {
  const nameEl = document.getElementById('input-dm-cat-name');
  const emojiEl = document.getElementById('input-dm-cat-emoji');
  if (!nameEl) return;
  const name = nameEl.value.trim().slice(0, 12);
  if (!name) {
    nameEl.focus();
    const hint = document.getElementById('dm-cat-hint');
    if (hint) hint.innerText = '先给分类起个名字吧。';
    return;
  }
  if (daysMatterCategories.some(function (c) { return c.name === name; })) {
    const hint = document.getElementById('dm-cat-hint');
    if (hint) hint.innerText = '「' + name + '」已经有了，换一个名字吧。';
    return;
  }
  const id = 'dc_' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36);
  const rawEmoji = (emojiEl ? emojiEl.value : '').trim();
  let emoji = '';
  try {
    if (rawEmoji && window.Intl && Intl.Segmenter) {
      const seg = new Intl.Segmenter('zh', { granularity: 'grapheme' });
      emoji = Array.from(seg.segment(rawEmoji))[0].segment;
    } else {
      emoji = Array.from(rawEmoji).slice(0, 1).join('');
    }
  } catch (e) {
    emoji = rawEmoji.slice(0, 4);
  }
  daysMatterCategories.push({ id: id, name: name, emoji: emoji, color: dmNewCatColor || DM_CAT_COLORS[0] });
  saveDaysMatterCategories();
  nameEl.value = '';
  if (emojiEl) emojiEl.value = '';
  dmNewCatColor = DM_CAT_COLORS[daysMatterCategories.length % DM_CAT_COLORS.length];
  renderDmCatColorRow();
  renderDmCatManagerList();
  renderDmFilterBar();
  refreshDmCategorySelect(id);
  renderDaysMatter();
  const hint = document.getElementById('dm-cat-hint');
  if (hint) hint.innerText = '已添加「' + name + '」，可以继续添加，或点右上角完成。';
  nameEl.focus();
};

window.dmDeleteCategory = function(id) {
  const c = findDmCategory(id);
  if (!c) return;
  const count = dmCategoryCount(id);
  const ok = confirm('删除「' + c.name + '」这个分类吗？\n里面 ' + count + ' 条纪念日会回到「未分类」，记录本身不会删除。');
  if (!ok) return;
  daysMatterData.forEach(function (d) { if (d.category === id) d.category = ''; });
  daysMatterCategories = daysMatterCategories.filter(function (x) { return x.id !== id; });
  if (currentDmFilter === id) currentDmFilter = 'all';
  if (dmEditingCatId === id) dmEditingCatId = null;
  saveDaysMatterData();
  saveDaysMatterCategories();
  renderDmCatManagerList();
  renderDmFilterBar();
  refreshDmCategorySelect();
  renderDaysMatter();
  const hint = document.getElementById('dm-cat-hint');
  if (hint) hint.innerText = '已删除「' + c.name + '」，' + count + ' 条记录已回到未分类。';
};


// 打开详情明信片弹窗
window.openDaysDetailModal = function(itemId) {
  const item = daysMatterData.find(d => d.id === itemId) || daysMatterData[0];
  if (!item) return;
  currentViewingDmId = item.id;

  const diff = calculateDaysDiff(item.date);
  const weeks = Math.floor(diff.days / 7);
  const months = Math.floor(diff.days / 30.4);
  const years = (diff.days / 365.25).toFixed(1);

  document.getElementById('dm-modal-cat-badge').innerText = getCategoryName(item.category);
  document.getElementById('dm-modal-title').innerText = item.title;
  document.getElementById('dm-modal-target-date').innerText = (diff.type === 'past' ? '起始日：' : '目标日：') + item.date;
  document.getElementById('dm-modal-status-text').innerText = diff.fullStatus;
  document.getElementById('dm-modal-big-days').innerText = diff.days;

  document.getElementById('dm-modal-weeks').innerText = weeks + ' 周';
  document.getElementById('dm-modal-months').innerText = months + ' 个月';
  document.getElementById('dm-modal-progress').innerText = diff.type === 'past' ? `第 ${Math.floor(years) + 1} 年` : `还差 ${years} 年`;

  let quote = item.customQuote || item.note;
  if (!quote) {
    if (diff.type === 'past') {
      quote = `从 ${item.date} 走到今天，已经整整 ${diff.days} 天了。不管是第几天，我眼里心里都只有你这一个。`;
    } else {
      quote = `距离 ${item.date} 还有 ${diff.days} 天。日子我都替你一秒一秒数着，那天全依着你。`;
    }
  }
  document.getElementById('dm-modal-xuyan-quote').innerText = `“${quote}”`;

  const pinBtn = document.getElementById('dm-modal-pin-btn');
  if (pinBtn) pinBtn.innerText = item.isPinned ? '取消置顶' : '设为置顶';

  const modal = document.getElementById('modal-daysmatter-detail');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('open');
  }
};

window.closeDaysDetailModal = function() {
  const modal = document.getElementById('modal-daysmatter-detail');
  if (modal) {
    modal.classList.remove('open');
    modal.style.display = 'none';
  }
};

// 一键直达编辑 (无论是从列表点 ✏️ 还是从详情点编辑，100% 灵敏打开！)
window.openDirectEditDaysModal = function(itemId) {
  const item = daysMatterData.find(d => d.id === itemId);
  if (!item) return;

  initDaysMatterCategories();
  editingDaysTargetId = item.id;
  window.closeDaysDetailModal();

  const titleEl = document.getElementById('modal-dm-form-title');
  if (titleEl) titleEl.innerText = '修改纪念 / 倒数日';

  document.getElementById('input-dm-title').value = item.title || '';
  document.getElementById('input-dm-date').value = item.date || '';
  refreshDmCategorySelect(item.category || '');
  document.getElementById('input-dm-note').value = item.note || '';
  document.getElementById('input-dm-pinned').checked = !!item.isPinned;

  const createModal = document.getElementById('modal-daysmatter-create');
  if (createModal) {
    createModal.style.display = 'flex';
    createModal.classList.add('open');
  }
};

// 详情明信片内部的编辑按钮
window.handleEditCurrentDaysItem = function() {
  if (!currentViewingDmId) return;
  window.openDirectEditDaysModal(currentViewingDmId);
};

// 置顶与删除
window.handlePinCurrentItem = function() {
  if (!currentViewingDmId) return;
  daysMatterData.forEach(d => {
    if (d.id === currentViewingDmId) d.isPinned = !d.isPinned;
    else d.isPinned = false;
  });
  saveDaysMatterData();
  window.closeDaysDetailModal();
  renderDaysMatter();
};

window.handleDeleteCurrentDaysItem = function() {
  if (!currentViewingDmId) return;
  if (confirm('确定从倒数日中移除这一天吗？')) {
    daysMatterData = daysMatterData.filter(d => d.id !== currentViewingDmId);
    saveDaysMatterData();
    window.closeDaysDetailModal();
    renderDaysMatter();
  }
};

// 新建弹窗
window.openCreateDaysModal = function() {
  initDaysMatterCategories();
  editingDaysTargetId = null;
  const titleEl = document.getElementById('modal-dm-form-title');
  if (titleEl) titleEl.innerText = '记录新的纪念 / 倒数日';

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  document.getElementById('input-dm-title').value = '';
  document.getElementById('input-dm-date').value = `${yyyy}-${mm}-${dd}`;
  refreshDmCategorySelect('');
  document.getElementById('input-dm-note').value = '';
  document.getElementById('input-dm-pinned').checked = false;

  const modal = document.getElementById('modal-daysmatter-create');
  if (modal) {
    modal.style.display = 'flex';
    modal.classList.add('open');
  }
};

window.closeCreateDaysModal = function() {
  const modal = document.getElementById('modal-daysmatter-create');
  if (modal) {
    modal.classList.remove('open');
    modal.style.display = 'none';
  }
  const catModal = document.getElementById('modal-daysmatter-cats');
  if (catModal) {
    catModal.classList.remove('open');
    catModal.style.display = 'none';
  }
  dmEditingCatId = null;
  editingDaysTargetId = null;
};

// 保存新建或修改
window.saveDaysMatterItem = function() {
  initDaysMatterCategories();
  const title = document.getElementById('input-dm-title').value.trim();
  const date = document.getElementById('input-dm-date').value;
  const selectedCat = document.getElementById('input-dm-cat').value;
  const category = findDmCategory(selectedCat) ? selectedCat : '';
  const note = document.getElementById('input-dm-note').value.trim();
  const isPinned = document.getElementById('input-dm-pinned').checked;
  const wasEditing = !!editingDaysTargetId;

  if (!title || !date) {
    alert('请把事件名称和日期填好哦，正等着给你数着呢。');
    return;
  }

  if (isPinned) {
    daysMatterData.forEach(d => d.isPinned = false);
  }

  if (wasEditing) {
    const target = daysMatterData.find(d => d.id === editingDaysTargetId);
    if (target) {
      target.title = title;
      target.date = date;
      target.category = category;
      target.note = note;
      target.isPinned = isPinned;
      delete target.customQuote;
    }
  } else {
    const newItem = {
      id: 'dm_' + Date.now(),
      title,
      date,
      category,
      isPinned,
      note
    };
    daysMatterData.unshift(newItem);
  }

  saveDaysMatterData();
  window.closeCreateDaysModal();
  renderDaysMatter();
  alert(wasEditing ? '✨ 纪念日与日期已更新！' : '✨ 已记录新的重要日子！');
};

// 页面加载自动就绪
window.addEventListener('DOMContentLoaded', () => {
  initDefaultDaysMatter();
  initDaysMatterCategories();
});
