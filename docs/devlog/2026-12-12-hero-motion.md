## 2026-12-12 — Hero movement and sword poses (codex/hero-motion-followup, ADR-hero-motion)

Try the new arm and shoulder tracks on all five light hits, the five heavy branches,
the charged cut and the sprint and roll follow-ups. The previous pose carries across
a queued input. Read both actual glove anchors, including the child rotation, on
the drawn frame. Also check the guard transition, step back and both side rolls.

**Files:** `src/entities/player/motion/`, `src/entities/player/anim.js`,
`src/entities/player/player.js`, `src/entities/player/slashFx.js`, `src/main.js`,
`tests/integration/heroMotion.mjs`, `tests/run.mjs`.

**Tested by:** `node tests/integration/heroMotion.mjs .` compares the enabled and
disabled inputs, checks both gloves, forearm and shin clearance, roll height,
contact, cloth update count and restoration after rendering. Additional runs
cover a sprint reversal and a turn from a run into a side step. Stop and
interrupt the return to stance. Check the shins, ankle speed, ground travel
and boot mesh height at 30, 50, 60 and 120 Hz. The guard tests
cover the first frame an incoming attack reaches a held block or a parry at
30, 60 and 120 Hz. Read the fitted grip on that frame so the crossing cannot
pull either glove back to the underlying pose. A clash carries the last fitted
grip into recoil. Check that neither wrist jumps during the push back. Replay the
sweeping follow-up at 30, 50, 60 and 120 Hz. Compare
`?level=ash&stage=lab&show=heavy0` with `&heroMotion=0`. Check `trade`, `parry`
and `blockString` as well. Further visual review is needed in moving fights.
