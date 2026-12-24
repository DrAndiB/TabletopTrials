// The living room on a Sunday afternoon: a big patterned rug with a runway of masking tape, a tape measure, the
// sofa full of plush fans and the dog asleep by the lamp.
import * as THREE from '../../vendor/three.bundle.js';
import { crowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner, paintedFlagTexture } from '../props.js';
import { Particles } from '../fx.js';
import { paneWindow, daySky, sunbeams, sunPatch, Dog, bakeStatic } from '../venues.js';
import { Play, closeRoom } from '../play.js';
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
    const pg = this.pencilGeometry(K);
    const penM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.4 });
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('sprint');
      fig.root.rotation.y = Math.PI / 2;
      K.group.add(fig.root);
      const pen = new THREE.Mesh(pg, penM);
      pen.castShadow = true;
      K.group.add(pen);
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
    closeRoom(K, [{ x: 440, z: 40, ry: -Math.PI / 2, w: 400, window: [120, 90, 110] }, { x: -230, z: 40, ry: Math.PI / 2, w: 400 }], { h: 260, color: 0x4a8683 });
  }

  pencilGeometry(K) {
    const L = PEN_L - 2.2;
    const cyl = (len, r, seg = 6) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);
    // along +x: the sharpened tip points forward
    return K.merge([
      { geo: cyl(L, 0.32), color: 0x3d7bd9 },
      { geo: cyl(0.45, 0.33, 10), color: 0xc8ccd2, pos: [-L / 2 - 0.22, 0, 0] },
      { geo: cyl(0.55, 0.31, 10), color: 0xf08aa3, pos: [-L / 2 - 0.7, 0, 0] },
      { geo: new THREE.ConeGeometry(0.32, 1.0, 6).rotateZ(-Math.PI / 2), color: 0xe9c89a, pos: [L / 2 + 0.5, 0, 0] },
      { geo: new THREE.ConeGeometry(0.12, 0.35, 6).rotateZ(-Math.PI / 2), color: 0x3a3634, pos: [L / 2 + 0.92, 0, 0] },
    ]);
  }

  buildRoom(K) {
    const g = new THREE.Group();
    K.group.add(g);
    const T = K.TX.woodTextures({ size: 1024, planks: 4, base: 0xa47b5a, dark: 0x664a35, light: 0xc9a27e, seed: 61, ringFreq: 12, roughBase: 0.55, lacquer: 0.35, grainContrast: 0.8 });
    const geo = new THREE.PlaneGeometry(900, 420);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) / 58, pos.getX(i) / 150);
    const floor = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ ...T, roughness: 0.66, envMapIntensity: 0.35 }));
    floor.position.set(60, 0, -40);
    floor.receiveShadow = true;
    g.add(floor);
    // the wall behind, with a warm stripe wallpaper and a framed picture
    const wc = K.TX.makeCanvas(256, 256), w = wc.getContext('2d');
    w.fillStyle = '#2f6b6b'; w.fillRect(0, 0, 256, 256);
    w.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = 0; x < 256; x += 32) w.fillRect(x, 0, 3, 256);
    w.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 16; x < 256; x += 32) w.fillRect(x, 0, 2, 256);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(900, 260), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(wc, { repeat: [24, 7] }), roughness: 0.95 }));
    wall.position.set(60, 130, -150);
    wall.receiveShadow = true;
    g.add(wall);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(900, 10, 2), K.paint(0xf7f4ee));
    skirt.position.set(60, 5, -149); skirt.castShadow = true; g.add(skirt);
    // the sofa along the back wall, with plush fans on it
    const fab = (base, line) => {
      const c = K.TX.makeCanvas(256), f = c.getContext('2d');
      f.fillStyle = base; f.fillRect(0, 0, 256, 256);
      f.fillStyle = line; for (let y = 0; y < 256; y += 16) f.fillRect(0, y, 256, 5);
      const img = f.getImageData(0, 0, 256, 256), d = img.data;
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * 256 + x) * 4, v = 0.9 + 0.08 * ((x + y) % 2) + (this.noise.noise(x * 0.2, y * 0.2) - 0.5) * 0.1; d[k] *= v; d[k + 1] *= v; d[k + 2] *= v; }
      f.putImageData(img, 0, 0);
      return K.TX.toTexture(c, { repeat: [2, 2] });
    };
    const sofaM = new THREE.MeshPhysicalMaterial({ map: fab('#d9a73a', '#c8962e'), roughness: 0.85, sheen: 0.9, sheenRoughness: 0.45, sheenColor: 0xfff0c0 });
    const rb = (w2, h, d, x, y, z, rad = 6) => { const m = new THREE.Mesh(new K.RoundedBoxGeometry(w2, h, d, 4, rad), sofaM); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); };
    const SX = 110, SZ = -118;
    rb(230, 26, 70, SX, 17, SZ); rb(105, 13, 54, SX - 56, 36, SZ + 6); rb(105, 13, 54, SX + 56, 36, SZ + 6);
    rb(226, 50, 20, SX, 55, SZ - 26, 8); rb(22, 34, 70, SX - 120, 42, SZ); rb(22, 34, 70, SX + 120, 42, SZ);
    K.contact(SX, SZ, 125, 40, 0.45);
    this.sofaTop = { x: SX, y: 42.5, z: SZ + 8 };
    // a floor lamp and a plant pot for the room
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 120, 10), K.metal(0x3a3634, 0.35)); pole.position.y = 60; lamp.add(pole);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(12, 17, 20, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xf4e3c2, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x6b5330, emissiveIntensity: 0.25 }));
    shade.position.y = 124; lamp.add(shade);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 2.5, 24), K.metal(0x3a3634, 0.35)); base.position.y = 1.25; lamp.add(base);
    lamp.position.set(-40, 0, -130);
    lamp.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    g.add(lamp);
    // the big window on the right with cream curtains, the sun pouring in across the rug
    const ZW = -150;
    this.pane = paneWindow(g, { x: JWIN.x, y: JWIN.y, z: ZW + 0.2, w: JWIN.w, h: JWIN.h, sky: daySky(12), depth: 3.4 });
    const cc = K.TX.makeCanvas(64, 256), c2 = cc.getContext('2d');
    c2.fillStyle = '#f3e6cc'; c2.fillRect(0, 0, 64, 256); c2.fillStyle = 'rgba(180,140,90,0.25)'; for (let x = 4; x < 64; x += 16) c2.fillRect(x, 0, 5, 256);
    const curtM = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc, { repeat: [3, 1] }), roughness: 0.95, side: THREE.DoubleSide });
    for (const sd of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(22, 150, 24, 1);
      const pp = geo.attributes.position;
      for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin(pp.getX(i) * 0.75) * 1.6);
      geo.computeVertexNormals();
      const cu = new THREE.Mesh(geo, curtM); cu.position.set(JWIN.x + sd * (JWIN.w / 2 + 12), 112, ZW + 4); cu.castShadow = true; cu.receiveShadow = true; g.add(cu);
    }
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, JWIN.w + 70, 10).rotateZ(Math.PI / 2), K.metal(0xd8b25e, 0.3)); rod.position.set(JWIN.x, 189, ZW + 4); g.add(rod);
    const corners = [[JWIN.x - JWIN.w / 2, JWIN.y - JWIN.h / 2, ZW], [JWIN.x + JWIN.w / 2, JWIN.y - JWIN.h / 2, ZW], [JWIN.x + JWIN.w / 2, JWIN.y + JWIN.h / 2, ZW], [JWIN.x - JWIN.w / 2, JWIN.y + JWIN.h / 2, ZW]];
    sunPatch(g, { corners, sun: JSUN, y: 1.25, opacity: 0.3 });
    this.beams = sunbeams(g, { from: [JWIN.x, JWIN.y, ZW + 3], dir: JSUN.map((v) => -v), length: 230, width: 26, n: 3, spread: 22, opacity: 0.08 });
    // a big cheese plant in the corner by the window
    const pot = new THREE.Mesh(K.lathe([[0.01, 0], [9, 0], [11, 18], [12, 20], [0.01, 20]], 28), K.paint(0xf2efe8));
    pot.position.set(372, 0, -128); pot.castShadow = true; g.add(pot);
    const lc = K.TX.makeCanvas(128), l2 = lc.getContext('2d');
    l2.fillStyle = '#3f8a4a'; l2.beginPath(); l2.ellipse(64, 64, 58, 60, 0, 0, TAU); l2.fill();
    l2.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.42; l2.beginPath(); l2.ellipse(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40, 16, 4, a, 0, TAU); l2.fill(); }
    l2.globalCompositeOperation = 'source-over'; l2.strokeStyle = '#2d6a38'; l2.lineWidth = 3; l2.beginPath(); l2.moveTo(64, 124); l2.lineTo(64, 8); l2.stroke();
    const stemM = K.std({ color: 0x4f8a3a });
    const leafM = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(lc, { wrap: false }), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU, h = 34 + (k % 3) * 14, lean = 0.5 + (k % 2) * 0.25;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, h, 6), stemM); stem.position.set(372 + Math.cos(a) * h * 0.18, 18 + h / 2, -128 + Math.sin(a) * h * 0.18); stem.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(stem);
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), leafM); leaf.position.set(372 + Math.cos(a) * h * 0.4, 18 + h, -128 + Math.sin(a) * h * 0.4); leaf.rotation.set(-Math.PI / 2 + lean, -a + Math.PI / 2, 0, 'YXZ'); leaf.castShadow = true; g.add(leaf);
    }
    // the dog, fast asleep on its bed by the lamp
    this.dog = new Dog(g, { x: -62, z: -86, ry: -0.5, size: 34, coat: 0xc98a4b });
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
    const caseM = new THREE.Mesh(new K.RoundedBoxGeometry(2.8, 2.8, 1.4, 3, 0.6), K.plastic(0xe23b2e, 0.3));
    caseM.position.set(LINE_X - 1, Y + 1.4, 11); caseM.castShadow = true; g.add(caseM);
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
      const b = banner(competitors[k % competitors.length].code, 14, { seed: 60 + k });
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

