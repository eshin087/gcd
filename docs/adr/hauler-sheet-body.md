## ADR-hauler-sheet-body — The Hauler's robot modelled from scratch in Blender after the sheet (2026-12-01)

- **Context:** the owner asked why the boss cannot look identical to its reference. The answer named three reasons:
  - the game prints every body in letters;
  - the body was built from hand-placed boxes in code;
  - its parts also fold into seven vehicles.

  The recommendation was to model it in Blender, and the owner said "Yes, start Blender". The first try dressed the
  existing block rig in formula-built plates (the legacy `hero_parts.py` way). The owner asked whether it was built
  from scratch, sent a new six-view sheet (`docs/art/hauler-pit-viper/turnarounds-v3/robot-6view.png`) and pointed at
  the blender-full decision (on its own branch, not merged yet: agents may use Blender fully; `hero_parts.py` is not the template). This decision replaces that
  first try.
- **Decision:**
  - **Modelled from the sheet, not from the old body.**
    - `scripts/blender/hauler_outlines.py` traces each part's outline off the sheet's front and side views. It uses
      OpenCV, and its output `hauler_outlines.json` is committed.
    - `scripts/blender/hauler_robot.py` models the robot in Blender from those outlines. Each big piece (head, chest,
      pelvis, pauldron, upper arm, gauntlet, fist, thigh, shin, boot) starts as the exact boolean intersection of its
      two silhouettes, so it fills the sheet's outline from both views.
    - The piece is then cut into chevron plates. Its sharp edges are chamfered into dark under-structure, the sides
      facing the body's middle are dark machinery, and its faces are inset and lifted into armour plates with seams.
    - The sheet's details are built on top: the open ribcage of chevron ribs over a spine, the ball joints, the back's
      V plates, the eyes, the dark mask, and the heel thrusters. The stripes and number plates are projected onto the
      surface they lie on.
    - It runs headless (`node scripts/blender/build-hauler-parts.mjs [--render DIR]`) or in the interactive Blender,
      where it was built against plain front, side and back renders laid over the sheet.
  - **Its proportions are the sheet's.** The joints sit where the sheet's do: longer legs in a wider stance, the arms
    hanging a little forward, the head higher. The rest pose is exported with the model (`HAULER_SHEET_POSE`), and
    fold.js poses the robot from it, so the model and the rig cannot drift apart.
  - **It still transforms.**
    - The model is cut at the rig's joints, each piece written in its joint's space. Every fold, strike and hurt
      sphere works unchanged.
    - The vehicles' kits (wheels, wings, guns, the cab) stay the code-built ones. In the robot they fold away inside
      the body, since the sheet's robot shows none, and every clip unfolds them from there.
  - **Format:** packed per-joint vertex data (`haulerParts.js`, generated). It is not glTF, because a rigid
    transformer needs pieces per joint rather than one skinned mesh, and the game has no glTF loader yet. It hangs on
    the rig through `body.js` `sheetArmour`, and every piece prints through the art path like every character.
  - **Behind a switch** (`?haulerBody=sheet`; default `box`) until the owner picks. The formula-built plates
    (`hauler_parts.py`) are gone.
- **Consequences:**
  - About 12k triangles on the boss when the switch is on. The default build and its cost budget are unchanged; if the
    owner makes it the default, the budget rises on purpose, or the model is lightened first.
  - The plates' finer detail (rivets, the number plates' digits) is below what the letters can print at the game's
    camera; the silhouette and the light and dark plates carry the look.
