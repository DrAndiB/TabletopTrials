// Washing day in the garden: four lines between two posts with a ring on a strap every few steps, a bed sheet stretched out
// underneath for whoever falls, an ironing board to start from and a basket of laundry to land in.
import * as THREE from '../../vendor/three.bundle.js';
import { gnomeCrowd } from '../crowds.js';
import { S } from '../dressing.js';
import { GardenStage } from './garden.js';

export const LINE = 54;              // how high the washing lines are
export const STRAP = 10.5;           // from the line to the middle of a ring
export const GAP = 30;               // from ring to ring
export const RINGS = 16;             // the last one is gold
export const LANE = 14;              // from one line to the next
export const SHEET = 15;             // how high the sheet is
export const BOARD = 42;             // the top of the ironing board
export const GOAL = (RINGS - 1) * GAP + 33;     // the middle of the basket
export const COLORS = [0xe23b2e, 0x2f7de0, 0x2fae5a, 0xf0702c];
const X1 = GOAL + 34;

export class WashingStage extends GardenStage {
  async build() {
    const { kit: K } = this.ctx;
    this.light({ sunIntensity: 2.6 });
    this.buildGarden(K, { x0: -170, x1: X1 + 130, z0: -170, z1: 200, seed: 9, tufts: [[-90, X1 + 50, -86, -64, 200], [-90, X1 + 50, 12, 52, 330]] });
    this.buildLines(K);
    this.buildSheet(K);
    this.buildLaundry(K);
    const spots = [];
    for (let k = 0; k < Math.floor((X1 + 30) / 21); k++) spots.push({ x: -34 + k * 21 + this.r() * 5, y: 14, z: -72 - (k % 2) * 3, ry: (this.r() - 0.5) * 0.3, size: 12.5 + this.r() * 3.5 });
    this.crowd = gnomeCrowd(K.group, spots, 27);
    this.birdhouse(K, 120, -128, 74, 0.2); this.birdhouse(K, 330, -126, 66, -0.2); this.birdhouse(K, 480, -128, 72, 0.1);
    this.sparks(K);
    this.flyers = this.people(K, 'sprint', (p) => { p.fig.ground = false; p.fig.root.rotation.order = 'ZYX'; });
    // the player is on the line in front
    this.me = this.flyers.find((p) => p.me);
    this.flyers.filter((p) => !p.me).forEach((p, k) => { p.lane = k + 1; }); this.me.lane = 0;
    for (const p of this.flyers) p.z = -p.lane * LANE;
  }

  buildLines(K) {
    const M = K.M, parts = [], wood = { color: 0x8fb7c9, rough: 0.6, code: S.woodUp }, mid = -1.5 * LANE;
    // the posts with their arms: blue paint, a little weathered
    for (const x of [-48, X1]) {
      parts.push({ geo: M.box(4.4, LINE + 9, 4.4, 0.5), pos: [x, (LINE + 9) / 2, mid], ...wood }, { geo: M.box(3.4, 3.6, 3 * LANE + 14, 0.5), pos: [x, LINE + 1.6, mid], ...wood, code: S.wood }, { geo: new THREE.SphereGeometry(3, 16, 12), pos: [x, LINE + 11, mid], color: 0xf2b81e, rough: 0.4 });
      for (const s of [-1, 1]) parts.push({ geo: M.box(2.4, 17, 2.4, 0.3), pos: [x, LINE - 4.5, mid + s * 7], rot: [s * 0.8, 0, 0], ...wood });
    }
    for (let i = 0; i < 4; i++) parts.push({ geo: new THREE.CylinderGeometry(0.28, 0.28, X1 + 48, 8), pos: [(X1 - 48) / 2, LINE, -i * LANE], rot: [0, 0, Math.PI / 2], color: 0xf4efe2, rough: 0.9 });
    M.build(parts);
    K.contact(-48, mid, 7, 7, 0.5); K.contact(X1, mid, 7, 7, 0.5);
    // the rings: a strap with a wooden ring at its end, all of them in one mesh; its top is the point it swings about
    const strap = { geo: M.box(1.1, STRAP - 1.6, 0.35, 0.12).translate(0, -(STRAP - 1.6) / 2, 0), color: 0xffffff, rough: 0.9, code: 1 }, ring = { geo: new THREE.TorusGeometry(1.7, 0.36, 10, 28).translate(0, -STRAP, 0), color: 0xffffff, rough: 0.4, code: 1 };
    const geo = M.build([strap, ring], { cast: false }); K.group.remove(geo);
    const list = [], c = new THREE.Color();
    for (let i = 0; i < 4; i++) for (let k = 0; k < RINGS; k++) list.push({ x: k * GAP, y: LINE, z: -i * LANE, color: k === RINGS - 1 ? 0xffc21a : i ? c.set(0xd9c7a4).getHex() : COLORS[k % 4] });
    this.rings = M.many(geo.geometry, list); this.rings.frustumCulled = false; this.sway = list.map(() => 0);
    this.row(K, 'gear/peg', list.flatMap((o, k) => [-1.4, 1.4].map((d) => ({ x: o.x + d, y: LINE + 0.6, z: o.z, ry: Math.PI / 2, s: 0.8, color: [0xf2b81e, 0xf6f3ea, 0xe8a06a][k % 3] }))), { cast: false });
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p3 = new THREE.Vector3(); this.one = new THREE.Vector3(1, 1, 1);
  }
  // ring k of line i hangs at an angle a
  setRing(i, k, a) { const n = i * RINGS + k; this.sway[n] = a; this.rings.setMatrixAt(n, this.m4.compose(this.p3.set(k * GAP, LINE, -i * LANE), this.q.setFromEuler(this.e.set(0, 0, a)), this.one)); this.rings.instanceMatrix.needsUpdate = true; }

