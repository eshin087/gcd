## ADR-boss-anatomy — Every boss drawn on a body that stands, bends and carries: a second animator for the eye (2026-12-24)

**Context.** The owner asked for all eleven bosses to be gone through, model, rig, stance, walk, blow and transition, and the
faults mended at their source: "unnatural-looking legs, arms, joint angles, body proportions, posture, movement and attack animations".
449 moves (875 with their phases) were filmed from five sides, read frame by frame and measured. What was wrong was mostly shared:

- **The fight reads the pose.** Hurt spheres are his joints, shots leave his hands, a parried thrust turns him by his blade, and a
  few effects draw random numbers by where his limbs are. So every better pose was another fight, and the last passes could
  only bend what was there by a little.
- **The legs.** A knee pointed away from its own foot for 9 - 33 % of the time that foot stood (all nine duelists), half the blows of Shen Hui, a
  third of Varr Nihil's and a quarter of Xin Yi's landed with the leg he stands on in the air, he dropped onto the rear knee after a blow, his soles lay up to 24 cm in the
  stones, and he walked with his knees at 45 degrees and his hips, chest and head as one board.
- **A blow was drawn twice.** It met the hero's drawn body .05 - .1 s before the fight told it; the contact pass then stepped the
  whole man back to where it had met him, held him, and let him strike again.
- **The tell came from the wrong side.** The held tells (ADR-226) replaced a move's own wind-up, so a cut from the left was raised on the
  right and crossed him in two frames.
- **One hand, one foot.** Free arms hung out as a wing with a paddle for a hand, spins turned as one block, leaps left the floor without
  a crouch and came down without a give, cloth stood through legs and floor as boards.
- Vaelgrim's forelegs trod the air and his back never bent; the Hauler changed between two bodies of different height in one frame.

**Decision.**

- **Two bodies on one skeleton** (`duelist/drawnBody.js`, `?anatomy=0|a|twin|<pieces>`, read live, a LOOKS row in the Lab). A is the animator
  he has always had, posed every step as before, and the fight reads nothing else. B is a second animator (`DrawnAnimator`)
  that is on the rig whenever the world is drawn. `0` makes no B and is the game before to the last bit. **`a` is the default: the
  owner's pick, 2026-12-25, for all eleven ("i accept all the changes"), from a review of all their moves beside the game before.**
- **What B does better**, one piece a file, each a word of the switch: `walk` / `stand` (walk.js), `feet` (soles.js, clipGait.js), `legs`
  (footwork.js, strides.js), `arms` (joints.js), `poses` (twin.js, each boss's `drawnKeys.js`), `contact` (drawnClock.js), `trunk` (trunk.js),
  `react` (drawnReact.js), `cloth` (drawnCloth.js, clothBody.js), `selves`; and `wyrm` and `hauler`, which have rigs of their own.
- **A move keeps its choreography and gets drawn twins.** A beat may carry keys for the eye (`makeRealise({ drawn })`, `beat.drawnKeys`,
  `hangTwins`): the same blow at the same moment to the same place (the meter proves it: a striking hand, foot or blade more than 7 cm
  off at the contact is a fault), with a wind-up on the side it comes from, a stance that carries it, and a way home. The held tells the
  player has learned stay what they are. So a full turn follows its tell: the blade comes round one way, touches, and he goes on that way (`turnThrough`,
  drawnParts.js). On the old body he touched and turned back, so the whirls of Shen Hui and Varr Nihil go to the other side now; the owner was told and took it.
- **The models' own clips stay** (the owner's picks: Wen Yao's, Lu Wusheng's, Tian Lei's walks, runs and blows, Halcyon's five) and are put on
  the floor instead of being replaced.
- **The last word over a drawn pose is the body's own** (`joints.js`, after every other layer): the weight stays over what carries him and goes along with a foot that steps out ahead of him, a knee is on his front, a foot he
  leans on is not lifted, an upper arm goes no further back than a shoulder, a forearm folds only the way its shoulder can turn it (the elbow goes round, the hand
  stays), a hand stays out of his ribs, face and thighs. A knee is over the boot that is SEEN: the boots of four models are turned out up to 29° off the joint they hang
  on (`soles.js` `splay`), and a knee put over the joint stood that far inside its own boot. And the contact is the pose
  the freeze holds, so it is the one that is made right: the arm out, the shoulders back by what it lacks (`drawnClock.js`, `trunk.js` `stoodBack`).
- **Nothing here changes a number of the fight.** Where a natural movement would need one (Iron Rain's ring, a beam that passes a hero who stands
  still, the swat that hits before the paw is there), it is written down as a proposal (docs/roadmap/2026-12-24-boss-anatomy.md).
