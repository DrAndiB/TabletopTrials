// Venue dressing: the rooms of the house the events are held in, and the small living things in them.
// Sunlight through bathwater, bath-toy and gingerbread crowds, fairy lights, a snowy night window, a cat.
// Everything here is cheap: instanced meshes, a few additive planes, canvas textures, one draw call
// wherever possible. On low quality the purely decorative movement is thinned out by the callers.
import * as THREE from '../vendor/three.bundle.js';
import { BufferGeometryUtils } from '../vendor/three.bundle.js';
import * as TX from './textures.js';
import { rng, clamp, TAU } from './util.js';

// things that give light are brighter than white (HDR), so the bloom pass picks out them alone
const GLOW = 3;
const hdr = (k = GLOW) => new THREE.Color(k, k, k);
import { letterBlock } from './props.js';
import { model } from './models.js';
import { S, BOOKS } from './dressing.js';

// ---------- shared soft glow ----------
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = TX.makeCanvas(64), g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = TX.toTexture(c, { wrap: false });
  glowTex.userData.shared = true;
  return glowTex;
}

// ---------- caustics: sunlight rippling on the bottom of the water ----------
// A tileable network of bright lines (the edges of a cellular pattern), two layers drifting past each other.
function causticTexture(size = 256, seed = 7) {
  const r = rng(seed), pts = [];
  for (let i = 0; i < 22; i++) pts.push([r() * size, r() * size]);
  const c = TX.makeCanvas(size), g = c.getContext('2d'), img = g.createImageData(size, size), half = size / 2;
  // warp the plane a little first (with whole waves across the tile, so it still tiles) for wobbly, organic lines
  const f = TAU / size, A = size * 0.035;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const wx = x + A * Math.sin(f * 2 * y + 1.3) + A * 0.6 * Math.sin(f * 3 * (x + y));
    const wy = y + A * Math.sin(f * 2 * x + 0.4) + A * 0.6 * Math.cos(f * 3 * (x - y));
    let f1 = 1e9, f2 = 1e9;
    for (const p of pts) {
      let dx = Math.abs(((wx - p[0]) % size + size) % size), dy = Math.abs(((wy - p[1]) % size + size) % size);
      if (dx > half) dx = size - dx;
      if (dy > half) dy = size - dy;
      const d = dx * dx + dy * dy;
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    const e = (Math.sqrt(f2) - Math.sqrt(f1)) / (size * 0.05);
    // a bright thin core and a soft glow round it
    const v = Math.pow(clamp(1 - e, 0, 1), 5) * 0.85 + Math.pow(clamp(1 - e * 0.45, 0, 1), 3) * 0.25;
    const k = (y * size + x) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round(255 * clamp(v, 0, 1)); img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return TX.toTexture(c);
}
export class Caustics {
  constructor(group, { x, z, w, d, y, color = 0xfff0c8, opacity = 0.5, scale = 26 }) {
    const base = causticTexture();
    this.tex = [base, base.clone()];
    this.tex.forEach((t, k) => {
      const s = scale * (k ? 1.41 : 1);
      t.repeat.set(w / s, d / s);
      t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: t, color, transparent: true, opacity: opacity * (k ? 0.75 : 1), blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set(x, y + k * 0.03, z);
      m.renderOrder = 1;
      group.add(m);
    });
  }
  update(t) {
    this.tex[0].offset.set(t * 0.019, t * 0.011);
    this.tex[1].offset.set(-t * 0.014, t * 0.017);
  }
}

// ---------- shafts of light from a window ----------
// Each beam is two crossed planes with a soft gradient, so it reads from any side.
export function sunbeams(group, { from, dir, length = 150, width = 16, n = 3, spread = 18, color = 0xffe6b0, opacity = 0.09, seed = 3, motes = 160 }) {
  const c = TX.makeCanvas(32, 128), g = c.getContext('2d');
  const along = g.createLinearGradient(0, 0, 0, 128);
  along.addColorStop(0, 'rgba(255,255,255,0)'); along.addColorStop(0.12, 'rgba(255,255,255,1)'); along.addColorStop(0.7, 'rgba(255,255,255,0.55)'); along.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = along; g.fillRect(0, 0, 32, 128);
  g.globalCompositeOperation = 'destination-in';
  const across = g.createLinearGradient(0, 0, 32, 0);
  across.addColorStop(0, 'rgba(0,0,0,0)'); across.addColorStop(0.5, 'rgba(0,0,0,1)'); across.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = across; g.fillRect(0, 0, 32, 128);
  const tex = TX.toTexture(c, { wrap: false });
  const mat = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const d = new THREE.Vector3(...dir).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
  const r = rng(seed);
  const beams = new THREE.Group();
  for (let k = 0; k < n; k++) {
    const w = width * (0.6 + r() * 0.8);
    const geo = new THREE.PlaneGeometry(w, length).translate(0, -length / 2, 0);
    for (const rot of [0, Math.PI / 2]) {
      const m = new THREE.Mesh(geo, mat);
      m.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot + k * 0.4));
      m.position.set(from[0] + (k - (n - 1) / 2) * spread, from[1] + (r() - 0.5) * 6, from[2]);
      m.renderOrder = 4;
      beams.add(m);
    }
  }
  group.add(beams);
  // dust motes drifting in the light
  const mp = new Float32Array(motes * 3), mc = new Float32Array(motes * 3), base = [], up = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3();
  side.crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
  up.crossVectors(side, d).normalize();
  for (let k = 0; k < motes; k++) {
    const along = length * (0.08 + r() * 0.75), lane = Math.floor(r() * n);
    base.push({ along, a: (r() - 0.5) * width * 0.8 + (lane - (n - 1) / 2) * spread, b: (r() - 0.5) * width * 0.8, ph: r() * TAU, sp: 0.15 + r() * 0.3, tw: 0.5 + r() * 1.5 });
  }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3).setUsage(THREE.DynamicDrawUsage));
  mg.setAttribute('color', new THREE.BufferAttribute(mc, 3).setUsage(THREE.DynamicDrawUsage));
  const dust = new THREE.Points(mg, new THREE.PointsMaterial({ size: 0.9, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color }));
  dust.frustumCulled = false; dust.renderOrder = 5;
  group.add(dust);
  const moveDust = (t) => {
    base.forEach((m, k) => {
      const w = t * m.sp + m.ph;
      out.set(from[0], from[1], from[2]).addScaledVector(d, m.along + Math.sin(w * 0.7) * 3)
        .addScaledVector(side, m.a + Math.sin(w) * 2.5).addScaledVector(up, m.b + Math.cos(w * 1.3) * 2.5);
      mp[k * 3] = out.x; mp[k * 3 + 1] = out.y; mp[k * 3 + 2] = out.z;
      const v = 0.35 + 0.65 * Math.max(0, Math.sin(t * m.tw + m.ph));
      mc[k * 3] = mc[k * 3 + 1] = mc[k * 3 + 2] = v;
    });
    mg.attributes.position.needsUpdate = true; mg.attributes.color.needsUpdate = true;
  };
  moveDust(0);
  return { beams, mat, dust, update(t) { mat.opacity = opacity * (0.85 + 0.15 * Math.sin(t * 0.7)); moveDust(t); } };
}

