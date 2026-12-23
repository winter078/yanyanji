/* 小按钮热区补偿：宽度/高度不足 44px 的按钮，用伪元素把可点范围撑到 44px。
   视觉尺寸不变，只让手指更容易点到。新增的按钮也会自动被补上。

   性能注意（2026-12-24）：旧版每次 DOM 变动都全量扫描 document，每个候选元素
   都要 getComputedStyle + 最多 8 层祖先 getComputedStyle + getBoundingClientRect，
   滑桌面时页内小组件一挂载就会触发一次，等于一次几百毫秒的强制样式重算（真机上
   表现成「滑到新的一页，图标要卡一下才出来」）。现在改成：
   1) 只扫「新加进来的节点」那棵子树，不再全量；
   2) 子树根尺寸为 0（没显示的弹层）直接整棵跳过，一次 rect 就完事；
   3) 祖先 pointer-events 在同一轮扫描内做缓存，不重复问浏览器；
   4) 全量扫描只在开机、resize 和两次稳定兜底里做，且同样带尺寸剪枝。 */
(function () {
  if (window.__momTouchReady) return;
  window.__momTouchReady = true;

  var MIN = 44;
  var MAX_GROW = 12; // 最多往外撑 12px，太多会误点到旁边的按钮

  var SELECTOR = 'button, [role="button"], .icon-btn, .chat-circle-btn, .moments-action-btn, .moments-back-btn, a.ios-app-item';

  var peCache = null; // 一轮扫描内的祖先 pointer-events 缓存

  function peOf(el) {
    if (!peCache) peCache = new Map();
    var v = peCache.get(el);
    if (v === undefined) {
      try { v = getComputedStyle(el).pointerEvents; } catch (e) { v = ''; }
      peCache.set(el, v);
    }
    return v;
  }

  function isBlankRect(r) { return !r || r.width === 0 || r.height === 0; }

  function patch(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.__momPatched) return;
    var r = el.getBoundingClientRect();
    if (isBlankRect(r)) return;              // 没显示：不补，也不标记
    if (r.width >= MIN && r.height >= MIN) return;
    if (peOf(el) === 'none') return;         // 自己不接点击就不扩

    // 祖先里只要有一个不吃点击（已关闭但还 display:flex 的遮罩），就不要给它扩热区
    var up = el.parentElement;
    var depth = 0;
    while (up && up !== document.body && depth < 8) {
      if (peOf(up) === 'none') return;
      up = up.parentElement;
      depth++;
    }

    el.__momPatched = true;
    el.classList.add('mom-tap-hit');
    if (r.height < MIN) {
      var h = MIN;
      if (h > r.height + MAX_GROW) h = r.height + MAX_GROW;
      el.style.setProperty('--mom-hit-h', h + 'px');
    }
    if (r.width < MIN) {
      var w = MIN;
      if (w > r.width + MAX_GROW) w = r.width + MAX_GROW;
      el.style.setProperty('--mom-hit-w', w + 'px');
    }
  }

  function scanIn(root) {
    if (!root || root.nodeType !== 1) return;
    // 整棵子树都没尺寸（display:none 的弹层 / 未激活页面）就跳过，省掉内部几百次 getComputedStyle
    if (isBlankRect(root.getBoundingClientRect())) return;
    if (root.matches && root.matches(SELECTOR)) patch(root);
    var list = root.querySelectorAll(SELECTOR);
    for (var i = 0; i < list.length; i++) patch(list[i]);
  }

  function scan(root) {
    peCache = null;
    try {
      if (root && root.nodeType === 1 && root !== document.body && root !== document.documentElement) {
        scanIn(root);
      } else {
        scanIn(document.body || document.documentElement);
      }
    } catch (e) {}
    peCache = null;
  }

  function scanNodes(nodes) {
    peCache = null;
    try {
      for (var i = 0; i < nodes.length; i++) scanIn(nodes[i]);
    } catch (e) {}
    peCache = null;
  }

  var pending = [];
  var timer = null;
  function queue(nodes) {
    if (nodes) for (var i = 0; i < nodes.length; i++) pending.push(nodes[i]);
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      var list = pending;
      pending = [];
      scanNodes(list);
    }, 160);
  }

  function boot() {
    // 开机首扫挪到空闲时，不跟首屏抢主线程
    var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 300); };
    idle(function () { scan(document); }, { timeout: 1500 });
    // 新增的弹层/按钮：只扫新加进来的节点
    try {
      new MutationObserver(function (list) {
        var added = [];
        for (var i = 0; i < list.length; i++) {
          var ns = list[i].addedNodes;
          if (!ns || !ns.length) continue;
          for (var j = 0; j < ns.length; j++) {
            if (ns[j].nodeType === 1) added.push(ns[j]);
          }
        }
        if (added.length) queue(added);
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    window.addEventListener('resize', function () { queue([document.body]); }, { passive: true });
    window.addEventListener('orientationchange', function () { queue([document.body]); }, { passive: true });
    // 打开页面/弹层后尺寸可能才稳定，补两轮（带尺寸剪枝，成本很低）
    setTimeout(function () { scan(document); }, 900);
    setTimeout(function () { scan(document); }, 2200);
    // 有些容器是靠切 class 显隐的（不会新增节点），5 秒后补一次兜底，不跟首屏抢
    setTimeout(function () { scan(document); }, 5000);
    // 显式暴露：切页/开弹层后可主动补一次
    window.momTouchScan = function (root) { scan(root || document); };

    // 切页时只补扫目标页：页面壳可能在开机时就是隐藏的，那时候量不到尺寸
    hookOpenPage();
  }

  function hookOpenPage() {
    var orig = window.openPage;
    if (typeof orig !== 'function' || orig.__momTouchHooked) return;
    var wrapped = function (id) {
      var ret = orig.apply(this, arguments);
      try {
        var el = typeof id === 'string' ? document.getElementById(id) : null;
        if (el) setTimeout(function () { scan(el); }, 80);
      } catch (e) {}
      return ret;
    };
    wrapped.__momTouchHooked = true;
    window.openPage = wrapped;
  }

  // openPage 往往比本文件晚定义，开机后短暂轮询把它挂上
  var hookTries = 0;
  var hookTimer = setInterval(function () {
    hookTries++;
    hookOpenPage();
    if (window.openPage && window.openPage.__momTouchHooked) clearInterval(hookTimer);
    else if (hookTries > 40) clearInterval(hookTimer);
  }, 250);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
