## ADR-hauler-sheet-body — The Hauler's robot body modelled in Blender after the sheet (2026-12-01)

- **Context:** the owner asked why the boss cannot look identical to the reference sheet
  (`docs/art/hauler-pit-viper/turnarounds-v2/01-robot.png`). Three reasons were given: the game prints every body in
  letters, so it can come close to the sheet but never be a picture of it; the body was built from hand-placed boxes in
  code, which cannot make the sheet's layered, chamfered plates; and every part also has to fold into seven
  vehicles. The recommendation was to model the robot's armour in Blender, and the owner said "Yes, start Blender".
- **Decision:**
  - **The armour is modelled in a headless Blender** (`scripts/blender/hauler_parts.py`, run by
    `node scripts/blender/build-hauler-parts.mjs`; Blender 4.2+). It is built from layered plates: an outline,
    extruded, its face tapered, every edge chamfered with a bmesh bevel. The plates make the pelvis and codpiece, an
    open ribcage of thin chevron ribs over a dark spine, a V chest with layered pectorals, the yellow stripe and the
    number plate, stepped pauldrons, gauntlets that flare at the elbow, thigh shields (the right one striped), pointed
    knees, long shins and armoured boots with their heel thrusters. Each part is modelled in its joint's own space.
    The output is packed vertex data, `src/entities/enemies/hauler/haulerParts.js` (generated; ~3.4k vertices, ~6.4k
    triangles). The paired joints are written once for the left side.
  - **It hangs on the same rig** (`body.js` `sheetArmour`): on the joints that wear armour, the drawn plates replace
    the block body's meshes, and the right side mirrors the left. The joints, the folds, the kits, the head and the
    hurt spheres are unchanged. So every vehicle form and every strike works as before.
  - **The back plates fold into a V** between the shoulder blades, shorter, in the sculpted body's robot pose
    (`fold.js` `SHEET_ROBOT`, `makePoses(sheet)`). Before, they hung down the back as a slab, and seen from the
    front that slab filled the waist the sheet keeps open. Every clip unfolds them from there.
  - **Behind a switch** (`?haulerBody=sheet`; default `box`, the block body) until the owner picks.
- **Consequences:** about 6k more triangles on the boss when the switch is on; the default build and its cost budget are
  unchanged. Next, if the owner keeps the sculpted body: model the head and the vehicles' kits the same way.
