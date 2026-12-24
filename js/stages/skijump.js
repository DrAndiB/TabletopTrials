// The living room on a snowy afternoon: an ironing board leaned on the sofa for an in-run, a ruler on a step stool for a
// take-off table, a mountain of cushions under a duvet for a hill, and a desk fan for the wind.
import * as THREE from '../../vendor/three.bundle.js';
import { crowd, snowCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner, letterBlock } from '../props.js';
import * as P from '../events/skijump-physics.js';
import { S, rugGeometry } from '../dressing.js';
import { Play, closeRoom } from '../play.js';
import { Particles } from '../fx.js';
import { damp, rng, makeNoise2D } from '../util.js';
import { paneWindow, snowSky, FairyLights, ChristmasTree } from '../venues.js';

export const HILL_Z = 22;            // the hill is 44 wide (z from -22 to 22)
export const OUTRUN_X = 166;         // where the baking tray starts
export const TRAY_Y = 1.1;
const BOARD_W = 34, BOARD_TH = 2.6, BOARD_OVER = 20;   // ironing board width, thickness, overhang above the top
const TRACK_Z = 0.55;         // the ski tracks sit under the figurine's feet
// top of the ironing board at a given x (the board's straight part, extended above the start)
const boardY = (x) => P.T0.y + (P.T0.x - x) * Math.tan(-P.BOARD.ang);

// the woolly rug under the hill and the outrun (330 x 130 at (120, -6)): stand on it, or on the floor
const RUG = 0.36;
const groundY = (x, z) => (Math.abs(x - 120) < 164 && Math.abs(z + 6) < 64 ? RUG : 0);

