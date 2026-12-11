## ADR-fore-twist — The Tripo hero's forearm turns continuously, behind `?foreTwist=a` (2026-12-10)

**Context.** The owner's plan of 2026-12-10, step 2: fix the hero's sword arm once, in shared code, measured on the hero
the player sees (ADR-move-checks-game-hero). The Tripo hero's arm is set by `TripoGrip` (`player/tripoClip.js`) after
the pose: `_elbow` puts the elbow where the fist's grip asks, `_wristRoll` turns the glove round the grip and solves the
arm again. Each takes the forearm's turn round its own line as "what is left between it and the hand", the short way round
(-180° .. 180°), capped at `TWIST_MAX` (92°). Measured every frame on the game's hero (a probe on `tripohands.mjs`'s stage):

| take | turns > 30° in one frame | the forearm's turn, travelled | frames at the cap |
|---|---|---|---|
| the light combo, 3.2 s | 33 | 4621° | 107 of 192 |
| the roll | 4 | 465° | 22 of 48 |
| the heavy's release | 4 | 524° | 15 of 48 |

In the first cut the turn the hand asked for passed half a turn, the short way changed side, and the forearm went +92°,
-92°, +92° within three frames (177° a frame) while the elbow jumped 17 then 27 cm. The diagnosis said before that the
forearm never turns and that the arm never opens: both wrong for the Tripo hero (it turns, up to the cap; the elbow opens
to 3° off straight in hit 2), and the 18 cm between gcd.glb's Spine2 and the rig's chest moves the waist seam, not the arm.

**Decision.** `?foreTwist=a` (`TRIPO_FORE_TWIST`): of the three ways round (-1, 0, +1 whole turns) the turn that leaves
the hand the least to bend past the cap, a change of side costing `hyst` (0.8 rad) more, turned from the last frame's
solver pick at most `rate` (25 rad/s). Last frame's pick is the solvers' own (`twNow`), not read back off the forearm,
where the rest hand (`_restHand`) adds its own turn: read back, the two fought and the roll's sword tip whipped (pop
123 → 2937). Default off: today's arm until the owner picks on film.

Tried in the loop (animate-move skill, three loops): the rate cap alone with `hyst` 0.5 chattered 24° a frame in hit 4,
where the hand asks for about half a turn and the elbow's and the glove's solves picked opposite sides; one side a frame
for both solvers stopped that but held the guard at the cap (36 of 48 frames); `hyst` 0.8 alone keeps both right.

**Consequences.** Measured with it on (probe / `moveChecks.mjs . hero --query foreTwist=a`): turns over 30° a frame 33 → 1
(combo), 4 → 0 (roll, release); the combo's travel 4621° → 1915°; the roll's largest one-frame move 3019 → 887 (the
owner's 2026-11-30 "the sword motion from roll to getup doesn't follow"), hit 1's `popIn` 1730 → 1449, the run-cut's
`popMax` 1472 → 1018. Costs: while the turn catches up the hand is left further off the forearm (the glove's cuff
from the sleeve, worst over the combo 9.1 → 11.4 cm, the release 10.4 → 13.6; the wrist tube, ADR-tripo-model-clean,
bridges it), hit 1's `antic` 1.87 → 1.71 m, `shoved` `popMax` 134 → 177. Not touched, found: where the hand asks for
half a turn (hit 4, `straightThrustB`) no forearm can follow and the glove stays 70 - 93° off the forearm; the root is the
pose's blade flat against an elbow that must hang (`ELBOW_HIGH` / `ELBOW_OVER`), the next step. Hit 4's first two
frames fold the elbow 32° → 147° (35 cm a frame) with the Tripo elbow solver off too: the clip's keys, the join that
the checks call `join3to4` `jumpV` 73 cm.
