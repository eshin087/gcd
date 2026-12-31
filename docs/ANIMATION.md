# ABYSS animation guide: poses, motion and combat feel

Read this before you animate anything: a hero swing, a boss beat, a dodge, an idle, a hit reaction. It
collects what published animators and combat designers say makes game motion read well, and turns it into
rules for this engine (`player/anim.js`, `player/swings.js`, `player/feel.js`, the bosses' move data in
`enemies/*`, the shared duelist engine). Numbers come from the sources at the end. Lines marked
**(ours)** are this project's own conclusions or the owner's calls, not something a source says.

Related docs: `COMBAT.md` (tells, windows, balance), `STYLE.md` (the look), `ARCHITECTURE.md` (contracts),
the long authoring notes at the top of `src/entities/player/swings.js` (the key format, the coil, the
whip, the free hand).

---

## How to read the rules here: three kinds (ADR-303)

Not every "never" in this guide weighs the same. Before you let a line stop you, check which kind it is.

- **[hard]** A rule that protects the game or the player's trust: the fairness floors, one cue one
  meaning, the hit matching the picture, never freezing the frame, hit frames that tests hold. Do not cross
  it. If it is in your way, tell the owner; only they change it.
- **[owner, date: what it was about]** A pick the owner made, on a film, about one thing, on one day. It
  binds THAT thing as the default. It is not a ban on the idea next to it, and it is not forever: taste
  moves, and several of these have already been reversed by the owner. A new idea shown on film may reopen
  one.
- **Everything untagged is guidance.** Numbers and advice from published sources, and our own working
  notes. They are starting points. When a measurement or a film says otherwise, the film wins: say which
  line you set aside and why.

`COMBAT.md`, `STYLE.md` and `ARCHITECTURE.md` are sorted the same way, each with its own opening section,
and add a fourth kind: **[contract]**, a cross-module API, event name or payload. A contract is yours to
change, in one commit that updates the doc and every producer and consumer.

**When a rule blocks a fix you believe in,** do not drop the fix and do not quietly work round the rule.
Measure the problem, build the fix as an option behind a switch, film it before | after at the game camera,
and tell the owner which rule it bends. A [hard] rule you raise; the other two kinds you may challenge.

**Look for the cause, not only the symptom.** "Change only what the owner named" is about what ships as the
default. It does not stop you from finding out why the named thing looks wrong. If a stiff move comes from
how poses are blended, from a joint the rig does not have, or from how the clip is keyed, say so with
numbers and offer the root fix as an option, beside the narrow fix that was asked for.

**When something is turned down, write down WHY, not only that it was.** "Rejected" with no diagnosis
turns into "never try this again", and the next session cannot tell a bad idea from a bad first attempt.
Keep the finding even when its film is scrapped (see "Diagnoses on file" in section 3).

**Keep this guide true.** When the owner reverses a pick, change the line here in the same PR. A stale
rule is worse than no rule: on 2026-11-29 this guide still said the curved slash trail was kept and that the
background never changes colour, days after the owner had replaced the first and asked for the second.

---

## 0. Why copying reference footage failed (ours)

**[owner, 2026-11-26 and 2026-11-27: animating by copying footage]** Four tries at animating from
reference films (2026-11, ADR-236) all came back "stiff" or "meh", and the owner scrapped the approach. Do
not bring it back unless the owner asks. What this binds: tracking, fitting or keying poses FROM a film.
What it does not bind: the owner sending a film to show an effect or a feel they want (they did on
2026-11-27, for the blackout and the red trails), or the principles below, which come from the same craft.
The research explains why copying fails:

- **Copying gives every joint the same timing.** Frame-by-frame poses carry the source's timing evenly. They
  lose the hand-keyed breakdown, the eases that favour the ends, and the holds. Those are exactly what make
  motion read (sections 2 and 3).
- **Real motion reads too small and too slow on screen.** Animators push poses, holds and stretch past
  reality, and keep that level the same across the cast (Cooper). A tracked pose is real-sized.
- **The camera eats it.** The hero is ~34 px tall at 720p, seen from ~58° above and behind. Motion toward or
  away from the lens, small wrist turns and an upright blade nearly vanish. A pose that reads in a side-on
  film can be a blob from our camera.
- **A tracker gets the wrong things right.** It gets joint angles roughly right. It misses what the eye
  reads: the silhouette, the line of action, where the weight is, the gap between arm and body.

So: **author poses by hand, for our camera, and judge them on films of our own game.**

---

## 1. The workflow

