// The dressing table by candlelight: a music box with a round mirror to skate on, its drum and comb turning behind it, a big
// oval looking-glass on the wall, perfume, powder and roses, and nesting dolls who have come to watch.
import * as THREE from '../../vendor/three.bundle.js';
import { dollCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { Particles } from '../fx.js';
import { S } from '../dressing.js';
import { Play, closeRoom } from '../play.js';
import { FairyLights, glowTexture } from '../venues.js';
import { TAU } from '../util.js';

export const ICE = 11.2;             // the top of the mirror
export const RAD = 28;               // its radius
const WALL = -96, MECH = -43;

export class MusicBoxStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    R.setLighting({
      sunDir: [-0.42, 0.72, 0.55], sunColor: 0xffcf9a, sunIntensity: 2.0,
      hemiSky: 0xe6d0ee, hemiGround: 0x6a4656, hemiIntensity: 0.55,
      envIntensity: 0.5, exposure: 0.98, background: 0x2a1c2c, shadowRadius: 5,
    });
    this.skaters = [];
    this.buildRoom(K);
    this.buildBox(K);
    this.buildTable(K);
    const spots = [];
    for (let k = 0; k < 9; k++) spots.push({ x: -68 + k * 17, y: 0, z: -66 - (k % 2) * 6, ry: (68 - k * 17) * 0.004, size: 14 + (k * 7 % 4) * 1.6 });
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) spots.push({ x: s * (54 + (k % 2) * 10), y: 0, z: -40 + k * 17, ry: -s * (0.9 + k * 0.12), size: 11 + ((k * 5 + (s > 0 ? 2 : 0)) % 4) * 1.7 });
    this.crowd = dollCrowd(K.group, spots, 33);
    this.particles = new Particles(K.group, 600); this.particles.setScale(R.renderer.domElement.height * 0.9);
    const at = [[-34, -21], [34, -21], [34, 25]]; let n = 0;
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat }); fig.setGear('figure'); K.group.add(fig.root);
      const p = { c, fig, i, me: c.human, idle: this.r() * 10 }; if (!p.me) { const [x, z] = at[n++]; fig.root.position.set(x, ICE - 0.68, z); fig.root.rotation.y = Math.atan2(-x, 14 - z); }
      this.skaters.push(p);
    });
    this.me = this.skaters.find((p) => p.me);
  }

  buildRoom(K) {
    const M = K.M, paper = K.TX.toTexture(this.roses(K));
    const wp = paper.clone(); wp.repeat.set(520 / 74, 260 / 74); wp.needsUpdate = true;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(520, 260), new THREE.MeshStandardMaterial({ map: wp, roughness: 0.95 })); wall.position.set(0, 60, WALL); wall.receiveShadow = true; K.group.add(wall);
    // the looking-glass: a gilt oval frame, the room behind the camera dim and warm in it
    const c = K.TX.makeCanvas(256, 384), g = c.getContext('2d'), q = g.createRadialGradient(100, 130, 10, 128, 190, 230); q.addColorStop(0, '#f0d8c2'); q.addColorStop(0.35, '#a98a9c'); q.addColorStop(1, '#4c3c58'); g.fillStyle = q; g.fillRect(0, 0, 256, 384);
    g.fillStyle = 'rgba(255,255,255,0.12)'; for (const [x, w] of [[30, 40], [92, 14]]) { g.beginPath(); g.moveTo(x + 90, 0); g.lineTo(x + 90 + w, 0); g.lineTo(x - 60 + w, 384); g.lineTo(x - 60, 384); g.fill(); }
    const glass = new THREE.Mesh(new THREE.CircleGeometry(1, 64).scale(38, 56, 1), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.12, metalness: 0.35 })); glass.position.set(0, 74, WALL + 2.2); K.group.add(glass);
    const gilt = { color: 0xe0b860, metal: 1, rough: 0.3 }, frame = [{ geo: new THREE.TorusGeometry(1, 0.055, 12, 80).scale(40, 58, 40), pos: [0, 74, WALL + 2.4], ...gilt }, { geo: new THREE.TorusGeometry(1, 0.02, 8, 80).scale(43.4, 61.4, 40), pos: [0, 74, WALL + 2.2], ...gilt }];
    for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU; frame.push({ geo: new THREE.SphereGeometry(1.5, 12, 8), pos: [Math.sin(a) * 43, 74 + Math.cos(a) * 61, WALL + 2.6], ...gilt }); }
    M.build(frame, { cast: false });
    this.lights = new FairyLights(K.group, Array.from({ length: 13 }, (_, k) => { const a = -2.2 + (k / 12) * 4.4; return [Math.sin(a) * 47, 74 + Math.cos(a) * 65, WALL + 4]; }), { sag: 1.5, per: 4, halo: 7, bulb: 0.65, seed: 17, colors: [0xffd59a, 0xffc0d4, 0xffd59a, 0xffe6c0] });
    closeRoom(K, [{ x: 210, y: -70, z: 40, ry: -Math.PI / 2, w: 360 }, { x: -210, y: -70, z: 40, ry: Math.PI / 2, w: 360 }], { h: 260, paper, tile: 74 });
  }
  roses(K) {
    const c = K.TX.makeCanvas(512), g = c.getContext('2d'); g.fillStyle = '#7d5c86'; g.fillRect(0, 0, 512, 512); g.fillStyle = 'rgba(255,255,255,0.05)'; for (let k = 0; k < 8; k += 2) g.fillRect(k * 64, 0, 64, 512);
    const rose = (x, y, s) => { g.fillStyle = '#5f7f66'; for (const a of [0.5, 2.6, 4.4]) { g.beginPath(); g.ellipse(x + Math.cos(a) * s * 1.15, y + Math.sin(a) * s * 1.15, s * 0.62, s * 0.3, a, 0, TAU); g.fill(); } for (const [r, col] of [[1, '#d98aa0'], [0.76, '#e6a3b4'], [0.52, '#d98aa0'], [0.3, '#f0bcc8']]) { g.fillStyle = col; g.beginPath(); for (let k = 0; k <= 30; k++) { const a = (k / 30) * TAU, w = s * r * (1 + 0.09 * Math.sin(a * 5 + r * 7)); g.lineTo(x + Math.cos(a) * w, y + Math.sin(a) * w); } g.fill(); } };
    for (const [x, y] of [[128, 128], [384, 384]]) for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) rose(x + dx, y + dy, 46);
    for (const [x, y] of [[384, 128], [128, 384]]) rose(x, y, 22);
    return c;
  }

  buildBox(K) {
    const M = K.M, wood = { color: 0x7a3f2c, rough: 0.28, coat: 0.7, code: S.wood }, gold = { color: 0xe4bb62, metal: 1, rough: 0.26 };
    const body = (w, h, d, r) => new K.RoundedBoxGeometry(w, h, d, 4, r);
    // the case, with gilt lines, feet and a rim round the mirror
    const parts = [{ geo: body(84, 8.4, 90, 2), pos: [0, 5.8, -9], ...wood }, { geo: body(86.5, 1.3, 92.5, 0.6), pos: [0, 2.2, -9], ...gold }, { geo: body(86, 0.9, 92, 0.45), pos: [0, 9.7, -9], ...gold }, { geo: body(82, 1, 88, 0.4), pos: [0, 9.92, -9], ...wood }, { geo: body(76, 0.5, 82, 0.2), pos: [0, 10.22, -9], ...gold }, { geo: body(75, 0.5, 81, 0.2), pos: [0, 10.27, -9], ...wood }, { geo: new THREE.SphereGeometry(1.7, 16, 12), pos: [0, 5.8, 37.2], ...gold }];
    for (const x of [-37, 37]) for (const z of [-48, 30]) parts.push({ geo: new THREE.SphereGeometry(2.6, 16, 10), pos: [x, 1.2, z], ...gold });
    parts.push({ geo: new THREE.TorusGeometry(RAD + 0.9, 0.95, 10, 96).rotateX(Math.PI / 2), pos: [0, ICE - 0.55, 0], ...gold });
    for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU; parts.push({ geo: new THREE.SphereGeometry(0.62, 10, 8), pos: [Math.sin(a) * (RAD + 2.7), ICE - 0.75, Math.cos(a) * (RAD + 2.7)], ...gold }); }
    // the bearings of the drum and the block under the comb
    for (const x of [-20, 20]) parts.push({ geo: M.box(2.4, 8, 5, 0.4), pos: [x, ICE + 3, MECH], ...gold });
    parts.push({ geo: M.box(32, 5, 4, 0.4), pos: [0, ICE + 1.4, MECH + 11.4], ...gold });
    M.build(parts);
    K.contact(0, -9, 52, 54, 0.5);
    // the mirror: dark blue glass with a star cut into it, and everything in it upside down
    const c = K.TX.makeCanvas(1024), g = c.getContext('2d'), q = g.createRadialGradient(512, 512, 40, 512, 512, 512); q.addColorStop(0, '#5a72b0'); q.addColorStop(0.7, '#3f5490'); q.addColorStop(1, '#2c3c70'); g.fillStyle = q; g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 3; for (const r of [470, 456, 250]) { g.beginPath(); g.arc(512, 512, r, 0, TAU); g.stroke(); }
    g.beginPath(); for (let k = 0; k <= 16; k++) { const a = (k / 16) * TAU, r = k % 2 ? 250 : 450; g.lineTo(512 + Math.sin(a) * r, 512 - Math.cos(a) * r); } g.stroke(); g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; g.moveTo(512, 512); g.lineTo(512 + Math.sin(a) * 450, 512 - Math.cos(a) * 450); } g.stroke();
    const ice = new THREE.Mesh(new THREE.CircleGeometry(RAD, 72).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.2 })); ice.position.y = ICE; ice.receiveShadow = true; K.group.add(ice);
    this.ctx.R.addMirror(ice, { y: ICE, strength: 0.55, blur: 1.4 });
    // drum, comb and crank
    this.drum = M.place('dresser/drum', 0, ICE + 4.4, MECH, { scale: 1.5 }); M.place('dresser/comb', 0, ICE + 4.4, MECH + 7.6, { scale: 1.5 }); this.crank = M.place('dresser/crank', 42, 6, MECH + 4, { scale: 1.6 });
    // a pool of light on the skater
    this.spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0xffe2b0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })); this.spot.scale.set(26, 1, 26); this.spot.position.y = ICE + 0.06; this.spot.renderOrder = 1; K.group.add(this.spot);
  }

  buildTable(K) {
    const M = K.M;
    M.boards({ x0: -150, x1: 150, z0: WALL, z1: 150, w: 25, len: 300, colors: [0xe9dcc8, 0xe6d8c2, 0xecdfcc], rough: 0.4, gap: 0.05, seed: 44 });
    // a lace runner under the box
    const c = K.TX.makeCanvas(1024), g = c.getContext('2d'); g.fillStyle = '#fbf6ec'; g.beginPath(); for (let k = 0; k <= 480; k++) { const a = (k / 480) * TAU, r = 480 + 20 * Math.abs(Math.sin(a * 24)); g.lineTo(512 + Math.cos(a) * r, 512 + Math.sin(a) * r); } g.fill(); g.globalCompositeOperation = 'destination-out';
    for (const [r, n, s] of [[467, 96, 5], [447, 96, 7], [424, 48, 12], [398, 96, 6], [372, 48, 9], [350, 96, 5]]) for (let k = 0; k < n; k++) { const a = ((k + (r % 2) * 0.5) / n) * TAU; g.beginPath(); g.ellipse(512 + Math.cos(a) * r, 512 + Math.sin(a) * r, s, s * 0.62, a, 0, TAU); g.fill(); }
    const lace = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), transparent: true, alphaTest: 0.4, roughness: 1 })); lace.position.set(0, 0.12, -6); lace.receiveShadow = true; K.group.add(lace);
    const P = (path, x, z, o = {}, r = 5) => { M.place(path, x, 0, z, o); K.contact(x, z, r, r, 0.4); };
    P('dresser/perfume', -92, -30, { ry: 0.5, scale: 1.7 }, 11); P('dresser/roses', 92, -52, { color: 0xd8385a, scale: 1.75 }, 10); P('dresser/powder', 88, -4, { ry: 0.4, scale: 1.7 }, 10); P('dresser/lipstick', 72, 34, { scale: 1.6 }, 4); P('home/candle', -90, -66, { scale: 1.5, ry: 0.6 }, 11); P('dresser/hairbrush', -84, 30, { ry: 0.9, scale: 1.5 }, 14); P('home/candle', 122, -72, { scale: 1.3, ry: 2 }, 10);
    // a string of pearls that somebody has taken off
    const way = new THREE.CatmullRomCurve3([[-30, 52], [-17, 47], [-4, 51], [8, 58], [21, 54], [27, 63], [17, 71], [2, 68], [-13, 63], [-25, 66], [-33, 60]].map(([x, z]) => new THREE.Vector3(x, 1.25, z)), true), pearls = 118, at = way.getSpacedPoints(pearls);
    M.build(at.slice(0, pearls).map((p) => ({ geo: new THREE.SphereGeometry(0.95, 14, 10), pos: [p.x, 1.05, p.z], color: 0xf7eee2, rough: 0.22, coat: 0.8 })));
    // the flames
    this.flames = [[-90, 27.5, -66], [122, 24, -72]].map(([x, y, z]) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(2.6, 1.7, 0.8), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(20); K.group.add(m); return m; });
  }

  ambient(dt, tt, turn = 1) {
    this.particles.update(dt); this.crowd.update(tt, this.excite); this.lights.update(tt);
    this.drum.rotation.x += dt * 0.55 * turn; this.crank.rotation.x += dt * 2.2 * turn;
    this.flames.forEach((f, k) => f.scale.setScalar(20 + 1.6 * Math.sin(tt * 11 + k) + 1.2 * Math.sin(tt * 17.3 + k * 2)));
  }
  dispose() { for (const p of this.skaters) p.fig.dispose(); }
  ceremonySpot() { for (const m of [this.golden, this.stars, this.disc, this.ring, this.trail, this.spot]) if (m) m.visible = false; return { x: 0, y: ICE, z: 4, style: 'gifts', gear: 'figure', yaw: 0.2, pitch: 0.2, width: 44 }; }
}
