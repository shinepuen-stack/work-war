// Draws a snapshot: arenas, sea, sky, items, sparks, camera.
import { THREE, Chibi, MOODS, look, encode, Paint, toon, sph, LINK } from './chars.js?v=13';
import { buildTiles, buildProps, tiltAt, F, EV } from './sim.js?v=13';

export const COLORS = ['#ff4d6d', '#2f8bff', '#ffc21a', '#22b573', '#a259ff', '#ff8a1f'];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S = sph(1, 18, 14);
const CYL = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n), BOX = new THREE.BoxGeometry(1, 1, 1);
const RING = new THREE.RingGeometry(0.42, 0.56, 32).rotateX(-Math.PI / 2);
const THEME = [
  { top: '#3f9bf5', mid: '#a9dcff', low: '#fff6e0', sea: 0xf4efe2, sun: 0xfff6e0, hemi: [0xffffff, 0xcfd9e8] },
  { top: '#ff7a5c', mid: '#ffc48a', low: '#fff0c9', sea: 0xffe9cf, sun: 0xffe2b8, hemi: [0xfff3e4, 0xe0a890] },
  { top: '#10133d', mid: '#3a3f8f', low: '#e58bb0', sea: 0x8f98cf, sun: 0xdfe6ff, hemi: [0xd5dcff, 0x6a70b8] },
  { top: '#4c7fd0', mid: '#c4dcf5', low: '#fff1dc', sea: 0xeadfca, sun: 0xfff0d6, hemi: [0xfffaf0, 0xd8c3a8] },
];

