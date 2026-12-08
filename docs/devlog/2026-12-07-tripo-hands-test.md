## 2026-12-07 — The Tripo hero's hand fixes held by a test (claude/tripo-hand-test, ADR-tripo-hands-test)

The owner, after PR 328: "how can we make sure all the hand bugs we fixed doesn't happen in future and existing chat
sessions?"

- **New suite:** `tests/integration/tripohands.mjs`, the `npm test` task `tripohands` (about 6 s).
  - It sets a `location` before any import, so the game's own Tripo hero is built with every fix on.
  - It drives eight moves through the move checks' harness and checks twelve fixes, one number each. The table is in
    the ADR.
  - Each check was proven by turning its fix off with `--q=<switch>=0`. All twelve FAIL: tripoHand 13 checks, tripoFreeHand
    6, tripoOffFist 6, gripRoll 6, tripoRest 3, tripoGripPair 4, and tripoGuardHand, tripoArm, tripoElbow, tripoChargeArm,
    tripoGloveShut and tripoFreeFist 1 each.
- **`gear/tripo.js`:** exports `gloveGap` and `freeGloveFist`, the free glove's fist split out of `freeGloveGeometry`, as
  before.
- **Docs:** `HANDOVER.md` (the Tripo hero's line) and `CLAUDE.md` (the commands) point to the test.

**Files:** `tests/integration/tripohands.mjs`, `tests/run.mjs`, `src/entities/player/gear/tripo.js`, `HANDOVER.md`,
`CLAUDE.md`, the ADR.
**Tested by:** the suite itself, default and with each of the twelve switches off.

**Open:** the `tripoElbow` margin is thin (20.1 cm today, 24.5 cm with the fix off, the limit 22.5). A cut retuned on
purpose may cross it: re-measure with `--q=tripoElbow=0` before moving the limit.
