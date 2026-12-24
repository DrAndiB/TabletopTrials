// Pole vault: the bar goes up after every clearance, and three misses end it. The run-up looks after itself.
// Press on the tape to plant the straw, the later the better, hang on, and let go as it stands up straight.
import { PlayroomStage, U, BOX_X, BAR_X, RUN_X, ZONE, VMAX, PUSH_U, G } from '../stages/polevault.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, lerp } from '../play.js';

const OVER_T = 0.42, COM = 4.1, LIVES = 3;
const START = [4.6, 5.2, 5.6, 5.8], PAR = [5.8, 6.4, 6.8, 7.2, 7.6], TOP = 8;
const SHARP = 0.008, WIDE = 0.13;                 // seconds off the upright: still perfect; good for nothing any more
// the straw gets springier with every height: seconds for a swing
const swing = (cleared, lv) => Math.max(0.52, 0.98 - 0.075 * cleared - 0.05 * lv);
const fmt = (m) => `${m.toFixed(2)} m`;
const round2 = (x) => Math.round(x * 10) / 10;

class PoleVault extends PlayroomStage {
  reset() {
    this.setMarks(round2(this.at(PAR) * 5) / 5, 0.4, fmt, { step: 0.2, noise: 0.4 });
    this.best = null; this.lives = LIVES; this.goes = 0; this.place = null; this.streak = 0; this.cleared = 0;
    this.height = round2(Math.round(this.at(START) * 5) / 5);
    this.ready(); this.cut();
  }
  ready() {
    this.va = { x: RUN_X, v: 0, anim: 0, px: -14, u: 0, plant: 0, cx: 0, cy: 0, off: false };
    this.setBar(this.height);
  }
  start() { this.chase(null); this.go(); }
  go() {
    const { hud } = this.ctx;
    this.to('run'); this.goes++;
    hud.num(fmt(this.height), this.best == null ? 'the first height' : `best ${fmt(this.best)}`);
    this.hearts();
    if (this.goes < 4) hud.hint('hold', 'Press and hold on the gold tape');
  }
  hearts() { this.ctx.hud.tries(Array.from({ length: LIVES }, (_, k) => ({ s: k < this.lives ? 'now' : 'miss', text: k < this.lives ? '' : '✕' }))); }

  update(dt) {
    this.t += dt;
    const a = this.va, { hud, sound, stick, buzz } = this.ctx, evs = this.ctx.presses();
    if (this.phase === 'run') {
      const u = clamp((a.x - RUN_X) / (ZONE[1] - RUN_X), 0, 1);
      a.v = lerp(17, VMAX, Math.sqrt(u)); a.x += a.v * dt;
      const st = Math.floor(a.x / 5.7); if (st !== this.st) { this.st = st; sound.step(0.9, 0, 'soft'); }
      if (!this.inGold && a.x > ZONE[1]) buzz('tick');
      this.inGold = a.x > ZONE[1];
      const e = evs.find((q) => q.k === 'down');
      if (e) {
        const x = a.x - a.v * (this.ctx.time() - e.t);
        if (x < ZONE[0] - 3) { hud.say('Not yet…', 'white', { dur: 0.5 }); return; }
        // how good the plant is: on the gold the later the better, and less and less before it
        const g = clamp((x + (this.ctx.easy ? 4 : 0) - ZONE[1]) / (ZONE[2] - 1 - ZONE[1]), 0, 1);
        a.plant = g > 0 ? 0.7 + 0.3 * g : clamp(0.7 - (ZONE[1] - x) / 20, 0.1, 0.7);
        a.px = clamp(a.x, -24, -13); a.x0 = a.x; a.u = 0;
        this.to('swing'); sound.land('pen', 0.8);
        if (a.plant > 0.9) this.hit(2, 'Perfect plant!', { dur: 0.6 }); else this.hit(1, a.plant < 0.5 ? 'Early' : null, { dur: 0.5 });
        if (this.goes < 4) hud.hint('release', 'Let go when the straw is upright');
      } else if (a.x > ZONE[2] + 1.5) { this.jot(`${this.height.toFixed(2)}: no plant`); this.fail('Too late to plant!'); }
    } else if (this.phase === 'swing') {
      a.u += dt / swing(this.cleared, Math.max(0, this.lv));
      if (!stick.down) this.letGo(a);
      else if (a.u > 1.12) this.letGo(a);
    } else if (this.phase === 'air') {
      const was = a.cx;
      a.airT += dt; a.vy -= (a.vy < 0 ? 62 : G) * dt; a.cx += a.vx * dt; a.cy += a.vy * dt;
      if (was < BAR_X - 0.6 && a.cx >= BAR_X - 0.6) this.atBar(a);
      if (a.cy <= 10.2 && a.vy < 0) {
        a.cy = 10.2; sound.puff(); this.shake(0.5);
        this.particles.emit(a.cx, 8.5, 0, { n: 12, spread: 8, up: 6, color: 0xffffff, size: 0.9, life: 0.5, grav: 12 });
        this.land(a);
      } else if (a.cx < BOX_X - 1 && a.cy < 3 && a.vy < 0) { a.cy = 3; this.land(a); }
    } else if (this.phase === 'landed' || this.phase === 'miss') {
      if (this.phase === 'miss' && !a.off) { a.v = damp(a.v, 0, 5, dt); a.x = Math.min(-5, a.x + a.v * dt); }
      const tap = evs.some((q) => q.k === 'down');
      if (this.t > (this.phase === 'miss' ? 1.0 : 0.75) || (tap && this.t > 0.35)) this.next();
    }
  }

