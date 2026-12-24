// Who people are (look codes, the office regulars) and how they move.
import { LINK, FOOT } from './sim.js';
import { THREE, V, Paint, toon, sph, HAIRS } from './kit.js';
import { BONES, J, TOPS, BOTTOMS, HATS, FACEWEAR, mat, faceMat, makePerson, tailsOf } from './folk.js';
import { CLIPS, DATA } from './moves.js';
export { THREE, Paint, toon, sph, LINK };

// ---- a look is 'y' + one base-36 digit per part ----
const HAIRC = [0x2a2230, 0x3d3833, 0x8a5638, 0xf2c25e, 0xff7a35, 0xc93636, 0xf57aa4, 0xb9a5ee, 0x8a55d6, 0x2f6fde, 0x2cc3a3, 0xc9ccd8];
const CLOTH = [0x3565c9, 0x34374a, 0xe5383b, 0xff9d5c, 0xf5c518, 0x2fa36b, 0x7fd6c2, 0x8a63d2, 0xff8fb4, 0x8a5a3c, 0xf4f1ea, 0x36446b];
const EYEC = ['#5c3a21', '#3f6272', '#1c7ed6', '#2b8a3e', '#c2255c', '#6d3fd4', '#c92a2a', '#d9860b'], SKINS = [0xffe8d8, 0xffdcc4, 0xf3c6a0, 0xe0a577, 0xc98a60, 0x8f5a3c];
const hex = n => '#' + n.toString(16).padStart(6, '0'), names = a => a.map(q => q[0]), cloth = CLOTH.map(hex);
export const TABS = ['หน้าตา', 'ผม', 'ชุด', 'ของแต่ง'];
export const PARTS = [ // what the maker offers, in code order; t = tab
  { t: 0, label: 'สีผิว', sw: SKINS.map(hex) }, { t: 0, label: 'รูปร่าง', opt: ['สมส่วน', 'อวบกลม', 'ผอมเพรียว'] },
  { t: 1, label: 'ทรงผม', opt: names(HAIRS) }, { t: 1, label: 'สีผม', sw: HAIRC.map(hex) },
  { t: 0, label: 'ทรงตา', opt: ['กลมใส', 'คมดุ', 'ง่วงนอน', 'ตาจุด', 'ตาประกาย', 'ตายิ้ม'] }, { t: 0, label: 'สีตา', sw: EYEC }, { t: 0, label: 'คิ้ว', opt: ['ปกติ', 'หนาเฉียง', 'คิ้วตก', 'ไม่มี'] }, { t: 0, label: 'ปาก', opt: ['ยิ้มบาง', 'ปากแมว', 'เฉยๆ', 'เขี้ยวเสน่ห์', 'เบะ'] }, { t: 0, label: 'แก้ม', opt: ['แก้มแดง', 'เรียบ', 'กระ', 'ไฝ', 'พลาสเตอร์', 'แผลเป็น'] },
  { t: 2, label: 'เสื้อ', opt: names(TOPS) }, { t: 2, label: 'สีเสื้อ', sw: cloth }, { t: 2, label: 'ท่อนล่าง', opt: names(BOTTOMS) }, { t: 2, label: 'สีท่อนล่าง', sw: cloth }, { t: 2, label: 'รองเท้า', opt: ['ผ้าใบ', 'หุ้มข้อ', 'บูต', 'คัทชู', 'แตะ', 'เท้าเปล่า'] }, { t: 2, label: 'สีรองเท้า', sw: cloth },
  { t: 3, label: 'บนหัว', opt: names(HATS) }, { t: 3, label: 'สีของบนหัว', sw: cloth }, { t: 3, label: 'บนหน้า', opt: names(FACEWEAR) }, { t: 3, label: 'มือ', opt: ['มือเปล่า', 'พันผ้านักสู้', 'นวมชกมวย'] },
];
const size = p => (p.sw || p.opt).length, NP = PARTS.length, rx = new RegExp(`^y[0-9a-z]{${NP}}$`);
export const encode = v => 'y' + v.map(n => n.toString(36)).join('');
export const decode = c => [...c.slice(1)].map(d => parseInt(d, 36));
const pick = n => Math.floor(Math.random() * n);
export const randomLook = () => PARTS.map((p, k) => ((k === 15 || k === 17 || k === 18) && Math.random() < 0.55 ? 0 : k === 1 && Math.random() < 0.5 ? 0 : k === 2 ? pick(size(p) - 2 + (Math.random() < 0.2 ? 2 : 0)) : pick(size(p))));

