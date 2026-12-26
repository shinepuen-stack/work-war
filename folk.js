// Dresses the "Chibi Base" mannequin. Clothes are cut from the body itself and pushed out,
// so they always fit. Every measurement is in the mannequin's rest pose (arms out, feet on y = 0).
import * as BODY from './body.js?v=13';
import { THREE, V, PI, HR, S, SS, CYL, CONE, TOR, BOX, RED, Paint, HAIRS, OLD_EXTRAS, shade, lock, band, soft, front, line, flap, mir, collar, buttons, tie, badge } from './kit.js?v=13';

export const BONES = ['torso', 'head', 'a0', 'a1', 'b0', 'b1', 'h0', 'h1', 'l0', 'l1', 'k0', 'k1', 'f0', 'f1', 'cape'], B = Object.fromEntries(BONES.map((n, i) => [n, i]));
export const J = { neck: V(0, 1.06, -0.01), sh: V(0.21, 0.93, -0.01), el: V(0.4, 0.93, -0.01), wr: V(0.555, 0.93, -0.01), hip: V(0.116, 0.45, 0), kn: V(0.116, 0.25, -0.01), an: V(0.116, 0.07, -0.02), cape: V(0, 1.0, -0.16) }; // joints, character's left; 0 = right, 1 = left
export const HC = V(0, 1.6, 0), HK = V(0.885, 1.03, 0.94); // hair space -> this head
export const LOW = matchMedia('(pointer: coarse)').matches; // phones: smaller face pictures, simpler cloth
const C = c => new THREE.Color(c), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, N = BODY.p.length / 3;
const PT = Array.from({ length: N }, (_, i) => V(BODY.p[i * 3], BODY.p[i * 3 + 1], BODY.p[i * 3 + 2])), NR = Array.from({ length: N }, (_, i) => V(BODY.n[i * 3], BODY.n[i * 3 + 1], BODY.n[i * 3 + 2]));

