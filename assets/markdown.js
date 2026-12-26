// Markdown to page elements. Text is only ever added as text, so a post can't add HTML or scripts.
// Supports headings, bold, italic, underline (<u>), strikethrough, links, images, lists, quotes, code, tables and lines.
(function () {
  function el(tag, children) {
    var node = document.createElement(tag);
    if (children) node.append.apply(node, children);
    return node;
  }
  function safe(address) {
    try { return /^(https?|mailto):$/.test(new URL(address, 'https://example.com').protocol) ? address : null; } catch (e) { return null; }
  }

  var INLINE = new RegExp([
    /\\([\\`*_{}\[\]()#+\-.!~<>|])/,                                  // 1 escaped character
    /(`+)([\s\S]*?[^`])\2(?!`)/,                                      // 2, 3 code
    /!\[([^\]]*)\]\(([^)\s]+)\)/,                                     // 4, 5 image
    /\[((?:[^\[\]]|\[[^\]]*\])+)\]\(([^)\s]+)\)/,                     // 6, 7 link
    /\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)/,                               // 8 bold
    /\*(?=[^\s*])((?:\*\*[^*]+\*\*|[^*])+)\*(?!\*)/,                  // 9 italic
    /(?<![A-Za-z0-9_])_(?=[^\s_])([^_]+)_(?![A-Za-z0-9_])/,           // 10 italic
    /~~(?=\S)([\s\S]*?\S)~~/,                                         // 11 strikethrough
    /<u>([\s\S]*?)<\/u>/,                                             // 12 underline
    /(https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"])/                        // 13 bare address
  ].map(function (r) { return r.source; }).join('|'), 'g');

  function inline(text) {
    var out = [], at = 0;
    Array.from(text.matchAll(INLINE)).forEach(function (m) {
      out.push(text.slice(at, m.index));
      at = m.index + m[0].length;
      if (m[1]) out.push(m[1]);
      else if (m[3]) out.push(el('code', [m[3].replace(/^ (.*) $/, '$1')]));
      else if (m[5]) {
        var id = /^image:([a-f0-9]{32})$/.exec(m[5]), src = id ? AUTH_URL + '/image?id=' + id[1] : safe(m[5]);
        if (!src) return out.push(m[0]);
        out.push(Object.assign(el('img'), { src: src, alt: m[4], loading: 'lazy' }));
      } else if (m[7]) {
        if (!safe(m[7])) return out.push(m[0]);
        out.push(Object.assign(el('a', inline(m[6])), { href: m[7] }));
      } else if (m[13]) out.push(Object.assign(el('a', [m[13]]), { href: m[13] }));
      else if (m[8]) out.push(el('strong', inline(m[8])));
      else if (m[9] || m[10]) out.push(el('em', inline(m[9] || m[10])));
      else if (m[11]) out.push(el('s', inline(m[11])));
      else out.push(el('u', inline(m[12] || '')));
    });
    out.push(text.slice(at));
    return out;
  }

  var ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/, RULE = /^\s*([-*_])(\s*\1){2,}\s*$/, FENCE = /^\s*(`{3,}|~{3,})/;
  var SPLIT = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
  function cells(line) {
    return line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(function (c) { return c.trim(); });
  }

  function blocks(lines) {
    var out = [], i = 0;
    while (i < lines.length) {
      var line = lines[i], m;
      if (!line.trim()) i++;
      else if ((m = FENCE.exec(line))) {
        var code = [], end = m[1];
        for (i++; i < lines.length && !lines[i].trim().startsWith(end); i++) code.push(lines[i]);
        i++;
        out.push(el('pre', [el('code', [code.join('\n')])]));
      } else if ((m = /^(#{1,4})\s+(.*?)\s*#*$/.exec(line))) {   // the post's title is the only h1
        out.push(el(m[1].length < 3 ? 'h2' : 'h3', inline(m[2])));
        i++;
      } else if (RULE.test(line)) { out.push(el('hr')); i++; }
      else if (/^\s*>/.test(line)) {
        var quote = [];
        for (; i < lines.length && /^\s*>/.test(lines[i]); i++) quote.push(lines[i].replace(/^\s*> ?/, ''));
        out.push(el('blockquote', blocks(quote)));
      } else if ((m = ITEM.exec(line))) {
        var depth = m[1].length, numbered = /\d/.test(m[2]), list = el(numbered ? 'ol' : 'ul');
        if (numbered && parseInt(m[2], 10) !== 1) list.start = parseInt(m[2], 10);
        while (i < lines.length && (m = ITEM.exec(lines[i])) && m[1].length === depth && /\d/.test(m[2]) === numbered && !RULE.test(lines[i])) {
          var inside = [];
          for (i++; i < lines.length && lines[i].trim() && /^\s*/.exec(lines[i])[0].length > depth; i++) inside.push(lines[i].slice(depth + 2));
          list.append(el('li', inline(m[3]).concat(blocks(inside))));
          if (i + 1 < lines.length && !lines[i].trim() && ITEM.test(lines[i + 1])) i++;   // a gap between items
        }
        out.push(list);
      } else if (line.includes('|') && SPLIT.test(lines[i + 1] || '') && lines[i + 1].includes('-')) {
        var head = cells(line), body = el('tbody');
        for (i += 2; i < lines.length && lines[i].includes('|'); i++) {
          var row = cells(lines[i]);
          body.append(el('tr', head.map(function (_, n) { return el('td', inline(row[n] || '')); })));
        }
        out.push(el('table', [el('thead', [el('tr', head.map(function (c) { return el('th', inline(c)); }))]), body]));
      } else {
        var text = [line];
        for (i++; i < lines.length && lines[i].trim() && !FENCE.test(lines[i]) && !ITEM.test(lines[i]) && !/^\s*(>|#{1,4}\s)/.test(lines[i]) && !RULE.test(lines[i]); i++) text.push(lines[i]);
        out.push(el('p', inline(text.map(function (t) { return t.trim(); }).join('\n'))));
      }
    }
    return out;
  }

  window.markdown = function (text) { return blocks(text.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').split('\n')); };
})();
