## 2026-12-13 — Restore the hand after a finisher reset (codex/astra63-reset, ADR-astra-reset)

Resetting during the toss could leave a prop in the air on the next parry. Resetting after the catch could preserve the reversed grip. The animator now discards the stale commands before it computes the next pose. The complete finisher keeps its original grip changes.

The change lives in `src/entities/player/anim.js`. The `gripreset` task in `tests/run.mjs` runs `tests/integration/reverseGripReset.mjs` against the original Training controller, including a paused reset, a reset after the catch, a new parry, an ordinary finish and a subsequent guarded attack.
