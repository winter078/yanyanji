/* Supabase 跨设备同步：登录同一邮箱，手动上传 / 按需拉取角色、世界书、记忆卡。
   不上传聊天记录、图片、API Key。 */
(function () {
  "use strict";

  var SUPABASE_URL = "https://npeblomtjiuoxdsfunyz.supabase.co";
  var SUPABASE_KEY = "sb_publishable_iBlfANUBUlsnXMQF0_0w7w_HHfmkIvy";
  var TABLE = "momo_sync_snapshots";
  var STATE_KEY = "momo_supabase_sync_v1";
  var VERSION = 1;

  var PREFIXES = [
    "momo_characters",
    "momo_active_char",
    "momo_characters_trash",
    "momo_world_",
    "momo_palace_",
    "momo_memory_",
    "momo_thought_",
    "momo_chat_wb_config_chars_v1"
  ];

  var state = loadState();
  var pulling = false;

  function loadState() {
    try {
      var raw = JSON.parse(localStorage.getItem(STATE_KEY) || "null");
      if (raw && typeof raw === "object") {
        raw.autoPull = raw.autoPull !== false;
        return raw;
      }
    } catch (e) {}
    return { session: null, lastFingerprint: "", lastUploadAt: "", lastCloudAt: "", autoPull: true };
  }

  function saveState() {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function isSyncKey(key) {
    for (var i = 0; i < PREFIXES.length; i++) {
      if (String(key).indexOf(PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  function syncKeys() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && isSyncKey(key)) out.push(key);
      }
    } catch (e) {}
    try {
      var overflow = typeof window.momoGetStorageOverflowKeys === "function"
        ? window.momoGetStorageOverflowKeys()
        : Object.keys(window.momoOverflowCache || {});
      for (var j = 0; j < overflow.length; j++) {
        if (isSyncKey(overflow[j]) && out.indexOf(overflow[j]) === -1) out.push(overflow[j]);
      }
    } catch (e2) {}
    return out.sort();
  }

  function snapshot() {
    var data = {};
    var keys = syncKeys();
    for (var i = 0; i < keys.length; i++) {
      try { data[keys[i]] = localStorage.getItem(keys[i]); } catch (e) {}
    }
    return {
      version: VERSION,
      appBuild: window.__LIVE_BUILD__ || "",
      deviceId: deviceId(),
      savedAt: new Date().toISOString(),
      data: data
    };
  }

  function fingerprint(snap) {
    var text = JSON.stringify((snap && snap.data) || {});
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ("00000000" + (h >>> 0).toString(16)).slice(-8) + "-" + text.length;
  }

  function deviceId() {
    try {
      var saved = localStorage.getItem("momo_supabase_device_id");
      if (saved) return saved;
      var id = "web-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
      localStorage.setItem("momo_supabase_device_id", id);
      return id;
    } catch (e) {
      return "web-unknown";
    }
  }

  function formatTime(value) {
    if (!value) return "还没有";
    try {
      var d = new Date(value);
      if (isNaN(d.getTime())) return value;
      var p = function (n) { return n < 10 ? "0" + n : "" + n; };
      return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
    } catch (e) {
      return value;
    }
  }

  function shortError(err) {
    var msg = "";
    if (err && err.message) msg = err.message;
    else if (typeof err === "string") msg = err;
    if (!msg) msg = "网络请求失败";
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return "连不上 Supabase，检查网络后再试";
    if (/Invalid login credentials/i.test(msg)) return "邮箱或密码不对";
    if (/User already registered/i.test(msg)) return "这个邮箱已经注册过，直接点登录";
    if (/Email not confirmed/i.test(msg)) return "邮箱还没验证，去邮箱点确认链接后再登录";
    if (/Password should be at least/i.test(msg)) return "密码至少 6 位";
    if (/JWT expired/i.test(msg)) return "登录过期了，重新登录一次";
    return msg.length > 120 ? msg.slice(0, 120) + "…" : msg;
  }

  async function readJson(res) {
    var text = await res.text();
    if (!text) return {};
    try { return JSON.parse(text); } catch (e) { return { message: text }; }
  }

  function authError(data, res) {
    var msg = data.error_description || data.msg || data.message || data.error || ("HTTP " + res.status);
    var err = new Error(msg);
    err.status = res.status;
    return err;
  }

  async function authCall(path, body) {
    var res = await fetch(SUPABASE_URL + "/auth/v1" + path, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body || {})
    });
    var data = await readJson(res);
    if (!res.ok) throw authError(data, res);
    return data;
  }

  function applySession(data) {
    if (!data || !data.access_token || !data.user) return false;
    var expiresAt = data.expires_at
      ? Number(data.expires_at) * 1000
      : Date.now() + Math.max(1, Number(data.expires_in || 3600)) * 1000;
    state.session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || "",
      expires_at: expiresAt,
      user: { id: data.user.id, email: data.user.email || "" }
    };
    saveState();
    return true;
  }

  async function ensureSession() {
    var s = state.session;
    if (!s || !s.access_token || !s.user || !s.user.id) throw new Error("请先登录");
    if (s.expires_at && Date.now() > s.expires_at - 60000) {
      if (!s.refresh_token) throw new Error("登录过期了，重新登录一次");
      var data = await authCall("/token?grant_type=refresh_token", { refresh_token: s.refresh_token });
      if (!applySession(data)) throw new Error("登录过期了，重新登录一次");
      s = state.session;
    }
    return s;
  }

  function restHeaders(session, extra) {
    var h = {
      apikey: SUPABASE_KEY,
      Authorization: "Bearer " + session.access_token,
      "Content-Type": "application/json"
    };
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }

  async function getCloudRow() {
    var s = await ensureSession();
    var url = SUPABASE_URL + "/rest/v1/" + TABLE + "?select=payload,updated_at,device_id&user_id=eq." + encodeURIComponent(s.user.id);
    var res = await fetch(url, { headers: restHeaders(s) });
    var data = await readJson(res);
    if (!res.ok) throw new Error(data.message || data.hint || ("HTTP " + res.status));
    return Array.isArray(data) && data.length ? data[0] : null;
  }

  async function login() {
    var emailEl = document.getElementById("supabase-sync-email");
    var passEl = document.getElementById("supabase-sync-password");
    var email = emailEl ? emailEl.value.trim() : "";
    var password = passEl ? passEl.value : "";
    if (!email || !password) return setStatus("先填邮箱和密码");
    setStatus("正在登录…", "");
    try {
      var data = await authCall("/token?grant_type=password", { email: email, password: password });
      if (!applySession(data)) throw new Error("登录返回不完整");
      if (passEl) passEl.value = "";
      refreshView();
      setStatus("登录成功，可以上传或拉取了", "ok");
      autoPullIfClean(true);
    } catch (err) {
      setStatus(shortError(err), "err");
    }
  }

  async function signup() {
    var emailEl = document.getElementById("supabase-sync-email");
    var passEl = document.getElementById("supabase-sync-password");
    var email = emailEl ? emailEl.value.trim() : "";
    var password = passEl ? passEl.value : "";
    if (!email || !password) return setStatus("先填邮箱和密码");
    if (password.length < 6) return setStatus("密码至少 6 位", "err");
    setStatus("正在注册…", "");
    try {
      var data = await authCall("/signup", { email: email, password: password });
      if (data.access_token && applySession(data)) {
        if (passEl) passEl.value = "";
        refreshView();
        setStatus("注册成功，已自动登录", "ok");
        autoPullIfClean(true);
      } else {
        setStatus("注册成功，但需要去邮箱点确认链接后才能登录", "warn");
      }
    } catch (err) {
      setStatus(shortError(err), "err");
    }
  }

  async function logout() {
    var s = state.session;
    if (s && s.access_token) {
      try {
        await fetch(SUPABASE_URL + "/auth/v1/logout", {
          method: "POST",
          headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + s.access_token }
        });
      } catch (e) {}
    }
    state.session = null;
    state.lastFingerprint = "";
    state.lastUploadAt = "";
    state.lastCloudAt = "";
    saveState();
    refreshView();
    setStatus("已退出登录；本机数据没动", "");
  }

  async function upload() {
    if (pulling) return;
    var snap = snapshot();
    var fp = fingerprint(snap);
    var payloadText = JSON.stringify(snap);
    if (payloadText.length > 4 * 1024 * 1024) return setStatus("数据超过 4MB，先清理一些图片或旧记忆再上传", "err");
    setStatus("正在上传…", "");
    try {
      var s = await ensureSession();
      var body = {
        user_id: s.user.id,
        payload: snap,
        device_id: snap.deviceId,
        updated_at: new Date().toISOString()
      };
      var res = await fetch(SUPABASE_URL + "/rest/v1/" + TABLE + "?on_conflict=user_id", {
        method: "POST",
        headers: restHeaders(s, { Prefer: "resolution=merge-duplicates,return=representation" }),
        body: JSON.stringify(body)
      });
      var data = await readJson(res);
      if (!res.ok) throw new Error(data.message || data.hint || ("HTTP " + res.status));
      state.lastUploadAt = (Array.isArray(data) && data[0] && data[0].updated_at) || body.updated_at;
      state.lastCloudAt = state.lastUploadAt;
      state.lastFingerprint = fp;
      saveState();
      refreshView();
      setStatus("已上传到云端：" + formatTime(state.lastUploadAt), "ok");
    } catch (err) {
      setStatus("上传失败：" + shortError(err), "err");
    }
  }

  async function pull(opts) {
    opts = opts || {};
    if (pulling) return;
    pulling = true;
    setStatus("正在检查云端…", "");
    try {
      var cloud = await getCloudRow();
      if (!cloud || !cloud.payload) {
        setStatus("云端还没有备份，先点「上传本机」", "warn");
        return;
      }
      var cloudData = cloud.payload && cloud.payload.data;
      if (!cloudData || typeof cloudData !== "object") throw new Error("云端备份格式不对");
      if (!Object.keys(cloudData).length) {
        setStatus("云端备份是空的，没有拉取", "warn");
        return;
      }
      var cloudFp = fingerprint(cloud.payload);
      var localFp = fingerprint(snapshot());
      var localChanged = !!state.lastFingerprint && localFp !== state.lastFingerprint;
      if (!opts.force && localChanged) {
        var ok = window.confirm("本机有还没上传的修改。继续拉取会用云端覆盖本机的角色、世界书和记忆，确定吗？");
        if (!ok) {
          setStatus("已取消拉取，本机数据没动", "warn");
          return;
        }
      }
      if (cloudFp === localFp) {
        state.lastFingerprint = cloudFp;
        state.lastCloudAt = cloud.updated_at || "";
        saveState();
        refreshView();
        setStatus("云端和本机已经一致", "ok");
        return;
      }
      // 只改白名单里的键，不碰聊天、图片、API Key
      var current = syncKeys();
      for (var i = 0; i < current.length; i++) {
        if (!Object.prototype.hasOwnProperty.call(cloudData, current[i])) {
          try { localStorage.removeItem(current[i]); } catch (e) {}
        }
      }
      var keys = Object.keys(cloudData);
      for (var j = 0; j < keys.length; j++) {
        if (!isSyncKey(keys[j])) continue;
        try { localStorage.setItem(keys[j], String(cloudData[keys[j]])); } catch (e) {}
      }
      state.lastFingerprint = cloudFp;
      state.lastCloudAt = cloud.updated_at || "";
      saveState();
      setStatus("已拉取云端备份，正在重载页面…", "ok");
      if (!opts.noReload) setTimeout(function () { location.reload(); }, 600);
    } catch (err) {
      setStatus("拉取失败：" + shortError(err), "err");
    } finally {
      pulling = false;
    }
  }

  async function autoPullIfClean(fromLogin) {
    if (!state.session || !state.autoPull || pulling) return;
    if (!state.lastFingerprint) return; // 第一次登录不自动覆盖本机
    try {
      var cloud = await getCloudRow();
      if (!cloud || !cloud.payload) return;
      if (state.lastCloudAt && new Date(cloud.updated_at).getTime() <= new Date(state.lastCloudAt).getTime()) return;
      var localFp = fingerprint(snapshot());
      if (localFp !== state.lastFingerprint) return; // 本机有改动，等用户手动拉
      await pull({ force: true });
    } catch (e) {
      if (fromLogin) setStatus("自动检查云端失败：" + shortError(e), "warn");
    }
  }

  function setStatus(text, tone) {
    var el = document.getElementById("supabase-sync-status");
    if (!el) return;
    el.textContent = text || "";
    el.style.color = tone === "err" ? "var(--danger-primary, #d33)" : tone === "ok" ? "var(--success-primary, #07c160)" : "var(--color-text-secondary, #666)";
  }

  function refreshView() {
    var loginBox = document.getElementById("supabase-sync-login");
    var accountBox = document.getElementById("supabase-sync-account");
    var actionsBox = document.getElementById("supabase-sync-actions");
    var badge = document.getElementById("supabase-sync-badge");
    var emailOut = document.getElementById("supabase-sync-email-out");
    var cloudOut = document.getElementById("supabase-sync-cloud-out");
    var session = state.session;
    var logged = !!(session && session.user && session.user.id && session.access_token);
    if (loginBox) loginBox.style.display = logged ? "none" : "block";
    if (accountBox) accountBox.style.display = logged ? "block" : "none";
    if (actionsBox) actionsBox.style.display = logged ? "block" : "none";
    if (badge) {
      badge.textContent = logged ? "已登录" : "未登录";
      badge.style.color = logged ? "var(--success-primary, #07c160)" : "var(--color-text-secondary, #666)";
    }
    if (emailOut) emailOut.textContent = logged ? (session.user.email || "已登录") : "";
    if (cloudOut) cloudOut.textContent = state.lastCloudAt ? ("云端更新：" + formatTime(state.lastCloudAt)) : "云端还没备份";
    renderAutoPull();
  }

  function panelHtml() {
    var inputStyle = "width:100%;box-sizing:border-box;padding:9px 11px;border-radius:10px;border:1px solid var(--color-border);background:var(--bg-elevated);color:var(--color-text-primary);font-size:12px;outline:none;";
    var btnPrimary = "flex:1;padding:9px;border-radius:10px;border:1px solid var(--color-text-primary,#111);background:var(--color-text-primary,#111);color:var(--bg-elevated,#fff);font-size:12px;font-weight:700;cursor:pointer;";
    var btnSecondary = "flex:1;padding:9px;border-radius:10px;border:1px solid var(--color-border);background:var(--bg-elevated);color:var(--color-text-primary);font-size:12px;font-weight:700;cursor:pointer;";
    return '' +
      '<div class="form-group-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">' +
          '<div style="min-width:0;">' +
            '<div class="form-label-title" style="margin-bottom:4px;">跨设备同步</div>' +
            '<div style="font-size:11px;color:var(--color-text-secondary);line-height:1.5;">电脑和手机登录同一个邮箱，角色卡、世界书、记忆卡就能互相同步。聊天记录、图片和 API Key 不同步。</div>' +
          '</div>' +
          '<span id="supabase-sync-badge" style="flex-shrink:0;padding:3px 8px;border-radius:999px;border:1px solid var(--color-border);background:var(--bg-elevated);font-size:10px;font-weight:700;">未登录</span>' +
        '</div>' +

        '<div id="supabase-sync-login" style="margin-top:12px;">' +
          '<div style="font-size:10.5px;color:var(--color-text-secondary);margin:0 2px 4px;">邮箱</div>' +
          '<input id="supabase-sync-email" type="email" inputmode="email" autocomplete="email" placeholder="你的邮箱" style="' + inputStyle + '" />' +
          '<div style="font-size:10.5px;color:var(--color-text-secondary);margin:9px 2px 4px;">密码</div>' +
          '<input id="supabase-sync-password" type="password" autocomplete="current-password" placeholder="至少 6 位" style="' + inputStyle + '" />' +
          '<div style="display:flex;gap:8px;margin-top:10px;">' +
            '<button type="button" onclick="SupabaseSync.login()" style="' + btnPrimary + '">登录</button>' +
            '<button type="button" onclick="SupabaseSync.signup()" style="' + btnSecondary + '">注册</button>' +
          '</div>' +
          '<div style="font-size:10px;color:var(--color-text-secondary);line-height:1.5;margin-top:7px;">第一次用先点「注册」，注册成功后会自动登录；以后两台设备都点「登录」。</div>' +
        '</div>' +

        '<div id="supabase-sync-account" style="display:none;margin-top:12px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;border-radius:12px;background:var(--glass-soft);border:1px solid var(--color-border);">' +
            '<div style="min-width:0;font-size:11.5px;color:var(--color-text-secondary);line-height:1.45;">已登录 <b id="supabase-sync-email-out" style="color:var(--color-text-primary);font-weight:600;"></b></div>' +
            '<button type="button" onclick="SupabaseSync.logout()" style="flex-shrink:0;padding:5px 9px;border-radius:8px;border:1px solid var(--color-border);background:var(--bg-elevated);color:var(--color-text-secondary);font-size:10.5px;cursor:pointer;">退出</button>' +
          '</div>' +
          '<div id="supabase-sync-cloud-out" style="font-size:10.5px;color:var(--color-text-secondary);line-height:1.45;margin-top:8px;">云端还没备份</div>' +
          '<div id="supabase-sync-actions" style="display:none;margin-top:10px;">' +
            '<div style="display:flex;gap:8px;">' +
              '<button type="button" onclick="SupabaseSync.upload()" style="' + btnPrimary + '">上传本机</button>' +
              '<button type="button" onclick="SupabaseSync.pull()" style="' + btnSecondary + '">从云端拉取</button>' +
            '</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;padding:9px 10px;border-radius:10px;background:var(--glass-soft);border:1px solid var(--color-border);">' +
              '<span style="font-size:11px;color:var(--color-text-secondary);line-height:1.45;">打开小手机时，如果本机没改过，自动拉云端最新</span>' +
              '<button type="button" id="supabase-sync-autopull" onclick="SupabaseSync.toggleAutoPull()" aria-label="自动拉取" style="flex-shrink:0;width:42px;height:24px;border-radius:999px;border:1px solid var(--color-border);background:var(--color-border);position:relative;padding:0;cursor:pointer;transition:background .18s ease;">' +
                '<span style="position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.18);transition:transform .18s ease;"></span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div id="supabase-sync-status" style="font-size:10.5px;color:var(--color-text-secondary);line-height:1.5;margin-top:9px;">先登录，再决定上传还是拉取。</div>' +
        '<div style="font-size:10px;color:var(--color-text-secondary);line-height:1.5;margin-top:6px;">同步只走 Supabase 云端；上传会覆盖云端上一份快照，拉取会覆盖本机这几类数据。有未上传改动时会先问你再覆盖。</div>' +
      '</div>';
  }

  function renderAutoPull() {
    var el = document.getElementById("supabase-sync-autopull");
    if (!el) return;
    var on = state.autoPull !== false;
    el.style.background = on ? "var(--success-primary, #07c160)" : "var(--color-border)";
    var knob = el.firstElementChild;
    if (knob) knob.style.transform = on ? "translateX(18px)" : "translateX(0)";
    el.setAttribute("aria-checked", on ? "true" : "false");
  }

  function setAutoPull(on) {
    state.autoPull = !!on;
    saveState();
    renderAutoPull();
  }

  function toggleAutoPull() {
    setAutoPull(state.autoPull === false);
  }

  function boot() {
    refreshView();
    renderAutoPull();
    setTimeout(function () { autoPullIfClean(false); }, 1800);
  }

  window.SupabaseSync = {
    panelHtml: panelHtml,
    refreshView: function () {
      refreshView();
      renderAutoPull();
    },
    login: login,
    signup: signup,
    logout: logout,
    upload: upload,
    pull: pull,
    setAutoPull: setAutoPull,
    toggleAutoPull: toggleAutoPull,
    schedule: function () {
      // archive 等本地写入后的钩子：不自动上传，只提示
      if (!state.session) return;
      if (document.getElementById("page-settings-sync")) refreshView();
    },
    _state: state,
    _snapshot: snapshot
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
