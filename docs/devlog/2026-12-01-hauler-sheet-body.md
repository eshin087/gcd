## 2026-12-01 — The Hauler's robot modelled from scratch in Blender (ADR-hauler-sheet-body)

The owner asked why the boss cannot match its reference, then said to start Blender. **First try:** formula-built
plates on the old block rig (a headless script, the legacy hero_parts.py way). The owner asked whether it was built
from scratch, sent a new six-view sheet and pointed at the blender-full decision (its own branch). **Redone from scratch:**
- `hauler_outlines.py` traces each part off the sheet's front and side views.
- `hauler_robot.py` models the robot in Blender from them: silhouette intersections cut into chevron plates over a dark
  core, plus the sheet's details.
- The joints are moved to the sheet's proportions (long legs, a wide stance). The vehicles' kits fold away inside the
  robot.

It was built in the interactive Blender (MCP), with plain front, side and back renders laid over the sheet after each
pass. Four passes:
1. Outlines traced as-is: banded steps.
2. Smoothed outlines.
3. Plates cut over a dark core.
4. Chevron cuts.

**Verified:** the sheet's front, profile and rear over the in-game print (modelled vs block body); all seven vehicle
forms; the cost, glyph, world, whiff and boss-motion checks.

**Open:**
- The owner's pick of the default body.
- About 12k triangles: lighten it before it becomes the default.
- The Viper or Cobra face pick now only matters for the block body (the model has its own head, after the sheet).
