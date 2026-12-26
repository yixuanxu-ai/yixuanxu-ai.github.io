// On the homepage: posts written with the builder go in front of the ones that are part of the site.
(function () {
  var cards = document.querySelector('.cards'), added = [];
  function el(tag, props) { return Object.assign(document.createElement(tag), props); }
  function show(posts) {
    added.forEach(function (n) { n.remove(); });
    added = posts.map(function (p) {
      var card = el('a', { className: 'card', href: 'blog/post/index.html?' + p.slug });
      var arrow = el('span', { className: 'arrow', textContent: '>' });
      arrow.setAttribute('aria-hidden', 'true');
      card.append(el('img', { src: AUTH_URL + '/image?id=' + p.thumbnail, alt: '', width: 800, height: 400 }),
        el('h2', { textContent: p.title }), el('p', { textContent: p.summary }), arrow);
      return card;
    });
    cards.prepend.apply(cards, added);
  }
  // Show the last known list straight away, then the current one.
  var saved = localStorage.getItem('portfolio-posts');
  try { if (saved) show(JSON.parse(saved)); } catch (e) { saved = null; }
  auth.call('/posts').then(function (data) {
    var now = JSON.stringify(data.posts);
    if (now !== saved) show(data.posts);
    localStorage.setItem('portfolio-posts', now);
  }, function () {});
})();
