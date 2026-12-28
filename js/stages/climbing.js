// The big kitchen fridge on a summer morning: four climbing routes of magnets up its door, a growing chart beside them,
// the children's drawings, and a kitchen timer at the top that everybody wants to slap.
import * as THREE from '../../vendor/three.bundle.js';
import { crowd, eggCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { Particles } from '../fx.js';
import { S } from '../dressing.js';
import { Play, closeRoom } from '../play.js';
import { paneWindow, daySky, sunbeams, bakeStatic } from '../venues.js';
import { makeNoise2D } from '../util.js';

export const LANE = 15;                       // from one route to the next
export const HOLDS = 46, GAP = 3.55;          // magnets on a route, and the way from one to the next
export const Y0 = 10.4;                       // the first magnet
export const SIDE = 2.7;                      // how far left and right of the route's middle they are
export const TOP = 181;                       // the top of the fridge
export const holdY = (k) => Y0 + k * GAP;
export const laneX = (i) => (i - 1.5) * LANE;
const HALF = 40, DOOR = 0, WALL = -58;        // half the fridge's width, the front of its door, the kitchen wall

// a flat magnet with round edges: outline points -> a small solid facing +z, its back on z = 0
function badge(draw, depth = 0.7) {
  const s = new THREE.Shape(); draw(s);
  return new THREE.ExtrudeGeometry(s, { depth: depth * 0.45, bevelEnabled: true, bevelThickness: depth * 0.3, bevelSize: 0.24, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, depth * 0.3);
}
const petals = (n, r0, r1) => (s) => { for (let k = 0; k <= 48; k++) { const a = (k / 48) * Math.PI * 2, r = r0 + r1 * Math.cos(a * n), x = Math.sin(a) * r, y = Math.cos(a) * r; if (k) s.lineTo(x, y); else s.moveTo(x, y); } };
const SHAPES = [
  (s) => s.absarc(0, 0, 1.15, 0, Math.PI * 2),
  petals(5, 1.02, 0.22),
  petals(6, 1.05, 0.13),
  (s) => { s.moveTo(0, -1.25); s.bezierCurveTo(-2.1, 0.1, -1.2, 1.55, 0, 0.7); s.bezierCurveTo(1.2, 1.55, 2.1, 0.1, 0, -1.25); },
];
export const COLORS = [0xe23b2e, 0x2f7de0, 0xf2b81e, 0x2fae5a, 0xf0702c, 0x8a55c9];

export class FridgeStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    R.setLighting({
      sunDir: [0.5, 0.62, 0.72], sunColor: 0xffe6c0, sunIntensity: 2.1,
      hemiSky: 0xe6eef8, hemiGround: 0x9a7f62, hemiIntensity: 0.62,
      envIntensity: 0.52, exposure: 0.96, background: 0x2a2421, shadowRadius: 4,
    });
    this.noise = makeNoise2D(71); this.climbers = [];
    this.route = Array.from({ length: HOLDS }, (_, k) => (k % 2 ? 1 : -1));
    this.buildKitchen(K);
    this.buildFridge(K);
    this.buildHolds(K);
    this.buildCrowd(K, competitors);
    this.particles = new Particles(K.group, 400);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('sprint');
      fig.root.rotation.y = Math.PI;
      fig.root.position.set(laneX(i), 0, 5);
      K.group.add(fig.root);
      this.climbers.push({ c, fig, i, me: c.human, idle: this.r() * 10 });
    });
    this.me = this.climbers.find((p) => p.me);
    closeRoom(K, [{ x: 250, z: 80, ry: -Math.PI / 2, w: 460 }, { x: -250, z: 80, ry: Math.PI / 2, w: 460 }], { h: 260, color: 0xf0e2c4 });
  }

  buildKitchen(K) {
    const g = new THREE.Group(); K.group.add(g);
    const M = K.M;
    M.tiles({ floor: true, x0: -250, x1: 250, y0: WALL, y1: 250, z: 0, w: 32, h: 32, bond: 0, grout: 0x9a9384, rough: 0.35, vary: 0.08, tilt: 0.0015, colorAt: (u, v, i, j) => ((i + j) % 2 ? 0xf1ead9 : 0xd98f6a), seed: 16 });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(500, 260), K.std({ color: 0xf4e4bf, roughness: 0.95 })); wall.position.set(0, 130, WALL - 0.4); wall.receiveShadow = true; g.add(wall);
    M.tiles({ x0: -250, x1: 250, y0: 88, y1: 140, z: WALL, w: 13, h: 13, color: 0x9fd1c4, grout: 0xe8e0cc, bond: 0, vary: 0.12, seed: 24, skip: (x) => Math.abs(x) < HALF - 6 });
    this.pane = paneWindow(g, { x: 122, y: 142, z: WALL + 0.4, w: 88, h: 76, sky: daySky(17), depth: 3 });
    M.curtains({ x: 122, z: WALL + 7, top: 196, bottom: 118, gap: 44, color: 0xf2b81e, width: 0.8 });
    // the units left and right of the fridge: doors with brass knobs, a drawer over each, a wooden top
    const white = { color: 0xf6f1e4, rough: 0.45 }, soft = { color: 0xe7dfcb, rough: 0.5 }, brass = { color: 0xd9b45e, metal: 1, rough: 0.28 }, parts = [];
    for (const s of [-1, 1]) {
      parts.push({ geo: M.box(200, 78, 50, 0.6), pos: [s * 146, 45, WALL + 26], ...soft }, { geo: M.box(200, 6, 46, 0.4), pos: [s * 146, 3, WALL + 24], color: 0x6b5a48, rough: 0.8 }, { geo: M.box(204, 4, 56, 0.9), pos: [s * 146, 86, WALL + 28], color: 0xb98552, rough: 0.4, code: S.wood });
      for (let k = 0; k < 4; k++) {
        const x = s * (71 + k * 50);
        parts.push({ geo: M.box(46, 52, 1.8, 0.5), pos: [x, 34, WALL + 52], ...white }, { geo: M.box(46, 17, 1.8, 0.5), pos: [x, 72, WALL + 52], ...white }, { geo: M.box(34, 40, 0.8, 0.3), pos: [x, 34, WALL + 53], ...soft });
        parts.push({ geo: new THREE.SphereGeometry(1.7, 14, 10), pos: [x, 72, WALL + 54.4], ...brass }, { geo: new THREE.SphereGeometry(1.7, 14, 10), pos: [x - s * 18, 52, WALL + 54.4], ...brass });
      }
    }
    // a shelf on the left wall
    parts.push({ geo: M.box(120, 2.4, 20, 0.5), pos: [-128, 156, WALL + 10], color: 0xb98552, rough: 0.45, code: S.wood });
    M.build(parts, { parent: g });
    const top = 88;
    M.place('kitchen/mixer', -92, top, WALL + 26, { ry: 0.4, parent: g }); M.place('kitchen/bowl', -140, top, WALL + 28, { ry: 1, parent: g }); M.place('home/fruitbowl', 190, top, WALL + 28, { parent: g }); M.place('home/toastrack', 152, top, WALL + 34, { ry: 0.3, parent: g });
    M.place('kitchen/cake', -178, top, WALL + 28, { parent: g }); M.place('home/milk', 72, top, WALL + 26, { ry: 0.3, parent: g });
    M.place('home/jar', -170, 157.2, WALL + 10, { parent: g }); M.place('home/teapot', -136, 157.2, WALL + 10, { ry: 0.3, scale: 0.9, parent: g }); M.many('kitchen/mug', [{ x: -106, z: WALL + 10, y: 157.2, ry: 0.4 }, { x: -88, z: WALL + 10, y: 157.2, ry: 1 }], { parent: g });
    M.place('living/doormat', 0, 0, 62, { scale: 1.5, parent: g });
    K.contact(0, 62, 38, 20, 0.25);
    this.beams = sunbeams(g, { from: [150, 175, WALL + 6], dir: [0.12, -0.6, 0.6], length: 190, width: 24, n: 3, spread: 22, opacity: 0.05 });
    bakeStatic(g);
  }

  buildFridge(K) {
    const g = new THREE.Group(); K.group.add(g);
    const M = K.M, mint = { color: 0xe9e6dc, rough: 0.62 }, chrome = { color: 0xe6e8ec, metal: 1, rough: 0.18 }, D = DOOR - WALL - 7;
    const body = (w, h, d, r) => new K.RoundedBoxGeometry(w, h, d, 5, r);
    // the cabinet, two doors (the freezer on top) with a dark gap between them, a chrome strip, feet and handles
    M.build([
      { geo: body(HALF * 2, TOP - 4, D, 4), pos: [0, 4 + (TOP - 4) / 2, WALL + D / 2], ...mint },
      { geo: body(HALF * 2, 124, 7, 3), pos: [0, 5.5 + 62, DOOR - 3.5], ...mint }, { geo: body(HALF * 2, TOP - 132.5, 7, 3), pos: [0, 131.5 + (TOP - 132.5) / 2, DOOR - 3.5], ...mint },
      { geo: M.box(HALF * 2 - 4, TOP - 8, 3, 0.3), pos: [0, TOP / 2 + 2, DOOR - 6.8], color: 0x3a3733, rough: 0.9 },
      ...[-1, 1].map((s) => ({ geo: new THREE.CylinderGeometry(2.4, 2, 4.5, 16), pos: [s * 34, 2.2, WALL + D - 8], color: 0x3a3733, rough: 0.6 })),
      ...[[88, 30], [146, 18]].flatMap(([y, l]) => [{ geo: new THREE.CapsuleGeometry(1.1, l, 6, 14), pos: [HALF - 5.2, y, DOOR + 3.4], ...chrome }, ...[-1, 1].map((s) => ({ geo: new THREE.CylinderGeometry(0.9, 1.3, 3.6, 12), pos: [HALF - 5.2, y + s * (l / 2 - 1), DOOR + 1.7], rot: [Math.PI / 2, 0, 0], ...chrome }))]),
    ]);
    K.contact(0, DOOR - 20, 46, 34, 0.5);
    // the growing chart on the left: a strip of paper with metres, one centimetre of door being ten of climbing
    const H = holdY(HOLDS) - 4, c = K.TX.makeCanvas(96, 2048), x = c.getContext('2d'), m = (y) => 2048 - (y / H) * 2048;
    x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 96, 2048);
    for (let k = 0; k <= 17; k++) {
      const y = m(k * 10); x.fillStyle = ['#ffd9d2', '#d6e8ff', '#fff0bf', '#d5f2dc'][k % 4]; x.fillRect(0, y - 2048 * (10 / H), 96, 2048 * (10 / H));
    }
    x.fillStyle = '#4a3a30'; x.textAlign = 'center'; x.font = '40px "Lilita One", Impact, sans-serif';
    for (let k = 1; k <= 17; k++) { const y = m(k * 10); x.fillRect(0, y - 2, k % 5 ? 26 : 96, 4); if (k % 5 === 0) x.fillText(String(k), 48, y - 10); }
    const chart = new THREE.Mesh(new THREE.PlaneGeometry(6.2, H), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.8 })); chart.position.set(-HALF + 5.2, H / 2 + 5, DOOR + 0.06); chart.receiveShadow = true; g.add(chart);
    this.papers(K, g);
    // the finish: a red line across the door, and a kitchen timer over every route
    const line = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 4, 0.9), new THREE.MeshStandardMaterial({ color: 0xe23b2e, roughness: 0.7 })); line.position.set(0, holdY(HOLDS) - 1.7, DOOR + 0.08); g.add(line);
    this.timers = [0, 1, 2, 3].map((i) => { const t = M.place('kitchen/timer', laneX(i), holdY(HOLDS) + 1.4, DOOR, { rx: Math.PI / 2, scale: 0.42 }); return t; });
    // up on top: a biscuit tin, a basket of laundry pegs left behind, a plant
    M.place('bath/geranium', -30, TOP, -34, { scale: 1.1 }); M.place('bath/pot', -30, TOP, -34, { scale: 1.1 }); M.place('kitchen/cookbook', 28, TOP, -36, { ry: 0.4 }); M.place('home/jar', 6, TOP, -42, { scale: 0.8 });
    bakeStatic(g);
  }

  // what the children stuck to the door: beside and under the routes, pale enough not to be in the way
  papers(K, g) {
    const sheet = (w, h, x, y, rz, draw) => {
      const c = K.TX.makeCanvas(256, Math.round((256 * h) / w)), q = c.getContext('2d'); q.fillStyle = '#fffdf6'; q.fillRect(0, 0, c.width, c.height); draw(q, c.width, c.height);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.9 })); m.position.set(x, y, DOOR + 0.05); m.rotation.z = rz; m.receiveShadow = true; g.add(m);
      return { x, y: y + h / 2 - 1.2 };
    };
    const pen = (q, col, w = 6) => { q.strokeStyle = col; q.lineWidth = w; q.lineCap = 'round'; q.lineJoin = 'round'; };
    const at = [
      sheet(10.5, 13.5, 34, 28, 0.06, (q, w, h) => { pen(q, '#3d7bd9'); q.strokeRect(60, 170, 130, 110); pen(q, '#d9472b'); q.beginPath(); q.moveTo(46, 172); q.lineTo(125, 100); q.lineTo(204, 172); q.stroke(); pen(q, '#f2b81e', 9); q.beginPath(); q.arc(205, 50, 24, 0, 7); q.stroke(); pen(q, '#2fae5a'); q.beginPath(); q.moveTo(10, 290); q.lineTo(246, 286); q.stroke(); void w; void h; }),
      sheet(9.5, 14, 34.5, 114, -0.05, (q, w, h) => { q.fillStyle = '#4a3a30'; q.font = '30px "Baloo 2", sans-serif'; ['milk', 'eggs', 'peas', 'tea bags', 'ice lollies', 'more eggs'].forEach((t, k) => { q.fillText(t, 26, 56 + k * 52); q.fillStyle = 'rgba(80,120,190,0.35)'; q.fillRect(16, 66 + k * 52, w - 32, 2); q.fillStyle = '#4a3a30'; }); pen(q, '#d9472b', 5); q.beginPath(); q.moveTo(20, 46); q.lineTo(96, 48); q.moveTo(20, 204); q.lineTo(150, 202); q.stroke(); void h; }),
      sheet(11, 9, 33.5, 168, 0.08, (q) => { pen(q, '#8a55c9', 7); q.beginPath(); q.ellipse(128, 120, 60, 44, 0, 0, 7); q.stroke(); q.beginPath(); q.moveTo(80, 92); q.lineTo(74, 48); q.lineTo(112, 78); q.moveTo(146, 78); q.lineTo(182, 48); q.lineTo(176, 92); q.stroke(); q.beginPath(); q.arc(106, 114, 4, 0, 7); q.arc(150, 114, 4, 0, 7); q.stroke(); }),
    ];
    K.M.many(K.M.paint(badge(SHAPES[0]), { rough: 0.5, code: 1 }), at.map((p, k) => ({ x: p.x, y: p.y, z: DOOR, s: 0.8, color: COLORS[(k * 2 + 1) % 6] })));
  }

  // every route has the same magnets, left or right as `route` says; setRoute() puts them in place
  buildHolds(K) {
    this.holds = SHAPES.map((draw, s) => {
      const n = Math.ceil(HOLDS / SHAPES.length) * 4, im = K.M.many(K.M.paint(badge(draw, 1.1), { rough: 0.5, code: 1 }), Array.from({ length: n }, (_, k) => ({ x: 0, y: 0, z: 0, color: COLORS[k % 6] })));
      im.frustumCulled = false; im.userData.s = s; return im;
    });
    this.mm = new THREE.Matrix4(); this.mq = new THREE.Quaternion(); this.me3 = new THREE.Euler(); this.mp = new THREE.Vector3(); this.ms = new THREE.Vector3();
    this.setRoute();
    // the ring round the magnet to go to next, and a small one round the one after
    const ring = (r, w, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 40), new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: o, depthWrite: false })); m.renderOrder = 3; m.visible = false; K.group.add(m); return m; };
    this.ring = ring(1.75, 0.5, 1); this.halo = ring(0, 1.8, 0.35);
  }
  setRoute() {
    const used = SHAPES.map(() => 0), c = new THREE.Color();
    for (let k = 0; k < HOLDS; k++) for (let i = 0; i < 4; i++) {
      const s = (k * 7 + 3) % SHAPES.length, im = this.holds[s], n = used[s]++;
      this.mm.compose(this.mp.set(laneX(i) + this.route[k] * SIDE, holdY(k), DOOR), this.mq.setFromEuler(this.me3.set(0, 0, ((k * 13) % 7) * 0.09 - 0.27)), this.ms.setScalar(1.12));
      im.setMatrixAt(n, this.mm); im.setColorAt(n, c.set(COLORS[(k * 5 + (k >> 2)) % 6]));
    }
    this.holds.forEach((im, s) => { im.count = used[s]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
  }

  buildCrowd(K, competitors) {
    const floor = [], tops = [];
    for (let k = 0; k < 5; k++) { floor.push({ x: -58 - k * 13, y: 0, z: 12 + (k % 2) * 9, ry: 0.5, size: 12 + this.r() * 3 }, { x: 58 + k * 13, y: 0, z: 12 + (k % 2) * 9, ry: -0.5, size: 12 + this.r() * 3 }); }
    this.plush = crowd(K.group, floor, 23);
    for (let k = 0; k < 4; k++) tops.push({ x: -52 - k * 8, y: 88, z: -10 - (k % 2) * 7, ry: 0.5, size: 9.5 }, { x: 52 + k * 8 + (k > 1 ? 14 : 0), y: 88, z: -10 - (k % 2) * 7, ry: -0.5, size: 9.5 });
    for (let k = 0; k < 4; k++) tops.push({ x: -20 + k * 10 + (k > 1 ? 6 : 0), y: TOP, z: -18 - (k % 2) * 3, ry: 0, size: 8.5 });
    this.eggs = eggCrowd(K.group, tops, 31);
    [[-48, 22], [48, 22]].forEach(([x, z], k) => { const b = banner(competitors[k * 2 % competitors.length].code, 15, { M: K.M, seed: 30 + k }); b.position.set(x, 0, z); b.rotation.y = -Math.sign(x) * 0.3; K.group.add(b); });
  }

  ambient(dt, tt) {
    this.particles.update(dt);
    this.plush.update(tt, this.excite); this.eggs.update(tt + 2, this.excite);
    this.beams.update(tt);
  }

  dispose() { for (const p of this.climbers) p.fig.dispose(); }

  ceremonySpot() { this.ring.visible = this.halo.visible = false; return { x: 0, y: 1.6, z: 62, style: 'sugar', gear: 'sprint', yaw: 0.25, pitch: 0.14, width: 44 }; }
}
