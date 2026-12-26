(function () {
  function $(id) { return document.getElementById(id); }
  function el(tag, props) { return Object.assign(document.createElement(tag), props); }
  function errorIn(panel) { return $(panel).querySelector('.error'); }

  function gate() {
    $('gate').hidden = !!auth.get();
    $('play').hidden = !auth.get();
  }
  function failed(panel, problem) {
    if (problem.status === 401) { auth.set(null); gate(); return; }
    errorIn(panel).textContent = problem.message;
  }

  // Tabs
  var stopCamera = function () {};   // set while a webcam is on
  var tabs = ['major', 'm1', 'm1p', 'v1', 'pedestrians', 'coldet'];
  function open(name, focus) {
    stopCamera();
    tabs.forEach(function (t) {
      var on = t === name;
      $(t).hidden = !on;
      $('tab-' + t).setAttribute('aria-selected', on);
      $('tab-' + t).tabIndex = on ? 0 : -1;
    });
    if (focus) $('tab-' + name).focus();
    history.replaceState(null, '', '#' + name);
  }
  tabs.forEach(function (t, i) {
    $('tab-' + t).addEventListener('click', function () { open(t); });
    $('tab-' + t).addEventListener('keydown', function (e) {
      var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) open(tabs[(i + step + tabs.length) % tabs.length], true);
    });
  });

  // Major
  var messages = [];
  function bubble(who, text) {
    var node = el('div', { className: 'bubble ' + who, textContent: text });
    $('chat').append(node);
    $('chat').scrollTop = $('chat').scrollHeight;
    return node;
  }
  $('major-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var text = $('message').value.trim(), send = e.target.querySelector('button');
    if (!text || send.disabled) return;
    errorIn('major').textContent = '';
    send.disabled = true;
    $('message').value = '';
    var mine = bubble('me', text), reply = bubble('bot', '…');
    var next = messages.concat({ role: 'user', content: text });
    auth.call('/play/major', { messages: next.slice(-15) }, 75).then(function (data) {
      reply.textContent = data.reply;
      messages = next.concat({ role: 'assistant', content: data.reply || '…' });
      $('chat').scrollTop = $('chat').scrollHeight;
    }, function (problem) {
      mine.remove(); reply.remove();
      $('message').value = text;
      failed('major', problem);
    }).then(function () { send.disabled = false; });
  });

  // m1, m1+ and v1
  var sprites = ['m1', 'm1p', 'v1'];
  sprites.forEach(function (model) {
    var stage = $(model).querySelector('.stage');
    $(model).querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var prompt = e.target.elements.prompt.value.trim(), draw = e.target.querySelector('button');
      if (!prompt || draw.disabled) return;
      errorIn(model).textContent = '';
      draw.disabled = true;
      stage.textContent = 'Drawing… this can take a minute or two.';
      auth.call('/play/sprite', { model: model, prompt: prompt }, 190).then(function (data) {
        stage.replaceChildren(el('img', { alt: prompt, src: 'data:image/' + (data.kind === 'gif' ? 'gif' : 'png') + ';base64,' + data.image }));
      }, function (problem) {
        stage.textContent = '';
        if (problem.status === 403) lock(true);
        failed(model, problem);
      }).then(function () { draw.disabled = false; });
    });
    var link = $(model).querySelector('.link');
    if (link) link.addEventListener('click', function () {
      errorIn(model).textContent = '';
      sessionStorage.setItem('portfolio-model', model);
      auth.call('/patreon/start', {}).then(function (data) { location.href = data.url; }, function (problem) { failed(model, problem); });
    });
  });
  function lock(on) {
    document.querySelectorAll('.locked').forEach(function (n) { n.hidden = !on; });
    ['m1p', 'v1'].forEach(function (m) { $(m).querySelector('.unlocked').hidden = on; });
  }

  // Pedestrians and ColDet take a photo, a demo, or the webcam. Pictures are shrunk here, so only a small copy is sent.
  var LIVE_GAP = 500, LIVE_LIMIT = 5 * 60 * 1000;   // at most two pictures a second, for up to five minutes
  function pictureModel(m) {
    var panel = $(m.name), sources = panel.querySelector('.sources'), controls = panel.querySelector('.camera');
    var shoot = controls.querySelector('.shoot'), turn = 0, camera = null;   // turn changes whenever something new starts

    function begin() {
      stopCamera();
      errorIn(m.name).textContent = '';
      m.clear();
      return ++turn;
    }
    function off() {
      turn++;
      if (camera) { camera.stop(); camera.video.parentNode.replaceChildren(); m.clear(); }
      camera = null;
      controls.hidden = true;
      sources.hidden = false;
    }
    function ask(url) { return auth.call(m.path, { image: url.split(',')[1] }, 40); }
    function look(url, mine) {
      m.stage.replaceChildren(el('img', { alt: 'Your photo', src: url }));
      m.wait();
      return ask(url).then(function (data) { if (mine === turn) m.show(data); });
    }
    function report(problem, mine) { if (mine === undefined || mine === turn) { m.clear(); failed(m.name, problem); } }

    function open(blob) {
      var mine = begin();
      createImageBitmap(blob).catch(function () { throw { status: 0, message: 'That file can’t be opened as a picture.' }; })
        .then(function (b) { return look(m.shrink(b, b.width, b.height, 1), mine); })
        .catch(function (p) { report(p, mine); });
    }
    function start(live) {
      var mine = begin();
      stopCamera = off;   // also covers leaving while the permission question is open
      openCamera(m.stage).then(function (c) {
        if (mine !== turn) return c.stop();
        camera = c;
        sources.hidden = true;
        controls.hidden = false;
        shoot.hidden = live;
        if (live) watch(mine);
      }).catch(function (p) { if (mine === turn) m.stage.replaceChildren(); report(p, mine); });
    }
    function watch(mine) {
      var began = Date.now(), misses = 0;
      (function next() {
        if (mine !== turn) return;
        if (Date.now() - began > LIVE_LIMIT) { off(); errorIn(m.name).textContent = 'The webcam stops after 5 minutes. Start it again to keep going.'; return; }
        var sent = Date.now(), v = camera.video;
        ask(m.shrink(v, v.videoWidth, v.videoHeight, 0.7)).then(function (data) {
          misses = 0;
          if (mine === turn) m.show(data);
        }, function (problem) {
          if (mine === turn && (problem.status === 401 || problem.status === 429 || ++misses > 4)) { off(); failed(m.name, problem); }
        }).then(function () { setTimeout(next, misses ? 1500 : Math.max(0, LIVE_GAP - (Date.now() - sent))); });
      })();
    }

    m.input.addEventListener('change', function () { if (m.input.files[0]) open(m.input.files[0]); m.input.value = ''; });
    shoot.addEventListener('click', function () {
      var v = camera.video, url = m.shrink(v, v.videoWidth, v.videoHeight, 1), mine;
      off();
      mine = begin();
      look(url, mine).catch(function (p) { report(p, mine); });
    });
    controls.querySelector('.stop').addEventListener('click', off);
    menu(panel.querySelector('.more'), function () {
      return [{ label: 'Demo photo', value: 'demo' }, { label: 'Take a photo', value: 'photo' }, { label: 'Real-time webcam', value: 'live' }];
    }, function (pick) {
      if (pick !== 'demo') return start(pick === 'live');
      fetch(m.demo).then(function (r) { return r.blob(); }).then(open, function () { errorIn(m.name).textContent = 'The demo photo couldn’t be loaded. Try again.'; });
    });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stopCamera(); });
  window.addEventListener('pagehide', function () { stopCamera(); });

  pictureModel({
    name: 'pedestrians', path: '/play/pedestrians', input: $('street-file'), stage: $('street'), demo: '../assets/demo/street.jpg',
    clear: function () { $('people').textContent = ''; $('street').querySelectorAll('.box').forEach(function (b) { b.remove(); }); },
    wait: function () { $('people').textContent = 'Looking…'; },
    shrink: function (source, w, h, detail) {
      var k = Math.min(1, 800 * detail / Math.max(w, h)), canvas = el('canvas', { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) });
      canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.88);
    },
    show: function (data) {
      $('street').querySelectorAll('.box').forEach(function (b) { b.remove(); });
      data.people.forEach(function (p) {
        var box = el('div', { className: 'box' }), b = p.box;
        box.style.cssText = 'left:' + b[0] * 100 + '%;top:' + b[1] * 100 + '%;width:' + (b[2] - b[0]) * 100 + '%;height:' + (b[3] - b[1]) * 100 + '%';
        box.append(el('span', { textContent: Math.round(p.score * 100) + '%' }));
        $('street').append(box);
      });
      var n = data.people.length, text = n === 0 ? 'No people found.' : n === 1 ? '1 person found.' : n + ' people found.';
      if ($('people').textContent !== text) $('people').textContent = text;
    }
  });

  pictureModel({
    name: 'coldet', path: '/play/coldet', input: $('file'), stage: $('picture'), demo: '../assets/demo/orange.jpg',
    clear: function () { $('colors').replaceChildren(); },
    wait: function () {},
    shrink: function (source, w, h) {   // the center square
      var side = Math.min(w, h), canvas = el('canvas', { width: 224, height: 224 }), ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 224, 224);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 224, 224);
      return canvas.toDataURL('image/png');
    },
    show: function (data) {
      $('colors').replaceChildren.apply($('colors'), data.colors.map(function (c) {
        var row = el('div', { className: 'score' }), bar = el('span'), fill = el('i');
        fill.style.width = Math.max(1, c.score * 100) + '%';
        bar.append(fill);
        row.append(el('span', { textContent: c.color }), bar, el('span', { textContent: Math.round(c.score * 100) + '%' }));
        return row;
      }));
    }
  });

  // Back from Patreon: ?patreon=yes, no, taken or failed
  var answer = new URLSearchParams(location.search).get('patreon');
  var start = location.hash.slice(1);
  if (answer) {
    start = sessionStorage.getItem('portfolio-model') || 'm1p';
    history.replaceState(null, '', location.pathname);
  }
  gate();
  if (tabs.indexOf(start) < 0) start = 'major';
  open(start);
  var notes = {
    no: 'That Patreon account isn’t a Supporter. If you’ve just joined, wait a minute and try again.',
    taken: 'That Patreon account is already linked to someone else here.',
    failed: 'Patreon didn’t confirm that. Try again.'
  };
  if (notes[answer]) errorIn(start).textContent = notes[answer];

  lock(true);
  if (auth.get()) auth.call('/models').then(function (models) {
    lock(!models.supporter);
    if (!models.mosaic) sprites.forEach(function (m) {
      $(m).querySelector('.stage').textContent = 'This model isn’t connected yet.';
      $(m).querySelectorAll('.unlocked input, .unlocked button').forEach(function (n) { n.disabled = true; });
    });
  }, function (problem) { if (problem.status === 401) failed('major', problem); });
})();
