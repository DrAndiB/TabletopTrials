// Biathlon: a mass start on one cotton-wool loop round the coffee table, up and over a sofa cushion,
// through a forest of felt fir trees. Three laps. In the stadium the track forks: after laps 1 and 2 you
// turn off to the shooting range, after lap 3 you go straight on to the finish.
// Flats: an easy skating rhythm. The climb: a faster, harder beat (and your heart rate goes up).
// The descent: hold ACTION to tuck (faster, and your heart calms down), but come out of the tuck before
// the curve at the bottom or you tumble into the cotton wool. At the range: LEFT/RIGHT bring the drifting
// sight onto each cap, ACTION shoots; the sight sways more the faster your heart beats. Every miss is a
// penalty loop.
import * as THREE from '../../vendor/three.bundle.js';
import { Figurine, POSES, blendPose, REST } from '../figurine.js';
import { banner } from '../props.js';
import { Rhythm, BotTapper } from '../verbs.js';
import { Particles } from '../fx.js';
import { fitRhythm, winFor, helped, sizeOf, phone } from '../sizes.js';
import { PhoneHint } from './common.js';
import { clamp, damp, rng, makeNoise2D } from '../util.js';
import { paneWindow, nightSky, penguinCrowd, Fireplace } from '../venues.js';

// ---------- the course ----------
// a rounded rectangle round the coffee table; +x along the front (the stadium), clockwise from above
const HX = 150, HZ = 82, CR = 36;
const FIN_X = 40;              // start and finish line, on the front straight
const PIECES = [
  ['flat', 'line', [FIN_X, HZ], [HX - CR, HZ]],
  ['flat', 'arc', [HX - CR, HZ - CR], 0.5 * Math.PI, 0],      // centre, from angle, to angle (x = cos, z = sin)
  ['flat', 'line', [HX, HZ - CR], [HX, -HZ + CR]],
  ['flat', 'arc', [HX - CR, -HZ + CR], 0, -0.5 * Math.PI],
  ['flat', 'line', [HX - CR, -HZ], [40, -HZ]],
  ['climb', 'line', [40, -HZ], [10, -HZ]],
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
const LAP = SEG[SEG.length - 1].s0 + SEG[SEG.length - 1].len;
const STADIUM = SEG[SEG.length - 1];
const PEAK = 16;               // the cushion's height
const LAPS = 3, RANGES = 2, SHOTS = 5;
const RANGE_OFF = 18;          // the range lane, this far into the infield
const TARGET_Z = HZ - 52;      // the shoebox of caps
const PEN = { x: 26, z: 46, r: 9 };          // the penalty loop, in the infield after the range
const PEN_LEN = 2 * Math.PI * PEN.r;
const T_FLAT = 5.5, T_CLIMB = 7.5;
// Phone mode: a thumb on the glass skis hard, lifting it skis easy (the heart calms down); the tuck looks
// after itself. At the range, drag the sight onto the cap and lift to shoot. The laps go by a bit quicker.
const PH_HARD = 0.97, PH_EASY = 0.55, PH_PACE = 1.25, PH_SIGHT = 23;
const V_FLAT = 34, V_CLIMB = 18, V_TUCK = 48, V_UP = 32;
const ORD = ['1st', '2nd', '3rd', '4th'];
const BOT = {
  easy: { cad: 0.84, push: 0.25, tuck: 0.6, stand: 0.82, aimT: [1.5, 0.6], hit: 0.5 },
  normal: { cad: 0.95, push: 0.12, tuck: 0.85, stand: 0.93, aimT: [1.15, 0.4], hit: 0.7 },
  hard: { cad: 1.0, push: 0.05, tuck: 1, stand: 0.98, aimT: [0.9, 0.3], hit: 0.84 },
};

function segAt(s) {
  s = ((s % LAP) + LAP) % LAP;
  let k = 0;
  while (k < SEG.length - 1 && s >= SEG[k + 1].s0) k++;
  return { seg: SEG[k], u: (s - SEG[k].s0) / SEG[k].len, k };
}
// position, direction of travel and height on the loop at distance s; positive off moves into the infield
function trackAt(s, off = 0) {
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
const RANGE_IN = STADIUM.s0 + 20, RANGE_OUT = STADIUM.s0 + STADIUM.len - 24;
function rangeOffset(s) {
  if (s < RANGE_IN || s > RANGE_OUT) return 0;
  const a = clamp((s - RANGE_IN) / 16, 0, 1), b = clamp((RANGE_OUT - s) / 16, 0, 1);
  const k = Math.min(a, b);
  return RANGE_OFF * k * k * (3 - 2 * k);
}

class Biathlon {
  constructor(ctx) {
    this.ctx = ctx;
    this.r = ctx.rand;
    this.phase = 'pre';
    this.t = 0;
    this.cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.9, width: 300 };
    this.skiers = [];
  }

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
    this.buildRange(K, competitors.length);
    this.buildCrowd(K, competitors);
    this.buildBadges(K);
    this.particles = new Particles(K.group, 700);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    const offs = [-6, -2, 2, 6];
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('ski');
      const holder = new THREE.Group();
      holder.rotation.order = 'YXZ';
      holder.add(fig.root);
      fig.root.rotation.y = Math.PI / 2;
      K.group.add(holder);
      const s0 = -6 - (i % 2) * 5;
      this.skiers.push({
        c, fig, holder, i, s: s0, dist: s0, lap: 0, v: 0, off: offs[i], pref: offs[i], hr: 0.35, effort: 0,
        rhythm: fitRhythm(new Rhythm({ target: T_FLAT }), c), little: c.human && helped(c), kid: c.human && helped(c, 1), anim: this.r(), state: 'race', crashT: 0, tuck: false,
        visit: 0, shots: [], visitShots: [], aim: { x: 0, y: 0, t: 0 }, pen: 0, penS: 0, finished: false, time: null, mat: i,
        bot: c.human ? null : { tap: new BotTapper(c.pad, rng(c.seed * 11 + 1)), next: 0 },
        botTuck: this.r(), botStand: this.r(), idle: this.r() * 10, crashes: 0, ph: phone(c) && !helped(c),
      });
    });
    this.pace = this.ctx.phone ? PH_PACE : 1;
    this.buildHud();
    this.placeAll(true);
    this.applyCamera(1);
  }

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
    this.fire = new Fireplace(g, { x: 30, z: -200, w: 110, h: 86, light: 22000 });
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
    const snowM = new THREE.MeshStandardMaterial({ color: 0xfbfbfd, roughness: 1, normalMap: K.TX.toTexture(K.TX.normalFromHeight(fluff, 256, 256, 3), { srgb: false, repeat: [1, 1] }), side: THREE.DoubleSide });
    this.snowM = snowM;
    // the main loop, and the range lane forking off the stadium straight
    this.ribbon(K, snowM, 0, LAP, () => 0, W, Y);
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
    const ramp = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1, bevelSegments: 3 }), snowM);
    ramp.rotation.y = Math.PI; ramp.position.set(0, 0, -HZ + W / 2);
    ramp.castShadow = true; ramp.receiveShadow = true; g.add(ramp);
    const cushion = new THREE.Mesh(new K.RoundedBoxGeometry(26, PEAK - 1, 32, 4, 4), new THREE.MeshPhysicalMaterial({ color: 0xc4655a, roughness: 0.85, sheen: 0.7, sheenColor: 0xffd6c8 }));
    cushion.position.set(1, (PEAK - 1) / 2, -HZ); cushion.castShadow = true; g.add(cushion);
    // cotton-wool balls along the edges, round the penalty loop, and a soft drift at the bottom curve
    const balls = [];
    for (let s = 0; s < LAP; s += 4.2) for (const side of [-1, 1]) {
      if (side > 0 && s > RANGE_IN && s < RANGE_OUT) continue;
      const p = trackAt(s + this.r(), side * (W / 2 + 0.8));
      balls.push({ x: p.x, y: Y + p.y + 0.6, z: p.z, s: 1.2 + this.r() * 1.3, sy: 0.75 });
    }
    for (let s = RANGE_IN; s < RANGE_OUT; s += 4.2) { const p = trackAt(s, rangeOffset(s) + 8); if (rangeOffset(s) > 12) balls.push({ x: p.x, y: Y + 0.6, z: p.z, s: 1.1 + this.r(), sy: 0.75 }); }
    for (let k = 0; k < 30; k++) { const a = (k / 30) * Math.PI * 2; for (const rr of [PEN.r - 4, PEN.r + 4]) balls.push({ x: PEN.x + Math.cos(a) * rr, y: 1.6, z: PEN.z + Math.sin(a) * rr, s: 1.1 + this.r(), sy: 0.75 }); }
    for (let k = 0; k < 16; k++) balls.push({ x: -HX - 14 + this.r() * 10, y: 2, z: -HZ - 14 + this.r() * 12, s: 3 + this.r() * 3, sy: 0.8 });
    K.instances(new THREE.IcosahedronGeometry(1, 2), K.felt(0xfbfbfd, { sheenColor: 0xffffff }), balls);
    const pen = new THREE.Mesh(new THREE.RingGeometry(PEN.r - 4, PEN.r + 4, 40).rotateX(-Math.PI / 2), snowM);
    pen.position.set(PEN.x, 1.2, PEN.z); pen.receiveShadow = true; g.add(pen);
    // start and finish line in red tape, with a finish arch of drinking straws and a paper banner
    const p0 = trackAt(0);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(1.6, W).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe23b2e, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
    line.position.set(p0.x, Y + 0.3, p0.z); g.add(line);
    const straw = new THREE.CylinderGeometry(0.5, 0.5, 22, 8), strawM = K.std({ color: 0xf08aa3, roughness: 0.5 });
    for (const dz of [-W / 2 - 2, W / 2 + 2]) { const m = new THREE.Mesh(straw, strawM); m.position.set(FIN_X, 11, HZ + dz); m.castShadow = true; g.add(m); }
    const bc = K.TX.makeCanvas(512, 96), b = bc.getContext('2d');
    b.fillStyle = '#fffdf6'; b.fillRect(0, 0, 512, 96);
    for (let k = 0; k < 16; k++) { b.fillStyle = k % 2 ? '#1f1a17' : '#fffdf6'; b.fillRect(k * 32, 0, 32, 14); b.fillStyle = k % 2 ? '#fffdf6' : '#1f1a17'; b.fillRect(k * 32, 82, 32, 14); }
    b.fillStyle = '#e23b2e'; b.font = '54px "Lilita One", Impact, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('FINISH', 256, 50);
    const banner2 = new THREE.Mesh(new THREE.PlaneGeometry(W + 4, 4.2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(bc, { wrap: false }), roughness: 0.9, side: THREE.DoubleSide }));
    banner2.position.set(FIN_X, 20, HZ); banner2.rotation.y = Math.PI / 2; banner2.castShadow = true; g.add(banner2);
    // signs: an arrow to the range at the fork, and a 'stand up!' sign before the bottom curve
    const sign = (draw, x, z, ry) => {
      const sc = K.TX.makeCanvas(128, 96), c = sc.getContext('2d');
      c.fillStyle = '#c69a62'; c.fillRect(0, 0, 128, 96); draw(c);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(sc, { wrap: false }), roughness: 0.9, side: THREE.DoubleSide }));
      m.position.set(x, 12, z); m.rotation.y = ry; m.castShadow = true; g.add(m);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 8, 6), K.std({ color: 0xe9d3a8 })); st.position.set(x, 4, z); g.add(st);
    };
    sign((c) => { c.fillStyle = '#1f1a17'; c.font = '30px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.fillText('RANGE', 64, 40); c.fillText('↘', 64, 80); }, -HX + CR + 6, HZ + 16, 0.2);
    sign((c) => { c.fillStyle = '#e23b2e'; c.font = '28px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.fillText('STAND', 64, 42); c.fillText('UP!', 64, 78); }, -94, -HZ - 16, 0.1);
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

  buildRange(K, n) {
    const g = K.group;
    // shooting mats on the range lane, and a shoebox with five caps per lane facing them
    this.mats = [];
    const matM = new THREE.MeshStandardMaterial({ color: 0x2fae5a, roughness: 0.9 });
    const card = K.std({ color: 0xc69a62, roughness: 0.9 });
    const x0 = trackAt(RANGE_IN + 26).x, x1 = trackAt(RANGE_OUT - 26).x;
    const box = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) + 30, 10, 16), [card, card, K.std({ color: 0xd8b07c, roughness: 0.9 }), card, card, card]);
    box.position.set((x0 + x1) / 2, 5, TARGET_Z); box.castShadow = true; box.receiveShadow = true; g.add(box);
    const capGeo = new THREE.CylinderGeometry(1.5, 1.6, 0.55, 24);
    const capM = [new THREE.MeshPhysicalMaterial({ color: 0xb9bcc2, roughness: 0.3, metalness: 0.6 }), new THREE.MeshPhysicalMaterial({ color: 0x1f1a17, roughness: 0.35, clearcoat: 0.5 }), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })];
    this.targets = [];
    for (let i = 0; i < n; i++) {
      const s = RANGE_IN + 26 + i * ((RANGE_OUT - 26) - (RANGE_IN + 26)) / Math.max(1, n - 1);
      const p = trackAt(s, RANGE_OFF);
      const mat = new THREE.Mesh(new THREE.PlaneGeometry(8, 9).rotateX(-Math.PI / 2), matM);
      mat.position.set(p.x, 1.25, p.z); mat.receiveShadow = true; g.add(mat);
      this.mats.push({ s, x: p.x, z: p.z });
      const row = [];
      for (let k = 0; k < SHOTS; k++) {
        const cap = new THREE.Mesh(capGeo, capM);
        cap.position.set(p.x + (k - 2) * 3.4, 10.3, TARGET_Z);
        cap.castShadow = true; g.add(cap);
        row.push({ cap, flip: -1 });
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
      const b = banner(competitors[k % competitors.length].code, 15, { seed: 80 + k });
      b.position.set(x, Math.abs(x) < 199 && Math.abs(z) < 124 ? 1 : 0, z); b.rotation.y = (this.r() - 0.5) * 0.4;   // on the rug, or the floor
      K.group.add(b);
    });
  }

  // little picture badges that float over a human skier: tuck now, stand up, push uphill
  buildBadges(K) {
    const draw = (bg, fn) => {
      const c = K.TX.makeCanvas(128), g = c.getContext('2d');
      g.fillStyle = bg; g.strokeStyle = '#1f1a17'; g.lineWidth = 7;
      g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#1f1a17'; g.fillStyle = '#1f1a17'; g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round';
      fn(g);
      return K.TX.toTexture(c, { wrap: false });
    };
    const stick = (g, pts, head) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); g.beginPath(); g.arc(...head, 9, 0, Math.PI * 2); g.fill(); };
    this.badgeTex = {
      tuck: draw('#7be495', (g) => { stick(g, [[34, 92], [58, 78], [46, 66], [72, 58], [84, 64]], [88, 52]); g.beginPath(); g.moveTo(24, 98); g.lineTo(104, 98); g.stroke(); }),
      stand: draw('#ff8a65', (g) => { stick(g, [[50, 100], [62, 76], [74, 100]], [64, 34]); g.beginPath(); g.moveTo(64, 46); g.lineTo(64, 78); g.moveTo(44, 56); g.lineTo(84, 56); g.stroke(); }),
      climb: draw('#ffc93c', (g) => { g.beginPath(); g.moveTo(22, 100); g.lineTo(100, 40); g.stroke(); g.font = '46px "Lilita One", Impact, sans-serif'; g.textAlign = 'center'; g.fillText('+', 46, 60); g.fillText('+', 82, 96); }),
    };
    this.badges = new Map();
    const mat = () => new THREE.SpriteMaterial({ map: this.badgeTex.tuck, transparent: true, depthWrite: false, depthTest: false });
    for (const c of this.ctx.competitors) if (c.human) {
      const sp = new THREE.Sprite(mat());
      sp.scale.set(7, 7, 1); sp.visible = false; sp.renderOrder = 6;
      K.group.add(sp);
      this.badges.set(c.index ?? this.ctx.competitors.indexOf(c), sp);
    }
  }















  placeSkier(sk, dt) {
    let p, head;
    if (sk.state === 'pen') {
      const a = sk.penS / PEN.r;
      p = { x: PEN.x + Math.cos(a) * PEN.r, z: PEN.z + Math.sin(a) * PEN.r, y: 0, slope: 0 };
      head = Math.atan2(-Math.cos(a), -Math.sin(a));
    } else {
      p = trackAt(sk.s, sk.off);
      head = Math.atan2(-p.dz, p.dx);
    }
    const H = sk.holder;
    const ty = 1.3 + p.y;
    if (sk.blend > 0 && dt < 1) {
      H.position.x = damp(H.position.x, p.x, 8, dt); H.position.z = damp(H.position.z, p.z, 8, dt); H.position.y = damp(H.position.y, ty, 8, dt);
    } else H.position.set(p.x, ty, p.z);
    if (sk.state === 'shoot') head = Math.atan2(1, 0);   // facing the shoebox (-z)
    let dh = head - H.rotation.y;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    H.rotation.y = dt >= 1 ? head : H.rotation.y + dh * (1 - Math.exp(-10 * dt));
    H.rotation.z = Math.atan(p.slope || 0);
  }

  frame(dt, paused) {
    const ctx = this.ctx, tt = ctx.time();
    if (!paused) this.particles.update(dt);
    for (const sk of this.skiers) {
      if (!paused) this.placeSkier(sk, dt);
      const fig = sk.fig;
      fig.ground = true;
      let pose;
      const kind = sk.state === 'pen' ? 'flat' : trackAt(sk.s).kind;
      if (this.phase === 'pre' || this.phase === 'attract' || this.phase === 'countdown') pose = this.phase === 'countdown' ? { ...POSES.tuck(0), lean: 0.6, y: -0.6 } : POSES.stand(tt + sk.idle);
      else if (sk.finished && sk.v < 3) pose = sk.place === 0 ? POSES.cheer(tt) : POSES.wave(tt + sk.idle);
      else if (sk.state === 'crash') pose = POSES.heap();
      else if (sk.state === 'shoot') pose = { ...REST, lean: 0.15, head: 0.1, shL: 1.45, shR: 1.35, abL: 0.05, elL: 0.25, elR: 0.7, hipL: 0.15, kneeL: 0.2, hipR: -0.1 };
      else if (sk.tuck || (kind === 'descent' && !sk.c.human)) pose = POSES.tuck(0);
      else if (kind === 'descent') pose = blendPose(POSES.tuck(0), POSES.stand(tt), 0.6);
      else {
        if (!paused) sk.anim = (sk.anim + Math.max(sk.rhythm.cadence(tt), sk.v / 8) * 0.5 * dt) % 1;
        const run = POSES.run(sk.anim, clamp(sk.v / V_FLAT, 0.3, 1));
        const sw = Math.sin(sk.anim * Math.PI * 2);
        // skating: legs push out to the sides; uphill bent over and working hard
        pose = { ...run, lean: kind === 'climb' ? 0.8 : 0.45, spL: 0.25 + 0.2 * Math.max(0, sw), spR: 0.25 + 0.2 * Math.max(0, -sw), hipL: run.hipL * 0.6, hipR: run.hipR * 0.6, vee: 0.25 };
        if (kind === 'curve') pose = blendPose(pose, { ...pose, roll: -0.5 }, 0.8);
      }
      fig.setPose(pose);
      if (!paused && sk.v > 20 && Math.random() < 0.3) { const hp = sk.holder.position; this.particles.emit(hp.x, hp.y - 0.8, hp.z, { vx: 0, spread: 2, up: 1.5, color: 0xffffff, size: 0.8, life: 0.45, alpha: 0.45, grav: 4, n: 1 }); }
      // the picture badge over a human skier
      const badge = this.badges.get(sk.i);
      if (badge) {
        let tex = null;
        if (this.phase === 'race' && (sk.state === 'race' || sk.state === 'pen')) {
          if (kind === 'descent' && !sk.little) tex = this.badgeTex.tuck;
          else if (kind === 'runout' && sk.tuck) tex = this.badgeTex.stand;
          else if (kind === 'climb' || (kind === 'flat' && this.distTo(sk, 'climb') < 30)) tex = this.badgeTex.climb;
        }
        badge.visible = !!tex;
        if (tex) {
          if (badge.material.map !== tex) { badge.material.map = tex; badge.material.needsUpdate = true; }
          const hp = sk.holder.position;
          badge.position.set(hp.x, hp.y + 13, hp.z);
          const pulse = tex === this.badgeTex.stand ? 1 + 0.18 * Math.sin(tt * 18) : 1;
          badge.scale.set(7 * pulse, 7 * pulse, 1);
        }
      }
    }
    // hit caps flip over with a little hop
    if (!paused) for (const row of this.targets) for (const t of row) if (t.flip >= 0 && t.flip < 1) { t.flip = Math.min(1, t.flip + dt / 0.3); t.cap.rotation.x = Math.PI * t.flip; t.cap.position.y = 10.3 + Math.sin(Math.PI * t.flip) * 2.5; }
    this.crowd.update(tt, this.phase === 'race' ? 0.5 : this.phase === 'done' ? 0.6 : 0.15);
    if (!paused) {
      this.fire.update(tt); this.pane.update(dt, tt);
      // sparks up from the fire, and a little icing-sugar snow over the course
      this.fx = (this.fx || 0) - dt;
      if (this.fx <= 0 && this.ctx.kit.quality.grass > 0.5) {
        this.fx = 0.1;
        this.particles.emit((Math.random() - 0.5) * 360, 70, (Math.random() - 0.5) * 220, { vy: -4, spread: 0.8, up: 0, color: 0xffffff, size: 1.2, life: 14, alpha: 0.75, grav: 0, grow: 1 });
        if (Math.random() < 0.4) this.particles.emit(30 + (Math.random() - 0.5) * 30, 12, -190, { vy: 8, spread: 3, up: 4, color: 0xffa040, size: 0.6, life: 1.4, alpha: 0.9, grav: -2, grow: 0.8 });
      }
    }
    this.updateHud();
    this.applyCamera(dt);
  }




  // on a stack of bricks in front of the penguins, the fire behind
  ceremonySpot() { return { x: 40, y: 0, z: -100, style: 'bricks', gear: 'ski', yaw: 0.1, pitch: 0.2, width: 60 }; }

}
