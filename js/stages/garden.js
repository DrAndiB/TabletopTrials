// The garden on a summer afternoon: a mown lawn with a white fence and a hedge round it, tulips and sunflowers, clouds
// drifting over the neighbours' roofs, butterflies and garden gnomes. The hammer throw and the flying rings are held here.
import * as THREE from '../../vendor/three.bundle.js';
import { Particles } from '../fx.js';
import { Figurine } from '../figurine.js';
import { S } from '../dressing.js';
import { Play } from '../play.js';
import { rng, TAU } from '../util.js';

const SUN = [-0.42, 0.72, 0.5];

const pieces = (list, w = 110) => { const by = new Map(); for (const o of list) { const k = Math.floor(o.x / w); if (!by.has(k)) by.set(k, []); by.get(k).push(o); } return [...by.values()]; };

export class GardenStage extends Play {
  light(o = {}) {
    this.ctx.R.setLighting({
      sunDir: SUN, sunColor: 0xfff0d2, sunIntensity: 2.7,
      hemiSky: 0xcfe6fb, hemiGround: 0x7f9a58, hemiIntensity: 0.8,
      envIntensity: 0.5, exposure: 0.95, background: 0x9fd2f0, shadowRadius: 4, ...o,
    });
  }

  // x0..x1, z0: where the fence runs; the side towards +z stays open (the cameras are there), with a hedge far away
  buildGarden(K, { x0, x1, z0, z1 = 230, seed = 5, tufts = [] }) {
    const g = new THREE.Group(), M = K.M, r = rng(seed), low = this.ctx.quality === 'low'; K.group.add(g);
    this.sky = this.buildSky(K);
    // the lawn: mown in stripes, a little uneven in colour
    const c = K.TX.makeCanvas(1024), q = c.getContext('2d'), n = K.TX.noiseField(256, { seed: seed + 3, period: 8, oct: 5 });
    const img = q.createImageData(1024, 1024), d = img.data;
    for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) {
      const k = (y * 1024 + x) * 4, a = n[((y >> 1) % 256) * 256 + ((x >> 1) % 256)], b = n[((y * 5) % 256) * 256 + ((x * 3) % 256)], s = x % 512 < 256 ? 1.06 : 0.93, v = s * (0.72 + 0.3 * a + 0.26 * b);
      d[k] = 98 * v; d[k + 1] = 152 * v; d[k + 2] = 56 * v; d[k + 3] = 255;
    }
    q.putImageData(img, 0, 0);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { repeat: [20, 20] }), roughness: 1 }));
    lawn.position.set((x0 + x1) / 2, 0, 0); lawn.receiveShadow = true; g.add(lawn);
    this.tufts(K, g, tufts, low ? 0.4 : 1, r);
    // the fence: pickets with pointed tops on two rails, a post now and then
    const pick = new THREE.Shape(); pick.moveTo(-2.6, 0); pick.lineTo(2.6, 0); pick.lineTo(2.6, 34); pick.lineTo(0, 38.5); pick.lineTo(-2.6, 34); pick.closePath();
    const pg = M.paint(new THREE.ExtrudeGeometry(pick, { depth: 1.1, bevelEnabled: false }), { rough: 0.6, code: 1 });
    const W = 0xf6f3ea, rails = [], spots = [], side = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax), N = Math.floor(L / 8.4);
      for (let k = 0; k <= N; k++) { const u = k / N; spots.push({ x: ax + (bx - ax) * u, z: az + (bz - az) * u, y: 0.6, ry, sy: 0.98 + r() * 0.04, color: [W, 0xf0ede2, 0xfbf9f2][k % 3] }); }
      for (const y of [10, 27]) rails.push({ geo: M.box(L, 2.6, 1.6, 0.2), pos: [(ax + bx) / 2 - Math.sin(ry) * 0.9, y, (az + bz) / 2 - Math.cos(ry) * 0.9], rot: [0, ry, 0], color: W, rough: 0.6 });
    };
    side(x0, z0, x1, z0); side(x0, z0, x0, z1); side(x1, z0, x1, z1);
    M.many(pg, spots); M.build(rails, { parent: g });
    // the hedge behind it, a bed of flowers in front
    const hedge = [];
    for (let x = x0 - 30; x < x1 + 40; x += 42) hedge.push({ x: x + r() * 5, y: 0, z: z0 - 26, ry: (r() - 0.5) * 0.3, sx: 1.05, sy: 1.5 + r() * 0.16, sz: 1.1 });
    for (let z = z0; z < z1; z += 42) for (const s of [0, 1]) hedge.push({ x: s ? x1 + 26 : x0 - 26, y: 0, z: z + r() * 5, ry: Math.PI / 2 + (r() - 0.5) * 0.3, sx: 1.05, sy: 1.5 + r() * 0.16, sz: 1.1 });
    this.row(K, 'garden/bush', hedge, { cast: false });
    const soil = { color: 0x5b4030, rough: 1 }, bed = z0 + 13;
    M.build([{ geo: M.box(x1 - x0 - 10, 1.6, 17, 0.7), pos: [(x0 + x1) / 2, 0.2, bed], ...soil }], { parent: g, cast: false });
    const tulips = [], daisies = [], suns = [], T = [0xe23b2e, 0xf2b81e, 0xf6a8c0, 0xffffff, 0x9a55c9, 0xf0702c];
    for (let x = x0 + 10; x < x1 - 8; x += 5.5) {
      const p = Math.floor((x - x0) / 62) % 6;
      tulips.push({ x: x + r() * 3, z: bed - 3 + r() * 9, ry: r() * TAU, s: 0.95 + r() * 0.35, rz: (r() - 0.5) * 0.16, color: T[p] });
      if (r() < 0.55) daisies.push({ x: x + r() * 3, z: bed + 5 + r() * 3, ry: r() * TAU, s: 0.8 + r() * 0.4 });
    }
    for (let x = x0 + 30; x < x1 - 20; x += 96) for (let k = 0; k < 3; k++) suns.push({ x: x + k * 11 + r() * 4, z: bed - 5 + (k % 2) * 4, ry: (r() - 0.5) * 0.7, s: 0.95 + r() * 0.28 });
    this.row(K, 'garden/tulip', tulips, { cast: false }); this.row(K, 'garden/daisy', daisies, { cast: false }); this.row(K, 'garden/sunflower', suns);
    // a few more daisies in the grass, where nobody plays
    M.many('garden/daisy', Array.from({ length: low ? 14 : 34 }, () => ({ x: x0 + 20 + r() * (x1 - x0 - 40), z: z0 + 28 + r() * 22, ry: r() * TAU, s: 0.5 + r() * 0.3 })), { cast: false });
    // butterflies: two wings each
    const w = new THREE.Shape(); w.moveTo(0, 0); w.bezierCurveTo(0.6, 2.4, 3.2, 2.7, 3, 1); w.bezierCurveTo(2.9, 0.1, 1.4, 0, 1.2, -0.2); w.bezierCurveTo(2.4, -0.6, 2.2, -2, 1.2, -1.9); w.bezierCurveTo(0.4, -1.8, 0.1, -0.8, 0, 0);
    const wg = new THREE.ShapeGeometry(w, 6);
    this.flies = [0xf2b81e, 0x6aa9e8, 0xf6f3ea, 0xef7d2c].map((col, k) => {
      const f = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, side: THREE.DoubleSide }), a = new THREE.Mesh(wg, m), b = new THREE.Mesh(wg, m);
      const pa = new THREE.Group(), pb = new THREE.Group(); pa.add(a); pb.add(b); b.scale.x = -1; f.add(pa, pb); f.userData.live = true; K.group.add(f);
      return { f, pa, pb, x: x0 + (x1 - x0) * (0.2 + k * 0.2), z: z0 + 34 + k * 7, ph: k * 1.7 };
    });
    this.fence = { x0, x1, z0, z1 };
    return g;
  }

  // many of a kind along the whole garden, in pieces, so that what is out of the picture is not drawn
  row(K, path, list, opt) { return pieces(list).map((part) => K.M.many(path, part, opt)); }
  // tufts of grass in the given rectangles [x0, x1, z0, z1, how many per 100 x 100]
  tufts(K, g, areas, share, r) {
    const P = [], N = [], C = [], c = new THREE.Color();
    for (let k = 0; k < 9; k++) {
      const a = r() * TAU, d = r() * 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 1.9 + r() * 1.9, w = 0.24 + r() * 0.12, b = r() * TAU, lx = Math.cos(b) * h * 0.35, lz = Math.sin(b) * h * 0.35, t = r() * TAU, wx = Math.cos(t) * w, wz = Math.sin(t) * w;
      const base = [[x - wx, 0, z - wz], [x + wx, 0, z + wz]], mid = [[x + lx * 0.35 - wx * 0.8, h * 0.6, z + lz * 0.35 - wz * 0.8], [x + lx * 0.35 + wx * 0.8, h * 0.6, z + lz * 0.35 + wz * 0.8]], tip = [x + lx, h, z + lz];
      // (both sides are drawn, and both are lit from above, or half of the blades would be black)
      const tri = [[base[0], 0.7], [base[1], 0.7], [mid[1], 1.05], [base[0], 0.7], [mid[1], 1.05], [mid[0], 1.05], [mid[0], 1.05], [mid[1], 1.05], [tip, 1.3]], back = [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => tri[i]);
      for (const [p, v] of [...tri, ...back]) { P.push(...p); N.push(0, 1, 0); c.setRGB(0.4 * v, 0.62 * v, 0.22 * v, THREE.SRGBColorSpace); C.push(c.r, c.g, c.b); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const list = [];
    for (const [x0, x1, z0, z1, n] of areas) for (let k = 0, m = (n * share * (x1 - x0) * (z1 - z0)) / 1e4; k < m; k++) list.push({ x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0), ry: r() * TAU, s: 0.75 + r() * 0.6, color: [0xffffff, 0xe8f2d0, 0xf6ffe2][k % 3] });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }); for (const part of pieces(list)) K.instances(geo, mat, part, { cast: false, colors: true, parent: g });
  }

  // the sky with its clouds, and in front of it the trees and roofs next door
  buildSky(K) {
    const r = rng(41), sky = new THREE.Group(); K.group.add(sky);
    const c = K.TX.makeCanvas(2048, 1024), g = c.getContext('2d'), H = 1024, s = g.createLinearGradient(0, 0, 0, H * 0.52);
    s.addColorStop(0, '#2b86d8'); s.addColorStop(0.6, '#5fb2ec'); s.addColorStop(1, '#b4def5'); g.fillStyle = s; g.fillRect(0, 0, 2048, H);
    for (let k = 0; k < 15; k++) {
      const x = (k / 15) * 2048 + r() * 60, y = H * (0.27 + r() * 0.17), w = 70 + r() * 90;
      for (const [dy, col] of [[7, 'rgba(196,216,232,0.55)'], [0, 'rgba(255,255,255,0.9)']]) for (let j = 0; j < 9; j++) { const u = (j - 4) / 4; for (const wrap of [0, -2048]) { g.fillStyle = col; g.beginPath(); g.ellipse(x + u * w + wrap, y + dy - (1 - u * u) * 12 * (0.6 + 0.4 * Math.sin(j * 2.3 + k)), w * 0.3, 11 + 12 * (1 - u * u), 0, 0, TAU); g.fill(); } }
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 40, 24), new THREE.MeshBasicMaterial({ map: K.TX.toTexture(c), color: new THREE.Color(1.3, 1.3, 1.3), side: THREE.BackSide, depthWrite: false, fog: false })); dome.renderOrder = -2; dome.frustumCulled = false; sky.add(dome);
    const t = K.TX.makeCanvas(4096, 512), q = t.getContext('2d');
    const crowns = (y0, size, cols, n) => { for (let k = 0; k < n; k++) { const x = (k / n) * 4096 + r() * 40, s0 = size * (0.7 + r() * 0.6); for (const w of [0, -4096, 4096]) for (let j = 0; j < 7; j++) { q.fillStyle = cols[(k + j) % cols.length]; q.beginPath(); q.arc(x + w + Math.cos(j * 2.4) * s0 * 0.45, y0 - s0 * 0.5 + Math.sin(j * 2.4) * s0 * 0.35, s0 * 0.55, 0, TAU); q.fill(); } q.fillRect(x - s0 * 0.6, y0 - s0 * 0.3, s0 * 1.2, 600); } };
    crowns(330, 80, ['#a9cfb2', '#b3d6ba', '#9fc8a9'], 60);
    for (let k = 0; k < 7; k++) {
      const x = 180 + k * 585 + r() * 120, w = 190 + r() * 70, y = 300 + r() * 20;
      q.fillStyle = ['#efe0c4', '#e9d2c0', '#f2ead8', '#d9e2e0'][k % 4]; q.fillRect(x, y, w, 260);
      q.fillStyle = ['#b9604a', '#a8553f', '#8a6a5c'][k % 3]; q.beginPath(); q.moveTo(x - 18, y + 4); q.lineTo(x + w * 0.22, y - 84); q.lineTo(x + w * 0.78, y - 84); q.lineTo(x + w + 18, y + 4); q.fill();
      q.fillRect(x + w * 0.66, y - 118, 24, 50);
      for (const [a, b] of [[0.18, 26], [0.58, 26]]) { q.fillStyle = '#fbf8ee'; q.fillRect(x + w * a, y + b, 46, 50); q.fillStyle = '#7fa6bd'; q.fillRect(x + w * a + 5, y + b + 5, 16, 40); q.fillRect(x + w * a + 25, y + b + 5, 16, 40); }
    }
    crowns(420, 104, ['#6ea65c', '#7cb266', '#5f9752', '#88ba70'], 44);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1500, 1500, 430, 64, 1, true), new THREE.MeshBasicMaterial({ map: K.TX.toTexture(t, { repeat: [-1.5, 1] }), color: new THREE.Color(1.15, 1.15, 1.15), transparent: true, side: THREE.BackSide, depthWrite: false })); ring.position.y = 168; ring.renderOrder = -1; ring.frustumCulled = false; sky.add(ring);
    return { dome, ring };
  }

  // a figurine for every competitor
  people(K, gear, place) {
    return this.ctx.competitors.map((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat }); fig.setGear(gear); K.group.add(fig.root);
      const p = { c, fig, i, me: c.human, idle: this.r() * 10 }; place?.(p); return p;
    });
  }
  sparks(K, n = 500) { this.particles = new Particles(K.group, n); this.particles.setScale(this.ctx.R.renderer.domElement.height * 0.9); }

  // a post with a birdhouse, its foot at x, z
  birdhouse(K, x, z, h = 62, ry = 0) {
    K.M.build([{ geo: new THREE.CylinderGeometry(1.5, 1.7, h + 14, 12), pos: [0, (h + 14) / 2, -1.6], color: 0xa87a4e, rough: 0.7, code: S.woodUp }], { x, z, ry });
    K.M.place('garden/birdhouse', x, h, z, { ry, scale: 1.1 });
  }

  garden(dt, tt) {
    this.particles?.update(dt);
    this.sky.dome.rotation.y = tt * 0.004;
    for (const b of this.flies) {
      const u = tt * 0.5 + b.ph, flap = 0.3 + 1.1 * Math.abs(Math.sin(tt * 9 + b.ph * 3));
      b.f.position.set(b.x + Math.sin(u) * 26 + Math.sin(u * 2.7) * 7, 22 + Math.sin(u * 1.9) * 9 + Math.sin(tt * 4.5 + b.ph) * 1.6, b.z + Math.cos(u * 1.3) * 12);
      b.f.rotation.set(-1.1, 0.6 + Math.sin(u) * 0.9, 0); b.pa.rotation.y = -flap; b.pb.rotation.y = flap;
    }
  }
}
