// Ski jump physics, kept free of three.js so it can be tuned and tested on its own.
// Units are cm and seconds; the jump flies along +x.
//
// The venue: an ironing board leaned on the sofa is the in-run, a long ruler on a step stool the
// take-off table, and a mountain of sofa cushions under a duvet the landing hill.

export const EDGE = { x: 0, y: 53 };   // take-off edge
const TABLE_LEN = 16, TABLE_ANG = -8 * Math.PI / 180;
const BOARD_LEN = 83, BOARD_ANG = -32 * Math.PI / 180;

// in-run: the ironing board (steep) then the ruler (the take-off table), ending at the edge
export const T0 = { x: EDGE.x - TABLE_LEN * Math.cos(TABLE_ANG), y: EDGE.y - TABLE_LEN * Math.sin(TABLE_ANG) };
export const B0 = { x: T0.x - BOARD_LEN * Math.cos(BOARD_ANG), y: T0.y - BOARD_LEN * Math.sin(BOARD_ANG) };
export const BOARD = { len: BOARD_LEN, ang: BOARD_ANG }, TABLE = { len: TABLE_LEN, ang: TABLE_ANG };
export const INRUN_LEN = BOARD_LEN + TABLE_LEN;
export const START_S = 6;             // the start bar, measured from the top of the board
export function inrunAt(s) {
  if (s <= BOARD_LEN) return { x: B0.x + s * Math.cos(BOARD_ANG), y: B0.y + s * Math.sin(BOARD_ANG), ang: BOARD_ANG };
  const k = s - BOARD_LEN;
  return { x: T0.x + k * Math.cos(TABLE_ANG), y: T0.y + k * Math.sin(TABLE_ANG), ang: TABLE_ANG };
}

// landing hill profile: a duvet over a mountain of cushions, from just below the edge down to the floor
export const HILL_PTS = [[0, 48], [9.6, 46.2], [19.2, 42.6], [38.4, 35], [64, 24.5], [89.6, 14.1], [105.6, 8.3], [121.6, 3.8], [137.6, 1.3], [153.6, 0.2], [170, 0]];
export const HILL_END = 170;
const HX = HILL_PTS.map((p) => p[0]), HY = HILL_PTS.map((p) => p[1]);
// monotone cubic (Fritsch–Carlson) tangents
const HM = (() => {
  const n = HX.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((HY[i + 1] - HY[i]) / (HX[i + 1] - HX[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return m;
})();
export function hillY(x) {
  if (x <= HX[0]) return HY[0];
  if (x >= HX[HX.length - 1]) return 0;
  let i = 0;
  while (x > HX[i + 1]) i++;
  const h = HX[i + 1] - HX[i], t = (x - HX[i]) / h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * HY[i] + (t3 - 2 * t2 + t) * h * HM[i] + (-2 * t3 + 3 * t2) * HY[i + 1] + (t3 - t2) * h * HM[i + 1];
}
export function hillSlope(x) { return (hillY(x + 0.05) - hillY(x - 0.05)) / 0.1; }

// distance along the hill surface, measured from the top of the hill under the edge, in metres
const ARC = (() => { const a = [0]; for (let x = 0.5; x <= 300; x += 0.5) a.push(a[a.length - 1] + Math.hypot(0.5, hillY(x) - hillY(x - 0.5))); return a; })();
export function arcTo(x) { const i = Math.max(0, Math.min(ARC.length - 1, x / 0.5)); const k = Math.floor(i); return ARC[k] + (ARC[Math.min(ARC.length - 1, k + 1)] - ARC[k]) * (i - k); }
export const K_X = 89.6;
export const M_PER_UNIT = 90 / arcTo(K_X);    // the K-point is 90 m
export function metresAt(x) { return arcTo(x) * M_PER_UNIT; }
export function xAtMetres(m) { let x = 0; while (x < 300 && metresAt(x) < m) x += 0.1; return x; }

// ---------- in-run ----------
export const V0 = 9, VMAX = 36.5;       // off the start bar, and at the edge in a good crouch
export const GOLD = 7, GREEN = 26;    // units before the edge: let go in the last 7 for a perfect jump
// one step down the board: tuck 0..1
export function stepInrun(st, dt, tuck) {
  const p = inrunAt(st.s), top = 27 + 16 * tuck;
  st.v = Math.max(4, st.v + (-Math.sin(p.ang) * 19 * (1 - (st.v / top) ** 2) + 1.2 * tuck) * dt);
  st.s += st.v * dt;
}
// how good a jump is: let go d units before the edge (minus: after it)
export function popQuality(d) {
  if (d < 0) return Math.max(0, 0.6 + d * 0.12);
  return d <= GOLD ? 1 : Math.max(0.1, 0.9 - ((d - GOLD) / (GREEN - GOLD)) * 0.7);
}

// ---------- flight ----------
// A jumper glides; trim -1..1 makes them sink or climb at once, and climbing is paid for with speed.
// Too slow and they stall. wind 0..1: how well they ride the fan's stream, which pushes them on.
export const FLY = { G: 15, L: 0.0038, D: 0.0036, climb: 13, lag: 7, cost: 1.7, push: 4.8, up: 1.5, stall: [20, 30] };
export function takeOff(q, v) { const a = TABLE_ANG; return { x: 0, y: EDGE.y + 0.2, vx: v * Math.cos(a), vy: v * Math.sin(a) + 3 + 7.5 * q, u: 0, t: 0 }; }
export function stepFlight(s, trim, dt, wind = 0, open = 1) {
  const F = FLY, v = Math.hypot(s.vx, s.vy), L = F.L * open * v, D = F.D * v, air = Math.max(0, Math.min(1, (v - F.stall[0]) / (F.stall[1] - F.stall[0])));
  s.u += (trim * F.climb * (trim > 0 ? air : 1) * open - s.u) * Math.min(1, F.lag * dt);
  s.vx += (-D * s.vx - L * s.vy + (F.push * wind * s.vx) / v - (s.u > 0 ? F.cost : 0.6) * F.G * s.u / Math.max(10, v)) * dt;
  s.vy += (-F.G - D * s.vy + L * s.vx + F.up * wind) * dt;
  s.x += s.vx * dt; s.y += (s.vy + s.u) * dt; s.t += dt;
}
// the stream: the path of a ghost who swings up and down. [[x, y], …] from soon after the edge to just above the hill
export function makeStream(r, swing = 0.5) {
  const s = takeOff(0.8, VMAX - 2), pts = [], w = 1.9 + r() * 0.8, p = r() * Math.PI * 2;
  while (s.t < 12) {
    const trim = Math.max(-1, Math.min(1, 0.12 + swing * Math.sin(w * s.t + p)));
    stepFlight(s, trim, 1 / 120, 1);
    const h = s.y - hillY(s.x);
    if (h < 7 && s.t > 1) break;
    if (s.t > 0.45 && (!pts.length || s.x - pts[pts.length - 1][0] > 1)) pts.push([s.x, s.y]);
  }
  return pts;
}
export function streamY(pts, x) {
  if (!pts.length || x < pts[0][0] || x > pts[pts.length - 1][0]) return null;
  let a = 0, b = pts.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (pts[m][0] <= x) a = m; else b = m; }
  const k = (x - pts[a][0]) / (pts[b][0] - pts[a][0] || 1);
  return pts[a][1] + (pts[b][1] - pts[a][1]) * k;
}
