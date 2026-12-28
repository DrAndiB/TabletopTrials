// The downhill run in numbers: the hills in the duvet, and a skier who is heavy while the player holds and light when not.
// No drawing in here, so that the scripted player and the tuning can use it too.
import { rng } from '../util.js';

export const LEN = 1080;                 // from the start to the finish
export const G = 105;
const HEAVY = 2.0, SINK = 3.3, DIVE = 2.8;   // the pull while holding: on the way down, on the way up, and in the air
const DRAG = 0.0048, RUB = 3.5;          // air and snow
export const VMIN = 36;

// the hills: crests and hollows in turns, [x, y]; between two of them the ground follows a cosine
export function course(seed, wild = 0) {
  const r = rng(seed), P = [[-60, 6], [0, 0]]; let x = 0, y = 0;
  while (x < LEN - 40) {
    const s = 0.88 + r() * (0.24 + 0.16 * wild), up = 27 * s, down = 37 * s;
    x += down; y -= (24.5 + r() * 5) * s; P.push([x, y]);
    x += up; y += (7.5 + r() * (3 + 2 * wild)) * s; P.push([x, y]);
  }
  // the run-out: down onto the landing, and flat
  x += 60; y -= 26; P.push([x, y], [x + 400, y]);
  return P;
}
export function ground(P, x) {
  let i = 0; while (i < P.length - 2 && P[i + 1][0] < x) i++;
  const [x0, y0] = P[i], [x1, y1] = P[i + 1], u = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))), c = Math.cos(u * Math.PI);
  return { y: y0 + (y1 - y0) * (0.5 - 0.5 * c), k: ((y1 - y0) * 0.5 * Math.PI * Math.sin(u * Math.PI)) / (x1 - x0) };
}
// s: { x, y, vx, vy, air, airT }; returns what happened: null, 'off' or { land: q } (q: 1 = along the slope, 0 = flat into it)
export function step(s, hold, dt, P) {
  const g0 = ground(P, s.x);
  if (!s.air) {
    const n = Math.hypot(1, g0.k), tx = 1 / n, ty = g0.k / n; let v = Math.max(VMIN, s.vx * tx + s.vy * ty);
    // holding on the way down pushes, holding on the way up brakes
    v += (-ty * G * (hold ? (ty < 0 ? HEAVY : SINK) : 1) - DRAG * v * v - RUB) * dt; v = Math.max(VMIN, v);
    const x = s.x + tx * v * dt, g1 = ground(P, x), free = s.y + ty * v * dt - 0.5 * G * (hold ? HEAVY : 1) * dt * dt;
    s.x = x; s.vx = tx * v; s.vy = ty * v;
    if (free > g1.y + 0.002 && !hold) { s.air = true; s.airT = 0; s.y = free; return 'off'; }
    s.y = g1.y; const m = Math.hypot(1, g1.k); s.vx = v / m; s.vy = (v * g1.k) / m;
    return null;
  }
  s.airT += dt; s.vy -= G * (hold ? DIVE : 1) * dt; const sp = Math.hypot(s.vx, s.vy); s.vx -= DRAG * 0.35 * sp * s.vx * dt; s.vy -= DRAG * 0.35 * sp * s.vy * dt;
  s.x += s.vx * dt; s.y += s.vy * dt;
  const g = ground(P, s.x);
  if (s.y > g.y) return null;
  const n = Math.hypot(1, g.k), v = (s.vx + s.vy * g.k) / n, all = Math.hypot(s.vx, s.vy), q = Math.min(1, Math.max(0, v / all)), t = s.airT;
  s.y = g.y; s.air = false; const w = Math.max(VMIN, q > 0.965 && t > 0.25 ? v * 1.05 : v + (all - v) * 0.7); s.vx = w / n; s.vy = (w * g.k) / n;
  return { land: q, t };
}
