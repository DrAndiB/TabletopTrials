// Sprint. The track is a tune: chalk footprints lie down the lane, and every tap that lands with the foot plays
// the next note of a galop and makes you faster, which brings the next print sooner. Miss one and you stumble.
import * as THREE from '../../vendor/three.bundle.js';
import { POSES, blendPose } from '../figurine.js';
import { HallStage, FINISH, HALL_SETS, laneZ } from '../stages/sprint.js';
import { Pacer, ORD, clamp, damp } from '../play.js';

const STEP = 5.7;                       // cm between footfalls
const V0 = 14, VMAX = 37.5;             // out of the blocks; flat out
const PAR = [12.4, 11.5, 11.05, 10.55, 10.2];
const PERFECT = 0.048, GOOD = 0.105;    // seconds either side of the footfall
const FIRST = 10;

export class Runner extends HallStage {
  // shared with the hurdles: poses, the rivals, the camera behind the runner, crossing the line
  reset() {
    this.setMarks(this.par0(), this.gap0(), (v) => `${v.toFixed(2)} s`, { better: 'lower' });
    this.streak = 0; this.bestStreak = 0; this.early = false;
    for (const ru of this.runners) {
      Object.assign(ru, { x: 0, y: 0, v: 0, finished: false, time: null, stumbleT: 0, downT: 0, jumpU: 0, air: false, place: null });
      if (!ru.me) ru.pace = new Pacer(FINISH, ru.c.value, { seed: ru.c.seed + ru.lane });
    }
    this.nFin = 0;
    this.tape.visible = true;
    if (this.tapeHalves) { for (const h of this.tapeHalves) { h.parent?.remove(h); h.geometry.dispose(); } this.tapeHalves = null; }
    this.cut();
  }
  start() { this.beginCount(); }

  update(dt) {
    this.t += dt;
    const evs = this.ctx.presses(), now = this.ctx.time();
    if (this.phase === 'count') {
      const go = this.countdown(evs);
      // the rivals are off on the whistle, whatever the player does
      if (this.gone != null) this.moveRivals(now - this.gone, dt);
      if (go) { this.to('race'); this.startT = this.gone; this.off(go); }
      return;
    }
    if (this.phase === 'race') {
      this.moveRivals(now - this.startT, dt);
      this.race(dt, now, evs);
      const ru = this.me;
      if (ru.x >= FINISH && !ru.finished) {
        this.finish(ru, now - this.startT - (ru.x - FINISH) / Math.max(5, ru.v));
        this.to('over');
        const beaten = ru.place === 0;
        this.ctx.hud.hint(''); this.ctx.hud.combo(0);
        this.ctx.hud.say(beaten ? 'First!' : `${ORD[ru.place]}`, beaten ? 'gold' : 'white', { big: true, dur: 1.3, sub: `${ru.time.toFixed(2)} s` });
        this.ctx.sound.climb(ru.place); this.ctx.sound.play('tape'); this.ctx.buzz('good');
        this.ctx.slow(0.3, 0.7); this.punch(0.12);
      }
    } else if (this.phase === 'over' || this.phase === 'done') {
      this.moveRivals(now - this.startT, dt);
      const ru = this.me;
      ru.v = damp(ru.v, 0, 1.5, dt); ru.x += ru.v * dt;
      if (this.phase === 'over' && this.t > 1.5) this.done(ru.time, this.note());
    }
  }
  moveRivals(t, dt) {
    for (const ru of this.runners) {
      if (ru.me) continue;
      if (!ru.finished) {
        ru.x = ru.pace.at(t); ru.v = Math.max(0, ru.pace.speed(t));
        if (t >= ru.c.value) this.finish(ru, ru.c.value);
      } else { ru.v = damp(ru.v, 0, 1.5, dt); ru.x += ru.v * dt; }
    }
  }
  finish(ru, time) { ru.finished = true; ru.time = time; ru.place = this.nFin++; if (ru.place === 0) this.breakTape(ru); }
  order() { return [...this.runners].sort((a, b) => (a.finished && b.finished ? a.time - b.time : (b.finished - a.finished) || b.x - a.x)); }

