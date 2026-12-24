
(function () {
  "use strict";

  var cfg = window.FUNNEL || {};
  var KEEP = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "vorname", "angebot", "qualifiziert", "zusatz"];

  
  function fuelleConfig() {
    if (cfg.farbe) document.documentElement.style.setProperty("--akzent", cfg.farbe);
    if (cfg.farbe) (function (h) { var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h).trim()); if (!m) return; var x = m[1]; if (x.length === 3) x = x.replace(/./g, "$&$&"); var l = [0, 2, 4].map(function (i) { var c = parseInt(x.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); var L = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; document.documentElement.style.setProperty("--akzent-text", (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.0585) ? "#ffffff" : "#111111"); })(cfg.farbe);

    document.querySelectorAll("[data-cfg]").forEach(function (el) {
      var v = cfg[el.getAttribute("data-cfg")];
      if (v) el.textContent = v;
    });
    document.querySelectorAll("[data-cfg-href]").forEach(function (el) {
      var v = cfg[el.getAttribute("data-cfg-href")];
      if (v) el.setAttribute("href", v);
    });
    document.querySelectorAll("[data-cfg-mail]").forEach(function (el) {
      var v = cfg[el.getAttribute("data-cfg-mail")];
      if (v && v.charAt(0) !== "[" && v.indexOf("@") > -1) { el.setAttribute("href", "mailto:" + v); el.textContent = v; }
    });
    document.querySelectorAll("[data-hide-empty]").forEach(function (el) {
      if (!cfg[el.getAttribute("data-hide-empty")]) el.hidden = true;
    });
  }

  
  function keepParams(extra) {
    var src = new URLSearchParams(location.search);
    var out = new URLSearchParams();
    KEEP.forEach(function (k) { if (src.has(k)) out.set(k, src.get(k)); });
    if (extra) Object.keys(extra).forEach(function (k) { if (extra[k]) out.set(k, extra[k]); });
    return out;
  }

  function withParams(url, extra) {
    var s = keepParams(extra).toString();
    if (!s) return url;
    return url + (url.indexOf("?") > -1 ? "&" : "?") + s;
  }

  
  function fortschritt() {
    var total = parseInt(document.body.getAttribute("data-total"), 10) || 1;
    var step = parseInt((location.pathname.split("/").pop() || "").split("-")[0], 10);
    if (isNaN(step)) step = 1;
    var label = document.querySelector("[data-step-label]");
    if (label) label.textContent = "Step " + step + " of " + total;
    var bar = document.querySelector("[data-step-bar]");
    if (bar) bar.style.width = Math.round((step / total) * 100) + "%";
  }

  
  function vorname() {
    var v = new URLSearchParams(location.search).get("vorname");
    if (!v) return;
    document.querySelectorAll("[data-vorname]").forEach(function (el) {
      el.textContent = v.slice(0, 40);
    });
  }

  
  function weiterLinks() {
    document.querySelectorAll("a[data-weiter]").forEach(function (a) {
      a.setAttribute("href", withParams(a.getAttribute("href")));
    });
  }

  
  function pruefe(f) {
    var istRadio = f.type === "radio";
    var istCheck = f.type === "checkbox";
    var val = istCheck ? f.checked
      : istRadio ? !!(f.form && f.form.querySelector('input[name="' + f.name + '"]:checked'))
      : f.value.trim();
    var msg = "";
    if (f.required && !val) {
      msg = f.getAttribute("data-fehler") || "Please fill in this field.";
    } else if (f.type === "email" && val && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) {
      msg = "Please enter a valid email address, e.g. name@example.com.";
    }
    var id = f.getAttribute("data-fehler-id") || f.id || f.name;
    var out = document.getElementById(id + "-fehler");
    if (istRadio && f.form) {
      f.form.querySelectorAll('input[name="' + f.name + '"]').forEach(function (r) {
        r.setAttribute("aria-invalid", msg ? "true" : "false");
      });
    } else {
      f.setAttribute("aria-invalid", msg ? "true" : "false");
    }
    if (out) out.textContent = msg;
    return !msg;
  }

  
  function fragenBalken(form) {
    var balken = document.querySelector("[data-fragen-balken]");
    if (!balken) return;
    var gruppen = {};
    form.querySelectorAll("input[required]").forEach(function (f) {
      gruppen[f.type === "radio" ? f.name : f.id] = true;
    });
    var gesamt = Object.keys(gruppen).length;
    function stand() {
      var fertig = 0;
      Object.keys(gruppen).forEach(function (k) {
        var sel = form.querySelector('input[name="' + k + '"]:checked, input[id="' + k + '"]');
        if (sel && (sel.type !== "checkbox" || sel.checked)) fertig++;
      });
      var fill = balken.querySelector("span");
      if (fill) fill.style.width = Math.round((fertig / gesamt) * 100) + "%";
      var text = document.querySelector("[data-fragen-text]");
      if (text) text.textContent = fertig + " of " + gesamt + " questions answered";
    }
    form.addEventListener("change", stand);
    stand();
  }

  
  function formulare() {
    document.querySelectorAll("form[data-next]").forEach(function (form) {
      var felder = form.querySelectorAll("input[required]");
      felder.forEach(function (f) {
        var ereignis = f.type === "radio" || f.type === "checkbox" ? "change" : "blur";
        f.addEventListener(ereignis, function () { pruefe(f); });
        f.addEventListener("input", function () {
          if (f.getAttribute("aria-invalid") === "true") pruefe(f);
        });
      });
      fragenBalken(form);

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var erster = null;
        felder.forEach(function (f) {
          if (!pruefe(f) && !erster) erster = f;
        });
        if (erster) { erster.focus(); return; }
        
        var action = form.getAttribute("action");
        if (action && action !== "#") {
          
          if (form.dataset.gesendet) return;
          
          try { sessionStorage.setItem("qualifiziert", form.querySelector("input[data-ausschluss]:checked") ? "nein" : "ja"); } catch (err) {  }
          form.dataset.gesendet = "1";
          var sendeKnopf = form.querySelector('[type="submit"], button:not([type])');
          if (sendeKnopf) sendeKnopf.disabled = true;
          window.addEventListener("pageshow", function (ev) {
            if (ev.persisted) { delete form.dataset.gesendet; if (sendeKnopf) sendeKnopf.disabled = false; }
          });
          HTMLFormElement.prototype.submit.call(form);
          return;
        }

        var extra = {};
        var v = form.querySelector('input[name="vorname"]');
        if (v) extra.vorname = v.value.trim();
        if (form.hasAttribute("data-quali")) {
          
          extra.qualifiziert = form.querySelector("input[data-ausschluss]:checked") ? "nein" : "ja";
        }
        location.href = withParams(form.getAttribute("data-next"), extra);
      });
    });
  }

  
  function zahlung() {
    function hinweis(show) {
      var h = document.querySelector("[data-zahlung-hinweis]");
      if (h) h.hidden = !show;
    }
    document.querySelectorAll("a[data-zahlung]").forEach(function (a) {
      var url = cfg[a.getAttribute("data-zahlung")] || "";
      if (/^https:\/\//.test(url)) {
        a.setAttribute("href", url);
        return;
      }
      a.setAttribute("aria-disabled", "true");
      a.addEventListener("click", function (e) { e.preventDefault(); hinweis(true); });
    });
    document.querySelectorAll("form[data-zahlung]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var ok = true, erster = null;
        form.querySelectorAll("input[required]").forEach(function (f) {
          if (!pruefe(f)) { ok = false; if (!erster) erster = f; }
        });
        if (!ok) { erster.focus(); return; }
        var url = cfg[form.getAttribute("data-zahlung")] || "";
        if (/^https:\/\//.test(url)) location.href = url;
        else hinweis(true);
      });
    });
  }

  
  
  function bedingt() {
    var src = new URLSearchParams(location.search);
    
    if (!src.has("qualifiziert")) {
      try { var q = sessionStorage.getItem("qualifiziert"); if (q === "ja" || q === "nein") src.set("qualifiziert", q); } catch (err) {  }
    }
    document.querySelectorAll("[data-zeige-wenn]").forEach(function (el) {
      var teile = el.getAttribute("data-zeige-wenn").split("=");
      el.hidden = src.get(teile[0]) !== teile[1];
    });
    document.querySelectorAll("[data-zeige-ohne]").forEach(function (el) {
      el.hidden = src.has(el.getAttribute("data-zeige-ohne"));
    });
  }

  
  function countdown() {
    document.querySelectorAll("[data-countdown]").forEach(function (el) {
      var roh = cfg[el.getAttribute("data-countdown-key") || "fristEnde"];
      var ziel = roh ? new Date(roh) : null;
      if (!ziel || isNaN(ziel)) { el.hidden = true; return; }
      function tick() {
        var diff = ziel - new Date();
        if (diff <= 0) {
          el.textContent = el.getAttribute("data-abgelaufen") || "This date has passed.";
          return;
        }
        var t = Math.floor(diff / 1000);
        var d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60);
        el.textContent = d + " days, " + h + " hr, " + m + " min";
      }
      tick();
      setInterval(tick, 30000);
    });
  }

  
  function ics() {
    var btn = document.querySelector("[data-ics]");
    if (!btn) return;
    var start = new Date(cfg.terminStart || "");
    if (!cfg.terminStart || isNaN(start)) {
      btn.disabled = true;
      var h = document.querySelector("[data-ics-hinweis]");
      if (h) h.hidden = false;
      return;
    }
    function esc(s) {
      return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
    }
    function f(d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
    btn.addEventListener("click", function () {
      var ende = new Date(start.getTime() + (cfg.terminDauerMin || 60) * 60000);
      var zeilen = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Funnel template//EN",
        "BEGIN:VEVENT", "UID:" + Date.now() + "@funnel-vorlage",
        "DTSTAMP:" + f(new Date()), "DTSTART:" + f(start), "DTEND:" + f(ende),
        "SUMMARY:" + esc(cfg.terminTitel || cfg.produktname || "Live session"),
        "DESCRIPTION:" + esc(cfg.terminBeschreibung || ""),
        "END:VEVENT", "END:VCALENDAR"
      ];
      var blob = new Blob([zeilen.join("\r\n")], { type: "text/calendar;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "termin.ics";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }

  function start() {
    fuelleConfig();
    fortschritt();
    vorname();
    weiterLinks();
    bedingt();
    formulare();
    zahlung();
    countdown();
    ics();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
