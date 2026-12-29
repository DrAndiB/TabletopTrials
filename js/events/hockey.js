// Ice hockey in the freezer: twenty seconds, a penguin in the goal, and one puck after the other. Flick: the puck goes where
// the flick points. A goal is 2, through the gold gate it is 3, and the gate is somewhere else every time.
import * as THREE from '../../vendor/three.bundle.js';
import { FreezerStage, GOAL, POST, SPOT, SIDE, END } from '../stages/hockey.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, ease, ORD } from '../play.js';

const TIME = 20, NEXT = 0.34;            // seconds of play; from the end of one shot to the next puck
const PAR = [18, 26, 27, 25, 26];           // the penguin gets better too
const SHOT = 150;                        // how fast the puck is
const FLICK = 58, SHORT = 20;            // so far (1/360 of the screen's short side) and it goes, or on letting go
const BLOCK = 4.5;                       // half as wide as the penguin and the puck together
// the penguin: how often a second it goes to and fro, how long until it sees the shot, how hard it can push off, its top speed
const SWAY = [0.34, 0.46, 0.56, 0.64], SEE = [0.2, 0.17, 0.15, 0.135], PUSH = [170, 270, 350, 420], TOP = [28, 42, 51, 57];
const GATE = [9, 8, 7.2, 6.6];

