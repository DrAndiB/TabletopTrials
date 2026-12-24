// Runs one event at a time: builds its room, feeds it the player's touches on a fixed 120 Hz step, and hands
// the results back to main.js. One player is up at a time; everyone else is a rival with a time or a mark.
// See _dev/EVENT_GUIDE.md for the event contract.
import * as THREE from '../vendor/three.bundle.js';
import { makeKit } from './kit.js';
import { clamp, rng } from './util.js';
import { flagURL } from './flags.js';
import { Ceremony } from './director.js';
import { buzz } from './haptics.js';
import { loadModels } from './models.js';

const STEP = 1 / 120;
const EVENT_MUSIC = 0.45;   // the music during an event, relative to the menus: in the background
const songOf = (def) => (def.season === 'Winter' ? 'winter' : 'summer');

export class Game {
  constructor(R, stick, sound, hud) {
    this.R = R; this.stick = stick; this.sound = sound; this.hud = hud;
    this.ev = null; this.def = null; this.kit = null;
    this.state = 'idle';     // idle | attract | ready | running | done
    this.time = 0; this.acc = 0; this.paused = false;
    this.speed = 1; this.slowT = 0; this.wake = 0;
    this.clockOffset = 0;    // real seconds minus game seconds, for the timestamps of presses
    this.onEventEnd = null;  // fn({ def, results, me, rivals })
    this.track = null;       // what this go has put into the game log so far
  }

  // me: the player's competitor; rivals: three more, each with `skill` (-1..1) and perhaps `mark` (a result to
  // match, when someone else in the family has already had a go). lv: how hard it is, 0 (bronze) and up.
  async load(def, me, rivals, { lv = 0, seed = 1, attract = false, easy = false } = {}) {
    this.unload();
    this.def = def;
    this.time = 0; this.acc = 0; this.paused = false; this.speed = 1; this.slowT = 0; this.wake = 0;
    // the player gets the second lane, where the camera sees best
    const list = [rivals[0], me, ...rivals.slice(1)].filter(Boolean);
    this.competitors = list.map((c, i) => ({ ...c, index: i, human: c === me, flag: flagURL(c.code, 72) }));
    this.kit = makeKit({ scene: this.R.scene, quality: this.R.quality, seed });
    this.sound.setScene?.(def.id);
    if (!def.quiet) this.sound.prepare?.(songOf(def));
    await loadModels('figurine', 'hats', 'crowd', 'gear', ...(def.models || []));
    this.ev = def.create(this.makeContext({ lv, seed, attract, easy }));
    await this.ev.build();
    if (attract) { this.state = 'attract'; this.ev.phase = 'attract'; } else { this.state = 'ready'; this.ev.reset(); }
    this.frame(0, 0, false);   // not drawn yet: that would compile the shaders one by one, R.warmUp() does them together
  }

  // another go in the same room, straight away
  retry({ lv, seed }) {
    const x = this.ev.ctx;
    x.lv = lv; x.rand = rng(seed * 977 + 5); this.ev.r = x.rand;
    this.time = 0; this.acc = 0; this.speed = 1; this.slowT = 0; this.wake = 0; this.R.shake = 0;
    this.ev.to('ready');
    this.ev.reset();
    this.start();
  }

  makeContext({ lv, seed, attract, easy }) {
    const game = this, R = this.R, me = this.competitors.find((c) => c.human) || this.competitors[0];
    return {
      THREE, R, scene: R.scene, kit: this.kit, sound: this.sound, hud: this.hud, stick: this.stick,
      competitors: this.competitors, me, rivals: this.competitors.filter((c) => c !== me),
      lv, easy, attract, rand: rng(seed * 977 + 5), quality: R.quality,
      time: () => game.time,
      // the presses since the last call, oldest first, on the game's clock
      presses() { const q = game.stick.drain(); for (const e of q) e.t = Math.min(game.time, e.t - game.clockOffset); return q; },
      // for the game log: a letter for every hit or miss, and lines with numbers
      feel(ch, word) { const k = game.track; if (!k || game.state !== 'running') return; k.feel += ch; if (word) k.words.set(word, (k.words.get(word) || 0) + 1); },
      jot(text) { if (game.track && game.state === 'running') game.track.jots.push(text); },
      buzz: (kind) => { if (!game.paused && game.state === 'running') buzz(kind); },
      // slow motion: k = 0.3 is a third of the speed, for `dur` real seconds
      slow(k, dur) { game.speed = k; game.slowT = dur; },
      get speed() { return game.speed; },
      finish(results) {
        if (game.state === 'done') return;
        game.state = 'done'; game.speed = 1;
        game.onEventEnd?.({ def: game.def, results, competitors: game.competitors });
      },
    };
  }

