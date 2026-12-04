## 2026-12-04 — The wyrm's pace check judges the longest gap on the seeds' mean (test/pace-seed-mean, ADR-pace-seed-mean)

**Why:** the wyrm's neck pass (PR 302) failed the pressure meter on one seed: 4242's phase 1 longest
gap went 3.42 → 5.85 s (limit 5.5). Traced (`GCD_PDBG=1 GCD_PSEEDS=4242`): the fight parts from main's 5 s in and
the gap is a close-range ember storm that cues the same with either neck. Main itself fails the same limit on two of
five fresh seeds (11, 23, 99, 500, 2024: 4.40 - 6.40 s). The owner chose to spread the check rather than swap the
seed or speed the wyrm up.

**What changed:** `TUNING.pressure.meter.maxGap` (5.5 / 5 / 4.5 s) now holds for the seeds' mean of each phase's
longest gap; a new `maxGapSeed` (6.5 / 5 / 4.5 s) caps each seed, the same split as `ramp` / `rampSeed`. Only phase 1's
per-seed ceiling moved. The pressure trace (`GCD_PDBG`) prints the hero's bearing from the wyrm too.

**Files:** `src/entities/dragon/tuning.js`, `tests/integration/integ.mjs` (scenario PRESSURE), `docs/adr/pace-seed-mean.md`.

**Tested by:** `node tests/integration/integ.mjs . pressure` on main (phase 1 mean 4.42 s) and on PR 302's branch.

**Next / open:** none. The other bosses' meters keep their per-seed caps; give them the same split only if one of
them hits the same luck.
