// Painted wooden figurines: a peg-doll body with jointed arms and legs, painted in a team's colours.
// Units are cm; a figurine stands about 8.3 tall and faces +z (its left side is +x).
// A pose is a flat object of numbers (see REST) so poses can be blended; events build poses with the
// helpers in POSES and apply them with fig.setPose(pose).
import * as THREE from '../vendor/three.bundle.js';
import { model, ModelMaterial } from './models.js';
import { rng, clamp, lerp } from './util.js';
import { makeCanvas, toTexture } from './textures.js';

const TAU = Math.PI * 2;

// ---------- proportions ----------
const HIP_Y = 3.75;          // pelvis pivot above the soles when standing straight
const HIP_X = 0.5, HIP_DROP = 0.35;
const THIGH = 1.55, SHIN = 1.45, SOLE = 0.38;
const SH_X = 1.03, SH_Y = 1.72; // shoulder joints, relative to the spine pivot
const UPPER = 1.2;
const HEAD_R = 1.25, NECK = 2.22;

export const SKIN_TONES = ['#f4d4b6', '#e9bd96', '#d09a6c', '#a7714b', '#7a5236', '#5a3b27'];
export const HAIR_COLORS = ['#2a1d15', '#4a3020', '#7a4b28', '#b07d45', '#d7b06c', '#1a1716', '#8e3b1f'];
const HAIR_STYLES = ['short', 'pony', 'buns', 'bob', 'curly', 'quiff'];

// a neutral standing pose; every pose has exactly these keys
export const REST = {
  y: 0, pitch: 0, lean: 0, roll: 0, twist: 0, head: 0, headTurn: 0, vee: 0,
  shL: 0, shR: 0, abL: 0.08, abR: 0.08, elL: 0.15, elR: 0.15,
  hipL: 0, hipR: 0, spL: 0.02, spR: 0.02, kneeL: 0, kneeR: 0, ankL: 0, ankR: 0,
};

// ---------- parts ----------
// The parts are modelled in Blender (_dev/models/figurine.py), each around the joint that moves it. What a figurine
// wears depends on the event: [torso, upper arm, forearm, thigh, shin, foot, on the head, extras]
const OUTFITS = {
  none: ['torso_tee', 'upper_tee', 'fore_bare', 'thigh_shorts', 'shin_sock', 'foot_shoe', null],
  sprint: ['torso_tee', 'upper_tee', 'fore_band', 'thigh_shorts', 'shin_sock', 'foot_shoe', 'sweatband'],
  swim: ['torso_suit', 'upper_naked', 'fore_bare', 'thigh_swim', 'shin_bare', 'foot_bare', 'swimcap'],
  helmet: ['torso_jacket', 'upper_jacket', 'fore_jacket', 'thigh_trousers', 'shin_trousers', 'foot_boot', 'helmet'],
  ski: ['torso_jacket', 'upper_jacket', 'fore_jacket', 'thigh_trousers', 'shin_trousers', 'foot_boot', 'helmet'],
  figure: ['torso_tee', 'upper_tee', 'fore_band', 'thigh_race', 'shin_race', 'foot_skate', null],      // and a tulle skirt, see tulle()
  skate: ['torso_race', 'upper_race', 'fore_race', 'thigh_race', 'shin_race', 'foot_skate', 'hood'],
};
const COVERED = { swimcap: 1, helmet: 1, hood: 1 };      // no hair to be seen under these
const FLAT_UNDER = { bobble: 1, chef: 1, cowboy: 1, top: 1, propeller: 1, viking: 1, crown: 1, party: 1, wreath: 1, pirate: 1, wizard: 1, teapot: 1 };   // big hair would stick out of these
const WOODEN = 43, WOOL = 46;                            // surfaces, see models.js

