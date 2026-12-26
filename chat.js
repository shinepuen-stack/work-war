// Chat bubbles, stickers and the taunt that pops up after knocking somebody out.
export const STICKERS = [ // words, clip, frame, mood, turn, two background colours
  ['ฮ่าๆๆๆ!', 'v2', 40, 'happy', 0.1, '#ffd43b', '#ffe680'], ['กระจอก!', 'punch', 6.5, 'angry', -0.1, '#ff7a5c', '#ff9f85'], ['ไปพักซะ~', 'wave', 24, 'happy', 0.2, '#5cc8ff', '#93dcff'], ['ง่ายจัง!', 'v4', 30, 'happy', 0.15, '#5fd39a', '#8fe6ba'],
  ['ฝากไว้ก่อน!', 'butt', 30, 'angry', 0.4, '#b48cff', '#cbb0ff'], ['โอ๊ยยย', 'hit', 14, 'ouch', 0.3, '#ff9db5', '#ffc0d0'], ['ขอลาออก…', 'hit', 22, 'ko', -0.25, '#a9b4c8', '#c6cfde'], ['นับถือๆ', 'v3', 20, 'happy', 0, '#ffb35c', '#ffcd8f'],
];
const QUICK = ['มาตีกัน!', 'รอแป๊บนึง', 'มาช่วยหน่อย!', 'ขออีกรอบ!'], CELL = 160, $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export const cleanText = t => (typeof t === 'string' ? t.replace(/[\p{Cc}\p{Cs}\p{Co}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) : '');
// [kind, value] from anywhere outside, or null. kind 0 is text, 1 a sticker
export const validSay = (k, v) => (k === 1 && Number.isInteger(v) && v >= 0 && v < STICKERS.length ? [1, v] : k === 0 && cleanText(v) ? [0, cleanText(v)] : null);

export class Chat {
  constructor({ view, sfx, onSay, typing }) {
    this.view = view; this.sfx = sfx; this.onSay = onSay; this.sheets = new Map(); this.bub = new Map(); this.last = 0; this.muted = false; this.me = null;
    STICKERS.forEach((s, k) => { const b = el('button', 'stk'); b.type = 'button'; b.setAttribute('aria-label', s[0]); b.onclick = () => { this.say(1, k); b.blur(); this.open(false); }; $('stks').append(b); });
    for (let k = 0; k < 4; k++) { const b = el('button', 'stk'); b.type = 'button'; b.setAttribute('aria-label', STICKERS[k][0]); b.onclick = () => { this.say(1, k); b.blur(); this.taunt(false); }; $('tstk').append(b); }
    for (const q of QUICK) { const b = el('button', 'seg', q); b.type = 'button'; b.onclick = () => { this.say(0, q); b.blur(); this.open(false); }; $('quick').append(b); }
    $('sayf').onsubmit = e => { e.preventDefault(); const t = cleanText($('sayt').value); if (t && !this.say(0, t)) return; $('sayt').value = ''; $('sayt').blur(); this.open(false); };
    $('sayt').onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { $('sayt').blur(); this.open(false); } }; $('sayt').onfocus = typing;
    $('talk').onclick = () => { $('talk').blur(); this.open($('tray').hidden); }; $('trayx').onclick = () => this.open(false);
    $('mute').onclick = () => { this.muted = !this.muted; this.drawMute(); if (this.muted) { for (const id of this.bub.keys()) if (id !== this.me) this.drop(id); $('log').replaceChildren(); } };
  }
  drawMute() { $('mute').textContent = this.muted ? 'เปิดข้อความคนอื่น' : 'ปิดข้อความคนอื่น'; $('mute').setAttribute('aria-pressed', this.muted); }
  reset() { for (const id of [...this.bub.keys()]) this.drop(id); $('log').replaceChildren(); this.open(false); this.taunt(false); }
  open(v, type) { if (v === !$('tray').hidden) return; $('tray').hidden = !v; $('log').classList.toggle('all', v); $('talk').setAttribute('aria-expanded', v); if (v) { this.taunt(false); this.fill($('stks'), this.look); if (type && !$('sayf').hidden) $('sayt').focus(); } else if (document.activeElement === $('sayt')) $('sayt').blur(); }
  say(k, v) { const now = performance.now(); if (now - this.last < 700) return false; this.last = now; this.onSay(k, v); return true; }
  sheet(a) { let c = this.sheets.get(a); if (!c) { if (this.sheets.size > 30) this.sheets.delete(this.sheets.keys().next().value); c = this.view.stickers(a, STICKERS, CELL); this.sheets.set(a, c); } return c; }
  has(a) { return this.sheets.has(a); }
  cut(a, k) { const c = el('canvas'); c.width = c.height = CELL; c.getContext('2d').drawImage(this.sheet(a), (k % 4) * CELL, (k >> 2) * CELL, CELL, CELL, 0, 0, CELL, CELL); return c; }
  fill(box, a) { if (a === undefined || box.lookOf === a) return; box.lookOf = a; [...box.children].forEach((b, k) => b.replaceChildren(this.cut(a, k))); }
  taunt(v, name) { clearTimeout(this.tt); $('taunt').hidden = !v; if (!v) return; $('tname').textContent = name ? `จัดการ${name}ได้แล้ว!` : 'จัดการได้แล้ว!'; this.fill($('tstk'), this.look); this.tt = setTimeout(() => this.taunt(false), 4500); }
  // m: {id, n: name, a: look, c: colour, k, v}
  show(m, log) {
    if (this.muted && m.id !== this.me) return; this.drop(m.id); const b = el('div', m.k ? 'say st' : 'say'); if (m.k) b.append(this.cut(m.a, m.v)); else b.textContent = m.v; b.style.setProperty('--c', m.c || 'var(--ink)'); b.hidden = true; $('says').append(b);
    this.bub.set(m.id, { b, t: setTimeout(() => this.drop(m.id), m.k ? 3200 : Math.min(7000, 3200 + m.v.length * 70)) }); this.sfx('pick');
    if (log) { const l = el('div', 'ln'), n = el('b', '', m.n); n.style.setProperty('--c', m.c || '#5a4660'); l.append(n, ' ' + (m.k ? `[${STICKERS[m.v][0]}]` : m.v)); $('log').append(l); while ($('log').childElementCount > 6) $('log').firstChild.remove(); setTimeout(() => l.classList.add('old'), 9000); }
  }
  drop(id) { const q = this.bub.get(id); if (q) { clearTimeout(q.t); q.b.remove(); this.bub.delete(id); } }
  // where(id, out) gives the spot above that person's head, or a place under their card with out[2] = 1
  place(where) { for (const [id, q] of this.bub) { const o = [0, 0, 0], ok = where(id, o); q.b.hidden = !ok; if (!ok) continue; const w = q.b.offsetWidth / 2 + 6, h = q.b.offsetHeight; q.b.classList.toggle('dn', !!o[2]); q.b.style.transform = `translate(${Math.max(w, Math.min(innerWidth - w, o[0])).toFixed(1)}px,${(o[2] ? o[1] : Math.max(h + 6, o[1])).toFixed(1)}px) translate(-50%,${o[2] ? 0 : -100}%)`; } }
}
