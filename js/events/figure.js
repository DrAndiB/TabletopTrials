// Figure skating on a music box. Put the thumb anywhere and slide: the skater goes where the thumb goes. The notes of the
// melody stand on the mirror, and a ring closes round each of them in time; be there when it closes, and the note sounds.
// Notes that are missed stay silent, so the better the skating, the more of the tune can be heard. On a star, let go: a jump.
// For bronze the box plays the middle notes of the quick bars itself, so that there is time to look at the next one.
import * as THREE from '../../vendor/three.bundle.js';
import { MusicBoxStage, ICE, RAD } from '../stages/figure.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { clamp, damp, lerp, ease, ORD } from '../play.js';
import { TAU, wrapAngle } from '../util.js';

const BEAT = 60 / 132, IN = 4 * BEAT;    // a waltz at 132; a bar and a beat before the first note
// the tune: [beats, note], a star has a third entry; and the chords under it, bar by bar: [bass, two upper notes]
const TUNE = [
  [1, 83], [1, 86], [1, 91], [2, 90], [1, 88], [1, 86], [1, 84], [1, 81], [3, 83, 1],
  [1, 84], [1, 88], [1, 93], [2, 91], [1, 90], [1, 88], [1, 86], [1, 85], [3, 86, 1],
  [1, 88], [1, 84], [1, 88], [2, 86], [1, 83], [1, 84], [1, 81], [1, 84], [2, 83], [1, 86],
  [1, 91], [1, 90], [1, 88], [2, 95], [1, 93], [1, 86], [1, 88], [1, 90], [3, 91, 1],
];
const CHORDS = [[43, 59, 62], [52, 59, 64], [50, 57, 60], [43, 59, 62], [45, 57, 60], [50, 59, 62], [45, 57, 61], [50, 57, 62], [48, 60, 64], [43, 59, 62], [45, 57, 60], [43, 59, 62], [52, 59, 64], [43, 59, 62], [50, 57, 60], [43, 59, 62]];
const BARS = CHORDS.length;
const PAR = [0.7, 0.67, 0.7, 0.76, 0.82];      // of all the points there are (fewer for bronze); hard to get on purpose
const REACH = [6.2, 5.4, 4.8, 4.3];      // how near is near enough
const SOON = 0.08, LATE = 0.16;          // and when: so many seconds before and after the ring has closed
const ALL = 0.6;                         // from this round on every note has to be skated
const STEP = [11.5, 14, 16, 18];         // how far it is from beat to beat
const AIR = 0.62, SHOW = 2.6 * BEAT;     // seconds in the air; how long before its beat a note appears
const EDGE = RAD - 3.2;

