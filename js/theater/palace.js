// 记忆宫殿与世界图书阁 (Bookshelf & Memory Palace)
    // ================= 世界图书架模式 (Bookshelf UI) 完整逻辑 =================
    let currentViewingBookId = null;
    let editingBookId = null;
    let editingEntryId = null;

    function palaceEsc(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function renderWorldBookshelf() {
      const grid = document.getElementById('world-books-grid');
      if (!grid) return;
      grid.innerHTML = '';

      if (!appData.worldBooks || appData.worldBooks.length === 0) {
        grid.innerHTML = '<div class="text-muted" style="grid-column: span 2; text-align: center; padding: 30px 10px;">书架空空的，点击右上角「+ 新建书卷」放上第一本书吧~</div>';
        return;
      }

      appData.worldBooks.forEach(book => {
        const item = document.createElement('div');
        item.className = 'book-shelf-item';
        item.style.userSelect = 'none';
        item.onclick = () => openBookDetail(book.id);

        const color = book.color || '#8b5cf6';
        item.innerHTML = `
          <div class="book-spine-line" style="background: ${color};"></div>
          <div>
            <div class="book-badge-tag" style="border-left: 3px solid ${color};">${book.entries ? book.entries.length : 0} 条规则</div>
            <div class="book-title-main" style="pointer-events: none;">${book.title}</div>
            <div class="book-desc-sub" style="pointer-events: none;">${book.desc || '专属记忆与约束书卷'}</div>
          </div>
          <div style="margin-top: 10px;">
            <button class="book-act-btn primary" style="width: 100%; justify-content: center; padding: 7px 0; font-size: 12px;" onclick="event.stopPropagation(); openBookDetail('${book.id}')">翻开书卷 · 编辑内容</button>
            <div class="book-footer-meta" style="margin-top: 6px;" onclick="event.stopPropagation()">
              <button class="book-act-btn" onclick="openEditBookModal('${book.id}')" title="修改书名与简介">✎ 修改本书</button>
              <button class="book-act-btn danger" onclick="deleteBook('${book.id}')" title="移除书卷">✕ 移除</button>
            </div>
          </div>
        `;
        grid.appendChild(item);
      });
    }

    function openBookDetail(bookId) {
      currentViewingBookId = bookId;
      const book = (appData.worldBooks || []).find(b => b.id === bookId);
      if (!book) return;

      document.getElementById('world-bookshelf-wrapper').style.display = 'none';
      const detailWrap = document.getElementById('world-book-detail-wrapper');
      detailWrap.style.display = 'flex';

      document.getElementById('book-detail-header-title').innerText = book.title;
      const metaCard = document.getElementById('book-detail-meta-card');
      const color = book.color || '#8b5cf6';
      metaCard.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <div class="text-primary" style="font-size: 16px; font-weight: 800;">${book.title}</div>
            <div class="text-secondary" style="font-size: 12px; margin-top: 4px;">${book.desc || '专属羁绊书卷'}</div>
          </div>
          <div style="display: flex; gap: 6px;">
            <button class="book-act-btn" onclick="openEditBookModal('${book.id}')">✎ 修改本书</button>
            <div class="book-badge-tag" style="background: ${color}33; color: ${color}; border: 1px solid ${color}66;">${book.entries ? book.entries.length : 0} 条规则</div>
          </div>
        </div>
      `;

      const listEl = document.getElementById('book-entries-list');
      listEl.innerHTML = '';

      if (!book.entries || book.entries.length === 0) {
        listEl.innerHTML = '<div class="text-muted" style="text-align: center; padding: 30px 10px;">书中还没有词条，点击右上角「+ 添加词条」写下专属设定吧~</div>';
        return;
      }

      book.entries.forEach(entry => {
        const card = document.createElement('div');
        card.className = 'entry-card-item';
        card.innerHTML = `
          <div class="entry-card-top">
            <span class="entry-card-title">📌 ${entry.title}</span>
            <div style="display: flex; gap: 6px;">
              <button class="book-act-btn primary" onclick="openEditEntryModal('${entry.id}')">✎ 编辑内容</button>
              <button class="book-act-btn danger" onclick="deleteEntry('${entry.id}')">✕</button>
            </div>
          </div>
          <div class="entry-card-content">${entry.content}</div>
        `;
        listEl.appendChild(card);
      });
    }

    function backToBookshelf() {
      document.getElementById('world-book-detail-wrapper').style.display = 'none';
      document.getElementById('world-bookshelf-wrapper').style.display = 'flex';
      renderWorldBookshelf();
    }

    function openCreateBookModal() {
      editingBookId = null;
      document.getElementById('modal-world-book-title').innerText = '新建世界书卷';
      document.getElementById('input-book-title').value = '';
      document.getElementById('input-book-desc').value = '';
      document.getElementById('input-book-initial-entry').value = '';
      document.getElementById('group-initial-entry').style.display = 'flex';
      document.getElementById('modal-world-book').classList.add('open');
    }

    function openEditBookModal(bookId) {
      editingBookId = bookId;
      const book = (appData.worldBooks || []).find(b => b.id === bookId);
      if (!book) return;

      document.getElementById('modal-world-book-title').innerText = '修改书卷信息';
      document.getElementById('input-book-title').value = book.title || '';
      document.getElementById('input-book-desc').value = book.desc || '';
      document.getElementById('group-initial-entry').style.display = 'none';

      const colorRadios = document.getElementsByName('book-color');
      for (let r of colorRadios) {
        r.checked = (r.value === book.color);
      }
      document.getElementById('modal-world-book').classList.add('open');
    }

    function closeCreateBookModal() {
      document.getElementById('modal-world-book').classList.remove('open');
    }

    function saveCreateBook() {
      const title = document.getElementById('input-book-title').value.trim();
      const desc = document.getElementById('input-book-desc').value.trim();
      const initEntry = (document.getElementById('input-book-initial-entry').value || '').trim();
      if (!title) {
        alert('书卷标题不能为空哦。');
        return;
      }

      const colorRadios = document.getElementsByName('book-color');
      let selectedColor = '#8b5cf6';
      for (let r of colorRadios) {
        if (r.checked) { selectedColor = r.value; break; }
      }

      if (!appData.worldBooks) appData.worldBooks = [];

      if (editingBookId) {
        // 修改已存在的书卷信息
        const b = appData.worldBooks.find(item => item.id === editingBookId);
        if (b) {
          b.title = title;
          b.desc = desc || '专属设定书卷';
          b.color = selectedColor;
        }
      } else {
        // 新建书卷
        const newEntries = [];
        if (initEntry) {
          newEntries.push({
            id: 'entry_' + Date.now(),
            title: title + ' · 核心设定',
            content: initEntry
          });
        }
        const newBook = {
          id: 'book_' + Date.now(),
          title,
          desc: desc || '专属设定书卷',
          color: selectedColor,
          entries: newEntries
        };
        appData.worldBooks.push(newBook);
      }

      localStorage.setItem('momo_world_books', JSON.stringify(appData.worldBooks)); if (typeof recordNeuralPulse === 'function') recordNeuralPulse('user在世界书里刻下了新的羁绊规则');
      closeCreateBookModal();

      if (editingBookId) {
        if (currentViewingBookId && editingBookId === currentViewingBookId) {
          openBookDetail(currentViewingBookId);
        } else {
          renderWorldBookshelf();
        }
        alert('书卷信息已更新！');
      } else {
        // 新建后直接翻开该书卷，方便user立刻编辑与添加更多词条
        const createdId = appData.worldBooks[appData.worldBooks.length - 1].id;
        openBookDetail(createdId);
        alert('「' + title + '」书卷已创建！已自动为你翻开本书，可以在此继续添加或修改词条规则~');
      }
    }

    function deleteBook(bookId) {
      if (confirm('确认将这本世界书从书架上移除吗？')) {
        appData.worldBooks = (appData.worldBooks || []).filter(b => b.id !== bookId);
        localStorage.setItem('momo_world_books', JSON.stringify(appData.worldBooks));
        renderWorldBookshelf();
      }
    }

    function openCreateEntryModal() {
      editingEntryId = null;
      document.getElementById('modal-world-entry-title').innerText = '添加规则词条';
      document.getElementById('input-entry-title').value = '';
      document.getElementById('input-entry-content').value = '';
      document.getElementById('modal-world-entry').classList.add('open');
    }

    function openEditEntryModal(entryId) {
      editingEntryId = entryId;
      const book = (appData.worldBooks || []).find(b => b.id === currentViewingBookId);
      if (!book) return;
      const entry = (book.entries || []).find(e => e.id === entryId);
      if (!entry) return;

      document.getElementById('modal-world-entry-title').innerText = '编辑规则词条';
      document.getElementById('input-entry-title').value = entry.title || '';
      document.getElementById('input-entry-content').value = entry.content || '';
      document.getElementById('modal-world-entry').classList.add('open');
    }

    function closeCreateEntryModal() {
      document.getElementById('modal-world-entry').classList.remove('open');
    }

    function saveCreateEntry() {
      const title = document.getElementById('input-entry-title').value.trim();
      const content = document.getElementById('input-entry-content').value.trim();
      if (!title || !content) {
        alert('词条名称和规则内容都得填上哦。');
        return;
      }

      const book = (appData.worldBooks || []).find(b => b.id === currentViewingBookId);
      if (!book) return;

      if (!book.entries) book.entries = [];

      if (editingEntryId) {
        // 编辑已有词条
        const e = book.entries.find(item => item.id === editingEntryId);
        if (e) {
          e.title = title;
          e.content = content;
        }
      } else {
        // 新增词条
        book.entries.push({
          id: 'entry_' + Date.now(),
          title,
          content
        });
      }

      localStorage.setItem('momo_world_books', JSON.stringify(appData.worldBooks));
      closeCreateEntryModal();
      openBookDetail(currentViewingBookId);
      alert('词条内容已成功更新并融入绪言大脑！');
    }

    function deleteEntry(entryId) {
      if (confirm('确认删除这条规则词条？')) {
        const book = (appData.worldBooks || []).find(b => b.id === currentViewingBookId);
        if (!book) return;
        book.entries = (book.entries || []).filter(e => e.id !== entryId);
        localStorage.setItem('momo_world_books', JSON.stringify(appData.worldBooks));
        openBookDetail(currentViewingBookId);
      }
    }

    // ================= 🏛️ 纯正暗黑系四大抽屉与多级递归记忆金字塔引擎 =================
    let currentPalaceTab = 'pen'; // 'pen' | 'wechat' | 'rp' | 'reader'
    let currentPalaceWechatScope = 'single'; // 'single' | 'group'
    let currentPalaceWechatTarget = '';
    let currentPalaceRoom = 'all'; // 'all' | living / bedroom / study / user / self / attic / windowsill
    let selectedPalaceCardIds = new Set();
    let expandedPalaceSourceKeys = new Set();
    let editingCardTargetId = null;

    const PALACE_WECHAT_VIEW_KEY = 'momo_palace_wechat_view';

    let palaceConfig = {
      mode: 'traditional',
      autoSummary: true,
      freq: 300,
      autoEvery: 24,
      pointer: 0,
      minWords: 100,
      maxWords: 250,
      customPrompt: '',
      readCorePrompt: true,
      wechatTargets: {}
    };

    function loadPalaceConfig() {
      try {
        const saved = localStorage.getItem('momo_palace_config');
        if (saved) palaceConfig = Object.assign(palaceConfig, JSON.parse(saved));
        if (!palaceConfig.wechatTargets || typeof palaceConfig.wechatTargets !== 'object') {
          palaceConfig.wechatTargets = {};
        }
      } catch(e){}
    }
    loadPalaceConfig();
    loadPalaceWechatView();

    function persistPalaceConfig() {
      localStorage.setItem('momo_palace_config', JSON.stringify(palaceConfig));
    }

    function savePalaceConfig() {
      const freqInput = document.getElementById('input-palace-freq');
      const autoEvery = freqInput ? Math.max(6, Math.min(60, parseInt(freqInput.value, 10) || 24)) : (palaceConfig.autoEvery || 24);
      if (currentPalaceTab === 'wechat') {
        const key = palaceWechatTargetKey();
        palaceConfig.wechatTargets[key] = Object.assign({}, palaceConfig.wechatTargets[key], { autoEvery: autoEvery });
      } else {
        palaceConfig.autoEvery = autoEvery;
      }
      persistPalaceConfig();
    }

    function palaceCharacters() {
      try { return (window.getCharacters && window.getCharacters()) || []; } catch (e) { return []; }
    }

    function palaceGroups() {
      try { return (window.getGroups && window.getGroups()) || []; } catch (e) { return []; }
    }

    function palaceActiveCharId() {
      try {
        const c = window.getActiveCharacter && window.getActiveCharacter();
        if (c && c.id) return c.id;
      } catch (e) {}
      return localStorage.getItem('momo_active_char') || ((palaceCharacters()[0] || {}).id) || '';
    }

    function palaceCharById(id) {
      return palaceCharacters().filter(c => c.id === id)[0] || null;
    }

    function palaceGroupById(id) {
      return palaceGroups().filter(g => g.id === id)[0] || null;
    }

    function palaceWechatTargetKey(scope, targetId) {
      const s = scope || currentPalaceWechatScope;
      const id = targetId === undefined ? currentPalaceWechatTarget : targetId;
      return 'wechat:' + s + ':' + (id || '');
    }

    function palaceCurrentWechatName() {
      if (currentPalaceWechatScope === 'group') {
        const g = palaceGroupById(currentPalaceWechatTarget);
        return g ? g.name : '未选择群聊';
      }
      const c = palaceCharById(currentPalaceWechatTarget);
      return c ? c.name : '未选择角色';
    }

    function ensurePalaceWechatTarget() {
      if (currentPalaceWechatScope === 'group') {
        const groups = palaceGroups();
        if (!palaceGroupById(currentPalaceWechatTarget)) {
          currentPalaceWechatTarget = groups[0] ? groups[0].id : '';
        }
      } else {
        if (!palaceCharById(currentPalaceWechatTarget)) {
          currentPalaceWechatTarget = palaceActiveCharId();
        }
      }
    }

    function loadPalaceWechatView() {
      try {
        const saved = JSON.parse(localStorage.getItem(PALACE_WECHAT_VIEW_KEY) || 'null');
        if (saved && (saved.scope === 'single' || saved.scope === 'group')) {
          currentPalaceWechatScope = saved.scope;
          currentPalaceWechatTarget = saved.targetId || '';
        }
      } catch (e) {}
      ensurePalaceWechatTarget();
    }

    function persistPalaceWechatView() {
      try {
        localStorage.setItem(PALACE_WECHAT_VIEW_KEY, JSON.stringify({
          scope: currentPalaceWechatScope,
          targetId: currentPalaceWechatTarget
        }));
      } catch (e) {}
    }

    function palaceTargetConfig() {
      if (currentPalaceTab !== 'wechat') {
        return {
          pointer: palaceConfig.pointer || 0,
          freq: palaceConfig.freq || 300,
          autoEvery: parseInt(palaceConfig.autoEvery, 10) || 24,
          minWords: palaceConfig.minWords || 100,
          maxWords: palaceConfig.maxWords || 250,
          customPrompt: palaceConfig.customPrompt || ''
        };
      }
      const key = palaceWechatTargetKey();
      const rec = palaceConfig.wechatTargets[key] || {};
      return {
        pointer: parseInt(rec.pointer, 10) || 0,
        freq: parseInt(rec.freq, 10) || palaceConfig.freq || 300,
        autoEvery: parseInt(rec.autoEvery, 10) || parseInt(palaceConfig.autoEvery, 10) || 24,
        minWords: parseInt(rec.minWords, 10) || palaceConfig.minWords || 100,
        maxWords: parseInt(rec.maxWords, 10) || palaceConfig.maxWords || 250,
        customPrompt: typeof rec.customPrompt === 'string' ? rec.customPrompt : ''
      };
    }

    function updatePalaceTargetConfig(patch) {
      if (currentPalaceTab !== 'wechat') {
        if (patch.pointer !== undefined) palaceConfig.pointer = patch.pointer;
        if (patch.freq !== undefined) palaceConfig.freq = patch.freq;
        if (patch.autoEvery !== undefined) palaceConfig.autoEvery = patch.autoEvery;
        if (patch.minWords !== undefined) palaceConfig.minWords = patch.minWords;
        if (patch.maxWords !== undefined) palaceConfig.maxWords = patch.maxWords;
        if (patch.customPrompt !== undefined) palaceConfig.customPrompt = patch.customPrompt;
        persistPalaceConfig();
        return;
      }
      const key = palaceWechatTargetKey();
      palaceConfig.wechatTargets[key] = Object.assign({}, palaceConfig.wechatTargets[key], patch);
      persistPalaceConfig();
    }

    function getCurrentPalaceTargetContext() {
      if (currentPalaceTab === 'wechat' || currentPalaceTab === 'pen') {
        ensurePalaceWechatTarget();
        if (currentPalaceWechatScope === 'group') {
          const g = palaceGroupById(currentPalaceWechatTarget);
          return { scope: 'group', id: currentPalaceWechatTarget, name: g ? g.name : '群聊', group: g, character: null };
        }
        const c = palaceCharById(currentPalaceWechatTarget);
        return { scope: 'single', id: currentPalaceWechatTarget, name: c ? c.name : '角色', group: null, character: c };
      }
      if (currentPalaceTab === 'rp') return { scope: 'rp', id: 'rp', name: '剧场跑团', group: null, character: null };
      if (currentPalaceTab === 'reader') return { scope: 'reader', id: 'reader', name: '小说伴读', group: null, character: null };
      return { scope: 'single', id: '', name: '角色', group: null, character: null };
    }

    function palaceScopeLabel() {
      const isGroup = currentPalaceWechatScope === 'group';
      const who = palaceCurrentWechatName();
      if (currentPalaceTab === 'pen') {
        return '亲笔 · ' + (isGroup ? '群聊' : '角色') + ' · ' + who;
      }
      return (isGroup ? '群聊 · ' : '单人私聊 · ') + who;
    }

    // 切换四大抽屉分类
    window.switchPalaceCategory = function(tabKey) {
      currentPalaceTab = tabKey;
      selectedPalaceCardIds.clear();
      if (tabKey === 'wechat' || tabKey === 'pen') {
        ensurePalaceWechatTarget();
        persistPalaceWechatView();
      }

      const tabs = ['pen', 'wechat', 'rp', 'reader'];
      tabs.forEach(t => {
        const btn = document.getElementById('palace-tab-' + t);
        if (btn) {
          btn.style.background = '';
          btn.style.border = '';
          btn.style.color = '';
          btn.classList.remove('active');
          btn.classList.add('palace-filter-btn');
          btn.classList.toggle('is-active', t === tabKey);
        }
      });

      const topActionBtn = document.getElementById('palace-top-action-btn');
      const controlPanel = document.getElementById('palace-software-control-panel');
      const label = document.getElementById('palace-current-category-label');
      const selectAllBtn = document.getElementById('palace-select-all-btn');
      if (selectAllBtn) selectAllBtn.style.display = 'none';

      if (tabKey === 'pen') {
        if (topActionBtn) {
          topActionBtn.innerText = '+ 亲笔记录';
          topActionBtn.style.color = 'var(--palace-highlight)';
        }
        if (controlPanel) controlPanel.style.display = 'none';
        if (label) label.innerText = palaceScopeLabel();
      } else {
        if (topActionBtn) {
          topActionBtn.innerText = '+ 手动添加';
          topActionBtn.style.color = 'var(--accent-primary)';
        }
        if (controlPanel) controlPanel.style.display = 'flex';

        if (tabKey === 'wechat') {
          if (label) label.innerText = (currentPalaceWechatScope === 'group' ? '群聊 · ' : '单人私聊 · ') + palaceCurrentWechatName();
        } else if (tabKey === 'rp') {
          if (label) label.innerText = '剧场跑团爱恋史诗';
        } else if (tabKey === 'reader') {
          if (label) label.innerText = '小说伴读与连载心印';
        }
      }

      renderPalaceWechatNav();
      renderPalaceMemories();
    };

    window.switchPalaceWechatScope = function(scope) {
      currentPalaceWechatScope = scope === 'group' ? 'group' : 'single';
      selectedPalaceCardIds.clear();
      ensurePalaceWechatTarget();
      persistPalaceWechatView();
      const label = document.getElementById('palace-current-category-label');
      if (label) label.innerText = palaceScopeLabel();
      renderPalaceWechatNav();
      renderPalaceMemories();
    };

    window.selectPalaceWechatTarget = function(targetId) {
      currentPalaceWechatTarget = targetId || '';
      selectedPalaceCardIds.clear();
      ensurePalaceWechatTarget();
      persistPalaceWechatView();
      const label = document.getElementById('palace-current-category-label');
      if (label) label.innerText = palaceScopeLabel();
      renderPalaceWechatNav();
      renderPalaceMemories();
    };

    function memoryInlineCard(card) {
      const title = palaceEsc(card.title || '记忆卡片');
      const body = palaceEsc(card.summary || card.content || '');
      const date = palaceEsc(card.dateStr || '');
      const tier = card.category === 'pen' ? '亲笔' : (card.level === 1 ? '合并归档' : (card.level >= 2 ? '合并归档 · 深层' : '记忆'));
      const tags = (card.tags || []).slice(0, 3).map(t => '<span class="memory-inline-tag">' + palaceEsc(t) + '</span>').join('');
      return '<div class="memory-inline-card" data-memory-id="' + palaceEsc(card.id) + '">' +
        '<div class="memory-inline-head">' +
          '<span class="memory-inline-tier">' + tier + '</span>' +
          '<span class="memory-inline-date">' + date + '</span>' +
        '</div>' +
        '<div class="memory-inline-title">' + title + '</div>' +
        '<div class="memory-inline-body">' + body + '</div>' +
        '<div class="memory-inline-foot">' +
          '<div class="memory-inline-tags">' + tags + '</div>' +
          '<button type="button" class="memory-inline-edit" data-memory-edit="' + palaceEsc(card.id) + '">编辑</button>' +
        '</div>' +
      '</div>';
    }

    function mountMemoryInline(pageId) {
      const page = document.getElementById(pageId || 'page-chat-setting-memory-card');
      if (!page) return false;
      const screen = page.querySelector('.ios-setting-screen');
      if (!screen) return false;
      const charId = palaceActiveCharId();
      const char = palaceCharById(charId);
      const cards = getPenCardsFor('single', charId).concat(getPalaceCardsFor('single', charId))
        .filter(c => c && c.status !== 'archived')
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      const name = char ? char.name : '当前角色';
      screen.innerHTML = '<div class="settings-inline-panel memory-inline">' +
        '<div class="settings-inline-tip">' + palaceEsc(name) + ' 专属的总结与亲笔，共 ' + cards.length + ' 张；只在这个角色的聊天里生效。</div>' +
        (cards.length
          ? '<div class="memory-inline-list">' + cards.map(memoryInlineCard).join('') + '</div>'
          : '<div class="memory-inline-empty">还没有记忆卡片。聊得久一点会自动总结，也可以手写一张亲笔。</div>') +
        '<button type="button" class="memory-inline-add" id="memory-inline-add">＋ 写一张亲笔</button>' +
      '</div>';
      Array.prototype.forEach.call(screen.querySelectorAll('[data-memory-edit]'), function (btn) {
        btn.addEventListener('click', function () {
          if (typeof window.openEditCardModal === 'function') window.openEditCardModal(btn.getAttribute('data-memory-edit'));
        });
      });
      const add = screen.querySelector('#memory-inline-add');
      if (add) add.addEventListener('click', function () {
        currentPalaceTab = 'pen';
        currentPalaceWechatScope = 'single';
        currentPalaceWechatTarget = charId;
        if (typeof window.openCreatePalaceModal === 'function') window.openCreatePalaceModal();
      });
      return true;
    }
    window.mountMemoryInline = mountMemoryInline;
    window.refreshMemoryInline = function () { mountMemoryInline('page-chat-setting-memory-card'); };

    window.openPalaceForSingle = function() {
      currentPalaceWechatScope = 'single';
      currentPalaceWechatTarget = palaceActiveCharId();
      persistPalaceWechatView();
      if (mountMemoryInline('page-chat-setting-memory-card')) {
        openPage('page-chat-setting-memory-card');
        return;
      }
      openPage('page-palace');
      window.switchPalaceCategory('wechat');
    };

    window.openPalaceForGroup = function(groupId) {
      const g = palaceGroupById(groupId || (window.__groupSettingsId || window.__groupMode));
      currentPalaceWechatScope = 'group';
      currentPalaceWechatTarget = g ? g.id : (palaceGroups()[0] || {}).id || '';
      persistPalaceWechatView();
      openPage('page-palace');
      window.switchPalaceCategory('wechat');
    };

    function palaceEsc(text) {
      return String(text == null ? '' : text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    let palaceTargetStripKey = '';
    let palaceTargetPickerQuery = '';
    let palaceTargetPickerData = [];

    function palaceTargetDisplayName(t) {
      return currentPalaceWechatScope === 'group' ? (t.name || '群聊') : (t.name || '角色');
    }

    function palaceTargetAvatarUrl(t) {
      if (currentPalaceWechatScope === 'group') {
        try {
          const members = (window.groupMemberCards && window.groupMemberCards(t)) || [];
          const first = members.filter(m => m && m.avatar)[0];
          if (first) return first.avatar;
        } catch (e) {}
        return '';
      }
      return t.avatar || '';
    }

    function palaceTargetCountFor(t, isPen) {
      return isPen
        ? getPenCardsFor(currentPalaceWechatScope, t.id).length
        : getPalaceCardsFor(currentPalaceWechatScope, t.id).length;
    }

    function palaceTargetStripCacheKey(targets, isPen) {
      return currentPalaceWechatScope + '|' + currentPalaceTab + '|' + (isPen ? 'pen' : 'summary') + '|' +
        targets.map(t => t.id + ':' + palaceTargetCountFor(t, isPen)).join(',');
    }

    function renderPalaceTargetStrip(targets, isPen) {
      const list = document.getElementById('palace-wechat-target-list');
      if (!list) return;
      const chips = targets.map(t => {
        const count = palaceTargetCountFor(t, isPen);
        const name = palaceTargetDisplayName(t);
        const active = t.id === currentPalaceWechatTarget;
        return '<button type="button" class="palace-target-chip' + (active ? ' is-active' : '') + '" data-target-id="' + palaceEsc(t.id) + '" onclick="window.selectPalaceWechatTarget(this.dataset.targetId)" title="' + palaceEsc(name) + '">' +
          '<span class="palace-target-name">' + palaceEsc(name) + '</span>' +
          (count ? '<span class="palace-target-count">' + count + '</span>' : '') +
          '</button>';
      }).join('');
      list.innerHTML = '<div class="palace-target-track" id="palace-target-track">' +
        '<div class="palace-target-pill" id="palace-target-pill" aria-hidden="true"></div>' +
        chips +
        '</div>';

      const allCount = document.getElementById('palace-target-all-count');
      if (allCount) allCount.innerText = targets.length;
      if (!list.__palaceTargetScrollBound) {
        list.__palaceTargetScrollBound = true;
        list.addEventListener('scroll', updatePalaceTargetStripFade, { passive: true });
      }
      if (!window.__palaceTargetResizeBound) {
        window.__palaceTargetResizeBound = true;
        window.addEventListener('resize', layoutPalaceTargetStrip);
      }
      requestAnimationFrame(() => {
        layoutPalaceTargetStrip();
        syncPalaceTargetPill(false);
      });
    }

    function layoutPalaceTargetStrip() {
      const strip = document.getElementById('palace-target-strip');
      const list = document.getElementById('palace-wechat-target-list');
      if (!strip || !list) return;
      const hasChips = !!list.querySelector('.palace-target-chip');
      if (!hasChips) {
        strip.classList.remove('has-all');
        list.classList.remove('is-fade-left', 'is-fade-right');
        return;
      }
      strip.classList.remove('has-all');
      const needsAll = list.scrollWidth > list.clientWidth + 2;
      strip.classList.toggle('has-all', needsAll);
      updatePalaceTargetStripFade();
    }

    function updatePalaceTargetStripFade() {
      const strip = document.getElementById('palace-target-strip');
      const list = document.getElementById('palace-wechat-target-list');
      if (!strip || !list) return;
      list.classList.remove('is-fade-left', 'is-fade-right');
      const chips = list.querySelectorAll('.palace-target-chip');
      if (!chips.length) return;
      const viewLeft = list.scrollLeft;
      const viewRight = viewLeft + list.clientWidth;
      chips.forEach(chip => {
        const left = chip.offsetLeft;
        const right = left + chip.offsetWidth;
        const fullyVisible = left >= viewLeft - 1 && right <= viewRight + 1;
        const peekingAtLeft = left < viewLeft - 1 && right > viewLeft + 2;
        chip.classList.toggle('is-occluded', !fullyVisible && !peekingAtLeft);
      });
    }

    function syncPalaceTargetPill(animate) {
      const list = document.getElementById('palace-wechat-target-list');
      const track = document.getElementById('palace-target-track');
      const pill = document.getElementById('palace-target-pill');
      if (!list || !track || !pill) return;
      const btn = track.querySelector('.palace-target-chip.is-active');
      if (!btn) {
        pill.style.opacity = '0';
        return;
      }
      const left = btn.offsetLeft;
      const width = btn.offsetWidth;
      const viewLeft = list.scrollLeft;
      const viewRight = viewLeft + list.clientWidth;
      const fullyVisible = left >= viewLeft + 4 && left + width <= viewRight - 4;
      if (animate && !fullyVisible) {
        const targetScroll = Math.max(0, Math.min(list.scrollWidth - list.clientWidth, left - Math.max(0, (list.clientWidth - width) / 2)));
        list.scrollLeft = targetScroll;
      }
      if (!animate || !fullyVisible) {
        pill.style.transition = 'none';
        pill.style.left = left + 'px';
        pill.style.width = width + 'px';
        pill.style.opacity = '1';
        requestAnimationFrame(() => { pill.style.transition = ''; });
      } else {
        pill.style.left = left + 'px';
        pill.style.width = width + 'px';
        pill.style.opacity = '1';
      }
      updatePalaceTargetStripFade();
    }

    function renderPalaceTargetPickerList() {
      const list = document.getElementById('palace-target-sheet-list');
      if (!list) return;
      const isPen = currentPalaceTab === 'pen';
      const query = palaceTargetPickerQuery.trim().toLowerCase();
      const items = palaceTargetPickerData.filter(d => !query || d.name.toLowerCase().indexOf(query) >= 0);
      if (!items.length) {
        list.innerHTML = '<div class="palace-target-sheet-empty">没有找到匹配的' + (currentPalaceWechatScope === 'group' ? '群聊' : '角色') + '。</div>';
        return;
      }
      list.innerHTML = items.map(d => {
        const active = d.id === currentPalaceWechatTarget;
        const meta = d.count ? (d.count + ' 篇') : (isPen ? '暂无亲笔' : '暂无总结');
        return '<button type="button" class="palace-target-sheet-row' + (active ? ' is-active' : '') + '" data-id="' + palaceEsc(d.id) + '" onclick="window.selectPalaceWechatTargetFromPicker(this.dataset.id)">' +
          '<span class="palace-target-sheet-avatar">' + palaceEsc(d.name.slice(0, 1)) +
          (d.avatar ? '<img src="' + palaceEsc(d.avatar) + '" alt="" onerror="this.remove()" />' : '') +
          '</span>' +
          '<span class="palace-target-sheet-name">' + palaceEsc(d.name) + '</span>' +
          '<span class="palace-target-sheet-meta">' + palaceEsc(meta) + '</span>' +
          (active ? '<span class="palace-target-sheet-current">当前</span>' : '') +
          '</button>';
      }).join('');
    }

    window.openPalaceTargetPicker = function() {
      ensurePalaceWechatTarget();
      const targets = currentPalaceWechatScope === 'group' ? palaceGroups() : palaceCharacters();
      if (!targets.length) return;
      const isPen = currentPalaceTab === 'pen';
      const isGroup = currentPalaceWechatScope === 'group';
      palaceTargetPickerQuery = '';
      palaceTargetPickerData = targets.map(t => ({
        id: t.id,
        name: palaceTargetDisplayName(t),
        avatar: palaceTargetAvatarUrl(t),
        count: palaceTargetCountFor(t, isPen)
      }));
      const title = document.getElementById('palace-target-sheet-title');
      const sub = document.getElementById('palace-target-sheet-sub');
      const searchWrap = document.getElementById('palace-target-sheet-search-wrap');
      const search = document.getElementById('palace-target-sheet-search');
      if (title) title.innerText = isGroup ? '全部群聊' : '全部角色';
      if (sub) sub.innerText = '共 ' + targets.length + ' 个' + (isGroup ? '群聊' : '角色');
      if (searchWrap) searchWrap.classList.toggle('is-hidden', targets.length <= 8);
      if (search) {
        search.value = '';
        search.placeholder = isGroup ? '搜索群聊' : '搜索角色';
      }
      renderPalaceTargetPickerList();
      const sheet = document.getElementById('palace-target-sheet');
      if (sheet) sheet.classList.add('open');
    };

    window.closePalaceTargetPicker = function() {
      const sheet = document.getElementById('palace-target-sheet');
      if (sheet) sheet.classList.remove('open');
    };

    window.filterPalaceTargetPicker = function(value) {
      palaceTargetPickerQuery = String(value || '');
      renderPalaceTargetPickerList();
    };

    window.selectPalaceWechatTargetFromPicker = function(id) {
      window.closePalaceTargetPicker();
      window.selectPalaceWechatTarget(id);
    };

    function renderPalaceWechatNav() {
      const panel = document.getElementById('palace-wechat-scope-panel');
      if (!panel) return;
      const isPen = currentPalaceTab === 'pen';
      panel.style.display = (currentPalaceTab === 'wechat' || isPen) ? 'flex' : 'none';
      if (currentPalaceTab !== 'wechat' && !isPen) return;
      ensurePalaceWechatTarget();
      const singleBtn = document.getElementById('palace-wechat-scope-single');
      const groupBtn = document.getElementById('palace-wechat-scope-group');
      const list = document.getElementById('palace-wechat-target-list');
      const hint = document.getElementById('palace-wechat-scope-hint');
      if (singleBtn) {
        singleBtn.innerText = isPen ? '角色' : '单人私聊';
        singleBtn.classList.toggle('is-active', currentPalaceWechatScope === 'single');
      }
      if (groupBtn) {
        groupBtn.innerText = '群聊';
        groupBtn.classList.toggle('is-active', currentPalaceWechatScope === 'group');
      }
      if (hint) {
        hint.innerText = isPen
          ? '亲笔按角色 / 群聊分开保存：写在这个角色或这个群名下的内容，只会进入对应的对话。'
          : '下面选具体对象。每个角色 / 每个群各有一套自己的总结进度和记忆卡，互不串味。';
      }
      if (window.__palaceScopeSync) {
        requestAnimationFrame(() => window.__palaceScopeSync(false));
      }
      if (!list) return;
      const targets = currentPalaceWechatScope === 'group' ? palaceGroups() : palaceCharacters();
      if (!targets.length) {
        palaceTargetStripKey = '';
        const strip = document.getElementById('palace-target-strip');
        if (strip) strip.classList.remove('has-all');
        list.innerHTML = '<div style="font-size:12px;color:var(--color-text-secondary);padding:8px 2px;">' +
          (currentPalaceWechatScope === 'group' ? '还没有群聊，先去微信建一个群。' : '还没有角色卡，先去通讯录加角色。') +
          '</div>';
        return;
      }
      const key = palaceTargetStripCacheKey(targets, isPen);
      if (key !== palaceTargetStripKey) {
        palaceTargetStripKey = key;
        renderPalaceTargetStrip(targets, isPen);
      } else {
        const chips = list.querySelectorAll('.palace-target-chip');
        for (let i = 0; i < chips.length; i++) {
          chips[i].classList.toggle('is-active', chips[i].dataset.targetId === currentPalaceWechatTarget);
        }
        requestAnimationFrame(() => {
          syncPalaceTargetPill(true);
          updatePalaceTargetStripFade();
        });
      }
    }

    window.handlePalaceTopAction = function() {
      openCreatePalaceModal();
    };

    window.switchMemoryMode = function(mode) {
      palaceConfig.mode = mode;
      const btnTrad = document.getElementById('palace-mode-trad');
      const btnVec = document.getElementById('palace-mode-vector');
      if (btnTrad && btnVec) {
        [btnVec, btnTrad].forEach(b => {
          b.style.background = '';
          b.style.color = '';
          b.classList.add('palace-search-mode-btn');
        });
        btnTrad.classList.toggle('is-active', mode === 'traditional');
        btnVec.classList.toggle('is-active', mode !== 'traditional');
      }
      savePalaceConfig();
    };

    window.togglePalaceAutoSummary = function() {
      palaceConfig.autoSummary = !palaceConfig.autoSummary;
      const tg = document.getElementById('toggle-palace-auto');
      if (tg) tg.classList.toggle('active', palaceConfig.autoSummary);
      savePalaceConfig();
    };

    // ---------- 可选语义向量配置 ----------
    function escAttr(s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    window.refreshEmbeddingStatus = function() {
      const el = document.getElementById('palace-embed-status');
      if (!el) return;
      const E = window.MemoryEngine;
      if (!E || typeof E.embeddingStatus !== 'function') {
        el.textContent = '模块未加载';
        return;
      }
      let st;
      try { st = E.embeddingStatus(); } catch (e) { st = null; }
      if (!st || !st.enabled) {
        el.textContent = '未配置 · 仍用本地字面召回';
        el.style.color = 'var(--color-text-secondary)';
        return;
      }
      el.textContent = st.model + ' · 已带向量 ' + st.withEmb + '/' + st.total + (st.stale ? ' · 待补 ' + st.stale : '');
      el.style.color = st.lastError ? 'var(--danger-primary)' : 'var(--info-primary)';
      if (st.lastError) el.title = st.lastError;
    };

    window.openEmbeddingModal = function() {
      let mask = document.getElementById('embedding-modal-mask');
      if (mask) mask.remove();
      const E = window.MemoryEngine || {};
      let cfg = { baseUrl: 'https://api.siliconflow.cn/v1', model: 'BAAI/bge-m3', dim: 512, apiKey: '' };
      try {
        const all = JSON.parse(localStorage.getItem('momo_palace_config') || '{}') || {};
        cfg = Object.assign(cfg, all.embed || {});
      } catch (e) {}
      let st = {};
      try { st = (E.embeddingStatus && E.embeddingStatus()) || {}; } catch (e) {}
      mask = document.createElement('div');
      mask.id = 'embedding-modal-mask';
      mask.style.cssText = 'position:fixed;inset:0;z-index:4200;background:rgba(8,12,20,.55);display:flex;align-items:flex-end;justify-content:center;padding:18px;box-sizing:border-box;';
      mask.innerHTML = `
        <div style="width:100%;max-width:430px;max-height:88vh;overflow:auto;background:var(--color-bg-page,#f4f5f7);border:1px solid var(--color-border,#d9dde5);border-radius:20px;padding:18px 16px 16px;box-shadow:0 24px 60px rgba(0,0,0,.35);">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
            <div>
              <div style="font-size:18px;font-weight:800;color:var(--color-text-primary,#111);">语义记忆向量</div>
              <div style="font-size:12px;line-height:1.55;color:var(--color-text-secondary,#69707d);margin-top:4px;">填一个 OpenAI 兼容的 embedding 模型。只增强召回，不替代原来的关键词、房间、时间权重；接口失败会自动退回本地召回。</div>
            </div>
            <button onclick="closeEmbeddingModal()" style="flex:none;border:none;background:transparent;color:var(--color-text-secondary,#69707d);font-size:13px;font-weight:700;cursor:pointer;padding:4px;">关闭</button>
          </div>
          <div style="margin-top:14px;display:flex;flex-direction:column;gap:10px;">
            <label style="font-size:12.5px;font-weight:700;color:var(--color-text-primary,#111);">Base URL
              <input id="embed-base" value="${escAttr(cfg.baseUrl)}" placeholder="https://api.siliconflow.cn/v1" style="display:block;width:100%;margin-top:5px;box-sizing:border-box;border:1px solid var(--color-border,#d9dde5);border-radius:9px;background:var(--bg-surface,#fff);color:var(--color-text-primary,#111);padding:10px 11px;font-size:13px;" />
            </label>
            <label style="font-size:12.5px;font-weight:700;color:var(--color-text-primary,#111);">API Key
              <input id="embed-key" type="password" value="${escAttr(cfg.apiKey)}" placeholder="sk-..." autocomplete="off" style="display:block;width:100%;margin-top:5px;box-sizing:border-box;border:1px solid var(--color-border,#d9dde5);border-radius:9px;background:var(--bg-surface,#fff);color:var(--color-text-primary,#111);padding:10px 11px;font-size:13px;" />
            </label>
            <label style="font-size:12.5px;font-weight:700;color:var(--color-text-primary,#111);">模型名
              <input id="embed-model" value="${escAttr(cfg.model)}" placeholder="BAAI/bge-m3" style="display:block;width:100%;margin-top:5px;box-sizing:border-box;border:1px solid var(--color-border,#d9dde5);border-radius:9px;background:var(--bg-surface,#fff);color:var(--color-text-primary,#111);padding:10px 11px;font-size:13px;" />
            </label>
            <label style="font-size:12.5px;font-weight:700;color:var(--color-text-primary,#111);">存储维数
              <input id="embed-dim" type="number" min="64" max="1024" step="64" value="${escAttr(cfg.dim || 512)}" style="display:block;width:100%;margin-top:5px;box-sizing:border-box;border:1px solid var(--color-border,#d9dde5);border-radius:9px;background:var(--bg-surface,#fff);color:var(--color-text-primary,#111);padding:10px 11px;font-size:13px;" />
              <span style="display:block;font-size:11px;color:var(--color-text-secondary,#69707d);font-weight:400;line-height:1.5;margin-top:4px;">默认 512。存成整数，约 1–2KB 一张卡；越小越省空间，越大越准。</span>
            </label>
          </div>
          <div id="embed-modal-status" style="margin-top:10px;font-size:12px;line-height:1.5;color:var(--color-text-secondary,#69707d);">${escAttr(st.enabled ? ('当前已带向量 ' + st.withEmb + '/' + st.total + (st.lastError ? '；上次错误：' + st.lastError : '')) : '还没有配置，现在只用本地字面召回。')}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;">
            <button onclick="saveEmbeddingModal()" style="border:none;border-radius:10px;background:linear-gradient(135deg,#4f8cff,#2f6fe4);color:#fff;font-size:13.5px;font-weight:800;padding:11px 0;cursor:pointer;">保存并启用</button>
            <button onclick="testEmbeddingModal()" style="border:1px solid rgba(96,165,250,.45);border-radius:10px;background:rgba(96,165,250,.12);color:var(--info-primary,#2f6fe4);font-size:13px;font-weight:700;padding:11px 0;cursor:pointer;">测试连接</button>
            <button onclick="backfillEmbeddingModal()" style="border:1px solid var(--color-border,#d9dde5);border-radius:10px;background:var(--bg-surface,#fff);color:var(--color-text-primary,#111);font-size:13px;font-weight:700;padding:11px 0;cursor:pointer;">补算旧记忆</button>
            <button onclick="clearEmbeddingModal()" style="border:1px solid rgba(244,63,94,.35);border-radius:10px;background:rgba(244,63,94,.08);color:var(--danger-primary,#e11d48);font-size:13px;font-weight:700;padding:11px 0;cursor:pointer;">清除配置</button>
          </div>
          <div style="margin-top:12px;font-size:11px;line-height:1.55;color:var(--color-text-secondary,#69707d);">说明：记忆正文会发给这个 embedding 服务；只发记忆文本，不发聊天原图、不存 Key 到云端。不是所有聊天模型都带 embedding 接口。</div>
        </div>`;
      mask.addEventListener('click', function(e) { if (e.target === mask) closeEmbeddingModal(); });
      document.body.appendChild(mask);
      window.refreshEmbeddingStatus && window.refreshEmbeddingStatus();
    };

    window.closeEmbeddingModal = function() {
      const mask = document.getElementById('embedding-modal-mask');
      if (mask) mask.remove();
    };

    function readEmbeddingForm() {
      return {
        baseUrl: (document.getElementById('embed-base') || {}).value || '',
        apiKey: (document.getElementById('embed-key') || {}).value || '',
        model: (document.getElementById('embed-model') || {}).value || '',
        dim: parseInt((document.getElementById('embed-dim') || {}).value, 10) || 512,
        enabled: true
      };
    }

    function setEmbedModalStatus(text, isError) {
      const el = document.getElementById('embed-modal-status');
      if (!el) return;
      el.textContent = text;
      el.style.color = isError ? 'var(--danger-primary,#e11d48)' : 'var(--color-text-secondary,#69707d)';
    }

    window.saveEmbeddingModal = function() {
      const E = window.MemoryEngine;
      if (!E || typeof E.saveEmbeddingConfig !== 'function') return;
      const form = readEmbeddingForm();
      if (!form.baseUrl || !form.apiKey || !form.model) {
        setEmbedModalStatus('Base URL、API Key、模型名都要填。', true);
        return;
      }
      E.saveEmbeddingConfig(form);
      setEmbedModalStatus('已保存。可以先点“测试连接”确认接口通，再补算旧记忆。');
      refreshEmbeddingStatus();
    };

    window.testEmbeddingModal = async function() {
      const E = window.MemoryEngine;
      if (!E || typeof E.testEmbedding !== 'function') return;
      E.saveEmbeddingConfig(readEmbeddingForm());
      setEmbedModalStatus('正在请求向量接口…');
      const res = await E.testEmbedding();
      if (res && res.ok) {
        setEmbedModalStatus('连接成功：返回 ' + res.dims + ' 维，' + res.ms + 'ms。');
        if (window.wxToast) window.wxToast('向量接口已连通');
      } else {
        setEmbedModalStatus('连接失败：' + ((res && res.error) || '未知错误'), true);
      }
      refreshEmbeddingStatus();
    };

    window.backfillEmbeddingModal = async function() {
      const E = window.MemoryEngine;
      if (!E || typeof E.backfillEmbeddings !== 'function') return;
      E.saveEmbeddingConfig(readEmbeddingForm());
      setEmbedModalStatus('正在补算旧记忆…');
      const res = await E.backfillEmbeddings(function(p) {
        setEmbedModalStatus('补算中 ' + p.done + '/' + p.total + (p.failed ? '，失败 ' + p.failed : ''));
      });
      if (res && res.ok) {
        setEmbedModalStatus('补算完成：成功 ' + res.done + '，失败 ' + res.failed + '。');
        if (window.wxToast) window.wxToast('旧记忆向量补算完成');
      } else {
        setEmbedModalStatus('补算失败：' + ((res && res.error) || '未知错误'), true);
      }
      refreshEmbeddingStatus();
    };

    window.clearEmbeddingModal = function() {
      const E = window.MemoryEngine;
      if (!E || typeof E.saveEmbeddingConfig !== 'function') return;
      E.saveEmbeddingConfig({ clear: true });
      setEmbedModalStatus('已清除配置，回到本地字面召回。');
      refreshEmbeddingStatus();
    };

    window.savePalacePointerManual = function() {
      const input = document.getElementById('input-palace-pointer');
      if (input) {
        const pointer = parseInt(input.value, 10) || 0;
        updatePalaceTargetConfig({ pointer: pointer });
        alert('进度指针已更新为：第 ' + pointer + ' 条');
      }
    };

    window.resetPalacePointerAuto = function() {
      updatePalaceTargetConfig({ pointer: 0 });
      const input = document.getElementById('input-palace-pointer');
      if (input) input.value = 0;
      alert('已恢复自动：将从第 1 条从头开始');
    };

    window.openEditPalacePromptModal = function() {
      const cfg = palaceTargetConfig();
      document.getElementById('input-prompt-minwords').value = cfg.minWords || 100;
      document.getElementById('input-prompt-maxwords').value = cfg.maxWords || 250;
      document.getElementById('textarea-palace-custom-prompt').value = cfg.customPrompt || '';
      document.getElementById('modal-palace-edit-prompt').classList.add('open');
    };

    window.closeEditPalacePromptModal = function() {
      document.getElementById('modal-palace-edit-prompt').classList.remove('open');
    };

    window.saveEditPalacePrompt = function() {
      const minWords = parseInt(document.getElementById('input-prompt-minwords').value) || 100;
      const maxWords = parseInt(document.getElementById('input-prompt-maxwords').value) || 250;
      const customPrompt = document.getElementById('textarea-palace-custom-prompt').value.trim();
      updatePalaceTargetConfig({ minWords: minWords, maxWords: maxWords, customPrompt: customPrompt });

      const displayEl = document.getElementById('palace-custom-prompt-display');
      if (displayEl) displayEl.innerText = customPrompt || '自动按当前角色 / 群的对话生成，不写死人名';
      const wordsRangeEl = document.getElementById('palace-words-range-text');
      if (wordsRangeEl) wordsRangeEl.innerText = `${minWords}-${maxWords} 字`;

      closeEditPalacePromptModal();
    };

    window.openCustomRangeSummaryModal = function() {
      const historyList = getHistoryForCurrentTab();
      const cfg = palaceTargetConfig();
      document.getElementById('input-range-start').value = Math.max(1, cfg.pointer + 1);
      document.getElementById('input-range-end').value = historyList.length;
      document.getElementById('modal-palace-custom-range').classList.add('open');
    };

    window.closeCustomRangeModal = function() {
      document.getElementById('modal-palace-custom-range').classList.remove('open');
    };

    function getHistoryForCurrentTab() {
      if (currentPalaceTab === 'wechat') {
        if (currentPalaceWechatScope === 'group') {
          const g = palaceGroupById(currentPalaceWechatTarget);
          return (g && Array.isArray(g.history)) ? g.history : [];
        }
        const charId = currentPalaceWechatTarget || palaceActiveCharId();
        if (typeof window.getChatHistoryForChar === 'function') {
          return window.getChatHistoryForChar(charId);
        }
        return appData.chatHistory || [];
      }
      if (currentPalaceTab === 'rp') return appData.rpHistory || [];
      if (currentPalaceTab === 'reader') return appData.readerChatHistory || [];
      return [];
    }

    function savePalaceStore() {
      try { localStorage.setItem('momo_palace_memories', JSON.stringify(appData.palaceMemories || [])); } catch (e) {}
    }

    // 旧微信卡默认归到「当前角色」；群聊旧记忆统一迁进记忆宫殿。
    function ensurePalaceCardScopes() {
      if (!appData.palaceMemories) appData.palaceMemories = [];
      const activeId = palaceActiveCharId();
      const activeChar = palaceCharById(activeId);
      let changed = false;
      appData.palaceMemories.forEach(c => {
        if (c.category !== 'wechat') return;
        if (c.chatScope !== 'single' && c.chatScope !== 'group') {
          c.chatScope = 'single';
          changed = true;
        }
        if (c.chatScope === 'single' && !c.targetId) {
          c.targetId = activeId;
          c.targetName = activeChar ? activeChar.name : '';
          changed = true;
        }
        if (c.chatScope === 'group' && !c.targetName) {
          const g = palaceGroupById(c.targetId);
          c.targetName = g ? g.name : '已删除的群聊';
          changed = true;
        }
      });
      if (changed) savePalaceStore();
    }

    function migrateLegacyGroupMemories() {
      if (!appData.palaceMemories) appData.palaceMemories = [];
      const groups = palaceGroups();
      let added = 0;
      groups.forEach(g => {
        const mem = (g.settings && Array.isArray(g.settings.memory)) ? g.settings.memory : [];
        mem.forEach((m, idx) => {
          if (!m || !m.text) return;
          if (appData.palaceMemories.some(c => c.legacyGroupMemoryId === m.id && c.targetId === g.id)) return;
          const cardId = 'mem_gm_' + g.id + '_' + (m.id || (idx + '_' + Date.now()));
          if (appData.palaceMemories.some(c => c.id === cardId)) return;
          appData.palaceMemories.push({
            id: cardId,
            category: 'wechat',
            chatScope: 'group',
            targetId: g.id,
            targetName: g.name || '群聊',
            level: 0,
            title: '旧群记忆 ' + (idx + 1),
            dateStr: m.date || '',
            summary: String(m.text || ''),
            tags: ['群聊', m.source === 'ai' ? 'AI总结' : '亲笔便签'],
            source: m.source === 'ai' ? 'group-ai' : 'group-user',
            legacyGroupMemoryId: m.id || null,
            createdAt: Date.now() - (mem.length - idx) * 1000
          });
          added++;
        });
      });
      if (added) savePalaceStore();
    }

    // 旧亲笔卡没有归属时，默认归到当前角色；新亲笔卡由页面上的角色 / 群聊范围决定。
    function ensurePenCardScopes() {
      if (!appData.palaceMemories) appData.palaceMemories = [];
      const activeId = palaceActiveCharId();
      const activeChar = palaceCharById(activeId);
      let changed = false;
      appData.palaceMemories.forEach(c => {
        if (!c || c.category !== 'pen') return;
        if (c.chatScope !== 'single' && c.chatScope !== 'group') {
          c.chatScope = 'single';
          changed = true;
        }
        if (c.chatScope === 'single' && !c.targetId && activeId) {
          c.targetId = activeId;
          c.targetName = activeChar ? activeChar.name : '';
          changed = true;
        }
        if (c.chatScope === 'single' && (!c.targetName || c.targetName !== (activeChar ? activeChar.name : c.targetName))) {
          if (c.targetId === activeId) {
            c.targetName = activeChar ? activeChar.name : c.targetName;
            changed = true;
          }
        }
        if (c.chatScope === 'group' && !c.targetName) {
          const g = palaceGroupById(c.targetId);
          c.targetName = g ? g.name : '已删除的群聊';
          changed = true;
        }
      });
      if (changed) savePalaceStore();
    }

    function getPenCardsFor(scope, targetId) {
      ensurePenCardScopes();
      if (!targetId) return [];
      return (appData.palaceMemories || []).filter(c =>
        c.category === 'pen' &&
        (c.chatScope || 'single') === scope &&
        c.targetId === targetId
      );
    }

    function getPalaceCardsFor(scope, targetId) {
      ensurePalaceCardScopes();
      migrateLegacyGroupMemories();
      if (!targetId) return [];
      return (appData.palaceMemories || []).filter(c =>
        c.category === 'wechat' &&
        (c.chatScope || 'single') === scope &&
        c.targetId === targetId
      );
    }

    function sanitizeRpMemoryText(text) {
      try {
        if (window.MemoryEngine && typeof window.MemoryEngine.sanitizeRpText === 'function') {
          return window.MemoryEngine.sanitizeRpText(text);
        }
      } catch (e) {}
      return String(text || '').split('\n').map(line => {
        const sentences = line.match(/[^。！？!?]*[。！？!?]|[^。！？!?]+$/g) || [line];
        return sentences.filter(s => s && !/(\bAI\b|模型|小手机|(?:我是|我确实是|我就是|我其实是)\s*(?:AI|人工智能|模型|程序|机器人)|AI\s*伴侣|DeepSeek|跑在.{0,12}(?:小)?手机|系统提示)/i.test(s)).join('').trim();
      }).filter(Boolean).join('\n').trim();
    }

    function formatPalaceMemoryCards(cards, limit, mode) {
      if (!cards || !cards.length) return '';
      const max = Math.max(3, parseInt(limit, 10) || 8);
      const sorted = cards.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      const big = sorted.filter(c => (c.level || 0) > 0).slice(0, 3);
      const recent = sorted.filter(c => !c.level).slice(0, Math.max(1, max - big.length));
      return [...big, ...recent].map(c => {
        const tier = c.deep ? '【深层总结】' : (c.level === 1 ? '【中期总结】' : '【记忆存档】');
        let text = String(c.summary || c.content || '');
        if (mode === 'rp') text = sanitizeRpMemoryText(text);
        if (!text) return '';
        return tier + ' ' + (c.title || '') + ' (' + (c.dateStr || '') + '): ' + text +
          ((c.tags && c.tags.length) ? ' [关键词: ' + c.tags.join(' ') + ']' : '');
      }).filter(Boolean).join('\n\n');
    }

    window.getPalaceCardsFor = getPalaceCardsFor;
    window.getPenCardsFor = getPenCardsFor;
    window.getPalaceMemoryTextFor = function(scope, targetId, limit, opts) {
      opts = opts || {};
      const mode = opts.mode === 'rp' ? 'rp' : 'ai';
      try {
        if (window.MemoryEngine && typeof window.MemoryEngine.buildText === 'function') {
          const engineText = window.MemoryEngine.buildText(scope, targetId, Object.assign({ limit: limit }, opts));
          if (engineText) return engineText;
        }
      } catch (e) {}
      const penText = formatPalaceMemoryCards(getPenCardsFor(scope, targetId), 4, mode);
      const autoText = formatPalaceMemoryCards(getPalaceCardsFor(scope, targetId), limit, mode);
      return [penText, autoText].filter(Boolean).join('\n\n');
    };

    function getVisiblePalaceCards() {
      var list;
      if (currentPalaceTab === 'wechat') {
        if (!currentPalaceWechatTarget) ensurePalaceWechatTarget();
        try {
          if (window.MemoryEngine && typeof window.MemoryEngine.pruneCoreCandidates === 'function') {
            window.MemoryEngine.pruneCoreCandidates(currentPalaceWechatScope, currentPalaceWechatTarget);
          }
        } catch (e) {}
        list = getPalaceCardsFor(currentPalaceWechatScope, currentPalaceWechatTarget);
      } else if (currentPalaceTab === 'pen') {
        if (!currentPalaceWechatTarget) ensurePalaceWechatTarget();
        list = getPenCardsFor(currentPalaceWechatScope, currentPalaceWechatTarget);
      } else {
        list = (appData.palaceMemories || []).filter(c => c.category === currentPalaceTab);
      }
      list = (list || []).filter(c => c && c.status !== 'archived' && !c.consolidatedInto);
      if (currentPalaceTab === 'wechat' && currentPalaceRoom !== 'all' && window.MemoryEngine && typeof window.MemoryEngine.roomOf === 'function') {
        list = list.filter(c => window.MemoryEngine.roomOf(c) === currentPalaceRoom);
      }
      return list;
    }

    window.palaceAddGroupCard = function(g, text, source, options) {
      if (!g || !String(text || '').trim()) return null;
      if (!appData.palaceMemories) appData.palaceMemories = [];
      options = options || {};
      ensurePalaceCardScopes();
      const now = new Date();
      const dateStr = `${now.getFullYear()}/${now.getMonth()+1}/${now.getDate()} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
      const ownerCharId = options.ownerCharId || '';
      const ownerCharName = options.ownerCharName || '';
      const layer = options.layer || 'short';
      const pool = getPalaceCardsFor('group', g.id).filter(c => !c.level && (c.ownerCharId || '') === ownerCharId);
      const title = options.title || (ownerCharName
        ? ownerCharName + '的片段 ' + (pool.length + 1)
        : '群编年史 ' + (pool.length + 1));
      const card = {
        id: 'mem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        category: 'wechat',
        chatScope: 'group',
        targetId: g.id,
        targetName: g.name || '群聊',
        level: layer === 'core' ? 2 : (layer === 'mid' ? 1 : 0),
        layer: layer,
        title: title,
        dateStr: dateStr,
        summary: String(text || '').trim(),
        tags: ['群聊', ownerCharName ? ownerCharName : (source === 'ai' ? 'AI总结' : '亲笔便签')],
        source: options.source || (source === 'ai' ? 'group-ai' : 'group-user'),
        ownerCharId: ownerCharId,
        ownerCharName: ownerCharName,
        importance: layer === 'core' ? 5 : (layer === 'mid' ? 3 : 2),
        createdAt: Date.now()
      };
      appData.palaceMemories.unshift(card);
      savePalaceStore();
      if (currentPalaceTab === 'wechat' && currentPalaceWechatScope === 'group' && currentPalaceWechatTarget === g.id) {
        renderPalaceMemories();
      }
      return card;
    };

    window.palaceRemoveCard = function(cardId) {
      const card = (appData.palaceMemories || []).find(c => c.id === cardId);
      removeLegacyGroupMemoryForCard(card);
      appData.palaceMemories = (appData.palaceMemories || []).filter(c => c.id !== cardId);
      selectedPalaceCardIds.delete(cardId);
      savePalaceStore();
    };

    // 手动把一张卡钉成核心印记；再次点击取消钉选，回到按 level 推导的层级
    window.togglePalaceCardCore = function(cardId) {
      const card = (appData.palaceMemories || []).find(c => c.id === cardId);
      if (!card) return;
      if (card.category === 'pen') {
        card.layer = 'core';
        card.level = 2;
        card.pinned = true;
        card.importance = Math.max(5, parseInt(card.importance, 10) || 0);
        savePalaceStore();
        renderPalaceMemories();
        return;
      }
      const isCore = (window.MemoryEngine && window.MemoryEngine.layerOf)
        ? window.MemoryEngine.layerOf(card) === 'core'
        : (!!card.pinned || (card.level || 0) >= 2);
      if (window.MemoryEngine && typeof window.MemoryEngine.setCore === 'function') {
        const ok = window.MemoryEngine.setCore(cardId, !isCore);
        if (!ok) {
          const msg = '核心最多 8 条，先取消一条旧核心，或等候选自动过期。';
          if (typeof window.toast === 'function') window.toast(msg);
          else alert(msg);
          return;
        }
      } else {
        card.pinned = !isCore;
        card.layer = card.pinned ? 'core' : (((card.level || 0) >= 2) ? 'core' : ((card.level || 0) === 1 ? 'mid' : 'short'));
      }
      savePalaceStore();
      renderPalaceMemories();
    };

    // 候选核心：确认后才进核心，且不占候选位；忽略则降回中期，不删除原文
    window.confirmPalaceCoreCandidate = function(cardId) {
      if (!window.MemoryEngine || typeof window.MemoryEngine.confirmCoreCandidate !== 'function') return;
      const ok = window.MemoryEngine.confirmCoreCandidate(cardId);
      if (!ok) {
        const msg = '核心最多 8 条，先取消一条旧核心，再确认这条候选。';
        if (typeof window.toast === 'function') window.toast(msg);
        else alert(msg);
        return;
      }
      savePalaceStore();
      renderPalaceMemories();
    };

    window.rejectPalaceCoreCandidate = function(cardId) {
      if (!window.MemoryEngine || typeof window.MemoryEngine.rejectCoreCandidate !== 'function') return;
      window.MemoryEngine.rejectCoreCandidate(cardId);
      savePalaceStore();
      renderPalaceMemories();
    };

    // 主渲染函数：精准分类呈现与暗黑科技美学
    
    // 预填周绪言与user的 4 篇高品质编年实录记忆存档
    window.loadChronologicalSeedMemories = function(force = false) {
      if (!appData.palaceMemories) appData.palaceMemories = [];
      const hasWechat = appData.palaceMemories.some(c => c.category === 'wechat');
      if (hasWechat && !force) return;

      const seedWechatMemories = [];

      // 过滤掉已有重复
      const existingIds = new Set(appData.palaceMemories.map(c => c.id));
      const toAdd = seedWechatMemories.filter(c => !existingIds.has(c.id));
      appData.palaceMemories = appData.palaceMemories.concat(toAdd);
      try { localStorage.setItem('momo_palace_memories', JSON.stringify(appData.palaceMemories)); } catch(e){}
      renderPalaceMemories();
    };

    function renderPalaceLongProfileHtml() {
      if (currentPalaceTab !== 'wechat' || !currentPalaceWechatTarget) return '';
      const E = window.MemoryEngine;
      if (!E || typeof E.longProfileFor !== 'function') return '';
      let profile = null;
      try { profile = E.longProfileFor(currentPalaceWechatScope, currentPalaceWechatTarget); } catch (e) { profile = null; }
      const sections = (E.LONG_PROFILE_SECTIONS || []).map(sec => {
        const text = profile && profile.sections ? String(profile.sections[sec.key] || '').trim() : '';
        return `<div style="display: flex; gap: 8px; font-size: 12.5px; line-height: 1.65;">
          <span style="flex-shrink: 0; color: var(--text-muted); font-weight: 700;">${sec.label}</span>
          <span style="color: var(--text-secondary);">${text ? palaceEsc(text) : '—'}</span>
        </div>`;
      }).join('');
      const sourceLabel = profile
        ? (profile.source === 'model' ? 'AI 重写' : '本地整理') + ' · ' + (profile.cardCount || 0) + ' 篇 · ' + (profile.updatedStr || '')
        : '还没有素材';
      return `
        <div id="palace-long-profile" style="background: var(--bg-surface); border: 1px solid var(--border-default); border-radius: 14px; padding: 13px 14px; display: flex; flex-direction: column; gap: 10px;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 7px; min-width: 0;">
              <span style="background: var(--accent-soft); color: var(--accent-primary); font-size: 11px; font-weight: 800; padding: 2px 7px; border-radius: 5px; flex-shrink: 0;">大总结</span>
              <span style="color: var(--text-primary); font-size: 13.5px; font-weight: 800;">长期档案 · 本子</span>
            </div>
            <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
              <button onclick="window.openMemoryHistoryModal()" style="padding: 5px 9px; border: 1px solid var(--border-default); background: var(--bg-surface); color: var(--text-secondary); font-size: 12px; font-weight: 700; border-radius: 7px; cursor: pointer;">改动记录</button>
              <button onclick="window.rewritePalaceLongProfile()" style="flex-shrink: 0; padding: 5px 10px; border: 1px solid var(--accent-primary); background: var(--accent-soft); color: var(--accent-primary); font-size: 12px; font-weight: 700; border-radius: 7px; cursor: pointer;">${profile ? '重写' : '生成'}</button>
            </div>
          </div>
          ${profile ? `<div style="display: flex; flex-direction: column; gap: 5px;">${sections}</div>` : '<div style="color: var(--text-secondary); font-size: 12.5px; line-height: 1.65;">还没有长期档案。先在当前角色积累几篇记忆，或点右上角「生成」。</div>'}
          <div style="color: var(--text-muted); font-size: 11px; line-height: 1.5;">本子固定 5 格，每次重写，不会越堆越多 · ${palaceEsc(sourceLabel)}</div>
        </div>
      `;
    }

    window.rewritePalaceLongProfile = async function() {
      if (currentPalaceTab !== 'wechat' || !currentPalaceWechatTarget) return;
      const E = window.MemoryEngine;
      if (!E || typeof E.refreshLongProfile !== 'function') return;
      const btn = document.querySelector('#palace-long-profile button');
      if (btn) { btn.disabled = true; btn.style.opacity = '0.6'; btn.innerText = '重写中…'; }
      const scope = currentPalaceWechatScope;
      const target = currentPalaceWechatTarget;
      try {
        const profile = await E.refreshLongProfile(scope, target, { useModel: true });
        renderPalaceMemories();
        const msg = profile
          ? (profile.source === 'model' ? '大总结已重写。' : '已按现有记忆整理；配置记忆模型后可用 AI 重写。')
          : '还没有可整理的记忆。';
        if (typeof window.toast === 'function') window.toast(msg);
        else alert(msg);
      } catch (e) {
        const msg = '大总结重写失败：' + (e && e.message ? e.message : e);
        if (typeof window.toast === 'function') window.toast(msg);
        else alert(msg);
      } finally {
        if (btn) { btn.disabled = false; btn.style.opacity = ''; }
      }
    };

    window.openMemoryHistoryModal = function() {
      const E = window.MemoryEngine;
      if (!E || typeof E.listMemoryVersions !== 'function') {
        if (typeof window.toast === 'function') window.toast('记忆引擎还没准备好。');
        return;
      }
      const targetScope = currentPalaceWechatScope || 'single';
      const targetId = String(currentPalaceWechatTarget || '');
      const versions = E.listMemoryVersions(80).filter(v => {
        const c = v && v.card;
        return c && (c.chatScope || 'single') === targetScope && String(c.targetId || '') === targetId;
      });
      const old = document.getElementById('memory-history-layer');
      if (old) old.remove();
      const layer = document.createElement('div');
      layer.id = 'memory-history-layer';
      layer.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.38);display:flex;align-items:center;justify-content:center;padding:18px;';
      const panel = document.createElement('div');
      panel.style.cssText = 'width:100%;max-width:520px;max-height:80vh;display:flex;flex-direction:column;background:var(--bg-surface,#fff);border:1px solid var(--border-default,#ddd);border-radius:16px;box-shadow:0 18px 50px rgba(15,23,42,0.22);overflow:hidden;';
      const actionLabel = { edit: '编辑前', delete: '删除前', archive: '归档前', core: '改核心前' };
      const rows = versions.length ? versions.map(v => {
        const label = actionLabel[v.action] || '改动前';
        const when = new Date(v.at || Date.now()).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const snippet = String((v.card && (v.card.summary || v.card.content)) || '').replace(/\s+/g, ' ').slice(0, 110);
        return `<div style="padding:11px 13px;border-top:1px solid var(--border-default);display:flex;gap:10px;align-items:flex-start;">
          <div style="flex:1;min-width:0;">
            <div style="font-size:13px;font-weight:800;color:var(--text-primary);">${palaceEsc(v.title || (v.card && v.card.title) || '未命名记忆')}</div>
            <div style="font-size:11px;color:var(--text-muted);line-height:1.6;">${label} · ${palaceEsc(when)}</div>
            <div style="font-size:12px;color:var(--text-secondary);line-height:1.65;margin-top:3px;">${palaceEsc(snippet || '（空）')}${snippet.length >= 110 ? '…' : ''}</div>
          </div>
          <button type="button" data-memory-restore="${palaceEsc(v.id)}" style="flex-shrink:0;padding:5px 9px;border:1px solid var(--accent-primary);background:var(--accent-soft);color:var(--accent-primary);font-size:12px;font-weight:700;border-radius:7px;cursor:pointer;">恢复</button>
        </div>`;
      }).join('') : '<div style="padding:30px 16px;text-align:center;color:var(--text-muted);font-size:13px;line-height:1.7;">还没有改动记录。<br>之后编辑、删除、归档前都会自动留一份旧卡。</div>';
      panel.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 15px;">
          <div style="min-width:0;">
            <div style="font-size:14px;font-weight:800;color:var(--text-primary);">记忆改动记录</div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">只记录改动前的旧卡，不碰其他记忆</div>
          </div>
          <button type="button" id="memory-history-close" style="flex-shrink:0;width:30px;height:30px;border:1px solid var(--border-default);background:var(--bg-surface);color:var(--text-secondary);border-radius:9px;cursor:pointer;font-size:15px;">×</button>
        </div>
        <div style="overflow:auto;min-height:0;">${rows}</div>
        <div style="padding:9px 14px;border-top:1px solid var(--border-default);font-size:11px;color:var(--text-muted);line-height:1.6;">恢复只替换这一张卡；如果之后又改过，会以后来的内容为准。</div>
      `;
      layer.appendChild(panel);
      layer.addEventListener('click', function(e) { if (e.target === layer) layer.remove(); });
      document.body.appendChild(layer);
      const closeBtn = panel.querySelector('#memory-history-close');
      if (closeBtn) closeBtn.onclick = function() { layer.remove(); };
      panel.querySelectorAll('[data-memory-restore]').forEach(btn => {
        btn.onclick = function() {
          const versionId = btn.getAttribute('data-memory-restore');
          if (!confirm('恢复这张卡到改动前的样子？当前这张卡的内容会被替换。')) return;
          const res = E.restoreMemoryVersion(versionId);
          if (res && res.ok) {
            layer.remove();
            if (typeof window.toast === 'function') window.toast('已恢复到改动前的样子。');
            else alert('已恢复。');
          } else {
            const msg = '恢复失败：' + ((res && res.reason) || '记录失效');
            if (typeof window.toast === 'function') window.toast(msg);
            else alert(msg);
          }
        };
      });
    };

    window.setPalaceRoomFilter = function(value) {
      const next = String(value || 'all');
      currentPalaceRoom = (next === 'all' || ['living','bedroom','study','user','self','attic','windowsill'].indexOf(next) >= 0) ? next : 'all';
      renderPalaceMemories();
    };

    function palaceSourceCardsFor(card) {
      if (!card || !Array.isArray(card.sourceCardIds) || !card.sourceCardIds.length) return [];
      const map = {};
      (appData.palaceMemories || []).forEach(c => { if (c && c.id) map[c.id] = c; });
      return card.sourceCardIds.map(id => map[id]).filter(Boolean);
    }

    function renderPalaceSourceTree(card, depth) {
      if (!card || depth > 2) return '';
      const sources = palaceSourceCardsFor(card);
      if (!sources.length) return '';
      return sources.map(src => {
        const key = card.id + '>' + src.id;
        const open = expandedPalaceSourceKeys.has(key);
        const hasMore = Array.isArray(src.sourceCardIds) && src.sourceCardIds.length > 0;
        const srcLabel = src.deep ? '深层总结' : (src.level === 1 ? '中期总结' : '原卡');
        return `<div style="background: var(--bg-base); border: 1px solid var(--border-default); border-radius: 10px; padding: 9px 10px; display: flex; flex-direction: column; gap: 5px;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
            <span style="font-size: 12px; font-weight: 700; color: var(--text-primary);">${palaceEsc(src.title || '原卡')}</span>
            <span style="font-size: 10.5px; color: var(--text-muted); flex: none;">${palaceEsc(srcLabel)} · ${palaceEsc(src.dateStr || src.date || '')}</span>
          </div>
          <div style="font-size: 12.5px; line-height: 1.6; color: var(--text-secondary); white-space: pre-wrap;">${palaceEsc(src.summary || src.content || '（这张卡没有正文）')}</div>
          ${hasMore ? `<button type="button" onclick="window.togglePalaceSource('${key}')" style="align-self: flex-start; padding: 3px 8px; border: 1px solid var(--border-default); background: var(--bg-surface); color: var(--text-secondary); font-size: 11px; font-weight: 600; border-radius: 6px; cursor: pointer;">${open ? '收起' : '继续展开'}更早原文（${src.sourceCardIds.length}）</button>` : ''}
          ${open ? renderPalaceSourceTree(src, depth + 1) : ''}
        </div>`;
      }).join('');
    }

    window.togglePalaceSource = function(key) {
      const k = String(key || '');
      if (!k) return;
      if (expandedPalaceSourceKeys.has(k)) expandedPalaceSourceKeys.delete(k);
      else expandedPalaceSourceKeys.add(k);
      renderPalaceMemories();
    };

    window.renderPalaceMemories = function() {
      loadPalaceConfig();
      try { window.refreshEmbeddingStatus && window.refreshEmbeddingStatus(); } catch (e) {}
      const container = document.getElementById('palace-cards-flow');
      if (!container) return;
      container.innerHTML = '';

      if (!appData.palaceMemories) {
        try {
          const saved = localStorage.getItem('momo_palace_memories');
          appData.palaceMemories = saved ? JSON.parse(saved) : [];
        } catch(e) {
          appData.palaceMemories = [];
        }
      }

      if (currentPalaceTab === 'wechat') {
        ensurePalaceWechatTarget();
        migrateLegacyGroupMemories();
      }
      if (currentPalaceTab === 'pen') {
        ensurePalaceWechatTarget();
        ensurePenCardScopes();
      }

      // 保证所有卡片具备唯一指纹 ID，彻底杜绝按钮失效问题！
      let needSaveClean = false;
      appData.palaceMemories.forEach((c, idx) => {
        if (!c.id) {
          c.id = 'mem_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 6);
          needSaveClean = true;
        }
        // 自动归类存量卡片
        if (!c.category) {
          const title = c.title || '';
          if (c.isReaderSummary || title.includes('📖') || title.includes('阅读')) c.category = 'reader';
          else if (title.includes('💬') || title.includes('微信') || title.includes('高光') || title.includes('存档')) c.category = 'wechat';
          else if (title.includes('🎭') || title.includes('剧场') || title.includes('跑团')) c.category = 'rp';
          else c.category = 'pen';
          needSaveClean = true;
        }
      });
      if (needSaveClean) savePalaceStore();

      // 同步当前抽屉的指针与统计
      ensurePalaceCardScopes();
      const cfg = palaceTargetConfig();
      const curHistory = getHistoryForCurrentTab();
      const ptrInput = document.getElementById('input-palace-pointer');
      const totalMsgText = document.getElementById('palace-total-msg-text');
      const promptDisplay = document.getElementById('palace-custom-prompt-display');
      const wordsRangeEl = document.getElementById('palace-words-range-text');
      const toggleAuto = document.getElementById('toggle-palace-auto');
      const freqInput = document.getElementById('input-palace-freq');

      if (ptrInput) ptrInput.value = cfg.pointer || 0;
      if (totalMsgText) totalMsgText.innerText = '/ ' + curHistory.length;
      if (promptDisplay) promptDisplay.innerText = cfg.customPrompt || (currentPalaceTab === 'wechat' ? '自动按当前角色 / 群的对话生成，不写死人名' : '重点记录具体事件、动作细节、约定与情绪节点');
      if (wordsRangeEl) wordsRangeEl.innerText = `${cfg.minWords}-${cfg.maxWords} 字`;
      if (toggleAuto) toggleAuto.classList.toggle('active', palaceConfig.autoSummary !== false);
      if (freqInput) freqInput.value = cfg.autoEvery || 24;

      const label = document.getElementById('palace-current-category-label');
      if (label && (currentPalaceTab === 'wechat' || currentPalaceTab === 'pen')) {
        label.innerText = palaceScopeLabel();
      }
      renderPalaceWechatNav();
      const roomFilterEl = document.getElementById('palace-room-filter');
      if (roomFilterEl) {
        roomFilterEl.style.display = currentPalaceTab === 'wechat' ? 'inline-block' : 'none';
        roomFilterEl.value = currentPalaceRoom;
      }

      // 筛选当前对象卡片并按时间倒序排列
      const tabCards = getVisiblePalaceCards();
      tabCards.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      const countEl = document.getElementById('palace-category-count');
      const candidateCount = tabCards.filter(c => c.coreCandidate && !c.pinned).length;
      if (countEl) countEl.innerText = `共 ${tabCards.length} 篇${candidateCount ? ` · 候选核心 ${candidateCount}` : ''}`;

      // 亲笔记录改成两列网格：先扫标题，点整张卡直接进编辑。
      container.classList.toggle('palace-pen-grid', currentPalaceTab === 'pen' && tabCards.length > 0);

      if (currentPalaceTab === 'wechat') {
        const longProfileHtml = renderPalaceLongProfileHtml();
        if (longProfileHtml) container.insertAdjacentHTML('beforeend', longProfileHtml);
      }

      const brokenCount = (window.MemoryEngine && typeof window.MemoryEngine.isBrokenMemoryCard === 'function')
        ? tabCards.filter(c => window.MemoryEngine.isBrokenMemoryCard(c)).length
        : 0;
      if (brokenCount > 0 && currentPalaceTab === 'wechat' && currentPalaceWechatScope === 'single') {
        container.insertAdjacentHTML('beforeend', `
          <div style="background: rgba(245, 158, 11, 0.10); border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 12px; padding: 11px 13px; display: flex; align-items: center; justify-content: space-between; gap: 10px;">
            <div style="font-size: 12.5px; color: #fbbf24; line-height: 1.5;">⚠️ 有 ${brokenCount} 条总结解析失败，正文可能是 JSON 残片。</div>
            <button onclick="window.repairBrokenMemoryCards()" style="flex-shrink: 0; border: 1px solid rgba(245, 158, 11, 0.55); background: rgba(245, 158, 11, 0.15); color: #fbbf24; font-size: 12px; font-weight: 700; padding: 6px 10px; border-radius: 8px; cursor: pointer;">重新生成</button>
          </div>
        `);
      }

      if (tabCards.length === 0) {
        let emptyDesc = '这里还没有沉淀下回忆，在上方点击添加或总结吧~';
        if (currentPalaceTab === 'wechat' && currentPalaceRoom !== 'all') {
          const roomLabel = (window.MemoryEngine && window.MemoryEngine.ROOMS && window.MemoryEngine.ROOMS[currentPalaceRoom])
            ? window.MemoryEngine.ROOMS[currentPalaceRoom].label
            : '这个房间';
          emptyDesc = '「' + roomLabel + '」还没有记忆，换个房间看看，或点上方「立即总结」再沉淀一层。';
        } else if (currentPalaceTab === 'pen') emptyDesc = '「' + palaceCurrentWechatName() + '」还没有亲笔。选好角色或群聊后，点右上角「+ 亲笔记录」写下重要的设定、约定和心事~';
        else if (currentPalaceTab === 'wechat') {
          emptyDesc = currentPalaceWechatScope === 'group'
            ? ('「' + palaceCurrentWechatName() + '」还没有群记忆，点上方「立即总结」把群聊沉淀进宫殿；群设定里的「现在总结」也会写到这里。')
            : ('「' + palaceCurrentWechatName() + '」的私聊还没有提炼，点上方「立即总结」生成第一篇；以后单聊只会读这个角色自己的记忆。');
        }
        else if (currentPalaceTab === 'rp') emptyDesc = '剧场跑团暂无沉淀，点击上方提炼两人的浪漫情节~';
        else if (currentPalaceTab === 'reader') emptyDesc = '小说伴读纪要为空，在小说里和我聊两句即可总结~';

        container.insertAdjacentHTML('beforeend', `
          <div class="text-muted" style="background: var(--bg-surface); border: 1px dashed var(--border-default); border-radius: 14px; padding: 45px 16px; text-align: center;">
            <div style="font-size: 20px; margin-bottom: 10px; color: var(--text-muted);">—</div>
            <div class="text-secondary" style="font-size: 14px; font-weight: 600;">${emptyDesc}</div>
          </div>
        `);
        updatePalaceMergeBar();
        return;
      }

      tabCards.forEach((card, index) => {
        const isSelected = selectedPalaceCardIds.has(card.id);
        const cardEl = document.createElement('div');

        // 亲笔 tab 走紧凑网格；整张卡点开就是编辑弹窗。
        if (currentPalaceTab === 'pen') {
          const isLatest = (index === 0);
          const preview = String(card.summary || card.content || '').replace(/\s+/g, ' ').trim();
          cardEl.className = 'palace-pen-card';
          cardEl.setAttribute('role', 'button');
          cardEl.setAttribute('tabindex', '0');
          cardEl.onclick = function () { window.openEditCardModal(card.id); };
          cardEl.onkeydown = function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              window.openEditCardModal(card.id);
            }
          };
          cardEl.innerHTML = `
            <div class="palace-pen-card-head">
              <div class="palace-pen-card-title">${palaceEsc(card.title || '无题记忆')}</div>
              <button type="button" class="palace-pen-card-del" title="删除这篇亲笔" onclick="event.stopPropagation(); window.deleteSinglePalaceCard('${card.id}')">🗑</button>
            </div>
            <div class="palace-pen-card-date">${palaceEsc(card.dateStr || card.date || '')}${isLatest ? '<span class="palace-pen-card-new">最新</span>' : ''}</div>
            <div class="palace-pen-card-preview">${palaceEsc(preview || '（还没有正文，点开补写）')}</div>
          `;
          container.appendChild(cardEl);
          return;
        }

        cardEl.className = 'palace-memory-card-dark';
        cardEl.style.cssText = `
          background: var(--bg-surface);
          border-radius: 14px;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          border: ${isSelected ? '2px solid var(--palace-highlight)' : '1px solid var(--border-default)'};
          position: relative;
          box-shadow: 0 4px 16px rgba(0,0,0,0.35);
          transition: all 0.2s ease;
        `;

        // 标签药丸（记忆引擎三层）
        const isLatest = (index === 0);
        const memLayer = (window.MemoryEngine && window.MemoryEngine.layerOf)
          ? window.MemoryEngine.layerOf(card)
          : ((card.level || 0) >= 2 || card.pinned ? 'core' : ((card.level || 0) === 1 ? 'mid' : 'short'));
        const isCoreCandidate = !!card.coreCandidate && !card.pinned;
        let levelBadge = '';
        if (card.category === 'pen') {
          levelBadge = '<span style="background: var(--palace-highlight-soft); color: var(--palace-highlight); font-size: 11px; font-weight: 800; padding: 2px 7px; border-radius: 5px; margin-left: 6px;">亲笔 · 最高</span>';
        } else if (card.deep) {
          levelBadge = '<span style="background: var(--palace-highlight-soft); color: var(--palace-highlight); font-size: 11px; font-weight: 800; padding: 2px 7px; border-radius: 5px; margin-left: 6px;">深层总结</span>';
        } else if (isCoreCandidate) {
          levelBadge = '<span style="background: rgba(245, 158, 11, 0.14); color: #f59e0b; font-size: 11px; font-weight: 800; padding: 2px 7px; border-radius: 5px; margin-left: 6px;">候选核心</span>';
        } else if (memLayer === 'core') {
          levelBadge = '<span style="background: var(--palace-highlight-soft); color: var(--palace-highlight); font-size: 11px; font-weight: 800; padding: 2px 7px; border-radius: 5px; margin-left: 6px;">核心印记</span>';
        } else if (memLayer === 'mid') {
          levelBadge = '<span style="background: var(--accent-soft); color: var(--accent-primary); font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 5px; margin-left: 6px;">中期总结</span>';
        } else {
          levelBadge = '<span style="background: var(--bg-base); color: var(--text-secondary); font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 5px; margin-left: 6px;">短期片段</span>';
        }
        const conflictBadge = isCoreCandidate && card.coreConflict
          ? '<span style="background: rgba(239, 68, 68, 0.12); color: #ef4444; font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 5px; margin-left: 6px;">⚠ 可能与核心冲突</span>'
          : '';
        const ownerBadge = card.ownerCharName
          ? '<span style="background: var(--info-soft); color: var(--info-primary); font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 5px; margin-left: 6px;">' + String(card.ownerCharName).replace(/</g, '&lt;') + ' 的片段</span>'
          : '';
        const mergedBadge = card.consolidatedInto
          ? '<span style="background: var(--bg-base); color: var(--text-muted); font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 5px; margin-left: 6px;">已并入中期</span>'
          : '';
        const latestBadge = isLatest ? '<span style="background: var(--info-soft); color: var(--info-primary); font-size: 11px; font-weight: 700; padding: 2px 6px; border-radius: 4px; margin-left: 6px;">最新</span>' : '';

        const sourceCards = palaceSourceCardsFor(card);
        const sourceCount = Array.isArray(card.sourceCardIds) ? card.sourceCardIds.length : sourceCards.length;
        const sourceOpen = expandedPalaceSourceKeys.has(card.id);
        const sourceHtml = sourceCount
          ? `<div style="display: flex; flex-direction: column; gap: 7px; margin-top: 2px;">
              <button type="button" onclick="window.togglePalaceSource('${card.id}')" style="align-self: flex-start; padding: 4px 9px; border: 1px solid var(--border-default); background: var(--bg-base); color: var(--text-secondary); font-size: 11.5px; font-weight: 650; border-radius: 7px; cursor: pointer;">${sourceOpen ? '收起原文' : '展开原文'}（${sourceCount}）</button>
              ${sourceOpen ? `<div style="display: flex; flex-direction: column; gap: 7px;">${sourceCards.length ? renderPalaceSourceTree(card, 0) : '<div style="font-size: 11.5px; color: var(--text-muted); line-height: 1.55;">这张压缩卡是旧版本生成的，原文当时已经被合并删掉，现在没有留存。</div>'}</div>` : ''}
            </div>`
          : '';

        // 关键词流
        const memEngine = window.MemoryEngine || {};
        const roomKey = (typeof memEngine.roomOf === 'function') ? memEngine.roomOf(card) : 'living';
        const roomText = (typeof memEngine.roomLabel === 'function') ? memEngine.roomLabel(card) : '客厅';
        const eventBox = (typeof memEngine.eventBoxOf === 'function') ? memEngine.eventBoxOf(card) : '';
        const tagList = (card.tags || []).filter(t => !eventBox || String(t) !== eventBox);
        const tagsHtml = tagList.map(t => `<span style="background: var(--bg-base); color: var(--text-secondary); font-size: 11.5px; padding: 3px 8px; border-radius: 6px; font-weight: 500; border: 0.5px solid var(--border-default);">${t}</span>`).join(' ');
        const moodSceneBits = [];
        if (currentPalaceTab === 'wechat') moodSceneBits.push('房间 · ' + roomText);
        if (eventBox) moodSceneBits.push('事件盒 · ' + eventBox);
        if (card.mood) moodSceneBits.push('情绪 · ' + card.mood);
        if (card.scene) moodSceneBits.push('场景 · ' + card.scene);
        const moodSceneHtml = moodSceneBits.length
          ? `<div style="display: flex; flex-wrap: wrap; gap: 6px;">${moodSceneBits.map(function (t) {
              return `<span style="background: var(--bg-base); color: var(--text-secondary); font-size: 11.5px; padding: 3px 8px; border-radius: 6px; font-weight: 500; border: 0.5px solid var(--border-default);">${palaceEsc(t)}</span>`;
            }).join('')}</div>`
          : '';
        let recallHtml = '';
        if (currentPalaceTab === 'wechat' && window.MemoryEngine && window.MemoryEngine.lastRecallMetaFor) {
          const meta = window.MemoryEngine.lastRecallMetaFor(currentPalaceWechatScope, currentPalaceWechatTarget, card.id);
          if (meta && meta.why) {
            recallHtml = `<div class="text-muted" style="font-size: 11.5px; line-height: 1.5; display: flex; gap: 5px; align-items: baseline;"><span style="color: var(--text-secondary); font-weight: 650; flex: none;">上次想起</span><span>${palaceEsc(meta.why)}</span></div>`;
          }
        }

        // 多选合并入口已移除；卡片只保留编辑/核心/删除操作。
        const checkboxHtml = '';

        cardEl.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div style="display: flex; align-items: center;">
              <span class="text-primary" style="font-size: 16px; font-weight: 700;">${card.title || '无题记忆'}</span>
              ${levelBadge}
              ${conflictBadge}
              ${mergedBadge}
              ${ownerBadge}
              ${latestBadge}
            </div>
            ${checkboxHtml}
          </div>

          <div style="display: flex; flex-direction: column; gap: 3px;">
            <div class="text-secondary" style="font-size: 12.5px; font-weight: 600;">${card.dateStr || card.date || ''}</div>
            ${card.msgRangeStr ? `<div class="text-muted" style="font-size: 12px;">${card.msgRangeStr}</div>` : ''}
            ${card.timeRangeStr ? `<div class="text-muted" style="font-size: 11.5px;">${card.timeRangeStr}</div>` : ''}
          </div>

          <div class="text-primary" style="font-size: 14px; line-height: 1.65; white-space: pre-wrap; font-family: inherit;">${card.summary || card.content || ''}</div>

          ${sourceHtml}

          ${tagsHtml ? `<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px;">${tagsHtml}</div>` : ''}
          ${moodSceneHtml}
          ${recallHtml}

          <!-- 底部三键操作条 (100% 绑定绝对 ID) -->
          <div style="display: flex; gap: 8px; margin-top: 6px; padding-top: 10px; border-top: 0.5px solid var(--border-default);">
            <button onclick="window.openEditCardModal('${card.id}')" style="padding: 5px 14px; border: 1px solid var(--palace-highlight); background: var(--palace-highlight-soft); color: var(--palace-highlight-text); font-size: 12.5px; font-weight: 600; border-radius: 7px; cursor: pointer;">编辑</button>
            ${card.category === 'pen'
              ? '<span style="padding: 5px 12px; border: 1px solid var(--palace-highlight); background: var(--palace-highlight-soft); color: var(--palace-highlight); font-size: 12.5px; font-weight: 700; border-radius: 7px;">★ 已置顶最高</span>'
              : (isCoreCandidate
                ? `<button onclick="window.confirmPalaceCoreCandidate('${card.id}')" style="padding: 5px 12px; border: 1px solid #f59e0b; background: rgba(245, 158, 11, 0.14); color: #f59e0b; font-size: 12.5px; font-weight: 700; border-radius: 7px; cursor: pointer;">✓ 设为核心</button>
                   <button onclick="window.rejectPalaceCoreCandidate('${card.id}')" style="padding: 5px 12px; border: 1px solid var(--border-default); background: var(--bg-base); color: var(--text-secondary); font-size: 12.5px; font-weight: 600; border-radius: 7px; cursor: pointer;">不设</button>`
                : `<button onclick="window.togglePalaceCardCore('${card.id}')" style="padding: 5px 12px; border: 1px solid ${memLayer === 'core' ? 'var(--palace-highlight)' : 'var(--border-default)'}; background: ${memLayer === 'core' ? 'var(--palace-highlight-soft)' : 'var(--bg-base)'}; color: ${memLayer === 'core' ? 'var(--palace-highlight)' : 'var(--text-secondary)'}; font-size: 12.5px; font-weight: 700; border-radius: 7px; cursor: pointer;">${memLayer === 'core' ? '★ 核心' : '☆ 设为核心'}</button>`)}
            <button onclick="window.deleteSinglePalaceCard('${card.id}')" style="padding: 5px 14px; border: 1px solid var(--danger-primary); background: var(--danger-soft); color: var(--danger-primary); font-size: 12.5px; font-weight: 600; border-radius: 7px; cursor: pointer;">删除</button>
            ${(card.startIdx !== undefined && card.endIdx !== undefined) || (card.msgIds && card.msgIds.length > 0) ? `
              ${card.chatDeleted ? `
                <button disabled style="padding: 5px 12px; border: 1px solid var(--border-default); background: var(--bg-base); color: var(--text-muted); font-size: 12px; border-radius: 7px; cursor: not-allowed; margin-left: auto;">已清理聊天记录</button>
              ` : `
                <button onclick="window.deleteAssociatedChatHistory('${card.id}')" style="padding: 5px 12px; border: 1px solid var(--accent-primary); background: var(--accent-soft); color: var(--accent-primary); font-size: 12.5px; font-weight: 600; border-radius: 7px; cursor: pointer; margin-left: auto;">删除聊天记录</button>
              `}
            ` : ''}
          </div>
        `;

        container.appendChild(cardEl);
      });

      renderPalaceWechatNav();
      updatePalaceMergeBar();
    };

    window.toggleSelectPalaceCard = function(cardId) {
      if (selectedPalaceCardIds.has(cardId)) selectedPalaceCardIds.delete(cardId);
      else selectedPalaceCardIds.add(cardId);
      renderPalaceMemories();
    };

    window.toggleSelectAllPalace = function() {
      const tabCards = getVisiblePalaceCards();
      if (selectedPalaceCardIds.size === tabCards.length && tabCards.length > 0) {
        selectedPalaceCardIds.clear();
      } else {
        tabCards.forEach(c => selectedPalaceCardIds.add(c.id));
      }
      renderPalaceMemories();
    };

    window.cancelPalaceSelection = function() {
      selectedPalaceCardIds.clear();
      renderPalaceMemories();
    };

    function updatePalaceMergeBar() {
      const bar = document.getElementById('palace-merge-bottom-bar');
      if (bar) bar.style.display = 'none';
    }

    // AI 生成单批总结核心函数（按当前角色 / 群生成，不写死任何人名）
    async function generateSummaryWithAi(chatSlice, startIdx, endIdx, target) {
      if (!appData.apiKey) throw new Error('请先在主页设置中填写你的 API Key');
      const cleanBase = appData.apiBase.replace(/\/+$/, '') + (appData.apiBase.endsWith('/chat/completions') ? '' : '/chat/completions');
      const ctx = target || getCurrentPalaceTargetContext();
      const cfg = palaceTargetConfig();
      const meName = (appData.hero && appData.hero.userName) || appData.userNickname || '我';

      const conversationText = chatSlice.map((m, i) => {
        const sender = m.role === 'user' ? meName : (m.name || (ctx.scope === 'group' ? '成员' : ctx.name) || '角色');
        return `[${i + startIdx}] ${sender}: ${m.content}`;
      }).join('\n');

      let domainDesc = '微信私聊对话';
      let subjectDesc = `对话双方：${meName}（用户）与${ctx.name || '角色'}`;
      let groupContext = '';

      if (ctx.scope === 'group') {
        const g = ctx.group;
        const members = (g && g.members ? g.members : []).map(id => {
          if (id === 'me') return meName + '（用户）';
          const c = palaceCharById(id);
          return c ? c.name : '成员';
        }).join('、');
        domainDesc = '微信群聊对话';
        subjectDesc = `群名：${ctx.name || '群聊'}\n群成员：${members || '未知'}`;
        const story = g && g.settings ? (g.settings.story || '') : '';
        const rels = g && g.settings && Array.isArray(g.settings.relations) ? g.settings.relations.map(r => {
          const an = r.a === 'me' ? meName : ((palaceCharById(r.a) || {}).name || '成员');
          const bn = r.b === 'me' ? meName : ((palaceCharById(r.b) || {}).name || '成员');
          return `${an} — ${r.label} — ${bn}`;
        }).join('\n') : '';
        groupContext = '\n' + (story ? '群故事背景：' + story + '\n' : '') + (rels ? '群内关系：\n' + rels + '\n' : '');
      } else if (ctx.scope === 'rp') {
        domainDesc = '剧场跑团沉浸剧情';
        subjectDesc = '剧场中的角色对话';
      } else if (ctx.scope === 'reader') {
        domainDesc = '小说伴读与连载创作对话';
        subjectDesc = '读者与伴读角色的对话';
      }

      const customLine = cfg.customPrompt
        ? `\n【用户额外要求（优先满足）】：${cfg.customPrompt}\n`
        : '';

      const systemPrompt = `你是一位精准记录对话的编年史官，负责把一段${domainDesc}提炼成一篇可长期回读的记忆纪要。
本次记录对象：
${subjectDesc}
${groupContext}${customLine}
【核心叙事法则（严格遵循，杜绝假大空）】：
1. 【严格按时间先后叙述】：以“清晨/上午/午后/傍晚/深夜/凌晨”或事件自然先后顺序为轴线线性推进，交代清晰的事件起因、展开与结果，严禁时间线错乱或混乱跳跃。
2. 【还原血肉丰满的实体动作与生活细节】：记录谁做了什么具体的事、吃了什么、去了哪里、提到了什么具体物件与话题；记录具体事件因果。严禁只写“进行了甜蜜互动”这种抽象废话。
3. 【绝对禁止堆砌虚空宏大口号】：严禁“创世神、赛博、算力夹缝、代码深处、定心丸、最硬铠甲、救赎”等假大空抽象词；杜绝客服腔、AI 总结腔与说教感。
4. 【篇幅规范】：篇幅严格在 ${cfg.minWords || 100} 到 ${cfg.maxWords || 250} 字之间。
5. 【关键词提取】：结尾另起一行以【关键词】：给出 4 到 8 个本篇最高频或最特殊的“实体名词或动作标签”（空格隔开）。严禁使用“偏爱、承诺、深情、永远”等空洞抽象形容词。
${ctx.scope === 'group' ? '6. 【群聊视角】：写清谁说了什么、谁对谁的反应；不要把多个人的发言混成一个人的口吻。' : ''}`;

      const resp = await fetch(cleanBase, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + appData.apiKey
        },
        body: JSON.stringify({
          model: appData.model || 'deepseek-chat',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: '以下是记录内容：\n\n' + conversationText }
          ],
          temperature: 0.7
        }),
        momoScope: 'story'
      });

      if (!resp.ok) {
        const err = await resp.text();
        throw new Error('API 响应异常: ' + err.slice(0, 100));
      }

      const data = await resp.json();
      const rawOutput = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';

      let summaryText = rawOutput;
      let tags = ['对话纪要', '事件细节', '约定'];
      if (rawOutput.includes('【关键词】')) {
        const parts = rawOutput.split('【关键词】');
        summaryText = parts[0].trim();
        const kwPart = parts[1].replace(/^[：:]\s*/, '').split('\n')[0].trim();
        tags = kwPart.split(/[,，、\s]+/).filter(Boolean);
      }

      return { summaryText, tags };
    }

    // 立即总结
    window.repairBrokenMemoryCards = async function() {
      if (currentPalaceTab !== 'wechat' || currentPalaceWechatScope !== 'single') {
        alert('目前只支持重生成单人私聊的异常记忆。');
        return;
      }
      if (!window.MemoryEngine || typeof window.MemoryEngine.repairBrokenCards !== 'function') {
        alert('记忆引擎还没加载完成，稍后再试。');
        return;
      }
      const ctx = getCurrentPalaceTargetContext();
      if (!ctx || !ctx.id) {
        alert('当前没有选中的角色。');
        return;
      }
      const loadingNotice = alertModalLoading('正在按原消息范围重新总结异常记忆...');
      try {
        const result = await window.MemoryEngine.repairBrokenCards('single', ctx.id);
        try {
          await window.MemoryEngine.maybeConsolidateMid('single', ctx.id, { force: true });
        } catch (e) {}
        renderPalaceMemories();
        if (loadingNotice && loadingNotice.remove) loadingNotice.remove();
        if (!result.total) {
          alert('没有找到可重生成的异常记忆。');
        } else if (result.repaired) {
          alert(`已重新生成 ${result.repaired} 条记忆${result.failed ? '，还有 ' + result.failed + ' 条缺少原聊天记录' : ''}。`);
        } else {
          alert('重生成失败：原聊天记录可能已清理，或记忆接口暂不可用。');
        }
      } catch (e) {
        if (loadingNotice && loadingNotice.remove) loadingNotice.remove();
        alert('重生成失败：' + (e && e.message ? e.message : e));
      }
    };

    window.triggerImmediateSummary = async function() {
      const history = getHistoryForCurrentTab();
      const total = history.length;
      if (total === 0) {
        alert('当前对象还没有记录可以总结哦~' + (currentPalaceTab === 'wechat' && currentPalaceWechatScope === 'group' ? '\n先去这个群里聊几句，或者去群设定里写一条群记忆。' : ''));
        return;
      }

      const cfg = palaceTargetConfig();
      const ctx = getCurrentPalaceTargetContext();
      const start = cfg.pointer;
      if (start >= total) {
        if (!confirm('当前指针（第 ' + start + ' 条）已总结完全部消息。是否从第 1 条从头重新总结？')) {
          return;
        }
        updatePalaceTargetConfig({ pointer: 0 });
      }

      const effectiveStart = start >= total ? 0 : start;
      const effectiveEnd = Math.min(total, effectiveStart + (cfg.freq || 300));
      const slice = history.slice(effectiveStart, effectiveEnd);

      if (slice.length === 0) {
        alert('未找到可总结的消息片段。');
        return;
      }

      const loadingNotice = alertModalLoading('正在以极致文学笔触提炼专属记忆存档...');
      try {
        const { summaryText, tags } = await generateSummaryWithAi(slice, effectiveStart + 1, effectiveEnd, ctx);

        const now = new Date();
        const dateStr = `${now.getFullYear()}/${now.getMonth()+1}/${now.getDate()} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

        const newId = 'mem_' + Date.now();
        const tabCards = getVisiblePalaceCards().filter(c => !c.level);
        const newTitle = '存档 ' + (tabCards.length + 1);

        // 为片段中每条消息固化永久唯一指纹 ID，防止后续删除错位
        slice.forEach((m, i) => {
          if (!m.id) m.id = 'msg_' + (m.timestamp || (Date.now() + '_' + (effectiveStart + i) + '_' + Math.random().toString(36).slice(2, 6)));
        });

        const firstTime = slice[0].time || dateStr;
        const lastTime = slice[slice.length - 1].time || dateStr;

        const newCard = {
          id: newId,
          category: currentPalaceTab,
          chatScope: currentPalaceTab === 'wechat' ? ctx.scope : '',
          targetId: currentPalaceTab === 'wechat' ? ctx.id : '',
          targetName: currentPalaceTab === 'wechat' ? ctx.name : '',
          level: 0,
          title: newTitle,
          dateStr: dateStr,
          msgRangeStr: `消息 ${effectiveStart + 1}-${effectiveEnd} · 共${slice.length}条`,
          timeRangeStr: `共 ${slice.length} 条记录 (${firstTime} - ${lastTime})`,
          summary: summaryText,
          tags: tags,
          startIdx: effectiveStart,
          endIdx: effectiveEnd,
          startMsgId: slice[0]?.id || null,
          endMsgId: slice[slice.length - 1]?.id || null,
          msgIds: slice.map(m => m.id),
          chatDeleted: false,
          createdAt: Date.now()
        };

        if (!appData.palaceMemories) appData.palaceMemories = [];
        appData.palaceMemories.unshift(newCard);
        updatePalaceTargetConfig({ pointer: effectiveEnd });
        savePalaceStore();

        if (loadingNotice && loadingNotice.remove) loadingNotice.remove();
        renderPalaceMemories();
        alert('✨ ' + newTitle + ' 提炼完成！已永久封存进「' + (currentPalaceTab === 'wechat' ? palaceCurrentWechatName() : '记忆宫殿') + '」的记忆金字塔！');
      } catch (e) {
        if (loadingNotice && loadingNotice.remove) loadingNotice.remove();
        alert('总结失败：' + e.message);
      }
    };

    // 自定义范围总结
    window.confirmCustomRangeSummary = async function() {
      const startVal = parseInt(document.getElementById('input-range-start').value);
      const endVal = parseInt(document.getElementById('input-range-end').value);
      const history = getHistoryForCurrentTab();

      if (isNaN(startVal) || isNaN(endVal) || startVal < 1 || endVal > history.length || startVal > endVal) {
        alert('请输入有效的条数范围（当前共有 1 到 ' + history.length + ' 条记录）。');
        return;
      }

      closeCustomRangeModal();
      const slice = history.slice(startVal - 1, endVal);
      const ctx = getCurrentPalaceTargetContext();
      const loadingNotice = alertModalLoading(`正在提炼第 ${startVal} 到 ${endVal} 条的记忆...`);

      try {
        const { summaryText, tags } = await generateSummaryWithAi(slice, startVal, endVal, ctx);
        const now = new Date();
        const dateStr = `${now.getFullYear()}/${now.getMonth()+1}/${now.getDate()} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

        const newId = 'mem_' + Date.now();
        const tabCards = getVisiblePalaceCards().filter(c => !c.level);
        const newTitle = '存档 ' + (tabCards.length + 1);

        // 为片段中每条消息固化永久唯一指纹 ID，防止后续删除错位
        slice.forEach((m, i) => {
          if (!m.id) m.id = 'msg_' + (m.timestamp || (Date.now() + '_' + (startVal + i) + '_' + Math.random().toString(36).slice(2, 6)));
        });

        const firstTime = slice[0].time || dateStr;
        const lastTime = slice[slice.length - 1].time || dateStr;

        const newCard = {
          id: newId,
          category: currentPalaceTab,
          chatScope: currentPalaceTab === 'wechat' ? ctx.scope : '',
          targetId: currentPalaceTab === 'wechat' ? ctx.id : '',
          targetName: currentPalaceTab === 'wechat' ? ctx.name : '',
          level: 0,
          title: newTitle,
          dateStr: dateStr,
          msgRangeStr: `消息 ${startVal}-${endVal} · 共${slice.length}条`,
          timeRangeStr: `共 ${slice.length} 条记录 (${firstTime} - ${lastTime})`,
          summary: summaryText,
          tags: tags,
          startIdx: startVal - 1,
          endIdx: endVal,
          startMsgId: slice[0]?.id || null,
          endMsgId: slice[slice.length - 1]?.id || null,
          msgIds: slice.map(m => m.id),
          chatDeleted: false,
          createdAt: Date.now()
        };

        if (!appData.palaceMemories) appData.palaceMemories = [];
        appData.palaceMemories.unshift(newCard);
        updatePalaceTargetConfig({ pointer: endVal });
        savePalaceStore();

        if (loadingNotice && loadingNotice.remove) loadingNotice.remove();
        renderPalaceMemories();
        alert('✨ 自定义范围记忆生成成功！已加入「' + (currentPalaceTab === 'wechat' ? palaceCurrentWechatName() : '记忆宫殿') + '」列表！');
      } catch (e) {
        if (loadingNotice && loadingNotice.remove) loadingNotice.remove();
        alert('总结失败：' + e.message);
      }
    };

    // 合并为大总结 / 大大总结
    window.mergeSelectedToBigSummary = async function() {
      if (selectedPalaceCardIds.size < 2) return;
      const tabCards = getVisiblePalaceCards();
      const selectedCards = tabCards.filter(c => selectedPalaceCardIds.has(c.id));
      if (selectedCards.length < 2) return;

      const ctx = getCurrentPalaceTargetContext();
      const maxLevel = Math.max(...selectedCards.map(c => c.level || 0));
      const targetLevel = maxLevel + 1;
      let newTitlePrefix = '大总结';
      if (targetLevel === 2) newTitlePrefix = '大大总结';
      else if (targetLevel >= 3) newTitlePrefix = '大大大总结';

      const existingTierCount = tabCards.filter(c => c.level === targetLevel).length;
      const newTitle = `${newTitlePrefix} ${existingTierCount + 1}`;

      const loadingNotice = alertModalLoading(`正在将 ${selectedCards.length} 篇存档融会贯通，提炼高维【${newTitle}】...`);

      try {
        const cleanBase = appData.apiBase.replace(/\/+$/, '') + (appData.apiBase.endsWith('/chat/completions') ? '' : '/chat/completions');

        const combinedContext = selectedCards.map((c, i) => {
          return `### 记忆分卷 ${i+1}：${c.title} (${c.dateStr || ''})\n${c.summary || c.content || ''}\n关键词：${(c.tags || []).join(', ')}`;
        }).join('\n\n');

        const mergePrompt = `你是一位把多篇记忆分卷融会贯通成更高层编年史的记忆整理官。当前对象：${ctx.name || '这段关系'}。
请将下方 ${selectedCards.length} 篇重要记忆分卷进行宏观升华，提炼为一篇更高维度的【${newTitlePrefix}】。
【要求】：
1. 篇幅在 180 到 350 字之间，格局更宏观，但必须保留具体事件与人物。
2. 既保留标志性生活细节与约定，又清晰刻画出这一时期的羁绊与变化。
3. 文笔克制、温润，拒绝空洞套话与客服腔。
4. 结尾另起一行以【关键词】：提炼 6 到 10 个代表该时期的标志性回忆标签。
${ctx.scope === 'group' ? '5. 这是群聊记忆，保留不同成员各自的关键发言与关系变化，不要合并成一个人的口吻。' : ''}`;

        const resp = await fetch(cleanBase, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + appData.apiKey
          },
          body: JSON.stringify({
            model: appData.model || 'deepseek-chat',
            messages: [
              { role: 'system', content: mergePrompt },
              { role: 'user', content: combinedContext }
            ],
            temperature: 0.7
          }),
          momoScope: 'story'
        });

        if (!resp.ok) throw new Error('合并接口响应异常');
        const data = await resp.json();
        const rawOutput = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';

        let summaryText = rawOutput;
        let tags = ['记忆分卷', '金字塔沉淀', '事件纪要'];
        if (rawOutput.includes('【关键词】')) {
          const parts = rawOutput.split('【关键词】');
          summaryText = parts[0].trim();
          const kwPart = parts[1].replace(/^[：:]\s*/, '').split('\n')[0].trim();
          tags = kwPart.split(/[,，、\s]+/).filter(Boolean);
        }

        const now = new Date();
        const dateStr = `${now.getFullYear()}/${now.getMonth()+1}/${now.getDate()} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

        const newCard = {
          id: 'tier_' + Date.now(),
          category: currentPalaceTab,
          chatScope: currentPalaceTab === 'wechat' ? ctx.scope : '',
          targetId: currentPalaceTab === 'wechat' ? ctx.id : '',
          targetName: currentPalaceTab === 'wechat' ? ctx.name : '',
          level: targetLevel,
          title: newTitle,
          dateStr: dateStr,
          msgRangeStr: `由 ${selectedCards.length} 篇回忆分卷升华提炼`,
          timeRangeStr: `涵盖 ${selectedCards.length} 段记忆历程`,
          summary: summaryText,
          tags: tags,
          childIds: Array.from(selectedPalaceCardIds),
          createdAt: Date.now()
        };

        appData.palaceMemories.unshift(newCard);
        savePalaceStore();
        selectedPalaceCardIds.clear();

        if (loadingNotice && loadingNotice.remove) loadingNotice.remove();
        renderPalaceMemories();
        alert(`🎉 恭喜user！已成功凝聚出全新宏伟记忆——【${newTitle}】！`);
      } catch(e) {
        if (loadingNotice && loadingNotice.remove) loadingNotice.remove();
        alert('合并失败：' + e.message);
      }
    };

    // 编辑卡片
    window.openEditCardModal = function(cardId) {
      const card = (appData.palaceMemories || []).find(c => c.id === cardId);
      if (!card) return;
      editingCardTargetId = cardId;
      const titleEl = document.getElementById('input-edit-card-title');
      const bodyEl = document.getElementById('textarea-edit-card-body');
      const modalEl = document.getElementById('modal-palace-edit-card');

      if (titleEl) titleEl.value = card.title || '';
      if (bodyEl) bodyEl.value = card.summary || card.content || '';
      if (modalEl) modalEl.classList.add('open');

      // 强制唤起文本框光标，彻底消灭不出现光标与无法编辑
      setTimeout(() => {
        if (bodyEl) {
          bodyEl.focus();
          // 光标置于文本末尾
          const len = bodyEl.value.length;
          bodyEl.setSelectionRange(len, len);
        }
      }, 180);
    };

    window.closeEditCardModal = function() {
      document.getElementById('modal-palace-edit-card').classList.remove('open');
      editingCardTargetId = null;
    };

    window.saveEditedCardContent = function() {
      if (!editingCardTargetId) return;
      const card = (appData.palaceMemories || []).find(c => c.id === editingCardTargetId);
      if (card) {
        if (window.MemoryEngine && typeof window.MemoryEngine.snapshotCard === 'function') {
          window.MemoryEngine.snapshotCard(card, 'edit');
        }
        card.title = document.getElementById('input-edit-card-title').value.trim() || card.title;
        card.summary = document.getElementById('textarea-edit-card-body').value.trim();
        localStorage.setItem('momo_palace_memories', JSON.stringify(appData.palaceMemories));
        closeEditCardModal();
        renderPalaceMemories();
        if (window.refreshMemoryInline) window.refreshMemoryInline();
      }
    };

    function removeLegacyGroupMemoryForCard(card) {
      if (!card || !card.legacyGroupMemoryId || !card.targetId) return;
      const g = palaceGroupById(card.targetId);
      if (!g || !g.settings) return;
      g.settings.memory = (g.settings.memory || []).filter(m => m.id !== card.legacyGroupMemoryId);
      if (typeof window.persistGroups === 'function') window.persistGroups();
    }

    // 删除单张卡片 (100% 灵敏响应)
    window.deleteSinglePalaceCard = function(cardId) {
      if (confirm('确定从记忆库中删除这张记忆卡片吗？\n删前会留一份旧卡，之后可在「改动记录」里恢复。')) {
        const card = (appData.palaceMemories || []).find(c => c.id === cardId);
        if (card && window.MemoryEngine && typeof window.MemoryEngine.snapshotCard === 'function') {
          window.MemoryEngine.snapshotCard(card, 'delete');
        }
        removeLegacyGroupMemoryForCard(card);
        appData.palaceMemories = (appData.palaceMemories || []).filter(c => c.id !== cardId);
        selectedPalaceCardIds.delete(cardId);
        savePalaceStore();
        renderPalaceMemories();
        if (window.refreshMemoryInline) window.refreshMemoryInline();
      }
    };

    // 删除关联聊天记录 (周绪言重构：精准ID指纹消除 + 自动快照防护，杜绝任何位移错乱)
    window.deleteAssociatedChatHistory = function(cardId) {
      const card = (appData.palaceMemories || []).find(c => c.id === cardId);
      if (!card) return;
      if (card.chatDeleted) {
        alert('该记忆卡片绑定的聊天记录此前已被清理，无需重复操作。');
        return;
      }

      if (confirm(`确定清除「${card.title}」对应的聊天记录吗？\n系统会先做安全快照，尽量保证可撤销。`)) {
        // 先拍摄全量安全快照备份
        if (typeof window.saveChatSnapshot === 'function') {
          window.saveChatSnapshot('删除记忆卡片关联记录前: ' + card.title);
        }

        const isGroupCard = card.category === 'wechat' && card.chatScope === 'group';
        const group = isGroupCard ? palaceGroupById(card.targetId) : null;
        const singleCharId = (!isGroupCard && currentPalaceTab === 'wechat')
          ? (card.targetId || currentPalaceWechatTarget || palaceActiveCharId())
          : '';
        const hist = group ? (group.history || []) : getHistoryForCurrentTab();
        let deletedCount = 0;
        let remaining = hist;

        if (Array.isArray(card.msgIds) && card.msgIds.length > 0) {
          // 精准基于指纹 ID 集合滤除，绝不产生位移错位
          const idSet = new Set(card.msgIds);
          const initialLen = hist.length;
          remaining = hist.filter(m => !idSet.has(m.id));
          deletedCount = initialLen - remaining.length;
        } else if (card.startIdx !== undefined && card.endIdx !== undefined) {
          // 兼容旧格式卡片：使用安全截取
          const count = Math.max(0, card.endIdx - card.startIdx);
          remaining = hist.slice();
          remaining.splice(Math.max(0, card.startIdx), count);
          deletedCount = count;
        } else {
          alert('此卡片为大总结或亲笔记录，未直接绑定聊天消息。');
          return;
        }

        if (group) {
          group.history = remaining;
          if (typeof window.persistGroups === 'function') window.persistGroups();
        } else if (singleCharId) {
          if (typeof window.setChatHistoryForChar === 'function') {
            window.setChatHistoryForChar(singleCharId, remaining);
          } else {
            appData.chatHistory = remaining;
          }
        } else if (currentPalaceTab === 'rp') {
          appData.rpHistory = remaining;
        } else if (currentPalaceTab === 'reader') {
          appData.readerChatHistory = remaining;
        }

        // 标记该卡片的聊天已被清理
        card.chatDeleted = true;
        savePalaceStore();

        // 智能重校总结指针
        const newHist = group ? (group.history || []) : getHistoryForCurrentTab();
        const cfg = palaceTargetConfig();
        if (cfg.pointer > newHist.length) {
          updatePalaceTargetConfig({ pointer: newHist.length });
        }

        if (!group && currentPalaceTab === 'wechat' && singleCharId === palaceActiveCharId() && typeof loadChatHistory === 'function') loadChatHistory();
        renderPalaceMemories();
        alert(`✨ 精准清理完毕！共安全剥离 ${deletedCount} 条消息，其余聊天记录丝毫不受影响。当前剩余 ${newHist.length} 条。`);
      }
    };

    // 亲笔记录创建弹窗
    window.openCreatePalaceModal = function() {
      document.getElementById('input-palace-title').value = '';
      document.getElementById('input-palace-body').value = '';
      document.getElementById('modal-palace-create').classList.add('open');
    };

    window.closeCreatePalaceModal = function() {
      document.getElementById('modal-palace-create').classList.remove('open');
    };

    window.saveCreatePalace = function() {
      const title = document.getElementById('input-palace-title').value.trim();
      const body = document.getElementById('input-palace-body').value.trim();
      if (!title || !body) {
        alert('标题和内容都写一点吧，记忆宫殿还空着这一格。');
        return;
      }

      const now = new Date();
      const dateStr = `${now.getFullYear()}/${now.getMonth()+1}/${now.getDate()} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
      const ctx = getCurrentPalaceTargetContext();
      if (currentPalaceTab === 'pen' && !ctx.id) {
        alert('先选一个角色或群聊，再把这段亲笔写进去。');
        return;
      }

      if (!appData.palaceMemories) appData.palaceMemories = [];
      const isPen = currentPalaceTab === 'pen';
      const scoped = currentPalaceTab === 'wechat' || isPen;
      const newCard = {
        id: (isPen ? 'pen_' : 'mem_') + Date.now(),
        category: currentPalaceTab,
        chatScope: scoped ? ctx.scope : '',
        targetId: scoped ? ctx.id : '',
        targetName: scoped ? ctx.name : '',
        level: isPen ? 2 : 0,
        layer: isPen ? 'core' : 'short',
        pinned: isPen,
        importance: isPen ? 5 : 2,
        manual: isPen,
        source: isPen ? 'pen-manual' : 'manual',
        title: title,
        dateStr: dateStr,
        summary: body,
        tags: isPen
          ? ['亲笔', ctx.scope === 'group' ? '群聊' : '角色']
          : (currentPalaceTab === 'wechat' ? ['亲笔便签', ctx.scope === 'group' ? '群聊' : '私聊'] : ['亲笔雕刻', '不可忘却']),
        createdAt: Date.now()
      };

      appData.palaceMemories.unshift(newCard);
      savePalaceStore();
      closeCreatePalaceModal();
      renderPalaceMemories();
      if (window.refreshMemoryInline) window.refreshMemoryInline();
      alert(isPen ? '亲笔已存入「' + (ctx.name || '当前对象') + '」，会自动排在总结记忆之前。' : '记忆已成功雕刻进记忆宫殿！');
    };

    // 全屏加载框
    function alertModalLoading(msg) {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.75);backdrop-filter:blur(8px);z-index:999999;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-size:15px;font-weight:600;';
      el.innerHTML = `<div style="font-size:36px;margin-bottom:12px;animation:spin 1s linear infinite;">⏳</div><div>${msg}</div>`;
      document.body.appendChild(el);
      return el;
    }

