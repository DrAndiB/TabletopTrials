// Downhill: over the duvets on the big staircase. Hold and the skier crouches and gets heavy: on the gold, that is on the way
// down, it pushes. Let go before the hill comes up again and it throws you into the air. Coming down along the next slope
// keeps all the speed and a little more; flat onto a hill and the feathers fly. In the air a spot on the duvet shows where
// it would come down with the thumb held from now on: a red ring would be a bump, a green disc would not.
// The ring can be seen on its way to the gold, so the thumb can be ready: the right moment is over in a tenth of a second.
import * as THREE from '../../vendor/three.bundle.js';
import { StairsStage, LANES } from '../stages/downhill.js';
import { ground, step, LEN } from './downhill-physics.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, lerp, Pacer, ORD } from '../play.js';

const PAR = [13.2, 11.5, 10.8, 10.3, 10.0];
const V0 = [36, 46, 56];             // speed out of the gate: late, good, flying start
const SMOOTH = 0.965, BUMP = 0.86;   // how much along the slope a landing has to be
const BIG = 0.85;                    // seconds in the air that are worth a word

class Downhill extends StairsStage {
  async build() {
    await super.build();
    this.mark = new THREE.Group(); this.mark.visible = false; this.ctx.kit.group.add(this.mark);
    const part = (g, color, order) => { const m = new THREE.Mesh(g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false })); m.renderOrder = order; this.mark.add(m); return m; };
    part(new THREE.RingGeometry(3.2, 5.6, 40), 0xffffff, 3); this.markRing = part(new THREE.RingGeometry(3.6, 5.1, 40), 0xffffff, 4); this.markDisc = part(new THREE.CircleGeometry(3.7, 32), 0x1f9d4d, 4);
  }
  reset() {
    this.setMarks(this.at(PAR), 0.62, (v) => `${v.toFixed(2)} s`, { better: 'lower' });
    this.s = { x: 0, y: ground(this.P, 0).y, vx: 0, vy: 0, air: false, airT: 0 };
    this.clock = 0; this.hold = false; this.place = null; this.smooth = 0; this.bumps = 0; this.jumps = 0; this.airSum = 0; this.held = 0; this.heldOk = 0; this.streak = 0; this.tilt = 0; this.crouch = 0; this.squash = 0; this.lands = [];
    for (const p of this.racers) { p.x = 0; p.y = this.s.y; p.vy = 0; p.top = null; p.tilt = 0; if (!p.me) p.pace = new Pacer(LEN, p.c.value, { tau: 0.7, seed: p.i + Math.floor(this.r() * 900), wobble: 0.02, delay: 0.25 }); }
    this.cut();
  }
  start() { this.beginCount(); this.ctx.hud.hint('hold', 'Hold on the gold, let go before the hill'); this.ladder(); }

  ladder() {
    const at = (p) => (p.me ? (p.top != null ? 1e5 - p.top : this.s.x) : this.clock >= p.c.value ? 1e5 - p.c.value : p.pace ? p.pace.at(this.clock) : 0);
    const rows = [...this.racers].sort((a, b) => at(b) - at(a) || (a.me ? -1 : 1));
    this.ctx.hud.ladder(rows.map((p) => { const v = at(p); return { c: p.c, text: v > 5e4 ? (1e5 - v).toFixed(2) : `${Math.round(v)} m` }; }));
    return rows.findIndex((p) => p.me);
  }

  update(dt) {
    this.t += dt;
    const { hud, sound, stick } = this.ctx, evs = this.ctx.presses(), s = this.s;
    if (this.phase === 'count') {
      const q = this.countdown(evs); if (this.gone != null) this.clock += dt;
      if (!q) return;
      s.vx = V0[q.q]; sound.play('whoosh', { v: 0.6 }); this.to('race');
      return;
    }
    if (this.phase !== 'race' && this.phase !== 'over') return;
    this.clock += dt;
    if (this.phase === 'race') {
      this.hold = stick.down;
      const k = ground(this.P, s.x).k; if (this.hold && !s.air) { this.held += dt; if (k < -0.1) this.heldOk += dt; }
      const e = step(s, this.hold, dt, this.P); if (s.air) this.airSum += dt;
      if (e === 'off') { this.offV = Math.hypot(s.vx, s.vy); if (this.offV > 60 && s.vy > 8) sound.play('whoosh', { v: 0.5, rate: 0.9 }); } else if (e && e.t > 0.22) this.land(e);
      const v = Math.hypot(s.vx, s.vy);
      hud.num(this.clock.toFixed(1), `${Math.round(v)} km/h`); hud.combo(this.streak >= 2 ? this.streak : 0);
      if (s.air && s.airT > 0.12 && s.x > 90 && s.x < 460) hud.hint('hold', 'In the air: hold when the ring is on the gold'); else if (s.x > 240) hud.hint('');
      if (s.x >= LEN) this.finish(); else if (this.clock > 60) { this.done(60, 'Time is up', { dnf: true }); return; }
    } else {
      // out over the landing, and stop
      const v = Math.max(0, Math.hypot(s.vx, s.vy) - (30 + 46 * Math.min(1, this.t)) * dt), g = ground(this.P, s.x);
      if (s.air) { s.vy -= 105 * 2 * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.y <= ground(this.P, s.x).y) { s.air = false; s.y = ground(this.P, s.x).y; s.vx = Math.max(30, s.vx * 0.8); s.vy = 0; } } else { const n = Math.hypot(1, g.k), w = s.x > LEN + 235 ? 0 : v; s.vx = w / n; s.vy = (w * g.k) / n; s.x += s.vx * dt; s.y = ground(this.P, s.x).y; if (w > 24 && Math.random() < 0.4) this.fluff(3, 9); }
    }
    const p = this.ladder();
    if (this.phase === 'race') { if (this.place != null && p < this.place && s.x > 60) sound.climb(p); this.place = p; }
    if (this.phase === 'over' && this.t > 2.6) this.done(this.value, `${this.smooth} smooth landing${this.smooth === 1 ? '' : 's'}, ${this.bumps} bump${this.bumps === 1 ? '' : 's'}`);
  }

  fluff(n, up) { this.particles.emit(this.s.x, this.s.y + 1, LANES[0], { n, spread: 26, up, color: 0xffffff, size: 1.3, life: 0.9, alpha: 0.9, grav: 14 }); }
  land({ land: q, t }) {
    const { sound, hud } = this.ctx; this.jumps++; this.squash = 1; this.lands.push(Math.round(q * 100));
    if (q > SMOOTH) { this.smooth++; this.hit(2, t > BIG ? 'Whee!' : 'Smooth!', { dur: 0.6, punch: 0.05 }); this.fluff(6, 8); sound.play('soft', { v: 0.7 }); } else if (q > BUMP) { this.streak = 0; hud.combo(0); this.ctx.feel?.('g'); sound.play('soft', { v: 0.8 }); this.fluff(8, 10); } else { this.bumps++; this.miss('Bump!', { dur: 0.6, shake: 0.6 }); sound.play('pillow', { v: 0.9 }); this.fluff(34, 26); }
  }

  finish() {
    const { sound, hud } = this.ctx;
    this.value = Math.round(this.clock * 100) / 100; this.me.top = this.clock; this.to('over'); this.hold = false; hud.hint(''); hud.combo(0); sound.bell(); this.punch(0.08);
    const place = (this.place = this.ladder());
    hud.num(this.value.toFixed(2), ''); hud.bump(); hud.say(place === 0 ? 'First!' : ORD[place], place === 0 ? 'gold' : 'white', { big: true, dur: 1.2 });
    this.jot(`${this.value.toFixed(2)} s, ${this.jumps} jumps, ${this.smooth} smooth, ${this.bumps} bumps, in the air ${Math.round((this.airSum / this.clock) * 100)}%, held ${this.held.toFixed(1)} s on the ground, ${Math.round((this.heldOk / Math.max(0.01, this.held)) * 100)}% of it downhill; landings (100 = along the slope) ${this.lands.join(' ')}`);
  }

  frame(dt, real) {
    const tt = this.ctx.time(), P = this.phase, s = this.s, { sound, hud } = this.ctx, v = Math.hypot(s.vx, s.vy);
    this.excite = P === 'over' ? 0.85 : P === 'race' ? 0.45 : 0.15;
    this.ambient(dt, tt, s.x, s.y);
    this.poseMe(dt, tt, v); this.showSpot();
    for (const p of this.racers) if (!p.me) this.poseRival(p, dt, tt);
    const go = P === 'race' || P === 'over'; sound.setLoop('hiss', go && !s.air ? clamp(v / 260, 0, 0.45) : 0); sound.setLoop('wind', go ? clamp((v - 40) / 160, 0, 0.6) : 0);
    hud.rush(P === 'race' ? clamp((v - 95) / 90, 0, 0.5) : 0);
    this.camera(real, tt, v);
  }

  // where it comes down if the thumb holds from now on
  showSpot() {
    const m = this.mark, s = this.s; m.visible = false; if (this.phase !== 'race' || !s.air || s.airT < 0.08) return;
    const o = { ...s }; let e = null; for (let i = 0; i < 180 && !e; i++) e = step(o, true, 1 / 60, this.P);
    if (!e || e.land == null || e.t - s.airT < 0.07) return;
    const g = ground(this.P, o.x); m.visible = true; m.position.set(o.x, g.y + 0.5, LANES[0]); m.rotation.z = Math.atan(g.k); const ok = e.land > BUMP; this.markDisc.visible = ok; this.markRing.material.color.set(ok ? 0x1f9d4d : 0xe0342a); const k = 1 + 0.06 * Math.sin(this.ctx.time() * 14); m.scale.set(k, 1, k);
  }

  put(p, x, y, tilt) { p.fig.root.position.set(x, y, p.z); p.fig.root.rotation.set(0, Math.PI / 2, tilt); }
  idle(p, tt, near) {
    this.put(p, near ? -2 : -4, ground(this.P, -2).y, 0); p.fig.ground = true; if (!near) p.fig.root.rotation.y = 0.45;
    p.fig.setPose(near ? { ...POSES.stand(tt + p.idle), lean: 0.4, kneeL: 0.6, kneeR: 0.6, hipL: 0.6, hipR: 0.6, shL: 0.7, shR: 0.7, elL: 1.1, elR: 1.1, head: -0.1 } : POSES.bounce(tt + p.idle)); p.fig.setExpression(near ? 'focus' : 'happy');
  }
  arms(tt, up) { const w = Math.sin(tt * 11) * 0.14; return { ...REST, lean: 0.25, head: -0.2, shL: 0.4, shR: 0.4, abL: 1.15 + 0.3 * up + w, abR: 1.15 + 0.3 * up - w, elL: 0.25, elR: 0.25, hipL: 0.55, hipR: 0.35, kneeL: 0.85, kneeR: 0.65 }; }
  tuck() { return { ...POSES.tuck(0), lean: 0.95, hipL: 1.25, hipR: 1.25, kneeL: 1.75, kneeR: 1.75 }; }
  cruise(tt) { return { ...REST, lean: 0.35, head: -0.15, hipL: 0.55, hipR: 0.55, kneeL: 0.8, kneeR: 0.8, shL: 0.55, shR: 0.55, elL: 0.9, elR: 0.9, abL: 0.45 + 0.05 * Math.sin(tt * 8), abR: 0.45 }; }

  poseMe(dt, tt, v) {
    const p = this.me, s = this.s, P = this.phase;
    if (P !== 'race' && P !== 'over') { this.idle(p, tt, P === 'count'); return; }
    const k = ground(this.P, s.x).k, want = s.air ? clamp(Math.atan2(s.vy, s.vx) * 0.75, -0.95, 0.6) : Math.atan(k); this.tilt = damp(this.tilt, want, s.air ? 7 : 26, Math.max(dt, 1e-3)); this.crouch = damp(this.crouch, this.hold ? 1 : 0, 16, dt); this.squash = damp(this.squash, 0, 7, dt);
    p.fig.ground = !s.air; this.put(p, s.x, s.y, this.tilt);
    if (P === 'over' && v < 18) { this.put(p, s.x, s.y, 0); p.fig.root.rotation.y = lerp(Math.PI / 2, 0.5, clamp(this.t - 1.2, 0, 1)); p.fig.setPose(POSES.cheer(tt)); p.fig.setExpression(this.place === 0 ? 'wow' : 'happy'); return; }
    const open = s.air ? this.arms(tt, clamp(s.airT * 2, 0, 1)) : this.cruise(tt);
    p.fig.setPose(blendPose(open, this.tuck(), Math.max(this.crouch, this.squash * 0.7))); p.fig.setExpression(s.air && s.airT > 0.4 ? 'wow' : this.hold ? 'focus' : 'happy');
    if (dt > 0 && !s.air && v > 40 && Math.random() < 0.7) this.particles.emit(s.x - 3, s.y + 0.5, LANES[0], { n: 1, spread: 6, up: 6, vx: -8, color: 0xffffff, size: 1, life: 0.5, alpha: 0.7, grav: 20 });
  }
  // a rival: goes by its pace, and takes off where the ground drops away faster than it falls
  poseRival(p, dt, tt) {
    const P = this.phase; if (P !== 'race' && P !== 'over' && this.clock <= 0) { p.x = 0; this.idle(p, tt, P === 'count'); return; }
    const x0 = p.x; if (this.clock >= p.c.value && p.top == null) { p.top = p.c.value; this.ctx.sound.play('coin', { v: 0.35 }); }
    if (p.top == null) p.x = Math.max(0, p.pace.at(this.clock)); else { const u = this.clock - p.top; p.x = LEN + 214 * (1 - Math.exp(-u * 0.62)) - p.i * 9 * clamp(u / 2, 0, 1); }
    const g = ground(this.P, p.x);
    if (dt > 0) { p.vy -= 128 * dt; const y = p.y + p.vy * dt; if (y > g.y + 0.05) p.y = y; else { p.vy = Math.max(-90, (p.x - x0) / dt) * g.k; p.y = g.y; } }
    const air = p.y > g.y + 0.6, going = (p.x - x0) / Math.max(dt, 1e-3) > 14; p.tilt = damp(p.tilt, air ? clamp(p.vy / 130, -0.7, 0.4) : Math.atan(g.k), air ? 7 : 24, Math.max(dt, 1e-3));
    p.fig.ground = !air; this.put(p, p.x, p.y, p.tilt); if (p.top != null && !going) { this.put(p, p.x, p.y, 0); p.fig.root.rotation.y = 0.6; p.fig.setPose(POSES.stand(tt + p.idle)); return; }
    p.fig.setPose(air ? this.arms(tt + p.idle, 0.5) : g.k < -0.15 ? this.tuck() : this.cruise(tt + p.idle)); p.fig.setExpression('focus');
  }

  camera(dt, tt, v) {
    const P = this.phase, s = this.s, wide = this.ctx.R.camera.aspect > 1.2;
    if (P === 'attract' || P === 'ready') { this.view({ x: 6, y: 8, z: -8, yaw: 0.7 + Math.sin(tt * 0.2) * 0.08, pitch: 0.16, d: 66, fov: 40 }, 0); return; }
    if (P === 'over') { this.view({ x: s.x + 6, y: s.y + 7, z: -4, yaw: 0.25, pitch: 0.14, w: 50, fov: 42 }, 3, dt); this.ctx.R.setFocus(0.5, 0.5, 0.7); return; }
    // from behind and beside, so that the hills to come can be seen
    const far = clamp((v - 50) / 90, 0, 1), ahead = (wide ? 20 : 15) + 14 * far, gy = ground(this.P, s.x + ahead * 0.8).y;
    this.view({ x: s.x + ahead, y: lerp(gy, s.y, 0.45) + 5, z: LANES[0] - 6, yaw: wide ? -0.36 : -0.34, pitch: wide ? 0.36 : 0.44, w: (wide ? 50 : 52) + 16 * far, fov: 46 }, { all: 3, x: 9, y: 4.5 }, dt);
    this.ctx.R.setFocus(0.45, 0.45, 0.8);
  }
}

export default {
  id: 'downhill', name: 'Downhill', season: 'Winter', better: 'lower',
  how: [{ g: 'hold', text: '<b>Hold</b> on the gold, on the way down.' }, { g: 'release', text: '<b>Let go</b> before the hill and fly. <b>Hold</b> again when the ring is on the gold.' }],
  goal: 'Down the stairs, first into the hall',
  models: ['living', 'home'],
  loading: 'Shaking out the duvets…',
  create: (ctx) => new Downhill(ctx),
};