class Figure extends MusicBoxStage {
  async build() {
    await super.build();
    const { kit: K } = this.ctx, n = TUNE.length;
    this.golden = K.M.many('dresser/note', TUNE.map(() => ({ x: 0, y: -50, z: 0 }))); this.golden.frustumCulled = false; this.golden.castShadow = true;
    this.stars = K.M.many('dresser/star', TUNE.filter((x) => x[2]).map(() => ({ x: 0, y: -50, z: 0 }))); this.stars.frustumCulled = false;
    const flat = (geo, count, o) => { const m = new THREE.InstancedMesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, ...o }), count); m.frustumCulled = false; m.renderOrder = 2; m.setColorAt(0, new THREE.Color(1, 1, 1)); K.group.add(m); return m; };
    this.disc = flat(new THREE.RingGeometry(0.9, 1, 48), n, { opacity: 0.95 }); this.ring = flat(new THREE.RingGeometry(0.93, 1, 56), n, { opacity: 0.95 }); this.trail = flat(new THREE.CircleGeometry(0.42, 12), 36, { opacity: 0.6 });
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e3 = new THREE.Euler(); this.p3 = new THREE.Vector3(); this.s3 = new THREE.Vector3(); this.col = new THREE.Color();
    this.x = 0; this.z = 4; this.sx = 0.17; this.sz = 0.25;
  }

  reset() {
    this.score = 0; this.caught = 0; this.jumps = 0; this.perfect = 0; this.place = null; this.streak = 0; this.offs = [];
    this.x = 0; this.z = 4; this.vx = this.vz = 0; this.tx = 0; this.tz = 4; this.held = false; this.air = null; this.spin = 0; this.head = 0; this.bar = -1; this.spiral = 0; this.y = 0; this.away = false;
    this.next = 0; this.auto = []; this.notes = this.steps(); this.now = -IN - 0.35;
    this.most = this.notes.reduce((s, n) => s + (n.star ? 10 : 3), 0); this.setMarks(Math.round(this.at(PAR) * this.most), 7, (v) => `${Math.round(v)} points`, { step: 1 });
    this.cut();
  }
  // where the notes stand: arcs that turn now one way, now the other, and stay on the mirror
  steps() {
    const out = [], L = this.at(STEP), r = this.r; let t = 0, x = 0, z = 4, a = r() * TAU, bend = r() < 0.5 ? 1 : -1, gap = 1.2;
    TUNE.forEach(([len, midi, star]) => {
      if (this.lv < ALL && t % 3 === 1) { this.auto.push({ t: t * BEAT, midi, len: len * BEAT }); t += len; gap += len; return; }
      const d = Math.min(24, L * Math.min(2, gap)); let b = a + bend * (0.55 + r() * 0.5), k = 0, nx, nz;
      do { nx = x + Math.sin(b) * d; nz = z + Math.cos(b) * d; b += bend * 0.35; k++; } while (Math.hypot(nx, nz) > RAD - 7.5 && k < 40);
      x = clamp(nx, -21, 21); z = clamp(nz, -21, 21); a = b - bend * 0.35; out.push({ i: out.length, t: t * BEAT, len: len * BEAT, midi, star: !!star, x, z, state: 0, at: 0 }); t += len; gap = len; if (star || r() < 0.16) bend = -bend;
    });
    return out;
  }
  start() { this.to('skate'); this.ctx.hud.num('0', ''); this.chase(0); this.ctx.hud.hint('slide', 'Slide: be on the note when its ring closes'); }

  update(dt) {
    this.t += dt;
    const { stick, hud } = this.ctx, evs = this.ctx.presses();
    if (this.phase !== 'skate' && this.phase !== 'bow') return;
    this.now += dt; this.music();
    while (this.auto.length && this.now >= this.auto[0].t) { const a = this.auto.shift(); this.ctx.sound.note('glk', a.midi, { v: 0.45, dur: a.len + 0.5 }); }
    // the thumb: the skater follows it, wherever on the screen it is
    for (const e of evs) {
      if (e.key) { if (e.k === 'down' && (stick.keys.has('Space') || stick.keys.has('Enter'))) this.jump(); continue; }     // the arrows steer, space jumps
      if (e.k === 'down' && !this.held) { this.held = true; this.ax = this.tx; this.az = this.tz; stick.anchor(); }
      if (e.k === 'up' && this.held && !e.more) { this.held = false; this.jump(); }
    }
    if (this.held) {
      if (stick.ptrs.size) { this.tx = this.ax + stick.dx * this.sx; this.tz = this.az + stick.dy * this.sz; }
      const d = Math.hypot(this.tx, this.tz); if (d > EDGE) { const k = EDGE / d, nx = this.tx * k, nz = this.tz * k; this.ax += nx - this.tx; this.az += nz - this.tz; this.tx = nx; this.tz = nz; }
    }
    if (stick.keys.size) { this.tx = clamp(this.tx + stick.kx * 46 * dt, -EDGE, EDGE); this.tz = clamp(this.tz - stick.ky * 46 * dt, -EDGE, EDGE); }
    // a skater glides: it comes after the thumb a little later
    const W = 24, Z = 0.92; this.vx += (W * W * (this.tx - this.x) - 2 * Z * W * this.vx) * dt; this.vz += (W * W * (this.tz - this.z) - 2 * Z * W * this.vz) * dt; this.x += this.vx * dt; this.z += this.vz * dt;
    if (this.air) { this.air.t += dt; if (this.air.t >= AIR) { this.air = null; this.ctx.sound.play('skate', { v: 0.7 }); this.particles.emit(this.x, ICE + 0.3, this.z, { n: 9, spread: 14, up: 6, color: 0xffffff, size: 0.7, life: 0.4, grav: 30 }); } }
    if (this.phase === 'skate') this.judge();
    if (this.phase === 'bow' && this.t > 2.3) this.done(this.score, `${this.caught} of ${this.notes.length} notes, ${this.jumps} of 3 jumps`);
    const n = this.notes[this.next];
    if (this.phase === 'skate') hud.hint(...(!n ? [''] : n.star && n.t - this.now < 2.4 ? ['release', 'Let go on the star: jump!'] : this.next < 5 ? ['slide', 'Slide: be on the note when its ring closes'] : !this.held && !this.air && n.t - this.now < 1.2 ? ['slide', 'Slide!'] : ['']));
  }

  // the accompaniment: bass on one, two soft notes after it
  music() {
    const { sound } = this.ctx, k = Math.floor((this.now + 0.03) / BEAT); if (k === this.bar) return; this.bar = k;
    if (k < -3 || k >= BARS * 3) return;
    const when = Math.max(0, k * BEAT - this.now);
    if (k < 0) { sound.note('mar', [62, 62, 62][k + 3], { v: 0.35, when, dur: 0.4 }); return; }
    const c = CHORDS[Math.floor(k / 3)], b = k % 3;
    if (!b) sound.note('mar', c[0], { v: 0.75, when, dur: 1.3 }); else { sound.note('mar', c[1], { v: 0.36, when, dur: 0.4 }); sound.note('mar', c[2], { v: 0.36, when, dur: 0.4 }); }
  }

  jump() {
    if (this.air) return;
    const n = this.notes[this.next], { sound } = this.ctx; this.air = { t: 0, big: false }; sound.play('whoosh', { v: 0.35, rate: 1.3 });
    if (n?.star) { if (Math.abs(n.t - this.now) < 0.34) { n.up = this.now; this.air.big = true; } else n.off = this.now - n.t; }
  }

  judge() {
    const R = this.win(this.at(REACH)), now = this.now; let n = this.notes[this.next];
    while (n && now >= n.t - SOON) {
      n.near = Math.min(n.near ?? 99, Math.hypot(this.x - n.x, this.z - n.z)); if (now < n.t) return;
      const d = n.near;
      if (n.star) {
        if (n.up != null && d < R * 2) { const off = Math.abs(n.up - n.t); this.offs.push(`*${Math.round((n.up - n.t) * 100)}`); this.take(n, off < this.win(0.14) ? 2 : 1); this.jumps++; } else if (now > n.t + 0.34) this.lose(n); else return;
      } else if (d < R) { this.offs.push(d.toFixed(0)); this.take(n, d < R * 0.5 ? 2 : 1); } else if (now > n.t + LATE) this.lose(n); else return;
      this.next++; n = this.notes[this.next];
    }
    if (!n) this.finish();
  }
  take(n, q) {
    const { sound, hud, buzz } = this.ctx; n.state = q; n.at = this.now; this.caught++; if (q >= 2) this.perfect++;
    const add = n.star ? (q >= 2 ? 10 : 6) : q >= 2 ? 3 : 2; this.score += add; this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak); this.ctx.feel?.(q >= 2 ? 'P' : 'g');
    sound.note('glk', n.midi, { v: q >= 2 ? 1 : 0.8, dur: n.len + 0.7 }); buzz(q >= 2 ? 'tap' : 'tick');
    if (n.star) { const c = CHORDS[Math.min(BARS - 1, Math.floor(n.t / BEAT / 3 + 0.01))]; [1, 2, 0].forEach((j, k) => sound.note('glk', c[j] + (j ? 24 : 36), { v: 0.5, when: 0.09 * (k + 1), dur: 1.4 })); hud.say(q >= 2 ? 'Lovely jump!' : 'Jump!', q >= 2 ? 'gold' : 'green', { dur: 0.9 }); this.punch(0.06); }
    this.particles.emit(n.x, ICE + (n.star ? 7 : 3), n.z, { n: n.star ? 30 : 9, spread: n.star ? 26 : 13, up: n.star ? 16 : 9, color: 0xffd35a, size: 0.9, life: 0.6, grav: 26 });
    hud.num(String(this.score), ''); hud.bump(); hud.combo(this.streak >= 4 ? this.streak : 0); this.chase(this.score);
  }
  lose(n) { n.state = -1; n.at = this.now; this.streak = 0; this.offs.push(n.star ? `x*${n.up != null ? `${n.near.toFixed(0)}cm` : n.off != null && Math.abs(n.off) < 1.5 ? Math.round(n.off * 100) : ''}` : `x${Math.min(99, n.near ?? 99).toFixed(0)}`); this.ctx.feel?.('x', n.star ? 'no jump' : 'note'); this.ctx.hud.combo(0); this.ctx.buzz('bad'); if (n.star) this.ctx.hud.say('No jump', 'red', { dur: 0.7 }); }

  finish() {
    if (this.phase !== 'skate') return;
    this.to('bow'); this.ctx.hud.hint(''); this.ctx.hud.combo(0); const place = this.chase(this.score), { hud } = this.ctx; this.last = place;
    hud.say(place === 0 ? 'First!' : ORD[place], place === 0 ? 'gold' : 'white', { big: true, dur: 1.3 });
    // roses from the dolls
    for (let k = 0; k < 40; k++) { const a = Math.random() * TAU; this.particles.emit(this.x + Math.cos(a) * 26, ICE + 26 + Math.random() * 14, this.z + Math.sin(a) * 26, { vx: -Math.cos(a) * 16, vz: -Math.sin(a) * 16, spread: 10, up: 4, color: [0xe8486a, 0xf6a8c0, 0xffffff][k % 3], size: 1.5, life: 1.5, alpha: 1, grav: 34 }); }
    this.jot(`${this.score} of ${this.most} points, ${this.caught} of ${this.notes.length} notes, ${this.perfect} perfect, ${this.jumps} jumps; how far off (cm; x missed; * = jump, hundredths of a second): ${this.offs.join(' ')}`);
  }

  frame(dt, real) {
    const tt = this.ctx.time(), P = this.phase, live = P === 'skate' || P === 'bow';
    this.excite = P === 'bow' ? 0.8 : 0.12 + 0.35 * clamp(this.streak / 12, 0, 1);
    this.ambient(dt, tt, live && this.now < BARS * 3 * BEAT ? 1 : 0.3);
    for (const p of this.skaters) if (!p.me) { const w = tt + p.idle; p.fig.setPose(P === 'bow' ? { ...POSES.stand(w), shL: 1.4, shR: 1.4, elL: 0.9, elR: 0.9, abL: 0.3 * Math.sin(w * 9), abR: 0.3 * Math.sin(w * 9) } : (Math.floor(w / 4) % 3) === 1 ? POSES.wave(w) : POSES.stand(w)); }
    this.showNotes(tt, live);
    this.poseMe(dt, tt, live);
    const v = Math.hypot(this.vx, this.vz); this.ctx.sound.setLoop('hiss', live && !this.air ? clamp(v / 260, 0, 0.16) : 0);
    this.camera(real, tt);
  }

  put(im, i, x, y, z, s, ry = 0, sy = s) { im.setMatrixAt(i, this.m4.compose(this.p3.set(x, y, z), this.q.setFromEuler(this.e3.set(0, ry, 0)), this.s3.set(s, sy, s))); }
  showNotes(tt, live) {
    const R = this.win(this.at(REACH)), now = this.now ?? -9; let st = 0, dot = 0, before = null;
    this.golden.visible = this.stars.visible = this.disc.visible = this.ring.visible = this.trail.visible = live;
    if (!live) return;
    for (const n of this.notes) {
      const left = n.t - now, on = clamp((SHOW - left) * 6, 0, 1), first = n.i === this.next; let s = on, y = ICE + 0.2 + 0.35 * Math.sin(tt * 5 + n.i), ry = 0.35 * Math.sin(tt * 2.2 + n.i);
      if (n.state > 0) { const u = (now - n.at) / 0.32; s = u < 1 ? (1 + 0.5 * u) * (1 - u * u) : 0; y += u * 9; ry += u * 7; } else if (n.state < 0) { s = Math.max(0, 1 - (now - n.at) * 5); y -= (now - n.at) * 6; }
      s = Math.max(0.0001, s); this.put(this.golden, n.i, n.x, n.star ? -60 : y, n.z, s * (first ? 1.9 : 1.5), ry);
      if (n.star) this.put(this.stars, st++, n.x, ICE + 8.5 + 0.5 * Math.sin(tt * 4) + (n.state > 0 ? (now - n.at) * 20 : 0), n.z, s * 1.7, tt * 2.2);
      // on the mirror: how near one has to be, and the ring that closes in time
      const wait = n.state === 0 && on > 0, c = n.star ? [1, 0.42, 0.6] : first ? [1, 0.78, 0.16] : [0.75, 0.82, 1], k = first ? 1 : 0.55, u = clamp(left / SHOW, 0, 1);
      this.put(this.disc, n.i, n.x, ICE + 0.05, n.z, wait ? R * on : 0.0001); this.disc.setColorAt(n.i, this.col.setRGB(c[0] * k, c[1] * k, c[2] * k));
      this.put(this.ring, n.i, n.x, ICE + 0.07, n.z, wait ? R * (1 + 1.9 * u) : 0.0001); this.ring.setColorAt(n.i, this.col.setRGB(c[0] * k * (1 - u * 0.5), c[1] * k * (1 - u * 0.5), c[2] * k * (1 - u * 0.5)));
      // dots from one to the next show the way
      if (before && n.state === 0 && on > 0 && dot < 32) for (let j = 1; j < 5; j++) { const f = j / 5, d = Math.hypot(n.x - before.x, n.z - before.z), g = R / Math.max(d, 1); if (f < g * 0.9 || f > 1 - g * 0.9) continue; this.put(this.trail, dot++, lerp(before.x, n.x, f), ICE + 0.06, lerp(before.z, n.z, f), on); }
      before = n;
    }
    for (let i = this.notes.length; i < TUNE.length; i++) for (const m of [this.golden, this.disc, this.ring]) this.put(m, i, 0, -60, 0, 0.0001);
    for (; dot < 36; dot++) this.put(this.trail, dot, 0, -60, 0, 0.0001);
    for (const m of [this.golden, this.stars, this.disc, this.ring, this.trail]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  poseMe(dt, tt, live) {
    const fig = this.me.fig, P = this.phase, v = Math.hypot(this.vx || 0, this.vz || 0), k = Math.max(dt, 1e-3);
    const go = clamp((v - 5) / 22, 0, 1), want = v > 5 ? Math.atan2(this.vx, this.vz) : 0, turn = wrapAngle(want - (this.head || 0)); this.head = (this.head || 0) + turn * Math.min(1, (v > 5 ? 11 : 3) * k); this.lean = damp(this.lean ?? 0, clamp(turn * go * 0.6, -0.45, 0.45), 8, k); this.spiral = damp(this.spiral, clamp((v - 26) / 18, 0, 1), 6, k);
    const a = this.air, u = a ? a.t / AIR : 0, h = a ? (a.big ? 8.5 : 4) * 4 * u * (1 - u) : 0, spin = a ? ease(u) * TAU * (a.big ? 3 : 1) : 0;
    fig.ground = !a; fig.root.position.set(this.x, ICE + h, this.z); fig.root.rotation.y = this.head + spin; this.spot.position.set(this.x, ICE + 0.06, this.z);
    const sway = Math.sin(tt * (TAU / (3 * BEAT))) * 0.12, stand = { ...REST, lean: 0.03, shL: 0.35, shR: 0.35, abL: 0.85 + sway, abR: 0.85 - sway, elL: 0.35, elR: 0.35, hipL: 0.15, kneeL: 0.3, spR: 0.1 };
    const glide = { ...REST, lean: 0.3, roll: this.lean, head: -0.15, shL: 0.6, shR: -0.2, abL: 1.25, abR: 1.25, elL: 0.15, elR: 0.15, hipL: 0.45, kneeL: 0.7, hipR: -0.55, kneeR: 0.25, ankR: -0.5, spR: 0.12 }, arab = { ...REST, lean: 0.95, roll: this.lean, head: -0.7, shL: 1.5, shR: 0.4, abL: 0.5, abR: 1.35, elL: 0.05, elR: 0.05, hipL: 0.15, kneeL: 0.2, hipR: -1.35, kneeR: 0.12, ankR: -0.9 };
    let pose = blendPose(blendPose(stand, glide, go), arab, this.spiral);
    if (a) { const tight = { ...REST, shL: 1.0, shR: 1.0, abL: -0.35, abR: -0.35, elL: 1.9, elR: 1.9, spL: -0.04, spR: -0.04, hipR: 0.1, kneeR: 0.15, head: -0.1, ankL: -0.7, ankR: -0.7 }; pose = blendPose(pose, a.big ? tight : { ...glide, abL: 1.4, abR: 1.4, shL: 0.9, shR: 0.9 }, clamp(Math.min(u * 6, (1 - u) * 5), 0, 1)); }
    if (P === 'bow') { const w = clamp(this.t * 1.5, 0, 1), dip = 0.5 - 0.5 * Math.cos(clamp((this.t - 0.9) / 1.2, 0, 1) * TAU); this.head = this.head * (1 - 6 * k); pose = blendPose(pose, { ...REST, shL: 2.5 - 1.6 * dip, shR: 2.5 - 1.6 * dip, abL: 0.6, abR: 0.6, lean: 0.95 * dip, head: 0.3 * dip, hipR: -0.3, kneeR: 0.5, hipL: 0.3 * dip, kneeL: 0.5 * dip }, w); }
    fig.setPose(pose); fig.setExpression(a ? 'wow' : live && this.streak > 6 ? 'happy' : live ? 'focus' : 'happy');
    if (dt > 0 && !a && v > 14 && Math.random() < 0.6) this.particles.emit(this.x, ICE + 0.2, this.z, { n: 1, spread: 5, up: 3, color: 0xdfe8ff, size: 0.55, life: 0.55, alpha: 0.8, grav: 12 });
  }

  camera(dt, tt) {
    const P = this.phase, wide = this.ctx.R.camera.aspect > 1.2;
    if (P === 'attract' || P === 'ready') { this.view({ x: 0, y: ICE + 6, z: 2, yaw: 0.3 + Math.sin(tt * 0.2) * 0.12, pitch: 0.24, d: 74, fov: 40 }, 0); return; }
    if (P === 'bow') this.view({ x: this.x * 0.8, y: ICE + 6, z: this.z * 0.8, yaw: 0.12, pitch: 0.3, w: 38, fov: 40 }, 2.4, dt);
    else this.view({ x: 0, y: ICE, z: wide ? 0 : 4, yaw: 0, pitch: wide ? 0.72 : 0.76, w: wide ? 54 : 59, fov: 40 }, 4, dt);
    // how much of the mirror a movement of the thumb is
    const c = this.cam, px = (2 * c.d * Math.tan((c.fov * Math.PI) / 360)) / Math.max(1, window.innerHeight), one = Math.min(window.innerWidth, window.innerHeight) / 360;
    if (P === 'skate') { this.sx = px * one * 1.2; this.sz = this.sx / Math.sin(c.pitch); }
    this.ctx.R.setFocus(0.5, 0.5, 0.8);
  }
}

export default {
  id: 'figure', name: 'Figure skating', season: 'Winter', quiet: true, better: 'higher',
  how: [{ g: 'trace', text: '<b>Slide</b> from note to note: be there when the ring closes.' }, { g: 'release', text: 'On a star, <b>let go</b>: jump!' }],
  goal: 'Play the whole tune with your skates',
  models: ['dresser', 'home'],
  loading: 'Winding up the music box…',
  create: (ctx) => new Figure(ctx),
};
