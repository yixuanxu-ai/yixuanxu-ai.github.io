// The blog on the homepage. Two rows show at a time, and this moves through them with its own springy scrolling.
// In windows too short for two rows, the page scrolls normally instead.
(function () {
  var feed = document.getElementById('feed'), cards = document.getElementById('cards'), rail = document.getElementById('rail');
  var up = document.getElementById('up'), down = document.getElementById('down'), thumb = document.getElementById('thumb');
  var tall = matchMedia('(min-height: 600px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  function el(tag, props) { return Object.assign(document.createElement(tag), props); }

  // ---- The cards
  function show(posts) {
    if (!posts.length) return say('No posts yet.');
    cards.replaceChildren.apply(cards, posts.map(function (p) {
      var card = el('a', { className: 'card', href: 'blog/post/index.html?' + p.slug, draggable: false });
      var foot = el('div', { className: 'card-foot' }), arrow = el('span', { className: 'arrow', textContent: '>' }), date = new Date(p.published * 1000);
      arrow.setAttribute('aria-hidden', 'true');
      foot.append(arrow, el('time', { dateTime: date.toISOString(), textContent: date.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' }) }));
      card.append(el('img', { src: AUTH_URL + '/image?id=' + p.thumbnail, alt: '', width: 800, height: 400, draggable: false }),
        el('h2', { textContent: p.title }), el('p', { textContent: p.summary }), foot);
      return card;
    }));
    cards.removeAttribute('aria-busy');
    measure();
  }
  function say(text) {
    cards.replaceChildren(el('p', { className: 'hint', textContent: text }));
    cards.removeAttribute('aria-busy');
    measure();
  }

  // ---- Scrolling. Each column has its own spring, so the right one trails a little behind the left.
  var springs = [{ at: 0, speed: 0, pull: 190, drag: 21 }, { at: 0, speed: 0, pull: 125, drag: 17 }];
  var row = 0, step = 0, last = 0, held = null, frame = 0, before = 0;

  function measure() {
    var first = cards.children[0], count = cards.querySelectorAll('.card').length;
    last = tall.matches ? Math.max(0, Math.ceil(count / 2) - 2) : 0;
    step = first ? first.offsetHeight + parseFloat(getComputedStyle(cards).rowGap) : 0;
    row = Math.min(row, last);
    rail.hidden = !last;
    feed.classList.toggle('is-moving', !!last);
    springs.forEach(function (s) { s.at = row * step; s.speed = 0; });
    paint();
  }
  function paint() {
    var height = cards.clientHeight, size = step || 1;
    Array.from(cards.children).forEach(function (card, i) {
      if (!last) { card.style.transform = card.style.opacity = ''; return; }
      var y = Math.floor(i / 2) * step - springs[i % 2].at;
      // Cards shrink and fade slightly as they pass the edge.
      var out = Math.min(1, Math.max(0, -y, y + size - height - (size - card.offsetHeight)) / size);
      card.style.transform = 'translateY(' + -springs[i % 2].at + 'px) scale(' + (1 - out * 0.08) + ')';
      card.style.opacity = 1 - out * 0.7;
    });
    up.disabled = row <= 0;
    down.disabled = row >= last;
    var share = 2 / (last + 2);
    thumb.style.height = share * 100 + '%';
    thumb.style.top = Math.min(1 - share, Math.max(0, springs[0].at / size / (last + 2))) * 100 + '%';
  }
  function tick(now) {
    var dt = Math.min(0.032, (now - before) / 1000 || 0.016), goal = held === null ? row * step : held, moving = false;
    before = now;
    springs.forEach(function (s) {
      for (var i = 0; i < 4; i++) {
        s.speed += ((goal - s.at) * s.pull - s.speed * s.drag) * dt / 4;
        s.at += s.speed * dt / 4;
      }
      if (Math.abs(goal - s.at) > 0.3 || Math.abs(s.speed) > 4) moving = true;
      else if (held === null) { s.at = goal; s.speed = 0; }
    });
    paint();
    frame = moving || held !== null ? requestAnimationFrame(tick) : 0;
  }
  function run() {
    if (still.matches && held === null) { springs.forEach(function (s) { s.at = row * step; s.speed = 0; }); paint(); return; }
    if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); }
  }
  function go(to) {
    if (!last) return;
    var next = Math.min(last, Math.max(0, to));
    if (next === row && to !== row && !still.matches) springs.forEach(function (s) { s.speed += (to > row ? 1 : -1) * 320; });   // a nudge at the ends
    row = next;
    run();
  }

  up.addEventListener('click', function () { go(row - 1); });
  down.addEventListener('click', function () { go(row + 1); });
  document.addEventListener('keydown', function (e) {
    if (!last || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    var to = { ArrowDown: row + 1, ArrowUp: row - 1, PageDown: row + 2, PageUp: row - 2, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(e.key.startsWith('Page') ? Math.min(last, Math.max(0, to)) : to);
  });
  // Tabbing to a card brings it into view.
  cards.addEventListener('focusin', function (e) {
    var at = Math.floor(Array.from(cards.children).indexOf(e.target.closest('.card')) / 2);
    if (last && at >= 0 && (at < row || at > row + 1)) go(at < row ? at : at - 1);
  });

  // One swipe of a wheel or trackpad moves one row; a long one keeps going.
  var pushed = 0, wheelAt = 0, movedAt = 0;
  window.addEventListener('wheel', function (e) {
    if (!last || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    var now = performance.now(), fresh = now - wheelAt > 140, by = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 400 : 1);
    wheelAt = now;
    if (fresh || by * pushed < 0) pushed = 0;
    pushed += by;
    if (now - movedAt < 260 || Math.abs(pushed) < (fresh || now - movedAt > 900 ? 24 : 260)) return;
    movedAt = now;
    go(row + (pushed > 0 ? 1 : -1));
    pushed = 0;
  }, { passive: false });

  // On touch screens the cards follow the finger, then settle on a row.
  var touch = null, dragged = false;
  cards.addEventListener('pointerdown', function (e) {
    dragged = false;
    if (last && e.pointerType !== 'mouse') touch = { id: e.pointerId, y: e.clientY, from: springs[0].at, lastY: e.clientY, time: e.timeStamp, speed: 0 };
  });
  cards.addEventListener('pointermove', function (e) {
    if (!touch || e.pointerId !== touch.id) return;
    var by = touch.y - e.clientY;
    if (!dragged && Math.abs(by) < 8) return;
    if (!dragged) { dragged = true; cards.setPointerCapture(e.pointerId); }
    touch.speed = (touch.lastY - e.clientY) / Math.max(1, e.timeStamp - touch.time);
    touch.lastY = e.clientY;
    touch.time = e.timeStamp;
    var to = touch.from + by, end = last * step;
    held = to < 0 ? to / 3 : to > end ? end + (to - end) / 3 : to;
    run();
  });
  function release() {
    if (!touch) return;
    if (dragged) {
      var to = Math.round((held + touch.speed * 180) / step);
      held = null;
      row = Math.min(last, Math.max(0, to));
      run();
    }
    touch = null;
  }
  cards.addEventListener('pointerup', release);
  cards.addEventListener('pointercancel', release);
  cards.addEventListener('click', function (e) { if (dragged) { e.preventDefault(); dragged = false; } }, true);
  new ResizeObserver(measure).observe(cards);

  // ---- Show the last known list straight away, then the current one.
  var saved = localStorage.getItem('portfolio-posts-2');
  try { if (saved) show(JSON.parse(saved)); } catch (e) { saved = null; }
  auth.call('/posts').then(function (data) {
    var now = JSON.stringify(data.posts);
    if (now !== saved) show(data.posts);
    localStorage.setItem('portfolio-posts-2', now);
  }, function () { if (!saved) say('Posts can’t be loaded right now. Try again in a moment.'); });
})();

// A dot next to Status: green when everything works, red when something is down.
(function () {
  var link = document.getElementById('status'), dot = document.createElement('i');
  function mark(up) {
    dot.className = 'dot ' + (up ? 'is-up' : 'is-down');
    link.setAttribute('aria-label', up ? 'Status: everything is working' : 'Status: something is down');
    link.append(dot);
  }
  auth.call('/status').then(function (data) {
    mark(Object.values(data.services).every(Boolean));
  }, function () { mark(false); });
})();
