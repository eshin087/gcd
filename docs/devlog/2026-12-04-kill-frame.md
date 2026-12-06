## 2026-12-04 — The death blow's kill frame, the dash-through and the hit looks (combat/kill-frame, ADR-kill-frame)

**What changed.** After the owner's Unity reference clip: the death blow (`?killfx=a|b`) opens the boss
with a steel cut and spurts of his blood, then 8 impact frames (paper with ink fighters, black, red) on
the real clock; `b` has one dark flash instead of two. Round 1 (a crimson starburst and long streaks) was
judged too messy and big; this is round 2 after those notes. Also behind switches to try: the killing
press as a dash-through thrust (`?killMove=a`), a small starburst and rings on big hits (`?bigHit=a`),
fire and cyan crescents on landed cuts (`?crescent=a`). All off by default; Lab streak row buttons
`killfx`, `killMove`, `bigHit`, `crescent`.

**Round 3.** The owner meant the DEATHBLOW (a perfect parry of a blue blow), not the boss's death:
`?killAt=parry` (the default of the switch) plays the impact frames at that parry with steel sparks; `finisher`
on the deathblow's last blow with blood; `death` round 2's moment. They liked the burst on big hits: four more
looks, `?bigHit=b|c|d|e` (`BURSTS`).

**Round 4 (the owner's picks).** Defaults now: `?killfx=b` (one flash), `?killAt=finisher` (the deathblow's last
cut), `?bigHit=a` (b - e removed), and the new run-through `?dbThrough=a` (the owner: the sword should go inside him
and come out, not push him). The run-through: the finisher is always the thrust, its run-in ends 1.6 m from him (set
again through the wind-up, since the blow before still slides him), and `deathblowWaits` holds the contact until the
point is 1.25 m past his centre, so the freeze shows the blade through him. Measured in game: contact from 1.8 m (was
2.6), point 1.1 m out of his back (was 0.13 m in front of it), no slide through the hold (was 0.68 m). Three loops
(animate-move): gap 1.95 / deep 0.8 hid the exit in his cloak; gap 1.6 / deep 1.25 kept; a drawn blood spike out of
his back did not show at the game camera under the burst and gush and was dropped. At the game camera (behind the
hero) the exit is still mostly inside his silhouette: the side view shows it plainly. The headless suites keep every
switch off. STYLE's "keep it calm" carries the impact frames as the owner's exception for this one moment. Lab:
`dbThru`.

**Round 5 (2026-12-05): a clean entry** (`?killClean=a`, the default). The owner on round 4: "the sword doesn't look
like its piercing the character. make it go into the charcter and the tip disappears like its going intto him".
Filmed with every effect off, the blade already goes into him and its point vanishes: what hid it was drawn on top.
Found frame by frame (side camera, then every particle spawned in the hit frames with its caller): the kill frame's
white flash and white cut line (the duelist is drawn shifted away from the camera, so a line that starts behind his
centre lands on his front), the big hit's starburst (refHits), his own hit spark (`duelist` / `dragon` `hitSpark`),
the blade's contact flare and the damage number. On the run-through's last cut none of those is drawn
(`deathblowBareHit`; `player:hitDragon` carries `bare`), the deathblow look draws only what flies out of his back,
and the kill frame's wound moves to his back (0.5 m past his centre; its drops no longer fly back toward the hero).
Open: at the game camera the blood out of his back still prints partly over his torso (the same draw shift); not
chased past three loops. Lab: `killClean`.

**Round 6 (2026-12-05): the lance, three variants** (`?dbLance=a|b|c`, default 0, unpicked). The owner on round 5,
with the reference clip again: "it still doesn't look clear the sword went into the boss's body ... i want it to look
almost the same vfx from 02 - 04 sec mark ... show me 2-3 more variations". The reference at 12 fps: a red ring
spirals in on the target, a long white-pink lance through him far past his back with a cross flare and a halo, a
paper frame with a black ink splat, then streaks along the line both ways. Our camera looks along the thrust, so
the lance runs up the screen: 6.5 - 8.5 m of it at chest height reads as through him (the soft depth test hides
the part inside). a: lance, flare, burst out of his back; b: a + the wind-up ring; c: b + the ink splat (hot
spikes that the paper frame prints as ink) and the burst both ways, slower. Under a lance the arcing gushes are
left out: they printed as candle flames over it. First film of c: the ring was too faint and the splat sparse;
both doubled (`LANCE_LOOK`). Lab: `dbLance`.

