// The spectators: plush toys, rubber ducks, gingerbread people, snowmen, boiled eggs, tin robots, penguins, garden gnomes,
// ice lollies and nesting dolls. Modelled in Blender (_dev/models/crowd.py, garden.py, frost.py, dresser.py), instanced, so a whole crowd is a few draw calls. All of them take spots
// [{ x, y, z, ry, size }] (ry = 0 faces +z) and are moved with update(t, level): the more excited, the higher they hop.
import * as THREE from '../vendor/three.bundle.js';
import { roomModels } from './models.js';
import { rng, TAU } from './util.js';

class HopCrowd {
  constructor(parent, spots, seed) {
    this.spots = spots; this.parent = parent;
    this.models = roomModels(parent);
    const r = rng(seed);
    this.ph = spots.map(() => r() * TAU);
    this.sp = spots.map(() => 5 + r() * 3);
    this.r = rng(seed);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.meshes = [];   // [{ mesh, who: index of the spot for every instance }]
  }
  // one model for some of the spots (all of them if `who` is left out), each in its own colour
  // cast: a plain shape throws the shadow, see models.js
  add(path, who = null, color = null, { arms = false, cast = 'round' } = {}) {
    who ||= this.spots.map((_, i) => i);
    if (!who.length) return null;
    const mesh = this.models.many(path.includes('/') ? path : 'crowd/' + path, who.map((i) => ({ x: 0, y: 0, z: 0, color: color ? color(i) : null })), { cast });
    mesh.frustumCulled = false; for (const c of mesh.children) c.frustumCulled = false;
    mesh.userData.crowd = this;
    this.meshes.push({ mesh, who, arms });
    return mesh;
  }
  update(t, level = 0) {
    this.place ||= this.spots.map(() => new THREE.Matrix4());
    this.spots.forEach((sp, i) => {
      if (sp.hidden) { this.place[i].makeScale(0, 0, 0); return; }     // cleared away for the medal ceremony
      // floating ones just bob on the water; the rest hop as the excitement rises
      const hop = sp.float ? 0.25 * Math.sin(t * 2.1 + this.ph[i]) : Math.max(0, Math.sin(t * this.sp[i] + this.ph[i])) * level * level * sp.size * 0.35;
      const sway = Math.sin(t * 1.3 + this.ph[i]) * (0.05 + level * 0.12);
      this.q.setFromEuler(this.e.set(0, sp.ry || 0, sway, 'YXZ'));
      const k = sp.size / 10, squash = 1 + (hop > 0 ? 0.04 : -0.03) * level;
      this.place[i].compose(this.p.set(sp.x, (sp.y || 0) + hop, sp.z), this.q, this.s.set(k, k * squash, k));
    });
    for (const { mesh, who, arms } of this.meshes) {
      who.forEach((i, k) => {
        if (!arms) { mesh.setMatrixAt(k, this.place[i]); return; }
        // the arms of the plush toys: up in the air when it gets exciting
        const up = 0.25 + level * (1.8 + 0.6 * Math.sin(t * this.sp[i] * 1.6 + this.ph[i]));
        this.m4.makeRotationX(-up); this.m4.elements[13] = 5;
        mesh.setMatrixAt(k, this.m4.premultiply(this.place[i]));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

const ANIMALS = ['bear', 'bunny', 'cat', 'elephant', 'dino', 'bear', 'duckling', 'bunny'];
const FUR = {
  bear: [0xa87448, 0xd2a366, 0xeee4d4, 0x7a5238],
  bunny: [0xf3eee6, 0xdac6bc, 0xf2c4cf, 0xb7ada2],
  cat: [0xec9a4c, 0xa2a2a4, 0x5a5250, 0xf0e2c8],
  elephant: [0x9aa6b4, 0x8fb3d9, 0xc8a8d8],
  dino: [0x6dbb5a, 0x9a7ad0, 0x4fb3a6, 0xe6a23c],
  duckling: [0xf6cf3a, 0xf3eee6],
};
export function crowd(parent, spots, seed = 1) {
  const c = new HopCrowd(parent, spots, seed * 17 + 1), r = c.r;
  for (const sp of spots) sp.size ||= 9 + r() * 3;
  // neighbours are never the same animal in the same colour
  let before = null;
  const who = spots.map((sp) => { let k; do { k = sp.kind || pick(r, ANIMALS); } while (!sp.kind && k === before); before = k; return { k, fur: sp.color ?? pick(r, FUR[k]) }; });
  for (const kind of Object.keys(FUR)) {
    const list = spots.map((_, i) => i).filter((i) => who[i].k === kind), fur = (i) => who[i].fur;
    c.add(kind, list, fur);
  }
  const wings = spots.map((_, i) => i).filter((i) => who[i].k === 'duckling'), arms = spots.map((_, i) => i).filter((i) => who[i].k !== 'duckling');
  c.add('arms_fur', arms, (i) => who[i].fur, { arms: true, cast: false });
  c.add('arms_wing', wings, (i) => who[i].fur, { arms: true, cast: false });
  c.update(0, 0);
  return c;
}

// rubber ducks, yellow mostly
export function duckCrowd(parent, spots, seed = 3) {
  const c = new HopCrowd(parent, spots, seed), tints = [0xffd23a, 0xffd23a, 0xffd23a, 0xffc0d4, 0xffd23a, 0x9fd6ff, 0xffd23a, 0xa8e6a0];
  c.add('rubberduck', null, (i) => spots[i].color ?? pick(c.r, tints));
  c.update(0, 0);
  return c;
}

export function gingerCrowd(parent, spots, seed = 5) {
  const c = new HopCrowd(parent, spots, seed);
  c.add('ginger', null, () => pick(c.r, [0xc07a3c, 0xb26c32, 0xcc8a4a]), { cast: 'box' });
  c.update(0, 0);
  return c;
}

export function snowCrowd(parent, spots, seed = 9) {
  const c = new HopCrowd(parent, spots, seed);
  c.add('snowman');
  c.add('snowman_scarf', null, (i) => spots[i].color ?? pick(c.r, [0xd9472b, 0x2f6fe0, 0x2fae5a, 0xf2c230, 0x8a55c9, 0xef7d2c]), { cast: false });
  c.update(0, 0);
  return c;
}

// boiled eggs in egg cups; some wear knitted cosies
export function eggCrowd(parent, spots, seed = 11) {
  const c = new HopCrowd(parent, spots, seed), all = spots.map((_, i) => i);
  c.add('eggcup', null, () => pick(c.r, [0xffffff, 0xf2c230, 0x3f7fe4, 0xe0553a, 0x3cb868]));
  c.add('egg_face', null, (i) => [0xfaf4ea, 0xe6bf92, 0xf7f1e6][i % 3]);
  c.add('egg_cosy', all.filter(() => c.r() < 0.45), (i) => [0xd9472b, 0x8a55c9, 0x2f6fe0, 0xef7d2c][i % 4], { cast: false });
  c.update(0, 0);
  return c;
}

// tin robots; the lamp on top blinks
export function robotCrowd(parent, spots, seed = 13) {
  const c = new HopCrowd(parent, spots, seed), on = new THREE.Color(4.5, 0.75, 0.5), off = new THREE.Color(0.35, 0.05, 0.04);
  c.add('robot', null, () => pick(c.r, [0xe0523a, 0x3f7fe4, 0xf2c230, 0x3cb868, 0xc8ccd2, 0xef7d2c]), { cast: 'box' });
  const lamp = c.add('robot_lamp', null, () => 0xffffff, { cast: false }), base = c.update.bind(c);
  lamp.material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  c.update = (t, level) => {
    base(t, level);
    for (let i = 0; i < spots.length; i++) lamp.setColorAt(i, Math.sin(t * 3 + i * 1.7) > 0.2 ? on : off);
    lamp.instanceColor.needsUpdate = true;
  };
  c.update(0, 0);
  return c;
}

export function penguinCrowd(parent, spots, seed = 17) {
  const c = new HopCrowd(parent, spots, seed);
  c.add('penguin');
  c.add('penguin_hat', spots.map((_, i) => i).filter(() => c.r() < 0.5), (i) => [0xd9472b, 0x2f6fe0, 0xf2c230, 0x2fae5a, 0x8a55c9][i % 5], { cast: false });
  c.update(0, 0);
  return c;
}

// garden gnomes in felt hats (models: 'garden')
export function gnomeCrowd(parent, spots, seed = 19) {
  // a long row in pieces, so that those out of the picture are not drawn
  if (spots.length > 12) {
    const all = [], n = Math.ceil(spots.length / 8); for (let k = 0; k < n; k++) all.push(gnomeCrowd(parent, spots.slice(k * 8, k * 8 + 8), seed + k));
    for (const c of all) for (const { mesh } of c.meshes) for (const m of [mesh, ...mesh.children]) { m.computeBoundingSphere(); m.boundingSphere.radius += 8; m.frustumCulled = true; }
    return { spots, update: (t, level) => { for (const c of all) c.update(t, level); } };
  }
  const c = new HopCrowd(parent, spots, seed), coats = [0x2f6fe0, 0x2fae5a, 0xd9472b, 0x8a55c9, 0xef7d2c], hats = [0xd9472b, 0xd9472b, 0x2f6fe0, 0xf2c230, 0x2fae5a];
  c.add('garden/gnome', null, (i) => coats[i % 5]);
  c.add('garden/gnome_hat', null, (i) => hats[(i * 3 + 1) % 5], { cast: false });
  c.update(0, 0);
  return c;
}

// ice lollies (models: 'frost')
export function lollyCrowd(parent, spots, seed = 23) {
  const c = new HopCrowd(parent, spots, seed);
  c.add('frost/lolly', null, (i) => spots[i].color ?? [0xe8482f, 0xf2a81e, 0x4fb84a, 0xd9559a, 0x4a9be0, 0x8a55c9][i % 6], { cast: 'box' });
  c.update(0, 0);
  return c;
}

// nesting dolls (models: 'dresser')
export function dollCrowd(parent, spots, seed = 29) {
  const c = new HopCrowd(parent, spots, seed);
  c.add('dresser/doll', null, (i) => spots[i].color ?? [0xd9472b, 0x2f6fe0, 0x2fae5a, 0xf2a81e, 0x8a55c9][i % 5]);
  c.update(0, 0);
  return c;
}