// ---- one material for everything but the face. kd: 0 plain, 1 hair, 2 hanging hair, 3 or 4 striped with white or navy, 5 bandage, -1 head skin, 10+ cloth (see FAB)
export const mat = new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide });
mat.onBeforeCompile = s => {
  soft(s);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kd; attribute vec3 rp; varying float vK; varying vec3 vQ; varying float vE;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (kd < -.5) objectNormal = normalize(mix(objectNormal, vec3(0., .8, 1.), .92 * smoothstep(-.15, .2, rp.z)));').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = kd; vQ = rp; vE = uv.x;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vK; varying vec3 vQ; varying float vE;
float ln(float d, float w) { float f = fwidth(d) + 1e-5; return (1. - smoothstep(w, w + f, abs(d))) * min(1., 2.5 * w / f); }
float fold(vec2 p, vec2 a, vec2 b, float w) { vec2 q = p - a, e = b - a; float t = clamp(dot(q, e) / dot(e, e), 0., 1.), d = length(q - e * t + vec2(0., .012) * sin(t * 3.14)); return ln(d, w * (1. - .85 * t)); }
float away(float x, float px) { return 1. - smoothstep(.25, .8, fwidth(x) / px); } // fine weave fades out with distance
vec3 weave(vec3 c, float K, vec3 q, float e) {
  bool done = K > 6.5 && K < 8.5; float ax = abs(q.x), lum = dot(c, vec3(.3, .6, .1)); bool arm = q.y > .74 && ax > .21; vec3 dk = c * vec3(.6, .53, .7), lt = lum > .22 ? dk : c * 1.5 + .05; vec2 a = vec2(ax, q.y);
  if (K > .5 && K < 1.5) { vec2 k = arm ? vec2(q.y / .024, q.x / .02) : vec2(q.x / .024, q.y / .02); float v = fract(k.y + abs(fract(k.x) - .5) * 1.2); c = mix(c, dk, .42 * smoothstep(.62, .8, v) * away(k.y, 1.)); }
  else if (K > 2.5 && K < 3.5) { float u = arm ? q.y / .026 : q.x / .034; c = mix(c, c * 1.5 + .07, .6 * ln((fract(u) - .5) * .034, .0011)); }
  else if (K > 3.5 && K < 4.5) { vec2 u = arm ? vec2(q.x / .098, atan(q.y - .93, q.z + .01) * .95) : vec2(atan(q.x, q.z) * 2.5465, q.y / .098); u.x += .5 * mod(floor(u.y), 2.); vec2 i = floor(u), f = fract(u) - .5; float h = fract(sin(dot(i, vec2(12.9, 78.2))) * 437.5); f += (vec2(h, fract(h * 7.)) - .5) * .22; float an = atan(f.y, f.x) + h * 6.28, d = length(f), w = fwidth(d);
    float leaf = 1. - smoothstep(.07, .07 + w, length(vec2(abs(f.x + f.y) * 2.2, (f.x - f.y) * .42) * .7)); c = mix(c, c * vec3(.45, .7, .55), leaf); c = mix(c, vec3(1., .98, .95), 1. - smoothstep(.0, w, d - .2 - .075 * cos(an * 5.))); c = mix(c, c.r > .7 && lum > .4 && lum < .7 ? vec3(.8, .06, .06) : vec3(1., .62, .05), 1. - smoothstep(.075, .075 + w, d)); }
  else if (K > 4.5 && K < 5.5) { float w = fwidth(e); c = mix(c, lum > .55 ? vec3(.04, .053, .107) : vec3(1.), 1. - smoothstep(.018, .018 + w, e)); }
  else if (K > 5.5 && K < 6.5) { vec2 k = abs(fract(vec2(q.x / .13 + .5, q.y / .16)) - .5); float d = k.x + k.y, w = fwidth(d); c = mix(c, c * 1.35 + .05, .8 * (1. - smoothstep(.4, .4 + w, d))); vec2 m = abs(fract(vec2(q.x / .13, q.y / .16)) - .5); c = mix(c, vec3(1., .95, .85), .75 * ln(abs(m.x - m.y) * .1, .0014)); float w2 = fwidth(e); c = mix(c, vec3(1., .97, .9), (1. - smoothstep(.02, .02 + w2, e)) * smoothstep(.009 - w2, .009, e)); }
  else if (K > 6.5 && K < 7.5) { float u = (arm ? atan(q.y - .93, q.z + .01) : atan(q.x, q.z)) * (arm ? 3.5 : 9.); c = mix(c, dk, .6 * smoothstep(.5, .75, fract(u)) * away(u, 1.)); }
  else if (K > 8.5 && K < 9.5) { float u = fract(arm ? q.y / .032 : atan(q.x, q.z) * 7.64), w = fwidth(arm ? q.y / .032 : ax / .036); c = mix(vec3(1., .98, .96), mix(c, vec3(1.), .12), smoothstep(.5 - w, .5 + w, abs(u - .5) * 2.)); lum = .9; lt = c * vec3(.6, .53, .7); dk = lt; }
  else if (K > 9.5) { if (q.z > .02 && q.y < .5) c = mix(c, lt, .75 * ln(ax - .118, .0017)); }
  else if (K > 7.5) { float w = fwidth(e); vec3 b = vec3(.75, .06, .08); c = mix(c, b, smoothstep(.012 - w, .012, e) * (1. - smoothstep(.022, .022 + w, e))); c = mix(c, vec3(.05, .12, .45), smoothstep(.032 - w, .032, e) * (1. - smoothstep(.042, .042 + w, e))); }
  if (!done) { // seams, hems and creases${LOW ? '\n#define LOW' : ''}
  if (K > 1.5 && K < 2.5) { vec3 gold = lum > .5 ? vec3(.6, .42, .2) : vec3(1., .66, .25); float da = step(.35, fract((q.x + q.y + q.z) * 48.)); c = mix(c, gold, .85 * da * max(ln(e - .013, .0016), ln(e - .021, .0016))); if (q.y < .43 && ax > .14) c = mix(c, gold, .8 * da * ln(q.z + .012, .0015)); }
  else { c = mix(c, lt, .5 * ln(e - .017, .0014)); if (q.y < .43 && ax > .14) c = mix(c, lt, .5 * ln(q.z + .012, .0014)); }
  if (q.y > .79) c = mix(c, lt, .5 * ln(ax - .205 - .02 * sin((q.y - .79) * 9.), .0014));
#ifndef LOW
  float k = 0.; if (arm) { float s = sign(q.z + .01); k = max(k, fold(vec2(ax, q.y * s), vec2(.375, .985 * s), vec2(.4, .925 * s), .0045)); k = max(k, fold(vec2(ax, q.y * s), vec2(.425, .88 * s), vec2(.4, .94 * s), .004)); k = max(k, fold(vec2(ax, q.y * s), vec2(.49, .98 * s), vec2(.475, .93 * s), .0035)); }
  k = max(k, fold(a, vec2(.225, .8), vec2(.145, .765), .0045)); k = max(k, fold(a, vec2(.225, .815), vec2(.165, .85), .0035)); k = max(k, fold(a, vec2(.262, .63), vec2(.18, .605), .0045)); k = max(k, fold(a, vec2(.265, .56), vec2(.2, .575), .0035));
  k = max(k, fold(a, vec2(.015, .4), vec2(.085, .375), .004)); k = max(k, fold(a, vec2(.03, .355), vec2(.085, .345), .003)); k = max(k, fold(a, vec2(.045, .265), vec2(.105, .25), .0042)); k = max(k, fold(a, vec2(.21, .245), vec2(.15, .232), .004)); k = max(k, fold(a, vec2(.05, .15), vec2(.1, .14), .0035));
  c = mix(c, dk, .62 * k);
#endif
  }
  return c;
}`).replace('#include <color_fragment>', `#include <color_fragment>
    if (vK > 9.5) diffuseColor.rgb = weave(diffuseColor.rgb, vK - 10., vQ, vE);
    else if (vK > 2.5) { float ax = abs(vQ.x), u = vK > 4.5 ? ax / .026 + vQ.y * 5. : ax < .25 || vQ.y < .77 ? vQ.y / .058 : ax / .042, w = fwidth(u), q = fract(u); float k = vK > 4.5 ? .75 * smoothstep(.86 - w, .86, q) : smoothstep(.5 - w, .5, q) * (1. - smoothstep(1. - w, 1., q)); diffuseColor.rgb = mix(diffuseColor.rgb, vK > 4.5 ? vec3(.55, .5, .42) : vK > 3.5 ? vec3(.04, .053, .107) : vec3(1.), k); }
    else if (vK > .5) { float y = vK > 1.5 ? vQ.y + .15 : vQ.y; diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(.62, .74, 1.), .36), smoothstep(-.05, -.85, y));
      if (vK < 1.5) { vec3 q = normalize(vQ); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .95, 1.), .2 * step(abs(q.y - .52 - .035 * sin(atan(q.x, q.z) * 9.)), .06)); } }`);
};
mat.customProgramCacheKey = () => 'folk';

// ---- which bones move a point
function weigh(p, skirt) {
  const x = Math.abs(p.x), i = p.x > 0 ? 1 : 0, w = [], add = (n, k) => { if (k > 1e-3) w.push([B[n], k]); };
  if (!skirt) {
    const hd = Math.hypot(p.x, p.z) > 0.16 && p.y > 1.045 ? 1 : sm(1.02, 1.09, p.y); if (hd > 0.999) return [[B.head, 0, 0, 0], [1, 0, 0, 0]];
    const ar = p.y > 0.7 ? sm(0.15, 0.27, x) * sm(0.7, 0.8, p.y) : 0; if (ar > 0) { const lo = sm(0.35, 0.45, x), ha = sm(0.54, 0.575, x); add('torso', (1 - ar) * (1 - hd)); add('head', hd * (1 - ar)); add('a' + i, ar * (1 - lo)); add('b' + i, ar * lo * (1 - ha)); add('h' + i, ar * ha); return pack(w); }
    if (hd > 0) { add('torso', 1 - hd); add('head', hd); return pack(w); }
  }
  const t = sm(0.55, 0.38, p.y) * (skirt || 1), l = p.y < 0.4 && !skirt ? i : sm(-0.06, 0.06, p.x), kn = skirt ? 0 : sm(0.3, 0.2, p.y), ft = skirt ? 0 : sm(0.1, 0.06, p.y);
  add('torso', 1 - t); if (kn < 1e-3) { add('l0', t * (1 - l)); add('l1', t * l); } else { add('l' + i, t * (1 - kn)); add('k' + i, t * kn * (1 - ft)); add('f' + i, t * kn * ft); } return pack(w);
}
function pack(w) { w.sort((a, b) => b[1] - a[1]); w = w.slice(0, 4); const s = w.reduce((a, q) => a + q[1], 0) || 1; while (w.length < 4) w.push([0, 0]); return [w.map(q => q[0]), w.map(q => q[1] / s)]; }
const only = n => () => [[B[n], 0, 0, 0], [1, 0, 0, 0]];
function warp(p, fat) { // rounder or slimmer, below the neck
  if (!fat || p.y > 1.04) return p; const x = Math.abs(p.x), arm = p.y > 0.7 ? sm(0.2, 0.3, x) : 0, k = fat * Math.exp(-(((p.y - 0.62) / 0.26) ** 2)) * (1 - arm);
  p.x *= 1 + k * 0.8; p.z *= 1 + k * (p.z > 0 ? 1.25 : 0.7); if (arm) { const r = 1 + fat * 0.75 * arm * (1 - sm(0.5, 0.58, x)); p.y = 0.93 + (p.y - 0.93) * r; p.z = -0.01 + (p.z + 0.01) * r; } return p;
}

// height of the body at (x, y), read off the mannequin once: front, and back (as distance behind)
const GX = 41, GY = 71, X0 = -0.3, Y0 = 0.34, ST = 0.6 / (GX - 1), SY = 0.72 / (GY - 1);
function relief(sg) {
  const G = new Float32Array(GX * GY).fill(-9); for (let t = 0; t < BODY.i.length; t += 3) {
    const [a, b, c] = [PT[BODY.i[t]], PT[BODY.i[t + 1]], PT[BODY.i[t + 2]]]; if (Math.min(a.y, b.y, c.y) > 1.045 || Math.max(a.y, b.y, c.y) < Y0) continue; const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y); if (Math.abs(d) < 1e-9) continue;
    const lx = Math.floor((Math.min(a.x, b.x, c.x) - X0) / ST), hx = Math.ceil((Math.max(a.x, b.x, c.x) - X0) / ST), ly = Math.floor((Math.min(a.y, b.y, c.y) - Y0) / SY), hy = Math.ceil((Math.max(a.y, b.y, c.y) - Y0) / SY);
    for (let j = Math.max(0, ly); j <= Math.min(GY - 1, hy); j++) for (let i = Math.max(0, lx); i <= Math.min(GX - 1, hx); i++) { const x = X0 + i * ST, y = Y0 + j * SY, u = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / d, v = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / d, w = 1 - u - v; if (u > -0.01 && v > -0.01 && w > -0.01) G[j * GX + i] = Math.max(G[j * GX + i], sg * (u * a.z + v * b.z + w * c.z)); }
  }
  for (let j = 0; j < GY; j++) for (let i = 1; i <= GX >> 1; i++) for (const s of [-1, 1]) { const k = j * GX + (GX >> 1) + s * i; if (G[k] < -1) G[k] = G[k - s]; }
  return (x, y) => { const u = Math.min(GX - 1.001, Math.max(0, (x - X0) / ST)), v = Math.min(GY - 1.001, Math.max(0, (y - Y0) / SY)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (m, n) => G[n * GX + m]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
}
const chest = relief(1), spine = relief(-1);

class Bag { // collects parts into one skinned geometry
  constructor(fat = 0) { this.fat = fat; this.a = { position: [], normal: [], color: [], kd: [], rp: [], skinIndex: [], skinWeight: [], uv: [] }; this.ix = []; }
  get at() { return this.a.kd.length; }
  vert(p, n, c, kd, r, [j, w], uv) { const a = this.a, q = warp(p.clone(), this.fat); a.position.push(q.x, q.y, q.z); a.normal.push(n.x, n.y, n.z); a.color.push(c.r, c.g, c.b); a.kd.push(kd); a.rp.push(r.x, r.y, r.z); a.skinIndex.push(...j); a.skinWeight.push(...w); a.uv.push(uv ? uv[0] : 0, uv ? uv[1] : 0); return a.kd.length - 1; }
  paint(P, scale = V(1, 1, 1), off = V(), wt = weigh, hair) { // parts drawn in code
    const o = this.at, p = V(), n = V(), c = C(0); for (let i = 0; i < P.h.length; i++) { const r = V(P.p[i * 3], P.p[i * 3 + 1], P.p[i * 3 + 2]); p.copy(r).multiply(scale).add(off); n.set(P.n[i * 3] / scale.x, P.n[i * 3 + 1] / scale.y, P.n[i * 3 + 2] / scale.z).normalize(); c.setRGB(P.c[i * 3], P.c[i * 3 + 1], P.c[i * 3 + 2]); this.vert(p, n, c, hair && P.h[i] > 0.5 ? 1 : 0, r, wt(p)); }
    for (const q of [P.ix, P.ix2]) if (scale.z < 0) for (let i = 0; i < q.length; i += 3) this.ix.push(q[i] + o, q[i + 2] + o, q[i + 1] + o); else for (const i of q) this.ix.push(i + o); return this;
  }
  // body skin, or a layer of cloth: `cut` is a list of [a, b, c] keeping a|x| + by + c >= 0
  shell(color, cut, off = 0, { hide, kd = off ? 10 : 0 } = {}) {
    const f = typeof color === 'function' ? color : (k => () => k)(C(color)), o = typeof off === 'function' ? off : () => off, seen = new Map(), val = (p, k) => k[0] * Math.abs(p.x) + k[1] * p.y + k[2];
    const put = (q, lift = 1) => { const id = lift === 1 && q.i !== undefined ? q.i : -1; if (id >= 0 && seen.has(id)) return seen.get(id); const r = o(q.p) * lift, p = q.p.clone().addScaledVector(q.n, r), hd = kd > 1 ? kd : kd && q.p.y > 1.07 ? -1 : 0, v = this.vert(p, q.n, f(q.p), hd, hd < 0 ? q.p.clone().sub(HC).divide(HK) : q.p, weigh(q.p), [cut.reduce((m, k) => Math.min(m, val(q.p, k)), 1), 0]); if (id >= 0) seen.set(id, v); return v; };
    for (let t = 0; t < BODY.i.length; t += 3) {
      let poly = [0, 1, 2].map(k => { const i = BODY.i[t + k]; return { p: PT[i], n: NR[i], i, on: -1 }; }); if (hide && poly.every(q => hide(q.p))) continue;
      cut.forEach((k, ci) => { if (!poly.length || poly.every(q => val(q.p, k) >= 0)) return; const out = []; poly.forEach((q, m) => { const r = poly[(m + 1) % poly.length], a = val(q.p, k), b = val(r.p, k); if (a >= 0) out.push(q); if (a >= 0 !== b >= 0) { const u = a / (a - b); out.push({ p: q.p.clone().lerp(r.p, u), n: q.n.clone().lerp(r.n, u).normalize(), on: ci }); } }); poly = out; });
      if (poly.length < 3) continue; const v = poly.map(q => put(q)); for (let m = 1; m < v.length - 1; m++) this.ix.push(v[0], v[m], v[m + 1]);
      if (off) poly.forEach((q, m) => { const m2 = (m + 1) % poly.length, r = poly[m2]; if (q.on >= 0 && q.on === r.on) { const a = put(q, 0.2), b = put(r, 0.2); this.ix.push(v[m], a, v[m2], v[m2], a, b); } }); // hem thickness
    } return this;
  }
  grid(rows, cols, fn, color, wt) { // a sheet of cloth from fn(u, v)
    const P = new Paint(), g = new THREE.BufferGeometry(), pos = [], ix = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const q = fn(i / cols, j / rows); pos.push(q.x, q.y, q.z); } for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); P.add(g, color); return this.paint(P, undefined, undefined, wt);
  }
  geo() { const g = new THREE.BufferGeometry(), Z = { kd: 1, uv: 2, skinWeight: 4 }; for (const [n, a] of Object.entries(this.a)) g.setAttribute(n, n === 'skinIndex' ? new THREE.Uint16BufferAttribute(a, 4) : new THREE.Float32BufferAttribute(a, Z[n] || 3)); g.setIndex(this.ix); return g; }
}

// ---- wardrobe ----
const DX = 1.2, DY = 0.86, DO = 0.44, DS = V(DX, DY, 1), DP = V(0, DO, 0); // chest-drawing space -> body
const DB = V(DX, DY, -1), backPaint = off => { const P = new Paint(); P.z = (x, y) => spine(x * DX, DO + y * DY) + off; P.back = true; return P; }; // the same drawing space, on the back
const chestPaint = off => { const P = new Paint(); P.z = (x, y) => chest(x * DX, DO + y * DY) + off; return P; };
const over = (P, c) => { const z = P.z; P.z = (x, y) => z(x, y) + 0.014; collar(P, c); P.z = z; };
const NECK = [0, -1, 1.03], WHITE = 0xffffff, CREAM = 0xf6f2e8, GOLD = 0xf3bd3c, INK = 0x2b2740;
const FAB = { cotton: 10, knit: 11, denim: 12, pin: 13, flower: 14, trim: 15, argyle: 16, rib: 17, sock: 18, stripe: 19, slack: 20 }; // cloth drawn by the shader
const pale = c => { const k = C(c); return k.r * 0.3 + k.g * 0.6 + k.b * 0.1 > 0.55; }, ink = c => (pale(c) ? 0x36446b : WHITE);
const flare = (off, x0, x1, k) => p => { const x = Math.abs(p.x); return off + (p.y > 0.72 ? k * sm(x0, x1, x) : 0); };
function cloth(bag, col, { hem = 0.46, arm = 0.36, off = 0.024, puff = 0.018, neck = NECK, kd } = {}) { bag.shell(col, [[0, 1, -hem], [-1, 0, arm], neck], flare(off, arm - 0.16, arm, puff), { kd }); }
const cuffs = (bag, col, x = 0.52, off = 0.046, kd) => bag.shell(col, [[1, 0, -x], [-1, 0, x + 0.035], [0, -1, 1.05]], off, { kd });
const neckRib = (P, col) => { P.add(TOR(0.1, 0.024), col, 0, 0.695, -0.008, 1, 1.02, 1.1, PI / 2 + 0.12); P.d(TOR(0.125, 0.004), shade(col, 0.7), 0, 0.683, -0.006, 1, 1.02, 1.1, PI / 2 + 0.12); };
const poly = (n, r, x = 0, y = 0, in2 = 1) => Array.from({ length: n }, (_, k) => { const a = (k / n) * PI * 2 + PI / 2, q = in2 !== 1 && k % 2 ? r * in2 : r; return [x + Math.cos(a) * q / DX, y + Math.sin(a) * q / DY]; });
const edge = (P, col, pts, off = 0.012, w = 0.0035) => pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; line(P, col, [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q], w, off); });
const inset = (pts, k = 0.84) => { const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length; return pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]); };
function pocket(P, c, x, y, w = 0.1, h = 0.12, lid = 0) { // patch pocket with stitching, and a buttoned lid if wanted
  const q = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y - h * 0.78], [x, y - h], [x - w / 2, y - h * 0.78]]; flap(P, shade(c, 0.93), q, 0.002, 0.008); edge(P, shade(c, 0.62), inset(q), 0.013, 0.003); line(P, shade(c, 0.6), [q[0], [x, y], q[1]], 0.004, 0.012);
  if (lid) { flap(P, shade(c, 0.84), [[x - w / 2 - 0.006, y + 0.015], [x + w / 2 + 0.006, y + 0.015], [x + w / 2 + 0.006, y - h * 0.24], [x, y - h * 0.42], [x - w / 2 - 0.006, y - h * 0.24]], 0.01, 0.007); const b = front(P, x, y - h * 0.24, 0.02); P.d(SS, GOLD, b.x, b.y, b.z, 0.011, 0.015, 0.006); }
}
const stud = (P, x, y, col = GOLD, r = 0.013, off = 0.014) => { const q = front(P, x, y, off); P.d(SS, shade(col, 0.45), q.x, q.y, q.z - 0.002, r * 1.35, r * 1.8, 0.006); P.d(SS, col, q.x, q.y, q.z + 0.002, r, r * 1.35, 0.007); };
const pen = (P, x, y, col) => { const q = front(P, x, y, 0.016); P.d(BOX, col, q.x, q.y, q.z, 0.012, 0.055, 0.01); P.d(BOX, GOLD, q.x, q.y - 0.012, q.z + 0.006, 0.005, 0.035, 0.004); };
const BOLT = [[0.02, 0.09], [-0.05, -0.01], [-0.008, -0.01], [-0.025, -0.09], [0.05, 0.02], [0.008, 0.02]];
function crest(P, y, c, r = 0.092, x = 0) { flap(P, ink(c), poly(20, r, x, y), 0.002, 0.006); flap(P, c, poly(20, r * 0.86, x, y), 0.007, 0.004); flap(P, GOLD, BOLT.map(([a, b]) => [x + ((P.back ? -a : a) * r * 11) / DX / 1, y + (b * r * 9.2) / DY]).map(([a, b]) => [a, b]), 0.011, 0.007); }
const seven = (P, col, y, k = 1, x = 0) => flap(P, col, [[-0.07, 0.1], [0.07, 0.1], [0.07, 0.06], [0.0, -0.11], [-0.045, -0.11], [0.02, 0.055], [-0.07, 0.055]].map(([a, b]) => [x + (P.back ? -a : a) * k, y + b * k]), 0.004, 0.007);
function wrists(b, col, off, n = 1) { const P = new Paint(); for (const s of [-1, 1]) for (let k = 0; k < n; k++) P.d(SS, col, (0.535 - k * 0.026) * s, 0.925, 0.05 + off, 0.011, 0.011, 0.008); b.paint(P); }
function ribbon(P, col, y, k = 1, x = 0) { const z = front(P, x, y, 0.035).z; for (const s of [-1, 1]) { P.add(S, col, x + 0.055 * s * k, y + 0.006, z, 0.055 * k, 0.045 * k, 0.018, 0, 0, 0.25 * s); P.d(S, shade(col, 0.72), x + 0.045 * s * k, y + 0.004, z + 0.012, 0.026 * k, 0.014 * k, 0.008, 0, 0, 0.25 * s); flap(P, col, mir(s, [[x + 0.004, y - 0.01], [x + 0.03 * k, y - 0.01], [x + 0.065 * k, y - 0.15 * k], [x + 0.045 * k, y - 0.13 * k], [x + 0.025 * k, y - 0.155 * k]]), 0.014, 0.007); } P.add(S, shade(col, 0.82), x, y, z + 0.008, 0.02 * k, 0.026 * k, 0.02); }
const starGeo = (r, h) => new THREE.ExtrudeGeometry(new THREE.Shape(Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * PI * 2 + PI / 2, q = k % 2 ? r * 0.45 : r; return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); })), { depth: h, bevelEnabled: false });
const yoke = (Q, c) => { line(Q, shade(c, 0.66), [[-0.16, 0.5], [0, 0.475], [0.16, 0.5]], 0.004, 0.004); for (const x of [-0.018, 0.018]) line(Q, shade(c, 0.74), [[x, 0.475], [x * 1.1, 0.25], [x * 1.3, 0.04]], 0.0035, 0.004); };

const lapel = (P, c, s) => { const d = shade(c, 0.72); flap(P, d, mir(s, [[0.004, 0.19], [0.1, 0.655], [0.155, 0.62], [0.175, 0.5], [0.135, 0.47], [0.145, 0.44]]), 0.01, 0.01); line(P, shade(c, 0.45), mir(s, [[0.012, 0.2], [0.08, 0.34], [0.137, 0.44]]), 0.0035, 0.024); flap(P, d, mir(s, [[0.075, 0.115], [0.185, 0.13], [0.185, 0.075], [0.075, 0.06]]), 0.002, 0.009); line(P, shade(c, 0.42), mir(s, [[0.075, 0.118], [0.13, 0.125], [0.185, 0.133]]), 0.004, 0.012); };
const nametag = (P, x, y, col = 0x3565c9) => { const q = front(P, x, y, 0.024), t = Math.atan2(P.z(x - 0.03, y) - P.z(x + 0.03, y), 0.06 * DX), n = V(Math.sin(t), 0, Math.cos(t)); P.add(BOX, WHITE, q.x, q.y, q.z, 0.088, 0.05, 0.014, 0, t, 0); P.d(BOX, col, q.x + n.x * 0.006, q.y + 0.009, q.z + n.z * 0.006, 0.066, 0.011, 0.006, 0, t, 0); P.d(BOX, 0x9aa0b5, q.x + n.x * 0.006, q.y - 0.011, q.z + n.z * 0.006, 0.045, 0.006, 0.006, 0, t, 0); };
const idcard = (P, col, y = 0.37) => { for (const s of [-1, 1]) line(P, col, [[0.1 * s, 0.6], [0.06 * s, 0.49], [0.006 * s, y]], 0.01, 0.014); const q = front(P, 0, y - 0.065, 0.026); P.add(BOX, WHITE, 0, q.y, q.z, 0.1, 0.125, 0.012); P.d(BOX, col, 0, q.y + 0.047, q.z + 0.004, 0.1, 0.028, 0.01); P.d(BOX, 0xffdcc4, -0.02, q.y, q.z + 0.004, 0.04, 0.05, 0.01); P.d(BOX, 0x8a90a5, 0.026, q.y + 0.01, q.z + 0.004, 0.032, 0.007, 0.01); P.d(BOX, 0x8a90a5, 0, q.y - 0.042, q.z + 0.004, 0.07, 0.008, 0.01); };
const placket = (P, c, y1 = 0.035) => { flap(P, shade(c, 0.95), [[-0.026, 0.52], [0.026, 0.52], [0.026, y1], [-0.026, y1]], 0.001, 0.005); for (const x of [-0.024, 0.024]) line(P, shade(c, 0.62), [[x, 0.5], [x, (0.5 + y1) / 2], [x, y1]], 0.003, 0.009); };
const SILVER = 0xe6ebf2, TUCK = new Set([0, 1, 2, 6, 10, 11]); // tops worn inside trousers

// Thai civil servants: shoulder boards, medal ribbons, collar pins
const topAt = (x, z) => { let y = 0; for (const p of PT) if (p.y < 1.07 && Math.abs(p.x - x) < 0.035 && Math.abs(p.z - z) < 0.05) y = Math.max(y, p.y); return y || 1; };
function boards(b, off, base, bar, n = 3) { const P = new Paint(); for (const s of [-1, 1]) { const x0 = 0.15, x1 = 0.31, y0 = topAt(x0, 0) + off + 0.012, y1 = topAt(x1, 0) + off + 0.012, t = Math.atan2(y1 - y0, x1 - x0), at = u => [(x0 + (x1 - x0) * u) * s, y0 + (y1 - y0) * u, 0]; const box = (c, u, up, w, d) => { const [x, y, z] = at(u); P.d(BOX, c, x - Math.sin(t) * up * s, y + Math.cos(t) * up, z, w, 0.014, d, 0, 0, t * s); }; box(base, 0.5, 0, 0.18, 0.1); for (let k = 0; k < n; k++) box(bar, 0.92 - k * 0.19, 0.006, 0.016, 0.094); const [x, y, z] = at(0.16); P.d(SS, GOLD, x, y + 0.012, z, 0.014, 0.01, 0.014); } b.paint(P); }
const ribbons = (P, x, y) => { for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) { const a = x + (k - 1) * 0.043, h = y + r * 0.028; flap(P, [0xe5383b, 0xf5c518, 0x3565c9, 0x2fa36b, 0xff8fb4, WHITE][r * 3 + k], [[a - 0.02, h], [a + 0.02, h], [a + 0.02, h + 0.024], [a - 0.02, h + 0.024]], 0.012, 0.007); flap(P, [WHITE, 0x3565c9, WHITE, 0xf5c518, WHITE, 0xe5383b][r * 3 + k], [[a - 0.006, h], [a + 0.006, h], [a + 0.006, h + 0.024], [a - 0.006, h + 0.024]], 0.019, 0.003); } };
// work clothes. each top: [name, (bag, colour, P(off), look) => painted parts, how far the sleeve goes]
export const TOPS = [
  ['โปโลบริษัท', (b, c, D) => { const k = ink(c); cloth(b, c); b.shell(k, [[1, 0, -0.33], [-1, 0, 0.364], [0, -1, 1.05]], 0.044); const P = D(0.024), Q = backPaint(0.024); placket(P, c, 0.34); buttons(P, 0xfffaf0, 0.47, 0.38, 2, 0); over(P, c); flap(P, k, poly(16, 0.032, 0.125, 0.42), 0.005, 0.007); flap(P, GOLD, poly(10, 0.025, 0.125, 0.42, 0.45), 0.012, 0.006); idcard(P, c === 0x36446b || c === 0x34374a ? RED : 0x36446b); crest(Q, 0.38, c, 0.1); return [P, Q]; }, 0.36],
  ['เชิ้ต', (b, c, D) => { cloth(b, c, { arm: 0.55, puff: 0.02 }); cuffs(b, shade(c, 0.86), 0.525, 0.05); wrists(b, WHITE, 0.058); const P = D(0.024), Q = backPaint(0.024); over(P, c); placket(P, c); buttons(P, 0xfffaf0, 0.44, 0.08, 5, 0); pocket(P, c, 0.11, 0.4, 0.105, 0.125); pen(P, 0.125, 0.41, 0x3565c9); pen(P, 0.1, 0.405, 0xe5383b); yoke(Q, c); return [P, Q]; }, 0.55],
  ['เชิ้ตเนคไท', (b, c, D) => { cloth(b, CREAM, { arm: 0.38 }); cuffs(b, shade(CREAM, 0.9), 0.35, 0.045); const P = D(0.024), Q = backPaint(0.024); over(P, CREAM); placket(P, CREAM); tie(P, c, 0.585, 0.2); for (const y of [0.4, 0.3]) line(P, shade(c, 1.6), [[-0.03, y - 0.022], [0.032, y + 0.02]], 0.004, 0.041); const q = front(P, 0, 0.345, 0.045); P.d(BOX, GOLD, q.x, q.y, q.z, 0.085, 0.016, 0.01); pocket(P, CREAM, 0.12, 0.4, 0.095, 0.12); pen(P, 0.13, 0.41, 0x2b2740); yoke(Q, CREAM); return [P, Q]; }, 0.38],
  ['สูท', (b, c, D) => { const tc = c === 0xe5383b ? 0xffc21a : RED; cloth(b, c, { arm: 0.54, off: 0.032, hem: 0.4, kd: FAB.pin }); cuffs(b, WHITE, 0.53, 0.036); wrists(b, GOLD, 0.05, 3); const P = D(0.032), Q = backPaint(0.032); flap(P, WHITE, [[-0.1, 0.665], [0.1, 0.665], [0, 0.2]], 0.006, 0.006); over(P, WHITE); tie(P, tc, 0.585, 0.26); line(P, shade(tc, 1.7), [[-0.028, 0.385], [0.03, 0.42]], 0.004, 0.041); for (const s of [-1, 1]) lapel(P, c, s);
    line(P, shade(c, 0.45), [[0, 0.19], [0.008, 0.08], [0.02, -0.04]], 0.005, 0.006); stud(P, 0.03, 0.14); stud(P, 0.034, 0.05); line(P, shade(c, 0.45), [[0.075, 0.37], [0.12, 0.375], [0.165, 0.385]], 0.006, 0.008); flap(P, WHITE, [[0.09, 0.375], [0.15, 0.385], [0.15, 0.42], [0.135, 0.405], [0.122, 0.435], [0.108, 0.405], [0.095, 0.42]], 0.008, 0.006); stud(P, -0.125, 0.545, GOLD, 0.011, 0.026);
    line(Q, shade(c, 0.5), [[0, 0.6], [0, 0.3], [0, -0.03]], 0.004, 0.004); line(Q, shade(c, 0.35), [[0.004, 0.1], [0.008, 0.03], [0.014, -0.045]], 0.009, 0.006); return [P, Q]; }, 0.54],
  ['เสื้อช็อปช่าง', (b, c, D) => { const d = shade(c, 0.78); cloth(b, c, { arm: 0.53, off: 0.034, hem: 0.46 }); cuffs(b, d, 0.51, 0.052); b.shell(d, [[0, 1, -0.45], [0, -1, 0.5]], 0.04); b.shell(SILVER, [[1, 0, -0.33], [-1, 0, 0.362], [0, -1, 1.05]], 0.05, { kd: 0 }); const P = D(0.034), Q = backPaint(0.034); flap(P, WHITE, [[-0.05, 0.665], [0.05, 0.665], [0, 0.5]], 0.002, 0.005); over(P, c); line(P, shade(c, 0.5), [[0, 0.5], [0, 0.25], [0, 0.03]], 0.013, 0.005); line(P, SILVER, [[0, 0.5], [0, 0.25], [0, 0.03]], 0.005, 0.009); const z = front(P, 0, 0.47, 0.018); P.d(BOX, GOLD, z.x, z.y - 0.02, z.z, 0.016, 0.045, 0.01);
    for (const s of [-1, 1]) pocket(P, c, 0.12 * s, 0.37, 0.115, 0.14, 1); nametag(P, -0.12, 0.425); pen(P, 0.15, 0.4, 0xe5383b); for (const s of [-1, 1]) line(P, shade(c, 0.45), mir(s, [[0.1, 0.17], [0.135, 0.12], [0.15, 0.06]]), 0.006, 0.006); line(Q, shade(c, 0.55), [[-0.17, 0.47], [0, 0.45], [0.17, 0.47]], 0.004, 0.004); crest(Q, 0.28, c, 0.105); return [P, Q]; }, 0.53],
  ['คาร์ดิแกน', (b, c, D, l) => { const d = shade(c, 0.76), rb = c === 0xe5383b ? 0x36446b : RED; cloth(b, c, { arm: 0.53, off: 0.032, hem: 0.45, kd: FAB.knit }); cuffs(b, shade(c, 0.8), 0.51, 0.042, FAB.rib); b.shell(shade(c, 0.84), [[0, 1, -0.45], [0, -1, 0.49]], 0.037, { kd: FAB.rib }); const P = D(0.032), Q = backPaint(0.032); flap(P, WHITE, [[-0.09, 0.665], [0.09, 0.665], [0.06, 0.3], [0.05, 0.0], [-0.05, 0.0], [-0.06, 0.3]], 0.003, 0.006); line(P, 0xc9c0dc, [[0, 0.5], [0, 0.3], [0, 0.02]], 0.0035, 0.012); buttons(P, 0xefe6d2, 0.36, 0.06, 4, 0); over(P, WHITE); ribbon(P, rb, 0.53, 0.8); nametag(P, 0.135, 0.38);
    for (const s of [-1, 1]) { line(P, d, [[0.1 * s, 0.62], [0.07 * s, 0.32], [0.058 * s, 0.0]], 0.016, 0.008); line(P, shade(c, 0.5), [[0.118 * s, 0.6], [0.089 * s, 0.32], [0.077 * s, 0.0]], 0.003, 0.008); pocket(P, c, 0.14 * s, 0.17, 0.095, 0.11); line(P, WHITE, [[0.095 * s, 0.155], [0.14 * s, 0.155], [0.185 * s, 0.155]], 0.006, 0.014); } for (let k = 0; k < 4; k++) stud(P, 0.068, 0.3 - k * 0.085, 0x7a4a2e, 0.013, 0.02); return [P, Q]; }, 0.53],
  ['เชิ้ตลายทาง', (b, c, D) => { cloth(b, c, { arm: 0.55, puff: 0.02, kd: FAB.stripe }); cuffs(b, WHITE, 0.52, 0.05); wrists(b, GOLD, 0.058); const P = D(0.024), Q = backPaint(0.024), br = 0x3a3346; over(P, WHITE); placket(P, WHITE); buttons(P, 0xefe6d2, 0.42, 0.08, 5, 0); for (const s of [-1, 1]) { P.add(S, br, 0.036 * s, 0.545, front(P, 0, 0.545, 0.04).z, 0.036, 0.034, 0.016, 0, 0, 0.12 * s); line(P, br, [[0.125 * s, 0.6], [0.12 * s, 0.4], [0.115 * s, 0.17]], 0.013, 0.007); stud(P, 0.117 * s, 0.27, GOLD, 0.012, 0.014); line(Q, br, [[0.125 * s, 0.6], [0.07 * s, 0.42], [0.0, 0.32]], 0.013, 0.007); } P.d(S, shade(br, 1.6), 0, 0.545, front(P, 0, 0.545, 0.05).z, 0.012, 0.016, 0.012); line(Q, br, [[0, 0.32], [0, 0.25], [0, 0.17]], 0.013, 0.008); stud(Q, 0, 0.32, GOLD, 0.015, 0.014); return [P, Q]; }, 0.55],
  ['เสื้อเชฟ', (b, c, D) => { const k = pale(c) ? 0x34374a : WHITE, sc = c === 0xe5383b ? 0x3565c9 : RED; cloth(b, c, { arm: 0.53, off: 0.03, hem: 0.47 }); cuffs(b, k, 0.505, 0.05); const P = D(0.03), Q = backPaint(0.03); P.add(TOR(0.108, 0.034), c, 0, 0.685, -0.012, 1, 1.05, 1.3, PI / 2 + 0.1); P.d(TOR(0.112, 0.008), k, 0, 0.725, -0.01, 1, 1.05, 1, PI / 2 + 0.1); line(P, k, [0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.03].map(y => [0.1, y]), 0.0045, 0.009); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) stud(P, 0.062 * s, 0.44 - i * 0.115, k, 0.015, 0.012);
    P.add(TOR(0.13, 0.026), sc, 0, 0.665, -0.004, 1, 1.05, 1.1, PI / 2 + 0.2); const q = front(P, 0, 0.555, 0.03); P.add(S, shade(sc, 0.8), 0, q.y + 0.01, q.z, 0.024, 0.028, 0.02); for (const s of [-1, 1]) flap(P, sc, mir(s, [[0.002, 0.555], [0.03, 0.55], [0.055, 0.46], [0.02, 0.44]]), 0.012, 0.008); pocket(P, c, -0.14, 0.4, 0.075, 0.1); pen(P, -0.14, 0.41, 0x2b2740); nametag(P, 0.15, 0.37, 0xe5383b); line(Q, shade(c, 0.66), [[-0.16, 0.5], [0, 0.475], [0.16, 0.5]], 0.004, 0.004); line(Q, k, [[-0.12, 0.17], [0, 0.17], [0.12, 0.17]], 0.012, 0.006); return [P, Q]; }, 0.53],
  ['เสื้อกั๊กออฟฟิศ', (b, c, D) => { const tc = c === 0xe5383b ? 0x36446b : RED; cloth(b, CREAM, { arm: 0.55, off: 0.02 }); cuffs(b, WHITE, 0.52, 0.046); wrists(b, GOLD, 0.054); b.shell(c, [[0, 1, -0.45], [-1, -0.5, 0.71], NECK], 0.036, { kd: FAB.pin }); const P = D(0.036), Q = backPaint(0.036); flap(P, CREAM, [[-0.11, 0.665], [0.11, 0.665], [0, 0.3]], 0.002, 0.006); over(P, CREAM); tie(P, tc, 0.585, 0.32); for (const s of [-1, 1]) line(P, shade(c, 0.6), [[0.112 * s, 0.655], [0.058 * s, 0.48], [0.002 * s, 0.29]], 0.009, 0.01); line(P, shade(c, 0.5), [[0, 0.29], [0, 0.15], [0, 0.03]], 0.004, 0.005); for (let k = 0; k < 4; k++) stud(P, 0.02, 0.26 - k * 0.07, GOLD, 0.013, 0.012);
    for (const s of [-1, 1]) flap(P, shade(c, 0.75), mir(s, [[0.08, 0.13], [0.165, 0.145], [0.165, 0.11], [0.08, 0.095]]), 0.002, 0.008); nametag(P, 0.135, 0.36); flap(Q, shade(c, 0.7), [[-0.1, 0.26], [0.1, 0.26], [0.1, 0.22], [-0.1, 0.22]], 0.003, 0.008); const q = front(Q, 0, 0.24, 0.016); Q.d(BOX, GOLD, q.x, q.y, q.z, 0.045, 0.055, 0.008); Q.d(BOX, shade(c, 0.7), q.x, q.y, q.z + 0.003, 0.028, 0.034, 0.008); return [P, Q]; }, 0.55],
  ['เสื้อกั๊กเซฟตี้', (b, c, D) => { const t = pale(c) || c === 0xf5c518 || c === 0xff9d5c ? 0x36446b : CREAM, arm = [-1, -0.5, 0.71]; cloth(b, t, { off: 0.018 }); b.shell(c, [[0, 1, -0.465], arm, NECK], 0.034); for (const y of [0.54, 0.655]) { b.shell(shade(c, 0.62), [[0, 1, -y + 0.009], [0, -1, y + 0.049], arm], 0.037, { kd: 0 }); b.shell(SILVER, [[0, 1, -y], [0, -1, y + 0.04], arm], 0.041, { kd: 0 }); } b.shell(SILVER, [[1, 0, -0.105], [-1, 0, 0.142], [0, 1, -0.69], [0, -1, 1.0]], 0.041, { kd: 0 });
    const P = D(0.034), Q = backPaint(0.034); flap(P, t, [[-0.085, 0.67], [0.085, 0.67], [0, 0.47]], 0.002, 0.005); P.add(TOR(0.1, 0.024), shade(t, 0.8), 0, 0.695, -0.008, 1, 1.02, 1.1, PI / 2 + 0.12); line(P, shade(c, 0.4), [[0, 0.47], [0, 0.25], [0, 0.0]], 0.01, 0.01); line(P, GOLD, [[0, 0.47], [0, 0.25], [0, 0.0]], 0.004, 0.014); nametag(P, 0.045, 0.41, 0xe5383b); pocket(P, c, 0.125, 0.105, 0.1, 0.1, 1); pocket(P, c, -0.125, 0.105, 0.1, 0.1, 1); flap(Q, SILVER, [[-0.075, 0.5], [0.075, 0.5], [0.075, 0.4], [-0.075, 0.4]], 0.004, 0.006); for (const y of [0.47, 0.43]) line(Q, 0x36446b, [[-0.055, y], [0, y], [0.055, y]], 0.008, 0.013); return [P, Q]; }, 0.36],
  ['ผ้ากันเปื้อน', (b, c, D, l) => { const d = shade(c, 0.7), al = 0.036; cloth(b, CREAM, { arm: 0.4 }); cuffs(b, shade(CREAM, 0.9), 0.37, 0.047); b.shell(c, [[0, 1, -0.59], [0, -1, 0.85], [-1, -0.12, 0.262]], al, { kd: FAB.denim, hide: p => p.z < 0 }); const P = D(0.024), Q = backPaint(0.024); over(P, CREAM); placket(P, CREAM); buttons(P, 0xd8cfc0, 0.5, 0.42, 2, 0);
    for (const s of [-1, 1]) { P.add(band([front(P, 0.115 * s, 0.455, 0.018), front(P, 0.115 * s, 0.58, 0.012), V(0.11 * s, 0.675, 0.01)], 0.017, 0.007, V(0, 0.3, 1)), d); stud(P, 0.115 * s, 0.45, GOLD, 0.014, 0.026); line(Q, d, [[0.11 * s, 0.62], [0.0, 0.42], [-0.13 * s, 0.24]], 0.016, 0.008); } const A = D(al + 0.004); pocket(A, c, 0.06, 0.38, 0.09, 0.11); pen(A, 0.045, 0.39, 0xe5383b); pen(A, 0.07, 0.392, 0x2fa36b); nametag(A, -0.07, 0.36);
    if (l.bottom < 2) { const W = p => weigh(p, 0.55), fn = (u, v, o = 0) => { const a = (u - 0.5) * 2.5, r = 1.11 + 0.1 * v + o; return V(Math.sin(a) * 0.303 * r, 0.612 - 0.3 * v, Math.cos(a) * 0.262 * r); }; b.grid(7, 20, (u, v) => fn(u, v), c, W); b.grid(1, 20, (u, v) => fn(u, 0.9 + v * 0.03, 0.012), 0xf0b45a, W); b.grid(3, 8, (u, v) => fn(0.32 + u * 0.36, 0.28 + v * 0.36, 0.022), shade(c, 0.86), W); b.grid(1, 8, (u, v) => fn(0.32 + u * 0.36, 0.28 + v * 0.05, 0.034), d, W); b.grid(3, 1, (u, v) => fn(0.495 + u * 0.01, 0.33 + v * 0.31, 0.034), d, W); const T = new Paint(); T.add(TOR(1, 0.04), d, 0, 0.606, 0.002, 0.322, 0.276, 0.36, PI / 2); for (const s of [-1, 1]) { T.add(S, d, 0.05 * s, 0.606, -0.29, 0.05, 0.032, 0.018, 0, 0, 0.25 * s); T.add(band([V(0.01 * s, 0.6, -0.29), V(0.03 * s, 0.52, -0.31), V(0.045 * s, 0.44, -0.315)], 0.014, 0.005, V(0, 0, -1)), d); } b.paint(T); } return [P, Q, A]; }, 0.4],
];
const cuff = shoe => (shoe === 2 ? 0.2 : shoe === 1 ? 0.165 : 0.075), tucked = shoe => shoe === 1 || shoe === 2;
const legs = (b, c, lo, off, k = 0, kd) => b.shell(c, [[0, 1, -lo], [0, -1, 0.62]], p => off + k * sm(0.4, lo, p.y), { kd });
const rolled = (b, c, lo, off, h = 0.036) => b.shell(C(c).lerp(C(WHITE), 0.35), [[0, 1, -lo], [0, -1, lo + h]], off);
function trousers(b, c, shoe, off, top, kd, work) { // belted over a tucked-in shirt, or running up under a jacket
  const inn = TUCK.has(top), at = inn ? off + 0.008 : 0.014, k = tucked(shoe) ? 0 : 0.012, P = chestPaint(at), Q = backPaint(at); b.shell(c, [[0, 1, -cuff(shoe)], [0, -1, inn ? 0.605 : 0.62]], p => 0.014 + (at - 0.014) * sm(0.27, 0.39, p.y) + k * sm(0.34, 0.08, p.y), { kd });
  for (const s of [-1, 1]) { line(P, shade(c, 0.48), mir(s, [[0.12, 0.1], [0.155, 0.05], [0.185, -0.01]]), 0.004, 0.004); if (work) pocket(Q, c, 0.1 * s, 0.015, 0.105, 0.11); else { line(Q, shade(c, 0.48), mir(s, [[0.06, 0.0], [0.1, 0.0], [0.14, 0.0]]), 0.005, 0.004); stud(Q, 0.1 * s, -0.018, shade(c, 0.4), 0.007, 0.004); } } line(P, shade(c, 0.5), [[0, 0.13], [0.006, 0.05], [0, -0.03]], 0.004, 0.004);
  if (inn) { const lt = c === 0x34374a || c === 0x36446b ? 0x8a5a3c : 0x3a2c2a; b.shell(lt, [[0, 1, -0.563], [0, -1, 0.603]], at + 0.009, { kd: 0 }); const q = front(P, 0, 0.166, 0.018); P.add(BOX, GOLD, q.x, q.y, q.z, 0.062, 0.06, 0.012); P.d(BOX, lt, q.x, q.y, q.z + 0.003, 0.038, 0.034, 0.012); for (const [Z, x] of [[P, 0.1], [P, -0.1], [Q, 0.1], [Q, -0.1], [Q, 0]]) flap(Z, shade(c, 0.8), [[x - 0.008, 0.2], [x + 0.008, 0.2], [x + 0.008, 0.13], [x - 0.008, 0.13]], 0.01, 0.007); if (work) { P.add(BOX, 0xe0a030, 0.2, 0.1, front(P, 0.2, 0.1, 0.012).z, 0.06, 0.12, 0.03, 0, 0.7, 0); P.d(CYL(0.012, 0.012, 0.09, 8), 0xe5383b, 0.205, 0.185, front(P, 0.2, 0.18, 0.02).z); P.d(CYL(0.006, 0.006, 0.07, 6), SILVER, 0.185, 0.19, front(P, 0.19, 0.18, 0.03).z); } }
  b.paint(P, DS, DP); b.paint(Q, DB, DP);
}
function hips(b, c, off) { // slanted front pockets, patch pockets behind
  const P = chestPaint(off), Q = backPaint(off); for (const s of [-1, 1]) { line(P, shade(c, 0.5), mir(s, [[0.095, 0.03], [0.13, -0.015], [0.185, -0.045]]), 0.004, 0.004); stud(P, 0.19 * s, -0.045, GOLD, 0.007, 0.006); pocket(Q, c, 0.1 * s, 0.015, 0.105, 0.11); } b.paint(P, DS, DP); b.paint(Q, DB, DP);
}
function skirt(b, c, y1, r1, n, deep, trim) { // pleats, over the tucked-in top
  const y0 = 0.6, fn = (u, v, o = 0) => { const a = u * PI * 2, q = (u * n) % 1, t = Math.pow(v, 1.1), k = 1 + deep * v * (q < 0.75 ? 0.5 - q / 0.75 : -0.5 + (q - 0.75) * 4), r = (1 + (r1 - 1) * t) * k + o; return V(-Math.sin(a) * 0.303 * r, y0 + (y1 - y0) * v, -Math.cos(a) * 0.256 * r + 0.002); }, wt = p => weigh(p, 0.55), g = (rows, f, col) => b.grid(rows, n * 4, f, col, wt); g(7, fn, c);
  const lite = pale(c) ? shade(c, 0.6) : C(c).lerp(C(WHITE), 0.82), P = new Paint(); P.add(TOR(1, 0.05), shade(c, 0.78), 0, y0 - 0.006, 0.002, 0.297, 0.25, 0.42, PI / 2); for (const y of [0.012, -0.012]) P.d(TOR(1, 0.006), shade(c, 0.5), 0, y0 - 0.006 + y, 0.002, 0.312, 0.265, 0.5, PI / 2);
  if (trim) { if (trim === 1) { g(1, (u, v) => fn(u, 0.86 + v * 0.03, 0.012), lite); } else { g(1, (u, v) => fn(u, 0.93 + v * 0.012, 0.006), shade(c, 0.6)); for (const s of [-1, 1]) P.d(band([V(0.13 * s, 0.56, 0.25), V(0.17 * s, 0.52, 0.243), V(0.215 * s, 0.5, 0.222)], 0.004, 0.005, V(0, 0, 1)), shade(c, 0.45)); P.d(band([V(0, 0.57, -0.262), V(0, 0.45, -0.275), V(0, 0.27, -0.292)], 0.004, 0.004, V(0, 0, -1)), shade(c, 0.45)); P.d(band([V(0, 0.36, -0.286), V(0.008, 0.31, -0.291), V(0.018, 0.266, -0.296)], 0.012, 0.004, V(0, 0, -1)), shade(c, 0.3)); } P.add(BOX, GOLD, 0, y0 - 0.006, 0.268, 0.07, 0.056, 0.014); P.d(BOX, shade(c, 0.6), 0, y0 - 0.006, 0.272, 0.044, 0.032, 0.014); if (trim === 1) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) P.d(SS, GOLD, 0.1 * s, 0.535 - k * 0.045, 0.258 + k * 0.012, 0.012, 0.012, 0.008); }
  else { const lace = pale(c) ? shade(c, 0.86) : 0xfffaf2; g(2, (u, v) => { const q = fn(u, 0.97 + v * 0.13, -0.02 + 0.05 * v); q.y += 0.01 * v * Math.cos(u * PI * 2 * n * 2); return q; }, lace); g(1, (u, v) => fn(u, 0.9 + v * 0.025, 0.012), lite); const z = 0.285, bow = shade(c, 0.62); for (const s of [-1, 1]) { P.add(S, bow, 0.055 * s, y0 - 0.002, z, 0.055, 0.036, 0.02, 0, 0, 0.25 * s); P.add(band([V(0.008 * s, y0 - 0.01, z), V(0.03 * s, y0 - 0.08, z + 0.02), V(0.05 * s, y0 - 0.15, z + 0.045)], 0.016, 0.005, V(0, 0, 1)), bow); } P.add(S, shade(c, 0.45), 0, y0 - 0.003, z + 0.01, 0.02, 0.024, 0.018); }
  b.paint(P); legs(b, shade(c, 0.6), 0.33, 0.008);
}
function under(P, bottom, top) {
  if (bottom < 2 && !TUCK.has(top)) return; const hid = i => { const x = Math.abs(P.p[i * 3]), y = P.p[i * 3 + 1]; return bottom < 4 ? y < 0.2 : y < 0.29 || (!P.back && y < 0.515 && x < 0.135); };
  for (const k of ['ix', 'ix2']) { const o = []; for (let i = 0; i < P[k].length; i += 3) { const t = [P[k][i], P[k][i + 1], P[k][i + 2]]; if (!t.some(hid)) o.push(...t); } P[k] = o; }
}
TOPS.push(
  ['ข้าราชการกากี', (b, c, D) => { const d = shade(c, 0.84); cloth(b, c, { arm: 0.55, puff: 0.02 }); cuffs(b, d, 0.525, 0.05); wrists(b, GOLD, 0.058); boards(b, 0.036, 0x2b2740, GOLD); const P = D(0.024), Q = backPaint(0.024); over(P, c); placket(P, c); buttons(P, GOLD, 0.44, 0.08, 5, 0); for (const s of [-1, 1]) { pocket(P, c, 0.118 * s, 0.37, 0.105, 0.13, 1); stud(P, 0.062 * s, 0.575, GOLD, 0.014, 0.034); } nametag(P, -0.122, 0.425, 0x2b2740); ribbons(P, 0.122, 0.408); yoke(Q, c); return [P, Q]; }, 0.55],
  ['ข้าราชการชุดขาว', (b, c, D) => { const d = shade(c, 0.8); cloth(b, c, { arm: 0.54, off: 0.032, hem: 0.42 }); cuffs(b, d, 0.528, 0.038); boards(b, 0.044, 0x2b2740, GOLD, 4); const P = D(0.032), Q = backPaint(0.032); P.add(TOR(0.108, 0.034), c, 0, 0.685, -0.012, 1, 1.05, 1.3, PI / 2 + 0.1); P.d(TOR(0.13, 0.005), d, 0, 0.66, -0.008, 1, 1.05, 1, PI / 2 + 0.1); line(P, shade(c, 0.6), [[0.026, 0.56], [0.026, 0.28], [0.026, -0.03]], 0.004, 0.006); for (let k = 0; k < 5; k++) stud(P, 0, 0.5 - k * 0.112, GOLD, 0.02, 0.012);
    for (const s of [-1, 1]) { pocket(P, c, 0.128 * s, 0.37, 0.105, 0.12, 1); pocket(P, c, 0.128 * s, 0.13, 0.115, 0.12, 1); stud(P, 0.055 * s, 0.625, GOLD, 0.016, 0.05); } nametag(P, -0.128, 0.425, 0x2b2740); ribbons(P, 0.128, 0.41); line(Q, d, [[0, 0.6], [0, 0.3], [0, -0.03]], 0.004, 0.004); line(Q, shade(c, 0.7), [[-0.17, 0.2], [0, 0.19], [0.17, 0.2]], 0.005, 0.005); return [P, Q]; }, 0.54],
);
export const BOTTOMS = [
  ['กางเกงสแล็ค', (b, c, shoe, off, top) => trousers(b, c, shoe, off, top, top === 3 || top === 8 ? FAB.pin : FAB.slack)],
  ['กางเกงช่าง', (b, c, shoe, off, top) => { trousers(b, c, shoe, off, top, FAB.denim, 1); if (!tucked(shoe)) rolled(b, c, 0.072, 0.034); b.shell(shade(c, 0.72), [[0, 1, -0.215], [0, -1, 0.305], [1, 0, -0.05], [-1, 0, 0.185]], 0.026, { hide: p => p.z < 0.01 }); const P = new Paint(); for (const s of [-1, 1]) { P.add(BOX, shade(c, 0.93), 0.25 * s, 0.36, -0.01, 0.026, 0.085, 0.1, 0, 0, 0.16 * s); P.add(BOX, shade(c, 0.76), 0.257 * s, 0.395, -0.01, 0.028, 0.03, 0.108, 0, 0, 0.16 * s); P.d(SS, GOLD, 0.273 * s, 0.387, -0.01, 0.006, 0.011, 0.011); } b.paint(P); }],
  ['กระโปรงทรงสอบ', (b, c) => skirt(b, c, 0.265, 1.12, 6, 0, 2)], ['กระโปรงพลีท', (b, c) => skirt(b, c, 0.285, 1.34, 18, 0.12, 1)],
  ['เอี๊ยมช่าง', (b, c, shoe, off, top) => {
    b.shell(c, [[0, 1, -cuff(shoe)], [0, -1, 0.68]], p => 0.018 + (off - 0.006) * sm(0.27, 0.39, p.y) + (tucked(shoe) ? 0 : 0.014 * sm(0.34, 0.08, p.y)), { kd: FAB.denim }); if (!tucked(shoe)) rolled(b, c, 0.072, 0.04); hips(b, c, off + 0.012); b.shell(c, [[0, 1, -0.655], [0, -1, 0.87], [-1, -0.143, 0.25]], off + 0.02, { kd: FAB.denim, hide: p => p.z < 0 }); const P = chestPaint(off + 0.024), th = 0xf0b45a; pocket(P, shade(c, 0.9), 0, 0.42, 0.115, 0.13); line(P, th, [[0, 0.415], [0, 0.36], [0, 0.3]], 0.003, 0.014); pen(P, 0.035, 0.43, 0xe5383b); flap(P, WHITE, poly(10, 0.02, -0.032, 0.37, 0.45), 0.013, 0.005);
    line(P, shade(c, 0.5), [[0, 0.25], [0.004, 0.1], [0, -0.03]], 0.004, 0.004); for (const s of [-1, 1]) { P.add(band([front(P, 0.09 * s, 0.47, 0.012), front(P, 0.105 * s, 0.58, 0.01), V(0.11 * s, 0.665, 0.02), ...(top === 99 ? [V(0.105 * s, 0.655, -0.08)] : [V(0.1 * s, 0.62, -0.17), V(0.05 * s, 0.4, -0.235), V(0.03 * s, 0.24, -0.25)])], 0.022, 0.01, V(0, 0.3, 1)), c); const q = front(P, 0.09 * s, 0.47, 0.026); P.d(BOX, 0xd9dce6, q.x, q.y + 0.012, q.z - 0.004, 0.05, 0.05, 0.008); P.d(S, GOLD, q.x, q.y, q.z, 0.018, 0.024, 0.01); for (let k = 0; k < 2; k++) stud(P, 0.2 * s, 0.2 - k * 0.06, GOLD, 0.011, 0.006); } b.paint(P, DS, DP); }],
];
function shoes(b, kind, c) {
  if (kind === 5) return; const dark = 0x2b2430, dome = new THREE.SphereGeometry(1, 20, 8, 0, PI * 2, 0, PI / 2), acc = pale(c) ? 0x3565c9 : WHITE;
  const outline = new THREE.Shape(); outline.moveTo(0, 0.135); outline.bezierCurveTo(0.12, 0.135, 0.1, -0.02, 0.106, -0.08); outline.bezierCurveTo(0.112, -0.24, -0.112, -0.24, -0.106, -0.08); outline.bezierCurveTo(-0.1, -0.02, -0.12, 0.135, 0, 0.135);
  const sole = (h, y = 0) => new THREE.ExtrudeGeometry(outline, { depth: h, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 8 }).rotateX(-PI / 2).translate(0, 0.006 + y, 0);
  if (kind === 2) { b.shell(c, [[0, 1, -0.07], [0, -1, 0.245]], 0.026); b.shell(shade(c, 0.72), [[0, 1, -0.215], [0, -1, 0.25]], 0.038); b.shell(shade(c, 0.55), [[0, 1, -0.115], [0, -1, 0.143]], 0.034, { kd: 0 }); }
  for (const s of [-1, 1]) {
    const P = new Paint(), up = (h, col = c) => { P.add(dome, col, 0, 0.03, 0.035, 0.104, h, 0.168); P.add(dome, col, 0, 0.03, -0.03, 0.1, h + 0.03, 0.1); };
    if (kind === 0 || kind === 1) {
      P.add(sole(0.026), WHITE); P.d(sole(0.001, 0.012), shade(c, 0.8), 0, 0, 0, 1.025, 1, 1.015); up(0.09); P.add(dome, WHITE, 0, 0.032, 0.122, 0.082, 0.066, 0.092); P.d(TOR(0.07, 0.004, PI), shade(WHITE, 0.72), 0, 0.034, 0.108, 1.1, 0.95, 1, -0.25);
      P.add(S, shade(c, 0.78), 0, kind ? 0.16 : 0.118, 0.055, 0.045, kind ? 0.06 : 0.032, 0.03, -0.35); for (let i = kind ? 2 : 0; i < 4; i++) for (const k of [-1, 1]) P.d(BOX, WHITE, 0, 0.129 - i * 0.011, 0.045 + i * 0.022, 0.092, 0.009, 0.009, 0.4, 0.3 * k, 0); if (!kind) for (const k of [-1, 1]) P.d(S, WHITE, 0.028 * k, 0.139, 0.052, 0.024, 0.009, 0.013, 0, 0, 0.5 * k); P.d(BOX, acc, 0, 0.085, -0.127, 0.04, 0.065, 0.012, 0.15);
      if (kind) { P.add(CYL(0.096, 0.1, 0.12, 20), c, 0, 0.12, -0.018); P.add(TOR(0.094, 0.013), WHITE, 0, 0.178, -0.018, 1, 1, 1, PI / 2); for (const k of [-1, 1]) { P.d(CYL(0.034, 0.034, 0.012, 18), WHITE, 0.098 * k, 0.125, -0.018, 1, 1, 1, 0, 0, PI / 2); P.d(starGeo(0.027, 0.004), pale(c) ? 0x3565c9 : c, 0.102 * k, 0.125, -0.018, 1, 1, 1, 0, (PI / 2) * k, 0); } for (let i = 0; i < 2; i++) P.d(BOX, WHITE, 0, 0.158 - i * 0.022, 0.078, 0.07, 0.009, 0.012, 0, 0, i ? 0.25 : -0.25); }
      else { P.add(TOR(0.086, 0.017), shade(c, 0.75), 0, 0.105, -0.018, 1, 1, 1, PI / 2); for (const k of [-1, 1]) for (const z of [0, 0.032]) P.d(band([V(0.104 * k, 0.04, z - 0.012), V(0.1 * k, 0.072, z), V(0.082 * k, 0.1, z + 0.012)], 0.009, 0.005, V(k, 0.3, 0)), acc); }
    } else if (kind === 2) {
      P.add(sole(0.034), dark); P.d(sole(0.001, 0.036), 0xd9a45a, 0, 0, 0, 1.015, 1, 1.01); for (let i = 0; i < 5; i++) for (const k of [-1, 1]) P.d(BOX, 0x15111a, 0.1 * k, 0.014, -0.08 + i * 0.045, 0.02, 0.022, 0.02); up(0.095); 
      P.add(BOX, GOLD, 0.045 * s, 0.13, 0.112, 0.052, 0.05, 0.02, -0.15, 0.4 * s, 0); P.d(BOX, shade(c, 0.55), 0.046 * s, 0.13, 0.117, 0.025, 0.026, 0.016, -0.15, 0.4 * s, 0); P.d(band([V(-0.075, 0.06, 0.105), V(0, 0.098, 0.13), V(0.075, 0.06, 0.105)], 0.004, 0.005, V(0, 1, 0.6)), shade(c, 0.5));
    } else if (kind === 3) {
      P.add(sole(0.014), dark); P.add(BOX, dark, 0, 0.018, -0.075, 0.15, 0.036, 0.09); up(0.072); P.d(TOR(0.08, 0.01), shade(c, 0.6), 0, 0.09, -0.012, 1, 1.1, 1, PI / 2); P.add(band([V(-0.098, 0.05, 0.045), V(-0.055, 0.094, 0.075), V(0, 0.103, 0.085), V(0.055, 0.094, 0.075), V(0.098, 0.05, 0.045)], 0.02, 0.006, V(0, 1, 0.3)), shade(c, 0.7)); P.d(BOX, GOLD, 0, 0.112, 0.086, 0.05, 0.008, 0.02, 0.3); P.d(band([V(-0.07, 0.055, 0.125), V(0, 0.076, 0.15), V(0.07, 0.055, 0.125)], 0.0035, 0.005, V(0, 1, 0.7)), shade(c, 0.45)); P.d(S, C(c).lerp(C(WHITE), 0.45), 0.03, 0.07, 0.155, 0.02, 0.008, 0.012);
    } else { P.add(sole(0.018), c); P.d(sole(0.001, 0.008), WHITE, 0, 0, 0, 1.02, 1, 1.015); for (const k of [-1, 1]) { P.add(band([V(0.1 * k, 0.03, 0.0), V(0.07 * k, 0.085, 0.045), V(0, 0.06, 0.1)], 0.02, 0.01, V(0, 1, 0.4)), shade(c, 0.7)); P.d(band([V(0.1 * k, 0.034, 0.0), V(0.07 * k, 0.091, 0.045), V(0, 0.066, 0.1)], 0.004, 0.011, V(0, 1, 0.4)), WHITE); } for (let k = 0; k < 5; k++) P.d(SS, WHITE, Math.cos(k * 1.257) * 0.022, 0.082, 0.092 + Math.sin(k * 1.257) * 0.022, 0.016, 0.009, 0.016); P.d(SS, GOLD, 0, 0.09, 0.092, 0.012); }
    b.paint(P, undefined, V(J.hip.x * s, 0, -0.01), only('f' + (s > 0 ? 1 : 0)));
  }
}

// ---- hats and things on the face, in hair space ----
const old = k => OLD_EXTRAS[k][1];
export const HATS = [
  ['ไม่ใส่', () => {}], ['หูฟัง', old(2), V(0.95, 0.9, 1)], ['เนคไทคาดหัว', old(3), V(0.94, 1, 0.98)], ['ผ้าปิดตานอน', old(4), V(0.93, 1, 1)], ['หูแมว', old(6)], ['มงกุฎ', old(7), V(1, 0.92, 1)], ['หมวกปาร์ตี้', old(8)],
  ['หมวกแก๊ป', (P, h, c) => { P.add(new THREE.SphereGeometry(HR * 1.19, 36, 14, 0, PI * 2, 0, 0.42 * PI), c, 0, 0.02, -0.01, 1, 0.98, 1); P.add(TOR(HR * 1.15, 0.03), shade(c, 0.75), 0, 0.18, -0.01, 1, 1, 1, PI / 2); P.add(CYL(0.42, 0.42, 0.03, 32), shade(c, 0.75), 0, 0.17, 0.53, 1, 1, 0.86, 0.12); P.add(S, shade(c, 0.75), 0, 0.68, -0.01, 0.05, 0.03, 0.05); P.d(CYL(0.13, 0.13, 0.03, 24), WHITE, 0, 0.36, 0.555, 1, 1, 1, PI / 2 - 0.5); }],
  ['หูกระต่าย', (P, h, c) => { for (const s of [-1, 1]) { P.add(S, WHITE, 0.22 * s, 0.88, -0.02, 0.105, 0.36, 0.06, -0.06, 0, -0.16 * s); P.d(S, 0xff9db5, 0.22 * s, 0.88, 0.025, 0.06, 0.27, 0.03, -0.06, 0, -0.16 * s); } }],
  ['โบว์ใหญ่', (P, h, c) => { for (const s of [-1, 1]) { P.add(S, c, 0.2 * s, 0.63, 0.1, 0.2, 0.14, 0.08, 0, 0, 0.35 * s); P.d(S, shade(c, 0.7), 0.17 * s, 0.62, 0.155, 0.1, 0.05, 0.03, 0, 0, 0.35 * s); } P.add(S, shade(c, 0.82), 0, 0.59, 0.13, 0.08, 0.085, 0.07); }],
  ['ต้นอ่อน', P => { P.add(CYL(0.018, 0.022, 0.2, 8), 0x3f8f45, 0, 0.66, 0); for (const s of [-1, 1]) P.add(S, 0x6cc24a, 0.12 * s, 0.79, 0, 0.13, 0.035, 0.075, 0, 0, 0.45 * s); }],
  ['หมวกเซฟตี้', (P, h, c) => { P.add(new THREE.SphereGeometry(HR * 1.21, 36, 14, 0, PI * 2, 0, 0.42 * PI), c, 0, 0.03, -0.01, 1, 1.02, 1); P.add(CYL(HR * 1.36, HR * 1.4, 0.03, 40), shade(c, 0.85), 0, 0.185, 0.03, 1, 1, 1.04, 0.04); for (const x of [-0.14, 0, 0.14]) P.add(TOR(HR * 1.2, 0.028, PI * 0.72), shade(c, 0.9), x, 0.04, -0.01, 1, 1.02, 1, 0, PI / 2, 0.44); P.d(CYL(0.1, 0.1, 0.02, 24), WHITE, 0, 0.4, 0.585, 1, 1, 1, PI / 2 - 0.55); P.d(BOX, 0x2fa36b, 0, 0.405, 0.6, 0.1, 0.03, 0.012, -0.55); P.d(BOX, 0x2fa36b, 0, 0.405, 0.6, 0.03, 0.1, 0.012, -0.55); }],
  ['หมวกเชฟ', P => { P.add(CYL(0.42, 0.4, 0.26, 36), 0xf4f1ea, 0, 0.6, -0.02); for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2; P.add(S, WHITE, Math.sin(a) * 0.27, 0.84, Math.cos(a) * 0.27 - 0.02, 0.24, 0.2, 0.24); } P.add(S, WHITE, 0, 0.92, -0.02, 0.32, 0.18, 0.32); for (let k = 0; k < 18; k++) { const a = (k / 18) * PI * 2; P.d(BOX, 0xd9d3e2, Math.sin(a) * 0.412, 0.6, Math.cos(a) * 0.412 - 0.02, 0.01, 0.2, 0.008, 0, a, 0); } }],
];
HATS.push(['หมวกหม้อตาล', (P, h, c) => { P.add(new THREE.SphereGeometry(HR * 1.18, 36, 12, 0, PI * 2, 0, 0.42 * PI), shade(c, 0.95), 0, 0.02, -0.01, 1, 0.8, 1); P.add(CYL(HR * 1.17, HR * 1.15, 0.13, 40), 0x2b2740, 0, 0.24, -0.01); P.add(S, c, 0, 0.47, 0.0, HR * 1.42, 0.235, HR * 1.42, 0.1); P.d(TOR(HR * 1.17, 0.012), GOLD, 0, 0.19, -0.01, 1, 1, 1, PI / 2); P.add(CYL(0.36, 0.36, 0.028, 32), 0x2b2740, 0, 0.17, 0.4, 1.05, 1, 0.9, 0.26); P.add(CYL(0.075, 0.075, 0.03, 20), GOLD, 0, 0.3, HR * 1.2, 1, 1, 1, PI / 2 - 0.1); P.d(S, 0xffe9a8, 0, 0.31, HR * 1.2 + 0.02, 0.035, 0.045, 0.02); }]);
const rims = (P, col, lens) => { for (const s of [-1, 1]) { P.d(TOR(0.155, 0.019), col, 0.235 * s, -0.2, 0.5, 1.02, 0.95, 1, 0.02, 0.4 * s, 0); if (lens) P.d(CYL(0.15, 0.15, 0.014, 28), lens, 0.235 * s, -0.2, 0.5, 1, 1, 0.95, PI / 2, 0, -0.4 * s); P.add(band([V(0.375 * s, -0.17, 0.42), V(0.49 * s, -0.17, 0.2), V(0.55 * s, -0.2, -0.02)], 0.014, 0.01, V(s, 0, 0)), col); } P.add(BOX, col, 0, -0.19, 0.545, 0.12, 0.022, 0.02); };
export const FACEWEAR = [
  ['ไม่ใส่', () => {}], ['แว่นกลม', P => rims(P, 0x3a2f45)], ['แว่นดำ', P => rims(P, 0x1d1a26, 0x2b2738)],
  ['หนวดเข้ม', (P, h) => { for (const s of [-1, 1]) P.add(lock([V(0.0, -0.33, 0.535), V(0.09 * s, -0.315, 0.53), V(0.18 * s, -0.36, 0.5), V(0.25 * s, -0.3, 0.46)], 0.045, 0.03, V(0, 0, 1)), h); }],
  ['หน้ากากอนามัย', (P, h, c) => { const g = new THREE.SphereGeometry(HR, 28, 14, PI / 2 - 0.62, 1.24, PI * 0.655, PI * 0.19), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.555 - x * x * 1.25 - Math.max(0, -y - 0.36) ** 2 * 1.6); } g.computeVertexNormals(); P.add(g, 0xcfe8f5); for (const s of [-1, 1]) P.add(band([V(0.31 * s, -0.24, 0.44), V(0.44 * s, -0.24, 0.24), V(0.55 * s, -0.26, 0.0)], 0.01, 0.006, V(s, 0, 0)), WHITE); }],
];

// ---- faces: a transparent picture on the front of the head ----
const FW = 0.84, FY = 1.89, faces = new Map();
export function faceMat(c, mood) {
  const key = [c.eye, c.eyes, c.brow, c.mouth, c.mark, c.hair, c.skin, mood].join(); if (faces.has(key)) return faces.get(key); if (faces.size > (LOW ? 64 : 160)) { const [k, m] = faces.entries().next().value; m.map.dispose(); m.dispose(); faces.delete(k); }
  const cv = document.createElement('canvas'); cv.width = cv.height = LOW ? 384 : 1024; const g = cv.getContext('2d'); g.scale(cv.width / 512, cv.width / 512); g.lineCap = g.lineJoin = 'round'; const es = c.eyes, INK = '#33234d', H = k => '#' + k.getHexString(), brow = H(C(c.hair).lerp(C(0x4a3468), 0.4)), hot = mood === 'angry';
  const curve = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 4) g.lineTo(p[2], p[3]); else g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); }, blob = (x, y, a, b = a, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  if (c.mark !== 1) for (const s of [-1, 1]) { g.fillStyle = 'rgba(246,105,120,.17)'; for (const k of [1, 0.8, 0.6, 0.4]) blob(256 + s * 158, 382, 42 * k, 25 * k); }
  if (c.mark === 2) { g.fillStyle = H(C(c.skin).multiplyScalar(0.55)); for (const s of [-1, 1]) for (const [x, y] of [[128, 372], [146, 384], [166, 374], [158, 396], [182, 388]]) blob(256 + s * x, y, 3.6); }
  if (c.mark === 3) { g.fillStyle = INK; blob(256 + 78, 372, 5); }
  if (c.mark === 4) { g.save(); g.translate(256 - 158, 384); g.rotate(-0.35); g.fillStyle = '#f0b98a'; g.beginPath(); g.roundRect(-36, -13, 72, 26, 12); g.fill(); g.fillStyle = '#fbe0c4'; g.fillRect(-13, -13, 26, 26); g.restore(); }
  if (c.mark === 5) { g.strokeStyle = '#c4626a'; curve(6, 256 + 128, 352, 256 + 172, 408); for (const t of [0.25, 0.5, 0.75]) { const x = 384 + 44 * t, y = 352 + 56 * t; curve(4, x - 9, y + 8, x + 9, y - 8); } }
  for (const s of [-1, 1]) {
    const x = 256 + s * 116, y = 300, X = k => x + s * k; g.save(); g.translate(x, y); g.scale(1.2, 1.24); g.translate(-x, -y); g.strokeStyle = g.fillStyle = INK;
    if (mood === 'ko') { curve(12, x - 30, y - 30, x + 30, y + 30); curve(12, x + 30, y - 30, x - 30, y + 30); }
    else if (mood === 'ouch') { curve(12, X(36), y - 28, X(-28), y); curve(12, X(-28), y, X(36), y + 26); }
    else if (mood === 'happy' || (es === 5 && mood === 'calm')) curve(12, x - 38, y + 12, x, y - 44, x + 38, y + 12);
    else if (mood === 'blink') { curve(11, x - 40, y + 4, x, y + 32, x + 40, y + 4); }
    else if (es === 3) { g.fillStyle = INK; blob(x, y + 2, 22, 31); g.fillStyle = '#fff'; blob(x - 6, y - 10, 8); }
    else if (es === 5) { curve(12, X(-36), y + 4, X(38), y - 8); }
    else {
      const T = es === 1 ? 42 : es === 2 ? 26 : 54, Q = es === 1 ? 40 : 46, tilt = es === 1 ? -13 : es === 2 ? 8 : 0;
      const lid = () => { g.moveTo(X(-42), y - 6); g.quadraticCurveTo(X(-32), y - T, X(4), y - T); g.quadraticCurveTo(X(40), y - T, X(48), y - 4 + tilt); };
      g.save(); g.beginPath(); lid(); g.quadraticCurveTo(X(47), y + Q, X(4), y + Q); g.quadraticCurveTo(X(-37), y + Q, X(-42), y - 6); g.closePath(); const wh = g.createLinearGradient(0, y - T, 0, y + Q); wh.addColorStop(0, '#d3d6f0'); wh.addColorStop(0.45, '#ffffff'); g.fillStyle = wh; g.fill(); g.clip();
      const ix = X(2), iy = y, e = C(c.eye); const ir = g.createLinearGradient(0, iy - 46, 0, iy + 46); ir.addColorStop(0, H(e.clone().lerp(C(0x2a1c50), 0.62))); ir.addColorStop(0.5, H(e)); ir.addColorStop(1, H(e.clone().lerp(C(0xfff0c8), 0.6))); g.fillStyle = ir; blob(ix, iy, 36, 46); g.strokeStyle = H(e.clone().lerp(C(0x2a1c50), 0.6)); g.lineWidth = 4; g.stroke();
      g.fillStyle = 'rgba(38,24,66,.88)'; if (es === 4) { const st = (r, px, py) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2 - PI / 2, q = k % 2 ? r * 0.45 : r; g.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q); } g.closePath(); g.fill(); }; g.fillStyle = '#fff7c2'; st(25, ix, iy + 3); g.fillStyle = '#fff'; blob(ix - 14, iy - 26, 9); } else { blob(ix, iy + 1, 13, 18); g.fillStyle = '#fff'; blob(ix - 11, iy - 18, 12, 14); blob(ix + 14, iy + 20, 6); } g.restore();
      g.fillStyle = INK; g.beginPath(); lid(); g.lineTo(X(60), y - 14 + tilt); g.quadraticCurveTo(X(44), y - T - 14, X(4), y - T - 14); g.quadraticCurveTo(X(-34), y - T - 10, X(-42), y - 6); g.closePath(); g.fill();
    }
    if (c.brow !== 3 || mood !== 'calm') { const up = mood === 'happy' ? -12 : 0, a = mood === 'ouch' || mood === 'ko' ? [-84, -100, -72] : hot ? [-44, -78, -100] : c.brow === 1 ? [-54, -82, -98] : c.brow === 2 ? [-94, -98, -72] : [-80, -98, -84], th = c.brow === 1 ? 15 : 9; g.fillStyle = g.strokeStyle = brow; g.lineWidth = 2; g.beginPath(); g.moveTo(X(-34), y + a[0] + up); g.quadraticCurveTo(X(6), y + a[1] + up - 4, X(48), y + a[2] + up); g.quadraticCurveTo(X(8), y + a[1] + up + th, X(-28), y + a[0] + up + th); g.closePath(); g.fill(); g.stroke(); }
    g.restore();
  }
  const my = 412, m = c.mouth; g.strokeStyle = '#a34a62'; g.fillStyle = '#a3243a'; g.lineWidth = 5;
  if (hot) { g.beginPath(); g.moveTo(224, my + 8); g.quadraticCurveTo(256, my - 18, 288, my + 8); g.quadraticCurveTo(256, my + 15, 224, my + 8); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.stroke(); curve(3, 256, my - 4, 256, my + 11); }
  else if (mood === 'ko' || mood === 'ouch') { blob(256, my + 4, 18, mood === 'ko' ? 22 : 15); g.stroke(); }
  else if (mood === 'happy' || m === 3) { const k = mood === 'happy' ? 1 : 0.66; g.beginPath(); g.moveTo(256 - 38 * k, my - 10); g.quadraticCurveTo(256, my - 2, 256 + 38 * k, my - 10); g.quadraticCurveTo(256, my + 58 * k, 256 - 38 * k, my - 10); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ff8f9f'; blob(256, my + 15 * k, 13 * k, 7 * k); if (m === 3) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(268, my - 7); g.lineTo(280, my - 8); g.lineTo(273, my + 6); g.fill(); } }
  else if (m === 1) { curve(5, 234, my - 3, 245, my + 12, 256, my - 2); curve(5, 256, my - 2, 267, my + 12, 278, my - 3); } else if (m === 2) curve(5, 243, my + 2, 269, my + 2); else if (m === 4) curve(5, 238, my + 9, 256, my - 8, 274, my + 9); else curve(5, 238, my - 4, 256, my + 14, 274, my - 4);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LOW ? 2 : 8; const mt = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); faces.set(key, mt); return mt;
}
const faceGeo = (() => { const b = new Bag(), w = C(0xffffff), seen = new Map(); for (let t = 0; t < BODY.i.length; t += 3) { const q = [0, 1, 2].map(k => BODY.i[t + k]); if (!q.every(i => PT[i].z > 0.1 && NR[i].z > 0.12 && PT[i].y > 1.07 && PT[i].y < 1.88 && Math.abs(PT[i].x) < 0.44)) continue; b.ix.push(...q.map(i => { if (!seen.has(i)) seen.set(i, b.vert(PT[i].clone().addScaledVector(NR[i], 0.003), NR[i], w, 0, PT[i], only('head')(), [PT[i].x / FW + 0.5, 1 - (FY - PT[i].y) / FW])); return seen.get(i); })); } return b.geo(); })();

// ---- a whole person ----
// How far this person's outside reaches, clothes, belly, hair and hat included, so hands and held things can stay out of it.
// torso: rows by height, columns by angle round the spine. head: rows by up/down angle, columns by angle, from the head's middle.
export const SOLID = { cols: 20, rows: 14, y0: 0.4, dy: 0.05, tall: 11, hy: 1.58 };
function solidOf(a) {
  const { cols, rows, y0, dy, tall, hy } = SOLID, torso = new Float32Array(cols * rows), head = new Float32Array(cols * tall).fill(0.5), n = a.kd.length, wrap = q => ((q % cols) + cols) % cols;
  for (let i = 0; i < n; i++) {
    const x = a.position[i * 3], y = a.position[i * 3 + 1], z = a.position[i * 3 + 2]; let tw = 0, hw = 0; for (let k = 0; k < 4; k++) { const j = a.skinIndex[i * 4 + k], w = a.skinWeight[i * 4 + k]; if (j === B.torso || j === B.l0 || j === B.l1) tw += w; else if (j === B.head) hw += w; }
    const col = (Math.atan2(x, z) / (PI * 2)) * cols, c0 = Math.floor(col);
    if (tw > 0.85 && y > y0 - dy && y < 1.0) { const r = Math.hypot(x, z), j = Math.floor((y - y0) / dy); for (const m of [j, j + 1]) if (m >= 0 && m < rows) for (const c of [c0, c0 + 1]) { const o = m * cols + wrap(c); torso[o] = Math.max(torso[o], r); } }
    else if (hw > 0.9) { const h = Math.hypot(x, z), r = Math.hypot(h, y - hy), e = (Math.atan2(y - hy, h) / PI + 0.5) * (tall - 1), j = Math.floor(e); for (const m of [j, Math.min(tall - 1, j + 1)]) for (const c of [c0, c0 + 1]) { const o = m * cols + wrap(c); head[o] = Math.max(head[o], r); } }
  }
  return { torso, head };
}
export function makePerson(c) {
  const fat = [0, 0.3, -0.16][c.build], b = new Bag(fat), boot = c.shoe === 2, reach = TOPS[c.top][2], glove = c.hand === 2;
  const top = b.at, P = TOPS[c.top][1](b, c.tc, chestPaint, c), off = [0.024, 0.024, 0.024, 0.032, 0.036, 0.034, 0.024, 0.03, 0.036, 0.04, 0.036, 0.024, 0.032][c.top]; for (const q of P) { under(q, c.bottom, c.top); b.paint(q, q.back ? DB : DS, DP); }
  BOTTOMS[c.bottom][1](b, c.bc, c.shoe, off, c.top); shoes(b, c.shoe, c.sc);
  const low = [0.075, 0.075, 0.33, 0.33, 0.075][c.bottom]; // skin that cloth covers is left out
  const sk = C(c.skin), hr = C(c.hair); b.shell(c.h < 9 ? p => (p.y > 1.52 && p.z < 0.14 ? hr : sk) : c.skin, glove ? [[-1, 0, 0.6]] : [], 0, { kd: 1, hide: p => { const x = Math.abs(p.x); return (p.y > 0.7 && p.y < 0.99 && x < reach - 0.03 && (p.y < 0.96 || x > 0.14)) || (p.y > low + 0.04 && p.y <= 0.7) || (p.y < 0.05 && c.shoe < 4) || (c.h < 9 && p.z < -0.08 && p.y > 1.5); } });
  const skirted = c.bottom === 2 || c.bottom === 3; if (skirted && (c.shoe === 3 || boot)) b.shell(0x4a3f52, [[0, 1, -0.03], [0, -1, 0.42]], 0.006, { kd: 0 }); else if (c.shoe < 2 && skirted) b.shell(0xffffff, [[0, 1, -0.03], [0, -1, c.shoe === 1 ? 0.235 : 0.19]], 0.007, { kd: FAB.sock });
  if (c.hand === 1) { b.shell(0xf6f1e4, [[1, 0, -0.44], [-1, 0, reach > 0.45 ? 0.575 : 0.64], [0, -1, 1.05]], reach > 0.45 ? 0.054 : 0.01, { kd: 5 }); }
  if (glove) for (const s of [-1, 1]) { const G = new Paint(); G.add(S, RED, 0.69 * s, 0.93, 0, 0.125, 0.108, 0.115); G.add(S, RED, 0.655 * s, 0.945, 0.1, 0.075, 0.05, 0.045, 0, -0.4 * s, 0); G.add(CYL(0.085, 0.085, 0.06, 20), WHITE, 0.565 * s, 0.93, -0.01, 1, 1, 1, 0, 0, PI / 2); b.paint(G, undefined, undefined, only('h' + (s > 0 ? 1 : 0))); }
  const H = new Paint(c.hair); HAIRS[c.h][1](H, c.hair); if (H.h.length) b.paint(H, HK, HC, only('head'), true); for (const q of [HATS[c.hat], FACEWEAR[c.wear]]) { const E = new Paint(); q[1](E, c.hair, c.hc); if (E.h.length) b.paint(E, q[2] ? HK.clone().multiply(q[2]) : HK, HC, only('head')); }
  return { body: b.geo(), face: faceGeo, solid: solidOf(b.a), palm: glove ? 0.165 : 0.115 };
}
export function tailsOf(c) { // hair that swings, hung on the head
  return (HAIRS[c.h][2] ? HAIRS[c.h][2](c.hair) : []).map(t => { const P = new Paint(c.hair); t.geo(P); const g = new THREE.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); A('position', P.p, 3); A('normal', P.n, 3); A('color', P.c, 3); A('rp', P.p, 3); A('kd', P.h.map(f => (f > 0.5 ? 2 : 0)), 1); g.setIndex(P.ix.concat(P.ix2)); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.position.copy(t.at).multiply(HK).add(HC); m.scale.set(HK.x, HK.y * 0.86, HK.z); return m; });
}