**Round 7 (2026-12-05): the charge, then the paper** (`?dbLance=d|e`, default 0, unpicked). The owner passed on a, b
and c ("lets try again") and sent three stills of the clip: the lance as the hero moves, the impact with the streak
out of the boss's back, and the black-and-white frame at the hit; and asked to see the whole deathblow at its highest
count, not one cut. d: the charge on the blade's point through the last cut's run-in (a white core, a streak along
the point's own swing, kept 0.16 s, and back along his run, a crown of red spikes, a fan ahead), at the contact the
lance out of his back with a ring round the wound, needle sparks and red smears, then eight paper frames: a comet of
ink out of his back and the streak's lines toward the hero, tilted 0.6 rad so the splash crosses the picture on a
diagonal, their edges rust red (`uKillRim`). e: d with ten paper frames on the contact itself. What failed on the
way: the first charge at the clip's sizes was invisible (the game camera is ~28 m off, 0.1 m is ~4 px, and a line
along the thrust hides behind the two bodies), so the charge is ~3x bigger and draws the blade's own swing, which
crosses the screen; the smears piled into two white blobs until they were cooled and laid out along their length;
the comet straight along the blow printed as a solid column up the screen until it was tilted and ragged. The films
run the seven-blow deathblow (the parry count kept at six and his posture above 0 until the combo starts).

**Round 8 (2026-12-05): on every blow** (`?dbLance=f`, with `?dbAfter=`, `?dbStreak=`, `?dbInk=`; default 0, unpicked).
The owner: D over E (E's splash "too messy"), and the black and white on EVERY deathblow hit, not only the end; a red
streak following the sword before it lands, and at the hit an aftershock showing "the impact air of the motion of the
sword in a clean cool way". Asked first, they picked a short flash on each blow and D's long one on the last, and asked
to compare every look: four aftershocks (an air crescent, speed lines out of his back, the crescent and a ring, the
crescent and the lines), three streaks (red with a white-hot core, deep red, faint before the last) and three inks
(a stroke along the swing, D's comet on the last, the comet on every blow). f is D on the last blow; on every blow the
streak follows the point's own swing (`lancePrelude` now runs through the whole combo and lends the slot until its
aftershocks are gone), `deathblowLanded` hands each contact to `KillFrame.blow` (`lanceBlow`: the aftershock, the
swing kept), and before the last blow two paper frames play `tap.at` s after the contact, inside the blow's own
hit-pause, with their ink (`lanceTapInk`). What failed on the way: the state and the method were both called `blow`,
so every earlier blow's call threw (caught) and nothing drew; the aftershock aimed along the blade (hilt to point) flew
off to his side on a cut, so it flies along the bearing; the swing's own arc in the world printed as a bar up the
screen on an overhead cut, so the crescent is built in the picture's plane (its chord along the swing on screen,
turned square to the blow when the swing runs along it) and flies square to its chord; the streak piled into a round
blob while the blade rested in the coil, so a point that hardly moved draws nothing and the streak starts halfway
into the wind-up.