// ---------- window panes painted on a canvas (day or night), with optional falling snow ----------
export function paneWindow(group, { x, y, z, w, h, ry = 0, sky, frame = 0xf7f4ee, snow = 0, sill = true, depth = 3 }) {
  const cw = 512, ch = Math.round((512 * h) / w);
  const base = TX.makeCanvas(cw, ch);
  sky(base.getContext('2d'), cw, ch);
  const live = snow ? TX.makeCanvas(cw, ch) : base;
  const tex = TX.toTexture(live, { wrap: false });
  const win = new THREE.Group();
  win.position.set(x, y, z); win.rotation.y = ry;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }));
  win.add(glass);
  // the frame: four sides and a cross of glazing bars
  const fm = new THREE.MeshStandardMaterial({ color: frame, roughness: 0.5 });
  const bar = (bw, bh, bx, by, bd = depth) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), fm); m.position.set(bx, by, bd / 2 - 0.4); m.castShadow = true; m.receiveShadow = true; win.add(m); };
  const fw = Math.max(2.4, w * 0.04);
  bar(w + 2 * fw, fw, 0, h / 2 + fw / 2); bar(w + 2 * fw, fw, 0, -h / 2 - fw / 2);
  bar(fw, h, -w / 2 - fw / 2, 0); bar(fw, h, w / 2 + fw / 2, 0);
  bar(fw * 0.5, h, 0, 0, depth * 0.6); bar(w, fw * 0.5, 0, h * 0.1, depth * 0.6);
  if (sill) { const s = new THREE.Mesh(new THREE.BoxGeometry(w + 4 * fw, 1.6, 9), fm); s.position.set(0, -h / 2 - fw - 0.8, 4); s.castShadow = true; s.receiveShadow = true; win.add(s); }
  group.add(win);
  const flakes = [];
  const r = rng(91);
  for (let i = 0; i < snow; i++) flakes.push({ x: r() * cw, y: r() * ch, s: 1 + r() * 2.6, v: 14 + r() * 30, ph: r() * TAU });
  let acc = 0;
  const out = {
    group: win, sillY: y - h / 2 - fw - 0.8 + 0.8,
    update(dt, t) {
      if (!snow) return;
      acc += dt;
      if (acc < 1 / 20) return;
      const step = acc; acc = 0;
      const g = live.getContext('2d');
      g.drawImage(base, 0, 0);
      g.fillStyle = 'rgba(255,255,255,0.9)';
      for (const f of flakes) {
        f.y += f.v * step; f.x += Math.sin(t * 0.8 + f.ph) * 8 * step;
        if (f.y > ch + 4) { f.y = -4; f.x = r() * cw; }
        g.globalAlpha = 0.45 + 0.4 * (f.s / 3.6);
        g.beginPath(); g.arc(f.x, f.y, f.s, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      tex.needsUpdate = true;
    },
  };
  return out;
}

// a bright summer morning: sky, a soft sun glow, leaves of the tree outside
export function daySky(seed = 5) {
  return (g, w, h) => {
    const r = rng(seed);
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#8fd0f5'); s.addColorStop(0.7, '#d6f0fb'); s.addColorStop(1, '#fff6dc');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * 0.25, h * 0.2, 0, w * 0.25, h * 0.2, w * 0.45);
    sun.addColorStop(0, 'rgba(255,250,225,1)'); sun.addColorStop(0.2, 'rgba(255,244,205,0.7)'); sun.addColorStop(1, 'rgba(255,244,205,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    // a few clouds
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 3; k++) { const cx = w * (0.45 + k * 0.2), cy = h * (0.25 + r() * 0.2); for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(cx + (j - 2) * w * 0.03, cy + Math.sin(j) * h * 0.02, w * 0.045, h * 0.05, 0, 0, TAU); g.fill(); } }
    // leaves hanging into the top corners
    for (const [cx, cy, n] of [[w * 0.95, 0, 40], [w * 0.05, -h * 0.05, 26]]) {
      for (let k = 0; k < n; k++) {
        const a = r() * TAU, d = r() * w * 0.22;
        g.fillStyle = ['#4f9a4a', '#6cb35a', '#3d7f3f', '#86c46a'][k % 4];
        g.globalAlpha = 0.85;
        g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.abs(Math.sin(a)) * d * 0.9, w * 0.035, h * 0.03, a, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
    // the far garden hedge along the bottom
    g.fillStyle = '#7fbf6a';
    for (let x = 0; x < w; x += w * 0.04) { g.beginPath(); g.arc(x, h * 1.02, w * 0.05, 0, TAU); g.fill(); }
  };
}

// a summer evening: the sun just down, an orange-to-violet sky, a thin moon, trees and roofs in silhouette
export function duskSky(seed = 7) {
  return (g, w, h) => {
    const r = rng(seed);
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#3a3f86'); s.addColorStop(0.45, '#9a5aa0'); s.addColorStop(0.8, '#f28a5a'); s.addColorStop(1, '#ffc66e');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 25; k++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; g.fillRect(r() * w, r() * h * 0.35, 1.5, 1.5); }
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(w * 0.72, h * 0.2, w * 0.05, 0, TAU); g.fill();
    g.fillStyle = '#4a4890'; g.beginPath(); g.arc(w * 0.74, h * 0.19, w * 0.045, 0, TAU); g.fill();
    // trees and roofs against the glow
    g.fillStyle = '#2a2448';
    for (let x = -20; x < w + 40; x += w * 0.09) { const th = h * (0.18 + r() * 0.14); g.beginPath(); g.ellipse(x, h - th * 0.6, w * 0.06, th, 0, 0, TAU); g.fill(); }
    for (let x = 0; x < w; x += w * 0.22) { const bh = h * (0.12 + r() * 0.08); g.fillRect(x, h - bh, w * 0.16, bh); g.beginPath(); g.moveTo(x - 4, h - bh); g.lineTo(x + w * 0.08, h - bh - h * 0.07); g.lineTo(x + w * 0.16 + 4, h - bh); g.fill(); if (r() < 0.8) { g.fillStyle = '#ffcf6a'; g.fillRect(x + w * 0.05, h - bh * 0.7, w * 0.03, bh * 0.25); g.fillStyle = '#2a2448'; } }
  };
}

// a winter night: deep blue sky, stars, the moon, snowy roofs across the street with lit windows
export function nightSky(seed = 9) {
  return (g, w, h) => {
    const r = rng(seed);
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#0a1430'); s.addColorStop(0.65, '#1d3466'); s.addColorStop(1, '#3a5590');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.fillRect(r() * w, r() * h * 0.6, 1 + r() * 1.5, 1 + r() * 1.5); }
    const mx = w * 0.78, my = h * 0.22, mr = w * 0.055;
    const glow = g.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 4);
    glow.addColorStop(0, 'rgba(220,230,255,0.55)'); glow.addColorStop(1, 'rgba(220,230,255,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4f2e6'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    g.fillStyle = 'rgba(200,200,190,0.5)'; for (const [a, b, c] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [-0.05, 0.35, 0.12]]) { g.beginPath(); g.arc(mx + a * mr, my + b * mr, c * mr, 0, TAU); g.fill(); }
    // roofs across the street
    let x = -10;
    while (x < w) {
      const bw = w * (0.12 + r() * 0.12), bh = h * (0.18 + r() * 0.16), top = h - bh;
      g.fillStyle = '#16213d'; g.fillRect(x, top, bw, bh);
      g.fillStyle = '#e9eef8'; g.beginPath(); g.moveTo(x - 4, top + 2); g.lineTo(x + bw / 2, top - h * 0.08); g.lineTo(x + bw + 4, top + 2); g.closePath(); g.fill();
      g.fillStyle = '#16213d'; g.beginPath(); g.moveTo(x + 4, top + 4); g.lineTo(x + bw / 2, top - h * 0.06); g.lineTo(x + bw - 4, top + 4); g.closePath(); g.fill();
      g.fillStyle = '#e9eef8'; g.fillRect(x + bw * 0.7, top - h * 0.1, bw * 0.08, h * 0.07);
      for (let k = 0; k < 3; k++) if (r() < 0.7) { g.fillStyle = r() < 0.6 ? '#ffd27a' : '#ffb35c'; g.fillRect(x + bw * (0.18 + k * 0.26), top + bh * 0.35, bw * 0.12, bh * 0.18); }
      x += bw + w * 0.02;
    }
    // snow on the ground and frost creeping in at the corners
    g.fillStyle = '#e9eef8'; g.fillRect(0, h * 0.94, w, h * 0.06);
    for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
      const f = g.createRadialGradient(cx, cy, 0, cx, cy, w * 0.22);
      f.addColorStop(0, 'rgba(235,245,255,0.75)'); f.addColorStop(1, 'rgba(235,245,255,0)');
      g.fillStyle = f; g.fillRect(0, 0, w, h);
    }
  };
}

