// Recorded sound, in audio/: short effects and single instrument notes (one file each, cut by the numbers in
// data/sounds.js), loops for skates, skis and wind, one background per room, and the music. All optional: whatever is
// missing or not there yet is synthesised by audio.js instead. Sources: audio/CREDITS.md. How it was made: _dev/sound.
import CUTS from './data/sounds.js';
import JINGLES from './data/jingles.js';

// how loud each effect is in the game, in dB on the scale of `loud` in data/sounds.js, matched against the synthesised ones
const LEVEL = {
  step: -42, soft: -42, tumble: -32, domino: -31, splash: -27, splish: -32, bubbles: -36, whistle: -30, whistleLong: -29, pop: -30, twang: -31, boing: -34,
  cork: -30, cap: -33, pillow: -31, dart: -31, whoosh: -35, coin: -33, pen: -34, popper: -31, card: -37, tape: -34, click: -42, block: -35, skate: -39, ski: -39, crunch: -33,
};
const NOTE_LEVEL = { xyl: -34, glk: -38, rec: -37, mar: -38 };
// loops at full level (1); lp: how far the sound opens up with the level, in Hz
const LOOP_LEVEL = { skate: -28, ski: -29, board: -28, sled: -30, slide: -31, brush: -35, wind: -33, fan: -40, water: -33 };
export const SONG_LOOPS = { menu: 65.084739, summer: 60, winter: 51.428571 };
const db = (x) => Math.pow(10, x / 20);

const bufs = new Map(), busy = new Map();
const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;

// audio/<file>.mp3, decoded; null if it cannot be had. Works before the first tap, when there is no sound output yet.
export function load(file) {
  if (bufs.has(file)) return Promise.resolve(bufs.get(file));
  if (!busy.has(file)) {
    busy.set(file, (async () => {
      const res = await fetch(new URL(`../audio/${file}.mp3`, import.meta.url));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await new Offline(1, 1, 44100).decodeAudioData(await res.arrayBuffer());
      bufs.set(file, buf);
      return buf;
    })().catch((e) => { console.info(`audio/${file}.mp3:`, e.message); return null; }).finally(() => busy.delete(file)));
  }
  return busy.get(file);
}
export const have = (file) => bufs.get(file) || null;
// long files take a lot of memory once decoded: keep only those still needed
export function keepOnly(prefix, files) { for (const k of bufs.keys()) if (k.startsWith(prefix) && !files.includes(k)) bufs.delete(k); }

const lastTake = {};
function source(ctx, buf, at, len, when, rate) {
  const s = ctx.createBufferSource();
  s.buffer = buf; s.playbackRate.value = rate;
  s.start(when, at, len);
  return s;
}
// an effect; returns its node to connect, or null when the recording is not there
export function effect(ctx, name, { v = 1, when = 0, rate = 1 } = {}) {
  const buf = have('fx'), c = CUTS.fx[name];
  if (!buf || !c) return null;
  let k = Math.floor(Math.random() * c.cuts.length);
  if (k === lastTake[name]) k = (k + 1) % c.cuts.length;   // never the same take twice in a row
  lastTake[name] = k;
  const [at, len] = c.cuts[k], g = ctx.createGain();
  g.gain.value = db(LEVEL[name] - c.loud) * v;
  source(ctx, buf, at, len, ctx.currentTime + when, rate * (0.97 + Math.random() * 0.06)).connect(g);
  return g;
}
// one note of an instrument: the nearest sample, a little faster or slower
export function note(ctx, inst, midi, { v = 1, when = 0, dur = 9 } = {}) {
  const buf = have('inst'), c = CUTS.inst[inst];
  if (!buf || !c) return null;
  const [m, at, len] = c.notes.reduce((a, b) => (Math.abs(b[0] - midi) < Math.abs(a[0] - midi) ? b : a)), t = ctx.currentTime + when, g = ctx.createGain();
  g.gain.value = db(NOTE_LEVEL[inst] - c.loud) * v;
  if (dur < len) g.gain.setTargetAtTime(0, t + dur, 0.03);
  source(ctx, buf, at, len, t, Math.pow(2, (midi - m) / 12)).connect(g);
  return g;
}
// a jingle: win, place, lose, record, podium; returns { node, len }
export function jingle(ctx, name) {
  const buf = have('music/jingles'), c = JINGLES[name];
  if (!buf || !c) return null;
  const g = ctx.createGain(), s = source(ctx, buf, c[0], c[1], ctx.currentTime + 0.02, 1);
  s.connect(g);
  return { node: g, stop: (t) => { g.gain.setTargetAtTime(0, t, 0.08); s.stop(t + 0.6); }, len: c[1] };
}
// a seamless loop: the file holds it twice, so a window one loop long is seamless whatever silence the decoder adds in front
export function loop(ctx, name) {
  const buf = have(`loops/${name}`), c = CUTS.loops[name];
  if (!buf || !c) return null;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + c.loop;
  f.type = 'lowpass'; f.frequency.value = 6000; g.gain.value = 0;
  s.connect(f).connect(g);
  s.start(0, 0.12 + Math.random() * c.loop);
  return { s, f, g, full: db(LOOP_LEVEL[name] - c.loud) };
}
export const bedLoop = (room) => CUTS.amb[room];
export const loopNames = Object.keys(CUTS.loops);
