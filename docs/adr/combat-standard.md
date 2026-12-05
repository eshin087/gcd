## ADR-combat-standard — One combat standard for every boss (2026-12-04)

**Context.** Phase 1 of the ship plan audited every move of every boss (11 bosses, 365 moves, read through the game's
own realisers). The tells and answers already meant the same thing everywhere; the speed did not. Eight bosses cued a
blow 0.26 - 0.30 s before it landed (about one human reaction time: the player saw the glint already late), seven had
phase-1 first blows under 0.7 s (53 moves), seven had string blows under 0.45 s apart (41 moves). COMBAT.md and
HANDOVER disagreed on which bosses were exempt. The owner answered seven decisions on the audit page: the cue to 0.35 s
on all eight; the floors on every boss, Wen Yao too; keep the quick jab as the one fast move; the wyrm's own deathblow
after launch; one black blow in every fight; approve the kit shape and see the trims first; the guard with stakes
(ADR-guard-stakes).

**Decision.**
- Every boss's `flashLead` is 0.35. `cueBeat` (duelist/realise.js) cues every realised beat: never before the move's
  start, in a string never sooner than 0.05 s after the blow before it lands (the cue may come during the last blow's
  follow-through; before, it waited for the next beat's own windup to start, which held a 0.45 s string's cue to
  ~0.30 s), and the tell never after the cue.
- The readable pace is on for every duelist. The four bosses with their own pace.js (Tian Lei, Varr Nihil: on already;
  Halcyon, Lu Wusheng: switched on, `?halPace=0` / `?sheathPace=0` give back the owner's earlier fast picks) keep it;
  the other four (Shen Hui, Wen Yao, Xin Yi, Bai Wuji) get the shared one (`makeRealise`'s `pace`, `?pace=0`). The
  hold is computed from what each realisation drew, so a held tell's hold counts toward it.
- The exceptions: quick blows (cue with the tell), counters, flurries, transitions, spell beats, and Tian Lei's run-in
  blows (ADR-248: the run is the tell; a hold inside the dash slowed it).
- Black blows for the three fights that had none: Bai Wuji's Axe Heel, Anselm's Long Walk, the Hauler's Stomp (a
  1.45 s charge; the Hauler's knee is held up 0.4 s longer, and he emits `combat:charge` for the blackout).
- `tests/integration/standard.mjs` (task `standard`) holds it: every folder under src/entities/enemies must be listed,
  every boss's lead ≥ 0.35, first blows ≥ 0.7 s in phase 1, gaps ≥ 0.45 s, cues ≥ 0.35 s, quick moves one white blow.

**Consequences.** Every fight is slower to read and as fast to swing: a held cocked pose before the strike, then the
strike at its old speed. The pressure meters (`duel.mjs . pace` and the like) were tuned at the old speeds and are
re-read. The kit trims (decision 6) wait for the owner's keep lists. How a black blow looks is the boss-effects
phase's. The wyrm's deathblow is on docs/AFTER-LAUNCH.md.
