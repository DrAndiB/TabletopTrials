// The garage on a winter evening: a halfpipe made of a big sheet of cardboard, bent into a U between two walls of books
// and dusted with icing sugar, tin robots along the edge, snow blowing in under the door.
import * as THREE from '../../vendor/three.bundle.js';
import { robotCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { Particles } from '../fx.js';
import { clamp, makeNoise2D, TAU } from '../util.js';
import { Play, closeRoom } from '../play.js';
import { glowTexture, FairyLights, paneWindow, nightSky } from '../venues.js';

export const FB = 14, RP = 22, VW = 4;       // flat bottom width, transition radius, vertical wall above it
export const H = RP + VW;                // lip height
export const QT = FB / 2 + (Math.PI / 2) * RP, QL = QT + VW;   // where the transition ends, and the lip (along the surface)
export const ZL = FB / 2 + RP;               // how far the walls are from the middle
export const LEN = 290, X0 = 14;
export const COM = 4.2;                // the middle of the rider: tricks turn round it

// the U: position (z, y) and wall angle at a distance q along the surface from the middle (+q = right)
export function surf(q) {
  const s = Math.sign(q) || 1, a = Math.abs(q);
  if (a <= FB / 2) return { z: q, y: 0, ang: 0 };
  if (a <= QT) { const t = (a - FB / 2) / RP; return { z: s * (FB / 2 + RP * Math.sin(t)), y: RP * (1 - Math.cos(t)), ang: s * t }; }
  return { z: s * (FB / 2 + RP), y: RP + (a - QT), ang: s * Math.PI / 2 };
}

export class GarageStage extends Play {
  constructor(ctx) { super(ctx); this.riders = []; }

  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // the garage on a winter evening: cool strip lights overhead, snow blowing past the door
    R.setLighting({
      sunDir: [0.15, 1, 0.25], sunColor: 0xf2f6ff, sunIntensity: 2.1,
      hemiSky: 0xd6e2f2, hemiGround: 0x4a4440, hemiIntensity: 0.62,
      envIntensity: 0.5, exposure: 0.98, background: 0x15181e, shadowRadius: 3,
    });
    this.noise = makeNoise2D(29);
    this.buildRoom(K);
    this.buildPipe(K);
    this.buildCrowd(K, competitors);
    this.particles = new Particles(K.group, 700);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    const boardGeo = K.merge([
      { geo: new K.RoundedBoxGeometry(9.5, 0.45, 2.3, 2, 0.2), color: 0xe9d3a0 },
      { geo: new THREE.BoxGeometry(0.6, 0.5, 1.6), color: 0x1f1a17, pos: [-2.2, 0.3, 0] },
      { geo: new THREE.BoxGeometry(0.6, 0.5, 1.6), color: 0x1f1a17, pos: [2.2, 0.3, 0] },
    ]);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('helmet');
      const rig = new THREE.Group(), spin = new THREE.Group();
      spin.position.y = COM; rig.add(spin); spin.add(fig.root);
      const board = new THREE.Mesh(boardGeo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.5 }));
      board.castShadow = true;
      // a stripe in the team colour along the board
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(7, 0.05, 0.7), K.paint(c.paint.shirt));
      stripe.position.y = 0.25; board.add(stripe);
      spin.add(board);
      K.group.add(rig);
      const home = { x: 5 + i * 9, z: -(ZL + 12), y: H + 0.6 }, me = c.human;
      rig.position.set(home.x, home.y, home.z); rig.rotation.set(0, 0.35, 0);
      fig.root.position.y = -COM; board.position.set(-4.6, 0.2 - COM, -1); board.rotation.y = Math.PI / 2;
      this.riders.push({ c, i, me, fig, rig, spin, board, idle: this.r() * 10, home });
    });
    this.me = this.riders.find((r) => r.me);
    closeRoom(K, [{ x: LEN / 2, z: 160, ry: Math.PI, w: 800 }], { h: 260, color: 0xb8bcc2, trim: 0xdfe3e8 });
  }

  buildRoom(K) {
    const g = K.group;
    // a grey concrete floor with an oil stain, a painted parking line, pegboard on the back wall
    const fc = K.TX.makeCanvas(512), f = fc.getContext('2d');
    f.fillStyle = '#8f9196'; f.fillRect(0, 0, 512, 512);
    const img = f.getImageData(0, 0, 512, 512), d = img.data;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const k = (y * 512 + x) * 4, v = 0.88 + 0.12 * this.noise.noise(x * 0.04, y * 0.04) + (Math.random() - 0.5) * 0.06; d[k] *= v; d[k + 1] *= v; d[k + 2] *= v; }
    f.putImageData(img, 0, 0);
    f.strokeStyle = 'rgba(60,60,64,0.6)'; f.lineWidth = 2; f.beginPath(); f.moveTo(256, 0); f.lineTo(256, 512); f.moveTo(0, 256); f.lineTo(512, 256); f.stroke();
    const conc = new THREE.Mesh(new THREE.PlaneGeometry(800, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(fc, { repeat: [4, 3] }), roughness: 0.85 }));
    conc.position.set(LEN / 2, 0, 0); conc.receiveShadow = true; g.add(conc);
    const stain = new THREE.Mesh(new THREE.CircleGeometry(22, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.25, transparent: true, opacity: 0.45, polygonOffset: true, polygonOffsetFactor: -2 }));
    stain.position.set(LEN + 50, 0.1, 60); stain.scale.set(1.4, 1, 0.8); g.add(stain);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(600, 4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    line.position.set(LEN / 2, 0.1, 80); g.add(line);
    // the back wall: pegboard with tools hung on it
    const pc = K.TX.makeCanvas(256), p2 = pc.getContext('2d');
    p2.fillStyle = '#c49a6c'; p2.fillRect(0, 0, 256, 256); p2.fillStyle = '#5e4630';
    for (let y = 8; y < 256; y += 16) for (let x = 8; x < 256; x += 16) { p2.beginPath(); p2.arc(x, y, 2.4, 0, TAU); p2.fill(); }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(800, 260), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(pc, { repeat: [24, 8] }), roughness: 0.9 }));
    wall.position.set(LEN / 2, 130, -160); wall.receiveShadow = true; g.add(wall);
    const wall2 = new THREE.Mesh(new THREE.PlaneGeometry(600, 260), K.std({ color: 0x5c7389, roughness: 0.95 }));
    wall2.position.set(-60, 130, 0); wall2.rotation.y = Math.PI / 2; g.add(wall2);
    const tool = (x, y, parts) => { const m = new THREE.Mesh(K.merge(parts), K.std({ vertexColors: true, roughness: 0.45, metalness: 0.4 })); m.position.set(x, y, -158); m.castShadow = true; g.add(m); };
    const steel = 0xc8ccd2;
    // hammer, spanners, saw, screwdrivers
    tool(30, 120, [{ geo: new THREE.BoxGeometry(3, 30, 2), color: 0xb5473a }, { geo: new THREE.BoxGeometry(14, 5, 3), color: steel, pos: [0, 16, 0] }]);
    for (let k = 0; k < 4; k++) tool(56 + k * 8, 112 + k * 2, [{ geo: new THREE.BoxGeometry(2.4, 22 + k * 4, 1), color: steel }, { geo: new THREE.TorusGeometry(2.4 + k * 0.3, 0.8, 6, 12), color: steel, pos: [0, 12 + k * 2, 0] }]);
    tool(130, 116, [{ geo: new THREE.BoxGeometry(40, 12, 0.6), color: steel }, { geo: new THREE.BoxGeometry(10, 10, 2.4), color: 0x2f6fe0, pos: [24, 1, 0] }]);
    for (let k = 0; k < 5; k++) tool(176 + k * 7, 118, [{ geo: new THREE.CylinderGeometry(1.4, 1.4, 9, 10), color: [0xd9472b, 0xf2c230, 0x2fae5a, 0x2f6fe0, 0x2b2622][k], pos: [0, 4, 0] }, { geo: new THREE.CylinderGeometry(0.4, 0.4, 12, 6), color: steel, pos: [0, -6, 0] }]);
    // a workbench along the back with paint tins and a vice
    const bench = new THREE.Mesh(new THREE.BoxGeometry(180, 4, 36), K.std({ color: 0xa47b5a, roughness: 0.7 })); bench.position.set(110, 50, -140); bench.castShadow = true; bench.receiveShadow = true; g.add(bench);
    for (const x of [26, 194]) for (const z of [-154, -126]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(4, 48, 4), K.std({ color: 0x7a5a3e })); leg.position.set(x, 24, z); g.add(leg); }
    [[0xd9472b, 60], [0x2f6fe0, 74], [0xf2c230, 88], [0xf7f2e8, 160]].forEach(([col, x], k) => {
      const tin = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 9, 20), K.metal(0xc8ccd2, 0.35)); tin.position.set(x, 56.5, -136 + (k % 2) * 6); tin.castShadow = true; g.add(tin);
      const lab = new THREE.Mesh(new THREE.CylinderGeometry(5.05, 5.05, 5, 20, 1, true), K.paint(col)); lab.position.copy(tin.position); g.add(lab);
      const drip = new THREE.Mesh(new THREE.SphereGeometry(5.05, 16, 6, 0, TAU, 0, 0.5), K.paint(col)); drip.position.set(x, 61, tin.position.z); g.add(drip);
    });
    // the garage door on the right, open a crack, snow blowing in under it and the evening outside
    const dc = K.TX.makeCanvas(256), d2 = dc.getContext('2d');
    d2.fillStyle = '#e9ebee'; d2.fillRect(0, 0, 256, 256); d2.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < 256; y += 32) d2.fillRect(0, y, 256, 4);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(300, 150), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(dc, { repeat: [1, 1] }), roughness: 0.6, metalness: 0.3 }));
    door.position.set(LEN + 120, 102, 0); door.rotation.y = -Math.PI / 2; g.add(door);
    const gap = new THREE.Mesh(new THREE.PlaneGeometry(300, 27), new THREE.MeshBasicMaterial({ color: 0x24305a }));
    gap.position.set(LEN + 120.2, 13.5, 0); gap.rotation.y = -Math.PI / 2; g.add(gap);
    this.doorX = LEN + 116;
    // two fluorescent strip lights hanging over the pipe
    this.strips = [];
    for (const x of [LEN * 0.3, LEN * 0.7]) {
      const housing = new THREE.Mesh(new K.RoundedBoxGeometry(80, 3, 8, 2, 1), K.paint(0xf7f2e8)); housing.position.set(x, 116, 0); g.add(housing);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 76, 12).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf4f8ff })); tube.position.set(x, 113.4, 0); g.add(tube);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xdfeaff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.set(x, 112, 0); glow.scale.set(110, 36, 1); g.add(glow);
      for (const sx of [-30, 30]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 40, 4), K.metal(0x8a8e94, 0.4)); ch.position.set(x + sx, 136, 0); g.add(ch); }
      this.strips.push({ tube, glow });
    }
    // mountains cut out of cardboard and painted, standing behind the start; a window with the night outside over them
    const peaks = (x, w, h, sky, rock, snow, pts) => {
      const c = K.TX.makeCanvas(1024, 512), p = c.getContext('2d'), X = (u) => u * 1024, Y = (v) => 512 - v * 500;
      const line = (d) => { p.beginPath(); p.moveTo(0, 512); pts.forEach(([u, v]) => p.lineTo(X(u), Y(v) + d)); p.lineTo(1024, 512); p.closePath(); };
      line(0); p.fillStyle = '#c69a62'; p.fill(); line(9); p.fillStyle = rock; p.fill(); p.save(); p.clip();
      // snow on every top, with a jagged edge
      p.fillStyle = snow;
      pts.forEach(([u, v], k) => { if (k % 2 === 0) return; p.beginPath(); p.moveTo(X(u), Y(v) + 9); const s = 150 * v; for (let j = 0; j <= 6; j++) p.lineTo(X(u) + s * (1 - j / 3), Y(v) + 9 + s * (0.85 + (j % 2) * 0.35)); p.closePath(); p.fill(); });
      p.fillStyle = sky; for (let k = 0; k < 26; k++) p.fillRect(((k * 197) % 1024), 512 - ((k * 83) % 150), 60 + (k % 5) * 22, 5);
      p.restore();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.9, alphaTest: 0.5, side: THREE.DoubleSide }));
      m.position.set(x, h / 2, 0); m.rotation.y = Math.PI / 2; m.castShadow = true; m.receiveShadow = true; g.add(m);
    };
    peaks(-40, 290, 128, 'rgba(255,255,255,0.12)', '#3f6ea8', '#dcebfa', [[0, 0.5], [0.1, 0.72], [0.22, 0.48], [0.36, 0.98], [0.52, 0.55], [0.66, 0.86], [0.8, 0.5], [0.92, 0.7], [1, 0.45]]);
    peaks(-20, 220, 74, 'rgba(255,255,255,0.16)', '#5f93c9', '#ffffff', [[0, 0.3], [0.13, 0.75], [0.27, 0.42], [0.42, 0.68], [0.55, 0.4], [0.74, 0.97], [0.88, 0.45], [1, 0.62]]);
    this.win0 = paneWindow(g, { x: -58, y: 172, z: 0, w: 120, h: 70, ry: Math.PI / 2, sky: nightSky(4), snow: 40 });
    // fairy lights across the pipe
    const zig = []; for (let k = 0; k < 9; k++) zig.push([-6 + k * 40, H + 44, (k % 2 ? 1 : -1) * (ZL + 22)]);
    this.fairy = new FairyLights(g, zig, { sag: 7, per: 6, halo: 7, seed: 12 });
    // a bike leaning on the side wall
    const bike = new THREE.Group(); bike.position.set(-48, 0, -128); bike.rotation.y = Math.PI / 2 + 0.15; g.add(bike);
    const red = K.paint(0xd9472b), blk = K.std({ color: 0x1f1a17, roughness: 0.6 });
    for (const x of [-22, 22]) { const w = new THREE.Mesh(new THREE.TorusGeometry(14, 1.6, 8, 32), blk); w.position.set(x, 15.6, 0); w.castShadow = true; bike.add(w); const hub = new THREE.Mesh(new THREE.TorusGeometry(13, 0.25, 4, 24), K.metal(0xc8ccd2, 0.3)); hub.position.copy(w.position); bike.add(hub); }
    const bar = (len, x, y, rz) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, len, 8), red); m.position.set(x, y, 0); m.rotation.z = rz; m.castShadow = true; bike.add(m); };
    bar(30, 0, 28, Math.PI / 2); bar(24, -12, 22, -0.75); bar(26, 10, 22, 0.75); bar(18, -20, 22, 0.25);
    const saddle = new THREE.Mesh(new K.RoundedBoxGeometry(9, 2, 4, 2, 0.8), blk); saddle.position.set(-16, 32, 0); bike.add(saddle);
    const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 16, 8).rotateX(Math.PI / 2), blk); hb.position.set(18, 36, 0); bike.add(hb);
  }

  buildPipe(K) {
    const g = K.group;
    // the U profile, from the left lip to the right lip
    const prof = [];
    for (let q = -QL; q <= QL + 0.01; q += 1) prof.push(surf(q));
    const pos = [], uv = [], idx = [];
    const NX = 54;
    for (let i = 0; i <= NX; i++) {
      const x = (LEN * i) / NX;
      prof.forEach((p, j) => { pos.push(x, p.y + 0.6, p.z); uv.push(j / (prof.length - 1), x / 40); });
    }
    const M = prof.length;
    for (let i = 0; i < NX; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    // icing sugar over cardboard: white, with brown showing through towards the lips
    const C = 256, cc = K.TX.makeCanvas(C), c = cc.getContext('2d');
    const img = c.createImageData(C, C);
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const k = (y * C + x) * 4, u = x / C, n = this.noise.noise(x * 0.06, y * 0.06);
      const edge = Math.abs(u - 0.5) * 2;
      const snow = clamp(1.3 - edge * edge * 1.15 + (n - 0.5) * 0.7, 0, 1);
      // a line sprayed across in blue every so often, as they do on the real ones
      const dye = Math.abs(y - 128 + (n - 0.5) * 8) < 4 ? 0.55 : 0;
      img.data[k] = (190 + (246 - 190) * snow) * (1 - dye) + 96 * dye; img.data[k + 1] = (150 + (248 - 150) * snow) * (1 - dye) + 168 * dye; img.data[k + 2] = (108 + (252 - 108) * snow) * (1 - dye) + 232 * dye; img.data[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    const pipe = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc), roughness: 0.85, side: THREE.DoubleSide }));
    pipe.receiveShadow = true; pipe.castShadow = true; g.add(pipe);
    // pencils for coping along both lips, walls of books holding the cardboard up, decks on top
    for (const s of [-1, 1]) {
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, LEN, 8).rotateZ(Math.PI / 2), K.paint(s > 0 ? 0x3d7bd9 : 0xf2c230));
      pen.position.set(LEN / 2, H + 0.6, s * (FB / 2 + RP + 0.9)); pen.castShadow = true; g.add(pen);
      const deck = new THREE.Mesh(new K.RoundedBoxGeometry(LEN, 2, 22, 2, 0.8), K.std({ color: 0xc8a06a, roughness: 0.8 }));
      deck.position.set(LEN / 2, H - 0.4, s * (FB / 2 + RP + 12)); deck.castShadow = true; deck.receiveShadow = true; g.add(deck);
    }
    const books = [], cols = [0xb5473a, 0x2f4f7a, 0x2fae5a, 0xf2c230, 0x8a55c9, 0xef7d2c, 0x3d7bd9, 0x9c6b3f];
    for (const s of [-1, 1]) for (let x = 6; x < LEN; x += 24) {
      const n = Math.round((H - 1.4) / 2.6), th = (H - 1.4) / n;
      for (let k = 0; k < n; k++) books.push({ x: x + (this.r() - 0.5) * 1.5, y: th * k + th / 2, z: s * (FB / 2 + RP + 12), ry: (this.r() - 0.5) * 0.1, sx: 21, sy: th * 0.96, sz: 16, color: cols[(books.length * 3) % cols.length] });
    }
    K.instances(new K.RoundedBoxGeometry(1, 1, 1, 1, 0.06), K.std({ roughness: 0.65 }), books, { colors: true });
    K.contact(LEN / 2, 0, LEN / 2 + 10, QL + 20, 0.4);
    // the start: a little platform at the top of the right wall
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshStandardMaterial({ color: 0xe23b2e, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(X0 - 4, H + 9, FB / 2 + RP + 6); g.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 12, 6), K.std({ color: 0xe9d3a8 }));
    pole.position.set(X0 - 8, H + 6, FB / 2 + RP + 6); g.add(pole);
  }

  buildCrowd(K, competitors) {
    const spots = [];
    for (let k = 0; k < 18; k++) spots.push({ x: 56 + Math.floor(k / 2) * 26 + this.r() * 8, y: H + 0.6, z: (k % 2 ? 1 : -1) * (FB / 2 + RP + 18 + this.r() * 2), ry: k % 2 ? Math.PI : 0, size: 7 + this.r() * 1.5 });
    // the rest beside the run-out at the end of the pipe, turned towards where the riders stop
    for (let k = 0; k < 4; k++) { const x = LEN + 14 + k * 12, z = -36 - k * 7; spots.push({ x, y: 0, z, ry: Math.atan2(LEN + 8 - x, -z), size: 13 }); }
    // the crowd: tin robots and action figures, lights blinking on their heads
    this.crowd = robotCrowd(K.group, spots, 37);
    [[LEN + 14, -50], [LEN + 14, 50]].forEach(([x, z], k) => {
      const b = banner(competitors[k % competitors.length].code, 16, { M: K.M, seed: 20 + k });
      b.position.set(x, 0, z); b.rotation.y = -Math.PI / 2;
      K.group.add(b);
    });
  }

  ambient(dt, tt) {
    this.particles.update(dt);
    this.crowd.update(tt, this.excite); this.fairy.update(tt); this.win0.update(dt, tt);
    // a strip light that flickers now and then; snow blowing in under the door
    const fl = Math.sin(tt * 0.7) > 0.96 && Math.sin(tt * 47) > 0 ? 0.35 : 1;
    this.strips[1].glow.material.opacity = 0.5 * fl; this.strips[1].tube.material.color.setScalar(fl > 0.5 ? 1 : 0.6);
    this.snowT = (this.snowT || 0) - dt;
    if (this.snowT <= 0 && this.ctx.kit.quality.grass > 0.5) { this.snowT = 0.08; this.particles.emit(this.doorX, 2 + Math.random() * 10, (Math.random() - 0.5) * 200, { vx: -14, spread: 3, up: 1.5, color: 0xffffff, size: 0.7, life: 3, alpha: 0.85, grav: 2, grow: 1 }); }
  }
  dispose() { for (const r of this.riders) r.fig.dispose(); }

  // on the workbench, paint tins for a podium, the pegboard behind
  ceremonySpot() {
    for (const o of this.fairy.parts) o.visible = false;       // the string of lights would hang in front of the podium
    return { x: 110, y: 52, z: -136, style: 'tins', gear: 'helmet', yaw: 0, pitch: 0.12, width: 46 };
  }
}

