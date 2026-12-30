## 2026-12-27 — The hero's stance, cloak, locked run, thrusts and joins, redrawn (claude/hero-refine, ADR-hero-refine)

The owner asked for "another comprehensive refinement pass on gcd's character animations" and named five faults. Each
was measured on the hero as he is drawn (`HeroMotion.present()`), in his own axes, before anything was changed. Each has
a switch of its own, `0` the motion before, frame for frame. There are nine rounds: `?refine=a` is the
first, `b` to `i` the ones after it, each made from the owner's notes on the one before; the Lab's `refine`
row steps through all of them. The owner accepted the ninth whole on 2026-12-29 and the game opens with it; `?refine=0` is the motion before.

**Round 1 (`?refine=a`)**

- **Stance and guard** (`?heroStance=a`): he stands side on, low over the front knee, the blade drawn out behind his right
  hip in one hand, the free hand a true fist (it folds at the knuckles, where the glove had no joint); the guard sinks
  from there without a step, the blade across him.
- **Cloak** (`?cloak=a`): it was three stiff boards on three joints, its hem up to 74 cm off the floor in a run. It is a
  net of cloth now, hung from his shoulders, that meets his legs, arms and the floor.
- **Locked run** (`?lockRun=a`): only his legs ran. His hips turn onto his way now, his chest and head stay on the foe and
  the sword trails. He stays as low as he stands, in the slow walk and through every start, turnabout and stop.
- **Thrusts** (`?thrust=a`): they did point upward, by up to 36°; it was no trick of the camera. They are level within 3°.
- **The old heavy** (`?cleanJoin=a`): four causes, all found: a heavy after a running or rolling light had no new
  animation at all; two blades meeting, a cancelled recovery and a cut out of another cut each let the old clip through.
  The same pass smooths every join between two moves, parries and flinches included. Two rolls in a row, the second
  pressed as he lands, used to throw his head a metre round in one frame; that is gone too.

**Round 2 (`?refine=b`)**, after the owner had gone through the first on the Motion Lab. They accepted the joins
(`?cleanJoin=a` is in both rounds). The rest they wanted closer to what he had:

- **Stance and guard** (`?heroStance=b`): his own coiled stance again, the sword straight ahead of him with its thin edge on the
  foe and both forearms rising to it, where they hung and the right one was lost behind him. The guard is the original with the
  sword arm 5 cm lower, up and down at the original's pace.
- **Cloak** (`?cloak=b`): the cape before in every move, point for point, and the net only as he stands: 26 to 34 cm of air
  between it and his legs, moving with the wind, where the cape hung out behind him without a stir.
- **Locked run** (`?lockRun=b`): round 1's legs, hips, chest and head, with the sword arm of his free run: it swings, and the
  blade goes ahead of him beside the right leg, steadier than there (it rocks 16° in a stride, not 44, which dipped the point
  across his knee). To his left it is held up, or his body hid it a quarter of every stride; backing off, the point is on the foe.
- **Thrusts** (`?thrust=b`): level as in round 1, and the arm no longer winds itself up. From the blow to the end of its recovery
  the sleeve turns 112° about its own length in the running light (249 before), 114° in the rolling one (310), 44° in the running
  charge (391).
- **The sword about its own length.** Two holds a quarter turn of the grip apart were mixed as they lie in the hand, not as they
  are seen, and one stop in five out of the locked run flipped the blade 40° in a frame. And the way out of a cut turned the
  fist by where the forearm points, which says nothing once a thrust has laid the arm along the sword: after a heavy the blade
  went once all the way round as he ran on. Both are gone (`tripoClip.js`, `Way.ride` and `Way.slid`).

**Round 3 (`?refine=c`, 2026-12-28)**. Of round 2 the owner accepted the cloak, the locked run ahead and sideways and the running
light: those are in it unchanged. The rest:

- **Stance** (`?heroStance=c`): the original pose, hands low, the same line of the blade. The blade is rolled upright, so its thin
  edge faces him and the foe (it was canted 43°), the right elbow hangs at his side in sight, and the boots stand 11° and 35° out
  where they splayed 38° and 60°.
- **Guard**: the original, on the same line, edge to the foe. The right elbow is up until the forearm lies along the sword (33° and
  32° from the front). Out of the stance no foot moves, where the two used to swap places a moment later. The blade rolls 86° on its way up, in one turn; the half turn of the guard's
  hand had sent it 274° round the other way.
- **Out of a run into the guard** the sword was brought by two layers at once: 0.59 m of the point in a frame, then a dead stop.
  `runcarry` caught it. One layer lets go at once now, and the time follows how far the sword has to come round.
