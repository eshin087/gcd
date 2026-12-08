## 2026-12-07 — The Tripo hero's guard, charge and run sword: options behind switches (claude/tripo-guard-run-95b728, ADR-tripo-guard-run)

The owner found the guard and the heavy charge awkward on the Tripo hero (cloak, legs, arms, the bend, the feet) and
the sword in the run bad. Measured each on the real rig headless (a scratch probe through `moveHarness.mjs` with a
`location` set first, so the Tripo switches read as in the browser) and filmed them (`sheet.mjs`, with the `hands` and
`close` angles ported from `player/tripo-sword` 982baeb9).

- Guard: the chest bowed 24° over a 9 cm crouch (the lean was set for the old 26 cm crouch; ADR-guard-sink changed only
  the crouch), so he folded at the waist and the cloak swung out behind; the Tripo arm solver winged the sword elbow;
  the hands rose 29 cm in two frames. `?tripoGuard=a|b` (b also gives him a fighting base; it bends `?guardFeet=a`).
- Charge: a 21 cm squat on the stand's feet in the gather, then both toes out and the knees over them, a ~52° coil and
  the cloak lifted by the updraft, and the arm solver pulling the sword elbow to his chest. `?tripoCharge=a|b`.
- Run: the clip swings the sword arm freely on the model's fixed wrist, the blade 70° down to 62° up each stride.
  `?tripoRunSword=a` (b, the game's arm, measured worse: the blade 1.1 m out at his side).

Also: the right elbow's 13 cm jump ~0.05 s into the guard was the 0.08 s cross-fade plus the solver, not a separate bug;
`a` halves the guard's entry jolts (elbow 10.3 → 5.2, free wrist 14 → 8.9 cm/frame²).

**Files:** `src/entities/player/tripoPose.js` (new: the switches and numbers), `refStance.js` (refGuard), `anim.js`
(blockPose feet, chargePose, the gather in swingPose, the updraft), `player.js` (_startBlock blend), `tripoClip.js`
(the solver eased off in the guard / charge, the run sword's swing and carry, the rest hand's wrist), `docs/adr/
tripo-guard-run.md`, `docs/tripo-hero-tweaks.md`. (Filmed with the `hands` / `close` angles of PR 327, not in this
branch.)
**Tested by:** the films and the probe's numbers (in the ADR); the headless suites never read the switches (no
`location`, the Wanderer), so `npm test -- --changed` covers that nothing else moved.

Next: the owner picks on the decision page; the picked option becomes the Tripo look's default in `tripoPose.js` and
its line goes in `HANDOVER.md`. Open: the cloak still follows the chest's turn in the charge's coil (`b` halves it).
Blind watchers (move-watcher, folders only): guard `a` read as a guard held upright with no red jolt bars (today's
had them at 0.13 s), but both still read the raise as a ~0.1 s snap with no sink (the block must come up fast; the
0.14 s blend is the most it takes). Charge `a` read as a charged lunge-cut with a clear 0.6 s held warning; run `a` as
a run with the blade carried low at his right hip, never swung, as meant. The sheet's side run (`run`, screen-left)
shows no difference between today and `a` (the blade forward and level in both; why the clip's arm does not show there was not traced), so the run is filmed up the screen (`runFwd`), where the owner sees it most.

### Round 2: the owner's picks, the holes, the second fist, new charges
The owner picked guard **b** and run sword **a** (now the Tripo look's defaults, `=0` before; HANDOVER line) and turned
down both charges. Their notes, and what was found:
- **Holes at the waist and knees** (guard, charge): on a green backdrop, the background showed through his waist from the
  side as soon as his hands went up: the model's coat has no cloth at his sides between 0.92 and 1.10 m (standing, the
  arms hang over it). Re-weighting the waist cloth to the body changed nothing (missing cloth, not a weight). The
  trousers had no inside, so bent knees were see-through. Fix: `TRIPO_CORE`, an elliptic tube inside the coat in the
  cloak's own skin (pelvis → spine → chest by height), and the trousers' lining (`?tripoSeal=0` before). Checked on
  green from six sides in the guard, the charge, the heavy release, light cuts 1-2 and the backstep: no gaps left.
- **"Another close fist" on the sword hand:** the game's stock left fist on the grip (hands.js) beside the segmented
  model's glove; the left forearm reaches it (4 cm), the hand is not his. The gcd2 session's notes (shared notes
  folder, ADR-tripo-model-fist) fixed the same fault for open-handed models with the segmented glove turned to the
  forearm. Fix: that glove mirrored into a left one, 9.8 cm down the grip, turned to the left forearm (`ModelFist`, now
  given a side; it snaps when the hand closes on the grip). Left forearm's end 2.4 cm from it. On by default after the owner confirmed on the second page that the stock fist was the one
  they meant (`?tripoOffFist=0` before).
- **Charge:** costume 11's charge is the same `chargePose`; filmed beside the Tripo's, what reads better there is its long
  coat over the wide stance and a cloak that hangs straight, while the Tripo cloak (skinned hips → chest) wrings with
  the 31° turn between hips and chest. `chargePose` now takes every part from `TRIPO_CHARGE` (each optional):
  `c` costume 11's charge with the turn carried by the hips (wring 19°), no updraft, the arm solver off (the probe: the
  sword elbow 44 cm out at his side, today 3 cm, i.e. in his chest's middle); `d` a high guard (probe at 1.2 s: hips
  0.80 m, today 0.70; knees 48° / 65° over their own toes; toes R -46°, L 6°; elbows ~115°; grip at 1.36 m, beside the
  cheek; blade az -112° el 68°; lean 2°).

