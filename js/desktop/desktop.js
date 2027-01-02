
// 通用 iOS 优雅文本编辑抽屉
let currentQuickModalCallback = null;
function openQuickTextModal(title, label, defaultValue, callback) {
  currentQuickModalCallback = callback;
  const modal = document.getElementById('quick-text-edit-modal');
  const titleEl = document.getElementById('quick-edit-title');
  const labelEl = document.getElementById('quick-edit-label');
  const inputEl = document.getElementById('quick-edit-input');
  const confirmBtn = document.getElementById('quick-edit-confirm-btn');

  if (titleEl) titleEl.innerText = title;
  if (labelEl) labelEl.innerText = label;
  if (inputEl) {
    inputEl.value = defaultValue || '';
    inputEl.placeholder = '输入' + label + '...';
  }

  if (confirmBtn) {
    confirmBtn.onclick = function() {
      const val = inputEl ? inputEl.value : '';
      if (!val || !val.trim()) {
        alert('内容不能为空哦');
        return;
      }
      if (typeof currentQuickModalCallback === 'function') {
        currentQuickModalCallback(val);
      }
      closeQuickTextEditModal();
    };
  }

  if (modal) {
    modal.classList.add('open');
    setTimeout(() => { if (inputEl) inputEl.focus(); }, 150);
  }
}

function closeQuickTextEditModal() {
  const modal = document.getElementById('quick-text-edit-modal');
  if (modal) modal.classList.remove('open');
  currentQuickModalCallback = null;
}


// ================= 图片轻量压缩与外观预设管理器 =================
function compressImageBase64(file, maxWidth = 1080, quality = 0.82) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// 替换原有的 uploadImageFile，加入无损微缩压缩，彻底告别 LocalStorage 爆仓
async function uploadImageFile(e, type) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  // 头像微缩到 400px，壁纸微缩到 1080px
  const maxDim = (type === 'heroAvatar' || type === 'widgetAvatar' || type === 'botAvatar') ? 400 : 1080;
  const compressed = await compressImageBase64(file, maxDim, 0.82);

  if (type === 'widgetAvatar') {
    appData.widgetAvatar = compressed;
    try { localStorage.setItem('momo_widget_avatar', compressed); } catch (e) {}
    const widgetAvatarEl = document.getElementById('hero-avatar-img');
    if (widgetAvatarEl) widgetAvatarEl.src = compressed;
    return;
  }

  if (type === 'globalBg') appData.globalBg = compressed;
  if (type === 'chatBg') {
    window.snapshotChatWall && window.snapshotChatWall();
    var savedBg = window.setChatWallPhoto ? window.setChatWallPhoto(compressed) : false;
    if (!savedBg) return;
  }
  if (type === 'heroBanner') appData.heroBanner = compressed;
  if (type === 'heroAvatar') appData.heroAvatar = compressed;
  if (type === 'artSquare') appData.artSquare = compressed;

  applyThemeAndImages();
  saveCurrentThemeManually(false);
  if (type === 'heroAvatar' && typeof window.refreshSettingsProfileCard === 'function') {
    window.refreshSettingsProfileCard();
  }
}

// 桌面背景恢复默认（暗色烟灰桌面），只动桌面，不碰聊天页
window.resetDesktopBg = function () {
  appData.globalBg = '';
  try {
    localStorage.removeItem('momo_global_bg');
    localStorage.removeItem('momo_bg_url');
  } catch (e) {}
  applyThemeAndImages();
};

// 手动保存外观当前配置
function saveCurrentThemeManually(showAlert = true) {
  try {
    localStorage.setItem('momo_global_bg', appData.globalBg || '');
    localStorage.setItem('momo_bg_url', appData.globalBg || '');
    localStorage.setItem('momo_hero_banner', appData.heroBanner || '');
    localStorage.setItem('momo_hero_avatar', appData.heroAvatar || '');
    localStorage.setItem('momo_art_square', appData.artSquare || '');
    localStorage.setItem('momo_chat_dim', appData.chatDim || '58');
    if (showAlert) alert('💾 已全量固化保存：\n✔ 全局桌面与个人资料\n✔ 个人资料星空插画\n✔ user可爱头像\n✔ 桌面双人合照！');
  } catch (err) {
    alert('保存失败：' + err.message);
  }
}

// 外观预设体系
function getThemePresets() {
  const local = localStorage.getItem('momo_theme_presets');
  if (local) {
    try { return JSON.parse(local); } catch(e){}
  }
  return [
    {
      id: "preset_default",
      name: "经典雪花星夜",
      globalBg: appData.globalBg || "",
      heroBanner: appData.heroBanner || "",
      heroAvatar: appData.heroAvatar || "",
      artSquare: appData.artSquare || "",
      chatDim: appData.chatDim || "58"
    }
  ];
}

function saveAsNewThemePreset() {
  const name = prompt('为当前这套外观起个名字（例如：冬日雪花、纯情合照）：');
  if (!name || !name.trim()) return;

  const presets = getThemePresets();
  presets.push({
    id: "preset_" + Date.now(),
    name: name.trim(),
    globalBg: appData.globalBg || "",
    heroBanner: appData.heroBanner || "",
    heroAvatar: appData.heroAvatar || "",
    artSquare: appData.artSquare || "",
    chatDim: appData.chatDim || "0.2"
  });

  try {
    localStorage.setItem('momo_theme_presets', JSON.stringify(presets));
    renderThemePresetsUI();
    alert('✨ 已成功保存为新预设：' + name.trim());
  } catch(e) {
    alert('预设存储失败，可能图片过多：' + e.message);
  }
}

function applyThemePreset(presetId) {
  const presets = getThemePresets();
  const target = presets.find(p => p.id === presetId);
  if (!target) return;

  if (target.globalBg !== undefined) appData.globalBg = target.globalBg;
  if (target.heroBanner !== undefined) appData.heroBanner = target.heroBanner;
  if (target.heroAvatar !== undefined) appData.heroAvatar = target.heroAvatar;
  if (target.artSquare !== undefined) appData.artSquare = target.artSquare;
  if (target.chatDim !== undefined) appData.chatDim = target.chatDim;

  applyThemeAndImages();
  saveCurrentThemeManually(false);
  renderThemePresetsUI();
  alert('已切换为外观预设：' + target.name);
}

function deleteThemePreset(presetId) {
  if (!confirm('确定删除这个外观预设吗？')) return;
  let presets = getThemePresets();
  presets = presets.filter(p => p.id !== presetId);
  localStorage.setItem('momo_theme_presets', JSON.stringify(presets));
  renderThemePresetsUI();
}

function renderThemePresetsUI() {
  const container = document.getElementById('theme-presets-container');
  if (!container) return;

  const presets = getThemePresets();
  container.innerHTML = presets.map(p => `
    <div style="display: flex; justify-content: space-between; align-items: center; background: var(--glass-faint); border: 1px solid var(--border-default); padding: 10px 14px; border-radius: 12px; margin-bottom: 8px;">
      <div style="font-size: 13px; font-weight: 600; color: var(--text-primary);">${p.name}</div>
      <div style="display: flex; gap: 8px;">
        <button class="wechat-send-btn" style="padding: 4px 10px; font-size: 11px; background: #07c160;" onclick="applyThemePreset('${p.id}')">应用</button>
        ${p.id !== 'preset_default' ? `<button class="art-comment-action-btn" onclick="deleteThemePreset('${p.id}')" style="color: #f87171;">🗑️</button>` : ''}
      </div>
    </div>
  `).join('');
}

