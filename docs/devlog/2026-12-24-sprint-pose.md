## 2026-12-24 — Restore the Tripo sprint (codex/gcd-run-cycle, ADR-sprint-pose)

The running-light approach introduced in #366 replaced the hero's stride on
screen even without an attack input. The original animation still runs in the
simulation. The owner approved restoring that stride as the default, smoothing
the pivot from a backstep and starting attacks from the last drawn step.
Use `?sprintPose=attack` to compare the previous approach.

**Files:** `src/entities/player/motion/{clock,pose,performance,gait,index}.js`,
`tests/integration/sprintPose.mjs`, `tests/run.mjs`, `tests/changed.mjs`, `HANDOVER.md`.

**Tested by:** `node tests/integration/sprintPose.mjs .` covers eight directions in
exploration and both combat camera modes, both backstep pivots, repeated draws,
sprint release, stopping, roll and running light and heavy attacks.
`node tests/integration/wildForks.mjs .` checks Quick combat and presentation cleanup.
