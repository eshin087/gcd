## 2026-12-02 — Smoother joins and gripping feet for the hero, behind switches (claude/player-joins-feet-338103, ADR-hero-joins, ADR-hero-feet-plant)

**Goal:** plan steps 4a and 4b of the reference-game pass the owner approved on 2026-12-02 ("smoother joins between
moves", "feet that grip the ground"), for the hero; each behind its own switch; the owner then picked both on film, so both are the default now (`?joins=0` and
`?feetPlant=0` give the old motion). A parallel session reworks the run and the roll in `anim.js`, so all of it lives in two new
modules with small marked hooks.

**4a, `?joins=0|a|b|c` (`player/joins.js`).** Today a clip change cross-fades from a frozen snapshot of the pose, so a
limb moving fast stops dead on the join frame. Built three forms and measured each against today with the move
checks (`GCD_JOINS=<m> node tests/integration/moveChecks.mjs . hero --json ...`):
- `a` inertialization, Bollo's quintic offset (fitted on frame 1, refitted on frame 2 with the new clip's speed);
- `b` the offset on an exact critically damped spring;
- `c` dead blending: today's fade, from the old pose carried on at its decaying speed.
What went wrong on the way, kept so nobody repeats it: carrying the old pose a frame or two before fitting added 1-2
frames of latency (the guard then caught up at 612 mm a frame); Bollo's free starting acceleration (20 x/T²) jerked a
joint at rest three times harder than the fade's smoothstep (capped at 6 x/T² now); and `a`/`b` show the new clip's
own first frames in full, which the fade's weight hid: the hero's clips were authored for a fade and several start
abruptly (the guard from the stand: `popIn` 160 → 207 with `a`; a guard raised in a swing's recovery showed a new jolt
on the sheet's curves). `c` keeps the fade's weight and only removes the stop: parry `popOut` 166 → 68 mm/f², the
roll's way out 185 → 123, the turning combo's 51 → 44; no hero take worse. **Recommended: `c`.** The light combo's
joins are the same under every form (each swing starts from the pose he is in, `swings.js` u = 0).

**4b, `?feetPlant=0|a` (`player/feetPlant.js`).** In the attack, the bounce, the flinch, the guard break, the Long
Second and the blade lock the feet were the clip's model-space targets and slid with the root. `a` runs a world-
pinning planner there (the duelists' `_feetClip` rules, the hero's own numbers): planted feet hold, a drift past 0.12 m
(a turn counts) re-steps with a quick arced step, one foot at a time; lifted feet and a root past 5.5 m/s are the
clip's; knockback skids them. The guard (`?guardFeet=a`), the run cycle and the roll are untouched. The turning combo's
planted-foot travel 0.24 → 0.17 m, the cut out of a run 0.09 → 0.06 m; what is left in the cuts is mostly the lunge's
designed toe drag.

**Tools:** the move recorder (`tests/integration/moveRecord.mjs`) and the sheet (`scripts/moves/moves.js`) gained the
takes `turns` (the combo with the aim swung 70° before each hit), `runCut`, `cutGuard` and (recorder only) `shoved`;
the sheet gained `--base-query` (with `--base .` one checkout films a switch off against on).

**Files:** `src/entities/player/joins.js`, `src/entities/player/feetPlant.js`, `src/entities/player/anim.js` (hooks),
`tests/integration/integ.mjs`, `tests/integration/moveRecord.mjs`, `scripts/moves/moves.js`, `scripts/moves/sheet.mjs`.
**Tested by:** `node tests/integration/integ.mjs . joins` (the roll's way out: `c` and `a` under today's jolt, the roll's
frames unchanged, every form finite and no worse at 24 fps) and `node tests/integration/integ.mjs . feetplant` (the
turning combo's planted feet slide less, no foot jumps, the guard's feet identical). Films: `node scripts/moves/sheet.mjs
--actor hero --move parry --base . --query joins=c --base-query joins=0`.

**Next / open:** the owner's pick on the films (local links). A channel mask for upper-body overlays (the reference's
third joins piece) waits for an overlay clip to mask. The bosses' joins and feet later (the duelist engine).
