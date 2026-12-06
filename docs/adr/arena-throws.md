## ADR-arena-throws — A charged heavy or a riposte throws a duelist into the set (2026-12-05)

**Context.** The world breaks letter by letter (ADR-107, ADR-132), but a duel never used it: a boss stood where the
hero hit him and a staggering blow moved him 0.7 m. Idea 7 of the fight-feel list was to let the hero's biggest blows
throw the boss into the set, so a pillar or a car at his back is something to fight toward.

**Decision.** `?slam=0|a` (default `a`, the owner's pick; `0` off), in the shared duelist engine (`src/entities/enemies/duelist/slam.js`, numbers
in `DUEL_SLAM`, `duelist/worldTuning.js`; a boss may override them through `T.slam`):

1. The hero marks two blows with `slam` on `takeHit`: the charged cleave (its charge, 0..1; `player._applyHit`) and
   the last blow of every riposte (`deathblowTakeHit`, `riposteTakeHit`, the flurry's riposte cut; 1).
2. `duelist.takeHit` calls `slamStart` after it chose his reaction. He is thrown only if THIS hit put him into a fresh
   `stagger` (his footwork, his recovery, a crushed guard) and he is on the ground: a windup's armour is untouched,
   so no tell, cue or timing floor moves (COMBAT.md).
3. The throw replaces the stagger's own step back: 1.6 m at the least charge to 3 m (the riposte 3 m), eased out over
   0.42 s (`brain._react` → `slamStep`). Each frame the path is swept (`world.destructibles.sweep`, a blunt blow BY THE
   HERO at 1 m, power 1.4..2.6), so a piece he fells falls away from the hero and never hurts him.
4. A crash: a 'slam' floor mark, a 0.07 s hit-stop and a shake (no camera rotation: scrapped 2026-12-02), his body
   jolted forward off the piece, `dragon:stagger`, and his stagger restarts with 0.25 s more (blended in over 0.16 s:
   a hard cut back to the clip's first key popped his sword wrist 27 cm in a frame). A piece that breaks lets him on
   through (0.45 of the rest); one that holds turns him round 0.35 m. His feet leave a 'dash' furrow.

The owner watched both blows on the filmed decision page and picked **both throw** (2026-12-05), then **on by default**
the same day (`PICKED.slam = 'a'`).

**Consequences.** With the switch off nothing of it runs (no record, no world call). Script cost: one sweep a frame
for 0.42 s and one or two floor marks; nothing new is drawn (GPU +0). The duel suite's mock world has no walk edge, so
its bound is 12.5 m; the `slam` scenario sets an edge to reach the courtyard's pillar ring. Review spots
`?show=slam`, `?show=slamRiposte`; films `slam:cleave`, `slam:riposte` (`scripts/moves/moves.js`).
