// Javelin: a pencil thrown down the living-room rug. The run-up looks after itself. Put a finger down and the
// dotted line shows where the pencil would go; slide it up or down to thread the balloons, and let go as close
// to the red line as you dare. Three throws, the longest counts.
import * as THREE from '../../vendor/three.bundle.js';
import { RugStage, RUN_X, RUG_Y, M_PER_UNIT, GOLD } from '../stages/javelin.js';
import { POSES, blendPose } from '../figurine.js';
import { clamp, damp, lerp } from '../play.js';

const G = 50, VRUN = [9, 46], BASE = 36;     // gravity; run-up speed, first and last steps; what the arm adds
const HAND = 8.6;                            // where the pencil leaves the hand
const THROWS = 3, BALLOONS = 3, POP = 4;     // metres for a balloon
const PAR = [94, 107, 116, 120, 122];
const START = 34;                            // degrees
const rad = (a) => (a * Math.PI) / 180;
const DOTS = 30;

class Javelin extends RugStage {
  async build() {
    await super.build();
    const { kit: K } = this.ctx;
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), DOTS);
    this.dots.frustumCulled = false; this.dots.visible = false; K.group.add(this.dots);
    // balloons: a drop shape with a knot, each on a thread
    const body = K.merge([
      { geo: new THREE.SphereGeometry(4.6, 24, 18).scale(1, 1.14, 1), color: 0xffffff },
      { geo: new THREE.ConeGeometry(0.8, 1.2, 10), color: 0xffffff, pos: [0, -5.6, 0] },
    ]);
    const thread = new THREE.MeshBasicMaterial({ color: 0xf7f2e8, transparent: true, opacity: 0.7 });
    this.balloons = [0xe8402f, 0xffc21a, 0x3d8be0].map((c) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(body, K.phys({ color: c, roughness: 0.18, clearcoat: 0.8 })); b.castShadow = true; g.add(b);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 4).translate(0, -0.5, 0), thread); s.position.y = -6; g.add(s);
      K.group.add(g);
      return { g, s, x: 0, y: 0, up: true, col: c, ph: this.r() * 6 };
    });
    this.m4 = new THREE.Matrix4();
    this.x = RUN_X; this.v = 0; this.anim = 0;
  }

  reset() {
    this.setMarks(this.at(PAR), 4.5, (v) => `${v.toFixed(1)} m`, { step: 0.1 });
    this.best = null; this.n = 0; this.marks = []; this.place = null; this.streak = 0;
    for (const t of this.throwers) {
      t.flag.visible = !t.me;
      if (!t.me) t.flag.position.set(t.c.value / M_PER_UNIT, RUG_Y, -5 + t.i * 3.2);
    }
    this.ready(); this.cut();
  }
  // back to the start, with a new set of balloons on one good line
  ready() {
    this.x = RUN_X; this.v = 0; this.anim = 0; this.held = false; this.angle = START; this.pen = null; this.off = false;
    const a = 29 + this.r() * 24, v = BASE + VRUN[1] * 0.96, x0 = -3, wob = 1 + this.lv * 1.1;
    const T = (2 * v * Math.sin(rad(a))) / G;
    this.line = a;
    this.balloons.forEach((b, k) => {
      const t = T * (0.27 + 0.21 * k + (this.r() - 0.5) * 0.05);
      b.x = x0 + v * Math.cos(rad(a)) * t; b.y = Math.max(9, RUG_Y + HAND + v * Math.sin(rad(a)) * t - (G * t * t) / 2 + (this.r() - 0.5) * wob * 2);
      b.up = true; b.g.visible = true;
    });
  }
  start() { this.chase(null); this.go(); }
  go() {
    const { hud } = this.ctx;
    this.to('run');
    hud.num('', '');
    hud.tries(Array.from({ length: THROWS }, (_, k) => ({ s: k < this.n ? 'done' : k === this.n ? 'now' : '', text: k < this.n ? (this.marks[k] == null ? '✕' : this.marks[k].toFixed(0)) : '' })));
    hud.hint('slidev', 'Hold, slide up and down to aim');
  }

  speed() { return BASE + this.v + (this.x > -GOLD ? 4 : 0); }

  update(dt) {
    this.t += dt;
    const { stick, hud, sound } = this.ctx, evs = this.ctx.presses();
    if (this.phase === 'run') {
      this.v = lerp(VRUN[0], VRUN[1], clamp((this.x - RUN_X) / -RUN_X, 0, 1));
      this.x += this.v * dt;
      const st = Math.floor(this.x / 5.7); if (st !== this.st) { this.st = st; sound.step(0.9); }
      for (const e of evs) {
        if (e.k === 'down' && !this.held) { this.held = true; this.a0 = this.angle; hud.hint('release', 'Let go just before the red line'); }
        if (e.k === 'up' && this.held && !e.more) { this.throw(); return; }
      }
      if (this.held) {
        this.a0 += stick.ky * 55 * dt;
        this.angle = clamp(this.a0 - stick.dy * 0.24, 8, 72);
      }
      const gold = this.x > -GOLD;
      if (gold && !this.wasGold && this.held) this.ctx.buzz('tick');
      this.wasGold = gold;
      if (this.x > 0.6) this.foul();
    } else if (this.phase === 'fly') this.fly(dt);
    else if (this.phase === 'landed' || this.phase === 'foul') {
      this.x = damp(this.x, Math.min(this.x + 2, this.phase === 'foul' ? 9 : -1), 2, dt);
      const tap = evs.some((e) => e.k === 'down');
      if (this.t > (this.phase === 'foul' ? 1.1 : 1.5) || (tap && this.t > 0.5)) {
        this.n++;
        if (this.n < THROWS) { this.ready(); this.go(); this.cut(); } else if (this.best == null) this.done(0, 'Three times over the line', { dnf: true });
        else this.done(this.best, `Throws: ${this.marks.map((m) => (m == null ? '✕' : m.toFixed(1))).join(', ')}`);
      }
    }
  }

  foul() {
    this.marks.push(null); this.to('foul'); this.held = false;
    this.jot('throw: over the line');
    this.miss('Over the line!', { big: true, dur: 1 }); this.ctx.sound.whistle(0.25); this.ctx.hud.hint('');
  }
  throw() {
    const v = this.speed(), a = rad(this.angle), gold = this.x > -GOLD * (this.ctx.easy ? 1.6 : 1);
    this.pen = { x: this.x + 1.5, y: RUG_Y + HAND, vx: Math.cos(a) * v, vy: Math.sin(a) * v, pitch: a, stuck: false, wob: 0, pops: 0 };
    this.thrown = `${(-this.x).toFixed(1)} before the line, ${Math.round(this.angle)} deg (balloons at ${Math.round(this.line)})`;
    this.held = false; this.off = true; this.to('fly');
    this.ctx.hud.hint('');
    this.ctx.sound.whoosh(1);
    if (gold) this.hit(2, 'Right on the line!', { dur: 0.8, punch: 0.06 });
    else if (this.x > -16) this.hit(1); else this.ctx.hud.say(this.x < -34 ? 'Much too early' : 'A bit early', 'white', { dur: 0.7 });
  }
  fly(dt) {
    const p = this.pen, { sound, hud } = this.ctx;
    this.v = damp(this.v, 0, 5, dt); this.x = Math.min(-0.8, this.x + this.v * dt);
    p.vy -= G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.pitch = Math.atan2(p.vy, p.vx);
    this.balloons.forEach((b) => {
      if (!b.up) return;
      for (const s of [6, 2, -2]) {
        if (Math.hypot(p.x + Math.cos(p.pitch) * s - b.x, p.y + Math.sin(p.pitch) * s - b.y) < this.win(1) * 5.4) {
          b.up = false; b.g.visible = false; p.pops++;
          sound.pop(); sound.coin(p.pops * 2); this.ctx.buzz('good'); this.shake(0.4);
          this.particles.emit(b.x, b.y, 0, { n: 24, spread: 22, up: 8, color: b.col, size: 1.2, life: 0.7, grav: 40 });
          hud.say(p.pops === BALLOONS ? 'All three!' : `+${POP} m`, 'gold', { big: p.pops === BALLOONS, dur: 0.7 });
          break;
        }
      }
    });
    hud.num(`${Math.max(0, p.x * M_PER_UNIT + p.pops * POP).toFixed(0)} m`, p.pops ? `with ${p.pops * POP} m of balloons` : '');
    // the tip reaches the carpet
    if (p.vy < 0 && p.y + Math.sin(p.pitch) * 6 <= RUG_Y) {
      const k = (RUG_Y - p.y - Math.sin(p.pitch) * 6) / p.vy;
      p.x += p.vx * k; p.y += p.vy * k; p.stuck = true; p.wob = 1;
      const m = Math.max(0, Math.round(((p.x + Math.cos(p.pitch) * 6) * M_PER_UNIT + p.pops * POP) * 10) / 10);
      this.marks.push(m); this.last = m; this.jot(`throw: ${this.thrown}, ${p.pops} balloons, ${m} m`);
      const better = this.best == null || m > this.best; if (better) this.best = m;
      sound.thump(0.8); this.shake(0.7);
      this.particles.emit(p.x + 5, RUG_Y, 0, { n: 14, spread: 7, up: 9, color: 0xc98a70, size: 0.9, life: 0.5, grav: 30 });
      this.to('landed');
      hud.num(`${m.toFixed(1)} m`, better ? 'your best' : `best ${this.best.toFixed(1)} m`); hud.bump();
      const was = this.place, place = this.chase(this.best);
      if (place === 0 && was !== 0) hud.say('In the lead!', 'gold', { big: true, dur: 1.1 }); else if (better) hud.say(['Super!', 'Far!', 'Lovely!'][this.n % 3], 'green', { dur: 0.9 });
      hud.tries(Array.from({ length: THROWS }, (_, i) => ({ s: i <= this.n ? 'done' : '', text: i <= this.n ? (this.marks[i] == null ? '✕' : this.marks[i].toFixed(0)) : '' })));
      if (better) { this.me.flag.visible = true; this.me.flag.position.set(m / M_PER_UNIT, RUG_Y, 0.8); }
    }
  }

  frame(dt, real) {
    const { hud } = this.ctx, tt = this.ctx.time(), P = this.phase;
    this.excite = P === 'fly' ? 0.8 : P === 'landed' ? 0.6 : 0.15;
    this.ambient(dt, tt);
    for (const t of this.throwers) {
      if (t.me) continue;
      const w = tt + t.idle;
      t.fig.setPose((Math.floor(w / 3) % 3) === 1 ? POSES.wave(w) : POSES.stand(w));
      t.pen.position.copy(this.handPos(t)); t.pen.rotation.set(0, 0, Math.PI / 2 - 0.15);
    }
    for (const b of this.balloons) { const y = b.y + Math.sin(tt * 1.6 + b.ph) * 0.35; b.g.visible = b.up && P !== 'attract'; b.g.position.set(b.x, y, 0); b.s.scale.y = Math.max(0.1, y - 6 - RUG_Y); }
    // a flag's label
    for (const t of this.throwers) {
      const f = t.flag, on = f.visible && (P === 'fly' || P === 'landed') && Math.abs(f.position.x - (this.pen?.x ?? 0)) < 45;
      hud.tag(`f${t.i}`, on && !t.me ? t.c.value.toFixed(0) : null, f.position.x + 2, f.position.y + 9, f.position.z);
    }
    this.poseMe(tt, dt);
    this.aimLine();
    hud.rush(P === 'run' ? clamp((this.v - 28) / 34, 0, 0.45) : P === 'fly' ? 0.35 : 0);
    this.camera(real, tt);
  }
  // the dotted line: where the pencil would go if you let go now; shorter in the higher rounds
  aimLine() {
    const on = this.phase === 'run' && this.held;
    this.dots.visible = on;
    if (!on) return;
    const v = this.speed(), a = rad(this.angle), T = (2 * v * Math.sin(a)) / G, part = this.ctx.easy ? 1 : this.at([0.95, 0.8, 0.62, 0.5]);
    for (let i = 0; i < DOTS; i++) {
      const t = 0.06 + ((i + 0.5) / DOTS) * T * part, s = 1 - 0.5 * (i / DOTS);
      this.m4.makeScale(s, s, s); this.m4.setPosition(this.x + 1.5 + Math.cos(a) * v * t, RUG_Y + HAND + Math.sin(a) * v * t - (G * t * t) / 2, 0);
      this.dots.setMatrixAt(i, this.m4);
    }
    this.dots.instanceMatrix.needsUpdate = true;
    this.dots.material.color.set(this.x > -GOLD ? 0xffc21a : 0xffffff);
  }

  poseMe(tt, dt) {
    const th = this.me, fig = th.fig, P = this.phase, carry = { shR: 2.5, elR: 1.5, abR: 0.25 };
    fig.ground = true;
    fig.root.position.set(this.x, RUG_Y, 0); fig.root.rotation.y = Math.PI / 2;
    this.anim = (this.anim + (this.v / 5.7 / 2) * dt) % 1;
    this.hk = damp(this.hk ?? 0, this.held ? 1 : 0, 12, Math.max(dt, 1e-3));
    let pose;
    if (P === 'run') {
      const run = { ...POSES.run(this.anim, clamp(this.v / VRUN[1], 0.25, 1)), ...carry };
      pose = blendPose(run, { ...run, lean: -0.25, twist: -0.6, shR: -1.25, elR: 0.1, abR: 0.35, shL: 1.4, elL: 0.4, head: -0.1 }, this.hk);
      fig.setExpression('focus');
    } else if (P === 'fly' || P === 'landed') {
      const t = P === 'fly' ? this.t : 9, over = { ...POSES.run(this.anim, 0.4), lean: 0.55, twist: 0.4, shR: 1.4, elR: 0.2, shL: -0.6, elL: 0.6 };
      pose = blendPose(over, P === 'landed' && this.last === this.best ? POSES.cheer(tt) : POSES.stand(tt), clamp((t - 0.5) * 2, 0, 1));
      fig.setExpression('happy');
    } else if (P === 'foul') { pose = { ...POSES.stand(tt), head: 0.4, lean: 0.2, shL: 2.4, shR: 2.4, elL: 1.6, elR: 1.6, abL: 0.6, abR: 0.6 }; fig.setExpression('sad'); } else { pose = { ...POSES.stand(tt), ...carry }; fig.setExpression('happy'); }
    fig.setPose(pose);
    const pen = th.pen, p = this.pen;
    if (!p) { pen.position.copy(this.handPos(th)); pen.rotation.set(0, 0, rad(lerp(10, this.angle, this.hk))); } else {
      if (p.stuck) p.wob = Math.max(0, p.wob - dt * 1.6);
      pen.position.set(p.x, p.y, 0); pen.rotation.set(0, 0, p.pitch + (p.stuck ? Math.sin(tt * 30) * 0.12 * p.wob : 0));
      if (!p.stuck && dt > 0) this.particles.emit(p.x - Math.cos(p.pitch) * 5, p.y - Math.sin(p.pitch) * 5, 0, { spread: 0.6, up: 0, color: 0xffffff, size: 0.6, life: 0.4, alpha: 0.4, grav: 0, n: 1 });
    }
  }

  camera(dt, tt) {
    const P = this.phase, p = this.pen;
    if (P === 'attract' || P === 'ready') this.view({ x: RUN_X + 4, y: 7, z: 0, yaw: Math.PI / 2 - 0.6 + Math.sin(tt * 0.2) * 0.1, pitch: 0.12, d: 46, fov: 40 }, 0);
    else if (P === 'fly' || P === 'landed') {
      const l = P === 'landed';
      this.view({ x: p.x + (l ? 2 : 10), y: Math.max(l ? 5 : 12, p.y * 0.85), z: -2, yaw: -Math.PI / 2 + (l ? 0.85 : 0.62), pitch: l ? 0.3 : 0.2, d: l ? 48 : 78, fov: 46 }, { all: 3, x: 7, y: 5 }, dt);
    } else {
      const u = clamp((this.x - RUN_X) / -RUN_X, 0, 1), h = clamp(this.t * 1.4 - 0.1, 0, 1), k = h * h * (3 - 2 * h);
      this.view({ x: this.x + 14 + k * 28, y: 7 + k * 9, z: -2 - k * 4, yaw: -Math.PI / 2 + 0.4, pitch: 0.17, d: 58 + k * 58, fov: 46 + u * 4 }, { all: 5, x: 11 }, dt);
    }
    this.ctx.R.setFocus(0.42, 0.42, 0.7);
  }
}

export default {
  id: 'javelin', name: 'Javelin', season: 'Summer', better: 'higher',
  how: [{ g: 'slidev', text: '<b>Hold</b> and slide to aim. Balloons give extra metres.' }, { g: 'release', text: '<b>Let go</b> just before the red line.' }],
  goal: 'Three throws, the longest counts',
  loading: 'Sharpening the pencils…',
  create: (ctx) => new Javelin(ctx),
};
