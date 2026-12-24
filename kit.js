// Building blocks: soft two-tone materials, a mesh painter, hair, hats and cloth details.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180, PI = Math.PI;
const HR = 0.56; // hair and hats are modelled round a head of this radius

const ramp = new THREE.DataTexture(new Uint8Array([138, 205, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const mats = {};
export const toon = (color, opt = {}) => mats[color + JSON.stringify(opt)] ??= new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...opt });
// painted light: a clean edge between the lit colour and a lavender shade
const soft = s => { s.fragmentShader = s.fragmentShader.replace('#include <gradientmap_pars_fragment>', 'vec3 getGradientIrradiance(vec3 n, vec3 l) { return mix(vec3(.5, .4, .72), vec3(1.), smoothstep(.1, .16, dot(n, l))); }'); };
export const paintMat = new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }); paintMat.onBeforeCompile = soft; paintMat.customProgramCacheKey = () => 'soft';
// ---- geometry helpers ----
export class Paint { // merges coloured parts into one mesh; details (d) get no outline
  constructor(hair) { this.p = []; this.n = []; this.c = []; this.h = []; this.ix = []; this.ix2 = []; this.hair = hair; this.flag = 1; this.belly = 0; }
  add(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, ix = this.ix) {
    const g = geo.clone().applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)));
    const c = new THREE.Color(color), o = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, f = this.hair !== undefined && color === this.hair ? this.flag : this.plain || 0;
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(c.r, c.g, c.b); this.h.push(f); }
    if (g.index) for (const k of g.index.array) ix.push(k + o); else for (let i = 0; i < P.count; i++) ix.push(i + o);
    g.dispose(); return this;
  }
  d(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) { return this.add(geo, color, x, y, z, sx, sy, sz, rx, ry, rz, this.ix2); }
  geo(hair) {
    const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); if (hair) A('hf', this.h, 1); g.setIndex(this.ix.concat(this.ix2)); return g;
  }
  mesh(_ = true, hair = false) { const m = new THREE.Mesh(this.geo(hair), hair ? headMat : paintMat); m.castShadow = true; return m; }
}
export const sph = (r = 1, a = 24, b = 18) => new THREE.SphereGeometry(r, a, b);
const S = sph(1, 18, 12), SS = sph(1, 10, 7), CYL = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), CONE = (r, h, n = 20) => new THREE.ConeGeometry(r, h, n);
const TOR = (r, t, arc) => new THREE.TorusGeometry(r, t, 7, 26, arc), BOX = new THREE.BoxGeometry(1, 1, 1), CAP = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k);

