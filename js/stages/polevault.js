// The playroom on a bright morning: foam puzzle tiles, a rainbow on the wall, a wooden train on its circle, and a
// skewer for a bar between two rulers over a pillow.
import * as THREE from '../../vendor/three.bundle.js';
import { crowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { Particles } from '../fx.js';
import { clamp, makeNoise2D, TAU } from '../util.js';
import { Play, closeRoom } from '../play.js';
import { bakeStatic } from '../venues.js';

export const U = 4.75;                 // units per metre (a figurine is a 1.75 m vaulter)
export const BOX_X = -2;               // where the straw plants
export const BAR_X = 5;                // the bar, between the two rulers
export const RUN_X = -50;
export const ZONE = [-30, -17, -11.5];   // the plant tape: green from the first, gold from the second, too late after the last
export const VMAX = 34;
const PL = 23;                  // the straw
export const PUSH_U = 0.7;      // the moment in the swing (0..1) when the straw stands upright
export const G = 34;
const SEGS = 16;
export class PlayroomStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // the playroom on a bright, cool morning
    R.setLighting({
      sunDir: [-0.4, 1, 0.55], sunColor: 0xfff4e4, sunIntensity: 2.2,
      hemiSky: 0xeef6ff, hemiGround: 0x8a7a6a, hemiIntensity: 0.68,
      envIntensity: 0.6, exposure: 1.0, background: 0x2a2019, shadowRadius: 4,
    });
    this.vaulters = []; this.v3 = new THREE.Vector3(); this.va = {};
    this.noise = makeNoise2D(41);
    this.buildRoom(K);
    this.buildPit(K);
    this.particles = new Particles(K.group, 400);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    const strawM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.6 });
    const segGeo = new THREE.CylinderGeometry(0.42, 0.42, PL / SEGS + 0.02, 10).translate(0, PL / SEGS / 2, 0);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('sprint');
      K.group.add(fig.root);
      // the straw: a chain of segments in stripes of white and the team colour
      const straw = new THREE.Group();
      let parent = straw;
      const segs = [];
      for (let k = 0; k < SEGS; k++) {
        const col = new THREE.Color(k % 2 ? 0xffffff : c.paint.shirt);
        const g = segGeo.clone();
        const n = g.attributes.position.count, cols = new Float32Array(n * 3);
        for (let j = 0; j < n; j++) { cols[j * 3] = col.r; cols[j * 3 + 1] = col.g; cols[j * 3 + 2] = col.b; }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        const m = new THREE.Mesh(g, strawM);
        m.castShadow = true;
        if (k > 0) m.position.y = PL / SEGS;
        parent.add(m); segs.push(m); parent = m;
      }
      K.group.add(straw);
      this.vaulters.push({ c, i, fig, straw, segs, me: c.human, idle: this.r() * 10 });
    });
    this.me = this.vaulters.find((v) => v.me);
    // the others watch from beside the runway, each with a straw
    this.vaulters.filter((v) => !v.me).forEach((v, k) => { v.home = [-34 - k * 11, -14 - (k % 2) * 4]; v.fig.root.position.set(v.home[0], 0, v.home[1]); v.fig.root.rotation.y = 0.6; });
    closeRoom(K, [{ x: 330, z: 40, ry: -Math.PI / 2, w: 400, window: [110, 84, 110] }, { x: -260, z: 40, ry: Math.PI / 2, w: 400 }], { h: 260, color: 0xf3ead2 });
  }

  buildRoom(K) {
    const g = new THREE.Group();
    K.group.add(g);
    // a floor of foam puzzle tiles, and a sunny wall with a painted rainbow and bunting
    const fc = K.TX.makeCanvas(512), f = fc.getContext('2d');
    const tiles = ['#f08a7e', '#7fb2ea', '#f5d26b', '#86d0a0'];
    f.fillStyle = '#d9d2c4'; f.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      f.fillStyle = tiles[(i + j * 2 + j) % 4]; f.fillRect(i * 256 + 2, j * 256 + 2, 252, 252);
      // jigsaw nubs along the edges
      for (let k = 0; k < 4; k++) {
        f.fillStyle = tiles[(i + j * 2 + j + 1) % 4];
        f.beginPath(); f.arc(i * 256 + 32 + k * 64, j * 256 + (k % 2 ? 2 : 254), 14, 0, TAU); f.fill();
        f.fillStyle = tiles[(i + j * 2 + j + 2) % 4];
        f.beginPath(); f.arc(i * 256 + (k % 2 ? 2 : 254), j * 256 + 32 + k * 64, 14, 0, TAU); f.fill();
      }
    }
    const img = f.getImageData(0, 0, 512, 512), d = img.data;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const k = (y * 512 + x) * 4, v = 0.95 + 0.05 * this.noise.noise(x * 0.3, y * 0.3); d[k] *= v; d[k + 1] *= v; d[k + 2] *= v; }
    f.putImageData(img, 0, 0);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(800, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(fc, { repeat: [10, 5] }), roughness: 0.92 }));
    floor.position.set(-20, 0, -40); floor.receiveShadow = true; g.add(floor);
    const wc = K.TX.makeCanvas(256), w = wc.getContext('2d');
    w.fillStyle = '#fbf3df'; w.fillRect(0, 0, 256, 256);
    w.fillStyle = 'rgba(240,190,120,0.18)'; for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < 256; x += 32) { w.beginPath(); w.arc(x, y, 4, 0, TAU); w.fill(); }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(800, 260), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(wc, { repeat: [26, 7] }), roughness: 0.95 }));
    wall.position.set(-20, 130, -110); wall.receiveShadow = true; g.add(wall);
    const rc = K.TX.makeCanvas(512, 256), r2 = rc.getContext('2d');
    ['#e8695f', '#f2a64a', '#f5d26b', '#86d0a0', '#7fb2ea', '#a58ad8'].forEach((col, k) => { r2.strokeStyle = col; r2.lineWidth = 26; r2.beginPath(); r2.arc(256, 256, 230 - k * 26, Math.PI, 0); r2.stroke(); });
    r2.fillStyle = '#ffffff'; for (const cx of [70, 442]) for (let k = 0; k < 4; k++) { r2.beginPath(); r2.arc(cx + (k - 1.5) * 22, 236 - (k % 2) * 10, 24, 0, TAU); r2.fill(); }
    const rainbow = new THREE.Mesh(new THREE.PlaneGeometry(150, 75), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(rc, { wrap: false }), transparent: true, roughness: 0.95 }));
    rainbow.position.set(30, 118, -109.6); g.add(rainbow);
    const flags = [], fcol = [0xe8695f, 0xf5d26b, 0x7fb2ea, 0x86d0a0, 0xa58ad8, 0xf2a64a];
    for (let x = -200, k = 0; x <= 160; x += 7, k++) { const u = ((x + 200) % 120) / 120; flags.push({ x, y: 175 - Math.sin(u * Math.PI) * 14, z: -108, s: 1, color: fcol[k % fcol.length] }); }
    const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.6, 0, 0), new THREE.Vector3(2.6, 0, 0), new THREE.Vector3(0, -6, 0)]); tri.computeVertexNormals();
    K.instances(tri, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flags, { colors: true, cast: false });
    // the runway in masking tape, the plant tape, metre marks
    const Y = 0.05;
    const tapeM = new THREE.MeshStandardMaterial({ color: 0xe8d9a8, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const z of [-5, 5]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(BOX_X - RUN_X + 10, 1.3).rotateX(-Math.PI / 2), tapeM); m.position.set((RUN_X + BOX_X) / 2 - 5, Y, z); m.receiveShadow = true; g.add(m); }
    const zc = K.TX.makeCanvas(256, 128), z2 = zc.getContext('2d'), gx = ((ZONE[1] - ZONE[0]) / (ZONE[2] - ZONE[0])) * 256;
    z2.fillStyle = '#35b566'; z2.fillRect(0, 0, gx, 128); z2.fillStyle = '#ffc21a'; z2.fillRect(gx, 0, 256 - gx, 128);
    z2.fillStyle = 'rgba(255,255,255,0.4)'; for (let k = 0; k < 128; k += 32) z2.fillRect(gx, k, 256 - gx, 12);
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(ZONE[2] - ZONE[0], 9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(zc, { wrap: false }), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3 }));
    zone.position.set((ZONE[0] + ZONE[2]) / 2, Y + 0.01, 0); g.add(zone);
    // a cube shelf with fabric bins, a play tent, the toy box, a rocking horse, and a train going round
    const shelfM = K.paint(0xf7f2e8, { roughness: 0.5 });
    const shelf = new THREE.Group(); shelf.position.set(-150, 0, -96); g.add(shelf);
    for (const [w2, h2, x, y] of [[64, 2.4, 0, 1.2], [64, 2.4, 0, 31.2], [64, 2.4, 0, 61.2], [2.4, 62.4, -31, 31.2], [2.4, 62.4, 31, 31.2], [2.4, 62.4, 0, 31.2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 26), shelfM); m.position.set(x, y, 0); m.castShadow = true; m.receiveShadow = true; shelf.add(m); }
    [[0xe8695f, -15.5, 16], [0x7fb2ea, 15.5, 16], [0xf5d26b, -15.5, 46], [0x86d0a0, 15.5, 46]].forEach(([col, x, y]) => { const b = new THREE.Mesh(new K.RoundedBoxGeometry(26, 26, 22, 3, 2), K.felt(col)); b.position.set(x, y, 2); b.castShadow = true; shelf.add(b); });
    const tc = K.TX.makeCanvas(256, 128), t2 = tc.getContext('2d');
    for (let x = 0; x < 256; x += 32) { t2.fillStyle = (x / 32) % 2 ? '#f7f2e8' : '#e8695f'; t2.fillRect(x, 0, 32, 128); }
    const stickM = K.std({ color: 0xc89a62 });
    const tent = new THREE.Mesh(new THREE.ConeGeometry(30, 70, 6, 1, true), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(tc, { wrap: true }), side: THREE.DoubleSide, roughness: 0.95 }));
    tent.position.set(160, 35, -78); tent.rotation.y = 0.3; tent.castShadow = true; tent.receiveShadow = true; g.add(tent);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 26, 6), stickM); st.position.set(160 + Math.cos(a) * 3, 76, -78 + Math.sin(a) * 3); st.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); g.add(st); }
    const flap = new THREE.Mesh(new THREE.PlaneGeometry(18, 34), new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 1 })); flap.position.set(160, 17, -51.5); flap.rotation.x = -0.4; g.add(flap);
    const box = new THREE.Mesh(new K.RoundedBoxGeometry(44, 30, 26, 2, 1.5), K.paint(0x3d7bd9));
    box.position.set(-80, 15, -86); box.castShadow = true; box.receiveShadow = true; g.add(box);
    const lid = new THREE.Mesh(new K.RoundedBoxGeometry(46, 3, 28, 2, 1), K.paint(0xf2c230));
    lid.position.set(-80, 31.5, -86); lid.castShadow = true; g.add(lid);
    // the rocking horse
    const horse = new THREE.Group(); horse.position.set(104, 0, -84); horse.rotation.y = -0.4; horse.userData.live = true; g.add(horse);
    const hw = K.paint(0xf7f2e8), hr = K.paint(0xe8695f);
    const rocker = new THREE.Mesh(new THREE.TorusGeometry(26, 1.4, 8, 32, 1.2), hr); rocker.rotation.z = -Math.PI / 2 - 0.6; rocker.position.y = 27; horse.add(rocker);
    const rocker2 = rocker.clone(); rocker2.position.z = 8; horse.add(rocker2); rocker.position.z = -8;
    const hb = new THREE.Mesh(new THREE.SphereGeometry(8, 18, 12).scale(1.7, 0.85, 0.8), hw); hb.position.y = 18; hb.castShadow = true; horse.add(hb);
    const hn = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 14, 12), hw); hn.position.set(11, 26, 0); hn.rotation.z = -0.5; hn.castShadow = true; horse.add(hn);
    const hh = new THREE.Mesh(new THREE.SphereGeometry(4.2, 14, 10).scale(1.5, 0.9, 0.85), hw); hh.position.set(17, 32, 0); hh.castShadow = true; horse.add(hh);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 1.6), hr); mane.position.set(9, 31, 0); mane.rotation.z = -0.55; horse.add(mane);
    for (const [lx, lz] of [[8, 4], [8, -4], [-8, 4], [-8, -4]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 12, 8), hw); leg.position.set(lx, 9, lz); horse.add(leg); }
    this.horse = horse;
    // a wooden train on a circle of track by the toy box
    const T0 = { x: -10, z: -82, r: 20 };
    const track = new THREE.Mesh(new THREE.TorusGeometry(T0.r, 1.6, 4, 48).rotateX(Math.PI / 2).scale(1, 0.3, 1), K.std({ color: 0xd9b48a, roughness: 0.7 }));
    track.position.set(T0.x, 0.5, T0.z); track.receiveShadow = true; g.add(track);
    this.train = { T0, cars: [] };
    [[0xe8695f, true], [0x7fb2ea], [0xf5d26b], [0x86d0a0]].forEach(([col, loco]) => {
      const car = K.merge([
        { geo: new K.RoundedBoxGeometry(7, 4, 4.4, 2, 0.8), color: col, pos: [0, 3.2, 0] },
        ...(loco ? [{ geo: new THREE.CylinderGeometry(1.1, 1.3, 3, 10), color: 0x2b2622, pos: [2, 6.5, 0] }, { geo: new K.RoundedBoxGeometry(3, 3, 4.4, 2, 0.6), color: 0x2b2622, pos: [-2, 6.6, 0] }] : []),
        ...[-2.2, 2.2].flatMap((wx) => [-2.4, 2.4].map((wz) => ({ geo: new THREE.CylinderGeometry(1.1, 1.1, 0.8, 12).rotateX(Math.PI / 2), color: 0x2b2622, pos: [wx, 1.1, wz] }))),
      ]);
      const m = new THREE.Mesh(car, K.paint(0xffffff, { vertexColors: true })); m.castShadow = true; m.userData.live = true; g.add(m);
      this.train.cars.push(m);
    });
    bakeStatic(g);
  }

  buildPit(K) {
    const g = K.group;
    // the planting box: a matchbox sunk into the floor
    const mb = new THREE.Mesh(new K.RoundedBoxGeometry(4, 1.2, 3, 2, 0.3), K.std({ color: 0x3a6fb0, roughness: 0.7 }));
    mb.position.set(BOX_X - 1, 0.6, 0); mb.castShadow = true; g.add(mb);
    // the landing pillow
    const pc = K.TX.makeCanvas(256), p2 = pc.getContext('2d');
    p2.fillStyle = '#f7f1e6'; p2.fillRect(0, 0, 256, 256);
    p2.fillStyle = '#9fd1c4'; for (let y = 0; y < 256; y += 32) p2.fillRect(0, y, 256, 12);
    const pillow = new THREE.Mesh(new K.RoundedBoxGeometry(36, 8, 32, 4, 3.5), new THREE.MeshPhysicalMaterial({ map: K.TX.toTexture(pc, { repeat: [1, 1] }), roughness: 0.9, sheen: 0.8, sheenColor: 0xffffff }));
    pillow.position.set(BAR_X + 16, 4, 0); pillow.castShadow = true; pillow.receiveShadow = true; g.add(pillow);
    this.pillow = pillow;
    K.contact(BAR_X + 16, 0, 20, 22, 0.4);
    // two rulers stood up in lumps of modelling clay, clothes pegs holding the skewer bar
    const rc = K.TX.makeCanvas(64, 1024), r2 = rc.getContext('2d');
    r2.fillStyle = '#e9d3a0'; r2.fillRect(0, 0, 64, 1024);
    r2.fillStyle = '#3a3634';
    for (let k = 0; k <= 40; k++) { const y = 1024 - k * 25.6; r2.fillRect(0, y - 1, k % 5 === 0 ? 30 : 16, 2); if (k % 10 === 0 && k) { r2.font = '18px Rubik, sans-serif'; r2.fillText(String(k / 10 * 2), 34, y + 6); } }
    const rulerM = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(rc, { wrap: false }), roughness: 0.55 });
    this.pegs = [];
    for (const z of [-12, 12]) {
      const ru = new THREE.Mesh(new K.RoundedBoxGeometry(3, 40, 0.5, 1, 0.12), rulerM);
      ru.position.set(BAR_X, 20, z); ru.castShadow = true; g.add(ru);
      const clay = new THREE.Mesh(new THREE.SphereGeometry(3.4, 16, 10), K.std({ color: 0xe23b2e, roughness: 0.85 }));
      clay.position.set(BAR_X, 1.2, z); clay.scale.set(1.2, 0.55, 1.2); clay.castShadow = true; g.add(clay);
      const peg = new THREE.Mesh(K.merge([
        { geo: new K.RoundedBoxGeometry(0.9, 6, 1.1, 1, 0.2), color: 0xd9b48a, pos: [-0.6, -1.5, 0] },
        { geo: new K.RoundedBoxGeometry(0.9, 6, 1.1, 1, 0.2), color: 0xd9b48a, pos: [0.6, -1.5, 0] },
        { geo: new THREE.TorusGeometry(0.6, 0.15, 6, 12), color: 0xc8ccd2, pos: [0, -2.5, 0] },
      ]), K.std({ vertexColors: true, roughness: 0.6 }));
      peg.castShadow = true; g.add(peg);
      this.pegs.push({ peg, z });
    }
    this.barMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 28, 8).rotateX(Math.PI / 2), K.std({ color: 0xe6c99a, roughness: 0.6 }));
    this.barMesh.castShadow = true; g.add(this.barMesh);
    // a big card showing the height, propped against the pillow
    this.hc = K.TX.makeCanvas(256, 128);
    this.hTex = K.TX.toTexture(this.hc, { wrap: false });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ map: this.hTex, roughness: 0.9 }));
    card.position.set(BAR_X + 24, 11.5, 16.4); card.rotation.x = -0.2; g.add(card);
    this.setBar(5);
    // the crowd on cushions along the far side
    const spots = [];
    for (let k = 0; k < 6; k++) spots.push({ x: -40 + k * 14, y: 0, z: -34 - (k % 2) * 6, ry: 0.15, size: 11 + this.r() * 2 });
    for (let k = 0; k < 4; k++) spots.push({ x: BAR_X + 40 + (k % 2) * 10, y: 0, z: -14 + k * 12, ry: -1.3, size: 11 });
    this.crowd = crowd(g, spots, 61);
    const comps = this.ctx.competitors;
    [[-70, -40], [20, -46], [60, 30]].forEach(([x, z], k) => {
      const b = banner(comps[k % comps.length].code, 14, { M: K.M, seed: 50 + k });
      b.position.set(x, 0, z); b.rotation.y = k === 2 ? -2.6 : 0.2;
      g.add(b);
    });
  }

  setBar(h) {
    this.bar = h;
    const y = h * U;
    this.barY = y;
    this.barMesh.position.set(BAR_X, y + 0.35, 0); this.barMesh.rotation.set(0, 0, 0);
    this.barFall = null;
    for (const p of this.pegs) p.peg.position.set(BAR_X, y + 0.2, p.z);
    const c = this.hc.getContext('2d');
    c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 256, 128);
    c.strokeStyle = '#2f4f7a'; c.lineWidth = 8; c.strokeRect(6, 6, 244, 116);
    c.fillStyle = '#2f4f7a'; c.font = '74px "Lilita One", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(h.toFixed(2), 128, 68);
    this.hTex.needsUpdate = true;
  }

  knockBar() {
    this.barFall = { t: 0, vy: 0, y: this.barY + 0.35, rz: 0, dir: this.r() < 0.5 ? -1 : 1 };
    this.ctx.sound.clack(0);
  }

  // where the hands are during the swing, u 0..1: the straw bends, and stands up straight at PUSH_U
  handsAt(u) {
    const p0 = this.va.px;
    const a0 = Math.atan2(9.5, BOX_X - (p0 + 1.5));
    const k = Math.min(1, u / PUSH_U), sm = k * k * (3 - 2 * k);
    const ang = Math.PI - a0 + (Math.PI / 2 - (Math.PI - a0)) * sm - 0.9 * Math.max(0, u - PUSH_U);
    const bend = 1.7 * Math.sin(Math.PI * Math.min(1, u / PUSH_U));
    const chord = PL * (bend > 0.01 ? Math.sin(bend / 2) / (bend / 2) : 1);
    return { x: BOX_X + Math.cos(ang) * chord, y: Math.sin(ang) * chord, ang, bend };
  }
  // the body's tilt in the swing: hang, rock back, then upside down along the straw
  swingPitch(u) { const k = Math.min(1, u / PUSH_U), sm = k * k * (3 - 2 * k); return -2.95 * sm - 0.25 * Math.max(0, u - PUSH_U); }

  setStraw(v, bx, by, dirAng, bend) {
    // the chain starts at the bottom end and curls by `bend` in total
    v.straw.position.set(bx, by, 0);
    v.straw.rotation.set(0, 0, dirAng - Math.PI / 2 - bend / 2);
    for (let k = 1; k < SEGS; k++) v.segs[k].rotation.z = bend / (SEGS - 1);
    v.segs[0].rotation.z = 0;
  }

  // everything in the playroom that moves by itself
  ambient(dt, tt) {
    this.particles.update(dt);
    // the bar falling off the pegs
    if (this.barFall) {
      const f = this.barFall;
      f.t += dt; f.vy -= G * dt; f.y = Math.max(0.4, f.y + f.vy * dt); f.rz += dt * 2 * f.dir;
      this.barMesh.position.set(BAR_X + Math.min(6, f.t * 4), f.y, 0);
      this.barMesh.rotation.set(0, clamp(f.rz * 0.3, -0.5, 0.5), 0);
    }
    this.crowd.update(tt, this.excite);
    // the train goes round and round; the rocking horse rocks a little
    const tr = this.train, a0 = tt * 0.45;
    tr.cars.forEach((m, k) => { const a = a0 - k * 0.42; m.position.set(tr.T0.x + Math.cos(a) * tr.T0.r, 0.6, tr.T0.z + Math.sin(a) * tr.T0.r); m.rotation.y = -a - Math.PI / 2 + Math.PI; });
    this.horse.rotation.z = Math.sin(tt * 1.4) * 0.06;
  }

  dispose() { for (const v of this.vaulters) v.fig.dispose(); }

  // on top of the landing pillow, the rainbow behind
  ceremonySpot() { return { x: BAR_X + 16, y: 8, z: 0, style: 'blocks', gear: 'sprint', yaw: 0.3, pitch: 0.3, width: 40 }; }
}

