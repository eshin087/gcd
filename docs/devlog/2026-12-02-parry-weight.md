## 2026-12-02 — A parry feels its blow: light, medium, heavy (player/parry-weight, ADR-parry-weight)

**What changed.** `?parryWeight=a|b` (default `b`, the owner's pick: `a` with stronger numbers, `PARRY_WEIGHT_B`; `0` the parry as before; a headless sim starts at `0`): the parry names the blow's weight (`combat/parryWeight.js`
`weightOf`: light a string's blow before its last, medium a last or single blow, heavy a blue blow or a parry moment).
The hero's push is by weight, every parry moving him (a: 0.12 / 0.2 / 0.55 m; b: 0.2 / 0.3 / 0.95 m; a quicker slide than other
pushes; the owner, after the first films: "in 5 parries, the player should move 5 times", and they liked b); while he slides, dust comes off his feet (medium, heavy); a
heavy parry lays a shallow furrow under each foot where he slid (world.groundBlow `dash`, `by: 'player'`) and sinks
his body 7 cm at the contact. The duelist reads the weight from `player.deflect.w`: his jolt and his recoil's travel
x1.15 / x1.6. The first step of the plan built from the owner's study of another fight game (mechanics, not its
lighting; no code or numbers of it taken).

**Files:** `src/combat/parryWeight.js` (new), `src/entities/player/player.js` (`_parry`, `skid`, `_skidStart` /
`_skidStep` / `_skidEnd`), `src/entities/player/anim.js` (`parrySink`), `src/entities/enemies/duelist/duelist.js`
(`onParried`), `src/dev/lab.js` (`pWeight` row), `src/dev/training.js` (`parryBlue`), `docs/ARCHITECTURE.md`.

**Tested by:** `node tests/integration/duel.mjs . parryweight` (off: today's pushes, no furrow; on: light / medium /
heavy pushes, two furrows per heavy parry, his recoil x1.6, every blow still parried).

**Next.** The owner plays `a`; then the hit weight and camera table (step 2 of the plan).
**Open.** The wyrm is not thrown back by weight (it has no recoil travel); the hero side applies to it.