const OFFICE = [ // colleagues who fill in as bots
  ['มะลิ', '#ffd3e0', [1, 0, 0, 6, 0, 4, 0, 0, 0, 5, 8, 2, 11, 3, 1, 0, 0, 0, 0]], ['ตะวัน', '#a9c8ff', [4, 0, 5, 0, 1, 0, 1, 3, 1, 3, 0, 0, 0, 3, 9, 2, 0, 0, 0]],
  ['ลูน่า', '#dccffb', [0, 2, 1, 7, 2, 5, 2, 2, 3, 6, 7, 0, 1, 0, 0, 3, 0, 0, 0]], ['ไคโตะ', '#b9ecd0', [1, 0, 7, 9, 1, 2, 0, 2, 1, 0, 0, 0, 1, 0, 4, 0, 0, 1, 0]],
  ['พุดดิ้ง', '#fff0b8', [0, 1, 2, 3, 0, 3, 0, 1, 0, 8, 9, 3, 9, 3, 9, 9, 2, 1, 0]], ['บอส', '#ffb8a3', [2, 1, 9, 11, 1, 0, 1, 4, 1, 3, 1, 0, 1, 3, 1, 0, 0, 3, 0]],
  ['บีท', '#a7f0df', [4, 0, 6, 10, 4, 2, 0, 3, 5, 4, 0, 1, 1, 2, 9, 1, 0, 0, 0]], ['ใบชา', '#d5f2c4', [1, 0, 4, 1, 1, 1, 1, 2, 4, 2, 2, 3, 11, 1, 2, 0, 0, 0, 1]],
];
function build(name, bg, v) { const [sk, bd, h, hc, es, ec, br, mo, mk, tp, tc, bt, bc, sh, sc, ht, hq, wr, hn] = v; return { name, bg, skin: SKINS[sk], build: bd, h, hair: HAIRC[hc], eyes: es, eye: EYEC[ec], brow: br, mouth: mo, mark: mk, top: tp, tc: CLOTH[tc], bottom: bt, bc: CLOTH[bc], shoe: sh, sc: CLOTH[sc], hat: ht, hc: CLOTH[hq], wear: wr, hand: hn }; }
export const CAST = OFFICE.map(o => build(...o));
const good = c => rx.test(c) && decode(c).every((n, i) => n < size(PARTS[i]));
// anything from storage or the network goes through here: a colleague's number, or a well-formed look
export const validLook = v => (Number.isInteger(v) && v >= 0 && v < CAST.length ? v : typeof v === 'string' && good(v) ? v : 0);
export function upgrade(c) { // looks saved by the earlier maker
  if (typeof c !== 'string' || !/^x[0-9a-c]{10}$/.test(c)) return c; const [sk, h, hc, es, ec, o, oc, ex, wr, sh] = decode(c), [tp, bt] = [[3, 0], [8, 2], [2, 0], [5, 2], [4, 0], [6, 0], [7, 1], [1, 3], [2, 2], [10, 3]][o] || [0, 0];
  const v = [sk, 0, h, hc, es, ec, es === 1 ? 1 : 0, 0, 0, tp, oc, bt, o === 1 || o === 0 ? oc : 11, 0, [2, 0, 1, 4, 5, 8, 9][sh] ?? 0, [0, 0, 1, 2, 3, 0, 4, 5, 6][ex] ?? 0, 2, ex === 1 ? 1 : ex === 5 ? 3 : 0, wr]; return good(encode(v)) ? encode(v) : c;
}
const looks = new Map();
export function look(a) { if (typeof a === 'number') return CAST[a]; let c = looks.get(a); if (!c) { const v = decode(a); looks.set(a, (c = build('พนักงานใหม่', '#' + new THREE.Color(CLOTH[v[10]]).lerp(new THREE.Color(0xffffff), 0.65).getHexString(), v))); } return c; }

