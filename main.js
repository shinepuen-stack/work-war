// Menu, input, match flow and online play.
import { Sim, MAPS, F, EV, noInput, buildTiles } from './sim.js?v=13';
import { CAST, PARTS, TABS, look, validLook, upgrade, encode, decode, randomLook, dress } from './chars.js?v=13';
import { View, COLORS } from './view.js?v=13';
import { joinRoom, onClaude } from './net.js?v=13';
import { sfx, wake, setSound, scene } from './audio.js?v=13';
import { Chat, validSay } from './chat.js?v=13';

const $ = id => document.getElementById(id), GOAL = 3, MAX = 6;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const show = (id, v) => { $(id).hidden = !v; };
const coarse = matchMedia('(pointer: coarse)').matches; let touchSeen = false;
const view = new View($('c'), coarse), thumb = a => view.thumb(a); 
// ---- comic words on the big hits, and a count of stress let out ----
const WORDS = { 1: ['ลาออก!', 'หมดแรง…', 'ขอลาพัก!', 'เบิร์นเอาต์!'], 7: ['กาแฟหก!!', 'เดือดแล้ว!!'], 8: ['เดดไลน์!', 'แก้อีกรอบ!', 'ประชุมด่วน!', 'โอที!', 'งานเข้า!', 'ส่งวันนี้!', 'ตัดงบ!'], 14: ['กระดาษติด!', 'พิมพ์ 500 ชุด!', 'เครื่องรวน!'], 6: ['กลับบ้านก่อนนะ~', 'ตกงาน!', 'จมกองเอกสาร!'] };
let stress = 0;
view.onFall = () => sfx('scream');
view.onEvent = (ty, x, y, z, id) => {
  if (touchSeen && (ty === EV.hit || ty === EV.bonk || ty === EV.ko)) { const i = myIdx(); if (view.near([i], x, z)) { try { navigator.vibrate?.(ty === EV.ko ? [60, 30, 90] : ty === EV.bonk ? 45 : 20); } catch {} } }
  const bossy = ty === EV.print && G?.s?.m === 3; sfx(bossy ? EV.bonk : ty, ty === EV.hit || ty === EV.bonk ? view.armed(x, z) : undefined); if (ty === 0 || ty === 8) stress++; const w = bossy ? ['เข้ามาพบหน่อย!', 'ใครอยู่หน้าห้อง!?', 'เอกสารผิดอีกแล้ว!'] : WORDS[ty]; if (!w || $('words').childElementCount > 7) return;
  const q = [0, 0]; if (!view.point(x, Math.max(y, -1.5) + 0.9, z, q)) return; const e = el('div', 'word w' + ty, w[id % w.length]); e.style.left = Math.max(80, Math.min(innerWidth - 80, q[0])) + 'px'; e.style.top = Math.max(120, q[1]) + 'px'; e.style.setProperty('--r', ((id * 37) % 24) - 12 + 'deg'); $('words').append(e); setTimeout(() => e.remove(), 950);
};

// ---- saved choices ----
let save = {}; try { save = JSON.parse(localStorage.getItem('huaron') || '{}') || {}; } catch {}
const keep = () => { try { localStorage.setItem('huaron', JSON.stringify({ n: $('name').value, a: locals[0].a, bots, map: mapPick, tm: teams, tn: teamNames, snd: sound, my: customs })); } catch {} };
const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
let bots = int(save.bots, 0, 5, 3), mapPick = int(save.map, -1, MAPS.length - 1, -1), sound = save.snd !== false, sel = 0, teams = [0, 2, 3].includes(save.tm) ? save.tm : 0; // teams: 0 everyone for themselves, else people a side
const MAXMY = 12, tidy = (n, max = 12) => (typeof n === 'string' ? n.replace(/[\p{C}]/gu, '').trim().slice(0, max) : '');
const SIDES = [{ n: 'แผนกขาย', c: '#ff4d6d' }, { n: 'แผนกบัญชี', c: '#2f8bff' }];
const teamNames = [0, 1].map(k => tidy(save.tn?.[k])), sideName = k => (net && !isHost ? G?.tn?.[k] : teamNames[k]) || SIDES[k]?.n || ''; // the host's names are the ones everybody sees
const teamMode = () => (net && !isHost ? G?.tm || 0 : teams), myIdx = () => (G ? G.ro.findIndex(r => r.id === (net ? net.me() : 'p0')) : -1), colorOf = (r, i) => (r.t >= 0 ? SIDES[r.t].c : COLORS[i]);
// people made here: {n: name, c: look code}
const customs = (Array.isArray(save.my) ? save.my : []).map(m => ({ n: m?.n, c: upgrade(m?.c) })).filter((m, i, all) => typeof m.c === 'string' && validLook(m.c) === m.c && all.findIndex(q => q.c === m.c) === i).slice(0, MAXMY).map(m => ({ n: tidy(m.n) || 'พนักงานใหม่', c: m.c }));
const nameOf = a => customs.find(m => m.c === a)?.n || look(a).name;
let making = null, tab = 0, spin = 0.32, zoom = false; // making = {i: index in customs or -1, v: part numbers}
// everyone plays as someone they made; the regulars are only bots
const mine0 = customs.find(m => m.c === upgrade(save.a)) || customs[0], locals = [{ src: 'kb1', t: -1, a: mine0 ? mine0.c : encode(randomLook()) }];
$('name').value = typeof save.n === 'string' ? save.n.slice(0, 12) : '';