// ---------- fairy lights: bulbs on a wire through a list of points, sagging between them ----------
const FAIRY = [0xffd59a, 0xffd59a, 0xff7a6a, 0xffd59a, 0x8fe8a0, 0xffd59a, 0x8cc8ff, 0xffe066];
export class FairyLights {
  constructor(group, points, { sag = 2, per = 6, bulb = 0.55, halo = 5, seed = 4, wire = 0x2a3a2c, colors = FAIRY } = {}) {
    const pts = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = new THREE.Vector3(...points[i]), b = new THREE.Vector3(...points[i + 1]);
      for (let k = 0; k < per; k++) { const u = k / per, p = a.clone().lerp(b, u); p.y -= sag * 4 * u * (1 - u); pts.push(p); }
    }
    pts.push(new THREE.Vector3(...points[points.length - 1]));
    const curve = new THREE.CatmullRomCurve3(pts);
    const wireM = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 3, 0.12, 4, false), new THREE.MeshStandardMaterial({ color: wire, roughness: 0.7 }));
    group.add(wireM);
    // bulbs every so often along the wire, hanging just below it
    const r = rng(seed), n = Math.max(2, Math.round(curve.getLength() / 3.2));
    this.n = n;
    this.base = new Float32Array(n * 3);
    this.ph = new Float32Array(n);
    this.sp = new Float32Array(n);
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(bulb, 8, 6).scale(1, 1.35, 1), new THREE.MeshBasicMaterial({ color: hdr() }), n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const p = curve.getPointAt((i + 0.5) / n);
      p.y -= bulb * 1.2;
      pos.set([p.x, p.y, p.z], i * 3);
      c.set(colors[i % colors.length]);
      this.base.set([c.r, c.g, c.b], i * 3);
      col.set([c.r, c.g, c.b], i * 3);
      this.ph[i] = r() * TAU; this.sp[i] = 0.6 + r() * 1.8;
      m4.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(i, m4); im.setColorAt(i, c);
    }
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = false; im.receiveShadow = false;
    im.computeBoundingSphere();
    group.add(im);
    this.bulbs = im;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    this.halo = new THREE.Points(geo, new THREE.PointsMaterial({ size: halo, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
    this.halo.renderOrder = 5;
    group.add(this.halo);
    this.parts = [wireM, im, this.halo];
    this.c = c;
  }
  // a gentle twinkle: each bulb breathes at its own pace
  update(t) {
    const col = this.halo.geometry.attributes.color;
    for (let i = 0; i < this.n; i++) {
      const k = 0.55 + 0.45 * Math.sin(t * this.sp[i] + this.ph[i]);
      col.array[i * 3] = this.base[i * 3] * k; col.array[i * 3 + 1] = this.base[i * 3 + 1] * k; col.array[i * 3 + 2] = this.base[i * 3 + 2] * k;
    }
    col.needsUpdate = true;
  }
}

// a winter sunrise: pink and gold low in the sky, snowy roofs, smoke from a chimney
export function sunriseSky(seed = 3) {
  return (g, w, h) => {
    const r = rng(seed);
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#7fa6d8'); s.addColorStop(0.5, '#f4b7b0'); s.addColorStop(0.85, '#ffd79a'); s.addColorStop(1, '#fff1d0');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * 0.3, h * 0.8, 0, w * 0.3, h * 0.8, w * 0.35);
    sun.addColorStop(0, 'rgba(255,240,200,1)'); sun.addColorStop(0.15, 'rgba(255,220,160,0.7)'); sun.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    let x = -10;
    while (x < w) {
      const bw = w * (0.14 + r() * 0.1), bh = h * (0.16 + r() * 0.12), top = h - bh;
      g.fillStyle = '#8a7f98'; g.fillRect(x, top, bw, bh);
      g.fillStyle = '#f6f4f8'; g.beginPath(); g.moveTo(x - 4, top + 2); g.lineTo(x + bw / 2, top - h * 0.07); g.lineTo(x + bw + 4, top + 2); g.closePath(); g.fill();
      if (r() < 0.5) { g.fillStyle = 'rgba(255,255,255,0.6)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + bw * 0.75 + k * 3, top - h * 0.12 - k * h * 0.05, 4 + k * 2, 0, TAU); g.fill(); } }
      x += bw + w * 0.03;
    }
  };
}

// a fireplace: bricks, logs, a mantel with a garland and stockings, and a fire that flickers and lights the room
export class Fireplace {
  constructor(M, group, { x, z, ry = 0, w = 110, h = 86, light = 16000, stockings = [0xd9472b, 0x2fae5a, 0x2f6fe0, 0xf2c230] }) {
    this.root = new THREE.Group(); this.root.position.set(x, 0, z); this.root.rotation.y = ry; group.add(this.root);
    const place = new THREE.Group(); place.scale.set(w / 110, h / 86, 1); place.userData.live = true; this.root.add(place);
    M.place('living/fireplace', 0, 0, 0, { parent: place });
    M.place('living/garland', 0, h + 4.2, 19.4, { parent: this.root, scale: w / 110 });
    M.many('living/stocking', stockings.map((color, k) => ({ x: -w / 2 + 10 + k * ((w - 20) / Math.max(1, stockings.length - 1)) - 2, y: h - 0.5, z: 21.5, rz: k % 2 ? 0.05 : -0.05, color })), { parent: this.root });
    const ow = w * 0.5, oh = h * 0.55;
    this.flames = [];
    const fc = TX.makeCanvas(64, 128), f = fc.getContext('2d');
    const gr = f.createRadialGradient(32, 100, 2, 32, 80, 60); gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.3, 'rgba(255,190,80,0.95)'); gr.addColorStop(0.7, 'rgba(240,90,30,0.6)'); gr.addColorStop(1, 'rgba(200,40,10,0)');
    f.fillStyle = gr; f.beginPath(); f.moveTo(32, 2); f.quadraticCurveTo(64, 80, 50, 120); f.lineTo(14, 120); f.quadraticCurveTo(0, 80, 32, 2); f.fill();
    const flameTex = TX.toTexture(fc, { wrap: false });
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: hdr(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.position.set((k - 2) * ow * 0.14, 12, 12); m.scale.set(10, 20, 1); this.root.add(m);
      this.flames.push({ m, ph: k * 1.7, s: 0.8 + (k % 2) * 0.3 });
    }
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff9a40, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.glow.position.set(0, 16, 16); this.glow.scale.set(ow * 2.4, oh * 1.8, 1); this.root.add(this.glow);
    this.light = new THREE.PointLight(0xff9a4a, light, 0, 2); this.light.position.set(0, 22, 26); this.root.add(this.light);
    this.base = light;
  }
  update(t) {
    const k = 0.82 + 0.1 * Math.sin(t * 13) + 0.08 * Math.sin(t * 23 + 1.3);
    this.light.intensity = this.base * k;
    this.glow.material.opacity = 0.5 * k;
    for (const f of this.flames) { const s = f.s * (0.85 + 0.2 * Math.sin(t * 9 + f.ph) + 0.1 * Math.sin(t * 21 + f.ph * 2)); f.m.scale.set(10 * (0.9 + 0.1 * Math.sin(t * 7 + f.ph)), 20 * s, 1); f.m.position.y = 6 + 10 * s; }
  }
}

// a Christmas tree with baubles, a star, fairy lights spiralling round and presents underneath
export class ChristmasTree {
  constructor(M, group, { x, z, h = 110, seed = 6 }) {
    const r = rng(seed);
    this.root = new THREE.Group(); this.root.position.set(x, 0, z); group.add(this.root);
    M.place('xmas/xmastree', 0, 0, 0, { parent: this.root, scale: h / 37 });
    const sc = TX.makeCanvas(64), sg = sc.getContext('2d'); sg.fillStyle = '#ffd34a'; sg.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 12 : 30; sg.lineTo(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr); } sg.fill();
    const star = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: TX.toTexture(sc, { wrap: false }), color: hdr(2.4), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })); star.position.y = h * 0.93 + 5; star.userData.live = true; this.root.add(star); this.star = star;
    // fairy lights round the tree in a spiral
    const pts = [];
    for (let k = 0; k <= 60; k++) { const u = k / 60, y = h * 0.14 + u * h * 0.74, rad = (1 - u * 0.92) * h * 0.37 + 1; const a = u * TAU * 4; pts.push([x + Math.cos(a) * rad, y, z + Math.sin(a) * rad]); }
    this.lights = new FairyLights(group, pts, { sag: 0, per: 1, bulb: 0.55, halo: 5, seed: seed + 3, wire: 0x1f3a24 });
    // presents
    const wrap = [0xd9262b, 0x2f6fe0, 0x2fae5a, 0xf2c230, 0x8a55c9], gifts = [], bows = [];
    wrap.forEach((color, k) => {
      const w = 12 + r() * 8, ht = 8 + r() * 8, d = 10 + r() * 6, a = k * 1.15 + 0.2, rr = h * 0.33, ry = r() * 1.5, px = Math.cos(a) * rr, pz = Math.sin(a) * rr + 6;
      gifts.push({ x: px, z: pz, ry, sx: w / 6, sy: ht, sz: d / 6, color }); bows.push({ x: px, y: ht, z: pz, ry, s: 1.3 });
    });
    M.many('gear/gift', gifts, { parent: this.root }); M.many('gear/bow', bows, { parent: this.root });
  }
  update(t) { this.lights.update(t); this.star.rotation.y = Math.sin(t * 0.5) * 0.4; }
}

