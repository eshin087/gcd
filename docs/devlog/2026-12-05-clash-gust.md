## 2026-12-05 — Big clashes push a ring of air (claude/clash-gust-f85e36, ADR-clash-gust)

**Why:** idea 6 of the combat-feel pass: a big clash should move the world around it, and read from the game
camera, with no colour change.

**What changed:**
- A ring-shaped wind front, `?gust=0|a|b`, now goes out from the contact of a perfect parry, a parry, the trade
  clash, a blade lock's start and end, the hero's charged cut, and a black blow's impact. Its strength depends on
  the kind of moment (`clashGustTuning.js`).
- It lives in the wind's own front slots (`windRing.js`, small hooks in `wind.js`, `windRing` in `shaderLib.js`'s
  `WIND_GLSL`), so everything that already reads the wind takes it: the 3D grass, the trees and bamboo, the cloth,
  the litter, the smoke and the cloak.
- Found: in the default look the meadow is PRINTED in the ground shader (`dragonGrass.js`), which had no wind at
  all, and the 3D grass mesh is hidden. The printed tufts now read the ring through `RING_LAY_GLSL` / `dgBend`:
  the wake or the ring, whichever lays the tuft more. Laid tufts get a `ringLit` sheen (0.7) so they read at the
  game camera.
- `player:parry` now carries the crossing's `x / y / z`.
- The owner picked **a**, the default, at the filmed strength ("as it is"), with every moment as built. **b** (dust
  letters riding the ring, for stone floors) was turned down ("a is enough") and stays behind the switch. The
  headless sims get `0` unless a suite asks.

**Files:** `src/world/life/clashGust.js`, `clashGustTuning.js`, `windRing.js`, `wind.js`, `life.js`,
`src/render/shaderLib.js`, `src/world/dragonGrass.js`, `ground.js`, `grass.js`, `hang.js`,
`src/entities/player/player.js`, `docs/ARCHITECTURE.md`, `docs/adr/clash-gust.md`, `HANDOVER.md`.

**Tested by:** `node tests/integration/life.mjs . gust` (off changes nothing; on: a ring per parry that expires;
kinds; dust); `npm test -- --only` life, dggrass, groundfx, cost, glyphcheck, integ, world, duel, movecheck.
Cost while a ring is out (RTX 4090, 1576×808): about +0.03 ms GPU, +0.08 ms script; nothing when off.

**Next / open:**
- Ashfall's and the Windless Grove's fight floors are stone, so on them the ring shows only in the cloak and the
  stray leaves.
- From the player's camera the ring is faint. The owner kept it that way: raise `ringLit` / the kinds' `s` if a
  later playtest asks for more.
