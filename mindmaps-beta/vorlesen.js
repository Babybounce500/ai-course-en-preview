
(function (global) {
  'use strict';
  const synth = global.speechSynthesis;
  const verfuegbar = !!(synth && global.SpeechSynthesisUtterance);
  
  const MAENNLICH = /guy|davis|andrew|brian|christopher|eric|david|mark|daniel|ryan|\bmale\b/i;
  let lauf = 0, aktuell = null;

  function stimme() {
    if (!verfuegbar) return null;
    const de = synth.getVoices().filter(v => /^en([-_]|$)/i.test(v.lang));
    const punkte = v => (MAENNLICH.test(v.name) && !/female/i.test(v.name) ? 8 : 0)
      + (/natural|neural|premium|enhanced/i.test(v.name) ? 4 : 0) + (/en[-_]US/i.test(v.lang) ? 2 : 0);
    return de.sort((a, b) => punkte(b) - punkte(a))[0] || null;
  }

  function saeubern(text) {
    return String(text == null ? '' : text)
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/https?:\/\/\S+/g, 'link')
      .replace(/<[^>]*>/g, ' ')
      .replace(/C#/g, 'C sharp')
      .replace(/\s*(→|->|=>|⇒)\s*/g, ' to ')
      .replace(/\s*&\s*/g, ' and ')
      .replace(/\s+=\s+/g, ' equals ')
      .replace(/(\p{L})\/(\p{L})/gu, '$1 $2')
      .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, ' ')
      .replace(/[*_`~#|^\\{}\[\]<>•·▪►▶✓✔✗✘"„“”«»]/g, ' ')
      .replace(/\s+[-–—]\s+/g, ', ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  const satz = t => { t = saeubern(t); return !t ? '' : /[.!?:]$/.test(t) ? t : t + '.'; };

  function schlossTexte(titel, raeume) {
    const ORTE = ['In the chest', 'On the scroll', 'On the key'];
    return raeume.map((r, i) => [
      i === 0 ? satz('Welcome to your memory palace: ' + titel) : '',
      satz('Room ' + (i + 1) + ': ' + r.t),
      r.m ? satz('Picture this: ' + r.m) : '',
      ...(r.p || []).map((p, k) => satz(ORTE[k % 3] + ': ' + p)),
      i === raeume.length - 1 && i > 0 ? 'Now walk the path backwards once, without looking.' : ''
    ].filter(Boolean).join('\n'));
  }

  function stopp() {
    lauf++;
    aktuell = null;
    if (verfuegbar) synth.cancel();
  }

  function sprich(text, fertig, fehler) {
    stopp();
    if (!verfuegbar) { if (fehler) fehler(); return; }
    const meiner = lauf;
    
    const teile = String(text).split(/\n|(?<=[.!?])\s+(?=\p{Lu})/u).map(saeubern).filter(Boolean);
    const weiter = i => {
      if (meiner !== lauf) return;
      if (i >= teile.length) { if (fertig) fertig(); return; }
      const u = new global.SpeechSynthesisUtterance(teile[i]);
      const v = stimme();
      if (v) u.voice = v;
      u.lang = v ? v.lang : 'en-US';
      u.rate = global.Vorlesen.tempo;
      u.onend = () => weiter(i + 1);
      u.onerror = () => { if (meiner === lauf && fehler) fehler(); };
      aktuell = u;           
      synth.speak(u);
    };
    weiter(0);
  }

  if (verfuegbar) { synth.getVoices(); global.addEventListener('pagehide', stopp); }
  global.Vorlesen = { tempo: 1.5, verfuegbar, stimme, saeubern, schlossTexte, sprich, stopp };
})(typeof window !== 'undefined' ? window : globalThis);