  // the push-off: the height it is good for comes from the plant and from how upright the straw was
  letGo(a) {
    const { hud, sound } = this.ctx, off = a.u - PUSH_U, late = off * swing(this.cleared, Math.max(0, this.lv));
    a.off = true; a.airT = 0; a.p0 = this.swingPitch(a.u);
    const hd = this.handsAt(a.u);
    a.cx = hd.x - 5.5 * Math.sin(a.p0); a.cy = hd.y - 5.5 * Math.cos(a.p0);
    hud.hint('');
    this.to('air');
    a.late = late;
    if (off < -0.32) { a.reach = 0; a.vx = -9; a.vy = 6; sound.miss(); hud.say('Too early!', 'red', { dur: 0.8 }); return; }
    const up = Math.pow(clamp(1 - (Math.abs(late) - this.win(SHARP)) / this.win(WIDE), 0, 1), 1.5);
    a.push = up;
    a.reach = 3 + 0.9 * a.plant + 4.2 * up;
    // pass over the bar's place at just that height, OVER_T seconds from now
    a.vx = (BAR_X - 0.6 - a.cx) / OVER_T;
    a.vy = (a.reach * U + 1.6 - a.cy + (G * OVER_T * OVER_T) / 2) / OVER_T;
    a.tPeak = Math.max(0.15, a.vy / G);
    sound.boing(0.8);
    if (up > 0.86) this.hit(2, 'Bolt upright!', { dur: 0.7 }); else if (up > 0.55) this.hit(1); else hud.say(off < 0 ? 'A bit early' : 'A bit late', 'white', { dur: 0.6 });
    if (a.reach < this.height + 0.35) this.ctx.slow(0.4, 0.8);
  }
  atBar(a) {
    this.jot(`${this.height.toFixed(2)}: plant ${Math.round(a.plant * 100)}%, let go ${a.late > 0 ? '+' : ''}${Math.round(a.late * 1000)} ms, good for ${a.reach.toFixed(2)}`);
    if (a.reach >= this.height - 1e-6) {
      a.ok = true;
      this.ctx.sound.whoosh(0.6);
      const spare = a.reach - this.height;
      if (spare < 0.12) this.ctx.hud.say('Just!', 'gold', { big: true, dur: 0.8 });
    } else { a.ok = false; this.knockBar(); this.shake(0.8); this.ctx.buzz('bad'); }
  }
  land(a) {
    const { hud, sound } = this.ctx;
    if (a.ok) {
      const was = this.place, spare = a.reach - this.height;
      this.best = this.height; this.cleared++;
      this.to('landed');
      const place = this.chase(this.best);
      hud.say(place === 0 && was !== 0 ? 'In the lead!' : `${this.height.toFixed(2)} m!`, place === 0 && was !== 0 ? 'gold' : 'green', { big: true, dur: 0.9 });
      if (place === was) sound.coin(this.cleared);
      hud.num(fmt(this.height), 'cleared'); hud.bump();
      // plenty of room? two or three steps at once
      this.height = round2(this.height + (spare > 1.3 && this.height < 6 ? 0.6 : spare > 0.7 && this.height < 6.8 ? 0.4 : 0.2));
    } else this.fail(null);
  }
  fail(word) {
    this.lives--; this.hearts();
    this.to('miss');
    this.miss(word || 'Bar down', { dur: 0.9 });
    this.ctx.hud.hint('');
  }
  next() {
    if (this.lives <= 0 || this.height > TOP) {
      if (this.best == null) this.done(0, 'No height cleared', { dnf: true });
      else this.done(this.best, this.height > TOP ? 'Higher than the rulers go!' : `${this.cleared} height${this.cleared === 1 ? '' : 's'} cleared`);
      return;
    }
    this.ready(); this.go(); this.cut();
  }

