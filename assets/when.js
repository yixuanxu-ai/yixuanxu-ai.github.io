// Choosing a date and time, in the visitor's own time zone. value() is in seconds, or null for "when you publish".
(function () {
  function el(tag, props) { return Object.assign(document.createElement(tag), props); }
  var count = 0;
  window.formatWhen = function (seconds) {
    return new Date(seconds * 1000).toLocaleString('en', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  };
  function readTime(text) {   // 9, 9:30, 21:30, 9:30 pm
    var m = /^\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?m?\.?\s*$/i.exec(text);
    if (!m) return null;
    var hour = +m[1], minute = +(m[2] || 0), half = (m[3] || '').toLowerCase();
    if (minute > 59 || hour > 23 || (half && (hour < 1 || hour > 12))) return null;
    return [half ? hour % 12 + (half === 'p' ? 12 : 0) : hour, minute];
  }

  window.whenPicker = function (root, label, changed) {
    var value = null, month = null, id = 'when-' + ++count;
    var wrap = el('div', { className: 'menu' }), button = el('button', { type: 'button', className: 'menu-button field' });
    var panel = el('div', { className: 'menu-list when', id: id, hidden: true });
    var title = el('b'), grid = el('div', { className: 'days' }), time = el('input', { autocomplete: 'off', id: id + '-time' });
    var error = el('p', { className: 'error' }), now = el('button', { type: 'button', className: 'small', textContent: 'When I publish' }), done = el('button', { type: 'button', className: 'small is-dark', textContent: 'Done' });
    function arrow(text, by) {
      var b = el('button', { type: 'button', className: 'small', textContent: text });
      b.setAttribute('aria-label', by < 0 ? 'Previous month' : 'Next month');
      b.addEventListener('click', function () { month = new Date(month.getFullYear(), month.getMonth() + by, 1); draw(); });
      return b;
    }
    var top = el('div', { className: 'when-top' }), bottom = el('div', { className: 'when-top' }), row = el('div', { className: 'when-time' });
    title.setAttribute('aria-live', 'polite');
    top.append(arrow('<', -1), title, arrow('>', 1));
    row.append(el('label', { htmlFor: time.id, textContent: 'Time' }), time);
    bottom.append(now, done);
    error.setAttribute('role', 'alert');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', label);
    panel.append(top, grid, row, error, bottom);
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', id);
    wrap.append(button, panel);
    root.append(wrap);

    function date() { return value === null ? null : new Date(value * 1000); }
    function face() {
      button.textContent = value === null ? 'When I publish' : formatWhen(value);
      button.setAttribute('aria-label', label + ': ' + button.textContent);
      if (document.activeElement !== time) time.value = (date() || new Date()).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
    }
    function draw(focusDay) {
      var y = month.getFullYear(), m = month.getMonth(), chosen = date(), today = new Date();
      title.textContent = month.toLocaleDateString('en', { month: 'long', year: 'numeric' });
      grid.replaceChildren();
      ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].forEach(function (d) { grid.append(el('span', { textContent: d })); });
      for (var gap = (month.getDay() + 6) % 7; gap; gap--) grid.append(el('i'));
      for (var d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) (function (d) {
        var day = new Date(y, m, d), b = el('button', { type: 'button', textContent: d });
        b.setAttribute('aria-label', day.toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' }));
        b.setAttribute('aria-pressed', !!chosen && chosen.toDateString() === day.toDateString());
        if (day.toDateString() === today.toDateString()) b.className = 'is-today';
        b.addEventListener('click', function () { pick(y, m, d); });
        b.addEventListener('keydown', function (e) {
          var by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
          if (!by) return;
          e.preventDefault();
          var to = new Date(y, m, d + by);
          month = new Date(to.getFullYear(), to.getMonth(), 1);
          draw(to.getDate());
        });
        grid.append(b);
        if (d === focusDay) b.focus();
      })(d);
    }
    function pick(y, m, d) {
      var t = readTime(time.value) || [9, 0];
      value = Math.floor(new Date(y, m, d, t[0], t[1]).getTime() / 1000);
      face();
      draw(d);
      changed();
    }
    time.addEventListener('input', function () {
      var t = readTime(time.value), day = date() || new Date();
      error.textContent = t ? '' : 'Write a time like 9:30 PM.';
      if (!t) return;
      value = Math.floor(new Date(day.getFullYear(), day.getMonth(), day.getDate(), t[0], t[1]).getTime() / 1000);
      face();
      draw();
      changed();
    });
    function close(refocus) {
      if (panel.hidden) return;
      panel.hidden = true;
      error.textContent = '';
      button.setAttribute('aria-expanded', 'false');
      if (refocus) button.focus();
      face();
    }
    button.addEventListener('click', function () {
      if (!panel.hidden) return close();
      var from = date() || new Date();
      month = new Date(from.getFullYear(), from.getMonth(), 1);
      panel.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      draw(from.getDate());
    });
    now.addEventListener('click', function () { value = null; changed(); close(true); });
    done.addEventListener('click', function () { close(true); });
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(true); }
      if (e.key === 'Enter' && e.target === time) { e.preventDefault(); close(true); }
    });
    document.addEventListener('pointerdown', function (e) { if (!wrap.contains(e.target)) close(); });
    face();
    return { value: function () { return value; }, set: function (v) { value = v; face(); } };
  };
})();
