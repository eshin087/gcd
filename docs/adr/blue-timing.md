## ADR-blue-timing — The wyrm's blue blows: parried from their flash, a longer stop at the top, light gathering in the striking part; its swing reshaped in time (`?blueTiming=`, `?wyrmSwing=`) (2026-12-01)

- **Context:** the owner: "the dragon blue warning attacks are too quick or the tells aren't good enough ... i have a
  hard time doing a perfect parry. also make the dragon swing look natural and have it come to a smooth slow transition
  instead of 1 quick swoop from a to z". Measured: a blue blow of a string winds up 0.55 - 0.65 s in phase 1 (x0.7 in
  phase 3: ~0.39 - 0.45 s), its held cock (ADR-223) 0.18 s; its flash comes flashLead 0.35 s before the impact while
  every parry is perfect within DEFENSE.parryWindow 0.22 s (ADR-279): a press on the flash was 0.13 s early, and the
  only blue signal before the flash was the pose. They picked: the flash is the press moment, a pause at the top, a
  glow on the striking part, both swing styles filmed, all its melee swings.
- **Decision:**
  - `?blueTiming=0|a` (tuningMotion.js `BLUE_TIMING`; `a` the browser's default, headless `0`): a blue blow of the wyrm's
    body carries `parryWindow` 0.38 s (`takeHit`'s new optional field, every press inside it perfect): pressed from
    its flash on, it is parried. The flash itself is not moved: moved into the 0.22 s window, a press that REACTS to
    it (~0.15 - 0.25 s later) would have landed late. Its held cock lasts 0.32 s (0.18 before). Light gathers into the
    striking part from the windup's start (a quarter lit) to the flash: white letters streaming in on a circle in the
    screen's plane, a heart that grows and brightens, the blue dye round it (DuelFx `gather`, ai.js `_blueGlow`; the
    black charge's inverse).
  - `?wyrmSwing=0|a|b` (`swingWindup` / `swingRecover`): the string's hit kinds pose from a windup u and settle from a
    recovery u, reshaped in time (the strike's active frames and every impact and cue untouched). `a` wind-back, pause,
    strike: the windup rises fast and decelerates into the cock (ease-out cubic), the follow-through lingers then
    settles (smoothstep). `b` an even arc: smootherstep windup, the same settle. `a` the browser's default until the
    owner picks from the films (close side view and the game camera; before / a / b; the claw combo and the rending
    flurry).
  - The owner's picks from the films (2026-12-01, "b with no glow"): `?wyrmSwing=b` the browser's default; the gathering
    light kept behind `?blueGlow=1`, off by default (the window and the hold stay on with `?blueTiming=a`).
- **Consequences:** integ `bluetiming`: a press on the blue flash parries the bite perfectly with `a` and is hit with
  `0`; the blue hit's windup is longer by the hold; the swing curves run 0 -> 1 monotonically. Headless defaults `0`, so
  the seeded fights, the pace meters and their parry bots are as before. Open: the pace of a string with `a` is ~0.14 s
  longer per blue hit; the play-feel of the 0.38 s window.