let faceGeo = null;
const faces = {};
function face(kind) {
  faceGeo ||= new THREE.SphereGeometry(HEAD_R * 1.006, 24, 18, Math.PI / 2 - 0.95, 1.9, 0.72, 1.6);
  faces[kind] ||= new THREE.MeshPhysicalMaterial({ map: faceTexture(kind), transparent: true, alphaTest: 0.02, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 });
  return faces[kind];
}

// one material for every figurine: colour and surface come from the vertices (one draw call per figurine)
let bodyMat = null;
function bodyMaterial() {
  if (!bodyMat) { bodyMat = new ModelMaterial({ codes: [20, 33, 35, WOODEN, WOOL] }); bodyMat.userData.keep = true; }
  return bodyMat;
}

// ---------- faces ----------
const faceTex = {};
function faceTexture(kind) {
  if (faceTex[kind]) return faceTex[kind];
  const S = 512, c = makeCanvas(S), g = c.getContext('2d');
  // the decal spans 1.9 rad across and 1.6 rad down; keep features inside the middle
  const ex = 0.158 * S, ey = 0.43 * S, M = S / 2;
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const sx of [-1, 1]) {
    const x = M + sx * 0.285 * S, y = 0.575 * S, gr = g.createRadialGradient(x, y, 0, x, y, 50);
    gr.addColorStop(0, 'rgba(236,96,96,0.62)'); gr.addColorStop(0.55, 'rgba(236,96,96,0.34)'); gr.addColorStop(1, 'rgba(236,96,96,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  const eye = (x, sx, { w = 23, h = 32, lid = 0, look = 0 } = {}) => {
    g.fillStyle = '#fffdf8'; g.beginPath(); g.ellipse(x, ey, w + 9, h + 8, 0, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.ellipse(x, ey, w + 9, h + 8, 0, 0, TAU); g.clip();
    g.fillStyle = '#1b1411'; g.beginPath(); g.ellipse(x - sx * 3, ey + 2 + look, w, h, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(120,72,40,0.85)'; g.beginPath(); g.ellipse(x - sx * 3, ey + 12 + look, w * 0.72, h * 0.5, 0, 0, TAU); g.fill();
    g.fillStyle = '#120c0a'; g.beginPath(); g.ellipse(x - sx * 3, ey + 4 + look, w * 0.5, h * 0.52, 0, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 7, ey - 11 + look, 8.5, 0, TAU); g.fill();
    g.beginPath(); g.arc(x - 8, ey + 13 + look, 4, 0, TAU); g.fill();
    if (lid) { g.fillStyle = '#2b1d16'; g.fillRect(x - 40, ey - 60, 80, 60 - h + lid); }
    g.restore();
    g.strokeStyle = '#2b1d16'; g.lineWidth = 7;
    g.beginPath(); g.ellipse(x, ey, w + 9, h + 8, 0, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
  };
  const brow = (sx, y0, y1, bend = 0) => { g.strokeStyle = '#2b1d16'; g.lineWidth = 12; g.beginPath(); g.moveTo(M + sx * (ex - 28), y0); g.quadraticCurveTo(M + sx * ex, (y0 + y1) / 2 - bend, M + sx * (ex + 32), y1); g.stroke(); };
  const mouth = (path, open) => { g.beginPath(); path(); if (open) { g.closePath(); g.fillStyle = '#6a1d1a'; g.fill(); } g.strokeStyle = '#5a1f1a'; g.lineWidth = 10; g.stroke(); };
  if (kind === 'wow') {
    for (const s of [-1, 1]) { eye(M + s * ex, s, { w: 25, h: 37 }); brow(s, ey - 74, ey - 66, 16); }
    mouth(() => g.ellipse(M, 0.675 * S, 24, 30, 0, 0, TAU), true);
    g.fillStyle = '#e8746c'; g.beginPath(); g.ellipse(M, 0.71 * S, 15, 10, 0, 0, TAU); g.fill();
  } else if (kind === 'focus') {
    for (const s of [-1, 1]) { eye(M + s * ex, s, { h: 30, lid: 10 }); brow(s, ey - 40, ey - 62, 2); }
    mouth(() => { g.moveTo(M - 30, 0.66 * S); g.quadraticCurveTo(M, 0.678 * S, M + 30, 0.655 * S); });
  } else if (kind === 'sad') {
    for (const s of [-1, 1]) { eye(M + s * ex, s, { h: 29, look: 5 }); brow(s, ey - 66, ey - 48, 4); }
    mouth(() => g.arc(M, 0.73 * S, 34, Math.PI * 1.18, Math.PI * 1.82));
  } else {
    for (const s of [-1, 1]) { eye(M + s * ex, s); brow(s, ey - 58, ey - 54, 14); }
    mouth(() => { g.moveTo(M - 46, 0.625 * S); g.quadraticCurveTo(M, 0.645 * S, M + 46, 0.625 * S); g.quadraticCurveTo(M + 34, 0.72 * S, M, 0.722 * S); g.quadraticCurveTo(M - 34, 0.72 * S, M - 46, 0.625 * S); }, true);
    g.fillStyle = '#fffdf8'; g.beginPath(); g.moveTo(M - 38, 0.634 * S); g.quadraticCurveTo(M, 0.65 * S, M + 38, 0.634 * S); g.quadraticCurveTo(M + 32, 0.662 * S, M, 0.668 * S); g.quadraticCurveTo(M - 32, 0.662 * S, M - 38, 0.634 * S); g.fill();
    g.fillStyle = '#e8746c'; g.beginPath(); g.ellipse(M, 0.706 * S, 18, 7, 0, 0, TAU); g.fill();
  }
  faceTex[kind] = toTexture(c, { wrap: false });
  faceTex[kind].userData.shared = true;
  return faceTex[kind];
}

// ---------- the number on chest and back ----------
function bibTexture(number, border) {
  const c = makeCanvas(256, 208), g = c.getContext('2d');
  g.fillStyle = '#fbf7ee'; g.beginPath(); g.roundRect(6, 6, 244, 196, 26); g.fill();
  g.save(); g.clip(); g.fillStyle = border; g.fillRect(0, 0, 256, 40); g.fillRect(0, 186, 256, 30); g.restore();
  g.strokeStyle = 'rgba(40,30,25,0.35)'; g.lineWidth = 3; g.setLineDash([9, 7]); g.beginPath(); g.roundRect(14, 14, 228, 180, 20); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#c9ccd2'; for (const [x, y] of [[26, 26], [230, 26], [26, 184], [230, 184]]) { g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }   // safety pins
  g.fillStyle = '#1f1a17'; g.font = '132px "Lilita One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(number), 128, 118);
  return toTexture(c, { wrap: false });
}
// two sheets of paper lying on the chest and the back of a torso
const bibs = {};
function bibGeometry(torso) {
  if (bibs[torso]) return bibs[torso];
  const nx = 9, ny = 6, W = 1.16, H = 0.94, mesh = new THREE.Mesh(model('figurine/' + torso), new THREE.MeshBasicMaterial()), ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3();
  const pos = [], uv = [], idx = [];
  for (const side of [1, -1]) {
    const cy = side > 0 ? 1.0 : 1.12, base = pos.length / 3;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = i / (nx - 1), v = j / (ny - 1), x = side * (u - 0.5) * W, y = cy + (v - 0.5) * H;
      ray.set(o.set(x, y, side * 3), d.set(0, 0, -side));
      const hit = ray.intersectObject(mesh)[0];
      pos.push(x, y, (hit ? hit.point.z : side * 0.6) + side * 0.022); uv.push(u, v);
    }
    // paper does not follow every fold: smooth it, but never below the cloth
    for (let pass = 0; pass < 3; pass++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx - 1; i++) {
      const k = (base + j * nx + i) * 3 + 2, m = (pos[k - 3] + pos[k + 3]) / 2;
      if (m * side > pos[k] * side) pos[k] = m;
    }
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = base + j * nx + i; idx.push(a, a + 1, a + nx + 1, a, a + nx + 1, a + nx); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return (bibs[torso] = g);
}

// bones, in the order of the skin indices
const BONES = ['hips', 'spine', 'head', 'skull', 'shL', 'elL', 'shR', 'elR', 'hipL', 'kneeL', 'ankL', 'hipR', 'kneeR', 'ankR', 'tail'];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

// ---------- the figurine ----------
// a skirt of three layers of tulle that stand out in waves
function tulle(color) {
  const P = [], I = [], n = 60;
  for (let l = 0; l < 3; l++) for (let j = 0; j < 4; j++) for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU, u = j / 3, r = 1.02 + u * (2.15 - l * 0.16), w = Math.sin(a * (11 + l * 2) + l) * 0.24 * u;
    P.push(Math.sin(a) * r, 0.42 - l * 0.16 - u * u * (0.34 + l * 0.34) + w, Math.cos(a) * r);
    if (i && j) { const k = (l * 4 + j) * (n + 1) + i; I.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35), roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.86 }));
  m.castShadow = true; m.receiveShadow = true; return m;
}

