## 2026-12-01 — The Hauler's body modelled in Blender (ADR-hauler-sheet-body)

The owner asked why the boss cannot match the reference sheet, then said to start Blender. **Done:** the robot's
armour is modelled in a headless Blender (`scripts/blender/hauler_parts.py` → `haulerParts.js`) from layered,
chamfered plates, and hung on the rig's joints in place of the block body behind `?haulerBody=sheet`.

**Found while matching:** the body looked like a block from the front because of the truck's two back plates, which
hung down the back in the robot form. They have the same width as the waist, so from the front they filled the gap the
sheet keeps open. The sculpted body's robot pose now folds them into a V between the shoulder blades, as on the
sheet's back.

**Verified:** the sheet's front, profile and rear over the game's same views (block body and sculpted body); all seven
vehicle forms with the sculpted body; the cost, glyph and changelog checks.

**Open:** the owner's pick of the default body; the head and the kits are still the code-built ones; the profile is
deeper than the sheet's.