export class LivingRoomStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // a snowy December afternoon: cool light from the window, the tree lights glowing warm
    R.setLighting({
      sunDir: [-0.35, 0.8, -0.75], sunColor: 0xdce6ff, sunIntensity: 1.8,
      hemiSky: 0xd4def4, hemiGround: 0x5c4f45, hemiIntensity: 0.58,
      envIntensity: 0.42, exposure: 0.92, background: 0x1c2130, shadowRadius: 4,
    });
    this.noise = makeNoise2D(17); this.jumpers = []; this.fanAim = 0;
    this.buildRoom(K);
    this.buildSofa(K);
    this.buildInrun(K);
    this.buildHill(K);
    this.buildOutrun(K);
    this.buildFan(K);
    this.buildJudges(K);
    this.buildCrowd(K, competitors);
    this.particles = new Particles(K.group, 900);
    this.particles.setScale(R.renderer.domElement.height * 0.9);

    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('ski');
      const holder = new THREE.Group();
      holder.add(fig.root);
      fig.root.rotation.y = Math.PI / 2;
      K.group.add(holder);
      const home = { x: 262 + i * 10, z: -18 - (i % 2) * 6 };
      holder.position.set(home.x, groundY(home.x, home.z), home.z); fig.root.rotation.y = 0.4;
      this.jumpers.push({ c, fig, holder, i, home, idle: this.r() * 10 });
    });
    this.me = this.jumpers.find((j) => j.c.human);
    closeRoom(K, [{ x: 440, z: 60, ry: -Math.PI / 2, w: 420 }, { x: -340, z: 60, ry: Math.PI / 2, w: 420 }], { h: 260, paper: this.paper, skirt: 10 });
  }

  buildRoom(K) {
    const g = K.group;
    // floorboards along the jump
    const M = K.M, WZ = -125, r = rng(12);
    M.boards({ x0: -340, x1: 440, z0: WZ, z1: 160, w: 11, len: 170, colors: [0x9a7050, 0x8d6444, 0xa87c5a, 0x825a3c, 0xa0764f], seed: 33 });
    // a woolly rug under the landing hill and the outrun, knitted in strips, with tassels at both ends
    const wool = { code: S.wool, rough: 1 }, D = 130 / 6;
    M.build([...[0xe9e0d2, 0xa9c6dd, 0xe9e0d2, 0xcdb3d6, 0xe9e0d2, 0xb7d6ba].map((color, k) => ({ geo: rugGeometry(330, D - 0.4, RUG / 1.5, 1.2), color, pos: [120, 0, -71 + (k + 0.5) * D], ...wool })),
      ...[-1, 1].flatMap((s) => Array.from({ length: 40 }, (_, k) => ({ geo: M.box(4.4, 0.3, 1.1, 0.12), color: 0xe9e0d2, pos: [120 + s * 167, 0.17, -69.4 + k * 3.25], rot: [0, Math.sin(k * 5) * 0.2, 0], ...wool })))], { cast: false });
    // the wall: pale winter wallpaper
    this.paper = K.TX.toTexture(M.leafPaper({ bg: '#b3c5d8', ink: '#c4d3e2', dot: '#eef4fa' }));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(780, 260), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(M.leafPaper({ bg: '#b3c5d8', ink: '#c4d3e2', dot: '#eef4fa' }), { repeat: [780 / 62, 260 / 62] }), roughness: 0.95 }));
    wall.position.set(50, 130, WZ); wall.receiveShadow = true; g.add(wall);
    M.skirting({ x0: -340, x1: 440, z: WZ, h: 10 });
    // the window: snow falling on the hills outside, fairy lights along the top
    const wx = 70, wy = 125, ww = 120, wh = 92;
    this.pane = paneWindow(g, { x: wx, y: wy, z: WZ + 0.2, w: ww, h: wh, sky: snowSky(12), frame: 0xf6f2ea, snow: K.quality.grass > 0.5 ? 90 : 0, depth: 3 });
    this.winLights = new FairyLights(g, [[wx - 72, wy + 52, WZ + 4], [wx - 24, wy + 55, WZ + 4], [wx + 24, wy + 55, WZ + 4], [wx + 72, wy + 52, WZ + 4]], { sag: 5, per: 6, halo: 6, seed: 33 });
    M.curtains({ x: wx, z: WZ + 6, top: wy + wh / 2 + 12, bottom: 9, gap: wx + 6, color: 0xc8553d });
    M.place('living/radiator', wx, 6, WZ + 6); K.contact(wx, WZ + 7, 32, 6, 0.35);
    // pictures, a floor lamp by the sofa
    const slope = (sky, hills) => (c, w2, h2) => { c.fillStyle = sky; c.fillRect(0, 0, w2, h2); hills.forEach(([col, y0, a, f], k) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h2); for (let x = 0; x <= w2; x += 6) c.lineTo(x, h2 * (y0 + a * Math.sin(x / w2 * f + k * 2))); c.lineTo(w2, h2); c.fill(); }); c.fillStyle = '#2f5a48'; for (let k = 0; k < 7; k++) { const x = w2 * (0.1 + k * 0.13), y = h2 * (0.78 + 0.05 * Math.sin(k * 3)), s = h2 * 0.09; c.beginPath(); c.moveTo(x, y - s * 2.2); c.lineTo(x + s, y); c.lineTo(x - s, y); c.fill(); } };
    M.picture({ x: -84, y: 132, z: WZ, w: 52, h: 38, color: 0x8a5f3a, draw: slope('#f3d9b8', [['#c9d7e6', 0.42, 0.12, 5], ['#e4edf6', 0.58, 0.07, 7], ['#fbfdff', 0.74, 0.05, 4]]) });
    M.picture({ x: 350, y: 130, z: WZ, w: 40, h: 52, color: 0xf0e6d2, draw: slope('#9cc0dc', [['#7fa0c0', 0.5, 0.14, 6], ['#dfeaf4', 0.66, 0.08, 5], ['#ffffff', 0.8, 0.04, 8]]) });
    M.place('living/floorlamp', -142, 0, -92); K.contact(-142, -92, 15, 15, 0.4);
    // the Christmas tree in the corner, with a warm glow round it
    this.tree = new ChristmasTree(K.M, g, { x: 262, z: -88, h: 100, seed: 6 });
    const glow = new THREE.PointLight(0xffb35c, 2600, 0, 2); glow.position.set(262, 60, -60); g.add(glow);
    // paper snowflakes on the window and the wall
    const fc = K.TX.makeCanvas(128), f = fc.getContext('2d');
    f.translate(64, 64); f.fillStyle = '#ffffff';
    for (let a = 0; a < 6; a++) {
      f.save(); f.rotate(a * Math.PI / 3);
      f.fillRect(-3, -58, 6, 58);
      for (const yy of [-22, -38]) { f.save(); f.translate(0, yy); f.rotate(0.7); f.fillRect(-2, -14, 4, 14); f.restore(); f.save(); f.translate(0, yy); f.rotate(-0.7); f.fillRect(-2, -14, 4, 14); f.restore(); }
      f.restore();
    }
    f.beginPath(); f.arc(0, 0, 9, 0, Math.PI * 2); f.fill();
    const flakes = [-136, -40, -22, 38, 54, 90, 104, 168, 188, 206, 300, 392].map((x) => ({ x, y: 84 + r() * 78, z: WZ + 1.4, rz: r() * 3, s: 6 + r() * 4 }));
    const flakeMat = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(fc, { wrap: false }), transparent: true, alphaTest: 0.3, roughness: 0.9, side: THREE.DoubleSide });
    K.instances(new THREE.PlaneGeometry(2, 2), flakeMat, flakes, { cast: false });
  }

  buildSofa(K) {
    const g = K.group;
    // a big velvet sofa: its arm, with a pile of cushions on it, holds up the top of the ironing board
    const M = K.M, AX = -102;                       // the arm next to the in-run
    M.many('living/sofa', [{ x: AX - 108, y: 0, z: 2, sx: 0.9, sy: 1.017, sz: 1.12, color: 0x3a8a83 }]);
    K.contact(AX - 108, 0, 112, 50, 0.45);
    // a folded blanket and two cushions, up to the underside of the board
    const top = boardY(AX) - BOARD_TH - 0.6, blanketH = 6.4, pilH = (top - 60 - blanketH) / 2;
    M.place('living/blanket', AX + 1, 60, 1, { scale: 1 });
    M.many('living/cushion40', [
      { x: AX + 2, y: 60 + blanketH + pilH / 2 - 0.4, z: 1, ry: 0.08, sx: 0.96, sy: (pilH + 0.8) / 13.4, sz: 0.94, color: 0xefe2cc },
      { x: AX + 1, y: 60 + blanketH + pilH * 1.5, z: -1, ry: -0.06, sx: 0.92, sy: (pilH + 0.8) / 13.4, sz: 0.9, color: 0xe0ab3c },
      { x: AX - 176, y: 62, z: -4, rx: 1.2, ry: 0.2, rz: 0.1, sx: 0.95, sy: 0.95, sz: 0.95, color: 0xc4655a }]);
  }

  buildInrun(K) {
    const g = K.group;
    // the ironing board: a long board with a pointed nose, in a cheerful cover with two flour tracks
    const L = P.BOARD.len + BOARD_OVER, W = BOARD_W, nose = 26;
    const sh = new THREE.Shape();
    sh.moveTo(0, -W / 2);
    sh.lineTo(-(L - nose), -W / 2);
    sh.bezierCurveTo(-(L - nose * 0.35), -W / 2, -L, -W * 0.18, -L, 0);
    sh.bezierCurveTo(-L, W * 0.18, -(L - nose * 0.35), W / 2, -(L - nose), W / 2);
    sh.lineTo(0, W / 2);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: BOARD_TH, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.6, bevelSegments: 2, curveSegments: 16 });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -BOARD_TH, 0);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, -pos.getX(i) / L, (pos.getZ(i) + W / 2) / W);
    const cc = K.TX.makeCanvas(1024, 256), c = cc.getContext('2d');
    c.fillStyle = '#9fd0e8'; c.fillRect(0, 0, 1024, 256);
    const rr = rng(8);
    for (let k = 0; k < 140; k++) {
      // little paper boats and dots
      const x = rr() * 1024, y = rr() * 256;
      c.fillStyle = k % 3 ? 'rgba(255,255,255,0.75)' : 'rgba(242,194,48,0.85)';
      c.beginPath(); c.arc(x, y, 3 + rr() * 4, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = '#2f6fa8'; c.lineWidth = 8; c.setLineDash([22, 12]); c.strokeRect(6, 6, 1012, 244); c.setLineDash([]);
    const img = c.getImageData(0, 0, 1024, 256), d = img.data;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 1024; x++) { const k = (y * 1024 + x) * 4, v = 0.93 + 0.07 * ((x + y) % 2) + (this.noise.noise(x * 0.25, y * 0.25) - 0.5) * 0.08; d[k] *= v; d[k + 1] *= v; d[k + 2] *= v; }
    c.putImageData(img, 0, 0);
    const coverM = new THREE.MeshPhysicalMaterial({ map: K.TX.toTexture(cc, { wrap: false }), roughness: 0.9, sheen: 0.4, sheenColor: 0xffffff });
    const edgeM = K.std({ color: 0xdfe6ea, roughness: 0.6 });
    const board = new THREE.Group();
    const top = new THREE.Mesh(geo, [coverM, edgeM]);
    top.castShadow = true; top.receiveShadow = true;
    board.add(top);
    // the folded metal legs underneath
    const tube = K.metal(0xc8ccd2, 0.35);
    for (const z of [-9, 9]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, L * 0.7, 8), tube);
      m.rotation.z = Math.PI / 2; m.position.set(-L * 0.45, -BOARD_TH - 1.2, z); m.castShadow = true;
      board.add(m);
    }
    // flour tracks: two thin white strips under the skis
    const trackM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
    const tg = new THREE.PlaneGeometry(L - nose - 6, 0.55); tg.rotateX(-Math.PI / 2);
    for (const z of [-TRACK_Z, TRACK_Z]) { const m = new THREE.Mesh(tg, trackM); m.position.set(-(L - nose - 6) / 2, 0.03, z); m.receiveShadow = true; board.add(m); }
    board.position.set(P.T0.x, P.T0.y, 0);
    board.rotation.z = P.BOARD.ang;
    g.add(board);
    // the ruler (take-off table), taped green, and gold at the very end: that is where to jump
    const rlen = P.TABLE.len + 1;
    const rc = K.TX.makeCanvas(512, 64), r2 = rc.getContext('2d');
    r2.fillStyle = '#e8cf8f'; r2.fillRect(0, 0, 512, 64);
    r2.fillStyle = '#2b2622';
    for (let k = 0; k <= 170; k++) { const x = 6 + k * 2.95; r2.fillRect(x, 0, 1.6, k % 10 === 0 ? 22 : k % 5 === 0 ? 15 : 9); if (k % 10 === 0 && k < 170) { r2.font = '12px Rubik, sans-serif'; r2.fillText(String(k / 10), x + 2, 36); } }
    const zonePx = (P.GOLD / rlen) * 512;
    r2.fillStyle = 'rgba(53,181,102,0.9)'; r2.fillRect(0, 0, 512 - zonePx, 64);
    r2.fillStyle = '#ffc21a'; r2.fillRect(512 - zonePx, 0, zonePx, 64);
    r2.fillStyle = 'rgba(255,255,255,0.85)'; r2.fillRect(0, 28, 512 - zonePx, 3); r2.fillRect(0, 34, 512 - zonePx, 3);
    const rulerTop = new THREE.MeshPhysicalMaterial({ map: K.TX.toTexture(rc, { wrap: false }), roughness: 0.4, clearcoat: 0.5 });
    const ruler = new THREE.Mesh(new THREE.BoxGeometry(rlen, 0.5, 7), [K.paint(0xd9bb73), K.paint(0xd9bb73), rulerTop, K.paint(0xd9bb73), K.paint(0xd9bb73), K.paint(0xd9bb73)]);
    const tAng = P.TABLE.ang;
    ruler.position.set(P.EDGE.x - Math.cos(tAng) * rlen / 2 + Math.sin(tAng) * 0.25, P.EDGE.y - Math.sin(tAng) * rlen / 2 - Math.cos(tAng) * 0.25, 0);
    ruler.rotation.z = tAng;
    ruler.castShadow = true; ruler.receiveShadow = true;
    g.add(ruler);
    // the green starts on the board already
    const early = P.GREEN - P.TABLE.len;
    const yt = new THREE.Mesh(new THREE.PlaneGeometry(early, 7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x35b566, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 }));
    yt.position.set(-early / 2, 0.02, 0); yt.receiveShadow = true;
    board.add(yt);
    // a wooden step stool with a thin book on top holds up the board's end and the ruler
    const stoolX = -17.6, stoolTop = P.EDGE.y - 2.9, k0 = (stoolTop - 2.5) / 44;
    K.M.many('home/stepstool', [{ x: stoolX, z: 7 * k0, sx: 0.8, sy: k0, sz: k0 }]);
    K.M.many('gear/booklie', [{ x: stoolX + 1, y: stoolTop - 2.5, z: 0, ry: 0.06, sx: 1.08, sy: 2.5 / 2.7, sz: 1, color: 0xb5473a }]);
    K.contact(stoolX, 4, 18, 18, 0.4);
    // letter blocks on the floor by the stool
    const words = [['S', 'K', 'I', 'J', 'U', 'M'], ['H', 'O', 'P', 'Z', 'O', 'O'], ['W', 'H', 'E', 'E', 'E', 'E']];
    words.forEach((wd, k) => {
      const b = letterBlock(wd, 5.2, 21 + k);
      b.position.set(-44 + k * 6.5, 2.6 + (k === 2 ? 5.2 : 0), -26 + (k === 2 ? -3.25 : 0));
      if (k === 2) b.position.x = -40.75;
      b.rotation.y = (this.r() - 0.5) * 0.5;
      g.add(b);
    });
    // the start bar: a pencil across the top of the board, on two erasers
    const sp = P.inrunAt(P.START_S - 2.4);
    K.M.many('gear/javelin', [{ x: sp.x, y: sp.y + 2.2, z: 0, ry: Math.PI / 2, sx: (BOARD_W + 4) / 12, sy: 1.5, sz: 1.5, color: 0xf2c230 }]);
    for (const zz of [-BOARD_W / 2 + 2.6, BOARD_W / 2 - 2.6]) K.M.place('gear/eraser', sp.x, sp.y + 0.05, zz, { rz: P.BOARD.ang });
  }

  buildHill(K) {
    const g = K.group;
    // body: the hill profile extruded across, with soft edges
    const shape = new THREE.Shape();
    // the bevel grows the shape outwards, so trace the profile that much lower: the surface stays on hillY
    const BV = 0.5, END = P.HILL_END + 6;
    shape.moveTo(-1, 0);
    shape.lineTo(-1, P.hillY(0) - 0.5 - BV);
    for (let x = 0; x <= END - 2; x += 2) shape.lineTo(x, Math.max(P.hillY(x) - BV, 0.05));
    shape.lineTo(END, 0.05);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: HILL_Z * 2 - 2, bevelEnabled: true, bevelThickness: 1, bevelSize: BV, bevelSegments: 3, curveSegments: 4, steps: 1 });
    geo.translate(0, 0, -HILL_Z + 1);
    // world-space UVs so the sheet texture doesn't stretch
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + pos.getZ(i) * 0.3) / 50, (pos.getY(i) + pos.getZ(i)) / 50);
    const wh = K.TX.noiseField(512, { seed: 44, period: 6, oct: 4, sx: 1, sy: 0.4 });
    const sheetN = K.TX.toTexture(K.TX.normalFromHeight(wh, 512, 512, 3.5), { srgb: false, repeat: [1, 1] });
    const sheet = new THREE.MeshStandardMaterial({ color: 0xedf0f5, roughness: 0.9, normalMap: sheetN, normalScale: new THREE.Vector2(0.7, 0.7) });
    // the sides are a duvet in a snowflake print, draped over the cushions underneath
    const dc = K.TX.makeCanvas(256), dg = dc.getContext('2d');
    dg.fillStyle = '#8fb3d9'; dg.fillRect(0, 0, 256, 256);
    dg.fillStyle = 'rgba(255,255,255,0.8)';
    const dr = rng(5);
    for (let k = 0; k < 18; k++) {
      const x = dr() * 256, y = dr() * 256, sz = 7 + dr() * 6;
      dg.save(); dg.translate(x, y);
      for (let a = 0; a < 6; a++) { dg.rotate(Math.PI / 3); dg.fillRect(-1.2, 0, 2.4, sz); }
      dg.restore();
    }
    dg.fillStyle = 'rgba(255,255,255,0.35)';
    for (let y = 0; y < 256; y += 32) dg.fillRect(0, y, 256, 3);
    const duvet = new THREE.MeshPhysicalMaterial({ map: K.TX.toTexture(dc, { repeat: [1, 1] }), normalMap: sheetN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.9, sheen: 0.5, sheenRoughness: 0.6, sheenColor: 0xffffff });
    const hill = new THREE.Mesh(geo, [duvet, sheet]);
    hill.castShadow = true; hill.receiveShadow = true;
    g.add(hill);
    // sofa cushions peeking out from under the duvet at the back and the foot of the hill
    K.M.many('living/cushion40', [[14, 7.6, 40, 15.2, 30, -HILL_Z - 2, 0x3a8a83], [15, 22.4, 38, 15.2, 28, -HILL_Z - 2, 0xe0ab3c], [57, 5.8, 42, 11.6, 30, -HILL_Z - 3, 0xc4655a], [55, 16.8, 40, 11.6, 28, -HILL_Z - 3, 0x3a8a83], [101, 5.2, 40, 10.4, 27, -HILL_Z - 11, 0xefe2cc]]
      .map(([x, y, w, h, d2, z, color], k) => ({ x, y: y + 0.6, z, ry: (this.r() - 0.5) * 0.2 + (k % 2) * 0.05, sx: w / 40.8, sy: h / 13.6, sz: d2 / 40.8, color })));
    // flour sparkle on the surface
    const n = 3800, pts = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const x = this.r() * (P.HILL_END - 4); pts[k * 3] = x; pts[k * 3 + 1] = P.hillY(x) + 0.15; pts[k * 3 + 2] = (this.r() - 0.5) * (HILL_Z * 2 - 2); }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    g.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.24, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false })));
    // distance lines in coloured tape, the K-line in red, and number cards on toothpicks
    const lines = [[70, '#3d7bd9'], [80, '#3d7bd9'], [90, '#e23b2e'], [100, '#3d7bd9'], [110, '#3d7bd9'], [120, '#3d7bd9'], [130, '#3d7bd9'], [140, '#3d7bd9']];
    const stripGeo = new THREE.BoxGeometry(1, 0.15, HILL_Z * 2 - 1);
    const cardGeo = new THREE.PlaneGeometry(7, 4.8);
    const pick = new THREE.CylinderGeometry(0.15, 0.15, 8, 6);
    const pickM = new THREE.MeshStandardMaterial({ color: 0xe9d3a8, roughness: 0.8 });
    for (const [m, col] of lines) {
      const x = P.xAtMetres(m), y = P.hillY(x), a = Math.atan(P.hillSlope(x));
      const s = new THREE.Mesh(stripGeo, K.paint(col, { roughness: 0.6, clearcoat: 0.2 }));
      s.scale.x = m === 90 ? 2.4 : 1.4;
      s.position.set(x, y + 0.14, 0); s.rotation.z = a;
      s.receiveShadow = true;
      g.add(s);
      const cc = K.TX.makeCanvas(128, 88), c = cc.getContext('2d');
      c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 128, 88);
      c.fillStyle = col; c.font = '52px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(m === 90 ? 'K90' : String(m), 64, 48);
      const card = new THREE.Mesh(cardGeo, new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc, { wrap: false }), roughness: 0.9, side: THREE.DoubleSide }));
      card.position.set(x, y + 8.5, -HILL_Z - 1.5); card.rotation.y = 0.15;
      card.castShadow = true;
      g.add(card);
      const tp = new THREE.Mesh(pick, pickM); tp.position.set(x, y + 4, -HILL_Z - 1.5); g.add(tp);
    }
    // the yellow measuring tape along the front edge of the hill, in metres
    const arcMax = P.arcTo(P.HILL_END - 6);
    const tc = K.TX.makeCanvas(4096, 64), t = tc.getContext('2d');
    t.fillStyle = '#f2cf3d'; t.fillRect(0, 0, 4096, 64);
    t.fillStyle = '#2b2622'; t.textAlign = 'center';
    const mMax = arcMax * P.M_PER_UNIT;
    for (let m = 0; m <= mMax; m += 1) {
      const x = (m / mMax) * 4096;
      t.fillRect(x - 1.5, 0, 3, m % 10 === 0 ? 30 : m % 5 === 0 ? 20 : 11);
      if (m % 10 === 0 && m > 0) { t.font = '28px "Lilita One", Impact, sans-serif'; t.fillText(String(m), x, 58); }
    }
    const tape = [];
    const N = 160;
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * arcMax;
      let x = 0; while (P.arcTo(x) < a && x < 200) x += 0.1;
      tape.push([x, P.hillY(x), a / arcMax]);
    }
    const tp = new Float32Array((N + 1) * 2 * 3), tuv = new Float32Array((N + 1) * 2 * 2), idx = [];
    tape.forEach(([x, y, u], k) => {
      const zz = HILL_Z - 0.4;
      tp.set([x, y + 0.12, zz, x, y + 0.12, zz - 3], k * 6);
      tuv.set([u, 1, u, 0], k * 4);
      if (k < N) idx.push(k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 1, k * 2 + 2, k * 2 + 3);
    });
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(tuv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
    const tapeMesh = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: K.TX.toTexture(tc, { wrap: false }), roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    tapeMesh.receiveShadow = true;
    g.add(tapeMesh);
    // cotton-wool drifts around the bottom
    const drift = [];
    const r = this.r;
    for (let k = 0; k < 56; k++) {
      const side = k % 2 ? 1 : -1;
      const x = -8 + r() * 190;
      drift.push({ x, y: 1.2 + r() * 1.8, z: side * (HILL_Z + 2 + r() * 6), s: 2.2 + r() * 3.4, sy: 0.7 + r() * 0.3 });
    }
    K.M.many('gear/cottonball', drift.map((o, k) => ({ ...o, ry: k, s: o.s * 1.08, sy: o.s * o.sy * 1.15 })), { cast: false });
  }

  buildOutrun(K) {
    const g = K.group;
    // a baking tray dusted with flour
    const L = 84, W = 40;
    const alu = { color: 0xcfd3d9, metal: 0.9, rough: 0.34 }, cx = OUTRUN_X + L / 2, rail = (len, rot, pos) => ({ geo: new THREE.CylinderGeometry(0.5, 0.5, len, 10), rot, pos, ...alu });
    K.M.build([{ geo: K.M.box(L, 0.5, W, 0.15), pos: [cx, 0.34, 0], ...alu }, ...[-1, 1].flatMap((s) => [{ geo: K.M.box(L, 2, 0.6, 0.2), pos: [cx, 1.1, s * W / 2], ...alu }, rail(L, [0, 0, Math.PI / 2], [cx, 2.2, s * W / 2])]),
      { geo: K.M.box(0.6, 2, W, 0.2), pos: [OUTRUN_X + L, 1.1, 0], ...alu }, rail(W, [Math.PI / 2, 0, 0], [OUTRUN_X + L, 2.2, 0]), ...[-1, 1].map((s) => ({ geo: new THREE.SphereGeometry(0.55, 12, 8), pos: [OUTRUN_X + L, 2.2, s * W / 2], ...alu }))]);
    const fc = K.TX.makeCanvas(512, 256), f = fc.getContext('2d');
    for (let k = 0; k < 1400; k++) { const r = this.r; f.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; const rad = 2 + r() * 10; f.beginPath(); f.arc(r() * 512, r() * 256, rad, 0, Math.PI * 2); f.fill(); }
    const flour = new THREE.Mesh(new THREE.PlaneGeometry(L - 1, W - 1), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(fc, { wrap: false }), transparent: true, roughness: 1, depthWrite: false }));
    flour.rotation.x = -Math.PI / 2; flour.position.set(OUTRUN_X + L / 2, TRAY_Y - 0.55 + 0.06, 0);
    g.add(flour);
    K.contact(OUTRUN_X + L / 2, 0, L * 0.55, W * 0.6, 0.3);
  }

  buildFan(K) {
    const g = K.group;
    const fan = new THREE.Group();
    fan.position.set(128, 0, -62);
    fan.scale.setScalar(2.1);
    g.add(fan);
    const M = K.M; fan.userData.live = true;
    M.place('xmas/fanbase', 0, 0, 0, { parent: fan });
    const head = this.fanHead = new THREE.Group();
    head.position.y = 14.2;
    head.rotation.y = -Math.PI / 2;   // faces -x, blowing towards the take-off
    fan.add(head);
    M.place('xmas/fanmotor', 0, 0, 0, { parent: head });
    // the wire guard: a dome in front, a flatter one behind
    const chrome = { color: 0xe4e7ec, metal: 1, rough: 0.2 }, GZ = 3.9, GR = 6.4, wires = [], ring = (r, z, t) => wires.push({ geo: new THREE.TorusGeometry(r, t, 6, 48), pos: [0, 0, z], ...chrome });
    ring(GR, 0, 0.24); ring(GR - 0.1, -1.5, 0.16);
    for (const [r, z] of [[5.2, 0.65], [3.8, 1.2], [2.4, 1.55], [1.1, 1.72]]) { ring(r, z, 0.09); ring(r, -1.5 - z * 0.35, 0.08); }
    for (let i = 0; i < 18; i++) for (const [z0, z1] of [[1.75, 0], [-2.1, -1.5]]) {
      const a = (i / 18) * Math.PI * 2, len = Math.hypot(GR - 1, z1 - z0), tilt = Math.atan2(z1 - z0, GR - 1), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a - Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt));
      wires.push({ geo: new THREE.CylinderGeometry(0.07, 0.07, len, 4).applyQuaternion(q), pos: [Math.cos(a) * (GR + 1) / 2, Math.sin(a) * (GR + 1) / 2, (z0 + z1) / 2], ...chrome });
    }
    const guard = M.build(wires, { parent: head, z: GZ }); guard.castShadow = false;
    const blades = this.fanBlades = new THREE.Group();
    blades.position.z = 3.3;
    head.add(blades);
    M.place('xmas/rotor', 0, 0, 0, { parent: blades });
    // a ribbon tied to the guard shows the wind
    const rg = new THREE.PlaneGeometry(1.4, 12, 1, 16);
    rg.translate(0, -6, 0);
    this.ribbonBase = Float32Array.from(rg.attributes.position.array);
    this.ribbon = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0xe23b2e, roughness: 0.8, side: THREE.DoubleSide }));
    this.ribbon.position.set(0, GR, GZ + 0.6); this.ribbon.scale.setScalar(0.69);
    this.ribbon.rotation.x = Math.PI / 2 - 0.3;
    head.add(this.ribbon);
    K.contact(128, -62, 14, 14, 0.4);
  }

  buildJudges(K) {
    const g = K.group;
    // a shoe box with a cardboard sign and five plush judges on top
    const bx = 184, bz = -46;
    const cc = K.TX.makeCanvas(512, 128), c = cc.getContext('2d');
    c.fillStyle = '#1f1a17'; c.font = '92px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('JUDGES', 256, 68);
    const card = { code: S.card, rough: 0.9 };
    K.M.build([{ geo: K.M.box(45, 11, 15.4, 0.3), pos: [0, 5.5, 0], color: 0xb98b56, ...card }, { geo: K.M.box(46.4, 4, 16.8, 0.4), pos: [0, 12, 0], color: 0xc99a62, ...card }], { x: bx, z: bz });
    const print = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc, { wrap: false }), roughness: 0.9, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); print.position.set(bx, 5, bz + 7.75); g.add(print);
    K.contact(bx, bz, 26, 10, 0.4);
    const kinds = ['bear', 'bunny', 'cat', 'elephant', 'duckling'];
    this.panel = crowd(g, kinds.map((kind, k) => ({ kind, x: bx - 18 + k * 9, y: 14, z: bz + 1, ry: -0.2, size: 8 })), 70);
    this.judges = kinds.map((kind, k) => {
      // a number card on a stick, hidden until the scores go up
      const cv = K.TX.makeCanvas(128, 96);
      const tex = K.TX.toTexture(cv, { wrap: false });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.5), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 5, 6), new THREE.MeshStandardMaterial({ color: 0xe9d3a8 }));
      const holder = new THREE.Group();
      card.position.y = 5.2; stick.position.y = 2.5;
      holder.add(card, stick);
      holder.position.set(bx - 18 + k * 9 + 2, 14 + 7, bz + 3.5);
      holder.scale.setScalar(0.001);
      card.castShadow = true;
      g.add(holder);
      return { cv, tex, holder, up: 0 };
    });
  }

  setJudgeCards(scores, dropped) {
    this.judges.forEach((j, k) => {
      const g = j.cv.getContext('2d');
      g.fillStyle = dropped.includes(k) ? '#e6dfd2' : '#fffdf6'; g.fillRect(0, 0, 128, 96);
      g.strokeStyle = '#1f1a17'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 90);
      g.fillStyle = dropped.includes(k) ? '#8a8178' : '#1f1a17';
      g.font = '58px "Lilita One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(scores[k].toFixed(1), 64, 52);
      j.tex.needsUpdate = true;
    });
  }

  buildCrowd(K, competitors) {
    const g = K.group;
    const spots = [];
    // plush fans on a row of books behind the hill, around the outrun and on the sofa
    const lying = [], cols = [0x8a3b3b, 0x2f5f86, 0x5f8038, 0xe0aa38, 0x7a4fa8];
    for (let k = 0; k < 5; k++) {
      const z = -66 + (k % 2) * 3;
      for (let j = 0; j < 2; j++) lying.push({ x: 10 + k * 36, y: 2.5 * j, z, ry: (this.r() - 0.5) * 0.12 + (j ? 0 : Math.PI), sx: (35 - j) / 23.2, sy: 2.5 / 2.7, sz: (20 - j) / 17, color: cols[(k + j * 2) % 5] });
      spots.push({ x: 2 + k * 36, y: 5, z: -66, ry: 0.2, size: 10 }, { x: 17 + k * 36, y: 5, z: -67, ry: -0.1, size: 11 });
    }
    K.M.many('gear/booklie', lying, { cast: 'box' });
    for (let k = 0; k < 6; k++) { const x = 248 + k * 15 + this.r() * 4, z = -34 - (k % 2) * 7; spots.push({ x, y: groundY(x, z), z, ry: -0.2 + this.r() * 0.4, size: 11 + this.r() * 2 }); }
    for (let k = 0; k < 3; k++) spots.push({ x: -150 - k * 15, y: 43.2, z: 8 + (k % 2) * 6, ry: 0.5, size: 13 });
    // the crowd: a gang of snowmen in woolly scarves
    this.crowd = snowCrowd(g, spots, 23);
    const codes = competitors.map((c) => c.code);
    [[211, -66], [322, -50], [-40, -60], [100, -86]].forEach(([x, z], k) => {
      const b = banner(codes[k % codes.length], 15, { M: K.M, seed: 40 + k });
      b.position.set(x, groundY(x, z), z); b.rotation.y = (this.r() - 0.5) * 0.3;
      g.add(b);
    });
  }

  // the fan, the ribbon, the judges' cards, the snowmen and the lights. blow 0..1: how hard the fan is working
  ambient(dt, tt, blow = 0) {
    this.particles.update(dt);
    this.fanAim = damp(this.fanAim, blow, 6, dt);
    this.fanBlades.rotation.z -= dt * (26 + this.fanAim * 30);
    this.fanHead.rotation.y = -Math.PI / 2 + Math.sin(tt * 0.6) * 0.45 * (1 - this.fanAim) - 0.35 * this.fanAim;
    const pos = this.ribbon.geometry.attributes.position, B = this.ribbonBase, strength = 1 + this.fanAim * 0.8;
    for (let i = 0; i < pos.count; i++) { const y = B[i * 3 + 1]; pos.setZ(i, Math.sin(-y * 0.9 + tt * 14) * 0.6 * (-y / 12) * strength); }
    pos.needsUpdate = true;
    this.panel.update(tt, this.judges[0].up ? 0.25 : 0);
    for (const j of this.judges) { j.holder.scale.setScalar(damp(j.holder.scale.x, j.up ? 1 : 0.001, j.up ? 9 : 14, dt)); }
    this.crowd.update(tt, this.excite);
    this.tree.update(tt); this.winLights.update(tt); this.pane.update(dt, tt);
  }

  dispose() { for (const j of this.jumpers) j.fig.dispose(); }

  // on a stack of presents in front of the snowmen and the Christmas tree
  ceremonySpot() { return { x: 268, y: RUG, z: -20, style: 'gifts', gear: 'ski', yaw: 0.12, pitch: 0.14, width: 64 }; }
}

