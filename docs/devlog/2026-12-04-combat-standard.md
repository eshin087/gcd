## 2026-12-04 — One combat standard for every boss; the guard with stakes (combat/standard, ADR-combat-standard, ADR-guard-stakes)

Phase 1 of the ship plan: every move of every boss audited against COMBAT.md (11 bosses, 365 moves, read through
the game's own realisers), a one-page standard, and the owner's seven answers on the audit page applied.

- **The cue at 0.35 s on all eight duelists** (was 0.26 - 0.30, about one reaction time). `cueBeat`
  (duelist/realise.js) cues every realised beat: a move's first cue no sooner than 0.04 s after its start (a quick
  jab: just after its tell), a string's no sooner than 0.05 s after the blow before it lands, the tell always before
  the cue. The beams of Tian Lei fix their line at the new cue (`fix` 0.68 / 0.7 / 0.76), so a hero who leaves the
  line at the cue still clears it.
- **The readable pace on every duelist** (first blow ≥ 0.7 s × windupScale in phase 1, string blows ≥ 0.45 s apart):
  Halcyon and Lu Wusheng's own pace switched on (`?halPace=0` / `?sheathPace=0` the earlier fast picks), Shen Hui,
  Wen Yao, Xin Yi and Bai Wuji get the shared one (`makeRealise`'s `pace`, `?pace=0`). Wen Yao too, as the owner
  asked. The kept exceptions: quick jabs (decision 3, unchanged), counters, flurries, transitions, spell beats,
  Tian Lei's run-in blows.
- **A black blow in every fight**: Bai Wuji's Axe Heel (red 0.8 s, 30 → black 1.45 s, 36, knockdown), Anselm's Long
  Walk (26 → 36, knockdown), the Hauler's Stomp (red 1.05 s, 28 → black 1.45 s, 32; its keys after the lift held 0.4 s
  longer, `combat:charge` from the Hauler for the blackout). How a black blow looks (the owner: scary, epic, impactful hit or
  miss) is the boss-effects phase's; the note is in docs/AFTER-LAUNCH.md.
- **The guard with stakes** (`GUARD.stakes`, `?guardMeter=old` before): blocking drains it, parries and perfect
  dodges fill it, it refills slowly (8/s from 1 s after he stops guarding or attacking, none while he does: the owner's playtest note, it was 3 s); a broken guard stuns at least 1.2 s and holds until the boss's
  next blow lands (2.4 s at most), that blow capped at 20 % of health, the meter back at 40. The duelists punish the
  stun at once. The headless suites keep the old meter unless a test sets the stakes.
- `tests/integration/standard.mjs` (task `standard`) holds the standard for every boss folder.
- The pressure meters (`. pace` scenarios) were tuned at the old speeds; their floors are re-read at the slower pace
  (ash, fox, woke, sheath, lord: each changed number keeps the old one in a comment).
- The suites' timing checks read each glint's own lead (`cueLeadNow`) instead of one fixed lead; the quick blows'
  checks use 0.28 s and "the glint after the tell". Shen Hui's `ashRain#5` and `petals#3` join `REACH_OPEN` (a longer
  hold lets the hero drift out; more step-in did not fix it).
- Halcyon's Blink of an Eye vanishes to the hero's side at the same time before its blow as before (halcyon.js
  `beatMotion`, on the act clock): under the pace the cock's hold came after the blink and a runner left in it (the
  whiff meter: 7 air blows of 101 → 2 of 119; main 4 of 118). Bai Wuji's black Axe Heel holds its charge with
  `cock` 0.9, so the heel still comes down in ~0.15 s. Anselm's phase 2 jet-step check asks one step in 16 s, not
  two (the black Long Walk's charge spends the time).
- A shot fired from close range still cues itself at launch with less than 0.35 s (as before); noted in AFTER-LAUNCH.

- **Round 2, the owner's notes on the decision page.** The guard refills from 1 s after he stops guarding or attacking
  (`GUARD.stakes.regenDelay` 1, none while he blocks or swings: player.js update; integ `stakes`). Bai Wuji's raised
  Axe Heel: the rig held the raised foot's sole level with the ground (`flat` 1), wrenching it flat across the top of
  the leg, and the knee hint faced the floor on a leg pointing up; now `flat` 0.2 and the knee up and back
  (untouched/motion.js K.axe.held; every red axe kick of his). Anselm's Long Walk gets two dramatic wind-ups behind
  `?lwWind=a|b` (a the drawn bow, b the gathering; falseSaint/moves/melee.js, `closeBy` (0.68 in round 3: by the bow's plant) so the held shape stands
  still), filmed against today for the owner's pick. The boss motion baseline is raised for Shen Hui, Lu Wusheng,
  Xin Yi and Bai Wuji on purpose (the pace's timing, AFTER-LAUNCH).

- **Round 3.** The owner picked the drawn bow (`?lwWind` default `a`; b removed) and asked for a straight punch: the
  animator's soft reach left a ~45 deg elbow bend at full reach, so SAINT_KIT.motion opens his arms (`armSoft` [0.97,
  0.999]) through the Long Walk, and the arm stays out to u 1.5; the walk-in done by the bow's plant, `closeBy` 0.68; the cue floor of saint pace phase 1 re-read 40 → 37 (`kit.motion(duelist)`: the duelist is passed now,
  ARCHITECTURE). The Hauler's Stomp wind-up (scarier, more epic) is its own task.

**Files:** src/entities/enemies/duelist/realise.js, the eight duelists' tuning.js / moves.js / pace.js,
duelist/lookSwitch.js, ascendant/tuningBeam.js, untouched/moves/melee.js, falseSaint/moves/melee.js + tuning,
hauler/tuning.js / moves.js / boss.js, src/combat/rules.js, src/entities/player/player.js, duelist/brain.js,
tests/integration/standard.mjs + the suites' quick-blow and pace checks, docs (COMBAT, ARCHITECTURE, HANDOVER,
AFTER-LAUNCH, two ADRs).

**Tested by:** `standard`, the duelist suites (duel, fox, woke, sheath, city, asc, lord, veil, saint), their pace
scenarios, `guard` checks in integ.

**Next:** the owner playtests the slower pace and the guard numbers; the kit trims wait for the owner's keep lists
(the trims page); the wyrm's deathblow and the black blows' looks are after launch.