  frame(dt, real) {
    const { hud } = this.ctx, tt = this.ctx.time(), P = this.phase;
    this.ambient(dt, tt);
    for (const ru of this.runners) {
      ru.stumbleT = Math.max(0, ru.stumbleT - dt);
      ru.anim = ru.me && this.stepPhase ? this.stepPhase(ru) : (ru.x / STEP / 2 + ru.lane * 0.2) % 1;
      ru.fig.root.position.set(ru.x - 5 * clamp(1 - ru.x / 8, 0, 1), ru.y, ru.z);
      ru.fig.root.rotation.y = Math.PI / 2;
      let pose;
      if (P === 'attract' || P === 'ready') {
        const k = (ru.lane + Math.floor((tt + ru.idle) / 3.5)) % 4;
        pose = k === 0 ? POSES.bounce(tt + ru.idle) : k === 1 ? POSES.wave(tt + ru.idle) : k === 2 ? POSES.run((tt * 1.6 + ru.idle) % 1, 0.3) : POSES.stand(tt + ru.idle);
        ru.fig.setExpression('happy');
      } else if (ru.finished && ru.v < 9) {
        const w = tt + ru.idle, still = clamp((9 - ru.v) / 6, 0, 1);
        pose = blendPose(POSES.walk((tt * 0.9) % 1), ru.place === 0 ? POSES.cheer(w) : ru.place === 1 ? POSES.wave(w) : POSES.stand(w), still);
        ru.fig.root.rotation.y = Math.PI / 2 - still * 0.75;
        ru.fig.setExpression(ru.place === 0 ? 'wow' : ru.place === 3 ? 'sad' : 'happy');
      } else {
        const e = clamp(ru.v / VMAX, 0, 1.05), run = POSES.run(ru.anim, Math.max(0.3, e));
        pose = blendPose(POSES.crouch(P === 'count' ? clamp(this.t * 2, 0, 1) : 1), run, clamp(ru.x / 6, 0, 1));
        if (ru.stumbleT > 0) pose = blendPose(pose, { ...run, lean: 0.95, head: 0.5, shL: 1.6, shR: 1.4, abL: 0.9, abR: 0.9 }, clamp(ru.stumbleT / 0.25, 0, 1) * 0.8);
        ru.fig.setExpression(ru.finished ? 'happy' : 'focus');
        if (this.runnerPose) pose = this.runnerPose(ru, pose);
      }
      ru.fig.setPose(pose);
    }
    if (P === 'race' || P === 'over' || P === 'count') {
      const t = this.gone == null ? 0 : (P === 'race' ? tt - this.startT : this.me.time ?? 0);
      hud.num(P === 'count' ? '' : `${t.toFixed(P === 'race' ? 1 : 2)}`, P === 'race' ? `${Math.max(0, Math.ceil((FINISH - this.me.x) / 3))} m to go` : '');
      const ord = this.order();
      hud.ladder(ord.map((ru, k) => ({ c: ru.c, text: ru.finished ? ru.time.toFixed(2) : ORD[k] })));
      const place = ord.indexOf(this.me);
      if (P === 'race' && this.lastPlace != null && place < this.lastPlace && this.t > 1.5) this.ctx.sound.climb(place);
      this.lastPlace = place;
      this.excite = 0.2 + 0.6 * clamp(this.me.x / FINISH, 0, 1);
    }
    hud.rush(P === 'race' ? clamp((this.me.v - 24) / 16, 0, 0.8) : 0);
    this.camera(real, tt);
  }

  camera(dt, tt) {
    const ru = this.me, P = this.phase;
    if (P === 'attract') {
      // the home screen: you in the middle, the others warming up beside you
      // (on a wide screen on the left, beside the buttons)
      const wide = this.ctx.R.camera.aspect > 1.2, yaw = Math.PI / 2 - 0.3 + Math.sin(tt * 0.2) * 0.1, o = wide ? 11 : 0;
      this.view({ x: -5 + Math.cos(yaw) * o, y: wide ? 4.5 : 2.6, z: ru.z - Math.sin(yaw) * o, yaw, pitch: 0.1, d: wide ? 50 : 56, fov: 40 }, 0);
    } else if (P === 'ready') {
      // from the front: four athletes warming up behind their line
      this.view({ x: 6, y: 6.2, z: 0.5, yaw: Math.PI / 2 - 0.35 + Math.sin(tt * 0.2) * 0.16, pitch: 0.12, d: 66, fov: 40 }, 0);
    } else if (P === 'over' || P === 'done') {
      this.view({ x: Math.max(ru.x, FINISH - 6) + 3, y: 5, z: ru.z - 1, yaw: Math.PI / 2 - 0.75, pitch: 0.2, d: 40, fov: 42 }, { all: 3.2, x: 7 }, dt);
    } else {
      const k = clamp(ru.v / VMAX, 0, 1);
      this.view({ x: ru.x + 15 + k * 5, y: 3.6, z: ru.z - 1.5, yaw: -Math.PI / 2 + 0.1, pitch: 0.33 - k * 0.08, d: 45, fov: 44 + k * 14 }, { all: 3, x: 14 }, dt);
    }
    this.ctx.R.setFocus(0.42, 0.42, 0.7);
  }
}

