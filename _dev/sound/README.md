# How the sound was made

Everything in `audio/`, `js/data/sounds.js` and `js/data/jingles.js` comes out of this folder. Python 3.10 with numpy,
scipy and soundfile, plus ffmpeg; run from here.

| What | How |
|---|---|
| Effects, instrument notes, loops, rooms, credits | `python -E tools/sounds.py ../.. [fx inst loops amb credits]` |
| Music | `python -E scores/NAME.py --encode ../..` with menu, summer, winter or jingles |

- **Sources.** Freesound previews under CC0 and the Versilian Community Sample Library (CC0). `raw/**/*.json` keeps the
  source and licence of each; the recordings themselves are not in git (`tools/fs_search.py --get` fetches them again).
- **Music.** The game's own three tunes, written as scores in Python for a toy band: recorder, xylophone, glockenspiel,
  kalimba, strumstick, clarinet, tuba, plucked bass, small drums (`scores/toyband.py`). The scripts check every note
  against the render. A file holds one loop and its reverb; the game starts the next copy exactly one loop later.
- **Loops** are stored twice in a row, so any window of one loop is seamless wherever the decoder starts.
- **Rooms** hold one loop plus two seconds, and the game fades from copy to copy.

## Levels
Set in `js/samples.js`, measured, not judged by ear. Short sounds: energy weighted like a phone speaker (`loud` in
`js/data/sounds.js`; nothing under 250 Hz, a little more above 1.5 kHz). Music, loops and rooms: LUFS. Music during an
event sits about 6 dB under the menu music, rooms 5 to 15 dB under that.