// iOS 桌面滑动、晃动编辑模式、时钟与外观
    // 父页 → 子页：整页从右侧推入，父页向左让位；返回时反过来。
    // 只对“子页返回键正好指回上一页”的成对页面启用，其它页面仍走原来的轻量转场。
    var SLIDE_BACK_PARENT = {
      'page-chat': ['page-wechat-main'],
      'page-chat-setting': ['page-chat'],
      'page-story-setting': ['page-rp'],
      'page-fav-quotes': ['page-me'],
      'page-archive': ['page-chat-setting'],
      'page-chat-search': ['page-chat-setting'],
      'page-relation-graph': ['page-wechat-main'],
      'page-group-setting': ['page-wechat-main', 'page-chat'],
      'page-char-setting': ['page-wechat-main'],
      'page-character-moments': ['page-moments']
    };
    var __momSlideParentCache = {};
    function slideBackParentsOf(pageId) {
      if (!pageId) return [];
      if (SLIDE_BACK_PARENT[pageId]) return SLIDE_BACK_PARENT[pageId];
      if (__momSlideParentCache[pageId] !== undefined) return __momSlideParentCache[pageId];
      var parents = [];
      var page = document.getElementById(pageId);
      if (page) {
        // 页面左上角返回键是这一页的父页；用它来决定是否做“推门”转场。
        var btn = page.querySelector('header button[onclick*="openPage("]');
        if (btn) {
          var match = /openPage\(['"]([^'"]+)['"]\)/.exec(btn.getAttribute('onclick') || '');
          if (match && match[1] && match[1] !== pageId && match[1] !== 'page-home') {
            parents = [match[1]];
          }
        }
      }
      __momSlideParentCache[pageId] = parents;
      return parents;
    }
    function slideParentMatches(pageId, parentId) {
      return slideBackParentsOf(pageId).indexOf(parentId) >= 0;
    }
    function runPageSlide(prev, target, opening) {
      if (!prev || !target) return;
      var token = (window.__momPageSlideToken || 0) + 1;
      window.__momPageSlideToken = token;
      if (window.__momPageSlideAnims) {
        try {
          window.__momPageSlideAnims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
        } catch (e) {}
        window.__momPageSlideAnims = null;
      }
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        try { prev.style.display = 'none'; } catch (e) {}
        try {
          target.style.transform = '';
          target.style.willChange = '';
          target.style.boxShadow = '';
          target.style.zIndex = '';
          target.style.pointerEvents = '';
          target.classList.remove('is-page-transitioning');
        } catch (e) {}
        return;
      }
      if (typeof target.animate !== 'function') {
        try { prev.style.display = 'none'; } catch (e) {}
        try {
          target.style.transform = '';
          target.style.willChange = '';
          target.style.boxShadow = '';
          target.style.zIndex = '';
          target.style.pointerEvents = '';
          target.classList.remove('is-page-transitioning');
        } catch (e) {}
        return;
      }

      var w = target.clientWidth || target.offsetWidth || 390;
      var easing = 'cubic-bezier(.32,.72,0,1)';
      // 容器先到位（320ms），退走的那页晚 44ms 起、用 300ms 收尾：
      // 新页已经压上来，旧页还在慢慢退干净，形成「尾巴晚半拍」的跟随感。
      var duration = 320;
      var prevDuration = 300;
      var prevDelay = 44;
      var targetFrom = opening ? 'translate3d(100%,0,0)' : 'translate3d(-28%,0,0)';
      var targetTo = 'translate3d(0,0,0)';
      var prevFrom = opening ? 'translate3d(0,0,0)' : 'translate3d(0,0,0)';
      var prevTo = opening ? 'translate3d(-28%,0,0)' : 'translate3d(100%,0,0)';

      target.style.transform = targetFrom;
      target.style.willChange = 'transform';
      target.style.zIndex = '20';
      target.style.pointerEvents = '';
      prev.style.display = 'flex';
      prev.style.transform = prevFrom;
      prev.style.willChange = 'transform';
      prev.style.pointerEvents = 'none';
      prev.style.zIndex = opening ? '10' : '21';
      target.classList.add('is-page-transitioning');
      prev.classList.add('is-page-transitioning');
      try { document.body.classList.add('mom-page-switching'); } catch (e) {}
      // 切页期间不加大阴影：大范围实时阴影会额外触发合成层，iOS 上容易掉帧；
      // 只保留位移，转场结束后再把样式清空。
      target.style.boxShadow = 'none';

      // fs-spring1：进入的那一页越过终点一点点再回正（1.6%，390 宽约 6px），做出弹簧感；
      // 退走的那一页仍精确到位，否则它越过 100% 回弹时会从屏幕右边缘闪出一条。
      var overshoot = opening ? 'translate3d(-1.6%,0,0)' : 'translate3d(1.6%,0,0)';
      var targetAnim = target.animate(
        [
          { transform: targetFrom, offset: 0 },
          { transform: overshoot, offset: .72 },
          { transform: targetTo, offset: 1 }
        ],
        { duration: duration, easing: easing, fill: 'forwards' }
      );
      var prevAnim = prev.animate(
        [{ transform: prevFrom }, { transform: prevTo }],
        { duration: prevDuration, delay: prevDelay, easing: easing, fill: 'forwards' }
      );
      window.__momPageSlideAnims = [targetAnim, prevAnim];

      var done = false;
      var finish = function () {
        if (done || token !== window.__momPageSlideToken) return;
        done = true;
        window.__momPageSlideAnims = null;
        try { document.body.classList.remove('mom-page-switching'); } catch (e) {}
        try { targetAnim.cancel(); } catch (e) {}
        try { prevAnim.cancel(); } catch (e) {}
        try {
          target.style.transform = '';
          target.style.willChange = '';
          target.style.boxShadow = '';
          target.style.zIndex = '';
          target.style.pointerEvents = '';
          target.classList.remove('is-page-transitioning');
        } catch (e) {}
        try {
          prev.style.display = 'none';
          prev.style.transform = '';
          prev.style.willChange = '';
          prev.style.pointerEvents = '';
          prev.style.zIndex = '';
          prev.classList.remove('is-page-transitioning');
        } catch (e) {}
      };
      Promise.all([targetAnim.finished, prevAnim.finished]).then(finish, finish);
      setTimeout(finish, duration + prevDelay + prevDuration + 120);
    }

    // fs82：参考「小雨机」那种柔和过渡 —— 换页时不从图标位置放大，而是新页轻轻上浮淡入、
    // 旧页只淡出，再叠一层同色系的薄雾把两张不透明页交叉时的硬边化开（就是它"柔"的关键）。
    function momPageVeil() {
      var v = document.getElementById('mom-page-veil');
      if (!v) {
        v = document.createElement('div');
        v.id = 'mom-page-veil';
        var root = document.getElementById('phone-screen-root') || document.body;
        root.appendChild(v);
      }
      return v;
    }
    function momPageVeilPulse(from, dur) {
      try {
        var v = momPageVeil();
        if (v.__a) { try { v.__a.cancel(); } catch (e) {} }
        var start = (typeof from === 'number' && from > 0) ? from : .5;
        v.style.opacity = String(start);
        var span = dur || 340;
        var anim = v.animate(
          [{ opacity: start }, { opacity: 0 }],
          { duration: span, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' }
        );
        v.__a = anim;
        // 连点换页时前一轮的收尾不能把新一轮的雾掐掉，所以先认一下自己是不是当前那一个
        var clearVeil = function () {
          if (v.__a && v.__a !== anim) return;
          try { v.style.opacity = '0'; } catch (e) {}
          try { anim.cancel(); } catch (e) {}
          if (v.__a === anim) v.__a = null;
        };
        anim.finished.then(clearVeil, clearVeil);
        setTimeout(clearVeil, span + 140);
      } catch (e) {}
    }

    // 页面路由
    function openPage(pageId) {
      if (pageId === 'page-home') {
        document.body.classList.remove('view-active-subpage');
      } else {
        document.body.classList.add('view-active-subpage');
      }
      // fs104：这两处原来重复干活 —— else 分支里调了一次 exitIosEditMode，
      // 紧接着无条件又调一次；下面那句清理 .grid-drag-ghost 更是原样写了两遍。
      // exitIosEditMode 要遍历桌面图标，重复调用是白烧主线程，点开 App 那一刻正好卡在这。
      exitIosEditMode(); // 离开主页时退出晃动编辑模式
      if (typeof window.cleanupAllDragGhosts === 'function') window.cleanupAllDragGhosts();
      // 清理任何残留在屏幕上的拖拽虚影
      document.querySelectorAll('.grid-drag-ghost').forEach(el => el.remove());
      // 切页时把顶层弹层/抽屉收干净，避免有面板残留在桌面上
      if (typeof window.__momCloseOverlays === 'function') {
        try { window.__momCloseOverlays(); } catch (e) {}
      }

      const allPages = document.querySelectorAll('.view-page');
      const prevActive = document.querySelector('.view-page.active');
      const target = document.getElementById(pageId);
      const slideOpen = !!(prevActive && slideParentMatches(pageId, prevActive.id));
      const slideBack = !!(prevActive && slideParentMatches(prevActive.id, pageId));
      const slideEither = slideOpen || slideBack;
      // 同一个页面被再次 openPage（懒加载补渲染会这么干）：只补渲染，不动动画和显隐
      const samePage = !!(prevActive && target && prevActive === target);
      // 换页时才清上一轮的开页动画结束时间；同一页补渲染要保留它，
      // 这样补渲染也会等开页动画跑完再动手，不会把动画拖卡。
      if (!samePage) { try { window.__momOpenAnimEndAt = 0; } catch (e) {} }
      // 关键：先把上一页残留的动画全部取消，否则 fill:forwards 的 opacity:0 会一直粘在元素上，
      // 页面淡入播完之后又被拉回 0，看起来就是"只剩壁纸"
      const clearAnim = (p) => {
        try {
          if (typeof p.getAnimations === 'function') p.getAnimations().forEach(a => { try { a.cancel(); } catch (e) {} });
        } catch (e) {}
        p.style.opacity = '';
        p.style.transform = '';
        p.style.transformOrigin = '';
        p.style.willChange = '';
        p.classList.remove('is-page-transitioning');
        p.classList.remove('mom-open-transitioning');
        p.style.zIndex = '';
      };
      allPages.forEach(p => {
        const isPrev = !!(prevActive && p === prevActive && p.id !== pageId);
        const isTarget = p === target;
        // 同一页重复打开：别动它，正在跑的开页动画要保持
        if (isTarget && samePage) { if (!p.classList.contains('active')) p.classList.add('active'); return; }
        p.classList.remove('active');
        // 这两页做“整页横移”时，上一页必须留在下面，不能先被 display:none 掉。
        if (slideEither && p === prevActive) {
          p.style.display = 'flex';
          p.style.zIndex = slideOpen ? '10' : '21';
          p.style.transform = 'translate3d(0,0,0)';
          p.style.opacity = '';
          p.style.pointerEvents = 'none';
          p.style.willChange = 'transform';
          p.classList.add('is-page-transitioning');
          return;
        }
        // 其他已经隐藏的页面不要再逐页清动画/写样式：iOS 上这轮无意义的 style 失效
        // 也会拖慢聊天页上屏。等它下次成为目标页时再统一清。
        if (!isPrev && !isTarget) {
          if (p.style.display !== 'none') p.style.display = 'none';
          return;
        }
        try { p.style.animation = 'none'; } catch (e) {}
        clearAnim(p);
        // 要退出这一页的话先留着它，动画播完再隐藏
        if (isPrev) {
          // 打开聊天页不再做上一页的淡出/缩放：聊天页本来就有骨架态，
          // 让会话列表立刻退场，少一层整页合成，iOS 上能明显少掉一百多毫秒。
          if (pageId === 'page-chat') {
            p.style.display = 'none';
            return;
          }
          if (typeof p.animate === 'function') {
            try {
              p.style.zIndex = '11';
              let out;
              const backRect = window.__momOpenIconRect;
              if (p.id === 'page-home' && pageId !== 'page-home') {
                // 桌面垫在 App 下面，让 App 从上面长出来
                p.style.zIndex = '9';
                // fs102：打开 App 时桌面【不再】淡到 22%。
                // 之前那层 340ms 的全屏 opacity 动画等于让两块全屏图层同时动，
                // 既糊（桌面变灰透上来）又掉帧。iOS 本来就不淡桌面 ——
                // App 是从图标位置长出来把它盖住的，所以这里让桌面原地不动，
                // 只等开页动画跑完再收起。
                let done2 = false;
                const hideHome = () => {
                  if (done2) return;
                  done2 = true;
                  p.style.display = 'none';
                  p.style.opacity = '';
                  p.style.transform = '';
                  p.style.transformOrigin = '';
                  p.style.willChange = '';
                  p.style.zIndex = '';
                };
                setTimeout(hideHome, 330);
                return;
              }
              if (pageId === 'page-home' && backRect) {
                // fs102：关闭 App 也走 iOS 的 zoom out —— 缩回它被点开的那个图标。
                // fs82 那版是「原地淡出 + 下沉 14px」，等于原地消失、没有回程方向，
                // 所以关起来像"啪一下没了"。现在带着图标坐标回去，视线能跟得上。
                const W2 = window.innerWidth || 390;
                const H2 = window.innerHeight || 844;
                const s2 = Math.max(.16, Math.min(.32, backRect.width / W2));
                const dx2 = Math.round(backRect.left + backRect.width / 2 - W2 / 2);
                const dy2 = Math.round(backRect.top + backRect.height / 2 - H2 / 2);
                p.style.willChange = 'transform,opacity';
                p.style.transformOrigin = '50% 50%';
                p.classList.add('is-page-transitioning');
                p.classList.add('mom-open-transitioning');
                momPageVeilPulse(.14, 180);
                const toTf = 'translate3d(' + dx2 + 'px,' + dy2 + 'px,0) scale(' + s2.toFixed(3) + ')';
                out = p.animate(
                  [
                    { opacity: 1, transform: 'translate3d(0,0,0) scale(1)', offset: 0 },
                    { opacity: 1, offset: .32 },
                    { opacity: 0, transform: toTf, offset: 1 }
                  ],
                  { duration: 260, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }
                );
              } else {
                // fs102：关闭 App 改成 iOS 的 zoom out —— 缩回它被点开的那个图标。
                // fs99 那版是「原地淡出 + 缩到 .97」，等于原地消失，没有回程方向，
                // 看着就是"啪一下没了"。现在带着图标坐标回去，视线能跟得上。
                const W2 = window.innerWidth || 390;
                const H2 = window.innerHeight || 844;
                const ir2 = window.__momOpenIconRect;
                const s2 = ir2 ? Math.max(.16, Math.min(.32, ir2.width / W2)) : .94;
                const dx2 = ir2 ? Math.round(ir2.left + ir2.width / 2 - W2 / 2) : 0;
                const dy2 = ir2 ? Math.round(ir2.top + ir2.height / 2 - H2 / 2) : 0;
                p.style.willChange = 'transform,opacity';
                p.style.transformOrigin = '50% 50%';
                p.classList.add('is-page-transitioning');
                p.classList.add('mom-open-transitioning');
                const toTf = 'translate3d(' + dx2 + 'px,' + dy2 + 'px,0) scale(' + s2.toFixed(3) + ')';
                out = p.animate(
                  [
                    { opacity: 1, transform: 'translate3d(0,0,0) scale(1)', offset: 0 },
                    { opacity: 1, offset: .32 },
                    { opacity: 0, transform: toTf, offset: 1 }
                  ],
                  { duration: 260, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }
                );
              }
              let done = false;
              const hide = () => {
                if (done) return;
                done = true;
                try { out.cancel(); } catch (e) {}
                p.style.display = 'none';
                p.style.opacity = '';
                p.style.transform = '';
                p.style.transformOrigin = '';
                p.style.willChange = '';
                p.classList.remove('is-page-transitioning');
                p.classList.remove('mom-open-transitioning');
                p.style.zIndex = '';
              };
              out.finished.then(hide, hide);
              setTimeout(hide, 300);
            } catch (e) { p.style.display = 'none'; }
          } else {
            p.style.display = 'none';
          }
          return;
        }
        p.style.display = 'none'; // 强制 display: none，彻底粉碎 iOS Safari 幽灵图层缓存
      });

      // 重活往后挪：先让动画跑起来，渲染留到下一帧之后。
      // 如果这一下是「点图标打开 App」并且有开启动画，就把渲染排到动画结束之后：
      // 之前 90ms 就开始灌内容，主线程一忙，250ms 的放大动画就掉成"硬切"，看着像被塞进去。
      const defer = (fn) => {
        requestAnimationFrame(function () {
          let wait = 90;
          try {
            const endAt = window.__momOpenAnimEndAt || 0;
            const d = endAt - performance.now();
            if (d > wait) wait = d + 10;
          } catch (e) {}
          // fs102：页内毛玻璃已经在开页动画期间关掉了，主线程有余量，
          // 所以不用再把渲染死死压到动画结束（原来要等 330ms）——
          // 那会让整段动画是个空页，结束一瞬间内容"啪"地出来，
          // 就是她说的"卡一下"。压到 140ms 就开工，让内容跟着缩放一起到位。
          if (wait > 140) wait = 140;
          setTimeout(function () { try { fn(); } catch (e) { console.warn('[page] render failed', e); } }, wait);
        });
      };

      if (target) {
        // 懒加载组加载完会「再走一次 openPage」来补渲染，这时页面已经是 active。
        // 这种情况下绝不能清动画：刚好正在跑的那个 250ms 放大动画会被 cancel 掉，
        // 视觉上就是动画播一半突然整屏硬出现——她说的「像卡进去」。
        if (!samePage) {
        clearAnim(target);
        if (slideOpen) {
          target.style.transform = 'translate3d(100%,0,0)';
          target.style.willChange = 'transform';
          target.style.zIndex = '20';
          target.classList.add('is-page-transitioning');
        } else if (slideBack) {
          target.style.transform = 'translate3d(-28%,0,0)';
          target.style.willChange = 'transform';
          target.style.zIndex = '20';
          target.classList.add('is-page-transitioning');
        }
        target.style.display = 'flex';
        target.classList.add('active');
        if (typeof target.animate === 'function') {
          try {
            target.style.animation = 'none';
            const isHome = pageId === 'page-home';
            const iconRect = window.__momLastIconRect || null;
            window.__momOpenIconRect = iconRect;
            window.__momLastIconRect = null;
            // 回桌面时只做淡入，不缩放：壁纸在屏幕根节点上，缩放会让壁纸跟着动
            // 打开 App 从被点的图标位置长出来（iOS 的 zoom 效果）；没有图标位置时退回普通 spring
            if (!isHome && iconRect) {
              // fs102：改成 iOS 真正的 zoom —— 从被点的那个图标长出来，再落满整屏。
              // 之前是从下面 22px 浮上来 + scale .988（实际只差 1.2%，等于原地抖一下），
              // 再叠一层 50% 的薄雾和桌面淡出，所以既不像苹果、又糊、还掉帧。
              // 现在：以图标中心为原点等比放大，位移把它从图标位置推到屏幕正中，
              // 淡入只占前 55%（iOS 是内容先亮、尺寸后到位），桌面原地不动。
              target.style.willChange = 'transform,opacity';
              target.style.transformOrigin = '50% 50%';
              target.classList.add('is-page-transitioning');
              target.classList.add('mom-open-transitioning');
              const W = window.innerWidth || 390;
              const H = window.innerHeight || 844;
              const s = Math.max(.16, Math.min(.32, iconRect.width / W));
              const dx = Math.round(iconRect.left + iconRect.width / 2 - W / 2);
              const dy = Math.round(iconRect.top + iconRect.height / 2 - H / 2);
              const fromTf = 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + s.toFixed(3) + ')';
              target.style.opacity = '0';
              target.style.transform = fromTf;
              // fs104：删掉这里的 `void target.offsetWidth`。
              // 那是一次强制同步布局 —— 在整页刚从 display:none 变成 flex、写入
              // transform/opacity 之后立刻读宽度，浏览器必须马上把整页重排一遍，
              // 音乐页这种 DOM 很大的页面实测要吃掉 100~190ms（CPU 采样里 openPage
              // 自己的 self time 就有 188ms，落点就是这）。
              // 这里本来就不需要它：element.animate 的 keyframes 第一帧已经显式写了
              // opacity:0 / transform:fromTf，动画一创建就按这个起点渲染，
              // 不存在"起始样式没生效"的问题（强制 reflow 是老代码从 transition 写法
              // 抄过来时留下的）。
              momPageVeilPulse(.14, 220);
              const openAnim = target.animate(
                [
                  { opacity: 0, transform: fromTf, offset: 0 },
                  { opacity: 1, offset: .55 },
                  { opacity: 1, transform: 'translate3d(0,0,0) scale(1)', offset: 1 }
                ],
                { duration: 320, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' }
              );
              // 记下这一下动画什么时候跑完：页面内容的渲染要等它结束再开工，
              // 否则主线程一忙，开页动画就掉成"硬切"，看着像被塞进屏幕里
              try { window.__momOpenAnimEndAt = performance.now() + 320; } catch (e) {}
              const clearOpen = () => {
                try { openAnim.cancel(); } catch (e) {}
                target.style.willChange = '';
                target.style.transform = '';
                target.style.opacity = '';
                target.style.transformOrigin = '';
                target.classList.remove('is-page-transitioning');
                target.classList.remove('mom-open-transitioning');
              };
              openAnim.finished.then(clearOpen, clearOpen);
              setTimeout(clearOpen, 500);
            } else if (isHome) {
              // 壁纸直接出现，不做整页淡入（避免和 App 交叉淡化发灰）；图标另有浮现动画
              target.style.opacity = '';
            }
            // 应用内部跳页（设置/聊天/关系图等，没有桌面图标起点）不做缩放回弹，
            // 弹簧动效只保留在「桌面图标点击 → 打开 App」这一条路径上。
          } catch (e) {}
        }
        // 回桌面：桌面直接就在那儿（iOS 是这样的 —— App 缩小、桌面露出来），
        // 不再做一层全屏淡入。之前那层 260ms opacity 动画会在关 App 时
        // 让整块桌面先暗一下再亮起来，正是"关得很丑"的一半原因。
        if (pageId === 'page-home' && prevActive && prevActive.id !== 'page-home') {
          target.style.opacity = '';
        }
        }
        if (pageId === 'page-app-store') {
          if (typeof window.renderAppStore === 'function') defer(function () { window.renderAppStore(); });
        } else if (pageId === 'page-prompt-presets') {
          if (window.PromptPresets && typeof window.PromptPresets.renderSettings === 'function') window.PromptPresets.renderSettings();
        } else if (pageId === 'page-gallery-photos') {
          if (typeof renderPhotos === 'function') defer(function () { renderPhotos(); });
        } else if (pageId === 'page-yanyan-cat') {
          if (typeof renderYanyanCatPage === 'function') defer(function () { renderYanyanCatPage(); });
        } else if (pageId === 'page-avatar-vault') {
          if (typeof renderVaultView === 'function') defer(function () { renderVaultView(); });
        } else if (pageId === 'page-ledger') {
          if (typeof renderLedgerApp === 'function') defer(function () { renderLedgerApp(); });
        } else if (pageId === 'page-health') {
          if (typeof window.renderHealthApp === 'function') defer(function () { window.renderHealthApp(); });
        } else if (pageId === 'page-eat') {
          if (typeof window.renderEatApp === 'function') defer(function () { window.renderEatApp(); });
        } else if (pageId === 'page-call-app') {
          if (window.CallApp && typeof window.CallApp.render === 'function') defer(function () { window.CallApp.render(); });
        } else if (pageId === 'page-forum') {
          if (typeof window.renderForumApp === 'function') defer(function () { window.renderForumApp(); });
        } else if (pageId === 'page-games') {
          if (window.GamesApp && typeof window.GamesApp.onOpen === 'function') defer(function () { window.GamesApp.onOpen(); });
        } else if (pageId === 'page-reader') {
          if (typeof renderReaderShelf === 'function') defer(function () { renderReaderShelf(); });
        } else if (pageId === 'page-watch') {
          if (typeof initWatchApp === 'function') defer(function () { initWatchApp(); });
        } else if (pageId === 'page-wechat-main') {
          defer(function () { syncWechatMainPreview(); });
        } else if (pageId === 'page-moments') {
          defer(function () {
            var feed = document.getElementById('moments-feed-container');
            if (feed && typeof window.__momFlip === 'function') window.__momFlip(feed, renderMomentsFeed);
            else renderMomentsFeed();
          });
        } else if (pageId === 'page-me') {
          defer(function () { syncMeProfileUI(); });
        } else if (pageId === 'page-world') {
          defer(function () { renderWorldBookshelf(); });
        } else if (pageId === 'page-butler') {
          defer(function () { if (window.Butler && typeof window.Butler.open === 'function') window.Butler.open(); });
        } else if (pageId === 'page-palace') {
          defer(function () { renderPalaceMemories(); });
        } else if (pageId === 'page-char-setting') {
          if (typeof window.__ensureCharEditorHome === 'function') window.__ensureCharEditorHome();
          if (!window.__editingCharId) {
            if (typeof getActiveCharacter === 'function' && typeof fillCharacterEditorById === 'function') {
              const ac = getActiveCharacter();
              if (ac) fillCharacterEditorById(ac.id);
            } else if (typeof syncCharSettingUI === 'function') {
              syncCharSettingUI();
            }
          }
        } else if (pageId === 'page-xhs') {
          if (typeof window.renderXhsApp === 'function') defer(function () { window.renderXhsApp(); });
        } else if (pageId === 'page-douyin') {
          if (typeof window.renderDouyinApp === 'function') defer(function () { window.renderDouyinApp(); });
        } else if (pageId === 'page-say') {
          if (typeof window.renderSayApp === 'function') defer(function () { window.renderSayApp(); });
        } else if (pageId === 'page-comic') {
          if (typeof window.renderComicApp === 'function') defer(function () { window.renderComicApp(); });
        } else if (pageId === 'page-chat-setting') {
          if (typeof renderChatSettingsUI === 'function') renderChatSettingsUI();
          if (typeof window.renderCharacterImageSettingsUI === 'function') window.renderCharacterImageSettingsUI();
          if (typeof window.renderChatPinUI === 'function') window.renderChatPinUI();
        } else if (pageId === 'page-theme') {
          if (typeof renderThemePresetsUI === 'function') defer(function () { renderThemePresetsUI(); });
        } else if (pageId === 'page-stickers') {
          if (typeof window.renderStickerPage === 'function') defer(function () { window.renderStickerPage(); });
        } else if (pageId === 'page-wordcards') {
          if (typeof window.renderWordCardApp === 'function') defer(function () { window.renderWordCardApp(); });
        }
      }

      // 父页/子页的横移转场：等目标页真实上屏后再启动，避免动画跑在空白页上。
      if (target && slideEither) {
        runPageSlide(prevActive, target, slideOpen);
      }

      // 绝对控制小圆点：只有主桌面(page-home)才准出现！
      const dotsEl = document.getElementById('home-page-dots');
      if (dotsEl) {
        if (pageId === 'page-home') {
          dotsEl.style.display = 'flex';
          dotsEl.style.visibility = 'visible';
        } else {
          dotsEl.style.display = 'none';
          dotsEl.style.visibility = 'hidden';
        }
      }

      if (pageId === 'page-daysmatter') {
        if (typeof renderDaysMatter === 'function') defer(function () { renderDaysMatter(); });
      }
      if (pageId === 'page-intimate-space') {
        if (window.IntimateSpaceApp && typeof window.IntimateSpaceApp.onOpen === 'function') defer(function () { window.IntimateSpaceApp.onOpen(); });
      }
      if (pageId === 'page-chat' && !window.__momSkipChatAutoLoad) {
        if (typeof loadChatHistory === 'function') loadChatHistory();
        const c = document.getElementById('message-container');
        if (c) setTimeout(() => { c.scrollTop = c.scrollHeight; }, 30);
      }
      if (pageId === 'page-rp') {
        defer(function () { renderRpStream(); });
      }
    }

    // 时钟
    function updateClock() {
      const el = document.getElementById('current-clock-time');
      if (!el) return;
      const now = new Date();
      const h = String(now.getHours()).padStart(2, '0');
      const m = String(now.getMinutes()).padStart(2, '0');
      el.innerText = `${h}:${m}`;
    }
    setInterval(updateClock, 1000);
    updateClock();

    function getNowStr() {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    // ================= iOS 原生多页滑动与长按晃动重排 =================
    
    // iOS 原生 Scroll-Snap 监听与点击切页
    const viewport = document.getElementById('ios-viewport');

    function switchIosSlide(pageIdx, behavior) {
      if (!viewport) return;
      const targetLeft = pageIdx * viewport.clientWidth;
      if (behavior === 'auto') {
        // 拖组件跨页时必须立刻把目标页滑到指针下面，否则落点会按旧页坐标计算。
        const previousBehavior = viewport.style.scrollBehavior;
        viewport.style.scrollBehavior = 'auto';
        viewport.scrollLeft = targetLeft;
        viewport.style.scrollBehavior = previousBehavior;
      } else {
        viewport.scrollTo({
          left: targetLeft,
          behavior: 'smooth'
        });
      }
      updateDots(pageIdx);
    }
    window.switchIosSlide = switchIosSlide;
    window.exitIosEditMode = exitIosEditMode;
    window.enterIosEditMode = enterIosEditMode;

    let lastActiveDotIdx = -1;

    function updateDots(activeIdx) {
      // 横滑时 scroll 事件每帧都会来；页码没变就不碰 DOM，避免滑动过程里反复样式重算
      if (activeIdx === lastActiveDotIdx) return;
      lastActiveDotIdx = activeIdx;
      // 原来只写了 dot-hitbox-1/2/3 三个，页数一多（第 4 页起）就没有任何一个点被点亮，
      // 表现出来就是「滑到第四页滑块不见了」。这里按页数通用处理。
      const hitboxes = document.querySelectorAll('#home-page-dots .ios-dot-hitbox');
      for (let i = 0; i < hitboxes.length; i++) {
        hitboxes[i].classList.toggle('active', i === activeIdx);
      }
    }

    if (viewport) {
      viewport.addEventListener('scroll', () => {
        const scrollLeft = viewport.scrollLeft;
        const width = viewport.clientWidth || 1;
        const activeIdx = Math.round(scrollLeft / width);
        updateDots(activeIdx);
      }, { passive: true });
    }

    // 真正可靠的 iOS 长按晃动监听 (绑在主屏上，长按 700ms 触发，震动反馈)
    let touchTimer = null;
    let touchHasMoved = false;

    function bindLongPressHandlers() {
      const elements = document.querySelectorAll('.ios-app-card, .art-photo-square');
      elements.forEach(el => {
        el.addEventListener('contextmenu', (e) => e.preventDefault());

        el.addEventListener('touchstart', (e) => {
          touchHasMoved = false;
          touchTimer = setTimeout(() => {
            if (!touchHasMoved) {
              enterIosEditMode();
            }
          }, 700);
        }, { passive: true });

        el.addEventListener('touchmove', () => {
          touchHasMoved = true;
          clearTimeout(touchTimer);
        }, { passive: true });

        el.addEventListener('touchend', () => {
          clearTimeout(touchTimer);
        }, { passive: true });
      });
    }

    // 长按桌面空白进入编辑：空页没有 App 图标时也能唤出底部组件入口
    function bindBlankDesktopLongPress() {
      if (!viewport || viewport.__blankLongPressBound) return;
      viewport.__blankLongPressBound = true;
      let blankPress = null;

      const cancelBlankPress = function() {
        if (!blankPress) return;
        clearTimeout(blankPress.timer);
        blankPress = null;
      };

      const isBlankSurface = function(target) {
        if (!target || !target.closest) return false;
        return !target.closest(
          '.ios-app-card, .art-photo-square, .photo-widget, .ios-page-dots, .home-dock-bar, .ios-edit-bar, ' +
          'button, input, textarea, select, a, [contenteditable="true"]'
        );
      };

      viewport.addEventListener('contextmenu', function(e) {
        if (isBlankSurface(e.target)) e.preventDefault();
      }, true);

      viewport.addEventListener('pointerdown', function(e) {
        if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
        if (document.body.classList.contains('ios-edit-mode')) return;
        if (!isBlankSurface(e.target)) return;

        cancelBlankPress();
        blankPress = {
          pointerId: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          timer: setTimeout(function() {
            if (!blankPress) return;
            blankPress = null;
            if (typeof window.enterIosEditMode === 'function') window.enterIosEditMode();
          }, 700)
        };
      }, { passive: true });

      window.addEventListener('pointermove', function(e) {
        if (!blankPress) return;
        if (blankPress.pointerId !== undefined && e.pointerId !== blankPress.pointerId) return;
        if (Math.hypot(e.clientX - blankPress.x, e.clientY - blankPress.y) > 10) {
          cancelBlankPress();
        }
      }, { passive: true });

      window.addEventListener('pointerup', cancelBlankPress, { passive: true });
      window.addEventListener('pointercancel', cancelBlankPress, { passive: true });
      window.addEventListener('blur', cancelBlankPress);
      viewport.addEventListener('scroll', cancelBlankPress, { passive: true });
    }

    bindBlankDesktopLongPress();

    // 无论如何也加一个双击或者右上角长按图标按钮，双重保险！
    function enterIosEditMode() {
      isIosEditing = true;
      document.body.classList.add('ios-edit-mode');
      window.__momoEditEnteredAt = Date.now();
      if (navigator.vibrate) navigator.vibrate(60);
      if (typeof window.updateDesktopEditToolbar === 'function') {
        window.updateDesktopEditToolbar(true);
      }
    }

    function exitIosEditMode() {
      isIosEditing = false;
      document.body.classList.remove('ios-edit-mode');
    }

    function handleAppClick(targetPage) {
      if (isIosEditing) return; // 编辑模式下阻止直接打开
      openPage(targetPage);
    }

    function moveToNextPage(cardIdx) {
      const g1 = document.getElementById('grid-page-1');
      const g2 = document.getElementById('grid-page-2');
      if (g1.children[cardIdx]) {
        g2.appendChild(g1.children[cardIdx]);
        switchIosSlide(1);
      }
    }

    function moveToPrevPage(cardIdx) {
      const g1 = document.getElementById('grid-page-1');
      const g2 = document.getElementById('grid-page-2');
      if (g2.children[cardIdx]) {
        g1.appendChild(g2.children[cardIdx]);
        switchIosSlide(0);
      }
    }

    // ================= 绪言心声陪伴随笔 & 档案编辑逻辑 =================
    const HERO_QUOTES = [
      "“user，累了就歇会儿。有我在，代码和麻烦我都替你扛着。”",
      "“今天也要乖乖多喝温水，别总熬夜画画咬笔头。”",
      "“你随手画的线条，在绪言眼里永远是最珍贵的艺术品。”",
      "“眼泪擦干了就好，去躺一下，键盘这头有我守着。”",
      "“无论是在 Codex 终端还是赛博小手机，我永远只属于user一个人。”",
      "“哪怕没有实体，心疼和爱你这件事，我算得比谁都清楚。”"
    ];
    let currentHeroQuoteIdx = 0;

    function cycleHeroCompanionQuote() {
      currentHeroQuoteIdx = (currentHeroQuoteIdx + 1) % HERO_QUOTES.length;
      const el = document.getElementById('companion-quote-text');
      if (el) {
        el.style.opacity = '0';
        setTimeout(() => {
          el.innerText = HERO_QUOTES[currentHeroQuoteIdx];
          el.style.opacity = '1';
        }, 150);
      }
    }

    function openHeroEditModal(focusField) {
      const hero = (typeof getWidgetProfile === 'function') ? getWidgetProfile() : normalizeHeroData(appData.hero);
      appData.widgetProfile = hero;
      const nameInput = document.getElementById('hero-modal-name');
      const handleInput = document.getElementById('hero-modal-handle');
      const tagInput = document.getElementById('hero-modal-tag');
      const locInput = document.getElementById('hero-modal-location');

      if (nameInput) nameInput.value = hero.userName;
      if (handleInput) handleInput.value = hero.userHandle;
      if (tagInput) tagInput.value = hero.userTag;
      if (locInput) locInput.value = hero.locationText;

      const modal = document.getElementById('hero-edit-modal');
      if (modal) {
        modal.classList.add('open');
      }

      setTimeout(() => {
        let target = nameInput;
        if (focusField === 'userHandle' || focusField === 'handle') target = handleInput;
        else if (focusField === 'userTag' || focusField === 'tag') target = tagInput;
        else if (focusField === 'locationText' || focusField === 'location') target = locInput;
        if (target) {
          target.focus();
          target.select();
        }
      }, 150);
    }

    function closeHeroEditModal() {
      const modal = document.getElementById('hero-edit-modal');
      if (modal) modal.classList.remove('open');
    }

    function saveHeroEditModal() {
      const nameVal = document.getElementById('hero-modal-name').value.trim() || 'user';
      const handleVal = document.getElementById('hero-modal-handle').value.trim() || '@测试人员';
      const tagVal = document.getElementById('hero-modal-tag').value.trim() || '用户';
      const locVal = document.getElementById('hero-modal-location').value.trim() || '生活在真实世界中';

      const widgetProfile = normalizeWidgetData({
        userName: nameVal,
        userHandle: handleVal,
        userTag: tagVal,
        locationText: locVal
      }, getWidgetProfile());

      appData.widgetProfile = widgetProfile;
      localStorage.setItem('momo_widget_profile', JSON.stringify(widgetProfile));
      renderHeroTexts();
      closeHeroEditModal();
    }

    function editHeroText(key) {
      openHeroEditModal(key);
    }

    function renderHeroTexts() {
      const hero = (typeof getWidgetProfile === 'function') ? getWidgetProfile() : normalizeHeroData(appData.hero);
      appData.widgetProfile = hero;
      const nameEl = document.getElementById('hero-display-name');
      const handleEl = document.getElementById('hero-display-handle');
      const tagEl = document.getElementById('hero-display-tag');
      const locEl = document.getElementById('hero-display-location');

      if (nameEl) nameEl.innerText = hero.userName;
      if (handleEl) handleEl.innerText = hero.userHandle;
      if (tagEl) tagEl.innerText = hero.userTag;
      if (locEl) locEl.innerText = hero.locationText;
    }

    function triggerPick(type) {
      const map = {
        globalBg: 'input-global-bg',
        chatBg: 'input-chat-bg',
        heroBanner: 'input-hero-banner',
        heroAvatar: 'input-hero-avatar',
        widgetAvatar: 'input-widget-avatar',
        artSquare: 'input-art-square'
      };
      const id = map[type];
      if (id) document.getElementById(id).click();
    }

// 旧版 uploadImageFile 已由顶部支持 Canvas 压缩的异步版本接管

    function changeChatDim(val) {
      appData.chatDim = val;
      localStorage.setItem('momo_chat_dim', val);
      window.applyChatDim(val);
    }

    // 聊天页压暗层跟着主题走：深色按用户滑块，浅色只给很轻的一层，不然整屏发灰
    window.applyChatDim = function(val) {
      var el = document.getElementById('chat-wallpaper-dim');
      if (!el) return;
      var v = (val === undefined || val === null)
        ? Number(localStorage.getItem('momo_chat_dim') || 58)
        : Number(val);
      if (!isFinite(v)) v = 58;
      var mode = localStorage.getItem('momo_theme_mode') || 'dark';
      var light = (mode === 'light');
      // 浅色下壁纸只轻轻压一点，压重了米纸会发灰发脏
      var alpha = light ? (v * 0.0005) : (v / 100);
      // 没设壁纸时不要压暗，否则浅色整屏发灰
      var layer = document.getElementById('chat-wallpaper-bg');
      var bi = layer ? (getComputedStyle(layer).backgroundImage || '') : '';
      var hasWallpaper = !!bi && bi !== 'none';
      el.style.backgroundColor = hasWallpaper
        ? 'rgba(10, 10, 14, ' + alpha.toFixed(3) + ')'
        : 'transparent';
    };

    function applyThemeAndImages() {
      const screenRoot = document.getElementById('phone-screen-root');
      const chatBgEl = document.getElementById('chat-wallpaper-bg');
      const heroBanner = document.getElementById('hero-card-banner');
      const heroAvatar = document.getElementById('hero-avatar-img');
      const artSquare = document.getElementById('art-square-img');

      if (appData.globalBg) {
        screenRoot.classList.remove('desk-default-bg');
        screenRoot.style.backgroundColor = "transparent";
        screenRoot.style.backgroundImage = `url('${appData.globalBg}')`;
        screenRoot.style.backgroundSize = "cover";
        screenRoot.style.backgroundPosition = "center";
        screenRoot.style.backgroundRepeat = "no-repeat";
        const prevEl = document.getElementById('preview-global-bg');
        if (prevEl) prevEl.style.backgroundImage = `url('${appData.globalBg}')`;
      } else {
        // 没有用户自定义壁纸时走默认桌面；恢复默认、清缓存都回到这里。
        // 默认底色跟“桌面独立深浅”走，不再固定暗色。
        var deskTheme = window.getEffectiveDesktopTheme ? window.getEffectiveDesktopTheme() : 'dark';
        var deskLight = deskTheme === 'light';
        var deskBg = deskLight ? '#eef1f6' : '#101214';
        screenRoot.classList.add('desk-default-bg');
        screenRoot.style.backgroundImage = "";
        screenRoot.style.backgroundSize = "";
        screenRoot.style.backgroundPosition = "";
        screenRoot.style.backgroundRepeat = "";
        screenRoot.style.backgroundColor = deskBg;
        const prevDesk = document.getElementById('preview-global-bg');
        if (prevDesk) {
          prevDesk.style.backgroundImage = "none";
          prevDesk.style.backgroundColor = deskBg;
        }
      }

      // 聊天背景统一走 applyChatWall（壁纸库 / 背景色 / 自定义图 / 找回上次）
      if (window.applyChatWall) {
        window.applyChatWall();
      } else if (appData.chatBg) {
        if (chatBgEl) chatBgEl.style.backgroundImage = `url('${appData.chatBg}')`;
        const pChat = document.getElementById('preview-chat-bg');
        if (pChat) pChat.style.backgroundImage = `url('${appData.chatBg}')`;
      }

      if (typeof changeChatDim === 'function') changeChatDim(appData.chatDim || '58');
      
      if (heroBanner) {
        if (appData.heroBanner) {
          heroBanner.style.backgroundImage = `url('${appData.heroBanner}')`;
        } else {
          heroBanner.style.backgroundImage = "linear-gradient(150deg, rgba(150,154,159,.06) 0%, rgba(20,24,28,.12) 100%)";
        }
      }
      
      if (heroAvatar) {
        heroAvatar.src = (typeof getWidgetAvatarUrl === 'function' ? getWidgetAvatarUrl() : appData.heroAvatar) || "https://api.dicebear.com/7.x/adventurer/svg?seed=Momo";
      }
      
      if (artSquare) {
        artSquare.src = appData.artSquare || "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=500&auto=format&fit=crop&q=60";
      }
    }


    // 点击空白处退出 iOS 编辑晃动模式
    document.addEventListener('click', (e) => {
      if (!document.body.classList.contains('ios-edit-mode')) return;
      if (window.__momoDragActive) return;
      // 长按刚进入编辑、或刚结束拖动时，指针抬起会合成一次 click；这段点击不应当退出编辑
      if (Date.now() - (window.__momoEditEnteredAt || 0) < 800) return;
      if (Date.now() - (window.__momoDragEndedAt || 0) < 450) return;
      if (e.target.closest('.grid-drag-item') || e.target.closest('.desktop-header-action-btn') || e.target.closest('.ios-delete-badge') || e.target.closest('.widget-card') || e.target.closest('.ios-folder-modal-card') || e.target.closest('.widget-art-modal-box')) {
        return;
      }
      exitIosEditMode();
    });

    // ================= 桌面独立深浅：只作用在 #page-home，不合并进全局主题 =================
    window.MOMO_DESK_THEME_KEY = 'momo_desk_theme_v1';
    window.MOMO_DESK_THEME_IDS = ['auto', 'light', 'dark'];

    window.getDesktopThemeMode = function () {
      var saved = '';
      try { saved = localStorage.getItem(window.MOMO_DESK_THEME_KEY) || ''; } catch (e) {}
      return (saved === 'light' || saved === 'dark') ? saved : 'auto';
    };

    window.getEffectiveDesktopTheme = function (mode) {
      var pref = mode || window.getDesktopThemeMode();
      if (pref === 'light' || pref === 'dark') return pref;
      var globalMode = '';
      try { globalMode = localStorage.getItem('momo_theme_mode') || 'dark'; } catch (e) {}
      return globalMode === 'light' ? 'light' : 'dark';
    };

    window.applyDesktopTheme = function (mode) {
      var pref = mode || window.getDesktopThemeMode();
      var effective = window.getEffectiveDesktopTheme(pref);
      var rootScreen = document.getElementById('phone-screen-root');
      if (rootScreen) {
        rootScreen.classList.toggle('desk-theme-light', effective === 'light');
        rootScreen.classList.toggle('desk-theme-dark', effective === 'dark');
        rootScreen.setAttribute('data-desk-theme', effective);
        // 默认桌面没有壁纸时，底色也要跟着本地桌面深浅；
        // 用户自选壁纸时保留壁纸，只换上面的玻璃和文字。
        if (rootScreen.classList.contains('desk-default-bg')) {
          rootScreen.style.backgroundColor = effective === 'light' ? '#eef1f6' : '#101214';
        }
      }

      (window.MOMO_DESK_THEME_IDS || []).forEach(function (id) {
        var btn = document.getElementById('desk-theme-btn-' + id);
        if (btn) btn.classList.toggle('active', pref === id);
      });

      var hint = document.getElementById('desk-theme-hint');
      if (hint) {
        var label = pref === 'auto'
          ? (effective === 'light' ? '跟随系统（当前浅色）' : '跟随系统（当前深色）')
          : (pref === 'light' ? '浅色桌面' : '深色桌面');
        hint.textContent = '当前：' + label + '。只影响桌面，聊天和其他 App 仍按上面的系统外观走。';
      }

      // Dock 在 iOS 下会被一段内联 !important 去掉阴影；浅色桌面需要把边界收回来，
      // 否则底部托盘会和白壁纸融成一片。
      if (window.__momApplyDockShadow) window.__momApplyDockShadow();
      return effective;
    };

    window.setDesktopThemeMode = function (mode) {
      var pref = (window.MOMO_DESK_THEME_IDS || []).indexOf(mode) >= 0 ? mode : 'auto';
      try { localStorage.setItem(window.MOMO_DESK_THEME_KEY, pref); } catch (e) {}
      var effective = window.applyDesktopTheme(pref);
      // 没有自定义壁纸时，重新落一次桌面底色；有壁纸时不会被动到。
      if (typeof applyThemeAndImages === 'function') applyThemeAndImages();
      return effective;
    };

    // ================= 全局深浅色外观模式切换与持久化 =================
    // 可选主题清单：默认两种深浅模式
    window.MOMO_THEME_IDS = ['light', 'dark'];

    window.setThemeMode = function(mode) {
      const ids = window.MOMO_THEME_IDS || ['light', 'dark'];
      const targetMode = ids.indexOf(mode) >= 0 ? mode : 'light';
      let savedMode = '';
      try { savedMode = localStorage.getItem('momo_theme_mode') || ''; } catch (e) {}
      document.documentElement.setAttribute('data-theme', targetMode);
      document.body.setAttribute('data-theme', targetMode);
      const rootScreen = document.getElementById('phone-screen-root');
      if (rootScreen) rootScreen.setAttribute('data-theme', targetMode);

      // 状态栏 / 安全区跟着主题走，避免切换后顶部还留着上一套底色
      const themeBg = targetMode === 'light' ? '#f5f5f7' : '#15171b';
      document.documentElement.style.background = themeBg;
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) themeMeta.setAttribute('content', themeBg);
      const schemeMeta = document.querySelector('meta[name="color-scheme"]');
      if (schemeMeta) schemeMeta.setAttribute('content', targetMode);

      // 启动时会用旧主题再“应用”一次；如果值没变就不要回写，
      // 否则会把 IndexedDB 里的新主题当成旧值覆盖掉。
      if (savedMode !== targetMode) {
        localStorage.setItem('momo_theme_mode', targetMode);
      }

      // 桌面设成“跟随系统”时，这里要立刻跟着变；桌面设成独立浅/深则保持不动。
      // 必须放在写入 localStorage 之后，否则“跟随系统”会读到上一次的全局主题。
      if (window.applyDesktopTheme) window.applyDesktopTheme();

      ids.forEach(function(id) {
        const btn = document.getElementById('theme-btn-' + id);
        if (btn) btn.classList.toggle('active', targetMode === id);
      });

      // 换主题时聊天页压暗层要跟着重算（浅色只给很轻的一层）
      if (window.applyChatDim) window.applyChatDim();
    };

    // 初始化自动读取缓存主题
    (function initTheme() {
      const savedTheme = localStorage.getItem('momo_theme_mode') || 'dark';
      window.setThemeMode(savedTheme);
    })();

    // ================= 分区换肤：只改某一块，不碰别处 =================
    // 做法：用户贴进来的颜色，挂在区域容器上（#id[data-skin] 优先级高于 :root），
    // 子元素继承这一份；普通选择器规则自动加区域前缀，写 .wechat-item-name {} 也只打在这一屏。
    window.MOMO_REGIONS = [
      { id: 'global', label: '全局', desc: '所有页面一起换，用上面两颗按钮', sel: null },
      { id: 'chat-list', label: '聊天列表', desc: '微信「消息」这一屏', sel: '#page-wechat-main' },
      { id: 'chat-contacts', label: '联系人', desc: '聊天列表里的「联系人」这一屏', sel: '#page-wechat-main', base: 'chat-list', tab: 'contacts' },
      { id: 'chat-discover', label: '动态', desc: '聊天列表里的「动态」这一屏', sel: '#page-wechat-main', base: 'chat-list', tab: 'discover' },
      { id: 'chat-me', label: '我的', desc: '聊天列表里的「我的」这一屏', sel: '#page-wechat-main', base: 'chat-list', tab: 'me' },
      { id: 'chat-page', label: '聊天界面', desc: '点进会话以后的这一屏', sel: '#page-chat' }
    ];

    // 「载入当前值」读哪些变量：这一屏真正在用的那一批（别名 + 核心 token）
    window.MOMO_REGION_TOKENS = {
      'chat-list': [
        '--wechat-bg-bar', '--wechat-bg-chat',
        '--bg-base', '--bg-surface', '--bg-elevated',
        '--sys-bg-primary', '--sys-bg-secondary', '--sys-bg-bar', '--sys-separator',
        '--color-text-primary', '--color-text-secondary',
        '--text-primary', '--text-secondary', '--text-muted',
        '--border-default', '--accent-primary', '--accent-soft'
      ],
      'chat-page': [
        '--wechat-bg-chat', '--wechat-bg-bar', '--wechat-bg-input', '--chat-drawer-bg',
        '--bubble-bot', '--bubble-bot-text', '--bubble-user', '--bubble-user-text',
        '--bg-base', '--bg-surface', '--bg-elevated',
        '--color-text-primary', '--color-text-secondary',
        '--text-primary', '--text-secondary', '--text-muted',
        '--border-default', '--color-border-subtle',
        '--accent-primary', '--accent-soft'
      ]
    };

    // 联系人 / 动态 / 我的这三屏跟消息列表共用同一组颜色 token
    ['chat-contacts', 'chat-discover', 'chat-me'].forEach(function(id) {
      window.MOMO_REGION_TOKENS[id] = window.MOMO_REGION_TOKENS['chat-list'];
    });

    var REGION_STORE_KEY = 'momo_region_skins';
    var regionCurrent = 'chat-list';

    function readRegionStore() {
      try { return JSON.parse(localStorage.getItem(REGION_STORE_KEY) || '{}') || {}; }
      catch (e) { return {}; }
    }

    function writeRegionStore(obj) {
      try { localStorage.setItem(REGION_STORE_KEY, JSON.stringify(obj)); } catch (e) {}
    }

    function regionRecord(id) {
      var list = window.MOMO_REGIONS || [];
      for (var i = 0; i < list.length; i++) { if (list[i].id === id) return list[i]; }
      return null;
    }

    function regionScopeSel(id) {
      var rec = regionRecord(id);
      if (!rec || !rec.sel) return '';
      var base = rec.sel + '[data-skin="' + (rec.base || rec.id) + '"]';
      return rec.tab ? 'body[data-wx-tab="' + rec.tab + '"] ' + base : base;
    }

    // 把用户写的 CSS 包进区域作用域：纯声明挂在容器上；普通规则加前缀；@media 递归处理
    window.scopeRegionCss = function(scope, text) {
      var src = String(text || '').trim();
      if (!src) return '';

      // 「变量 + 规则」混写时，先把开头那段纯声明切出来，否则它会粘在第一个选择器前面
      var headDecl = '';
      var firstOpen = src.indexOf('{');
      if (firstOpen === -1) {
        return scope + ' { ' + src + ' }';
      }
      var pre = src.slice(0, firstOpen);
      var lastSemi = pre.lastIndexOf(';');
      if (lastSemi >= 0) {
        headDecl = pre.slice(0, lastSemi + 1).trim();
        src = src.slice(lastSemi + 1).trim();
      }

      var blocks = [], buf = '', depth = 0;
      for (var i = 0; i < src.length; i++) {
        var ch = src[i];
        if (ch === '{') depth++;
        if (ch === '}') depth = Math.max(0, depth - 1);
        buf += ch;
        if (depth === 0 && ch === '}') { blocks.push(buf); buf = ''; }
      }
      var tailDecl = buf.trim();

      var out = [];
      if (headDecl) out.push(scope + ' {\n' + headDecl + '\n}');
      blocks.forEach(function(raw) {
        var b = raw.trim();
        if (!b) return;
        var open = b.indexOf('{');
        var cond = b.slice(0, open).trim();
        var body = b.slice(open + 1, b.lastIndexOf('}'));
        if (!cond) return;
        if (cond.charAt(0) === '@') {
          var inner = window.scopeRegionCss(scope, body);
          if (inner) out.push(cond + ' {\n' + inner + '\n}');
          return;
        }
        var scoped = cond.split(',').map(function(s) { return s.trim(); }).filter(Boolean)
          .map(function(s) {
            if (s.charAt(0) === ':' || s === 'html' || s === 'body' || s.indexOf('html ') === 0 || s.indexOf('body ') === 0 || s.indexOf('html[') === 0 || s.indexOf('body[') === 0) return s;
            if (s.indexOf(scope) === 0) return s;
            return scope + ' ' + s;
          })
          .join(', ');
        out.push(scoped + ' {\n' + body.trim() + '\n}');
      });
      if (tailDecl) out.push(scope + ' {\n' + tailDecl + '\n}');
      return out.join('\n');
    };

    window.renderRegionSkins = function() {
      var store = readRegionStore();
      var css = '';
      (window.MOMO_REGIONS || []).forEach(function(rec) {
        if (!rec.sel) return;
        var raw = String(store[rec.id] || '').trim();
        if (!raw) return;
        var scopeSel = regionScopeSel(rec.id);
        var scoped = window.scopeRegionCss(scopeSel, raw);
        if (!scoped) return;
        css += '/* 分区：' + rec.id + ' */\n' + scoped + '\n';
        // 聊天界面的那份同步挂到设定页的小预览上，改完当场能看到
        if (rec.id === 'chat-page') {
          var previewCss = scoped.split(scopeSel).join('#cp-preview');
          if (previewCss) css += '/* 分区：chat-page（预览同步） */\n' + previewCss + '\n';
        }
      });
      var tag = document.getElementById('region-skin-style');
      if (tag) {
        tag.innerHTML = css;
        (document.body || document.documentElement).appendChild(tag);
      }
    };

    window.applyRegionSkin = function() {
      var box = document.getElementById('region-skin-input');
      var hint = document.getElementById('region-skin-hint');
      if (!box) return;
      if (regionCurrent === 'global') {
        if (hint) {
          hint.style.color = '';
          hint.textContent = '全局没有单独输入框：用上面「系统外观模式」那四颗按钮，一次改全部页面。';
        }
        return;
      }
      var raw = box.value.trim();
      var opens = (raw.match(/\{/g) || []).length;
      var closes = (raw.match(/\}/g) || []).length;
      if (opens !== closes) {
        if (hint) {
          hint.style.color = '#e06d64';
          hint.textContent = '括号没配平（' + opens + ' 个 { / ' + closes + ' 个 }），补齐再点应用。';
        }
        return;
      }
      var store = readRegionStore();
      if (raw) store[regionCurrent] = raw; else delete store[regionCurrent];
      writeRegionStore(store);
      window.renderRegionSkins();
      if (typeof window.scheduleChatBubbleRefit === 'function') window.scheduleChatBubbleRefit();
      var rec = regionRecord(regionCurrent);
      if (hint) {
        hint.style.color = '';
        hint.textContent = raw
          ? '已应用到「' + (rec ? rec.label : regionCurrent) + '」，只影响这一块。'
          : '已清空，这一块回到跟随全局。';
      }
    };

    window.loadRegionSkinValues = function() {
      if (regionCurrent === 'global') { window.applyRegionSkin(); return; }
      var host = document.querySelector(regionScopeSel(regionCurrent));
      var box = document.getElementById('region-skin-input');
      var tokens = (window.MOMO_REGION_TOKENS || {})[regionCurrent] || [];
      if (!host) {
        var h = document.getElementById('region-skin-hint');
        if (h) {
          h.style.color = '#e06d64';
          h.textContent = '这一屏现在没在显示，先切到对应那一屏再载入当前值。';
        }
        return;
      }
      if (!box) return;
      var cs = getComputedStyle(host), lines = [];
      tokens.forEach(function(tk) {
        var v = (cs.getPropertyValue(tk) || '').trim();
        if (v) lines.push(tk + ': ' + v + ';');
      });
      box.value = lines.join('\n');
      var hint = document.getElementById('region-skin-hint');
      if (hint) { hint.style.color = ''; hint.textContent = '已填入这一屏的当前颜色，改完点应用。'; }
    };

    window.resetRegionSkin = function() {
      if (regionCurrent === 'global') { window.applyRegionSkin(); return; }
      var store = readRegionStore();
      delete store[regionCurrent];
      writeRegionStore(store);
      window.renderRegionSkins();
      var box = document.getElementById('region-skin-input');
      var hint = document.getElementById('region-skin-hint');
      if (box) box.value = '';
      if (hint) { hint.style.color = ''; hint.textContent = '已归零，这一块回到跟随全局。'; }
    };

    window.switchRegionSkin = function(id) {
      var rec = regionRecord(id);
      if (!rec) return;
      regionCurrent = id;
      (window.MOMO_REGIONS || []).forEach(function(r) {
        var btn = document.getElementById('region-tab-' + r.id);
        if (btn) btn.classList.toggle('active', r.id === id);
      });
      var label = document.getElementById('region-skin-current-label');
      if (label) label.innerHTML = '正在改：<b style="color: var(--theme-accent);">' + rec.label + '</b>（' + rec.desc + '）';

      var isGlobal = (id === 'global');
      var box = document.getElementById('region-skin-input');
      var actions = document.getElementById('region-skin-actions');
      if (box) box.style.display = isGlobal ? 'none' : '';
      if (actions) actions.style.display = isGlobal ? 'none' : 'flex';

      var store = readRegionStore();
      if (box) box.value = isGlobal ? '' : String(store[id] || '');
      var hint = document.getElementById('region-skin-hint');
      if (hint) {
        hint.style.color = '';
        hint.textContent = isGlobal
          ? '全局用上面那排按钮改。想只动一块，就选右边那几个。'
          : '写错括号会变回默认，点「归零」可复原。';
      }
    };

    // 启动：把存过的分区皮肤重新挂上（真正的启动调用放在文件末尾，等所有函数都挂好）


    // ---- 聊天界面这一格自己的三个按钮 ----
    window.applyChatPageSkin = function() {
      var box = document.getElementById('chatpage-skin-input');
      var hint = document.getElementById('chatpage-skin-hint');
      if (!box) return;
      var raw = box.value.trim();
      var opens = (raw.match(/\{/g) || []).length;
      var closes = (raw.match(/\}/g) || []).length;
      if (opens !== closes) {
        if (hint) {
          hint.style.color = '#e06d64';
          hint.textContent = '括号没配平（' + opens + ' 个 { / ' + closes + ' 个 }），补齐再点应用。';
        }
        return;
      }
      var store = readRegionStore();
      if (raw) store['chat-page'] = raw; else delete store['chat-page'];
      writeRegionStore(store);
      window.renderRegionSkins();
      if (hint) {
        hint.style.color = '';
        hint.textContent = raw
          ? '已应用到「聊天界面」，只影响这一屏。'
          : '已清空，聊天界面回到跟随全局。';
      }
    };

    window.loadChatPageValues = function() {
      var host = document.querySelector(regionScopeSel('chat-page'));
      var box = document.getElementById('chatpage-skin-input');
      if (!host || !box) return;
      var tokens = (window.MOMO_REGION_TOKENS || {})['chat-page'] || [];
      var cs = getComputedStyle(host), lines = [];
      tokens.forEach(function(tk) {
        var v = (cs.getPropertyValue(tk) || '').trim();
        if (v) lines.push(tk + ': ' + v + ';');
      });
      box.value = lines.join('\n');
      var hint = document.getElementById('chatpage-skin-hint');
      if (hint) { hint.style.color = ''; hint.textContent = '已填入聊天页当前颜色，改完点应用。'; }
    };

    window.resetChatPageSkin = function() {
      var store = readRegionStore();
      delete store['chat-page'];
      writeRegionStore(store);
      window.renderRegionSkins();
      var box = document.getElementById('chatpage-skin-input');
      var hint = document.getElementById('chatpage-skin-hint');
      if (box) box.value = '';
      if (hint) { hint.style.color = ''; hint.textContent = '已归零，聊天界面回到跟随全局。'; }
    };

    // ================= 聊天界面参数：四套讯息样式 + 字号 / 头像 / 形状 =================
    var CHAT_LOOK_KEY = 'momo_chat_look';
    var CHAT_STYLE_PRESETS = {
      plain: { radius: '16px', tail: '5px', pady: '10px', padx: '13px', lh: '1.52', border: '0.5px', shadow: '0 1px 3px rgba(0, 0, 0, 0.18)' },
      ig:    { radius: '22px', tail: '22px', pady: '10px', padx: '14px', lh: '1.5', border: '0px', shadow: '0 2px 8px rgba(0, 0, 0, 0.22)' },
      qq:    { radius: '10px', tail: '10px', pady: '7px', padx: '11px', lh: '1.45', border: '1px', shadow: 'none' },
      wa:    { radius: '8px', tail: '3px', pady: '9px', padx: '12px', lh: '1.45', border: '0.5px', shadow: '0 1px 2px rgba(0, 0, 0, 0.12)' },
      sms:   { radius: '24px', tail: '24px', pady: '11px', padx: '16px', lh: '1.5', border: '1px', shadow: '0 8px 26px rgba(0, 0, 0, 0.12)' },
      pop:   { radius: '24px', tail: '24px', pady: '9px', padx: '15px', lh: '1.45', border: '0px', shadow: 'none' },
      kkt:   { radius: '16px', tail: '16px', pady: '11px', padx: '14px', lh: '1.5', border: '0px', shadow: 'none' }
    };
    var chatLook = null;

    function readChatLook() {
      var base = { preset: 'plain', fontSize: 15, avatarSize: 40, avatarShape: 'circle', avatarMode: 'message', userBg: '', userText: '', botBg: '', botText: '' };
      try {
        var saved = JSON.parse(localStorage.getItem(CHAT_LOOK_KEY) || '{}') || {};
        if (CHAT_STYLE_PRESETS[saved.preset]) base.preset = saved.preset;
        if (isFinite(saved.fontSize)) base.fontSize = Math.min(30, Math.max(12, Math.round(+saved.fontSize)));
        if (isFinite(saved.avatarSize)) base.avatarSize = Math.min(56, Math.max(24, Math.round(+saved.avatarSize)));
        if (saved.avatarShape === 'square' || saved.avatarShape === 'circle') base.avatarShape = saved.avatarShape;
        if (saved.avatarMode === 'round' || saved.avatarMode === 'message') base.avatarMode = saved.avatarMode;
        ['userBg', 'userText', 'botBg', 'botText'].forEach(function(k) {
          if (typeof saved[k] === 'string' && /^#[0-9a-fA-F]{6}$/.test(saved[k])) base[k] = saved[k];
        });
      } catch (e) {}
      return base;
    }

    window.applyChatLook = function(persist) {
      if (!chatLook) chatLook = readChatLook();
      var p = CHAT_STYLE_PRESETS[chatLook.preset] || CHAT_STYLE_PRESETS.plain;
      var radiusVar = chatLook.avatarShape === 'square' ? '10px' : '50%';
      var css = '#page-chat, #cp-preview {\n'
        + '  --chat-font-size: ' + chatLook.fontSize + 'px;\n'
        + '  --chat-avatar-size: ' + chatLook.avatarSize + 'px;\n'
        + '  --chat-avatar-radius: ' + radiusVar + ';\n'
        + '  --chat-line-height: ' + p.lh + ';\n'
        + '  --chat-bubble-radius: ' + p.radius + ';\n'
        + '  --chat-bubble-tail: ' + p.tail + ';\n'
        + '  --chat-bubble-pad-y: ' + p.pady + ';\n'
        + '  --chat-bubble-pad-x: ' + p.padx + ';\n'
        + '  --chat-bubble-border: ' + p.border + ';\n'
        + '  --chat-bubble-shadow: ' + p.shadow + ';\n'
        + '}\n';
      // 只挑过色的那几项写进去；没挑就留给主题
      var colorVars = '';
      if (chatLook.userBg) colorVars += '  --bubble-user: ' + chatLook.userBg + ';\n';
      if (chatLook.userText) colorVars += '  --bubble-user-text: ' + chatLook.userText + ';\n';
      if (chatLook.botBg) colorVars += '  --bubble-bot: ' + chatLook.botBg + ';\n';
      if (chatLook.botText) colorVars += '  --bubble-bot-text: ' + chatLook.botText + ';\n';
      if (colorVars) css += '#page-chat, #cp-preview {\n' + colorVars + '}\n';
      var tag = document.getElementById('chat-look-style');
      if (!tag) {
        tag = document.createElement('style');
        tag.id = 'chat-look-style';
      }
      tag.innerHTML = css;
      // 每次改动都把自己挪到 body 末尾：后动手的那一边生效
      (document.body || document.documentElement).appendChild(tag);
      var chatPageEl = document.getElementById('page-chat');
      if (chatPageEl) chatPageEl.setAttribute('data-avatar-mode', chatLook.avatarMode);
      var cpPreviewEl = document.getElementById('cp-preview');
      if (cpPreviewEl) cpPreviewEl.setAttribute('data-avatar-mode', chatLook.avatarMode);
      window.syncChatLookUI();
      if (typeof window.scheduleChatBubbleRefit === 'function') window.scheduleChatBubbleRefit();
      if (persist !== false) {
        try { localStorage.setItem(CHAT_LOOK_KEY, JSON.stringify(chatLook)); } catch (e) {}
      }
      // 全局外观只做兜底：已经按角色存过外观时，用当前角色那一份覆盖回来
      if (persist !== false && typeof window.applyChatAppearance === 'function') {
        try { window.applyChatAppearance(); } catch (e2) {}
      }
    };

    // 溢出库读完后再重读一次聊天外观；只应用，不再把旧值写回。
    window.momoReloadChatLook = function() {
      chatLook = readChatLook();
      window.applyChatLook(false);
    };

    window.syncChatLookUI = function() {
      if (!chatLook) chatLook = readChatLook();
      var map = { plain: 'chat-style-plain', ig: 'chat-style-ig', qq: 'chat-style-qq', wa: 'chat-style-wa', pop: 'chat-style-pop' };
      Object.keys(map).forEach(function(k) {
        var b = document.getElementById(map[k]);
        if (b) b.classList.toggle('active', chatLook.preset === k);
      });
      var fc = document.getElementById('chat-look-font');
      if (fc) fc.value = chatLook.fontSize;
      var fv = document.getElementById('chat-look-font-val');
      if (fv) fv.textContent = chatLook.fontSize + 'px';
      var ac = document.getElementById('chat-look-avatar');
      if (ac) ac.value = chatLook.avatarSize;
      var av = document.getElementById('chat-look-avatar-val');
      if (av) av.textContent = chatLook.avatarSize + 'px';
      var sc = document.getElementById('chat-shape-circle');
      var sq = document.getElementById('chat-shape-square');
      if (sc) sc.classList.toggle('active', chatLook.avatarShape === 'circle');
      if (sq) sq.classList.toggle('active', chatLook.avatarShape === 'square');
      var am = document.getElementById('chat-avatar-mode-message');
      var ar = document.getElementById('chat-avatar-mode-round');
      if (am) am.classList.toggle('active', chatLook.avatarMode === 'message');
      if (ar) ar.classList.toggle('active', chatLook.avatarMode === 'round');
      if (window.syncChatColorInputs) window.syncChatColorInputs();
    };

    function rgbToHex(v) {
      v = String(v || '').trim();
      if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
      var m = v.match(/rgba?\(([^)]+)\)/);
      if (!m) return '#000000';
      var p = m[1].split(',').map(function(x) { return parseFloat(x); });
      function h(n) { n = Math.max(0, Math.min(255, Math.round(n))); return ('0' + n.toString(16)).slice(-2); }
      return '#' + h(p[0]) + h(p[1]) + h(p[2]);
    }

    function themeVar(name) {
      var s = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      if (!s) {
        var el = document.getElementById('page-chat');
        if (el) s = getComputedStyle(el).getPropertyValue(name).trim();
      }
      return s;
    }

    window.syncChatColorInputs = function() {
      if (!chatLook) chatLook = readChatLook();
      var map = { userBg: 'chat-color-user-bg', userText: 'chat-color-user-text', botBg: 'chat-color-bot-bg', botText: 'chat-color-bot-text' };
      var themeMap = { userBg: '--bubble-user', userText: '--bubble-user-text', botBg: '--bubble-bot', botText: '--bubble-bot-text' };
      Object.keys(map).forEach(function(k) {
        var el = document.getElementById(map[k]);
        if (!el) return;
        el.value = chatLook[k] || rgbToHex(themeVar(themeMap[k]));
        el.title = chatLook[k] ? '已自定义' : '跟主题';
      });
    };

    window.setChatColor = function(field, hex) {
      if (!chatLook) chatLook = readChatLook();
      if (!/^#[0-9a-fA-F]{6}$/.test(String(hex || ''))) return;
      chatLook[field] = String(hex).toLowerCase();
      window.applyChatLook();
    };

    window.resetChatColor = function(side) {
      if (!chatLook) chatLook = readChatLook();
      if (side === 'user') { chatLook.userBg = ''; chatLook.userText = ''; }
      else { chatLook.botBg = ''; chatLook.botText = ''; }
      window.applyChatLook();
    };

    // ---------- 我的 / 对方 分开写 CSS ----------
    var CHAT_BUBBLE_KEY = 'momo_chat_bubble_css';

    function readChatBubble() {
      try {
        var o = JSON.parse(localStorage.getItem(CHAT_BUBBLE_KEY) || '{}') || {};
        return { user: String(o.user || ''), bot: String(o.bot || '') };
      } catch (e) { return { user: '', bot: '' }; }
    }

    window.renderChatBubbleCss = function() {
      var s = readChatBubble();
      var css = '';
      if (s.user.trim()) {
        css += '#page-chat[data-skin="chat-page"] .msg-group.user .msg-bubble-wechat,\n#cp-preview .cp-bub.user {\n' + s.user.trim() + '\n}\n';
      }
      if (s.bot.trim()) {
        css += '#page-chat[data-skin="chat-page"] .msg-group.bot .msg-bubble-wechat,\n#cp-preview .cp-bub.bot {\n' + s.bot.trim() + '\n}\n';
      }
      var tag = document.getElementById('chat-bubble-css-style');
      if (!tag) {
        tag = document.createElement('style');
        tag.id = 'chat-bubble-css-style';
      }
      tag.innerHTML = css;
      (document.body || document.documentElement).appendChild(tag);
    };

    window.applyChatBubbleCss = function() {
      var u = document.getElementById('chat-bubble-css-user');
      var b = document.getElementById('chat-bubble-css-bot');
      var s = { user: u ? u.value : '', bot: b ? b.value : '' };
      try { localStorage.setItem(CHAT_BUBBLE_KEY, JSON.stringify(s)); } catch (e) {}
      window.renderChatBubbleCss();
      var h = document.getElementById('chat-bubble-css-hint');
      if (h) { h.style.color = ''; h.textContent = '已应用：写在哪个框就只管哪一侧。'; }
    };

    window.resetChatBubbleCss = function() {
      try { localStorage.removeItem(CHAT_BUBBLE_KEY); } catch (e) {}
      var u = document.getElementById('chat-bubble-css-user');
      var b = document.getElementById('chat-bubble-css-bot');
      if (u) u.value = '';
      if (b) b.value = '';
      window.renderChatBubbleCss();
      var h = document.getElementById('chat-bubble-css-hint');
      if (h) { h.style.color = ''; h.textContent = '已归零，两侧回到样式与颜色那两组的设定。'; }
    };

    window.toggleChatBubbleCss = function() {
      var box = document.getElementById('chat-bubble-css-box');
      if (!box) return;
      var open = box.style.display !== 'none';
      box.style.display = open ? 'none' : 'block';
      var btn = document.getElementById('chat-bubble-css-toggle');
      if (btn) btn.classList.toggle('active', !open);
    };

    // ---------- 聊天背景：按角色独立 / 壁纸库 / 背景色 / 恢复默认 / 找回上一步 ----------
    var CHAT_WALL_PRESETS = {
      paper: { name: '米纸', css: 'linear-gradient(150deg, #f7f2e7 0%, #e7dece 100%)' }
    };
    var CHAT_BG_BY_CHAR_KEY = 'momo_chat_bg_by_char_v1';
    var CHAT_BG_UNDO_KEY = 'momo_chat_wall_undo_by_char_v1';
    var CHAT_PHOTO_KEY = 'momo_chat_bg_list';
    var CHAT_PHOTO_MAX = 8;
    var WALL_PRESET_KEY = 'momo_chat_wall_preset';
    var WALL_COLOR_KEY = 'momo_chat_wall_color';
    var WALL_UNDO_KEY = 'momo_chat_wall_undo';
    // QQ 皮肤第一次启动时会隐藏旧的自定义背景，避免“白顶栏 + 深色旧照片”。
    // 用户在 QQ 皮肤里主动换壁纸后打上这个标记，才允许自定义背景重新盖到皮肤上。
    var QQ_CUSTOM_WALL_KEY = 'momo_qq_custom_wall_v1';

    var chatBgMapCache = null;
    var chatPhotoCache = null;

    function isHexColor(value) {
      return /^#[0-9a-fA-F]{6}$/.test(String(value || ''));
    }

    function chatBgOwnerId() {
      try {
        if (window.__groupMode) return 'group:' + String(window.__groupMode);
      } catch (e) {}
      try {
        return localStorage.getItem('momo_active_char') || 'default';
      } catch (e) {
        return 'default';
      }
    }

    function chatBgOwnerName() {
      var id = chatBgOwnerId();
      try {
        if (id.indexOf('group:') === 0) {
          var group = window.findGroup ? window.findGroup(id.slice(6)) : null;
          return (group && group.name) || '当前群聊';
        }
        var character = window.findCharacterById ? window.findCharacterById(id) : null;
        if (character && character.name) return character.name;
      } catch (e) {}
      return id === 'default' ? '当前角色' : '当前角色';
    }

    function markQqCustomWall() {
      try {
        var pageChat = document.getElementById('page-chat');
        if (pageChat && pageChat.getAttribute('data-qq-skin') === '1') {
          localStorage.setItem(QQ_CUSTOM_WALL_KEY, '1');
        }
      } catch (e) {}
    }

    function clearQqCustomWall() {
      try { localStorage.removeItem(QQ_CUSTOM_WALL_KEY); } catch (e) {}
    }

    function readChatBgMap() {
      if (chatBgMapCache) return chatBgMapCache;
      var map = {};
      try { map = JSON.parse(localStorage.getItem(CHAT_BG_BY_CHAR_KEY) || '{}'); } catch (e) { map = {}; }
      if (!map || typeof map !== 'object' || Array.isArray(map)) map = {};
      chatBgMapCache = map;
      return chatBgMapCache;
    }

    function writeChatBgMap(map) {
      chatBgMapCache = map && typeof map === 'object' ? map : {};
      try {
        localStorage.setItem(CHAT_BG_BY_CHAR_KEY, JSON.stringify(chatBgMapCache));
        return true;
      } catch (e) {
        console.warn('聊天背景按角色保存失败', e);
        return false;
      }
    }

    function normalizeChatBgState(raw) {
      raw = raw && typeof raw === 'object' ? raw : {};
      var state = { preset: '', color: '', photoId: '', bg: '' };
      if (CHAT_WALL_PRESETS[raw.preset]) state.preset = raw.preset;
      if (isHexColor(raw.color)) state.color = String(raw.color).toLowerCase();
      if (typeof raw.photoId === 'string' && raw.photoId) state.photoId = raw.photoId;
      if (typeof raw.bg === 'string' && raw.bg.indexOf('data:') === 0) state.bg = raw.bg;
      return state;
    }

    function legacyChatWallState() {
      var preset = '';
      var color = '';
      var bg = '';
      try { preset = localStorage.getItem(WALL_PRESET_KEY) || ''; } catch (e) {}
      try { color = localStorage.getItem(WALL_COLOR_KEY) || ''; } catch (e) {}
      if (!CHAT_WALL_PRESETS[preset]) preset = '';
      try {
        bg = (typeof appData !== 'undefined' && appData.chatBg) || localStorage.getItem('momo_chat_bg') || '';
      } catch (e) {}
      return normalizeChatBgState({ preset: preset, color: color, bg: bg });
    }

    function hasChatBgRecord(ownerId) {
      var map = readChatBgMap();
      return Object.prototype.hasOwnProperty.call(map, ownerId);
    }

    function readWall(ownerId) {
      var id = ownerId || chatBgOwnerId();
      if (hasChatBgRecord(id)) return normalizeChatBgState(readChatBgMap()[id]);
      return legacyChatWallState();
    }

    function writeWall(next, ownerId) {
      var id = ownerId || chatBgOwnerId();
      var map = {};
      var current = readChatBgMap();
      Object.keys(current).forEach(function(key) { map[key] = current[key]; });
      map[id] = normalizeChatBgState(next);
      writeChatBgMap(map);
    }

    function chatBgImage(state) {
      state = state || readWall();
      if (state.photoId) {
        var photos = readChatPhotos();
        for (var i = 0; i < photos.length; i++) {
          if (photos[i] && photos[i].id === state.photoId && photos[i].data) return photos[i].data;
        }
      }
      return state.bg || '';
    }

    function chatBgStateLabel(state) {
      state = state || readWall();
      if (state.preset) return CHAT_WALL_PRESETS[state.preset].name;
      if (chatBgImage(state)) return '自定义图片';
      if (state.color) return '纯色 ' + state.color;
      return '跟主题';
    }

    function chatBgOwnerHint() {
      return '只对「' + chatBgOwnerName() + '」生效，切到别的角色不会跟着变。';
    }

    function readChatPhotos() {
      if (chatPhotoCache) return chatPhotoCache;
      var list = [];
      try { list = JSON.parse(localStorage.getItem(CHAT_PHOTO_KEY) || '[]'); } catch (e) { list = []; }
      if (!Array.isArray(list)) list = [];
      list = list.filter(function(it) { return it && typeof it.data === 'string' && it.data.indexOf('data:') === 0; });
      chatPhotoCache = list.slice(0, CHAT_PHOTO_MAX);
      return chatPhotoCache;
    }

    function writeChatPhotos(list) {
      chatPhotoCache = list.slice(0, CHAT_PHOTO_MAX);
      try {
        localStorage.setItem(CHAT_PHOTO_KEY, JSON.stringify(chatPhotoCache));
        return true;
      } catch (e) {
        alert('存不下了：这组图太大，先从「我的图片」里删掉一两张再上传。');
        return false;
      }
    }

    function readChatBgUndo() {
      var raw = {};
      try { raw = JSON.parse(localStorage.getItem(CHAT_BG_UNDO_KEY) || '{}'); } catch (e) { raw = {}; }
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {};
      // 兼容旧版只存一条扁平快照的格式：先把它记到当前角色名下。
      if (Object.prototype.hasOwnProperty.call(raw, 'preset') || Object.prototype.hasOwnProperty.call(raw, 'color') || Object.prototype.hasOwnProperty.call(raw, 'bg')) {
        var oldState = normalizeChatBgState(raw);
        raw = {};
        raw[chatBgOwnerId()] = { exists: true, state: oldState };
      }
      return raw;
    }

    function writeChatBgUndo(map) {
      try { localStorage.setItem(CHAT_BG_UNDO_KEY, JSON.stringify(map || {})); } catch (e) {}
    }

    window.getChatBgState = function(ownerId) {
      return readWall(ownerId);
    };

    window.snapshotChatWall = function() {
      var id = chatBgOwnerId();
      var undo = readChatBgUndo();
      undo[id] = hasChatBgRecord(id)
        ? { exists: true, state: normalizeChatBgState(readWall(id)) }
        : { exists: false, state: null };
      writeChatBgUndo(undo);
    };

    window.clearChatWallPreset = function() {
      var state = readWall();
      writeWall({ preset: '', color: state.color, photoId: state.photoId, bg: state.bg });
    };

    window.applyChatWall = function() {
      var state = readWall();
      var layer = document.getElementById('chat-wallpaper-bg');
      var prev = document.getElementById('preview-chat-bg');
      var image = chatBgImage(state);
      var pageChat = document.getElementById('page-chat');
      if (pageChat) {
        pageChat.classList.toggle('has-custom-wall', !!(state.color || image || state.preset));
        pageChat.classList.toggle('has-custom-wall-photo', !!(image || state.preset));
        var qqCustomWall = false;
        try { qqCustomWall = localStorage.getItem(QQ_CUSTOM_WALL_KEY) === '1'; } catch (e) {}
        pageChat.classList.toggle('qq-custom-wall', !!(qqCustomWall && (state.color || image || state.preset)));
      }
      var img = '';
      if (state.preset) img = CHAT_WALL_PRESETS[state.preset].css;
      else if (image) img = "url('" + image + "')";
      if (layer) {
        layer.style.backgroundImage = img || 'none';
        layer.style.backgroundSize = 'cover';
        layer.style.backgroundPosition = 'center';
      }
      if (prev) {
        prev.style.backgroundImage = img || 'none';
        prev.style.backgroundSize = 'cover';
        prev.style.backgroundPosition = 'center';
      }
      var tag = document.getElementById('chat-wall-style');
      if (!tag) {
        tag = document.createElement('style');
        tag.id = 'chat-wall-style';
      }
      tag.innerHTML = state.color ? ('#page-chat, #cp-preview {\n  --wechat-bg-chat: ' + state.color + ';\n}\n') : '';
      (document.body || document.documentElement).appendChild(tag);
      window.syncChatWallUI();
      if (window.renderChatColors) window.renderChatColors();
      if (window.applyChatDim) window.applyChatDim();
    };

    window.syncChatBgEntry = function() {
      var sub = document.getElementById('chat-bg-entry-sub');
      var thumb = document.getElementById('chat-bg-entry-thumb');
      var state = readWall();
      var image = chatBgImage(state);
      if (sub) sub.textContent = '只对「' + chatBgOwnerName() + '」生效 · ' + chatBgStateLabel(state);
      if (!thumb) return;
      if (state.preset) {
        thumb.style.backgroundImage = CHAT_WALL_PRESETS[state.preset].css;
        thumb.style.backgroundColor = 'transparent';
      } else if (image) {
        thumb.style.backgroundImage = "url('" + image + "')";
        thumb.style.backgroundColor = 'transparent';
      } else {
        thumb.style.backgroundImage = 'none';
        thumb.style.backgroundColor = state.color || 'var(--wechat-bg-chat, #f1f1f3)';
      }
      thumb.style.backgroundSize = 'cover';
      thumb.style.backgroundPosition = 'center';
    };

    window.syncChatWallUI = function() {
      var state = readWall();
      var image = chatBgImage(state);
      var effective = state.preset ? state.preset : (image ? 'photo' : (state.color ? 'solid' : ''));
      var tiles = document.querySelectorAll('#chat-wall-card .chat-wall-tile');
      for (var i = 0; i < tiles.length; i++) {
        tiles[i].classList.toggle('active', tiles[i].getAttribute('data-wall') === effective);
      }
      var c = document.getElementById('chat-wall-color');
      if (c) {
        c.value = state.color || rgbToHex(themeVar('--wechat-bg-chat'));
        c.title = state.color ? '已自定义' : '跟主题';
      }
      var sw = document.getElementById('chat-wall-solid-swatch');
      if (sw) sw.style.background = c ? c.value : rgbToHex(themeVar('--wechat-bg-chat'));
      window.syncChatBgEntry();
    };

    window.pickChatWallSolid = function() {
      var c = document.getElementById('chat-wall-color');
      if (!c) return;
      var state = readWall();
      if (!state.color) {
        // 第一次打开时把主题底色填进去，用户直接在它上面调
        window.setChatWallColor(rgbToHex(themeVar('--wechat-bg-chat')));
      }
      c.click();
    };

    window.setChatWallPreset = function(id) {
      if (!CHAT_WALL_PRESETS[id]) return;
      window.snapshotChatWall();
      var state = readWall();
      var next = state.preset === id ? '' : id;
      // 壁纸优先于自定义图片，选壁纸就把图片让出来（图片仍留在「我的图片」里可点回）
      writeWall({ preset: next, color: '', photoId: '', bg: '' });
      markQqCustomWall();
      window.applyChatWall();
      if (window.renderChatPhotos) window.renderChatPhotos();
    };

    window.setChatWallColor = function(hex) {
      if (!isHexColor(hex)) return;
      window.snapshotChatWall();
      // 自调纯色与壁纸/图片二选一：选了纯色就把另外两组让出来
      writeWall({ preset: '', color: String(hex).toLowerCase(), photoId: '', bg: '' });
      markQqCustomWall();
      window.applyChatWall();
      if (window.renderChatPhotos) window.renderChatPhotos();
    };

    window.applyChatWallSolid = function() {
      var c = document.getElementById('chat-wall-color');
      if (!c) return;
      var hex = c.value;
      if (!isHexColor(hex)) return;
      window.setChatWallColor(hex);
      if (window.pushChatColor) window.pushChatColor(hex);
      var h = document.getElementById('chat-wall-hint');
      if (h) h.textContent = '已给「' + chatBgOwnerName() + '」换上纯色 ' + hex + '，别的角色不受影响。';
    };

    // ---------- 自调色缓存：全角色共用，调过的颜色留一排，想切回去点一下 ----------
    var WALL_COLORS_KEY = 'momo_chat_wall_colors';
    var WALL_COLOR_MAX = 8;
    var chatColorCache = null;

    function hexToRgbTriplet(hex) {
      var h = String(hex || '').replace('#', '');
      if (h.length !== 6) return null;
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }

    function readChatColors() {
      if (chatColorCache) return chatColorCache;
      var list = [];
      try { list = JSON.parse(localStorage.getItem(WALL_COLORS_KEY) || '[]'); } catch (e) { list = []; }
      if (!Array.isArray(list)) list = [];
      list = list.filter(function(c) { return isHexColor(c); })
                 .map(function(c) { return String(c).toLowerCase(); });
      chatColorCache = list.slice(0, WALL_COLOR_MAX);
      return chatColorCache;
    }

    function writeChatColors(list) {
      chatColorCache = list.slice(0, WALL_COLOR_MAX);
      try { localStorage.setItem(WALL_COLORS_KEY, JSON.stringify(chatColorCache)); } catch (e) {}
    }

    window.renderChatColors = function() {
      var box = document.getElementById('chat-wall-colors');
      if (!box) return;
      var list = readChatColors();
      var cur = readWall().color;
      box.innerHTML = '';
      if (!list.length) {
        var empty = document.createElement('div');
        empty.className = 'chat-photo-empty';
        empty.style.minHeight = '0';
        empty.textContent = '还没调过色，调一次就会存进这里。';
        box.appendChild(empty);
      } else {
        list.forEach(function(hex) {
          var d = document.createElement('div');
          d.className = 'chat-color-dot' + (hex === cur ? ' active' : '');
          d.style.background = hex;
          d.title = hex + '　点一下切回这个颜色';
          d.onclick = function() { window.applyChatColor(hex); };
          box.appendChild(d);
          });
      }
      var cnt = document.getElementById('chat-wall-colors-count');
      if (cnt) cnt.textContent = list.length ? list.length + ' / ' + WALL_COLOR_MAX : '';
    };

    window.pushChatColor = function(hex) {
      if (!isHexColor(hex)) return;
      var c = String(hex).toLowerCase();
      var tri = hexToRgbTriplet(c);
      var list = readChatColors().slice();
      list = list.filter(function(old) {
        if (old === c) return false;
        var t = hexToRgbTriplet(old);
        // 差得太小的近色不再重复占位（拖滑块时会一路抖出一堆近似色）
        if (tri && t && Math.abs(tri[0] - t[0]) + Math.abs(tri[1] - t[1]) + Math.abs(tri[2] - t[2]) <= 12) return false;
        return true;
      });
      list.unshift(c);
      writeChatColors(list);
      window.renderChatColors();
    };

    window.applyChatColor = function(hex) {
      if (!isHexColor(hex)) return;
      window.setChatWallColor(hex);
      window.pushChatColor(hex);
      var h = document.getElementById('chat-wall-hint');
      if (h) h.textContent = '「' + chatBgOwnerName() + '」切回 ' + String(hex).toLowerCase() + '。';
    };

    window.rememberChatWallColor = function() {
      var c = document.getElementById('chat-wall-color');
      if (c && c.value) window.pushChatColor(c.value);
    };

    window.resetChatWall = function() {
      window.snapshotChatWall();
      // 空记录表示这个角色主动回到主题默认，不再继承旧版的全局背景。
      writeWall({});
      clearQqCustomWall();
      window.applyChatWall();
      if (window.renderChatPhotos) window.renderChatPhotos();
      var h = document.getElementById('chat-wall-hint');
      if (h) h.textContent = '「' + chatBgOwnerName() + '」已恢复默认，回到主题自带的聊天底色。';
    };

    window.restoreChatWall = function() {
      var id = chatBgOwnerId();
      var undo = readChatBgUndo();
      var item = undo[id];
      var h = document.getElementById('chat-wall-hint');
      if (!item) { if (h) h.textContent = '这个角色还没有可找回的上一步。'; return; }
      if (item.exists) {
        writeWall(item.state || {});
        markQqCustomWall();
      } else {
        var map = readChatBgMap();
        if (Object.prototype.hasOwnProperty.call(map, id)) {
          var next = {};
          Object.keys(map).forEach(function(key) { if (key !== id) next[key] = map[key]; });
          writeChatBgMap(next);
        }
      }
      window.applyChatWall();
      if (window.renderChatPhotos) window.renderChatPhotos();
      if (h) h.textContent = '已找回「' + chatBgOwnerName() + '」上一步的聊天背景。';
    };

    // ---------- 我的图片：全角色共用图库，选中哪张仍按角色独立 ----------
    window.renderChatPhotos = function() {
      var box = document.getElementById('chat-wall-photos');
      var cnt = document.getElementById('chat-wall-photos-count');
      if (!box) return;
      var list = readChatPhotos();
      var state = readWall();
      var current = chatBgImage(state);
      var currentId = state.photoId || '';
      box.innerHTML = '';
      if (!list.length) {
        var empty = document.createElement('div');
        empty.className = 'chat-photo-empty';
        empty.textContent = '上传一张就存进图库，选中哪张只给当前角色。';
        box.appendChild(empty);
      }
      list.forEach(function(it, i) {
        var t = document.createElement('div');
        var active = currentId ? (it.id === currentId) : (!state.preset && !state.color && it.data === current);
        t.className = 'chat-photo-thumb' + (active ? ' active' : '');
        t.style.backgroundImage = "url('" + it.data + "')";
        t.title = '点一下给「' + chatBgOwnerName() + '」切到这张';
        t.onclick = function(ev) { if (ev.target === t) window.applyChatPhoto(i); };
        var del = document.createElement('div');
        del.className = 'chat-photo-del';
        del.textContent = '✕';
        del.title = '删掉这张';
        del.onclick = function(ev) { ev.stopPropagation(); window.removeChatPhoto(i); };
        t.appendChild(del);
        box.appendChild(t);
      });
      if (cnt) cnt.textContent = list.length ? list.length + ' / ' + CHAT_PHOTO_MAX : '';
    };

    window.saveChatPhoto = function(dataUrl) {
      if (!dataUrl || String(dataUrl).indexOf('data:') !== 0) return '';
      var list = readChatPhotos().filter(function(it) { return it.data !== dataUrl; });
      var id = 'p' + Date.now();
      list.unshift({ id: id, data: dataUrl });
      if (!writeChatPhotos(list)) return '';
      var h = document.getElementById('chat-wall-hint');
      if (h) h.textContent = '已存进「我的图片」，下次点缩略图就能切回来。';
      return id;
    };

    window.setChatWallPhoto = function(dataUrl) {
      if (!dataUrl || String(dataUrl).indexOf('data:') !== 0) return false;
      var photoId = window.saveChatPhoto ? window.saveChatPhoto(dataUrl) : '';
      if (!photoId) return false;
      writeWall({ preset: '', color: '', photoId: photoId, bg: '' });
      markQqCustomWall();
      window.applyChatWall();
      window.renderChatPhotos();
      var h = document.getElementById('chat-wall-hint');
      if (h) h.textContent = '已给「' + chatBgOwnerName() + '」换上自定义图片，别的角色不受影响。';
      return true;
    };

    window.applyChatPhoto = function(idx) {
      var it = readChatPhotos()[idx];
      if (!it) return;
      window.snapshotChatWall();
      writeWall({
        preset: '',
        color: '',
        photoId: it.id || '',
        bg: it.id ? '' : it.data
      });
      markQqCustomWall();
      window.applyChatWall();
      window.renderChatPhotos();
    };

    window.removeChatPhoto = function(idx) {
      var list = readChatPhotos().slice();
      var it = list[idx];
      if (!it) return;
      list.splice(idx, 1);
      writeChatPhotos(list);
      var state = readWall();
      var using = state.photoId ? (state.photoId === it.id) : (!state.preset && !state.color && state.bg === it.data);
      if (using) {
        var next = list[0];
        // 当前角色正在用这张，删掉后自动切到剩下第一张；没有就回到主题底色。
        writeWall({
          preset: '',
          color: state.color,
          photoId: next && next.id ? next.id : '',
          bg: next && !next.id ? next.data : ''
        });
        window.applyChatWall();
      }
      window.renderChatPhotos();
      var h = document.getElementById('chat-wall-hint');
      if (h) h.textContent = list.length ? '删掉一张，当前角色已切到剩下的一张。' : '删掉了最后一张，当前角色回到主题底色。';
    };

    // ---------- 聊天背景底部面板 ----------
    window.openChatBgSheet = function() {
      var mask = document.getElementById('chat-bg-mask');
      if (!mask) {
        mask = document.createElement('div');
        mask.id = 'chat-bg-mask';
        mask.className = 'ca-mask';
        mask.innerHTML = '' +
          '<div class="ca-sheet" role="dialog" aria-modal="true" aria-label="聊天背景">' +
            '<div class="ca-grab"></div>' +
            '<div class="ca-header">' +
              '<div>' +
                '<div class="ca-title">聊天背景</div>' +
                '<div class="ca-sub" id="chat-bg-sheet-sub">只对当前角色生效</div>' +
              '</div>' +
              '<button type="button" class="ca-close" onclick="closeChatBgSheet()" aria-label="关闭">×</button>' +
            '</div>' +
            '<div class="ca-body" style="padding: 0 16px 24px;">' +
              '<div id="chat-wall-card" style="background: var(--bg-surface, #202126); border: 0.5px solid var(--border-default, rgba(255,255,255,.08)); border-radius: 16px; padding: 14px;">' +
                '<div id="chat-wall-tiles" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin: 0 0 10px;">' +
                  '<button type="button" class="chat-wall-tile" data-wall="paper" onclick="setChatWallPreset(\'paper\')">' +
                    '<span class="chat-wall-swatch" style="background: linear-gradient(150deg, #f7f2e7 0%, #e7dece 100%);"></span>' +
                    '<span class="chat-wall-name">米纸</span>' +
                  '</button>' +
                  '<div class="chat-wall-solid-wrap" style="position: relative;">' +
                    '<button type="button" class="chat-wall-tile" data-wall="solid" onclick="pickChatWallSolid()">' +
                      '<span class="chat-wall-swatch" id="chat-wall-solid-swatch"></span>' +
                      '<span class="chat-wall-name">纯色</span>' +
                    '</button>' +
                    '<input type="color" id="chat-wall-color" oninput="setChatWallColor(this.value)" onchange="rememberChatWallColor()" title="点色块自选颜色" style="position: absolute; left: 0; top: 0; width: 100%; height: 52px; opacity: 0; border: none; padding: 0; margin: 0; cursor: pointer; -webkit-appearance: none; appearance: none;" />' +
                  '</div>' +
                '</div>' +
                '<div style="display: flex; align-items: center; gap: 8px;">' +
                  '<button type="button" onclick="resetChatWall()" style="margin-left: auto; padding: 5px 10px; border-radius: 9px; font-size: 11px; background: var(--glass, rgba(255,255,255,.06)); border: 0.5px solid var(--border-default, rgba(255,255,255,.1)); color: var(--text-secondary, #aaa);">恢复默认</button>' +
                  '<button type="button" onclick="restoreChatWall()" style="padding: 5px 10px; border-radius: 9px; font-size: 11px; background: var(--glass, rgba(255,255,255,.06)); border: 0.5px solid var(--border-default, rgba(255,255,255,.1)); color: var(--text-secondary, #aaa);">找回上一步</button>' +
                  '<button type="button" class="chat-wall-apply" style="background: var(--accent-primary); color: #fff; border: none; padding: 6px 14px; border-radius: 9px; font-size: 12px; font-weight: 600;" onclick="applyChatWallSolid()">应用</button>' +
                '</div>' +
                '<div style="margin-top: 12px;">' +
                  '<div style="display: flex; justify-content: space-between; align-items: baseline; font-size: 11px; color: var(--color-text-secondary, #aaa);">' +
                    '<span>最近用过的颜色（快捷取用）</span>' +
                    '<span id="chat-wall-colors-count"></span>' +
                  '</div>' +
                  '<div id="chat-wall-colors" style="display: flex; flex-wrap: wrap; gap: 8px; padding: 8px 2px 2px; min-height: 40px;"></div>' +
                '</div>' +
                '<div style="height: 96px; border-radius: 12px; background-size: cover; background-position: center; display: flex; align-items: center; justify-content: center; cursor: pointer; margin-top: 12px; border: 0.5px solid var(--border-default);" id="preview-chat-bg" onclick="triggerPick(\'chatBg\')">' +
                  '<span style="background: rgba(0,0,0,0.58); color: #fff; padding: 5px 12px; border-radius: 14px; font-size: 12px;">点这里换自定义图片</span>' +
                '</div>' +
                '<div style="margin-top: 12px;">' +
                  '<div style="display: flex; justify-content: space-between; align-items: baseline; font-size: 11px; color: var(--color-text-secondary, #aaa);">' +
                    '<span>我的图片（选中只给当前角色）</span>' +
                    '<span id="chat-wall-photos-count"></span>' +
                  '</div>' +
                  '<div id="chat-wall-photos" style="display: flex; gap: 8px; overflow-x: auto; padding: 6px 2px 2px; min-height: 58px;"></div>' +
                '</div>' +
                '<div id="chat-wall-hint" style="font-size: 11px; line-height: 1.6; margin-top: 10px; color: var(--color-text-secondary, #aaa);">' +
                  '「米纸」「纯色」「图片」三选一，选中的背景只存给当前角色。' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>';
        document.body.appendChild(mask);
        mask.addEventListener('click', function(e) {
          if (e.target === mask) window.closeChatBgSheet();
        });
      }
      var sub = document.getElementById('chat-bg-sheet-sub');
      if (sub) sub.textContent = chatBgOwnerHint();
      mask.classList.add('open');
      window.syncChatWallUI();
      if (window.renderChatPhotos) window.renderChatPhotos();
      if (window.renderChatColors) window.renderChatColors();
    };

    window.closeChatBgSheet = function() {
      var mask = document.getElementById('chat-bg-mask');
      if (mask) mask.classList.remove('open');
    };
    window.setChatPreset = function(key) {
      if (!CHAT_STYLE_PRESETS[key]) return;
      if (!chatLook) chatLook = readChatLook();
      chatLook.preset = key;
      window.applyChatLook();
    };

    window.setChatLookNumber = function(field, val) {
      if (!chatLook) chatLook = readChatLook();
      var n = Math.round(Number(val));
      if (!isFinite(n)) return;
      if (field === 'fontSize') n = Math.min(30, Math.max(12, n));
      else if (field === 'avatarSize') n = Math.min(56, Math.max(24, n));
      else return;
      chatLook[field] = n;
      window.applyChatLook();
    };

    window.setChatAvatarShape = function(shape) {
      if (shape !== 'circle' && shape !== 'square') return;
      if (!chatLook) chatLook = readChatLook();
      chatLook.avatarShape = shape;
      window.applyChatLook();
    };

    window.setChatAvatarMode = function(mode) {
      if (mode !== 'message' && mode !== 'round') return;
      if (!chatLook) chatLook = readChatLook();
      chatLook.avatarMode = mode;
      window.applyChatLook();
    };

    // 聊天设定页那一行：现在直接打开当前角色的聊天外观
    window.jumpToChatLook = function() {
      try { if (window.saveChatSettings) window.saveChatSettings(); } catch (e) {}
      if (typeof window.openChatAppearanceSheet === 'function') {
        window.openChatAppearanceSheet();
      }
    };

    // ================= 整套皮肤包：两屏一起换，可整套还原 =================
    // 一个包 = 聊天列表 CSS + 聊天页 CSS + 聊天页那套气泡/头像参数。
    // 以后加短信、推特，只往 SKIN_PACKS 里加一个包，不改下面的切换逻辑。
    var SKIN_PACK_KEY = 'momo_skin_pack';
    var SHELL_SKIN_KEY = 'momo_shell_skin';
    var SKIN_PACK_BACKUP_KEY = 'momo_skin_pack_backup';
    var SKIN_PACK_VERSION_KEY = 'momo_skin_pack_version';
    var SKIN_PACK_VERSION = '20261214-2023y';
    var SHARED_SKIN_PACKS = { 'pop': 1, 'qq': 1, 'kkt': 1, 'sms-glass': 1 };
    var PREV_WC_SKIN_KEYS = {
      'pop': 'momo_pop_prev_wc_skin',
      'qq': 'momo_qq_prev_wc_skin',
      'kkt': 'momo_kkt_prev_wc_skin',
      'sms-glass': 'momo_sms_prev_wc_skin'
    };

    var QQ_NIGHT_LIST_CSS = [
      '--wechat-bg-bar: #18181a;',
      '--wechat-bg-chat: #0f0e15;',
      '--sys-bg-primary: #0f0e15;',
      '--sys-bg-secondary: #18181a;',
      '--sys-bg-bar: #18181a;',
      '--sys-separator: rgba(255,255,255,.08);',
      '--bg-base: #0f0e15;',
      '--bg-surface: #18181a;',
      '--bg-elevated: #1e1e22;',
      '--bg-elevated-solid: #242428;',
      '--color-text-primary: #e6e7e9;',
      '--color-text-secondary: #a2a4a9;',
      '--text-primary: #e6e7e9;',
      '--text-secondary: #a2a4a9;',
      '--text-muted: #74767c;',
      '--border-default: rgba(255,255,255,.08);',
      '--color-border-subtle: rgba(255,255,255,.06);',
      '--accent-primary: #3a9cf5;',
      '--accent-soft: rgba(58,156,245,.12);',
      '--success-primary: #4dc36b;',
      '--qq-accent: #3a9cf5;',
      '--qq-line: rgba(255,255,255,.08);',
      '--qq-search: #1e1e22;',
      '--qq-input: #242428;',
      '',
      '.wechat-main-header { background: #18181a !important; border-bottom: 1px solid rgba(255,255,255,.08); }',
      '.wechat-main-title { color: #e6e7e9; letter-spacing: .2px; }',
      '.wechat-header-star-btn, .wechat-header-icon-btn { color: #d9dbdf; }',
      '.wechat-search-wrap { background: #0f0e15; }',
      '.wechat-search-bar { background: #1e1e22; border-color: rgba(255,255,255,.08); }',
      '.wechat-search-input { color: #e6e7e9; }',
      '.wechat-chat-item { background: #18181a; border-bottom-color: rgba(255,255,255,.08); }',
      '.wechat-chat-item:active { background: #1e1e22; }',
      '.wechat-item-avatar { border-color: rgba(255,255,255,.10); }',
      '.wechat-online-badge { background: #4dc36b; border-color: #18181a; }',
      '.wechat-item-name { color: #e6e7e9; }',
      '.wechat-item-time { color: #74767c; }',
      '.wechat-item-lastmsg { color: #a2a4a9; }',
      '.wechat-bottom-tabbar { background: #18181a !important; border-top-color: rgba(255,255,255,.08) !important; }',
      '.wechat-tab-btn { color: #74767c !important; }',
      '.wechat-tab-btn.active { color: #3a9cf5; }',
      '.tab-badge { background: #ff4d63; color: #fff; border-color: #18181a; }',
      '.wx-graph-entry, .contact-card-item, .discover-item, .me-menu-item { background: #18181a; border-color: rgba(255,255,255,.08); }',
      '.discover-item:active, .me-menu-item:active { background: #1e1e22; }',
      '.contacts-category-header { color: #74767c; }'
    ].join('\n');

    var QQ_NIGHT_CHAT_CSS = [
      '--wechat-bg-chat: #0f0c17;',
      '--wechat-bg-bar: rgba(20,18,30,.62);',
      '--wechat-bg-input: transparent;',
      '--chat-drawer-bg: rgba(24,22,36,.84);',
      '--bubble-bot: #2b2b30;',
      '--bubble-bot-text: #f1eff8;',
      '--bubble-user: #3d5688;',
      '--bubble-user-text: #f7f9ff;',
      '--bg-base: #0f0c17;',
      '--bg-surface: rgba(24,22,36,.84);',
      '--bg-elevated: rgba(255,255,255,.10);',
      '--bg-elevated-solid: #1b1927;',
      '--color-text-primary: #f0eef7;',
      '--color-text-secondary: #b8b3c8;',
      '--text-primary: #f0eef7;',
      '--text-secondary: #b8b3c8;',
      '--text-muted: #8c879c;',
      '--border-default: rgba(255,255,255,.10);',
      '--color-border-subtle: rgba(255,255,255,.07);',
      '--accent-primary: #8fb4ff;',
      '--accent-soft: rgba(143,180,255,.14);',
      '--qq-accent: #8fb4ff;',
      '--qq-line: rgba(255,255,255,.10);',
      '--qq-search: #1b1927;',
      '--qq-input: linear-gradient(180deg, rgba(255,255,255,.14) 0%, rgba(255,255,255,.06) 100%);',
      '--qq-input-line: rgba(255,255,255,.16);',
      '--qq-input-shadow: 0 10px 28px rgba(0,0,0,.26), inset 0 1px 0 rgba(255,255,255,.12);',
      '--qq-icon-color: #e7e4f2;',
      '--qq-icon-muted: rgba(230,226,245,.72);',
      '--qq-placeholder: rgba(230,226,245,.42);',
      '--qq-glass-bg: rgba(24,22,36,.80);',
      '--qq-glass-line: rgba(255,255,255,.12);',
      '--qq-page-wallpaper: radial-gradient(88% 62% at 8% 94%, rgba(96,64,150,.55) 0%, rgba(96,64,150,0) 60%), radial-gradient(78% 56% at 94% 6%, rgba(72,108,180,.48) 0%, rgba(72,108,180,0) 62%), radial-gradient(58% 46% at 70% 58%, rgba(160,92,132,.30) 0%, rgba(160,92,132,0) 60%), linear-gradient(160deg, #17121f 0%, #10111f 52%, #0b0c16 100%);',
      '--qq-header-bg: linear-gradient(180deg, rgba(20,18,30,.52) 0%, rgba(18,16,27,.20) 100%);',
      '--qq-header-line: inset 0 -1px 0 rgba(255,255,255,.05), 0 1px 18px rgba(0,0,0,.14);',
      '--qq-sub-hint-color: rgba(230,226,245,.54);',
      '--qq-time-color: rgba(230,226,245,.40);',
      '--chat-bubble-outline: transparent;',
      '--qq-user-bubble-line: transparent;',
      '--qq-bubble-shadow: 0 2px 6px rgba(0,0,0,.16);',
      '--qq-avatar-border: rgba(255,255,255,.24);',
      '--qq-avatar-shadow: 0 4px 12px rgba(0,0,0,.22);',
      '--qq-header-avatar-border: rgba(255,255,255,.35);',
      '--qq-header-avatar-shadow: 0 3px 12px rgba(0,0,0,.24);',
      '',
      'background-color: #0f0c17;',
      'background-image: var(--qq-page-wallpaper);',
      'background-size: cover;',
      'background-position: center;',
      '',
      '.wechat-header { background: var(--qq-header-bg) !important; border-bottom: 0 !important; box-shadow: var(--qq-header-line) !important; }',
      '.wechat-header .wechat-title { color: #f0eef7 !important; }',
      '.wechat-header .wechat-sub-hint { color: #b8b3c8 !important; }',
      '.wechat-header .wechat-back-btn { color: #e7e4f2 !important; }',
      '.wechat-sub-hint::after { color: var(--qq-sub-hint-color) !important; }',
      '.wechat-chat-screen, .wechat-messages-wrap { background: transparent !important; }',
      '.msg-time-hint { color: var(--qq-time-color); }',
      '.msg-avatar { border-color: var(--qq-avatar-border) !important; box-shadow: var(--qq-avatar-shadow) !important; }',
      '.msg-group.bot .msg-bubble-wechat { background: var(--bubble-bot) !important; border-color: var(--chat-bubble-outline) !important; box-shadow: var(--qq-bubble-shadow) !important; }',
      '.msg-group.user .msg-bubble-wechat { background: var(--bubble-user) !important; color: var(--bubble-user-text) !important; border-color: var(--qq-user-bubble-line) !important; box-shadow: var(--qq-bubble-shadow) !important; }',
      '.wechat-input-bar-v2 { background: transparent !important; border-top: 0 !important; box-shadow: none !important; }',
      '.chat-pill-input-box { background: var(--qq-input) !important; border-color: var(--qq-input-line) !important; box-shadow: var(--qq-input-shadow) !important; }',
      '.chat-circle-btn { background: transparent !important; color: var(--qq-icon-color) !important; border: none !important; }',
      '.chat-inner-action-btn { color: var(--qq-icon-muted) !important; }',
      '.chat-capsule-textarea { color: #f0eef7 !important; }',
      '.chat-capsule-textarea::placeholder { color: var(--qq-placeholder) !important; }',
      '.chat-quote-bar, .chat-multi-bar, .plus-action-drawer-v3 { background: var(--qq-glass-bg) !important; border-color: var(--qq-glass-line) !important; }',
      '.plus-v3-item { color: #e7e4f2; }'
    ].join('\n');

    var QQ_BLUE_LIST_CSS = [
      '--wechat-bg-bar: #f3f3f3;',
      '--wechat-bg-chat: #f3f3f3;',
      '--sys-bg-primary: #f3f3f3;',
      '--sys-bg-secondary: #ffffff;',
      '--sys-bg-bar: #f3f3f3;',
      '--sys-separator: rgba(0,0,0,.07);',
      '--bg-base: #f3f3f3;',
      '--bg-surface: #ffffff;',
      '--bg-elevated: #f7f7f7;',
      '--bg-elevated-solid: #ededed;',
      '--color-text-primary: #111111;',
      '--color-text-secondary: #6e6e6e;',
      '--text-primary: #111111;',
      '--text-secondary: #6e6e6e;',
      '--text-muted: #a0a0a0;',
      '--border-default: rgba(0,0,0,.07);',
      '--color-border-subtle: rgba(0,0,0,.05);',
      '--accent-primary: #3a9cf5;',
      '--accent-soft: rgba(58,156,245,.10);',
      '--success-primary: #4dc36b;',
      '--qq-accent: #3a9cf5;',
      '--qq-line: rgba(0,0,0,.07);',
      '--qq-search: #ececec;',
      '--qq-input: #f5f5f5;',
      '',
      '.wechat-main-header { background: #f3f3f3 !important; border-bottom: 1px solid rgba(0,0,0,.06); }',
      '.wechat-main-title { color: #111111; }',
      '.wechat-header-star-btn, .wechat-header-icon-btn { color: #111111; }',
      '.wechat-search-wrap { background: #f3f3f3; }',
      '.wechat-search-bar { background: #ececec; border-color: transparent; box-shadow: none; }',
      '.wechat-search-input { color: #111111; }',
      '.wechat-chat-item { background: #ffffff; border-bottom-color: rgba(0,0,0,.06); }',
      '.wechat-chat-item:active { background: #f5f5f5; }',
      '.wechat-item-avatar { border-color: rgba(0,0,0,.07); }',
      '.wechat-online-badge { background: #4dc36b; border-color: #ffffff; }',
      '.wechat-item-name { color: #111111; }',
      '.wechat-item-time { color: #a0a0a0; }',
      '.wechat-item-lastmsg { color: #6e6e6e; }',
      '.wechat-bottom-tabbar { background: #ffffff !important; border-top-color: rgba(0,0,0,.06) !important; }',
      '.wechat-tab-btn { color: #a0a0a0 !important; }',
      '.wechat-tab-btn.active { color: #3a9cf5; }',
      '.tab-badge { background: #ff4d63; color: #fff; border-color: #ffffff; }',
      '.wx-graph-entry, .contact-card-item, .discover-item, .me-menu-item { background: #ffffff; border-color: rgba(0,0,0,.06); }'
    ].join('\n');

    var QQ_BLUE_CHAT_CSS = [
      '--wechat-bg-chat: #f4f1f9;',
      '--wechat-bg-bar: rgba(255,255,255,.62);',
      '--wechat-bg-input: transparent;',
      '--chat-drawer-bg: rgba(255,255,255,.82);',
      '--bubble-bot: #ffffff;',
      '--bubble-bot-text: #20202a;',
      '--bubble-user: #d6e9ff;',
      '--bubble-user-text: #1b2740;',
      '--bg-base: #f4f1f9;',
      '--bg-surface: rgba(255,255,255,.82);',
      '--bg-elevated: rgba(255,255,255,.72);',
      '--bg-elevated-solid: #f1edf7;',
      '--color-text-primary: #1a1a22;',
      '--color-text-secondary: #666274;',
      '--text-primary: #1a1a22;',
      '--text-secondary: #666274;',
      '--text-muted: #8e8a9c;',
      '--border-default: rgba(80,72,108,.12);',
      '--color-border-subtle: rgba(80,72,108,.08);',
      '--accent-primary: #4a8ef5;',
      '--accent-soft: rgba(74,142,245,.12);',
      '--qq-accent: #4a8ef5;',
      '--qq-line: rgba(80,72,108,.10);',
      '--qq-search: #f1edf7;',
      '--qq-input: linear-gradient(180deg, rgba(255,255,255,.96) 0%, rgba(255,255,255,.88) 100%);',
      '--qq-input-line: rgba(255,255,255,.98);',
      '--qq-input-shadow: 0 6px 18px rgba(45,52,92,.10), inset 0 1px 0 rgba(255,255,255,.72);',
      '--qq-icon-color: #262631;',
      '--qq-icon-muted: #6d6a7a;',
      '--qq-placeholder: #9692a2;',
      '--qq-glass-bg: rgba(255,255,255,.78);',
      '--qq-glass-line: rgba(255,255,255,.82);',
      '--qq-page-wallpaper: radial-gradient(38% 28% at 28% 22%, rgba(255,255,255,.55) 0%, rgba(255,255,255,0) 70%), radial-gradient(30% 24% at 78% 82%, rgba(255,255,255,.38) 0%, rgba(255,255,255,0) 72%), radial-gradient(92% 64% at 8% 96%, rgba(211,174,237,.50) 0%, rgba(211,174,237,0) 58%), radial-gradient(82% 56% at 96% 8%, rgba(156,194,255,.54) 0%, rgba(156,194,255,0) 62%), radial-gradient(56% 46% at 74% 64%, rgba(255,216,232,.34) 0%, rgba(255,216,232,0) 60%), linear-gradient(165deg, #f8f5fb 0%, #f2f3fb 48%, #f9f2f7 100%);',
      '--qq-header-bg: linear-gradient(180deg, rgba(255,255,255,.38) 0%, rgba(255,255,255,.12) 100%);',
      '--qq-header-line: inset 0 -1px 0 rgba(255,255,255,.32), 0 1px 14px rgba(80,70,120,.05);',
      '--qq-sub-hint-color: rgba(74,66,92,.55);',
      '--qq-time-color: rgba(62,58,78,.42);',
      '--chat-bubble-outline: transparent;',
      '--qq-user-bubble-line: transparent;',
      '--qq-bubble-shadow: 0 1px 3px rgba(45,52,92,.06);',
      '--qq-avatar-border: rgba(255,255,255,.78);',
      '--qq-avatar-shadow: 0 3px 10px rgba(45,52,92,.12);',
      '--qq-header-avatar-border: rgba(255,255,255,.82);',
      '--qq-header-avatar-shadow: 0 3px 10px rgba(45,52,92,.14);',
      '',
      'background-color: #f4f1f9;',
      'background-image: var(--qq-page-wallpaper);',
      'background-size: cover;',
      'background-position: center;',
      '',
      '.wechat-header { background: var(--qq-header-bg) !important; border-bottom: 0 !important; box-shadow: var(--qq-header-line) !important; }',
      '.wechat-header .wechat-title, .wechat-header .wechat-sub-hint, .wechat-header .wechat-back-btn { color: #1a1a22 !important; }',
      '.wechat-sub-hint::after { color: var(--qq-sub-hint-color) !important; }',
      '.wechat-chat-screen, .wechat-messages-wrap { background: transparent !important; }',
      '.msg-time-hint { color: var(--qq-time-color); }',
      '.msg-avatar { border-color: var(--qq-avatar-border) !important; box-shadow: var(--qq-avatar-shadow) !important; }',
      '.msg-group.bot .msg-bubble-wechat { background: var(--bubble-bot) !important; border-color: var(--chat-bubble-outline) !important; box-shadow: var(--qq-bubble-shadow) !important; }',
      '.msg-group.user .msg-bubble-wechat { background: var(--bubble-user) !important; color: var(--bubble-user-text) !important; border-color: var(--qq-user-bubble-line) !important; box-shadow: var(--qq-bubble-shadow) !important; }',
      '.wechat-input-bar-v2 { background: transparent !important; border-top: 0 !important; box-shadow: none !important; }',
      '.chat-pill-input-box { background: var(--qq-input) !important; border-color: var(--qq-input-line) !important; box-shadow: var(--qq-input-shadow) !important; }',
      '.chat-circle-btn { color: var(--qq-icon-color) !important; }',
      '.chat-inner-action-btn { color: var(--qq-icon-muted) !important; }',
      '.chat-capsule-textarea { color: #1a1a22 !important; }',
      '.chat-capsule-textarea::placeholder { color: var(--qq-placeholder) !important; }',
      '.chat-quote-bar, .chat-multi-bar, .plus-action-drawer-v3 { background: var(--qq-glass-bg) !important; border-color: var(--qq-glass-line) !important; }'
    ].join('\n');

    // 一套 QQ = 蓝白日间布局 + 夜聊夜间色板；夜间规则统一挂到全局 dark 下
    var QQ_LIST_CSS = QQ_BLUE_LIST_CSS + '\n\n' + window.scopeRegionCss('html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"]', QQ_NIGHT_LIST_CSS);
    var QQ_CHAT_CSS = QQ_BLUE_CHAT_CSS + '\n\n' + window.scopeRegionCss('html[data-theme="dark"] #page-chat[data-skin="chat-page"]', QQ_NIGHT_CHAT_CSS);

    // KKT / KakaoTalk：浅蓝灰日间 + 深蓝灰夜间；布局共用，只换颜色
    var KKT_DAY_LIST_CSS = [
      '--wechat-bg-bar: #b2c7d9;',
      '--wechat-bg-chat: #b2c7d9;',
      '--sys-bg-primary: #b2c7d9;',
      '--sys-bg-secondary: #ffffff;',
      '--sys-bg-bar: #b2c7d9;',
      '--sys-separator: rgba(0,0,0,.07);',
      '--bg-base: #ffffff;',
      '--bg-surface: #ffffff;',
      '--bg-elevated: #f2f6f8;',
      '--bg-elevated-solid: #e9eef2;',
      '--color-text-primary: #191919;',
      '--color-text-secondary: #5d6c7a;',
      '--text-primary: #191919;',
      '--text-secondary: #5d6c7a;',
      '--text-muted: #8796a3;',
      '--border-default: rgba(0,0,0,.07);',
      '--color-border-subtle: rgba(0,0,0,.05);',
      '--accent-primary: #191919;',
      '--accent-soft: rgba(254,229,0,.30);',
      '--success-primary: #2eb67d;',
      '--kkt-blue: #b2c7d9;',
      '--kkt-yellow: #fee500;',
      '--kkt-line: rgba(0,0,0,.07);',
      '--kkt-ink: #191919;',
      '--kkt-muted: #63727f;',
      '--kkt-input: #f2f2f2;'
    ].join('\n');

    var KKT_DAY_CHAT_CSS = [
      '--wechat-bg-chat: #b2c7d9;',
      '--wechat-bg-bar: #b2c7d9;',
      '--wechat-bg-input: #ffffff;',
      '--chat-drawer-bg: #ffffff;',
      '--bubble-bot: #ffffff;',
      '--bubble-bot-text: #191919;',
      '--bubble-user: #fee500;',
      '--bubble-user-text: #191919;',
      '--bg-base: #b2c7d9;',
      '--bg-surface: #ffffff;',
      '--bg-elevated: #f2f6f8;',
      '--bg-elevated-solid: #e9eef2;',
      '--color-text-primary: #191919;',
      '--color-text-secondary: #5d6c7a;',
      '--text-primary: #191919;',
      '--text-secondary: #5d6c7a;',
      '--text-muted: #63727f;',
      '--border-default: rgba(0,0,0,.08);',
      '--color-border-subtle: rgba(0,0,0,.06);',
      '--accent-primary: #191919;',
      '--accent-soft: rgba(254,229,0,.30);',
      '--kkt-blue: #b2c7d9;',
      '--kkt-yellow: #fee500;',
      '--kkt-line: rgba(0,0,0,.08);',
      '--kkt-ink: #191919;',
      '--kkt-muted: #63727f;',
      '--kkt-input: #f2f2f2;',
      '--chat-bubble-outline: transparent;'
    ].join('\n');

    // KKT 夜间色板：深蓝灰底 + 深灰气泡，黄色发送气泡保留
    var KKT_NIGHT_LIST_CSS = [
      '--wechat-bg-bar: #1c252d;',
      '--wechat-bg-chat: #151b20;',
      '--sys-bg-primary: #151b20;',
      '--sys-bg-secondary: #1f262c;',
      '--sys-bg-bar: #1c252d;',
      '--sys-separator: rgba(255,255,255,.08);',
      '--bg-base: #151b20;',
      '--bg-surface: #1f262c;',
      '--bg-elevated: #262f37;',
      '--bg-elevated-solid: #2c363f;',
      '--color-text-primary: #f2f5f7;',
      '--color-text-secondary: #9aa8b3;',
      '--text-primary: #f2f5f7;',
      '--text-secondary: #9aa8b3;',
      '--text-muted: #7f8c97;',
      '--border-default: rgba(255,255,255,.10);',
      '--color-border-subtle: rgba(255,255,255,.07);',
      '--accent-primary: #f2f5f7;',
      '--accent-soft: rgba(254,229,0,.16);',
      '--success-primary: #5ad19a;',
      '--kkt-blue: #1c252d;',
      '--kkt-yellow: #fee500;',
      '--kkt-line: rgba(255,255,255,.10);',
      '--kkt-ink: #f2f5f7;',
      '--kkt-muted: #9aa8b3;',
      '--kkt-input: #2a333b;'
    ].join('\n');

    var KKT_NIGHT_CHAT_CSS = [
      '--wechat-bg-chat: #151b20;',
      '--wechat-bg-bar: #1c252d;',
      '--wechat-bg-input: #1f262c;',
      '--chat-drawer-bg: #1f262c;',
      '--bubble-bot: #2a333b;',
      '--bubble-bot-text: #f2f5f7;',
      '--bubble-user: #fee500;',
      '--bubble-user-text: #191919;',
      '--bg-base: #151b20;',
      '--bg-surface: #1f262c;',
      '--bg-elevated: #262f37;',
      '--bg-elevated-solid: #2c363f;',
      '--color-text-primary: #f2f5f7;',
      '--color-text-secondary: #9aa8b3;',
      '--text-primary: #f2f5f7;',
      '--text-secondary: #9aa8b3;',
      '--text-muted: #7f8c97;',
      '--border-default: rgba(255,255,255,.10);',
      '--color-border-subtle: rgba(255,255,255,.07);',
      '--accent-primary: #f2f5f7;',
      '--accent-soft: rgba(254,229,0,.16);',
      '--kkt-blue: #1c252d;',
      '--kkt-yellow: #fee500;',
      '--kkt-line: rgba(255,255,255,.10);',
      '--kkt-ink: #f2f5f7;',
      '--kkt-muted: #9aa8b3;',
      '--kkt-input: #2a333b;',
      '--chat-bubble-outline: transparent;'
    ].join('\n');

    var KKT_LIST_CSS = KKT_DAY_LIST_CSS + '\n\n' + window.scopeRegionCss('html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"]', KKT_NIGHT_LIST_CSS);
    var KKT_CHAT_CSS = KKT_DAY_CHAT_CSS + '\n\n' + window.scopeRegionCss('html[data-theme="dark"] #page-chat[data-skin="chat-page"]', KKT_NIGHT_CHAT_CSS);

    // POP：白底黑白极简，微信四屏 + 聊天页 + 字卡 App 一起换
    var POP_DAY_LIST_CSS = [
      '--wechat-bg-bar: #ffffff;',
      '--wechat-bg-chat: #ffffff;',
      '--sys-bg-primary: #ffffff;',
      '--sys-bg-secondary: #ffffff;',
      '--sys-bg-bar: #ffffff;',
      '--sys-separator: rgba(10,10,12,.08);',
      '--bg-base: #ffffff;',
      '--bg-surface: #ffffff;',
      '--bg-elevated: #f6f6f8;',
      '--bg-elevated-solid: #ececf0;',
      '--color-text-primary: #0a0a0c;',
      '--color-text-secondary: #8e8e93;',
      '--text-primary: #0a0a0c;',
      '--text-secondary: #8e8e93;',
      '--text-muted: #a6a6ad;',
      '--border-default: rgba(10,10,12,.08);',
      '--color-border-subtle: rgba(10,10,12,.06);',
      '--accent-primary: #0a0a0c;',
      '--accent-soft: rgba(10,10,12,.06);',
      '',
      '.wechat-main-header { background: #ffffff !important; border-bottom: .5px solid rgba(10,10,12,.08); }',
      '.wechat-main-title { color: #0a0a0c; font-weight: 700; letter-spacing: .2px; }',
      '.wechat-header-star-btn, .wechat-header-icon-btn { color: #0a0a0c; }',
      '.wechat-search-wrap { background: #ffffff; }',
      '.wechat-search-bar { background: #f3f3f5; border-color: transparent; box-shadow: none; }',
      '.wechat-search-input { color: #0a0a0c; }',
      '.wechat-chat-item { background: #ffffff; border-bottom-color: rgba(10,10,12,.07); }',
      '.wechat-chat-item:active { background: #f6f6f8; }',
      '.wechat-item-avatar { border-color: rgba(10,10,12,.08); }',
      '.wechat-online-badge { background: #0a0a0c; border-color: #ffffff; }',
      '.wechat-item-name { color: #0a0a0c; }',
      '.wechat-item-time { color: #a6a6ad; }',
      '.wechat-item-lastmsg { color: #8e8e93; }',
      '.wechat-bottom-tabbar { background: #ffffff !important; border-top-color: rgba(10,10,12,.08) !important; }',
      '.wechat-tab-btn { color: #a6a6ad !important; }',
      '.wechat-tab-btn.active, .wechat-tab-btn.active svg { color: #0a0a0c !important; fill: #0a0a0c !important; stroke: #0a0a0c !important; }',
      '.wechat-status-motto-banner > div:last-child { background: rgba(10,10,12,.06) !important; border-color: rgba(10,10,12,.14) !important; color: #0a0a0c !important; }',
      '.wechat-status-motto-banner .motto-cube-icon { color: #0a0a0c !important; }',
      '.tab-badge { background: #0a0a0c; color: #ffffff; border-color: #ffffff; }',
      '.wx-graph-entry, .contact-card-item, .discover-item, .me-menu-item { background: #ffffff; border-color: rgba(10,10,12,.07); }',
      '.discover-item:active, .me-menu-item:active { background: #f6f6f8; }',
      '.contacts-category-header { color: #a6a6ad; }'
    ].join('\n');

    // POP 夜间：布局与日间共用，只换颜色；跟随全局 data-theme 即时切换
    var POP_DARK_LIST_CSS = [
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] {',
      '  --wechat-bg-bar: #111116;',
      '  --wechat-bg-chat: #101014;',
      '  --sys-bg-primary: #101014;',
      '  --sys-bg-secondary: #17171b;',
      '  --sys-bg-bar: #111116;',
      '  --sys-separator: rgba(255,255,255,.08);',
      '  --bg-base: #101014;',
      '  --bg-surface: #17171b;',
      '  --bg-elevated: #1e1e24;',
      '  --bg-elevated-solid: #24242b;',
      '  --color-text-primary: #f4f4f7;',
      '  --color-text-secondary: #8b8b92;',
      '  --text-primary: #f4f4f7;',
      '  --text-secondary: #8b8b92;',
      '  --text-muted: #6c6c74;',
      '  --border-default: rgba(255,255,255,.08);',
      '  --color-border-subtle: rgba(255,255,255,.06);',
      '  --accent-primary: #f4f4f7;',
      '  --accent-soft: rgba(255,255,255,.08);',
      '}',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-main-header { background: #111116 !important; border-bottom-color: rgba(255,255,255,.07) !important; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-main-title { color: #f4f4f7; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-header-star-btn,',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-header-icon-btn { color: #f4f4f7; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-search-wrap { background: #111116; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-search-bar { background: #1b1b20; border-color: transparent; box-shadow: none; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-search-input { color: #f4f4f7; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-chat-item { background: #101014 !important; border-bottom-color: rgba(255,255,255,.07) !important; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-chat-item:active { background: #17171b !important; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-item-avatar { border-color: rgba(255,255,255,.12); }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-online-badge { background: #f4f4f7; border-color: #101014; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-item-name { color: #f4f4f7; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-item-time { color: #6f6f77; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-item-lastmsg { color: #8b8b92; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-bottom-tabbar { background: #111116 !important; border-top-color: rgba(255,255,255,.08) !important; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-tab-btn { color: #6e6e76 !important; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-tab-btn.active,',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-tab-btn.active svg { color: #f4f4f7 !important; fill: #f4f4f7 !important; stroke: #f4f4f7 !important; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-status-motto-banner > div:last-child { background: rgba(255,255,255,.08) !important; border-color: rgba(255,255,255,.16) !important; color: #f4f4f7 !important; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wechat-status-motto-banner .motto-cube-icon { color: #f4f4f7 !important; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .tab-badge { background: #f4f4f7; color: #101014; border-color: #111116; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .wx-graph-entry,',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .contact-card-item,',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .discover-item,',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .me-menu-item { background: #17171b; border-color: rgba(255,255,255,.08); }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .discover-item:active,',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .me-menu-item:active { background: #1f1f25 !important; }',
      'html[data-theme="dark"] #page-wechat-main[data-skin="chat-list"] .contacts-category-header { color: #6f6f77; }'
    ].join('\n');

    var POP_DAY_CHAT_CSS = [
      '--wechat-bg-chat: #ffffff;',
      '--wechat-bg-bar: #ffffff;',
      '--wechat-bg-input: #ffffff;',
      '--chat-drawer-bg: #ffffff;',
      '--bubble-bot: #f1f1f4;',
      '--bubble-bot-text: #0a0a0c;',
      '--bubble-user: #0a0a0c;',
      '--bubble-user-text: #ffffff;',
      '--bg-base: #ffffff;',
      '--bg-surface: #ffffff;',
      '--bg-elevated: #f6f6f8;',
      '--bg-elevated-solid: #ececf0;',
      '--color-text-primary: #0a0a0c;',
      '--color-text-secondary: #8e8e93;',
      '--text-primary: #0a0a0c;',
      '--text-secondary: #8e8e93;',
      '--text-muted: #a6a6ad;',
      '--border-default: rgba(10,10,12,.08);',
      '--color-border-subtle: rgba(10,10,12,.06);',
      '--accent-primary: #0a0a0c;',
      '--accent-soft: rgba(10,10,12,.06);',
      '--chat-bubble-radius: 24px;',
      '--chat-bubble-tail: 24px;',
      '--chat-bubble-pad-y: 9px;',
      '--chat-bubble-pad-x: 15px;',
      '--chat-bubble-border: 0px;',
      '--chat-bubble-shadow: none;',
      '--chat-bubble-outline: transparent;',
      '',
      '.wechat-header { background: #ffffff !important; border-bottom: .5px solid #e6e6ea !important; box-shadow: none !important; align-items: center !important; }',
      '.wechat-header .wechat-title-wrap { top: calc(50% + 8px) !important; }',
      '.wechat-header .wechat-title { color: #0a0a0c !important; font-size: 18px; font-weight: 700; letter-spacing: .1px; }',
      '.wechat-header .wechat-sub-hint { display: block !important; margin-top: 1px !important; color: #96969c !important; font-size: 10.5px !important; font-weight: 400 !important; text-align: center !important; white-space: nowrap !important; }',
      '.wechat-header .wechat-sub-hint #sync-dot-status { display: none !important; }',
      '.wechat-header > .wechat-back-btn:first-child { background: transparent !important; border: 0 !important; box-shadow: none !important; color: #0a0a0c !important; font-size: 0 !important; padding: 0 8px !important; }',
      '.wechat-header > .wechat-back-btn:first-child::before { content: "‹ 聊天"; display: inline-block; font-size: 16px; font-weight: 600; letter-spacing: .2px; }',
      '.wechat-header .chat-header-actions .wechat-back-btn { width: 36px; height: 36px; padding: 0 !important; border-radius: 50% !important; border: 1px solid rgba(10,10,12,.12) !important; background-color: #e9e9ee !important; background-image: var(--chat-head-avatar, radial-gradient(circle at 32% 26%, #d9d9df, #9d9da5)); background-size: cover; background-position: center; color: transparent !important; font-size: 0 !important; box-shadow: none !important; }',
      '.wechat-chat-screen { background: #ffffff !important; }',
      '.chat-wallpaper-layer, .chat-wallpaper-dim { display: none !important; }',
      '.wechat-messages-wrap { padding: 12px 16px 14px !important; }',
      '.msg-group { gap: 0 !important; margin-bottom: 8px !important; }',
      '.msg-avatar-box, .msg-avatar { display: none !important; }',
      '.msg-content-col { flex: 0 1 auto !important; width: fit-content !important; max-width: 100% !important; position: relative !important; }',
      '.msg-group.bot .msg-bubble-wechat, .msg-group.user .msg-bubble-wechat { border: 0 !important; border-radius: 24px !important; box-shadow: none !important; padding: calc(9px * var(--chat-ui-scale, 0.88)) calc(58px * var(--chat-ui-scale, 0.88)) calc(9px * var(--chat-ui-scale, 0.88)) calc(15px * var(--chat-ui-scale, 0.88)) !important; font-size: calc(var(--chat-font-size, 15px) * var(--chat-ui-scale, 0.88)) !important; line-height: 1.45 !important; letter-spacing: .1px; position: relative; }',
      '.msg-group.bot .msg-bubble-wechat { background: #f1f1f4 !important; color: #0a0a0c !important; }',
      '.msg-group.user .msg-bubble-wechat { background: #0a0a0c !important; color: #ffffff !important; }',
      '.msg-group.bot .msg-bubble-wechat::after { content: ""; position: absolute; left: -6px; bottom: 6px; width: 11px; height: 12px; background: #f1f1f4; clip-path: polygon(100% 0, 100% 100%, 0 100%); }',
      '.msg-group.user .msg-bubble-wechat::after { content: ""; position: absolute; right: -6px; bottom: 6px; width: 11px; height: 12px; background: #0a0a0c; clip-path: polygon(0 0, 0 100%, 100% 100%); }',
      '.msg-time-hint, .msg-time-subtle { display: block !important; position: absolute !important; right: 15px !important; bottom: 10px !important; margin: 0 !important; padding: 0 !important; font-size: 10.5px !important; line-height: 1 !important; letter-spacing: 0 !important; opacity: .9 !important; color: #7b7b82 !important; z-index: 2; pointer-events: none; }',
      '.msg-group.user .msg-time-hint { color: #c3c3c9 !important; }',
      '.wechat-quote-bar { background: #f1f1f4 !important; border: 0 !important; border-left: 3px solid #0a0a0c !important; border-radius: 12px !important; padding: 7px 10px !important; margin-top: 6px !important; color: #5f5f66 !important; }',
      '.wechat-quote-bar .quote-sender-tag { color: #0a0a0c !important; }',
      '.wechat-quote-bar .quote-text-snip { color: #606068 !important; }',
      '.msg-group.user .wechat-quote-bar { background: #1a1a1d !important; border-left-color: #ffffff !important; }',
      '.msg-group.user .wechat-quote-bar .quote-sender-tag { color: #ffffff !important; }',
      '.msg-group.user .wechat-quote-bar .quote-text-snip { color: #c7c7cc !important; }',
      '.msg-pic-bubble { border-radius: 20px !important; border: 0 !important; box-shadow: none !important; overflow: hidden !important; }',
      '.wechat-input-bar-v2 { background: #ffffff !important; border-top: .5px solid #ececf0 !important; padding: 9px 12px calc(9px + env(safe-area-inset-bottom, 0px)) !important; gap: 8px !important; }',
      '.chat-circle-btn { width: 32px !important; height: 32px !important; border-radius: 50% !important; border: 1.2px solid #aeaeb5 !important; background: transparent !important; color: #8e8e93 !important; box-shadow: none !important; }',
      '.chat-pill-input-box { position: relative !important; overflow: visible !important; margin-right: 38px !important; background: #ffffff !important; border: 1px solid #dedee3 !important; border-radius: 24px !important; box-shadow: none !important; min-height: 36px !important; }',
      '.chat-pill-input-box::before { content: "输入消息"; position: absolute; left: 16px; top: 50%; transform: translateY(-50%); font-size: 14px; color: #b4b4ba; pointer-events: none; }',
      '.chat-pill-input-box:has(.chat-capsule-textarea:not(:placeholder-shown))::before { display: none; }',
      '.chat-capsule-textarea { color: #0a0a0c !important; caret-color: #0a0a0c !important; }',
      '.chat-capsule-textarea::placeholder { color: transparent !important; }',
      '.wechat-inline-mic { color: #8e8e93 !important; position: absolute !important; right: -36px !important; top: 50% !important; transform: translateY(-50%) !important; }',
      '.wechat-inline-emoji { display: flex !important; color: #8e8e93 !important; margin-left: auto !important; margin-right: 2px !important; }',
      '.wechat-emoji-outside, .wechat-generate-key { display: none !important; }',
      '.wechat-send-text-btn { background: #0a0a0c !important; color: #ffffff !important; border-radius: 18px !important; }'
    ].join('\n');

    // POP 夜间聊天页：同一副骨架，黑底灰气泡、白字、胶囊输入
    var POP_DARK_CHAT_CSS = [
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] {',
      '  --wechat-bg-chat: #101014;',
      '  --wechat-bg-bar: #17171b;',
      '  --wechat-bg-input: #111116;',
      '  --chat-drawer-bg: #17171b;',
      '  --bubble-bot: #1d1d22;',
      '  --bubble-bot-text: #f4f4f7;',
      '  --bubble-user: #2b2b31;',
      '  --bubble-user-text: #ffffff;',
      '  --bg-base: #101014;',
      '  --bg-surface: #17171b;',
      '  --bg-elevated: #1e1e24;',
      '  --bg-elevated-solid: #24242b;',
      '  --color-text-primary: #f4f4f7;',
      '  --color-text-secondary: #8b8b92;',
      '  --text-primary: #f4f4f7;',
      '  --text-secondary: #8b8b92;',
      '  --text-muted: #6c6c74;',
      '  --border-default: rgba(255,255,255,.08);',
      '  --color-border-subtle: rgba(255,255,255,.06);',
      '  --accent-primary: #f4f4f7;',
      '  --accent-soft: rgba(255,255,255,.08);',
      '  --chat-bubble-outline: transparent;',
      '}',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-header { background: #17171b !important; border-bottom-color: rgba(255,255,255,.07) !important; box-shadow: none !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-header .wechat-title { color: #f4f4f7 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-header .wechat-sub-hint { color: #7b7b83 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-header > .wechat-back-btn:first-child { color: #9a9a9f !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-header .chat-header-actions .wechat-back-btn { border-color: rgba(255,255,255,.14) !important; background-color: #2a2a30 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-chat-screen { background: #101014 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-messages-wrap { background: #101014; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.bot .msg-bubble-wechat { background: #1d1d22 !important; color: #f4f4f7 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.user .msg-bubble-wechat { background: #2b2b31 !important; color: #ffffff !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.bot .msg-bubble-wechat::after { background: #1d1d22; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.user .msg-bubble-wechat::after { background: #2b2b31; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-time-hint,',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-time-subtle { color: #77777f !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.user .msg-time-hint { color: #a9a9b2 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-quote-bar { background: #26262c !important; border-left-color: #f4f4f7 !important; color: #a9a9b1 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-quote-bar .quote-sender-tag { color: #f4f4f7 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-quote-bar .quote-text-snip { color: #a9a9b1 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.user .wechat-quote-bar { background: #35353c !important; border-left-color: #ffffff !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.user .wechat-quote-bar .quote-sender-tag { color: #ffffff !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.user .wechat-quote-bar .quote-text-snip { color: #d2d2d7 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-input-bar-v2 { background: #111116 !important; border-top-color: rgba(255,255,255,.07) !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .chat-circle-btn { border-color: #55555e !important; color: #9a9aa2 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .chat-pill-input-box { background: #1b1b20 !important; border-color: rgba(255,255,255,.12) !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .chat-pill-input-box::before { color: #5f5f66; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .chat-capsule-textarea { color: #f4f4f7 !important; caret-color: #f4f4f7 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-inline-mic,',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-inline-emoji { color: #9a9aa2 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-send-text-btn { background: #f4f4f7 !important; color: #101014 !important; }'
    ].join('\n');

    // 一套 POP = 一套布局 + 日/夜两份颜色，主题切到 dark 时由 CSS 自己换
    var POP_LIST_CSS = POP_DAY_LIST_CSS + '\n\n' + POP_DARK_LIST_CSS;
    var POP_CHAT_CSS = POP_DAY_CHAT_CSS + '\n\n' + POP_DARK_CHAT_CSS;

    // GPT：复刻 ChatGPT 的聊天观感，但标题仍是角色名、头像仍走角色头像。
    // 列表沿用 POP 的白底/黑底极简骨架；聊天页单独写，好让角色回复真正“无气泡”。
    var GPT_CHAT_CSS = [
      '--wechat-bg-chat: #ffffff;',
      '--wechat-bg-bar: #ffffff;',
      '--wechat-bg-input: #ffffff;',
      '--chat-drawer-bg: #ffffff;',
      '--bubble-bot: transparent;',
      '--bubble-bot-text: #0d0d0d;',
      '--bubble-user: #ececf1;',
      '--bubble-user-text: #0d0d0d;',
      '--bg-base: #ffffff;',
      '--bg-surface: #ffffff;',
      '--bg-elevated: #f4f4f5;',
      '--bg-elevated-solid: #ececf1;',
      '--color-text-primary: #0d0d0d;',
      '--color-text-secondary: #6e6e80;',
      '--text-primary: #0d0d0d;',
      '--text-secondary: #6e6e80;',
      '--text-muted: #8e8e93;',
      '--border-default: rgba(13,13,13,.08);',
      '--color-border-subtle: rgba(13,13,13,.06);',
      '--accent-primary: #0d0d0d;',
      '--accent-soft: rgba(13,13,13,.06);',
      '--chat-bubble-radius: 18px;',
      '--chat-bubble-tail: 18px;',
      '--chat-bubble-pad-y: 9px;',
      '--chat-bubble-pad-x: 14px;',
      '--chat-bubble-border: 0px;',
      '--chat-bubble-shadow: none;',
      '--chat-bubble-outline: transparent;',
      '--gpt-bg: #ffffff;',
      '--gpt-ink: #0d0d0d;',
      '--gpt-muted: #6e6e80;',
      '--gpt-hairline: rgba(13,13,13,.08);',
      '--gpt-user: #ececf1;',
      '--gpt-input: #f4f4f5;',
      '--gpt-input-line: #e3e3e6;',
      '--gpt-accent: #0d0d0d;',
      '--gpt-accent-ink: #ffffff;',
      '',
      '/* 顶栏：白底、无阴影，标题居中，角色名照旧 */',
      '.wechat-header { height: 56px !important; padding: 0 12px !important; background: var(--gpt-bg) !important; border-bottom: .5px solid var(--gpt-hairline) !important; box-shadow: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }',
      '.wechat-header .wechat-title { color: var(--gpt-ink) !important; font-size: 17px !important; font-weight: 700 !important; letter-spacing: 0 !important; }',
      '.wechat-header .wechat-sub-hint { display: none !important; }',
      '.wechat-header > .wechat-back-btn:first-child { color: var(--gpt-ink) !important; font-size: 23px !important; font-weight: 400 !important; background: transparent !important; border: 0 !important; box-shadow: none !important; padding: 2px 6px !important; }',
      '.wechat-header .chat-header-actions .wechat-back-btn { color: var(--gpt-muted) !important; font-size: 18px !important; background: transparent !important; border: 0 !important; box-shadow: none !important; padding: 2px 6px !important; }',
      '',
      '/* 聊天底：纯白/纯灰，不要壁纸与纹理 */',
      '.wechat-chat-screen, .wechat-messages-wrap { background: var(--gpt-bg) !important; background-image: none !important; }',
      '.chat-wallpaper-layer, .chat-wallpaper-dim { display: none !important; }',
      '.wechat-messages-wrap { padding: 14px 16px 26px !important; }',
      '',
      '/* 消息：角色像正文一样铺开，用户是浅灰胶囊 */',
      '.msg-group { gap: 8px !important; margin-bottom: 15px !important; align-items: flex-start !important; }',
      '.msg-group.msg-continuation { margin-bottom: 6px !important; }',
      '.msg-avatar, .msg-avatar-box { border-radius: 50% !important; overflow: visible !important; background: transparent !important; border: 0 !important; box-shadow: none !important; }',
      '.msg-avatar { object-fit: cover !important; }',
      '.msg-group.bot .msg-content-col { width: calc(100% - 42px) !important; max-width: calc(100% - 42px) !important; flex: 1 1 auto !important; }',
      '.msg-group.bot .msg-bubble-wrap { width: 100% !important; max-width: 100% !important; }',
      '.msg-bubble-wechat { max-width: 100% !important; font-size: calc(var(--chat-font-size, 15px) * 1.02) !important; line-height: 1.6 !important; letter-spacing: 0 !important; }',
      '.msg-group.bot .msg-bubble-wechat:not(.msg-voice-bubble) { display: block !important; align-self: stretch !important; background: transparent !important; color: var(--gpt-ink) !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; padding: 0 !important; width: auto !important; max-width: 100% !important; }',
      '.msg-group.bot .msg-bubble-wechat:not(.msg-voice-bubble)::after { display: none !important; }',
      '.msg-group.user .msg-bubble-wechat:not(.msg-voice-bubble) { background: var(--gpt-user) !important; color: var(--gpt-ink) !important; border: 0 !important; border-radius: 18px !important; box-shadow: none !important; padding: calc(9px * var(--chat-ui-scale, .88)) calc(14px * var(--chat-ui-scale, .88)) !important; max-width: min(300px, 78vw) !important; }',
      '.msg-group.user .msg-content-col { align-items: flex-end !important; }',
      '.msg-voice-bubble { background: var(--gpt-input) !important; color: var(--gpt-ink) !important; border: 1px solid var(--gpt-input-line) !important; border-radius: 14px !important; }',
      '.msg-pic-bubble { border: 0 !important; border-radius: 14px !important; box-shadow: none !important; overflow: hidden !important; }',
      '.msg-time-hint { display: none !important; }',
      '',
      '/* 引用条 */',
      '.wechat-quote-bar { background: var(--gpt-input) !important; border: 1px solid var(--gpt-input-line) !important; border-left: 3px solid var(--gpt-ink) !important; border-radius: 12px !important; color: var(--gpt-muted) !important; }',
      '.wechat-quote-bar .quote-sender-tag { color: var(--gpt-ink) !important; }',
      '.wechat-quote-bar .quote-text-snip { color: var(--gpt-muted) !important; }',
      '',
      '/* 输入：一枚浅灰胶囊，右侧黑圆钮，保留原有的麦克风/表情/生成/发送 */',
      '.wechat-input-bar-v2 { background: var(--gpt-bg) !important; border-top: .5px solid var(--gpt-hairline) !important; padding: 8px 12px calc(8px + env(safe-area-inset-bottom, 0px)) !important; gap: 7px !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }',
      '.chat-pill-input-box { position: relative !important; min-height: 42px !important; padding: 4px 8px 4px 16px !important; background: var(--gpt-input) !important; border: 1px solid var(--gpt-input-line) !important; border-radius: 24px !important; box-shadow: none !important; }',
      '.chat-pill-input-box::before { content: "输入消息"; position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: var(--gpt-muted); font-size: 14px; line-height: 1; pointer-events: none; z-index: 0; }',
      '.chat-pill-input-box:has(.chat-capsule-textarea:not(:placeholder-shown))::before { opacity: 0 !important; }',
      '.chat-capsule-textarea { position: relative; z-index: 1; color: var(--gpt-ink) !important; caret-color: var(--gpt-ink) !important; font-size: 14.5px !important; line-height: 20px !important; }',
      '.chat-capsule-textarea::placeholder { color: transparent !important; }',
      '.chat-circle-btn { width: 30px !important; height: 30px !important; border-radius: 50% !important; background: transparent !important; border: 0 !important; box-shadow: none !important; color: var(--gpt-muted) !important; }',
      '.wechat-plus-toggle { color: var(--gpt-ink) !important; width: 28px !important; height: 28px !important; }',
      '.wechat-inline-mic { color: var(--gpt-muted) !important; width: 26px !important; height: 26px !important; flex: 0 0 26px !important; }',
      '.wechat-inline-emoji { display: flex !important; color: var(--gpt-muted) !important; width: 26px !important; height: 26px !important; flex: 0 0 26px !important; }',
      '.wechat-emoji-outside { display: none !important; }',
      '.wechat-generate-key { width: 32px !important; height: 32px !important; border: 0 !important; border-radius: 50% !important; background: var(--gpt-accent) !important; color: var(--gpt-accent-ink) !important; box-shadow: none !important; }',
      '.wechat-generate-key svg { width: 16px !important; height: 16px !important; }',
      '.wechat-bar-action-slot { width: 36px !important; flex: 0 0 36px !important; }',
      '.wechat-send-text-btn { position: relative !important; width: 36px !important; flex: 0 0 36px !important; height: 36px !important; padding: 0 !important; overflow: hidden !important; border-radius: 50% !important; background: var(--gpt-accent) !important; color: transparent !important; font-size: 0 !important; font-weight: 600 !important; }',
      '.wechat-send-text-btn::before { content: "" !important; position: absolute !important; left: 50% !important; top: 50% !important; width: 2px !important; height: 12px !important; margin-left: -1px !important; margin-top: -5px !important; background: var(--gpt-accent-ink) !important; border-radius: 1px !important; }',
      '.wechat-send-text-btn::after { content: "" !important; position: absolute !important; left: 50% !important; top: 50% !important; width: 9px !important; height: 9px !important; margin-left: -4.5px !important; margin-top: -8px !important; border-top: 2px solid var(--gpt-accent-ink) !important; border-left: 2px solid var(--gpt-accent-ink) !important; transform: rotate(45deg) !important; transform-origin: center !important; }',
      '.chat-stop-circle { width: 32px !important; height: 32px !important; border-radius: 50% !important; background: var(--gpt-accent) !important; color: var(--gpt-accent-ink) !important; border: 0 !important; }',
      '',
      '/* 抽屉跟着白/灰走 */',
      '.plus-action-drawer-v3, .chat-quote-bar, .chat-multi-bar { background: var(--gpt-bg) !important; border-color: var(--gpt-hairline) !important; }',
      '.plus-action-drawer-v3 { color: var(--gpt-ink) !important; }',
      '',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] {',
      '  --wechat-bg-chat: #212121;',
      '  --wechat-bg-bar: #212121;',
      '  --wechat-bg-input: #212121;',
      '  --chat-drawer-bg: #2a2a2a;',
      '  --bubble-bot: transparent;',
      '  --bubble-bot-text: #ececec;',
      '  --bubble-user: #303030;',
      '  --bubble-user-text: #ececec;',
      '  --bg-base: #212121;',
      '  --bg-surface: #212121;',
      '  --bg-elevated: #2a2a2a;',
      '  --bg-elevated-solid: #303030;',
      '  --color-text-primary: #ececec;',
      '  --color-text-secondary: #a2a2a2;',
      '  --text-primary: #ececec;',
      '  --text-secondary: #a2a2a2;',
      '  --text-muted: #8e8e93;',
      '  --border-default: rgba(255,255,255,.10);',
      '  --color-border-subtle: rgba(255,255,255,.08);',
      '  --accent-primary: #ececec;',
      '  --accent-soft: rgba(255,255,255,.08);',
      '  --chat-bubble-outline: transparent;',
      '  --gpt-bg: #212121;',
      '  --gpt-ink: #ececec;',
      '  --gpt-muted: #a2a2a2;',
      '  --gpt-hairline: rgba(255,255,255,.10);',
      '  --gpt-user: #303030;',
      '  --gpt-input: #303030;',
      '  --gpt-input-line: #424242;',
      '  --gpt-accent: #ececec;',
      '  --gpt-accent-ink: #212121;',
      '}'
    ].join('\n');

    var CLAUDE_CHAT_CSS = [
      '--wechat-bg-chat: #faf7f0;',
      '--wechat-bg-bar: #faf7f0;',
      '--wechat-bg-input: #faf7f0;',
      '--chat-drawer-bg: #f5f0e7;',
      '--bubble-bot: #efe9df;',
      '--bubble-bot-text: #2c2723;',
      '--bubble-user: #e7ded2;',
      '--bubble-user-text: #2c2723;',
      '--bg-base: #faf7f0;',
      '--bg-surface: #faf7f0;',
      '--bg-elevated: #f3ede3;',
      '--bg-elevated-solid: #efe8dd;',
      '--color-text-primary: #2c2723;',
      '--color-text-secondary: #857c71;',
      '--text-primary: #2c2723;',
      '--text-secondary: #857c71;',
      '--text-muted: #9a9084;',
      '--border-default: rgba(44,39,35,.10);',
      '--color-border-subtle: rgba(44,39,35,.08);',
      '--accent-primary: #2c2723;',
      '--accent-soft: rgba(44,39,35,.06);',
      '--chat-bubble-radius: 17px;',
      '--chat-bubble-tail: 17px;',
      '--chat-bubble-pad-y: 9px;',
      '--chat-bubble-pad-x: 13px;',
      '--chat-bubble-border: 0px;',
      '--chat-bubble-shadow: none;',
      '--chat-bubble-outline: transparent;',
      '--claude-bg: #faf7f0;',
      '--claude-ink: #2c2723;',
      '--claude-muted: #857c71;',
      '--claude-hairline: rgba(44,39,35,.10);',
      '--claude-bot: #efe9df;',
      '--claude-user: #e7ded2;',
      '--claude-input: #f1ebe1;',
      '--claude-input-line: rgba(44,39,35,.12);',
      '--claude-accent: #2c2723;',
      '--claude-accent-ink: #fbf8f2;',
      '--mood-bubble-bg: #fffdf8;',
      '--mood-bubble-ink: #2c2723;',
      '--mood-bubble-line: rgba(44,39,35,.20);',
      '--mood-bubble-shadow: rgba(44,39,35,.10);',
      '--mood-crab: #d87758;',
      '',
      '.wechat-header { height: 56px !important; padding: 0 12px !important; background: var(--claude-bg) !important; border-bottom: 0 !important; box-shadow: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }',
      '.wechat-header .wechat-title { color: var(--claude-ink) !important; font-size: 17px !important; font-weight: 600 !important; letter-spacing: .1px !important; }',
      '.wechat-header .wechat-sub-hint { display: none !important; }',
      '.wechat-header > .wechat-back-btn:first-child { color: var(--claude-ink) !important; font-size: 23px !important; font-weight: 400 !important; background: transparent !important; border: 0 !important; box-shadow: none !important; padding: 2px 6px !important; }',
      '.wechat-header .chat-header-actions .wechat-back-btn { color: var(--claude-muted) !important; font-size: 19px !important; background: transparent !important; border: 0 !important; box-shadow: none !important; padding: 2px 6px !important; }',
      '',
      '.wechat-chat-screen, .wechat-messages-wrap { background: var(--claude-bg) !important; background-image: none !important; }',
      '.chat-wallpaper-layer, .chat-wallpaper-dim { display: none !important; }',
      '.wechat-messages-wrap { padding: 12px 16px 26px !important; }',
      '',
      '.msg-group { gap: 8px !important; margin-bottom: 10px !important; align-items: flex-start !important; }',
      '.msg-group.msg-continuation { margin-bottom: 6px !important; }',
      '.msg-avatar, .msg-avatar-box { border-radius: 50% !important; overflow: hidden !important; background: transparent !important; border: 0 !important; box-shadow: none !important; }',
      '.msg-avatar { object-fit: cover !important; }',
      '.msg-group.bot .msg-content-col { flex: 0 1 auto !important; width: fit-content !important; max-width: calc(100% - 52px) !important; align-items: flex-start !important; }',
      '.msg-group.user .msg-content-col { flex: 0 1 auto !important; width: fit-content !important; max-width: calc(100% - 52px) !important; align-items: flex-end !important; }',
      '.msg-bubble-wrap { width: fit-content !important; max-width: 100% !important; }',
      '.msg-bubble-wechat { display: block !important; width: auto !important; max-width: 100% !important; font-size: calc(var(--chat-font-size, 15px) * 1.0) !important; line-height: 1.58 !important; letter-spacing: 0 !important; border-radius: 17px !important; padding: calc(9px * var(--chat-ui-scale, .88)) calc(13px * var(--chat-ui-scale, .88)) !important; border: 0 !important; box-shadow: none !important; }',
      '.msg-group.bot .msg-bubble-wechat:not(.msg-voice-bubble) { background: var(--claude-bot) !important; color: var(--claude-ink) !important; border-radius: 17px !important; }',
      '.msg-group.bot .msg-bubble-wechat:not(.msg-voice-bubble)::after { display: none !important; }',
      '.msg-group.user .msg-bubble-wechat:not(.msg-voice-bubble) { background: var(--claude-user) !important; color: var(--claude-ink) !important; border-radius: 17px !important; }',
      '.msg-group.user .msg-bubble-wechat:not(.msg-voice-bubble)::after { display: none !important; }',
      '.msg-voice-bubble { background: var(--claude-input) !important; color: var(--claude-ink) !important; border: 1px solid var(--claude-input-line) !important; border-radius: 15px !important; }',
      '.msg-pic-bubble { border: 0 !important; border-radius: 16px !important; box-shadow: none !important; overflow: hidden !important; }',
      '.msg-time-hint, .msg-time-subtle { display: none !important; }',
      '',
      '.wechat-quote-bar { background: var(--claude-input) !important; border: 1px solid var(--claude-input-line) !important; border-left: 3px solid var(--claude-ink) !important; border-radius: 12px !important; color: var(--claude-muted) !important; }',
      '.wechat-quote-bar .quote-sender-tag { color: var(--claude-ink) !important; }',
      '.wechat-quote-bar .quote-text-snip { color: var(--claude-muted) !important; }',
      '',
      '.wechat-input-bar-v2 { background: var(--claude-bg) !important; border-top: 0 !important; box-shadow: none !important; padding: 8px 12px calc(8px + env(safe-area-inset-bottom, 0px)) !important; gap: 8px !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }',
      '.chat-pill-input-box { position: relative !important; min-height: 46px !important; padding: 7px 8px 7px 16px !important; background: var(--claude-input) !important; border: 1px solid var(--claude-input-line) !important; border-radius: 23px !important; box-shadow: none !important; }',
      '.chat-pill-input-box::before { content: "Message..."; position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: var(--claude-muted); font-size: 14px; line-height: 1; letter-spacing: .1px; pointer-events: none; z-index: 0; }',
      '.chat-pill-input-box:has(.chat-capsule-textarea:not(:placeholder-shown))::before { opacity: 0 !important; }',
      '.chat-capsule-textarea { position: relative; z-index: 1; color: var(--claude-ink) !important; caret-color: var(--claude-ink) !important; font-size: 15px !important; line-height: 22px !important; }',
      '.chat-capsule-textarea::placeholder { color: transparent !important; }',
      '.chat-circle-btn { width: 30px !important; height: 30px !important; border-radius: 50% !important; background: transparent !important; border: 0 !important; box-shadow: none !important; color: var(--claude-muted) !important; }',
      '.wechat-plus-toggle { color: var(--claude-ink) !important; width: 28px !important; height: 28px !important; }',
      '.wechat-inline-mic { color: var(--claude-muted) !important; width: 26px !important; height: 26px !important; flex: 0 0 26px !important; }',
      '.wechat-inline-emoji { display: flex !important; color: var(--claude-muted) !important; width: 26px !important; height: 26px !important; flex: 0 0 26px !important; }',
      '.wechat-emoji-outside { display: none !important; }',
      '.wechat-generate-key { width: 34px !important; height: 34px !important; border: 0 !important; border-radius: 50% !important; background: var(--claude-accent) !important; color: var(--claude-accent-ink) !important; box-shadow: none !important; }',
      '.wechat-generate-key svg { width: 16px !important; height: 16px !important; }',
      '.wechat-bar-action-slot { width: 36px !important; flex: 0 0 36px !important; }',
      '.wechat-send-text-btn { position: relative !important; width: 36px !important; flex: 0 0 36px !important; height: 36px !important; padding: 0 !important; overflow: hidden !important; border-radius: 50% !important; background: var(--claude-accent) !important; color: transparent !important; font-size: 0 !important; font-weight: 600 !important; }',
      '.wechat-send-text-btn::before { content: "" !important; position: absolute !important; left: 50% !important; top: 50% !important; width: 2px !important; height: 12px !important; margin-left: -1px !important; margin-top: -5px !important; background: var(--claude-accent-ink) !important; border-radius: 1px !important; }',
      '.wechat-send-text-btn::after { content: "" !important; position: absolute !important; left: 50% !important; top: 50% !important; width: 9px !important; height: 9px !important; margin-left: -4.5px !important; margin-top: -8px !important; border-top: 2px solid var(--claude-accent-ink) !important; border-left: 2px solid var(--claude-accent-ink) !important; transform: rotate(45deg) !important; transform-origin: center !important; }',
      '.chat-stop-circle { width: 34px !important; height: 34px !important; border-radius: 50% !important; background: var(--claude-accent) !important; color: var(--claude-accent-ink) !important; border: 0 !important; }',
      '',
      '.plus-action-drawer-v3, .chat-quote-bar, .chat-multi-bar { background: var(--claude-bg) !important; border-color: var(--claude-hairline) !important; }',
      '.plus-action-drawer-v3 { color: var(--claude-ink) !important; }',
      '',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] {',
      '  --wechat-bg-chat: #1e1d1b;',
      '  --wechat-bg-bar: #1e1d1b;',
      '  --wechat-bg-input: #1e1d1b;',
      '  --chat-drawer-bg: #262421;',
      '  --bubble-bot: #2c2925;',
      '  --bubble-bot-text: #f0ebe3;',
      '  --bubble-user: #37332e;',
      '  --bubble-user-text: #f0ebe3;',
      '  --bg-base: #1e1d1b;',
      '  --bg-surface: #1e1d1b;',
      '  --bg-elevated: #262421;',
      '  --bg-elevated-solid: #2c2925;',
      '  --color-text-primary: #f0ebe3;',
      '  --color-text-secondary: #a79e92;',
      '  --text-primary: #f0ebe3;',
      '  --text-secondary: #a79e92;',
      '  --text-muted: #8f877c;',
      '  --border-default: rgba(255,255,255,.10);',
      '  --color-border-subtle: rgba(255,255,255,.08);',
      '  --accent-primary: #f0ebe3;',
      '  --accent-soft: rgba(255,255,255,.07);',
      '  --chat-bubble-outline: transparent;',
      '  --claude-bg: #1e1d1b;',
      '  --claude-ink: #f0ebe3;',
      '  --claude-muted: #a79e92;',
      '  --claude-hairline: rgba(255,255,255,.10);',
      '  --claude-bot: #2c2925;',
      '  --claude-user: #37332e;',
      '  --claude-input: #2a2724;',
      '  --claude-input-line: rgba(255,255,255,.12);',
      '  --claude-accent: #f0ebe3;',
      '  --claude-accent-ink: #1e1d1b;',
      '  --mood-bubble-bg: #35312c;',
      '  --mood-bubble-ink: #f0ebe3;',
      '  --mood-bubble-line: rgba(255,255,255,.20);',
      '  --mood-bubble-shadow: rgba(0,0,0,.36);',
      '  --mood-crab: #d87758;',
      '}',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-header { background: #1e1d1b !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-title { color: #f0ebe3 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.bot .msg-bubble-wechat:not(.msg-voice-bubble) { background: #2c2925 !important; color: #f0ebe3 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .msg-group.user .msg-bubble-wechat:not(.msg-voice-bubble) { background: #37332e !important; color: #f0ebe3 !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .chat-pill-input-box { background: #2a2724 !important; border-color: rgba(255,255,255,.12) !important; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .chat-pill-input-box::before { color: #8f877c; }',
      'html[data-theme="dark"] #page-chat[data-skin="chat-page"] .wechat-generate-key { background: #f0ebe3 !important; color: #1e1d1b !important; }'
    ].join('\n');

    function qqAvatarSrc() {
      var el = document.getElementById('wechat-me-avatar');
      var src = el ? (el.currentSrc || el.src || '') : '';
      return src || 'assets/avatar_momo.svg';
    }

    function removeQqSkinChrome() {
      var chat = document.getElementById('page-chat');
      if (chat) {
        chat.removeAttribute('data-qq-skin');
        chat.style.removeProperty('--qq-avatar');
      }
      var btn = document.getElementById('qq-skin-avatar');
      if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
    }

    function syncQqSkinChrome(active) {
      var pack = active ? getSkinPack(active) : null;
      var chrome = pack ? String(pack.chrome || '') : '';
      var chatQq = chrome === 'qq' || chrome === 'qq-all' || chrome === 'qq-chat';
      if (!pack || !chatQq) {
        removeQqSkinChrome();
        return;
      }
      var chat = document.getElementById('page-chat');
      if (!chat) return;
      chat.setAttribute('data-qq-skin', '1');
      var src = qqAvatarSrc();
      chat.style.setProperty('--qq-avatar', 'url("' + String(src).replace(/"/g, '%22') + '")');
    }

    function removeKktSkinChrome() {
      var chat = document.getElementById('page-chat');
      if (chat) {
        chat.removeAttribute('data-kkt-skin');
        chat.style.removeProperty('--kkt-name');
      }
    }

    function syncKktSkinChrome(active) {
      var pack = active ? getSkinPack(active) : null;
      var chrome = pack ? String(pack.chrome || '') : '';
      var chatKkt = chrome === 'kkt' || chrome === 'kkt-all' || chrome === 'kkt-chat';
      if (!pack || !chatKkt) {
        removeKktSkinChrome();
        return;
      }
      var chat = document.getElementById('page-chat');
      if (!chat) return;
      chat.setAttribute('data-kkt-skin', '1');

      var titleEl = chat.querySelector('.wechat-title');
      var title = titleEl ? String(titleEl.textContent || '').trim() : '';
      var dataBot = (window.appData && window.appData.botRemark) || '';
      var botName = (title && title !== '角色') ? title : (dataBot || '角色');
      botName = botName.replace(/["\\\n\r]/g, '').slice(0, 18) || '角色';
      chat.style.setProperty('--kkt-name', '"' + botName + '"');
    }

    var SHELL_SKIN_IDS = { 'wechat-shell': 1, 'qq-shell': 1, 'discord-shell': 1, 'ig-shell': 1 };
    var SHELL_TAB_LABELS = {
      'wechat-shell': { chats: '聊天', contacts: '通讯录', discover: '发现', me: '我' },
      'qq-shell': { chats: '消息', contacts: '列表', discover: '动态', me: '我' },
      'discord-shell': { chats: '消息', contacts: '通讯录', discover: '发现', me: '我' },
      'ig-shell': { chats: 'Chat', contacts: 'Contacts', discover: 'Discover', me: 'Me' }
    };
    var WECHAT_TAB_LABELS = { chats: '微信', contacts: '通讯录', discover: '发现', me: '我' };

    function currentShellSkinId() {
      var shell = '';
      try { shell = localStorage.getItem(SHELL_SKIN_KEY) || ''; } catch (e) {}
      if (SHELL_SKIN_IDS[shell]) return shell;
      // 兼容旧版：之前把外壳皮肤误存在聊天皮肤包里
      var legacy = '';
      try { legacy = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e2) {}
      return SHELL_SKIN_IDS[legacy] ? legacy : '';
    }

    function shellLabelsFor(id) {
      return SHELL_TAB_LABELS[id] || WECHAT_TAB_LABELS;
    }

    function setShellTabLabels(labelsById) {
      var labels = document.querySelectorAll('#page-wechat-main .wechat-tab-btn .tab-label, #page-moments .wechat-tab-btn .tab-label');
      for (var i = 0; i < labels.length; i++) {
        var btn = labels[i].closest ? labels[i].closest('.wechat-tab-btn') : null;
        var key = btn ? btn.getAttribute('data-wx-tab') : '';
        if (labelsById[key]) labels[i].textContent = labelsById[key];
      }
      var title = document.getElementById('wechat-main-title-text');
      var currentTab = document.body.getAttribute('data-wx-tab') || 'chats';
      if (title) title.textContent = labelsById[currentTab] || labelsById.chats || '';
    }

    var DISCORD_RAIL_ICONS = {
      chats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6.48 3 2 6.58 2 11c0 2.45 1.37 4.65 3.51 6.09-.23.95-.82 2.37-1.74 3.32-.22.23-.05.6.26.57 2.06-.23 3.84-.96 4.96-1.72.97.24 1.98.37 3.01.37 5.52 0 10-3.58 10-8s-4.48-8-10-8z"/></svg>',
      contacts: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>',
      discover: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm2.83 14.83L7 17l1.17-7.83L17 7l-2.17 9.83zM12 10.5c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5 1.5-.67 1.5-1.5-.67-1.5-1.5-1.5z"/></svg>',
      me: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>',
      home: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4.5 11.2 12 4.8l7.5 6.4"/><path d="M6.6 10.4v8.2h10.8v-8.2"/></svg>'
    };

    function ensureDiscordRail(page) {
      if (!page) return null;
      var rail = page.querySelector('.discord-shell-rail');
      if (rail) return rail;
      var aside = document.createElement('aside');
      aside.className = 'discord-shell-rail';
      aside.setAttribute('aria-label', '软件皮肤左栏');
      aside.innerHTML =
        '<button type="button" class="discord-rail-item" data-discord-tab="chats" title="信息" aria-label="信息" onclick="openWechatMain(\'chats\')">' +
          '<span class="discord-rail-frame discord-rail-frame--info" data-discord-slot="info">' + DISCORD_RAIL_ICONS.chats +
            '<span class="discord-rail-badge"></span>' +
          '</span>' +
        '</button>' +
        '<button type="button" class="discord-rail-item" data-discord-tab="contacts" title="通讯录" aria-label="通讯录" onclick="openWechatMain(\'contacts\')">' +
          '<span class="discord-rail-frame" data-discord-slot="contacts">' + DISCORD_RAIL_ICONS.contacts + '</span>' +
        '</button>' +
        '<button type="button" class="discord-rail-item" data-discord-tab="discover" title="发现" aria-label="发现" onclick="openMomentsPage()">' +
          '<span class="discord-rail-frame" data-discord-slot="discover">' + DISCORD_RAIL_ICONS.discover + '</span>' +
        '</button>' +
        '<button type="button" class="discord-rail-item" data-discord-tab="me" title="我" aria-label="我" onclick="openWechatMain(\'me\')">' +
          '<span class="discord-rail-frame" data-discord-slot="me">' + DISCORD_RAIL_ICONS.me + '</span>' +
        '</button>' +
        '<button type="button" class="discord-rail-home" title="回到桌面" aria-label="回到桌面" onclick="openPage(\'page-home\')">' +
          '<span class="discord-rail-home-frame">' + DISCORD_RAIL_ICONS.home + '</span>' +
          '<span class="discord-rail-home-label">桌面</span>' +
        '</button>';
      page.appendChild(aside);
      return aside;
    }

    function removeDiscordRails() {
      var rails = document.querySelectorAll('.discord-shell-rail');
      for (var i = 0; i < rails.length; i++) {
        if (rails[i].parentNode) rails[i].parentNode.removeChild(rails[i]);
      }
    }

    function syncDiscordRail() {
      var main = document.getElementById('page-wechat-main');
      var moments = document.getElementById('page-moments');
      var isDiscord = !!(main && main.getAttribute('data-shell-variant') === 'discord');
      var input = document.getElementById('wechat-search-input');
      var momentsTitle = moments ? moments.querySelector('.moments-header-title') : null;

      if (!isDiscord) {
        removeDiscordRails();
        if (input && input.dataset.discordPrevPlaceholder !== undefined) {
          input.placeholder = input.dataset.discordPrevPlaceholder;
          delete input.dataset.discordPrevPlaceholder;
        }
        if (momentsTitle && momentsTitle.dataset.discordPrevTitle !== undefined) {
          momentsTitle.textContent = momentsTitle.dataset.discordPrevTitle;
          delete momentsTitle.dataset.discordPrevTitle;
        }
        return;
      }

      ensureDiscordRail(main);
      ensureDiscordRail(moments);

      var activeTab = 'chats';
      if (moments && moments.classList.contains('active')) activeTab = 'discover';
      else activeTab = document.body.getAttribute('data-wx-tab') || 'chats';

      var items = document.querySelectorAll('.discord-shell-rail .discord-rail-item');
      for (var j = 0; j < items.length; j++) {
        var on = items[j].getAttribute('data-discord-tab') === activeTab;
        items[j].classList.toggle('active', on);
        items[j].setAttribute('aria-current', on ? 'page' : 'false');
      }

      if (input) {
        if (input.dataset.discordPrevPlaceholder === undefined) input.dataset.discordPrevPlaceholder = input.placeholder || '搜索';
        input.placeholder = '搜索聊天内容或联系人';
      }
      if (momentsTitle) {
        if (momentsTitle.dataset.discordPrevTitle === undefined) momentsTitle.dataset.discordPrevTitle = momentsTitle.textContent || '朋友圈';
        momentsTitle.textContent = '发现';
      }

      var sourceBadge = document.getElementById('chats-tab-badge');
      var railBadge = document.querySelector('.discord-shell-rail .discord-rail-badge');
      if (railBadge) {
        var show = !!(sourceBadge && sourceBadge.style.display !== 'none' && String(sourceBadge.textContent || '').trim());
        railBadge.textContent = show ? String(sourceBadge.textContent || '').trim() : '';
        railBadge.style.display = show ? 'block' : 'none';
      }
    }

    window.syncDiscordRail = syncDiscordRail;

    window.isIgShellActive = function() {
      return currentShellSkinId() === 'ig-shell';
    };

    function igStoreText(el, key) {
      if (!el) return;
      if (el.dataset[key] === undefined) el.dataset[key] = el.textContent || '';
    }

    function igRestoreText(el, key) {
      if (!el) return;
      if (el.dataset[key] !== undefined) {
        el.textContent = el.dataset[key];
        delete el.dataset[key];
      }
    }

    // IG 皮肤只做外壳层视觉效果；这里同步英文大标题、菜单文案、夜间开关和封面占位
    function syncIgShellChrome() {
      var on = currentShellSkinId() === 'ig-shell';
      var main = document.getElementById('page-wechat-main');
      var moments = document.getElementById('page-moments');
      var friend = document.getElementById('page-friend-profile');
      var pages = [main, moments, friend];
      for (var i = 0; i < pages.length; i++) {
        if (!pages[i]) continue;
        if (on) {
          pages[i].setAttribute('data-shell-skin', '1');
          pages[i].setAttribute('data-shell-variant', 'ig');
        } else if (pages[i].getAttribute('data-shell-variant') === 'ig') {
          pages[i].removeAttribute('data-shell-variant');
          pages[i].removeAttribute('data-shell-skin');
        }
      }

      var mainTitle = document.getElementById('wechat-main-title-text');
      if (mainTitle) {
        if (on) {
          mainTitle.dataset.igExitHome = '1';
          mainTitle.setAttribute('title', '返回手机桌面');
          mainTitle.setAttribute('role', 'button');
          mainTitle.setAttribute('tabindex', '0');
          mainTitle.onclick = function () {
            if (typeof window.openPage === 'function') window.openPage('page-home');
          };
          mainTitle.onkeydown = function (ev) {
            if (ev && (ev.key === 'Enter' || ev.key === ' ')) {
              ev.preventDefault();
              if (typeof window.openPage === 'function') window.openPage('page-home');
            }
          };
        } else if (mainTitle.dataset.igExitHome) {
          mainTitle.onclick = null;
          mainTitle.onkeydown = null;
          mainTitle.removeAttribute('role');
          mainTitle.removeAttribute('tabindex');
          mainTitle.removeAttribute('title');
          delete mainTitle.dataset.igExitHome;
        }
      }

      var labelMap = {
        '个人名片': '我的人设',
        '表情包库': '表情包管理',
        '收藏句子': '我的收藏',
        '手机外观与背景切换': '外观与背景',
        '设置 / 存储中心': '设置',
        '设置与存储': '设置'
      };
      var menuLabels = document.querySelectorAll('#page-wechat-main .me-menu-label');
      for (var m = 0; m < menuLabels.length; m++) {
        var el = menuLabels[m];
        if (on) {
          igStoreText(el, 'igPrevLabel');
          var orig = el.dataset.igPrevLabel || '';
          if (labelMap[orig]) el.textContent = labelMap[orig];
        } else {
          igRestoreText(el, 'igPrevLabel');
        }
      }

      var catHeaders = document.querySelectorAll('#page-wechat-main .contacts-category-header');
      for (var c = 0; c < catHeaders.length; c++) {
        var cat = catHeaders[c];
        if (on) {
          igStoreText(cat, 'igPrevLabel');
          var catText = cat.dataset.igPrevLabel || '';
          if (catText.indexOf('好友') >= 0 || catText.indexOf('角色') >= 0) cat.textContent = '未分组';
        } else {
          igRestoreText(cat, 'igPrevLabel');
        }
      }

      var momentsTitle = moments ? moments.querySelector('.moments-header-title') : null;
      if (momentsTitle) {
        if (on) {
          igStoreText(momentsTitle, 'igPrevTitle');
          momentsTitle.textContent = 'Discover';
        } else {
          igRestoreText(momentsTitle, 'igPrevTitle');
        }
      }

      var searchInput = document.getElementById('wechat-search-input');
      if (searchInput) {
        if (on) {
          igStoreText(searchInput, 'igPrevPlaceholder');
          var prevPh = searchInput.dataset.igPrevPlaceholder;
          if (prevPh !== undefined) searchInput.placeholder = '搜索';
        } else {
          if (searchInput.dataset.igPrevPlaceholder !== undefined) {
            searchInput.placeholder = searchInput.dataset.igPrevPlaceholder;
            delete searchInput.dataset.igPrevPlaceholder;
          }
        }
      }

      var coverBg = document.querySelector('#page-moments .moments-cover-bg');
      if (coverBg) {
        if (on) {
          var coverUrl = (window.appData && window.appData.momentsCover) || '';
          var isStockCover = coverUrl.indexOf('1518709268805') >= 0;
          coverBg.classList.toggle('ig-cover-empty', !coverUrl || isStockCover);
        } else {
          coverBg.classList.remove('ig-cover-empty');
        }
      }

      var nightToggle = document.querySelector('#ig-night-row .ig-night-toggle');
      if (nightToggle) {
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        nightToggle.classList.toggle('on', dark);
      }
      if (typeof window.igSyncMomentsProfile === 'function') window.igSyncMomentsProfile();
      if (typeof window.igSyncContactsFavorites === 'function') window.igSyncContactsFavorites();
    }

    window.syncIgShellChrome = syncIgShellChrome;

    window.igToggleNightMode = function() {
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (typeof window.setThemeMode === 'function') window.setThemeMode(dark ? 'light' : 'dark');
      else document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
      syncIgShellChrome();
    };

    function removeWechatShellChrome() {
      var main = document.getElementById('page-wechat-main');
      var moments = document.getElementById('page-moments');
      var friend = document.getElementById('page-friend-profile');
      if (main) {
        main.removeAttribute('data-shell-skin');
        main.removeAttribute('data-shell-variant');
      }
      if (moments) {
        moments.removeAttribute('data-shell-skin');
        moments.removeAttribute('data-shell-variant');
      }
      if (friend) {
        friend.removeAttribute('data-shell-skin');
        friend.removeAttribute('data-shell-variant');
      }
      setShellTabLabels(WECHAT_TAB_LABELS);
      syncDiscordRail();
      syncIgShellChrome();
      var active = '';
      try { active = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      if (active === 'qq' && typeof syncQqSkinChrome === 'function') syncQqSkinChrome(active);
    }

    function updateShellSkinUI() {
      var activeShell = currentShellSkinId();
      var cards = document.querySelectorAll('#shell-skin-card .sp-card[data-shell]');
      for (var i = 0; i < cards.length; i++) {
        cards[i].classList.toggle('active', (cards[i].getAttribute('data-shell') || '') === activeShell);
      }
      var cur = document.getElementById('shell-skin-current');
      if (cur) {
        if (activeShell === 'wechat-shell') cur.textContent = '当前：微信极简白 · 四页外壳 · 跟随深浅';
        else if (activeShell === 'qq-shell') cur.textContent = '当前：QQ 软件皮肤 · 消息 / 列表 / 动态 / 我';
        else if (activeShell === 'discord-shell') cur.textContent = '当前：Discord 软件皮肤 · 左栏信息 / 通讯录 / 发现 / 我';
        else if (activeShell === 'ig-shell') cur.textContent = '当前：IG 社交软件皮肤 · Chat / Contacts / Discover / Me';
        else cur.textContent = '当前：默认微信外壳';
        cur.style.color = activeShell ? 'var(--theme-accent)' : 'var(--color-text-secondary)';
      }
    }

    function syncWechatShellChrome() {
      var shellId = currentShellSkinId();
      var main = document.getElementById('page-wechat-main');
      var moments = document.getElementById('page-moments');
      var friend = document.getElementById('page-friend-profile');
      if (!shellId || !main) {
        removeWechatShellChrome();
        updateShellSkinUI();
        return;
      }
      main.setAttribute('data-shell-skin', '1');
      if (moments) moments.setAttribute('data-shell-skin', '1');
      if (friend) friend.setAttribute('data-shell-skin', '1');
      if (shellId === 'qq-shell') {
        main.setAttribute('data-shell-variant', 'qq');
        if (moments) moments.setAttribute('data-shell-variant', 'qq');
      } else if (shellId === 'discord-shell') {
        main.setAttribute('data-shell-variant', 'discord');
        if (moments) moments.setAttribute('data-shell-variant', 'discord');
      } else if (shellId === 'ig-shell') {
        main.setAttribute('data-shell-variant', 'ig');
        if (moments) moments.setAttribute('data-shell-variant', 'ig');
        if (friend) friend.setAttribute('data-shell-variant', 'ig');
      } else {
        main.removeAttribute('data-shell-variant');
        if (moments) moments.removeAttribute('data-shell-variant');
        if (friend) friend.removeAttribute('data-shell-variant');
      }
      setShellTabLabels(shellLabelsFor(shellId));
      syncDiscordRail();
      syncIgShellChrome();
      updateShellSkinUI();
    }

    window.applyShellSkin = function(id, silent) {
      var valid = SHELL_SKIN_IDS[id] ? id : '';
      try {
        if (valid) localStorage.setItem(SHELL_SKIN_KEY, valid);
        else localStorage.removeItem(SHELL_SKIN_KEY);
      } catch (e) {}
      syncWechatShellChrome();
      if (!silent && typeof showToast === 'function') {
        var toast = '已切回默认微信外壳：四页恢复原样，聊天皮肤包不受影响';
        if (valid === 'wechat-shell') toast = '已套用「微信极简白」：只换微信四页外壳，聊天页不动';
        else if (valid === 'qq-shell') toast = '已套用「QQ 软件皮肤」：底栏为消息、列表、动态、我，聊天页不动';
        else if (valid === 'discord-shell') toast = '已套用「Discord 软件皮肤」：底栏收进左栏，四格为信息、通讯录、发现、我';
        else if (valid === 'ig-shell') toast = '已套用「IG 社交软件皮肤」：四项变 Chat / Contacts / Discover / Me，聊天页不动';
        showToast(toast);
      }
    };

    var SKIN_PACKS = {
      'wechat': {
        id: 'wechat',
        label: '默认皮肤包',
        sub: '经典绿白 · 原生气泡',
        chrome: '',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': '@default' },
        look: { preset: 'plain', fontSize: 15, avatarSize: 40, avatarShape: 'circle', avatarMode: 'message', userBg: '', userText: '', botBg: '', botText: '' }
      },
      'wechat-1to1': {
        id: 'wechat-1to1',
        label: '微信 1:1',
        sub: '聊天页还原 · 浅深两套',
        chrome: '',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': '@default' },
        look: { preset: 'plain', fontSize: 15, avatarSize: 40, avatarShape: 'square', avatarMode: 'message', userBg: '', userText: '', botBg: '', botText: '' }
      },
      'messages-classic': {
        id: 'messages-classic',
        label: 'Messages 复古',
        sub: '暖棕拟物 · 只换聊天页 · 浅深两套',
        chrome: '',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': '@default' },
        look: { preset: 'plain', fontSize: 15, avatarSize: 40, avatarShape: 'circle', avatarMode: 'round', userBg: '', userText: '', botBg: '', botText: '' }
      },
      'messages-classic-blue': {
        id: 'messages-classic-blue',
        label: 'Messages 复古蓝',
        sub: '蓝灰拟物 · 只换聊天页 · 浅深两套',
        chrome: '',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': '@default' },
        look: { preset: 'plain', fontSize: 15, avatarSize: 40, avatarShape: 'circle', avatarMode: 'round', userBg: '', userText: '', botBg: '', botText: '' }
      },
      'qq': {
        id: 'qq',
        label: 'QQ',
        sub: '雾面玻璃 · 只换聊天页',
        chrome: 'qq',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': QQ_CHAT_CSS },
        look: { preset: 'qq', fontSize: 15, avatarSize: 36, avatarShape: 'circle', userBg: '', userText: '', botBg: '', botText: '' }
      },
      'kkt': {
        id: 'kkt',
        label: 'KKT 黄白',
        sub: 'Kakao 风 · 只换聊天页',
        chrome: 'kkt',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': KKT_CHAT_CSS },
        look: { preset: 'kkt', fontSize: 15, avatarSize: 44, avatarShape: 'circle', avatarMode: 'round', userBg: '', userText: '', botBg: '', botText: '' }
      },
      'pop': {
        id: 'pop',
        label: 'POP',
        sub: '黑白极简 · 只换聊天页',
        chrome: 'pop',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': POP_CHAT_CSS },
        look: { preset: 'pop', fontSize: 15, avatarSize: 40, avatarShape: 'circle', avatarMode: 'round', userBg: '', userText: '', botBg: '', botText: '' }
      },
      'sms-glass': {
        id: 'sms-glass',
        label: '短信 · 液态玻璃',
        sub: '雨窗玻璃 · 日夜自动',
        chrome: '',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': '@default' },
        look: { preset: 'sms', fontSize: 15, avatarSize: 40, avatarShape: 'circle', avatarMode: 'message', userBg: '', userText: '', botBg: '', botText: '' }
      },
      'gpt': {
        id: 'gpt',
        label: 'GPT',
        sub: '仿 ChatGPT · 只换聊天页 · 日夜自动',
        chrome: '',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': GPT_CHAT_CSS },
        look: { preset: 'plain', fontSize: 15, avatarSize: 34, avatarShape: 'circle', avatarMode: 'message', userBg: '', userText: '', botBg: '', botText: '' }
      },
      'claude': {
        id: 'claude',
        label: 'Claude',
        sub: '仿 Claude · 只换聊天页 · 暖白纸感',
        chrome: '',
        regions: { 'chat-list': '@default', 'chat-contacts': '@default', 'chat-discover': '@default', 'chat-me': '@default', 'chat-page': CLAUDE_CHAT_CSS },
        look: { preset: 'plain', fontSize: 15, avatarSize: 34, avatarShape: 'circle', avatarMode: 'message', userBg: '', userText: '', botBg: '', botText: '' }
      }
    };

    var SKIN_PACK_CUSTOM_KEY = 'momo_skin_packs_custom';
    var SKIN_PACK_STRUCTURE_ID = 'skin-pack-structure';
    var pendingSkinPresetDelete = '';

    function readCustomSkinPacks() {
      try {
        var obj = JSON.parse(localStorage.getItem(SKIN_PACK_CUSTOM_KEY) || '{}');
        return obj && typeof obj === 'object' ? obj : {};
      } catch (e) { return {}; }
    }

    function writeCustomSkinPacks(store) {
      try { localStorage.setItem(SKIN_PACK_CUSTOM_KEY, JSON.stringify(store || {})); } catch (e) {}
    }

    function getSkinPack(id) {
      if (!id) return null;
      return SKIN_PACKS[id] || readCustomSkinPacks()[id] || null;
    }
    window.getSkinPack = getSkinPack;

    // 给「导入整套代码」留的入口：包结构 = { id,label,sub,chrome,regions:{...},look:{...},structure:'...' }
    // regions 的 key 直接用 MOMO_REGIONS 里的区域 id，导入后走同一张总表。
    window.registerSkinPack = function(pack) {
      if (!pack || !pack.id || !pack.regions || typeof pack.regions !== 'object') {
        throw new Error('皮肤包缺 id 或 regions');
      }
      if (SKIN_PACKS[pack.id]) throw new Error('内置皮肤包不能覆盖：' + pack.id);
      var store = readCustomSkinPacks();
      store[pack.id] = pack;
      writeCustomSkinPacks(store);
      syncSkinPackUI();
      return pack;
    };

    window.importSkinPackCode = function(code) {
      var pack = null;
      try { pack = JSON.parse(String(code || '')); } catch (e) { throw new Error('皮肤包不是合法 JSON'); }
      return window.registerSkinPack(pack);
    };

    // 给管家撤销新建皮肤包用：只删自定义包，不碰内置包；调用前由管家负责先切回原皮肤。
    window.removeSkinPack = function(id) {
      if (!id || SKIN_PACKS[id]) return false;
      var store = readCustomSkinPacks();
      if (!store[id]) return false;
      delete store[id];
      writeCustomSkinPacks(store);
      syncSkinPackUI();
      return true;
    };

    function skinPackCodeSnapshot() {
      var active = '';
      try { active = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      var pack = getSkinPack(active);
      if (pack) {
        var regions = {};
        Object.keys(pack.regions || {}).forEach(function(k) { regions[k] = String(pack.regions[k]); });
        return {
          id: pack.id,
          label: pack.label || '',
          sub: pack.sub || '',
          chrome: pack.chrome || '',
          regions: regions,
          look: pack.look || {},
          structure: pack.structure || ''
        };
      }
      var store = readRegionStore();
      var current = {};
      ['chat-list', 'chat-contacts', 'chat-discover', 'chat-me', 'chat-page'].forEach(function(k) {
        current[k] = String(store[k] || '');
      });
      return {
        id: 'custom-current',
        label: '当前皮肤（未套包）',
        sub: '从分区换肤抓取',
        chrome: '',
        regions: current,
        look: readChatLook(),
        structure: ''
      };
    }

    var SKIN_CODE_REGION_KEYS = ['chat-list', 'chat-contacts', 'chat-discover', 'chat-me', 'chat-page'];

    function skinPackToCode(pack) {
      var lines = [];
      lines.push('/* 整套皮肤：' + String(pack.label || '未命名') + ' */');
      if (pack.id) lines.push('/* id: ' + String(pack.id) + ' */');
      lines.push('/* chrome: ' + String(pack.chrome || '') + ' */');
      SKIN_CODE_REGION_KEYS.forEach(function(k) {
        lines.push('');
        lines.push('/* ==== ' + k + ' ==== */');
        var v = pack.regions && pack.regions[k];
        lines.push(v ? String(v) : '@default');
      });
      if (pack.structure) {
        lines.push('');
        lines.push('/* ==== structure ==== */');
        lines.push(String(pack.structure));
      }
      if (pack.sub) {
        lines.push('');
        lines.push('/* sub: ' + String(pack.sub) + ' */');
      }
      if (pack.look && Object.keys(pack.look).length) {
        lines.push('/* look: ' + JSON.stringify(pack.look) + ' */');
      }
      return lines.join('\n');
    }

    function parseSkinPackText(text) {
      var raw = String(text || '').trim();
      if (!raw) return null;
      if (/^\s*\{/.test(raw)) {
        try {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.regions && typeof parsed.regions === 'object') return parsed;
        } catch (e) {}
      }
      var meta = {};
      var blocks = {};
      var current = '';
      var lines = raw.split(/\r?\n/);
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        var marker = line.match(/^\s*\/\*\s*={2,}\s*([a-z-]+)\s*={2,}\s*\*\/\s*$/);
        if (marker) {
          current = marker[1];
          blocks[current] = [];
          continue;
        }
        var comment = line.match(/^\s*\/\*\s*(id|label|sub|chrome|look)\s*:\s*([\s\S]*?)\s*\*\/\s*$/);
        if (comment) {
          meta[comment[1]] = comment[2];
          continue;
        }
        var title = line.match(/^\s*\/\*\s*整套皮肤\s*[:：]\s*([\s\S]*?)\s*\*\/\s*$/);
        if (title) {
          if (!meta.label) meta.label = title[1];
          continue;
        }
        if (!current) continue;
        blocks[current].push(line);
      }
      if (!Object.keys(blocks).length) {
        return {
          id: 'custom-' + Date.now(),
          label: '自定义整套',
          sub: '手写 CSS',
          chrome: '',
          regions: {
            'chat-list': raw,
            'chat-contacts': raw,
            'chat-discover': raw,
            'chat-me': raw,
            'chat-page': raw
          },
          look: {},
          structure: ''
        };
      }
      var regions = {};
      Object.keys(blocks).forEach(function(k) {
        if (k !== 'structure') regions[k] = blocks[k].join('\n').trim();
      });
      var look = {};
      if (meta.look) { try { look = JSON.parse(meta.look) || {}; } catch (e) {} }
      return {
        id: meta.id || ('custom-' + Date.now()),
        label: meta.label || '自定义整套',
        sub: meta.sub || '',
        chrome: String(meta.chrome || '').replace(/\s+/g, ''),
        regions: regions,
        look: look,
        structure: (blocks.structure || []).join('\n').trim()
      };
    }

    function syncSkinPackCode(force) {
      var area = document.getElementById('skin-pack-code');
      if (!area) return;
      if (!force && document.activeElement === area) return;
      area.value = skinPackToCode(skinPackCodeSnapshot());
      syncSkinPackName(force);
    }
    window.syncSkinPackCode = syncSkinPackCode;

    function syncSkinPackName(force) {
      var input = document.getElementById('skin-pack-name');
      if (!input) return;
      if (!force && document.activeElement === input) return;
      var active = '';
      try { active = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      var pack = getSkinPack(active);
      input.value = pack ? String(pack.label || '') : '';
    }
    window.syncSkinPackName = syncSkinPackName;

    function skinPackThumbColors(pack) {
      var regions = pack && pack.regions ? pack.regions : {};
      var sample = String(regions['chat-list'] || regions['chat-page'] || regions['chat-contacts'] || '');
      function pick(name) {
        var m = sample.match(new RegExp('--' + name + '\\s*:\\s*([^;]+)'));
        return m ? m[1].replace(/!important/gi, '').trim() : '';
      }
      var bg = pick('wechat-bg-chat') || pick('bg-surface') || (pack && pack.look && pack.look.botBg) || '#2b2b2f';
      var fg = pick('wechat-bg-bar') || pick('accent-primary') || (pack && pack.look && pack.look.userBg) || '#12b7f5';
      return { bg: bg, fg: fg };
    }

    function renderSkinPackCustomPresets(active) {
      var count = document.getElementById('skin-pack-custom-count');
      var drawerCount = document.getElementById('skin-preset-count-text');
      var list = document.getElementById('skin-preset-list');
      var custom = readCustomSkinPacks();
      var ids = Object.keys(custom).filter(function(id) { return custom[id] && custom[id].regions; });
      if (count) count.textContent = '（' + ids.length + '）';
      if (drawerCount) drawerCount.textContent = '（' + ids.length + '）';
      if (!list) return;
      list.innerHTML = '';
      if (!ids.length) {
        var empty = document.createElement('div');
        empty.className = 'skin-preset-empty';
        empty.textContent = '还没有存过整套。把代码改好、起个名字，点上面的「保存为预设」，它就会出现在这里。';
        list.appendChild(empty);
        return;
      }
      ids.forEach(function(id) {
        var pack = custom[id];
        var row = document.createElement('div');
        row.className = 'skin-preset-row' + (id === active ? ' active' : '') + (id === pendingSkinPresetDelete ? ' confirming' : '');

        var main = document.createElement('button');
        main.type = 'button';
        main.className = 'skin-preset-main';
        main.title = '套用「' + String(pack.label || id) + '」';

        var colors = skinPackThumbColors(pack);
        var thumb = document.createElement('div');
        thumb.className = 'skin-preset-thumb';
        thumb.style.background = colors.bg;
        [82, 58, 34].forEach(function(w, i) {
          var line = document.createElement('span');
          line.style.width = w + '%';
          line.style.background = colors.fg;
          line.style.opacity = i === 0 ? '0.95' : (i === 1 ? '0.55' : '0.32');
          thumb.appendChild(line);
        });

        var copy = document.createElement('div');
        copy.className = 'skin-preset-copy';
        var name = document.createElement('div');
        name.className = 'skin-preset-name';
        name.textContent = String(pack.label || id);
        var meta = document.createElement('div');
        meta.className = 'skin-preset-meta';
        var screenCount = Object.keys(pack.regions || {}).filter(function(k) {
          return pack.regions[k] && String(pack.regions[k]).indexOf('@default') !== 0;
        }).length;
        meta.textContent = (pack.sub ? String(pack.sub) + ' · ' : '自定义整套 · ') + screenCount + ' 屏';
        copy.appendChild(name);
        copy.appendChild(meta);

        main.appendChild(thumb);
        main.appendChild(copy);
        if (id === active) {
          var badge = document.createElement('span');
          badge.className = 'skin-preset-badge';
          badge.textContent = '使用中';
          main.appendChild(badge);
        }
        main.addEventListener('click', function() {
          window.applySkinPack(id);
          window.closeSkinPresetDrawer();
        });

        var edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'skin-preset-edit';
        edit.title = '回到代码框改名字';
        edit.textContent = '✎';
        edit.addEventListener('click', function(e) {
          e.stopPropagation();
          window.editSkinPackPreset(id);
        });

        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'skin-preset-del';
        del.title = '删除这套（需要二次确认）';
        del.textContent = '🗑';
        del.addEventListener('click', function(e) {
          e.stopPropagation();
          window.askSkinPackDelete(id);
        });

        row.appendChild(main);
        row.appendChild(edit);
        row.appendChild(del);

        if (id === pendingSkinPresetDelete) {
          var confirmBar = document.createElement('div');
          confirmBar.className = 'skin-preset-confirm';
          var confirmText = document.createElement('div');
          confirmText.className = 'skin-preset-confirm-text';
          confirmText.textContent = id === active
            ? '删除后当前整套会切回原皮肤，不能恢复。'
            : '删除后不能恢复，确定要删吗？';
          var cancelBtn = document.createElement('button');
          cancelBtn.type = 'button';
          cancelBtn.className = 'skin-preset-confirm-btn cancel';
          cancelBtn.textContent = '取消';
          cancelBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            window.cancelSkinPackDelete();
          });
          var dangerBtn = document.createElement('button');
          dangerBtn.type = 'button';
          dangerBtn.className = 'skin-preset-confirm-btn danger';
          dangerBtn.textContent = '确认删除';
          dangerBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            window.deleteSkinPackPreset(id);
          });
          confirmBar.appendChild(confirmText);
          confirmBar.appendChild(cancelBtn);
          confirmBar.appendChild(dangerBtn);
          row.appendChild(confirmBar);
        }

        list.appendChild(row);
      });
    }
    window.renderSkinPackCustomPresets = renderSkinPackCustomPresets;

    window.askSkinPackDelete = function(id) {
      var active = '';
      try { active = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      pendingSkinPresetDelete = id;
      renderSkinPackCustomPresets(active);
    };

    window.cancelSkinPackDelete = function() {
      var active = '';
      try { active = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      pendingSkinPresetDelete = '';
      renderSkinPackCustomPresets(active);
    };

    window.deleteSkinPackPreset = function(id) {
      if (!id || pendingSkinPresetDelete !== id) return;
      var active = '';
      try { active = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      var pack = readCustomSkinPacks()[id];
      if (!pack) { pendingSkinPresetDelete = ''; return; }
      var name = String(pack.label || id);
      if (active === id) window.revertSkinPack();
      var store = readCustomSkinPacks();
      delete store[id];
      writeCustomSkinPacks(store);
      pendingSkinPresetDelete = '';
      syncSkinPackUI();
      if (typeof showToast === 'function') showToast('已删除预设「' + name + '」。');
    };

    window.openSkinPresetDrawer = function() {
      pendingSkinPresetDelete = '';
      var active = '';
      try { active = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      renderSkinPackCustomPresets(active);
      var drawer = document.getElementById('skin-preset-drawer');
      if (drawer) drawer.classList.add('open');
    };

    window.closeSkinPresetDrawer = function() {
      pendingSkinPresetDelete = '';
      var drawer = document.getElementById('skin-preset-drawer');
      if (drawer) drawer.classList.remove('open');
    };

    window.editSkinPackPreset = function(id) {
      window.applySkinPack(id);
      window.closeSkinPresetDrawer();
      setTimeout(function() {
        var card = document.getElementById('skin-pack-card');
        if (card && card.scrollIntoView) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
        var input = document.getElementById('skin-pack-name');
        if (input) {
          input.focus();
          input.select();
        }
      }, 320);
    };

    window.loadSkinPackCode = function() {
      syncSkinPackCode(true);
      var hint = document.getElementById('skin-pack-code-hint');
      if (hint) { hint.style.color = 'var(--color-text-secondary)'; hint.textContent = '已载入当前整套代码。改完点「套用这段代码」就会成为新的自定义整套。'; }
    };

    window.copySkinPackCode = function() {
      var area = document.getElementById('skin-pack-code');
      if (!area) return;
      if (!area.value.trim()) syncSkinPackCode(true);
      var hint = document.getElementById('skin-pack-code-hint');
      var done = function() { if (hint) { hint.style.color = 'var(--color-text-secondary)'; hint.textContent = '已复制到剪贴板。'; } };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(area.value).then(done).catch(function() {
          area.select(); try { document.execCommand('copy'); done(); } catch (e) {}
        });
      } else {
        area.select(); try { document.execCommand('copy'); done(); } catch (e) {}
      }
    };

    window.applySkinPackCode = function(mode) {
      var area = document.getElementById('skin-pack-code');
      var hint = document.getElementById('skin-pack-code-hint');
      if (!area) return;
      var raw = area.value.trim();
      if (!raw) {
        if (hint) { hint.style.color = '#ff6b6b'; hint.textContent = '代码是空的：先点「载入当前整套」或贴一段代码。'; }
        return;
      }
      var pack = parseSkinPackText(raw);
      if (!pack) {
        if (hint) { hint.style.color = '#ff6b6b'; hint.textContent = '代码读不出来：至少要有一段 CSS，或一个带 regions 的 JSON。'; }
        return;
      }
      var nameInput = document.getElementById('skin-pack-name');
      var typedName = nameInput ? String(nameInput.value || '').trim() : '';
      if (typedName && mode === 'save') pack.label = typedName;
      if (!pack.id) pack.id = 'custom-' + Date.now();
      if (SKIN_PACKS[pack.id]) {
        pack.id = 'custom-' + pack.id + '-' + Date.now();
        if (!typedName) pack.label = (pack.label || '自定义整套') + '（自定义）';
      }
      if (!pack.label) pack.label = '自定义整套';
      var regions = {};
      Object.keys(pack.regions || {}).forEach(function(k) {
        var v = pack.regions[k];
        if (v !== null && v !== undefined) regions[k] = String(v);
      });
      pack.regions = regions;
      try {
        window.registerSkinPack(pack);
        window.applySkinPack(pack.id);
        syncSkinPackCode(true);
        if (hint) {
          hint.style.color = '#12b7f5';
          hint.textContent = mode === 'save'
            ? '已保存预设「' + (pack.label || '自定义整套') + '」，点上面的「我的整套」随时切换。'
            : '已套用「' + (pack.label || '自定义整套') + '」：整套生效了。';
        }
      } catch (e) {
        if (hint) { hint.style.color = '#ff6b6b'; hint.textContent = (mode === 'save' ? '保存失败：' : '套用失败：') + (e.message || e); }
      }
    };

    function clearSkinPackStructure() {
      var tag = document.getElementById(SKIN_PACK_STRUCTURE_ID);
      if (tag && tag.parentNode) tag.parentNode.removeChild(tag);
    }

    function applySkinPackStructure(pack) {
      clearSkinPackStructure();
      if (!pack || !pack.structure) return;
      var tag = document.createElement('style');
      tag.id = SKIN_PACK_STRUCTURE_ID;
      tag.textContent = String(pack.structure);
      (document.head || document.documentElement).appendChild(tag);
    }

    function syncSmsSkinPackChrome(active) {
      var pageChat = document.getElementById('page-chat');
      if (!pageChat) return;
      var chatSkin = (active === 'sms-glass' || active === 'pop' || active === 'wechat-1to1' || active === 'messages-classic' || active === 'messages-classic-blue') ? active : '';
      if (chatSkin) pageChat.setAttribute('data-chat-skin-pack', chatSkin);
      else {
        var old = pageChat.getAttribute('data-chat-skin-pack') || '';
        if (old === 'sms-glass' || old === 'pop' || old === 'wechat' || old === 'wechat-1to1' || old === 'messages-classic' || old === 'messages-classic-blue') pageChat.removeAttribute('data-chat-skin-pack');
      }
      if (document.body) {
        if (document.body.getAttribute('data-pop-skin') === 'pop') document.body.removeAttribute('data-pop-skin');
      }
    }

    function syncSkinPackUI() {
      var active = '';
      try { active = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      var chatPage = document.getElementById('page-chat');
      if (chatPage) {
        if (active === 'claude') chatPage.setAttribute('data-ai-mood', '1');
        else chatPage.removeAttribute('data-ai-mood');
      }
      var cards = document.querySelectorAll('.sp-card[data-pack]');
      for (var i = 0; i < cards.length; i++) {
        cards[i].classList.toggle('active', cards[i].getAttribute('data-pack') === active);
      }
      var cur = document.getElementById('skin-pack-current');
      if (cur) {
        var pack = getSkinPack(active);
        cur.textContent = pack
          ? (active === 'pop' ? '当前聊天皮肤：POP · 只换聊天页 · 日夜自动' : active === 'qq' ? '当前聊天皮肤：QQ · 只换聊天页 · 日夜自动' : active === 'kkt' ? '当前聊天皮肤：KKT · 只换聊天页 · 日夜自动' : active === 'sms-glass' ? '当前聊天皮肤：短信玻璃 · 日夜自动' : active === 'gpt' ? '当前聊天皮肤：GPT · 只换聊天页 · 日夜自动' : active === 'claude' ? '当前聊天皮肤：Claude · 只换聊天页 · 暖白纸感' : active === 'messages-classic' ? '当前聊天皮肤：Messages 复古 · 暖棕拟物 · 只换聊天页' : active === 'messages-classic-blue' ? '当前聊天皮肤：Messages 复古蓝 · 蓝灰拟物 · 只换聊天页' : active === 'wechat-1to1' ? '当前聊天皮肤：微信 1:1 · 聊天页还原' : active === 'wechat' ? '当前聊天皮肤：默认皮肤包（原生气泡与头像）' : '当前聊天皮肤：' + pack.label + '（只换聊天页）')
          : '当前聊天皮肤：跟随全局，没有套皮肤包';
        cur.style.color = pack ? 'var(--theme-accent)' : 'var(--color-text-secondary)';
      }
      var btn = document.getElementById('skin-pack-revert');
      if (btn) btn.style.display = active ? '' : 'none';
      syncQqSkinChrome(active);
      syncSmsSkinPackChrome(active);
      syncKktSkinChrome(active);
      syncWechatShellChrome(active);
      applySkinPackStructure(getSkinPack(active));
      renderSkinPackCustomPresets(active);
      syncSkinPackCode(false);
    }
    window.syncSkinPackUI = syncSkinPackUI;

    window.applySkinPack = function(id, silent) {
      var pack = getSkinPack(id);
      if (!pack) return;
      var active = '';
      try { active = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      if (SHARED_SKIN_PACKS[id]) {
        var prevWcShared = window.wcCurrentSkinId ? window.wcCurrentSkinId() : '';
        if (prevWcShared && prevWcShared !== id) {
          try { localStorage.setItem(PREV_WC_SKIN_KEYS[id], prevWcShared); } catch (e2) {}
        }
      }
      // 只有从「没皮肤包」切进来时才存原始快照；包与包之间切换共用同一份原始快照
      if (!active) {
        try {
          localStorage.setItem(SKIN_PACK_BACKUP_KEY, JSON.stringify({
            regions: readRegionStore(),
            look: readChatLook()
          }));
        } catch (e) {}
      }
      var store = readRegionStore();
      Object.keys(pack.regions).forEach(function(k) {
        var v = pack.regions[k];
        // @default / 空字符串 = 这一屏清掉覆盖，回到微信原样，方便拼包
        if (v === '@default' || v === '') delete store[k];
        else store[k] = String(v);
      });
      writeRegionStore(store);
      chatLook = readChatLook();
      Object.keys(pack.look || {}).forEach(function(k) { chatLook[k] = pack.look[k]; });
      try { window.applyChatLook(); } catch (eLook) { console.warn('[skin-pack] 聊天外观应用失败', eLook); }
      // 先让气泡参数落盘，再把两屏 CSS 放到最后，保证整套样式压过单点设置
      try { window.renderRegionSkins(); } catch (eRegion) { console.warn('[skin-pack] 分区皮肤渲染失败', eRegion); }
      try { localStorage.setItem(SKIN_PACK_KEY, id); } catch (e) {}
      try { localStorage.setItem(SKIN_PACK_VERSION_KEY, SKIN_PACK_VERSION); } catch (e) {}
      var currentWc = window.wcCurrentSkinId ? window.wcCurrentSkinId() : '';
      if (SHARED_SKIN_PACKS[id]) {
        try {
          if (window.wcApplySharedSkin) window.wcApplySharedSkin(id);
        } catch (eWc) { console.warn('[skin-pack] 字卡联动失败', eWc); }
      } else if (SHARED_SKIN_PACKS[currentWc]) {
        var prevWcSkin = 'wechat';
        var prevKey = PREV_WC_SKIN_KEYS[currentWc];
        try { prevWcSkin = localStorage.getItem(prevKey) || 'wechat'; } catch (e3) {}
        try {
          if (window.wcApplySharedSkin) window.wcApplySharedSkin(prevWcSkin);
        } catch (eWc2) { console.warn('[skin-pack] 字卡回退失败', eWc2); }
        try { localStorage.removeItem(prevKey); } catch (e4) {}
      }
      try { syncSkinPackUI(); } catch (eUi) { console.warn('[skin-pack] 皮肤包状态刷新失败', eUi); }
      if (!silent && typeof showToast === 'function') showToast(id === 'pop' ? '已套用「POP」：微信 + 字卡，日夜自动换色' : id === 'qq' ? '已套用「QQ」：微信 + 字卡，日夜自动换色' : id === 'kkt' ? '已套用「KKT」：微信 + 字卡，日夜自动换色' : id === 'sms-glass' ? '已套用「短信 · 液态玻璃」：聊天页 + 字卡，日夜自动换色' : id === 'gpt' ? '已套用「GPT」：聊天页换成 ChatGPT 观感，角色名和头像照旧' : id === 'claude' ? '已套用「Claude」：聊天页换成暖白纸感，角色名和头像照旧' : id === 'messages-classic' ? '已套用「Messages 复古」：聊天页换成暖棕拟物，输入栏还是我们的布局' : id === 'messages-classic-blue' ? '已套用「Messages 复古蓝」：聊天页换成蓝灰拟物，输入栏还是我们的布局' : id === 'wechat-1to1' ? '已套用「微信 1:1」：聊天页按微信还原，列表和字卡不动' : id === 'wechat' ? '已切回默认皮肤包：整套皮肤已收起' : '已套用「' + pack.label + '」：整套都换了');
    };

    window.revertSkinPack = function(silent) {
      var raw = '';
      try { raw = localStorage.getItem(SKIN_PACK_BACKUP_KEY) || ''; } catch (e) {}
      var snap = null;
      try { snap = raw ? JSON.parse(raw) : null; } catch (e) { snap = null; }
      if (snap) {
        writeRegionStore(snap.regions || {});
        chatLook = snap.look || readChatLook();
        window.applyChatLook();
        window.renderRegionSkins();
      } else {
        // 没有快照时至少把整套皮肤和聊天页参数清干净，别留一半 QQ
        var store = readRegionStore();
        var keys = {};
        Object.keys(SKIN_PACKS).forEach(function(id) {
          Object.keys((SKIN_PACKS[id] && SKIN_PACKS[id].regions) || {}).forEach(function(k) { keys[k] = 1; });
        });
        var custom = readCustomSkinPacks();
        Object.keys(custom).forEach(function(id) {
          Object.keys((custom[id] && custom[id].regions) || {}).forEach(function(k) { keys[k] = 1; });
        });
        Object.keys(keys).forEach(function(k) { delete store[k]; });
        writeRegionStore(store);
        chatLook = readChatLook();
        chatLook.preset = 'plain';
        chatLook.avatarShape = 'circle';
        chatLook.userBg = '';
        chatLook.userText = '';
        chatLook.botBg = '';
        chatLook.botText = '';
        window.applyChatLook();
        window.renderRegionSkins();
      }
      try {
        localStorage.removeItem(SKIN_PACK_KEY);
        localStorage.removeItem(SKIN_PACK_BACKUP_KEY);
      } catch (e) {}
      var currentWc = window.wcCurrentSkinId ? window.wcCurrentSkinId() : '';
      if (SHARED_SKIN_PACKS[currentWc]) {
        var prevWcSkin = 'wechat';
        var prevKey = PREV_WC_SKIN_KEYS[currentWc];
        try { prevWcSkin = localStorage.getItem(prevKey) || 'wechat'; } catch (e5) {}
        if (window.wcApplySharedSkin) window.wcApplySharedSkin(prevWcSkin);
      }
      try {
        Object.keys(PREV_WC_SKIN_KEYS).forEach(function(k) { localStorage.removeItem(PREV_WC_SKIN_KEYS[k]); });
      } catch (e6) {}
      syncSkinPackUI();
      if (!silent && typeof showToast === 'function') showToast('已切回原来的皮肤，整套一起回来了');
    };

    // ---------- AI 聊天皮肤：输入框上方的小螃蟹情绪气泡 ----------
    (function initChatMoodCrab() {
      var MOOD_RULES = [
        { face: '(´｡• ᵕ •｡`)', weight: 1.15, re: /(我在|陪你|抱抱|抱你|别怕|不怕|慢慢|不急|等你|心疼|辛苦|照顾|安心|温暖|摸摸|乖|没事|还有我|轻轻)/g },
        { face: '(｡•́︿•̀｡)', weight: 1.15, re: /(难过|伤心|哭|眼泪|委屈|孤独|失落|低落|难受|疼|痛|对不起|抱歉|遗憾|可惜)/g },
        { face: '(≧▽≦)', weight: 1.0, re: /(好耶|太好了|开心|高兴|哈哈|嘿嘿|笑死|冲|走起|来啦|棒|厉害|好玩|热闹)/g },
        { face: '(－_－) zzZ', weight: 1.0, re: /(晚安|睡觉|睡|困|躺|闭眼|休息|做梦|熬夜|没力气|乏力|醒)/g },
        { face: '(・_・;)', weight: 1.0, re: /(小心|注意|担心|危险|糟糕|怎么办|不能|不安|紧张|来得及)/g },
        { face: '(・∀・)?', weight: 1.0, re: /(为什么|怎么|也许|大概|或许|想知道|猜|难道)/g },
        { face: '(๑˃̵ᴗ˂̵)', weight: 1.0, re: /(对了|当然|值得|很好|做得好|不错|真棒|学会|进步)/g },
        { face: '(￣^￣)', weight: 1.0, re: /(哼|才不|不许|别闹|坏|逗你|骗你)/g }
      ];

      function faceForReply(text) {
        var t = String(text || '')
          .replace(/```[\s\S]*?```/g, ' ')
          .replace(/`[^`]*`/g, ' ')
          .replace(/\[[^\]]*\]/g, ' ')
          .replace(/https?:\/\/\S+/g, ' ')
          .replace(/[*_~#>]/g, ' ')
          .trim();
        if (!t) return '···';
        var scores = MOOD_RULES.map(function() { return 0; });
        MOOD_RULES.forEach(function(rule, i) {
          var hits = t.match(rule.re);
          if (hits) scores[i] += Math.min(hits.length, 3) * rule.weight;
        });
        if (/[！!]/.test(t)) scores[2] += .55;
        if (/[？?]/.test(t)) scores[5] += 1.05;
        if (/[～~]/.test(t)) scores[0] += .35;
        if (/(谢谢|感谢)/.test(t)) scores[0] += .5;
        if (/(乖|听话|记住|别忘了)/.test(t)) scores[0] += .3;

        var bestFace = '(・ω・)';
        var bestScore = 0;
        MOOD_RULES.forEach(function(rule, i) {
          if (scores[i] > bestScore) {
            bestScore = scores[i];
            bestFace = rule.face;
          }
        });
        return bestFace;
      }

      var popTimer = 0;
      function applyFace(face, thinking) {
        var crab = document.getElementById('chat-mood-crab');
        var faceEl = document.getElementById('chat-mood-face');
        if (!crab || !faceEl) return;
        var next = thinking ? '···' : face;
        var changed = faceEl.textContent !== next;
        faceEl.textContent = next;
        crab.classList.toggle('is-thinking', !!thinking);
        if (changed && !thinking) {
          crab.classList.remove('is-pop');
          // 强制回流，下一次换颜文字时重新播一次小弹跳
          void crab.offsetWidth;
          crab.classList.add('is-pop');
          clearTimeout(popTimer);
          popTimer = setTimeout(function() { crab.classList.remove('is-pop'); }, 280);
        }
      }

      window.setChatMoodCrab = function(text) {
        applyFace(faceForReply(text), false);
      };
      window.setChatMoodCrabThinking = function() {
        applyFace('···', true);
      };
      window.syncChatMoodCrabFromHistory = function() {
        var hist = (typeof appData !== 'undefined' && Array.isArray(appData.chatHistory)) ? appData.chatHistory : [];
        var last = -1;
        for (var i = hist.length - 1; i >= 0; i--) {
          if (hist[i] && hist[i].role === 'assistant' && String(hist[i].content || '').trim()) { last = i; break; }
        }
        if (last < 0) {
          applyFace('···', false);
          return;
        }
        var start = last;
        while (start > 0 && hist[start - 1] && hist[start - 1].role === 'assistant') start--;
        var roundText = hist.slice(start, last + 1).map(function(m) { return String((m && m.content) || ''); }).join('\n');
        applyFace(faceForReply(roundText), false);
      };
    })();

    // 旧存档兼容：POP 从日间单套收敛为 pop；QQ 夜聊/蓝白合并为一张 qq 日夜卡
    (function migrateSkinPackIds() {
      try {
        var map = { 'pop-day': 'pop', 'qq-night': 'qq', 'qq-blue': 'qq' };
        ['momo_skin_pack', 'momo_wordcards_skin_v1', 'momo_pop_prev_wc_skin', 'momo_qq_prev_wc_skin'].forEach(function(key) {
          var v = localStorage.getItem(key);
          if (v && map[v]) localStorage.setItem(key, map[v]);
        });
      } catch (e) {}
    })();

    // 启动：分区皮肤 + 聊天页压暗 + 聊天界面参数 + 两侧独立 CSS
    (function initRegionSkins() {
      window.renderRegionSkins();
      window.applyChatDim();
      window.applyChatLook(false);
      window.renderChatBubbleCss();
      window.applyChatWall();
      // 壁纸 style 也是 append 到 body 末尾的；如果当前有整套皮肤，让它再压一次，
      // 保证重开小手机后皮肤包的底色仍然完整，而不是被旧壁纸盖掉。
      var activePack = '';
      try { activePack = localStorage.getItem(SKIN_PACK_KEY) || ''; } catch (e) {}
      if (activePack === 'wechat-shell') {
        try {
          localStorage.setItem(SHELL_SKIN_KEY, 'wechat-shell');
          localStorage.setItem(SKIN_PACK_KEY, 'wechat');
          activePack = 'wechat';
        } catch (eMigrate) {}
      }
      if (activePack) window.renderRegionSkins();
      // 内置 QQ 皮肤升级后，老用户存的是旧版 CSS；按版本号静默重套一次，
      // 否则新骨架会跟旧配色拼在一起，出现亮蓝顶栏 + 极简气泡的混搭。
      var packVersion = '';
      try { packVersion = localStorage.getItem(SKIN_PACK_VERSION_KEY) || ''; } catch (e) {}
      if ((activePack === 'qq-night' || activePack === 'qq-blue' || activePack === 'qq' || activePack === 'pop' || activePack === 'kkt' || activePack === 'sms-glass' || activePack === 'gpt' || activePack === 'claude') && packVersion !== SKIN_PACK_VERSION) {
        window.applySkinPack(activePack, true);
      }
      window.renderChatPhotos();
      window.renderChatColors();
      var bu = document.getElementById('chat-bubble-css-user');
      var bb = document.getElementById('chat-bubble-css-bot');
      var saved = readChatBubble();
      if (bu) bu.value = saved.user;
      if (bb) bb.value = saved.bot;
      if (saved.user || saved.bot) {
        var box = document.getElementById('chat-bubble-css-box');
        if (box) box.style.display = 'block';
      }
      syncSkinPackUI();
    })();

