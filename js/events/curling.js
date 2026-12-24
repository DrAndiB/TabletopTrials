// Curling: three rounds. Everybody throws in turn, two caps each a round: pull back and let go like a catapult, then
// rub the table to carry the cap further, on the left or the right to bend it. When all have thrown, every cap on the
// target counts for its owner, and the table is cleared. Whoever leads throws first in the next round, so whoever is
// last has the last cap. The rivals' throws take care of themselves, and a tap hurries them along.
// Handed round among a family (Together), everybody throws their own caps in the same game.
import * as THREE from '../../vendor/three.bundle.js';
import { TableStage, R, TEE, BACK, SIDE, RINGS, REL_X } from '../stages/curling.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, lerp } from '../play.js';

const ROUNDS = 3;
const ERR = [13, 8.6, 5.8, 4.2, 3.4];             // how far the best rival's caps stray, as a rule
const DECEL = 24, SWEEP = 0.3, BEND = 9;            // friction, how much of it sweeping takes away, how far rubbing at the side bends
const PULL = [28, 190], REACH = [84, 170];          // the finger's way back, and how far down the table that goes
const BOUNCE = 0.92;
const PACE = 1.8, HURRY = 3.4;                      // the rivals' throws go faster than yours, and faster still after a tap
const HACK = { x: REL_X - 6.2, z: 0.6 }, WALK = 62; // where they throw from, how fast they run there
const speedFor = (x) => Math.sqrt(2 * DECEL * Math.max(1, x - REL_X));
const pointsAt = (s) => { const d = Math.hypot(s.x - TEE, s.z); for (const [r, p] of RINGS) if (d < r + 0.3) return p; return 0; };
const lineX = (k) => REL_X + 1 + k * 4.1;           // the caps still to come, in a row beside the thrower
const still = (list) => !list.some((s) => s.live && (s.vx || s.vz));

class Curling extends TableStage {
  async build() {
    await super.build();
    this.caps = []; this.line = []; this.m4 = new THREE.Matrix4(); this.v3 = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.sweepA = 0; this.power = 0; this.aim = 0; this.ids = 0;
    for (const p of this.players) { p.hand = p.me || !!p.c.hand; p.easy = p.c.easy ?? this.ctx.easy; p.way = []; p.x = p.home.x; p.z = p.home.z; p.ry = 0.5; p.spare = []; }
    this.shared = this.players.filter((p) => p.hand).length > 1;
    this.each = this.players.length < 3 ? 3 : 2;    // caps a round
    this.fmt = (v) => `${v} point${v === 1 ? '' : 's'}`;
    this.order = this.players; this.fill();
  }
  // the caps of a round, lined up in the order they are thrown
  fill() {
    for (let k = 0; k < this.each * this.order.length; k++) {
      const p = this.order[k % this.order.length], mesh = p.spare.pop() || this.capMesh(p), s = { id: this.ids++, p, mesh, x: lineX(k), z: 11.5, vx: 0, vz: 0, spin: this.r() * 6, w: 0, live: false, gone: null, pts: 0 };
      mesh.position.set(s.x, 0, s.z); mesh.scale.setScalar(1); mesh.visible = true; this.ctx.kit.group.add(mesh); this.caps.push(s); this.line.push(s);
    }
  }
  // off the table, kept for the next round
  put(s) { s.mesh.removeFromParent(); s.p.spare.push(s.mesh); this.ctx.hud.tag(`c${s.id}`, null); }

