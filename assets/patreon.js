// Becoming a Supporter: a popup with the two steps, joining on Patreon and linking it to the account here.
(function () {
  var JOIN = 'https://www.patreon.com/checkout/Theguywhosucks?rid=30401509';
  function el(tag, props, children) {
    var node = Object.assign(document.createElement(tag), props);
    node.append.apply(node, children || []);
    return node;
  }
  // Goes to Patreon to confirm who they are, then back to `page`, which gets ?patreon=yes, no, taken or failed.
  window.linkPatreon = function (page) {
    return auth.call('/patreon/start', { page: page }).then(function (data) { location.href = data.url; });
  };
  window.supporterPopup = function (page, note, done) {
    var error = el('p', { className: 'error' }), link = el('button', { type: 'button', className: 'button', textContent: 'Link Patreon' });
    var close = el('button', { type: 'button', className: 'popup-close', textContent: '×' });
    var popup = el('dialog', { className: 'popup' });
    close.setAttribute('aria-label', 'Close');
    error.setAttribute('role', 'alert');
    error.textContent = note || '';
    if (done) {
      popup.append(close, el('img', { src: '../assets/mascots/m1p.png', alt: '' }), el('h2', { textContent: 'You’re a Supporter' }),
        el('p', { textContent: 'Your Patreon is linked, and m1+ and v1 are unlocked. Thank you!' }));
    } else {
      popup.append(close, el('img', { src: '../assets/mascots/m1p.png', alt: '' }), el('h2', { textContent: 'Become a Supporter' }),
        el('p', { textContent: 'Supporters can use m1+ and v1 in the playground. It’s $15 a month, paid through Patreon.' }),
        el('ol', {}, [
          el('li', {}, [el('div', {}, [el('b', { textContent: 'Join on Patreon' }), el('span', { textContent: 'Opens in a new tab.' })]),
            el('a', { className: 'button quiet', href: JOIN, target: '_blank', rel: 'noopener', textContent: 'Join' })]),
          el('li', {}, [el('div', {}, [el('b', { textContent: 'Link your Patreon' }), el('span', { textContent: 'So this site knows you’re a Supporter.' })]), link])
        ]), error);
      link.addEventListener('click', function () {
        error.textContent = '';
        link.disabled = true;
        linkPatreon(page).catch(function (problem) { error.textContent = problem.message; link.disabled = false; });
      });
    }
    close.addEventListener('click', function () { popup.close(); });
    popup.addEventListener('click', function (e) { if (e.target === popup) popup.close(); });   // outside the box
    popup.addEventListener('close', function () { popup.remove(); });
    document.body.append(popup);
    popup.showModal();
    return popup;
  };
  window.patreonNotes = {
    no: 'That Patreon account isn’t a Supporter yet. If you’ve just joined, wait a minute and link it again.',
    taken: 'That Patreon account is already linked to another account here.',
    failed: 'Patreon didn’t confirm that. Try again.'
  };
})();
