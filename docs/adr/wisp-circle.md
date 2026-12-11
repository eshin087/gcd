## ADR-wisp-circle — The wisp as a small round orb (2026-12-11)

- **Context:** the hero's wisp (the fairy, ADR-319) was a twinkling star with a short trail. The owner, 2026-12-10:
  it "looks like too similar like one of the other background characters like a leaf and not clear its a wisp"; it
  should be "a perfect circle but made in ascii ... with some very subtle halo/aura". A first try in stroke letters
  at 2-3 times the size was "too blocky"; the owner wanted today's size, then picked the orb (a ring with a bright
  middle), "but make it smaller".
- **Decision:** the default wisp is the orb: 8 single `.` dots on a true circle of radius 1.5 px (720p pixels) laid
  on the camera's plane at the wisp's depth, one bright dot in the middle, and 12 very faint dots turning round it
  at 2.2 times the radius. No trail. About 5-6 px across at 720p, the fairy's own size (measured on film). It flies
  as the fairy did (loops, perch, explore, startle; hidden behind his body). `?wispLook=fairy` the star and trail
  before, `ring` the hollow ring (r 2.0), `old` the clump before ADR-319 (`WISP_CIRCLES`, `presence.js`).
- **Consequences:** the f4x6 letter font has no `(` `)` and a tiny glyph blurs, so a circle at this size is made of
  one-pixel dots placed on a circle, not of shaped letters. Its radius is in screen pixels, so it keeps its size on
  screen at any distance.