**Round 9 (2026-12-05): the clip's black and white, on the contact** (`?dbLance=g|h|i`, default 0, unpicked). The owner
on f: none of it; the flashes were "really distracting and hurtful to the eye", and the black and white must come "as
soon as the hit lands", "a delayed super impact", as close to the clip as we can. The clip read again at 30 fps: after
the colour impact, ONE black and white run on the finishing blow, and its ink is the impact's own shape: three paper
frames of a black splat (a blot with spikes all round, strokes trailing along the blow, flecks; small then big), a black
frame with the lines white, one with them red, a paper frame of thin fragments, one of the lance, a ring and a big comet
with a red rim, a black frame; the paper vignetted grey at its edges; then the colour lance and the burst. We had been
printing the fighters on white paper with the effects as a small part of it. g: that run from the contact itself (no
hold), each frame drawing its own shape (`lanceInkFrame`, `LANCE_LOOK.clip`), the colour lance after the frames
(`lanceRelease`), the paper vignetted (`uKillVig`); h: the same shapes on paper only (no dark frame: round 2's note that
the dark flashes hurt); i: h, and one paper frame of a small splat on the contact of every earlier blow (with f's streak
and crescent). What failed on the way: the shapes at first sized like the hero's effects were a speck at the game camera
(the clip's splat fills a third of the screen: core 2.4 m, strokes to 8 m now); a shape that lived one frame was missed
by some frames (1.7 frames now); the cross flare and the ring in colour after the paper read as a gun sight, and the
lance's white heart as a lamp on his chest (left out, thinned).

**Round 10 (2026-12-05): a red wave on every hit, the black and white on the last, a split second late**
(`?dbLance=j`, `?dbEasy=`, unpicked). The owner on g, h, i: no black and white on every hit, only the last; easier on the
eyes ("too bright"); each earlier swing with the clip's red wave, each hit impactful and weighty; the last hit's black
and white "a split second after the hit". Their answers: the crescent and the star; all four weights; the clip's
delay (~0.25 s); the four ways to soften the black and white shown side by side. j: the streak on the point (wider),
the swing's arc stamped at the contact (`waveArc`: the swings run a few frames, the point's streak alone hardly showed
on film), a star in the picture's plane, red shards, glyph sparks, a dim red glow that stays ~0.5 s; the blow's weight
(`LANCE_LOOK.weight`, read by `deathblow.js`: hit-pause x1.35 before the last blow, shake x1.7, punch x1.3, shove x1.5,
jolt x1.4); the last blow held 0.25 s in colour, then g's frames, then a blast along the swing on screen and the red
spray. `?dbEasy=`: grey (every frame at 0.6, a darker edge), fade (two frames in, two out), nodark (h's six paper
frames), fewer (four frames), all. The test `(clip)` counted each frame's shapes under the frame before (the kill
frame set `fi` after drawing): fixed in `killFrame.update`. On the way: the round-9 white lump after the paper was the
lance and the burst's streaks running away from the game camera (left out of the clip's looks; the spray now flies in
the picture's plane). A stale browser cache in the film rig's profile (`<out>/.rig`) made two takes look unchanged:
delete the folder before refilming.

