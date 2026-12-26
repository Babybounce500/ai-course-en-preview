// Minimal signaling relay for Secure Call (room mode). Node >= 18, `npm i ws`.
// Relays connection setup between exactly two peers per room. Never sees audio/video.
// Run:  PORT=8787 ALLOW_ORIGIN=https://your-site.example node secure-call-server.js
// Put it behind TLS (wss://) in production, e.g. via your host's HTTPS.
const { WebSocketServer } = require('ws');
const PORT = +process.env.PORT || 8787;
const ALLOW = (process.env.ALLOW_ORIGIN || '').split(',').filter(Boolean); // empty = any origin
const rooms = new Map(); // room -> Set<ws>
const wss = new WebSocketServer({
  port: PORT, maxPayload: 64 * 1024,
  verifyClient: ({ origin }) => !ALLOW.length || ALLOW.includes(origin),
});
const send = (w, o) => w.readyState === 1 && w.send(JSON.stringify(o));
function leave(w) {
  const r = w.room; if (!r) return;
  const s = rooms.get(r); if (!s) return;
  s.delete(w); w.room = null;
  if (!s.size) rooms.delete(r); else s.forEach(p => send(p, { t: 'left' }));
}
wss.on('connection', (w) => {
  w.room = null; w.hits = 0;
  const tick = setInterval(() => (w.hits = 0), 1000);
  w.on('message', (raw) => {
    if (++w.hits > 50) return w.close(1008, 'rate');
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join' && !w.room && typeof m.room === 'string' && /^[\w-]{20,64}$/.test(m.room)) {
      const s = rooms.get(m.room) || new Set();
      if (s.size >= 2) return send(w, { t: 'full' });
      rooms.set(m.room, s); w.room = m.room;
      send(w, { t: 'joined', peers: s.size, polite: s.size === 0 });
      s.forEach(p => send(p, { t: 'peer' })); s.add(w);
    } else if (m.t === 'sig' && w.room) {
      rooms.get(w.room).forEach(p => p !== w && send(p, { t: 'sig', d: m.d }));
    } else if (m.t === 'leave') leave(w);
  });
  w.on('close', () => { clearInterval(tick); leave(w); });
  w.on('error', () => {});
});
console.log('Secure Call signaling on ws://localhost:' + PORT);
