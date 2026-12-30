## ADR-hero-refine — The hero's stance, locked run, cloak, thrusts and joins, redrawn (2026-12-26)

**Context**

The owner's brief, 2026-12-26: "another comprehensive refinement pass on gcd's character animations", with five
complaints. Each was measured first, on the hero as he is drawn (`HeroMotion.present()`) and in his own axes, so that
no number is a matter of the camera.

- *Stance and guard* ("I don't like gcd's current combat stance or defensive guard pose"): the coiled hold E and the
  Tripo guard, both short, square and closed: seen from behind, the hands and the blade are lost against the cloak.
- *The cloak* ("floats too far away from his legs"): true. It is three stiff boards on three joints. In a run its
  hem flew 55 to 66 cm behind his hips and 58 to 74 cm off the floor, and in a chain it went into his legs by up to 1400 cm².
- *The run with a foe locked on* ("I particularly dislike how gcd runs while targeting a boss"): only his legs ran. The
  body, both arms and the sword stood in the hold above them, and sideways or backing off his hips never turned.
- *The thrusts* ("appear to travel upward from certain camera angles"): they did, it is no perspective. The rolling
  light pointed 16 to 19° up (26° at worst), the charged heavy 12 to 15°, the first heavy 14 to 22°, and the running
  light climbed from 0.48 m to 1.72 m. The trunk was thrown 50 to 60° over the front knee and the arm aimed back up out
  of it; a boss's ward then lifted the blade further.
- *The old heavy* ("briefly plays instead of the newly approved animation"): four causes. A heavy after a running or
  rolling light opened Rising Crescent, which has no fitted take, so its whole old clip was drawn. Every contact of two
  blades handed the drawn hero back to the clip his hits are read from for 9 to 12 ticks. A cancelled recovery blended
  toward a pose that was itself still fading out of that clip. And a charge, a heavy or a roll out of another cut
  turned him up to 200° in four frames.

**Decision**

One switch for each complaint in `src/entities/player/refine.js`, `0` the motion before, frame for frame. Nine rounds were made;
the owner accepted every part of the ninth on 2026-12-29, and the game opens with it. `?refine=a` turns on the first, below; `?refine=b` the second, which answers the
owner's notes on it; `?refine=c` to `i` the ones after it, each from their notes on the one before. A round
keeps what was accepted of the earlier ones. An own switch beside any of them wins (`?refine=i&cloak=0`).

- `?heroStance=a` (`heroStance.js`): a stance with the blade drawn out behind his right hip and the left shoulder at the
  foe, and a guard with the blade held level across him, both hands at his right collar. One base for both feet, so the
  guard takes no step. The stance stands with the left foot ahead, where the one before had the right; the simulated cut
  out of it still steps with the left (`_stood`, anim.js), or the fifth light would meet a leg instead of the body. The parry
  stays the approved one, met with its own chest and elbows whatever guard it comes out of (`wardElbows`). His free hand is
  a fist: the glove was made round a hilt and has no joint at the knuckles, so shut on nothing it was a claw from
  behind; its four fingers fold there too now (`motion/digits.js`).
- `?lockRun=a` (`lockRun.js`): all of him runs. His hips turn onto his way, the chest opens back toward the foe, the head
  stays level and on the foe, the sword trails; past 128° he drops his hips the other way and back-pedals with the point
  at the foe. A planted sole holds the ground. He keeps the height he stands at, in the slow walk and through a start, a
  turnabout and a stop, where the clips stood him 7 to 12 cm up. The run is the approved clip; nothing here moves him.
- `?cloak=a` (`motion/cloak.js`): the cloak is cloth: a net of 11 × 11 points, 120 steps a second, hung from the collar of
  the drawn figure, that meets his legs, his arms and the floor and answers his acceleration and the level's wind.
- `?thrust=a` (`motion/level.js`): the body is put behind the blade: the trunk upright enough for the arm to reach straight
  ahead, the wrist within what it bends. It covers the rolling light, the first heavy and the charged heavy (standing and
  running); the running light is a cut, and is laid level. A warded thrust is turned aside, not up.
