## 2026-12-08 — The iai posed as Lu Wusheng draws (player/iai-pose, ADR-iai-wusheng-pose)

**Why:** the owner: the iai's attack and ending pose "still looks really off from gcd in different angles ... mirror lu
wusheng boss sheath attack as that looks good on all angles". Five-sided shots against Lu Wusheng's One Breath showed it:
the set square-on, the finish fist at the waist with the blade out behind (a stub from his right), the flick's point on
the floor.

**What changed:**
- swings.js: `SWINGS.dbIaiDrawWS`, the W ending's clip with Lu Wusheng's set (deep, side-on, right foot ahead), finish
  (arm straight at shoulder height, blade level and forward-right, the body lunging) and flick (from shoulder height).
- deathblow.js: `?iaiPose=0|ws` (`IAI_POSE`, `setIaiPose`), default `ws` (the owner's yes); `IAI_END.clip()` gives the
  WS clip under the `w` ending.
- duel.mjs: the iai (w) check expects the clip `IAI_POSE` picks.
- HANDOVER.md: the iai's pose line.

**Measured** (pickpose, world hidden): finish grip 1.07 -> 1.13 m, elbow bend 37 -> 26 deg, blade bearing -84..-118 ->
-48 deg, flick tip 0.01 -> 0.23 m off the floor.

**Files:** src/entities/player/swings.js, src/entities/player/deathblow.js, tests/integration/duel.mjs, HANDOVER.md.
**Tested by:** `node tests/integration/duel.mjs . deathblow` ((sets) iai (w)); integ hero's swing checks walk the new clip.

**Next / open:** the old pose stays under `?iaiPose=0` and the endings `0|a|b|c`; drop them once nobody asks.
