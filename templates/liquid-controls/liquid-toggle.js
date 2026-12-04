/* LiquidToggle：给现有 .ios-toggle-switch 加“拇指拉伸 + 弹簧回位”
   不接管点击，也不改现有 active 状态逻辑，只观察 class 变化。 */
(function () {
  "use strict";

  var bound = "__liquidToggleBound";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function bindSwitch(el) {
    if (!el || el.dataset[bound]) return;
    var thumb = el.querySelector(".ios-toggle-thumb");
    if (!thumb) return;

    el.dataset[bound] = "1";
    el.classList.add("liquid-toggle");

    var baseW = 27;
    var travel = 20;
    var raf = 0;
    var pending = 0;
    var animating = false;
    var state = { x: 0, w: 27, vx: 0, vw: 0 };

    function measure() {
      var rect = thumb.getBoundingClientRect();
      if (rect.width > 4) baseW = rect.width;
      var trackW = el.clientWidth || 51;
      travel = Math.max(0, trackW - baseW - 4);
      if (!animating) {
        state.w = baseW;
        state.x = el.classList.contains("active") ? travel : 0;
      }
    }

    function targetX() {
      return el.classList.contains("active") ? travel : 0;
    }

    function paint() {
      thumb.style.width = state.w.toFixed(2) + "px";
      thumb.style.transform = "translate3d(" + state.x.toFixed(2) + "px,0,0)";
    }

    function clearPaint() {
      thumb.style.width = "";
      thumb.style.transform = "";
    }

    function settle(toX, toW) {
      state.x = toX;
      state.w = toW;
      paint();
      animating = false;
      window.clearTimeout(pending);
      // 交回 CSS，active 的 translateX(20px) 仍然由原始样式接管
      window.setTimeout(function () {
        if (!animating) clearPaint();
      }, 20);
    }

    function animateTo(toX, toW) {
      if (reduceMotion) {
        settle(toX, toW);
        return;
      }
      window.clearTimeout(pending);
      window.cancelAnimationFrame(raf);
      animating = true;
      var last = performance.now();
      var kX = 238, dX = 25;
      var kW = 180, dW = 20;

      function frame(now) {
        var dt = clamp((now - last) / 1000, 0.008, 0.032);
        last = now;

        var ax = (toX - state.x) * kX - state.vx * dX;
        var aw = (toW - state.w) * kW - state.vw * dW;
        state.vx += ax * dt;
        state.vw += aw * dt;
        state.x += state.vx * dt;
        state.w += state.vw * dt;

        if (Math.abs(toX - state.x) < 0.35 && Math.abs(state.vx) < 1.2 &&
            Math.abs(toW - state.w) < 0.35 && Math.abs(state.vw) < 1.2) {
          settle(toX, toW);
          return;
        }
        paint();
        raf = window.requestAnimationFrame(frame);
      }
      raf = window.requestAnimationFrame(frame);
    }

    function onPress() {
      measure();
      window.clearTimeout(pending);
      window.cancelAnimationFrame(raf);
      animating = true;
      var grow = Math.min(10, Math.max(6, baseW * 0.30));
      state.w = baseW + grow;
      state.x = el.classList.contains("active") ? Math.max(0, travel - grow) : 0;
      state.vx = 0;
      state.vw = 0;
      paint();
    }

    function onRelease() {
      if (!animating) return;
      // 等 click 先改 class；如果 class 没变，再回原目标
      window.clearTimeout(pending);
      pending = window.setTimeout(function () {
        animateTo(targetX(), baseW);
      }, 85);
    }

    el.addEventListener("pointerdown", onPress, { passive: true });
    el.addEventListener("pointerup", onRelease, { passive: true });
    el.addEventListener("pointercancel", onRelease, { passive: true });
    el.addEventListener("pointerleave", function () {
      if (animating) onRelease();
    }, { passive: true });

    var observer = new MutationObserver(function () {
      var to = targetX();
      if (!animating && Math.abs(to - state.x) < 0.5) return;
      window.clearTimeout(pending);
      if (Math.abs(to - state.x) > 0.5 || Math.abs(baseW - state.w) > 0.5) {
        animateTo(to, baseW);
      }
    });
    observer.observe(el, { attributes: true, attributeFilter: ["class"] });

    window.addEventListener("resize", function () {
      measure();
      if (!animating) {
        state.x = targetX();
        state.w = baseW;
        clearPaint();
      }
    });

    measure();
    state.x = targetX();
    state.w = baseW;
    clearPaint();
  }

  function bindAll(root) {
    var list = (root || document).querySelectorAll(".ios-toggle-switch");
    Array.prototype.forEach.call(list, bindSwitch);
  }

  function boot() {
    bindAll(document);
    if (window.MutationObserver) {
      var mo = new MutationObserver(function (records) {
        records.forEach(function (r) {
          Array.prototype.forEach.call(r.addedNodes || [], function (node) {
            if (node.nodeType !== 1) return;
            if (node.classList && node.classList.contains("ios-toggle-switch")) bindSwitch(node);
            if (node.querySelectorAll) bindAll(node);
          });
        });
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  window.LiquidToggle = { bind: bindSwitch, bindAll: bindAll };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
