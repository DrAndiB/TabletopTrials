// Playroom props shared by every venue: kid-painted cardboard flag banners, letter blocks and crayons.
import * as THREE from '../vendor/three.bundle.js';
import { RoundedBoxGeometry } from '../vendor/three.bundle.js';
import * as TX from './textures.js';
import { rng, clamp, makeNoise2D } from './util.js';
import { drawFlag } from './flags.js';
import { countryByCode } from './data/countries.js';

const TAU = Math.PI * 2;

// ---------- floor ----------
export function floorMaterial({ base = 0xb8865a, dark = 0x7d5434, light = 0xd9b183, planks = 5, seed = 3, repeat = 8 } = {}) {
  const t = TX.woodTextures({ size: 1024, planks, base, dark, light, seed, ringFreq: 14, roughBase: 0.5, lacquer: 0.5 });
  for (const k of ['map', 'normalMap', 'roughnessMap']) t[k].repeat.set(repeat, repeat * 0.25);
  return new THREE.MeshStandardMaterial({ ...t, roughness: 0.55, envMapIntensity: 0.7 });
}

// ---------- kid-painted flag on cardboard ----------
// The flag is drawn cleanly, then re-sampled through a wobble so stripe edges look brushed, with
// streaky paint and a ragged unpainted margin of cardboard.
export function paintedFlagCanvas(code, width = 256, { seed = 1, margin = 0.06 } = {}) {
  const c = countryByCode(code);
  const W = Math.round(width), H = Math.round(width * Math.max(0.5, Math.min(c.ratio, 0.8)));
  const src = document.createElement('canvas'); src.width = W; src.height = H;
  // the flag keeps its own proportions inside a banner of moderate shape
  const fw = W * (1 - margin * 2), fh = Math.min(H * (1 - margin * 2.6), fw * c.ratio);
  const fx = (W - fw) / 2, fy = (H - fh) / 2;
  const sg = src.getContext('2d');
  sg.translate(fx, fy);
  drawFlag(sg, code, fw, fh);
  const sd = sg.getImageData(0, 0, W, H).data;
  const out = TX.makeCanvas(W, H);
  const n = makeNoise2D(seed * 31 + 7);
  const r = rng(seed);
  const card = [196, 158, 108];
  TX.paint(W, H, (x, y, u, v, o) => {
    // wobble the lookup: large slow waves plus a little fine jitter
    const wx = (n.fbm(u * 6, v * 6, 3, 64) - 0.5) * W * 0.018 + (n.noise(x * 0.4, y * 0.4) - 0.5) * 1.2;
    const wy = (n.fbm(u * 6 + 9, v * 6 + 3, 3, 64) - 0.5) * W * 0.018 + (n.noise(x * 0.4 + 50, y * 0.4) - 0.5) * 1.2;
    const sx = clamp(Math.round(x + wx), 0, W - 1), sy = clamp(Math.round(y + wy), 0, H - 1);
    const i = (sy * W + sx) * 4;
    // ragged edge of the painted area
    const ex = Math.min(x - fx, fx + fw - x), ey = Math.min(y - fy, fy + fh - y);
    const edge = Math.min(ex, ey) + (n.noise(x * 0.15, y * 0.15 + 20) - 0.5) * 5;
    // corrugated cardboard underneath
    const k = 0.9 + 0.1 * Math.sin(y * 0.9) * 0.5 + (n.noise(x * 0.8, y * 0.8 + 99) - 0.5) * 0.12;
    if (edge < 0) { o[0] = card[0] * k; o[1] = card[1] * k; o[2] = card[2] * k; return; }
    // paint streaks along the brush direction (horizontal), thinner near the edges
    const streak = 0.9 + 0.1 * (n.fbm(u * 3, v * 40, 2, 32)) + (n.noise(x * 0.9, y * 0.12) - 0.5) * 0.12;
    const thin = clamp(edge / 3, 0.55, 1);
    for (let ch = 0; ch < 3; ch++) o[ch] = clamp(sd[i + ch] * streak * thin + card[ch] * k * (1 - thin), 0, 255);
  }, out);
  void r;
  return out;
}

const flagTexCache = new Map();
export function paintedFlagTexture(code, width = 256, seed = 1) {
  const key = `${code}:${width}:${seed}`;
  if (!flagTexCache.has(key)) {
    const t = TX.toTexture(paintedFlagCanvas(code, width, { seed }), { wrap: false });
    t.userData.shared = true;
    flagTexCache.set(key, t);
    // a room uses a handful; the oldest go, so that a long session does not fill the memory with flags
    if (flagTexCache.size > 24) { const [k, old] = flagTexCache.entries().next().value; old.dispose(); flagTexCache.delete(k); }
  }
  return flagTexCache.get(key);
}

