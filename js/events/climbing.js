// Speed climbing: up the fridge on magnets. The next magnet is on the left or on the right: tap that side of the screen.
// Every right tap is one magnet further; ten in a row and the climber leaps past three of them. A wrong tap, and the hand
// slips. First to slap the timer at the top wins.
import { FridgeStage, HOLDS, holdY, laneX, SIDE, TOP, COLORS } from '../stages/climbing.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, lerp, Pacer, ORD } from '../play.js';

const PAR = [15.8, 13.0, 11.0, 9.8, 9.2];
const LEAP = 10, FAR = 3;                 // so many right ones in a row, and it goes so many magnets up at once
const SLIP = [0.42, 0.46, 0.5, 0.55];     // seconds lost by a wrong tap
const REACH = 7.9;                        // from the soles to a hand stretched up

// hanging on the door with one hand up: side -1 left, 1 right
function hang(side, pull = 1) {
  const p = { ...REST, lean: -0.05, head: -0.35, twist: side * -0.12, roll: side * -0.1, spL: 0.35, spR: 0.35 };
  const up = { sh: 2.8, el: 0.15 + 0.5 * (1 - pull), ab: 0.12, hip: 0.25, knee: 0.45 }, low = { sh: 1.75, el: 1.35, ab: 0.35, hip: 1.35, knee: 1.75 };
  for (const [k, q] of [['L', side < 0 ? up : low], ['R', side < 0 ? low : up]]) { p['sh' + k] = q.sh; p['el' + k] = q.el; p['ab' + k] = q.ab; }
  for (const [k, q] of [['L', side < 0 ? low : up], ['R', side < 0 ? up : low]]) { p['hip' + k] = q.hip; p['knee' + k] = q.knee; }
  return p;
}

class Climbing extends FridgeStage {
  reset() {
    // the route: mostly in turns, with a few doubles; more of a muddle in the higher rounds
    const same = this.at([0.3, 0.36, 0.42, 0.46]);
    let side = this.r() < 0.5 ? -1 : 1, run = 0;
    for (let k = 0; k < HOLDS; k++) { this.route[k] = side; run++; if (run > 2 || this.r() > same) { side = -side; run = 0; } }
    this.setRoute();
    this.setMarks(this.at(PAR), 0.62, (v) => `${v.toFixed(2)} s`, { better: 'lower' });
    this.clock = 0; this.streak = 0; this.place = null; this.end = null;
    for (const c of this.climbers) {
      c.k = 0; c.y = 0; c.x = laneX(c.i); c.side = 1; c.pull = 1; c.top = null; c.slip = 0; c.leap = 0;
      if (!c.me) c.pace = new Pacer(HOLDS, c.c.value, { tau: 0.35, seed: c.i + Math.floor(this.r() * 900), wobble: 0.02, delay: 0.2 });
    }
    this.taps = 0; this.wrong = []; this.last = ''; this.slips = 0; this.leaps = 0; this.said = false;
    this.cut();
  }
  start() { this.beginCount(); this.ctx.hud.hint('sides', 'Tap left or right: where the next magnet is'); this.ladder(); }

  // the side that is meant: the half of the screen, or an arrow key
  go(side) {
    const m = this.me, { sound, hud } = this.ctx;
    if (m.leap > 0.08 || m.k >= HOLDS) return;
    if (m.slip > 0) return;
    if (side !== this.route[m.k]) {
      this.wrong.push(`${m.k + 1}${this.last}`); this.last = 's'; m.slip = this.at(SLIP); m.k = Math.max(0, m.k - 1); this.slips++; hud.combo(0);
      this.miss(this.slips % 2 ? 'Other side!' : 'Slipped!', { dur: 0.6 }); sound.stumble();
      return;
    }
    m.side = side; m.k++; m.pull = 0; this.taps++; this.last = '';
    this.hit(1, null);
    this.dust(m);
    if (this.streak % LEAP === 0 && m.k < HOLDS - 1) {
      const far = Math.min(FAR, HOLDS - 1 - m.k); m.k += far; m.leap = 0.34; this.leaps++; this.last = 'l'; m.side = this.route[m.k - 1];
      hud.say('Leap!', 'gold', { dur: 0.7 }); sound.whoosh(0.9); this.ctx.buzz('good'); this.punch(0.05);
    }
    if (m.k >= HOLDS) this.finish();
  }
  dust(m) { this.particles.emit(laneX(m.i) + m.side * SIDE, holdY(m.k - 1), 1.4, { n: 5, spread: 3, up: 1, color: 0xffffff, size: 0.7, life: 0.35, alpha: 0.5, grav: 4 }); }

