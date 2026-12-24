// Hurdles. The runner runs by itself; all you do is jump. A tap clears a pencil on two dominoes, holding on
// carries you over the high red ones and over two in a row. Anybody can jump early. Jumping at the last
// moment is what makes you fast.
import * as THREE from '../../vendor/three.bundle.js';
import { Runner } from './sprint.js';
import { REST, blendPose, POSES } from '../figurine.js';
import { FINISH, LANE } from '../stages/sprint.js';
import { clamp, damp } from '../play.js';

const DOM_H = 4.8, PENCIL_R = 0.38, BASE = 2;     // a domino on end; the red block under a high one
const MAX = 14;                                     // hurdles in a lane, at most
const V0 = 22, VMAX = 34;
const PAR = [12.2, 11.0, 10.2, 9.75, 9.55];
// the jump: up at JV, light while the finger stays down (at most HOLD seconds), then heavy
const JV = 27, G_HOLD = 60, G_FALL = 130, HOLD = 0.25;
const NEED = { low: [1.7, 0.8], high: [3.4, 2.4] }; // how high the runner must be: clean, or just a clip
const LAST = 0.11;                                  // the last moments (in seconds) that still work are perfect
const LEAP = { ...REST, lean: 0.6, head: 0.15, hipL: 1.5, kneeL: 0.12, ankL: 0.25, hipR: -0.3, kneeR: 1.7, spR: 0.6, ankR: 0.4, shR: 1.35, elR: 0.35, abR: 0.15, shL: -0.7, elL: 1.0, abL: 0.3 };

class Hurdles extends Runner {
  par0() { return this.at(PAR); }
  gap0() { return 0.42; }

