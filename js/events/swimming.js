// Swimming, dolphin style: two lengths of the tub. Hold and you dive, let go and you shoot up and leap. Curtain
// rings hang on the best line, one under the water, one above it. Every ring is a push, and so is pressing right
// as you touch the water again. While you hold, a dotted line shows where letting go now would take you.
import * as THREE from '../../vendor/three.bundle.js';
import { TubStage, STREAM, SET, L, WY, RIM, FLOOR } from '../stages/swimming.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { Pacer, ORD, clamp, damp, lerp } from '../play.js';

const X0 = -1, WALL = L - 5.5, HOME = 5.5;             // the blocks, the far wall, the finish (middle of the body)
const LEN1 = WALL - X0, D = LEN1 + (WALL - HOME);      // the whole way
const PAR = [19.8, 19.2, 18.6, 17.5, 16];
const CRUISE = 10, VMAX = 26;
const UP = 72, DOWN = -100, GRAV = -92, DEEP = -(WY - FLOOR) + 4.2;
const RING_R = 4.6, SLACK = [5.4, 4.8, 4.5, 4.1];      // a ring, and how far off its middle still counts
const DEPTH = [-13.5, -15.5, -17, DEEP];                // how deep a dive goes at most: holding too long costs less at first
const LEAD = [0.12, 0.12, 0.1, 0.05];                  // the line is for letting go in a moment: seeing it turn gold takes time
const DOTS = 22;                                       // the dotted line
const RINGS = 14;
const ENTRY = [0.24, 0.2, 0.18, 0.15];                 // press this close to touching the water: a clean entry
const KICK = [0.4, 0.3, 0.22, 0.22];                   // press this long before the wall, or any time while turning
const y0 = WY - 0.4;                                   // the surface, for the middle of a body

// one step of a dolphin: s.y above or below the surface, s.vy; hold = finger down
export function dolphin(s, hold, dt, deep = DEEP) {
  if (s.y > 0) s.vy += GRAV * (hold ? 1.25 : 1) * dt;
  else { s.vy += (hold ? DOWN : UP) * dt; s.vy *= Math.exp(-1.35 * dt); }
  s.y += s.vy * dt;
  if (s.y < deep) { s.y = deep; s.vy = Math.max(0, s.vy); }
  // no higher than the bunting
  if (s.vy > 36) s.vy = 36;
}
const toX = (d) => (d < LEN1 ? X0 + d : WALL - (d - LEN1));

