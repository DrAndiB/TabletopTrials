// Bobsled: one run down the poster tubes, against the clock and the see-through sled of the best rival. The sled
// swings up the outside of a bend by itself; slide a finger to move it across the tube. Gold strips give a push,
// one after the other faster and faster, toys left lying in the tube take it away, and the rim brakes.
import * as THREE from '../../vendor/three.bundle.js';
import { AtticStage } from '../stages/bobsled.js';
import { stepSled, phiStar, RUN, LIP, PUSH, RT } from './bobsled-track.js';
import { POSES, REST } from '../figurine.js';
import { ORD, clamp, damp, lerp } from '../play.js';

const PAR = [24.4, 22.4, 21.2, 20.4, 20.1];
const STRIP = { half: 4.2, w: 0.34 }, TOY = 0.36;     // half a strip's length, how far off its middle still counts (rad)
const VRUN = 17;                                      // pushing the sled off
const COL = [0xe23b2e, 0x3d7bd9, 0x2fae5a, 0x8a55c9];

class Bobsled extends AtticStage {
  async build() {
    await super.build();
    const { kit: K } = this.ctx;
    // the strips: gold tape with chevrons, bent to the tube
    const c = K.TX.makeCanvas(128, 256), g = c.getContext('2d');
    g.fillStyle = '#ffb800'; g.fillRect(0, 0, 128, 256);
    g.strokeStyle = '#fff6d0'; g.lineWidth = 17; g.lineJoin = 'round';
    for (let k = 0; k < 4; k++) { const y = 34 + k * 64; g.beginPath(); g.moveTo(18, y + 26); g.lineTo(64, y - 14); g.lineTo(110, y + 26); g.stroke(); }
    const tex = K.TX.toTexture(c, { wrap: false });
    this.stripMat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffa800, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
    // toys: a brick with studs, a marble, a cotton reel
    const brick = K.merge([{ geo: new K.RoundedBoxGeometry(2.6, 1.7, 3.6, 2, 0.15), color: 0xffffff, pos: [0, 0.85, 0] }, ...[-0.85, 0.85].map((z) => ({ geo: new THREE.CylinderGeometry(0.62, 0.62, 0.45, 14), color: 0xffffff, pos: [0, 1.9, z] }))]);
    const reel = K.merge([{ geo: new THREE.CylinderGeometry(1.5, 1.5, 0.45, 20), color: 0xe9d3a8, pos: [0, 0.22, 0] }, { geo: new THREE.CylinderGeometry(1.5, 1.5, 0.45, 20), color: 0xe9d3a8, pos: [0, 2.6, 0] }, { geo: new THREE.CylinderGeometry(1.15, 1.15, 2.2, 20), color: 0xffffff, pos: [0, 1.4, 0] }]);
    const ball = new THREE.SphereGeometry(1.5, 22, 16).translate(0, 1.5, 0);
    this.toyGeo = [brick, reel, ball];
    this.toyMat = COL.map((col) => new THREE.MeshPhysicalMaterial({ color: col, vertexColors: true, roughness: 0.3, clearcoat: 0.6 }));
    this.ballMat = COL.map((col) => new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.1, clearcoat: 1 }));
    this.items = [];
    this.f = {};
    this.sl = this.fresh(); this.gs = null;
    // how a run without strips or mistakes goes: distance every 0.05 s, for the rivals
    const q = this.fresh(); q.s = PUSH; q.v = VRUN + 8;
    this.nom = Array.from({ length: 30 }, (_, i) => (PUSH * i) / 30);
    while (q.s < this.track.finishS + 40) { for (let k = 0; k < 6; k++) stepSled(this.track, q, 1 / 120, 0); this.nom.push(q.s); }
    const k = this.nom.findIndex((s) => s >= this.track.finishS); this.nomT = (k - 1 + (this.track.finishS - this.nom[k - 1]) / (this.nom[k] - this.nom[k - 1])) * 0.05;
  }
  fresh() { return { s: 5, v: 0, phi: 0, boost: 0, spin: 0, inside: false, jump: 0, anim: 0 }; }
  // where a rival with this time is after t seconds, and when they pass s
  rivalAt(value, t) { const u = Math.max(0, (t * this.nomT) / value / 0.05), i = Math.min(this.nom.length - 2, Math.floor(u)); return i >= this.nom.length - 2 ? this.nom[this.nom.length - 1] : lerp(this.nom[i], this.nom[i + 1], u - i); }
  rivalWhen(value, s) { let k = this.nom.findIndex((x) => x >= s); if (k < 1) k = 1; return ((k - 1 + (s - this.nom[k - 1]) / Math.max(1e-3, this.nom[k] - this.nom[k - 1])) * 0.05 * value) / this.nomT; }

  // a patch of tape bent to the tube round the angle phi
  patch(s, phi, half, w) {
    const pos = [], uv = [], idx = [], f = {}, n = 6, m = 5;
    for (let k = 0; k <= m; k++) {
      this.frameAt(s - half + (2 * half * k) / m, f);
      for (let j = 0; j <= n; j++) {
        const a = phi - w + (2 * w * j) / n, sa = Math.sin(a), ca = Math.cos(a), r = RT - 0.08;
        pos.push(f.c.x + r * (sa * f.r.x - ca * f.u.x), f.c.y + r * (sa * f.r.y - ca * f.u.y), f.c.z + r * (sa * f.r.z - ca * f.u.z)); uv.push(j / n, k / m);
      }
    }
    for (let k = 0; k < m; k++) for (let j = 0; j < n; j++) { const a = k * (n + 1) + j, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  lay() {
    const G0 = this.ctx.kit.group;
    for (const it of this.items) { it.mesh.removeFromParent(); if (it.strip) it.mesh.geometry.dispose(); }
    this.items = [];
    const end = this.track.finishS - 24, gap = this.at([36, 33, 30, 28]), swing = this.at([0.6, 0.78, 0.92, 1]), toys = this.at([0.35, 0.55, 0.75, 0.9]);
    let o = 0, k = 0;
    const phiAt = (s, off) => clamp(phiStar(this.track, s, lerp(30, 42, s / end)) + off, -1.12, 1.12);
    for (let s = PUSH + 34; s < end; s += gap * (0.85 + this.r() * 0.3), k++) {
      // the strips swing from side to side, never further than a hand can follow
      const was = o; o = clamp(o + (this.r() < 0.5 ? -1 : 1) * swing * (0.55 + this.r() * 0.75), -0.95, 0.95); if (Math.abs(o - was) < 0.3) o = -was * 0.8 || 0.5;
      const phi = phiAt(s, o), mesh = new THREE.Mesh(this.patch(s, phi, STRIP.half, 0.3), this.stripMat);
      mesh.receiveShadow = true; G0.add(mesh);
      this.items.push({ strip: true, s, phi, mesh, state: 0 });
      // a toy beside the strip, or on the straight way to it
      if (k > 0 && this.r() < toys) {
        const near = this.r() < 0.5, ts = near ? s : s - gap * 0.45, tp = phiAt(ts, near ? o + (o > 0 ? -1 : 1) * (0.85 + this.r() * 0.3) : (was + o) / 2 + (this.r() < 0.5 ? -1 : 1) * 0.55);
        if (Math.abs(tp - phi) > 0.68 || !near) this.toy(ts, tp);
      }
    }
    this.nStrips = this.items.filter((i) => i.strip).length;
    this.items.sort((a, b) => a.s - b.s);
  }
  toy(s, phi) {
    const k = Math.floor(this.r() * 3), col = Math.floor(this.r() * 4), mesh = new THREE.Mesh(this.toyGeo[k], k === 2 ? this.ballMat[col] : this.toyMat[col]);
    mesh.castShadow = true; mesh.matrixAutoUpdate = false; mesh.matrix.copy(this.sledPlace({ s, phi }, this.f, 0.1)); mesh.matrixWorldNeedsUpdate = true;
    this.ctx.kit.group.add(mesh);
    this.items.push({ strip: false, s, phi, mesh, state: 0, col: COL[col] });
  }

  reset() {
    this.setMarks(this.at(PAR), 0.55, (v) => `${v.toFixed(2)} s`, { better: 'lower' });
    this.sl = this.fresh(); this.got = 0; this.hitN = 0; this.scraped = 0; this.offs = []; this.next = 0; this.splitN = 0; this.streak = 0; this.early = false; this.time = null; this.lastPlace = null;
    this.lay();
    // the best rival comes along as a see-through sled
    this.ghost = this.crews.filter((c) => !c.me).sort((a, b) => a.c.value - b.c.value)[0];
    if (!this.gs) {
      this.gs = this.buildSled(this.ctx.kit, this.ghost.c); this.ctx.kit.group.add(this.gs);
      const m = this.gs.children[0]; m.material.transparent = true; m.material.opacity = 0.42; m.material.depthWrite = false; m.material.vertexColors = false; m.material.color.set(0x8fd4ff); m.material.emissive.set(0x2a5f80); m.castShadow = false;
    }
    this.gphi = 0;
    this.cut();
  }
  start() { this.beginCount(); }

  update(dt) {
    this.t += dt;
    const evs = this.ctx.presses(), now = this.ctx.time(), sl = this.sl, { hud, sound, stick, buzz } = this.ctx;
    if (this.phase === 'count') {
      const go = this.countdown(evs);
      if (go) { this.to('push'); this.startT = this.gone; sl.v = 9 + go.q * 4; hud.hint('slide', 'Slide to steer onto the gold strips'); }
      return;
    }
    if (this.phase === 'push') {
      sl.v = damp(sl.v, VRUN + 8, 1.4, dt); sl.s += sl.v * dt;
      if (sl.s > PUSH - 9 && !sl.inside) { sl.inside = true; sound.boing(0.5); }
      if (sl.s >= PUSH) { this.to('run'); stick.anchor(); sound.whoosh(0.8); buzz('go'); }
    } else if (this.phase === 'run') {
      const steer = stick.steer(), s0 = sl.s;
      this.steerS = damp(this.steerS || 0, steer, 12, dt);
      stepSled(this.track, sl, dt, steer);
      sl.spin = damp(sl.spin, 0, 3.2, dt);
      while (this.next < this.items.length && this.items[this.next].s < sl.s + (this.items[this.next].strip ? 0 : 3)) this.meet(this.items[this.next++]);
      if (sl.scrape) { this.scraped += dt; this.scr = (this.scr || 0) - dt; if (this.scr <= 0) { this.scr = 0.18; sound.clack(Math.sign(sl.phi) * 0.5); buzz('tick'); this.shake(0.3); this.streak = 0; } }
      const t = now - this.startT;
      if (this.splitN < this.splitS.length && sl.s >= this.splitS[this.splitN]) {
        const d = t - (sl.s - this.splitS[this.splitN]) / (sl.v + sl.boost) - this.rivalWhen(this.ghost.c.value, this.splitS[this.splitN]); this.splitN++;
        hud.say(`${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`, d < 0 ? 'green' : 'red', { big: true, dur: 1, sub: d < 0 ? 'in front' : 'behind' }); sound.blipAt(d < 0 ? 990 : 420, 0.12);
      }
      if (sl.s >= this.track.finishS) {
        this.time = t - (sl.s - this.track.finishS) / (sl.v + sl.boost);
        this.to('over'); const place = this.crews.filter((c) => !c.me && c.c.value < this.time).length;
        hud.hint(''); hud.combo(0);
        hud.say(place === 0 ? 'First!' : ORD[place], place === 0 ? 'gold' : 'white', { big: true, dur: 1.3, sub: `${this.time.toFixed(2)} s` });
        sound.climb(place); buzz('good'); this.ctx.slow(0.35, 0.6); this.punch(0.1);
      }
    } else if (this.phase === 'over' || this.phase === 'done') {
      sl.boost = damp(sl.boost, 0, 3, dt); sl.v = damp(sl.v, 0, 1.5, dt); sl.phi = damp(sl.phi, 0, 3, dt); sl.spin = damp(sl.spin, 0, 3, dt); sl.scrape = false;
      sl.s = Math.min(this.track.len - 8, sl.s + (sl.v + sl.boost) * dt);
      if (this.phase === 'over' && this.t > 1.7) this.jot(`strips ${this.got} of ${this.nStrips}, off by ${this.offs.join(' ')}; toys hit ${this.hitN}; scraped ${this.scraped.toFixed(1)} s`);
      if (this.phase === 'over' && this.t > 1.7) this.done(this.time, `${this.got} of ${this.nStrips} gold strips${this.hitN ? `, ${this.hitN} toy${this.hitN > 1 ? 's' : ''} hit` : ''}`);
    }
  }
  meet(it) {
    const sl = this.sl, { hud, sound, buzz } = this.ctx, d = Math.abs(sl.phi - it.phi);
    if (it.strip) {
      this.offs.push((sl.phi - it.phi).toFixed(2));
      if (d < this.win(1) * STRIP.w) {
        it.state = 1; this.got++; this.streak++;
        sl.boost = Math.min(RUN.max, sl.boost + RUN.boost * (0.8 + Math.min(4, this.streak) * 0.08));
        sound.hit(2, this.streak); sound.whoosh(0.5); buzz('good'); this.punch(0.05); this.bestStreak = Math.max(this.bestStreak, this.streak);
        hud.combo(this.streak); if (this.streak === 5) { hud.say('Flying!', 'gold', { big: true, dur: 0.8 }); hud.hint(''); }
      } else { it.state = -1; this.streak = 0; hud.combo(0); }
    } else if (d < TOY * (this.ctx.easy ? 0.75 : 1)) {
      it.state = 1; this.hitN++; sl.v *= RUN.hit; sl.boost *= 0.3; sl.spin = (sl.phi > it.phi ? 1 : -1) * 1.1;
      it.fly = { t: 0, m: it.mesh.matrix.clone(), side: sl.phi > it.phi ? -1 : 1 };
      this.miss('Ouch!', { dur: 0.6, shake: 1 }); sound.slam(true);
      this.particles.emit(this.tmp.b.x, this.tmp.b.y + 1, this.tmp.b.z, { n: 16, spread: 16, up: 12, color: it.col, size: 0.8, life: 0.6, grav: 30 });
    }
  }

  frame(dt, real) {
    const { hud, sound } = this.ctx, tt = this.ctx.time(), P = this.phase, sl = this.sl, v = sl.v + sl.boost, live = P === 'push' || P === 'run' || P === 'over';
    this.excite = P === 'run' ? 0.6 : P === 'over' ? 0.8 : 0.15;
    this.ambient(dt, tt);
    this.stripMat.emissiveIntensity = 0.5 + 0.25 * Math.sin(tt * 7);
    for (const c of this.crews) {
      if (c.me && P !== 'attract') continue;
      const w = tt + c.idle; c.fig.ground = true; c.fig.setExpression('happy');
      c.fig.setPose((Math.floor(w / 3) % 3) === 1 ? POSES.wave(w) : P === 'over' ? POSES.cheer(w) : POSES.stand(w));
    }
    if (P !== 'attract') this.poseSled(tt, dt);
    for (const it of this.items) if (it.fly) {
      // a toy knocked out of the tube
      const f = it.fly; f.t += dt; const m = this.tmp.m.makeTranslation(f.side * f.t * 26, f.t * 24 - f.t * f.t * 40, 0).premultiply(f.m).multiply(new THREE.Matrix4().makeRotationZ(f.t * 9));
      it.mesh.matrix.copy(m); it.mesh.matrixWorldNeedsUpdate = true; it.mesh.visible = f.t < 1.4;
    }
    const t = this.gone == null ? 0 : tt - this.gone;
    if (this.gs) {
      const on = live && this.ghost; this.gs.visible = !!on;
      if (on) {
        const s = Math.min(this.track.len - 14, this.rivalAt(this.ghost.c.value, t)), next = this.items.find((i) => i.strip && i.s > s);
        this.gphi = damp(this.gphi, next ? lerp(phiStar(this.track, s, 36), next.phi, clamp(1 - (next.s - s) / 30, 0, 1)) : 0, 5, dt);
        this.gs.matrix.copy(this.sledPlace({ s: Math.max(5, s), phi: this.gphi }, this.f)); this.gs.matrixWorldNeedsUpdate = true;
        const d = s - sl.s; this.gs.children[0].material.opacity = Math.abs(d) < 11 ? 0.16 : 0.45;
      }
    }
    if (live) {
      hud.num(P === 'over' ? this.time.toFixed(2) : t.toFixed(1), P === 'run' ? `${Math.max(0, Math.round((1 - sl.s / this.track.finishS) * 100))}% to go` : '');
      const rows = this.crews.map((c) => ({ c: c.c, me: c.me, s: c.me ? (this.time != null ? 1e6 - this.time : sl.s) : t >= c.c.value ? 1e6 - c.c.value : this.rivalAt(c.c.value, t), text: c.me ? (this.time != null ? this.time.toFixed(2) : null) : t >= c.c.value ? c.c.value.toFixed(2) : null })).sort((a, b) => b.s - a.s);
      hud.ladder(rows.map((r, k) => ({ c: r.c, text: r.text || ORD[k] })));
      const place = rows.findIndex((r) => r.me); if (P === 'run' && this.lastPlace != null && place < this.lastPlace) sound.climb(place); this.lastPlace = place;
    }
    sound.setLoop('hiss', live ? clamp(v / 170, 0, 0.4) + (sl.scrape ? 0.2 : 0) : 0, 1000 + v * 45); sound.setLoop('wind', P === 'run' ? clamp((v - 26) / 80, 0, 0.35) : 0, 500 + v * 12);
    hud.rush(P === 'run' ? clamp((v - 30) / 24, 0, 0.9) : 0);
    this.camera(real, tt);
  }

  poseSled(tt, dt) {
    const sl = this.sl, cr = this.me, fig = cr.fig, m = this.sledPlace(sl, this.f), P = this.phase, f = this.f;
    if (sl.spin) m.multiply(new THREE.Matrix4().makeRotationY(Math.sin(sl.spin * 3) * sl.spin * 0.6));
    cr.sled.matrix.copy(m); cr.sled.matrixWorldNeedsUpdate = true;
    if (fig.root.parent !== cr.sled) cr.sled.add(fig.root);
    fig.root.rotation.set(0, Math.PI / 2, 0);
    if (!sl.inside) {
      sl.anim = (sl.anim + (sl.v / 11.4) * dt) % 1;
      fig.root.position.set(-7.2, 0.1, 0); fig.ground = true;
      const run = P === 'push' ? POSES.run(sl.anim, clamp(sl.v / 24, 0.3, 1)) : POSES.stand(tt);
      fig.setExpression('focus');
      fig.setPose({ ...run, lean: P === 'push' ? 0.9 : 0.4, shL: 1.5, shR: 1.5, elL: 0.3, elR: 0.3, abL: 0.2, abR: 0.2, head: -0.5 });
    } else {
      sl.jump = Math.min(1, sl.jump + dt / 0.28); fig.ground = false;
      const u = sl.jump, sit = { ...REST, y: 0, hipL: 1.55, hipR: 1.55, kneeL: 1.7, kneeR: 1.7 };
      fig.root.position.set(-7.2 + 5.6 * u, 0.1 - 2.1 * u + Math.sin(Math.PI * u) * 3, 0);
      fig.setExpression(P === 'over' ? 'wow' : sl.boost > 10 ? 'wow' : 'focus');
      if (P === 'over' || P === 'done') fig.setPose({ ...sit, shL: 2.8 + 0.2 * Math.sin(tt * 9), shR: 2.8 - 0.2 * Math.sin(tt * 9), abL: 0.4, abR: 0.4, elL: 0.3, elR: 0.3 });
      else fig.setPose({ ...sit, lean: 0.35, roll: clamp((this.steerS || 0) * 0.35, -0.35, 0.35), shL: 1.1, shR: 1.1, elL: 0.6, elR: 0.6, abL: 0.25, abR: 0.25, head: -0.25 });
    }
    // icing sugar off the runners, gold off a strip
    if (dt > 0 && P === 'run' && Math.random() < 0.6) {
      const p = this.tmp.b, hot = sl.boost > 8;
      this.particles.emit(p.x - f.t.x * 4, p.y + 0.3, p.z - f.t.z * 4, { vx: -f.t.x * 4, vz: -f.t.z * 4, spread: sl.scrape ? 6 : 2, up: sl.scrape ? 6 : 2, color: sl.scrape ? 0xffb35c : hot ? 0xffe27a : 0xffffff, size: hot ? 0.7 : 0.5, life: 0.4, alpha: 0.7, grav: 8, n: sl.scrape ? 5 : hot ? 2 : 1 });
    }
  }

  camera(dt, tt) {
    const P = this.phase, sl = this.sl, v = sl.v + sl.boost;
    if (P === 'attract') { const a = this.me.home; const ry = this.me.fig.root.rotation.y; this.view({ x: a.x, y: 5, z: a.z, yaw: ry + 0.35 + Math.sin(tt * 0.2) * 0.15, pitch: 0.16, d: 46, fov: 40 }, 0); this.ctx.R.setFocus(0.42, 0.42, 0.7); return; }
    if (P === 'over' || P === 'done') {
      const p = this.track.at(sl.s);
      this.view({ x: p.x, y: p.y - 1, z: p.z, yaw: Math.PI / 2 + p.h - 0.45, pitch: 0.42, d: 42, fov: 44 }, { all: 2.6, x: 9, y: 9, z: 9 }, dt);
    } else {
      const a = 13 + v * 0.14, p = this.track.at(sl.s + a), b = this.track.at(sl.s + a * 0.75), here = this.track.at(sl.s);
      // the middle of the view sways a little with the sled
      const sw = Math.sin(sl.phi) * RT * 0.35, h = b.h;
      this.view({ x: p.x - Math.sin(h) * -sw, y: lerp(p.y, here.y, 0.4) - 2.5, z: p.z + Math.cos(h) * sw, yaw: -Math.PI / 2 + h, pitch: 0.42, d: 50, fov: 46 + clamp(v - 28, 0, 28) * 0.6 }, P === 'run' || P === 'push' ? { all: 5, x: 16, y: 12, z: 16, yaw: 7 } : 0, dt);
      this.rollS = damp(this.rollS || 0, P === 'run' ? clamp((sl.star || 0) * 0.22, -0.2, 0.2) : 0, 5, dt);
      this.ctx.R.camera.rotateZ(this.rollS);
    }
    this.ctx.R.setFocus(0.45, 0.5, 0.8);
  }
}

export { LIP };
export default {
  id: 'bobsled', name: 'Bobsled', season: 'Winter', better: 'lower',
  how: [{ g: 'slide', text: '<b>Slide</b> to steer. Gold strips give a push, one after the other.' }],
  goal: 'One run, mind the toys and the rim',
  loading: 'Icing the poster tubes…',
  create: (ctx) => new Bobsled(ctx),
};
