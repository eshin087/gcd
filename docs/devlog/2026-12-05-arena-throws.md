## 2026-12-05 — A charged heavy or a riposte throws a duelist into the set (claude/arena-throws-413365, ADR-arena-throws)

**Why:** idea 7 of the fight-feel list: let the hero's biggest blows use the breaking world, so a piece of the set at
the boss's back is worth fighting toward.

**What changed:**
- `?slam=a` (default off): the charged cleave (1.6-3 m by its charge) and the last blow of the riposte (3 m) throw a
  duelist along the blow. A breakable on the path takes his body as the hero's blunt blow, breaks (he goes on
  through) or holds (he rebounds 0.35 m); a hit-stop, a shake, a floor mark, and his stagger restarts 0.25 s longer.
- Only a blow that already staggered him throws him: no tell or timing floor changes.
- The owner picked "both throw" from the decision page (the cleave and the riposte, each filmed before / after at the
  game camera and close). The default stays off until they say.
- Review spots: `?show=slam` (the dummy with the nearest tall piece at his back) and `?show=slamRiposte` (his blue
  blow parried, the planted combo's last blow throws him). Films: `slam:cleave`, `slam:riposte`.

**Files:** `src/entities/enemies/duelist/slam.js` (new), `duelist.js` (`takeHit` → `slamStart`), `brain.js`
(`_react` → `slamStep`, the reaction's `extra`), `worldTuning.js` (`DUEL_SLAM`), `player/player.js`, `deathblow.js`,
`riposteCut.js`, `flurry.js` (the blows carry `slam`), `dev/labLooks.js` (row `slam`), `dev/training.js`
(`SLAM_DUMMY`, `SLAM_RIPOSTE`), `scripts/moves/moves.js`, `tests/integration/duel.mjs`, COMBAT.md, ARCHITECTURE.md,
HANDOVER.md, `docs/adr/arena-throws.md`.

**Tested by:** `node tests/integration/duel.mjs . slam` (off: no throw, the pillar untouched; on: thrown 3.3 m in the
open with a furrow, a crash that breaks a courtyard pillar, the stagger restarted with 0.25 s more, a riposte's throw,
no throw out of a windup); `npm test -- --only duel,lord,...`.

**Next / open:**
- On by default? The owner's call.
- The throw's length (3 m) and the bounce were asked on the page; no note yet.
- The wyrm and the Hauler are not duelists: no slam for them.
