// Game rules and physics. No drawing here, so it can run in Node for tests.
// Each animal is two balls (hip and head) joined by a stick. While awake, a
// spring holds the head above the hip; when knocked out the spring lets go and
// the body flops.

export const MAPS = [
  { id: 'office', name: 'ออฟฟิศชั้น 44', grip: 1 },
  { id: 'gondola', name: 'กระเช้าเช็ดกระจก', grip: 0.9 },
  { id: 'overtime', name: 'โอทีดึก พื้นเพิ่งถู', grip: 0.27 },
];
export const F = { alive: 1, ko: 2, ground: 4, carry: 8, held: 16, dive: 32, item: 64, stagger: 128 };
export const EV = { hit: 0, ko: 1, jump: 2, whoosh: 3, grab: 4, toss: 5, splash: 6, boom: 7, bonk: 8, warn: 9, fall: 10, pick: 11, wake: 12 };
// keyboard (heavy), binder (quick), boiling coffee (bursts)
export const ITEM = { keys: 0, binder: 1, coffee: 2 };

// HIP and HEAD are body widths, FOOT is how high the hip stands, LINK hip-to-head
export const FOOT = 0.62, LINK = 1.07;
const HIP = 0.4, HEAD = 0.44, FLAT = 0.24, GRAV = 22, RUN = 5.6;
const WARN = 2.4;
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
  if (map === 0) return [{ x: 0, z: 0, r: 0.95, h: 1.5 }, { x: 5.7, z: 2.4, r: 0.55, h: 0.9 }, { x: -5.2, z: 3.3, r: 0.55, h: 0.9 }, { x: -1, z: -6.2, r: 0.55, h: 0.9 }];
  if (map === 1) return [{ x: 0, z: 0, r: 0.35, h: 6 }, { x: 4.5, z: -3.4, r: 0.62, h: 1.2 }, { x: -4.6, z: 3.3, r: 0.62, h: 1.2 }];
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
    this.items = []; this.nextItem = 5; this.ev = []; this.evId = 1; this.lastDead = -1;
    const n = players.length;
    this.p = players.map((d, i) => {
      const a = (i / n) * TAU + 0.6, x = Math.cos(a) * 3.7, z = Math.sin(a) * 3.7;
      return {
        i, bot: !!d.bot, a: ball(x, FOOT + 0.05, z), b: ball(x, FOOT + LINK + 0.05, z), foot: FOOT, yaw: Math.atan2(-x, -z),
        alive: true, hp: 100, calm: 0, ko: 0, kos: 0, stagger: 0, ground: false, coyote: 0, cd: 0, punch: -1, pn: 0, combo: 0, comboT: 0,
        dive: 0, diveCd: 0, diveHit: null, hold: -1, item: null, heldBy: -1, escape: 0, seen: null, by: -1,
        ai: { think: Math.random(), tgt: -1, inp: noInput(), wander: Math.random() * TAU },
      };
    });
  }
  emit(type, x, y, z) {
    this.ev.push([this.evId++, type, Math.round(x * 100), Math.round(y * 100), Math.round(z * 100)]);
    if (this.ev.length > 10) this.ev.shift();
  }
  solid(x, z, strict) { return this.tiles.some(t => (strict ? t.s === 0 : t.s < 2) && inTile(t, x, z)); }
  aliveCount() { return this.p.filter(p => p.alive).length; }
  winner() {
    if (this.pre > 0) return -1;
    const a = this.p.filter(p => p.alive);
    return a.length === 1 ? a[0].i : a.length === 0 ? this.lastDead : -1;
  }

  release(p) {
    if (p.hold >= 0) { this.p[p.hold].heldBy = -1; p.hold = -1; }
    if (p.item) { p.item.holder = -1; p.item = null; }
  }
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
      this.emit(EV.ko, v.b.x, v.b.y, v.b.z);
    }
  }
  rescue(p) { // one mid-air scramble back toward the nearest floor
    let bd = 3.2, bx = 0, bz = 0;
    for (let k = 0; k < 16; k++) for (let d = 0.3; d < bd; d += 0.3) { const x = Math.sin((k / 16) * TAU) * d, z = Math.cos((k / 16) * TAU) * d; if (this.solid(p.a.x + x, p.a.z + z)) { bd = d; bx = x / d; bz = z / d; break; } }
    if (bd >= 3.2) return;
    p.saved = true; p.stagger = 0;
    for (const q of [p.a, p.b]) { q.vx = bx * 4.2; q.vz = bz * 4.2; q.vy = Math.min(13, 9 - p.a.y * 1.6); }
    this.emit(EV.jump, p.a.x, p.a.y, p.a.z);
  }
  throwHeld(p) {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    if (p.hold >= 0) {
      const v = this.p[p.hold]; this.release(p);
      for (const q of [v.a, v.b]) { q.vx = fx * 7.5 + p.a.vx * 0.3; q.vy = 4.6; q.vz = fz * 7.5 + p.a.vz * 0.3; }
      v.stagger = 0.7; v.by = p.i; v.thrown = 0.7; v.thrownBy = p.i;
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
      if (v === p || !v.alive || v.heldBy >= 0 || v.hold === p.i) continue;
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
      this.release(best.v); p.hold = best.v.i; best.v.heldBy = p.i; best.v.escape = 1.5; best.v.dive = 0; best.v.by = p.i;
      this.emit(EV.grab, best.v.a.x, best.v.a.y, best.v.a.z);
    } else {
      p.item = best.it; best.it.holder = p.i; best.it.fly = 0;
      if (best.it.type === ITEM.coffee && best.it.fuse < 0) best.it.fuse = 3.2;
      this.emit(EV.pick, p.a.x, p.a.y, p.a.z);
    }
  }
  strike(p) {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), it = p.item;
    const wpn = it && it.type !== ITEM.coffee ? it.type : -1;
    const reach = wpn >= 0 ? 1.25 : 0.95, wide = wpn >= 0 ? 1.15 : 0.9;
    let any = false;
    for (const v of this.p) {
      if (v === p || !v.alive || v.i === p.hold) continue;
      const d = Math.hypot(v.a.x - p.a.x - fx * reach, v.a.z - p.a.z - fz * reach);
      if (d > wide || Math.abs(v.a.y - p.a.y) > 1.3) continue;
      any = true;
      const third = p.combo % 3 === 0;
      const [dmg, push, up] = wpn === ITEM.keys ? [38, 10, 5] : wpn === ITEM.binder ? [17, 6, 3] : third ? [18, 7.2, 3.6] : [10, 3.4, 1.5];
      this.knock(v, dmg, fx * push, up, fz * push, p.i);
      this.emit(wpn === ITEM.keys || third ? EV.bonk : EV.hit, v.b.x, v.b.y, v.b.z);
    }
    if (any && wpn >= 0 && --it.uses <= 0) { this.items.splice(this.items.indexOf(it), 1); p.item = null; }
    if (!any) this.emit(EV.whoosh, p.a.x, p.a.y, p.a.z);
  }
  boom(it) {
    const o = it.o;
    if (it.holder >= 0) this.p[it.holder].item = null;
    this.items.splice(this.items.indexOf(it), 1);
    this.emit(EV.boom, o.x, o.y, o.z);
    for (const v of this.p) {
      const dx = v.a.x - o.x, dz = v.a.z - o.z, d = Math.hypot(dx, v.a.y - o.y, dz);
      if (d > 3.8 || !v.alive) continue;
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
      if (this.items.length < 4) {
        for (let k = 0; k < 20; k++) {
          const x = (Math.random() - 0.5) * 14, z = (Math.random() - 0.5) * 12;
          if (!this.solid(x, z, true) || this.props.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 0.5)) continue;
          const type = Math.floor(Math.random() * 3);
          this.items.push({ type, o: ball(x, 9, z), holder: -1, fuse: -1, fly: 0, by: -1, uses: type === ITEM.keys ? 4 : 7, yaw: Math.random() * TAU });
          break;
        }
      }
    }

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
      if (p.thrown > 0) p.thrown -= dt;
      if (p.comboT <= 0) p.combo = 0;
      if (p.ko > 0) {
        p.ko -= dt * (1 + (hit.some(Boolean) ? 3 : 0));
        if (p.ko <= 0) { p.hp = Math.max(45, 75 - p.kos * 6); p.stagger = 0.2; this.emit(EV.wake, p.b.x, p.b.y, p.b.z); }
      } else if (p.calm > 3) p.hp = Math.min(100, p.hp + 7 * dt);

      if (held) {
        const h = this.p[p.heldBy];
        if (awake) {
          p.escape -= dt + (live && hit.some(Boolean) ? 0.16 : 0);
          if (p.escape <= 0) { this.release(h); p.a.vy = p.b.vy = 4; h.stagger = 0.35; p.stagger = 0; }
        }
      }
      if (live && awake && !held) {
        if (m > 0.15 && p.dive <= 0) {
          const want = Math.atan2(ix, iz); let d = ((want - p.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
          p.yaw += clamp(d, -13 * dt, 13 * dt);
        }
        if (hit[0] && p.coyote > 0 && p.stagger < 0.15) {
          p.a.vy = p.b.vy = p.hold >= 0 ? 6 : 8.2; p.coyote = 0; this.emit(EV.jump, p.a.x, p.a.y, p.a.z);
        }
        else if (hit[0] && !p.ground && !p.saved && p.a.y < 0.25 && p.a.y > -3.2) this.rescue(p);
        if (hit[2]) { if (p.hold >= 0 || p.item) this.throwHeld(p); else this.tryGrab(p); }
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
      if (p.punch > 0 && awake && (p.punch -= dt) <= 0) this.strike(p);

      // steering
      const a = p.a, b = p.b;
      if (!held) {
        if (awake && p.dive <= 0) {
          const sp = RUN * (p.hold >= 0 ? 0.68 : 1);
          let acc = (p.ground ? 42 * grip : 15) * (p.stagger > 0 ? 0.24 : 1) * dt;
          const dx = ix * sp - a.vx, dz = iz * sp - a.vz, d = Math.hypot(dx, dz);
          if (d > 0) { const k = Math.min(1, acc / d); a.vx += dx * k; a.vz += dz * k; b.vx += dx * k; b.vz += dz * k; }
        } else if (p.ground) {
          const s = Math.hypot(a.vx, a.vz), k = s > 0 ? Math.max(0, 1 - (13 * grip * dt) / s) : 0;
          a.vx *= k; a.vz *= k; b.vx *= k; b.vz *= k;
        }
        if (p.dive > 0) p.dive -= dt;
        const slide = live && p.ground ? (awake ? 0.55 : 0.8) : 0;
        for (const q of [a, b]) { q.vy -= GRAV * dt; q.vx += Math.sin(tilt[0]) * GRAV * slide * dt; q.vz += Math.sin(tilt[1]) * GRAV * slide * dt; }
        if (awake) {
          let tx = a.x + a.vx * 0.025, ty = a.y + LINK, tz = a.z + a.vz * 0.025, k = p.stagger > 0 ? 45 : 210, c2 = p.stagger > 0 ? 5 : 20;
          if (p.dive > 0) { tx = a.x + Math.sin(p.yaw) * LINK * 0.93; ty = a.y + LINK * 0.35; tz = a.z + Math.cos(p.yaw) * LINK * 0.93; }
          b.vx += ((tx - b.x) * k - (b.vx - a.vx) * c2) * dt;
          b.vy += ((ty - b.y) * k - (b.vy - a.vy) * c2) * dt + GRAV * dt;
          b.vz += ((tz - b.z) * k - (b.vz - a.vz) * c2) * dt;
        }
      }
      p.foot += clamp((p.ko > 0 ? FLAT : FOOT) - p.foot, -4 * dt, 2.2 * dt); // sink to the floor when out, stand back up after
      p.ground = false; B.push(p);
    }
    // carried animals ride above the holder's head
    for (const p of B) {
      if (p.heldBy < 0) continue;
      const h = this.p[p.heldBy], rx = Math.cos(h.yaw), rz = -Math.sin(h.yaw), wob = p.ko > 0 ? 0 : Math.sin(this.t * 24) * 0.12;
      const y = h.a.y + 1.85, go = (q, s) => {
        q.vx = (h.a.x + rx * s - q.x) * 16 + h.a.vx; q.vy = (y + wob * Math.sign(s) - q.y) * 16 + h.a.vy; q.vz = (h.a.z + rz * s - q.z) * 16 + h.a.vz;
      };
      go(p.a, -0.55); go(p.b, 0.57);
    }
    // move, then fix overlaps
    for (const p of B) for (const q of [p.a, p.b]) { q.px = q.x; q.py = q.y; q.pz = q.z; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
    for (let it = 0; it < 3; it++) {
      for (const p of B) {
        const { a, b } = p, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-4, k = ((d - LINK) / d) * 0.5;
        a.x += dx * k; a.y += dy * k; a.z += dz * k; b.x -= dx * k; b.y -= dy * k; b.z -= dz * k;
      }
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) this.touch(B[i], B[j]);
      for (const p of B) { if (this.floor(p.a, HIP, p.foot)) { p.ground = true; p.coyote = 0.12; p.saved = false; } if (this.floor(p.b, HEAD) && p.ko > 0) p.ground = true; }
    }
    for (const p of B) for (const q of [p.a, p.b]) {
      q.vx = (q.x - q.px) / dt; q.vy = Math.min((q.y - q.py) / dt, 14); q.vz = (q.z - q.pz) / dt;
      const s = Math.hypot(q.vx, q.vz); if (s > 17) { q.vx *= 17 / s; q.vz *= 17 / s; }
    }
    for (const p of B) if (p.a.y < -6.5) {
      if (p.heldBy >= 0) this.release(this.p[p.heldBy]);
      this.release(p); p.alive = false; this.lastDead = p.i; this.emit(EV.splash, p.a.x, -4, p.a.z);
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
        if (s.dive > 0 && !s.diveHit.has(o.i)) {
          s.diveHit.add(o.i); s.dive = 0.05;
          this.knock(o, 25, Math.sin(s.yaw) * 7.4, 4, Math.cos(s.yaw) * 7.4, s.i);
          s.a.vx *= 0.2; s.a.vz *= 0.2; s.b.vx *= 0.2; s.b.vz *= 0.2;
          this.emit(EV.bonk, o.b.x, o.b.y, o.b.z);
        } else if (s.thrown > 0 && s.thrownBy !== o.i) {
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
      o.vy -= GRAV * 0.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      if (this.floor(o, 0.32)) {
        if (o.vy < 0) o.vy = o.vy < -3 ? -o.vy * 0.35 : 0;
        const k = Math.exp(-5 * grip * dt); o.vx = (o.vx + Math.sin(tilt[0]) * GRAV * 0.5 * dt) * k; o.vz = (o.vz + Math.sin(tilt[1]) * GRAV * 0.5 * dt) * k;
      }
      if (it.fly > 0) {
        it.fly -= dt;
        for (const v of this.p) {
          if (!v.alive || v.i === it.by) continue;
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
      if (best < 2.6) { gx *= 0.4; gz *= 0.4; if (slow && Math.sin(p.yaw) * bx + Math.cos(p.yaw) * bz > 0.85) tap(2); }
      inp.x = gx; inp.z = gz; return inp;
    }
    if (slow || ai.tgt < 0 || !this.p[ai.tgt].alive) {
      let bs = 1e9; ai.tgt = -1; ai.it = null;
      for (const v of this.p) {
        if (v === p || !v.alive || v.heldBy >= 0) continue;
        let s = Math.hypot(v.a.x - a.x, v.a.z - a.z) + ((v.i * 7 + p.i * 3) % 5) * 0.6; if (v.ko > 0.8) s -= 3.5; if (v.a.y < -0.5) s += 50;
        if (s < bs) { bs = s; ai.tgt = v.i; }
      }
      if (!p.item) for (const it of this.items) {
        if (it.holder >= 0 || it.o.y > 2 || it.o.y < 0) continue;
        const d = Math.hypot(it.o.x - a.x, it.o.z - a.z);
        if (it.fuse < 0 && d < 4.5 && d < bs) { ai.it = it; bs = d; }
      }
    }
    const v = ai.tgt >= 0 ? this.p[ai.tgt] : null, goal = ai.it ? ai.it.o : v && v.a;
    if (goal) {
      const dx = goal.x - a.x, dz = goal.z - a.z, d = Math.hypot(dx, dz) || 1; gx = dx / d; gz = dz / d;
      const face = Math.sin(p.yaw) * gx + Math.cos(p.yaw) * gz;
      if (ai.it) { if (d < 1.1 && slow) { tap(2); ai.it = null; } }
      else if (d < 1.35) {
        if (slow && face > 0.6) { if ((v.ko > 0 && Math.random() < 0.12) || (Math.random() < 0.03 && !p.item)) { if (!p.item) tap(2); else if (v.ko > 0) tap(2); } else if (Math.random() < 0.5) tap(1); }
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
        if (t.k === 'box') tz = clamp(a.z, -3.5, 3.5);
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
        (p.alive ? F.alive : 0) | (p.ko > 0 ? F.ko : 0) | (p.ground ? F.ground : 0) | (p.hold >= 0 ? F.carry : 0) | (p.heldBy >= 0 ? F.held : 0) | (p.dive > 0 ? F.dive : 0) | (p.item ? F.item : 0) | (p.stagger > 0 ? F.stagger : 0),
        Math.round(p.hp), p.pn]),
      i: this.items.map(it => [it.type, r(it.o.x), r(it.o.y), r(it.o.z), Math.round(it.yaw * 100), it.holder, it.fuse < 0 ? -1 : r(it.fuse)]),
      e: this.ev.slice(),
    };
  }
}
