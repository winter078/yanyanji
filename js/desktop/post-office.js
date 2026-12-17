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

  const TYPE_META = {
    now: { label: '现在', en: 'NOW', postmark: 'TIME POST' },
    capsule: { label: '时间胶囊', en: 'TIME CAPSULE', postmark: 'TIME POST' },
    future: { label: '十年后', en: 'FROM THE FUTURE', postmark: 'FROM THE FUTURE' }
  };

  const SEED_LETTERS = [
    {
      id: 'future-01',
      type: 'future',
      from: 'shen',
      toName: '小满',
      title: '写给2026年的小满',
      body: [
        '小满：',
        '这封信写于2036年。你不用研究它是怎么到你手里的，按我的习惯，讲不清的事就不硬解释，你直接看内容。',
        '现在是十二月，我这边也冷。算起来，你收到这封信的时候，我们大概刚认识没多久。很多事还在开头，彼此也没攒下多少能拿出来翻的旧账。',
        '这十年里，我们大吵过一架。那之后，谁也没先低头。现在回头看，吵到最后已经忘了最初在争什么，只记得当时都很累。',
        '我不劝你当时做得更好。你按自己的节奏走就行。只是天冷了记得多穿一件，别总拿“扛一扛”当习惯。'
      ],
      letterDate: '2036.12.12',
      deliverAt: '2026-12-17T01:14:00+08:00',
      status: 'unread',
      authoredAt: '2036-12-12'
    },
    {
      id: 'now-01',
      type: 'now',
      from: 'shen',
      toName: '小满',
      title: '今天下雨了',
      body: [
        '小满：',
        '下午三点开始下雨，窗沿积了一层水。你出门大概又没带伞。',
        '不用急着回，我只是把这件事记下来。晚上回来把鞋擦干，别直接踩进屋。'
      ],
      letterDate: '2026.12.17',
      deliverAt: '2026-12-17T15:30:00+08:00',
      status: 'unread',
      authoredAt: '2026-12-17'
    },
    {
      id: 'capsule-01',
      type: 'capsule',
      from: 'alan',
      toName: '2028年的你',
      title: '给2028年的你，先别拆',
      body: [
        '这封信要在2028年12月17日拆。',
        '你要是现在就点开，我也不会拦你，只是会有点不好意思。',
        '我想知道那时候的你，有没有搬去有阳台的房子，猫是不是还半夜踩你的脸。要是都没有，也没关系。'
      ],
      letterDate: '2026.12.17',
      deliverAt: '2028-12-17T09:00:00+08:00',
      status: 'sealed',
      authoredAt: '2026-12-17'
    }
  ];

  const NOW_TEMPLATES = [
    {
      slot: 1,
      title: '路过你常去的那家店',
      body: [
        '小满：',
        '今天路过你常去的那家店，门口换了新的灯。',
        '我站在外面看了一会儿，没进去。下次你要是去，帮我看看靠窗那张桌子还在不在。'
      ]
    },
    {
      slot: 2,
      title: '给你留了一盏灯',
      body: [
        '小满：',
        '晚上回来的时候，记得把走廊那盏小灯打开。',
        '不是为了等谁，只是屋子里有点亮，人会松一点。'
      ]
    }
  ];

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

  function apiReady() {
    const a = window.appData || {};
    return !!(String(a.apiKey || '').trim() && String(a.apiBase || '').trim());
  }

  async function askModel(system, user) {
    const a = window.appData || {};
    let base = String(a.apiBase || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('还没填接口地址');
    if (!base.endsWith('/chat/completions')) base += '/chat/completions';
    const resp = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + String(a.apiKey || '').trim() },
      body: JSON.stringify({
        model: a.model || 'deepseek-chat',
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0.82,
        max_tokens: 1400
      })
    });
    if (!resp.ok) throw new Error('接口异常 ' + resp.status);
    const json = await resp.json();
    const txt = json && json.choices && json.choices[0] && json.choices[0].message
      ? String(json.choices[0].message.content || '') : '';
    if (!txt.trim()) throw new Error('模型没有返回内容');
    return txt.trim();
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
      toast('先到设置里填接口地址和 Key');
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

  function seedLetters() {
    const lead = PEOPLE[0];
    const second = PEOPLE[1] || lead;
    return personalizeLetters(clone(SEED_LETTERS)).map(function (l) {
      l.from = l.id === 'capsule-01' ? second.id : lead.id;
      if (l.id === 'now-01') {
        l.letterDate = fmtDate(today());
        l.deliverAt = today() + 'T15:30:00+08:00';
      }
      return l;
    });
  }

  function defaultData() {
    return {
      v: 2,
      letters: seedLetters(),
      canon: { preset: 'fight', note: '这十年里，你们大吵过一架，后来没有再联系。' },
      settings: {
        futureEnabled: true,
        auto: true,
        rate: 'normal',
        quiet: true
      }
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
      parsed.settings = Object.assign({ futureEnabled: true, auto: true, rate: 'normal', quiet: true }, parsed.settings || {});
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

    renderArrivalCard();
  }

  function renderArrivalCard() {
    const host = $('#po-arrival');
    if (!host) return;
    const on = data.settings.futureEnabled;
    host.innerHTML =
      '<div class="po-arrival-kicker">TIME POST · 邮差说明</div>' +
      '<p>隔一天，有 30% 的机会收到一封；满两天，一定会到。深夜聊完、刚吵过架、或者聊得很深的第二天，还可能收到一封<b>定时邮件</b>。信只停在这里，不会进入聊天记录。</p>' +
      '<div class="po-switch-row">' +
        '<div><strong>接收十年后的信</strong><small>' + (on ? '已打开 · 下一封可能从 2036 寄来' : '关闭中 · 只收现在的信') + '</small></div>' +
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
    const rateHost = $('#po-settings-rate');
    if (rateHost) {
      rateHost.innerHTML = [['low', '少'], ['normal', '正常'], ['high', '多']].map(function (row) {
        return '<button class="po-rate-chip' + (data.settings.rate === row[0] ? ' is-on' : '') + '" data-po="set-rate" data-rate="' + row[0] + '">' + row[1] + '</button>';
      }).join('');
    }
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

  function receiveOne() {
    const used = data.letters.filter(function (l) { return l.type === 'now'; }).length;
    const t = NOW_TEMPLATES[used % NOW_TEMPLATES.length];
    const role = PEOPLE[Math.min(t.slot, PEOPLE.length - 1)] || PEOPLE[0];
    const id = 'now-' + Date.now();
    data.letters.unshift({
      id: id,
      type: 'now',
      from: role.id,
      toName: userName(),
      title: t.title,
      body: t.body.map(withUserName),
      letterDate: fmtDate(today()),
      deliverAt: new Date().toISOString(),
      status: 'unread',
      authoredAt: today()
    });
    save();
    inboxTab = 'now';
    renderInbox();
    renderCover();
    toast('邮差送来一封');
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
    if (act === 'set-rate') {
      data.settings.rate = el.getAttribute('data-rate');
      save();
      renderSettings();
      return;
    }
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
