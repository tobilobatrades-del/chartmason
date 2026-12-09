// The language picker on chartmason.app (docs/design/I18N_SITE.md). The list holds plain links to the same page in each
// language; this script only opens and closes it. Click or Enter opens it; arrow keys, Home and End move through it;
// Escape closes it and returns to the button; a click outside or Tab away closes it.
(function () {
  'use strict';
  var roots = document.querySelectorAll('[data-cm-lang]');
  Array.prototype.forEach.call(roots, function (root) {
    var btn = root.querySelector('.cm-lang-btn'), list = root.querySelector('.cm-lang-list');
    if (!btn || !list) return;
    var links = function () { return Array.prototype.slice.call(list.querySelectorAll('a')); };
    var isOpen = function () { return !list.hidden; };
    function open(focus) {
      list.hidden = false; btn.setAttribute('aria-expanded', 'true');
      if (focus) { var cur = list.querySelector('a[aria-current]') || links()[0]; if (cur) cur.focus(); }
    }
    function close(back) {
      if (!isOpen()) return;
      list.hidden = true; btn.setAttribute('aria-expanded', 'false');
      if (back) btn.focus();
    }
    // a click from the keyboard (Enter or Space: detail 0) moves into the list; a mouse click only opens it
    btn.addEventListener('click', function (ev) { if (isOpen()) close(false); else open(ev.detail === 0); });
    btn.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); open(true); }
    });
    list.addEventListener('keydown', function (ev) {
      var a = links(), i = a.indexOf(document.activeElement), n = a.length, to = -1;
      if (ev.key === 'ArrowDown') to = (i + 1) % n;
      else if (ev.key === 'ArrowUp') to = (i - 1 + n) % n;
      else if (ev.key === 'Home') to = 0;
      else if (ev.key === 'End') to = n - 1;
      if (to >= 0) { ev.preventDefault(); a[to].focus(); }
    });
    // Escape is caught before the page's own Escape handlers (the docs search and menu), so it closes only this list
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && isOpen()) { ev.stopPropagation(); ev.preventDefault(); close(true); }
    }, true);
    document.addEventListener('click', function (ev) { if (!root.contains(ev.target)) close(false); });
    root.addEventListener('focusout', function (ev) { if (ev.relatedTarget && !root.contains(ev.relatedTarget)) close(false); });
  });
})();