1. **Pick the contact frame first.** Know when the blade lands and how long the move is from the move's
   tuning (`windup / active / recovery / chain`, `combos.js`, a boss's beat). Timing comes before poses.
2. **Block three key poses: anticipation, contact, follow-through.** If those three don't read as a
   solid shape at the game camera, no polish will save the move (Cooper; Cartwright; the Moss 2 breakdown;
   Riot's Xayah).
3. **Add the breakdown pose by hand.** The pose between two keys decides the arc and what leads or drags.
   Do not let Catmull-Rom, slerp or IK invent the path (AnimSchool; Williams). In `swings.js` the coil at
   u = 1, the mid-cut key at u ≈ 1.5 and the finish at u = 2 are the keys. The body-only anticipation key
   (u 0.5–0.8) and overshoot key (u 2.1–2.15) are the breakdowns.
4. **Set the spacing.** Ease shapes per move, holds and overshoots (section 2).
5. **Layer the overlap.** Stagger the chain (section 3).
6. **Film it at the game camera, at full speed, in a loop.** Also check it from all four sides and close up
   (section 8). Measure, don't eyeball (arm snaps, hand speed, pops).
7. **Show the owner one narrow change at a time**, on film at the game camera, against what ships today. A
   taste call gets 2–3 graded options, not one. **[owner, 2026-11-23: how they review]**

**[owner, 2026-11-26 to 2026-11-28: the hero's attacks]** Change only what the owner named. A pass that
"improves" everything at once loses what already worked (the attack-pace and combo history). This is about
what becomes the default. It is not a limit on diagnosis: if what they named has a cause somewhere else,
report it and show the root fix as an option (see "How to read the rules here").

---

## 2. Timing and spacing

**Timing is frame count; spacing is where the in-betweens sit.** The same punch over 2 frames reads far
faster than over 5 (Cooper).

- **Favour the ends.** Bunch the motion next to the poses the eye should feel, and leave big gaps in the
  fast middle. In code: a non-linear ease per segment, with the breakdown off the midpoint (t ≈ 0.3 or
  0.7, not 0.5) (Williams' spacing charts).
- **Choose the curve per move.** A sword that is at full speed at once reads light. Give a cut a fast in
  and a slow out, so the weight shows in the follow-through (Cooper). `feel.js` sets the clock inside each
  phase: snap, flow, weight.
- **No dead stops on every key.** Easing in and out of every key stops the motion at each one, which
  reads robotic. Pass through keys with Catmull-Rom or Hermite tangents, and ease only into a pose you mean
  to hold. For a spatial path such as a hand target, centripetal Catmull-Rom (α = 0.5) never makes cusps or
  loops (Yuksel et al.). `swings.js` already runs through its keys. Two keys close together with the same
  value make a hold. One coil key, not two: two made a hitch in the chain **(ours)**.
- **Hold the strong poses, and keep them alive.** Hold the finish of a cut so the player sees it ("plusing";
  Cooper). Heavy weapons hold longer. Make it a moving hold: a small drift, a breath, a settle, never a frozen
  frame (Animation Mentor).
- **Overshoot, then settle.** One frame past the target and back adds snap (Cartwright; Slynyrd). Sharper
  moves get bigger overshoots. In `swings.js` this is the body-only overshoot key: hips and chest
  0.08–0.14 rad past u = 2, 2 cm deeper. **Never overshoot `h` / `a`**: the blade's own follow-through is the
  hand's **(ours)**.
- **Settle in stages.** Don't end a big move on one frame. Let parts arrive at different times, and settle
  the root one axis at a time: height first, then sideways (Cooper ch. 4).
- **Uneven beats even.** Hold the extremes longer than the in-betweens. A run bob of 1, 1, 2 px reads better
  than a sine (Slynyrd 55).

**Reference frame budgets (Slynyrd, top-down, 6 frames per attack):**

| weapon | anticipation / smear / smear / smear / follow-through / recover | total |
|---|---|---|
| sword | 100 / 50 / 50 / 50 / 100 / 50 ms | 400 ms |
| spear | 200 / 50 / 50 / 50 / 150 / 50 ms | 550 ms |
| hammer | 250 / 50 / 50 / 50 / 300 / 100 ms | 800 ms |

Heavier weapons get longer holds on the anticipation and the follow-through, not a slower strike.

**The owner's pace [owner, 2026-11: the hero's light chain]:** 0.25 s per light hit was too fast and 0.42 s too slow. Combo A ships with a
~0.09–0.10 s windup, ~0.1 s active, ~0.28 s recovery. Try a pace in the Lab (the `atk` slider) before you
change it.

---

## 3. Overlap: what fixes "stiff"

The owner's word "stiff" means **joints that don't change**, or **every part starting and stopping
together**. That is OUR reading of their word, not their definition: they have also said "weird stiff
angles" of the bosses (2026-11-29), which may be joints bent the wrong way, limbs locked straight, or
snaps. Check your reading against their eye early, with a film of what you think they mean.

**Diagnoses on file** (findings that outlived the attempt they came from; re-measure before you rely on one):

- *The hero's guard and his roll's get-up* (2026-11-30, ADR-308, measured with the move sheet). **The guard swapped
  his feet:** the fight hold stands the right foot ahead, the braced guard's `REF_GUARD.feet` the left, so every guard
  raised and let down walked each foot ~0.6 m and back (1.27 m a foot over one guard). **The foot planner's wanted feet
  were one array shared by every animator** (`FEET_WANT`): a clip switch copied the feet another figure (the duelist
  beside him) had wanted last into the cross-fade's start, and the planner stepped a foot that stood where it should
  (a 5 cm lift and set-down at every guard in and out, in place); fixed for everyone, each animator has its own.
  **The roll's blade broke from the body twice:** at the end of the turn its keys flipped it from ahead to trailing
  back-down (13° a frame against the spine, the point ~22 m/s), and after the roll the stance's settle
  (`swordFromEntry`, the blade alone over 0.24 s) swung it ~160° round his right side while the sword hand had been
  home since the 0.12 s cross-fade. A blade eased on its own clock round a still fist reads as "doesn't follow".
  **[owner, 2026-11-30: the guard's feet and the roll's get-up]** picked `?guardFeet=a` (the feet stay) and
  `?rollRise=b` (the point out at his side) from the films; `today`, `guardFeet=b` and `rollRise=a` kept as switches
  (settle.js), not turned down as ideas.
- *The roll's pause before the run* (2026-11-30, ADR-roll-run, measured headless frame by frame). With the stick held the
  ROOT never stalls (4.6 - 6 m/s through the landing); the pause was the pose alone. The roll's keys hold a sliding
  kneel (the pelvis ~0.51 m, the run's ~0.84 - 0.90) from 0.40 s until the input lock lets the run in (state change
  at 0.533 s), and the run then cross-faded in over 0.12 s from that frozen kneel: back in the run's band at ~0.63 s,
  the first footfall at ~0.88 s, and the planner jumped a foot 0.22 m in one frame at the hand-over. A pose that
  holds while the ground slides under it at run speed reads as a pause, though nothing waits. Fixed without touching
  the gameplay clock: the next clip's pose is blended INTO the current one's tail (`HeroAnimator._rollRun`), the gait
  phased to the feet it lands on, and the take-over skips what is already in.
  **[owner, 2026-11-30: the roll into a run]** picked `?rollRun=b` (from the end of the turn, the kneel skipped) of
  three films; `a` (over the kneel) and `0` kept as switches.
- *The roll's knee whip* (2026-11-30, ADR-roll-knee). As the tuck let the feet go, they were blended from points on
  the body to spots on the GROUND while the body was still turning over (~20 rad/s until 0.44 s): in his own frame the
  right foot's target swept up through hip height, and the folded leg's knee swung ~180° round the leg in three
  frames. **A foot target blended between a body-space point and a ground spot while the body turns fast sweeps
  wherever the turn carries the ground spot**; turn the ground spot over with the body until the turn ends
  (`rollKneeSpots`), so the blend runs in the body's terms. Measure a knee's turn round its own leg (the hip-ankle
  line, in the pelvis's frame) to find a flip; its speed alone also counts the body's turn. Turning the spots by the whole turn
  pushed the robe's hem under the grass (the knee down early holds the coat's rear panel out): 3/4 of it, swept.
- *The roll's turn stopping dead* (2026-11-30, ADR-roll-turn). The pitch's linear keys ran fastest last (~20 rad/s)
  into upright and held: 17°, 7°, 0° a frame. **A turn keyed linearly into a held pose stops in a frame; end it on a
  curve with no speed at the end** (Hermite knots from the last key's pitch and speed, `ROLL_TURN`). Measure the
  biggest one-frame fall of a bone's turn, not its peak speed. **[owner, 2026-11-30: the end of the roll's turn]**
  picked `?rollTurn=a` (eased, upright at 0.46 s) of three films; `b` (carried past and settled) and `0` kept.
- *The hero's sword arm.* A closed PR (166, 2026-11-26) reported that the swing clips key the grip, the
  blade and the elbow as three unrelated curves, so the wrist takes whatever angle is left over, which reads
  as a stiff arm. The attempt built on it (a joint-posed arm) was closed for how it looked; the finding was
  never disproved and is not fixed on `main`. Not verified since.
- *The Tripo hero's sword forearm* (2026-12-10, ADR-fore-twist, measured every frame on the game's hero). `TripoGrip`
  turns the forearm round its own line by what is left between it and the hand, the short way round, capped at 92°. In
  the light combo the hand asks for more than the cap on 107 of 192 frames, and where it asks for half a turn the short
  way changes side: the forearm snapped +92° → -92° → +92° within three frames of hit 1, the elbow 17 and 27 cm a frame.
  **An angle picked "the short way" each frame, near ±180°, flips; pick it from last frame's.** `?foreTwist=a` keeps the
  side and rate-limits it. Under it, still open: in hit 4 (`straightThrustB`) the hand asks for half a turn no forearm
  makes, the glove 70 - 93° off the forearm: the pose's blade flat against an elbow that must hang. Measure a twist as the
  solver's own pick, not read back off a bone another layer turned too (`_restHand` adds its own).
- *The hero's joins, his locked run, his thrusts and his cloak* (2026-12-26, ADR-hero-refine; 270 pairs of moves at two
  moments each, every tick as drawn). What came out of it, for the next pose that has to join another:
  - **Two layers draw him, and every hand-over between them shows the lower one.** The hits are read from the old clips, the
    picture is the fitted takes. "The old heavy came back" was four hand-overs, not a wrong clip. Draw every pair
    of moves and look for a frame the takes do not own (`cleanJoin.mjs`), before looking for a wrong state.
  - **One held button is one motion, whatever the fight calls it.** A held heavy was a wind-up and then a charge, each right by itself, and he stopped three
    times between them. Plot how far each part goes in a frame over the seam and count the stops; and start a join at the speed he has, since a fade from
    a pose that stands still is itself a stop (`carry.js`).
  - **Never mix two nearly opposite directions, not a tenth of one.** The mix goes through him and flips. Choose a way round, by
    what is clear of his body and what the eye sees, and keep to its side though the goal moves (`way.js`).
  - **A hand goes round the ribs, not through them.** The joints each on their own shortest turn take a hand that finished low
    across him through his hips. Give the wrist a path at arm's length and a top speed, and solve the arm to it.
    And ask what the path wants of the wrist before a limit corrects it: one that wanted 175 degrees had its limit swing the blade
    once round in front of him.
  - **A thrust that climbs is a trunk that dives.** Thrown 50 - 60 degrees over the front knee it puts the shoulder under the line, and
    the arm and the blade point up out of it: 12 - 22 degrees on three thrusts. Stand the trunk up; the wrist was never the fault.
  - **A run needs the hips on the way he goes.** With the hips and the chest on the foe only the legs can run. Hips 0.96 of the way
    round, chest 0.68, the head on the foe and level, and past 128 degrees the same run backward with the hips turned the other way.
  - **Watch the height of the hips through every start, turnabout and stop.** The walk's clip and the run's passing step stand
    him 7 - 12 cm up out of a low stance, so he hopped at each change of direction. He sinks into it now. And a spring that
    turns him sets off at full speed in one tick: limit how fast the turn gathers way, or it throws the head.
  - **A joint no clip resets keeps what the last layer left in it.** The run's lean stayed in his chest, up to 12 degrees, through
    the stance and into the next cut, which then landed a tick early. A layer that lets go gives the joint back.
  - **A stance is also which foot the next cut steps off.** The new one stands left foot ahead, the chain stepped the other way,
    and its fifth light met the foe's leg instead of the body: 59 for 66. Check the blows of a new hold, not only its pose.
  - **Level in the ribs' axes is not level to the eye** once a run leans the ribs. And every drawn figure is sheared away
    from the camera: read directions through the inverse of his root, or a level blade measures 10 degrees off.
  - **Cloth hangs from gravity and answers his acceleration.** Boards on springs turned about a sculpted shape can only
    stand off him: the hem flew 55 - 66 cm behind his hips in a run. A net of 11 x 11 points costs 0.3 ms.
    **[owner, 2026-12-27: the cloak]** in motion they prefer the boards, off his legs, to a cloth that lies on them; only the cape
    that stood out behind him at rest was wrong. So `?cloak=b` lets the net have it only while he stands.
  - **A freeze shows its first frame longest.** The parry's arms stood at the contact at once, up to 88 cm from where they had
    just been drawn. Bring them there in two or three even frames of the freeze, from the drawn pose; the sound and the spark stay on
    the first. The crossing of the blades is found on the pose he arrives in.
  - **Read "ahead" off his facing, never off his chest.** A guard that turns the chest 32 degrees made a blow down the middle
    look like one from the side, and the parry answered the wrong one with its elbow at his ear.
  - **Measure where his hips are, not only which way they face.** Every scan of the joins read angles, and missed that a blade a
    few frames late in a roll went under the floor, which lifted the whole of him off it, half a metre for one frame. Vary the wait
    before the second move too: two rolls in a row only jumped when the second was pressed as he landed.
  - **A step read from his speed goes wrong when a blow moves him.** Hit from behind as he backed off, the foot jumped 56 cm.
    Hold what the legs were doing until they carry him again.
  - **Measure how far a blade turns about its own length, and a sleeve about its own.** Neither shows as a speed of any joint or of
    the point. Take the frame's swing out (`setFromUnitVectors` of the two directions) and read what is left of the flat. A level
    thrust still wound the sleeve 280 degrees after the cut; a stop flipped the blade 40 in a frame; a run after a heavy sent it
    once all the way round.
  - **Mix two holds as they are seen, not as they lie in the hand.** A grip that turns the sword a quarter round in the hand for
    one of them and not for the other puts the two half a turn apart, and the mix goes either way round.
  - **A fist does not follow a forearm that lies along the sword.** "The palm on the side the forearm comes from" is no side at all
    then, and the smallest change of the arm spins it. Carry the hand along with the blade and turn it by what is left at the end
    (`Way.ride`). And add up what the eye sees, the fist's turn and the sword's inside it, before choosing which way round.
  - **Measure the cloth, not only the joint under it.** A sleeve or a cap that one layer turns by its own arm, on an arm another layer
    draws, rolls by itself: 109 degrees round a thrust that stood still, 146 of them in one frame. The joints measured clean for
    four rounds while the owner went on seeing the arm twist. Read the matrix of the piece that is drawn (`sleeveTurn.js`).
  - **"Straight" is the arm and the blade in one line.** A level blade behind which the arm climbs still reads as a thrust held too
    high: the rolling light's shoulder was 10 cm lower than the charge's, and its hand only 4. Set the hand's height from the
    shoulder, and compare the slope of the sleeve in the pictures of an approved thrust, not only the bones.
  - **On the run a blade is read by its point.** Let the arm swing and the blade rock little: 26 degrees of it in a stride took the
    point down across his knee and read as a loose arm, 16 as a carry.
  - **Try a stop at every phase of the stride, and watch it to the end.** One stop in five was wrong; the first ten looked fine. The
    left hand came home half a second late, after the frames anyone had looked at.
  - **Turn an arm in the shoulder.** A thrust reached by the wrist's roll winds the sleeve up. Give the elbow a side at each key
    (`level.js` `arm`), and let the fist have only what is left.
  - **[owner, 2026-12-28: how he holds the sword]** "Straight" is a word for the blade's roll. The thin edge faces him and the
    foe, the flat shows from his left and right, in the stance and the thrusts (the guard keeps its flat to the foe). Print that
    angle beside the blade's direction (`thrust.mjs` `edge`): a blade dead on the foe and 40 degrees over on its side still
    reads as held at an angle.
  - **An arm that looks broken: look at how the sword sits in the fist.** The rolling light's was level and on the foe, but the
    hilt sat more than a quarter turn off where it sits at rest. The elbow went up level with the shoulder and the hand was wrung
    120 degrees on the forearm to make up for it. Seat the hilt as it sits at rest, then place the elbow under the line.
  - **With the thumb up, a level blade needs a level or a falling forearm.** The glove bends some 31 degrees toward the thumb and
    no further. So while the arm is still bent the fist is low, and it rises as the arm straightens.
  - **Choose which joint pays for a correction: the prop in the hand first, the wrist second, the arm last.** The thrusts were held level
    by a lower fist bent down on the forearm, and the hand was what the owner saw. The sword slanted in a hand that stays as it was
    (17 degrees, 22 at most, `motion/cant.js`) gives the same line. What a grip cannot give is left to the end of the move, not to the wrist.
  - **A sword that turns over in the hand needs an arc to do it on.** Straight from one hold to the other, the wrist pays for the half
    turn: 95 degrees for two frames on the way up into a guard whose two ends bend it 26 and 40. The same way with the blade lifted a
    little in the middle bends it 67. Measure the wrist over a whole blend, not at its ends; and scale the arc with the turn that is
    left to make, or a move cut short and begun again hops.
  - **Ribs that come up out of a lunge take the hand up with them.** A blend that is smooth in his chest is not smooth to the eye while
    the chest itself moves: out of a level thrust into a run the hand went 46 cm up, to his ear, on a way that had it going down. Watch the
    hand's height off the floor over every way out of a low pose, and lead that (`steady`, `motion/way.js`).
  - **Measure an angle the player complains of on the player's screen.** The camera looks 58 degrees down from behind him: ahead is up
    there too. A guard's blade 32 degrees up in the world rose 38 on the screen; for 15 there it is held 10 up.
  - **An arm pointing at whoever looks at him is a stump.** A forearm seen end on has no length: as he stopped backing off, half a second of it
    read as a broken hand from the front. Bring a hand across him low, the elbow behind it.
  - **His boots point 20 degrees further out than the foot joint says.** The model's boots do, whatever the channel `toes` reads:
    keyed 43 and 17 degrees out, the stance's boots stood 60 and 38 out, and looked splayed. Read the sole (`tripoFeet.soles`).
  - **Two hand-overs at once add up.** The run let go of the sword over 8 ticks while `way.js` took it to the guard: in the middle
    the point went 0.59 m in a frame, and then stopped dead. One layer lets go in the first tick, the other one brings it.
  - **[owner, 2026-12-28] "The original, but ..." is one change.** Guard and thrusts were rebuilt to put one thing right (the edge
    to the foe, a level blade), and came back for being rebuilt. Lay the correction over the original's own body, and prove the rest
    is the original's, joint by joint (`thrust.mjs` `body`). A level blade does not need another trunk: the fist goes 8 - 12 cm lower.
  - **A cape that hangs from the chest leans when the chest does.** Look at it again whenever the trunk of a run changes: the sheet
    was right as long as he leaned back to back off, and stood out at 40 degrees the day he leaned in.
- *Stiffness on many bosses at once* (2026-11-29, ADR-302, measured on all nine duelists, every move): **it is
  shared, in the duelist engine.**
  - **Everything starts and stops together.** `duelist/poses.js` `evalClip` reads every channel at the same clip
    time, and a move's keys set the hips, chest, arms and head at the same key times, so all of them arrive at
    each pose at once. Median over every blow, how far the hips' and the chest's top speed comes ahead of the
    striking hand's: 0 ms for Shen Hui, the Starless Lord, Halcyon, Anselm, Lu Wusheng and Bai Wuji; 17 ms for
    Tian Lei and Xin Yi; 33 ms for Wen Yao. In about half of all moves the three peak within one frame of each
    other. The hero's swings key a lead instead (`lead: [0.033, 0.017]`, below).
  - **Holds freeze.** The breath lives only in the guard (`duelStance`); a keyed held windup has nothing moving.
    Windups frozen 0.1 s or more: Anselm 24 of 72 moves, Bai Wuji 20 of 63, Lu Wusheng 19 of 51.
  - **The animator's own limits** made most of the snaps and wrong-way joints: the sword grip's side flipping
    (`_gripAlign`), knees flipping sides on a folded leg, no limit on the head's turn, poles that put an elbow
    ahead with the arm down, a foot lifted mid-step snapping. Repaired behind `?bossMotion=a` (ADR-302).
  - **What the rig cannot do at all:** no clavicle (the shoulders are fixed on the chest), two spine joints, one
    neck joint, a free hand rigid on the forearm (its wrist stays at identity for every duelist but
    Shen Hui and Varr Nihil, whose hand turns: `?freeWrist=b`, ADR-311, below), the sword wrist
    only through the grip clamp, and arms that lock straight at full reach unless a boss sets `armSoft` (only
    Tian Lei, Xin Yi, Halcyon and Wen Yao do). Channels are Euler angles, each eased on its own cubic.
  - **Tried:** `?bossMotion=b`, the overlap: each group read off the clip at its own time (hips +0.06 s, chest
    +0.03 s, head -0.05 s, free hand -0.04 s; the striking arm and the blade on time, so the hit frames do not
    move). The hips then lead the hand by 33 - 67 ms on every boss, and peaking together falls from about half
    of all moves to about a fifth. Its plain form adds a few joint defects: the hand's targets are keyed in the
    chest's frame, so a chest that leads drags the hand off its path (Shen Hui's score 1586 -> 1817, Tian Lei's
    1290 -> 1428; Bai Wuji, Xin Yi and Halcyon improve). A better form would hold the striking hand's path in his
    own frame while the chest leads. **[owner, 2026-11-29: the boss motion default]** kept `a` (the repairs) over `b`;
    the overlap was not turned down as an idea, only its plain form, for the defects above.
