// Who people are (look codes, the office regulars) and how they move.
import { LINK, FOOT } from './sim.js?v=13';
import { THREE, V, Paint, toon, sph, HAIRS } from './kit.js?v=13';
import { BONES, J, TOPS, BOTTOMS, HATS, FACEWEAR, SOLID, mat, faceMat, makePerson, tailsOf } from './folk.js?v=13';
import { CLIPS, DATA } from './moves.js?v=13';
export { THREE, Paint, toon, sph, LINK };

// ---- a look is 'y' + one base-36 digit per part ----
const HAIRC = [0x2a2230, 0x3d3833, 0x8a5638, 0xf2c25e, 0xff7a35, 0xc93636, 0xf57aa4, 0xb9a5ee, 0x8a55d6, 0x2f6fde, 0x2cc3a3, 0xc9ccd8];
const CLOTH = [0x3565c9, 0x34374a, 0xe5383b, 0xff9d5c, 0xf5c518, 0x2fa36b, 0x7fd6c2, 0x8a63d2, 0xff8fb4, 0x8a5a3c, 0xf4f1ea, 0x36446b, 0xb89b5e];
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
// picking a civil servant's uniform sets the matching trousers or skirt, shoes and colours
export function dress(v, k) { if (k === 9 && v[9] > 10) { const col = v[9] === 11 ? 12 : 10; v[10] = v[12] = v[16] = col; v[11] = v[11] === 2 || v[11] === 3 ? 2 : 0; v[13] = 3; v[14] = 1; } }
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
// Recorded moves drive the whole body. A frame is 41 numbers: for the left then the right side the directions of
// upper arm, forearm, thigh, shin and foot (30), the torso's turn (4), the head's turn (4), the hips' place in leg lengths (3).
const FPS = 20, NV = 41, TV = new Float32Array(NV), RV = new Float32Array(NV), CT = V(), HC = V(), HU = V(), P0 = V(), P1 = V(), RQ = new THREE.Quaternion(), TQ = new THREE.Quaternion(), HQ = new THREE.Quaternion(), CQ = new THREE.Quaternion(), YUP = V(0, 1, 0), LEG = SEG.l[0].len + SEG.k[0].len, RISE = FOOT - J.hip.y;
function sample(out, key, f, loop, mir) { // mir swaps left and right
  const [at, n] = CLIPS[key], last = n - 1; f = loop ? ((f % last) + last) % last : Math.max(0, Math.min(last, f)); const i = Math.floor(f), u = f - i, a = (at + i) * NV, b = (at + Math.min(last, i + 1)) * NV;
  for (let k = 0; k < NV; k++) { const j = mir && k < 30 ? (k + 15) % 30 : k, v = (DATA[a + j] * (1 - u) + DATA[b + j] * u) / (k < 38 ? 120 : 60); out[k] = mir && (k < 30 ? k % 3 === 0 : k < 38 ? (k - 30) % 4 === 1 || (k - 30) % 4 === 2 : k === 38) ? -v : v; }
}
function blend(out, a, b, u) { for (const o of [30, 34]) if (a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3] < 0) for (let j = 0; j < 4; j++) a[o + j] *= -1; for (let k = 0; k < NV; k++) out[k] = a[k] + (b[k] - a[k]) * u; }
const track = (t, ...p) => { for (let i = 2; i < p.length; i += 2) if (t < p[i]) return p[i - 1] + ((p[i + 1] - p[i - 1]) * (t - p[i - 2])) / (p[i] - p[i - 2]); return p[p.length - 1]; }; // (time, frame) pairs
const flatDir = key => { const o = (CLIPS[key][0] + (key === 'up' ? 0 : CLIPS[key][1] - 1)) * NV + 30; P1.set(0, 1, 0).applyQuaternion(CQ.set(DATA[o], DATA[o + 1], DATA[o + 2], DATA[o + 3]).normalize()); return Math.atan2(P1.x, P1.z); }, LIE = { ko: flatDir('ko'), flat: flatDir('flat'), up: flatDir('up') }; // which way the head points when lying
const turnTo = (a, b, k) => a + ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * k, wave01 = (t, n) => (1 - Math.cos(t)) * 0.5 * n;
const made = new Map(); // finished geometry by look; the regulars are kept, made-to-order people only while recent
function body(ci) { let g = made.get(ci); if (g) { made.delete(ci); made.set(ci, g); } else { g = makePerson(look(ci)); g.n = 0; made.set(ci, g); let own = [...made].filter(([k]) => typeof k !== 'number'); for (const [k, q] of own.slice(0, Math.max(0, own.length - 10))) if (!q.n && k !== ci) { q.body.dispose(); made.delete(k); } } g.n++; return g; }
export const MOODS = ['angry', 'ouch', 'ko', 'blink', 'happy', 'calm'];
const LP = V(), OUT = V(), IQ = new THREE.Quaternion(), GU = V(), GP = V(), GX = V(), GZ = V(), GA = V(), GQ = new THREE.Quaternion();
export class Chibi {
  constructor(ci) {
    this.ci = ci; const c = (this.cfg = look(ci)), G = () => new THREE.Object3D(); this.root = new THREE.Group(); const g = (this.geo = body(ci));
    this.bones = {}; const list = BONES.map(n => { const b = (this.bones[n] = new THREE.Bone()); b.matrixAutoUpdate = false; this.root.add(b); return b; }); this.sk = new THREE.Skeleton(list, ID);
    const skin = (geo, m) => { const o = new THREE.SkinnedMesh(geo, m); o.bind(this.sk, new THREE.Matrix4()); o.frustumCulled = false; this.root.add(o); return o; }; skin(g.body, mat).castShadow = true; this.face = skin(g.face, faceMat(c, 'calm')); this.face.renderOrder = 1;
    this.hair = new THREE.Group(); this.hair.matrixAutoUpdate = false; this.root.add(this.hair); this.tails = tailsOf(c); for (const m of this.tails) this.hair.add(m);
    this.body = G(); this.head = G(); this.arm = [[G(), G()], [G(), G()]]; this.leg = [[G(), G()], [G(), G()]];
    this.hp = [V(), V()]; this.fp = [V(), V()]; this.phase = Math.random() * 6; this.punchT = 1; this.arm1 = 0; this.pn = -1; this.lag = V(); this.fresh = true; this.blink = 2 + Math.random() * 3; this.breath = Math.random() * 6; this.happy = false; this.wave = false; this.last = V(); this.tw = 0; this.swing = 0; this.cq = new THREE.Quaternion(); this.was = {}; this.at = { up: 9, dive: 9, air: 0, stag: 9, toss: 9, joy: 0, wave: 0 }; this.cheer = 'v' + (1 + pick(4)); this.calm = true; this.v = new Float32Array(NV); this.old = new Float32Array(NV); this.mix = 1; this.key = ''; this.psi = 0; this.ph = 0; this.gw = 1; this.ft = FOOT; this.cw = 0; this.koT = 0; this.sq = 0; this.sqT = 0; this.hc = V(); this.iw = 0;
  }
  dispose() { this.sk.dispose(); for (const m of this.tails) m.geometry.dispose(); this.geo.n--; }
  picture(m) { return faceMat(this.cfg, m).map; }
  bash(k) { this.sq = Math.max(this.sq, k); this.sqT = 0; } // the head squashes and springs back
  mood(m) { if (this.md !== m) { this.md = m; this.face.material = faceMat(this.cfg, m); } }
  drive(n, rest, pos, rot, sx = 1, sy = 1, sz = 1) { return this.bones[n].matrix.compose(pos, rot, ONE).multiply(H.makeScale(sx, sy, sz)).multiply(H.makeTranslation(-rest.x, -rest.y, -rest.z)); }
  // a: hip, b: head (world), f: {ko,ground,carry,held,dive,item,stagger}
  pose(a, b, yaw, f, pn, dt, t) {
    if (this.pn < 0) this.pn = pn; if (pn !== this.pn) { this.pn = pn; this.punchT = 0; this.arm1 ^= 1; }
    this.punchT += dt; const vx = dt > 0 ? (a.x - this.last.x) / dt : 0, vz = dt > 0 ? (a.z - this.last.z) / dt : 0, vy = dt > 0 ? (a.y - this.last.y) / dt : 0; this.last.copy(a);
    const sp = Math.min(6, Math.hypot(vx, vz)); this.sp = (this.sp || 0) + (sp - (this.sp || 0)) * Math.min(1, dt * 12); const loose = f.ko || f.held, run = loose ? 0 : Math.min(1, this.sp / 4);
    this.phase += dt * (4 + this.sp * 2) * (run > 0.03 ? 1 : 0); // short legs, quick steps
    Y.subVectors(b, a).normalize(); Z.set(Math.sin(yaw), 0, Math.cos(yaw)); X.set(Math.cos(yaw), 0, -Math.sin(yaw)); X.addScaledVector(Y, -X.dot(Y)); if (X.lengthSq() < 0.05) X.crossVectors(Y, Z); X.normalize(); Z.crossVectors(X, Y).normalize();
    Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); const fr = this.fresh, pt = this.punchT, lieH = Math.hypot(Y.x, Y.z), lie = Math.atan2(Y.x, Y.z);
    // timers since each thing began
    const A0 = this.at, W0 = this.was, up = (n, on) => { A0[n] = on && !W0[n] ? 0 : A0[n] + dt; W0[n] = on; }, load = !!(f.carry || f.item), woke = W0.ko && !f.ko, air = !f.ground;
    A0.push = W0.hug && !f.carry && !f.ko && !f.held && !f.stagger ? 0 : (A0.push ?? 9) + dt; W0.hug = !!f.carry; A0.shoved = W0.held && !f.held && f.stagger ? 0 : (A0.shoved ?? 9) + dt; W0.held = !!f.held; /* flung backwards, not face down */ A0.toss = W0.load && !load && A0.push > 0.5 && !f.ko && !f.held && pt > 0.5 ? 0 : A0.toss + dt; W0.load = load; A0.up = woke ? 0 : A0.up + dt; if (woke && lieH > 0.35) this.psi = lie - LIE.up; if (f.ko && !W0.ko) { this.koT = 0; this.flat = false; } W0.ko = !!f.ko;
    up('dive', !!f.dive); up('air', air); up('stag', !!f.stagger); up('joy', this.happy); up('wave', this.wave);
    // pick the move: key, frame; `legs` lets the running legs take over below the waist
    let key = '', legs = false, quick = 0.12; const go = (k, fr2, loop, l, m) => { sample(TV, k, fr2, loop, m); key = k + (m ? 'm' : ''); legs = !!l; }, rw = air || loose ? 0 : Math.min(1, this.sp / 2.4);
    if (this.force) go(...this.force);
    else if (f.held) { go('butt', 30 + wave01(t * 17, 5)); quick = 0.08; } // pinned: squirms on the spot
    else if (A0.push < 0.5 && !air) { go('butt', track(A0.push, 0, 30, 0.08, 36, 0.3, 34, 0.5, 30)); quick = 0.05; }
    else if (f.ko) { if (A0.air > 0.2 && air) { this.flat = true; this.koT = 0; } else if (!air) this.koT += dt; this.flat ? go('flat', track(this.koT, 0, 4, 0.3, 11, 0.9, 28)) : go('ko', track(this.koT, 0, 2, 0.7, 19, 1.3, 36, 2, 52)); quick = 0.1; }
    else if (f.dive || (A0.dive < 0.85 && rw < 0.5 && !air)) { go('butt', track(A0.dive, 0, 7, 0.1, 13, 0.2, 16, 0.45, 18, 0.85, 31)); quick = 0.07; }
    else if (this.happy) go(this.cheer, A0.joy * FPS, true); else if (this.wave) go('wave', A0.wave * FPS, true);
    else if (air && (a.y < -0.4 || f.stagger || (A0.air > 1.1 && vy < 0))) { go('fall', A0.air * 1.5 * FPS, true); quick = 0.2; }
    else if (pt < 0.62) { f.item ? go('throw', track(pt, 0, 27, 0.09, 32, 0.2, 38, 0.6, 47), false, true) : go('punch', track(pt, 0, 2, 0.08, 5, 0.18, 6.5, 0.4, 14, 0.62, 19), false, true, !!this.arm1); quick = 0.06; }
    else if (A0.toss < 0.6) { go('throw', track(A0.toss, 0, 28, 0.1, 33, 0.24, 38, 0.6, 47), false, true); quick = 0.06; }
    else if (A0.up < 1.1 && !air && !(rw > 0.5 && A0.up > 0.45)) { go('up', track(A0.up, 0, 0, 1.1, 75)); quick = 0.2; }
    else if (A0.stag < 0.8 && !air && (f.stagger || rw < 0.4)) { go('hit', track(A0.stag, 0, 6, 0.1, 12, 0.35, 20, 0.8, 34), false, true); quick = 0.06; }
    else if (air && A0.air > 0.05) { go('jump', track(A0.air, 0, 2, 0.1, 6, 0.3, 10, 0.55, 14), false); sample(RV, 'butt', 30, true); blend(TV, TV, RV, 0.45); } // a hop, not a star jump
    else { this.calm ? go('wave', wave01(t * 1.6 + this.breath, 3)) : go('butt', 30 + wave01(t * 3.2 + this.breath, 14)); key = 'idle'; if (rw > 0) { sample(RV, 'run', (this.phase / (Math.PI * 2)) * (CLIPS.run[1] - 1), true); blend(TV, TV, RV, rw); } }
    if (legs && rw > 0) { sample(RV, 'run', (this.phase / (Math.PI * 2)) * (CLIPS.run[1] - 1), true); for (const o of [0, 15]) for (let k = 6; k < 15; k++) TV[o + k] += (RV[o + k] - TV[o + k]) * rw; TV[39] += (RV[39] - TV[39]) * rw; }
    // cross-fade from whatever was showing when the move changed
    if (key !== this.key) { this.key = key; this.old.set(this.v); this.mix = fr || this.force ? 1 : 0; } this.mix = Math.min(1, this.mix + dt / quick); const v = this.v, e = this.mix; if (e < 1) blend(v, this.old, TV, e * e * (3 - 2 * e)); else v.set(TV);
    // turn the recording to face the right way; a body being held or flung follows the physics instead
    const ease = r => (fr ? 1 : 1 - Math.exp(-dt * r)); this.ph += ((f.held || (f.ko && A0.air > 0.1) || (A0.shoved < 0.6 && air) ? 1 : f.carry ? 0.9 : 0) - this.ph) * ease(14); this.gw += ((air ? 0 : 1) - this.gw) * ease(22); this.ft = fr ? FOOT : this.ft + Math.max(-4 * dt, Math.min(2.2 * dt, (f.ko ? 0.24 : FOOT) - this.ft));
    if (f.ko && !f.held) { if (lieH > 0.4) this.psi = turnTo(this.psi, lie - LIE[this.flat ? 'flat' : 'ko'], ease(9)); } else if (A0.up < 1.1) this.psi = turnTo(this.psi, yaw, ease(A0.up < 0.35 ? 1.5 : 7)); else this.psi = yaw;
    const ph = this.ph, gw = this.gw, floor = a.y - this.ft; CQ.set(v[30], v[31], v[32], v[33]).normalize(); RQ.setFromAxisAngle(YUP, this.psi); if (ph > 0.001) RQ.slerp(HQ.copy(CQ).invert().premultiply(Q), ph);
    TQ.copy(RQ).multiply(CQ); HQ.set(v[34], v[35], v[36], v[37]).normalize().premultiply(RQ); HU.set(0, 1, 0).applyQuaternion(HQ);
    const sway = this.happy || this.wave || this.force || pt < 0.62 ? 0.32 : 0, cl = q => Math.max(-sway, Math.min(sway, q * LEG)), hipY = Math.max(floor + 0.17, floor + J.an.y + v[39] * LEG + (key === 'idle' ? Math.sin(t * 2.6 + this.breath) * 0.004 : 0));
    P0.set(cl(v[38]), 0, cl(v[40])).applyQuaternion(RQ); P0.set(a.x + P0.x, a.y - RISE + (hipY - a.y + RISE) * gw, a.z + P0.z);
    Y.set(0, 1, 0).applyQuaternion(TQ); const ny = Math.min(0.72, (floor + 0.45 - P0.y - 0.5 * HU.y) / (J.neck.y - J.hip.y)); // the big head rests on the floor instead of sinking into it
    if (gw > 0.5 && ph < 0.5 && Y.y < ny) { const h = Math.hypot(Y.x, Y.z) || 1, q = Math.sqrt(1 - ny * ny) / h; P1.set(Y.x * q, ny, Y.z * q); TQ.premultiply(Q2.setFromUnitVectors(Y, P1)); }
    X.set(1, 0, 0).applyQuaternion(TQ); Y.set(0, 1, 0).applyQuaternion(TQ); Z.set(0, 0, 1).applyQuaternion(TQ); this.body.quaternion.copy(TQ); this.head.quaternion.copy(HQ);
    const pos = this.body.position.copy(P0).addScaledVector(Y, RISE).lerp(a, ph), D = this.drive('torso', T1.set(0, FOOT, 0), pos, TQ); this.sqT += dt; this.sq *= Math.exp(-dt * 7); const wob = this.sq * Math.cos(this.sqT * 30); this.drive('head', J.neck, T2.copy(J.neck).applyMatrix4(D), HQ, 1 + wob * 0.26, 1 - wob * 0.32, 1 + wob * 0.26); this.hair.matrix.copy(this.bones.head.matrix);
    HC.copy(J.neck).applyMatrix4(D).addScaledVector(HU, SOLID.hy - J.neck.y); this.hc.copy(HC); this.cw += ((f.carry ? 1 : 0) - this.cw) * ease(16); const dir = (o, k) => o.set(v[k], v[k + 1], v[k + 2]).normalize().applyQuaternion(RQ), ext = pt < 0.08 ? pt / 0.08 : Math.max(0, Math.min(1, 1 - (pt - 0.17) / 0.15));
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, o = i ? 0 : 15, A = SEG.a[i], F = SEG.b[i], hitArm = i === this.arm1 && !f.item && pt < 0.62 ? ext : 0; let big = 1.24 + hitArm * 0.55;
      // hand: along the recorded arm, a little longer when reaching up or striking so it shows past the big head
      A1.copy(A.u).applyMatrix4(D); dir(PO, o); dir(CT, o + 3); const long = 1.22 + 0.4 * Math.max(0, (PO.dot(HU) + CT.dot(HU)) / 2) + hitArm * 0.7; T1.copy(A1).addScaledVector(PO, A.len * long).addScaledVector(CT, F.len * long);
      if (!i) { this.iw += ((f.item && pt > 0.45 ? 1 : 0) - this.iw) * ease(14); if (this.iw > 0.01) T1.lerp(CT.copy(pos).addScaledVector(X, -0.47).addScaledVector(Y, 0.04).addScaledVector(Z, 0.2), this.iw); } // a held thing is kept at the side, clear of the head
      if (this.cw > 0.01) { T1.lerp(CT.copy(pos).addScaledVector(X, 0.36 * sd).addScaledVector(Y, 0.24 + 0.05 * sd).addScaledVector(Z, 0.92), this.cw); PO.lerp(P1.copy(X).multiplyScalar(sd), this.cw); } // arms round the other person
      const sh = A0.push < 0.4 ? Math.min(1, A0.push / 0.06) * Math.min(1, (0.4 - A0.push) / 0.2) : 0; if (sh > 0) T1.lerp(CT.copy(pos).addScaledVector(X, 0.2 * sd).addScaledVector(Y, 0.36).addScaledVector(Z, 1.0), sh);
      if (f.held) T1.lerp(CT.copy(pos).addScaledVector(X, 0.42 * sd).addScaledVector(Y, -0.12 + (f.ko ? 0 : Math.sin(t * 19 + i * 2) * 0.09)).addScaledVector(Z, 0.04), 0.9); // arms pinned to the sides
      const palm = this.geo.palm + (f.item && !i ? 0.05 : 0); for (let n = 0; n < 2; n++) { this.out(T1, palm, false, sd); this.out(T1, palm, true, sd); }
      if (gw > 0.5 && ph < 0.5) T1.y = Math.max(T1.y, floor + 0.08);
      this.hp[i].copy(T1); const r = Math.max(1, Math.min(1.85, this.hp[i].distanceTo(A1) / (A.len + F.len) * 1.002)), thin = 1 / Math.sqrt(r); this.limb(this.arm[i], A1, this.hp[i], A.len * r, F.len * r, PO);
      this.drive('a' + i, A.u, this.arm[i][0].position, Q.copy(this.arm[i][0].quaternion).multiply(A.q), r, thin, thin); Q.copy(this.arm[i][1].quaternion).multiply(F.q); this.drive('b' + i, F.u, this.arm[i][1].position, Q, r, thin, thin); this.drive('h' + i, JT.wr[i], this.hp[i], Q, big, big, big);
      // leg: thigh and shin exactly as recorded, foot kept out of the floor
      const U = SEG.l[i], W = SEG.k[i]; A1.copy(U.u).applyMatrix4(D); dir(PO, o + 6); dir(CT, o + 9); T1.copy(A1).addScaledVector(PO, U.len).addScaledVector(CT, W.len); if (gw > 0.5 && ph < 0.5) T1.y = Math.max(T1.y, floor + J.an.y); P0.copy(CT).negate();
      this.fp[i].copy(T1); const lr = Math.max(0.8, Math.min(1.25, T1.distanceTo(A1) / (U.len + W.len) > 0.99 ? T1.distanceTo(A1) / (U.len + W.len) : 1)); this.limb(this.leg[i], A1, this.fp[i], U.len * lr * 1.002, W.len * lr * 1.002, PO);
      this.drive('l' + i, U.u, this.leg[i][0].position, Q.copy(this.leg[i][0].quaternion).multiply(U.q), 1, lr, 1); this.drive('k' + i, W.u, this.leg[i][1].position, Q.copy(this.leg[i][1].quaternion).multiply(W.q), 1, lr, 1);
      dir(CT, o + 12); P0.addScaledVector(CT, -P0.dot(CT)); if (P0.lengthSq() < 0.02) P0.copy(Y).addScaledVector(CT, -Y.dot(CT)); P0.normalize(); this.drive('f' + i, JT.an[i], this.fp[i], Q.setFromRotationMatrix(M.makeBasis(P1.crossVectors(P0, CT), P0, CT)));
    }
    // hair and capes trail behind movement
    T1.set(vx, vy * 0.6, vz).applyQuaternion(Q.copy(this.head.quaternion).invert()); this.lag.lerp(T1, Math.min(1, dt * 8));
    for (const m of this.tails) m.rotation.set(Math.max(-0.3, Math.min(0.9, this.lag.z * 0.12)) + Math.sin(t * 2.3) * 0.03, 0, Math.max(-0.5, Math.min(0.5, -this.lag.x * 0.12)) + Math.sin(t * 1.9) * 0.03);
    this.swing += (Math.max(-0.05, Math.min(1.1, this.lag.z * 0.2)) - this.swing) * Math.min(1, dt * 9); this.bones.cape.matrix.copy(D).multiply(H.makeTranslation(0, J.cape.y, J.cape.z)).multiply(H.makeRotationX(this.swing + Math.sin(t * 2.2) * 0.03 + Math.sin(t * 13) * 0.06 * run)).multiply(H.makeTranslation(0, -J.cape.y, -J.cape.z));
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 4;
    this.mood(f.ko ? 'ko' : f.stagger || f.held ? 'ouch' : this.happy ? 'happy' : pt < 0.5 || f.dive || f.carry ? 'angry' : this.blink < 0 ? 'blink' : 'calm'); this.fresh = false;
  }
  // how deep a point is inside the head or the body (negative: outside); leaves the way out in OUT
  depth(p, pad, head) {
    const { cols, rows, y0, dy, tall } = SOLID, g = this.geo.solid; LP.subVectors(p, head ? this.hc : this.body.position).applyQuaternion(IQ.copy(head ? this.head.quaternion : this.body.quaternion).invert());
    const h = Math.hypot(LP.x, LP.z), c = ((Math.atan2(LP.x, LP.z) / (Math.PI * 2) + 1) % 1) * cols, c0 = Math.floor(c) % cols, c1 = (c0 + 1) % cols, u = c - Math.floor(c), T = head ? g.head : g.torso; let e, k = 1;
    if (head) e = Math.max(0, Math.min(tall - 1.001, (Math.atan2(LP.y, h) / Math.PI + 0.5) * (tall - 1))); else { e = (LP.y + FOOT - y0) / dy; k = Math.max(0, Math.min(1, 1 + e / 3, 1 + (rows - 1 - e) / 3)); e = Math.max(0, Math.min(rows - 1.001, e)); }
    const j = Math.floor(e), w = e - j, at = q => T[q * cols + c0] * (1 - u) + T[q * cols + c1] * u, r = at(j) * (1 - w) + at(j + 1) * w; if (k <= 0) return -1;
    if (head) OUT.copy(LP); else OUT.set(LP.x, 0, LP.z); const d = OUT.length(); if (d < 0.02) OUT.set(0, 0, 1); else OUT.divideScalar(d); OUT.applyQuaternion(IQ.invert()); return (r + pad) * (head ? 1 : k) - d;
  }
  out(p, pad, head, sd) { const d = this.depth(p, pad, head); if (d > 0) p.addScaledVector(OUT, d); }
  // puts a held thing (0 keyboard, 1 binder, 2 coffee) in the right hand, leaning away from the head and body
  grip(type, o, m, sw) {
    const q = this.body.quaternion, can = type === 4; if (can) type = 2; o.quaternion.copy(q); m.rotation.set(0, 0, 0); m.position.set(0, 0, 0); o.position.copy(this.hp[0]);
    if (type === 2) { GU.set(-0.55, 0, 0.83).applyQuaternion(q); GP.copy(this.hp[0]).addScaledVector(GU, 0.44); GP.y += 0.04; for (let n = 0; n < 3; n++) { this.out(GP, 0.36, false); this.out(GP, 0.36, true); } o.position.copy(GP); GP.sub(this.hp[0]).applyQuaternion(IQ.copy(q).invert()); m.rotation.y = can ? 0 : Math.atan2(GP.z, -GP.x); return; } // the handle points back at the hand
    const len = type ? 1.03 : 1.36, wx = type ? 0.09 : 0.27, wz = type ? 0.4 : 0.1; o.quaternion.multiply(GQ.setFromEuler(E.set(0.25 + sw, 0, 0.3)));
    for (let n = 0; n < 6; n++) { let far = 0.004, at = 0; GU.set(0, 1, 0).applyQuaternion(o.quaternion); GX.set(1, 0, 0).applyQuaternion(o.quaternion); GZ.set(0, 0, 1).applyQuaternion(o.quaternion);
      for (let k = 1; k <= 6; k++) for (const head of [true, false]) { const s = (len * k) / 6; GP.copy(o.position).addScaledVector(GU, s); let d = this.depth(GP, 0, head); d += Math.abs(OUT.dot(GX)) * wx + Math.abs(OUT.dot(GZ)) * wz + 0.02; if (d / s > far) { far = d / s; at = 1; GA.copy(OUT); } }
      if (!at) break; GP.crossVectors(GU, GA); if (GP.lengthSq() < 1e-4) GP.copy(GZ); o.quaternion.premultiply(GQ.setFromAxisAngle(GP.normalize(), Math.min(0.9, far))); }
  }
  limb([up, lo], from, to, l1, l2, pole) { // two-bone reach; pulls `to` in if it is too far
    A2.subVectors(to, from); let d = A2.length() || 1e-3; A2.divideScalar(d); const far = (l1 + l2) * 0.999; if (d > far) { d = far; to.copy(from).addScaledVector(A2, d); } d = Math.max(d, 0.06);
    const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)); A3.copy(pole).addScaledVector(A2, -pole.dot(A2)).normalize(); K.copy(from).addScaledVector(A2, q).addScaledVector(A3, h); this.aim(up, from, K); this.aim(lo, K, to);
  }
  aim(m, from, to) { const y = T2.subVectors(from, to).normalize(); A2.copy(X).addScaledVector(y, -X.dot(y)); if (A2.lengthSq() < 0.04) A2.copy(Z).addScaledVector(y, -Z.dot(y)); A2.normalize(); A3.crossVectors(A2, y); m.quaternion.setFromRotationMatrix(M.makeBasis(A2, y, A3)); m.position.copy(from); }
}
