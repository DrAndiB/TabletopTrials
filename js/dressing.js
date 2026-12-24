// What the rooms are furnished with: the Blender models of js/models.js, and things whose size depends on the room
// (floorboards, shelves, boxes, walls), built here in the same surfaces. Every stage gets it as `kit.M`.
import * as THREE from '../vendor/three.bundle.js';
import { BufferGeometryUtils } from '../vendor/three.bundle.js';
import { roomModels, paintGeometry } from './models.js';
import { rng, TAU } from './util.js';

// surfaces (codes of js/models.js)
export const S = { plain: 0, stone: 26, card: 45, wood: 35, woodUp: 36, weathered: 28, fur: 33, wool: 46, cork: 39, leather: 40, cloth: 50, boards: 49, snow: 31, sand: 29, crust: 12, glow: 20 };

// a box with bevelled edges, 44 triangles; the bevels are shaded round
export function bevelBox(w, h, d, b = 0.3) {
  b = Math.min(b, w * 0.45, h * 0.45, d * 0.45);
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [];
  const at = (s, k) => { const p = [0, 0, 0]; for (let i = 0; i < 3; i++) p[i] = s[i] * (H[i] - (i === k ? 0 : b)); return p; };
  const n = (s, k) => [0, 1, 2].map((i) => (i === k ? s[i] : 0));
  const tri = (a, na, c, nc, e, ne) => {
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
    const x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0];
    if (x * (na[0] + nc[0] + ne[0]) + y * (na[1] + nc[1] + ne[1]) + z * (na[2] + nc[2] + ne[2]) < 0) { pos.push(...a, ...e, ...c); nor.push(...na, ...ne, ...nc); } else { pos.push(...a, ...c, ...e); nor.push(...na, ...nc, ...ne); }
  };
  const quad = (a, na, c, nc, e, ne, f, nf) => { tri(a, na, c, nc, e, ne); tri(a, na, e, ne, f, nf); };
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const i = (k + 1) % 3, j = (k + 2) % 3, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const q = [0, 0, 0]; q[k] = s; q[i] = u; q[j] = v; return q; }), m = n(c[0], k);
    quad(at(c[0], k), m, at(c[1], k), m, at(c[2], k), m, at(c[3], k), m);
    // the edge towards +i / -i
    for (const u of [-1, 1]) { const a = [0, 0, 0], e = [0, 0, 0]; a[k] = e[k] = s; a[i] = e[i] = u; a[j] = -1; e[j] = 1; quad(at(a, k), n(a, k), at(e, k), n(e, k), at(e, i), n(e, i), at(a, i), n(a, i)); }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z]; tri(at(s, 0), n(s, 0), at(s, 1), n(s, 1), at(s, 2), n(s, 2)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

// one floorboard, `len` long (the instances stretch it) and `w` wide, its top at y = 0
function plank(len, w, b) {
  const X = len / 2, Z = w / 2, pos = [], nor = [], q = (P, N) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...P[i]); nor.push(...N[i]); } };
  const up = [0, 1, 0], t = [[-X + b, 0, Z - b], [X - b, 0, Z - b], [X - b, 0, -Z + b], [-X + b, 0, -Z + b]], o = [[-X, -b, Z], [X, -b, Z], [X, -b, -Z], [-X, -b, -Z]], dir = [[0, 0.45, 0.9], [0.9, 0.45, 0], [0, 0.45, -0.9], [-0.9, 0.45, 0]];
  q(t, [up, up, up, up]);
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; q([o[k], o[j], t[j], t[k]], [dir[k], dir[k], up, up]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export function dressing(K) {
  const M = roomModels(K.group);
  return Object.assign(M, {
    // floorboards or a table top: boards along x between x0..x1 and z0..z1, their tops at y, in a few shades of one wood
    boards({ x0, x1, z0, z1, y = 0, w = 9, len = 130, colors = [0xb98a5c, 0xad7d50, 0xc4966a, 0xa67648], gap = 0.10, bevel = 0.15, rough = 0.46, coat = 0, seed = 5, under = 0x2a1a10, parent = K.group }) {
      const r = rng(seed), list = [], c = new THREE.Color(), rows = Math.max(1, Math.round((z1 - z0) / w)), pitch = (z1 - z0) / rows;
      for (let k = 0; k < rows; k++) {
        let x = x0 - r() * len * 0.8;
        while (x < x1) {
          const L = len * (0.7 + r() * 0.6), a = Math.max(x, x0), b = Math.min(x + L, x1);
          if (b - a > 1) { const v = 0.95 + r() * 0.1; c.set(colors[(r() * colors.length) | 0]).multiplyScalar(v); list.push({ x: (a + b) / 2, z: z0 + (k + 0.5) * pitch, y: y + (r() - 0.5) * 0.02, sx: (b - a - gap) / len, color: c.clone() }); }
          x += L;
        }
      }
      const geo = paintGeometry(plank(len, pitch - gap, bevel), { rough, coat, code: S.boards });
      const im = K.instances(geo, coat ? M.mat : M.matte, list, { cast: false, colors: true, parent });
      (coat ? M.mat : M.matte).wear(geo);
      const dark = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: under, roughness: 1 }));
      dark.position.set((x0 + x1) / 2, y - bevel * 0.9, (z0 + z1) / 2); dark.receiveShadow = true; parent.add(dark);
      return im;
    },

    // glazed tiles on a wall facing +z (or, with floor: true, lying on the floor), each a touch different in tone and tilt.
    // skip(u, v): leaves out what is hidden or cut out
    tiles({ x0, x1, y0, y1, z = 0, w = 12, h = 6, color = 0x2e5e50, grout = 0x16302a, gap = 0.35, rough = 0.16, coat = 0, vary = 0.14, tilt = 0.012, bond = 0.5, floor = false, seed = 3, colorAt = null, skip = null, parent = K.group }) {
      const r = rng(seed), list = [], c = new THREE.Color(), rows = Math.max(1, Math.round((y1 - y0) / h)), ph = (y1 - y0) / rows;
      for (let j = 0; j < rows; j++) for (let x = x0 - (j % 2 ? w * bond : 0), i = 0; x < x1; x += w, i++) {
        const a = Math.max(x, x0), b = Math.min(x + w, x1), u = (a + b) / 2, v = y0 + (j + 0.5) * ph;
        if (b - a < 1 || skip?.(u, v)) continue;
        c.set(colorAt ? colorAt(u, v, i, j) : color).multiplyScalar(1 - vary / 2 + r() * vary);
        list.push({ x: u, [floor ? 'z' : 'y']: v, [floor ? 'y' : 'z']: z, rx: (floor ? 0 : Math.PI / 2) + (r() - 0.5) * tilt * 2, rz: (r() - 0.5) * tilt * 2, sx: (b - a - gap) / w, color: c.clone() });
      }
      const geo = paintGeometry(plank(w, ph - gap, 0.22), { rough, coat }), mat = coat ? M.mat : M.matte;
      for (let i = 3; i < geo.attributes.aCol.array.length; i += 4) geo.attributes.aCol.array[i] = 1;      // in the instance's colour
      mat.wear(geo);
      const im = K.instances(geo, mat, list, { cast: false, colors: true, parent });
      const back = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshStandardMaterial({ color: grout, roughness: 1 }));
      if (floor) { back.rotation.x = -Math.PI / 2; back.position.set((x0 + x1) / 2, z - 0.18, (y0 + y1) / 2); } else back.position.set((x0 + x1) / 2, (y0 + y1) / 2, z - 0.18);
      back.receiveShadow = true; parent.add(back);
      return im;
    },

    // many shapes made in code as one mesh. parts: { geo, color, rough, metal, coat, code, pos, rot, scale }
    build(parts, { parent = K.group, cast = true, x = 0, y = 0, z = 0, ry = 0 } = {}) {
      let coat = false;
      const geos = parts.map((p) => {
        const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
        for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
        g.clearGroups();
        g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(p.pos || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot || [0, 0, 0]), 'YXZ')), new THREE.Vector3(...(Array.isArray(p.scale) ? p.scale : [p.scale ?? 1, p.scale ?? 1, p.scale ?? 1]))));
        coat ||= p.coat > 0;
        return paintGeometry(g, p);
      });
      const geo = BufferGeometryUtils.mergeGeometries(geos, false), mat = coat ? M.mat : M.matte;
      for (const g of geos) g.dispose();
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(mat.wear(geo), mat);
      m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = cast; m.receiveShadow = true;
      parent.add(m);
      return m;
    },
    box: bevelBox,
    paint: paintGeometry,      // code 1 (or 47 for wool): each instance in its own colour

    // a pair of curtains on a rod: `gap` from the window's middle to each curtain's
    curtains({ x, z, top, bottom, gap, color, width = 1, ry = 0, rod = 0xd8b25e, over = 18, parent = K.group }) {
      const g = new THREE.Group(), sy = (top - bottom) / 153, L = gap * 2 + over * 2; g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
      M.many('living/curtain', [-1, 1].map((k) => ({ x: k * gap, y: bottom + 75 * sy, z: 0, sx: width, sy, sz: 1, color })), { parent: g });
      M.build([{ geo: new THREE.CylinderGeometry(1.1, 1.1, L, 12), color: rod, rough: 0.3, metal: 1, pos: [0, top - 1.2, 0], rot: [0, 0, Math.PI / 2] }, ...[-1, 1].map((k) => ({ geo: new THREE.SphereGeometry(2.3, 14, 10), color: rod, rough: 0.3, metal: 1, pos: [k * L / 2, top - 1.2, 0] }))], { parent: g });
      return g;
    },
    // a skirting board along a wall that faces +z (or turned by ry), standing on the floor
    skirting({ x0, x1, z, h = 9, color = 0xf7f4ee, y = 0 }) {
      const L = x1 - x0;
      return M.build([{ geo: bevelBox(L, h - 1.6, 2, 0.3), color, rough: 0.5, pos: [0, (h - 1.6) / 2, 1] }, { geo: bevelBox(L, 2.2, 1.3, 0.5), color, rough: 0.5, pos: [0, h - 1.2, 0.65] }], { x: (x0 + x1) / 2, y, z });
    },
    // a framed picture: draw(ctx, w, h) paints it
    picture({ x, y, z, w, h, ry = 0, rz = 0, draw, color = 0xb98a4c, bar = 2.2, mount = 0xf6f1e6, parent = K.group }) {
      const g = new THREE.Group(), cw = 384, ch = Math.round((384 * h) / w), c = K.TX.makeCanvas(cw, ch); g.position.set(x, y, z); g.rotation.set(0, ry, rz); parent.add(g);
      draw(c.getContext('2d'), cw, ch);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: K.TX.toTexture(c, { wrap: false }), roughness: 0.45 })); p.position.z = 0.7; p.receiveShadow = true; g.add(p);
      const m = mount == null ? 0 : 2.4, W = w + m * 2, H = h + m * 2;
      M.build([...(m ? [{ geo: new THREE.BoxGeometry(W, H, 0.5), color: mount, rough: 0.9, pos: [0, 0, 0.35] }] : []),
        ...[-1, 1].flatMap((k) => [{ geo: bevelBox(W + bar * 2, bar, 2, 0.4), color, rough: 0.5, code: S.wood, pos: [0, k * (H / 2 + bar / 2), 1] }, { geo: bevelBox(bar, H, 2, 0.4), color, rough: 0.5, code: S.woodUp, pos: [k * (W / 2 + bar / 2), 0, 1] }])], { parent: g });
      return g;
    },
    // a round rug of rings: [outer radius, colour], from the outside in, its top at y
    roundRug({ x, z, y = 0.25, rings, parent = K.group }) {
      return M.build(rings.flatMap(([r, color], k) => { const r1 = rings[k + 1]?.[0] ?? 0, one = { color, rough: 1, code: S.fur }; return [{ geo: new THREE.RingGeometry(r1, r, 72, 2).rotateX(-Math.PI / 2), pos: [0, y - 0.04, 0], ...one }, { geo: new THREE.TorusGeometry(r - 0.3, 0.34, 6, 72).rotateX(Math.PI / 2), pos: [0, y - 0.26, 0], ...one }]; }), { x, z, parent, cast: false });
    },
    // wallpaper: sprigs of leaves climbing in rows. For a wall `tile` wide per repeat
    leafPaper({ bg = '#2f6b6b', ink = '#3f807c', dot = '#d9b46a' } = {}) {
      const c = K.TX.makeCanvas(512), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 512);
      const leaf = (x, y, a, l) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -l * 0.34, l, 0); g.quadraticCurveTo(l * 0.45, l * 0.34, 0, 0); g.fill(); g.restore(); };
      for (const [ox, oy] of [[0, 0], [256, 256]]) for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        const x = 128 + ox + dx, y = 512 + oy + dy;
        g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 70, y - 150, x - 70, y - 330, x, y - 470); g.stroke();
        g.fillStyle = ink; for (let k = 0; k < 9; k++) { const u = k / 9, px = x + Math.sin(u * 6.28) * 24, py = y - 20 - u * 430; for (const s of [-1, 1]) leaf(px, py, -Math.PI / 2 + s * (0.95 - u * 0.25), 74 - u * 26); }
        g.fillStyle = dot; for (const [a, b] of [[34, -120], [-40, -250], [30, -380]]) { g.beginPath(); g.arc(x + a * 2.1, y + b, 7, 0, TAU); g.fill(); }
      }
      return c;
    },

    // a row of standing books from x0 to x1 at depth z, spines to +z (turned by ry around the row's middle): instances for `many('gear/bookup', …)`
    bookRow({ x0, x1, y = 0, z = 0, ry = 0, hmin = 14, hmax = 22, tmin = 2, tmax = 4.6, d = 15, seed = 1, gaps = 0.06, colors = BOOKS }) {
      const r = rng(seed), out = [], mid = (x0 + x1) / 2, C = Math.cos(ry), N = Math.sin(ry);
      let x = x0;
      while (x < x1 - tmin) {
        const t = Math.min(x1 - x, tmin + r() * (tmax - tmin)), h = hmin + r() * (hmax - hmin), lean = r() < gaps ? 0.16 : 0, dx = x + t / 2 - mid, dz = (r() - 0.5) * 1.2;
        out.push({ x: mid + dx * C + dz * N, z: z - dx * N + dz * C, y: y + (lean ? Math.sin(lean) * t * 0.5 : 0), ry, rz: lean, sx: (t - 0.12) / 4, sy: h / 24, sz: (d * (0.85 + r() * 0.15)) / 18, color: colors[(r() * colors.length) | 0] });
        x += t + (lean ? Math.sin(lean) * h * 0.95 : 0) + 0.05;
      }
      return out;
    },

    // a stack of lying books on the floor: returns the height of its top
    bookStack({ x, y = 0, z, n = 4, ry = 0, w = 23, d = 17, t = 2.6, seed = 1, colors = BOOKS, list = null, turn = 0.25 }) {
      const r = rng(seed), out = list || [];
      let h = y;
      for (let k = 0; k < n; k++) { const th = t * (0.75 + r() * 0.5), s = 1 - k * 0.03 - r() * 0.05; out.push({ x: x + (r() - 0.5) * 0.8, y: h, z: z + (r() - 0.5) * 0.8, ry: ry + (r() - 0.5) * turn * 2 + (r() < 0.4 ? Math.PI : 0), sx: (w / 23) * s, sy: th / 2.6, sz: (d / 17) * s, color: colors[(k + (seed * 3)) % colors.length] }); h += th; }
      if (!list) M.many('gear/booklie', out);
      return h;
    },
  });
}

export const BOOKS = [0xb5473a, 0x2f4f7a, 0x2f8a56, 0xe0aa38, 0x7a4fa8, 0xd9742c, 0x3d7bd9, 0xe8dcc0, 0x27383a, 0xc9546a, 0x4aa0a0];

// a soft-edged band of folds: heights for a rug that lies on the floor. Rounded rectangle w x d, h thick, with a border
export function rugGeometry(w, d, h = 1, r = 3) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -TAU / 4, 0); s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, TAU / 4); s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, TAU / 4, TAU / 2); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, TAU / 2, TAU * 0.75);
  return new THREE.ExtrudeGeometry(s, { depth: h * 0.5, bevelEnabled: true, bevelThickness: h * 0.5, bevelSize: h * 0.4, bevelSegments: 2, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, h * 0.5, 0);
}
