/* Früh im <head> laden (vor dem Rendern): setzt data-theme auf <html>.
   Reihenfolge: gespeicherte Wahl (localStorage "kk-theme"), sonst prefers-color-scheme, sonst dunkel. */
(function () {
  var t = null;
  try { t = localStorage.getItem('kk-theme'); } catch (e) {}
  if (t !== 'light' && t !== 'dark') t = (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
})();
