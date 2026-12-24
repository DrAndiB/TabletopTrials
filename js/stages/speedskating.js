// The kitchen on a winter night: an oval of ice frozen in a baking tray on the counter, gingerbread people round it,
// the cat at the back, snow outside the window.
import * as THREE from '../../vendor/three.bundle.js';
import { gingerCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { paneWindow, nightSky, FairyLights, Cat } from '../venues.js';
import { Particles, SkidMarks } from '../fx.js';
import { S } from '../dressing.js';
import { TAU } from '../util.js';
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
    this.skaters = [];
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
    K.M.boards({ x0: -258, x1: 258, z0: ZW, z1: 90, w: 7, len: 80, colors: [0xb98552, 0xa9743f, 0xc99862, 0xb27c48, 0x9e6b3a], bevel: 0.12, gap: 0.06, rough: 0.34, seed: 41 });
    // a wall of bottle-green tiles with the window in the middle
    K.M.tiles({ x0: -258, x1: 258, y0: 0, y1: 180, z: ZW, w: 14, h: 7, color: 0x35705f, grout: 0x16302a, vary: 0.3, seed: 4, skip: (x, y) => Math.abs(x) < 58 && y > 46 && y < 118 });
    this.pane = paneWindow(g, { x: 0, y: 82, z: ZW + 0.2, w: 124, h: 76, sky: nightSky(9), frame: 0xf2efe8, snow: K.quality.grass > 0.5 ? 70 : 0, depth: 3.4 });
    // fairy lights along the top of the window
    this.windowLights = new FairyLights(g, [[-70, 124, ZW + 4], [-24, 126, ZW + 4], [24, 126, ZW + 4], [70, 124, ZW + 4]], { sag: 5, per: 6, halo: 6, seed: 12 });
    // a candle on the sill, flickering
    const sill = this.pane.sillY, M = K.M;
    M.place('home/candle', -44, sill, ZW + 5, { ry: 0.4, scale: 0.72 });
    this.candle = new THREE.PointLight(0xff9a3c, 900, 0, 2);
    this.candle.position.set(-44, sill + 12, ZW + 9); g.add(this.candle);
    M.place('xmas/nutcracker', 40, sill, ZW + 4.4, { scale: 0.86 }); M.place('kitchen/lemon', 22, sill, ZW + 4.5, { ry: 0.6, scale: 0.9 });
    // the lamps over the counter (out of shot): two warm pools of light on the ice
    this.lamps = [-48, 48].map((x) => { const l = new THREE.PointLight(0xffb866, 9000, 0, 2); l.position.set(x, 90, 14); g.add(l); return l; });
    // Christmas baking: cocoa with marshmallows, the biscuit jar, rolling pin, flour, the mixer, a gingerbread house
    M.place('kitchen/mug', -124, 0, -70, { ry: 2.4, scale: 1.15 }); K.contact(-124, -70, 7, 7, 0.4);
    M.many('kitchen/marsh', Array.from({ length: 6 }, (_, k) => ({ x: -124.3 + Math.cos(k * 1.3) * 2.4, y: 10.6 + (k % 2) * 0.3, z: -70 + Math.sin(k * 1.3) * 2.4, ry: k, s: 1.5 })));
    M.place('home/jar', -150, 0, -96); K.contact(-150, -96, 11, 11, 0.4);
    M.place('kitchen/mixer', -206, 0, -92, { ry: 0.7 }); K.contact(-206, -92, 20, 20, 0.4);
    M.place('kitchen/rack', -112, 0, 66, { ry: 0.25 });
    M.many('kitchen/cookie1', [[-119, 52], [-108, 55], [-117, 64], [-106, 67], [-114, 77]].map(([x, z], k) => ({ x, y: 1.8, z, ry: k * 2 })));
    M.place('kitchen/pin', 128, 2.9, 62, { ry: 0.5 }); K.contact(128, 62, 22, 6, 0.3, 0.5);
    M.place('kitchen/flourbag', 168, 0, -34, { ry: -0.5 }); M.place('kitchen/eggbox', 172, 0, 18, { ry: -0.3 }); K.contact(172, 18, 13, 16, 0.35, -0.3);
    M.place('kitchen/bowl', 196, 0, -88, { ry: 2.4 }); K.contact(196, -88, 20, 19, 0.4); M.place('kitchen/timer', 158, 0, -76, { ry: 0.3 });
    M.place('kitchen/house1', -86, 1.8, -102, { ry: 0.35, scale: 1.7 }); M.place('kitchen/stollen', 72, 0, -98, { ry: 0.15 }); K.contact(-86, -102, 13, 11, 0.4);
    M.place('home/milk', 104, 0, -108, { ry: 0.3 }); M.many('kitchen/gumdrop', Array.from({ length: 12 }, (_, k) => ({ x: -70 + (k * 37 % 22), y: 0.15, z: -84 - (k * 23 % 9), ry: k, s: 1.4, color: [0xe23b2e, 0xf2c230, 0x2fae5a, 0xf08aa3][k % 4] })));
    // the cat, sitting on the worktop at the back, watching the leader go round
    this.cat = new Cat(M, g, { x: 130, z: -92, ry: -2.45, size: 52 });
  }

  buildTray(K) {
    const g = K.group;
    const W = 2 * (R0 + 4 * LANE + 6), Lx = 2 * SX + W;
    // the baking tray: brushed aluminium with rolled edges
    const alu = { color: 0xd6d9de, metal: 0.9, rough: 0.34 }, px0 = Lx / 2 + 2.3, pz0 = W / 2 + 2.3, bar = (len, rot, pos) => ({ geo: new THREE.CylinderGeometry(0.75, 0.75, len, 10), rot, pos, ...alu });
    K.M.build([{ geo: K.M.box(Lx + 6, 1.2, W + 6, 0.4), pos: [0, 0.6, 0], ...alu },
      ...[-1, 1].flatMap((s) => [{ geo: K.M.box(Lx + 5, 3.4, 0.7, 0.3), pos: [0, 2.1, s * pz0], ...alu }, { geo: K.M.box(0.7, 3.4, W + 5, 0.3), pos: [s * px0, 2.1, 0], ...alu }, bar(Lx + 5, [0, 0, Math.PI / 2], [0, 3.9, s * pz0]), bar(W + 5, [Math.PI / 2, 0, 0], [s * px0, 3.9, 0])]),
      ...[-1, 1].flatMap((s) => [-1, 1].map((t) => ({ geo: new THREE.SphereGeometry(0.78, 12, 8), pos: [s * px0, 3.9, t * pz0], ...alu })))]);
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
      sweets.push({ x, y: Y, z, s: 0.95, ry: bend === 1 ? a : -a, color: cols[(k + bend) % cols.length] });
    }
    K.M.many('gear/sweet', sweets);
    // an icing-sugar island in the middle with the lap board
    K.M.build([{ geo: K.M.box(2 * SX + 18, 1, 2 * R0 - 10, 0.45), color: 0xffffff, rough: 0.9, code: S.snow, pos: [0, Y + 0.5, 0] }], { cast: false });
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
    K.M.build(posts.map(([x, z]) => ({ geo: new THREE.CylinderGeometry(0.35, 0.3, PH, 8), color: 0xe9d3a8, rough: 0.7, code: S.woodUp, pos: [x, PH / 2, z] })));
    this.rinkLights = new FairyLights(K.group, posts.map(([x, z]) => [x, PH, z]), { sag: 2.2, per: 5, bulb: 0.45, halo: 4.5, seed: 21 });
    [[-40, -W / 2 - 26], [40, -W / 2 - 26]].forEach(([x, z], k) => {
      const b = banner(competitors[k % competitors.length].code, 16, { M: K.M, seed: 80 + k });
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
    this.candle.intensity = 900 * fl;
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

