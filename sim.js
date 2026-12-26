// Game rules and physics. No drawing here, so it can run in Node for tests.
// Each animal is two balls (hip and head) joined by a stick. While awake, a
// spring holds the head above the hip; when knocked out the spring lets go and
// the body flops.

export const MAPS = [
  { id: 'office', name: 'ออฟฟิศชั้น 44', grip: 1 },
  { id: 'gondola', name: 'กระเช้าเช็ดกระจก', grip: 0.9 },
  { id: 'overtime', name: 'โอทีดึก พื้นเพิ่งถู', grip: 0.27 },
  { id: 'secretary', name: 'เลขาหน้าห้อง', grip: 1 },
];
export const F = { alive: 1, ko: 2, ground: 4, carry: 8, held: 16, dive: 32, item: 64, stagger: 128, spray: 256 };
export const EV = { hit: 0, ko: 1, jump: 2, whoosh: 3, grab: 4, toss: 5, splash: 6, boom: 7, bonk: 8, warn: 9, fall: 10, pick: 11, wake: 12, spray: 13, print: 14 };
// keyboard (heavy), binder (quick), boiling coffee (bursts), office chair (rolls, never carried), fire extinguisher (blows people away)
export const ITEM = { keys: 0, binder: 1, coffee: 2, chair: 3, foam: 4 };
const CHAIRS = [2, 1, 1, 1], DROPS = [0, 1, 2, 4]; // rolling chairs on each map; what falls from the sky

// HIP and HEAD are body widths, FOOT is how high the hip stands, LINK hip-to-head
export const FOOT = 0.62, LINK = 1.07;
const HIP = 0.4, HEAD = 0.44, FLAT = 0.24, GRAV = 22, RUN = 5.6;
const WARN = 2.4;
const HUG = 1.02, HUGT = 2.2, PUSH = 8.2; // how close a hug is, how long it lasts, how hard the shove is
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function buildTiles(map) {
  const T = [];
  if (map === 0) {
    T.push({ k: 'disc', x: 0, z: 0, r: 4.6, at: 95 });
    const n = 10, order = [0, 5, 2, 7, 4, 9, 1, 6, 3, 8];
    for (let i = 0; i < n; i++)
      T.push({ k: 'arc', r0: 4.6, r1: 8.6, a0: (i / n) * TAU, a1: ((i + 1) / n) * TAU, at: 24 + order[i] * 5 });
  } else if (map === 1) {
    const n = 12, w = 1.35;
    for (let i = 0; i < n; i++) {
      const c = i - (n - 1) / 2;
      const rank = (n / 2 - 0.5 - Math.abs(c)) * 2 + (c > 0 ? 1 : 0);
      T.push({ k: 'box', x: c * w, z: 0, w, d: 10.5, at: rank < 7 ? 24 + rank * 7 : 95 });
    }
  } else if (map === 3) { // the hall outside the boss's door: 5 x 4 slabs, the rim goes first
    const order = [0, 9, 4, 12, 2, 7, 13, 5, 10, 1, 8, 3, 11, 6]; let k = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
      const rim = r === 0 || r === 3 || c === 0 || c === 4, door = r === 0 && c === 2;
      T.push({ k: 'box', x: (c - 2) * 2.8, z: (r - 1.5) * 2.6, w: 2.8, d: 2.6, at: rim ? (door ? (k++, 58) : r === 0 && c === 3 ? (k++, 50) : 22 + order[k++] * 2.6) : c === 2 ? 95 : 64 + ((r * 2 + c) % 4) * 6 });
    }
  } else {
    const r = 1.62, h = r * Math.sqrt(3);
    for (let q = -3; q <= 3; q++)
      for (let s = -3; s <= 3; s++) {
        if (Math.abs(q + s) > 3) continue;
        const x = r * 1.5 * q, z = h * (s + q / 2);
        const ring = Math.max(Math.abs(q), Math.abs(s), Math.abs(q + s));
        // a fixed shuffle, so host and guests build the same field
        const j = Math.abs(Math.sin(q * 12.9 + s * 78.2) * 43758.5) % 1;
        T.push({ k: 'hex', x, z, r, at: ring === 3 ? 18 + j * 26 : ring === 2 ? 46 + j * 22 : ring === 1 ? 72 + j * 14 : 95 });
      }
  }
  return T;
}

export function buildProps(map) {
  if (map === 0) return [{ x: 0, z: 0, r: 0.95, h: 1.5 }, { x: 5.7, z: 2.4, r: 0.55, h: 0.9 }, { x: -5.2, z: 3.3, r: 0.55, h: 0.9 }];
  if (map === 1) return [{ x: 0, z: 0, r: 0.35, h: 6 }, { x: 4.5, z: -3.4, r: 0.62, h: 1.2 }, { x: -4.6, z: 3.3, r: 0.62, h: 1.2 }];
  if (map === 3) return [{ x: 0, z: -4.75, r: 0.45, h: 3, v: 'door' }, ...[-2.1, -1.4, -0.7, 0.7, 1.4, 2.1].map(x => ({ x, z: -4.75, r: 0.4, h: 3 })), { x: 3.45, z: -3.5, r: 0.62, h: 0.95, v: 'desk' }, { x: 4.45, z: -3.5, r: 0.62, h: 0.95 }, { x: 2.5, z: -3.5, r: 0.5, h: 0.95 }, { x: 3.45, z: -4.5, r: 0.42, h: 1.9 }, { x: -4.9, z: -3.4, r: 0.75, h: 0.75, v: 'sofa' }, { x: -3.8, z: -3.4, r: 0.75, h: 0.75 }, { x: 6, z: 3.6, r: 0.5, h: 0.9, v: 'plant' }, { x: -6, z: 3.6, r: 0.5, h: 0.9, v: 'plant' }];
  return [{ x: 0, z: 0, r: 0.85, h: 1.3 }];
}

