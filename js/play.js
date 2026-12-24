// The base of every event: phases, the camera, the feel of a hit or a miss, rivals and results.
import * as THREE from '../vendor/three.bundle.js';
import { clamp, damp, lerp, rng } from './util.js';

export const ORD = ['1st', '2nd', '3rd', '4th'];
export const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export const out = (u) => { u = clamp(u, 0, 1); return 1 - (1 - u) * (1 - u); };

export class Play {
  constructor(ctx) {
    this.ctx = ctx; this.r = ctx.rand;
    this.phase = 'ready'; this.t = 0;
    this.cam = null; this.punchV = 0; this.streak = 0; this.bestStreak = 0;
    this.excite = 0.1;
  }

  get lv() { return this.ctx.lv; }
  // a number that goes with the difficulty, from a list for lv 0, 1, 2, 3 …; after lost goes lv drops below 0, and the
  // number goes on in the same direction
  at(P) { const k = Math.min(this.lv, P.length - 1), i = Math.max(0, Math.floor(k)); return lerp(P[i], P[Math.min(P.length - 1, i + 1)], k - i); }
  // a timing window: wider with the Easy helper on
  win(w) { return this.ctx.easy ? w * 1.7 : w; }
  to(phase) { this.phase = phase; this.t = 0; }

  // ------------------------------------------------------------- camera
  // want: { x, y, z, yaw, pitch, fov?, d } (d: distance) or { ..., w } (w: how much of the room's width an
  // upright phone shows; a wide screen shows about twice that)
  view(want, rate = 5, dt = 1 / 60) {
    const R = this.ctx.R, a = R.camera.aspect;
    const k = { fov: 34, yaw: 0, pitch: 0.3, y: 4, ...want };
    if (k.w != null) {
      const h = Math.tan((k.fov * Math.PI) / 360) * a;       // half the width, at distance 1
      k.d = (k.w * (0.55 + 0.93 * Math.min(a, 2))) / 2 / h;
      delete k.w;
    } else if (a > 1.2) k.fov *= 0.82;                        // a wide screen sees enough to the sides
    if (!this.cam || rate <= 0) { this.cam = { ...k }; }
    else {
      // the short way round for the angle
      while (k.yaw - this.cam.yaw > Math.PI) this.cam.yaw += Math.PI * 2;
      while (k.yaw - this.cam.yaw < -Math.PI) this.cam.yaw -= Math.PI * 2;
      for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'fov', 'd']) this.cam[key] = damp(this.cam[key] ?? k[key], k[key], typeof rate === 'object' ? rate[key] ?? rate.all ?? 5 : rate, Math.min(dt, 0.1));
    }
    this.punchV = damp(this.punchV, 0, 6, Math.min(dt, 0.1));
    const c = this.cam, d = c.d * (1 - this.punchV), cp = Math.cos(c.pitch);
    if (Math.abs(R.camera.fov - c.fov) > 0.01) { R.camera.fov = c.fov; R.camera.updateProjectionMatrix(); }
    R.look(c.x + d * cp * Math.sin(c.yaw), c.y + d * Math.sin(c.pitch), c.z + d * cp * Math.cos(c.yaw), c.x, c.y, c.z, clamp(d * 1.7, 90, 420));
  }
  cut() { this.cam = null; }
  punch(k = 0.08) { this.punchV = Math.max(this.punchV, k); }
  shake(k) { this.ctx.R.shake = Math.max(this.ctx.R.shake || 0, k); }

  // ------------------------------------------------------------- feel
  // something went right: q 2 = perfect, 1 = good. Sound climbs with the streak.
  hit(q = 1, word = null, opt = {}) {
    const { hud, sound, buzz } = this.ctx;
    this.streak = q >= 2 || opt.keep !== false ? this.streak + 1 : 0;
    this.ctx.feel?.(q >= 2 ? 'P' : 'g');
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    sound.hit(q, this.streak);
    buzz(q >= 2 ? 'tap' : 'tick');
    if (q >= 2) this.punch(opt.punch ?? 0.03);
    if (word) hud.say(word, q >= 2 ? 'gold' : 'green', opt);
  }
  miss(word = null, opt = {}) {
    const { hud, sound, buzz } = this.ctx;
    this.streak = 0;
    this.ctx.feel?.('x', word);
    hud.combo(0);
    sound.miss(); buzz('bad'); this.shake(opt.shake ?? 0.35);
    if (word) hud.say(word, 'red', opt);
  }

  // a line for the game log (js/log.js): short, with the numbers that tell how a go went
  jot(text) { this.ctx.jot?.(text); }

  // ------------------------------------------------------------- 3 2 1
  // the start of a race: "Ready…", then GO at a moment nobody can guess. Pressing on GO gives a flying start:
  // call countdown(dt, presses) while phase is 'count'; it returns null, or { q } once the player is off.
  beginCount() { this.to('count'); this.goAt = 0.9 + this.r() * 0.9; this.gone = null; this.ctx.hud.say('Ready…', 'white', { dur: 1.1 }); }
  countdown(evs) {
    const { hud, sound, buzz } = this.ctx, now = this.ctx.time();
    if (this.gone == null && this.t >= this.goAt) { this.gone = now; hud.say('GO!', 'green', { big: true, dur: 0.6 }); sound.whistle(0.35); buzz('go'); }
    const tap = evs.find((e) => e.k === 'down');
    if (this.gone == null) { if (tap) { this.early = true; hud.say('Too early!', 'red', { dur: 0.7 }); sound.miss(); } return null; }
    if (this.early) { if (now - this.gone > 0.35) { this.early = false; this.jot('start: too early'); return { q: 0, react: null }; } return null; }
    if (tap || now - this.gone > 0.7) {
      const react = tap ? Math.max(0.05, tap.t - this.gone) : null;
      const q = react == null ? 0 : react < this.win(0.28) ? 2 : react < this.win(0.42) ? 1 : 0;
      if (q) this.hit(q, q === 2 ? 'Flying start!' : 'Good start', { dur: 0.8 });
      this.jot(react == null ? 'start: no press' : `start ${react.toFixed(2)}`);
      return { q, react, tap };
    }
    return null;
  }

  // ------------------------------------------------------------- rivals
  // what the rivals score: the best of them gets `par`, the others `gap` less each (minus for times). `fmt`
  // turns a value into text. A rival with a `mark` of its own (someone in the family) keeps it.
  setMarks(par, gap, fmt, { step = 0, noise = 0.25, better = 'higher' } = {}) {
    this.fmt = fmt;
    const order = [...this.ctx.rivals].sort((a, b) => (b.skill ?? 0) + this.r() * 0.6 - (a.skill ?? 0) - this.r() * 0.6);
    order.forEach((c, k) => {
      let v = c.mark != null ? c.mark : par - (better === 'lower' ? -1 : 1) * gap * (k + (k ? (this.r() - 0.5) * noise * 2 : 0));
      if (step && c.mark == null) v = Math.round(v / step) * step;
      c.value = v;
    });
    this.par = par;
  }
  // the ladder while marks are being chased: `mine` is the player's best so far (null: none yet)
  chase(mine, better = 'higher') {
    const s = better === 'higher' ? -1 : 1;
    const rows = this.ctx.rivals.map((c) => ({ c, v: c.value }));
    rows.push({ c: this.ctx.me, v: mine });
    rows.sort((a, b) => (a.v == null ? 1 : b.v == null ? -1 : (a.v - b.v) * s || (a.c.human ? -1 : 1)));
    this.ctx.hud.ladder(rows.map((x) => ({ c: x.c, text: x.v == null ? '–' : this.fmt(x.v).replace(/ (m|s|cm|points?)$/, '') })));
    const place = rows.findIndex((x) => x.c.human);
    if (this.place != null && place < this.place && mine != null) { this.ctx.sound.climb(place); }
    this.place = place;
    return place;
  }
  // the end: the player's value and a line about it
  done(value, sub = '', { dnf = false } = {}) {
    if (this.phase === 'done') return;
    this.to('done');
    this.ctx.hud.hint('');
    const fmt = this.fmt || String;
    this.ctx.finish(this.ctx.competitors.map((c) => (c.human ? { value, text: dnf ? 'out' : fmt(value), sub, dnf } : { value: c.value, text: fmt(c.value) })));
  }
}

