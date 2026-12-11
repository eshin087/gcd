- **The sword no longer twirls in the idles** (2026-12-10, ADR-rest-twist-idle). *Fixed:* standing at ease, the hero's
  sword spun round in his hand through the idle tricks (the carry on the shoulder, the figure-eight, the toss's catch,
  the put-away): the hand at rest (`TripoGrip._restHand`) kept its forearm turn relative to an elbow solver that flips half
  a turn in a frame, and raced its turn round the arm where it barely moved the blade. The blade's worst turn in a frame
  over 240 s of idles 139° → 25°; the figure-eight's roll 72° → 7°. `?restTwist=0`: as before.

## What's new
- Fixed: gcd's sword no longer twirls or snaps round in his hand during the idle tricks.
