// Links name index.html so the site also opens from disk. On the web, use the short addresses.
if (location.protocol !== 'file:') {
  var shorten = function (url) { return url.replace(/\/index\.html(?=$|[?#])/, '/'); };
  history.replaceState(history.state, '', shorten(location.href));
  document.querySelectorAll('a[href]').forEach(function (a) {
    if (a.origin === location.origin) a.href = shorten(a.href);
  });
}

// A pixel cat that pops up in the bottom right corner. Click it to pet it.
(function () {
  // Cookie dough: cream, chocolate chips and a bit of brown. K black, w cream, b brown, o eyes, p nose.
  var COLORS = { K: '#111', w: '#fff1d6', b: '#b5763f', o: '#111', p: '#e58a9a' };
  // Body and head, then two tail positions. One character is one pixel.
  var BODY = [
    '...K........K.......',
    '..KbK......KKK......',
    '..KbbK....KKKK......',
    '..KbbbKKKKKKKK......',
    '.KbbbbwwwwKKKKK.....',
    '.KbbbwwwwwwKKKK.....',
    '.KwwwwwwwwwwwwK.....',
    '.KwwowwwwwwowwK.....',
    '.KwwowwppwwowwK.....',
    '.KwwwwwwwwwwwwK.....',
    '..KwwwwwwwwwwK......',
    '...KKwwwwwwKK.......',
    '..KwwwwKwwwwwK......',
    '..KwbbwwwwwKKK......',
    '.KwwbbwwwwKKKKK.....',
    '.KwwwwwwKwwKKKK.....',
    '.KwwwKwwwwwwwwK.....',
    '.KwwKwwwwwwKwwK.....'
  ];
  var TAILS = [
    { 8: [17, 18], 9: [17, 18], 10: [17, 18], 11: [17, 18], 12: [17, 18], 13: [16, 17], 14: [16, 17], 15: [15, 16], 16: [15, 16], 17: [15] },
    { 11: [17, 18], 12: [17, 18], 13: [17, 18], 14: [17, 18], 15: [16, 17], 16: [15, 16, 17], 17: [15] }
  ];
  var HEART = ['.#.#.', '#####', '.###.', '..#..'];

  function rect(x, y, color) {
    return '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02" fill="' + color + '"/>';
  }
  function draw(tail, asleep) {
    var out = '', tip = Number(Object.keys(TAILS[tail])[0]) + 2;
    BODY.forEach(function (row, y) {
      row.split('').forEach(function (c, x) {
        if (c === 'o' && asleep && y === 7) c = 'w';  // closed eyes are half as tall
        if (COLORS[c]) out += rect(x, y, COLORS[c]);
      });
      (TAILS[tail][y] || []).forEach(function (x) { out += rect(x, y, y < tip ? COLORS.K : COLORS.b); });  // black tip
    });
    return out;
  }
  function svg(w, h, body) {
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges" aria-hidden="true">' + body + '</svg>';
  }

  var cat = document.createElement('button');
  cat.type = 'button';
  cat.className = 'cat';
  cat.setAttribute('aria-label', 'Pet the cat');
  cat.innerHTML =
    '<span class="cat-heart">' + svg(5, 4, HEART.map(function (row, y) {
      return row.split('').map(function (c, x) { return c === '#' ? rect(x, y, COLORS.p) : ''; }).join('');
    }).join('')) + '</span>' +
    '<span class="cat-window">' + svg(20, 18, draw(0, false)) + '</span>';
  document.body.appendChild(cat);

  var sprite = cat.querySelector('.cat-window svg');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var tick = 0, petting = 0;

  function render() {
    var blink = !still && tick % 14 === 13;
    var tail = !still && tick % 10 > 7 ? 1 : 0;
    sprite.innerHTML = draw(tail, petting || blink);
  }
  if (!still) setInterval(function () { tick++; render(); }, 250);

  cat.addEventListener('click', function () {
    clearTimeout(petting);
    petting = setTimeout(function () { petting = 0; cat.classList.remove('is-happy'); render(); }, 1400);
    cat.classList.add('is-happy');
    render();
  });

  // Pop up shortly after the corner comes into view.
  new IntersectionObserver(function (entries, observer) {
    if (!entries[0].isIntersecting) return;
    observer.disconnect();
    setTimeout(function () { cat.classList.add('is-up'); }, still ? 0 : 900);
  }).observe(cat);
})();
