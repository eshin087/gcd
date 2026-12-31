## 2026-12-31 — The first Howl no longer freezes the picture (claude/exciting-snyder-aeba7f, ADR-fox-howl-warm)

The first Heaven-Devouring Howl on the Foxfire Terrace stalled as the great fox was summoned. Timed frame by frame in headless Chrome
on the real GPU with a cold shader cache, nearly all of that frame was three.js waiting for one program to link
(`getProgramInfoLog`, mesh `foxSpirit:hide`). The fox is hidden until it is summoned, and `precompile` skips what is hidden.

A boss can now hand over what he keeps hidden (`warmBodies()`): it is compiled with the other shaders on the loading screen and drawn
once into the scene's target. Wen Yao gives the fox's meshes.

| `?level=fox&shotcut=0`, Lab `foxHowl`, 1400 x 860 | before | after |
| --- | --- | --- |
| the frame the fox is summoned | 309, 417, 726 ms | under 25 ms |
| programs added in the fight | 1 | 0 |
| the beam's first frame | 41 to 54 ms | 39 to 54 ms |
| load, to `gcd:ready` | 11.1, 12.3 s | 11.7, 11.1 s |

**Files:** `src/entities/enemies/thousandFox/spirit.js` (`warm`), `fox.js` (`warmBodies`), `src/render/precompile.js` (`warmCombat`'s
`bodies`), `src/main.js`.

**Tested by:** `combatink` (`checkBodies`): every mesh the fox is drawn with is handed over, left out of the plain precompile, compiled as an
extra, drawn once into the scene's target, and hidden after.

**The look.** The same seeded Howl drawn by the old and the new build, 13 frames from the summoning to the sweep: 12 the same to the
pixel, one with 2 of its 4611 tiles of 16 px off by up to 6.5 levels. (The page's clock has to stand still until the game is up: counting on
through the boot, it starts the two builds' fights at different times.)

**Open.** The beam's first frame is still 39 to 54 ms with the PC about 30 % busy (the second Howl's was 34): script running for the
first time, spread thin over the marks, the breakables, the sounds and the poses. Cutting the trench over several steps was tried and
saved nothing measurable, so it was taken out.
