## ADR-pace-seed-mean — The wyrm's longest gap is judged on the seeds' mean (2026-12-04)

**Context.** The pressure meter (`node tests/integration/integ.mjs . pressure`) fights the Cinder Wyrm with a
defender bot on three seeds (1337, 7, 4242) and asserts, per seed and phase, the longest gap between cues
(`TUNING.pressure.meter.maxGap`, 5.5 / 5 / 4.5 s). A seeded fight is chaotic: any change to how the wyrm moves
replays it differently from the first seconds. The wyrm's neck pass (PR 302) moved seed 4242's phase 1 from
3.42 to 5.85 s: the fight parts from main's 5 s in (after the first fan volley) and later meets an ember storm at
6.4 m, whose cues are the same with either neck (probed at 5 / 6.4 / 8 / 12 m). On five fresh seeds (11, 23, 99,
500, 2024) main's own phase 1 longest gaps were 4.40 - 6.40 s, two over 5.5. One unlucky fight could block any
change to the wyrm, and changing its seed would only move the luck.

**Decision.** The owner's call (2026-12-04): the same split as the ramp already has (`ramp` in the seeds' mean,
`rampSeed` per seed). `maxGap` holds for the seeds' MEAN of each phase's longest gap; `maxGapSeed` (6.5 / 5 / 4.5 s)
caps each seed. Phase 1's per-seed ceiling is 6.5 s, just over the worst fresh seed of main; phases 2 and 3 per
seed are unchanged.

**Consequences.** A fight that stalls on every seed still fails; one fight that wanders into a slow stretch does
not, unless it passes 6.5 s. Today's main: the mean of phase 1 4.42 s (4.62, 5.22, 3.42). The other bosses' meters
(duel, lord, asc, fox, sheath, city, veil, woke, saint) keep their per-seed caps.
