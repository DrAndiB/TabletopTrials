// Ski jump: two jumps off the ironing board. Hold to crouch, let go at the edge, then ride the fan's wind: slide up
// and down to stay in the pale stream, which carries you on. Climbing costs speed, so holding the nose up only
// stalls. Let go just before the landing to set down one foot in front of the other.
import * as THREE from '../../vendor/three.bundle.js';
import { LivingRoomStage, OUTRUN_X, TRAY_Y, HILL_Z } from '../stages/skijump.js';
import * as P from './skijump-physics.js';
import { POSES, blendPose } from '../figurine.js';
import { clamp, damp, lerp } from '../play.js';

const JUMPS = 2, PAR = [130, 147, 151.5, 155.5, 158.5], WIDTH = [6, 5, 4, 3.2, 3], SWING = [0.5, 0.65, 0.8, 0.95, 1];
const STYLE = [10, 5, 0, -10];                 // metres for the landing: perfect, good, plain, a fall
const fmt = (m) => `${m.toFixed(1)} m`;

class SkiJump extends LivingRoomStage {
  async build() {
    await super.build();
    const { kit: K } = this.ctx;
    // the wind: a pale band with streaks running along it
    const c = K.TX.makeCanvas(512, 64), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.22, 'rgba(255,255,255,0.30)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.42)'); gr.addColorStop(0.78, 'rgba(255,255,255,0.30)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 64);
    g.lineCap = 'round';
    for (let k = 0; k < 26; k++) { const x = (k * 197) % 512, y = 9 + ((k * 23) % 46), l = 40 + ((k * 61) % 90); g.strokeStyle = `rgba(255,255,255,${0.55 + (k % 4) * 0.12})`; g.lineWidth = 1.5 + (k % 3); for (const o of [0, -512]) { g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + o + l, y); g.stroke(); } }
    this.windTex = K.TX.toTexture(c);
    this.windTex.wrapS = THREE.RepeatWrapping;
    this.windMat = new THREE.MeshBasicMaterial({ map: this.windTex, color: 0x9fe2ff, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, toneMapped: false });
    this.wind = new THREE.Mesh(new THREE.BufferGeometry(), this.windMat);
    this.wind.frustumCulled = false; this.wind.visible = false; this.wind.renderOrder = 4;
    K.group.add(this.wind);
    // the line to beat, and a little flag in everybody's colours where they landed
    this.goldLine = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, HILL_Z * 2 - 1), new THREE.MeshStandardMaterial({ color: 0xffc21a, emissive: 0x6a4a00, roughness: 0.5 }));
    this.goldLine.visible = false; K.group.add(this.goldLine);
    this.run = { s: P.START_S, v: 0, tuck: 0 };
    this.stream = [];
  }

  reset() {
    this.setMarks(this.at(PAR), 6.5, fmt, { step: 0.1 });
    this.best = null; this.n = 0; this.marks = []; this.place = null; this.streak = 0;
    this.toBeat = Math.max(...this.ctx.rivals.map((c) => c.value));
    const x = P.xAtMetres(this.toBeat);
    this.goldLine.visible = true; this.goldLine.position.set(x, this.ground(x) + 0.25, 0); this.goldLine.rotation.z = Math.atan(P.hillSlope(x));
    this.ready(); this.cut();
  }
  ground(x) { return x < OUTRUN_X ? P.hillY(x) : TRAY_Y - 0.5; }
  ready() {
    this.run = { s: P.START_S, v: 0, tuck: 0 }; this.fl = null; this.land = null; this.inWind = 0; this.rode = 0; this.could = 0; this.popped = 'never let go'; this.trim = 0; this.near = false;
    this.judges.forEach((j) => { j.up = 0; });
    this.W = this.at(WIDTH) * (this.ctx.easy ? 1.5 : 1);
    this.stream = P.makeStream(this.r, this.at(SWING));
    this.drawStream();
  }
  drawStream() {
    const pts = this.stream, n = pts.length, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), col = new Float32Array(n * 8), idx = [], H = this.W * 1.05;
    let a = 0;
    pts.forEach(([x, y], k) => {
      const [px, py] = pts[Math.max(0, k - 1)], [qx, qy] = pts[Math.min(n - 1, k + 1)], l = Math.hypot(qx - px, qy - py) || 1, nx = -(qy - py) / l, ny = (qx - px) / l;
      if (k) a += Math.hypot(x - px, y - py);
      pos.set([x + nx * H, y + 3.4 + ny * H, -0.4, x - nx * H, y + 3.4 - ny * H, -0.4], k * 6);
      uv.set([a / 60, 1, a / 60, 0], k * 4);
      const f = clamp(Math.min(k / 8, (n - 1 - k) / 10), 0, 1);
      col.set([1, 1, 1, f, 1, 1, 1, f], k * 8);
      if (k < n - 1) idx.push(k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 1, k * 2 + 2, k * 2 + 3);
    });
    const g = this.wind.geometry;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(idx);
  }
  start() { this.chase(null); this.go(); }
  go() {
    const { hud } = this.ctx;
    this.to('gate');
    hud.num('', '');
    this.showTries();
    hud.hint('hold', 'Hold to crouch and go');
  }
  showTries() { this.ctx.hud.tries(Array.from({ length: JUMPS }, (_, k) => ({ s: k < this.marks.length ? 'done' : k === this.n ? 'now' : '', text: k < this.marks.length ? this.marks[k].toFixed(0) : '' }))); }

  update(dt) {
    this.t += dt;
    const { stick, hud, sound, buzz } = this.ctx, evs = this.ctx.presses(), run = this.run;
    if (this.phase === 'gate') {
      if (evs.some((e) => e.k === 'down') || stick.down || this.t > 3) { this.to('inrun'); run.v = P.V0; sound.whoosh(0.4); hud.hint('release', 'Let go on the gold tape'); }
    } else if (this.phase === 'inrun') {
      run.tuck = damp(run.tuck, stick.down ? 1 : 0, 8, dt);
      P.stepInrun(run, dt, run.tuck);
      const d = P.INRUN_LEN - run.s, up = evs.find((e) => e.k === 'up' && !e.more);
      const gold = d < P.GOLD; if (gold && !this.wasGold && stick.down) buzz('tick'); this.wasGold = gold;
      sound.setLoop('hiss', 0.12 + run.v / 130, 1800 + run.v * 40);
      if (up) {
        const at = d + run.v * (this.ctx.time() - up.t);
        if (at <= P.GREEN) { this.jump(P.popQuality(at - (this.ctx.easy && at < P.GOLD * 1.8 ? P.GOLD : 0) * 0.8), at); return; }
      }
      if (d <= 0) this.jump(null);
    } else if (this.phase === 'flight') this.fly(dt, evs);
    else if (this.phase === 'landed') this.slide(dt, evs);
  }

  jump(q, at = 0) {
    const { hud, sound, buzz } = this.ctx;
    this.fl = P.takeOff(q ?? 0, this.run.v); this.lateOK = q == null; this.trim = 0;
    this.to('flight'); this.near = false; this.slowed = false; this.open = 1; this.legs = null;
    sound.setLoop('hiss', 0, 2000); sound.whoosh(0.9); buzz('go');
    if (q != null) this.pop(q, at);
    hud.hint('slidev', 'Hold and slide: stay in the wind');
  }
  pop(q, at) {
    this.popped = `let go ${at < 0 ? 'late' : `${at.toFixed(1)} before the edge`} (${Math.round(q * 100)}%)`;
    if (q >= 0.99) this.hit(2, 'Perfect jump!', { dur: 0.7, punch: 0.06 });
    else if (q > 0.5) this.hit(1, at > 0 ? 'A bit early' : 'A bit late', { dur: 0.6 });
    else this.ctx.hud.say(at > 0 ? 'Too early' : 'Late!', 'white', { dur: 0.7 });
  }

  // seconds until the skis touch the hill
  toGo() {
    const f = this.fl; let x = f.x, y = f.y, vy = f.vy + f.u;
    for (let t = 0; t < 2; t += 0.05) { if (y <= this.ground(x)) return t; x += f.vx * 0.05; y += vy * 0.05; vy -= 9 * 0.05; }
    return 9;
  }
  fly(dt, evs) {
    const f = this.fl, { stick, hud, sound } = this.ctx;
    // the hands were a moment late at the edge
    if (this.lateOK) {
      const up = evs.find((e) => e.k === 'up' && !e.more), d = -f.x;
      if (up || f.t > 0.13) { this.lateOK = false; const q = up ? P.popQuality(d) : 0; f.vy += 7.5 * q; this.pop(q, -1); evs = []; }
    }
    if (evs.some((e) => e.k === 'down')) stick.anchor();
    this.trim = stick.down && !this.legs ? stick.lift() : damp(this.trim, 0, 8, dt);
    const yc = P.streamY(this.stream, f.x), w = yc == null ? 0 : clamp(1.6 - Math.abs(f.y - yc) / this.W, 0, 1);
    this.inWind = damp(this.inWind, w, 12, dt);
    if (yc != null) { this.rode += w * dt; this.could = (this.could || 0) + dt; }
    P.stepFlight(f, this.trim, dt, w, this.open);
    sound.setLoop('wind', 0.1 + 0.5 * this.inWind, 500 + 700 * this.inWind); sound.setLoop('fan', 0.6);
    hud.num(`${P.metresAt(f.x).toFixed(0)} m`, '');
    const left = f.x < 42 ? 9 : this.toGo();
    if (left < 1.1 && !this.near) { this.near = true; hud.hint('release', 'Let go to land'); }
    if (left < 0.5 && !this.slowed && !this.legs) { this.slowed = true; this.ctx.slow(this.at([0.55, 0.7, 0.8, 0.85]), 0.5); }
    const free = evs.some((e) => (e.k === 'up' && !e.more) || (e.k === 'down' && !this.held));
    this.held = stick.down;
    if (left < 1 && free && !this.legs) { this.legs = { left }; this.open = 0.55; sound.whoosh(0.2); }
    if (f.y <= this.ground(f.x)) this.touch();
  }
  touch() {
    const f = this.fl, { hud, sound, buzz } = this.ctx, l = this.legs?.left, k = this.ctx.easy ? 1.5 : this.at([1.25, 1, 0.85, 0.75]);
    const q = l == null ? 3 : l < 0.04 ? 2 : l < 0.34 * k ? 0 : l < 0.62 * k ? 1 : 2;
    const m = Math.round(P.metresAt(f.x) * 10) / 10, total = Math.max(0, Math.round((m + STYLE[q]) * 10) / 10);
    f.y = this.ground(f.x);
    this.land = { x: f.x, v: Math.max(18, f.vx * 0.95), q, m, spin: 0 };
    this.marks.push(total); this.last = total;
    this.jot(`jump: ${this.popped}, in the wind ${Math.round((100 * this.rode) / Math.max(0.1, this.could))}%, legs ${l == null ? 'never' : `${l.toFixed(2)} s`} before landing (${['perfect', 'good', 'plain', 'fall'][q]}), ${m} m`);
    const better = this.best == null || total > this.best; if (better) this.best = total;
    this.to('landed'); sound.setLoop('wind', 0, 600); sound.setLoop('fan', 0); hud.hint('');
    this.particles.emit(f.x, f.y + 0.5, 0, { n: q === 3 ? 40 : 22, spread: q === 3 ? 16 : 10, up: 9, vx: 8, color: 0xffffff, size: 1.4, life: 0.8, alpha: 0.8, grav: 22 });
    sound.land('crunch', q === 3 ? 1.2 : 0.9); if (q === 3) sound.clack(0); this.shake(q === 3 ? 1.1 : 0.5); buzz(q === 3 ? 'bad' : 'good');
    if (q === 3) this.miss('Tumble!', { big: true, dur: 0.9 }); else this.hit(q === 0 ? 2 : 1, ['Perfect landing!', 'Good landing', l < 0.04 ? 'Legs too late' : 'Legs too early'][q], { dur: 0.9, big: q === 0, punch: 0.05 });
    const s = [10, 8.5, 7, 4][q];
    this.setJudgeCards(this.judges.map((_, i) => clamp(s + (q ? ((i * 7) % 3) * 0.5 - 0.5 : 0), 0, 10)), []);
    hud.num(`${m.toFixed(1)} m`, q === 2 ? '' : `${STYLE[q] > 0 ? '+' : '−'}${Math.abs(STYLE[q])} m for the landing`); hud.bump();
    this.showTries();
  }
  slide(dt, evs) {
    const l = this.land, { hud, sound } = this.ctx;
    l.v = damp(l.v, 0, l.q === 3 ? 1.6 : 0.75, dt);
    l.x = Math.min(236, l.x + l.v * dt);
    sound.setLoop('hiss', l.v > 2 ? 0.1 + l.v / 120 : 0, 1500);
    if (!l.told && this.t > 0.9) {
      l.told = true; this.judges.forEach((j) => { j.up = 1; });
      const was = this.place, place = this.chase(this.best);
      hud.num(fmt(this.last), this.last === this.best && this.n ? 'your best' : ''); hud.bump();
      if (place === 0 && was !== 0) hud.say('In the lead!', 'gold', { big: true, dur: 1.1 });
    }
    if (this.t > 2.3 || (this.t > 0.9 && evs.some((e) => e.k === 'down'))) {
      sound.setLoop('hiss', 0, 1500);
      this.n++;
      if (this.n < JUMPS) { this.ready(); this.go(); this.cut(); } else this.done(this.best, `Jumps: ${this.marks.map((m) => m.toFixed(1)).join(', ')}`);
    }
  }

  frame(dt, real) {
    const { hud } = this.ctx, tt = this.ctx.time(), P0 = this.phase;
    this.excite = P0 === 'flight' ? 0.8 : P0 === 'landed' ? 0.7 : 0.15;
    this.ambient(dt, tt, P0 === 'flight' || P0 === 'inrun' ? 1 : 0);
    for (const j of this.jumpers) {
      if (j === this.me) continue;
      const w = tt + j.idle, k = Math.floor(w / 3) % 3;
      j.fig.ground = true;
      j.fig.setPose(P0 === 'landed' || k === 1 ? POSES.cheer(w) : k === 2 ? POSES.wave(w) : POSES.stand(w));
      j.fig.root.rotation.y = -0.75 + Math.sin(w * 0.3) * 0.15;
    }
    // the wind shows from the start of the run, brighter while you ride it
    this.wind.visible = P0 !== 'attract' && P0 !== 'landed' && P0 !== 'done';
    this.windTex.offset.x = -tt * 1.5;
    this.windMat.color.set(0x4cc6ff).lerp(this.gold ??= new THREE.Color(0xffe27a), this.inWind);
    this.windMat.opacity = 0.75 + 0.25 * this.inWind;
    hud.tag('gold', P0 === 'flight' || P0 === 'gate' || P0 === 'inrun' || P0 === 'landed' ? `${this.toBeat.toFixed(0)} m to beat` : null, this.goldLine.position.x, this.goldLine.position.y + 1.5, HILL_Z * 0.45, 'plate');
    this.poseMe(tt, dt);
    hud.rush(P0 === 'inrun' ? clamp((this.run.v - 20) / 40, 0, 0.35) : P0 === 'flight' ? 0.12 + 0.4 * this.inWind : 0);
    this.camera(real, tt);
  }

  poseMe(tt, dt) {
    const j = this.me, fig = j.fig, H = j.holder, P0 = this.phase, f = this.fl, l = this.land;
    let pose, x, y, ang = 0, ground = true;
    if (P0 === 'flight') {
      x = f.x; y = f.y; ground = false;
      ang = Math.atan2(f.vy + f.u, f.vx) * 0.5 + this.trim * 0.16;
      this.tiltS = damp(this.tiltS ?? 0, this.trim, 10, dt);
      pose = blendPose(POSES.tuck(0), POSES.flight(clamp(0.6 - this.tiltS * 0.35, 0, 1), 0), clamp(f.t / 0.25, 0, 1));
      if (this.legs) { this.legs.k = Math.min(1, (this.legs.k || 0) + dt * 5); pose = blendPose(pose, POSES.telemark(1), this.legs.k); ang *= 1 - this.legs.k * 0.4; }
      fig.setExpression(this.inWind > 0.6 ? 'wow' : 'focus');
      if (this.inWind > 0.5 && dt > 0) this.particles.emit(x - 4, y + 1 + Math.random() * 6, (Math.random() - 0.5) * 5, { vx: -14, spread: 1, up: 0, color: 0xffffff, size: 0.7, life: 0.5, alpha: 0.6, grav: 0, n: 1 });
    } else if (l && (P0 === 'landed' || P0 === 'done')) {
      x = l.x; y = this.ground(x); ang = x < OUTRUN_X ? Math.atan(P.hillSlope(x)) : 0;
      const k = clamp(this.t / 0.2, 0, 1), t = P0 === 'done' ? 9 : this.t;
      if (l.q === 3) { ground = false; l.spin = Math.min(1, l.spin + dt * 1.1); pose = l.spin < 1 ? { ...POSES.heap(), pitch: l.spin * Math.PI * 2, roll: Math.sin(l.spin * 9) * 0.4 } : POSES.heap(); fig.setExpression('sad'); } else {
        pose = blendPose(POSES.telemark(1), l.q < 2 ? POSES.telemark(1) : { ...POSES.tuck(0), y: -0.6, lean: 0.4, kneeL: 1, kneeR: 1, hipL: 0.6, hipR: 0.6 }, k);
        if (t > 1) pose = blendPose(pose, this.last === this.best ? POSES.cheer(tt) : POSES.stand(tt), clamp((t - 1) * 3, 0, 1));
        fig.setExpression('happy');
      }
      if (dt > 0 && l.v > 6) this.particles.emit(x - 2, y + 0.4, (Math.random() - 0.5) * 3, { vx: -3, spread: 4, up: 3, color: 0xffffff, size: 1.1, life: 0.6, alpha: 0.5, grav: 5, n: 1 });
    } else {
      const r = this.run, p = P.inrunAt(r.s);
      x = p.x; y = p.y; ang = p.ang;
      pose = blendPose({ ...POSES.stand(tt), lean: 0.5, shL: 0.5, shR: 0.5, elL: 0.6, elR: 0.6, kneeL: 0.5, kneeR: 0.5, hipL: 0.4, hipR: 0.4 }, POSES.tuck(0), r.tuck);
      fig.setExpression(P0 === 'inrun' ? 'focus' : 'happy');
      if (P0 === 'inrun' && dt > 0 && r.v > 16) this.particles.emit(x - 2, y + 0.3, (Math.random() - 0.5) * 2, { vx: -4, spread: 3, up: 2, color: 0xffffff, size: 0.8, life: 0.4, alpha: 0.4, grav: 4, n: 1 });
    }
    H.position.set(x, y + 0.14, 0); H.rotation.set(0, 0, ang);      // the skis are 0.16 thick, under the soles
    fig.ground = ground; fig.root.rotation.y = Math.PI / 2;
    fig.setPose(pose);
  }

  camera(dt, tt) {
    const P0 = this.phase, r = this.run, p = P.inrunAt(r.s);
    if (P0 === 'attract' || P0 === 'ready') this.view({ x: p.x + 2, y: p.y + 6, z: 0, yaw: Math.PI / 2 - 0.7 + Math.sin(tt * 0.2) * 0.1, pitch: 0.1, d: 46, fov: 40 }, 0);
    else if (P0 === 'gate' || P0 === 'inrun') {
      const k = clamp((r.s - 40) / 50, 0, 1);
      this.view({ x: p.x + 13, y: p.y - lerp(3, 1, k), z: 0, yaw: -Math.PI / 2 + lerp(1.0, 0.95, k), pitch: lerp(0.42, 0.3, k), d: 74, fov: 44 }, { all: 4, x: 11, y: 9 }, dt);
    } else if (P0 === 'flight') {
      const f = this.fl, h = f.y - this.ground(f.x);
      this.view({ x: f.x + 13, y: f.y + 1 - clamp(h * 0.16, 0, 5), z: -1, yaw: -Math.PI / 2 + 0.95, pitch: 0.13, d: 82, fov: 44 }, { all: 3.2, x: 12, y: 8 }, dt);
    } else {
      const l = this.land || { x: 120 }, near = this.t > 0.7;
      if (near) this.view({ x: l.x + 9, y: this.ground(l.x) + 9, z: -10, yaw: -0.5, pitch: 0.14, d: 88, fov: 44 }, { all: 2.4, x: 6 }, dt);
      else this.view({ x: l.x + 8, y: this.ground(l.x) + 6, z: -1, yaw: -Math.PI / 2 + 1.05, pitch: 0.14, d: 70, fov: 44 }, { all: 4, x: 10 }, dt);
    }
    this.ctx.R.setFocus(0.45, 0.45, 0.7);
  }
}

export default {
  id: 'skijump', name: 'Ski jump', season: 'Winter', better: 'higher',
  how: [{ g: 'release', text: '<b>Hold</b> to crouch, <b>let go</b> on the gold tape. Let go again to land.' }, { g: 'slidev', text: 'In the air, <b>slide</b> up and down to ride the wind.' }],
  goal: 'Two jumps, the longer one counts',
  models: ['living', 'home', 'xmas'],
  loading: 'Shaking out the duvet…',
  create: (ctx) => new SkiJump(ctx),
};
