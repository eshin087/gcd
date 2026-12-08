## ADR-tripo-hands-test — The Tripo hero's hand fixes held by a test (2026-12-07)

**Context.** Over PR 318, PR 320 and PR 328 (ADR-tripo-hero, ADR-tripo-guard-run) the owner found a run of hand and arm
bugs on the Tripo hero: the hand detached from the forearm, a second fist on the grip, the free hand torn and then open,
the glove clipping open round the grip, the guard's hand bent off its wrist, the charge's arm inside his chest. Each fix
sits behind a switch that is on by default. No test saw any of them: the headless suites have no `location`, so they
build the Wanderer and every `?tripo...` fix is off. Any later change (an animation pass, a new pose, another session's
refactor) could bring a bug back unseen. The owner, 2026-12-07: "how can we make sure all the hand bugs we fixed doesn't
happen in future and existing chat sessions?"

**Decision.** A suite, `tests/integration/tripohands.mjs` (`npm test` task `tripohands`, about 6 s):
- It sets a `location` before any module loads, so the hero is the page's own: the Tripo look, the knight sword, every fix
  on. It builds through the move checks' harness (`moveHarness.mjs`).
- It drives the moves where the bugs showed: the stand, the guard, the heavy's charge-up, held charge and release, the
  light combo, the run and the roll. Each number is the worst over the move.
- It checks one number per bug. Each limit sits between today's number and the number with that fix turned off. Every
  switch was run off once (`--q=<switch>=0`), and every one makes its check FAIL:

| Fix (switch) | Check | Today | Fix off |
|---|---|---|---|
| `tripoHand` (`tripoFreeHand`, `tripoOffFist`: removed by ADR-tripo-no-stock-hands, the stock hand is no longer built) | two glove meshes drawn in every move | 2 | 1 |
| `tripoRest`, `gripRoll` | the sword glove's angle to its forearm, standing / running / rolling | 19° / 20° / 43° | up to 90° / 48° / 146° |
| `tripoGuardHand` | the same in the guard | 37° | 105° |
| `tripoArm` (and `gripRoll`) | the same in the held charge | 45° | 86° (120°) |
| `tripoElbow` | the forearm's line from the cuff in the light combo | 20.1 cm | 24.5 cm |
| `tripoChargeArm` | the sword elbow right of his chest's middle, charge-up / held | 22 / 26 cm | 0 / -10 cm |
| `tripoGloveShut` | the sword glove's widest open arc round the grip | 10° | 110° |
| `tripoGripPair` | the two gloves on the grip apart (guard, charge, release, combo) | 0.5 cm | -2 to -6.6 cm (overlap) |
| `tripoFreeFist` | the free glove's hollow across the grip's line | 0.7 cm | 2.8 cm |
| `guardCharge` (ADR-guard-charge) | out of the guard into the heavy: the sword's roll a frame / the sword hand a frame on his root, held / tapped | 14.7° / 1.1, 13 cm | 45.5° / 19.5, 19.7 cm |
| `diagRun` (ADR-diag-run) | W+A, the cursor ahead: the planted foot's slide a frame (the straight run 2.0) | 2.5 cm | 5.7 cm |
| `runSwing` (ADR-run-swing) | running straight: the blade's turn left and right a stride / the sword elbow's bend a stride | 7.3° / 84° | 17.8° / 39° (`a`: 6.2° / 35°) |

- `gear/tripo.js` exports `gloveGap` and `freeGloveFist` (the free glove made as a fist in sword space, split out of
  `freeGloveGeometry`) so the test measures what the build makes.

**Consequences.**
- Every PR runs it in CI on a branch brought up to date with `main`, so a change from any session, started before or
  after this one, cannot merge while it brings one of these bugs back. Every change under `src/entities/player/` already
  runs every task (`tests/changed.mjs`).
- A FAIL names the bug, the owner's words for it and its switch.
- When a change MEANS to move a number (the owner picked a new pose; a new model), run the switch off again, put the limit
  between the two numbers and say so in the PR. Widening a limit to pass is what this test exists to stop.
- It holds the fixes as built for `gcd.glb`. A new Tripo model (`?tripoModel=`) turns those fixes off, so it is not
  checked. Bringing one in means tuning its hands and adding its own run of these checks.
- Hidden share (how much of the arm the coat hides) needs a render, so it is not checked. The elbow's place stands in
  for it.
