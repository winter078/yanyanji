/* ==========================================================================
   角色视角聊天截图
   - 只截最近 N 条文字/图片，按“角色自己的手机”视角排：角色在右，用户在左
   - 纯 Canvas 离屏绘制，不打开新页面、不依赖 Playwright
   - 截完存进当前角色的相簿，再作为一张普通图片消息发进聊天
   ========================================================================== */
(function () {
  'use strict';

  var W = 360;
  var PAD = 14;
  var HEADER_H = 88;
  var FOOTER_H = 58;
  var MIN_H = 640;
  var MAX_MESSAGES = 12;
  var DEFAULT_MESSAGES = 6;
  var FONT = '15px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
  var SMALL_FONT = '11px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';

  function app() {
    try {
      if (typeof appData !== 'undefined' && appData) return appData;
    } catch (e) {}
    return window.appData || {};
  }

  function activeChar() {
    try {
      return (typeof window.getActiveCharacter === 'function') ? window.getActiveCharacter() : null;
    } catch (e) {
      return null;
    }
  }

  function charName() {
    var c = activeChar();
    return String((c && c.name) || app().botRemark || '角色').trim() || '角色';
  }

  function userName() {
    var a = app();
    return String(a.userNickname || (a.hero && a.hero.userName) || localStorage.getItem('momo_user_nick') || '你').trim() || '你';
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function clock(ts) {
    var d = new Date(Number(ts) || Date.now());
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function dayLabel(ts) {
    var d = new Date(Number(ts) || Date.now());
    var now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    if (sameDay) return '今天';
    var yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (d.getFullYear() === yesterday.getFullYear() && d.getMonth() === yesterday.getMonth() && d.getDate() === yesterday.getDate()) return '昨天';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function cleanText(text) {
    var s = String(text || '');
    s = s.replace(/\[SYSTEMHINT:[\s\S]*?\]/g, '');
    s = s.replace(/\[IMAGE:[\s\S]*?\]/g, '[图片]');
    s = s.replace(/\[语音(?:\s*\d+(?:\.\d+)?\s*秒)?\s*[:：][\s\S]*?\]/g, '[语音]');
    s = s.replace(/\[(?:表情包|表情):[\s\S]*?\]/g, '[表情]');
    s = s.replace(/\[(?:SHARECARD|ARTIFACT|MUSIC_|WATCH_|READ_|DECISION)[\s\S]*?\]/g, '[卡片]');
    return s.trim();
  }

  function visibleMessages(limit) {
    var hist = (app().chatHistory || []);
    var limitN = Math.max(2, Math.min(MAX_MESSAGES, parseInt(limit, 10) || DEFAULT_MESSAGES));
    var out = [];
    for (var i = hist.length - 1; i >= 0 && out.length < limitN; i--) {
      var m = hist[i];
      if (!m || !(m.role === 'user' || m.role === 'assistant')) continue;
      if (m.recalled || m.notice || m.hiddenFromView) continue;
      if (m.fromChatScreenshot) continue;
      var content = String(m.content == null ? '' : m.content).trim();
      if (!content) continue;
      if (/^\[SYSTEMHINT:/.test(content)) continue;
      if (/^\[(?:STICKER|表情包|表情|SHARECARD|ARTIFACT|MUSIC_|WATCH_|READ_|DECISION)[\s\S]*\]$/.test(content)) continue;

      var imageMatch = content.match(/^\[IMAGE:([\s\S]+)\]$/);
      var image = imageMatch ? imageMatch[1].trim() : '';
      if (!image && (content === '[IMAGE]' || content === '[图片]') && m.media) image = String(m.media || '').trim();
      var text = image ? '' : cleanText(content);
      if (!text && !image) continue;

      out.unshift({
        role: m.role,
        text: text,
        image: image,
        time: m.time || '',
        timestamp: Number(m.timestamp) || 0
      });
    }
    return out;
  }

  function safeImageSrc(src) {
    src = String(src || '');
    if (!src) return false;
    // 只用同源 / data / blob，避免跨域图片把 Canvas 污染到无法导出
    if (/^data:image\//i.test(src) || /^blob:/i.test(src)) return true;
    try {
      var u = new URL(src, location.href);
      return u.origin === location.origin;
    } catch (e) {
      return false;
    }
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!safeImageSrc(src)) return resolve(null);
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function textLines(ctx, text, maxWidth) {
    var s = String(text || '').slice(0, 520);
    var paragraphs = s.split(/\n/);
    var lines = [];
    ctx.font = FONT;
    paragraphs.forEach(function (para) {
      para = para.replace(/\r/g, '');
      if (!para) { lines.push(''); return; }
      var line = '';
      for (var i = 0; i < para.length; i++) {
        var ch = para.charAt(i);
        var next = line + ch;
        if (ctx.measureText(next).width > maxWidth && line) {
          // 不让句号、逗号、右引号这类标点单独掉到下一行开头
          if (/^[，。！？、；：,.!?;:）】」』”’]$/.test(ch)) {
            line += ch;
            lines.push(line);
            line = '';
          } else {
            lines.push(line);
            line = ch;
          }
        } else {
          line = next;
        }
      }
      if (line) lines.push(line);
    });
    if (!lines.length) lines.push('');
    if (lines.length > 8) {
      lines = lines.slice(0, 8);
      lines[7] = lines[7].replace(/…$/, '') + '…';
    }
    return lines;
  }

  function messageLayout(ctx, msg, img) {
    if (msg.image) {
      var maxW = 150;
      var maxH = 178;
      var iw = img ? (img.width || 1) : 150;
      var ih = img ? (img.height || 1) : 110;
      var scale = Math.min(maxW / iw, maxH / ih, 1);
      var w = Math.max(90, Math.round(iw * scale));
      var h = Math.max(70, Math.round(ih * scale));
      return { type: 'image', w: w, h: h, lines: [] };
    }
    var lines = textLines(ctx, msg.text, 208);
    var longest = 0;
    ctx.font = FONT;
    lines.forEach(function (line) { longest = Math.max(longest, ctx.measureText(line).width); });
    var w = Math.max(46, Math.min(230, Math.ceil(longest) + 24));
    var h = Math.max(38, lines.length * 22 + 20);
    return { type: 'text', w: w, h: h, lines: lines };
  }

  function drawAvatar(ctx, img, x, y, size, label, bg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    if (img) {
      ctx.drawImage(img, x, y, size, size);
    } else {
      ctx.fillStyle = bg || '#d8d8d8';
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = '#6b6b6b';
      ctx.font = '600 13px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(label || '?').slice(0, 1), x + size / 2, y + size / 2 + 1);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawStatusBar(ctx) {
    var now = new Date();
    var t = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
    ctx.fillStyle = '#111';
    ctx.font = '600 12px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, 18, 16);

    // 信号
    ctx.fillStyle = '#111';
    for (var i = 0; i < 4; i++) {
      var bh = 3 + i * 2;
      ctx.fillRect(292 + i * 5, 19 - bh, 3, bh);
    }
    // Wi-Fi
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(315, 19, 9, Math.PI * 1.17, Math.PI * 1.83);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(315, 20, 5, Math.PI * 1.17, Math.PI * 1.83);
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(315, 22, 1.3, 0, Math.PI * 2);
    ctx.fill();
    // 电池
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    roundRect(ctx, 328, 12, 22, 10, 3);
    ctx.stroke();
    ctx.fillStyle = '#111';
    roundRect(ctx, 330, 14, 14, 6, 2);
    ctx.fill();
    ctx.fillRect(351, 15, 2, 4);
  }

  function drawHeader(ctx) {
    ctx.fillStyle = '#ededed';
    ctx.fillRect(0, 0, W, HEADER_H);
    drawStatusBar(ctx);

    // 导航条
    ctx.fillStyle = '#ededed';
    ctx.fillRect(0, 24, W, HEADER_H - 24);
    ctx.strokeStyle = 'rgba(0,0,0,.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, HEADER_H - 0.5);
    ctx.lineTo(W, HEADER_H - 0.5);
    ctx.stroke();

    // 返回
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 43);
    ctx.lineTo(14, 50);
    ctx.lineTo(22, 57);
    ctx.stroke();

    // 标题
    ctx.fillStyle = '#111';
    ctx.font = '600 17px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(charName().slice(0, 14), W / 2, 50);

    // 右上角：更多 + 人像
    ctx.fillStyle = '#111';
    ctx.font = '700 18px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('···', W - 42, 49);
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(W - 22, 46, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W - 22, 56, 7, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  function drawTimeDivider(ctx, label, y) {
    ctx.fillStyle = '#999';
    ctx.font = SMALL_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(label, W / 2, y);
  }

  function drawMessage(ctx, msg, layout, avatarImg, imageImg, y) {
    var self = msg.role === 'assistant';
    var avatarSize = 32;
    var avatarX = self ? (W - PAD - avatarSize) : PAD;
    var bubbleX = self ? (W - PAD - avatarSize - 6 - layout.w) : (PAD + avatarSize + 6);

    drawAvatar(ctx, avatarImg, avatarX, y, avatarSize, self ? charName() : userName(), self ? '#d9e7cf' : '#dcdcdc');

    if (layout.type === 'image') {
      ctx.save();
      roundRect(ctx, bubbleX, y, layout.w, layout.h, 7);
      ctx.clip();
      if (imageImg) {
        ctx.drawImage(imageImg, bubbleX, y, layout.w, layout.h);
      } else {
        ctx.fillStyle = '#dedede';
        ctx.fillRect(bubbleX, y, layout.w, layout.h);
        ctx.fillStyle = '#8a8a8a';
        ctx.font = '13px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('图片', bubbleX + layout.w / 2, y + layout.h / 2);
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(0,0,0,.06)';
      ctx.lineWidth = 1;
      roundRect(ctx, bubbleX, y, layout.w, layout.h, 7);
      ctx.stroke();
      return;
    }

    // 气泡
    var bg = self ? '#95ec69' : '#ffffff';
    ctx.fillStyle = bg;
    roundRect(ctx, bubbleX, y, layout.w, layout.h, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.05)';
    ctx.lineWidth = 1;
    roundRect(ctx, bubbleX, y, layout.w, layout.h, 7);
    ctx.stroke();

    // 小尾巴
    ctx.fillStyle = bg;
    ctx.beginPath();
    if (self) {
      ctx.moveTo(bubbleX + layout.w - 1, y + 13);
      ctx.lineTo(bubbleX + layout.w + 6, y + 17);
      ctx.lineTo(bubbleX + layout.w - 1, y + 23);
    } else {
      ctx.moveTo(bubbleX + 1, y + 13);
      ctx.lineTo(bubbleX - 6, y + 17);
      ctx.lineTo(bubbleX + 1, y + 23);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#111';
    ctx.font = FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    var textX = bubbleX + 12;
    var textY = y + 10;
    layout.lines.forEach(function (line, i) {
      ctx.fillText(line, textX, textY + i * 22);
    });
  }

  function drawFooter(ctx, h) {
    var y = h - FOOTER_H;
    ctx.fillStyle = '#f7f7f7';
    ctx.fillRect(0, y, W, FOOTER_H);
    ctx.strokeStyle = 'rgba(0,0,0,.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();

    // 语音
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(27, y + 29, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(27, y + 29, 5, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();

    // 输入框
    ctx.fillStyle = '#fff';
    roundRect(ctx, 48, y + 13, 238, 32, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.05)';
    ctx.lineWidth = 1;
    roundRect(ctx, 48, y + 13, 238, 32, 5);
    ctx.stroke();
    ctx.fillStyle = '#b2b2b2';
    ctx.font = '14px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('发消息…', 58, y + 30);

    // 表情
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(299, y + 29, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(296, y + 27, 1.2, 0, Math.PI * 2);
    ctx.arc(302, y + 27, 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(299, y + 30, 5, Math.PI * .1, Math.PI * .9);
    ctx.stroke();

    // 加号
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(327, y + 29, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(327, y + 23);
    ctx.lineTo(327, y + 35);
    ctx.moveTo(321, y + 29);
    ctx.lineTo(333, y + 29);
    ctx.stroke();

    // home indicator
    ctx.fillStyle = 'rgba(0,0,0,.75)';
    roundRect(ctx, W / 2 - 45, h - 6, 90, 3, 1.5);
    ctx.fill();
  }

  async function build(options) {
    options = options || {};
    var messages = visibleMessages(options.limit || DEFAULT_MESSAGES);
    if (!messages.length) throw new Error('还没有可截的聊天');

    var a = app();
    var c = activeChar();
    var botAvatarSrc = (c && c.avatar) || a.botAvatar || '';
    var userAvatarSrc = '';
    try {
      if (typeof window.getChatSelfAvatar === 'function') userAvatarSrc = window.getChatSelfAvatar(c && c.id) || '';
    } catch (e) {}
    if (!userAvatarSrc) userAvatarSrc = a.heroAvatar || a.userAvatar || '';

    var avatarImgs = await Promise.all([loadImage(botAvatarSrc), loadImage(userAvatarSrc)]);
    var imageImgs = await Promise.all(messages.map(function (m) { return m.image ? loadImage(m.image) : Promise.resolve(null); }));

    var measure = document.createElement('canvas').getContext('2d');
    measure.font = FONT;
    var layouts = messages.map(function (m, i) { return messageLayout(measure, m, imageImgs[i]); });
    var contentH = 0;
    layouts.forEach(function (l, i) {
      contentH += Math.max(32, l.h);
      if (i < layouts.length - 1) contentH += 14;
    });

    var chatTop = HEADER_H + 30;
    var h = Math.max(MIN_H, chatTop + contentH + 28 + FOOTER_H + 12);
    h = Math.round(h);
    var canvas = document.createElement('canvas');
    canvas.width = W * 2;
    canvas.height = h * 2;
    var ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    ctx.textBaseline = 'top';

    // 底色
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(0, 0, W, h);

    // 顶部
    drawHeader(ctx);

    // 聊天区顶部时间
    var lastTs = messages[messages.length - 1].timestamp || Date.now();
    drawTimeDivider(ctx, dayLabel(lastTs) + ' ' + clock(lastTs), HEADER_H + 12);

    // 消息
    var y = chatTop;
    layouts.forEach(function (layout, i) {
      var msg = messages[i];
      drawMessage(ctx, msg, layout, msg.role === 'assistant' ? avatarImgs[0] : avatarImgs[1], imageImgs[i], y);
      y += Math.max(32, layout.h) + 14;
    });

    // 底部输入栏
    drawFooter(ctx, h);

    var dataUrl;
    try {
      dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    } catch (e) {
      throw new Error('截图导出失败（画面里有跨域图片）');
    }
    return {
      src: dataUrl,
      count: messages.length
    };
  }

  async function prepare(options) {
    options = options || {};
    var shot = await build(options);
    var c = activeChar();
    var a = app();
    var ownerType = (c && c.id) ? 'char' : 'user';
    var ownerId = (c && c.id) ? c.id : 'user';
    var saver = (typeof window.savePhotoToAlbum === 'function')
      ? window.savePhotoToAlbum
      : (typeof savePhotoToAlbum === 'function' ? savePhotoToAlbum : null);
    var photo = null;
    if (saver) {
      try {
        photo = await saver(shot.src, ['聊天截图', '角色视角'], true, {
          ownerType: ownerType,
          ownerId: ownerId,
          source: 'chat-screenshot',
          caption: '他手机里的这段聊天',
          scene: '聊天截图',
          origin: 'char',
          originName: (c && c.name) || a.botRemark || '角色',
          skipVision: true
        });
      } catch (e) {
        console.warn('[ChatScreenshot] 存相簿失败：', e);
      }
    }
    return {
      src: (photo && photo.src) || shot.src,
      photoId: (photo && photo.id) || '',
      count: shot.count
    };
  }

  async function send(options) {
    options = options || {};
    var prepared = await prepare(options);
    var a = app();
    if (!Array.isArray(a.chatHistory)) a.chatHistory = [];
    var content = '[图片]';
    var nowTime = clock(Date.now());
    var idx = a.chatHistory.length;
    var msg = {
      role: 'assistant',
      content: content,
      media: prepared.src,
      time: nowTime,
      timestamp: Date.now(),
      albumPhotoId: prepared.photoId,
      fromAlbum: true,
      fromChatScreenshot: true,
      hiddenFromAI: true,
      picStandalone: true
    };
    a.chatHistory.push(msg);
    if (typeof window.renderMessageBubble === 'function') {
      window.renderMessageBubble('assistant', '[IMAGE:' + prepared.src + ']', nowTime, '', idx);
    }
    if (typeof window.safeSaveChatHistory === 'function') window.safeSaveChatHistory();
    if (typeof window.scrollChatToBottom === 'function') window.scrollChatToBottom();
    if (typeof window.noteChatImageSent === 'function') window.noteChatImageSent();
    if (typeof window.renderWechatSessions === 'function') window.renderWechatSessions();
    return prepared;
  }

  window.ChatScreenshot = {
    build: build,
    prepare: prepare,
    send: send,
    visibleMessages: visibleMessages
  };
})();