class Swimming extends TubStage {
  async build() {
    await super.build();
    const { kit: K } = this.ctx;
    const geo = new THREE.TorusGeometry(RING_R, 0.42, 10, 36).rotateY(Math.PI / 2);
    this.ringMesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.25, emissive: 0x553300, emissiveIntensity: 0.5 }), RINGS);
    this.ringMesh.castShadow = true; this.ringMesh.frustumCulled = false; this.ringMesh.count = 0;
    for (let i = 0; i < RINGS; i++) this.ringMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    K.group.add(this.ringMesh);
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.8, 12, 9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), DOTS);
    this.dots.renderOrder = 9;
    this.dots.frustumCulled = false; this.dots.visible = false; K.group.add(this.dots);
    this.rings = [];
    this.m4b = new THREE.Matrix4(); this.col = new THREE.Color(); this.qI = new THREE.Quaternion(); this.a3 = new THREE.Vector3(); this.b3 = new THREE.Vector3();
  }

  reset() {
    this.entryW = this.win(this.at(ENTRY)); this.slack = this.win(this.at(SLACK)); this.deep = Math.max(DEEP, this.at(DEPTH));
    this.setMarks(this.at(PAR), 0.55, (v) => `${v.toFixed(2)} s`, { better: 'lower' });
    Object.assign(this, { streak: 0, bestStreak: 0, early: false, nFin: 0, place: null, lastPlace: null });
    for (const s of this.swimmers) {
      Object.assign(s, { d: 0, y: RIM + 2.2 + 3.7 - y0, vy: 0, v: 0, off: false, turn: 0, wet: false, finished: false, time: null, place: null, trail: 0 });
      if (!s.me) s.pace = new Pacer(D, s.c.value, { seed: s.c.seed + s.i, tau: 0.25, delay: 0.25 + this.r() * 0.15, wobble: 0.02 });
    }
    // the rings: under, over, under, over. The higher the round, the more they wander.
    const r = this.r, wild = clamp(0.25 + this.lv * 0.3, 0.2, 1.3);
    this.rings = [];
    for (const [from, to] of [[27, LEN1 - 9], [LEN1 + 15, D - 8]]) {
      for (let d = from, up = false; d < to; up = !up) {
        this.rings.push({ d, y: up ? 4.6 + r() * 1.2 * wild : -8.5 - r() * 4.5 * wild, up, s: 0, pop: 0 });
        d += (up ? 16 : 18.5) + r() * 3 * wild;
      }
    }
    this.rings.length = Math.min(this.rings.length, RINGS);
    this.got = 0; this.clean = 0; this.splats = 0; this.offs = []; this.next = 0; this.pressT = -9; this.enterT = -9; this.turned = false;
    this.cut();
  }
  start() { this.beginCount(); }

  update(dt) {
    this.t += dt;
    const evs = this.ctx.presses(), now = this.ctx.time(), s = this.me;
    if (this.phase === 'count') {
      const go = this.countdown(evs);
      if (this.gone != null) this.moveRivals(now - this.gone);
      if (go) { this.to('race'); this.startT = this.gone; s.off = true; s.v = 15 + go.q * 2; s.vy = 15; this.ctx.hud.hint('release', 'Hold to dive, let go when the dots turn gold'); this.ctx.sound.whoosh(0.8); }
      return;
    }
    if (this.phase === 'race') { this.moveRivals(now - this.startT); this.race(dt, now, evs); return; }
    if (this.phase === 'over' || this.phase === 'done') {
      this.moveRivals(now - this.startT);
      if (this.phase === 'over' && this.t > 1.6) this.jot(`rings ${this.got} of ${this.rings.length}, off the middle by ${this.offs.join(' ')}; entries ${this.clean} clean, ${this.splats} flat; wall kick ${s.kicked ? 'yes' : 'no'}`);
      if (this.phase === 'over' && this.t > 1.6) this.done(s.time, `${this.got} of ${this.rings.length} rings, ${this.clean} clean ${this.clean === 1 ? 'entry' : 'entries'}`);
    }
  }

  race(dt, now, evs) {
    const s = this.me, { stick, sound, hud } = this.ctx;
    for (const e of evs) if (e.k === 'down') { this.pressT = e.t; if (now - this.enterT < this.entryW && !s.judged) this.entry(s, Math.abs(e.t - this.enterT)); }
    const hold = stick.down;
    if (s.turn > 0) {
      // the tumble turn: a press as the feet touch the wall kicks off hard
      s.turn -= dt; s.y = damp(s.y, -7, 9, dt); s.vy = 0;
      if (!s.kicked && this.pressT > this.wallT - this.win(this.at(KICK))) { s.kicked = true; this.hit(2, 'Big kick-off!', { dur: 0.8 }); }
      if (s.turn <= 0) { s.v = s.kicked ? 23 : hold ? 18 : 15; s.d = LEN1 + 0.01; this.turned = true; this.bubbles(s, 10); sound.play('bubbles') || sound.whoosh(0.6); }
      return;
    }
    const wasUp = s.y > 0;
    dolphin(s, hold, dt, this.deep);
    if (wasUp && s.y <= 0) {
      this.enterT = now; s.judged = false; sound.splash(0.8); this.splash(toX(s.d), s.z, 16);
      const dtp = now - this.pressT;
      if (hold && dtp < this.entryW) this.entry(s, dtp);
    } else if (!wasUp && s.y > 0) { sound.splash(0.35); this.splash(toX(s.d), s.z, 9); s.judged = true; }
    if (!s.judged && now - this.enterT > this.entryW) { s.judged = true; if (!hold) { this.splats++; s.v *= this.at([0.95, 0.94, 0.93, 0.9]); this.streak = 0; hud.combo(0); sound.splash(1); hud.say('Splash!', 'white', { dur: 0.6 }); } }
    // the water slows you down to a paddle; the air does not
    s.v = damp(s.v, CRUISE, s.y > 0 ? 0.08 : s.v > CRUISE ? 0.48 : 1.2, dt);
    const d0 = s.d;
    s.d += s.v * dt;
    // a ring?
    const ring = this.rings[this.next];
    if (ring && s.d >= ring.d) {
      const off = Math.abs(s.y - ring.y); this.offs.push((s.y - ring.y).toFixed(1));
      if (off < this.slack && d0 < ring.d + 1) {
        ring.s = 1; ring.pop = 1; this.got++;
        s.v = Math.min(VMAX, s.v + (off < 1.7 ? 3.7 : 2.6));
        this.hit(off < 1.7 ? 2 : 1, off < 1.7 && this.streak % 3 === 1 ? ['Splendid!', 'Dead centre!', 'Lovely!'][this.next % 3] : null, { dur: 0.6 });
        if (this.streak > 1) hud.combo(this.streak);
        sound.coin(Math.min(8, this.streak));
        this.particles.emit(toX(ring.d), y0 + ring.y, s.z, { n: 10, spread: 9, up: 4, color: 0xffd34d, size: 0.8, life: 0.5, grav: 10 });
      } else { ring.s = -1; this.streak = 0; hud.combo(0); sound.blipAt(260, 0.05); }
      this.next++;
      if (this.next === 4) hud.hint('tap', 'Press just as you touch the water');
      if (this.next === 7) hud.hint('');
    }
    if (d0 < LEN1 - 14 && s.d >= LEN1 - 14 && !this.turned) hud.hint('tap', 'Press at the wall');
    if (!this.turned && s.d >= LEN1) { s.d = LEN1; s.turn = 0.42; s.kicked = false; this.wallT = now; hud.hint(''); this.bubbles(s, 6); }
    if (s.d >= D) {
      s.d = D; s.finished = true; s.time = now - this.startT; s.place = this.nFin++;
      this.to('over'); hud.hint(''); hud.combo(0);
      hud.say(s.place === 0 ? 'First!' : ORD[s.place], s.place === 0 ? 'gold' : 'white', { big: true, dur: 1.3, sub: `${s.time.toFixed(2)} s` });
      sound.climb(s.place); this.ctx.buzz('good'); this.ctx.slow(0.35, 0.5); this.splash(toX(D), s.z, 20);
    }
    if (hold && s.y < 0) { s.trail += dt; if (s.trail > 0.07) { s.trail = 0; this.bubbles(s, 1); } }
  }
  entry(s, off) {
    s.judged = true;
    const q = off < Math.min(this.entryW * 0.5, this.win(0.09)) ? 2 : 1;
    s.v = Math.min(VMAX, s.v + (q === 2 ? 3.2 : 1.7)); this.clean++;
    this.hit(q, q === 2 ? 'Clean!' : 'Smooth', { dur: 0.55 });
  }
  // where letting go in a moment would take you: up to the next leap and back to the water; gold when it goes through a ring.
  // Shorter in the higher rounds.
  aimLine() {
    const s = this.me, on = this.phase === 'race' && this.ctx.stick.down && s.y < 0 && !(s.turn > 0);
    this.dots.visible = on; let hits = 0, misses = 0;
    if (!on) return;
    const q = { y: s.y, vy: s.vy }, end = this.turned ? D : LEN1, dt = 1 / 60, part = this.ctx.easy ? 1 : clamp(this.at([1, 0.9, 0.75, 0.5]), 0, 1), lead = Math.max(0, this.at(LEAD));
    const path = []; let d = s.d, v = s.v, up = false, k = this.next;
    for (let i = 0; i < 130 && d < end; i++) {
      dolphin(q, i * dt < lead, dt, this.deep); v = damp(v, CRUISE, q.y > 0 ? 0.08 : v > CRUISE ? 0.48 : 1.2, dt); d += v * dt;
      const r = this.rings[k]; if (r && d >= r.d) { if (Math.abs(q.y - r.y) > this.slack * 0.85) misses++; else if (r.up) hits++; k++; }
      if (q.y > 0) up = true; else if (up) break;
      path.push([d, q.y]);
    }
    const n = path.length * part;
    for (let i = 0; i < DOTS; i++) {
      const p = path[Math.floor(((i + 0.6) / DOTS) * n)], z = p ? 1 - 0.45 * (i / DOTS) : 0;
      this.a3.set(p ? toX(p[0]) : 0, p ? y0 + p[1] : 0, s.z); this.b3.set(z, z, z); this.m4b.compose(this.a3, this.qI, this.b3); this.dots.setMatrixAt(i, this.m4b);
    }
    this.aimed = hits > 0 && !misses;
    this.dots.instanceMatrix.needsUpdate = true; this.dots.material.color.set(this.aimed ? 0xffb300 : 0x1d4f9e);
  }
  bubbles(s, n) {
    const x = toX(s.d);
    this.particles.emit(x - (s.d < LEN1 ? 3 : -3), y0 + s.y, s.z, { n, spread: 3, up: 5, color: 0xffffff, size: 0.7, life: 0.5, alpha: 0.6, grav: -4 });
  }
  moveRivals(t) {
    for (const s of this.swimmers) {
      if (s.me || s.finished) continue;
      s.off = t > 0.2;
      s.d = s.pace.at(t); s.v = s.pace.speed(t);
      const up = s.y > 0;
      // in and out like dolphins too, under water around the turn
      const w = Math.sin((s.d + s.i * 9) * 0.19) * 7 - 2.2, edge = clamp(Math.min(Math.abs(s.d - LEN1) / 12, (D - s.d) / 10), 0, 1);
      const y = s.d < 14 ? lerp(RIM + 6 - y0, -4, clamp(s.d / 12, 0, 1)) + 4 * Math.sin(clamp(s.d / 12, 0, 1) * Math.PI) : lerp(-5, w, edge * clamp((s.d - 14) / 8, 0, 1));
      s.vy = (y - s.y) * 60; s.y = y;
      if (up !== s.y > 0) this.splash(toX(s.d), s.z, 5);
      if (t >= s.c.value) { s.finished = true; s.time = s.c.value; s.place = this.nFin++; s.d = D; }
    }
  }
  order() { return [...this.swimmers].sort((a, b) => (a.finished && b.finished ? a.time - b.time : (b.finished - a.finished) || b.d - a.d)); }

  frame(dt, real) {
    const { hud } = this.ctx, tt = this.ctx.time(), P = this.phase;
    this.ambient(dt, tt);
    for (const s of this.swimmers) this.pose(s, tt, dt);
    this.rings.forEach((r, i) => {
      r.pop = Math.max(0, r.pop - dt * 3);
      const gone = (r.s === 1 && r.pop <= 0) || (r.d < LEN1) === this.turned, k = gone ? 0 : (r.s === -1 ? 0.8 : 1) * (1 + r.pop * 0.5) * (i === this.next ? 1 + 0.05 * Math.sin(tt * 9) : 1);
      this.m4b.compose(this.a3.set(toX(r.d), y0 + r.y, this.me.z), this.qI, this.b3.set(k, k, k));
      this.ringMesh.setMatrixAt(i, this.m4b);
      if (r.s === -1) this.col.setRGB(0.4, 0.4, 0.45); else if (r.up) this.col.setRGB(1.5, 0.85, 0.12); else this.col.setRGB(1.5, 0.5, 0.75);
      this.ringMesh.setColorAt(i, this.col);
    });
    this.ringMesh.count = this.rings.length; this.ringMesh.instanceMatrix.needsUpdate = true; this.ringMesh.instanceColor.needsUpdate = true;
    this.ringMesh.visible = P !== 'over' && P !== 'done';
    this.aimLine();
    if (P === 'count' || P === 'race' || P === 'over') {
      const s = this.me, t = this.gone == null ? 0 : P === 'over' ? s.time : tt - this.gone;
      hud.num(P === 'count' ? '' : t.toFixed(P === 'race' ? 1 : 2), P === 'race' ? (this.turned ? 'the way home' : 'to the far wall') : '');
      const ord = this.order(), place = ord.indexOf(s);
      hud.ladder(ord.map((o, k) => ({ c: o.c, text: o.finished ? o.time.toFixed(2) : ORD[k] })));
      if (P === 'race' && this.lastPlace != null && place < this.lastPlace && this.t > 1.5) this.ctx.sound.climb(place);
      this.lastPlace = place;
      this.excite = 0.2 + 0.6 * clamp(s.d / D, 0, 1);
    }
    hud.rush(P === 'race' ? clamp((this.me.v - 16) / 12, 0, 0.7) : 0);
    this.ctx.sound.setLoop('water', P === 'race' && this.me.y <= 0 ? clamp(this.me.v / 28, 0.2, 1) : 0);
    this.camera(real, tt);
  }

  pose(s, tt, dt) {
    const root = s.fig.root, back = s.d >= LEN1 && (s.turn ?? 0) <= 0;
    if (!s.off) {
      s.fig.ground = true;
      root.position.set(-2.2, RIM + 2.2, s.z); root.rotation.set(0, Math.PI / 2, 0);
      const set = this.phase === 'count' ? clamp(this.t * 3, 0, 1) : 0;
      s.fig.setPose(blendPose(POSES.stand(tt + s.i), SET, set)); s.ang = 0.3;
      return;
    }
    s.fig.ground = false;
    if (s.finished) {
      const w = tt * 7 + s.i;
      root.position.set(4.5, WY - 4.6 + 0.25 * Math.sin(tt * 2.2 + s.i), s.z);
      root.rotation.set(0, 0.35, 0);
      s.fig.setExpression(s.place === 0 ? 'wow' : 'happy');
      s.fig.setPose({ ...REST, shL: s.place === 0 ? 2.8 + 0.2 * Math.sin(w) : 0.5, shR: 2.6 + 0.25 * Math.sin(w + 1), abL: 0.45, abR: 0.45, elL: 0.3, elR: 0.3, head: -0.15 });
      return;
    }
    // along the path; the feet are the origin, so step back half a body from the middle
    const want = Math.atan2(clamp(s.vy, -40, 40), Math.max(10, s.v)) * 0.9;
    s.ang = damp(s.ang ?? 0, want, 12, Math.max(dt, 1e-3));
    let a = s.ang;
    const dir = back ? -1 : 1, x = toX(s.d), tuck = s.turn > 0 ? Math.sin(clamp(s.turn / 0.42, 0, 1) * Math.PI) : 0;
    if (s.turn > 0) a = -Math.PI * (1 - s.turn / 0.42);
    const down = s.me ? this.ctx.stick.down : s.vy < 0, kick = Math.sin(tt * (down ? 19 : 9)) * (down ? 0.5 : 0.2);
    root.position.set(x - dir * 3.8 * Math.cos(a), y0 + s.y - 3.8 * Math.sin(a), s.z);
    root.rotation.set(0, dir * Math.PI / 2, 0);
    s.fig.setExpression(s.y > 2 ? 'wow' : 'focus');
    s.fig.setPose({ ...STREAM, pitch: Math.PI / 2 - a, lean: 0.25 * kick - 0.1, hipL: kick * 0.8 + tuck * 1.6, hipR: kick * 0.8 + tuck * 1.6, kneeL: 0.25 + Math.max(0, -kick) + tuck * 2, kneeR: 0.25 + Math.max(0, -kick) + tuck * 2, head: -0.35 });
  }

  camera(dt, tt) {
    const s = this.me, P = this.phase, x = toX(s.d);
    if (P === 'attract' || P === 'ready') this.view({ x: 4, y: RIM + 6, z: s.z, yaw: Math.PI / 2 - 0.5 + Math.sin(tt * 0.2) * 0.1, pitch: 0.2, d: 60, fov: 40 }, 0);
    else if (P === 'over' || P === 'done') this.view({ x: 7, y: WY + 4, z: s.z + 2, yaw: 0.42, pitch: 0.42, d: 44, fov: 42 }, { all: 3 }, dt);
    else {
      // from behind and to the side, high enough to look into the tub; it swings round with the turn
      const back = s.d >= LEN1 - 0.5, dir = back ? -1 : 1, k = clamp((s.v - CRUISE) / 12, 0, 1), aside = 0.72;
      this.view({ x: x + dir * (9 + k * 5), y: WY + 1 + s.y * 0.12, z: s.z - 3, yaw: back ? Math.PI / 2 - aside : -Math.PI / 2 + aside, pitch: 0.62, d: 66, fov: 42 + k * 9 }, { all: 3, x: 6, y: 4, yaw: 3.4 }, dt);
    }
    this.ctx.R.setFocus(0.42, 0.42, 0.7);
  }
}

export default {
  id: 'swimming', name: 'Swimming', season: 'Summer', better: 'lower',
  how: [{ g: 'hold', text: '<b>Hold</b> to dive, <b>let go</b> to leap: the dots show where to. Go through the rings.' }, { g: 'tap', text: 'Press <b>just as you touch the water</b>, and at the wall.' }],
  goal: 'Two lengths of the tub, dolphin style',
  models: ['bath', 'home'],
  loading: 'Running the bath…',
  create: (ctx) => new Swimming(ctx),
};
export { D, toX, y0 };
