// Models made in Blender (_dev/models): loads models/<set>.props and hands out its meshes. They have no textures:
// colour, roughness, metal, lacquer and occlusion are stored per vertex, and fine detail (wood grain, fur, icing) is
// worked out in the shader and fades away with distance. Ported from Tabletop Turbo.
import * as THREE from '../vendor/three.bundle.js';

const sets = new Map();      // name -> { head, geo }
const loading = new Map();   // name -> promise

async function unzip(res) {
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer;   // the server unpacked it already
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

async function read(name) {
  const res = await fetch(new URL(`../models/${name}.props`, import.meta.url));
  if (!res.ok) throw new Error(`models/${name}: HTTP ${res.status}`);
  const buf = await unzip(res), n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, geo = {};
  for (const [key, m] of Object.entries(head.meshes)) {
    const g = new THREE.BufferGeometry(), at = (Kind, off, len, size, norm = true) => new THREE.BufferAttribute(new Kind(buf, base + off, len * size), size, norm);
    const p = new Int16Array(buf, base + m.pos, m.n * 4), pos = new Float32Array(m.n * 3);
    for (let i = 0; i < m.n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p[i * 4 + k] / 32767 * m.s;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', at(Int8Array, m.nrm, m.n, 4));
    g.setAttribute('aCol', at(Uint8Array, m.col, m.n, 4));
    g.setAttribute('aMat', at(Uint8Array, m.mat, m.n, 4));
    g.setIndex(at(m.wide ? Uint32Array : Uint16Array, m.idx, m.t * 3, 1, false));
    g.computeBoundingSphere(); g.computeBoundingBox();
    g.name = `${name}/${key}`;
    geo[key] = g;
  }
  return { head, geo };
}

// Resolves once all the named sets are there. A set that fails can be asked for again.
export function loadModels(...names) {
  return Promise.all(names.map((name) => {
    if (sets.has(name)) return true;
    if (!loading.has(name)) loading.set(name, read(name).then((s) => { sets.set(name, s); }).finally(() => loading.delete(name)));
    return loading.get(name);
  }));
}
// 'set/name' -> geometry. Shared by everything that shows it: never change it.
export function model(path) {
  const [set, name] = path.split('/'), g = sets.get(set)?.geo[name];
  if (!g) throw new Error(`no model ${path}`);
  return g;
}

// aCol.a says which surface a vertex has: 0 plain; 1 plain in the instance's colour, 2 the same, lighter; 20 glowing
// (aMat.x: strength / 4), 26 stone, 28 weathered wood along X, 29 sand, 30 gingerbread, 31 icing and snow, 32 sugar,
// 33 fur and wool, 35 toy wood along X, 36 toy wood upright, 37 needles, 39 cork, 40 leather, 41 fur in the instance's
// colour, 42 the same, lighter, 43 painted wood, 44 toy wood along X in the instance's colour, 45 cardboard,
// 46 knitted wool, 47 knitted wool in the instance's colour, 48 toy wood upright in the instance's colour, 49 floorboards
// along X in the instance's colour, 50 woven cloth and velvet, 51 the same in the instance's colour; 10 crumb, 11 citrus
// peel, 12 baked crust, 13 banana, 14 apple, 27 terracotta, 34 dinosaur skin.
// The surfaces as pieces of shader: [[codes], relief height at p] and [[codes], change of the colour `own`]. A material
// only gets those that its objects use: all of them together would take Windows browsers many seconds to compile.
const RELIEF = [
  [[10], `h = -0.05 * smoothstep(0.42, 0.08, pits(p * 2.6)) - 0.03 * smoothstep(0.45, 0.1, pits(p * 5.5)) + 0.02 * vnoise(p * 4.0);`],
  [[11], `h = -0.020 * smoothstep(0.5, 0.05, pits(p * 4.6));`],
  [[12], `h = 0.05 * vnoise(p * vec3(1.4, 3.5, 1.4)) + 0.02 * vnoise(p * 6.0);`],
  [[27], `h = 0.022 * vnoise(p * 5.0) - 0.008 * smoothstep(0.30, 0.10, pits(p * 2.9));`],
  [[34], `h = -0.030 * smoothstep(0.20, 0.55, pits(p * 1.5)) + 0.010 * vnoise(p * 7.0);`],
  [[50, 51], `h = 0.022 * vnoise(p * 7.0) + 0.05 * vnoise(p * 0.8);`],
  [[26], `h = 0.05 * vnoise(p * 2.6) + 0.018 * vnoise(p * 8.0);`],
  [[39], `h = 0.02 * vnoise(p * 6.0) - 0.07 * smoothstep(0.32, 0.10, pits(p * 1.6));`],
  [[28], `h = 0.045 * vnoise(p * vec3(0.5, 8.0, 8.0)) - 0.04 * smoothstep(0.72, 0.80, vnoise(p * vec3(0.10, 6.0, 6.0) + 9.0));`],
  [[29], `h = 0.030 * vnoise(p * 5.0) + 0.016 * vnoise(p * 13.0);`],
  [[30], `h = 0.035 * vnoise(p * 3.2) - 0.024 * smoothstep(0.26, 0.10, pits(p * 1.9));`],
  [[31, 32], `h = (kind == 32 ? 0.030 : 0.012) * vnoise(p * 11.0) + 0.020 * vnoise(p * 2.3);`],
  [[33, 41, 42], `h = 0.050 * vnoise(p * vec3(6.0, 3.0, 6.0)) + 0.030 * vnoise(p * 13.0);`],
  [[40], `h = -0.030 * smoothstep(0.34, 0.62, pits(p * 2.4)) + 0.008 * vnoise(p * 9.0);`],
  [[46, 47], `h = 0.045 * knit(p);`],
];
const TINT = [
  [[10], `own *= 1.0 - nearby * (0.42 * smoothstep(0.40, 0.10, pits(vObj * 2.6)) + 0.25 * smoothstep(0.42, 0.12, pits(vObj * 5.5)));`],
  [[11], `own *= 1.0 - 0.12 * nearby * smoothstep(0.4, 0.1, pits(vObj * 4.6));`],
  [[12], `own *= 1.0 + 0.30 * (vnoise(vObj * vec3(1.4, 3.5, 1.4)) - 0.5) + 0.22 * nearby * (vnoise(vObj * 6.0) - 0.5);`],
  [[13], `{ float f = smoothstep(0.30, 0.16, pits(vObj * 1.7) + 0.30 * vnoise(vObj * 5.0)) * smoothstep(0.35, 0.60, vnoise(vObj * 0.6 + 3.0)); own = mix(own, vec3(0.12, 0.055, 0.02), 0.75 * f * nearby); }`],
  [[14], `own = mix(own, vec3(0.80, 0.55, 0.25), 0.55 * nearby * smoothstep(0.20, 0.10, pits(vObj * 2.2)));`],
  [[27], `own *= 0.86 + 0.26 * vnoise(vWp * 0.8) + nearby * (0.22 * (vnoise(vWp * 5.5) - 0.5) - 0.12 * smoothstep(0.30, 0.12, pits(vWp * 2.9)));`],
  [[34], `own *= 0.92 + 0.14 * vnoise(vObj * 0.9) - 0.16 * nearby * smoothstep(0.34, 0.60, pits(vObj * 1.5));`],
  // every board is cut from another place in the tree: its colour says which
  [[49], `{ vec3 g = vWp;
            #ifdef USE_COLOR
              g += vec3(733.0, 0.0, 311.0) * fract(dot(vColor.rgb, vec3(91.7, 37.3, 61.1)));
            #endif
            float w = vnoise(vec3(g.x * 0.016, 1.0, g.z * 0.16)), far = 1.0 - smoothstep(0.25, 0.9, px);
            float ring = 0.5 + 0.5 * sin((w * 9.0 + g.z * 0.22) * 6.2831), streak = vnoise(vec3(g.x * 0.07, 5.0, g.z * 2.6));
            float pore = smoothstep(0.66, 0.86, vnoise(vec3(g.x * 0.30, 9.0, g.z * 9.0)));
            own *= 0.92 + far * (0.24 * (ring * ring - 0.4) + 0.34 * (streak - 0.5)) - nearby * 0.34 * pore; }`],
  [[50, 51], `{ float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
            own *= 0.86 + 0.18 * vnoise(vObj * 0.22) + nearby * 0.22 * (vnoise(vObj * 7.0) - 0.5) + 0.45 * rim * rim * rim; }`],
  [[20], `{ gleam = own * vMat.x * 4.0; own *= 0.05; }`],
  [[26], `own *= 0.84 + 0.30 * vnoise(vWp * 0.9) + nearby * (0.30 * (vnoise(vWp * 6.0) - 0.5) - 0.16 * smoothstep(0.30, 0.12, pits(vWp * 1.9)));`],
  [[39], `own *= (0.78 + 0.36 * vnoise(vObj * 1.2)) * (1.0 + nearby * (0.36 * (vnoise(vObj * 6.0) - 0.5) - 0.62 * smoothstep(0.32, 0.12, pits(vObj * 1.6))));`],
  [[28], `own *= (0.74 + 0.44 * vnoise(vObj * vec3(0.12, 2.2, 2.2)) + nearby * 0.34 * (vnoise(vObj * vec3(0.5, 9.0, 9.0)) - 0.5)) * (1.0 - 0.45 * nearby * smoothstep(0.72, 0.80, vnoise(vObj * vec3(0.10, 6.0, 6.0) + 9.0)));`],
  [[29], `own *= 0.80 + 0.30 * vnoise(vWp * 1.1) * vnoise(vWp * 3.1 + 5.0) + 0.14 * vnoise(vWp * 0.5) + nearby * 0.40 * (vnoise(vObj * 9.0) - 0.5);`],
  [[30], `own *= 0.80 + 0.36 * vnoise(vObj * 0.9) + nearby * (0.24 * (vnoise(vObj * 5.0) - 0.5) - 0.20 * smoothstep(0.26, 0.12, pits(vObj * 1.9)));`],
  [[31], `own *= 0.94 + 0.08 * vnoise(vObj * 1.4) + 0.10 * nearby * (vnoise(vObj * 12.0) - 0.5);`],
  [[32], `own = mix(own, vec3(0.86, 0.88, 0.94), mix(0.13, 0.55 * smoothstep(0.45, 0.80, vnoise(vObj * 24.0)), nearby));`],
  // light caught in the hairs at the outline
  [[33, 41, 42], `{ float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
            own *= 0.80 + 0.34 * vnoise(vObj * vec3(1.7, 1.0, 1.7)) + nearby * 0.46 * (vnoise(vObj * vec3(7.0, 3.5, 7.0)) - 0.5) + 0.55 * rim * rim; }`],
  [[40], `own *= (0.84 + 0.30 * vnoise(vObj * 0.35)) * (1.0 - 0.30 * nearby * smoothstep(0.36, 0.62, pits(vObj * 2.4)));`],
  [[35, 44], `own *= 0.88 + 0.20 * vnoise(vObj * vec3(0.22, 2.6, 2.6)) + nearby * 0.18 * (vnoise(vObj * vec3(0.9, 13.0, 13.0)) - 0.5);`],
  [[37], `own *= 0.62 + 0.70 * vnoise(vObj * vec3(3.1, 2.3, 3.1));`],
  [[36, 48], `own *= 0.88 + 0.20 * vnoise(vObj * vec3(2.6, 0.22, 2.6)) + nearby * 0.18 * (vnoise(vObj * vec3(13.0, 0.9, 13.0)) - 0.5);`],
  [[43], `own *= 0.94 + 0.08 * vnoise(vObj * vec3(4.0, 0.5, 4.0)) + nearby * 0.10 * (vnoise(vObj * vec3(20.0, 1.6, 20.0)) - 0.5);`],
  [[45], `own *= 0.93 + 0.10 * vnoise(vObj * vec3(0.30, 0.30, 0.30)) + nearby * 0.06 * (vnoise(vObj * vec3(9.0, 1.4, 9.0)) - 0.5);`],
  [[46, 47], `own *= mix(0.92, 0.72 + 0.36 * knit(vObj), nearby);`],
];
const INSTANCE = [1, 2, 30, 32, 37, 41, 42, 44, 47, 48, 49, 51], LIGHTER = [2, 42];

// Random numbers for the surfaces as a small repeating block. Working them out in the shader instead looks the same but
// makes the programs so long that Windows browsers need seconds to compile each of them.
const noise = (() => {
  const n = 32, d = new Uint8Array(n * n * n * 4);
  let r = 20261;
  for (let i = 0; i < d.length; i++) { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; d[i] = r >>> 24; }
  const t = new THREE.Data3DTexture(d, n, n, n);
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
})();

export class ModelMaterial extends THREE.MeshPhysicalMaterial {
  // matte: for objects without any lacquer: looks the same and costs a good part less per pixel
  constructor({ matte = false, codes = [] } = {}) {
    super({ roughness: 1, metalness: 1, clearcoat: matte ? 0 : 1, clearcoatRoughness: 0.08 });
    this.glow = { uGlow: { value: 1 } };   // brightness of the glowing parts
    this.codes = new Set(codes);
  }
  copy(src) { super.copy(src); this.codes = new Set(src.codes); this.glow = { uGlow: { value: src.glow.uGlow.value } }; return this; }

  // call it for every geometry that gets this material: takes note of its surfaces
  wear(geo) {
    const had = this.codes.size;
    if (!geo.userData.codes) {
      const a = geo.attributes.aCol.array, c = geo.userData.codes = new Set();
      for (let i = 3; i < a.length; i += 4) c.add(a[i]);
    }
    for (const c of geo.userData.codes) if (c) this.codes.add(c);
    if (this.codes.size > had) this.needsUpdate = true;
    return geo;
  }

  customProgramCacheKey() { return `model ${this.clearcoat ? '' : 'matte '}${[...this.codes].sort((a, b) => a - b)}`; }

  onBeforeCompile(s) {
    Object.assign(s.uniforms, this.glow, { uNoise: { value: noise } });
    const codes = this.codes, is = (ks) => ks.filter((k) => codes.has(k)).map((k) => `kind == ${k}`).join(' || ') || 'false';
    const pick = (list) => list.filter(([ks]) => ks.some((k) => codes.has(k))).map(([ks, src]) => `if (${is(ks)}) ${src}`).join('\n          else ');
    const bumpy = RELIEF.flatMap(([ks]) => ks);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aCol; attribute vec4 aMat; varying vec4 vCol; varying vec4 vMat; varying vec3 vObj; varying vec3 vWp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vCol = aCol; vMat = aMat; vObj = position;
      #ifdef USE_INSTANCING
        vWp = (modelMatrix * (instanceMatrix * vec4(position, 1.0))).xyz;
      #else
        vWp = (modelMatrix * vec4(position, 1.0)).xyz;
      #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
      varying vec4 vCol; varying vec4 vMat; varying vec3 vObj; varying vec3 vWp; uniform mat3 normalMatrix; uniform float uGlow;
      uniform highp sampler3D uNoise;
      // smooth noise 0 to 1, one value per cell
      float vnoise(vec3 p) { vec3 i = floor(p), f = p - i; return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 32.0, 0.0).a; }
      // distance to the nearest pit centre of a jittered 2x2x2 neighbourhood, in cells
      float pits(vec3 p) { vec3 i = floor(p - 0.5), f = p - i; float d = 9.0; for (int k = 0; k < 8; k++) { vec3 o = vec3(k & 1, (k >> 1) & 1, k >> 2), q = o + 0.25 + 0.5 * texelFetch(uNoise, ivec3(i + o) & 31, 0).rgb - f; d = min(d, dot(q, q)); } return sqrt(d); }
      // rows of stitches around the upright axis
      float knit(vec3 p) { float a = atan(p.z, p.x) * 11.0, u = abs(fract(a) - 0.5) * 2.0; return 0.5 + 0.5 * sin((p.y * 4.6 + u * 0.55) * 6.2831) * (1.0 - 0.6 * smoothstep(0.75, 1.0, u)); }
      float relief(vec3 p, int kind) {
        float h = 0.0;
        ${pick(RELIEF)}
        return h;
      }`)
      .replace('#include <color_fragment>', `
        vec3 gleam = vec3(0.0); int kind = int(vCol.a * 255.0 + 0.5);
        float px = length(fwidth(vObj)), nearby = 1.0 - smoothstep(0.10, 0.34, px);   // px: units per pixel
        vec3 own = pow(max(vCol.rgb, 0.0), vec3(2.2));   // smoothed edges can reach slightly below 0
        #ifdef USE_COLOR
          if (${is(LIGHTER)}) own *= mix(vColor.rgb, vec3(1.0), 0.45);
          else if (${is(INSTANCE)}) own *= vColor.rgb;
        #endif
        if (kind >= 10) {
          ${pick(TINT)}
        }
        diffuseColor.rgb = own;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMat.x, 0.0, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(vMat.y, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float bumps = 1.0 - smoothstep(0.025, 0.06, px);   // relief only close up: from further away it is not seen but costs time
        if (bumps > 0.0 && (${is(bumpy)})) {
          bool wide = kind == 26; vec3 at = wide ? vWp : vObj; float e = max(0.03, px); vec4 h;
          for (int k = 0; k < 4; k++) h[k] = relief(at + e * vec3(k == 1, k == 2, k == 3), kind);
          vec3 g = (h.yzw - h.x) / e, gv = wide ? mat3(viewMatrix) * g : normalMatrix * g; normal = normalize(normal - bumps * (gv - dot(gv, normal) * normal));
        }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gleam * uGlow;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>${this.clearcoat ? '\nmaterial.clearcoat = clamp(vMat.z, 0.0, 1.0);' : ''}`)
      .replace('#include <aomap_fragment>', `float occ = clamp(vMat.w, 0.0, 1.0);
        reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= occ;
        reflectedLight.directDiffuse *= mix(0.45, 1.0, occ); reflectedLight.directSpecular *= mix(0.3, 1.0, occ);
        ${this.clearcoat ? 'clearcoatSpecularIndirect *= occ; clearcoatSpecularDirect *= mix(0.3, 1.0, occ);' : ''}`);
  }
}

// is there lacquer anywhere on this geometry?
function lacquered(geo) {
  if (geo.userData.coat === undefined) {
    const a = geo.attributes.aMat.array;
    let c = false;
    for (let i = 2; i < a.length && !c; i += 4) c = a[i] > 0;
    geo.userData.coat = c;
  }
  return geo.userData.coat;
}

// The models of one room, sharing two or three materials.
// Throws the shadow for a detailed instanced mesh: a plain box or ball in every copy, itself not seen
const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const plainShapes = {};
function standIn(im, kind) {
  const b = im.geometry.boundingBox || (im.geometry.computeBoundingBox(), im.geometry.boundingBox), key = kind + im.geometry.uuid;
  const geo = plainShapes[key] ||= (() => {
    const c = b.getCenter(new THREE.Vector3()), h = b.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    return kind === 'box' ? new THREE.BoxGeometry(h.x * 1.9, h.y * 1.96, h.z * 1.9).translate(c.x, c.y, c.z) : new THREE.SphereGeometry(1, 10, 7).scale(h.x * 0.88, h.y * 0.95, h.z * 0.88).translate(c.x, c.y, c.z);
  })();
  const s = new THREE.InstancedMesh(geo, unseen, im.count);
  s.instanceMatrix = im.instanceMatrix; s.castShadow = true; s.receiveShadow = false; s.frustumCulled = im.frustumCulled; s.userData.standIn = true;
  Object.defineProperty(s, 'count', { get: () => im.count, set() {} });
  return s;
}

export function roomModels(group) {
  const mat = new ModelMaterial(), matte = new ModelMaterial({ matte: true }), thin = new ModelMaterial();
  thin.side = THREE.DoubleSide;
  matte.glow = thin.glow = mat.glow;
  const fit = (own, geo) => (own === mat && !lacquered(geo) ? matte : own);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  return {
    mat, matte, thin,   // thin: for leaves, ribbons and paper, drawn from both sides
    mesh(path, { mat: wish = mat, cast = true } = {}) {
      const geo = model(path), own = fit(wish, geo), m = new THREE.Mesh(own.wear(geo), own);
      m.castShadow = cast; m.receiveShadow = true;
      return m;
    },
    place(path, x, y, z, { rx = 0, ry = 0, rz = 0, scale = 1, parent = group, color = null, ...opts } = {}) {
      if (color != null) return this.many(path, [{ x, y, z, rx, ry, rz, s: scale, color }], { parent, ...opts });
      const m = this.mesh(path, opts);
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.scale.setScalar(scale);
      parent.add(m);
      return m;
    },
    // many copies as one instanced mesh. list: { x, y, z, rx, ry, rz, s or sx sy sz, color }. cast: 'box' or 'round' lets a
    // plain shape throw the shadow, which saves drawing every detail twice
    many(path, list, { mat: wish = mat, cast = true, parent = group } = {}) {   // path: also a geometry
      const geo = path.isBufferGeometry ? path : model(path), own = fit(wish, geo), im = new THREE.InstancedMesh(own.wear(geo), own, list.length);
      list.forEach((o, i) => {
        const k = o.s ?? 1;
        q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'YXZ'));
        im.setMatrixAt(i, m4.compose(p.set(o.x, o.y || 0, o.z), q, s.set(o.sx ?? k, o.sy ?? k, o.sz ?? k)));
        if (list[0].color != null) im.setColorAt(i, c.set(o.color ?? 0xffffff));
      });
      im.castShadow = cast === true; im.receiveShadow = true;
      im.computeBoundingSphere();
      parent.add(im);
      if (cast === 'box' || cast === 'round') im.add(standIn(im, cast));
      return im;
    },
    // a mesh built in code, in one of the surfaces above. color: sRGB hex
    dress(geo, { color = 0xffffff, rough = 0.8, metal = 0, coat = 0, code = 0 } = {}) {
      paintGeometry(geo, { color, rough, metal, coat, code });
      const own = fit(mat, geo), m = new THREE.Mesh(own.wear(geo), own);
      m.castShadow = true; m.receiveShadow = true;
      return m;
    },
  };
}

export function paintGeometry(geo, { color = 0xffffff, rough = 0.8, metal = 0, coat = 0, code = 0 } = {}) {
  const n = geo.attributes.position.count, c = [color >> 16 & 255, color >> 8 & 255, color & 255, code], k = [rough, metal, coat, 1].map((v) => v * 255);
  const fill = (v) => { const a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set(v, i * 4); return new THREE.BufferAttribute(a, 4, true); };
  geo.setAttribute('aCol', fill(c)); geo.setAttribute('aMat', fill(k));
  return geo;
}
