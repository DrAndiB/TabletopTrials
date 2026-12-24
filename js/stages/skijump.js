// The living room on a snowy afternoon: an ironing board leaned on the sofa for an in-run, a ruler on a step stool for a
// take-off table, a mountain of cushions under a duvet for a hill, and a desk fan for the wind.
import * as THREE from '../../vendor/three.bundle.js';
import { Figurine } from '../figurine.js';
import { banner, letterBlock, stuffedAnimal } from '../props.js';
import * as P from '../events/skijump-physics.js';
import { Play, closeRoom } from '../play.js';
import { Particles } from '../fx.js';
import { damp, rng, makeNoise2D } from '../util.js';
import { paneWindow, snowSky, FairyLights, snowCrowd, ChristmasTree } from '../venues.js';

export const HILL_Z = 22;            // the hill is 44 wide (z from -22 to 22)
export const OUTRUN_X = 166;         // where the baking tray starts
export const TRAY_Y = 1.1;
const BOARD_W = 34, BOARD_TH = 2.6, BOARD_OVER = 20;   // ironing board width, thickness, overhang above the top
const TRACK_Z = 0.55;         // the ski tracks sit under the figurine's feet
// top of the ironing board at a given x (the board's straight part, extended above the start)
const boardY = (x) => P.T0.y + (P.T0.x - x) * Math.tan(-P.BOARD.ang);