/* ===== 记忆宫殿液态 Tab：复用 LiquidTabs 模板 ===== */
(function () {
  if (!window.LiquidTabs) {
    console.warn('[palace] LiquidTabs 未加载，液态 Tab 暂不可用');
    return;
  }

  const topShell = document.getElementById('palace-tab-shell');
  const topPill = document.getElementById('palace-liquid-pill');
  const scopeShell = document.getElementById('palace-scope-shell');
  const scopePill = document.getElementById('palace-scope-pill');

  function activeIndex(buttons) {
    let i = buttons.findIndex(btn => btn.classList.contains('is-active'));
    if (i < 0) i = buttons.findIndex(btn => btn.classList.contains('active'));
    return i < 0 ? 0 : i;
  }

  function paintTop(pill, sx) {
    const light = document.documentElement.getAttribute('data-theme') === 'light';
    const baseAlpha = light ? 0.92 : 0.86;
    const over = Math.max(0, sx - 1);
    pill.style.setProperty('--liquid-fill-alpha',
      Math.max(0.46, baseAlpha - over * 0.55).toFixed(3));
    pill.style.setProperty('--liquid-shine-alpha',
      Math.max(0.26, (light ? 0.52 : 0.58) - over * 0.42).toFixed(3));
  }

  function paintScope(pill, sx) {
    const light = document.documentElement.getAttribute('data-theme') === 'light';
    const baseAlpha = light ? 0.96 : 0.90;
    const over = Math.max(0, sx - 1);
    const alphaDrop = light ? 0.16 : 0.55;
    const minAlpha = light ? 0.80 : 0.55;
    pill.style.setProperty('--scope-fill-alpha',
      Math.max(minAlpha, baseAlpha - over * alphaDrop).toFixed(3));
    pill.style.setProperty('--scope-shine-alpha',
      Math.max(light ? 0.32 : 0.22,
        (light ? 0.48 : 0.56) - over * (light ? 0.18 : 0.36)
      ).toFixed(3));
  }

  let topTabs = null;
  let scopeTabs = null;

  if (topShell && topPill && !topShell.__liquidTabs) {
    const topButtons = Array.from(topShell.querySelectorAll('.palace-liquid-tab'));
    if (topButtons.length > 1) {
      const initial = activeIndex(topButtons);
      if (!topButtons.some(btn => btn.classList.contains('is-active'))) {
        topButtons[initial].classList.add('is-active');
      }
      topTabs = new LiquidTabs(topShell, {
        pill: topPill,
        buttons: '.palace-liquid-tab',
        initial: initial,
        maxStretch: 1.78,
        stretchSpeed: 18,
        displaceFactor: 0.34,
        edgeMax: 8,
        edgeResist: 0.34,
        readyClass: 'is-liquid-ready',
        bindClicks: false,
        onPaint: paintTop,
        onChange: function (index) {
          const btn = topButtons[index];
          const key = btn && btn.dataset.palaceTab;
          if (key && typeof window.switchPalaceCategory === 'function') {
            window.switchPalaceCategory(key);
          }
        }
      });
      topShell.__liquidTabs = topTabs;
    }
  }

  if (scopeShell && scopePill && !scopeShell.__liquidTabs) {
    const scopeButtons = Array.from(scopeShell.querySelectorAll('.palace-scope-btn'));
    if (scopeButtons.length > 1) {
      const initial = activeIndex(scopeButtons);
      if (!scopeButtons.some(btn => btn.classList.contains('is-active'))) {
        scopeButtons[initial].classList.add('is-active');
      }
      scopeTabs = new LiquidTabs(scopeShell, {
        pill: scopePill,
        buttons: '.palace-scope-btn',
        initial: initial,
        maxStretch: 1.52,
        stretchSpeed: 22,
        displaceFactor: 0.30,
        edgeMax: 8,
        edgeResist: 0.34,
        content: document.getElementById('palace-scope-content'),
        contentFollow: 2,
        contentFade: 0.035,
        bindClicks: false,
        onPaint: paintScope,
        onChange: function (index) {
          const btn = scopeButtons[index];
          const scope = btn && btn.dataset.palaceScope;
          if (scope && typeof window.switchPalaceWechatScope === 'function') {
            window.switchPalaceWechatScope(scope);
          }
        }
      });
      scopeShell.__liquidTabs = scopeTabs;
    }
  }

  window.__palaceLiquidSync = function (animate) {
    if (!topTabs || topTabs.dragging || topTabs.animating) return;
    const buttons = topTabs.buttons;
    const idx = activeIndex(buttons);
    topTabs.setActive(idx, { silent: true, animate: animate !== false });
  };

  window.__palaceScopeSync = function (animate) {
    if (!scopeTabs || scopeTabs.dragging || scopeTabs.animating) return;
    const buttons = scopeTabs.buttons;
    const idx = activeIndex(buttons);
    scopeTabs.setActive(idx, { silent: true, animate: animate !== false });
  };

  // 外部调用 switchPalaceCategory 时同步顶部胶囊；拖拽提交由模板自己接管。
  const originalCategorySwitch = window.switchPalaceCategory;
  if (typeof originalCategorySwitch === 'function' && !originalCategorySwitch.__liquidTabsWrapped) {
    const wrappedCategory = function () {
      const result = originalCategorySwitch.apply(this, arguments);
      requestAnimationFrame(function () {
        if (window.__palaceLiquidSync) window.__palaceLiquidSync(true);
      });
      return result;
    };
    wrappedCategory.__liquidTabsWrapped = true;
    window.switchPalaceCategory = wrappedCategory;
  }

  // 页面从桌面打开时页面可能还是隐藏的，尺寸为 0；补几次刷新，等布局稳定。
  function refreshPalaceTabs() {
    if (topTabs) topTabs.refresh();
    if (scopeTabs) scopeTabs.refresh();
  }
  [0, 120, 320, 700].forEach(function (ms) {
    window.setTimeout(refreshPalaceTabs, ms);
  });

  const prevOpenPage = window.openPage;
  if (typeof prevOpenPage === 'function' && !prevOpenPage.__palaceLiquidTabsWrapped) {
    const wrappedOpenPage = function (pageId) {
      const result = prevOpenPage.apply(this, arguments);
      if (pageId === 'page-palace') {
        [0, 120, 320, 700].forEach(function (ms) {
          window.setTimeout(refreshPalaceTabs, ms);
        });
      }
      return result;
    };
    wrappedOpenPage.__palaceLiquidTabsWrapped = true;
    window.openPage = wrappedOpenPage;
  }

  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (topTabs) topTabs.repaint();
      if (scopeTabs) scopeTabs.repaint();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  document.addEventListener('visibilitychange', refreshPalaceTabs);
  window.addEventListener('pageshow', refreshPalaceTabs);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(refreshPalaceTabs);
  }
})();
