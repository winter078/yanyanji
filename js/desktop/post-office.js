// ==========================================================================
// 时空邮局 · 首版
// 四屏、十年后档案、真实角色与写信代笔已接通；主动来信结算后续接。
// ==========================================================================
(function () {
  'use strict';

  const KEY = 'momo_post_office_v1';
  const ROOT = document.getElementById('page-post-office');
  if (!ROOT) return;
  if (window.PostOfficeApp && window.PostOfficeApp.__ready) {
    try { window.PostOfficeApp.refresh(); } catch (e) {}
    return;
  }

  const FALLBACK_ROLE = { id: 'po-him', name: '他', short: '他', cls: '', avatar: '' };
  const ROLE_CLASSES = ['', 'is-amber', 'is-rose'];
  let PEOPLE = [];

  const PRESETS = [
    { id: 'always', label: '一直在一起', tone: '你们这十年一直在一起，没有真正分开过。写共同生活里很小、很具体的习惯，不写誓言，不把“还在”写成理所当然的甜。' },
    { id: 'reunion', label: '分开过，又在一起', tone: '你们中间分开过一段，后来又重新在一起。可以提到那段空白，但不要追问原因；语气是回来以后的谨慎和熟悉。' },
    { id: 'tangled', label: '藕断丝连', tone: '你们没有真正在一起，也没有彻底断掉。联系时有时无，话都说一半。语气克制，不要写成圆满，也不要写成怨恨。' },
    { id: 'contact', label: '分开了，偶尔联系', tone: '你们已经分开，只剩偶尔的联系。客气、简短，有一点旧日的熟悉，但不承诺以后。' },
    { id: 'fight', label: '大吵一架后分开', tone: '你们大吵过一架，之后没有再联系。信里可以提到那场争吵，但不道歉、不求和、不解释谁对谁错；语气硬一点，关心藏在具体小事里。' },
    { id: 'fade', label: '没吵架，慢慢走散', tone: '你们没有吵架，只是慢慢不联系了。信里不要责怪任何人，写一些还记得的日常，语气平静，有一点舍不得但不挽留。' },
    { id: 'unknown', label: '还没想好', tone: '你也不确定十年后你们算什么。不要断言还在一起或已经分开，可以写“我不知道后来我们怎么样”，让关系停在模糊处。' }
  ];

  const DEFAULT_INTERVAL = { min: 6, max: 12 };

  const TYPE_META = {
    now: { label: '现在', en: 'NOW', postmark: 'TIME POST' },
    capsule: { label: '时间胶囊', en: 'TIME CAPSULE', postmark: 'TIME POST' },
    future: { label: '十年后', en: 'FROM THE FUTURE', postmark: 'FROM THE FUTURE' }
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function userName() {
    let n = '';
    try { n = (window.appData && window.appData.hero && window.appData.hero.userName) || ''; } catch (e) {}
    if (!n) { try { n = (window.appData && window.appData.userNickname) || ''; } catch (e) {} }
    if (!n) { try { n = localStorage.getItem('momo_user_nick') || ''; } catch (e) {} }
    n = String(n).trim();
    return (!n || n === 'user') ? '你' : n;
  }

  function shortName(name) {
    const chars = Array.from(String(name || '').trim());
    return chars.length ? chars[0].toUpperCase() : '他';
  }

  function makeRole(c, i) {
    return {
      id: String(c.id || ('po-role-' + i)),
      name: String(c.name || '').trim() || '他',
      short: shortName(c.name),
      avatar: String(c.avatar || ''),
      cls: ROLE_CLASSES[i % ROLE_CLASSES.length]
    };
  }

  function readCharacters() {
    let list = [];
    try {
      if (typeof window.getCharacters === 'function') list = window.getCharacters() || [];
    } catch (e) {}
    if (!Array.isArray(list) || !list.length) {
      try { list = JSON.parse(localStorage.getItem('momo_characters') || '[]'); } catch (e) { list = []; }
    }
    const all = (Array.isArray(list) ? list : []).filter(function (c) {
      return c && String(c.name || '').trim();
    });
    const real = all.filter(function (c) {
      return String(c.tag || '').trim() !== '测试';
    });
    return real.length ? real : all;
  }

  function initPeople() {
    const chars = readCharacters();
    let activeId = '';
    try { activeId = localStorage.getItem('momo_active_char') || ''; } catch (e) {}
    const active = chars.filter(function (c) { return c.id === activeId; })[0] || null;
    const ordered = active ? [active].concat(chars.filter(function (c) { return c.id !== active.id; })) : chars;
    PEOPLE = ordered.slice(0, 3).map(makeRole);
    if (!PEOPLE.length) PEOPLE = [FALLBACK_ROLE];
    if (!PEOPLE.some(function (p) { return p.id === composeRole; })) composeRole = PEOPLE[0].id;
  }

  function roleOf(id) {
    const hit = PEOPLE.filter(function (p) { return p.id === id; })[0];
    if (hit) return hit;
    let c = null;
    try {
      if (typeof window.findCharacterById === 'function') c = window.findCharacterById(id);
    } catch (e) {}
    if (c && String(c.name || '').trim()) return makeRole(c, 0);
    return FALLBACK_ROLE;
  }

  function withUserName(text) {
    return String(text == null ? '' : text).split('小满').join(userName());
  }

  function presetTone(id) {
    const p = PRESETS.filter(function (x) { return x.id === id; })[0];
    return p ? p.tone : PRESETS[PRESETS.length - 1].tone;
  }

  function characterProfile(id) {
    let c = null;
    try {
      if (typeof window.findCharacterById === 'function') c = window.findCharacterById(id);
    } catch (e) {}
    if (!c || !String(c.name || '').trim()) return '';
    const text = String(c.prompt || c.intro || c.persona || '').replace(/\s+/g, ' ').trim();
    return text ? text.slice(0, 700) : '';
  }

  function resolvePostRoute() {
    const s = (data && data.settings) || {};
    const routeModel = String(s.routeModel || '').trim();
    let preset = null;
    try {
      if (s.routePresetId && window.ApiPresets) {
        const list = window.ApiPresets.list() || [];
        preset = list.filter(function (x) { return x && x.id === s.routePresetId; })[0] || null;
      }
      if (!preset && window.ApiPresets) preset = window.ApiPresets.active();
    } catch (e) {}
    if (preset && String(preset.baseUrl || '').trim()) {
      return {
        presetId: preset.id || '',
        name: String(preset.name || '来信线路'),
        baseUrl: String(preset.baseUrl || '').trim(),
        apiKey: String(preset.apiKey || '').trim(),
        model: routeModel || String(preset.defaultModel || 'deepseek-chat')
      };
    }
    const a = window.appData || {};
    return {
      presetId: '',
      name: '聊天线路',
      baseUrl: String(a.apiBase || '').trim(),
      apiKey: String(a.apiKey || '').trim(),
      model: routeModel || String(a.model || 'deepseek-chat')
    };
  }

  function postRouteLabel() {
    if (data.settings.routePresetId) {
      const route = resolvePostRoute();
      return route.name + ' · ' + route.model + (data.settings.routeModel ? '（单独模型）' : '');
    }
    if (data.settings.routeModel) return '跟随当前线路 · ' + data.settings.routeModel;
    return '跟随当前聊天线路';
  }

  function apiReady() {
    const r = resolvePostRoute();
    return !!(r.apiKey && r.baseUrl);
  }

  async function askModel(system, user) {
    const r = resolvePostRoute();
    let base = String(r.baseUrl || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('还没选来信线路');
    if (!base.endsWith('/chat/completions')) base += '/chat/completions';
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 60e3) : 0;
    try {
      const resp = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + r.apiKey },
        body: JSON.stringify({
          model: r.model || 'deepseek-chat',
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
          temperature: 0.82,
          max_tokens: 1000
        }),
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!resp.ok) throw new Error('接口异常 ' + resp.status);
      const json = await resp.json();
      const txt = json && json.choices && json.choices[0] && json.choices[0].message
        ? String(json.choices[0].message.content || '') : '';
      if (!txt.trim()) throw new Error('模型没有返回内容');
      return txt.trim();
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('等太久了，这封没写成');
      throw e;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function parseLetter(txt) {
    let s = String(txt || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const i = s.indexOf('{');
    const j = s.lastIndexOf('}');
    if (i >= 0 && j > i) {
      try {
        const obj = JSON.parse(s.slice(i, j + 1));
        const title = String(obj.title || '').trim();
        let body = obj.body;
        if (Array.isArray(body)) body = body.join('\n');
        body = String(body || '').trim();
        if (title && body) return { title: title.slice(0, 40), body: body };
      } catch (e) {}
    }
    const lines = s.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) return null;
    let title = '';
    let bodyLines = lines;
    if (/^标题[:：]/.test(lines[0])) {
      title = lines[0].replace(/^标题[:：]\s*/, '').trim();
      bodyLines = lines.slice(1);
    }
    if (bodyLines[0] && /^正文[:：]/.test(bodyLines[0])) bodyLines = bodyLines.slice(1);
    const body = bodyLines.join('\n').trim();
    if (!body) return null;
    return { title: (title || body.split(/\n/)[0].replace(/[。！？!?].*$/, '').slice(0, 18) || '一封没有标题的信').slice(0, 40), body: body };
  }

  function buildComposePrompt(role) {
    const type = composeType;
    const name = userName();
    const canon = data.canon || null;
    const draft = {
      title: ($('#po-compose-title') || {}).value || '',
      body: ($('#po-compose-body') || {}).value || ''
    };
    let when = '';
    let relation = '';
    if (type === 'future') {
      when = '写信时间是 2036 年 12 月 17 日。你是十年后的' + role.name + '，收信人是十年后的' + name + '。';
      relation = '十年后的关系底色：' + presetLabel(canon.preset) + '\n底色写法：' + presetTone(canon.preset) +
        (canon.note ? '\n用户补充的这十年：' + canon.note : '');
    } else if (type === 'capsule') {
      const dateEl = $('#po-compose-date');
      const d = dateEl && dateEl.value ? dateEl.value.replace(/-/g, '.') : '2028.12.17';
      when = '写信时间是现在（2026 年 12 月）。你是现在的' + role.name + '，这封信会被封存，到 ' + d + ' 才给' + name + '拆。';
    } else {
      when = '写信时间是现在（2026 年 12 月）。你是现在的' + role.name + '，写给现在的' + name + '。';
    }
    const system = [
      '你要以第一人称写一封中文信，不是聊天回复，也不是助手在解释。',
      '你叫' + role.name + '。' + when,
      '信只停在“时空邮局”里，不进入聊天记录。不要提系统、模型、提示词、AI。',
      '写法：像真的会寄出去的信。开头称呼“' + name + '：”。正文 4 到 7 段，每段一两句，可以有具体的时间、地点、物件和日常细节。',
      '不要写括号动作，不要写“亲爱的”这种套话，不要总结道理，不要劝对方振作。',
      '不要编造用户没有提供的重大事实：结婚、孩子、怀孕、疾病、死亡、移民、第三者。除非用户补充里明确写了。',
      '只输出 JSON，不要代码块，不要多余说明：{"title":"不超过18字的标题","body":"正文，段与段之间用\\n分隔，不要重复署名"}'
    ].join('\n');
    const user = [
      '收信人称呼：' + name,
      relation,
      draft.title || draft.body ? '用户已经写了一点草稿，把它自然接住，不要复述“你的草稿”：\n' + draft.title + '\n' + draft.body : '',
      characterProfile(role.id) ? '这个角色的自述（只取语气，不要照抄）：' + characterProfile(role.id) : '',
      '现在写这封信。'
    ].filter(Boolean).join('\n\n');
    return { system: system, user: user };
  }

  async function generateCompose() {
    const btn = $('#po-generate-compose');
    if (btn && btn.disabled) return;
    if (composeType === 'future' && !data.canon) {
      toast('先定一下十年后的你们');
      openCanon();
      return;
    }
    if (!apiReady()) {
      toast('先给邮局选一条来信线路');
      openApiSheet();
      return;
    }
    const role = roleOf(composeRole);
    const prev = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '代笔中…'; }
    try {
      const prompt = buildComposePrompt(role);
      const txt = await askModel(prompt.system, prompt.user);
      const letter = parseLetter(txt);
      if (!letter) throw new Error('代笔结果读不出来，再试一次');
      const titleEl = $('#po-compose-title');
      const bodyEl = $('#po-compose-body');
      if (titleEl) titleEl.value = letter.title;
      if (bodyEl) bodyEl.value = letter.body;
      toast('代笔好了，你看一遍再寄');
    } catch (e) {
      toast(e && e.message ? e.message : '代笔失败，再试一次');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = prev; }
    }
  }

  function personalizeLetters(list) {
    return list.map(function (l) {
      l.toName = l.type === 'capsule' ? '未来的你' : userName();
      if (l.title) l.title = withUserName(l.title);
      if (Array.isArray(l.body)) l.body = l.body.map(withUserName);
      return l;
    });
  }

  function defaultSettings() {
    return {
      futureEnabled: false,
      auto: false,
      intervalMinH: DEFAULT_INTERVAL.min,
      intervalMaxH: DEFAULT_INTERVAL.max,
      routePresetId: '',
      routeModel: '',
      quiet: true,
      special: true
    };
  }

  function normalizeSettings(raw) {
    const src = Object.assign({}, raw || {});
    if (!isFinite(Number(src.intervalMinH)) || Number(src.intervalMinH) <= 0) {
      const legacy = src.rate === 'low' ? [24, 48] : src.rate === 'high' ? [3, 6] : DEFAULT_INTERVAL;
      src.intervalMinH = legacy[0];
      src.intervalMaxH = legacy[1];
    }
    const out = Object.assign(defaultSettings(), src);
    out.intervalMinH = Math.max(1, Math.min(72, Math.round(Number(out.intervalMinH) || DEFAULT_INTERVAL.min)));
    out.intervalMaxH = Math.max(out.intervalMinH, Math.min(72, Math.round(Number(out.intervalMaxH) || out.intervalMinH)));
    out.routePresetId = String(out.routePresetId || '');
    out.routeModel = String(out.routeModel || '');
    delete out.rate;
    return out;
  }

  function defaultData() {
    return {
      v: 2,
      letters: [],
      canon: null,
      settings: defaultSettings(),
      stats: { lastAutoAt: 0, nextAutoAt: 0, lastManualAt: 0, gapFor: '', nightRollFor: '', anniversaryKey: '', specialRetryAt: 0, specialPending: null }
    };
  }

  let data = null;
  let view = 'cover';
  let inboxTab = 'now';
  let currentLetter = null;
  let composeRole = '';
  let composeType = 'now';
  let canonDraft = null;
  let toastTimer = 0;
  let bubbleTimer = 0;
  let autoTimer = 0;
  let autoBusy = false;
  let autoRouteToastAt = 0;

  function migrateLegacy(parsed) {
    if (!parsed || Number(parsed.v) >= 2) return parsed;
    const oldRoles = { shen: 0, alan: 1, azhou: 2 };
    parsed.letters.forEach(function (l) {
      if (Object.prototype.hasOwnProperty.call(oldRoles, l.from)) {
        const idx = Math.min(oldRoles[l.from], PEOPLE.length - 1);
        l.from = PEOPLE[idx].id;
      }
      if (l.toName === '小满') l.toName = userName();
      if (l.title) l.title = withUserName(l.title);
      if (Array.isArray(l.body)) l.body = l.body.map(withUserName);
    });
    parsed.v = 2;
    return parsed;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaultData();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.letters)) return defaultData();
      parsed.canon = parsed.canon || null;
      parsed.settings = normalizeSettings(parsed.settings);
      parsed.stats = Object.assign({ lastAutoAt: 0, nextAutoAt: 0, lastManualAt: 0, gapFor: '', nightRollFor: '', anniversaryKey: '', specialRetryAt: 0, specialPending: null }, parsed.stats || {});
      return migrateLegacy(parsed);
    } catch (e) {
      return defaultData();
    }
  }

  initPeople();
  data = load();
  save();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }

  function $(sel) { return ROOT.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(ROOT.querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function presetLabel(id) {
    const p = PRESETS.filter(function (x) { return x.id === id; })[0];
    return p ? p.label : '还没想好';
  }

  function fmtDate(value) {
    if (!value) return '';
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value).replace(/-/g, '.');
    const p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate());
  }

  function today() {
    const d = new Date();
    const p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function isUnread(l) { return l.status === 'unread'; }
  function isSealed(l) { return l.status === 'sealed'; }

  function lettersFor(tab) {
    return data.letters.filter(function (l) {
      if (tab === 'now') return l.type === 'now';
      return l.type === 'future' || l.type === 'capsule';
    });
  }

  function unreadFor(tab) {
    return lettersFor(tab).filter(isUnread).length;
  }

  function renderPeople() {
    const host = $('#po-people');
    if (!host) return;
    host.innerHTML = PEOPLE.map(function (r) {
      const active = r.id === composeRole;
      const avatar = r.avatar
        ? '<img class="po-avatar is-photo ' + r.cls + '" src="' + esc(r.avatar) + '" alt="">'
        : '<span class="po-avatar ' + r.cls + '">' + esc(r.short) + '</span>';
      return '<button class="po-person' + (active ? ' is-active' : '') + '" data-po="pick-role" data-role="' + esc(r.id) + '">' +
        avatar +
        '<span>' + esc(r.name) + '</span>' +
      '</button>';
    }).join('') + '<span class="po-mail-bubble" id="po-mail-bubble" hidden></span>';
  }

  function positionMailBubble(host, bubble, person) {
    if (!host || !bubble || !person) return;
    const av = person.querySelector('.po-avatar');
    if (!av) return;
    const hostW = host.clientWidth;
    const center = av.offsetLeft + av.offsetWidth / 2;
    const bw = bubble.offsetWidth;
    let left = center - bw / 2;
    if (left < 0) left = 0;
    if (left + bw > hostW) left = Math.max(0, hostW - bw);
    const tail = Math.max(8, Math.min(bw - 16, center - left - 4));
    bubble.style.right = 'auto';
    bubble.style.transform = 'none';
    bubble.style.left = left + 'px';
    bubble.style.setProperty('--po-tail', tail + 'px');
  }

  function renderCover() {
    const badge = $('#po-cover-unread');
    const count = unreadFor('now') + unreadFor('future');
    if (badge) {
      badge.textContent = String(count);
      badge.hidden = !count;
    }
    const futureBadge = $('#po-cover-future-dot');
    if (futureBadge) futureBadge.hidden = !unreadFor('future');

    const nowLetters = lettersFor('now');
    const futureLetters = lettersFor('future');
    const latest = nowLetters[0] || futureLetters[0] || null;
    const people = $('#po-people');
    const bubble = $('#po-mail-bubble');
    if (bubble) {
      if (latest) {
        const role = roleOf(latest.from);
        const date = latest.letterDate || '';
        const dateKey = date.replace(/\./g, '-');
        const hhmm = latest.type === 'future' ? '' : (latest.deliverAt || '').slice(11, 16);
        const when = latest.type === 'future'
          ? date
          : ((dateKey === today()) ? '今天' : date) + (hhmm ? ' ' + hhmm : '');
        const verb = latest.type === 'future'
          ? ' 寄来一封'
          : (latest.status === 'sealed' ? ' 封了一封' : ' 寄了一封');
        bubble.textContent = role.name + ' · ' + when + verb;
        bubble.hidden = false;
        if (people) {
          const persons = Array.prototype.slice.call(people.querySelectorAll('.po-person'));
          const person = persons.filter(function (p) { return p.getAttribute('data-role') === latest.from; })[0] || persons[0];
          positionMailBubble(people, bubble, person);
          clearTimeout(bubbleTimer);
          bubbleTimer = setTimeout(function () { positionMailBubble(people, bubble, person); }, 160);
        }
      } else {
        bubble.hidden = true;
      }
    }

    const nowNote = $('#po-cover-now-note');
    if (nowNote) {
      nowNote.textContent = nowLetters.length
        ? (nowLetters[0].status === 'unread' ? '新到 · ' + nowLetters[0].title : '最近 · ' + nowLetters[0].title)
        : '还没有信';
    }
    const futureNote = $('#po-cover-future-note');
    if (futureNote) {
      const sealed = futureLetters.filter(isSealed).sort(function (a, b) {
        return String(a.deliverAt || '').localeCompare(String(b.deliverAt || ''));
      })[0];
      futureNote.textContent = sealed
        ? '下一封 · ' + (sealed.deliverAt || '').slice(0, 10).replace(/-/g, '.')
        : (futureLetters.length ? '都拆完了' : '还没有信');
    }
  }

  function renderInbox() {
    const nowBtn = $('#po-tab-now');
    const futureBtn = $('#po-tab-future');
    if (nowBtn) {
      nowBtn.classList.toggle('is-on', inboxTab === 'now');
      nowBtn.innerHTML = '<b>NOW</b> 现在 · ' + lettersFor('now').length + ' 封';
    }
    if (futureBtn) {
      futureBtn.classList.toggle('is-on', inboxTab === 'future');
      futureBtn.innerHTML = '<b>FUTURE</b> 未来 · ' + lettersFor('future').length + ' 封';
    }

    const list = $('#po-letter-list');
    if (!list) return;
    const items = lettersFor(inboxTab);
    const note = $('#po-inbox-note');
    if (note) {
      note.innerHTML = inboxTab === 'now'
        ? '<span>信只停在这里，不进聊天记录。</span><span>' + items.length + ' 封</span>'
        : '<span>十年后的信是副线，聊天里的他还是现在的他。</span><span>' + items.length + ' 封</span>';
    }

    renderArrivalCard();

    if (!items.length) {
      list.innerHTML = '<div class="po-empty"><b>' +
        (inboxTab === 'now' ? '邮袋是空的' : '未来还没有来信') +
        '</b>' + (inboxTab === 'now' ? '等他写一封，或者你自己先寄一封。' : '打开「十年后的信」后，这里才会慢慢有信。') +
        '</div>';
      return;
    }

    list.innerHTML = items.map(function (l, i) {
      const sealed = isSealed(l);
      const unread = isUnread(l);
      const no = '0' + (i + 1);
      return '<button class="po-envelope-card" data-po="open-letter" data-id="' + esc(l.id) + '">' +
        '<div class="po-env-top"><span class="po-env-no">' + no + ' · ' + TYPE_META[l.type].en + '</span><span>' + esc(l.letterDate) + '</span></div>' +
        '<div class="po-env-title">' + (unread ? '<span class="po-unread"></span>' : '') + esc(l.title) + '</div>' +
        '<div class="po-env-sub">TO ' + esc(l.toName || '你') + ' · ' + TYPE_META[l.type].label + '</div>' +
        (sealed ? '<span class="po-env-sealed">封存至 ' + esc(l.deliverAt ? fmtDate(l.deliverAt) : l.letterDate) + '</span>' : '') +
      '</button>';
    }).join('');
  }

  function renderArrivalCard() {
    const host = $('#po-arrival');
    if (!host) return;
    const on = data.settings.futureEnabled;
    const auto = data.settings.auto;
    const rate = intervalConfig();
    host.innerHTML =
      '<div class="po-arrival-kicker">TIME POST · 邮差说明</div>' +
      '<p>邮差会按你设的间隔自己寄信：每 ' + esc(rate.min) + '–' + esc(rate.max) + ' 小时一封' + (data.settings.quiet ? '，23:00–08:00 不寄' : '') + '。' +
        (data.settings.special ? '特别来信会在两天没聊、深夜长聊后和纪念日自己来。' : '特别来信已关闭。') +
        '手动「收一封」不受限制。每封信都由' + (data.settings.routePresetId ? '邮局单独选的线路' : '当前聊天线路') + '按角色现写；接口没配好或失败就不寄，不会拿内置文案凑数。</p>' +
      '<div class="po-switch-row">' +
        '<div><strong>主动来信</strong><small>' + (auto ? '已打开 · 角色会自己寄信' : '关闭中 · 只收手动那一封') + '</small></div>' +
        '<button class="po-switch' + (auto ? ' is-on' : '') + '" data-po="toggle-auto" aria-pressed="' + (auto ? 'true' : 'false') + '"><i></i></button>' +
      '</div>' +
      '<div class="po-switch-row">' +
        '<div><strong>接收十年后的信</strong><small>' + (on ? '已打开 · 信里可能夹一封 2036 的' : '关闭中 · 只收现在的信') + '</small></div>' +
        '<button class="po-switch' + (on ? ' is-on' : '') + '" data-po="toggle-future" aria-pressed="' + (on ? 'true' : 'false') + '"><i></i></button>' +
      '</div>';
  }

  function renderLetter() {
    const host = $('#po-reader');
    if (!host || !currentLetter) return;
    const l = currentLetter;
    const r = roleOf(l.from);
    const sealed = isSealed(l);
    const stamp = l.status === 'peeked' ? '<div class="po-paper-stamp">提前拆封</div>' : '';

    host.innerHTML =
      '<div class="po-paper">' +
        '<div class="po-postmark"><b>TIME POST</b><span>' + esc(l.letterDate) + '</span></div>' +
        '<div class="po-from">' + (l.type === 'future' ? 'FROM THE FUTURE' : 'FROM THE PRESENT') + '</div>' +
        '<div class="po-letter-date">' + esc(l.letterDate) + '</div>' +
        '<h1 class="po-letter-title">' + esc(l.title) + '</h1>' +
        (sealed
          ? '<div class="po-sealed-note"><b>还没到拆的日子</b><span>原定 ' + esc(l.deliverAt ? fmtDate(l.deliverAt) : l.letterDate) + ' 拆</span><button class="po-peek-btn" data-po="peek-letter">提前拆封</button></div>'
          : '<div class="po-letter-body">' + l.body.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
            '<div class="po-letter-sign">' + esc(r.name) + '<br>' + esc(l.letterDate) + '</div>') +
        stamp +
      '</div>';

    const actionHost = $('#po-reader-actions');
    if (actionHost) {
      actionHost.innerHTML =
        '<button class="is-primary" data-po="reply">再写一封</button>' +
        '<button data-po="to-inbox">收进抽屉</button>' +
        '<button class="is-danger" data-po="delete-letter">删除</button>';
    }
  }

  function renderCompose() {
    if (!PEOPLE.some(function (p) { return p.id === composeRole; })) composeRole = PEOPLE[0].id;
    const roleHost = $('#po-compose-role');
    if (roleHost) {
      roleHost.innerHTML = PEOPLE.map(function (r) {
        return '<button class="po-role-chip' + (r.id === composeRole ? ' is-on' : '') + '" data-po="compose-role" data-role="' + esc(r.id) + '">' + esc(r.name) + '</button>';
      }).join('');
    }
    const typeHost = $('#po-compose-type');
    if (typeHost) {
      typeHost.innerHTML = ['now', 'capsule', 'future'].map(function (id) {
        return '<button class="po-type-chip' + (id === composeType ? ' is-on' : '') + '" data-po="compose-type" data-type="' + id + '">' +
          '<b>' + TYPE_META[id].label + '</b>' + (id === 'now' ? '现在的他写给现在的你' : id === 'capsule' ? '现在的他写给以后的你' : '2036 年的他写给你') +
        '</button>';
      }).join('');
    }
    const dateRow = $('#po-compose-date-row');
    if (dateRow) {
      const show = composeType === 'capsule';
      dateRow.hidden = !show;
      const input = $('#po-compose-date');
      if (input && show && !input.value) input.value = '2028-12-17';
    }
    const canonRow = $('#po-compose-canon');
    if (canonRow) {
      const isFuture = composeType === 'future';
      canonRow.hidden = !isFuture;
      const label = $('#po-compose-canon-label');
      if (label && isFuture) label.textContent = data.canon ? presetLabel(data.canon.preset) : '还没定';
      const edit = canonRow.querySelector('button');
      if (edit) edit.textContent = data.canon ? '修改' : '去定';
    }
    const genBtn = $('#po-generate-compose');
    if (genBtn && !genBtn.disabled) genBtn.textContent = composeType === 'future' ? '按档案代笔' : '让角色代笔';
  }

  function renderCanon() {
    const host = $('#po-canon-options');
    if (!host) return;
    const selected = canonDraft && canonDraft.preset ? canonDraft.preset : '';
    host.innerHTML = PRESETS.map(function (p) {
      return '<button class="po-canon-chip' + (p.id === selected ? ' is-on' : '') + '" data-po="canon-preset" data-id="' + p.id + '">' + esc(p.label) + '</button>';
    }).join('');
    const note = $('#po-canon-note');
    if (note) note.value = canonDraft && canonDraft.note ? canonDraft.note : '';
  }

  function renderSettings() {
    const on = data.settings.futureEnabled;
    const futureSwitch = $('#po-settings-future');
    if (futureSwitch) {
      futureSwitch.classList.toggle('is-on', on);
      futureSwitch.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    const autoSwitch = $('#po-settings-auto');
    if (autoSwitch) {
      autoSwitch.classList.toggle('is-on', data.settings.auto);
      autoSwitch.setAttribute('aria-pressed', data.settings.auto ? 'true' : 'false');
    }
    const quietSwitch = $('#po-settings-quiet');
    if (quietSwitch) {
      quietSwitch.classList.toggle('is-on', data.settings.quiet);
      quietSwitch.setAttribute('aria-pressed', data.settings.quiet ? 'true' : 'false');
    }
    const specialSwitch = $('#po-settings-special');
    if (specialSwitch) {
      specialSwitch.classList.toggle('is-on', data.settings.special);
      specialSwitch.setAttribute('aria-pressed', data.settings.special ? 'true' : 'false');
    }
    const minEl = $('#po-interval-min');
    const maxEl = $('#po-interval-max');
    if (minEl) minEl.value = String(data.settings.intervalMinH);
    if (maxEl) maxEl.value = String(data.settings.intervalMaxH);
    const intervalDesc = $('#po-interval-desc');
    if (intervalDesc) intervalDesc.textContent = '每 ' + data.settings.intervalMinH + ' 到 ' + data.settings.intervalMaxH + ' 小时来一封';
    const apiSummary = $('#po-api-summary');
    if (apiSummary) apiSummary.textContent = postRouteLabel();
    const canonHost = $('#po-canon-summary');
    if (canonHost) {
      const c = data.canon;
      canonHost.innerHTML = c
        ? '<b>十年后的你们：' + esc(presetLabel(c.preset)) + '</b><br>' + esc(c.note || '没有补充。') + '<button data-po="open-canon">修改十年后档案</button>'
        : '<b>十年后的你们：还没定</b><br>打开十年后的信时，会先让你选一个关系预设。<button data-po="open-canon">现在去定</button>';
    }
  }

  function showView(next) {
    view = next;
    $$('.po-screen').forEach(function (screen) {
      screen.classList.toggle('is-active', screen.getAttribute('data-po-screen') === next);
    });
    if (next === 'cover') renderCover();
    if (next === 'inbox') renderInbox();
    if (next === 'compose') renderCompose();
    if (next === 'settings') renderSettings();
  }

  function openLetter(id) {
    const l = data.letters.filter(function (x) { return x.id === id; })[0];
    if (!l) return;
    currentLetter = l;
    if (l.status === 'unread') {
      l.status = 'read';
      save();
      renderCover();
      renderInbox();
    }
    renderLetter();
    showView('letter');
  }

  function openCompose(mode) {
    composeType = mode === 'future' ? 'future' : mode === 'capsule' ? 'capsule' : 'now';
    composeRole = currentLetter ? currentLetter.from : (composeRole || PEOPLE[0].id);
    const title = $('#po-compose-title');
    const body = $('#po-compose-body');
    if (title) title.value = '';
    if (body) body.value = '';
    renderCompose();
    showView('compose');
  }

  function openCanon() {
    closeSheets();
    canonDraft = data.canon ? clone(data.canon) : { preset: '', note: '' };
    renderCanon();
    const sheet = $('#po-canon-sheet');
    if (sheet) sheet.hidden = false;
  }

  function closeSheets() {
    $$('.po-sheet').forEach(function (s) { s.hidden = true; });
  }

  function toast(msg) {
    const el = $('#po-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2200);
  }

  function saveCanon() {
    if (!canonDraft || !canonDraft.preset) {
      toast('先选一个关系预设');
      return;
    }
    const note = $('#po-canon-note');
    data.canon = { preset: canonDraft.preset, note: note ? note.value.trim() : '', updatedAt: new Date().toISOString() };
    data.settings.futureEnabled = true;
    save();
    closeSheets();
    renderSettings();
    renderArrivalCard();
    renderCover();
    if (view === 'compose') renderCompose();
    toast('已记下。下一封未来来信会按这个写');
  }

  function apiRouteCandidates() {
    try {
      if (window.ApiPresets && typeof window.ApiPresets.list === 'function') {
        return window.ApiPresets.list() || [];
      }
    } catch (e) {}
    return [];
  }

  function fillApiSheet() {
    const sel = $('#po-api-preset');
    const list = apiRouteCandidates();
    if (sel) {
      sel.innerHTML = '<option value="">跟随当前聊天线路</option>' + list.map(function (p) {
        return '<option value="' + esc(p.id) + '">' + esc(p.name || '未命名线路') + (p.defaultModel ? ' · ' + esc(p.defaultModel) : '') + '</option>';
      }).join('');
      sel.value = data.settings.routePresetId || '';
    }
    const model = $('#po-api-model');
    if (model) model.value = data.settings.routeModel || '';
    renderApiStatus();
  }

  function renderApiStatus() {
    const host = $('#po-api-status');
    if (!host) return;
    const sel = $('#po-api-preset');
    const modelEl = $('#po-api-model');
    const presetId = sel ? sel.value : '';
    const override = modelEl ? modelEl.value.trim() : '';
    const list = apiRouteCandidates();
    const preset = presetId ? list.filter(function (x) { return x && x.id === presetId; })[0] : null;
    const active = !preset && window.ApiPresets && window.ApiPresets.active ? window.ApiPresets.active() : null;
    const chosen = preset || active;
    if (!chosen) {
      host.innerHTML = '<b>还没有可用的线路</b><br>先到「设置 · API 线路」加一条，再回来选。';
      return;
    }
    const effectiveModel = override || chosen.defaultModel || 'deepseek-chat';
    const ready = !!(String(chosen.baseUrl || '').trim() && String(chosen.apiKey || '').trim());
    host.innerHTML = '<b>' + esc(chosen.name || '当前线路') + ' · ' + esc(effectiveModel) + '</b><br>' +
      (ready ? '这条线路可以用。每封信会按这里的模型单独计费。' : '这条线路还缺地址或 Key，先到 API 线路里补上，不然不会寄信。');
  }

  function openApiSheet() {
    closeSheets();
    fillApiSheet();
    const sheet = $('#po-api-sheet');
    if (sheet) sheet.hidden = false;
  }

  function saveApiRoute() {
    const sel = $('#po-api-preset');
    const model = $('#po-api-model');
    data.settings.routePresetId = sel ? sel.value : '';
    data.settings.routeModel = model ? model.value.trim() : '';
    save();
    closeSheets();
    renderSettings();
    renderArrivalCard();
    scheduleNextAuto(Date.now());
    if (!apiReady()) {
      toast('线路还缺地址或 Key，先去补上');
      return;
    }
    toast('邮局线路已保存');
  }

  function saveInterval() {
    const minEl = $('#po-interval-min');
    const maxEl = $('#po-interval-max');
    const min = Math.max(1, Math.min(72, Math.round(Number(minEl && minEl.value) || DEFAULT_INTERVAL.min)));
    let max = Math.max(1, Math.min(72, Math.round(Number(maxEl && maxEl.value) || min)));
    if (max < min) max = min;
    data.settings.intervalMinH = min;
    data.settings.intervalMaxH = max;
    save();
    renderSettings();
    renderArrivalCard();
    scheduleNextAuto(Date.now());
    toast('以后每 ' + min + ' 到 ' + max + ' 小时来一封');
  }

  function toggleAuto() {
    if (!data.settings.auto && !apiReady()) {
      openApiSheet();
      toast('先选一条能用的来信线路');
      return;
    }
    data.settings.auto = !data.settings.auto;
    if (data.settings.auto) scheduleNextAuto(Date.now());
    save();
    renderArrivalCard();
    renderSettings();
    toast(data.settings.auto ? '主动来信已打开' : '主动来信已关闭');
  }

  function toggleQuiet() {
    data.settings.quiet = !data.settings.quiet;
    save();
    renderArrivalCard();
    renderSettings();
    toast(data.settings.quiet ? '23:00–08:00 不寄信' : '免打扰已关闭');
  }

  function toggleSpecial() {
    data.settings.special = !data.settings.special;
    save();
    renderArrivalCard();
    renderSettings();
    toast(data.settings.special ? '特别来信已打开' : '特别来信已关闭');
  }

  function toggleFuture() {
    if (data.settings.futureEnabled) {
      data.settings.futureEnabled = false;
      save();
      renderArrivalCard();
      renderSettings();
      toast('已关闭十年后的信');
      return;
    }
    if (!data.canon) {
      openCanon();
      return;
    }
    data.settings.futureEnabled = true;
    save();
    renderArrivalCard();
    renderSettings();
    toast('已打开十年后的信');
  }

  function intervalConfig() {
    const min = Math.max(1, Math.min(72, Number(data.settings.intervalMinH) || DEFAULT_INTERVAL.min));
    const max = Math.max(min, Math.min(72, Number(data.settings.intervalMaxH) || min));
    return { min: min, max: max };
  }

  function quietNow() {
    if (!data.settings.quiet) return false;
    const h = new Date().getHours();
    return h >= 23 || h < 8;
  }

  function startOfDay(ms) {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function dayKey(ms) {
    const d = new Date(ms);
    const p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function atHourToday(hour) {
    const d = new Date();
    d.setHours(hour, 0, 0, 0);
    return d.getTime();
  }

  function messageMs(m, nowMs) {
    if (!m) return 0;
    const raw = Number(m.timestamp || m.ts || m.at || m.createdAt || 0);
    let ms = 0;
    if (isFinite(raw) && raw > 0) ms = raw > 1e12 ? raw : raw > 1e9 ? raw * 1000 : raw;
    if (!ms) {
      const hit = /^(\d{1,2}):(\d{2})/.exec(String(m.time || ''));
      if (hit) {
        const d = new Date(nowMs);
        d.setHours(Number(hit[1]), Number(hit[2]), 0, 0);
        if (d.getTime() > nowMs + 2 * 3600e3) d.setDate(d.getDate() - 1);
        ms = d.getTime();
      }
    }
    return ms > 0 && ms <= nowMs + 5 * 60e3 ? ms : 0;
  }

  function readChatHistory() {
    const id = PEOPLE[0] ? PEOPLE[0].id : '';
    if (!id) return [];
    try {
      if (typeof window.getChatHistoryForChar === 'function') {
        const list = window.getChatHistoryForChar(id);
        if (Array.isArray(list)) return list;
      }
    } catch (e) {}
    try {
      const map = JSON.parse(localStorage.getItem('momo_chat_histories') || '{}');
      if (map && Array.isArray(map[id])) return map[id];
      const owner = localStorage.getItem('momo_chat_history_owner') || '';
      if (!owner || owner === id) {
        const mirror = JSON.parse(localStorage.getItem('momo_chat_history') || '[]');
        if (Array.isArray(mirror)) return mirror;
      }
    } catch (e) {}
    return [];
  }

  function lastUserMessageAt() {
    const list = readChatHistory();
    const nowMs = Date.now();
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i];
      if (!m || m.role !== 'user') continue;
      const ms = messageMs(m, nowMs);
      if (ms) return ms;
    }
    return 0;
  }

  function lateNightUserCount() {
    const list = readChatHistory();
    const nowMs = Date.now();
    const todayStart = startOfDay(nowMs);
    const from = todayStart - 2 * 3600e3;
    const to = todayStart + 3 * 3600e3;
    let n = 0;
    list.forEach(function (m) {
      if (!m || m.role !== 'user') return;
      const ms = messageMs(m, nowMs);
      if (ms >= from && ms < to) n += 1;
    });
    return n;
  }

  function specialCountToday() {
    return data.letters.filter(function (l) {
      return l.special && l.arrivedAt && dayKey(l.arrivedAt) === dayKey(Date.now());
    }).length;
  }

  function anniversaryInfo() {
    const now = new Date();
    const md = (now.getMonth() + 1) + '-' + now.getDate();
    const activeId = PEOPLE[0] ? PEOPLE[0].id : '';
    let start = null;
    try {
      const store = JSON.parse(localStorage.getItem('momo_intimate_spaces_v1') || '{}');
      const spaces = store && Array.isArray(store.spaces) ? store.spaces : [];
      const space = spaces.filter(function (s) { return s && s.charId === activeId; })[0];
      if (space && space.startDate) start = String(space.startDate);
    } catch (e) {}
    let source = 'intimate';
    if (!start) {
      try {
        const items = JSON.parse(localStorage.getItem('momo_days_matter_data') || '[]');
        const pinned = Array.isArray(items) ? items.filter(function (x) { return x && x.isPinned && x.date; })[0] : null;
        if (pinned) {
          start = String(pinned.date);
          source = 'days';
          if (!pinned.title) start = '';
        }
        if (start) {
          const p = String(pinned.title || '').trim();
          if (!p) start = '';
        }
      } catch (e2) {}
    }
    if (!start) return null;
    const d = new Date(start.length === 10 ? start + 'T00:00:00' : start);
    if (isNaN(d.getTime())) return null;
    if ((d.getMonth() + 1) + '-' + d.getDate() !== md) return null;
    const years = now.getFullYear() - d.getFullYear();
    if (years < 1) return null;
    let label = '开始的那天';
    if (source === 'days') {
      try {
        const items = JSON.parse(localStorage.getItem('momo_days_matter_data') || '[]');
        const hit = items.filter(function (x) { return x && x.date === start; })[0];
        label = hit && hit.title ? String(hit.title) : '这一天';
      } catch (e3) { label = '这一天'; }
    }
    return { key: 'anniv:' + now.getFullYear() + ':' + md, years: years, label: label };
  }

  function clockLabel(ms) {
    const d = new Date(ms || Date.now());
    const w = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    const p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + w + ' ' +
      p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function chatSnippet(limit) {
    const list = readChatHistory();
    const role = PEOPLE[0] || FALLBACK_ROLE;
    const rows = [];
    for (let i = list.length - 1; i >= 0 && rows.length < (limit || 10); i--) {
      const m = list[i];
      if (!m) continue;
      if (m.role !== 'user' && m.role !== 'assistant' && m.role !== 'ai' && m.role !== 'character') continue;
      const text = String(m.content || m.text || m.message || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const who = m.role === 'user' ? userName() : role.name;
      rows.unshift(who + '：' + text.slice(0, 90));
    }
    return rows.join('\n');
  }

  function specialReason(kind, info) {
    if (kind === 'gap') return '你已经两天没有收到她的消息。不要催她，也不要质问她去了哪里；写这两天你注意到的小事、你记得她的习惯，以及一点不声张的担心。';
    if (kind === 'night') return '昨晚你们聊到很晚。今天写一封，不要复盘昨晚聊了什么，只写你对她今天状态的惦记，以及一个具体的、很小的照顾。';
    if (kind === 'anniv') return '今天是「' + (info && info.label ? info.label : '开始的那天') + '」第 ' + (info && info.years ? info.years : 1) + ' 年。不要写誓言，也不要写盛大的庆祝；只写一个你记得的细节和今天打算怎么过。';
    return '';
  }

  function buildArrivalPrompt(type, special, info) {
    const role = PEOPLE[0] || FALLBACK_ROLE;
    const name = userName();
    const canon = data.canon || null;
    let when = '';
    let instruction = '';
    if (type === 'future') {
      when = '你现在身处 2036 年 12 月 17 日。你是十年后的' + role.name + '，写信给十年后的' + name + '。';
      instruction = '十年后的关系底色：' + presetLabel(canon && canon.preset ? canon.preset : 'unknown') + '\n' +
        '底色写法：' + presetTone(canon && canon.preset ? canon.preset : 'unknown') +
        (canon && canon.note ? '\n这十年里发生的事：' + canon.note : '');
    } else if (type === 'capsule') {
      const deliver = addYearDate(today());
      when = '现在是 ' + clockLabel() + '。你是现在的' + role.name + '，这封信会被封存，到 ' + deliver.replace(/-/g, '.') + ' 才给' + name + '拆。';
      instruction = '信里可以猜一猜一年后的事，但不要替未来下结论，也不要写成预言。';
    } else {
      when = '现在是 ' + clockLabel() + '。你是现在的' + role.name + '，写信给现在的' + name + '。';
      instruction = specialReason(special, info) || '由头可以是今天的一个具体瞬间、一件小事、一个你突然想起她的时刻。不要每次都写天气。';
    }
    const system = [
      '你要以第一人称写一封中文私人信，不是聊天回复，也不是助手在解释。',
      '你叫' + role.name + '。' + when,
      '信只停在「时空邮局」里，不进入聊天记录。不要提系统、模型、提示词、AI、生成。',
      '写法：开头称呼“' + name + '：”。正文 3 到 6 段，每段一两句。要有具体的物件、时间、动作或习惯，不要空泛抒情。',
      '语气必须像这个角色本人：用他平时会说的话、会注意的事。不要写成温柔模板，不要每封都道歉、表白或总结道理。',
      '不要写括号动作，不要用“亲爱的”这种套话，不要劝对方振作，不要替对方安排人生。',
      '不要编造用户没有提供的重大事实：结婚、孩子、怀孕、疾病、死亡、移民、第三者、重大事故。除非补充里明确写了。',
      '只输出 JSON，不要代码块，不要多余说明：{"title":"不超过18字的标题","body":"正文，段与段之间用\\n分隔，不要重复署名"}'
    ].join('\n');
    const user = [
      instruction,
      characterProfile(role.id) ? '这个角色的自述（只取语气和习惯，不要照抄句子）：' + characterProfile(role.id) : '',
      chatSnippet(type === 'future' ? 6 : 12) ? '你们最近的聊天片段（只当语气和近况参考，不要直接复述，也不要写成聊天回信）：\n' + chatSnippet(type === 'future' ? 6 : 12) : '',
      '现在把这封信写出来。'
    ].filter(Boolean).join('\n\n');
    return { system: system, user: user };
  }

  function splitBody(text) {
    return String(text || '').split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean);
  }

  function buildGeneratedLetter(type, source, parsed, special, info) {
    const nowIso = new Date().toISOString();
    const role = PEOPLE[0] || FALLBACK_ROLE;
    const common = {
      id: 'arrival-' + type + '-' + Date.now() + '-' + Math.floor(Math.random() * 999),
      type: type,
      from: role.id,
      title: parsed.title,
      body: splitBody(parsed.body),
      deliverAt: nowIso,
      status: 'unread',
      authoredAt: today(),
      arrivedAt: nowIso,
      source: source
    };
    if (special) common.special = special;
    if (type === 'future') {
      common.toName = userName();
      common.letterDate = '2036.12.17';
      common.authoredAt = '2036-12-17';
      common.canonPreset = data.canon && data.canon.preset ? data.canon.preset : 'unknown';
    } else if (type === 'capsule') {
      common.toName = '未来的你';
      common.letterDate = fmtDate(today());
      common.deliverAt = addYearDate(today()) + 'T09:00:00+08:00';
      common.status = 'sealed';
    } else {
      common.toName = userName();
      common.letterDate = fmtDate(today());
    }
    return common;
  }

  async function deliverArrival(type, source, opts) {
    opts = opts || {};
    if (type === 'future' && !data.canon) throw new Error('先定一下十年后的你们');
    const prompt = buildArrivalPrompt(type, opts.special || '', opts.info || null);
    const txt = await askModel(prompt.system, prompt.user);
    const parsed = parseLetter(txt);
    if (!parsed || !splitBody(parsed.body).length) throw new Error('这封没写完整，等会儿再试');
    const letter = buildGeneratedLetter(type, source, parsed, opts.special || '', opts.info || null);
    data.letters.unshift(letter);
    const nowMs = Date.now();
    if (source === 'auto') {
      data.stats.lastAutoAt = nowMs;
      scheduleNextAuto(nowMs);
      if (opts.special) {
        data.stats.nextAutoAt = Math.max(Number(data.stats.nextAutoAt || 0), nowMs + 2 * 3600e3);
      }
    } else {
      data.stats.lastManualAt = nowMs;
    }
    save();
    renderInbox();
    renderCover();
    if (source === 'auto') {
      if (opts.special === 'gap') toast('两天没见，角色寄了一封');
      else if (opts.special === 'night') toast('昨晚聊太晚，来了一封');
      else if (opts.special === 'anniv') toast('纪念日来信');
      else if (type === 'future') toast('一封从 2036 寄来的信');
      else if (type === 'capsule') toast('封了一封时间胶囊');
    } else {
      if (type === 'future') toast('一封从 2036 寄来的信');
      else if (type === 'capsule') toast('封了一封时间胶囊');
      else toast('邮差送来一封');
    }
    return letter;
  }

  function queueSpecial(kind, info) {
    const nowMs = Date.now();
    const key = kind === 'anniv' ? (info && info.key || 'anniv') : kind === 'gap' ? String(info || '') : dayKey(nowMs);
    data.stats.specialPending = { kind: kind, info: info || null, key: key, day: dayKey(nowMs) };
    save();
  }

  async function tryPendingSpecial() {
    const p = data.stats.specialPending;
    if (!p || !p.kind) return false;
    if (p.day !== dayKey(Date.now())) {
      data.stats.specialPending = null;
      save();
      return false;
    }
    try {
      await deliverArrival('now', 'auto', { special: p.kind, info: p.info });
      if (p.kind === 'gap') data.stats.gapFor = p.key;
      else if (p.kind === 'anniv') data.stats.anniversaryKey = p.key;
      data.stats.specialPending = null;
      data.stats.specialRetryAt = 0;
      save();
      return true;
    } catch (e) {
      data.stats.specialRetryAt = Date.now() + 10 * 60000;
      save();
      return false;
    }
  }

  async function specialTick() {
    if (!data.settings.special) return false;
    const nowMs = Date.now();
    if (data.stats.specialPending && data.stats.specialPending.day === dayKey(nowMs)) {
      if (nowMs < Number(data.stats.specialRetryAt || 0)) return false;
      if (!apiReady()) return false;
      return tryPendingSpecial();
    }
    if (specialCountToday() >= 1) return false;
    if (!apiReady()) return false;
    const ann = anniversaryInfo();
    if (ann && nowMs >= atHourToday(9) && data.stats.anniversaryKey !== ann.key) {
      queueSpecial('anniv', ann);
      return tryPendingSpecial();
    }
    if (nowMs >= atHourToday(8)) {
      const last = lastUserMessageAt();
      if (last) {
        const gapDays = Math.floor((startOfDay(nowMs) - startOfDay(last)) / 86400e3);
        const key = String(last);
        if (gapDays >= 2 && data.stats.gapFor !== key) {
          queueSpecial('gap', key);
          return tryPendingSpecial();
        }
      }
    }
    if (nowMs >= atHourToday(10)) {
      const today = dayKey(nowMs);
      if (data.stats.nightRollFor !== today && lateNightUserCount() >= 5) {
        data.stats.nightRollFor = today;
        save();
        if (Math.random() < 0.45) {
          queueSpecial('night', null);
          return tryPendingSpecial();
        }
      }
    }
    return false;
  }

  function inQuiet(ms) {
    if (!data.settings.quiet) return false;
    const h = new Date(ms).getHours();
    return h >= 23 || h < 8;
  }

  function shiftOutOfQuiet(ms) {
    if (!inQuiet(ms)) return ms;
    const d = new Date(ms);
    if (d.getHours() >= 23) d.setDate(d.getDate() + 1);
    d.setHours(8, Math.floor(Math.random() * 20), 0, 0);
    return d.getTime();
  }

  function scheduleNextAuto(fromMs) {
    const cfg = intervalConfig();
    const base = fromMs || Date.now();
    const gap = cfg.min * 3600e3 + Math.random() * Math.max(0, cfg.max - cfg.min) * 3600e3;
    data.stats.nextAutoAt = Math.floor(shiftOutOfQuiet(base + gap));
    save();
  }

  function scheduleRetry() {
    data.stats.nextAutoAt = Math.floor(shiftOutOfQuiet(Date.now() + (30 + Math.random() * 30) * 60000));
    save();
  }

  function ensureAutoSchedule() {
    if (!data.stats.nextAutoAt || !isFinite(Number(data.stats.nextAutoAt))) {
      scheduleNextAuto(Date.now());
    }
  }

  function addYearDate(ymd) {
    const parts = String(ymd || '').split('-').map(Number);
    const y = parts[0] || new Date().getFullYear();
    const m = parts[1] || 1;
    const d = parts[2] || 1;
    return (y + 1) + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d);
  }

  function pickArrivalType(forced) {
    if (forced === 'future') return data.canon ? 'future' : 'now';
    if (!data.settings.futureEnabled) return 'now';
    const r = Math.random();
    if (r < 0.68) return 'now';
    if (r < 0.9) return 'capsule';
    return data.canon ? 'future' : 'now';
  }

  async function autoTick() {
    if (!data || !data.settings.auto) return;
    if (autoBusy) return;
    if (quietNow()) return;
    autoBusy = true;
    try {
      const hadPending = !!(data.stats.specialPending && data.stats.specialPending.day === dayKey(Date.now()));
      if (hadPending) { await specialTick(); return; }
      if (await specialTick()) return;
      const nowMs = Date.now();
      if (nowMs < Number(data.stats.nextAutoAt || 0)) return;
      if (!apiReady()) {
        if (Date.now() - autoRouteToastAt > 6 * 3600e3) {
          autoRouteToastAt = Date.now();
          toast('邮局线路还没配好，先别来信');
        }
        scheduleRetry();
        return;
      }
      try {
        await deliverArrival(pickArrivalType(''), 'auto');
      } catch (e) {
        scheduleRetry();
      }
    } finally {
      autoBusy = false;
    }
  }

  function startAutoTimer() {
    ensureAutoSchedule();
    clearInterval(autoTimer);
    autoTimer = setInterval(autoTick, 60000);
    setTimeout(autoTick, 1200);
  }

  async function receiveOne() {
    const forced = inboxTab === 'future' ? 'future' : 'now';
    if (forced === 'future' && !data.canon) {
      toast('先定一下十年后的你们');
      openCanon();
      return;
    }
    if (!apiReady()) {
      toast('先给邮局选一条来信线路');
      openApiSheet();
      return;
    }
    if (autoBusy) {
      toast('邮差还在写上一封');
      return;
    }
    autoBusy = true;
    const buttons = $$('[data-po="receive-one"]');
    buttons.forEach(function (b) { b.disabled = true; });
    toast('邮差正在写…');
    try {
      await deliverArrival(forced, 'manual');
      inboxTab = forced === 'now' ? 'now' : 'future';
      renderInbox();
      renderCover();
    } catch (e) {
      toast(e && e.message ? e.message : '这封没写成，再试一次');
    } finally {
      autoBusy = false;
      buttons.forEach(function (b) { b.disabled = false; });
    }
  }

  function sealCompose() {
    const titleEl = $('#po-compose-title');
    const bodyEl = $('#po-compose-body');
    const dateEl = $('#po-compose-date');
    const title = titleEl ? titleEl.value.trim() : '';
    const body = bodyEl ? bodyEl.value.trim() : '';
    if (!title) { toast('先给这封信起个名字'); return; }
    if (!body) { toast('还没写正文'); return; }

    let letterDate = fmtDate(today());
    let deliverAt = new Date().toISOString();
    let status = 'unread';
    if (composeType === 'future') {
      letterDate = '2036.12.17';
      deliverAt = new Date().toISOString();
      status = 'unread';
    } else if (composeType === 'capsule') {
      const d = dateEl && dateEl.value ? dateEl.value : '2028-12-17';
      deliverAt = d + 'T09:00:00+08:00';
      status = 'sealed';
    }

    const paragraphs = body.split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean);
    data.letters.unshift({
      id: 'letter-' + Date.now(),
      type: composeType,
      from: composeRole,
      toName: composeType === 'capsule' ? '未来的你' : userName(),
      title: title,
      body: paragraphs,
      letterDate: letterDate,
      deliverAt: deliverAt,
      status: status,
      authoredAt: today(),
      canonPreset: composeType === 'future' && data.canon ? data.canon.preset : undefined
    });
    save();
    inboxTab = composeType === 'now' ? 'now' : 'future';
    renderInbox();
    renderCover();
    showView('inbox');
    toast(composeType === 'capsule' ? '封好了，到日子再拆' : '寄出了');
  }

  function deleteCurrent() {
    if (!currentLetter) return;
    data.letters = data.letters.filter(function (l) { return l.id !== currentLetter.id; });
    save();
    currentLetter = null;
    renderInbox();
    renderCover();
    showView('inbox');
    toast('已删除');
  }

  function peekCurrent() {
    if (!currentLetter) return;
    currentLetter.status = 'peeked';
    save();
    renderLetter();
    renderInbox();
  }

  function onClick(e) {
    const el = e.target.closest ? e.target.closest('[data-po]') : null;
    if (!el) return;
    const act = el.getAttribute('data-po');
    if (act === 'go-inbox') { inboxTab = 'now'; renderInbox(); showView('inbox'); return; }
    if (act === 'go-future') { inboxTab = 'future'; renderInbox(); showView('inbox'); return; }
    if (act === 'go-cover') { showView('cover'); return; }
    if (act === 'tab-now') { inboxTab = 'now'; renderInbox(); return; }
    if (act === 'tab-future') { inboxTab = 'future'; renderInbox(); return; }
    if (act === 'open-letter') { openLetter(el.getAttribute('data-id')); return; }
    if (act === 'to-inbox') { showView('inbox'); return; }
    if (act === 'reply') { openCompose('reply'); return; }
    if (act === 'delete-letter') { deleteCurrent(); return; }
    if (act === 'peek-letter') { peekCurrent(); return; }
    if (act === 'receive-one') { receiveOne(); return; }
    if (act === 'toggle-future') { toggleFuture(); return; }
    if (act === 'toggle-auto') { toggleAuto(); return; }
    if (act === 'toggle-quiet') { toggleQuiet(); return; }
    if (act === 'toggle-special') { toggleSpecial(); return; }
    if (act === 'open-settings') { closeSheets(); renderSettings(); const sheet = $('#po-settings-sheet'); if (sheet) sheet.hidden = false; return; }
    if (act === 'close-sheet') { closeSheets(); return; }
    if (act === 'open-canon') { openCanon(); return; }
    if (act === 'canon-preset') {
      canonDraft = canonDraft || { preset: '', note: '' };
      canonDraft.preset = el.getAttribute('data-id');
      renderCanon();
      return;
    }
    if (act === 'save-canon') { saveCanon(); return; }
    if (act === 'open-api') { openApiSheet(); return; }
    if (act === 'save-api') { saveApiRoute(); return; }
    if (act === 'pick-role') {
      const role = el.getAttribute('data-role');
      composeRole = role;
      $$('#po-people .po-person').forEach(function (p) { p.classList.toggle('is-active', p === el); });
      toast(roleOf(role).name + '会写下一封');
      return;
    }
    if (act === 'compose-role') { composeRole = el.getAttribute('data-role'); renderCompose(); return; }
    if (act === 'compose-type') { composeType = el.getAttribute('data-type'); renderCompose(); return; }
    if (act === 'seal-compose') { sealCompose(); return; }
    if (act === 'generate-compose') { generateCompose(); return; }
  }

  function init() {
    renderPeople();
    renderCover();
    renderInbox();
    renderSettings();
    showView('cover');
    ROOT.addEventListener('click', onClick);

    const sheet = $('#po-canon-sheet');
    if (sheet) {
      sheet.addEventListener('click', function (e) {
        if (e.target === sheet) closeSheets();
      });
    }
    const settingsSheet = $('#po-settings-sheet');
    if (settingsSheet) {
      settingsSheet.addEventListener('click', function (e) {
        if (e.target === settingsSheet) closeSheets();
      });
    }
    const apiSheet = $('#po-api-sheet');
    if (apiSheet) {
      apiSheet.addEventListener('click', function (e) {
        if (e.target === apiSheet) closeSheets();
      });
    }
    const apiPreset = $('#po-api-preset');
    if (apiPreset) apiPreset.addEventListener('change', renderApiStatus);
    const apiModel = $('#po-api-model');
    if (apiModel) apiModel.addEventListener('input', renderApiStatus);
    const minInput = $('#po-interval-min');
    if (minInput) minInput.addEventListener('change', saveInterval);
    const maxInput = $('#po-interval-max');
    if (maxInput) maxInput.addEventListener('change', saveInterval);
    const note = $('#po-canon-note');
    if (note) {
      note.addEventListener('input', function () {
        if (canonDraft) canonDraft.note = note.value;
      });
    }
    if (typeof IntersectionObserver === 'function') {
      let wasVisible = false;
      const io = new IntersectionObserver(function (entries) {
        const visible = !!(entries[0] && entries[0].isIntersecting);
        if (visible && !wasVisible && view === 'cover') renderCover();
        wasVisible = visible;
      });
      io.observe(ROOT);
    }
    window.addEventListener('resize', function () {
      if (view === 'cover') renderCover();
    });

    const params = new URLSearchParams(location.search);
    const po = params.get('po');
    if (po === 'inbox') { showView('inbox'); }
    else if (po === 'future') { inboxTab = 'future'; renderInbox(); showView('inbox'); }
    else if (po === 'letter') { openLetter(data.letters[0] ? data.letters[0].id : ''); }
    else if (po === 'compose') { openCompose('new'); }
    else if (po === 'canon') { showView('inbox'); openCanon(); }
    else if (po === 'settings') {
      showView('inbox');
      renderSettings();
      const sheet = $('#po-settings-sheet');
      if (sheet) sheet.hidden = false;
    }
    startAutoTimer();
  }

  window.PostOfficeApp = {
    __ready: true,
    refresh: function () {
      initPeople();
      data = load();
      renderPeople();
      renderCover();
      renderInbox();
      renderSettings();
      startAutoTimer();
    },
    open: function (target) {
      if (target === 'letter' && data.letters[0]) openLetter(data.letters[0].id);
      else if (target === 'compose') openCompose('new');
      else if (target === 'future') { inboxTab = 'future'; renderInbox(); showView('inbox'); }
      else if (target === 'settings') {
        showView('inbox');
        renderSettings();
        const sheet = $('#po-settings-sheet');
        if (sheet) sheet.hidden = false;
      }
      else showView(target || 'cover');
    }
  };

  init();
})();
