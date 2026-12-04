/*!
 * LiquidTabs — 可复用的液态胶囊 Tab
 * 无依赖，直接用：new LiquidTabs(root, options)
 *
 * 特性：
 *  - 拖拽时按速度拉伸，松手弹簧回位
 *  - 轨道两端有橡皮筋阻尼，不会硬撞边界
 *  - 可选让内容轻微跟手 + 淡出（contentFollow / contentFade）
 *  - 点按、快速轻扫、目标 Tab 高亮
 */
(function (global) {
  'use strict';

  var DEFAULTS = {
    pill: '.liquid-tabs-pill',
    buttons: '.liquid-tab',
    initial: 0,
    maxStretch: 1.45,
    stretchSpeed: 22,
    displaceFactor: 0.30,
    edgeMax: 8,
    edgeResist: 0.34,
    content: null,
    contentFollow: 3,
    contentFade: 0.035,
    springStiffness: 205,
    springDamping: 19,
    maxSpringMs: 760,
    tapSlop: 6,
    flickVelocity: 18,
    bindClicks: true,
    readyClass: 'is-ready',
    activeClass: 'is-active',
    underClass: 'is-under',
    onPaint: null,
    onChange: null,
    onActiveTap: null
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function assign(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i];
      if (!src) continue;
      for (var key in src) {
        if (Object.prototype.hasOwnProperty.call(src, key)) target[key] = src[key];
      }
    }
    return target;
  }

  function resolveElement(value, scope) {
    if (!value) return null;
    if (typeof value === 'string') {
      return (scope || document).querySelector(value);
    }
    return value;
  }

  function LiquidTabs(root, options) {
    if (!(this instanceof LiquidTabs)) return new LiquidTabs(root, options);
    this.root = resolveElement(root);
    if (!this.root) throw new Error('LiquidTabs: root not found');
    this.options = assign({}, DEFAULTS, options || {});
    this.pill = resolveElement(this.options.pill, this.root);
    if (!this.pill) throw new Error('LiquidTabs: pill not found');
    this.buttons = Array.prototype.slice.call(
      this.root.querySelectorAll(this.options.buttons)
    );
    if (this.buttons.length < 2) throw new Error('LiquidTabs: need at least two buttons');
    this.content = resolveElement(this.options.content);

    this.index = clamp(Number(this.options.initial) || 0, 0, this.buttons.length - 1);
    this.geom = [];
    this.pillWidth = 0;
    this.pointerId = null;
    this.dragging = false;
    this.pending = false;
    this.animating = false;
    this.suppressClickUntil = 0;
    this.dragRaf = 0;
    this.springRaf = 0;
    this.baseX = 0;
    this.lastX = 0;
    this.lastTime = 0;
    this.vx = 0;
    this.stretch = 1;
    this.x = 0;
    this.targetX = 0;

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onClick = this._onClick.bind(this);
    this._onResize = this._onResize.bind(this);

    this.root.addEventListener('pointerdown', this._onPointerDown);
    this.root.addEventListener('pointermove', this._onPointerMove);
    this.root.addEventListener('pointerup', this._onPointerUp);
    this.root.addEventListener('pointercancel', this._onPointerUp);
    this.root.addEventListener('click', this._onClick);
    window.addEventListener('resize', this._onResize);

    this._measure();
    this.setActive(this.index, { silent: true, animate: false });
    if (this.options.readyClass) this.root.classList.add(this.options.readyClass);
    if (window.ResizeObserver) {
      this._resizeObserver = new ResizeObserver(this._onResize);
      this._resizeObserver.observe(this.root);
    }
  }

  LiquidTabs.prototype._measure = function () {
    var rootWidth = this.root.getBoundingClientRect().width;
    if (!rootWidth) return false;
    this.geom = this.buttons.map(function (btn) {
      return {
        left: btn.offsetLeft,
        top: btn.offsetTop,
        width: btn.offsetWidth,
        height: btn.offsetHeight,
        center: btn.offsetLeft + btn.offsetWidth / 2
      };
    });
    this.pillWidth = this.pill.offsetWidth || (this.geom[0] && this.geom[0].width) || 0;
    if (this.geom[0] && this.geom[0].width) {
      this.pillWidth = this.geom[0].width;
      this.pill.style.width = this.pillWidth + 'px';
      this.pill.style.top = this.geom[0].top + 'px';
      this.pill.style.height = this.geom[0].height + 'px';
    }
    return this.geom.length > 1 && this.pillWidth > 0;
  };

  LiquidTabs.prototype._setPill = function (x, sx, sy) {
    this.x = x;
    this.stretch = sx;
    this.pill.style.opacity = '1';
    this.pill.style.transform =
      'translate3d(' + x.toFixed(2) + 'px,0,0) scaleX(' + sx.toFixed(4) +
      ') scaleY(' + (sy == null ? 1 : sy).toFixed(4) + ')';
    if (typeof this.options.onPaint === 'function') {
      this.options.onPaint(this.pill, sx, sy, x);
    }
  };

  LiquidTabs.prototype.repaint = function () {
    this._setPill(this.x, this.stretch, 1 - Math.max(0, this.stretch - 1) * 0.04);
    return this;
  };

  LiquidTabs.prototype._safeBounds = function (sx) {
    var extra = this.pillWidth * Math.max(0, sx - 1) / 2;
    var first = this.geom[0];
    var last = this.geom[this.geom.length - 1];
    var min = first.left + extra;
    var max = last.left - extra;
    return { min: min, max: max };
  };

  // 越过轨道两端时，视觉位移按 edgeResist 打折，最多 edgeMax 像素。
  LiquidTabs.prototype._rubber = function (x, sx) {
    var b = this._safeBounds(sx);
    if (b.min >= b.max) return (b.min + b.max) / 2;
    if (x < b.min) {
      return b.min - Math.min(this.options.edgeMax, (b.min - x) * this.options.edgeResist);
    }
    if (x > b.max) {
      return b.max + Math.min(this.options.edgeMax, (x - b.max) * this.options.edgeResist);
    }
    return clamp(x, b.min, b.max);
  };

  LiquidTabs.prototype._nearestIndex = function (x) {
    var center = x + this.pillWidth / 2;
    var best = 0;
    var bestDist = Infinity;
    this.geom.forEach(function (g, i) {
      var d = Math.abs(center - g.center);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    return best;
  };

  LiquidTabs.prototype._updateUnder = function (x) {
    var idx = this._nearestIndex(x);
    var self = this;
    this.buttons.forEach(function (btn, i) {
      btn.classList.toggle(self.options.underClass, i === idx && i !== self.index);
    });
  };

  LiquidTabs.prototype._clearUnder = function () {
    var self = this;
    this.buttons.forEach(function (btn) {
      btn.classList.remove(self.options.underClass);
    });
  };

  LiquidTabs.prototype._contentDuringDrag = function (x) {
    if (!this.content) return;
    var follow = this.options.contentFollow;
    var fade = this.options.contentFade;
    if (!follow && !fade) return;
    var dx = x - this.baseX;
    var shift = clamp(dx * 0.06, -follow, follow);
    var opacity = 1;
    if (fade) {
      opacity = 1 - Math.min(fade, Math.abs(dx) / Math.max(1, this.pillWidth) * (fade * 2));
    }
    this.content.style.transition = 'none';
    this.content.style.transform = 'translate3d(' + shift.toFixed(2) + 'px,0,0)';
    this.content.style.opacity = opacity.toFixed(3);
  };

  LiquidTabs.prototype._contentReset = function (animate) {
    if (!this.content) return;
    if (animate) {
      this.content.style.transition =
        'transform 260ms cubic-bezier(.2,.9,.3,1.06), opacity 220ms ease';
    } else {
      this.content.style.transition = 'none';
    }
    this.content.style.transform = 'translate3d(0,0,0)';
    this.content.style.opacity = '1';
  };

  LiquidTabs.prototype._dragFrame = function () {
    var self = this;
    cancelAnimationFrame(this.dragRaf);
    var renderX = this.x;
    var last = performance.now();

    function frame(now) {
      if (!self.dragging) return;
      var dt = Math.min(Math.max((now - last) / 16.667, 0.25), 2.5);
      last = now;

      renderX += (self.targetX - renderX) * (1 - Math.pow(0.66, dt));
      self.vx *= Math.pow(0.90, dt);
      var displacement = Math.min(
        Math.abs(self.targetX - self.baseX) / Math.max(1, self.pillWidth) * self.options.displaceFactor,
        0.18
      );
      var targetStretch = 1 + Math.max(
        displacement,
        Math.min(Math.abs(self.vx) / self.options.stretchSpeed, self.options.maxStretch - 1)
      );
      self.stretch += (targetStretch - self.stretch) * (1 - Math.pow(0.45, dt));

      var sx = self.stretch;
      var sy = 1 - (sx - 1) * 0.04;
      renderX = self._rubber(renderX, sx);
      self._setPill(renderX, sx, sy);
      self._updateUnder(renderX);
      self._contentDuringDrag(renderX);
      self.dragRaf = requestAnimationFrame(frame);
    }
    this.dragRaf = requestAnimationFrame(frame);
  };

  LiquidTabs.prototype._springTo = function (target, initialVelocity) {
    var self = this;
    cancelAnimationFrame(this.dragRaf);
    cancelAnimationFrame(this.springRaf);
    this.animating = true;
    var pos = this.x;
    var vel = initialVelocity || 0;
    var residue = Math.max(0, this.stretch - 1);
    var residueVel = 0;
    var last = performance.now();
    var started = last;

    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.032);
      last = now;
      var accel = -self.options.springStiffness * (pos - target) - self.options.springDamping * vel;
      vel += accel * dt;
      pos += vel * dt;

      var stretchAccel = -300 * residue - 28 * residueVel;
      residueVel += stretchAccel * dt;
      residue += residueVel * dt;
      var motionLift = Math.min(Math.abs(vel) / 760, 0.16);
      var lift = clamp(residue + motionLift, 0, self.options.maxStretch - 1);
      var sx = 1 + lift;

      self._setPill(self._rubber(pos, sx), sx, 1 - lift * 0.04);
      if (
        (Math.abs(vel) < 10 && Math.abs(pos - target) < 0.5 && Math.abs(residue) < 0.006) ||
        now - started > self.options.maxSpringMs
      ) {
        self._setPill(target, 1, 1);
        self.animating = false;
        self._contentReset(true);
        return;
      }
      self.springRaf = requestAnimationFrame(frame);
    }
    this.springRaf = requestAnimationFrame(frame);
  };

  LiquidTabs.prototype._onPointerDown = function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!this._measure()) return;

    var hit = e.target && e.target.closest ? e.target.closest(this.options.buttons) : null;
    var index = hit ? this.buttons.indexOf(hit) : -1;
    // 点未选中的 Tab 交给 click，不从这里拖，避免胶囊跳位。
    if (index >= 0 && index !== this.index) return;

    cancelAnimationFrame(this.dragRaf);
    cancelAnimationFrame(this.springRaf);
    this.animating = false;
    this.pointerId = e.pointerId;
    this.pending = true;
    this.dragging = false;
    this.baseX = this.geom[this.index].left;
    this.x = this.baseX;
    this.targetX = this.baseX;
    this.lastX = e.clientX;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.lastTime = performance.now();
    this.vx = 0;
    this.dragStarted = false;
    this.stretch = 1;
    this.root.classList.remove('is-dragging');
    this._clearUnder();
    try { this.root.setPointerCapture(e.pointerId); } catch (err) {}
  };

  LiquidTabs.prototype._onPointerMove = function (e) {
    if (!this.pending || e.pointerId !== this.pointerId) return;
    var totalDx = e.clientX - this.startX;
    var dx = e.clientX - this.lastX;
    if (!this.dragging && Math.abs(totalDx) > this.options.tapSlop) {
      this.dragging = true;
      this.root.classList.add('is-dragging');
      this._contentDuringDrag(this.x);
    }
    if (!this.dragging) return;
    this.vx = dx;
    this.targetX = this.baseX + totalDx;
    this.lastX = e.clientX;
    if (!this.dragStarted) {
      this.dragStarted = true;
      this._dragFrame();
    }
    e.preventDefault();
  };

  LiquidTabs.prototype._onPointerUp = function (e) {
    if (e.pointerId !== this.pointerId) return;
    var wasDragging = this.dragging;
    var moved = this.dragStarted ? this.x - this.baseX : 0;
    this.pending = false;
    this.dragging = false;
    this.pointerId = null;
    this.root.classList.remove('is-dragging');
    this.dragStarted = false;

    if (!wasDragging) {
      if (typeof this.options.onActiveTap === 'function') {
        this.suppressClickUntil = performance.now() + 420;
        this.options.onActiveTap(this.index, { source: 'tap' });
      }
      this._contentReset(false);
      return;
    }

    this.suppressClickUntil = performance.now() + 420;
    var targetIndex = this._nearestIndex(this.x);
    if (Math.abs(moved) < 4) targetIndex = this.index;
    this._commit(targetIndex);
    this._springTo(this.geom[targetIndex].left, this.vx * 16);
  };

  LiquidTabs.prototype._onClick = function (e) {
    if (performance.now() < this.suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!this.options.bindClicks) return;
    var hit = e.target && e.target.closest ? e.target.closest(this.options.buttons) : null;
    if (!hit) return;
    var index = this.buttons.indexOf(hit);
    if (index < 0 || index === this.index) return;
    e.preventDefault();
    this.setActive(index, { animate: true, source: 'tap' });
  };

  LiquidTabs.prototype._onResize = function () {
    if (this.dragging || this.animating) return;
    if (!this._measure()) return;
    this.setActive(this.index, { silent: true, animate: false });
  };

  LiquidTabs.prototype._commit = function (index) {
    if (index === this.index) {
      this._clearUnder();
      return;
    }
    this.index = index;
    var activeClass = this.options.activeClass;
    var underClass = this.options.underClass;
    this.buttons.forEach(function (btn, i) {
      btn.classList.toggle(activeClass, i === index);
      btn.classList.remove(underClass);
    });
    if (typeof this.options.onChange === 'function') {
      this.options.onChange(index, { source: 'drag' });
    }
  };

  LiquidTabs.prototype.setActive = function (index, opts) {
    opts = opts || {};
    index = clamp(Number(index), 0, this.buttons.length - 1);
    if (!this._measure()) return this;
    var changed = index !== this.index;
    if (!changed && opts.animate !== false && !opts.force) return this;
    this.index = index;
    var activeClass = this.options.activeClass;
    var underClass = this.options.underClass;
    this.buttons.forEach(function (btn, i) {
      btn.classList.toggle(activeClass, i === index);
      btn.classList.remove(underClass);
    });
    var target = this.geom[index].left;
    if (opts.animate === false) {
      cancelAnimationFrame(this.dragRaf);
      cancelAnimationFrame(this.springRaf);
      this.animating = false;
      this._setPill(target, 1, 1);
      this._contentReset(false);
    } else {
      this._springTo(target, 0);
    }
    if (changed && opts.silent !== true && typeof this.options.onChange === 'function') {
      this.options.onChange(index, { source: opts.source || 'api' });
    }
    return this;
  };

  LiquidTabs.prototype.refresh = function () {
    this._measure();
    this.setActive(this.index, { silent: true, animate: false });
    return this;
  };

  LiquidTabs.prototype.destroy = function () {
    cancelAnimationFrame(this.dragRaf);
    cancelAnimationFrame(this.springRaf);
    this.root.removeEventListener('pointerdown', this._onPointerDown);
    this.root.removeEventListener('pointermove', this._onPointerMove);
    this.root.removeEventListener('pointerup', this._onPointerUp);
    this.root.removeEventListener('pointercancel', this._onPointerUp);
    this.root.removeEventListener('click', this._onClick);
    window.removeEventListener('resize', this._onResize);
    if (this._resizeObserver) { this._resizeObserver.disconnect(); this._resizeObserver = null; }
    this.root.classList.remove(this.options.readyClass || '', 'is-dragging');
    this._clearUnder();
  };

  global.LiquidTabs = LiquidTabs;
})(window);
