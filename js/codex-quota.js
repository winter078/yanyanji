/* Codex 额度卡：读取站点根的 codex-quota.json（由 tools/codex-quota.ps1 在本地生成）。
   只展示额度、套餐、重置时间；不含邮箱、账号 ID、token。 */
(function () {
  if (window.__momoCodexQuotaInstalled) return;
  window.__momoCodexQuotaInstalled = true;
  window.__momoCodexQuotaVersion = '20261222-1020a';

  var SRC = 'data/codex-quota.json';
  var loading = false;
  var data = null;
  var errorText = '';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function fmtTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function bodyEl() { return document.getElementById('codex-quota-body'); }

  function windowRow(w) {
    if (!w) return '';
    var remain = Number(w.remainPercent);
    if (!isFinite(remain)) remain = Math.max(0, 100 - Number(w.usedPercent || 0));
    remain = Math.max(0, Math.min(100, Math.round(remain * 10) / 10));
    var label = esc(w.windowLabel || '本期额度');
    var low = remain <= 10;
    return '' +
      '<div class="cq-row">' +
        '<div class="cq-head">' +
          '<span class="cq-label">' + label + '</span>' +
          '<span class="cq-value" data-low="' + (low ? '1' : '0') + '">剩余 ' + remain + '%</span>' +
        '</div>' +
        '<div class="cq-bar"><div class="cq-fill" data-low="' + (low ? '1' : '0') + '" style="width:' + remain + '%"></div></div>' +
        '<div class="cq-meta">重置 ' + esc(fmtTime(w.resetAt)) + '</div>' +
      '</div>';
  }

  function render() {
    var el = bodyEl();
    if (!el) return;
    if (loading) {
      el.innerHTML = '<div class="cq-empty">正在读取额度…</div>';
      return;
    }
    if (!data) {
      el.innerHTML = '<div class="cq-empty">还没拉过额度。在电脑上跑一次 <code>tools\\codex-quota.ps1</code>，再点右上角刷新。</div>';
      return;
    }
    var rows = windowRow(data.primary) + windowRow(data.secondary);
    if (!rows) rows = '<div class="cq-empty">这次没拿到额度窗口数据。</div>';
    var over = data.limitReached ? '<div class="cq-warn">额度已用完，等重置后再用。</div>' : '';
    el.innerHTML = rows + over +
      '<div class="cq-foot">检查于 ' + esc(fmtTime(data.checkedAt)) + ' · 套餐 ' + esc(data.planType || 'unknown') + '</div>';
  }

  function load() {
    var el = bodyEl();
    if (!el) return;
    loading = true;
    errorText = '';
    render();
    fetch(SRC + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) {
        data = j && j.primary ? j : null;
        loading = false;
        render();
      })
      .catch(function (e) {
        data = null;
        loading = false;
        errorText = e && e.message ? e.message : '读取失败';
        render();
      });
  }

  window.CodexQuota = { load: load, render: render };

  function init() {
    var btn = document.getElementById('codex-quota-refresh');
    if (btn && !btn.__cqBound) {
      btn.__cqBound = true;
      btn.addEventListener('click', function () { load(); });
    }
    render();

    // 卡片进入视口时才去取 json，避免每次开页面都请求；隐藏的页面会等打开后再取
    var card = document.getElementById('codex-quota-card');
    if (card && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            io.disconnect();
            if (!data) load();
          }
        });
      }, { rootMargin: '120px' });
      io.observe(card);
    }
    // 兜底：页面被 openPage 打开、卡片真正可见时补一次
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      var el = document.getElementById('codex-quota-card');
      if (el && el.offsetParent !== null) {
        clearInterval(timer);
        if (!data && !loading) load();
      } else if (tries > 240) {
        clearInterval(timer);
      }
    }, 500);
  }

  // 这个脚本是动态注入的，DOMContentLoaded 可能已经过去
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
