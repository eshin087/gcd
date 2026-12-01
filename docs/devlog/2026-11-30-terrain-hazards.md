## 2026-11-30 — The clearing fights too (`world/wyrm-terrain-hazards`, ADR-terrain-hazards)

The owner: the terrain is not a factor yet; trees should fall early in the fight, things should break into
projectiles and epic moments. They picked all four proposals. **Built** `entities/dragon/terrainHazards.js`
(`dragon.terrainHaz`, tuning `tuningHazards.js`, `?hazards=off|all|fall,burn,cover,quake`, all on in the browser, off
headless): edge trees creak 1 s and topple through the world's own red-told fall (opening 7 / 16 / 27 s, then roars and
landings), their logs a soft-collider wall and cover; burning trees near the hero shed branches (red hazard circles)
and go over, throwing splinters; logs stop bullets, a piece or log between the maw and the hero takes the breath, the
charge into a big tree / boulder / log crashes and the wyrm reels 2.2 s; heavy slams throw rocks, and phase 3 caves the
ground in to burning pits after a 1.8 s glowing warning. Fairness through the wyrm's `_clash` (0.45 s) and a new
`brain.worldClash` (hazards on only). New world APIs: `destructibles.lean`, `wreckage.crumble`.

**Tests:** world `hazards` (off does nothing; the creak before the tell before any blow; the log's colliders and
cover, a real orb stopped; the breath shaded; the charge crash and 2.2 s stagger, off it ploughs on; rocks cued;
pits only in phase 3, burning, cleared by the reset; branches and a collapse, every blow after its own cue).
Stills in `.review/terrain/` (not committed). `around()` had to look at 256 pieces, not 48: the edge's bushes filled
the first 48 and hid the burning tree.

**Open:** the pit's look (`?pit=a|b`) is the owner's to pick; the fall cadence and damage want a playtest; the wyrm
is never hurt by a falling trunk (a choice: the hero's own felled trees do hurt it); no Lab row yet (console:
`__game.dragon.debug.hazard('fall' | 'branch' | 'collapse' | 'quake' | 'pit')`); the pace meters run with it off.
