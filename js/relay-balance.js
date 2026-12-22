/* 中转站余额卡：可存多个中转站（地址 + Key），逐个问 /api/relay/balance 拿余额与今日消耗。
   Key 只存在这台浏览器；低于阈值时数字转语义红。 */
(function () {
  if (window.__momoRelayBalanceInstalled) return;
  window.__momoRelayBalanceInstalled = true;
  window.__momoRelayBalanceVersion = '20261222-1330a';

  var STORE_KEY = 'momo_relay_stations_v1';
  var ENDPOINT = '/api/relay/balance';
  var state = {}; // id -> {loading, data, error}
  var editingId = null;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function loadStations() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(function (s) { return s && s.baseUrl; }) : [];
    } catch (e) { return []; }
  }

  function saveStations(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function uid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function money(n) {
    if (n == null || !isFinite(Number(n))) return '—';
    var v = Number(n);
    var abs = Math.abs(v);
    if (abs >= 1000) return '$' + Math.round(v);
    if (abs >= 1) return '$' + v.toFixed(2);
    return '$' + v.toFixed(3);
  }

  function hostOf(url) {
    try { return new URL(url).host; } catch (e) { return String(url || ''); }
  }

  function nameOf(s) { return (s.name || '').trim() || hostOf(s.baseUrl); }

  function lowOf(s) {
    var n = Number(s.low);
    return isFinite(n) && n >= 0 ? n : 2;
  }

  function listEl() { return document.getElementById('relay-station-list'); }

  function stationHtml(s) {
    var st = state[s.id] || {};
    var d = st.data || null;
    var low = lowOf(s);
    var sub, bar = '', meta = '', right = '';
    if (st.loading) {
      sub = '<div class="cq-empty">正在问余额…</div>';
    } else if (st.error) {
      sub = '<div class="cq-empty" style="color:#c0604f;">' + esc(st.error) + '</div>';
    } else if (d) {
      var remain = d.remainUsd;
      var used = d.usedUsd;
      var total = d.totalUsd;
      var isLow = remain != null && remain <= low;
      right = '<span class="cq-value" data-low="' + (isLow ? '1' : '0') + '">' +
        (d.unlimited ? '不限' : (remain == null ? money(used) : money(remain))) + '</span>';
      if (remain != null && total && total > 0) {
        var pct = Math.max(0, Math.min(100, Math.round((remain / total) * 1000) / 10));
        bar = '<div class="cq-bar" style="margin-top:7px;"><div class="cq-fill" data-low="' + (isLow ? '1' : '0') + '" style="width:' + pct + '%"></div></div>';
      }
      var parts = [];
      if (d.todayUsd != null) parts.push('今日 ' + money(d.todayUsd));
      if (used != null) parts.push('已用 ' + money(used) + (total != null && total > 0 ? ' / ' + money(total) : ''));
      if (d.unlimited) parts.push('这个站不限额度');
      meta = '<div class="cq-meta" style="margin-top:6px;">' + esc(parts.join(' · ')) + '</div>';
      if (isLow) meta += '<div class="cq-meta" style="color:#c0604f;margin-top:4px;">余额低于 ' + money(low) + '，记得充</div>';
      sub = bar + meta;
    } else {
      sub = '<div class="cq-empty">点右上角刷新。</div>';
    }
    return '' +
      '<div class="relay-row" data-id="' + esc(s.id) + '">' +
        '<div class="cq-head" style="align-items:center;">' +
          '<span class="relay-name">' + esc(nameOf(s)) + '</span>' +
          right +
        '</div>' +
        (s.name && s.name.trim() ? '<div class="relay-host">' + esc(hostOf(s.baseUrl)) + '</div>' : '') +
        sub +
      '</div>';
  }

  function render() {
    var el = listEl();
    if (!el) return;
    var list = loadStations();
    if (!list.length) {
      el.innerHTML = '<div class="cq-empty">还没加中转站。点下面的「＋ 添加中转站」，填地址和 Key，就能在这儿看余额。</div>';
      return;
    }
    el.innerHTML = list.map(stationHtml).join('');
  }

  function fetchOne(s) {
    state[s.id] = { loading: true, data: (state[s.id] || {}).data || null, error: '' };
    render();
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseUrl: s.baseUrl, apiKey: s.key }),
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j || {} }; }); })
      .then(function (res) {
        if (!res.ok || res.j.error) {
          state[s.id] = { loading: false, data: null, error: res.j.error || '没读到余额' };
        } else {
          state[s.id] = { loading: false, data: res.j, error: '' };
          // 把今天的消耗喂给统计模块；总额度变大说明充过值
          try {
            if (window.RelayStats) {
              window.RelayStats.noteToday(s.id, res.j.todayUsd);
              window.RelayStats.noteTotal(s.id, res.j.totalUsd);
            }
          } catch (e) {}
        }
        render();
        updateDot();
      })
      .catch(function () {
        state[s.id] = { loading: false, data: null, error: '请求没发出去，检查下网络' };
        render();
      });
  }

  function refreshAll() {
    var list = loadStations();
    if (!list.length) { render(); return; }
    return Promise.all(list.map(fetchOne));
  }

  // ---------- 编辑弹层 ----------
  function sheetEl() { return document.getElementById('relay-sheet'); }

  function openSheet(id) {
    editingId = id || null;
    var s = id ? loadStations().filter(function (x) { return x.id === id; })[0] : null;
    var sh = sheetEl();
    if (!sh) return;
    document.getElementById('relay-sheet-title').textContent = s ? '编辑中转站' : '添加中转站';
    document.getElementById('relay-name-input').value = s ? (s.name || '') : '';
    document.getElementById('relay-url-input').value = s ? s.baseUrl : '';
    document.getElementById('relay-key-input').value = s ? s.key : '';
    document.getElementById('relay-low-input').value = s ? String(lowOf(s)) : '2';
    document.getElementById('relay-delete-btn').style.display = s ? 'inline-block' : 'none';
    sh.classList.add('show');
  }

  function closeSheet() {
    var sh = sheetEl();
    if (sh) sh.classList.remove('show');
    editingId = null;
  }

  function saveSheet() {
    var name = document.getElementById('relay-name-input').value.trim();
    var url = document.getElementById('relay-url-input').value.trim();
    var key = document.getElementById('relay-key-input').value.trim();
    var lowRaw = document.getElementById('relay-low-input').value.trim();
    if (!url) { alert('先把中转站地址填上'); return; }
    if (!key) { alert('先把 Key 填上'); return; }
    var low = Number(lowRaw);
    if (!isFinite(low) || low < 0) low = 2;
    var list = loadStations();
    if (editingId) {
      list = list.map(function (s) {
        if (s.id !== editingId) return s;
        return { id: s.id, name: name, baseUrl: url, key: key, low: low };
      });
    } else {
      var id = uid();
      list.push({ id: id, name: name, baseUrl: url, key: key, low: low });
      editingId = id;
    }
    saveStations(list);
    closeSheet();
    render();
    refreshAll();
  }

  function deleteStation() {
    if (!editingId) return;
    if (!confirm('删掉这个中转站？')) return;
    var id = editingId;
    saveStations(loadStations().filter(function (s) { return s.id !== id; }));
    delete state[id];
    closeSheet();
    render();
  }

  window.RelayBalance = { refresh: refreshAll, render: render, openSheet: openSheet, getLast: getLast };

  // 给统计模块用：返回每个站最后一次拿到的余额数据
  function getLast() {
    var list = loadStations();
    return list.map(function (s) {
      var st = state[s.id] || {};
      return { id: s.id, name: nameOf(s), low: lowOf(s), data: st.data || null, error: st.error || '' };
    });
  }

  // 桌面「控制台」图标上的红点：有站点低于阈值就亮
  function updateDot() {
    var list = loadStations();
    var low = false;
    for (var i = 0; i < list.length; i++) {
      var st = state[list[i].id] || {};
      var d = st.data;
      if (d && d.remainUsd != null && !d.unlimited && Number(d.remainUsd) <= lowOf(list[i])) { low = true; break; }
    }
    try {
      var cards = document.querySelectorAll('.ios-app-card');
      for (var c = 0; c < cards.length; c++) {
        var card = cards[c];
        var nm = card.querySelector('.ios-app-name');
        if (!nm || nm.textContent.trim() !== '控制台') continue;
        var icon = card.querySelector('.ios-app-icon');
        if (!icon) continue;
        var dot = icon.querySelector('.relay-dot');
        if (low && !dot) {
          dot = document.createElement('span');
          dot.className = 'relay-dot';
          icon.appendChild(dot);
        } else if (!low && dot) {
          dot.remove();
        }
      }
    } catch (e) {}
  }
  window.RelayBalance.updateDot = updateDot;

  function init() {
    var list = listEl();
    if (!list || list.__rbBound) return;
    list.__rbBound = true;

    var refreshBtn = document.getElementById('relay-refresh-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', function () { refreshAll(); });
    var addBtn = document.getElementById('relay-add-btn');
    if (addBtn) addBtn.addEventListener('click', function () { openSheet(null); });
    var saveBtn = document.getElementById('relay-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveSheet);
    var delBtn = document.getElementById('relay-delete-btn');
    if (delBtn) delBtn.addEventListener('click', deleteStation);
    var cancelBtn = document.getElementById('relay-cancel-btn');
    if (cancelBtn) cancelBtn.addEventListener('click', closeSheet);
    var mask = document.getElementById('relay-sheet-mask');
    if (mask) mask.addEventListener('click', closeSheet);

    list.addEventListener('click', function (e) {
      var row = e.target.closest ? e.target.closest('.relay-row') : null;
      if (row && row.getAttribute('data-id')) openSheet(row.getAttribute('data-id'));
    });

    render();

    // 进到控制台时自动刷一次（首个可见时机）
    var card = document.getElementById('relay-card');
    if (card && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { io.disconnect(); refreshAll(); }
        });
      }, { rootMargin: '120px' });
      io.observe(card);
    }
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      var c = document.getElementById('relay-card');
      if (c && c.offsetParent !== null) {
        clearInterval(timer);
        if (loadStations().length && !Object.keys(state).length) refreshAll();
      } else if (tries > 240) {
        clearInterval(timer);
      }
    }, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
