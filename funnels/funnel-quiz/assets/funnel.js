
(function () {
  "use strict";

  var cfg = window.FUNNEL || {};
  var PLATZHALTER = /^\[.*\]$/; 

  function istGefuellt(wert) {
    return typeof wert === "string" && wert.trim() !== "" && !PLATZHALTER.test(wert.trim());
  }

  function wertAus(pfad) {
    return pfad.split(".").reduce(function (o, k) { return o == null ? undefined : o[k]; }, cfg);
  }

  
  document.querySelectorAll("[data-cfg]").forEach(function (el) {
    var v = wertAus(el.getAttribute("data-cfg"));
    if (v != null && v !== "") el.textContent = v;
  });
  if (istGefuellt(cfg.farbe)) {
    document.documentElement.style.setProperty("--akzent", cfg.farbe);
    (function (h) { var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h).trim()); if (!m) return; var x = m[1]; if (x.length === 3) x = x.replace(/./g, "$&$&"); var l = [0, 2, 4].map(function (i) { var c = parseInt(x.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); var L = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; document.documentElement.style.setProperty("--akzent-text", (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.0585) ? "#ffffff" : "#111111"); })(cfg.farbe);
  }

  
  var body = document.body;
  var schritt = parseInt(body.getAttribute("data-step"), 10) || 1;
  var schritte = parseInt(body.getAttribute("data-steps"), 10) || 1;
  document.querySelectorAll("[data-schritt]").forEach(function (el) { el.textContent = schritt; });
  document.querySelectorAll("[data-schritte]").forEach(function (el) { el.textContent = schritte; });
  document.querySelectorAll("[data-fortschritt]").forEach(function (el) {
    el.style.width = (schritt / schritte * 100) + "%";
  });
  var kopfBalken = document.querySelector('[role="progressbar"]');
  if (kopfBalken) {
    kopfBalken.setAttribute("aria-valuemax", schritte);
    kopfBalken.setAttribute("aria-valuenow", schritt);
  }

  
  var eigene = new URLSearchParams(window.location.search);
  var weitergabe = new URLSearchParams();
  eigene.forEach(function (v, k) {
    if (/^utm_/.test(k) || k === "vorname") weitergabe.append(k, v);
  });

  
  function mit(ziel, extra) {
    var p = new URLSearchParams(weitergabe.toString());
    Object.keys(extra || {}).forEach(function (k) { p.set(k, extra[k]); });
    var s = p.toString();
    return ziel + (s ? "?" + s : "");
  }

  document.querySelectorAll("a[data-next]").forEach(function (a) {
    a.setAttribute("href", mit(a.getAttribute("data-next")));
  });
  var vorname = eigene.get("vorname");
  if (vorname) {
    document.querySelectorAll("[data-vorname]").forEach(function (el) { el.textContent = vorname; });
    document.querySelectorAll('input[name="vorname"]').forEach(function (el) {
      if (!el.value) el.value = vorname;
    });
  }
  document.querySelectorAll("[data-angebot-link]").forEach(function (a) {
    if (istGefuellt(cfg.angebotLink)) a.setAttribute("href", cfg.angebotLink);
  });

  
  function pruefe(feld) {
    var v = feld.type === "checkbox" ? feld.checked : feld.value.trim();
    var msg = "";
    if (feld.required && !v) {
      msg = feld.getAttribute("data-fehler-leer") || "Please fill in this field.";
    } else if (feld.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
      msg = "Please enter a valid email address, e.g. name@example.com.";
    }
    var meldung = document.getElementById("fehler-" + feld.id);
    if (meldung) meldung.textContent = msg;
    feld.setAttribute("aria-invalid", msg ? "true" : "false");
    return !msg;
  }

  document.querySelectorAll("form[data-next]").forEach(function (form) {
    var felder = Array.prototype.slice.call(form.querySelectorAll("input")).filter(function (f) {
      return f.type !== "hidden" && f.type !== "submit";
    });
    felder.forEach(function (f) {
      f.addEventListener("blur", function () { pruefe(f); });
      f.addEventListener("input", function () { if (f.getAttribute("aria-invalid") === "true") pruefe(f); });
      f.addEventListener("change", function () { if (f.getAttribute("aria-invalid") === "true") pruefe(f); });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = true, erster = null;
      felder.forEach(function (f) {
        if (!pruefe(f)) { ok = false; if (!erster) erster = f; }
      });
      if (!ok) { erster.focus(); return; }
      
      var action = form.getAttribute("action");
      if (action && action !== "#") {
        
        if (form.dataset.gesendet) return;
        form.dataset.gesendet = "1";
        var sendeKnopf = form.querySelector('[type="submit"], button:not([type])');
        if (sendeKnopf) sendeKnopf.disabled = true;
        window.addEventListener("pageshow", function (ev) {
          if (ev.persisted) { delete form.dataset.gesendet; if (sendeKnopf) sendeKnopf.disabled = false; }
        });
        HTMLFormElement.prototype.submit.call(form);
        return;
      }
      
      window.location.href = mit(form.getAttribute("data-next"));
    });
  });

  
  var quizBox = document.getElementById("quiz");
  if (quizBox && cfg.quiz && cfg.quiz.fragen && cfg.quiz.fragen.length) {
    var fragen = cfg.quiz.fragen;
    var antworten = [];
    var index = 0;
    var legende = document.getElementById("quiz-frage");
    var optionen = document.getElementById("quiz-optionen");
    var zaehler = document.getElementById("quiz-zaehler");
    var balken = document.getElementById("quiz-balken");
    var weiter = document.getElementById("quiz-weiter");
    var zurueck = document.getElementById("quiz-zurueck");
    var quizFehler = document.getElementById("quiz-fehler");

    function zeigeFrage() {
      var f = fragen[index];
      zaehler.textContent = "Question " + (index + 1) + " of " + fragen.length;
      balken.style.width = (index / fragen.length * 100) + "%";
      legende.textContent = f.frage;
      optionen.innerHTML = "";
      f.antworten.forEach(function (a, i) {
        var id = "antwort-" + index + "-" + i;
        var zeile = document.createElement("div");
        zeile.className = "option";
        var radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "frage";
        radio.id = id;
        radio.value = i;
        if (antworten[index] === i) radio.checked = true;
        var label = document.createElement("label");
        label.htmlFor = id;
        label.textContent = a.text;
        zeile.appendChild(radio);
        zeile.appendChild(label);
        optionen.appendChild(zeile);
      });
      zurueck.hidden = index === 0;
      weiter.textContent = index === fragen.length - 1 ? "Show result" : "Next";
      quizFehler.textContent = "";
      legende.focus();
    }

    function auswerten() {
      var punkte = {};
      antworten.forEach(function (i, q) {
        var antwort = fragen[q].antworten[i];
        Object.keys(antwort.punkte || {}).forEach(function (typ) {
          punkte[typ] = (punkte[typ] || 0) + antwort.punkte[typ];
        });
      });
      var bester = null, max = -1;
      Object.keys(cfg.ergebnisse || {}).forEach(function (typ) {
        var p = punkte[typ] || 0;
        if (p > max) { max = p; bester = typ; }
      });
      window.location.href = mit("03-ergebnis.html", { typ: bester });
    }

    weiter.addEventListener("click", function () {
      var gewaehlt = quizBox.querySelector('input[name="frage"]:checked');
      if (!gewaehlt) {
        quizFehler.textContent = "Please choose an answer to continue.";
        var erste = optionen.querySelector("input");
        if (erste) erste.focus();
        return;
      }
      antworten[index] = parseInt(gewaehlt.value, 10);
      if (index < fragen.length - 1) {
        index++;
        zeigeFrage();
      } else {
        auswerten();
      }
    });

    zurueck.addEventListener("click", function () {
      if (index > 0) { index--; zeigeFrage(); }
    });

    zeigeFrage();
  }

  
  var ergebnisBox = document.getElementById("ergebnis");
  if (ergebnisBox && cfg.ergebnisse) {
    var typ = eigene.get("typ");
    var erg = cfg.ergebnisse[typ] || cfg.ergebnisse[Object.keys(cfg.ergebnisse)[0]];
    document.querySelectorAll("[data-e]").forEach(function (el) {
      var k = el.getAttribute("data-e");
      if (erg[k]) el.textContent = erg[k];
    });
  }
})();
