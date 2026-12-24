// A child's bedroom on a summer evening: a tower of books with a ruler for a springboard, a goldfish bowl to dive
// into and five plush judges on a cushion.
import * as THREE from '../../vendor/three.bundle.js';
import { crowd } from '../crowds.js';
import { Figurine, REST } from '../figurine.js';
import { banner, floorMaterial } from '../props.js';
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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(700, 400).rotateX(-Math.PI / 2), floorMaterial({ seed: 9, repeat: 6 }));
    floor.position.set(30, 0, -40); floor.receiveShadow = true; g.add(floor);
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
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(36, 45), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(pc, { wrap: false }), roughness: 0.6 }));
    poster.position.set(14, 96, ZW + 0.5); poster.rotation.z = 0.03; poster.receiveShadow = true; g.add(poster);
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
    const lamp = new THREE.Group(); lamp.position.set(118, 30, -112); lamp.rotation.y = 2.5; g.add(lamp);
    const red = K.paint(0xd9472b);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 1.6, 24), red); base.position.y = 0.8; base.castShadow = true; lamp.add(base);
    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 26, 8), K.metal(0xcfd3d8, 0.3)); arm1.position.set(0, 13, 4); arm1.rotation.x = 0.35; lamp.add(arm1);
    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 22, 8), K.metal(0xcfd3d8, 0.3)); arm2.position.set(0, 26, 14); arm2.rotation.x = 1.25; lamp.add(arm2);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(6, 9, 24, 1, true), K.paint(0xd9472b, { side: THREE.DoubleSide })); shade.position.set(0, 27, 25); shade.rotation.x = -2.2; shade.castShadow = true; lamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff1c8 })); bulb.position.set(0, 25.2, 26.8); lamp.add(bulb);
    this.lamp = new THREE.PointLight(0xffc27a, 3200, 0, 2); this.lamp.position.set(0, 22, 30); lamp.add(this.lamp);
    // a low bookcase along the wall, full of books
    const wood = K.std({ color: 0xe9dcc4, roughness: 0.6 });
    const bc = new THREE.Mesh(new K.RoundedBoxGeometry(200, 30, 26, 2, 1), wood);
    bc.position.set(40, 15, -116); bc.castShadow = true; bc.receiveShadow = true; g.add(bc);
    const books = [], cols = [0xb5473a, 0x2f4f7a, 0x2fae5a, 0xf2c230, 0x8a55c9, 0xef7d2c, 0x3d7bd9, 0x6e4a2f];
    for (const sy of [4]) for (let x = -56; x < 136; x += 3.4 + (books.length % 3) * 0.6) {
      const h = 17 + ((books.length * 7) % 6);
      books.push({ x, y: sy + h / 2 - 4, z: -97, sx: 3, sy: h, sz: 18, rz: (books.length % 11 === 0) ? 0.18 : 0, color: cols[(books.length * 5) % cols.length] });
    }
    K.instances(new K.RoundedBoxGeometry(1, 1, 1, 1, 0.08), K.std({ roughness: 0.7 }), books, { colors: true });
    // a round rug under the bowl
    const rc = K.TX.makeCanvas(256), r2 = rc.getContext('2d');
    for (let k = 0; k < 8; k++) { r2.fillStyle = ['#f2c4cf', '#fff1d6', '#9fd1c4', '#fff1d6'][k % 4]; r2.beginPath(); r2.arc(128, 128, 126 - k * 15, 0, TAU); r2.fill(); }
    const rug = new THREE.Mesh(new THREE.CircleGeometry(48, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(rc, { wrap: false }), roughness: 1 }));
    rug.position.set(BX, 0.15, 0); rug.receiveShadow = true; g.add(rug);
  }

  buildTower(K) {
    const g = this.tower = new THREE.Group(); K.group.add(g);
    // hardcover books stacked into a tower, a little skew
    const covers = [], pages = [], cols = [0xb5473a, 0x2f4f7a, 0x2fae5a, 0xf2c230, 0x8a55c9, 0xef7d2c, 0x3d7bd9, 0x9c6b3f, 0xe23b2e];
    // it goes on below the floor, so that it can grow between the dives
    const n = 23, th = TOP / n;
    for (let k = -12; k < n; k++) {
      const ry = (this.r() - 0.5) * 0.18, dx = (this.r() - 0.5) * 1.2, dz = (this.r() - 0.5) * 1.2;
      const w = 23 + this.r() * 4, d = 16 + this.r() * 3;
      covers.push({ x: -10 + dx, y: th * k + th / 2, z: dz, ry, sx: w, sy: th, sz: d, color: cols[((k + 12) * 4) % cols.length] });
      pages.push({ x: -10 + dx + 0.4, y: th * k + th / 2, z: dz, ry, sx: w - 0.6, sy: th * 0.8, sz: d + 0.12, color: 0xf6efdc });
    }
    K.instances(new K.RoundedBoxGeometry(1, 1, 1, 1, 0.06), K.std({ roughness: 0.6 }), covers, { colors: true });
    K.instances(new THREE.BoxGeometry(1, 1, 1), K.std({ roughness: 0.9 }), pages, { colors: true });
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
    const weight = new THREE.Mesh(new K.RoundedBoxGeometry(14, 4, 12, 2, 0.4), K.std({ color: 0x2f4f7a, roughness: 0.6 }));
    weight.position.set(-11, TOP + 2.4, 0); weight.rotation.y = 0.12; weight.castShadow = true; g.add(weight);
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
    const castle = new THREE.Mesh(K.merge([
      { geo: new THREE.CylinderGeometry(2.2, 2.4, 6, 12), color: 0xd9a066, pos: [0, 3, 0] },
      { geo: new THREE.ConeGeometry(2.6, 3, 12), color: 0xe23b2e, pos: [0, 7.5, 0] },
      { geo: new THREE.CylinderGeometry(1.3, 1.4, 4, 10), color: 0xd9a066, pos: [3, 2, 1] },
      { geo: new THREE.ConeGeometry(1.6, 2, 10), color: 0xe23b2e, pos: [3, 5, 1] },
    ]), K.std({ vertexColors: true, roughness: 0.7 }));
    castle.position.set(BX + 4, 2.4, -4); g.add(castle);
    this.fish = new THREE.Mesh(K.merge([
      { geo: new THREE.SphereGeometry(1.4, 16, 12), color: 0xff8a2a, scale: [1.5, 1, 0.75] },
      { geo: new THREE.ConeGeometry(1.1, 1.8, 4).rotateZ(Math.PI / 2), color: 0xffb35c, pos: [-2.6, 0, 0], scale: [1, 1, 0.3] },
      { geo: new THREE.SphereGeometry(0.28, 8, 6), color: 0x1f1a17, pos: [1.5, 0.35, 0.62] },
      { geo: new THREE.SphereGeometry(0.28, 8, 6), color: 0x1f1a17, pos: [1.5, 0.35, -0.62] },
    ]), K.plastic(0xffffff, 0.3, { vertexColors: true }));
    g.add(this.fish);
    K.contact(BX, 0, BR * 0.8, BR * 0.8, 0.35);
  }

  buildJudges(K, competitors) {
    // five plush judges on a cushion on the toy chest, and the rest of the toys watching
    const g = K.group;
    const chest = new THREE.Mesh(new K.RoundedBoxGeometry(54, 21, 18, 3, 1.2), K.std({ color: 0x9fd1c4, roughness: 0.6 }));
    chest.position.set(BX, 10.5, -36); chest.castShadow = true; chest.receiveShadow = true; g.add(chest);
    for (const [dx, col] of [[-16, 0xf2c230], [0, 0xe2653a], [16, 0x3d7bd9]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 14).scale(1, 1, 0.16), K.paint(col)); d.position.set(BX + dx, 10.5, -26.9); g.add(d); }
    const cush = new THREE.Mesh(new K.RoundedBoxGeometry(50, 4, 15, 3, 1.9), K.felt(0xc4655a));
    cush.position.set(BX, 22.6, -36); cush.castShadow = true; cush.receiveShadow = true; g.add(cush);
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

