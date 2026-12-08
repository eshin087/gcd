## 2026-12-07 — The Tripo hero's diagonal run and the guard into the heavy charge (claude/diag-run-charge-5d5112, ADR-diag-run, ADR-guard-charge)

Two things the owner felt in play. First: "when you hold forward and left or forward and right at the same time and you
run diagonally, gcd looks like he's running straight and the run animation looks awkward." Second: "while holding guard
and pressing into heavy charge attack, the sword gets all messed up." Both were filmed and measured, put behind
switches, and shown on one decision page. The owner picked `b` for both, and both are now the default.

- **The diagonal run (`?diagRun=b`, `tripoClip.js` `TripoClip._diag`).**
  - The cause: outside a sprint he faces the cursor. The Tripo model's run clip only runs forward, so on W+A he ran facing
    the cursor while sliding 45° off it, and the planted foot slid 5.4 cm a frame (straight: 1.5).
  - The fix turns the clip's pose onto the way he moves: the whole figure turns, and the head turns 40 % back toward the
    cursor. The angle is eased, capped at 1.3 rad and weighted by the clip's weight.
  - The result: 1.5 cm a frame on the diagonal, the walk 0.4. Straight running, sprinting and backing off are unchanged.
    Gameplay yaw and aim are untouched.
  - `a` turned only the hips. It fixed the feet just as well but twisted the trunk about 27°, which twists the cloak.
- **The guard into the heavy (`?guardCharge=b`, `TripoGrip._carry`, `anim.js` update).**
  - The causes, all at the guard's end:
    1. the swing clip sets the blade's flat at once, a 90° flip from the guard;
    2. the guard's half turn of the sword in the hand (`GUARD_HAND`) unwinds on top of that;
    3. the held press plays Piercing Gale's windup down to the gather at the belly.
  - Measured today: about 310° of roll in 7 frames and a 93 cm drop of the hand.
  - The fix, part one: what is left of the rotation becomes one roll the short way, over 0.15 s, before the arm solver.
  - The fix, part two: a press held from the guard keeps the guard's pose, so the charge rises from it. A tap's windup runs
    from the guard over the time it has left, eased in (u²), and the blow lands on the same frames.
  - `a` was the roll only.
- **Tests:** `tripohands` gained the guard → heavy checks (the roll and the hand per frame, held and tapped) and the
  diagonal's foot slide. Each fails with its switch off.
- **Move sheet:** new moves `runDiag`, `walkDiag`, `sprintDiag` and `guardCharge`.

**Files:** `src/entities/player/tripoPose.js`, `src/entities/player/tripoClip.js`, `src/entities/player/anim.js`,
`scripts/moves/moves.js`, `tests/integration/tripohands.mjs`, `docs/adr/diag-run.md`, `docs/adr/guard-charge.md`,
`docs/adr/tripo-hands-test.md` (the table), `HANDOVER.md`.
**Tested by:** `node tests/integration/tripohands.mjs .`, default and with `--q=guardCharge=0` / `--q=diagRun=0` (each
fails its own checks); the move sheet films `.moves/cmp-diag-b` and `.moves/cmp-gc-b`.
**Next / open:** lowering the guard into the stand still unwinds the half turn over 0.12 s. It was not asked about and is
left as it is. The flat's flip on entry from the guard is fixed only on the Tripo hero; the other looks keep it.
