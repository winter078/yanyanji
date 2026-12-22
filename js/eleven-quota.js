/* ElevenLabs 额度卡：读本地存的 API Key，经本站代理 /api/tts/eleven-usage 问订阅用量。
   只显示套餐、已用/总额字符、剩余百分比、重置时间；Key 不落服务端。 */
(function () {
  if (window.__momoElevenQuotaInstalled) return;
  window.__momoElevenQuotaInstalled = true;
  window.__momoElevenQuotaVersion = '20261222-1230a';

  var CONFIG_KEY = 'momo_tts_config_v1';
  var ENDPOINT = '/api/tts/eleven-usage';
  var loading = false;
  var data = null;
  var errorText = '';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function fmtNum(n) {
    n = Number(n);
    if (!isFinite(n)) return '—';
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function fmtTime(v) {
    if (!v) return '—';
    var d = new Date(v);
    if (isNaN(d.getTime())) return '—';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function fmtDay(v) {
    if (!v) return '—';
    var d = new Date(v);
    if (isNaN(d.getTime())) return '—';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '/' + p(d.getDate());
  }

  function readKey() {
    try {
      var cfg = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}') || {};
      return String(cfg.elevenKey || '').trim();
    } catch (e) { return ''; }
  }

  function bodyEl() { return document.getElementById('eleven-quota-body'); }

  function render() {
    var el = bodyEl();
    if (!el) return;
    var key = readKey();
    if (!key) {
      el.innerHTML = '<div class="cq-empty">还没填 ElevenLabs API Key。去「设置 → 角色语音」选 ElevenLabs 填上，这里就能看到本月还能用多少字符。' +
        '<div style="margin-top:9px;"><button type="button" onclick="openPage(\'page-settings-voice\')" style="padding:7px 12px; border-radius:8px; border:1px solid var(--pp-border); background: var(--bg-elevated); color: var(--pp-accent, #62717A); font-size: 11.5px; font-weight: 700; cursor: pointer;">去填 Key</button></div></div>';
      return;
    }
    if (loading) {
      el.innerHTML = '<div class="cq-empty">正在问 ElevenLabs 要用量…</div>';
      return;
    }
    if (errorText) {
      el.innerHTML = '<div class="cq-empty">' + esc(errorText) + '　<button type="button" onclick="window.ElevenQuota&&ElevenQuota.load()" style="padding:4px 9px; border-radius:7px; border:1px solid var(--pp-border); background: var(--bg-elevated); color: var(--pp-accent, #62717A); font-size: 11px; font-weight: 700; cursor: pointer;">重试</button></div>';
      return;
    }
    if (!data) {
      el.innerHTML = '<div class="cq-empty">点右上角刷新拉一次用量。</div>';
      return;
    }
    var remain = Number(data.remainingPercent);
    if (!isFinite(remain)) remain = 100;
    remain = Math.max(0, Math.min(100, Math.round(remain * 10) / 10));
    var low = remain <= 10;
    var html = '' +
      '<div class="cq-row">' +
        '<div class="cq-head">' +
          '<span class="cq-label">本月字符</span>' +
          '<span class="cq-value" data-low="' + (low ? '1' : '0') + '">剩余 ' + remain + '%</span>' +
        '</div>' +
        '<div class="cq-bar"><div class="cq-fill" data-low="' + (low ? '1' : '0') + '" style="width:' + remain + '%"></div></div>' +
        '<div class="cq-meta">已用 ' + esc(fmtNum(data.characterCount)) + ' / ' + esc(fmtNum(data.characterLimit)) + ' 字符 · 重置 ' + esc(fmtDay(data.resetAt)) + '</div>' +
      '</div>';
    if (low) html += '<div class="cq-warn">快用完了，重置前别开自动朗读。</div>';
    html += '<div class="cq-foot">检查于 ' + esc(fmtTime(data.checkedAt)) + ' · 套餐 ' + esc(data.tier || 'unknown') + '</div>';
    el.innerHTML = html;
  }

  function load() {
    var el = bodyEl();
    if (!el) return;
    var key = readKey();
    if (!key) { loading = false; errorText = ''; data = null; render(); return; }
    loading = true;
    errorText = '';
    render();
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: key }),
    })
      .then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, j: j || {} }; });
      })
      .then(function (res) {
        loading = false;
        if (!res.ok || res.j.error) {
          data = null;
          errorText = res.j.error || '没读到用量';
        } else {
          data = res.j;
          errorText = '';
        }
        render();
      })
      .catch(function (e) {
        loading = false;
        data = null;
        errorText = '请求没发出去，检查下网络';
        render();
      });
  }

  window.ElevenQuota = { load: load, render: render };

  function init() {
    var btn = document.getElementById('eleven-quota-refresh');
    if (btn && !btn.__eqBound) {
      btn.__eqBound = true;
      btn.addEventListener('click', function () { load(); });
    }
    render();
    var card = document.getElementById('eleven-quota-card');
    if (card && 'IntersectionObserver' in window && readKey()) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            io.disconnect();
            if (!data && !loading) load();
          }
        });
      }, { rootMargin: '120px' });
      io.observe(card);
    }
    // 兜底：控制台被真正打开时补一次
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      var el = document.getElementById('eleven-quota-card');
      if (el && el.offsetParent !== null) {
        clearInterval(timer);
        if (!data && !loading && readKey()) load();
      } else if (tries > 240) {
        clearInterval(timer);
      }
    }, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