  reset() {
    for (const s of this.caps) this.put(s);
    this.caps = []; this.line = [];
    for (const p of this.players) { p.total = 0; p.pts = 0; p.thrown = 0; p.knocked = 0; p.easy = p.c.easy ?? this.ctx.easy; p.way = []; p.x = p.home.x; p.z = p.home.z; p.ry = 0.5; }
    this.players.filter((p) => !p.hand).sort((a, b) => (b.c.skill ?? 0) - (a.c.skill ?? 0)).forEach((p, k) => { p.err = Math.max(2.4, this.at(ERR)) * (1 + 0.18 * k); });
    // you start; in the family it goes round in the order of the list
    this.order = [...this.players].sort((a, b) => (b.me - a.me) || (b.hand - a.hand) || a.c.number - b.c.number);
    this.round = 1; this.n = 0; this.cur = null; this.streak = 0; this.fast = false; this.told = false; this.shown = null; this.p = this.order[0];
    for (const p of this.players) p.goal = 'home';
    Object.assign(this.p, HACK, { ry: Math.PI / 2, goal: 'hack' });
    this.fill(); this.count(); this.cut();
  }
  start() { this.sayRound(); this.go(); }
  sayRound() { const last = this.order[this.order.length - 1]; this.ctx.hud.say(`Round ${this.round}`, 'white', { dur: 1.2, sub: this.round === 1 || this.shared ? '' : last.me ? 'You have the last cap' : this.order[0].me ? 'You lead, so you throw first' : '' }); }
  // the next cap in the line
  go() {
    const s = this.cur = this.line.shift(), p = this.p = s.p, { hud } = this.ctx;
    s.held = true; s.x = REL_X; s.z = 0;
    this.pull = 0; this.on = false; this.aim = 0; this.sweepA = 0; this.rub = 0; this.ready = false; this.sent = false; this.hits = 0; this.news = false;
    this.send(p, 'hack');
    if (p.hand) {
      this.fast = false; this.to('aim');
      hud.hint(p.thrown < 3 || this.shared ? 'pull' : '', this.shared ? `<b>${p.c.name}</b>: pull back and let go` : 'Pull back and let go');
    } else {
      this.to('think'); this.idea = this.choose(p);
      hud.hint(!this.told && this.n < this.players.length ? 'tap' : '', '<b>Tap</b> to hurry the others');
    }
    this.board();
  }

  // ------------------------------------------------------------- the score
  now(p) { return p.total + p.pts; }
  // everybody's points as the caps lie now
  count() {
    for (const p of this.players) p.pts = 0;
    for (const s of this.caps) { s.pts = s.live ? pointsAt(s) : 0; s.p.pts += s.pts; }
    for (const p of this.players) if (!p.me) p.c.value = this.now(p);
  }
  // the ladder and the big number; whose turn it is has a mark. Gives back the place of whoever it is about
  board() {
    const { hud } = this.ctx, who = this.p.hand ? this.p : this.me, left = this.line.filter((s) => s.p === who).length + (this.p === who && this.phase === 'aim' ? 1 : 0);
    const rows = [...this.players].sort((a, b) => this.now(b) - this.now(a) || b.hand - a.hand);
    hud.ladder(rows.map((p) => ({ c: p.c, text: `${this.now(p)}` })), this.phase === 'tally' ? null : this.p.c.index);
    hud.num(`${this.now(who)}`, this.shared ? who.c.name : `round ${this.round} of ${ROUNDS}`);
    hud.tries(Array.from({ length: this.each }, (_, k) => ({ s: k < this.each - left ? 'done' : k === this.each - left && this.p === who && this.phase === 'aim' ? 'now' : '' })));
    return rows.indexOf(who);
  }