export function inTile(t, x, z) {
  if (t.k === 'disc') return Math.hypot(x - t.x, z - t.z) <= t.r;
  if (t.k === 'arc') {
    const r = Math.hypot(x, z);
    if (r < t.r0 || r > t.r1) return false;
    const a = (Math.atan2(z, x) + TAU) % TAU;
    return a >= t.a0 && a <= t.a1;
  }
  if (t.k === 'box') return Math.abs(x - t.x) <= t.w / 2 + 0.001 && Math.abs(z - t.z) <= t.d / 2;
  const dx = Math.abs(x - t.x), dz = Math.abs(z - t.z), s = Math.sqrt(3) / 2;
  return dz <= t.r * s + 0.02 && dx * s + dz * 0.5 <= t.r * s + 0.02;
}

export function tiltAt(map, t) {
  if (map !== 1) return [0, 0];
  const g = clamp(t / 30, 0.35, 1);
  return [Math.sin(t * 0.8) * 0.085 * g, Math.sin(t * 0.53 + 1) * 0.06 * g];
}

const ball = (x, y, z) => ({ x, y, z, vx: 0, vy: 0, vz: 0, px: x, py: y, pz: z });
export const noInput = () => ({ x: 0, z: 0, c: [0, 0, 0, 0] }); // c counts presses: jump, punch, grab, headbutt

export class Sim {
  constructor(map, players) {
    this.map = map; this.t = 0; this.pre = 3.2;
    this.tiles = buildTiles(map).map(t => ({ ...t, s: 0 }));
    this.props = buildProps(map).map(p => ({ ...p, tile: this.tiles.findIndex(t => inTile(t, p.x, p.z)) }));
    this.items = []; this.nextItem = 3; this.ev = []; this.evId = 1; this.lastDead = -1;
    this.copier = map === 0 ? { ph: 0, t: 6, ang: 0, by: -1, x: 0, z: 0, tile: 0 } : map === 3 ? { ph: 0, t: 6, ang: 0, by: -1, x: 0, z: -4.3, tile: 2, door: true } : null; // the boss's door works like the copier: rattles, then blasts this.chairT = 0;
    const n = players.length, teams = players.some(d => d.team >= 0), side = [0, 1].map(t => players.map((d, i) => (d.team === t ? i : -1)).filter(i => i >= 0));
    this.p = players.map((d, i) => {
      const a = teams ? (d.team ? 0 : Math.PI) + (side[d.team].indexOf(i) - (side[d.team].length - 1) / 2) * 0.62 : (i / n) * TAU + 0.6, x = Math.cos(a) * 3.7, z = Math.sin(a) * 3.7 + (map === 3 ? 0.9 : 0);
      return {
        i, bot: !!d.bot, team: d.team ?? -1, spray: 0, a: ball(x, FOOT + 0.05, z), b: ball(x, FOOT + LINK + 0.05, z), foot: FOOT, yaw: Math.atan2(-x, -z),
        alive: true, hp: 100, calm: 0, ko: 0, kos: 0, wins: 0, beat: -1, stagger: 0, ground: false, coyote: 0, cd: 0, punch: -1, pn: 0, combo: 0, comboT: 0,
        dive: 0, diveCd: 0, diveHit: null, hold: -1, item: null, heldBy: -1, escape: 0, seen: null, by: -1,
        ai: { think: Math.random(), tgt: -1, inp: noInput(), wander: Math.random() * TAU },
      };
    });
    for (let k = 0; k < CHAIRS[map]; k++) this.addChair(0.4);
  }
  ally(i, j) { const p = this.p[i], q = this.p[j]; return !!p && !!q && i !== j && p.team >= 0 && p.team === q.team; }
  emit(type, x, y, z) {
    this.ev.push([this.evId++, type, Math.round(x * 100), Math.round(y * 100), Math.round(z * 100)]);
    if (this.ev.length > 10) this.ev.shift();
  }
  solid(x, z, strict) { return this.tiles.some(t => (strict ? t.s === 0 : t.s < 2) && inTile(t, x, z)); }
  aliveCount() { return this.p.filter(p => p.alive).length; }
  winner() {
    if (this.pre > 0) return -1;
    const a = this.p.filter(p => p.alive);
    if (a.length > 1 && a[0].team >= 0 && a.every(p => p.team === a[0].team)) return a[0].i; // a whole team is left: any of them stands for it
    return a.length === 1 ? a[0].i : a.length === 0 ? this.lastDead : -1;
  }

