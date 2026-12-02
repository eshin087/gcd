## ADR-no-fight-stance — No fight stance: he fights from his stand at ease (2026-12-01)

### Context
Since ADR-207 the hero eased into a two-handed fight hold (`HOLDS`, `?hold=`, default `k` since earlier the same
day) whenever he was locked on or a boss fight was on (`FIGHT_STATES`), and his run kept the guard up. Several
rounds of holds were tried (a, e, k, the low guards i/j/n/p/q/r, l). The owner, 2026-12-01: "i really hate the
fight stance. lets just get rid of it and have the non combat stance be the stance during combat".

### Decision
A switch, `?stance=ease|fight` (`refStance.js` `stanceMode` / `setStanceMode`). The game opens with `ease`: the
animator's `fightW` never rises on its own, so the stand, the run and the blends into and out of every move are
the at-ease ones in a fight too. The at-ease antics and rests do not start while he is locked on or in a boss
fight (`HeroAnimator.inFight`), so he never tosses or puts the sword away facing a boss. The fight hold's code,
the holds and `?hold=` stay, behind `?stance=fight`. The headless suites (no `location`) keep `fight`, the stance
their reach, contact and pose checks were measured on; `integ herostance` checks the `ease` mode.

### Consequences
- The Lab's stance row: `auto` is now at ease; `fight` still holds the guard to look at.
- The guard (block) rises from the low blade instead of the hold: a longer way in about 0.13 s (no joint spike
  on the move sheet).
- If the fight stance comes back as the default, the headless default and this ADR change together.
