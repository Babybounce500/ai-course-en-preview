/* Shared NVIDIA adapter for the course tools. Only NVIDIA free-trial models via the course proxy (/nvidia/chat).
   No keys in the browser. API: NV.MODELS, NV.DEFAULT, NV.fillSelect(selectEl), NV.chat(messages, opts) -> Promise<string>
   opts: { model, max_tokens, temperature, onToken(textSoFar), signal, system }  (OpenAI-style messages: {role, content}) */
(function (w) {
  'use strict';
  var ENDPOINT = 'https://glow-up-gemini.replit.app/nvidia/chat';
  var MODELS = [
    { id: 'nvidia/nemotron-3.5-super-vl-120b-a12b', label: 'Nemotron 3.5 Super 120B (main)' },
    { id: 'nvidia/nemotron-3.5-lightning-30b-a3b', label: 'Nemotron 3.5 Lightning 30B (fast)' }
  ];
  function fillSelect(sel) {
    if (!sel) return; sel.innerHTML = '';
    MODELS.forEach(function (m, i) { var o = document.createElement('option'); o.value = m.id; o.textContent = m.label; if (!i) o.selected = true; sel.appendChild(o); });
  }
  function norm(m) { return (m || []).map(function (x) { return { role: x.role === 'model' ? 'assistant' : x.role, content: typeof x.content === 'string' ? x.content : String(x.content == null ? '' : x.content) }; }); }
  async function chat(messages, o) {
    o = o || {}; var msgs = norm(messages); if (o.system) msgs.unshift({ role: 'system', content: o.system });
    var body = { model: o.model || MODELS[0].id, messages: msgs, max_tokens: Math.min(Math.max(o.max_tokens || 16000, 200), 32000),
                 temperature: o.temperature == null ? 0.3 : o.temperature, stream: !!o.onToken, chat_template_kwargs: { enable_thinking: false } };
    var r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: o.signal });
    if (!r.ok) { var e = new Error(r.status === 401 ? 'AI service is not enabled for public use yet (401).' : r.status === 429 ? 'Too many requests, please wait a moment (429).' : 'AI service error (' + r.status + ').'); e.status = r.status; throw e; }
    if (!body.stream) { var j = await r.json(); var t = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content; if (!t) throw new Error('Empty answer.'); return t; }
    var rd = r.body.getReader(), dec = new TextDecoder(), buf = '', out = '';
    for (;;) {
      var s = await rd.read(); if (s.done) break; buf += dec.decode(s.value, { stream: true }); var parts = buf.split('\n'); buf = parts.pop();
      for (var i = 0; i < parts.length; i++) {
        var l = parts[i]; if (l.indexOf('data:') !== 0) continue; var d = l.slice(5).trim(); if (!d || d === '[DONE]') continue;
        try { var c = JSON.parse(d).choices[0]; var piece = c && c.delta && c.delta.content; if (piece) { out += piece; o.onToken(out); } } catch (x) { /* ignore broken chunk */ }
      }
    }
    if (!out.trim()) throw new Error('Empty answer.'); return out;
  }
  w.NV = { ENDPOINT: ENDPOINT, MODELS: MODELS, DEFAULT: MODELS[0].id, fillSelect: fillSelect, chat: chat };
})(window);
