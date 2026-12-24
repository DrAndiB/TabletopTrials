// The bathroom on a summer morning: a claw-foot tub with four lanes roped off, bubbles along the sides and
// rubber ducks on the rim.
import * as THREE from '../../vendor/three.bundle.js';
import { duckCrowd } from '../crowds.js';
import { Figurine, REST } from '../figurine.js';
import { banner } from '../props.js';
import { Caustics, sunbeams, paneWindow, daySky } from '../venues.js';
import { Particles } from '../fx.js';
import { Play, closeRoom } from '../play.js';
import { rng, makeNoise2D, TAU } from '../util.js';

export const L = 150, W = 50;
const T = 5;          // the tub inside: length, width; wall thickness
export const RIM = 40, WY = 33, FLOOR = 8;      // rim top, water surface, tub floor
const LANE_W = W / 4;
const TURN_ZONE = [L - 17, L - 4];     // the green tiles before the far wall
const SUN = [-0.42, 0.78, -0.62];      // towards the sun: high, behind the tub, through the window
const WIN = { x: 58, y: 116, w: 66, h: 52 };   // the window in the back wall
export const STREAM = { ...REST, pitch: Math.PI / 2, head: -0.1, shL: Math.PI, shR: Math.PI, abL: -0.08, abR: -0.08, elL: 0, elR: 0, ankL: -0.9, ankR: -0.9 };
export const SET = { ...REST, y: -0.5, lean: 1.25, head: -0.45, hipL: 1.15, hipR: 1.15, kneeL: 0.7, kneeR: 0.7, shL: 0.35, shR: 0.35, abL: 0.05, abR: 0.05, elL: 0.1, elR: 0.1 };

export class TubStage extends Play {
  async build() {
    const { kit: K, R, competitors } = this.ctx;
    // a summer morning: low sun through the window behind the tub, cool light bouncing off the tiles
    R.setLighting({
      sunDir: SUN, sunColor: 0xffe2b4, sunIntensity: 2.7,
      hemiSky: 0xe4f6ff, hemiGround: 0xc8b49a, hemiIntensity: 0.72,
      envIntensity: 0.75, exposure: 1.0, background: 0xcfeaf2, shadowRadius: 4,
    });
    this.swimmers = [];
    this.noise = makeNoise2D(71);
    this.buildRoom(K);
    this.buildTub(K);
    this.buildCrowd(K, competitors);
    closeRoom(K, [{ x: 270, z: 60, ry: -Math.PI / 2, w: 420 }, { x: -120, z: 60, ry: Math.PI / 2, w: 420 }], { h: 200, color: 0xcdeee4 });
    this.particles = new Particles(K.group, 900);
    this.particles.setScale(R.renderer.domElement.height * 0.9);
    competitors.forEach((c, i) => {
      const fig = new Figurine({ paint: c.paint, seed: c.seed, number: c.number, hat: c.hat });
      fig.setGear('swim');
      K.group.add(fig.root);
      this.swimmers.push({ c, i, fig, z: -W / 2 + LANE_W * (i + 0.5), me: c.human });
    });
    this.me = this.swimmers.find((s) => s.me);
  }