**Round 11 (2026-12-05): the clip's order, the hit's own effects as the ink** (`?dbLance=k`, unpicked). The owner on j:
it doesn't feel like the clip; with six stills in order: (1) the colour hit, (2) white with the characters and the
effects as black ink, (3) black with them in white and red, (4) white again, (5, 6) the colour back with the red wave
travelling from behind the player to the boss and through him. Round 9 read the clip's ink as shapes of its own; it is
the hit's effects reprinted. k: on the last blow, the finale in colour at the contact (`finale`: a streak along the
blow from behind the hero through the wound and out of his back, a four-point star, a crescent, red spikes), alive
0.36 fx s so the frames print it and the last ones still print it red; frames `WWWMMWW` after 0.18 s, `M` a new dark
frame (the final pass's `uKill` 5: the hot effects white, the red ones red, the fighters dark red); the last two paper
frames add the ink comet; then a beam (`lanceBeamStart` / `lanceAfter`: a head racing along the blow from 3.5 m behind
the hero to 14 m past the boss in 0.32 s, its trail a hot core in a red glow, streaks off it). The comparison film
puts the owner's clip on top, its finishing hit lined up with ours.

**Round 12 (2026-12-06): a spiky burst, then the beam fires forward out of it** (`?dbLance=l`, unpicked). The owner on
k: no bottom part of the cross; the beam must travel from back to forward with the motion; a spiky burst forms at the
impact for the beam to shoot out of, like a kamehameha; the beam through him looked clipped. l keeps k's frames and
earlier blows; its finale draws no streak behind the hero and no ray of the star (nor of the last blow's wave star)
pointing down the picture; after the frames `kamehameha` (`LANCE_LOOK.beamL`) grows a spiky ball on the wound for
0.2 s (sparks drawn in), fires the beam out of it along the blow to 13 m in 0.16 s (a white heart in a red glow, a
ripple running out, a bulb at the head), holds 0.34 s and thins away in 0.22 s, redrawn each frame with a short life.
Every blob of the ball and the beam is `FIRE_SEEN` (drawn over the scene), so his body no longer cuts the beam where it
passes through him. No `blast` and no burst spray for l. The field peaks near 2600 of 6000 blobs in the headless run.
The `(wave)` test now counts only a run's own kill frame (the one before could still be running as it starts).

**Round 13 (2026-12-06): the clip's burst and beam, the boss driven back** (`?dbLance=m`, unpicked). The owner on l:
none of them; get the clip's impact, burst and beam hitting and passing through the boss, and push the boss back a
little for weight. Read off the clip's frames 98-140 (30 fps): the contact throws a thin lance out of the target with
a ring round it and spiky rays on the far side, a four-point flare; the paper frames; then energy rushes in from behind
the attacker, a ring and burst at the hit, a long lance out past the target, the whole line bursts into jagged white
shards, red ribbons fade off it (green afterglow left out: not in the palette). m: l's finale plus `clipContact` (lance,
ring, rays; the lance and ring `FIRE_SEEN`); after the frames `clipBeam` (`LANCE_LOOK.clipM`): a comet from 5 m behind
the hero to the wound in 0.12 s (redrawn head and 2.2 m tail, so no column stays behind him), the hit (a ring thrown
out round the line, crackling spikes, shorter downward, a shake 0.55), the boss driven back 1 m over 0.32 s
(`dragon.moveBy`, so the world and his bound hold him), the bolt to 17 m in 0.12 s held 0.42 s with a halo round
the line, the line bursting into shards at 0.3 s and red ribbons at 0.42 s. Field peak ~3500 of 6000 headless.

**Round 14 (2026-12-06): m picked, the beam broken and fizzling** (the owner: "make it not a full beam and have it
fizzle out like the vid clip"). The bolt is drawn as dashes 1.7 m long (each with its own gate, 42 % dark from the
start, the lit ones going out in turn, the far end first, from 0.06 s), their ends tapered, cooling from white to red
as it goes out, embers left drifting where it fizzles; held 0.36 s; the shards sparser and less white (every 0.6 m,
heat 2.2, at 0.26 s).

**Round 15 (2026-12-06): the beam first, then the fizzle, and short** (the owner: "you made it fizzle out then the
beam happens. it should be the other way around ... i also dont want the beam to be so long or endless. it should only
travel out a bit behind the back of the boss and naturally stop and fizzle out"). The bolt now shoots out whole to
4.5 m past the wound, eased out (a cubic) over 0.16 s so it stops, stays whole to 0.24 s, then fizzles: dashes 0.6 m
that go out one by one (the far end first) and shrink to streaks, cooling to red, embers left (held 0.52 s); the
shards burst along the short line at 0.36 s, the ribbons at 0.5 s; the contact's lance stops a few metres past him
(speed 8-16 m/s, drag 3.2).

**Round 16 (2026-12-06): the beam through him, not over him** (the owner: "i want the beam to not like cover him but
have the beam travel through the boss so you see the beam enter from the front of the boss on point of impact and it
shoots out behind him"). The bolt is no longer drawn over the scene: it is plain void heat, so his body hides the part
inside him and the picture shows it leave his back (above his head at the game camera). Where it enters his front a
flash and a thin ring are drawn over him (`bolt.entry`, `bolt.ring` at `body` 0.3 m before his centre); where it leaves
his back a spray of streaks (`bolt.exit`); the line is anchored to him (`BEAM.ox/oz/sc` at the hit) so it rides along
as he is driven back; the shards and ribbons start at his back; the contact's lance is void too; the hit's spikes are
hollow (0.6: none in his middle). The test now counts only the entry and the burst drawn over him (1303 of 2575).

**Round 17 (2026-12-06): from the hit, and he is always on top** (the owner: "it looks like a random beam projectile
spawning from off camera ... the beam projectile needs to start from the last hit point ... the boss needs to be a
layer on top of the beam"). The rush from behind the hero is off (`rush.on`); the entry flash and ring are gone; the
bolt starts at `from` 0 m before his centre, so no blob of it is ever in front of him. The cause of the overlap: a
duelist is drawn SHEARED away from the camera (`installLean`, k 0.55 m per metre of height), and the contact is a point
of the drawn blade, while his centre was taken from his root; at chest height that put the beam's start ~0.6 m in front
of his drawn chest. `BEAM.sc` is now his drawn centre (`dragon.lean`). With `clipM.under` the hit's ring, its spikes and
the contact ring are depth-tested void heat laid in his leaned body plane (side and up, sheared like him; the camera's
plane threw the lower spikes 1.5 m toward the camera, over his legs), and the kill frame lends `glare` with `clipM.pal`
(lick 0, warp 0.15): the fire field's tongues climb the picture after the depth test. The test: nothing drawn over the
scene, the line starts at his drawn centre (0.06 m past the contact; lean 0.55).

**Shipped (2026-12-06): the owner picked it ("Ship it") after round 17.** `DBLANCE_DEFAULT` is `m` in a browser and `0`
headless (as `KILLCLEAN_DEFAULT`); the test reads the source for the browser's value. HANDOVER and `changes/2026-12-06-kill-beam.md`
written. After merging main (the arena slam, #310, on by default) the deathblow's last blow would also have thrown him
1.6-3 m on top of the beam's ~1 m drive-back, which the owner never saw: with `m` on, `deathblowTakeHit` no longer sets
`out.slam` (`lanceBeamThrough`); the `(thru)` and lance waves measure with the slam off, and one wave run checks m is
unchanged with it on while l is thrown.

**Files:** `src/combat/killLance.js` (new: the lance), `src/entities/player/deathblow.js` (`DB_THROUGH`, `deathblowWaits`), `src/combat/killFrame.js` (new), `src/combat/refHits.js` (new), `src/render/pipeline.js` (the
`uKill` block in the final pass), `src/render/fireField.js` (`paletteOf`), `src/ui/tells.js` (built and
stepped there), `src/entities/player/player.js` (`_tryKillDash`, the kill dash's hit and pass-through),
`src/dev/lab.js`, docs (ARCHITECTURE, STYLE).

**Tested by:** `node tests/integration/duel.mjs . deathblow` (part `(wave)`: l's burst before its beam, none behind the wound, drawn over him; k's frames and mixed dark frame, its finale alive through the frames, its beam after; j's red wave and star on every blow, no paper before the last, the earlier blows held longer, the last blow's frames 0.25 s after its contact, `?dbEasy=`'s frames and print; part `(clip)`: g's eight frames from the contact, a shape on each, the lance after them, h without dark frames, i's frame on every earlier blow; part `(every)`: f's streak on every blow before the last, an aftershock at every contact, a paper flash with its ink on each blow before the last, the looks differ), `node tests/integration/duel.mjs . killframe` (the frames in order for a and b, the palette
lent and given back, nothing with the switch off; the dash fires only with its switch, kills, ends past
him; the hit looks only with their switches and never on a guarded blow); `node tests/integration/duel.mjs .
deathblow` part (thru): the finisher is the thrust, it lands with the point past `deep`, from within `gap` + 0.4 m,
and he does not slide off the blade; part (charge): with `?dbLance=d|e` the charge is drawn through the last cut's run-in (none without), d's paper frames after a held contact and e's on it; part (clean): with `?killClean=a` nothing is spawned in front of his chest on
the last cut (before: some), `player:hitDragon` is `bare` on that cut only, the wound at his back; `killframe` the lance: a reaches its length out of his back, `glare` lent, the splat only with
c. Films: the owner's decision
page, round 2 (today vs new, player view and close, real speed and 0.4x).

**Next.** The owner's look at the run-through at the game camera; if the exit still does not read from behind
the hero, stage the thrust off the camera's axis (a sidestep into it) rather than drawing more on top. The dash
(`?killMove`) and the crescents stay off, unpicked.
