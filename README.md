# Tabletop Trials

Tiny wooden athletes, a whole house as their stadium: a multi-sport game of eighteen quick events for one thumb.
A chalk track on the floorboards, a dolphin race in the bathtub, a bobsled run down poster tubes, ice hockey in the
freezer, with stuffed animals, garden gnomes and ice lollies watching. Sibling of [Tabletop Turbo](https://github.com/DrAndiB/TabletopTurbo).

## Play
- **The Games**: five events out of the eighteen, about three minutes. Three rivals, points after every event, a
  podium at the end. Win and the next Games open, with stronger rivals. One second try per Games.
- **Events**: every event on its own. Win the bronze round to open silver, then gold, then the champions' round.
  "Again" is back at the start within a second. Chocolate coins open hats.
- **Together**: two to four players hand one phone round. Whoever has had a go runs along at their own mark, so the
  next one has something to chase; curling is one game for all of them, throw by throw. "Easy" gives small hands more
  time for every tap.

| Event | What the thumb does |
|---|---|
| Sprint | Tap as each foot lands on its chalk print. Every hit plays the next note of a galop and makes you faster. |
| Hurdles | Tap to jump, hold for the high red ones. The later you jump, the faster you get. |
| Swimming | Dolphin style: hold to dive, let go to leap, through the curtain rings; press as you touch the water. |
| Diving | Hold to bend the ruler, let go to jump; hold to spin, let go to go in straight. One more somersault? |
| Javelin | Slide to aim the dotted line through the balloons, let go as close to the red line as you dare. |
| Pole vault | Press and hold on the gold tape to plant the straw, let go when it stands up straight. |
| Speed climbing | Up the fridge on magnets: tap left or right, wherever the next one is. Ten right in a row and you leap. |
| Hammer throw | A tea bag on the picnic blanket. Draw circles to spin it faster, let go as it flies over the gold. A cup of tea is worth ten metres. |
| Flying rings | Along the washing line from ring to ring: let go when your ring is on the gold. Too soon, and it is a bounce on the bed sheet. |
| Ski jump | Hold to crouch, let go on the gold tape, slide up and down to ride the fan's wind, let go to land. |
| Speed skating | Slide across the ice: the inside is short, a rival's slipstream is fast. Swing out for a slingshot. |
| Curling | Two rounds of three caps each, everybody throws in turn, and the second round goes the other way round: pull back and let go like a catapult, rub to carry or bend the cap. Knock the others off the target. A tap hurries the rivals along. |
| Bobsled | Slide to steer onto the gold strips, round the toys left in the tube. |
| Halfpipe | Hold, let go when the gold lights up for height, swipe where the arrow points for tricks. Land in time. |
| Biathlon | Three laps, a stop at the range after the first two. Hold and let go to keep the pulse in the green: the longer, the faster. Let go before the range; there, tap as the sight crosses the cap. |
| Downhill | Down the stairs on the folds of a duvet: hold on the way down to be heavy, let go before the hill to fly, hold again when the ring on the duvet is on the gold. |
| Figure skating | On the mirror of a music box: slide from note to note and be there when the ring closes; on a star, let go to jump. What you catch, you hear. |
| Ice hockey | Twenty seconds in the freezer: flick the liquorice past the penguin. Through the gold gate it counts three. |

Touch, mouse or keys: space is a tap, the arrows slide and swipe, Escape pauses. It plays upright and sideways.
**Game log** (in the options): the game notes every go on the device, with timings, misses, places and frame rates.
Nothing is uploaded. Copy or send it to whoever works on the game, and it can be tuned to how you really play.
There is an Android app too: the same game in a Capacitor wrapper, see [`app/README.md`](app/README.md).

## How it is meant to feel
1. One thumb and one idea per event, clear after the first try.
2. Under half a minute a go, and no waiting for a computer's turn. Two exceptions, asked for: the biathlon has a last
   lap after the second shooting (about a minute), and curling is played in real rounds (up to a minute and a half).
3. Safe is easy, greedy is fast: the last moment before the hurdle, the one extra somersault, the balloon close to
   the line.
4. Losing by a little, and back at the start at once.

## Run it locally
No build step. Serve the folder and open it in a browser:

```powershell
python _dev/tools/serve.py 8171 .
# then open http://localhost:8171/
```

## Under the hood
- three.js r186 as a single local ES module bundle (`vendor/`), plain ES modules, no framework.
- An event is two files: `js/stages/<id>.js` is the room, the props and the figurines, `js/events/<id>.js` the rules,
  the poses, the camera and the display. Both build on `js/play.js`. See `_dev/EVENT_GUIDE.md`.
- The rules run on a fixed 120 Hz step, and presses carry their real timestamps, so timing does not depend on the
  frame rate. `js/stick.js` turns fingers, mouse and keys into one stream of presses, slides and swipes.
- Figurines are one skinned mesh each, posed from flat numeric poses (`js/figurine.js`).
- Figurines, stuffed animals, hats, gear and much of the furniture are modelled with Blender scripts (`_dev/models`) and
  loaded from `models/*.props` by `js/models.js`. They carry no textures: colour and material are stored per vertex,
  wood grain and fur are worked out in the shader.
- Lighting and post-processing: reflections tinted to each room, mirror reflections on ice, table and water,
  tilt-shift blur, a colour grade, bloom and ambient occlusion. "Auto" picks the quality and lowers it if frames drop.
- Flags are drawn from their official constructions on canvas (`js/flags.js`). Sound: recorded effects,
  instruments and rooms, and our own tunes played by a toy band (`js/samples.js`, `audio/`, sources in
  `audio/CREDITS.md`, made with `_dev/sound`). `js/audio.js` has a synthesised stand-in for every recording that is
  missing or not loaded yet.

## Checks
The tools in `_dev/tools` use Playwright with Edge. `drive.py` moves the clock by script and takes pictures, `flow.py`
plays a whole session in real time by touch. `checks/bots.js` holds scripted players for all eighteen events (win rates
at every level), `checks/placement_check.js` looks for anything floating, sunk or standing inside something else.
