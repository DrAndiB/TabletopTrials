// Biathlon: three laps round the coffee table, five shots at the end of the first two, then a last lap to the finish.
// Staying in the green builds up speed (the bar under the pulse). Before the range the green moves down to a calm pulse.
// The rivals are bound by the same rules: each has a pace of their own, never above yours at full speed, and loses the
// time of every penalty loop. Holding drives the pulse up, letting go
// brings it down; with the pulse in the green you fly, over the top you run out of breath. The sight sways with the
// pulse, so ease off before the range, and tap as it crosses the cap. Every miss is a turn on the penalty loop.
import * as THREE from '../../vendor/three.bundle.js';
import { LoungeStage, LAP, RANGES, LINE, CAP, SHOTS, PEN, PEN_IN, EXIT, trackAt, skiAt, penAt, penLength } from '../stages/biathlon.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { ORD, clamp, damp, lerp } from '../play.js';
import { rng } from '../util.js';

const RIDE = [57.5, 61.4, 61.8, 62.3, 63.2];         // the best rival's speed on the flat (yours in the green: 54, at full speed 66)
const MISS = [0.34, 0.22, 0.17, 0.14, 0.1];        // how often the rivals miss
const AIMING = [4.6, 4.2, 3.9, 3.6, 3.4];          // and how long they take for five shots, up to 0.8 s more
const SEEN = 0.045;                                // the picture a finger answers is this old: the shot counts where the sight was then, if that is better
const CALM = 150, REST_TO = 0.33;                  // so long before the mat the green moves down, to a pulse of 120
const LAPS = RANGES + 1, FIN = LAPS * LAP + LINE;  // where the race ends
const MID = 0.68, ZONE = [0.32, 0.27, 0.23, 0.2]; // the good part of the pulse: its middle, how wide
const KIND = { flat: 1, stadium: 1, runout: 1, curve: 1, top: 0.95, climb: 0.7, descent: 1.35, pen: 0.9 };
const TAU = Math.PI * 2;
const AIM = { ...REST, lean: 0.12, head: 0.1, shL: 1.45, shR: 1.35, abL: 0.05, elL: 0.25, elR: 0.7, hipL: 0.15, kneeL: 0.2, hipR: -0.1 };

