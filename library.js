/* Library: AI and CS articles and lesson slides from Alexandria. All text is inserted with textContent / DOM nodes, never as HTML. */
(function () {
  'use strict';
  var LAB = { raw: 'Raw AI draft', ai: 'AI-checked draft', human: 'Human-reviewed' };
  var LABTIP = { raw: 'Written by an AI model. Not checked.', ai: 'Written by an AI model and checked by an automated review. Not reviewed by a human.', human: 'Reviewed by a human.' };
  var main = document.getElementById('lib-main'), nav = document.getElementById('lib-nav'), q = document.getElementById('lib-q');
  var INDEX = [], BYID = {}, CACHE = {}, SITE = 'https://babybounce500.github.io/alexandria/';

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function txt(x) { if (x == null) return ''; if (typeof x === 'string') return x; if (typeof x === 'number') return String(x); if (Array.isArray(x)) return x.map(txt).join(' '); if (typeof x === 'object') return Object.keys(x).map(function (k) { return txt(x[k]); }).join(' '); return ''; }
  function badge(lb) { var b = el('span', 'lib-badge ' + lb, LAB[lb] || lb); b.title = LABTIP[lb] || ''; return b; }
  function getJSON(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }

  /* ---- minimal, safe Markdown ---- */
  function inline(parent, s) {
    var re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g, last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) parent.appendChild(document.createTextNode(s.slice(last, m.index)));
      var t = m[0];
      if (t[0] === '`') parent.appendChild(el('code', '', t.slice(1, -1)));
      else if (t.slice(0, 2) === '**') parent.appendChild(el('strong', '', t.slice(2, -2)));
      else parent.appendChild(el('em', '', t.slice(1, -1)));
      last = m.index + t.length;
    }
    if (last < s.length) parent.appendChild(document.createTextNode(s.slice(last)));
  }
  function markdown(md) {
    var root = document.createDocumentFragment(), lines = md.split('\n'), i = 0;
    while (i < lines.length) {
      var l = lines[i];
      if (!l.trim()) { i++; continue; }
      var h = /^(#{2,4})\s+(.*)$/.exec(l);
      if (h) { var hh = el(h[1].length === 2 ? 'h3' : 'h4'); inline(hh, h[2]); root.appendChild(hh); i++; continue; }
      if (/^\s*\|/.test(l)) {
        var rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(lines[i]); i++; }
        var tb = el('table'), first = true;
        rows.forEach(function (r) {
          if (/^\s*\|[\s:|-]+\|?\s*$/.test(r)) return;
          var cells = r.trim().replace(/^\||\|$/g, '').split('|'), tr = el('tr');
          cells.forEach(function (c) { var td = el(first ? 'th' : 'td'); inline(td, c.trim()); tr.appendChild(td); });
          tb.appendChild(tr); first = false;
        });
        root.appendChild(tb); continue;
      }
      var ul = /^\s*[-*]\s+/.test(l), ol = /^\s*\d+[.)]\s+/.test(l);
      if (ul || ol) {
        var list = el(ul ? 'ul' : 'ol'), re = ul ? /^\s*[-*]\s+/ : /^\s*\d+[.)]\s+/;
        while (i < lines.length && re.test(lines[i])) { var li = el('li'); inline(li, lines[i].replace(re, '')); list.appendChild(li); i++; }
        root.appendChild(list); continue;
      }
      var para = [];
      while (i < lines.length && lines[i].trim() && !/^(#{2,4}\s|\s*\||\s*[-*]\s|\s*\d+[.)]\s)/.test(lines[i])) { para.push(lines[i].trim()); i++; }
      var p = el('p'); inline(p, para.join(' ')); root.appendChild(p);
    }
    return root;
  }

  /* ---- navigation ---- */
  function buildNav() {
    clear(nav);
    INDEX.forEach(function (d) {
      var a = el('a'); a.href = '#/d/' + d.slug; a.dataset.slug = d.slug;
      a.appendChild(el('span', '', d.name)); a.appendChild(el('span', 'n', String(d.n))); nav.appendChild(a);
    });
  }
  function markNav(slug) { [].forEach.call(nav.querySelectorAll('a'), function (a) { if (a.dataset.slug === slug) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }
  function focusMain() { main.focus({ preventScroll: true }); window.scrollTo({ top: Math.max(0, main.getBoundingClientRect().top + window.scrollY - 80), behavior: 'auto' }); }

  function itemLink(it, hideSub) {
    var li = el('li'), a = el('a'); a.href = '#/a/' + it[0];
    a.appendChild(el('span', 't', it[1]));
    if (it[2] && !hideSub) a.appendChild(el('span', 's', it[2]));
    a.appendChild(badge(it[3])); if (it[4]) a.appendChild(el('span', 'lib-badge sl', 'Slides'));
    li.appendChild(a); return li;
  }
  function viewHome() {
    clear(main); markNav('');
    main.appendChild(el('h2', '', 'Choose a domain'));
    var total = INDEX.reduce(function (s, d) { return s + d.n; }, 0);
    main.appendChild(el('p', 'lib-sub', total + ' articles in ' + INDEX.length + ' domains. Pick a domain on the left or search by title.'));
    var ul = el('ul', 'lib-liste');
    INDEX.forEach(function (d) { var li = el('li'), a = el('a'); a.href = '#/d/' + d.slug; a.appendChild(el('span', 't', d.name)); a.appendChild(el('span', 's', d.n + ' articles')); li.appendChild(a); ul.appendChild(li); });
    main.appendChild(ul);
  }
  function viewDomain(slug) {
    var d = INDEX.filter(function (x) { return x.slug === slug; })[0]; if (!d) return viewHome();
    clear(main); markNav(slug);
    main.appendChild(el('h2', '', d.name)); main.appendChild(el('p', 'lib-sub', d.n + ' articles'));
    var groups = {}; d.items.forEach(function (it) { var g = it[2] || 'Other'; (groups[g] = groups[g] || []).push(it); });
    Object.keys(groups).sort().forEach(function (g) {
      main.appendChild(el('div', 'lib-gruppe', g)); var ul = el('ul', 'lib-liste');
      groups[g].forEach(function (it) { ul.appendChild(itemLink(it, true)); }); main.appendChild(ul);
    });
  }
  function viewSearch(v) {
    clear(main); markNav('');
    var s = v.toLowerCase(), hits = [];
    INDEX.forEach(function (d) { d.items.forEach(function (it) { if (it[1].toLowerCase().indexOf(s) > -1) hits.push(it); }); });
    main.appendChild(el('h2', '', 'Search results')); main.appendChild(el('p', 'lib-sub', hits.length + ' titles contain "' + v + '"'));
    var ul = el('ul', 'lib-liste'); hits.slice(0, 80).forEach(function (it) { ul.appendChild(itemLink(it)); }); main.appendChild(ul);
    if (hits.length > 80) main.appendChild(el('p', 'gl-hint', 'Showing the first 80. Refine your search.'));
  }
  function loadDomain(slug) { return CACHE[slug] ? Promise.resolve(CACHE[slug]) : getJSON('library/d/' + slug + '.json').then(function (a) { var m = {}; a.forEach(function (x) { m[x.id] = x; }); CACHE[slug] = m; return m; }); }
  function viewArticle(id) {
    var ref = BYID[id]; if (!ref) return viewHome();
    clear(main); markNav(ref.slug); main.appendChild(el('p', 'gl-hint', 'Loading …'));
    loadDomain(ref.slug).then(function (m) {
      var a = m[id]; clear(main); if (!a) return viewHome();
      var w = el('article', 'lib-art');
      var kz = el('div', 'kopfzeile'); kz.appendChild(badge(a.lb));
      var dl = el('a', 'lib-badge'); dl.href = '#/d/' + ref.slug; dl.textContent = ref.name + (a.sub ? ' › ' + a.sub : ''); kz.appendChild(dl);
      w.appendChild(kz); w.appendChild(el('h1', '', a.t));
      var ak = el('div', 'lib-aktionen');
      if (a.sl) { var sb = el('a', 'lib-btn', 'Slides'); sb.href = '#/s/' + id + '/0'; ak.appendChild(sb); }
      var bk = el('a', 'lib-btn', 'Back to ' + ref.name); bk.href = '#/d/' + ref.slug; ak.appendChild(bk); w.appendChild(ak);
      w.appendChild(markdown(a.md));
      if (a.rel && a.rel.length) { var rl = el('div', 'lib-rel'); rl.appendChild(el('span', 'gl-hint', 'Related:')); a.rel.forEach(function (r) { var x = el('a', '', r.t); x.href = '#/a/' + r.id; rl.appendChild(x); }); w.appendChild(rl); }
      var li = el('p', 'lib-lizenz');
      li.appendChild(document.createTextNode('This article was written by an AI model (' + LAB[a.lb].toLowerCase() + '). It has not been reviewed by a human. Check important facts against reliable sources. Source: Alexandria, '));
      var sa = el('a', '', SITE + '#/a/' + id); sa.href = SITE + '#/a/' + id; sa.rel = 'noopener noreferrer'; sa.target = '_blank'; li.appendChild(sa);
      li.appendChild(document.createTextNode('. Licence: '));
      var cc = el('a', '', 'CC BY-SA 4.0'); cc.href = 'https://creativecommons.org/licenses/by-sa/4.0/'; cc.rel = 'noopener noreferrer'; cc.target = '_blank'; li.appendChild(cc);
      li.appendChild(document.createTextNode('. If you adapt this text, share it under the same licence.'));
      w.appendChild(li); main.appendChild(w); document.title = a.t + ' – Library – AI Course'; focusMain();
    }).catch(function () { clear(main); main.appendChild(el('p', 'lib-hinweis', 'This article could not be loaded. Please try again.')); });
  }

  /* ---- slides ---- */
  function list(items, ordered) { var l = el(ordered ? 'ol' : 'ul'); (items || []).forEach(function (x) { var li = el('li'); if (x && typeof x === 'object' && x.term) { li.appendChild(el('strong', '', txt(x.term) + ': ')); li.appendChild(document.createTextNode(txt(x.text))); } else li.textContent = txt(x); l.appendChild(li); }); return l; }
  function slideBody(s) {
    var b = document.createDocumentFragment();
    switch (s.type) {
      case 'definition': var p = el('p'); p.appendChild(el('strong', '', txt(s.term) + ': ')); p.appendChild(document.createTextNode(txt(s.text))); b.appendChild(p); if (s.example) b.appendChild(el('p', 'gl-hint', 'Example: ' + txt(s.example))); break;
      case 'bullets': b.appendChild(list(s.bullets)); break;
      case 'summary': b.appendChild(list(s.points)); break;
      case 'list': b.appendChild(list(s.items)); break;
      case 'process': b.appendChild(list(s.steps, true)); break;
      case 'keyfacts': (s.facts || []).forEach(function (f) { var r = el('div', 'fakt'); r.appendChild(el('b', '', txt(f.value))); r.appendChild(el('span', '', txt(f.label))); b.appendChild(r); }); break;
      case 'timeline': (s.events || []).forEach(function (e) { var r = el('div', 'fakt'); r.appendChild(el('b', '', txt(e.when))); r.appendChild(el('span', '', txt(e.what))); b.appendChild(r); }); break;
      case 'compare': var g = el('div', 'spalten'); (s.columns || []).forEach(function (c) { var col = el('div', 'spalte'); if (c && typeof c === 'object') { col.appendChild(el('strong', '', txt(c.title || c.name || c.label || ''))); var its = c.items || c.points || c.bullets; if (Array.isArray(its)) col.appendChild(list(its)); else col.appendChild(el('p', '', txt(c.text || ''))); } else col.textContent = txt(c); g.appendChild(col); }); b.appendChild(g); break;
      case 'quiz': b.appendChild(el('p', '', txt(s.question))); if (Array.isArray(s.choices)) b.appendChild(list(s.choices)); var d = document.createElement('details'); d.className = 'quiz-a'; d.appendChild(el('summary', '', 'Show answer')); d.appendChild(el('p', '', txt(s.answer))); b.appendChild(d); break;
      case 'callout': b.appendChild(el('p', 'cl', txt(s.text))); break;
      default: b.appendChild(el('p', '', txt(s)));
    }
    return b;
  }
  function viewSlides(id, n) {
    var ref = BYID[id]; if (!ref) return viewHome();
    clear(main); markNav(ref.slug); main.appendChild(el('p', 'gl-hint', 'Loading slides …'));
    getJSON('library/s/' + id + '.json').then(function (j) {
      var S = j.slides || []; n = Math.max(0, Math.min(S.length - 1, n | 0)); var s = S[n]; clear(main);
      main.appendChild(el('h2', '', j.title + ': slides'));
      var f = el('div', 'lib-folie'); f.appendChild(el('h3', '', txt(s.title || (s.type === 'quiz' ? 'Quiz' : s.type === 'callout' ? 'Note' : j.title)))); f.appendChild(slideBody(s)); main.appendChild(f);
      var nv = el('div', 'lib-nav2');
      var pv = el('a', 'lib-btn', 'Previous'); if (n > 0) pv.href = '#/s/' + id + '/' + (n - 1); else { pv.setAttribute('aria-disabled', 'true'); pv.style.opacity = '.4'; }
      var nx = el('a', 'lib-btn', 'Next'); if (n < S.length - 1) nx.href = '#/s/' + id + '/' + (n + 1); else { nx.setAttribute('aria-disabled', 'true'); nx.style.opacity = '.4'; }
      nv.appendChild(pv); nv.appendChild(el('span', '', (n + 1) + ' / ' + S.length)); nv.appendChild(nx);
      var ba = el('a', 'lib-btn', 'Read the article'); ba.href = '#/a/' + id; nv.appendChild(ba); main.appendChild(nv);
      main.appendChild(el('p', 'lib-lizenz', 'AI-written slides, not reviewed by a human. Licence: CC BY-SA 4.0. Use the arrow keys to move between slides.'));
      focusMain();
    }).catch(function () { clear(main); main.appendChild(el('p', 'lib-hinweis', 'The slides could not be loaded.')); });
  }
  document.addEventListener('keydown', function (e) {
    var m = /^#\/s\/([^/]+)\/(\d+)$/.exec(location.hash); if (!m || e.target.tagName === 'INPUT') return;
    var n = +m[2]; if (e.key === 'ArrowRight') location.hash = '#/s/' + m[1] + '/' + (n + 1); else if (e.key === 'ArrowLeft' && n > 0) location.hash = '#/s/' + m[1] + '/' + (n - 1);
  });

  function route() {
    var h = location.hash, m; document.title = 'Library – AI Course';
    if (q.value.trim() && !/^#\/(a|s)\//.test(h)) return viewSearch(q.value.trim());
    if ((m = /^#\/a\/([a-z0-9-]+)$/.exec(h))) return viewArticle(m[1]);
    if ((m = /^#\/s\/([a-z0-9-]+)\/(\d+)$/.exec(h))) return viewSlides(m[1], +m[2]);
    if ((m = /^#\/d\/([a-z0-9-]+)$/.exec(h))) return viewDomain(m[1]);
    viewHome();
  }
  q.addEventListener('input', function () { if (q.value.trim()) viewSearch(q.value.trim()); else route(); });
  window.addEventListener('hashchange', route);
  getJSON('library/index.json').then(function (idx) {
    INDEX = idx; idx.forEach(function (d) { d.items.forEach(function (it) { BYID[it[0]] = { slug: d.slug, name: d.name }; }); });
    buildNav(); route();
  }).catch(function () { clear(main); main.appendChild(el('p', 'lib-hinweis', 'The library could not be loaded. Open the page through the course site, not directly from a file.')); });
})();
