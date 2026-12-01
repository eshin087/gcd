## ADR-guard-hands — The fight guard fixed: chest square, fists ahead and to the right, the point at the throat (2026-12-01)

- **Context:** the owner, of E (the coiled middle guard, their pick of 2026-11-30) from the game camera with the hero
  turned to his right: "this does not look like an anatomically, natural, and good looking pose of the combat guard.
  fix the hands and sword angle placement". Measured at that camera: E's right elbow sat on his centre line before his
  chest (the upper arm across him), both fists low against his belly, hidden from behind and above by the hood and
  shoulders, so the blade read as growing out of his right shoulder; and the blade pointed 11° out to his right of the
  foe.
- **Decision:** two holds on E's legs and feet, filmed (a close orbit, the player view facing four ways, real and half
  speed, stills in the ASCII look and solid shading), and the owner picked **K** as the default in a browser:
  - `k` (`refStance.js` `HOLDS.k`): the chest squared to the foe (`spY` -0.55, so the free hand reaches the pommel), the
    fists a hand ahead of his belly and to the right of it, the right elbow down and out by the ribs (the arms a
    triangle), the blade on his centre line about 14° up in the world, the point at the foe's throat.
  - `l`: K's body and arms with the fists at the right hip, the blade forward and down across to the centre, the point
    at the knee. Kept behind `?hold=l` (to try).
  - `?hold=e` keeps the guard before; the headless suites keep A (`HOLD_DEFAULT`), so no reach or contact number moves.
  - `REF_HOLD=<id>` (integ.mjs `heroref`) measures any hold with the pose checks: K passes (sword wrist 53° of 60°,
    elbows, the blade clear of body and arms, the free hand on the grip, no pops into the stance); L too (wrist 30°).
- **Consequences:** from the high camera behind, the fists show at his right side and the blade runs out from them.
  A fight hold must be judged at the game camera from behind and turned, not only from the side: the hood and
  shoulders hide anything held close and low.