class Biathlon extends LoungeStage {
  async build() {
    await super.build();
    // the sight: a ring and four ticks
    const K = this.ctx.kit, c = K.TX.makeCanvas(128), g = c.getContext('2d');
    for (const [col, w] of [['#1f1a17', 17], ['#ffffff', 9]]) {
      g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(64, 64, 42, 0, TAU); g.stroke();
      for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4; g.beginPath(); g.moveTo(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26); g.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); g.stroke(); }
      g.fillStyle = col; g.beginPath(); g.arc(64, 64, w * 0.5, 0, TAU); g.fill();
    }
    this.sight = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.TX.toTexture(c, { wrap: false }), transparent: true, depthTest: false, depthWrite: false }));
    this.sight.scale.set(4.6, 4.6, 1); this.sight.renderOrder = 9; this.sight.visible = false; K.group.add(this.sight);
  }

  reset() {
    this.setMarks(60, 1, (v) => `${v.toFixed(1)} s`, { better: 'lower' });      // who is the strongest today; the times come from plan()
    const rank = [...this.ctx.rivals].sort((a, b) => a.value - b.value);
    this.setCaps();
    this.sight.visible = false;
    const w = this.win(this.at(ZONE)); this.zone = [MID - w / 2, Math.min(0.94, MID + w / 2)];
    for (const sk of this.skiers) {
      sk.s = this.startS(sk); sk.st = 'ski'; sk.v = 0; sk.d = 0; sk.n = 0; sk.lap = 0; sk.time = null; sk.shots = [];
      if (!sk.me) this.plan(sk, rank.indexOf(sk.c)); this.stand(sk);
    }
    this.p = 0.3; this.pv = 0; this.flow = 0; this.blown = false; this.hits = 0; this.k = 0; this.push = 0; this.owe = 0; this.lastPlace = null; this.early = false; this.said = 0; this.beat = 0; this.aim = null; this.visits = 0; this.streak = 0; this.blows = 0; this.greenT = 0; this.skiT = 0; this.bell = false; this.near = false;
    this.cut();
  }
  start() { this.beginCount(); }

  // ------------------------------------------------------------- rivals: the whole race worked out beforehand
  plan(sk, rank) {
    const r = rng(sk.c.seed * 17 + Math.floor(this.r() * 1e6)), miss = clamp(this.at(MISS), 0.02, 0.45), T = sk.c.mark, ride = this.at(RIDE) - 1.3 * rank + (r() - 0.5) * 0.8;
    let m = [0, 1].map(() => Array.from({ length: SHOTS }, () => (r() < miss ? 1 : 0)).reduce((a, b) => a + b, 0));
    // how long the way takes at an even effort, a point every 4 units
    const s0 = sk.s, N = Math.ceil((FIN + 40 - s0) / 4), tab = new Float32Array(N + 1);
    for (let k = 1; k <= N; k++) {
      const s = s0 + k * 4 - 2, u = s % LAP, near = s < RANGES * LAP ? Math.abs(u - sk.mat) : 99, off = Math.min(1, (0.25 + (s - s0) / 60));
      tab[k] = tab[k - 1] + 4 / (50 * KIND[trackAt(u).kind] * clamp(near / 26, 0.3, 1) * off);
    }
    sk.nom = (s) => { const q = clamp((s - s0) / 4, 0, N - 0.001), i = Math.floor(q); return lerp(tab[i], tab[i + 1], q - i); };
    sk.inv = (t) => { let a = 0, b = N; while (b - a > 1) { const c = (a + b) >> 1; if (tab[c] > t) b = c; else a = c; } return s0 + 4 * (a + (t - tab[a]) / Math.max(1e-4, tab[b] - tab[a])); };
    const legs = [], mats = [sk.mat, LAP + sk.mat], shoot = m.map(() => this.at(AIMING) + r() * 0.8), loops = (n) => (n ? penLength(n) / (ride * 0.82) : 0);
    let ski = 0, at = s0;
    // somebody in the family: their time stands, with the misses that go best with it
    if (T != null) { const way = sk.nom(FIN) - sk.nom(s0), off = (n) => Math.abs((T - 0.25 - shoot[0] - shoot[1] - loops(n >> 1) - loops(n - (n >> 1))) / way - 50 / 60); let n = 0; for (let k = 1; k <= 8; k++) if (off(k) < off(n)) n = k; m = [n >> 1, n - (n >> 1)]; }
    const pen = m.map(loops);
    mats.forEach((x, k) => {
      legs.push({ k: 'ski', a: at, b: x }); legs.push({ k: 'shoot', d: shoot[k], miss: m[k], lap: k });
      if (m[k]) { legs.push({ k: 'ski', a: x, b: k * LAP + PEN_IN }); legs.push({ k: 'pen', d: pen[k], n: m[k], lap: k }); at = (k + 1) * LAP + EXIT; } else at = x;
    });
    legs.push({ k: 'ski', a: at, b: FIN });
    for (const l of legs) if (l.k === 'ski') ski += sk.nom(l.b) - sk.nom(l.a);
    const f = T != null ? Math.max(0.3, (T - 0.25 - shoot[0] - shoot[1] - pen[0] - pen[1]) / ski) : 50 / ride;
    let t = 0.25;
    for (const l of legs) { l.t0 = t; t += l.k === 'ski' ? (sk.nom(l.b) - sk.nom(l.a)) * f : l.d; l.t1 = t; }
    // which shots miss
    for (const l of legs) if (l.k === 'shoot') { l.ok = Array(SHOTS).fill(true); for (let k = 0; k < l.miss; k++) { let i; do { i = Math.floor(r() * SHOTS); } while (!l.ok[i]); l.ok[i] = false; } }
    sk.legs = legs; if (T == null) sk.c.value = Math.round(t * 10) / 10;
  }
  rival(sk, t) {
    const l = sk.legs.find((x) => t < x.t1) || sk.legs[sk.legs.length - 1], u = clamp((t - l.t0) / (l.t1 - l.t0), 0, 1), was = sk.s;
    sk.st = l.k;
    if (l.k === 'ski') { sk.s = t >= l.t1 ? Math.min(FIN + 46, FIN + (t - l.t1) * 40 * Math.max(0.35, 1 - (t - l.t1) * 0.3)) : sk.inv(lerp(sk.nom(l.a), sk.nom(l.b), u)); sk.lap = Math.floor(sk.s / LAP); }
    else if (l.k === 'shoot') {
      sk.lap = l.lap; sk.s = l.lap * LAP + sk.mat; const n = Math.min(SHOTS, Math.floor(u * (SHOTS + 0.6)));
      if (sk.fired !== l.lap * 10 + n) { sk.fired = l.lap * 10 + n; if (n === 0) this.capsUp(sk.i); else if (l.ok[n - 1]) { const c = this.targets[sk.i][n - 1]; if (c.flip < 0) c.flip = 0; } }
    } else { sk.lap = l.lap; sk.n = l.n; sk.d = u * penLength(l.n); sk.s = l.lap * LAP + PEN_IN + u * 62; }
    sk.v = Math.abs(sk.s - was) * 60;
  }
  capsUp(i) { for (const t of this.targets[i]) { t.flip = -1; t.cap.visible = true; t.cap.rotation.x = 0; t.cap.position.set(t.x, t.y, t.z); } }

  // ------------------------------------------------------------- the player
  update(dt) {
    this.t += dt;
    const evs = this.ctx.presses(), now = this.ctx.time(), me = this.me, { hud, sound, buzz, stick } = this.ctx;
    if (this.phase === 'count') {
      const go = this.countdown(evs);
      if (go) { this.to('race'); this.startT = this.gone; me.v = 12 + go.q * 12; this.p = 0.4 + go.q * 0.08; hud.hint('hold', '<b>Hold</b> and let go: stay in the green'); }
      return;
    }
    if (this.phase !== 'race' && this.phase !== 'over') return;
    for (const sk of this.skiers) if (!sk.me) this.rival(sk, now - this.gone);
    if (this.phase === 'over') {
      me.v = damp(me.v, 0, 1.6, dt); me.s = Math.min(FIN + 60, me.s + me.v * dt); this.push = 0;
      if (this.t > 1.8) this.jot(`in the green ${Math.round((100 * this.greenT) / Math.max(0.1, this.skiT))}%, out of breath ${this.blows} times, ranges ${this.visits}`);
      if (this.t > 1.8) this.done(this.time, `${this.hits} of ${RANGES * SHOTS} caps`);
      return;
    }
    if (me.st === 'shoot') return this.shoot(dt, evs, now);
    this.heart(dt, stick.down);
    const kind = me.st === 'pen' ? 'pen' : trackAt(me.s % LAP).kind, [lo, hi] = this.zone, p = this.p;
    // how fast this pulse goes
    const q = this.near ? 1 : p < lo ? 0.25 + 0.75 * (p / lo) : p <= hi ? 1 : 1 - ((p - hi) / (1 - hi)) * 0.45;
    let want = (30 + 24 * q + 12 * this.flow) * KIND[kind];
    if (kind === 'descent') want = Math.max(want, 66);
    if (this.blown) want *= 0.55;
    me.v = damp(me.v, want, want > me.v ? 1.8 : 1.4, dt);
    if (me.st === 'pen') {
      me.d += me.v * dt;
      if (me.d >= penLength(me.n)) { me.st = 'ski'; me.lap++; me.s = me.lap * LAP + EXIT; this.owe = 0; }
    } else {
      const mat = me.lap * LAP + me.mat, left = me.lap >= RANGES || this.visits === me.lap + 1 ? 1e9 : mat - me.s;
      if (left < 30) me.v = Math.min(me.v, Math.sqrt(2 * 95 * Math.max(0, left)) + 3);
      // the green moves down: easing off is right now, and costs nothing
      this.near = left < CALM;
      if (this.near && this.said !== me.lap + 1) { this.said = me.lap + 1; hud.say('Range ahead', 'white', { dur: 1.3, sub: 'Let go!' }); buzz('go'); }
      if (this.near) hud.hint(this.p > REST_TO ? 'release' : '', '<b>Let go</b>: a calm pulse shoots better');
      me.s += me.v * dt;
      if (left <= 0.4) { me.s = mat; this.range(now); return; }
      if (this.owe && me.s >= me.lap * LAP + PEN_IN) { me.st = 'pen'; me.d = 0; me.n = this.owe; }
      else if (Math.floor(me.s / LAP) > me.lap) me.lap = Math.floor(me.s / LAP);
      if (!this.bell && me.s >= RANGES * LAP + LINE - 12) { this.bell = true; hud.say('Last lap!', 'gold', { big: true, dur: 1.2, sub: ORD[this.lastPlace ?? 0] }); sound.bell(); buzz('go'); hud.hint(''); }
      if (me.s >= FIN) this.finish(now);
    }
    void buzz; void sound;
  }
  heart(dt, hold) {
    const { hud, sound, buzz } = this.ctx, me = this.me, kind = me.st === 'pen' ? 'pen' : trackAt(me.s % LAP).kind, [lo, hi] = this.zone;
    if (this.blown) hold = false;
    const up = 0.44 * (kind === 'climb' ? 1.5 : kind === 'descent' ? 0.5 : 1), dn = 0.36 * (kind === 'climb' ? 0.5 : kind === 'descent' ? 1.7 : 1) * (this.blown ? 1.1 : 1);
    this.pv = damp(this.pv, hold ? up : -dn, 6, dt);
    this.p = clamp(this.p + this.pv * dt, 0.08, 1);
    this.push = damp(this.push, hold ? 1 : 0, 9, dt);
    const good = this.near ? this.p <= REST_TO : this.p >= lo && this.p <= hi && !this.blown;
    this.skiT += dt; if (good) this.greenT += dt;
    const was = this.flow; if (!this.near) this.flow = clamp(this.flow + (good ? dt * 0.42 : -dt * 1.3), 0, 1);
    if (was < 1 && this.flow >= 1) { hud.say('Full speed!', 'gold', { dur: 0.8 }); sound.climb(1); buzz('good'); }
    if (this.p >= 1 && !this.blown) { this.blown = true; this.blows++; this.miss('Out of breath!', { big: true, dur: 1 }); }
    if (this.blown && this.p < 0.55) { this.blown = false; hud.say('Off again', 'green', { dur: 0.6 }); }
    this.beats(dt, this.p > hi ? 0.5 : 0);
  }
  // the heart, heard and felt
  beats(dt, vol) { this.beat += dt * ((85 + 105 * this.p) / 60); if (this.beat >= 1) { this.beat -= 1; if (vol) { this.ctx.sound.thump(0.35 * vol); this.ctx.buzz('tick'); } } }

  // on the mat
  range(now) {
    const me = this.me, { hud, stick } = this.ctx;
    me.st = 'shoot'; me.v = 0; this.k = 0; me.shots = []; this.visits = me.lap + 1; this.push = 0; this.flow = 0; this.blown = false; this.near = false;
    this.rangeT = now; this.rangeP = this.p; this.shotAt = []; this.tapped = [];
    this.capsUp(me.i); this.next(now, 0.35);
    hud.hint('tap', '<b>Tap</b> as the sight crosses the cap'); void stick;
  }
  next(now, wait) { const from = this.aim ? { x: this.aim.wx, y: this.aim.wy } : null, r = () => this.r() * TAU, c = this.targets[this.me.i][Math.min(SHOTS - 1, this.k)]; this.aim = { t0: now, from, f: [r(), r(), r()], ready: now + wait, wx: c.x, wy: c.y }; }
  // where the sight is, in caps' radii from the middle of the cap
  sway(t) {
    const a = this.aim, A = lerp(1.7, 4.4, this.p) * this.at([0.82, 1, 1.12, 1.22]) * (this.ctx.easy ? 0.6 : 1), u = t - a.t0;
    const kick = Math.exp(-this.beat * 5) * 0.3;
    return [A * (0.78 * Math.sin(TAU * 0.68 * u + a.f[0]) + 0.32 * Math.sin(TAU * 1.15 * u + a.f[1])), A * (0.38 * Math.sin(TAU * 0.93 * u + a.f[2]) + kick * 0.6)];
  }
  // how long after (or, below 0, before) the sight was closest to the middle, in seconds
  timing(t) { let best = 99, at = 0; for (let u = -0.36; u < 0.361; u += 0.02) { const [x, y] = this.sway(t + u), d = Math.hypot(x, y) + Math.abs(u) * 1.2; if (d < best) { best = d; at = u; } } return -at; }
  shoot(dt, evs, now) {
    const me = this.me, { hud, sound, buzz } = this.ctx, a = this.aim;
    this.p = Math.max(0.12, this.p - 0.06 * dt); this.pv = 0; this.beats(dt, 1);
    if (this.k >= SHOTS) {
      if (now > a.ready) {
        const miss = me.shots.filter((x) => !x).length; this.owe = miss; me.st = 'ski'; me.v = 8; this.sight.visible = false; this.aim = null;
        const late = this.tapped.filter((x, k) => !me.shots[k] && x > 0.03).length, soon = this.tapped.filter((x, k) => !me.shots[k] && x < -0.03).length;
        if (miss) { hud.say(miss === 1 ? 'One penalty loop' : `${miss} penalty loops`, 'white', { dur: 1.6, sub: this.rangeP > 0.4 ? `Pulse ${Math.round(85 + 105 * this.rangeP)}: let go sooner` : miss > 1 && late > soon ? 'Tap a little sooner' : miss > 1 && soon > late ? 'Tap a little later' : '' }); hud.hint('hold', '<b>Hold</b> and let go: stay in the green'); }
        else { this.flow = 1; me.v = 34; this.p = MID; hud.say('Clean shooting!', 'gold', { big: true, dur: 1.1 }); sound.climb(0); this.punch(0.08); hud.hint(''); }
        hud.tries([]);
      }
      return;
    }
    const tap = evs.find((e) => e.k === 'down');
    if (!tap || now < a.ready) return;
    const [x, y] = [tap.t, tap.t - SEEN].map((u) => this.sway(u)).sort((p, q) => Math.hypot(...p) - Math.hypot(...q))[0], hit = Math.hypot(x, y) < 1.08 * (this.ctx.easy ? 1.25 : 1), c = this.targets[me.i][this.k];
    me.shots.push(hit); this.k++; me.kick = 1; this.shotAt.push(Math.hypot(x, y).toFixed(1));
    const off = this.timing(tap.t); this.tapped.push(off);
    if (this.k === SHOTS) this.jot(`range ${this.visits}: ${me.shots.filter(Boolean).length} of ${SHOTS}, off by ${this.shotAt.join(' ')} caps, tapped ${this.tapped.map((v) => `${v > 0 ? '+' : ''}${Math.round(v * 1000)}`).join(' ')} ms, pulse ${Math.round(85 + 105 * this.rangeP)}, ${(now - this.rangeT).toFixed(1)} s`);
    const gp = me.gun.getWorldPosition(this.tv ??= new THREE.Vector3());
    this.particles.emit(gp.x, gp.y + 0.2, gp.z - 5, { n: 6, spread: 3, up: 2, color: 0xffffff, size: 0.9, life: 0.4, alpha: 0.7, grav: 0 });
    sound.play('cork') || sound.pop();
    if (hit) { sound.play('cap', { when: 0.05, v: 0.9 }); c.flip = 0; this.hits++; this.hit(Math.hypot(x, y) < 0.45 ? 2 : 1, null, { punch: 0.05 }); this.particles.emit(c.x, c.y, c.z + 1, { n: 10, spread: 9, up: 6, color: 0xffd34d, size: 0.6, life: 0.5, grav: 26 }); }
    else { this.miss(off > 0.03 ? 'Too late' : off < -0.03 ? 'Too early' : 'Missed', { dur: 0.6, shake: 0.3 }); this.particles.emit(c.x + x * CAP.r, c.y + y * CAP.r, c.z, { n: 6, spread: 5, up: 3, color: 0xd8b07c, size: 0.6, life: 0.4, grav: 26 }); }
    void buzz;
    this.next(now, this.k >= SHOTS ? 0.45 : 0.22);
  }
  finish(now) {
    const { hud, sound, buzz } = this.ctx, me = this.me;
    this.time = Math.round((now - this.startT - (me.s - FIN) / Math.max(10, me.v)) * 10) / 10; this.to('over');      // as it is shown: the same time is a win
    const place = this.ctx.rivals.filter((c) => c.value < this.time).length;
    hud.hint(''); hud.gauge(null); hud.say(place === 0 ? 'First!' : ORD[place], place === 0 ? 'gold' : 'white', { big: true, dur: 1.3, sub: `${this.time.toFixed(1)} s` });
    sound.climb(place); buzz('good'); this.ctx.slow(0.4, 0.6); this.punch(0.1);
  }

  // ------------------------------------------------------------- what it looks like
  frame(dt, real) {
    const { hud, sound } = this.ctx, tt = this.ctx.time(), P = this.phase, me = this.me, live = P === 'race' || P === 'over';
    this.excite = live ? 0.45 : 0.15;
    this.ambient(dt, tt);
    for (const sk of this.skiers) this.poseSkier(sk, dt, tt);
    const aiming = P === 'race' && me.st === 'shoot' && this.aim;
    this.sight.visible = !!aiming && this.k < SHOTS;
    if (aiming) {
      const c = this.targets[me.i][Math.min(SHOTS - 1, this.k)], [x, y] = this.sway(tt), a = this.aim, u = Math.exp(-(tt - a.t0) * 11);
      a.wx = c.x + x * CAP.r; a.wy = c.y + y * CAP.r;
      if (a.from) { a.wx = lerp(a.wx, a.from.x, u); a.wy = lerp(a.wy, a.from.y, u); }
      this.sight.position.set(a.wx, a.wy, c.z + 1.2);
      const on = Math.hypot(x, y) < 1 && tt >= a.ready;
      this.sight.material.color.set((this.lv < 1.2 || this.ctx.easy) && on ? 0x7be495 : tt < a.ready ? 0xb8b0a6 : 0xffffff);
      hud.tries(Array.from({ length: SHOTS }, (_, k) => ({ s: k < me.shots.length ? (me.shots[k] ? 'done' : 'bad') : k === me.shots.length ? 'now' : '' })));
    }
    if (live) {
      const t = tt - this.gone;
      hud.num(P === 'over' ? this.time.toFixed(1) : t.toFixed(1), P === 'over' ? '' : me.st === 'pen' ? 'penalty loop' : me.st === 'shoot' ? '' : this.bell ? 'last lap' : `lap ${Math.min(LAPS, me.lap + 1)} of ${LAPS}`);
      const prog = (sk) => (sk.st === 'pen' && sk.me ? sk.lap * LAP + PEN_IN + (sk.d / penLength(sk.n)) * 62 : sk.s);
      const rows = this.skiers.map((sk) => { const end = sk.me ? this.time : t >= sk.c.value ? sk.c.value : null, fin = sk.me ? P === 'over' : end != null; return { c: sk.c, me: sk.me, s: fin ? 1e6 - end : prog(sk), text: fin ? end.toFixed(1) : null }; }).sort((a, b) => b.s - a.s);
      hud.ladder(rows.map((r, k) => ({ c: r.c, text: r.text || ORD[k] })));
      const place = rows.findIndex((r) => r.me); if (P === 'race' && this.lastPlace != null && place < this.lastPlace) sound.climb(place); this.lastPlace = place;
    }
    if (P === 'race') {
      const [lo, hi] = this.zone, p = this.p, shooting = me.st === 'shoot';
      const zone = shooting ? null : this.near ? [0, REST_TO] : this.zone, good = shooting || this.near ? p <= REST_TO : p >= lo && p <= hi;
      hud.gauge(p, { needle: true, zone, tone: this.blown ? '#ff6a4d' : good ? '#7be495' : p > hi ? '#ff6a4d' : 'gold', label: `pulse ${Math.round(85 + 105 * p)}`, boost: shooting ? null : this.flow });
    }
    // the rivals' penalty loops, for all to see
    for (const sk of this.skiers) if (!sk.me) hud.tag(`pen${sk.i}`, P === 'race' && sk.st === 'pen' ? `${sk.n} loop${sk.n > 1 ? 's' : ''}` : null, sk.holder.position.x, 14, sk.holder.position.z);
    sound.setLoop('hiss', live && me.st !== 'shoot' ? clamp(me.v / 300, 0, 0.24) : 0, 1400 + me.v * 20);
    hud.rush(P === 'race' && me.st === 'ski' ? clamp(this.flow * 0.5 + (me.v - 62) / 30, 0, 0.7) : 0);
    hud.sayAt(P !== 'race' ? null : me.st === 'shoot' ? 0.45 : this.ctx.R.camera.aspect > 1.2 ? 0.43 : null);      // not over the caps, sideways not over the pulse
    this.camera(real, tt);
  }

  poseSkier(sk, dt, tt) {
    const P = this.phase, fig = sk.fig, live = P === 'race' || P === 'over' || P === 'done';
    if (P === 'attract') { this.stand(sk); this.sling(sk, false); const w = tt + sk.idle; fig.ground = true; fig.setPose((Math.floor(w / 3) % 3) === 1 ? POSES.wave(w) : POSES.stand(w)); return; }
    const p = sk.st === 'pen' ? penAt(sk.d, sk.n, sk.lane) : skiAt(sk.s, sk.lane, sk.mat);
    // turning to the target and back
    sk.turn = damp(sk.turn || 0, sk.st === 'shoot' ? 1 : 0, 12, dt);
    let ry = Math.atan2(-p.dz, p.dx); if (sk.turn > 0.01) { let d = Math.PI / 2 - ry; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; ry += d * sk.turn; }
    this.put(sk, p, ry); this.sling(sk, sk.turn > 0.6);
    sk.kick = Math.max(0, (sk.kick || 0) - dt * 6); if (sk.turn > 0.6) sk.gun.position.x -= sk.kick * 0.7;
    fig.ground = true;
    let pose;
    const push = sk.me ? this.push : 0.7, done = live && sk.s > FIN;
    if (!live) pose = { ...POSES.tuck(0), lean: 0.6, y: -0.6 };
    else if (done && sk.v < 14) pose = (sk.me ? this.lastPlace === 0 : false) ? POSES.cheer(tt) : POSES.wave(tt + sk.idle);
    else if (sk.turn > 0.5) pose = { ...AIM, lean: 0.12 - 0.12 * sk.kick };
    else if (p.kind === 'descent') pose = POSES.tuck(Math.sin(tt * 3) * 0.2);
    else {
      const v = sk.v || 0; sk.anim = (sk.anim + (0.55 + 0.75 * push) * (v / 48) * dt) % 1;
      const w = sk.anim * TAU, sw = Math.sin(w), e = 0.35 + 0.65 * push;
      if (sk.me && P === 'race' && Math.sign(sw) !== sk.foot) { sk.foot = Math.sign(sw); this.ctx.sound.play('ski', { v: 0.25 + 0.5 * push, pan: 0.25 * sk.foot }); }
      // skating: the legs push out to the sides, the arms swing along; bent over uphill, hanging when out of breath
      pose = { ...REST, y: -0.5 - 0.35 * push, lean: 0.35 + 0.25 * push + (p.kind === 'climb' ? 0.25 : 0), roll: -0.2 * sw * e, hipL: 0.45 + 0.35 * sw * e, hipR: 0.45 - 0.35 * sw * e, kneeL: 0.75 + 0.3 * sw * e, kneeR: 0.75 - 0.3 * sw * e, spL: 0.12 + 0.42 * Math.max(0, -sw) * e, spR: 0.12 + 0.42 * Math.max(0, sw) * e, vee: 0.24, shL: 0.2 - 1.1 * sw * e, shR: 0.2 + 1.1 * sw * e, elL: 0.7, elR: 0.7, abL: 0.25, abR: 0.25, head: -0.2 };
      if (sk.me && this.blown) pose = blendPose(pose, { ...pose, lean: 1, head: 0.5, shL: 0.9, shR: 0.9, elL: 0.1, elR: 0.1 }, 0.9);
    }
    fig.setExpression(sk.me && this.blown ? 'dizzy' : done ? 'wow' : live ? 'focus' : 'happy'); fig.setPose(pose);
    if (dt > 0 && live && sk.v > 20 && Math.random() < (sk.me ? 0.5 : 0.25)) { const h = sk.holder.position, hot = sk.me && this.flow >= 1; this.particles.emit(h.x, h.y - 0.6, h.z, { spread: 2.5, up: 2, color: hot ? 0xffe27a : 0xffffff, size: hot ? 0.9 : 0.7, life: 0.45, alpha: 0.55, grav: 5, n: 1 }); }
  }

  camera(dt, tt) {
    const P = this.phase, me = this.me, h = me.holder.position;
    if (P === 'attract') { this.view({ x: h.x, y: 6, z: h.z, yaw: Math.PI / 2 - 0.45 + Math.sin(tt * 0.2) * 0.12, pitch: 0.12, d: 48 }, 0); this.ctx.R.setFocus(0.42, 0.42, 0.7); return; }
    if (P === 'race' && me.st === 'pen') { this.view({ x: PEN.x + 3 + (h.x - PEN.x) * 0.35, y: 3, z: PEN.z + 8, yaw: -0.45, pitch: 0.42, w: 44, fov: 36 }, { all: 3.5, yaw: 5 }, dt); this.ctx.R.setFocus(0.45, 0.5, 0.8); return; }
    if (P === 'race' && me.st === 'shoot') {
      const mid = this.targets[me.i][2];
      this.view({ x: mid.x, y: mid.y - 7.5, z: mid.z, yaw: 0, pitch: 0.24, w: 24, fov: 34 }, { all: 5, x: 6 }, dt);
      this.ctx.R.setFocus(0.45, 0.45, 0.8); return;
    }
    const ry = me.holder.rotation.y, dx = Math.cos(ry), dz = -Math.sin(ry), yaw = Math.atan2(-dx, -dz);
    if (P === 'over' || P === 'done') this.view({ x: h.x, y: h.y + 4, z: h.z, yaw: yaw + 2.5, pitch: 0.2, d: 44, fov: 38 }, { all: 2.2, x: 8, y: 8, z: 8 }, dt);
    const down = P === 'race' && me.st === 'ski' && trackAt(me.s % LAP).kind;
    if (P !== 'over' && P !== 'done') this.view({ x: h.x + dx * 24, y: h.y + (down === 'descent' || down === 'top' ? -2 : 5), z: h.z + dz * 24, yaw, pitch: down === 'descent' || down === 'top' ? 0.5 : 0.3, d: 66, fov: 40 + clamp((me.v - 45) * 0.35, 0, 9) }, P === 'race' ? { all: 4, x: 11, y: 7, z: 11, yaw: 4.5 } : 0, dt);
    this.ctx.R.setFocus(0.47, 0.5, 0.8);
  }
}

export default {
  id: 'biathlon', name: 'Biathlon', season: 'Winter', better: 'lower',
  how: [{ g: 'hold', text: '<b>Hold</b> and let go to keep the pulse in the green. The longer you stay, the faster you get.' }, { g: 'tap', text: 'At the range, <b>tap</b> as the sight crosses the cap. A miss costs about two seconds.' }],
  goal: 'Three laps, ten caps to hit',
  models: ['living', 'xmas'],
  loading: 'Fluffing up the cotton wool…',
  create: (ctx) => new Biathlon(ctx),
};