class Hockey extends FreezerStage {
  async build() { await super.build(); this.v3 = new THREE.Vector3(); this.a3 = new THREE.Vector3(); this.xAxis = new THREE.Vector3(1, 0, 0); this.mark = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.7, 24), new THREE.MeshBasicMaterial({ color: 0xe23b2e })); this.mark.visible = false; this.ctx.kit.group.add(this.mark); }

  reset() {
    this.setMarks(Math.round(this.at(PAR)), 3, (v) => `${Math.round(v)} points`, { step: 1, noise: 0.4 });
    this.score = 0; this.goals = 0; this.golds = 0; this.shots = 0; this.place = null; this.streak = 0; this.left = TIME; this.running = false; this.log = []; this.took = [];
    this.g = { x: 0, v: 0, ph: this.r() * 6, mood: 0, dive: 0 }; this.gateX = 0; this.gateW = this.at(GATE); this.clockT = 0; this.keyX = 0; this.mark.visible = false; this.bulge = null; this.old = null; this.swing = 9; this.kick = 0; this.hx = -5; this.flicked = false; this.early = null;
    this.fresh(true); this.cut();
  }
  // the next puck, and the gate somewhere else
  fresh(first = false) {
    const wide = clamp(this.at([0, 6, 9, 10]), 0, 10), x = first ? 0 : (this.r() * 2 - 1) * wide; this.p = { x, z: SPOT, vx: 0, vz: 0, state: 'lie', t: 0, from: x }; this.placed = 0;
    let g; do { g = (this.r() * 2 - 1) * (POST - 1 - this.gateW / 2); } while (!first && Math.abs(g - this.gateX) < 5); this.gateX = g; this.gateT = 0;
  }
  start() { this.to('play'); this.ctx.hud.num('0', `${TIME} s`); this.chase(0); }

  update(dt) {
    this.t += dt; const { hud, stick, sound, buzz } = this.ctx, evs = this.ctx.presses(); if (this.phase !== 'play' && this.phase !== 'end') return;
    this.clockT += dt; this.placed += dt; this.gateT += dt; this.swing += dt;
    if (this.running && this.phase === 'play') {
      const was = Math.ceil(this.left); this.left = Math.max(0, this.left - dt); const now = Math.ceil(this.left); if (now !== was && now <= 5 && now > 0) sound.play('click', { v: 0.8, rate: 1 + (5 - now) * 0.06 });
      if (this.left <= 0 && this.p.state !== 'fly') this.finish();
    }
    // the flick
    for (const e of evs) {
      if (e.k === 'down') { this.flicked = false; if (e.key && ['Space', 'Enter', 'ArrowUp', 'KeyW'].some((c) => stick.keys.has(c))) this.fire(this.keyX); }
      if (e.k === 'up' && !e.key && !this.flicked && -e.dy > SHORT && -e.dy > Math.abs(e.dx) * 0.3) this.flick(e.dx, e.dy);
    }
    if (stick.ptrs.size && !this.flicked && Math.hypot(stick.dx, stick.dy) > FLICK) { if (-stick.dy > Math.abs(stick.dx) * 0.3) this.flick(stick.dx, stick.dy); else stick.anchor(); }
    if (stick.keys.size) { this.keyX = clamp(this.keyX + stick.kx * 26 * dt, -POST, POST); this.mark.visible = true; }
    if (this.early && this.placed > 0.1) { const { dx, dy, t } = this.early; this.early = null; if (this.clockT - t < 0.3) this.flick(dx, dy); }      // flicked a moment too soon
    this.moveGoalie(dt); this.moveCubes(); this.movePuck(dt);
    if (this.phase === 'play') {
      hud.num(String(this.score), `${this.left < 10 ? this.left.toFixed(1) : Math.ceil(this.left)} s`);
      hud.hint(...(this.shots < 3 && this.p.state === 'lie' ? ['flick', this.golds || this.shots < 1 ? 'Flick the puck past the penguin' : 'Through the gold gate: 3 points'] : ['']));
    }
    if (this.phase === 'end' && this.t > 1.9) { buzz('tick'); this.done(this.score, `${this.goals} goals from ${this.shots} shots, ${this.golds} through the gold`); }
  }

  // ------------------------------------------------------------- aiming: from the screen to the goal line and back
  spot(x, y, z) { const R = this.ctx.R; R.camera.updateMatrixWorld(); this.v3.set(x, y, z).project(R.camera); return [(this.v3.x + 1) * 0.5 * window.innerWidth, (1 - this.v3.y) * 0.5 * window.innerHeight]; }
  aimFor(dx, dy) { const [px, py] = this.spot(this.p.x, 0.5, SPOT), [g0, gy] = this.spot(0, 0.5, GOAL), [g1] = this.spot(10, 0.5, GOAL); return ((px + (dx / Math.max(1e-3, -dy)) * (py - gy) - g0) / (g1 - g0)) * 10; }
  flickFor(x) { const [px, py] = this.spot(this.p.x, 0.5, SPOT), [gx, gy] = this.spot(x, 0.5, GOAL), l = Math.hypot(gx - px, gy - py); return [(gx - px) / l, (gy - py) / l]; }

  flick(dx, dy) { this.flicked = true; if (this.p.state !== 'lie' || this.placed < 0.1) { this.early = { dx, dy, t: this.clockT }; return; } this.fire(this.aimFor(dx, dy)); }
  fire(x) {
    const p = this.p, { sound, buzz } = this.ctx; if (this.phase !== 'play' || p.state !== 'lie' || this.placed < 0.1) return;
    if (this.running) this.took.push(this.placed); this.running = true; this.shots++; this.early = null;
    // just outside is still a goal in the easier rounds: a thumb is no ruler
    const kind = this.win(this.at([2.2, 1.5, 0.8, 0.4])), a = Math.abs(x); if (a > POST - 1.6 && a < POST - 1.6 + kind) x = Math.sign(x) * (POST - 1.9);
    x = clamp(x, -44, 44); const l = Math.hypot(x - p.x, GOAL - SPOT); Object.assign(p, { state: 'fly', t: 0, aim: x, vx: ((x - p.x) / l) * SHOT, vz: ((GOAL - SPOT) / l) * SHOT, seen: false }); this.swing = 0;
    sound.play('block', { v: 0.9, rate: 1.25 }); sound.whoosh(0.5); buzz('go');
  }

  moveGoalie(dt) {
    const g = this.g, p = this.p, reach = 9.2; let want, top, push = this.at(PUSH) * (this.ctx.easy ? 0.7 : 1);
    g.ph += dt * Math.PI * 2 * this.at(SWAY) * (1 + 0.25 * Math.sin(this.clockT * 0.9)); g.mood = damp(g.mood, 0, 1.6, dt);
    if (p.state === 'fly' && p.t > this.at(SEE)) { want = clamp(p.aim, -11, 11); top = this.at(TOP); g.dive = damp(g.dive, 1, 14, dt); } else { want = Math.sin(g.ph) * reach; top = 44; push *= 0.8; g.dive = damp(g.dive, 0, 7, dt); }
    // it slides: turning round takes a moment, and that is the chance
    const to = clamp((want - g.x) * 9, -top, top); g.v += clamp(to - g.v, -push * dt, push * dt); g.x += g.v * dt;
  }
  moveCubes() {
    const n = this.lv < 0.9 ? 0 : this.lv < 2.6 ? 1 : 2;
    this.cubes.forEach((c, k) => { c.visible = k < n; if (!c.visible) return; const w = this.clockT * (0.8 + 0.35 * k) + k * 2.2 + 1; c.position.set(Math.sin(w) * 18, 0, k ? -20 : -9); c.rotation.y = w * 0.6; });
  }

  movePuck(dt) {
    const p = this.p; p.t += dt;
    if (p.state === 'fly') {
      const z = p.z; p.x += p.vx * dt; p.z += p.vz * dt;
      for (const c of this.cubes) if (c.visible && p.z < c.position.z + 4 && p.z > c.position.z - 4 && Math.abs(p.x - c.position.x) < 4.3) { this.result('I', 'Ice!'); p.vz = Math.abs(p.vz) * 0.35; p.vx = (p.x - c.position.x) * 9; return; }
      if (z > GOAL + 2.6 && p.z <= GOAL + 2.6 && Math.abs(p.x - this.g.x) < BLOCK) { this.g.mood = 1; this.result('S', 'Saved!'); p.vz = 55; p.vx = (p.x - this.g.x) * 16; return; }
      if (z > GOAL && p.z <= GOAL) {
        const a = Math.abs(p.x);
        if (a < POST - 1.5) this.goal(); else if (a < POST + 1.9) { this.ctx.sound.play('coin', { v: 0.6, rate: 0.7 }); this.result('P', 'Post!'); p.vz = 60; p.vx = Math.sign(p.x) * (a - POST) * 30; } else this.result('W', 'Wide', true);
      }
    } else if (p.state !== 'lie') {
      const f = Math.exp(-(p.state === 'net' ? 9 : 1.8) * dt); p.vx *= f; p.vz *= f; p.x += p.vx * dt; p.z += p.vz * dt;
      if (p.state === 'net') { p.z = Math.max(p.z, GOAL - 7); p.x = clamp(p.x, -11.5, 11.5); } else { if (Math.abs(p.x) > SIDE - 3) { p.x = Math.sign(p.x) * (SIDE - 3); p.vx *= -0.5; } if (p.z < END + 4) { p.z = END + 4; p.vz *= -0.4; this.ctx.sound.play('tumble', { v: 0.4 }); } }
      if (this.phase === 'play' && p.t > NEXT) { this.old = { ...p }; if (this.left <= 0) this.finish(); else this.fresh(); }
    }
  }
  note(k) { this.log.push(`${this.p.aim.toFixed(0)}/${this.g.x.toFixed(0)}${k}`); }
  result(k, word, on = false) { const p = this.p; this.note(k); p.state = on ? 'wide' : 'off'; p.t = 0; this.miss(word, { dur: 0.55, shake: 0.2 }); if (k === 'S' || k === 'I') this.ctx.sound.play('block', { v: 0.8, rate: 0.8 }); if (k === 'S') this.particles.emit(p.x, 1.5, p.z, { n: 10, spread: 18, up: 10, color: 0xffffff, size: 0.9, life: 0.5, grav: 40 }); }
  goal() {
    const p = this.p, gold = Math.abs(p.x - this.gateX) < this.gateW / 2 + 0.4, { hud, sound } = this.ctx; p.state = 'net'; p.t = 0; this.note(gold ? 'G' : 'g');
    this.goals++; if (gold) this.golds++; this.score += gold ? 3 : 2; this.g.mood = -1; this.kick = 1; this.bulge = { x: p.x, k: 0, v: 90 };
    this.hit(gold ? 2 : 1, gold ? '+3' : '+2', { dur: 0.6, punch: 0.05 }); sound.play('soft', { v: 0.7 }); if (gold) sound.bell(0.5);
    this.particles.emit(p.x, 5, GOAL - 1, { n: gold ? 34 : 16, spread: 26, up: 18, color: gold ? 0xffc42a : 0xffffff, size: 1.1, life: 0.8, grav: 40 });
    hud.num(String(this.score), `${Math.ceil(this.left)} s`); hud.bump(); hud.combo(this.streak >= 3 ? this.streak : 0); this.chase(this.score);
  }
  finish() {
    if (this.phase !== 'play') return;
    this.to('end'); this.mark.visible = false; const { hud, sound } = this.ctx, place = this.chase(this.score); hud.hint(''); hud.combo(0); hud.num(String(this.score), ''); sound.whistle(0.6);
    hud.say(place === 0 ? 'First!' : ORD[place], place === 0 ? 'gold' : 'white', { big: true, dur: 1.3 });
    this.jot(`${this.score} points, ${this.shots} shots, ${this.goals} goals, ${this.golds} gold; aim/penguin (g goal, G gold, S saved, P post, W wide, I ice cube): ${this.log.join(' ')}; seconds to aim ${(this.took.reduce((a, b) => a + b, 0) / Math.max(1, this.took.length)).toFixed(2)}`);
  }

  // ------------------------------------------------------------- the picture
  frame(dt, real) {
    const tt = this.ctx.time(), P = this.phase, live = P === 'play' || P === 'end'; this.kick = damp(this.kick || 0, 0, 2.2, dt);
    this.excite = live ? 0.15 + 0.75 * this.kick + 0.1 * clamp(this.streak / 5, 0, 1) : 0.15; if (P === 'end') this.excite = 0.7; this.ambient(dt, tt);
    if (!live && P !== 'done') { this.g.ph += dt * 2; this.g.x = damp(this.g.x, Math.sin(this.g.ph) * 6, 6, dt); this.g.v = Math.cos(this.g.ph) * 12; }
    // the puck: a new one drops onto the ice
    const p = this.p, u = clamp(this.placed / 0.16, 0, 1), drop = p.state === 'lie' && live ? (1 - u * u) * 7 : 0; this.puck.position.set(p.x, drop, p.z); this.puck.rotation.y += dt * (p.state === 'lie' ? 0 : 16);
    if (dt > 0 && p.state === 'fly') this.particles.emit(p.x, 0.5, p.z, { n: 2, spread: 5, up: 4, color: 0xffffff, size: 0.8, life: 0.4, alpha: 0.9, grav: 15 });
    // the gate opens where the next one is
    const w = this.gateW * ease(this.gateT / 0.2); this.gate.visible = P === 'play'; this.gate.position.x = this.gateX; this.gate.scale.x = Math.max(0.01, w); this.gate.children[0].material.opacity = 0.8 + 0.2 * Math.sin(tt * 7);
    this.mark.position.set(this.keyX, 4, GOAL + 0.6);
    // the penguin leans into its slide, throws itself at the puck, hops when it has it, hangs its head when it has not
    const g = this.g, b = this.goalieBody, hop = g.mood > 0.15 ? Math.abs(Math.sin(tt * 11)) * 2.2 * g.mood : 0; this.goalie.position.set(g.x, hop, GOAL + 2.2);
    b.rotation.set(g.mood < 0 ? -g.mood * 0.32 : 0, clamp(g.v * 0.006, -0.3, 0.3), clamp(-g.v * (0.006 + 0.011 * g.dive), -0.85, 0.85)); b.position.y = -0.0 + 0.25 * Math.abs(Math.sin(tt * 6));
    this.poseShooter(dt, tt, live);
    for (const q of this.players) if (!q.me) { const s = tt + q.idle; q.fig.setPose(this.kick > 0.35 ? { ...POSES.stand(s), shL: 2.7, shR: 2.7, abL: 0.35, abR: 0.35 } : POSES.stand(s)); q.fig.setExpression(this.kick > 0.35 ? 'happy' : 'focus'); this.hold(q, q.fig.root.position.x + (q.fig.root.position.x < 0 ? 3 : -3), q.fig.root.position.z + 2.4); }
    this.camera(real, tt);
  }
  // the spoon: from the right hand down to its bowl on the ice
  hold(q, x, z, y = 0.7) { q.fig.root.updateMatrixWorld(true); const h = q.fig.arms[1].el.localToWorld(this.v3.set(0, -1.1, 0)); q.spoon.position.set(x, y, z); q.spoon.quaternion.setFromUnitVectors(this.xAxis, this.a3.set(h.x - x, Math.max(1, h.y - y), h.z - z).normalize()); }
  poseShooter(dt, tt, live) {
    const q = this.me, f = q.fig, P = this.phase, s = this.swing, k = Math.max(dt, 1e-3);
    if (P === 'end' || P === 'attract' || P === 'ready' || !live) {
      const x = P === 'end' ? this.hx ?? -5 : -5.5, z = SPOT + 1; f.root.position.set(x, 0, z); f.root.rotation.y = damp(f.root.rotation.y, 0.35, 5, k); f.setPose(P === 'end' && this.place === 0 ? POSES.cheer(tt) : POSES.stand(tt)); f.setExpression('happy'); this.hold(q, x + 3.4, z + 1.8); return;
    }
    // side-on beside the puck: back, through, and along to the next one
    const tx = (this.p.state === 'lie' ? this.p.x : this.p.from) - 5; this.hx = damp(this.hx ?? tx, tx, 13, k); f.root.position.set(this.hx, 0, SPOT + 1.6); f.root.rotation.y = Math.PI / 2 + 0.15;
    const go = clamp(s / 0.09, 0, 1), back = clamp((s - 0.3) / 0.25, 0, 1), a = s < 9 ? go * (1 - ease(back)) : 0, ready = { ...REST, lean: 0.42, head: -0.25, twist: -0.35, shL: 0.75, shR: 0.75, abL: -0.05, abR: 0.1, elL: 0.35, elR: 0.45, hipL: 0.55, hipR: 0.45, kneeL: 0.75, kneeR: 0.75, spL: 0.18, spR: 0.18 };
    f.setPose(blendPose(ready, { ...ready, lean: 0.3, twist: 0.75, shL: 1.25, shR: 1.3, elL: 0.15, elR: 0.15, hipL: 0.75, kneeL: 0.8, hipR: 0.05, kneeR: 0.35 }, a)); f.setExpression(this.kick > 0.4 ? 'happy' : 'focus');
    this.hold(q, this.hx + 4.7 - 0.7 * a, SPOT + 2.6 - 7 * a, 0.7 + 2.6 * a * a);
  }

  camera(dt, tt) {
    const P = this.phase, wide = this.ctx.R.camera.aspect > 1.2;
    if (P === 'attract' || P === 'ready') { this.view({ x: 1, y: 6, z: -8, yaw: -0.24 + Math.sin(tt * 0.2) * 0.1, pitch: 0.17, d: 66, fov: 40 }, 0); return; }
    if (P === 'end') this.view({ x: (this.hx ?? 0) * 0.6, y: 6, z: SPOT - 4, yaw: 0.35, pitch: 0.2, w: 32, fov: 40 }, 2.6, dt);
    else this.view({ x: 0, y: 2, z: wide ? -5 : -13, yaw: 0, pitch: wide ? 0.44 : 0.5, w: wide ? 41 : 39, fov: 40 }, 5, dt);
    this.ctx.hud.sayAt(wide && P === 'play' ? 0.5 : null); this.ctx.R.setFocus(0.5, 0.45, 0.8);
  }
}

export default {
  id: 'hockey', name: 'Ice hockey', season: 'Winter', better: 'higher',
  how: [{ g: 'flick', text: '<b>Flick</b> the puck past the penguin: 2 points. Through the <b>gold gate</b>: 3.' }],
  goal: 'Score as often as you can in 20 seconds',
  models: ['frost', 'kitchen'],
  loading: 'Opening the freezer…',
  create: (ctx) => new Hockey(ctx),
};
