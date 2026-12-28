// The picnic blanket in the garden: a cork mat to turn on with a net from the oranges round it, a sector of wool with
// metres on cards, cups of tea along the way, and the garden gnomes watching from both sides.
import * as THREE from '../../vendor/three.bundle.js';
import { gnomeCrowd } from '../crowds.js';
import { banner, paintedFlagTexture } from '../props.js';
import { S } from '../dressing.js';
import { GardenStage } from './garden.js';
import { TAU } from '../util.js';

export const TOP = 1.4;              // the top of the blanket
export const M_PER = 0.5;            // metres per cm of blanket
export const SECT = 26;              // half the sector, degrees
export const NET = 27;               // how far away the net is
const OPEN = 56;                     // half the gap in the net, degrees
const rad = (a) => (a * Math.PI) / 180;

export class PicnicStage extends GardenStage {
  async build() {
    const { kit: K, competitors } = this.ctx;
    this.light();
    this.v3 = new THREE.Vector3(); this.v4 = new THREE.Vector3();
    this.buildGarden(K, { x0: -215, x1: 215, z0: -345, z1: 150, seed: 5, turn: -Math.PI / 2 });
    this.tufts(K, K.group, [[-70, 262, -128, -101, 190], [-70, 262, 101, 128, 190], [236, 268, -101, 101, 190], [-80, -46, -101, 101, 150]], this.ctx.quality === 'low' ? 0.4 : 1, this.r);
    this.buildBlanket(K);
    this.buildNet(K);
    const spots = [];
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) spots.push({ x: 24 + k * 25 + this.r() * 5, y: 0, z: s * (112 + (k % 2) * 7), ry: s > 0 ? Math.PI + 0.35 : -0.35, size: 13 + this.r() * 3 });
    for (let k = 0; k < 6; k++) spots.push({ x: 262 + (k % 2) * 9, y: 0, z: -62 + k * 25, ry: -Math.PI / 2, size: 14 + this.r() * 3 });
    this.crowd = gnomeCrowd(K.group, spots, 23);
    [[70, -105], [150, 105], [40, 105], [190, -105]].forEach(([x, z], k) => { const b = banner(competitors[k % competitors.length].code, 15, { M: K.M, seed: 60 + k }); b.position.set(x, 0, z); b.rotation.y = z > 0 ? Math.PI + 0.5 : -0.5; K.group.add(b); });
    this.birdhouse(K, 200, -150, 60, -0.9);
    this.sparks(K);
    // a bag of tea on its string for everybody, and a toothpick flag for the throws to beat
    const line = new THREE.CylinderGeometry(0.13, 0.13, 1, 5).translate(0, -0.5, 0), white = K.std({ color: 0xf6f2e6, roughness: 0.9 });
    this.throwers = this.people(K, 'sprint', (p) => {
      p.bag = K.M.place('garden/teabag', 0, 0, 0, { scale: 0.92 }); p.string = K.mesh(line, white, 0, 0, 0, { receive: false }); p.tag = K.M.place('garden/teatag', 0, 0, 0, { color: [0xd9472b, 0x2f6fe0, 0x2fae5a, 0xf2a81e][p.i % 4] });
      const f = new THREE.Group(), cloth = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3.6), new THREE.MeshStandardMaterial({ map: paintedFlagTexture(p.c.code, 128, 3 + p.i), roughness: 0.9, side: THREE.DoubleSide }));
      cloth.position.set(0, 7.2, -2.8); cloth.rotation.y = -Math.PI / 2; f.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 9, 6).translate(0, 4.5, 0), K.std({ color: 0xe9d3a8, roughness: 0.8 })), cloth); f.traverse((o) => { o.castShadow = true; }); f.visible = false; K.group.add(f); p.flag = f;
    });
    this.me = this.throwers.find((t) => t.me);
    this.throwers.filter((t) => !t.me).forEach((t, k) => { t.fig.root.position.set(4 + k * 10, TOP, -37 - k * 9); t.fig.root.rotation.y = -0.5; });
  }

  buildBlanket(K) {
    const M = K.M, tex = K.TX.ginghamTextures({ size: 512, checks: 2, color: 0xd6433a, base: 0xfaf5ea, seed: 6, threadsPerCheck: 34 }), X0 = -46, X1 = 236, Z = 100;
    // the blanket: its cloth, and a fringe at the two ends
    const geo = new K.RoundedBoxGeometry(X1 - X0, TOP, Z * 2, 2, 0.6), uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 25, p.getZ(i) / 25);
    const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ ...tex, roughness: 1 })); cloth.position.set((X0 + X1) / 2, TOP / 2, 0); cloth.receiveShadow = true; cloth.castShadow = true; K.group.add(cloth);
    const fr = []; for (const x of [X0 - 1.6, X1 + 1.6]) for (let z = -Z + 1; z < Z; z += 1.9) fr.push({ x: x + this.r(), z, y: 0.5, ry: (this.r() - 0.5) * 0.4, rz: x < 0 ? 0.12 : -0.12 });
    M.many(M.paint(M.box(4.4, 0.5, 0.9, 0.2), { color: 0xf6efe0, rough: 1 }), fr, { cast: false });
    const Y = TOP + 0.02, wool = { color: 0x2f4f8f, rough: 1, code: S.wool }, parts = [];
    // the sector: two lines of wool, arcs every ten metres, every second one in yellow with a card
    const strand = (pts, w, o) => parts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 4, w, 6), ...wool, ...o });
    for (const s of [-1, 1]) strand(Array.from({ length: 11 }, (_, k) => { const q = 30 + k * 19; return new THREE.Vector3(Math.cos(rad(SECT)) * q + (this.r() - 0.5) * 0.7, Y + 0.3, s * Math.sin(rad(SECT)) * q + (this.r() - 0.5) * 0.7); }), 0.46);
    const post = new THREE.CylinderGeometry(0.16, 0.16, 9, 6), card = new THREE.PlaneGeometry(9, 6);
    for (let m = 40; m <= 110; m += 10) {
      const q = m / M_PER, big = m % 20 === 0;
      strand(Array.from({ length: 13 }, (_, k) => { const a = rad(-SECT + (2 * SECT * k) / 12); return new THREE.Vector3(Math.cos(a) * q, Y + 0.22, Math.sin(a) * q); }), big ? 0.34 : 0.22, { color: big ? 0xf2b81e : 0xfffaf0 });
      const c = K.TX.makeCanvas(160, 108), t = c.getContext('2d'); t.fillStyle = '#fffdf6'; t.fillRect(0, 0, 160, 108); t.fillStyle = '#2f4f8f'; t.font = '72px "Lilita One", Impact, sans-serif'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText(String(m), 80, 58);
      const mat = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.9, side: THREE.DoubleSide });
      for (const s of [-1, 1]) { const a = rad(SECT + 2.4) * s, x = Math.cos(a) * q, z = Math.sin(a) * q; K.mesh(card, mat, x, TOP + 9.5, z, { ry: -Math.PI / 2 }); parts.push({ geo: post, pos: [x + 0.2, TOP + 4.5, z], color: 0xe9d3a8, rough: 0.8 }); }
    }
    M.build(parts, { cast: true });
    // the cork mat to turn on
    M.build([{ geo: K.lathe([[8.6, 0], [8.6, 0.6], [8.2, 0.9], [0, 0.9]], 48), color: 0xc49a66, rough: 0.95, code: S.cork, pos: [0, TOP, 0] }]);
    this.cups = [0xe23b2e, 0x2f7de0, 0xf2b81e].map((color) => ({ m: M.place('garden/teacup', 0, 0, 0, { color, scale: 1.25 }), x: 0, z: 0, up: true, color }));
    // the picnic itself, on both sides of the sector
    const P = (path, x, z, o = {}) => { M.place(path, x, TOP, z, o); };
    P('home/teapot', 34, -84, { ry: 0.7 }); P('kitchen/cake', 76, -86, {}); P('home/jam', 110, -88, { ry: 1 }); P('home/fruitbowl', 40, 84, {}); P('home/milk', 14, 82, { ry: 0.4 }); P('home/toastrack', 78, 86, { ry: 0.5 }); P('kitchen/bowl', 116, 90, {});
    M.many('kitchen/mug', [{ x: -8, z: -88, y: TOP, ry: 1 }, { x: 10, z: -90, y: TOP, ry: 2.4 }]);
    for (const [x, z, a] of [[34, -84, 16], [76, -86, 15], [40, 84, 15], [78, 86, 9], [116, 90, 13], [14, 82, 5]]) K.contact(x, z, a, a, 0.35, 0, TOP + 0.04);
    M.place('bath/basket', -112, 0, -118, {}); K.contact(-112, -118, 30, 30, 0.4);
  }

  // pencils in a ring, with the net the oranges came in hung between them, open towards the sector
  buildNet(K) {
    const M = K.M, a0 = rad(OPEN), n = 5, posts = [];
    for (let k = 0; k <= n; k++) { const a = a0 + ((TAU - 2 * a0) * k) / n; posts.push({ x: Math.cos(a) * NET, z: Math.sin(a) * NET, y: TOP, sx: 1.5, sy: 1.5, sz: 1.5, ry: a, color: [0xe23b2e, 0xf2b81e, 0x2f7de0, 0x2fae5a][k % 4] }); }
    M.many('gear/pole', posts);
    const c = K.TX.makeCanvas(64), g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
    const net = new THREE.Mesh(new THREE.CylinderGeometry(NET - 0.3, NET - 0.3, 19, 48, 1, true, Math.PI / 2 + a0, TAU - 2 * a0), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { repeat: [44, 7] }), color: 0xf08a2c, transparent: true, opacity: 0.62, side: THREE.DoubleSide, roughness: 0.8, depthWrite: false }));
    net.position.y = TOP + 11.5; net.renderOrder = 2; K.group.add(net); this.net = net;
  }

  ambient(dt, tt) { this.garden(dt, tt); this.crowd.update(tt, this.excite); }
  dispose() { for (const t of this.throwers) t.fig.dispose(); }
  ceremonySpot() { for (const c of this.cups) c.m.visible = false; for (const t of this.throwers) t.flag.visible = t.bag.visible = t.string.visible = t.tag.visible = false; return { x: 150, y: TOP, z: 0, ry: -Math.PI / 2, style: 'biscuits', gear: 'sprint', yaw: 0.3, pitch: 0.16, width: 46 }; }
}