// a snowy afternoon: low grey-blue sky, snow on the hills, dark firs
export function snowSky(seed = 12) {
  return (g, w, h) => {
    const r = rng(seed);
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#56709f'); s.addColorStop(0.6, '#a6badb'); s.addColorStop(1, '#e9eef6');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4f7fb';
    g.beginPath(); g.moveTo(0, h * 0.78); g.quadraticCurveTo(w * 0.25, h * 0.62, w * 0.47, h * 0.74); g.quadraticCurveTo(w * 0.75, h * 0.58, w, h * 0.72); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#2f3f5a';
    for (let k = 0; k < 7; k++) { const x = r() * w, th = h * (0.1 + r() * 0.12), base = h * (0.8 + r() * 0.06); g.beginPath(); g.moveTo(x, base - th); g.lineTo(x - th * 0.32, base); g.lineTo(x + th * 0.32, base); g.fill(); }
  };
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
// ---------- a cat: sits at the back, watches the leader, swishes its tail, blinks ----------
export class Cat {
  constructor(M, group, { x, y = 0, z, ry = 0, size = 40, seed = 2 }) {
    this.root = new THREE.Group();
    this.root.position.set(x, y, z); this.root.rotation.y = ry; this.root.scale.setScalar(size / 40);
    M.place('home/catbody', 0, 0, 0, { parent: this.root });
    // the head turns as a group; the eyes squash to blink
    this.head = new THREE.Group(); this.head.position.set(3.4, 30.5, 0); this.root.add(this.head);
    M.place('home/cathead', 0, 0, 0, { parent: this.head });
    this.eyes = new THREE.Group(); this.eyes.position.y = 1.6; this.head.add(this.eyes);
    M.place('home/cateyes', 0, -1.6, 0, { parent: this.eyes });
    // the tail: a chain of joints curling round the side, updated each frame
    this.tail = M.many('home/cattail', Array.from({ length: 12 }, () => ({ x: 0, z: 0 })), { parent: this.root }); this.tail.frustumCulled = false;
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.s = new THREE.Vector3();
    group.add(this.root);
    this.r = rng(seed);
    this.blinkAt = 2; this.look = 0; this.world = new THREE.Vector3();
  }
  // lookAt: a world x/z the cat watches (the leader); excite makes the tail busier
  update(t, dt, lookAt = null, excite = 0) {
    if (lookAt) {
      this.world.set(lookAt.x, 0, lookAt.z);
      this.root.worldToLocal(this.world);
      const want = clamp(Math.atan2(-this.world.z, this.world.x), -0.9, 0.9);
      this.look += (want - this.look) * (1 - Math.exp(-3 * dt));
    }
    this.head.rotation.set(0, this.look, Math.sin(t * 0.6) * 0.06);
    // blink now and then
    if (t > this.blinkAt) { this.blinkAt = t + 2.5 + this.r() * 4; this.blinkT = t; }
    const b = this.blinkT != null ? clamp((t - this.blinkT) / 0.18, 0, 1) : 1;
    this.eyes.scale.y = b < 1 ? Math.max(0.08, Math.abs(1 - 2 * b)) : 1;
    // tail: out behind, curling up and round, the tip flicking
    const sw = Math.sin(t * (1.4 + excite * 2.2)) * (0.35 + excite * 0.4);
    let px = -10.5, py = 3.2, pz = 2, a = Math.PI * 0.8;
    for (let i = 0; i < 12; i++) {
      a -= 0.15 + sw * 0.035 * i;
      const k = 1 - Math.max(0, i - 7) * 0.07, up = i > 8 ? (i - 8) * 0.35 * (1 + sw * 0.6) : -0.08;
      this.b.set(Math.cos(a), up, Math.sin(a)).normalize();
      this.m4.compose(this.a.set(px, py, pz), this.q.setFromUnitVectors(X_AXIS, this.b), this.s.set(1, k, k));
      this.tail.setMatrixAt(i, this.m4);
      px += this.b.x * 2.4; py += this.b.y * 2.4; pz += this.b.z * 2.4;
    }
    this.tail.instanceMatrix.needsUpdate = true;
  }
}

// ---------- a patch of sunlight on the floor, the window's shape thrown along the light ----------
// corners: the window's four corners in world space; sun: towards the sun; y: the floor height.
export function sunPatch(group, { corners, sun, y = 0.1, panes = [2, 2], color = 0xffd9a0, opacity = 0.32 }) {
  const d = new THREE.Vector3(...sun).normalize();
  const pts = corners.map(([x, wy, z]) => { const t = (wy - y) / d.y; return new THREE.Vector3(x - d.x * t, y, z - d.z * t); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
  const c = TX.makeCanvas(256), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  g.filter = 'blur(5px)';
  const [nx, ny] = panes, bw = 14;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x0 = 12 + i * (232 / nx) + (i ? bw / 2 : 0), y0 = 12 + j * (232 / ny) + (j ? bw / 2 : 0);
    g.fillStyle = '#fff'; g.fillRect(x0, y0, 232 / nx - bw / 2 - (i ? 0 : 0), 232 / ny - bw / 2);
  }
  g.filter = 'none';
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: TX.toTexture(c, { wrap: false }), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.renderOrder = 1;
  group.add(m);
  return m;
}

// ---------- a dog asleep on its bed: breathes, twitches an ear, thumps its tail when it's exciting ----------
export class Dog {
  constructor(M, group, { x, y = 0, z, ry = 0, size = 30 }) {
    const k = size / 30;
    this.root = new THREE.Group(); this.root.position.set(x, y, z); this.root.rotation.y = ry; this.root.scale.setScalar(k); this.root.userData.live = true;
    M.place('living/dogbed', 0, 0, 0, { parent: this.root });
    this.body = M.place('living/dogbody', 0, 2.2, 0, { parent: this.root });
    // the head rests on the front paws
    this.head = new THREE.Group(); this.head.position.set(11.4, 10.2, 3.2); this.head.rotation.order = 'YXZ'; this.root.add(this.head);
    M.place('living/doghead', 0, 0, 0, { parent: this.head });
    this.ears = [-1, 1].map((k) => { const e = M.place('living/dogear', -1.2, 2.4, k * 3.9, { parent: this.head }); e.rotation.x = -k * 0.42; return e; });
    this.tail = new THREE.Group(); this.tail.position.set(-13.5, 8.2, 6); this.root.add(this.tail);
    M.place('living/dogtail', 0, 0, 0, { parent: this.tail });
    this.tail.rotation.y = -0.9;
    group.add(this.root);
    this.wag = 0;
  }
  update(t, dt, excite = 0) {
    // slow breathing, an ear that twitches now and then, a happy tail when the crowd cheers
    this.body.scale.y = 1 + 0.035 * Math.sin(t * 1.6);
    this.head.rotation.z = -0.06 + 0.03 * Math.sin(t * 1.6 - 0.5);
    this.ears[0].rotation.z = Math.max(0, Math.sin(t * 0.7) - 0.92) * 6;
    this.wag += ((excite > 0.5 ? 1 : 0) - this.wag) * (1 - Math.exp(-3 * dt));
    this.tail.rotation.y = -0.9 + this.wag * 0.5 * Math.sin(t * 14);
  }
}

// ---------- podiums for the medal ceremony, built from whatever the room has to hand ----------
// Returns { group, tops: [{x, y, z}] by place (0 = gold) }. The podium faces +z, gold in the middle.
const POD_X = [0, -6.8, 6.8], POD_H = [4.6, 3.4, 2.4];
export function podium(K, style = 'blocks') {
  const group = new THREE.Group(), r = rng(31);
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  const phys = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, clearcoat: 0.6, ...extra });
  // a big painted number on the front of each step
  const label = (place, x, y, z, w = 4.4, col = '#1f1a17') => {
    const c = TX.makeCanvas(128), g = c.getContext('2d');
    g.fillStyle = col; g.font = '112px "Lilita One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(place + 1), 64, 70);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, w * 0.55), new THREE.MeshBasicMaterial({ map: TX.toTexture(c, { wrap: false }), transparent: true, depthWrite: false, toneMapped: false }));
    m.position.set(x, y, z); m.renderOrder = 2; group.add(m);
  };
  const tops = [], built = [], M = K.M, size = (path, k) => { const b = model(path).boundingBox; return b.max[k] - b.min[k]; };
  for (let p = 0; p < 3; p++) {
    const x = POD_X[p], H = POD_H[p];
    let top = H;
    switch (style) {
      case 'shoebox': {
        const cols = [[0xf2c230, 0xd9472b], [0xd9dde3, 0x2f6fe0], [0xcd7f45, 0xf7f2e8]][p];
        built.push({ geo: M.box(6, H - 0.5, 6, 0.08), color: cols[0], rough: 0.7, code: S.card, pos: [x, (H - 0.5) / 2, 0] }, { geo: M.box(6.4, 1.1, 6.4, 0.14), color: cols[1], rough: 0.6, code: S.card, pos: [x, H - 0.55, 0] });
        label(p, x, H / 2 - 0.4, 3.06, 4.4);
        break;
      }
      case 'float': {
        // an inflatable raft: puffy striped tubes in pool-toy colours
        const cols = [0xff6f9a, 0xffd23a, 0x5fc9f0];
        const c = TX.makeCanvas(64, 16), g = c.getContext('2d');
        for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#' + cols[p].toString(16).padStart(6, '0'); g.fillRect(k * 8, 0, 8, 16); }
        const mat = phys(0xffffff, { map: TX.toTexture(c, { repeat: [1, 1] }), roughness: 0.25, clearcoat: 1 });
        const m = add(new THREE.CylinderGeometry(3.2, 3.4, H, 24), mat, x, H / 2, 0);
        const rim = add(new THREE.TorusGeometry(3.2, 0.55, 10, 28).rotateX(Math.PI / 2), phys(0xffffff, { roughness: 0.2, clearcoat: 1 }), x, H, 0);
        void m; void rim;
        label(p, x, H / 2, 3.45, 4.4, '#ffffff');
        if (p === 0) add(new THREE.TorusGeometry(13.5, 1.7, 14, 48).rotateX(Math.PI / 2), phys(0xffffff, { map: TX.toTexture(c, { repeat: [6, 1] }), roughness: 0.25, clearcoat: 1 }), 0, 0.6, 0);
        top = H + 0.5;
        break;
      }
      case 'books': {
        const n = Math.round(H / 0.95), list = [];
        for (let k = 0; k < n; k++) list.push({ x: x + (r() - 0.5) * 0.4, y: (k * H) / n, z: (r() - 0.5) * 0.4, ry: Math.PI / 2 + (r() - 0.5) * 0.15, sx: 0.235, sy: H / n / 2.6, sz: 0.39, color: BOOKS[(k * 3 + p) % BOOKS.length] });
        M.many('gear/booklie', list, { parent: group });
        label(p, x, H / 2, 3.35, 4.2, '#fff6dc');
        break;
      }
      case 'cushions': {
        const cols = [[0xd9a73a, 0xc4655a], [0x2f6b6b, 0x9fd1c4], [0xc4655a, 0xf2e3c4]][p], n = p === 0 ? 3 : 2, t = H / n;
        // squashed flat under the weight; a board on top to stand on
        M.many('living/cushion40', Array.from({ length: n }, (_, k) => ({ x, y: t * (k + 0.5) - 0.15, z: 0, ry: (r() - 0.5) * 0.2, sx: 0.165, sy: t / 11.4, sz: 0.165, color: cols[k % 2] })), { parent: group });
        label(p, x, H / 2, 3.5, 4.2, '#fff6dc');
        break;
      }
      case 'gifts': {
        M.many('gear/gift', [{ x, z: 0, sy: H, sx: 1, sz: 1, color: [0xd9262b, 0x2f6fe0, 0x2fae5a][p] }], { parent: group });
        label(p, x - 1.7, H / 2, 3.08, 3, '#fff6dc');
        break;
      }
      case 'biscuits': {
        const n = Math.round(H / 0.92);
        M.many('kitchen/cookie1', Array.from({ length: n }, (_, k) => ({ x: x + (r() - 0.5) * 0.4, y: (k * H) / n, z: (r() - 0.5) * 0.4, ry: r() * 6, sx: 6.4 / size('kitchen/cookie1', 'x'), sy: H / n / size('kitchen/cookie1', 'y'), sz: 6.4 / size('kitchen/cookie1', 'z') })), { parent: group });
        label(p, x, H / 2, 3.5, 3.4, '#5a3220');
        break;
      }
      case 'sugar': {
        const n = Math.round(H / 1.5), cubes = [];
        for (let k = 0; k < n; k++) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) cubes.push({ x: x - 0.78 + i * 1.56 + (r() - 0.5) * 0.08, y: k * 1.5, z: -0.78 + j * 1.56 + (r() - 0.5) * 0.08 });
        M.many('gear/sugar', cubes, { parent: group });
        top = n * 1.5;
        label(p, x, top / 2, 1.66, 2.8);
        if (p === 0) add(new THREE.CylinderGeometry(14, 11, 0.6, 40), phys(0xf7f4ee, { roughness: 0.2, clearcoat: 1 }), 0, -0.3, 0);
        break;
      }
      case 'boxes': {
        const ry = (r() - 0.5) * 0.12;
        built.push({ geo: M.box(6.4, H, 6.4, 0.08), color: 0xc69a62, rough: 0.9, code: S.card, pos: [x, H / 2, 0], rot: [0, ry, 0] }, { geo: M.box(1.3, H + 0.05, 6.45, 0.05), color: 0xe0c080, rough: 0.35, pos: [x, H / 2, 0], rot: [0, ry, 0] });
        label(p, x, H / 2, 3.35, 4.2);
        break;
      }
      case 'tins': {
        const n = p === 0 ? 2 : 1, t = H / n, k0 = ['x', 'y', 'z'].map((k) => size('garage/canshut', k));
        M.many('garage/canshut', Array.from({ length: n }, (_, k) => ({ x, y: t * k, z: 0, ry: r() * 6, sx: 6.2 / k0[0], sy: t / k0[1], sz: 6.2 / k0[2], color: [0xd9472b, 0x2f6fe0, 0xf2c230, 0x2fae5a][(p + k) % 4] })), { parent: group });
        label(p, x, H / 2, 3.2, 3.6, '#ffffff');
        break;
      }
      case 'bricks': {
        const n = Math.round(H / 1.1), h = H / n;
        for (let k = 0; k < n; k++) for (let i = 0; i < 2; i++) built.push({ geo: M.box(k % 2 ? 6.4 : 3.1, h - 0.05, k % 2 ? 3.1 : 6.4, 0.12), color: [0xa8513a, 0xb55e44, 0x9a4a36][(k + i) % 3], rough: 0.85, code: S.stone, pos: [x + (k % 2 ? 0 : (i - 0.5) * 3.2), h * (k + 0.5), k % 2 ? (i - 0.5) * 3.2 : 0] });
        label(p, x, H / 2, 3.35, 3.6, '#fff6dc');
        break;
      }
      default: {
        // letter blocks
        const s = p === 0 ? H / 2 : H;
        const n = p === 0 ? 2 : 1;
        for (let k = 0; k < n; k++) { const b = letterBlock([String(p + 1)], s, 40 + p * 3 + k); b.position.set(x, s * (k + 0.5), 0); b.rotation.y = (r() - 0.5) * 0.2; group.add(b); }
        break;
      }
    }
    tops[p] = { x, y: top, z: 0 };
  }
  if (built.length) M.build(built, { parent: group });
  return { group, tops };
}

