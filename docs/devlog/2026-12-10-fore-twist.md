## 2026-12-10 — The Tripo hero's forearm turns continuously, behind a switch (player/arm-solver, ADR-fore-twist)

**Why.** The owner's plan, step 2: fix the sword arm once, in shared code, measured on the game's hero (step 1, PR 347).

**Found (probe over the stand, guard, heavy, light combo, run, roll; every frame).** `TripoGrip`'s two arm solves take
the forearm's turn the short way round and cap it at 92°. In the combo it is at the cap 107 of 192 frames and changes side
where the hand asks for half a turn: +92° → -92° → +92° in three frames of hit 1, the elbow 17 and 27 cm a frame. Two
claims of the earlier diagnosis were wrong (the forearm does turn; the arm does open to 3° off straight; the chest
offset is the waist seam's).

**Changed.** `?foreTwist=a` (`TRIPO_FORE_TWIST` in `player/tripoClip.js`, `TripoGrip._twist`): the turn kept on the side
it was, changing side only when the other leaves the hand 0.8 rad less to bend, at most 25 rad/s. Default off.

**Measured (switch on vs off).** Turns over 30° a frame 33 → 1 in the combo, 4 → 0 in the roll and the release; the roll's
largest one-frame move 3019 → 887; hit 1 `popIn` 1730 → 1449; run-cut `popMax` 1472 → 1018. Costs: the glove's cuff
off the sleeve 9.1 → 11.4 cm at worst in the combo (13.6 in the release), `shoved` `popMax` 134 → 177. Films: the roll and
hit 1, off | on, game camera + head-to-feet, real speed and 0.4x: no difference a viewer sees (the sword moves the same;
only the sleeve turns under it). Two blind watchers (animate-move) read the same move from both films, with the same faults,
both outside this change: hit 1's return to guard moves as one piece (~0.37 s) and its level blade at 0.40 s reads as a second
thrust. `tripohands --q=foreTwist=a`: 57 ok, 1 FAIL: the heavy's cleave, the glove off the wrist 13.6 cm (limit 12).

**Files:** `src/entities/player/tripoClip.js`, `docs/adr/fore-twist.md`, `docs/ANIMATION.md` (Diagnoses on file).
**Tested by:** `node tests/integration/moveChecks.mjs . hero --query foreTwist=a` against without; `tripohands` (default
off: unchanged).

**Next.** The owner picks on film. Then the root under it: in hit 4 the hand asks for half a turn no forearm can make
(the pose's blade flat against an elbow that must hang); and hit 4's first two frames fold the elbow 35 cm a frame from
the clip's own keys (`join3to4`).
