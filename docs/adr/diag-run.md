## ADR-diag-run — The Tripo hero's diagonal run turns his stride onto the way he goes (2026-12-07)

- **Context:** the owner, 2026-12-07: "when you hold forward and left or forward and right at the same time and you run
  diagonally, gcd looks like he's running straight and the run animation looks awkward. Let's fix that to make that
  running motion look natural." (A walk key had been built for "he is always running" and was turned down: "I don't want
  to press a walk key"; this is what was meant.) Measured with the move sheet (`runDiag`: W+A, the cursor held 10 m up
  the screen) and headless: outside a sprint he faces the cursor (`player.js` `_tickLoco`, the aim), here up the screen
  (yaw 180°), and travels at -135°, 45° off it. The Tripo model's run clip (`tripoClip.js` `TripoClip`) runs forward
  only and plays at full weight up to ~50° off his facing (`FWD`), so his hips swing ±20° round his facing while his body
  slides 45° to the side: the planted foot slides 5.4 cm a frame (3.3 m/s at a 4.6 m/s run; running straight: 1.5, the
  clip's own). The walk (the stick half tilted) the same, 2.2 cm a frame (straight: 0.4). The sprint faces the way he
  goes already. The procedural run of the other looks turns its stride with the move (`anim.js` `loco`, `strafeYaw`).
- **Decision:** `?diagRun=a|b` (`tripoPose.js` `DIAG_RUN`, `tripoClip.js` `TripoClip._diag`), **`b` by default, the
  owner's pick 2026-12-07** on a decision page over `a` and today's (`?diagRun=0` the run before). The clip's pose is turned after it is sampled: θ, the way he moves against his heading (eased,
  up to 1.3 rad, weighted by the clip's weight), turns the hips and the legs on them so the stride runs along the ground
  he covers; then the body by `body` of it, the chest back toward the aim by `chest`, the head by `head` (in the fight
  stance, locked on, the chest and head keep the aim whatever the option). The gameplay yaw, the aim, the attacks' facing
  are untouched: it is drawn only.
  - `a` the hips lead: legs and hips on his line, the chest 60 % and the head 90 % still toward the cursor.
  - `b` he turns to run where he goes: the whole figure along θ, the head 40 % back toward the cursor; as he stops the
    body eases back to the cursor with the clip's fade (~8 frames, at most 11° a frame).
  Measured: on the diagonal the planted foot slides 1.5 cm a frame (the straight run's own), the walk 0.4; running
  straight, sprinting and backing off are unchanged (the clip is not shown backing off, `?tripoBack`).
- **Consequences:** a turn of the hips against the chest twists the cloak, which is skinned from the hips to the chest
  (the owner turned down a charge for "bending or twisting as the cloak looks really bad"): `a` twists the trunk up to
  ~27° on a 45° diagonal, `b` does not (the whole figure turns). Only the Tripo hero reads it; costume 11 and the
  headless suites keep their run. The move sheet gained `runDiag`, `walkDiag`, `sprintDiag` (`scripts/moves/moves.js`). Held by `tripohands`
  (ADR-tripo-hands-test): the diagonal's planted foot ≤ 4 cm a frame (b 2.5, off 5.7; the test's own sampling).
