## ADR-tripo-default — The Tripo segmented look is the game's hero (2026-12-06)

### Context
The Tripo hero (ADR-tripo-hero) was a switch: `?heroLook=tripo`, its fixes behind `?tripoFix=1`. The owner approved its
right arm and hand ("ok this is fixed"), kept `gcd.glb` for the rest of the body, and asked for it to be the game's
hero ("Yes, follow-up PR"). Costume 11 had been the default since 2026-11-28 (ADR-291).

### Decision
- `GAME_LOOK` = `tripo` (gear/looks.js): the look the game starts in when the URL names none. `?heroLook=ref11` is
  costume 11 as it was; `?heroLook=shroud` the Wanderer.
- The fixes are on with it: `TRIPO_FIX` (gear/tripo.js) and `TRIPO_ARM_SEG` (tripoClip.js) read `?tripoFix=` as
  "on unless `0`" in a browser. `?tripoFix=0` is the raw model, `?tripoArm=0` the arm before.
- The headless suites are untouched: no `location` means the fixes stay off and `DEFAULT_LOOK` (`shroud`) is what a
  Player wears, so no seeded fight moves (each extra rig object draws uuids from Math.random).

### Consequences
- Every player sees the Tripo hero; the Lab's OUTFIT row still lists every look.
- Docs that named costume 11 as the default (CLAUDE.md, ARCHITECTURE.md, HANDOVER.md) say the Tripo look now.
- The look is a more expensive rig than costume 11 may be: the perf numbers are in the PR.