  async build() {
    await super.build();
    const { kit: K } = this.ctx, n = MAX * 4;
    this.row = []; this.pencils = [];
    const dc = K.TX.makeCanvas(64, 128), d = dc.getContext('2d');
    d.fillStyle = '#18181a'; d.fillRect(0, 0, 64, 128);
    d.fillStyle = '#f4f1ea'; d.fillRect(8, 62, 48, 4);
    const pip = (x, y) => { d.beginPath(); d.arc(x, y, 6, 0, Math.PI * 2); d.fill(); };
    pip(32, 32); pip(18, 18); pip(46, 46);
    pip(18, 82); pip(46, 82); pip(18, 110); pip(46, 110); pip(32, 96);
    const many = (geo, mat, count, shadow = true) => {
      const m = new THREE.InstancedMesh(geo, mat, count);
      m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
      K.group.add(m); return m;
    };
    this.dominoes = many(new K.RoundedBoxGeometry(0.9, DOM_H, 2.4, 2, 0.2), new THREE.MeshPhysicalMaterial({ map: K.TX.toTexture(dc, { wrap: false }), roughness: 0.25, clearcoat: 0.7 }), n * 2);
    this.blocks = many(new K.RoundedBoxGeometry(2.4, BASE, 2.8, 2, 0.25), K.paint(0xe0342b, { roughness: 0.4 }), n * 2);
    // a pencil: yellow body, metal ferrule, pink eraser, sharpened tip
    const L = 7.2, cyl = (len, r, seg = 6) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
    this.pencilMesh = many(K.merge([
      { geo: cyl(L, PENCIL_R), color: 0xf2c230 },
      { geo: cyl(0.5, PENCIL_R * 1.02, 10), color: 0xc8ccd2, pos: [0, 0, L / 2 + 0.25] },
      { geo: cyl(0.6, PENCIL_R * 0.98, 10), color: 0xf08aa3, pos: [0, 0, L / 2 + 0.8] },
      { geo: new THREE.ConeGeometry(PENCIL_R, 1.1, 6).rotateX(-Math.PI / 2), color: 0xe9c89a, pos: [0, 0, -L / 2 - 0.55] },
      { geo: new THREE.ConeGeometry(PENCIL_R * 0.36, 0.4, 6).rotateX(-Math.PI / 2), color: 0x3a3634, pos: [0, 0, -L / 2 - 0.92] },
    ]), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.4 }), n);
    // the take-off strips in the player's lane: green where a jump works, gold at the last moment
    const strip = (color, opacity) => many(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), MAX, false);
    this.green = strip(0x4be07f, 0.5); this.gold = strip(0xffc21a, 0.9);
    this.green.renderOrder = 2; this.gold.renderOrder = 3;
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p3 = new THREE.Vector3(); this.s3 = new THREE.Vector3();
  }

  reset() {
    super.reset();
    this.trail = [];
    // the row: easy ones first, then high ones and doubles mixed in, never the same twice
    const lv = this.lv, r = this.r;
    this.row = [];
    for (let x = 44, k = 0; x < FINISH - 14 && this.row.length < MAX - 1; k++) {
      const u = r(), odd = k < 2 ? 0 : 0.34 + 0.09 * lv;
      const kind = u < odd * 0.55 ? 'high' : u < odd ? 'twin' : 'low';
      this.row.push({ x, kind });
      x += (kind === 'low' ? 26 : 31) + r() * (lv > 1.5 ? 12 : 8) - Math.min(3, lv);
    }
    this.pencils = [];
    const dom = [], blk = [];
    for (const ru of this.runners) {
      this.row.forEach((h, k) => {
        const y0 = h.kind === 'high' ? BASE : 0;
        for (const dx of h.kind === 'twin' ? [0, 7.5] : [0]) {
          for (const s of [-1, 1]) {
            dom.push([h.x + dx, y0 + DOM_H / 2, ru.z + s * 3.9, (r() - 0.5) * 0.12]);
            if (y0) blk.push([h.x, BASE / 2, ru.z + s * 3.9, (r() - 0.5) * 0.1]);
          }
          this.pencils.push({ x: h.x + dx, z: ru.z, y0: y0 + DOM_H + PENCIL_R, ru, k, t: -1, spin: 0, dx: 0 });
        }
      });
      // one of the rivals is not that tidy
      ru.clipsAt = ru.me ? -1 : r() < 0.6 ? 1 + Math.floor(r() * this.row.length) : -1;
      Object.assign(ru, { next: 0, vy: 0, hold: 0, leapT: 0, q: 0 });
    }
    const put = (m, list) => { m.count = list.length; list.forEach(([x, y, z, ry], i) => { this.e.set(0, ry, 0); this.m4.compose(this.p3.set(x, y, z), this.q.setFromEuler(this.e), this.s3.set(1, 1, 1)); m.setMatrixAt(i, this.m4); }); m.instanceMatrix.needsUpdate = true; };
    put(this.dominoes, dom); put(this.blocks, blk);
    this.pencilMesh.count = this.pencils.length;
    this.pencils.forEach((p, i) => this.placePencil(p, i));
    this.pencilMesh.instanceMatrix.needsUpdate = true;
    this.green.count = this.gold.count = this.row.length;
    this.flow = 0; this.clean = 0; this.perfects = 0; this.falls = 0; this.strips();
  }
  // the strips are as long as the jump at the speed the runner has now
  strips() {
    const v = Math.max(20, this.me.v), z = this.me.z;
    this.row.forEach((h, i) => {
      const [a, b] = this.zone(h, v), g = a + this.win(LAST), hide = i < this.me.next ? 0 : 1;
      const set = (m, t0, t1) => { this.m4.makeScale((t1 - t0) * v, 1, (LANE - 1.6) * hide); this.m4.setPosition(h.x - ((t0 + t1) / 2) * v, 0.07, z); m.setMatrixAt(i, this.m4); };
      set(this.green, g, b); set(this.gold, a, g);
    });
    this.green.instanceMatrix.needsUpdate = this.gold.instanceMatrix.needsUpdate = true;
  }
  // when to take off, in seconds before the pencil: [last moment, first moment], from the jump above
  zone(h, v = Math.max(20, this.me.v)) { return h.kind === 'high' ? [0.155, 0.46] : h.kind === 'twin' ? [0.07, Math.max(0.24, 0.57 - 7.5 / v)] : [0.07, 0.37]; }

  placePencil(p, i) {
    const t = clamp(p.t, 0, 1);
    this.e.set(p.spin * t, p.dx * 0.25 * t, 0);
    const y = p.t < 0 ? p.y0 : p.y0 * (1 - t * t) + PENCIL_R * t * t;
    this.m4.compose(this.p3.set(p.x + p.dx * t, y, p.z), this.q.setFromEuler(this.e), this.s3.set(1, 1, 1));
    this.pencilMesh.setMatrixAt(i, this.m4);
  }
  knock(ru, k, hard) {
    for (const p of this.pencils) if (p.ru === ru && p.k === k && p.t < 0) { p.t = 0; p.spin = (hard ? 4 : 2.5) * (Math.random() < 0.5 ? -1 : 1); p.dx = hard ? 5 : 3; }
    if (Math.abs(ru.x - this.me.x) < 60) this.ctx.sound.clack();
  }

  off({ q, tap }) {
    this.me.v = 15 + q * 3; this.flow = 0.12 + q * 0.1;
    void tap;
    this.ctx.hud.hint('tap', 'Tap to jump, as late as you dare');
  }

  race(dt, now, evs) {
    const ru = this.me, { hud, sound, buzz, stick } = this.ctx;
    for (const e of evs) {
      if (e.k === 'down' && ru.downT <= 0) { if (ru.air) ru.want = now; else this.leap(ru, now); }
      if (e.k === 'up' && !stick.down) ru.hold = 0;
    }
    if (ru.air) {
      ru.leapT += dt;
      const light = ru.hold > 0 && stick.down;
      ru.hold -= dt;
      ru.vy -= (light ? G_HOLD : G_FALL) * dt; ru.y += ru.vy * dt;
      if (ru.y <= 0) {
        ru.y = 0; ru.vy = 0; ru.air = false; sound.step(1.4);
        this.particles.emit(ru.x, 0.3, ru.z, { n: 6, spread: 5, up: 3, color: 0xffffff, size: 0.7, life: 0.35, grav: 9 });
        // a press just before landing counts
        if (ru.want && now - ru.want < 0.14 && stick.down) this.leap(ru, now);
        ru.want = null;
      }
    }
    // over (or into) the next pencil
    const h = this.row[ru.next];
    if (h && !ru.crossed && ru.x >= h.x) this.cross(ru, h);
    if (h && ru.crossed && ru.x >= h.x + (h.kind === 'twin' ? 7.5 : 0)) {
      if (h.kind === 'twin' && ru.y < NEED.low[1] && ru.downT <= 0 && ru.crossed !== 'down') this.trip(ru, h, ru.y > 0.2);
      else if (ru.crossed === 'clean') {
        this.clean++; this.trail.push(`${h.kind} ${ru.eta?.toFixed(2)}${ru.q === 2 ? 'P' : 'g'}`);
        if (ru.q === 2) { this.perfects++; this.flow += (1.04 - this.flow) * 0.36; this.hit(2, ['Perfect!', 'So late!', 'Wow!', 'Flying!'][this.clean % 4], { dur: 0.7, punch: 0.06 }); ru.v += 3; } else { this.flow += (0.55 - this.flow) * 0.3; this.hit(1); }
        hud.combo(this.streak);
      }
      ru.next++; ru.crossed = false;
      const nx = this.row[ru.next];
      if (nx && nx.kind !== 'low') hud.hint('hold', nx.kind === 'high' ? 'High one: hold it' : 'Two in a row: hold it');
      else hud.hint(ru.next < 3 ? 'tap' : '', 'Tap to jump, as late as you dare');
    }
    if (ru.downT > 0) { ru.downT -= dt; ru.v = damp(ru.v, 0, 9, dt); if (ru.downT <= 0) { ru.v = 9; buzz('tick'); } } else {
      const want = V0 + (VMAX - V0) * clamp(this.flow, 0, 1.05);
      ru.v = damp(ru.v, want, ru.v > want ? 0.9 : 2.4, dt);
    }
    // the feet between the jumps
    const st = Math.floor((ru.x + 1) / 5.7);
    if (!ru.air && ru.downT <= 0 && st !== this.lastStep) { this.lastStep = st; sound.step(0.7); }
    ru.x += ru.v * dt;
  }
  leap(ru, now) {
    ru.air = true; ru.vy = JV; ru.y = 0.01; ru.hold = HOLD; ru.leapT = 0; ru.want = null; ru.t0 = now;
    const h = this.row[ru.next], eta = h ? (h.x - ru.x) / Math.max(10, ru.v) : 9;
    ru.q = h && eta > 0 && eta < this.zone(h)[0] + this.win(LAST) ? 2 : 1;
    ru.eta = eta;
    this.ctx.sound.blipAt(520, 0.05);
    this.particles.emit(ru.x, 0.3, ru.z, { n: 5, spread: 5, up: 4, color: 0xffffff, size: 0.7, life: 0.35, grav: 9 });
  }
  cross(ru, h) {
    const [clean, clip] = NEED[h.kind === 'high' ? 'high' : 'low'], k = this.ctx.easy ? 0.75 : 1;
    if (ru.y >= clean * k) ru.crossed = 'clean';
    else this.trip(ru, h, ru.y >= clip * k);
  }
  trip(ru, h, clip) {
    this.knock(ru, ru.next, !clip); this.trail.push(`${h.kind} ${ru.air ? ru.eta?.toFixed(2) : 'no jump'} ${clip ? 'clip' : 'crash'}`);
    ru.crossed = 'down';
    if (clip) { this.flow *= 0.6; ru.v *= 0.72; ru.stumbleT = 0.4; this.miss('Clipped it', { dur: 0.7 }); } else {
      this.flow = 0.05; ru.downT = 0.75; ru.v *= 0.5; ru.y = 0; ru.vy = 0; ru.air = false; this.falls++;
      this.miss('Crash!', { big: true, dur: 0.8, shake: 1 }); this.ctx.sound.thump(0.8);
    }
  }
  note() {
    const n = this.row.length;
    this.jot(`jumped so many seconds before: ${this.trail.join(', ')}`);
    return this.clean === n ? `All ${n} clean, ${this.perfects} perfect` : `${this.clean} of ${n} clean, ${this.perfects} perfect`;
  }

  // the rivals: over every pencil on the way, with the odd clip
  moveRivals(t, dt) {
    super.moveRivals(t, dt);
    for (const ru of this.runners) {
      if (ru.me) continue;
      const h = this.row[ru.next];
      ru.y = 0; ru.air = false;
      if (!h) continue;
      const end = h.x + (h.kind === 'twin' ? 7.5 : 0), a = h.x - 5.5, b = end + 5.5;
      if (ru.x > a) { const u = (ru.x - a) / (b - a); ru.air = u < 1; ru.leapT = u * 0.4; ru.y = Math.max(0, 4 * u * (1 - u)) * (h.kind === 'high' ? 5 : 2.7); }
      if (ru.x > h.x && ru.next === ru.clipsAt) { this.knock(ru, ru.next, false); ru.clipsAt = -1; ru.stumbleT = 0.3; }
      if (ru.x > b) ru.next++;
    }
  }

  runnerPose(ru, pose) {
    ru.fig.ground = !ru.air && ru.downT <= 0;
    if (ru.downT > 0) { ru.fig.setExpression('sad'); return blendPose(POSES.heap(), pose, clamp(1 - ru.downT / 0.25, 0, 1)); }
    return ru.air ? blendPose(pose, LEAP, clamp(ru.leapT / 0.09, 0, 1) * clamp(ru.y / 1.2, 0.2, 1)) : pose;
  }

  frame(dt, real) {
    for (const ru of this.runners) if (ru.finished || this.phase === 'attract') { ru.y = 0; ru.fig.ground = true; }
    super.frame(dt, real);
    let moved = false;
    this.pencils.forEach((p, i) => { if (p.t >= 0 && p.t < 1) { p.t += dt / 0.45; this.placePencil(p, i); moved = true; } });
    if (moved) this.pencilMesh.instanceMatrix.needsUpdate = true;
    this.strips();
    this.green.visible = this.gold.visible = this.phase !== 'over' && this.phase !== 'done';
  }
  camera(dt, tt) {
    if (this.phase !== 'race' && this.phase !== 'count') { super.camera(dt, tt); return; }
    // a little from the side, so the gap to the next pencil can be judged
    const ru = this.me, k = clamp(ru.v / VMAX, 0, 1);
    this.view({ x: ru.x + 14 + k * 5, y: 4 + ru.y * 0.15, z: ru.z - 4, yaw: -Math.PI / 2 + 0.42, pitch: 0.34, d: 50, fov: 44 + k * 10 }, { all: 3, x: 14, y: 6 }, dt);
    this.ctx.R.setFocus(0.42, 0.42, 0.7);
  }
}

export default {
  id: 'hurdles', name: 'Hurdles', season: 'Summer', better: 'lower',
  how: [{ g: 'tap', text: '<b>Tap</b> to jump. The later you jump, the faster you get.' }, { g: 'hold', text: '<b>Hold</b> for the high red ones and for two in a row.' }],
  goal: 'Over the pencils, first to the tape',
  loading: 'Balancing pencils on dominoes…',
  create: (ctx) => new Hurdles(ctx),
};