  frame(dt, real) {
    const { hud } = this.ctx, tt = this.ctx.time(), P = this.phase;
    this.excite = P === 'air' ? 0.8 : P === 'landed' ? 0.7 : 0.15;
    this.ambient(dt, tt);
    for (const v of this.vaulters) {
      if (v.me) continue;
      const w = tt + v.idle;
      v.fig.setPose((Math.floor(w / 3) % 3) === 1 ? POSES.wave(w) : POSES.stand(w));
      v.fig.root.updateMatrixWorld(true);
      const h = v.fig.arms[1].el.localToWorld(this.v3.set(0, -1.1, 0));
      this.setStraw(v, h.x, h.y - 6, Math.PI / 2, 0); v.straw.position.z = h.z;
    }
    this.poseMe(tt, dt);
    if (P === 'swing') hud.gauge(clamp(this.va.u / (PUSH_U * 1.5), 0, 1), { zone: [-1, 1].map((s) => (PUSH_U + (s * this.win(0.026)) / swing(this.cleared, Math.max(0, this.lv))) / (PUSH_U * 1.5)), tone: Math.abs(this.va.u - PUSH_U) < 0.05 ? 'green' : 'gold' }); else hud.gauge(null);
    hud.rush(P === 'run' ? clamp((this.va.v - 24) / 30, 0, 0.35) : 0);
    this.camera(real, tt);
  }

  poseMe(tt, dt) {
    const v = this.me, a = this.va, fig = v.fig, root = fig.root, P = this.phase;
    root.rotation.set(0, Math.PI / 2, 0); fig.body.rotation.y = 0;
    if (!a.off && P !== 'swing') {
      fig.ground = true;
      const x = a.x ?? RUN_X;
      root.position.set(x, 0, 0);
      a.anim = ((a.anim || 0) + ((a.v || 0) / 5.7 / 2) * dt) % 1;
      const carry = { shR: 0.75, elR: 1.0, abR: 0.25, shL: 0.9, elL: 0.9, abL: 0.2 };
      const pose = P === 'run' ? { ...POSES.run(a.anim, clamp(a.v / VMAX, 0.25, 1)), ...carry } : { ...POSES.stand(tt), ...carry };
      if (P === 'miss') Object.assign(pose, POSES.stand(tt), { head: 0.4, lean: 0.15 });
      fig.setExpression(P === 'miss' ? 'sad' : P === 'run' ? 'focus' : 'happy');
      fig.setPose(pose);
      fig.root.updateMatrixWorld(true);
      const h = fig.arms[1].el.localToWorld(this.v3.set(0, -1.1, 0));
      const drop = P === 'run' ? clamp((x - (RUN_X + 12)) / (ZONE[2] - (RUN_X + 12)), 0, 1) ** 1.6 : 0, ang = 1.15 - 1.28 * drop;
      this.setStraw(v, h.x - Math.cos(ang) * 3, h.y - Math.sin(ang) * 3, ang, 0); v.straw.position.z = h.z;
      return;
    }
    fig.ground = false;
    let cx, cy, pitch, twist = 0, pose;
    if (P === 'swing') {
      const u = a.u, hd = this.handsAt(u), k = Math.min(1, u / PUSH_U), rock = Math.sin(Math.PI * clamp((k - 0.15) / 0.75, 0, 1)), in_ = clamp(this.t / 0.14, 0, 1);
      pitch = this.swingPitch(u);
      cx = lerp(a.x0, hd.x - 5.5 * Math.sin(pitch), in_); cy = lerp(COM, hd.y - 5.5 * Math.cos(pitch), in_);
      this.setStraw(v, BOX_X, 0.3, hd.ang, hd.bend);
      fig.setExpression('focus');
      pose = { ...REST, shL: 3.0, shR: 3.0, elL: 0.1, elR: 0.15, abL: 0.05, abR: 0.05, head: 0.25 * rock,
        hipL: 0.25 + 1.5 * rock + (k < 0.2 ? 0.9 * (1 - k / 0.2) : 0), hipR: 0.1 + 1.4 * rock, kneeL: 0.3 + 1.2 * rock * (1 - k), kneeR: 0.2 + 0.4 * rock * (1 - k), ankL: -0.4, ankR: -0.4 };
    } else if (P === 'air') {
      // turning on the way up, over the bar arched and face down, then rolling onto the back
      cx = a.cx; cy = a.cy;
      if (!a.reach) { pitch = a.p0 * clamp(1 - a.airT * 1.5, 0, 1) - 0.6; pose = { ...REST, shL: 2.4, shR: 2.6, abL: 0.8, abR: 0.8, hipL: 0.8, hipR: 0.4, kneeL: 0.6, kneeR: 0.9 }; fig.setExpression('wow'); } else {
        const up = clamp(a.airT / a.tPeak, 0, 1), down = clamp((a.airT - a.tPeak) / 0.6, 0, 1), arch = Math.sin(Math.PI * clamp((a.airT - a.tPeak * 0.6) / 0.6, 0, 1));
        pitch = a.airT < a.tPeak ? a.p0 + (-Math.PI - a.p0) * up : -Math.PI + (Math.PI / 2 + 0.2) * down;
        twist = Math.PI * (up * up * (3 - 2 * up)) + Math.PI * down;
        pose = { ...REST, lean: -0.55 * arch, head: 0.5 * arch, shL: 2.9 - 1.6 * down, shR: 2.9 - 1.6 * down, abL: 0.3 + 0.5 * down, abR: 0.3 + 0.5 * down, elL: 0.2, elR: 0.2,
          hipL: -0.3 * arch + 0.7 * down, hipR: -0.3 * arch + 0.7 * down, kneeL: 0.6 * arch + 0.4 * down, kneeR: 0.6 * arch + 0.4 * down };
      }
      const fall = clamp(a.airT * 1.6, 0, 1);
      this.setStraw(v, BOX_X - 1 - fall * 3, 0.3, Math.PI / 2 + 0.2 + fall * 1.2, 0);
    } else {
      // on the pillow, on the back: arms up for a clearance, hands on the head for a miss
      cx = a.cx; cy = a.cy; pitch = -Math.PI / 2 - 0.15;
      const happy = P === 'landed';
      fig.setExpression(happy ? 'wow' : 'sad');
      pose = happy ? { ...REST, shL: 2.7 + 0.25 * Math.sin(tt * 7), shR: 2.7 - 0.25 * Math.sin(tt * 7), abL: 0.6, abR: 0.6, elL: 0.3, elR: 0.3, hipL: 0.5, hipR: 0.4, kneeL: 0.6, kneeR: 0.5 }
        : { ...REST, shL: 2.4, shR: 2.4, elL: 2.0, elR: 2.0, abL: 0.9, abR: 0.9, hipL: 0.8, hipR: 0.6, kneeL: 1.0, kneeR: 0.8, head: 0.3 };
      this.setStraw(v, BOX_X - 4, 0.3, Math.PI / 2 + 1.4, 0);
    }
    pose = blendPose(pose, pose, 0); pose.pitch = pitch;
    fig.setPose(pose);
    fig.body.rotation.y = twist;
    root.position.set(cx - COM * Math.sin(pitch), cy - COM * Math.cos(pitch), 0);
  }

