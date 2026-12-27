// Halfpipe: seven jumps, wall to wall. Hold to crouch on the way down and let go on the gold just under the edge. The gold
// lights up a moment early, as long as it takes to see it and let go (less on every level); until the first pushes have worked, time slows down there. In the air an arrow says which trick the judges would like to see; swipe that way, and the next
// arrow lights up. Every trick in the same jump is worth more than the one before, but land in the middle of one
// and the whole jump is gone.
import * as THREE from '../../vendor/three.bundle.js';
import { GarageStage, surf, QT, QL, ZL, FB, H, LEN, X0, COM } from '../stages/halfpipe.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { ORD, clamp, damp, ease } from '../play.js';

const TAU = Math.PI * 2;
const G = 48, GA = 32, AIRS = 7, DRIFT = 8.6; // gravity in toy time, in the pipe and in the air; jumps in a run; how fast it goes down the pipe
const TRICK = 0.42;                         // seconds for one trick
const PAR = [80, 115, 155, 240, 300];       // gold: two tricks in every jump (175 at most); champions: three in most of them (45 a jump)
const worth = (n) => 5 + 5 * n;              // the first trick in a jump 10, then 15, 20 …
const GOLD = [9, 6, 4.4, 3.6];              // how wide the gold is
const NEAR = [12, 8, 6, 6], LATE = [0.36, 0.24, 0.15, 0.12];   // before the gold, and seconds past the edge: still half a push
const LEAD = [0.3, 0.26, 0.21, 0.12];       // seconds the gold lights up before the middle of it
const TRICKS = { left: { n: '360', a: 180 }, right: { n: '360', a: 0 }, up: { n: 'Backflip', a: 270 }, down: { n: 'Grab', a: 90 } };
const DIRS = Object.keys(TRICKS), HINT = '<b>Hold</b>. Let go when the gold lights up';
const CROUCH = { ...REST, y: -0.4, lean: 0.25, hipL: 0.55, hipR: 0.55, kneeL: 0.9, kneeR: 0.9, abL: 0.6, abR: 0.6, shL: 0.3, shR: 0.3, elL: 0.3, elR: 0.3, head: -0.1, spL: 0.25, spR: 0.25 };
const DEEP = { ...CROUCH, y: -1.5, lean: 0.55, kneeL: 1.9, kneeR: 1.9, hipL: 1.3, hipR: 1.3, abL: 0.9, abR: 0.9 };
const TALL = { ...CROUCH, y: 0, lean: 0, kneeL: 0.25, kneeR: 0.25, hipL: 0.15, hipR: 0.15, shL: 1.2, shR: 1.2, abL: 1.2, abR: 1.2 };
const BALL = { ...REST, y: -1.4, lean: 0.7, hipL: 1.6, hipR: 1.6, kneeL: 2.1, kneeR: 2.1, shL: 0.9, shR: 0.9, abL: 0.35, abR: 0.35, elL: 0.5, elR: 0.5, spL: 0.3, spR: 0.3 };
const GRAB = { ...REST, y: -1.4, lean: 0.6, hipL: 1.6, hipR: 1.6, kneeL: 2.1, kneeR: 2.1, shR: 1.4, elR: 0.2, abR: 0.1, shL: 0.4, abL: 2.2, elL: 0.1, head: 0.1, spL: 0.3, spR: 0.3 };

