// A child's bedroom on a summer evening: a tower of books with a ruler for a springboard, a goldfish bowl to dive
// into and five plush judges on a cushion.
import * as THREE from '../../vendor/three.bundle.js';
import { crowd } from '../crowds.js';
import { Figurine, REST } from '../figurine.js';
import { banner } from '../props.js';
import { S } from '../dressing.js';
import { Particles } from '../fx.js';
import { rng, makeNoise2D, TAU } from '../util.js';
import { Play, closeRoom } from '../play.js';
import { paneWindow, duskSky } from '../venues.js';

export const TOP = 58, RISE = 13;        // top of the book tower for the first dive, and how much it grows
const BOARD_X0 = -4;
export const BOARD_LEN = 26, TIP_X = BOARD_X0 + BOARD_LEN - 2;   // the ruler: from under the top book to its tip
export const BX = 52, WY = 23;           // the bowl: centre x, water level
const BR = 16, BCY = 15;                 // its radius and centre height
export const COM = 4.1;                  // centre of mass above the soles
export const TUCK = { ...REST, y: -0.4, lean: 0.45, head: 0.35, hipL: 2.3, hipR: 2.3, kneeL: 2.5, kneeR: 2.5, shL: 1.25, shR: 1.25, elL: 1.6, elR: 1.6, abL: 0.25, abR: 0.25, ankL: 0.4, ankR: 0.4 };
export const LINE = { ...REST, head: 0.05, shL: 3.05, shR: 3.05, abL: -0.06, abR: -0.06, elL: 0, elR: 0, ankL: -0.6, ankR: -0.6 };