  release(p) {
    if (p.hold >= 0) { this.p[p.hold].heldBy = -1; p.hold = -1; }
    if (p.item) { p.item.holder = -1; p.item = null; }
  }
  credit(by, v) { const p = this.p[by]; if (p && by !== v.i && !this.ally(by, v.i)) { p.wins++; p.beat = v.i; } } // knocked out or thrown off: time to gloat
  knock(v, dmg, dx, dy, dz, by) {
    if (!v.alive) return;
    for (const q of [v.a, v.b]) { const k = q === v.b ? 1.15 : 1; q.vx += dx * k; q.vy += dy; q.vz += dz * k; }
    if (v.ko <= 0 && v.hp - dmg <= 0) for (const q of [v.a, v.b]) { q.vx += dx * 0.2; q.vz += dz * 0.2; q.vy += 2; } // the finishing blow sends them flying
    v.stagger = Math.max(v.stagger, dmg >= 17 ? 0.42 : 0.3); v.calm = 0; v.dive = 0;
    if (by >= 0) v.by = by;
    if (dmg >= 25 && v.hold >= 0) this.release(v);
    if (v.ko > 0) return;
    v.hp -= dmg;
    if (v.hp <= 0) {
      v.hp = 0; v.kos++; v.ko = Math.min(6, 2.8 + v.kos * 0.6); this.release(v); v.punch = -1;
      this.emit(EV.ko, v.b.x, v.b.y, v.b.z); this.credit(by, v);
    }
  }
  rescue(p) { // one mid-air scramble back toward the nearest floor
    let bd = 3.2, bx = 0, bz = 0;
    for (let k = 0; k < 16; k++) for (let d = 0.3; d < bd; d += 0.3) { const x = Math.sin((k / 16) * TAU) * d, z = Math.cos((k / 16) * TAU) * d; if (this.solid(p.a.x + x, p.a.z + z)) { bd = d; bx = x / d; bz = z / d; break; } }
    if (bd >= 3.2) return;
    const up = Math.min(13.2, Math.sqrt(2 * GRAV * Math.max(0.5, FOOT + 0.55 - p.a.y))), hs = clamp((bd + 0.5) / (up / GRAV + 0.22), 3, 6.5); // just high and far enough to land
    p.saved = { x: bx * hs, z: bz * hs }; p.stagger = 0;
    for (const q of [p.a, p.b]) { q.vx = bx * hs; q.vz = bz * hs; q.vy = up; }
    this.emit(EV.jump, p.a.x, p.a.y, p.a.z);
  }
  // ---- things in the room ----
  addChair(y) {
    for (let k = 0; k < 30; k++) {
      const x = (Math.random() - 0.5) * 12, z = (Math.random() - 0.5) * 9;
      if (!this.solid(x, z, true) || this.props.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 0.7) || this.p.some(q => q.alive && Math.hypot(q.a.x - x, q.a.z - z) < 1.3)) continue;
      this.items.push({ type: ITEM.chair, o: ball(x, y, z), holder: -1, fuse: -1, fly: 0, by: -1, own: 0, uses: 1, yaw: Math.random() * TAU }); return;
    }
  }
  shove(p, it, pow = 12.5) { const o = it.o; o.vx = Math.sin(p.yaw) * pow; o.vz = Math.cos(p.yaw) * pow; it.by = p.i; it.own = 0.6; this.emit(EV.toss, o.x, o.y + 0.4, o.z); }
  rollChair(it, dt) { // fast chairs bowl people over, slow ones are nudged along
    const o = it.o; it.own -= dt; it.yaw += Math.hypot(o.vx, o.vz) * dt * 0.7;
    for (const v of this.p) {
      if (!v.alive || v.heldBy >= 0) continue; const dx = o.x - v.a.x, dz = o.z - v.a.z, d = Math.hypot(dx, dz) || 1e-3; if (d > 0.84 || Math.abs(v.a.y - 0.3 - o.y) > 0.9) continue;
      const s = Math.hypot(o.vx, o.vz), mine = v.i === it.by && it.own > 0, nx = dx / d, nz = dz / d;
      if (v.dive > 0) { v.dive = 0.05; this.shove(v, it, 14); continue; }
      if (s > 4.5 && !mine && !this.ally(it.by, v.i) && o.vx * -nx + o.vz * -nz > 1) {
        this.knock(v, Math.min(26, 8 + s * 1.4), o.vx * 0.72, 3.4, o.vz * 0.72, it.by); this.emit(EV.bonk, v.b.x, v.b.y, v.b.z); o.vx *= -0.2; o.vz *= -0.2; it.own = 0;
      } else { o.x = v.a.x + nx * 0.84; o.z = v.a.z + nz * 0.84; const push = v.a.vx * nx + v.a.vz * nz, has = o.vx * nx + o.vz * nz; if (push > has) { o.vx += nx * (push - has); o.vz += nz * (push - has); } }
    }
  }
  blow(v, dx, dz, acc, dt, by) { // a steady jet: shoves without hurting
    const k = v.a.vx * dx + v.a.vz * dz < 9 ? acc * dt : 0; for (const q of [v.a, v.b]) { q.vx += dx * k; q.vz += dz * k; }
    v.stagger = Math.max(v.stagger, 0.1); v.calm = 0; if (by >= 0) v.by = by;
  }
  jet(x, z, ang, range, half, acc, dt, by) {
    const fx = Math.sin(ang), fz = Math.cos(ang);
    for (const v of this.p) { if (!v.alive || v.heldBy >= 0 || v.i === by || this.ally(by, v.i) || v.a.y > 2.4 || v.a.y < -0.6) continue; const dx = v.a.x - x, dz = v.a.z - z, d = Math.hypot(dx, dz) || 1e-3; if (d < range && (dx * fx + dz * fz) / d > Math.cos(half)) this.blow(v, fx, fz, acc * (1.15 - 0.5 * d / range), dt, by); }
    for (const it of this.items) if (it.type === ITEM.chair) { const dx = it.o.x - x, dz = it.o.z - z, d = Math.hypot(dx, dz) || 1e-3; if (d < range && (dx * fx + dz * fz) / d > Math.cos(half)) { it.o.vx += fx * acc * 0.6 * dt; it.o.vz += fz * acc * 0.6 * dt; it.by = by; } }
  }
  stepCopier(dt) { // 0 quiet, 1 rattling, 2 spitting paper
    const c = this.copier; if (!c) return; if (this.tiles[c.tile].s === 2) { c.ph = 0; return; } c.t -= dt;
    if (c.ph === 2) c.door ? this.jet(c.x, c.z - 1.2, 0, 10.5, 0.3, 36, dt, -1) : this.jet(0, 0, c.ang, 6.2, 0.42, 40, dt, c.by);
    if (c.t > 0) return;
    if (c.ph === 0) { const near = this.p.filter(p => p.alive && Math.hypot(p.a.x, p.a.z) < 7), v = near[Math.floor(Math.random() * near.length)]; c.ph = 1; c.t = 1.1; c.by = -1; c.ang = c.door ? 0 : v ? Math.atan2(v.a.x, v.a.z) : Math.random() * TAU; if (c.door) c.t = 1.5; this.emit(EV.warn, c.x, 1.5, c.z); }
    else if (c.ph === 1) { c.ph = 2; c.t = 1.5; this.emit(EV.print, c.x + Math.sin(c.ang), c.door ? 2.2 : 1.2, c.z + Math.cos(c.ang)); }
    else { c.ph = 0; c.t = 7 + Math.random() * 4; }
  }
  throwHeld(p) {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    if (p.hold >= 0) {
      const v = this.p[p.hold]; this.release(p);
      for (const q of [v.a, v.b]) q.vx = q.vy = q.vz = 0;
      this.knock(v, 12, fx * PUSH, 3.2, fz * PUSH, p.i); if (v.ko <= 0) { v.b.vx += fx * 2.5; v.b.vz += fz * 2.5; } v.stagger = 0.65; v.thrown = 0.7; v.thrownBy = p.i; // a two-handed shove; whoever is behind goes down too
      this.emit(EV.hit, v.a.x, v.a.y + 0.5, v.a.z);
    } else if (p.item) {
      const it = p.item; this.release(p);
      Object.assign(it.o, { x: p.a.x + fx * 0.7, y: p.a.y + 0.9, z: p.a.z + fz * 0.7, vx: fx * 11, vy: 4, vz: fz * 11 });
      it.fly = 0.8; it.by = p.i;
    }
    this.emit(EV.toss, p.a.x, p.a.y + 0.5, p.a.z);
  }
  tryGrab(p) {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), cx = p.a.x + fx * 0.6, cz = p.a.z + fz * 0.6;
    let best = null, score = 1.35;
    for (const v of this.p) {
      if (v === p || !v.alive || v.heldBy >= 0 || v.hold === p.i || v.slip > 0 || this.ally(p.i, v.i)) continue;
      const d = Math.hypot(v.a.x - cx, v.a.z - cz) + Math.abs(v.a.y - p.a.y) * 0.5 - (v.ko > 0 ? 0.35 : 0);
      if (d < score) { score = d; best = { v }; }
    }
    for (const it of this.items) {
      if (it.holder >= 0) continue;
      const d = Math.hypot(it.o.x - cx, it.o.z - cz) + Math.abs(it.o.y - p.a.y) * 0.5 - 0.1;
      if (d < score) { score = d; best = { it }; }
    }
    if (!best) { this.emit(EV.whoosh, p.a.x, p.a.y, p.a.z); return; }
    if (best.v) {
      this.release(best.v); p.hold = best.v.i; best.v.heldBy = p.i; best.v.escape = HUGT; best.v.punch = -1; best.v.dive = 0; best.v.by = p.i;
      this.emit(EV.grab, best.v.a.x, best.v.a.y, best.v.a.z);
    } else if (best.it.type === ITEM.chair) this.shove(p, best.it);
    else {
      p.item = best.it; best.it.holder = p.i; best.it.fly = 0;
      if (best.it.type === ITEM.coffee && best.it.fuse < 0) best.it.fuse = 3.2;
      this.emit(EV.pick, p.a.x, p.a.y, p.a.z);
    }
  }
  strike(p) {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), it = p.item;
    const wpn = it && it.type < ITEM.coffee ? it.type : -1;
    const reach = wpn >= 0 ? 1.25 : 0.95, wide = wpn >= 0 ? 1.15 : 0.9;
    let any = false;
    for (const v of this.p) {
      if (v === p || !v.alive || v.i === p.hold || this.ally(p.i, v.i)) continue;
      const d = Math.hypot(v.a.x - p.a.x - fx * reach, v.a.z - p.a.z - fz * reach);
      if (d > wide || Math.abs(v.a.y - p.a.y) > 1.3) continue;
      any = true;
      const third = p.combo % 3 === 0;
      const [dmg, push, up] = wpn === ITEM.keys ? [38, 10, 5] : wpn === ITEM.binder ? [17, 6, 3] : third ? [18, 7.2, 3.6] : [10, 3.4, 1.5];
      this.knock(v, dmg, fx * push, up, fz * push, p.i);
      this.emit(wpn === ITEM.keys || third ? EV.bonk : EV.hit, v.b.x, v.b.y, v.b.z);
    }
    const hx = p.a.x + fx * reach, hz = p.a.z + fz * reach; let push = false;
    for (const c of this.items) if (c.type === ITEM.chair && Math.hypot(c.o.x - hx, c.o.z - hz) < 0.95 && Math.abs(c.o.y - p.a.y) < 1.2) { this.shove(p, c); push = true; }
    const cp = this.copier; if (cp && !cp.door && cp.ph === 0 && cp.t < 6 && this.tiles[0].s < 2 && Math.hypot(hx, hz) < 1.25) { cp.ph = 1; cp.t = 0.35; cp.ang = p.yaw; cp.by = p.i; this.emit(EV.bonk, hx * 0.8, 1.2, hz * 0.8); push = true; } // thump the copier: it spits out of the far side
    if (any && wpn >= 0 && --it.uses <= 0) { this.items.splice(this.items.indexOf(it), 1); p.item = null; }
    if (!any && !push) this.emit(EV.whoosh, p.a.x, p.a.y, p.a.z);
  }
  boom(it) {
    const o = it.o;
    if (it.holder >= 0) this.p[it.holder].item = null;
    this.items.splice(this.items.indexOf(it), 1);
    this.emit(EV.boom, o.x, o.y, o.z);
    for (const v of this.p) {
      const dx = v.a.x - o.x, dz = v.a.z - o.z, d = Math.hypot(dx, v.a.y - o.y, dz);
      if (d > 3.8 || !v.alive || this.ally(it.by, v.i)) continue;
      const k = 1 - d / 4.6, h = Math.hypot(dx, dz) || 1;
      this.knock(v, 105 * k, (dx / h) * 13 * k, 9 * k, (dz / h) * 13 * k, it.by);
    }
  }

  step(dt, inputs) {
    if (this.pre > 0) this.pre -= dt; else this.t += dt;
    const live = this.pre <= 0, grip = MAPS[this.map].grip, tilt = tiltAt(this.map, this.t);
    for (const t of this.tiles) {
      if (t.s === 0 && this.t >= t.at) { t.s = 1; this.emit(EV.warn, 0, 0, 0); }
      else if (t.s === 1 && this.t >= t.at + WARN) { t.s = 2; this.emit(EV.fall, 0, 0, 0); }
    }
    if (live && (this.nextItem -= dt) <= 0) {
      this.nextItem = 6 + Math.random() * 4;
      if (this.items.filter(it => it.type !== ITEM.chair).length < 4) {
        for (let k = 0; k < 20; k++) {
          const x = (Math.random() - 0.5) * 14, z = (Math.random() - 0.5) * 12;
          if (!this.solid(x, z, true) || this.props.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 0.5)) continue;
          const type = DROPS[Math.floor(Math.random() * DROPS.length)];
          this.items.push({ type, o: ball(x, 9, z), holder: -1, fuse: -1, fly: 0, by: -1, uses: type === ITEM.keys ? 4 : type === ITEM.foam ? 6 : 7, yaw: Math.random() * TAU });
          break;
        }
      }
    }

    if (live) { this.stepCopier(dt); if (this.items.filter(it => it.type === ITEM.chair).length < CHAIRS[this.map]) { if ((this.chairT += dt) > 7) { this.chairT = 0; this.addChair(9); } } }

    const B = [];
    for (const p of this.p) {
      if (!p.alive) continue;
      const inp = p.bot ? (live ? this.think(p, dt) : p.ai.inp) : inputs[p.i] || p.ai.inp;
      const c = inp.c, was = p.seen || c, hit = c.map((v, k) => v !== was[k]);
      p.seen = c.slice();
      let ix = live ? clamp(+inp.x || 0, -1, 1) : 0, iz = live ? clamp(+inp.z || 0, -1, 1) : 0;
      const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
      const awake = p.ko <= 0, held = p.heldBy >= 0;
      p.cd -= dt; p.diveCd -= dt; p.stagger -= dt; p.coyote -= dt; p.comboT -= dt; p.calm += dt;
      if (p.thrown > 0) p.thrown -= dt; if (p.slip > 0) p.slip -= dt;
      if (p.comboT <= 0) p.combo = 0;
      if (p.ko > 0) {
        p.ko -= dt * (1 + (hit.some(Boolean) ? 3 : 0));
        if (p.ko <= 0) { p.hp = Math.max(45, 75 - p.kos * 6); p.stagger = 0.2; this.emit(EV.wake, p.b.x, p.b.y, p.b.z); }
      } else if (p.calm > 3) p.hp = Math.min(100, p.hp + 7 * dt);

      if (held) {
        const h = this.p[p.heldBy];
        if (awake) {
          const kick = live && hit.some(Boolean); p.escape -= dt + (kick ? 0.16 : 0); p.jolt = kick ? (p.jolt > 0 ? -0.32 : 0.32) : (p.jolt || 0) * Math.exp(-dt * 9); // every press wrenches them one way, then the other
          if (p.escape <= 0) { this.release(h); const ex = Math.sin(h.yaw), ez = Math.cos(h.yaw); for (const q of [p.a, p.b]) { q.vx = ex * 3; q.vz = ez * 3; q.vy = 1.5; } for (const q of [h.a, h.b]) { q.vx -= ex * 3; q.vz -= ez * 3; } h.stagger = 0.35; p.stagger = 0; p.slip = 1; this.emit(EV.whoosh, p.b.x, p.b.y, p.b.z); }
        }
      }
      if (live && awake && !held) {
        if (m > 0.15 && p.dive <= 0) {
          const want = Math.atan2(ix, iz); let d = ((want - p.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
          p.yaw += clamp(d, -13 * dt, 13 * dt);
        }
        if (hit[0] && p.coyote > 0 && p.stagger < 0.15 && p.hold < 0) {
          p.a.vy = p.b.vy = 6.4; p.coyote = 0; this.emit(EV.jump, p.a.x, p.a.y, p.a.z);
        }
        else if (hit[0] && !p.ground && !p.saved && p.a.y < 0.25 && p.a.y > -3.2) this.rescue(p);
        if (hit[2]) { if (p.hold >= 0 || p.item) this.throwHeld(p); else this.tryGrab(p); }
        else if (hit[1] && p.item?.type === ITEM.foam) { if (p.cd <= 0) { p.cd = 0.5; p.spray = 0.45; p.item.uses--; this.emit(EV.spray, p.a.x, p.a.y, p.a.z); } }
        else if (hit[1] && p.cd <= 0 && p.hold < 0) {
          p.cd = p.item && p.item.type === ITEM.keys ? 0.62 : 0.3; p.punch = 0.09; p.pn = (p.pn + 1) % 100; p.combo++; p.comboT = 0.9;
          p.a.vx += Math.sin(p.yaw) * 1.4; p.a.vz += Math.cos(p.yaw) * 1.4;
        } else if (hit[3] && p.diveCd <= 0 && p.hold < 0) {
          p.dive = 0.5; p.diveCd = 1.25; p.diveHit = new Set();
          const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
          for (const q of [p.a, p.b]) { q.vx = fx * 8.5; q.vz = fz * 8.5; q.vy = Math.max(q.vy, 3.4); }
          this.emit(EV.whoosh, p.a.x, p.a.y, p.a.z);
        }
      }
      if (p.spray > 0) {
        const it = p.item; if (!it || it.type !== ITEM.foam || !awake || held) p.spray = 0;
        else { p.spray -= dt; const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); this.jet(p.a.x, p.a.z, p.yaw, 3.9, 0.5, 46, dt, p.i); for (const q of [p.a, p.b]) { q.vx -= fx * 5 * dt; q.vz -= fz * 5 * dt; } if (p.spray <= 0 && it.uses <= 0) { this.items.splice(this.items.indexOf(it), 1); p.item = null; } }
      }
      if (p.punch > 0 && awake && (p.punch -= dt) <= 0) this.strike(p);

      // steering
      const a = p.a, b = p.b;
      if (!held) {
        if (awake && p.dive <= 0) {
          const sp = RUN * (p.hold >= 0 ? 0.52 : 1);
          let acc = (p.ground ? 42 * grip : 15) * (p.stagger > 0 ? 0.24 : 1) * dt;
          const dx = ix * sp - a.vx, dz = iz * sp - a.vz, d = Math.hypot(dx, dz);
          if (d > 0) { const k = Math.min(1, acc / d); a.vx += dx * k; a.vz += dz * k; b.vx += dx * k; b.vz += dz * k; }
        } else if (p.ground) {
          const s = Math.hypot(a.vx, a.vz), k = s > 0 ? Math.max(0, 1 - (13 * grip * dt) / s) : 0;
          a.vx *= k; a.vz *= k; b.vx *= k; b.vz *= k;
        }
        if (p.dive > 0) p.dive -= dt;
        if (p.saved && awake && a.vy > 0 && a.y < 0.9) { // scrambling back: straight up past the rim, then in over it
          const s = p.saved, under = a.y < 0.15 && this.solid(a.x + s.x * 0.08, a.z + s.z * 0.08) ? 0 : 1; for (const q of [a, b]) { q.vx = s.x * under; q.vz = s.z * under; }
        }
        const slide = live && p.ground ? (awake ? 0.55 : 0.8) : 0;
        for (const q of [a, b]) { q.vy -= GRAV * dt; q.vx += Math.sin(tilt[0]) * GRAV * slide * dt; q.vz += Math.sin(tilt[1]) * GRAV * slide * dt; }
        if (awake) {
          let tx = a.x + a.vx * 0.025, ty = a.y + LINK, tz = a.z + a.vz * 0.025, k = p.stagger > 0 ? 45 : 210, c2 = p.stagger > 0 ? 5 : 20;
          if (p.dive > 0) { tx = a.x + Math.sin(p.yaw) * LINK * 0.93; ty = a.y + LINK * 0.35; tz = a.z + Math.cos(p.yaw) * LINK * 0.93; }
          b.vx += ((tx - b.x) * k - (b.vx - a.vx) * c2) * dt;
          b.vy += ((ty - b.y) * k - (b.vy - a.vy) * c2) * dt + (p.coyote > 0 ? GRAV * dt : 0); // held up by the legs only while standing, so nobody floats
          b.vz += ((tz - b.z) * k - (b.vz - a.vz) * c2) * dt;
        }
      }
      p.foot += clamp((p.ko > 0 ? FLAT : FOOT) - p.foot, -4 * dt, 2.2 * dt); // sink to the floor when out, stand back up after
      p.ground = false; B.push(p);
    }
    // someone being hugged is kept standing, face to face with the hugger
    for (const p of B) {
      if (p.heldBy < 0) continue;
      const h = this.p[p.heldBy]; if (h.a.y < -0.2) { this.release(h); continue; } // over the edge together: let go
      const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), wob = p.ko > 0 ? 0 : Math.sin(this.t * 24) * 0.03 + (p.jolt || 0), go = (q, y, w) => {
        q.vx = (h.a.x + fx * HUG + fz * w - q.x) * 16 + h.a.vx; q.vy = (h.a.y + y - q.y) * 16 + h.a.vy; q.vz = (h.a.z + fz * HUG - fx * w - q.z) * 16 + h.a.vz;
      };
      go(p.a, 0, 0); go(p.b, LINK, wob); p.yaw = h.yaw + Math.PI;
    }
    // move, then fix overlaps
    for (const p of B) for (const q of [p.a, p.b]) { q.v0 = q.vy; q.px = q.x; q.py = q.y; q.pz = q.z; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
    for (let it = 0; it < 3; it++) {
      for (const p of B) {
        const { a, b } = p, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-4, k = ((d - LINK) / d) * 0.5;
        a.x += dx * k; a.y += dy * k; a.z += dz * k; b.x -= dx * k; b.y -= dy * k; b.z -= dz * k;
      }
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) this.touch(B[i], B[j]);
      for (const p of B) { if (this.floor(p.a, HIP, p.foot)) { p.ground = true; p.coyote = 0.12; p.saved = false; } if (this.floor(p.b, HEAD) && p.ko > 0) p.ground = true; }
    }
    for (const p of B) for (const q of [p.a, p.b]) {
      q.vx = (q.x - q.px) / dt; q.vy = Math.min((q.y - q.py) / dt, p.ground ? Math.max(q.v0, 2.5) : 14); /* being set on the floor is not a launch */ q.vz = (q.z - q.pz) / dt;
      const s = Math.hypot(q.vx, q.vz); if (s > 17) { q.vx *= 17 / s; q.vz *= 17 / s; }
    }
    for (const p of B) if (p.a.y < -6.5) {
      if (p.heldBy >= 0) this.release(this.p[p.heldBy]);
      this.release(p); p.alive = false; this.lastDead = p.i; this.credit(p.by, p); this.emit(EV.splash, p.a.x, -4, p.a.z);
    }
    this.stepItems(dt, tilt, grip);
  }

  touch(p, q) {
    if (p.heldBy === q.i || q.heldBy === p.i) return;
    for (const [u, ru] of [[p.a, HIP], [p.b, HEAD]]) for (const [v, rv] of [[q.a, HIP], [q.b, HEAD]]) {
      const dx = v.x - u.x, dy = v.y - u.y, dz = v.z - u.z, r = ru + rv - 0.04, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r * r || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), k = ((r - d) / d) * 0.32;
      u.x -= dx * k; u.y -= dy * k * 0.5; u.z -= dz * k; v.x += dx * k; v.y += dy * k * 0.5; v.z += dz * k;
      for (const [s, o] of [[p, q], [q, p]]) {
        if (this.ally(s.i, o.i)) continue;
        if (s.dive > 0 && !s.diveHit.has(o.i)) {
          s.diveHit.add(o.i); s.dive = 0.05;
          this.knock(o, 25, Math.sin(s.yaw) * 7.4, 4, Math.cos(s.yaw) * 7.4, s.i);
          s.a.vx *= 0.2; s.a.vz *= 0.2; s.b.vx *= 0.2; s.b.vz *= 0.2;
          this.emit(EV.bonk, o.b.x, o.b.y, o.b.z);
        } else if (s.thrown > 0 && s.thrownBy !== o.i && !this.ally(s.thrownBy, o.i)) {
          s.thrown = 0; this.knock(o, 25, s.a.vx * 0.7, 3, s.a.vz * 0.7, s.thrownBy); this.emit(EV.bonk, o.b.x, o.b.y, o.b.z);
        }
      }
    }
  }
  floor(o, r, f = r) { // r: width, f: standing height
    let on = false;
    for (const q of this.props) {
      if (q.tile >= 0 && this.tiles[q.tile].s === 2) continue;
      const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz);
      if (d > q.r + r || o.y - f > q.h || o.y < -0.3) continue;
      if (o.y > q.h && d < q.r) { o.y = q.h + f; on = true; }
      else if (o.y <= q.h || d < q.r) { const k = (q.r + r) / (d || 1e-3); if (d < q.r + r) { o.x = q.x + dx * k; o.z = q.z + dz * k; } }
    }
    if (o.y < f && this.solid(o.x, o.z)) {
      if (o.y > -0.45) { o.y = f; on = true; }
      else if (o.y > -2.6) { const d = Math.hypot(o.x, o.z) || 1; o.x += (o.x / d) * 0.05; o.z += (o.z / d) * 0.05; }
    }
    return on;
  }
  stepItems(dt, tilt, grip) {
    for (const it of [...this.items]) {
      const o = it.o;
      if (it.fuse >= 0 && (it.fuse -= dt) <= 0) { this.boom(it); continue; }
      if (it.holder >= 0) {
        const h = this.p[it.holder], fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
        o.x = h.a.x + fx * 0.45 + fz * -0.45; o.y = h.a.y + 0.4; o.z = h.a.z + fz * 0.45 + fx * 0.45; it.yaw = h.yaw; it.by = h.i; continue;
      }
      const chair = it.type === ITEM.chair; if (chair) this.rollChair(it, dt);
      o.vy -= GRAV * 0.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const ax = o.x, az = o.z;
      if (this.floor(o, 0.32)) {
        if (o.vy < 0) o.vy = o.vy < -3 ? -o.vy * 0.35 : 0;
        if (chair && (o.x !== ax || o.z !== az)) { const nx = o.x - ax, nz = o.z - az, n = Math.hypot(nx, nz), v = (o.vx * nx + o.vz * nz) / n; if (v < 0) { o.vx -= 1.5 * v * nx / n; o.vz -= 1.5 * v * nz / n; } }
        const k = Math.exp(-(chair ? 1.1 : 5 * grip) * dt); o.vx = (o.vx + Math.sin(tilt[0]) * GRAV * 0.5 * dt) * k; o.vz = (o.vz + Math.sin(tilt[1]) * GRAV * 0.5 * dt) * k;
      }
      if (it.fly > 0) {
        it.fly -= dt;
        for (const v of this.p) {
          if (!v.alive || v.i === it.by || this.ally(it.by, v.i)) continue;
          if (Math.hypot(v.a.x - o.x, v.a.y + 0.35 - o.y, v.a.z - o.z) < 0.95) {
            this.knock(v, 22, o.vx * 0.55, 2.5, o.vz * 0.55, it.by); this.emit(EV.hit, o.x, o.y, o.z);
            o.vx *= -0.25; o.vz *= -0.25; it.fly = 0; if (it.type === ITEM.coffee) it.fuse = Math.min(it.fuse, 0.12); break;
          }
        }
      }
      if (o.y < -7) this.items.splice(this.items.indexOf(it), 1);
    }
  }

  // ---- bots ----
  edge(x, z, dx, dz, max = 10) { for (let d = 0.4; d < max; d += 0.4) if (!this.solid(x + dx * d, z + dz * d, true)) return d; return max; }
  think(p, dt) {
    const ai = p.ai, inp = ai.inp, a = p.a;
    ai.think -= dt; ai.wander += dt * (0.6 + p.i * 0.13);
    const tap = k => { inp.c[k] = (inp.c[k] + 1) % 1000; };
    const slow = ai.think <= 0; if (slow) ai.think = 0.16 + Math.random() * 0.2;
    if (p.ko > 0 || p.heldBy >= 0) { if (slow && Math.random() < 0.6) tap(0); return inp; }
    let gx = 0, gz = 0;
    if (p.hold >= 0) {
      let best = 99, bx = 0, bz = 0;
      for (let k = 0; k < 16; k++) { const an = (k / 16) * TAU, dx = Math.sin(an), dz = Math.cos(an), d = this.edge(a.x, a.z, dx, dz); if (d < best) { best = d; bx = dx; bz = dz; } }
      gx = bx; gz = bz;
      const v = this.p[p.hold], face = Math.sin(p.yaw) * bx + Math.cos(p.yaw) * bz; if (best < 3) { gx *= 0.4; gz *= 0.4; } if (slow && face > 0.85 && (best < 3 || (v.ko <= 0 && v.escape < 0.7))) tap(2);
      inp.x = gx; inp.z = gz; return inp;
    }
    if (slow || ai.tgt < 0 || !this.p[ai.tgt].alive) {
      let bs = 1e9; ai.tgt = -1; ai.it = null;
      for (const v of this.p) {
        if (v === p || !v.alive || v.heldBy >= 0 || this.ally(p.i, v.i)) continue;
        let s = Math.hypot(v.a.x - a.x, v.a.z - a.z) + ((v.i * 7 + p.i * 3) % 5) * 0.6; if (v.ko > 0.8) s -= 3.5; if (v.a.y < -0.5) s += 50;
        if (s < bs) { bs = s; ai.tgt = v.i; }
      }
      if (!p.item) for (const it of this.items) {
        if (it.holder >= 0 || it.type === ITEM.chair || it.o.y > 2 || it.o.y < 0) continue;
        const d = Math.hypot(it.o.x - a.x, it.o.z - a.z);
        if (it.fuse < 0 && d < 4.5 && d < bs) { ai.it = it; bs = d; }
      }
    }
    const v = ai.tgt >= 0 ? this.p[ai.tgt] : null, goal = ai.it ? ai.it.o : v && v.a;
    if (goal) {
      const dx = goal.x - a.x, dz = goal.z - a.z, d = Math.hypot(dx, dz) || 1; gx = dx / d; gz = dz / d;
      const face = Math.sin(p.yaw) * gx + Math.cos(p.yaw) * gz;
      if (!ai.it && p.item?.type === ITEM.foam && d < 3.2) { if (slow && face > 0.88 && Math.random() < 0.6) tap(1); if (d < 1.6) { gx *= -0.3; gz *= -0.3; } }
      else if (ai.it) { if (d < 1.1 && slow) { tap(2); ai.it = null; } }
      else if (d < 1.35) {
        if (slow && face > 0.6) { if ((v.ko > 0 && Math.random() < 0.18) || (Math.random() < 0.06 && !p.item)) { if (!p.item) tap(2); else if (v.ko > 0) tap(2); } else if (Math.random() < 0.5) tap(1); }
        gx *= 0.35; gz *= 0.35;
      } else {
        if (slow && p.item && p.item.type === ITEM.coffee && d < 6 && face > 0.9) tap(2);
        else if (slow && d < 3.4 && d > 1.9 && face > 0.93 && Math.random() < 0.09 && this.edge(a.x, a.z, gx, gz, 6) > 4.6) tap(3);
        gx += Math.sin(ai.wander * 2) * 0.35; gz += Math.cos(ai.wander * 1.7) * 0.35;
      }
      // go round tall props
      for (const q of this.props) { const px = q.x - a.x, pz = q.z - a.z, pd = Math.hypot(px, pz); if (pd < q.r + 1.1 && px * gx + pz * gz > 0) { gx += (-pz / pd) * 0.9; gz += (px / pd) * 0.9; } }
    }
    // stay off the edge and off cracking floor
    const m = Math.hypot(gx, gz) || 1, look = MAPS[this.map].grip < 0.5 ? 2.2 : 1.1;
    const sx = a.x + a.vx * 0.22 + (gx / m) * look * 0.6, sz = a.z + a.vz * 0.22 + (gz / m) * look * 0.6;
    if (!this.solid(sx, sz, true) || !this.solid(a.x, a.z, true)) {
      let bx = 0, bz = 0, bd = 1e9;
      for (const t of this.tiles) { if (t.s) continue; let tx = t.x || 0, tz = t.z || 0;
        if (t.k === 'arc') { const mid = (t.a0 + t.a1) / 2, r = (t.r0 + t.r1) / 2; tx = Math.cos(mid) * r; tz = Math.sin(mid) * r; }
        if (t.k === 'box' && t.d > 9) tz = clamp(a.z, -3.5, 3.5);
        const d = Math.hypot(tx - a.x, tz - a.z) + Math.hypot(tx, tz) * 0.7; if (d < bd) { bd = d; bx = tx; bz = tz; } }
      const d = Math.hypot(bx - a.x, bz - a.z) || 1; gx = (bx - a.x) / d; gz = (bz - a.z) / d;
      if (!this.solid(a.x, a.z) && slow && (a.y > 0.3 || Math.random() < 0.55)) tap(0);
    }
    inp.x = gx; inp.z = gz; return inp;
  }

  snapshot() {
    const r = v => Math.round(v * 1000);
    return {
      t: r(this.t), pre: r(Math.max(0, this.pre)), m: this.map, tl: this.tiles.map(t => t.s).join(''),
      p: this.p.map(p => [r(p.a.x), r(p.a.y), r(p.a.z), r(p.b.x), r(p.b.y), r(p.b.z), Math.round((((p.yaw % TAU) + TAU) % TAU) * 100),
        (p.alive ? F.alive : 0) | (p.ko > 0 ? F.ko : 0) | (p.ground ? F.ground : 0) | (p.hold >= 0 ? F.carry : 0) | (p.heldBy >= 0 ? F.held : 0) | (p.dive > 0 ? F.dive : 0) | (p.item ? F.item : 0) | (p.stagger > 0 ? F.stagger : 0) | (p.spray > 0 ? F.spray : 0),
        Math.round(p.hp), p.pn, p.heldBy >= 0 && p.ko <= 0 ? Math.round(clamp(1 - p.escape / HUGT, 0, 1) * 100) : 0]),
      i: this.items.map(it => [it.type, r(it.o.x), r(it.o.y), r(it.o.z), Math.round(it.yaw * 100), it.holder, it.fuse < 0 ? -1 : r(it.fuse)]),
      e: this.ev.slice(), k: this.p.map(p => p.wins * 10 + p.beat + 1), x: this.copier ? [this.copier.ph, Math.round((((this.copier.ang % TAU) + TAU) % TAU) * 100)] : [0, 0],
    };
  }
}
