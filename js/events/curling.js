// Curling: everybody else has thrown already, and their caps lie on the target. Five caps to do better: pull back
// and let go like a catapult, then rub the table to carry the cap further, on the left or the right to bend it.
// Every cap on the target counts, so knocking a rival's away is worth as much as a good throw.
import * as THREE from '../../vendor/three.bundle.js';
import { TableStage, R, TEE, BACK, SIDE, RINGS, REL_X } from '../stages/curling.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, lerp } from '../play.js';

const CAPS = 5;
const DECEL = 24, SWEEP = 0.3, BEND = 9;            // friction, how much of it sweeping takes away, how far rubbing at the side bends
const PULL = [28, 190], REACH = [84, 170];          // the finger's way back, and how far down the table that goes
const BOUNCE = 0.92;
// the rivals' caps at the start, best rival first: the ring each lies in
const LAID = [
  [[5, 1], [3, 1], [1, 1]],
  [[5, 3, 1], [3, 3], [3, 1]],
  [[5, 3, 1], [3, 3, 1], [3, 3]],
  [[5, 3, 3], [3, 3, 3], [5, 1, 1]],
  [[5, 3, 3, 1], [3, 3, 3], [5, 3, 1]],
];
const BAND = { 5: [0, 1.6], 3: [4, 5.7], 1: [8, 10] };
const speedFor = (x) => Math.sqrt(2 * DECEL * Math.max(1, x - REL_X));
const pointsAt = (s) => { const d = Math.hypot(s.x - TEE, s.z); for (const [r, p] of RINGS) if (d < r + 0.3) return p; return 0; };

class Curling extends TableStage {
  async build() {
    await super.build();
    this.caps = []; this.m4 = new THREE.Matrix4(); this.v3 = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.sweepA = 0; this.power = 0; this.aim = 0;
    this.lay(LAID[0]);
  }
  addCap(p, x, z) {
    const mesh = this.capMesh(p);
    mesh.position.set(x, 0, z);
    const s = { p, mesh, x, z, vx: 0, vz: 0, spin: this.r() * 6, w: 0, live: true, gone: null, pts: 0, thrown: false };
    this.caps.push(s);
    return s;
  }
  // the rivals' caps on the target, none touching another
  lay(rings) {
    for (const s of this.caps) s.mesh.removeFromParent();
    this.caps = [];
    const order = this.players.filter((p) => !p.me).sort((a, b) => (b.c.skill ?? 0) - (a.c.skill ?? 0));
    order.forEach((p, k) => {
      if (p.c.mark != null) return;                                   // somebody in the family: their score stands as it is
      for (const ring of rings[k] || []) {
        for (let t = 0; t < 60; t++) {
          const a = this.r() * Math.PI * 2, [r0, r1] = BAND[ring], r = lerp(r0, r1, this.r()), x = TEE + Math.cos(a) * r, z = Math.sin(a) * r;
          if (t < 59 && this.caps.some((s) => Math.hypot(s.x - x, s.z - z) < R * 2.3)) continue;
          this.addCap(p, x, z); break;
        }
      }
    });
  }

  reset() {
    this.fmt = (v) => `${v} point${v === 1 ? '' : 's'}`;
    this.lay(LAID[clamp(Math.round(this.lv), 0, LAID.length - 1)]);
    this.n = 0; this.place = null; this.streak = 0; this.score = 0; this.cur = null; this.knocked = 0;
    // the caps still to come, in a row beside the thrower
    this.rack = Array.from({ length: CAPS }, (_, k) => { const s = this.addCap(this.me, REL_X - 4 + k * 4.2, 10.5); s.live = false; s.rack = true; return s; });
    this.count(); this.cut();
  }
  start() { this.chase(0); this.go(); }
  go() {
    const { hud } = this.ctx;
    const s = this.cur = this.rack[this.n];
    s.rack = false; s.held = true; s.x = REL_X; s.z = 0;
    this.pull = 0; this.on = false; this.aim = 0; this.sweepA = 0; this.rub = 0; this.ready = false;
    this.to('aim');
    hud.num(`${this.score}`, 'points');
    this.showTries();
    if (this.n < 3) hud.hint('pull', 'Pull back and let go'); else hud.hint('');
  }
  showTries() { this.ctx.hud.tries(Array.from({ length: CAPS }, (_, k) => ({ s: k < this.n ? 'done' : k === this.n ? 'now' : '' }))); }