- *The bosses move like pieces on a board* (2026-12-22, ADR-boss-body, every move of all nine duelists traced frame by
  frame against the hero's): **shared again, in the duelist engine and the animator's planner.** `?bossBody=` fixes them in
  one drawn layer (`duelist/bossBody.js`). **[owner, 2026-12-22: how the duelists move]** picked `b`, the default; `0` is the
  motion before, `a` the same with about half the lean.
  - **He starts by snapping round.** The root is turned onto the hero in the move's first frame and the whole body with it:
    0 to 430 - 915 degrees a second in one frame. Turn the drawn body after the root (eyes, chest, hips, feet), on line again before the contact.
  - **He slides into reach at one speed and stops dead.** A step gathers, springs and lands: the front foot down 0.02 - 0.03 s
    before the blow, never after it.
  - **A clip that leaves the floor to the root drags the feet.** Dashes with both feet flat pulled them 4 m an attack (Shen
    Hui, Varr Nihil); a knock-back slid them 0.8 - 2.1 m. Past 3 m/s a foot is carried just off the floor and comes
    down where he will stand; knocked back, he steps.
  - **A dash keyed to the wind-up's clock freezes with it.** `dash.from` just before the cocked hold (which stretches a wind-up
    to 0.7 s): he went 40 - 155 cm, stood still 0.15 - 0.20 s and shot off. Spread what lies before the hold over it.
  - **A lunge is the front foot at the moment of the blow.** Off the floor a moment before he goes, down in its place in the stance
    he strikes from as the blow lands. A step capped anywhere short of it (by his hips, by a top speed) takes the lunge away.
  - **An ankle bends about 45 degrees; past that the heel comes up.** Drive a man forward over a back foot that stays flat
    and his shin leans 50 - 90 degrees over it (a layer that drives him further makes it worse: Shen Hui 21 -> 38 % of the frames
    before his heel came up, 1 after). Roll the foot up on its ball until the shin leans no more than that over the sole. The foot in
    front has no heel to give: his hips stop where its shin leans 35 degrees, the reach the contact adds later counted in (Plum
    Thrust 52 -> 35 at its deepest). Look at it move by move: a share of all frames hides one bad lunge.
  - **Winding the body back must not take the tell along.** Keep a thrust's point on the hero, the other hand on the hilt and
    his hips over his feet (a step comes down under him; a long way is two even steps). All three broke in the first version
    with every number green: after a change to the body look at the other hand, the blade's aim, the balance, the front foot and
    the front knee.
  - **A body that comes up behind a hand held to its path folds the arm.** Straight punches landed with the elbow 10 - 20 degrees
    more bent than the move has it (45 at worst), again with every number green. Keep his trunk an arm behind the hand that
    strikes (20 cm at most) and let that hand go on ahead of him past the contact. Measure the elbow at the blow.
  - **Hold only a hand that goes out.** 15 of the 18 blows named `palms` are one hand's, the other drawn back to the hip or resting
    behind him: holding both to their paths let through no more than 0 - 59 % of the body. Ask the clip which hands move with
    the blow.
  - **A pose looked at is a pose remembered.** The contact search poses the body at the blow to come and puts the joints back,
    but the animator's memory (which side an elbow and a knee are on, the neck's turn, the cloth) stayed at the blow's:
    0.14 s before every close blow the elbow jumped about 30 cm. Save and put back the memory with the pose (`keepMind`).
  - **A rule about a joint holds only where its angle means something.** "A thigh turns no more than 60 degrees about its own
    length" is right for a leg that hangs. On a raised one that angle runs through 180, and the rule threw the knee of
    fifteen kicks half a metre round in one frame, hip and foot still. Read it while the thigh hangs, let it go by 80
    degrees, count it from the move's own turn, and look for a joint that jumps while both its ends stay.
  - **Run every check with the new look ON before anyone picks it.** `b` was offered with its own tests green; the joint bars
    (`bossmotion`) and the bosses' own suites, which play the default, had never seen it. They found elbows and knees folded
    shut, necks past 85 degrees and warned poses that were never held. All of it was fixed after the pick, before the merge.
  - **A foot is not its ankle.** One that turns on its ball under turning hips carries the ankle 3 cm for every 13 degrees:
    read there, it skates. Read the part of the foot that stands.
  - **A knee's side turned "the short way" goes through the floor** in a deep crouch (Low Wind 21 cm under it, Sweeping
    Brush 16). Turn it over the top (`kneeOver`).
  - **A pose held at a contact comes home in 0.07 s** however far it fell behind: a kick's foot 1.2 m in a frame. Give the
    catch-up the time it fell behind, times 2.6 (0.18 s at most), after a move's last blow. The hold itself is the owner's (ADR-259).
  - **A model's clip that is cut short must leave as it came,** over 0.1 - 0.2 s: dropped, it put a kicking foot on the floor
    in one frame (Wen Yao, 9 times in 2.3 minutes of fights).
  - **How to measure it.** Read the joints at the drawn size: with `d.lean.on = false` the body is read at size 1 and a foot that
    stands still seems to creep. Compare the feet with where the move itself puts them, not only with today's frame: in the
    leaps today's feet were the ones 20 - 35 cm off. With the hero in reach the contact hold hides the follow-through: put him out of reach.
