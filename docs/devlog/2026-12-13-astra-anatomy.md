## 2026-12-13 — Measure limb motion, grip and support through a replay (codex/astra63-anatomy, ADR-astra-anatomy)

The same visible jump can come from a bend reversal, a fast turn of the body or an authored relocation. The new offline audit compares local and world motion, tracks drawn boot vertices and samples the wrist bridge. The inspection camera can hold exactly the same projection on two submitted poses. The audit includes alternate hero clips, hidden duelist moves, phase variations, the articulated vehicle and the Wyrm rig. A broad run retains enough engine state to exhaust a single Node heap, so the command isolates each actor.

**Files:** `scripts/anatomy/` contains the replay drivers, measurement and report modules, optional inspection camera, tests and usage notes. `tests/run.mjs` and `tests/changed.mjs` register the short anatomy task.

**Tested by:** `node --test scripts/anatomy/check.test.mjs` covers transport, hidden and indexed surfaces, skin weights, temporary draw matrices, intentional breaks, a passive paired capture and four real rigs. It also exercises the separate support camera, which follows submitted vertices, preserves the reference projection and restores the random stream when a new wheel or foot appears. `node tests/changedcheck.mjs .` checks the registration. Browser checks exercised the paired projection and inspected representative movements through hit pause.

**Next:** Re-run named actions after a pose or skin change. Inspect the preceding and following frames, including the release of a hold.

**Open issues:** A support cue does not establish balance. A forced move does not establish AI selection. The headless Wyrm test reads articulated landmarks and needs browser verification of its separate skin. Visual review remains a separate decision.