  camera(dt, tt) {
    const P = this.phase, a = this.va, by = this.barY;
    if (P === 'attract' || P === 'ready') this.view({ x: RUN_X, y: 7, z: 0, yaw: Math.PI / 2 - 0.7 + Math.sin(tt * 0.2) * 0.1, pitch: 0.12, d: 46, fov: 40 }, 0);
    else if (P === 'run' || (P === 'miss' && !a.off)) {
      // from behind and to the side, the bar in sight, coming round to the side for the plant
      const u = clamp((a.x - RUN_X) / (ZONE[2] - RUN_X), 0, 1), k = u * u * (3 - 2 * u);
      this.view({ x: lerp(a.x + 19, -8, k), y: lerp(13, 15, k), z: -5 + k * 5, yaw: -Math.PI / 2 + lerp(0.5, 1.0, k), pitch: 0.14, d: lerp(84, 90, k), fov: 44 }, { all: 5, x: 11 }, dt);
    } else if (P === 'swing') this.view({ x: 0, y: 17 + clamp(a.u, 0, 1) * 4, z: 0, yaw: -0.36, pitch: 0.02, w: 42 }, { all: 3.6 }, dt);
    else if (P === 'air') this.view({ x: 4, y: Math.max(17, a.cy * 0.55 + by * 0.4), z: 0, yaw: -0.3, pitch: 0.02, w: 46 }, { all: 5 }, dt);
    else this.view({ x: 13, y: 13, z: 0, yaw: 0.25, pitch: 0.24, w: 40 }, { all: 3.6 }, dt);
    this.ctx.R.setFocus(0.45, 0.45, 0.6);
  }
}

export default {
  id: 'polevault', name: 'Pole vault', season: 'Summer', better: 'higher',
  how: [{ g: 'hold', text: '<b>Press and hold</b> on the gold tape to plant the straw.' }, { g: 'release', text: '<b>Let go</b> when it stands up straight.' }],
  goal: 'Three misses and you are out',
  models: ['toys', 'home', 'living'],
  loading: 'Fluffing up the pillow…',
  create: (ctx) => new PoleVault(ctx),
};
