// Drawing, choosing and photographing pictures. Used by the playground, the settings page and the post builder.
(function () {
  function el(tag, props) { return Object.assign(document.createElement(tag), props); }
  function button(text, click) {
    var b = el('button', { type: 'button', className: 'small', textContent: text });
    b.addEventListener('click', click);
    return b;
  }
  var UNREADABLE = { status: 0, message: 'That file can’t be opened as a picture.' };

  // Everything is redrawn on a canvas, which also drops hidden details such as where a photo was taken.
  function draw(source, sw, sh, w, h) {   // fills w × h from the center of the source
    var canvas = el('canvas', { width: w, height: h }), ctx = canvas.getContext('2d');
    var k = Math.min(sw / w, sh / h);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = k > 0.25;   // keep small pixel art crisp
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, (sw - w * k) / 2, (sh - h * k) / 2, w * k, h * k, 0, 0, w, h);
    return canvas;
  }
  function read(file) { return createImageBitmap(file).catch(function () { throw UNREADABLE; }); }

  // A picture for the inside of a post, up to 1600 pixels wide. GIFs are kept as they are so they still move.
  window.shrinkPicture = function (file) {
    return read(file).then(function (b) {
      if (file.type === 'image/gif') {
        if (file.size > 4e6) throw { status: 0, message: 'GIFs can be up to 4 MB.' };
        return new Promise(function (done, fail) {
          var reader = new FileReader();
          reader.onload = function () { done(reader.result); };
          reader.onerror = function () { fail(UNREADABLE); };
          reader.readAsDataURL(file);
        });
      }
      var k = b.width <= 160 ? Math.floor(640 / b.width) : Math.min(1, 1600 / b.width);
      var canvas = draw(b, b.width, b.height, Math.max(1, Math.round(b.width * k)), Math.max(1, Math.round(b.height * k)));
      var png = file.type === 'image/png' ? canvas.toDataURL('image/png') : '';
      return png && png.length < 3e6 ? png : canvas.toDataURL('image/jpeg', 0.88);
    });
  };

  // The webcam, shown inside `holder`. Call stop() when finished.
  window.openCamera = function (holder) {
    if (!navigator.mediaDevices) return Promise.reject({ status: 0, message: 'This browser can’t use a camera here.' });
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } }).then(function (stream) {
      var video = el('video', { muted: true, playsInline: true, autoplay: true, srcObject: stream });
      var stop = function () { stream.getTracks().forEach(function (t) { t.stop(); }); };
      video.setAttribute('aria-label', 'Your camera');
      holder.replaceChildren(video);
      return new Promise(function (done) { video.addEventListener('loadeddata', done, { once: true }); }).then(function () {
        return { video: video, stop: stop };
      });
    }, function (e) {
      throw { status: 0, message: e.name === 'NotAllowedError' ? 'Camera access is blocked. Allow it in your browser, then try again.' :
        e.name === 'NotFoundError' ? 'No camera was found.' : 'The camera couldn’t be started. Another app may be using it.' };
    });
  };

  var PALETTE = ['#111111', '#6b6b6b', '#c4c4c4', '#ffffff', '#fff1d6', '#d69654', '#8a5a2b', '#5c3a26',
    '#e0503a', '#f2912d', '#ffd23f', '#65c478', '#1a7f4b', '#4a90e2', '#8a5cd6', '#e58a9a'];
  var COLOR = /^#[0-9a-f]{6}$/;

  // The editor's tool icons, one character per pixel. K takes the button's text color.
  var INKS = { K: 'currentColor', w: '#fff1d6', y: '#ffd23f', r: '#e0503a', p: '#e58a9a', b: '#4a90e2', g: '#c4c4c4' };
  var ICONS = {
    Pencil: ['.........KK.', '........KrrK', '.......KyKrK', '......KyyyK.', '.....KyyyK..', '....KyyyK...', '...KyyyK....', '..KyyyK.....', '.KwyyK......', '.KwwK.......', '.KKK........', '............'],
    Eraser: ['............', '.......KK...', '......KppK..', '.....KppppK.', '....KppppppK', '...KwKppppK.', '..KwwwKppK..', '.KwwwwwKK...', '.KwwwwK.....', '..KwwK......', '...KKKKKKKK.', '............'],
    Fill: ['............', '...KKKK.....', '..K....K....', '.KKKKKKKK...', '.KbbbbbbKK..', '.KwbbwbwK.b.', '.KwwbwwwK.b.', '.KwwwwwwK.b.', '..KwwwwK..b.', '..KwwwwK....', '...KKKK.....', '............'],
    'Pick a color': ['.........KK.', '........KKKK', '......K.KKKK', '.......KKKK.', '......KwKK..', '.....KwwK.K.', '....KbwK....', '...KbbK.....', '..KbbK......', '.KKKK.......', '.KK.........', '............'],
    Undo: ['............', '...K........', '..KK........', '.KKKKKKK....', 'KKKKKKKKK...', '.KKKKKKKKK..', '..KK...KKK..', '...K....KK..', '........KK..', '.......KKK..', '....KKKKK...', '....KKKK....'],
    Clear: ['....KKKK....', '.KKKKKKKKKK.', '............', '..KKKKKKKK..', '..KgKggKgK..', '..KgKggKgK..', '..KgKggKgK..', '..KgKggKgK..', '..KgKggKgK..', '..KgKggKgK..', '..KKKKKKKK..', '............']
  };
  ICONS.Redo = ICONS.Undo.map(function (r) { return r.split('').reverse().join(''); });
  function iconButton(name, click) {
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), b = button('', click);
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-hidden', 'true');
    ICONS[name].forEach(function (row, y) {
      row.split('').forEach(function (c, x) {
        if (c === '.') return;
        var r = document.createElementNS(ns, 'rect');
        r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1); r.setAttribute('height', 1);
        r.setAttribute('fill', INKS[c]);
        svg.append(r);
      });
    });
    b.classList.add('icon');
    b.setAttribute('aria-label', name);
    b.dataset.tip = name;
    b.append(svg);
    return b;
  }

  // A pixel art editor. Empty pixels show the background color.
  window.pixelEditor = function (root, w, h, changed) {
    var cells, bg, color = PALETTE[0], tool = 'Pencil', past = [], future = [], cursor = [0, 0], last = null;
    var canvas = el('canvas', { width: w, height: h, tabIndex: 0 }), ctx = canvas.getContext('2d');
    var board = el('div', { className: 'pixels' }), mark = el('i', { hidden: true });
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', 'Pixel canvas, ' + w + ' by ' + h + '. Move with the arrow keys and paint with Space.');
    board.style.cssText = '--w:' + w + ';--h:' + h;
    board.append(canvas, el('div', { className: 'pixels-grid' }), mark);

    function blank() { cells = Array(w * h).fill(''); bg = '#cfe5d6'; }
    function paint() {
      for (var i = 0; i < cells.length; i++) {
        ctx.fillStyle = cells[i] || bg;
        ctx.fillRect(i % w, Math.floor(i / w), 1, 1);
      }
      undo.disabled = !past.length;
      redo.disabled = !future.length;
      ground.style.setProperty('--c', bg);
    }
    function snap() { return JSON.stringify({ w: w, h: h, bg: bg, cells: cells }); }
    function load(text) {
      try {
        var a = JSON.parse(text);
        if (a.w !== w || a.h !== h || !COLOR.test(a.bg) || a.cells.length !== w * h || !a.cells.every(function (c) { return c === '' || COLOR.test(c); })) return false;
        cells = a.cells; bg = a.bg;
        return true;
      } catch (e) { return false; }
    }
    function edit(change) {
      var before = snap();
      change();
      if (snap() !== before) { past.push(before); if (past.length > 100) past.shift(); future = []; changed(); }
      paint();
    }
    function step(from, to) {
      if (!from.length) return;
      to.push(snap());
      load(from.pop());
      paint();
      changed();
    }
    function use(x, y) {
      var at = y * w + x, value = tool === 'Eraser' ? '' : color;
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      if (tool === 'Pick a color') { setColor(cells[at] || bg); return; }
      if (tool !== 'Fill') { cells[at] = value; return; }
      var old = cells[at], todo = [at];
      if (old === value) return;
      while (todo.length) {
        var i = todo.pop();
        if (cells[i] !== old) continue;
        cells[i] = value;
        if (i % w) todo.push(i - 1);
        if (i % w < w - 1) todo.push(i + 1);
        if (i >= w) todo.push(i - w);
        if (i < w * (h - 1)) todo.push(i + w);
      }
    }
    function line(a, b) {   // so quick strokes have no gaps
      var n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
      for (var i = 0; i <= n; i++) use(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n));
    }
    function where(e) {
      var r = canvas.getBoundingClientRect();
      return [Math.floor((e.clientX - r.left) / r.width * w), Math.floor((e.clientY - r.top) / r.height * h)];
    }

    var stroke = null;
    canvas.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      canvas.setPointerCapture(e.pointerId);
      stroke = snap();
      last = where(e);
      use(last[0], last[1]);
      paint();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!stroke || tool === 'Fill') return;
      var to = where(e);
      line(last, to);
      last = to;
      paint();
    });
    function finish() {
      if (!stroke) return;
      if (stroke !== snap()) { past.push(stroke); if (past.length > 100) past.shift(); future = []; changed(); }
      stroke = null;
      if (tool === 'Pick a color') setTool('Pencil');
      paint();
    }
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
    canvas.addEventListener('keydown', function (e) {
      var move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) step(future, past); else step(past, future); return; }
      if (move) cursor = [Math.min(w - 1, Math.max(0, cursor[0] + move[0])), Math.min(h - 1, Math.max(0, cursor[1] + move[1]))];
      else if (e.key === ' ' || e.key === 'Enter') edit(function () { use(cursor[0], cursor[1]); });
      else return;
      e.preventDefault();
      mark.hidden = false;
      mark.style.left = cursor[0] / w * 100 + '%';
      mark.style.top = cursor[1] / h * 100 + '%';
    });
    canvas.addEventListener('blur', function () { mark.hidden = true; });

    var tools = el('div', { className: 'pixel-tools' }), colors = el('div', { className: 'swatches' });
    function setTool(name) {
      tool = name;
      tools.querySelectorAll('[aria-pressed]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tip === name); });
    }
    ['Pencil', 'Eraser', 'Fill', 'Pick a color'].forEach(function (name) {
      var b = iconButton(name, function () { setTool(name); });
      b.setAttribute('aria-pressed', name === tool);
      tools.append(b);
    });
    var undo = iconButton('Undo', function () { step(past, future); });
    var redo = iconButton('Redo', function () { step(future, past); });
    tools.append(undo, redo, iconButton('Clear', function () { edit(function () { cells.fill(''); }); }));

    function setColor(c) {
      color = c;
      custom.value = c;
      colors.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.color === c); });
      if (tool === 'Eraser') setTool('Pencil');
    }
    PALETTE.forEach(function (c) {
      var b = el('button', { type: 'button' });
      b.dataset.color = c;
      b.style.setProperty('--c', c);
      b.setAttribute('aria-label', 'Color ' + c);
      b.addEventListener('click', function () { setColor(c); });
      colors.append(b);
    });
    var custom = el('input', { type: 'color', title: 'Any color' });
    custom.setAttribute('aria-label', 'Any color');
    custom.addEventListener('input', function () { setColor(custom.value); });
    var ground = button('Use as background', function () { edit(function () { bg = color; }); });
    ground.classList.add('ground');
    colors.append(custom, ground);

    root.append(board, tools, colors);
    blank();
    setColor(color);
    paint();
    return {
      art: snap,
      load: function (text) { if (load(text)) { past = []; future = []; paint(); return true; } return false; },
      picture: function (scale) {
        var out = el('canvas', { width: w * scale, height: h * scale }), o = out.getContext('2d');
        o.imageSmoothingEnabled = false;
        o.drawImage(canvas, 0, 0, out.width, out.height);
        return out.toDataURL('image/png');
      }
    };
  };

  // Draw a picture, upload one, or take one with the webcam. Uploads are cropped to the same shape.
  window.pictureMaker = function (root, options) {
    var w = options.w, h = options.h, scale = options.scale, mode = 'draw', photo = null, shown = '', camera = null, dirty = false;
    var changed = function () { dirty = true; if (options.changed) options.changed(); };
    var switcher = el('div', { className: 'segments' }), drawing = el('div'), upload = el('div');
    var frame = el('div', { className: 'frame' }), error = el('p', { className: 'error' }), actions = el('div', { className: 'pixel-tools' });
    frame.style.aspectRatio = w + ' / ' + h;
    error.setAttribute('role', 'alert');
    var file = el('input', { type: 'file', accept: 'image/*' });
    var choose = el('label', { className: 'small file', textContent: 'Choose a photo' });
    choose.append(file);
    var webcam = button('Use webcam', function () {
      error.textContent = '';
      openCamera(frame).then(function (c) { camera = c; show(); }, function (p) { error.textContent = p.message; show(); });
    });
    var snap = button('Take photo', function () {
      take(draw(camera.video, camera.video.videoWidth, camera.video.videoHeight, w * scale, h * scale).toDataURL('image/jpeg', 0.9));
    });
    var cancel = button('Cancel', function () { stop(); show(); });
    actions.append(choose, webcam, snap, cancel);
    upload.append(frame, actions, error);

    function stop() { if (camera) camera.stop(); camera = null; }
    function take(url) { stop(); photo = shown = url; changed(); show(); }
    function show() {
      drawing.hidden = mode !== 'draw';
      upload.hidden = mode !== 'upload';
      switcher.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === mode); });
      choose.hidden = webcam.hidden = !!camera;
      snap.hidden = cancel.hidden = !camera;
      if (!camera) frame.replaceChildren(shown ? el('img', { src: shown, alt: 'Your picture' }) : el('span', { textContent: 'No photo yet' }));
    }
    [['draw', 'Draw'], ['upload', 'Upload']].forEach(function (m) {
      var b = button(m[1], function () {
        if (mode === m[0]) return;
        stop();
        mode = m[0];
        if (mode === 'draw' || shown) changed();
        show();
      });
      b.dataset.mode = m[0];
      switcher.append(b);
    });
    function use(f) {
      error.textContent = '';
      return read(f).then(function (b) {
        var canvas = draw(b, b.width, b.height, w * scale, h * scale);
        take(b.width <= 200 ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9));
      }).catch(function (p) { error.textContent = p.message || UNREADABLE.message; });
    }
    file.addEventListener('change', function () { if (file.files[0]) use(file.files[0]); file.value = ''; });
    window.addEventListener('pagehide', stop);

    root.append(switcher, drawing, upload);
    var editor = pixelEditor(drawing, w, h, changed);
    show();
    return {
      isDirty: function () { return dirty; },
      saved: function () { dirty = false; },
      // What to send: the picture as base64, and the drawing itself so it can be edited again. Null if there's nothing.
      result: function () {
        var url = mode === 'draw' ? editor.picture(scale) : photo;
        return url ? { image: url.split(',')[1], art: mode === 'draw' ? editor.art() : '' } : null;
      },
      state: function () { return { mode: mode, art: editor.art(), photo: photo }; },
      restore: function (s) { editor.load(s.art); mode = s.mode === 'upload' ? 'upload' : 'draw'; photo = s.photo; shown = photo || shown; dirty = true; show(); },
      // Show what was saved before: a drawing if there is one, or else the uploaded picture.
      open: function (art, url) { if (!editor.load(art) && url) { mode = 'upload'; shown = url; } show(); }
    };
  };
})();
