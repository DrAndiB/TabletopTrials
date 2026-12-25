import('/js/events/swimming.js').then((m) => { window.__dolphin = m.dolphin; });
// Scripted players for all twelve events: how hard is a go, in numbers? sigma = how far off their timing is, in seconds.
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
  while (!out && game.time - t0 < max) game.simulate(1 / 20, () => { c.tick(); BOT[id](game.ev, c, st, sigma); }, frames);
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