  // the bed sheet, held up by little posts, with stripes; it gives where somebody lands
  buildSheet(K) {
    const M = K.M, x0 = -6, x1 = GOAL - 14, z0 = -3 * LANE - 9, z1 = 9, c = K.TX.makeCanvas(256, 128), g = c.getContext('2d');
    g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#8db6dd'; for (const x of [20, 148]) g.fillRect(x, 0, 60, 128); g.fillStyle = '#f0b8b0'; for (const x of [96, 224]) g.fillRect(x, 0, 14, 128);
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 150, 8).rotateX(-Math.PI / 2), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * ((x1 - x0) / 48));
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c), roughness: 0.95, side: THREE.DoubleSide })); m.position.set((x0 + x1) / 2, SHEET, (z0 + z1) / 2); m.receiveShadow = true; m.castShadow = true; K.group.add(m);
    const p = geo.attributes.position, rest = [];
    for (let i = 0; i < p.count; i++) { const u = (p.getZ(i) / (z1 - z0)) * 2, v = ((p.getX(i) - x0 + (x0 + x1) / 2) / 48) % 1; rest.push(-1.6 * (1 - u * u) - 0.7 * Math.sin(Math.max(0, v) * Math.PI)); p.setY(i, rest[i]); }
    geo.computeVertexNormals(); this.sheet = { m, p, rest, dip: 0, x: 0, z: 0, on: false };
    const posts = []; for (let x = x0; x <= x1 + 1; x += (x1 - x0) / Math.round((x1 - x0) / 48)) for (const z of [z0, z1]) posts.push({ x, z, y: 0, sx: 2, sy: (SHEET + 2.6) / 15, sz: 2, color: [0xe23b2e, 0xf2b81e, 0x2f7de0, 0x2fae5a][posts.length % 4] });
    M.many('gear/pole', posts); for (const o of posts) if (o.z > 0) K.contact(o.x, o.z, 3, 3, 0.4);
    // the shade underneath
    const s = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 10, z1 - z0 + 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a1a06, transparent: true, opacity: 0.3, alphaMap: K.TX.blobShadowTexture(), depthWrite: false })); s.position.set((x0 + x1) / 2, 0.1, (z0 + z1) / 2); K.group.add(s);
  }
  dip(x, z, k) { Object.assign(this.sheet, { x, z, dip: k, v: 0, on: true }); }
  moveSheet(dt) {
    const s = this.sheet; if (!s.on) return;
    s.v += (-900 * s.dip - 9 * s.v) * dt; s.dip += s.v * dt; if (Math.abs(s.dip) < 0.02 && Math.abs(s.v) < 0.5) { s.dip = 0; s.on = false; }
    const { p, rest, m } = s, X = s.x - m.position.x, Z = s.z - m.position.z;
    for (let i = 0; i < rest.length; i++) { const d = (p.getX(i) - X) ** 2 + (p.getZ(i) - Z) ** 2; p.setY(i, rest[i] - s.dip * Math.exp(-d / 130)); }
    p.needsUpdate = true;
  }

  buildLaundry(K) {
    const M = K.M, y = 68, z = -98, parts = [];
    M.place('home/ironingboard', -21, 0, -1.5 * LANE, { ry: Math.PI / 2, scale: BOARD / 82 }); K.contact(-21, -1.5 * LANE, 12, 30, 0.4);
    // the basket at the other end, heaped with washing, on a stool of its own for every line
    M.many('bath/basket', [0, 1, 2, 3].map((i) => ({ x: GOAL, y: 0, z: -i * LANE, ry: i, sx: 0.29, sy: 0.5, sz: 0.29 }))); M.many('bath/laundry', [0, 1, 2, 3].map((i) => ({ x: GOAL, y: 21.6, z: -i * LANE, ry: i * 1.7, sx: 0.4, sy: 0.55, sz: 0.52 })));
    for (let i = 0; i < 4; i++) K.contact(GOAL, -i * LANE, 8, 8, 0.45);
    // the family's washing on a line of its own at the back
    for (const x of [-96, 156, 408, 640]) parts.push({ geo: M.box(3.6, y + 5, 3.6, 0.4), pos: [x, (y + 5) / 2, z], color: 0xb98a5c, rough: 0.7, code: S.woodUp });
    parts.push({ geo: new THREE.CylinderGeometry(0.3, 0.3, 736, 6), pos: [272, y, z], rot: [0, 0, Math.PI / 2], color: 0xf4efe2, rough: 0.9 });
    M.build(parts);
    const shirts = [], socks = [], towels = [], pegs = [], T = [0xe23b2e, 0x2f7de0, 0xf2b81e, 0x2fae5a, 0xf6f3ea, 0x8a55c9, 0xf0702c], r = this.r; let x = -80, k = 0;
    while (x < 600) {
      const kind = k % 4 === 1 ? 'towel' : k % 4 === 3 ? 'socks' : 'shirt', w = kind === 'towel' ? 36 : kind === 'socks' ? 26 : 29;
      if (Math.abs(x + w / 2 - 156) > w / 2 + 4 && Math.abs(x + w / 2 - 408) > w / 2 + 4) {
        if (kind === 'shirt') shirts.push({ x: x + 13, y: y - 0.4, z, ry: (r() - 0.5) * 0.1, color: T[k % 7] }); else if (kind === 'towel') towels.push({ x: x + 17, y: y - 0.2, z, color: T[(k + 3) % 7] });
        else for (const d of [3, 12]) socks.push({ x: x + d, y: y - 0.2, z, color: T[(k >> 2) % 7] });
        for (const d of kind === 'socks' ? [3, 12] : [5, w - 9]) pegs.push({ x: x + d, y: y + 0.6, z: z + 0.2, s: 1, color: 0xe8b96a });
      }
      x += w + 3; k++;
    }
    this.wash = [M.many('garden/shirt', shirts), M.many('home/towel', towels), M.many('garden/sock', socks)]; this.row(K, 'gear/peg', pegs, { cast: false });
    this.wash.forEach((im, i) => { im.userData.list = [shirts, towels, socks][i]; });
    // the bench the gnomes sit on
    M.build([{ geo: M.box(X1 + 66, 1.8, 16, 0.4), pos: [(X1 - 30) / 2, 13.1, -73], color: 0xc79a66, rough: 0.6, code: S.wood }, ...[-40, 60, 160, 260, 360, 460].map((bx) => ({ geo: M.box(5, 12.4, 13, 0.4), pos: [bx, 6.2, -73], color: 0xa87a4e, rough: 0.7, code: S.woodUp }))]);
    M.place('bath/can', -92, 0, -50, { ry: 0.6 }); K.contact(-92, -50, 15, 10, 0.4); M.place('bath/bucket', X1 + 24, 0, -36, { color: 0xe23b2e, ry: 1 }); K.contact(X1 + 24, -36, 9, 9, 0.4);
  }

  ambient(dt, tt) {
    this.garden(dt, tt); this.crowd.update(tt, this.excite); this.moveSheet(Math.min(dt, 1 / 60));
    // a little wind in the washing
    if (this.ctx.quality !== 'low') for (const im of this.wash) { im.userData.list.forEach((o, i) => { im.setMatrixAt(i, this.m4.compose(this.p3.set(o.x, o.y, o.z), this.q.setFromEuler(this.e.set(0.1 + 0.09 * Math.sin(tt * 1.5 + o.x * 0.02) + 0.03 * Math.sin(tt * 3.7 + o.x), o.ry || 0, 0)), this.one)); }); im.instanceMatrix.needsUpdate = true; }
  }
  dispose() { for (const t of this.flyers) t.fig.dispose(); }
  ceremonySpot() { return { x: 60, y: 0.2, z: 56, style: 'books', gear: 'sprint', yaw: 0.25, pitch: 0.12, width: 46 }; }
}
