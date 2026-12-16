/* ============================================================
   小手机 · 游戏中心
   单机游戏：用户 vs AI 角色，不联机、不开房间。
   狼人杀 / 剧本杀由 social-games.js 承载，其余玩法在本文件内。
   ============================================================ */
(function () {
  'use strict';

  var GAME_ORDER = ['wordguess', 'drawguess', 'drawtogether', 'mystery', 'undercover', 'go', 'werewolf', 'scriptmurder', 'twentyq'];

  var GAME_DEFS = {
    wordguess: {
      id: 'wordguess',
      name: '你说我猜',
      short: '你描述，TA 来猜',
      desc: '你看到词，用描述让 TA 猜。五个词，看你们能猜中几个。',
      meta: '5 个词 · 75 秒',
      playable: true
    },
    drawguess: {
      id: 'drawguess',
      name: '你画我猜',
      short: 'TA 画，你来猜',
      desc: 'TA 画一张图，你来猜是什么。五张图，看你能猜中几张。',
      meta: '5 张图 · 75 秒',
      playable: true
    },
    drawtogether: {
      id: 'drawtogether',
      name: '默契画画',
      short: '一人一半，拼成一张',
      desc: '你画一半，TA 画另一半。两个人都看不见对方画了什么，拼起来才知道默不默契。',
      prepDesc: '选一个角色，你画一半，TA 画另一半。画的时候互相看不见，完成才揭晓。',
      meta: '2 人 · 盲画',
      playable: true
    },
    mystery: {
      id: 'mystery',
      name: '推理游戏',
      short: '选搭档，查案',
      desc: '五个人，五句话，只有两句是真的。选一个角色当搭档，一起指认凶手。',
      prepDesc: '选一个角色当搭档。TA 不演嫌疑人，只陪你看案卷。',
      meta: '5 人 · 2 句真话',
      playable: true
    },
    undercover: {
      id: 'undercover',
      name: '谁是卧底',
      short: '5 人局，找出卧底',
      desc: '五个人里有一个拿到不同的词。轮流描述，投票把卧底找出来。',
      prepDesc: '你和 4 个角色入座。每个人只看到自己的词，别直接念出来。',
      meta: '5 人 · 1 个卧底',
      playable: true
    },
    go: {
      id: 'go',
      name: '围棋',
      short: '4 种玩法',
      desc: '自己吃子、解残局，也可以和 TA 下五路或九路。',
      prepDesc: '两种自己玩，两种和 TA 下。选一个开始。',
      meta: '不用联网',
      playable: true
    },
    werewolf: {
      id: 'werewolf',
      name: '狼人杀',
      short: '6 人局 · AI 补位',
      desc: '你一张身份牌，其余位置由 TA 们补上。夜晚行动，白天发言，投票放逐。',
      prepDesc: '6 人局：2 狼人 / 预言家 / 女巫 / 猎人 / 村民。',
      meta: '6 人 · 单机',
      playable: true
    },
    scriptmurder: {
      id: 'scriptmurder',
      name: '剧本杀',
      short: '4 人本 · 搜证指认',
      desc: '一人一本，阅读剧本、搜证、对质，最后指认凶手。',
      prepDesc: '民国悬疑本《雾夜钟声》，4 人开局。',
      meta: '4 人 · 11 条线索',
      playable: true
    },
    twentyq: {
      id: 'twentyq',
      name: '二十问',
      short: '1 对 1 · 计时猜词',
      desc: '一个人出题，一个人只能问“是 / 不是”，20 问内猜中，再换边比谁快。',
      meta: '双人 · 计时',
      playable: true
    }
  };

  var ICONS = {
    wordguess: '<path d="M5.2 6.8h13.6a2.1 2.1 0 0 1 2.1 2.1v6.5a2.1 2.1 0 0 1-2.1 2.1H10l-4.1 3v-3H5.2A2.1 2.1 0 0 1 3.1 16V8.9A2.1 2.1 0 0 1 5.2 6.8Z"/><path d="M7.8 10.7h8.4M7.8 13.3h5.2"/>',
    drawguess: '<path d="M4.6 5.5h14.8v9.2H4.6z"/><path d="M4.6 18.3h4.3l2.1-3.6H4.6z"/><path d="M15.3 3.1l3.1 3.1-7.7 7.7-4 .9.9-4z"/>',
    drawtogether: '<rect x="3.6" y="4.2" width="7" height="15.6" rx="2"/><rect x="13.4" y="4.2" width="7" height="15.6" rx="2"/><path d="M10.6 8.4c2.4 0 2.4 7.2 0 7.2M13.4 8.4c-2.4 0-2.4 7.2 0 7.2"/><path d="M6.1 8.1l2.1 1.2M6.4 12.1h2.6M15.1 15.8h2.1"/>',
    mystery: '<circle cx="10.2" cy="10.2" r="5.8"/><path d="M14.5 14.5l4.7 4.7"/><path d="M8.2 8.2c0-1.3 1-2.3 2.3-2.3 1.2 0 2.2 1 2.2 2.2 0 1.6-2 1.5-2 3"/>',
    undercover: '<path d="M4.4 11.2c0-2.5 2-4.5 4.5-4.5h6.2c2.5 0 4.5 2 4.5 4.5 0 2.3-1.8 4.2-4.1 4.2h-7c-2.3 0-4.1-1.9-4.1-4.2Z"/><path d="M7.6 10.7h2.2M14.2 11.8h2.2"/>',
    scriptmurder: '<path d="M5.2 4.5h13.6v15.2H5.2z"/><path d="M8.2 8h5.2M8.2 11.2h7.6M8.2 14.4h4.4"/><circle cx="16.1" cy="15.8" r="2.1"/><path d="M17.6 17.3l1.7 1.7"/>',
    go: '<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="2.2"/><path d="M8.2 4.6v14.8M12 4.6v14.8M15.8 4.6v14.8M4.6 8.2h14.8M4.6 12h14.8M4.6 15.8h14.8"/><circle cx="8.2" cy="8.2" r="1.35" fill="currentColor" stroke="none"/><circle cx="15.8" cy="15.8" r="1.35" fill="currentColor" stroke="none"/>',
    werewolf: '<path d="M4.2 9.2l2.6-4.8 3 2.3h4.4l3-2.3 2.6 4.8v4.2a6.9 6.9 0 0 1-6.9 6.9h-1.8A6.9 6.9 0 0 1 4.2 13.4z"/><path d="M8.7 12.3h.01M15.3 12.3h.01M9.4 15.6c1.7 1.1 3.5 1.1 5.2 0"/>'
  };

  var RECENT_KEY = 'momo_game_recent_chars_v1';
  var RECORD_KEY = 'momo_game_records_v1';
  var GO_RECORD_KEY = 'momo_go_records_v1';
  var ROUND_TOTAL = 5;
  var ROUND_MS = 75 * 1000;
  var GO_ENDLESS_MS = 75 * 1000;
  var GO_KOMI = 7.5;

  var GO_MODE_ORDER = ['endless', 'puzzle', 'newbie', 'advanced'];
  var GO_MODE_DEFS = {
    endless: {
      id: 'endless', name: '无尽吃子', tag: '自己玩',
      desc: '白棋不断冒出来，你吃掉一颗加时间，命用完就结束。',
      descLines: ['白棋不断冒出来，吃一颗加时间', '命用完就结束。'],
      size: 7
    },
    puzzle: {
      id: 'puzzle', name: '残局挑战', tag: '自己玩',
      desc: '摆好的小局面，用有限步数把白棋吃掉。',
      descLines: ['摆好的小局面，几步内', '把白棋吃掉。'],
      size: 7
    },
    newbie: {
      id: 'newbie', name: '新手局', tag: '和 TA 下',
      desc: '五路小棋盘，先吃掉三颗白棋就赢。',
      descLines: ['五路棋盘，', '先吃掉三颗白棋就赢。'],
      size: 5
    },
    advanced: {
      id: 'advanced', name: '进阶局', tag: '和 TA 下',
      desc: '九路棋盘，下完看谁占的地方多，白棋先加 7.5 分。',
      descLines: ['九路棋盘，下完看谁占的地方多', '白棋先加 7.5 分。'],
      size: 9
    }
  };

  var GO_PUZZLES = [
    {
      name: '最后一个缺口', size: 7, limit: 1,
      desc: '白棋只剩一个缺口，堵住它就能吃掉。',
      stones: [['w', 3, 3], ['b', 2, 3], ['b', 4, 3], ['b', 3, 2]]
    },
    {
      name: '两块白棋', size: 7, limit: 2,
      desc: '这两颗白棋还有两个缺口，连着堵两下。',
      stones: [['w', 3, 3], ['w', 4, 3], ['b', 3, 2], ['b', 4, 2], ['b', 3, 4], ['b', 4, 4]]
    },
    {
      name: '三个缺口', size: 7, limit: 3,
      desc: '三颗白棋连在一起，找齐它剩下的三个缺口。',
      stones: [['w', 3, 3], ['w', 3, 4], ['w', 4, 3], ['b', 2, 3], ['b', 3, 2], ['b', 4, 2], ['b', 3, 5]]
    }
  ];

  var MYSTERY_CASES = [
    {
      id: 'night-shift',
      no: '案卷 001',
      title: '夜班群',
      meta: '5 人 · 2 句真话',
      intro: '三年前关门的便利店，前员工群还在每天排夜班。前店长死在仓库里，五个人当晚都来过。群里只剩这五句话。',
      question: '谁杀了前店长？',
      truthCount: 2,
      suspects: [
        { id: 'zhou', name: '老周', role: '前老板', time: '23:41', text: '小许是凶手。' },
        { id: 'xu', name: '小许', role: '夜班店员', time: '23:43', text: '老周是凶手。' },
        { id: 'kai', name: '阿凯', role: '外卖员', time: '23:47', text: '林叔和陈姐都不是凶手。' },
        { id: 'lin', name: '林叔', role: '常客', time: '23:49', text: '老周不是凶手。' },
        { id: 'chen', name: '陈姐', role: '隔壁店主', time: '23:52', text: '阿凯是凶手。' }
      ],
      culpritId: 'zhou',
      trueIds: ['xu', 'kai'],
      solution: '老周是凶手。小许和阿凯说的是真话。',
      explain: '小许和林叔的话正好相反，必有一真一假。总真话只有两句，所以老周、阿凯、陈姐里只能再有一句真。假设老周真，小许就是凶手，阿凯也会真，超过两句；假设陈姐真，阿凯就是凶手，阿凯也会真，同样超过。只剩阿凯真，林叔和陈姐清白；老周假，小许不是；陈姐假，阿凯不是。五个人里只剩老周。'
    }
  ];

  var UNDERCOVER_PAIRS = [
    { a: '可乐', b: '雪碧', aClues: ['喝起来甜一点，气泡很冲', '吃火锅时我会点它', '冰过之后更好喝'], bClues: ['喝起来清爽一点，带点柠檬味', '夏天解渴很快', '气泡也很足'] },
    { a: '牛奶', b: '豆浆', aClues: ['早餐会配一杯，盒装的', '白色的，冰箱里常放', '直接喝或者加热都行'], bClues: ['早餐摊上常见，热乎的', '也是白的，但更浓一点', '配油条很常见'] },
    { a: '包子', b: '饺子', aClues: ['面皮包着馅，早上蒸一笼', '里面有肉有菜', '拿在手里就能吃'], bClues: ['面皮包着馅，蘸醋吃', '过年会包很多', '煮一锅端上来'] },
    { a: '西瓜', b: '哈密瓜', aClues: ['夏天切开吃，红瓤', '个头很大，籽不少', '冰过之后很解渴'], bClues: ['夏天切开吃，橙瓤', '皮上有纹路，很甜', '切块装盘很常见'] },
    { a: '猫', b: '狗', aClues: ['家里养的，会撒娇', '喜欢蹭人，毛茸茸', '会跳上沙发'], bClues: ['家里养的，会看家', '喜欢跟着人走，也会叫', '要每天遛'] },
    { a: '地铁', b: '公交', aClues: ['上班常坐，要刷卡', '在地下跑，按线路停', '高峰期很挤'], bClues: ['上班常坐，也会堵', '在地上跑，按线路停', '等车的时候要看站牌'] },
    { a: '老师', b: '医生', aClues: ['上班要面对很多人，要备课', '在学校里工作', '有寒暑假'], bClues: ['上班要面对很多人，要看诊', '在医院里工作', '要穿白大褂'] },
    { a: '口红', b: '唇膏', aClues: ['涂在嘴上，有颜色', '出门前会挑一支', '女生包里常有'], bClues: ['涂在嘴上，会润一点', '冬天嘴唇干的时候用', '没什么颜色'] },
    { a: '沙发', b: '床', aClues: ['家里可以躺，客厅里常见', '软软的，有靠背', '看电视时坐在上面'], bClues: ['家里可以躺，卧室里常见', '软软的，有被子', '睡觉时用'] },
    { a: '羽毛球', b: '乒乓球', aClues: ['两个人隔着网打', '球会飞得很高', '要在场地上跑'], bClues: ['两个人隔着桌子打', '球会在桌上弹', '手里拿的是小拍子'] },
    { a: '咖啡', b: '奶茶', aClues: ['下午会喝，提神', '有点苦，要加糖', '杯子上常有个盖子'], bClues: ['下午会喝，偏甜', '里面常有珍珠', '排队会等很久'] },
    { a: '眼镜', b: '墨镜', aClues: ['戴在脸上，看东西更清楚', '镜片是透明的', '摘下来会看不清'], bClues: ['戴在脸上，也能遮太阳', '镜片是深色的', '夏天出门会带'] },
    { a: '电风扇', b: '空调', aClues: ['夏天会开，吹风', '声音有点大', '放在房间角落里'], bClues: ['夏天会开，制冷', '声音小一点', '墙上或柜子上常见'] },
    { a: '蛋糕', b: '面包', aClues: ['烘焙店有卖，过生日会买', '上面常有奶油', '切开分着吃'], bClues: ['烘焙店有卖，当早餐', '一片一片的', '配牛奶吃'] },
    { a: '火锅', b: '烧烤', aClues: ['一群人围着吃，要煮', '锅里有汤', '冬天很受欢迎'], bClues: ['一群人围着吃，要烤', '架子上有火', '夏天路边常见'] },
    { a: '手机', b: '平板', aClues: ['每天带在身上', '屏幕不大，能打电话', '走路也会看'], bClues: ['屏幕更大，看剧舒服', '一般放在包里', '也能打电话'] },
    { a: '雨伞', b: '雨衣', aClues: ['下雨用，撑在头顶', '收起来是一根棍', '风大时会翻'], bClues: ['下雨用，穿在身上', '收起来是一团', '骑车时常见'] },
    { a: '电梯', b: '楼梯', aClues: ['上楼会用，站着不动', '门会自己开', '里面有按钮'], bClues: ['上楼会用，要自己走', '一层一层往上', '很累但不用等'] }
  ];

  var UNDERCOVER_NPCS = [
    { id: 'uc-npc-1', name: '阿蓝', tag: '补位' },
    { id: 'uc-npc-2', name: '小北', tag: '补位' },
    { id: 'uc-npc-3', name: '林一', tag: '补位' },
    { id: 'uc-npc-4', name: '周周', tag: '补位' }
  ];

  var UNDERCOVER_LEADS = ['我会选它，因为', '我对它的印象是', '平时用的时候，我觉得', '我比较在意的是'];

  var WORDS = [
    ['苹果', '一种水果'], ['西瓜', '夏天常吃的水果'], ['香蕉', '一种黄色水果'],
    ['猫', '一种会喵喵叫的动物'], ['狗', '人类常养的动物'], ['长颈鹿', '脖子很长的动物'],
    ['大象', '鼻子很长的动物'], ['熊猫', '黑白相间的国宝'], ['雨伞', '下雨天会用到'],
    ['眼镜', '戴在眼睛前面'], ['手机', '每天拿在手里的东西'], ['电脑', '有键盘和屏幕'],
    ['冰箱', '家里存放食物的地方'], ['洗衣机', '用来洗衣服'], ['空调', '夏天会开的电器'],
    ['沙发', '客厅里坐的东西'], ['枕头', '睡觉时垫在头下'], ['牙刷', '刷牙用的'],
    ['面包', '早餐常见'], ['火锅', '一群人围着煮'], ['饺子', '过年常吃'],
    ['冰淇淋', '很凉很甜'], ['奶茶', '年轻人爱喝的饮料'], ['咖啡', '提神的饮料'],
    ['太阳', '白天挂在天上'], ['月亮', '晚上会出来'], ['彩虹', '雨后出现的七种颜色'],
    ['雪', '冬天会从天上落下'], ['风', '看不见，吹在脸上'], ['影子', '光下面跟着你'],
    ['医生', '在医院工作'], ['老师', '在学校上课'], ['司机', '开车的人'],
    ['警察', '抓坏人的人'], ['消防员', '灭火的人'], ['快递员', '送包裹的人'],
    ['唱歌', '用声音表演'], ['跳舞', '跟着音乐动身体'], ['跑步', '双脚快速前进'],
    ['游泳', '在水里前进'], ['拍照', '按下快门'], ['看书', '一页一页读'],
    ['看电影', '坐在屏幕前看故事'], ['坐地铁', '在城市下面穿行'], ['等红灯', '停下来等信号']
  ];

  // 只挑轮廓明确、简笔画能画出来的词；太抽象的词不进你画我猜。
  var DRAW_WORDS = [
    ['苹果', '一种水果'], ['西瓜', '夏天常吃的水果'], ['香蕉', '一种黄色水果'],
    ['猫', '一种会喵喵叫的动物'], ['狗', '人类常养的动物'], ['长颈鹿', '脖子很长的动物'],
    ['大象', '鼻子很长的动物'], ['熊猫', '黑白相间的国宝'], ['雨伞', '下雨天会用到'],
    ['眼镜', '戴在眼睛前面'], ['手机', '每天拿在手里的东西'], ['电脑', '有键盘和屏幕'],
    ['冰箱', '家里存放食物的地方'], ['洗衣机', '用来洗衣服'], ['空调', '夏天会开的电器'],
    ['沙发', '客厅里坐的东西'], ['枕头', '睡觉时垫在头下'], ['牙刷', '刷牙用的'],
    ['面包', '早餐常见'], ['火锅', '一群人围着煮'], ['饺子', '过年常吃'],
    ['冰淇淋', '很凉很甜'], ['奶茶', '年轻人爱喝的饮料'], ['咖啡', '提神的饮料'],
    ['太阳', '白天挂在天上'], ['月亮', '晚上会出来'], ['彩虹', '雨后出现的七种颜色'],
    ['雪', '冬天会从天上落下']
  ];

  // 只挑“上下两半”能自然分开、又容易画歪的日常东西；接歪了才是节目效果。
  var DT_THEMES = [
    { id: 'house', name: '房子', top: '屋顶、烟囱和烟', bottom: '墙、门和地面' },
    { id: 'fan', name: '风扇', top: '扇叶、网罩上半', bottom: '底座、立柱和开关' },
    { id: 'star', name: '星星', top: '星星的上半尖角和上半轮廓', bottom: '星星的下半尖角和下半轮廓' },
    { id: 'milk', name: '牛奶', top: '牛奶盒的屋顶形上半和吸管', bottom: '盒身、标签和底部' },
    { id: 'plane', name: '飞机', top: '机身上半、机翼和尾翼', bottom: '机身下半、轮子和影子' },
    { id: 'pen', name: '笔', top: '笔帽和笔夹', bottom: '笔杆和笔尖' },
    { id: 'flower', name: '花朵', top: '花瓣和花心', bottom: '花茎、叶子和花盆' },
    { id: 'cookie', name: '饼干', top: '饼干上半和巧克力豆', bottom: '饼干下半和碎屑' }
  ];

  var state = {
    view: 'hub',
    gameId: '',
    charId: '',
    context: 'desktop',
    invited: false,
    chars: [],
    game: null,
    go: null,
    mystery: null,
    undercover: null,
    drawtogether: null,
    goMode: 'endless',
    goPuzzleIndex: 0,
    ucCastOffset: 0,
    abort: null,
    imageAbort: null,
    toastTimer: null
  };

  function root() {
    return document.getElementById('games-root');
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getChars() {
    try {
      var list = (typeof window.getCharacters === 'function') ? window.getCharacters() : [];
      return Array.isArray(list) ? list.filter(function (c) { return c && c.id && !c.deleted; }) : [];
    } catch (e) {
      return [];
    }
  }

  function getChar(id) {
    if (!id) return null;
    var list = getChars();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    try {
      if (typeof window.findCharacterById === 'function') {
        var c = window.findCharacterById(id);
        if (c) return c;
      }
    } catch (e) {}
    return null;
  }

  function charName(c) {
    return (c && (c.name || c.remark || c.nickname)) || '角色';
  }

  function avatarHtml(c, cls) {
    var name = charName(c);
    var url = c && (c.avatar || c.avatarUrl || '');
    if (url) {
      return '<div class="' + cls + '"><img src="' + esc(url) + '" alt="' + esc(name) + '" loading="lazy" decoding="async"></div>';
    }
    return '<div class="' + cls + '">' + esc(name.slice(0, 1) || '角') + '</div>';
  }

  function gameIcon(id) {
    var path = ICONS[id] || ICONS.wordguess;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      var v = raw ? JSON.parse(raw) : fallback;
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function recentIds() {
    var list = readJSON(RECENT_KEY, []);
    return Array.isArray(list) ? list.filter(function (x) { return typeof x === 'string'; }) : [];
  }

  function rememberChar(id) {
    if (!id) return;
    var list = recentIds().filter(function (x) { return x !== id; });
    list.unshift(id);
    writeJSON(RECENT_KEY, list.slice(0, 8));
  }

  function records() {
    var list = readJSON(RECORD_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function saveRecord(score) {
    var list = records();
    list.unshift({
      gameId: state.gameId || 'wordguess',
      charId: state.charId,
      score: score,
      total: ROUND_TOTAL,
      at: Date.now()
    });
    writeJSON(RECORD_KEY, list.slice(0, 30));
  }

  function lastRecord() {
    var list = records();
    return list.length ? list[0] : null;
  }

  function sortedChars() {
    var list = getChars().slice();
    var recent = recentIds();
    list.sort(function (a, b) {
      var ai = recent.indexOf(a.id);
      var bi = recent.indexOf(b.id);
      if (ai < 0 && bi < 0) return 0;
      if (ai < 0) return 1;
      if (bi < 0) return -1;
      return ai - bi;
    });
    return list;
  }

  function showToast(text) {
    var r = root();
    if (!r) return;
    var el = r.querySelector('.games-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'games-toast';
      r.appendChild(el);
    }
    el.textContent = String(text || '');
    el.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  /* ---------- 围棋：本地规则引擎，不联网、不调用模型 ---------- */

  function goNeighbors(size, idx) {
    var x = idx % size;
    var y = Math.floor(idx / size);
    var list = [];
    if (x > 0) list.push(idx - 1);
    if (x < size - 1) list.push(idx + 1);
    if (y > 0) list.push(idx - size);
    if (y < size - 1) list.push(idx + size);
    return list;
  }

  function goGroupAt(board, size, start) {
    var color = board[start];
    if (!color) return null;
    var stack = [start];
    var seen = {};
    var stones = [];
    var liberties = {};
    seen[start] = 1;
    while (stack.length) {
      var idx = stack.pop();
      stones.push(idx);
      goNeighbors(size, idx).forEach(function (n) {
        if (!board[n]) {
          liberties[n] = 1;
        } else if (board[n] === color && !seen[n]) {
          seen[n] = 1;
          stack.push(n);
        }
      });
    }
    return { color: color, stones: stones, liberties: Object.keys(liberties).length, libertyMap: liberties };
  }

  function goTryMove(g, x, y, color) {
    var size = g.size;
    if (x < 0 || y < 0 || x >= size || y >= size) return { ok: false, reason: '下到棋盘外面了' };
    var idx = y * size + x;
    if (g.board[idx]) return { ok: false, reason: '这里已经有棋子了' };
    var next = g.board.slice();
    next[idx] = color;
    var captured = [];
    var opp = color === 1 ? 2 : 1;
    goNeighbors(size, idx).forEach(function (n) {
      if (next[n] !== opp) return;
      var grp = goGroupAt(next, size, n);
      if (grp && grp.liberties === 0) {
        grp.stones.forEach(function (s) { next[s] = 0; });
        captured = captured.concat(grp.stones);
      }
    });
    var own = goGroupAt(next, size, idx);
    if (!own || own.liberties === 0) return { ok: false, reason: '这里下下去会被立刻吃掉，换一处' };
    var key = next.join('');
    if (g.history && g.history.indexOf(key) >= 0) return { ok: false, reason: '同一个地方不能马上来回吃，换一手再来' };
    return { ok: true, board: next, captures: captured, key: key, idx: idx };
  }

  function goCommit(g, res, color, x, y) {
    g.board = res.board;
    g.history.push(res.key);
    g.lastMove = { x: x, y: y, color: color };
    g.moves++;
    if (color === 1) {
      g.playerMoves = (g.playerMoves || 0) + 1;
      g.capturedByBlack = (g.capturedByBlack || 0) + res.captures.length;
    } else {
      g.capturedByWhite = (g.capturedByWhite || 0) + res.captures.length;
    }
    g.turn = color === 1 ? 2 : 1;
    return res.captures.length;
  }

  function goCount(board, color) {
    var n = 0;
    for (var i = 0; i < board.length; i++) if (board[i] === color) n++;
    return n;
  }

  function goBoardFrom(size, stones) {
    var board = new Array(size * size).fill(0);
    (stones || []).forEach(function (s) {
      var color = s[0] === 'b' ? 1 : 2;
      board[s[2] * size + s[1]] = color;
    });
    return board;
  }

  function goScore(board, size, komi) {
    var black = 0;
    var white = 0;
    var seen = {};
    for (var i = 0; i < board.length; i++) {
      if (board[i] === 1) black++;
      else if (board[i] === 2) white++;
    }
    for (var p = 0; p < board.length; p++) {
      if (board[p] || seen[p]) continue;
      var stack = [p];
      var area = 0;
      var border = {};
      seen[p] = 1;
      while (stack.length) {
        var idx = stack.pop();
        area++;
        goNeighbors(size, idx).forEach(function (n) {
          if (!board[n]) {
            if (!seen[n]) { seen[n] = 1; stack.push(n); }
          } else {
            border[board[n]] = 1;
          }
        });
      }
      if (border[1] && !border[2]) black += area;
      else if (border[2] && !border[1]) white += area;
    }
    return { black: black, white: white + komi, komi: komi };
  }

  function goHasLegal(g, color) {
    for (var y = 0; y < g.size; y++) {
      for (var x = 0; x < g.size; x++) {
        if (!g.board[y * g.size + x] && goTryMove(g, x, y, color).ok) return true;
      }
    }
    return false;
  }

  function goAiPick(g, weak) {
    var legal = [];
    for (var y = 0; y < g.size; y++) {
      for (var x = 0; x < g.size; x++) {
        if (g.board[y * g.size + x]) continue;
        var res = goTryMove(g, x, y, 2);
        if (!res.ok) continue;
        var own = goGroupAt(res.board, g.size, res.idx);
        var score = res.captures.length * 80 + Math.min(own ? own.liberties : 0, 4) * 5;
        if (own && own.liberties === 1) score -= 55;
        if (g.lastMove) score += 8 - (Math.abs(x - g.lastMove.x) + Math.abs(y - g.lastMove.y));
        score += Math.random() * 6;
        legal.push({ x: x, y: y, score: score, res: res });
      }
    }
    if (!legal.length) return null;
    if (weak && Math.random() < 0.35) {
      return legal[Math.floor(Math.random() * legal.length)];
    }
    legal.sort(function (a, b) { return b.score - a.score; });
    return legal[0];
  }

  function goSnapshot(g) {
    return {
      board: g.board.slice(),
      history: g.history.slice(),
      lastMove: g.lastMove ? { x: g.lastMove.x, y: g.lastMove.y, color: g.lastMove.color } : null,
      capturedByBlack: g.capturedByBlack || 0,
      capturedByWhite: g.capturedByWhite || 0,
      moves: g.moves,
      playerMoves: g.playerMoves || 0
    };
  }

  function goRestore(g, snap) {
    g.board = snap.board.slice();
    g.history = snap.history.slice();
    g.lastMove = snap.lastMove ? { x: snap.lastMove.x, y: snap.lastMove.y, color: snap.lastMove.color } : null;
    g.capturedByBlack = snap.capturedByBlack;
    g.capturedByWhite = snap.capturedByWhite;
    g.moves = snap.moves;
    g.playerMoves = snap.playerMoves;
    g.over = false;
    g.aiThinking = false;
  }

  function goModeDef(mode) {
    return GO_MODE_DEFS[mode] || GO_MODE_DEFS.endless;
  }

  function goIsSolo(mode) {
    return mode === 'endless' || mode === 'puzzle';
  }

  function goStartGame() {
    stopGame(true);
    var mode = GO_MODE_DEFS[state.goMode] ? state.goMode : 'endless';
    var def = GO_MODE_DEFS[mode];
    var g = {
      mode: mode,
      size: def.size,
      board: new Array(def.size * def.size).fill(0),
      history: [],
      turn: 1,
      moves: 0,
      playerMoves: 0,
      passes: 0,
      capturedByBlack: 0,
      capturedByWhite: 0,
      score: 0,
      lives: 3,
      over: false,
      aiThinking: false,
      lastMove: null,
      deadline: 0,
      timerId: null,
      aiTimer: null,
      resultTimer: null,
      undoStack: [],
      result: null,
      puzzle: null,
      puzzleSolved: false,
      finalScore: null
    };

    if (mode === 'puzzle') {
      var puzzle = GO_PUZZLES[state.goPuzzleIndex % GO_PUZZLES.length];
      g.puzzle = puzzle;
      g.size = puzzle.size;
      g.board = goBoardFrom(puzzle.size, puzzle.stones);
      g.limit = puzzle.limit;
    }
    g.history.push(g.board.join(''));

    state.go = g;
    state.view = 'playing';
    renderGoPlaying();

    if (mode === 'endless') {
      g.board = new Array(g.size * g.size).fill(0);
      g.history = [g.board.join('')];
      goSpawnWhites(g, 7, true);
      g.moves = 0;
      g.playerMoves = 0;
      g.deadline = Date.now() + GO_ENDLESS_MS;
      goStartTimer();
      goRenderBoard();
      goUpdateHud();
      goSetStatus('白棋会一直冒出来。吃掉一颗加时间，命只有三条。');
    }
  }

  function goSpawnWhites(g, count, initial) {
    var placed = 0;
    for (var n = 0; n < count; n++) {
      var legal = [];
      for (var y = 0; y < g.size; y++) {
        for (var x = 0; x < g.size; x++) {
          if (g.board[y * g.size + x]) continue;
          var res = goTryMove(g, x, y, 2);
          if (!res.ok) continue;
          var near = initial ? Math.random() * 100 : (g.lastMove ? Math.abs(x - g.lastMove.x) + Math.abs(y - g.lastMove.y) : 99);
          legal.push({ x: x, y: y, res: res, near: near });
        }
      }
      if (!legal.length) break;
      legal.sort(function (a, b) { return a.near - b.near; });
      var pool = legal.slice(0, Math.min(6, legal.length));
      var pick = pool[Math.floor(Math.random() * pool.length)];
      var cap = goCommit(g, pick.res, 2, pick.x, pick.y);
      if (!initial && cap > 0) {
        g.lives = Math.max(0, g.lives - 1);
        goSetStatus('白棋反吃了你 ' + cap + ' 颗，命 -1。');
      }
      placed++;
    }
    return placed;
  }

  function goStartTimer() {
    var g = state.go;
    if (!g) return;
    clearInterval(g.timerId);
    g.timerId = setInterval(function () {
      if (!state.go || state.go !== g || g.over) return;
      var left = Math.max(0, g.deadline - Date.now());
      if (left <= 0) {
        goFinish('time');
        return;
      }
      goUpdateHud();
    }, 250);
  }

  function goStopTimer() {
    if (!state.go) return;
    clearInterval(state.go.timerId);
    clearTimeout(state.go.aiTimer);
    clearTimeout(state.go.resultTimer);
    state.go.timerId = null;
    state.go.aiTimer = null;
    state.go.resultTimer = null;
  }

  function goSetStatus(text) {
    var el = document.getElementById('go-status');
    if (el) el.textContent = String(text || '');
  }

  function goTimerText(g) {
    if (!g || g.mode !== 'endless') return '—';
    var left = Math.max(0, g.deadline - Date.now());
    var sec = Math.ceil(left / 1000);
    return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  }

  function goUpdateHud() {
    var g = state.go;
    if (!g) return;
    var v1 = document.getElementById('go-stat1');
    var v2 = document.getElementById('go-stat2');
    var v3 = document.getElementById('go-stat3');
    var l1 = document.getElementById('go-stat1-label');
    var l2 = document.getElementById('go-stat2-label');
    var l3 = document.getElementById('go-stat3-label');
    if (!v1) return;
    if (g.mode === 'endless') {
      v1.textContent = String(g.score);
      l1.textContent = '吃掉';
      v2.textContent = goTimerText(g);
      l2.textContent = '时间';
      v3.textContent = String(g.lives);
      l3.textContent = '命';
    } else if (g.mode === 'puzzle') {
      v1.textContent = String(Math.max(0, g.limit - g.moves));
      l1.textContent = '剩手';
      v2.textContent = String(goCount(g.board, 2));
      l2.textContent = '白棋';
      v3.textContent = String(g.moves);
      l3.textContent = '已下';
    } else if (g.mode === 'newbie') {
      v1.textContent = String(g.capturedByBlack) + ' / 3';
      l1.textContent = '你吃';
      v2.textContent = String(g.capturedByWhite) + ' / 3';
      l2.textContent = 'TA 吃';
      v3.textContent = String(g.moves);
      l3.textContent = '手数';
    } else {
      v1.textContent = String(g.capturedByBlack);
      l1.textContent = '你吃';
      v2.textContent = String(g.capturedByWhite);
      l2.textContent = 'TA 吃';
      v3.textContent = String(g.moves);
      l3.textContent = '手数';
    }
  }

  function goBoardHtml(g) {
    var size = g.size;
    var lines = [];
    for (var i = 0; i < size; i++) {
      var p = size === 1 ? 50 : (i / (size - 1)) * 100;
      lines.push('<line x1="' + p + '" y1="0" x2="' + p + '" y2="100"></line>');
      lines.push('<line x1="0" y1="' + p + '" x2="100" y2="' + p + '"></line>');
    }
    var points = [];
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var idx = y * size + x;
        var color = g.board[idx];
        var last = g.lastMove && g.lastMove.x === x && g.lastMove.y === y;
        var stone = color
          ? '<span class="games-go-stone ' + (color === 1 ? 'black' : 'white') + (last ? ' last' : '') + '">' +
              '<span class="games-go-last-dot"></span></span>'
          : '';
        points.push(
          '<button class="games-go-point" type="button" data-x="' + x + '" data-y="' + y + '"' +
          ' style="position:absolute" aria-label="' + x + ',' + y + '">' + stone + '</button>'
        );
      }
    }
    return '<svg class="games-go-lines" viewBox="0 0 100 100" preserveAspectRatio="none">' + lines.join('') + '</svg>' +
      '<div class="games-go-points">' + points.join('') + '</div>';
  }

  function goLayoutPoints() {
    var g = state.go;
    var box = document.querySelector('.games-go-points');
    if (!g || !box) return;
    var inner = box.clientWidth;
    if (!inner) return;
    var step = g.size > 1 ? inner / (g.size - 1) : 0;
    box.querySelectorAll('.games-go-point').forEach(function (btn) {
      var x = Number(btn.getAttribute('data-x'));
      var y = Number(btn.getAttribute('data-y'));
      btn.style.left = (x * step).toFixed(2) + 'px';
      btn.style.top = (y * step).toFixed(2) + 'px';
    });
  }

  function goRenderBoard() {
    var wrap = document.getElementById('go-board');
    var g = state.go;
    if (!wrap || !g) return;
    wrap.innerHTML = goBoardHtml(g);
    wrap.style.setProperty('--go-size', String(g.size));
    goLayoutPoints();
  }

  function renderGoPlaying() {
    var r = root();
    var g = state.go;
    if (!r || !g) return;
    var c = getChar(state.charId);
    var mode = goModeDef(g.mode);
    var name = charName(c);
    var solo = goIsSolo(g.mode);
    var action = '';
    if (g.mode === 'advanced') {
      action = '<button class="games-go-act" type="button" id="go-end">结束算分</button>' +
        '<button class="games-go-act" type="button" id="go-undo">悔棋</button>' +
        '<button class="games-go-act ghost" type="button" id="go-resign">认输</button>';
    } else if (g.mode === 'newbie') {
      action = '<button class="games-go-act" type="button" id="go-undo">悔棋</button>' +
        '<button class="games-go-act ghost" type="button" id="go-resign">认输</button>';
    } else {
      action = '<button class="games-go-act" type="button" id="go-restart">' +
        (g.mode === 'puzzle' ? '重来这一题' : '重新开始') + '</button>';
    }

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">围棋</div><div class="games-sub">' + esc(mode.name) + ' · ' + esc(mode.tag) + '</div></div>' +
      '</header>' +
      '<div class="games-go">' +
        (solo
          ? '<div class="games-go-head">' +
              '<div class="games-status-main"><div class="games-status-name">自己玩</div>' +
              '<div class="games-status-sub">' + (g.mode === 'puzzle' ? '解残局，不计对手' : '专注棋盘，不计对手') + '</div></div>' +
              '<div class="games-go-size">' + g.size + ' 路</div>' +
            '</div>'
          : '<div class="games-go-head">' +
              avatarHtml(c, 'games-status-ava') +
              '<div class="games-status-main"><div class="games-status-name">' + esc(name) + '</div>' +
              '<div class="games-status-sub">TA 执白，你执黑</div></div>' +
              '<div class="games-go-size">' + g.size + ' 路</div>' +
            '</div>') +
        '<div class="games-go-hud">' +
          '<div class="games-go-stat"><b id="go-stat1">0</b><span id="go-stat1-label">吃掉</span></div>' +
          '<div class="games-go-stat"><b id="go-stat2">—</b><span id="go-stat2-label">时间</span></div>' +
          '<div class="games-go-stat"><b id="go-stat3">3</b><span id="go-stat3-label">命</span></div>' +
        '</div>' +
        '<div class="games-go-boardwrap"><div class="games-go-board" id="go-board"></div></div>' +
        '<div class="games-go-status" id="go-status"></div>' +
        '<div class="games-go-actions">' + action + '</div>' +
      '</div>';

    state.dom = {
      goBoard: document.getElementById('go-board'),
      goStatus: document.getElementById('go-status')
    };
    goRenderBoard();
    goUpdateHud();

    if (g.mode === 'puzzle' && g.puzzle) {
      goSetStatus(g.puzzle.desc);
    } else if (g.mode === 'endless') {
      goSetStatus('白棋会一直冒出来。吃掉一颗加时间，命只有三条。');
    } else if (g.mode === 'advanced') {
      goSetStatus('你执黑，TA 执白。下完点「结束算分」。');
    } else {
      goSetStatus('你先下，黑棋。先吃掉三颗白棋就赢。');
    }

    if (state.dom.goBoard) {
      state.dom.goBoard.addEventListener('click', function (e) {
        var p = e.target.closest ? e.target.closest('.games-go-point') : null;
        if (!p) return;
        goPlayerMove(Number(p.getAttribute('data-x')), Number(p.getAttribute('data-y')));
      });
    }
    var passBtn = document.getElementById('go-end');
    if (passBtn) passBtn.addEventListener('click', goFinishByScore);
    var undoBtn = document.getElementById('go-undo');
    if (undoBtn) undoBtn.addEventListener('click', goUndo);
    var resignBtn = document.getElementById('go-resign');
    if (resignBtn) resignBtn.addEventListener('click', function () { goFinish('resign'); });
    var restartBtn = document.getElementById('go-restart');
    if (restartBtn) restartBtn.addEventListener('click', goStartGame);
  }

  function goPlayerMove(x, y) {
    var g = state.go;
    if (!g || g.over || g.aiThinking) return;
    if (g.mode !== 'endless' && g.mode !== 'puzzle' && g.turn !== 1) return;
    var snap = (g.mode === 'newbie' || g.mode === 'advanced') ? goSnapshot(g) : null;
    var res = goTryMove(g, x, y, 1);
    if (!res.ok) {
      goSetStatus(res.reason);
      return;
    }
    if (snap) g.undoStack.push(snap);
    var cap = goCommit(g, res, 1, x, y);
    goRenderBoard();
    goUpdateHud();

    if (g.mode === 'puzzle') {
      if (goCount(g.board, 2) === 0) {
        g.puzzleSolved = true;
        goSetStatus('吃掉了！');
        g.resultTimer = setTimeout(function () { goFinish('puzzle'); }, 700);
      } else if (g.moves >= g.limit) {
        goSetStatus('步数用完了，白棋还剩 ' + goCount(g.board, 2) + ' 颗。');
        g.resultTimer = setTimeout(function () { goFinish('puzzle'); }, 700);
      } else {
        goSetStatus('还剩 ' + (g.limit - g.moves) + ' 手。白棋还有 ' + goCount(g.board, 2) + ' 颗。');
      }
      return;
    }

    if (g.mode === 'endless') {
      if (cap > 0) {
        g.score += cap;
        g.deadline = Math.min(g.deadline + cap * 2600, Date.now() + 160000);
        goSetStatus('吃掉 ' + cap + ' 颗，+' + (cap * 2.6).toFixed(1) + ' 秒。');
      } else {
        goSetStatus('没吃到。白棋又冒出来了。');
      }
      goSpawnWhites(g, 1 + (g.playerMoves % 3 === 0 ? 1 : 0), false);
      goRenderBoard();
      goUpdateHud();
      if (g.lives <= 0) { goFinish('lose'); return; }
      if (!goHasLegal(g, 1)) { goFinish('full'); return; }
      return;
    }

    if (g.mode === 'newbie') {
      if (cap > 0) goSetStatus('吃掉 ' + cap + ' 颗白棋。');
      if (g.capturedByBlack >= 3) { goFinish('win'); return; }
      if (!goHasLegal(g, 1)) { goFinish('draw'); return; }
      g.aiThinking = true;
      goSetStatus('TA 在想下哪里…');
      g.aiTimer = setTimeout(goAiTurn, 420);
      return;
    }

    if (g.mode === 'advanced') {
      if (cap > 0) goSetStatus('提掉白棋 ' + cap + ' 颗。');
      else goSetStatus('轮到 TA 了。');
      g.aiThinking = true;
      g.aiTimer = setTimeout(goAiTurn, 520);
    }
  }

  function goAiTurn() {
    var g = state.go;
    if (!g || g.over || g.mode !== 'newbie' && g.mode !== 'advanced') return;
    g.aiTimer = null;
    var pick = goAiPick(g, g.mode === 'newbie');
    g.aiThinking = false;
    if (!pick) {
      if (g.mode === 'advanced') goFinishByScore();
      else goFinish('draw');
      return;
    }
    var cap = goCommit(g, pick.res, 2, pick.x, pick.y);
    goRenderBoard();
    goUpdateHud();
    if (g.mode === 'newbie') {
      if (cap > 0) goSetStatus('TA 吃掉你 ' + cap + ' 颗。轮到你下。');
      else goSetStatus('TA 也下了一颗白棋。轮到你下。');
      if (g.capturedByWhite >= 3) { goFinish('lose'); return; }
      if (!goHasLegal(g, 1)) { goFinish('draw'); return; }
    } else {
      if (cap > 0) goSetStatus('TA 吃掉你 ' + cap + ' 颗。轮到你下。');
      else goSetStatus('TA 也下了一颗白棋。轮到你下。');
      if (!goHasLegal(g, 1)) goFinishByScore();
    }
  }

  function goUndo() {
    var g = state.go;
    if (!g || g.over || g.mode !== 'newbie' && g.mode !== 'advanced') return;
    clearTimeout(g.aiTimer);
    g.aiTimer = null;
    if (!g.undoStack.length) { goSetStatus('还没有可以悔的棋。'); return; }
    var snap = g.undoStack.pop();
    goRestore(g, snap);
    goRenderBoard();
    goUpdateHud();
    goSetStatus('悔棋了，重新下。');
  }

  function goFinishByScore() {
    var g = state.go;
    if (!g || g.over) return;
    g.finalScore = goScore(g.board, g.size, GO_KOMI);
    goFinish('score');
  }

  function goFinish(kind) {
    var g = state.go;
    if (!g || g.over) return;
    g.over = true;
    g.resultKind = kind;
    goStopTimer();
    if (g.mode === 'advanced' && !g.finalScore) {
      g.finalScore = goScore(g.board, g.size, GO_KOMI);
    }
    saveGoRecord(g, kind);
    state.view = 'goResult';
    renderGoResult(kind);
  }

  function goRecords() {
    var list = readJSON(GO_RECORD_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function saveGoRecord(g, kind) {
    var list = goRecords();
    var item = {
      gameId: 'go',
      mode: g.mode,
      charId: state.charId,
      score: g.mode === 'endless' ? g.score : (g.capturedByBlack || 0),
      result: kind,
      at: Date.now()
    };
    if (g.mode === 'advanced' && g.finalScore) {
      item.black = g.finalScore.black;
      item.white = g.finalScore.white;
    }
    list.unshift(item);
    writeJSON(GO_RECORD_KEY, list.slice(0, 40));
  }

  function goBestEndless() {
    var best = 0;
    goRecords().forEach(function (r) {
      if (r.mode === 'endless' && Number(r.score) > best) best = Number(r.score);
    });
    return best;
  }

  function goCharLine(g, kind) {
    var name = charName(getChar(state.charId));
    if (g.mode === 'endless') {
      if (g.score >= 12) return name + ' 说你手挺快，白棋都快不够你吃了。';
      if (g.score >= 5) return name + ' 在旁边看着你一颗颗吃子。';
      return name + ' 说先学会把白棋围住，别急着乱下。';
    }
    if (g.mode === 'puzzle') {
      return g.puzzleSolved ? name + ' 说这一手找得很准，最后一个缺口堵住了。' : name + ' 说再看看白棋还有哪些缺口。';
    }
    if (g.mode === 'newbie') {
      if (kind === 'resign') return name + ' 说认输也没关系，五路很小，重开一局就好。';
      if (kind === 'win') return name + ' 说你已经会吃子了，下一步学怎么不被吃。';
      if (kind === 'lose') return name + ' 说别急着下，先看自己这块还有没有地方可逃。';
      return name + ' 说这盘下平了，再来一局分胜负。';
    }
    if (kind === 'win') return name + ' 说这盘你算得比我清楚。';
    if (kind === 'lose') return name + ' 说九路还长，先把吃子练熟。';
    return name + ' 说这盘就当熟悉棋盘，再来一局。';
  }

  function goSoloLine(g, kind) {
    if (g.mode === 'endless') {
      if (g.score >= 12) return '手挺快，白棋都快不够你吃了。';
      if (g.score >= 5) return '一颗颗吃子，节奏不错。';
      return '先把白棋围住，别急着乱下。';
    }
    return g.puzzleSolved ? '这一手找得很准，最后一个缺口堵住了。' : '再看看白棋还有哪些缺口。';
  }

  function renderGoResult(kind) {
    var r = root();
    var g = state.go;
    if (!r || !g) { renderHub(); return; }
    var solo = goIsSolo(g.mode);
    var c = solo ? null : getChar(state.charId);
    var name = solo ? '' : charName(c);
    var mode = goModeDef(g.mode);
    var headline = '';
    var big = '';
    var unit = '';
    var detail = '';
    var actions = '';

    if (g.mode === 'endless') {
      headline = '你吃掉的';
      big = String(g.score);
      unit = '颗';
      detail = '最高 ' + goBestEndless() + ' 颗 · 三条命用完就结束';
      actions = '<button class="games-primary" type="button" onclick="GamesApp.restart()">再来一局</button>' +
        '<button class="games-secondary" type="button" onclick="GamesApp.changeMode()">换个玩法</button>' +
        '<button class="games-secondary" type="button" onclick="GamesApp.exitToHub()">回游戏列表</button>';
    } else if (g.mode === 'puzzle') {
      headline = g.puzzleSolved ? '这一题' : '差一点';
      big = g.puzzleSolved ? '解开了' : '没过';
      unit = '';
      detail = '用了 ' + g.moves + ' / ' + g.limit + ' 手 · ' + (g.puzzle ? g.puzzle.name : '');
      actions = '<button class="games-primary" type="button" onclick="GamesApp.nextPuzzle()">下一题</button>' +
        '<button class="games-secondary" type="button" onclick="GamesApp.restart()">重来这一题</button>' +
        '<button class="games-secondary" type="button" onclick="GamesApp.changeMode()">换个玩法</button>';
    } else if (g.mode === 'newbie') {
      var lose = kind === 'resign' || g.capturedByWhite >= 3;
      var win = !lose && g.capturedByBlack >= 3;
      headline = win ? '你赢了' : lose ? 'TA 赢了' : '这盘平了';
      big = kind === 'resign' ? '认输' : String(g.capturedByBlack) + ' : ' + String(g.capturedByWhite);
      unit = '';
      detail = '先吃掉三颗白棋就赢 · 你执黑';
      actions = '<button class="games-primary" type="button" onclick="GamesApp.restart()">再来一局</button>' +
        '<button class="games-secondary" type="button" onclick="GamesApp.changeMode()">换个玩法</button>' +
        '<button class="games-secondary" type="button" onclick="GamesApp.exitToHub()">回游戏列表</button>';
    } else {
      var sc = g.finalScore || goScore(g.board, g.size, GO_KOMI);
      var ahead = kind !== 'resign' && sc.black > sc.white;
      headline = ahead ? '你赢了' : 'TA 赢了';
      big = kind === 'resign' ? '认输' : String(sc.black) + ' : ' + String(sc.white);
      unit = '';
      detail = '黑棋你 · 白棋 ' + name + ' · 最后白棋先加 7.5 分';
      actions = '<button class="games-primary" type="button" onclick="GamesApp.restart()">再来一局</button>' +
        '<button class="games-secondary" type="button" onclick="GamesApp.changeMode()">换个玩法</button>' +
        '<button class="games-secondary" type="button" onclick="GamesApp.exitToHub()">回游戏列表</button>';
    }

    var quoteKind = g.mode === 'advanced' ? (ahead ? 'win' : 'lose') : kind;
    var quote = solo ? goSoloLine(g, quoteKind) : goCharLine(g, quoteKind);
    var resultSub = solo ? mode.name : name + ' · ' + mode.name;

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">这一局</div><div class="games-sub">' + esc(resultSub) + '</div></div>' +
      '</header>' +
      '<div class="games-go-result">' +
        (solo ? '' : avatarHtml(c, 'games-result-ava')) +
        '<div class="games-result-kicker">' + esc(headline) + '</div>' +
        '<div class="games-go-big">' + esc(big) + (unit ? '<span>' + esc(unit) + '</span>' : '') + '</div>' +
        '<div class="games-result-text">' + esc(detail) + '</div>' +
        '<div class="games-go-quote">' + esc(quote) + '</div>' +
        '<div class="games-result-actions">' + actions + '</div>' +
      '</div>';
  }

  function goChangeMode() {
    stopGame(true);
    state.view = 'prep';
    state.invited = false;
    renderPrep();
  }

  function goNextPuzzle() {
    state.goPuzzleIndex = (state.goPuzzleIndex + 1) % GO_PUZZLES.length;
    goStartGame();
  }

  /* ---------- 推理游戏 · 测谎局：本地固定案卷，不调用模型 ---------- */

  function mysteryCase() {
    var m = state.mystery;
    var idx = m && typeof m.caseIndex === 'number' ? m.caseIndex : 0;
    return MYSTERY_CASES[idx % MYSTERY_CASES.length];
  }

  function mysterySuspect(id) {
    var caseData = mysteryCase();
    for (var i = 0; i < caseData.suspects.length; i++) {
      if (caseData.suspects[i].id === id) return caseData.suspects[i];
    }
    return null;
  }

  function mysterySelectedTrueIds() {
    var caseData = mysteryCase();
    var m = state.mystery;
    if (!m) return [];
    return caseData.suspects.filter(function (s) {
      return m.marks[s.id] === 'true';
    }).map(function (s) { return s.id; });
  }

  function mysteryCanSubmit() {
    var m = state.mystery;
    return !!(m && m.culpritId && mysterySelectedTrueIds().length === 2);
  }

  function mysterySlotsHtml() {
    var ids = mysterySelectedTrueIds();
    return [0, 1].map(function (i) {
      var id = ids[i];
      if (!id) {
        return '<div class="mystery-slot empty"><span>证词 ' + (i + 1) + '</span><em>还没选</em></div>';
      }
      var s = mysterySuspect(id);
      return '<button class="mystery-slot filled" type="button" data-id="' + esc(id) + '">' +
        '<span>' + esc(s.name) + '</span><em>' + esc(s.text) + '</em>' +
      '</button>';
    }).join('');
  }

  function mysteryStartGame() {
    var c = getChar(state.charId);
    if (!c) { showToast('先选一个搭档'); return; }
    rememberChar(c.id);
    state.mystery = {
      caseIndex: 0,
      marks: {},
      culpritId: '',
      result: ''
    };
    state.view = 'mystery';
    renderMystery();
  }

  function renderMystery() {
    var r = root();
    if (!r) return;
    var c = getChar(state.charId);
    if (!c) { renderPrep(); return; }
    var caseData = mysteryCase();
    var m = state.mystery;
    if (!m) { mysteryStartGame(); return; }
    state.view = 'mystery';

    var msgsHtml = caseData.suspects.map(function (s) {
      var mark = m.marks[s.id] || '';
      return '<div class="mystery-msg" data-id="' + esc(s.id) + '">' +
        '<div class="mystery-msg-ava">' + esc(s.name.slice(0, 1)) + '</div>' +
        '<div class="mystery-msg-main">' +
          '<div class="mystery-msg-head"><span class="mystery-msg-name">' + esc(s.name) + '</span>' +
          '<span class="mystery-msg-role">' + esc(s.role) + '</span>' +
          '<span class="mystery-msg-time">' + esc(s.time) + '</span></div>' +
          '<div class="mystery-msg-bubble">' + esc(s.text) + '</div>' +
          '<div class="mystery-marks">' +
            '<button class="mystery-mark' + (mark === 'true' ? ' on is-true' : '') + '" type="button" data-id="' + esc(s.id) + '" data-mark="true" aria-pressed="' + (mark === 'true' ? 'true' : 'false') + '">真</button>' +
            '<button class="mystery-mark' + (mark === 'false' ? ' on is-false' : '') + '" type="button" data-id="' + esc(s.id) + '" data-mark="false" aria-pressed="' + (mark === 'false' ? 'true' : 'false') + '">假</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    var suspectsHtml = caseData.suspects.map(function (s) {
      var on = m.culpritId === s.id;
      return '<button class="mystery-suspect' + (on ? ' selected' : '') + '" type="button" data-id="' + esc(s.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(s.name) + '</button>';
    }).join('');

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">' + esc(caseData.title) + '</div>' +
        '<div class="games-sub">搭档 · ' + esc(charName(c)) + ' · ' + esc(caseData.meta) + '</div></div>' +
        '<button class="games-header-action" type="button" id="mystery-jump" aria-label="跳到判断">判断</button>' +
      '</header>' +
      '<div class="games-mystery">' +
        '<div class="mystery-case">' +
          '<div class="mystery-case-top"><span class="mystery-case-no">' + esc(caseData.no) + '</span>' +
          '<span class="mystery-case-badge">' + esc(caseData.meta) + '</span></div>' +
          '<p class="mystery-case-intro">' + esc(caseData.intro) + '</p>' +
          '<div class="mystery-case-q">' + esc(caseData.question) + '</div>' +
        '</div>' +
        '<div class="mystery-chat">' +
          '<div class="mystery-chat-label">夜班群 · 五句话，只有两句是真的</div>' +
          msgsHtml +
        '</div>' +
        '<div class="mystery-partner">' +
          avatarHtml(c, 'mystery-partner-ava') +
          '<div class="mystery-partner-main"><div class="mystery-partner-name">搭档 · ' + esc(charName(c)) + '</div>' +
          '<div class="mystery-partner-sub">TA 不演嫌疑人，也不替你指认。先把你信的两句圈出来。</div></div>' +
        '</div>' +
        '<div class="mystery-verdict" id="mystery-verdict">' +
          '<div class="mystery-verdict-title">你的判断</div>' +
          '<div class="mystery-verdict-desc">先给五句话点“真”或“假”做笔记。指认时只带两句证词，系统不会即时告诉你对错。</div>' +
          '<div class="mystery-slot-label">你认为凶手是</div>' +
          '<div class="mystery-suspects">' + suspectsHtml + '</div>' +
          '<div class="mystery-slot-label">带在身上的两句证词</div>' +
          '<div class="mystery-slots">' + mysterySlotsHtml() + '</div>' +
          '<button class="games-primary mystery-submit" type="button" id="mystery-submit"' + (mysteryCanSubmit() ? '' : ' disabled') + '>提交指认</button>' +
        '</div>' +
      '</div>';

    r.querySelectorAll('.mystery-mark').forEach(function (el) {
      el.addEventListener('click', function () {
        mysteryToggleMark(el.getAttribute('data-id'), el.getAttribute('data-mark'));
      });
    });

    r.querySelectorAll('.mystery-suspect').forEach(function (el) {
      el.addEventListener('click', function () {
        mysteryPickCulprit(el.getAttribute('data-id'));
      });
    });

    var slots = r.querySelector('.mystery-slots');
    if (slots) {
      slots.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.mystery-slot.filled') : null;
        if (!btn) return;
        var id = btn.getAttribute('data-id');
        if (id && state.mystery && state.mystery.marks[id] === 'true') {
          delete state.mystery.marks[id];
          mysterySync();
        }
      });
    }

    var submit = r.querySelector('#mystery-submit');
    if (submit) submit.addEventListener('click', mysterySubmit);

    var jump = r.querySelector('#mystery-jump');
    if (jump) jump.addEventListener('click', function () {
      var verdict = document.getElementById('mystery-verdict');
      if (verdict) verdict.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function mysteryToggleMark(id, mark) {
    var m = state.mystery;
    if (!m || !id) return;
    var cur = m.marks[id];
    if (cur === mark) {
      delete m.marks[id];
    } else {
      if (mark === 'true' && mysterySelectedTrueIds().length >= 2) {
        showToast('指认只带两句证词');
        return;
      }
      m.marks[id] = mark;
    }
    mysterySync();
  }

  function mysteryPickCulprit(id) {
    var m = state.mystery;
    if (!m || !id) return;
    m.culpritId = id;
    mysterySync();
  }

  function mysterySync() {
    var r = root();
    var m = state.mystery;
    if (!r || !m) return;

    r.querySelectorAll('.mystery-mark').forEach(function (el) {
      var id = el.getAttribute('data-id');
      var mark = el.getAttribute('data-mark');
      var on = m.marks[id] === mark;
      el.classList.toggle('on', on);
      el.classList.toggle('is-true', on && mark === 'true');
      el.classList.toggle('is-false', on && mark === 'false');
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    r.querySelectorAll('.mystery-suspect').forEach(function (el) {
      var on = m.culpritId === el.getAttribute('data-id');
      el.classList.toggle('selected', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    var slots = r.querySelector('.mystery-slots');
    if (slots) slots.innerHTML = mysterySlotsHtml();

    var submit = r.querySelector('#mystery-submit');
    if (submit) submit.disabled = !mysteryCanSubmit();
  }

  function mysterySubmit() {
    var m = state.mystery;
    if (!m || !mysteryCanSubmit()) return;
    var caseData = mysteryCase();
    var picked = mysterySelectedTrueIds();
    var sameTruth = picked.length === caseData.trueIds.length &&
      caseData.trueIds.every(function (id) { return picked.indexOf(id) >= 0; });
    m.result = (m.culpritId === caseData.culpritId && sameTruth) ? 'win' : 'fail';
    state.view = 'mysteryResult';
    renderMysteryResult();
  }

  function renderMysteryResult() {
    var r = root();
    var m = state.mystery;
    if (!r || !m) { renderHub(); return; }
    var c = getChar(state.charId);
    var caseData = mysteryCase();
    var win = m.result === 'win';
    var culprit = mysterySuspect(caseData.culpritId);
    var trueNames = caseData.trueIds.map(function (id) {
      var s = mysterySuspect(id);
      return s ? s.name : '';
    }).filter(Boolean).join('、');

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">' + (win ? '结案' : '这条线不通') + '</div>' +
        '<div class="games-sub">搭档 · ' + esc(charName(c)) + ' · ' + esc(caseData.title) + '</div></div>' +
      '</header>' +
      '<div class="games-result">' +
        avatarHtml(c, 'games-result-ava mystery-result-ava') +
        '<div class="games-result-kicker">' + (win ? '你指认对了' : '指认没有成立') + '</div>' +
        '<div class="games-result-score">' + esc(win ? culprit.name : '没结案') + '</div>' +
        '<div class="games-result-text">' + esc(win ? ('真话是 ' + trueNames + '。') : '你把案卷合上了，但没交出能成立的指认。系统不会标出哪句错，重新查一遍吧。') + '</div>' +
        (win ? '<div class="mystery-reveal"><b>为什么</b><br>' + esc(caseData.explain) + '</div>' : '') +
        '<div class="games-result-actions">' +
          '<button class="games-primary" type="button" onclick="GamesApp.restart()">' + (win ? '再查一遍' : '重新查这个案子') + '</button>' +
          '<button class="games-secondary" type="button" onclick="GamesApp.changeChar()">换个搭档</button>' +
          '<button class="games-secondary" type="button" onclick="GamesApp.exitToHub()">回游戏列表</button>' +
        '</div>' +
      '</div>';
  }

  /* ---------- 谁是卧底 · 5 人局：本地词库，不调用模型 ---------- */

  function ucPlayerAva(p, cls) {
    if (!p) return '';
    if (p.isMe) return '<div class="' + cls + ' is-me"><svg class="uc-me-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.2"/><path d="M5.5 19.5c0-3.6 2.9-6.2 6.5-6.2s6.5 2.6 6.5 6.2"/></svg></div>';
    if (p.char) return avatarHtml(p.char, cls);
    return '<div class="' + cls + '">' + esc(p.name.slice(0, 1) || '?') + '</div>';
  }

  function ucCast() {
    var chars = sortedChars();
    var cast = [];
    var i;
    if (chars.length > 4) {
      for (i = 0; i < 4; i++) {
        var c = chars[(state.ucCastOffset + i) % chars.length];
        cast.push({ id: c.id, name: charName(c), char: c, tag: c.tag || c.intro || '角色' });
      }
      return cast;
    }
    for (i = 0; i < 4; i++) {
      if (chars[i]) {
        var c2 = chars[i];
        cast.push({ id: c2.id, name: charName(c2), char: c2, tag: c2.tag || c2.intro || '角色' });
      } else {
        var npc = UNDERCOVER_NPCS[i % UNDERCOVER_NPCS.length];
        cast.push({ id: npc.id, name: npc.name, char: null, tag: npc.tag });
      }
    }
    return cast;
  }

  function ucPrepHtml() {
    var cast = ucCast();
    var hasNpc = cast.some(function (p) { return !p.char; });
    var html = '<div class="uc-preps">' +
      '<div class="uc-prep-seat is-me">' + ucPlayerAva({ isMe: true }, 'uc-prep-ava') +
        '<div class="uc-prep-name">你</div><div class="uc-prep-tag">本人</div></div>' +
      cast.map(function (p) {
        return '<div class="uc-prep-seat">' + ucPlayerAva(p, 'uc-prep-ava') +
          '<div class="uc-prep-name">' + esc(p.name) + '</div>' +
          '<div class="uc-prep-tag">' + esc(p.tag) + '</div></div>';
      }).join('') +
    '</div>';
    if (sortedChars().length > 4) {
      html += '<button class="uc-shuffle" type="button" id="uc-shuffle">换一批</button>';
    }
    if (hasNpc) {
      html += '<div class="uc-prep-note">角色不够，已用补位补满 5 人。</div>';
    }
    html += '<div class="uc-rules">' +
      '<div class="uc-rules-title">怎么玩</div>' +
      '<div class="uc-rules-row"><b>1</b><span>每个人只看到自己的词，别直接念出来。</span></div>' +
      '<div class="uc-rules-row"><b>2</b><span>按顺序用一句话描述，不能重复别人的说法。</span></div>' +
      '<div class="uc-rules-row"><b>3</b><span>描述完投票，票最多的人出局；卧底出局平民赢，撑到只剩 2 人卧底赢。</span></div>' +
    '</div>';
    return html;
  }

  function ucPlayer(id) {
    var u = state.undercover;
    if (!u) return null;
    for (var i = 0; i < u.players.length; i++) {
      if (u.players[i].id === id) return u.players[i];
    }
    return null;
  }

  function ucOrder(alive) {
    var ai = alive.filter(function (id) { return id !== 'me'; });
    if (!ai.length) return ['me'];
    var mid = Math.floor(ai.length / 2);
    return ai.slice(0, mid).concat(['me']).concat(ai.slice(mid));
  }

  function ucStartGame() {
    var cast = ucCast();
    var pair = UNDERCOVER_PAIRS[Math.floor(Math.random() * UNDERCOVER_PAIRS.length)];
    var players = [{ id: 'me', name: '你', isMe: true, seat: 0, tag: '本人', char: null }];
    cast.forEach(function (p, i) {
      players.push({ id: p.id, name: p.name, isMe: false, seat: i + 1, tag: p.tag, char: p.char });
    });
    var spyIndex = Math.floor(Math.random() * players.length);
    var roles = {};
    var words = {};
    players.forEach(function (p, i) {
      roles[p.id] = i === spyIndex ? 'spy' : 'civil';
      words[p.id] = i === spyIndex ? pair.b : pair.a;
    });
    var firstChar = cast.filter(function (p) { return p.char; })[0];
    if (firstChar) rememberChar(firstChar.id);
    state.undercover = {
      players: players,
      roles: roles,
      words: words,
      pair: pair,
      spyId: players[spyIndex].id,
      alive: players.map(function (p) { return p.id; }),
      round: 0,
      order: [],
      descIndex: 0,
      descriptions: {},
      votes: {},
      tally: {},
      userVote: '',
      awaitingUser: false,
      phase: 'describe',
      lastOut: '',
      outcome: '',
      timerId: null
    };
    state.view = 'undercover';
    renderUndercover();
    ucStartRound();
  }

  function ucStartRound() {
    var u = state.undercover;
    if (!u) return;
    if (u.timerId) clearTimeout(u.timerId);
    u.round += 1;
    u.descriptions = {};
    u.votes = {};
    u.tally = {};
    u.userVote = '';
    u.awaitingUser = false;
    u.phase = 'describe';
    u.descIndex = 0;
    u.lastOut = '';
    u.order = ucOrder(u.alive);
    renderUndercover();
    u.timerId = setTimeout(ucAdvance, 350);
  }

  function ucAiLine(p) {
    var u = state.undercover;
    var role = u.roles[p.id];
    var pool = role === 'spy' ? u.pair.bClues : u.pair.aClues;
    var clue = pool[(u.round + p.seat + (role === 'spy' ? 1 : 0)) % pool.length];
    var lead = UNDERCOVER_LEADS[(p.seat + u.round) % UNDERCOVER_LEADS.length];
    return lead + clue + '。';
  }

  function ucAdvance() {
    var u = state.undercover;
    if (!u || u.phase !== 'describe') return;
    if (u.descIndex >= u.order.length) { ucBeginVote(); return; }
    var id = u.order[u.descIndex];
    if (id === 'me') {
      u.awaitingUser = true;
      renderUndercover();
      return;
    }
    var p = ucPlayer(id);
    if (!p) { u.descIndex += 1; ucAdvance(); return; }
    u.descriptions[id] = ucAiLine(p);
    u.descIndex += 1;
    renderUndercover();
    u.timerId = setTimeout(ucAdvance, 760);
  }

  function ucBeginVote() {
    var u = state.undercover;
    if (!u) return;
    u.phase = 'vote';
    u.awaitingUser = false;
    u.userVote = '';
    renderUndercover();
  }

  function ucUserSubmit() {
    var u = state.undercover;
    if (!u || !u.awaitingUser) return;
    var input = document.getElementById('uc-input');
    var text = input ? input.value.trim() : '';
    if (!text) {
      showToast('先说一句再交');
      if (input) input.focus();
      return;
    }
    if (u.timerId) clearTimeout(u.timerId);
    u.descriptions.me = text;
    u.awaitingUser = false;
    u.descIndex += 1;
    renderUndercover();
    u.timerId = setTimeout(ucAdvance, 650);
  }

  function ucPickVote(id) {
    var u = state.undercover;
    if (!u || u.phase !== 'vote') return;
    if (id === 'me' || u.alive.indexOf(id) < 0) return;
    u.userVote = id;
    document.querySelectorAll('.uc-vote-chip').forEach(function (el) {
      el.classList.toggle('selected', el.getAttribute('data-id') === id);
    });
    var p = ucPlayer(id);
    var btn = document.getElementById('uc-vote-submit');
    if (btn) {
      btn.disabled = false;
      btn.textContent = '投给 ' + (p ? p.name : 'TA');
    }
  }

  function ucAiVote(voterId) {
    var u = state.undercover;
    var candidates = u.alive.filter(function (id) { return id !== voterId; });
    if (!candidates.length) return voterId;
    if (u.roles[voterId] === 'spy') {
      var civs = candidates.filter(function (id) { return u.roles[id] === 'civil'; });
      return civs[Math.floor(Math.random() * civs.length)] || candidates[Math.floor(Math.random() * candidates.length)];
    }
    if (u.spyId && candidates.indexOf(u.spyId) >= 0 && Math.random() < 0.64) return u.spyId;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function ucSubmitVote() {
    var u = state.undercover;
    if (!u || u.phase !== 'vote') return;
    if (!u.userVote) { showToast('先选一个人'); return; }
    u.votes.me = u.userVote;
    u.alive.forEach(function (id) {
      if (id !== 'me') u.votes[id] = ucAiVote(id);
    });
    var tally = {};
    u.alive.forEach(function (id) { tally[id] = 0; });
    Object.keys(u.votes).forEach(function (voter) {
      if (tally[u.votes[voter]] !== undefined) tally[u.votes[voter]] += 1;
    });
    var max = -1;
    var tied = [];
    Object.keys(tally).forEach(function (id) {
      if (tally[id] > max) { max = tally[id]; tied = [id]; }
      else if (tally[id] === max) tied.push(id);
    });
    var outId = tied.length === 1 ? tied[0] : (tied.indexOf(u.userVote) >= 0 ? u.userVote : tied[Math.floor(Math.random() * tied.length)]);
    u.tally = tally;
    u.lastOut = outId;
    u.phase = 'reveal';
    var outRole = u.roles[outId];
    u.alive = u.alive.filter(function (id) { return id !== outId; });
    if (outRole === 'spy') { ucFinish('civil'); return; }
    if (u.alive.length <= 2) { ucFinish('spy'); return; }
    if (outId === 'me') { ucFinish('userOut'); return; }
    renderUndercover();
  }

  function ucFinish(outcome) {
    var u = state.undercover;
    if (!u) return;
    if (u.timerId) clearTimeout(u.timerId);
    u.timerId = null;
    u.outcome = outcome;
    u.phase = 'result';
    state.view = 'undercoverResult';
    renderUndercoverResult();
  }

  function ucVoteListHtml() {
    var u = state.undercover;
    if (!u) return '';
    return u.players.filter(function (p) { return u.votes[p.id]; }).map(function (p) {
      var target = ucPlayer(u.votes[p.id]);
      return '<div class="uc-vote-line"><span>' + esc(p.name) + '</span><em>→</em><span>' + esc(target ? target.name : '?') + '</span></div>';
    }).join('');
  }

  function renderUndercover() {
    var r = root();
    if (!r) return;
    var u = state.undercover;
    if (!u) { renderPrep(); return; }
    state.view = 'undercover';
    var currentId = u.phase === 'describe' ? (u.awaitingUser ? 'me' : u.order[u.descIndex]) : '';
    var seatsHtml = u.players.map(function (p) {
      var alive = u.alive.indexOf(p.id) >= 0;
      var current = p.id === currentId;
      var said = !!u.descriptions[p.id];
      var status = !alive ? '出局' : (u.phase === 'reveal' ? '等待下一轮' : (current ? (p.isMe ? '轮到你' : '正在想') : (u.phase === 'vote' ? '待投票' : (said ? '已发言' : '等待'))));
      return '<div class="uc-seat' + (current ? ' is-current' : '') + (!alive ? ' is-out' : '') + (p.isMe ? ' is-me' : '') + '">' +
        ucPlayerAva(p, 'uc-seat-ava') +
        '<div class="uc-seat-name">' + esc(p.name) + '</div>' +
        '<div class="uc-seat-state">' + status + '</div>' +
      '</div>';
    }).join('');

    var logHtml = u.order.filter(function (id) { return !!u.descriptions[id]; }).map(function (id) {
      var p = ucPlayer(id);
      if (!p) return '';
      return '<div class="uc-msg' + (p.isMe ? ' is-me' : '') + '">' +
        ucPlayerAva(p, 'uc-msg-ava') +
        '<div class="uc-msg-main"><div class="uc-msg-head"><span class="uc-msg-name">' + esc(p.name) + '</span>' +
          '<span class="uc-msg-tag">' + esc(p.isMe ? '本人' : p.tag) + '</span></div>' +
          '<div class="uc-msg-bubble">' + esc(u.descriptions[id]) + '</div></div>' +
      '</div>';
    }).join('');

    var actionHtml = '';
    if (u.phase === 'describe') {
      if (u.awaitingUser) {
        actionHtml = '<div class="uc-compose">' +
          '<input class="uc-input" id="uc-input" type="text" maxlength="60" autocomplete="off" placeholder="用一句话描述你的词…">' +
          '<button class="uc-send" id="uc-send" type="button">说完了</button>' +
        '</div><div class="uc-compose-hint">别直接说出词。说完后其他人会接着描述。</div>';
      } else {
        var next = ucPlayer(u.order[u.descIndex]);
        actionHtml = '<div class="uc-waiting"><span class="uc-pulse"></span>' + esc(next ? next.name : '下一位') + ' 正在想…</div>';
      }
    } else if (u.phase === 'vote') {
      var chips = u.alive.filter(function (id) { return id !== 'me'; }).map(function (id) {
        var p = ucPlayer(id);
        if (!p) return '';
        return '<button class="uc-vote-chip' + (u.userVote === id ? ' selected' : '') + '" type="button" data-id="' + esc(id) + '">' +
          ucPlayerAva(p, 'uc-vote-ava') + '<span>' + esc(p.name) + '</span></button>';
      }).join('');
      actionHtml = '<div class="uc-vote">' +
        '<div class="uc-vote-title">投票</div>' +
        '<div class="uc-vote-desc">选出你觉得拿到不同词的人。你投谁？</div>' +
        '<div class="uc-vote-chips">' + chips + '</div>' +
        '<button class="uc-primary" id="uc-vote-submit" type="button" disabled>投给 TA</button>' +
      '</div>';
    } else if (u.phase === 'reveal') {
      var out = ucPlayer(u.lastOut);
      actionHtml = '<div class="uc-reveal">' +
        '<div class="uc-reveal-title">' + esc(out ? out.name : '有人') + ' 出局</div>' +
        '<div class="uc-reveal-sub">TA 的词是「' + esc(u.words[u.lastOut]) + '」</div>' +
        '<div class="uc-vote-list">' + ucVoteListHtml() + '</div>' +
        '<button class="uc-primary" id="uc-next" type="button">继续下一轮</button>' +
      '</div>';
    }

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">谁是卧底</div>' +
        '<div class="games-sub">第 ' + u.round + ' 轮 · ' + u.alive.length + ' 人 · 1 个卧底</div></div>' +
      '</header>' +
      '<div class="games-undercover">' +
        '<div class="uc-word-card">' +
          '<div class="uc-word-label">你的词 · 只有你看得到</div>' +
          '<div class="uc-word">' + esc(u.words.me) + '</div>' +
          '<div class="uc-word-hint">别直接念出来。描述它，但别太明显。</div>' +
        '</div>' +
        '<div class="uc-table">' + seatsHtml + '</div>' +
        '<div class="uc-log-card">' +
          '<div class="uc-log-head"><span>第 ' + u.round + ' 轮</span><span>' + u.alive.length + ' 人存活</span></div>' +
          '<div class="uc-log">' + (logHtml || '<div class="uc-empty">还没有人说话。</div>') + '</div>' +
        '</div>' +
        actionHtml +
      '</div>';

    var send = r.querySelector('#uc-send');
    if (send) send.addEventListener('click', ucUserSubmit);
    var input = r.querySelector('#uc-input');
    if (input) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); ucUserSubmit(); }
    });
    r.querySelectorAll('.uc-vote-chip').forEach(function (el) {
      el.addEventListener('click', function () { ucPickVote(el.getAttribute('data-id')); });
    });
    var voteBtn = r.querySelector('#uc-vote-submit');
    if (voteBtn) voteBtn.addEventListener('click', ucSubmitVote);
    var nextBtn = r.querySelector('#uc-next');
    if (nextBtn) nextBtn.addEventListener('click', ucStartRound);

    if (u.phase !== 'describe' || u.descIndex > 0 || u.awaitingUser) {
      var scroller = r.querySelector('.games-undercover');
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    }
  }

  function renderUndercoverResult() {
    var r = root();
    if (!r) return;
    var u = state.undercover;
    if (!u) { state.view = 'hub'; renderHub(); return; }
    var spy = ucPlayer(u.spyId);
    var outcome = u.outcome;
    var title = outcome === 'civil' ? '平民赢了' : (outcome === 'spy' ? '卧底赢了' : '你出局了');
    var kicker = outcome === 'civil' ? '卧底被投出' : (outcome === 'spy' ? '卧底藏到了最后' : '你先出局了');
    var text = outcome === 'userOut'
      ? '这局的卧底是 ' + (spy ? spy.name : '卧底') + '。'
      : '平民词「' + u.pair.a + '」 · 卧底词「' + u.pair.b + '」。';
    var roster = u.players.map(function (p) {
      var role = u.roles[p.id] === 'spy' ? '卧底' : '平民';
      var out = u.alive.indexOf(p.id) < 0 ? ' · 出局' : '';
      return '<div class="uc-result-chip' + (p.isMe ? ' is-me' : '') + (u.roles[p.id] === 'spy' ? ' is-spy' : '') + '">' +
        ucPlayerAva(p, 'uc-result-ava') + '<span>' + esc(p.name) + '</span><em>' + role + out + '</em></div>';
    }).join('');
    state.view = 'undercoverResult';
    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">' + title + '</div><div class="games-sub">第 ' + u.round + ' 轮 · 5 人局</div></div>' +
      '</header>' +
      '<div class="games-result">' +
        '<div class="games-result-kicker">' + kicker + '</div>' +
        '<div class="games-result-score">' + esc(spy ? spy.name : '卧底') + '</div>' +
        '<div class="games-result-text">' + esc(text) + '</div>' +
        '<div class="uc-result-roster">' + roster + '</div>' +
        '<div class="games-result-actions">' +
          '<button class="games-primary" type="button" onclick="GamesApp.restart()">再来一局</button>' +
          '<button class="games-secondary" type="button" onclick="GamesApp.changeChar()">换个阵容</button>' +
          '<button class="games-secondary" type="button" onclick="GamesApp.exitToHub()">回游戏列表</button>' +
        '</div>' +
      '</div>';
  }

  function renderHub() {
    var r = root();
    if (!r) return;
    state.view = 'hub';
    state.gameId = '';
    stopGame(true);
    var playable = GAME_ORDER.filter(function (id) { return GAME_DEFS[id] && GAME_DEFS[id].playable; });
    var rec = lastRecord();
    var recChar = rec ? getChar(rec.charId) : null;
    var recGame = rec && GAME_DEFS[rec.gameId];
    var recentLine = rec && recChar
      ? '上次和 ' + esc(charName(recChar)) + ' 玩「' + esc(recGame ? recGame.name : '游戏') + '」，猜中 ' + esc(rec.score) + '/' + esc(rec.total)
      : '';

    var cardsHtml = playable.map(function (id) {
      var g = GAME_DEFS[id];
      return '<div class="games-card" data-game="' + esc(g.id) + '">' +
        '<div class="games-card-icon">' + gameIcon(g.id) + '</div>' +
        '<div class="games-card-main">' +
          '<div class="games-card-name">' + esc(g.name) + '<span class="games-card-badge on">可以玩</span></div>' +
          '<div class="games-card-desc">' + esc(g.desc) + '</div>' +
          '<div class="games-card-foot"><span>' + esc(g.short) + '</span><span>·</span><span>' + esc(g.meta || '') + '</span></div>' +
        '</div>' +
        '<div class="games-card-play"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 5.5l10 6.5-10 6.5z"/></svg></div>' +
      '</div>';
    }).join('');

    var nextHtml = GAME_ORDER.filter(function (id) { return GAME_DEFS[id] && !GAME_DEFS[id].playable; }).map(function (id) {
      var g = GAME_DEFS[id];
      return '<div class="games-upnext-item">' +
        '<div class="games-upnext-icon">' + gameIcon(id) + '</div>' +
        '<div><div class="games-upnext-name">' + esc(g.name) + '</div>' +
        '<div class="games-upnext-state">' + esc(g.short) + ' · 制作中</div></div>' +
        '</div>';
    }).join('');

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.close()" aria-label="返回桌面">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">游戏</div><div class="games-sub">和角色玩一局，不用联机</div></div>' +
      '</header>' +
      '<div class="games-body">' +
        '<div class="games-hero"><h1>和角色，<br>来一局</h1><p>选一个游戏，进去再选角色。每一局都只在这台手机上。</p></div>' +
        '<div class="games-section-label">现在能玩</div>' +
        '<div class="games-cards">' + cardsHtml + '</div>' +
        (recentLine ? '<div class="games-recent-line">' + recentLine + '</div>' : '') +
        '<div class="games-section-label">接下来</div>' +
        '<div class="games-upnext">' + nextHtml + '</div>' +
      '</div>';

    r.querySelectorAll('.games-card[data-game]').forEach(function (card) {
      card.addEventListener('click', function () {
        var id = card.getAttribute('data-game');
        if (!GAME_DEFS[id] || !GAME_DEFS[id].playable) {
          showToast('这个还在做');
          return;
        }
        state.gameId = id;
        if ((id === 'werewolf' || id === 'scriptmurder') && window.SocialGames) {
          state.view = 'playing';
          state.invited = false;
          window.SocialGames.start(id);
          return;
        }
        if (id === 'twentyq' && window.TwentyQGame) {
          state.view = 'playing';
          state.invited = false;
          window.TwentyQGame.start();
          return;
        }
        state.invited = state.context === 'chat' || state.context === 'invite';
        renderPrep();
      });
    });
  }

  function renderPrep() {
    var r = root();
    if (!r) return;
    var g = GAME_DEFS[state.gameId];
    if (!g || !g.playable) { renderHub(); return; }
    state.view = 'prep';
    stopGame(true);

    state.chars = sortedChars();
    if (!state.charId || !getChar(state.charId)) {
      state.charId = state.chars.length ? state.chars[0].id : '';
    }
    var isGo = state.gameId === 'go';
    var isMystery = state.gameId === 'mystery';
    var isUndercover = state.gameId === 'undercover';
    var isDrawTogether = state.gameId === 'drawtogether';
    var solo = isGo && goIsSolo(state.goMode);
    state.chars = sortedChars();
    if (solo) {
      state.charId = '';
    } else if (!state.charId || !getChar(state.charId)) {
      state.charId = state.chars.length ? state.chars[0].id : '';
    }
    var selected = solo ? null : getChar(state.charId);
    var imageApi = resolveGameImageApi();
    var hasAI = (isGo || isMystery || isUndercover) ? true : ((state.gameId === 'drawguess' || isDrawTogether)
      ? !!(imageApi.apiKey && imageApi.model)
      : !!(resolveGameApi().apiKey));
    var invited = !isUndercover && !solo && !!state.invited && !!selected;
    var recent = recentIds();
    var prepLine;
    if (solo) prepLine = '自己玩，不用选角色，选个玩法直接开始。';
    else if (isGo) prepLine = '和 TA 下就一人一手。';
    else if (isMystery) prepLine = '选一个角色当搭档。TA 只陪你看案卷，不演嫌疑人。';
    else if (isUndercover) prepLine = '五个人，一个卧底。每个人只看到自己的词。';
    else if (state.gameId === 'drawguess') {
      prepLine = hasAI ? '开局后 TA 会先画一张图，你再用文字猜。' : '还没配置游戏生图模型，开局后会提示你去设置里填。';
    } else if (isDrawTogether) {
      prepLine = hasAI ? '你画一半，TA 画另一半。画的时候互相看不见，完成才揭晓。' : '还没配置游戏生图模型，开始后会提示你去设置里填。';
    } else {
      prepLine = hasAI ? '开局后由 TA 来猜，词只有你看得到。' : '还没配置模型 API，开始后会提示你去设置里填 Key。';
    }

    var rolesHtml = solo ? '' : state.chars.map(function (c) {
      var on = c.id === state.charId;
      return '<div class="games-role' + (on ? ' selected' : '') + '" data-char="' + esc(c.id) + '">' +
        avatarHtml(c, 'games-role-ava') +
        '<div class="games-role-main"><div class="games-role-name">' + esc(charName(c)) + '</div>' +
        '<div class="games-role-tag">' + esc(c.tag || c.intro || '和 TA 玩一局') + '</div></div>' +
        '<div class="games-role-check">' + (on ? '✓' : '') + '</div>' +
      '</div>';
    }).join('');

    if (isUndercover) rolesHtml = ucPrepHtml();

    var goModesHtml = isGo ? '<div class="games-go-modes">' + GO_MODE_ORDER.map(function (id) {
      var m = GO_MODE_DEFS[id];
      var on = state.goMode === id;
      var descHtml = m.descLines ? m.descLines.map(esc).join('<br>') : esc(m.desc);
      return '<button class="games-go-mode' + (on ? ' selected' : '') + '" type="button" data-go-mode="' + esc(id) + '">' +
        '<div class="games-go-mode-top"><span class="games-go-mode-name">' + esc(m.name) + '</span>' +
        '<span class="games-go-mode-tag">' + esc(m.tag) + '</span></div>' +
        '<div class="games-go-mode-desc">' + descHtml + '</div>' +
      '</button>';
    }).join('') + '</div>' : '';

    if (!solo && !rolesHtml) {
      rolesHtml = '<div class="games-empty">还没有角色。<br>先去微信里加一个角色，再回来玩。</div>';
    }

    var inviteHtml = invited
      ? '<div class="games-invite">' + avatarHtml(selected, 'games-invite-ava') +
          '<div style="flex:1;min-width:0"><div class="games-invite-title">' + esc(charName(selected)) + ' 想和你玩一局</div>' +
          '<div class="games-invite-desc">「' + esc(g.name) + '」已经准备好了，点开始就算接受邀请。</div></div></div>'
      : '';

    var startText = invited ? '接受邀请，开始' : (isMystery ? '进入案卷' : (isUndercover ? '入座开局' : (isDrawTogether ? '进入画室' : '开始游戏')));
    var canStart = isUndercover ? true : (solo || (!!state.charId && state.chars.length > 0));
    var secondary = !isUndercover && state.context === 'desktop' && (!isGo || state.goMode === 'newbie' || state.goMode === 'advanced')
      ? '<button class="games-secondary" type="button" id="games-invite-btn">让 TA 发邀请到聊天</button>'
      : '';

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">' + esc(g.name) + '</div><div class="games-sub">' + (isGo ? '选玩法，准备开局' : (isMystery ? '选搭档，准备查案' : (isUndercover ? '选阵容，准备入座' : (isDrawTogether ? '选搭档，准备画画' : '选择角色，准备开局')))) + '</div></div>' +
      '</header>' +
      '<div class="games-prep">' +
        '<div class="games-prep-body">' +
          inviteHtml +
          (isUndercover
            ? '<div class="games-prep-title">本局阵容</div>' +
              '<div class="games-prep-desc">' + esc(g.prepDesc) + '</div>' + rolesHtml
            : (isGo ? '<div class="games-prep-title">怎么玩？</div>' + goModesHtml : '') +
              (solo ? '' :
                '<div class="games-prep-title">' + (isGo ? '和谁下？' : (isMystery ? '和谁一起查？' : '和谁玩？')) + '</div>' +
                '<div class="games-prep-desc">' + esc(isGo ? '选一个角色，和 TA 一人一手。' : (g.prepDesc || g.desc)) + '</div>' +
                '<div class="games-roles">' + rolesHtml + '</div>')) +
          '<div class="games-recent-line">' + esc(prepLine) + '</div>' +
        '</div>' +
        '<div class="games-footer">' +
          '<button class="games-primary" type="button" id="games-start-btn"' + (canStart ? '' : ' disabled') + '>' + esc(startText) + '</button>' +
          secondary +
        '</div>' +
      '</div>';

    r.querySelectorAll('.games-role').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-char');
        if (!id || id === state.charId) return;
        state.charId = id;
        // 换人就不再是原来那个角色的邀请，避免横幅写着新角色“想和你玩”
        state.invited = false;
        renderPrep();
      });
    });

    r.querySelectorAll('.games-go-mode').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-go-mode');
        if (!GO_MODE_DEFS[id] || id === state.goMode) return;
        state.goMode = id;
        renderPrep();
      });
    });

    var shuffleBtn = r.querySelector('#uc-shuffle');
    if (shuffleBtn) shuffleBtn.addEventListener('click', function () {
      state.ucCastOffset += 1;
      renderPrep();
    });

    var startBtn = r.querySelector('#games-start-btn');
    if (startBtn) startBtn.addEventListener('click', function () { startGame(); });

    var inviteBtn = r.querySelector('#games-invite-btn');
    if (inviteBtn) inviteBtn.addEventListener('click', sendInviteToChat);
  }

  function startGame() {
    if (state.gameId === 'go') {
      if (!goIsSolo(state.goMode)) {
        var goChar = getChar(state.charId);
        if (!goChar) { showToast('先选一个角色'); return; }
        rememberChar(goChar.id);
      }
      goStartGame();
      return;
    }
    if (state.gameId === 'mystery') {
      mysteryStartGame();
      return;
    }
    if (state.gameId === 'undercover') {
      ucStartGame();
      return;
    }
    if (state.gameId === 'drawtogether') {
      var dtChar = getChar(state.charId);
      if (!dtChar) { showToast('先选一个角色'); return; }
      rememberChar(dtChar.id);
      dtStart(dtChar);
      return;
    }
    var c = getChar(state.charId);
    if (!c) { showToast('先选一个角色'); return; }
    rememberChar(c.id);
    state.game = {
      score: 0,
      round: 0,
      total: ROUND_TOTAL,
      word: '',
      hint: '',
      used: [],
      log: [],
      attempts: 0,
      thinking: false,
      roundOver: false,
      finished: false,
      deadline: 0,
      timerId: null,
      nextId: null,
      imageUrl: '',
      imageLoading: false,
      imageError: ''
    };
    state.view = 'playing';
    renderPlaying();
    nextRound();
  }

  function renderPlaying() {
    var r = root();
    if (!r) return;

    if (state.gameId === 'undercover') {
      renderUndercover();
      return;
    }

    var c = getChar(state.charId);
    if (!c) { renderPrep(); return; }
    var g = GAME_DEFS[state.gameId] || GAME_DEFS.wordguess;

    if (state.gameId === 'mystery') {
      renderMystery();
      return;
    }

    if (state.gameId === 'go') {
      renderGoPlaying();
      return;
    }

    if (state.gameId === 'drawguess') {
      renderDrawPlaying(c, g);
      return;
    }

    if (state.gameId === 'drawtogether') {
      dtRender();
      return;
    }

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">' + esc(g.name) + '</div><div class="games-sub">' + esc(g.short) + '</div></div>' +
      '</header>' +
      '<div class="games-play">' +
        '<div class="games-play-head">' +
          avatarHtml(c, 'games-status-ava') +
          '<div class="games-status-main"><div class="games-status-name">' + esc(charName(c)) + '</div>' +
          '<div class="games-status-sub" id="gw-round-sub">第 1 / ' + ROUND_TOTAL + ' 个词</div></div>' +
          '<div class="games-status-score"><div class="games-score-num" id="gw-score">0</div><div class="games-score-label">猜中</div></div>' +
        '</div>' +
        '<div class="games-timer-row">' +
          '<div class="games-timer-bar"><div class="games-timer-fill" id="gw-timer-fill"></div></div>' +
          '<div class="games-timer-text" id="gw-timer-text">01:15</div>' +
        '</div>' +
        '<div class="games-secret">' +
          '<div class="games-secret-label">你要描述的词 · 只有你看得到</div>' +
          '<div class="games-secret-word" id="gw-secret-word">—</div>' +
          '<div class="games-secret-hint" id="gw-secret-hint">别直接说出这个词，用描述让 TA 猜。</div>' +
        '</div>' +
        '<div class="games-log" id="gw-log"></div>' +
        '<div class="games-skip-row"><button class="games-skip" type="button" id="gw-skip">跳过这个词</button></div>' +
        '<div class="games-inputbar">' +
          '<input class="games-input" id="gw-input" type="text" autocomplete="off" placeholder="描述给 TA 听…">' +
          '<button class="games-send" type="button" id="gw-send">发送</button>' +
        '</div>' +
      '</div>';

    state.dom = {
      log: r.querySelector('#gw-log'),
      secretWord: r.querySelector('#gw-secret-word'),
      secretHint: r.querySelector('#gw-secret-hint'),
      timerFill: r.querySelector('#gw-timer-fill'),
      timerText: r.querySelector('#gw-timer-text'),
      score: r.querySelector('#gw-score'),
      roundSub: r.querySelector('#gw-round-sub'),
      input: r.querySelector('#gw-input'),
      send: r.querySelector('#gw-send'),
      skip: r.querySelector('#gw-skip')
    };

    state.dom.send.addEventListener('click', submitClue);
    state.dom.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitClue();
      }
    });
    state.dom.skip.addEventListener('click', function () { loseRound('你跳过了这个词'); });
  }

  function renderDrawPlaying(c, g) {
    var r = root();
    if (!r) return;
    var game = state.game;
    if (!game) return;
    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">' + esc(g.name) + '</div><div class="games-sub">' + esc(g.short) + '</div></div>' +
      '</header>' +
      '<div class="games-play">' +
        '<div class="games-play-head">' +
          avatarHtml(c, 'games-status-ava') +
          '<div class="games-status-main"><div class="games-status-name">' + esc(charName(c)) + '</div>' +
          '<div class="games-status-sub" id="dg-round-sub">第 ' + Math.max(1, game.round) + ' / ' + ROUND_TOTAL + ' 张</div></div>' +
          '<div class="games-status-score"><div class="games-score-num" id="dg-score">' + esc(game.score) + '</div><div class="games-score-label">猜中</div></div>' +
        '</div>' +
        '<div class="games-timer-row">' +
          '<div class="games-timer-bar"><div class="games-timer-fill" id="dg-timer-fill"></div></div>' +
          '<div class="games-timer-text" id="dg-timer-text">01:15</div>' +
        '</div>' +
        '<div class="games-draw-card">' +
          '<div class="games-draw-stage">' +
            '<div class="games-draw-loading" id="dg-loading"><div class="games-draw-spinner"></div><div>TA 正在画…</div></div>' +
            '<img class="games-draw-img" id="dg-image" alt="TA 画的图" style="display:none;">' +
            '<div class="games-draw-error" id="dg-error" style="display:none;">' +
              '<div class="games-draw-error-text" id="dg-error-text">这张没画出来</div>' +
              '<button class="games-draw-retry" type="button" id="dg-retry">重画一张</button>' +
            '</div>' +
          '</div>' +
          '<div class="games-draw-caption" id="dg-caption">TA 正在画…</div>' +
        '</div>' +
        '<div class="games-log" id="dg-log"></div>' +
        '<div class="games-skip-row"><button class="games-skip" type="button" id="dg-skip">跳过这张图</button></div>' +
        '<div class="games-inputbar">' +
          '<input class="games-input" id="dg-input" type="text" autocomplete="off" placeholder="你猜 TA 画的是什么…">' +
          '<button class="games-send" type="button" id="dg-send">发送</button>' +
        '</div>' +
      '</div>';

    state.dom = {
      log: r.querySelector('#dg-log'),
      timerFill: r.querySelector('#dg-timer-fill'),
      timerText: r.querySelector('#dg-timer-text'),
      score: r.querySelector('#dg-score'),
      roundSub: r.querySelector('#dg-round-sub'),
      input: r.querySelector('#dg-input'),
      send: r.querySelector('#dg-send'),
      skip: r.querySelector('#dg-skip'),
      drawImage: r.querySelector('#dg-image'),
      drawLoading: r.querySelector('#dg-loading'),
      drawError: r.querySelector('#dg-error'),
      drawErrorText: r.querySelector('#dg-error-text'),
      drawRetry: r.querySelector('#dg-retry'),
      drawCaption: r.querySelector('#dg-caption')
    };

    state.dom.send.addEventListener('click', submitDrawGuess);
    state.dom.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitDrawGuess();
      }
    });
    state.dom.skip.addEventListener('click', function () { loseRound('你跳过了这张图'); });
    state.dom.drawRetry.addEventListener('click', function () { loadRoundImage(); });
    state.dom.drawImage.addEventListener('error', function () {
      if (!game || !game.imageUrl) return;
      game.imageUrl = '';
      game.imageError = '图片没有加载出来，重画一张试试';
      updateDrawStage();
    });
    updateDrawStage();
  }

  function updateDrawStage() {
    var game = state.game;
    if (!game || !state.dom) return;
    var d = state.dom;
    var loading = !!game.imageLoading;
    var error = String(game.imageError || '');
    var url = String(game.imageUrl || '');
    if (d.drawLoading) d.drawLoading.style.display = loading ? 'flex' : 'none';
    if (d.drawError) d.drawError.style.display = error ? 'flex' : 'none';
    if (d.drawErrorText) d.drawErrorText.textContent = error;
    if (d.drawImage) {
      d.drawImage.style.display = url ? 'block' : 'none';
      if (url && d.drawImage.getAttribute('src') !== url) d.drawImage.src = url;
    }
    if (d.drawCaption) {
      d.drawCaption.textContent = game.roundOver
        ? '答案是「' + (game.word || '—') + '」'
        : loading ? 'TA 正在画…'
        : error ? 'TA 这次没画出来'
        : url ? 'TA 画好了，猜猜看'
        : '准备画画…';
    }
    var blocked = loading || !!error || game.roundOver || game.finished || !url;
    if (d.input) d.input.disabled = blocked;
    if (d.send) d.send.disabled = blocked;
    if (d.roundSub) d.roundSub.textContent = '第 ' + Math.max(1, game.round) + ' / ' + ROUND_TOTAL + ' 张';
    if (d.score) d.score.textContent = String(game.score);
  }

  // ===== 默契画画：一人一半，互相看不见 =====
  function dtThemeById(id) {
    for (var i = 0; i < DT_THEMES.length; i++) {
      if (DT_THEMES[i].id === id) return DT_THEMES[i];
    }
    return DT_THEMES[0];
  }

  function dtRandomThemeId(exclude) {
    var pool = DT_THEMES.filter(function (t) { return t.id !== exclude; });
    if (!pool.length) pool = DT_THEMES.slice();
    return pool[Math.floor(Math.random() * pool.length)].id;
  }

  function dtSideName(side) {
    return side === 'top' ? '上半' : '下半';
  }

  function dtOtherSide(side) {
    return side === 'top' ? 'bottom' : 'top';
  }

  function dtHeader(sub) {
    return '<header class="games-header dt-header">' +
      '<button class="games-back" type="button" onclick="GamesApp.dtBack()" aria-label="返回">‹</button>' +
      '<div class="games-title-wrap"><div class="games-title">默契画画</div><div class="games-sub">' + esc(sub) + '</div></div>' +
      '<div class="dt-header-stamp" aria-hidden="true">盲画</div>' +
    '</header>';
  }

  function dtStart(c) {
    if (state.drawtogether) dtCleanup();
    state.drawtogether = {
      themeId: dtRandomThemeId(''),
      side: '',
      aiSide: '',
      phase: 'theme',
      aiStatus: 'idle',
      aiImage: '',
      aiError: '',
      userDone: false,
      revealed: false,
      strokes: [],
      chat: [],
      resultSrc: '',
      verdict: '',
      saved: false,
      shared: false,
      eraser: false,
      pointerId: null,
      genAbort: null,
      chatAbort: null,
      chatBusy: false,
      canvasPx: 0,
      brushPx: 4,
      eraserPx: 14,
      dom: null,
      _ro: null
    };
    state.view = 'playing';
    state.gameId = 'drawtogether';
    state.charId = c.id;
    dtRender();
  }

  function dtRender() {
    var dt = state.drawtogether;
    if (!dt) { renderPrep(); return; }
    var r = root();
    if (!r) return;
    r.classList.add('is-dt');
    dt.dom = null;
    if (dt.phase === 'theme') { dtRenderTheme(); return; }
    if (dt.phase === 'bank') { dtRenderBank(); return; }
    if (dt.phase === 'side') { dtRenderSide(); return; }
    if (dt.phase === 'result' && dt.resultSrc) { dtRenderResult(); return; }
    dtRenderDrawing();
  }

  function dtBack() {
    var dt = state.drawtogether;
    if (!dt) { GamesApp.exitToHub(); return; }
    if (dt.phase === 'bank' || dt.phase === 'side') {
      dt.phase = 'theme';
      dtRender();
      return;
    }
    if (dt.phase === 'drawing') {
      if ((dt.strokes && dt.strokes.length) || dt.userDone) {
        if (!window.confirm('画还没拼完，要退出吗？')) return;
      }
      GamesApp.exitToHub();
      return;
    }
    GamesApp.exitToHub();
  }

  function dtRenderTheme() {
    var dt = state.drawtogether;
    if (!dt) return;
    var r = root();
    if (!r) return;
    dt.phase = 'theme';
    var theme = dtThemeById(dt.themeId);
    r.innerHTML = dtHeader('一人一半，拼成一张') +
      '<div class="dt-world dt-home-world">' +
        '<div class="dt-home">' +
          '<div class="dt-home-kicker">绘画主题</div>' +
          '<div class="dt-theme-note">' +
            '<span class="dt-theme-tape"></span>' +
            '<div class="dt-theme-name">' + esc(theme.name) + '</div>' +
            '<div class="dt-theme-sub">上下各画一半</div>' +
          '</div>' +
          '<button class="dt-random" type="button" id="dt-random">换个主题 <span>↻</span></button>' +
          '<div class="dt-home-tip">你画一半，TA 画另一半。<br>画的时候互相看不见，完成才揭晓。</div>' +
          '<div class="dt-home-actions">' +
            '<button class="dt-btn ghost" type="button" id="dt-bank">查看题库</button>' +
            '<button class="dt-btn primary" type="button" id="dt-go">开始画</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    var random = r.querySelector('#dt-random');
    if (random) random.addEventListener('click', function () {
      dt.themeId = dtRandomThemeId(dt.themeId);
      dtRenderTheme();
    });
    var bank = r.querySelector('#dt-bank');
    if (bank) bank.addEventListener('click', function () {
      dt.phase = 'bank';
      dtRenderBank();
    });
    var go = r.querySelector('#dt-go');
    if (go) go.addEventListener('click', function () {
      dt.phase = 'side';
      dtRenderSide();
    });
  }

  function dtRenderBank() {
    var dt = state.drawtogether;
    if (!dt) return;
    var r = root();
    if (!r) return;
    dt.phase = 'bank';
    var cards = DT_THEMES.map(function (t) {
      var on = t.id === dt.themeId;
      return '<button class="dt-theme-card' + (on ? ' selected' : '') + '" type="button" data-theme="' + esc(t.id) + '">' +
        '<span class="dt-theme-tape"></span>' +
        '<span class="dt-theme-name">' + esc(t.name) + '</span>' +
        '<span class="dt-theme-dot"></span>' +
      '</button>';
    }).join('');
    r.innerHTML = dtHeader('选一个想画的') +
      '<div class="dt-world dt-bank-world">' +
        '<div class="dt-bank-head">“选一个绘画主题吧”</div>' +
        '<div class="dt-theme-grid">' + cards + '</div>' +
        '<button class="dt-btn primary dt-bank-go" type="button" id="dt-bank-go">用这个主题</button>' +
      '</div>';
    r.querySelectorAll('.dt-theme-card').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-theme');
        if (!id || id === dt.themeId) return;
        dt.themeId = id;
        dtRenderBank();
      });
    });
    var bankGo = r.querySelector('#dt-bank-go');
    if (bankGo) bankGo.addEventListener('click', function () {
      dt.phase = 'side';
      dtRenderSide();
    });
  }

  function dtRenderSide() {
    var dt = state.drawtogether;
    if (!dt) return;
    var r = root();
    if (!r) return;
    dt.phase = 'side';
    var theme = dtThemeById(dt.themeId);
    function card(side) {
      var on = dt.side === side;
      return '<button class="dt-side-card ' + side + (on ? ' selected' : '') + '" type="button" data-side="' + side + '">' +
        '<span class="dt-side-tag">' + (side === 'top' ? '上' : '下') + '</span>' +
        '<span class="dt-side-empty">' + (on ? '就画这里' : '我画' + dtSideName(side)) + '</span>' +
        '<span class="dt-side-dash"></span>' +
      '</button>';
    }
    r.innerHTML = dtHeader('你画哪一半？') +
      '<div class="dt-world dt-side-world">' +
        '<div class="dt-side-theme">主题 · ' + esc(theme.name) + '</div>' +
        '<div class="dt-side-stage">' +
          card('top') +
          '<div class="dt-side-middle">选择你想画的那一半</div>' +
          card('bottom') +
        '</div>' +
        '<button class="dt-btn primary dt-side-go" type="button" id="dt-side-go"' + (dt.side ? '' : ' disabled') + '>就这样画</button>' +
      '</div>';
    r.querySelectorAll('.dt-side-card').forEach(function (el) {
      el.addEventListener('click', function () {
        var side = el.getAttribute('data-side');
        if (side !== 'top' && side !== 'bottom') return;
        dt.side = side;
        dtRenderSide();
      });
    });
    var sideGo = r.querySelector('#dt-side-go');
    if (sideGo) sideGo.addEventListener('click', function () {
      if (!dt.side) { showToast('先选上边或下边'); return; }
      dtEnterDrawing();
    });
  }

  function dtChatHtml() {
    return '<div class="dt-chat" id="dt-chat">' +
      '<div class="dt-chat-log" id="dt-chat-log"></div>' +
      '<div class="dt-chat-bar">' +
        '<input class="dt-chat-input" id="dt-chat-input" type="text" autocomplete="off" placeholder="和 TA 说一句…">' +
        '<button class="dt-chat-send" type="button" id="dt-chat-send">发送</button>' +
      '</div>' +
    '</div>';
  }

  function dtRenderDrawing() {
    var dt = state.drawtogether;
    if (!dt) return;
    var c = getChar(state.charId);
    if (!c) { renderPrep(); return; }
    var r = root();
    if (!r) return;
    dt.phase = 'drawing';
    var theme = dtThemeById(dt.themeId);
    var userSide = dtSideName(dt.side);
    var aiSide = dtSideName(dt.aiSide || dtOtherSide(dt.side));
    dt.aiSide = dt.aiSide || dtOtherSide(dt.side);
    r.innerHTML = dtHeader('你画' + userSide + ' · TA 画' + aiSide) +
      '<div class="dt-world dt-draw-world">' +
        '<div class="dt-draw-meta">' +
          '<div class="dt-theme-chip"><span>主题</span><strong>' + esc(theme.name) + '</strong></div>' +
          '<div class="dt-ai-status" id="dt-ai-status"></div>' +
        '</div>' +
        '<div class="dt-paper" id="dt-paper">' +
          '<div class="dt-paper-grid"></div>' +
          '<canvas class="dt-canvas" id="dt-canvas"></canvas>' +
          '<div class="dt-ai-half ' + dt.aiSide + '" id="dt-ai-half">' +
            '<div class="dt-ai-placeholder" id="dt-ai-placeholder"></div>' +
          '</div>' +
          '<div class="dt-seam" aria-hidden="true"></div>' +
          '<div class="dt-user-tag ' + dt.side + '">你画' + userSide + '</div>' +
        '</div>' +
        '<div class="dt-tools">' +
          '<button class="dt-tool' + (dt.eraser ? ' active' : '') + '" type="button" id="dt-eraser" aria-label="橡皮">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16l7-7 4 4-7 7H7z"/><path d="M10 19h7"/></svg><span>橡皮</span>' +
          '</button>' +
          '<button class="dt-tool" type="button" id="dt-undo" aria-label="撤销">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7L5 11l4 4"/><path d="M5 11h8a4 4 0 0 1 4 4v2"/></svg><span>撤销</span>' +
          '</button>' +
          '<button class="dt-tool" type="button" id="dt-clear" aria-label="清空">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12M9 7V5h6v2M8 7l1 12h6l1-12"/></svg><span>清空</span>' +
          '</button>' +
          '<button class="dt-done" type="button" id="dt-done">我好了</button>' +
        '</div>' +
        dtChatHtml() +
      '</div>';
    dt.dom = {
      paper: r.querySelector('#dt-paper'),
      canvas: r.querySelector('#dt-canvas'),
      aiHalf: r.querySelector('#dt-ai-half'),
      aiPlaceholder: r.querySelector('#dt-ai-placeholder'),
      aiStatus: r.querySelector('#dt-ai-status'),
      eraser: r.querySelector('#dt-eraser'),
      undo: r.querySelector('#dt-undo'),
      clear: r.querySelector('#dt-clear'),
      done: r.querySelector('#dt-done'),
      chatLog: r.querySelector('#dt-chat-log'),
      chatInput: r.querySelector('#dt-chat-input'),
      chatSend: r.querySelector('#dt-chat-send')
    };
    dtBindDrawing(c);
    dtSetupCanvas();
    dtRenderChat(c);
    dtSyncAiStatus();
    dtSyncDone();
    r.classList.add('is-dt');
    if (dt.userDone && dt.aiStatus === 'ready' && !dt.revealed) {
      setTimeout(function () { dtReveal(); }, 60);
    }
  }

  function dtRenderResult() {
    var dt = state.drawtogether;
    if (!dt || !dt.resultSrc) return;
    var c = getChar(state.charId);
    var r = root();
    if (!r) return;
    dt.phase = 'result';
    var theme = dtThemeById(dt.themeId);
    var verdict = dt.verdict || '各画各的';
    r.innerHTML = dtHeader('拼起来看看') +
      '<div class="dt-world dt-result-world">' +
        '<div class="dt-result-head">' +
          '<div class="dt-result-kicker">你们拼出了</div>' +
          '<div class="dt-result-theme">《' + esc(theme.name) + '》</div>' +
          '<div class="dt-result-sub">你画' + dtSideName(dt.side) + ' · TA 画' + dtSideName(dt.aiSide) + '</div>' +
        '</div>' +
        '<div class="dt-result-paper">' +
          '<span class="dt-result-tape left"></span><span class="dt-result-tape right"></span>' +
          '<img id="dt-result-img" src="' + dt.resultSrc + '" alt="你们一起画的' + esc(theme.name) + '">' +
          '<div class="dt-result-stamp">' + esc(verdict) + '</div>' +
        '</div>' +
        '<div class="dt-result-actions">' +
          '<button class="dt-btn primary" type="button" id="dt-save"' + (dt.saved ? ' disabled' : '') + '>' + (dt.saved ? '已收藏' : '收藏这张画') + '</button>' +
          '<button class="dt-btn ghost" type="button" id="dt-again">再来一题</button>' +
          '<button class="dt-btn ghost" type="button" id="dt-end">结束游戏</button>' +
        '</div>' +
        '<div class="dt-result-foot">' +
          '<button class="dt-share-link" type="button" id="dt-share"' + (dt.shared ? ' disabled' : '') + '>' + (dt.shared ? '已发到聊天' : '把画发到聊天') + '</button>' +
        '</div>' +
        dtChatHtml() +
      '</div>';
    dt.dom = {
      resultImg: r.querySelector('#dt-result-img'),
      chatLog: r.querySelector('#dt-chat-log'),
      chatInput: r.querySelector('#dt-chat-input'),
      chatSend: r.querySelector('#dt-chat-send'),
      share: r.querySelector('#dt-share')
    };
    dtBindResult(c);
    dtRenderChat(c);
  }

  function dtBindDrawing(c) {
    var dt = state.drawtogether;
    if (!dt || !dt.dom) return;
    var canvas = dt.dom.canvas;
    if (canvas) {
      canvas.addEventListener('pointerdown', dtPointerDown);
      canvas.addEventListener('pointermove', dtPointerMove);
      canvas.addEventListener('pointerup', dtPointerUp);
      canvas.addEventListener('pointercancel', dtPointerUp);
      canvas.addEventListener('lostpointercapture', dtPointerUp);
    }
    if (dt.dom.eraser) dt.dom.eraser.addEventListener('click', function () {
      if (dt.userDone) return;
      dt.eraser = !dt.eraser;
      dtSyncDone();
    });
    if (dt.dom.undo) dt.dom.undo.addEventListener('click', function () {
      if (dt.userDone || !dt.strokes.length) return;
      dt.strokes.pop();
      dtRedraw();
      dtSyncDone();
    });
    if (dt.dom.clear) dt.dom.clear.addEventListener('click', function () {
      if (dt.userDone || !dt.strokes.length) return;
      if (!window.confirm('清空这一半？')) return;
      dt.strokes = [];
      dtRedraw();
      dtSyncDone();
    });
    if (dt.dom.done) dt.dom.done.addEventListener('click', dtDone);
    dtBindChat(c);
  }

  function dtBindResult(c) {
    var dt = state.drawtogether;
    if (!dt) return;
    var r = root();
    if (!r) return;
    var save = r.querySelector('#dt-save');
    if (save) save.addEventListener('click', dtSave);
    var again = r.querySelector('#dt-again');
    if (again) again.addEventListener('click', function () {
      var ch = getChar(state.charId);
      if (ch) dtStart(ch);
    });
    var end = r.querySelector('#dt-end');
    if (end) end.addEventListener('click', function () { GamesApp.exitToHub(); });
    var share = r.querySelector('#dt-share');
    if (share) share.addEventListener('click', dtShare);
    dtBindChat(c);
  }

  function dtBindChat(c) {
    var dt = state.drawtogether;
    if (!dt || !dt.dom) return;
    if (dt.dom.chatSend) dt.dom.chatSend.addEventListener('click', function () { dtSendChat(c); });
    if (dt.dom.chatInput) dt.dom.chatInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        dtSendChat(c);
      }
    });
  }

  function dtRenderChat(c) {
    var dt = state.drawtogether;
    if (!dt || !dt.dom || !dt.dom.chatLog) return;
    var html = (dt.chat || []).map(function (m) {
      if (m.role === 'me') {
        return '<div class="dt-chat-row me"><div class="dt-chat-bubble me">' + esc(m.text) + '</div></div>';
      }
      return '<div class="dt-chat-row ai">' +
        avatarHtml(c, 'dt-chat-ava') +
        '<div class="dt-chat-bubble ai">' + esc(m.text) + '</div>' +
      '</div>';
    }).join('');
    if (dt.chatBusy) {
      html += '<div class="dt-chat-row ai">' + avatarHtml(c, 'dt-chat-ava') +
        '<div class="dt-chat-bubble ai dt-typing"><i></i><i></i><i></i></div></div>';
    }
    dt.dom.chatLog.innerHTML = html;
    dt.dom.chatLog.scrollTop = dt.dom.chatLog.scrollHeight;
  }

  function dtAiSay(text) {
    var dt = state.drawtogether;
    if (!dt || !text) return;
    var t = String(text).replace(/^["'“”「『]+|["'“”」』]+$/g, '').trim();
    if (!t) return;
    if (t.length > 60) t = t.slice(0, 60);
    dt.chat.push({ role: 'ai', text: t });
    if (dt.dom && dt.dom.chatLog) dtRenderChat(getChar(state.charId));
  }

  function dtOpeningLine() {
    var dt = state.drawtogether;
    if (!dt) return '我准备好了。';
    return '我画' + dtSideName(dt.aiSide) + '，你画' + dtSideName(dt.side) + '。别偷看。';
  }

  function dtReadyLine() {
    return '我这边画好了，等你。';
  }

  function dtResultLine(verdict) {
    if (verdict === '接上了') return '居然接上了。';
    if (verdict === '差一点') return '差一点，不过挺像一回事。';
    return '各画各的，也挺好。';
  }

  function dtFallbackLine() {
    var lines = ['嗯，我等着看。', '你先画，我不偷看。', '我这边也差不多了。', '别急，慢慢画。'];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  function dtSendChat(c) {
    var dt = state.drawtogether;
    if (!dt || !dt.dom || !dt.dom.chatInput) return;
    var text = String(dt.dom.chatInput.value || '').trim();
    if (!text) return;
    if (dt.chatBusy) return;
    dt.chat.push({ role: 'me', text: text.slice(0, 80) });
    dt.dom.chatInput.value = '';
    dt.chatBusy = true;
    dtRenderChat(c);
    if (dt.chatAbort) dt.chatAbort.abort();
    var ac = new AbortController();
    dt.chatAbort = ac;
    var api = resolveGameApi();
    if (!api.apiKey) {
      setTimeout(function () {
        if (state.drawtogether !== dt) return;
        dt.chatBusy = false;
        dtAiSay(dtFallbackLine());
        dtRenderChat(c);
      }, 800);
      return;
    }
    var theme = dtThemeById(dt.themeId);
    var sys = '你正在和用户玩「默契画画」。主题是「' + theme.name + '」，你负责画' + dtSideName(dt.aiSide) +
      '，用户负责画' + dtSideName(dt.side) + '。你们画的时候互相看不见，完成才揭晓。' +
      '请用一句很短的口语回应，20 字以内；不要描述你画的具体细节，不要泄露你画了什么，不要提模型或 AI。';
    var history = (dt.chat || []).filter(function (m) { return m.role === 'me' || m.role === 'ai'; }).slice(-6).map(function (m) {
      return { role: m.role === 'me' ? 'user' : 'assistant', content: m.text };
    });
    callModel([{ role: 'system', content: sys }].concat(history), 0.7, ac.signal).then(function (reply) {
      if (state.drawtogether !== dt || ac.signal.aborted) return;
      dt.chatBusy = false;
      dtAiSay(reply || dtFallbackLine());
      dtRenderChat(c);
    }).catch(function () {
      if (state.drawtogether !== dt || ac.signal.aborted) return;
      dt.chatBusy = false;
      dtAiSay(dtFallbackLine());
      dtRenderChat(c);
    });
  }

  function dtEnterDrawing() {
    var dt = state.drawtogether;
    if (!dt || !dt.side) return;
    dt.phase = 'drawing';
    dt.aiSide = dtOtherSide(dt.side);
    dt.strokes = [];
    dt.userDone = false;
    dt.revealed = false;
    dt.resultSrc = '';
    dt.verdict = '';
    dt.saved = false;
    dt.aiImage = '';
    dt.aiError = '';
    dt.aiStatus = 'loading';
    dt.eraser = false;
    dt.chat = [{ role: 'ai', text: dtOpeningLine() }];
    dtRender();
    dtStartAiGeneration();
  }

  function dtStartAiGeneration() {
    var dt = state.drawtogether;
    if (!dt) return;
    if (dt.genAbort) dt.genAbort.abort();
    dt.aiStatus = 'loading';
    dt.aiError = '';
    dt.aiImage = '';
    dtSyncAiStatus();
    dtSyncDone();
    var ac = new AbortController();
    dt.genAbort = ac;
    generateGameHalfImage(dtThemeById(dt.themeId), dt.aiSide, ac.signal).then(function (src) {
      if (state.drawtogether !== dt || ac.signal.aborted) return;
      return dtCropHalf(src, dt.aiSide);
    }).then(function (cropped) {
      if (state.drawtogether !== dt || ac.signal.aborted || !cropped) return;
      dt.aiImage = cropped;
      dt.aiStatus = 'ready';
      dtSyncAiStatus();
      dtSyncDone();
      dtAiSay(dtReadyLine());
      if (dt.userDone) dtReveal();
    }).catch(function (err) {
      if (!err || ac.signal.aborted || state.drawtogether !== dt) return;
      dt.aiStatus = 'error';
      dt.aiError = err.message || '生图失败';
      dtSyncAiStatus();
      dtSyncDone();
      showToast('TA 这半没画出来');
    });
  }

  function dtCropHalf(src, side) {
    return dtLoadImage(src).then(function (img) {
      var c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      var ctx = c.getContext('2d');
      var sw = img.naturalWidth || img.width || 1024;
      var sh = img.naturalHeight || img.height || 1024;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 1024, 512);
      ctx.drawImage(img, 0, side === 'top' ? 0 : sh / 2, sw, sh / 2, 0, 0, 1024, 512);
      return c.toDataURL('image/png');
    });
  }

  function dtLoadImage(src) {
    return new Promise(function (resolve, reject) {
      if (!src) { reject(new Error('图片为空')); return; }
      var img = new Image();
      if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('图片加载失败')); };
      img.src = src;
    });
  }

  function dtSyncAiStatus() {
    var dt = state.drawtogether;
    if (!dt || !dt.dom) return;
    var aiName = dtSideName(dt.aiSide);
    var status = dt.dom.aiStatus;
    var ph = dt.dom.aiPlaceholder;
    if (dt.dom.aiHalf) dt.dom.aiHalf.setAttribute('data-status', dt.aiStatus);
    if (status) {
      if (dt.aiStatus === 'loading') status.textContent = 'TA 正在画' + aiName + '…';
      else if (dt.aiStatus === 'ready') status.textContent = 'TA 画好了，等你';
      else if (dt.aiStatus === 'error') status.textContent = 'TA 这半没画出来';
      else status.textContent = '等 TA 准备…';
    }
    if (!ph) return;
    if (dt.aiStatus === 'loading') {
      ph.innerHTML = '<span class="dt-pencil"></span><span>TA 在画…</span>';
    } else if (dt.aiStatus === 'ready') {
      ph.innerHTML = '<span class="dt-ai-ready-mark">✓</span><span>TA 画好了<br>等你</span>';
    } else if (dt.aiStatus === 'error') {
      ph.innerHTML = '<span>TA 卡住了</span><button class="dt-ai-retry" type="button" id="dt-ai-retry">重画这半</button>';
      var retry = ph.querySelector('#dt-ai-retry');
      if (retry) retry.addEventListener('click', function () { dtStartAiGeneration(); });
    } else {
      ph.innerHTML = '<span>等 TA 准备…</span>';
    }
  }

  function dtSyncDone() {
    var dt = state.drawtogether;
    if (!dt || !dt.dom) return;
    var done = !!dt.userDone;
    var hasInk = dtHasInk();
    if (dt.dom.done) {
      dt.dom.done.disabled = done || !hasInk;
      dt.dom.done.textContent = done ? '等 TA…' : '我好了';
      dt.dom.done.classList.toggle('ready', !done && hasInk);
    }
    if (dt.dom.canvas) dt.dom.canvas.style.pointerEvents = done ? 'none' : '';
    if (dt.dom.eraser) {
      dt.dom.eraser.disabled = done;
      dt.dom.eraser.classList.toggle('active', !!dt.eraser && !done);
    }
    if (dt.dom.undo) dt.dom.undo.disabled = done || !dt.strokes.length;
    if (dt.dom.clear) dt.dom.clear.disabled = done || !dt.strokes.length;
  }

  function dtSetupCanvas() {
    var dt = state.drawtogether;
    if (!dt || !dt.dom || !dt.dom.canvas) return;
    var paper = dt.dom.paper;
    var box = paper ? paper.getBoundingClientRect() : null;
    if (!box || !box.width) return;
    var cssW = Math.max(1, box.width);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var px = Math.round(cssW * dpr);
    dt.dom.canvas.width = px;
    dt.dom.canvas.height = px;
    dt.canvasPx = px;
    dt.brushPx = Math.max(2, px * 0.012);
    dt.eraserPx = Math.max(6, px * 0.04);
    if (window.ResizeObserver && !dt._ro) {
      dt._ro = new ResizeObserver(function () {
        if (state.drawtogether === dt && dt.phase === 'drawing' && dt.dom && dt.dom.canvas) dtSetupCanvas();
      });
      dt._ro.observe(paper);
    }
    dtRedraw();
  }

  function dtClipHalf(ctx, w, h, side) {
    ctx.beginPath();
    ctx.rect(0, side === 'top' ? 0 : h / 2, w, h / 2);
    ctx.clip();
  }

  function dtStrokeWidth(stroke, w) {
    return stroke && stroke.mode === 'erase' ? Math.max(6, w * 0.04) : Math.max(2, w * 0.012);
  }

  function dtPaintStroke(ctx, stroke, w, h, side, width) {
    if (!stroke || !stroke.points || !stroke.points.length) return;
    ctx.save();
    dtClipHalf(ctx, w, h, side);
    ctx.globalCompositeOperation = stroke.mode === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = '#302a24';
    ctx.fillStyle = '#302a24';
    ctx.lineWidth = width || dtStrokeWidth(stroke, w);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (stroke.points.length === 1) {
      var p = stroke.points[0];
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, Math.max(1, ctx.lineWidth / 2), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      for (var i = 0; i < stroke.points.length; i++) {
        var q = stroke.points[i];
        if (i === 0) ctx.moveTo(q.x * w, q.y * h);
        else ctx.lineTo(q.x * w, q.y * h);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function dtDrawAllStrokes(ctx, w, h, side) {
    var dt = state.drawtogether;
    if (!dt) return;
    (dt.strokes || []).forEach(function (s) {
      dtPaintStroke(ctx, s, w, h, side, dtStrokeWidth(s, w));
    });
  }

  function dtRedraw() {
    var dt = state.drawtogether;
    if (!dt || !dt.dom || !dt.dom.canvas) return;
    var ctx = dt.dom.canvas.getContext('2d');
    ctx.clearRect(0, 0, dt.canvasPx, dt.canvasPx);
    dtDrawAllStrokes(ctx, dt.canvasPx, dt.canvasPx, dt.side);
  }

  function dtHasInk() {
    var dt = state.drawtogether;
    if (!dt) return false;
    return (dt.strokes || []).some(function (s) {
      return s && s.mode !== 'erase' && s.points && s.points.length;
    });
  }

  function dtPointFromEvent(e) {
    var dt = state.drawtogether;
    if (!dt || !dt.dom || !dt.dom.canvas) return null;
    var rect = dt.dom.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    var x = (e.clientX - rect.left) / rect.width;
    var y = (e.clientY - rect.top) / rect.height;
    x = Math.max(0, Math.min(1, x));
    y = Math.max(0, Math.min(1, y));
    if (dt.side === 'top') y = Math.min(0.5, y);
    else y = Math.max(0.5, y);
    return { x: x, y: y };
  }

  function dtPointerDown(e) {
    var dt = state.drawtogether;
    if (!dt || dt.phase !== 'drawing' || dt.userDone) return;
    if (e.button !== undefined && e.button !== 0) return;
    var p = dtPointFromEvent(e);
    if (!p) return;
    e.preventDefault();
    try { dt.dom.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    dt.pointerId = e.pointerId;
    var stroke = { mode: dt.eraser ? 'erase' : 'draw', points: [p] };
    dt.strokes.push(stroke);
    var ctx = dt.dom.canvas.getContext('2d');
    dtPaintStroke(ctx, stroke, dt.canvasPx, dt.canvasPx, dt.side);
    dtSyncDone();
  }

  function dtPointerMove(e) {
    var dt = state.drawtogether;
    if (!dt || dt.pointerId == null || dt.pointerId !== e.pointerId || !dt.strokes.length) return;
    var p = dtPointFromEvent(e);
    if (!p) return;
    e.preventDefault();
    var stroke = dt.strokes[dt.strokes.length - 1];
    var prev = stroke.points[stroke.points.length - 1];
    if (Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y) < 0.002) return;
    stroke.points.push(p);
    var ctx = dt.dom.canvas.getContext('2d');
    ctx.save();
    dtClipHalf(ctx, dt.canvasPx, dt.canvasPx, dt.side);
    ctx.globalCompositeOperation = stroke.mode === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = '#302a24';
    ctx.lineWidth = dtStrokeWidth(stroke, dt.canvasPx);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x * dt.canvasPx, prev.y * dt.canvasPx);
    ctx.lineTo(p.x * dt.canvasPx, p.y * dt.canvasPx);
    ctx.stroke();
    ctx.restore();
  }

  function dtPointerUp(e) {
    var dt = state.drawtogether;
    if (!dt || dt.pointerId == null) return;
    if (e && e.pointerId != null && dt.pointerId !== e.pointerId) return;
    try { dt.dom.canvas.releasePointerCapture(dt.pointerId); } catch (err) {}
    dt.pointerId = null;
    dtSyncDone();
  }

  function dtDone() {
    var dt = state.drawtogether;
    if (!dt || dt.userDone) return;
    if (!dtHasInk()) { showToast('先画两笔'); return; }
    dt.userDone = true;
    dtSyncDone();
    dtSyncAiStatus();
    if (dt.aiStatus === 'ready') dtReveal();
    else if (dt.aiStatus === 'error') showToast('TA 这半还没画出来，点重画');
  }

  function dtReveal() {
    var dt = state.drawtogether;
    if (!dt || dt.revealed || !dt.aiImage) return;
    dt.revealed = true;
    if (dt.dom && dt.dom.done) dt.dom.done.textContent = '拼图中…';
    dtBuildResult().then(function (result) {
      if (state.drawtogether !== dt || !result || !result.src) return;
      dt.resultSrc = result.src;
      dt.verdict = result.verdict || '各画各的';
      dt.phase = 'result';
      dtAiSay(dtResultLine(dt.verdict));
      dtRender();
    }).catch(function (err) {
      if (state.drawtogether !== dt) return;
      dt.revealed = false;
      dt.aiStatus = 'error';
      dt.aiError = (err && err.message) || '拼图失败';
      dtSyncAiStatus();
      dtSyncDone();
      showToast('拼图失败，重试一下');
    });
  }

  function dtBuildResult() {
    var dt = state.drawtogether;
    if (!dt || !dt.aiImage) return Promise.reject(new Error('还没有 TA 的半张'));
    return dtLoadImage(dt.aiImage).then(function (img) {
      var out = document.createElement('canvas');
      out.width = 1024;
      out.height = 1024;
      var ctx = out.getContext('2d');
      ctx.fillStyle = '#fbf6ea';
      ctx.fillRect(0, 0, 1024, 1024);
      dtDrawAllStrokes(ctx, 1024, 1024, dt.side);
      var dy = dt.aiSide === 'top' ? 0 : 512;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(img, 0, 0, img.naturalWidth || img.width || 1024, img.naturalHeight || img.height || 512, 0, dy, 1024, 512);
      ctx.restore();
      var verdict = dtMeasureSeam(out);
      return { src: out.toDataURL('image/jpeg', 0.92), verdict: verdict };
    });
  }

  function dtMeasureSeam(canvas) {
    try {
      var ctx = canvas.getContext('2d');
      var w = canvas.width;
      var h = canvas.height;
      var cy = Math.round(h / 2);
      var band = ctx.getImageData(0, Math.max(0, cy - 12), w, 24).data;
      var top = {};
      var bottom = {};
      for (var y = 0; y < 24; y++) {
        for (var x = 0; x < w; x++) {
          var i = (y * w + x) * 4;
          if (band[i + 3] < 40) continue;
          var lum = band[i] + band[i + 1] + band[i + 2];
          if (lum > 480) continue;
          if (y < 12) top[x] = 1;
          else bottom[x] = 1;
        }
      }
      var topN = Object.keys(top).length;
      var botN = Object.keys(bottom).length;
      if (!topN || !botN) return '各画各的';
      var overlap = 0;
      Object.keys(top).forEach(function (x) { if (bottom[x]) overlap++; });
      if (overlap >= 3 && overlap / Math.min(topN, botN) >= 0.3) return '接上了';
      return '差一点';
    } catch (err) {
      return '各画各的';
    }
  }

  function dtSave() {
    var dt = state.drawtogether;
    if (!dt || !dt.resultSrc) return;
    if (dt.saved) { showToast('已经收藏过了'); return; }
    var c = getChar(state.charId);
    var theme = dtThemeById(dt.themeId);
    var caption = '和' + charName(c) + '一起画的《' + theme.name + '》';
    var options = {
      ownerType: 'char',
      ownerId: c ? c.id : '',
      source: 'game-draw',
      origin: 'char',
      originName: c ? charName(c) : '',
      caption: caption,
      skipVision: true
    };
    var p;
    if (typeof window.savePhotoToAlbum === 'function') {
      p = window.savePhotoToAlbum(dt.resultSrc, ['默契画画'], true, options);
    } else if (window.AlbumStore && typeof window.AlbumStore.add === 'function') {
      p = window.AlbumStore.add({
        src: dt.resultSrc,
        thumb: dt.resultSrc,
        caption: caption,
        ownerType: 'char',
        ownerId: c ? c.id : '',
        source: 'game-draw',
        origin: 'char',
        originName: c ? charName(c) : '',
        createdAt: new Date().toISOString(),
        time: new Date().toISOString()
      });
    } else {
      p = Promise.resolve(null);
    }
    Promise.resolve(p).then(function (item) {
      if (state.drawtogether !== dt) return;
      if (!item) { showToast('没存上，再试一次'); return; }
      dt.saved = true;
      var r = root();
      var btn = r && r.querySelector('#dt-save');
      if (btn) { btn.textContent = '已收藏'; btn.disabled = true; }
      showToast('已存到相册');
    }).catch(function () {
      showToast('没存上，再试一次');
    });
  }

  function dtShare() {
    var dt = state.drawtogether;
    if (!dt || !dt.resultSrc || dt.shared) return;
    var c = getChar(state.charId);
    if (!c) { showToast('先选一个角色'); return; }
    var btn = dt.dom && dt.dom.share;
    if (btn) { btn.disabled = true; btn.textContent = '正在发…'; }
    function fail(msg) {
      if (state.drawtogether !== dt) return;
      if (btn) { btn.disabled = false; btn.textContent = '把画发到聊天'; }
      showToast(msg || '没发出去');
    }
    dtLoadImage(dt.resultSrc).then(function (img) {
      var size = 900;
      var w = img.naturalWidth || img.width || 1024;
      var h = img.naturalHeight || img.height || 1024;
      var out = document.createElement('canvas');
      if (w > size || h > size) {
        var scale = Math.min(size / w, size / h);
        out.width = Math.round(w * scale);
        out.height = Math.round(h * scale);
      } else {
        out.width = w;
        out.height = h;
      }
      var ctx = out.getContext('2d');
      ctx.fillStyle = '#fbf6ea';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(img, 0, 0, out.width, out.height);
      var src = out.toDataURL('image/jpeg', 0.82);
      if (state.drawtogether !== dt) return;
      try {
        if (typeof window.setActiveCharacter === 'function') window.setActiveCharacter(c.id);
      } catch (err) {}
      if (!window.appData) { fail('聊天还没准备好'); return; }
      if (!Array.isArray(window.appData.chatHistory)) window.appData.chatHistory = [];
      var now = new Date();
      var time = (typeof window.getNowStr === 'function') ? window.getNowStr() : (String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'));
      var idx = window.appData.chatHistory.length;
      window.appData.chatHistory.push({
        role: 'user',
        content: '[IMAGE]',
        time: time,
        timestamp: Date.now(),
        media: src,
        picBatch: 'dt_' + Date.now(),
        picStandalone: true,
        fromGameDraw: true
      });
      try { if (typeof window.noteChatImageUserTurn === 'function') window.noteChatImageUserTurn(''); } catch (err) {}
      try {
        if (typeof window.renderMessageBubble === 'function') window.renderMessageBubble('user', '[IMAGE:' + src + ']', time, '', idx);
      } catch (err) {}
      try { if (typeof window.safeSaveChatHistory === 'function') window.safeSaveChatHistory(); } catch (err) {}
      try { if (typeof window.scrollChatToBottom === 'function') window.scrollChatToBottom(); } catch (err) {}
      try { if (typeof window.syncWechatMainPreview === 'function') window.syncWechatMainPreview(); } catch (err) {}
      dt.shared = true;
      if (dt.dom && dt.dom.share) {
        dt.dom.share.disabled = true;
        dt.dom.share.textContent = '已发到聊天';
      }
      showToast('已发到聊天，去微信里看');
    }).catch(function () {
      fail('这张画还没准备好');
    });
  }

  function dtCleanup() {
    var dt = state.drawtogether;
    if (!dt) return;
    try { if (dt.genAbort) dt.genAbort.abort(); } catch (err) {}
    try { if (dt.chatAbort) dt.chatAbort.abort(); } catch (err) {}
    if (dt._ro) { try { dt._ro.disconnect(); } catch (err) {} dt._ro = null; }
    dt.pointerId = null;
  }

  function restorePlayingDom() {
    var game = state.game;
    if (!game) return;
    renderPlaying();
    if (!state.dom) return;
    if (state.gameId === 'drawguess') {
      (game.log || []).forEach(function (m) { addLog(m.role, m.text); });
      updateDrawStage();
      if (game.roundOver || game.finished) {
        if (state.dom.timerText) state.dom.timerText.textContent = '00:00';
        if (state.dom.timerFill) state.dom.timerFill.style.width = '0%';
        if (state.dom.input) state.dom.input.disabled = true;
        if (state.dom.send) state.dom.send.disabled = true;
      } else if (game.imageUrl) {
        startTimer();
      } else {
        loadRoundImage();
      }
      return;
    }
    state.dom.secretWord.textContent = game.word || '—';
    state.dom.secretHint.textContent = game.hint ? '提示：' + game.hint + '。别直接说出这个词。' : '别直接说出这个词，用描述让 TA 猜。';
    state.dom.roundSub.textContent = '第 ' + Math.max(1, game.round) + ' / ' + game.total + ' 个词';
    state.dom.score.textContent = String(game.score);
    (game.log || []).forEach(function (m) { addLog(m.role, m.text); });
    if (game.thinking) typingBubble();
    if (game.roundOver || game.finished) {
      state.dom.input.disabled = true;
      state.dom.send.disabled = true;
      if (state.dom.timerText) state.dom.timerText.textContent = '00:00';
      if (state.dom.timerFill) state.dom.timerFill.style.width = '0%';
    } else {
      state.dom.input.disabled = false;
      state.dom.send.disabled = false;
      startTimer();
    }
  }

  function nextRound() {
    var game = state.game;
    if (!game || game.finished) return;
    clearTimeout(game.nextId);
    game.nextId = null;
    game.round++;
    if (game.round > game.total) { finishGame(); return; }
    game.roundOver = false;
    game.thinking = false;
    game.attempts = 0;
    game.imageUrl = '';
    game.imageLoading = false;
    game.imageError = '';
    var pair = pickWord(game.used, gameWordPool());
    game.word = pair[0];
    game.hint = pair[1];
    game.used.push(pair[0]);

    if (state.gameId === 'drawguess') {
      stopTimer();
      game.deadline = 0;
      game.imageLoading = true;
      if (state.dom) {
        state.dom.roundSub.textContent = '第 ' + game.round + ' / ' + game.total + ' 张';
        state.dom.score.textContent = String(game.score);
        state.dom.input.value = '';
        updateDrawStage();
      }
      loadRoundImage();
      return;
    }

    game.deadline = Date.now() + ROUND_MS;
    if (state.dom) {
      state.dom.secretWord.textContent = game.word;
      state.dom.secretHint.textContent = '提示：' + game.hint + '。别直接说出这个词。';
      state.dom.roundSub.textContent = '第 ' + game.round + ' / ' + game.total + ' 个词';
      state.dom.input.disabled = false;
      state.dom.send.disabled = false;
      state.dom.input.value = '';
      state.dom.score.textContent = String(game.score);
    }
    addSystem('第 ' + game.round + ' 个词，开始描述');
    startTimer();
    // 不自动 focus 输入框，避免一开局手机键盘弹起、页面高度跟着跳
  }

  function gameWordPool() {
    return state.gameId === 'drawguess' ? DRAW_WORDS : WORDS;
  }

  function pickWord(used, pool) {
    var words = Array.isArray(pool) && pool.length ? pool : WORDS;
    var available = words.filter(function (p) { return used.indexOf(p[0]) < 0; });
    if (!available.length) available = words;
    return available[Math.floor(Math.random() * available.length)];
  }

  async function loadRoundImage() {
    var game = state.game;
    if (!game || game.finished || game.roundOver || state.gameId !== 'drawguess') return;
    if (state.imageAbort) { try { state.imageAbort.abort(); } catch (e) {} }
    var ctrl = new AbortController();
    state.imageAbort = ctrl;
    stopTimer();
    game.deadline = 0;
    game.imageLoading = true;
    game.imageUrl = '';
    game.imageError = '';
    updateDrawStage();
    var timeout = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 60000);
    try {
      var url = await generateGameImage(game.word, ctrl.signal);
      clearTimeout(timeout);
      if (state.imageAbort !== ctrl) return;
      state.imageAbort = null;
      if (!state.game || state.game !== game || game.finished || game.roundOver) return;
      game.imageLoading = false;
      game.imageUrl = url;
      game.deadline = Date.now() + ROUND_MS;
      updateDrawStage();
      startTimer();
    } catch (e) {
      clearTimeout(timeout);
      if (state.imageAbort !== ctrl) return;
      state.imageAbort = null;
      if (!state.game || state.game !== game || game.finished || game.roundOver) return;
      game.imageLoading = false;
      var msg = e && e.name === 'AbortError'
        ? 'TA 画得太久，没画完'
        : ('TA 没画出来：' + (e && e.message ? e.message : '网络错误'));
      game.imageError = msg;
      updateDrawStage();
      addSystem(msg + '，可以点「重画一张」再试。');
    }
  }

  function submitDrawGuess() {
    var game = state.game;
    if (!game || state.view !== 'playing' || game.finished || game.roundOver) return;
    if (game.imageLoading || game.imageError || !game.imageUrl) return;
    if (!state.dom || !state.dom.input) return;
    var text = String(state.dom.input.value || '').trim();
    if (!text) return;
    state.dom.input.value = '';
    game.attempts++;
    game.log.push({ role: 'user', text: text });
    addLog('user', text);
    if (isCorrect(text, game.word)) {
      game.log.push({ role: 'assistant', text: '对，就是「' + game.word + '」' });
      addLog('assistant', '对，就是「' + game.word + '」');
      winRound();
      return;
    }
    var line = '不是这个，再想想。';
    if (game.attempts >= 4) line = '还不对。再给你一个提示：' + game.hint + '。';
    else if (game.attempts >= 2) line = '不是这个。提示：' + game.hint + '。';
    game.log.push({ role: 'assistant', text: line });
    addLog('assistant', line);
  }

  function startTimer() {
    var game = state.game;
    if (!game) return;
    clearInterval(game.timerId);
    tickTimer();
    game.timerId = setInterval(tickTimer, 250);
  }

  function stopTimer() {
    if (state.game) {
      clearInterval(state.game.timerId);
      state.game.timerId = null;
    }
  }

  function tickTimer() {
    var game = state.game;
    if (!game || state.view !== 'playing' || game.finished || game.roundOver) return;
    if (!game.deadline) return;
    var left = Math.max(0, game.deadline - Date.now());
    var ratio = Math.max(0, Math.min(1, left / ROUND_MS));
    if (state.dom && state.dom.timerFill) state.dom.timerFill.style.width = (ratio * 100).toFixed(1) + '%';
    var sec = Math.ceil(left / 1000);
    if (state.dom && state.dom.timerText) {
      state.dom.timerText.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      state.dom.timerText.classList.toggle('low', left <= 15000);
    }
    if (state.dom && state.dom.timerFill) state.dom.timerFill.classList.toggle('low', left <= 15000);
    if (left <= 0) loseRound('时间到');
  }

  function addLog(role, text, extraClass) {
    var game = state.game;
    if (!game) return;
    var log = state.dom && state.dom.log;
    if (!log) return;
    var el = document.createElement('div');
    el.className = 'gw-bubble' + (role === 'user' ? ' user' : role === 'assistant' ? ' guess' : ' system') + (extraClass ? ' ' + extraClass : '');
    el.textContent = String(text || '');
    log.appendChild(el);
    while (log.children.length > 40) log.removeChild(log.firstElementChild);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  function addSystem(text) {
    if (state.game) state.game.log.push({ role: 'system', text: text });
    addLog('system', text);
  }

  function submitClue() {
    var game = state.game;
    if (!game || state.view !== 'playing' || game.finished || game.roundOver) return;
    if (!state.dom || !state.dom.input) return;
    var text = String(state.dom.input.value || '').trim();
    if (!text) return;
    if (game.thinking) {
      showToast('TA 还在想上一个词');
      return;
    }
    state.dom.input.value = '';
    game.attempts++;
    game.log.push({ role: 'user', text: text });
    addLog('user', text);
    askGuess();
  }

  function typingBubble() {
    var log = state.dom && state.dom.log;
    if (!log) return;
    var el = document.createElement('div');
    el.className = 'gw-bubble typing';
    el.id = 'gw-typing';
    el.textContent = 'TA 正在想…';
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  }

  function removeTyping() {
    var el = document.getElementById('gw-typing');
    if (el) el.remove();
  }

  function buildPromptMessages() {
    var game = state.game;
    var c = getChar(state.charId);
    var name = charName(c);
    var prev = game.log.filter(function (m) { return m.role === 'assistant'; }).slice(-6).map(function (m) { return m.text; });
    var system = '你在和用户玩「你说我猜」。用户看得到一个词，会用描述让你猜；你看不到那个词，只能根据用户的描述猜一个中文词或短语。' +
      '规则：只输出一个词或短语，不要解释，不要提问，不要写“我猜是”，不要重复已经猜过的词；实在猜不出就输出“不知道”。' +
      (prev.length ? '你已经猜过：' + prev.join('、') + '。' : '') +
      '你是「' + name + '」，可以有一点自己的说话习惯，但最终只输出猜的词。';
    var messages = [{ role: 'system', content: system }];
    var recent = game.log.filter(function (m) { return m.role === 'user' || m.role === 'assistant'; }).slice(-8);
    recent.forEach(function (m) {
      messages.push({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.text || '').slice(0, 160) });
    });
    messages.push({ role: 'user', content: '请根据上面的描述，再猜一个词。只输出词。' });
    return messages;
  }

  async function askGuess() {
    var game = state.game;
    if (!game || game.roundOver || game.finished) return;
    var api = resolveGameApi();
    if (!api.apiKey) {
      addSystem('游戏还没接上模型，先去「设置 → API 与模型 → 功能路由」里给游戏选线路或填 Key。');
      return;
    }
    game.thinking = true;
    if (state.dom) state.dom.send.disabled = true;
    typingBubble();
    var ctrl = new AbortController();
    state.abort = ctrl;
    var timeout = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 45000);
    try {
      var text = await callModel(buildPromptMessages(), 0.55, ctrl.signal);
      clearTimeout(timeout);
      if (state.abort === ctrl) state.abort = null;
      removeTyping();
      if (!game || game.roundOver || game.finished) return;
      game.thinking = false;
      if (state.dom) state.dom.send.disabled = false;
      var guess = parseGuess(text);
      if (!guess) guess = '不知道';
      game.log.push({ role: 'assistant', text: guess });
      addLog('assistant', guess);
      if (isCorrect(guess, game.word)) {
        winRound();
      }
    } catch (e) {
      clearTimeout(timeout);
      if (state.abort === ctrl) state.abort = null;
      removeTyping();
      if (!game || game.roundOver || game.finished) return;
      game.thinking = false;
      if (state.dom) state.dom.send.disabled = false;
      var msg = e && e.name === 'AbortError' ? 'TA 想了太久，没接上话' : ('TA 没接上话：' + (e && e.message ? e.message : '网络错误'));
      addSystem(msg + '，再描述一次试试。');
    }
  }

  function resolveGameApi() {
    var fallback = window.appData || {};
    try {
      if (window.ApiPresets && typeof window.ApiPresets.resolve === 'function') {
        var route = window.ApiPresets.resolve('game');
        if (route && (route.source === 'route' || route.apiKey)) {
          return {
            apiBase: route.baseUrl || '',
            apiKey: route.apiKey || '',
            model: route.model || 'deepseek-chat'
          };
        }
      }
    } catch (e) {}
    return {
      apiBase: fallback.apiBase || '',
      apiKey: fallback.apiKey || '',
      model: fallback.model || 'deepseek-chat'
    };
  }

  function resolveGameImageApi() {
    var game = resolveGameApi();
    try {
      if (window.ApiPresets && typeof window.ApiPresets.resolve === 'function') {
        var route = window.ApiPresets.resolve('gameImage');
        if (route && route.source !== 'missing') {
          return {
            apiBase: route.baseUrl || game.apiBase || '',
            apiKey: route.apiKey || '',
            model: (route.model || '').trim()
          };
        }
      }
    } catch (e) {}
    return { apiBase: game.apiBase || '', apiKey: game.apiKey || '', model: '' };
  }

  function gameImageEndpoint(baseUrl) {
    var base = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (!base) return '';
    if (/\/images\/generations$/i.test(base)) return base;
    if (/\/chat\/completions$/i.test(base)) return base.replace(/\/chat\/completions$/i, '/images/generations');
    return base + '/images/generations';
  }

  async function generateGameImage(word, signal) {
    var api = resolveGameImageApi();
    if (!api.apiKey) throw new Error('游戏生图还没有 Key：先给游戏线路配好 Key');
    if (!api.model) throw new Error('游戏生图还没有模型：去「设置 → API 与模型 → 功能路由 → 游戏生图」填写生图模型');
    var endpoint = gameImageEndpoint(api.apiBase);
    if (!endpoint) throw new Error('游戏生图还没有接口地址');
    var prompt = '白底，黑色简笔线条，只画「' + String(word || '') + '」，不要写任何文字，不要上色，主体居中，画面简单，像手绘猜词卡片。';
    var resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + api.apiKey
      },
      body: JSON.stringify({
        model: api.model,
        prompt: prompt,
        n: 1,
        size: '1024x1024',
        response_format: 'b64_json'
      }),
      signal: signal
    });
    if (!resp.ok) {
      var errText = await resp.text().catch(function () { return ''; });
      throw new Error('生图接口异常 ' + resp.status + (errText ? '：' + errText.slice(0, 120) : ''));
    }
    var data = await resp.json();
    var item = data && data.data && data.data[0];
    if (!item) throw new Error('生图接口没有返回图片数据');
    if (item.b64_json) {
      var b64 = String(item.b64_json);
      return b64.indexOf('data:') === 0 ? b64 : 'data:image/png;base64,' + b64;
    }
    if (item.url) return String(item.url);
    throw new Error('生图接口返回了无法识别的图片字段');
  }

  function dtHalfPrompt(theme, side) {
    var hint = side === 'top' ? theme.top : theme.bottom;
    var other = side === 'top' ? theme.bottom : theme.top;
    var half = side === 'top' ? '上半部分' : '下半部分';
    var edge = side === 'top'
      ? '画面下半部分留白，主体下沿贴近画面中线'
      : '画面上半部分留白，主体上沿贴近画面中线';
    return '白纸背景，黑色粗线条，儿童简笔画，只画「' + theme.name + '」的' + half + '：' + hint + '；' +
      edge + '；不要画' + other + '，不要画完整物体，不要上色，不要写文字。这是两个人合作画的一半，另一半由别人画。';
  }

  async function generateGameHalfImage(theme, side, signal) {
    var api = resolveGameImageApi();
    if (!api.apiKey) throw new Error('游戏生图还没有 Key：先给游戏线路配好 Key');
    if (!api.model) throw new Error('游戏生图还没有模型：去「设置 → API 与模型 → 功能路由 → 游戏生图」填写生图模型');
    var endpoint = gameImageEndpoint(api.apiBase);
    if (!endpoint) throw new Error('游戏生图还没有接口地址');
    var prompt = dtHalfPrompt(theme, side);
    var resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + api.apiKey
      },
      body: JSON.stringify({
        model: api.model,
        prompt: prompt,
        n: 1,
        size: '1024x1024',
        response_format: 'b64_json'
      }),
      signal: signal
    });
    if (!resp.ok) {
      var errText = await resp.text().catch(function () { return ''; });
      throw new Error('生图接口异常 ' + resp.status + (errText ? '：' + errText.slice(0, 120) : ''));
    }
    var data = await resp.json();
    var item = data && data.data && data.data[0];
    if (!item) throw new Error('生图接口没有返回图片数据');
    if (item.b64_json) {
      var b64 = String(item.b64_json);
      return b64.indexOf('data:') === 0 ? b64 : 'data:image/png;base64,' + b64;
    }
    if (item.url) return String(item.url);
    throw new Error('生图接口返回了无法识别的图片字段');
  }

  async function callModel(messages, temperature, signal) {
    var a = resolveGameApi();
    var base = String(a.apiBase || '').trim().replace(/\/+$/, '');
    if (!base) throw new Error('还没有配置接口地址');
    if (!/\/chat\/completions$/.test(base)) base += '/chat/completions';
    var resp = await fetch(base, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + a.apiKey
      },
      body: JSON.stringify({
        model: a.model || 'deepseek-chat',
        messages: messages,
        temperature: temperature == null ? 0.6 : temperature,
        max_tokens: 24
      }),
      signal: signal
    });
    if (!resp.ok) throw new Error('接口异常 ' + resp.status);
    var data = await resp.json();
    var txt = data && data.choices && data.choices[0] && data.choices[0].message
      ? String(data.choices[0].message.content || '') : '';
    if (!txt) throw new Error('模型没有返回内容');
    return txt.trim();
  }

  function parseGuess(text) {
    var s = String(text || '').trim();
    var lines = s.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (lines.length) s = lines[lines.length - 1];
    s = s.replace(/^["'“”「『]+|["'“”」』]+$/g, '').trim();
    s = s.replace(/^(?:我猜(?:是|可能|应该)?|答案(?:是|应该)?|应该是|猜是|是)\s*[:：]?\s*/i, '').trim();
    s = s.replace(/[。！？!?，,：:；;、\s]/g, '');
    if (s.length > 18) s = s.slice(0, 18);
    return s;
  }

  function normWord(s) {
    return String(s || '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').toLowerCase();
  }

  function isCorrect(guess, target) {
    var g = normWord(guess);
    var t = normWord(target);
    if (!g || !t) return false;
    if (g === t) return true;
    if (g.indexOf(t) >= 0 && g.length <= t.length + 3) return true;
    if (t.indexOf(g) >= 0 && g.length >= 2 && t.length <= g.length + 3) return true;
    return false;
  }

  function winRound() {
    var game = state.game;
    if (!game || game.roundOver) return;
    game.roundOver = true;
    game.score++;
    if (state.dom) state.dom.score.textContent = String(game.score);
    stopTimer();
    addSystem('猜对了！答案是「' + game.word + '」');
    if (state.gameId === 'drawguess') updateDrawStage();
    if (state.dom) {
      state.dom.input.disabled = true;
      state.dom.send.disabled = true;
    }
    game.nextId = setTimeout(nextRound, 1300);
  }

  function loseRound(reason) {
    var game = state.game;
    if (!game || game.roundOver || game.finished) return;
    game.roundOver = true;
    stopTimer();
    removeTyping();
    if (state.abort) { try { state.abort.abort(); } catch (e) {} state.abort = null; }
    game.thinking = false;
    addSystem((reason || '时间到') + '，答案是「' + game.word + '」');
    if (state.gameId === 'drawguess') updateDrawStage();
    if (state.dom) {
      state.dom.input.disabled = true;
      state.dom.send.disabled = true;
    }
    game.nextId = setTimeout(nextRound, 1500);
  }

  function finishGame() {
    var game = state.game;
    if (!game) return;
    game.finished = true;
    state.view = 'result';
    stopTimer();
    // 收尾时把还在路上的猜词请求掐掉，避免结算后又冒出旧气泡
    if (state.abort) { try { state.abort.abort(); } catch (e) {} state.abort = null; }
    if (state.imageAbort) { try { state.imageAbort.abort(); } catch (e) {} state.imageAbort = null; }
    if (state.dom) { if (state.dom.send) state.dom.send.disabled = false; }
    saveRecord(game.score);
    renderResult();
  }

  function renderResult() {
    var r = root();
    if (!r) return;
    var game = state.game;
    if (!game) { renderHub(); return; }
    var c = getChar(state.charId);
    var name = charName(c);
    var g = GAME_DEFS[state.gameId] || GAME_DEFS.wordguess;
    var isDraw = state.gameId === 'drawguess';
    var score = game.score;
    var text = isDraw
      ? (score >= 5 ? '五张全中。TA 画什么你都认得出来。'
        : score >= 3 ? '猜中 ' + score + ' 张，你们还挺默契。'
        : score >= 1 ? '猜中 ' + score + ' 张，下次让 TA 画得再简单点。'
        : '一张都没中。TA 的画风可能有点抽象，换一局再来。')
      : (score >= 5 ? '五个全中。TA 今天状态很好。'
        : score >= 3 ? '猜中 ' + score + ' 个，配合已经不错了。'
        : score >= 1 ? '猜中 ' + score + ' 个，下次再给 TA 一点提示。'
        : '一个都没中。TA 可能在想别的，换个角色再来一局。');

    r.innerHTML =
      '<header class="games-header">' +
        '<button class="games-back" type="button" onclick="GamesApp.exitToHub()" aria-label="返回游戏列表">‹</button>' +
        '<div class="games-title-wrap"><div class="games-title">这一局</div><div class="games-sub">' + esc(name) + ' · ' + esc(g.name) + '</div></div>' +
      '</header>' +
      '<div class="games-result">' +
        avatarHtml(c, 'games-result-ava') +
        '<div class="games-result-kicker">' + (isDraw ? esc(name) + ' 画的图，你猜中了' : esc(name) + ' 猜中了') + '</div>' +
        '<div class="games-result-score">' + esc(score) + '<span> / ' + esc(game.total) + '</span></div>' +
        '<div class="games-result-text">' + esc(text) + '</div>' +
        '<div class="games-result-actions">' +
          '<button class="games-primary" type="button" onclick="GamesApp.restart()">再来一局</button>' +
          '<button class="games-secondary" type="button" onclick="GamesApp.changeChar()">换个角色</button>' +
          '<button class="games-secondary" type="button" onclick="GamesApp.exitToHub()">回游戏列表</button>' +
        '</div>' +
      '</div>';
  }

  function stopGame(full) {
    if (window.SocialGames) {
      try { window.SocialGames.stop(); } catch (e) {}
    }
    if (window.TwentyQGame) {
      try { window.TwentyQGame.stop(); } catch (e) {}
    }
    if (state.game) {
      clearInterval(state.game.timerId);
      clearTimeout(state.game.nextId);
      state.game.timerId = null;
      state.game.nextId = null;
    }
    if (state.go) {
      clearInterval(state.go.timerId);
      clearTimeout(state.go.aiTimer);
      clearTimeout(state.go.resultTimer);
      state.go.timerId = null;
      state.go.aiTimer = null;
      state.go.resultTimer = null;
      state.go.aiThinking = false;
    }
    if (state.abort) { try { state.abort.abort(); } catch (e) {} state.abort = null; }
    if (state.imageAbort) { try { state.imageAbort.abort(); } catch (e) {} state.imageAbort = null; }
    if (state.undercover && state.undercover.timerId) {
      clearTimeout(state.undercover.timerId);
      state.undercover.timerId = null;
    }
    if (state.drawtogether) {
      dtCleanup();
      if (full) state.drawtogether = null;
    }
    if (full) { state.game = null; state.go = null; state.mystery = null; state.undercover = null; }
    var r0 = root();
    if (r0) r0.classList.remove('is-dt');
    var typing = document.getElementById('gw-typing');
    if (typing) typing.remove();
  }

  function exitToHub() {
    stopGame(true);
    state.view = 'hub';
    state.gameId = '';
    state.invited = false;
    renderHub();
  }

  function close() {
    stopGame(true);
    state.view = 'hub';
    state.gameId = '';
    state.invited = false;
    if (typeof window.openPage === 'function') window.openPage('page-home');
  }

  function open(opts) {
    opts = opts || {};
    state.context = opts.context || (opts.charId ? 'chat' : 'desktop');
    state.charId = opts.charId || '';
    // 只有对方真的发了邀请卡才显示“想和你玩”；从聊天页快捷入口进来只是预选当前角色
    state.invited = !!opts.invite;
    state.view = opts.gameId && GAME_DEFS[opts.gameId] && GAME_DEFS[opts.gameId].playable ? 'prep' : 'hub';
    state.gameId = state.view === 'prep' ? opts.gameId : '';
    if (typeof window.openPage === 'function') window.openPage('page-games');
    if (state.view === 'prep') renderPrep();
    else renderHub();
  }

  function openFromChat() {
    var c = null;
    try { c = window.getActiveCharacter ? window.getActiveCharacter() : null; } catch (e) {}
    open({ charId: c && c.id ? c.id : '', context: 'chat' });
  }

  function sendInviteToChat() {
    var g = GAME_DEFS[state.gameId];
    var c = getChar(state.charId);
    if (!g || !c) { showToast('先选一个角色'); return; }
    if (typeof window.pushGameInviteCard !== 'function') {
      showToast('聊天还没准备好，稍后再试');
      return;
    }
    try { if (window.setActiveCharacter) window.setActiveCharacter(c.id); } catch (e) {}
    try {
      window.pushGameInviteCard(c.id, g.id, g.name, charName(c));
    } catch (e) {
      showToast('邀请没发出去');
      return;
    }
    showToast('已发到聊天，去微信里点接受');
    setTimeout(function () {
      try {
        if (typeof window.openPage === 'function') window.openPage('page-chat');
        if (typeof window.loadChatHistory === 'function') window.loadChatHistory();
      } catch (e) {}
    }, 350);
  }

  window.GamesApp = {
    open: open,
    openFromChat: openFromChat,
    close: close,
    exitToHub: exitToHub,
    dtBack: dtBack,
    restart: function () { startGame(); },
    changeMode: goChangeMode,
    nextPuzzle: goNextPuzzle,
    changeChar: function () {
      stopGame(true);
      state.view = 'prep';
      state.invited = false;
      renderPrep();
    },
    sendInviteToChat: sendInviteToChat,
    onOpen: function () {
      var r = root();
      if (!r) return;
      if (state.view === 'hub') renderHub();
      else if (state.view === 'prep') renderPrep();
      else if (state.view === 'mystery') renderMystery();
      else if (state.view === 'mysteryResult') renderMysteryResult();
      else if (state.view === 'undercover') renderUndercover();
      else if (state.view === 'undercoverResult') renderUndercoverResult();
      else if (state.view === 'playing' && state.gameId === 'go') {
        if (!document.getElementById('go-board')) renderGoPlaying();
        else {
          goRenderBoard();
          goUpdateHud();
        }
      }
      else if (state.view === 'playing' && state.gameId === 'drawtogether') {
        if (state.drawtogether) dtRender();
        else renderPrep();
      }
      else if (state.view === 'playing' && state.game) {
        if (state.gameId === 'drawguess') {
          if (document.getElementById('dg-input')) {
            var dg = {
              log: document.getElementById('dg-log'),
              timerFill: document.getElementById('dg-timer-fill'),
              timerText: document.getElementById('dg-timer-text'),
              score: document.getElementById('dg-score'),
              roundSub: document.getElementById('dg-round-sub'),
              input: document.getElementById('dg-input'),
              send: document.getElementById('dg-send'),
              skip: document.getElementById('dg-skip'),
              drawImage: document.getElementById('dg-image'),
              drawLoading: document.getElementById('dg-loading'),
              drawError: document.getElementById('dg-error'),
              drawErrorText: document.getElementById('dg-error-text'),
              drawRetry: document.getElementById('dg-retry'),
              drawCaption: document.getElementById('dg-caption')
            };
            state.dom = dg;
            updateDrawStage();
          } else {
            restorePlayingDom();
          }
        } else if (document.getElementById('gw-input')) {
          // 页面还在、输入框还在就只把焦点还回去，不要重绘把已有的猜词记录冲掉
          try { state.dom.input = document.getElementById('gw-input'); state.dom.log = document.getElementById('gw-log'); state.dom.send = document.getElementById('gw-send'); } catch (e) {}
        } else {
          restorePlayingDom();
        }
      }
      else if (state.view === 'result') renderResult();
      else if (state.view === 'goResult') renderGoResult(state.go && state.go.resultKind || '');
    },
    _state: state
  };

  window.openGameCenterFromChat = openFromChat;

  window.GameImageAPI = {
    resolve: resolveGameImageApi,
    generate: generateGameImage,
    generateHalf: generateGameHalfImage,
    halfPrompt: dtHalfPrompt,
    endpoint: gameImageEndpoint
  };
})();
