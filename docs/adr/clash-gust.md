## ADR-clash-gust — Big clashes push a ring of air through the living world (2026-12-05)

**Context.** Idea 6 of the combat-feel pass: a big clash should be felt in the world around it, from the game
camera, with no colour change (the owner turned down background colour changes for a single parry; 2026-11-23)
and nothing that starts after the blow (effects subtle AND immediate; 2026-11-24). The living world already has
one wind (ADR-163) that the grass, trees, bamboo, cloth, litter and smoke all read, with a few front slots for
gusts that cross the map. In the default look the grass the player sees is printed in the ground shader
(`dragonGrass.js`, ADR-198), which read no wind at all; only the hero's wake laid it.

**Decision.**
- A clash sends a RING front, not a new effect: `wind.front({ ring: true })` (`windRing.js`) takes a front slot,
  encoded as centre, radius, strength, tail, lead and a grass gain ≥ 1 (which marks it as a ring). The GLSL
  `windRing` in `WIND_GLSL` and its CPU mirrors (`wind.js` `at`, `windRing.js` `ringAt`, `hang.js`) are kept in
  step. Every reader of the wind takes it with no change of its own.
- The printed tufts read it through `RING_LAY_GLSL` (`ringLay`) and `dgBend`: the wake or the ring, whichever lays
  the tuft more, with a `ringLit` sheen so a laid tuft reads at the game camera.
- A new living-world layer, `life.clashGust` (piece `wind`), hears the fight's events (`player:parry`, which now
  carries the crossing's `x / y / z`; `combat:clash`; `player:lock`; `player:hitDragon` cleaves) and the world's
  blast impacts. It adds no event, never uses `Math.random`, and does nothing with the switch at 0 or the wind off.
  Strength by kind and the ring's shape are tuning (`clashGustTuning.js`).
- `?gust=a` is the default, the owner's pick (2026-12-05, a filmed before / after on the decision page), at the
  filmed strength ("as it is"), on every moment as built. `?gust=b` adds dust letters riding the ring (a
  `LetterBatch`); the owner turned it down ("a is enough"). `?gust=0` is the game before. The headless sims get
  `0` unless a suite sets it.

**Consequences.**
- On stone fight floors (Ashfall, the Windless Grove) the ring shows only in the cloak and the stray leaves.
- From the game camera the ring is faint; the owner kept it so. `ringLit` and the kinds' `s` are the knobs.
- A ring takes one of the wind's four front slots while it lives (about a second); the ambient fronts share them.
- Cost while a ring is out: about +0.03 ms GPU and +0.08 ms script on the RTX 4090; nothing when off.
