/* News story: copy-link button */
(function () {
  'use strict';
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-copy]'); if (!a) return; e.preventDefault();
    var u = a.getAttribute('data-copy');
    var done = function () { a.textContent = '✓'; setTimeout(function () { a.textContent = '⧉'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(u).then(done, function () { prompt('Copy this link:', u); });
    else prompt('Copy this link:', u);
  });
})();
