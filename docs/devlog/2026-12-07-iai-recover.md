## 2026-12-07 — The iai lets go of gcd when its effect ends (combat/iai-recover, ADR-deathblow-moves)

**Why:** the owner: "when isai happens, theres too much of a delay where gcd is frozen and the player can't move gcd".
Measured (a scratch probe stepping the page): the hero was free 3.48 s after the iai's last cut, today's deathblow
0.12 s after its tail began. Of the 3.48 s, ~1.5 s are the kill hold and the burst's slow-motion (`lanceSlow`, the
same for both sets, part of the approved ending); the rest was the attack's own recovery: its clock (game time) ran
at `IAI.stillScale` (0.04) through the stillness, so after the last cut it still had ~2 s of `IAI.after` and the
cut gaps to run.

**What changed:**
- `tickIai` (deathblow.js): at the last cut the attack's clock skips to the clip's home ease (`dbIaiDraw` holds its
  finish until `home: 0.85`, so nothing pops): `IAI.free` (0.15) of the recovery is left, which is past
  `TUNE.moveCancel`, so the stick takes over the moment the slow-motion ends; with no input he stands at rest 0.3 s
  later. His iframes are capped to match.
- Round 2 (the owner: "still too slow"): the lance's slow-motion after the burst, [1.1 s, 0.34], was min-merged
  (`game.hitstop`) with the kill hold's 0.03 still running, so the world and gcd stood near still for 1.1 s. For the
  iai it is now `IAI_SLOW` (killLance.js, [0.3 s, 0.45]), SET by killFrame.js, not merged: from the last cut he runs
  after 0.42 s (the freeze on the burst), slowed for 0.3 s, then at full speed (round 1: 1.5 s; main: 3.5 s). The
  beam out of his back fades in about half the time (the world no longer holds while it plays). Today's deathblow
  keeps its slow-motion.

**Files:** src/entities/player/deathblow.js, src/combat/killLance.js, src/combat/killFrame.js, tests/integration/duel.mjs.

**Tested by:** `node tests/integration/duel.mjs . deathblow`, (sets): every set is free soon after its last blow's
freezes (locked 0.30 s for the iai, 0.12 s for today's, outside the world's freezes; bound 0.45 s).

**Next:** the five new deathblow combos the owner picked (phantom steps first).
