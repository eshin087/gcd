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
  5 px star) with a brighter halo of dots out at 3.6 px. `?wispLook=fairy|ring|old` keep the others.
- The decision-page template now copies the notes in one tap over the home network (an `execCommand` fallback when
  the clipboard API is refused on plain http) and its box has a Copy button.

**Files:** `src/ui/logPanel.js`, `src/ui/hudStyle.js`, `src/entities/player/presence.js`, `HANDOVER.md`.
**Tested by:** `integ` (the HUD and the presence), `glyphcheck`; filmed side by side against the fairy (close at 6x and
as you play).

Next: remove the unpicked log looks (a, c, d, headers 2-3) once the owner has lived with B for a while.