- **Locked run backward** (`?lockRun=c`): the left arm runs with him (59 cm fore and aft) where it was held folded (10 cm).
- **Thrusts** (`?thrust=c`): the rolling light's right arm is new. Its hilt sat a quarter turn off in the fist, so the elbow stuck out
  and the hand was wrung round. It is one straight line now. The rolling light, both charges and the first heavy are held on
  their edge, level and on the foe, until the hand is home.

**Round 4 (`?refine=d`, 2026-12-28)**. Of round 3 the owner accepted the stance. The guard and the four thrusts they want as the game has
them, each with one thing put right, and the cape's lower half was no cloth as he backs off:

- **Guard** (`?heroStance=d`): the original one, its line, its flat to the foe, its feet and its pace, with both fists 7 cm lower on
  the same line and the elbow with them. `?heroStance=e`: the same, his feet staying where he stands instead of swapping places.
- **Thrusts** (`?thrust=d`): the rolling light, both charges and the first heavy on the original's own body, legs, left arm, time and
  reach. The blade is level within 2° (it rose 19 to 29°) and on its edge from the launch until the hand is home, and the sleeve turns 10 to 38° about
  its own length during the thrust (110 to 148°). The turn there has to be is made in the coil. The fist goes 8 to 12 cm lower for it.
- **The cape as he backs off** (`?cloak=c`): the model's sheet stands on his chest like a board, and springs lift it with his speed. Round 3's
  run leans his chest toward the foe as he goes back, so the sheet stood 21 to 43° out the way he was going, its lower half in strips. It
  hangs from his shoulders there now, 10 to 27° out, swings as he sets off and stops, and drapes over the leg that reaches back.
  Everywhere else it is the accepted cloak, to the point. Tried and turned down: to judge backing off by his foe instead of the way his
  hips and chest face. It hung sooner as he goes from ahead and left to back and left, but it changed the accepted sideways run, which
  past a foe 5 m off goes 40° backward. As he drops his hips to back-pedal the cape swings round with him and hangs a quarter of a second on.

**Round 5 (`?refine=e`, 2026-12-28)**. Of round 4 the owner accepted the guard with planted feet. The guard's sword, its right arm, the
right hand of the thrusts and the left arm as he stops backing off were not right yet:

- **Guard** (`?heroStance=f`): made by the player's own view, where the blade rose 38° on the screen for its 32° in the world. It lies
  across him now, 15° up there, both hands before his chest, his face free, the right elbow out at his side and the forearm running
  on into the hilt. `?heroStance=g`: half as far, 24° on the screen. A fresh reader of the unlabelled strips wondered at the right wrist on
  the way up, and was right: 95° for two frames, where the original's bends 67°. The blade goes up and over now, and it is 67° too. The
  first version of that arc was the same height whatever the way: a guard let go and pressed again hopped 24°. It goes with the turn now.
- **Thrusts** (`?thrust=e`): the right shoulder, elbow, wrist and hand are the original's, through the coil, the thrust and the way home;
  round 4 had moved the hand to hold the sword level. The sword alone is turned, inside the fist (`motion/cant.js`). It is level until
  the hand turns for home and rises with it by 8.5° at the most, where the original's rose to 29°. Two things showed up on the way: held
  level on the way home as well, the sword bent the hand 12° off the original's, at the very frame the owner had stopped at; and a second
  heavy out of the first lifted its point 16 cm for three frames, as the weight of the old line fell before the new one's came. Both are
  gone. And close up the slanted hilt came out through the first finger's knuckle: the fingers it leans on move over with it. From the
  game's camera the blade is a thinner line than the original's and glows less, as its flat is to his sides and the camera sees its back.
  Last of all the way out of one: running straight off, his ribs are up out of the lunge in seven ticks, before the arm is home, and they
  took the hand up to his ear and the point 50° up with them, over his head on the player's screen. The hand and the sword come down to
  where they are going now, whatever his ribs do (`steady` in `way.js`), and the wrist's limits close over the whole way, not in one tick:
  10° up at the most into a run or a sprint, 21° into a step back.
- **The left arm as he backs off** (`?lockRun=d`): as he sets off and stops it hangs and comes low across him to the hilt, where the forearm
  pointed straight at the foe.

**Round 6 (`?refine=f`, 2026-12-28)**. The owner wanted round 5's guard steeper, the left hand better as he stops backing off, and no turn at all in
the sword arm of the thrusts:

- **Guard** (`?heroStance=h`): 30° up on the player's screen, between round 5's 15 and 24° and the original's 38°. `?heroStance=i`: 34°.
- **The left hand** (`?lockRun=e`): bent 52° sideways off the forearm on its way to the hilt, 2° now. Made straight, it was pushed 12 cm
  off by the rule that keeps free fingers away from the sword hand, and hopped onto the hilt; that rule lets go as the hand arrives.
