/* image-pipeline.js - Bildvorschlaege aus offenen Quellen (Openverse, Wikimedia Commons).
   API:
     ImagePipeline.search(query, {limit}) -> Promise<[{url, thumb, title, author, license, licenseUrl, source, sourceUrl}]>
     ImagePipeline.attributionText(item)  -> string (Titel, Urheber, Lizenz, Link)
   Regeln: nur https-URLs, nur kommerziell nutzbare Lizenzen (CC0, PDM, CC BY, CC BY-SA; NC/ND werden ausgeschlossen),
   keine Schluessel, keine KI-Aufrufe. Fremdtexte werden nur als Text geliefert (nie als HTML). */
(function (w) {
  'use strict';

  var OV_LICENSES = { 'cc0': true, 'pdm': true, 'by': true, 'by-sa': true };
  var IMG_EXT = /\.(jpe?g|png|webp|gif)(\?|$)/i;
  var MIN_W = 800, MIN_H = 600;

  function clip(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n); }

  function httpsOnly(u) {
    if (typeof u !== 'string' || !u) return '';
    try { var x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; }
  }

  // Wikimedia liefert HTML (Artist-Feld). Nur Text extrahieren; DOMParser fuehrt keine Skripte aus und laedt nichts.
  function stripHtml(s) {
    s = String(s == null ? '' : s);
    if (typeof DOMParser !== 'undefined') {
      try { return clip(new DOMParser().parseFromString(s, 'text/html').body.textContent, 200); } catch (e) { /* fallthrough */ }
    }
    return clip(s.replace(/<[^>]*>/g, ' '), 200);
  }

  function ovLicenseName(lic, ver) {
    var l = String(lic || '').toLowerCase();
    if (l === 'cc0') return 'CC0 1.0';
    if (l === 'pdm') return 'Public Domain Mark 1.0';
    return 'CC ' + l.toUpperCase() + (ver ? ' ' + clip(ver, 10) : '');
  }

  // Wikimedia: "CC BY" und "CC BY-SA" ja, "CC BY-NC", "CC BY-ND", "CC BY-NC-SA" nein.
  function wmLicenseOk(name) {
    var s = String(name || '').trim().toUpperCase();
    if (!s) return false;
    if (/^CC0\b/.test(s)) return true;
    if (/^CC BY(-SA)?( |$)/.test(s)) return true;
    if (/^PUBLIC DOMAIN/.test(s) || /^PDM/.test(s)) return true;
    return false;
  }

  function wmMeta(info, key) {
    var m = info && info.extmetadata && info.extmetadata[key];
    return (m && m.value) ? String(m.value) : '';
  }

  function normLicUrl(u) {
    u = String(u || '');
    if (u.indexOf('//') === 0) u = 'https:' + u;
    return httpsOnly(u);
  }

  async function getJson(url) {
    var r = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!r.ok) return null;
    return r.json();
  }

  async function searchOpenverse(q, limit) {
    var p = new URLSearchParams({ q: q, license_type: 'commercial', mature: 'false', page_size: String(Math.min(limit * 2, 20)) });
    var d = await getJson('https://api.openverse.org/v1/images/?' + p.toString());
    if (!d || !Array.isArray(d.results)) return [];
    return d.results
      .filter(function (x) {
        return OV_LICENSES[String(x.license || '').toLowerCase()] && httpsOnly(x.url) &&
          (x.width || 0) >= MIN_W && (x.height || 0) >= MIN_H;
      })
      .slice(0, limit)
      .map(function (x) {
        return {
          url: httpsOnly(x.url),
          thumb: httpsOnly(x.thumbnail) || httpsOnly(x.url),
          title: clip(x.title, 200) || 'Ohne Titel',
          author: clip(x.creator, 200),
          license: ovLicenseName(x.license, x.license_version),
          licenseUrl: httpsOnly(x.license_url),
          source: 'Openverse',
          sourceUrl: httpsOnly(x.foreign_landing_url)
        };
      });
  }

  async function searchWikimedia(q, limit) {
    var p = new URLSearchParams({
      action: 'query', generator: 'search', gsrsearch: q, gsrnamespace: '6', gsrlimit: String(Math.min(limit * 2, 20)),
      prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '640', format: 'json', origin: '*'
    });
    var d = await getJson('https://commons.wikimedia.org/w/api.php?' + p.toString());
    var pages = Object.keys((d && d.query && d.query.pages) || {}).map(function (k) { return d.query.pages[k]; });
    return pages
      .map(function (pg) { return { info: (pg.imageinfo || [])[0], title: String(pg.title || '') }; })
      .filter(function (x) {
        var i = x.info;
        return i && httpsOnly(i.url) && IMG_EXT.test(i.url) &&
          (i.width || 0) >= MIN_W && (i.height || 0) >= MIN_H &&
          wmLicenseOk(wmMeta(i, 'LicenseShortName'));
      })
      .slice(0, limit)
      .map(function (x) {
        var i = x.info;
        return {
          url: httpsOnly(i.url),
          thumb: httpsOnly(i.thumburl) || httpsOnly(i.url),
          title: clip(x.title.replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, ''), 200) || 'Ohne Titel',
          author: stripHtml(wmMeta(i, 'Artist')),
          license: clip(wmMeta(i, 'LicenseShortName'), 80),
          licenseUrl: normLicUrl(wmMeta(i, 'LicenseUrl')),
          source: 'Wikimedia Commons',
          sourceUrl: httpsOnly(i.descriptionurl)
        };
      });
  }

  async function search(query, opts) {
    var q = clip(query, 120);
    if (!q) return [];
    var limit = Math.max(1, Math.min(12, (opts && opts.limit) || 6));
    var res = await Promise.allSettled([searchOpenverse(q, limit), searchWikimedia(q, limit)]);
    var out = [], seen = {};
    res.forEach(function (r) {
      if (r.status !== 'fulfilled') return;
      r.value.forEach(function (it) {
        if (it.url && !seen[it.url]) { seen[it.url] = true; out.push(it); }
      });
    });
    return out.slice(0, limit * 2);
  }

  function attributionText(item) {
    if (!item) return '';
    var parts = [];
    parts.push('"' + (item.title || 'Bild') + '"');
    parts.push(item.author ? 'Urheber: ' + item.author : 'Urheber unbekannt');
    parts.push('Lizenz: ' + (item.license || 'unbekannt') + (item.licenseUrl ? ' (' + item.licenseUrl + ')' : ''));
    if (item.source) parts.push('Quelle: ' + item.source + (item.sourceUrl ? ' ' + item.sourceUrl : ''));
    return parts.join(' · ');
  }

  w.ImagePipeline = { search: search, attributionText: attributionText, _internal: { wmLicenseOk: wmLicenseOk, stripHtml: stripHtml } };
})(typeof window !== 'undefined' ? window : globalThis);