- *The bosses drawn on a body of their own* (2026-12-24, ADR-boss-anatomy; all eleven, 449 moves filmed from five sides and measured; `?anatomy=a`, the owner's
  pick, 2026-12-25): what a small layer on the shipped pose could not mend, and why.
  - **The fight reads the pose, so a better pose is another fight.** Hurt spheres are joints, shots leave hands, a thrown blade flies home to one, a black
    blow's crater lies under one. Pose him twice: the old way for the fight, the new way for the eye (`duelist/drawnBody.js`). To find what reads
    the wrong one, draw him a metre beside himself and play the same fight (`parity.mjs --aside=1`): a few centimetres hide it for minutes.
  - **A blow met the hero before the fight told it,** 0.05 - 0.1 s, was taken back and struck again. Let the drawn clock fall behind while he is cocked,
    where nothing moves, by just what the blade would be early.
  - **The overlap, in the form that was missing:** hips lead 0.075 s, chest 0.04, the striking hand on its own path in his ROOT's frame and not in the
    chest's, all of them on the clip's moment 0.055 s before the contact (`trunk.js`).
  - **A knee points where its foot points.** Measured against the foot, not the hip: over 35 degrees off it reads broken, however small he is on
    screen. It was the most common fault of all (20 % of the time a foot stood).
  - **A leg that does not reach: bring the hips down, then after the foot.** Never cut the leg short of the floor and never slide the foot to him.
  - **A kneecap looks forward out of the hip, whatever the foot does.** Solved from the hip to the ankle alone, a thigh lifted near the level turned its knee
    to the back, and a shin stood straight up out of it. Give the knee a side to be on (his front), and turn the foot to it.
  - **The foot he leans on stays down.** A step planned by the clock lifted the front foot out of a low lunge, with all of him over it. First the weight goes, then
    the foot; and a foot left behind in a rush trails on its toes, it does not fold up onto its own shin.
  - **A leg that struck comes back no faster than a leg does** (about 11 m/s of his own size), folded at the knee first: read off the next key it was on the
    floor in one frame, 113 times in 168 kicks.
  - **A blow lands with the arm out.** The pose held in the freeze is the one the player sees, and at nearly every contact the elbow was bent to 105 - 125 degrees, because the
    clock stopped the blow where it first touched him. Stand the shoulders back by what the arm lacks, let it open to where an arm is out (about 145 - 155 degrees),
    and count as the blow's own way only its last fast stretch: a whip in the wind-up is not yet the strike.
  - **An upper arm goes no further back than a shoulder lets it:** about 45 degrees behind the chest at shoulder height, 60 hanging. Past that he turns his chest, or the arm hangs.
  - **A free hand lies on a thigh, not in it.** The rule that keeps it out of his ribs and face holds for his legs too, once he kneels.
  - **Two clocks in one body show at the landing.** His root came down by the fight's clock and his legs by the drawn one: he stood through the freeze 3 - 6 cm over the floor.
  - **Wind up on the side the cut comes from.** A tell held on the other side made the blade cross him in two frames. The pose a player has learned as a
    warning stays; the way into the cut goes round, not through.
  - **A kick is a standing leg first:** weight over it, knee up (the chamber), then the shin. A leg swung from the hip reads as a gate.
  - **A leap crouches, pushes and gives;** a spin steps or goes round on the ball of one foot; a held pose lives over the leg that carries it.
  - **A whole turn is one number,** 0 to a full circle, taken off when it is over. Two moments of a clip compared as plain numbers turned a back flip
    round half way (`nearestTurn`).
  - **A fall is one curve in the world.** Root and hips together, from the last moment in the air to the bottom of the crouch. Keyed on their own, the
    hips rose under a root that still fell (they hung for a picture and dropped), or a way home began in the air. Land on a leg as bent as the pose
    in the air was low, let the legs give at the pace of the fall, stay down a tenth of a second, then get up slower than he came down.
  - **In the air nothing pushes a body from one frame to the next.** What a contact needs of it (the shoulders back by what the arm lacks) comes over the
    frames that are left to it; taken in one, he stopped in mid-air and went on.
  - **A dash is one step of each foot, however long it is.** What tells it from a blink is its own clock, not how far he goes in a frame.
  - **A foot comes down when the hips are near enough to stand on it.** Set down before that it drags the body down to it, or goes up again after him.
  - **A knee stays on one side of its leg through a kick.** One key with the knee turned the other way at the hit made it flip to and fro every frame.
  - **Between two blows the hips go one way.** The key that sets a kicking foot down and the first key of the next blow lay 0.03 s apart, one leaning out, one
    back: look at the hips in the world over the join, not at either blow alone.
  - **A leg that swings fast needs keys close together** (every 10 degrees or so): halfway between two far ones a straight leg goes over, not round, and its
    knee gives for a frame.
  - **A heel or fist that rings the floor is on the floor at that moment,** also when it comes out of a leap; a kick's knee is out when it lands.
  - **A layer that lets go of something lets go at a pace of its own** (a knee off the floor, a hand off the hilt): handed over in one frame, it is a jump.
  - **Ease off the gap, not the way.** Blended from its spot to a leg that is already swinging, a foot has both ways to go: it went 1.2 m in a frame where the
    kick itself has half of that. Take how far it is off as it lets go, let that die out (turning with his hips), and add it to where the leg is.
  - **A leg that has struck folds all the way down.** Held out for three frames and folded by the landing, it was gone in two.
  - **A whirl that carries him on is two steps.** He turns on the foot in front, the free one is down beyond it once most of the turn is done, where the next
    blow has it, and then the other steps through (`footwork.js` `spin.walks`). Swung round until the blow, it hung beside him while the foot he stood
    on was drawn along after him, 5 m in one string. And two whirls in a row are two turns: read as one, the foot went round twice.
  - **The free leg of a whirl is drawn in as it comes round,** and trails a little behind the hips until it is in (`footwork.js` `spin.trails`). Kept level with
    them at the length of a lunge, it went 60 cm in a frame. A sweep needs a key every 15 degrees or so: between four of them the foot cut the corners.
  - **Time lost in a freeze is made up slowly.** Run at nearly twice the pace after every hit, the follow-through, where a blow's weight is, was over in half
    its time: 1.45 at the most now, and a strike that is in time is not hurried past 1.4 (`drawnClock.js` `home`, `quick`).
  - **The owner's model clips are not replaced, they are put on the floor:** their feet under the root's real travel, their soles on the stones.
  - **Read the sole that is drawn,** its lowest corner, not the ankle: soles stood up to 24 cm in the floor with every ankle in its place. And when a number
    says what the picture does not, look first at which point it reads.
  - **Cloth answers his acceleration, not his speed:** turned by speed it stands out level for a whole run (`drawnCloth.js`).
  - **Judge a mend by the whole roster in its own order,** all phases, all moves: one move measured alone is not the one that follows another, and
    a mend in a shared file is eleven mends.
  - **And from more than one start.** Where his feet were when the move began decides whether a leg reaches: the same kick had its standing boot flat on
    the street in one staging and 5 cm over it in the next (the hips go over to the foot, `halcyon/clipGround.js`).
