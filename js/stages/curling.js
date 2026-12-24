// The breakfast table on a winter morning: a polished table top with a paper target at the far end, eggs in their cups
// for a crowd, the sun coming up over the sink.
import * as THREE from '../../vendor/three.bundle.js';
import { eggCrowd } from '../crowds.js';
import { Figurine } from '../figurine.js';
import { banner } from '../props.js';
import { flagCanvas } from '../flags.js';
import { Particles } from '../fx.js';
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
    this.capGeo = this.capGeometry(K);
    const toothbrush = this.toothbrushGeometry(K);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('none');
      fig.root.rotation.y = Math.PI / 2;
      K.group.add(fig.root);
      const brush = new THREE.Mesh(toothbrush, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.5 }));
      brush.castShadow = true;
      K.group.add(brush);
      // the team's caps: painted in the shirt colour, the flag on top
      const top = new THREE.MeshStandardMaterial({ map: K.TX.toTexture(flagCanvas(c.code, 128), { wrap: false }), roughness: 0.5 });
      const body = new THREE.MeshPhysicalMaterial({ color: c.paint.shirt, roughness: 0.3, metalness: 0.5, clearcoat: 0.6 });
      const home = { x: 40 + i * 9, z: -21 - (i % 2) * 3 };
      fig.root.position.set(home.x, 0, home.z);
      this.players.push({ c, fig, brush, i, me: c.human, mats: [body, top], home, idle: this.r() * 10 });
    });
    this.me = this.players.find((p) => p.me);
    closeRoom(K, [{ x: 420, z: 60, ry: -Math.PI / 2, w: 460, y: -76 }, { x: -300, z: 60, ry: Math.PI / 2, w: 460, y: -76 }], { h: 280, color: 0xf1e6cf });
  }

  capGeometry() {
    // a crown cap: a fluted skirt and a flat top (group 0 = body, group 1 = top disc)
    const side = new THREE.CylinderGeometry(R * 0.93, R, 0.62, 42, 2, true);
    const p = side.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
      const a = Math.atan2(z, x), k = 1 + 0.055 * Math.cos(a * 21) * (y < 0 ? 1 : 0.4);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    side.translate(0, 0.31, 0);
    const disc = new THREE.CircleGeometry(R * 0.93, 32).rotateX(-Math.PI / 2).translate(0, 0.62, 0);
    // flag UVs: the disc shows the middle of the flag
    const uv = disc.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * 0.9, 0.5 + (uv.getY(i) - 0.5) * 0.9);
    const g = new THREE.BufferGeometry();
    const merged = [side.toNonIndexed(), disc.toNonIndexed()];
    const pos = [], nor = [], uvs = [];
    for (const m of merged) { pos.push(...m.attributes.position.array); nor.push(...m.attributes.normal.array); uvs.push(...m.attributes.uv.array); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const n0 = merged[0].attributes.position.count;
    g.addGroup(0, n0, 0); g.addGroup(n0, merged[1].attributes.position.count, 1);
    return g;
  }

  toothbrushGeometry(K) {
    // along +y: handle, neck, head with bristles at the end
    return K.merge([
      { geo: new K.RoundedBoxGeometry(0.42, 5.2, 0.32, 2, 0.12), color: 0x5bc0de, pos: [0, 2.6, 0] },
      { geo: new K.RoundedBoxGeometry(0.42, 1.1, 0.3, 2, 0.1), color: 0x5bc0de, pos: [0, 5.6, 0] },
      { geo: new THREE.BoxGeometry(0.5, 1.0, 0.45), color: 0xffffff, pos: [0, 5.9, 0.35] },
    ]);
  }

  buildKitchen(K) {
    const g = K.group;
    // the kitchen floor far below the table, a wall of cupboards behind
    const fc = K.TX.makeCanvas(256), f = fc.getContext('2d');
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { f.fillStyle = (x + y) % 2 ? '#e9e4da' : '#b8c7c2'; f.fillRect(x * 32, y * 32, 32, 32); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(fc, { repeat: [14, 9] }), roughness: 0.6 }));
    floor.position.set(80, -76, 0); floor.receiveShadow = true; g.add(floor);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(900, 300), K.std({ color: 0xf1e6cf, roughness: 0.95 }));
    wall.position.set(80, 40, -150); g.add(wall);
    const cup = K.std({ color: 0x9cc7a3, roughness: 0.5 });
    // the window over the sink, between the cupboards
    this.pane = paneWindow(g, { x: 66, y: 76, z: -149.6, w: 112, h: 72, sky: sunriseSky(3), depth: 3 });
    for (let k = 0; k < 7; k++) {
      if (k >= 2 && k <= 4) continue;
      const m = new THREE.Mesh(new K.RoundedBoxGeometry(58, 70, 4, 2, 1), cup);
      m.position.set(-120 + k * 62, 70, -146); m.castShadow = true; g.add(m);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), K.metal(0xd9c08a, 0.3));
      knob.position.set(-120 + k * 62 + 22, 45, -143); g.add(knob);
    }
    const counter = new THREE.Mesh(new THREE.BoxGeometry(900, 4, 60), K.std({ color: 0xe8e2d6, roughness: 0.4 }));
    counter.position.set(80, 14, -120); counter.receiveShadow = true; g.add(counter);
    const base = new THREE.Mesh(new THREE.BoxGeometry(900, 88, 58), cup);
    base.position.set(80, -30, -120); g.add(base);
    // the table: polished wood, glossy, legs down to the floor
    const T = K.TX.woodTextures({ size: 1024, planks: 3, base: 0xb07a4f, dark: 0x6e4a2f, light: 0xd7a878, seed: 77, ringFreq: 10, roughBase: 0.32, lacquer: 0.85, grainContrast: 0.9 });
    const top = new THREE.Mesh(new K.RoundedBoxGeometry(270, 4, 112, 3, 1.5), new THREE.MeshPhysicalMaterial({ ...T, normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.4 }));
    top.position.set(90, -2, 0); top.receiveShadow = true; top.castShadow = true; g.add(top);
    // polished till it shines: the caps, the egg cups and the breakfast things reflected in it
    this.ctx.R.addMirror(top, { y: 0, strength: 0.3, blur: 2.5 });
    for (const x of [-38, 218]) for (const z of [-48, 48]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(6, 72, 6), K.std({ color: 0x8a5a36, roughness: 0.4 })); leg.position.set(x, -40, z); g.add(leg); }
    // things on the table: a fruit bowl, mugs, salt and pepper
    const bowl = new THREE.Mesh(K.lathe([[0.01, 0], [8, 0.4], [14, 6], [15, 9], [14.4, 9.2], [13, 6.4], [7.5, 1.2], [0.01, 1]], 32), K.std({ color: 0xf4efe6, roughness: 0.3 }));
    bowl.position.set(210, 0, -40); bowl.castShadow = true; g.add(bowl);
    const fruit = [[0xe23b2e, 4.2, -3, 0], [0xf2c230, 4, 3, 2], [0x7bbf3a, 3.8, 0, -4], [0xef7d2c, 4.1, 5, -3]];
    for (const [c, r, dx, dz] of fruit) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), K.std({ color: c, roughness: 0.45 })); m.position.set(210 + dx, 6.5, -40 + dz); m.castShadow = true; g.add(m); }
    const mug = (x, z, col) => { const m = new THREE.Mesh(K.lathe([[0.01, 0], [4, 0], [4.2, 9], [3.7, 9], [3.6, 0.6], [0.01, 0.6]], 24), K.std({ color: col, roughness: 0.35 })); m.position.set(x, 0, z); m.castShadow = true; g.add(m); const h = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.55, 8, 16, Math.PI), K.std({ color: col, roughness: 0.35 })); h.rotation.z = -Math.PI / 2; h.position.set(x + 4, 4.5, z); g.add(h); };
    mug(-20, 40, 0xe23b2e); mug(-8, 46, 0x2f6fe0);
    // breakfast: a teapot in a knitted cosy, a toast rack, jam, the cereal box and the milk
    const cc = K.TX.makeCanvas(64, 64), c2 = cc.getContext('2d');
    for (let y = 0; y < 64; y += 8) { c2.fillStyle = ['#d9472b', '#f7f2e8', '#2fae5a', '#f7f2e8'][(y / 8) % 4]; c2.fillRect(0, y, 64, 8); }
    const cosy = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1), K.felt(0xffffff, { map: K.TX.toTexture(cc, { repeat: [1, 1] }) }));
    cosy.position.set(238, 0, 34); cosy.castShadow = true; g.add(cosy);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), K.felt(0xf2c230)); pom.position.set(238, 12.3, 34); pom.castShadow = true; g.add(pom);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 9, 10), K.std({ color: 0xf4efe6, roughness: 0.3 })); spout.position.set(230, 5, 34); spout.rotation.z = 0.9; g.add(spout);
    const toast = [];
    for (let k = 0; k < 4; k++) toast.push({ x: 26 + k * 3.4, y: 6, z: 46, sx: 1, sy: 1, sz: 1, rz: (k % 2 ? 0.06 : -0.06) });
    K.instances(new K.RoundedBoxGeometry(1.4, 11, 10, 2, 0.6), K.std({ color: 0xd9a066, roughness: 0.9 }), toast);
    const rack = new THREE.Mesh(new THREE.TorusGeometry(7, 0.3, 4, 16, Math.PI), K.metal(0xd0d4da, 0.3)); rack.position.set(31, 0, 46); g.add(rack);
    const jam = new THREE.Mesh(K.lathe([[0.01, 0], [3.4, 0], [3.6, 6.5], [3, 7.4], [0.01, 7.4]], 20), K.glass(0xc0262b, 0.75)); jam.position.set(52, 0, 44); jam.castShadow = true; g.add(jam);
    const jl = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 1.4, 20), K.std({ color: 0xf7f2e8, roughness: 0.9 })); jl.position.set(52, 8, 44); g.add(jl);
    const bc = K.TX.makeCanvas(128, 192), b2 = bc.getContext('2d');
    b2.fillStyle = '#f2c230'; b2.fillRect(0, 0, 128, 192); b2.fillStyle = '#d9472b'; b2.fillRect(0, 0, 128, 44);
    b2.fillStyle = '#fff'; b2.font = '34px "Lilita One", Impact, sans-serif'; b2.textAlign = 'center'; b2.fillText('CRUNCH', 64, 34);
    b2.fillStyle = '#c98a4b'; for (let k = 0; k < 12; k++) { b2.beginPath(); b2.arc(30 + (k % 4) * 22, 90 + Math.floor(k / 4) * 26, 9, 0, Math.PI * 2); b2.fill(); }
    const box = new THREE.Mesh(new THREE.BoxGeometry(14, 22, 5), [0, 1, 2, 3, 4, 5].map((k) => k === 4 ? K.std({ map: K.TX.toTexture(bc, { wrap: false }), roughness: 0.7 }) : K.std({ color: 0xf2c230, roughness: 0.7 })));
    box.position.set(-24, 11, -44); box.rotation.y = 0.25; box.castShadow = true; g.add(box);
    const milk = new THREE.Mesh(K.lathe([[0.01, 0], [3.4, 0], [3.6, 10], [2, 13], [1.8, 15], [0.01, 15]], 20), K.std({ color: 0xf7f7f2, roughness: 0.3 })); milk.position.set(-6, 0, -42); milk.castShadow = true; g.add(milk);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1, 14), K.std({ color: 0x2f6fe0 })); cap.position.set(-6, 15.4, -42); g.add(cap);
    for (const [x, col] of [[180, 0xffffff], [186, 0x3a3634]]) { const m = new THREE.Mesh(K.lathe([[0.01, 0], [1.8, 0], [2, 4], [1.4, 6.5], [0.01, 6.8]], 16), K.std({ color: col, roughness: 0.4 })); m.position.set(x, 0, 42); m.castShadow = true; g.add(m); }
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
    const hack = new THREE.Mesh(new K.RoundedBoxGeometry(2.4, 1.6, 5, 2, 0.4), K.paint(0xf08aa3, { roughness: 0.8 }));
    hack.position.set(REL_X - 11, 0.8, 0); hack.castShadow = true; g.add(hack);   // behind the thrower's back foot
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
    for (let k = 0; k < 5; k++) spots.push({ x: 166 + k * 9, y: 0, z: -34 + (k % 2) * 3, ry: -0.4, size: 9 + this.r() * 2 });
    for (let k = 0; k < 4; k++) spots.push({ x: 60 + k * 26, y: 0, z: -40 - (k % 2) * 4, ry: -0.15, size: 10 });
    for (let k = 0; k < 3; k++) spots.push({ x: 170 + k * 11, y: 0, z: 34 + (k % 2) * 3, ry: Math.PI + 0.4, size: 9 });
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
    for (const st of this.caps || []) st.mesh.visible = false;
    this.dots.visible = this.stopRing.visible = false;
    return { x: TEE, y: 0, z: 0, style: 'sugar', gear: 'none', yaw: 0.35, pitch: 0.22, width: 44 };
  }
}

