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

**Round 2 (the owner's answers):** the guard: "the blade length and width seems too small. lets make it a bit bigger to
scale well with the character" → `?knightSize=a|b|c`, the blade past the guard 1.4x / 1.6x / 1.8x as wide (thickness
kept, edges still ground thin) and 0.06 / 0.12 / 0.18 m longer (DIM.drawnTip and DIM.steelTip with it, as `?bladeLen=`
does; the hilt keeps its size). Standing: "looks right". The run: "looks off. i think the 0 - gcd animation guard heavy
has a sword run fix so apply that" → PR 328's branch (claude/tripo-guard-run-95b728: `?tripoRunSword=a` on the Tripo
hero by default) merged into this one; this branch waits for 328. The cut: left until the hero's model fixes are done.

**Round 3:** the owner: "the bigger sword size made it lose its symmetry and it looks like from bottom to tip the tip
gets wider". Cause, measured: the model's blade is one long prism whose foot sits 4.5 cm inside the guard; only the
vertices past the guard were widened, so the edges ran from 59 mm at the guard to 1.8x that at the shoulders. Now every
blade vertex widens (sliced in the page: parallel to within 1 mm, the same both sides), and the point grows by the
width's factor so it keeps the model's angle; the straight blade takes the rest of the length.

**Round 4:** the owner picked size b (95 mm across, 12 cm longer) and passed a and c; the run with PR 328's sword
"looks right". `?sword=knight` now draws size b with no `?knightSize`; `a`, `c` and `0` (as modelled) stay behind it.
