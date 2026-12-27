// Where the sign-in server lives (server/auth.py).
var AUTH_URL = 'https://server.tail8c8f14.ts.net:10000';

var auth = {
  get: function () {
    try { return JSON.parse(localStorage.getItem('portfolio-session')); } catch (e) { return null; }
  },
  set: function (session) {
    if (session) localStorage.setItem('portfolio-session', JSON.stringify(session));
    else localStorage.removeItem('portfolio-session');
  },
  call: function (path, body, seconds) {
    var session = auth.get(), headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (session) headers.Authorization = 'Bearer ' + session.token;
    return fetch(AUTH_URL + path, {
      method: body ? 'POST' : 'GET',
      headers: headers,
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout((seconds || 15) * 1000)
    }).catch(function () {
      throw { status: 0, message: location.protocol === 'file:'
        ? 'Signing in doesn’t work when the page is opened as a file. Use the website instead.'
        : 'Can’t reach the sign-in server. Try again in a moment.' };
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw { status: res.status, message: data.error || 'Something went wrong. Try again.' };
        if (data.error) throw { status: data.status || 0, message: data.error };   // a problem partway through
        return data;
      });
    });
  }
};

// On the homepage, the account link shows the username and opens Settings. The owner also gets a Write link.
(function () {
  var link = document.getElementById('account'), session = auth.get();
  if (!link || !session) return;
  function show() {
    link.textContent = session.username;
    link.href = 'settings/index.html';
    var write = document.getElementById('write');
    if (session.owner && !write) {
      link.before(Object.assign(document.createElement('a'), { id: 'write', href: 'write/index.html', textContent: 'Write' }), ' ');
    } else if (!session.owner && write) write.remove();
  }
  show();
  auth.call('/me').then(function (me) {
    session.owner = me.owner;
    auth.set(session);
    show();
  }, function (problem) {
    if (problem.status === 401) { auth.set(null); link.textContent = 'Log in'; link.href = 'login/index.html'; }
  });
})();