- *Halcyon: the approach ("bad, stiff") and the Backhand ("stiff, hard to read, broken anatomy")* (the owner, 2026-11-30; traced
  2026-12-22, ADR-hal-touch, ADR-hal-backhand; the owner's picks the same day, `?halTouch=b`, `?halBackhand=b`):
  - **A pose read off a velocity jumps when the velocity steps.** His root went from 22 to 7 m/s, turned by 66 degrees, in one
    frame; the lean is a function of it and the legs hang from the lean: an ankle 1.36 m in that frame. Give the ROOT an acceleration
    and the lean a spring; smoothing the joints afterwards only smears the jump over the feet.
  - **A foot planner plants on whatever height he has.** Off the floor it must be told so (`pilot.aloft`): it lets both feet go, and
    takes them up afresh from where they are at the touch-down.
  - **A foot that changes what it is aiming at jumps in speed even where it does not in place.** From the brake to the floor each foot
    flies ONE curve, from where it was and at the speed it had (Hermite), not a blend of two poses.
  - **Write an arm as an arm.** Keyed as a hand's place with a pole, the wind-up's elbow is whatever is left over (here: folded on the
    chest, behind his own back). Keyed as the upper arm's and the forearm's directions, the pose is the one you drew; solve the
    hand and the pole from them.
  - **A cape hides everything behind it, and his own body everything before it.** From the side the wound-up arm must stand ahead of
    the face or over the head; from the front, which the fixed camera sees whenever the hero is below him, it must stand out to
    the side. A fist by the far ear did the first and not the second, and counting the arm's visible pixels called it better:
    measure how far the fist reaches OUT of his outline in the game's picture, from all four sides (`halMotion.mjs` `clear`).
  - **A bait hold that must live:** give the key at the cock one field that does not matter (`flat`). The realiser's hold repeats
    only that key's fields; all others run on through it to the next key.
  - **A loose piece of skin on two bones is a blade.** A trim piece half on the shin and half on the cape stretched 14 cm to 0.9 m.
    Look for triangles that grow, not only for joints that jump.
  - **A walk that swings the hips must turn the shoulders against them.** `duelLoco` takes the hero's hip swing and leaves out his
    counter-turn, so a duelist's hips, chest and eyes go 20 degrees to and fro together: he walks as one block. Repaired for
    Halcyon under `?halTouch=` only (`halcyon/poses.js` `hipSwing`); the other duelists still have it.
- *A duelist's free hand: "the left hand anatomy is wrong and clipping through the chest"* (the owner on Shen Hui's
  Plum Thrust and walk and Varr Nihil's Starless Lunge, 2026-11-30; ADR-311). **Two shared causes:**
  - **No wrist.** The loose hand was built on the forearm joint, so it only continued the forearm's line: a flat
    paddle standing off a raised forearm, and fingers driven into the body wherever the forearm aimed at it (the arm
    solver's `TORSO_R` keep-out holds only the wrist point). Fix: the hand on `arms.L.wrist`, turned by the hero's
    `_wristL` from a rule (`_bossWrist`): fingertips out of the ribs and hips (`a`), and a raised hand cocked toward
    the foe (`b`). A duelist's keys still never name the hand's way; a pose that wants a particular hand would need
    `lD` keys (not built).
  - **A straight blend past the shoulder.** `duelLoco` lerped the free hand between the run's swing and the
    guard's raised hand in a straight line 0.18 m from the shoulder: the arm folded to its limit, the hand went into
    the flank, then flipped to the face in one frame (0.36 m). Any blend between two hand targets on opposite sides
    of a shoulder does this; `arcHand` takes it round, at an arm's pace (`freeArmK`).
  - Measure with the hand's VERTICES, not the wrist joint, and every frame: the walk's clip is 12 frames of 148.
  - **Open:** in the Plum Thrust (and the Lunge) no hand vertex enters the ribs on any frame. At the coil the free
    forearm lies level across the front of the chest at shoulder height (the hand 0.42 m ahead of it), so from the
    game camera, above and in front of him, the hand is drawn over the chest. That may be the "clipping" seen there;
    it is the pose (`COIL.lH`), untouched by `?freeWrist`, and left for the owner.
- *A limb that crosses half a metre in ONE frame* (2026-12-22, ADR-limb-memory; the owner's word: pops at the
  joins). Every move of the nine duelists read joint by joint, frame by frame: 150 times in 174 moves. **None of the three causes is
  in a move's keys**, so moving keys does not mend it:
  - **A pose tried out leaves its memory behind.** The contact search poses the boss at another moment of his clip and
    reads the strike. The animator then remembered THAT pose's elbow and knee sides and feet. Look 0.14 s before a close blow
    and at the end of the hold after it: a jump at those two places is this. Fix: save and put back round every probe.
  - **Too little time to draw back** in a string: the next wind-up's hold gives it (`followTime.js`), never the approach.
  - **Feet let go in one frame** as a rush or a leap begins: over 0.1 s instead (`feetRelease`).
  - **Look at a film before trusting the count.** Leaving the cloth out of the tried-out poses was "cleaner", and a cape then swung wide over
    the body that strikes; every number was green. The cloth keeps reading them.
  - Find one: a joint's step in this frame against the frames on both sides of it (a fast limb is fast for several frames, a jump for one).
- *A punch that is a hook* (2026-12-22, ADR-straight-punch; the owner, 2026-11-30: Snap Jab "needs to be a straight
  attack", Fox Bite "make the right arm be straight more"). The keys BEFORE the contact were straight. The arc came from
  the keys after it, which turn with the chest as he draws back (the fist left its line by 34 degrees), and the bent elbow from
  standing too close: the contact stops the fist at the hero's body and folds what is left of the arm. So key a straight punch from
  the shoulder, on one line out AND back, and stop the step where the arm is long (here 24 cm further out).
- *The hero's parry reads as backing away* (2026-11-30, ADR-307; the owner: "the motion should look like its
  knocking the sword away not retreating"). The cause is where the blades are drawn meeting, not the pose's keys:
  at the parry a duelist's blade already runs past the hero (his point up to 1.2 m behind the hero's chest), the
  hero's steel was laid on its far half, so the grip was nudged back to it (45 cm back on the contact frame), and the
  chest rocked back after. The jump itself is the freeze: the contact is posed on the frame the blow lands and the
  hit-stop holds the game clock, so a game-time blend shows no contact; `HeroAnimator.arrive` blends on real time
  instead. `?parryMove=a|b` meet on the front of his blade and knock it off. **[owner, 2026-11-30: the hero's parry
  motion]** picked `b` (a step in, the blow beaten down and away), the default; `?parryMove=old` is the parry before.

- **Successive breaking of joints.** Motion unrolls as a wave through the chain: hips → chest → upper arm →
  forearm → hand → blade. Juniors start and stop every part at once, which is the classic stiff look
  (Babbitt via Williams; Cooper). For code, give each chain its own phase offset. A 2–4 frame stagger
  (33–67 ms at 60 fps) is a starting point, not a rule. Too much overlap looks weak and floppy.
  - In `swings.js` a clip's `lead: [hipsSec, chestSec]` (default `[0.033, 0.017]`) plays the hips' and
    chest's keys that much earlier than the hand's. **The whip** is the next link: through the first half of
    a cut the hand runs ahead and the blade hangs back (~30° short at mid-cut), then passes the hand as the
    cut ends.
- **Separation vs compensation** (Dyabin, Shadow Fight). The body's centre of mass moves smoothly even when
  the blade is sharp.
  - *Separation* (a strong slash): the legs and torso build the twist, then nearly stop as the energy
    passes into the blade.
  - *Compensation* (fast but light): the body turns against the strike.
  - A slash with neither reads weak.
- **Arcs.** Keep them, and break them on purpose. Broken arcs show in repeated game moves. Arcs that are
  too perfect read floaty, so let a heavy part such as the head arrive late (Cooper).
- **Secondary motion is springs, not keys.** The coat, the hair, the sleeve streamers and the drawn heading
  are already springs in `anim.js`. Make new followers springs too (section 7). Chain them so each link
  follows its parent's output, with softer links toward the tip. The lag builds down the chain on its own.

---

## 4. Posing

- **Line of action first.** One clear curve through the body, with the limbs hung on it.
- **Silhouette: the fill test.** Fill the pose solid. If the action can't be read, the pose fails: the arm or
  blade has sunk into the body's mass, the "blob". Check it at the game camera (Cooper; Riot).
- **Gaps from above (ours, from foreshortening and Riot's practice).** At ~58° down the upper body overlaps
  the lower, so every key pose needs a clear gap between the arms and the body *as seen from above*.
- **Balance.** The centre of mass sits over the supporting foot, or between the feet when still.
  Off-balance poses look wrong even when players can't say why. In `swings.js`: keep the hips low enough
  for the legs to reach planted feet (`HOLD_REACH`, the toe drag).
- **Contrapposto.** Hips turned against shoulders reads as weight.
- **No twinning.** Never mirror both arms or both legs, and stagger their timing. For the free hand:
  **[owner, 2026-11-26: the hero's free hand]** it must not flail, go rigid, or park on the hip. It answers the blade: gather and
  split, opposition, out of the blade's path, arms in through turns and out as the brake, the fingers
  leading the point (`swings.js` free-hand notes; `offHand.js`).
- **Character and weapon are one shape.** Plan the blade's path with the body's, not after it (Moss 2).
- **Exaggerate, consistently.** Push the pose at extension: a slightly longer reach, a deeper lunge. Keep
  the same level across the hero and every boss (Cooper; Slynyrd).

---

## 5. Attacks

### 5.1 Hero and boss have opposite budgets

- **The hero's anticipation is minimal**, because it costs input lag. Overlap it with the action. A long
  recovery feels "sticky". Even one frame of anticipation helps (Cooper; Cartwright; Slynyrd).
  - Responsiveness: 50–100 ms from press to motion feels tight, ~200 ms feels sluggish (Mick West via Zhang).
  - **Mark where the follow-through can cancel.** Let it play out, but let input interrupt from a set frame.
    God of War buffers the next attack through the hit and fires it at once after it; block cancels anywhere.
    Smash buffers the last ~10 frames. Keep the latest press. Accept slightly late input to cover display
    latency (Williams; Hagdahl).
- **The boss's anticipation is long, because it is the telegraph.** Bigger payoffs get longer windups.

### 5.2 A boss attack, phase by phase (Dark Souls 3 via Zhang; GD Keys)

1. **Opening pose.** Distinct for every move: each anticipation must look different from the boss's other
   moves.
2. **Signal (windup).** The weapon's arc is the cue.
3. **Attack.** The hit is live only 2–4 frames. Near-instant and steady in speed, so the player knows when
   it lands.
4. **End pose.** Held ≥ 170 ms so the player sees it is over (≥ 240 ms when it is bait).
5. **Return.** The punish window, and the longest phase.

**The numbers.**

- Signal plus attack ≥ 340 ms, shorter only as a deliberate spike (DS3).
- **Anticipation = reaction time (~250 ms) + the player's counter's startup + a buffer** (GD Keys).
- **Mixed tells cost more.** Simple visual reaction is 200–250 ms. A choice adds ~100–300 ms (≈1.5× for two
  options, 2× for three). Telling normal / blue / red / black apart is a choice, so a tell that could be any
  of them needs a longer readable windup (Claypool; Nottingham).
- For Honor's floor: ~300 ms of indicator on a 400 ms attack, ~200 ms to react. 233 ms was "hard to react
  to".
- **Our floor [hard] (COMBAT.md):** windups ≥ 0.7 s in phase 1, hits of a string ≥ 0.45 s apart, the timing
  cue 0.35 s before impact. These rules win over any number above. (One boss holds an exception the owner
  picked on film: Wen Yao's 0.42 s windups, ADR-249. An exception is the owner's to give, per boss.)

**Fairness.**

- **[hard] One cue, one meaning, always** (Game Developer ARPG readability). A flare shown is always
  followed by its blow.
- **[hard] The hitbox matches the visual**: a tell that looks more dodgeable than it is breaks trust (Riot),
  and so does a blow that lands while its drawn weapon is short of the hero (ADR-259, ADR-300).
- **A delayed attack is fair only if the delay is always the same** and the telegraph is clear (the Elden
  Ring meme).
- **Use several cues at once**: pose, sound, the fire field. Players learn rhythm by ear (DS3; Sekiro's
  ringing steel). Quiet other effects during a windup.

### 5.3 What makes a cut read as powerful (swordsmanship)

- **The body leads, the arm follows.** Hips and torso turn first, so the blade is up to speed before the
  arm commits. Keep the edge aligned along the cut's path (iaido / kenjutsu sources). In `swings.js`: the
  hips' turn is ahead of the chest's at mid-cut, the hand is furthest from the shoulder as the blade crosses
  his front, and the weight goes from the back foot (`bz` −, hips up) into the front (`bz` +, hips down).
- **The strike lands with the front footfall** (kendo's *ki-ken-tai-ichi*). The power starts from the rear
  foot pushing into the ground. Time the clip's `step` so the front foot lands at the active frames.
- **Don't lean in to cut.** Leaning forward cuts with the upper body only. A relaxed upper body is stronger
  than a tense one.
- **Follow through, then return to guard** (*zanshin*). The body carries on past the target.
- **Silver's "true times" (1599):** in fencing, the hand moves before the body and the body before the foot.
  That applies to a thrust or a guard change, where the point must move first. A power cut is driven from
  the hips (above) **(ours, reconciling the two)**.
- **Hong Kong action rhythm: pause / burst / pause** (Bordwell). Hold before the release and after the
  contact, so each blow registers. The combos' "quick cut into a finish that holds" is this rhythm.

### 5.4 Impact: hit-stop, shake, reactions

**Hit-stop is tiered by strength** (frames at 60 fps):

| hit | frames | seconds |
|---|---|---|
| light | 2–4 f | 0.03–0.07 s |
| medium | 5–8 f | 0.08–0.13 s |
| heavy | 8–12 f | 0.13–0.2 s |

- Street Fighter V uses 8 / 12 / 15 f. Over ~20 f it reads as a bug. Ours: the light clash 0.03 s, the
  plunge 0.13 s (`game.hitstop`).
- **Devil May Cry pauses on heavy blows only**, so light slices still feel like slicing. Itsuno: hold parts
  of a hard hit even inside a few frames.

**Sakurai's rules** (Smash):

- Both sides freeze, but the attacker still moves slightly.
- The victim shakes more: sideways on the ground, up and down in the air.
- The shake decays, and the hitbox does not move with it.
- Length scales with damage, up to a cap.

**Hit reactions** (Game Developer, "The role of animations in hit effects"):

- No cross-fade into a hit react, or it floats. Start from the hurt pose, fast then slow.
- Make reactions directional, matching the blow.
- An armoured foe still gets an additive flinch.

**Camera shake, the trauma model** (Eiserloh):

- Hits add trauma (0–1), and it decays linearly.
- The shake is trauma² (or ³), driven by Perlin noise, not random jitter.
- Scale it with the blow, and shake along the force (Nijman, "The Art of Screenshake").

**Effects stay at the blade [owner, 2026-11-23: a single perfect parry or perfect dodge].** Sparks and
marks go at the contact, and for those two moments the background does not change colour. One idea at a
time, shown big. This pick was about those moments, not about the screen in general: the owner has since
ASKED for the whole picture to go dark through a black blow's charge (the blackout, ADR-271, 2026-11-27,
the default: `BLACK_DEFAULT` in `combat/blackout.js`), and the flurry keeps its cold cast. Do not read
"never the background" into a new moment; show it on film and ask.

---

## 6. Reading at 34 px from a high camera

- **Pose for the one camera you have.** Cheat poses toward it (Riot's animators did for League).
- **Wide flat arcs survive; motion toward the lens dies (ours, from foreshortening).** At ~58° down, these
  survive: horizontal arcs across the ground plane, lunges, and leans that move the silhouette's outline.
  These vanish: a blade pointed at the lens, wrist roll, small elbow changes. So stage swings as
  **diagonals**, the blade crossing his front near chest height (`swings.js`: elevation within ~15° of level
  at mid-cut, no key above ~45°). A cut in an upright plane draws as one straight bar up the screen. The
  owner, session 25: "more diagonals".
- **Turn the blade's flat toward the camera.** It looks wrong in isolation but reads as a bigger shape in
  play (Avery Adams, God of War). In `swings.js` that is `flat` / `f`. The owner's hero picks keep a dark
  blade that lights on the cut **(ours)**.
- **Every letter counts.** At ~26×32 px one pixel of limb changes the read (Slynyrd 55). The hero is about
  9 letters wide, so one letter is ~11 % of him. Render at 720p, 1440p, 4K and phone: **the letter count
  is the look (ours)**.
- **Simplify for motion.** Detail that works in a still turns to noise in motion (Slynyrd; Dead Cells keeps
  models basic at ~50 px).
- **Value over colour.** The brightest letters go on the blade and the active limb; the cloak stays dark.
  Dota grades its heroes darkest at the feet and lightest at the head (Dota character art guide; Riot).
- **With few frames, effects carry the motion.** Dead Cells' effects carry much of the movement and impact.
  Riot treats clarity as one bucket that animation, VFX and sound share. Keep the slash trail on the strike
  only, gated by blade speed, with the impact at the contact point along the cut. **[owner, 2026-11-26: the
  hero's slash]** The hero's cut draws ONE STRAIGHT LINE that hangs for a moment (`player/slashFx.js`,
  `'line'` the default); the owner replaced the curved crescent with it (`?slash=arc` draws the crescent as
  before). On the deathblow combo they also turned down big blade arcs as distracting (2026-11-27). Both
  picks are about the hero's own cuts; a boss's trails are their own (the red trails, ADR-271).
- **One smear frame is usually enough**, on the strike only, never on the anticipation or recovery
  (Slynyrd 9).
- **Expect thin parts to flicker.** Thin limbs and blades will pop letter to letter. Dead Cells lived with
  the pixel version of this. Check for it in the pop audit (section 8).

---

## 7. Code-driven technique

This game poses the hero and bosses in code: keys interpolated by Catmull-Rom, two-bone IK for limbs,
springs for followers. The closest published precedent is Rosen's Overgrowth (GDC 2014). It used very few
keys (secondhand: ~13 for the whole character) with spring and damper interpolation, and built
responsiveness into the physics first, with poses on top.

### 7.1 Springs that don't explode

- **Use exact springs, not naive ones** (Holden, "Spring-Roll-Call"). Explicit `lerp(x, g, k*dt)` blows up
  once k·dt > 1, and semi-implicit Euler blows up at large dt or high stiffness. Two forms that don't:
  ```js
  // damper, framerate-independent
  x = lerp(x, g, 1 - 2 ** (-dt / halflife));

  // critically damped spring, exact (d = 4·ln2 / halflife)
  const y = d / 2, j0 = x - g, j1 = v + j0 * y, e = Math.exp(-y * dt);
  x = e * (j0 + j1 * dt) + g;
  v = e * (v - j1 * y * dt);
  ```
- **Two chained springs** at half the halflife each give an S-shaped (eased) response.
- **Second-order dynamics** (t3ssel8r): a follower with frequency f (Hz), damping ζ and response r.
  - ζ < 1 overshoots and settles; ζ = 1 is critical.
  - r > 1 overshoots at the start; r < 0 winds up first, an anticipation.
  - Clamp k2 for stability: `k2s = max(k2, dt²/2 + dt·k1/2, dt·k1)`.
  - Defaults f 3, ζ 0.5, r 1.
- **Starting values** (the researcher's guide numbers; tune by film):

  | follower | settings |
  |---|---|
  | root, camera, IK targets | ζ 1, halflife 0.05–0.15 s |
  | cloak, hair | f 1.5–3 Hz, ζ 0.3–0.6 |
  | a free arm's or blade's follow-through | f 3–5 Hz, ζ 0.5–0.7, r 1–2 |

- **Avoid jitter.**
  - Clamp `dt`.
  - Spring in the parent's space, so the body's own motion is not fed in twice.
  - Ignore tiny targets: a lean under 0.5° is noise.
- **[hard] Never allocate per frame** (CLAUDE.md). Springs keep their state in preallocated arrays, as `anim.js`'s
  do.

### 7.2 Interpolating rotations

- **q and −q are the same rotation.** If their dot product is < 0, negate one before slerp or nlerp, or it
  goes the long way.
- nlerp is fine for small angles; it just isn't constant speed.
- **Blade directions as `[azimuth, elevation]`** (`a`, `ld`):
  - Unwrap the azimuth by the shortest delta.
  - Slerp directions near ±90° elevation.
  - Keep consecutive keys at most ~100° apart (`swings.js`).
  - `anim.js` already keeps a low blade out of the back-left (`DIR_AVOID`) and sends local moves the short
    way.

### 7.3 Blending between moves

- **Keep cross-fades short:** under 0.4 s (Epic), 0.1–0.25 s for combat. God of War blends into its shield
  stance over 3–5 frames.
- **Inertialization suits a code-posed character best** (Bollo; Holden). On a switch, store
  `offset = old − new` (position and velocity) and decay it with a critically damped spring. Only one pose
  is evaluated. `anim.js` starts every swing from "the pose he was in" (u = 0) for the same reason.
- **Never let a blend hide the anticipation** (Delannoy). Watch for speed jumps at blend points.
- **Additive life for idles and holds.** Breathing as a 0.2–0.3 Hz sine on chest and shoulders. Slow 1-D
  noise (0.1–0.5 Hz, a few degrees) on head and spine, on top of the pose (Perlin 1995).

### 7.4 Locomotion

- **Drive the step phase by distance, not time** (`phase += speed·dt / strideLen(speed)`), or the feet skate.
  Stride length and cadence both rise with speed.
  - Walk turns to run near Froude 0.5: about 2.1 m/s for 0.9 m legs.
  - Blend gaits on one shared phase so the change doesn't pop.
- **Lean into acceleration and turns.**
  - `lean = atan2(a, g)`, and `atan2(v·ω, g)` in a turn.
  - Scale it to 0.3–0.7 of that: the real angle looks too much.
  - Spread it down the spine, more on the lower joints, and smooth it over ~0.25 s (Little Polygon; the
    Vulkan tutorial).
- **Hips bob once per step and sway once per stride** (Little Polygon).
- **Plant feet in world space** and reach them with two-bone IK; release past an unlock radius. Cap root
  correction to a share of the speed, so it only corrects while moving (Holden).
- **Code drives locomotion and turning; committed lunges and hit reacts may move the root from the pose**
  (practitioner consensus; Hagdahl).

### 7.5 IK pitfalls

- **Elbow and knee flips.** A bend axis from `cross(hip→heel, hip→knee)` is unstable when the limb is nearly
  straight. Use a stable pole (`rp` / `lp` in `swings.js`, or the joint's forward axis), and keep a few
  degrees of bend.
- **[hard] Clamp the reach.** Keep it to `[ε, L1 + L2 − ε]`, and clamp every `acos` input to [−1, 1]. NaN
  freezes the frame (CLAUDE.md).
- **Hands on the weapon.** Solve the sword hand, then put the free hand on a socket on the grip (`two`,
  `offAt`). When it's out of reach, move the weapon or the chest, never stretch the arm.

---

## 8. How to judge a move

- **At the game camera first, at full speed, in a loop.** Loops expose broken arcs and pops (Cooper). Then
  check it from all four sides and close up. A pose that reads from one side only fails the free camera.
- **Measure (ours, hero-motion review):**
  - Arm snaps: the largest per-frame joint change.
  - Hand speed through the cut.
  - Cadence between hits.
  - A pop audit: any frame where a part jumps.
  - A transition audit against `main`.
- **Read the curves.** One clear ease out, one ease in, a small deliberate overshoot, a flat settle. Similar
  moves get similar curves.
- **Fill test every key pose** at the game camera.
- **Tools:**
  - `__tick(dt, frames)` steps the sim.
  - The Lab (`?lab` / F1): any boss beat, time scale, god mode, hitbox overlay, the `atk` slider.
  - Headless-Edge films of scripted takes for the owner.
- **Logic changes need `npm test` green.** The duel / lord / asc suites cover the duelist engine. New pose
  data can shift the seeded sims.

### The owner's checklist (ours)

The kinds are those of "How to read the rules here". An [owner] line is their pick as it stands today, for
the thing named; check `main` and the latest ADRs before you lean on one.

- [ ] Every joint changes through the move; nothing starts and stops together.
- [ ] **[owner: the hero]** The free hand answers the blade: it doesn't flail, go rigid, or park on the hip.
- [ ] **[owner: the hero]** No twirls or flourishes the owner didn't ask for.
- [ ] Cuts are diagonals at the game camera, not upright bars.
- [ ] **[owner: the hero's light chain]** The pace sits between 0.25 s (too fast) and 0.42 s (too slow) per
      light hit, unless the owner moved it.
- [ ] **[owner: the hero's slash; a single perfect parry or dodge]** The hero's cut draws the straight line
      (`?slash=arc` is the old crescent); effects sit at the contact; a single perfect parry or dodge does
      not change the background. The blackout on a black blow is the owner's own request.
- [ ] **[owner, 2026-11-14]** Defensive play is never punished by the animation (a guard that drops, a
      dodge that can't be cancelled).
- [ ] **[hard]** A boss's tell reads at the game camera inside COMBAT.md's windows; one cue, one meaning;
      the blow lands where it is drawn.
- [ ] **[hard]** Nothing per frame throws, allocates heavily or makes a NaN.
- [ ] Shown on film at the game camera, one narrow change, 2–3 options for a taste call; the default is
      what the owner tried and approved.
- [ ] If a rule in this guide stopped you from fixing something, the report says which rule, and a film of
      the fix as an option is attached.
- [ ] If the owner turned something down, the report says why it failed, and this guide was updated where
      a pick changed.

---

## Sources

Animation fundamentals

- Jonathan Cooper, "The 12 principles of animation in video games" (Game Anim, ch. 3) —
  https://www.gamedeveloper.com/production/the-12-principles-of-animation-in-video-games
- Cooper, *Game Anim: Video Game Animation Explained*, 2nd ed. —
  https://www.routledge.com/Game-Anim-Video-Game-Animation-Explained/Cooper/p/book/9780367707651
- Notes on Cooper's five fundamentals (settles, overlap limits, cancel tails) —
  https://yufeizheng.myblog.arts.ac.uk/2021/10/24/thesis-research-week-3-the-five-fundamentals-of-game-animation/
- Mariel Cartwright, "Fluid and Powerful Animation within Frame Restrictions", GDC 2014 —
  https://gdcvault.com/play/1020575/Animation-Bootcamp-Fluid-and-Powerful; summary:
  https://80.lv/articles/tips-on-making-fluid-and-powerful-animations
- AnimSchool on breakdowns — https://blog.animschool.edu/?p=772
- Successive breaking of joints (Babbitt / Williams) —
  https://animationapprentice.blogspot.com/2019/04/what-is-successive-breaking-of-joints.html
- Twinning — https://www.animatorisland.com/defining-the-art-twinning/ and
  https://www.tutkit.com/en/text-tutorials/28479-avoid-twinning-bring-animations-to-life-with-offset
- Posing (line of action, balance) — https://courses.cs.washington.edu/courses/cse459/10wi/reading/posing.pdf
- Dyabin, separation and compensation in strikes —
  https://80.lv/articles/separation-compensation-principle-in-strikes-animation
- Animating a tiny character with a two-handed weapon (Moss 2) —
  https://80.lv/articles/breakdown-animating-tiny-character-with-massive-two-handed-weapon
- Delannoy, common mistakes in game animation —
  https://www.gamedeveloper.com/programming/common-mistakes-in-game-animation

Small size, high camera, readability

- Dead Cells, a 3D pipeline for 2D animation —
  https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-
- Slynyrd Pixelblog 56, top-down attacks — https://www.slynyrd.com/blog/2025/5/23/pixelblog-56-top-down-character-attack-animation
- Slynyrd Pixelblog 55, top-down animation — https://slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation
- Slynyrd Pixelblog 9, melee attacks — https://www.slynyrd.com/blog/2018/9/8/pixelblog-9-melee-attacks
- Riot, animating Xayah — https://wiki.leagueoflegends.com/en-us/Xayah/Development
- Riot, Clarity in League — https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/
- Valve, Dota 2 character art guide — https://help.steampowered.com/faqs/view/0688-7692-4D5A-1935
- Readability in ARPGs — https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs
- Guilty Gear Xrd, GDC 2015 (keyframe-only limited 3D) — https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The
  and https://game.watch.impress.co.jp/docs/news/20150307_691725.html
- Avery Adams, weapon attack tips (blade flat to camera) —
  https://80.lv/articles/tips-on-weapon-attack-animation-from-god-of-war-animator
- Combat attack trails — https://edgelesscorner.blogspot.com/2019/04/vfx-of-combat-attack-trails.html

Combat feel

- Anatomy of an enemy attack in Dark Souls 3 —
  https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3
- GD Keys, anatomy of an attack — https://gdkeys.com/keys-to-combat-design-1-anatomy-of-an-attack/
- Eric Williams, Combat Canceled (God of War) —
  https://www.gamedeveloper.com/game-platforms/combat-canceled-i-god-of-war-i-action-game-design
- Eric Williams, attack animations part 2 — https://pushing-buttons.blogspot.com/2009/02/attack-animations-part-2.html
- Ubisoft, For Honor attack timings —
  https://www.ubisoft.com/en-us/game/for-honor/news-updates/9OPowoU28h2YRO8zSvw5z/testing-grounds-how-attacks-are-changing
- Claypool, reaction time — https://web.cs.wpi.edu/~claypool/papers/reaction-time/paper.pdf
- Hit feel (SFV hit-stop, DMC, GoW, Bayonetta) — https://threadreaderapp.com/thread/1385104062157254660.html
- Critpoints on hit-stop — https://critpoints.net/2017/05/17/hitstophitfreezehitlaghitpausehitshit/
- Sakurai on hit-stop — https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/ and
  https://nintendowire.com/news/2022/12/12/this-week-in-sakurai-12-5-12-11-fine-tuning-hit-stop-and-cheating-the-system/
- SSBWiki, hitlag and buffer — https://www.ssbwiki.com/Hitlag, https://www.ssbwiki.com/Buffer
- The role of animations in hit effects — https://gamedeveloper.com/programming/the-role-of-animations-in-hit-effects
- Squirrel Eiserloh, Juicing Your Cameras With Math, GDC 2016 —
  https://gdcvault.com/play/1023146/Math-for-Game-Programmers-Juicing
- Jan Willem Nijman, The Art of Screenshake —
  https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games
- Simon Hagdahl, tactile response — https://sites.google.com/view/realtime-animation-tips/tutorials/animation-tactile-response
- Itsuno on DMC5 — https://kotaku.com/devil-may-cry-5s-director-tells-us-how-they-made-combat-1833642299
- Creating fluid combat animations for God of War —
  https://gamedeveloper.com/production/creating-fluid-combat-animations-for-the-new-i-god-of-war-i-
- The art of the fakeout (fair delayed attacks) — https://www.wayline.io/blog/the-art-of-the-fakeout-combat-design
- David Bordwell, a glance at blows (pause / burst / pause) — https://www.davidbordwell.net/blog/?p=3208

Swordsmanship

- George Silver, Paradoxes of Defence (true times) — https://www.aemma.org/onlineResources/silver/silver2_body.htm
- Ki-ken-tai-ichi — https://www.kendo-guide.com/terminology_ki_ken_tai_icchi.html and
  https://www.kendo-guide.com/ki-ken-tai.html
- The men cut (ground force, footfall, follow-through) — https://ejmas.com/tin/2007tin/tinart_riddle_0712.html
- Body-led cutting, edge alignment — https://ittendojo.org/dbfiles/download/swordandspirit/pdf/32

Code-driven animation

- David Rosen, An Indie Approach to Procedural Animation, GDC 2014 —
  https://www.gdcvault.com/play/1020583/Animation-Bootcamp-An-Indie-Approach and
  https://www.youtube.com/watch?v=LNidsMesxSE
- Daniel Holden, Spring-Roll-Call — https://theorangeduck.com/page/spring-roll-call
- Holden, code vs data driven displacement — https://www.theorangeduck.com/page/code-vs-data-driven-displacement
- Holden, fitting code driven displacement — https://theorangeduck.com/page/fitting-code-driven-displacement
- Holden, simple two-joint IK — https://theorangeduck.com/page/simple-two-joint
- t3ssel8r, second-order dynamics — https://www.youtube.com/watch?v=KPoeNZZ6H4s; reimplementation:
  https://gist.github.com/Andicraft/ab605dda924a0321e755abf8f573ebd7
- Little Polygon, locomotion part 1 — https://blog.littlepolygon.com/posts/loco1/
- Vulkan tutorial, physics-driven lean —
  https://docs.vulkan.org/tutorial/latest/Advanced_glTF/Procedural_Animation_IK/06_physics_driven_lean.html
- Walk-run transition — https://en.wikipedia.org/wiki/Transition_from_walking_to_running
- Ubisoft IK Rig — https://80.lv/articles/how-ubisoft-revolutionises-animation-in-games
- David Bollo, Inertialization, GDC 2018 —
  https://gdcvault.com/play/1025165/Inertialization-High-Performance-Animation-Transitions
- Epic, transition rules — https://dev.epicgames.com/documentation/en-us/unreal-engine/transition-rules-in-unreal-engine
- Centripetal Catmull-Rom (Yuksel et al.) — https://people.engr.tamu.edu/schaefer/research/cr_cad.pdf
- Slerp — https://en.wikipedia.org/wiki/Slerp
- Ken Perlin, Real Time Responsive Animation with Personality (1995) — https://mrl.cs.nyu.edu/projects/improv/

Some talks (GDC Vault) are members-only, and their points here come from published write-ups. Rosen's
13-key figure is secondhand. Sekiro's deflect windows are community figures that conflict, so none are
used here.
