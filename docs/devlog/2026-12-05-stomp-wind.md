## 2026-12-05 — The Hauler's Stomp winds up heavier (enemies/stomp-wind, ADR-stomp-wind)

**Why:** the owner on the black Stomp (PR 306's decision page, 2026-12-04): "make the wind up animation more scarier
and epic".

**What changed:**
- Three wind-ups went behind `?stompWind=0|a|b|c`, on the same timing (the foot at 1.45, the cue 0.35 s before,
  damage unchanged).
- The owner picked **a, heavier**, the default: the weight sinks first, then the knee comes up higher with the chest
  arched back and the arms wide, the hold creeps, and the slam drives the body down after the foot.
- The standing foot is planted through every crouch (`plant(d)`). Before, it floated about 0.10 m through the hold.
- b (the roar) and c (the shiko) stay behind the switch; `0` is the stomp before.
- A blind watcher read b's first raised arms as a cannon aimed, so b's elbows were folded into fists before the owner
  saw it.

**Files:** `src/entities/enemies/hauler/moves.js` (`ACTS.stomp` reads the switch; `STOMP_TODAY`, `STOMP_WIND`, `plant`,
`shiver`), `docs/adr/stomp-wind.md`, `HANDOVER.md`.

**Tested by:** `npm test -- --changed` (standard, bossmotion, whiff, world, cost). The takes were filmed with a scratch
rig on `scripts/moves/sheet.mjs`'s `Rig`, because sheet.mjs cannot film the Hauler.

**Next / open:**
- sheet.mjs / moveChecks do not know the Hauler. A tracker for its joints would let its moves be filmed and measured
  like the duelists'.
- The Stomp's look (the black blow's crater and shock) was not touched.
