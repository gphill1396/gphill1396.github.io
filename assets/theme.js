/* Runs before first paint: marks that scripts work, restores a chosen theme, notes an arrival through the door. */
(function (root) {
  root.classList.add('js');
  try {
    var t = localStorage.getItem('theme');
    if (t === 'light' || t === 'dark') root.dataset.theme = t;
    if (sessionStorage.getItem('through')) {
      sessionStorage.removeItem('through');
      root.classList.add('arriving');
    }
  } catch (e) {}
})(document.documentElement);
