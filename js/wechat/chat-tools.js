/* 聊天工具：按聊天保存的免打扰、视频通话背景。
   只负责本地状态和图片压缩，不碰聊天生成与通话布局。 */
(function () {
  "use strict";

  var MUTE_KEY = "momo_chat_mute_v1";
  var VIDEO_BG_KEY = "momo_call_bg_v1";

  function readMap(key) {
    try {
      var raw = localStorage.getItem(key);
      var obj = raw ? JSON.parse(raw) : {};
      return (obj && typeof obj === "object" && !Array.isArray(obj)) ? obj : {};
    } catch (e) {
      return {};
    }
  }

  function writeMap(key, map) {
    try {
      localStorage.setItem(key, JSON.stringify(map || {}));
      return true;
    } catch (e) {
      console.warn("[ChatTools] 保存失败:", e);
      return false;
    }
  }

  function activeId() {
    try {
      if (typeof window.getActiveChatCharId === "function") return String(window.getActiveChatCharId() || "");
    } catch (e) {}
    try {
      if (typeof appData !== "undefined" && appData && appData.activeChatCharId) return String(appData.activeChatCharId);
    } catch (e) {}
    return "";
  }

  function isMuted(charId) {
    var id = String(charId || activeId() || "default");
    var map = readMap(MUTE_KEY);
    return !!map[id];
  }

  function setMuted(charId, muted) {
    var id = String(charId || activeId() || "default");
    var map = readMap(MUTE_KEY);
    if (muted) map[id] = true;
    else delete map[id];
    return writeMap(MUTE_KEY, map);
  }

  function getVideoBg(charId) {
    var id = String(charId || activeId() || "default");
    var map = readMap(VIDEO_BG_KEY);
    return String(map[id] || "");
  }

  function setVideoBg(charId, dataUrl) {
    var id = String(charId || activeId() || "default");
    var map = readMap(VIDEO_BG_KEY);
    if (dataUrl) map[id] = String(dataUrl);
    else delete map[id];
    return writeMap(VIDEO_BG_KEY, map);
  }

  function compressImage(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error("no_file")); return; }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("read_failed")); };
      reader.onload = function (ev) {
        var img = new Image();
        img.onerror = function () { reject(new Error("image_failed")); };
        img.onload = function () {
          try {
            var side = Math.max(1, Number(maxSide) || 720);
            var w = img.naturalWidth || img.width;
            var h = img.naturalHeight || img.height;
            var scale = Math.min(1, side / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * scale));
            var ch = Math.max(1, Math.round(h * scale));
            var canvas = document.createElement("canvas");
            canvas.width = cw;
            canvas.height = ch;
            var ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("no_canvas");
            ctx.drawImage(img, 0, 0, cw, ch);
            resolve(canvas.toDataURL("image/jpeg", Number(quality) || 0.72));
          } catch (err) {
            reject(err);
          }
        };
        img.src = String((ev && ev.target && ev.target.result) || "");
      };
      reader.readAsDataURL(file);
    });
  }

  window.MomoChatTools = {
    activeId: activeId,
    isMuted: isMuted,
    setMuted: setMuted,
    getVideoBg: getVideoBg,
    setVideoBg: setVideoBg,
    compressImage: compressImage
  };
})();
