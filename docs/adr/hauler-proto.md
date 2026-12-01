## ADR-hauler-proto — A transforming boss is rigid plates on joints, and the fold only moves joints (2026-12-01)

- **Context:** the owner asked for a big transforming robot boss to replace bosses #2 and #3 (vehicles, a jet,
  "other cool stuff"). Agents' character animation in this game has been weakest where bodies bend (skin, cloth,
  hands); a robot has none of that. The risk is a fold that cheats (parts that appear, vanish or melt), which reads
  cheap.
- **Decision:** the Hauler is built as rigid flat-faceted plates on a joint tree, drawn through the wyrm's art path
  (FLAG.ART, one rigid batch). Each mode is a set of joint values; the fold is data: keyed blend tracks per joint
  group plus additive offset tracks (a hop, a rear-up, knees tucking), Hermite through the keys. No part ever
  appears or disappears: the only hidden moves are the head sinking into the chest, the fists sliding into the
  forearms and the deck's extension sliding out from under the back plates. Each direction is its own clip. It is a
  dev prototype behind `?hauler` until the owner picks it; nothing is built without the switch.
- **Consequences:** new forms are new joint-value sets and clips on the same tree (the jet, v2, was exactly that
  plus a nose cone, two fins and the wheels made movable), but a form whose shape
  the robot's parts cannot make needs plates added for it (and kept hidden inside the others). The robot leans back
  and is drawn taller toward the game camera (as the fox spirit); its truck does not. A fight on it will need the
  usual contracts (tells, hurt spheres, colliders, `breakables`-aware blows, ground marks) and a cost-budget row.
- **v3 (the tank):** the tank is again joint values only, plus one new joint per exhaust stack (the cannon). A
  part that belongs to the hull but hangs off the turret's joint (the skirts on the waist) is turned back by the
  turret's angle round the same axis each frame, so a turret can traverse without re-parenting the tree. Plates
  whose hidden face is out in a vehicle carry that vehicle's detail on it (the back plates' inner ribs: the
  tank's track shoes, the truck's deck), so no part has to appear.
- **v4 (the helicopter):** a spinning part is the same trick as the turret: blades that hang off the waist are turned
  round a hub in the waist's frame after the pose blend, never re-parented. A spin that must hand back to a fold ends
  on a whole turn (an eased run-down to the next multiple of 2 pi), so the fold starts from the pose it expects.
- **v6 (the drill):** a form that needs a part the robot does not have gets it as a new plate hidden inside the body in
  every other form (the drill bit inside the chest, scaled down there and grown as it slides out), as this ADR allowed.
  The owner turned down the beast form (a walking animal): the vehicles stay machines.
