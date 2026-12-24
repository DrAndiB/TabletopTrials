// The breakfast table on a winter morning: a polished table top with a paper target at the far end, eggs in their cups
// for a crowd, the sun coming up over the sink.
import * as THREE from '../../vendor/three.bundle.js';
import { eggCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { flagCanvas } from '../flags.js';
import { Particles } from '../fx.js';
import { S } from '../dressing.js';
import { Play, closeRoom } from '../play.js';
import { paneWindow, sunriseSky } from '../venues.js';
import { makeNoise2D } from '../util.js';

export const R = 1.6;                 // a bottle cap
export const TEE = 140, BACK = 154, SIDE = 15;
export const RINGS = [[2.6, 5], [6.6, 3], [11, 1]];
export const REL_X = 30;              // where the cap leaves the hand
const HOG = 62;

export class TableStage extends Play {
  async build() {
    const { kit: K, R: RR, competitors } = this.ctx;
    // breakfast on a winter morning: the sun just up, low and golden through the kitchen window
    RR.setLighting({
      sunDir: [0.3, 0.62, -0.72], sunColor: 0xffd2a0, sunIntensity: 2.3,
      hemiSky: 0xe2e8f6, hemiGround: 0x6a4a33, hemiIntensity: 0.62,
      envIntensity: 0.55, exposure: 0.98, background: 0x2a2421, shadowRadius: 4,
    });
    this.noise = makeNoise2D(53); this.players = [];
    this.buildKitchen(K);
    this.buildSheet(K);
    this.buildCrowd(K, competitors);
    this.particles = new Particles(K.group, 400);
    this.particles.setScale(RR.renderer.domElement.height * 0.9);
    this.capTop = this.flagDisc();
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('none');
      fig.root.rotation.y = Math.PI / 2;
      K.group.add(fig.root);
      const brush = K.M.place('gear/toothbrush', 0, 0, 0, { color: c.paint.shirt });
      // the team's caps: painted in the shirt colour, the flag on top
      const top = new THREE.MeshPhysicalMaterial({ map: K.TX.toTexture(flagCanvas(c.code, 128), { wrap: false }), roughness: 0.35, clearcoat: 0.6 });
      const home = { x: 40 + i * 9, z: -22 - (i % 2) * 3 };
      fig.root.position.set(home.x, 0, home.z);
      this.players.push({ c, fig, brush, i, me: c.human, top, home, idle: this.r() * 10, twin: competitors.slice(0, i).some((o) => o.code === c.code) });
    });
    this.me = this.players.find((p) => p.me);
    closeRoom(K, [{ x: 420, z: 60, ry: -Math.PI / 2, w: 460, y: -76, window: [150, 96, 142], view: sunriseSky(8) }, { x: -300, z: 60, ry: Math.PI / 2, w: 460, y: -76 }], { h: 280, paper: this.paper });
  }

  // a crown cap in the team's colour, the flag on its top; stands on y = 0. Two of the family with one flag: the second
  // one's caps are black
  capMesh(p) {
    const cap = this.ctx.kit.M.place('gear/cap', 0, 0, 0, { color: p.twin ? 0x35302c : p.c.paint.shirt }), top = new THREE.Mesh(this.capTop, p.top);
    top.receiveShadow = true; cap.add(top);
    return cap;
  }
  flagDisc() {
    // the disc shows the middle of the flag
    const disc = new THREE.CircleGeometry(1.37, 32).rotateX(-Math.PI / 2).translate(0, 0.63, 0), uv = disc.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * 0.9, 0.5 + (uv.getY(i) - 0.5) * 0.9);
    return disc;
  }

  buildKitchen(K) {
    const g = K.group;
    // the kitchen floor far below the table, a wall of cupboards behind
    const M = K.M, FY = -76, ZW = -150;
    M.tiles({ floor: true, x0: -300, x1: 420, y0: ZW, y1: 290, z: FY, w: 36, h: 36, bond: 0, grout: 0x8b948f, rough: 0.35, vary: 0.08, tilt: 0.0015, colorAt: (u, v, i, j) => ((i + j) % 2 ? 0xe9e3d6 : 0x9fb5ad), seed: 6 });
    this.paper = K.TX.toTexture(M.leafPaper({ bg: '#efe3c8', ink: '#e2d3ae', dot: '#d9a05a' }));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(720, 280), K.std({ color: 0xf1e6cf, roughness: 0.95 }));
    wall.position.set(60, FY + 140, ZW - 0.4); g.add(wall);
    // cream tiles over the worktop, sage-green cupboards, the window over the sink between them
    this.pane = paneWindow(g, { x: 66, y: 76, z: ZW + 0.4, w: 112, h: 72, sky: sunriseSky(3), depth: 3 });
    M.tiles({ x0: -300, x1: 420, y0: 16, y1: 128, z: ZW, w: 15, h: 7.5, color: 0xf0e6d0, grout: 0xcfc3a8, vary: 0.1, seed: 14, skip: (x, y) => Math.abs(x - 66) < 50 && y > 44 && y < 108 });
    const sage = { color: 0x86ab8e, rough: 0.5 }, sageD = { color: 0x7aa083, rough: 0.55 }, brass = { color: 0xd9b45e, metal: 1, rough: 0.28 };
    const door = (x, y, z, w, h, knob) => [{ geo: M.box(w, h, 1.6, 0.4), pos: [x, y, z], ...sageD }, ...[-1, 1].flatMap((s) => [{ geo: M.box(w, 6.4, 1.2, 0.35), pos: [x, y + s * (h / 2 - 3.2), z + 1], ...sage }, { geo: M.box(6.4, h - 12, 1.2, 0.35), pos: [x + s * (w / 2 - 3.2), y, z + 1], ...sage }]), { geo: new THREE.SphereGeometry(1.5, 14, 10), pos: [x + knob * (w / 2 - 3.2), y - Math.sign(y) * (h / 2 - 9), z + 2.8], ...brass }];
    const parts = [];
    for (const [a, n] of [[-300, 5], [164, 4]]) { parts.push({ geo: M.box(n * 58, 72, 26, 0.6), pos: [a + n * 29, 72, ZW + 13], ...sageD }); for (let k = 0; k < n; k++) parts.push(...door(a + 29 + k * 58, 72, ZW + 26.8, 56, 69, k % 2 ? -1 : 1)); }
    parts.push({ geo: M.box(720, 86, 54, 0.6), pos: [60, FY + 44, -122], ...sageD }); for (let k = 0; k < 12; k++) parts.push(...door(-270 + k * 60, FY + 44, -94.2, 57, 76, k % 2 ? -1 : 1));
    parts.push({ geo: M.box(720, 3.4, 62, 0.8), pos: [60, 13.8, -119.6], color: 0xb98552, rough: 0.4, code: S.wood });
    M.build(parts);
    M.place('home/taps', 66, 15.5, -134); M.place('kitchen/mixer', -34, 16.4, -118, { ry: 0.5 }); M.place('home/jar', -84, 15.5, -124); M.place('kitchen/cookbook', -120, 15.5, -120, { ry: 0.3 }); M.place('kitchen/bowl', 164, 15.5, -118, { ry: 1 }); M.place('kitchen/flourbag', 214, 15.5, -120, { ry: 0.2 }); M.place('home/candle', 40, this.pane.sillY, ZW + 6, { scale: 0.62 });
    // the dresser at the far end, under the other window, with the good things on it
    const dress = [{ geo: M.box(36, 76, 210, 0.8), pos: [0, 38, 0], ...sageD }, { geo: M.box(42, 3.4, 218, 0.9), pos: [-1, 77.7, 0], color: 0xb98552, rough: 0.4, code: S.wood }];
    for (let k = 0; k < 4; k++) { const z = -78 + k * 52; dress.push({ geo: M.box(1.6, 48, 48, 0.4), pos: [-18.6, 27, z], ...sage }, { geo: M.box(1.6, 18, 48, 0.4), pos: [-18.6, 62.5, z], ...sage }, { geo: new THREE.SphereGeometry(1.7, 14, 10), pos: [-20.6, 62.5, z], ...brass }, { geo: new THREE.SphereGeometry(1.7, 14, 10), pos: [-20.6, 44, z + (k % 2 ? -18 : 18)], ...brass }); }
    M.build(dress, { x: 401, y: FY, z: 0 });
    M.place('kitchen/cake', 396, 3.4, 4); M.place('home/jar', 398, 3.4, -46); M.place('home/teapot', 394, 3.4, 52, { ry: 1.2 }); M.place('kitchen/house1', 396, 4.6, -84, { ry: -1.2, scale: 1.8 }); M.place('home/candle', 396, 3.4, 86, { ry: -1.5 });
    // the table: broad planks of polished wood on four turned legs
    M.build([{ geo: M.box(271, 3.6, 113, 0.9), pos: [90, -2, 0], color: 0x9a6a44, rough: 0.36, code: S.wood }, { geo: M.box(246, 9, 92, 0.6), pos: [90, -8, 0], color: 0x8a5a36, rough: 0.45, code: S.wood },
      ...[-32, 212].flatMap((x) => [-44, 44].map((z) => ({ geo: K.lathe([[0.01, 0], [2.6, 0], [3.4, 3], [2.6, 8], [4.2, 40], [4.8, 56], [3.6, 59], [4.8, 62], [4.8, 72], [0.01, 72]], 18), pos: [x, FY, z], color: 0x8a5a36, rough: 0.45, code: S.woodUp })))]);
    M.boards({ x0: -45, x1: 225, z0: -56, z1: 56, w: 14, len: 300, colors: [0xb5835a, 0xa97850, 0xc08f64, 0xb07c50], rough: 0.36, gap: 0.05, bevel: 0.1, under: 0x3a2414, seed: 77 });
    // polished till it shines: the caps, the egg cups and the breakfast things reflected in it
    const gloss = new THREE.Mesh(new THREE.PlaneGeometry(270, 112).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
    gloss.position.set(90, 0.013, 0); gloss.userData.live = true; g.add(gloss);
    this.ctx.R.addMirror(gloss, { y: 0, strength: 0.28, blur: 3, over: true });
    // breakfast: fruit, mugs, a pot of tea in its cosy, toast in the rack, jam, the cereal and the milk
    M.place('home/fruitbowl', 211, 0, -42, { scale: 0.9 }); K.contact(211, -42, 9, 9, 0.4);
    M.place('kitchen/mug', -25, 0, 38, { ry: 0.7 }); K.contact(-25, 38, 6, 6, 0.4); M.place('garage/wmug', -6, 0, 47, { ry: 2.2 }); K.contact(-6, 47, 6, 6, 0.4);
    M.place('home/teapot', 208, 0, 43, { ry: 0.25 }); K.contact(208, 43, 12, 10, 0.4);
    M.place('home/toastrack', 28, 0, 46, { ry: 0.1 }); K.contact(28, 46, 10, 5, 0.3);
    M.many('kitchen/toast', [-6, -2, 2].map((x) => ({ x: 28 + x * Math.cos(0.1), y: 7.6, z: 46 - x * Math.sin(0.1), order: 'YXZ', ry: 0.1, rz: Math.PI / 2, rx: 0, sx: 0.88, sy: 0.9, sz: 0.62 })));
    M.place('home/jam', 52, 0, 45, { ry: 0.4 }); K.contact(52, 45, 4.5, 4.5, 0.35);
    M.place('home/milk', -5, 0, -43, { ry: 0.4 }); K.contact(-5, -43, 5, 5, 0.4);
    M.many('kitchen/salt', [{ x: 142, z: 48, s: 0.9 }]); M.many('kitchen/pepper', [{ x: 149, z: 46, s: 0.9 }]);
    M.place('kitchen/eggbox', 88, 0, 44, { ry: 1.5 }); K.contact(88, 44, 16, 12, 0.35);
    const bc = K.TX.makeCanvas(256, 384), b2 = bc.getContext('2d');
    b2.fillStyle = '#f2c230'; b2.fillRect(0, 0, 256, 384); b2.fillStyle = '#d9472b'; b2.beginPath(); b2.moveTo(0, 0); b2.lineTo(256, 0); b2.lineTo(256, 78); b2.quadraticCurveTo(128, 120, 0, 78); b2.fill();
    b2.fillStyle = '#fff'; b2.font = '58px "Lilita One", Impact, sans-serif'; b2.textAlign = 'center'; b2.fillText('CRUNCH', 128, 66);
    b2.fillStyle = '#f7f4ec'; b2.beginPath(); b2.ellipse(128, 292, 104, 60, 0, 0, Math.PI * 2); b2.fill(); b2.fillStyle = '#3d7bd9'; b2.beginPath(); b2.moveTo(24, 292); b2.quadraticCurveTo(34, 372, 128, 376); b2.quadraticCurveTo(222, 372, 232, 292); b2.fill();
    for (let k = 0; k < 26; k++) { b2.strokeStyle = k % 3 ? '#c98a4b' : '#a86a30'; b2.lineWidth = 8; b2.beginPath(); b2.arc(48 + (k * 61) % 160, 250 + (k * 37) % 42, 9, 0, Math.PI * 2); b2.stroke(); }
    const side = K.std({ color: 0xf2c230, roughness: 0.7 }), box = new THREE.Mesh(new THREE.BoxGeometry(15, 23, 5.4), [side, side, side, side, K.std({ map: K.TX.toTexture(bc, { wrap: false }), roughness: 0.6 }), side]);
    box.position.set(-25, 11.5, -45); box.rotation.y = 0.25; box.castShadow = true; g.add(box); K.contact(-25, -45, 9, 4, 0.4, 0.25);
  }

  buildSheet(K) {
    const g = K.group;
    const Y = 0.02;
    const tape = (w, d, x, z, col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, Y, z); m.receiveShadow = true; g.add(m); };
    // sidelines, hog line, back line, centre line in washi tape
    tape(BACK + 6, 1.1, (BACK + 6) / 2 - 3, -SIDE, 0x8fc1e3); tape(BACK + 6, 1.1, (BACK + 6) / 2 - 3, SIDE, 0x8fc1e3);
    tape(1.2, SIDE * 2, HOG, 0, 0xe23b2e); tape(1.1, SIDE * 2, BACK, 0, 0x2f4f7a);
    tape(BACK - HOG, 0.5, (BACK + HOG) / 2, 0, 0xe8e2d6);
    // the target: rings painted on a sheet of paper, taped down
    const cc = K.TX.makeCanvas(512), c = cc.getContext('2d');
    c.fillStyle = '#fbf8f1'; c.fillRect(0, 0, 512, 512);
    const ring = (r, col) => { c.fillStyle = col; c.beginPath(); c.arc(256, 256, r, 0, Math.PI * 2); c.fill(); };
    const s = 256 / 12.5;
    ring(11 * s, '#3d7bd9'); ring(9 * s, '#fbf8f1'); ring(6.6 * s, '#e23b2e'); ring(4.4 * s, '#fbf8f1'); ring(2.6 * s, '#f2c230');
    c.strokeStyle = 'rgba(31,26,23,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 256); c.lineTo(512, 256); c.moveTo(256, 0); c.lineTo(256, 512); c.stroke();
    c.fillStyle = '#1f1a17'; c.font = '28px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    // upright for somebody looking down the table
    c.save(); c.translate(256, 256); c.rotate(Math.PI / 2);
    c.fillText('5', 0, 0); c.fillStyle = '#fbf8f1'; for (const k of [-1, 1]) { c.fillText('3', 0, k * 5.5 * s); c.fillText('1', 0, k * 10 * s); }
    c.restore();
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(25, 25).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc, { wrap: false }), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 }));
    paper.position.set(TEE, Y, 0); paper.receiveShadow = true; g.add(paper);
    // the hack: an eraser to push off from
    K.M.place('gear/eraser', REL_X - 11, 0, 0);   // behind the thrower's back foot
    // the aim path: dots along where the cap would slide, a ring where it would stop
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
    this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.62, 12).rotateX(-Math.PI / 2), dotMat, 60);
    this.dots.position.y = 0.1; this.dots.frustumCulled = false; this.dots.visible = false; this.dots.renderOrder = 3; g.add(this.dots);
    // where the cap will stop: in the player's colour, and it moves on while they sweep
    this.stopRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.2, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }));
    this.stopRing.add(new THREE.Mesh(new THREE.CircleGeometry(0.5, 16).rotateX(-Math.PI / 2), this.stopRing.material));
    this.stopRing.visible = false; this.stopRing.renderOrder = 3;
    this.stopRing.position.y = 0.72;
    g.add(this.stopRing);
  }

  buildCrowd(K, competitors) {
    const spots = [];
    // facing the sheet, turned a little towards the target
    for (let k = 0; k < 5; k++) spots.push({ x: 160 + k * 8.6, y: 0, z: -34 + (k % 2) * 3, ry: -0.4, size: 9 + this.r() * 2 });
    for (let k = 0; k < 4; k++) spots.push({ x: 60 + k * 26, y: 0, z: -40 - (k % 2) * 4, ry: -0.15, size: 10 });
    for (let k = 0; k < 3; k++) spots.push({ x: 162 + k * 10, y: 0, z: 34 + (k % 2) * 3, ry: Math.PI + 0.4, size: 9 });
    // the crowd: boiled eggs in egg cups, some in knitted cosies
    this.crowd = eggCrowd(K.group, spots, 47);
    [[100, -48], [40, -50], [216, 10]].forEach(([x, z], k) => {
      const b = banner(competitors[k % competitors.length].code, 12, { M: K.M, seed: 70 + k });
      b.position.set(x, 0, z); b.rotation.y = k === 2 ? -Math.PI / 2 : 0;
      K.group.add(b);
    });
  }

  ambient(dt, tt) {
    this.particles.update(dt);
    this.crowd.update(tt, this.excite);
  }

  dispose() { for (const p of this.players) p.fig.dispose(); }

  // on a saucer of sugar cubes, right on the target
  ceremonySpot() {
    this.podiumUp = true; for (const st of this.caps || []) st.mesh.visible = false;
    this.dots.visible = this.stopRing.visible = false;
    return { x: TEE, y: 0, z: 0, style: 'sugar', gear: 'none', yaw: 0.35, pitch: 0.22, width: 44 };
  }
}

