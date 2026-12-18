/* 本地帮助中心：静态说明书 + 本地搜索，不调用模型、不消耗 API。 */
(function () {
  "use strict";

  if (window.__helpCenterBuilt) return;
  window.__helpCenterBuilt = true;

  var STORAGE_ONBOARDED = "momo_help_onboarded_v1";
  var STORAGE_DISMISSED = "momo_help_onboard_dismissed_v1";

  var SECTIONS = [
    { id: "start", title: "开始使用", subtitle: "第一次打开，从配线路到发出第一句话" },
    { id: "api", title: "模型与接口", subtitle: "地址、Key、模型和常见报错" },
    { id: "chat", title: "角色与聊天", subtitle: "私聊、群聊、分段和角色设定" },
    { id: "world", title: "世界书与记忆", subtitle: "设定、读过的东西和长期记忆" },
    { id: "data", title: "数据与备份", subtitle: "导出、迁移和清空缓存" },
    { id: "trouble", title: "故障排查", subtitle: "白屏、没声音、后台和通知" }
  ];

  var ARTICLES = [
    {
      id: "start-first",
      section: "start",
      title: "第一次打开：先做这四步",
      summary: "把 API 填好、创建一个角色，就能开始聊天。",
      keywords: "第一次 新手 入门 开始 上手 API 角色 聊天",
      blocks: [
        { type: "p", text: "小手机不用注册账号，数据存在这台设备的浏览器里。第一次用，按下面四步走就行。" },
        { type: "steps", items: [
          "打开「设置 → API 预设与连接」，填基础地址、Key 和主聊天模型，再点保存。",
          "回桌面，打开通讯录或聊天列表，新建一个角色，或者先选一个现成角色。",
          "在角色卡里检查名字、性格和开场白。想让它知道更多设定，再给它挂世界书。",
          "进聊天，发第一句话。第一次回复会慢一点，后面会快一些。"
        ] },
        { type: "note", text: "帮助中心只读本地内容，不会请求模型，也不会消耗 API。" }
      ]
    },
    {
      id: "start-ui",
      section: "start",
      title: "桌面、聊天、设置分别在哪",
      summary: "三个最常用的入口，先把路认清。",
      keywords: "桌面 首页 聊天 设置 通讯录 入口 导航 界面",
      blocks: [
        { type: "p", text: "桌面是首页，放小组件和 App 图标；底部 Dock 是最常用的几个入口。" },
        { type: "bullets", items: [
          "聊天：从桌面聊天图标或 Dock 进入。单聊、群聊都在这里。",
          "通讯录：管理角色、角色卡和群聊成员。",
          "设置：配 API、改外观、备份数据、清缓存，都从这里进。"
        ] },
        { type: "p", text: "找不到某个功能时，先在设置首页的搜索框搜关键词，比如「语音」「备份」「识图」。" }
      ]
    },
    {
      id: "start-no-api",
      section: "start",
      title: "没有 API 能用吗",
      summary: "能看、能设置、能备份，但角色不会真的回复。",
      keywords: "没有 API 不填 Key 能用 离线 本地 说明书",
      blocks: [
        { type: "p", text: "小手机本体是本地网页。桌面、设置、角色卡、世界书、备份、帮助中心都能打开。" },
        { type: "p", text: "但聊天回复、记忆总结、角色语音和生图需要调用你配置的模型线路。没有 API，这些功能不会真正工作。" },
        { type: "note", text: "想先熟悉界面，可以不填 API，先把角色和世界书搭好，之后再接线路。" }
      ]
    },
    {
      id: "api-connect",
      section: "api",
      title: "API 地址和 Key 怎么填",
      summary: "先填对基础地址，再填 Key 和模型名。",
      keywords: "API 地址 Key 基础地址 中转 OpenAI 兼容 配置 保存",
      blocks: [
        { type: "p", text: "打开「设置 → API 预设与连接」。大多数中转线路都兼容 OpenAI 格式。" },
        { type: "bullets", items: [
          "基础地址：填服务商给你的接口地址，通常以 /v1 结尾。不要只填网站首页。",
          "Key：填服务商后台生成的密钥，不要带多余空格。",
          "主聊天模型：填线路后台实际支持的模型名，不要凭感觉改大小写。",
          "填完先保存，再用「线路体检」发一条最小请求。"
        ] },
        { type: "note", text: "Key 只存在本机浏览器里。截图或发问题时，先把 Key 打码。" }
      ]
    },
    {
      id: "api-model",
      section: "api",
      title: "主聊天模型怎么选",
      summary: "先选能稳定回复的，再考虑更长上下文。",
      keywords: "模型 主聊天模型 上下文 长上下文 选择 速度 稳定",
      blocks: [
        { type: "p", text: "主聊天模型负责日常对话。先用服务商确认可用的模型名，填进去测一条。" },
        { type: "bullets", items: [
          "回复慢或经常截断：换更轻、更稳定的模型。",
          "角色记不住设定：优先检查世界书和记忆有没有注入，再考虑换长上下文模型。",
          "不同任务可以在「功能路由」里分开配，不必所有功能都挤在同一条线路。"
        ] },
        { type: "p", text: "改完模型先保存，再回聊天发一句短消息验证。" }
      ]
    },
    {
      id: "api-split",
      section: "api",
      title: "识图、语音、生图为什么是分开的",
      summary: "它们不是同一个模型，线路要各自配。",
      keywords: "识图 语音 TTS 生图 图像生成 独立线路 功能路由 阅读",
      blocks: [
        { type: "p", text: "聊天模型只负责文字对话。看图、朗读、画图和阅读，通常需要不同的模型或接口。" },
        { type: "bullets", items: [
          "识图 API：发图片让角色看时使用。",
          "角色语音：把文字合成语音时使用。",
          "生图 API：角色画图、游戏生图时使用。",
          "阅读 API：伴读和长文档处理时使用。"
        ] },
        { type: "p", text: "哪个功能不工作，就先去对应那一项检查，不要只盯着主聊天模型。" }
      ]
    },
    {
      id: "api-errors",
      section: "api",
      title: "401、404、429、超时分别是什么意思",
      summary: "先看状态码，能少猜很多。",
      keywords: "401 403 404 429 超时 timeout 报错 状态码 余额 限流",
      blocks: [
        { type: "bullets", items: [
          "401 / 403：Key 不对、没权限，或者复制时多了空格。",
          "404：基础地址或模型名不对，接口路径不存在。",
          "429：请求太频繁或额度用尽，等一会儿或换线路。",
          "超时：网络、线路或模型太慢。先换短消息重试，再看线路体检。"
        ] },
        { type: "p", text: "「用量控制台」能看到最近的调用和报错，比反复重发更有用。" }
      ]
    },
    {
      id: "api-cost",
      section: "api",
      title: "哪些操作会消耗 API",
      summary: "聊天、总结、语音和生图会；看说明书不会。",
      keywords: "消耗 API 费用 token 聊天 总结 语音 生图 帮助中心",
      blocks: [
        { type: "p", text: "会消耗线路额度的：发消息、让角色回复、记忆总结、角色语音、生图、识图和联网查资料。" },
        { type: "p", text: "不会消耗的：打开桌面、改设置、编辑角色卡、写世界书、导出备份、看帮助中心。" },
        { type: "note", text: "不确定时看「用量控制台」的调用记录，那里会留下实际请求。" }
      ]
    },
    {
      id: "chat-no-reply",
      section: "chat",
      title: "AI 不回复先查这五处",
      summary: "大部分不是角色坏了，是线路或设置没通。",
      keywords: "不回复 没反应 卡住 AI 不回 消息 失败 排查",
      blocks: [
        { type: "steps", items: [
          "设置里确认 Key、基础地址和主聊天模型都保存了。",
          "用「线路体检」发一条最小请求，先排除线路问题。",
          "看「用量控制台」有没有 401、404、429 或超时。",
          "确认当前角色的聊天线路没有被改到一条空线路。",
          "换一句很短的话重发，排除超长上下文或特殊符号导致的失败。"
        ] },
        { type: "p", text: "如果只是某一条消息失败，先看那条消息下面有没有重试或错误提示，不要连续猛点。" }
      ]
    },
    {
      id: "chat-failed",
      section: "chat",
      title: "私聊回复失败，怎么查看原文和处理",
      summary: "先留证据，再重试，别直接把整段聊天删了。",
      keywords: "私聊 回复失败 原文 报错 重试 日志 上下文 检查",
      blocks: [
        { type: "p", text: "回复失败时，页面通常会在那条消息附近留下错误提示。先点开提示或检查器，看清是网络、Key、模型还是内容太长。" },
        { type: "steps", items: [
          "复制错误提示里的状态码和短句，不要复制完整 Key。",
          "去「用量控制台」对照最近一次请求。",
          "如果是 429 或超时，等一会儿再用短消息重试。",
          "如果每次都在同一段内容失败，先把那段内容缩短或拆开。"
        ] },
        { type: "note", text: "重试前可以先导出备份。反复重发不会帮你跳过线路错误。" }
      ]
    },
    {
      id: "chat-bubble",
      section: "chat",
      title: "气泡、分段和表格排版",
      summary: "日常短句走气泡，带表格或代码的整条会铺开。",
      keywords: "气泡 分段 断句 表格 代码 引用 Markdown 排版 一条 多条",
      blocks: [
        { type: "p", text: "普通聊天会按微信气泡显示；模型输出表格、代码块、引用或小标题时，这一整条会改成头像加正文的铺开样式，不再塞进气泡。" },
        { type: "p", text: "如果一句话被拆得太碎，可以在聊天设定里调整分段或单气泡选项；如果表格太宽，左右滑动表格即可。" },
        { type: "note", text: "带表格的回复不会为了排版多请求一次模型，仍是同一次输出。" }
      ]
    },
    {
      id: "chat-role",
      section: "chat",
      title: "角色为什么不按设定说话",
      summary: "先看角色卡，再看世界书和记忆有没有真的进去。",
      keywords: "角色 设定 人设 OOC 不按设定 世界书 记忆 提示词 模式",
      blocks: [
        { type: "bullets", items: [
          "角色卡：名字、性格、说话方式、开场白是否写清楚。",
          "世界书：有没有启用、有没有挂给当前角色、读法是否适合。",
          "记忆：旧记忆是否和新设定冲突，必要时先停用或清理。",
          "模式：纯 RP 和人机恋对“是否知道自己是 AI”的处理不同。"
        ] },
        { type: "p", text: "改完设定后，新开一轮聊天再观察。角色不会瞬间重读所有旧上下文。" }
      ]
    },
    {
      id: "chat-group",
      section: "chat",
      title: "群聊和单聊有什么不同",
      summary: "群聊多了成员、顺序和群工具，也更容易抢话。",
      keywords: "群聊 单聊 成员 群工具 顺序 抢话 记忆 区别",
      blocks: [
        { type: "p", text: "单聊是一对一；群聊要选成员、定顺序和规则，回复会带角色名和头像。" },
        { type: "bullets", items: [
          "群聊记忆通常归到群，不会自动混进每个角色的单聊。",
          "成员太多、上下文太长时，回复会更慢，也更容易乱序。",
          "想让某个角色先说，可以在群设定里调整顺序或点名。"
        ] },
        { type: "p", text: "群聊出问题，先看成员线路是否可用，再看群设定有没有把它排除。" }
      ]
    },
    {
      id: "world-not-work",
      section: "world",
      title: "世界书不生效",
      summary: "启用、挂载、读法和优先级，四件事缺一不可。",
      keywords: "世界书 不生效 没读到 启用 挂载 角色 读法 优先级 token",
      blocks: [
        { type: "steps", items: [
          "确认这本书是启用状态，不是草稿。",
          "确认它已经挂给当前角色，或者当前群聊成员能读到。",
          "检查读法：是常驻、按关键词触发，还是只读某一段。",
          "书太长时看 token 和优先级，别让最重要的设定被挤掉。"
        ] },
        { type: "p", text: "改完世界书后，最好新开一轮对话验证，不要只看上一轮的回复。" }
      ]
    },
    {
      id: "world-diff",
      section: "world",
      title: "角色卡、世界书、记忆的区别",
      summary: "角色卡是他是谁，世界书是世界怎么运转，记忆是发生过什么。",
      keywords: "角色卡 世界书 记忆 区别 人设 设定 事件 长期记忆",
      blocks: [
        { type: "bullets", items: [
          "角色卡：角色的身份、性格、说话方式和关系起点。",
          "世界书：世界观、地点、规则、配角和其他背景知识。",
          "记忆：聊天里真实发生过的事，按时间和重要性沉淀。"
        ] },
        { type: "p", text: "角色忘了刚发生的事，先查记忆；角色不知道某个设定，先查世界书；角色从一开始就不像，先改角色卡。" }
      ]
    },
    {
      id: "world-token",
      section: "world",
      title: "世界书太长会不会吃掉上下文",
      summary: "会。不是越多越好，重要的是该出现的时候出现。",
      keywords: "世界书 太长 token 上下文 截断 优先级 关键词 常驻",
      blocks: [
        { type: "p", text: "世界书会占提示词空间。常驻内容太多，聊天历史、记忆和当前消息都会被挤压。" },
        { type: "bullets", items: [
          "核心规则可以常驻，细节尽量用关键词触发。",
          "同一件事不要在多本书里重复写。",
          "发现角色开始忘最近对话，先减常驻世界书，再加记忆或缩短历史。"
        ] }
      ]
    },
    {
      id: "data-export",
      section: "data",
      title: "导出完整存档",
      summary: "先导出，再折腾设置或换设备。",
      keywords: "导出 备份 完整存档 JSON 文件 恢复 数据",
      blocks: [
        { type: "p", text: "打开「设置 → 数据与备份 → 离线备份」，导出完整备份文件。" },
        { type: "bullets", items: [
          "备份包含聊天、角色、世界书、设置和大部分本地数据。",
          "文件建议改个日期名，放到网盘或电脑里，不要只留手机。",
          "导入会覆盖当前本地数据，导入前先确认现有内容已经导出。"
        ] },
        { type: "note", text: "图片很多时备份会比较大，导出后等文件真正保存完再关页面。" }
      ]
    },
    {
      id: "data-move",
      section: "data",
      title: "换手机或换浏览器怎么迁移",
      summary: "用导出文件搬，不要指望浏览器自己同步。",
      keywords: "换手机 换浏览器 迁移 同步 导出 导入 跨设备",
      blocks: [
        { type: "steps", items: [
          "在旧设备导出完整备份。",
          "把备份文件传到新设备，确认文件完整。",
          "在新设备打开小手机，进入「离线备份 → 导入」。",
          "导入完成后刷新页面，检查角色、聊天和设置是否都在。"
        ] },
        { type: "p", text: "不同浏览器和不同系统各有自己的本地存储，不会自动互通。跨设备同步是另一项独立功能，不能替代备份。" }
      ]
    },
    {
      id: "data-clear",
      section: "data",
      title: "清空聊天与缓存会删什么",
      summary: "会删本地聊天和历史图片，动手前先备份。",
      keywords: "清空 删除 缓存 聊天记录 图片 数据 恢复 备份",
      blocks: [
        { type: "p", text: "「清空聊天与缓存」会删掉本地聊天记录和历史图片，属于不可逆操作。" },
        { type: "bullets", items: [
          "先导出完整备份，再清空。",
          "只想释放空间，可以先看「存储中心」是哪一类占用最多。",
          "清空浏览器站点数据，也可能把角色、设置和备份一起清掉。"
        ] },
        { type: "note", text: "不确定时不要点确认。先备份，永远比事后找回稳。" }
      ]
    },
    {
      id: "trouble-blank",
      section: "trouble",
      title: "白屏、卡顿、图片不显示",
      summary: "先刷新和换网络，再怀疑数据或缓存。",
      keywords: "白屏 卡顿 卡住 图片 不显示 刷新 缓存 网络 壁纸",
      blocks: [
        { type: "steps", items: [
          "先刷新页面，确认不是一次性的加载失败。",
          "切换 Wi-Fi / 流量，排除当前网络问题。",
          "图片不显示时，先看图片线路和额度，再看原图是否还在本地。",
          "仍然卡顿时，换一张更小的壁纸，减少桌面小组件和大量历史图片。"
        ] },
        { type: "p", text: "如果只有某个页面白，先回桌面再重新进入；如果整站白，先别清缓存，确认数据备份是否还在。" }
      ]
    },
    {
      id: "trouble-voice",
      section: "trouble",
      title: "语音没声音 / 麦克风没反应",
      summary: "先查权限，再查语音线路。",
      keywords: "语音 没声音 麦克风 权限 TTS 朗读 录音 浏览器",
      blocks: [
        { type: "bullets", items: [
          "手机静音、媒体音量、蓝牙耳机先确认。",
          "浏览器要给麦克风和音频权限；iOS 上尤其容易默认拒绝。",
          "语音合成和语音输入是两条不同能力：听不到是 TTS，录不了是麦克风。",
          "都正常还不出声，去「角色语音」检查线路和音色。"
        ] },
        { type: "p", text: "网页被切到后台后，音频可能被系统暂停。回到前台再试一次。" }
      ]
    },
    {
      id: "trouble-ios",
      section: "trouble",
      title: "iOS 后台保活和通知",
      summary: "网页没有真正的后台常驻，通知也受系统限制。",
      keywords: "iOS 后台 保活 通知 锁屏 推送 PWA 网页 限制",
      blocks: [
        { type: "p", text: "iOS 会回收后台网页，网页本身不能像原生 App 一样长期常驻。回到桌面或切到别的 App 后，聊天可能暂停。" },
        { type: "bullets", items: [
          "需要持续回复时，尽量把页面留在前台。",
          "锁屏通知要在系统里允许通知；没授权就不会弹。",
          "省电模式、低电量模式和专注模式都可能延迟通知。"
        ] },
        { type: "note", text: "如果当前版本提供后台音频或保活开关，按设置页提示开启；没有就不要靠反复重装解决。" }
      ]
    },
    {
      id: "trouble-help",
      section: "trouble",
      title: "找不到答案怎么办",
      summary: "先搜关键词，再回设置逐项检查。",
      keywords: "找不到 帮助 反馈 问管家 客服 搜不到 解决",
      blocks: [
        { type: "p", text: "先在帮助中心搜具体词，比如「401」「世界书」「备份」，不要搜一整句话。" },
        { type: "p", text: "还没解决，就回设置按对应分类检查：线路去「API 预设与连接」，数据去「离线备份」，存储去「存储中心」。" },
        { type: "note", text: "帮助中心不接模型。需要角色帮你分析时，再去问管家，那一步才会消耗 API。" }
      ]
    }
  ];

  var FAQ_IDS = ["chat-no-reply", "chat-failed", "world-not-work", "data-export", "start-first"];

  var CHIPS = [
    { label: "API 配置", query: "API" },
    { label: "回复异常", query: "不回复" },
    { label: "存档备份", query: "备份" },
    { label: "模型入门", query: "模型" }
  ];

  var ARTICLE_BY_ID = {};
  ARTICLES.forEach(function (a) { ARTICLE_BY_ID[a.id] = a; });

  function sectionTitle(id) {
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return SECTIONS[i].title;
    return "帮助";
  }

  function plainText(article) {
    var out = [article.title, article.summary, article.keywords || ""];
    (article.blocks || []).forEach(function (b) {
      if (b.text) out.push(b.text);
      if (b.items) out.push(b.items.join(" "));
    });
    return out.join(" ");
  }

  function articleMatches(article, query) {
    if (!query) return true;
    return plainText(article).toLowerCase().indexOf(query.toLowerCase()) >= 0;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function markOnboarded() {
    try { localStorage.setItem(STORAGE_ONBOARDED, "1"); } catch (e) {}
    var banner = document.getElementById("help-firstrun-banner");
    if (banner) banner.remove();
  }

  function openHelpHome() {
    markOnboarded();
    if (typeof openPage === "function") openPage("page-help-center");
  }

  function openHelpArticle(id) {
    var article = ARTICLE_BY_ID[id];
    if (!article) {
      openHelpHome();
      return;
    }
    markOnboarded();
    var kicker = document.getElementById("help-article-kicker");
    var title = document.getElementById("help-article-title");
    var summary = document.getElementById("help-article-summary");
    var content = document.getElementById("help-article-content");
    if (kicker) kicker.textContent = sectionTitle(article.section) + " · 本地说明";
    if (title) title.textContent = article.title;
    if (summary) summary.textContent = article.summary;
    if (content) {
      content.innerHTML = "";
      (article.blocks || []).forEach(function (block) {
        if (block.type === "steps" || block.type === "bullets") {
          var list = el(block.type === "steps" ? "ol" : "ul", "help-article-list help-article-" + block.type);
          (block.items || []).forEach(function (item) { list.appendChild(el("li", "", item)); });
          content.appendChild(list);
          return;
        }
        if (block.type === "note") {
          var note = el("div", "help-article-note");
          note.appendChild(el("span", "help-article-note-mark", "!"));
          note.appendChild(el("p", "", block.text || ""));
          content.appendChild(note);
          return;
        }
        if (block.text) content.appendChild(el("p", "help-article-p", block.text));
      });
    }
    var body = document.querySelector("#page-help-article .page-generic-body");
    if (body) body.scrollTop = 0;
    if (typeof openPage === "function") openPage("page-help-article");
  }

  function buildSearchResult(article) {
    var item = el("button", "help-result-item");
    item.type = "button";
    item.setAttribute("data-article", article.id);
    item.appendChild(el("span", "help-result-title", article.title));
    item.appendChild(el("span", "help-result-summary", article.summary));
    item.appendChild(el("span", "help-result-arrow", "›"));
    item.addEventListener("click", function () { openHelpArticle(article.id); });
    return item;
  }

  function applySearch(query) {
    var home = document.getElementById("help-home-sections");
    var results = document.getElementById("help-search-results");
    var clear = document.getElementById("help-search-clear");
    var input = document.getElementById("help-search-input");
    var normalized = (query || "").trim();
    if (clear) clear.hidden = !normalized;
    if (!home || !results) return;
    if (!normalized) {
      home.hidden = false;
      results.hidden = true;
      results.innerHTML = "";
      return;
    }
    home.hidden = true;
    results.hidden = false;
    results.innerHTML = "";
    var found = ARTICLES.filter(function (a) { return articleMatches(a, normalized); });
    results.appendChild(el("div", "help-results-meta", "找到 " + found.length + " 篇相关说明"));
    if (!found.length) {
      var empty = el("div", "help-empty");
      empty.appendChild(el("div", "help-empty-title", "没找到"));
      empty.appendChild(el("p", "", "换个短一点的词试试，比如 API、备份、世界书、401。"));
      var reset = el("button", "help-empty-btn", "清空搜索");
      reset.type = "button";
      reset.addEventListener("click", function () {
        if (input) input.value = "";
        applySearch("");
        if (input) input.focus();
      });
      empty.appendChild(reset);
      results.appendChild(empty);
      return;
    }
    found.forEach(function (a) { results.appendChild(buildSearchResult(a)); });
  }

  function buildSections() {
    var home = document.getElementById("help-home-sections");
    if (!home) return;
    home.innerHTML = "";

    var faq = el("section", "help-block help-faq-block");
    faq.appendChild(el("div", "help-block-head", "常见问题"));
    FAQ_IDS.forEach(function (id) {
      var article = ARTICLE_BY_ID[id];
      if (!article) return;
      var row = el("button", "help-faq-row");
      row.type = "button";
      row.appendChild(el("span", "help-faq-title", article.title));
      row.appendChild(el("span", "help-faq-arrow", "›"));
      row.addEventListener("click", function () { openHelpArticle(id); });
      faq.appendChild(row);
    });
    home.appendChild(faq);

    var all = el("section", "help-block help-topics-block");
    all.appendChild(el("div", "help-block-head", "全部主题"));
    SECTIONS.forEach(function (section) {
      var group = el("div", "help-topic-group");
      group.appendChild(el("div", "help-topic-title", section.title));
      group.appendChild(el("div", "help-topic-subtitle", section.subtitle));
      var pills = el("div", "help-topic-pills");
      ARTICLES.filter(function (a) { return a.section === section.id; }).forEach(function (article) {
        var pill = el("button", "help-topic-pill", article.title);
        pill.type = "button";
        pill.addEventListener("click", function () { openHelpArticle(article.id); });
        pills.appendChild(pill);
      });
      group.appendChild(pills);
      all.appendChild(group);
    });
    home.appendChild(all);

    var footer = el("div", "help-footer");
    footer.appendChild(el("div", "help-footer-title", "还没解决？"));
    footer.appendChild(el("p", "", "回设置逐项检查线路、数据或存储。帮助内容都在本地，不会消耗 API。"));
    var back = el("button", "help-footer-btn", "回设置检查");
    back.type = "button";
    back.addEventListener("click", function () { if (typeof openPage === "function") openPage("page-api"); });
    footer.appendChild(back);
    home.appendChild(footer);
  }

  function buildPage() {
    if (document.getElementById("page-help-center")) return;
    var anchor = document.getElementById("page-api");
    if (!anchor) return;

    var page = document.createElement("section");
    page.className = "view-page help-center-page";
    page.id = "page-help-center";
    page.innerHTML =
      '<header class="ios-setting-nav">' +
        '<button class="ios-nav-action" onclick="openPage(\'page-api\')">‹</button>' +
        '<div class="ios-nav-title">帮助中心</div>' +
        '<button class="ios-nav-action" onclick="openPage(\'page-api\')">完成</button>' +
      '</header>' +
      '<div class="page-generic-body help-center-body">' +
        '<div class="help-hero">' +
          '<div class="help-kicker">使用说明书</div>' +
          '<h1 class="help-title">你想了解什么？</h1>' +
          '<p class="help-lead">内容都在本地，不会请求模型，也不消耗 API。</p>' +
        '</div>' +
        '<div class="help-search-wrap">' +
          '<svg class="help-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.8" cy="10.8" r="6.2"></circle><path d="M15.4 15.4l4.1 4.1"></path></svg>' +
          '<input id="help-search-input" class="help-search-input" type="search" autocomplete="off" placeholder="搜索功能或遇到的问题" />' +
          '<button id="help-search-clear" class="help-search-clear" type="button" aria-label="清空搜索" hidden>×</button>' +
        '</div>' +
        '<div class="help-chips" id="help-chips"></div>' +
        '<div id="help-home-sections"></div>' +
        '<div id="help-search-results" class="help-search-results" hidden></div>' +
      '</div>';
    anchor.insertAdjacentElement("afterend", page);

    var articlePage = document.createElement("section");
    articlePage.className = "view-page help-article-page";
    articlePage.id = "page-help-article";
    articlePage.innerHTML =
      '<header class="ios-setting-nav">' +
        '<button class="ios-nav-action" onclick="openPage(\'page-help-center\')">‹</button>' +
        '<div class="ios-nav-title">帮助中心</div>' +
        '<button class="ios-nav-action" onclick="openPage(\'page-api\')">完成</button>' +
      '</header>' +
      '<div class="page-generic-body help-article-body">' +
        '<div class="help-article-kicker" id="help-article-kicker">本地说明</div>' +
        '<h1 class="help-article-title" id="help-article-title"></h1>' +
        '<p class="help-article-summary" id="help-article-summary"></p>' +
        '<div class="help-article-content" id="help-article-content"></div>' +
        '<button type="button" class="help-article-back" onclick="openPage(\'page-help-center\')">‹ 返回帮助中心</button>' +
      '</div>';
    page.insertAdjacentElement("afterend", articlePage);

    var chips = document.getElementById("help-chips");
    if (chips) {
      CHIPS.forEach(function (chip) {
        var btn = el("button", "help-chip", chip.label);
        btn.type = "button";
        btn.addEventListener("click", function () {
          var input = document.getElementById("help-search-input");
          if (input) input.value = chip.query;
          applySearch(chip.query);
        });
        chips.appendChild(btn);
      });
    }
    buildSections();

    var input = document.getElementById("help-search-input");
    var clear = document.getElementById("help-search-clear");
    if (input) input.addEventListener("input", function () { applySearch(input.value); });
    if (clear) clear.addEventListener("click", function () {
      if (input) { input.value = ""; applySearch(""); input.focus(); }
    });
  }

  function buildSettingsEntry() {
    if (document.getElementById("settings-help-entry")) return true;
    var card = document.getElementById("settings-profile-card");
    if (!card || !card.parentNode) return false;
    var entry = document.createElement("button");
    entry.type = "button";
    entry.id = "settings-help-entry";
    entry.className = "settings-help-entry";
    entry.setAttribute("aria-label", "打开帮助中心");
    entry.innerHTML =
      '<span class="settings-help-entry-icon" aria-hidden="true">?</span>' +
      '<span class="settings-help-entry-main">' +
        '<span class="settings-help-entry-title">帮助中心</span>' +
        '<span class="settings-help-entry-sub">新手指南 · 常见问题 · 功能说明</span>' +
      '</span>' +
      '<span class="settings-help-entry-arrow" aria-hidden="true">›</span>';
    entry.addEventListener("click", openHelpHome);
    card.insertAdjacentElement("afterend", entry);
    return true;
  }

  function ensureEntry(attempt) {
    if (buildSettingsEntry()) return;
    if ((attempt || 0) > 70) return;
    setTimeout(function () { ensureEntry((attempt || 0) + 1); }, 100);
  }

  function showFirstRunBanner() {
    try {
      if (localStorage.getItem(STORAGE_ONBOARDED) || localStorage.getItem(STORAGE_DISMISSED)) return;
    } catch (e) {}
    if (document.getElementById("help-firstrun-banner")) return;
    var home = document.getElementById("page-home");
    if (!home) return;
    var banner = document.createElement("div");
    banner.id = "help-firstrun-banner";
    banner.className = "help-firstrun-banner";
    banner.innerHTML =
      '<button type="button" class="help-firstrun-main">' +
        '<span class="help-firstrun-icon" aria-hidden="true">?</span>' +
        '<span class="help-firstrun-copy">' +
          '<span class="help-firstrun-title">第一次用小手机？</span>' +
          '<span class="help-firstrun-sub">3 分钟上手：配 API、建角色、开始聊天</span>' +
        '</span>' +
        '<span class="help-firstrun-arrow" aria-hidden="true">›</span>' +
      '</button>' +
      '<button type="button" class="help-firstrun-close" aria-label="关闭引导">×</button>';
    banner.querySelector(".help-firstrun-main").addEventListener("click", function () {
      openHelpArticle("start-first");
    });
    banner.querySelector(".help-firstrun-close").addEventListener("click", function () {
      try { localStorage.setItem(STORAGE_DISMISSED, "1"); } catch (e) {}
      banner.remove();
    });
    home.appendChild(banner);
    setTimeout(function () { banner.classList.add("is-show"); }, 900);
  }

  window.openHelpCenter = openHelpHome;
  window.openHelpArticle = openHelpArticle;

  function boot() {
    buildPage();
    ensureEntry(0);
    setTimeout(showFirstRunBanner, 700);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
