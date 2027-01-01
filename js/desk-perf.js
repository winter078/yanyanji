/* 真机自检：只有用 ?perf=1 打开小手机时才会出现一个小圆点，点开显示
   节点数 / JS 堆 / 实时帧率 / 占节点最多的页面，可一键复制。
   平时（主屏图标打开）完全不激活，不加任何节点、不跑任何采样。 */
(function () {
  try {
    if (!/[?&]perf=1/.test(location.search)) return;
  } catch (e) { return; }
  if (window.__momPerf) return;
  window.__momPerf = true;

  var open = false;
  var dot, panel, rafId = 0, frames = [], lastT = 0;

  function mk() {
    dot = document.createElement('div');
    dot.id = '__mom_perf_dot';
    dot.textContent = '📊';
    dot.style.cssText = 'position:fixed;right:10px;bottom:96px;z-index:2147483000;width:34px;height:34px;border-radius:17px;' +
      'background:rgba(255,255,255,.92);box-shadow:0 4px 14px rgba(0,0,0,.18);display:flex;align-items:center;' +
      'justify-content:center;font-size:16px;line-height:1;color:#222;user-select:none;-webkit-user-select:none;';
    dot.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
    document.body.appendChild(dot);

    panel = document.createElement('div');
    panel.id = '__mom_perf_panel';
    panel.style.cssText = 'position:fixed;left:8px;right:8px;top:80px;bottom:110px;z-index:2147483000;display:none;' +
      'background:#fafafc;border-radius:18px;box-shadow:0 10px 34px rgba(0,0,0,.22);isolation:isolate;' +
      'padding:14px 14px 10px;overflow:auto;-webkit-overflow-scrolling:touch;font:12px/1.5 -apple-system,"PingFang SC",sans-serif;color:#1c1c1e;';
    panel.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">' +
      '<b style="font-size:14px">性能自检</b>' +
      '<span id="__mom_perf_x" style="padding:2px 10px;border-radius:10px;background:#e8e8ed;font-size:12px">关闭</span></div>' +
      '<pre id="__mom_perf_txt" style="margin:0;white-space:pre-wrap;word-break:break-all;font:11px/1.6 ui-monospace,Menlo,monospace;color:#333"></pre>' +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
      '<div id="__mom_perf_cp" style="flex:1;text-align:center;padding:9px;border-radius:12px;background:#0a84ff;color:#fff;font-size:13px">复制全部</div>' +
      '<div id="__mom_perf_rs" style="flex:1;text-align:center;padding:9px;border-radius:12px;background:#e8e8ed;color:#1c1c1e;font-size:13px">刷新</div></div>';
    document.body.appendChild(panel);
    panel.querySelector('#__mom_perf_x').addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
    panel.querySelector('#__mom_perf_rs').addEventListener('click', function (e) { e.stopPropagation(); paint(); });
    panel.querySelector('#__mom_perf_cp').addEventListener('click', function (e) {
      e.stopPropagation();
      var t = panel.querySelector('#__mom_perf_txt').textContent;
      var done = function (ok) { panel.querySelector('#__mom_perf_cp').textContent = ok ? '已复制' : '复制失败，长按文字选'; };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(false); }); return; }
      } catch (er) {}
      try {
        var ta = document.createElement('textarea');
        ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;';
        document.body.appendChild(ta); ta.select();
        done(document.execCommand('copy')); ta.remove();
      } catch (er2) { done(false); }
    });
  }

  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = ' ' + n; return n; }

  function pageTop() {
    var all = document.querySelectorAll('.view-page');
    var out = [];
    for (var i = 0; i < all.length; i++) out.push({ n: all[i].querySelectorAll('*').length, id: all[i].id || '(无id)' });
    out.sort(function (a, b) { return b.n - a.n; });
    return out.slice(0, 6);
  }

  function heapMb() {
    try {
      if (!performance.memory) return '不可读（Safari 不开放）';
      return Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB';
    } catch (e) { return '不可读'; }
  }

  /* 采样 ms 毫秒内的真实帧间隔：对手感有意义的只有这个 */
  function sampleFrames(ms) {
    var dur = ms || 3200;
    return new Promise(function (res) {
      var fr = [], last = performance.now(), start = last, done = false;
      function finish() {
        if (done) return;
        done = true;
        if (fr.length < 10) { res({ avg: 0, worst: 0, over: 0, n: fr.length, timeout: 1 }); return; }
        var mx = 0, over = 0;
        for (var i = 1; i < fr.length; i++) { if (fr[i] > mx) mx = fr[i]; if (fr[i] > 33) over++; }
        var avg = fr.slice(1).reduce(function (a, b) { return a + b; }, 0) / (fr.length - 1);
        res({ avg: avg, worst: mx, over: over, n: fr.length - 1 });
      }
      function loop() {
        var t = performance.now();
        fr.push(t - last); last = t;
        if (t - start < dur) requestAnimationFrame(loop);
        else finish();
      }
      requestAnimationFrame(loop);
      setTimeout(finish, dur + 1500);
    });
  }

  async function paint() {
    var txt = panel.querySelector('#__mom_perf_txt');
    txt.textContent = '正在采样 4 秒…（这 4 秒里可以在屏幕上划一划，测的就是你划的手感）';
    var f = await sampleFrames(4200);
    var total = document.querySelectorAll('*').length;
    var vis = 0;
    try {
      var vp = document.querySelectorAll('.view-page');
      for (var i = 0; i < vp.length; i++) if (getComputedStyle(vp[i]).display !== 'none') vis++;
    } catch (e) {}
    var sa = window.navigator.standalone ? '主屏App' : 'Safari 标签页';
    var lines = [];
    lines.push('屏幕 ' + Math.round(innerWidth) + '×' + Math.round(innerHeight) + ' @' + (window.devicePixelRatio || 1) + 'x · ' + sa);
    lines.push('节点总数 ' + total + ' · .view-page ' + document.querySelectorAll('.view-page').length + ' 个（当前显示 ' + vis + ' 个）');
    lines.push('JS 堆 ' + heapMb());
    if (f.timeout) lines.push('帧率：采样被页面卡住了（4 秒内连 90 帧都凑不齐）← 这条最可疑');
    else lines.push('帧：平均 ' + f.avg.toFixed(1) + 'ms（≈' + Math.round(1000 / Math.max(1, f.avg)) + 'fps）最差 ' + f.worst.toFixed(0) + 'ms，掉到 33ms 以上 ' + f.over + '/' + f.n + ' 帧');
    lines.push('');
    lines.push('占节点最多的页面：');
    var top = pageTop();
    for (var k = 0; k < top.length; k++) lines.push('  ' + pad(top[k].n, 5) + '  ' + top[k].id);
    lines.push('');
    lines.push('时间 ' + new Date().toLocaleString());
    txt.textContent = lines.join('\n');
  }

  function toggle() {
    open = !open;
    panel.style.display = open ? 'block' : 'none';
    dot.style.opacity = open ? '.35' : '1';
    if (open) paint();
  }

  function boot() {
    if (!document.body) { setTimeout(boot, 200); return; }
    if (document.getElementById('__mom_perf_dot')) return;
    mk();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
  setTimeout(boot, 1200);
})();
