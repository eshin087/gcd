## 2026-12-11 — The log as an ASCII box, the wisp as a small round orb (ui/no-minimap, ADR-log-looks, ADR-wisp-circle)

Two owner picks made on decision pages, in the same PR as the minimap removal (PR 350, held for the owner's approval).

- **The log:** four looks were built (`?logLook=a|b|c|d`); the owner picked B, the frame typed in letters, and asked
  for a better header; of three headers (`?logHead=1|2|3`) they picked 1 (rounded corners, the tab in view in
  capitals). B with header 1 is the default; `?logLook=old` the panel before. `logPanel.js` has a per-look table
  (`LOOK`: panel, tabs, clock, lines, box); the frame is CSS in `hudStyle.js`.
- **The wisp:** "a perfect circle ... with some very subtle halo". The letter font has no round letters at this size,
  so the circle is single `.` dots placed on a true circle on the camera's plane (`_circle` in `presence.js`), in
  720p pixels at the wisp's depth. Sizes were measured on film against the fairy's star: 8 px (r 3.6) was too big,
  the orb at r 1.5 was still too big with its halo unseen, so the default is a 3 px core (smaller than the fairy's
  5 px star) with a brighter halo of dots out at 3.6 px; then "make it smaller": one bright dot (about 1 px lit, 3 px
  with its blur) and a halo of 9 dots at 2.8 px, alpha 0.55 (the halo's radius now in pixels, `abs`). `?wispLook=fairy|ring|old` keep the others.
- **The wisp's flight** ("too fast and like its stuck on him instead of being natural and seeming like its own
  being"): `WISP_DRIFT` (`?wispMove=drift`, the default; `old` the circle before). It keeps a place of its own
  that wanders slowly round him and in and out (0.6-1.05 m), the place following him lazily (2 /s, 4 /s past 1.8 m),
  on a soft spring (k 3.4, damping 0.85) with a slow wander and float instead of the 3-4 Hz flit; no fast spin while
  he strikes; its own moves at 0.6 of their pace with springs no stiffer than 4.5 (a perch it sits on and the
  hero's calls stay tight); no loops or darts while he runs (a dart while running left it metres behind). Filmed
  before / after (idle, run, turn, stop, a hit): its speed relative to him while running 3.1 avg / 16.5 max px a
  frame before, 2.3 / 4.3 after.
- **Out of his way** ("the gcd can never clip through the wisp"): `WISP_CLEAR` (`_clearPath` before its spring,
  `_clearBody` after; `?wispClear=0` off). It slips aside off his path for the next 0.55 s and is never within
  0.45 m of his axis, except sitting on him or at his calls. **Tested by:** `integ.mjs . heroantics` (4c): run at
  it from four ways, the wisp set 1.6 m ahead in his path: nearest 0.67 m (0.09 m with it off).
- The decision-page template now copies the notes in one tap over the home network (an `execCommand` fallback when
  the clipboard API is refused on plain http) and its box has a Copy button.

**Files:** `src/ui/logPanel.js`, `src/ui/hudStyle.js`, `src/entities/player/presence.js`, `HANDOVER.md`.
**Tested by:** `integ` (the HUD and the presence), `glyphcheck`; filmed side by side against the fairy (close at 6x and
as you play).

Next: remove the unpicked log looks (a, c, d, headers 2-3) once the owner has lived with B for a while.
