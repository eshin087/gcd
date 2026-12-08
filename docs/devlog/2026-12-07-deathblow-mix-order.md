## 2026-12-07 — The deathblow's set is dealt before its blows are picked (combat/db-mix-order, ADR-deathblow-moves)

PR 332's review (the Codex bot) found it: under `?dbMoves=mix` (the game's default) `startCombo` picked the blows
(`pickSeq`) before it dealt the combo's set (`mixSet`). `pickSeq` reads the set: the phantom's X (`phantomX`) and the
run-through's thrust (`thruFin`). So a combo of today's set after a phantom deal still ended on the X's two cuts,
`fallR` and the falling backhand with the free hand at rest, without the steps, and with the run-through on, the
run-through's travel and contact wait could run on that backhand instead of the thrust.

**Fix:** the set is dealt first, then the blows picked; the second `phantomX` call after the deal (PR 332's patch for
the same order) is gone, as `pickSeq` now sees the right set. The rng draws in a new order, so the sequences the
suites print differ from before.

**Files:** `src/entities/player/deathblow.js` (startCombo), `tests/integration/duel.mjs`.
**Tested by:** `duel.mjs . deathblow`: a mix run of today's by turns straight after the bag's phantom deal, and on
every run that is not the phantom "not the phantom's X at the end" (it failed on the old order: `riseR cutLR riseR
rise cutLR fallR fallL`).

**Next:** the iai's finish (the blade's angle, `?iaiEnd=`, waiting on the owner's pick), then reverse grip.
