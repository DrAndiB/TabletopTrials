// Hammer throw: a bag of tea on its string. Draw circles with the thumb and the thrower turns with it, the faster the
// circles, the further it will go. Let go as the bag comes past the gold on the mat and it flies out between the woollen
// lines; anywhere else and it ends in the net. A bag that lands in a cup of tea is worth ten metres more.
import * as THREE from '../../vendor/three.bundle.js';
import { PicnicStage, TOP, M_PER, SECT, NET } from '../stages/hammer.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, lerp, ease } from '../play.js';
import { TAU, wrapAngle } from '../util.js';

const RATE = 2.2;                        // circles a second for full power
const THROWS = 3, PLOP = 10;             // metres for a cup
const WIDE = [112, 78];                  // the bag may leave this many degrees early or late; more for bronze, where most let go too late
const PAR = [66, 79, 89, 95, 99];
const DIZZY = 5.5;                       // seconds of turning before the head spins
const deg = (a) => (a * 180) / Math.PI, rad = (a) => (a * Math.PI) / 180;
export const reach = (p) => 20 + 71 * Math.pow(Math.max(0, p), 1.25);     // metres

class Hammer extends PicnicStage {
  async build() {
    await super.build();
    const { kit: K } = this.ctx;
    // where to let go: a gold arc on the mat, on the side the bag comes round
    const arc = (a, o, r0 = 9.1, r1 = 12.6) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40, 1, -a, a * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: o, depthWrite: false })); m.position.y = TOP + 0.12; m.renderOrder = 1; K.group.add(m); return m; };
    this.gold = arc(rad(46), 0.9); this.pales = WIDE.slice(0, 2).map((w) => arc(rad(w), 0.35)); this.pale = this.pales[1];
    this.up = new THREE.Vector3(0, -1, 0); this.dir = new THREE.Vector3();
    this.phi = 0;
  }
  reset() {
    this.setMarks(this.at(PAR), 4, (v) => `${v.toFixed(1)} m`, { step: 0.1 });
    this.pales.forEach((m) => { m.visible = false; }); this.pale = this.pales[this.lv < 0.5 ? 0 : 1];
    this.best = null; this.n = 0; this.marks = []; this.place = null; this.streak = 0;
    for (const t of this.throwers) { t.flag.visible = !t.me; if (!t.me) t.flag.position.set(t.c.value / M_PER, TOP, -9 + t.i * 5); }
    this.net.material.opacity = 0.12; this.ready(); this.cut();
  }
  // a new bag, the cups somewhere else
  ready() {
    this.w = 0; this.wt = 0; this.p = 0; this.spin = 0; this.turn = 1; this.phi = -2.4; this.held = false; this.fly = null; this.vx = this.vy = 0; this.px = this.py = 0; this.head = null; this.dizzy = false; this.goldIn = false; this.stepU = 0;
    const far = this.at([62, 74, 84, 90]);
    this.cups.forEach((c, k) => {
      const a = rad((k - 1) * 15 + (this.r() - 0.5) * 7), d = (far * (0.9 + ((k * 2 + this.n) % 3) * 0.075) + (this.r() - 0.5) * 3) / M_PER;
      c.x = Math.cos(a) * d; c.z = Math.sin(a) * d; c.up = true; c.m.position.set(c.x, TOP, c.z);
    });
  }
  start() { this.chase(null); this.go(); }
  go() { this.to('spin'); this.ctx.hud.num('', ''); this.dots(this.n); this.ctx.hud.hint('circle', 'Draw circles with your thumb'); }
  dots(now) { this.ctx.hud.tries(Array.from({ length: THROWS }, (_, k) => ({ s: k < this.marks.length ? (this.marks[k] == null ? 'miss' : 'done') : k === now ? 'now' : '', text: k < this.marks.length ? (this.marks[k] == null ? '✕' : this.marks[k].toFixed(0)) : '' }))); }

  // the thumb: which way it is moving (0 = up the screen), and how fast that goes round
  thumb(dt) {
    const { stick } = this.ctx;
    if (!stick.ptrs.size) { this.wt = damp(this.wt, this.turn * TAU * Math.min(1.02, 0.5 + this.t * 0.22) * RATE, 5, dt); return null; }   // a key: it circles by itself
    this.vx = damp(this.vx, (stick.dx - this.px) / dt, 26, dt); this.vy = damp(this.vy, (stick.dy - this.py) / dt, 26, dt); this.px = stick.dx; this.py = stick.dy;
    if (Math.hypot(this.vx, this.vy) < 55) { this.wt = damp(this.wt, 0, 4, dt); this.head = null; return null; }
    const h = Math.atan2(this.vx, -this.vy);
    if (this.head != null) this.wt = damp(this.wt, clamp(wrapAngle(h - this.head) / dt, -60, 60), 9, dt);
    this.head = h;
    return h + this.wt * 0.045;       // (made up for the smoothing)
  }

  update(dt) {
    this.t += dt;
    const { hud, sound } = this.ctx, evs = this.ctx.presses();
    if (this.phase === 'spin') {
      let off = false;
      for (const e of evs) {
        if (e.k === 'down' && !this.held) { this.held = true; this.px = this.py = this.vx = this.vy = 0; this.head = null; }
        if (e.k === 'up' && this.held && !e.more) { this.held = false; off = true; }
      }
      if (off && this.p > 0.16) { this.throw(); return; }
      const h = this.held ? this.thumb(dt) : null;
      if (!this.held) this.wt = damp(this.wt, 0, 3, dt);
      if (Math.abs(this.wt) > 4) this.turn = Math.sign(this.wt);
      this.w = damp(this.w, this.wt, 10, dt);
      this.phi = wrapAngle(this.phi + (this.w + (h != null && Math.abs(this.wt) > 3 ? 11 * wrapAngle(h - (this.turn * Math.PI) / 2 - this.phi) : 0)) * dt);
      // power follows the circles; after a while the head begins to spin
      const f = Math.min(1.2, Math.abs(this.wt) / TAU / RATE);
      if (this.p > 0.4) this.spin += dt; else if (this.p < 0.1) this.spin = Math.max(0, this.spin - dt);
      const cap = 1.2 - Math.max(0, this.spin - DIZZY) * 0.2;
      this.p = damp(this.p, Math.min(f, Math.max(0.3, cap)), this.p < f ? 1.15 : 1.7, dt);
      if (cap < 1 && !this.dizzy) { this.dizzy = true; hud.say('Dizzy!', 'red', { dur: 0.8 }); }
      // a swish every time it comes past the gold
      const inside = Math.abs(wrapAngle(this.phi + (this.turn * Math.PI) / 2)) < rad(46);
      if (inside && !this.goldIn && this.p > 0.2) { sound.play('whoosh', { v: 0.35 + 0.5 * this.p, rate: 0.8 + 0.5 * this.p }); this.ctx.buzz('tick'); }
      this.goldIn = inside;
      hud.num(this.p > 0.12 ? `${reach(this.p).toFixed(0)} m` : '', '');
      if (this.p > 0.55) hud.hint('release', 'Faster! And let go on the gold'); else hud.hint('circle', 'Draw circles with your thumb');
      sound.setLoop('wind', 0.5 * clamp(this.p, 0, 1));
    } else if (this.phase === 'fly') this.flying(dt);
    else if (this.phase === 'landed' || this.phase === 'foul') {
      if (this.t > (this.phase === 'foul' ? 1.2 : 1.6) || (this.t > 0.6 && evs.some((e) => e.k === 'down'))) {
        this.n++;
        if (this.n < THROWS) { this.ready(); this.go(); this.cut(); } else if (this.best == null) this.done(0, 'Three times into the net', { dnf: true });
        else this.done(this.best, `Throws: ${this.marks.map((m) => (m == null ? '✕' : m.toFixed(1))).join(', ')}`);
      }
    }
  }

  // it leaves along its circle: straight ahead when the bag is right beside the thrower
  throw() {
    const { hud, sound } = this.ctx, e = deg(wrapAngle(this.phi + (this.turn * Math.PI) / 2)), wide = this.win(this.lv < 0.5 ? WIDE[0] : WIDE[1]), power = this.p, from = this.bagAt(this.phi, power);
    sound.setLoop('wind', 0); hud.hint(''); sound.whoosh(1); this.ctx.buzz('go');
    this.said = `power ${power.toFixed(2)} (${(Math.abs(this.wt) / TAU).toFixed(1)} circles a second), let go ${Math.abs(Math.round(e))} deg ${e * this.turn < 0 ? 'early' : 'late'}, ${this.spin.toFixed(1)} s`;
    if (Math.abs(e) > wide) {
      const a = rad(e); this.fly = { net: true, x0: from.x, y0: from.y, z0: from.z, x1: Math.cos(a) * (NET - 1.6), z1: Math.sin(a) * (NET - 1.6), u: 0, T: 0.16, a };
      this.to('fly'); return;
    }
    let a = (rad(SECT - 1.5) * e) / wide, m = reach(power) * (1 - 0.1 * (e / wide) ** 2), x = (Math.cos(a) * m) / M_PER, z = (Math.sin(a) * m) / M_PER;
    const cup = this.cups.find((c) => Math.hypot(c.x - x, c.z - z) < 9.5 * this.win(1));
    if (cup) { x = cup.x; z = cup.z; m = Math.hypot(x, z) * M_PER; a = Math.atan2(z, x); }
    this.fly = { x0: from.x, y0: from.y, z0: from.z, x1: x, z1: z, m, cup, u: 0, a, T: 1.05 + m * 0.0125, H: 10 + m * 0.52 };
    this.to('fly');
    const q = Math.abs(e) < 30 ? 2 : 1;
    this.hit(q, q === 2 ? 'Straight!' : null, { dur: 0.7, punch: 0.06 });
  }
  flying(dt) {
    const f = this.fly, { hud, sound } = this.ctx;
    f.u = Math.min(1, f.u + dt / f.T);
    f.x = lerp(f.x0, f.x1, f.u); f.z = lerp(f.z0, f.z1, f.u); f.y = f.net ? lerp(f.y0, 9, f.u) : lerp(f.y0, f.cup ? TOP + 6 : TOP + 0.9, f.u) + 4 * f.H * f.u * (1 - f.u);
    if (!f.net) hud.num(`${(Math.hypot(f.x, f.z) * M_PER).toFixed(0)} m`, '');
    if (f.u < 1) return;
    if (f.net) {
      this.marks.push(null); this.to('foul'); this.miss('Into the net!', { big: true, dur: 1 }); sound.play('boing', { v: 0.7 }); hud.num('', ''); this.dots(-1); this.jot(`throw: ${this.said}: net`);
      return;
    }
    const m = Math.round((f.m + (f.cup ? PLOP : 0)) * 10) / 10, better = this.best == null || m > this.best;
    this.marks.push(m); if (better) this.best = m;
    this.jot(`throw: ${this.said}: ${m} m${f.cup ? ' with a cup' : ''}`);
    this.shake(0.7);
    if (f.cup) {
      f.cup.up = false; sound.play('splash', { v: 0.9 }); sound.coin(5); this.ctx.buzz('good');
      this.particles.emit(f.x1, TOP + 8, f.z1, { n: 34, spread: 22, up: 26, color: 0xb4622a, size: 1.1, life: 0.9, grav: 60 }); hud.say(`Plop! +${PLOP} m`, 'gold', { big: true, dur: 1.1 });
    } else { sound.land('pillow'); this.particles.emit(f.x1, TOP + 0.6, f.z1, { n: 20, spread: 14, up: 7, color: 0xa8683a, size: 0.8, life: 0.6, grav: 26 }); }
    this.to('landed');
    hud.num(`${m.toFixed(1)} m`, better ? 'your best' : `best ${this.best.toFixed(1)} m`); hud.bump(); this.dots(-1);
    const was = this.place, place = this.chase(this.best);
    if (!f.cup) { if (place === 0 && was !== 0) hud.say('In the lead!', 'gold', { big: true, dur: 1.1 }); else if (better) hud.say(['Super!', 'Far!', 'Lovely!'][this.n % 3], 'green', { dur: 0.9 }); }
    if (better) { this.me.flag.visible = true; this.me.flag.position.set(f.cup ? f.x1 + 10 : f.x1, TOP, f.z1 + (f.cup ? 0 : 4)); }
  }

  // the top of the bag while it goes round (the string runs from the hands to it)
  bagAt(phi, p) {
    const q = ease(p * 2.4), r = lerp(4.2, 10.4 + 2.2 * p, q), y = lerp(3.2, 6 + 2.2 * p, q) + Math.sin(phi + 0.6) * 1.8 * q;
    return { x: Math.cos(phi) * r, y: TOP + 0.9 + y, z: Math.sin(phi) * r };
  }

  frame(dt, real) {
    const tt = this.ctx.time(), P = this.phase, { hud } = this.ctx;
    this.excite = P === 'landed' ? 0.75 : P === 'fly' ? 0.6 : 0.12 + 0.2 * clamp(this.p, 0, 1);
    this.ambient(dt, tt);
    for (const c of this.cups) if (!c.up && P === 'landed') c.m.position.y = TOP + Math.max(0, Math.sin(Math.min(1, this.t * 3) * Math.PI)) * 1.5;
    for (const t of this.throwers) {
      if (t.me) continue;
      const w = tt + t.idle; t.fig.setPose((Math.floor(w / 3) % 3) === 1 ? POSES.wave(w) : { ...POSES.stand(w), shR: 0.9, elR: 0.6 });
      this.hang(t, this.hand(t, 1), 1);
      const f = t.flag, on = (P === 'fly' || P === 'landed') && this.fly && !this.fly.net && Math.abs(f.position.x - (this.fly.x ?? 0)) < 60;
      hud.tag(`f${t.i}`, on ? t.c.value.toFixed(0) : null, f.position.x, f.position.y + 11, f.position.z);
    }
    this.net.material.opacity = damp(this.net.material.opacity, P === 'attract' || P === 'ready' ? 0.12 : 0.62, 3, dt);
    const on = P === 'spin'; this.gold.visible = this.pale.visible = on;
    if (on) {
      const lit = this.goldIn && this.p > 0.2, s = lit ? 1.06 : 1; this.gold.rotation.y = this.pale.rotation.y = (this.turn * Math.PI) / 2;
      this.gold.material.opacity = lit ? 1 : 0.55 + 0.15 * Math.sin(tt * 6); this.gold.scale.set(s, 1, s);
    }
    this.poseMe(dt, tt);
    hud.rush(P === 'spin' ? clamp((this.p - 0.6) * 0.8, 0, 0.4) : P === 'fly' ? 0.3 : 0);
    this.camera(real, tt);
  }
  hand(t, i) { t.fig.root.updateMatrixWorld(true); return t.fig.arms[i].el.localToWorld(this.v3.set(0, -1.13, 0)); }
  // a bag hanging still from a hand
  hang(t, h, l) {
    t.string.visible = true; t.string.position.copy(h); t.string.quaternion.identity(); t.string.scale.set(1, l + 0.4, 1);
    t.bag.position.set(h.x, h.y - l, h.z); t.bag.rotation.set(0, t.fig.root.rotation.y, 0); t.tag.position.set(h.x + 0.4, h.y - 0.2, h.z); t.tag.rotation.set(0, t.fig.root.rotation.y, 0);
  }
  // the string from a to b (vectors), the bag at its end
  tie(t, a, b, hang = true) {
    this.dir.copy(b).sub(a); const l = Math.max(0.8, this.dir.length()); this.dir.normalize();
    t.string.visible = true; t.string.position.copy(a); t.string.quaternion.setFromUnitVectors(this.up, this.dir); t.string.scale.set(1, l + 0.5, 1);
    if (hang) { t.bag.position.copy(a).addScaledVector(this.dir, l); t.bag.quaternion.copy(t.string.quaternion); }
    t.tag.position.copy(a); t.tag.quaternion.copy(t.string.quaternion);
  }

  poseMe(dt, tt) {
    const t = this.me, fig = t.fig, P = this.phase, p = clamp(this.p, 0, 1.2), Y = TOP + 0.9;
    fig.ground = true;
    if (P === 'attract' || P === 'ready') { fig.root.position.set(0, Y, 0); fig.root.rotation.y = -Math.PI / 2 + 0.3; fig.setPose({ ...POSES.stand(tt), shR: 0.9, elR: 0.6 }); fig.setExpression('happy'); this.hang(t, this.hand(t, 1), 1); return; }
    if (P === 'spin') {
      const wob = this.dizzy ? Math.sin(tt * 7) * 0.25 : 0, k = clamp(p * 3, 0, 1); this.stepU = (this.stepU + (Math.abs(this.w) / TAU) * dt) % 1;
      fig.root.position.set(-Math.cos(this.phi) * 1.1 * p + wob, Y, -Math.sin(this.phi) * 1.1 * p + wob * 0.5); fig.root.rotation.y = Math.PI / 2 - this.phi;
      const walk = POSES.run(this.stepU, 0.25 * p);
      fig.setPose(blendPose({ ...REST, shL: 0.75, shR: 0.75, elL: 0.5, elR: 0.5, abL: -0.22, abR: -0.22, head: 0.2 }, { ...walk, lean: -0.12 - 0.26 * p, head: 0.1, twist: 0, roll: wob * 0.5, shL: 1.5, shR: 1.5, elL: 0.05, elR: 0.05, abL: -0.3, abR: -0.3, hipL: walk.hipL + 0.35, hipR: walk.hipR + 0.35, kneeL: walk.kneeL + 0.35, kneeR: walk.kneeR + 0.35, y: walk.y - 0.35 * p }, k));
      fig.setExpression(this.dizzy ? 'wow' : 'focus');
      const h = this.v4.copy(this.hand(t, 0)).add(this.hand(t, 1)).multiplyScalar(0.5), b = this.bagAt(this.phi, p);
      this.tie(t, h, this.v3.set(b.x, b.y, b.z));
      return;
    }
    // it is off: the thrower turns out of it and looks after the bag
    const f = this.fly, look = f ? Math.PI / 2 - f.a : Math.PI / 2;
    fig.root.position.set(0, Y, 0); fig.root.rotation.y += wrapAngle(look - fig.root.rotation.y) * Math.min(1, 9 * dt);
    const arms = { ...POSES.stand(tt), shL: 2.6, shR: 2.6, elL: 0.1, elR: 0.1, lean: -0.2, head: -0.2 }, look2 = { ...POSES.stand(tt), shL: 2.3, elL: 1.9, abL: 0.5 };
    fig.setPose(P === 'landed' && this.marks.at(-1) === this.best ? POSES.cheer(tt) : P === 'foul' ? { ...POSES.stand(tt), head: 0.45, lean: 0.2, shL: 0.3, shR: 0.3 } : blendPose(arms, look2, P === 'fly' ? clamp(this.t * 2 - 0.6, 0, 1) : 1));
    fig.setExpression(P === 'foul' ? 'sad' : 'happy');
    if (!f) return;
    const down = f.u >= 1, x = f.x ?? f.x0, y = f.y ?? f.y0, z = f.z ?? f.z0, cx = Math.cos(f.a), cz = Math.sin(f.a);
    if (!down) {     // on its way, its string and tag behind it
      const b = this.v3.set(x, y + 1.5, z), a = this.v4.set(x - cx * 9, y + 1.5 - 9 * (0.5 - f.u * 1.2) + Math.sin(tt * 18) * 0.8, z - cz * 9);
      this.tie(t, a, b); t.tag.rotation.set(tt * 9, tt * 7, 0);
      if (dt > 0 && !f.net) this.particles.emit(x, y, z, { n: 1, spread: 1, up: 0, color: 0xffffff, size: 0.8, life: 0.45, alpha: 0.4, grav: 0 });
    } else if (f.cup) { t.string.visible = false; t.bag.position.set(x, TOP + 6.4, z); t.bag.quaternion.identity(); t.tag.position.set(x - 6.2, TOP + 7.6, z); t.tag.rotation.set(0, -Math.PI / 2, 0); } else {
      const yy = f.net ? TOP + 0.9 + Math.max(0, 7 - 60 * this.t * this.t) : TOP + 0.9;
      this.tie(t, this.v4.set(x - cx * 12, yy - 0.5, z - cz * 12), this.v3.set(x - cx * 3, yy, z - cz * 3)); t.tag.rotation.set(-Math.PI / 2, 0, f.a);
    }
  }

  camera(dt, tt) {
    const P = this.phase, f = this.fly, wide = this.ctx.R.camera.aspect > 1.2;
    if (P === 'attract' || P === 'ready') this.view({ x: 2, y: 7.5, z: 0, yaw: -Math.PI / 2 - 0.12 + Math.sin(tt * 0.2) * 0.1, pitch: 0.16, d: 44, fov: 42 }, 0);
    else if ((P === 'fly' && !f.net) || P === 'landed') {
      const l = P === 'landed', x = f.x ?? f.x0, y = f.y ?? f.y0, z = f.z ?? f.z0; this.view({ x: x + (l ? 0 : 12), y: l ? 6 : Math.max(8, y * 0.8), z: z * (l ? 1 : 0.8), yaw: -Math.PI / 2 + (l ? 0.35 : 0), pitch: l ? 0.42 : 0.34, d: l ? 62 : 92, fov: 46 }, { all: 3, x: 6, y: 5 }, dt);
    } else this.view({ x: wide ? 4 : -3, y: 5, z: 0, yaw: -Math.PI / 2, pitch: 0.58, w: 33, fov: 46 }, 4, dt);
    this.ctx.R.setFocus(0.5, 0.5, 0.8);
  }
}

export default {
  id: 'hammer', name: 'Hammer throw', season: 'Summer', better: 'higher',
  how: [{ g: 'circle', text: '<b>Draw circles</b> with your thumb. Faster is further.' }, { g: 'release', text: '<b>Let go</b> when the tea bag is on the gold.' }],
  goal: 'Three throws. A cup of tea is worth 10 m',
  models: ['garden', 'home', 'kitchen', 'bath'],
  loading: 'Pouring the tea…',
  create: (ctx) => new Hammer(ctx),
};