  finish() {
    const m = this.me, { sound, hud } = this.ctx;
    this.value = Math.round(this.clock * 100) / 100; m.top = this.clock;
    this.to('over'); hud.hint(''); hud.combo(0);
    sound.bell(); this.shake(0.8); this.punch(0.08);
    const place = this.ladder();
    this.place = place;
    hud.num(this.value.toFixed(2), ''); hud.bump();
    hud.say(place === 0 ? 'First!' : ORD[place], place === 0 ? 'gold' : 'white', { big: true, dur: 1.2 });
    for (let k = 0; k < 26; k++) this.particles.emit(laneX(m.i), holdY(HOLDS) + 2, 3, { spread: 16, up: 10, color: COLORS[k % 6], size: 0.9, life: 0.9, grav: 34 });
    this.jot(`${this.value.toFixed(2)} s, ${this.taps} right (${(this.taps / Math.max(1, this.clock)).toFixed(1)} a second), ${this.slips} wrong, ${this.leaps} leaps${this.wrong.length ? `; wrong at magnet (l right after a leap, s after a slip) ${this.wrong.join(' ')}` : ''}`);
  }

  // who is how high: the rivals by their pace, whoever is at the top by their time
  ladder() {
    const at = (c) => (c.me ? (c.top != null ? 1e3 - c.top : c.k) : this.clock >= c.c.value ? 1e3 - c.c.value : c.pace ? c.pace.at(this.clock) : 0);
    const rows = [...this.climbers].sort((a, b) => at(b) - at(a) || (a.me ? -1 : 1));
    this.ctx.hud.ladder(rows.map((c) => ({ c: c.c, text: c.me ? (c.top != null ? c.top.toFixed(2) : `${(Math.min(HOLDS, c.k) * 15 / HOLDS).toFixed(0)} m`) : this.clock >= c.c.value ? c.c.value.toFixed(2) : `${(Math.min(HOLDS, at(c)) * 15 / HOLDS).toFixed(0)} m` })));
    return rows.findIndex((c) => c.me);
  }

  update(dt) {
    this.t += dt;
    const { hud } = this.ctx, evs = this.ctx.presses(), m = this.me;
    if (this.phase === 'count') {
      const s = this.countdown(evs);
      if (this.gone != null) this.clock += dt;
      if (!s) return;
      this.to('race');
      return;
    }
    if (this.phase === 'race' || this.phase === 'over') {
      this.clock += dt;
      m.slip = Math.max(0, m.slip - dt); m.leap = Math.max(0, m.leap - dt);
      if (this.phase === 'race') {
        for (const e of evs) if (e.k === 'down') this.go(e.side);
        if (this.phase === 'race') { hud.num(this.clock.toFixed(1), ''); if (m.k > 7) hud.hint(''); hud.combo(this.streak >= 4 ? this.streak : 0); }
        if (this.clock > 45) { this.value = 45; this.done(45, 'Time is up', { dnf: true }); return; }
      }
      const p = this.ladder();
      if (this.phase === 'race' && this.place != null && p < this.place && m.k > 3) this.ctx.sound.climb(p);
      if (this.phase === 'race') this.place = p;
      if (this.phase === 'over' && this.t > 2.1) this.done(this.value, this.slips ? `${this.taps} magnets, ${this.slips} slip${this.slips > 1 ? 's' : ''}` : 'Not one slip');
    }
  }

  frame(dt, real) {
    const tt = this.ctx.time(), P = this.phase, m = this.me;
    this.excite = P === 'over' ? 0.8 : P === 'race' ? 0.25 + 0.4 * (m.k / HOLDS) : 0.12;
    this.ambient(dt, tt);
    for (const c of this.climbers) this.pose(c, dt, tt);
    // the ring round the next magnet
    const on = P === 'race' && m.k < HOLDS && m.slip <= 0 && m.leap < 0.12;
    this.ring.visible = this.halo.visible = on || (P === 'count' && m.k < HOLDS);
    if (this.ring.visible) {
      const s = 1 + 0.12 * Math.sin(tt * 14), x = laneX(m.i) + this.route[m.k] * SIDE;
      this.ring.position.set(x, holdY(m.k), 1.5); this.ring.scale.setScalar(s); this.halo.position.set(x, holdY(m.k), 0.12); this.halo.scale.setScalar(1.3);
    }
    this.ctx.hud.rush(P === 'race' ? clamp((this.streak - 6) / 20, 0, 0.35) : 0);
    this.camera(real, tt);
  }

