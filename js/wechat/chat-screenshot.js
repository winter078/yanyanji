/* ==========================================================================
   角色视角聊天截图
   - 截最近 N 条聊天，按“角色自己的手机”视角排：角色在右，用户在左
   - 支持文字、图片、语音、表情包、引用、分享卡片、长文折叠（底部“全文”）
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
  var QUOTE_FONT = '12px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
  var CARD_TITLE_FONT = '600 14px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
  var CARD_DESC_FONT = '12px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
  var LONG_LINES = 8;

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
    s = s.replace(/\[\[ESSAY\]\]/g, '');
    s = s.replace(/\[IMAGE:[\s\S]*?\]/g, '[图片]');
    s = s.replace(/\[语音(?:\s*\d+(?:\.\d+)?\s*秒)?\s*[:：][\s\S]*?\]/g, '[语音]');
    s = s.replace(/\[(?:表情包|表情):[\s\S]*?\]/g, '[表情]');
    s = s.replace(/\[(?:SHARECARD|ARTIFACT|MUSIC_|WATCH_|READ_|DECISION)[\s\S]*?\]/g, '[卡片]');
    return s.trim();
  }

  function normalizeCardMarkers(text) {
    var s = String(text || '');
    try {
      if (s.indexOf('[MUSIC_') >= 0 && typeof window.musicCardMarkerToShareCard === 'function') {
        s = window.musicCardMarkerToShareCard(s);
      }
      if (s.indexOf('[WATCH_') >= 0 && typeof window.watchCardMarkerToShareCard === 'function') {
        s = window.watchCardMarkerToShareCard(s);
      }
      if (s.indexOf('[READ_') >= 0 && typeof window.readerCardMarkerToShareCard === 'function') {
        s = window.readerCardMarkerToShareCard(s);
      }
    } catch (e) {}
    return s;
  }

  function estimateVoiceSeconds(text) {
    var s = String(text || '').trim();
    if (!s) return 1;
    var han = (s.match(/[\u4e00-\u9fff]/g) || []).length;
    var words = (s.match(/[A-Za-z0-9]+/g) || []).length;
    var other = Math.max(0, s.length - han - words);
    return Math.max(1, Math.min(60, Math.round(han / 4.2 + words / 2.4 + other / 6)));
  }

  function parseVoiceMessage(m, raw) {
    var content = String(raw || '');
    var duration = 0;
    var text = '';
    if (m && m.voice && typeof m.voice === 'object') {
      duration = Number(m.voice.duration) || 0;
      text = String(m.voice.transcript || '').trim() || cleanText(content);
    }
    if (!duration && content.indexOf('[语音') === 0) {
      var close = content.indexOf(']');
      if (close > 0) {
        var head = content.slice(1, close);
        var after = content.slice(close + 1);
        var durMatch = head.match(/(\d+(?:\.\d+)?)\s*秒/);
        if (durMatch) duration = Number(durMatch[1]) || 0;
        var inner = head.replace(/^语音/, '').replace(durMatch ? durMatch[0] : '', '').replace(/[：:]/g, '').trim();
        text = [inner, after.trim()].filter(Boolean).join(' ').trim();
      }
    }
    if (!duration) duration = estimateVoiceSeconds(text);
    return {
      seconds: Math.max(1, Math.min(60, Math.round(duration))),
      text: text
    };
  }

  function extractImage(m, content) {
    var s = String(content || '').trim();
    var match = s.match(/^\[IMAGE:([\s\S]+)\]$/);
    if (match) return match[1].trim();
    if ((s === '[IMAGE]' || s === '[图片]') && m && m.media) return String(m.media || '').trim();
    return '';
  }

  function lastImageBefore(hist, index, role) {
    for (var i = index - 1; i >= 0; i--) {
      var m = hist[i];
      if (!m || m.role !== role) continue;
      var src = extractImage(m, m.content);
      if (src) return src;
    }
    return '';
  }

  function roleForQuoteSender(sender) {
    var s = String(sender || '').replace(/[「」“”"]/g, '').trim();
    if (!s) return 'assistant';
    if (s === userName() || s.indexOf(userName()) >= 0) return 'user';
    if (s === charName() || s.indexOf(charName()) >= 0) return 'assistant';
    return 'assistant';
  }

  function parseQuoteLeading(raw, role) {
    var s = String(raw || '').trim();
    if (!s) return null;
    var m = s.match(/^「回复\s*([^：:]+)[：:]\[IMAGE:([^\]]+)\]」\s*\n?([\s\S]*)$/);
    if (m) return { sender: m[1].trim(), image: m[2].trim(), text: '', body: (m[3] || '').trim() };
    m = s.match(/^「回复\s*([^：:]+)[：:](?:“|")?([\s\S]*?)(?:”|")?」\s*\n?([\s\S]*)$/);
    if (m) {
      var q = (m[2] || '').trim();
      var img = '';
      var imgMatch = q.match(/^\[IMAGE:([\s\S]+)\]$/);
      if (imgMatch) {
        img = imgMatch[1].trim();
        q = '';
      }
      return { sender: m[1].trim(), image: img, text: q, body: (m[3] || '').trim() };
    }
    m = s.match(/^回复\s*([^：:]+)[：:](?:“|")([^”"]+)(?:”|")\s*\n?([\s\S]*)$/);
    if (m) return { sender: m[1].trim(), image: '', text: (m[2] || '').trim(), body: (m[3] || '').trim() };
    m = s.match(/^>\s*([^\n]+)\n?([\s\S]*)$/);
    if (m) {
      return {
        sender: role === 'user' ? charName() : userName(),
        image: '',
        text: (m[1] || '').trim(),
        body: (m[2] || '').trim(),
        markdown: true
      };
    }
    return null;
  }

  function parseShareCard(raw) {
    var s = String(raw || '');
    var start = s.indexOf('[SHARECARD:');
    if (start < 0) return null;
    var end = s.lastIndexOf(']');
    if (end <= start) return null;
    var card = null;
    try {
      card = JSON.parse(s.slice(start + 11, end));
    } catch (e) {
      return null;
    }
    if (!card || typeof card !== 'object') return null;
    var prefix = (s.slice(0, start) + s.slice(end + 1)).trim();
    return { card: card, text: cleanText(prefix) };
  }

  function parseSticker(raw) {
    var s = String(raw || '').trim();
    if (!/^\[(?:STICKER|表情包|表情):[\s\S]*\]$/.test(s)) return null;
    var display = null;
    try {
      if (typeof window.getStickerDisplay === 'function') display = window.getStickerDisplay(s);
    } catch (e) {}
    var name = (display && display.name) || '';
    if (!name) {
      name = s.replace(/^\[(?:STICKER|表情包|表情):\s*/, '').replace(/\]$/, '').split('|').pop().split(':')[0].trim() || '表情包';
    }
    var url = (display && display.url) || '';
    if (!url) {
      try {
        if (typeof window.findStickerUrlByName === 'function') url = window.findStickerUrlByName(name) || '';
        if (!url && typeof window.getStickerImageForAi === 'function') url = window.getStickerImageForAi(s) || '';
      } catch (e) {}
    }
    return { name: name, url: url };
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
      var raw = String(m.content == null ? '' : m.content).trim();
      if (!raw && !m.voice && !m.media) continue;
      if (/^\[SYSTEMHINT:/.test(raw)) continue;

      raw = normalizeCardMarkers(raw);
      var item = null;

      if (m.voice || /^\[语音/.test(raw)) {
        var voice = parseVoiceMessage(m, raw);
        item = { kind: 'voice', text: voice.text, voice: voice };
      } else if (raw.indexOf('[SHARECARD:') >= 0) {
        var share = parseShareCard(raw);
        if (share) item = { kind: 'sharecard', card: share.card, text: share.text };
      } else {
        var sticker = parseSticker(raw);
        if (sticker) {
          item = { kind: 'sticker', stickerName: sticker.name, stickerUrl: sticker.url, text: '' };
        }
      }

      if (!item) {
        var quote = parseQuoteLeading(raw, m.role);
        var body = quote ? quote.body : raw;
        if (quote && !quote.image && quote.text && /(图片|画作|\[图片\])/.test(quote.text)) {
          quote.image = lastImageBefore(hist, i, roleForQuoteSender(quote.sender));
          if (quote.image && /^\[?图片\]?$/.test(quote.text.replace(/[（(].*?[）)]/g, '').trim())) quote.text = '';
        }
        var image = extractImage(m, body);
        if (image) {
          item = { kind: 'image', image: image, text: '', quote: quote || null };
        } else {
          var text = cleanText(body);
          if (!text && !quote) continue;
          item = { kind: 'text', text: text, quote: quote || null };
        }
      }

      if (item.kind === 'sticker' && !item.stickerUrl) continue;
      item.role = m.role;
      item.time = m.time || '';
      item.timestamp = Number(m.timestamp) || 0;
      out.unshift(item);
    }
    return out;
  }

  function safeImageSrc(src) {
    src = String(src || '').trim();
    if (!src) return false;
    if (/^data:image\//i.test(src) || /^blob:/i.test(src)) return true;
    try {
      var u = new URL(src, location.href);
      return /^(http|https):/.test(u.protocol);
    } catch (e) {
      return false;
    }
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!safeImageSrc(src)) return resolve(null);
      var img = new Image();
      // 同源、data、blob 直接画；外链必须带 CORS，加载失败就不画，绝不让整张截图导出失败。
      if (!/^(data|blob):/i.test(src)) img.crossOrigin = 'anonymous';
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

  function wrapText(ctx, text, maxWidth, font, maxLines, maxChars) {
    var s = String(text || '').replace(/\r/g, '');
    var dropped = false;
    var hardLimit = Math.max(80, Number(maxChars) || 1600);
    if (s.length > hardLimit) {
      s = s.slice(0, hardLimit);
      dropped = true;
    }
    ctx.font = font || FONT;
    var paragraphs = s.split(/\n/);
    var lines = [];
    paragraphs.forEach(function (para) {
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
    var truncated = dropped;
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      truncated = true;
    }
    if (truncated && lines.length) {
      lines[lines.length - 1] = lines[lines.length - 1].replace(/…$/, '') + '…';
    }
    return { lines: lines, truncated: truncated };
  }

  function widestLine(ctx, lines, font) {
    var longest = 0;
    ctx.font = font || FONT;
    (lines || []).forEach(function (line) { longest = Math.max(longest, ctx.measureText(line).width); });
    return longest;
  }

  function messageLayout(ctx, msg, media) {
    media = media || {};

    if (msg.kind === 'image') {
      var maxW = 150;
      var maxH = 178;
      var img = media.image;
      var iw = img ? (img.width || 1) : 150;
      var ih = img ? (img.height || 1) : 110;
      var scale = Math.min(maxW / iw, maxH / ih, 1);
      var w = Math.max(90, Math.round(iw * scale));
      var h = Math.max(70, Math.round(ih * scale));
      return { type: 'image', w: w, h: h, lines: [] };
    }

    if (msg.kind === 'voice') {
      var sec = Math.max(1, Math.min(60, Number(msg.voice && msg.voice.seconds) || 1));
      return {
        type: 'voice',
        w: Math.round(Math.min(206, Math.max(80, 70 + sec * 7))),
        h: 38,
        seconds: String(sec)
      };
    }

    if (msg.kind === 'sticker') {
      var sImg = media.sticker;
      var sw = sImg ? (sImg.width || 1) : 110;
      var sh = sImg ? (sImg.height || 1) : 110;
      var ss = Math.min(120 / sw, 120 / sh, 1);
      return {
        type: 'sticker',
        w: Math.max(42, Math.round(sw * ss)),
        h: Math.max(42, Math.round(sh * ss))
      };
    }

    if (msg.kind === 'sharecard') {
      var card = msg.card || {};
      var titleLines = wrapText(ctx, card.title || '分享链接', 198, CARD_TITLE_FONT, 3, 260).lines;
      var hasCover = !!card.cover;
      var descWidth = hasCover ? 140 : 198;
      var descLines = wrapText(ctx, card.desc || card.url || '', descWidth, CARD_DESC_FONT, 3, 220).lines;
      var midH = Math.max(descLines.length * 17, hasCover ? 48 : 0, 20);
      var cardH = 12 + titleLines.length * 20 + 8 + midH + 8 + 18 + 10;
      var prefixLines = [];
      var prefixW = 0;
      var prefixH = 0;
      if (msg.text) {
        prefixLines = wrapText(ctx, msg.text, 208, FONT, 3, 240).lines;
        prefixW = Math.max(46, Math.min(230, Math.ceil(widestLine(ctx, prefixLines, FONT)) + 24));
        prefixH = Math.max(38, prefixLines.length * 22 + 20);
      }
      return {
        type: 'sharecard',
        w: 230,
        h: cardH + (prefixH ? prefixH + 6 : 0),
        titleLines: titleLines,
        descLines: descLines,
        prefixLines: prefixLines,
        prefixW: prefixW,
        prefixH: prefixH,
        cardH: cardH,
        hasCover: hasCover
      };
    }

    var quote = msg.quote || null;
    var quoteLines = [];
    var quoteH = 0;
    var quoteW = 0;
    if (quote) {
      quoteLines = wrapText(ctx, quote.text || '', 176, QUOTE_FONT, 2, 220).lines;
      quoteH = Math.max(42, 10 + 16 + Math.max(1, quoteLines.length) * 16 + 8);
      if (quote.image) quoteH = Math.max(quoteH, 50);
      quoteW = Math.min(206, Math.max(120, Math.ceil(widestLine(ctx, quoteLines, QUOTE_FONT)) + 58));
    }

    var body = wrapText(ctx, msg.text, 208, FONT, LONG_LINES, 1800);
    var mainH = body.lines.length * 22 + 20 + (body.truncated ? 22 : 0);
    var mainW = Math.ceil(widestLine(ctx, body.lines, FONT));
    var bubbleW = Math.max(quote ? 150 : 46, Math.min(230, Math.max(mainW, quoteW) + 24));
    if (!msg.text && quote) {
      mainH = 0;
      bubbleW = Math.max(160, Math.min(230, quoteW + 12));
    }
    var bubbleH = 10 + quoteH + (quoteH && mainH ? 6 : 0) + mainH + 10;
    if (!quoteH) bubbleH = Math.max(38, mainH);
    return {
      type: quote ? 'quote' : 'text',
      w: bubbleW,
      h: bubbleH,
      lines: body.lines,
      long: body.truncated,
      quoteLines: quoteLines,
      quoteH: quoteH
    };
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

  function drawBubbleShell(ctx, x, y, w, h, bg, self) {
    ctx.fillStyle = bg;
    roundRect(ctx, x, y, w, h, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.05)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 7);
    ctx.stroke();

    // 小尾巴
    ctx.fillStyle = bg;
    ctx.beginPath();
    if (self) {
      ctx.moveTo(x + w - 1, y + 13);
      ctx.lineTo(x + w + 6, y + 17);
      ctx.lineTo(x + w - 1, y + 23);
    } else {
      ctx.moveTo(x + 1, y + 13);
      ctx.lineTo(x - 6, y + 17);
      ctx.lineTo(x + 1, y + 23);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawTextLines(ctx, lines, x, y, font, color, lineH) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    (lines || []).forEach(function (line, i) {
      ctx.fillText(line, x, y + i * lineH);
    });
  }

  function drawLongMore(ctx, x, y, w) {
    ctx.strokeStyle = 'rgba(0,0,0,.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 0.5);
    ctx.lineTo(x + w - 12, y + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#576b95';
    ctx.font = '12px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('全文', x + w / 2, y + 5);
  }

  function drawTextBubble(ctx, lines, x, y, w, h, self) {
    drawBubbleShell(ctx, x, y, w, h, self ? '#95ec69' : '#ffffff', self);
    drawTextLines(ctx, lines, x + 12, y + 10, FONT, '#111', 22);
  }

  function drawVoiceWave(ctx, cx, cy, dir) {
    ctx.save();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (var i = 0; i < 3; i++) {
      var r = 5 + i * 4.5;
      ctx.beginPath();
      if (dir > 0) {
        ctx.arc(cx, cy, r, Math.PI - 0.55, Math.PI + 0.55);
      } else {
        ctx.arc(cx, cy, r, -0.55, 0.55);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(cx + (dir > 0 ? 5 : -5), cy, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawQuoteBlock(ctx, quote, layout, bubbleX, y, quoteImg) {
    var qx = bubbleX + 10;
    var qy = y + 10;
    var qw = layout.w - 20;
    var qh = layout.quoteH;
    ctx.fillStyle = '#f1f1f1';
    roundRect(ctx, qx, qy, qw, qh, 4);
    ctx.fill();

    var textX = qx + 8;
    var textW = qw - 16;
    if (quote.image) {
      var th = 34;
      var tx = qx + qw - th - 7;
      var ty = qy + (qh - th) / 2;
      if (quoteImg) {
        ctx.save();
        roundRect(ctx, tx, ty, th, th, 4);
        ctx.clip();
        ctx.drawImage(quoteImg, tx, ty, th, th);
        ctx.restore();
      } else {
        ctx.fillStyle = '#dcdcdc';
        roundRect(ctx, tx, ty, th, th, 4);
        ctx.fill();
      }
      textW = textW - th - 8;
    }
    drawTextLines(ctx, [(quote.sender || '') + '：'], textX, qy + 7, '600 ' + QUOTE_FONT, '#727272', 16);
    if (quote.text) {
      drawTextLines(ctx, layout.quoteLines, textX, qy + 23, QUOTE_FONT, '#8f8f8f', 16);
    }
  }

  function drawShareCard(ctx, msg, layout, bubbleX, y, coverImg) {
    var card = msg.card || {};
    var cardX = bubbleX;
    var cardY = y;
    if (layout.prefixLines && layout.prefixLines.length) {
      drawTextBubble(ctx, layout.prefixLines, bubbleX, y, layout.prefixW, layout.prefixH, msg.role === 'assistant');
      cardY = y + layout.prefixH + 6;
    }

    var cw = 230;
    var ch = layout.cardH;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.05)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, cardX, cardY, cw, ch, 8);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#e4e4e4';
    ctx.lineWidth = 1;
    roundRect(ctx, cardX, cardY, cw, ch, 8);
    ctx.stroke();

    var pad = 12;
    drawTextLines(ctx, layout.titleLines, cardX + pad, cardY + 12, CARD_TITLE_FONT, '#111', 20);

    var midY = cardY + 12 + layout.titleLines.length * 20 + 8;
    var coverSize = 48;
    var coverX = cardX + cw - pad - coverSize;
    var descW = layout.hasCover ? 140 : 198;
    ctx.font = CARD_DESC_FONT;
    var descLines = layout.descLines;
    descLines.forEach(function (line, i) {
      if (ctx.measureText(line).width > descW) {
        // 极端长单词兜底：按字符硬切
        var cut = line;
        while (cut.length > 1 && ctx.measureText(cut).width > descW) cut = cut.slice(0, -1);
        descLines[i] = cut + '…';
      }
    });
    drawTextLines(ctx, descLines, cardX + pad, midY, CARD_DESC_FONT, '#8a8a8a', 17);

    if (layout.hasCover) {
      if (coverImg) {
        ctx.save();
        roundRect(ctx, coverX, midY, coverSize, coverSize, 6);
        ctx.clip();
        ctx.drawImage(coverImg, coverX, midY, coverSize, coverSize);
        ctx.restore();
      } else {
        ctx.fillStyle = '#ececec';
        roundRect(ctx, coverX, midY, coverSize, coverSize, 6);
        ctx.fill();
        ctx.fillStyle = '#9a9a9a';
        ctx.font = '18px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(card.coverLetter || '🔗').slice(0, 2), coverX + coverSize / 2, midY + coverSize / 2);
      }
    }

    var brand = String(card.brand || '网页链接');
    var brandIcon = String(card.brandIcon || '🌐');
    var brandY = cardY + ch - 26;
    ctx.font = '11px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillStyle = '#999999';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(brandIcon + ' ' + brand, cardX + pad, brandY);
  }

  function drawMessage(ctx, msg, layout, avatarImg, media, y) {
    media = media || {};
    var self = msg.role === 'assistant';
    var avatarSize = 32;
    var avatarX = self ? (W - PAD - avatarSize) : PAD;
    var bubbleX = self ? (W - PAD - avatarSize - 6 - layout.w) : (PAD + avatarSize + 6);
    var bg = self ? '#95ec69' : '#ffffff';

    drawAvatar(ctx, avatarImg, avatarX, y, avatarSize, self ? charName() : userName(), self ? '#d9e7cf' : '#dcdcdc');

    if (layout.type === 'sticker') {
      var sImg = media.sticker;
      if (sImg) {
        ctx.drawImage(sImg, bubbleX, y, layout.w, layout.h);
      } else {
        ctx.fillStyle = '#e6e6e6';
        roundRect(ctx, bubbleX, y, layout.w, layout.h, 7);
        ctx.fill();
      }
      return;
    }

    if (layout.type === 'image') {
      ctx.save();
      roundRect(ctx, bubbleX, y, layout.w, layout.h, 7);
      ctx.clip();
      if (media.image) {
        ctx.drawImage(media.image, bubbleX, y, layout.w, layout.h);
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

    if (layout.type === 'voice') {
      drawBubbleShell(ctx, bubbleX, y, layout.w, layout.h, bg, self);
      var waveX = self ? bubbleX + layout.w - 17 : bubbleX + 17;
      drawVoiceWave(ctx, waveX, y + 19, self ? 1 : -1);
      ctx.fillStyle = '#111';
      ctx.font = '600 14px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = self ? 'left' : 'right';
      var secText = layout.seconds + '″';
      ctx.fillText(secText, self ? bubbleX + 12 : bubbleX + layout.w - 12, y + 19);
      return;
    }

    if (layout.type === 'sharecard') {
      drawShareCard(ctx, msg, layout, bubbleX, y, media.cover);
      return;
    }

    // 文字 / 引用
    drawBubbleShell(ctx, bubbleX, y, layout.w, layout.h, bg, self);
    var textY = y + 10;
    if (msg.quote) {
      drawQuoteBlock(ctx, msg.quote, layout, bubbleX, y, media.quote);
      textY = y + 10 + layout.quoteH + 6;
    }
    if (msg.text) {
      drawTextLines(ctx, layout.lines, bubbleX + 12, textY, FONT, '#111', 22);
    }
    if (layout.long) {
      var lineY = textY + layout.lines.length * 22 + 3;
      drawLongMore(ctx, bubbleX, lineY, layout.w);
    }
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
    var loaded = await Promise.all(messages.map(function (m) {
      return Promise.all([
        m.kind === 'image' && m.image ? loadImage(m.image) : Promise.resolve(null),
        m.kind === 'sticker' && m.stickerUrl ? loadImage(m.stickerUrl) : Promise.resolve(null),
        m.kind === 'sharecard' && m.card && m.card.cover ? loadImage(m.card.cover) : Promise.resolve(null),
        m.quote && m.quote.image ? loadImage(m.quote.image) : Promise.resolve(null)
      ]).then(function (imgs) {
        return { image: imgs[0], sticker: imgs[1], cover: imgs[2], quote: imgs[3] };
      });
    }));

    var picked = [];
    messages.forEach(function (m, i) {
      if (m.kind === 'sticker' && !loaded[i].sticker) return;
      picked.push({ msg: m, media: loaded[i] });
    });
    messages = picked.map(function (p) { return p.msg; });
    var mediaList = picked.map(function (p) { return p.media; });

    var measure = document.createElement('canvas').getContext('2d');
    measure.font = FONT;
    var layouts = messages.map(function (m, i) { return messageLayout(measure, m, mediaList[i]); });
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
      drawMessage(ctx, msg, layout, msg.role === 'assistant' ? avatarImgs[0] : avatarImgs[1], mediaList[i], y);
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
