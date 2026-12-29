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
  var CUR = { slug: '', sub: '' };
  function subSlug(t) { return (t || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other'; }
  function subName(t) { return (!t || t === 'More topics') ? 'Other topics' : t; }
  function subsOf(d) { var m = {}, order = []; d.items.forEach(function (it) { var k = subSlug(subName(it[2])); if (!m[k]) { m[k] = { slug: k, name: subName(it[2]), items: [] }; order.push(k); } m[k].items.push(it); }); return order.map(function (k) { return m[k]; }).sort(function (a, b) { return a.slug === 'other-topics' ? 1 : b.slug === 'other-topics' ? -1 : a.name.localeCompare(b.name); }); }
  function buildNav() {
    clear(nav);
    INDEX.forEach(function (d) {
      var open = d.slug === CUR.slug, g = el('div', 'dom' + (open ? ' offen' : ''));
      var a = el('a', 'dom-kopf'); a.href = '#/d/' + d.slug; a.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open && !CUR.sub) a.setAttribute('aria-current', 'true');
      a.appendChild(el('span', 'pfeil', open ? '▾' : '▸')); a.appendChild(el('span', 'dn', d.name)); a.appendChild(el('span', 'n', String(d.n))); g.appendChild(a);
      if (open) {
        var ul = el('ul', 'subs'); var all = el('li'), aa = el('a'); aa.href = '#/d/' + d.slug; aa.appendChild(el('span', '', 'All articles')); aa.appendChild(el('span', 'n', String(d.n))); if (!CUR.sub) aa.setAttribute('aria-current', 'true'); all.appendChild(aa); ul.appendChild(all);
        subsOf(d).forEach(function (sb) { var li = el('li'), x = el('a'); x.href = '#/d/' + d.slug + '/' + sb.slug; x.appendChild(el('span', '', sb.name)); x.appendChild(el('span', 'n', String(sb.items.length))); if (CUR.sub === sb.slug) x.setAttribute('aria-current', 'true'); li.appendChild(x); ul.appendChild(li); });
        g.appendChild(ul);
      }
      nav.appendChild(g);
    });
  }
  function markNav(slug, sub) { CUR.slug = slug || ''; CUR.sub = sub || ''; buildNav(); }
  function focusMain() { main.focus({ preventScroll: true }); window.scrollTo({ top: Math.max(0, main.getBoundingClientRect().top + window.scrollY - 80), behavior: 'auto' }); }

  function itemLink(it, hideSub) {
    var li = el('li'), a = el('a'); a.href = '#/a/' + it[0];
    a.appendChild(el('span', 't', it[1]));
    if (it[2] && !hideSub) a.appendChild(el('span', 's', it[2]));
    a.appendChild(badge(it[3])); if (it[4]) a.appendChild(el('span', 'lib-badge sl', 'Slides'));
    li.appendChild(a); return li;
  }
  function viewHome() {
    clear(main); markNav('', '');
    main.appendChild(el('h2', '', 'Choose a domain'));
    var total = INDEX.reduce(function (s, d) { return s + d.n; }, 0);
    main.appendChild(el('p', 'lib-sub', total + ' articles in ' + INDEX.length + ' domains. Pick a domain on the left or search by title.'));
    var ul = el('ul', 'lib-liste');
    INDEX.forEach(function (d) { var li = el('li'), a = el('a'); a.href = '#/d/' + d.slug; a.appendChild(el('span', 't', d.name)); a.appendChild(el('span', 's', d.n + ' articles')); li.appendChild(a); ul.appendChild(li); });
    main.appendChild(ul);
  }
  function viewDomain(slug, sub) {
    var d = INDEX.filter(function (x) { return x.slug === slug; })[0]; if (!d) return viewHome();
    var subs = subsOf(d), cur = sub ? subs.filter(function (x) { return x.slug === sub; })[0] : null; if (sub && !cur) { sub = ''; }
    clear(main); markNav(slug, sub);
    var bc = el('p', 'lib-sub'); var home = el('a', '', 'Library'); home.href = '#/'; bc.appendChild(home); bc.appendChild(document.createTextNode(' › '));
    if (cur) { var da = el('a', '', d.name); da.href = '#/d/' + slug; bc.appendChild(da); bc.appendChild(document.createTextNode(' › ' + cur.name)); } else bc.appendChild(document.createTextNode(d.name));
    main.appendChild(bc); main.appendChild(el('h2', '', cur ? cur.name : d.name));
    main.appendChild(el('p', 'lib-sub', (cur ? cur.items.length : d.n) + ' articles' + (cur ? '' : ' in ' + subs.length + ' topics')));
    (cur ? [cur] : subs).forEach(function (g) {
      if (!cur) { var h = el('h3', 'lib-gruppe'), ha = el('a', '', g.name); ha.href = '#/d/' + slug + '/' + g.slug; h.appendChild(ha); h.appendChild(el('span', 'n', String(g.items.length))); main.appendChild(h); }
      var ul = el('ul', 'lib-liste'); g.items.forEach(function (it) { ul.appendChild(itemLink(it, true)); }); main.appendChild(ul);
    });
  }
  function viewSearch(v) {
    clear(main); markNav('', '');
    var s = v.toLowerCase(), hits = [];
    INDEX.forEach(function (d) { d.items.forEach(function (it) { if (it[1].toLowerCase().indexOf(s) > -1) hits.push(it); }); });
    main.appendChild(el('h2', '', 'Search results')); main.appendChild(el('p', 'lib-sub', hits.length + ' titles contain "' + v + '"'));
    var ul = el('ul', 'lib-liste'); hits.slice(0, 80).forEach(function (it) { ul.appendChild(itemLink(it)); }); main.appendChild(ul);
    if (hits.length > 80) main.appendChild(el('p', 'gl-hint', 'Showing the first 80. Refine your search.'));
  }
  function loadDomain(slug) { return CACHE[slug] ? Promise.resolve(CACHE[slug]) : getJSON('library/d/' + slug + '.json').then(function (a) { var m = {}; a.forEach(function (x) { m[x.id] = x; }); CACHE[slug] = m; return m; }); }
  function viewArticle(id) {
    var ref = BYID[id]; if (!ref) return viewHome();
    clear(main); markNav(ref.slug, ref.sub); main.appendChild(el('p', 'gl-hint', 'Loading …'));
    loadDomain(ref.slug).then(function (m) {
      var a = m[id]; clear(main); if (!a) return viewHome();
      var w = el('article', 'lib-art');
      var kz = el('div', 'kopfzeile'); kz.appendChild(badge(a.lb));
      var dl = el('a', 'lib-badge'); dl.href = '#/d/' + ref.slug; dl.textContent = ref.name + (a.sub && a.sub !== 'More topics' ? ' › ' + a.sub : ''); kz.appendChild(dl);
      w.appendChild(kz); w.appendChild(el('h1', '', a.t));
      var ak = el('div', 'lib-aktionen');
      if (a.sl) { var sb = el('a', 'lib-btn', 'Slides'); sb.href = '#/s/' + id; ak.appendChild(sb); }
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

  /* ---- slides: the shared Alexandria deck page runs in a frame and loads library/s/<id>.json ---- */
  function viewSlides(id) {
    var ref = BYID[id]; if (!ref) return viewHome();
    clear(main); markNav(ref.slug, ref.sub);
    var bc = el('p', 'lib-sub'); var a1 = el('a', '', ref.t); a1.href = '#/a/' + id; bc.appendChild(a1); bc.appendChild(document.createTextNode(' › Slides')); main.appendChild(bc);
    var box = el('div', 'lib-deck'), fr = document.createElement('iframe');
    fr.src = 'library-deck.html?id=' + encodeURIComponent(id) + '&dom=' + encodeURIComponent(ref.name); fr.title = 'Slides: ' + ref.t; fr.setAttribute('allow', 'fullscreen; autoplay'); fr.setAttribute('allowfullscreen', ''); fr.loading = 'lazy';
    box.appendChild(fr); main.appendChild(box);
    var ak = el('div', 'lib-aktionen'); var b1 = el('a', 'lib-btn', 'Read the article'); b1.href = '#/a/' + id; ak.appendChild(b1);
    var b2 = el('a', 'lib-btn', 'Open full screen'); b2.href = fr.src; b2.target = '_blank'; b2.rel = 'noopener'; ak.appendChild(b2); main.appendChild(ak);
    main.appendChild(el('p', 'lib-lizenz', 'AI-written slides, not reviewed by a human. Use the arrow keys or the buttons below the slide; "Play with voice" reads the slides aloud with your browser voice. Licence: CC BY-SA 4.0.'));
    document.title = ref.t + ' – Slides – Library – AI Course'; focusMain();
  }

  function route() {
    var h = location.hash, m; document.title = 'Library – AI Course';
    if (q.value.trim() && !/^#\/(a|s)\//.test(h)) return viewSearch(q.value.trim());
    if ((m = /^#\/a\/([a-z0-9-]+)$/.exec(h))) return viewArticle(m[1]);
    if ((m = /^#\/s\/([a-z0-9-]+)(?:\/\d+)?$/.exec(h))) return viewSlides(m[1]);
    if ((m = /^#\/d\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/.exec(h))) return viewDomain(m[1], m[2] || '');
    viewHome();
  }
  q.addEventListener('input', function () { if (q.value.trim()) viewSearch(q.value.trim()); else route(); });
  window.addEventListener('hashchange', route);
  getJSON('library/index.json').then(function (idx) {
    INDEX = idx; idx.forEach(function (d) { d.items.forEach(function (it) { BYID[it[0]] = { t: it[1], slug: d.slug, name: d.name, sub: subSlug(subName(it[2])) }; }); });
    buildNav(); route();
  }).catch(function () { clear(main); main.appendChild(el('p', 'lib-hinweis', 'The library could not be loaded. Open the page through the course site, not directly from a file.')); });
})();
