// The living room on a winter evening: a cotton-wool ski track round the coffee table, up and over a sofa cushion and
// through a forest of felt fir trees, a shoebox of bottle caps to shoot at, and the fire burning.
import * as THREE from '../../vendor/three.bundle.js';
import { penguinCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { Particles } from '../fx.js';
import { clamp, makeNoise2D } from '../util.js';
import { S, rugGeometry } from '../dressing.js';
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
export const RANGES = 2;              // a stop at the range at the end of each of the first laps, then one lap to the finish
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
// on the track: distance s from the start of the first lap, the skier's lane, and the mat they stop at; straight past
// the range in the last lap
export function skiAt(s, lane, mat) {
  const at = (d) => {
    const u = ((d % LAP) + LAP) % LAP, on = d < RANGES * LAP ? 1 : 0, k = (on * rangeOffset(u)) / RANGE_OFF, m = on * clamp(1 - Math.abs(u - mat) / 14, 0, 1), off = lane * (1 - 0.8 * k) + 12.5 * k;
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
      const gun = K.M.place('gear/corkgun', 0, 0, 0, { parent: holder });
      const sk = { c, i, me: c.human, fig, holder, gun, lane: ORDER[i], mat: matAt(i), idle: this.r() * 10, anim: this.r() };
      this.skiers.push(sk);
      this.stand(sk);
    });
    this.me = this.skiers.find((k) => k.me);
    closeRoom(K, [{ x: 0, z: 290, ry: Math.PI, w: 1000 }, { x: -340, z: 0, ry: Math.PI / 2, w: 700 }, { x: 340, z: 0, ry: -Math.PI / 2, w: 700 }], { h: 300, paper: this.paper, trim: 0xf2efe8, skirt: 10 });
    this.furnish(K);
  }
  // the rest of the living room: a sofa, a bookcase, the Christmas tree
  furnish(K) {
    const g = K.group, M = K.M;
    M.place('living/sofa', -40, 0, 246, { ry: Math.PI, color: 0x2f7f86 }); K.contact(-40, 246, 128, 42, 0.45);
    M.many('living/cushion40', [[-128, 0xe0ab3c], [-86, 0xefe2cc], [52, 0xc4655a]].map(([x, color], k) => ({ x, y: 62, z: 257, rx: -1.2, ry: (k - 1) * 0.2, rz: (k - 1) * 0.1, s: 0.92, color })));
    // the bookcase along the left wall
    const wood = { color: 0x8a5c38, rough: 0.5 }, parts = [{ geo: new THREE.BoxGeometry(1, 184, 240), pos: [-338, 94, 60], color: 0x6b452a, rough: 0.8, code: S.woodUp }], rows = [];
    for (const z of [-62, 60, 182]) parts.push({ geo: M.box(32, 192, 4, 0.6), pos: [-322, 96, z], ...wood, code: S.woodUp }); for (let k = 0; k < 5; k++) parts.push({ geo: M.box(32, 4, 246, 0.6), pos: [-322, 4 + k * 46, 60], ...wood, code: S.wood });
    M.build(parts);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const zc = 60 + s * 61, cutOff = (k + (s > 0 ? 1 : 0)) % 3 === 0 ? 34 : 0; rows.push(...M.bookRow({ x0: -321 - 57 + cutOff, x1: -321 + 57, y: 6 + k * 46, z: zc, ry: Math.PI / 2, hmin: 24, hmax: 36, tmin: 3, tmax: 7, d: 23, seed: 20 + k * 2 + (s > 0), gaps: 0.05 })); }
    M.many('gear/bookup', rows, { cast: 'box' });
    this.tree = new ChristmasTree(K.M, g, { x: 268, z: -138, h: 170, seed: 6 });
    for (const z of [-20, 130]) M.curtains({ x: 333, z, ry: -Math.PI / 2, top: 182, bottom: 12, gap: 54, color: 0xe6d3ae });
    for (const z of [-20, 130]) paneWindow(g, { x: 339, y: 120, z, w: 90, h: 100, ry: -Math.PI / 2, sky: nightSky(5 + z), frame: 0xf2efe8, depth: 3.4 });
  }
  // lined up behind the start
  startS(sk) { return LINE - 9 - (sk.i % 2) * 9; }
  stand(sk) { this.put(sk, trackAt(this.startS(sk), sk.lane)); }
  // a skier at a point of the way: on the snow, along the slope, facing where it goes
  put(sk, p, ry = null) {
    sk.holder.position.set(p.x, 1.42 + (p.y || 0), p.z);
    sk.holder.rotation.set(0, ry ?? Math.atan2(-p.dz, p.dx), Math.atan(p.slope || 0));
  }
  // the gun at the shoulder, or slung over the back
  sling(sk, aim) { const g = sk.gun; if (aim) { g.position.set(1.6, 6.15, 0.55); g.rotation.set(0, 0, 0.08); } else { g.position.set(-1.35, 5.2, 0); g.rotation.set(0, Math.PI / 2, 0.75); } }

  buildRoom(K) {
    const g = K.group;
    const M = K.M;
    M.boards({ x0: -340, x1: 340, z0: -200, z1: 290, w: 11, len: 170, colors: [0x8f6646, 0x83593a, 0x9c7250, 0x785034, 0x956a48], seed: 35 });
    // a pale blue rug under the whole course, with a border and tassels
    const wool = { code: S.fur, rough: 1 };
    M.build([{ geo: rugGeometry(400, 250, 0.667, 4), color: 0x86a9c6, ...wool }, { geo: M.box(386, 0.2, 236, 0.08), pos: [0, 0.94, 0], color: 0xf0ece0, ...wool }, { geo: M.box(378, 0.2, 228, 0.08), pos: [0, 0.96, 0], color: 0xa9c4da, ...wool },
      ...[-1, 1].flatMap((s) => Array.from({ length: 62 }, (_, k) => ({ geo: M.box(6, 0.5, 1.5, 0.2), color: 0xf0ece0, pos: [s * 203, 0.35, -122 + k * 4], rot: [0, Math.sin(k * 5) * 0.2, 0], ...wool })))], { cast: false });
    // a deep red wall, the fireplace in the middle of it, a window on the snowy night
    const red = { bg: '#8a3a32', ink: '#984a40', dot: '#d1a05c' }; this.paper = K.TX.toTexture(M.leafPaper(red));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(680, 300), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(M.leafPaper(red), { repeat: [680 / 62, 300 / 62] }), roughness: 0.95 }));
    wall.position.set(0, 150, -200); wall.receiveShadow = true; g.add(wall);
    M.skirting({ x0: -340, x1: -34, z: -200, h: 10, color: 0xf2efe8 }); M.skirting({ x0: 94, x1: 340, z: -200, h: 10, color: 0xf2efe8 });
    M.curtains({ x: -170, z: -193, top: 166, bottom: 12, gap: 56, color: 0xe6d3ae });
    M.picture({ x: 30, y: 134, z: -200, w: 74, h: 46, color: 0xc9a04c, bar: 3, draw: (c, w2, h2) => { const s = c.createLinearGradient(0, 0, 0, h2); s.addColorStop(0, '#27406e'); s.addColorStop(0.7, '#e9a778'); c.fillStyle = s; c.fillRect(0, 0, w2, h2); [['#6f86ae', 0.5, 0.13, 6], ['#b9cbe2', 0.66, 0.08, 5], ['#f6f9fd', 0.8, 0.05, 7]].forEach(([col, y0, a, f], k) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h2); for (let x = 0; x <= w2; x += 6) c.lineTo(x, h2 * (y0 + a * Math.sin(x / w2 * f + k * 2))); c.lineTo(w2, h2); c.fill(); }); c.fillStyle = '#1f4a3c'; for (let k = 0; k < 9; k++) { const x = w2 * (0.06 + k * 0.11), y = h2 * (0.84 + 0.05 * Math.sin(k * 3)), q = h2 * 0.08; c.beginPath(); c.moveTo(x, y - q * 2.4); c.lineTo(x + q, y); c.lineTo(x - q, y); c.fill(); } } });
    this.fire = new Fireplace(K.M, g, { x: 30, z: -200, w: 110, h: 86, light: 22000 });
    this.pane = paneWindow(g, { x: -170, y: 110, z: -199.6, w: 90, h: 80, sky: nightSky(21), frame: 0xf2efe8, snow: K.quality.grass > 0.5 ? 60 : 0, depth: 3.4 });
    // the coffee table in the middle, plush fans on top
    M.place('living/coffeetable', -20, 1, -18);
    K.contact(-20, -18, 60, 24, 0.4);
    this.tableTop = { x: -20, y: 23.1, z: -18 };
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
    K.M.many('living/cushion40', [{ x: 1, y: 1 + (PEAK - 1) / 2, z: -HZ, sx: 0.66, sy: (PEAK - 1.5) / 13.4, sz: 0.82, color: 0xc4655a }]);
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
    K.M.many('gear/cottonball', balls.map((o, k) => ({ ...o, ry: k * 1.3, s: o.s * 1.06, sy: o.s * o.sy * 1.2 })), { cast: false });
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
    const spots = [[-185, -60], [-178, 20], [-190, 70], [-120, -118], [-40, -122], [70, -120], [140, -118], [188, -40], [190, 40], [175, 110], [100, 118], [-90, 118], [-160, 112], [80, -44], [120, -20], [-110, 10]];
    K.M.many('gear/fir', spots.map(([x, z]) => ({ x, y: Math.abs(x) < 199 && Math.abs(z) < 124 ? 1 : 0, z, ry: this.r() * 6, s: 0.8 + this.r() * 0.5 })));
  }

  buildRange(K) {
    const g = K.group;
    // shooting mats on the range lane, and a shoebox with five caps per lane facing them
    this.mats = [];
    const M = K.M, card = { code: S.card, rough: 0.9 };
    const x0 = trackAt(RANGE_IN + 26).x, x1 = trackAt(RANGE_OUT - 26).x;
    const BL = Math.abs(x1 - x0) + 26;
    M.build([{ geo: M.box(BL - 1, 6.4, 15.2, 0.3), pos: [0, 4.2, 0], color: 0xb98a52, ...card }, { geo: M.box(BL, 3, 16.2, 0.35), pos: [0, 7.7, 0], color: 0xd2a86e, ...card }], { x: (x0 + x1) / 2, z: TARGET_Z - 6 });
    this.targets = [];
    for (let i = 0; i < 4; i++) {
      const s = matAt(i), p = trackAt(s, 21);
      const mat = M.dress(new THREE.PlaneGeometry(8, 9, 1, 1).rotateX(-Math.PI / 2), { color: 0x2f9e58, rough: 1, code: S.fur });
      mat.castShadow = false; mat.position.set(p.x, 1.315, p.z); g.add(mat);
      this.mats.push({ s, x: p.x, z: p.z });
      // a strip of card with the five caps, standing on the shoebox
      M.build([{ geo: M.box(CAP.gap * 5 - 0.5, 4.6, 0.6, 0.2), color: 0xf3e3c2, ...card }], { x: p.x, y: CAP.y + 0.7, z: TARGET_Z - 0.75 });
      const row = [];
      for (let k = 0; k < SHOTS; k++) {
        const cap = new THREE.Group(); M.place('gear/cap', 0, 0, -0.3, { parent: cap, rx: Math.PI / 2, scale: 1.04, color: 0x1c1917 });
        cap.position.set(p.x + (k - 2) * CAP.gap, CAP.y + 0.7, TARGET_Z);
        g.add(cap);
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

