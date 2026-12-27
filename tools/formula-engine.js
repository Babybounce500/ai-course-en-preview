/* formula-engine.js - Formel-Engine fuer Neural Sheets.
 * Eigener Tokenizer, rekursiver Abstieg-Parser und Auswerter. KEIN eval, KEIN new Function.
 * Browser: laedt als <script src="formula-engine.js"></script> -> window.NSFormula
 * Node:    const NS = require('./formula-engine.js')
 * Inhalt: tokenize, parse, evaluate, evalFormula, unparse, collectRefs, shiftFormulaText,
 *         formatText, colToLetters/lettersToCol/toA1/parseA1, Book (Zellen, Abhaengigkeiten,
 *         Neuberechnung, Zirkelbezug, Einfuegen/Loeschen, Sortieren, JSON).
 */
(function (root) {
  'use strict';

  var ERRORS = {
    DIV0: '#DIV/0!', NAME: '#NAME?', VALUE: '#WERT!', REF: '#BEZUG!',
    CIRC: '#ZIRKEL!', NA: '#NV', NUM: '#ZAHL!', SYNTAX: '#FEHLER!'
  };
  var ERROR_LITERALS = ['#DIV/0!', '#NAME?', '#WERT!', '#BEZUG!', '#ZIRKEL!', '#NV', '#ZAHL!'];

  function FErr(code) { this.code = code; }
  FErr.prototype.toString = function () { return this.code; };
  function err(code) { return new FErr(code); }
  function isErr(v) { return v instanceof FErr; }

  function ParseError(message, pos) { this.message = message; this.pos = pos; }
  ParseError.prototype.name = 'ParseError';

  function RangeVal(rows) { this.rows = rows; }

  // ---------- Spalten / Adressen ----------
  function colToLetters(c) {
    var s = '', n = c + 1;
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function lettersToCol(s) {
    var n = 0; s = String(s).toUpperCase();
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n - 1;
  }
  function toA1(c, r, absC, absR) {
    return (absC ? '$' : '') + colToLetters(c) + (absR ? '$' : '') + (r + 1);
  }
  function parseA1(s) {
    var m = /^\s*(\$?)([A-Za-z]{1,3})(\$?)([0-9]+)\s*$/.exec(String(s));
    if (!m) return null;
    var r = parseInt(m[4], 10) - 1;
    if (r < 0) return null;
    return { col: lettersToCol(m[2]), row: r, absC: !!m[1], absR: !!m[3] };
  }

  // ---------- Tokenizer ----------
  var OPS2 = ['<>', '<=', '>='];
  var OPS1 = '+-*/^&=<>%(),;:';
  var REF_RE = /^(\$?)([A-Za-z]{1,3})(\$?)([0-9]+)(?![\p{L}\p{N}_.(!])/u;
  var IDENT_RE = /^[\p{L}_][\p{L}\p{N}_.]*/u;

  function tokenize(src, opts) {
    var dc = !!(opts && opts.decimalComma);
    var toks = [], i = 0, n = src.length;
    while (i < n) {
      var ch = src.charAt(i);
      if (/\s/.test(ch)) { i++; continue; }
      var start = i, m, j, k;
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src.charAt(i + 1)))) {
        j = i;
        while (j < n && /[0-9]/.test(src.charAt(j))) j++;
        if (j < n && (src.charAt(j) === '.' || (dc && src.charAt(j) === ',')) && /[0-9]/.test(src.charAt(j + 1))) {
          j++;
          while (j < n && /[0-9]/.test(src.charAt(j))) j++;
        }
        if (j < n && /^[eE][-+]?[0-9]/.test(src.slice(j, j + 3))) {
          j++;
          if (src.charAt(j) === '-' || src.charAt(j) === '+') j++;
          while (j < n && /[0-9]/.test(src.charAt(j))) j++;
        }
        toks.push({ type: 'num', value: parseFloat(src.slice(i, j).replace(',', '.')), pos: start });
        i = j; continue;
      }
      if (ch === '"') {
        var s = '', closed = false; j = i + 1;
        while (j < n) {
          if (src.charAt(j) === '"') {
            if (src.charAt(j + 1) === '"') { s += '"'; j += 2; continue; }
            closed = true; j++; break;
          }
          s += src.charAt(j); j++;
        }
        if (!closed) throw new ParseError('Text nicht geschlossen', start);
        toks.push({ type: 'str', value: s, pos: start });
        i = j; continue;
      }
      if (ch === '#') {
        var lit = null;
        for (var q = 0; q < ERROR_LITERALS.length; q++) {
          var L = ERROR_LITERALS[q];
          if (src.substr(i, L.length).toUpperCase() === L) { lit = L; break; }
        }
        if (!lit) throw new ParseError('Unbekannter Fehlerwert', start);
        toks.push({ type: 'err', value: lit, pos: start });
        i += lit.length; continue;
      }
      if (ch === "'") {
        var name = ''; j = i + 1; var ok = false;
        while (j < n) {
          if (src.charAt(j) === "'") {
            if (src.charAt(j + 1) === "'") { name += "'"; j += 2; continue; }
            ok = true; j++; break;
          }
          name += src.charAt(j); j++;
        }
        if (!ok || src.charAt(j) !== '!') throw new ParseError('Blattname ungueltig', start);
        toks.push({ type: 'sheet', value: name, pos: start });
        i = j + 1; continue;
      }
      m = REF_RE.exec(src.slice(i));
      if (m) {
        var row = parseInt(m[4], 10) - 1;
        if (row < 0) throw new ParseError('Zeile 0 gibt es nicht', start);
        toks.push({ type: 'ref', col: lettersToCol(m[2]), row: row, absC: !!m[1], absR: !!m[3], pos: start });
        i += m[0].length; continue;
      }
      m = IDENT_RE.exec(src.slice(i));
      if (m) {
        var word = m[0]; k = i + word.length;
        if (src.charAt(k) === '!') { toks.push({ type: 'sheet', value: word, pos: start }); i = k + 1; continue; }
        toks.push({ type: 'id', value: word, pos: start });
        i = k; continue;
      }
      var two = src.substr(i, 2);
      if (OPS2.indexOf(two) >= 0) { toks.push({ type: 'op', value: two, pos: start }); i += 2; continue; }
      if (OPS1.indexOf(ch) >= 0) { toks.push({ type: 'op', value: ch, pos: start }); i++; continue; }
      throw new ParseError('Unbekanntes Zeichen "' + ch + '"', start);
    }
    return toks;
  }

  // ---------- Parser (rekursiver Abstieg) ----------
  // Rangfolge: Vergleich < Verkettung(&) < Plus/Minus < Mal/Geteilt < Potenz < Vorzeichen < Prozent
  function parse(src, opts) {
    src = String(src).replace(/^\s*=/, '');
    var toks = tokenize(src, opts);
    var p = 0;
    function peek() { return toks[p]; }
    function isOp(v) { var t = toks[p]; return !!t && t.type === 'op' && t.value === v; }
    function here() { return toks[p] ? toks[p].pos : src.length; }
    function expectOp(v) {
      if (!isOp(v)) throw new ParseError('Erwartet "' + v + '"', here());
      p++;
    }
    function parseCmp() {
      var l = parseConcat();
      while (peek() && peek().type === 'op' && ['=', '<>', '<', '>', '<=', '>='].indexOf(peek().value) >= 0) {
        var op = toks[p++].value;
        l = { t: 'bin', op: op, l: l, r: parseConcat() };
      }
      return l;
    }
    function parseConcat() {
      var l = parseAdd();
      while (isOp('&')) { p++; l = { t: 'bin', op: '&', l: l, r: parseAdd() }; }
      return l;
    }
    function parseAdd() {
      var l = parseMul();
      while (isOp('+') || isOp('-')) { var op = toks[p++].value; l = { t: 'bin', op: op, l: l, r: parseMul() }; }
      return l;
    }
    function parseMul() {
      var l = parsePow();
      while (isOp('*') || isOp('/')) { var op = toks[p++].value; l = { t: 'bin', op: op, l: l, r: parsePow() }; }
      return l;
    }
    function parsePow() {
      var l = parseUnary();
      while (isOp('^')) { p++; l = { t: 'bin', op: '^', l: l, r: parseUnary() }; }
      return l;
    }
    function parseUnary() {
      if (isOp('-') || isOp('+')) { var op = toks[p++].value; return { t: 'un', op: op, e: parseUnary() }; }
      return parsePostfix();
    }
    function parsePostfix() {
      var e = parsePrimary();
      while (isOp('%')) { p++; e = { t: 'pct', e: e }; }
      return e;
    }
    function refNode(t, sheet) {
      return { t: 'ref', sheet: sheet, col: t.col, row: t.row, absC: t.absC, absR: t.absR };
    }
    function parsePrimary() {
      var t = peek();
      if (!t) throw new ParseError('Unerwartetes Ende der Formel', here());
      if (t.type === 'num') { p++; return { t: 'num', v: t.value }; }
      if (t.type === 'str') { p++; return { t: 'str', v: t.value }; }
      if (t.type === 'err') { p++; return { t: 'err', code: t.value }; }
      if (t.type === 'op' && t.value === '(') { p++; var inner = parseCmp(); expectOp(')'); return inner; }
      var sheet = null;
      if (t.type === 'sheet') {
        sheet = t.value; p++; t = peek();
        if (!t || t.type !== 'ref') throw new ParseError('Zellbezug erwartet', here());
      }
      if (t.type === 'ref') {
        p++;
        var a = refNode(t, sheet);
        if (isOp(':')) {
          p++;
          var b = peek();
          if (!b || b.type !== 'ref') throw new ParseError('Zellbezug nach ":" erwartet', here());
          p++;
          return { t: 'range', a: a, b: refNode(b, sheet) };
        }
        return a;
      }
      if (t.type === 'id') {
        p++;
        var up = t.value.toUpperCase();
        if (isOp('(')) {
          p++;
          var args = [];
          if (!isOp(')')) {
            for (;;) {
              args.push(parseCmp());
              if (isOp(',') || isOp(';')) { p++; continue; }
              break;
            }
          }
          expectOp(')');
          return { t: 'fn', name: up, args: args };
        }
        if (up === 'TRUE' || up === 'WAHR') return { t: 'bool', v: true };
        if (up === 'FALSE' || up === 'FALSCH') return { t: 'bool', v: false };
        return { t: 'name', name: t.value };
      }
      throw new ParseError('Unerwartetes Zeichen', t.pos);
    }
    if (!toks.length) throw new ParseError('Leere Formel', 0);
    var ast = parseCmp();
    if (p < toks.length) throw new ParseError('Unerwartetes Zeichen', toks[p].pos);
    return ast;
  }

  // ---------- Werte / Umwandlung ----------
  function scalar(v) {
    if (v instanceof RangeVal) {
      if (v.rows.length === 1 && v.rows[0].length === 1) return v.rows[0][0];
      return err(ERRORS.VALUE);
    }
    return v === undefined ? null : v;
  }
  function toNum(v) {
    if (isErr(v)) return v;
    if (v === null || v === undefined) return 0;
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    var s = String(v).trim();
    if (s === '') return err(ERRORS.VALUE);
    if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return parseFloat(s);
    var pm = /^([-+]?\d+(?:\.\d+)?)\s*%$/.exec(s);
    if (pm) return parseFloat(pm[1]) / 100;
    return err(ERRORS.VALUE);
  }
  function numToStr(n) {
    if (!isFinite(n)) return ERRORS.NUM;
    if (Number.isInteger(n)) return String(n);
    return String(Number(n.toPrecision(15)));
  }
  function toStr(v) {
    if (isErr(v)) return v.code;
    if (v === null || v === undefined) return '';
    if (typeof v === 'number') return numToStr(v);
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    return String(v);
  }
  function toBool(v) {
    if (isErr(v)) return v;
    if (v === null || v === undefined) return false;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    var u = String(v).toUpperCase();
    if (u === 'TRUE' || u === 'WAHR') return true;
    if (u === 'FALSE' || u === 'FALSCH') return false;
    return err(ERRORS.VALUE);
  }
  function rank(v) { return typeof v === 'number' ? 0 : (typeof v === 'string' ? 1 : 2); }
  function cmp(a, b) {
    if (a === null || a === undefined) a = typeof b === 'number' ? 0 : (typeof b === 'boolean' ? false : '');
    if (b === null || b === undefined) b = typeof a === 'number' ? 0 : (typeof a === 'boolean' ? false : '');
    var ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra < rb ? -1 : 1;
    if (ra === 1) {
      var x = a.toLowerCase(), y = b.toLowerCase();
      return x < y ? -1 : (x > y ? 1 : 0);
    }
    if (ra === 2) return a === b ? 0 : (a ? 1 : -1);
    return a < b ? -1 : (a > b ? 1 : 0);
  }
  function eqVal(x, v) {
    if (x === null || x === undefined || v === null || v === undefined) return false;
    if (typeof x === 'string' && typeof v === 'string') return x.toLowerCase() === v.toLowerCase();
    return typeof x === typeof v && x === v;
  }

  // ---------- Datum (Excel-Seriennummer, UTC-basiert) ----------
  var EPOCH = Date.UTC(1899, 11, 30);
  function dateToSerial(d) {
    return (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()) - EPOCH) / 864e5;
  }
  function serialToDate(s) { return new Date(EPOCH + s * 864e5); }

  // ---------- Kriterien (SUMME WENN / ZAEHLENWENN) ----------
  function wildcardToRegex(pat) {
    var re = '';
    for (var i = 0; i < pat.length; i++) {
      var ch = pat.charAt(i);
      if (ch === '*') re += '.*';
      else if (ch === '?') re += '.';
      else re += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp('^' + re + '$', 'i');
  }
  function parseCrit(c) {
    if (typeof c === 'string') {
      var m = /^(<=|>=|<>|<|>|=)(.*)$/.exec(c);
      if (m) {
        var val = m[2];
        var nv = val.trim() !== '' && isFinite(val) ? Number(val) : val;
        return { op: m[1], val: nv };
      }
    }
    return { op: '=', val: c };
  }
  function matchCrit(x, crit) {
    var op = crit.op, val = crit.val;
    if (val === '' && op === '=') return x === null || x === undefined || x === '';
    if (typeof val === 'number') {
      if (typeof x !== 'number') return op === '<>';
      return opResult(x < val ? -1 : (x > val ? 1 : 0), op);
    }
    if (typeof val === 'string') {
      if (typeof x !== 'string') return op === '<>';
      if (op === '=' || op === '<>') {
        var eq = wildcardToRegex(val).test(x);
        return op === '=' ? eq : !eq;
      }
      return opResult(cmp(x, val), op);
    }
    if (typeof val === 'boolean') return opResult(x === val ? 0 : 1, op);
    return false;
  }
  function opResult(c, op) {
    switch (op) {
      case '=': return c === 0;
      case '<>': return c !== 0;
      case '<': return c < 0;
      case '>': return c > 0;
      case '<=': return c <= 0;
      case '>=': return c >= 0;
    }
    return false;
  }

  // ---------- Text-Format (TEXT) ----------
  function pad2(n, w) { var s = String(Math.abs(n)); while (s.length < (w || 2)) s = '0' + s; return s; }
  function formatText(v, fmt) {
    if (isErr(v)) return v;
    fmt = fmt === null || fmt === undefined ? '' : String(fmt);
    if (/YYYY|YY|DD|MM|HH|mm|ss/.test(fmt) && !/[0#]/.test(fmt)) {
      var nd = toNum(v);
      if (isErr(nd)) return toStr(v);
      var d = serialToDate(nd);
      return fmt.replace(/YYYY|YY|MM|DD|HH|mm|ss/g, function (t) {
        switch (t) {
          case 'YYYY': return pad2(d.getUTCFullYear(), 4);
          case 'YY': return pad2(d.getUTCFullYear() % 100, 2);
          case 'MM': return pad2(d.getUTCMonth() + 1, 2);
          case 'DD': return pad2(d.getUTCDate(), 2);
          case 'HH': return pad2(d.getUTCHours(), 2);
          case 'mm': return pad2(d.getUTCMinutes(), 2);
          case 'ss': return pad2(d.getUTCSeconds(), 2);
        }
        return t;
      });
    }
    var n = toNum(v);
    if (isErr(n)) return toStr(v);
    if (fmt.indexOf('%') >= 0) n *= 100;
    var m = /[0#][0#.,]*/.exec(fmt);
    if (!m) return numToStr(n);
    var run = m[0];
    var hasDot = run.indexOf('.') >= 0, hasComma = run.indexOf(',') >= 0;
    var decSep = null, groupChar = null;
    if (hasDot && hasComma) {
      decSep = run.lastIndexOf(',') > run.lastIndexOf('.') ? ',' : '.';
      groupChar = decSep === ',' ? '.' : ',';
    } else if (hasDot || hasComma) {
      var sep = hasDot ? '.' : ',';
      var after = run.length - run.lastIndexOf(sep) - 1;
      if (after === 3) { groupChar = sep; } else { decSep = sep; }
    }
    var decimals = decSep ? run.length - run.lastIndexOf(decSep) - 1 : 0;
    var fixed = Math.abs(n).toFixed(decimals);
    var parts = fixed.split('.');
    var ip = parts[0], fp = parts[1] || '';
    if (groupChar) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, groupChar);
    var neg = n < 0 && Number(fixed) !== 0;
    var numStr = (neg ? '-' : '') + ip + (decimals ? (decSep || '.') + fp : '');
    return fmt.slice(0, m.index) + numStr + fmt.slice(m.index + run.length);
  }

  // ---------- Auswertung ----------
  function collectNums(args) {
    var out = [];
    for (var i = 0; i < args.length; i++) {
      var a = args[i];
      if (a instanceof RangeVal) {
        for (var r = 0; r < a.rows.length; r++) {
          for (var c = 0; c < a.rows[r].length; c++) {
            var v = a.rows[r][c];
            if (isErr(v)) return { err: v };
            if (typeof v === 'number') out.push(v);
          }
        }
      } else {
        if (isErr(a)) return { err: a };
        if (a === null || a === undefined) continue;
        var nn = toNum(a);
        if (isErr(nn)) return { err: nn };
        out.push(nn);
      }
    }
    return { vals: out };
  }
  function flatVals(a) {
    var out = [];
    if (a instanceof RangeVal) a.rows.forEach(function (row) { row.forEach(function (v) { out.push(v); }); });
    else out.push(a === undefined ? null : a);
    return out;
  }
  function asRange(a) { return a instanceof RangeVal ? a : new RangeVal([[a]]); }
  function firstErr(list) {
    for (var i = 0; i < list.length; i++) if (isErr(list[i])) return list[i];
    return null;
  }

  var F = {};
  F.SUM = function (a) { var c = collectNums(a); if (c.err) return c.err; return c.vals.reduce(function (s, x) { return s + x; }, 0); };
  F.AVERAGE = function (a) {
    var c = collectNums(a); if (c.err) return c.err;
    if (!c.vals.length) return err(ERRORS.DIV0);
    return c.vals.reduce(function (s, x) { return s + x; }, 0) / c.vals.length;
  };
  F.MIN = function (a) { var c = collectNums(a); if (c.err) return c.err; return c.vals.length ? Math.min.apply(null, c.vals) : 0; };
  F.MAX = function (a) { var c = collectNums(a); if (c.err) return c.err; return c.vals.length ? Math.max.apply(null, c.vals) : 0; };
  F.COUNT = function (a) {
    var n = 0;
    a.forEach(function (x) {
      if (x instanceof RangeVal) flatVals(x).forEach(function (v) { if (typeof v === 'number') n++; });
      else if (typeof x === 'number') n++;
    });
    return n;
  };
  F.COUNTA = function (a) {
    var n = 0;
    a.forEach(function (x) { flatVals(x).forEach(function (v) { if (v !== null && v !== undefined) n++; }); });
    return n;
  };
  F.AND = function (a) {
    var vals = [];
    for (var i = 0; i < a.length; i++) flatVals(a[i]).forEach(function (v) { if (typeof v === 'boolean' || typeof v === 'number') vals.push(v); else if (isErr(v)) vals.push(v); });
    var e = firstErr(vals); if (e) return e;
    if (!vals.length) return err(ERRORS.VALUE);
    return vals.every(function (v) { return v !== false && v !== 0; });
  };
  F.OR = function (a) {
    var vals = [];
    for (var i = 0; i < a.length; i++) flatVals(a[i]).forEach(function (v) { if (typeof v === 'boolean' || typeof v === 'number') vals.push(v); else if (isErr(v)) vals.push(v); });
    var e = firstErr(vals); if (e) return e;
    if (!vals.length) return err(ERRORS.VALUE);
    return vals.some(function (v) { return v !== false && v !== 0; });
  };
  F.NOT = function (a) { var b = toBool(scalar(a[0])); if (isErr(b)) return b; return !b; };
  F.ROUND = function (a) {
    var x = toNum(scalar(a[0])); if (isErr(x)) return x;
    var n = a.length > 1 ? toNum(scalar(a[1])) : 0; if (isErr(n)) return n;
    n = Math.trunc(n);
    var f = Math.pow(10, n);
    var r = Math.floor(Math.abs(x) * f + 0.5 + 1e-9) / f;
    return x < 0 ? -r : r;
  };
  F.ABS = function (a) { var x = toNum(scalar(a[0])); if (isErr(x)) return x; return Math.abs(x); };
  F.SQRT = function (a) { var x = toNum(scalar(a[0])); if (isErr(x)) return x; if (x < 0) return err(ERRORS.NUM); return Math.sqrt(x); };
  F.POWER = function (a) {
    var x = toNum(scalar(a[0])); if (isErr(x)) return x;
    var y = toNum(scalar(a[1])); if (isErr(y)) return y;
    var r = Math.pow(x, y);
    return isFinite(r) ? r : err(ERRORS.NUM);
  };
  F.MOD = function (a) {
    var x = toNum(scalar(a[0])); if (isErr(x)) return x;
    var n = toNum(scalar(a[1])); if (isErr(n)) return n;
    if (n === 0) return err(ERRORS.DIV0);
    return x - n * Math.floor(x / n);
  };
  F.CONCATENATE = function (a) {
    var parts = [];
    for (var i = 0; i < a.length; i++) {
      var vs = flatVals(a[i]);
      for (var j = 0; j < vs.length; j++) { if (isErr(vs[j])) return vs[j]; parts.push(toStr(vs[j])); }
    }
    return parts.join('');
  };
  F.LEFT = function (a) {
    var s = toStr(scalar(a[0])); if (isErr(scalar(a[0]))) return scalar(a[0]);
    var n = a.length > 1 ? toNum(scalar(a[1])) : 1; if (isErr(n)) return n;
    if (n < 0) return err(ERRORS.VALUE);
    return s.slice(0, Math.floor(n));
  };
  F.RIGHT = function (a) {
    var s = toStr(scalar(a[0])); if (isErr(scalar(a[0]))) return scalar(a[0]);
    var n = a.length > 1 ? toNum(scalar(a[1])) : 1; if (isErr(n)) return n;
    if (n < 0) return err(ERRORS.VALUE);
    n = Math.floor(n);
    return n === 0 ? '' : s.slice(-n);
  };
  F.MID = function (a) {
    var s = toStr(scalar(a[0])); if (isErr(scalar(a[0]))) return scalar(a[0]);
    var st = toNum(scalar(a[1])); if (isErr(st)) return st;
    var n = toNum(scalar(a[2])); if (isErr(n)) return n;
    if (st < 1 || n < 0) return err(ERRORS.VALUE);
    return s.substr(Math.floor(st) - 1, Math.floor(n));
  };
  F.LEN = function (a) { var v = scalar(a[0]); if (isErr(v)) return v; return toStr(v).length; };
  F.UPPER = function (a) { var v = scalar(a[0]); if (isErr(v)) return v; return toStr(v).toUpperCase(); };
  F.LOWER = function (a) { var v = scalar(a[0]); if (isErr(v)) return v; return toStr(v).toLowerCase(); };
  F.TRIM = function (a) { var v = scalar(a[0]); if (isErr(v)) return v; return toStr(v).trim().replace(/\s+/g, ' '); };
  F.TEXT = function (a) {
    var v = scalar(a[0]); if (isErr(v)) return v;
    var f = a.length > 1 ? toStr(scalar(a[1])) : '0';
    return formatText(v, f);
  };
  F.TODAY = function (a, ctx) { return Math.floor(dateToSerial(ctx.now())); };
  F.NOW = function (a, ctx) { return dateToSerial(ctx.now()); };
  F.SUMIF = function (a) {
    var rng = asRange(a[0]); var crit = parseCrit(scalar(a[1])); if (isErr(scalar(a[1]))) return scalar(a[1]);
    var sr = a.length > 2 ? asRange(a[2]) : rng;
    var sum = 0;
    for (var i = 0; i < rng.rows.length; i++) for (var j = 0; j < rng.rows[i].length; j++) {
      if (matchCrit(rng.rows[i][j], crit)) {
        var y = sr.rows[i] && sr.rows[i][j];
        if (typeof y === 'number') sum += y;
      }
    }
    return sum;
  };
  F.COUNTIF = function (a) {
    var rng = asRange(a[0]); var crit = parseCrit(scalar(a[1])); if (isErr(scalar(a[1]))) return scalar(a[1]);
    var n = 0;
    rng.rows.forEach(function (row) { row.forEach(function (v) { if (matchCrit(v, crit)) n++; }); });
    return n;
  };
  F.AVERAGEIF = function (a) {
    var rng = asRange(a[0]); var crit = parseCrit(scalar(a[1])); if (isErr(scalar(a[1]))) return scalar(a[1]);
    var sr = a.length > 2 ? asRange(a[2]) : rng;
    var sum = 0, n = 0;
    for (var i = 0; i < rng.rows.length; i++) for (var j = 0; j < rng.rows[i].length; j++) {
      if (matchCrit(rng.rows[i][j], crit)) {
        var y = sr.rows[i] && sr.rows[i][j];
        if (typeof y === 'number') { sum += y; n++; }
      }
    }
    return n ? sum / n : err(ERRORS.DIV0);
  };
  F.VLOOKUP = function (a) {
    var v = scalar(a[0]); if (isErr(v)) return v;
    var tbl = a[1]; if (!(tbl instanceof RangeVal)) return err(ERRORS.VALUE);
    var ci = toNum(scalar(a[2])); if (isErr(ci)) return ci;
    var approx = true;
    if (a.length > 3) { var ap = toBool(scalar(a[3])); if (isErr(ap)) return ap; approx = ap; }
    ci = Math.floor(ci);
    if (ci < 1) return err(ERRORS.VALUE);
    var width = tbl.rows.length ? tbl.rows[0].length : 0;
    if (ci > width) return err(ERRORS.REF);
    var found = -1, i;
    if (!approx) {
      for (i = 0; i < tbl.rows.length; i++) if (eqVal(tbl.rows[i][0], v)) { found = i; break; }
    } else {
      for (i = 0; i < tbl.rows.length; i++) {
        var x = tbl.rows[i][0];
        if (x === null || x === undefined) continue;
        if (cmp(x, v) <= 0) found = i; else break;
      }
    }
    if (found < 0) return err(ERRORS.NA);
    return tbl.rows[found][ci - 1];
  };
  F.INDEX = function (a) {
    var tbl = a[0]; if (!(tbl instanceof RangeVal)) return err(ERRORS.VALUE);
    var r = toNum(scalar(a[1])); if (isErr(r)) return r;
    var c = null;
    if (a.length > 2) { c = toNum(scalar(a[2])); if (isErr(c)) return c; }
    if (c === null && tbl.rows.length === 1) { c = r; r = 1; }
    if (c === null) c = 1;
    r = Math.floor(r); c = Math.floor(c);
    if (r < 1 || c < 1 || r > tbl.rows.length || c > tbl.rows[0].length) return err(ERRORS.REF);
    return tbl.rows[r - 1][c - 1];
  };
  F.MATCH = function (a) {
    var v = scalar(a[0]); if (isErr(v)) return v;
    var tbl = a[1]; if (!(tbl instanceof RangeVal)) return err(ERRORS.VALUE);
    var type = a.length > 2 ? toNum(scalar(a[2])) : 1; if (isErr(type)) return type;
    var vals = flatVals(tbl);
    var i;
    if (type === 0) {
      for (i = 0; i < vals.length; i++) if (eqVal(vals[i], v)) return i + 1;
      return err(ERRORS.NA);
    }
    var found = -1;
    if (type > 0) {
      for (i = 0; i < vals.length; i++) {
        var x = vals[i];
        if (x === null || x === undefined) continue;
        if (cmp(x, v) <= 0) found = i; else break;
      }
    } else {
      for (i = 0; i < vals.length; i++) {
        var y = vals[i];
        if (y === null || y === undefined) continue;
        if (cmp(y, v) >= 0) found = i; else break;
      }
    }
    return found < 0 ? err(ERRORS.NA) : found + 1;
  };

  var ALIAS = {
    SUMME: 'SUM', MITTELWERT: 'AVERAGE', ANZAHL: 'COUNT', ANZAHL2: 'COUNTA', UND: 'AND', ODER: 'OR',
    NICHT: 'NOT', RUNDEN: 'ROUND', WURZEL: 'SQRT', POTENZ: 'POWER', REST: 'MOD', VERKETTEN: 'CONCATENATE',
    CONCAT: 'CONCATENATE', LINKS: 'LEFT', RECHTS: 'RIGHT', TEIL: 'MID', 'L\u00C4NGE': 'LEN', GROSS: 'UPPER',
    KLEIN: 'LOWER', 'GL\u00C4TTEN': 'TRIM', HEUTE: 'TODAY', JETZT: 'NOW', SUMMEWENN: 'SUMIF',
    'Z\u00C4HLENWENN': 'COUNTIF', MITTELWERTWENN: 'AVERAGEIF', SVERWEIS: 'VLOOKUP', VERGLEICH: 'MATCH',
    WENNFEHLER: 'IFERROR', WENN: 'IF'
  };

  function evalNode(node, ctx) {
    switch (node.t) {
      case 'num': case 'str': case 'bool': return node.v;
      case 'err': return err(node.code);
      case 'ref': return ctx.get(node.sheet || ctx.sheet, node.col, node.row);
      case 'range': {
        var sheet = node.a.sheet || ctx.sheet;
        var c1 = Math.min(node.a.col, node.b.col), c2 = Math.max(node.a.col, node.b.col);
        var r1 = Math.min(node.a.row, node.b.row), r2 = Math.max(node.a.row, node.b.row);
        var rows = [];
        for (var r = r1; r <= r2; r++) {
          var line = [];
          for (var c = c1; c <= c2; c++) line.push(ctx.get(sheet, c, r));
          rows.push(line);
        }
        return new RangeVal(rows);
      }
      case 'name': return err(ERRORS.NAME);
      case 'un': {
        var u = toNum(scalar(evalNode(node.e, ctx)));
        if (isErr(u)) return u;
        return node.op === '-' ? -u : u;
      }
      case 'pct': {
        var pv = toNum(scalar(evalNode(node.e, ctx)));
        if (isErr(pv)) return pv;
        return pv / 100;
      }
      case 'bin': return evalBin(node, ctx);
      case 'fn': return callFn(node, ctx);
    }
    return err(ERRORS.SYNTAX);
  }

  function opResult2(l, r, op) { return opResult(cmp(l, r), op); }

  function evalBin(node, ctx) {
    var l = scalar(evalNode(node.l, ctx)); if (isErr(l)) return l;
    var r = scalar(evalNode(node.r, ctx)); if (isErr(r)) return r;
    switch (node.op) {
      case '+': case '-': case '*': case '/': case '^': {
        var a = toNum(l); if (isErr(a)) return a;
        var b = toNum(r); if (isErr(b)) return b;
        var res;
        if (node.op === '+') res = a + b;
        else if (node.op === '-') res = a - b;
        else if (node.op === '*') res = a * b;
        else if (node.op === '/') { if (b === 0) return err(ERRORS.DIV0); res = a / b; }
        else res = Math.pow(a, b);
        return isFinite(res) ? res : err(ERRORS.NUM);
      }
      case '&': return toStr(l) + toStr(r);
      default: return opResult2(l, r, node.op);
    }
  }

  function collectArgs(node, ctx) { return node.args.map(function (x) { return evalNode(x, ctx); }); }

  function callFn(node, ctx) {
    var up = node.name;
    var canon = ALIAS[up] || up;
    if (canon === 'IF') {
      var c = scalar(evalNode(node.args[0], ctx)); if (isErr(c)) return c;
      var b = toBool(c); if (isErr(b)) return b;
      if (b) return node.args[1] ? scalar(evalNode(node.args[1], ctx)) : true;
      return node.args[2] ? scalar(evalNode(node.args[2], ctx)) : false;
    }
    if (canon === 'IFERROR') {
      var first = scalar(evalNode(node.args[0], ctx));
      if (!isErr(first)) return first;
      return node.args[1] ? scalar(evalNode(node.args[1], ctx)) : err(ERRORS.NA);
    }
    var impl = Object.prototype.hasOwnProperty.call(F, canon) ? F[canon] : null;
    if (!impl) return err(ERRORS.NAME);
    var args = collectArgs(node, ctx);
    var out = impl(args, ctx);
    return out === undefined ? null : out;
  }

  function evaluate(ast, ctx) {
    var v = evalNode(ast, ctx);
    return scalar(v);
  }

  // Auswertung eines Textes ohne Arbeitsmappe. opts.get(sheet, c, r) liefert Zellwerte.
  function evalFormula(src, opts) {
    opts = opts || {};
    var ast;
    try { ast = parse(src, opts); } catch (e) { return err(ERRORS.SYNTAX); }
    var ctx = {
      sheet: opts.sheet || 'Sheet1',
      get: function (sh, c, r) { return opts.get ? opts.get(sh, c, r) : null; },
      now: opts.now || function () { return new Date(); }
    };
    return evaluate(ast, ctx);
  }

  // ---------- Abhaengigkeiten, Umschreiben, Rueckuebersetzung ----------
  function collectRefs(node, sheet, out) {
    out = out || [];
    if (!node) return out;
    switch (node.t) {
      case 'ref':
        out.push({ sheet: node.sheet || sheet, c1: node.col, r1: node.row, c2: node.col, r2: node.row });
        break;
      case 'range':
        out.push({
          sheet: node.a.sheet || sheet,
          c1: Math.min(node.a.col, node.b.col), c2: Math.max(node.a.col, node.b.col),
          r1: Math.min(node.a.row, node.b.row), r2: Math.max(node.a.row, node.b.row)
        });
        break;
      case 'bin': collectRefs(node.l, sheet, out); collectRefs(node.r, sheet, out); break;
      case 'un': case 'pct': collectRefs(node.e, sheet, out); break;
      case 'fn': node.args.forEach(function (a) { collectRefs(a, sheet, out); }); break;
    }
    return out;
  }

  function quoteSheet(name) {
    if (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name)) return name;
    return "'" + String(name).replace(/'/g, "''") + "'";
  }
  var PREC = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };
  function nodePrec(n) {
    if (n.t === 'bin') return PREC[n.op];
    if (n.t === 'un') return 6;
    if (n.t === 'pct') return 7;
    return 8;
  }
  function canonName(name) { return ALIAS[name] || name; }
  function odsRefText(sheet, col, row, absC, absR) {
    var pre = sheet ? (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(sheet) ? sheet : "$'" + sheet.replace(/'/g, "''") + "'") + '.' : '.';
    return pre + toA1(col, row, absC, absR);
  }
  // o.canon: englische Funktionsnamen (Excel/ODS); o.ods: ODS-Schreibweise [.A1:.B2] und Semikolon als Trenner
  function unparse(n, o) {
    o = o || {};
    var sep = o.ods ? ';' : ',';
    function U(x) { return unparse(x, o); }
    switch (n.t) {
      case 'num': return numToStr(n.v);
      case 'str': return '"' + n.v.replace(/"/g, '""') + '"';
      case 'bool': return n.v ? 'TRUE' : 'FALSE';
      case 'err': return n.code;
      case 'ref':
        if (o.ods) return '[' + odsRefText(n.sheet, n.col, n.row, n.absC, n.absR) + ']';
        return (n.sheet ? quoteSheet(n.sheet) + '!' : '') + toA1(n.col, n.row, n.absC, n.absR);
      case 'range':
        if (o.ods) return '[' + odsRefText(n.a.sheet, n.a.col, n.a.row, n.a.absC, n.a.absR) + ':' +
          odsRefText(n.a.sheet, n.b.col, n.b.row, n.b.absC, n.b.absR) + ']';
        return (n.a.sheet ? quoteSheet(n.a.sheet) + '!' : '') +
          toA1(n.a.col, n.a.row, n.a.absC, n.a.absR) + ':' + toA1(n.b.col, n.b.row, n.b.absC, n.b.absR);
      case 'name': return n.name;
      case 'fn': return (o.canon ? canonName(n.name) : n.name) + '(' + n.args.map(U).join(sep) + ')';
      case 'un': {
        var us = U(n.e); if (nodePrec(n.e) < 6) us = '(' + us + ')';
        return n.op + us;
      }
      case 'pct': {
        var ps = U(n.e); if (nodePrec(n.e) < 7) ps = '(' + ps + ')';
        return ps + '%';
      }
      case 'bin': {
        var p = PREC[n.op];
        var l = U(n.l); if (nodePrec(n.l) < p) l = '(' + l + ')';
        var r = U(n.r); if (nodePrec(n.r) <= p) r = '(' + r + ')';
        return l + n.op + r;
      }
    }
    return ERRORS.SYNTAX;
  }

  // Ersetzt jeden Zellbezug ueber cb(ref, sheetName, isEnd, inRange) -> {col,row} oder null (=> #BEZUG!)
  function transformAst(n, owner, cb) {
    switch (n.t) {
      case 'ref': {
        var p = cb(n, n.sheet || owner, false, false);
        if (!p) return { t: 'err', code: ERRORS.REF };
        return { t: 'ref', sheet: n.sheet, col: p.col, row: p.row, absC: n.absC, absR: n.absR };
      }
      case 'range': {
        var s = n.a.sheet || owner;
        var pa = cb(n.a, s, false, true), pb = cb(n.b, s, true, true);
        if (!pa || !pb) return { t: 'err', code: ERRORS.REF };
        var ordered = n.a.row <= n.b.row && n.a.col <= n.b.col;
        if (ordered && (pa.row > pb.row || pa.col > pb.col)) return { t: 'err', code: ERRORS.REF };
        return {
          t: 'range',
          a: { t: 'ref', sheet: n.a.sheet, col: pa.col, row: pa.row, absC: n.a.absC, absR: n.a.absR },
          b: { t: 'ref', sheet: n.b.sheet, col: pb.col, row: pb.row, absC: n.b.absC, absR: n.b.absR }
        };
      }
      case 'bin': return { t: 'bin', op: n.op, l: transformAst(n.l, owner, cb), r: transformAst(n.r, owner, cb) };
      case 'un': return { t: 'un', op: n.op, e: transformAst(n.e, owner, cb) };
      case 'pct': return { t: 'pct', e: transformAst(n.e, owner, cb) };
      case 'fn': return { t: 'fn', name: n.name, args: n.args.map(function (a) { return transformAst(a, owner, cb); }) };
    }
    return n;
  }

  // Relatives Kopieren/Ausfuellen: verschiebt nicht-absolute Bezuege um dr Zeilen, dc Spalten.
  function shiftFormulaText(raw, dr, dc) {
    if (typeof raw !== 'string' || raw.charAt(0) !== '=') return raw;
    var ast;
    try { ast = parse(raw.slice(1)); } catch (e) { return raw; }
    var nast = transformAst(ast, null, function (ref) {
      var c = ref.absC ? ref.col : ref.col + dc;
      var r = ref.absR ? ref.row : ref.row + dr;
      if (c < 0 || r < 0) return null;
      return { col: c, row: r };
    });
    return '=' + unparse(nast);
  }

  function parseRaw(raw, dc) {
    if (typeof raw === 'number' || typeof raw === 'boolean') return raw;
    var s = String(raw);
    if (s.charAt(0) === "'") return s.slice(1);
    var t = s.trim();
    if (t === '') return null;
    if (/^[-+]?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(t)) return parseFloat(t);
    if (dc && /^[-+]?\d+,\d+$/.test(t)) return parseFloat(t.replace(',', '.'));
    if (/^[-+]?\d+([.,]\d+)?\s*%$/.test(t)) return parseFloat(t.replace(',', '.')) / 100;
    var u = t.toUpperCase();
    if (u === 'TRUE' || u === 'WAHR') return true;
    if (u === 'FALSE' || u === 'FALSCH') return false;
    return s;
  }

  // ---------- Arbeitsmappe ----------
  function Book(opts) {
    this.decimalComma = !!(opts && opts.decimalComma);
    this.sheets = [];
  }
  Book.prototype.sheet = function (name) {
    var lo = String(name).toLowerCase();
    for (var i = 0; i < this.sheets.length; i++) if (this.sheets[i].name.toLowerCase() === lo) return this.sheets[i];
    return null;
  };
  Book.prototype.addSheet = function (name, rows, cols) {
    var sh = { name: name, rows: rows || 200, cols: cols || 26, cells: {}, widths: {}, frozen: false };
    this.sheets.push(sh);
    return sh;
  };
  Book.prototype.deleteSheet = function (name) {
    var target = String(name).toLowerCase();
    this.sheets = this.sheets.filter(function (s) { return s.name.toLowerCase() !== target; });
    this.rewriteAll(function (ref, sheet) {
      if (sheet.toLowerCase() === target) return null;
      return { col: ref.col, row: ref.row };
    });
    this.recalc();
  };
  Book.prototype.getCell = function (sheetName, c, r) {
    var sh = this.sheet(sheetName); if (!sh) return null;
    return sh.cells[c + ',' + r] || null;
  };
  Book.prototype.raw = function (sheetName, c, r) {
    var cell = this.getCell(sheetName, c, r);
    return cell && cell.raw !== undefined ? cell.raw : '';
  };
  Book.prototype.valueAt = function (sheetName, c, r) {
    var sh = this.sheet(sheetName);
    if (!sh) return err(ERRORS.REF);
    var cell = sh.cells[c + ',' + r];
    if (!cell || cell.v === undefined) return null;
    return cell.v;
  };
  Book.prototype.display = function (sheetName, c, r) {
    return toStr(this.valueAt(sheetName, c, r));
  };
  Book.prototype.setRaw = function (sheetName, c, r, raw) {
    var sh = this.sheet(sheetName); if (!sh) return false;
    var k = c + ',' + r;
    var cell = sh.cells[k];
    if (raw === null || raw === undefined || raw === '') {
      if (cell) {
        if (cell.fmt && Object.keys(cell.fmt).length) { cell.raw = ''; cell.ast = null; cell.synErr = false; cell.v = null; }
        else delete sh.cells[k];
      }
      return true;
    }
    if (!cell) { cell = {}; sh.cells[k] = cell; }
    cell.raw = raw; cell.ast = null; cell.synErr = false;
    if (typeof raw === 'string' && raw.charAt(0) === '=') {
      try { cell.ast = parse(raw.slice(1), { decimalComma: this.decimalComma }); }
      catch (e) { cell.synErr = true; cell.v = err(ERRORS.SYNTAX); }
    } else {
      cell.v = parseRaw(raw, this.decimalComma);
    }
    return true;
  };
  Book.prototype.setFmt = function (sheetName, c, r, fmt) {
    var sh = this.sheet(sheetName); if (!sh) return;
    var k = c + ',' + r;
    var cell = sh.cells[k];
    if (!cell) { cell = { raw: '', v: null }; sh.cells[k] = cell; }
    cell.fmt = fmt || {};
    if (!Object.keys(cell.fmt).length && (cell.raw === '' || cell.raw === undefined)) delete sh.cells[k];
  };

  Book.prototype.rewriteAll = function (cb) {
    var self = this;
    this.sheets.forEach(function (sh) {
      Object.keys(sh.cells).forEach(function (k) {
        var cell = sh.cells[k];
        if (!cell.ast) return;
        cell.ast = transformAst(cell.ast, sh.name, cb);
        cell.raw = '=' + unparse(cell.ast);  // Aufruf ohne Optionen: Originalnamen bleiben
      });
    });
  };

  Book.prototype.recalc = function () {
    var self = this;
    var list = [];
    this.sheets.forEach(function (sh) {
      Object.keys(sh.cells).forEach(function (k) {
        var cell = sh.cells[k];
        if (!cell.ast && !cell.synErr) return;
        var p = k.split(',');
        cell.v = undefined;
        list.push({ sheet: sh.name, c: +p[0], r: +p[1], cell: cell, deps: [], out: [], indeg: 0, done: false });
      });
    });
    list.forEach(function (e) { if (e.cell.ast) e.deps = collectRefs(e.cell.ast, e.sheet); });
    list.forEach(function (f) {
      f.deps.forEach(function (d) {
        list.forEach(function (g) {
          if (g.sheet.toLowerCase() === d.sheet.toLowerCase() && g.c >= d.c1 && g.c <= d.c2 && g.r >= d.r1 && g.r <= d.r2) {
            g.out.push(f); f.indeg++;
          }
        });
      });
    });
    function ctxFor(sheetName) {
      return {
        sheet: sheetName,
        get: function (sh, c, r) { return self.valueAt(sh, c, r); },
        now: function () { return new Date(); }
      };
    }
    var queue = list.filter(function (e) { return e.indeg === 0; });
    while (queue.length) {
      var e = queue.shift();
      e.cell.v = e.cell.ast ? evaluate(e.cell.ast, ctxFor(e.sheet)) : err(ERRORS.SYNTAX);
      e.done = true;
      e.out.forEach(function (f) { f.indeg--; if (f.indeg === 0) queue.push(f); });
    }
    list.forEach(function (x) { if (!x.done) x.cell.v = err(ERRORS.CIRC); });
    return list.length;
  };

  // n > 0: n Zeilen/Spalten einfuegen vor Index at; n < 0: -n Zeilen/Spalten ab at loeschen.
  Book.prototype.structural = function (sheetName, axis, at, n) {
    var sh = this.sheet(sheetName); if (!sh || !n) return;
    var isRow = axis === 'row', isIns = n > 0, cnt = Math.abs(n);
    var target = sh.name.toLowerCase();
    this.rewriteAll(function (ref, sheet, isEnd, inRange) {
      var base = { col: ref.col, row: ref.row };
      if (String(sheet).toLowerCase() !== target) return base;
      var x = isRow ? ref.row : ref.col, nx;
      if (isIns) nx = x >= at ? x + cnt : x;
      else if (x < at) nx = x;
      else if (x >= at + cnt) nx = x - cnt;
      else {
        if (!inRange) return null;
        nx = isEnd ? at - 1 : at;
      }
      if (nx < 0) return null;
      if (isRow) base.row = nx; else base.col = nx;
      return base;
    });
    var moved = {};
    Object.keys(sh.cells).forEach(function (k) {
      var p = k.split(','), c = +p[0], r = +p[1];
      var x = isRow ? r : c;
      if (!isIns && x >= at && x < at + cnt) return;
      var nx = isIns ? (x >= at ? x + cnt : x) : (x >= at + cnt ? x - cnt : x);
      var nc = isRow ? c : nx, nr = isRow ? nx : r;
      moved[nc + ',' + nr] = sh.cells[k];
    });
    sh.cells = moved;
    if (isRow) sh.rows = Math.max(1, sh.rows + (isIns ? cnt : -cnt));
    else {
      sh.cols = Math.max(1, sh.cols + (isIns ? cnt : -cnt));
      var nw = {};
      Object.keys(sh.widths).forEach(function (k) {
        var x = +k;
        if (!isIns && x >= at && x < at + cnt) return;
        var nx2 = isIns ? (x >= at ? x + cnt : x) : (x >= at + cnt ? x - cnt : x);
        nw[nx2] = sh.widths[k];
      });
      sh.widths = nw;
    }
    this.recalc();
  };

  Book.prototype.sortRange = function (sheetName, c1, r1, c2, r2, keyCol, asc) {
    var sh = this.sheet(sheetName); if (!sh) return;
    var self = this, rows = [];
    for (var r = r1; r <= r2; r++) {
      var line = [];
      for (var c = c1; c <= c2; c++) {
        var cell = sh.cells[c + ',' + r];
        line.push(cell ? JSON.parse(JSON.stringify(cell)) : null);
      }
      rows.push({ key: self.valueAt(sheetName, keyCol, r), cells: line, orig: r });
    }
    rows.sort(function (a, b) {
      var ka = a.key, kb = b.key;
      var na = ka === null || ka === undefined, nb = kb === null || kb === undefined;
      var res;
      if (na && nb) res = 0;
      else if (na) return 1;
      else if (nb) return -1;
      else res = cmp(ka, kb);
      return asc ? res : -res;
    });
    for (var i = 0; i < rows.length; i++) {
      for (var j = 0; j < rows[i].cells.length; j++) {
        var key = (c1 + j) + ',' + (r1 + i);
        var item = rows[i].cells[j];
        if (item && typeof item.raw === 'string' && item.raw.charAt(0) === '=') { var nr = shiftFormulaText(item.raw, (r1 + i) - rows[i].orig, 0); item.raw = nr; item.ast = null; try { item.ast = parse(nr.slice(1), { decimalComma: this.decimalComma }); item.synErr = false; } catch (e) { item.synErr = true; } }
        if (item) sh.cells[key] = item; else delete sh.cells[key];
      }
    }
    this.recalc();
  };

  Book.prototype.toJSON = function () {
    return {
      v: 1,
      decimalComma: this.decimalComma,
      sheets: this.sheets.map(function (sh) {
        var cells = {};
        Object.keys(sh.cells).forEach(function (k) {
          var cell = sh.cells[k];
          var item = {};
          if (cell.raw !== undefined && cell.raw !== '') item.raw = cell.raw;
          if (cell.fmt && Object.keys(cell.fmt).length) item.fmt = cell.fmt;
          if (Object.keys(item).length) cells[k] = item;
        });
        return { name: sh.name, rows: sh.rows, cols: sh.cols, widths: sh.widths, frozen: !!sh.frozen, cells: cells };
      })
    };
  };
  Book.fromJSON = function (obj) {
    var b = new Book({ decimalComma: !!(obj && obj.decimalComma) });
    ((obj && obj.sheets) || []).forEach(function (s) {
      var sh = b.addSheet(String(s.name || 'Sheet'), s.rows, s.cols);
      sh.widths = s.widths || {};
      sh.frozen = !!s.frozen;
      Object.keys(s.cells || {}).forEach(function (k) {
        var p = k.split(','), it = s.cells[k] || {};
        if (it.raw !== undefined && it.raw !== '') b.setRaw(sh.name, +p[0], +p[1], it.raw);
        if (it.fmt) b.setFmt(sh.name, +p[0], +p[1], it.fmt);
      });
    });
    b.recalc();
    return b;
  };

  var API = {
    ERRORS: ERRORS, FErr: FErr, isErr: isErr, ParseError: ParseError, RangeVal: RangeVal,
    colToLetters: colToLetters, lettersToCol: lettersToCol, toA1: toA1, parseA1: parseA1,
    tokenize: tokenize, parse: parse, evaluate: evaluate, evalFormula: evalFormula,
    unparse: unparse, canonName: canonName, collectRefs: collectRefs, transformAst: transformAst, shiftFormulaText: shiftFormulaText,
    formatText: formatText, numToStr: numToStr, toNum: toNum, toStr: toStr, toBool: toBool,
    matchCrit: matchCrit, parseCrit: parseCrit, parseRaw: parseRaw,
    dateToSerial: dateToSerial, serialToDate: serialToDate,
    Book: Book
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.NSFormula = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
