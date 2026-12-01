## ADR-hauler-fight — The Hauler fights as its own boss on the boss slot, not on the duelist engine (2026-12-01)

- **Context:** the owner, after five forms (truck, jet, tank, helicopter, drill), asked to start the fight. Every
  boss since the wyrm runs on the duelist engine (`enemies/duelist/`), which is built round a human body: a blade
  with a tip and a guard, a guard arc, parry contact on the steel, a lean, the hero's skeleton and animator. The
  Hauler is a 4 m machine of rigid plates that changes shape; none of that fits it.
- **Decision:** `enemies/hauler/boss.js` `HaulerBoss` implements the boss slot's surface directly (ARCHITECTURE.md
  → Levels and the boss slot: name, state, hp, phase, phaseAt, nextPhaseHp, posture, maxPosture, broken,
  hurtSpheres, bodyCircles, position, yaw, object3d, batch, isTargetable, lockPoint, startIntro, takeHit,
  onParried, onExecute / execRange, attackLabel, reset, update, debug), as the wyrm does, and drives the rig
  (hauler.js) with a small brain: walk to the hero, pick a move by phase, range, weight and cooldown. `kind:
  'machine'` (not 'duelist': no human voice; not the wyrm's either).
  - **Moves are data** (`tuning.js` `TUNING.moves`; the attack poses `moves.js` `ACTS`, keyed offsets on the
    robot's joints played by `Hauler.doAct` over the pose). Phase 1: the fists (Haymaker normal; Jab and Hammer
    normal + blue flare; Stomp red, a ring) and the truck's charge (red). Phase 2 adds the tank's twin barrels
    (red, two shells) and the drill's undermining (red: it tunnels to the hero and bursts up under him). Phase 3
    adds the helicopter's rocket salvo (red, six) and the jet's dive (red: it lands on where he stood).
  - **The tells keep COMBAT.md's floors:** combat:tell at every blow's windup start, combat:flash and the shared
    flash (DuelFx.tellFlash) `FLASH` 0.35 s before every impact; the first melee windup 0.85 s, a string's hits
    0.65 s apart. A blow that lands sooner than the cue's lead (a shell) is cued at the muzzle before it fires; a
    projectile with a longer flight is cued in flight.
  - **The vehicles' long tell is the fold, and the fold back is the opening** (`open`: blows x1.5 damage, x1.6
    posture while it unfolds). It can only be posture-broken standing as the robot; broken, it sags to a knee
    and the hero's execution thrust (`onExecute`) reaches it within `execRange`.
  - **The world:** the fists strike what stands where they land (`world.impact`), the truck ploughs through
    pieces in its path (`destructibles.sweep`), shells, rockets, the drill's eruption and the jet's landing are
    blasts (`world.impact` with marks), the drill's tunnel leaves a trail of 'dash' marks, every landing a
    `groundBlow`.
  - It is behind a switch: `?boss=hauler` (main.js; `enemies/hauler/level.js` `withHauler(level)` swaps the boss
    and the lines of whatever level is loaded; dev only, nothing is built without it).
- **Consequences:** no guard, no blade lock, no clash, no streak flurry or deathblow matrix (all duelist
  features); the hero's parry, block, dodge, execution and his sword's hurt-sphere test work as on any boss. Its
  hurt spheres follow the joints into every form (`Hauler.hurtPoints`), so a vehicle is hit where it is drawn. It
  keeps to `dragonBound` on and under the floor; only the fliers leave it, and they land inside it. Not done yet:
  sounds, a cost-budget row and its own arena (it borrows the Ashfall courtyard), the Lab's ability list shows its
  moves through `debug`, an integration suite.
- **Second pass (the owner: "too slow", "guns and missiles", "dont make a phase only have a certain transformation"):**
  every move is open in every phase, weighted by phase; a move runs on its own clock (`rate` by phase) and the folds
  at `foldRate`, while the cue's lead stays real time (a scaled clock converts it: `FLASH x rate`); the robot gained
  an arsenal (an arm cannon, a missile rain) and the jet a strafing pass. Chaining (`chain` by phase) is what makes
  the later phases feel relentless, not shorter windups below the floors.
- **[owner, 2026-12-01: the Hauler's pace]** after the third pass the owner was asked whether to go under COMBAT.md's
  timing floors for this boss and answered "Keep the limits": the first melee windup stays >= 0.7 s in phase 1, a
  string's hits >= 0.45 s apart, every cue 0.35 s before its impact. Its pace comes from fast folds, chaining, the
  thruster dash and the later phases' rates, never from cutting a floor.
