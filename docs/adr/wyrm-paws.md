## ADR-wyrm-paws — The wyrm's paw blows are moved by its body, the paw kept under the chest (2026-12-07)

- **Context:** the owner, on the 16 arm moves filmed for the GLB wyrm (ADR-wyrm-glb): "the left hand angle and bent
  angle looks unnatural" on most of them, and "make sure both arms follow their anatomy correctly when it attacks".
  Two tries were turned down:
  1. An IK fix in the model's foreleg (`glbModel.js` footIK, `?wyrmArms=b`: the elbow held open at 75 degrees or more,
     a lifted paw straightened along its forearm): "no got worse. these dragon arm types can only do up and down stomp
     attacks or a swipe. study the skeleton rig and how the legs look". Removed.
  2. The drake's paw paths kept in front of the shoulder at about its height, the body as before (`?wyrmPaws=b`: the
     rake lifted to (1.6, 1.35, 3.3), the overhead to (1.2, 1.6, 3.3), the scythe wound to the side): "the hand attacks
     still look bad". Removed.
  The study: the GLB foreleg is a cat's or a lizard's (the elbow below, behind and outside the shoulder, ~110
  degrees at rest; the forearm down and forward to a long flat paw), and its wrist sits exactly on the drake's
  (footIK's target), so the drake's motion is what shows. Then the owner marked every kind of paw blow, filmed alone
  (`.moves/pawtypes/`): natural the leap stomp, the quake stomp and the pounce; OK the rear-up ("adjust the leg peak
  angle to not be so high"); bad the claw swipe, the claws left and right, the overhead smash and the jab; the scythe
  and the uppercut could not be judged from that camera.
- **What the natural ones share** (measured on those films, the wrist against the chest in the body's frame:
  `.moves/pawbody.mjs`): the paw never rises above the chest (1.1 - 2.2 m under it), stays on its own side (1.3 m or
  more out), and the height comes from the body: the chest up to 8.7 - 9.3 m in the leap and the pounce, the body
  pitched up 27 degrees in the quake, 47 in the rear-up. In every bad one the paw went 2.0 - 3.4 m above the chest,
  crossed the midline, and the body hardly moved (pitch 9 degrees): a leg lifted like an arm.
- **Decision:** `?wyrmPaws=c` (`tuningMotion.js WYRM_PAWS`, read by `pawTells.js pawsOn`; off by default until the
  owner picks):
  1. **The swipe** (claw, emberRake, the swipe kind): it sits back on its haunches nose-up (pitch -0.32; a planted
     foreleg cannot follow the chest up, so the rig sits the body back, as the rear-up does) and rolls its weight onto
     the standing foreleg (roll 0.18), coiled away from the striking side; the standing forepaw is set back under the
     chest in a calm step (`set`, the forepaws' stride -0.35); the paw rises with the chest and is held out beside it,
     under it (`lift`, in the chest's frame like the rear-up's paws; measured: 1.1 m under the chest at the top). The
     rake starts from there: the body drops forward (pitch 0.2, lower 0.32) and twists into it a little ahead of the
     paw, which rakes out-forward and down to the ground in front of its own shoulder (p2 x 0.85; the aim keeps it on
     its own side, `inner` 0.7). The weight stays on the standing leg through the rake, and the root turns 0.15 rad
     (`turn`) and lunges 0.25 (`lunge`) instead of 0.6 and 0.5: measured headless, the 0.6 turn (~140 deg/s) swung the
     standing paw's spot round at ~35 m/s and the gait scrambled it 5 - 6 m in a 0.13 s step on every rake today (up to
     1.2 m in one frame); the roll swinging back to the other side lifted that shoulder off its paw (reach 1.9). Now
     it takes one 0.18 s step at most (the largest one-frame jump of any paw: swipe 102 -> 49 cm, the rake itself; claw
     combo 120 -> 46; sky hammer 198 -> 84).
  2. **The overhead** (white): sat back further (pitch -0.42, under the rear-up's 47 degrees), the paw raised in front
     under the chest; the body drops (pitch 0.26) and the paw comes straight down on the hero over a low top.
  The scythe, the uppercut, the stomps and the pounce are unchanged. Windups, actives, cues, damage and tells are
  unchanged; the hit spheres stay on the drawn paw.
- **Consequences:** `?wyrmPaws=0` (the default today) keeps the blows before. The jab (`?pawBlue=b`, not in the fight)
  was marked bad and is left as it is. Rejected: an IK that overrides the paw's angle or the elbow's opening (worse);
  paw paths alone with the body still (still bad); copying the drake's paw turn (66 degrees off the model's forearm)
  or its elbow side (a 2 m flip).
