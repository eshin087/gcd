## 2026-12-01 — Wen Yao's Pearl as fox-fire, no copy's hands on it (claude/legal-wen-yao-05a3ec, ADR-fox-pearl-fire)

Part of the legal pass (one session per boss, the minimum change each). Read how the Pearl is drawn and held:
copies did hold it (the drive's helper cupping it, a thread from every self's hand, the Twin's own Pearl in its
palm, two selves lifting the Moon-Swallowing Pearl). Built `?foxPearl=` (`pearlLook.js`, routed from FoxFx's
Pearl surface; clones.js drops the holding poses and feeds from the chest; pearl.js picks the chest point) with
three options beside the shipped look: a fox-fire, b a burning paper charm, c the ball unspun in warm white.
Showed the owner one stills sheet (five moments, game camera and zoomed 2x) and two synced 2x2 video grids
(close and player's view, real speed then 0.4x; frame-stepped headless Edge with a seeded `Math.random`). A first
take of a and c read fainter than the shipped ball (its arms and white heart carried it): they got a still ring and
a hotter heart. The owner picked **a**: in `PICKED`, the Lab row no longer waits.

Tests: `fox.mjs` all green with the defaults; `looks` gained a check (the four Pearl moves under 0 / a / b / c: the
same pearls burst, no self holds a Pearl under a - c); `duel.mjs fxlooks` green.

Open: every foxfire of his is now jade (one shared palette slot), so the pale blue is gone from the level too;
`?foxfire=` only matters with `?foxPearl=0`. The Moon-Swallowing Pearl still reads mostly as the engine's black
charge. Not pushed: the lead session gathers the five bosses' branches.
