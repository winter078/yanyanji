/*!
 * LiquidTextTabs — 给现有文字分段 Tab 挂上共享液态胶囊
 *
 * 不接管业务点击：原按钮的 onclick 继续负责切页/切状态；
 * 业务函数切完后调用 LiquidTextTabs.sync(root, index) 让胶囊跟上。
 * 拖拽松手时通过 onChange(index) 调一次业务切换。
 */
(function (global) {
  'use strict';

  var instances = new WeakMap();

  function resolve(root) {
    if (!root) return null;
    return typeof root === 'string' ? document.querySelector(root) : root;
  }

  function guessIndex(root, buttons) {
    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].classList.contains('is-active') ||
          buttons[i].classList.contains('active') ||
          buttons[i].classList.contains('on')) {
        return i;
      }
    }
    return Number(root.getAttribute('data-active-index')) || 0;
  }

  function ensurePill(root) {
    var pill = root.querySelector('.liquid-tabs-pill');
    if (pill) return pill;
    pill = document.createElement('div');
    pill.className = 'liquid-tabs-pill';
    root.insertBefore(pill, root.firstChild);
    return pill;
  }

  function ensure(root, options) {
    root = resolve(root);
    if (!root) return null;
    options = options || root.__liquidTextOptions || {};

    var exists = instances.get(root) || root.__liquidTextTabs;
    if (exists) {
      if (options && typeof options.onChange === 'function') {
        exists.options.onChange = function (index) {
          root.__liquidTextPendingIndex = index;
          options.onChange(index);
        };
      }
      if (root.__liquidTextPendingIndex != null && root.getBoundingClientRect().width) {
        exists.setActive(root.__liquidTextPendingIndex, { animate: false, silent: true });
        delete root.__liquidTextPendingIndex;
      }
      return exists;
    }
    if (!global.LiquidTabs) return null;
    if (!root.getBoundingClientRect().width) return null;

    var selector = options.buttons || '.liquid-tab,button,.hp-tab';
    var buttons = Array.prototype.slice.call(root.querySelectorAll(selector));
    if (buttons.length < 2) return null;

    buttons.forEach(function (button) {
      button.classList.add('liquid-tab');
    });
    ensurePill(root);

    var pending = root.__liquidTextPendingIndex;
    var initial = (pending != null) ? pending :
      (options.activeIndex != null ? options.activeIndex : guessIndex(root, buttons));

    var instance = new global.LiquidTabs(root, {
      initial: initial,
      buttons: '.liquid-tab',
      bindClicks: false,
      activeClass: 'is-active',
      underClass: 'is-under',
      springStiffness: 245,
      springDamping: 31,
      maxSpringMs: 620,
      maxStretch: 1.10,
      edgeMax: 4,
      contentFollow: 0,
      contentFade: 0,
      onChange: function (index) {
        root.__liquidTextPendingIndex = index;
        if (typeof options.onChange === 'function') options.onChange(index);
      }
    });

    instances.set(root, instance);
    root.__liquidTextTabs = instance;
    root.classList.add('is-liquid-text-ready');
    delete root.__liquidTextPendingIndex;
    instance.setActive(initial, { animate: false, silent: true });
    return instance;
  }

  function sync(root, index, animate) {
    root = resolve(root);
    if (!root) return false;
    if (index == null) index = root.__liquidTextPendingIndex;
    if (index == null) return false;
    index = Math.max(0, Number(index) || 0);

    var instance = instances.get(root) || root.__liquidTextTabs;
    if (!instance) {
      root.__liquidTextPendingIndex = index;
      ensure(root);
      return false;
    }
    root.__liquidTextPendingIndex = index;
    if (!root.getBoundingClientRect().width) {
      instance.index = index;
      return false;
    }
    index = Math.min(index, instance.buttons.length - 1);
    var needsForce = !instance.buttons[index] ||
      !instance.buttons[index].classList.contains('is-active');
    instance.setActive(index, { animate: animate !== false, silent: true, force: needsForce });
    return true;
  }

  function attach(root, options) {
    root = resolve(root);
    if (!root) return null;
    options = options || {};
    root.__liquidTextOptions = options;
    ensure(root, options);

    if (global.ResizeObserver && !root.__liquidTextObserver) {
      var observer = new ResizeObserver(function () {
        ensure(root, options);
      });
      observer.observe(root);
      root.__liquidTextObserver = observer;
    }

    [60, 240].forEach(function (ms) {
      setTimeout(function () { ensure(root, options); }, ms);
    });
    return root;
  }

  global.LiquidTextTabs = {
    ensure: ensure,
    sync: sync,
    attach: attach
  };
})(window);