export class BowlStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // a bedroom on a summer evening: the last of the sun low through the window, the desk lamp on
    R.setLighting({
      sunDir: [-0.85, 0.5, 0.35], sunColor: 0xffa66a, sunIntensity: 1.9,
      hemiSky: 0x8a86c8, hemiGround: 0x4a3428, hemiIntensity: 0.55,
      envIntensity: 0.45, exposure: 1.04, background: 0x161a32, shadowRadius: 4,
    });
    this.noise = makeNoise2D(17);
    this.buildRoom(K);
    this.buildTower(K);
    this.buildBowl(K);
    this.buildJudges(K, competitors);
    this.particles = new Particles(K.group, 700);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    this.divers = competitors.map((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('swim');
      K.group.add(fig.root);
      return { c, i, fig, me: c.human, idle: this.r() * 10 };
    });
    this.me = this.divers.find((d) => d.me);
    // the others watch from the rug behind the bowl
    this.divers.filter((d) => !d.me).forEach((d, k) => { d.fig.root.position.set(BX + [-22, 21, 28][k], 0.2, -12 + (k % 2) * 4); d.fig.root.rotation.y = [0.9, -0.8, -0.9][k]; });
    closeRoom(K, [{ x: 235, z: 20, ry: -Math.PI / 2, w: 300 }, { x: -150, z: 20, ry: Math.PI / 2, w: 300 }], { h: 260, color: 0x34477c });
  }

  buildRoom(K) {
    const g = K.group, ZW = -130;
    const M = K.M;
    M.boards({ x0: -150, x1: 235, z0: ZW, z1: 165, w: 10, len: 150, colors: [0xc9a67e, 0xbf9a70, 0xd2b08a, 0xb89266], seed: 9 });
    M.skirting({ x0: -150, x1: 235, z: ZW });
    // night-blue wallpaper with glow-in-the-dark stars and moons
    const wc = K.TX.makeCanvas(256), w = wc.getContext('2d'), ec = K.TX.makeCanvas(256), e = ec.getContext('2d');
    w.fillStyle = '#34477c'; w.fillRect(0, 0, 256, 256); e.fillStyle = '#000'; e.fillRect(0, 0, 256, 256);
    const star = (c, x, y, r) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); };
    const sr = rng(4);
    for (let k = 0; k < 22; k++) {
      const x = sr() * 256, y = sr() * 256, r = 4 + sr() * 7;
      w.fillStyle = '#e9f0b8'; e.fillStyle = '#b8d86a';
      if (k % 7 === 0) { for (const c of [w, e]) { c.beginPath(); c.arc(x, y, r * 1.2, 0, TAU); c.fill(); } w.fillStyle = '#34477c'; e.fillStyle = '#000'; w.beginPath(); w.arc(x + r * 0.6, y - r * 0.3, r * 1.1, 0, TAU); w.fill(); e.beginPath(); e.arc(x + r * 0.6, y - r * 0.3, r * 1.1, 0, TAU); e.fill(); }
      else { star(w, x, y, r); star(e, x, y, r); }
    }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(700, 260), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(wc, { repeat: [10, 4] }), emissiveMap: K.TX.toTexture(ec, { repeat: [10, 4] }), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.95 }));
    wall.position.set(30, 130, ZW); wall.receiveShadow = true; g.add(wall);
    // the window, the evening sky outside
    this.pane = paneWindow(g, { x: -78, y: 132, z: ZW + 0.2, w: 70, h: 62, sky: duskSky(7), depth: 3 });
    // a poster of a diving dolphin over the bookcase
    const pc = K.TX.makeCanvas(256, 320), p2 = pc.getContext('2d');
    const sea = p2.createLinearGradient(0, 0, 0, 320); sea.addColorStop(0, '#7fd0f5'); sea.addColorStop(0.55, '#3b8fd6'); sea.addColorStop(1, '#1d4f9a');
    p2.fillStyle = sea; p2.fillRect(0, 0, 256, 320);
    p2.fillStyle = '#fff6dc'; p2.beginPath(); p2.arc(200, 60, 26, 0, TAU); p2.fill();
    p2.fillStyle = 'rgba(255,255,255,0.7)'; for (let k = 0; k < 4; k++) { p2.fillRect(0, 200 + k * 24, 256, 3); }
    p2.save(); p2.translate(128, 150); p2.rotate(-0.6); p2.fillStyle = '#5f7f9f';
    p2.beginPath(); p2.ellipse(0, 0, 70, 22, 0, 0, TAU); p2.fill();
    p2.beginPath(); p2.moveTo(-60, 0); p2.lineTo(-95, -22); p2.lineTo(-90, 0); p2.lineTo(-95, 22); p2.closePath(); p2.fill();
    p2.beginPath(); p2.moveTo(-5, -18); p2.lineTo(10, -42); p2.lineTo(20, -16); p2.fill();
    p2.beginPath(); p2.moveTo(60, -6); p2.lineTo(88, 0); p2.lineTo(60, 6); p2.fill();
    p2.fillStyle = '#1f1a17'; p2.beginPath(); p2.arc(48, -6, 3, 0, TAU); p2.fill();
    p2.restore();
    p2.fillStyle = '#fff'; p2.font = '64px "Lilita One", Impact, sans-serif'; p2.textAlign = 'center'; p2.fillText('DIVE!', 128, 300);
    M.picture({ x: 14, y: 96, z: ZW, w: 34, h: 43, rz: 0.03, color: 0xf0e2c4, bar: 1.8, mount: null, draw: (c, w2, h2) => c.drawImage(pc, 0, 0, w2, h2) });
    M.curtains({ x: -78, z: ZW + 6, top: 176, bottom: 78, gap: 44, color: 0x5a6fb8, width: 0.95 });
    // a planet mobile turning slowly over the bowl
    this.mobile = new THREE.Group(); this.mobile.position.set(BX - 8, 196, -46); g.add(this.mobile);
    const thread = new THREE.MeshBasicMaterial({ color: 0xe8e2d4 });
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 60, 4), thread); string.position.y = 30; this.mobile.add(string);
    const planets = [[0xf2c230, 4.2, 0, true], [0x3d7bd9, 3.2, 1], [0xe2653a, 2.6, 2], [0x9fd1c4, 3.6, 3]];
    planets.forEach(([col, r, k, ring]) => {
      const a = (k / 4) * TAU, arm = 16, len = 14 + k * 5;
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, arm, 6).rotateZ(Math.PI / 2), K.std({ color: 0xd9b48a }));
      stick.position.set(Math.cos(a) * arm / 2, 0, Math.sin(a) * arm / 2); stick.rotation.y = -a; this.mobile.add(stick);
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, len, 4), thread); th.position.set(Math.cos(a) * arm, -len / 2, Math.sin(a) * arm); this.mobile.add(th);
      const pl = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), K.paint(col)); pl.position.set(Math.cos(a) * arm, -len - r, Math.sin(a) * arm); pl.castShadow = true; this.mobile.add(pl);
      if (ring) { const rg = new THREE.Mesh(new THREE.TorusGeometry(r * 1.7, 0.5, 6, 32), K.paint(0xf7e3a8)); rg.rotation.x = 1.2; rg.position.copy(pl.position); this.mobile.add(rg); }
    });
    // the desk lamp on the bookcase, bent over towards the bowl
    const lamp = new THREE.Group(); lamp.position.set(120, 30.4, -114); lamp.rotation.y = -2.09; g.add(lamp);
    M.place('home/desklamp', 0, 0, 0, { parent: lamp });
    this.lamp = new THREE.PointLight(0xffc27a, 3000, 0, 2); this.lamp.position.set(25, 30, 0); lamp.add(this.lamp);
    // a low bookcase along the wall, full of books
    const pale = { color: 0xeadfca, rough: 0.55 }, back = { color: 0xcfc2a8, rough: 0.8 }, X0 = -60, W = 200, parts = [];
    parts.push({ geo: M.box(W + 4, 2.4, 28, 0.5), pos: [0, 29.2, 0], ...pale }, { geo: M.box(W, 2.4, 26, 0.4), pos: [0, 3.2, 0], ...pale }, { geo: M.box(W - 4, 2, 22, 0.3), pos: [0, 1, 0], ...back }, { geo: new THREE.BoxGeometry(W, 26, 0.8), pos: [0, 16, -12.4], ...back });
    for (let k = 0; k <= 4; k++) parts.push({ geo: M.box(2.2, 26, 26, 0.4), pos: [-W / 2 + 1.1 + k * (W - 2.2) / 4, 16.5, 0], ...pale });
    M.build(parts, { x: X0 + W / 2, z: -115.6 });
    const rows = [];
    for (let k = 0; k < 4; k++) { const a = X0 + 2.4 + k * (W - 2.2) / 4, b = a + (W - 2.2) / 4 - 2.4, end = k === 1 ? b - 15 : k === 3 ? b - 9 : b; rows.push(...M.bookRow({ x0: a + 0.3, x1: end, y: 4.4, z: -114, hmin: 15, hmax: 22.5, d: 16, seed: 31 + k, gaps: 0.05 })); }
    M.many('gear/bookup', rows, { cast: 'box' });
    M.place('toys/spintop', X0 + 91, 4.4, -110, { scale: 0.95 });
    // on top: a globe, a row of books held by a drum, a dinosaur on parade
    const T = 30.4;
    M.place('toys/globe', -48, T, -114, { ry: 0.5 });
    M.many('gear/bookup', M.bookRow({ x0: -34, x1: -10, y: T, z: -115, hmin: 14, hmax: 20, d: 14, seed: 44, gaps: 0 }), { cast: 'box' });
    M.place('toys/drum', -1, T, -114, { ry: 0.3, scale: 0.9 });
    M.place('toys/longneck', 32, T, -115, { ry: 0.12, scale: 0.95 });
    // the dolls' house by the bookcase, the teddy and the marble run on the other side
    M.place('toys/dollhouse', -100, 0, -106, { ry: 0.28 }); K.contact(-100, -106, 24, 21, 0.45);
    M.place('toys/teddy', 172, 0.6, -108, { ry: -0.35 }); K.contact(172, -108, 15, 13, 0.4);
    M.place('toys/marblerun', 204, 1, -104, { ry: -0.5 }); K.contact(204, -104, 15, 20, 0.4);
    M.place('toys/jackbox', -122, 0, -72, { ry: 0.8 }); K.contact(-122, -72, 7, 7, 0.4);
    // a round rug under the bowl
    M.roundRug({ x: BX, z: 0, rings: [[48, 0xe9a9b8], [42, 0xfff1d6], [35, 0x8cc7b8], [28, 0xfff1d6], [21, 0xe9a9b8], [14, 0xfff1d6]] });
  }

  buildTower(K) {
    const g = this.tower = new THREE.Group(); K.group.add(g);
    // hardcover books stacked into a tower, a little skew
    // it goes on below the floor, so that it can grow between the dives
    const n = 23, th = TOP / n, books = [], cols = [0xb5473a, 0x2f4f7a, 0x2f8a56, 0xe0aa38, 0x7a4fa8, 0xd9742c, 0x3d7bd9, 0x9c6b3f, 0xc9546a, 0xe8dcc0, 0x4aa0a0];
    for (let k = -12; k < n; k++) {
      const w = 23 + this.r() * 3, d = 16 + this.r() * 3;
      books.push({ x: -10 + (this.r() - 0.5) * 1.2, y: th * k, z: (this.r() - 0.5) * 1.2, ry: (this.r() - 0.5) * 0.2 + (this.r() < 0.3 ? Math.PI : 0), sx: w / 23.2, sy: th / 2.7, sz: d / 17, color: cols[((k + 12) * 4) % cols.length] });
    }
    K.M.many('gear/booklie', books, { parent: g, cast: 'box' });
    // the ruler springboard, held down by a heavy book
    const rc = K.TX.makeCanvas(1024, 64), c = rc.getContext('2d');
    c.fillStyle = '#e9d3a0'; c.fillRect(0, 0, 1024, 64);
    c.fillStyle = '#3a3634'; for (let k = 0; k <= 30; k++) { const x = 8 + k * 33.5; c.fillRect(x, 0, 2, k % 5 === 0 ? 24 : 12); if (k % 5 === 0) { c.font = '16px Rubik, sans-serif'; c.fillText(String(k), x + 3, 40); } }
    this.board = new THREE.Group();
    this.board.position.set(BOARD_X0, TOP + 0.25, 0);
    const ruler = new THREE.Mesh(new K.RoundedBoxGeometry(BOARD_LEN + 6, 0.5, 3.4, 1, 0.12), [K.std({ color: 0xe9d3a0, roughness: 0.5 }), K.std({ color: 0xe9d3a0, roughness: 0.5 }), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(rc, { wrap: false }), roughness: 0.5 }), K.std({ color: 0xe9d3a0 }), K.std({ color: 0xe9d3a0 }), K.std({ color: 0xe9d3a0 })]);
    ruler.position.x = (BOARD_LEN + 6) / 2 - 6; ruler.castShadow = true; ruler.receiveShadow = true;
    this.board.add(ruler);
    g.add(this.board);
    K.M.many('gear/booklie', [{ x: -11.4, y: TOP + 0.5, z: 0, ry: 0.12, sx: 0.6, sy: 1.5, sz: 0.72, color: 0x2f4f7a }], { parent: g });
  }

  buildBowl(K) {
    const g = K.group;
    const top = Math.asin((26.5 - BCY) / BR);   // the opening
    const cut = Math.PI / 2 - top;
    const glass = new THREE.Mesh(new THREE.SphereGeometry(BR, 48, 32, 0, TAU, cut, Math.PI - cut - 0.25), K.glass(0xe8f6ff, 0.13));
    glass.position.set(BX, BCY, 0); glass.renderOrder = 3; g.add(glass);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(BR * Math.cos(top), 0.45, 10, 48).rotateX(Math.PI / 2), K.glass(0xffffff, 0.35));
    lip.position.set(BX, 26.5, 0); g.add(lip);
    // the water inside, and its surface
    const wcut = Math.PI / 2 - Math.asin((WY - BCY) / (BR - 0.4));
    this.waterMat = new THREE.MeshPhysicalMaterial({ color: 0x7cc8e8, roughness: 0.08, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
    const water = new THREE.Mesh(new THREE.SphereGeometry(BR - 0.4, 40, 24, 0, TAU, wcut, Math.PI - wcut - 0.25), this.waterMat);
    water.position.set(BX, BCY, 0); water.renderOrder = 2; g.add(water);
    const sr = (BR - 0.4) * Math.sin(wcut);
    const nf = K.TX.noiseField(128, { seed: 5, period: 16, oct: 3 });
    this.surfNormal = K.TX.toTexture(K.TX.normalFromHeight(nf, 128, 128, 2), { srgb: false, repeat: [2, 2] });
    this.surface = new THREE.Mesh(new THREE.CircleGeometry(sr, 40).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x8fd0ea, roughness: 0.05, transparent: true, opacity: 0.5, normalMap: this.surfNormal, clearcoat: 1, depthWrite: false }));
    this.surface.position.set(BX, WY, 0); this.surface.renderOrder = 2; g.add(this.surface);
    // pebbles, a little castle and a goldfish
    const peb = [], pc = [0xf2c4cf, 0x9fd1c4, 0xfff1a8, 0xc8d8f8, 0xffffff];
    for (let k = 0; k < 70; k++) { const a = this.r() * TAU, rr = Math.sqrt(this.r()) * 9; peb.push({ x: BX + Math.cos(a) * rr, y: 2.2 + this.r() * 0.8, z: Math.sin(a) * rr, s: 0.7 + this.r() * 0.5, color: pc[k % pc.length] }); }
    K.instances(new THREE.IcosahedronGeometry(1, 1), K.plastic(0xffffff, 0.4), peb, { colors: true, cast: false });
    const wall = { color: 0xe0b278, rough: 0.9, code: S.sand }, roof = { color: 0xd9472b, rough: 0.5 }, tower = (x, z, r, h, cone) => [{ geo: new THREE.CylinderGeometry(r, r * 1.08, h, 14), pos: [x, h / 2, z], ...wall }, { geo: new THREE.CylinderGeometry(r * 1.2, r * 1.05, r * 0.45, 14), pos: [x, h, z], ...wall }, { geo: new THREE.ConeGeometry(r * 1.25, cone, 14), pos: [x, h + cone / 2 + r * 0.2, z], ...roof }];
    K.M.build([...tower(0, 0, 2.2, 6.2, 3.4), ...tower(3.6, 1.2, 1.3, 4, 2.2), ...tower(-3, 1.6, 1.1, 3, 1.9), { geo: K.M.box(4.4, 2.6, 1, 0.2), pos: [1.6, 1.3, 1.6], ...wall }, { geo: new THREE.CylinderGeometry(0.75, 0.75, 0.3, 14).rotateX(Math.PI / 2), pos: [0, 1.4, 2.2], color: 0x4a3324 }], { x: BX + 4, y: 2.4, z: -4, cast: false });
    const gold = { color: 0xff8420, rough: 0.35, coat: 0.7 }, fin = { color: 0xffb04a, rough: 0.4, coat: 0.5 };
    this.fish = K.M.build([
      { geo: new THREE.SphereGeometry(1.4, 22, 16), scale: [1.5, 1, 0.75], ...gold }, { geo: new THREE.SphereGeometry(0.9, 16, 10), scale: [1.6, 0.7, 0.72], pos: [0.7, -0.5, 0], color: 0xffe0b0, rough: 0.35, coat: 0.7 },
      { geo: new THREE.ConeGeometry(1.15, 2, 12).rotateZ(-Math.PI / 2), pos: [-2.7, 0.5, 0], rot: [0, 0, 0.5], scale: [1, 1, 0.18], ...fin }, { geo: new THREE.ConeGeometry(1.15, 2, 12).rotateZ(-Math.PI / 2), pos: [-2.7, -0.5, 0], rot: [0, 0, -0.5], scale: [1, 1, 0.18], ...fin },
      { geo: new THREE.SphereGeometry(0.9, 12, 8), pos: [-0.2, 1.25, 0], rot: [0, 0, 0.35], scale: [1.3, 0.75, 0.14], ...fin }, ...[-1, 1].map((s) => ({ geo: new THREE.SphereGeometry(0.6, 10, 8), pos: [0.2, -0.4, s * 1], rot: [s * 0.6, 0, -0.5], scale: [1.2, 0.5, 0.2], ...fin })),
      ...[-1, 1].flatMap((s) => [{ geo: new THREE.SphereGeometry(0.42, 12, 10), color: 0xffffff, rough: 0.2, coat: 1, pos: [1.35, 0.35, s * 0.62] }, { geo: new THREE.SphereGeometry(0.24, 10, 8), color: 0x16120f, rough: 0.2, coat: 1, pos: [1.55, 0.38, s * 0.88] }]),
    ], { cast: false });
    K.contact(BX, 0, BR * 0.8, BR * 0.8, 0.35);
  }

  buildJudges(K, competitors) {
    // five plush judges on a cushion on the toy chest, and the rest of the toys watching
    const g = K.group;
    const mint = { color: 0x8cc7b8, rough: 0.55 }, dark = { color: 0x6fae9e, rough: 0.6 };
    K.M.build([{ geo: K.M.box(54, 18, 18, 0.8), pos: [0, 10, 0], ...mint }, { geo: K.M.box(56, 2.6, 20, 0.8), pos: [0, 20.1, 0], ...mint }, { geo: K.M.box(55, 1.8, 19, 0.4), pos: [0, 0.9, 0], ...dark },
      ...[-1, 0, 1].flatMap((k) => [{ geo: K.M.box(15.6, 13, 0.6, 0.25), pos: [k * 17, 10, 9.1], ...dark }, { geo: new THREE.CylinderGeometry(4, 4, 0.8, 28).rotateX(Math.PI / 2), pos: [k * 17, 10, 9.6], color: [0xf2c230, 0xe2653a, 0x3d7bd9][k + 1], rough: 0.4, coat: 0.6 }])], { x: BX, z: -36 });
    K.contact(BX, -36, 30, 12, 0.4);
    K.M.many('living/cushion40', [{ x: BX, y: 22.9, z: -36, sx: 1.27, sy: 0.27, sz: 0.44, color: 0xc4655a }]);
    this.judgeSpots = [];
    const spots = [];
    for (let k = 0; k < 5; k++) {
      const x = BX + (k - 2) * 9.6;
      spots.push({ x, y: 24.4, z: -36, ry: 0, size: 9 });
      this.judgeSpots.push({ x, y: 24.4, z: -36 });
    }
    for (let k = 0; k < 5; k++) spots.push({ x: -50 + k * 12, y: 0, z: -40 - (k % 2) * 5, ry: 0.4, size: 11 });
    this.crowd = crowd(g, spots, 23);
    [[-40, -24], [100, 26]].forEach(([x, z], k) => {
      const b = banner(competitors[k % competitors.length].code, 14, { M: K.M, seed: 30 + k });
      b.position.set(x, 0, z); b.rotation.y = k ? -0.7 : 0.3;
      g.add(b);
    });
  }

  // everything in the bedroom that moves by itself
  ambient(dt, tt) {
    this.particles.update(dt);
    this.surfNormal.offset.x = (tt * 0.02) % 1;
    // the goldfish swims round and round
    const fa = tt * 0.7;
    this.mobile.rotation.y += dt * 0.18;
    this.fish.position.set(BX + Math.cos(fa) * 7, 10 + Math.sin(tt * 1.3) * 2, Math.sin(fa) * 7);
    this.fish.rotation.set(0, -fa - Math.PI / 2 + Math.sin(tt * 6) * 0.15, 0);
    this.crowd.update(tt, this.excite);
  }

  dispose() { for (const d of this.divers) d.fig.dispose(); }

  ceremonySpot() { return { x: 78, y: 30, z: -112, style: 'books', gear: 'swim', yaw: 0.12, pitch: 0.14, width: 38 }; }
}

