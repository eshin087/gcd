## 2026-12-05 — A charged heavy or a riposte throws a duelist into the set (claude/arena-throws-413365, ADR-arena-throws)

**Why:** idea 7 of the fight-feel list: let the hero's biggest blows use the breaking world, so a piece of the set at
the boss's back is worth fighting toward.

**What changed:**
- `?slam=a` (on by default, the owner's pick; `?slam=0` off): the charged cleave (1.6-3 m by its charge) and the last blow of the riposte (3 m) throw a
  duelist along the blow. A breakable on the path takes his body as the hero's blunt blow, breaks (he goes on
  through) or holds (he rebounds 0.35 m); a hit-stop, a shake, a floor mark, and his stagger restarts 0.25 s longer.
- Only a blow that already staggered him throws him: no tell or timing floor changes.
- The owner picked "both throw" from the decision page (the cleave and the riposte, each filmed before / after at the
  game camera and close), then asked for it on by default (`PICKED.slam = 'a'`).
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
- The throw's length (3 m) and the bounce were asked on the page; no note yet.
- The wyrm and the Hauler are not duelists: no slam for them.
- With the slam on, Shen Hui's courtyard moves (the bell, the lanterns, Swallow's Return, Severed Pillar) come up less
  in a long duel: the duel suite's three 150 s bot duels had 6 of 81 moves with `?slam=0` and 2 of 77 with it on (181
  pieces down against 164), because the thrown boss breaks the pieces those moves need. The check now holds the slam
  off to measure his AI's choice; whether the courtyard should hold up better is open (three seeds are noisy).
