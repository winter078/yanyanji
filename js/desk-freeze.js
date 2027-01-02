/* 后台页降温：把“当前没显示”的页面里的音频/视频停掉，并暂停它们的循环动画。
   只碰“确实不可见”（computed display === none）的页，可见页一律不动，
   避免误伤设置子页这类不走 .active 的页面。整段可以随时删掉，不改变布局。 */
(function () {
  if (window.__momFreeze) return;
  window.__momFreeze = true;

  var COLD = 'mom-cold';
  /* 这几个 App 的音频是 new Audio() 的游离对象，离开就该停（上一首还在响就是这么来的）。
     音乐 App 不在此列，后台继续放。 */
  var KILL_AUDIO_PAGES = { 'page-douyin': 1, 'page-xhs': 1, 'page-watch': 1, 'page-comic': 1 };
  var curPage = '';
  var owned = [];
  var tCool = 0;

  function injectCss() {
    if (document.getElementById('__mom_cold_css')) return;
    var st = document.createElement('style');
    st.id = '__mom_cold_css';
    st.textContent = '.view-page.mom-cold *{animation-play-state:paused!important}';
    (document.head || document.documentElement).appendChild(st);
  }

  /* new Audio() 出来的对象不挂在 DOM 上，页面隐藏了照样响，所以自己记一份归属 */
  (function patchAudio() {
    var Native = window.Audio;
    if (!Native || Native.__momTracked) return;
    function Track(a) {
      try {
        owned.push({ a: a, page: curPage });
        if (owned.length > 40) owned.splice(0, owned.length - 40);
        a.addEventListener('play', function () {
          for (var i = 0; i < owned.length; i++) if (owned[i].a === a) { owned[i].page = curPage; break; }
        });
      } catch (e) {}
    }
    function MomAudio(src) {
      var a = new Native(src);
      Track(a);
      return a;
    }
    MomAudio.prototype = Native.prototype;
    MomAudio.__momTracked = true;
    try { window.Audio = MomAudio; } catch (e) {}
  })();

  function killOwned(pageId) {
    for (var i = 0; i < owned.length; i++) {
      var o = owned[i];
      if (o.page !== pageId || !o.a) continue;
      try { if (!o.a.paused) o.a.pause(); } catch (e) {}
    }
  }

  function shown(p) {
    try {
      var cs = getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      return true;
    } catch (e) { return true; }
  }

  function pauseMedia(p) {
    var m;
    try { m = p.querySelectorAll('video,audio'); } catch (e) { m = []; }
    for (var i = 0; i < m.length; i++) {
      try { if (!m[i].paused) m[i].pause(); } catch (e) {}
    }
  }

  function tick() {
    var pages = document.querySelectorAll('.view-page');
    for (var k = 0; k < pages.length; k++) {
      var p = pages[k];
      if (!p.id) continue;
      var isActive = p.classList.contains('active');
      if (KILL_AUDIO_PAGES[p.id] && !isActive) killOwned(p.id);
      // fs104：先看内联 display 就走 —— 全站隐藏页面都是 openPage 里写的内联
      // display:none，读 style.display 不花任何排版时间。
      // 原来这里对每个 .view-page 无条件 getComputedStyle，而 getComputedStyle 会
      // 强制浏览器把刚切完页的整棵 DOM 立刻重排一遍（实测音乐页那次单帧 Layout 89ms），
      // 正好砸在切换动画收尾上。只有内联 display 为空白的少数页（设置子页这类）
      // 才回退去读 computed style。
      if (isActive) {
        if (p.classList.contains(COLD)) p.classList.remove(COLD);
        continue;
      }
      if (p.style && p.style.display === 'none') {
        if (!p.classList.contains(COLD)) p.classList.add(COLD);
        pauseMedia(p);
        continue;
      }
      if (shown(p)) {
        if (p.classList.contains(COLD)) p.classList.remove(COLD);
        continue;
      }
      if (!p.classList.contains(COLD)) p.classList.add(COLD);
      pauseMedia(p);
    }
  }

  function afterSwitch() {
    var on = document.querySelectorAll('.view-page.active');
    if (on.length) curPage = on[on.length - 1].id;
    if (tCool) clearTimeout(tCool);
    tCool = setTimeout(tick, 380);
  }

  function install() {
    var orig = window.openPage;
    if (typeof orig !== 'function') { setTimeout(install, 300); return; }
    if (orig.__momColdInner) return;
    var wrapped = function () {
      var r = orig.apply(this, arguments);
      afterSwitch();
      return r;
    };
    wrapped.__momColdInner = true;
    window.openPage = wrapped;
    injectCss();
    afterSwitch();
    setInterval(tick, 2500);
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (window.openPage && window.openPage.__momColdInner) { clearInterval(timer); return; }
    if (typeof window.openPage === 'function') install();
    if (tries > 100) clearInterval(timer);
  }, 300);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install, { once: true });
  } else {
    install();
  }
})();
