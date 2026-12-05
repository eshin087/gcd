## 2026-12-04 — The death blow's kill frame, the dash-through and the hit looks (combat/kill-frame, ADR-kill-frame)

**What changed.** After the owner's Unity reference clip: the death blow (`?killfx=a|b`) opens the boss
with a steel cut and spurts of his blood, then 8 impact frames (paper with ink fighters, black, red) on
the real clock; `b` has one dark flash instead of two. Round 1 (a crimson starburst and long streaks) was
judged too messy and big; this is round 2 after those notes. Also behind switches to try: the killing
press as a dash-through thrust (`?killMove=a`), a small starburst and rings on big hits (`?bigHit=a`),
fire and cyan crescents on landed cuts (`?crescent=a`). All off by default; Lab streak row buttons
`killfx`, `killMove`, `bigHit`, `crescent`.

**Round 3.** The owner meant the DEATHBLOW (a perfect parry of a blue blow), not the boss's death:
`?killAt=parry` (the default of the switch) plays the impact frames at that parry with steel sparks; `finisher`
on the deathblow's last blow with blood; `death` round 2's moment. They liked the burst on big hits: four more
looks, `?bigHit=b|c|d|e` (`BURSTS`).

**Files:** `src/combat/killFrame.js` (new), `src/combat/refHits.js` (new), `src/render/pipeline.js` (the
`uKill` block in the final pass), `src/render/fireField.js` (`paletteOf`), `src/ui/tells.js` (built and
stepped there), `src/entities/player/player.js` (`_tryKillDash`, the kill dash's hit and pass-through),
`src/dev/lab.js`, docs (ARCHITECTURE, STYLE).

**Tested by:** `node tests/integration/duel.mjs . killframe` (the frames in order for a and b, the palette
lent and given back, nothing with the switch off; the dash fires only with its switch, kills, ends past
him; the hit looks only with their switches and never on a guarded blow). Films: the owner's decision
page, round 2 (today vs new, player view and close, real speed and 0.4x).

**Next.** The owner picks a / b, and whether the dash, burst and crescents stay; the picks become the
defaults, a HANDOVER line, and STYLE's exception if the impact frames ship.