// A rival in a race: runs `dist` in exactly `time` seconds, slow off the line, never quite steady.
export class Pacer {
  constructor(dist, time, { tau = 0.7, seed = 1, wobble = 0.012, delay = 0.18 } = {}) {
    this.D = dist; this.T = Math.max(0.5, time - delay); this.delay = delay; this.tau = tau; this.w = wobble;
    this.k = this.T - tau * (1 - Math.exp(-this.T / tau));     // distance at speed 1 after T
    const r = rng(seed * 131 + 7); this.p = r() * 6; this.n = 2 + Math.floor(r() * 2);
  }
  at(t) {
    t -= this.delay;
    if (t <= 0) return 0;
    const s = (t - this.tau * (1 - Math.exp(-t / this.tau))) / this.k, u = Math.min(1, t / this.T);
    return this.D * (s + this.w * (Math.sin(u * Math.PI * 2 * this.n + this.p) - Math.sin(this.p)) * u * (1 - u) * 4);
  }
  speed(t) { return (this.at(t + 0.02) - this.at(t - 0.02)) / 0.04; }
}

// The rest of a room: walls to close off the view a low camera gets. walls: [{ x, z, ry, w }], all `h` high,
// in a soft paint colour with a white skirting board and a picture rail.
function view(K, sky, w, h) { const c = K.TX.makeCanvas(512, Math.round((512 * h) / w)); sky(c.getContext('2d'), c.width, c.height); return K.TX.toTexture(c, { wrap: false }); }
export function closeRoom(K, walls, { h = 170, color = 0xd9e2cf, trim = 0xf7f2e8, skirt = 9, paper = null, tile = 62 } = {}) {
  const g = new THREE.Group(); K.group.add(g);
  const paint = new THREE.MeshStandardMaterial(paper ? { map: paper, roughness: 0.95 } : { color, roughness: 0.95 }), white = K.paint(trim, { roughness: 0.5 });
  for (const w of walls) {
    const s = new THREE.Group(); s.position.set(w.x, w.y || 0, w.z); s.rotation.y = w.ry || 0; g.add(s);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w.w, h), paint); m.position.y = h / 2; m.receiveShadow = true; s.add(m);
    if (paper) { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w.w) / tile, (uv.getY(i) * h) / tile); }
    if (skirt) { const b = new THREE.Mesh(new THREE.BoxGeometry(w.w, skirt, 2), white); b.position.set(0, skirt / 2, 1); b.receiveShadow = true; s.add(b); }
    const r = new THREE.Mesh(new THREE.BoxGeometry(w.w, 2.4, 1.6), white); r.position.set(0, h * 0.62, 0.8); s.add(r);
    if (w.window) {
      const [ww, wh, wy] = w.window;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial(w.view ? { map: view(K, w.view, ww, wh) } : { color: w.sky ?? 0xcfe9f7 })); glass.position.set(0, wy, 0.9); s.add(glass);
      for (const [bw, bh, bx, by] of [[ww + 8, 5, 0, wy + wh / 2], [ww + 12, 5, 0, wy - wh / 2], [5, wh, -ww / 2, wy], [5, wh, ww / 2, wy], [3, wh, 0, wy], [ww, 3, 0, wy]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 3), white); f.position.set(bx, by, 1.4); s.add(f); }
    }
  }
  return g;
}

export { clamp, damp, lerp };
