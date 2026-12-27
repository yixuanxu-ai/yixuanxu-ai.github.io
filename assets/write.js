// The post builder. The server only lets the site's owner use it.
(function () {
  function $(id) { return document.getElementById(id); }
  function el(tag, props) { return Object.assign(document.createElement(tag), props); }
  var slug = location.search.slice(1).split('&')[0].replace(/=$/, ''), isNew = slug === 'new';
  if (isNew) slug = '';

  function notice(text, link) {
    $('list').hidden = $('builder').hidden = true;
    $('notice').hidden = false;
    $('notice').replaceChildren(text);
    if (link) $('notice').prepend(el('a', { href: '../login/index.html?to=write', textContent: 'Log in' }), ' ');
  }
  if (!auth.get()) return notice('to write posts.', true);

  auth.call('/me').then(function (me) {
    if (!me.owner) return notice('Only the owner of this site can write posts.');
    return slug || isNew ? build() : list();
  }).catch(function (problem) {
    if (problem.status === 401) { auth.set(null); notice('to write posts.', true); }
    else notice(problem.message || 'Something went wrong. Reload the page.');
  });

  function list() {
    return auth.call('/posts?drafts=1').then(function (data) {
      $('list').hidden = false;
      $('posts').replaceChildren();
      if (!data.posts.length) $('posts').append(el('p', { className: 'hint', textContent: 'Nothing here yet.' }));
      data.posts.forEach(function (p) {
        var row = el('div', { className: 'post-row' }), link = el('a', { href: 'index.html?' + p.slug }), text = el('span');
        var state = !p.live ? (p.fixed ? 'Hidden' : 'Draft') : p.published * 1000 > Date.now() ? 'Goes live ' + formatWhen(p.published) : 'Live since ' + formatWhen(p.published);
        text.append(el('b', { textContent: p.title }), el('small', { textContent: state }));
        link.append(p.thumbnail ? el('img', { src: AUTH_URL + '/image?id=' + p.thumbnail, alt: '' }) : el('span', { className: 'no-picture' }), text);
        function act(label, path, body, question) {
          var b = el('button', { type: 'button', className: 'small', textContent: label });
          b.setAttribute('aria-label', label + ' “' + p.title + '”');
          b.addEventListener('click', function () {
            if (question && !confirm(question)) return;
            b.disabled = true;
            $('list-error').textContent = '';
            auth.call(path, body).then(list).catch(function (problem) { b.disabled = false; $('list-error').textContent = problem.message; });
          });
          row.append(b);
        }
        row.append(link);
        if (p.live) act('Hide', '/posts/show', { slug: p.slug, live: false });
        else if (p.fixed) act('Show', '/posts/show', { slug: p.slug, live: true });
        act('Delete', '/posts/delete', { slug: p.slug }, 'Delete “' + p.title + '” and its comments for good?');
        $('posts').append(row);
      });
    });
  }

  function build() {
    var saved = { title: '', summary: '', body: '', thumbnail: '', art: '', live: false, published: null };
    return (slug ? auth.call('/post?slug=' + slug) : Promise.resolve(saved)).then(function (post) {
      var thumbnail = post.thumbnail, live = post.live, busy = false;
      var key = function () { return 'portfolio-draft-' + (slug || 'new'); };
      var box = $('content');
      var maker = pictureMaker($('thumbnail'), { w: 40, h: 20, scale: 20, changed: keep });

      var when = whenPicker($('when'), 'Goes live', function () { keep(); show(); });
      when.set(post.published);

      $('post-title').value = post.title;
      $('summary').value = post.summary;
      box.value = post.body;
      maker.open(post.art, thumbnail && AUTH_URL + '/image?id=' + thumbnail);

      // Unsaved work is kept in this browser until it's saved.
      try {
        var left = JSON.parse(localStorage.getItem(key()));
        if (left) {
          $('post-title').value = left.title;
          $('summary').value = left.summary;
          box.value = left.body;
          if (left.date !== undefined) when.set(left.date);
          if (left.maker) maker.restore(left.maker);
          $('restored').hidden = false;
        }
      } catch (e) { localStorage.removeItem(key()); }
      function keep() {
        $('status').textContent = '';
        var all = { title: $('post-title').value, summary: $('summary').value, body: box.value, date: when.value(), maker: maker && maker.isDirty() ? maker.state() : null };
        try { localStorage.setItem(key(), JSON.stringify(all)); } catch (e) { /* storage is full: carry on without it */ }
      }
      ['post-title', 'summary', 'content'].forEach(function (id) { $(id).addEventListener('input', keep); });
      $('discard').addEventListener('click', function () { localStorage.removeItem(key()); location.reload(); });

      function show() {
        $('heading').textContent = slug ? 'Edit post' : 'New post';
        var later = when.value() * 1000 > Date.now();
        $('publish').textContent = live ? 'Update' : later ? 'Schedule' : 'Publish';
        $('save').textContent = live ? 'Hide post' : 'Save draft';
        $('view').hidden = $('delete').hidden = !slug;
        $('view').textContent = 'View post';
        $('view').href = '../blog/post/index.html?' + slug;
      }
      show();
      $('builder').hidden = false;

      function failed(problem) {
        $('status').textContent = '';
        $('error').textContent = problem.message || 'Something went wrong. Try again.';
        if (problem.status === 401) $('error').replaceChildren('You’re logged out. Your changes are kept here. ', el('a', { href: '../login/index.html?to=write', textContent: 'Log in' }), ' and open the post again.');
      }
      function save(publish) {
        if (busy) return;
        busy = $('publish').disabled = $('save').disabled = true;
        $('error').textContent = '';
        $('status').textContent = 'Saving…';
        var picture = maker.isDirty() ? maker.result() : null, art = post.art;
        if (picture) art = picture.art;
        (picture ? auth.call('/images', { image: picture.image }, 60) : Promise.resolve({ id: thumbnail })).then(function (image) {
          return auth.call('/posts/save', { slug: slug, title: $('post-title').value, summary: $('summary').value, body: box.value, thumbnail: image.id, art: art, live: publish, date: when.value() }, 40).then(function (data) {
            localStorage.removeItem(key());
            if (publish && when.value() === null) when.set(Math.floor(Date.now() / 1000));
            var later = when.value() * 1000 > Date.now();
            var text = !publish ? (live ? 'Hidden. Only you can see it now.' : 'Draft saved.') : later ? 'Scheduled for ' + formatWhen(when.value()) + '.' : live ? 'Updated.' : 'Published. It’s on your homepage now.';
            slug = data.slug; thumbnail = image.id; post.art = art; live = publish;
            maker.saved();
            $('restored').hidden = true;
            history.replaceState(null, '', location.pathname + '?' + slug);
            show();
            $('status').textContent = text;
          });
        }).catch(failed).then(function () { busy = $('publish').disabled = $('save').disabled = false; });
      }
      $('builder').addEventListener('submit', function (e) { e.preventDefault(); });
      $('publish').addEventListener('click', function () { save(true); });
      $('save').addEventListener('click', function () { save(false); });
      $('delete').addEventListener('click', function () {
        if (!confirm('Delete this post and its comments for good?')) return;
        auth.call('/posts/delete', { slug: slug }).then(function () { localStorage.removeItem(key()); location.href = 'index.html'; }, failed);
      });

      // Writing and preview
      function preview(on) {
        if (on) $('preview').replaceChildren.apply($('preview'), box.value.trim() ? markdown(box.value) : [el('p', { className: 'hint', textContent: 'Nothing to preview yet.' })]);
        $('writing').hidden = on;
        $('preview').hidden = !on;
        $('show-write').setAttribute('aria-pressed', !on);
        $('show-preview').setAttribute('aria-pressed', on);
      }
      $('show-write').addEventListener('click', function () { preview(false); });
      $('show-preview').addEventListener('click', function () { preview(true); });

      // Typing through the browser's own editing command keeps Undo working.
      function put(text, from, to) {
        box.focus();
        box.setSelectionRange(from, to);
        if (!document.execCommand(text ? 'insertText' : 'delete', false, text)) {
          box.setRangeText(text, from, to, 'end');
          keep();
        }
      }
      function wrap(open, close, sample) {
        var a = box.selectionStart, b = box.selectionEnd, v = box.value;
        while (a < b && /\s/.test(v[a])) a++;
        while (b > a && /\s/.test(v[b - 1])) b--;
        var text = v.slice(a, b), star = open === '*';
        var around = v.slice(a - open.length, a) === open && v.slice(b, b + close.length) === close &&
          !(star && (v[a - 2] === '*' && v[a - 3] !== '*'));   // the inner star of ** isn't italic
        if (around && a >= open.length) {
          put(text, a - open.length, b + close.length);
          box.setSelectionRange(a - open.length, b - open.length);
        } else {
          put(open + (text || sample) + close, a, b);
          box.setSelectionRange(a + open.length, a + open.length + (text || sample).length);
        }
      }
      function prefix(mark) {   // mark: a string, or a function of the line number
        var v = box.value, a = v.lastIndexOf('\n', box.selectionStart - 1) + 1, b = v.indexOf('\n', Math.max(a, box.selectionEnd - (box.selectionEnd > box.selectionStart ? 1 : 0)));
        if (b < 0) b = v.length;
        var lines = v.slice(a, b).split('\n'), old = /^(#{1,4} |> |[-*+] |\d+[.)] )/;
        var has = lines.every(function (l, i) { return l.startsWith(mark(i)); });
        var text = lines.map(function (l, i) { return (has ? '' : mark(i)) + l.replace(old, ''); }).join('\n');
        put(text, a, b);
        if (lines.length > 1) box.setSelectionRange(a, a + text.length);
      }
      function block(text, from, to) {   // on lines of its own; from and to say what to select in it
        var a = box.selectionStart, before = box.value.slice(0, a), gap = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
        put(gap + text + '\n\n', a, box.selectionEnd);
        if (from !== undefined) box.setSelectionRange(a + gap.length + from, a + gap.length + to);
      }
      function link() {
        var a = box.selectionStart, text = box.value.slice(a, box.selectionEnd) || 'text';
        put('[' + text + '](https://)', a, box.selectionEnd);
        box.setSelectionRange(a + text.length + 3, a + text.length + 11);
      }
      function addPicture(file) {
        $('error').textContent = '';
        $('status').textContent = 'Adding the picture…';
        shrinkPicture(file).then(function (url) { return auth.call('/images', { image: url.split(',')[1] }, 60); }).then(function (data) {
          $('status').textContent = '';
          var alt = 'Describe the picture';
          block('![' + alt + '](image:' + data.id + ')', 2, 2 + alt.length);
        }).catch(failed);
      }
      function code() {
        var text = box.value.slice(box.selectionStart, box.selectionEnd);
        if (text.includes('\n')) block('```\n' + text.replace(/\n$/, '') + '\n```'); else wrap('`', '`', 'code');
      }
      var same = function (s) { return function () { return s; }; };
      [
        ['B', 'Bold', function () { wrap('**', '**', 'bold'); }, 'b'],
        ['I', 'Italic', function () { wrap('*', '*', 'italic'); }, 'i'],
        ['U', 'Underline', function () { wrap('<u>', '</u>', 'underlined'); }, 'u'],
        ['S', 'Strikethrough', function () { wrap('~~', '~~', 'crossed out'); }],
        ['H1', 'Heading', function () { prefix(same('## ')); }],
        ['H2', 'Smaller heading', function () { prefix(same('### ')); }],
        ['Link', 'Link', link, 'k'],
        ['Image', 'Image', function () { $('picture').click(); }],
        ['• List', 'Bulleted list', function () { prefix(same('- ')); }],
        ['1. List', 'Numbered list', function () { prefix(function (i) { return i + 1 + '. '; }); }],
        ['Quote', 'Quote', function () { prefix(same('> ')); }],
        ['Code', 'Code', code],
        ['Table', 'Table', function () { block('| Column | Column |\n| --- | --- |\n| Cell | Cell |', 2, 8); }],
        ['Line', 'Dividing line', function () { block('---'); }]
      ].forEach(function (t) {
        var b = el('button', { type: 'button', textContent: t[0], title: t[1] + (t[3] ? ' (⌘ or Ctrl+' + t[3].toUpperCase() + ')' : '') });
        b.setAttribute('aria-label', t[1]);
        b.dataset.tool = t[1];
        b.addEventListener('click', t[2]);
        $('toolbar').append(b);
        if (t[3]) box.addEventListener('keydown', function (e) {
          if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === t[3]) { e.preventDefault(); t[2](); }
        });
      });
      $('picture').addEventListener('change', function () { if ($('picture').files[0]) addPicture($('picture').files[0]); $('picture').value = ''; });
      function dropped(e, data) {
        var file = Array.from(data.files).find(function (f) { return f.type.startsWith('image/'); });
        if (file) { e.preventDefault(); addPicture(file); }
      }
      box.addEventListener('paste', function (e) { dropped(e, e.clipboardData); });
      box.addEventListener('drop', function (e) { dropped(e, e.dataTransfer); });
    });
  }
})();
