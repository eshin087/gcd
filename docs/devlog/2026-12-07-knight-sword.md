## 2026-12-07 — The owner's knight sword to try, behind ?sword=knight (player/knight-sword, ADR-knight-sword)

The owner made `gcdknightsword.glb` in Tripo AI and asked to test it on the production hero (the Tripo look). Built as
weapon item `knight.sword`, `?sword=knight`, drawn as modelled: its point at the game's drawn point, nothing reshaped.
The import pipeline is the scrapped Tripo sword's (gcdsword.glb, never merged) with the parts redrawn for this model:
the gem is in the guard, not the pommel, and the hardware is silver (`M.trim`), so no gold material is needed.

Measured before the first film (sliced every few cm): blade 59 mm across, 35 mm through, edges ~2 mm, so it should read
sharp where the last one read as a slab; narrower than today's sword (90-140 mm).

**Files:** `scripts/blender/knight_sword.py`, `scripts/blender/build-knight-sword.mjs`, `src/entities/player/knightSword.js`
(generated), `src/entities/player/gear/knightSword.js`, `gear/index.js`, `gear/moonblade.js` (`SWORD_PARAM.knight`; the
Lab's sword row picks it up).
**Tested by:** the looks suites (`npm test -- --only`), and filmed with `sheet.mjs --base . --base-query sword=today
--query sword=knight` in the guard, idle, the run and the first cut, with the hands and close angles.

**Next:** the owner's look at the page. Open: 9,153 triangles (decimate the grip if it is kept); its width against
today's if they find it thin.
