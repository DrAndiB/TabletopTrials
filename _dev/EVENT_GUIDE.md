# Tabletop Trials: how to build an event

An event is two modules: `js/stages/<id>.js` (the room, the props, the figurines and everything that moves by itself)
and `js/events/<id>.js` (the rules, the poses, the camera and the display). The stage extends `Play` (`js/play.js`),
the event extends the stage. Register it in `js/events/index.js`, with an icon.

## What makes a good one
- One thumb, one idea, understood after the first try. If the card needs a third sentence, the event is too clever.
- 12 to 30 seconds a go, and the player is always the one playing. Rivals run alongside, or are marks to beat. Only in
  curling do they take turns: their throws run faster than the player's, and a tap hurries them along.
- `shared: true` in an event's definition: in Together the whole family plays it in one game (each competitor has `hand`
  and `easy`), instead of one go after the other.
- A safe way that works and a greedy way that is faster. Mistakes cost speed or points, never a long wait.
- A miss must look like the player's fault: show the moment (gold on the floor, a ring, a line), not a meter.
- Words on the screen are two or three at most, and never over the thing the player has to look at.

## Units, axes, look
- 1 unit = 1 cm. A figurine stands about 8.3 tall and faces +z by default. y is up, the floor is y = 0. Side-on events
  run along +x.
- The world is a real playroom photographed with a macro lens: real objects at roughly real sizes, everything
  improvised by kids. No brands, no real logos, and no reference to the Olympic Games (no rings, torch, anthems or
  the word).
- Three levels of detail (landmarks, medium props, fine scatter), proper materials, contact shadows (`K.contact`).
  Nothing floats, and nothing stands inside anything else: run the placement check.

## The contract
```js
export default {
  id: 'sprint', name: 'Sprint', season: 'Summer', better: 'lower',   // how results rank
  goal: 'First to the wool tape',
  how: [{ g: 'tap2', text: 'Tap <b>as each foot lands</b> …' }],      // one or two; g picks the little finger animation
  loading: 'Chalking the lanes…',
  quiet: true,                                                         // optional: no background music, it makes its own
  create: (ctx) => new Sprint(ctx),
};
```
- `async build()`: everything static. Runs once per visit to the room.
- `reset()`: sets up a go. Runs after `build()` and again on every retry, so everything that changes belongs here.
  It does not run on the title screen (`phase === 'attract'`).
- `start()`: the go begins. The HUD has just been cleared, so elements of your own go into `#event-hud` here.
- `update(dt)`: the rules, 120 times a second. `ctx.presses()` gives `{ k: 'down' | 'up' | 'swipe', t, dir, … }` since
  the last call on the game clock; `ctx.stick` has `down`, `dx`, `dy`, `steer()` and `lift()` (-1..1).
- `frame(dt, real)`: per picture: poses, camera, particles, HUD. Never create materials here.
- `ceremonySpot()`: where the podium goes: `{ x, y, z, ry?, style, gear, yaw, pitch, width, bob? }`. Hide anything
  here that would stand in front of it.
- `dispose()`: anything that is not under `ctx.kit.group`.
- End with `this.done(value, sub, { dnf })`.

## What `Play` gives you
- Difficulty: `this.lv` is 0 (bronze) to 3 (champions), up to 4 late in the Games. `this.at([a, b, c, d])` picks a
  number for it, `this.win(w)` a timing window (wider with the Easy helper).
- Rivals: `setMarks(par, gap, fmt, { step, better })` gives them results to beat, `chase(mine, better)` keeps the
  ladder, `Pacer` runs them alongside at that pace.
- Feel: `hit(q, word)`, `miss(word)`, `punch()`, `shake()`, `ctx.slow(k, dur)`, `ctx.buzz(kind)`, `ctx.sound`.
- Camera: `view({ x, y, z, yaw, pitch, w | d, fov }, rate, dt)`, where `w` is how much of the room an upright phone
  shows across; `cut()` for a hard cut.
- `beginCount()` and `countdown(presses)`: "Ready…" and GO at a moment nobody can guess.
- The game log (`js/log.js`): `hit` and `miss` are noted by themselves, `jot('…')` adds a line with the numbers that
  tell how a go went (how early, how far off, how long). Raise `RULES` there whenever scoring, timing or rivals
  of an event change (a new event is no reason).
- `reset()` runs again for "Again" and "Start again": set every counter there, not only in `build()`.
- Do not name a field of a stage like a method of `Play` (`win`, `at`, `to`, `view`, `hit`, `place` …).

HUD (`js/hud.js`): `num`, `say`, `sayAt`, `hint`, `gauge`, `tries`, `combo`, `tag`, `ladder`, `rush`, `bump`.
Props, crowds and banners are in `js/props.js`, windows, fairy lights, pets and other room furniture in
`js/venues.js`, materials and geometry helpers in `js/kit.js`, particles in `js/fx.js`.

## Models
Name the model sets an event needs in its definition: `models: ['toys', 'living']`; they are loaded before `build()`.
`js/dressing.js` places them (`S` lists what there is). A new or changed model is a function in `_dev/models/<set>.py`:

```
blender --background --factory-startup --python-exit-code 1 --python _dev/models/build.py -- <set> <work folder>
python _dev/models/borrow.py <clone of the TabletopTurbo repo> [set ...]     (single models from Tabletop Turbo)
```

Furniture from a set casts its shadow through a simple stand-in shape. New shader code costs loading time on Windows:
keep detail in the shared noise texture (`uNoise` in `js/models.js`) instead of adding noise functions.

## Sound
- `sound.play(name, { v, pan, rate, when })` for a recorded effect (names and levels: `LEVEL` in `js/samples.js`). It
  returns false when the recording is missing: `sound.play('cork') || sound.pop()`.
- Loops: `sound.setLoop('hiss' | 'wind' | 'fan' | 'brush' | 'water', level)` every frame, 0 for silence. Name the event's
  recordings in `LOOPS` and, for `hiss`, in `SURFACE` in `js/audio.js`. Pausing silences them by itself.
- `quiet: true` in the definition: no background music, because the event makes its own (the sprint).
- The crowd stays silent. Recordings are CC0 only and listed in `audio/CREDITS.md`; music is our own.
- How to make them, and how loud things should be: `_dev/sound/README.md`.

## Balance
`_dev/tools/checks/bots.js` plays every event with a given error in its timing. Aim for: a casual player wins the
bronze round about two times in three, a decent one silver about every other time, a good one gold about every other
time, and the champions' round stays hard for everybody. Real thumbs do worse than the scripts: `HUMAN()` in
`bots.js` swaps in players for swimming and the halfpipe that make the mistakes seen in game logs. Trust logs first.
Test players must move like a thumb: long swipes in several steps, taps a little late.
After two lost goes the level drops step by step, down to -0.4; `at()` goes on below 0, so keep an eye on lists whose
numbers must not pass a limit.

## Testing
From `_dev/tools`, with `python serve.py 8171 ../..` running:

```
python drive.py "test=1&event=<id>&quality=low" "jsf:checks/bots.js;;wait:300;;js:TABLE('<id>').join('\n')"
python drive.py "test=1&event=<id>&quality=low" "jsf:checks/bots.js;;wait:300;;jsf:checks/placement_check.js"
python drive.py "test=1&event=sprint&quality=low" "jsf:checks/bots.js;;wait:300;;jsf:checks/reset_check.js"
python flow.py 412x892 out games
```
Lint: `npx eslint -c _dev/tools/eslint.config.mjs js` (needs the `globals` package).
