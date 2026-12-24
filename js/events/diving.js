// Diving: three dives into the goldfish bowl, each from a taller tower. Hold to bend the ruler and let go at its
// deepest; in the air, hold to tuck and spin, let go to stretch out. One more somersault is worth a lot, a
// belly flop nothing. Time slows down just above the water, for the greedy ones.
import { BowlStage, TOP, RISE, TIP_X, BOARD_LEN, BX, WY, COM, TUCK, LINE } from '../stages/diving.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, lerp } from '../play.js';

const TAU = Math.PI * 2;
const G = 26, V0 = [13, 25];                // gravity in toy time; take-off speed, weak and strong
const SPIN = 1.3 * TAU, DRIFT = 0.07 * TAU;   // tucked, and stretched out
const BEND_T = 0.85;                        // seconds to bend the ruler all the way
const DIVES = 3;
const PAR = [20, 29, 33.5, 36, 37.6];
const CLEAN = 0.24;                         // this straight (in radians) is a perfect entry
const HALF = ['a header', '1½ somersaults', '2½ somersaults', '3½ somersaults', '4½ somersaults', '5½ somersaults'];

// how far the body is from going in head first, -π..π
export const slant = (th) => { const a = (((th - Math.PI) % TAU) + TAU) % TAU; return a > Math.PI ? a - TAU : a; };

class Diving extends BowlStage {
  reset() {
    this.setMarks(this.at(PAR), 2.6, (v) => v.toFixed(1), { step: 0.1 });
    this.total = 0; this.scores = []; this.n = 0; this.place = null;
    this.streak = 0; this.boardKick = 0; this.bend = 0;
    this.board0();
    this.cut();
  }
  start() { this.chase(null); this.step(); }

  // up on the ruler
  board0() { this.lift = this.n * RISE; this.tower.position.y = this.lift; this.th = 0; this.tk = 0; this.up = 0; this.x = TIP_X; this.y = 0; this.charge = 0; this.held = false; }
  step() {
    this.board0();
    this.to('board');
    const { hud } = this.ctx;
    for (let k = 0; k < 5; k++) hud.tag(`j${k}`, null);
    hud.tries(Array.from({ length: DIVES }, (_, k) => ({ s: k < this.n ? 'done' : k === this.n ? 'now' : '', text: k < this.n ? this.scores[k].toFixed(1) : '' })));
    hud.say(this.n ? (this.n === DIVES - 1 ? 'Last dive, from the top' : 'Higher!') : 'Dive 1', 'white', { dur: 0.8 });
    hud.hint('hold', 'Hold to bend the ruler');
    this.cut();
  }

  update(dt) {
    this.t += dt;
    const { hud, sound, stick, buzz } = this.ctx, evs = this.ctx.presses();
    if (this.phase === 'board') {
      if (!this.held) { if (evs.some((e) => e.k === 'down') || (stick.down && this.t > 0.5)) { this.held = true; this.to('board'); hud.hint('release', 'Let go when it is bent right down'); } return; }
      // down it goes, and after a moment at the bottom it starts to give
      this.charge = this.t < BEND_T ? this.t / BEND_T : Math.max(0.35, 1 - Math.max(0, this.t - BEND_T - 0.14) * 1.3);
      const tick = Math.floor(this.charge * 8);
      if (tick !== this.tick) { this.tick = tick; sound.blipAt(300 + tick * 60, 0.04); }
      if (!stick.down) this.launch();
    } else if (this.phase === 'air') this.fly(dt, stick.down);
    else if (this.phase === 'water') {
      this.y = damp(this.y, -9, 5, dt);
      if (this.t > 0.45) { this.to('scores'); this.give(); }
    } else if (this.phase === 'scores') {
      const tap = evs.some((e) => e.k === 'down');
      if (this.t > 1.9 || (this.t > 0.7 && tap)) {
        this.n++;
        if (this.n < DIVES) this.step();
        else { for (let k = 0; k < 5; k++) hud.tag(`j${k}`, null); this.done(+this.total.toFixed(1), `Best dive: ${Math.max(...this.scores).toFixed(1)}`); }
      }
    }
    void buzz;
  }

  launch() {
    const q = this.charge > 1 - (this.win(0.1)) ? 2 : this.charge > 0.72 ? 1 : 0;
    const v0 = lerp(V0[0], V0[1], clamp((this.charge - 0.2) / 0.8, 0, 1));
    this.vy = v0; this.y = TOP + this.lift + COM; this.y0 = this.y; this.x0 = this.x = TIP_X;
    const h = this.y - (WY + 2.2);
    this.T = v0 / G + Math.sqrt((2 * (h + (v0 * v0) / (2 * G))) / G);
    this.vx = (BX - TIP_X) / this.T;
    this.th = 0; this.w = DRIFT; this.boardKick = 1; this.slowed = false; this.opened = 0;
    this.to('air');
    this.ctx.sound.boing(0.6 + 0.4 * this.charge);
    if (q) this.hit(q, q === 2 ? 'What a jump!' : null, { dur: 0.7 }); else this.ctx.hud.say('A bit weak', 'white', { dur: 0.7 });
    this.ctx.hud.hint('hold', 'Hold to tuck and spin');
  }