export class Figurine {
  // paint: {shirt, shorts, trim} colours; seed picks skin tone, hair and style (or pass skin/hair/style)
  constructor({ paint = { shirt: '#e23b2e', shorts: '#1f1a17', trim: '#ffffff' }, seed = 1, number = null, skin, hair, style, hat = 'none' } = {}) {
    const r = rng(seed * 7919 + 13);
    this.skinColor = skin || r.pick(SKIN_TONES);
    this.hairColor = hair || r.pick(HAIR_COLORS);
    this.style = style || r.pick(HAIR_STYLES);
    this.paint = paint;
    this.hat = hat || 'none';
    this.number = number;

    this.root = new THREE.Group();   // placed by the event (feet reference, facing)
    this.root.userData.fig = true;
    this.body = new THREE.Group();   // grounding offset and whole-body pitch
    this.root.add(this.body);
    // skeleton
    const bones = this.bones = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; return b; });
    const at = (name, parent, x, y, z) => { bones[B[name]].position.set(x, y, z); (parent ? bones[B[parent]] : this.body).add(bones[B[name]]); };
    at('hips', null, 0, HIP_Y, 0);
    at('spine', 'hips', 0, 0.1, 0);
    at('head', 'spine', 0, NECK + 0.1, 0);
    at('skull', 'head', 0, HEAD_R * 0.92, 0);
    at('shL', 'spine', SH_X, SH_Y, 0); at('elL', 'shL', 0, -UPPER, 0);
    at('shR', 'spine', -SH_X, SH_Y, 0); at('elR', 'shR', 0, -UPPER, 0);
    at('hipL', 'hips', HIP_X, -HIP_DROP, 0); at('kneeL', 'hipL', 0, -THIGH, 0); at('ankL', 'kneeL', 0, -SHIN, 0);
    at('hipR', 'hips', -HIP_X, -HIP_DROP, 0); at('kneeR', 'hipR', 0, -THIGH, 0); at('ankR', 'kneeR', 0, -SHIN, 0);
    at('tail', 'skull', 0, 0.40, -1.36);
    this.root.updateMatrixWorld(true);
    this.bind = bones.map((b) => b.matrixWorld.clone());
    this.skeleton = new THREE.Skeleton(bones);
    this.hips = bones[B.hips]; this.spine = bones[B.spine]; this.head = bones[B.head]; this.skull = bones[B.skull]; this.tail = bones[B.tail];
    this.arms = [{ sh: bones[B.shL], el: bones[B.elL] }, { sh: bones[B.shR], el: bones[B.elR] }];
    this.legs = [{ hip: bones[B.hipL], knee: bones[B.kneeL], ank: bones[B.ankL] }, { hip: bones[B.hipR], knee: bones[B.kneeR], ank: bones[B.ankR] }];

    this.expression = 'happy';
    const look = face('happy');
    this.face = new THREE.Mesh(faceGeo, look);
    this.skull.add(this.face);
    this.bib = null;
    this.gear = null;
    this.mesh = null;
    this.setGear('none');
    this.pose = { ...REST };
    this.ground = true;
    this.setPose(REST);
  }

  // what it is made of: [model, bone, offset]
  parts() {
    const [torso, upper, fore, thigh, shin, foot, top] = OUTFITS[this.gear] || OUTFITS.none;
    const list = [['pelvis', 'hips'], [torso, 'spine'], ['head', 'skull']];
    if (this.gear === 'none' || this.gear === 'sprint') list.push(['cord', 'hips']);
    for (const s of ['L', 'R']) list.push([upper + s, 'sh' + s], [fore + s, 'el' + s], [thigh + s, 'hip' + s], [shin + s, 'knee' + s], [foot, 'ank' + s]);
    if (this.gear === 'ski') list.push(['ski', 'ankL'], ['ski', 'ankR']);
    if (top) list.push([top, 'skull']);
    if (!COVERED[top]) {
      list.push([FLAT_UNDER[this.hat] && ['quiff', 'curly'].includes(this.style) ? 'short' : this.style, 'skull']);
      if (this.style === 'pony') list.push(['tail', 'tail']);
      if (this.style === 'buns') list.push(['bunL', 'skull', [0.98, 0.95, -0.25]], ['bunR', 'skull', [-0.98, 0.95, -0.25]]);
    }
    if (this.hat !== 'none') list.push(['hats/hat_' + this.hat, 'skull', [0, COVERED[top] && top !== 'swimcap' ? 0.14 : 0, 0]]);
    return list;
  }

  // (re)build the skinned body for the current gear
  buildMesh() {
    if (this.mesh) { this.body.remove(this.mesh); this.mesh.geometry.dispose(); }
    const list = this.parts().map(([name, bone, off]) => ({ geo: model(name.includes('/') ? name : 'figurine/' + name), bone: B[bone], off }));
    let n = 0, t = 0;
    for (const p of list) { n += p.geo.attributes.position.count; t += p.geo.index.count; }
    const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), M = new Uint8Array(n * 4), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), I = new (n > 65535 ? Uint32Array : Uint16Array)(t);
    // the paints of the file (codes from 200) turn into this figurine's colours: [red, green, blue as factors, surface]
    const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b].map((v) => Math.pow(v, 1 / 2.2)); }, { shirt, shorts, trim } = this.paint;
    const paint = [[...lin(shirt), 0], [...lin(shorts), 0], [...lin(trim), 0], [...lin(this.skinColor), WOODEN], [...lin(this.hairColor), 0], [...lin(trim), WOOL], [...lin(shirt), WOOL]];
    let o = 0, io = 0;
    for (const { geo, bone, off } of list) {
      const a = geo.attributes, k = a.position.count, e = this.bind[bone].elements, dx = e[12] + (off?.[0] || 0), dy = e[13] + (off?.[1] || 0), dz = e[14] + (off?.[2] || 0);   // the skeleton is bound without turns
      const p = a.position.array, col = a.aCol.array;
      for (let i = 0; i < k; i++) {
        const j = o + i;
        P[j * 3] = p[i * 3] + dx; P[j * 3 + 1] = p[i * 3 + 1] + dy; P[j * 3 + 2] = p[i * 3 + 2] + dz;
        const q = paint[col[i * 4 + 3] - 200];
        for (let c = 0; c < 3; c++) C[j * 4 + c] = q ? col[i * 4 + c] * q[c] : col[i * 4 + c];
        C[j * 4 + 3] = q ? q[3] : col[i * 4 + 3];
        SI[j * 4] = bone; SW[j * 4] = 255;
      }
      N.set(a.normal.array, o * 4); M.set(a.aMat.array, o * 4);
      const ix = geo.index.array;
      for (let i = 0; i < ix.length; i++) I[io + i] = ix[i] + o;
      o += k; io += ix.length;
    }
    const geo = new THREE.BufferGeometry(), set = (name, arr, size, norm) => geo.setAttribute(name, new THREE.BufferAttribute(arr, size, norm));
    set('position', P, 3, false); set('normal', N, 4, true); set('aCol', C, 4, true); set('aMat', M, 4, true); set('skinIndex', SI, 4, false); set('skinWeight', SW, 4, true);
    geo.setIndex(new THREE.BufferAttribute(I, 1));
    const mesh = new THREE.SkinnedMesh(geo, bodyMaterial());
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.body.add(mesh);
    // geometry is already in the body's space: bind with an identity bind matrix
    mesh.bind(this.skeleton, new THREE.Matrix4());
    this.mesh = mesh;
    if (this.number != null) this.setNumber(this.number);
  }

  setHat(kind) { if (kind !== this.hat) { this.hat = kind; this.buildMesh(); } }

  setNumber(n) {
    this.number = n;
    if (this.bib) { this.bib.material.map.dispose(); this.bib.material.dispose(); this.spine.remove(this.bib); this.bib = null; }
    if (this.gear === 'swim') return;      // no paper in the water
    const light = (c) => { const k = new THREE.Color(c); return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b > 0.8; };
    const border = light(this.paint.trim) ? (light(this.paint.shorts) ? this.paint.shirt : this.paint.shorts) : this.paint.trim;
    const mat = new THREE.MeshStandardMaterial({ map: bibTexture(n, border), roughness: 0.75, alphaTest: 0.5 });
    this.bib = new THREE.Mesh(bibGeometry((OUTFITS[this.gear] || OUTFITS.none)[0]), mat);
    this.bib.receiveShadow = true;
    this.spine.add(this.bib);
  }

  setExpression(kind) {
    if (kind === this.expression) return;
    this.expression = kind;
    this.face.material = face(['happy', 'focus', 'wow', 'sad'].includes(kind) ? kind : 'happy');
  }

  // 'none' | 'sprint' (headband) | 'ski' (helmet, goggles, craft-stick skis) | 'swim' (cap, goggles)
  // | 'helmet' (helmet, goggles) | 'skate' (helmet, goggles, blades) | 'figure' (blades and a tulle skirt)
  setGear(kind) {
    if (kind === this.gear) return;
    this.gear = kind;
    this.buildMesh();
    if (kind === 'figure' && !this.tulle) { this.tulle = tulle(this.paint.trim); this.hips.add(this.tulle); }
    if (this.tulle) this.tulle.visible = kind === 'figure';
  }

  // apply a pose (missing keys keep REST values)
  setPose(p) {
    const P = this.pose;
    for (const k in REST) P[k] = p[k] ?? REST[k];
    this.hips.position.y = HIP_Y + P.y;
    this.hips.rotation.set(0, P.twist * 0.5, P.roll * 0.5);
    this.spine.rotation.set(P.lean, P.twist * 0.5, P.roll * 0.5);
    this.head.rotation.set(P.head - P.lean * 0.45, P.headTurn, 0);
    // a ponytail hangs down whatever the head does, and swings with the legs
    this.tail.rotation.set(clamp(-(P.head + P.lean * 0.55 + P.pitch) * 0.8, -1.2, 0.9) - Math.abs(P.hipL - P.hipR) * 0.12, 0, (P.hipL - P.hipR) * 0.28);
    const [aL, aR] = this.arms;
    aL.sh.rotation.set(-P.shL, 0, P.abL); aL.el.rotation.set(-P.elL, 0, 0);
    aR.sh.rotation.set(-P.shR, 0, -P.abR); aR.el.rotation.set(-P.elR, 0, 0);
    const [lL, lR] = this.legs;
    lL.hip.rotation.set(-P.hipL, 0, P.spL); lL.knee.rotation.set(P.kneeL, 0, 0); lL.ank.rotation.set(-P.ankL + P.hipL - P.kneeL, P.vee, -P.spL);
    lR.hip.rotation.set(-P.hipR, 0, -P.spR); lR.knee.rotation.set(P.kneeR, 0, 0); lR.ank.rotation.set(-P.ankR + P.hipR - P.kneeR, -P.vee, P.spR);
    // whole-body tilt about the soles (flight, falls)
    this.body.rotation.x = P.pitch;
    if (this.ground) this.groundFeet(); else this.body.position.y = 0;
  }

  // keep the lower foot on the floor (analytic, sagittal plane)
  groundFeet() {
    const P = this.pose;
    const legLow = (hip, knee) => HIP_DROP + Math.cos(hip) * THIGH + Math.cos(hip - knee) * SHIN + SOLE;
    const reach = Math.max(legLow(P.hipL, P.kneeL), legLow(P.hipR, P.kneeR)) * Math.cos(P.roll * 0.5);
    // sole of the lower foot at y = 0 (the pose's own y only matters when grounding is off)
    this.body.position.y = reach - HIP_Y - P.y;
  }

  dispose() {
    if (this.mesh) this.mesh.geometry.dispose();
    if (this.tulle) { this.tulle.geometry.dispose(); this.tulle.material.dispose(); }
    if (this.bib) { this.bib.material.map.dispose(); this.bib.material.dispose(); }
    this.skeleton.dispose();
    this.root.parent?.remove(this.root);
  }
}

