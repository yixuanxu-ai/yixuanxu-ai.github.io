(function () {
  function $(id) { return document.getElementById(id); }
  function el(tag, props) { return Object.assign(document.createElement(tag), props); }

  var EXAMPLES = {
    'Build a model': 'import vanilla\nimport vanilla.nn as nn\n\n\ndef conv(in_ch, out_ch, stride=1):\n    return nn.Sequential(\n        nn.Conv2D(in_ch, out_ch, kernel_size=3, stride=stride),\n        nn.BatchNorm(out_ch),\n        nn.SiLU(),\n    )\n\n\nclass Detector(nn.Model):\n    def __init__(self):\n        super().__init__(name="tiny", task="detect", input=[3, 64, 64])\n        self.stage1 = conv(3, 16, stride=2)\n        self.stage2 = conv(16, 32, stride=2)\n        self.head = nn.DetectionHead(in_ch=32, classes=3)\n\n    def forward(self, x):\n        return self.head(self.stage2(self.stage1(x)))\n\n\nmodel = Detector()\nmodel.summary()\n',
    'Find people': 'import vanilla\n\n# A trained detector and some street photos are already here.\ndetector = vanilla.load("pedestrians.vn")\ndata = vanilla.data.load("vn:pennfudan")\n\nrun = detector.infer(data, output="results", limit=3)\nfor photo in run:\n    print(len(photo.boxes), "people", [round(float(s), 2) for s in photo.scores])\n',
    'Play with layers': 'import vanilla\nimport vanilla.nn as nn\n\nx = vanilla.randn(1, 3, 64, 64)\n\nprint("input      ", x.shape)\nx = nn.Conv2D(3, 32, kernel_size=3, stride=2)(x)\nprint("Conv2D     ", x.shape)\nx = nn.MaxPool2D(2)(x)\nprint("MaxPool2D  ", x.shape)\nx = nn.Upsample2D(2)(x)\nprint("Upsample2D ", x.shape)\n',
    'Shrink a model': 'import vanilla\n\nmodel = vanilla.load("pedestrians.vn")\nmodel.save("full.vn", training=False)\n\nfor kind in ["fp16", "int8", "int4"]:\n    small = vanilla.quantize(model, kind)\n    small.save(kind + ".vn", training=False)\n\nfor name in ["full", "fp16", "int8", "int4"]:\n    size = vanilla.inspectModel(name + ".vn")["bytes"]\n    print(name.ljust(5), round(size / 1e6, 2), "MB")\n'
  };

  // ---------- Editor
  var KEY = 'portfolio-vanilla-code';
  var names = Object.keys(EXAMPLES);
  var code = localStorage.getItem(KEY) || EXAMPLES[names[0]];
  var editor = createEditor($('editor'), code, function (text) { code = text; localStorage.setItem(KEY, text); }, function () { run(); });
  function setCode(text) { editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: text } }); }

  $('examples').append(el('option', { value: '', textContent: 'Examples' }));
  names.forEach(function (n) { $('examples').append(el('option', { value: n, textContent: n })); });
  $('examples').addEventListener('change', function () {
    var pick = EXAMPLES[$('examples').value];
    $('examples').value = '';
    var untouched = !code.trim() || names.some(function (n) { return EXAMPLES[n] === code; });
    if (untouched || confirm('Replace your code with this example?')) setCode(pick);
    editor.focus();
  });

  // ---------- Running
  var running = null, shown = '', pending = '';
  function say(text) { shown = text; $('text').textContent = text; }
  function print(chunk) {
    pending += chunk.replace(/\0/g, '');
    var out = $('output'), atEnd = out.scrollHeight - out.scrollTop - out.clientHeight < 40;
    var parts = pending.split('\n');
    pending = parts.pop();
    parts.forEach(function (line) {
      if (line[0] === '\x1e') {
        var data = line.slice(1).trim();
        if (/^[A-Za-z0-9+/=]+$/.test(data)) $('images').append(el('img', {
          alt: 'Picture made by your code',
          src: 'data:image/' + (data.slice(0, 4) === 'iVBO' ? 'png' : 'jpeg') + ';base64,' + data
        }));
      } else shown += clean(line) + '\n';
    });
    if (shown.length > 200000) shown = shown.slice(-150000);
    $('text').textContent = shown + (pending[0] === '\x1e' ? '' : clean(pending));
    if (atEnd) out.scrollTop = out.scrollHeight;
  }
  // Drop terminal colors, and keep only the last state of a progress bar.
  function clean(line) { return line.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r+$/, '').replace(/^.*\r/, ''); }

  function setRunning(on) {
    $('run').textContent = on ? 'Stop' : 'Run';
    $('run').classList.toggle('is-running', on);
  }
  function askToLogIn() {
    say('');
    $('text').append(el('a', { href: '../../login/index.html?playground=vanilla', textContent: 'Log in' }), ' to run your code. It’ll still be here when you get back.');
  }
  function run() {
    if (running) { running.abort(); return; }
    var session = auth.get();
    $('images').replaceChildren();
    pending = '';
    if (!session) { askToLogIn(); return; }
    say('Starting…');
    var job = running = new AbortController();
    setRunning(true);
    fetch(AUTH_URL + '/play/code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.token },
      body: JSON.stringify({ code: code }),
      signal: job.signal
    }).then(function (res) {
      if (res.status === 401) { auth.set(null); askToLogIn(); return; }
      if (!res.ok) return res.json().then(function (d) { say(d.error || 'Something went wrong. Try again.'); });
      var reader = res.body.getReader(), decoder = new TextDecoder(), first = true;
      return reader.read().then(function next(part) {
        if (part.done) {
          if (first) say('');
          if (pending) print('\n');
          if (!shown && !$('images').children.length) say('Done. Your code didn’t print anything.');
          return;
        }
        var text = decoder.decode(part.value, { stream: true });
        if (first && text.replace(/\0/g, '')) { say(''); first = false; }
        if (!first) print(text);
        return reader.read().then(next);
      });
    }).catch(function () {
      if (job.signal.aborted) print((shown || pending ? '\n' : '') + 'Stopped.\n');
      else say('Can’t reach the code runner. Try again in a moment.');
    }).then(function () { running = null; setRunning(false); });
  }
  $('run').addEventListener('click', run);
  say('Press Run, or Ctrl+Enter (⌘+Enter on a Mac). Only Vanilla programs run here, for up to 20 seconds, and training is switched off.');

  // ---------- Docs drawer: click the handle to open or close it, drag it to resize
  var drawer = $('drawer');
  function toggle(open) {
    drawer.classList.toggle('is-open', open);
    $('docs-toggle').setAttribute('aria-expanded', open);
    $('pull').setAttribute('aria-label', open ? 'Close the docs' : 'Pull out the docs');
    localStorage.setItem('portfolio-docs-open', open ? '1' : '');
  }
  function isOpen() { return drawer.classList.contains('is-open'); }
  $('docs-toggle').addEventListener('click', function () { toggle(!isOpen()); });
  var moved = false;
  $('pull').addEventListener('pointerdown', function (e) {
    var start = e.clientX, from = isOpen() ? drawer.offsetWidth : 0;
    moved = false;
    $('pull').setPointerCapture(e.pointerId);
    function move(ev) {
      if (Math.abs(ev.clientX - start) > 4) moved = true;
      if (!moved) return;
      var width = from + ev.clientX - start;
      toggle(width > 140);
      if (width > 140) drawer.style.setProperty('--docs', Math.max(260, width) + 'px');
    }
    function done() {
      $('pull').removeEventListener('pointermove', move);
      $('pull').removeEventListener('pointerup', done);
      $('pull').removeEventListener('pointercancel', done);
    }
    $('pull').addEventListener('pointermove', move);
    $('pull').addEventListener('pointerup', done);
    $('pull').addEventListener('pointercancel', done);
  });
  $('pull').addEventListener('click', function () { if (!moved) toggle(!isOpen()); moved = false; });

  var pages = {}, group = null;
  VANILLA_DOCS.forEach(function (p) {
    pages[p.id] = p;
    if (!group || group.label !== p.group) $('docs-pages').append(group = el('optgroup', { label: p.group }));
    group.append(el('option', { value: p.id, textContent: p.title }));
  });
  function show(id, anchor) {
    var page = $('docs-page');
    page.innerHTML = '<h2></h2>' + pages[id].html;   // our own docs, built with the site
    page.firstChild.textContent = pages[id].title;
    $('docs-pages').value = id;
    $('docs-pages').dispatchEvent(new Event('refresh'));
    page.querySelectorAll('pre').forEach(function (pre) {
      var wrap = el('div', { className: 'snippet' }), text = pre.textContent;
      pre.replaceWith(wrap);
      wrap.append(pre);
      if (/^\s*(pip|python|dataset\/|error )/.test(text)) return;   // not Python
      var insert = el('button', { type: 'button', textContent: 'Insert' });
      insert.addEventListener('click', function () {
        editor.dispatch(editor.state.replaceSelection(text));
        editor.focus();
      });
      wrap.append(insert);
    });
    var target = anchor && document.getElementById(id + '/' + anchor);
    if (target) target.scrollIntoView(); else page.scrollTop = 0;
  }
  $('docs-pages').addEventListener('change', function () { show($('docs-pages').value); });
  $('docs-page').addEventListener('click', function (e) {
    var link = e.target.closest('a[href^="#"]');
    if (!link) return;
    e.preventDefault();
    var to = link.getAttribute('href').slice(1).split('/');
    if (pages[to[0]]) show(to[0], to[1]);
  });
  show('quickstart');
  var saved = localStorage.getItem('portfolio-docs-open');
  toggle(saved === null ? innerWidth > 800 : !!saved);

  dropdown($('examples'));
  dropdown($('docs-pages'));
})();
