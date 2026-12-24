// All sound is synthesised, so there are no files to load.
import { EV } from './sim.js?v=6';
let ac = null, out = null, noise = null, on = true, next = 0, step = 0;
export function setSound(v) { on = v; if (out) out.gain.value = v ? 0.5 : 0; }
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = on ? 0.5 : 0; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  next = ac.currentTime + 0.1; setInterval(music, 90);
}
function tone(f0, f1, len, vol = 0.3, type = 'sine', at = ac.currentTime) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len); o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.02); }
function hiss(f0, f1, len, vol = 0.3, at = ac.currentTime) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 0.8; b.frequency.setValueAtTime(f0, at); b.frequency.exponentialRampToValueAtTime(f1, at + len); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len); s.connect(b).connect(g).connect(out); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.02); }
export function sfx(e) {
  if (!ac || !on) return; const r = 0.9 + Math.random() * 0.2;
  if (e === EV.hit) { tone(190 * r, 48, 0.15, 0.85); tone(300 * r, 90, 0.08, 0.4, 'triangle'); hiss(3600, 900, 0.05, 0.6); }
  else if (e === EV.bonk) { tone(150 * r, 34, 0.32, 1.1); tone(420 * r, 70, 0.16, 0.5, 'triangle'); hiss(4200, 300, 0.13, 1); hiss(700, 120, 0.22, 0.5); }
  else if (e === EV.ko) { tone(120, 24, 0.75, 1.4); hiss(5000, 90, 0.45, 1.3); [880, 740, 587, 440].forEach((f, i) => tone(f, f * 0.8, 0.16, 0.16, 'square', ac.currentTime + 0.38 + i * 0.08)); }
  else if (e === EV.jump) tone(280 * r, 620 * r, 0.14, 0.18); else if (e === EV.whoosh) hiss(500, 1700, 0.13, 0.16);
  else if (e === EV.grab) tone(500 * r, 900 * r, 0.09, 0.22, 'triangle'); else if (e === EV.toss) { hiss(400, 2200, 0.25, 0.3); tone(330, 800, 0.2, 0.15); }
  else if (e === EV.splash) { hiss(900, 180, 0.7, 0.7); tone(700, 120, 0.45, 0.2); } else if (e === EV.boom) { hiss(600, 50, 0.9, 1.2); tone(140, 30, 0.6, 0.8); }
  else if (e === EV.warn) tone(180, 130, 0.25, 0.22, 'sawtooth'); else if (e === EV.fall) hiss(300, 70, 0.4, 0.5); else if (e === EV.pick) { tone(660, 660, 0.07, 0.2, 'square'); tone(990, 990, 0.1, 0.2, 'square', ac.currentTime + 0.07); }
  else if (e === 'tick') tone(520, 520, 0.12, 0.25, 'square'); else if (e === 'go') tone(1040, 1040, 0.35, 0.28, 'square'); else if (e === 'click') tone(700, 900, 0.06, 0.15, 'triangle');
  else if (e === 'win') [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 0.22, 'square', ac.currentTime + i * 0.12));
}
const n2f = n => 440 * Math.pow(2, (n - 69) / 12), BASS = [48, 48, 53, 53, 45, 45, 55, 55], TUNE = [76, 0, 79, 76, 0, 72, 74, 0, 77, 0, 81, 77, 0, 74, 72, 0, 76, 0, 72, 69, 0, 72, 76, 0, 74, 0, 79, 78, 79, 0, 71, 74];
function music() {
  if (document.hidden) { next = ac.currentTime + 0.1; return; }
  while (next < ac.currentTime + 0.25) { if (on) { const b = BASS[(step >> 2) % 8]; if (step % 2 === 0) tone(n2f(b - (step % 4 ? 0 : 12)), n2f(b - (step % 4 ? 0 : 12)), 0.16, 0.13, 'triangle', next); const m = TUNE[step % 32]; if (m) tone(n2f(m), n2f(m), 0.13, 0.04, 'square', next); hiss(6000, 7000, 0.03, step % 4 === 2 ? 0.06 : 0.025, next); } next += 60 / 138 / 2; step++; }
}
