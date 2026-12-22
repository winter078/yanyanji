/* 中转站消耗统计：把每天的消耗攒成本地历史，按日/月/年看柱状图 + 热力图，
   再算日均和「还能撑几天」，以及一个年度报告页。数据只存这台浏览器。 */
(function () {
  if (window.__momoRelayStatsInstalled) return;
  window.__momoRelayStatsInstalled = true;
  window.__momoRelayStatsVersion = '20261222-1800a';

  var DAILY_KEY = 'momo_relay_daily_v1';
  var TOPUP_KEY = 'momo_relay_topup_v1';
  var UI_KEY = 'momo_relay_stats_ui_v1';
  var BUDGET_KEY = 'momo_relay_budget_v1';
  var HISTORY_ENDPOINT = '/api/relay/history';
  var BACKFILL_DAYS = 180;
  var CHUNK = 30;

  var syncing = false;
  var progressText = '';
  var lastSyncAt = 0;

  // ---------- 小工具 ----------
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  function addDays(s, n) {
    var d = typeof s === 'string' ? parseYmd(s) : new Date(s);
    if (!d) return '';
    d.setDate(d.getDate() + n);
    return ymd(d);
  }
  function todayStr() { return ymd(new Date()); }

  function money(n) {
    if (n == null || !isFinite(Number(n))) return '—';
    var v = Number(n);
    var abs = Math.abs(v);
    if (abs >= 1000) return '$' + Math.round(v);
    if (abs >= 1) return '$' + v.toFixed(2);
    return '$' + v.toFixed(3);
  }

  function mdLabel(s) {
    var d = parseYmd(s);
    if (!d) return s;
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  function shortStation(s) { return (s.name || '').trim() || hostOf(s.baseUrl); }
  function hostOf(url) {
    try { return new URL(url).host; } catch (e) { return String(url || ''); }
  }

  // ---------- 存储 ----------
  function loadJson(key, fallback) {
    try {
      var raw = JSON.parse(localStorage.getItem(key) || 'null');
      return raw == null ? fallback : raw;
    } catch (e) { return fallback; }
  }
  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  function loadDaily() { var v = loadJson(DAILY_KEY, {}); return (v && typeof v === 'object') ? v : {}; }
  function saveDaily(v) { saveJson(DAILY_KEY, v); }
  function loadTopups() { var v = loadJson(TOPUP_KEY, []); return Array.isArray(v) ? v : []; }
  function loadStations() {
    try {
      var raw = JSON.parse(localStorage.getItem('momo_relay_stations_v1') || '[]');
      return Array.isArray(raw) ? raw.filter(function (s) { return s && s.baseUrl; }) : [];
    } catch (e) { return []; }
  }
  function loadUi() { var v = loadJson(UI_KEY, null); return v && typeof v === 'object' ? v : { range: 'day', station: 'all' }; }
  function saveUi(v) { saveJson(UI_KEY, v); }
  function loadBudget() { var n = Number(localStorage.getItem(BUDGET_KEY)); return isFinite(n) && n > 0 ? n : 0; }
  function saveBudget(n) { try { if (n > 0) localStorage.setItem(BUDGET_KEY, String(n)); else localStorage.removeItem(BUDGET_KEY); } catch (e) {} }

  // ---------- 外部模块挂钩：余额卡每拿到一次数据就喂进来 ----------
  // todayUsd：这个站今天的消耗；totalUsd：这个站的总额度（充值后会变大，用来识别充值）
  function noteToday(id, todayUsd) {
    var d = loadDaily();
    var rec = d[id] || (d[id] = { days: {}, covered: null });
    if (!rec.days || typeof rec.days !== 'object') rec.days = {};
    if (todayUsd != null && isFinite(Number(todayUsd))) {
      rec.days[todayStr()] = Math.round(Number(todayUsd) * 1000) / 1000;
      saveDaily(d);
      render();
    }
  }

  function noteTotal(id, totalUsd) {
    var key = 'momo_relay_total_v1';
    var map = loadJson(key, {});
    if (!map || typeof map !== 'object') map = {};
    var prev = map[id];
    if (totalUsd != null && isFinite(Number(totalUsd))) {
      if (prev != null && Number(totalUsd) > Number(prev) + 0.005) {
        var list = loadTopups();
        list.push({ stationId: id, date: todayStr(), amount: Math.round((Number(totalUsd) - Number(prev)) * 100) / 100 });
        saveJson(TOPUP_KEY, list);
      }
      map[id] = Number(totalUsd);
      saveJson(key, map);
    }
  }

  // ---------- 数据整理 ----------
  function mergedDays(stationFilter) {
    var daily = loadDaily();
    var out = {};
    var ids = Object.keys(daily);
    ids.forEach(function (id) {
      if (stationFilter && stationFilter !== 'all' && id !== stationFilter) return;
      var rec = daily[id];
      if (!rec || !rec.days) return;
      Object.keys(rec.days).forEach(function (k) {
        var v = Number(rec.days[k]);
        if (!isFinite(v)) return;
        out[k] = (out[k] || 0) + Math.max(0, v);
      });
    });
    return out;
  }

  function coveredRange() {
    var daily = loadDaily();
    var from = null, to = null;
    Object.keys(daily).forEach(function (id) {
      var c = daily[id] && daily[id].covered;
      if (!c) return;
      if (!from || c.from < from) from = c.from;
      if (!to || c.to > to) to = c.to;
    });
    return { from: from, to: to };
  }

  function seriesFor(days, range) {
    var today = todayStr();
    var items = [];
    if (range === 'month') {
      var now = parseYmd(today);
      for (var i = 11; i >= 0; i--) {
        var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        var key = d.getFullYear() + '-' + pad(d.getMonth() + 1);
        items.push({ key: key, label: (d.getMonth() + 1) + '月', v: 0, full: d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月' });
      }
      var idx = {};
      items.forEach(function (it, i2) { idx[it.key] = i2; });
      Object.keys(days).forEach(function (k) {
        var mk = k.slice(0, 7);
        if (idx[mk] != null) items[idx[mk]].v += days[k];
      });
      return items;
    }
    if (range === 'year') {
      var years = {};
      Object.keys(days).forEach(function (k) {
        var y = k.slice(0, 4);
        years[y] = (years[y] || 0) + days[k];
      });
      var ys = Object.keys(years).sort();
      if (!ys.length) ys = [today.slice(0, 4)];
      return ys.map(function (y) { return { key: y, label: y.slice(2) + '年', v: years[y] || 0, full: y + ' 年' }; });
    }
    // 日：最近 30 天
    for (var j = 29; j >= 0; j--) {
      var day = addDays(today, -j);
      items.push({ key: day, label: (j % 5 === 0 || j === 0) ? mdLabel(day) : '', v: days[day] || 0, full: (parseYmd(day).getMonth() + 1) + ' 月 ' + parseYmd(day).getDate() + ' 日', has: Object.prototype.hasOwnProperty.call(days, day) });
    }
    return items;
  }

  // ---------- 余额 / 预测 ----------
  function balances() {
    if (window.RelayBalance && typeof window.RelayBalance.getLast === 'function') {
      return window.RelayBalance.getLast() || [];
    }
    return [];
  }

  function forecast(days) {
    var list = balances().filter(function (b) { return b && b.data && b.data.remainUsd != null; });
    if (!list.length) return null;
    var remain = 0, unlimited = false;
    list.forEach(function (b) {
      if (b.data.unlimited) { unlimited = true; return; }
      remain += Number(b.data.remainUsd) || 0;
    });
    if (unlimited && remain <= 0) return { unlimited: true };
    var recent = [];
    var today = todayStr();
    for (var i = 1; i <= 7; i++) {
      var k = addDays(today, -i);
      if (Object.prototype.hasOwnProperty.call(days, k)) recent.push(days[k]);
    }
    if (!recent.length) return { remain: remain, perDay: null };
    var sum = recent.reduce(function (a, b) { return a + b; }, 0);
    var perDay = sum / recent.length;
    return { remain: remain, perDay: perDay, daysLeft: perDay > 0 ? remain / perDay : null };
  }

  // ---------- 渲染：统计卡 ----------
  function cardBodyEl() { return document.getElementById('stats-body'); }

  function chartSvg(items) {
    if (!items.length) return '<div class="cq-empty">还没有数据。</div>';
    var W = 340, H = 122, padB = 18, padT = 14;
    var max = 0;
    items.forEach(function (it) { if (it.v > max) max = it.v; });
    if (max <= 0) max = 1;
    var n = items.length;
    var gap = n > 20 ? 2 : (n > 12 ? 4 : 9);
    var bw = Math.max(2, (W - gap * (n - 1)) / n);
    var out = '';
    // 顶部最大值的淡线
    out += '<line class="rs-axis" x1="0" y1="' + padT + '" x2="' + W + '" y2="' + padT + '"/>';
    items.forEach(function (it, i) {
      var h = Math.round((it.v / max) * (H - padB - padT));
      if (it.v > 0 && h < 2) h = 2;
      var x = i * (bw + gap);
      var y = H - padB - h;
      var sel = UI && UI.selIdx === i;
      out += '<rect class="rs-bar" data-sel="' + (sel ? '1' : '0') + '" data-idx="' + i + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h + '" rx="' + Math.min(3, bw / 2).toFixed(1) + '"/>';
      if (it.label) {
        var lastOne = i === n - 1;
        var tx = lastOne ? W : x + bw / 2;
        out += '<text class="rs-tick" x="' + tx.toFixed(1) + '" y="' + (H - 5) + '" text-anchor="' + (lastOne ? 'end' : 'middle') + '" font-size="8.5">' + esc(it.label) + '</text>';
      }
    });
    return '<svg class="rs-chart" viewBox="0 0 ' + W + ' ' + H + '" >' + out + '</svg>';
  }

  function heatmapHtml(days) {
    var weeks = 26, rows = 7;
    var today = parseYmd(todayStr());
    // 对齐到本周最后一列
    var end = new Date(today.getTime());
    var start = new Date(end.getTime() - (weeks * 7 - 1) * 86400000);
    // 让 start 落在周日
    start = new Date(start.getTime() - start.getDay() * 86400000);
    var cells = [];
    var max = 0;
    for (var i = 0; i < weeks * rows; i++) {
      var d = new Date(start.getTime() + i * 86400000);
      var key = ymd(d);
      var v = Object.prototype.hasOwnProperty.call(days, key) ? days[key] : null;
      if (v != null && v > max) max = v;
      cells.push({ key: key, v: v, future: d.getTime() > today.getTime() });
    }
    if (max <= 0) max = 1;
    var cell = 12, gapc = 3;
    var W = weeks * (cell + gapc) - gapc;
    var Hh = rows * (cell + gapc) - gapc;
    var out = '';
    cells.forEach(function (c, i) {
      var col = Math.floor(i / rows), row = i % rows;
      var x = col * (cell + gapc), y = row * (cell + gapc);
      var lv = 0;
      if (c.v != null && c.v > 0) lv = Math.min(4, 1 + Math.floor((c.v / max) * 3.999));
      var cls = c.future ? 'rs-heat-cell future' : 'rs-heat-cell';
      out += '<rect class="' + cls + '" data-lv="' + lv + '" x="' + x + '" y="' + y + '" width="' + cell + '" height="' + cell + '" rx="2.5"><title>' + esc(c.key + (c.v != null ? ' · ' + money(c.v) : ' · 没数据')) + '</title></rect>';
    });
    return '<svg class="rs-heat" viewBox="0 0 ' + W + ' ' + Hh + '" width="100%" height="auto" preserveAspectRatio="xMidYMid meet">' + out + '</svg>';
  }

  var UI = null;

  function render() {
    var el = cardBodyEl();
    if (!el) return;
    UI = loadUi();
    var days = mergedDays(UI.station);
    var items = seriesFor(days, UI.range);
    if (UI.selIdx == null || UI.selIdx >= items.length) UI.selIdx = items.length - 1;
    var sel = items[UI.selIdx] || items[items.length - 1];

    var total = 0, peakKey = null, peakV = 0;
    items.forEach(function (it) { total += it.v; if (it.v > peakV) { peakV = it.v; peakKey = it.key; } });
    var activeDays = 0;
    Object.keys(days).forEach(function (k) { if (days[k] > 0) activeDays++; });

    var stations = loadStations();
    var chips = '';
    if (stations.length > 1) {
      chips += '<button type="button" class="rs-chip' + (UI.station === 'all' ? ' on' : '') + '" data-station="all">全部</button>';
      stations.forEach(function (s) {
        chips += '<button type="button" class="rs-chip' + (UI.station === s.id ? ' on' : '') + '" data-station="' + esc(s.id) + '">' + esc(shortStation(s)) + '</button>';
      });
    }

    var html = '';
    html += '<div class="rs-tabs">' +
      ['day:日', 'month:月', 'year:年'].map(function (p) {
        var kv = p.split(':');
        return '<button type="button" class="rs-tab' + (UI.range === kv[0] ? ' on' : '') + '" data-range="' + kv[0] + '">' + kv[1] + '</button>';
      }).join('') + '</div>';
    if (chips) html += '<div class="rs-chips">' + chips + '</div>';

    if (!stations.length) {
      html += '<div class="cq-empty" style="margin-top:10px;">先在上面加一个中转站，这里才会出消耗曲线。</div>';
      el.innerHTML = html;
      bind(el);
      return;
    }

    html += '<div class="rs-sum">' +
      '<div class="rs-sum-main"><div class="rs-sum-num">' + (sel ? money(sel.v) : '—') + '</div><div class="rs-sum-cap">' + esc(sel ? sel.full : '') + '</div></div>' +
      '<div class="rs-sum-side"><div>本期合计 <b>' + money(total) + '</b></div><div>' + (UI.range === 'day' ? '日均' : (UI.range === 'month' ? '月均' : '年均')) + ' <b>' + money(items.length ? total / items.length : 0) + '</b></div></div>' +
      '</div>';
    html += '<div class="rs-chart-wrap">' + chartSvg(items) + '</div>';
    if (peakV > 0) {
      var peakItem = null;
      for (var pi2 = 0; pi2 < items.length; pi2++) { if (items[pi2].key === peakKey) { peakItem = items[pi2]; break; } }
      html += '<div class="cq-meta" style="margin-top:6px;">最烧的一格：' + esc(peakItem ? peakItem.full : peakKey) + ' · ' + money(peakV) + '</div>';
    }

    // 预测
    var fc = forecast(days);
    if (fc) {
      if (fc.unlimited) {
        html += '<div class="rs-note">这个站不限额度，不用算还能撑多久。</div>';
      } else if (fc.remain != null && fc.perDay != null) {
        if (fc.perDay <= 0) {
          html += '<div class="rs-note">最近一周没花钱，余额 ' + money(fc.remain) + ' 稳着。</div>';
        } else {
          var dl = Math.floor(fc.daysLeft);
          var eta = addDays(todayStr(), Math.max(0, dl));
          var lowNow = fc.daysLeft <= 3;
          html += '<div class="rs-note' + (lowNow ? ' warn' : '') + '">按最近一周的日均 ' + money(fc.perDay) + '，余额 ' + money(fc.remain) +
            (dl >= 1 ? ' 还能撑 <b>' + dl + ' 天</b>，大概 ' + mdLabel(eta) + ' 见底。' : ' 撑不到一天了，尽快充。') + '</div>';
        }
      } else if (fc.remain) {
        html += '<div class="rs-note">余额 ' + money(fc.remain) + '。</div>';
      }
    }

    // 月预算
    var budget = loadBudget();
    var mk = todayStr().slice(0, 7);
    var monthSpent = 0;
    Object.keys(days).forEach(function (k) { if (k.slice(0, 7) === mk) monthSpent += days[k]; });
    if (budget > 0) {
      var pct = Math.min(100, Math.round((monthSpent / budget) * 100));
      html += '<div class="rs-budget"><div class="cq-head"><span class="cq-label">本月预算</span><span class="cq-value" data-low="' + (monthSpent > budget ? '1' : '0') + '">' + money(monthSpent) + ' / ' + money(budget) + '</span></div>' +
        '<div class="cq-bar" style="margin-top:6px;"><div class="cq-fill" data-low="' + (monthSpent > budget ? '1' : '0') + '" style="width:' + pct + '%"></div></div>' +
        '<div class="cq-meta" style="margin-top:5px;">点了可以改预算</div></div>';
    } else {
      html += '<div class="cq-meta" style="margin-top:8px;">还没设月预算 · <a href="javascript:void(0)" class="rs-link" data-act="budget">设一个</a></div>';
    }

    html += '<div class="rs-heat-wrap"><div class="cq-label" style="margin-bottom:6px;">最近半年（深一点 = 花得多）</div>' + heatmapHtml(days) + '</div>';

    html += '<div class="st-actions">' +
      '<button type="button" class="st-btn" data-act="wrapped">年度报告</button>' +
      '<button type="button" class="st-btn" data-act="csv">导出 CSV</button>' +
      '</div>';

    if (progressText) html += '<div class="cq-meta" style="margin-top:8px;">' + esc(progressText) + '</div>';

    el.innerHTML = html;
    bind(el);
  }

  function bind(root) {
    root.querySelectorAll('.rs-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        UI = loadUi(); UI.range = b.getAttribute('data-range'); UI.selIdx = null; saveUi(UI); render();
      });
    });
    root.querySelectorAll('.rs-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        UI = loadUi(); UI.station = b.getAttribute('data-station'); UI.selIdx = null; saveUi(UI); render();
      });
    });
    var svg = root.querySelector('.rs-chart');
    if (svg) {
      svg.addEventListener('click', function (e) {
        var t = e.target;
        if (!t || t.tagName !== 'rect') return;
        var i = Number(t.getAttribute('data-idx'));
        if (!isFinite(i)) return;
        UI = loadUi(); UI.selIdx = i; saveUi(UI); render();
      });
    }
    root.querySelectorAll('[data-act]').forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-act');
        if (act === 'csv') exportCsv();
        else if (act === 'wrapped') openWrapped();
        else if (act === 'budget') editBudget();
      });
    });
    var bud = root.querySelector('.rs-budget');
    if (bud) bud.addEventListener('click', editBudget);
  }

  function editBudget() {
    var cur = loadBudget();
    var raw = prompt('这个月打算花多少美元？（留空 = 取消预算）', cur ? String(cur) : '30');
    if (raw == null) return;
    raw = String(raw).trim();
    if (!raw) { saveBudget(0); render(); return; }
    var n = Number(raw);
    if (!isFinite(n) || n <= 0) { alert('填个大于 0 的数字'); return; }
    saveBudget(n);
    render();
  }

  // ---------- 历史回补 ----------
  function chunkRanges(from, to) {
    var out = [];
    var cur = from;
    while (cur < to) {
      var end = addDays(cur, CHUNK);
      if (end > to) end = to;
      out.push({ from: cur, to: end });
      cur = end;
    }
    return out;
  }

  function postHistory(station, from, to) {
    return fetch(HISTORY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseUrl: station.baseUrl, apiKey: station.key, from: from, to: to }),
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j || {} }; }); });
  }

  function syncStation(station, onProgress) {
    var daily = loadDaily();
    var rec = daily[station.id] || (daily[station.id] = { days: {}, covered: null });
    if (!rec.days) rec.days = {};
    var today = todayStr();
    var start = rec.covered && rec.covered.to ? rec.covered.to : addDays(today, -(BACKFILL_DAYS - 1));
    if (start > today) start = today;
    var ranges = chunkRanges(start, addDays(today, 1));
    if (!ranges.length) return Promise.resolve({ changed: false });

    var i = 0;
    function step() {
      if (i >= ranges.length) return Promise.resolve({ changed: true });
      var r = ranges[i++];
      if (onProgress) onProgress(i, ranges.length, r);
      return postHistory(station, r.from, r.to).then(function (res) {
        var j = res.j || {};
        if (j && Array.isArray(j.days) && j.days.length) {
          j.days.forEach(function (pt) {
            if (!pt || !pt.d || pt.usd == null) return;
            var v = Number(pt.usd);
            if (!isFinite(v)) return;
            rec.days[pt.d] = Math.round(v * 1000) / 1000;
          });
          var covered = rec.covered || { from: r.from, to: r.to };
          covered.from = covered.from && covered.from < r.from ? covered.from : (rec.covered ? covered.from : r.from);
          covered.to = r.to;
          rec.covered = covered;
          saveDaily(daily);
        } else if (j && j.error && /权限|不对|没开放/.test(j.error)) {
          return Promise.resolve({ changed: false, error: j.error });
        }
        return step();
      }).catch(function () { return step(); });
    }
    return step();
  }

  function syncAll(force) {
    if (syncing) return Promise.resolve();
    var stations = loadStations();
    if (!stations.length) { render(); return Promise.resolve(); }
    var now = Date.now();
    if (!force && lastSyncAt && now - lastSyncAt < 30 * 60 * 1000) { render(); return Promise.resolve(); }
    syncing = true;
    var idx = 0;
    function next() {
      if (idx >= stations.length) {
        syncing = false;
        lastSyncAt = Date.now();
        progressText = '';
        render();
        return Promise.resolve();
      }
      var s = stations[idx++];
      progressText = '正在补 ' + shortStation(s) + ' 的历史…';
      render();
      return syncStation(s, function (i, total) {
        progressText = '正在补 ' + shortStation(s) + '：' + i + '/' + total + ' 段';
        render();
      }).then(function (res) {
        if (res && res.error) progressText = shortStation(s) + '：' + res.error;
        return next();
      });
    }
    return next();
  }

  // ---------- 年度报告 ----------
  function yearStats(days, year) {
    var prefix = String(year) + '-';
    var keys = Object.keys(days).filter(function (k) { return k.indexOf(prefix) === 0; });
    keys.sort();
    var total = 0, peak = null, peakV = 0, activeDays = 0, weekend = 0, weekday = 0;
    var byMonth = new Array(12).fill(0);
    var byDow = new Array(7).fill(0);
    keys.forEach(function (k) {
      var v = days[k] || 0;
      total += v;
      if (v > 0) activeDays++;
      if (v > peakV) { peakV = v; peak = k; }
      byMonth[Number(k.slice(5, 7)) - 1] += v;
      var d = parseYmd(k);
      var dow = d ? d.getDay() : 0;
      byDow[dow] += v;
      if (dow === 0 || dow === 6) weekend += v; else weekday += v;
    });
    // 最长空窗（0 消耗连续天数），只在有覆盖的区间里算
    var longest = { len: 0, from: null, to: null };
    var run = 0, runStart = null;
    keys.forEach(function (k) {
      var v = days[k] || 0;
      if (v <= 0) {
        if (!run) runStart = k;
        run++;
        if (run > longest.len) longest = { len: run, from: runStart, to: k };
      } else { run = 0; runStart = null; }
    });
    return { total: total, peak: peak, peakV: peakV, activeDays: activeDays, byMonth: byMonth, byDow: byDow, weekend: weekend, weekday: weekday, longest: longest, first: keys[0], last: keys[keys.length - 1] };
  }

  function openWrapped() {
    var host = document.getElementById('wrapped-body');
    if (!host) return;
    var days = mergedDays('all');
    var year = todayStr().slice(0, 4);
    var st = yearStats(days, year);
    var stations = loadStations();
    var topups = loadTopups();

    var stationSum = {};
    var daily = loadDaily();
    Object.keys(daily).forEach(function (id) {
      var rec = daily[id]; if (!rec || !rec.days) return;
      var s = 0;
      Object.keys(rec.days).forEach(function (k) { if (k.indexOf(year + '-') === 0) s += Number(rec.days[k]) || 0; });
      stationSum[id] = s;
    });
    var rank = stations.map(function (s) { return { name: shortStation(s), v: stationSum[s.id] || 0 }; }).sort(function (a, b) { return b.v - a.v; });

    var monthMax = Math.max.apply(null, st.byMonth.concat([1]));
    var monthBars = st.byMonth.map(function (v, i) {
      var h = Math.round((v / monthMax) * 54);
      return '<div class="wr-mcol"><div class="wr-mbar" style="height:' + Math.max(2, h) + 'px"></div><div class="wr-mlab">' + (i + 1) + '</div></div>';
    }).join('');

    var dowNames = ['日', '一', '二', '三', '四', '五', '六'];
    var dowMax = Math.max.apply(null, st.byDow.concat([1]));
    var dowRows = st.byDow.map(function (v, i) {
      var w = Math.round((v / dowMax) * 100);
      return '<div class="wr-row"><span class="wr-row-k">周' + dowNames[i] + '</span><span class="wr-row-bar"><i style="width:' + w + '%"></i></span><span class="wr-row-v">' + money(v) + '</span></div>';
    }).join('');

    var topupHtml = !topups.length
      ? '<div class="cq-empty">还没记录到充值。从今天起，每次额度变大都会记一笔。</div>'
      : topups.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).map(function (t) {
        var s = stations.filter(function (x) { return x.id === t.stationId; })[0];
        return '<div class="wr-line"><span>' + esc(t.date) + '</span><span>' + esc(s ? shortStation(s) : '已删除的站') + '</span><b>' + money(t.amount) + '</b></div>';
      }).join('');

    var html = '';
    html += '<div class="wr-hero"><div class="wr-hero-cap">' + year + ' 年，你在中转站上一共花了</div><div class="wr-hero-num">' + money(st.total) + '</div>' +
      '<div class="wr-hero-sub">' + (st.activeDays ? '有 ' + st.activeDays + ' 天在花钱，平均每天 ' + money(st.total / Math.max(1, st.activeDays)) : '这一年还没出现消耗记录') + '</div></div>';

    html += '<div class="wr-card"><div class="wr-h">最烧钱的一天</div>' +
      (st.peak ? '<div class="wr-big">' + mdLabel(st.peak) + '</div><div class="wr-sub">那天花了 ' + money(st.peakV) + '</div>' : '<div class="cq-empty">还没有记录</div>') + '</div>';

    html += '<div class="wr-card"><div class="wr-h">最安静的一段时间</div>' +
      (st.longest.len >= 2 ? '<div class="wr-big">' + st.longest.len + ' 天没花钱</div><div class="wr-sub">' + mdLabel(st.longest.from) + ' → ' + mdLabel(st.longest.to) + '</div>' : '<div class="cq-empty">几乎每天都在花，没有整段空窗</div>') + '</div>';

    html += '<div class="wr-card"><div class="wr-h">每个月花了多少</div><div class="wr-months">' + monthBars + '</div>' +
      '<div class="cq-meta" style="margin-top:8px;">最高是 ' + (function () { var mi = st.byMonth.indexOf(Math.max.apply(null, st.byMonth)); return (mi + 1) + ' 月 · ' + money(st.byMonth[mi]); })() + '</div></div>';

    html += '<div class="wr-card"><div class="wr-h">一周里哪天最费</div>' + dowRows +
      '<div class="cq-meta" style="margin-top:6px;">工作日 ' + money(st.weekday) + ' · 周末 ' + money(st.weekend) + '</div></div>';

    html += '<div class="wr-card"><div class="wr-h">哪个站在吃钱</div>' +
      (rank.length ? rank.map(function (r) {
        var pct = st.total > 0 ? Math.round((r.v / st.total) * 100) : 0;
        return '<div class="wr-row"><span class="wr-row-k">' + esc(r.name) + '</span><span class="wr-row-bar"><i style="width:' + pct + '%"></i></span><span class="wr-row-v">' + money(r.v) + '</span></div>';
      }).join('') : '<div class="cq-empty">还没加中转站</div>') + '</div>';

    html += '<div class="wr-card"><div class="wr-h">充值记录</div>' + topupHtml + '</div>';

    html += '<div class="wr-foot">数据来自各站的用量接口，从你开始记录那天往回补 180 天。调用具体几点几分这种要站点日志，暂时没有。</div>';

    host.innerHTML = html;
    if (typeof window.openPage === 'function') window.openPage('page-wrapped');
  }

  // ---------- 导出 ----------
  function exportCsv() {
    var daily = loadDaily();
    var stations = loadStations();
    var nameOf = {};
    stations.forEach(function (s) { nameOf[s.id] = shortStation(s); });
    var rows = ['站点,日期,消耗(USD)'];
    Object.keys(daily).forEach(function (id) {
      var rec = daily[id];
      if (!rec || !rec.days) return;
      Object.keys(rec.days).sort().forEach(function (k) {
        rows.push('"' + (nameOf[id] || id) + '",' + k + ',' + rec.days[k]);
      });
    });
    var topups = loadTopups();
    if (topups.length) {
      rows.push('');
      rows.push('站点,日期,充值(USD)');
      topups.forEach(function (t) {
        rows.push('"' + (nameOf[t.stationId] || t.stationId) + '",' + t.date + ',' + t.amount);
      });
    }
    var csv = '\ufeff' + rows.join('\n');
    try {
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'momo-consume-' + todayStr().replace(/-/g, '') + '.csv';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    } catch (e) {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(csv).then(function () { alert('这个环境不能直接下载，已经把 CSV 复制到剪贴板'); });
      } else {
        alert('这个环境不能下载文件');
      }
    }
  }

  // ---------- 启动 ----------
  window.RelayStats = {
    noteToday: noteToday,
    noteTotal: noteTotal,
    sync: syncAll,
    render: render,
    openWrapped: openWrapped,
    exportCsv: exportCsv,
    mergedDays: mergedDays,
  };

  function init() {
    var body = cardBodyEl();
    if (!body) return;
    if (body.__rsBound) return;
    body.__rsBound = true;
    render();

    var card = document.getElementById('stats-card');
    var kick = function () {
      render();
      syncAll(false);
    };
    if (card && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { if (en.isIntersecting) { io.disconnect(); kick(); } });
      }, { rootMargin: '120px' });
      io.observe(card);
    }
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      var c = document.getElementById('stats-card');
      if (c && c.offsetParent !== null) { clearInterval(timer); kick(); }
      else if (tries > 240) clearInterval(timer);
    }, 500);

    var syncBtn = document.getElementById('stats-sync-btn');
    if (syncBtn) syncBtn.addEventListener('click', function () { syncAll(true); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
