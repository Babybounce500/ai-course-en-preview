/* Header, burger menu and footer for all pages. */
(function () {
  'use strict';
  try { if (window.self !== window.top) document.documentElement.classList.add('eingebettet'); } catch (e) { document.documentElement.classList.add('eingebettet'); }
  const PFAD = document.currentScript ? document.currentScript.src.replace(/[^/]*$/, '') : '';
  const MENUE = [
    { gruppe: '', punkte: [
      ['kurs', 'Course', 'kurs.html'], ['tutorial', 'Tutorial', 'tutorial.html'], ['uebungen', 'Exercises', 'uebungen.html'], ['selbsttest', 'Self-test', 'selbsttest.html'], ['prompts', 'Prompts', 'prompts.html'], ['templates', 'Templates', 'templates.html'], ['ebooks', 'E-Books', 'ebooks.html'], ['library', 'Library', 'library.html'], ['studio', 'Studio', 'studio.html'], ['tools', 'Tools', 'tools/index.html'], ['glossary', 'Glossary', 'glossary.html']
    ] }
  ];
  const KURZ = MENUE[0].punkte.map(p => [p[0], p[1]]);
  const aktiv = document.body.dataset.aktiv || '';
  const url = s => PFAD + s;
  const cur = k => k === aktiv ? ' aria-current="page"' : '';
  const flach = Object.fromEntries(MENUE.flatMap(g => g.punkte).map(p => [p[0], p[2]]));

  const kopf = document.createElement('header');
  kopf.className = 'kopf';
  kopf.innerHTML =
    '<div class="kopf-innen"><a class="logo" href="' + url('kurs.html') + '">AI Course</a>' +
    '<nav class="hauptnav" aria-label="Main menu">' + KURZ.map(k => '<a href="' + url(flach[k[0]]) + '"' + cur(k[0]) + '>' + k[1] + '</a>').join('') + '</nav>' +
    '<button class="thema" type="button" aria-label="Switch to light theme" title="Light/Dark"><svg aria-hidden="true" viewBox="0 0 24 24"><g class="sonne"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g><path class="mond" d="M21 13.2A8.5 8.5 0 1 1 10.8 3a6.8 6.8 0 0 0 10.2 10.2z"/></svg></button>' +
    '<button class="burger" type="button" aria-expanded="false" aria-controls="menue" aria-label="Open menu"><span></span></button></div>';
  // Das Menü liegt neben der Kopfzeile, nicht darin: backdrop-filter würde sonst die Bezugsfläche von position:fixed ändern.
  const panel = document.createElement('nav');
  panel.className = 'menue'; panel.id = 'menue'; panel.setAttribute('aria-label', 'Menu');
  panel.innerHTML =
    MENUE.map(g => (g.gruppe ? '<h2>' + g.gruppe + '</h2>' : '') + g.punkte.map(p => '<a href="' + url(p[2]) + '"' + cur(p[0]) + '>' + p[1] + '</a>').join('')).join('');
  document.body.insertBefore(panel, document.body.firstChild);
  document.body.insertBefore(kopf, panel);

  const skip = document.createElement('a');
  skip.className = 'zum-inhalt'; skip.href = '#inhalt'; skip.textContent = 'Skip to content';
  document.body.insertBefore(skip, document.body.firstChild);
  const haupt = document.querySelector('main'); if (haupt && !haupt.id) haupt.id = 'inhalt';
  if (haupt) skip.addEventListener('click', e => { e.preventDefault(); haupt.tabIndex = -1; haupt.focus(); haupt.scrollIntoView(); });

  const fuss = document.createElement('footer');
  fuss.className = 'fuss';
  fuss.innerHTML = '<div class="seite"><span>© Domvs Avrea O.P.N GmbH</span><a href="' + url('impressum.html') + '">Legal notice</a><a href="' + url('datenschutz.html') + '">Privacy</a><a href="' + url('agb.html') + '">Terms</a></div>';
  document.body.appendChild(fuss);

  // Hell/Dunkel: data-theme steht auf <html> (theme.js setzt es früh), Wahl in localStorage "kk-theme"
  const themaKnopf = kopf.querySelector('.thema'), root = document.documentElement;
  const metaTheme = document.querySelector('meta[name=theme-color]');
  function themaAnzeige() {
    const hell = root.getAttribute('data-theme') === 'light';
    themaKnopf.setAttribute('aria-label', hell ? 'Switch to dark theme' : 'Switch to light theme');
    themaKnopf.setAttribute('aria-pressed', hell ? 'true' : 'false');
    if (metaTheme) metaTheme.setAttribute('content', hell ? '#ffffff' : '#0a121c');
  }
  if (!root.getAttribute('data-theme')) root.setAttribute('data-theme', 'dark');
  themaAnzeige();
  themaKnopf.addEventListener('click', () => {
    const neu = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', neu);
    try { localStorage.setItem('kk-theme', neu); } catch (e) {}
    themaAnzeige();
  });

  const knopf = kopf.querySelector('.burger'), menue = panel;
  let letzterFokus = null;
  function setze(offen) {
    knopf.setAttribute('aria-expanded', offen);
    knopf.setAttribute('aria-label', offen ? 'Close menu' : 'Open menu');
    menue.classList.toggle('offen', offen);
    document.body.classList.toggle('menue-offen', offen);
    // Unsichtbares Menü darf nicht per Tab erreichbar sein
    menue.querySelectorAll('a').forEach(a => a.tabIndex = offen ? 0 : -1);
    if (offen) { letzterFokus = document.activeElement; menue.querySelector('a').focus(); }
    else if (letzterFokus) { knopf.focus(); letzterFokus = null; }
  }
  setze(false);
  const ki = document.createElement('script'); ki.src = url('ki/ki.js'); document.head.appendChild(ki);
  knopf.addEventListener('click', () => setze(knopf.getAttribute('aria-expanded') !== 'true'));
  menue.addEventListener('click', e => { if (e.target.closest('a')) setze(false); });
  document.addEventListener('keydown', e => {
    if (!menue.classList.contains('offen')) return;
    if (e.key === 'Escape') { setze(false); return; }
    if (e.key === 'Tab') {   // Fokus im Menü halten
      const el = [knopf, ...menue.querySelectorAll('a')], i = el.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); el[el.length - 1].focus(); }
      else if (!e.shiftKey && i === el.length - 1) { e.preventDefault(); el[0].focus(); }
    }
  });
  matchMedia('(min-width:1380px)').addEventListener('change', e => { if (e.matches && menue.classList.contains('offen')) setze(false); });
})();

/* AI chat widget (icon, compact panel, fullscreen work mode). Switched off by CONFIG.enabled in ai-chat.js. */
(function () {
  'use strict';
  const base = document.currentScript ? document.currentScript.src.replace(/[^/]*$/, '') : '';
  if (!base || window.__aiChatLoader) return;
  window.__aiChatLoader = true;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'ai-chat.css'; document.head.append(css);
  const script = (src, next) => { const s = document.createElement('script'); s.src = src; s.async = false; if (next) s.onload = next; document.head.append(s); };
  const widget = () => script(base + 'ai-chat.js');
  const go = () => { if (window.KI_CORE || document.querySelector('script[src*="ki/ki.js"]')) widget(); else script(base + 'ki/ki.js', widget); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
