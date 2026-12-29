// Flying rings: along the washing line from ring to ring. Hold on and swing; let go and fly to the next one, which the hands
// catch by themselves. The dots show where a jump would end: they turn gold as soon as it gets there, and letting go at that
// very moment gives speed for the next one. A gold mark on the way of the hands shows beforehand where that will be. A
// moment too soon still counts; more than that, and it is down onto the sheet, a bounce and a second lost. First to the
// golden ring wins, and for gold there must not be a single fall.
import * as THREE from '../../vendor/three.bundle.js';
import { WashingStage, LINE, STRAP, GAP, RINGS, LANE, SHEET, BOARD, GOAL } from '../stages/rings.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, lerp, ease, Pacer, ORD } from '../play.js';

const G = 105, L = STRAP + 4;            // gravity; from the line to the middle of a hanging body
const HAND = 7.9;                        // from the soles to the hands
// how far it swings: at least, after a good jump, and with a run of perfect ones. LOW is not much less than MID, so that the
// gold comes at nearly the same time after every catch: with a slow swing it came late, and whoever kept the rhythm fell
const LOW = 69, MID = 71, HIGH = 86;
const START = -52;                       // degrees
const NOW = 0.1, SOON = 0.24;            // seconds after the dots have turned gold: perfect, and good
const EARLY = [0.08, 0.045, 0.02, 0.01]; // let go so many seconds too soon, and it still goes, just when the gold comes
const PAR = [12.0, 11.6, 11.0, 10.6, 10.2];
const GOLD = 1.3;                        // from here on (gold, even when the rivals ease off) a fall costs so much that only a run without one wins
const CATCH = [8.4, 7.6, 7.0, 6.6];      // how near the hands have to come
const DOTS = 16, ZONE = 9, LAST = RINGS - 1;
const rad = (a) => (a * Math.PI) / 180, deg = (a) => (a * 180) / Math.PI;
const swing = (a) => (G / L) * (1 - Math.cos(rad(a)));      // the energy of a swing that goes a degrees up