class Sprint extends Runner {
  par0() { return this.at(PAR); }
  gap0() { return 0.38; }

  async build() {
    await super.build();
    const { kit: K } = this.ctx;
    // the footprints: chalk soles, coloured as they are hit or missed
    const c = K.TX.makeCanvas(64, 128), g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(32, 42, 21, 34, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(32, 102, 16, 20, 0, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let y = 20; y < 70; y += 11) g.fillRect(14, y, 36, 3.5);
    const mat = new THREE.MeshBasicMaterial({ map: K.TX.toTexture(c, { wrap: false }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.MAX = Math.ceil((FINISH - FIRST) / STEP) + 1;
    this.printMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.5, 4.1).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), mat, this.MAX);
    this.printMesh.frustumCulled = false; this.printMesh.renderOrder = 3;
    for (let i = 0; i < this.MAX; i++) this.printMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    K.group.add(this.printMesh);
    this.m4 = new THREE.Matrix4(); this.col = new THREE.Color();
    this.prints = []; this.next = 0;
  }

  reset() {
    super.reset();
    // which footfalls count: all of them for bronze; then the tune's long notes stay long
    const T = 'C...DFEDG.G.GAEFD.D.DFEDCcBAGFEDC...DFEDG.G.GAEFD.D.DFEDCGDEC.C.', lv = Math.round(this.lv);
    this.prints = [];
    for (let i = 0, x = FIRST; x < FINISH - 2; i++, x += STEP) {
      const rest = T[i % T.length] === '.' && (lv >= 2 || (lv === 1 && i % 4 !== 2));
      if (rest) continue;
      this.prints.push({ i, x, side: i % 2 ? 1 : -1, s: 0, pop: 0 });      // s: 0 waiting, 1 good, 2 perfect, -1 missed
    }
    this.next = 0; this.flow = 0; this.hits = 0; this.perfects = 0; this.misses = 0; this.strayT = -9; this.strays = 0; this.errs = [];
    this.drawPrints(0);
  }
  stepPhase(ru) { return (((ru.x - FIRST) / STEP / 2 + 0.3) % 1 + 1) % 1; }

  off({ q }) {
    this.me.v = V0 + q * 3.5; this.flow = 0.1 + q * 0.09;
    this.ctx.hud.hint('tap2', 'Tap as each foot lands');
  }

  race(dt, now, evs) {
    const ru = this.me, ps = this.prints;
    for (const e of evs) {
      if (e.k !== 'down') continue;
      const x = ru.x - ru.v * (now - e.t);
      // the nearest waiting print, in time
      let best = null, bd = 9;
      for (let k = Math.max(0, this.next - 1); k < Math.min(ps.length, this.next + 3); k++) {
        if (ps[k].s !== 0) continue;
        const d = (ps[k].x - x) / Math.max(8, ru.v);
        if (Math.abs(d) < Math.abs(bd)) { bd = d; best = ps[k]; }
      }
      const good = Math.min(this.win(GOOD), (STEP * 0.62) / Math.max(8, ru.v));
      if (best && Math.abs(bd) < 0.25) this.errs.push(-bd);       // how late (+) or early (-) the finger was
      if (best && Math.abs(bd) <= good) this.stamp(best, Math.abs(bd) <= Math.min(this.win(PERFECT), good * 0.55) ? 2 : 1);
      else if (now - this.strayT > 0.12) { this.strayT = now; this.strays++; this.flow = Math.max(0, this.flow - 0.03); this.ctx.sound.blipAt(300, 0.05); }
    }
    // a print left behind is a missed step
    while (this.next < ps.length && (ps[this.next].s !== 0 || ru.x > ps[this.next].x + Math.min(this.win(GOOD) * ru.v, STEP * 0.62))) {
      const p = ps[this.next++];
      if (p.s === 0) {
        p.s = -1; this.misses++; this.flow = Math.max(0, this.flow - 0.11); ru.stumbleT = 0.25;
        this.streak = 0; this.ctx.hud.combo(0); this.ctx.sound.stumble(); this.ctx.buzz('bad'); this.shake(0.25);
      }
    }
    const want = V0 + (VMAX - V0) * Math.pow(clamp(this.flow, 0, 1), 0.85);
    ru.v = damp(ru.v, want, 2.6, dt);
    ru.x += ru.v * dt;
  }
  stamp(p, q) {
    const ru = this.me;
    p.s = q; p.pop = 1; this.hits++; if (q === 2) this.perfects++;
    // clean hits carry you all the way to full speed, sloppy ones only to about two thirds of it
    this.flow += q === 2 ? (1.03 - this.flow) * 0.095 : (0.7 - this.flow) * 0.075;
    this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.ctx.sound.galop(p.i, q); this.ctx.buzz('tick');
    this.punch(q === 2 ? 0.016 : 0.008);
    if (this.streak > 4) this.ctx.hud.combo(this.streak);
    if (this.streak === 12) { this.ctx.hud.say('In the groove!', 'green'); this.ctx.hud.hint(''); }
    if (this.streak === 30) this.ctx.hud.say('Flying!', 'gold', { big: true });
    this.particles.emit(p.x, 0.5, ru.z + p.side * 1.5, { n: q === 2 ? 7 : 3, spread: 7, up: 6, color: q === 2 ? 0xffd34d : 0xffffff, size: 0.8, life: 0.45, grav: 14 });
  }
  note() {
    const E = this.errs, m = E.reduce((a, b) => a + b, 0) / Math.max(1, E.length), sd = Math.sqrt(E.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, E.length));
    this.jot(`steps ${this.prints.length}: ${this.perfects} perfect, ${this.hits - this.perfects} good, ${this.misses} missed, ${this.strays} beside; timing ${m > 0 ? '+' : ''}${Math.round(m * 1000)} ms, spread ${Math.round(sd * 1000)} ms`);
    const pc = Math.round((this.hits / Math.max(1, this.prints.length)) * 100);
    return `${pc}% of the steps, longest run ${this.bestStreak}`;
  }