  buildRoom(K) {
    const g = K.group;
    const ZW = -W / 2 - T - 2;   // the back wall
    // a black-and-white chequered floor
    const fc = K.TX.makeCanvas(256), f = fc.getContext('2d');
    f.fillStyle = '#b9b4aa'; f.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      f.fillStyle = (x + y) % 2 ? '#30353b' : '#f3efe6';
      f.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 500).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(fc, { repeat: [45, 25] }), roughness: 0.32 }));
    floor.position.set(L / 2, 0, 60); floor.receiveShadow = true; g.add(floor);
    // mint subway tiles, a band of deep teal ones, white above the band
    const subway = (base, grout, rows = 8) => {
      const c = K.TX.makeCanvas(256), t = c.getContext('2d');
      t.fillStyle = grout; t.fillRect(0, 0, 256, 256);
      const h = 256 / rows;
      for (let y = 0; y < rows; y++) for (let x = -1; x < 4; x++) {
        const v = 0.93 + 0.07 * this.noise.noise(x * 3.1 + y, y * 2.7);
        t.globalAlpha = v; t.fillStyle = base;
        t.fillRect(x * 64 + (y % 2) * 32 + 2, y * h + 2, 60, h - 4);
      }
      t.globalAlpha = 1;
      return c;
    };
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(900, 200), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(subway('#cdeee4', '#a6cfc3'), { repeat: [56, 6] }), roughness: 0.22 }));
    wall.position.set(L / 2, 100, ZW); wall.receiveShadow = true; g.add(wall);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(900, 8), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(subway('#2f8f83', '#1f6a61', 2), { repeat: [56, 1] }), roughness: 0.2 }));
    band.position.set(L / 2, RIM + 46, ZW + 0.1); g.add(band);
    // the window, the sun streaming in, a fern and a toy sailing boat on the sill
    this.pane = paneWindow(g, { x: WIN.x, y: WIN.y, z: ZW + 0.2, w: WIN.w, h: WIN.h, sky: daySky(5), depth: 3.2 });
    const pot = new THREE.Mesh(K.lathe([[0.01, 0], [3.2, 0], [4.2, 6], [4.6, 6.6], [0.01, 6.6]], 20), K.paint(0xd8724a));
    pot.position.set(WIN.x - WIN.w / 2 + 9, this.pane.sillY, ZW + 4); pot.castShadow = true; g.add(pot);
    const leaves = [];
    for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; leaves.push({ x: WIN.x - WIN.w / 2 + 9 + Math.cos(a) * 2.5, y: this.pane.sillY + 9, z: ZW + 4 + Math.sin(a) * 2.5, ry: -a, rz: 0.75 + (k % 3) * 0.2, s: 1, color: [0x4f9a4a, 0x6cb35a, 0x3d7f3f][k % 3] }); }
    K.instances(new THREE.SphereGeometry(1.4, 8, 6).scale(1, 5, 0.35).translate(0, 4, 0), K.std({ color: 0xffffff, roughness: 0.6 }), leaves, { colors: true });
    const boat = K.merge([
      { geo: new K.RoundedBoxGeometry(10, 2.6, 3.6, 2, 1), color: 0xe23b2e },
      { geo: new THREE.CylinderGeometry(0.25, 0.25, 9, 6), color: 0xd9b48a, pos: [0, 5.5, 0] },
      { geo: new THREE.ConeGeometry(3.4, 7, 3).scale(1, 1, 0.12), color: 0xf7f4ee, pos: [1.6, 6, 0] },
    ]);
    const b = new THREE.Mesh(boat, K.plastic(0xffffff, 0.35, { vertexColors: true }));
    b.position.set(WIN.x + WIN.w / 2 - 10, this.pane.sillY + 1.3, ZW + 4); b.rotation.y = 0.3; b.castShadow = true; g.add(b);
    this.beams = sunbeams(g, { from: [WIN.x, WIN.y, ZW + 2], dir: SUN.map((v) => -v), length: 170, width: 15, n: 3, spread: 17, opacity: 0.16 });
    // a striped towel on a rail by the far end, a shelf over the tub with a mirror above
    const shelf = new THREE.Mesh(new K.RoundedBoxGeometry(L + 40, 2, 12, 2, 0.6), K.std({ color: 0xf7f4ee, roughness: 0.4 }));
    shelf.position.set(L / 2, RIM + 30, -W / 2 - T + 4); shelf.castShadow = true; shelf.receiveShadow = true; g.add(shelf);
    this.shelfY = RIM + 31;
    const tc = K.TX.makeCanvas(64, 128), t2 = tc.getContext('2d');
    for (let y = 0; y < 128; y += 16) { t2.fillStyle = (y / 16) % 2 ? '#fff6ea' : '#ef6f6c'; t2.fillRect(0, y, 64, 16); }
    t2.fillStyle = '#f7c948'; t2.fillRect(0, 60, 64, 6);
    const towel = new THREE.Mesh(new K.RoundedBoxGeometry(26, 48, 2.5, 2, 1), K.felt(0xffffff, { map: K.TX.toTexture(tc, { wrap: false }) }));
    towel.position.set(L + 46, 46, -W / 2 - T + 1); towel.castShadow = true; g.add(towel);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 34, 10).rotateZ(Math.PI / 2), K.metal(0xd4aa5a, 0.25));
    rail.position.set(L + 46, 70, -W / 2 - T + 2); g.add(rail);
    // a round mirror with a brass rim over the shelf
    const mc = K.TX.makeCanvas(128), m2 = mc.getContext('2d');
    const mg = m2.createLinearGradient(0, 0, 128, 128);
    mg.addColorStop(0, '#f4fbfd'); mg.addColorStop(0.5, '#bfdbe4'); mg.addColorStop(1, '#e6f2f4');
    m2.fillStyle = mg; m2.fillRect(0, 0, 128, 128);
    m2.strokeStyle = 'rgba(255,255,255,0.8)'; m2.lineWidth = 7; for (const o of [30, 52]) { m2.beginPath(); m2.moveTo(o, 128); m2.lineTo(o + 70, 0); m2.stroke(); }
    const mirror = new THREE.Mesh(new THREE.CircleGeometry(16, 40), K.phys({ map: K.TX.toTexture(mc, { wrap: false }), metalness: 0.2, roughness: 0.08, clearcoat: 1 }));
    mirror.position.set(118, RIM + 58, ZW + 0.4); g.add(mirror);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(16.4, 1, 10, 48), K.metal(0xd4aa5a, 0.25));
    rim.position.copy(mirror.position); rim.position.z += 0.6; rim.castShadow = true; g.add(rim);
  }

  buildTub(K) {
    const g = K.group;
    const enamel = K.phys({ color: 0xf8f6f1, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.22 });
    const box = (w, h, d, x, y, z, m = enamel, rad = 2) => { const o = new THREE.Mesh(new K.RoundedBoxGeometry(w, h, d, 3, rad), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    const H = RIM - 4;
    box(L + 2 * T, H, T, L / 2, 4 + H / 2, -W / 2 - T / 2);
    box(L + 2 * T, H, T, L / 2, 4 + H / 2, W / 2 + T / 2);
    box(T, H, W + 0.2, -T / 2, 4 + H / 2, 0);
    box(T, H, W + 0.2, L + T / 2, 4 + H / 2, 0);
    // below the waterline the inside is pool blue
    const pool = K.std({ color: 0x4fb4de, roughness: 0.6 });
    box(L + 1, FLOOR - 4, W + 1, L / 2, (FLOOR + 4) / 2, 0, pool, 1);
    for (const [w, x, z, ry] of [[L, L / 2, -W / 2 + 0.1, 0], [L, L / 2, W / 2 - 0.1, Math.PI], [W, 0.1, 0, Math.PI / 2], [W, L - 0.1, 0, -Math.PI / 2]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, WY - FLOOR + 0.4), pool); m.position.set(x, (WY + FLOOR) / 2, z); m.rotation.y = ry; m.receiveShadow = true; g.add(m);
    }
    // brass claw feet
    const brass = K.metal(0xd4aa5a, 0.28);
    for (const x of [-T + 7, L + T - 7]) for (const z of [-W / 2 - 1, W / 2 + 1]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(3.6, 18, 12), brass); f.position.set(x, 3.4, z); f.scale.set(1, 1.1, 1); f.castShadow = true; g.add(f);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3, 4, 14), brass); leg.position.set(x, 6.5, z); g.add(leg);
    }
    // painted outside: retro coral pink with a gold pinstripe under the white rim
    const paint = K.paint(0xf29a92, { clearcoat: 0.8 }), gold = K.metal(0xd8b25e, 0.25);
    const panel = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; g.add(m); return m; };
    const PH = H - 7, PY = 5 + PH / 2;
    panel(L + 2 * T - 4, PH, L / 2, PY, W / 2 + T + 0.06, 0);
    panel(L + 2 * T - 4, PH, L / 2, PY, -W / 2 - T - 0.06, Math.PI);
    panel(W + 2 * T - 4, PH, -T - 0.06, PY, 0, -Math.PI / 2);
    panel(W + 2 * T - 4, PH, L + T + 0.06, PY, 0, Math.PI / 2);
    for (const z of [W / 2 + T + 0.2, -W / 2 - T - 0.2]) { const st = new THREE.Mesh(new THREE.BoxGeometry(L + 2 * T - 4, 0.7, 0.3), gold); st.position.set(L / 2, PY + PH / 2 - 1.6, z); g.add(st); }
    K.contact(L / 2, 0, L / 2 + 14, W / 2 + 10, 0.4);
    // the tub floor under the water: lane lines in blue tape, T-ends at the walls, green tiles before the far end
    const Y = FLOOR + 0.05;
    const tapeM = new THREE.MeshStandardMaterial({ color: 0x2f4f7a, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
    for (let k = 0; k < 4; k++) {
      const z = -W / 2 + LANE_W * (k + 0.5);
      const ln = new THREE.Mesh(new THREE.PlaneGeometry(L - 16, 1.2).rotateX(-Math.PI / 2), tapeM); ln.position.set(L / 2, Y, z); g.add(ln);
      for (const x of [8, L - 8]) { const te = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 5).rotateX(-Math.PI / 2), tapeM); te.position.set(x, Y, z); g.add(te); }
    }
    const zc = K.TX.makeCanvas(128, 64), z2 = zc.getContext('2d');
    z2.fillStyle = '#7fd08f'; z2.fillRect(0, 0, 128, 64);
    z2.fillStyle = '#4fae66'; for (let x = 0; x < 128; x += 16) for (let y = 0; y < 64; y += 16) if (((x + y) / 16) % 2) z2.fillRect(x + 1, y + 1, 14, 14);
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(TURN_ZONE[1] - TURN_ZONE[0], W - 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(zc, { repeat: [2, 6] }), roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1 }));
    zone.position.set((TURN_ZONE[0] + TURN_ZONE[1]) / 2, Y, 0); g.add(zone);
    // the water: a glossy, rippling sheet
    const nf = K.TX.noiseField(256, { seed: 23, period: 32, oct: 3 });
    this.waterNormal = K.TX.toTexture(K.TX.normalFromHeight(nf, 256, 256, 1.6), { srgb: false, repeat: [5, 2] });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(L, W, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x1b8fd2, roughness: 0.3, metalness: 0, specularIntensity: 0.3, envMapIntensity: 0.25, transparent: true, opacity: 0.16, normalMap: this.waterNormal, normalScale: new THREE.Vector2(0.35, 0.35), depthWrite: false }));
    this.water.position.set(L / 2, WY, 0); this.water.renderOrder = 2; g.add(this.water);
    // the ducks on the rim and the swimmers reflected on the surface
    this.ctx.R.addMirror(this.water, { y: WY, strength: 0.22, blur: 2.5, alpha: 0.7 });
    const tint = new THREE.Mesh(new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1286d6, transparent: true, opacity: 0.2, depthWrite: false }));
    tint.position.set(L / 2, WY - 0.1, 0); tint.renderOrder = 1; g.add(tint);
    // sunlight rippling over the bottom of the tub
    this.caustics = new Caustics(g, { x: L / 2, z: 0, w: L - 1, d: W - 1, y: FLOOR + 0.12, opacity: 0.5, scale: 22 });
    // bubble-bath foam along the long sides, heaped up in the corners
    this.foam = [];
    const fr = rng(31);
    for (const side of [-1, 1]) {
      for (let x = 2; x < L - 2; x += 0.9 + fr() * 1.6) {
        const corner = x < 14 || x > L - 14;
        const n = corner ? 3 : fr() < 0.55 ? 1 : 2;
        for (let k = 0; k < n; k++) {
          const rr = (corner ? 0.9 : 0.45) + fr() * (corner ? 1.1 : 0.7);
          this.foam.push({ x: x + (fr() - 0.5) * 1.5, y: WY + rr * 0.25 + k * 0.5, z: side * (W / 2 - rr * 0.7 - fr() * (corner ? 3 : 1.2)), r: rr, ph: fr() * TAU });
        }
      }
    }
    this.foamMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.3, iridescence: 0.7, iridescenceIOR: 1.3, transparent: true, opacity: 0.82 }), this.foam.length);
    this.foamMesh.receiveShadow = true;
    g.add(this.foamMesh);
    this.m4 = new THREE.Matrix4(); this.fq = new THREE.Quaternion(); this.fv = new THREE.Vector3(); this.fs = new THREE.Vector3();
    this.updateFoam(0);
    // lane ropes: beads on a string, floating
    const beads = [], cols = [0xe23b2e, 0xf6f2ea, 0x2f6fe0];
    for (let k = 1; k < 4; k++) {
      const z = -W / 2 + LANE_W * k;
      for (let x = 2; x < L; x += 5.2) beads.push({ x, y: WY + 0.2, z, s: 1, color: x < 12 || x > L - 12 ? cols[0] : cols[1 + (Math.floor(x / 10) % 2)] });
    }
    this.ropes = K.instances(new THREE.SphereGeometry(0.72, 10, 8), K.plastic(0xffffff, 0.3), beads, { colors: true });
    // bunting across the tub before the turn, strung between two toothbrushes
    const flags = [];
    const fc = [0xe23b2e, 0xf2c230, 0x2f6fe0, 0x2fae5a];
    for (let z = -W / 2 - 2, k = 0; z <= W / 2 + 2; z += 3.2, k++) flags.push({ x: TURN_ZONE[0], y: RIM + 7 - 0.7 * Math.cos((z / (W / 2)) * 1.2), z, s: 1, color: fc[k % 4] });
    const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -1.2), new THREE.Vector3(0, 0, 1.2), new THREE.Vector3(0, -2.6, 0)]);
    tri.computeVertexNormals();
    K.instances(tri, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 }), flags, { colors: true });
    for (const z of [-W / 2 - T / 2, W / 2 + T / 2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 9, 8), K.plastic(0x5bc0de)); p.position.set(TURN_ZONE[0], RIM + 4.5, z); p.castShadow = true; g.add(p); }
    // starting blocks: soap bars on the near rim
    const soapCols = [0xf2c4cf, 0xbfe6c7, 0xfff1a8, 0xc8d8f8];
    this.blockY = RIM + 2.2;
    for (let k = 0; k < 4; k++) {
      const z = -W / 2 + LANE_W * (k + 0.5);
      const s = new THREE.Mesh(new K.RoundedBoxGeometry(6.5, 2.2, 5, 3, 0.9), K.phys({ color: soapCols[k], roughness: 0.35, clearcoat: 0.6 }));
      s.position.set(-2.2, RIM + 1.1, z); s.castShadow = true; g.add(s);
    }
    // bottles, a cup of toothbrushes and rubber ducks along the back rim
    const bottle = (x, col, h) => { const m = new THREE.Mesh(K.lathe([[0.01, 0], [3, 0], [3.2, h * 0.75], [1.4, h], [1.2, h + 2], [0.01, h + 2]], 24), K.plastic(col, 0.25)); m.position.set(x, this.shelfY, -W / 2 - T + 4); m.castShadow = true; g.add(m); };
    bottle(10, 0x7bc6b0, 12); bottle(18, 0xf08aa3, 10); bottle(140, 0xffc93c, 13); bottle(148, 0x8a55c9, 9);
  }

  updateFoam(t) {
    const { m4, fq, fv, fs } = this;
    this.foam.forEach((b, i) => {
      const k = 1 + 0.06 * Math.sin(t * 1.7 + b.ph);
      fv.set(b.x, b.y + 0.15 * Math.sin(t * 1.1 + b.ph), b.z); fs.set(b.r * k, b.r * k * 0.92, b.r * k);
      m4.compose(fv, fq, fs); this.foamMesh.setMatrixAt(i, m4);
    });
    this.foamMesh.instanceMatrix.needsUpdate = true;
  }

  buildCrowd(K, competitors) {
    // a row of ducks along the back rim of the tub, facing the water, and a few more on the far end
    const spots = [];
    for (let x = 12; x < L - 6; x += 10.5 + this.r() * 2) {
      if (Math.abs(x - TURN_ZONE[0]) < 5) continue;   // leave room for the bunting pole
      spots.push({ x, y: RIM, z: -W / 2 - T / 2 - 0.4, ry: (this.r() - 0.5) * 0.5, size: 6 + this.r() * 1.4 });
    }
    for (const z of [-19]) spots.push({ x: L + T / 2, y: RIM, z, ry: -Math.PI / 2 + (this.r() - 0.5) * 0.4, size: 7.5 });
    // and a few bobbing in the bubbles along the back wall, out of the swimmers' way
    for (let x = 22; x < L - 20; x += 24 + this.r() * 10) spots.push({ x, y: WY - 1.2, z: -W / 2 + 2.6, ry: (this.r() - 0.5) * 1.2, size: 4.6 + this.r(), float: true });
    for (let k = 0; k < 4; k++) spots.push({ x: L + T + 22 + (k % 2) * 10, y: 0, z: -20 + k * 14, ry: -1.4, size: 12 });
    // the crowd: rubber ducks, mostly yellow, the odd pink, blue or green one
    this.crowd = duckCrowd(K.group, spots, 59);
    [[-T - 12, 34], [L + T + 14, 38]].forEach(([x, z], k) => {
      const b = banner(competitors[k % competitors.length].code, 16, { seed: 90 + k });
      b.position.set(x, 0, z); b.rotation.y = k ? -0.8 : 0.8;
      K.group.add(b);
    });
  }

  splash(x, z, n) {
    this.particles.emit(x, WY + 0.4, z, { vx: 0, spread: 5, up: 7, color: 0xffffff, size: 0.8, life: 0.55, alpha: 0.7, grav: 22, n });
  }

  // everything in the bathroom that moves by itself
  ambient(dt, tt) {
    this.particles.update(dt);
    this.waterNormal.offset.x = (tt * 0.013) % 1; this.waterNormal.offset.y = (tt * 0.007) % 1;
    this.caustics.update(tt);
    this.beams.update(tt);
    this.updateFoam(tt);
    this.crowd.update(tt, this.excite);
  }

  dispose() { for (const s of this.swimmers) s.fig.dispose(); }

  // the medallists on an inflatable raft, floating in the middle of the tub
  ceremonySpot() {
    if (this.ropes) this.ropes.visible = false;
    return { x: L / 2, y: WY - 1.2, z: 0, style: 'float', gear: 'swim', bob: true, yaw: 0.35, pitch: 0.24, width: 50 };
  }
}