// ---- posable figure: works out joints, then moves the mannequin's bones ----
const X = V(), Y = V(), Z = V(), M = new THREE.Matrix4(), H = new THREE.Matrix4(), T1 = V(), T2 = V(), K = V(), A1 = V(), A2 = V(), A3 = V(), PO = V(), Q = new THREE.Quaternion(), E = new THREE.Euler(), Q2 = new THREE.Quaternion(), ONE = V(1, 1, 1), DOWN = V(0, -1, 0);
const side = (v, i) => V(v.x * (i ? 1 : -1), v.y, v.z), JT = Object.fromEntries(Object.entries(J).map(([k, v]) => [k, [side(v, 0), side(v, 1)]])), ID = BONES.map(() => new THREE.Matrix4());
const seg = (a, b) => [0, 1].map(i => { const d = JT[b][i].clone().sub(JT[a][i]); return { u: JT[a][i], len: d.length(), q: new THREE.Quaternion().setFromUnitVectors(d.normalize(), DOWN) }; }), SEG = { a: seg('sh', 'el'), b: seg('el', 'wr'), l: seg('hip', 'kn'), k: seg('kn', 'an') };
// a frame of a recorded move, blended between samples; mir swaps left and right
const FPS = 20, SA = new Float32Array(28), SL = new Float32Array(28), CQ = new THREE.Quaternion(), CT = V(), PC = V(), IDQ = new THREE.Quaternion();
function sample(out, key, f, loop, mir) {
  const [at, n] = CLIPS[key], last = n - 1; f = loop ? ((f % last) + last) % last : Math.max(0, Math.min(last, f)); const i = Math.floor(f), u = f - i, a = (at + i) * 28, b = (at + Math.min(last, i + 1)) * 28;
  for (let k = 0; k < 24; k++) { const j = mir ? (k + 12) % 24 : k; out[k] = ((DATA[a + j] * (1 - u) + DATA[b + j] * u) / 100) * (mir && k % 3 === 0 ? -1 : 1); }
  for (let k = 0; k < 4; k++) out[24 + k] = ((DATA[a + 24 + k] * (1 - u) + DATA[b + 24 + k] * u) / 120) * (mir && (k === 1 || k === 2) ? -1 : 1);
}
const track = (t, ...p) => { for (let i = 2; i < p.length; i += 2) if (t < p[i]) return p[i - 1] + ((p[i + 1] - p[i - 1]) * (t - p[i - 2])) / (p[i] - p[i - 2]); return p[p.length - 1]; }; // (time, frame) pairs
const ARM = 0.37, LEG = 0.385;
const made = new Map(); // the regulars keep their geometry; made-to-order people are thrown away with the figure
export class Chibi {
  constructor(ci) {
    this.ci = ci; const c = (this.cfg = look(ci)), G = () => new THREE.Object3D(); this.root = new THREE.Group(); let g = made.get(ci); if (!g) { g = makePerson(c); if (typeof ci === 'number') made.set(ci, g); else this.own = g; }
    this.bones = {}; const list = BONES.map(n => { const b = (this.bones[n] = new THREE.Bone()); b.matrixAutoUpdate = false; this.root.add(b); return b; }); this.sk = new THREE.Skeleton(list, ID);
    const skin = (geo, m) => { const o = new THREE.SkinnedMesh(geo, m); o.bind(this.sk, new THREE.Matrix4()); o.frustumCulled = false; this.root.add(o); return o; }; skin(g.body, mat).castShadow = true; this.face = skin(g.face, faceMat(c, 'calm')); this.face.renderOrder = 1;
    this.hair = new THREE.Group(); this.hair.matrixAutoUpdate = false; this.root.add(this.hair); this.tails = tailsOf(c); for (const m of this.tails) this.hair.add(m);
    this.body = G(); this.head = G(); this.arm = [[G(), G()], [G(), G()]]; this.leg = [[G(), G()], [G(), G()]];
    this.hp = [V(), V()]; this.fp = [V(), V()]; this.phase = Math.random() * 6; this.punchT = 1; this.arm1 = 0; this.pn = -1; this.lag = V(); this.fresh = true; this.blink = 2 + Math.random() * 3; this.breath = Math.random() * 6; this.happy = false; this.wave = false; this.last = V(); this.tw = 0; this.swing = 0; this.cq = new THREE.Quaternion(); this.was = {}; this.at = { ko: 9, up: 9, dive: 9, air: 0, stag: 9, toss: 9, joy: 0, wave: 0 }; this.cheer = 'v' + (1 + pick(4)); this.wa = this.wl = 0;
  }
  dispose() { this.sk.dispose(); for (const m of this.tails) m.geometry.dispose(); if (this.own) this.own.body.dispose(); }
  mood(m) { if (this.md !== m) { this.md = m; this.face.material = faceMat(this.cfg, m); } }
  drive(n, rest, pos, rot, sx = 1, sy = 1, sz = 1) { return this.bones[n].matrix.compose(pos, rot, ONE).multiply(H.makeScale(sx, sy, sz)).multiply(H.makeTranslation(-rest.x, -rest.y, -rest.z)); }
  // a: hip, b: head (world), f: {ko,ground,carry,held,dive,item,stagger}
  pose(a, b, yaw, f, pn, dt, t) {
    if (this.pn < 0) this.pn = pn; if (pn !== this.pn) { this.pn = pn; this.punchT = 0; this.arm1 ^= 1; }
    this.punchT += dt; const vx = dt > 0 ? (a.x - this.last.x) / dt : 0, vz = dt > 0 ? (a.z - this.last.z) / dt : 0, vy = dt > 0 ? (a.y - this.last.y) / dt : 0; this.last.copy(a);
    const sp = Math.min(6, Math.hypot(vx, vz)); this.sp = (this.sp || 0) + (sp - (this.sp || 0)) * Math.min(1, dt * 12); const loose = f.ko || f.held, run = loose ? 0 : Math.min(1, this.sp / 4);
    this.phase += dt * (4 + this.sp * 2.6) * (run > 0.05 ? 1 : 0); // short legs, quick steps
    Y.subVectors(b, a).normalize(); Z.set(Math.sin(yaw), 0, Math.cos(yaw)); X.set(Math.cos(yaw), 0, -Math.sin(yaw)); X.addScaledVector(Y, -X.dot(Y)); if (X.lengthSq() < 0.05) X.crossVectors(Y, Z); X.normalize(); Z.crossVectors(X, Y).normalize();
    Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); const s = this.fresh ? 1 : Math.min(1, dt * 26), pt = this.punchT, jab = pt < 0.28 ? Math.sin(Math.min(1, pt / 0.22) * Math.PI) : 0;
    // which recorded move plays: arms (ka), legs (kl), and how much the chest follows (wt)
    const A0 = this.at, W0 = this.was, up = (n, on) => { A0[n] = on && !W0[n] ? 0 : A0[n] + dt; W0[n] = on; }; const toss = W0.load && !(f.carry || f.item) && !f.ko && !f.held; A0.up = W0.ko && !f.ko ? 0 : A0.up + dt; A0.toss = toss ? 0 : A0.toss + dt; W0.load = f.carry || f.item; if (f.ko && !W0.ko) this.flat = Math.random() < 0.4;
    up('ko', !!f.ko); up('dive', !!f.dive); up('air', !f.ground); up('stag', !!f.stagger); up('joy', this.happy); up('wave', this.wave); let ka = 0, kl = 0, wt = 0, mir = false; const free = !f.carry && !f.item;
    const set = (key, fr, loop, w, legs = true, m = false) => { mir = m; sample(SA, key, fr, loop, m); ka = 1; wt = w; if (legs) { SL.set(SA); kl = 1; } };
    if (run > 0.05 && f.ground && !f.dive) { sample(SL, 'run', (this.phase / (Math.PI * 2)) * 11, true); SL[8] *= 1.35; SL[20] *= 1.35; SA.set(SL); /* a longer stride reads better from far away */ kl = run; wt = run; ka = run; }
    if (f.held) ka = kl = wt = 0; else if (f.ko) this.flat ? set('flat', track(A0.ko, 0, 8, 0.7, 28), false, 0) : set('ko', track(A0.ko, 0, 6, 0.8, 38, 1.4, 60), false, 0);
    else if (f.dive) set('butt', track(A0.dive, 0, 9, 0.14, 18, 0.5, 21), false, 0);
    else if (this.happy) set(this.cheer, A0.joy * FPS, true, 1); else if (this.wave) set('wave', A0.wave * FPS, true, 0.8);
    else if (pt < 0.5) set('punch', track(pt, 0, 4, 0.1, 8, 0.24, 12, 0.5, 20), false, 0.7, run < 0.3, !f.item && !!this.arm1);
    else if (A0.toss < 0.5) set('throw', track(A0.toss, 0, 28, 0.12, 33, 0.5, 46), false, 0.7, run < 0.3);
    else if (f.stagger && A0.up > 0.5) set('hit', track(A0.stag, 0, 7, 0.1, 13, 0.7, 34), false, 0.8, run < 0.3);
    else if (A0.up < 0.6 && f.ground) set('up', track(A0.up, 0, 14, 0.6, 58), false, 0.5);
    else if (!f.ground && A0.air > 0.06) a.y < -0.4 ? set('fall', A0.air * 1.6 * FPS, true, 0) : set('jump', track(A0.air, 0, 6, 0.35, 11, 0.8, 15), false, 0.35);
    if (!free && ka && !f.ko) ka = 0; if (this.fresh) { this.wa = ka; this.wl = kl; } else { const q = Math.min(1, dt * 18); this.wa += (ka - this.wa) * q; this.wl += (kl - this.wl) * q; } if (!ka) this.wa = 0; if (!kl) this.wl = 0;
    CQ.set(SA[24], SA[25], SA[26], SA[27]).normalize(); if (wt > 0) CQ.slerp(IDQ, 1 - wt); else CQ.identity(); this.cq.slerp(CQ, this.fresh ? 1 : 1 - Math.exp(-dt * 24));
    this.head.quaternion.slerp(Q, s); this.body.quaternion.copy(Q).multiply(this.cq); X.set(1, 0, 0).applyQuaternion(this.body.quaternion); Z.set(0, 0, 1).applyQuaternion(this.body.quaternion); const YB = PC.copy(Y); Y.set(0, 1, 0).applyQuaternion(this.body.quaternion); void YB;
    const bob = f.ground && !loose ? Math.abs(Math.sin(this.phase)) * 0.05 * run + Math.sin(t * 2.6 + this.breath) * 0.005 : 0; this.body.position.copy(a).addScaledVector(Y, bob); const pos = this.body.position;
    if (this.wl > 0.01 && f.ground && !loose) { let lo = 9; for (const o of [6, 18]) { const hx = (o === 6 ? 1 : -1) * J.hip.x; lo = Math.min(lo, X.y * (hx + SL[o] * LEG) + Y.y * (J.hip.y - FOOT + SL[o + 1] * LEG) + Z.y * SL[o + 2] * LEG); } const jump = this.happy ? Math.max(0, Math.sin(t * 9)) * 0.05 : Math.abs(Math.sin(this.phase)) * 0.04 * run; pos.y += (Math.max(-0.22, Math.min(0.12, J.an.y - FOOT - lo)) + jump) * this.wl; } // keep the lower foot on the floor
    const hip = T1.set(0, FOOT, 0), D = this.drive('torso', hip, pos, this.body.quaternion); this.drive('head', J.neck, T2.copy(J.neck).applyMatrix4(D), this.head.quaternion); this.hair.matrix.copy(this.bones.head.matrix);
    const L = (o, x, y, z) => o.copy(pos).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z), k = this.fresh ? 1 : 1 - Math.exp(-dt * (loose ? 13 : 34)), G = -FOOT;
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, sw = Math.sin(this.phase + (i ? Math.PI : 0)); let big = 1.12;
      if (f.carry) L(T1, 0.56 * sd, 0.72, 0.1); else if (f.dive) L(T1, 0.42 * sd, 0.12, -0.2);
      else if (f.ko) L(T1, 0.52 * sd, 0.36, 0.08); else if (f.held) L(T1, 0.52 * sd, 0.3 + Math.sin(t * 26 + i * 3) * 0.2, 0.18);
      else if (f.item && i === 0) L(T1, -0.42 + jab * 0.3, 0.14 + (pt < 0.12 ? 0.35 : 0), 0.24 + jab * 0.34);
      else if (jab && i === this.arm1 && !f.item) { L(T1, 0.08 * sd, 0.3, 0.16 + jab * 0.74); big = 1.12 + jab * 0.55; } else if (pt < 0.6 && !f.item) L(T1, 0.2 * sd, 0.26, 0.3);
      else if (this.wave && i) L(T1, 0.6 + Math.sin(t * 9) * 0.05, 0.52, 0.14); else if (this.happy) L(T1, 0.6 * sd, 0.62 + Math.sin(t * 10) * 0.05, 0.08);
      else if (!f.ground) L(T1, 0.52 * sd, 0.42, 0.05); else L(T1, (0.37 - 0.05 * run) * sd, 0.05 + (Math.abs(sw) * 0.05 + 0.06) * run, 0.05 - sw * 0.24 * run);
      const A = SEG.a[i], F = SEG.b[i], o = i ? 0 : 12, wa = this.wa * (jab && i === this.arm1 && !f.item ? 1 - jab : 1); A1.copy(A.u).applyMatrix4(D);
      if (wa > 0) { // recorded hand place, kept outside the big head and the round belly
        let hx = J.sh.x * sd + SA[o] * ARM, hy = J.sh.y - FOOT + SA[o + 1] * ARM, hz = SA[o + 2] * ARM; const dy = hy - 0.98, d = Math.hypot(hx, dy, hz); if (d < 0.68) { const q = 0.68 / (d || 1); hx *= q; hy = 0.98 + dy * q; hz *= q; } if (hy < 0.34) { const e = Math.hypot(hx / 0.36, hz / 0.36); if (e < 1) { hx /= e || 1; hz /= e || 1; } } L(CT, hx, hy, hz); T1.lerp(CT, wa);
      } this.hp[i].lerp(T1, k); const r = Math.max(1, Math.min(1.75, this.hp[i].distanceTo(A1) / (A.len + F.len) * 1.002)), thin = 1 / Math.sqrt(r); // arms stretch on a big reach
      PO.copy(Z).multiplyScalar(-1).addScaledVector(X, sd * 0.7).addScaledVector(Y, -0.25); if (wa > 0.5) PO.multiplyScalar(0.12).addScaledVector(X, SA[o + 3]).addScaledVector(Y, SA[o + 4]).addScaledVector(Z, SA[o + 5]); this.limb(this.arm[i], A1, this.hp[i], A.len * r, F.len * r, PO);
      this.drive('a' + i, A.u, this.arm[i][0].position, Q.copy(this.arm[i][0].quaternion).multiply(A.q), r, thin, thin); Q.copy(this.arm[i][1].quaternion).multiply(F.q); this.drive('b' + i, F.u, this.arm[i][1].position, Q, r, thin, thin); this.drive('h' + i, JT.wr[i], this.hp[i], Q, big, big, big);
      let pitch = 0; if (f.held) L(T1, 0.13 * sd, G + 0.12, 0.05 + Math.sin(t * 22 + i * 3) * 0.16); else if (f.ko) L(T1, 0.19 * sd, G + 0.08, 0.05); else if (f.dive) L(T1, 0.12 * sd, G + 0.08, -0.1 - i * 0.06);
      else if (!f.ground) { L(T1, 0.13 * sd, G + 0.17 + i * 0.05, i ? -0.12 : 0.12); pitch = 0.4; }
      else { const up = Math.max(0, Math.cos(this.phase + (i ? Math.PI : 0))); L(T1, (0.13 - 0.02 * run) * sd, G + J.an.y - bob + up * 0.12 * run, J.an.z + sw * 0.22 * run); pitch = -sw * 0.5 * run; }
      const U = SEG.l[i], W = SEG.k[i], wl = this.wl; if (wl > 0) { const q = i ? 6 : 18; L(CT, J.hip.x * sd + SL[q] * LEG, J.hip.y - FOOT + SL[q + 1] * LEG, SL[q + 2] * LEG); T1.lerp(CT, wl); } this.fp[i].lerp(T1, k); A1.copy(U.u).applyMatrix4(D); const lr = Math.max(0.8, Math.min(1.25, this.fp[i].distanceTo(A1) / (U.len + W.len))); this.limb(this.leg[i], A1, this.fp[i], U.len * lr * 1.004, W.len * lr * 1.004, wl > 0.5 ? PO.copy(Z).multiplyScalar(0.25).addScaledVector(X, SL[i ? 9 : 21]).addScaledVector(Y, SL[i ? 10 : 22]).addScaledVector(Z, SL[i ? 11 : 23]) : PO.copy(Z).addScaledVector(X, sd * 0.2));
      this.drive('l' + i, U.u, this.leg[i][0].position, Q.copy(this.leg[i][0].quaternion).multiply(U.q), 1, lr, 1); this.drive('k' + i, W.u, this.leg[i][1].position, Q.copy(this.leg[i][1].quaternion).multiply(W.q), 1, lr, 1); this.drive('f' + i, JT.an[i], this.fp[i], Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)).multiply(Q2.setFromEuler(E.set(loose || f.dive ? 0.5 : pitch, sd * 0.22 * (1 - run), 0))));
    }
    // hair and capes trail behind movement
    T1.set(vx, vy * 0.6, vz).applyQuaternion(Q.copy(this.head.quaternion).invert()); this.lag.lerp(T1, Math.min(1, dt * 8));
    for (const m of this.tails) m.rotation.set(Math.max(-0.3, Math.min(0.9, this.lag.z * 0.12)) + Math.sin(t * 2.3) * 0.03, 0, Math.max(-0.5, Math.min(0.5, -this.lag.x * 0.12)) + Math.sin(t * 1.9) * 0.03);
    this.swing += (Math.max(-0.05, Math.min(1.1, this.lag.z * 0.2)) - this.swing) * Math.min(1, dt * 9); this.bones.cape.matrix.copy(D).multiply(H.makeTranslation(0, J.cape.y, J.cape.z)).multiply(H.makeRotationX(this.swing + Math.sin(t * 2.2) * 0.03 + Math.sin(t * 13) * 0.06 * run)).multiply(H.makeTranslation(0, -J.cape.y, -J.cape.z));
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 4;
    this.mood(f.ko ? 'ko' : f.stagger || f.held ? 'ouch' : this.happy ? 'happy' : pt < 0.5 || f.dive || f.carry ? 'angry' : this.blink < 0 ? 'blink' : 'calm'); this.fresh = false;
  }
  limb([up, lo], from, to, l1, l2, pole) { // two-bone reach; pulls `to` in if it is too far
    A2.subVectors(to, from); let d = A2.length() || 1e-3; A2.divideScalar(d); const far = (l1 + l2) * 0.999; if (d > far) { d = far; to.copy(from).addScaledVector(A2, d); } d = Math.max(d, 0.06);
    const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)); A3.copy(pole).addScaledVector(A2, -pole.dot(A2)).normalize(); K.copy(from).addScaledVector(A2, q).addScaledVector(A3, h); this.aim(up, from, K); this.aim(lo, K, to);
  }
  aim(m, from, to) { const y = T2.subVectors(from, to).normalize(); A2.copy(X).addScaledVector(y, -X.dot(y)); if (A2.lengthSq() < 0.04) A2.copy(Z).addScaledVector(y, -Z.dot(y)); A2.normalize(); A3.crossVectors(A2, y); m.quaternion.setFromRotationMatrix(M.makeBasis(A2, y, A3)); m.position.copy(from); }
}