  drawPrints(dt) {
    const ru = this.me;
    for (let k = 0; k < this.MAX; k++) {
      const p = this.prints[k];
      if (!p) { this.m4.makeScale(0, 0, 0); this.printMesh.setMatrixAt(k, this.m4); continue; }
      p.pop = Math.max(0, p.pop - dt * 5);
      const next = p.s === 0 && k === this.next, near = clamp(1 - (p.x - ru.x) / 40, 0, 1);
      const s = (next ? 1.12 : 1) * (1 + p.pop * 0.7) * (p.s === 0 ? 0.85 + near * 0.15 : 1);
      this.m4.makeScale(s, 1, s); this.m4.setPosition(p.x + 0.4, 0.1, ru.z + p.side * 1.5);
      this.printMesh.setMatrixAt(k, this.m4);
      if (p.s === 2) this.col.setRGB(1.6, 1.05, 0.12); else if (p.s === 1) this.col.setRGB(0.25, 1.1, 0.4); else if (p.s === -1) this.col.setRGB(0.55, 0.12, 0.08);
      else if (next) this.col.setRGB(1.5, 1.5, 1.6); else this.col.setRGB(0.95, 0.95, 1);
      this.printMesh.setColorAt(k, this.col);
    }
    this.printMesh.instanceMatrix.needsUpdate = true; this.printMesh.instanceColor.needsUpdate = true;
  }
  frame(dt, real) { super.frame(dt, real); this.printMesh.visible = this.phase !== 'attract'; if (this.printMesh.visible) this.drawPrints(dt); }
}

export { laneZ, VMAX };
export default {
  id: 'sprint', name: 'Sprint', season: 'Summer', quiet: true, better: 'lower',
  how: [{ g: 'tap2', text: 'Tap <b>as each foot lands</b> on its print. Every hit makes you faster.' }],
  goal: 'First to the wool tape',
  models: HALL_SETS,
  loading: 'Chalking the lanes…',
  create: (ctx) => new Sprint(ctx),
};
