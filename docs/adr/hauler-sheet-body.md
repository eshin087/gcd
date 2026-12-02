## ADR-hauler-sheet-body — The Hauler's robot body after the sheet, modelled in Blender: the sculpted armour picked (2026-12-01)

- **Context:** the owner asked why the boss cannot look identical to its reference. The answer named three reasons:
  - the game prints every body in letters;
  - the body was built from hand-placed boxes in code;
  - its parts also fold into seven vehicles.

  The recommendation was to model it in Blender, and the owner said "Yes, start Blender". Two bodies were made, then
  filmed side by side with the block body, close and from the game camera (`.claude/hauler-review/bodies/`):
  - **B, the sculpted armour.** The block rig dressed in plates modelled in a headless Blender.
  - **C, the robot modelled from scratch.** After the owner asked for it and sent a new six-view sheet
    (`docs/art/hauler-pit-viper/turnarounds-v3/robot-6view.png`), pointing at the blender-full decision (on its own
    branch, not merged yet: agents may use Blender fully).

  The owner picked B: "lets go with b".
- **Decision:**
  - **B is the default body** (`?haulerBody=sheet`, or no parameter).
    - `scripts/blender/hauler_parts.py` (run by `node scripts/blender/build-hauler-parts.mjs`) models layered,
      chamfered plates per joint: outlines extruded, faces tapered, edges bevelled. They make the pelvis and codpiece,
      an open ribcage of thin chevron ribs over a dark spine, a V chest with the stripe and the number plate, stepped
      pauldrons, gauntlets that flare at the elbow, thigh shields (the right one striped), pointed knees, long shins
      and armoured boots with their heel thrusters.
    - `body.js` `sheetArmour` hangs them on the rig's joints in place of the block meshes; the arm is modelled on the
      left and mirrored.
    - The head, the kits, the joints and the folds are the rig's, so every vehicle and strike works as before.
    - Its robot pose folds the back plates into a V between the shoulder blades (`fold.js` `SHEET_ROBOT`). Hanging
      down the back, they filled the waist the sheet keeps open.
  - **The others stay behind the switch:**
    - `?haulerBody=box` is the block body before.
    - `?haulerBody=model` is C. `scripts/blender/hauler_outlines.py` traces the sheet's front and side outlines per
      part, and `scripts/blender/hauler_robot.py` (run by `build-hauler-model.mjs`) models each piece as the exact
      intersection of its two silhouettes, cut into chevron plates over a dark core.
    - C has its own head and the sheet's proportions; its rest pose is exported with it (`haulerModel.js`
      `HAULER_MODEL_POSE`, fold.js `MODEL_ROBOT`). It is hung by `body.js` `modelArmour`, and the vehicles' kits fold
      away inside it.
- **Consequences:**
  - B adds about 4k triangles on screen in the Interchange (`npm run perf`), with no extra draw calls and no
    measurable GPU or script cost. The level cost budget does not count the boss and is unchanged.
  - The face pick (the viper or the cobra) applies to B, which keeps the rig's head.