  // ------------------------------------------------------------- the rules, step by step
  update(dt) {
    this.t += dt;
    const { stick, sound } = this.ctx, evs = this.ctx.presses(), s = this.cur, mine = this.p.hand, tap = evs.some((e) => e.k === 'down');
    if (!mine && tap && this.phase !== 'tally' && !this.fast) { this.fast = this.told = true; this.ctx.hud.hint(''); }
    const k = mine ? 1 : this.fast ? HURRY : PACE;
    if (this.phase === 'aim') {
      for (const e of evs) if (e.k === 'down') { this.ready = true; this.kp = 0; }
      if (stick.down && this.ready) {
        // a finger pulls straight back, keys charge up over a second and steer with the arrows
        const key = stick.main == null;
        if (key) { this.kp = Math.min(PULL[1], this.kp + 130 * dt); this.ka = clamp((this.ka || 0) + stick.kx * 9 * dt, -9, 9); }
        const back = key ? this.kp : Math.hypot(stick.dx, Math.max(0, stick.dy)), dir = key ? this.ka : clamp((Math.atan2(-stick.dx, Math.max(40, stick.dy)) * 180) / Math.PI * 0.42, -11, 11);
        this.pull = damp(this.pull, clamp((back - PULL[0]) / (PULL[1] - PULL[0]), 0, 1), 26, dt); this.on = back > PULL[0];
        this.aim = damp(this.aim, dir, 26, dt);
        const st = Math.floor(this.pull * 12); if (st !== this.st) { this.st = st; sound.blipAt(260 + st * 45, 0.04); }
      }
      const up = evs.find((e) => e.k === 'up' && !e.more);
      if (up && this.ready) { if (this.on) this.throw(); else { this.pull = 0; this.ready = false; } }
      s.x = REL_X - this.pull * 5; s.z = 0;
    } else if (this.phase === 'think') {
      const u = clamp((this.t * k) / 0.85, 0, 1);
      this.pull = this.idea.pull * u * u; this.aim = (this.idea.a * 180) / Math.PI; s.x = REL_X - this.pull * 5;
      if (u >= 1) this.throw();
    } else if (this.phase === 'slide') {
      if (mine) this.sweeping(dt);
      const live = this.caps.filter((c) => c.live), n = Math.ceil(k);
      for (let i = 0; i < n; i++) this.roll(live, (dt * k) / n, true);
      if (!this.sent && this.t * k > 0.5) { this.sent = true; if (!mine) this.send(this.p, 'home'); if (this.line[0]) this.send(this.line[0].p, 'hack'); }
      if (still(this.caps)) this.settle();
    } else if (this.phase === 'settled') {
      const wait = mine ? 1.25 : this.news ? 1 : 0.45 / k;
      if (this.t > wait || (tap && this.t > 0.45)) { if (mine) this.send(this.p, 'home'); if (this.line.length) this.go(); else this.tally(); }
    } else if (this.phase === 'tally') {
      if (this.t > 2.3 || (tap && this.t > 0.6)) { if (this.round < ROUNDS) this.next(); else this.over(); }
    }
  }
  throw() {
    const s = this.cur, p = this.p, { hud, sound, buzz } = this.ctx;
    let v, a = (this.aim * Math.PI) / 180;
    if (p.hand) {
      const wob = p.easy ? 0 : Math.max(0, this.at([0, 0.006, 0.012, 0.016]));
      v = speedFor(lerp(REACH[0], REACH[1], this.pull)) * (1 + (this.r() - 0.5) * 2 * wob);
      hud.hint(p.thrown < 3 ? 'rub' : '', 'Rub to carry it further, left or right to bend it'); buzz('go');
    } else { v = this.idea.v; a = this.idea.a; }
    Object.assign(s, { held: false, live: true, x: REL_X, z: 0, vx: Math.cos(a) * v, vz: Math.sin(a) * v, w: 2.5 + this.r() * 2 });
    p.thrown++; this.n++;
    this.hits = 0; this.swept = 0; this.sweepA = 0; this.side = 0; this.lx = null;
    this.to('slide'); sound.whoosh(p.hand ? 0.8 : 0.35);
    this.before = new Map(this.caps.map((c) => [c, c.live ? pointsAt(c) : 0])); this.had = this.now(p); this.led = this.players.every((q) => this.now(q) <= this.had);
  }
  // everybody has thrown: the caps count, and the next round's order is settled
  tally() {
    this.count(); this.to('tally');
    const { hud, sound } = this.ctx, top = Math.max(...this.players.map((p) => p.pts)), won = this.players.filter((p) => p.pts === top), me = this.me;
    this.jot(`round ${this.round}: ${me.pts}, others ${this.players.filter((p) => !p.me).map((p) => p.pts).join(' ')}, threw ${this.order.indexOf(me) + 1}. of ${this.order.length}`);
    for (const p of this.players) { p.total += p.pts; p.got = p.pts; p.pts = 0; if (!p.me) p.c.value = p.total; }
    const mine = this.shared ? won.length === 1 && won[0].hand : won.includes(me) && top > 0;
    const who = !top ? 'Nobody scores' : won.length > 1 ? `A draw at +${top}` : won[0].me && !this.shared ? `+${top} for you` : `${won[0].c.name} +${top}`;
    hud.say(mine && !this.shared && won.length === 1 ? `Round ${this.round} is yours!` : `Round ${this.round}`, mine ? 'gold' : 'white', { dur: 1.9, sub: this.shared || won.includes(me) || !top ? who : `${who}, you +${me.got}` });
    hud.bump(); hud.hint(''); if (mine) sound.coin(this.round); else sound.block();
    this.order = [...this.order].sort((a, b) => b.total - a.total);
    this.send(this.p, 'home'); if (this.round < ROUNDS) this.send(this.order[0], 'hack');
    this.board();
  }
  next() {
    for (const s of this.caps) if (s.live) { s.live = false; s.sweep = true; }
    this.ctx.sound.whoosh(0.6);
    this.round++; this.fill(); this.sayRound(); this.go();
  }
  over() { const me = this.me; this.done(me.total, me.knocked ? `${me.knocked} rival cap${me.knocked > 1 ? 's' : ''} knocked off the target` : `${ROUNDS} rounds, ${ROUNDS * this.each} caps thrown`); }

