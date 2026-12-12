## ADR-wisp-circle — The wisp as a small round orb (2026-12-11)

- **Context:** the hero's wisp (the fairy, ADR-319) was a twinkling star with a short trail. The owner, 2026-12-10:
  it "looks like too similar like one of the other background characters like a leaf and not clear its a wisp"; it
  should be "a perfect circle but made in ascii ... with some very subtle halo/aura". A first try in stroke letters
  at 2-3 times the size was "too blocky"; the owner wanted today's size, then picked the orb (a ring with a bright
  middle), "but make it smaller", then "still too big ... the faint halo around it isn't visible".
- **Decision:** the default wisp is the orb: a bright round core about 3 px across at 720p (one `.` dot and four
  round it at 0.6 px, laid on the camera's plane at the wisp's depth), smaller than the fairy's 5 px star (measured
  on film), and a faint lavender halo of 12 dots turning round it at 3.6 px, alpha 0.6. No trail. It flies
  as the fairy did (loops, perch, explore, startle; hidden behind his body). `?wispLook=fairy` the star and trail
  before, `ring` the hollow ring (r 2.0), `old` the clump before ADR-319 (`WISP_CIRCLES`, `presence.js`).
- **Then (2026-12-11):** "make it smaller", and the flight "too fast and like its stuck on him": the core is one
  bright dot and the halo 9 dots at 2.8 px (alpha 0.55); it drifts (`WISP_DRIFT`, `?wispMove=old` the circle
  before): a place of its own near him wandering slowly round him and in and out, following him lazily on a soft
  spring, a slow wander and float in place of the flit, its own moves at 0.6 pace, none of the loops or darts while
  he runs.
- **Then (2026-12-11):** "make it so the gcd can never clip through the wisp ... get out of its way if gcd is going
  to run through it" (`WISP_CLEAR`, `?wispClear=0` off): where his path for the next 0.55 s passes within 0.6 m of
  it, its target is set 0.75 m aside of the path (to the side it is on) and it starts aside at once (up to 5 m/s; its
  soft spring alone is too slow for a run); after its spring it is pushed out to 0.45 m of his axis, its speed into
  him dropped. Not while it sits on him or answers his calls, where it is meant to touch him.
- **Consequences:** the f4x6 letter font has no `(` `)` and a tiny glyph blurs, so a circle at this size is made of
  one-pixel dots placed on a circle, not of shaped letters; below about 6 px a ring of dots cannot stay hollow, so
  the orb is a filled dot and the halo carries the circle. Its radius is in screen pixels, so it keeps its size on
  screen at any distance.
