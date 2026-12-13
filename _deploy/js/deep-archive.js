// 深层档案：目录常驻，正文只在相关话题命中时临时注入。
// 数据只存本机 localStorage，同时由 supabase_sync 的同步白名单带上云端。
(function () {
  'use strict';

  var KEY = 'momo_deep_archive_v1';
  var COOLDOWN_KEY = 'momo_deep_archive_cooldown_v1';
  var COOLDOWN_MS = 20 * 60 * 1000;
  var currentEditId = null;

  function uid() {
    return 'da_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      return list.filter(function (e) { return e && e.id && e.title; }).map(function (e) {
        return {
          id: String(e.id),
          title: String(e.title || '').trim(),
          triggers: Array.isArray(e.triggers) ? e.triggers.map(function (t) { return String(t).trim(); }).filter(Boolean) : [],
          content: String(e.content || '').trim(),
          sensitivity: e.sensitivity === 'private' ? 'private' : 'mention',
          updatedAt: e.updatedAt || 0
        };
      });
    } catch (err) {
      return [];
    }
  }

  function write(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
      if (window.SupabaseSync && typeof window.SupabaseSync.schedule === 'function') {
        try { window.SupabaseSync.schedule(); } catch (e) {}
      }
    } catch (err) {}
  }

  function normalizeTriggers(raw) {
    return String(raw || '')
      .split(/[\n,，、;；]+/)
      .map(function (t) { return t.trim(); })
      .filter(function (t) { return t.length >= 2; })
      .slice(0, 12);
  }

  function toast(msg) {
    if (typeof window.wxToast === 'function') window.wxToast(msg);
    else if (typeof window.showToast === 'function') window.showToast(msg);
    else alert(msg);
  }

  function renderList() {
    var listEl = document.getElementById('deep-archive-list');
    var countEl = document.getElementById('deep-archive-count');
    var list = read();
    if (countEl) countEl.textContent = list.length + ' 条';
    if (!listEl) return;
    if (!list.length) {
      listEl.innerHTML = '<div class="deep-empty">还没有深层档案。<br>可以在上面整段导入，也可以点右上角「新增」逐条写。</div>';
      return;
    }
    listEl.innerHTML = list.map(function (e) {
      var isPrivate = e.sensitivity === 'private';
      var triggerText = e.triggers.length ? e.triggers.join('、') : '未设触发词';
      return '<div class="deep-card" onclick="editDeepArchiveEntry(\'' + e.id + '\')">' +
        '<div class="deep-card-head">' +
          '<div class="deep-card-title">' + esc(e.title) + '</div>' +
          '<span class="deep-card-badge' + (isPrivate ? ' private' : '') + '">' + (isPrivate ? '只记录' : '按需读取') + '</span>' +
        '</div>' +
        '<div class="deep-card-triggers">触发词：' + esc(triggerText) + '</div>' +
        '<div class="deep-card-preview">' + esc(e.content || '（还没有正文）') + '</div>' +
      '</div>';
    }).join('');
  }

  function openDeepArchive() {
    if (typeof window.openPage === 'function') window.openPage('page-deep-archive');
    renderList();
  }

  function newDeepArchiveEntry() {
    currentEditId = null;
    var titleEl = document.getElementById('deep-edit-title');
    var triggerEl = document.getElementById('deep-edit-triggers');
    var contentEl = document.getElementById('deep-edit-content');
    var sensitivityEl = document.getElementById('deep-edit-sensitivity');
    if (titleEl) titleEl.value = '';
    if (triggerEl) triggerEl.value = '';
    if (contentEl) contentEl.value = '';
    if (sensitivityEl) sensitivityEl.value = 'mention';
    if (titleEl) titleEl.focus();
    if (typeof window.openPage === 'function') window.openPage('page-deep-archive-edit');
  }

  function editDeepArchiveEntry(id) {
    var entry = read().filter(function (e) { return e.id === id; })[0];
    if (!entry) return;
    currentEditId = entry.id;
    var titleEl = document.getElementById('deep-edit-title');
    var triggerEl = document.getElementById('deep-edit-triggers');
    var contentEl = document.getElementById('deep-edit-content');
    var sensitivityEl = document.getElementById('deep-edit-sensitivity');
    if (titleEl) titleEl.value = entry.title;
    if (triggerEl) triggerEl.value = entry.triggers.join('、');
    if (contentEl) contentEl.value = entry.content;
    if (sensitivityEl) sensitivityEl.value = entry.sensitivity;
    if (typeof window.openPage === 'function') window.openPage('page-deep-archive-edit');
  }

  function saveDeepArchiveEntry() {
    var title = (document.getElementById('deep-edit-title') || {}).value || '';
    var triggerRaw = (document.getElementById('deep-edit-triggers') || {}).value || '';
    var content = (document.getElementById('deep-edit-content') || {}).value || '';
    var sensitivity = (document.getElementById('deep-edit-sensitivity') || {}).value || 'mention';
    title = title.trim();
    content = content.trim();
    if (!title) {
      toast('先给这条档案起个名字。');
      return;
    }
    if (!content) {
      toast('这条档案还没有正文。');
      return;
    }
    var triggers = normalizeTriggers(triggerRaw);
    if (!triggers.length) triggers = [title];
    var list = read();
    var entry = {
      id: currentEditId || uid(),
      title: title,
      triggers: triggers,
      content: content,
      sensitivity: sensitivity === 'private' ? 'private' : 'mention',
      updatedAt: Date.now()
    };
    if (currentEditId) {
      var idx = -1;
      for (var i = 0; i < list.length; i++) { if (list[i].id === currentEditId) { idx = i; break; } }
      if (idx >= 0) list[idx] = entry;
      else list.unshift(entry);
    } else {
      list.unshift(entry);
    }
    write(list);
    renderList();
    if (typeof window.openPage === 'function') window.openPage('page-deep-archive');
    toast('已保存。只有你主动谈到相关话题时，角色才会读到这条。');
  }

  function deleteDeepArchiveEntry() {
    if (!currentEditId) return;
    if (!window.confirm('删除这条深层档案？')) return;
    var list = read().filter(function (e) { return e.id !== currentEditId; });
    write(list);
    currentEditId = null;
    renderList();
    if (typeof window.openPage === 'function') window.openPage('page-deep-archive');
    toast('已删除。');
  }

  function readCooldown() {
    try {
      var raw = localStorage.getItem(COOLDOWN_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (err) {
      return {};
    }
  }

  function writeCooldown(obj) {
    try { localStorage.setItem(COOLDOWN_KEY, JSON.stringify(obj || {})); } catch (err) {}
  }

  function buildContext(history) {
    var list = read();
    if (!list.length) return '';
    var readable = list.filter(function (e) { return e.sensitivity !== 'private'; });
    if (!readable.length) return '';

    var directory = readable.slice(0, 24).map(function (e, i) {
      return (i + 1) + '. ' + e.title + '｜触发词：' + (e.triggers.length ? e.triggers.join('、') : e.title);
    }).join('\n');

    var messages = Array.isArray(history) ? history : [];
    var userText = messages.filter(function (m) {
      return m && m.role === 'user' && !m.recalled;
    }).slice(-2).map(function (m) { return String(m.content || ''); }).join('\n');
    var lower = userText.toLowerCase();
    var cooldown = readCooldown();
    var now = Date.now();
    var matched = [];
    if (lower) {
      readable.forEach(function (e) {
        var score = 0;
        e.triggers.forEach(function (t) {
          var needle = String(t || '').toLowerCase();
          if (needle.length >= 2 && lower.indexOf(needle) !== -1) score += 3;
        });
        var titleNeedle = String(e.title || '').toLowerCase();
        if (titleNeedle.length >= 2 && lower.indexOf(titleNeedle) !== -1) score += 2;
        if (score > 0) {
          var prev = cooldown[e.id];
          if (prev === undefined || (now - prev) >= COOLDOWN_MS) {
            matched.push({ entry: e, score: score });
          }
        }
      });
    }
    matched.sort(function (a, b) { return b.score - a.score; });
    matched = matched.slice(0, 2);

    var parts = ['【深层档案目录（常驻索引，不是正文）】', directory];
    if (matched.length) {
      matched.forEach(function (item) { cooldown[item.entry.id] = now; });
      writeCooldown(cooldown);
      parts.push('【本轮命中的深层档案（只作背景，不要主动展开）】');
      matched.forEach(function (item) {
        parts.push('【' + item.entry.title + '】\n' + item.entry.content.slice(0, 520));
      });
    }
    parts.push('使用规则：只有对方本轮主动谈到相关话题时，才可以参考命中的正文；如果只是碰巧出现同一个词、对方并没有在说这件事，就忽略。没命中就不要提目录里的标题，也不要拿档案替对方下诊断、替对方做决定。档案不是你们的共同经历，不要编成回忆，也不要主动追问细节。');
    return parts.join('\n');
  }

  function cleanTitle(s) {
    var t = String(s || '').replace(/^[\s#\-•·*]+/, '').replace(/[【】\[\]]/g, '').replace(/[：:]\s*$/, '').trim();
    if (t.length > 24) t = t.slice(0, 24).trim() + '…';
    return t;
  }

  function splitLabel(text) {
    var t = String(text || '').trim();
    var m = t.match(/^(.{2,20}?)[：:]\s*(.+)$/);
    if (m) return { title: m[1].trim(), content: m[2].trim() };
    return { title: '', content: t };
  }

  function parseDeepArchiveText(raw) {
    var lines = String(raw || '').replace(/\r/g, '').split('\n');
    var result = [];
    var cur = null;

    function flush() {
      if (!cur) return;
      var content = cur.lines.join('\n').trim();
      if (!content) { cur = null; return; }
      var title = cur.title ? cleanTitle(cur.title) : '';
      if (!title) {
        var first = content.split(/[。！？\n]/)[0] || content;
        title = cleanTitle(first.slice(0, 22)) || '未命名';
      }
      result.push({ title: title, content: content });
      cur = null;
    }

    function startFrom(text, forceTitle) {
      var p = splitLabel(text);
      cur = { title: forceTitle ? cleanTitle(forceTitle) : p.title, lines: [] };
      if (p.content) cur.lines.push(p.content);
    }

    function startHeading(text) {
      var p = splitLabel(text);
      cur = { title: p.title || cleanTitle(text), lines: [] };
      if (p.title && p.content) cur.lines.push(p.content);
    }

    for (var i = 0; i < lines.length; i++) {
      var t = lines[i].trim();
      if (!t) {
        if (cur && cur.lines.join('').trim()) flush();
        continue;
      }

      var m;
      // Markdown 标题
      m = t.match(/^#{1,6}\s*(.+)$/);
      if (m) {
        flush();
        startHeading(m[1]);
        continue;
      }

      // 【标题】正文 / [标题] 正文
      m = t.match(/^[【\[]\s*([^】\]]{1,30})\s*[】\]]\s*(.*)$/);
      if (m) {
        flush();
        cur = { title: cleanTitle(m[1]), lines: [] };
        if (m[2] && m[2].trim()) cur.lines.push(m[2].trim());
        continue;
      }

      // 项目符号：每条单独成档
      m = t.match(/^[•·\-*]\s+(.+)$/);
      if (m) {
        flush();
        startFrom(m[1], '');
        continue;
      }

      // 1. / 一、 / （1） 这类编号标题
      m = t.match(/^(?:[一二三四五六七八九十]+[、.．]|\d+[、.．)]|\(\d+\))\s*(.+)$/);
      if (m && m[1].length <= 34) {
        flush();
        startHeading(m[1]);
        continue;
      }

      // 普通行：第一行如果像“标题：正文”，就当新条；其余接在当前条后面
      var p = splitLabel(t);
      if (!cur) {
        cur = { title: p.title, lines: [] };
        if (p.content) cur.lines.push(p.content);
      } else if (p.title && p.content && cur.lines.length) {
        // 当前已经有正文，这一行又带“标题：正文”，另起一条
        flush();
        cur = { title: p.title, lines: [p.content] };
      } else {
        cur.lines.push(t);
      }
    }
    flush();
    return result.filter(function (e) { return e && e.content; });
  }

  function previewDeepArchiveImport() {
    var el = document.getElementById('deep-import-text');
    var out = document.getElementById('deep-import-preview');
    if (!out) return;
    var raw = el ? String(el.value || '') : '';
    if (!raw.trim()) {
      out.textContent = '粘贴后自动识别，点按钮导入。';
      return;
    }
    var n = parseDeepArchiveText(raw).length;
    if (!n) {
      out.textContent = '暂时没识别到，试试用小标题、空行或 • 分开。';
      return;
    }
    out.textContent = '识别到 ' + n + ' 条' + (n > 30 ? '，本次最多导入 30 条' : '') + '，点按钮导入。';
  }

  function importDeepArchiveText() {
    var el = document.getElementById('deep-import-text');
    var raw = el ? String(el.value || '') : '';
    if (!raw.trim()) {
      toast('先把要导入的整段内容粘进来。');
      return;
    }
    var parsed = parseDeepArchiveText(raw);
    if (!parsed.length) {
      toast('没有识别到内容。可以用小标题、空行或项目符号分开。');
      return;
    }
    var capped = parsed.slice(0, 30);
    if (!window.confirm('识别成 ' + capped.length + ' 条。导入后可以逐条点开修改，确定导入吗？')) return;
    var existing = read();
    var added = [];
    capped.forEach(function (p) {
      var dup = existing.some(function (e) {
        return e.content === p.content || (e.title === p.title && e.content.slice(0, 80) === p.content.slice(0, 80));
      });
      if (dup) return;
      added.push({
        id: uid(),
        title: p.title,
        triggers: [p.title],
        content: p.content,
        sensitivity: 'mention',
        updatedAt: Date.now()
      });
    });
    if (!added.length) {
      toast('这些内容已经在档案里了，没有新增。');
      return;
    }
    write(added.concat(existing));
    if (el) el.value = '';
    previewDeepArchiveImport();
    renderList();
    toast('已导入 ' + added.length + ' 条。点每条可以改标题和触发词。');
  }

  window.MomoDeepArchive = {
    read: read,
    buildContext: buildContext,
    parseImportText: parseDeepArchiveText,
    open: openDeepArchive,
    render: renderList
  };
  window.openDeepArchive = openDeepArchive;
  window.renderDeepArchiveList = renderList;
  window.newDeepArchiveEntry = newDeepArchiveEntry;
  window.editDeepArchiveEntry = editDeepArchiveEntry;
  window.saveDeepArchiveEntry = saveDeepArchiveEntry;
  window.deleteDeepArchiveEntry = deleteDeepArchiveEntry;
  window.importDeepArchiveText = importDeepArchiveText;
  window.previewDeepArchiveImport = previewDeepArchiveImport;
})();
