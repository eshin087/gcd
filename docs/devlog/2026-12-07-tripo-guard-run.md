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
  given a side; it snaps when the hand closes on the grip). Left forearm's end 2.4 cm from it. Behind `?tripoOffFist=1`, OFF by default: the parent session asked the owner whether
  this is the fist they meant (no screenshot of their moment), and filmed close in the guard and the charge for the page.
- **Charge:** costume 11's charge is the same `chargePose`; filmed beside the Tripo's, what reads better there is its long
  coat over the wide stance and a cloak that hangs straight, while the Tripo cloak (skinned hips → chest) wrings with
  the 31° turn between hips and chest. `chargePose` now takes every part from `TRIPO_CHARGE` (each optional):
  `c` costume 11's charge with the turn carried by the hips (wring 19°), no updraft, the arm solver off (the probe: the
  sword elbow 44 cm out at his side, today 3 cm, i.e. in his chest's middle); `d` a high guard (probe at 1.2 s: hips
  0.80 m, today 0.70; knees 48° / 65° over their own toes; toes R -46°, L 6°; elbows ~115°; grip at 1.36 m, beside the
  cheek; blade az -112° el 68°; lean 2°).

**Files (round 2):** `gear/tripo.js` (TRIPO_CORE, the trousers' lining, TRIPO_OFF_FIST, ModelFist's side),
`tripoPose.js` (defaults, TRIPO_CHARGE c / d), `anim.js` (chargePose reads every TRIPO_CHARGE field), `HANDOVER.md`.
