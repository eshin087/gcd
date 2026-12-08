## 2026-12-08 — The reverse grip deathblow, tossed into the grip (combat/db-revgrip, ADR-deathblow-rgrip)

**Why:** the owner's pick of 2026-12-06 among five new deathblow sets: "he flips the sword to a backhand grip, a close
flurry of short cuts stepping round him, then flips it back for a thrust through him". Five filmed rounds the same
day (the notes in ADR-deathblow-rgrip); round 5 approved: "looks good lets ship it".

**What changed:**
- model.js: `rig.blade`, a joint under the sword hand the weapon hangs on; anim.js turns it into the reverse grip
  (`_bladeRevPose`, `revHold`), flies it for the toss (`_tossBlade`, `revToss`), skips the point's floor guard while
  reversed; a clip's `ownWind` keeps its wind-up off the feel's warp.
- Every reader of the blade's line (player.js sweep, fx.js, slashFx.js, streakFx.js, swordMystic.js,
  ui/streakCounter.js) reads `rig.blade ?? rig.sword`; player.js: a lunge's sideways `slide` (the steps round him).
- swings.js: `RG_GUARD`, `rgOut` (reworked: the arm bent, the blade along the forearm), `rgHook`, `rgRise`, the toss
  keys `RG_TOSS` for `rgOut1` / `rgHook1`.
- deathblow.js: `?dbMoves=rgrip`, `REV`, the sequence, the hold of the grip, the toss's clock, the steps round him;
  `MIX_SETS` gains `rgrip`.

**Files:** src/entities/player/model.js, src/entities/player/anim.js, src/entities/player/swings.js,
src/entities/player/deathblow.js, src/entities/player/player.js, src/entities/player/fx.js,
src/entities/player/slashFx.js, src/entities/player/streakFx.js, src/entities/player/swordMystic.js,
src/ui/streakCounter.js, docs/ARCHITECTURE.md, tests/integration/duel.mjs.

**Tested by:** `node tests/integration/duel.mjs . deathblow`, (sets): the rgrip rows (7 and 3 blows): the cuts' order,
every cut reversed and the thrust forward, the toss (20 frames in the air, 0.47 m from the hand at most), the point
never under 0.13 m, the steps round him; the bag deals all four sets once per bag.

**Next:** the other sets the owner picked: whirlwind, the pin, sheathe and open. The film rig: the toss reads small at
the training room's overhead game camera; the close views carry it.
