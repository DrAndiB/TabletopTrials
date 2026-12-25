// One player, one controller: a finger anywhere on the glass, the mouse, or a few keys.
//
// Every press goes into a queue on a real-time clock (the game maps it onto its own):
//   { k: 'down', side, t }                     a finger, the mouse button or a key goes down (side -1 | 1)
//   { k: 'up', side, t, dx, dy, dur, vx, vy }  the last one lets go
//   { k: 'swipe', dir, t }                     'left' | 'right' | 'up' | 'down', while the finger is moving
// and can be read as it is right now: `down`, `dx`, `dy` (how far the finger is from where it went down) and
// `steer()` / `lift()` (-1..1, sideways / up). Distances are in 1/360 of the screen's short side, so a phone
// and a tablet feel the same. Keys: space or up = press, left and right = press on that side and steer,
// up and down also trim, and every arrow is a swipe.
import { clamp } from './util.js';

const clock = () => performance.now() / 1000;
const SWIPE = 38, REST = 0.1;     // so far is a swipe; so long without moving, and the next one may go the same way
const WAY = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const KEYS = {
  Space: 0, Enter: 0, KeyW: 0, ArrowUp: 0, KeyS: 0, ArrowDown: 0,
  ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1,
};
const DIR = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };

export class Stick {
  constructor(root) {
    this.root = root;
    this.on = false;
    this.range = 60;             // a drag this long is full steering
    this.ptrs = new Map();
    this.keys = new Set();
    this.lastSide = 1;
    this.kx = 0; this.ky = 0;    // the arrows, eased towards full steering
    this.clear();
    const time = (e) => (e.timeStamp > 1e3 ? e.timeStamp : performance.now()) / 1000;
    root.addEventListener('pointerdown', (e) => {
      if (!this.on) return;
      e.preventDefault();
      try { root.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      this.press(e.pointerId, e.clientX, e.clientY, time(e));
    });
    root.addEventListener('pointermove', (e) => { if (this.on) { e.preventDefault(); this.move(e.pointerId, e.clientX, e.clientY, time(e)); } });
    for (const k of ['pointerup', 'pointercancel']) root.addEventListener(k, (e) => { if (this.on) { e.preventDefault(); this.release(e.pointerId, time(e)); } });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (!this.on || !(e.code in KEYS)) return;
      e.preventDefault();
      if (e.repeat || this.keys.has(e.code)) return;
      this.keyDown(e.code, time(e));
    });
    window.addEventListener('keyup', (e) => { if (this.keys.has(e.code)) this.keyUp(e.code, time(e)); });
    window.addEventListener('blur', () => this.clear());
  }

  enable(on) { this.on = on; this.root.classList.toggle('show', on); this.clear(); }
  clear() {
    this.q = [];
    this.ptrs?.clear(); this.keys?.clear();
    this.main = null; this.down = false; this.dx = 0; this.dy = 0; this.t0 = 0;
  }
  get unit() { return 360 / Math.max(1, Math.min(window.innerWidth, window.innerHeight)); }
  get count() { return this.ptrs.size + this.keys.size; }

  // ---- fingers and the mouse
  press(id, x, y, t = clock()) {
    const side = x < window.innerWidth / 2 ? -1 : 1;
    const p = { id, x0: x, y0: y, x, y, t0: t, lx: x, ly: y, lt: t, vx: 0, vy: 0, side, sx: x, sy: y, fx: x, fy: y, way: null };
    this.ptrs.set(id, p);
    if (this.main == null) { this.main = id; this.t0 = t; }
    this.lastSide = side;
    this.push({ k: 'down', side, t });
    this.sync();
  }
  move(id, x, y, t = clock()) {
    const p = this.ptrs.get(id);
    if (!p) return;
    const u = this.unit, dt = Math.max(1e-3, t - p.lt), mx = x - p.lx, my = y - p.ly;
    p.vx += (((x - p.lx) * u) / dt - p.vx) * 0.5; p.vy += (((y - p.ly) * u) / dt - p.vy) * 0.5;
    p.x = x; p.y = y; p.lx = x; p.ly = y; p.lt = t;
    // a swipe: this far from where the finger set off. However long the movement is, it is one swipe; without lifting, the
    // next one starts where the finger turns, or after a moment's rest
    if (p.way) {
      const [wx, wy] = WAY[p.way], on = mx * wx + my * wy, off = Math.abs(mx * wy) + Math.abs(my * wx);
      if (dt > REST) { p.way = null; p.sx = x - mx; p.sy = y - my; } else if (on >= off) { p.sx = x; p.sy = y; }
    }
    const sx = (x - p.sx) * u, sy = (y - p.sy) * u;
    if (Math.hypot(sx, sy) > SWIPE) {
      const dir = Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : sy > 0 ? 'down' : 'up';
      if (dir !== p.way) this.push({ k: 'swipe', dir, t });
      p.way = dir; p.sx = x; p.sy = y;
    }
    // the steering anchor follows a finger that has gone past full lock: turning back answers at once
    const R = this.range / u;
    p.fx = clamp(p.fx, x - R, x + R); p.fy = clamp(p.fy, y - R, y + R);
    this.sync();
  }
  release(id, t = clock()) {
    const p = this.ptrs.get(id);
    if (!p) return;
    this.ptrs.delete(id);
    const u = this.unit, still = t - p.lt > 0.08;
    this.push({ k: 'up', side: p.side, t, dx: (p.x - p.x0) * u, dy: (p.y - p.y0) * u, dur: t - p.t0, vx: still ? 0 : p.vx, vy: still ? 0 : p.vy, more: this.count > 0 });
    if (id === this.main) this.main = this.ptrs.size ? this.ptrs.keys().next().value : null;
    this.sync();
  }

  // ---- keys
  keyDown(code, t = clock()) {
    this.keys.add(code);
    const side = KEYS[code] || -this.lastSide;
    this.lastSide = side;
    if (!this.down) this.t0 = t;
    this.push({ k: 'down', side, t, key: true });
    if (DIR[code]) this.push({ k: 'swipe', dir: DIR[code], t });
    this.sync();
  }
  keyUp(code, t = clock()) {
    this.keys.delete(code);
    this.push({ k: 'up', side: KEYS[code] || this.lastSide, t, dx: 0, dy: 0, dur: t - this.t0, vx: 0, vy: 0, more: this.count > 0, key: true });
    this.sync();
  }

  push(e) { this.q.push(e); if (this.q.length > 64) this.q.shift(); }
  drain() { const q = this.q; this.q = []; return q; }

  sync() {
    const p = this.main != null ? this.ptrs.get(this.main) : null, u = this.unit;
    this.down = this.count > 0;
    if (p) { this.dx = (p.x - p.x0) * u; this.dy = (p.y - p.y0) * u; this.t0 = p.t0; } else { this.dx = 0; this.dy = 0; }
  }
  // the drag starts again from where the finger is now
  anchor() {
    for (const p of this.ptrs.values()) { p.x0 = p.x; p.y0 = p.y; p.fx = p.x; p.fy = p.y; p.sx = p.x; p.sy = p.y; p.way = null; }
    this.sync();
  }
  tick(dt) {
    const h = (...c) => c.some((k) => this.keys.has(k));
    const wx = (h('ArrowRight', 'KeyD') ? 1 : 0) - (h('ArrowLeft', 'KeyA') ? 1 : 0), wy = (h('ArrowUp', 'KeyW') ? 1 : 0) - (h('ArrowDown', 'KeyS') ? 1 : 0);
    const k = 1 - Math.exp(-10 * dt);
    this.kx += (wx - this.kx) * k; this.ky += (wy - this.ky) * k;
  }
  steer() {
    const p = this.main != null ? this.ptrs.get(this.main) : null;
    return p ? clamp(((p.x - p.fx) * this.unit) / this.range, -1, 1) : this.kx;
  }
  lift() {
    const p = this.main != null ? this.ptrs.get(this.main) : null;
    return p ? clamp((-(p.y - p.fy) * this.unit) / this.range, -1, 1) : this.ky;
  }
}
