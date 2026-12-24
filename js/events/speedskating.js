// Speed skating: three laps of the baking tray in a pack. Slide a finger to move across the ice. The inside is the
// short way round, but speed carries you out in the bends. Tucked in behind somebody you gather speed; swing out
// and it lets you go like a slingshot.
import * as THREE from '../../vendor/three.bundle.js';
import { RinkStage, ovalAt, LAPQ, R0, LANE, RM, Y, START_Q } from '../stages/speedskating.js';
import { POSES, REST, blendPose } from '../figurine.js';
import { ORD, clamp, damp, lerp } from '../play.js';

const LAPS = 3, V = 36, RIN = R0 + 1.9, ROUT = R0 + 4 * LANE - 1.6;
const PAR = [27.8, 26.5, 25.7, 25.1, 24.8];
const LONG = 4.6, WIDE = 3.5;               // how much room a skater takes, along and across
const DRAFT = [3.8, 17], SIDE = 2.9;        // behind somebody: how close, how far off their line
const GRID = [[23.4, 5], [31.8, 4], [35, -1.5]], MY_GRID = [27.6, -3];
const FIN = START_Q + LAPS * LAPQ;
const TAU = Math.PI * 2;

class SpeedSkating extends RinkStage {
  async build() {
    await super.build();
    const { kit: K } = this.ctx;
    // the slipstream behind each rival: chevrons on the ice
    const c = K.TX.makeCanvas(64, 256), g = c.getContext('2d');
    g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < 6; k++) { g.strokeStyle = `rgba(255,255,255,${0.95 - k * 0.15})`; const y = 26 + k * 40; g.beginPath(); g.moveTo(10, y + 18); g.lineTo(32, y - 8); g.lineTo(54, y + 18); g.stroke(); }
    const tex = K.TX.toTexture(c, { wrap: false }), L = DRAFT[1] - 2;
    this.skaters.forEach((s) => {
      s.anim = s.i * 0.3;
      if (s.me) return;
      s.wake = new THREE.Mesh(new THREE.PlaneGeometry(4.6, L).rotateX(-Math.PI / 2).translate(0, 0, L / 2 + 2.4), new THREE.MeshBasicMaterial({ map: tex, color: 0x7fd8ff, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      s.wake.renderOrder = 3; K.group.add(s.wake);
    });
    // a gold ring on the ice round the player's feet: helmets come in the same colours
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0.8, depthWrite: false }));
    this.ring.renderOrder = 3; K.group.add(this.ring);
    this.lineUp();
  }
  lineUp() {
    let k = 0;
    for (const s of this.skaters) {
      const [r, q] = s.me ? MY_GRID : GRID[k++];
      Object.assign(s, { r, q: START_Q - 9 + q, v: 0, vr: 0, boost: 0, charge: 0, fin: null, bumpT: 0, lap: 0, lean: 0, home: 23.2 + this.r() * 1.6, passT: 0 });
    }
  }

  reset() {
    this.setMarks(this.at(PAR), 0.55, (v) => `${v.toFixed(2)} s`, { better: 'lower' });
    this.lineUp();
    for (const s of this.skaters) if (!s.me) s.pace = (LAPS * (4 * 36 + TAU * 23.6)) / (s.c.value - 1.1);
    this.early = false; this.streak = 0; this.slings = 0; this.bumps = 0; this.drafted = 0; this.lastPlace = null; this.excite = 0.2;
    this.setLapBoard(`${LAPS} laps`);
    this.cut();
  }
  start() { this.beginCount(); }

  update(dt) {
    this.t += dt;
    const evs = this.ctx.presses(), now = this.ctx.time(), { hud, sound } = this.ctx, me = this.me;
    if (this.phase === 'count') {
      const go = this.countdown(evs);
      if (this.gone != null) this.pack(dt, now - this.gone, false);
      if (go) {
        this.to('race'); this.startT = this.gone; this.ctx.stick.anchor();
        me.v = 9 + go.q * 5;
        hud.hint('slide', 'Slide left and right to move');
      }
      return;
    }
    if (this.phase === 'race') {
      this.steer(dt);
      this.pack(dt, now - this.startT, true);
      const lap = clamp(Math.floor((me.q - START_Q) / LAPQ), 0, LAPS - 1);
      if (lap > me.lap) {
        me.lap = lap; const last = lap === LAPS - 1;
        hud.say(last ? 'Last lap!' : `Lap ${lap + 1}`, last ? 'gold' : 'white', { big: last, dur: 0.9 }); sound.coin(last ? 4 : 1);
      }
      if (me.q >= FIN) {
        me.fin = now - this.startT - (me.q - FIN) / Math.max(8, me.v);
        this.to('over');
        const place = this.order().indexOf(me);
        hud.hint(''); hud.gauge(null);
        hud.say(place === 0 ? 'First!' : ORD[place], place === 0 ? 'gold' : 'white', { big: true, dur: 1.3, sub: `${me.fin.toFixed(2)} s` });
        sound.climb(place); this.ctx.buzz('good'); this.ctx.slow(0.3, 0.7); this.punch(0.1);
        // everybody still on the way: their time at the speed they are going
        const t = now - this.startT;
        for (const s of this.skaters) if (!s.me) s.c.value = s.fin ?? t + (FIN - s.q) / Math.max(28, s.v);
      }
    } else if (this.phase === 'over' || this.phase === 'done') {
      me.v = damp(me.v, 12, 1, dt); me.boost = 0; me.r = damp(me.r, 27, 1, dt); this.advance(me, me.v, dt);
      this.pack(dt, now - this.startT, false);
      if (this.phase === 'over' && this.t > 1.6) this.jot(`slingshots ${this.slings}, ${this.drafted.toFixed(1)} s behind others, ${this.bumps} bumps`);
      if (this.phase === 'over' && this.t > 1.6) this.done(me.fin, this.slings ? `${this.slings} slingshot${this.slings > 1 ? 's' : ''}` : 'No slingshot this time');
    }
  }

  // forward: on a straight everybody goes as fast as they skate, in a bend the inside gains
  advance(s, v, dt) { s.q += v * dt * (ovalAt(s.r, s.q).bend ? RM / s.r : 1); }

  steer(dt) {
    const s = this.me, { stick, hud, sound, buzz } = this.ctx, bend = ovalAt(s.r, s.q + 2).bend, k = s.v / V;
    // a bend pushes outwards, the more the faster
    const out = bend ? this.at([3.6, 4.6, 5.4, 6]) * k * k : 0;
    s.steer = stick.down || stick.count ? stick.steer() : damp(s.steer || 0, stick.steer(), 14, dt);
    s.vr = damp(s.vr, s.steer * 17 + out, 9, dt);
    s.r += s.vr * dt;
    s.bumpT = Math.max(0, s.bumpT - dt);
    if (s.r < RIN || s.r > ROUT) {
      const inside = s.r < RIN;
      s.r = clamp(s.r, RIN, ROUT); if (Math.sign(s.vr) === (inside ? -1 : 1)) s.vr = 0;
      if (!s.bumpT && (!inside || s.steer < -0.75)) { s.bumpT = 0.45; this.bumps++; s.v *= this.ctx.easy ? 0.97 : 0.92; s.boost *= 0.5; sound.clack(0.5, 'tumble', 0.6); buzz('bad'); this.shake(0.3); this.spray(s, 8); }
    }
    // the slipstream: the nearest one ahead on the same line
    let lead = null, gap = 99;
    for (const o of this.skaters) { if (o === s) continue; const d = o.q - s.q; if (d > DRAFT[0] - 1 && d < DRAFT[1] + 2 && d < gap) { gap = d; lead = o; } }
    const W = SIDE * (this.ctx.easy ? 1.4 : 1), inside = lead && Math.abs(lead.r - s.r) < W && gap < DRAFT[1];
    s.draft = damp(s.draft || 0, inside ? 1 : 0, 10, dt);
    if (inside) {
      this.drafted += dt;
      if (s.charge < 1 && s.charge + dt / 0.85 >= 1) { sound.blipAt(880, 0.12); buzz('tick'); hud.hint('slide', 'Now swing out!'); }
      s.charge = Math.min(1, s.charge + dt / 0.85);
    } else if (s.charge > 0.4 && lead) {
      s.boost = 5 + 11 * s.charge; this.slings++;
      this.hit(s.charge >= 1 ? 2 : 1, s.charge >= 1 ? 'Slingshot!' : 'Zip!', { dur: 0.7, punch: 0.05 }); sound.whoosh(1);
      s.charge = 0; hud.hint('');
    } else s.charge = Math.max(0, s.charge - dt * 1.4);
    s.boost = damp(s.boost, 0, 0.95, dt);
    s.v = damp(s.v, V + s.draft * 2.6, s.v < V ? 1.5 : 2.2, dt);
    this.advance(s, s.v + s.boost, dt);
  }

  // the rivals, and keeping everybody out of each other's way
  pack(dt, t, race) {
    const all = this.skaters, me = this.me;
    for (const s of all) {
      if (s.me) continue;
      if (s.fin != null) { s.v = damp(s.v, 13, 0.8, dt); s.r = damp(s.r, 27, 0.6, dt); this.advance(s, s.v, dt); continue; }
      if (t < 0.1 + s.i * 0.04) continue;
      const bend = ovalAt(s.r, s.q).bend, ahead = me.q - s.q;
      // the pack stays a pack: those far in front take it easy, those far behind hurry
      const band = race ? 1 - clamp((-ahead - 14) / 60, 0, 1) * 0.07 + clamp((ahead - 8) / 40, 0, 1) * this.at([0, 0.02, 0.03, 0.04]) : 1;
      let want = s.pace * band * (1 + 0.025 * Math.sin(t * 0.9 + s.i * 2.1)), rT = s.home + 0.5 * Math.sin(t * 0.7 + s.i * 1.7);
      let block = null, gap = 99;
      for (const o of all) { if (o === s) continue; const d = o.q - s.q; if (d > 0 && d < 13 && Math.abs(o.r - s.r) < WIDE + 0.6 && d < gap) { gap = d; block = o; } }
      if (block) {
        want += 1.2;                                                        // they ride in slipstreams too
        const faster = want > block.v + (block.boost || 0) + 0.4;
        // out and past, on a straight, if there is room next to them
        const side = Math.min(ROUT, block.r + WIDE + 1.4), free = !all.some((o) => o !== s && o !== block && Math.abs(o.q - s.q) < LONG + 3 && Math.abs(o.r - side) < WIDE);
        if (faster && gap > LONG * 0.8 && free && !bend && side - block.r > WIDE) { s.passT = 0.9; s.passR = side; }
        if (gap < LONG + 1.6 && s.passT <= 0) want = Math.min(want, block.v + (block.boost || 0));
      }
      if (s.passT > 0) { s.passT -= dt; rT = s.passR; }
      // the leader covers the line of somebody close behind, from silver on
      else if (race && this.lv >= 1 && !bend && ahead < -LONG && ahead > -16) rT = lerp(rT, clamp(me.r, RIN, 28), clamp(this.lv * 0.2, 0, 0.6));
      s.vr = damp(s.vr, clamp((rT - s.r) * 2.6, -9, 9), 6, dt);
      s.r = clamp(s.r + s.vr * dt, RIN, ROUT);
      s.v = damp(s.v, want, s.v < 30 ? 2.1 : 2, dt);
      this.advance(s, s.v, dt);
      if (s.q >= FIN) s.fin = t - (s.q - FIN) / Math.max(8, s.v);
    }
    // nobody stands inside anybody else
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], dq = a.q - b.q, dr = a.r - b.r;
      if (Math.abs(dq) >= LONG || Math.abs(dr) >= WIDE) continue;
      const mine = a.me || b.me, front = dq > 0 ? a : b, back = dq > 0 ? b : a;
      if (Math.abs(dr) < 1.7 && Math.abs(dq) > 1.6) {
        back.q = front.q - LONG; const vf = front.v + (front.boost || 0);
        if (back.me && back.v + back.boost > vf + 1 && !back.bumpT) { back.bumpT = 0.6; this.ctx.sound.clack(0, 'tumble', 0.7); this.ctx.buzz('bad'); this.shake(0.4); this.ctx.hud.say('Bump!', 'white', { dur: 0.4 }); front.v += 1.5; }
        back.v = Math.min(back.v, vf - 1); if (back.boost) back.boost *= 0.4;
      } else {
        const push = (WIDE - Math.abs(dr)) * (dr >= 0 ? 1 : -1), wa = a.me ? 0.35 : b.me ? 0.65 : 0.5;
        a.r += push * wa; b.r -= push * (1 - wa);
        for (const s of [a, b]) if (s.r < RIN || s.r > ROUT) { const o = s === a ? b : a, d = s.r < RIN ? RIN - s.r : ROUT - s.r; s.r += d; o.r += d; }
        if (mine && this.phase === 'race' && !this.me.bumpT) { this.me.bumpT = 0.5; this.ctx.sound.clack(0.35, 'tumble', 0.4); this.ctx.buzz('tick'); this.shake(0.2); }
      }
    }
  }
  order() { return [...this.skaters].sort((a, b) => (a.fin != null && b.fin != null ? a.fin - b.fin : (b.fin != null) - (a.fin != null) || b.q - a.q)); }
  spray(s, n = 3) { const p = ovalAt(s.r, s.q); this.particles.emit(p.x, Y + 0.4, p.z, { n, spread: 5, up: 4, color: 0xffffff, size: 0.7, life: 0.4, alpha: 0.7, grav: 14 }); }

  frame(dt, real) {
    const { hud, sound } = this.ctx, tt = this.ctx.time(), P = this.phase, me = this.me, live = P === 'race' || P === 'count' || P === 'over';
    const ord = this.order(), lead = ovalAt(ord[0].r, ord[0].q);
    this.ambient(dt, tt, lead);
    for (const s of this.skaters) this.poseSkater(s, tt, dt, ord.indexOf(s));
    { const p = ovalAt(me.r, me.q); this.ring.visible = P === 'race' || P === 'count'; this.ring.position.set(p.x, Y + 0.06, p.z); }
    // slipstreams, brightest for the one you could use
    for (const s of this.skaters) {
      if (s.me) continue;
      const d = s.q - me.q, on = P === 'race' && d > 1 && d < 46 ? clamp((46 - d) / 14, 0, 1) : 0, p = ovalAt(s.r, s.q - 7);
      const m = s.wake; m.visible = on > 0.02;
      if (!m.visible) continue;
      const h = ovalAt(s.r, s.q); m.position.set(h.x, Y + 0.05, h.z); m.rotation.y = Math.atan2(p.x - h.x, p.z - h.z);
      const hot = me.draft > 0.4 && d < DRAFT[1] + 1 && Math.abs(s.r - me.r) < SIDE * 1.4;
      m.material.opacity = on * (hot ? 0.95 : 0.6); m.material.color.set(hot ? (me.charge >= 1 ? 0x57f08a : 0xffd34d) : 0x7fd8ff);
    }
    if (live) {
      const t = this.gone == null ? 0 : P === 'over' ? me.fin : tt - this.gone;
      hud.num(P === 'count' ? '' : t.toFixed(P === 'over' ? 2 : 1), P === 'race' ? `lap ${me.lap + 1} of ${LAPS}` : '');
      hud.ladder(ord.map((s, k) => ({ c: s.c, text: s.fin != null ? s.fin.toFixed(2) : ORD[k] })));
      const place = ord.indexOf(me);
      if (P === 'race' && this.lastPlace != null && place < this.lastPlace && this.t > 0.8) { sound.climb(place); if (place === 0) hud.say('In the lead!', 'gold', { big: true, dur: 0.9 }); }
      this.lastPlace = place;
      if (P === 'race') {
        const l = Math.floor((ord[0].q - START_Q) / LAPQ); this.setLapBoard(l >= LAPS - 1 ? 'Last lap' : `Lap ${Math.max(1, l + 1)}`);
        this.excite = 0.3 + 0.5 * clamp(me.q / FIN, 0, 1);
      }
    }
    if (P === 'race' && (me.charge > 0.05 || me.draft > 0.3)) hud.gauge(me.charge, { tone: me.charge >= 1 ? 'green' : 'gold', label: me.charge >= 1 ? 'Swing out!' : 'Slipstream' }); else if (P !== 'attract') hud.gauge(null);
    const v = me.v + me.boost;
    sound.setLoop('hiss', P === 'race' ? 0.06 + v / 260 : 0, 2400 + v * 30);
    hud.rush(P === 'race' ? clamp((v - 33) / 14, 0, 0.8) + me.draft * 0.12 : 0);
    this.camera(real, tt);
  }

  poseSkater(s, tt, dt, place) {
    const fig = s.fig, p = ovalAt(s.r, s.q), P = this.phase, h = Math.max(0.01, dt);
    fig.ground = true;
    const slip = clamp((s.vr || 0) / Math.max(12, s.v || 1), -0.4, 0.4);
    fig.root.position.set(p.x, Y, p.z);
    fig.root.rotation.set(0, Math.PI / 2 + p.dir - slip * 0.7, 0);
    if (P === 'attract' || P === 'ready' || P === 'count') {
      const w = tt + s.idle, set = P === 'count' ? clamp(this.t * 3, 0, 1) : 0, k = Math.floor(w / 3) % 3;
      if (!s.v) { fig.setExpression('happy'); fig.setPose(blendPose(P === 'attract' && k === 1 ? POSES.wave(w) : POSES.stand(w), { ...REST, y: -0.9, lean: 0.85, hipL: 1.0, hipR: 0.4, kneeL: 1.2, kneeR: 0.7, shL: -0.5, shR: 0.9, abL: 0.1, abR: 0.1, elL: 0.3, elR: 0.6, head: -0.3 }, set)); return; }
    }
    const end = P === 'over' || P === 'done';
    if (end && s.v < 15 && (s.me || s.fin != null)) {
      const w = tt + s.idle; s.stood = damp(s.stood || 0, 1, 4, dt);
      fig.setExpression(place === 0 ? 'wow' : place === 3 ? 'sad' : 'happy');
      fig.setPose(place === 0 ? POSES.cheer(w) : place < 3 ? POSES.wave(w) : POSES.stand(w)); return;
    }
    // the crouch: one hand on the back, the legs pushing out in turn, leaning into the bends
    const v = s.v + (s.boost || 0);
    s.anim = (s.anim + (0.5 + v / V * 0.55) * dt) % 1;
    const a = s.anim * TAU, sn = Math.sin(a), pushL = Math.max(0, sn), pushR = Math.max(0, -sn);
    s.lean = damp(s.lean, (p.bend ? 0.85 : 0) - slip * 1.6, 7, h);
    if (Math.sign(sn) !== s.foot && s.me && P === 'race') { s.foot = Math.sign(sn); this.ctx.sound.play('skate', { v: 0.45 + 0.55 * clamp(v / V, 0, 1), pan: 0.2 * s.foot }) || this.ctx.sound.blipAt(150, 0.02); }
    fig.setExpression(s.me && s.boost > 5 ? 'wow' : 'focus');
    fig.setPose({
      ...REST, y: -1.0, lean: 0.95, head: -0.55, twist: 0.12 * sn,
      hipL: 0.85 + 0.25 * pushR, hipR: 0.85 + 0.25 * pushL, kneeL: 1.25 - 0.55 * pushL, kneeR: 1.25 - 0.55 * pushR,
      spL: 0.05 + 0.45 * pushL, spR: 0.05 + 0.45 * pushR, ankL: 0.2, ankR: 0.2,
      shL: -0.35, shR: -0.35 + 1.4 * Math.max(0, -sn) * (s.lean > 0.5 ? 1 : 0.6), elL: 1.4, elR: 0.25, abL: 0.25, abR: 0.15,
      roll: -0.55 * s.lean,
    });
    if (dt > 0 && v > 6) {
      const yaw = fig.root.rotation.y, bx = p.x - Math.sin(yaw) * 2.2, bz = p.z - Math.cos(yaw) * 2.2;
      this.scratch.add('s' + s.i, bx, Y + 0.03, bz, 0.35, 0.3);
      if (Math.random() < (s.boost > 3 ? 0.9 : 0.2)) this.particles.emit(bx, Y + 0.3, bz, { vx: 0, spread: 2.5, up: 2.5, color: s.boost > 3 ? 0xffe27a : 0xffffff, size: 0.6, life: 0.4, alpha: 0.7, grav: 10, n: s.boost > 3 ? 2 : 1 });
    }
  }

  camera(dt, tt) {
    const P = this.phase, s = this.me, v = s.v + s.boost;
    if (P === 'attract' || P === 'ready') { const p = ovalAt(27.5, START_Q - 6); this.view({ x: p.x + 2, y: Y + 5, z: p.z, yaw: Math.PI / 2 - 0.35 + Math.sin(tt * 0.2) * 0.12, pitch: 0.16, d: 50, fov: 40 }, 0); } else if (P === 'over' || P === 'done') {
      const p = ovalAt(s.r, s.q + 3);
      this.view({ x: p.x, y: Y + 5, z: p.z, yaw: Math.PI / 2 + p.dir - 0.7, pitch: 0.24, d: 44, fov: 42 }, { all: 2.6, x: 8, z: 8 }, dt);
    } else {
      // behind and above, looking into the bend
      const p = ovalAt(lerp(s.r, 27, 0.35), s.q + 10), h = ovalAt(s.r, s.q + 7);
      this.view({ x: p.x, y: Y + 2.5, z: p.z, yaw: -Math.PI / 2 + h.dir, pitch: 0.46, d: 50, fov: 46 + clamp(v - V, 0, 12) * 0.7 }, { all: 4, x: 13, z: 13, yaw: 6 }, dt);
    }
    this.ctx.R.setFocus(0.4, 0.45, 0.7);
  }
}

export default {
  id: 'speedskating', name: 'Speed skating', season: 'Winter', better: 'lower',
  how: [{ g: 'slide', text: '<b>Slide</b> to move across the ice. The inside is the short way.' }, { g: 'hold', text: 'Tuck in <b>behind a rival</b>, then swing out: slingshot!' }],
  goal: 'Three laps, first over the line',
  models: ['kitchen', 'home', 'xmas'],
  loading: 'Freezing the baking tray…',
  create: (ctx) => new SpeedSkating(ctx),
};