  fly(dt, hold) {
    const { hud, sound } = this.ctx;
    this.vy -= G * dt; this.y += this.vy * dt; this.x += this.vx * dt;
    const turns = Math.floor((this.th + Math.PI) / TAU);
    this.w = damp(this.w, hold ? SPIN : DRIFT, hold ? 9 : 16, dt);
    this.th += this.w * dt;
    this.tk = damp(this.tk, hold ? 1 : 0, 14, dt);
    const now = Math.floor((this.th + Math.PI) / TAU);
    if (now > turns) { sound.climb(2); sound.whoosh(0.5); hud.num(String(now), now === 1 ? 'somersault' : 'somersaults'); hud.bump(); }
    const left = this.T - this.t;
    if (hold && this.th > 1) hud.hint('release', 'Let go to stretch out');
    if (!this.slowed && left < 0.5) { this.slowed = true; this.ctx.slow(0.36, 1.15); }
    // for the first rounds: the moment to let go lights up
    const off = slant(this.th + this.w / 16 + DRIFT * Math.max(0, left));
    this.cue = this.lv < 0.8 || this.ctx.easy ? hold && Math.abs(off) < 0.3 && left < 1 : false;
    hud.tag('cue', this.cue ? 'now!' : null, this.x, this.y + 6, 0, 'gold');
    if (this.t >= this.T) this.enter();
  }

  enter() {
    const { sound, hud } = this.ctx, off = Math.abs(slant(this.th)), som = Math.max(0, Math.round((this.th - Math.PI) / TAU));
    hud.tag('cue', null);
    const clean = this.win(CLEAN), e = Math.pow(clamp(1 - (off - clean) / 1.15, 0, 1), 1.3);
    const worth = 3 + 3.1 * som, perfect = off <= clean;
    this.last = { off, som, pts: Math.round((worth * (0.08 + 0.92 * e) * (perfect ? 1.15 : 1)) * 10) / 10, e, perfect };
    this.y = WY + 2; this.to('water');
    sound.splash(perfect ? 0.5 : 1.3); this.shake(perfect ? 0.2 : 1.2);
    this.particles.emit(BX, WY + 0.6, 0, { n: perfect ? 14 : 60, spread: perfect ? 4 : 13, up: perfect ? 16 : 14, color: 0xcdefff, size: 1, life: 0.8, alpha: 0.8, grav: 26 });
    if (perfect) this.hit(2, som >= 2 ? 'Magnificent!' : 'Straight in!', { big: true, dur: 1.1, sub: HALF[som] || `${som}½ somersaults`, punch: 0.1 });
    else if (e > 0.45) this.hit(1, som >= 2 ? 'Good one!' : 'Neat', { dur: 1, sub: HALF[som] });
    else if (off > 2.3) this.miss('Feet first', { dur: 1 });
    else { this.miss('Belly flop!', { big: true, dur: 1.1, shake: 1.6 }); sound.thump(1.2); }
    hud.hint('');
  }
  give() {
    const { hud, sound } = this.ctx, { pts, e } = this.last;
    this.scores.push(pts); this.total += pts;
    this.jot(`dive: bend ${Math.round(this.charge * 100)}%, ${this.last.som} somersaults, ${Math.round(this.last.off * 57.3)} deg off, ${pts}`);
    // the five judges: how clean it was, each with a mind of its own
    this.marks = Array.from({ length: 5 }, () => clamp(Math.round((e * 9 + (this.last.perfect ? 1 : 0) + (Math.random() - 0.5) * 1.6) * 2) / 2, 0.5, 10));
    hud.num(`+${pts.toFixed(1)}`, `total ${this.total.toFixed(1)}`); hud.bump();
    sound.coin(Math.round(e * 6));
    this.chase(this.total);
    hud.tries(Array.from({ length: DIVES }, (_, k) => ({ s: k <= this.n ? 'done' : '', text: k <= this.n ? this.scores[k].toFixed(1) : '' })));
  }

