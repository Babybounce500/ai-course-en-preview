(function (global) {
  'use strict';
  const STOP = new Set('a an and are as at be by can do does for from how i if in into is it its of on or so that the their this to was what when which with you your'.split(' '));
  function tokens(text) {
    const plain = String(text).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    return (plain.match(/[a-z0-9]+/g) || []).filter(t => t.length > 1 && !STOP.has(t))
      .map(t => t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t);
  }
  function search(index, query, limit) {
    const n = index.docs.length, avg = index.docs.reduce((s, d) => s + d.l, 0) / (n || 1), score = new Map();
    const words = [...new Set(tokens(query))], last = words[words.length - 1];
    for (const word of words) {
      let terms = Object.prototype.hasOwnProperty.call(index.idx, word) ? [word] : [];
      if (!terms.length && word === last && word.length > 2) terms = Object.keys(index.idx).filter(t => t.startsWith(word)).slice(0, 20);
      for (const term of terms) {
        const post = index.idx[term], df = post.length / 2, idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
        for (let i = 0; i < post.length; i += 2) {
          const d = post[i], tf = post[i + 1];
          score.set(d, (score.get(d) || 0) + idf * tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * index.docs[d].l / avg)));
        }
      }
    }
    return [...score].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, limit || 20).map(e => Object.assign({ score: e[1] }, index.docs[e[0]]));
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { tokens, search }; return; }
  const field = document.getElementById('q'), list = document.getElementById('results'), count = document.getElementById('count');
  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
  function show() {
    const hits = field.value.trim() ? search(global.SEARCH_INDEX, field.value, 30) : [];
    list.textContent = '';
    count.textContent = field.value.trim() ? hits.length + (hits.length === 1 ? ' result' : ' results') : '';
    for (const h of hits) {
      const a = el('a', '', 'karte'); a.href = h.u;
      a.append(el('span', h.k, 'chip'), el('h3', h.t), el('p', h.x));
      list.append(a);
    }
  }
  document.getElementById('search-form').addEventListener('submit', e => { e.preventDefault(); show(); });
  field.addEventListener('input', show);
  field.value = new URLSearchParams(location.search).get('q') || '';
  show();
})(typeof window !== 'undefined' ? window : globalThis);
