# Backlog

## Open
- The whole rework (v28) was balanced with scripted players, not with people. After playing on a real phone, look at:
  the marks per level (`PAR` at the top of every event), whether the bronze rounds are too easy or too hard, and
  whether any event wants a different thumb movement.
- Halfpipe: the champions' round cannot be won by waiting for the light, only by letting go a moment before it.

## Done (v36): the first log of the six new events (rules 8)
After 75 goes in the six new events, 53 of 54 coins. Wishes for it: gold in the rings only without a fall, skating stays quite challenging, hockey and climbing
as they are, the downhill harder.
- Rings: 27 goes, 61 falls. The player let go about 0.4 s after every catch; the gold came after 0.24 to 0.35 s, but after a jump that was
  0.24 s late only after 0.42 s, because the swing started from its lowest again: 14 of 27 fell. `LOW` is now close to `MID`, so the rhythm holds. A
  gold mark on the way of the hands shows where to let go; a moment too soon still counts (`EARLY`, less from round to round). From
  `GOLD` on (also when the rivals ease off) a fall costs so much that only a run without one wins.
- Figure skating: 27% of the notes missed after a caught one, 68% after a missed one, 8% with two beats of time. The skater keeps closer to the
  thumb, a note counts a moment before and after its ring closes, circles about a tenth bigger; in bronze the box plays the middle notes of the
  quick bars itself. Marks are a share of all points now, hard to get on purpose.
- Downhill: 43 of 69 landings were bumps, but the coins came quickly. A ring on the duvet shows where holding now would land (red: a bump, green:
  not), marks about 7% faster.
- Hammer: a wider way out for bronze (the first throws went into the net, let go too late). Climbing and hockey: rules untouched.
- Log: how early or late a fall was, how far off a missed note, how clean every landing, which wrong taps came right after a leap (l) or a slip (s),
  seconds to aim.
- `FIT` in `_dev/tools/checks/bots.js`: players fitted to this log for rings and skating (`TABLE('rings', 40, [['log', 'log']])`). The others are far
  better than people there; use these for the marks.
- Not done, as the player finds climbing easy enough: 9 of 29 wrong taps came right after a leap, 8 right after a slip (one magnet back, so
  "Other side!" is often wrong then).

## Done (v35): six more events
Asked for ("Generally works quite well for me. Can you add 6 more disciplines, 3 summer, 3 winter. Surprise me!").
- Summer: climbing (kitchen fridge), hammer throw (picnic in the garden), flying rings (washing line in the garden).
  Winter: downhill (duvet laid down the stairs), figure skating (music box), ice hockey (freezer). Each has a thumb movement that no other event has: sides,
  circles, letting go of a swing, weight, sliding in time, flicking.
- New crowds: garden gnomes, nesting dolls, ice lollies. New sets of models: `garden`, `frost`, `dresser`. Four hats for 40 to 54 coins.
- The waltz of the music box is our own; what the player misses stays silent, the accompaniment goes on.
- The rules of the twelve older events are as they were, so `RULES` stays at 7 and their goes in the log still count.
- Balanced with scripted players only. Look at first in a log: hammer (how far off the letting go is), rings (early or late against the gold), figure
  skating (how far from the notes: the scripted players follow the thumb better than people do), hockey (share of saves).

## Done (v34): halfpipe marks (rules 7)
- First go in a log after the swipe fix: 295 points, 20 of 20 tricks right, three a jump (79 before). The marks had been
  lowered together with the fix, for test players who manage two a jump: gold back to 155, champions 190 -> 240.
- 36 of 36 coins in that log, but no go yet in a champions' round with these rules, and none at all in the Games.

## Done (v33): one thumb movement is one swipe, gold within reach (rules 6)
After a log of 116 goes, 35 of 36 coins ("Generally quite ok now. Some golds are challenging").
- Halfpipe: a swipe of ordinary length counted two to five times, so nearly every trick after the first was wrong (first
  trick right in 85 of 123 jumps, second in 11 of 101) and many falls were not the player's. `js/stick.js` now sees one
  swipe per movement; without lifting, the next one starts where the finger turns or after a rest. The test players used
  to swipe just far enough for one; now they swipe as far as a thumb does.
- Marks for silver and gold in sprint, swimming, ski jump and halfpipe set so that a player like the one in the log wins
  gold in a quarter to half of the goes (sprint 3% before, swimming 4%). The champions' marks came down a little too.
- Swimming: the dots show where letting go in a tenth of a second leads; rings, entries and depth kinder in silver, gold.
- Biathlon: taps came 40 ms late on average, so the shot also counts where the sight was 45 ms before.
- After two lost goes the rivals ease off faster (0.2 of a level a go instead of 0.12, at most 0.6 as before).

## Done (v32): fair rivals in the biathlon, curling in two rounds (rules 5)
Asked for after 57 goes on a phone; the records start anew with it (`SINCE` in `js/save.js`), coins and hats stay.
- Biathlon: the rivals used to make up for their misses by skiing faster than the player can. Now each has a pace of
  their own, below the player's full speed, and loses the time of every penalty loop. Their loops are written over them.
- Biathlon: a bar shows the speed that builds up in the green; before the range the green moves down to a calm pulse
  and easing off costs nothing; a miss says too early or too late, and the loops say when the pulse was too high.
- Halfpipe: all 21 jumps in the log let go after the edge, because the gold lit up only 0.26 s before it. It lights up
  earlier now, time slows down until the first pushes have worked, and letting go late is forgiven for longer. The gold
  round is less of a cliff: the arrow goes away there too when no other trick fits.
- Curling: two rounds of three caps each, in turn, the second in reverse order. The player starts and has the last cap.
- "Start again" counts as a lost go, and the help after lost goes stays when the event is left.
- Still open: ski jump, swimming and bobsled in gold were not won yet in the log; wait for goes with rules 5.

## Done (v31): a last lap, and curling in rounds (rules 4)
- Biathlon: a full last lap after the second shooting, straight past the range, with a bell. Marks up by one lap.
- Curling: three rounds, two caps each a round, everybody throws in turn. The rivals really throw: they try a few throws
  in their head, take the best one and stray from it by level (`ERR`). All caps on the target count when everybody has
  thrown, then the table is cleared; the leader throws first in the next round, the last one has the last cap. About 85
  seconds for a scripted player, 65 with a tap at every turn of the others.
- Together: curling is one game for the whole family.

## Done (v30): the first game log from a phone (rules 3)
- Swimming was lost five times out of five in the bronze round (20.5 to 24.5 s against 19.8 s, always too low at the
  rings): a dotted line shows where letting go would take you, gold when it goes through a ring; dives are shallower,
  rings, entries and the wall kick more forgiving in the first rounds; marks for silver and up set for people.
- Halfpipe, 7 jumps without a push: wider gold that lights up and can be felt, words that say what went wrong, no arrow
  when no further trick fits (bronze and silver), the log notes why there was no push.
- The help after lost goes did nothing in the bronze round, because `Play.at()` stopped at level 0. Fixed for all events.
- Harder silver: javelin, curling, ski jump, speed skating (all won at the first go).
- Still thin: one go each for most events, nothing yet from sprint and biathlon or from the gold rounds.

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