  start() {
    if (this.def.quiet) this.sound.stopMusic?.(0.3);      // the event makes its own music
    else this.sound.playMusic?.(songOf(this.def), EVENT_MUSIC);
    this.sound.hold?.(false);
    this.stick.enable(true);
    this.stick.range = 60;
    this.hud.begin(this.competitors);
    this.track = { feel: '', words: new Map(), jots: [], pauses: 0, frames: 0, ms: 0, slow: 0 };
    this.state = 'running';
    this.ev.start();
  }

  caption(title, sub = '') {
    let el = document.getElementById('cine-cap');
    if (!title) { if (el) el.classList.remove('show'); return; }
    if (!el) { el = document.createElement('div'); el.id = 'cine-cap'; document.body.appendChild(el); }
    el.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}<i>tap to go on</i>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  // the closing ceremony, at the best spot in the room of the last event; resolves when tapped away
  ceremony(medallists, title, sub) {
    this.sound.stopMusic?.(0.4); this.sound.podium?.();
    const spot = this.ev?.ceremonySpot?.();
    if (!spot || !medallists.length) return Promise.resolve();
    this.hud.visible(false);
    this.director = new Ceremony(this.kit, this.R, spot, medallists);
    this.caption(title, sub);
    this.stick.enable(true);
    this.ceremonyT = 0;
    return new Promise((resolve) => { this.ceremonyEnd = () => { this.ceremonyEnd = null; this.stick.enable(false); this.caption(null); resolve(); }; });
  }

  get pace() { return this.speed * (1 - 0.85 * this.wake); }
  pause(on) {
    if (this.state !== 'running') return false;
    this.paused = on; this.sound.hold?.(on);
    if (on && this.track) this.track.pauses++;
    if (!on) this.wake = 1;                       // time picks up speed again after a pause, over a second
    this.stick.enable(!on);
    return true;
  }

  // dt: real seconds since the last rendered frame
  update(dt) {
    if (!this.ev) return;
    if (this.ceremonyEnd) {
      this.ceremonyT += dt;
      const hit = this.stick.drain().some((e) => e.k === 'down');
      if ((this.ceremonyT > 0.8 && hit) || this.ceremonyT > 12) this.ceremonyEnd();
    }
    if (!this.paused) {
      if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.speed = 1; }
      this.stick.tick(dt);
      if (this.wake > 0) this.wake = Math.max(0, this.wake - dt);
      this.acc += dt * this.pace;
      let n = 0;
      while (this.acc >= STEP && n < 24) { this.time += STEP; this.ev.update(STEP); this.acc -= STEP; n++; }
      if (n >= 24) this.acc = 0;
    }
    this.frame(this.paused ? 0 : dt * this.pace, this.paused ? 0 : dt);
  }

  // dt: game seconds (slower in slow motion), real: real seconds
  frame(dt, real = dt, draw = true) {
    if (!this.ev) return;
    this.ev.frame(dt, real);
    if (this.paused) this.sound.silenceLoops();
    this.R.shake = clamp((this.R.shake || 0) * Math.exp(-7 * real), 0, 6);
    if (this.director) { this.R.shake = 0; this.R.camera.fov = 30; this.R.camera.updateProjectionMatrix(); this.director.apply(this.R, dt); }
    if (draw) this.R.render();
  }

  // tests: advance the simulation by `sec` seconds; `each(t)` runs before every step. With `frames` the picture
  // side runs along at 60 a second (camera, poses), without it only the rules do.
  simulate(sec, each = null, frames = true) {
    const n = Math.round(sec / STEP);
    for (let i = 0; i < n; i++) {
      this.time += STEP; this.stick.tick(STEP); each?.(this.time); this.ev.update(STEP);
      if (this.slowT > 0) { this.slowT -= STEP / this.speed; if (this.slowT <= 0) this.speed = 1; }
      if (frames && i % 2) this.ev.frame(STEP * 2, STEP * 2);
    }
    this.ev.frame(1 / 60, 1 / 60);
  }

  unload() {
    this.speed = 1; this.slowT = 0; this.wake = 0;
    this.stick.enable(false);
    this.director = null;
    this.caption(null);
    if (this.ceremonyEnd) this.ceremonyEnd();
    if (this.ev) { this.ev.dispose?.(); this.ev = null; }
    if (this.kit) { this.kit.dispose(); this.kit = null; }
    this.hud.clear();
    this.sound.silenceLoops();
    this.R.shake = 0;
    this.state = 'idle';
  }
}
