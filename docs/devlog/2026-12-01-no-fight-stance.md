## 2026-12-01 — No fight stance (player/no-fight-stance, ADR-no-fight-stance)

**What changed.** The owner hates the fight stance: the hero now fights from his stand at ease. `?stance=` in
`refStance.js` (default `ease` in the browser, `fight` headless); the animator's stance block only raises
`fightW` with `fight`; the at-ease actions (pool 1) wait while he is locked on or in a boss fight, unless the Lab
holds him at ease. The Lab's `auto` tip says so. `integ herostance` gained a check: with `ease`, locked on for
8 s, `fightW` stays 0 and no at-ease action plays.

**Proof.** Move sheets (`scripts/moves/sheet.mjs`, idle / combo / guard / dodge) with and without
`?stance=fight`, stacked into one comparison clip; the combo's and the dodge's joint jerks are the same in both,
the guard's rise is longer from the low blade (no spike flagged).

**Next / open.** If the owner wants a touch of readiness back (the blade a little higher in a fight, without the
two-handed hold), it is a small hold of its own behind the same switch. The fight-stance code can be deleted once
the owner is sure.
