
(function () {
  'use strict';

  var CFG = window.FUNNEL || {};
  var SCHRITTE = ['01-anmeldung.html', '02-willkommen.html', '03-tag1.html', '04-tag2.html', '05-tag3.html', '06-abschluss.html'];
  var SPEICHER = 'funnel-challenge-fortschritt'; 
  var WEITERGABE = ['vorname'];                  

  var datei = location.pathname.split('/').pop() || SCHRITTE[0];
  var idx = SCHRITTE.indexOf(datei);
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  
  function fuelleConfig() {
    document.querySelectorAll('[data-cfg]').forEach(function (el) {
      var wert = CFG[el.getAttribute('data-cfg')];
      if (wert) el.textContent = wert;
    });
    document.querySelectorAll('[data-cfg-href]').forEach(function (el) {
      var wert = CFG[el.getAttribute('data-cfg-href')];
      if (wert && wert.charAt(0) !== '[') el.setAttribute('href', wert);
    });
    if (CFG.farbe) document.documentElement.style.setProperty('--akzent', CFG.farbe);
    if (CFG.farbe) (function (h) { var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h).trim()); if (!m) return; var x = m[1]; if (x.length === 3) x = x.replace(/./g, "$&$&"); var l = [0, 2, 4].map(function (i) { var c = parseInt(x.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); var L = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; document.documentElement.style.setProperty("--akzent-text", (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.0585) ? "#ffffff" : "#111111"); })(CFG.farbe);
    document.querySelectorAll('[data-jahr]').forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });
  }

  
  function zeigeFortschritt() {
    if (idx < 0) return;
    var n = SCHRITTE.length, x = idx + 1;
    document.querySelectorAll('[data-fortschritt]').forEach(function (el) {
      el.innerHTML = '<span class="fortschritt-text">Step ' + x + ' of ' + n + '</span>' +
        '<div class="balken" role="progressbar" aria-label="Fortschritt" aria-valuemin="1" aria-valuemax="' + n +
        '" aria-valuenow="' + x + '"><span style="width:' + Math.round(x / n * 100) + '%"></span></div>';
    });
  }

  
  function parameter() {
    var eingang = new URLSearchParams(location.search), aus = new URLSearchParams();
    eingang.forEach(function (wert, schluessel) {
      if (schluessel.indexOf('utm_') === 0 || WEITERGABE.indexOf(schluessel) !== -1) aus.set(schluessel, wert);
    });
    return aus;
  }
  function mitParametern(url, zusatz) {
    var p = parameter();
    if (zusatz) Object.keys(zusatz).forEach(function (k) { if (zusatz[k]) p.set(k, zusatz[k]); });
    var s = p.toString();
    return s ? url + (url.indexOf('?') === -1 ? '?' : '&') + s : url;
  }
  function linkMitParametern(url, zusatz) {
    var teile = url.split('#');
    var basis = mitParametern(teile[0], zusatz);
    return teile.length > 1 ? basis + '#' + teile[1] : basis;
  }
  function weitergabeLinks() {
    document.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (/^[^:#?]+\.html(#.*)?$/.test(href)) a.setAttribute('href', linkMitParametern(href));
    });
  }

  
  function pruefe(feld) {
    var gruppe = feld.type === 'radio'
      ? document.querySelectorAll('input[type=radio][name="' + feld.name + '"]')
      : [feld];
    var pflicht = Array.prototype.some.call(gruppe, function (f) { return f.hasAttribute('required'); });
    var msg = '', wert;
    if (feld.type === 'radio') {
      var gewaehlt = Array.prototype.some.call(gruppe, function (r) { return r.checked; });
      if (pflicht && !gewaehlt) msg = feld.getAttribute('data-msg') || 'Please choose an answer.';
    } else if (feld.type === 'checkbox') {
      if (pflicht && !feld.checked) msg = feld.getAttribute('data-msg') || 'Please confirm this field.';
    } else {
      wert = feld.value.trim();
      if (pflicht && wert === '') msg = feld.getAttribute('data-msg') || 'Please fill in this field.';
      else if (feld.type === 'email' && wert !== '' && !EMAIL.test(wert)) {
        msg = 'Please enter a valid email address, e.g. name@example.com.';
      }
    }
    var box = document.getElementById((feld.type === 'radio' ? feld.name : feld.id) + '-fehler');
    Array.prototype.forEach.call(gruppe, function (f) { f.setAttribute('aria-invalid', msg ? 'true' : 'false'); });
    if (box) box.textContent = msg;
    return msg === '';
  }

  function initFormulare() {
    document.querySelectorAll('form[data-form]').forEach(function (form) {
      var felder = form.querySelectorAll('input:not([type=submit]), select, textarea');
      var versucht = false;
      var status = form.querySelector('[data-status]');
      felder.forEach(function (f) {
        var ereignis = (f.type === 'radio' || f.type === 'checkbox' || f.tagName === 'SELECT') ? 'change' : 'input';
        f.addEventListener(ereignis, function () { if (versucht) pruefe(f); });
        f.addEventListener('blur', function () { if (versucht) pruefe(f); });
      });
      form.addEventListener('submit', function (e) {
        versucht = true;
        var erstes = null, alleOk = true, geprueft = {};
        felder.forEach(function (f) {
          var schluessel = f.type === 'radio' ? f.name : f.id;
          if (geprueft[schluessel]) return;
          geprueft[schluessel] = true;
          if (!pruefe(f)) { alleOk = false; if (!erstes) erstes = f; }
        });
        if (!alleOk) {
          e.preventDefault();
          if (status) status.textContent = 'Please check the highlighted fields.';
          erstes.focus();
          return;
        }
        var action = form.getAttribute('action');
        if (action && action !== '#') return; 
        e.preventDefault();
        var vorname = form.querySelector('[name=vorname]');
        var ziel = form.getAttribute('data-next');
        if (ziel) {
          if (status) status.textContent = 'One moment, please …';
          window.location.href = linkMitParametern(ziel, vorname ? { vorname: vorname.value.trim() } : null);
        } else if (status) {
          status.textContent = 'Demo: this form sends nothing.';
        }
      });
    });
  }

  
  function lese() {
    try { return JSON.parse(localStorage.getItem(SPEICHER)) || {}; } catch (err) { return {}; }
  }
  function schreibe(obj) {
    try { localStorage.setItem(SPEICHER, JSON.stringify(obj)); } catch (err) {  }
  }
  function zeigeZaehler() {
    var s = lese(), n = 0, gesamt = CFG.anzahlTage || 3;
    Object.keys(s).forEach(function (k) { if (s[k]) n++; });
    document.querySelectorAll('[data-zaehler]').forEach(function (el) {
      el.textContent = Math.min(n, gesamt) + ' of ' + gesamt + ' tasks done';
    });
  }
  function initAufgaben() {
    var stand = lese();
    document.querySelectorAll('input[data-aufgabe]').forEach(function (cb) {
      var id = cb.getAttribute('data-aufgabe');
      cb.checked = !!stand[id];
      cb.addEventListener('change', function () {
        var s = lese();
        s[id] = cb.checked;
        schreibe(s);
        zeigeZaehler();
      });
    });
    zeigeZaehler();
  }

  
  function initCountdown() {
    document.querySelectorAll('[data-countdown]').forEach(function (el) {
      var ende = CFG.frist ? new Date(CFG.frist + 'T23:59:59') : null;
      if (!ende || isNaN(ende) || ende <= new Date()) { el.remove(); return; }
      var tage = Math.ceil((ende - new Date()) / 86400000);
      var t = CFG.frist.split('-');
      el.textContent = 'Registration closes: ' + t[2] + '.' + t[1] + '.' + t[0] +
        ' ( ' + tage + (tage === 1 ? ' day left' : ' days left') + ')';
    });
  }

  function start() {
    fuelleConfig();
    zeigeFortschritt();
    var v = parameter().get('vorname');
    document.querySelectorAll('[data-vorname]').forEach(function (el) {
      el.textContent = v ? v : (el.getAttribute('data-fallback') || '');
    });
    weitergabeLinks();
    initFormulare();
    initAufgaben();
    initCountdown();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
