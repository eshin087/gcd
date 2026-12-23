## ADR-boss-body — A body behind every boss's blows: a drawn layer in the shared duelist engine (2026-12-22)

**Context.** The owner asked what can be done to make the bosses' animation, anatomy, movement and attacks "all
improved natural looking and overall better combat", after the hero's own polish. Every duelist's every move was
measured frame by frame (`moveChecks.mjs`, 367 moves of nine bosses, and the hero's as the bar) and the weakest
traced to the first wrong frame. The causes are shared, in the duelist engine, not in the poses of one boss:

- **The body moves as one block.** Hips, chest and hand reach each pose together. For six of the nine the chest
  stays within 6 degrees of the hips in the middle move (the hero: 32), and in 74 - 100 % of a boss's moves the hips do
  not lead the weapon (the hero: 29 %).
- **He is moved like a piece on a board.** A move starts by snapping his whole body onto the hero (0 to 430 - 915
  degrees a second in one frame), he slides into reach at one speed and stops dead, he turns round while circling at
  240 - 840 m/s².
- **The feet do not carry him.** Knocked back, both planted feet slide 0.8 - 2.1 m. In a dash they stay flat on the floor and are
  pulled along (4 m an attack for Shen Hui and Varr Nihil). A standing foot hangs up to 15 cm off the floor.
- **The back heel never comes up.** In 21 - 45 % of the frames in which he stands on it (Bai Wuji 7) the foot behind him lies
  flat while his shin leans 50 - 90 degrees over it. An ankle does not bend that far; the hero's stays under 55.
- **A dash that lurches, freezes and goes.** In 11 of 48 dashes he stops dead in the middle, 0.12 - 0.20 s. Five of them dash in,
  plant and strike, two have hardly begun; four (Plum Thrust, Lu Wusheng's A Knock and Go Back Down the Road, Storm Step) go a
  short way and stand: the dash is keyed to begin just before the hold that stretches the wind-up to 0.7 s.
- **Faults of the pose machinery,** found by tracing single frames: the look-ahead that finds a blow's contact left the
  animator remembering the contact's elbow, knee and cloth, so 0.14 s before every close blow the elbow jumped about
  30 cm; the last reach toward the hero arrived in one frame; a knee could turn over through the floor; one clip was cut
  into the next from a frozen pose; a model's clip that was cut short was gone in one frame.

**Decision.**

- One layer for all nine duelists, `duelist/bossBody.js`, `?bossBody=0|a|b|<pieces>`: **`b` is the default, the owner's pick
  (2026-12-22)**, `0` the motion before (the Lab's LOOKS row). Pieces: `chain` (hips, chest and shoulders wind up, drive and carry on), `hold` (nobody
  stands dead still), `turn` (eyes, chest, hips, feet come round in that order), `joins` (a clip runs into the next at
  the speed the body had), `lunge` (the step into a blow is a step, its front foot in its place as the blow lands; a dash
  edges in over its hold and springs out of it), `ground` (a standing foot is on the floor, the heel of the back one
  comes up before its ankle bends too far, and he comes no further over the front one than its ankle bends), `steps` (a man knocked back steps back), `foot` (he gets under way and turns round with weight). `a` is all of them,
  `b` the same movement, and in a blow he leans and shifts his weight about twice as far, because the game's camera looks 58
  degrees down on a man 100 - 150 px tall. Nobody changes size.
- **It is drawn, not played.** The animator poses the plain body, every gameplay point is read off it, then the layer
  goes on and comes off again before the next frame, as `react.js` does. The striking hand is on the move's own path
  from the drive on and exactly on it at the contact, and its arm is as long there as the move has it (6 degrees more bent at
  most, of 228 blows): his trunk stays an arm behind that hand, up to 20 cm, and past the contact the hand goes on ahead of
  him. Only a hand that goes out with the blow is held to its path; one drawn back to the hip goes with the chest.
  `chain` and `hold` leave whole fights identical. `lunge`, `steps` and `foot`
  change how the root travels between the same two places in the same time; every blow of the 151 first-phase attacks
  lands at the moment it did.
- **What the player reads in a wind-up stays.** The body goes back, the tell does not: a thrust's point stays on the hero (10
  degrees at most), the other hand stays on a two-handed hilt (within 7 cm), and he never hangs back over both heels. The
  first version broke all three and every number then measured was green; pose sheets showed it, and each is a check now.
- **The feet are the hero's planner,** given a clip's own step numbers (`clip.steps`) and told where the strike will
  stand (`pilot.stride`). No boss gets keys of his own here.
- The faults of the pose machinery are fixed inside the switch too: `0` stays exactly the motion before, so the owner could
  compare the two and decide on all of it at once.
- Kept as they are, because the owner picked them: the freeze and hold at a contact (ADR-259), Varr Nihil's stagger, Wen Yao's
  flinch, Lu Wusheng's hit clips, the clip attacks' poses, a clash's and a guard's first frame.

**Consequences.**

- Before → `b`: feet slide 406 → 14 cm an attack on Shen Hui, 427 → 24 on Varr Nihil, 306 → 19 on Lu
  Wusheng, 252 → 98 on Wen Yao, 123 → 6 on Bai Wuji, 104 → 29 on Anselm; level on Tian Lei and Halcyon, 22 → 32 on Xin
  Yi. Knocked back, feet slide 0.06 - 0.22 m. In all 212 blows thrown with both feet on the floor the front one is down and in
  its place as the blow lands. The back ankle bends more than 50 degrees in 0 - 4 % of its frames, the front one, but for the
  frame he lands in, never where the move itself does not. Frames in which a joint jumps by 30 cm or more in the
  first-phase attacks: 195 → 130 for all nine together.
- **The joints of every move in every phase** (`bossmotion`, takes past a hard bar, all nine): 349 → 217. Sliding feet 105 → 37, a
  limb that jumps as he goes back to his stand 58 → 6, elbows ahead of him 36 → 27, a thigh turned past a hip 33 → 26. Up by
  a few: a limb through his own body 18 → 23 (Xin Yi's thighs in two crossing steps) and one-frame snaps 92 → 95 (in Halcyon's
  fly-bys the root turns right round in one frame, and he is drawn coming round after it). `tests/bossmotion-baseline.json` is
  written again with `b` on. The slide is read at the part of the foot that stands (ankle or ball): a foot that turns on
  its ball under his hips does not skate.
- **`b` was offered before those bars, and the bosses' own suites, had run with it on.** They play the default, and it was off.
  Switched on after the pick they failed in ten families: elbows and knees folded past what a joint does, necks past 85
  degrees, a warned blow's pose never held, wrists 60 degrees round. Each is limited now, always to "or as far as the move
  itself has it" (`BODY.limit`), and the pose of a warned blow is reached early and held (`BODY.chain.held`).
- **The rhythm is the same.** Where a hit lands a frame earlier the fixed-seed fights of the pace meters take another course, and
  three of them sat at their floor. Sixty fights a boss (Shen Hui, Lu Wusheng, Xin Yi), thirty a side: cues a minute
  within 3 % in every phase. Their floors come from those now, per fight and in the mean (`meanRate`).
- Where the drawn body is read by play, it moves with the drawing: shots and beams leave from drawn points (Halcyon's
  glare, Anselm's guns), so their start moves by a few centimetres.
- A fight with `turn`, `joins` or `ground` on drifts from the same fight without them after some seconds (the hero's
  cut lands a frame earlier or later): the plain pose itself then differs a little. Rules, clocks and damage do not.
- It costs 0.03 - 0.04 ms of script a frame in a fight (Shen Hui, Anselm), and no draw call, triangle or shader.
- Not reached by it: the wyrm and the Hauler (their own rigs), Wen Yao's paper selves, the poses themselves. What is
  still open is in `docs/roadmap/2026-12-22-boss-body.md`.
- **The built page never started with this branch in it,** with every test green and no error on the page: `realise.js` imported
  `bossBody.js`, that imports the hero, and the hero's model waits while it loads, which must not happen in a circle of imports
  that loads late. Found while another PR was checked. The switch and its step numbers have a file of their own, `bodyPieces.js`, which
  never imports the hero; `tests/pagecheck.mjs` walks the imports and fails on such a circle. Open `/dist/index.html` after an import
  between `duelist/*` or `dragon/*` and `player/*`.
- Held by `tests/integration/bossBody.mjs` on every duelist of the level registry (run.mjs `bossbody`), the joint bars
  (`bossmotion`) and every boss's own suite.
