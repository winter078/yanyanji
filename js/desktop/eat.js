/* =========================================================
   吃了么（cm-*） · 饮食记录 / 热量与三大营养素 / 下一顿搭配
   数据：localStorage（momo_eat_logs_v1 / momo_eat_profile_v1）
   ========================================================= */
(function () {
  var K_LOGS = 'momo_eat_logs_v1';
  var K_PROFILE = 'momo_eat_profile_v1';
  var K_RECENT = 'momo_eat_recent_v1';

  var MEALS = [
    { id: 'breakfast', name: '早餐' },
    { id: 'lunch', name: '午餐' },
    { id: 'dinner', name: '晚餐' },
    { id: 'snack', name: '加餐' }
  ];
  var MEAL_NAME = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };

  // 常见食物，按每 100g / 100ml 估算；份量可改
  var FOODS = [
    { id: 'rice', name: '米饭', cat: '主食', kcal: 116, p: 2.6, c: 25.9, f: 0.3, g: 150, sizes: [100, 150, 200, 250] },
    { id: 'noodle', name: '面条（煮）', cat: '主食', kcal: 110, p: 4.5, c: 24.0, f: 0.5, g: 200, sizes: [150, 200, 250, 300] },
    { id: 'mantou', name: '馒头', cat: '主食', kcal: 223, p: 7.0, c: 47.0, f: 1.1, g: 100, sizes: [50, 100, 150] },
    { id: 'bread', name: '全麦面包', cat: '主食', kcal: 246, p: 9.0, c: 46.0, f: 3.5, g: 60, sizes: [40, 60, 80, 100] },
    { id: 'oats', name: '燕麦片', cat: '主食', kcal: 377, p: 15.0, c: 66.0, f: 7.0, g: 40, sizes: [30, 40, 50, 60] },
    { id: 'sweetpotato', name: '红薯', cat: '主食', kcal: 86, p: 1.6, c: 20.0, f: 0.1, g: 200, sizes: [100, 150, 200, 250] },
    { id: 'corn', name: '玉米', cat: '主食', kcal: 112, p: 4.0, c: 22.0, f: 1.2, g: 150, sizes: [100, 150, 200] },
    { id: 'potato', name: '土豆', cat: '主食', kcal: 77, p: 2.0, c: 17.0, f: 0.2, g: 150, sizes: [100, 150, 200] },
    { id: 'dumpling', name: '饺子', cat: '主食', kcal: 240, p: 9.0, c: 30.0, f: 8.0, g: 150, sizes: [100, 150, 200, 250] },
    { id: 'baozi', name: '包子', cat: '主食', kcal: 220, p: 7.0, c: 35.0, f: 6.0, g: 100, sizes: [50, 100, 150] },
    { id: 'friedrice', name: '炒饭', cat: '主食', kcal: 180, p: 5.0, c: 28.0, f: 6.0, g: 250, sizes: [150, 200, 250, 300] },

    { id: 'egg', name: '鸡蛋', cat: '蛋白质', kcal: 144, p: 13.0, c: 2.8, f: 8.8, g: 50, sizes: [50, 100, 150] },
    { id: 'chicken', name: '鸡胸肉', cat: '蛋白质', kcal: 133, p: 24.0, c: 0, f: 5.0, g: 100, sizes: [80, 100, 150, 200] },
    { id: 'beef', name: '牛肉', cat: '蛋白质', kcal: 125, p: 20.0, c: 0, f: 4.0, g: 100, sizes: [80, 100, 150, 200] },
    { id: 'pork', name: '猪里脊', cat: '蛋白质', kcal: 155, p: 20.0, c: 0, f: 7.9, g: 100, sizes: [80, 100, 150] },
    { id: 'fish', name: '鱼', cat: '蛋白质', kcal: 104, p: 18.0, c: 0, f: 3.0, g: 120, sizes: [100, 120, 150, 200] },
    { id: 'shrimp', name: '虾', cat: '蛋白质', kcal: 93, p: 18.0, c: 1.0, f: 1.0, g: 120, sizes: [100, 120, 150, 200] },
    { id: 'tofu', name: '豆腐', cat: '蛋白质', kcal: 84, p: 8.0, c: 4.0, f: 4.0, g: 150, sizes: [100, 150, 200] },
    { id: 'soymilk', name: '豆浆', cat: '饮品', kcal: 31, p: 3.0, c: 1.5, f: 1.6, g: 250, sizes: [250, 400, 500] },
    { id: 'milk', name: '牛奶', cat: '饮品', kcal: 54, p: 3.0, c: 3.4, f: 3.2, g: 250, sizes: [200, 250, 300, 500] },
    { id: 'yogurt', name: '酸奶', cat: '蛋白质', kcal: 72, p: 3.5, c: 9.0, f: 2.5, g: 150, sizes: [100, 150, 200] },

    { id: 'broccoli', name: '西兰花', cat: '蔬菜', kcal: 34, p: 2.8, c: 7.0, f: 0.4, g: 150, sizes: [100, 150, 200, 250] },
    { id: 'greens', name: '青菜', cat: '蔬菜', kcal: 15, p: 1.5, c: 2.7, f: 0.3, g: 150, sizes: [100, 150, 200, 250] },
    { id: 'tomato', name: '番茄', cat: '蔬菜', kcal: 18, p: 0.9, c: 3.9, f: 0.2, g: 150, sizes: [100, 150, 200] },
    { id: 'cucumber', name: '黄瓜', cat: '蔬菜', kcal: 15, p: 0.8, c: 2.9, f: 0.2, g: 150, sizes: [100, 150, 200] },
    { id: 'lettuce', name: '生菜', cat: '蔬菜', kcal: 15, p: 1.3, c: 2.0, f: 0.3, g: 100, sizes: [80, 100, 150, 200] },
    { id: 'mushroom', name: '蘑菇', cat: '蔬菜', kcal: 22, p: 3.1, c: 3.3, f: 0.3, g: 100, sizes: [80, 100, 150, 200] },
    { id: 'carrot', name: '胡萝卜', cat: '蔬菜', kcal: 41, p: 0.9, c: 9.6, f: 0.2, g: 100, sizes: [80, 100, 150] },
    { id: 'seaweed', name: '海带', cat: '蔬菜', kcal: 23, p: 1.2, c: 3.1, f: 0.1, g: 100, sizes: [80, 100, 150] },

    { id: 'apple', name: '苹果', cat: '水果', kcal: 52, p: 0.3, c: 14.0, f: 0.2, g: 180, sizes: [100, 150, 180, 250] },
    { id: 'banana', name: '香蕉', cat: '水果', kcal: 89, p: 1.1, c: 23.0, f: 0.3, g: 120, sizes: [100, 120, 150, 200] },
    { id: 'orange', name: '橙子', cat: '水果', kcal: 47, p: 0.9, c: 11.8, f: 0.1, g: 180, sizes: [100, 150, 180, 250] },
    { id: 'blueberry', name: '蓝莓', cat: '水果', kcal: 57, p: 0.7, c: 14.5, f: 0.3, g: 100, sizes: [50, 100, 150] },
    { id: 'grape', name: '葡萄', cat: '水果', kcal: 69, p: 0.7, c: 18.0, f: 0.2, g: 150, sizes: [100, 150, 200] },
    { id: 'watermelon', name: '西瓜', cat: '水果', kcal: 30, p: 0.6, c: 7.6, f: 0.1, g: 300, sizes: [200, 300, 500] },

    { id: 'nuts', name: '坚果', cat: '零食', kcal: 600, p: 20.0, c: 20.0, f: 50.0, g: 20, sizes: [10, 20, 30, 50] },
    { id: 'chips', name: '薯片', cat: '零食', kcal: 540, p: 6.0, c: 53.0, f: 35.0, g: 50, sizes: [30, 50, 80, 100] },
    { id: 'chocolate', name: '巧克力', cat: '零食', kcal: 550, p: 5.0, c: 58.0, f: 32.0, g: 30, sizes: [20, 30, 50, 80] },
    { id: 'cookie', name: '饼干', cat: '零食', kcal: 480, p: 6.0, c: 65.0, f: 20.0, g: 30, sizes: [20, 30, 50, 80] },
    { id: 'icecream', name: '冰淇淋', cat: '零食', kcal: 210, p: 3.5, c: 24.0, f: 11.0, g: 80, sizes: [50, 80, 120, 200] },

    { id: 'milktea', name: '奶茶', cat: '饮品', kcal: 70, p: 1.0, c: 12.0, f: 2.5, g: 500, sizes: [300, 500, 700] },
    { id: 'cola', name: '可乐', cat: '饮品', kcal: 42, p: 0, c: 10.6, f: 0, g: 330, sizes: [250, 330, 500] },
    { id: 'coffee', name: '美式咖啡', cat: '饮品', kcal: 2, p: 0.1, c: 0.3, f: 0, g: 300, sizes: [240, 300, 400] },
    { id: 'latte', name: '拿铁', cat: '饮品', kcal: 45, p: 2.5, c: 4.5, f: 2.2, g: 300, sizes: [240, 300, 400] },
    { id: 'beer', name: '啤酒', cat: '饮品', kcal: 43, p: 0.4, c: 3.0, f: 0, g: 330, sizes: [250, 330, 500] }
  ];

  var state = {
    tab: 'today',
    meal: 'lunch',
    query: '',
    editing: null,
    portionFood: null
  };

  // ---------- 小工具 ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function dateFromKey(s) {
    var p = String(s).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function addDays(s, n) {
    var d = dateFromKey(s);
    d.setDate(d.getDate() + n);
    return todayKey(d);
  }
  var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  function fmtDate(s) {
    var d = dateFromKey(s);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 周' + WEEK[d.getDay()];
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function num(v, d) {
    var n = Number(v);
    return isFinite(n) ? n : (d || 0);
  }
  function round1(v) { return Math.round(v * 10) / 10; }
  function fmt(v) {
    var n = round1(v);
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }
  function loadJSON(key, fb) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fb;
    } catch (e) { return fb; }
  }
  function saveJSON(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {}
  }
  function uid() { return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function toast(msg) {
    if (typeof showXianguoToast === 'function') { showXianguoToast(msg, 1600); return; }
    var t = document.createElement('div');
    t.style.cssText = 'position:absolute;left:50%;bottom:86px;transform:translateX(-50%);background:rgba(28,32,40,.95);color:#fff;padding:9px 16px;border-radius:12px;font-size:12px;z-index:120';
    t.textContent = msg;
    var page = document.getElementById('page-eat') || document.body;
    page.appendChild(t);
    setTimeout(function () { t.remove(); }, 1600);
  }

  // ---------- 数据 ----------
  function getLogs() {
    var v = loadJSON(K_LOGS, null);
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  }
  function saveLogs(v) { saveJSON(K_LOGS, v); }
  function getProfile() {
    var v = loadJSON(K_PROFILE, null) || {};
    return {
      kcal: Math.max(800, Math.min(4000, num(v.kcal, 1600))),
      prefs: String(v.prefs || ''),
      avoid: String(v.avoid || '')
    };
  }
  function saveProfile(v) { saveJSON(K_PROFILE, v); }
  function getWeight() {
    try {
      var b = JSON.parse(localStorage.getItem('momo_health_body_v1') || '{}');
      if (Array.isArray(b.weights) && b.weights.length) {
        var latest = b.weights.slice().sort(function (a, b2) {
          return String(b2.date || '').localeCompare(String(a.date || ''));
        })[0];
        return num(latest.kg, 0);
      }
    } catch (e) {}
    return 0;
  }
  function macroTargets() {
    var p = getProfile();
    var kg = getWeight();
    var protein = kg > 0 ? Math.round(kg * 1.2) : Math.round(p.kcal * 0.25 / 4);
    var carbs = Math.round(p.kcal * 0.45 / 4);
    var fat = Math.round(p.kcal * 0.30 / 9);
    return { kcal: p.kcal, protein: Math.max(40, protein), carbs: Math.max(80, carbs), fat: Math.max(30, fat) };
  }
  function entriesFor(date) {
    var v = getLogs()[date];
    return Array.isArray(v) ? v : [];
  }
  function totalsFor(date) {
    var t = { kcal: 0, p: 0, c: 0, f: 0 };
    entriesFor(date).forEach(function (e) {
      t.kcal += num(e.kcal);
      t.p += num(e.p);
      t.c += num(e.c);
      t.f += num(e.f);
    });
    return t;
  }
  function addEntry(e) {
    var logs = getLogs();
    var d = e.date || todayKey();
    if (!Array.isArray(logs[d])) logs[d] = [];
    logs[d].push(e);
    saveLogs(logs);
    // 最近食物
    try {
      var r = loadJSON(K_RECENT, []);
      r = Array.isArray(r) ? r : [];
      r = r.filter(function (x) { return x.name !== e.name; });
      r.unshift({ name: e.name, at: Date.now() });
      saveJSON(K_RECENT, r.slice(0, 12));
    } catch (err) {}
  }
  function updateEntry(id, patch) {
    var logs = getLogs();
    Object.keys(logs).forEach(function (d) {
      if (!Array.isArray(logs[d])) return;
      logs[d].forEach(function (e, i) {
        if (e.id === id) logs[d][i] = Object.assign({}, e, patch);
      });
    });
    saveLogs(logs);
  }
  function deleteEntry(id) {
    var logs = getLogs();
    Object.keys(logs).forEach(function (d) {
      if (!Array.isArray(logs[d])) return;
      logs[d] = logs[d].filter(function (e) { return e.id !== id; });
      if (!logs[d].length) delete logs[d];
    });
    saveLogs(logs);
  }
  function foodById(id) {
    for (var i = 0; i < FOODS.length; i++) if (FOODS[i].id === id) return FOODS[i];
    return null;
  }
  function scaleFood(food, grams) {
    var k = grams / 100;
    return {
      kcal: round1(food.kcal * k),
      p: round1(food.p * k),
      c: round1(food.c * k),
      f: round1(food.f * k)
    };
  }

  // ---------- 页面渲染 ----------
  function renderToday() {
    var date = todayKey();
    var t = totalsFor(date);
    var m = macroTargets();
    var remain = Math.max(0, m.kcal - t.kcal);
    var pct = Math.min(100, Math.round(t.kcal / m.kcal * 100));
    var over = t.kcal > m.kcal;
    var html = '';

    html += '<div class="cm-hero">' +
      '<div class="cm-hero-top"><span>今日摄入</span><b>目标 ' + m.kcal + ' 千卡</b></div>' +
      '<div class="cm-hero-num"><b>' + Math.round(t.kcal) + '</b><span>千卡已摄入</span></div>' +
      '<div class="cm-bar"><i style="width:' + Math.min(100, pct) + '%"></i></div>' +
      '<div class="cm-hero-foot"><span>' + (over ? '超出 ' + Math.round(t.kcal - m.kcal) + ' 千卡' : '还可吃 ' + Math.round(remain) + ' 千卡') + '</span><span>' + pct + '%</span></div>' +
      '</div>';

    html += '<div class="cm-macros">' + macroCard('蛋白质', t.p, m.protein, 'green') + macroCard('碳水', t.c, m.carbs, 'amber') + macroCard('脂肪', t.f, m.fat, 'blue') + '</div>';

    var sug = suggestion(t, m);
    html += '<div class="cm-sec"><div class="cm-tip-card">' +
      '<div class="cm-tip-label">下一顿</div>' +
      '<div class="cm-tip-text">' + sug.title + '</div>' +
      '<div class="cm-tip-sub">' + sug.sub + '</div>' +
      '<div class="cm-chips">' + sug.chips + '</div>' +
      '</div></div>';

    html += '<div class="cm-sec"><div class="cm-sec-head"><div class="cm-sec-title">今天吃了什么</div><div class="cm-sec-link" onclick="cmSwitchTab(\'log\')">记一顿 ＋</div></div>';
    MEALS.forEach(function (meal) {
      var list = entriesFor(date).filter(function (e) { return e.meal === meal.id; });
      var kcal = list.reduce(function (s, e) { return s + num(e.kcal); }, 0);
      html += '<div class="cm-meal"><div class="cm-meal-head"><div><span class="cm-meal-name">' + meal.name + '</span> <span class="cm-meal-kcal">' + (list.length ? Math.round(kcal) + ' 千卡' : '') + '</span></div>' +
        '<button class="cm-add-btn" onclick="cmGoAdd(\'' + meal.id + '\')" aria-label="记' + meal.name + '">＋</button></div>';
      if (!list.length) {
        html += '<div class="cm-empty">还没记' + meal.name + '</div>';
      } else {
        html += '<div class="cm-meal-list">' + list.map(entryRow).join('') + '</div>';
      }
      html += '</div>';
    });
    html += '</div>';

    document.getElementById('cm-today').innerHTML = html;
  }

  function macroCard(label, cur, target, color) {
    var pct = target > 0 ? Math.min(100, Math.round(cur / target * 100)) : 0;
    return '<div class="cm-macro">' +
      '<div class="cm-macro-label">' + label + '</div>' +
      '<div class="cm-macro-val">' + Math.round(cur) + '<small> / ' + target + 'g</small></div>' +
      '<div class="cm-bar ' + color + '"><i style="width:' + pct + '%"></i></div>' +
      '</div>';
  }

  function entryRow(e) {
    return '<div class="cm-entry" onclick="cmEditEntry(\'' + e.id + '\')">' +
      '<div class="cm-entry-main"><div class="cm-entry-name">' + esc(e.name) + '</div>' +
      '<div class="cm-entry-sub">' + esc(e.mealName || MEAL_NAME[e.meal] || '') + ' · ' + fmt(e.grams) + (e.unit || 'g') + ' · 蛋白 ' + fmt(e.p) + 'g</div></div>' +
      '<div class="cm-entry-kcal">' + Math.round(num(e.kcal)) + '<small>千卡</small></div>' +
      '</div>';
  }

  function renderLog() {
    var html = '';
    html += '<div class="cm-sec" style="margin-top:0"><div class="cm-seg">';
    MEALS.forEach(function (m) {
      html += '<button class="' + (state.meal === m.id ? 'on' : '') + '" onclick="cmPickMeal(\'' + m.id + '\')">' + m.name + '</button>';
    });
    html += '</div>';
    html += '<div class="cm-search"><input id="cm-food-search" value="' + esc(state.query) + '" placeholder="搜食物，比如米饭、鸡胸肉、奶茶" oninput="cmSearchFood(this.value)" autocomplete="off" />' +
      '<button class="cm-search-clear" onclick="cmClearSearch()" aria-label="清空">×</button></div>';
    html += '<div class="cm-food-list" id="cm-food-results"></div>';
    html += '<button class="cm-wide-btn" onclick="cmOpenCustom()">＋ 自定义食物 / 外卖</button>';
    html += '</div>';
    document.getElementById('cm-log').innerHTML = html;
    renderFoodResults();
  }

  function renderFoodResults() {
    var box = document.getElementById('cm-food-results');
    if (!box) return;
    var q = String(state.query || '').trim().toLowerCase();
    var list;
    if (q) {
      list = FOODS.filter(function (f) {
        return f.name.toLowerCase().indexOf(q) >= 0 || f.cat.toLowerCase().indexOf(q) >= 0;
      }).slice(0, 10);
    } else {
      var recent = [];
      try {
        var r = loadJSON(K_RECENT, []);
        if (Array.isArray(r)) {
          r.forEach(function (x) {
            var f = FOODS.filter(function (y) { return y.name === x.name; })[0];
            if (f && recent.indexOf(f) < 0) recent.push(f);
          });
        }
      } catch (e) {}
      list = recent.length ? recent : FOODS.filter(function (f) {
        return ['rice', 'egg', 'chicken', 'broccoli', 'milk', 'banana', 'noodle', 'tofu'].indexOf(f.id) >= 0;
      });
    }
    if (!list.length) {
      box.innerHTML = '<div class="cm-empty">没找到，试试自定义食物</div>';
      return;
    }
    box.innerHTML = list.map(function (f) {
      return '<div class="cm-food" onclick="cmOpenPortion(\'' + f.id + '\')">' +
        '<div class="cm-food-avatar">' + esc(f.name.slice(0, 1)) + '</div>' +
        '<div class="cm-food-main"><div class="cm-food-name">' + esc(f.name) + '</div>' +
        '<div class="cm-food-sub">' + f.cat + ' · 每100' + (f.id === 'soymilk' || f.id === 'milk' || f.id === 'milktea' || f.id === 'cola' || f.id === 'coffee' || f.id === 'latte' || f.id === 'beer' ? 'ml' : 'g') + ' ' + f.kcal + ' 千卡 · 蛋白 ' + f.p + 'g</div></div>' +
        '<div class="cm-food-add">＋</div></div>';
    }).join('');
  }

  function renderBalance() {
    var date = todayKey();
    var t = totalsFor(date);
    var m = macroTargets();
    var rows = [
      { name: '蛋白质', cur: t.p, target: m.protein, color: 'var(--cm-green)' },
      { name: '碳水', cur: t.c, target: m.carbs, color: 'var(--cm-amber)' },
      { name: '脂肪', cur: t.f, target: m.fat, color: 'var(--cm-blue)' }
    ];
    var html = '';
    html += '<div class="cm-balance-top">' +
      '<div class="cm-balance-item"><label>还可吃</label><b>' + Math.max(0, Math.round(m.kcal - t.kcal)) + '<small> 千卡</small></b></div>' +
      '<div class="cm-balance-item"><label>蛋白质缺口</label><b>' + Math.max(0, Math.round(m.protein - t.p)) + '<small> g</small></b></div>' +
      '<div class="cm-balance-item"><label>今日进度</label><b>' + Math.min(100, Math.round(t.kcal / m.kcal * 100)) + '<small> %</small></b></div>' +
      '</div>';

    html += '<div class="cm-sec"><div class="cm-sec-head"><div class="cm-sec-title">今天还差什么</div></div><div class="cm-card">';
    rows.forEach(function (r) {
      var pct = r.target > 0 ? Math.min(100, Math.round(r.cur / r.target * 100)) : 0;
      html += '<div class="cm-gap-row"><span class="cm-gap-name">' + r.name + '</span><div class="cm-gap-bar"><i style="width:' + pct + '%;background:' + r.color + '"></i></div><span class="cm-gap-val">' + Math.round(r.cur) + ' / ' + r.target + 'g</span></div>';
    });
    html += '</div></div>';

    html += '<div class="cm-sec"><div class="cm-sec-head"><div class="cm-sec-title">近 7 天</div><div class="cm-sec-link" onclick="cmOpenSettings()">目标设置</div></div><div class="cm-card"><div class="cm-week">';
    var bars = [];
    var max = m.kcal;
    for (var i = 6; i >= 0; i--) {
      var d = addDays(date, -i);
      var v = totalsFor(d).kcal;
      if (v > max) max = v;
      bars.push({ date: d, kcal: v, today: d === date, week: WEEK[dateFromKey(d).getDay()] });
    }
    bars.forEach(function (b) {
      var h = b.kcal > 0 ? Math.max(5, Math.round(b.kcal / max * 62)) : 4;
      html += '<div class="cm-week-col"><div class="cm-week-bar" style="height:' + h + 'px"><i style="height:100%"></i></div>' +
        '<div class="cm-week-label ' + (b.today ? 'on' : '') + '">' + (b.today ? '今' : '周' + b.week) + '</div></div>';
    });
    html += '</div></div></div>';

    var p = getProfile();
    html += '<div class="cm-sec"><div class="cm-sec-head"><div class="cm-sec-title">饮食偏好</div><div class="cm-sec-link" onclick="cmOpenSettings()">编辑</div></div><div class="cm-card">';
    if (!p.prefs && !p.avoid) {
      html += '<div class="cm-prefs cm-prefs-empty">还没写。记下爱吃什么、忌口什么，下一顿建议会更贴近你。</div>';
    } else {
      html += '<div class="cm-prefs">' + (p.prefs ? '爱吃：' + esc(p.prefs) : '') + (p.prefs && p.avoid ? '<br>' : '') + (p.avoid ? '不吃：' + esc(p.avoid) : '') + '</div>';
    }
    html += '</div></div>';

    document.getElementById('cm-balance').innerHTML = html;
  }

  function suggestion(t, m) {
    var count = entriesFor(todayKey()).length;
    if (!count) {
      return {
        title: '先记一顿，才知道下一顿该补什么',
        sub: '点下面的“记一顿”，把刚吃的或准备吃的记下来。',
        chips: '<span class="cm-chip" onclick="cmSwitchTab(\'log\')">去记一顿</span>'
      };
    }
    var rem = m.kcal - t.kcal;
    if (rem <= 80) {
      return {
        title: '今天的热量差不多够了',
        sub: '下一顿清淡一点，优先蔬菜和蛋白质，别再叠加炸物和甜饮。',
        chips: '<span class="cm-chip" onclick="cmOpenPortion(\'greens\')">青菜 150g</span><span class="cm-chip" onclick="cmOpenPortion(\'tofu\')">豆腐 150g</span>'
      };
    }
    var rp = (m.protein - t.p) / m.protein;
    var rc = (m.carbs - t.c) / m.carbs;
    var rf = (m.fat - t.f) / m.fat;
    var top = '蛋白质', topKey = 'p';
    if (rc > rp && rc > rf) { top = '碳水'; topKey = 'c'; }
    else if (rf > rp && rf > rc) { top = '脂肪'; topKey = 'f'; }

    var title, sub;
    if (top === '蛋白质') {
      title = '下一顿先把蛋白质补上';
      sub = '主食正常吃，加一份鸡胸、鱼、虾或豆腐，蔬菜别少。';
    } else if (top === '碳水') {
      title = '主食别省，配一份蛋白质';
      sub = '来半碗到一碗米饭，或者红薯、玉米，再配蛋/奶/豆制品。';
    } else {
      title = '下一顿少油一点';
      sub = '优先蒸、煮、炖，少炸物和奶油甜点，蛋白质照常补。';
    }
    var picks = [
      '<span class="cm-chip" onclick="cmOpenPortion(\'chicken\')">鸡胸肉 100g</span>',
      '<span class="cm-chip" onclick="cmOpenPortion(\'rice\')">米饭 150g</span>',
      '<span class="cm-chip" onclick="cmOpenPortion(\'broccoli\')">西兰花 150g</span>'
    ];
    if (top === '碳水') {
      picks[0] = '<span class="cm-chip" onclick="cmOpenPortion(\'rice\')">米饭 150g</span>';
      picks[1] = '<span class="cm-chip" onclick="cmOpenPortion(\'egg\')">鸡蛋 100g</span>';
      picks[2] = '<span class="cm-chip" onclick="cmOpenPortion(\'broccoli\')">西兰花 150g</span>';
    } else if (top === '脂肪') {
      picks[0] = '<span class="cm-chip" onclick="cmOpenPortion(\'tofu\')">豆腐 150g</span>';
      picks[1] = '<span class="cm-chip" onclick="cmOpenPortion(\'greens\')">青菜 150g</span>';
      picks[2] = '<span class="cm-chip" onclick="cmOpenPortion(\'rice\')">米饭 100g</span>';
    }
    return { title: title, sub: sub, chips: picks.join('') };
  }

  function renderAll() {
    var date = todayKey();
    var dEl = document.getElementById('cm-head-date');
    if (dEl) dEl.textContent = fmtDate(date);
    renderToday();
    renderLog();
    renderBalance();
    switchTabVisual(state.tab);
  }

  function switchTabVisual(tab) {
    ['today', 'log', 'balance'].forEach(function (t) {
      var p = document.getElementById('cm-panel-' + t);
      var b = document.getElementById('cm-tab-' + t);
      if (p) p.style.display = t === tab ? 'block' : 'none';
      if (b) b.classList.toggle('on', t === tab);
    });
    var body = document.getElementById('cm-body');
    if (body) body.scrollTop = 0;
  }

  function switchTab(tab) {
    state.tab = tab;
    switchTabVisual(tab);
    if (tab === 'log') setTimeout(function () {
      var input = document.getElementById('cm-food-search');
      if (input && !state.query) input.focus();
    }, 120);
  }

  function pickMeal(meal) {
    state.meal = meal;
    var seg = document.querySelector('#cm-log .cm-seg');
    if (seg) {
      Array.prototype.forEach.call(seg.children, function (b, i) {
        b.classList.toggle('on', MEALS[i].id === meal);
      });
    }
  }

  function goAdd(meal) {
    state.meal = meal;
    switchTab('log');
    renderLog();
  }

  function searchFood(q) {
    state.query = String(q || '');
    renderFoodResults();
  }
  function clearSearch() {
    state.query = '';
    var input = document.getElementById('cm-food-search');
    if (input) { input.value = ''; input.focus(); }
    renderFoodResults();
  }

  // ---------- 弹层 ----------
  function openSheet(html) {
    var mask = document.getElementById('cm-sheet-mask');
    var sheet = document.getElementById('cm-sheet');
    if (!mask || !sheet) return;
    sheet.innerHTML = html;
    mask.classList.add('open');
  }
  function closeSheet(e) {
    if (e && e.target !== e.currentTarget) return;
    forceCloseSheet();
  }
  function forceCloseSheet() {
    var mask = document.getElementById('cm-sheet-mask');
    if (mask) mask.classList.remove('open');
  }

  function openPortion(foodId) {
    var f = foodById(foodId);
    if (!f) return;
    state.portionFood = f;
    var html = '<div class="cm-sheet-head"><div class="cm-sheet-title">' + esc(f.name) + '</div><button class="cm-sheet-close" onclick="cmCloseSheet()" aria-label="关闭">×</button></div>' +
      '<div class="cm-portion-preview">' +
      '<div>每100 ' + (f.id === 'soymilk' || f.id === 'milk' || f.id === 'milktea' || f.id === 'cola' || f.id === 'coffee' || f.id === 'latte' || f.id === 'beer' ? 'ml' : 'g') + '<b>' + f.kcal + ' 千卡</b></div>' +
      '<div>蛋白<b>' + f.p + ' g</b></div><div>碳水<b>' + f.c + ' g</b></div><div>脂肪<b>' + f.f + ' g</b></div>' +
      '</div>' +
      '<div class="cm-field"><label>份量（g / ml）</label><input id="cm-portion-grams" type="number" inputmode="decimal" value="' + f.g + '" oninput="cmUpdatePortionPreview()" /></div>' +
      '<div class="cm-presets" id="cm-portion-presets">' + f.sizes.map(function (s) {
        return '<button class="cm-preset ' + (s === f.g ? 'on' : '') + '" onclick="cmPickPortion(' + s + ')">' + s + '</button>';
      }).join('') + '</div>' +
      '<div class="cm-portion-preview" id="cm-portion-out"></div>' +
      '<button class="cm-primary" onclick="cmAddPortion()">加到' + MEAL_NAME[state.meal] + '</button>';
    openSheet(html);
    updatePortionPreview();
  }

  function pickPortion(g) {
    var input = document.getElementById('cm-portion-grams');
    if (input) input.value = g;
    var box = document.getElementById('cm-portion-presets');
    if (box) Array.prototype.forEach.call(box.children, function (b) {
      b.classList.toggle('on', b.textContent === String(g));
    });
    updatePortionPreview();
  }

  function updatePortionPreview() {
    var f = state.portionFood;
    var input = document.getElementById('cm-portion-grams');
    var out = document.getElementById('cm-portion-out');
    if (!f || !input || !out) return;
    var g = Math.max(1, num(input.value, f.g));
    var s = scaleFood(f, g);
    out.innerHTML = '<div>这一份<b>' + s.kcal + ' 千卡</b></div><div>蛋白<b>' + s.p + ' g</b></div><div>碳水<b>' + s.c + ' g</b></div><div>脂肪<b>' + s.f + ' g</b></div>';
  }

  function addPortion() {
    var f = state.portionFood;
    var input = document.getElementById('cm-portion-grams');
    if (!f || !input) return;
    var g = Math.max(1, num(input.value, f.g));
    var s = scaleFood(f, g);
    addEntry({
      id: uid(),
      date: todayKey(),
      meal: state.meal,
      mealName: MEAL_NAME[state.meal],
      name: f.name,
      foodId: f.id,
      grams: g,
      unit: f.id === 'soymilk' || f.id === 'milk' || f.id === 'milktea' || f.id === 'cola' || f.id === 'coffee' || f.id === 'latte' || f.id === 'beer' ? 'ml' : 'g',
      kcal: s.kcal, p: s.p, c: s.c, f: s.f,
      at: Date.now()
    });
    forceCloseSheet();
    state.query = '';
    renderAll();
    toast('已记到' + MEAL_NAME[state.meal]);
  }

  function openCustom() {
    state.editing = null;
    var html = '<div class="cm-sheet-head"><div class="cm-sheet-title">自定义食物</div><button class="cm-sheet-close" onclick="cmCloseSheet()" aria-label="关闭">×</button></div>' +
      '<div class="cm-field"><label>食物 / 外卖名称</label><input id="cm-c-name" placeholder="比如 麻辣烫、牛肉面" /></div>' +
      '<div class="cm-grid2"><div class="cm-field"><label>份量（g / ml）</label><input id="cm-c-grams" type="number" inputmode="decimal" value="100" /></div><div class="cm-field"><label>热量（千卡）</label><input id="cm-c-kcal" type="number" inputmode="decimal" placeholder="这一份的热量" /></div></div>' +
      '<div class="cm-grid3"><div class="cm-field"><label>蛋白 g</label><input id="cm-c-p" type="number" inputmode="decimal" value="0" /></div><div class="cm-field"><label>碳水 g</label><input id="cm-c-c" type="number" inputmode="decimal" value="0" /></div><div class="cm-field"><label>脂肪 g</label><input id="cm-c-f" type="number" inputmode="decimal" value="0" /></div></div>' +
      '<div class="cm-note">包装上的营养表可以直接抄；不知道就先填热量，蛋白质和碳水之后补。</div>' +
      '<button class="cm-primary" onclick="cmSaveCustom()">加到' + MEAL_NAME[state.meal] + '</button>';
    openSheet(html);
  }

  function saveCustom() {
    var name = (document.getElementById('cm-c-name') || {}).value || '';
    name = String(name).trim();
    if (!name) { toast('先写个名字'); return; }
    var grams = Math.max(1, num((document.getElementById('cm-c-grams') || {}).value, 1));
    var kcal = Math.max(0, num((document.getElementById('cm-c-kcal') || {}).value, 0));
    var p = Math.max(0, num((document.getElementById('cm-c-p') || {}).value, 0));
    var c = Math.max(0, num((document.getElementById('cm-c-c') || {}).value, 0));
    var f = Math.max(0, num((document.getElementById('cm-c-f') || {}).value, 0));
    addEntry({
      id: uid(), date: todayKey(), meal: state.meal, mealName: MEAL_NAME[state.meal],
      name: name, grams: grams, unit: 'g', kcal: round1(kcal), p: round1(p), c: round1(c), f: round1(f), at: Date.now()
    });
    forceCloseSheet();
    renderAll();
    toast('已记到' + MEAL_NAME[state.meal]);
  }

  function editEntry(id) {
    var logs = getLogs();
    var entry = null;
    Object.keys(logs).forEach(function (d) {
      (logs[d] || []).forEach(function (e) { if (e.id === id) entry = e; });
    });
    if (!entry) return;
    state.editing = id;
    var html = '<div class="cm-sheet-head"><div class="cm-sheet-title">改这顿</div><button class="cm-sheet-close" onclick="cmCloseSheet()" aria-label="关闭">×</button></div>' +
      '<div class="cm-field"><label>名称</label><input id="cm-e-name" value="' + esc(entry.name) + '" /></div>' +
      '<div class="cm-grid2"><div class="cm-field"><label>份量</label><input id="cm-e-grams" type="number" inputmode="decimal" value="' + fmt(entry.grams) + '" /></div><div class="cm-field"><label>热量（千卡）</label><input id="cm-e-kcal" type="number" inputmode="decimal" value="' + fmt(entry.kcal) + '" /></div></div>' +
      '<div class="cm-grid3"><div class="cm-field"><label>蛋白 g</label><input id="cm-e-p" type="number" inputmode="decimal" value="' + fmt(entry.p) + '" /></div><div class="cm-field"><label>碳水 g</label><input id="cm-e-c" type="number" inputmode="decimal" value="' + fmt(entry.c) + '" /></div><div class="cm-field"><label>脂肪 g</label><input id="cm-e-f" type="number" inputmode="decimal" value="' + fmt(entry.f) + '" /></div></div>' +
      '<div class="cm-field"><label>餐次</label><div class="cm-presets" id="cm-e-meals">' + MEALS.map(function (m) {
        return '<button class="cm-preset ' + (entry.meal === m.id ? 'on' : '') + '" onclick="cmPickEditMeal(\'' + m.id + '\',this)">' + m.name + '</button>';
      }).join('') + '</div></div>' +
      '<button class="cm-primary" onclick="cmSaveEntry()">保存</button>' +
      '<button class="cm-danger" onclick="cmDeleteEntry()">删掉这一条</button>';
    openSheet(html);
    state.editMeal = entry.meal;
  }

  function pickEditMeal(meal, btn) {
    state.editMeal = meal;
    var box = document.getElementById('cm-e-meals');
    if (box) Array.prototype.forEach.call(box.children, function (b) { b.classList.remove('on'); });
    if (btn) btn.classList.add('on');
  }

  function saveEntry() {
    if (!state.editing) return;
    var name = String((document.getElementById('cm-e-name') || {}).value || '').trim();
    if (!name) { toast('名字不能空'); return; }
    var grams = Math.max(1, num((document.getElementById('cm-e-grams') || {}).value, 1));
    updateEntry(state.editing, {
      name: name,
      grams: grams,
      kcal: round1(Math.max(0, num((document.getElementById('cm-e-kcal') || {}).value, 0))),
      p: round1(Math.max(0, num((document.getElementById('cm-e-p') || {}).value, 0))),
      c: round1(Math.max(0, num((document.getElementById('cm-e-c') || {}).value, 0))),
      f: round1(Math.max(0, num((document.getElementById('cm-e-f') || {}).value, 0))),
      meal: state.editMeal || 'lunch',
      mealName: MEAL_NAME[state.editMeal || 'lunch']
    });
    state.editing = null;
    forceCloseSheet();
    renderAll();
    toast('改好了');
  }

  function deleteEntryAndClose() {
    if (!state.editing) return;
    if (!confirm('删掉这一条记录？')) return;
    deleteEntry(state.editing);
    state.editing = null;
    forceCloseSheet();
    renderAll();
    toast('已删除');
  }

  function openSettings() {
    var p = getProfile();
    var m = macroTargets();
    var html = '<div class="cm-sheet-head"><div class="cm-sheet-title">目标与偏好</div><button class="cm-sheet-close" onclick="cmCloseSheet()" aria-label="关闭">×</button></div>' +
      '<div class="cm-field"><label>每天热量目标</label><input id="cm-set-kcal" type="number" inputmode="numeric" value="' + p.kcal + '" /></div>' +
      '<div class="cm-presets">' + [1200, 1500, 1800, 2200].map(function (k) {
        return '<button class="cm-preset ' + (p.kcal === k ? 'on' : '') + '" onclick="cmSetKcal(' + k + ')">' + k + '</button>';
      }).join('') + '</div>' +
      '<div class="cm-note">按目标自动拆：蛋白质 ' + m.protein + 'g、碳水 ' + m.carbs + 'g、脂肪 ' + m.fat + 'g。蛋白质优先按体重 1.2g/kg 估算；没有体重记录时按热量比例。</div>' +
      '<div class="cm-field"><label>爱吃什么 / 口味</label><textarea id="cm-set-prefs" placeholder="比如：爱吃辣、喜欢米线、下午想喝奶茶">' + esc(p.prefs) + '</textarea></div>' +
      '<div class="cm-field"><label>不吃什么 / 忌口</label><textarea id="cm-set-avoid" placeholder="比如：不吃香菜、乳糖不耐、少油">' + esc(p.avoid) + '</textarea></div>' +
      '<button class="cm-primary" onclick="cmSaveSettings()">保存</button>' +
      '<button class="cm-danger" onclick="cmClearAll()">清空全部饮食记录</button>' +
      '<div class="cm-note">热量和营养是估算值，包装营养表或外卖详情更准。这里只做记录和搭配参考，不替代医生或营养师。</div>';
    openSheet(html);
  }

  function setKcal(k) {
    var input = document.getElementById('cm-set-kcal');
    if (input) input.value = k;
    var box = document.querySelectorAll('#cm-sheet .cm-presets')[0];
    if (box) Array.prototype.forEach.call(box.children, function (b) {
      b.classList.toggle('on', b.textContent === String(k));
    });
  }

  function saveSettings() {
    var kcal = Math.max(800, Math.min(4000, num((document.getElementById('cm-set-kcal') || {}).value, 1600)));
    var prefs = String((document.getElementById('cm-set-prefs') || {}).value || '').trim();
    var avoid = String((document.getElementById('cm-set-avoid') || {}).value || '').trim();
    saveProfile({ kcal: kcal, prefs: prefs, avoid: avoid });
    forceCloseSheet();
    renderAll();
    toast('目标已保存');
  }

  function clearAll() {
    if (!confirm('清空全部饮食记录、目标和偏好？不能恢复。')) return;
    try {
      localStorage.removeItem(K_LOGS);
      localStorage.removeItem(K_PROFILE);
      localStorage.removeItem(K_RECENT);
    } catch (e) {}
    forceCloseSheet();
    renderAll();
    toast('已清空');
  }

  // ---------- 导出 ----------
  window.renderEatApp = renderAll;
  window.cmSwitchTab = switchTab;
  window.cmPickMeal = pickMeal;
  window.cmGoAdd = goAdd;
  window.cmSearchFood = searchFood;
  window.cmClearSearch = clearSearch;
  window.cmOpenPortion = openPortion;
  window.cmPickPortion = pickPortion;
  window.cmUpdatePortionPreview = updatePortionPreview;
  window.cmAddPortion = addPortion;
  window.cmOpenCustom = openCustom;
  window.cmSaveCustom = saveCustom;
  window.cmEditEntry = editEntry;
  window.cmPickEditMeal = pickEditMeal;
  window.cmSaveEntry = saveEntry;
  window.cmDeleteEntry = deleteEntryAndClose;
  window.cmOpenSettings = openSettings;
  window.cmSetKcal = setKcal;
  window.cmSaveSettings = saveSettings;
  window.cmClearAll = clearAll;
  window.cmCloseSheet = forceCloseSheet;

  // 给聊天里的角色读取饮食摘要（只读，不暴露给其他页面）
  window.getEatSummaryForChar = function () {
    try {
      var t = totalsFor(todayKey());
      var m = macroTargets();
      var p = getProfile();
      var lines = ['【吃了么 · 今天】'];
      lines.push('- 热量：' + Math.round(t.kcal) + ' / ' + m.kcal + ' 千卡');
      lines.push('- 蛋白质：' + Math.round(t.p) + ' / ' + m.protein + 'g，碳水：' + Math.round(t.c) + ' / ' + m.carbs + 'g，脂肪：' + Math.round(t.f) + ' / ' + m.fat + 'g');
      var meals = MEALS.map(function (meal) {
        var list = entriesFor(todayKey()).filter(function (e) { return e.meal === meal.id; });
        return list.length ? meal.name + '：' + list.map(function (e) { return e.name; }).join('、') : '';
      }).filter(Boolean);
      if (meals.length) lines.push('- 吃了：' + meals.join('；'));
      if (p.prefs) lines.push('- 爱吃：' + p.prefs);
      if (p.avoid) lines.push('- 忌口：' + p.avoid);
      return lines.join('\n');
    } catch (e) { return '【吃了么】：读取失败。'; }
  };
})();
