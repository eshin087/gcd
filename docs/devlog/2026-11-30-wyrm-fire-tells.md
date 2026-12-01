## 2026-11-30 — The wyrm breathes in before fire; its breathing head tamed; less shake in phase 3 (`dragon/fire-terrain-pass`, ADR-wyrm-inhale)

The owner asked for four things on the Cinder Wyrm (the neck twisting and digging while it spits fire, a warning
before mouth fire, less shake in the last phase, phoenixes instead of outline drakelings) and for the terrain to be a
big part of the fight. They answered: the coughed cones (fanVolley) are the twisting move; phoenixes replace the
drakelings; all four terrain ideas (trees fall early, burning debris, terrain as cover / a charge into a tree
staggers it, the ground breaks and caves into burning pits in the last phase); 2-3 options behind switches, local
previews. This entry is the three fixes; the phoenixes and the terrain hazards have their own.

**Measured** (new integ `wyrmbreathpose`): the cones' head rolled 870 - 1070°/s swinging out to a hero at its side and
pointed its nose 60° into the ground; the torrent's flipped its brow 115° over a near hero. **Built:** the tamed
aim in `aimHead` (see the ADR); 56 flagged cases → 0 for the cones and the spit. **The inhale:** the bullet patterns
growled instead of inhaling (their names failed `RX_FIRE`) and a white tell has no sound under the default sfx; now
every mouth-fire move draws fire into its jaws with the inhale's sound for its whole windup, 0.6 s at least.
**Shake:** new opt-in integ `shakeprobe`; phase 3's blasts were 131 shakes a minute at 0.3; scaled by distance and
repetition, the time shaking visibly fell 32 % → 11 %.

**Open:** the torrent's nose at a hero at its feet (~50°), the rain's recovery round a circling hero; the inhale's look
is unreviewed by the owner.
