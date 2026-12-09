(function () {
  const KEY = 'momo_pc_font_scale_v1';
  const LEVELS = [
    { id: 'standard', label: '标准', scale: 1 },
    { id: 'large', label: '大', scale: 1.15 },
    { id: 'xlarge', label: '特大', scale: 1.3 },
    { id: 'huge', label: '超大', scale: 1.45 }
  ];
  const DEFAULT_LEVEL = 'large';
  const baseSizes = new WeakMap();
  let current = readLevel();
  let pop = null;
  let activeTrigger = null;

  function readLevel() {
    try {
      const saved = localStorage.getItem(KEY);
      if (LEVELS.some(function (item) { return item.id === saved; })) return saved;
    } catch (e) {}
    return DEFAULT_LEVEL;
  }

  function levelOf(id) {
    return LEVELS.find(function (item) { return item.id === id; }) || LEVELS[1];
  }

  function isSkipped(el) {
    return el.hasAttribute('data-pcf-skip') || el.tagName === 'svg' || el.tagName === 'SVG';
  }

  function directText(el) {
    for (const node of el.childNodes) {
      if (node.nodeType === 3 && node.nodeValue && node.nodeValue.trim()) return true;
    }
    return false;
  }

  function infoFor(el) {
    if (!el || el.nodeType !== 1) return null;
    const px = parseFloat(getComputedStyle(el).fontSize) || 0;
    const base = baseSizes.get(el);
    return { base: base == null ? px : base, current: px, scaled: base != null && Math.abs(px - base) > 0.04 };
  }

  function walk(el, parentInfo, scale) {
    if (!el || el.nodeType !== 1 || isSkipped(el)) return;
    const px = parseFloat(getComputedStyle(el).fontSize) || 0;
    const parentCap = parentInfo ? parentInfo.cap : scale;
    const ownMax = parseFloat(el.getAttribute('data-pcf-max'));
    const cap = Math.min(parentCap, Number.isFinite(ownMax) ? ownMax : scale);
    const effective = Math.min(scale, cap);
    let base = baseSizes.get(el);
    let inherited = false;

    if (base == null) {
      if (parentInfo && parentInfo.scaled && Math.abs(px - parentInfo.current) < 0.05) {
        base = parentInfo.base;
        inherited = true;
      } else {
        base = px;
      }
      if (base > 0) baseSizes.set(el, base);
    }

    let currentPx = px;
    if (!inherited && base > 0 && base < 120) {
      currentPx = base * effective;
      el.style.fontSize = currentPx.toFixed(2) + 'px';
    } else if (inherited && parentInfo) {
      currentPx = parentInfo.current;
    }

    if (directText(el) && base > 0) el.style.fontSize = currentPx.toFixed(2) + 'px';

    const info = { base: base, current: currentPx, cap: cap, scaled: inherited ? true : Math.abs(currentPx - base) > 0.04 };
    for (const child of el.children) walk(child, info, scale);
  }

  function apply(level) {
    current = levelOf(level || current).id;
    document.documentElement.setAttribute('data-pc-font', current);
    const scale = levelOf(current).scale;
    walk(document.body, null, scale);
    syncUI();
  }

  function applySubtree(el) {
    if (!el || el.nodeType !== 1) return;
    walk(el, infoFor(el.parentElement), levelOf(current).scale);
  }

  function setLevel(id, persist) {
    current = levelOf(id).id;
    if (persist !== false) {
      try { localStorage.setItem(KEY, current); } catch (e) {}
    }
    apply(current);
  }

  function isLightPage() {
    if (document.body.dataset.theme === 'light') return true;
    const bg = getComputedStyle(document.body).backgroundColor || '';
    const nums = bg.match(/\d+/g);
    if (!nums || nums.length < 3) return false;
    return (Number(nums[0]) + Number(nums[1]) + Number(nums[2])) / 3 > 180;
  }

  function buildPop() {
    if (pop) return pop;
    pop = document.createElement('div');
    pop.className = 'pcf-pop' + (isLightPage() ? ' pcf-light' : '');
    pop.setAttribute('data-pcf-skip', '');
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', '电脑版字号');
    pop.hidden = true;
    pop.innerHTML =
      '<div class="pcf-head"><b>字号</b><span>只影响电脑版</span></div>' +
      '<div class="pcf-preview" aria-hidden="true">今天也见到你了</div>' +
      '<div class="pcf-seg" role="group" aria-label="选择字号">' +
      LEVELS.map(function (item) {
        return '<button type="button" data-pcf-level="' + item.id + '">' + item.label + '</button>';
      }).join('') +
      '</div>';
    pop.addEventListener('click', function (event) {
      const button = event.target.closest('[data-pcf-level]');
      if (!button) return;
      setLevel(button.getAttribute('data-pcf-level'));
    });
    document.body.appendChild(pop);
    return pop;
  }

  function syncUI() {
    document.querySelectorAll('[data-pc-font-trigger]').forEach(function (el) {
      el.setAttribute('aria-expanded', String(!pop || pop.hidden ? false : el === activeTrigger));
      const label = el.querySelector('[data-pcf-current]');
      if (label) label.textContent = levelOf(current).label;
    });
    if (!pop) return;
    pop.querySelectorAll('[data-pcf-level]').forEach(function (button) {
      const on = button.getAttribute('data-pcf-level') === current;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', String(on));
    });
    const preview = pop.querySelector('.pcf-preview');
    if (preview) preview.style.fontSize = (16 * levelOf(current).scale).toFixed(1) + 'px';
  }

  function placePop(trigger) {
    if (!pop) return;
    const rect = trigger.getBoundingClientRect();
    const width = 248;
    const height = 214;
    let left = rect.right - width;
    let top = rect.bottom + 8;
    if (left < 14) left = 14;
    if (left + width > innerWidth - 14) left = innerWidth - width - 14;
    if (top + height > innerHeight - 14) top = rect.top - height - 8;
    if (top < 14) top = 14;
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function openPop(trigger) {
    buildPop();
    activeTrigger = trigger;
    pop.hidden = false;
    syncUI();
    placePop(trigger);
  }

  function closePop() {
    if (!pop || pop.hidden) return;
    pop.hidden = true;
    activeTrigger = null;
    syncUI();
  }

  function mount() {
    document.querySelectorAll('[data-pc-font-trigger]').forEach(function (trigger) {
      if (trigger.dataset.pcfBound) return;
      trigger.dataset.pcfBound = '1';
      trigger.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (!pop || pop.hidden) openPop(trigger);
        else if (activeTrigger === trigger) closePop();
        else openPop(trigger);
      });
      trigger.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (!pop || pop.hidden) openPop(trigger);
        else closePop();
      });
    });
    document.addEventListener('click', function (event) {
      if (!pop || pop.hidden) return;
      if (event.target.closest('[data-pc-font-trigger]') || event.target.closest('.pcf-pop')) return;
      closePop();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closePop();
    });
    addEventListener('resize', function () {
      if (activeTrigger && pop && !pop.hidden) placePop(activeTrigger);
    });
  }

  function boot() {
    apply(current);
    mount();
    const observer = new MutationObserver(function (records) {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1 && !node.hasAttribute('data-pcf-skip')) applySubtree(node);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  window.PCFont = {
    levels: LEVELS.slice(),
    get: function () { return current; },
    set: setLevel,
    apply: apply,
    mount: mount
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