function slab(tile, y0, h, inset = 0) { // a tile's outline pushed up into a solid
  const sh = new THREE.Shape(); const g = 0.03 + inset;
  if (tile.k === 'disc') return CYL(tile.r - inset, tile.r - inset, h, 56).translate(0, y0 + h / 2, 0);
  if (tile.k === 'arc') {
    const a0 = tile.a0 + 0.012, a1 = tile.a1 - 0.012, N = 10, r1 = tile.r1 - inset;
    for (let i = 0; i <= N; i++) { const a = a0 + ((a1 - a0) * i) / N; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r1, -Math.sin(a) * r1); }
    for (let i = N; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / N; sh.lineTo(Math.cos(a) * tile.r0, -Math.sin(a) * tile.r0); }
  } else if (tile.k === 'box') { const w = tile.w / 2 - g, d = tile.d / 2 - inset; sh.moveTo(tile.x - w, -(tile.z - d)); sh.lineTo(tile.x + w, -(tile.z - d)); sh.lineTo(tile.x + w, -(tile.z + d)); sh.lineTo(tile.x - w, -(tile.z + d)); }
  else for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, r = tile.r - g; sh[i ? 'lineTo' : 'moveTo'](tile.x + Math.cos(a) * r, -(tile.z + Math.sin(a) * r)); }
  const b = 0.04, geo = new THREE.ExtrudeGeometry(sh, { depth: h - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 });
  return geo.rotateX(-Math.PI / 2).translate(0, y0 + b, 0);
}
function rnd(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function popTexture(k) { // 0: comic burst, 1: shock ring
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128);
  if (k) { const q = g.createRadialGradient(0, 0, 70, 0, 0, 124); q.addColorStop(0, '#fff0'); q.addColorStop(0.75, '#fff'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(-128, -128, 256, 256); }
  else for (const [R, w, col] of [[122, 0.5, '#2b1a2e'], [108, 0.48, '#ffd43b'], [72, 0.5, '#ffffff']]) { g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, d = i % 2 ? R * w : R * (i % 4 ? 0.82 : 1); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.fillStyle = col; g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class View {
  constructor(canvas, low) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.low = low; this.r.shadowMap.enabled = true; this.r.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = !low; this.warm = []; this.onLost = () => {};
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.q = 0.55; this.onLost(true); }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.resize(); this.onLost(false); });
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, 0.1, 400); this.camAt = V(0, 0.5, 0); this.camD = 18; this.shake = 0;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.25); this.sun = new THREE.DirectionalLight(0xffffff, 2.3); this.sun.position.set(7, 16, 8); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 }); this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, stars: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform vec3 a,b,c;uniform float stars,t;float h(vec3 q){return fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5);}
        void main(){float y=p.y+.12;vec3 k=mix(c,b,smoothstep(-.12,.12,y));k=mix(k,a,smoothstep(.1,.6,y));
        if(stars>.5){vec3 q=floor(p*70.);float s=h(q);if(s>.988&&length(fract(p*70.)-.5)<.28)k+=.8;float w=sin(p.x*7.+sin(p.x*3.+t*.2)*2.)*.05;k+=vec3(.1,.75,.6)*exp(-pow((y-.34-w)*9.,2.))*.5;}
        gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}` }));
    this.scene.add(this.sky);
    const sg = new THREE.PlaneGeometry(150, 150, 56, 56).rotateX(-Math.PI / 2); this.sea = new THREE.Mesh(sg, new THREE.MeshPhongMaterial({ flatShading: true, shininess: 50, specular: 0x555555 })); this.sea.position.y = -4.6; this.scene.add(this.sea);
    this.sheets = new THREE.InstancedMesh(BOX, toon(0xffffff), 520); this.sheets.frustumCulled = false; const R = rnd(5); this.sheetAt = [];
    for (let i = 0; i < 520; i++) { const a = R() * 6.283, d = 3 + Math.sqrt(R()) * 46, s = 1 + R() * 0.9; this.sheetAt.push([Math.cos(a) * d, Math.sin(a) * d, R() * 6.28, R() * 0.5 - 0.25, s]); this.sheets.setColorAt(i, new THREE.Color([0xffffff, 0xf3f6ff, 0xfff3a6, 0xffffff, 0xffd3df, 0xd6ecff][i % 6])); } this.scene.add(this.sheets);
    this.world = new THREE.Group(); this.scene.add(this.world); this.arena = new THREE.Group(); this.world.add(this.arena); this.far = new THREE.Group(); this.scene.add(this.far);
    this.sparks = []; const im = (this.spark = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial(), 260)); im.frustumCulled = false; im.count = 0; this.world.add(im); for (let i = 0; i < 260; i++) im.setColorAt(i, new THREE.Color(0xffffff)); this.sparks.push({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, l: 1, k: 4, s: 0.001, c: new THREE.Color(0xffffff) }); /* one unseen spark, so its shader is ready before the first hit */
    this.pages = []; const pg = (this.page = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.012, 0.44), new THREE.MeshBasicMaterial(), 90)); pg.frustumCulled = false; for (let i = 0; i < 90; i++) { pg.setColorAt(i, new THREE.Color([0xffffff, 0xf3f6ff, 0xfff3a6, 0xffffff, 0xffd3df][i % 5])); pg.setMatrixAt(i, new THREE.Matrix4().makeScale(0.001, 0.001, 0.001)); } this.world.add(pg); // sheets from the copier
    this.tint = COLORS; this.men = []; this.key = ''; this.items = []; this.lastEv = -1; this.map = -1; this.onEvent = () => {}; this.onFall = () => {}; this.time = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.stop = this.slowmo = this.kick = 0; this.kickAt = V(); this.hum = []; this.pops = [0, 1].flatMap(k => { const tx = popTexture(k); return Array.from({ length: 6 }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false })); o.scale.setScalar(0.001); o.size = 0.001; o.life = 1; o.renderOrder = 5; o.k = k; o.l = 0.05; /* drawn once, unseen, so the first hit has nothing left to prepare */ this.world.add(o); return o; }); });
    this.shift = [0, 0]; this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1.3 : 2) * (this.q ?? 1)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  thumb(a) { // small portrait of any look, made once
    const T = (this.tc ??= new Map()); if (T.has(a)) return T.get(a); const N = 192;
    if (!this.ts) { const sc = (this.ts = new THREE.Scene()), cam = (this.tcam = new THREE.PerspectiveCamera(26, 1, 0.1, 20)); cam.position.set(0, 1.1, 3.5); cam.lookAt(0, 1.0, 0); sc.add(new THREE.HemisphereLight(0xffffff, 0xffe0ee, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(2, 4, 5); sc.add(d); }
    this.r.setPixelRatio(1); this.r.setSize(N, N, false); const m = new Chibi(a); m.pose(V(0, 0, 0), V(0, LINK, 0), 0.25, { ground: 1 }, 0, 0.001, 0); this.ts.background = new THREE.Color(look(a).bg); this.ts.add(m.root); this.r.render(this.ts, this.tcam);
    const url = this.r.domElement.toDataURL('image/png'); this.ts.remove(m.root); m.dispose(); this.resize(); T.set(a, url); return url;
  }

  stickers(a, list, N) { // one sheet per character, four across
    this.thumb(0); const sheet = document.createElement('canvas'); sheet.width = N * 4; sheet.height = N * Math.ceil(list.length / 4); const x = sheet.getContext('2d'), font = getComputedStyle(document.body).fontFamily, bg = this.ts.background;
    this.r.setPixelRatio(1); this.r.setSize(N, N, false); const m = new Chibi(a), sh = this.r.shadowMap.enabled; this.ts.add(m.root); this.ts.background = null; const cc = new THREE.Color(), was = this.r.getClearColor(new THREE.Color()).clone(), wa = this.r.getClearAlpha();
    list.forEach(([text, clip, fr, mood, yaw, c1, c2], k) => {
      m.fresh = true; m.force = [clip, fr]; m.happy = mood === 'happy'; m.pose(V(0, 0, 0), V(0, LINK, 0), yaw, { ground: 1 }, 0, 0.001, 0); m.mood(mood); this.r.setClearColor(cc.set(c1), 1); this.tcam.position.set(0, 1.15, 6.2); this.tcam.lookAt(0, 0.82, 0); this.r.render(this.ts, this.tcam);
      const X = (k % 4) * N, Y = (k >> 2) * N; x.save(); x.beginPath(); x.roundRect(X + 3, Y + 3, N - 6, N - 6, 24); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.roundRect(X + 9, Y + 9, N - 18, N - 18, 19); x.clip(); x.drawImage(this.r.domElement, X, Y - 8); x.globalCompositeOperation = 'multiply'; x.fillStyle = c2; x.globalAlpha = 0.18; x.fillRect(X, Y, N, N); x.restore();
      x.textAlign = 'center'; x.lineJoin = 'round'; let z = 31; do { x.font = `700 ${z}px ${font}`; z -= 2; } while (x.measureText(text).width > N - 26 && z > 14); x.lineWidth = 9; x.strokeStyle = '#2b1a2e'; x.strokeText(text, X + N / 2, Y + N - 19); x.fillStyle = '#fff'; x.fillText(text, X + N / 2, Y + N - 19);
    });
    this.r.setClearColor(was, wa); this.r.shadowMap.enabled = sh; this.ts.background = bg; this.tcam.position.set(0, 1.1, 3.5); this.tcam.lookAt(0, 1.0, 0); this.ts.remove(m.root); m.dispose(); this.resize(); return sheet;
  }

  setMap(m) {
    if (m === this.map) return; this.map = m; const th = THEME[m], u = this.sky.material.uniforms;
    u.a.value.set(th.top); u.b.value.set(th.mid); u.c.value.set(th.low); u.stars.value = m === 2 ? 1 : 0; this.sea.material.color.set(th.sea); this.sun.color.set(th.sun); this.hemi.color.set(th.hemi[0]); this.hemi.groundColor.set(th.hemi[1]);
    this.arena.clear(); this.far.clear(); const R = rnd(77 + m);
    this.tiles = buildTiles(m).map((t, i) => {
      const g = new THREE.Group(), add = (geo, col) => { const x = new THREE.Mesh(geo, toon(col)); x.receiveShadow = true; x.castShadow = true; g.add(x); return x; };
      let tops = [];
      const paper = (P, x, z) => { P.add(BOX, [0xffffff, 0xfff3a6, 0xffffff, 0xffc2d4][Math.floor(R() * 4)], x, 0.004, z, 0.34, 0.012, 0.44, 0, R() * 6, 0); };
      if (m === 0) { // carpet and parquet on broken concrete
        tops = [add(slab(t, -0.22, 0.22), i ? (i % 2 ? 0x5fa8dd : 0x79bbea) : 0xf0cd97)]; add(slab(t, -0.95, 0.73, 0.1), 0xb9bfcc); add(slab(t, -1.15, 0.2, 0.03), 0x8a91a3);
        const P = new Paint(); if (!i) { for (let k = -5; k <= 5; k++) { const w = Math.sqrt(4.5 * 4.5 - k * k * 0.64); P.add(BOX, 0xd9b077, 0, 0.002, k * 0.8, w * 2, 0.008, 0.035); } }
        for (let k = 0; k < (i ? 2 : 5); k++) { const a = i ? t.a0 + 0.1 + R() * (t.a1 - t.a0 - 0.2) : R() * 6.28, r = i ? 5.1 + R() * 2.9 : 1.6 + R() * 2.4; paper(P, Math.cos(a) * r, Math.sin(a) * r); }
        if (i) for (let k = 0; k < 4; k++) { const a = t.a0 + ((k + 0.5) / 4) * (t.a1 - t.a0), l = 0.5 + R() * 0.9; P.add(CYL(0.045, 0.045, l, 8), [0xc0583a, 0x3d4358, 0xc0583a, 0xffc21a][k], Math.cos(a) * 8.35, -1.1 - l / 2, Math.sin(a) * 8.35, 1, 1, 1, R() * 0.4 - 0.2, 0, R() * 0.4 - 0.2); }
        const pm = P.mesh(false); pm.castShadow = false; pm.receiveShadow = true; g.add(pm);
      } else if (m === 1) { // window-cleaning gondola
        tops = [add(slab(t, -0.26, 0.26), i % 2 ? 0xd3d9e6 : 0xbfc7d8)]; const P = new Paint();
        for (const z of [-4.95, 4.95]) for (let k = 0; k < 3; k++) P.add(BOX, k % 2 ? 0x2b2f42 : 0xffc21a, t.x + (k - 1) * 0.42, 0.004, z, 0.43, 0.012, 0.5);
        for (let k = 0; k < 9; k++) P.add(BOX, 0x9aa4ba, t.x, 0.003, -3.8 + k * 0.95, 0.75, 0.012, 0.07); for (const z of [-3.6, 0, 3.6]) P.add(BOX, z ? 0xff7a3d : 0x3d4358, t.x, -0.48, z, 1.3, 0.42, 0.5);
        const pm = P.mesh(false); pm.receiveShadow = true; g.add(pm);
      } else if (m === 3) { // marble hall with a red runner up to the boss's door
        tops = [add(slab(t, -0.24, 0.24), (Math.round(t.x / 2.8) + Math.round(t.z / 2.6 + 1.5)) % 2 ? 0xe4d3b4 : 0xf4e9d4)]; add(slab(t, -0.95, 0.71, 0.1), 0xa08a78); add(slab(t, -1.15, 0.2, 0.03), 0x6f5b52); const P = new Paint();
        if (!t.x) { P.add(BOX, 0xc8323c, 0, 0.004, t.z, 1.7, 0.012, t.d - 0.07); for (const s of [-1, 1]) P.add(BOX, 0xf0c04a, 0.76 * s, 0.006, t.z, 0.07, 0.014, t.d - 0.07); } else paper(P, t.x + (R() - 0.5) * 1.8, t.z + (R() - 0.5) * 1.6);
        const pm = P.mesh(false); pm.castShadow = false; pm.receiveShadow = true; g.add(pm);
      } else { // freshly mopped tiles
        tops = [add(slab(t, -0.3, 0.3), [0xf3f6ff, 0x9fd9e8, 0xd8e4fb][i % 3])]; add(slab(t, -1.0, 0.7, 0.08), 0x8087ad); const P = new Paint();
        for (let k = 0; k < 2; k++) P.add(S, 0xffffff, t.x + (R() - 0.5) * 1.5, 0.002, t.z + (R() - 0.5) * 1.5, 0.2 + R() * 0.28, 0.008, 0.1 + R() * 0.12, 0, 0.6, 0); const pm = P.mesh(false); pm.castShadow = false; g.add(pm);
      }
      this.arena.add(g); return { g, s: 0, v: 0, tops, w: 0 };
    });
    this.doors = null; for (const q of this.staff || []) q.root.visible = false;
    buildProps(m).forEach((p, i) => {
      if (m === 3 && !p.v) return; const P = new Paint();
      if (m === 3) this.hall(P, p.v);
      else if (m === 0 && i === 0) { // photocopier, jammed
        P.add(BOX, 0xe8ecf4, 0, 0.55, 0, 1.45, 1.1, 1.25); P.add(BOX, 0x4a5170, 0, 1.18, -0.05, 1.5, 0.16, 1.2); P.add(BOX, 0xf7f9ff, -0.1, 1.33, -0.1, 1.2, 0.16, 1.05); P.add(BOX, 0x2f8bff, 0.5, 1.3, 0.48, 0.36, 0.06, 0.24, 0.4); P.add(S, 0xff4d4d, 0.2, 1.31, 0.5, 0.05);
        for (const y of [0.25, 0.55]) { P.add(BOX, 0xc5ccdb, 0, y, 0.64, 1.25, 0.24, 0.04); P.add(BOX, 0x4a5170, 0, y + 0.04, 0.67, 0.3, 0.04, 0.03); } for (let k = 0; k < 4; k++) P.add(BOX, 0xffffff, 0.86 + k * 0.03, 0.78 + k * 0.03, (k - 1.5) * 0.06, 0.5, 0.012, 0.6, 0, 0.1 * k, -0.35 + k * 0.1);
      } else if (m === 0 && i === 1) { P.add(CYL(0.42, 0.42, 0.85), 0xf4f7ff, 0, 0.43, 0); P.add(CYL(0.36, 0.4, 0.7), 0x7cc8ff, 0, 1.25, 0); P.add(CYL(0.39, 0.39, 0.08), 0xa9dcff, 0, 1.3, 0); P.add(BOX, 0x4a5170, 0, 0.6, 0.4, 0.4, 0.2, 0.1); P.add(BOX, 0x2f8bff, -0.09, 0.66, 0.47, 0.07, 0.09, 0.07); P.add(BOX, 0xff4d4d, 0.09, 0.66, 0.47, 0.07, 0.09, 0.07); }
      else if (m === 0 && i === 2) { P.add(CYL(0.42, 0.3, 0.6), 0xff7a3d, 0, 0.3, 0); P.add(CYL(0.38, 0.38, 0.04), 0x5b3a2a, 0, 0.6, 0); for (let k = 0; k < 9; k++) { const a = k * 2.4, l = 0.5 + (k % 3) * 0.2; P.add(S, k % 2 ? 0x2f9e58 : 0x51b84b, Math.cos(a) * 0.28, 0.75 + l * 0.6, Math.sin(a) * 0.28, 0.14, l * 0.75, 0.05, Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5); } }
      else if (m === 1 && i === 0) { P.add(CYL(0.07, 0.07, 14, 10), 0x3d4358, 0, 7, 0); P.add(CYL(0.24, 0.32, 0.9), 0xffc21a, 0, 0.45, 0); P.add(CYL(0.33, 0.36, 0.16), 0x2b2f42, 0, 0.08, 0); P.add(CYL(0.25, 0.27, 0.12), 0x2b2f42, 0, 0.62, 0); P.add(new THREE.TorusGeometry(0.17, 0.06, 10, 22), 0x9aa4ba, 0, 1.05, 0); }
      else if (m === 1) { P.add(CYL(p.r, p.r * 0.78, p.h * 0.85), i === 1 ? 0x2f8bff : 0xff4d6d, 0, p.h * 0.43, 0); P.add(CYL(p.r * 1.06, p.r * 1.06, 0.1), 0xffffff, 0, p.h * 0.85, 0); for (let k = 0; k < 9; k++) P.add(S, 0xffffff, Math.cos(k * 2.4) * p.r * 0.55, p.h * 0.93, Math.sin(k * 2.4) * p.r * 0.55, 0.16 + (k % 3) * 0.06); }
      else { P.add(CYL(0.86, 0.78, 0.16), 0xffc21a, 0, 0.08, 0); for (const s of [-1, 1]) { P.add(BOX, 0xffc21a, 0, 0.82, 0.3 * s, 1.1, 1.55, 0.08, -0.32 * s); P.add(new THREE.ConeGeometry(0.33, 0.55, 3), 0x2b2f42, 0, 0.98, 0.31 * s, 1, 1, 0.12, -0.32 * s); P.add(BOX, 0xffc21a, 0, 0.96, 0.35 * s, 0.06, 0.24, 0.06, -0.32 * s); P.add(BOX, 0x2b2f42, 0, 0.45, 0.47 * s, 0.75, 0.09, 0.05, -0.32 * s); } P.add(CYL(0.09, 0.09, 1.0), 0x2b2f42, 0, 1.58, 0, 1, 1, 1, 0, 0, Math.PI / 2); }
      const o = P.mesh(); o.receiveShadow = true; o.position.set(p.x, 0, p.z); if (!i) this.copier = m === 0 ? o : null; const ti = this.tileAt(m, p); (ti >= 0 ? this.tiles[ti].g : this.arena).add(o); if (p.v === 'door') this.hang(o, ti);
    });
    const F1 = new Paint(), F2 = new Paint();
    const cloud = (x, y, z, s, c) => { for (const [a, b, r] of [[0, 0, 1], [1.1, -0.15, 0.75], [-1.1, -0.2, 0.7], [0.45, 0.45, 0.7], [-0.5, 0.35, 0.65], [1.9, -0.35, 0.45]]) F1.add(S, c, x + a * s, y + b * s, z, r * s, r * s * 0.85, r * s * 0.8); };
    if (m !== 2) for (let i = 0; i < 11; i++) { const a = -2.75 + i * 0.235; cloud(Math.cos(a) * 62, 1 + R() * 13, Math.sin(a) * 62, 3 + R() * 3, m === 1 ? 0xffe6cf : 0xffffff); }
    for (let i = 0; i < 9; i++) { const a = -2.8 + i * 0.31 + R() * 0.1, d = 27 + R() * 16, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.9 + R() * 0.9;
      if (m === 0) { // giant desk clutter sinking in the paperwork
        if (i % 3 === 0) { const c = [0xffc21a, 0xff4d6d, 0x51b84b][i / 3]; F2.add(CYL(0.7 * s, 0.7 * s, 9 * s, 6), c, x, -4 + 3 * s, z, 1, 1, 1, 0.12, 0, 0.16); F2.add(CYL(0.72 * s, 0.72 * s, 0.8 * s, 14), 0xc5ccdb, x - 0.72 * s, -4 + 7.4 * s, z + 0.5 * s, 1, 1, 1, 0.12, 0, 0.16); F2.add(CYL(0.66 * s, 0.68 * s, 0.9 * s, 14), 0xff9db5, x - 0.85 * s, -4 + 8.2 * s, z + 0.6 * s, 1, 1, 1, 0.12, 0, 0.16); }
        else if (i % 3 === 1) { const c = i === 4 ? 0xffffff : 0x2f8bff; F2.add(CYL(1.9 * s, 1.7 * s, 3.6 * s, 28), c, x, -4 + 1.7 * s, z); F2.add(CYL(1.65 * s, 1.65 * s, 0.1, 28), 0x6b3f26, x, -4 + 3.52 * s, z); F2.add(new THREE.TorusGeometry(1.0 * s, 0.26 * s, 12, 26), c, x + 2.1 * s, -4 + 1.8 * s, z); }
        else for (let k = 0; k < 6; k++) F2.add(BOX, [0xff4d6d, 0xffffff, 0x51b84b, 0xffc21a, 0xffffff, 0x2f8bff][k], x + (R() - 0.5) * 0.5, -4 + k * 0.85 * s, z, 4.4 * s, 0.78 * s, 3.2 * s, 0, (R() - 0.5) * 0.4, 0); }
      }
    if (m > 0) for (let i = 0; i < 22; i++) { // office towers
      const a = -3.0 + i * 0.137, d = 30 + (i % 3) * 13 + R() * 5, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 5 + R() * 3, h = 10 + R() * 17, ry = -a - Math.PI / 2 + (R() - 0.5) * 0.4, c = (m === 1 ? [0xc96f6a, 0xe08d6d, 0x9c5a78] : m === 3 ? [0x9db9d6, 0xc7d3df, 0x86a5c8] : [0x272c66, 0x343a80, 0x1f2354])[i % 3];
      F2.add(BOX, c, x, h / 2 - 9, z, w, h, w, 0, ry, 0); F2.add(BOX, c, x, h - 8.4, z, w * 0.5, 1.6, w * 0.5, 0, ry, 0); const fx = Math.sin(ry), fz = Math.cos(ry);
      for (let y = 1; y < h - 10; y += 1.7) for (let k = -2; k <= 2; k++) { if (R() < (m === 1 ? 0.25 : 0.42)) continue; const o = (k * w) / 5.6; F2.add(BOX, m === 1 ? 0xffe0a8 : m === 3 ? 0xeaf6ff : R() < 0.2 ? 0x8fe3ff : 0xffd76b, x + fx * w * 0.5 + fz * o, y - 1.5, z + fz * w * 0.5 - fx * o, w / 8, 0.85, 0.12, 0, ry, 0); }
    }
    for (const P of [F1, F2]) if (P.p.length) { const o = P.mesh(false); o.castShadow = false; this.far.add(o); }
    this.wasTl = '';
  }
  hall(P, v) { // furniture outside the boss's room
    if (v === 'door') { const w = 0x8a4b32, d = 0x6b3626; P.add(BOX, d, 0, 2.62, 0, 2.3, 0.2, 0.34); for (const s of [-1, 1]) { P.add(BOX, d, 1.05 * s, 1.3, 0, 0.18, 2.6, 0.34); P.add(BOX, 0xf3e6cf, 1.85 * s, 1.3, -0.02, 1.45, 2.6, 0.24); P.add(BOX, w, 1.85 * s, 0.45, 0.02, 1.45, 0.9, 0.24); P.add(BOX, d, 1.85 * s, 0.93, 0.03, 1.47, 0.07, 0.28); P.add(BOX, d, 1.85 * s, 2.62, 0, 1.5, 0.12, 0.32); P.add(BOX, 0xf0c04a, 1.85 * s, 1.75, 0.11, 0.8, 0.9, 0.04); P.add(BOX, s > 0 ? 0x7cc8ff : 0xffb3a0, 1.85 * s, 1.75, 0.13, 0.68, 0.78, 0.04); P.add(BOX, s > 0 ? 0x2fa36b : 0xe5383b, 1.78 * s, 1.55, 0.15, 0.4, 0.3, 0.03, 0, 0, 0.5); } P.add(BOX, 0x3a2430, 0, 1.3, -0.16, 1.95, 2.6, 0.03); }
    else if (v === 'desk') { const w = 0x9a5a3a, d = 0x7a4430; P.add(BOX, w, 0, 0.88, 0, 3.0, 0.12, 1.15); P.add(BOX, d, 0, 0.43, 0.38, 2.8, 0.84, 0.1); P.add(BOX, 0xf0c04a, 0, 0.72, 0.44, 2.6, 0.04, 0.02); for (const s of [-1, 1]) P.add(BOX, d, 1.3 * s, 0.43, 0, 0.2, 0.86, 0.95);
      P.add(BOX, 0x2b2f42, -0.85, 1.32, -0.05, 0.82, 0.52, 0.06, 0, 0.35, 0); P.add(CYL(0.05, 0.05, 0.25), 0x9aa4ba, -0.85, 1.05, -0.05); P.add(BOX, 0xe5383b, 0.95, 0.99, 0.12, 0.36, 0.12, 0.28); P.add(BOX, 0xc02a30, 0.95, 1.1, 0.12, 0.46, 0.08, 0.1, 0, 0.2, 0); // phone that never stops ringing
      for (let k = 0; k < 7; k++) P.add(BOX, [0xffffff, 0xfff3a6, 0xffffff, 0x7cc8ff][k % 4], 0.42 + (k % 2) * 0.03, 0.97 + k * 0.045, -0.05, 0.42, 0.04, 0.54, 0, k * 0.17 - 0.4, 0); P.add(BOX, 0xf0c04a, 0, 1.0, 0.42, 0.62, 0.13, 0.05, -0.3); P.add(CYL(0.08, 0.06, 0.2), 0xffffff, -0.25, 1.04, 0.2); for (const [x, c] of [[-0.06, 0xff8fb4], [0.06, 0xffc21a], [0, 0xff4d6d]]) P.add(S, c, -0.25 + x, 1.26 + Math.abs(x), 0.2, 0.08); }
    else if (v === 'sofa') { const c = 0x2f8f83, d = 0x24736a; P.add(BOX, d, 0.55, 0.2, 0, 2.3, 0.3, 0.95); P.add(BOX, d, 0.55, 0.68, -0.42, 2.3, 0.85, 0.24); for (const s of [-1, 1]) { P.add(BOX, d, 0.55 + 1.2 * s, 0.42, 0, 0.24, 0.62, 1.0); P.add(BOX, c, 0.55 + 0.53 * s, 0.44, 0.06, 1.0, 0.24, 0.8); P.add(BOX, c, 0.55 + 0.53 * s, 0.8, -0.28, 0.98, 0.5, 0.16, -0.12); } P.add(BOX, 0xffc21a, 0.05, 0.75, -0.05, 0.42, 0.4, 0.14, -0.3, 0.2, 0.2); }
    else { P.add(CYL(0.4, 0.3, 0.6), 0xffffff, 0, 0.3, 0); P.add(CYL(0.41, 0.41, 0.07), 0xf0c04a, 0, 0.57, 0); P.add(CYL(0.36, 0.36, 0.04), 0x5b3a2a, 0, 0.6, 0); for (let k = 0; k < 10; k++) { const a = k * 2.4, l = 0.55 + (k % 3) * 0.2; P.add(S, k % 2 ? 0x2f9e58 : 0x51b84b, Math.cos(a) * 0.26, 0.75 + l * 0.6, Math.sin(a) * 0.26, 0.13, l * 0.75, 0.05, Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5); } }
  }
  hang(o, ti) { // the two door leaves, the sign, and the people who work here
    this.doors = [-1, 1].map(s => { const h = new THREE.Group(), P = new Paint(); P.add(BOX, 0xb5673f, -0.48 * s, 1.26, 0, 0.94, 2.5, 0.1); for (const y of [0.7, 1.75]) { P.add(BOX, 0x8f4c2e, -0.48 * s, y, 0.045, 0.64, 0.85, 0.04); P.add(BOX, 0xc27a50, -0.48 * s, y, 0.06, 0.5, 0.7, 0.03); } P.add(S, 0xf0c04a, -0.84 * s, 1.2, 0.12, 0.07); h.add(P.mesh()); h.position.set(0.96 * s, 0, 0.1); o.add(h); return h; });
    if (!this.sign) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const x = c.getContext('2d'); x.fillStyle = '#f0c04a'; x.fillRect(0, 0, 512, 112); x.fillStyle = '#3a2430'; x.fillRect(8, 8, 496, 96); x.fillStyle = '#ffe9a8'; x.font = '700 62px ' + getComputedStyle(document.body).fontFamily; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ห้องผู้อำนวยการ', 256, 58); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), new THREE.MeshBasicMaterial({ map: t })); }
    this.sign.position.set(0, 2.95, 0.12); o.add(this.sign); const P = new Paint(); P.add(BOX, 0x3a2430, 0, 2.95, 0.07, 2.0, 0.5, 0.08); o.add(P.mesh());
    if (!this.staff) { this.staff = [new Chibi(encode([1, 2, 3, 2, 0, 2, 0, 0, 0, 1, 10, 2, 1, 3, 1, 0, 2, 1, 0])), new Chibi(5)]; for (const q of this.staff) this.world.add(q.root); } this.staffTile = [ti + 1, ti];
  }
  work(cp, dt, t) { // the secretary greets, then panics; the boss shows up when the door flies open
    if (!this.doors) return; this.open = (this.open || 0) + ((cp === 2 ? 1 : 0) - (this.open || 0)) * (1 - Math.exp(-dt * (cp === 2 ? 22 : 5))); const shake = cp === 1 ? Math.sin(t * 50) * 0.05 : 0; this.doors.forEach((h, k) => { h.rotation.y = (k ? 1 : -1) * (this.open * 1.75 + Math.abs(shake)); });
    this.staff.forEach((q, k) => { const g = this.tiles[this.staffTile[k]].g, y = g.position.y; q.root.visible = y > -6 && g.visible && (k === 0 || this.open > 0.12); if (!q.root.visible) return; q.wave = k === 0 && cp === 0 && t % 9 < 2.6; q.calm = k === 0 && !cp; const x = k ? 0 : 3.45, z = k ? -4.55 : -4.5; q.pose(T1.set(x, 0.62 + y, z), T3.set(x, 0.62 + LINK + y, z), k ? 0 : cp ? -1.1 : 0, { ground: 1, stagger: k === 0 && cp === 2 }, k ? Math.floor(t * 2.4) % 100 : 0, dt, t); });
  }
  tileAt(m, p) { const T = buildTiles(m); let b = -1, bd = 1e9; T.forEach((t, i) => { let x = t.x || 0, z = t.z || 0; if (t.k === 'arc') { const a = Math.atan2(p.z, p.x), A = (a + Math.PI * 2) % (Math.PI * 2), r = Math.hypot(p.x, p.z); if (A >= t.a0 && A <= t.a1 && r > t.r0) { b = i; bd = -1; } return; } if (t.k === 'disc') { if (Math.hypot(p.x, p.z) < t.r && bd > 0) { b = i; bd = 0; } return; } if (t.k === 'box' && m === 1) z = p.z; const d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; b = i; } }); return b; }

  burst(x, y, z, n, cols, sp, size, up = 2) { for (let i = 0; i < n && this.sparks.length < 260; i++) { const a = Math.random() * 6.28, e = Math.random(); this.sparks.push({ x, y, z, vx: Math.cos(a) * sp * (0.3 + e), vy: up * (0.4 + Math.random()), vz: Math.sin(a) * sp * (0.3 + e), l: 1, k: 1.3 + Math.random() * 1.4, s: size * (0.6 + Math.random() * 0.8), c: new THREE.Color(cols[i % cols.length]) }); } }
  jet(x, y, z, yaw, n) { for (let i = 0; i < n && this.sparks.length < 230; i++) { const a = yaw + (Math.random() - 0.5) * 0.75, v = 8 + Math.random() * 5; this.sparks.push({ x: x + Math.sin(yaw) * 0.45, y, z: z + Math.cos(yaw) * 0.45, vx: Math.sin(a) * v, vy: 1.5 + Math.random() * 2, vz: Math.cos(a) * v, l: 1, k: 2 + Math.random(), s: 0.14 + Math.random() * 0.2, c: new THREE.Color(i % 3 ? 0xffffff : 0xdfeeff) }); } }
  near(list, x, z, d = 2.6) { return list.some(i => { const m = this.men[i]; return m && m.alive && Math.hypot(m.a.x - x, m.a.z - z) < d; }); }
  pop(k, x, y, z, size, life) { const o = this.pops.filter(q => q.k === k).sort((p, q) => p.l - q.l)[0]; o.position.set(x, y, z); o.size = size; o.l = o.life = life; o.material.rotation = Math.random() * 6.28; o.visible = true; }
  impact(x, y, z, p) { // p: how hard. Time only stops when a person (not two bots) is in it
    let v = null, bd = 1.3; for (const m of this.men) { if (!m?.alive) continue; const d = Math.hypot(m.b.x - x, m.b.y - y, m.b.z - z); if (d < bd) { bd = d; v = m; } } v?.bash(p);
    this.pop(0, x, y, z, 0.8 + p * 1.2, 0.12 + p * 0.1); if (p > 0.5) this.pop(1, x, y, z, 1.4 + p * 2.6, 0.26);
    const mine = this.near(this.hum, x, z); this.shake = Math.max(this.shake, (mine ? 1 : 0.35) * (0.08 + p * 0.42)); if (!mine) return;
    this.stop = Math.max(this.stop, p > 0.9 ? 0.14 : p > 0.5 ? 0.085 : 0.04); if (p > 0.9) this.slowmo = 0.4; if (p > 0.5) { this.kick = Math.max(this.kick, p); this.kickAt.set(x, y, z); }
  }
  get rate() { return this.stop > 0 ? 0 : this.slowmo > 0 ? 0.35 : 1; }
  event(e) {
    const [id, ty, X, Y, Z] = e, x = X / 100, y = Y / 100, z = Z / 100; this.onEvent(ty, x, y, z, id);
    if (ty === EV.hit) { this.burst(x, y, z, 12, ['#ffffff', '#ffe066'], 6.5, 0.13); this.impact(x, y, z, 0.4); } if (ty === EV.bonk) { this.burst(x, y, z, 26, ['#ffffff', '#ffd43b', '#ff6b6b'], 10, 0.15, 5); this.impact(x, y, z, 0.75); }
    if (ty === EV.ko) { this.burst(x, y + 0.2, z, 40, ['#ffffff', '#ffe066', '#ffc21a', '#ff6b6b'], 12, 0.17, 8); this.impact(x, y, z, 1); } if (ty === EV.jump) this.burst(x, y - 0.4, z, 6, ['#ffffff'], 2.4, 0.09, 0.8);
    if (ty === EV.splash) { this.burst(x, y, z, 40, ['#ffffff', '#fff3a6', '#dfe6f5'], 5, 0.3, 14); this.shake = 0.25; }
    if (ty === EV.boom) { this.burst(x, y, z, 60, ['#ffffff', '#8a5230', '#c98a55', '#5b321c', '#fff3d6'], 13, 0.36, 8); this.shake = 0.9; this.pop(1, x, y, z, 7, 0.4); this.pop(0, x, y, z, 4.4, 0.24); if (this.near(this.hum, x, z, 6)) this.stop = 0.08; for (const m of this.men) if (m?.alive && Math.hypot(m.a.x - x, m.a.z - z) < 3.8) m.bash(1); }
    if (ty === EV.pick) this.burst(x, y + 0.6, z, 6, ['#ffffff', '#8ce99a'], 2, 0.09, 3); if (ty === EV.toss) this.burst(x, y, z, 6, ['#ffffff'], 4, 0.1, 2);
  }
  itemMesh(type) {
    const P = new Paint(), g = new THREE.Group();
    if (type === 0) { P.add(BOX, 0x3d4358, 0, 0.62, 0, 0.5, 1.35, 0.1); for (let r = 0; r < 9; r++) for (let k = 0; k < 3; k++) P.add(BOX, r === 0 && k === 0 ? 0xff4d6d : (r + k) % 7 === 0 ? 0xffc21a : 0xf4f7ff, (k - 1) * 0.145, 0.04 + r * 0.143, 0.065, 0.115, 0.11, 0.05); }
    else if (type === 1) { P.add(BOX, 0x2f8bff, 0, 0.5, 0, 0.13, 0.95, 0.72); P.add(BOX, 0xffffff, 0, 0.5, 0.045, 0.09, 0.88, 0.68); P.add(BOX, 0x1c62c4, 0, 0.5, -0.37, 0.16, 0.97, 0.05); P.add(BOX, 0xffffff, 0, 0.66, -0.4, 0.1, 0.3, 0.02); for (const [y, c] of [[0.25, 0xff4d6d], [0.45, 0xffc21a], [0.65, 0x51b84b]]) P.add(BOX, c, 0, y, 0.41, 0.03, 0.13, 0.07); }
    else if (type === 3) { for (let k = 0; k < 5; k++) { const a = k * 1.257; P.add(BOX, 0x3d4358, Math.cos(a) * 0.25, 0.12, Math.sin(a) * 0.25, 0.5, 0.06, 0.09, 0, -a, 0); P.add(S, 0x22263a, Math.cos(a) * 0.47, 0.07, Math.sin(a) * 0.47, 0.07); } P.add(CYL(0.05, 0.05, 0.45), 0x9aa4ba, 0, 0.35, 0); P.add(S, 0xff4d6d, 0, 0.62, 0, 0.46, 0.12, 0.44); P.add(S, 0xff4d6d, 0, 1.15, -0.38, 0.4, 0.45, 0.1); P.add(BOX, 0x3d4358, 0, 0.8, -0.44, 0.08, 0.5, 0.06); for (const s of [-1, 1]) { P.add(BOX, 0x3d4358, 0.44 * s, 0.78, 0, 0.05, 0.3, 0.05); P.add(BOX, 0x22263a, 0.44 * s, 0.94, 0.03, 0.09, 0.05, 0.4); } }
    else if (type === 4) { P.add(CYL(0.19, 0.19, 0.66), 0xe5383b, 0, 0, 0); P.add(S, 0xe5383b, 0, 0.33, 0, 0.19, 0.13, 0.19); P.add(CYL(0.2, 0.2, 0.06), 0x2b2f42, 0, -0.32, 0); P.add(CYL(0.194, 0.194, 0.2), 0xffffff, 0, 0.02, 0); P.add(BOX, 0xffc21a, 0, 0.02, 0.19, 0.14, 0.13, 0.02); P.add(CYL(0.06, 0.06, 0.12), 0x2b2f42, 0, 0.47, 0); P.add(BOX, 0x2b2f42, 0, 0.55, -0.06, 0.07, 0.05, 0.3); P.add(BOX, 0x9aa4ba, 0, 0.62, -0.08, 0.06, 0.04, 0.28, 0.2); P.add(CYL(0.04, 0.075, 0.3), 0x2b2f42, 0, 0.5, 0.24, 1, 1, 1, -Math.PI / 2); }
    else { P.add(CYL(0.32, 0.27, 0.6), 0xffffff, 0, 0.06, 0); P.add(CYL(0.325, 0.31, 0.12), 0xff4d6d, 0, 0.12, 0); P.add(CYL(0.28, 0.28, 0.03), 0x6b3f26, 0, 0.36, 0); P.add(new THREE.TorusGeometry(0.17, 0.05, 10, 20), 0xffffff, 0.36, 0.06, 0); }
    const m = P.mesh(); g.add(m); this.world.add(g); return { g, m, type };
  }

  cast(list) { // list of character ids
    const key = list.join(); if (key === this.key) return; this.key = key;
    const old = this.men; this.men = list.map((ci, i) => {
      if (old[i] && old[i].ci === ci) { const m = old[i]; old[i] = null; m.new = true; m.pn = -1; return m; }
      const m = new Chibi(ci); this.world.add(m.root); m.ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: COLORS[i % 6], transparent: true, opacity: 0.9, depthWrite: false })); this.world.add(m.ring);
      m.a = V(); m.b = V(); m.y = 0; m.new = true; m.alive = true; m.fl = 0; return m; });
    this.warm = this.men.flatMap(m => MOODS.map(k => [m, k]));
    for (const m of old) if (m) { this.world.remove(m.root, m.ring); m.dispose(); m.ring.material.dispose(); }
  }
  // crisp: how tightly to track (host 60, guest ~16)
  frame(dt, s, crisp, opt = {}) {
    // slow machine: step the resolution down, at most three times
    if (this.lost) return; this.slow = (this.slow ?? 0.016) * 0.95 + dt * 0.05; this.nf = (this.nf || 0) + dt; if (this.nf > 1.6 && this.slow > 0.024 && (this.q ?? 1) > 0.5) { this.q = (this.q ?? 1) * 0.8; this.nf = 0; this.slow = 0.016; this.resize(); }
    if (this.low) { this.odd = !this.odd; this.r.shadowMap.needsUpdate = this.odd; } // phones redraw shadows every other frame
    if (!opt.menu && this.warm.length) { const [m, k] = this.warm.shift(); if (this.men.includes(m)) this.r.initTexture(m.picture(k)); } // get every expression ready during the countdown
    const real = dt; if (this.stop > 0) { this.stop -= real; dt *= 0.03; } else if (this.slowmo > 0) { this.slowmo -= real; dt *= 0.35; } if (opt.menu) this.stop = this.slowmo = this.kick = 0;
    this.time += dt; const t = this.time, k = 1 - Math.exp(-dt * crisp); this.setMap(s.m);
    const tl = tiltAt(s.m, s.t / 1000); this.tilt = this.tilt || [0, 0]; for (const i of [0, 1]) this.tilt[i] += (tl[i] - this.tilt[i]) * Math.min(1, dt * 8);
    this.world.rotation.set(this.tilt[1], 0, -this.tilt[0]); this.world.position.y = s.m === 1 ? Math.sin(t * 1.1) * 0.08 : 0;
    this.tiles.forEach((T, i) => { const st = +s.tl[i] || 0; if (st === 0 && T.s) { T.g.position.set(0, 0, 0); T.g.rotation.set(0, 0, 0); T.v = 0; T.g.visible = true; } if (st !== T.s) { T.s = st; T.tops.forEach(o => { const base = (o.userData.c ??= o.material); o.material = st === 1 ? toon(0xff6b5e) : base; }); T.w = 0; }
      if (st === 1) { T.w += dt; T.g.position.set(Math.sin(t * 47 + i) * 0.03, Math.sin(t * 39) * 0.02, Math.cos(t * 43) * 0.03); } if (st === 2 && T.g.visible) { T.v += 16 * dt; T.g.position.y -= T.v * dt; if (T.g.position.y < -14) T.g.visible = false; } });
    for (const e of s.e || []) { if (e[0] > this.lastEv) { const go = this.lastEv >= 0 || opt.fx; this.lastEv = e[0]; if (go) try { this.event(e); } catch (x) { console.error(x); } /* a broken effect must never stop the game */ } }
    // people
    const box = [1e9, -1e9, 1e9, -1e9]; let any = 0;
    s.p.forEach((p, i) => { const m = this.men[i]; if (!m) return; const fl = p[7], alive = !!(fl & F.alive), ax = p[0] / 1000, ay = p[1] / 1000, az = p[2] / 1000;
      m.root.visible = alive; m.ring.visible = alive && !(fl & F.held) && ay > -0.3 && (!opt.noRing || this.time < 0.3); m.ring.scale.setScalar(opt.noRing ? 0.001 : 1); m.alive = alive; m.fl = fl; if (!alive) { m.new = true; return; }
      const kk = m.new || Math.hypot(ax - m.a.x, az - m.a.z) > 5 ? 1 : k; if (kk === 1) m.fresh = true; m.a.lerp(T1.set(ax, ay, az), kk); m.b.lerp(T1.set(p[3] / 1000, p[4] / 1000, p[5] / 1000), kk);
      const joy = opt.happy === i || !!opt.side?.includes(i), yw = joy ? 0 : p[6] / 100, dy = ((yw - m.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; m.y += dy * (m.new ? 1 : joy ? Math.min(1, dt * 7) : k); if (m.new) m.last.copy(m.a); if (ay > -0.2) m.fell = false; else if (ay < -1.1 && !m.fell && !opt.menu) { m.fell = true; this.onFall(i); } m.new = false; m.happy = joy; m.ring.material.color.set(this.tint[i % this.tint.length]); m.wave = !!opt.wave && i === 0; m.calm = !!opt.menu;
      m.pose(m.a, m.b, m.y, { ko: fl & F.ko, ground: fl & F.ground, carry: fl & F.carry, held: fl & F.held, dive: fl & F.dive, item: fl & F.item, stagger: fl & F.stagger }, p[9], dt, t);
      if (!(fl & F.ground) && fl & (F.ko | F.stagger) && !(fl & F.held) && Math.random() < dt * 45) this.burst(m.a.x, m.a.y, m.a.z, 1, ['#ffffff', '#e9edf5'], 0.6, 0.2, 0.6);
      if (fl & F.spray && this.stop <= 0) this.jet(m.hp[0].x, m.hp[0].y + 0.35, m.hp[0].z, m.y, 3);
      m.ring.position.set(m.a.x, 0.025, m.a.z); if (fl & F.ko && Math.random() < dt * 5) this.burst(m.b.x, m.b.y + 0.5, m.b.z, 1, ['#ffe066'], 1.2, 0.12, 1.5);
      if (ay > -3) { any++; box[0] = Math.min(box[0], ax); box[1] = Math.max(box[1], ax); box[2] = Math.min(box[2], az); box[3] = Math.max(box[3], az); } });
    // copier: rattles, then throws paper
    this.work(s.x?.[0] || 0, dt, t);
    const cp = s.x?.[0] || 0, ca = (s.x?.[1] || 0) / 100; if (this.copier) { const j = cp ? (cp === 1 ? 0.05 : 0.025) : 0; this.copier.position.set(Math.sin(t * 61) * j, Math.abs(Math.sin(t * 47)) * j, Math.cos(t * 53) * j); this.copier.rotation.z = Math.sin(t * 43) * j * 0.6; }
    if (cp === 2 && this.stop <= 0) for (let q = 0; q < 2 && this.pages.length < 90; q++) { const a = ca + (Math.random() - 0.5) * 0.7, v = 8 + Math.random() * 5; this.pages.push({ x: Math.sin(a) * 0.8, y: 1 + Math.random() * 0.5, z: Math.cos(a) * 0.8 - (this.doors ? 4.6 : 0), vx: Math.sin(a) * v, vy: 1 + Math.random() * 2, vz: Math.cos(a) * v, l: 0.9 + Math.random() * 0.5, r: Math.random() * 6, w: 5 + Math.random() * 9 }); }
    this.pages = this.pages.filter(q => (q.l -= dt) > 0); this.pages.forEach((q, i) => { const dr = Math.exp(-dt * 1.1); q.vx *= dr; q.vz *= dr; q.vy -= 5 * dt; q.x += q.vx * dt; q.y = Math.max(q.y + q.vy * dt, (this.doors ? Math.abs(q.x) < 7 && Math.abs(q.z) < 5.2 : Math.hypot(q.x, q.z) < 8.5) ? 0.05 : -9); q.z += q.vz * dt; q.r += q.w * dt; const z = Math.min(1, q.l * 4); E.set(q.r, q.r * 0.7, Math.sin(q.r) * 0.6); M.compose(T1.set(q.x, q.y, q.z), QQ.setFromEuler(E), T2.set(z, z, z)); this.page.setMatrixAt(i, M); }); this.page.count = this.pages.length || 1; if (!this.pages.length) this.page.setMatrixAt(0, M.makeScale(0.001, 0.001, 0.001)); this.page.instanceMatrix.needsUpdate = true;
    // items
    while (this.items.length > s.i.length) this.world.remove(this.items.pop().g);
    s.i.forEach((d, i) => { let it = this.items[i]; if (it) it.h = d[5]; if (!it || it.type !== d[0]) { if (it) this.world.remove(it.g); it = this.items[i] = this.itemMesh(d[0]); it.first = true; it.h = d[5]; }
      const h = d[5] >= 0 ? this.men[d[5]] : null; if (h && h.alive) { const pt = h.punchT, sw = pt < 0.3 ? Math.sin(Math.min(1, pt / 0.24) * Math.PI) * 1.9 - (pt < 0.07 ? 0.8 : 0) : 0; h.grip(d[0], it.g, it.m, sw); it.first = true; }
      else { T1.set(d[1] / 1000, d[2] / 1000 - (d[0] === 2 ? 0 : 0.05), d[3] / 1000); it.g.position.lerp(T1, it.first ? 1 : k); it.first = false; if (d[0] === 3) { it.yw = (it.yw ?? d[4] / 100) + (d[4] / 100 - (it.yw ?? d[4] / 100)) * k; it.g.rotation.set(0, it.yw, 0); it.m.position.y = -0.27; it.m.rotation.set(0, 0, 0); } else { it.g.rotation.set(0, d[4] / 100 + t * 1.2, 0); it.m.position.y = 0; it.m.rotation.set(0, 0, d[0] === 2 ? 0 : 0.5); } }
      const fuse = d[6]; it.g.scale.setScalar(fuse >= 0 ? 1.05 + Math.sin(t * (fuse < 1200 ? 34 : 16)) * 0.13 : 1.05); if (fuse >= 0 && Math.random() < dt * 40) this.burst(it.g.position.x, it.g.position.y + 0.7, it.g.position.z, 1, ['#ffffff', '#e9edf5'], 1, 0.1, 3); });
    // sparks
    const im = this.spark; let n = 0; this.sparks = this.sparks.filter(q => (q.l -= dt * q.k) > 0); for (const q of this.sparks) { q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; M.makeScale(q.s * q.l, q.s * q.l, q.s * q.l).setPosition(q.x, q.y, q.z); im.setMatrixAt(n, M); im.setColorAt(n++, q.c); } im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    for (const o of this.pops) { if (!o.visible) continue; o.l -= real; if (o.l <= 0) { o.visible = false; continue; } const q = 1 - o.l / o.life; o.scale.setScalar(o.size * (o.k ? 0.25 + 0.75 * Math.sqrt(q) : q < 0.3 ? 0.55 + q * 1.6 : 1.03 - (q - 0.3) * 0.35)); o.material.opacity = o.k ? 0.85 * (1 - q) : q < 0.6 ? 1 : (1 - q) / 0.4; }
    // sea
    const P = this.sea.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, Math.sin(x * 0.35 + t * 1.2) * 0.32 + Math.sin(z * 0.42 + t * 0.9 + x * 0.12) * 0.3); } P.needsUpdate = true;
    this.sheetAt.forEach(([x, z, r, tl, q], i) => { E.set(tl + Math.sin(t + r) * 0.1, r, tl); M.compose(T1.set(x, -4.35 + Math.sin(x * 0.35 + t * 1.2) * 0.32 + Math.sin(z * 0.42 + t * 0.9 + x * 0.12) * 0.3, z), QQ.setFromEuler(E), T2.set(q * 1.1, 0.04, q * 1.5)); this.sheets.setMatrixAt(i, M); }); this.sheets.instanceMatrix.needsUpdate = true; this.sky.material.uniforms.t.value = t;
    // camera
    const c = this.cam, asp = c.aspect; let D, at, el = 0.54, ease = 1 - Math.exp(-dt * 2.6);
    if (opt.menu) { el = 0.2; D = opt.maker ? (opt.close ? 1.62 : 2.85) / (2 * Math.tan(c.fov * Math.PI / 360) * (asp < 1 ? 0.41 : 0.95)) : asp < 1 ? 9 : 7.4; at = T2.set(0, opt.maker ? (opt.close ? 1.62 : 1.22) : 1.05, 4.4); /* the maker shows shoes to hat */ } else if (opt.photo) { el = 0.16; D = asp < 1 ? 11 : 7.2; at = T2.set(0, 0.55, 3.3); } else if (opt.happy !== undefined && this.men[opt.happy]?.alive) { const m = this.men[opt.happy]; el = 0.3; D = asp < 1 ? 8 : 6; at = T2.set(m.a.x, 1.05, m.a.z); }
    else { if (!any) { box[0] = box[2] = -4; box[1] = box[3] = 4; } const w = box[1] - box[0] + 5, h = box[3] - box[2] + 4.4; D = Math.max(w / Math.min(asp, 1.9) * 1.45, h * 1.25, asp < 1 ? 17 : 11.5); D = Math.min(D, asp < 1 ? 36 : 25); at = T2.set((box[0] + box[1]) / 2 * 0.85, 0.3, (box[2] + box[3]) / 2 * 0.85); }
    if (this.snap) { ease = 1; this.snap = false; } this.camAt.lerp(at, ease); this.camD += (D - this.camD) * ease; this.camEl = (this.camEl ?? el) + (el - (this.camEl ?? el)) * ease; this.shake *= Math.exp(-real * 7); this.kick *= Math.exp(-real * 5); const sh = this.calm ? 0 : this.shake, kq = this.calm ? 0 : this.kick, cd = this.camD * (1 - 0.17 * kq); T1.copy(this.camAt).lerp(this.kickAt, 0.3 * kq);
    c.position.set(T1.x + (Math.random() - 0.5) * sh, T1.y + Math.sin(this.camEl) * cd + (Math.random() - 0.5) * sh, T1.z + Math.cos(this.camEl) * cd); c.lookAt(T1); c.rotateZ((Math.random() - 0.5) * sh * 0.05);
    const W = innerWidth, H = innerHeight, tx = opt.menu ? (asp < 1 ? [0, opt.maker ? 0.285 : 0.27] : [opt.maker ? -0.25 : -0.21, 0]) : [0, 0]; for (const i of [0, 1]) this.shift[i] += (tx[i] - this.shift[i]) * Math.min(1, dt * 5); c.setViewOffset(W, H, this.shift[0] * W, this.shift[1] * H, W, H);
    this.r.render(this.scene, c);
  }
  point(x, y, z, out) { T1.set(x, y, z); this.world.localToWorld(T1); T1.project(this.cam); out[0] = (T1.x * 0.5 + 0.5) * innerWidth; out[1] = (-T1.y * 0.5 + 0.5) * innerHeight; return T1.z < 1; }
  armed(x, z) { let best = 2.4, w; for (const it of this.items) { const m = this.men[it.h]; if (!m || !m.alive || it.type > 1) continue; const d = Math.hypot(m.a.x - x, m.a.z - z); if (d < best && d > 0.05) { best = d; w = it.type; } } return w; } // what the nearest armed person holds
  label(i, out) { const m = this.men[i]; if (!m || !m.alive) return null; T1.copy(m.b); T1.y += 0.72; this.world.localToWorld(T1); T1.project(this.cam); if (T1.z > 1) return null; out[0] = (T1.x * 0.5 + 0.5) * innerWidth; out[1] = (-T1.y * 0.5 + 0.5) * innerHeight; return out; }
}
const T1 = V(), T2 = V(), T3 = V(), M = new THREE.Matrix4(), E = new THREE.Euler(), QQ = new THREE.Quaternion();
