// The big staircase on a winter evening. All the duvets of the house are laid over the steps, so that every step is a hill:
// a soft white piste from the landing down to the hall. Plush toys along the wall, fairy lights on the banister, and the
// down that has come out of the quilts drifts about like snow.
import * as THREE from '../../vendor/three.bundle.js';
import { crowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { Particles } from '../fx.js';
import { banner } from '../props.js';
import { S } from '../dressing.js';
import { Play, closeRoom } from '../play.js';
import { FairyLights, nightSky } from '../venues.js';
import { course, ground, LEN } from '../events/downhill-physics.js';
import { TAU } from '../util.js';

export const LANES = [5, -6, -16, -26];     // z of the player's track and of the other three
const FRONT = 15, WALL = -64;
const END = LEN + 460;

export class StairsStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    R.setLighting({
      sunDir: [0.3, 0.78, 0.62], sunColor: 0xffe0b4, sunIntensity: 2.0,
      hemiSky: 0xd4e0fb, hemiGround: 0x8a7a78, hemiIntensity: 0.6,
      envIntensity: 0.5, exposure: 0.95, background: 0x232a3c, shadowRadius: 5,
    });
    // the same hills every time: it is one staircase, and can be learnt by heart
    this.P = course(7, 0.5); this.floor = this.P[this.P.length - 1][1] - 3;
    this.racers = [];
    this.buildDuvet(K);
    this.buildStairs(K);
    this.buildHall(K);
    this.buildCrowd(K, competitors);
    this.particles = new Particles(K.group, 700); this.particles.setScale(R.renderer.domElement.height * 0.9);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat }); fig.setGear('ski'); fig.root.rotation.order = 'ZYX'; K.group.add(fig.root);
      this.racers.push({ c, fig, i, me: c.human, idle: this.r() * 10 });
    });
    this.me = this.racers.find((p) => p.me); this.me.z = LANES[0]; this.racers.filter((p) => !p.me).forEach((p, k) => { p.z = LANES[k + 1]; });
  }

  buildDuvet(K) {
    // the shape across: a round edge in front, flat where they ski, rolled up a little against the wall
    const X = [], Z = [[FRONT - 1.5, -11], [FRONT + 0.4, -8], [FRONT + 0.8, -5], [FRONT, -2.2], [FRONT - 2, -0.6], [FRONT - 5, 0], [-6, 0], [-20, 0], [-33, 0], [-38, 0.8], [-43, 2.4], [-49, 2.8], [-55, 2.2], [WALL + 2, 1.4]];
    for (let x = -150; x <= END - 170; x += x < -30 || x > LEN + 90 ? 14 : 2.9) X.push(x);
    const n = X.length, m = Z.length, pos = new Float32Array(n * m * 3), uv = new Float32Array(n * m * 2), idx = [];
    let s = 0;
    X.forEach((x, i) => {
      const g = ground(this.P, x); if (i) s += Math.hypot(x - X[i - 1], g.y - ground(this.P, X[i - 1]).y);
      let w = 0;
      Z.forEach(([z, d], j) => { if (j) w += Math.hypot(z - Z[j - 1][0], d - Z[j - 1][1]); const k = i * m + j; pos.set([x, g.y + d, z], k * 3); uv.set([s / 46, w / 46], k * 2); if (i && j) idx.push(k - m - 1, k - 1, k, k - m - 1, k, k - m); });
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    // quilted in squares, white with little blue sprigs, puffed up between the seams
    const N = 512, c = K.TX.makeCanvas(N), g = c.getContext('2d'); g.fillStyle = '#f3f5fa'; g.fillRect(0, 0, N, N);
    const sprig = (x, y, a, col) => { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3; for (let k = 0; k < 6; k++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 4); g.lineTo(0, 22); g.moveTo(0, 13); g.lineTo(6, 19); g.moveTo(0, 13); g.lineTo(-6, 19); g.stroke(); } g.restore(); };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) sprig((i + 0.5) * 128, (j + 0.5) * 128, i * 0.4 + j, ['#a9c2ea', '#b9cdee'][i % 2]);
    g.strokeStyle = 'rgba(120,140,180,0.5)'; g.lineWidth = 3; g.setLineDash([9, 6]); for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 128, 0); g.lineTo(k * 128, N); g.moveTo(0, k * 128); g.lineTo(N, k * 128); g.stroke(); }
    const h = new Float32Array(N * N), f = K.TX.noiseField(256, { seed: 12, period: 6, oct: 3 });
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x % 128) / 128, v = (y % 128) / 128, p = Math.pow(16 * u * (1 - u) * v * (1 - v), 0.35); h[y * N + x] = p * 0.75 + f[(y >> 1) * 256 + (x >> 1)] * 0.3; }
    const duvet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c), normalMap: K.TX.toTexture(K.TX.normalFromHeight(h, N, N, 5), { srgb: false }), roughness: 0.95 }));
    duvet.receiveShadow = true; duvet.castShadow = true; K.group.add(duvet);
    // the way down, in gold: hold here
    const q = K.TX.makeCanvas(128, 64), t = q.getContext('2d'); t.clearRect(0, 0, 128, 64); t.strokeStyle = '#ffae00'; t.lineWidth = 19; t.lineJoin = 'round'; t.lineCap = 'round'; for (const x of [-64, 0, 64, 128]) { t.beginPath(); t.moveTo(x + 14, 8); t.lineTo(x + 42, 32); t.lineTo(x + 14, 56); t.stroke(); }
    const bp = [], bu = [], bi = []; let run = 0, on = false, b = 0;
    for (const x of X) {      // (on the very points of the duvet, so that it lies on it)
      if (x < 0 || x > LEN) continue;
      const e = ground(this.P, x), down = e.k < -0.2;
      if (down) { bp.push(x, e.y + 0.3, LANES[0] - 4.4, x, e.y + 0.3, LANES[0] + 4.4); bu.push(run / 22, 0, run / 22, 1); if (on) bi.push(b - 2, b - 1, b, b - 1, b + 1, b); b += 2; run += 2.9 * Math.hypot(1, e.k); }
      on = down;
    }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); bg.setIndex(bi); bg.computeVertexNormals();
    this.band = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: K.TX.toTexture(q), transparent: true, opacity: 1, color: 0xffc040, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.band.renderOrder = 1; this.band.receiveShadow = true; K.group.add(this.band);
  }

  // under the duvets: painted steps down to the floor, with a panelled side
  buildStairs(K) {
    const M = K.M, P = this.P, parts = [], F = this.floor, white = { color: 0xeae6dc, rough: 0.5 }, wood = { color: 0xa36a42, rough: 0.45, code: S.wood };
    const block = (x0, x1, top) => {
      const w = x1 - x0, h = top - F; if (h < 4) return;
      parts.push({ geo: M.box(w, h - 2.6, FRONT - WALL - 8, 0.2), pos: [(x0 + x1) / 2, F + (h - 2.6) / 2, (FRONT + WALL) / 2 - 4], ...white }, { geo: M.box(w + 2.4, 2.6, FRONT - WALL - 5, 0.7), pos: [(x0 + x1) / 2 + 1.2, top - 1.3, (FRONT + WALL) / 2 - 3], ...wood });
      if (h > 26) parts.push({ geo: M.box(w - 11, h - 22, 0.9, 0.4), pos: [(x0 + x1) / 2, F + (h - 2.6) / 2, FRONT - 8.1], color: 0xf6f3ea, rough: 0.5 });
    };
    block(-160, 0, -7);
    for (let i = 3; i < P.length - 2; i += 2) block(P[i - 2][0], P[i][0], P[i - 1][1] - 4.5);
    M.build(parts, { cast: false });
    // the handrail on the wall, following the steps, and its fairy lights
    const rail = [], bar = [], brass = { color: 0xd9b45e, metal: 1, rough: 0.3 }, C = [[-150, 40]]; for (let i = 1; i < P.length - 2; i += 2) C.push([P[i][0], P[i][1] + 40]); C.push([LEN + 120, this.floor + 43]);
    for (let i = 1; i < C.length; i++) { const [ax, ay] = C[i - 1], [bx, by] = C[i], L = Math.hypot(bx - ax, by - ay); bar.push({ geo: new THREE.CylinderGeometry(1.7, 1.7, L + 1.2, 14), pos: [(ax + bx) / 2, (ay + by) / 2, WALL + 7], rot: [0, 0, Math.atan2(by - ay, bx - ax) - Math.PI / 2], color: 0x8a4f30, rough: 0.35, code: S.woodUp }, { geo: new THREE.CylinderGeometry(0.6, 0.6, 7, 8), pos: [bx, by - 1.6, WALL + 3.4], rot: [Math.PI / 2 - 0.35, 0, 0], ...brass }); rail.push([bx, by - 2, WALL + 9.4]); }
    M.build(bar, { cast: false });
    this.lights = new FairyLights(K.group, rail, { sag: 5, per: 5, halo: 7, bulb: 0.7, seed: 31 });
  }

  buildHall(K) {
    const M = K.M, F = this.floor, TOP = 240, H = TOP - F;
    // the wall: stars on blue, with pictures all the way down
    const c = K.TX.makeCanvas(512), g = c.getContext('2d'); g.fillStyle = '#35507c'; g.fillRect(0, 0, 512, 512); g.fillStyle = 'rgba(255,255,255,0.05)'; for (let k = 0; k < 4; k++) g.fillRect(k * 128, 0, 64, 512);
    for (let k = 0; k < 16; k++) { const x = (k % 4) * 128 + (Math.floor(k / 4) % 2 ? 96 : 32), y = Math.floor(k / 4) * 128 + 64; g.fillStyle = '#e9c670'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 6 : 15; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
    const paper = K.TX.toTexture(c), W = END + 180, wp = paper.clone(); wp.repeat.set(W / 84, H / 84); wp.needsUpdate = true;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: wp, roughness: 0.95 })); wall.position.set(-170 + W / 2, F + H / 2, WALL); wall.receiveShadow = true; K.group.add(wall);
    const art = [
      (q, w, h) => { q.fillStyle = '#f4e6c8'; q.fillRect(0, 0, w, h); q.fillStyle = '#d9472b'; q.beginPath(); q.arc(w * 0.5, h * 0.45, h * 0.22, 0, TAU); q.fill(); q.fillStyle = '#2f6b6b'; q.fillRect(0, h * 0.7, w, h * 0.3); },
      (q, w, h) => { q.fillStyle = '#bfe0ee'; q.fillRect(0, 0, w, h); q.fillStyle = '#f7f9fc'; q.beginPath(); q.moveTo(0, h); q.lineTo(w * 0.3, h * 0.3); q.lineTo(w * 0.55, h * 0.75); q.lineTo(w * 0.75, h * 0.4); q.lineTo(w, h); q.fill(); },
      (q, w, h) => { q.fillStyle = '#fbf3e2'; q.fillRect(0, 0, w, h); q.strokeStyle = '#4a3a30'; q.lineWidth = 7; q.beginPath(); q.ellipse(w * 0.5, h * 0.58, w * 0.24, h * 0.2, 0, 0, TAU); q.stroke(); q.beginPath(); q.moveTo(w * 0.32, h * 0.45); q.lineTo(w * 0.3, h * 0.24); q.lineTo(w * 0.45, h * 0.39); q.moveTo(w * 0.55, h * 0.39); q.lineTo(w * 0.7, h * 0.24); q.lineTo(w * 0.68, h * 0.45); q.stroke(); },
      (q, w, h) => { const s = q.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#f6c78a'); s.addColorStop(1, '#a8553f'); q.fillStyle = s; q.fillRect(0, 0, w, h); q.fillStyle = '#5e3a44'; for (let k = 0; k < 4; k++) { q.beginPath(); q.moveTo(w * (0.1 + k * 0.22), h); q.lineTo(w * (0.2 + k * 0.22), h * (0.4 + 0.1 * (k % 2))); q.lineTo(w * (0.3 + k * 0.22), h); q.fill(); } },
    ];
    for (let k = 0, x = 30; x < LEN + 40; x += 148, k++) M.picture({ x, y: ground(this.P, x).y + 92 + (k % 2) * 6, z: WALL, w: [36, 46, 32, 40][k % 4], h: [44, 34, 32, 30][k % 4], draw: art[k % 4], color: [0xb98a4c, 0x5a3a26, 0xf2ead8, 0x8a5a34][k % 4] });
    // the hall at the bottom
    M.boards({ x0: -170, x1: END + 20, z0: WALL, z1: 260, y: F, w: 12, len: 170, colors: [0x9a6a48, 0x8d5f3e, 0xa87652, 0x825637], seed: 71 });
    M.skirting({ x0: LEN + 190, x1: END + 20, z: WALL, h: 11, y: F });
    const at = { y: F };
    M.place('living/floorlamp', END - 60, F, WALL + 30); K.contact(END - 60, WALL + 30, 14, 14, 0.4, 0, F + 0.05);
    M.place('living/monstera', END - 128, F, WALL + 34, { ry: 0.5 }); M.place('home/bike', END - 30, F, -20, { ry: 1.3 }); void at;
    M.many('living/cushion40', [0, 1, 2, 3].map((k) => ({ x: LEN + 300 + (k % 2) * 6, y: F + 6 + (k % 2), z: -30 + k * 22, rx: 0, ry: k, rz: 0.1, s: 0.9, color: [0xb5473a, 0x2f6f8f, 0xd9a336, 0x2f8a56][k] })));
    // ends of the room; the one at the top with the door to the bedrooms, at the bottom a window with the night in it
    const w0 = closeRoom(K, [{ x: END + 20, y: F, z: 60, ry: -Math.PI / 2, w: 420, window: [96, 110, 105], view: nightSky(5) }], { h: H, paper, tile: 84 }), w1 = closeRoom(K, [{ x: -170, y: F, z: 60, ry: Math.PI / 2, w: 420 }], { h: H, paper, tile: 84, skirt: 0 }); void w0; void w1;
    // start: two pencils and a ribbon; finish: a gate of pencils with a checked ribbon
    const gate = (x, y, col) => { M.many('gear/pole', [FRONT - 3, -33].map((z) => ({ x, y: y - 1, z, sx: 2.2, sy: 2.05, sz: 2.2, color: col }))); };
    const flag = (x, y, draw) => { const cc = K.TX.makeCanvas(1024, 160), q = cc.getContext('2d'); draw(q); const m = new THREE.Mesh(new THREE.PlaneGeometry(FRONT + 30, 7), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc, { wrap: false }), roughness: 0.9, side: THREE.DoubleSide })); m.rotation.y = -Math.PI / 2; m.position.set(x, y + 26, (FRONT - 36) / 2); m.castShadow = true; K.group.add(m); };
    gate(-14, 1.5, 0x2f6fe0); gate(LEN, ground(this.P, LEN).y, 0xe23b2e);
    flag(LEN, ground(this.P, LEN).y, (q) => { for (let i = 0; i < 32; i++) for (let j = 0; j < 5; j++) { q.fillStyle = (i + j) % 2 ? '#fbf8f0' : '#26221e'; q.fillRect(i * 32, j * 32, 32, 32); } });
    flag(-14, 1.5, (q) => { q.fillStyle = '#2f6fe0'; q.fillRect(0, 0, 1024, 160); q.fillStyle = '#fbf8f0'; for (let k = 0; k < 16; k++) { q.beginPath(); q.moveTo(k * 64 + 10, 20); q.lineTo(k * 64 + 54, 80); q.lineTo(k * 64 + 10, 140); q.fill(); } });
  }

  buildCrowd(K, competitors) {
    const spots = []; let k = 0;
    for (let x = -50; x < LEN + 250; x += 21 + this.r() * 7, k++) { const g = ground(this.P, x); if (Math.abs(g.k) > 0.75) continue; spots.push({ x, y: g.y + 2.4, z: -46 - (k % 2) * 7, ry: 0.15 + (this.r() - 0.5) * 0.4, size: 10.5 + this.r() * 4 }); }
    this.crowd = crowd(K.group, spots, 47);
    for (let j = 0; j < 7; j++) { const x = 90 + j * 165, P = this.P; let i = 1; while (i < P.length - 3 && P[i][0] < x) i += 2; const b = banner(competitors[j % competitors.length].code, 14, { M: K.M, seed: 80 + j }); b.position.set(P[i][0], P[i][1] + 1.6, -39.5); b.rotation.y = 0.2; K.group.add(b); }
  }

  ambient(dt, tt, x = 0, y = 0) {
    this.particles.update(dt); this.crowd.update(tt, this.excite); this.lights.update(tt);
    // down, drifting about like snow
    if (dt > 0 && Math.random() < 0.35) this.particles.emit(x + (Math.random() - 0.3) * 150, y + 30 + Math.random() * 45, -40 + Math.random() * 60, { spread: 6, up: -2, color: 0xffffff, size: 1.0, life: 4, alpha: 0.75, grav: 2.4 });
  }
  dispose() { for (const p of this.racers) p.fig.dispose(); }
  ceremonySpot() { return { x: LEN + 190, y: ground(this.P, LEN + 190).y, z: -8, style: 'cushions', gear: 'ski', yaw: 0.3, pitch: 0.14, width: 46 }; }
}