  // everybody's points as the caps lie now
  count() {
    for (const p of this.players) p.pts = 0;
    for (const s of this.caps) { s.pts = s.live ? pointsAt(s) : 0; s.p.pts += s.pts; }
    for (const p of this.players) if (!p.me) p.c.value = p.c.mark ?? p.pts;
    this.score = this.me.pts;
  }

  update(dt) {
    this.t += dt;
    const { stick, sound } = this.ctx, evs = this.ctx.presses(), s = this.cur;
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
    } else if (this.phase === 'slide') {
      this.sweeping(dt);
      this.physics(dt);
      if (!this.caps.some((c) => c.live && (c.vx || c.vz))) this.settle();
    } else if (this.phase === 'settled') {
      const tap = evs.some((e) => e.k === 'down');
      if (this.t > 1.25 || (tap && this.t > 0.45)) {
        this.n++;
        if (this.n < CAPS) this.go();
        else this.done(this.score, this.knocked ? `${this.knocked} rival cap${this.knocked > 1 ? 's' : ''} knocked off the target` : 'All five caps thrown');
      }
    }
  }
  throw() {
    const s = this.cur, { hud, sound, buzz } = this.ctx, wob = this.ctx.easy ? 0 : Math.max(0, this.at([0, 0.006, 0.012, 0.016]));
    const v = speedFor(lerp(REACH[0], REACH[1], this.pull)) * (1 + (this.r() - 0.5) * 2 * wob), a = (this.aim * Math.PI) / 180;
    Object.assign(s, { held: false, live: true, thrown: true, x: REL_X, z: 0, vx: Math.cos(a) * v, vz: Math.sin(a) * v, w: 2.5 + this.r() * 2 });
    this.hits = 0; this.swept = 0; this.sweepA = 0; this.side = 0; this.lx = null;
    this.to('slide'); sound.whoosh(0.8); buzz('go');
    this.before = new Map(this.caps.map((c) => [c, c.live ? pointsAt(c) : 0]));
    if (this.n < 3) hud.hint('rub', 'Rub to carry it further, left or right to bend it'); else hud.hint('');
  }
  // rubbing: how fast the finger moves is how hard they sweep, which half of the glass it is on is where the cap bends
  sweeping(dt) {
    const { stick } = this.ctx, p = stick.main != null ? stick.ptrs.get(stick.main) : null;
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
    this.ctx.sound.setLoop('hiss', moving ? 0.05 + this.sweepA * 0.28 : 0, 1800 + 900 * this.sweepA);
    if (s.live && moving) this.ctx.sound.setLoop('hiss', clamp(Math.hypot(s.vx, s.vz) / 130, 0.05, 0.4)); this.ctx.sound.setLoop('brush', this.sweepA);
  }
  slow(s, dt, e, side) {
    const v = Math.hypot(s.vx, s.vz), nv = v - DECEL * (1 - SWEEP * e) * dt;
    if (nv <= 0.3) { s.vx = s.vz = 0; return; }
    const ux = s.vx / v, uz = s.vz / v; s.vx = ux * nv; s.vz = uz * nv;
    if (side) s.vz += side * e * BEND * dt;
  }
  physics(dt) {
    const { sound, buzz } = this.ctx, live = this.caps.filter((c) => c.live);
    for (const s of live) {
      if (!s.vx && !s.vz) continue;
      const mine = s === this.cur && !this.hits;
      this.slow(s, dt, mine ? this.sweepA : 0, mine ? this.side : 0);
      s.x += s.vx * dt; s.z += s.vz * dt; s.spin += s.w * dt; s.w *= Math.exp(-0.6 * dt);
      if (Math.abs(s.z) > SIDE + 0.6 || s.x > BACK + 1.5) { s.live = false; s.gone = 0; sound.play('cap', { rate: 0.8, v: 0.8 }) || sound.pop(); if (!s.p.me) this.knock(s); }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-3;
      if (d >= R * 2.1) continue;
      const nx = dx / d, nz = dz / d, rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, over = (R * 2.1 - d) / 2;
      a.x -= nx * over; a.z -= nz * over; b.x += nx * over; b.z += nz * over;
      if (rv <= 0) continue;
      const k = (rv * (1 + BOUNCE)) / 2;
      a.vx -= k * nx; a.vz -= k * nz; b.vx += k * nx; b.vz += k * nz; a.w = -a.w + rv * 0.05; b.w += rv * 0.08;
      sound.clack((a.z + b.z) / 60, 'cap', clamp(0.35 + rv / 30, 0, 1.3)); if (rv > 25) sound.thump(0.4);
      buzz(rv > 14 ? 'good' : 'tick'); this.shake(clamp(rv / 40, 0.1, 0.8));
      if (!this.hits && rv > 10) this.ctx.slow(0.45, 0.35);
      this.hits++;
      this.particles.emit((a.x + b.x) / 2, 0.8, (a.z + b.z) / 2, { n: Math.round(clamp(rv / 4, 2, 10)), spread: 9, up: 5, color: 0xfff0b8, size: 0.6, life: 0.4, grav: 20 });
    }
  }
  knock(s) { const lost = this.before?.get(s); if (lost) { this.knocked++; this.before.set(s, 0); this.ctx.hud.say(`${s.p.c.name} −${lost}`, 'green', { dur: 0.7 }); } }

  settle() {
    const { hud, sound } = this.ctx, was = this.score, s = this.cur;
    // too short to count: it goes, so it is not in the way for good
    if (s.live && s.x < TEE - 34) { s.live = false; s.gone = 0; }
    for (const c of this.caps) if (!c.p.me && c.live && this.before.get(c) && !pointsAt(c)) this.knock(c);
    this.count();
    this.to('settled'); sound.setLoop('hiss', 0); sound.setLoop('brush', 0); hud.hint('');
    const gain = this.score - was, old = this.place, place = this.chase(this.score);
    hud.num(`${this.score}`, 'points'); if (gain > 0) hud.bump();
    const own = s.pts;
    this.jot(`cap: pull ${Math.round(this.pull * 100)}%, aim ${this.aim.toFixed(1)}, swept ${this.swept.toFixed(1)} s, ${s.live ? `stopped ${(s.x - TEE).toFixed(0)} along, ${s.z.toFixed(0)} across` : 'gone'}, ${own} points, ${gain >= 0 ? '+' : ''}${gain}, ${this.hits} knocks`);
    if (place === 0 && old !== 0) hud.say('In the lead!', 'gold', { big: true, dur: 1 });
    else if (own === 5) this.hit(2, 'Bullseye!', { big: true, dur: 0.9 });
    else if (own) this.hit(1, `+${gain > 0 ? gain : own}`, { dur: 0.8 });
    else if (this.knocked && gain >= 0 && this.hits) this.hit(1, null); else { hud.say(s.x < TEE ? 'Too short' : 'Too far', 'white', { dur: 0.8 }); sound.miss(); }
    if (own === 5) sound.coin(4);
    this.particles.emit(s.x, 1, s.z, { n: own ? 6 + own * 3 : 0, spread: 8, up: 10, color: own === 5 ? 0xffd34d : 0xffffff, size: 0.8, life: 0.6, grav: 22 });
  }

  // where the cap would come to rest, left alone (or swept as now)
  stopAt(s, e = 0, side = 0) {
    const q = { x: s.x, z: s.z, vx: s.vx, vz: s.vz };
    for (let k = 0; k < 400 && (q.vx || q.vz); k++) { this.slow(q, 1 / 60, e, side); q.x += q.vx / 60; q.z += q.vz / 60; }
    return q;
  }

  frame(dt, real) {
    const { hud } = this.ctx, tt = this.ctx.time(), P = this.phase, s = this.cur;
    this.excite = P === 'slide' ? 0.55 : P === 'settled' ? 0.7 : 0.15;
    this.ambient(dt, tt);
    for (const c of this.caps) {
      if (c.gone != null) c.gone = Math.min(1, c.gone + dt * 2.2);
      const g = c.gone || 0;
      c.mesh.position.set(c.x + (g ? Math.sign(c.vx) * g * 2 : 0), g ? -g * 1.4 : 0, c.z); c.mesh.rotation.set(g * 1.4, c.spin, 0); c.mesh.visible = g < 1 && !this.podiumUp;
      if (g) c.mesh.scale.setScalar(1 - g * 0.6);
    }
    // the aim: dots to where it would stop, fewer of them in the higher rounds
    const aiming = P === 'aim' && this.on && this.ready && this.pull > 0.01;
    this.dots.visible = aiming; this.stopRing.visible = false;
    if (aiming) {
      const a = (this.aim * Math.PI) / 180, L = lerp(REACH[0], REACH[1], this.pull) - REL_X, part = this.ctx.easy ? 1 : Math.min(1, this.at([1, 0.85, 0.6, 0.45])), n = Math.floor((L * part) / 3.2);
      for (let i = 0; i < 60; i++) { const d = 3 + ((i + ((tt * 3) % 1)) * 3.2), k = i < n - 1 ? 1 : 0; this.m4.makeScale(k, k, k); this.m4.setPosition(REL_X + Math.cos(a) * d, 0, Math.sin(a) * d); this.dots.setMatrixAt(i, this.m4); }
      this.dots.instanceMatrix.needsUpdate = true;
      if (part === 1) { this.stopRing.visible = true; this.stopRing.position.x = REL_X + Math.cos(a) * L; this.stopRing.position.z = Math.sin(a) * L; }
    } else if (P === 'slide' && !this.hits && s.live) {
      const q = this.stopAt(s);
      this.stopRing.visible = q.x < BACK + 6; this.stopRing.position.x = q.x; this.stopRing.position.z = q.z;
    }
    this.stopRing.material.color.set(this.sweepA > 0.3 ? 0xffc93c : 0xffffff); this.stopRing.scale.setScalar(1 + 0.08 * Math.sin(tt * 8));
    // what every cap is worth
    this.caps.forEach((c, i) => { const on = P === 'settled' && this.t < 1.2 && c.pts > 0; hud.tag(`c${i}`, on ? `+${c.pts}` : null, c.x, 1.4, c.z, c.p.me ? 'mine' : ''); });
    this.poseAll(tt, dt);
    hud.rush(P === 'slide' && !this.hits ? this.sweepA * 0.3 : 0);
    this.camera(real, tt);
  }

  brush(q, sweep = null) {
    q.fig.root.updateMatrixWorld(true);
    const h = q.fig.arms[1].el.localToWorld(this.v3.set(0, -1.1, 0));
    q.brush.position.copy(h);
    if (sweep) q.brush.quaternion.setFromUnitVectors(this.up, sweep.clone().sub(h).normalize()); else q.brush.rotation.set(0, 0, 0.15);
  }
  poseAll(tt, dt) {
    const P = this.phase, s = this.cur, me = this.me;
    for (const q of this.players) {
      q.fig.ground = true;
      if (q.me && P !== 'attract' && P !== 'ready') continue;
      const w = tt + q.idle, k = Math.floor(w / 3) % 3;
      q.fig.root.position.set(q.me ? REL_X - 6 : q.home.x, 0, q.me ? 0 : q.home.z); q.fig.root.rotation.y = q.me ? -Math.PI / 2 + 0.5 : 0.5;
      q.fig.setExpression('happy');
      q.fig.setPose(k === 1 ? POSES.wave(w) : P === 'settled' && k === 2 ? POSES.cheer(w) : POSES.stand(w));
      this.brush(q);
    }
    if (P === 'attract' || P === 'ready' || !s) return;
    const fig = me.fig, root = fig.root;
    if (P === 'aim') {
      root.position.set(s.x - 6.2, 0, 0.6); root.rotation.y = Math.PI / 2 - (this.aim * Math.PI) / 180;
      const k = this.pull;
      fig.setExpression('focus');
      fig.setPose({ ...REST, y: -1.6 - k * 0.3, lean: 0.75 + k * 0.1, hipL: 1.2, kneeL: 1.9, hipR: 0.1, kneeR: 1.6, spR: 0.1, shR: 1.15 - k * 0.35, elR: 0.2, shL: 0.2, abL: 0.5, head: -0.25 });
      this.brush(me); me.brush.position.set(s.x - 5, 0.3, 4.4); me.brush.rotation.set(0, 0.2, -Math.PI / 2);
      return;
    }
    // alongside the cap, scrubbing just in front of it
    const slide = P === 'slide', sx = Math.min(s.x, BACK), wait = !slide || sx > TEE - 17, tx = wait ? TEE - 16 : sx + 2, tz = s.z + 4.4, c = root.position;
    const nx = damp(c.x, tx, wait ? 6 : 12, dt), nz = damp(c.z, clamp(tz, -11, 12), 8, dt), sp = Math.hypot(nx - c.x, nz - c.z) / Math.max(dt, 1e-3);
    root.position.set(nx, 0, nz);
    root.rotation.y = damp(root.rotation.y, slide ? Math.PI * 0.85 : Math.PI * 0.75, 7, dt);
    this.walk = ((this.walk || 0) + clamp(sp / 14, 0.3, 2.6) * dt) % 1;
    const e = this.sweepA, sw = Math.sin(tt * 26), walk = POSES.walk(this.walk);
    if (slide && !this.hits) {
      fig.setExpression('focus');
      fig.setPose(blendPose(walk, { ...walk, y: -0.5, lean: 0.75, twist: sw * 0.35 * e, head: -0.2, hipL: walk.hipL * 0.6 + 0.35, hipR: walk.hipR * 0.6 + 0.35, kneeL: 0.6, kneeR: 0.6, shL: 1.1, shR: 1.0, elL: 0.5, elR: 0.3, abL: 0.15, abR: 0.1 }, 0.5 + 0.5 * e));
      this.floor ??= new THREE.Vector3(); this.floor.set(sx + 2.6 + sw * 1.4 * e, 0.3, s.z + this.side * 1.2);
      this.brush(me, this.floor);
      if (dt > 0 && e > 0.3) this.particles.emit(this.floor.x, 0.3, this.floor.z, { vx: 0, spread: 3, up: 1.5, color: 0xffffff, size: 0.5, life: 0.35, alpha: 0.6, grav: 3, n: 1 });
    } else {
      const w = tt + 1; fig.setExpression(s.pts || this.hits ? 'wow' : 'sad');
      fig.setPose(blendPose(walk, P === 'settled' && s.pts >= 3 ? POSES.cheer(w) : POSES.stand(w), clamp(1 - sp / 10, 0, 1)));
      this.brush(me);
    }
  }

  camera(dt, tt) {
    const P = this.phase, s = this.cur;
    if (P === 'attract' || P === 'ready') { this.view({ x: REL_X + 6, y: 4, z: -9, yaw: -0.75 + Math.sin(tt * 0.2) * 0.12, pitch: 0.16, d: 62, fov: 40 }, 0); this.ctx.R.setFocus(0.42, 0.42, 0.7); return; }
    if (P === 'aim') this.view({ x: 72, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0.56, d: 118, fov: 50 }, { all: 4.5 }, dt);
    else if (P === 'slide') {
      // along with the cap, tipping over to look down on the target
      const k = clamp((s.x - 60) / 60, 0, 1), e = k * k * (3 - 2 * k), x = s.live ? s.x : TEE;
      this.view({ x: lerp(Math.min(x + 36, TEE - 6), TEE + 1, e), y: 0, z: s.live ? s.z * 0.3 * (1 - e) : 0, yaw: -Math.PI / 2, pitch: lerp(0.5, 0.92, e), d: lerp(104, 72, e), fov: 42 }, { all: 5, x: 7 }, dt);
    } else this.view({ x: TEE + 1, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0.95, d: 68, fov: 42 }, { all: 4 }, dt);
    this.ctx.R.setFocus(0.45, 0.6, 0.9);
  }
}

export default {
  id: 'curling', name: 'Curling', season: 'Winter', better: 'higher',
  how: [{ g: 'pull', text: '<b>Pull back</b> and let go. Knock the others’ caps away!' }, { g: 'rub', text: '<b>Rub</b> to carry the cap further, on one side to bend it.' }],
  goal: 'Five caps, every one on the target counts',
  models: ['kitchen', 'home', 'garage'],
  loading: 'Polishing the kitchen table…',
  create: (ctx) => new Curling(ctx),
};