- `?cleanJoin=a`: (A) that heavy is Piercing Gale, as after every other light; (B) the crossing of two blades is solved on
  the drawn figure, which stays in its take; (C) the clip after a fitted cut starts whole, and the drawn figure alone
  blends; (D) a cut has as many ticks to gather as his chest has to turn. The hands go round him on a way of their own
  (`motion/way.js`, `motion/freeArm.js`), never through his trunk or the floor. Two more joins came with them: his arms come
  to a parry from where they are drawn, in at most three even frames of its freeze (its sound, spark and light stay on the
  first), and a flinch out of the trailing sword takes 0.1 s to come in, as one out of a move does. And the rolls: the
  sword goes over with his ribs (`UNWIND.tuck`), as a blade that trailed them went under the floor and the floor lifted all of
  him off it, 13 to 67 cm for a frame; and a second roll pressed as he lands starts a take of its own, where the one take
  jumped from its end to its beginning and threw his head a metre round in a frame.

**The second round (2026-12-27)**

The owner went through the first take by take on the Motion Lab. *Accepted:* the joins (`cleanJoin=a`; judged on a running
light into a heavy and on cuts into his guard). *Turned down, and why:* the side-on stance and the level guard, both for not
being his: what they want is the hold he had, better; the cloth, which lay on his legs as he moved, where the cape before was
only wrong as he stood; the locked run's sword arm, which trailed behind him; and the sword arm's twist in the thrusts, which
were level now. So `b` keeps what was asked for and gives the rest back:

- `?heroStance=b`: hold E's own feet and legs, with the sword straight ahead of him and its thin edge on the foe (E holds it
  canted 40°), and both forearms rising to it. E's hang, 39° and 18° down, which hides the right one behind his trunk from the
  player's camera. The guard is the original, the sword fist 5 cm lower and its elbow 3 cm. It goes up and down at the
  original's pace: sent on a way of its own (`way.js`) it was up in five frames with a snap at the end.
- `?cloak=b`: on the move, in cuts, rolls and charges the cape is the one before, point for point. Standing, the net takes it
  over as it settles and hangs it off his back with 26 to 34 cm of air behind his legs, stirring in the wind.
- `?lockRun=b`: the legs, hips, chest and head of `a`. The sword arm swings as in the approved free run (Run 03), a little
  closer, and the blade goes ahead of him beside his right leg, steady and near level: it rocks 8° either way in a stride, where
  the free run's 22° took the point down across his knee. Running to his left, where that arm is on the far side of him, the
  point is held up toward the foe. Backing off, the elbow is folded and the point stays on the foe at the height of his belt.
  The left hand lets go of the hilt to run and is back on it in under half a second.
- `?thrust=b`: as level as `a`, with the arm turned in the shoulder and not wound up at the wrist. All told, from the blow to
  the end of its recovery, the sleeve turns about its own length by 112° in the running light (280 in `a`, 249 before), 114° in
  the rolling light (302, 310) and 44° in the running charge (377, 391).
- `?cleanJoin=a` serves both. Anywhere but beside round one's stance, the sword no longer winds about its own length on the way
  out of a cut (`Way.ride`, `Way.slid`). In `a`, 23 of 260 ways out turned it by more than 300° within sixteen frames, a heavy
  into a run by 312° (the game before: 2, and 84°). One does now, a roll out of the fifth light (314°); out of
  a first heavy, charged or not, into a run it is 134° at most.

Two rules came out of that round, for whoever joins poses next. Never mix two nearly opposite directions, not even a tenth of
one: go round, on one side, and keep to the side set out on. And a joint only one layer writes must be given back by that
layer: the run's lean stayed in his chest after he stopped (up to 12°), in his stance and in the cut after it.

**The third round (2026-12-28)**

*Accepted* of the second: the cloak (`cloak=b`; judged on a run with a brake and on hard turns), the locked run ahead and
sideways (`lockRun=b`), the running light (`thrust=b`). *Turned down, and why:* the forearms raised in the stance and the lowered
arm of the guard, because both poses were to be the original ones. What was wrong with those was the blade, held canted, and the
feet. By "straight" the owner means the blade's roll: its thin edge toward him and the foe, its flat toward his left and right.
`c` holds to that one rule in the stance, in the guard and in every thrust but the running light:

- `?heroStance=c`: hold E as it ships (hands low before him, the same crouch, the same line of the blade) with the blade rolled
  upright, its edge at most 12° off the foe (43° before). The right elbow hangs at his side, where it was hidden across his
  belly. The boots stand 11° and 35° out (38° and 60°), each knee over its own. The guard is the original one, on the same line
  and at the same height, with the edge to the foe, where the flat was. The elbow is raised until the forearm lies along the sword:
  33° and 32° seen from the front (68° before). The wrist bends 47° for it (40°). Out of the stance both feet stay where they
  are; they used to swap places a moment after it was up.
  The guard's hand no longer adds its half turn to the sword: with it the blade rolled 274° on the way up, now 86°.