- **It is measured by what it looks like**, not by a list of green tests: `scripts/bosses/` films any move of any boss from any
  side on both builds (film.mjs), counts what is wrong with a stance in both bodies (meter.mjs), and plays the same fight in the
  real page on both (parity.mjs).

**Consequences.**

- Measured over 760 takes of the nine duelists (114 299 frames), the game before → with it: a sole in the floor 25.2 → 0.03 % of the time; a standing knee
  more than 35° off its foot 20.1 → 0.8 % of the time a foot stood; a standing ankle past its range 6.8 → 0.2 %; an arm inside his own body 9.1 → 2.5 % (most of what is
  left: Bai Wuji's hands in their pockets); blows with the standing foot in the air 388 → 51 of 1333 (Halcyon flies in half of them); joints gone and back in one
  frame 1241 → 478; soles over the floor 482 → 249 m; all of his weight behind both his feet 1015 → 306 frames.
- **On foot after a hero who turns about** (circles him, runs past him and back, along a wall). Five rules took turns with each other there, frame by frame, and
  a knee came out backward over a foot that stood (177° for Tian Lei). What holds now, and what a new walk layer must keep: forward or back is decided in one
  place and stands for .12 s; the model's own walk (`clipGait.js`) asks that place, goes out before it comes in the other way round, and stays out while
  he goes the other way than it faces; a foot stands where it came down and comes round on its ball no faster than 9 rad/s. A step longer than his leg is
  carried by his hips going down (10 cm at most, `sinks`) and by the foot: on its heel ahead of him, on its ball behind. Over the nine: a standing knee off its
  foot 661 → 115 frames, one-frame jumps of a joint 94 → 19, a mind changed twice within five frames 1368 → 2 times.
- **A foot that stands is not dragged along.** The headless figure above counts a foot that turns on its ball as well. Measured on the review's recordings, on the
  lowest point of the boot that is drawn (1326 takes of the nine duelists), a boot on the floor slid 897 m before, and 177 m now: 17.5 → 3.4 cm for every second it
  stands. More than 2 cm in the floor it was for 1616 of 5134 s, and is for 1.4 of 5204. The rules, in `footwork.js`: a foot whose leg ends as he runs off is lifted
  and lands ahead of him (`springs`); the foot he turns on stays, his hips come over it and wait there until the other one is down (`_leans`); what he does before a
  dash counts as his way to the blow, a dash that has begun and still holds does not (`_way`); home from a long lunge the foot whose leg would not last goes first,
  and only while he stands (`_alone`). A boss who flies needs his own rule for the last metre: Anselm brakes out of the jet step standing (`falseSaint/drawnFlight.js`),
  Halcyon's hanging toes clear the street by the boot he wears (`halcyon/airLegs.js`). What still counts as a slide is mostly the rear toe that trails in a long
  lunge: one take in seven has a little more of it than before.
- A second pose costs script time and no draw call: 0.2 - 0.4 ms of script a frame on the owner's desktop (headless; the figures at the end of the work are in the DEVLOG entry).
- What is read off him after his pose and strikes the world, times a cue or hurts, asks for the fight's body (`d.fightPoint(part, out)`, `d.drawn.at(name)`; a
  **[contract]** in ARCHITECTURE.md). Two places read the drawn one and were found only when he was drawn a metre beside himself: a black blow's crater, and
  Varr Nihil's thrown blade on its way home (`parity.mjs --aside=1`).
- What a kit adds to a pose must be a hook B can run too (`_poseParts`, `_drawnNodes`, `_drawnKit` …; ARCHITECTURE.md): a new boss that writes
  joints outside them is drawn wrong with the switch on. `tests/integration/anatomy.mjs` walks the level registry: `twin` (with no piece on, B
  is A to the last digit), `fight` (a real fight, frame for frame the same with and without), `joints` (no joint is ever not a number;
  the hands stay on what they hold), `legs` (bars on what stands on the floor and how: soles, knees, ankles, hips, a kick's knee, a foot's speed), `walks` (the same
  for his feet while the hero circles, passes, weaves and runs along a wall) and `snaps` (no more one-frame jumps than before).
- A few effects placed while the brain runs (the hero's sparks at a parry, dust under a hit) sit on A's pose, a few centimetres off the
  one that is drawn.
- Files that load late read `anatomy.js`, `realise.js`, `twin.js`, `drawnParts.js`: none of them may import the hero (the build would hang on its
  loading screen; ADR-boss-body).
- The headless suites build older figures for four bosses (no model mesh), so how the models look with it is proved by film and by the
  recordings only.