// the woolly rug under the hill and the outrun (330 x 130 at (120, -6), 1.2 thick): stand on it, or on the floor
const groundY = (x, z) => (Math.abs(x - 120) < 164 && Math.abs(z + 6) < 64 ? 1.2 : 0);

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
    closeRoom(K, [{ x: 440, z: 60, ry: -Math.PI / 2, w: 420 }, { x: -340, z: 60, ry: Math.PI / 2, w: 420 }], { h: 260, color: 0xbcc9d8, skirt: 10 });
  }

  fabric(K, { base = '#d9c7a8', stripe = null, check = null, dots = null, seed = 1 } = {}) {
    const c = K.TX.makeCanvas(256), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    if (check) { g.fillStyle = check; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2 === 0) g.fillRect(x * 32, y * 32, 32, 32); g.globalAlpha = 0.5; for (let k = 0; k < 8; k++) { g.fillRect(k * 32, 0, 32, 256); } g.globalAlpha = 1; }
    if (stripe) { g.fillStyle = stripe; for (let k = 0; k < 8; k++) g.fillRect(0, k * 32 + 8, 256, 12); }
    if (dots) { g.fillStyle = dots; const r = rng(seed); for (let k = 0; k < 60; k++) { g.beginPath(); g.arc(r() * 256, r() * 256, 5 + r() * 3, 0, Math.PI * 2); g.fill(); } }
    // weave
    const img = g.getImageData(0, 0, 256, 256), d = img.data, n = this.noise;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * 256 + x) * 4, v = 0.9 + 0.08 * ((x + y) % 2) + (n.noise(x * 0.2, y * 0.2) - 0.5) * 0.1; d[k] *= v; d[k + 1] *= v; d[k + 2] *= v; }
    g.putImageData(img, 0, 0);
    return K.TX.toTexture(c, { repeat: [1, 1] });
  }

  buildRoom(K) {
    const g = K.group;
    // floorboards along the jump
    const T = K.TX.woodTextures({ size: 1024, planks: 4, base: 0x9a7356, dark: 0x5f4532, light: 0xbf9a78, seed: 33, ringFreq: 12, roughBase: 0.55, lacquer: 0.35, grainContrast: 0.8 });
    const geo = new THREE.PlaneGeometry(1000, 480);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) / 58, pos.getX(i) / 150);
    const floor = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ ...T, roughness: 0.66, envMapIntensity: 0.35 }));
    floor.position.set(60, 0, -80);
    floor.receiveShadow = true;
    g.add(floor);
    // a woolly rug under the landing hill and the outrun
    const rc = K.TX.makeCanvas(512, 256), rg = rc.getContext('2d');
    const cols = ['#e7ddd0', '#bcd4e6', '#e7ddd0', '#d9c2e0', '#e7ddd0', '#c7e0c9'];
    cols.forEach((col, k) => { rg.fillStyle = col; rg.fillRect(0, k * 43, 512, 43); });
    const rimg = rg.getImageData(0, 0, 512, 256), rd = rimg.data, n = this.noise;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) { const k = (y * 512 + x) * 4, v = 0.85 + 0.15 * n.noise(x * 0.5, y * 0.5) + 0.05 * Math.sin(x * 1.3); rd[k] *= v; rd[k + 1] *= v; rd[k + 2] *= v; }
    rg.putImageData(rimg, 0, 0);
    const rh = K.TX.noiseField(256, { seed: 81, period: 64, oct: 2 });
    const rug = new THREE.Mesh(new K.RoundedBoxGeometry(330, 1.2, 130, 2, 0.5), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(rc, { repeat: [1, 1] }), normalMap: K.TX.toTexture(K.TX.normalFromHeight(rh, 256, 256, 2), { srgb: false, repeat: [8, 4] }), roughness: 1 }));
    rug.position.set(120, 0.6, -6);
    rug.receiveShadow = true;
    g.add(rug);
    // the wall with a winter window
    const wc = K.TX.makeCanvas(512, 512), w = wc.getContext('2d');
    w.fillStyle = '#bcc9d8'; w.fillRect(0, 0, 512, 512);
    const r = rng(12);
    w.strokeStyle = 'rgba(240,245,252,0.7)'; w.lineWidth = 3;
    for (let k = 0; k < 26; k++) {
      const x = r() * 512, y = r() * 512, s = 8 + r() * 8;
      for (let a = 0; a < 6; a++) { w.beginPath(); w.moveTo(x, y); w.lineTo(x + Math.cos(a * Math.PI / 3) * s, y + Math.sin(a * Math.PI / 3) * s); w.stroke(); }
    }
    const WZ = -125;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1000, 300), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(wc, { repeat: [7, 2] }), roughness: 0.95 }));
    wall.position.set(60, 150, WZ);
    wall.receiveShadow = true;
    g.add(wall);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1000, 10, 2), K.paint(0xf7f4ee));
    skirt.position.set(60, 5, WZ + 1); skirt.castShadow = true; skirt.receiveShadow = true;
    g.add(skirt);
    // the window: snow falling on the hills outside, fairy lights along the top
    const wx = 70, wy = 125, ww = 120, wh = 92;
    this.pane = paneWindow(g, { x: wx, y: wy, z: WZ + 0.2, w: ww, h: wh, sky: snowSky(12), frame: 0xf6f2ea, snow: K.quality.grass > 0.5 ? 90 : 0, depth: 3 });
    this.winLights = new FairyLights(g, [[wx - 72, wy + 52, WZ + 4], [wx - 24, wy + 55, WZ + 4], [wx + 24, wy + 55, WZ + 4], [wx + 72, wy + 52, WZ + 4]], { sag: 5, per: 6, halo: 6, seed: 33 });
    // the Christmas tree in the corner, with a warm glow round it
    this.tree = new ChristmasTree(g, { x: 262, z: -88, h: 100, seed: 6 });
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
    const flakes = [];
    for (let k = 0; k < 12; k++) flakes.push({ x: -60 + k * 34 + r() * 14, y: 80 + r() * 90, z: WZ + 1.4, rz: r() * 3, s: 6 + r() * 5 });
    const flakeMat = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(fc, { wrap: false }), transparent: true, alphaTest: 0.3, roughness: 0.9, side: THREE.DoubleSide });
    K.instances(new THREE.PlaneGeometry(2, 2), flakeMat, flakes, { cast: false });
  }

  buildSofa(K) {
    const g = K.group;
    // a big velvet sofa: its arm, with a pile of pillows on it, holds up the top of the ironing board
    const tex = this.fabric(K, { base: '#3f8f88', stripe: '#38807a', seed: 4 });
    const velvet = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.85, sheen: 0.9, sheenRoughness: 0.45, sheenColor: 0xbff2ea });
    const rb = (w, h, d, x, y, z, rad = 5, m = velvet) => {
      const mesh = new THREE.Mesh(new K.RoundedBoxGeometry(w, h, d, 4, rad), m);
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    };
    const AX = -102;                       // the arm next to the in-run
    rb(196, 24, 92, AX - 108, 16, 0, 6);    // base
    rb(84, 14, 70, AX - 64, 34, 8, 6);       // seat cushions
    rb(84, 14, 70, AX - 152, 34, 8, 6);
    rb(190, 52, 22, AX - 108, 54, -35, 8);   // back
    rb(20, 36, 92, AX, 42, 0, 7);            // arms
    rb(20, 36, 92, AX - 214, 42, 0, 7);
    const foot = new THREE.CylinderGeometry(1.8, 1.4, 4, 10);
    const footM = K.std({ color: 0x4a3324, roughness: 0.6 });
    for (const x of [AX - 4, AX - 212]) for (const z of [-40, 40]) { const m = new THREE.Mesh(foot, footM); m.position.set(x, 2, z); g.add(m); }
    K.contact(AX - 108, 0, 112, 50, 0.45);
    // pillows and a folded blanket stacked on the arm, up to the underside of the board
    const top = boardY(AX) - BOARD_TH - 0.6;
    const blanketH = 6, pilH = (top - 60 - blanketH) / 2;
    rb(26, blanketH, 40, AX + 1, 60 + blanketH / 2, 0, 2.5, new THREE.MeshPhysicalMaterial({ map: this.fabric(K, { base: '#d96c4f', check: '#c75a3e' }), roughness: 0.95, sheen: 0.5, sheenColor: 0xffffff }));
    rb(38, pilH, 36, AX + 2, 60 + blanketH + pilH / 2, 1, pilH / 2 - 0.2, new THREE.MeshPhysicalMaterial({ map: this.fabric(K, { base: '#efe6d8', check: '#d8c9b2' }), roughness: 0.9, sheen: 0.6, sheenColor: 0xffffff })).rotation.y = 0.08;
    rb(36, pilH, 34, AX + 1, 60 + blanketH + pilH * 1.5, -1, pilH / 2 - 0.2, new THREE.MeshPhysicalMaterial({ map: this.fabric(K, { base: '#e3b34f', stripe: '#d69a2e' }), roughness: 0.9, sheen: 0.6, sheenColor: 0xffffff })).rotation.y = -0.06;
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
    const wood = K.std({ color: 0xc89a6a, roughness: 0.55 });
    const stoolX = -14, stoolTop = P.EDGE.y - 2.9;
    const seat = new THREE.Mesh(new K.RoundedBoxGeometry(32, 3, 28, 2, 0.8), wood);
    seat.position.set(stoolX, stoolTop - 2.5 - 1.5, 0); seat.castShadow = true; seat.receiveShadow = true; g.add(seat);
    const thin = new THREE.Mesh(new K.RoundedBoxGeometry(26, 2.5, 20, 2, 0.4), K.paint(0xb5473a, { roughness: 0.6 }));
    thin.position.set(stoolX + 1, stoolTop - 1.25, 0); thin.castShadow = true; thin.receiveShadow = true; g.add(thin);
    const legG = new THREE.BoxGeometry(2.6, stoolTop - 5.5, 2.6);
    for (const dx of [-13, 13]) for (const dz of [-11, 11]) { const m = new THREE.Mesh(legG, wood); m.position.set(stoolX + dx, (stoolTop - 5.5) / 2, dz); m.castShadow = true; g.add(m); }
    const step = new THREE.Mesh(new K.RoundedBoxGeometry(30, 2.4, 10, 2, 0.6), wood);
    step.position.set(stoolX, 18, 15); step.castShadow = true; g.add(step);
    K.contact(stoolX, 0, 18, 16, 0.4);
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
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, BOARD_W + 4, 6), K.paint(0xf2c230));
    pencil.rotation.x = Math.PI / 2;
    pencil.position.set(sp.x, sp.y + 2, 0);
    pencil.castShadow = true;
    g.add(pencil);
    for (const zz of [-BOARD_W / 2 - 0.6, BOARD_W / 2 + 0.6]) {
      const er = new THREE.Mesh(new K.RoundedBoxGeometry(2.8, 2.6, 1.8, 2, 0.3), K.paint(0xf08aa3, { roughness: 0.8, clearcoat: 0 }));
      er.position.set(sp.x, sp.y + 0.8, zz); er.rotation.z = P.BOARD.ang; er.castShadow = true;
      g.add(er);
    }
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
    const cushion = (x, h, w, d, z, col, opt) => {
      const m = new THREE.Mesh(new K.RoundedBoxGeometry(w, h, d, 4, Math.min(h / 2 - 0.1, 5)), new THREE.MeshPhysicalMaterial({ map: this.fabric(K, { base: col, ...opt }), roughness: 0.9, sheen: 0.7, sheenColor: 0xbff2ea }));
      m.position.set(x, h / 2, z); m.rotation.y = (this.r() - 0.5) * 0.2; m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    };
    cushion(14, 30, 40, 30, -HILL_Z - 2, '#3f8f88', { stripe: '#38807a', seed: 6 });
    cushion(56, 22, 44, 30, -HILL_Z - 3, '#3f8f88', { stripe: '#38807a', seed: 7 });
    cushion(100, 9, 40, 26, -HILL_Z - 11, '#c4655a', { dots: '#e9c9a8', seed: 3 });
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
    K.instances(new THREE.IcosahedronGeometry(1, 2), K.felt(0xfbfbfd, { sheenColor: 0xffffff }), drift);
  }

  buildOutrun(K) {
    const g = K.group;
    // a baking tray dusted with flour
    const L = 84, W = 40;
    const trayM = K.metal(0xc9ccd2, 0.35);
    const base = new THREE.Mesh(new THREE.BoxGeometry(L, 0.5, W), trayM);
    base.position.set(OUTRUN_X + L / 2, 0.25, 0); base.receiveShadow = true;
    g.add(base);
    for (const [w2, d2, x, z] of [[L, 0.6, OUTRUN_X + L / 2, -W / 2], [L, 0.6, OUTRUN_X + L / 2, W / 2], [0.6, W, OUTRUN_X + L, 0]]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(w2, 2.2, d2), trayM);
      rim.position.set(x, 1.1, z); rim.castShadow = true; rim.receiveShadow = true;
      g.add(rim);
    }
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
    fan.scale.setScalar(1.45);
    g.add(fan);
    const body = K.plastic(0x7ec4c4, 0.3);
    const dark = K.plastic(0x2b3036, 0.4);
    const base = new THREE.Mesh(K.lathe([[0.01, 0], [9, 0], [9.5, 1.2], [7, 2.6], [0.01, 2.8]], 32), body);
    base.castShadow = true; base.receiveShadow = true; fan.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 16, 12), body);
    pole.position.y = 10; pole.castShadow = true; fan.add(pole);
    const head = this.fanHead = new THREE.Group();
    head.position.y = 19;
    head.rotation.y = -Math.PI / 2;   // faces -x, blowing towards the take-off
    fan.add(head);
    const motor = new THREE.Mesh(new THREE.CapsuleGeometry(3.2, 4, 6, 16), body);
    motor.rotation.x = Math.PI / 2; motor.position.z = -3.5; motor.castShadow = true; head.add(motor);
    // guard: rings and spokes
    const ringM = K.metal(0xe6e8eb, 0.3);
    for (const [r, z] of [[10, 1.5], [10, -0.8], [6.5, 2.8], [3, 3.6]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.18, 6, 48), ringM); ring.position.z = z; head.add(ring); }
    const spokes = [];
    for (let k = 0; k < 16; k++) spokes.push({ x: 0, y: 0, z: 2.2, rz: (k / 16) * Math.PI * 2 });
    K.instances(new THREE.BoxGeometry(0.22, 10, 0.22).translate(0, 5, 0), ringM, spokes, { parent: head, cast: false });
    const blades = this.fanBlades = new THREE.Group();
    blades.position.z = 0.6;
    head.add(blades);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.2, 16), dark);
    hub.rotation.x = Math.PI / 2; blades.add(hub);
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), K.plastic(0xbfe3e3, 0.25, { transparent: true, opacity: 0.85 }));
      b.scale.set(2.6, 7.6, 0.35);
      b.position.set(Math.sin((k / 3) * Math.PI * 2) * 4.6, Math.cos((k / 3) * Math.PI * 2) * 4.6, 0);
      b.rotation.z = -(k / 3) * Math.PI * 2;
      blades.add(b);
    }
    // a ribbon tied to the guard shows the wind
    const rg = new THREE.PlaneGeometry(1.4, 12, 1, 16);
    rg.translate(0, -6, 0);
    this.ribbonBase = Float32Array.from(rg.attributes.position.array);
    this.ribbon = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0xe23b2e, roughness: 0.8, side: THREE.DoubleSide }));
    this.ribbon.position.set(0, 10, 2);
    this.ribbon.rotation.x = Math.PI / 2 - 0.3;
    head.add(this.ribbon);
    K.contact(128, -62, 14, 14, 0.4);
  }

  buildJudges(K) {
    const g = K.group;
    // a shoe box with a cardboard sign and five plush judges on top
    const bx = 184, bz = -46;
    const cc = K.TX.makeCanvas(512, 128), c = cc.getContext('2d');
    c.fillStyle = '#c69a62'; c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#1f1a17'; c.font = '76px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('JUDGES', 256, 68);
    const box = new THREE.Mesh(new THREE.BoxGeometry(46, 14, 16), [K.std({ color: 0xb98b56, roughness: 0.9 }), K.std({ color: 0xb98b56, roughness: 0.9 }), K.std({ color: 0xd8b07c, roughness: 0.9 }), K.std({ color: 0xb98b56, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc, { wrap: false }), roughness: 0.9 }), K.std({ color: 0xb98b56, roughness: 0.9 })]);
    box.position.set(bx, 7, bz); box.castShadow = true; box.receiveShadow = true;
    g.add(box);
    K.contact(bx, bz, 26, 10, 0.4);
    const kinds = ['bear', 'bunny', 'cat', 'elephant', 'duck'];
    this.judges = kinds.map((kind, k) => {
      const a = stuffedAnimal(kind, 70 + k, 8);
      a.group.position.set(bx - 18 + k * 9, 14, bz + 1);
      a.group.rotation.y = (bx - 18 + k * 9 < 120 ? 0.3 : -0.2);
      g.add(a.group);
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
      return { a, cv, tex, holder, up: 0 };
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
    const bookM = [K.paint(0x8a3b3b, { roughness: 0.6 }), K.paint(0x3b6a8a, { roughness: 0.6 }), K.paint(0x6a8a3b, { roughness: 0.6 })];
    for (let k = 0; k < 5; k++) {
      const b = new THREE.Mesh(new K.RoundedBoxGeometry(36, 5, 20, 2, 0.4), bookM[k % 3]);
      b.position.set(10 + k * 36, 2.5, -66 + (k % 2) * 3); b.rotation.y = (this.r() - 0.5) * 0.15;
      b.castShadow = true; b.receiveShadow = true; g.add(b);
      spots.push({ x: 2 + k * 36, y: 5, z: -66, ry: 0.2, size: 10 }, { x: 17 + k * 36, y: 5, z: -67, ry: -0.1, size: 11 });
    }
    for (let k = 0; k < 6; k++) { const x = 248 + k * 15 + this.r() * 4, z = -42 - (k % 2) * 7; spots.push({ x, y: groundY(x, z), z, ry: -0.2 + this.r() * 0.4, size: 11 + this.r() * 2 }); }
    for (let k = 0; k < 3; k++) spots.push({ x: -150 - k * 15, y: 41, z: 4 + (k % 2) * 6, ry: 0.5, size: 13 });
    // the crowd: a gang of snowmen in woolly scarves
    this.crowd = snowCrowd(g, spots, 23);
    const codes = competitors.map((c) => c.code);
    [[236, -56], [292, -52], [-40, -60], [100, -86]].forEach(([x, z], k) => {
      const b = banner(codes[k % codes.length], 15, { seed: 40 + k });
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
    for (const j of this.judges) { j.holder.scale.setScalar(damp(j.holder.scale.x, j.up ? 1 : 0.001, j.up ? 9 : 14, dt)); j.a.update(tt, j.up ? 0.25 : 0); }
    this.crowd.update(tt, this.excite);
    this.tree.update(tt); this.winLights.update(tt); this.pane.update(dt, tt);
  }

  dispose() { for (const j of this.jumpers) j.fig.dispose(); }

  // on a stack of presents in front of the snowmen and the Christmas tree
  ceremonySpot() { return { x: 268, y: 0, z: -20, style: 'gifts', gear: 'ski', yaw: 0.12, pitch: 0.14, width: 64 }; }
}

