// The living room on a Sunday afternoon: a big patterned rug with a runway of masking tape, a tape measure, the
// sofa full of plush fans and the dog asleep by the lamp.
import * as THREE from '../../vendor/three.bundle.js';
import { crowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner, paintedFlagTexture } from '../props.js';
import { Particles } from '../fx.js';
import { paneWindow, daySky, sunbeams, sunPatch, Dog, bakeStatic } from '../venues.js';
import { Play, closeRoom } from '../play.js';
import { S } from '../dressing.js';
import { makeNoise2D, TAU } from '../util.js';

export const LINE_X = 0;       // the foul line
export const RUG_Y = 1.2;             // the top of the rug: the throwers stand on it
export const RUN_X = -80;             // where the run-up starts
const JSUN = [0.72, 0.47, -0.51];      // towards the afternoon sun, out of the window on the right
const JWIN = { x: 300, y: 132, w: 80, h: 96 };
export const M_PER_UNIT = 0.75;       // metres per cm of carpet
const PEN_L = 12;              // the pencil javelin
export const GOLD = 6;         // the golden strip before the line
const deg = (a) => (a * Math.PI) / 180;

export class RugStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // a Sunday afternoon in the living room: low sun through the big window, across the rug
    R.setLighting({
      sunDir: JSUN, sunColor: 0xffd9a8, sunIntensity: 2.4,
      hemiSky: 0xfff0dc, hemiGround: 0x6a4a33, hemiIntensity: 0.55,
      envIntensity: 0.5, exposure: 0.98, background: 0x2a2019, shadowRadius: 4,
    });
    this.throwers = []; this.v3 = new THREE.Vector3();
    this.noise = makeNoise2D(29);
    this.buildRoom(K);
    this.buildCarpet(K);
    this.buildCrowd(K, competitors);
    this.particles = new Particles(K.group, 500);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    // the pencil javelin (one per thrower, so each colour shows on its marker)
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('sprint');
      fig.root.rotation.y = Math.PI / 2;
      K.group.add(fig.root);
      const pen = K.M.place('gear/javelin', 0, 0, 0, { color: 0x3d7bd9 });
      // a toothpick flag in the team's colours marks a throw to beat
      const flag = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7, 6), K.std({ color: 0xe9d3a8, roughness: 0.8 }));
      stick.position.y = 3.5; flag.add(stick);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.8), new THREE.MeshStandardMaterial({ map: paintedFlagTexture(c.code, 128, 3 + i), roughness: 0.9, side: THREE.DoubleSide }));
      cloth.position.set(2.2, 5.6, 0); flag.add(cloth);
      flag.visible = false;
      K.group.add(flag);
      this.throwers.push({ c, fig, pen, flag, i, me: c.human, idle: this.r() * 10 });
    });
    this.me = this.throwers.find((t) => t.me);
    // the others watch from beside the runway
    this.throwers.filter((t) => !t.me).forEach((t, k) => { t.fig.root.position.set(-30 - k * 11, RUG_Y, -17 - (k % 2) * 4); t.fig.root.rotation.y = 0.5; });
    closeRoom(K, [{ x: 440, z: 40, ry: -Math.PI / 2, w: 400, window: [120, 90, 110], view: daySky(8) }, { x: -230, z: 40, ry: Math.PI / 2, w: 400 }], { h: 260, paper: this.paper });
  }

  buildRoom(K) {
    const g = new THREE.Group();
    K.group.add(g);
    const M = K.M;
    M.boards({ x0: -230, x1: 440, z0: -150, z1: 175, w: 11, len: 170, colors: [0x9a7050, 0x8d6444, 0xa87c5a, 0x825a3c, 0xa0764f], seed: 61 });
    // the wall behind, with a warm stripe wallpaper and a framed picture
    this.paper = K.TX.toTexture(M.leafPaper({ bg: '#2f6b6b', ink: '#3b7b78', dot: '#c9a55e' }));
    const wp = K.TX.toTexture(M.leafPaper({ bg: '#2f6b6b', ink: '#3b7b78', dot: '#c9a55e' }), { repeat: [900 / 62, 260 / 62] });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(900, 260), new THREE.MeshStandardMaterial({ map: wp, roughness: 0.95 }));
    wall.position.set(60, 130, -150);
    wall.receiveShadow = true;
    g.add(wall);
    M.skirting({ x0: -230, x1: 440, z: -150, h: 11 });
    // the sofa along the back wall, with plush fans on it, cushions and a blanket
    const SX = 110, SZ = -113;
    M.place('living/sofa', SX, 0, SZ, { color: 0xd9a336 });
    K.contact(SX, SZ, 125, 40, 0.45);
    M.many('living/cushion40', [{ x: SX - 92, y: 62, z: SZ - 13, rx: 1.2, ry: 0.25, rz: 0.12, s: 0.92, color: 0xb5473a }, { x: SX + 90, y: 62, z: SZ - 13, rx: 1.2, ry: -0.3, rz: -0.1, s: 0.92, color: 0x2f6f8f }]);
    M.place('living/blanket', SX - 120, 59, SZ + 2, { scale: 0.92 });
    this.sofaTop = { x: SX, y: 42.5, z: SZ + 6 };
    M.place('living/floorlamp', -46, 0, -128); K.contact(-46, -128, 14, 14, 0.4);
    // pictures over the sofa
    const hills = (cols, sun) => (c, w2, h2) => { const s = c.createLinearGradient(0, 0, 0, h2); s.addColorStop(0, cols[0]); s.addColorStop(0.7, cols[1]); c.fillStyle = s; c.fillRect(0, 0, w2, h2); c.fillStyle = sun; c.beginPath(); c.arc(w2 * 0.68, h2 * 0.32, h2 * 0.11, 0, TAU); c.fill(); cols.slice(2).forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h2); for (let x = 0; x <= w2; x += 6) c.lineTo(x, h2 * (0.5 + k * 0.14) + Math.sin(x * 0.012 * (1 + k * 0.4) + k * 2.1) * h2 * 0.07); c.lineTo(w2, h2); c.fill(); }); };
    M.picture({ x: 66, y: 128, z: -150, w: 62, h: 42, draw: hills(['#f6c78a', '#fbe7c0', '#c98a5a', '#9a5a48', '#5e3a44'], '#fff3d0') });
    M.picture({ x: 146, y: 130, z: -150, w: 34, h: 46, color: 0x5a3a26, draw: hills(['#8fc3dc', '#e3f0ee', '#7fa98a', '#4f7f6a', '#2f5a52'], '#fffbe6') });
    // the big window on the right with cream curtains, the sun pouring in across the rug
    const ZW = -150;
    this.pane = paneWindow(g, { x: JWIN.x, y: JWIN.y, z: ZW + 0.2, w: JWIN.w, h: JWIN.h, sky: daySky(12), depth: 3.4 });
    M.curtains({ x: JWIN.x, z: ZW + 6, top: 192, bottom: 34, gap: JWIN.w / 2 + 13, color: 0xf0dfbe });
    M.place('living/radiator', JWIN.x, 0, ZW + 6.4, { scale: 1.2 }); K.contact(JWIN.x, ZW + 8, 38, 7, 0.3);
    const corners = [[JWIN.x - JWIN.w / 2, JWIN.y - JWIN.h / 2, ZW], [JWIN.x + JWIN.w / 2, JWIN.y - JWIN.h / 2, ZW], [JWIN.x + JWIN.w / 2, JWIN.y + JWIN.h / 2, ZW], [JWIN.x - JWIN.w / 2, JWIN.y + JWIN.h / 2, ZW]];
    sunPatch(g, { corners, sun: JSUN, y: 1.25, opacity: 0.3 });
    this.beams = sunbeams(g, { from: [JWIN.x, JWIN.y, ZW + 3], dir: JSUN.map((v) => -v), length: 230, width: 26, n: 3, spread: 22, opacity: 0.08 });
    // a big cheese plant in the corner by the window
    M.place('living/monstera', 392, 0, -102, { ry: 0.6, scale: 1.05 }); K.contact(392, -102, 17, 17, 0.45);
    // a low table with books at the far end of the sofa, the xylophone and the ball the children left behind
    M.bookStack({ x: -126, z: -124, n: 5, w: 26, d: 19, seed: 3 }); K.contact(-126, -124, 16, 12, 0.4);
    M.place('living/xylophone', 262, 0, -112, { ry: -0.3 }); M.place('living/stripeball', 330, 11.2, -108, { ry: 0.6 }); K.contact(330, -108, 9, 9, 0.45);
    // the dog, fast asleep on its bed by the lamp
    this.dog = new Dog(K.M, g, { x: -62, z: -86, ry: -0.5, size: 34 });
    bakeStatic(g);
  }

  buildCarpet(K) {
    const g = K.group;
    // a big patterned living-room rug: border bands, a field of little diamonds
    const W = 1024, H = 512;
    const cc = K.TX.makeCanvas(W, H), c = cc.getContext('2d');
    c.fillStyle = '#2f4f7a'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#e9d8b8'; c.fillRect(18, 18, W - 36, H - 36);
    c.fillStyle = '#b5473a'; c.fillRect(34, 34, W - 68, H - 68);
    c.fillStyle = '#8c3a2f'; c.fillRect(58, 58, W - 116, H - 116);
    for (let y = 80; y < H - 70; y += 34) for (let x = 80; x < W - 70; x += 34) {
      c.fillStyle = ((x + y) / 34) % 2 ? 'rgba(233,216,184,0.45)' : 'rgba(47,79,122,0.5)';
      c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 9, y); c.lineTo(x, y + 9); c.lineTo(x - 9, y); c.fill();
    }
    const img = c.getImageData(0, 0, W, H), d = img.data, n = this.noise;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, v = 0.86 + 0.14 * n.noise(x * 0.6, y * 0.6); d[k] *= v; d[k + 1] *= v; d[k + 2] *= v; }
    c.putImageData(img, 0, 0);
    const rh = K.TX.noiseField(256, { seed: 82, period: 48, oct: 2 });
    const rug = new THREE.Mesh(new K.RoundedBoxGeometry(440, 1.2, 170, 2, 0.5), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc, { wrap: false }), normalMap: K.TX.toTexture(K.TX.normalFromHeight(rh, 256, 256, 2), { srgb: false, repeat: [10, 4] }), roughness: 1 }));
    // a fringe at both ends
    const fringe = []; for (const s of [-1, 1]) for (let z = -94; z <= 74; z += 1.7) fringe.push({ x: 100 + s * (222.4 + this.r() * 0.6), z, y: 0.35, ry: (this.r() - 0.5) * 0.35, rz: s * -0.06 });
    K.M.many(K.M.paint(K.M.box(5, 0.55, 0.9, 0.2), { rough: 1, code: 1 }), fringe.map((f) => ({ ...f, color: 0xefe2c6 })), { cast: false });
    rug.position.set(100, 0.6, -10);
    rug.receiveShadow = true;
    g.add(rug);
    const Y = 1.25;
    // the runway: two strips of masking tape, the foul line in red tape
    const tapeM = new THREE.MeshStandardMaterial({ color: 0xe8d9a8, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const z of [-6, 6]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(94, 1.4).rotateX(-Math.PI / 2), tapeM); m.position.set(RUN_X / 2 - 6, Y, z); m.receiveShadow = true; g.add(m); }
    // the last few steps in gold tape: letting go here gives the longest throw
    const zc = K.TX.makeCanvas(64, 256), z2 = zc.getContext('2d');
    z2.fillStyle = '#ffc21a'; z2.fillRect(0, 0, 64, 256);
    z2.fillStyle = 'rgba(255,255,255,0.45)';
    for (let k = -64; k < 256; k += 40) { z2.beginPath(); z2.moveTo(0, k); z2.lineTo(64, k + 64); z2.lineTo(64, k + 84); z2.lineTo(0, k + 20); z2.fill(); }
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(GOLD, 11).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(zc, { wrap: false }), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    zone.position.set(-GOLD / 2, Y + 0.01, 0); zone.receiveShadow = true; g.add(zone);
    const foul = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 15).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe23b2e, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
    foul.position.set(LINE_X + 0.8, Y + 0.01, 0); foul.receiveShadow = true; g.add(foul);
    // the landing sector: two lines of wool, and wool arcs every 10 m with number cards
    const woolM = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 1 });
    const SECT = deg(14);
    for (const s of [-1, 1]) {
      const pts = [];
      for (let k = 0; k <= 8; k++) { const rr = 8 + k * 20; pts.push(new THREE.Vector3(Math.cos(SECT) * rr + (this.r() - 0.5) * 0.6, Y + 0.25, s * Math.sin(SECT) * rr + (this.r() - 0.5) * 0.6)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.32, 5), woolM); m.castShadow = true; g.add(m);
    }
    const cardGeo = new THREE.PlaneGeometry(6, 4.2), pick = new THREE.CylinderGeometry(0.15, 0.15, 7, 6), pickM = K.std({ color: 0xe9d3a8, roughness: 0.8 });
    for (let m = 40; m <= 100; m += 10) {
      const rr = m / M_PER_UNIT, pts = [];
      for (let k = 0; k <= 16; k++) { const a = -SECT + (2 * SECT * k) / 16; pts.push(new THREE.Vector3(Math.cos(a) * rr, Y + 0.2, Math.sin(a) * rr)); }
      const arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.22, 4), m % 20 === 0 ? K.paint(0xf2c230) : woolM);
      g.add(arc);
      const cc2 = K.TX.makeCanvas(128, 88), c2 = cc2.getContext('2d');
      c2.fillStyle = '#fffdf6'; c2.fillRect(0, 0, 128, 88);
      c2.fillStyle = '#2f4f7a'; c2.font = '54px "Lilita One", Impact, sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(String(m), 64, 48);
      const zc = -Math.sin(SECT) * rr - 4;
      const card = new THREE.Mesh(cardGeo, new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc2, { wrap: false }), roughness: 0.9, side: THREE.DoubleSide }));
      card.position.set(Math.cos(SECT) * rr, 8, zc); card.rotation.y = 0.1; card.castShadow = true; g.add(card);
      const tp = new THREE.Mesh(pick, pickM); tp.position.set(Math.cos(SECT) * rr, 3.5, zc); g.add(tp);
    }
    // the yellow tape measure, pulled out along the middle of the sector, and its case at the line
    const TL = 180;
    const tc = K.TX.makeCanvas(4096, 64), t = tc.getContext('2d');
    t.fillStyle = '#f2cf3d'; t.fillRect(0, 0, 4096, 64);
    t.fillStyle = '#2b2622'; t.textAlign = 'center';
    const mMax = TL * M_PER_UNIT;
    for (let m = 0; m <= mMax; m += 1) {
      const x = (m / mMax) * 4096;
      t.fillRect(x - 1.5, 0, 3, m % 10 === 0 ? 30 : m % 5 === 0 ? 20 : 11);
      if (m % 10 === 0 && m > 0) { t.font = '28px "Lilita One", Impact, sans-serif'; t.fillText(String(m), x, 58); }
    }
    const tape = new THREE.Mesh(new THREE.PlaneGeometry(TL, 2.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(tc, { wrap: false }), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
    tape.position.set(LINE_X + TL / 2, Y + 0.02, 9); tape.receiveShadow = true; g.add(tape);
    K.M.place('garage/tapecase', LINE_X - 2.6, Y - 0.05, 11.2, { scale: 0.62 });
  }

  buildCrowd(K, competitors) {
    const spots = [];
    const s = this.sofaTop;
    // (not quite evenly: none sits right over the gap between the two seat cushions)
    for (let k = 0; k < 7; k++) spots.push({ x: s.x - 90 + k * 30 + (k === 3 ? 7 : 0), y: s.y, z: s.z, ry: 0.1, size: 12 + this.r() * 3 });
    for (let k = 0; k < 4; k++) spots.push({ x: 190 + k * 18, y: 1.2, z: -60 - (k % 2) * 8, ry: -0.3, size: 11 });
    for (let k = 0; k < 3; k++) spots.push({ x: -70 + k * 16, y: 1.2, z: -52, ry: 0.4, size: 10 });
    this.crowd = crowd(K.group, spots, 41);
    [[-30, -46], [60, -66], [150, -64], [230, -50]].forEach(([x, z], k) => {
      const b = banner(competitors[k % competitors.length].code, 14, { M: K.M, seed: 60 + k });
      b.position.set(x, RUG_Y, z); b.rotation.y = (this.r() - 0.5) * 0.3;
      K.group.add(b);
    });
  }

  // where a thrower's right hand is
  handPos(th) {
    th.fig.root.updateMatrixWorld(true);
    return th.fig.arms[1].el.localToWorld(this.v3.set(0, -1.13, 0));
  }

  // everything in the living room that moves by itself
  ambient(dt, tt) {
    this.particles.update(dt);
    this.crowd.update(tt, this.excite);
    this.dog.update(tt, dt, this.excite);
    this.beams.update(tt);
  }

  dispose() { for (const t of this.throwers) t.fig.dispose(); }

  // on the arm of the sofa, next to the plush fans
  ceremonySpot() { return { x: 230, y: 58.5, z: -114, style: 'cushions', gear: 'sprint', yaw: 0.35, pitch: 0.16, width: 44 }; }
}