  pose(c, dt, tt) {
    const fig = c.fig, P = this.phase, x0 = laneX(c.i);
    let k = c.k, side = c.side;
    if (!c.me && (P === 'count' || P === 'race' || P === 'over')) {
      const u = c.pace ? c.pace.at(this.clock) : 0; k = Math.min(HOLDS, Math.floor(u)); side = this.route[Math.max(0, Math.min(HOLDS, k) - 1)] ?? 1;
      if (k !== c.k) { c.k = k; c.pull = 0; c.side = side; }
      if (this.clock >= c.c.value && c.top == null && this.clock > 1) { c.top = c.c.value; this.ctx.sound.play('coin', { v: 0.4 }); }
    }
    c.pull = damp(c.pull, 1, 16, dt);
    const idle = P === 'attract' || P === 'ready' || (P === 'count' && !k) || (!k && P === 'race');
    if (idle) {
      const near = P !== 'attract' && P !== 'ready' ? 1 : 0;
      c.z = near ? 2.6 : 5; c.y = 0; c.x = x0; fig.ground = true;
      fig.root.position.set(x0, 0, c.z); fig.root.rotation.y = near ? Math.PI : Math.PI * 0.18 + Math.sin(tt * 0.5 + c.idle) * 0.2;
      fig.setPose(near ? { ...POSES.stand(tt + c.idle), shL: 2.4, shR: 2.4, elL: 0.5, elR: 0.5, head: -0.5, kneeL: 0.35, kneeR: 0.35, hipL: 0.2, hipR: 0.2 } : POSES.bounce(tt + c.idle));
      fig.setExpression(near ? 'focus' : 'happy');
      return;
    }
    fig.ground = false;
    if (c.top != null && k >= HOLDS) {
      // over the edge and up on the fridge
      const u = clamp((this.clock - c.top) / 0.75, 0, 1), y0 = holdY(HOLDS - 1) - REACH + 1.5;
      c.y = u < 0.35 ? lerp(y0, y0 + 2, u / 0.35) : lerp(y0 + 2, TOP, clamp((u - 0.35) / 0.5, 0, 1) ** 0.7);
      const z = u < 0.6 ? 2.6 : lerp(2.6, -12, (u - 0.6) / 0.4);
      fig.root.position.set(x0, c.y, z); fig.root.rotation.y = Math.PI * (1 - clamp((u - 0.7) / 0.3, 0, 1));
      if (u >= 1) { fig.ground = true; fig.setPose(POSES.cheer(tt + c.idle)); fig.setExpression(c.me && this.place === 0 ? 'wow' : 'happy'); } else fig.setPose(blendPose(hang(side), { ...REST, shL: 2.9, shR: 2.9, hipL: 0.6, hipR: 0.6, kneeL: 1, kneeR: 1 }, u));
      return;
    }
    const slip = c.me ? c.slip : 0, want = holdY(k - 1) - REACH;
    c.y = damp(c.y, want, c.me && c.leap > 0 ? 11 : 20, dt); c.x = damp(c.x, x0 + side * 0.95, 14, dt);
    const wob = slip > 0 ? Math.sin(slip * 40) * 0.25 : 0;
    fig.root.position.set(c.x + wob, c.y, 2.35); fig.root.rotation.y = Math.PI;
    let p = blendPose({ ...hang(-side, 1) }, hang(side, 1), c.pull);
    if (c.me && c.leap > 0.02) p = blendPose(p, { ...REST, shL: 2.95, shR: 2.95, lean: -0.1, head: -0.5, hipL: -0.15, hipR: 0.35, kneeL: 0.3, kneeR: 0.9 }, clamp(c.leap * 6, 0, 1));
    if (slip > 0) p = { ...p, [side < 0 ? 'shR' : 'shL']: 0.4, [side < 0 ? 'elR' : 'elL']: 0.6, [side < 0 ? 'abR' : 'abL']: 1.2, hipL: 0.1, hipR: -0.2, kneeL: 0.5, kneeR: 0.7, head: 0.2 };
    fig.setPose(p); fig.setExpression(slip > 0 ? 'sad' : 'focus');
  }

  camera(dt, tt) {
    const P = this.phase, m = this.me, x = laneX(m.i), wide = this.ctx.R.camera.aspect > 1.2;
    if (P === 'attract' || P === 'ready') this.view({ x: x + 2, y: 8, z: 2, yaw: 0.45 + Math.sin(tt * 0.2) * 0.1, pitch: 0.1, d: 46, fov: 40 }, 0);
    else if (P === 'over') this.view({ x: x * 0.7, y: clamp(m.y + 7, 0, TOP + 5), z: 0, yaw: 0.3, pitch: 0.14, w: 40, fov: 40 }, 3, dt);
    else {
      const u = clamp(m.y / 30, 0, 1);
      this.view({ x: x * (wide ? 0.6 : 0.92), y: m.y + (wide ? 8 : 12), z: 0, yaw: 0.1, pitch: lerp(0.14, -0.1, u), w: wide ? 25 : 27, fov: 44 }, { all: 4, y: 7 }, dt);
    }
    this.ctx.R.setFocus(0.5, 0.5, 0.6);
  }
}

export default {
  id: 'climbing', name: 'Speed climbing', season: 'Summer', better: 'lower',
  how: [{ g: 'sides', text: '<b>Tap left or right</b>: the side where the next magnet is.' }, { g: 'tap2', text: 'Ten right ones in a row: a <b>leap</b>.' }],
  goal: 'Up the fridge, first to the timer',
  models: ['kitchen', 'home', 'bath', 'living'],
  loading: 'Sorting the magnets…',
  create: (ctx) => new Climbing(ctx),
};
