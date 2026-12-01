## ADR-fox-pearl-fire — Wen Yao's Pearl drawn as a ball of his own flame (2026-12-01)

**Context.** A legal review before the game is sold found that Wen Yao stacks the signature marks of one
outside character. Most of those marks stay (his paper selves, the mask, the nine-tailed fox spirit, every
move); the one the review named for change was the Pearl's drawing: a pale blue-white orb with spiral arms
turning round it, shaped in an open palm, with his copies' hands cupping it beside him. The owner asked for
the bare minimum: the drawing only, no change to its size, timing, hit, damage or cue. Reading the code
showed that copies did hold Pearls in four places: the self at his side on the drive (`orbHold`), a thread
from every self's hand during a charge, the Twin's Pearl shaped in its own palm, and two selves lifting the
Moon-Swallowing Pearl (`liftHold`).

**Decision.** A switch, `?foxPearl=` (`thousandFox/look.js` `pearlLook`, the drawings in
`thousandFox/pearlLook.js`), rendered as three options beside the shipped look on one sheet and two synced
video grids (close and at the game camera, real speed and 0.4x). The owner picked **a**, now in `PICKED`:
a ball of his own flame in jade foxfire (the void slot turned to `FIRE_PALETTES.foxfire`), a still ring at
its edge, tongues licking up off it; nothing on it turns, winds or orbits (the charge, the flight, the
drive's streaks, the burst, the great Pearl's corona). With any option on, no self's hands touch a Pearl:
the helpers stand by in their fight stance, the feed runs from a self's chest, the Twin's Pearl hangs in the
air before it. The moves keep the name "Pearl" (a pearl held by a fox is folklore).

The options kept behind the switch: `0` as it shipped before, `b` a folded paper charm that catches and burns
(drawn in the wyrm's fire kind; the names read oddly with it), `c` the shipped ball without its arms in a
warm moon-white (`FIRE_PALETTES.moonWarm`).

**Consequences.** The void slot is shared, so all of his foxfire is jade with the default now (the threads,
the pack bodies' wisps, the marks, the bursts), not only the Pearl: `?foxfire=` still picks the slot's colour
when `?foxPearl=0`. Gameplay is untouched: the fox suite's `looks` scenario plays the four Pearl moves under
every option and checks that the same pearls burst and that no self takes a holding pose under a - c. The
great Pearl still reads mostly as the engine's black charge over his head in every option.
