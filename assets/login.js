(function () {
  // Public-domain works from The Met's Open Access collection.
  var ART = [
    [436535, 'Wheat Field with Cypresses', 'Vincent van Gogh, 1889'],
    [437980, 'Cypresses', 'Vincent van Gogh, 1889'],
    [45434, 'The Great Wave', 'Katsushika Hokusai, ca. 1830–32'],
    [435809, 'The Harvesters', 'Pieter Bruegel the Elder, 1565'],
    [437881, 'Young Woman with a Water Pitcher', 'Johannes Vermeer, ca. 1662'],
    [436819, 'Mäda Primavesi', 'Gustav Klimt, 1912–13'],
    [435882, 'Still Life with Apples and a Pot of Primroses', 'Paul Cézanne, ca. 1890'],
    [438012, 'Bouquet of Chrysanthemums', 'Auguste Renoir, 1881']
  ];
  function $(id) { return document.getElementById(id); }

  // Pick at random, but never the same one twice in a row.
  var last = Number(localStorage.getItem('portfolio-art'));
  var choices = ART.filter(function (a) { return a[0] !== last; });
  var art = choices[Math.floor(Math.random() * choices.length)];
  localStorage.setItem('portfolio-art', art[0]);
  $('art').src = '../assets/art/' + art[0] + '.jpg';
  $('art').alt = art[1] + ' by ' + art[2];
  $('art-link').textContent = art[1] + ', ' + art[2];
  $('art-link').href = 'https://www.metmuseum.org/art/collection/search/' + art[0];

  // After logging in, go back to the post or the playground, wherever they came from.
  var post = new URLSearchParams(location.search).get('post');
  var next = /^[a-z0-9-]+$/.test(post || '') ? '../blog/' + post + '/index.html#comments' : '../index.html';
  var place = new URLSearchParams(location.search).get('playground');
  var toPlayground = place !== null;
  if (toPlayground) next = place === 'vanilla' ? '../playground/vanilla/index.html' : '../playground/index.html#' + place.replace(/[^a-z0-9]/g, '');
  var params = new URLSearchParams(location.search), to = params.get('to'), made = params.get('made');
  if (to === 'settings' || to === 'write') next = '../' + to + '/index.html';
  if (/^[a-z0-9-]+$/.test(made || '')) next = '../blog/post/index.html?' + made + '#comments';
  $('continue').href = next;
  $('continue').textContent = toPlayground ? 'Go to the playground' : to ? 'Continue' : next === '../index.html' ? 'Go to the blog' : 'Back to the post';

  var signingUp = location.hash === '#signup';

  function show() {
    var session = auth.get();
    $('form').hidden = !!session;
    $('signed-in').hidden = !session;
    if (session) $('who').textContent = session.username;
    var action = signingUp ? 'Sign up' : 'Log in';
    $('title').textContent = $('submit').textContent = action;
    $('hint').hidden = !signingUp;
    $('password').autocomplete = signingUp ? 'new-password' : 'current-password';
    $('switch-text').textContent = signingUp ? 'Have an account?' : 'New here?';
    $('switch').textContent = signingUp ? 'Log in' : 'Sign up';
    $('error').textContent = '';
    document.title = (session ? 'Account' : action) + ' | Yixuan Xu';
  }

  $('switch').addEventListener('click', function () {
    signingUp = !signingUp;
    history.replaceState(null, '', location.pathname + location.search + (signingUp ? '#signup' : ''));
    show();
    $('username').focus();
  });

  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    $('error').textContent = '';
    $('submit').disabled = true;
    auth.call(signingUp ? '/signup' : '/login', {
      username: $('username').value,
      password: $('password').value
    }).then(function (session) {
      auth.set(session);
      location.href = next;
    }, function (problem) {
      $('error').textContent = problem.message;
    }).then(function () { $('submit').disabled = false; });
  });

  $('logout').addEventListener('click', function () {
    auth.call('/logout', {}).catch(function () {}).then(function () { auth.set(null); show(); });
  });

  show();
  // Forget a session the server no longer accepts.
  if (auth.get()) auth.call('/me').catch(function (problem) {
    if (problem.status === 401) { auth.set(null); show(); }
  });
})();
