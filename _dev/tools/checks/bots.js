import('/js/events/swimming.js').then((m) => { window.__dolphin = m.dolphin; });
// Scripted players for all eighteen events: how hard is a go, in numbers? sigma = how far off their timing is, in seconds.
//   TABLE('sprint')     win rates, results and seconds for three players at four levels
//   GO('sprint', 1, 0.045)   one go: { value, text, place, sec }
//   AUTO(0.045)         plays whatever is on by itself in real time; with window.REAL = 1 through real pointer events
window.G = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
window.CTL = () => {
  const { game, stick } = __tt, W = innerWidth, H = innerHeight, T = () => game.time + (game.clockOffset || 0);
  let side = 1; const q = [];
  if (window.REAL) {   // through the page's own pointer events, like a finger
    const root = document.querySelector('#stick'), ev = (type, id, x, y) => root.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true }));
    stick.press = (id, x, y) => { delete stick.press; delete stick.move; delete stick.release; ev('pointerdown', id, x, y); over(); };
    const over = () => { stick.press = (id, x, y) => pass(() => ev('pointerdown', id, x, y)); stick.move = (id, x, y) => pass(() => ev('pointermove', id, x, y)); stick.release = (id) => pass(() => ev('pointerup', id, c.x || 0, c.y || 0)); };
    const pass = (f) => { delete stick.press; delete stick.move; delete stick.release; f(); over(); };
    over();
  }
  const c = {
    down: false, side: 1,
    press(x = null, y = H * 0.75, id = 1) { side = -side; stick.press(id, x ?? W / 2 + side * W * 0.2, y, T()); c.x = x ?? W / 2 + side * W * 0.2; c.y = y; c.down = true; },
    move(x, y = c.y, id = 1) { c.x = x; c.y = y; stick.move(id, x, y, T()); },
    release(id = 1) { stick.release(id, T()); c.down = false; },
    tap() { c.press(); q.push([game.time + 0.05, () => c.release()]); },
    later(dt, f) { q.push([game.time + dt, f]); },
    tick() { for (let i = 0; i < q.length; i++) if (game.time >= q[i][0]) { const [, f] = q.splice(i--, 1)[0]; f(); } },
  };
  return c;
};
window.BOT = {};
// players fitted to a real game log (at the end of this file): TABLE('rings', 40, [['log', 'log']])
window.FIT = {};
// reacts to GO! like a person would
window.startTap = (e, c, st, sigma) => { if (e.phase === 'count' && e.gone != null && !st.go) { st.go = 1; c.later(Math.max(0.12, 0.24 + G() * sigma), () => c.tap()); return true; } return false; };
BOT.sprint = (e, c, st, sigma) => {
  startTap(e, c, st, sigma);
  if (e.phase !== 'race') return;
  st.done ??= new Set();
  const ru = e.me;
  for (let k = e.next; k < Math.min(e.prints.length, e.next + 2); k++) {
    const p = e.prints[k];
    if (st.done.has(p.i)) continue;
    const eta = (p.x - ru.x) / Math.max(8, ru.v);
    st.err ??= {}; st.err[p.i] ??= G() * sigma;
    if (eta <= st.err[p.i] + 0.004) { st.done.add(p.i); c.tap(); }
  }
};
// one go: returns { value, text, place, sec }
window.GO = (id, lv, sigma, { max = 150, frames = false, seed = null, easy = false } = {}) => {
  const { game } = __tt;
  let out = null;
  const keep = game.onEventEnd;
  game.onEventEnd = (r) => { out = r; };
  game.ev.ctx.easy = easy;
  game.retry({ lv, seed: seed ?? (Math.random() * 1e6) | 0 });
  const c = CTL(), st = {}, t0 = game.time;
  const play = sigma === 'log' ? FIT[id] : BOT[id];
  while (!out && game.time - t0 < max) game.simulate(1 / 20, () => { c.tick(); play(game.ev, c, st, sigma); }, frames);
  game.onEventEnd = keep;
  if (!out) return { value: null, text: 'TIMEOUT ' + game.ev.phase, place: 9, sec: max };
  const me = out.results.findIndex((r, i) => out.competitors[i].human), s = out.def.better === 'lower' ? 1 : -1, mv = out.results[me].dnf ? Infinity : out.results[me].value * s;
  return { value: out.results[me].value, text: out.results[me].text, sub: out.results[me].sub, place: out.results.filter((r, i) => i !== me && r.value * s < mv).length, sec: +(game.time - t0).toFixed(1), rivals: out.results.filter((r, i) => i !== me).map((r) => r.text) };
};
window.TABLE = (id, n = 12, sig = [['casual', 0.075], ['decent', 0.045], ['expert', 0.022]], lvs = [0, 1, 2, 3]) => {
  const rows = [];
  for (const [name, s] of sig) for (const lv of lvs) {
    const r = Array.from({ length: n }, () => GO(id, lv, s)), v = r.map((x) => x.value ?? NaN).sort((a, b) => a - b);
    rows.push(`${name.padEnd(8)} lv${lv} win ${String(Math.round(r.filter((x) => x.place === 0).length / n * 100)).padStart(3)}%  median ${(+v[n >> 1]).toFixed(2)} [${(+v[0]).toFixed(2)}..${(+v[n - 1]).toFixed(2)}]  sec ${(r.reduce((a, x) => a + x.sec, 0) / n).toFixed(1)}  e.g. ${r[0].text} (${r[0].sub}) vs ${r[0].rivals}`);
  }
  return rows;
};
'bots'
BOT.hurdles = (e, c, st, sigma) => {
  startTap(e, c, st, sigma);
  if (e.phase !== 'race') return;
  const ru = e.me, h = e.row[ru.next];
  if (!h || ru.air || ru.downT > 0 || st.k === ru.next) return;
  const eta = (h.x - ru.x) / Math.max(10, ru.v), lo = e.zone(h)[0];
  // aims a little before the last moment, as much as their own hands allow
  st.aim ??= {}; st.aim[ru.next] ??= lo + 0.02 + 1.3 * sigma + G() * sigma;
  if (eta <= st.aim[ru.next]) { st.k = ru.next; c.press(); c.later(h.kind === 'low' ? 0.07 : 0.27 + G() * 0.03, () => c.release()); }
};
// looks a moment ahead: would holding or letting go bring me closer to the next ring?
BOT.swimming = (e, c, st, sigma) => {
  startTap(e, c, st, sigma);
  if (e.phase !== 'race') return;
  const s = e.me, t = __tt.game.time;
  if (s.turn > 0) { if (!st.wall) { st.wall = 1; c.release(); c.later(0.03 + Math.abs(G()) * sigma, () => c.press()); c.later(0.3, () => c.release()); } return; }
  st.lag ??= 0; st.nextT ??= 0;
  if (t < st.nextT) return;
  st.nextT = t + 0.03 + sigma * 0.9;
  const ring = e.rings[e.next];
  const fly = (first, dur) => { const q = { y: s.y, vy: s.vy }; let d = s.d, h = first, k = 0, best = 9; while (d < (ring ? ring.d : s.d + 14) && k < 400) { if (k * 0.01 > dur) h = !first; window.__dolphin(q, h, 0.01, e.deep); d += s.v * 0.01; k++; } return Math.abs(q.y - (ring ? ring.y : -7)); };
  let bh = 99, bl = 99;
  for (const dur of [0.05, 0.15, 0.25, 0.35, 0.5, 0.7]) { bh = Math.min(bh, fly(true, dur)); bl = Math.min(bl, fly(false, dur)); }
  bh += G() * sigma * 20; bl += G() * sigma * 20;
  const want = bh < bl;
  if (want !== c.down) { if (want) c.press(); else c.release(); }
  // the clean entry: let go in the air and press again at the water
  if (s.y > 0 && s.vy < 0 && !st.air) { st.air = 1; const tw = (-s.vy - Math.sqrt(s.vy * s.vy + 2 * 92 * s.y)) / -92; if (c.down) c.release(); st.nextT = t + tw + 0.05; c.later(Math.max(0.01, tw + G() * sigma), () => { if (!c.down) c.press(); }); }
  if (s.y < 0) st.air = 0;
};
BOT.diving = (e, c, st, sigma) => {
  const t = __tt.game.time, k = __tt.game.speed;
  if (e.phase === 'board') { if (!e.held && e.t > 0.4) c.press(); else if (e.held && c.down && st.b !== e.n) { st.b = e.n; c.later(0.9 + G() * sigma, () => c.release()); st.open = false; st.goal = null; } return; }
  if (e.phase !== 'air') return;
  const TAU = Math.PI * 2;
  if (e.t < 0.12) return;
  if (st.goal == null) { st.goal = Math.PI + TAU * Math.max(0, Math.floor((1.3 * TAU * (e.T - 0.35) - Math.PI) / TAU)); st.err = G() * sigma; }
  const left = e.T - e.t, want = st.goal - 0.07 * TAU * left - e.w / 16;
  if (!st.open) { if (!c.down) c.press(); if (e.th >= want + st.err * e.w * k) { c.release(); st.open = true; } }
};
BOT.javelin = (e, c, st, sigma) => {
  if (e.phase !== 'run') return;
  if (st.n !== e.n) { st.n = e.n; st.a = null; st.done = false; }
  if (!c.down && !st.done && e.t > 0.5) { c.press(innerWidth / 2, innerHeight * 0.7); st.y = innerHeight * 0.7; st.a = e.line + 1.5 + G() * sigma * 70; st.x = -1 - 45 * sigma * 1.4 + G() * 45 * sigma; }
  if (c.down) {
    const u = 360 / Math.min(innerWidth, innerHeight), want = st.y - ((st.a - 34) / 0.24) / u;
    c.move(innerWidth / 2, c.y + (want - c.y) * 0.03);
    if (e.x > st.x) { c.release(); st.done = true; }
  }
};
BOT.polevault = (e, c, st, sigma) => {
  const a = e.va;
  if (e.phase === 'run') {
    if (st.g !== e.goes) { st.g = e.goes; st.x = -16 + 34 * sigma * 0.9 + G() * 34 * sigma; st.x = Math.max(-28, st.x); st.rel = 0.7 + G() * sigma * 1.0 / Math.max(0.52, 0.98 - 0.075 * e.cleared - 0.05 * e.lv); if (c.down) c.release(); }
    if (!c.down && a.x >= st.x) c.press();
  } else if (e.phase === 'swing' && c.down && a.u >= st.rel) c.release();
};
BOT.skijump = (e, c, st, sigma) => {
  const t = __tt.game.time;
  if (e.phase === 'gate') { if (st.n !== e.n) { st.n = e.n; st.rel = 3.5 + 34 * sigma * 0.5 + G() * 34 * sigma; st.land = null; if (c.down) c.release(); } if (!c.down && e.t > 0.4) c.press(innerWidth / 2, innerHeight * 0.7); return; }
  if (e.phase === 'inrun') { if (c.down && 99 - e.run.s <= st.rel) { c.release(); st.next = t + 0.25; } return; }
  if (e.phase !== 'flight') { if (c.down) c.release(); return; }
  if (e.lateOK) { if (c.down && -e.fl.x <= st.rel) { c.release(); st.next = t + 0.25; } return; }
  if (e.legs) return;
  if (!c.down) { if (t > st.next) c.press(innerWidth / 2, innerHeight * 0.65); return; }
  st.land ??= 0.2 + G() * sigma * 1.4;
  if (e.toGo() <= Math.max(0, st.land)) { c.release(); return; }
  if (t < (st.next2 || 0)) return; st.next2 = t + 0.05 + sigma * 1.2;
  const f = e.fl, lk = 0.35, Y = (x) => { const s = e.stream; if (!s.length || x > s[s.length - 1][0]) return null; for (const p of s) if (p[0] >= x) return p[1]; return null; };
  const yc = Y(f.x + f.vx * lk) ?? Y(f.x), trim = yc == null ? 0.1 : Math.max(-1, Math.min(1, (yc - (f.y + f.vy * lk - 0.6)) / lk / 13 + G() * sigma * 4));
  const u = 360 / Math.min(innerWidth, innerHeight), p = __tt.stick.ptrs.get(1); if (p) c.move(innerWidth / 2, p.fy - (trim * 60) / u);
};
BOT.speedskating = (e, c, st, sigma) => {
  startTap(e, c, st, sigma);
  if (e.phase !== 'race') { return; }
  const t = __tt.game.time, s = e.me;
  if (!c.down) { c.press(innerWidth / 2, innerHeight * 0.7); st.cx = innerWidth / 2; return; }
  if (t < (st.n || 0)) return; st.n = t + 0.06 + sigma * 1.3;
  let lead = null, gap = 99; for (const o of e.skaters) { if (o === s) continue; const d = o.q - s.q; if (d > 2 && d < 40 && d < gap) { gap = d; lead = o; } }
  let rT = 23.4;
  if (lead) { if (s.charge >= 1 || (st.out && t < st.out)) { if (!(t < st.out)) st.out = t + 0.9; rT = lead.r > 27 && lead.r - 22 > 4.5 ? lead.r - 5 : lead.r + 5; } else rT = gap > 5 ? lead.r : lead.r + 5; }
  for (const o of e.skaters) if (o !== s && Math.abs(o.q - s.q) < 5) rT = Math.max(rT, o.r + 4.4);
  const bend = 1, k = Math.max(-1, Math.min(1, (rT - s.r) * 0.2 - 0.2 + G() * sigma * 3));
  const u = 360 / Math.min(innerWidth, innerHeight), p = __tt.stick.ptrs.get(1); if (p) c.move(p.fx + (k * 60) / u, innerHeight * 0.7);
};
BOT.curling = (e, c, st, sigma) => {
  const t = __tt.game.time, u = 360 / Math.min(innerWidth, innerHeight), cx = innerWidth / 2, cy = innerHeight * 0.55;
  if (e.phase === 'aim') {
    if (st.n !== e.n) { if (c.down) c.release(); st.n = e.n; st.t0 = t + 0.5;
      // a rival's cap worth most, or a free spot
      const riv = e.caps.filter((q) => q.live && !q.p.me && q.pts >= 3).sort((a, b) => b.pts - a.pts)[0];
      const spot = Math.random() < 0.55 && riv ? { x: riv.x + 7, z: riv.z } : { x: 140 + (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 6 };
      st.x = spot.x + G() * sigma * 90; st.a = Math.atan2(spot.z, spot.x - 30) * 180 / Math.PI + G() * sigma * 22; }
    if (t < st.t0) return;
    if (!c.down) { c.press(cx, cy); st.rel = t + 0.9; return; }
    const pull = Math.max(0, Math.min(1, (st.x - 84) / 86)), back = 28 + pull * 162, a = st.a / 0.42 * Math.PI / 180, k = Math.min(1, (t - st.rel + 0.9) / 0.6);
    c.move(cx - Math.sin(a) * back * k / u, cy + Math.cos(a) * back * k / u);
    if (t > st.rel) c.release();
  } else if (c.down) c.release();
};
BOT.bobsled = (e, c, st, sigma) => {
  startTap(e, c, st, sigma);
  if (e.phase !== 'run') return;
  const t = __tt.game.time, sl = e.sl, v = sl.v + sl.boost;
  if (!c.down) { c.press(innerWidth / 2, innerHeight * 0.7); return; }
  if (t < (st.n || 0)) return; st.n = t + 0.05 + sigma * 1.2;
  let tgt = null; for (let k = e.next; k < Math.min(e.items.length, e.next + 3); k++) if (e.items[k].strip) { tgt = e.items[k]; break; }
  let k = 0;
  if (tgt) { let phi = tgt.phi; const toy = e.items.slice(e.next, e.next + 2).find((i) => !i.strip && i.s < tgt.s - 4 && i.s - sl.s < 22); if (toy && Math.abs(toy.phi - phi) < 0.5) phi = toy.phi + Math.sign(sl.phi - toy.phi || 1) * 0.6; k = (phi - (sl.star || 0)) / 1.15 + G() * sigma * 2.2; }
  const u = 360 / Math.min(innerWidth, innerHeight), p = __tt.stick.ptrs.get(1); if (p) c.move(p.fx + (Math.max(-1, Math.min(1, k)) * 60) / u, innerHeight * 0.7);
};

BOT.halfpipe = (e, c, st, sigma) => {
  const t = __tt.game.time, s = e.s;
  if (e.phase !== 'ride') { if (c.down) c.release(); return; }
  if (!e.a) {
    st.w = null;
    if (s.crash > 0) return;
    if (st.n !== e.n) { st.n = e.n; st.rel = e.goldW * 0.45 + G() * 34 * sigma; }
    const left = 45.56 - s.q * s.dir;
    if (!c.down && left > 30 && Math.abs(s.q) < 40) c.press();
    if (c.down && left <= st.rel) c.release();
    return;
  }
  const a = e.a;
  if (c.down) { if (!st.sw && t > (st.relAt ?? 0)) c.release(); if (st.sw) return; }
  if (a.next || a.wait) return;
  // sees the arrow, thinks, swipes; stops when it looks too tight
  if (st.w !== e.want + a.k + a.tricks.length) { st.w = e.want + a.k + a.tricks.length; st.at = t + 0.3 + sigma * 2.2 + Math.abs(G()) * sigma * 1.5; }
  if (t < st.at || st.sw) return;
  const startIn = a.cur ? (1 - a.cur.u) * 0.46 : 0, left = a.T - a.t - startIn - 0.46;
  if (left < 0.05 + G() * sigma * 1.2) { st.at = 1e9; return; }
  const wrong = Math.random() < sigma * 0.8, d = wrong ? 'left' : e.want, V = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[d], u = innerWidth / 360 * 46;
  const x = innerWidth / 2, y = innerHeight * 0.75; st.sw = 1; c.press(x, y);
  for (const [at, far] of [[0.02, 0.4], [0.04, 1], [0.055, 1.8], [0.07, 2.6], [0.085, 3]]) c.later(at, () => c.move(x + V[0] * u * far, y + V[1] * u * far)); c.later(0.1, () => { c.release(); st.sw = 0; });      // as long as a real thumb's
};
BOT.biathlon = (e, c, st, sigma) => {
  startTap(e, c, st, sigma);
  if (e.phase !== 'race') { if (e.phase === 'over' && c.down) c.release(); return; }
  const t = __tt.game.time, me = e.me;
  if (me.st === 'shoot') {
    if (c.down && !st.tapping) c.release();
    if (st.tapping || e.k >= 5 || !e.aim || t + 0.12 < e.aim.ready + 0.1) return;
    const [x, y] = e.sway(t + 0.12);
    if (Math.hypot(x, y) < 0.75 - sigma * 2) { st.tapping = 1; c.later(Math.max(0, 0.12 + G() * sigma), () => { c.press(); c.later(0.05, () => { c.release(); st.tapping = 0; }); }); }
    return;
  }
  if (t < (st.next ?? 0)) return;
  st.next = t + 0.1 + sigma * 2.5;
  const mat = me.lap * 866 + me.mat - me.s, calm = me.lap < 2 && e.visits !== me.lap + 1 && mat > 0 && mat < 130 && me.st === 'ski';
  const want = !calm && !e.blown && e.p + e.pv * (0.1 + sigma) < 0.68 + G() * sigma * 1.2;
  if (want && !c.down) c.press(); else if (!want && c.down) c.release();
};

// People, going by the game logs: they act on what they see, a little late. HUMAN(true) puts them in place of the scripts above.
// Swimming without the dotted line: dives to the ring, lets go when it is there. With it: lets go when the dots turn gold.
BOT.swimmingH = (e, c, st, sigma) => {
  startTap(e, c, st, sigma);
  if (e.phase !== 'race') return;
  const s = e.me, t = __tt.game.time, late = 0.14 + Math.abs(G()) * sigma * 1.5;
  if (s.turn > 0) { if (!st.wall) { st.wall = 1; if (Math.random() < 0.4) { c.release(); c.later(0.1 + late, () => c.press()); } } return; }
  if (st.busy > t) return;
  if (!c.down) {
    if (s.y > 0 && s.vy < 0 && !st.air) { st.air = 1; const tw = (-s.vy - Math.sqrt(s.vy * s.vy + 2 * 92 * s.y)) / -92; st.busy = t + tw + 0.02; c.later(Math.max(0.01, tw + 0.03 + G() * sigma * 2.4), () => { if (!c.down) c.press(); }); st.busy = t + tw + 0.4; }
    else if (s.y < -1 && s.vy < 0 && !st.air) { c.press(); }
    return;
  }
  st.air = 0;
  const r = e.rings[e.next], gold = e.aimed !== undefined && !window.NOLINE ? e.aimed : r && (r.up ? true : s.y <= r.y);
  if (gold || s.y <= -20) { st.busy = t + late + 0.3; c.later(late, () => { if (c.down) c.release(); }); }
};
// Halfpipe: PUSH = in how many jumps they hold and let go when the gold lights up (0 = never), and they swipe whenever an arrow is there
BOT.halfpipeH = (e, c, st, sigma) => {
  const t = __tt.game.time, s = e.s;
  if (e.phase !== 'ride') { if (c.down) c.release(); return; }
  if (!e.a) {
    st.w = null; if (s.crash > 0) return;
    if (st.n !== e.n) { st.n = e.n; st.try = Math.random() < (window.PUSH ?? 1); st.saw = 0; }
    const left = 45.56 - s.q * s.dir;
    if (st.try && !c.down && !st.saw && left > 30 && Math.abs(s.q) < 40) c.press();
    // sees the gold light up, then lets go: 0.3 s later, in real time also when the game runs slower
    if (c.down && e.near && !st.saw) { st.saw = 1; c.later((0.3 + G() * sigma) * __tt.game.speed, () => { if (c.down) c.release(); }); }
    return;
  }
  const a = e.a;
  if (c.down && !st.sw && !st.saw) c.release();
  if (a.next || a.wait || st.sw || (e.fits && (e.safe || e.lv < 2.7) && !e.fits())) return;
  if (st.w !== e.want + a.k + a.tricks.length) { st.w = e.want + a.k + a.tricks.length; st.at = t + 0.38 + Math.abs(G()) * sigma * 2; }
  if (t < st.at) return;
  const V = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[e.want], u = innerWidth / 360 * 46, x = innerWidth / 2, y = innerHeight * 0.75; st.sw = 1; c.press(x, y);
  for (const [at, far] of [[0.02, 0.4], [0.04, 1], [0.055, 1.8], [0.07, 2.6], [0.085, 3]]) c.later(at, () => c.move(x + V[0] * u * far, y + V[1] * u * far)); c.later(0.1, () => { c.release(); st.sw = 0; });      // as long as a real thumb's
};
window.HUMAN = (on = true) => { for (const k of ['swimming', 'halfpipe']) { BOT[k + 'S'] ??= BOT[k]; BOT[k] = on ? BOT[k + 'H'] : BOT[k + 'S']; } };

// plays by itself in real time, whatever event is on: AUTO(sigma) once
window.AUTO = (sigma = 0.045) => { let ev = null, c, st; const f = () => { requestAnimationFrame(f); const g = __tt.game; if (g.state !== 'running' || g.paused) { ev = null; return; } const key = g.ev.ctx.rand; if (key !== ev) { ev = key; c = CTL(); st = {}; } c.tick(); BOT[g.def.id](g.ev, c, st, sigma); }; f(); };
// Speed climbing: looks, taps the side it saw; now and then the wrong one
BOT.climbing = (e, c, st, sigma) => {
  startTap(e, c, st, sigma);
  if (e.phase !== 'race') return;
  const t = __tt.game.time, m = e.me;
  if (m.slip > 0) { st.at = t + 0.12 + sigma; return; }
  if (m.leap > 0.08) { st.at = t + 0.1 + sigma * 1.5; return; }
  st.at ??= t + 0.15;
  if (t < st.at || m.k >= e.route.length) return;
  const side = Math.random() < sigma * 0.55 ? -e.route[m.k] : e.route[m.k];
  c.press(innerWidth / 2 + side * innerWidth * 0.2, innerHeight * 0.75); c.release();
  st.at = t + 0.18 + sigma * 1.7 + Math.abs(G()) * sigma * 0.8;
};
// Hammer throw: the thumb draws circles, faster and faster, and lets go when the bag comes round to the gold
BOT.hammer = (e, c, st, sigma) => {
  if (e.phase !== 'spin') { if (c.down) c.release(); return; }
  const t = __tt.game.time, u = Math.min(innerWidth, innerHeight) / 360, r = 42 * u, X = innerWidth / 2, Y = innerHeight * 0.74;
  if (st.n !== e.n || (!c.down && t > (st.again || 0))) { st.n = e.n; st.a = 0; st.t0 = t; st.last = t; st.f = 2.45 - sigma * 9 + G() * sigma * 2; st.wait = 3.1 + G() * 0.4; st.err = G() * sigma; c.press(X + r, Y); }
  if (!c.down) return;
  const k = t - st.t0, f = st.f * Math.min(1, 0.45 + k * 0.5);
  st.a += (t - st.last) * f * 6.2832; st.last = t;
  if (t > (st.mv || 0)) { st.mv = t + 1 / 60; c.move(X + Math.cos(st.a) * r * (1 + 0.1 * Math.sin(st.a * 2)), Y + Math.sin(st.a) * r); }
  // looks at the bag, not at the thumb: how long ago it was in the middle of the gold
  if (k > st.wait) { const off = ((((e.phi * e.turn + Math.PI / 2 + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI, w = Math.max(4, Math.abs(e.w)); if (off / w >= st.err && off / w < st.err + 0.04) { c.release(); st.again = t + 0.6; } }
};
// Flying rings: lets go when the dots turn gold, a little early or late
BOT.rings = (e, c, st, sigma) => {
  if (e.phase === 'count' && e.gone != null && !st.go) { st.go = 1; c.later(Math.max(0.12, 0.24 + G() * sigma), () => c.press()); return; }
  if (e.phase !== 'race') { if (c.down && e.phase !== 'count') c.release(); return; }
  const b = e.b, t = __tt.game.time;
  if (!b.on) { if (!c.down && b.since > 0.12) c.press(); st.k = null; return; }
  if (!c.down) { c.press(); return; }
  if (st.k !== b.k) { st.k = b.k; st.at = t + Math.max(0.15, e.opensIn() + 1.2 * sigma + G() * sigma * 0.9); }
  if (t >= st.at) { c.release(); st.at = t + 0.3; }
};
// Downhill: holds where the ground goes down, lets go before it comes up, and dives onto the next slope; late by as much as
// the hands are slow, and not always right
import('/js/events/downhill-physics.js').then((m) => { window.__hill = m; });
BOT.downhill = (e, c, st, sigma) => {
  startTap(e, c, st, sigma);
  if (e.phase !== 'race') { if (e.phase === 'over' && c.down) c.release(); return; }
  const { ground, step } = window.__hill, t = __tt.game.time, s = e.s; st.q ??= [];
  if (t >= (st.look || 0)) {
    st.look = t + 0.03; let want;
    if (!s.air) want = ground(e.P, s.x + s.vx * 0.03).k < -0.12; else {
      const o = { ...s }; let q = 0; for (let i = 0; i < 160; i++) { const r = step(o, true, 1 / 60, e.P); if (r && r.land != null) { q = r.land; break; } }
      want = q > 0.93 && ground(e.P, o.x).k < -0.3;
    }
    if (want !== st.w) { st.w = want; st.q.push([t + Math.max(0, sigma * 1.25 + G() * sigma), want]); }
  }
  while (st.q.length && st.q[0][0] <= t) { const w = st.q.shift()[1]; if (w && !c.down) c.press(); else if (!w && c.down) c.release(); }
};
// Figure skating: the thumb goes from note to note, a little beside them, and lets go on the stars
BOT.figure = (e, c, st, sigma) => {
  if (e.phase !== 'skate') { if (c.down) c.release(); return; }
  const t = __tt.game.time, one = Math.min(innerWidth, innerHeight) / 360, n = e.notes[e.next]; if (!n) return;
  if (!c.down) { if (t > (st.again || 0) && !e.air) { c.press(innerWidth / 2, innerHeight * 0.72); st.from = null; } return; }
  if (st.i !== n.i) { st.i = n.i; st.from = [e.tx, e.tz, e.now]; st.ex = G() * sigma * 30; st.ez = G() * sigma * 34; st.late = sigma * 0.6 + G() * sigma * 0.6; st.up = G() * sigma; }
  st.from ??= [e.tx, e.tz, e.now];
  if (n.star && e.now >= n.t + st.up - 0.004) { c.release(); st.again = t + 0.36; return; }
  // there a moment before the beat, as the skater comes a little after the thumb
  const [x0, z0, t0] = st.from, T = Math.max(0.08, n.t - 0.11 + st.late - t0), u = Math.min(1, Math.max(0, (e.now - t0) / T)), k = u * u * (3 - 2 * u), wx = x0 + (n.x + st.ex - x0) * k, wz = z0 + (n.z + st.ez - z0) * k;
  if (t > (st.mv || 0)) { st.mv = t + 1 / 60; c.move(c.x + ((wx - e.tx) / e.sx) * one, c.y + ((wz - e.tz) / e.sz) * one); }
};
// Ice hockey: looks where the penguin is (a little late), waits for a gap, takes the gold one if it is open, flicks not quite straight
BOT.hockey = (e, c, st, sigma) => {
  const t = __tt.game.time; if (e.phase !== 'play') { if (c.down) c.release(); return; }
  (st.seen ??= []).push([t, e.g.x, e.g.v]); while (st.seen.length > 1 && st.seen[1][0] < t - (0.1 + sigma * 2.2)) st.seen.shift();
  if (st.go) {   // the flick itself: 90 units in five hundredths of a second
    const u = Math.min(1, (t - st.go.t) / 0.05), one = Math.min(innerWidth, innerHeight) / 360; c.move(st.go.x + st.go.d[0] * 90 * u * one, st.go.y + st.go.d[1] * 90 * u * one); if (u >= 1) { c.release(); st.go = null; st.n = e.shots; } return;
  }
  if (e.p.state !== 'lie') { st.t0 = null; return; }
  st.t0 ??= t + 0.24 + Math.abs(G()) * sigma * 2; if (t < st.t0) return;
  const [, gx, gv] = st.seen[0], see = e.at([0.2, 0.17, 0.15, 0.135]), top = e.at([28, 42, 52, 60]), len = 46 / 150, room = (x) => { const s = Math.sign(x - gx), run = Math.max(0, top * (len - see) * (gv * s > 0 ? 1 : 0.45)); return Math.abs(x - gx) - run - 4.6; };
  const free = (x) => !e.cubes.some((q) => q.visible && Math.abs(q.position.x - (e.p.x + (x - e.p.x) * ((12 - q.position.z) / 46))) < 5.5), waited = t - st.t0;
  let x = null; if (room(e.gateX) > 0.5 && free(e.gateX)) x = e.gateX; else for (const y of [-9.5, 9.5, -6, 6]) if (waited > 0.35 && room(y) > 1.2 && free(y)) { x = y; break; }
  if (x == null && waited > 1.2) x = gx > 0 ? -9.5 : 9.5; if (x == null) return;
  const [dx, dy] = e.flickFor(x), a = G() * sigma * 1.15, s = Math.sin(a), k = Math.cos(a); st.go = { t, x: innerWidth / 2, y: innerHeight * 0.78, d: [dx * k - dy * s, dx * s + dy * k] }; c.press(st.go.x, st.go.y);
};

// ---------------------------------------------------------------- fitted to the game log of 29 December 2026
// Rings: lets go in a rhythm of its own, about 0.4 s after the catch, and only half follows the gold when it comes sooner or
// later; the first jump is a reaction to the gold, and after a bounce the rhythm is gone. (Log: 2.3 falls a go; after a late
// jump 14 of 27 fell, after a bounce 20 of 58, otherwise 21 of 293.)
FIT.rings = (e, c, st) => {
  if (e.phase === 'count' && e.gone != null && !st.go) { st.go = 1; c.later(Math.max(0.12, 0.27 + G() * 0.06), () => c.press()); return; }
  if (e.phase !== 'race') { if (c.down && e.phase !== 'count') c.release(); return; }
  const b = e.b, t = __tt.game.time;
  if (!b.on) { if (!c.down && b.since > 0.12) c.press(); st.k = null; return; }
  if (!c.down) { if (!b.wait) c.press(); return; }
  if (st.k !== b.k) {
    const o = e.opensIn(), first = st.first === undefined; st.first = false; st.k = b.k;
    st.at = t + Math.max(0.15, first ? o + 0.265 + G() * 0.055 : b.bounce ? 0.36 + G() * 0.125 : 0.35 + 0.7 * Math.min(0.06, o - 0.25) + G() * 0.06);
  }
  if (t >= st.at) { c.release(); st.at = t + 0.3; }
};
// Figure skating: goes to the next note only when the one before is over, needs its time for the way, ends up beside it by a
// share of the way, and has one more look if there is time; a missed note costs it a moment. (Log: 27% missed after a note
// that was caught, 68% after a missed one, 8% and 40% when there were two beats of time; 20 of 33 jumps.)
FIT.figure = (e, c, st) => {
  if (e.phase !== 'skate') { if (c.down) c.release(); return; }
  const F = window.FP ?? [0.07, 0.2, 0.18, 0.025, 0.26], t = __tt.game.time, one = Math.min(innerWidth, innerHeight) / 360, n = e.notes[e.next]; if (!n) return;
  if (!c.down) { if (t > (st.again || 0) && !e.air) { c.press(innerWidth / 2, innerHeight * 0.72); st.i = null; } return; }
  if (st.i !== n.i) {
    const d = Math.hypot(n.x - e.tx, n.z - e.tz), s = d * F[2] + 1, lost = e.notes[e.next - 1]?.state === -1; st.i = n.i; st.from = [e.tx, e.tz];
    st.t0 = e.now + F[0] + Math.abs(G()) * 0.05 + (lost ? F[3] : 0); st.T = F[1] + d * 0.008 + G() * 0.03; st.ex = G() * s; st.ez = G() * s; st.fix = false; st.up = 0.02 + G() * F[4];
  }
  if (n.star && e.now >= n.t + st.up) { c.release(); st.again = t + 0.36; return; }
  if (!st.fix && e.now > st.t0 + st.T + 0.16) { st.fix = true; st.from = [e.tx, e.tz]; st.t0 = e.now; st.T = 0.14; st.ex *= 0.35; st.ez *= 0.35; }
  const u = Math.min(1, Math.max(0, (e.now - st.t0) / st.T)), k = u * u * (3 - 2 * u), wx = st.from[0] + (n.x + st.ex - st.from[0]) * k, wz = st.from[1] + (n.z + st.ez - st.from[1]) * k;
  if (t > (st.mv || 0)) { st.mv = t + 1 / 60; c.move(c.x + ((wx - e.tx) / e.sx) * one, c.y + ((wz - e.tz) / e.sz) * one); }
};
