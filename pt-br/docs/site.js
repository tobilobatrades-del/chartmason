// ChartMason Docs in the browser (tools/make_docs_site.js copies this file into the site): the light/dark button, the
// menu on narrow screens, the "On this page" marker and search over window.CM_DOCS_INDEX (search-index.js). Search runs
// in the page: nothing is sent anywhere. test/docs_site.test.js also calls CMDocsSearch.find(index, words).
(function () {
  'use strict';
  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const words = q => fold(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

  // Every word must appear (as the start of a word) in the page title, the section heading or its text. Matches in a
  // heading count most, then the title, then the text (more mentions rank higher). A section that is mostly a list of
  // links to other pages (e.w below 1) counts less. With two or more words and no section holding them all, sections
  // missing one word follow.
  function find(index, query, max = 12) {
    const qs = words(query);
    if (!qs.length) return [];
    const full = [], part = [];
    for (const e of index) {
      const t = fold(e.t), h = fold(e.h), x = fold(e.x);
      let score = 0, hits = 0;
      for (const w of qs) {
        const re = new RegExp('(^|[^\\p{L}\\p{N}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u');
        const inH = re.test(h), inT = re.test(t), inX = re.test(x);
        if (!inH && !inT && !inX) continue;
        hits++;
        const many = inX ? Math.min(6, (x.match(new RegExp(re.source, 'gu')) || []).length) : 0;
        score += (inH ? 6 : 0) + (inT ? 4 : 0) + (inX ? 1 + many * 0.5 : 0);
      }
      if (!hits) continue;
      if (!e.h) score += 1; // a page's opening beats a section of it when both match equally
      score *= typeof e.w === 'number' ? e.w : 1;
      if (hits === qs.length) full.push({ e, score });
      else if (qs.length >= 2 && hits === qs.length - 1) part.push({ e, score });
    }
    const by = (a, b) => b.score - a.score;
    return [...full.sort(by), ...(full.length ? [] : part.sort(by))].slice(0, max).map(r => r.e);
  }
  const api = { find, words };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  window.CMDocsSearch = api;

  const root = document.documentElement;
  // a translated guide's own words (search-index.js sets window.CM_DOCS_UI on pages that are not in English)
  const T = Object.assign({ noResults: 'No page mentions “{q}”.', fullSize: 'Open the picture full size' }, window.CM_DOCS_UI || {});
  const $ = s => document.querySelector(s);
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } } };

  // light or dark: the computer's setting until the button picks one
  const dark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : !matchMedia('(prefers-color-scheme: light)').matches);
  $('.theme-btn').addEventListener('click', () => { const t = dark() ? 'light' : 'dark'; root.dataset.theme = t; store.set('cm-docs-theme', t); });

  // the menu on narrow screens
  const menuBtn = $('.menu-btn');
  const setNav = open => { document.body.classList.toggle('nav-open', open); menuBtn.setAttribute('aria-expanded', String(open)); $('.scrim').hidden = !open; };
  menuBtn.addEventListener('click', () => setNav(!document.body.classList.contains('nav-open')));
  $('.scrim').addEventListener('click', () => setNav(false));
  const active = $('.sidebar a.active');
  if (active) { const sb = $('.sidebar'); const r = active.getBoundingClientRect(); if (r.bottom > innerHeight - 40) sb.scrollTop = r.top - sb.getBoundingClientRect().top - 120; }

  // "On this page": mark the section being read
  const tocLinks = [...document.querySelectorAll('.toc a')];
  const heads = tocLinks.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
  const mark = () => {
    let cur = heads[0];
    for (const h of heads) if (h.getBoundingClientRect().top < 120) cur = h;
    if (innerHeight + scrollY >= document.body.scrollHeight - 4 && heads.length) cur = heads[heads.length - 1];
    for (const a of tocLinks) a.classList.toggle('active', !!cur && a.hash === '#' + cur.id);
  };
  if (heads.length) { addEventListener('scroll', mark, { passive: true }); mark(); }

  // pictures open full size in a new tab
  for (const img of document.querySelectorAll('article figure img')) {
    const a = document.createElement('a'); a.href = img.getAttribute('src'); a.target = '_blank'; a.rel = 'noopener'; a.title = T.fullSize;
    img.replaceWith(a); a.appendChild(img);
  }

  // search
  const box = $('.search'), input = box.querySelector('input'), list = box.querySelector('.search-results');
  const INDEX = window.CM_DOCS_INDEX || [];
  let sel = 0, shown = [];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const highlight = (text, qs) => {
    let s = esc(text);
    for (const w of qs) s = s.replace(new RegExp('(^|[^\\p{L}\\p{N}])(' + esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'giu'), '$1<mark>$2</mark>');
    return s;
  };
  const snippet = (x, qs) => {
    const f = fold(x); let at = -1;
    for (const w of qs) { const k = f.search(new RegExp('(^|[^\\p{L}\\p{N}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u')); if (k >= 0 && (at < 0 || k < at)) at = k; }
    // start and end on a word boundary, never mid-word
    let from = Math.max(0, at - 40);
    if (from > 0) { const sp = x.lastIndexOf(' ', from); from = sp >= 0 && from - sp < 25 ? sp + 1 : x.indexOf(' ', from) + 1; }
    let to = Math.min(x.length, from + 180);
    if (to < x.length) { const sp = x.lastIndexOf(' ', to); if (sp > from) to = sp; }
    return (from ? '…' : '') + x.slice(from, to) + (to < x.length ? '…' : '');
  };
  function draw() {
    const q = input.value.trim(), qs = words(q);
    shown = q ? find(INDEX, q) : [];
    sel = 0;
    if (!q) { list.innerHTML = ''; return; }
    if (!shown.length) { list.innerHTML = `<li class="search-empty">${esc(T.noResults).replace('{q}', esc(q))}</li>`; return; }
    list.innerHTML = shown.map((e, k) => `<li role="option"${k === 0 ? ' class="sel" aria-selected="true"' : ''}><a href="${esc(e.u)}"><div class="sr-title">${e.h ? `${highlight(e.h, qs)} <span class="sr-page">· ${esc(e.t)}</span>` : highlight(e.t, qs)}</div><div class="sr-text">${highlight(snippet(e.x, qs), qs)}</div></a></li>`).join('');
  }
  const move = d => {
    const items = [...list.querySelectorAll('li[role="option"]')];
    if (!items.length) return;
    items[sel].classList.remove('sel'); items[sel].removeAttribute('aria-selected');
    sel = (sel + d + items.length) % items.length;
    items[sel].classList.add('sel'); items[sel].setAttribute('aria-selected', 'true'); items[sel].scrollIntoView({ block: 'nearest' });
  };
  const open = () => { box.hidden = false; input.focus(); input.select(); draw(); };
  const close = () => { box.hidden = true; };
  $('.search-btn').addEventListener('click', open);
  input.addEventListener('input', draw);
  input.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); move(1); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); move(-1); }
    else if (ev.key === 'Enter') { const a = list.querySelectorAll('li[role="option"] a')[sel]; if (a) { close(); location.href = a.href; } }
  });
  list.addEventListener('click', ev => { if (ev.target.closest('a')) close(); });
  box.addEventListener('click', ev => { if (ev.target === box) close(); });
  addEventListener('keydown', ev => {
    if ((ev.key === 'k' || ev.key === 'K') && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); box.hidden ? open() : close(); }
    else if (ev.key === '/' && box.hidden && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { ev.preventDefault(); open(); }
    else if (ev.key === 'Escape') { if (!box.hidden) close(); else if (document.body.classList.contains('nav-open')) setNav(false); }
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform)) for (const k of document.querySelectorAll('.search-btn kbd')) k.textContent = '⌘ K';
})();

// Page-view count (GoatCounter, as on the home page; no cookies): the help pages count too (gap review, Dec 9).
(function () {
  if (typeof document === "undefined" || document.querySelector("script[data-goatcounter]")) return; // also loaded by the tests under Node
  var s = document.createElement("script");
  s.async = true; s.src = "//gc.zgo.at/count.js";
  s.setAttribute("data-goatcounter", "https://chartmason.goatcounter.com/count");
  document.head.appendChild(s);
})();
