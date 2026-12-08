- **The diagonal run and the guard into the heavy charge** (2026-12-07, ADR-diag-run, ADR-guard-charge). *Fixed:*
  running diagonally (W+A, W+D), the hero turned his stride onto the way he goes. Before, he ran facing the cursor while
  sliding sideways, his feet skating (`?diagRun=0` before, `a` the hips only). Holding guard and then pressing into the
  heavy, the sword turns the short way, and the charge rises straight out of the guard. Before, the sword spun about a
  turn and the hands dipped to the belly (`?guardCharge=0` before, `a` the roll only).

## What's new
- Running diagonally, gcd now turns and runs the way he is going instead of sliding sideways.
- Going from guard straight into a heavy charge no longer makes the sword spin wildly: the charge rises out of the guard.
