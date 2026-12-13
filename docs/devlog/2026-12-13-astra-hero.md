## 2026-12-13 — Preview gcd's weight and joint motion (`codex/astra63-hero`, ADR-astra-hero)

The right elbow can reverse across the third cut into the thrust. On guard release the upper arm
barely moves as the glove turns through the bracer. Both defects are visible on the segmented hero.
The source-only preview reconstructs each arm on the final graph and fits the right cuff at its real
rims. The weight pass follows the live movement, strike, defense, interruption, recovery or idle.
A separately switchable early gather gives the fastest clip changes more room before the first cue.

The 122 review schedules cover the standard chains and heavy branches, alternate combos, learned skills,
guard and deflection outcomes, flurry arts, finishers, both plunges, idles, healing and interruption,
knockdowns and death. The harness resets the flurry's independent figure stream between matched runs.
Read the relative change of the elbow's bend direction in chest space, excluding a nearly straight arm.
The wrist measurement uses the actual glove inlet and bracer, so a camera lean does not count as twist.

At 60 Hz in the paired five-hit chain, peak right elbow turn went from 148.3 to 19.2 degrees.
The largest step of that elbow in chest space went from 35.9 to 25.4 cm. Peak right glove inlet turn
fell from 151.8 to 78.2 degrees and roll from 124.7 to 32.9 degrees. For guard release the largest
inlet turn went from 123.5 to 18.1 degrees. The burst of movement into the thrust remains visible.

The grip close-up showed space between the closed glove and the hilt. An independent finger curl
in the grip plane keeps the existing topology, heel and wrist. In the center cross section, the median
clearance on rays hitting both surfaces went from 20 to 12 mm in the right hand during the thrust
and from 21 to 12 mm in the left during guard. The curl leaves vertices within 26 mm of the grip
axis fixed. Across nine slices of the right glove on four sampled frames, enabling that curl on
the revised pose kept the peak overlap depths within 0.01 mm. One additional ray on the final cut
crossed the 3 mm overlap threshold. Inspect the palm, tips and both ends of the grip.
The fingers still have separate openings and the original thumb overlap remains visible up close.

**Files:** `src/main.js`, `scripts/astraHero/`, `tests/integration/astraHero.mjs`, `tests/run.mjs`,
`tests/changed.mjs` and `docs/adr/astra-hero.md`.

**Tested by:** `node tests/integration/astraHero.mjs --all` for paired simulation and presentation,
`node tests/integration/astraHero.mjs --variants` for guard depth, cross ward and parry options, and
`node tests/integration/astraHero.mjs --gpu --no-entry combo brace guardlink full parry` for the skinned
body with the production weapon mount. The gear check rebuilds the player without and with a weapon.
The finger switch is checked against both the source meshes and the batched draw ranges. The error path verifies restoration after failures in the game
draw or the inspector. Both external contact guards own the first returned sample as well as their active frames.

Visual approval remains open. A fast spin, an intentional dash across a target and the debug staging of
an airborne cut can still produce large world-space deltas. They are retained by the preview.
