// Comments under a blog post. Anyone can read them; logging in lets you write.
(function () {
  var root = document.getElementById('comments');
  var post = root.dataset.post;

  // All text goes in as textContent, so comments can never add HTML to the page.
  function el(tag, props, children) {
    var node = Object.assign(document.createElement(tag), props);
    (children || []).forEach(function (c) { node.append(c); });
    return node;
  }

  var list = el('div');
  var status = el('p', { className: 'hint', textContent: 'Loading comments…' });
  var error = el('p', { className: 'error' });
  error.setAttribute('role', 'alert');
  var writer = el('div');
  root.append(el('h2', { textContent: 'Comments' }), status, list, writer, error);

  function failed(problem) {
    if (problem.status === 401) { auth.set(null); showWriter(); }
    error.textContent = problem.status === 401 ? 'You’re logged out. Log in and try again.' : problem.message;
  }

  function load() {
    return auth.call('/comments?post=' + post).then(function (data) {
      status.textContent = data.comments.length ? '' : 'No comments yet.';
      status.hidden = !!data.comments.length;
      list.replaceChildren.apply(list, data.comments.map(show));
    }, function () {
      status.hidden = false;
      status.textContent = 'Comments can’t be loaded right now.';
    });
  }

  function show(comment) {
    var date = new Date(comment.created * 1000);
    var meta = el('div', { className: 'comment-meta' }, [
      el('b', { textContent: comment.username }),
      el('time', {
        dateTime: date.toISOString(),
        textContent: date.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })
      })
    ]);
    if (comment.canDelete) {
      var remove = el('button', { type: 'button', textContent: 'Delete' });
      remove.addEventListener('click', function () {
        if (!confirm('Delete this comment?')) return;
        error.textContent = '';
        auth.call('/comments/delete', { id: String(comment.id) }).then(load, failed);
      });
      meta.append(remove);
    }
    var face = comment.avatar
      ? el('img', { className: 'face', alt: '', loading: 'lazy', src: AUTH_URL + '/avatar?user=' + encodeURIComponent(comment.username) + '&v=' + comment.avatar })
      : el('span', { className: 'face', textContent: comment.username[0].toUpperCase() });
    if (!comment.avatar) face.setAttribute('aria-hidden', 'true');
    return el('div', { className: 'comment' }, [face, el('div', {}, [meta, el('p', { className: 'comment-text', textContent: comment.text })])]);
  }

  var draft = '';
  function showWriter() {
    if (!auth.get()) {
      writer.replaceChildren(el('p', {}, [
        el('a', { href: '../../login/index.html?' + (location.pathname.includes('/blog/post/') ? 'made=' : 'post=') + post, textContent: 'Log in' }), ' to leave a comment.'
      ]));
      return;
    }
    var box = el('textarea', { required: true, maxLength: 2000, value: draft });
    box.setAttribute('aria-label', 'Your comment');
    box.placeholder = 'Comment as ' + auth.get().username;
    box.addEventListener('input', function () { draft = box.value; });
    var send = el('button', { className: 'button', textContent: 'Comment' });
    var form = el('form', {}, [box, send]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      error.textContent = '';
      send.disabled = true;
      auth.call('/comments', { post: post, text: box.value }).then(function () {
        box.value = draft = '';
        return load();
      }).catch(failed).then(function () { send.disabled = false; });
    });
    writer.replaceChildren(form);
  }

  showWriter();
  load();
})();
