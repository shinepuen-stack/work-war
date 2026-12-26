// Recorded sounds come in one packed file; until it has arrived (or if it never does) everything is synthesised.
import { EV } from './sim.js?v=12';
let ac = null, out = null, noise = null, on = true, next = 0, step = 0;
export function setSound(v) { on = v; if (out) out.gain.value = v ? 0.5 : 0; }
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = on ? 0.5 : 0; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  next = ac.currentTime + 0.1; setInterval(music, 90); bus = ac.createGain(); bus.connect(out); load();
  document.addEventListener('visibilitychange', () => { (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
}
for (const n of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, wake, { passive: true }); // browsers allow sound only after a touch

// ---- recorded sounds ----
let bus = null, bank = null, failed = false, want = '', room = false, song = null, air = null; const lastAt = {};
async function load() {
  try {
    const r = await fetch('sounds.bin' + new URL(import.meta.url).search); if (!r.ok) throw new Error('sounds ' + r.status); const all = await r.arrayBuffer(), n = new DataView(all).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, n))), b = {};
    for (const [k, h] of Object.entries(head)) {
      const at = 4 + n + h.o; let q;
      if (h.loop) { // music: cut to exactly whole bars so it repeats in time
        const m = await new Promise((ok, no) => { const p = ac.decodeAudioData(all.slice(at, at + h.n), ok, no); if (p) p.catch(no); }), d = m.getChannelData(0), sr = m.sampleRate; let on = 0; while (on < sr && Math.abs(d[on]) < 0.02) on++; on = Math.max(0, on - Math.round(sr * 0.004));
        const from = Math.round((h.from || 0) * sr), f = Math.min(from, 700); q = ac.createBuffer(m.numberOfChannels, from + Math.round(h.loop * sr), sr); // `from`: an opening heard once, before the part that repeats
        for (let c = 0; c < m.numberOfChannels; c++) { const w = q.getChannelData(c); w.set(m.getChannelData(c).subarray(on, on + q.length)); for (let i = 0; i < f; i++) { const u = i / f, z = q.length - f + i; w[z] = w[z] * (1 - u) + w[from - f + i] * u; } }
      } else { const v = new DataView(all, at, h.n), len = h.n >> 1; q = ac.createBuffer(1, len, h.sr); const d = q.getChannelData(0); for (let i = 0; i < len; i++) d[i] = v.getInt16(i * 2, true) / 32768; }
      b[k] = { q, g: h.g, from: h.from || 0 };
    }
    bank = b; tune();
  } catch (e) { failed = true; console.warn(e); }
}
function play(k, vol = 1, rate = 1, wait = 0, len = 0) { // false when the recording is not there
  const s = bank?.[k]; if (!s) return false; const t = ac.currentTime + wait; if (t - (lastAt[k] ?? -9) < 0.045) return true; lastAt[k] = t;
  const o = ac.createBufferSource(), g = ac.createGain(); o.buffer = s.q; o.playbackRate.value = rate; g.gain.value = s.g * vol; if (len) { g.gain.setValueAtTime(s.g * vol, t + len * 0.6); g.gain.linearRampToValueAtTime(0, t + len); } o.connect(g).connect(out); o.start(t); if (len) o.stop(t + len); return true;
}
function loop(k, vol, fade) { const s = bank?.[k]; if (!s) return null; const o = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; o.buffer = s.q; o.loop = true; o.loopStart = s.from; o.loopEnd = s.q.duration; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(s.g * vol, t + fade); o.connect(g).connect(bus); o.start(); return { k, stop() { const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + 0.5); o.stop(n + 0.55); } }; }
function tune() { // start what this screen should have, stop the rest
  if (!bank) return; if (song?.k !== want) { song?.stop(); song = want ? loop(want, 1, 0.15) : null; } if (room !== !!air) { air?.stop(); air = room ? loop('office', 0.35, 1.5) : null; }
}
export function scene(name, office) { if (name === want && office === room) return; want = name; room = office; if (ac) tune(); }
const duck = (to, sec) => { const t = ac.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(to, t); bus.gain.linearRampToValueAtTime(1, t + sec); };
// weapon: 0 keyboard, 1 binder, or undefined. true when a recording covered it
function recorded(e, r, weapon) {
  if (!bank) return false;
  if (e === EV.hit) return weapon === 1 ? play('slap', 0.95, r) : play('punch', 1.2, r);
  if (e === EV.bonk) { if (weapon === 0) play('keys', 1.5, r); tone(150 * r, 34, 0.28, 0.7); return play('heavy', weapon === 0 ? 0.6 : 1, r); }
  if (e === EV.ko) { duck(0.25, 1.4); tone(120, 24, 0.7, 1); play('heavy', 1.5, 0.78); return play('fall', 1, r, 0.28); }
  if (e === EV.jump) return play('jump', 0.24, r); if (e === EV.whoosh) return play('whoosh', 0.35, r * 1.1); if (e === EV.toss) return play('whoosh', 0.5, r * 0.75);
  if (e === EV.boom) { play('glass', 1, r); return false; } // and the synthesised blast on top
  if (e === 'scream') return play('scream', 0.55, 0.92 + Math.random() * 0.4, 0, 1.5); if (e === 'go') return play('bell', 0.7); return false;
}
function tone(f0, f1, len, vol = 0.3, type = 'sine', at = ac.currentTime) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len); o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.02); }
function hiss(f0, f1, len, vol = 0.3, at = ac.currentTime) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 0.8; b.frequency.setValueAtTime(f0, at); b.frequency.exponentialRampToValueAtTime(f1, at + len); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len); s.connect(b).connect(g).connect(out); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.02); }
export function sfx(e, weapon) {
  if (!ac || !on) return; const r = 0.9 + Math.random() * 0.2; if (recorded(e, r, weapon) || e === 'scream') return;
  if (e === EV.hit) { tone(190 * r, 48, 0.15, 0.85); tone(300 * r, 90, 0.08, 0.4, 'triangle'); hiss(3600, 900, 0.05, 0.6); }
  else if (e === EV.bonk) { tone(150 * r, 34, 0.32, 1.1); tone(420 * r, 70, 0.16, 0.5, 'triangle'); hiss(4200, 300, 0.13, 1); hiss(700, 120, 0.22, 0.5); }
  else if (e === EV.ko) { tone(120, 24, 0.75, 1.4); hiss(5000, 90, 0.45, 1.3); [880, 740, 587, 440].forEach((f, i) => tone(f, f * 0.8, 0.16, 0.16, 'square', ac.currentTime + 0.38 + i * 0.08)); }
  else if (e === EV.jump) tone(280 * r, 620 * r, 0.14, 0.18); else if (e === EV.whoosh) hiss(500, 1700, 0.13, 0.16);
  else if (e === EV.grab) tone(500 * r, 900 * r, 0.09, 0.22, 'triangle'); else if (e === EV.toss) { hiss(400, 2200, 0.25, 0.3); tone(330, 800, 0.2, 0.15); }
  else if (e === EV.splash) { hiss(900, 180, 0.7, 0.7); tone(700, 120, 0.45, 0.2); } else if (e === EV.boom) { hiss(600, 50, 0.9, 1.2); tone(140, 30, 0.6, 0.8); }
  else if (e === EV.spray) { hiss(5200, 2600, 0.45, 0.55); hiss(1800, 900, 0.4, 0.25); } else if (e === EV.print) { for (let i = 0; i < 9; i++) { tone(210 + (i % 3) * 60, 190, 0.07, 0.16, 'square', ac.currentTime + i * 0.16); hiss(2600, 1500, 0.1, 0.32, ac.currentTime + i * 0.16); } }
  else if (e === EV.warn) tone(180, 130, 0.25, 0.22, 'sawtooth'); else if (e === EV.fall) hiss(300, 70, 0.4, 0.5); else if (e === EV.pick) { tone(660, 660, 0.07, 0.2, 'square'); tone(990, 990, 0.1, 0.2, 'square', ac.currentTime + 0.07); }
  else if (e === 'tick') tone(520, 520, 0.12, 0.25, 'square'); else if (e === 'go') tone(1040, 1040, 0.35, 0.28, 'square'); else if (e === 'click') tone(700, 900, 0.06, 0.15, 'triangle');
  else if (e === 'win') [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 0.22, 'square', ac.currentTime + i * 0.12));
}
const n2f = n => 440 * Math.pow(2, (n - 69) / 12), BASS = [48, 48, 53, 53, 45, 45, 55, 55], TUNE = [76, 0, 79, 76, 0, 72, 74, 0, 77, 0, 81, 77, 0, 74, 72, 0, 76, 0, 72, 69, 0, 72, 76, 0, 74, 0, 79, 78, 79, 0, 71, 74];
function music() {
  if (document.hidden || !failed) { next = ac.currentTime + 0.1; return; }
  while (next < ac.currentTime + 0.25) { if (on) { const b = BASS[(step >> 2) % 8]; if (step % 2 === 0) tone(n2f(b - (step % 4 ? 0 : 12)), n2f(b - (step % 4 ? 0 : 12)), 0.16, 0.13, 'triangle', next); const m = TUNE[step % 32]; if (m) tone(n2f(m), n2f(m), 0.13, 0.04, 'square', next); hiss(6000, 7000, 0.03, step % 4 === 2 ? 0.06 : 0.025, next); } next += 60 / 138 / 2; step++; }
}
