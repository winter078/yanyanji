/* 调用日志卡：读中转站后台日志，算「最晚几点还在调 API」「哪个模型最费」。
   凭证（Cookie 或访问令牌）只存在这台浏览器，请求经 /api/relay/logs 代理转发，不落库。 */
(function () {
  if (window.__momRelayLogsInstalled) return;
  window.__momRelayLogsInstalled = true;
  window.__momoRelayLogsVersion = '20261224-0155a';

  var STATIONS_KEY = 'momo_relay_stations_v1';
  var CRED_KEY = 'momo_relay_backend_v1';   // { stationId: { cookie, token, userId } }
  var DATA_KEY = 'momo_relay_logs_v1';      // { stationId: { fetchedAt, entries, total, note } }
  var SEL_KEY = 'momo_relay_logs_sel';
  var ENDPOINT = '/api/relay/logs';
  var FRESH_MS = 5 * 60 * 1000;
  var MAX_ENTRIES = 3000;

  var state = {};   // stationId -> { loading, error }
  var editingId = null;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function readJson(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  function stations() {
    var raw = readJson(STATIONS_KEY, []);
    return Array.isArray(raw) ? raw.filter(function (s) { return s && s.baseUrl; }) : [];
  }
  function creds() { return readJson(CRED_KEY, {}) || {}; }
  function credOf(id) {
    var c = creds()[id];
    if (!c) return null;
    if (!c.cookie && !c.token) return null;
    return c;
  }
  function dataOf(id) { return (readJson(DATA_KEY, {}) || {})[id] || null; }

  function hostOf(url) { try { return new URL(url).host; } catch (e) { return String(url || ''); } }
  function nameOf(s) { return (s.name || '').trim() || hostOf(s.baseUrl); }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(ts) {
    var d = new Date(ts);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function dayKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function agg(entries) {
    var now = Date.now();
    var today = dayKey(now);
    var hourly = new Array(24).fill(0);
    var models = {};
    var todayCount = 0;
    var latestToday = 0;
    var latest = 0;
    (entries || []).forEach(function (e) {
      if (!e || !e.t) return;
      if (e.t > latest) latest = e.t;
      var d = new Date(e.t);
      var k = dayKey(e.t);
      if (k === today) {
        todayCount++;
        hourly[d.getHours()]++;
        if (e.t > latestToday) latestToday = e.t;
      }
      var m = e.model || '未知模型';
      models[m] = (models[m] || 0) + 1;
    });
    var modelList = Object.keys(models).map(function (m) { return { model: m, n: models[m] }; })
      .sort(function (a, b) { return b.n - a.n; });
    return {
      total: (entries || []).length,
      todayCount: todayCount,
      hourly: hourly,
      latest: latest,
      latestToday: latestToday,
      models: modelList,
      maxHour: Math.max.apply(null, hourly.concat([1])),
    };
  }

  function hoursBar(a) {
    if (!a.todayCount) {
      return '<div class="lg-empty">今天还没有调用记录。</div>';
    }
    var now = new Date();
    var nowH = now.getHours();
    var bars = a.hourly.map(function (n, h) {
      var pct = Math.round((n / a.maxHour) * 100);
      var cls = 'lg-bar' + (n ? '' : ' is-zero') + (h === nowH ? ' is-now' : '');
      return '<div class="lg-col' + (h === nowH ? ' is-now' : '') + '" title="' + h + ' 点 · ' + n + ' 次">' +
        '<div class="' + cls + '" style="height:' + Math.max(n ? 6 : 2, pct) + '%"></div>' +
        '</div>';
    }).join('');
    return '<div class="lg-bars">' + bars + '</div>' +
      '<div class="lg-axis"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></div>';
  }

  function modelList(a) {
    if (!a.models.length) return '<div class="lg-empty">还没有模型数据。</div>';
    var top = a.models.slice(0, 5);
    var max = top[0].n || 1;
    return top.map(function (m) {
      var pct = Math.max(4, Math.round((m.n / max) * 100));
      return '<div class="lg-model">' +
        '<div class="lg-model-top"><span class="lg-model-name">' + esc(m.model) + '</span>' +
        '<span class="lg-model-n">' + m.n + ' 次</span></div>' +
        '<div class="lg-model-bar"><i style="width:' + pct + '%"></i></div>' +
        '</div>';
    }).join('');
  }

  function blockHtml(s) {
    var id = s.id;
    var st = state[id] || {};
    var c = credOf(id);
    var head = '<div class="lg-head">' +
      '<span class="lg-name">' + esc(nameOf(s)) + '</span>' +
      (c
        ? '<button type="button" class="lg-link" onclick="RelayLogs.openSheet(\'' + esc(id) + '\')">凭证</button>'
        : '<button type="button" class="lg-link" onclick="RelayLogs.openSheet(\'' + esc(id) + '\')">填后台凭证</button>') +
      '</div>';

    if (!c) {
      return '<div class="lg-block">' + head +
        '<div class="lg-empty">要从站点后台读日志，得先填一次后台凭证（登录后的 Cookie，或访问令牌）。只存在这台浏览器。</div>' +
        '</div>';
    }
    if (st.loading) {
      return '<div class="lg-block">' + head + '<div class="lg-empty">正在读日志…</div></div>';
    }
    if (st.error) {
      return '<div class="lg-block">' + head + '<div class="lg-empty" style="color:#c0604f;">' + esc(st.error) + '</div></div>';
    }
    var d = dataOf(id);
    if (!d) {
      return '<div class="lg-block">' + head + '<div class="lg-empty">还没读。点右上角刷新。</div></div>';
    }
    var a = agg(d.entries);
    if (!a.total) {
      return '<div class="lg-block">' + head + '<div class="lg-empty">后台日志里还没有记录。</div></div>';
    }
    var lateTxt = a.latestToday ? hhmm(a.latestToday) : (a.latest ? '今天还没调，最近 ' + hhmm(a.latest) : '—');
    var lateLabel = a.latestToday ? '今天最晚一次调用' : '最近一次调用';
    return '<div class="lg-block">' + head +
      '<div class="lg-big">' + esc(lateTxt) + '</div>' +
      '<div class="lg-sub">' + lateLabel + ' · 今天 ' + a.todayCount + ' 次 · 共读到 ' + a.total + ' 条' +
      (d.note ? '（' + esc(d.note) + '）' : '') + '</div>' +
      hoursBar(a) +
      '<div class="lg-sect">模型</div>' + modelList(a) +
      '</div>';
  }

  function el() { return document.getElementById('logs-body'); }

  function render() {
    var box = el();
    if (!box) return;
    var list = stations();
    if (!list.length) {
      box.innerHTML = '<div class="lg-empty">先在「中转站余额」里加一个站，再来这儿填后台凭证。</div>';
      return;
    }
    var sel = '';
    try { sel = localStorage.getItem(SEL_KEY) || ''; } catch (e) {}
    var picked = list.filter(function (s) { return s.id === sel; })[0] || list[0];
    var chips = list.length > 1
      ? '<div class="lg-chips">' + list.map(function (s) {
        return '<button type="button" class="lg-chip' + (s.id === picked.id ? ' is-on' : '') + '" onclick="RelayLogs.select(\'' + esc(s.id) + '\')">' + esc(nameOf(s)) + '</button>';
      }).join('') + '</div>'
      : '';
    box.innerHTML = chips + blockHtml(picked);
  }

  function select(id) {
    try { localStorage.setItem(SEL_KEY, id); } catch (e) {}
    render();
  }

  function fetchOne(s, force) {
    var c = credOf(s.id);
    if (!c) return Promise.resolve();
    var d = dataOf(s.id);
    if (!force && d && d.fetchedAt && Date.now() - d.fetchedAt < FRESH_MS) return Promise.resolve();

    state[s.id] = { loading: true, error: '' };
    render();
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        baseUrl: s.baseUrl,
        cookie: c.cookie || '',
        token: c.token || '',
        userId: c.userId || '',
        pageSize: 100,
        pages: 3,
      }),
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j || {} }; }); })
      .then(function (res) {
        if (!res.ok || res.j.error) {
          state[s.id] = { loading: false, error: res.j.error || '没读到日志' };
        } else {
          var all = dataOf(s.id);
          var entries = (res.j.entries || []).slice(0, MAX_ENTRIES);
          var store = readJson(DATA_KEY, {}) || {};
          store[s.id] = { fetchedAt: Date.now(), entries: entries, total: res.j.total || entries.length, note: res.j.note || '' };
          writeJson(DATA_KEY, store);
          state[s.id] = { loading: false, error: '' };
        }
        render();
      })
      .catch(function () {
        state[s.id] = { loading: false, error: '请求没发出去，检查下网络' };
        render();
      });
  }

  function refreshAll(force) {
    var list = stations();
    var sel = '';
    try { sel = localStorage.getItem(SEL_KEY) || ''; } catch (e) {}
    var picked = list.filter(function (s) { return s.id === sel; })[0] || list[0];
    if (!picked) { render(); return Promise.resolve(); }
    return fetchOne(picked, force);
  }

  // ---------- 凭证弹层 ----------
  function sheetEl() { return document.getElementById('log-sheet'); }

  function openSheet(id) {
    editingId = id;
    var s = stations().filter(function (x) { return x.id === id; })[0];
    var c = credOf(id) || {};
    var sh = sheetEl();
    if (!sh || !s) return;
    document.getElementById('log-sheet-title').textContent = nameOf(s) + ' · 后台凭证';
    document.getElementById('log-cookie-input').value = c.cookie || '';
    document.getElementById('log-token-input').value = c.token || '';
    document.getElementById('log-user-input').value = c.userId || '';
    sh.classList.add('show');
  }

  function closeSheet() {
    var sh = sheetEl();
    if (sh) sh.classList.remove('show');
    editingId = null;
  }

  function saveSheet() {
    if (!editingId) return;
    var cookie = document.getElementById('log-cookie-input').value.trim();
    var token = document.getElementById('log-token-input').value.trim();
    var userId = document.getElementById('log-user-input').value.trim();
    if (!cookie && !token) { alert('Cookie 和访问令牌填一个就行'); return; }
    var all = creds();
    all[editingId] = { cookie: cookie, token: token, userId: userId };
    writeJson(CRED_KEY, all);
    var id = editingId;
    closeSheet();
    state[id] = { loading: true, error: '' };
    render();
    var s = stations().filter(function (x) { return x.id === id; })[0];
    if (s) fetchOne(s, true);
  }

  function clearCred() {
    if (!editingId) return;
    if (!confirm('清掉这个站的后台凭证？')) return;
    var all = creds();
    delete all[editingId];
    writeJson(CRED_KEY, all);
    var store = readJson(DATA_KEY, {}) || {};
    delete store[editingId];
    writeJson(DATA_KEY, store);
    closeSheet();
    render();
  }

  function bind() {
    var btn = document.getElementById('logs-refresh-btn');
    if (btn) btn.addEventListener('click', function () { refreshAll(true); });
    var save = document.getElementById('log-save-btn');
    if (save) save.addEventListener('click', saveSheet);
    var cancel = document.getElementById('log-cancel-btn');
    if (cancel) cancel.addEventListener('click', closeSheet);
    var del = document.getElementById('log-delete-btn');
    if (del) del.addEventListener('click', clearCred);
    var mask = document.getElementById('log-sheet-mask');
    if (mask) mask.addEventListener('click', closeSheet);
  }

  window.RelayLogs = {
    render: render,
    select: select,
    refresh: refreshAll,
    openSheet: openSheet,
    hasCred: function (id) { return !!credOf(id); },
    latestToday: function (id) {
      var d = dataOf(id);
      if (!d) return null;
      var a = agg(d.entries);
      return a.latestToday || null;
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { bind(); render(); watchConsole(); });
  } else { bind(); render(); watchConsole(); }

  // 控制台一被切到就顺手拉一次（凭证有、数据旧才拉），不用等用户点刷新
  function watchConsole() {
    var pc = document.getElementById('page-console');
    if (!pc) return;
    try {
      new MutationObserver(function () {
        if (pc.classList.contains('active')) refreshAll(false);
      }).observe(pc, { attributes: true, attributeFilter: ['class'] });
      if (pc.classList.contains('active')) refreshAll(false);
    } catch (e) {}
  }
})();
