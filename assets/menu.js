// Dropdowns drawn by the site instead of the system.
//   menu(button, items, pick)  a list of actions or choices that opens under a button
//   dropdown(select)           replaces a <select>; the select stays in the page, hidden, and still fires "change"
(function () {
  var count = 0;

  window.menu = function (button, getItems, pick, role) {
    var wrap = document.createElement('div'), list = document.createElement('div');
    wrap.className = 'menu';
    button.replaceWith(wrap);
    wrap.append(button, list);
    list.className = 'menu-list';
    list.id = 'menu-' + ++count;
    list.hidden = true;
    list.setAttribute('role', role || 'menu');
    button.type = 'button';
    button.classList.add('menu-button');
    button.setAttribute('aria-haspopup', role || 'menu');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', list.id);
    var typed = '', typedAt = 0;

    function options() { return Array.from(list.querySelectorAll('button')); }
    function close(refocus) {
      if (list.hidden) return;
      list.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      if (refocus) button.focus();
    }
    function open(last) {
      var group, chosen;
      list.replaceChildren();
      getItems().forEach(function (item) {
        if (item.group && item.group !== group) {
          var title = document.createElement('div');
          title.className = 'menu-group';
          title.textContent = group = item.group;
          list.append(title);
        }
        var row = document.createElement('button');
        row.type = 'button';
        row.tabIndex = -1;
        row.textContent = item.label;
        if (item.icon) row.prepend(item.icon);
        row.setAttribute('role', role === 'listbox' ? 'option' : 'menuitem');
        if (role === 'listbox') row.setAttribute('aria-selected', !!item.selected);
        row.addEventListener('click', function () { close(true); pick(item.value); });
        if (item.selected) chosen = row;
        list.append(row);
      });
      list.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      // Keep it on the screen: line up with the right edge if the left would overflow.
      list.classList.remove('is-right');
      list.classList.toggle('is-right', list.getBoundingClientRect().right > document.documentElement.clientWidth - 8);
      list.style.maxHeight = Math.max(140, innerHeight - button.getBoundingClientRect().bottom - 20) + 'px';
      var all = options(), first = chosen || all[last ? all.length - 1 : 0];
      if (first) { first.focus({ preventScroll: true }); first.scrollIntoView({ block: 'nearest' }); }
    }

    button.addEventListener('click', function () { if (list.hidden) open(); else close(); });
    button.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(e.key === 'ArrowUp'); }
    });
    list.addEventListener('keydown', function (e) {
      var all = options(), i = all.indexOf(document.activeElement);
      var to = { ArrowDown: i + 1, ArrowUp: i - 1 + all.length, Home: 0, End: all.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); all[to % all.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close(true);
      else if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey) {
        typed = (Date.now() - typedAt < 700 ? typed : '') + e.key.toLowerCase();
        typedAt = Date.now();
        var hit = all.find(function (o) { return o.textContent.toLowerCase().startsWith(typed); });
        if (hit) hit.focus();
      }
    });
    document.addEventListener('pointerdown', function (e) { if (!wrap.contains(e.target)) close(); });
    wrap.addEventListener('focusout', function (e) { if (e.relatedTarget && !wrap.contains(e.relatedTarget)) close(); });
    return wrap;
  };

  window.dropdown = function (select) {
    var button = document.createElement('button'), name = select.getAttribute('aria-label');
    function refresh() {
      var now = select.selectedOptions[0];
      button.textContent = now ? now.textContent : '';
      button.setAttribute('aria-label', now && now.value ? name + ': ' + now.textContent : name);
    }
    select.after(button);
    select.hidden = true;
    menu(button, function () {
      return Array.from(select.options).filter(function (o) { return o.value; }).map(function (o) {
        return { label: o.textContent, value: o.value, selected: o.selected, group: o.parentNode.label };
      });
    }, function (value) {
      select.value = value;
      select.dispatchEvent(new Event('change'));
      refresh();
    }, 'listbox');
    select.addEventListener('refresh', refresh);
    refresh();
  };
})();