  frame(dt, real) {
    const { hud, sound } = this.ctx, tt = this.ctx.time(), P = this.phase;
    this.ambient(dt, tt);
    // the ruler: bent by the diver, twanging after the jump
    this.bend = P === 'board' && this.held ? -this.charge * 5.5 - (this.charge > 0.98 ? Math.sin(tt * 60) * 0.12 : 0) : 0;
    this.boardKick = Math.max(0, this.boardKick - dt * 1.5);
    this.board.rotation.z = (this.bend + this.boardKick * Math.sin(tt * 40) * 1.2) / BOARD_LEN;
    for (const d of this.divers) if (!d.me) d.fig.setPose((Math.floor((tt + d.idle) / 3) % 3) === 1 ? POSES.wave(tt + d.idle) : P === 'scores' && this.last.e < 0.3 ? POSES.bounce(tt + d.idle) : POSES.stand(tt + d.idle));
    this.poseMe(tt);
    if (P === 'board') {
      hud.num('', this.n && this.par ? `total ${this.total.toFixed(1)}` : '');
      if (this.held) hud.gauge(this.charge, { zone: [0.9, 1], tone: this.charge > 0.9 ? 'green' : 'gold' });
    } else hud.gauge(null);
    if (P === 'scores') this.judgeSpots.forEach((j, k) => { if (this.t > 0.12 * k) hud.tag(`j${k}`, this.marks[k].toFixed(1).replace('.0', ''), j.x, j.y + 12, j.z, 'plate'); });
    this.excite = P === 'air' ? 0.5 : P === 'scores' ? 0.2 + 0.6 * this.last.e : 0.15;
    sound.setLoop('wind', P === 'air' ? clamp(-this.vy / 50, 0, 0.7) : 0, 700);
    hud.rush(P === 'air' && this.ctx.speed === 1 ? clamp((-this.vy - 15) / 30, 0, 0.6) : 0);
    this.camera(real, tt);
  }

  poseMe(tt) {
    const fig = this.me.fig, root = fig.root, P = this.phase;
    fig.ground = false; fig.body.rotation.y = 0;
    root.rotation.set(0, Math.PI / 2, 0);
    if (P === 'attract' || P === 'ready' || P === 'board') {
      const c = this.held ? this.charge : 0;
      root.position.set(TIP_X, TOP + (this.lift || 0) + 0.5 + (this.bend || 0) * 0.92, 0);
      fig.setExpression(c > 0.1 ? 'focus' : 'happy');
      fig.setPose({ ...POSES.stand(tt), y: -0.9 * c, hipL: 0.8 * c, hipR: 0.8 * c, kneeL: 1.4 * c, kneeR: 1.4 * c, lean: 0.35 * c, shL: 0.1 - 1.1 * c, shR: 0.1 - 1.1 * c });
    } else if (P === 'air') {
      const pose = blendPose(LINE, TUCK, this.tk);
      if (this.t < 0.25) Object.assign(pose, blendPose({ ...REST, shL: 2.4, shR: 2.4 }, pose, this.t / 0.25));
      pose.pitch = this.th;
      fig.setExpression('focus'); fig.setPose(pose);
      root.position.set(this.x - COM * Math.sin(this.th), this.y - COM * Math.cos(this.th), 0);
    } else if (P === 'water') {
      fig.setPose({ ...LINE, pitch: this.last.e > 0.4 ? Math.PI : Math.PI / 2 });
      root.position.set(BX - (this.last.e > 0.4 ? 0 : COM), this.y + (this.last.e > 0.4 ? 7 : 4), 0);
    } else {
      const good = this.last?.e > 0.55, w = tt * 1.2;
      root.position.set(BX, WY - 5 + Math.sin(tt * 3) * 0.3, 0);
      root.rotation.set(0, 0.1, 0);
      fig.setExpression(good ? 'wow' : 'sad');
      fig.setPose(good ? { ...POSES.cheer(w), y: 0 } : { ...POSES.stand(tt), shL: 0.6, shR: 0.6, abL: 0.8, abR: 0.8 });
    }
  }

  camera(dt, tt) {
    const P = this.phase, top = TOP + (this.lift || 0);
    if (P === 'attract' || P === 'ready') this.view({ x: TIP_X, y: top + 2, z: 0, yaw: 0.75 + Math.sin(tt * 0.2) * 0.1, pitch: 0.1, w: 34 }, 0);
    else if (P === 'board') this.view({ x: TIP_X + 5, y: top - 3, z: 0, yaw: 0.55, pitch: 0.16, w: 33 }, { all: 3 }, dt);
    else if (P === 'air') {
      // beside the diver, closing in as the water comes up
      const u = clamp(this.t / this.T, 0, 1), near = u * u;
      this.view({ x: lerp(this.x + 3, BX - 2, near), y: lerp(this.y - 9, WY + 13, near * near), z: 0, yaw: 0.32, pitch: 0.14 + 0.1 * near, w: lerp(38, 33, near) }, { all: 4, x: 7, y: 9 }, dt);
    } else if (P === 'water') this.view({ x: BX, y: WY + 4, z: 0, yaw: 0.1, pitch: 0.24, w: 36 }, { all: 3.5 }, dt);
    else this.view({ x: BX, y: WY + 3, z: -12, yaw: 0.04, pitch: 0.16, w: 50 }, { all: 3.4 }, dt);
    this.ctx.R.setFocus(0.45, 0.45, 0.6);
  }
}

export default {
  id: 'diving', name: 'Diving', season: 'Summer', better: 'higher',
  how: [{ g: 'release', text: '<b>Hold</b> to bend the ruler, <b>let go</b> to jump.' }, { g: 'hold', text: '<b>Hold</b> to spin, <b>let go</b> to go in straight, head first.' }],
  goal: 'Three dives into the goldfish bowl',
  models: ['living', 'toys', 'home'],
  loading: 'Stacking the books…',
  create: (ctx) => new Diving(ctx),
};
