// A post written with the builder: blog/post/?its-address
(function () {
  function $(id) { return document.getElementById(id); }
  var slug = location.search.slice(1).split('&')[0].replace(/=$/, '');
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return missing('There’s no post here.');

  function missing(text) {
    $('title').textContent = text;
    $('title').hidden = false;
    document.title = text + ' | Yixuan Xu';
  }
  auth.call('/post?slug=' + slug).then(function (post) {
    document.title = post.title + ' | Yixuan Xu';
    $('title').textContent = post.title;
    $('lede').textContent = post.summary;
    if (post.thumbnail) $('hero').src = AUTH_URL + '/image?id=' + post.thumbnail;
    $('hero').hidden = !post.thumbnail;
    $('content').replaceChildren.apply($('content'), markdown(post.body));
    $('title').hidden = $('lede').hidden = false;
    var date = new Date((post.published || 0) * 1000), waiting = post.live && date > new Date();
    if (post.published) {
      $('date').hidden = false;
      $('date').textContent = date.toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    var session = auth.get();
    if (session && session.owner) {
      $('edit').hidden = false;
      $('edit-link').href = '../../write/index.html?' + slug;
      $('draft').hidden = post.live && !waiting;
      if (waiting) $('draft').textContent = 'Only you can see this until it goes live. ';
    }
    if (!post.live || waiting) return;
    $('comments').dataset.post = slug;
    $('comments').hidden = false;
    document.body.append(Object.assign(document.createElement('script'), { src: '../../assets/comments.js' }));
  }, function (problem) {
    missing(problem.status === 404 ? problem.message : 'This post can’t be loaded right now.');
  });
})();
