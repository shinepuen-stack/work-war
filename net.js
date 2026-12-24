// Online rooms. On an ordinary web page two browsers talk directly (WebRTC, introduced to each
// other by the free PeerJS service), so nobody signs in. On claude.ai the page's own rooms are used.
const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/+esm', PRE = 'huaron-office-', MAXP = 5;
const wait = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]), fail = m => Object.assign(new Error(m), { code: m });
export const onClaude = !!window.claude?.use;

async function peerRoom(code, host, onLost) {
  const { Peer } = await import(LIB), me = host ? PRE + code.toLowerCase() : undefined, peer = new Peer(me), all = new Map(); let mine = {}, over = false, up = null, seq = 0;
  const opened = await wait(new Promise((ok, no) => { peer.on('open', ok); peer.on('error', e => no(fail(e.type === 'unavailable-id' ? 'taken' : 'network'))); }), 12000).catch(e => { peer.destroy(); throw e; }); if (!opened) { peer.destroy(); throw fail('network'); }
  const id = opened, lost = () => { if (!over) { over = true; close(); onLost(); } }, tell = c => { if (c.open && (c.dataChannel?.bufferedAmount || 0) < 65536) { try { c.send({ q: ++seq, p: mine }); } catch {} } };
  const wire = c => {
    c.on('data', d => { const was = all.get(c.peer); if (!was || !d || typeof d !== 'object' || !Number.isFinite(d.q) || d.q <= was.q || typeof d.p !== 'object' || !d.p) return; const p = d.p; if (host) { delete p.h; delete p.g; } was.q = d.q; was.presence = p; was.updatedAt = Date.now(); });
    const gone = () => { if (all.get(c.peer)?.c === c) all.delete(c.peer); if (!host) lost(); }; c.on('close', gone); c.on('error', gone);
  };
  const add = c => { all.set(c.peer, { peer: c.peer, c, q: 0, presence: {}, updatedAt: Date.now(), sameTab: false }); tell(c); };
  if (host) peer.on('connection', c => { c.on('open', () => { if (all.size >= MAXP) { c.close(); return; } wire(c); add(c); }); });
  else {
    up = peer.connect(PRE + code.toLowerCase(), { serialization: 'json' });
    const ok = await wait(new Promise((y, n) => { up.on('open', () => { wire(up); add(up); y(true); }); up.on('error', () => n(fail('network'))); peer.on('error', e => n(fail(e.type === 'peer-unavailable' ? 'noroom' : 'network'))); }), 15000).catch(e => { peer.destroy(); throw e; }); if (!ok) { peer.destroy(); throw fail('blocked'); }
  }
  peer.on('disconnected', () => { if (!over && !peer.destroyed) { try { peer.reconnect(); } catch {} } }); // only the introducer dropped; friends stay connected
  const iv = setInterval(() => { for (const [k, v] of all) { if (Date.now() - v.updatedAt > 9000) { all.delete(k); v.c.close(); if (!host) lost(); } else tell(v.c); } }, 1000);
  function close() { over = true; clearInterval(iv); removeEventListener('pagehide', close); peer.destroy(); }
  addEventListener('pagehide', close);
  return {
    presence: async patch => { mine = JSON.parse(JSON.stringify({ ...mine, ...patch })); for (const v of all.values()) tell(v.c); },
    peers: () => [{ peer: id, presence: mine, updatedAt: Date.now(), sameTab: true }, ...all.values()], leave: async () => close(),
  };
}

export async function joinRoom(code, onLost, host) {
  let r = null;
  if (onClaude) {
    const room = await wait(window.claude.use('room'), 12000); if (!room) throw new Error('unavailable');
    r = await room.join('game-' + code.toLowerCase()); r.onPeers(() => {}, () => onLost());
  } else r = await peerRoom(code, host, onLost);
  return {
    code, send: patch => r.presence(patch).catch(() => {}), peers: () => r.peers().filter(p => p.kind !== 'agent'),
    me: () => r.peers().find(p => p.sameTab)?.peer ?? null, leave: () => r.leave().catch(() => {}),
  };
}