class Halfpipe extends GarageStage {
  reset() {
    this.setMarks(this.at(PAR), this.at([14, 20, 24, 28]), (v) => `${Math.round(v)} points`, { step: 5 });
    this.total = 0; this.n = 0; this.log = []; this.place = null; this.streak = 0;
    this.s = { x: X0, q: QL, v: 0, dir: -1, E: 9, crouch: 0, held: 0, crash: 0 };
    this.pushes = 0; this.missed = 0; this.slowed = false; this.late = this.win(this.at(LATE)); this.safe = this.lv < 0.8 || !!this.ctx.easy;
    this.a = null; this.stomp = false; this.pre = null; this.landed = 0; this.best = 0; this.want = null;
    if (!this.card) { this.card = document.createElement('div'); this.card.className = 'callout'; this.card.innerHTML = '<i></i><b><svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#1f1a17" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5"/></svg></b>'; }
    this.gold();
    this.cut();
  }
  // the gold under both edges, as wide as this level allows
  gold() {
    const w = this.goldW = this.win(this.at(GOLD)), K = this.ctx.kit;
    if (this.goldM) { this.goldM.removeFromParent(); this.goldM.geometry.dispose(); }
    const pos = [], idx = [], n = 6;
    for (const sd of [-1, 1]) for (let k = 0; k <= n; k++) {
      const p = surf(sd * (QL - w + (w * k) / n)), ny = Math.cos(p.ang), nz = -Math.sin(p.ang);
      for (const x of [0, LEN]) pos.push(x, p.y + 0.6 + ny * 0.12, p.z + nz * 0.12);
    }
    for (const o of [0, (n + 1) * 2]) for (let k = 0; k < n; k++) { const a = o + k * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.goldM = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffb800, emissive: 0xffa000, emissiveIntensity: 0.35, roughness: 0.6, side: THREE.DoubleSide }));
    this.goldM.receiveShadow = true; K.group.add(this.goldM);
  }
  start() {
    document.querySelector('#event-hud').appendChild(this.card); this.card.className = 'callout';
    this.to('top'); this.ctx.hud.say('Drop in!', 'white', { big: true, dur: 0.9 }); this.chase(0); this.dots();
  }
  dots() { this.ctx.hud.tries(Array.from({ length: AIRS }, (_, k) => ({ s: k < this.log.length ? (this.log[k] ? 'done' : 'bad') : k === this.log.length ? 'now' : '' }))); }

  update(dt) {
    this.t += dt;
    const evs = this.ctx.presses(), s = this.s, { hud, stick, sound, buzz } = this.ctx;
    if (this.phase === 'top') { if (this.t > 0.8) { this.to('ride'); sound.whoosh(0.7); buzz('go'); hud.hint('release', HINT); } return; }
    if (this.phase === 'ready' || this.phase === 'attract' || this.phase === 'done') return;
    s.x += DRIFT * dt * (this.phase === 'over' ? Math.max(0, 1 - this.t) : 1);
    for (const e of evs) {
      if (e.k === 'up' && !e.more && !this.a) { s.let = { t: e.t, q: QL - Math.abs(s.q) , up: s.q * s.dir > 0, held: s.held, slow: this.slowed }; }
      if (e.k === 'swipe' && this.a) this.swipe(e.dir);
      else if (e.k === 'swipe') this.pre = { dir: e.dir, t: e.t };
    }
    if (this.a) this.air(dt, evs); else this.ride(dt, stick.down);
  }

  ride(dt, down) {
    const s = this.s, { sound } = this.ctx, p = surf(s.q), last = this.n >= AIRS;
    if (s.crash > 0) {
      // sliding down to the bottom in a heap
      s.crash -= dt; s.q = damp(s.q, Math.sign(s.q) * 4, 3.2, dt); s.v = 6;
      if (s.crash <= 0) { s.dir = s.q > 0 ? -1 : 1; s.E = 5; s.held = 0; s.let = null; if (last) this.finish(); }
      return;
    }
    if (this.phase === 'over') { s.q = damp(s.q, s.dir * 8, 3.5, dt); s.v = Math.abs(s.dir * 8 - s.q) * 3.5; s.crouch = 0; return; }
    s.v = Math.sqrt(Math.max(60, 2 * G * (s.E + H - p.y)));
    if (last && Math.abs(s.q) < FB / 2) return this.finish();
    s.q += s.dir * s.v * dt;
    s.held = down ? s.held + dt : s.held > 0 && s.let ? s.held : 0;
    s.crouch = damp(s.crouch, down ? 1 : 0, 12, dt);
    const left = QL - s.q * s.dir;
    if (this.phase === 'ride' && !last) {
      const near = down && left < Math.max(this.goldW, this.goldW / 2 + s.v * Math.max(0, this.at(LEAD)));
      if (near && !this.near) { sound.blipAt(1100, 0.05); this.ctx.buzz('tap'); if (this.teach()) { this.slowed = true; this.ctx.slow(0.28, 1.5); this.ctx.hud.say('Let go!', 'gold', { big: true, dur: 0.9 }); } }
      this.near = near;
      if (!down) this.normal();
      if (left <= 0) this.takeoff(down);
    }
  }
  // slow motion at the gold: until it has worked once or twice, and again after two jumps in a row without a push
  teach() { return this.missed >= 2 ? this.lv < 1.5 || this.safe : this.pushes < (this.safe ? 2 : this.lv < 1.5 ? 1 : 0); }
  normal() { if (this.slowed) { this.slowed = false; this.ctx.slow(1, 0); } }
  // off the edge: how high depends on when the finger let go
  takeoff(down) {
    const s = this.s, { sound } = this.ctx, side = s.dir, l = s.let;
    this.n++; this.near = false;
    let q = 0;
    if (!down && l && l.up && l.held > 0.25) q = l.q <= this.goldW || l.slow ? 2 : l.q <= this.goldW + this.at(NEAR) ? 1 : 0;
    this.why = down ? 'still held' : !l ? 'never held' : l.held <= 0.25 ? 'held too short' : `let go ${(l.up ? l.q : QL * 2 - l.q).toFixed(0)} before the edge`;
    s.E = Math.max(4.5, s.E * 0.6 + 1.6 + (this.stomp ? 1.1 : 0) + (q === 2 ? 7 : q === 1 ? 3.6 : 0));
    const v = Math.sqrt(2 * GA * s.E);
    this.a = { side, t: 0, v, T: (2 * v) / GA, q, wait: down && s.held > 0.25, tricks: [], cur: null, next: null, pts: 0, rot: 0, flip: 0, grab: 0, k: 0 };
    this.call(); this.stomp = false;
    sound.whoosh(0.5 + q * 0.3);
    if (!this.a.wait) this.pop(q);
    if (this.pre && this.ctx.time() - this.pre.t < 0.18) this.swipe(this.pre.dir);
    this.pre = null;
  }
  pop(q) {
    const { hud, sound, buzz } = this.ctx;
    if (q === 2) { this.hit(2, 'Up you go!', { dur: 0.6, punch: 0.06 }); sound.clack(0, 'crunch', 1); } else if (q === 1) { sound.clack(0, 'crunch', 0.6); buzz('tick'); hud.say(this.a.wait ? 'A little sooner!' : 'A little later!', 'white', { dur: 0.7 }); } else { this.streak = 0; hud.say(this.a.wait ? 'Let go when it lights up' : this.why.startsWith('let go') ? 'Let go later' : 'Hold on the way down', 'white', { dur: 0.9 }); }
    if (q) { this.pushes++; this.missed = 0; } else this.missed++;
    this.normal();
    if (this.n <= 2) hud.hint('swipe', 'Swipe where the arrow points');
  }
  // the next trick the judges want
  call() {
    let d; do { d = DIRS[Math.floor(this.r() * 4)]; } while (d === this.want);
    this.want = d;
  }

  // how many tricks still fit in this jump, after the one being done
  room() { const a = this.a; return (a.T - a.t - (a.cur ? (1 - a.cur.u) * TRICK : 0)) / TRICK; }
  fits() { return this.room() > 0.88; }
  swipe(dir) {
    const a = this.a, { sound, buzz } = this.ctx;
    if (!a || a.next) return;
    if (this.safe && !this.fits()) return;       // the first round and Easy: no trick starts that cannot be landed
    const good = dir === this.want;
    a.next = { dir, good, u: 0 };
    sound.blipAt(good ? 780 + 120 * a.tricks.length : 320, 0.06); buzz('tick');
    this.call(); this.flash = 1;
  }
  air(dt, evs) {
    const a = this.a, s = this.s, { sound, buzz } = this.ctx;
    a.t += dt;
    // still holding as it left the edge: a moment's grace
    if (a.wait) {
      const up = evs.find((e) => e.k === 'up');
      if (up || a.t > this.late) {
        const q = up ? 1 : 0; if (up) this.why = `let go ${Math.round(a.t * 1000)} ms after the edge`;
        if (q) { const y = a.v * a.t - 0.5 * GA * a.t * a.t; s.E += 4; const v = Math.sqrt(2 * GA * s.E); a.t = (v - Math.sqrt(Math.max(0, v * v - 2 * GA * y))) / GA; a.v = v; a.T = (2 * v) / GA; }
        a.q2 = q; this.pop(q); a.wait = false;
      }
    }
    if (!a.cur && a.next) {
      a.cur = a.next; a.next = null; a.k++;
      sound.whoosh(0.7);
    }
    if (a.cur) {
      a.cur.u += dt / TRICK;
      if (a.cur.u >= 1) {
        const c = a.cur, n = a.tricks.filter((x) => x.good).length + 1, pts = c.good ? worth(n) : 3;
        a.tricks.push(c); a.cur = null; a.pts += pts;
        sound.hit(c.good ? 2 : 1, a.tricks.length); if (c.good) buzz('tap');
        a.pop = { t: 0, text: `+${pts}`, good: c.good };
      }
    }
    if (a.t >= a.T) this.touch(evs);
  }
  touch() {
    const a = this.a, s = this.s, { hud, sound, buzz } = this.ctx, now = this.ctx.time();
    s.q = a.side * QL; s.dir = -a.side; s.held = 0; s.let = null; this.a = null; this.landed = now; this.t = 0;
    const u = a.cur ? a.cur.u : 1;
    this.jot(`jump: ${['no push', 'ok', 'gold'][a.q2 ?? a.q]} (${this.why}), ${a.T.toFixed(1)} s in the air, tricks ${a.tricks.map((x) => (x.good ? 'g' : 'w')).join('') || '-'}${u < 0.82 ? ' and fell' : a.cur ? ' and just landed' : ''}, ${a.pts}`);
    if (u < 0.82) {
      s.crash = 1; s.spin = 0; this.log.push(0);
      this.miss('Wipe-out!', { big: true, dur: 0.9, shake: 1.6, sub: a.pts ? `${a.pts} points gone` : '' }); sound.land('crunch', 1.2); sound.clack(0);
      this.burst(26, 16);
    } else {
      if (a.cur) { const n = a.tricks.filter((x) => x.good).length + 1; a.pts += Math.round((a.cur.good ? worth(n) : 3) / 2); a.tricks.push(a.cur); }
      this.total += a.pts; this.log.push(1); this.stomp = !a.cur && a.tricks.length > 0; this.best = Math.max(this.best, a.pts);
      const c = a.tricks.length;
      if (c) { hud.say(`+${a.pts}`, a.cur ? 'white' : c > 2 ? 'gold' : 'green', { big: true, dur: 0.8, sub: a.cur ? 'just about' : c > 3 ? 'Four in one jump!' : c > 2 ? 'Three in one jump!' : '' }); sound.coin(Math.min(6, c * 2)); } else hud.say('No trick', 'white', { dur: 0.6 });
      if (c > 2) this.punch(0.05);
      sound.clack(0, 'crunch', 0.9); buzz('good'); hud.bump(); this.burst(10, 9);
      this.chase(this.total);
    }
    if (this.n > 2 && this.pushes) hud.hint(''); else hud.hint('release', HINT);
    this.dots();
  }
  burst(n, v) { const p = surf(this.s.q); this.particles.emit(this.s.x, p.y + 1, p.z * 0.97, { n, spread: v, up: v * 0.7, color: 0xffffff, size: 0.8, life: 0.55, alpha: 0.8, grav: 26 }); }
  finish() {
    this.to('over'); const { hud, sound, buzz } = this.ctx, place = this.crewBelow();
    hud.hint(''); hud.say(place === 0 ? 'First!' : ORD[place], place === 0 ? 'gold' : 'white', { big: true, dur: 1.3, sub: `${this.total} points` });
    sound.climb(place); buzz('good');
  }
  crewBelow() { return this.ctx.rivals.filter((c) => c.value > this.total).length; }

  frame(dt, real) {
    const { hud, sound } = this.ctx, tt = this.ctx.time(), P = this.phase, a = this.a, s = this.s;
    this.excite = a ? 0.4 + 0.15 * a.tricks.length : P === 'over' ? 0.8 : 0.15;
    this.ambient(dt, tt);
    for (const r of this.riders) {
      if (r.me && P !== 'attract') continue;
      const w = tt + r.idle; r.fig.ground = true; r.fig.root.rotation.y = Math.PI / 2;
      r.fig.setPose((Math.floor(w / 3) % 3) === 1 ? POSES.wave(w) : POSES.stand(w));
    }
    if (P !== 'attract' && s) this.poseMe(tt, dt);
    if (P !== 'attract' && P !== 'ready' && P !== 'done') hud.num(String(this.total + 0), a && a.pts ? `+${a.pts}` : P === 'over' ? '' : `jump ${Math.min(AIRS, this.n + (a ? 0 : 1))} of ${AIRS}`);
    if (P === 'over' && this.t > 1.6) this.done(this.total, this.best ? `Best jump: ${this.best}` : 'No trick landed');
    // the arrow: turns with the trick wanted, the ring round it is the air left. It goes away when no other trick
    // fits; in the champions' round that is for the player to judge
    if (this.card) {
      const c = this.card, tells = this.safe || this.lv < 2.7, on = !!a && !(a.next) && P === 'ride' && (!tells || this.fits());
      this.flash = Math.max(0, (this.flash || 0) - dt * 5);
      c.classList.toggle('on', on);
      if (on) {
        c.style.setProperty('--a', `${TRICKS[this.want].a}deg`); c.style.setProperty('--p', clamp((a.T - a.t) / a.T, 0, 1).toFixed(3));
      }
    }
    if (a?.pop) { a.pop.t += dt; const y = H + a.v * a.t - 0.5 * GA * a.t * a.t; hud.tag('pt', a.pop.t < 0.55 ? a.pop.text : null, s.x, y + 13 + a.pop.t * 6, a.side * (ZL - 5), a.pop.good ? 'gold' : ''); } else hud.tag('pt', null);
    sound.setLoop('hiss', !a && P === 'ride' && s.crash <= 0 ? clamp(s.v / 220, 0, 0.35) : 0, 900 + (s?.v || 0) * 30); sound.setLoop('wind', a ? 0.3 : 0, 800);
    // the gold lights up when it is time to let go
    this.glow = damp(this.glow ?? 0.35, P === 'ride' && !a && this.near ? 2.2 : 0.35, 22, Math.max(real, 1e-3)); this.goldM.material.emissiveIntensity = this.glow;
    hud.rush(0);
    this.camera(real, tt);
  }

  poseMe(tt, dt) {
    const rd = this.me, s = this.s, a = this.a, fig = rd.fig, P = this.phase, rig = rd.rig, spin = rd.spin;
    fig.ground = true;
    fig.root.position.set(0, 0.45 - COM, 0); fig.root.rotation.set(0, Math.PI / 2, 0);
    rd.board.position.set(0, 0.22 - COM, 0); rd.board.rotation.set(0, Math.PI / 2, 0);
    if (P === 'ready' || P === 'top') {
      const u = P === 'top' ? ease(clamp((this.t - 0.4) / 0.4, 0, 1)) : 0;
      rig.position.set(s.x, H + 1 - 0.4 * u, ZL + 3 - 2.4 * u); rig.rotation.set(-u * 1.1, 0, 0); spin.rotation.set(0, 0, 0);
      fig.setExpression('happy'); fig.setPose(blendPose({ ...POSES.stand(tt), hipL: 0.2, hipR: 0.2, kneeL: 0.4, kneeR: 0.4, abL: 0.5, abR: 0.5 }, DEEP, u));
      return;
    }
    let y, z, tilt, pose, ry = 0, rx = 0, rz = 0;
    if (a) {
      const u = a.t / a.T, k = ease(Math.min(1, Math.min(u, 1 - u) / 0.14));
      y = H + a.v * a.t - 0.5 * GA * a.t * a.t + 0.6; z = a.side * (ZL - 1.2 - 6.5 * Math.sin(Math.PI * u)); tilt = -a.side * (Math.PI / 2) * (1 - k);
      pose = blendPose(TALL, CROUCH, clamp(a.t / 0.3, 0, 1));
      if (a.cur) {
        const c = a.cur, e = ease(c.u), hump = Math.sin(Math.PI * clamp(c.u, 0, 1)), kk = Math.min(1, hump * 1.6);
        // left and right turn on the screen (it is seen from the front) and lean over as they go
        if (c.dir === 'left' || c.dir === 'right') { const d = c.dir === 'left' ? -1 : 1; ry = d * e * TAU; rx = d * 0.9 * hump; pose = blendPose(pose, BALL, kk * 0.55); }
        else if (c.dir === 'up') { rz = e * TAU; pose = blendPose(pose, BALL, kk); }
        else { rx = -a.side * 0.75 * hump; rz = 0.55 * hump; pose = blendPose(pose, GRAB, kk); }
      }
      fig.setExpression(a.cur ? 'focus' : 'wow');
    } else {
      const p = surf(s.q); y = p.y + 0.6; z = p.z; tilt = -p.ang;
      const since = this.ctx.time() - this.landed;
      pose = blendPose(CROUCH, DEEP, Math.max(s.crouch, clamp(1 - since / 0.25, 0, 1) * 0.8));
      if (P === 'over' || P === 'done') { pose = blendPose(CROUCH, POSES.cheer(tt), clamp(this.t * 2, 0, 1)); fig.setExpression('wow'); } else fig.setExpression('focus');
      if (dt > 0 && s.v > 12 && !s.crash && Math.random() < 0.5) this.particles.emit(s.x, y, z, { spread: 3, up: 2, color: 0xffffff, size: 0.55, life: 0.35, alpha: 0.6, grav: 10, n: 1 });
      ry = -s.dir * 0.3 * (P === 'over' ? Math.max(0, 1 - this.t * 2) : 1);
    }
    rig.position.set(s.x, y, z); rig.rotation.set(tilt, 0, 0); spin.rotation.set(rx, ry, rz, 'XZY');
    if (s.crash > 0 && !a) {
      // in a heap on the wall, the board spinning away beside
      s.spin = (s.spin || 0) + dt * 9 * Math.max(0.2, s.crash);
      fig.ground = false; fig.root.position.set(0, 2.4 - COM, 0); fig.setExpression('dizzy'); pose = { ...POSES.heap(), y: 0 };
      spin.rotation.set(0, 0, 0);
      rd.board.position.set(4.5, 0.7 - COM, 3.5); rd.board.rotation.set(0, Math.PI / 2 + s.spin, 0);
      if (dt > 0 && Math.random() < 0.4) this.particles.emit(s.x, y + 1, z, { spread: 4, up: 3, color: 0xffffff, size: 0.7, life: 0.4, alpha: 0.6, grav: 12, n: 2 });
    }
    fig.setPose(pose);
  }

  camera(dt, tt) {
    const P = this.phase, s = this.s;
    if (P === 'attract' || !s) { const h = this.me.home; this.view({ x: h.x, y: h.y + 3, z: h.z, yaw: Math.PI / 2 - 0.35 + Math.sin(tt * 0.2) * 0.12, pitch: 0.1, d: 48 }, 0); this.ctx.R.setFocus(0.42, 0.42, 0.7); return; }
    const p = this.me.rig.position, air = !!this.a;
    if (P === 'over' || P === 'done') this.view({ x: p.x, y: 9, z: p.z * 0.8, yaw: Math.PI / 2, pitch: 0.2, w: 32 }, { all: 2.6 }, dt);
    else this.view({ x: s.x, y: p.y * 0.72 + 5, z: p.z * 0.62, yaw: Math.PI / 2 + p.z * 0.007, pitch: air ? 0.08 : 0.2, w: air ? 36 : 39 }, { all: 3, x: 20, y: 8, z: 9 }, P === 'ready' ? 0 : dt);
    this.ctx.R.setFocus(0.5, 0.5, 0.8);
  }
}

export { QT };
export default {
  id: 'halfpipe', name: 'Halfpipe', season: 'Winter', better: 'higher',
  how: [{ g: 'release', text: '<b>Hold</b> on the way down, <b>let go</b> when the gold lights up.' }, { g: 'swipe', text: 'In the air, <b>swipe</b> where the arrow points. Land before the last trick is done and you fall.' }],
  goal: 'Seven jumps, more tricks each time',
  models: ['garage', 'home'],
  loading: 'Dusting the cardboard with icing sugar…',
  create: (ctx) => new Halfpipe(ctx),
};
