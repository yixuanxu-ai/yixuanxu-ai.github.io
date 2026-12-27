// The status page. It checks again every 30 seconds while it's open.
(function () {
  function $(id) { return document.getElementById(id); }
  function el(tag, props) { return Object.assign(document.createElement(tag), props); }
  var SERVICES = [
    ['server', 'Site server', 'Posts, comments and accounts'],
    ['major', 'Major', 'Chat'],
    ['m1', 'm1', 'Pixel art'],
    ['m1p', 'm1+', 'Pixel art for Supporters'],
    ['v1', 'v1', 'Animated scenes for Supporters'],
    ['pedestrians', 'Pedestrians', 'Finds people in photos'],
    ['coldet', 'ColDet', 'Names colors'],
    ['vanilla', 'Vanilla', 'Runs code from the editor']
  ];
  function show(services) {   // null: the server itself can't be reached, so nothing else can be either
    var down = 0;
    $('services').replaceChildren.apply($('services'), SERVICES.map(function (s) {
      var up = !!services && (s[0] === 'server' || services[s[0]]), row = el('li'), text = el('div');
      if (!up) down++;
      text.append(el('b', { textContent: s[1] }), el('span', { textContent: s[2] }));
      row.append(s[0] === 'server' ? el('img', { src: '../assets/icon.svg', alt: '' }) : el('img', { src: '../assets/mascots/' + s[0] + '.png', alt: '' }),
        text, el('span', { className: 'state ' + (up ? 'is-up' : 'is-down'), textContent: up ? 'Working' : 'Down' }));
      return row;
    }));
    $('summary').textContent = !services ? 'The server can’t be reached, so posts, accounts and the playground are down.' :
      !down ? 'Everything is working.' : down === 1 ? 'One thing is down.' : down + ' things are down.';
  }
  function check() {
    if (document.hidden) return;
    auth.call('/status').then(function (data) {
      show(data.services);
      $('checked').textContent = 'Checked at ' + new Date(data.checked * 1000).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit', second: '2-digit' }) + '.';
    }, function () {
      show(null);
      $('checked').textContent = 'Trying again every 30 seconds.';
    });
  }
  check();
  setInterval(check, 30000);
  document.addEventListener('visibilitychange', check);
})();
