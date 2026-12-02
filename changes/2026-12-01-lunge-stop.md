- **The light attack stops at fighting range** (2026-12-01, ADR-lunge-stop). *Fixed:* a swing's step no longer
  carries the hero into a boss standing close: it stops 1 m off the boss's body (less step, or none, when he is
  already that close); out of range the step and the step-in assist are as before, and the blows land as often.
  *Added:* `?lungeStop=0|a|b` (`0` the step taken whole as before, `a` 1.0 m the default, `b` 1.4 m).

## What's new
- Light attacks no longer push gcd into the boss when he is already close: he holds a fighting distance and keeps cutting.