**Files (round 2):** `gear/tripo.js` (TRIPO_CORE, the trousers' lining, TRIPO_OFF_FIST, ModelFist's side),
`tripoPose.js` (defaults, TRIPO_CHARGE c / d), `anim.js` (chargePose reads every TRIPO_CHARGE field), `HANDOVER.md`.

### Round 3: a planted charge, and the model audited
The owner's second page: neither charge ("i dont like the feet also changing position as the charge happens. the feet
need to be in the final charge pose from the beginning ... i dont want the character to be doing any bending or
twisting as the cloak looks really bad. its mainly the back and gcd facing the camera poses and angles"), the seal
"still off" ("so many holes and random stuff clipping and floating ... show me a close camera of the model close up
showing its full figure"), and yes to the glove (now on by default, `?tripoOffFist=0` the stock fist).
- **The charge, measured** (the probe, now with the hips' and chest's yaw): within 0.1 s of the press the chest wrings
  69° right over hips at 30° and the knees fold to 86° (the held press is Piercing Gale's gather), then 0.4 s in both
  feet step out 33 cm: the charge sets the game's `stance` spots, a wider base than where the Tripo idle clip stands him,
  and the settle step walks them there. His stand is square (hips -3°, chest -1°).
- **`?tripoCharge=e|f`**: `feet: 'keep'` holds the feet at `A.entry` (where the charge began, as the guard does), no turn,
  upright, 5 cm down; the gather keeps 0.25 of its squat and none of its twist (`wind`, applied from the press's first
  frame: eased in, the chest still wrung 16° for 0.1 s). `e` overhead, `f` high at the right temple. Probe: the ankles move
  0 cm from the press to the release, hips and chest 0°, knees 35-48°. The first `e` held the grip 20 cm ahead of the
  shoulders: from the front and the back the hood hid the hands and the blade seemed to grow out of his head (sheet
  sides), so the grip went to 32 cm ahead and the blade back AND out to his right (straight back, it points at the game
  camera, 58° down, whenever he faces away). Release jolt (wrists): `e` ~44, `f` 32, today 13-35 cm/frame² (`e`'s hands
  come down from overhead to the cleave's coil at his right).
- **The audit:** a scratch rig in the browser pane (the world hidden, a green backdrop, `__tick` frozen) and a hole
  finder (a flood fill from the border; enclosed backdrop = a hole). Seal round 3 (`gear/tripo.js`): the core on up into
  the chest and down to the crotch, a plug filling the hood's lower inside (a neck-wide one did nothing), the hood lined,
  balls in the hip, knee, ankle, shoulder and elbow and a tube down the shin (`TRIPO_JOINT_FILL`). Holes over seven poses x 36 sides: 1124 (883k px) with no seal → 563 (333k px); the largest left are between an arm and
  the body or hood and between the legs in the release's lunge (open by design). The finder is pure numpy / scipy now
  (the per-pixel Python fill took over 10 minutes for 504 frames; 50 s).
  For the owner: a turntable film, seven poses, before / after, the player's camera beside it.

**Files (round 3):** `tripoPose.js` (TRIPO_CHARGE e / f, PLANTED), `anim.js` (chargePose `feet: 'keep'`, `from`, bow's
start; the gather's `wind`; tcGather on at once), `gear/tripo.js` (TRIPO_CORE_UP, TRIPO_JOINT_FILL, the hood's lining,
OFF_FIST on), `HANDOVER.md`, `docs/tripo-hero-tweaks.md`.
**Tested by:** the probe and the films (`sheet.mjs --base . --base-query today=1`, angles front, back, close, hands); the
turntable and hole counts; `npm test` hero tasks (the suites wear the Wanderer and read no switch).

### Round 4: his free hand, the glove on every model
The owner, of the build without this PR: "why do we keep having the fist bug? in neutral the hand looks all bugged and
the guard heavy has double fist. i thought this was fixed". The glove on the grip (`?tripoOffFist`) was already on here;
it now covers every Tripo model (it was gated on gcd.glb's sword hand or an open-handed model's).
- **The idle, measured:** a close camera on each hand from eight sides (near plane 3 cm; the page must be resumed with
  `flow.pause(false)`, it pauses when the pane hides), the hands also alone, and 30 s of idle sampled. The sword hand is
  fine: its glove within 0-3° of the forearm, its curl 1.94 cm round a 1.7 cm grip. The free hand was gcd.glb's torn
  left glove: 316 triangles, 7 loose shards at the cuff (10 triangles, ~6 cm each), 6 % sliver triangles at the torn
  fingertips (the sword glove 1 %), and the stock bare hand for the sword fingers. Its wrist bends 16-21° and turns 36-37°
  in the idle, but nothing of it leaves the cuff (cuff radius by sector).
- **`?tripoFreeHand`** (on): the open hand and the sword fingers are the segmented glove mirrored, laid on the left
  wrist as the right glove lies on the right forearm at rest, its wrist 1.5 cm under the wrist joint: 15.2 cm shows
  below the cuff (the sword hand 15.7), 2 of 105 cuff-band vertices stand out by at most 1.5 cm. A runtime geometry swap
  shows nothing (the hero is drawn from a batch built at load): change the code and reload.
- **Found, not changed:** two-handed, the left glove overlaps the sword hand's by 2.5 cm and runs 5.5 cm past the
  pommel, 11.3 cm of grip bare above the sword hand (the anim reaches the left wrist 8 cm under the sword joint; the
  sword hand's place sets the reach). The dark blocks behind the left hand in close shots are the coat's strip ends.

**Files (round 4):** `gear/tripo.js` (TRIPO_FREE_GLOVE, freeGloveGeometry, mirrorX; OFF_FIST on every model;
tripoSegHand returns its turn), `HANDOVER.md`, `docs/tripo-hero-tweaks.md`, the ADR.
**Tested by:** the hand probes above; `sheet.mjs --base . --base-query tripoFreeHand=0&tripoOffFist=0` (idle, guard,
charge; angles hands, close); `npm test` hero tasks.

### Round 5: the charge's two left hands, the double fist, a closed free hand
The owner on round 4: standing "its better but make it a closed fist"; the guard "Still a double fist"; the charge "the
right hand clips and it looks like theres 2 left hands holding the sword"; "fix the bugginess of the charge attack first".
- **Measured** (browser pane, an isolated render of the hands, the gloves in sword space frame by frame): the sword glove
  is a C round the grip (a 135° gap, 4 to 1 cm under the hand's centre) and the charge's front and hands cameras look into
  it; the left arm's IK aimed the forearm's END onto the grip's axis, so gcd.glb's cuff sat on the grip as a second fist;
  the two gloves overlapped 2 cm; the gather is past the arm's reach for 4 frames (6-8 cm short), so the fist blinked off.
- **`?tripoGloveShut`** (on): the glove's ring near the grip spun shut round it (gap 135° → 0°), both grip gloves.
- **`?tripoGripPair`** (on): the left glove 2.5 cm lower (the gloves 1.8 cm apart), the IK aimed at that glove's wrist
  (`offHand.gripReach`, solved exactly so the sword's roll after the IK changes nothing), the glove turned to its forearm
  and following the IK's shortfall (`offHand.gripMiss`, up to 10 cm), its fist kept to 9-10 cm (`offHand.snap`). The
  charge: no blink, the forearm's end on its glove within 0-0.5 cm in the hold. Left: the release's first 3 frames (the
  sword rolls a full turn in 0.2 s; the forearm parts from its glove by 5-11 cm).
- **`?tripoFreeFist`** (on): the free hand is the glove shut and its hollow pressed in: a closed fist.
- The sword hand is not moved: its place on the grip sets the blade's reach (the round-4 question, still open).

**Files (round 5):** `gear/tripo.js` (TRIPO_GLOVE_SHUT, TRIPO_GRIP_PAIR, TRIPO_FREE_FIST, OffGlove, shutGlove, pressFist),
`anim.js` (the two-hand target reads `offHand.gripAt / gripReach / snap`, writes `gripMiss`), `docs/ARCHITECTURE.md` and
`gear/README.md` (the offHand contract), `tests/integration/integ.mjs` (`tripo` compares the free hand's pieces, not its data), `HANDOVER.md`, `docs/tripo-hero-tweaks.md`, the ADR.
**Tested by:** the in-page probes above; `sheet.mjs --base . --base-query tripoGloveShut=0&tripoFreeFist=0&tripoGripPair=0`
(idle, guard, charge; angles hands, close); `npm test` hero tasks.

### Round 6: why the model is messy, the copies left out
The owner, direct: "lets focus on fixing the bug on the guard pose and the clipping and clean up of the model. theres
still a lot of clipping, holes, and random floating pieces around the model. why is the model so messy? did something
cause this?", then "the mess of the model is apparent everywhere regardless of the pose".
- **Measured.** gcd.glb is an AI mesh in about 1,300 loose pieces (538 islands, 435 under 20 triangles, 218 m of open
  edges; costume 11: 222, 17, 154 m). Our fixed cut (PR 318) then drew every face near a bend on both joints and every
  face along the skirt seams and the hip line on both sides, 6 mm inside: 884 copied triangles. In rest space that is 448
  loose pieces, 385 small (the raw cut: 126 and 65). At rest the copies hide; in a bend they poke out as shards, each
  outlined by the art pass.
- **`?tripoClean`** (on): the cutter marks each triangle's kind of copy (`c`: 1 a limb bend, 2 the hip / shoulder hold, 3
  the skirt seams and hip line; `tripo_hero.py` `put()`), `tripoParts.js` regenerated with the same geometry plus `c`,
  and `gear/tripo.js` `tripoPart` leaves them out of the index. `=0` all drawn; `bend,hold,seam` a list of kinds.
- **Results** (posed, every piece in world space welded at 1 mm): loose pieces 359 → 124, small ones 277 → 44 (40 within
  5 mm of the body), in the idle, the guard and the charge alike. Six poses x six sides of a flat render: shard area
  377k → 90k px, holes 213 → 211. Each kind alone left out the left-hip "hole", which is the open space between the
  thigh and the hanging coat tail, there before too (the copies had filled it with shards).
- **Found, not changed:** the bracers are open tubes whose elbow end shows as a ring when the forearm points at the
  camera; the torn hem's teeth and the texture's tone lines are the model's own design.

**Files (round 6):** `scripts/blender/tripo_hero.py` (the copy's kind), `src/entities/player/tripoParts.js`
(regenerated: `c` on 24 parts), `gear/tripo.js` (`TRIPO_COPY`, `TRIPO_CLEAN`, `tripoPart`), `HANDOVER.md`,
`docs/tripo-hero-tweaks.md`, the ADR.
**Tested by:** the in-page scans above (`.moves/iso.js`, `float.js`, `frag.py`: scratch); `sheet.mjs --base .
--base-query tripoClean=0` (idle, guard, charge, run; angles close, front, back); `npm test` hero tasks.

### Round 7: the cape's stripe, the guard's hand, a 360° audit
The owner, direct: "the cape still looks like 2 separate parts and the right hand looks all messed up on the guard. can
you show me better close up static screenshots and clips giving me a full 360 of the character to audit. show it to me
in that weird color that helps detect holes that you were testing as well".
- **The cape.** A black stripe ran down the middle of the cloak's back in the game's picture, none in the flat render.
  Shadows off, the texture's tone clamped: the same; normals: none flipped there. A ray on the stripe hit cloak triangles
  whose letter coordinates ran from +0.42 to -0.42: the cutter wraps the letters round each joint (`atan2 x 0.14`), the two
  ends meeting straight behind it, so every triangle across that line had the grid squeezed 5 - 9x and printed black.
  `?tripoSeam` (on): `seamless()` in `gear/tripo.js` carries those corners on by a full turn (the hood's crown and the
  limbs' backs had the same seam).
- **The right hand in the guard.** Measured held 2 s: the glove's open wrist 91° off its forearm, the forearm going into
  its fingers. `?tripoGuardHand` (on): the sword a half turn round its own line in the guard (TripoGrip, 0.12 s): 32°, the
  fingers round the grip, the blade's line kept (20° up). The first try (the guard's hand at rest) took the sword out of
  the left hand's reach and was dropped.
- **The audit.** Turntables of 72 steps (5°) in both renders: the idle, the guard, the charge (body), the guard's hands at
  0.8 m, the cape from behind; holes painted yellow, the inside of the model orange, loose pieces magenta
  (`.moves/tt.js`, `audit7.js`, `mark-holes.py`: scratch). The game camera's near plane is 1 m: close shots set it to 5 cm
  for the shot. The scratch pose helper ran with the game paused (the hidden pane pauses it) until `__pose` unpaused it.

**Files (round 7):** `gear/tripo.js` (`TRIPO_GUV_R`, `seamless`, `?tripoSeam`), `tripoClip.js` (`GUARD_HAND`,
`GUARD_ROLL_T`, `?tripoGuardHand`), `HANDOVER.md`, `docs/tripo-hero-tweaks.md`, the ADR.
**Tested by:** the in-page measures above; `sheet.mjs --base . --base-query tripoSeam=0&tripoGuardHand=0` (guard: hands,
close, back, right; idle: back, close, right); `npm test` hero tasks.

### Round 8: the clipping on his legs
The owner, on the round-7 audit: "still some random floating pieces on the right of the leg and something floating a bit
far from the chracter. i'm still seeing a lot of clipping, is that fixable?" (kept: the guard hand, "Yes, keep it"; the
hands' turntable, "Looks right").
- **Found** by a flat render by layer (`.moves/r8/slot.js`: the trousers blue, their inside cyan; the coat grey, its
  inside orange): the trousers are open in a zigzag where the AI model fused the coat's teeth onto them, so their inside
  showed in every gap, in the raw model too; and in a bend the thigh passes through the coat, which stays on its cloth
  joints, leaving the tips of sunk teeth beside the leg. The far floating thing is the wisp.
- **`?tripoSleeve`** (on): a lining tube 8 mm inside each thigh and shin, laid on the trouser's own surface found by
  rays from the leg's axis (`legGrid`). Cyan seen: 74.9k → 10.6k px (idle, charge; three sides). The first gap-filling
  read its own filled values; it reads the casts only now.
- **`?tripoPush`** (on): TripoSkin pushes the coat back out of the legs each frame, never nearer the trouser than at rest
  (`.moves/r8/sink.js` counts the places sunk: roll 119 → 5, cut 8 → 0, charge 6 → 0). First cut cost 1.5 ms a frame:
  every corner, every leg, twice; now each place once, only within a leg's reach, the cheap tests first: +0.12 ms.
- **The cloak in two pieces in the lunge** (the owner, on a still of the heavy's release from his right). Frame by frame
  (`.moves/r8/stretch.js`: each cloak triangle's longest edge against its rest length, painted pink / yellow / red at 1.4x /
  2x / 3x): rows of cloth torn open across the shoulder blades and over the front thigh, edges stretched up to 45x, where
  the weights jump between the cape's joints and the skirt's. `?tripoBlend` (on): the weights eased across the cloth at
  build time, 32 passes (8: 103 torn rows' triangles left, 16: 55, 32: 12; today 225). Gotchas: the hidden pane's heavy
  fails every other try (stamina): retry until the state is `heavy`; `__noLean` lays the release's flat render on its
  side: leave the lean on for it.

**Files (round 8):** `gear/tripo.js` (`TRIPO_SLEEVE`, `legGrid`, `sleeveGeometry`, `TRIPO_PUSH`, TripoSkin `_push`,
`TRIPO_BLEND`, `blendWeights`),
`HANDOVER.md`, `docs/tripo-hero-tweaks.md`, the ADR.
**Tested by:** the in-page measures above; `sheet.mjs --base . --base-query tripoSleeve=0&tripoPush=0` (idle, charge,
dodge), and with `&tripoBlend=0` (charge, dodge); `npm test` hero tasks.

### Round 9: the cloak's top in the guard and the charge, and the knight sword
The owner: "during the guard or heavy charge pose, the upper part of the cloak bends a bit and makes the cloak look a bit
weird and makes it kinda look like 2 pieces subtly. lets replace the current sword with the new sword model from 1 - gcd
testing (sword) that i chose" (a third edit to come; the PR waits for the owner's test).
- **Found** by the stretch paint (`.moves/r8/stretch.js`, pink / yellow / red at 1.4x / 2x / 3x): one band across his
  shoulder blades in both poses, worst in the charge. Costume 11's shoulder cape follows 0.8 of each arm's swing, and
  the model's cloak over his shoulders hangs on it while its back hangs on the cloak's sheets.
- **`?tripoCapeArm`** (on, 0.4): the cape's joints follow 0.4 of that (`TRIPO_CAPE_ARM`; the follow objects are new per
  build, so costume 11's own cloak is untouched). Over 2x: guard 79 → 6, charge 84 → 27; torn over 3 cm summed: guard
  0.31 → 0.07 m, charge 1.49 → 0.2 m; idle unchanged. Front and sides (flat by layer): no arm through the cloak. The
  run's frozen pose is not the same moment between two loads, so its numbers do not compare.
- **The knight sword** (PR 331 merged into this branch): `TRIPO_LOADOUT.weapon = 'knight.sword'`; its size is now on when
  the page draws it (`?sword=knight`, or the Tripo look and no other `?sword=`), never with no `location` (the suites).
  `?sword=today` the crystal blade: checked in the page (DIM.drawnTip 1.05 vs 0.93). The grip thinned 5,333 → 1,065
  triangles (`knight_sword.py`, Blender's Decimate, the UVs kept, its tone sampled again; the other parts byte for byte
  as before); close shots of the hands show no difference. `npm run perf --levels ash` (before the thinning):
  199k → 216k triangles, GPU 1.04 → 1.01 ms, script 5.5 → 5.7 ms.

**Round 10** (the owner: "the last issue to fix is during the heavy charge up, the right arm like disappears and clips.
review that and fix it"; the third edit dropped).
- **Found** with a flat render by part (`.moves/r10/arm.js`: the right arm red; the share of it hidden from a side): held,
  the coat hid 83 % of the arm from behind and 64 % from his right. The arm solver puts the elbow where the fist's grip
  asks, and the charge's flat turned the fist so the elbow sat 9 cm past the middle of his chest.
- **`?tripoChargeArm`** (on; `=0` before): the charge's flat on the Tripo rig `TRIPO_CHARGE_FLAT` (-0.9, -0.3, 0.25),
  turned to from today's round the blade over the first 0.25 s (`turnFlat`), and in the charge the solver's elbow pole
  leant out to his side (`CHARGE_ELBOW_OUT`, `tripoClip.js`: without it the elbow bobbed through his chest's middle as
  the grip came forward, 4 cm from it; now 24 cm out at least). Hidden over the charge-up 21-27 % behind / 2-4 % right,
  46 % at worst (today 71-74 / 41-48, 92); held 19-25 / 0-1 (today 88 / 50-59). Blade roll ≤ 17°/frame (today 8). Set
  at once it flicked 23°/frame; later, the long way round or from the wind-up's flat was worse (numbers in the ADR). A first measure said the held
  blade spun 41°/frame: it read the sword's quaternion, which the mirrored scale makes unstable; the drawn matrix moves
  0.1° a frame.
- **Open:** the glove's angle to its forearm and the blade's rise in the held charge depend on the stance he pressed from
  (glove today 12-47°, new 32-48°; rise today 51-66°, new 51-74°): the solver's forearm twist keeps what it found.

**Files (round 10):** `tripoPose.js` (`TRIPO_CHARGE_FLAT`, `tripoChargeFlat`), `anim.js` (`turnFlat`, `CHARGE_FLAT_T`,
`chargePose`), `tripoClip.js` (`CHARGE_ELBOW_OUT`), `HANDOVER.md`, `docs/tripo-hero-tweaks.md`, the ADR.
**Tested by:** the in-page measures above; `sheet.mjs --base . --base-query tripoChargeArm=0 --move charge`; `npm test`
hero tasks.

**Files (round 9):** `gear/tripo.js` (`TRIPO_CAPE_ARM`, `TRIPO_LOADOUT`), `gear/knightSword.js` (when its size is on),
`scripts/blender/knight_sword.py` + `knightSword.js` (the grip), `HANDOVER.md`, `CLAUDE.md` (the sword line),
`docs/tripo-hero-tweaks.md`, `docs/adr/knight-sword.md`, the ADR.
**Tested by:** the in-page measures above; `sheet.mjs --base . --base-query tripoCapeArm=0` (charge, guard); `npm test`
hero tasks.
