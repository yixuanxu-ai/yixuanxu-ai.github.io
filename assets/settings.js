(function () {
  function $(id) { return document.getElementById(id); }
  function signedOut() {
    auth.set(null);
    $('settings').hidden = true;
    $('notice').hidden = false;
    $('notice').replaceChildren(Object.assign(document.createElement('a'), { href: '../login/index.html?to=settings', textContent: 'Log in' }), ' to change your settings.');
  }
  // Run one request for a section, with its own status and error lines.
  function send(section, path, body, done) {
    var status = $(section + '-status'), error = $(section + '-error');
    if (status) status.textContent = '';
    error.textContent = '';
    return auth.call(path, body, 40).then(function (data) {
      if (status && done) status.textContent = done;
      return data;
    }, function (problem) {
      if (problem.status === 401) signedOut(); else error.textContent = problem.message;
      throw problem;
    });
  }
  if (!auth.get()) return signedOut();

  var maker = pictureMaker($('avatar'), { w: 16, h: 16, scale: 16, changed: function () { $('avatar-status').textContent = ''; } });
  auth.call('/me').then(function (me) {
    $('who').textContent = me.username;
    $('settings').hidden = false;
    $('delete-section').hidden = me.owner;
    $('remove-avatar').hidden = !me.avatar;
    if (me.avatar) maker.open(me.art, AUTH_URL + '/avatar?user=' + me.username + '&v=' + me.avatar);
  }, function (problem) {
    if (problem.status === 401) return signedOut();
    $('notice').hidden = false;
    $('notice').textContent = problem.message;
  });

  $('save-avatar').addEventListener('click', function () {
    var picture = maker.isDirty() && maker.result();
    if (!picture) { $('avatar-status').textContent = 'Draw or choose a picture first.'; return; }
    send('avatar', '/avatar', picture, 'Saved.').then(function () { maker.saved(); $('remove-avatar').hidden = false; }, function () {});
  });
  $('remove-avatar').addEventListener('click', function () {
    send('avatar', '/avatar', { image: '', art: '' }, 'Removed.').then(function () { $('remove-avatar').hidden = true; }, function () {});
  });
  $('password-form').addEventListener('submit', function (e) {
    e.preventDefault();
    send('password', '/password', { current: $('current').value, password: $('new').value }, 'Password changed.').then(function () { e.target.reset(); }, function () {});
  });
  $('others').addEventListener('click', function () { send('others', '/logout/others', {}, 'Done. Only this device is logged in.').catch(function () {}); });
  $('delete-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!confirm('Delete your account and all your comments for good?')) return;
    send('delete', '/account/delete', { password: $('delete-password').value }).then(function () {
      auth.set(null);
      location.href = '../index.html';
    }, function () {});
  });
  $('logout').addEventListener('click', function () {
    auth.call('/logout', {}).catch(function () {}).then(function () { auth.set(null); location.href = '../index.html'; });
  });
})();
