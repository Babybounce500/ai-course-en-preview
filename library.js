/* Library: AI and CS articles and lesson slides from Alexandria. All text is inserted with textContent / DOM nodes, never as HTML. */
(function () {
  'use strict';
  var LAB = { raw: 'Raw AI draft', ai: 'AI-checked draft', human: 'Human-reviewed' };
  var LABTIP = { raw: 'Written by an AI model. Not checked.', ai: 'Written by an AI model and checked by an automated review. Not reviewed by a human.', human: 'Reviewed by a human.' };
  var CFG = window.LIB || {}, BASE = /^library(-de)?$/.test(CFG.base || '') ? CFG.base : 'library', DE = BASE === 'library-de';
  var DERX = [
    [/^(\d+) articles in (\d+) domains\. Pick a domain on the left or search by title\.$/, '$1 Artikel in $2 Domänen. Wähle links eine Domäne oder suche nach Titel.'],
    [/^(\d+) articles in (\d+) topics?$/, '$1 Artikel in $2 Themen'], [/^(\d+) articles · (\d+) subtopics$/, '$1 Artikel · $2 Unterthemen'], [/^(\d+) articles$/, '$1 Artikel'],
    [/^(\d+) titles contain "(.*)"$/, '$1 Titel enthalten „$2“'], [/^Back to (.*)$/, 'Zurück zu $1'], [/^Slides: (.*)$/, 'Folien: $1'], [/^Expand (.*)$/, '$1 aufklappen'], [/^Collapse (.*)$/, '$1 zuklappen'],
    [/^Showing the first 80\. Refine your search\.$/, 'Die ersten 80 werden angezeigt. Verfeinere die Suche.'], [/^ › Slides$/, ' › Folien'],
    [/^This article was written by an AI model \((.*)\)\. It has not been reviewed by a human\. Check important facts against reliable sources\. Source: Alexandria, $/, 'Dieser Artikel wurde von einem KI-Modell als verbesserte deutsche Fassung des englischen Alexandria-Artikels geschrieben ($1). Er wurde nicht von Menschen geprüft. Wichtige Fakten bitte mit verlässlichen Quellen abgleichen. Quelle: Alexandria, '],
    [/^\. Licence: $/, '. Lizenz: '], [/^\. If you adapt this text, share it under the same licence\.$/, '. Wenn du den Text bearbeitest, teile ihn unter derselben Lizenz.'],
  ];
  var DEMAP = { 'Raw AI draft': 'KI-Rohentwurf', 'AI-checked draft': 'KI-geprüfter Entwurf', 'Human-reviewed': 'Von Menschen geprüft', 'Choose a domain': 'Domäne wählen', 'Library': 'Bibliothek', 'Search results': 'Suchergebnisse', 'Articles in this topic': 'Artikel in diesem Thema', 'Slides': 'Folien',
    'Read the article': 'Artikel lesen', 'Open full screen': 'Vollbild öffnen', 'Loading …': 'Lädt …', 'Related:': 'Verwandt:', 'Other topics': 'Weitere Themen', 'More topics': 'Weitere Themen',
    'This article could not be loaded. Please try again.': 'Dieser Artikel konnte nicht geladen werden. Bitte versuche es erneut.',
    'AI-written slides, not reviewed by a human. Use the arrow keys or the buttons below the slide; "Play with voice" reads the slides aloud with your browser voice. Licence: CC BY-SA 4.0.': 'KI-geschriebene Folien, nicht von Menschen geprüft. Nutze die Pfeiltasten oder die Schaltflächen unter der Folie; „Play with voice“ liest die Folien mit der Stimme deines Browsers vor. Lizenz: CC BY-SA 4.0.',
    'Written by an AI model. Not checked.': 'Von einem KI-Modell geschrieben. Nicht geprüft.', 'Written by an AI model and checked by an automated review. Not reviewed by a human.': 'Von einem KI-Modell geschrieben und automatisch geprüft. Nicht von Menschen geprüft.', 'Reviewed by a human.': 'Von Menschen geprüft.' };
  function TT(s) { if (!DE || typeof s !== 'string') return s; if (DEMAP[s]) return DEMAP[s]; for (var i = 0; i < DERX.length; i++) if (DERX[i][0].test(s)) return s.replace(DERX[i][0], DERX[i][1]); return s; }
  function tn(s) { return document.createTextNode(TT(s)); }
  var main = document.getElementById('lib-main'), nav = document.getElementById('lib-nav'), q = document.getElementById('lib-q');
  var INDEX = [], BYID = {}, CACHE = {}, SITE = 'https://babybounce500.github.io/alexandria/';

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = TT(text); return e; }
  function txt(x) { if (x == null) return ''; if (typeof x === 'string') return x; if (typeof x === 'number') return String(x); if (Array.isArray(x)) return x.map(txt).join(' '); if (typeof x === 'object') return Object.keys(x).map(function (k) { return txt(x[k]); }).join(' '); return ''; }
  function badge(lb) { var b = el('span', 'lib-badge ' + lb, LAB[lb] || lb); b.title = TT(LABTIP[lb] || ''); return b; }
  function getJSON(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }

  /* ---- minimal, safe Markdown ---- */
  function inline(parent, s) {
    var re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g, last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) parent.appendChild(tn(s.slice(last, m.index)));
      var t = m[0];
      if (t[0] === '`') parent.appendChild(el('code', '', t.slice(1, -1)));
      else if (t.slice(0, 2) === '**') parent.appendChild(el('strong', '', t.slice(2, -2)));
      else parent.appendChild(el('em', '', t.slice(1, -1)));
      last = m.index + t.length;
    }
    if (last < s.length) parent.appendChild(tn(s.slice(last)));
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
  var CUR = { slug: '', path: [] }, OPEN = {}, TREES = {};
  function subSlug(t) { return (t || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other'; }
  function folderNames(sub) { var p = String(sub || '').split('>').map(function (x) { return x.trim(); }).filter(Boolean); if (!p.length || p[0] === 'More topics') p = ['Other topics']; return p; }
  function pathSlugs(sub) { return folderNames(sub).map(subSlug); }
  function treeOf(d) {
    if (TREES[d.slug]) return TREES[d.slug];
    var root = { name: d.name, slug: '', path: [], kids: [], map: {}, items: [], count: 0 };
    d.items.forEach(function (it) {
      var names = folderNames(it[2]), node = root, acc = [];
      names.forEach(function (nm) { var sl = subSlug(nm); acc = acc.concat(sl); if (!node.map[sl]) { var c = { name: nm, slug: sl, path: acc.slice(), kids: [], map: {}, items: [], count: 0 }; node.map[sl] = c; node.kids.push(c); } node = node.map[sl]; });
      node.items.push(it);
    });
    (function tally(n) { n.count = n.items.length; n.kids.forEach(function (k) { n.count += tally(k); }); n.kids.sort(function (a, b) { return a.slug === 'other-topics' ? 1 : b.slug === 'other-topics' ? -1 : a.name.localeCompare(b.name); }); return n.count; })(root);
    return (TREES[d.slug] = root);
  }
  function nodeAt(d, path) { var n = treeOf(d); for (var k = 0; k < path.length; k++) { n = n.map[path[k]]; if (!n) return null; } return n; }
  function href(slug, path) { return '#/d/' + slug + (path && path.length ? '/' + path.join('/') : ''); }
  function onPath(slug, path) { return CUR.slug === slug && path.length <= CUR.path.length && path.every(function (x, k) { return CUR.path[k] === x; }); }
  function isOpen(key, slug, path) { return key in OPEN ? OPEN[key] : onPath(slug, path); }
  function folderRow(slug, node, depth) {
    var key = slug + '/' + node.path.join('/'), open = node.kids.length && isOpen(key, slug, node.path), li = el('li');
    var row = el('div', 'fz'); row.style.paddingLeft = (depth * 12) + 'px';
    if (node.kids.length) { var b = el('button', 'tog', open ? '▾' : '▸'); b.type = 'button'; b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.setAttribute('aria-label', (open ? 'Collapse ' : 'Expand ') + node.name); b.addEventListener('click', function () { OPEN[key] = !open; buildNav(); }); row.appendChild(b); } else row.appendChild(el('span', 'tog leer', ''));
    var a = el('a'); a.href = href(slug, node.path); a.appendChild(el('span', '', node.name)); a.appendChild(el('span', 'n', String(node.count)));
    if (CUR.slug === slug && CUR.path.join('/') === node.path.join('/')) a.setAttribute('aria-current', 'true'); row.appendChild(a); li.appendChild(row);
    if (open) { var ul = el('ul', 'baum'); node.kids.forEach(function (k) { ul.appendChild(folderRow(slug, k, depth + 1)); }); li.appendChild(ul); }
    return li;
  }
  function buildNav() {
    clear(nav);
    INDEX.forEach(function (d) {
      var root = treeOf(d), key = d.slug + '/', open = isOpen(key, d.slug, []), g = el('div', 'dom' + (open ? ' offen' : ''));
      var row = el('div', 'fz dom-kopf');
      var b = el('button', 'tog', open ? '▾' : '▸'); b.type = 'button'; b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.setAttribute('aria-label', (open ? 'Collapse ' : 'Expand ') + d.name); b.addEventListener('click', function () { OPEN[key] = !open; buildNav(); }); row.appendChild(b);
      var a = el('a'); a.href = href(d.slug, []); a.appendChild(el('span', 'dn', d.name)); a.appendChild(el('span', 'n', String(d.n)));
      if (CUR.slug === d.slug && !CUR.path.length) a.setAttribute('aria-current', 'true'); row.appendChild(a); g.appendChild(row);
      if (open) { var ul = el('ul', 'baum'); root.kids.forEach(function (k) { ul.appendChild(folderRow(d.slug, k, 1)); }); g.appendChild(ul); }
      nav.appendChild(g);
    });
  }
  function markNav(slug, path) { CUR.slug = slug || ''; CUR.path = path || []; buildNav(); }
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
  function viewDomain(slug, path) {
    var d = INDEX.filter(function (x) { return x.slug === slug; })[0]; if (!d) return viewHome();
    var node = nodeAt(d, path || []); if (!node) { path = []; node = treeOf(d); }
    clear(main); markNav(slug, path);
    var bc = el('p', 'lib-sub'), home = el('a', '', 'Library'); home.href = '#/'; bc.appendChild(home);
    var da = el('a', '', d.name); da.href = href(slug, []);
    if (path.length) {
      bc.appendChild(tn(' › ')); bc.appendChild(da);
      var cur = treeOf(d); path.forEach(function (sl, k) { cur = cur.map[sl]; bc.appendChild(tn(' › ')); if (k < path.length - 1) { var x = el('a', '', cur.name); x.href = href(slug, cur.path); bc.appendChild(x); } else bc.appendChild(tn(cur.name)); });
    } else bc.appendChild(tn(' › ' + d.name));
    main.appendChild(bc); main.appendChild(el('h2', '', path.length ? node.name : d.name));
    main.appendChild(el('p', 'lib-sub', node.count + ' articles' + (node.kids.length ? ' in ' + node.kids.length + (node.kids.length === 1 ? ' topic' : ' topics') : '')));
    if (node.kids.length) {
      var gr = el('div', 'lib-ordner');
      node.kids.forEach(function (k) {
        var a = el('a', 'ordner'); a.href = href(slug, k.path); a.appendChild(el('span', 'on', k.name)); a.appendChild(el('span', 'oc', k.count + ' articles' + (k.kids.length ? ' · ' + k.kids.length + ' subtopics' : '')));
        var pv = []; (function walk(n) { n.items.forEach(function (it) { if (pv.length < 3) pv.push(it[1]); }); n.kids.forEach(walk); })(k);
        a.appendChild(el('span', 'ov', pv.join(' · '))); gr.appendChild(a);
      });
      main.appendChild(gr);
    }
    if (node.items.length) {
      if (node.kids.length) main.appendChild(el('div', 'lib-gruppe', 'Articles in this topic'));
      var ul = el('ul', 'lib-liste'); node.items.forEach(function (it) { ul.appendChild(itemLink(it, true)); }); main.appendChild(ul);
    }
  }
  function viewSearch(v) {
    clear(main); markNav('', '');
    var s = v.toLowerCase(), hits = [];
    INDEX.forEach(function (d) { d.items.forEach(function (it) { if (it[1].toLowerCase().indexOf(s) > -1) hits.push(it); }); });
    main.appendChild(el('h2', '', 'Search results')); main.appendChild(el('p', 'lib-sub', hits.length + ' titles contain "' + v + '"'));
    var ul = el('ul', 'lib-liste'); hits.slice(0, 80).forEach(function (it) { ul.appendChild(itemLink(it)); }); main.appendChild(ul);
    if (hits.length > 80) main.appendChild(el('p', 'gl-hint', 'Showing the first 80. Refine your search.'));
  }
  function loadDomain(slug) { return CACHE[slug] ? Promise.resolve(CACHE[slug]) : getJSON(BASE + '/d/' + slug + '.json').then(function (a) { var m = {}; a.forEach(function (x) { m[x.id] = x; }); CACHE[slug] = m; return m; }); }
  function viewArticle(id) {
    var ref = BYID[id]; if (!ref) return viewHome();
    clear(main); markNav(ref.slug, ref.path); main.appendChild(el('p', 'gl-hint', 'Loading …'));
    loadDomain(ref.slug).then(function (m) {
      var a = m[id]; clear(main); if (!a) return viewHome();
      var w = el('article', 'lib-art');
      var kz = el('div', 'kopfzeile'); kz.appendChild(badge(a.lb));
      var dl = el('a', 'lib-badge'); dl.href = href(ref.slug, ref.path); dl.textContent = ref.name + ' › ' + ref.names.map(TT).join(' › '); kz.appendChild(dl);
      w.appendChild(kz); w.appendChild(el('h1', '', a.t));
      var ak = el('div', 'lib-aktionen');
      if (a.sl) { var sb = el('a', 'lib-btn', 'Slides'); sb.href = '#/s/' + id; ak.appendChild(sb); }
      var bk = el('a', 'lib-btn', 'Back to ' + ref.name); bk.href = '#/d/' + ref.slug; ak.appendChild(bk); w.appendChild(ak);
      w.appendChild(markdown(a.md));
      if (a.rel && a.rel.length) { var rl = el('div', 'lib-rel'); rl.appendChild(el('span', 'gl-hint', 'Related:')); a.rel.forEach(function (r) { var x = el('a', '', r.t); x.href = '#/a/' + r.id; rl.appendChild(x); }); w.appendChild(rl); }
      var li = el('p', 'lib-lizenz');
      li.appendChild(tn('This article was written by an AI model (' + TT(LAB[a.lb]).toLowerCase() + '). It has not been reviewed by a human. Check important facts against reliable sources. Source: Alexandria, '));
      var sa = el('a', '', SITE + '#/a/' + id); sa.href = SITE + '#/a/' + id; sa.rel = 'noopener noreferrer'; sa.target = '_blank'; li.appendChild(sa);
      li.appendChild(tn('. Licence: '));
      var cc = el('a', '', 'CC BY-SA 4.0'); cc.href = 'https://creativecommons.org/licenses/by-sa/4.0/'; cc.rel = 'noopener noreferrer'; cc.target = '_blank'; li.appendChild(cc);
      li.appendChild(tn('. If you adapt this text, share it under the same licence.'));
      w.appendChild(li); main.appendChild(w); document.title = a.t + (DE ? ' – Bibliothek – KI-Kurs' : ' – Library – AI Course'); focusMain();
    }).catch(function () { clear(main); main.appendChild(el('p', 'lib-hinweis', 'This article could not be loaded. Please try again.')); });
  }

  /* ---- slides: the shared Alexandria deck page runs in a frame and loads library/s/<id>.json ---- */
  function viewSlides(id) {
    var ref = BYID[id]; if (!ref) return viewHome();
    clear(main); markNav(ref.slug, ref.path);
    var bc = el('p', 'lib-sub'); var a1 = el('a', '', ref.t); a1.href = '#/a/' + id; bc.appendChild(a1); bc.appendChild(tn(' › Slides')); main.appendChild(bc);
    var box = el('div', 'lib-deck'), fr = document.createElement('iframe');
    fr.src = 'library-deck.html?lib=' + BASE + '&id=' + encodeURIComponent(id) + '&dom=' + encodeURIComponent(ref.name); fr.title = TT('Slides: ' + ref.t); fr.setAttribute('allow', 'fullscreen; autoplay'); fr.setAttribute('allowfullscreen', ''); fr.loading = 'lazy';
    box.appendChild(fr); main.appendChild(box);
    var ak = el('div', 'lib-aktionen'); var b1 = el('a', 'lib-btn', 'Read the article'); b1.href = '#/a/' + id; ak.appendChild(b1);
    var b2 = el('a', 'lib-btn', 'Open full screen'); b2.href = fr.src; b2.target = '_blank'; b2.rel = 'noopener'; ak.appendChild(b2); main.appendChild(ak);
    main.appendChild(el('p', 'lib-lizenz', 'AI-written slides, not reviewed by a human. Use the arrow keys or the buttons below the slide; "Play with voice" reads the slides aloud with your browser voice. Licence: CC BY-SA 4.0.'));
    document.title = ref.t + (DE ? ' – Folien – Bibliothek – KI-Kurs' : ' – Slides – Library – AI Course'); focusMain();
  }

  function route() {
    var h = location.hash, m; document.title = DE ? 'Bibliothek – KI-Kurs' : 'Library – AI Course';
    if (q.value.trim() && !/^#\/(a|s)\//.test(h)) return viewSearch(q.value.trim());
    if ((m = /^#\/a\/([a-z0-9-]+)$/.exec(h))) return viewArticle(m[1]);
    if ((m = /^#\/s\/([a-z0-9-]+)(?:\/\d+)?$/.exec(h))) return viewSlides(m[1]);
    if ((m = /^#\/d\/([a-z0-9-]+)((?:\/[a-z0-9-]+)*)$/.exec(h))) return viewDomain(m[1], m[2] ? m[2].split('/').filter(Boolean) : []);
    viewHome();
  }
  q.addEventListener('input', function () { if (q.value.trim()) viewSearch(q.value.trim()); else route(); });
  window.addEventListener('hashchange', route);
  getJSON(BASE + '/index.json').then(function (idx) {
    INDEX = idx; idx.forEach(function (d) { d.items.forEach(function (it) { BYID[it[0]] = { t: it[1], slug: d.slug, name: d.name, path: pathSlugs(it[2]), names: folderNames(it[2]) }; }); });
    buildNav(); route();
  }).catch(function () { clear(main); main.appendChild(el('p', 'lib-hinweis', 'The library could not be loaded. Open the page through the course site, not directly from a file.')); });
})();
