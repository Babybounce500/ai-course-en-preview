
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
  document.querySelectorAll("[data-cfg-liste]").forEach(function (ul) {
    var liste = wertAus(ul.getAttribute("data-cfg-liste"));
    if (!Array.isArray(liste) || !liste.length) return;
    ul.innerHTML = "";
    liste.forEach(function (punkt) {
      var li = document.createElement("li");
      li.textContent = punkt;
      ul.appendChild(li);
    });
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

  function mit(ziel) {
    var s = weitergabe.toString();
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

  
  var datumFormat = { weekday: "long", day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" };
  var start = istGefuellt(cfg.startDatum) ? new Date(cfg.startDatum) : null;
  var startGueltig = start && !isNaN(start.getTime());

  document.querySelectorAll("[data-start]").forEach(function (el) {
    el.textContent = startGueltig
      ? start.toLocaleString("en-US", datumFormat) + " "
      : "[Startdatum in config.js eintragen]";
  });

  var countdown = document.getElementById("countdown");
  if (countdown) {
    if (startGueltig) {
      var aktualisiere = function () {
        var diff = start.getTime() - Date.now();
        if (diff <= 0) {
          countdown.textContent = "The launch is here.";
          return false;
        }
        var tage = Math.floor(diff / 86400000);
        var std = Math.floor((diff % 86400000) / 3600000);
        var min = Math.floor((diff % 3600000) / 60000);
        countdown.textContent = "Time left: " + tage + " days, " + std + " hr and " + min + " min";
        return true;
      };
      if (aktualisiere()) {
        var timer = window.setInterval(function () {
          if (!aktualisiere()) window.clearInterval(timer);
        }, 30000);
      }
    } else {
      countdown.hidden = true;
    }
  }

  var frist = istGefuellt(cfg.fristEnde) ? new Date(cfg.fristEnde) : null;
  var fristEl = document.getElementById("frist");
  if (fristEl) {
    if (frist && !isNaN(frist.getTime())) {
      fristEl.querySelector("[data-frist]").textContent = frist.toLocaleString("en-US", datumFormat) + " ";
    } else {
      fristEl.hidden = true;
    }
  }

  
  var zahlungHinweis = document.getElementById("zahlung-hinweis");
  document.querySelectorAll("a[data-zahlung]").forEach(function (a) {
    if (istGefuellt(cfg.zahlungslink)) {
      a.setAttribute("href", cfg.zahlungslink);
      return;
    }
    a.setAttribute("href", "#zahlung-hinweis");
    a.addEventListener("click", function (e) {
      e.preventDefault();
      if (zahlungHinweis) {
        zahlungHinweis.textContent = "[To be reviewed by counsel]";
        zahlungHinweis.focus();
      }
    });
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
})();
