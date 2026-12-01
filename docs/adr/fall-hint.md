## ADR-fall-hint — A falling piece shows where it lands without the red dashes (`?fallHint=`) (2026-12-01)

- **Context:** the owner, on the terrain hazards' falling trees: "get rid of the dotted red lines showing where the
  terrain will fall. it looks really out of place and distracting. think of a more subtle natural way to give a hint".
  The dashes were the world's mark for any boss-felled piece (destructibles.js `_fall`, ADR-107): red strokes down both
  edges of its strip and a row of marks down its middle.
- **Decision:** `?fallHint=strip|a|b|c|d` (destructibles.js `_fallHint`; glyph particles in the alpha pool from the
  hints' own noise, never `rnd`). `a` the crown sheds leaves and twigs that drift down onto where it will lie, the dust
  there stirring as it comes; `b` bark chips and grit rain off the whole trunk onto its line; `c` a gust runs down its
  line (`world.gust`: the grass bends) and dust skims along it; `d` a + c. `strip` keeps the dashes. Default `b` (the owner's pick, ADR-terrain-causes) in the
  browser until the owner picks (shown as a sheet: the same fall frame-stepped at 45 / 75 / 95 %); headless `strip`, so
  the seeded suites draw what they drew. The tell and the flash (combat:tell / combat:flash) are unchanged.
  - Tried and dropped: the crown's shadow darkening the ground: dark letters on the night ground under the canopy did
    not show at all.
- **Consequences:** every boss-felled piece (the wyrm's hurls, the hazards' falls, Halcyon's) takes the hint. `b` reads
  weakest at the game camera.
- **Merged with main's `?fallCue=` (2026-12-01, ADR-saint-cathedral):** a parallel PR took the red strip out on every
  level (`?fallCue=dust`, the owner's pick: a puff at the foot and grit sifting down the strip; `red` brings the strip
  back). The two picks stack: the fall cue draws as on main, and the bark (`?fallHint=b`) peels off the trunk on top of
  it, on its own clock (`b.hintT`) and noise (`hr`). `?fallHint=strip` now means no bark (the red strip is
  `?fallCue=red`). The bark chips' gravity was the wrong sign (the particles add `gravity * dt` to vy): fixed, they
  fall now.