// a flat lock or band swept along points; tapered to a tip unless `even`
function lock(pts, w, th, out, even) {
  const curve = new THREE.CatmullRomCurve3(pts), N = even === 2 ? 16 : 10, R = 7, pos = [], ix = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, c = curve.getPoint(t), tan = curve.getTangent(t), n = (out ? out.clone() : c.clone()).normalize();
    n.addScaledVector(tan, -n.dot(tan)).normalize(); const side = tan.clone().cross(n), k = even === true ? (i === 0 || i === N ? 0.6 : 1) : Math.pow(Math.max(0, 1 - Math.pow(t, even === 2 ? 1.7 : 2.2)), even === 2 ? 1 : 0.8) * (0.62 + 0.38 * Math.min(1, t * 4)) + 0.004;
    for (let j = 0; j < R; j++) { const a = (j / R) * PI * 2, q = c.clone().addScaledVector(side, Math.cos(a) * w * k).addScaledVector(n, Math.sin(a) * th * (even === true ? 1 : k)); pos.push(q.x, q.y, q.z); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + ((j + 1) % R); ix.push(a, a + R, b, b, a + R, b + R); }
  if (even === true) for (let j = 1; j < R - 1; j++) { ix.push(0, j, j + 1); const e = N * R; ix.push(e, e + j + 1, e + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  // make sure normals point outward for the ink hull
  const k = 5 * R, nn = V().fromBufferAttribute(g.attributes.normal, k), pp = V().fromBufferAttribute(g.attributes.position, k);
  if (nn.dot(pp.sub(curve.getPoint(5 / N))) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); }
  return g;
}
const band = (pts, w, th, out) => lock(pts, w, th, out, true);

// ---- head ----
// point on the head: az 0 = front, + = character's left; el in degrees
const at = (az, el, r = HR) => V(Math.sin(az * D) * Math.cos(el * D) * r, Math.sin(el * D) * r * 0.95, Math.cos(az * D) * Math.cos(el * D) * r);
const strand = (P, col, az0, el0, az1, el1, w, lift = 1.06, th = 0.05, tip = 1.04) =>
  P.add(lock([at(az0, el0, HR * lift), at((az0 * 2 + az1) / 3, (el0 * 2 + el1) / 3, HR * (lift + 0.05)), at((az0 + az1 * 2) / 3, (el0 + el1 * 2) / 3, HR * (lift + 0.05)), at(az1, el1, HR * tip)], w, th), col);
function chin(g) { // round skull, a flat face plane down to a small chin
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.min(1, Math.max(0, -y / (HR * 0.95))), f = t < 0.999 ? Math.sqrt((1 - t ** 2.7) / (1 - t * t)) : 1.16;
    p.setX(i, x * f * (1 - 0.34 * t ** 2.1)); p.setZ(i, z > 0 ? z * f * (1 - 0.1 * t) : z * (1 - 0.25 * t * t)); if (z > 0) p.setY(i, y - 0.04 * t * t * Math.max(0, 1 - Math.abs(x) / 0.3));
  }
  g.computeVertexNormals(); return g;
}
function hairCap(P, col, low = -28) {
  P.add(new THREE.SphereGeometry(HR * 1.05, 40, 14, 0, PI * 2, 0, 0.3 * PI), col, 0, 0, 0, 1, 0.97, 1);
  P.add(new THREE.SphereGeometry(HR * 1.05, 36, 22, PI * 0.94, PI * 1.12, 0, (90 - low) * D), col, 0, 0, 0, 1, 0.97, 1);
  P.add(new THREE.SphereGeometry(HR * 1.05, 30, 10, PI * 1.13, PI * 0.74, (88 - low) * D, Math.min(30, 64 + low) * D), col, 0, 0, 0, 1, 0.97, 1); // down to the nape, behind the ears
}
const bangs = (P, col, list) => list.forEach(([a0, a1, el, w]) => strand(P, col, a0, 66, a1, el, w));
const hang = (P, col, s, az, y, w, kick = 0) => { const a = at(az * 0.62 * s, 60, HR * 1.05), b = at(az * s, 20, HR * 1.12), m = at((az + 3) * s, -10, HR * 1.12); P.add(lock([a, b, m, V(m.x * 0.98, (y + m.y) / 2, m.z * 0.97), V(m.x * 0.9 + kick * s, y, m.z * 0.92)], w, 0.05), col); };
// locks in front of the ears hang straight down; `cover` hides the ears too
const sides = (P, col, el = -30, w = 0.13, cover = el < -45) => { const y = el * 0.0141; for (const s of [-1, 1]) { hang(P, col, s, 57, y, w * 0.8); hang(P, col, s, 71, y + 0.13, w * 0.62, 0.05); if (cover) strand(P, col, 98 * s, 45, 93 * s, el - 4, w + 0.02); } };
const back = (P, col, el, w = 0.13) => { for (let a = 112; a <= 248; a += 17) strand(P, col, a, 24, a + (a % 2 ? 4 : -4), el - (a % 3) * 4, w); };
const spike = (P, col, a, e, l, w, up = 0) => { const p = at(a, e, HR * 0.9), q = at(a, e + 10, HR + l); q.y += up; const m = p.clone().lerp(q, 0.55); m.y -= 0.03; P.add(lock([p, m, q], w, w * 0.7), col); };
const RED = 0xd62a2f;
function bow(P, x, y, z) { // a loose ribbon: one loop up, one drooping, long tail
  const R = (pts, w = 0.052) => P.add(band(pts.map(([a, b, c]) => V(x + a, y + b, z + c)), w, 0.013, V(0, 0.25, 1)), RED);
  R([[0, 0, 0], [0.17, 0.17, 0.03], [0.34, 0.22, 0.02], [0.42, 0.08, 0], [0.38, -0.08, -0.04]]);
  R([[0, 0, 0], [-0.2, 0.05, 0.05], [-0.44, 0.02, 0.06], [-0.58, -0.16, 0.04], [-0.5, -0.29, 0.05], [-0.26, -0.08, 0.1]]); R([[-0.38, -0.2, 0.05], [-0.58, -0.38, 0], [-0.7, -0.68, -0.05]]);
  P.add(S, shade(RED, 0.8), x, y, z + 0.03, 0.085, 0.06, 0.06);
}
const BANG_SHARP = [[-6, -34, 4, 0.15], [-22, -54, -8, 0.12], [2, -10, 0, 0.13], [6, 6, -10, 0.11], [12, 26, 6, 0.14], [26, 54, -8, 0.12]];
export const HAIRS = [ // [name, painter, swinging parts]
  ['ทวินเทล', (P, c) => { hairCap(P, c, -20); bangs(P, c, BANG_SHARP); sides(P, c, -34); for (const s of [-1, 1]) P.add(TOR(0.09, 0.04), RED, 0.52 * s, 0.32, -0.12, 1, 1, 1, 0, PI / 2, 0); },
    c => [-1, 1].map(s => ({ at: V(0.52 * s, 0.32, -0.12), geo: P => { for (const [w, x, z, l] of [[0.17, 0.27, -0.06, 0.95], [0.13, 0.15, -0.16, 0.8], [0.12, 0.34, 0.05, 0.72], [0.1, 0.22, 0.1, 0.86]]) P.add(lock([V(0, 0, 0), V(x * 0.8 * s, 0.02, z), V(x * 1.15 * s, -l * 0.45, z), V(x * 0.8 * s, -l, z * 1.6)], w, w * 0.75, V(s, 0, 0)), c); } }))],
  ['ผมยาว', (P, c) => { hairCap(P, c, -45); bangs(P, c, BANG_SHARP); sides(P, c, -50, 0.14); },
    c => [{ at: V(0, 0, -0.45), geo: P => { for (const s of [-2, -1, 0, 1, 2]) P.add(lock([V(0.14 * s, 0.15, 0.04), V(0.17 * s, -0.25, -0.12), V(0.18 * s, -0.65, -0.1), V(0.15 * s, -1.0 + Math.abs(s) * 0.08, -0.2)], 0.15, 0.09, V(0, 0, -1)), c); } }]],
  ['บ็อบหน้าม้า', (P, c) => { hairCap(P, c, -40); bangs(P, c, [[-16, -52, 4, 0.13], [-10, -33, 9, 0.12], [-4, -12, 10, 0.12], [4, 10, 10, 0.12], [10, 31, 9, 0.12], [16, 52, 4, 0.13]]); sides(P, c, -48, 0.16); back(P, c, -52, 0.16); }],
  ['มวยผม', (P, c, bare) => { hairCap(P, c, -24); if (!bare) bangs(P, c, BANG_SHARP); sides(P, c, -22, 0.11); P.add(S, c, 0, 0.64, -0.2, 0.25, 0.22, 0.25); P.add(TOR(0.17, 0.045), RED, 0, 0.5, -0.17, 1, 1, 1, PI / 2 - 0.3); P.add(CYL(0.024, 0.024, 0.8, 8), 0xffc21a, 0, 0.68, -0.2, 1, 1, 1, 0, 0.3, 1.2); }],
  ['หางม้าผูกโบว์', (P, c) => { hairCap(P, c, -26); // three big pointed sweeps, ears showing
      strand(P, c, -2, 74, -50, 2, 0.19, 1.05); strand(P, c, -14, 66, -34, 10, 0.12, 1.06); strand(P, c, 2, 74, 5, -20, 0.155, 1.07, 0.06, 1.06); strand(P, c, 9, 70, 16, 0, 0.1, 1.05); strand(P, c, 10, 74, 48, -4, 0.18, 1.05);
      for (const s of [-1, 1]) { hang(P, c, s, 58, -0.74, 0.13, 0.03); hang(P, c, s, 68, -0.5, 0.09, 0.09); } bow(P, -0.02, 0.55, -0.12); },
    c => [{ at: V(-0.02, 0.5, -0.28), geo: P => { // one full tail: up, over and down to a side, ends flicking out
      const T = (dx, dz, l, w, kx, up = 0.42) => P.add(lock([V(0, -0.04, 0), V(-0.1 + dx * 0.4, up, -0.12 + dz * 0.4), V(-0.4 + dx, up * 0.62, -0.32 + dz), V(-0.6 + dx, -0.32, -0.38 + dz), V(-0.56 + dx + kx * 0.4, -l * 0.8, -0.34 + dz), V(-0.56 + dx + kx, -l, -0.3 + dz)], w, w * 0.8, V(-0.5, 0.2, 0.5), 2), c);
      T(0, 0, 1.3, 0.28, 0.06); T(0.2, -0.1, 1.2, 0.26, 0.2, 0.36); T(-0.14, -0.06, 1.08, 0.2, -0.22, 0.44); T(0.1, 0.16, 1.06, 0.18, 0.24, 0.34); T(0.32, -0.22, 0.98, 0.2, 0.3, 0.3); T(-0.2, 0.1, 0.86, 0.15, -0.3, 0.4); T(-0.26, 0.02, 0.5, 0.12, -0.42, 0.36);
      P.add(lock([V(0.02, 0, 0), V(0.14, 0.26, 0.02), V(0.17, 0.46, 0.02), V(0.05, 0.64, 0.02)], 0.08, 0.045, V(0, 0, 1)), c); } }]],
  ['สั้นเรียบ', (P, c) => { hairCap(P, c, -12); for (const [a, b, e] of [[-24, -50, 20], [-14, -34, 22], [-5, -17, 18], [4, 1, 22], [13, 19, 18], [22, 36, 22], [30, 52, 20]]) strand(P, c, a, 76, b, e, 0.11); sides(P, c, 2, 0.09); }],
  ['ปัดข้าง', (P, c) => { hairCap(P, c, -30); bangs(P, c, [[30, -46, -6, 0.17], [33, -26, 2, 0.15], [36, -4, 0, 0.14], [38, 18, 8, 0.13], [36, 52, 2, 0.13]]); sides(P, c, -26, 0.12); back(P, c, -40, 0.15); }],
  ['ตั้งแหลม', (P, c) => { hairCap(P, c, -25); bangs(P, c, [[-12, -48, 2, 0.13], [-4, -24, -2, 0.12], [4, -2, 6, 0.12], [12, 20, -2, 0.12], [20, 48, 4, 0.13]]); sides(P, c, -20, 0.12); for (const [a, e, l] of [[180, 62, 0.42], [150, 40, 0.44], [210, 40, 0.44], [120, 58, 0.36], [240, 58, 0.36], [180, 18, 0.42], [85, 72, 0.32], [275, 72, 0.32], [145, 5, 0.34], [215, 5, 0.34], [180, -16, 0.3], [30, 80, 0.3], [-35, 80, 0.3]]) spike(P, c, a, e, l, 0.18, 0.06); }],
  ['ฟูหยิก', (P, c) => { hairCap(P, c, -30); for (let i = 0; i < 52; i++) { const e = 88 - i * 2.4, a = i * 137.5; if (Math.cos(a * D) * Math.cos(e * D) > 0.42 && e < 36) continue; const p = at(a, Math.max(e, -32), HR * 1.12); P.add(SS, c, p.x, p.y, p.z, 0.18); } }],
  ['ล้านกลาง', (P, c) => { for (let a = 78; a <= 282; a += 17) strand(P, c, a, 24, a, -28, 0.14, 1.02, 0.08); for (const [a, b] of [[-60, 52], [-40, 60], [-20, 66]]) P.add(lock([at(78, 30, HR * 1.04), at(40, 78, HR * 1.1), at(a, b, HR * 1.05)], 0.035, 0.03), c); }],
  ['โล้น', () => {}],
];
function glasses(P, col) { for (const s of [-1, 1]) { P.d(TOR(0.145, 0.02), col, 0.215 * s, -0.165, 0.54, 1.08, 1, 1, 0.06, 0.36 * s, 0); P.add(BOX, col, 0.47 * s, -0.13, 0.3, 0.02, 0.025, 0.4, 0, -0.5 * s, 0); } P.add(BOX, col, 0, -0.15, 0.58, 0.11, 0.022, 0.02); }
export const OLD_EXTRAS = [
  ['ไม่ใส่', () => {}], ['แว่น', P => glasses(P, 0x22263a)],
  ['หูฟัง', P => { P.add(TOR(HR * 1.18, 0.05, PI), 0x262a3f, 0, 0.02, 0); P.add(TOR(HR * 1.18, 0.056, PI * 0.5), 0xff4d8d, 0, 0.02, 0, 1, 1, 1, 0, 0, PI * 0.25); for (const s of [-1, 1]) { P.add(CYL(0.2, 0.18, 0.13, 28), 0x262a3f, 0.63 * s, 0, 0, 1, 1, 1, 0, 0, PI / 2); P.d(CYL(0.13, 0.13, 0.03, 24), 0xff4d8d, 0.705 * s, 0, 0, 1, 1, 1, 0, 0, PI / 2); } }],
  ['เนคไทคาดหัว', P => { P.add(TOR(HR * 1.09, 0.042), RED, 0, 0.19, 0, 1, 1, 1.7, PI / 2 - 0.1); P.add(S, RED, 0.57, 0.2, 0.16, 0.08); for (const k of [0, 1]) P.add(band([V(0.6, 0.2, 0.14), V(0.7, 0.06, 0.14 - k * 0.1), V(0.72, -0.3 + k * 0.12, 0.08 - k * 0.12)], 0.06, 0.014, V(1, 0, 0)), RED); }],
  ['ผ้าปิดตานอน', P => { P.add(TOR(HR * 1.1, 0.03), 0x3b2f63, 0, 0.27, 0, 0.97, 0.97, 1, PI / 2 - 0.25); for (const s of [-1, 1]) { P.add(S, 0x54477a, 0.17 * s, 0.37, 0.48, 0.18, 0.12, 0.08, -0.6, 0.25 * s, 0); P.d(TOR(0.07, 0.013, PI), 0xffffff, 0.17 * s, 0.415, 0.555, 1, 1, 1, -0.6 + PI, 0.25 * s, 0); } }],
  ['หนวดเข้ม', (P, c) => { for (const s of [-1, 1]) for (const [y, w] of [[-0.34, 0.05], [-0.31, 0.035]]) P.add(lock([V(0.01 * s, y, 0.5), V(0.1 * s, y + 0.01, 0.49), V(0.2 * s, y - 0.045, 0.45), V(0.27 * s, y + 0.02, 0.41)], w, 0.035, V(0, 0, 1)), c); }],
  ['หูแมว', P => { for (const s of [-1, 1]) { P.add(CONE(0.19, 0.36, 4), 0x2b2f42, 0.33 * s, 0.6, 0.02, 1, 1, 0.5, 0, 0, -0.35 * s); P.d(CONE(0.11, 0.22, 4), 0xff9db5, 0.33 * s, 0.58, 0.08, 1, 1, 0.5, 0, 0, -0.35 * s); } }],
  ['มงกุฎ', P => { P.add(CYL(0.3, 0.27, 0.16, 28), 0xffc21a, 0, 0.64, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; P.add(CONE(0.085, 0.2, 10), 0xffc21a, Math.sin(a) * 0.25, 0.8, Math.cos(a) * 0.25); P.d(SS, i % 2 ? 0x2f8bff : 0xe5383b, Math.sin(a) * 0.29, 0.65, Math.cos(a) * 0.29, 0.045); } }],
  ['หมวกปาร์ตี้', P => { P.add(CONE(0.25, 0.62, 28), 0x2f8bff, 0.08, 0.84, 0, 1, 1, 1, 0, 0, -0.14); for (const [y, r] of [[0.66, 0.2], [0.84, 0.125]]) P.d(TOR(r, 0.025), 0xffffff, 0.08 + (y - 0.84) * 0.14, y, 0, 1, 1, 1, PI / 2, -0.14, 0); P.add(S, 0xffd43b, 0.13, 1.17, 0, 0.09); }],
];
// ---- cloth details, laid on the chest. P.z(x, y) is the surface to follow
const front = (P, x, y, off = 0) => V(x, y, P.z(x, y) + off);
const line = (P, col, pts, w = 0.0045, off = 0.004) => P.d(band(pts.map(([x, y]) => front(P, x, y, off)), w, 0.004, V(0, 0, 1)), col);
function flap(P, col, pts, off = 0.01, th = 0.012) { // a stiff cloth shape laid on the chest
  pts = pts.flatMap((p, i) => { const q = pts[(i + 1) % pts.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.045); return Array.from({ length: n }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); }); // follow the curve of the chest
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + front(P, p.getX(i), p.getY(i), off).z); g.computeVertexNormals(); P.add(g, col);
}
const mir = (s, pts) => (s > 0 ? pts : pts.map(([x, y]) => [-x, y]));
const INKC = 0xb7a6c8;
const trace = (P, pts, off, w = 0.0055) => pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; line(P, INKC, [p, m, q], w, off); });
function collar(P, col) { for (const s of [-1, 1]) { const c = mir(s, [[0.008, 0.57], [0.045, 0.685], [0.108, 0.665], [0.15, 0.58], [0.118, 0.505], [0.075, 0.56]]); flap(P, col, c, 0.018, 0.016); trace(P, c, 0.036); } }
function folds(P, col, lo = 0) { const k = shade(col, 0.42); for (const s of [-1, 1]) { line(P, k, [[0.17 * s, 0.4], [0.12 * s, 0.37], [0.08 * s, 0.375]]); line(P, k, [[0.16 * s, 0.24], [0.11 * s, 0.28], [0.06 * s, 0.285]]); if (lo < 0.05) line(P, k, [[0.15 * s, 0.17], [0.11 * s, 0.13], [0.09 * s, 0.07]]); line(P, k, [[0.185 * s, 0.52], [0.165 * s, 0.46], [0.17 * s, 0.4]]); } }
function buttons(P, col, y0, y1, n, x = 0) { for (let i = 0; i < n; i++) { const q = front(P, x, y0 + ((y1 - y0) * i) / (n - 1), 0.012); P.d(SS, 0x2b2430, q.x, q.y, q.z, 0.0165, 0.0165, 0.006); P.d(SS, col, q.x, q.y, q.z + 0.004, 0.011, 0.011, 0.006); } }
function patch(P, col, x0, x1, top, bot, off = 0.007) { // cloth shade between two curves, wrapped on the chest
  const N = 18, K = 3, pos = [], ix = []; for (let i = 0; i <= N; i++) { const x = x0 + ((x1 - x0) * i) / N, a = top(x), b = bot(x); for (let k = 0; k <= K; k++) { const q = front(P, x, a + ((b - a) * k) / K, off); pos.push(q.x, q.y, q.z); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); P.d(g, col);
}
function tie(P, col, y0 = 0.585, y1 = 0.2) { P.add(band([front(P, 0, y0 + 0.02, 0.02), front(P, 0, y0 - 0.03, 0.03)], 0.028, 0.02, V(0, 0, 1)), col); flap(P, col, [[-0.018, y0 - 0.03], [0.018, y0 - 0.03], [0.043, y1 + 0.05], [0, y1], [-0.043, y1 + 0.05]], 0.022, 0.014); const k = shade(col, 0.6); for (const y of [0.45, 0.35]) line(P, k, [[-0.026, y - 0.02], [0.03, y + 0.02]], 0.006, 0.04); }
function badge(P, col, x = 0.02) { for (const s of [-1, 1]) line(P, col, [[x + 0.1 * s, 0.6], [x + 0.055 * s, 0.45], [x, 0.31]], 0.01, 0.012); flap(P, 0xffffff, [[x - 0.05, 0.32], [x + 0.05, 0.32], [x + 0.05, 0.19], [x - 0.05, 0.19]], 0.016, 0.01); const q = front(P, x, 0.27, 0.03); P.d(BOX, 0x9fb4cc, q.x - 0.018, q.y, q.z, 0.036, 0.045, 0.004); P.d(BOX, col, q.x, q.y + 0.04, q.z, 0.1, 0.018, 0.005); P.d(BOX, 0x8a90a5, q.x, q.y - 0.05, q.z, 0.07, 0.007, 0.004); }
export { THREE, V, D, PI, HR, S, SS, CYL, CONE, TOR, BOX, CAP, RED, shade, lock, band, at, soft, front, line, flap, mir, collar, buttons, patch, tie, badge };
