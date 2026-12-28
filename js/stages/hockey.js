// The freezer compartment: a rink of clear ice between frosty walls, sugar lumps for boards, a goal of sugar canes with a
// penguin in it, and ice lollies, a tub of ice cream, a bag of peas and a box of fish fingers all around.
import * as THREE from '../../vendor/three.bundle.js';
import { lollyCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { Particles } from '../fx.js';
import { Play, closeRoom } from '../play.js';
import { glowTexture } from '../venues.js';
import { TAU, makeNoise2D } from '../util.js';

export const GOAL = -34;             // the goal line
export const POST = 13.7;            // from the middle of the goal to a post
export const SPOT = 12;              // where the puck lies
export const SIDE = 27, END = -47;   // the boards
const WALL = -68, W = 62, SHELF = 43;

export class FreezerStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    R.setLighting({
      sunDir: [0.34, 0.8, 0.5], sunColor: 0xf4f8ff, sunIntensity: 1.9,
      hemiSky: 0xdcefff, hemiGround: 0x7fa6c8, hemiIntensity: 0.75,
      envIntensity: 0.5, exposure: 0.92, background: 0xa9cbe2, shadowRadius: 4,
    });
    this.noise = makeNoise2D(71);
    this.buildWalls(K);
    this.buildRink(K);
    this.buildFood(K);
    const spots = [];
    for (let k = 0; k < 8; k++) spots.push({ x: -40 + k * 8.7 + (this.r() - 0.5) * 1.6, y: 0.4, z: -52.4 - (k % 2) * 3.2, ry: (this.r() - 0.5) * 0.3, size: 9.5 + this.r() * 3 });
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) spots.push({ x: s * (33 + (k % 2) * 6), y: 0.3, z: -40 + k * 9.5, ry: -s * (1.1 + this.r() * 0.3), size: 9 + this.r() * 3.5 });
    this.crowd = lollyCrowd(K.group, spots, 37);
    this.buildGoalie(K);
    this.particles = new Particles(K.group, 500); this.particles.setScale(R.renderer.domElement.height * 0.9);
    this.puck = K.M.place('frost/liquorice', 0, 0, SPOT); this.puck.scale.setScalar(1);
    this.players = competitors.map((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat }); fig.setGear('skate'); K.group.add(fig.root);
      const spoon = K.M.place('kitchen/spoon', 0, 0, 0, { scale: 0.62 });
      return { c, fig, spoon, i, me: c.human, idle: this.r() * 10 };
    });
    this.me = this.players.find((p) => p.me);
    this.players.filter((p) => !p.me).forEach((p, k) => { const [x, z] = [[-21, -9], [21, -13], [21.5, 3]][k]; p.fig.root.position.set(x, 0, z); p.fig.root.rotation.y = x < 0 ? 0.9 : -0.9; });
  }

  buildWalls(K) {
    // walls of pale plastic, the frost thick in the corners, the cooling channels pressed into the back
    const M = K.M, back = K.TX.makeCanvas(1024, 768), g = back.getContext('2d'); let q = g.createLinearGradient(0, 0, 0, 768); q.addColorStop(0, '#b9d8ea'); q.addColorStop(1, '#d6eaf5'); g.fillStyle = q; g.fillRect(0, 0, 1024, 768);
    g.lineCap = g.lineJoin = 'round'; const coil = (dy, style, w) => { g.strokeStyle = style; g.lineWidth = w; g.beginPath(); for (let k = 0; k < 9; k++) { const y = 60 + k * 80 + dy, a = k % 2 ? 930 : 94, b = 1024 - a; if (!k) g.moveTo(a, y); g.lineTo(b, y); if (k < 8) g.quadraticCurveTo(b + (b > 512 ? 60 : -60), y + 40, b, y + 80); } g.stroke(); };
    coil(5, 'rgba(70,120,160,0.32)', 26); coil(0, '#c8e2f0', 24); coil(-5, 'rgba(255,255,255,0.55)', 9);
    const rime = (c, w, h, n, edge) => { for (let k = 0; k < n; k++) { const u = this.r(), v = this.r(), e = edge(u, v); if (this.r() > e) continue; const s = 5 + this.r() * 26; c.fillStyle = `rgba(255,255,255,${0.05 + 0.22 * this.r() * e})`; c.beginPath(); c.ellipse(u * w, v * h, s, s * (0.5 + this.r() * 0.5), this.r() * 3, 0, TAU); c.fill(); } };
    rime(g, 1024, 768, 5200, (u, v) => Math.min(1, Math.max(0, 1 - Math.min(u, 1 - u) * 5) + Math.max(0, v - 0.62) * 2.4 + 0.1));
    const wall = (c, w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 96), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.75 })); m.position.set(x, 48, z); m.rotation.y = ry; m.receiveShadow = true; K.group.add(m); };
    wall(back, W * 2, 0, WALL, 0);
    const side = K.TX.makeCanvas(1024, 512), s = side.getContext('2d'); q = s.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#b4d4e8'); q.addColorStop(1, '#d2e8f4'); s.fillStyle = q; s.fillRect(0, 0, 1024, 512);
    for (let y = 40; y < 512; y += 74) { s.fillStyle = 'rgba(70,120,160,0.22)'; s.fillRect(0, y + 5, 1024, 7); s.fillStyle = 'rgba(255,255,255,0.6)'; s.fillRect(0, y, 1024, 6); }
    rime(s, 1024, 512, 5200, (u, v) => Math.min(1, Math.max(0, 1 - Math.min(u, 1 - u) * 6) + Math.max(0, v - 0.55) * 2.2 + 0.12));
    wall(side, 190, -W, WALL + 95, Math.PI / 2); wall(side, 190, W, WALL + 95, -Math.PI / 2);
    closeRoom(K, [{ x: 0, y: -40, z: 190, ry: Math.PI, w: 460 }], { h: 220, color: 0xd9cdb6 });
    // a shelf across the back, icicles along its edge, the little lamp under it
    M.build([{ geo: M.box(W * 2, 2.4, 32, 0.8), pos: [0, SHELF, WALL + 16], color: 0xdcecf5, rough: 0.6 }, { geo: M.box(W * 2, 3.4, 2, 0.8), pos: [0, SHELF - 0.2, WALL + 32], color: 0xf4fafd, rough: 0.5 }, { geo: M.box(24, 3.4, 8, 1.2), pos: [0, SHELF - 2.6, WALL + 12], color: 0xffffff, rough: 0.4 }]);
    const lamp = new THREE.Mesh(new K.RoundedBoxGeometry(21, 1.4, 6, 3, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.5, 2.2) })); lamp.position.set(0, SHELF - 4.6, WALL + 12); K.group.add(lamp);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff4dc, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(0, SHELF - 6, WALL + 16); halo.scale.set(76, 34, 1); K.group.add(halo);
    const n = 58, ice = new THREE.InstancedMesh(new THREE.ConeGeometry(0.62, 1, 9).rotateX(Math.PI).translate(0, -0.5, 0), new THREE.MeshPhysicalMaterial({ color: 0xe4f5ff, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.82 }), n), m4 = new THREE.Matrix4();
    for (let k = 0; k < n; k++) { const l = 2 + this.r() ** 2 * 10, t = 0.6 + l * 0.09; m4.makeScale(t, l, t).setPosition(-W + 2 + ((k + this.r() * 0.7) / n) * (W * 2 - 4), SHELF - 1.4, WALL + 31.6 + this.r() * 1); ice.setMatrixAt(k, m4); }
    ice.frustumCulled = false; K.group.add(ice);
  }

  buildRink(K) {
    const M = K.M, L = 190, c = K.TX.makeCanvas(1024, 1622), g = c.getContext('2d'), k = 1024 / (W * 2), X = (x) => (x + W) * k, Z = (z) => (z - WALL) * k;
    const q = g.createLinearGradient(0, 0, 0, 1622); q.addColorStop(0, '#b4d9ee'); q.addColorStop(0.5, '#9ccbe6'); q.addColorStop(1, '#92c4e2'); g.fillStyle = q; g.fillRect(0, 0, 1024, 1622);
    for (let i = 0; i < 260; i++) { const x = this.r() * 1024, y = this.r() * 1622, a = this.r() * TAU, l = 20 + this.r() * 120; g.strokeStyle = `rgba(255,255,255,${0.08 + this.r() * 0.25})`; g.lineWidth = 0.8 + this.r() * 1.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 8, y + Math.sin(a) * l * 0.5 - 8, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // the crease, the lines and the spot, a bit frosted over
    g.globalAlpha = 0.8; g.fillStyle = '#4fa2e0'; g.beginPath(); g.arc(X(0), Z(GOAL), 17 * k, 0, Math.PI); g.fill(); g.strokeStyle = '#d9402f'; g.lineWidth = 0.7 * k; g.stroke();
    g.fillStyle = '#d9402f'; g.fillRect(X(-SIDE), Z(GOAL) - 0.45 * k, SIDE * 2 * k, 0.9 * k); g.fillStyle = '#2f6fd0'; g.fillRect(X(-SIDE), Z(-4), SIDE * 2 * k, 1.8 * k);
    g.strokeStyle = '#d9402f'; g.lineWidth = 0.6 * k; g.beginPath(); g.arc(X(0), Z(SPOT), 12 * k, 0, TAU); g.stroke(); g.fillStyle = '#d9402f'; g.beginPath(); g.arc(X(0), Z(SPOT), 1 * k, 0, TAU); g.fill(); g.globalAlpha = 1;
    const ice = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, L).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.4 })); ice.position.set(0, 0, WALL + L / 2); ice.receiveShadow = true; K.group.add(ice);
    this.ctx.R.addMirror(ice, { y: 0, strength: 0.32, blur: 2 });
    // sugar lumps for boards
    const lump = { geo: M.box(4.2, 4.2, 4.2, 0.5), color: 0xffffff, rough: 0.9, code: 32 }, one = M.build([lump]); K.group.remove(one);
    const list = [], add = (x, z) => list.push({ x, y: 2.1, z, ry: (this.r() - 0.5) * 0.16 });
    for (let x = -SIDE + 4; x <= SIDE - 3; x += 4.5) add(x, END); for (let z = END + 3.4; z < 44; z += 4.5) for (const s of [-1, 1]) add(s * (SIDE + 0.6), z);
    M.many(one.geometry, list);
    // the goal and its net, which gives when the puck hits it
    M.place('frost/goal', 0, 0, GOAL);
    const nc = K.TX.makeCanvas(64), n = nc.getContext('2d'); n.strokeStyle = 'rgba(255,255,255,0.95)'; n.lineWidth = 5; n.strokeRect(0, 0, 64, 64);
    const net = (w, h, sx, sy) => { const t = K.TX.toTexture(nc); t.repeat.set(w / 1.5, h / 1.5); return new THREE.Mesh(new THREE.PlaneGeometry(w, h, sx, sy), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, side: THREE.DoubleSide, depthWrite: false })); };
    const b = net(26, 14.5, 26, 8), p = b.geometry.attributes.position; this.netRest = [];
    for (let i = 0; i < p.count; i++) { const v = p.getY(i) / 14.5 + 0.5, u = p.getX(i) / 13; p.setXYZ(i, u * (12.2 + 0.9 * v), 0.4 + v * 11.2, GOAL - 9 * (1 - v ** 2.4)); this.netRest.push(p.getZ(i)); }
    this.net = b; K.group.add(b);
    for (const s of [-1, 1]) { const w = net(9, 11.2, 6, 6), o = w.geometry.attributes.position; for (let i = 0; i < o.count; i++) { const v = o.getY(i) / 11.2 + 0.5, u = o.getX(i) / 9 + 0.5; o.setXYZ(i, s * (13.4 - 1.2 * u * (1 - v)), 0.4 + v * 11, GOAL - 9 * u * (1 - v ** 2.4)); } K.group.add(w); }
    // the gold gate: a pane of light in the goal, a carpet of light in front of it
    const lc = K.TX.makeCanvas(64), l = lc.getContext('2d'); l.fillStyle = 'rgba(255,176,0,0.6)'; l.fillRect(0, 0, 64, 64); l.fillStyle = 'rgba(255,160,0,1)'; l.fillRect(0, 0, 5, 64); l.fillRect(59, 0, 5, 64); l.fillRect(0, 0, 64, 4);
    const gold = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o }), fc = K.TX.makeCanvas(8, 64), f = fc.getContext('2d'), fq = f.createLinearGradient(0, 0, 0, 64); fq.addColorStop(0, 'rgba(255,165,0,1)'); fq.addColorStop(1, 'rgba(255,165,0,0)'); f.fillStyle = fq; f.fillRect(0, 0, 8, 64);
    this.gate = new THREE.Group(); const pane = new THREE.Mesh(new THREE.PlaneGeometry(1, 11), gold({ map: K.TX.toTexture(lc, { wrap: false }), side: THREE.DoubleSide })), rug = new THREE.Mesh(new THREE.PlaneGeometry(1, 11).rotateX(-Math.PI / 2), gold({ map: K.TX.toTexture(fc, { wrap: false }) }));
    pane.position.set(0, 5.6, GOAL - 0.2); rug.position.set(0, 0.08, GOAL + 5.6); rug.renderOrder = 1; this.gate.add(pane, rug); K.group.add(this.gate);
    // ice cubes that slide through the lane in the higher rounds
    const cube = M.build([{ geo: M.box(5.6, 5.2, 5.6, 0.9), color: 0xffffff }]); K.group.remove(cube);
    this.cubes = [0, 1].map(() => { const s = new THREE.Group(), m = new THREE.Mesh(cube.geometry, new THREE.MeshPhysicalMaterial({ color: 0x86ccf6, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.62 })); m.position.y = 2.6; m.castShadow = true; s.add(m); const e = M.place('kitchen/strawberry', 0.4, 0.9, 0, { scale: 0.7, parent: s }); e.rotation.z = 0.3; K.group.add(s); return s; });
  }

  buildFood(K) {
    const M = K.M;
    // fish fingers, with a window on the front
    const c = K.TX.makeCanvas(768, 512), g = c.getContext('2d'); g.fillStyle = '#1f62b8'; g.fillRect(0, 0, 768, 512); g.fillStyle = '#f6c62c'; g.beginPath(); g.moveTo(0, 340); g.quadraticCurveTo(384, 250, 768, 360); g.lineTo(768, 512); g.lineTo(0, 512); g.fill();
    g.fillStyle = '#ffffff'; g.font = '700 104px "Baloo 2", "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.fillText('Fish', 384, 120); g.fillText('Fingers', 384, 222);
    for (let k = 0; k < 4; k++) { g.save(); g.translate(170 + k * 142, 410); g.rotate(-0.35 + k * 0.05); g.fillStyle = '#c9792c'; g.beginPath(); g.roundRect(-34, -78, 68, 156, 16); g.fill(); g.fillStyle = '#e2a04c'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((this.r() - 0.5) * 56, (this.r() - 0.5) * 140, 3 + this.r() * 4, 0, TAU); g.fill(); } g.restore(); }
    const blue = new THREE.MeshStandardMaterial({ color: 0x1c58a6, roughness: 0.6 }), front = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.55 });
    const box = (x, y, z, ry, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(33, 22, 6), [blue, blue, blue, blue, front, blue]); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.castShadow = m.receiveShadow = true; K.group.add(m); };
    box(-32, 10.9, -62, 0.12, -0.08);
    M.place('frost/tub', 42, 0, -57.6, { ry: -0.25, scale: 1.1, color: 0xe88aa8 }); M.place('frost/tub', 41, 14.4, -58, { ry: 0.1, scale: 1, color: 0x7cc7a0 });
    M.place('frost/peabag', 52, 0, -12, { ry: 1.35, scale: 1.1 }); M.place('frost/peas', 40, 0, 12, {}); M.place('frost/cornet', -50, 0, 4, { ry: 1.1, scale: 1.2 }); M.place('frost/cornet', 50, 0, 26, { ry: 2.2, scale: 1.2 });
    box(-55, 10.9, -26, 1.45, -0.05);
    // heaps of frost along the walls
    M.many('frost/drift', [[-52, -58, 1.3, 0.3], [0, -64, 1.5, 0], [54, -60, 1.3, -0.4], [-58, -4, 1.3, 1.5], [58, -36, 1.4, -1.5], [-57, 30, 1.5, 1.7], [58, 10, 1.3, -1.6], [17, -65, 1.0, 0.1], [-16, -65, 1.2, 3]].map(([x, z, s, ry]) => ({ x, y: 0, z, ry, s })));
  }

  buildGoalie(K) {
    const M = K.M; this.goalie = new THREE.Group(); this.goalieBody = new THREE.Group(); this.goalie.add(this.goalieBody); K.group.add(this.goalie);
    M.place('crowd/penguin', 0, 0, 0, { scale: 0.8, parent: this.goalieBody }); M.place('crowd/penguin_hat', 0, 0, 0, { scale: 0.8, color: 0xe23b2e, parent: this.goalieBody });
    // a lolly stick to play with
    M.build([{ geo: M.box(1.5, 10, 0.4, 0.2), pos: [-4.4, 5, 2.2], rot: [0.12, 0, 0.16], color: 0xe9c48c, rough: 0.8 }, { geo: M.box(1.56, 1.6, 0.46, 0.2), pos: [-3.9, 8.1, 2.55], rot: [0.12, 0, 0.16], color: 0xe23b2e, rough: 0.7 }, { geo: M.box(5, 1.5, 0.4, 0.2), pos: [-3.2, 0.8, 1.8], color: 0xe9c48c, rough: 0.8 }], { parent: this.goalieBody });
  }

  // the net bulges where the puck is, and springs back
  moveNet(dt) {
    const s = this.bulge; if (!s) return;
    s.v += (-520 * s.k - 11 * s.v) * dt; s.k += s.v * dt; const p = this.net.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const d = (p.getX(i) - s.x) ** 2 + (p.getY(i) - 1.5) ** 2; p.setZ(i, this.netRest[i] - s.k * Math.exp(-d / 16)); }
    p.needsUpdate = true; if (Math.abs(s.k) < 0.03 && Math.abs(s.v) < 0.5) this.bulge = null;
  }
  ambient(dt, tt) {
    this.particles.update(dt); this.crowd.update(tt, this.excite); this.moveNet(dt);
    // frost in the air
    if (dt > 0 && Math.random() < 0.25) this.particles.emit((Math.random() - 0.5) * 90, 16 + Math.random() * 24, -50 + Math.random() * 60, { n: 1, spread: 3, up: -1, color: 0xffffff, size: 0.6, life: 3, alpha: 0.7, grav: 1.5 });
  }
  dispose() { for (const p of this.players) p.fig.dispose(); }
  ceremonySpot() {
    // the penguin stands beside the podium
    this.puck.visible = this.gate.visible = false; for (const o of [...this.cubes, ...this.players.map((p) => p.spoon)]) o.visible = false; this.g && Object.assign(this.g, { x: 11, v: 0, mood: 0, dive: 0 }); this.goalie.position.x = 11;
    return { x: -2, y: 0, z: -14, style: 'sugar', gear: 'skate', yaw: 0.14, pitch: 0.2, width: 46 };
  }
}