class Rings extends WashingStage {
  async build() {
    await super.build();
    const K = this.ctx.kit;
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), DOTS); this.dots.frustumCulled = false; this.dots.visible = false; K.group.add(this.dots);
    this.glow = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.34, 8, 36), new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.95 })); this.glow.visible = false; K.group.add(this.glow);
    // where the hands are when the gold comes, and as long as it is perfect
    this.zone = new THREE.InstancedMesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.95 }), ZONE); this.zone.frustumCulled = false; this.zone.visible = false; K.group.add(this.zone);
  }
  reset() {
    this.setMarks(this.at(PAR), 0.75, (v) => `${v.toFixed(2)} s`, { better: 'lower' });
    this.clock = 0; this.place = null; this.falls = 0; this.perfect = 0; this.lates = []; this.ends = null; this.streak = 0;
    this.b = { on: true, k: 0, a: rad(START), w: 0, x: 0, y: 0, vx: 0, vy: 0, since: 0, mix: 0, ox: 0, oy: 0, bounce: false, open: null, wait: false, from: null }; this.where(); this.aimAt();
    for (const p of this.flyers) { p.top = null; if (!p.me) p.pace = new Pacer(LAST, p.c.value, { tau: 0.3, seed: p.i + Math.floor(this.r() * 900), wobble: 0.015, delay: 0.25 }); }
    for (let i = 0; i < 4; i++) for (let k = 0; k < RINGS; k++) this.setRing(i, k, k ? 0 : rad(START));
    this.sheet.dip = 0; this.sheet.on = false; this.free = [];
    this.cut();
  }
  start() { this.beginCount(); this.ctx.hud.hint('release', 'Hold on. Let go when your ring is on the gold'); this.ladder(); }

  // the middle of the body from the angle of the swing
  where() { const b = this.b; b.x = b.k * GAP + Math.sin(b.a) * L; b.y = LINE - Math.cos(b.a) * L; }
  // a jump from here: where does it go, and which ring does it reach? out: points along the way
  forecast(a, w, k, out = null, part = 1) {
    let x = k * GAP + Math.sin(a) * L, y = LINE - Math.cos(a) * L, vx = Math.cos(a) * w * L, vy = Math.sin(a) * w * L;
    const X = (k + 1) * GAP - 3, Y = LINE - STRAP - 3.4, R = this.win(this.at(CATCH)), dt = 1 / 90; let n = 0;
    for (let i = 0; i < 120; i++) {
      vy -= G * dt; x += vx * dt; y += vy * dt;
      if (out && i % 5 === 2 && n < DOTS && i < 90 * part) { out[n * 2] = x; out[n * 2 + 1] = y; n++; }
      if (Math.hypot(x - X, y - Y) < R) return { ok: true, n, t: i * dt };
      if (y < SHEET + 4.5) break;
    }
    return { ok: false, n };
  }

  letGo() {
    const b = this.b, { sound } = this.ctx, a = deg(b.a), f = this.forecast(b.a, b.w, b.k), soon = b.wait; b.wait = false;
    b.on = false; b.vx = Math.cos(b.a) * b.w * L; b.vy = Math.sin(b.a) * b.w * L; b.bounce = false; b.from = a; b.will = f.ok;
    const late = b.open == null ? 0 : b.since - b.open; b.q = !f.ok ? 0 : late < this.win(NOW) && !soon ? 2 : late < SOON ? 1 : 0.5; this.setFree(0, b.k); this.lates.push(soon ? `-${Math.round(b.early * 100)}` : f.ok ? `${Math.round(late * 100)}` : b.open == null ? `x-${Math.round(Math.min(0.99, this.opensIn()) * 100)}` : `x+${Math.round(late * 100)}`);
    sound.play('whoosh', { v: 0.6, rate: 1.1 }); this.ctx.buzz('tick');
    if (!f.ok) this.ctx.hud.say(b.open == null ? 'Too early!' : 'Too late!', 'red', { dur: 0.7 });
    b.since = 0;
  }
  // seconds until the dots turn gold; `at` gets the angles there and when it stops being perfect
  opensIn(at = null) { let { a, w } = this.b, t = 0, o = null; for (; t < 2; t += 0.01) { if (o == null && w > 0 && a > -0.1 && this.forecast(a, w, this.b.k).ok) { o = t; if (!at) return t; at[0] = a; } if (o != null && t >= o + this.win(NOW)) { at[1] = a; return o; } w -= (G / L) * Math.sin(a) * 0.01; a += w * 0.01; } return t; }
  aimAt() { const z = (this.zoneAt ??= [0, 0]); this.zoneOk = this.opensIn(z) < 1.9; }
  setFree(i, k) { this.free ??= []; this.free.push({ i, k, a: this.sway[i * RINGS + k], w: -1.5 }); }

  grab(k) {
    const b = this.b, { sound, hud } = this.ctx, X = k * GAP, hx = b.x, hy = b.y;
    b.k = k; b.on = true; b.since = 0; b.open = null; b.a = clamp(Math.atan2(b.x - X, Math.max(3, LINE - b.y)), rad(-68), rad(25));
    // some of the speed is kept, and a perfect jump goes higher and higher
    const pot = (G / L) * (1 - Math.cos(b.a)), was = b.E ?? swing(LOW), E = clamp(b.bounce ? swing(LOW) : b.q >= 2 ? was + (swing(HIGH) - was) * 0.4 : was + (swing(b.q >= 1 ? MID : LOW) - was) * 0.4, swing(LOW), swing(HIGH));
    b.E = E; b.w = Math.sqrt(2 * Math.max(0.5, E - pot));
    this.where(); this.aimAt(); b.ox = hx - b.x; b.oy = hy - b.y; b.mix = 1;
    if (!b.bounce) { if (b.q >= 2) this.perfect++; this.streak = b.q >= 2 ? this.streak : -1; this.hit(b.q >= 2 ? 2 : 1, b.q >= 2 ? 'Perfect!' : null, { dur: 0.55 }); } else sound.play('click', { v: 0.6 });
    sound.play('block', { v: 0.5, rate: 1.3 });
    if (k >= 3) hud.hint('');
    if (k >= LAST) this.finish();
  }

  finish() {
    const { sound, hud } = this.ctx;
    this.value = Math.round(this.clock * 100) / 100; this.me.top = this.clock; this.to('over'); this.ends = 'swing'; hud.hint(''); hud.combo(0);
    sound.bell(); this.punch(0.08);
    const place = (this.place = this.ladder());
    hud.num(this.value.toFixed(2), ''); hud.bump(); hud.say(place === 0 ? 'First!' : ORD[place], place === 0 ? 'gold' : 'white', { big: true, dur: 1.2 });
    this.jot(`${this.value.toFixed(2)} s, ${this.perfect} perfect of ${LAST}, ${this.falls} falls; let go so many hundredths after gold (- before it, x a fall): ${this.lates.join(' ')}`);
  }

  ladder() {
    const at = (p) => (p.me ? (p.top != null ? 1e3 - p.top : this.b.k + (this.b.on ? 0 : 0.5)) : this.clock >= p.c.value ? 1e3 - p.c.value : p.pace ? p.pace.at(this.clock) : 0);
    const rows = [...this.flyers].sort((a, b) => at(b) - at(a) || (a.me ? -1 : 1));
    this.ctx.hud.ladder(rows.map((p) => ({ c: p.c, text: p.me ? (p.top != null ? p.top.toFixed(2) : `${this.b.k}`) : this.clock >= p.c.value ? p.c.value.toFixed(2) : `${Math.floor(at(p))}` })));
    return rows.findIndex((p) => p.me);
  }

  update(dt) {
    this.t += dt;
    const { hud, sound } = this.ctx, evs = this.ctx.presses(), b = this.b;
    if (this.phase === 'count') {
      const s = this.countdown(evs); if (this.gone != null) this.clock += dt;
      if (!s) return;
      b.E = swing(LOW + s.q * 4); b.w = Math.sqrt(2 * (b.E - swing(-START))); b.since = 0; this.aimAt(); this.to('race');
      return;
    }
    if (this.phase !== 'race' && this.phase !== 'over') return;
    this.clock += dt; b.since += dt; b.mix = Math.max(0, b.mix - dt * 7);
    if (this.phase === 'race') {
      for (const e of evs) if (e.k === 'up' && !e.more && b.on && !b.wait && b.since > 0.14) {
        if (b.open == null) { const t = this.opensIn(); if (t <= this.win(this.at(EARLY))) { b.wait = true; b.early = t; break; } }
        this.letGo(); break;
      }
      hud.num(this.clock.toFixed(1), ''); hud.combo(this.streak >= 3 ? this.streak : 0);
      if (this.clock > 60) { this.done(60, 'Time is up', { dnf: true }); return; }
    }
    if (b.on) {
      b.w -= (G / L) * Math.sin(b.a) * dt; b.a += b.w * dt; this.where();
      if (b.w <= 0) b.open = null; else if (b.open == null && this.phase === 'race' && b.a > -0.1 && this.forecast(b.a, b.w, b.k).ok) { b.open = b.since; this.ctx.buzz('tick'); sound.play('click', { v: 0.35, rate: 1.6 }); if (b.wait) { this.letGo(); this.ladder(); return; } }
      if (this.phase === 'over' && this.ends === 'swing' && b.a > rad(38)) { this.ends = 'jump'; b.on = false; this.setFree(0, LAST); const T = 0.7, tx = GOAL, ty = 29; b.vx = (tx - b.x) / T; b.vy = (ty - b.y) / T + (G * T) / 2; b.since = 0; }
    } else if (this.ends !== 'in') {
      b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (this.ends === 'jump') { if (b.since >= 0.7) { this.ends = 'in'; sound.land('pillow'); this.particles.emit(GOAL, 28, 0, { n: 16, spread: 16, up: 14, color: 0xffffff, size: 1, life: 0.6, grav: 30 }); } } else {
        const k = b.k + 1, R = this.win(this.at(CATCH));
        if (Math.hypot(b.x - (k * GAP - 3), b.y - (LINE - STRAP - 3.4)) < (b.bounce ? 6 : b.will ? R : 0)) this.grab(k);
        else if (b.y < SHEET + 4.5 && b.vy < 0) this.bounce(k);
      }
    }
    const p = this.ladder();
    if (this.phase === 'race') { if (this.place != null && p < this.place && b.k > 1) sound.climb(p); this.place = p; }
    if (this.phase === 'over' && this.t > 2.4) this.done(this.value, this.falls ? `${this.perfect} perfect, ${this.falls} fall${this.falls > 1 ? 's' : ''}` : `${this.perfect} perfect, no falls`);
  }
  // onto the sheet, and up again to the ring that was missed
  bounce(k) {
    const b = this.b, X = k * GAP - 3, h = LINE - STRAP - 3.4 - b.y, T = Math.sqrt((2 * h) / G) * (this.lv < GOLD ? 0.72 : 1.05);
    this.falls++; b.vy = h / T + (G * T) / 2; b.vx = (X - b.x) / T; b.bounce = true; b.q = 0; b.E = swing(LOW); this.dip(b.x, 0, 6);
    this.miss('Boing!', { dur: 0.6 }); this.ctx.sound.play('boing', { v: 0.9 });
  }

  frame(dt, real) {
    const tt = this.ctx.time(), P = this.phase, b = this.b, { hud } = this.ctx;
    this.excite = P === 'over' ? 0.8 : P === 'race' ? 0.2 + 0.4 * (b.k / LAST) : 0.12;
    this.ambient(dt, tt);
    // rings that were let go swing out
    if (this.free) for (const f of this.free) { f.w += (-(G / STRAP) * Math.sin(f.a) - 1.6 * f.w) * Math.min(dt, 0.03); f.a += f.w * Math.min(dt, 0.03); if (Math.abs(f.a) < 0.01 && Math.abs(f.w) < 0.05) f.a = 0; this.setRing(f.i, f.k, f.a); }
    if (this.free) this.free = this.free.filter((f) => f.a !== 0);
    for (const p of this.flyers) if (p.me) this.poseMe(dt, tt); else this.poseRival(p, dt, tt);
    this.showWay(tt);
    hud.rush(P === 'race' ? clamp((this.streak - 2) / 14, 0, 0.35) : 0);
    this.ctx.sound.setLoop('wind', P === 'race' ? clamp((b.on ? Math.abs(b.w) * L : Math.hypot(b.vx, b.vy)) / 160, 0, 0.5) : 0);
    this.camera(real, tt);
  }
  // the dots, and a gold ring round the one to catch
  showWay(tt) {
    const b = this.b, on = this.phase === 'race' && b.on && b.w > 0 && b.a > rad(4) && b.since > 0.12; this.dots.visible = on; this.glow.visible = false;
    const mark = this.phase === 'race' && b.on && this.zoneOk; this.zone.visible = mark;
    if (mark) { const [p, q] = this.zoneAt, lit = b.a >= p && b.a <= q && b.w > 0; for (let i = 0; i < ZONE; i++) { const a = lerp(p, q, i / (ZONE - 1)), s = lit ? 1.35 : 1; this.m4.makeScale(s, s, s); this.m4.setPosition(b.k * GAP + Math.sin(a) * STRAP, LINE - Math.cos(a) * STRAP, 2.6); this.zone.setMatrixAt(i, this.m4); } this.zone.instanceMatrix.needsUpdate = true; }
    if (!on) return;
    const pts = (this.pts ||= new Float32Array(DOTS * 2)), f = this.forecast(b.a, b.w, b.k, pts, this.ctx.easy ? 1 : this.at([1, 0.5, 0.34, 0.26]));
    for (let i = 0; i < DOTS; i++) { const s = i < f.n ? 1 - 0.5 * (i / DOTS) : 0; this.m4.makeScale(s, s, s); if (i < f.n) this.m4.setPosition(pts[i * 2] + 1.5, pts[i * 2 + 1] + 3.2, 0); this.dots.setMatrixAt(i, this.m4); }
    this.dots.instanceMatrix.needsUpdate = true; this.dots.material.color.set(f.ok ? 0xffc21a : 0xffffff);
    if (f.ok) { this.glow.visible = true; this.glow.position.set((b.k + 1) * GAP, LINE - STRAP, 0.2); this.glow.scale.setScalar(1 + 0.08 * Math.sin(tt * 18)); }
  }

  // hanging from a ring: a is the angle of the strap, w how fast it goes
  hangPose(w) { const l = clamp(-w * 0.1, -0.55, 0.55); return { ...REST, shL: 3.0, shR: 3.0, abL: -0.12, abR: -0.12, elL: 0.05, elR: 0.05, head: -0.2, hipL: 0.15 - l, hipR: 0.05 - l * 0.8, kneeL: 0.35 + Math.max(0, l), kneeR: 0.5 + Math.max(0, l), lean: l * 0.2 }; }
  flyPose(up) { return { ...REST, shL: 2.5, shR: 2.5, elL: 0.15, elR: 0.15, lean: 0.25, head: -0.35, hipL: 0.95, hipR: 0.35, kneeL: 1.3, kneeR: 1.1, abL: up ? 0.25 : 0.1, abR: up ? 0.25 : 0.1 }; }
  put(fig, x, y, z, a) { fig.root.rotation.set(0, Math.PI / 2, a); fig.root.position.set(x, y, z); }
  standing(p, tt, near) {
    const fig = p.fig; fig.ground = true; this.put(fig, near ? -16.5 : -22, BOARD, p.z, 0);
    fig.setPose(near ? { ...POSES.stand(tt + p.idle), shL: 2.15, shR: 2.15, elL: 0.05, elR: 0.05, abL: -0.1, abR: -0.1, lean: 0.35, head: -0.2, kneeL: 0.3, kneeR: 0.3, hipL: 0.35, hipR: 0.35 } : { ...POSES.bounce(tt + p.idle), shL: 0.4, shR: 0.4 }); fig.setExpression(near ? 'focus' : 'happy');
  }

  poseMe(dt, tt) {
    const p = this.me, fig = p.fig, b = this.b, P = this.phase;
    if (P === 'attract' || P === 'ready' || P === 'count') { this.standing(p, tt, P === 'count'); if (P !== 'count') fig.root.rotation.y = 0.5; this.setRing(0, 0, P === 'count' ? rad(START) : 0); return; }
    fig.ground = false;
    if (this.ends === 'in') { this.put(fig, GOAL, 24.4 + 0.4 * Math.abs(Math.sin(tt * 7)), 0, 0); fig.root.rotation.y = 0.35; fig.setPose({ ...POSES.heap(), y: 0, lean: 0, head: -0.2, shL: 2.7, shR: 2.7, elL: 0.25 + 0.2 * Math.sin(tt * 9), elR: 0.25, abL: 0.35, abR: 0.35 }); fig.setExpression(this.place === 0 ? 'wow' : 'happy'); return; }
    const up = b.on ? 1 : 0; this.lk = damp(this.lk ?? 1, up, 18, Math.max(dt, 1e-3));
    if (b.on) {
      const s = Math.sin(b.a), c = Math.cos(b.a), r = STRAP + HAND - 0.4, m = ease(b.mix);
      this.tilt = damp(this.tilt ?? b.a, b.a, b.mix > 0 ? 22 : 60, dt); this.put(fig, b.k * GAP + s * r + b.ox * m, LINE - c * r + b.oy * m, 0, this.tilt); this.setRing(0, b.k, b.a);
      fig.setPose(blendPose(this.flyPose(true), this.hangPose(b.w), this.lk)); fig.setExpression('focus');
    } else {
      // in the air: the body turns upright and the arms reach for the ring
      const want = b.bounce ? 0 : b.vy > 0 ? -0.1 : -0.35; this.tilt = damp(this.tilt ?? 0, want, 7, dt);
      this.put(fig, b.x + Math.sin(this.tilt) * 4, b.y - Math.cos(this.tilt) * 4, 0, this.tilt);
      const low = !b.will && !b.bounce && b.vy < 0; fig.setPose(low ? { ...REST, shL: 2.4, shR: 2.2, abL: 0.9, abR: 0.9, elL: 0.4, elR: 0.4, hipL: 0.9, hipR: 0.5, kneeL: 0.9, kneeR: 0.6, head: 0.2 } : this.flyPose(b.vy > 0)); fig.setExpression(low ? 'wow' : 'happy');
      if (dt > 0 && b.q >= 2) this.particles.emit(b.x - 1, b.y - 1, 0, { n: 1, spread: 2, up: 0, color: 0xffd35a, size: 0.9, life: 0.4, alpha: 0.7, grav: 6 });
    }
  }
  // a rival: swings and jumps in time with its pace
  poseRival(p, dt, tt) {
    const P = this.phase, fig = p.fig, idle = P === 'attract' || P === 'ready' || P === 'count';
    if (idle && this.clock < 0.05) { this.standing(p, tt, P === 'count'); this.setRing(p.lane, 0, P === 'count' ? rad(START) : 0); if (P !== 'count') fig.root.rotation.y = 0.5; return; }
    fig.ground = false;
    const u = Math.min(LAST, p.pace.at(this.clock)), k = Math.floor(u), f = u - k, A = 44, S0 = 0.52;
    if (this.clock >= p.c.value && p.top == null) { p.top = p.c.value; this.ctx.sound.play('coin', { v: 0.35 }); }
    if (k !== p.k0) { if (p.k0 != null && p.k0 < k && p.k0 >= 0) this.setFree(p.lane, p.k0); p.k0 = k; }
    const at = (kk, a, r) => [kk * GAP + Math.sin(a) * r, LINE - Math.cos(a) * r];
    if (p.top != null) {     // into the basket
      const s = this.clock - p.top;
      if (s < 0.35) { const a = rad(lerp(-A, A, ease(s / 0.35))), [x, y] = at(LAST, a, STRAP + HAND - 0.4); this.put(fig, x, y, p.z, a); this.setRing(p.lane, LAST, a); fig.setPose(this.hangPose(3)); } else {
        const v = clamp((s - 0.35) / 0.6, 0, 1), [x, y] = at(LAST, rad(A), STRAP + HAND - 0.4); if (!p.out) { p.out = true; this.setFree(p.lane, LAST); }
        if (v < 1) { this.put(fig, lerp(x, GOAL, v), lerp(y, 24.4, v) + 40 * v * (1 - v), p.z, rad(A) * (1 - v)); fig.setPose(this.flyPose(true)); } else { this.put(fig, GOAL, 24.4 + 0.3 * Math.abs(Math.sin(tt * 6 + p.idle)), p.z, 0); fig.root.rotation.y = 0.4; fig.setPose({ ...POSES.heap(), y: 0, lean: 0, head: -0.2, shL: 2.6, shR: 2.6 }); }
      }
      fig.setExpression('happy'); return;
    }
    p.out = false;
    if (f < S0) { const a = rad(lerp(k ? -A : START, A, ease(f / S0))), [x, y] = at(k, a, STRAP + HAND - 0.4); this.put(fig, x, y, p.z, a); this.setRing(p.lane, k, a); fig.setPose(this.hangPose(4 * Math.sin((f / S0) * Math.PI))); } else {
      const v = (f - S0) / (1 - S0), [x0, y0] = at(k, rad(A), STRAP + HAND - 0.4), [x1, y1] = at(k + 1, rad(-A), STRAP + HAND - 0.4), a = rad(lerp(A, -A, ease(v)));
      this.put(fig, lerp(x0, x1, v), lerp(y0, y1, v) + 34 * v * (1 - v), p.z, a); fig.setPose(this.flyPose(v < 0.5));
    }
    fig.setExpression('focus');
  }

  camera(dt, tt) {
    const P = this.phase, b = this.b, wide = this.ctx.R.camera.aspect > 1.2;
    if (P === 'attract' || P === 'ready') this.view({ x: -14, y: BOARD + 5, z: -10, yaw: 0.35 + Math.sin(tt * 0.2) * 0.1, pitch: 0.08, d: 62, fov: 40 }, 0);
    else if (P === 'over') this.view({ x: Math.min(b.x + 4, GOAL), y: 36, z: -6, yaw: 0.12, pitch: 0.12, w: 48, fov: 40 }, 3.5, dt);
    else {
      const x = b.on ? b.k * GAP + 12 + clamp(b.a, -0.4, 0.8) * 8 : b.x + 8;
      this.view({ x: x + (wide ? 6 : 2), y: Math.min(wide ? 38 : 37, b.y + (wide ? 8 : 6)), z: 0, yaw: -0.16, pitch: 0.1, w: wide ? 42 : 45, fov: 42 }, { all: 4, x: 5.5, y: 4 }, dt);
    }
    this.ctx.R.setFocus(0.45, 0.45, 0.7);
  }
}
void LANE;

export default {
  id: 'rings', name: 'Flying rings', season: 'Summer', better: 'lower',
  how: [{ g: 'release', text: '<b>Hold on</b> and swing, <b>let go</b> to fly to the next ring.' }, { g: 'tap2', text: 'Let go <b>as soon as your ring is on the gold</b>: that is fastest.' }],
  goal: 'First to the golden ring',
  models: ['garden', 'home', 'bath'],
  loading: 'Hanging out the washing…',
  create: (ctx) => new Rings(ctx),
};
