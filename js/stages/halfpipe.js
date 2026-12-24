// The garage on a winter evening: a halfpipe made of a big sheet of cardboard, bent into a U between two walls of books
// and dusted with icing sugar, tin robots along the edge, snow blowing in under the door.
import * as THREE from '../../vendor/three.bundle.js';
import { robotCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { Particles } from '../fx.js';
import { clamp, makeNoise2D, rng, TAU } from '../util.js';
import { S } from '../dressing.js';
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
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('helmet');
      const rig = new THREE.Group(), spin = new THREE.Group();
      spin.position.y = COM; rig.add(spin); spin.add(fig.root);
      const board = new THREE.Group(); K.M.place('gear/snowboard', 0, -0.22, 0, { parent: board, color: c.paint.shirt });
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
    const M = K.M, hang = (path, x, y, o = {}) => M.place(`garage/${path}`, x, y, -157.6, o);
    hang('hammer_h', 24, 134); hang('hammer_h', 48, 131, { scale: 0.8, ry: Math.PI });
    for (let k = 0; k < 5; k++) hang('wrench_h', 68 + k * 8, 118 + k * 1.2, { scale: 0.75 + k * 0.12 });
    hang('pliers_h', 118, 122); hang('pliers_h', 130, 121, { scale: 0.85, color: 0x3d7bd9 }); hang('pbrush_h', 146, 120); hang('pbrush_h', 156, 119, { scale: 0.8 });
    M.many('garage/driver_v', [0xd9472b, 0xf2c230, 0x2fae5a, 0x2f6fe0, 0x2b2622].map((color, k) => ({ x: 172 + k * 6.4, y: 130, z: -157, s: 0.8 + (k % 3) * 0.12, color })));
    hang('cord', 222, 128); hang('muffs', 250, 124); hang('level', 118, 146);
    // a workbench along the back; the middle stays free, for the podium
    const top = { color: 0xb08254, rough: 0.6, code: S.wood }, leg = { color: 0x8a6240, rough: 0.7, code: S.woodUp };
    M.build([...[-1, 0, 1].map((k) => ({ geo: M.box(182, 4, 11.8, 0.5), pos: [0, 50, k * 12.1], ...top, color: [0xa97b4e, 0xb58a5c, 0xb08254][k + 1] })), { geo: M.box(172, 7, 2.4, 0.4), pos: [0, 44.6, 16], ...top }, { geo: M.box(168, 2.4, 30, 0.4), pos: [0, 14, 0], ...top },
      ...[-84, 84].flatMap((x) => [-14, 14].map((z) => ({ geo: M.box(5, 48, 5, 0.6), pos: [x, 24, z], ...leg })))], { x: 110, z: -140 });
    K.contact(110, -138, 96, 24, 0.4);
    M.place('garage/vise', 36, 52, -137); M.place('garage/canshut', 62, 52, -142, { scale: 0.66 }); M.place('garage/canshut', 76, 52, -148, { scale: 0.5, ry: 2 }); M.place('garage/radio', 176, 52, -148, { ry: -0.1, scale: 0.86 }); M.place('garage/oilcan', 150, 52, -131, { ry: 0.6, scale: 0.7 });
    M.place('garage/sockets', 50, 15.2, -139, { ry: 1.5 }); M.place('garage/drill', 104, 15.2, -139, { ry: 0.3 }); M.place('garage/crate', 158, 15.2, -139, { color: 0x3d7bd9, scale: 0.8 });
    // the garage door on the right, open a crack, snow blowing in under it and the evening outside
    const slat = { color: 0xe4e7ea, rough: 0.5 }, inner = { color: 0xd3d8dd, rough: 0.55 }, dp = [];
    for (let k = 0; k < 6; k++) { dp.push({ geo: M.box(2, 24.6, 300, 0.6), pos: [0, 39.5 + k * 25, 0], ...slat }); for (let j = 0; j < 6; j++) dp.push({ geo: M.box(0.8, 14, 40, 0.35), pos: [-1.1, 39.5 + k * 25, -125 + j * 50], ...inner }); }
    for (const s of [-1, 1]) dp.push({ geo: M.box(5, 190, 7, 0.6), pos: [0.5, 95, s * 154], color: 0x8f979f, rough: 0.4, metal: 0.8 });
    dp.push({ geo: M.box(2.6, 2.4, 300, 0.8), pos: [0, 26.4, 0], color: 0x2b2f34, rough: 0.8 });
    M.build(dp, { x: LEN + 119, cast: false });
    // the wall round the door
    const plaster = { color: 0x5c7389, rough: 0.95 };
    M.build([{ geo: new THREE.BoxGeometry(4, 80, 330), pos: [0, 229, 0], ...plaster }, ...[-1, 1].map((s) => ({ geo: new THREE.BoxGeometry(4, 189, 10), pos: [0, 94.5, s * 162], ...plaster }))], { x: LEN + 122, cast: false });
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
    // mountains cut out of cardboard and painted, one behind the other; a window with the night outside over them
    const peaks = (x, w, h, pts, { rock, shade, mist, pines = 0, seed = 1 }) => {
      const C = 1024, R0 = 512, c = K.TX.makeCanvas(C, R0), p = c.getContext('2d'), X = (u) => u * C, Y = (v) => R0 - v * R0, r = rng(seed);
      const gr = p.createLinearGradient(0, 0, 0, R0); gr.addColorStop(0, rock); gr.addColorStop(0.75, rock); gr.addColorStop(1, mist); p.fillStyle = gr; p.fillRect(0, 0, C, R0);
      const jag = (a, b, n, amp) => { const out = []; for (let k = 0; k <= n; k++) { const t = k / n; out.push([a[0] + (b[0] - a[0]) * t + (k && k < n ? (r() - 0.5) * amp : 0), a[1] + (b[1] - a[1]) * t + (k && k < n ? (r() - 0.5) * amp * 0.5 : 0)]); } return out; };
      const fill = (list, col) => { p.fillStyle = col; p.beginPath(); list.forEach(([a, b], k) => (k ? p.lineTo(a, b) : p.moveTo(a, b))); p.closePath(); p.fill(); };
      pts.forEach(([u, v], k) => {
        if (k % 2 === 0) return;
        const T = [X(u), Y(v)], L = pts[k - 1], N = pts[k + 1] || [u + 0.12, v - 0.2], foot = [X(u) + (r() - 0.4) * 90, R0], ridge = jag(T, foot, 9, 46), gs = p.createLinearGradient(0, T[1], 0, R0);
        gs.addColorStop(0, shade); gs.addColorStop(1, mist);
        fill([...ridge, [X(N[0]) + 30, R0], [X(N[0]), Y(N[1]) - 6], [T[0] + 4, T[1] - 14]], gs);
        // snow: white in the light, blue in the shade, the edge running down the gullies
        const cut = 0.34 + r() * 0.12, along = (P, t) => [T[0] + (X(P[0]) - T[0]) * t, T[1] + (Y(P[1]) - T[1]) * t], deep = (R0 - T[1]) * cut, mid = [T[0] + (foot[0] - T[0]) * cut * 1.1, T[1] + deep * 1.15];
        const zig = (a, b) => { const out = []; for (let j = 0; j <= 8; j++) { const t = j / 8; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (j % 2 ? 1 : -0.3) * (14 + r() * 26)]); } return out; };
        fill([[T[0], T[1] - 16], ...zig(along(L, 0.72), mid)], '#ffffff'); fill([[T[0], T[1] - 16], ...ridge.filter((q) => q[1] < mid[1]), ...zig(mid, along(N, 0.72))], '#bcd0ea');
        p.lineCap = 'round'; for (let j = 0; j < 16; j++) { const s = r() < 0.5 ? -1 : 1, a = T[0] + s * r() * 120, b = T[1] + 60 + r() * (R0 - T[1] - 70); p.strokeStyle = s < 0 ? 'rgba(255,255,255,0.16)' : 'rgba(20,40,80,0.16)'; p.lineWidth = 3 + r() * 5; p.beginPath(); p.moveTo(a, b); p.lineTo(a + s * (14 + r() * 26), b + 24 + r() * 34); p.stroke(); }
      });
      // a wood along the foot
      for (let k = 0; k < pines; k++) { const a = (k + r() * 0.8) * (C / pines), s = 20 + r() * 26, b = R0 - r() * 34 + 6; for (let j = 0; j < 3; j++) { const y = b - j * s * 0.62, q = s * (0.62 - j * 0.14); fill([[a, y - s], [a + q, y], [a - q, y]], ['#1f5a4c', '#256a58', '#2d7a64'][j]); fill([[a, y - s], [a + q * 0.42, y - s * 0.52], [a, y - s * 0.62], [a - q * 0.42, y - s * 0.52]], '#eef5fb'); } }
      p.strokeStyle = 'rgba(255,255,255,0.05)'; for (let k = 0; k < 160; k++) { p.lineWidth = 1 + r() * 2; const b = r() * R0; p.beginPath(); p.moveTo(r() * C, b); p.lineTo(r() * C, b + (r() - 0.5) * 20); p.stroke(); }
      // the sheet itself: 1.4 thick, its cut edge showing the brown card
      const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); pts.forEach(([u, v]) => sh.lineTo((u - 0.5) * w, v * h)); sh.lineTo(w / 2, 0); sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false }), uv = geo.attributes.uv, q = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, q.getX(i) / w + 0.5, q.getY(i) / h);
      const m = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.9 }), K.std({ color: 0xc69a62, roughness: 0.95 })]);
      m.position.set(x, 0, 0); m.rotation.y = Math.PI / 2; m.castShadow = true; m.receiveShadow = true; g.add(m);
    };
    peaks(-48, 306, 140, [[0, 0.52], [0.09, 0.74], [0.2, 0.5], [0.34, 0.98], [0.5, 0.56], [0.64, 0.86], [0.79, 0.5], [0.91, 0.76], [1, 0.46]], { rock: '#6f8fc0', shade: '#5272a6', mist: '#a9c0de', seed: 3 });
    peaks(-36, 270, 96, [[0, 0.4], [0.15, 0.8], [0.3, 0.44], [0.47, 0.7], [0.6, 0.42], [0.78, 0.96], [0.92, 0.5], [1, 0.62]], { rock: '#4f78b4', shade: '#375c94', mist: '#86a8d2', seed: 8 });
    peaks(-22, 236, 50, [[0, 0.5], [0.12, 0.86], [0.27, 0.56], [0.42, 0.78], [0.56, 0.52], [0.73, 0.98], [0.88, 0.56], [1, 0.74]], { rock: '#3f6a9e', shade: '#2d5180', mist: '#5f8cba', pines: 34, seed: 5 });
    // clouds of white card on threads
    M.build([[-84, 158, 1], [30, 168, 1.25], [96, 150, 0.8]].flatMap(([z, y, s]) => [[0, 0, 9], [-9, -2.5, 6.5], [9, -2, 7], [17, -4, 4.5], [-16, -4, 4]].map(([a, b, r]) => ({ geo: new THREE.CylinderGeometry(r * s, r * s, 1.2, 28).rotateZ(Math.PI / 2), pos: [-30 + a * 0.02, y + b * s, z + a * s], color: 0xf4f8fd, rough: 0.9, code: S.card })).concat([-8, 8].map((a) => ({ geo: new THREE.CylinderGeometry(0.12, 0.12, 100, 5), pos: [-30, y + 52 * s, z + a * s], color: 0xdfe3e8 })))));
    this.win0 = paneWindow(g, { x: -58, y: 172, z: 0, w: 120, h: 70, ry: Math.PI / 2, sky: nightSky(4), snow: 40 });
    // fairy lights across the pipe
    const zig = []; for (let k = 0; k < 9; k++) zig.push([-6 + k * 40, H + 44, (k % 2 ? 1 : -1) * (ZL + 22)]);
    this.fairy = new FairyLights(g, zig, { sag: 7, per: 6, halo: 7, seed: 12 });
    // the bike on its stand beside the workbench
    M.place('home/bike', 280, 0, -132, { ry: 0.08, color: 0xd9472b }); K.contact(280, -132, 56, 12, 0.35);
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
      K.M.place('gear/coping', LEN / 2, H + 0.6, s * (FB / 2 + RP + 0.9), { color: s > 0 ? 0x3d7bd9 : 0xf2c230 });
      K.M.build([-1, 0, 1].map((k) => ({ geo: K.M.box(LEN, 2, 7.2, 0.35), pos: [0, 0, k * 7.3], color: [0xc8a06a, 0xbd9259, 0xd0aa76][k + 1], rough: 0.7, code: S.wood })), { x: LEN / 2, y: H - 0.4, z: s * (FB / 2 + RP + 12.8) });
    }
    const books = [], cols = [0xb5473a, 0x2f4f7a, 0x2f8a56, 0xe0aa38, 0x7a4fa8, 0xd9742c, 0x3d7bd9, 0x9c6b3f, 0xe8dcc0, 0x4aa0a0, 0xc9546a];
    for (const s of [-1, 1]) for (let x = 6; x < LEN; x += 24) {
      const n = Math.round((H - 1.4) / 2.6), th = (H - 1.4) / n;
      for (let k = 0; k < n; k++) books.push({ x: x + (this.r() - 0.5) * 1.5, y: th * k, z: s * (FB / 2 + RP + 12.8), ry: (this.r() - 0.5) * 0.1 + (s > 0 ? 0 : Math.PI), sx: 21 / 23.2, sy: th / 2.7, sz: 16 / 17, color: cols[(books.length * 3) % cols.length] });
    }
    K.M.many('gear/booklie', books, { cast: 'box' });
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