// ---------- baking: one draw call per material for all the still things in a room ----------
// Merges every plain mesh under `root` that shares a material (and shadow flags) into one mesh. Anything
// that moves is left alone: mark it (or a parent) with userData.live = true. Instanced meshes, sprites,
// points, lights and meshes with several materials are never touched.
export function bakeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const live = (o) => { for (let p = o; p && p !== root; p = p.parent) if (p.userData.live) return true; return false; };
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.morphTargetInfluences || o.geometry.attributes.aCol || live(o)) return;
    const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  const m4 = new THREE.Matrix4();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((o) => {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
      g.clearGroups();
      return g;
    });
    // all of them need the same attributes to merge; vertex colours only when every part has them
    const hasColor = geos.every((g) => g.attributes.color);
    if (!hasColor) for (const g of geos) if (g.attributes.color) g.deleteAttribute('color');
    const merged = BufferGeometryUtils.mergeGeometries(geos, false);
    if (!merged) continue;
    const first = list[0];
    const mesh = new THREE.Mesh(merged, first.material);
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder;
    root.add(mesh);
    for (const o of list) { o.parent.remove(o); o.geometry.dispose(); }
  }
  return root;
}

// ---------- small helpers ----------
function mergeGeos(list) {
  const geos = list.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; });
  return mergeBuffer(geos);
}
function colorMerge(pairs) {
  const geos = pairs.map(([g, col]) => {
    const n = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(col), cnt = n.attributes.position.count, a = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) a.set([c.r, c.g, c.b], i * 3);
    n.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return n;
  });
  return mergeBuffer(geos);
}
function mergeBuffer(geos) {
  let n = 0;
  for (const g of geos) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const key of Object.keys(geos[0].attributes)) {
    const size = geos[0].attributes[key].itemSize, arr = new Float32Array(n * size);
    let o = 0;
    for (const g of geos) { arr.set(g.attributes[key].array, o); o += g.attributes[key].array.length; }
    out.setAttribute(key, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingSphere();
  return out;
}