- **Thrusts** (`?thrust=f`): the arm's joints had been measured in every round, and the owner still saw it twist. What twisted was the
  sleeve of the upper arm: a piece of its own, which the simulation turns by its own arm while the picture draws another one under
  it. 75 to 109° during the thrust, up to 146° in one frame. It stands still to the eye now (`motion/sleeveTurn.js`), and so do the hand (5 to 9°, 19 to 42 before) and the
  forearm (4°, 14 to 49 before), which goes out level behind the blade.

**Round 7 (`?refine=g`, 2026-12-28)**. The owner took round 6's guard at 34° (`?heroStance=i`), its run backward and three of its thrusts. The
rolling light came back: the arm climbs to the hand, and the running charge has the arm they mean.

- **Rolling light** (`?thrust=g`): out of the roll his shoulder is 10 cm lower than in the charge, and the take brings the hand down by only
  4. The hand is at the height of the shoulder now and stays on that line as he comes up out of the lunge. The sleeve rose 13 to 16° seen from
  his right; it rises 4 to 6 now, the charge's 5 to 7. Measured on the pictures, since the bones alone (3° against 4) still looked
  steeper than the charge.

**Round 8 (`?refine=h`, 2026-12-28)**. The owner answered all fourteen takes of round 7: twelve accepted, two back.

- **A second heavy held into its charge** (`?cleanJoin=b`): the sword swung once round in front of him before the charge. The way to the
  charge asked the wrist for 175°, and the wrist's limit threw the blade out. It goes over his shoulder now, behind him all the way.
  Found by measuring the blade's travel on the player's screen: 318° in round 7, 230 as shipped, 120 now. A fresh reader of the first
  version saw the sword hand go through the left forearm on its way down (10 cm above it in one frame, 15 below in the next). The left
  fist makes way now: in to his ribs, and up over the sword hand once that is down.
- **The guard with no foe locked on** (`?heroStance=j`) is the shipped one again, to the frame; with a lock it is the accepted 34°.

**Round 9 (`?refine=i`, 2026-12-29)**. The guard under blows is accepted. The second heavy into its charge came back as too fast, with a second note: the way into the charge
stutters.

- **The way into a charge** (`?cleanJoin=c`): a held heavy is two states, 0.3 s of a heavy's wind-up and then the charge, and they were drawn as two motions with
  three stops between them. Found by plotting how far each part goes in a frame over 67 ways into a charge (standing, out of every blow at several moments, out of
  a roll, the guard, a run), at 60, 144 and 240 frames a second. It is one motion now. Standing, his body changed speed by 6 cm a frame at the worst, now 1; the point of the
  sword 17, now 3.
- **Out of the second heavy** he coils on the side he stands on, in one swell: the point of the sword goes 24 cm in a frame at the most (58 in round 8).
- Not from this pass: the shipped game does it as well, since the drawn takes were fitted to the attack clock.
- Turned back while building it: the hold out of a running heavy as the second charge (its accepted thrust would have changed, and his left hand
  jumped 29 cm), and the same join without a way for the sword arm (the blade went through him).

**Shipped (2026-12-29)**. `REFINE_DEFAULT` in `refine.js` is the ninth round, for the hero the game ships with. Another outfit, `?heroMotion=0`
and a suite with no address keep the motion before: the block figure those build was never what the new poses were fitted to (its sword stands
68 to 69° off the forearm in the stance; the hero's own wrist bends 29 to 34° there over a minute of standing, 30 to 49 before). The suites of
the pass's single parts say `?refine=0` first, so each still looks at its own part alone.

**One blow of the fight changes:** the heavy after a running or rolling light is Piercing Gale (54) as after every other
light, not Rising Crescent (50, with more stagger). Every other blow lands on the same tick for the same damage.

**The Motion Lab** opens every take on ASCII · Player now, whichever camera the last one was watched from (the owner's
rule), in the live player and in the shared template. `checkPair` takes a pair whose attack differs from a named frame on
(`spec.departs`), and two hand close-ups that each follow their own version's hand through one lens (`comparedView`): a new
stance holds its hands elsewhere, and one shared camera would show an empty picture for one of the two. A pick pressed
while another camera of the take was still loading used to be dropped without a word; it is saved now, and a take that has
not shown yet says that nothing was saved.

**Review links:** `?show=dummy&lock=1` starts him locked on. Without it he stands at ease, as he ships, and a new stance or
locked run stays unseen until someone presses Tab. The review bar shows its whole label now (it was cut to "N..." on a phone).

**Left as it is:** a parry pressed so late that the arms have under three frames still turns the blade by up to 72° in one of
them. It is over 60° in 6 of 162 cases in round 5, 1 in round 4, 2 in round 3, 3 in round 2, 28 in round 1 and 13 in the game before. In round
3's guard the wrist bends 47° (40° before), the price of a forearm along the sword; round 4's is the original's. In the stance the wrist is as it was on the figure the
game draws (31°, 32° before), but on the block figure, which wears the outfits kept for later, the blade stands 69° off the
forearm (57° before; `integ heroref` asks for 60 of a hold): give those looks the old elbow if one of them ships. From the
game's camera, which looks down on him, a blade on its edge is a thinner line. The plain sideways roll with no foe locked on still
turns him at once, as approved. Two fresh readers were given the rolling light as unlabelled strips: round 2's right elbow "flared at shoulder height
looks strained", in round 3's arm they saw nothing wrong. In both they called the reach stiff (0.2 s at full stretch with
nothing moving over 2 cm a frame) and saw the cape cross his back in two frames as the lunge starts. The game before does both, and
rounds 4 and 5 are the original's body, so they stay. Two more were given the backward run of rounds 3 and 4: both called the cape stiff, and one
saw round 4's hold its slant after the stop. Measured, its lower half swings 16 to 44° in a stride while the whole goes 17 to 25°; as
he stops it goes on to 26°, comes back once and hangs in 0.8 s. Two were given that stop as round 4 and round 5 draw it: both read a
two-handed guard being taken, and neither saw anything odd in the left arm. Both thought he would topple forward over his feet, which
stand behind his hips there: he is braking out of a backward run, and the strips do not show that he travels.