- *Into that guard out of a run* the sword has one way to go. `RunCarry` still eased its arm out while `way.js` brought it: the
  point went 0.59 m in a frame and stopped dead. It takes 5 ticks a radian now, 8.4 at the least: 0.49 m at most out of the
  sprint, and a soft end.
- `?lockRun=c`: as he backs off the left arm runs, with 0.75 of the clip's own swing: the hand goes 59 cm fore and aft. In `b` it
  was a folded wing that moved 10 cm.
- `?thrust=c`: the rolling light, both charged heavies and the first heavy are dead level, on the foe, and square on their edge
  until the hand is home. In the rolling light the arm was the fault: the hilt sat a quarter turn off in the fist, so the elbow
  had to go out level with the shoulder and the hand was wrung 120° on the forearm. The fist now starts low beside his hip with
  the elbow under it and goes out on one line until the arm is all but straight (168°). All told the sleeve turns 91° (114° in
  `b`, 310° before). Standing the blade on its edge costs the other three some of `b`'s quiet: 90 to 115° (35 to 50° in `b`, 240
  to 370° before).

From the game's camera, which looks down on him, a blade on its edge is a thinner line than one on its flat. It comes with
the rule; a wider blade (`?bladeW=`) would be the way to win it back.

**The fourth round (2026-12-28)**

*Accepted* of the third: the stance. *Turned down, and why:* the guard and the four thrusts. Both had been rebuilt, where the owner
wanted the original with one thing mended: the guard's sword arm a little lower, the thrusts level and without a turn. And the
cape's lower half as he backs off, which is no cloth. What was not named is the original's again in `d`:

- `?heroStance=d`: `c`'s stance, and the guard as it ships: its line, its flat to the foe, its feet, its pace. Both fists sit 7 cm
  lower on that line and the elbow comes down with them (9 cm already read as another guard). His eyes show over the hilt now.
  `?heroStance=e` is the same guard with both feet staying where he stands: the original's swap places as it goes up, and the
  owner had asked for better feet the round before. Both are there to choose from.
- `?thrust=d` (`KEEP` in `level.js`): the trunk, the legs, the left arm, the time and the reach are the take's own, to the
  millimetre. Only the sword arm is solved anew. The blade is level from before the launch until the hand is home, within 2°
  (19 to 29° up before), 3 to 6° off the middle, and then rises once, into the stance. Its flat stands square to his sides all the way. In the takes
  the blade rolled 40 to 110° between the wind-up and the way home, and the sleeve 110 to 148° about its own length during the thrust
  alone; it is 10 to 38° now, and what turn there has to be is made in the coil, or as he gets up out of the roll. With the trunk
  leaning as it did, a level blade needs a level forearm, so the fist goes 8 to 12 cm lower than behind the raised one.
- `?cloak=c`: `b`, but for backing off from a foe. The model's sheet is a board on his chest that springs lift with his speed,
  whichever way he goes. Leaning back as he backed off, he had hidden that; `?lockRun=c` leans him toward the foe, and the sheet
  stood 21 to 43° out the way he was going, its lower half fanned out in strips. There the net hangs from his shoulders as it was
  sculpted, and swings with some weight as he sets off and stops, and the leg that reaches back carries its side of the hem: 10 to 27°.
  Backing off is judged by the way his hips and chest face, not by his foe. From a run ahead and left into one back and left he runs on
  for a third of a second with his hips on his way, the cape trailing behind them, and then drops them to back-pedal: it swings round with
  him and hangs a quarter of a second later. Judged by his foe it hung sooner, but it fell in the sideways run too, which past a near foe
  goes 40° backward, and that run's cape was accepted as it is.
  Everywhere else, and with no foe locked on, it is `b` to the point.

The lesson of that round is about reading a note. "Go back to the original but ..." names one thing to change. Leave the rest as
it was, bit for bit, and prove it (`thrust d body`, `refine d held`, `cloak c only`).

**The fifth round (2026-12-28)**

*Accepted* of the fourth: the guard's planted feet (`?heroStance=e`). *Turned down, and why:* that guard's sword, too steep as the
player sees it, and the arm that holds it; the sword hand of all four thrusts, which is to be the original's; and the left forearm
and hand as he stops backing off. The cape there was not named again and stays. In `e`:

- `?heroStance=f`: the guard by the player's own view. The game's camera stands behind him and looks 58° down, so what points away
  from him on the ground goes up on the screen as well: the original's blade, 32° up and 8° ahead of straight across, rose 38° there.
  It lies across him now, 10° up, which is 15° on the screen. Both hands hold it before his chest, clear of his chin, where they
  stood beside his jaw, and the sword elbow stands out at his right: the forearm runs on into the hilt (24° off the blade seen
  from the front, 36° before), and the arm shows from behind him, where it was folded up before his collar. The flat faces the foe as in the original,
  the feet are the accepted ones. `?heroStance=g` goes half as far (17° up, 24° on the screen). Both are there to choose from.
  Out of the stance the blade goes up and over to it (`rise`). Straight across, it dipped under level on the way and the wrist bent 95°
  for two frames to turn the sword over in the hand; it bends 67° now, as the original's does. The less of a way the blade has, the
  less of an arc there is: with a whole one always, a guard let go and pressed again hopped 24° up and came back.
- `?thrust=e` (`OWN` in `level.js`, `motion/cant.js`): the shoulder, the elbow, the cuff, the wrist and the fist are the take's own, the
  coil and the way home with them. In `d` the fist went 8 to 12 cm lower and bent down on the forearm to hold the blade level, and
  that was the first thing one saw. Only the sword moves now, inside the fist: the grip lies slanted in the palm, 17° with ease
  and never more than 22°, past which the pommel is in his sleeve. The wrist gives the few degrees left over (2 to 5° off the take's
  own, 9° in the first heavy's last three frames, where he is on his way into the stance). The first two fingers move over with the
  grip: it came out through the knuckle of the first one. The blade is level within 2° until the
  hand turns for home. From there the takes raise the hand and the sword to 29°, and the blade comes up with it a little, 8.5° at the
  most: held level there, it bent the hand 12° off the take's. The sleeve no longer rolls round a hand that stands still.
  Leaving one for a run, his ribs are up out of the lunge in seven ticks and the arm is not home before twelve. Led in his ribs, as every
  way of the arm is, the hand went up with them, to his ear, and the point 50° up. So out of a level thrust the hand's height is
  led as it is off the floor (`steady` in `way.js`), the sword settles back into the fist over the whole of that way (`Cant.ease`), and the
  room the wrist has along a straight arm closes as slowly: gone in one tick, it tipped the sword up by 13° for three. A guard is excepted: it
  goes up with his ribs.
- `?lockRun=d`: `c`'s run. As he set off and stopped, the left arm still went by way of a pose of `b`'s, the elbow out and the forearm
  straight at the foe: from the front, a stump with a fist on it. It hangs there now, the elbow behind it, and the hand goes low
  across the front of him to the hilt, on it after 24 ticks as before. It asks how far round to backing off he is, so the accepted
  sideways run, which passes half way there for a moment as he turns about, does not have it.

The lesson: a pose is judged by its hands. Before correcting a line, choose which joint is to pay for it, and take the prop in
the hand first, the wrist second, the arm last. And measure an angle the player complains of on the player's screen: the world's
32° and the screen's 38° are the same blade.

**The sixth round (2026-12-28)**

Nothing new was accepted of the fifth. *Turned down, and why:* the guard's angle, too flat at 15° on the screen and still a little so at
24°; the left hand and wrist as he stops backing off; and the sword arm of the four thrusts, which turned about its own length as it
went out, late in the rolling light, and did not look like a thrust on the way in the first heavy. In `f`:

- `?heroStance=h`: the guard between `g` and the original, 30° up on the player's screen. The forearm runs 24° off the blade seen
  from the front (36° in the original), the elbow stands where it did, the fist 5 cm under his shoulder. `?heroStance=i` is a little
  steeper, 34°. The feet are the accepted ones.
- `?lockRun=e`: `d`'s run. As the left arm came down across him to the hilt the hand went on pointing ahead, so the wrist was bent 52° sideways.
  The hand is on the forearm's own line now (2° off at the most), its palm toward the hilt, from the stop until it closes there. The rule
  that keeps free fingers off the sword hand (`openClear`) pushed that straight hand 12 cm away as it arrived; it lets go as the hand
  comes to the hilt (`LockRun.clear`).
- `?thrust=f` (`STILL` in `level.js`, `motion/sleeveTurn.js`): the take's body, its shoulder and its reach, and an arm that does not turn. Three
  things turned in it. The *hand* rolled palm down and back, by 19 to 42°, as the arm shot out; it keeps one place on the forearm now, the one the take has
  at full reach. The *forearm* rolled with it, 14 to 49°, and sagged at the elbow; it lies behind the blade, within 12° of level. And the
  *sleeve* of the upper arm, which was most of what one saw: a rigid piece that `TripoGrip` turns back by the twist of the
  simulated arm, while another arm is drawn under it. It rolled 75 to 109° on an arm that stood still, and by up to 146° in a single frame
  as the first heavy set off. A thrust says itself now how that piece lies on the drawn arm. From the launch until the hand turns
  for home the sleeve turns 0°, the forearm 4° at the most, the hand 5 to 9°. In the rolling light it has 37° to go first, and has gone them before the
  arm is out. The sword is `e`'s: level, its flat to his sides.

The lesson: when a note comes back twice, ask what is drawn, not what is computed. Rounds two to five measured the turn of the
arm's joints, found it small and improved it. The cloth on that arm took its turn from another layer, and nobody had measured the cloth.

**The seventh round (2026-12-28)**

*Accepted* of the sixth: the guard at 34° (`?heroStance=i`, over the 30° of `h`), the way out of the lights into it, the run backward
(`?lockRun=e`), and the first heavy, the standing and the running charge of `?thrust=f`. *Turned down, and why:* the rolling light. Its
arm still climbed to the hand, most of all as the player sees it; the running charge has the arm they mean. In `g`:

- `?thrust=g` (`EVEN` in `level.js`): the rolling light alone is new. Out of the roll he leans 5° further than in the charge and his
  shoulder is 10 cm lower, but the take brings the hand down by only 4, so the arm rose 7 to 12° to a fist beside his chin.
  `cuff` says how high the end of the forearm is over the shoulder: level with it at full reach, as far out as before. The forearm lies
  2° up to 3° down, the fist is 10 cm lower. What counted is the sleeve as it is seen from his right: 13 to 16° up in `f`, 4 to 6 now, 5 to 7
  in the charge. As he straightens out of the lunge the shoulder comes up and the hand stays on its line; held to the shoulder's height
  the point climbed 15 cm in the blow. The trunk, the legs, the reach and the sleeve that does not turn are as they were.
- `?heroStance=i`, `?lockRun=e` and `?cloak=c` as accepted. Fifteen accepted takes were replayed in both rounds: the same in every frame.

**The eighth round (2026-12-28)**

*Accepted* of the seventh: the rolling light and eleven takes that had never had an answer (the chain, the cape in a roll, the run's
diagonals and its full circle, five joins and two double presses). *Turned down, and why:* the guard as blows land on it, for the one that ships; and a second
heavy held into its charge, where the sword made a loop first. In `h`:

- `?cleanJoin=b` (`Way.past` in `way.js`): `a`, and one join mended. The second heavy ends with the sword trailing behind him, and
  the charge begins half a turn round from there with the sword at his other hip. The way between them kept the sword in the fist
  as it lay, and that asked for a blade pointing back along his own forearm, 175° off it. No wrist does that, so the limit on the
  wrist threw the blade out: ahead of him, up and over his shoulder, a whole turn in 20 ticks. When a way asks for more than 120° (`strain()`) it
  now goes past the shoulder instead: the hand rises 45 cm in front of him while he turns under it, the blade stays behind and comes down at the hip. On the
  player's screen the blade travels 120° in all (318 in `a`, 230 before the pass), 17 to 23° in a frame at the most, and 2 cm or more clear of
  the hood (`a` went through it). It comes down past his left arm, and the hand that holds it ends under that hand: at first the one went
  through the other between two frames, which a reader who knew nothing of it saw at once. So the left fist is drawn in to his ribs while the
  sword goes by outside it, and comes up over the other once that is down (`FREE.aside` in `freeArm.js`): the sword hand stays 16 cm off the
  bones of the forearm (9 to 11 as shipped, on every hold), and 9 or more when the button is let go on the way. The push that keeps a free hand off the
  sword (`openClear`) leaves that arm alone meanwhile (`FreeArm.room`): it shoved it in for one frame and the elbow stood out of the cape. Only a second heavy or a charge held into a charge strains that far; every other join keeps the way it had.
- `?heroStance=j`: `i` while a foe is locked on; with none, the guard that ships, all of him (arms, blade, feet, pace). Every guard they accepted was filmed
  locked on and the one they sent back was not. Which of the two it is is settled as the guard goes up (`guardLock`, `guardRow()`), so a lock taken or lost behind it moves nothing.
- All 27 accepted takes were replayed in both rounds, and four takes in every round before: the same in every frame.

The lesson: a limit that corrects a pose hides what asked for it. The wrist's limit did its job in every frame and the loop was its
work; what was wrong was a route no wrist could follow. Check what a path asks of a joint before the limit, not after it. And
where two limbs change places, look at both: a blade with room to spare says nothing of the hand that holds it.

**The ninth round (2026-12-29)**

*Accepted* of the eighth: the guard as blows land on it. *Sent back, and why:* the second heavy held into its charge, now too fast where
the charge begins; and the way into every charge, which stutters, where they remembered it smooth. In `i`:

- `?cleanJoin=c` (`lean()`, `pull()`, `coil()` in `clock.js`; `carry.js`): `b`, and a held heavy drawn as one motion. It was in the shipped
  game as well, since the takes were fitted to the attack clock. That clock all but stops a held press 11 ticks before it becomes a charge; the charge then opened a take of its own a few
  frames on, in the launch of the thrust, and pulled him back out of it in four ticks. So he wound up, stood, jerked on, stood in the frame the
  charge began, and went back: his head and shoulders at 1, 6, 0 and 5 cm a frame, the point of the sword at up to 17. The two takes wind up alike for
  26 frames, so a press still down where the clock slows goes over into the charge's take there, and one law of how long the button has been
  down brings him to the bottom of the coil as the charge is full. Standing, no part of him changes speed by more than 3 cm a frame now.
- Out of a second heavy he had half a turn to make in 20 ticks to a coil on his other side, and `b` had only mended the way the sword took. He coils on the side
  he stands on now. The sword goes 24 cm in a frame at the most (58), his body 5 (11), in one swell.
- Each join starts at the speed he is moving at (`Carry`). The cross-fades before it start from a pose that stands still, so
  every one of them began with a stop, in the frame a held heavy became a charge too.
- The boots of a running heavy stay where its thrust has left them; the left one went 17 cm along the floor in the first tick, shipped as well.
- What it changes besides: the thrust released from such a charge is the one that belongs to its coil. After a second heavy that is the first charge's, not
  the second's; held straight out of a first heavy it is the second's. The blow, its tick, its damage and its effects are the ones they were (`refine i`).
- Of the 28 accepted takes 25 are the same in every frame. The standing charge, a hold after a light and one after a running heavy differ, in the way into the charge alone.

The lesson: a pose that is right in every frame can still stutter. Look at the speed of a part from frame to frame, over the seam of two states, and count how often it stops.
And two states of the fight are not two motions: if the player holds one button, he should see one movement.

**Consequences**

- One blow of the fight changes: the heavy after a running or rolling light deals Piercing Gale's 54 (was 50, and 45 on
  the training foe) and travels further, without Rising Crescent's stagger. Every other blow lands on the same tick for
  the same damage (`refine`).
