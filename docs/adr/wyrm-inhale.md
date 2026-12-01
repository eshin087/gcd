## ADR-wyrm-inhale — Every mouth-fire move opens on the inhale; the breathing head is tamed; blasts shake by distance (2026-11-30)

- **Context:** the owner, on the Cinder Wyrm: "when hes spitting out the waves of fire his neck and head like twists in
  weird angles and goes into the ground like its digging" (they named the cinder burst, the coughed cones); "give a
  warning or a cue when the dragon is about to do any fire attacks from its mouth so its not random"; "the last phase
  the camera seems to shake too much". Measured: the cinder burst's head swung from its rest 8 m up out to a hero at
  its side in 0.4 s, rolling 870 - 1070°/s about its snout, and its coughs pointed the nose 60° down; the bullet
  patterns' names (ember / cinder / fan) never matched the windup sound's fire test, so they growled, and an ordinary
  (white) tell has no warning sound under the default `?sfx`; phase 3's blasts called the shake 131 times a minute at
  0.3 within 15 m, the camera shaking visibly (trauma > 0.3) 32 % of the time (phase 1: 4 %).
- **Decision:**
  - The inhale (`TUNING.inhale`, ai.js `postRig`, fx.js `inhaleTell`): the moves in `TUNING.inhale.moves` carry
    `mouthFire`; their windup draws heat in the fire field into the jaws from 1.3 - 2.6 m before them, a hot core grows
    in the maw, the throat is lit, and `dragon:windup` carries `{ fire, dur }` so the windup recipe plays the inhale
    for the windup's length. No mouth-fire windup is shorter than `minWindup` 0.6 s in any phase (the cinder spit:
    0.36 → 0.6 in its tuning too).
  - The tamed head (bulletAttacks.js `aimHead`): every pattern aimed at the hero, and the torrent and the rain, aim at
    most AIM_OFF 0.8 rad off the body's facing (the shoulder it holds out over does not swap until the hero is 0.9 rad
    round the other side), come out of rest at 4.5 1/s, keep 1.15 model units of reach and lift as they draw in, look at
    a point at least 2.5 m out and nose-down no further than the line to the hero's chest + 0.12 rad (at most 0.62); the
    cones and the spit swing across at most 4.5 rad/s; the recovery keeps the look out (`tameLook`). The ground breaths
    (Scouring breath, Fire lanes) aim at the ground on purpose and are not tamed.
  - The blast's shake (`TUNING.blastShake`, dragon.js `onExplosion`): 0.2 within 4 m falling to 0.02 at 22 m and none
    past it; a blast within 0.45 s of the last adds a third.
- **Consequences:** integ `wyrmbreathpose` holds the cones and the spit (phases 1 and 3, the hero near / mid / far / at
  either side / behind the shoulder / circling): nothing under 0.35 m, no head roll over 600°/s, no brow flip past 60°,
  no nose more than 45° down while it breathes. The opt-in `shakeprobe` measures the shake per phase (phase 3 now 11 %
  over 0.3, mean trauma² 0.135 → 0.033). Open: the ember torrent still dips its nose ~50° at a hero at its feet and the
  ember rain's recovery snaps round a hero running circles round it (`GCD_MOVES=emberStorm,emberRain` reports them).
