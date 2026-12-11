## 2026-12-10 — The sword no longer twirls in the idles (player/idle-sword-twirl, ADR-rest-twist-idle)

The owner: the sword twirls randomly while gcd idles, through the different idle animations (after PR 345 fixed the
windmill out of a light swing). A 240 s probe of the game's hero at ease found it in the rest hand (`TripoGrip._restHand`),
not the poses: with `?tripoRest=0` every idle's sword is smooth (13° a frame at worst). Two causes: the rest turn was
kept relative to the elbow solver's forearm, which flips ±92° in a frame, so the sword flipped with it (133° in a frame in
the shoulder carry, 129° in the eight); and where the pose's blade comes near the forearm's line the best turn raced round
the arm at 10 rad/s, rolling the sword (51° a frame).

**Changed.** `REST_TWIST_HOLD` (`?restTwist=0` the rest hand before): the solver's flips (90°+ in a frame) taken back by the
rest turn; the rest turn's rate scaled by how much the turn moves the blade (the candidates' score spread, 0.6 .. 1.2).
Blade's worst step over the 240 s 139° → 25° a frame; eight's roll 72° → 7°; shoulder 51° → 17°. Tried and dropped (the
ADR has the numbers): the whole turn kept continuous (the toss's catch swung 27°), letting the blade go to the pose's out
of reach (a half-turn fade is itself a twirl), a freer wrist, a slower rate.

`scripts/moves/moves.js`: hero moves `idleShoulder`, `idleEight`, `idleToss`, `idleSalute`, `idleStow` (one idle at ease,
by name) for the move sheet; the before/after films were made with `--base . --base-query restTwist=0`.

**Files:** `src/entities/player/tripoClip.js`, `tests/integration/tripohands.mjs`, `scripts/moves/moves.js`,
`docs/adr/rest-twist-idle.md`, `HANDOVER.md`.
**Tested by:** `tripohands` (the sword through the idles: the shoulder carry and the eight; FAIL with `?restTwist=0`), and
its windmill checks of PR 345 still pass.

**Next / open:** the shoulder carry's swing up still rolls ~17° a frame for a few frames (the elbow solver following the
pose's hand); `?foreTwist=a` (pending the owner's pick) is the fix for the solver's flips at their source.