// ---- input: every source is {x, z, c:[jump, punch, grab, headbutt]} with press counters ----
const kb = { kb1: noInput(), kb2: noInput() }, down = new Set(), touch = noInput();
const BTN = { kb1: { Space: 0, KeyF: 1, KeyJ: 1, KeyG: 2, KeyK: 2, KeyH: 3, KeyL: 3 }, kb2: { ShiftRight: 0, Enter: 0, Comma: 1, Numpad1: 1, Period: 2, Numpad2: 2, Slash: 3, Numpad3: 3, Numpad0: 0 } };
const bump = (o, k) => { o.c[k] = (o.c[k] + 1) % 1000; };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; wake(); if (e.code === 'Escape' && !$('tray').hidden) return chat.open(false); if (e.code === 'Escape' && mode !== 'menu') return askQuit(true);
  if (mode !== 'menu' && G && !making && $('quit').hidden && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { // T or Enter to talk, 1 to 8 for a sticker
    if (e.code === 'KeyT' || (e.code === 'Enter' && net && e.target.tagName !== 'BUTTON')) { e.preventDefault(); down.clear(); return chat.open(true, true); }
    const d = /^Digit([1-8])$/.exec(e.code); if (d) { chat.taunt(false); return void chat.say(1, d[1] - 1); }
  }
  if (mode === 'menu' || !G || G.ph === 'lobby' || e.target.tagName === 'BUTTON' && e.code === 'Enter') return;
  if (/^(Arrow|Space|Slash|Enter)/.test(e.code)) e.preventDefault();
  if (e.repeat) return; down.add(e.code); for (const s of ['kb1', 'kb2']) if (e.code in BTN[s]) bump(kb[s], BTN[s][e.code]);
});
addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => down.clear());
// mouse, for the first player: left punches, right grabs or throws, the wheel button headbutts
let lastTouch = -1e9; addEventListener('touchstart', () => { lastTouch = performance.now(); }, { passive: true, capture: true });
const fighting = () => mode !== 'menu' && !!G && G.ph !== 'lobby' && G.ph !== 'over' && $('quit').hidden, onUi = e => !!e.target.closest?.('button,input,a,#pads,#tray,#taunt');
addEventListener('mousedown', e => { if (!fighting() || onUi(e) || performance.now() - lastTouch < 800) return; const k = [1, 3, 2][e.button]; if (k === undefined) return; e.preventDefault(); wake(); bump(kb.kb1, k); });
addEventListener('contextmenu', e => { if (fighting()) e.preventDefault(); });
const axis = (n, p) => (down.has(p) ? 1 : 0) - (down.has(n) ? 1 : 0);
const pads = {};
function pollPads() {
  let gp = []; try { gp = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch {}
  for (const g of gp) { if (!g || !g.connected) continue; const p = (pads[g.index] ??= { in: noInput(), was: [] }), b = k => !!g.buttons[k]?.pressed, now = [b(0), b(2) || b(7), b(1) || b(5), b(3)];
    const dz = v => (Math.abs(v) < 0.22 ? 0 : v); p.in.x = dz(g.axes[0] || 0) || (b(15) ? 1 : 0) - (b(14) ? 1 : 0); p.in.z = dz(g.axes[1] || 0) || (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    now.forEach((v, k) => { if (v && !p.was[k]) { bump(p.in, k); if (k === 0 && mode === 'menu' && !locals.some(l => l.src === 'pad' + g.index)) addLocal('pad' + g.index); } }); p.was = now; }
}
function readLocal(i) {
  const l = locals[i], solo = locals.length === 1; let parts = [];
  if (l.src === 'kb1') { kb.kb1.x = axis('KeyA', 'KeyD') || (solo ? axis('ArrowLeft', 'ArrowRight') : 0); kb.kb1.z = axis('KeyW', 'KeyS') || (solo ? axis('ArrowUp', 'ArrowDown') : 0); parts = [kb.kb1, touch, ...Object.keys(pads).filter(k => !locals.some(q => q.src === 'pad' + k)).map(k => pads[k].in)]; }
  else if (l.src === 'kb2') { kb.kb2.x = axis('ArrowLeft', 'ArrowRight'); kb.kb2.z = axis('ArrowUp', 'ArrowDown'); parts = [kb.kb2]; } else parts = [pads[l.src.slice(3)]?.in ?? noInput()];
  const o = noInput(); for (const p of parts) { if (Math.hypot(p.x, p.z) > Math.hypot(o.x, o.z)) { o.x = p.x; o.z = p.z; } p.c.forEach((v, k) => { o.c[k] += v; }); } return o;
}
{ // touch: the stick appears wherever the left thumb lands, buttons sit under the right thumb
  const zone = $('zone'), st = $('stick'), kn = $('knob'); let id = null, ox = 0, oy = 0, R = 60;
  const move = e => { let x = (e.clientX - ox) / R, y = (e.clientY - oy) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } touch.x = x; touch.z = y; kn.style.transform = `translate(${x * R * 0.8}px,${y * R * 0.8}px)`; };
  zone.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; wake(); id = e.pointerId; try { zone.setPointerCapture(id); } catch {} st.style.translate = ''; const r = st.getBoundingClientRect(), h = r.width / 2; R = h * 0.78; ox = Math.max(h + 4, e.clientX); oy = Math.min(innerHeight - h - 4, Math.max(h + 4, e.clientY)); st.style.translate = `${ox - r.left - h}px ${oy - r.top - h}px`; st.classList.add('on'); move(e); });
  const end = e => { if (e && e.pointerId !== id) return; id = null; touch.x = touch.z = 0; kn.style.transform = ''; st.style.translate = ''; st.classList.remove('on'); };
  zone.addEventListener('pointermove', e => e.pointerId === id && move(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, end); addEventListener('blur', () => end());
  document.querySelectorAll('#acts button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); wake(); bump(touch, +b.dataset.k); b.classList.add('dn'); try { navigator.vibrate?.(12); } catch {} }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('dn')); });
  addEventListener('contextmenu', e => { if (coarse && e.target.tagName !== 'INPUT') e.preventDefault(); }); addEventListener('gesturestart', e => e.preventDefault());
}
// phones: fill the screen, hold it sideways and keep it awake
const root = document.documentElement, standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true; let awake = null;
async function fullscreen() { if (!coarse && !touchSeen) return; try { if (!document.fullscreenElement && !standalone && root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' }); } catch {} try { await screen.orientation?.lock?.('landscape'); } catch {} }
async function stayAwake() { try { if (mode !== 'menu' && !awake && document.visibilityState === 'visible') { awake = await navigator.wakeLock?.request('screen'); awake?.addEventListener('release', () => { awake = null; }); } } catch {} }
document.addEventListener('visibilitychange', stayAwake); $('tall').onclick = () => document.body.classList.add('tall'); $('full').onclick = () => { wake(); fullscreen(); };
const syncFull = () => { show('full', coarse && !standalone && !!root.requestFullscreen && !document.fullscreenElement); show('home2', coarse && !standalone && !root.requestFullscreen && !onClaude); }; document.addEventListener('fullscreenchange', syncFull); syncFull();

// ---- state ----
// G is what everyone sees: ph 'lobby' | 'play' | 'end' | 'over', ro = roster, s = snapshot
let mode = 'menu', G = null, sim = null, order = [], timer = 0, net = null, isHost = false, hostPeer = null, guestWait = 0, busy = false, curRound = -1;
const cleanName = (n, a, max) => tidy(n, max) || nameOf(a);

function fillBots(ro, n) { const unused = i => !ro.some(r => r.a === i), free = [...CAST.map((_, i) => i).filter(unused).sort(() => Math.random() - 0.5), ...customs.map(m => m.c).filter(unused)]; /* your own people join first */ for (let k = 0; k < n && ro.length < MAX; k++) { const a = free.length ? free.pop() : Math.floor(Math.random() * CAST.length); ro.push({ id: 'bot' + k, n: 'บอท' + nameOf(a), a, b: 1, w: 0 }); } return ro; }
// puts people on the side they asked for while there is room, the rest wherever is emptier
function sideUp(ro, size) {
  const n = [0, 0], put = (r, t) => { r.t = t; n[t]++; }; for (const r of ro) r.t = -1;
  for (const r of ro) if ((r.want === 0 || r.want === 1) && n[r.want] < size) put(r, r.want); for (const r of ro) if (r.t < 0) put(r, n[0] <= n[1] ? 0 : 1); return ro;
}
const teamSize = ro => (ro.length > 4 ? 3 : teams);
function lineUp(ro) { // the people, plus the bots this mode needs
  if (!teams) { for (const r of ro) r.t = -1; return fillBots(ro, bots); }
  const size = teamSize(ro); fillBots(ro, size * 2 - ro.length); return sideUp(ro, size).sort((a, b) => a.t - b.t);
}
function startMatch(ro) {
  stress = 0;
  if (ro.length < 2) fillBots(ro, 1); order = MAPS.map((_, i) => i).sort(() => Math.random() - 0.5); G = { ph: 'play', ro, s: null, w: -1, rd: 0 }; newRound();
}
function newRound() { const m = mapPick >= 0 ? mapPick : order[G.rd % order.length]; G.rd++; G.ph = 'play'; G.w = -1; sim = new Sim(m, G.ro.map(r => ({ bot: !!r.b, team: r.t ?? -1 }))); G.s = sim.snapshot(); acc = 0; }
let acc = 0, sent = 0;
function hostTick(dt) {
  if (!sim) return; const peers = net ? new Map(net.peers().map(p => [p.peer, p.presence])) : null;
  const inputs = G.ro.map((r, i) => {
    if (r.b) return null; if (!net) return readLocal(r.l ?? 0); if (r.id === net.me()) return readLocal(0);
    const p = peers.get(r.id); if (!p) { if (++r.gone > 180) { r.b = 1; r.n = 'บอท' + r.n; sim.p[i].bot = true; } return null; } r.gone = 0;
    const v = Array.isArray(p.i) ? p.i.map(q => (Number.isFinite(q) ? q : 0)) : []; return v.length === 6 ? { x: v[0] / 100, z: v[1] / 100, c: v.slice(2) } : null;
  });
  const watching = G.ph === 'play' && sim.pre <= 0 && !G.ro.some((r, i) => !r.b && sim.p[i].alive);
  acc += Math.min(dt, 0.1) * (watching ? 2.2 : 1) * view.rate; // a solid hit holds time for a moment
  while (acc >= 1 / 60) { sim.step(1 / 60, inputs); acc -= 1 / 60; } G.s = sim.snapshot();
  if (G.ph === 'play') { const w = sim.winner(); if (w >= 0) { G.w = w; const t = G.ro[w].t; G.ro.forEach((r, i) => { if (i === w || (t >= 0 && r.t === t)) r.w++; }); G.ph = 'end'; timer = 2.8; sim.freeze = true; } }
  else if (G.ph === 'end') { if (timer > 1.6) sim.pre = 0; else sim.pre = 99; if ((timer -= dt) <= 0) { if (G.ro[G.w].w >= GOAL) G.ph = 'over'; else newRound(); } }
}
function lobbyRoster() { // host view of who is in the room
  const me = net.me(), hs = net.peers().filter(p => p.peer === me || (p.presence && p.presence.a !== undefined && !p.presence.h)); hs.sort((a, b) => (a.peer === me ? -1 : b.peer === me ? 1 : a.peer < b.peer ? -1 : 1));
  const ro = hs.slice(0, MAX).map(p => { const a = p.peer === me ? locals[0].a : validLook(p.presence.a); return { id: p.peer, n: cleanName(p.peer === me ? $('name').value : p.presence.n, a), a, b: 0, w: 0, t: -1, want: p.peer === me ? locals[0].t : int(p.presence.t, 0, 1, -1), gone: 0 }; });
  return teams ? sideUp(ro, teamSize(ro)) : ro;
}
function publish(now) {
  if (!net || now - sent < 32) return; sent = now;
  if (isHost) { const s = G.s && G.ph !== 'lobby' ? G.s : null; net.send({ h: 1, n: cleanName($('name').value, locals[0].a), a: locals[0].a, g: { ph: G.ph, w: G.w, rd: G.rd, bots, tm: teams, tn: teamNames, ro: G.ro.map(r => [r.id, r.n, r.a, r.b ? 1 : 0, r.w, r.t ?? -1]), s, c: talk } }); }
  else { const i = readLocal(0), key = [Math.round(i.x * 100), Math.round(i.z * 100), ...i.c]; const k2 = key.join() + $('name').value + locals[0].a + locals[0].t + '/' + outN; if (k2 !== publish.k) { publish.k = k2; net.send({ n: cleanName($('name').value, locals[0].a), a: locals[0].a, t: locals[0].t, i: key, c: outbox }); } }
}
// ---- talking: guests hand their words to the host, the host passes everyone's on ----
const chat = new Chat({ view, sfx, typing: () => down.clear(), onSay(k, v) { if (mode === 'menu') return; if (net && !isHost) { outbox.push([++outN, k, v]); if (outbox.length > 3) outbox.shift(); } else pass(net ? net.me() : 'p0', cleanName($('name').value, locals[0].a), k, v); } });
let outbox = [], outN = 0, talk = [], talkN = 0, seenN = -1, heard = new Map(), lobIds = [], beats = 0, gloat = 0, botBeat = [];
function resetTalk() { outbox = []; outN = talkN = 0; talk = []; seenN = -1; heard = new Map(); lobIds = []; chat.reset(); }
function pass(id, n, k, v) { talk.push([++talkN, id, n, k, v]); if (talk.length > 6) talk.shift(); hear(id, n, k, v); }
function hear(id, n, k, v) { const i = G?.ro.findIndex(r => r.id === id) ?? -1, r = G?.ro[i]; chat.show({ id, n, a: r ? r.a : locals[0].a, c: r ? colorOf(r, i) : '', k, v }, !!net); }
function relay(now) { // host: new words from each guest, a few at a time
  for (const p of net.peers()) { if (p.sameTab || !Array.isArray(p.presence?.c)) continue; let h = heard.get(p.peer); if (!h) heard.set(p.peer, (h = { q: 0, tok: 4, at: now })); h.tok = Math.min(4, h.tok + (now - h.at) / 900); h.at = now;
    for (const m of p.presence.c.slice(-3)) { if (!Array.isArray(m) || !Number.isInteger(m[0]) || m[0] <= h.q) continue; h.q = m[0]; const s = validSay(m[1], m[2]); if (!s || h.tok < 1) continue; h.tok--; const r = G.ro.find(q => q.id === p.peer); pass(p.peer, r ? r.n : cleanName(p.presence.n, validLook(p.presence.a)), s[0], s[1]); } }
}
function hearHost(c) { // guest: anything newer than what was already here on arrival
  if (!Array.isArray(c)) return; const l = c.slice(-6).filter(m => Array.isArray(m) && m.length === 5 && Number.isInteger(m[0])); if (seenN < 0) { seenN = l.reduce((a, m) => Math.max(a, m[0]), 0); return; }
  for (const m of l) { if (m[0] <= seenN) continue; seenN = m[0]; const s = validSay(m[3], m[4]); if (s) hear(String(m[1]), tidy(m[2], 16) || 'เพื่อน', s[0], s[1]); }
}
function botTalk(now) { // bots gloat now and then too
  const k = G.s.k; if (G.ph !== 'play') { botBeat = []; return; } G.ro.forEach((r, i) => { const was = botBeat[i] ?? 0; botBeat[i] = k[i]; if (!r.b || k[i] <= was || now < gloat || Math.random() > 0.4) return; gloat = now + 3500; setTimeout(() => { if (G?.ro.includes(r) && G.ph !== 'lobby') pass(r.id, r.n, 1, Math.floor(Math.random() * 4)); }, 600); });
}
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
function readHost(dt) { // everything from the host is checked before use
  const hs = net.peers().filter(p => p.presence?.h && !p.sameTab), h = hs.find(p => p.peer === hostPeer) || (hostPeer ? null : hs[0]);
  if (!h) { guestWait += dt; if (guestWait > (hostPeer ? 5 : 7)) leave(hostPeer ? 'หัวห้องออกไปแล้ว ห้องนี้ปิดแล้ว' : 'ไม่พบห้องรหัสนี้ เช็กรหัสกับเพื่อนอีกที'); return; }
  hostPeer = h.peer; guestWait = 0; const g = h.presence.g; if (!g || !Array.isArray(g.ro)) return;
  const ro = g.ro.slice(0, MAX).filter(Array.isArray).map(r => { const a = validLook(r[2]); return { id: String(r[0]), n: cleanName(r[1], a, 16), a, b: r[3] ? 1 : 0, w: int(r[4], 0, 9, 0), t: int(r[5], 0, 1, -1) }; });
  let s = g.s; const ok = s && int(s.m, 0, MAPS.length - 1, -1) >= 0 && Number.isFinite(s.t) && Number.isFinite(s.pre) && typeof s.tl === 'string' && s.tl.length === buildTiles(s.m).length && Array.isArray(s.p) && s.p.length === ro.length && s.p.every(p => nums(p, 11)) && Array.isArray(s.i) && s.i.length < 9 && s.i.every(p => nums(p, 7) && p[5] < MAX) && Array.isArray(s.e) && s.e.length < 20 && s.e.every(p => nums(p, 5)) && (s.k === undefined || nums(s.k, ro.length)) && (s.x === undefined || nums(s.x, 2));
  G = { ph: ok && ['play', 'end', 'over'].includes(g.ph) ? g.ph : 'lobby', ro, w: int(g.w, -1, ro.length - 1, -1), rd: int(g.rd, 0, 99, 0), bots: int(g.bots, 0, 5, 0), tm: [2, 3].includes(g.tm) ? g.tm : 0, tn: [0, 1].map(k => tidy(Array.isArray(g.tn) ? g.tn[k] : '')), s: ok ? s : null, stale: Date.now() - h.updatedAt > 2500 }; hearHost(g.c);
}

const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join('');
const WHY = { noroom: 'ไม่พบห้องรหัสนี้ เช็กรหัสกับเพื่อนอีกที', blocked: 'ต่อกับหัวห้องไม่ได้ เน็ตของฝั่งใดฝั่งหนึ่งอาจบล็อกอยู่ ลองสลับไปใช้เน็ตมือถือ', network: 'ต่อเน็ตไปห้องออนไลน์ไม่ได้ เช็กเน็ตแล้วลองใหม่' };
async function online(create) {
  if (busy) return; wake(); let code = create ? newCode() : $('code').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) { note('รหัสห้องเป็นตัวอักษรอังกฤษ 4 ตัว เช่น KXPM'); return; }
  busy = true; note(create ? 'กำลังเปิดห้อง…' : 'กำลังเข้าห้อง…'); const lost = () => leave(create ? 'หลุดจากห้อง ลองเข้าใหม่อีกครั้ง' : 'หัวห้องออกไปแล้ว หรือเน็ตหลุด ลองเข้าใหม่อีกครั้ง');
  for (let go = 0; ; go++) { try { net = await joinRoom(code, lost, create); break; } catch (e) { if (create && e.code === 'taken' && go < 4) { code = newCode(); continue; } busy = false; note(WHY[e.code] || (onClaude ? 'ออนไลน์ใช้ได้เมื่อเปิดหน้านี้บน claude.ai แบบล็อกอิน และเจ้าของเชิญคุณเข้ามาแล้ว ระหว่างนี้เล่นเครื่องเดียวกันได้เลย' : 'เชื่อมต่อไม่สำเร็จ ลองกดอีกครั้ง')); return; } }
  busy = false; note(''); resetTalk(); isHost = create; hostPeer = null; guestWait = 0; publish.k = ''; locals.length = 1; sel = 0; mode = 'online'; stayAwake(); sim = null; G = { ph: 'lobby', ro: [], w: -1, rd: 0, s: null }; ui();
}
function leave(msg) { resetTalk(); if (net) net.leave(); net = null; isHost = false; mode = 'menu'; G = null; sim = null; hostPeer = null; view.snap = true; ui(); note(msg || ''); }
const note = t => { $('note').textContent = t; };

// ---- interface ----
function addLocal(src) { if (locals.length >= 4) return; const used = locals.map(l => l.a), a = customs.map(m => m.c).find(c => !used.includes(c)); locals.push({ src, t: -1, a: a ?? encode(randomLook()) }); sel = locals.length - 1; bots = Math.min(bots, MAX - locals.length); sfx('pick'); if (!a && customs.length < MAXMY && !making) openMaker(-1, decode(locals[sel].a)); else ui(); }
const srcName = { kb1: 'คีย์บอร์ดซ้าย', kb2: 'คีย์บอร์ดขวา' };
function drawCast() {
  const box = $('cast'); box.replaceChildren();
  for (const a of customs.map(m => m.c)) { const b = el('button', 'pick'); b.type = 'button'; b.dataset.a = a; const im = el('img'); im.src = thumb(a); im.alt = ''; b.append(im, el('span', '', nameOf(a))); b.onclick = () => { wake(); sfx('click'); locals[sel].a = a; ui(); }; box.append(b); }
  if (customs.length < MAXMY) { const b = el('button', 'pick new'); b.type = 'button'; b.id = 'make'; b.append(el('i', '', '+'), el('span', '', 'สร้างเอง')); b.onclick = () => openMaker(-1); box.append(b); }
}
// ---- character maker ----
PARTS.forEach((p, k) => {
  const f = el('fieldset'), row = el('div', p.sw ? 'sws' : 'opts'); f.append(el('legend', '', p.label), row); (p.sw || p.opt).forEach((o, n) => { const b = el('button', p.sw ? 'sw' : 'seg', p.sw ? undefined : o); b.type = 'button'; if (p.sw) { b.style.background = o; b.setAttribute('aria-label', `${p.label} แบบที่ ${n + 1}`); } b.onclick = () => { sfx('click'); making.v[k] = n; dress(making.v, k); drawMaker(); }; row.append(b); }); $('parts').append(f);
});
TABS.forEach((n, k) => { const b = el('button', 'seg', n); b.type = 'button'; b.onclick = () => { sfx('click'); tab = k; drawMaker(); $('panel').scrollTop = 0; }; $('ptabs').append(b); });
{ // turn the figure round by dragging
  let from = null; const c = $('c'); c.addEventListener('pointerdown', e => { if (making) { from = e.clientX; try { c.setPointerCapture(e.pointerId); } catch {} } }); c.addEventListener('pointermove', e => { if (from !== null) { spin += (e.clientX - from) * 0.012; from = e.clientX; } }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { from = null; });
}
function drawMaker() { document.querySelectorAll('#parts fieldset').forEach((f, k) => { f.hidden = PARTS[k].t !== tab; [...f.lastChild.children].forEach((b, n) => b.setAttribute('aria-pressed', making.v[k] === n)); }); [...$('ptabs').children].forEach((b, k) => b.setAttribute('aria-pressed', k === tab)); }
function setZoom(z) { zoom = z; $('mzoom').textContent = z ? 'ดูทั้งตัว' : 'ซูมหน้า'; $('mzoom').setAttribute('aria-pressed', z); }
$('mzoom').onclick = () => { sfx('click'); setZoom(!zoom); };
function openMaker(i, v) { if (v === undefined) { wake(); sfx('click'); } tab = 0; spin = 0.32; setZoom(false); making = { i, v: i < 0 ? v ?? randomLook() : decode(customs[i].c) }; $('myname').value = i < 0 ? '' : customs[i].n; $('mtitle').textContent = i >= 0 ? 'แก้ตัวละคร' : !customs.length ? 'สร้างตัวคุณเองก่อน' : sel ? `สร้างตัวของ P${sel + 1}` : 'สร้างตัวละคร'; show('mback', customs.length > 0); $('mnote').textContent = ''; show('mdel', i >= 0); drawMaker(); ui(); $('panel').scrollTop = 0; }
$('edit').onclick = () => openMaker(customs.findIndex(m => m.c === locals[sel].a)); $('mrand').onclick = () => { sfx('click'); making.v = randomLook(); drawMaker(); }; $('mback').onclick = () => { making = null; ui(); };
$('msave').onclick = () => {
  const c = encode(making.v), m = { n: tidy($('myname').value) || 'พนักงานใหม่', c }, i = making.i; if (customs.some((q, k) => q.c === c && k !== i)) { $('mnote').textContent = 'มีตัวละครหน้าตาแบบนี้อยู่แล้ว ลองเปลี่ยนสักอย่าง'; return; }
  if (i < 0) customs.push(m); else { const was = customs[i].c; customs[i] = m; locals.forEach(l => { if (l.a === was) l.a = c; }); } locals[sel].a = c; making = null; sfx('win'); drawCast(); ui(); invited();
};
$('mdel').onclick = () => { const was = customs[making.i].c; customs.splice(making.i, 1); locals.forEach(l => { if (l.a === was) l.a = customs[0]?.c ?? encode(randomLook()); }); making = null; sfx('click'); drawCast(); ui(); if (!customs.length) openMaker(-1); };
drawCast();
[['สุ่มฉาก', -1], ...MAPS.map((m, i) => [m.name, i])].forEach(([n, v]) => { const b = el('button', 'seg', n); b.type = 'button'; b.dataset.v = v; b.onclick = () => { sfx('click'); mapPick = v; ui(); }; $('maps').append(b); });
[['ตัวใครตัวมัน', 0], ['ทีม 2v2', 2], ['ทีม 3v3', 3]].forEach(([n, v]) => { const b = el('button', 'seg', n); b.type = 'button'; b.dataset.v = v; b.onclick = () => { sfx('click'); teams = v; ui(); }; $('modes').append(b); });
SIDES.forEach((q, v) => { const b = el('button', 'seg'); b.type = 'button'; b.style.setProperty('--c', q.c); b.onclick = () => { wake(); sfx('click'); locals[sel].t = locals[sel].t === v ? -1 : v; ui(); }; $('sides').append(b);
  const f = $('tn' + v); f.value = teamNames[v]; f.style.setProperty('--c', q.c); f.oninput = () => { teamNames[v] = tidy(f.value); ui(); }; });
function ui() {
  const lob = mode === 'online' && G?.ph === 'lobby', menu = mode === 'menu'; if (!menu && !lob) making = null; const mk = !!making; show('maker', mk); show('mzoom', mk); show('castBox', !mk); show('panel', menu || lob); show('menuOnly', menu && !mk); show('menuTail', menu && !mk); show('lobbyOnly', lob && !mk); show('setup', !mk && (menu || (lob && isHost))); show('hud', !menu && !lob); show('pads', !menu && !lob && (coarse || touchSeen)); document.body.classList.toggle('ingame', !menu && !lob); show('talk', !menu && !mk); if (menu || mk) { chat.open(false); chat.taunt(false); } show('sayf', !!net); chat.me = net ? net.me() : 'p0'; chat.look = locals[0].a;
  [...$('cast').children].forEach(b => { if (b.dataset.a) b.setAttribute('aria-pressed', String(locals[sel].a) === b.dataset.a); }); [...$('maps').children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === mapPick)); $('who').textContent = nameOf(locals[sel].a); show('edit', customs.some(m => m.c === locals[sel].a));
  const people = menu ? locals.length : G?.ro.filter(r => !r.b).length || 1; if (teams === 2 && people > 4 && (menu || isHost)) teams = 3; [...$('modes').children].forEach(b => { b.setAttribute('aria-pressed', +b.dataset.v === teams); b.hidden = +b.dataset.v === 2 && people > 4; }); show('botrow', !teams); show('modeBox', !mk && (menu || lob)); show('modes', menu || isHost); show('teamNote', teamMode() > 0);
  show('sideBox', !mk && teamMode() > 0); $('sideOf').textContent = locals.length > 1 ? `ทีมของ P${sel + 1}` : 'ทีมของคุณ'; [...$('sides').children].forEach((b, k) => { b.setAttribute('aria-pressed', locals[sel].t === k); b.textContent = sideName(k); }); show('tnames', menu || isHost);
  const tabs = $('tabs'); tabs.replaceChildren(); if (menu) { if (locals.length > 1) locals.forEach((l, i) => { const b = el('button', 'tab', `P${i + 1} ${srcName[l.src] || 'จอย'}`); b.type = 'button'; b.style.setProperty('--c', COLORS[i]); b.setAttribute('aria-pressed', i === sel); b.onclick = () => { sel = i; ui(); }; tabs.append(b); if (i) { const x = el('button', 'tab x', 'เอาออก'); x.type = 'button'; x.setAttribute('aria-label', `เอา P${i + 1} ออก`); x.onclick = () => { locals.splice(i, 1); sel = 0; ui(); }; if (i === sel) tabs.append(x); } }); show('add2', !coarse && !locals.some(l => l.src === 'kb2')); }
  const lim = MAX - (menu ? locals.length : Math.max(1, G?.ro.filter(r => !r.b).length || 1)); bots = Math.min(bots, lim); if (menu && locals.length === 1) bots = Math.max(1, bots); $('bots').textContent = bots; keep(); $('snd').textContent = (innerHeight < 521 ? '' : 'เสียง: ') + (sound ? 'เปิด' : 'ปิด') + (innerHeight < 521 ? 'เสียงอยู่' : ''); hudKey = '';
}
addEventListener('touchstart', () => { if (!touchSeen) { touchSeen = true; ui(); } }, { passive: true });
$('minus').onclick = () => { bots = Math.max(0, bots - 1); sfx('click'); ui(); }; $('plus').onclick = () => { bots = Math.min(5, bots + 1); sfx('click'); ui(); };
$('add2').onclick = () => { wake(); addLocal('kb2'); }; $('name').oninput = keep; $('name').placeholder = 'ชื่อของคุณ';
$('play').onclick = () => { wake(); fullscreen(); resetTalk(); mode = 'local'; stayAwake(); view.snap = true; startMatch(lineUp(locals.map((l, i) => ({ id: 'p' + i, l: i, want: l.t, n: i ? `P${i + 1} ${nameOf(l.a)}` : cleanName($('name').value, l.a), a: l.a, b: 0, w: 0 })))); $('play').blur(); ui(); };
$('host').onclick = () => { fullscreen(); online(true); }; $('joinf').onsubmit = e => { e.preventDefault(); $('code').blur(); fullscreen(); online(false); }; $('go').onclick = () => { fullscreen(); view.snap = true; startMatch(lineUp(lobbyRoster())); $('go').blur(); ui(); }; $('back').onclick = () => leave();
const COPY = onClaude ? 'คัดลอกรหัส' : 'คัดลอกลิงก์ชวนเพื่อน'; $('copy').textContent = COPY; if (!onClaude) document.querySelector('claude-share')?.remove();
$('copy').onclick = () => { navigator.clipboard?.writeText(onClaude ? net?.code || '' : `${location.origin}${location.pathname}#${net?.code || ''}`).then(() => { $('copy').textContent = 'คัดลอกแล้ว'; setTimeout(() => { $('copy').textContent = COPY; }, 1500); }).catch(() => {}); };
$('snd').onclick = () => { wake(); sound = !sound; setSound(sound); ui(); }; setSound(sound);
function askQuit(v) { show('quit', v); if (v) $('stay').focus(); } $('exit').onclick = () => askQuit(true); $('stay').onclick = () => askQuit(false); $('leave').onclick = () => { askQuit(false); leave(); };
$('again').onclick = () => { if (net) { G = { ph: 'lobby', ro: [], w: -1, rd: 0, s: null }; sim = null; } else { G.ro.forEach(r => { r.w = 0; }); startMatch(G.ro); } $('again').blur(); ui(); }; $('home').onclick = () => leave();

const grabBtn = document.querySelector('#acts [data-k="2"]'), hitBtn = document.querySelector('#acts [data-k="1"]'); let hudKey = '', cards = [], tags = [], lastPh = '', lastPre = 0, rosterKey = '', prep = 0;
function hud() {
  const s = G.s, key = G.ro.map(r => r.id + r.n + r.a + r.b).join('|');
  if (key !== hudKey) { hudKey = key; const box = $('cards'); box.replaceChildren(); $('tags').replaceChildren(); tags = []; cards = G.ro.map((r, i) => { const c = el('div', 'card'); c.style.setProperty('--c', colorOf(r, i)); const im = el('img'); im.src = thumb(r.a); im.alt = ''; const d = el('div', 'inf'); const bar = el('i'), hp = el('div', 'hp'); hp.append(bar); const st = el('div', 'st'); for (let k = 0; k < GOAL; k++) st.append(el('b')); d.append(el('span', '', r.n), hp, st); c.append(im, d); box.append(c); const t = el('div', 'nt', r.n); t.style.setProperty('--c', colorOf(r, i)); if (r.t >= 0) t.classList.add('tm'); $('tags').append(t); tags.push(t); return { c, bar, st, hp: -1 }; }); }
  const mine = myIdx(), vs = G.ro.some(r => r.t >= 0), xy = [0, 0];
  s.p.forEach((p, i) => { const c = cards[i]; if (!c) return; const alive = !!(p[7] & F.alive), ko = !!(p[7] & F.ko); c.c.classList.toggle('dead', !alive); c.c.classList.toggle('ko', ko && alive); if (c.hp !== p[8]) { c.hp = p[8]; c.bar.style.width = Math.max(0, Math.min(100, p[8])) + '%'; } [...c.st.children].forEach((b, k) => b.classList.toggle('on', k < G.ro[i].w));
    const t = tags[i], q = G.ph === 'over' ? null : view.label(i, xy); t.hidden = !q; if (q) t.style.transform = `translate(-50%,-100%) translate(${xy[0].toFixed(1)}px,${xy[1].toFixed(1)}px)`; t.classList.toggle('me', i === mine); });
  let big = '', sub = ''; const pre = Math.ceil(s.pre / 1000);
  if (G.ph === 'play') { if (s.pre > 0) { big = String(Math.min(3, pre)); sub = vs ? `ยกที่ ${G.rd} · ${sideName(0)} ปะทะ ${sideName(1)}` : `ยกที่ ${G.rd} · ${MAPS[s.m].name}`; if (pre !== lastPre && pre <= 3) sfx('tick'); } else if (s.t < 800) { big = 'ลุย!'; if (lastPre > 0) sfx('go'); } else if (mine >= 0 && s.p[mine] && !(s.p[mine][7] & F.alive) && !G.ro.some((r, i) => !r.b && s.p[i][7] & F.alive)) sub = 'ตกตึกแล้ว ดูที่เหลือสู้กันต่อ'; else if (s.t > 95000) sub = 'หมดเวลา พื้นกำลังพังหมด!'; } lastPre = s.pre > 0 ? pre : 0;
  if (G.ph === 'end' && G.w >= 0) { big = `${vs ? sideName(G.ro[G.w].t) : G.ro[G.w].n} ชนะยกนี้`; } if (G.stale) sub = 'รอสัญญาณจากหัวห้อง…';
  if ($('big').textContent !== big) { $('big').textContent = big; $('big').classList.remove('pop'); void $('big').offsetWidth; $('big').classList.add('pop'); $('big').classList.toggle('long', big.length > 4); } if ($('sub').textContent !== sub) $('sub').textContent = sub;
  if (G.ph !== lastPh) { if (G.ph === 'end') sfx('win'); if (G.ph === 'over') { $('champ').textContent = vs ? `${sideName(G.ro[G.w]?.t)} คือทีมดีเด่น!` : `${G.ro[G.w]?.n || ''} คือพนักงานดีเด่น!`; const me = !net || isHost; show('again', me); $('again').textContent = net ? 'กลับไปที่ห้อง' : 'เล่นอีกครั้ง'; $('overNote').textContent = `ทั้งออฟฟิศระบายความเครียดไป ${stress} หมัด` + (me ? '' : ' · รอหัวห้องเริ่มเกมใหม่'); sfx('win'); } lastPh = G.ph; } show('over', G.ph === 'over'); show('pads', G.ph !== 'over' && (coarse || touchSeen)); const lift = mine >= 0 && s.p[mine] && s.p[mine][7] & F.carry ? 'ผลัก' : mine >= 0 && s.p[mine] && s.p[mine][7] & F.item ? 'ขว้าง' : 'กอด'; if (grabBtn.textContent !== lift) grabBtn.textContent = lift; const hitW = mine >= 0 && s.i.some(d => d[0] === 4 && d[5] === mine) ? 'พ่น' : 'ต่อย'; if (hitBtn.textContent !== hitW) hitBtn.textContent = hitW;
  { const q = mine >= 0 && G.ph === 'play' && s.p[mine], on = !!q && !!(q[7] & F.held) && !(q[7] & F.ko) && !!(q[7] & F.alive); show('free', on); if (on) chat.taunt(false); if (on) $('freeBar').style.width = q[10] + '%'; }
  { const k = s.k?.[mine] ?? 0; if (k < beats || G.ph !== 'play') beats = k; if (k > beats) { beats = k; if ($('tray').hidden && $('free').hidden) chat.taunt(true, G.ro[(k % 10) - 1]?.n); } if (G.ph === 'over') chat.taunt(false); }
  chat.place((id, o) => { const i = G.ro.findIndex(r => r.id === id); if (i < 0) return false; if (view.label(i, o)) { o[1] -= G.ph === 'over' ? 0 : 24; return true; } const b = cards[i]?.c.getBoundingClientRect(); if (!b) return false; o[0] = b.left + b.width / 2; o[1] = b.bottom + 6; o[2] = 1; return true; });
  if (s.pre > 0 && (prep = (prep + 1) % 14) === 0) { const r = G.ro.find(q => !chat.has(q.a)); if (r) chat.sheet(r.a); } // stickers are drawn during the countdown
  show('keys', !coarse && !touchSeen && G.rd === 1 && (s.pre > 0 || s.t < 9000) && G.ph === 'play'); show('keys2', locals.length > 1 && locals.some(l => l.src === 'kb2'));
}
function lobbyUi() {
  if (isHost) G.ro = lobbyRoster(); const me = net.me(), k = G.ro.map(r => r.id + r.n + r.a + r.t).join('|') + teamMode() + sideName(0) + '/' + sideName(1) + me + isHost + hostPeer; if (k === rosterKey) return; rosterKey = k; $('roomcode').textContent = net.code; const ul = $('roster'); ul.replaceChildren();
  G.ro.forEach((r, i) => { const li = el('li'); li.style.setProperty('--c', colorOf(r, i)); const im = el('img'); im.src = thumb(r.a); im.alt = ''; li.append(im, el('span', '', r.n + (r.id === me ? ' (คุณ)' : ''))); const tag = [r.t >= 0 ? sideName(r.t) : '', r.id === (isHost ? me : hostPeer) ? 'หัวห้อง' : ''].filter(Boolean).join(' · '); if (tag) li.append(el('em', '', tag)); ul.append(li); });
  show('go', isHost); $('lobNote').textContent = isHost ? (onClaude ? 'ส่งลิงก์หน้านี้กับรหัสให้เพื่อน ครบแล้วกดเริ่มได้เลย' : 'ส่งลิงก์ชวนเพื่อน กดแล้วเข้าห้องนี้เลย ไม่ต้องล็อกอิน เปิดหน้านี้ค้างไว้จนเล่นจบนะ') : hostPeer ? 'รอหัวห้องกดเริ่ม ระหว่างนี้เลือกตัวละครได้' : 'กำลังหาห้อง…'; ui();
}
const tlen = buildTiles(0).length, SPOT = [[0, 4.4], [1.45, 3.2], [-1.45, 3.1], [2.7, 2.2], [-2.7, 2.1], [0.1, 2.5]];
// the whole winning team, fallen or not, lines up in the office for the last picture
function teamPhoto(s, t) {
  const k = G.ro.flatMap((r, i) => (r.t === t ? [i] : [])), p = s.p.map((q, i) => { const n = k.indexOf(i), x = (n - (k.length - 1) / 2) * 1750, z = 3300; return n < 0 ? [0, -9000, 0, 0, -8000, 0, 0, 0, 0, 0, 0] : [x, 620, z, x, 1690, z, 0, F.alive | F.ground, 100, 0, 0]; });
  return { ...s, m: 0, t: 0, pre: 0, tl: '0'.repeat(tlen), i: [], x: [0, 0], p };
}
function menuSnap(n, yaw) { return { t: 0, pre: 0, m: 0, tl: '0'.repeat(tlen), i: [], e: [], p: SPOT.slice(0, n).map(([x, z]) => [x * 1000, 620, z * 1000, x * 1000, 1690, z * 1000, (((yaw ?? x * -0.1) + 6.283) % 6.283) * 100, F.alive | F.ground, 100, 0, 0]) }; }

// ---- frame loop ----
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; pollPads(); { const f = mode !== 'menu' && G && G.ph !== 'lobby' && G.s; scene(f && G.ph !== 'over' ? 'chase' : 'quirky', !!f && G.s.m !== 1); }
  if (net) { const was = G?.ph; if (isHost) { if (G.ph !== 'lobby') hostTick(dt); } else readHost(dt); if (net) publish(now); if (net && G && was !== G.ph && (was === 'lobby' || G.ph === 'lobby')) { rosterKey = ''; view.snap = true; ui(); } } else if (mode === 'local') hostTick(dt);
  if (net && isHost) relay(now); if (G?.s?.k && (mode === 'local' || isHost)) botTalk(now);
  if (mode === 'menu' || !G || G.ph === 'lobby' || !G.s) {
    if (mode === 'online' && G) lobbyUi(); let list = mode === 'online' && G?.ro.length ? G.ro.map(r => r.a) : locals.map(l => l.a); if (mode === 'online') { const i = G.ro.findIndex(r => r.id === net?.me()); lobIds = G.ro.map(r => r.id); if (i > 0) { list.unshift(list.splice(i, 1)[0]); lobIds.unshift(lobIds.splice(i, 1)[0]); } }
    else for (let i = 0; list.length < 5; i++) { const a = customs[i]?.c ?? i % CAST.length; if (!list.includes(a)) list.push(a); }
    if (making) list = [encode(making.v)]; curRound = -1; view.cast(list); view.frame(dt, menuSnap(list.length, making ? spin : undefined), 60, { menu: true, maker: !!making, close: zoom, wave: !making, noRing: true, happy: undefined }); if (mode === 'online' && !making) chat.place((id, o) => { const i = lobIds.indexOf(id); return i >= 0 && !!view.label(i, o); }); return;
  }
  if (curRound !== G.rd) { curRound = G.rd; view.lastEv = 0; view.key = ''; view.snap = true; lastPre = 0; lastPh = ''; }
  view.hum = G.ro.flatMap((r, i) => (r.b ? [] : [i])); view.tint = G.ro.map(colorOf); view.cast(G.ro.map(r => r.a)); const photo = G.ph === 'over' && G.ro[G.w]?.t >= 0; if (photo && !view.photo) view.snap = true; view.photo = photo; view.frame(dt, photo ? teamPhoto(G.s, G.ro[G.w].t) : G.s, net && !isHost ? 17 : 60, G.ph === 'over' || (G.ph === 'end' && G.w >= 0 && G.s.pre > 0) ? { happy: G.w, photo, side: G.ro[G.w]?.t >= 0 ? G.ro.flatMap((r, i) => (r.t === G.ro[G.w].t && (G.ph === 'over' || G.s.p[i]?.[7] & F.alive) ? [i] : [])) : undefined } : {}); hud();
}
// an invite link ends in #CODE: go straight in, once the visitor has a character
let invite = onClaude ? '' : (location.hash.match(/^#([a-z]{4})$/i)?.[1] || '').toUpperCase();
function invited() { if (!invite || making || net || mode !== 'menu') return; $('code').value = invite; invite = ''; history.replaceState(null, '', location.pathname + location.search); online(false); }
ui(); if (!customs.length) openMaker(-1, decode(locals[0].a)); if (invite && making) $('mnote').textContent = 'เพื่อนชวนเข้าห้องแล้ว สร้างตัวเสร็จกดบันทึก เดี๋ยวพาเข้าไปเลย'; 
view.onLost = gone => { $('err').textContent = gone ? 'มือถือหน่วยความจำเต็ม กำลังลดความละเอียด… ถ้าภาพไม่กลับมา ให้รีเฟรชหน้านี้' : ''; };
for (const n of ['error', 'unhandledrejection']) addEventListener(n, e => { const m = e.message || e.reason?.message; if (m && !/ResizeObserver|Script error/.test(m)) $('err').textContent = 'เกมสะดุด: ' + m.slice(0, 160); });
(async () => { // build the colleagues while the loading screen is up, so starting a match is instant
  for (let i = 0; i < CAST.length; i++) { $('load').textContent = `กำลังตอกบัตรเข้างาน… ${i + 1}/${CAST.length}`; await new Promise(r => setTimeout(r, 0)); view.thumb(i); }
  await new Promise(r => setTimeout(r, 0)); last = performance.now() - 16; frame(performance.now()); /* first picture, shaders and all, behind the loading screen */ await new Promise(r => setTimeout(r, 60)); show('load', false); invited();
})();
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__t = { view, frame, get G() { return G; }, get sim() { return sim; }, get net() { return net; }, kb, touch };
