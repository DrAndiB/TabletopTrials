// The living room on a winter evening: a cotton-wool ski track round the coffee table, up and over a sofa cushion and
// through a forest of felt fir trees, a shoebox of bottle caps to shoot at, and the fire burning.
import * as THREE from '../../vendor/three.bundle.js';
import { penguinCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { Particles } from '../fx.js';
import { clamp, makeNoise2D } from '../util.js';
import { Play, closeRoom } from '../play.js';
import { paneWindow, nightSky, Fireplace, ChristmasTree } from '../venues.js';

// ---------- the course ----------
// a rounded rectangle round the coffee table; +x along the front (the stadium), clockwise from above
export const HX = 150, HZ = 82, CR = 36;
const FIN_X = 40;              // where a lap is counted from, on the front straight
export const LINE = 68;               // the start and finish line, this far into the lap
const PIECES = [
  ['flat', 'line', [FIN_X, HZ], [HX - CR, HZ]],
  ['flat', 'arc', [HX - CR, HZ - CR], 0.5 * Math.PI, 0],      // centre, from angle, to angle (x = cos, z = sin)
  ['flat', 'line', [HX, HZ - CR], [HX, -HZ + CR]],
  ['flat', 'arc', [HX - CR, -HZ + CR], 0, -0.5 * Math.PI],
  ['flat', 'line', [HX - CR, -HZ], [92, -HZ]],
  ['climb', 'line', [92, -HZ], [10, -HZ]],
  ['top', 'line', [10, -HZ], [-8, -HZ]],
  ['descent', 'line', [-8, -HZ], [-90, -HZ]],
  ['runout', 'line', [-90, -HZ], [-HX + CR, -HZ]],
  ['curve', 'arc', [-HX + CR, -HZ + CR], -0.5 * Math.PI, -Math.PI],
  ['flat', 'line', [-HX, -HZ + CR], [-HX, HZ - CR]],
  ['flat', 'arc', [-HX + CR, HZ - CR], -Math.PI, -1.5 * Math.PI],
  ['stadium', 'line', [-HX + CR, HZ], [FIN_X, HZ]],
];
const SEG = (() => {
  let s = 0;
  return PIECES.map(([kind, type, a, b, c]) => {
    const len = type === 'line' ? Math.hypot(b[0] - a[0], b[1] - a[1]) : Math.abs(c - b) * CR;
    const seg = { kind, type, a, b, c, s0: s, len };
    s += len;
    return seg;
  });
})();
export const LAP = SEG[SEG.length - 1].s0 + SEG[SEG.length - 1].len;
const STADIUM = SEG[SEG.length - 1];
const PEAK = 21;               // the cushion's height
export const SHOTS = 5;
const RANGE_OFF = 18;          // the range lane, this far into the infield
const TARGET_Z = HZ - 52;      // the shoebox of caps
export const CAP = { y: 10.4, r: 1.7, gap: 3.8 };
export const PEN = { x: 26, z: 46, r: 9 };          // the penalty loop, in the infield after the range
const ORDER = [-6, -2, 2, 6];  // the four lanes

function segAt(s) {
  s = ((s % LAP) + LAP) % LAP;
  let k = 0;
  while (k < SEG.length - 1 && s >= SEG[k + 1].s0) k++;
  return { seg: SEG[k], u: (s - SEG[k].s0) / SEG[k].len, k };
}
// position, direction of travel and height on the loop at distance s; positive off moves into the infield
export function trackAt(s, off = 0) {
  const { seg, u } = segAt(s);
  let x, z, dx, dz;
  if (seg.type === 'line') {
    x = seg.a[0] + (seg.b[0] - seg.a[0]) * u; z = seg.a[1] + (seg.b[1] - seg.a[1]) * u;
    dx = (seg.b[0] - seg.a[0]) / seg.len; dz = (seg.b[1] - seg.a[1]) / seg.len;
  } else {
    const ang = seg.b + (seg.c - seg.b) * u, dir = Math.sign(seg.c - seg.b);
    x = seg.a[0] + Math.cos(ang) * CR; z = seg.a[1] + Math.sin(ang) * CR;
    dx = -Math.sin(ang) * dir; dz = Math.cos(ang) * dir;
  }
  const nx = -dz, nz = dx;
  let y = 0, slope = 0;
  if (seg.kind === 'climb') { const k = u; y = PEAK * k * k * (3 - 2 * k); slope = PEAK * 6 * u * (1 - u) / seg.len; }
  else if (seg.kind === 'top') y = PEAK;
  else if (seg.kind === 'descent') { const k = 1 - u; y = PEAK * k * k * (3 - 2 * k); slope = -PEAK * 6 * u * (1 - u) / seg.len; }
  return { x: x - nx * off, z: z - nz * off, dx, dz, y, slope, kind: seg.kind };
}
// the range lane: off the stadium straight into the infield and back
export const RANGE_IN = STADIUM.s0 + 20, RANGE_OUT = STADIUM.s0 + STADIUM.len - 24;
function rangeOffset(s) {
  if (s < RANGE_IN || s > RANGE_OUT) return 0;
  const a = clamp((s - RANGE_IN) / 16, 0, 1), b = clamp((RANGE_OUT - s) / 16, 0, 1);
  const k = Math.min(a, b);
  return RANGE_OFF * k * k * (3 - 2 * k);
}

export const EXIT = 22;                // back on the track this far into the lap after a penalty loop
export const PEN_IN = RANGE_OUT - 16;
// a curve from a to b, both ends heading along +x
const bend = (a, b, u) => { const k = (b[0] - a[0]) * 0.9, h = u * u * (3 - 2 * u), m0 = u * (1 - u) * (1 - u) * k, m1 = u * u * (u - 1) * k; return [a[0] + (b[0] - a[0]) * h + m0 + m1, a[1] + (b[1] - a[1]) * h]; };
const penR = (lane) => PEN.r + lane * 0.35;     // everybody round on a line of their own
const penIn = (lane) => [[FIN_X - STADIUM.len + PEN_IN - STADIUM.s0, HZ - 12.5 - lane * 0.2], [PEN.x, PEN.z + penR(lane)]];
const penOut = (lane) => [[PEN.x, PEN.z + penR(lane)], [FIN_X + EXIT, HZ - lane]];
const L_IN = 32, L_OUT = 46, L_LOOP = 2 * Math.PI * PEN.r;
export const penLength = (n) => L_IN + n * L_LOOP + L_OUT;
// on the penalty loop: d along the way from the range lane, n times round, and back to the track
export function penAt(d, n, lane) {
  const at = (q) => {
    if (q < L_IN) return bend(...penIn(lane), clamp(q / L_IN, 0, 1));
    q -= L_IN;
    if (q < n * L_LOOP) { const a = Math.PI / 2 - q / PEN.r, r = penR(lane); return [PEN.x + Math.cos(a) * r, PEN.z + Math.sin(a) * r]; }
    return bend(...penOut(lane), clamp((q - n * L_LOOP) / L_OUT, 0, 1));
  };
  const p = at(d), q = at(d + 0.6), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  return { x: p[0], z: p[1], dx: l < 0.05 ? 1 : (q[0] - p[0]) / l, dz: l < 0.05 ? 0 : (q[1] - p[1]) / l, y: 0, slope: 0, kind: 'pen' };
}
// on the track: distance s from the start of the first lap, the skier's lane, and the mat they stop at
export function skiAt(s, lane, mat) {
  const at = (d) => {
    const u = ((d % LAP) + LAP) % LAP, k = rangeOffset(u) / RANGE_OFF, m = clamp(1 - Math.abs(u - mat) / 14, 0, 1), off = lane * (1 - 0.8 * k) + 12.5 * k;
    return trackAt(u, off + (21 - off) * m * m * (3 - 2 * m));
  };
  // it heads where it really goes, lane changes and all
  const p = at(s), e = at(s + 0.5), dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1;
  return { ...p, dx: dx / l, dz: dz / l };
}
export const matAt = (i) => RANGE_IN + 26 + (i * (RANGE_OUT - RANGE_IN - 52)) / 3;

export class LoungeStage extends Play {
  constructor(ctx) { super(ctx); this.skiers = []; }

  // ---------------------------------------------------------------- venue
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // a winter evening by the fire: the fire lights the room warm, the ceiling light keeps it readable
    R.setLighting({
      sunDir: [-0.3, 1, 0.45], sunColor: 0xffe6c4, sunIntensity: 1.45,
      hemiSky: 0x8a9ac8, hemiGround: 0x3a2a20, hemiIntensity: 0.5,
      envIntensity: 0.35, exposure: 0.98, background: 0x12141c, shadowRadius: 4,
    });
    this.noise = makeNoise2D(91);
    this.buildRoom(K);
    this.buildTrack(K);
    this.buildTrees(K);
    this.buildRange(K);
    this.buildCrowd(K, competitors);
    this.particles = new Particles(K.group, 700);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('ski');
      const holder = new THREE.Group();
      holder.rotation.order = 'YXZ';
      holder.add(fig.root);
      fig.root.rotation.y = Math.PI / 2;
      K.group.add(holder);
      // a cork gun, on the back or at the shoulder
      const gun = new THREE.Mesh(K.merge([
        { geo: new THREE.CylinderGeometry(0.22, 0.22, 4.6, 10).rotateZ(Math.PI / 2), color: 0x4a4e55, pos: [2.2, 0, 0] },
        { geo: new K.RoundedBoxGeometry(3, 0.75, 0.5, 2, 0.2), color: 0xb5723a, pos: [-0.8, -0.15, 0] },
        { geo: new THREE.CylinderGeometry(0.3, 0.26, 0.6, 10).rotateZ(Math.PI / 2), color: 0xe0b98a, pos: [4.6, 0, 0] },
      ]), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.4 }));
      gun.castShadow = true; holder.add(gun);
      const sk = { c, i, me: c.human, fig, holder, gun, lane: ORDER[i], mat: matAt(i), idle: this.r() * 10, anim: this.r() };
      this.skiers.push(sk);
      this.stand(sk);
    });
    this.me = this.skiers.find((k) => k.me);
    closeRoom(K, [{ x: 0, z: 290, ry: Math.PI, w: 1000 }, { x: -340, z: 0, ry: Math.PI / 2, w: 700 }, { x: 340, z: 0, ry: -Math.PI / 2, w: 700 }], { h: 300, color: 0xbf5f52, trim: 0xf2efe8, skirt: 14 });
    this.furnish(K);
  }
  // the rest of the living room: a sofa, a bookcase, the Christmas tree
  furnish(K) {
    const g = K.group, box = (m, w, h, d, x, y, z, r = 4) => { const o = new THREE.Mesh(new K.RoundedBoxGeometry(w, h, d, 3, r), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    const cloth = new THREE.MeshPhysicalMaterial({ color: 0x2f7f86, roughness: 0.9, sheen: 0.8, sheenRoughness: 0.5, sheenColor: 0xbdeef0 }), pil = [0xf2c230, 0xf7f2e8, 0xe36a55].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.9, sheen: 0.6, sheenColor: 0xffffff }));
    box(cloth, 270, 34, 78, -40, 25, 238, 9); box(cloth, 270, 84, 26, -40, 50, 272, 10); for (const s of [-1, 1]) box(cloth, 30, 58, 84, -40 + s * 140, 33, 238, 11);
    [-120, -84, 60].forEach((x, k) => { const c = box(pil[k], 40, 36, 12, x, 60, 250, 6); c.rotation.set(-0.25, 0, (k - 1) * 0.15); });
    const wood = K.std({ color: 0x9a6b45, roughness: 0.6 });
    for (const z of [-60, 60, 180]) box(wood, 34, 190, 5, -322, 95, z, 1); for (let k = 0; k < 5; k++) box(wood, 34, 5, 245, -322, 6 + k * 45, 60, 1);
    const books = [], cols = [0xb5473a, 0x2f4f7a, 0x2fae5a, 0xf2c230, 0x8a55c9, 0xef7d2c, 0xf7f2e8, 0x3d7bd9];
    for (let k = 0; k < 4; k++) for (let z = -54; z < 174;) { const w = 5 + this.r() * 6, h = 26 + this.r() * 10; if (Math.abs(z - 60) > 7 && this.r() > 0.08) books.push({ x: -318, y: 8.5 + k * 45 + h / 2, z: z + w / 2, sx: 24, sy: h, sz: w * 0.94, color: cols[Math.floor(this.r() * cols.length)] }); z += w; }
    K.instances(new K.RoundedBoxGeometry(1, 1, 1, 1, 0.05), K.std({ roughness: 0.7 }), books, { colors: true });
    this.tree = new ChristmasTree(K.M, g, { x: 268, z: -138, h: 170, seed: 6 });
    for (const z of [-20, 130]) paneWindow(g, { x: 339, y: 120, z, w: 90, h: 100, ry: -Math.PI / 2, sky: nightSky(5 + z), frame: 0xf2efe8, depth: 3.4 });
  }
  // lined up behind the start
  startS(sk) { return LINE - 9 - (sk.i % 2) * 9; }
  stand(sk) { this.put(sk, trackAt(this.startS(sk), sk.lane)); }
  // a skier at a point of the way: on the snow, along the slope, facing where it goes
  put(sk, p, ry = null) {
    sk.holder.position.set(p.x, 1.3 + (p.y || 0), p.z);
    sk.holder.rotation.set(0, ry ?? Math.atan2(-p.dz, p.dx), Math.atan(p.slope || 0));
  }
  // the gun at the shoulder, or slung over the back
  sling(sk, aim) { const g = sk.gun; if (aim) { g.position.set(1.6, 6.15, 0.55); g.rotation.set(0, 0, 0.08); } else { g.position.set(-1.35, 5.2, 0); g.rotation.set(0, Math.PI / 2, 0.75); } }

  buildRoom(K) {
    const g = K.group;
    const T = K.TX.woodTextures({ size: 1024, planks: 4, base: 0x9a7356, dark: 0x5f4532, light: 0xbf9a78, seed: 35, ringFreq: 12, roughBase: 0.55, lacquer: 0.35, grainContrast: 0.8 });
    const geo = new THREE.PlaneGeometry(1000, 700).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) / 58, pos.getX(i) / 150);
    const floor = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ ...T, roughness: 0.66, envMapIntensity: 0.35 }));
    floor.receiveShadow = true; g.add(floor);
    // a pale blue rug under the whole course
    const rc = K.TX.makeCanvas(256), rg = rc.getContext('2d');
    rg.fillStyle = '#b9cfe0'; rg.fillRect(0, 0, 256, 256);
    const img = rg.getImageData(0, 0, 256, 256), d = img.data;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * 256 + x) * 4, v = 0.86 + 0.14 * this.noise.noise(x * 0.5, y * 0.5); d[k] *= v; d[k + 1] *= v; d[k + 2] *= v; }
    rg.putImageData(img, 0, 0);
    const rug = new THREE.Mesh(new K.RoundedBoxGeometry(400, 1, 250, 2, 0.4), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(rc, { repeat: [6, 4] }), roughness: 1 }));
    rug.position.set(0, 0.5, 0); rug.receiveShadow = true; g.add(rug);
    // a deep red wall, the fireplace in the middle of it, a window on the snowy night
    const wc = K.TX.makeCanvas(256), w2 = wc.getContext('2d');
    w2.fillStyle = '#8a3b33'; w2.fillRect(0, 0, 256, 256);
    w2.fillStyle = 'rgba(255,220,180,0.08)'; for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { w2.beginPath(); w2.moveTo(x + 32, y + 8); w2.lineTo(x + 48, y + 32); w2.lineTo(x + 32, y + 56); w2.lineTo(x + 16, y + 32); w2.fill(); }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1000, 300), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(wc, { repeat: [16, 5] }), roughness: 0.95 }));
    wall.position.set(0, 150, -200); wall.receiveShadow = true; g.add(wall);
    this.fire = new Fireplace(K.M, g, { x: 30, z: -200, w: 110, h: 86, light: 22000 });
    this.pane = paneWindow(g, { x: -170, y: 110, z: -199.6, w: 90, h: 80, sky: nightSky(21), frame: 0xf2efe8, snow: K.quality.grass > 0.5 ? 60 : 0, depth: 3.4 });
    // the coffee table in the middle, plush fans on top
    const wood = new THREE.MeshPhysicalMaterial({ color: 0x8a5a36, roughness: 0.35, clearcoat: 0.6 });
    const top = new THREE.Mesh(new K.RoundedBoxGeometry(112, 4, 40, 3, 1.4), wood);
    top.position.set(-20, 20, -18); top.castShadow = true; top.receiveShadow = true; g.add(top);
    for (const x of [-69, 29]) for (const z of [-33, -3]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.6, 18, 10), wood); leg.position.set(x, 9, z); leg.castShadow = true; g.add(leg); }
    K.contact(-20, -18, 60, 24, 0.4);
    this.tableTop = { x: -20, y: 22, z: -18 };
  }

  ribbon(K, mat, from, to, offAt, W, Y) {
    const N = Math.max(8, Math.ceil((to - from) / 3)), verts = [], uvs = [], idx = [];
    for (let k = 0; k <= N; k++) {
      const s = from + (k / N) * (to - from);
      const o = offAt(s);
      for (const side of [-1, 1]) { const p = trackAt(s, o + side * W / 2); verts.push(p.x, Y + p.y + 0.2, p.z); uvs.push(s / 20, side > 0 ? 1 : 0); }
      if (k < N) idx.push(k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 1, k * 2 + 2, k * 2 + 3);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); rg.setIndex(idx); rg.computeVertexNormals();
    const m = new THREE.Mesh(rg, mat);
    m.receiveShadow = true;
    K.group.add(m);
  }

  buildTrack(K) {
    const g = K.group;
    const W = 20, Y = 1.05;
    const fluff = K.TX.noiseField(256, { seed: 12, period: 10, oct: 4 });
    // combed snow, with a pair of grooves for every lane
    const gc = K.TX.makeCanvas(64, 256), gg = gc.getContext('2d');
    gg.fillStyle = '#fbfcff'; gg.fillRect(0, 0, 64, 256);
    for (let y = 2; y < 256; y += 6) { gg.fillStyle = 'rgba(120,150,190,0.13)'; gg.fillRect(0, y, 64, 2); }
    for (const l of ORDER) for (const o of [-0.75, 0.75]) { gg.fillStyle = 'rgba(96,130,178,0.55)'; gg.fillRect(0, 128 + ((l + o) / 20) * 256 - 2.5, 64, 5); }
    const groove = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(gc), roughness: 1, side: THREE.DoubleSide });
    const snowM = new THREE.MeshStandardMaterial({ color: 0xfbfbfd, roughness: 1, normalMap: K.TX.toTexture(K.TX.normalFromHeight(fluff, 256, 256, 3), { srgb: false, repeat: [1, 1] }), side: THREE.DoubleSide });
    this.snowM = snowM;
    // the main loop, and the range lane forking off the stadium straight
    this.ribbon(K, groove, 0, LAP, () => 0, W, Y);
    this.ribbon(K, snowM, RANGE_IN - 2, RANGE_OUT + 2, (s) => rangeOffset(s), 14, Y + 0.05);
    // the snow ramp over the cushion (climb, top, descent)
    const sh = new THREE.Shape();
    const xs = [];
    const r0 = SEG[5].s0, r1 = SEG[7].s0 + SEG[7].len;
    for (let k = 0; k <= 50; k++) xs.push(r0 + (k / 50) * (r1 - r0));
    sh.moveTo(-trackAt(xs[0]).x, 0);
    xs.forEach((s) => { const p = trackAt(s); sh.lineTo(-p.x, p.y + Y); });
    sh.lineTo(-trackAt(xs[xs.length - 1]).x, 0);
    sh.closePath();
    const ramp = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 0.05, bevelSegments: 3 }), snowM);
    ramp.rotation.y = Math.PI; ramp.position.set(0, 0, -HZ + W / 2);
    ramp.castShadow = true; ramp.receiveShadow = true; g.add(ramp);
    const cushion = new THREE.Mesh(new K.RoundedBoxGeometry(26, PEAK - 1, 32, 4, 4), new THREE.MeshPhysicalMaterial({ color: 0xc4655a, roughness: 0.85, sheen: 0.7, sheenColor: 0xffd6c8 }));
    cushion.position.set(1, (PEAK - 1) / 2, -HZ); cushion.castShadow = true; g.add(cushion);
    // cotton-wool balls along the edges, round the penalty loop, and a soft drift at the bottom curve
    const balls = [];
    for (let s = 0; s < LAP; s += 4.2) for (const side of [-1, 1]) {
      if (side > 0 && ((s > RANGE_IN && s < RANGE_OUT) || s > LAP - 26 || s < 30)) continue;
      const p = trackAt(s + this.r(), side * (W / 2 + 0.8));
      balls.push({ x: p.x, y: Y + p.y + 0.6, z: p.z, s: 1.2 + this.r() * 1.3, sy: 0.75 });
    }
    for (let s = RANGE_IN; s < RANGE_OUT; s += 4.2) { const p = trackAt(s, rangeOffset(s) + 8); if (rangeOffset(s) > 12) balls.push({ x: p.x, y: Y + 0.6, z: p.z, s: 1.1 + this.r(), sy: 0.75 }); }
    for (let k = 0; k < 30; k++) { const a = (k / 30) * Math.PI * 2; for (const rr of [PEN.r - 4, PEN.r + 4]) if (rr < PEN.r || Math.sin(a) < 0.25) balls.push({ x: PEN.x + Math.cos(a) * rr, y: 1.6, z: PEN.z + Math.sin(a) * rr, s: 1.1 + this.r(), sy: 0.75 }); }
    for (let k = 0; k < 16; k++) balls.push({ x: -HX - 14 + this.r() * 10, y: 2, z: -HZ - 14 + this.r() * 12, s: 3 + this.r() * 3, sy: 0.8 });
    K.instances(new THREE.IcosahedronGeometry(1, 2), K.felt(0xfbfbfd, { sheenColor: 0xffffff }), balls);
    for (const [f, L] of [[(u) => bend(...penIn(0), u), L_IN], [(u) => bend(...penOut(0), u), L_OUT]]) {
      const v = [], uv = [], ix = [], N = 16;
      for (let k = 0; k <= N; k++) { const a = f(k / N), b = f(Math.min(1, k / N + 0.02)), c = f(Math.max(0, k / N - 0.02)), l = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1, nx = -(b[1] - c[1]) / l, nz = (b[0] - c[0]) / l; for (const o of [-6, 6]) { v.push(a[0] + nx * o, 1.22, a[1] + nz * o); uv.push((k / N) * (L / 20), o > 0 ? 1 : 0); } if (k < N) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 2, k * 2 + 1, k * 2 + 3); }
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(ix); pg.computeVertexNormals();
      const pm = new THREE.Mesh(pg, snowM); pm.receiveShadow = true; g.add(pm);
    }
    // a snowed-in yard round it
    const yard = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), snowM); yard.scale.set(38, 1, 25); yard.position.set(28, 1.16, 56); yard.receiveShadow = true; g.add(yard);
    const pen = new THREE.Mesh(new THREE.RingGeometry(PEN.r - 4, PEN.r + 4, 40).rotateX(-Math.PI / 2), snowM);
    pen.position.set(PEN.x, 1.2, PEN.z); pen.receiveShadow = true; g.add(pen);
    // start and finish line in red tape, with a finish arch of drinking straws and a paper banner
    const p0 = trackAt(LINE);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(1.6, W).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe23b2e, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
    line.position.set(p0.x, Y + 0.3, p0.z); g.add(line);
    const straw = new THREE.CylinderGeometry(0.5, 0.5, 22, 8), strawM = K.std({ color: 0xf08aa3, roughness: 0.5 });
    for (const dz of [-W / 2 - 2, W / 2 + 2]) { const m = new THREE.Mesh(straw, strawM); m.position.set(p0.x, 11, HZ + dz); m.castShadow = true; g.add(m); }
    const bc = K.TX.makeCanvas(512, 96), b = bc.getContext('2d');
    b.fillStyle = '#fffdf6'; b.fillRect(0, 0, 512, 96);
    for (let k = 0; k < 16; k++) { b.fillStyle = k % 2 ? '#1f1a17' : '#fffdf6'; b.fillRect(k * 32, 0, 32, 14); b.fillStyle = k % 2 ? '#fffdf6' : '#1f1a17'; b.fillRect(k * 32, 82, 32, 14); }
    b.fillStyle = '#e23b2e'; b.font = '54px "Lilita One", Impact, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('FINISH', 256, 50);
    const banner2 = new THREE.Mesh(new THREE.PlaneGeometry(W + 4, 4.2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(bc, { wrap: false }), roughness: 0.9, side: THREE.DoubleSide }));
    banner2.position.set(p0.x, 20, HZ); banner2.rotation.y = -Math.PI / 2; banner2.castShadow = true; g.add(banner2);
    // signs: an arrow to the range at the fork, and a 'stand up!' sign before the bottom curve
    const sign = (draw, x, z, ry) => {
      const sc = K.TX.makeCanvas(128, 96), c = sc.getContext('2d');
      c.fillStyle = '#c69a62'; c.fillRect(0, 0, 128, 96); draw(c);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(sc, { wrap: false }), roughness: 0.9, side: THREE.DoubleSide }));
      m.position.set(x, 12, z); m.rotation.y = ry; m.castShadow = true; g.add(m);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 8, 6), K.std({ color: 0xe9d3a8 })); st.position.set(x, 4, z); g.add(st);
    };
    sign((c) => { c.fillStyle = '#1f1a17'; c.font = '30px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.fillText('RANGE', 64, 40); c.fillText('↘', 64, 80); }, -HX + CR + 6, HZ + 16, 0.2);
  }

  buildTrees(K) {
    // felt fir trees on little wooden stands, round the outside of the loop and in the corners
    const felt = K.felt(0x3f8a4f, { sheenColor: 0xb8f0c4 });
    const trunk = K.std({ color: 0x7a5236, roughness: 0.8 });
    const spots = [[-185, -60], [-178, 20], [-190, 70], [-120, -118], [-40, -122], [70, -120], [140, -118], [188, -40], [190, 40], [175, 110], [100, 118], [-90, 118], [-160, 112], [80, -44], [120, -20], [-110, 10]];
    const cones = [], trunks = [];
    for (const [x, z] of spots) {
      const s = 0.8 + this.r() * 0.5;
      trunks.push({ x, y: 3 * s, z, s, sy: s });
      for (let k = 0; k < 3; k++) cones.push({ x, y: (6 + k * 6.5) * s, z, s: s * (1 - k * 0.22), ry: this.r() * 3 });
    }
    K.instances(new THREE.ConeGeometry(9, 12, 10), felt, cones);
    K.instances(new THREE.CylinderGeometry(1.6, 1.8, 6, 8), trunk, trunks);
  }

  buildRange(K) {
    const g = K.group;
    // shooting mats on the range lane, and a shoebox with five caps per lane facing them
    this.mats = [];
    const matM = new THREE.MeshStandardMaterial({ color: 0x2fae5a, roughness: 0.9 });
    const card = K.std({ color: 0xc69a62, roughness: 0.9 });
    const x0 = trackAt(RANGE_IN + 26).x, x1 = trackAt(RANGE_OUT - 26).x;
    const box = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) + 26, 8.4, 16), [card, card, K.std({ color: 0xd8b07c, roughness: 0.9 }), card, card, card]);
    box.position.set((x0 + x1) / 2, 5, TARGET_Z - 6); box.castShadow = true; box.receiveShadow = true; g.add(box);
    const capGeo = new THREE.CylinderGeometry(CAP.r * 0.94, CAP.r, 0.7, 28).rotateX(Math.PI / 2);
    const capM = [new THREE.MeshPhysicalMaterial({ color: 0xb9bcc2, roughness: 0.3, metalness: 0.6 }), new THREE.MeshPhysicalMaterial({ color: 0x1f1a17, roughness: 0.35, clearcoat: 0.5 }), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })];
    this.targets = [];
    const boardM = K.std({ color: 0xf3e3c2, roughness: 0.9 });
    for (let i = 0; i < 4; i++) {
      const s = matAt(i), p = trackAt(s, 21);
      const mat = new THREE.Mesh(new THREE.PlaneGeometry(8, 9).rotateX(-Math.PI / 2), matM);
      mat.position.set(p.x, 1.35, p.z); mat.receiveShadow = true; g.add(mat);
      this.mats.push({ s, x: p.x, z: p.z });
      // a strip of card with the five caps, standing on the shoebox
      const board = new THREE.Mesh(new K.RoundedBoxGeometry(CAP.gap * 5 - 0.5, 4.6, 0.6, 2, 0.25), boardM); board.position.set(p.x, CAP.y + 0.7, TARGET_Z - 0.75); board.castShadow = true; board.receiveShadow = true; g.add(board);
      const row = [];
      for (let k = 0; k < SHOTS; k++) {
        const cap = new THREE.Mesh(capGeo, capM);
        cap.position.set(p.x + (k - 2) * CAP.gap, CAP.y + 0.7, TARGET_Z);
        cap.castShadow = true; g.add(cap);
        row.push({ cap, flip: -1, x: cap.position.x, y: cap.position.y, z: TARGET_Z });
      }
      this.targets.push(row);
    }
  }

  buildCrowd(K, competitors) {
    const spots = [];
    const T = this.tableTop;
    for (let k = 0; k < 6; k++) spots.push({ x: T.x - 44 + k * 17, y: T.y, z: T.z - 6 + (k % 2) * 12, ry: (k % 2) ? 0.3 : -0.3, size: 10 });
    for (let k = 0; k < 5; k++) spots.push({ x: -100 + k * 40, y: 1, z: -HZ - 34 - (k % 2) * 6, ry: 0.2 * (k % 2 ? 1 : -1), size: 12 });
    for (let k = 0; k < 3; k++) spots.push({ x: 196, y: 1, z: -30 + k * 28, ry: -1.3, size: 12 });
    // the crowd: penguins, some in bobble hats
    this.crowd = penguinCrowd(K.group, spots, 33);
    [[110, -112], [-150, 100], [-200, -10], [10, -HZ - 44]].forEach(([x, z], k) => {
      const b = banner(competitors[k % competitors.length].code, 15, { M: K.M, seed: 80 + k });
      b.position.set(x, Math.abs(x) < 199 && Math.abs(z) < 124 ? 1 : 0, z); b.rotation.y = (this.r() - 0.5) * 0.4;   // on the rug, or the floor
      K.group.add(b);
    });
  }

  ambient(dt, tt) {
    this.particles.update(dt);
    this.crowd.update(tt, this.excite);
    this.fire.update(tt); this.pane.update(dt, tt); this.tree.update(tt);
    // caps that were hit tumble off their card
    for (const row of this.targets) for (const t of row) if (t.flip >= 0 && t.flip < 1) { t.flip = Math.min(1, t.flip + dt / 0.55); const u = t.flip; t.cap.rotation.x = -u * 7; t.cap.position.set(t.x, t.y + 9 * u - 26 * u * u, t.z - 9 * u); t.cap.visible = u < 1; }
    // sparks up from the fire, and a little icing-sugar snow over the course
    this.fx = (this.fx || 0) - dt;
    if (this.fx <= 0 && this.ctx.kit.quality.grass > 0.5) {
      this.fx = 0.1;
      this.particles.emit((Math.random() - 0.5) * 360, 70, (Math.random() - 0.5) * 220, { vy: -4, spread: 0.8, up: 0, color: 0xffffff, size: 1.2, life: 14, alpha: 0.75, grav: 0, grow: 1 });
      if (Math.random() < 0.4) this.particles.emit(30 + (Math.random() - 0.5) * 30, 12, -190, { vy: 8, spread: 3, up: 4, color: 0xffa040, size: 0.6, life: 1.4, alpha: 0.9, grav: -2, grow: 0.8 });
    }
  }
  setCaps() { for (const row of this.targets) for (const t of row) { t.flip = -1; t.cap.visible = true; t.cap.rotation.x = 0; t.cap.position.set(t.x, t.y, t.z); } }
  dispose() { for (const s of this.skiers) s.fig.dispose(); }

  // on a stack of bricks inside the loop, the fire and the penguins behind
  ceremonySpot() { return { x: 76, y: 1, z: -14, style: 'bricks', gear: 'ski', yaw: 0.25, pitch: 0.16, width: 52 }; }
}