  // rubbing: how fast the finger moves is how hard they sweep, which half of the glass it is on is where the cap bends
  sweeping(dt) {
    const { stick, sound } = this.ctx, p = stick.main != null ? stick.ptrs.get(stick.main) : null;
    let e = 0, side = 0;
    if (p) {
      if (this.lx != null && this.lid === p.id) this.rub += Math.hypot(p.x - this.lx, p.y - this.ly) * stick.unit;
      this.lx = p.x; this.ly = p.y; this.lid = p.id;
      side = clamp((p.x / window.innerWidth - 0.5) * 2.6, -1, 1);
    } else { this.lx = null; if (stick.keys.size) { e = 0.8; side = stick.kx; } }
    // the way the finger went over the last tenth of a second or so
    const sp = this.rub / 0.1; this.rub *= Math.exp(-dt / 0.1);
    e = Math.max(e, clamp((sp - 90) / 420, 0, 1));
    const s = this.cur, moving = s.live && Math.hypot(s.vx, s.vz) > 3 && !this.hits && s.x < TEE - 11;     // up to the edge of the target
    if (moving) this.swept += e * dt;
    this.sweepA = damp(this.sweepA, moving ? e : 0, 12, dt); this.side = damp(this.side, side, 10, dt);
    sound.setLoop('brush', this.sweepA);
  }
  slow(s, dt, e, side) {
    const v = Math.hypot(s.vx, s.vz), nv = v - DECEL * (1 - SWEEP * e) * dt;
    if (nv <= 0.3) { s.vx = s.vz = 0; return; }
    const ux = s.vx / v, uz = s.vz / v; s.vx = ux * nv; s.vz = uz * nv;
    if (side) s.vz += side * e * BEND * dt;
  }
  // the caps slide on and knock into each other; real: with all that goes with it, otherwise only in a rival's head
  roll(live, dt, real) {
    for (const s of live) {
      if (!s.live || (!s.vx && !s.vz)) continue;
      const swept = real && s === this.cur && !this.hits && this.p.hand;
      this.slow(s, dt, swept ? this.sweepA : 0, swept ? this.side : 0);
      s.x += s.vx * dt; s.z += s.vz * dt; s.spin += s.w * dt; s.w *= Math.exp(-0.6 * dt);
      if (Math.abs(s.z) > SIDE + 0.6 || s.x > BACK + 1.5) { s.live = false; if (real) { s.gone = 0; this.ctx.sound.play('cap', { rate: 0.8, v: 0.8 }) || this.ctx.sound.pop(); this.knock(s); } }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (!a.live || !b.live || (!a.vx && !a.vz && !b.vx && !b.vz)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-3;
      if (d >= R * 2.1) continue;
      const nx = dx / d, nz = dz / d, rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, over = (R * 2.1 - d) / 2;
      a.x -= nx * over; a.z -= nz * over; b.x += nx * over; b.z += nz * over;
      if (rv <= 0) continue;
      const k = (rv * (1 + BOUNCE)) / 2;
      a.vx -= k * nx; a.vz -= k * nz; b.vx += k * nx; b.vz += k * nz;
      if (real) { a.w = -a.w + rv * 0.05; b.w += rv * 0.08; this.bump(a, b, rv); }
    }
  }
  bump(a, b, rv) {
    const { sound, buzz } = this.ctx, mine = this.p.hand;
    sound.clack((a.z + b.z) / 60, 'cap', clamp(0.35 + rv / 30, 0, 1.3)); if (rv > 25) sound.thump(0.4);
    if (mine) { buzz(rv > 14 ? 'good' : 'tick'); this.shake(clamp(rv / 40, 0.1, 0.8)); if (!this.hits && rv > 10) this.ctx.slow(0.45, 0.35); }
    this.hits++;
    this.particles.emit((a.x + b.x) / 2, 0.8, (a.z + b.z) / 2, { n: Math.round(clamp(rv / 4, 2, 10)), spread: 9, up: 5, color: 0xfff0b8, size: 0.6, life: 0.4, grav: 20 });
  }
  // a cap has lost its points
  knock(s) {
    const lost = this.before?.get(s), p = this.p, { hud, sound } = this.ctx;
    if (!lost || s.p === p) return;
    this.before.set(s, 0);
    if (p.hand) { p.knocked++; hud.say(`${s.p.c.name} −${lost}`, 'green', { dur: 0.7 }); }
    else if (s.p.hand) { this.news = true; sound.miss(); hud.say(`−${lost}`, 'red', { dur: 1.1, sub: `knocked away by ${p.c.name}` }); }
  }

  // a rival thinks: a few throws tried out in its head, and the one that leaves it best off. The hand is not as exact as the head
  choose(p) {
    const r = this.r, wild = () => (r() + r() + r() - 1.5) * 2, tries = [[0, 0], [1.5, 3.6], [1.5, -3.6], [-3.6, 0], [4, 0]].map(([x, z]) => [TEE + x, z]);
    const eager = this.at([0.35, 0.6, 0.85, 1]);
    for (const c of this.caps) if (c.live && c.p !== p && pointsAt(c) && r() < eager) tries.push([c.x + 4 + 6 * r(), c.z]);
    const off = ([x, z], k) => { const e = p.err * k, dist = x + wild() * e; return { v: speedFor(dist), a: Math.atan2(z + wild() * e * 0.55, x - REL_X), pull: clamp((dist - REACH[0]) / (REACH[1] - REACH[0]), 0, 1) }; };
    let best = null, most = -1e9;
    for (const t of tries) { const w = this.worth(p, off(t, 0)) + this.worth(p, off(t, 0.6)) + this.worth(p, off(t, 0.6)); if (w > most) { most = w; best = t; } }
    return off(best, 1);
  }
  worth(p, { v, a }) {
    const list = this.caps.filter((c) => c.live).map((c) => ({ p: c.p, x: c.x, z: c.z, vx: 0, vz: 0, w: 0, spin: 0, live: true }));
    list.push({ p, x: REL_X, z: 0, vx: Math.cos(a) * v, vz: Math.sin(a) * v, w: 0, spin: 0, live: true });
    for (let k = 0; k < 220 && !still(list); k++) this.roll(list, 1 / 45, false);
    const pts = (q) => q.total + list.reduce((n, c) => n + (c.p === q && c.live ? pointsAt(c) : 0), 0), rest = this.players.filter((q) => q !== p).map(pts);
    return pts(p) - 0.5 * Math.max(...rest) - 0.15 * rest.reduce((n, x) => n + x, 0);
  }

  settle() {
    const { hud, sound } = this.ctx, s = this.cur, p = this.p;
    // too short to count: it goes, so it is not in the way for good
    if (s.live && s.x < TEE - 34) { s.live = false; s.gone = 0; }
    for (const c of this.caps) if (c.live && this.before.get(c) && !pointsAt(c)) this.knock(c);
    this.count(); this.to('settled'); sound.setLoop('hiss', 0); sound.setLoop('brush', 0);
    const place = this.board(), own = s.pts, gain = this.now(p) - this.had;
    if (!p.hand) { if (own) this.particles.emit(s.x, 1, s.z, { n: 4 + own, spread: 7, up: 8, color: 0xffffff, size: 0.7, life: 0.5, grav: 22 }); return; }
    hud.hint(''); if (gain > 0) hud.bump();
    if (p.me) this.jot(`cap: pull ${Math.round(this.pull * 100)}%, aim ${this.aim.toFixed(1)}, swept ${this.swept.toFixed(1)} s, ${s.live ? `stopped ${(s.x - TEE).toFixed(0)} along, ${s.z.toFixed(0)} across` : 'gone'}, ${own} points, ${gain >= 0 ? '+' : ''}${gain}, ${this.hits} knocks`);
    if (place === 0 && !this.led) { hud.say('In the lead!', 'gold', { big: true, dur: 1 }); sound.climb(0); }
    else if (own === 5) this.hit(2, 'Bullseye!', { big: true, dur: 0.9 });
    else if (own) this.hit(1, `+${gain > 0 ? gain : own}`, { dur: 0.8 });
    else if (this.hits && gain >= 0) this.hit(1, null); else { hud.say(s.x < TEE ? 'Too short' : 'Too far', 'white', { dur: 0.8 }); sound.miss(); }
    if (own === 5) sound.coin(4);
    this.particles.emit(s.x, 1, s.z, { n: own ? 6 + own * 3 : 0, spread: 8, up: 10, color: own === 5 ? 0xffd34d : 0xffffff, size: 0.8, life: 0.6, grav: 22 });
  }

  // where the cap would come to rest, left alone
  stopAt(s) {
    const q = { x: s.x, z: s.z, vx: s.vx, vz: s.vz };
    for (let k = 0; k < 400 && (q.vx || q.vz); k++) { this.slow(q, 1 / 60, 0, 0); q.x += q.vx / 60; q.z += q.vz / 60; }
    return q;
  }

  // ------------------------------------------------------------- what it looks like
  frame(dt, real) {
    const { hud, sound } = this.ctx, tt = this.ctx.time(), P = this.phase, s = this.cur, mine = !!this.p?.hand;
    this.excite = P === 'slide' ? 0.55 : P === 'settled' || P === 'tally' ? 0.7 : 0.15;
    this.ambient(dt, tt);
    this.line.forEach((c, k) => { c.x = damp(c.x, lineX(k), 7, dt); });
    this.caps = this.caps.filter((c) => {
      if (c.sweep) { c.x += 130 * dt; c.spin += 9 * dt; if (c.x > BACK + 2) { c.sweep = false; c.gone = 0; c.vx = 1; } }
      if (c.gone != null) c.gone = Math.min(1, c.gone + dt * 2.2);
      const g = c.gone || 0;
      c.mesh.position.set(c.x + (g ? Math.sign(c.vx) * g * 2 : 0), g ? -g * 1.4 : 0, c.z); c.mesh.rotation.set(g * 1.4, c.spin, 0); c.mesh.visible = g < 1 && !this.podiumUp;
      if (g) c.mesh.scale.setScalar(1 - g * 0.6);
      if (g >= 1 && c !== s) { this.put(c); return false; }
      return true;
    });
    // the aim: dots to where it would stop, fewer of them in the higher rounds
    const aiming = P === 'aim' && this.on && this.ready && this.pull > 0.01;
    this.dots.visible = aiming; this.stopRing.visible = false;
    if (aiming) {
      const a = (this.aim * Math.PI) / 180, L = lerp(REACH[0], REACH[1], this.pull) - REL_X, part = this.p.easy ? 1 : Math.min(1, this.at([1, 0.85, 0.6, 0.45])), n = Math.floor((L * part) / 3.2);
      for (let i = 0; i < 60; i++) { const d = 3 + ((i + ((tt * 3) % 1)) * 3.2), k = i < n - 1 ? 1 : 0; this.m4.makeScale(k, k, k); this.m4.setPosition(REL_X + Math.cos(a) * d, 0, Math.sin(a) * d); this.dots.setMatrixAt(i, this.m4); }
      this.dots.instanceMatrix.needsUpdate = true;
      if (part === 1) { this.stopRing.visible = true; this.stopRing.position.x = REL_X + Math.cos(a) * L; this.stopRing.position.z = Math.sin(a) * L; }
    } else if (P === 'slide' && mine && !this.hits && s.live) {
      const q = this.stopAt(s);
      this.stopRing.visible = q.x < BACK + 6; this.stopRing.position.x = q.x; this.stopRing.position.z = q.z;
    }
    this.stopRing.material.color.set(this.sweepA > 0.3 ? 0xffc93c : 0xffffff); this.stopRing.scale.setScalar(1 + 0.08 * Math.sin(tt * 8));
    // what the caps are worth: all of them after your own throw and at the end of a round, a rival's as it comes to rest
    if (P === 'settled' && this.t < 0.1) { this.shown = s; this.shownT = tt; }
    for (const c of this.caps) { const on = c.pts > 0 && ((P === 'settled' && mine && this.t < 1.2) || P === 'tally' || (c === this.shown && !mine && P !== 'aim' && tt - this.shownT < 0.9)); hud.tag(`c${c.id}`, on ? `+${c.pts}` : null, c.x, 1.4, c.z, c.p.me ? 'mine' : ''); }
    const v = P === 'slide' && s.live ? Math.hypot(s.vx, s.vz) : 0;
    sound.setLoop('hiss', v > 3 ? clamp(v / 130, 0.05, 0.4) * (mine ? 1 : 0.6) : 0);
    this.poseAll(tt, dt);
    hud.rush(P === 'slide' && mine && !this.hits ? this.sweepA * 0.3 : 0);
    this.camera(real, tt);
  }

  // to the hack along the edge of the table, or back home on the inside, so that nobody runs into anybody
  send(q, goal) {
    if (q.goal === goal) return;
    q.goal = goal;
    if (goal === 'hack') q.way = Math.hypot(q.x - HACK.x, q.z - HACK.z) < 3 ? [HACK] : [{ x: q.x, z: -17.5 }, { x: REL_X - 14, z: -17.5 }, { x: REL_X - 13, z: -5 }, HACK];
    else q.way = [...(q.x < 75 ? [{ x: REL_X + 1, z: -12.5 }, { x: q.home.x, z: -12.5 }] : [{ x: q.x, z: -17.5 }, { x: q.home.x, z: -17.5 }]), q.home];
  }
  turn(q, want, rate, dt) { let d = (want - q.ry) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; q.ry += d * (1 - Math.exp(-rate * dt)); }
  walkOn(q, speed, dt) {
    let left = speed * dt;
    while (q.way.length && left > 0) {
      const w = q.way[0], dx = w.x - q.x, dz = w.z - q.z, d = Math.hypot(dx, dz);
      if (d > 0.3) this.turn(q, Math.atan2(dx, dz), 14, dt);
      if (d <= left) { q.x = w.x; q.z = w.z; left -= d; q.way.shift(); } else { q.x += (dx / d) * left; q.z += (dz / d) * left; left = 0; }
    }
    q.walk = ((q.walk || 0) + clamp(speed / 26, 0.8, 4.5) * dt) % 1;
    q.fig.setExpression('happy'); q.fig.setPose(POSES.run(q.walk, 0.75));
  }

  // over a cap that lies in the way
  hop(q) { let h = 0; for (const c of this.caps) if (c.live) h = Math.max(h, 1 - Math.hypot(c.x - q.x, c.z - q.z) / 5); return 3.4 * h * (2 - h); }

  brush(q, sweep = null) {
    q.fig.root.updateMatrixWorld(true);
    const h = q.fig.arms[1].el.localToWorld(this.v3.set(0, -1.1, 0));
    q.brush.position.copy(h);
    if (sweep) q.brush.quaternion.setFromUnitVectors(this.up, sweep.clone().sub(h).normalize()); else q.brush.rotation.set(0, 0, 0.15);
  }
  poseAll(tt, dt) {
    const P = this.phase, s = this.cur, idle = P === 'attract' || P === 'ready', pace = !this.p || this.p.hand ? 1 : this.fast ? HURRY : PACE;
    for (const q of this.players) {
      const fig = q.fig, root = fig.root, up = !idle && s && q === this.p && P !== 'tally' && P !== 'done';
      fig.ground = true;
      if (up && (P === 'aim' || P === 'think') && (!q.way.length || this.on)) this.crouch(q);
      else if (up && P === 'slide' && !q.hand && q.goal === 'hack') { this.crouch(q, clamp(this.t * 9, 0, 1)); }
      else if (up && q.hand && (P === 'slide' || P === 'settled') && q.goal === 'hack') this.along(q, tt, dt);
      else if (!idle && q.way.length) { this.walkOn(q, WALK * pace * (up ? 2.2 : 1), dt); root.position.set(q.x, this.hop(q), q.z); root.rotation.y = q.ry; this.brush(q); }
      else {
        // beside the table, watching
        const w = tt + q.idle, k = Math.floor(w / 3) % 3, here = idle && q.me;
        if (idle) q.ry = here ? -Math.PI / 2 + 0.5 : 0.5; else this.turn(q, q.goal === 'hack' ? Math.PI / 2 : 0.5, 9, dt);
        root.position.set(here ? REL_X - 6 : q.x, 0, here ? 0 : q.z); root.rotation.y = q.ry;
        fig.setExpression('happy');
        fig.setPose((P === 'tally' || P === 'done') && q.got > 0 && q.got === Math.max(...this.players.map((o) => o.got || 0)) ? POSES.cheer(w) : k === 1 ? POSES.wave(w) : P === 'settled' && k === 2 ? POSES.cheer(w) : POSES.stand(w));
        this.brush(q);
      }
    }
  }
  // down in the hack, the cap in front; out: how far the arm has followed the cap
  crouch(q, out = 0) {
    const k = this.pull * (1 - out), x = this.phase === 'slide' ? REL_X : this.cur.x;
    q.way = []; q.x = x - 6.2; q.z = HACK.z; q.ry = Math.PI / 2 - (this.aim * Math.PI) / 180;
    q.fig.root.position.set(q.x, 0, q.z); q.fig.root.rotation.y = q.ry;
    q.fig.setExpression('focus');
    q.fig.setPose({ ...REST, y: -1.6 - k * 0.3, lean: 0.75 + k * 0.1, hipL: 1.2, kneeL: 1.9, hipR: 0.1, kneeR: 1.6, spR: 0.1, shR: 1.15 - k * 0.35 + 0.35 * out, elR: 0.2 * (1 - out), shL: 0.2, abL: 0.5, head: -0.25 });
    q.brush.position.set(x - 5, 0.3, 4.4); q.brush.rotation.set(0, 0.2, -Math.PI / 2);
  }
  // alongside the cap, scrubbing just in front of it
  along(q, tt, dt) {
    const P = this.phase, s = this.cur, fig = q.fig;
    const slide = P === 'slide', sx = Math.min(s.x, BACK), wait = !slide || sx > TEE - 17, tx = wait ? TEE - 16 : sx + 2, tz = s.z + 4.4;
    const nx = damp(q.x, tx, wait ? 6 : 12, dt), nz = damp(q.z, clamp(tz, -11, 12), 8, dt), sp = Math.hypot(nx - q.x, nz - q.z) / Math.max(dt, 1e-3);
    q.x = nx; q.z = nz; this.turn(q, slide ? Math.PI * 0.85 : Math.PI * 0.75, 7, dt);
    fig.root.position.set(nx, 0, nz); fig.root.rotation.y = q.ry;
    q.walk = ((q.walk || 0) + clamp(sp / 14, 0.3, 2.6) * dt) % 1;
    const e = this.sweepA, sw = Math.sin(tt * 26), walk = POSES.walk(q.walk);
    if (slide && !this.hits) {
      fig.setExpression('focus');
      fig.setPose(blendPose(walk, { ...walk, y: -0.5, lean: 0.75, twist: sw * 0.35 * e, head: -0.2, hipL: walk.hipL * 0.6 + 0.35, hipR: walk.hipR * 0.6 + 0.35, kneeL: 0.6, kneeR: 0.6, shL: 1.1, shR: 1.0, elL: 0.5, elR: 0.3, abL: 0.15, abR: 0.1 }, 0.5 + 0.5 * e));
      this.floor ??= new THREE.Vector3(); this.floor.set(sx + 2.6 + sw * 1.4 * e, 0.3, s.z + this.side * 1.2);
      this.brush(q, this.floor);
      if (dt > 0 && e > 0.3) this.particles.emit(this.floor.x, 0.3, this.floor.z, { vx: 0, spread: 3, up: 1.5, color: 0xffffff, size: 0.5, life: 0.35, alpha: 0.6, grav: 3, n: 1 });
    } else {
      const w = tt + 1; fig.setExpression(s.pts || this.hits ? 'wow' : 'sad');
      fig.setPose(blendPose(walk, P === 'settled' && s.pts >= 3 ? POSES.cheer(w) : POSES.stand(w), clamp(1 - sp / 10, 0, 1)));
      this.brush(q);
    }
  }

  camera(dt, tt) {
    const P = this.phase, s = this.cur, R3 = this.ctx.R, wide = R3.camera.aspect > 1.2, over = P === 'tally' || P === 'done' || (this.p?.hand && P !== 'aim');
    if (P === 'attract' || P === 'ready') { this.view({ x: REL_X + 6, y: 4, z: -9, yaw: -0.75 + Math.sin(tt * 0.2) * 0.12, pitch: 0.16, d: 62, fov: 40 }, 0); R3.setFocus(0.42, 0.42, 0.7); return; }
    this.ctx.hud.sayAt(over ? 0.2 : wide ? 0.62 : 0.37);        // not over the target
    if (P === 'aim') this.view({ x: wide ? 86 : 72, y: 0, z: 0, yaw: -Math.PI / 2, pitch: wide ? 0.48 : 0.56, d: 118, fov: 50 }, { all: 4.5 }, dt);
    // the rivals: from one place that shows the thrower and the target, so the picture stays calm
    else if (!over) this.view({ x: wide ? 124 : 81, y: 0, z: 0, yaw: -Math.PI / 2, pitch: wide ? 0.7 : 0.95, d: wide ? 88 : 129, fov: 52 }, { all: 3.6 }, dt);
    else if (P === 'slide') {
      // along with the cap, tipping over to look down on the target
      const k = clamp((s.x - 60) / 60, 0, 1), e = k * k * (3 - 2 * k), x = s.live ? s.x : TEE;
      this.view({ x: lerp(Math.min(x + 36, TEE - 6), TEE + 1, e), y: 0, z: s.live ? s.z * 0.3 * (1 - e) : 0, yaw: -Math.PI / 2, pitch: lerp(0.5, 0.92, e), d: lerp(104, 72, e), fov: 42 }, { all: 5, x: 7 }, dt);
    } else this.view({ x: TEE + 1, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0.95, d: 68, fov: 42 }, { all: 4 }, dt);
    R3.setFocus(0.45, 0.6, 0.9);
  }
}

export default {
  id: 'curling', name: 'Curling', season: 'Winter', better: 'higher', shared: true,
  how: [{ g: 'pull', text: '<b>Pull back</b> and let go. Knock the others’ caps away!' }, { g: 'rub', text: '<b>Rub</b> to carry the cap further, on one side to bend it.' }],
  goal: 'Three rounds, everyone in turn',
  models: ['kitchen', 'home', 'garage'],
  loading: 'Polishing the kitchen table…',
  create: (ctx) => new Curling(ctx),
};
