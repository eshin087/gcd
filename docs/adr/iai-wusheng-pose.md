## ADR-iai-wusheng-pose — The iai posed as Lu Wusheng draws (2026-12-08)

**Context.** The owner, 2026-12-08, after the iai took Lu Wusheng's ending (ADR-iai-sheathe): "The iai attack and ending
pose/animation still looks really off from gcd in different angles. Review and mirror lu wusheng boss sheath attack as
that looks good on all angles". Shot from five sides (front, front right, his right, back, left), next to Lu Wusheng's
One Breath (`sheathed/moves.js` SETTLE, CUT_END, resheatheKeys), the hero's iai differed in three places:
- the set: crouched nearly square to the camera, the feet side by side (his: deep and side-on, the right side leading);
- the held finish: the fist at the waist (1.07 m), the arm bent 37 deg, the blade out to the side and behind him
  (-84 to -118 deg off his facing), the legs square, so from his right the blade read as a stub pointing back (his: the
  arm straight at shoulder height, the blade level and forward-right, the body turned through, a long lunge);
- the flick: the point went to the floor (0.01 m) (his: from shoulder height, about 43 deg down).

**Decision.** A new clip, `SWINGS.dbIaiDrawWS` (swings.js), on the W ending's timeline: the same cuts' timing, zip,
sheathe keys and stow. The set sinks deeper with the hips and chest turned to his left and the right foot ahead
(clip-level `rF` / `lF`). The draw rises from the left hip to shoulder height at his right front. The finish holds the
arm almost straight (26 deg) with the grip at 1.13 m, the blade level and forward-right (-48 deg), the body lunging
along the cut. The flick snaps the blade down from there, its point 0.23 m off the floor. `?iaiPose=ws` (deathblow.js
`IAI_POSE`, `setIaiPose`) picks it under the `w` ending. Filmed against today's pose (the player's view, close front
right, his right, front left; real speed and 0.4x); the owner: "yes make the lu wusheng pose the default iai". Default
`ws`; `?iaiPose=0` the pose before.

**Consequences.** This reverses round 5 of the iai's pose ("the finish arm out to his side a little behind the
shoulder"): from his right side that pose hid the blade. Kept from the earlier rounds: both hands on the hilt at the
set, the blade near level with its flat toward his body. Under the other endings (`?iaiEnd=0|a|b|c`) the old pose
still plays. The duel suite's iai (w) check takes the clip from `IAI_POSE`.