// A cardboard banner on two pencils, w units wide. Returns a Group standing on the floor, facing +z.
export function banner(code, w, { M, seed = 1, poleColor = 0xf2c230 }) {
  const tex = paintedFlagTexture(code, 256, seed);
  const h = w * (tex.image.height / tex.image.width);
  const g = new THREE.Group();
  // slightly bent board
  const geo = new THREE.PlaneGeometry(w, h, 12, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * Math.PI) * w * 0.035);
  geo.computeVertexNormals();
  const front = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide }));
  const poleH = h + 6;
  front.position.y = poleH - h / 2 - 0.3;
  front.castShadow = true; front.receiveShadow = true;
  g.add(front);
  M.many('gear/pole', [-1, 1].map((k) => ({ x: k * (w / 2 + 0.25), z: -0.3, sx: 1, sy: poleH / 15, sz: 1, ry: seed + k, color: poleColor })), { parent: g });
  g.userData.height = poleH;
  g.userData.stands = true;   // stands on whatever is under it (placement checks)
  return g;
}

// ---------- letter blocks and crayons ----------
const BLOCK_COLORS = ['#e23b2e', '#2f6fe0', '#f2c230', '#2fae5a', '#ef7d2c', '#8a55c9'];
const blockTex = new Map();
function letterTexture(letter, color) {
  const k = letter + color;
  if (blockTex.has(k)) return blockTex.get(k);
  const c = TX.makeCanvas(128), g = c.getContext('2d');
  g.fillStyle = '#f1dcb6'; g.fillRect(0, 0, 128, 128);
  // a hint of grain
  const r = rng(letter.charCodeAt(0));
  for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(150,105,60,${0.08 + r() * 0.1})`; g.lineWidth = 1 + r() * 2; const y = r() * 128; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + 4, 80, y - 4, 128, y + 2); g.stroke(); }
  g.strokeStyle = color; g.lineWidth = 9; g.strokeRect(12, 12, 104, 104);
  g.fillStyle = color; g.font = '84px "Lilita One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(letter, 64, 70);
  const t = TX.toTexture(c, { wrap: false });
  t.userData.shared = true;
  blockTex.set(k, t);
  return t;
}
let blockGeo = null;
// one canvas with six letter faces (3 x 2 cells) so a block is a single draw call
function blockAtlas(letters, seed) {
  const key = letters.join('') + ':' + seed;
  if (blockTex.has(key)) return blockTex.get(key);
  const S = 128, c = TX.makeCanvas(S * 3, S * 2), g = c.getContext('2d');
  const r = rng(seed);
  for (let i = 0; i < 6; i++) {
    const t = letterTexture(letters[i % letters.length], BLOCK_COLORS[(r() * BLOCK_COLORS.length) | 0]);
    g.drawImage(t.image, (i % 3) * S, Math.floor(i / 3) * S);
  }
  const tex = TX.toTexture(c, { wrap: false });
  tex.userData.shared = true;
  blockTex.set(key, tex);
  return tex;
}
function blockGeometry() {
  if (blockGeo) return blockGeo;
  const g = new RoundedBoxGeometry(1, 1, 1, 3, 0.08);
  // RoundedBoxGeometry keeps BoxGeometry's per-face groups and 0..1 UVs: move each face into its atlas cell
  const uv = g.attributes.uv;
  for (const [fi, grp] of g.groups.entries()) {
    const cx = fi % 3, cy = Math.floor(fi / 3);
    const idx = g.index;
    for (let k = grp.start; k < grp.start + grp.count; k++) {
      const v = idx ? idx.getX(k) : k;
      if (uv.getX(v) > 1.5) continue; // already moved
      uv.setXY(v, 10 + (cx + Math.min(1, Math.max(0, uv.getX(v)))) / 3, 10 + (1 - (cy + 1) / 2) + Math.min(1, Math.max(0, uv.getY(v))) / 2);
    }
  }
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) - 10, uv.getY(i) - 10);
  g.clearGroups();
  blockGeo = g;
  return g;
}
// a wooden alphabet block, edge `s`, letters on its sides
export function letterBlock(letters, s = 6, seed = 1) {
  const m = new THREE.Mesh(blockGeometry(), new THREE.MeshPhysicalMaterial({ map: blockAtlas(letters, seed), roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.4 }));
  m.scale.setScalar(s);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

const CRAYON = [0xd93a2b, 0x2c6fd6, 0xf1c232, 0x2ba150, 0xf07b23, 0x8b4fc7, 0xe36aa0, 0x5a3a24];
// a wax crayon lying along x, on y = 0
export function crayon(M, i, x, y, z, ry = 0, parent = undefined) { return M.place('gear/crayon', x, y, z, { ry, color: CRAYON[i % CRAYON.length], ...(parent && { parent }) }); }
