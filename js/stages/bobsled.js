// The attic on a snowy day: a bobsled run of poster tubes cut in half, from the top of the toy chest down to the floor on
// stacks of books, moving boxes all round, light falling through the skylight.
import * as THREE from '../../vendor/three.bundle.js';
import { BufferGeometryUtils } from '../../vendor/three.bundle.js';
import { crowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { Particles } from '../fx.js';
import { rng, makeNoise2D } from '../util.js';
import { S } from '../dressing.js';
import { Play, closeRoom } from '../play.js';
import { buildTrack, RT, PUSH } from '../events/bobsled-track.js';
import { sunPatch, sunbeams, FairyLights } from '../venues.js';

export const SPLITS = [0.27, 0.52, 0.77];      // timing lines, as a share of the way from the end of the push to the finish
const BEAM = 6;                         // the start line
const BSUN = [0.25, 1, -0.35];          // towards the skylight, high in the roof
const UP = new THREE.Vector3(0, 1, 0);

export class AtticStage extends Play {
  constructor(ctx) {
    super(ctx);
    this.track = buildTrack();
    this.crews = [];
    this.tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), m: new THREE.Matrix4() };
  }

  // the tube frame at s: axis point, forward, right, up (perpendicular to the track)
  frameAt(s, out = {}) {
    const tr = this.track, p = tr.at(s), q = tr.at(s + 0.5), o = tr.at(s - 0.5);
    out.c = (out.c || new THREE.Vector3()).set(p.x, p.y, p.z);
    out.t = (out.t || new THREE.Vector3()).set(q.x - o.x, q.y - o.y, q.z - o.z).normalize();
    out.r = (out.r || new THREE.Vector3()).crossVectors(out.t, UP).normalize();
    out.u = (out.u || new THREE.Vector3()).crossVectors(out.r, out.t).normalize();
    return out;
  }

  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // the attic on a snowy day: cold white light down through the skylight, string lights glowing
    R.setLighting({
      sunDir: BSUN, sunColor: 0xe6eeff, sunIntensity: 2.1,
      hemiSky: 0xc8d2ea, hemiGround: 0x5a4430, hemiIntensity: 0.58,
      envIntensity: 0.5, exposure: 0.98, background: 0x1e1a18, shadowRadius: 4,
    });
    this.noise = makeNoise2D(91);
    this.buildRoom(K);
    this.buildTube(K);
    this.buildSupports(K);
    this.buildFinish(K, competitors);
    this.particles = new Particles(K.group, 600);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    const ff = this.frameAt(this.track.finishS + 40);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('helmet');
      const sled = this.buildSled(K, c);
      K.group.add(sled); K.group.add(fig.root);
      const home = { x: ff.c.x + ff.r.x * (18 + i * 9), z: ff.c.z + ff.r.z * (18 + i * 9) - ff.t.z * 4 };
      const cr = { c, i, fig, sled, me: c.human, home, idle: this.r() * 10 };
      fig.root.position.set(home.x, 0, home.z); fig.root.rotation.y = Math.atan2(-ff.r.x, -ff.r.z);
      this.park(cr, home.x + ff.t.x * 7, home.z + ff.t.z * 7, Math.atan2(-ff.t.z, ff.t.x));
      this.crews.push(cr);
    });
    this.me = this.crews.find((c) => c.me);
    const b = this.bounds(), W = b.w + 400, D = b.d + 400;
    closeRoom(K, [{ x: b.cx, z: b.cz - D / 2, w: W }, { x: b.cx, z: b.cz + D / 2, ry: Math.PI, w: W }, { x: b.cx - W / 2, z: b.cz, ry: Math.PI / 2, w: D }, { x: b.cx + W / 2, z: b.cz, ry: -Math.PI / 2, w: D }], { h: 300, paper: this.planks, tile: 84, trim: 0x7d5f43 });
    this.beamsUp(K, b, W, D);
  }
  // the roof's timber: posts along the walls, a rail between them, braces up into the slope
  beamsUp(K, b, W, D) {
    const M = K.M, parts = [], old = { color: 0x7a5a3e, rough: 0.8 }, run = (len, at, ry) => {
      const n = Math.max(2, Math.round(len / 96)), put = (o, x, y) => { const p = new THREE.Vector3(x, y, 5).applyAxisAngle(UP, ry); return { ...o, pos: [at[0] + p.x, p.y, at[1] + p.z], rot: [0, ry, o.lean || 0] }; };
      parts.push(put({ geo: M.box(len, 9, 9, 0.8), code: S.wood, ...old }, 0, 168), put({ geo: M.box(len, 7, 3, 0.6), code: S.wood, ...old }, 0, 60));
      for (let k = 0; k <= n; k++) { const x = -len / 2 + (k * len) / n; parts.push(put({ geo: M.box(9, 300, 9, 0.8), code: S.woodUp, ...old }, x, 150)); if (k < n) parts.push(put({ geo: M.box(6, 62, 6, 0.6), code: S.woodUp, lean: -0.75, ...old }, x + 23, 146)); }
    };
    run(W, [b.cx, b.cz - D / 2], 0); run(W, [b.cx, b.cz + D / 2], Math.PI); run(D, [b.cx - W / 2, b.cz], Math.PI / 2); run(D, [b.cx + W / 2, b.cz], -Math.PI / 2);
    M.build(parts, { cast: false });
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.planks.clone(), color: 0x9a8a78, roughness: 0.95 })); roof.material.map.repeat.set(W / 84, D / 200); roof.position.set(b.cx, 299, b.cz); K.group.add(roof);
  }
  // moving boxes of card, taped and labelled: list of { x, y, z, w, h, d, ry, label }
  cartons(K, list) {
    const M = K.M, labels = ['XMAS', 'TOYS', 'BOOKS', 'WINTER', 'BABY CLOTHES', 'BRICKS', 'PHOTOS', 'SKIS?'], cc = K.TX.makeCanvas(512, 1024), c = cc.getContext('2d'), parts = [], planes = [], card = { code: S.card, rough: 0.92 }, tape = { color: 0xd8b888, rough: 0.45 };
    c.fillStyle = '#2b2622'; c.textAlign = 'center'; c.textBaseline = 'middle';
    labels.forEach((l, k) => { c.save(); c.translate(256, k * 128 + 64); c.rotate((k % 3 - 1) * 0.04); c.font = `${l.length > 8 ? 58 : 84}px "Lilita One", Impact, sans-serif`; c.fillText(l, 0, 0); c.restore(); });
    for (const o of list) {
      const m = new THREE.Matrix4().makeRotationY(o.ry).setPosition(o.x, o.y + o.h / 2, o.z), at = (geo, x, y, z, st) => parts.push({ geo: geo.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, z)).applyMatrix4(m), ...st });
      at(M.box(o.w, o.h, o.d, 0.35), 0, 0, 0, { color: [0xc0935a, 0xb98a52, 0xc79c66][list.indexOf(o) % 3], ...card });
      at(M.box(4.6, 0.12, o.d - 0.2, 0.05), 0, o.h / 2 + 0.05, 0, tape);
      for (const s of [-1, 1]) at(M.box(4.6, o.h * 0.3, 0.12, 0.05), 0, o.h * 0.35, s * (o.d / 2 + 0.05), tape);
      for (const s of [-1, 1]) at(M.box(8, 2.4, 0.3, 0.1), s * o.w * 0, o.h * 0.5, 0, { color: 0x8a6438, rough: 1 });
      const p = new THREE.PlaneGeometry(Math.min(o.w * 0.9, o.h * 3), Math.min(o.w * 0.9, o.h * 3) / 4), uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (o.label + 1 - uv.getY(i)) / 8);
      planes.push(p.applyMatrix4(new THREE.Matrix4().makeTranslation(0, -o.h * 0.1, o.d / 2 + 0.12)).applyMatrix4(m));
    }
    M.build(parts);
    const text = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(planes, false), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc, { wrap: false }), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); text.receiveShadow = true; K.group.add(text);
  }
  // a sled standing on the floor, its nose along `ry`
  park(cr, x, z, ry) { cr.sled.matrix.makeRotationY(ry).setPosition(x, 0, z); cr.sled.matrixWorldNeedsUpdate = true; }

  buildRoom(K) {
    const g = K.group;
    const b = this.bounds();
    // wide old attic boards, a braided rag rug, moving boxes round the edges, light from the skylight
    const M = K.M, W = b.w + 400, D = b.d + 400;
    M.boards({ x0: b.cx - W / 2, x1: b.cx + W / 2, z0: b.cz - D / 2, z1: b.cz + D / 2, w: 17, len: 190, colors: [0x9c8468, 0x8b745a, 0xab9276, 0x7f694f, 0x94795a], rough: 0.7, gap: 0.3, bevel: 0.25, seed: 55 });
    this.planks = K.TX.toTexture(K.TX.makeCanvas(4)); { const T = K.TX.woodTextures({ size: 512, planks: 5, base: 0x8d7252, dark: 0x57432f, light: 0xa88b67, seed: 12, ringFreq: 8, roughBase: 0.8, lacquer: 0, grainContrast: 0.8 }); this.planks = T.map; }
    // a braided rag rug
    const bands = [0xa65a45, 0xe6d6bc, 0x7f9a78, 0xc99a5e, 0x5d6b8a, 0xe6d6bc, 0xb07a62, 0x8a7f6e, 0xd8c7a6];
    const rug = M.roundRug({ x: b.cx, z: b.cz, y: 0.25, rings: Array.from({ length: 16 }, (_, k) => [50 - k * 3.1, bands[k % bands.length]]) });
    rug.scale.set((b.w * 0.42) / 50, 1, (b.d * 0.42) / 50);
    // moving boxes and forgotten things round the edges of the run, clear of the tube and of the podium's place
    const f = this.frameAt(this.track.finishS + 30), placed = [[f.c.x + f.r.x * (RT + 52), f.c.z + f.r.z * (RT + 52), 34], [f.c.x + f.r.x * (RT + 100), f.c.z + f.r.z * (RT + 100), 20]];
    const clear = (x, z, r) => { for (const p of this.track.pts) if (Math.hypot(p.x - x, p.z - z) < r + RT + 8) return false; for (const q of placed) if (Math.hypot(q[0] - x, q[1] - z) < r + q[2]) return false; return true; };
    const rr = rng(77), cart = [], old = [['attic/trunk', 25], ['toys/horse', 22], ['attic/dummy', 9], ['attic/recbag', 25], ['attic/clock', 20], ['toys/dollhouse', 28], ['attic/hatboxes', 8], ['attic/lampold', 6], ['toys/drum', 9], ['toys/teddy', 17]];
    for (let k = 0, tries = 0; k < 26 && tries < 900; tries++) {
      const a = rr() * Math.PI * 2, d = 0.55 + rr() * 0.25;
      const x = b.cx + Math.cos(a) * (b.w * d), z = b.cz + Math.sin(a) * (b.d * d), face = Math.atan2(b.cx - x, b.cz - z), thing = k % 3 === 1 ? old[(k - 1) / 3 | 0] : null;
      if (thing) { if (!clear(x, z, thing[1])) continue; placed.push([x, z, thing[1]]); M.place(thing[0], x, 0, z, { ry: face + (rr() - 0.5) * 0.5 }); K.contact(x, z, thing[1] * 0.8, thing[1] * 0.7, 0.4, face); k++; continue; }
      const w = 26 + rr() * 16, h = 18 + rr() * 14, dd = 22 + rr() * 10, rad = Math.hypot(w, dd) / 2;
      if (!clear(x, z, rad)) continue;
      placed.push([x, z, rad]);
      const ry = face + (rr() - 0.5) * 0.4; cart.push({ x, y: 0, z, w, h, d: dd, ry, label: k % 8 }); K.contact(x, z, w * 0.6, dd * 0.6, 0.4, ry);
      if (rr() < 0.4) cart.push({ x, y: h + 0.1, z, w: w * 0.8, h: h * 0.7, d: dd * 0.8, ry: ry + (rr() - 0.5) * 0.5, label: (k + 3) % 8 });
      else if (rr() < 0.35) { const [path, s] = [['attic/shoe', 0.8], ['attic/hatboxes', 1], ['attic/lampold', 1], ['toys/trex', 0.8]][k % 4]; M.place(path, x, h + 0.1, z, { ry: ry + 0.4, scale: s }); }
      k++;
    }
    this.cartons(K, cart);
    // the skylight: a patch of light on the boards, a shaft of it with dust in it
    const sx = b.cx + b.w * 0.12, sz = b.cz - b.d * 0.1, SY = 240;
    sunPatch(g, { corners: [[sx - 40, SY, sz + 30], [sx + 40, SY, sz + 30], [sx + 40, SY, sz - 30], [sx - 40, SY, sz - 30]], sun: BSUN, y: 0.35, color: 0xdfe8ff, opacity: 0.28 });
    this.beams = sunbeams(g, { from: [sx, SY - 60, sz], dir: BSUN.map((v) => -v), length: 200, width: 40, n: 2, spread: 30, color: 0xe6eeff, opacity: 0.05 });
    this.dust = { x: sx - BSUN[0] * 120, z: sz - BSUN[2] * 120, t: 0 };
    // string lights looped from the toy chest along the boxes
    const ring = [];
    for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI * 2; ring.push([b.cx + Math.cos(a) * (b.w * 0.62 + 30), 30 + (k % 2) * 6, b.cz + Math.sin(a) * (b.d * 0.62 + 30)]); }
    this.lights = new FairyLights(g, ring, { sag: 6, per: 6, halo: 6, seed: 19 });
    // the toy chest at the top, holding the start
    const s0 = this.frameAt(PUSH / 2);
    const h = s0.c.y - RT - 1;
    const CW = PUSH + 34, red = { color: 0xc93a2c, rough: 0.45, code: S.woodUp }, gold = { color: 0xe6b23c, rough: 0.4, code: S.wood }, tin = { color: 0xc9ced4, metal: 1, rough: 0.35 }, parts = [{ geo: M.box(CW - 1.4, h - 2, 32.6, 0.6), pos: [0, h / 2 - 1, 0], ...red }];
    const n = Math.round(CW / 10); for (const s of [-1, 1]) for (let k = 0; k < n; k++) parts.push({ geo: M.box(CW / n - 0.25, h - 9, 0.9, 0.3), pos: [-CW / 2 + ((k + 0.5) * CW) / n, (h - 2) / 2 + 1.5, s * 16.5], ...red });
    for (const [y, t] of [[3, 6], [h - 6, 5]]) parts.push({ geo: M.box(CW + 0.6, t, 34.6, 0.6), pos: [0, y, 0], ...gold });
    parts.push({ geo: M.box(PUSH + 37, 2.4, 37, 0.8), pos: [0, h - 1.2, 0], ...gold });
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [4, h - 6]) parts.push({ geo: M.box(5, 5, 5, 0.8), pos: [x * (CW / 2 - 1.6), y, z * 15.6], ...tin });
    for (const s of [-1, 1]) parts.push({ geo: new THREE.TorusGeometry(4.4, 0.8, 8, 18, Math.PI), pos: [s * (CW / 2 + 0.6), h * 0.55, 0], rot: [0, Math.PI / 2, Math.PI], ...tin });
    M.build(parts, { x: s0.c.x - 4, z: s0.c.z });
    const sc = K.TX.makeCanvas(256, 128), s2 = sc.getContext('2d');
    s2.fillStyle = '#fffdf6'; s2.fillRect(0, 0, 256, 128); s2.fillStyle = '#e23b2e'; s2.font = '72px "Lilita One", Impact, sans-serif'; s2.textAlign = 'center'; s2.textBaseline = 'middle'; s2.fillText('START', 128, 68);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(sc, { wrap: false }), roughness: 0.9 }));
    sign.position.set(s0.c.x - 4, h * 0.55, s0.c.z + 17.3); g.add(sign);
    this.wallZ = b.cz - b.d / 2 - 60;
  }

  bounds() {
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
    for (const p of this.track.pts) { mnx = Math.min(mnx, p.x); mxx = Math.max(mxx, p.x); mnz = Math.min(mnz, p.z); mxz = Math.max(mxz, p.z); }
    return { cx: (mnx + mxx) / 2, cz: (mnz + mxz) / 2, w: mxx - mnx, d: mxz - mnz };
  }

  buildTube(K) {
    const tr = this.track, N = Math.floor(tr.len), SEG = 18, A = 1.68;
    // cardboard inside, spiral seams, frosted with icing sugar along the bottom
    const C = 256, cc = K.TX.makeCanvas(C), c = cc.getContext('2d');
    const img = c.createImageData(C, C);
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const k = (y * C + x) * 4, u = x / C, n = this.noise.noise(x * 0.08, y * 0.08);
      const frost = Math.max(0, 1 - Math.abs(u - 0.5) * 3.2) * (0.55 + 0.45 * n);
      const seam = ((x + y * 0.6) % 64) < 2 ? 0.8 : 1;
      const base = [196 * seam, 150 * seam, 104 * seam];
      img.data[k] = base[0] + (250 - base[0]) * frost; img.data[k + 1] = base[1] + (250 - base[1]) * frost; img.data[k + 2] = base[2] + (252 - base[2]) * frost; img.data[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    const pos = [], uv = [], idx = [];
    const f = {};
    for (let i = 0; i <= N; i++) {
      this.frameAt(i, f);
      for (let j = 0; j <= SEG; j++) {
        const a = -A + (2 * A * j) / SEG, sa = Math.sin(a), ca = Math.cos(a);
        pos.push(f.c.x + RT * (sa * f.r.x - ca * f.u.x), f.c.y + RT * (sa * f.r.y - ca * f.u.y), f.c.z + RT * (sa * f.r.z - ca * f.u.z));
        uv.push(j / SEG, i / 24);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + SEG + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const tube = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: K.TX.toTexture(cc), roughness: 0.75, side: THREE.DoubleSide }));
    tube.castShadow = true; tube.receiveShadow = true; K.group.add(tube);
    // blue tape where the tubes join
    const tapes = [];
    for (let s = 40; s < N; s += 40) {
      this.frameAt(s, f);
      tapes.push({ x: f.c.x, y: f.c.y, z: f.c.z, ry: Math.atan2(-f.t.z, f.t.x) });
    }
    const band = new THREE.CylinderGeometry(RT + 0.12, RT + 0.12, 1.6, 24, 1, true, Math.PI / 2 - A + Math.PI, 2 * A).rotateZ(Math.PI / 2);
    K.instances(band, new THREE.MeshStandardMaterial({ color: 0x3d7bd9, roughness: 0.7, side: THREE.DoubleSide }), tapes);
    // the start: a white start line
    this.stripe(K, BEAM - 0.4, BEAM + 0.4, 0xffffff);
    // the timing lines for the split times
    this.splitS = SPLITS.map((f) => PUSH + f * (this.track.finishS - PUSH));
    for (const s of this.splitS) this.stripe(K, s - 0.5, s + 0.5, 0xe23b2e);
  }

  stripe(K, s0, s1, color) {
    const pos = [], idx = [], f = {}, A = 1.0, n = 8;
    for (let k = 0; k <= 4; k++) {
      this.frameAt(s0 + ((s1 - s0) * k) / 4, f);
      for (let j = 0; j <= n; j++) {
        const a = -A + (2 * A * j) / n, sa = Math.sin(a), ca = Math.cos(a), rr = RT - 0.05;
        pos.push(f.c.x + rr * (sa * f.r.x - ca * f.u.x), f.c.y + rr * (sa * f.r.y - ca * f.u.y), f.c.z + rr * (sa * f.r.z - ca * f.u.z));
      }
    }
    for (let k = 0; k < 4; k++) for (let j = 0; j < n; j++) { const a = k * (n + 1) + j, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.receiveShadow = true; K.group.add(m);
  }

  buildSupports(K) {
    const tr = this.track, list = [], cols = [0xb5473a, 0x2f4f7a, 0x2f8a56, 0xe0aa38, 0x7a4fa8, 0xd9742c, 0x3d7bd9, 0xe8dcc0, 0x4aa0a0];
    const f = {};
    for (let s = PUSH + 14; s < tr.len - 4; s += 22) {
      this.frameAt(s, f);
      const top = f.c.y - RT - 1.9, ry = Math.atan2(-f.t.z, f.t.x);
      if (top < 1.5) continue;
      const n = Math.max(1, Math.round(top / 2.6)), th = top / n;
      for (let k = 0; k < n; k++) list.push({ x: f.c.x + (this.r() - 0.5) * 0.8, y: th * k, z: f.c.z + (this.r() - 0.5) * 0.8, ry: ry + Math.PI / 2 + (this.r() - 0.5) * 0.2 + (this.r() < 0.3 ? Math.PI : 0), sx: (15 + this.r() * 3) / 23.2, sy: th / 2.7, sz: (11 + this.r() * 2) / 17, color: cols[(list.length * 3) % cols.length] });
      K.contact(f.c.x, f.c.z, 10, 8, 0.35);
    }
    K.M.many('gear/booklie', list, { cast: 'box' });
  }

  buildFinish(K, competitors) {
    const g = K.group, f = this.frameAt(this.track.finishS);
    // two crayons and a paper banner over the finish
    const ry = Math.atan2(-f.t.z, f.t.x);
    for (const sd of [-1, 1]) K.M.place('gear/crayon', f.c.x + f.r.x * sd * (RT + 3.4), 15, f.c.z + f.r.z * sd * (RT + 3.4), { rz: Math.PI / 2, scale: 30 / 9, color: [0xd93a2b, 0x2ba150][(sd + 1) / 2] });
    const bc = K.TX.makeCanvas(512, 96), b2 = bc.getContext('2d');
    for (let x = 0; x < 512; x += 32) for (let y = 0; y < 96; y += 32) { b2.fillStyle = ((x + y) / 32) % 2 ? '#1f1a17' : '#fffdf6'; b2.fillRect(x, y, 32, 32); }
    b2.fillStyle = '#ffc93c'; b2.fillRect(130, 18, 252, 60); b2.fillStyle = '#1f1a17'; b2.font = '52px "Lilita One", Impact, sans-serif'; b2.textAlign = 'center'; b2.textBaseline = 'middle'; b2.fillText('FINISH', 256, 50);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(2 * RT + 6, 5), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(bc, { wrap: false }), roughness: 0.9, side: THREE.DoubleSide }));
    ban.position.set(f.c.x, 27, f.c.z); ban.rotation.y = ry + Math.PI / 2; g.add(ban);
    // the crowd watches the finish and the big bends
    const spots = [];
    for (let k = 0; k < 6; k++) { const a = this.frameAt(this.track.finishS - 30 + k * 14); spots.push({ x: a.c.x - a.r.x * (RT + 12 + (k % 2) * 6), y: 0, z: a.c.z - a.r.z * (RT + 12 + (k % 2) * 6), ry: Math.atan2(a.r.x, a.r.z), size: 12 }); }
    for (const s of [200, 320, 470]) { const a = this.frameAt(s); spots.push({ x: a.c.x + a.r.x * (RT + 14), y: 0, z: a.c.z + a.r.z * (RT + 14), ry: Math.atan2(-a.r.x, -a.r.z), size: 12 }); }
    this.crowd = crowd(g, spots, 71);
    [[this.track.finishS + 20, -1], [this.track.finishS - 50, 1]].forEach(([s, sd], k) => {
      const a = this.frameAt(s);
      const b = banner(competitors[k % competitors.length].code, 16, { M: K.M, seed: 40 + k });
      b.position.set(a.c.x + a.r.x * sd * (RT + 8), 0, a.c.z + a.r.z * sd * (RT + 8)); b.rotation.y = ry + (sd > 0 ? Math.PI : 0);
      g.add(b);
    });
  }

  buildSled(K, c) {
    // a little bobsled along +x, in the crew's colour
    const grp = new THREE.Group();
    K.M.place('gear/sled', 0, 0, 0, { parent: grp, color: c.paint.shirt });
    grp.matrixAutoUpdate = false;
    return grp;
  }

  ambient(dt, tt) {
    this.particles.update(dt);
    this.crowd.update(tt, this.excite);
    this.lights.update(tt); this.beams.update(tt);
    // dust drifting in the skylight's shaft
    this.dust.t -= dt;
    if (this.dust.t <= 0 && this.ctx.kit.quality.grass > 0.5) { this.dust.t = 0.12; this.particles.emit(this.dust.x + (Math.random() - 0.5) * 70, 20 + Math.random() * 90, this.dust.z + (Math.random() - 0.5) * 50, { vy: -0.6, spread: 1.2, up: 1.2, color: 0xfff6e0, size: 0.5, life: 5, alpha: 0.7, grav: 0, grow: 1 }); }
  }

  // where something on the tube wall sits: s along the run, phi up the wall (+ right), `lift` off the wall
  sledPlace(sl, f, lift = 0.05) {
    this.frameAt(sl.s, f);
    const sa = Math.sin(sl.phi), ca = Math.cos(sl.phi), T = this.tmp;
    const out = T.a.copy(f.r).multiplyScalar(sa).addScaledVector(f.u, -ca);     // from the axis to the wall
    const pos = T.b.copy(f.c).addScaledVector(out, RT - lift);
    const up = T.c.copy(out).negate();
    const right = T.d.crossVectors(f.t, up).normalize();
    T.m.makeBasis(f.t, up, right).setPosition(pos);
    return T.m;
  }

  dispose() { for (const c of this.crews) c.fig.dispose(); }

  // past the row where the crews park, the sleds lined up nose-first in front of the podium
  ceremonySpot() {
    const f = this.frameAt(this.track.finishS + 30);
    const x = f.c.x + f.r.x * (RT + 52), z = f.c.z + f.r.z * (RT + 52);
    const ry = Math.atan2(f.r.x, f.r.z), yaw = ry + 0.3;
    const cx = Math.sin(yaw), cz = Math.cos(yaw), n = this.crews.length;
    this.crews.forEach((c, k) => {
      const o = (k - (n - 1) / 2) * 9;
      const m = this.tmp.m.makeRotationY(Math.atan2(-cz, cx) + (k - (n - 1) / 2) * 0.12);
      m.setPosition(x + cx * 16 + cz * o, 0, z + cz * 16 - cx * o);
      c.sled.matrix.copy(m);
      c.sled.matrixWorldNeedsUpdate = true;
    });
    return { x, y: 0, z, ry, style: 'boxes', gear: 'helmet', yaw: 0.3, pitch: 0.3, width: 56 };
  }
}

