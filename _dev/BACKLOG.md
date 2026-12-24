# Backlog

## Open
- The whole rework (v28) was balanced with scripted players, not with people. After playing on a real phone, look at:
  the marks per level (`PAR` at the top of every event), whether the bronze rounds are too easy or too hard, and
  whether any event wants a different thumb movement.
- Halfpipe: the jump from silver to gold is the steepest of all twelve.

## Done (v29): models and sound
- Figurines, crowd, hats and gear remodelled in Blender; every room furnished with models (partly from Tabletop Turbo).
- Recorded effects, loops for skates, skis, sled, board, brush and water, a background recording for every room, and the
  three tunes played by a toy band, with jingles for win, place, lose, record and podium. The synthesiser stays as a
  stand-in. Nothing sounds on when the game is paused or the app is in the background.
- Game log in the options; biathlon no longer skips a shooting after "Start again"; the pole vault is much harder.

## Done (v28): the rework
- New flow: the Games (five events, about three minutes), Events (bronze, silver, gold, champions' rounds) and Together
  (one phone handed round). Set-up screens, fly-ins, key settings, split screens and computer turns are gone.
- One thumb for everything, upright first. All twelve events have new rules; each takes 12 to 50 seconds.
- Retry within a second, rivals that can be seen or have a mark to beat, coins, hats, records, second try.
- Shading fixed (dark patches inside thin things, dark boxes round glows); memory no longer grows with every event.

## Done (v27)
- Phone mode: one touch player plays with gestures on the whole screen instead of the three pads; every event
  reworked to one natural gesture (see the README table), a hint pill with an animated finger instead of the
  sentences, vibration for every stroke, a phone HUD (flags instead of names, nothing under the corner buttons,
  meters out of the athlete's way in landscape) and a closer camera on an upright phone.
- Playing alone: computer turns fast-forward by themselves, the fly-in shows once per event, "Again" skips the
  intro and the ceremony and shows the house record to beat.
- Android app: Capacitor wrapper in `app/`, built by GitHub Actions into the android-preview release.

## Done (v26)
- Crowd sounds removed for now; quiet chip-tune music instead (menu theme, summer march, winter waltz).
- Placement check across all events; fixed: halfpipe riders waiting in mid-air past the end of the deck, the curler crouching inside the eraser, ski jumpers, banners and snowmen sunk into or floating over the rugs, a snowman floating off the end of the sofa, bobsleds parked through their crews.

## Done (v25)
- The toy-voice crowd was too much: a human stadium crowd instead (a quiet murmur of many people talking, roars, groans, whistles, applause), kept low so the athletes are heard.

## Done (v24)
- The wind-like crowd murmur is gone: crowds chatter in their own voices; rooms got reverb and background sounds; a little opening tune for the fly-in; fanfare at the ceremony.

## Done (v23)
- Ceremonies clear crowd members that would cover the podium; ski jump podium moved in front of the snowmen.
- Bobsled ceremony: podium past the parking row, the sleds lined up in front of it.
- Halfpipe: the rider settles, rides out of the pipe and skids to a stop before the score.
- Bobsled: always two runs, reverse order in run 2, split times against the leader.
