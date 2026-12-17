(function () {
  'use strict';

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    var v = String(url || '').trim();
    if (/^https?:\/\//i.test(v)) return v;
    return '';
  }

  function inline(text) {
    var src = String(text == null ? '' : text);
    var tokens = [];
    function hold(html) {
      var key = '\u0000' + tokens.length + '\u0000';
      tokens.push({ key: key, html: html });
      return key;
    }

    src = escapeHtml(src);

    // 行内代码先抽走，避免里面的 * / ~~ 被当成强调。
    src = src.replace(/`([^`\n]+)`/g, function (_, code) {
      return hold('<code class="md-inline-code">' + code + '</code>');
    });

    // 链接只允许 http/https，其他原样显示。
    src = src.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, function (_, label, url) {
      var href = safeUrl(url);
      if (!href) return _;
      return hold('<a class="md-link" href="' + href.replace(/"/g, '&quot;') + '" target="_blank" rel="noopener noreferrer">' + label + '</a>');
    });

    src = src.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    src = src.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    src = src.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    src = src.replace(/(^|[\s（(【「])\*([^*\n]+)\*(?=$|[\s，。！？、；：）)】」])/g, '$1<em>$2</em>');

    tokens.forEach(function (t) {
      src = src.split(t.key).join(t.html);
    });
    return src;
  }

  function splitTableRow(line) {
    var s = String(line || '').trim();
    if (s.charAt(0) === '|') s = s.slice(1);
    if (s.charAt(s.length - 1) === '|') s = s.slice(0, -1);
    var cells = [];
    var buf = '';
    var escaped = false;
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (escaped) {
        buf += ch;
        escaped = false;
        continue;
      }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === '|') {
        cells.push(buf.trim());
        buf = '';
      } else {
        buf += ch;
      }
    }
    cells.push(buf.trim());
    return cells;
  }

  function isDelimiterRow(line) {
    var cells = splitTableRow(line);
    if (!cells.length) return false;
    return cells.every(function (c) {
      return /^:?-{3,}:?$/.test(String(c || '').replace(/\s+/g, ''));
    });
  }

  function tableAt(lines, i) {
    if (i + 1 >= lines.length) return null;
    var head = String(lines[i] || '').trim();
    var delim = String(lines[i + 1] || '').trim();
    if (head.indexOf('|') < 0 || delim.indexOf('|') < 0) return null;
    if (!isDelimiterRow(delim)) return null;
    var heads = splitTableRow(head);
    var aligns = splitTableRow(delim).map(function (c) {
      var v = String(c || '').replace(/\s+/g, '');
      if (/^:-+:$/.test(v)) return 'center';
      if (/^-+:$/.test(v)) return 'right';
      return 'left';
    });
    var rows = [];
    var j = i + 2;
    while (j < lines.length) {
      var row = String(lines[j] || '').trim();
      if (!row || row.indexOf('|') < 0) break;
      if (/^#{1,6}\s/.test(row) || /^```/.test(row)) break;
      rows.push(splitTableRow(row));
      j++;
    }
    return { heads: heads, aligns: aligns, rows: rows, next: j };
  }

  function renderTable(t) {
    var html = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
    t.heads.forEach(function (h, i) {
      html += '<th style="text-align:' + (t.aligns[i] || 'left') + '">' + inline(h) + '</th>';
    });
    html += '</tr></thead><tbody>';
    t.rows.forEach(function (r) {
      html += '<tr>';
      t.heads.forEach(function (_, i) {
        html += '<td style="text-align:' + (t.aligns[i] || 'left') + '">' + inline(r[i] == null ? '' : r[i]) + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    return html;
  }

  function isBlockStart(line, lines, i) {
    var s = String(line || '').trim();
    if (!s) return true;
    if (/^```/.test(s) || /^~~~/.test(s)) return true;
    if (/^#{1,6}\s+/.test(s)) return true;
    if (/^>\s?/.test(s)) return true;
    if (/^([-*+])\s+/.test(s) || /^\d+\.\s+/.test(s)) return true;
    if (/^ {0,3}(-{3,}|\*{3,}|_{3,})$/.test(s)) return true;
    if (s.indexOf('|') >= 0 && tableAt(lines, i)) return true;
    return false;
  }

  function render(text) {
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    var out = [];
    var i = 0;

    while (i < lines.length) {
      var line = lines[i];
      var trimmed = String(line || '').trim();

      if (!trimmed) { i++; continue; }

      // 围栏代码块：没有 CodeView 时的兜底显示。
      var fence = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
      if (fence) {
        var mark = fence[1].charAt(0);
        var run = fence[1].length;
        var lang = String(fence[2] || '').trim();
        var code = [];
        i++;
        while (i < lines.length) {
          var close = String(lines[i] || '').trim();
          if (new RegExp('^' + (mark === '`' ? '`' : '~') + '{' + run + ',}\\s*$').test(close)) { i++; break; }
          code.push(lines[i]);
          i++;
        }
        out.push('<div class="md-code-wrap">' +
          (lang ? '<div class="md-code-lang">' + escapeHtml(lang) + '</div>' : '') +
          '<pre class="md-pre"><code>' + escapeHtml(code.join('\n')) + '</code></pre></div>');
        continue;
      }

      // 表格
      var table = tableAt(lines, i);
      if (table) {
        out.push(renderTable(table));
        i = table.next;
        continue;
      }

      // 标题
      var heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        var level = Math.min(3, Math.max(1, heading[1].length));
        out.push('<div class="md-h md-h' + level + '">' + inline(heading[2]) + '</div>');
        i++;
        continue;
      }

      // 分隔线
      if (/^ {0,3}(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        out.push('<hr class="md-hr">');
        i++;
        continue;
      }

      // 引用
      if (/^>\s?/.test(trimmed)) {
        var quote = [];
        while (i < lines.length && /^>\s?/.test(String(lines[i] || '').trim())) {
          quote.push(String(lines[i] || '').trim().replace(/^>\s?/, ''));
          i++;
        }
        out.push('<blockquote class="md-quote">' + quote.map(function (q) { return '<div class="md-quote-line">' + inline(q) + '</div>'; }).join('') + '</blockquote>');
        continue;
      }

      // 列表
      var ul = /^([-*+])\s+/.test(trimmed);
      var ol = /^\d+\.\s+/.test(trimmed);
      if (ul || ol) {
        var items = [];
        var listTag = ol ? 'ol' : 'ul';
        while (i < lines.length) {
          var li = String(lines[i] || '').trim();
          var m = ol ? li.match(/^\d+\.\s+(.+)$/) : li.match(/^[-*+]\s+(.+)$/);
          if (!m) break;
          items.push('<li>' + inline(m[1]) + '</li>');
          i++;
        }
        out.push('<' + listTag + ' class="md-list">' + items.join('') + '</' + listTag + '>');
        continue;
      }

      // 普通段落：连续非空行，行内换行保留为 <br>
      var para = [trimmed];
      i++;
      while (i < lines.length) {
        var next = String(lines[i] || '');
        if (!next.trim()) break;
        if (isBlockStart(next, lines, i)) break;
        para.push(next.trim());
        i++;
      }
      out.push('<div class="md-p">' + para.map(inline).join('<br>') + '</div>');
    }

    return out.join('');
  }

  function hasBlock(text) {
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    if (!src.trim()) return false;
    var lines = src.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var s = String(lines[i] || '').trim();
      if (/^(`{3,}|~{3,})/.test(s)) return true;
      if (/^#{1,6}\s+/.test(s)) return true;
      if (/^>\s?/.test(s)) return true;
      if (tableAt(lines, i)) return true;
    }
    return false;
  }

  window.ChatMarkdown = {
    render: render,
    inline: inline,
    hasBlock: hasBlock,
    escapeHtml: escapeHtml
  };
})();