// ---------- poses ----------
export function blendPose(a, b, t) {
  const o = {};
  for (const k in REST) o[k] = lerp(a[k] ?? REST[k], b[k] ?? REST[k], t);
  return o;
}

export const POSES = {
  stand(t = 0) {
    const s = Math.sin(t * 1.7);
    return { ...REST, y: 0.03 * s, lean: 0.02, head: 0.05 * Math.sin(t * 0.9), abL: 0.1 + 0.02 * s, abR: 0.1 - 0.02 * s, elL: 0.2, elR: 0.2 };
  },
  // bouncy warm-up on the spot
  bounce(t = 0) {
    const s = Math.abs(Math.sin(t * 6));
    return { ...REST, y: 0.25 * s - 0.15, kneeL: 0.25 * (1 - s), kneeR: 0.25 * (1 - s), hipL: 0.12 * (1 - s), hipR: 0.12 * (1 - s), elL: 1.2, elR: 1.2, shL: 0.3, shR: 0.3, abL: 0.2, abR: 0.2, lean: 0.08 };
  },
  // phase 0..1 = two strides; effort 0..1 scales the stride and arm drive
  run(phase, effort = 1) {
    const a = phase * TAU, s = Math.sin(a), c = Math.cos(a);
    const E = clamp(effort, 0, 1.2);
    const swing = 0.25 + 0.55 * E;
    // knee bends most while the leg swings forward (recovery) and a little on landing
    const kneeOf = (ph) => 0.25 + (0.6 + 0.9 * E) * Math.max(0, Math.sin(ph + 0.7)) ** 1.4;
    return {
      ...REST,
      y: -0.25 + 0.32 * Math.abs(c) * E - 0.12 * E,
      lean: 0.12 + 0.22 * E,
      twist: 0.12 * s * E,
      head: 0.1 * E,
      hipL: swing * s, hipR: -swing * s,
      kneeL: kneeOf(a), kneeR: kneeOf(a + Math.PI),
      ankL: 0.15 * c, ankR: -0.15 * c,
      shL: -swing * 1.2 * s, shR: swing * 1.2 * s,
      elL: 1.45, elR: 1.45, abL: 0.12, abR: 0.12,
    };
  },
  // sprint start: "set" position, crouched with hands near the line
  crouch(set = 0) {
    return {
      ...REST,
      y: -1.6 + 0.6 * set, lean: 1.15 - 0.15 * set, head: -0.35,
      hipL: 1.25 + 0.15 * set, kneeL: 2.0 - 0.4 * set, hipR: 0.35 + 0.2 * set, kneeR: 1.4 - 0.4 * set,
      ankL: 0.4, ankR: 0.5,
      shL: 1.35, shR: 1.35, abL: 0.18, abR: 0.18, elL: 0.05, elR: 0.05,
    };
  },
  // ski in-run tuck; wobble -1..1 rolls the body
  tuck(wobble = 0) {
    return {
      ...REST,
      y: -1.3, lean: 1.05, head: -0.5, roll: wobble * 0.35,
      hipL: 1.35, hipR: 1.35, kneeL: 1.95, kneeR: 1.95, ankL: 0, ankR: 0,
      shL: -0.35, shR: -0.35, elL: 0.2, elR: 0.2, abL: 0.06, abR: 0.06,
      spL: 0.04, spR: 0.04,
    };
  },
  // flight: the whole body tilted forward over the skis (pitch); lean 0..1 = how far over, wobble rolls it.
  // The event rotates the root to follow the flight path; skis stay roughly level in this pose.
  flight(lean = 0.6, wobble = 0) {
    const p = 0.7 + 0.45 * lean;
    return {
      ...REST,
      pitch: p, lean: 0.12, head: 0.75, roll: wobble * 0.3,
      hipL: 0.05, hipR: 0.05, kneeL: 0.08, kneeR: 0.08, ankL: p + 0.12, ankR: p + 0.12, vee: 0.32,
      shL: -0.35, shR: -0.35, abL: 0.38, abR: 0.38, elL: 0.06, elR: 0.06, spL: 0.1, spR: 0.1,
    };
  },
  // telemark landing: one foot forward, knees bent, arms out
  telemark(k = 1) {
    return {
      ...REST,
      y: -0.9 * k, lean: 0.25,
      hipL: 0.55 * k, kneeL: 0.9 * k, hipR: -0.15 * k, kneeR: 1.25 * k, ankL: 0.0, ankR: -0.35 * k,
      shL: 0.35, shR: 0.35, abL: 1.05 * k, abR: 1.05 * k, elL: 0.25, elR: 0.25,
    };
  },
  // both arms up, little hops
  cheer(t = 0) {
    const s = Math.abs(Math.sin(t * 7));
    return { ...REST, y: 0.5 * s, shL: 2.7 + 0.2 * Math.sin(t * 7), shR: 2.7 - 0.2 * Math.sin(t * 7), abL: 0.35, abR: 0.35, elL: 0.25, elR: 0.25, head: -0.25, kneeL: 0.2 * (1 - s), kneeR: 0.2 * (1 - s), hipL: 0.1 * (1 - s), hipR: 0.1 * (1 - s) };
  },
  wave(t = 0) {
    return { ...REST, shL: 2.6, abL: 0.6, elL: 0.6 + 0.45 * Math.sin(t * 9), shR: 0.05, elR: 0.25, head: -0.1, headTurn: 0.15 };
  },
  // sitting on the floor in a heap (after a fall)
  heap() {
    return { ...REST, y: -2.9, lean: -0.35, head: 0.3, hipL: 1.45, hipR: 1.25, kneeL: 0.25, kneeR: 0.5, shL: 0.6, shR: -0.4, abL: 0.6, abR: 0.8, elL: 0.6, elR: 0.3 };
  },
  // walking: phase 0..1 = two steps
  walk(phase) {
    const a = phase * TAU, s = Math.sin(a);
    return { ...REST, y: -0.05 + 0.08 * Math.abs(Math.cos(a)), lean: 0.04, hipL: 0.38 * s, hipR: -0.38 * s, kneeL: 0.1 + 0.55 * Math.max(0, Math.sin(a + 0.9)), kneeR: 0.1 + 0.55 * Math.max(0, Math.sin(a + 0.9 + Math.PI)), shL: -0.35 * s, shR: 0.35 * s, elL: 0.3, elR: 0.3, abL: 0.1, abR: 0.1 };
  },
};