**Files:** `src/entities/player/{refine,heroStance,lockRun}.js`, `src/entities/player/motion/{cloak,level,way,freeArm,cant,sleeveTurn,carry}.js`
(new), `src/entities/player/{anim,player,combat,tripoClip,refStance,idles}.js`, `src/entities/player/gear/tripo.js`,
`src/entities/player/motion/{performance,pose,graph,grip,digits,index,limbs,clock,restPose,runCarry,chargeWalk,heading,floor,
trajectory,bodyClearance,handClearance}.js`,
`src/combat/{contactPose,duelContact}.js`, `src/dev/{lab,labFind,training,reviewBar}.js`, `scripts/motion/`, `scripts/moves/{moves.js,README.md}` (two
locked-on moves for the move sheet), `docs/{ARCHITECTURE,ANIMATION}.md`.

**Tested by:** `refine a|b|c|d|e|f|g|h|i` (the fight is the one it was; round 2's to 6's stance, guard and run as they are drawn, the
blade's turn about itself at a stop and out of a cut; round 3's against the original pose, feet and edge; round 4's guard against the
original's blade, feet and pace, `d` and `e`; round 5's by the angle on the player's screen, the wrist on the way up, a quick second press, and the left arm after four stops; round 6's by that angle and by the left wrist; round 8's against the shipped guard with no lock, the lock turned over behind it), `cleanjoin` (no old
clip in a cut, a crossing or a way out; between a second heavy and its charge the sword never ahead of him, and the hand on it never through his left arm, held or let go on the way; into a charge out of eight moves without a stop, a jolt or a hop of a boot; rolls, out of a roll as well, the left hand, parries and flinches without a jump),
`cloak a|b|c` (`c`: as he backs off, straight, on both diagonals, at a walk; `b` to the point
elsewhere, the sideways run past a foe 5 m off among them),
`thrust a|b|c|d|e|f|g` (`d`: his body, legs and left hand the original's to the millimetre; `e`: the sword arm and hand with them, the first finger round the slanted hilt, and the way out of a thrust into a run, a sprint and a step back; `f`: the hand, the forearm and the seen sleeve still from the launch on; `g`: the rolling light's forearm no steeper than the running charge's, its fist no higher than his shoulder); `tripohands`, `runcarry`, `sprintpose`, `duelcontact`,
`wildforks` and `bodyskin` with all five on;
`garbage` with each round on (480 to 493 objects a frame beside 471; its meters are processes of their own, so the switches go
in through `NODE_OPTIONS`). `duel`, `integ timing`, `lab` and the hero's scenarios with rounds 3 to 8 on, set in the module before the
suite loads (they give no address, so `?refine=d` never reaches them): three checks miss there with today's hold E as well,
which these suites do not build (the guard out of it sinks 11 cm of 12, the parry goes 25 cm in a frame, ref11's hand is by its
cloth on 17 frames), and the one of the stance's own is the wrist above. `duel training` (the dummy's `&lock=1`); the opening
camera, `departs` and the hand close-ups by `motioncheck`.

**Next:** the options turned down in rounds 1 to 8 can be deleted, with their tests, in a change of its own.

**On the pull request:** `wyrmdrawn 2/5` failed once the refined hero was the default, with the wyrm's switch innocent: two identical
fights in one process differed too. The wyrm's fire (`dragon/bulletFx.js`, `beamAcc` / `lickAcc`) keeps the part of a puff it owes from
frame to frame, so the second fight began with the first one's rest. `SWITCH` now plays each fight in a process of its own, as `FIGHT` does.
