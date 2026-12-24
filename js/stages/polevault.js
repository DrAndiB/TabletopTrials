// The playroom on a bright morning: foam puzzle tiles, a rainbow on the wall, a wooden train on its circle, and a
// skewer for a bar between two rulers over a pillow.
import * as THREE from '../../vendor/three.bundle.js';
import { crowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { Particles } from '../fx.js';
import { clamp, makeNoise2D, TAU } from '../util.js';
import { Play, closeRoom } from '../play.js';
import { bakeStatic, daySky } from '../venues.js';
import { S } from '../dressing.js';

export const U = 4.75;                 // units per metre (a figurine is a 1.75 m vaulter)
export const BOX_X = -2;               // where the straw plants
export const BAR_X = 5;                // the bar, between the two rulers
export const RUN_X = -50;
export const ZONE = [-30, -17, -11.5];   // the plant tape: green from the first, gold from the second, too late after the last
export const VMAX = 34;
const PL = 23;                  // the straw
export const PUSH_U = 0.7;      // the moment in the swing (0..1) when the straw stands upright
export const G = 34;
const SEGS = 16;
export class PlayroomStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // the playroom on a bright, cool morning
    R.setLighting({
      sunDir: [-0.4, 1, 0.55], sunColor: 0xfff4e4, sunIntensity: 2.2,
      hemiSky: 0xeef6ff, hemiGround: 0x8a7a6a, hemiIntensity: 0.68,
      envIntensity: 0.6, exposure: 1.0, background: 0x2a2019, shadowRadius: 4,
    });
    this.vaulters = []; this.v3 = new THREE.Vector3(); this.va = {};
    this.noise = makeNoise2D(41);
    this.buildRoom(K);
    this.buildPit(K);
    this.particles = new Particles(K.group, 400);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    const strawM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6 });
    const segGeo = new THREE.CylinderGeometry(0.42, 0.42, PL / SEGS + 0.02, 10).translate(0, PL / SEGS / 2, 0);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('sprint');
      K.group.add(fig.root);
      // the straw: a chain of segments in stripes of white and the team colour
      const straw = new THREE.Group();
      let parent = straw;
      const segs = [];
      for (let k = 0; k < SEGS; k++) {
        const col = new THREE.Color(k % 2 ? 0xffffff : c.paint.shirt);
        const g = segGeo.clone();
        const n = g.attributes.position.count, cols = new Float32Array(n * 3);
        for (let j = 0; j < n; j++) { cols[j * 3] = col.r; cols[j * 3 + 1] = col.g; cols[j * 3 + 2] = col.b; }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        const m = new THREE.Mesh(g, strawM);
        m.castShadow = true;
        if (k > 0) m.position.y = PL / SEGS;
        parent.add(m); segs.push(m); parent = m;
      }
      K.group.add(straw);
      this.vaulters.push({ c, i, fig, straw, segs, me: c.human, idle: this.r() * 10 });
    });
    this.me = this.vaulters.find((v) => v.me);
    // the others watch from beside the runway, each with a straw
    this.vaulters.filter((v) => !v.me).forEach((v, k) => { v.home = [-34 - k * 11, -14 - (k % 2) * 4]; v.fig.root.position.set(v.home[0], 0, v.home[1]); v.fig.root.rotation.y = 0.6; });
    closeRoom(K, [{ x: 330, z: 40, ry: -Math.PI / 2, w: 400, window: [110, 84, 110], view: daySky(5) }, { x: -260, z: 40, ry: Math.PI / 2, w: 400 }], { h: 260, paper: this.paper });
  }

  buildRoom(K) {
    const g = new THREE.Group();
    K.group.add(g);
    // a floor of foam puzzle tiles, and a sunny wall with a painted rainbow and bunting
    const M = K.M;
    this.puzzleFloor(K, { x0: -262, x1: 332, z0: -110, z1: 170, a: 44 });
    M.skirting({ x0: -260, x1: 330, z: -110 });
    const wc = K.TX.makeCanvas(256), w = wc.getContext('2d');
    w.fillStyle = '#fbf3df'; w.fillRect(0, 0, 256, 256);
    for (let y = 0; y <= 256; y += 32) for (let x = (y / 32) % 2 ? 32 : 0; x <= 256; x += 64) { w.fillStyle = ['rgba(236,150,110,0.5)', 'rgba(110,180,190,0.5)', 'rgba(240,196,90,0.6)'][((x + y * 3) / 32 | 0) % 8 % 3]; w.beginPath(); w.arc(x, y, 6.5, 0, TAU); w.fill(); }
    this.paper = K.TX.toTexture(wc, { repeat: [2, 2] });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(800, 260), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(wc, { repeat: [26, 8] }), roughness: 0.95 }));
    wall.position.set(-20, 130, -110); wall.receiveShadow = true; g.add(wall);
    const rc = K.TX.makeCanvas(512, 256), r2 = rc.getContext('2d');
    ['#e8695f', '#f2a64a', '#f5d26b', '#86d0a0', '#7fb2ea', '#a58ad8'].forEach((col, k) => { r2.strokeStyle = col; r2.lineWidth = 26; r2.beginPath(); r2.arc(256, 256, 230 - k * 26, Math.PI, 0); r2.stroke(); });
    r2.fillStyle = '#ffffff'; for (const cx of [70, 442]) for (let k = 0; k < 4; k++) { r2.beginPath(); r2.arc(cx + (k - 1.5) * 22, 236 - (k % 2) * 10, 24, 0, TAU); r2.fill(); }
    const rainbow = new THREE.Mesh(new THREE.PlaneGeometry(150, 75), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(rc, { wrap: false }), transparent: true, roughness: 0.95 }));
    rainbow.position.set(30, 118, -109.6); g.add(rainbow);
    const flags = [], fcol = [0xe8695f, 0xf5d26b, 0x7fb2ea, 0x86d0a0, 0xa58ad8, 0xf2a64a];
    for (let x = -200, k = 0; x <= 160; x += 7, k++) { const u = ((x + 200) % 120) / 120; flags.push({ x, y: 175 - Math.sin(u * Math.PI) * 14, z: -108, s: 1, color: fcol[k % fcol.length] }); }
    const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.6, 0, 0), new THREE.Vector3(2.6, 0, 0), new THREE.Vector3(0, -6, 0)]); tri.computeVertexNormals();
    K.instances(tri, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flags, { colors: true, cast: false });
    // the runway in masking tape, the plant tape, metre marks
    const Y = 0.05;
    const tapeM = new THREE.MeshStandardMaterial({ color: 0xe8d9a8, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const z of [-5, 5]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(BOX_X - RUN_X + 10, 1.3).rotateX(-Math.PI / 2), tapeM); m.position.set((RUN_X + BOX_X) / 2 - 5, Y, z); m.receiveShadow = true; g.add(m); }
    const zc = K.TX.makeCanvas(256, 128), z2 = zc.getContext('2d'), gx = ((ZONE[1] - ZONE[0]) / (ZONE[2] - ZONE[0])) * 256;
    z2.fillStyle = '#35b566'; z2.fillRect(0, 0, gx, 128); z2.fillStyle = '#ffc21a'; z2.fillRect(gx, 0, 256 - gx, 128);
    z2.fillStyle = 'rgba(255,255,255,0.4)'; for (let k = 0; k < 128; k += 32) z2.fillRect(gx, k, 256 - gx, 12);
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(ZONE[2] - ZONE[0], 9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(zc, { wrap: false }), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3 }));
    zone.position.set((ZONE[0] + ZONE[2]) / 2, Y + 0.01, 0); g.add(zone);
    // a cube shelf with fabric bins, a play tent, the toy box, a rocking horse, and a train going round
    const white = { color: 0xf7f2e8, rough: 0.5 }, X = -150, Z = -95;
    M.build([...[1.2, 31.2, 61.2].map((y) => ({ geo: M.box(66, 2.4, 27, 0.5), pos: [0, y, 0], ...white })), ...[-31.8, 0, 31.8].map((x) => ({ geo: M.box(2.4, 60, 26, 0.4), pos: [x, 31.2, 0], ...white })), { geo: new THREE.BoxGeometry(64, 60, 0.8), pos: [0, 31, -12.8], color: 0xd9cfbd, rough: 0.8 }], { x: X, z: Z });
    K.contact(X, Z, 34, 14, 0.4);
    // fabric bins in two of the cubbies, treasures in the others and on top
    const bin = (x, y, color) => [{ geo: M.box(27, 22, 23, 2.2), pos: [x, y + 11, 0.6], color, rough: 0.95, code: S.wool }, { geo: M.box(27.8, 3.4, 23.8, 1.4), pos: [x, y + 20.4, 0.6], color, rough: 0.95, code: S.wool }, { geo: M.box(9, 1.6, 1, 0.4), pos: [x, y + 15, 12.6], color: 0xb98a5c, rough: 0.7, code: S.leather }];
    M.build([...bin(-15.9, 2.4, 0xe8695f), ...bin(15.9, 32.4, 0x6fa8dc)], { x: X, z: Z });
    M.place('toys/jackbox', X + 10, 2.4, Z, { ry: 0.3 }); M.place('toys/spintop', X + 23, 2.4, Z + 3, { scale: 0.8 }); M.place('toys/drum', X - 16, 32.4, Z + 1, { ry: 0.5 });
    M.place('toys/longneck', X - 8, 62.4, Z, { ry: 0.2 }); M.place('toys/globe', X + 23, 62.4, Z, { ry: -0.4, scale: 0.9 });
    // a play tent, the toy chest, a rocking horse, a castle of blocks
    M.place('home/tent', 164, 0, -73, { ry: 0.1 }); K.contact(164, -73, 36, 36, 0.35);
    M.place('toys/chest', -82, 0, -92); K.contact(-82, -92, 34, 16, 0.45);
    M.place('toys/teddy', 212, 0.6, -86, { ry: -0.4 }); K.contact(212, -86, 15, 13, 0.4);
    M.place('living/stripeball', 118, 11.2, -52, { ry: 0.4, scale: 0.9 }); K.contact(118, -52, 9, 9, 0.45);
    M.place('toys/dollhouse', 262, 0, -86, { ry: -0.3 }); K.contact(262, -86, 24, 21, 0.4);
    const horse = new THREE.Group(); horse.position.set(82, 0, -84); horse.rotation.y = -0.4; horse.userData.live = true; g.add(horse);
    M.place('toys/horse', 0, -1.4, 0, { parent: horse, scale: 1.45 }); K.contact(82, -84, 28, 11, 0.4);
    this.horse = horse;
    // a wooden train on a circle of track
    const T0 = { x: -10, z: -82, r: 20 }, r = T0.r;
    M.build([{ geo: K.lathe([[r - 2.9, 0], [r - 2.9, 0.8], [r - 2.7, 1], [r - 1.9, 1], [r - 1.9, 0.62], [r - 1.1, 0.62], [r - 1.1, 1], [r + 1.1, 1], [r + 1.1, 0.62], [r + 1.9, 0.62], [r + 1.9, 1], [r + 2.7, 1], [r + 2.9, 0.8], [r + 2.9, 0]], 72), color: 0xd9b07c, rough: 0.6, code: S.wood },
      ...Array.from({ length: 8 }, (_, k) => ({ geo: M.box(0.16, 0.5, 5.9, 0.02), pos: [Math.cos((k * TAU) / 8) * r, 0.78, Math.sin((k * TAU) / 8) * r], rot: [0, -(k * TAU) / 8 + Math.PI / 2 + 0.0, 0], color: 0x7a5232, rough: 0.9 }))], { x: T0.x, z: T0.z, cast: false });
    M.place('gear/fir', T0.x - 1, 0, T0.z - 2, { scale: 0.42 }); M.many('toys/tree1', [{ x: T0.x + 6, z: T0.z + 4 }, { x: T0.x - 7, z: T0.z + 5, s: 0.85 }]);
    this.train = { T0, cars: [] };
    for (const path of ['toys/loco', 'toys/coach', 'toys/coach', 'toys/coach']) { const m = new THREE.Group(); m.userData.live = true; g.add(m); M.place(path, 0, 0, 0, { parent: m, scale: 0.92 }); this.train.cars.push(m); }
    bakeStatic(g);
  }

  // foam tiles that hook into each other like a jigsaw, in four colours
  puzzleFloor(K, { x0, x1, z0, z1, a }) {
    const nx = Math.ceil((x1 - x0) / a), nz = Math.ceil((z1 - z0) / a), s = new THREE.Shape(), q = a / 2 - 0.09, R0 = a * 0.062, N = 3;
    // along each side three knobs, out on two sides and in on the other two, so that every tile fits the next
    const side = (dx, dz, sign) => {
      const px = -dz, pz = dx, sx = dx > 0 ? -q : dx < 0 ? q : dz > 0 ? q : -q, sz = dz > 0 ? -q : dz < 0 ? q : dx > 0 ? -q : q;
      for (let k = 0; k < N; k++) {
        const c = ((k + 1) * 2 * q) / (N + 1), up = -sign, R = sign > 0 ? R0 : R0 * 1.06;
        for (let j = 0; j <= 10; j++) { const t = -0.6 + (j / 10) * (Math.PI + 1.2), along = c - Math.cos(t) * R, out = up * (Math.sin(t) * R + R * 0.62); s.lineTo(sx + dx * along + px * out, sz + dz * along + pz * out); }
      }
      s.lineTo(sx + dx * 2 * q, sz + dz * 2 * q);
    };
    s.moveTo(-q, -q); side(1, 0, 1); side(0, 1, 1); side(-1, 0, -1); side(0, -1, -1);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.14, bevelOffset: -0.14, bevelSegments: 1, curveSegments: 1 }).rotateX(Math.PI / 2).translate(0, -0.16, 0);
    const flat = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(flat.attributes)) if (k !== 'position' && k !== 'normal') flat.deleteAttribute(k); flat.clearGroups();
    const P = flat.attributes.position.array, I = flat.attributes.normal.array; for (let i = 0; i < P.length; i += 9) { let up = I[i + 1] + I[i + 4] + I[i + 7]; if (up < -2.5) { for (let k = 0; k < 9; k++) P[i + k] = 0; } }
    const cols = [0xef8a7c, 0x7fb0e6, 0xf3cf68, 0x84cda0], list = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) list.push({ x: x0 + (i + 0.5) * a, z: z0 + (j + 0.5) * a, color: cols[(i + j * 2 + (j >> 1)) % 4] });
    K.M.paint(flat, { rough: 0.95, code: 1 });
    const im = K.M.many(flat, list, { cast: false });
    const under = new THREE.Mesh(new THREE.PlaneGeometry(nx * a, nz * a).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6a5c50, roughness: 1 })); under.position.set(x0 + (nx * a) / 2, -0.5, z0 + (nz * a) / 2); under.receiveShadow = true; K.group.add(under);
    return im;
  }

  buildPit(K) {
    const g = K.group;
    // the planting box: a matchbox sunk into the floor
    K.M.place('gear/matchbox', BOX_X - 1, 0, 0);
    // the landing pillow
    this.pillow = K.M.place('gear/pillow', BAR_X + 16, 0, 0);
    K.contact(BAR_X + 16, 0, 20, 22, 0.4);
    // two rulers stood up in lumps of modelling clay, clothes pegs holding the skewer bar
    const rc = K.TX.makeCanvas(64, 1024), r2 = rc.getContext('2d');
    r2.fillStyle = '#e9d3a0'; r2.fillRect(0, 0, 64, 1024);
    r2.fillStyle = '#3a3634';
    for (let k = 0; k <= 40; k++) { const y = 1024 - k * 25.6; r2.fillRect(0, y - 1, k % 5 === 0 ? 30 : 16, 2); if (k % 10 === 0 && k) { r2.font = '18px Rubik, sans-serif'; r2.fillText(String(k / 10 * 2), 34, y + 6); } }
    const rulerM = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(rc, { wrap: false }), roughness: 0.55 });
    this.pegs = [];
    for (const z of [-12, 12]) {
      const ru = new THREE.Mesh(new K.RoundedBoxGeometry(3, 40, 0.5, 1, 0.12), rulerM);
      ru.position.set(BAR_X, 20, z); ru.castShadow = true; g.add(ru);
      K.M.place('gear/claylump', BAR_X, 0, z, { color: 0xe23b2e, ry: z });
      const peg = K.M.place('gear/peg', 0, 0, 0);
      this.pegs.push({ peg, z });
    }
    this.barMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 28, 8).rotateX(Math.PI / 2), K.std({ color: 0xe6c99a, roughness: 0.6 }));
    this.barMesh.castShadow = true; g.add(this.barMesh);
    // a big card showing the height, propped against the pillow
    this.hc = K.TX.makeCanvas(256, 128);
    this.hTex = K.TX.toTexture(this.hc, { wrap: false });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ map: this.hTex, roughness: 0.9 }));
    card.position.set(BAR_X + 24, 11.5, 16.4); card.rotation.x = -0.2; g.add(card);
    this.setBar(5);
    // the crowd on cushions along the far side
    const spots = [];
    for (let k = 0; k < 6; k++) spots.push({ x: -40 + k * 14, y: 0, z: -34 - (k % 2) * 6, ry: 0.15, size: 11 + this.r() * 2 });
    for (let k = 0; k < 4; k++) spots.push({ x: BAR_X + 40 + (k % 2) * 10, y: 0, z: -14 + k * 12, ry: -1.3, size: 11 });
    this.crowd = crowd(g, spots, 61);
    const comps = this.ctx.competitors;
    [[-70, -40], [20, -46], [60, 30]].forEach(([x, z], k) => {
      const b = banner(comps[k % comps.length].code, 14, { M: K.M, seed: 50 + k });
      b.position.set(x, 0, z); b.rotation.y = k === 2 ? -2.6 : 0.2;
      g.add(b);
    });
  }

  setBar(h) {
    this.bar = h;
    const y = h * U;
    this.barY = y;
    this.barMesh.position.set(BAR_X, y + 0.35, 0); this.barMesh.rotation.set(0, 0, 0);
    this.barFall = null;
    for (const p of this.pegs) p.peg.position.set(BAR_X, y + 0.2, p.z);
    const c = this.hc.getContext('2d');
    c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 256, 128);
    c.strokeStyle = '#2f4f7a'; c.lineWidth = 8; c.strokeRect(6, 6, 244, 116);
    c.fillStyle = '#2f4f7a'; c.font = '74px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(h.toFixed(2), 128, 68);
    this.hTex.needsUpdate = true;
  }

  knockBar() {
    this.barFall = { t: 0, vy: 0, y: this.barY + 0.35, rz: 0, dir: this.r() < 0.5 ? -1 : 1 };
    this.ctx.sound.clack(0, 'pen');
  }

  // where the hands are during the swing, u 0..1: the straw bends, and stands up straight at PUSH_U
  handsAt(u) {
    const p0 = this.va.px;
    const a0 = Math.atan2(9.5, BOX_X - (p0 + 1.5));
    const k = Math.min(1, u / PUSH_U), sm = k * k * (3 - 2 * k);
    const ang = Math.PI - a0 + (Math.PI / 2 - (Math.PI - a0)) * sm - 0.9 * Math.max(0, u - PUSH_U);
    const bend = 1.7 * Math.sin(Math.PI * Math.min(1, u / PUSH_U));
    const chord = PL * (bend > 0.01 ? Math.sin(bend / 2) / (bend / 2) : 1);
    return { x: BOX_X + Math.cos(ang) * chord, y: Math.sin(ang) * chord, ang, bend };
  }
  // the body's tilt in the swing: hang, rock back, then upside down along the straw
  swingPitch(u) { const k = Math.min(1, u / PUSH_U), sm = k * k * (3 - 2 * k); return -2.95 * sm - 0.25 * Math.max(0, u - PUSH_U); }

  setStraw(v, bx, by, dirAng, bend) {
    // the chain starts at the bottom end and curls by `bend` in total
    v.straw.position.set(bx, by, 0);
    v.straw.rotation.set(0, 0, dirAng - Math.PI / 2 - bend / 2);
    for (let k = 1; k < SEGS; k++) v.segs[k].rotation.z = bend / (SEGS - 1);
    v.segs[0].rotation.z = 0;
  }

  // everything in the playroom that moves by itself
  ambient(dt, tt) {
    this.particles.update(dt);
    // the bar falling off the pegs
    if (this.barFall) {
      const f = this.barFall;
      f.t += dt; f.vy -= G * dt; f.y = Math.max(0.4, f.y + f.vy * dt); f.rz += dt * 2 * f.dir;
      this.barMesh.position.set(BAR_X + Math.min(6, f.t * 4), f.y, 0);
      this.barMesh.rotation.set(0, clamp(f.rz * 0.3, -0.5, 0.5), 0);
    }
    this.crowd.update(tt, this.excite);
    // the train goes round and round; the rocking horse rocks a little
    const tr = this.train, a0 = tt * 0.45;
    tr.cars.forEach((m, k) => { const a = a0 - k * 0.42; m.position.set(tr.T0.x + Math.cos(a) * tr.T0.r, 0.6, tr.T0.z + Math.sin(a) * tr.T0.r); m.rotation.y = -a - Math.PI / 2 + Math.PI; });
    this.horse.rotation.z = Math.sin(tt * 1.4) * 0.06;
  }

  dispose() { for (const v of this.vaulters) v.fig.dispose(); }

  // on top of the landing pillow, the rainbow behind
  ceremonySpot() { return { x: BAR_X + 16, y: 8, z: 0, style: 'blocks', gear: 'sprint', yaw: 0.3, pitch: 0.3, width: 40 }; }
}