- The first heavy and the standing charged heavy are levelled too: they are the same thrusts, with the same fault.
- Kept: Quick's timing and damage, Wild Forks, the free run and sprint (Run 03), the roll, the stand at ease, the
  owner's hands (`tripohands`). The free cuts' joins improve with `cleanJoin`; a roll from a stand with no foe locked on
  is untouched.
- The cloth costs about 0.3 ms of script a frame and one skinned mesh's upload.
- The ninth round is the default since 2026-12-29 (`REFINE_DEFAULT`), for the hero the game ships with. HANDOVER.md's lines on hold E, `?moveGuard`,
  the Tripo guard and the cloak's boards give way to it where a foe is locked on; `?refine=0` brings them back. The other outfits and `?heroMotion=0` keep the
  motion they were fitted to: on the block figure that wears them the stance's sword stands 68 to 69° off the forearm (`integ heroref` asks
  for 60 of a hold), where the hero's own wrist bends 29 to 34° in it (30 to 49 before). The headless suites that give no address build that
  figure with the motion before. The options turned down in the earlier rounds can be deleted in a change of their own.
- Tests: `refine a|b|c|d|e|f|g|h|i` (the fight is the one it was; how rounds `b` to `h` hold, raise and carry the sword), `cleanjoin` (`smooth`: no stop on the way into a charge),
  `cloak a|b|c`, `thrust a|b|c|d|e|f|g`, and `tripohands`, `runcarry`,
  `sprintpose`, `duelcontact` and `wildforks` with every switch on.
