// The kitchen on a winter night: an oval of ice frozen in a baking tray on the counter, gingerbread people round it,
// the cat at the back, snow outside the window.
import * as THREE from '../../vendor/three.bundle.js';
import { gingerCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { paneWindow, nightSky, FairyLights, Cat } from '../venues.js';
import { Particles, SkidMarks } from '../fx.js';
import { makeNoise2D, TAU } from '../util.js';
import { Play, closeRoom } from '../play.js';

export const SX = 36;                 // half the length of a straight
export const R0 = 20, LANE = 4.2;     // inner radius of the bends; the ice is four of these wide
export const Y = 2.2;                 // the ice surface
export const RM = R0 + LANE * 2;      // the middle of the ice
export const LAPQ = 4 * SX + TAU * RM; // one lap, measured along the middle

// a lane's oval: front straight (+x), right bend, back straight (-x), left bend. d = distance along it.
function laneLen(r) { return 4 * SX + TAU * r; }
function lanePoint(r, d) {
  const L = laneLen(r), c = Math.PI * r;
  d = ((d % L) + L) % L;
  if (d < 2 * SX) return { x: -SX + d, z: r, dir: 0, bend: 0 };
  d -= 2 * SX;
  if (d < c) { const a = d / r; return { x: SX + r * Math.sin(a), z: r * Math.cos(a), dir: a, bend: 1 }; }
  d -= c;
  if (d < 2 * SX) return { x: SX - d, z: -r, dir: Math.PI, bend: 0 };
  d -= 2 * SX;
  const a = d / r;
  return { x: -SX - r * Math.sin(a), z: -r * Math.cos(a), dir: Math.PI + a, bend: 2 };
}

// Where somebody is: q along the middle of the ice (from the start of the front straight), r away from the centre
// of the bends. In a bend the inside is the short way: r is what a turn costs.
export function ovalAt(r, q) {
  q = ((q % LAPQ) + LAPQ) % LAPQ;
  const S = 2 * SX, B = Math.PI * RM;
  if (q < S) return { x: -SX + q, z: r, dir: 0, bend: 0 };
  q -= S;
  if (q < B) { const a = q / RM; return { x: SX + r * Math.sin(a), z: r * Math.cos(a), dir: a, bend: 1 }; }
  q -= B;
  if (q < S) return { x: SX - q, z: -r, dir: Math.PI, bend: 0 };
  q -= S;
  const a = q / RM;
  return { x: -SX - r * Math.sin(a), z: -r * Math.cos(a), dir: Math.PI + a, bend: 2 };
}
export const START_Q = 14;            // the start line, a little way down the front straight

export class RinkStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // a winter night in the kitchen: moonlight through the window, warm lamps over the counter
    R.setLighting({
      sunDir: [-0.25, 0.9, -0.75], sunColor: 0x9db2ff, sunIntensity: 0.55,
      hemiSky: 0x4a5a8a, hemiGround: 0x3a2618, hemiIntensity: 0.3,
      envIntensity: 0.3, exposure: 1.04, background: 0x0c1020, shadowRadius: 5,
    });
    this.noise = makeNoise2D(83); this.skaters = [];
    this.buildKitchen(K);
    this.buildTray(K);
    this.buildCrowd(K, competitors);
    this.particles = new Particles(K.group, 600);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    this.scratch = new SkidMarks(K.group, 1600); this.scratch.setColor(0xffffff);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('skate');
      K.group.add(fig.root);
      this.skaters.push({ c, i, fig, me: c.human, idle: this.r() * 10 });
    });
    this.me = this.skaters.find((s) => s.me);
    closeRoom(K, [{ x: 258, z: 60, ry: -Math.PI / 2, w: 400 }, { x: -258, z: 60, ry: Math.PI / 2, w: 400 }, { x: 0, z: 240, ry: Math.PI, w: 540 }], { h: 230, color: 0x3f6d5e, trim: 0xd8cfb8, skirt: 0 });
  }

  buildKitchen(K) {
    const g = K.group;
    const ZW = -128;   // the back wall
    // a butcher-block worktop, oiled and warm
    const T = K.TX.woodTextures({ size: 1024, planks: 12, base: 0xb98552, dark: 0x7a4e2a, light: 0xdcae78, seed: 41, ringFreq: 9, roughBase: 0.5, lacquer: 0.3, grainContrast: 0.7 });
    for (const k of ['map', 'normalMap', 'roughnessMap']) if (T[k]) T[k].repeat.set(2.4, 1.2);
    const top = new THREE.Mesh(new THREE.BoxGeometry(520, 6, 220), new THREE.MeshStandardMaterial({ ...T }));
    top.position.set(0, -3, -20); top.receiveShadow = true; g.add(top);
    // a wall of bottle-green tiles with the window in the middle
    const tc = K.TX.makeCanvas(256), t2 = tc.getContext('2d');
    t2.fillStyle = '#16302a'; t2.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
      t2.globalAlpha = 0.9 + 0.1 * this.noise.noise(x * 2.3 + y, y * 3.1);
      t2.fillStyle = '#2e5e50'; t2.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28);
    }
    t2.globalAlpha = 1;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(520, 200), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(tc, { repeat: [26, 5] }), roughness: 0.18 }));
    wall.position.set(0, 100, ZW); wall.receiveShadow = true; g.add(wall);
    this.pane = paneWindow(g, { x: 0, y: 82, z: ZW + 0.2, w: 124, h: 76, sky: nightSky(9), frame: 0xf2efe8, snow: K.quality.grass > 0.5 ? 70 : 0, depth: 3.4 });
    // fairy lights along the top of the window
    this.windowLights = new FairyLights(g, [[-70, 124, ZW + 4], [-24, 126, ZW + 4], [24, 126, ZW + 4], [70, 124, ZW + 4]], { sag: 5, per: 6, halo: 6, seed: 12 });
    // a candle in a jar on the sill, flickering
    const sill = this.pane.sillY;
    const jar = new THREE.Mesh(K.lathe([[0.01, 0], [3.4, 0], [3.6, 7], [3.2, 8], [0.01, 8]], 20), K.glass(0xfff0d0, 0.3));
    jar.position.set(-44, sill, ZW + 4); g.add(jar);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 16), K.std({ color: 0xf6ead2, roughness: 0.7 }));
    wax.position.set(-44, sill + 1.7, ZW + 4); g.add(wax);
    this.flame = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8).scale(1, 2, 1), new THREE.MeshBasicMaterial({ color: 0xffc46a }));
    this.flame.position.set(-44, sill + 4.6, ZW + 4); g.add(this.flame);
    this.candle = new THREE.PointLight(0xff9a3c, 900, 0, 2);
    this.candle.position.set(-44, sill + 6, ZW + 8); g.add(this.candle);
    // the lamps over the counter (out of shot): two warm pools of light on the ice
    this.lamps = [-48, 48].map((x) => { const l = new THREE.PointLight(0xffb866, 9000, 0, 2); l.position.set(x, 90, 14); g.add(l); return l; });
    // a mug of cocoa with marshmallows, a jar of biscuits, the rolling pin and the flour
    const mug = new THREE.Mesh(K.lathe([[0.01, 0], [5.4, 0], [5.8, 11], [5.2, 11], [5, 1], [0.01, 1]], 28), K.paint(0xe23b2e));
    mug.position.set(-122, 0, -76); mug.castShadow = true; g.add(mug);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(3, 0.9, 8, 16, Math.PI), K.paint(0xe23b2e));
    handle.position.set(-127.4, 6, -76); handle.rotation.z = Math.PI / 2; handle.castShadow = true; g.add(handle);
    const cocoa = new THREE.Mesh(new THREE.CircleGeometry(5.2, 24).rotateX(-Math.PI / 2), K.std({ color: 0x5a3220, roughness: 0.35 }));
    cocoa.position.set(-122, 9.6, -76); g.add(cocoa);
    const mallows = [];
    for (let k = 0; k < 5; k++) mallows.push({ x: -122 + Math.cos(k * 1.3) * 2.6, y: 10.3, z: -76 + Math.sin(k * 1.3) * 2.6, ry: k, s: 1, color: k % 2 ? 0xffffff : 0xffd7e2 });
    K.instances(new K.RoundedBoxGeometry(1.8, 1.4, 1.8, 2, 0.4), K.std({ color: 0xffffff, roughness: 0.9 }), mallows, { colors: true });
    const bj = new THREE.Mesh(K.lathe([[0.01, 0], [8, 0], [8.6, 3], [8.6, 20], [6, 22], [6, 24], [0.01, 24]], 32), K.glass(0xeaf4ff, 0.22));
    bj.position.set(-150, 0, -98); g.add(bj);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 2.4, 24), K.std({ color: 0xc89a62, roughness: 0.6 }));
    lid.position.set(-150, 25, -98); lid.castShadow = true; g.add(lid);
    const biscuits = [];
    for (let k = 0; k < 7; k++) biscuits.push({ x: -150 + (k % 2 ? 2.5 : -2.5), y: 2 + k * 2.5, z: -98 + ((k * 7) % 3 - 1) * 2, rx: 1.3 + (k % 3) * 0.2, ry: k, s: 1, color: k % 3 ? 0xc98a4b : 0x7a4a2a });
    K.instances(new THREE.CylinderGeometry(4.2, 4.2, 1.2, 18), K.std({ color: 0xffffff, roughness: 0.85 }), biscuits, { colors: true });
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 40, 18).rotateZ(Math.PI / 2), K.std({ color: 0xd9b48a, roughness: 0.5 }));
    pin.position.set(-112, 3, 70); pin.rotation.y = 0.3; pin.castShadow = true; g.add(pin);
    for (const s2 of [-1, 1]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 9, 12).rotateZ(Math.PI / 2), K.std({ color: 0xc89a62, roughness: 0.5 })); h.position.set(-112 + s2 * 23.5 * Math.cos(0.3), 3, 70 - s2 * 23.5 * Math.sin(0.3)); h.rotation.y = 0.3; g.add(h); }
    const flour = new THREE.Mesh(new K.RoundedBoxGeometry(18, 26, 12, 3, 2.5), K.std({ color: 0xf2ead8, roughness: 0.9 }));
    flour.position.set(150, 13, -96); flour.rotation.y = -0.3; flour.castShadow = true; g.add(flour);
    const band = new THREE.Mesh(new THREE.BoxGeometry(18.4, 7, 12.4), K.std({ color: 0x3d7bd9, roughness: 0.8 }));
    band.position.set(150, 11, -96); band.rotation.y = -0.3; g.add(band);
    // the cat, sitting on the worktop at the back, watching the leader go round
    this.cat = new Cat(g, { x: 128, z: -96, ry: -2.45, size: 52, fur: 0xe8954a, belly: 0xfbe6c8 });
  }

  buildTray(K) {
    const g = K.group;
    const W = 2 * (R0 + 4 * LANE + 6), Lx = 2 * SX + W;
    // the baking tray: brushed aluminium with rolled edges
    const M = K.TX.brushedMetalTextures({ size: 256, seed: 4 });
    const alu = new THREE.MeshStandardMaterial({ ...M, color: 0xd6d9de, metalness: 0.85, roughness: 0.38 });
    const base = new THREE.Mesh(new K.RoundedBoxGeometry(Lx + 6, 1.2, W + 6, 4, 0.5), alu);
    base.position.set(0, 0.6, 0); base.castShadow = true; base.receiveShadow = true; g.add(base);
    for (const [w, d, x, z] of [[Lx + 6, 1.4, 0, W / 2 + 2.3], [Lx + 6, 1.4, 0, -W / 2 - 2.3], [1.4, W + 6, Lx / 2 + 2.3, 0], [1.4, W + 6, -Lx / 2 - 2.3, 0]]) {
      const e = new THREE.Mesh(new K.RoundedBoxGeometry(w, 4.2, d, 3, 0.6), alu); e.position.set(x, 2.1, z); e.castShadow = true; g.add(e);
    }
    K.contact(0, 0, Lx / 2 + 8, W / 2 + 8, 0.4);
    // the ice: frosty white-blue with scratches, the lanes piped in icing, coloured sugar on the bends
    const C = 1024, ic = K.TX.makeCanvas(C, C / 2), c = ic.getContext('2d');
    c.fillStyle = '#a2c9de'; c.fillRect(0, 0, C, C / 2);
    for (let k = 0; k < 900; k++) { c.strokeStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.3})`; c.lineWidth = 0.6 + Math.random(); const x = Math.random() * C, y = Math.random() * C / 2, a = Math.random() * TAU, l = 6 + Math.random() * 30; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    const px = (x) => ((x + Lx / 2) / Lx) * C, pz = (z) => ((z + W / 2) / W) * (C / 2);
    // the bends tinted with pink sugar so you can see where to lean
    c.fillStyle = 'rgba(240,120,160,0.42)';
    for (const sgn of [-1, 1]) { c.beginPath(); c.moveTo(px(sgn * SX), pz(-R0 - 4 * LANE)); c.arc(px(sgn * SX), pz(0), (R0 + 4 * LANE) / Lx * C, sgn > 0 ? -Math.PI / 2 : Math.PI / 2, sgn > 0 ? Math.PI / 2 : 3 * Math.PI / 2); c.lineTo(px(sgn * SX), pz(0)); c.fill(); }
    for (const k of [0, 2, 4]) {
      c.strokeStyle = k === 2 ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.95)'; c.lineWidth = k === 2 ? 2 : 4;
      const r = R0 + k * LANE;
      c.beginPath();
      for (let d = 0; d <= laneLen(r) + 0.5; d += 1) { const p = lanePoint(r, d); if (d === 0) c.moveTo(px(p.x), pz(p.z)); else c.lineTo(px(p.x), pz(p.z)); }
      c.stroke();
    }
    // start / finish line in red icing
    const sp = ovalAt(R0, START_Q);
    c.strokeStyle = '#e23b2e'; c.lineWidth = 6; c.beginPath(); c.moveTo(px(sp.x), pz(R0)); c.lineTo(px(sp.x), pz(R0 + 4 * LANE)); c.stroke();
    const ice = new THREE.Mesh(new THREE.PlaneGeometry(Lx, W).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: K.TX.toTexture(ic, { wrap: false }), roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.3, envMapIntensity: 0.35 }));
    ice.position.set(0, Y, 0); ice.receiveShadow = true; g.add(ice);
    // the skaters, the sweets and the fairy lights reflected in the ice
    this.ctx.R.addMirror(ice, { y: Y, strength: 0.42, blur: 2 });
    // sweets round the inside of the bends: lean in here
    const sweets = [], cols = [0xe23b2e, 0xf2c230, 0x2fae5a, 0x2f6fe0, 0xf08aa3, 0x8a55c9];
    for (const bend of [1, 2]) for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI, r = R0 - 1.6;
      const x = bend === 1 ? SX + r * Math.sin(a) : -SX - r * Math.sin(a), z = bend === 1 ? r * Math.cos(a) : -r * Math.cos(a);
      sweets.push({ x, y: Y + 0.9, z, s: 1, ry: a * 3, color: cols[(k + bend) % cols.length] });
    }
    K.instances(new K.RoundedBoxGeometry(1.8, 1.8, 1.8, 2, 0.5), K.plastic(0xffffff, 0.2, { clearcoat: 0.9 }), sweets, { colors: true });
    // an icing-sugar island in the middle with the lap board
    const isl = new THREE.Mesh(new K.RoundedBoxGeometry(2 * SX + 18, 1, 2 * R0 - 10, 4, 0.5), K.std({ color: 0xffffff, roughness: 0.95 }));
    isl.position.set(0, Y + 0.5, 0); isl.receiveShadow = true; g.add(isl);
    this.lc = K.TX.makeCanvas(256, 128);
    this.lapTex = K.TX.toTexture(this.lc, { wrap: false });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), new THREE.MeshStandardMaterial({ map: this.lapTex, roughness: 0.8 }));
    this.board = new THREE.Group(); g.add(this.board);
    board.position.set(0, Y + 6, -2); board.rotation.x = -0.35; board.castShadow = true; this.board.add(board);
    for (const x of [-8, 8]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 6, 6), K.std({ color: 0xe9d3a8 })); st.position.set(x, Y + 3, -3.6); this.board.add(st); }
    this.setLapBoard('3 laps');
  }

  setLapBoard(text) {
    if (text === this.lapText) return;
    this.lapText = text;
    const c = this.lc.getContext('2d');
    c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 256, 128);
    c.strokeStyle = '#e23b2e'; c.lineWidth = 8; c.strokeRect(5, 5, 246, 118);
    c.fillStyle = '#1f1a17'; c.font = '62px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, 128, 68);
    this.lapTex.needsUpdate = true;
  }

  buildCrowd(K, competitors) {
    const spots = [];
    const W = 2 * (R0 + 4 * LANE + 6), Lx = 2 * SX + W;
    for (let k = 0; k < 7; k++) spots.push({ x: -Lx / 2 + 14 + k * (Lx - 28) / 6, y: 0, z: -W / 2 - 16, ry: 0, size: 11 + this.r() * 2 });
    for (let k = 0; k < 3; k++) spots.push({ x: Lx / 2 + 16, y: 0, z: -24 + k * 22, ry: -Math.PI / 2, size: 11 });
    for (let k = 0; k < 3; k++) spots.push({ x: -Lx / 2 - 16, y: 0, z: -24 + k * 22, ry: Math.PI / 2, size: 11 });
    // the crowd: gingerbread people, iced and cheering
    this.crowd = gingerCrowd(K.group, spots, 67);
    // fairy lights on cocktail sticks round the back and the ends of the tray (the front stays clear)
    const px = Lx / 2 + 9, pz = W / 2 + 9, PH = 9;
    const posts = [[-px, pz], [-px, 0], [-px, -pz], [-px / 2, -pz], [0, -pz], [px / 2, -pz], [px, -pz], [px, 0], [px, pz]];
    K.instances(new THREE.CylinderGeometry(0.35, 0.35, PH, 6).translate(0, PH / 2, 0), K.std({ color: 0xe9d3a8, roughness: 0.7 }), posts.map(([x, z]) => ({ x, y: 0, z })));
    this.rinkLights = new FairyLights(K.group, posts.map(([x, z]) => [x, PH, z]), { sag: 2.2, per: 5, bulb: 0.45, halo: 4.5, seed: 21 });
    [[-40, -W / 2 - 26], [40, -W / 2 - 26]].forEach(([x, z], k) => {
      const b = banner(competitors[k % competitors.length].code, 16, { seed: 80 + k });
      b.position.set(x, 0, z);
      K.group.add(b);
    });
  }

  // the gingerbread people, the lights, the candle, the snow and the cat, who watches `look`
  ambient(dt, tt, look = null) {
    this.particles.update(dt);
    this.crowd.update(tt, this.excite);
    this.rinkLights.update(tt); this.windowLights.update(tt);
    this.pane.update(dt, tt);
    const fl = 0.8 + 0.12 * Math.sin(tt * 17) + 0.08 * Math.sin(tt * 31 + 1);
    this.candle.intensity = 900 * fl; this.flame.scale.set(1, fl, 1);
    this.cat.update(tt, dt, look, this.excite);
    // a few flakes of icing-sugar snow drifting down onto the ice
    this.snowT = (this.snowT || 0) - dt;
    if (this.snowT <= 0 && this.ctx.kit.quality.grass > 0.5) {
      this.snowT = 0.09;
      const W = 2 * (R0 + 4 * LANE + 6), Lx = 2 * SX + W;
      this.particles.emit((Math.random() - 0.5) * (Lx + 30), 46, (Math.random() - 0.5) * (W + 20), { vy: -4.5, spread: 0.8, up: 0, color: 0xffffff, size: 1.3, life: 10, alpha: 0.8, grav: 0, grow: 1 });
    }
  }

  dispose() { for (const s of this.skaters) s.fig.dispose(); }

  // on the icing-sugar island in the middle of the rink (in place of the lap board), the gingerbread crowd behind
  ceremonySpot() {
    this.board.visible = false;
    return { x: 0, y: Y + 1, z: 0, style: 'biscuits', gear: 'skate', yaw: 0.25, pitch: 0.16, width: 46 };
  }
}

