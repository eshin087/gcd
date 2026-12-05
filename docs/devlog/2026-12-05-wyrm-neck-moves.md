## 2026-12-05 — The Cinder Wyrm's neck in its moves (dragon/wyrm-neck-2, ADR-wyrm-neck)

The owner's audit, stage 1b (the neck outside the slam). Audited the six moves left open (`wyrmgaze`, now with `snap`, `gap`,
`wingG` and, in the series, `pitch` and `hp`): all over the limits. Two fixes behind `?wyrmNeckMoves=a`: the roll governor in
every move (the slam's 6 rad/s) and the tail whip's spin carrying the head (`spinHead`, shared with the tail sweep). Page
verdicts: pivot lash and cinder rake "better: turn it on"; the sky hunt's takeoff "not better ... the head looks completely
detached" (the governor held in the flight), so `FLIGHT_MOVES` keep the roll free. Asked: the maws ("leave the bite as it
is": the strike pass is the owner's pick; measured, the head is ~5 m up at the impact and drops onto the hero ~0.15 s
later), the flight neck ("yes, show me options"), the wings ("yes").

**Wrong on the page:** it said "the wings clip into the ground in the slam". Measured (the membrane's vertices every frame,
`wingG`): the lowest wing point stays ~2 m above the ground through the plunge; the audit's earlier note had no basis I can
recover. Asked the owner where they saw it.

Flight: the neck-to-head gap (`gap`, the drawn neck's end to the measured head) is 0.7-1.6 m on every move, ground and flight,
so it is not what "detached" means; waiting for the owner's moment.

**Files:** `src/entities/dragon/rig/anim.js` (`movesOn`, `NECK_MOVES`, `FLIGHT_MOVES`, `resetPose`), `ai.js`, `attacks.js`
(`spinHead`), `lookSwitch.js` (PICKED), `src/dev/labLooks.js`, `tests/integration/wyrmLookAudit.mjs`, `HANDOVER.md`.

**Tested by:** `node tests/integration/integ.mjs . wyrmgaze`; `npm test -- --only integ,integ wreckage,integ timing 1/3..3/3,integ reach,integ hero + world,world,world budget,bosshero,cost,glyphcheck,changelogcheck,changedcheck`. The breach scenario (`integ`, the forest wall) pins `?wyrmNeckMoves=0` beside its other pins: the new default shifted its seeded fight and the hero, walking back in while he defends, was 32.90 m out after 30 s (30.55 the bound); run alone it passed either way.

**Next / open:** the flight neck and the slam's wings (the owner: "let's not worry about those 2", 2026-12-05), a 29° one-frame head turn at
the plunge's first frame, stage 2 (the tail sweep and lag, wings, planted feet, idle smoke), 3 (paws), 4 (the smoke tell).
