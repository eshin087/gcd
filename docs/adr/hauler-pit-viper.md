## ADR-hauler-pit-viper — The Hauler rebuilt as Pit Viper from six turnaround sheets; kits for form-only parts; a battery for the truck and the driller (2026-12-01)

- **Context:** the owner handed over six turnaround sheets (`docs/art/hauler-pit-viper/turnarounds-v2`: the robot
  beside gcd, the truck, the drill, the jet, the tank, the helicopter) and asked for the Hauler rebuilt to them:
  the robot the anchor (its height against gcd in the first view; a pointed head, low shoulders, a narrow segmented
  waist, long athletic limbs, rust armour, graphite joints, a few yellow markings, nothing above either shoulder),
  each vehicle sheet the target for its finished form, the motion of the folds left to us. The truck and the
  driller get working guns and missile launchers (the truck's in two swept armoured housings behind the cab; the
  driller's a central spiral bit, flank guns and deck-mounted housings); the truck's charge, the driller's
  tunnelling, the combat cues and the punish window of the unfold stay.
- **Decision:**
  - **One body, new plates** (`hauler/body.js`, built by `hauler.js`): the joint tree and the fold machinery of
    ADR-hauler-proto are kept (every clip, beat and window keeps its name and timing); the plates are new and the
    palette is Pit Viper's (`parts.js` `HAULER_ART`: rust, dark rust, graphite, black panels, yellow, bronze steel,
    smoked and amber glass, yellow lamps). The paint and wing options (`?haulerPaint`, `?haulerJet`) are gone: the
    sheets decide. The robot: a V chest over four chevron ribs, a pointed face with two swept crests and yellow eye
    slits, low sloping pads, lean forearms and shins, heel thrusters; the number plate on the right breast, the
    yellow stripe across the left, a yellow stripe on the right thigh.
  - **Kits:** what only one or two forms need is its own joint, folded small inside the body (a scale in the
    robot's pose, a number or `[x, y, z]` so a part can telescope along one axis) and deployed late in a fold, stowed
    first out of it: the bumper, the windscreen, the jet's nose, the drill's bit, the guns under the pads, a barrel
    and a rocket face in each forearm, a launcher housing on each back plate (with a lid that opens), a track belt in
    each shin, a fin on each calf, and the hull (the driller's and the tank's armoured shell and track skirts).
    That is how a sheet's shape that the robot's limbs cannot make (the driller's wide hull, the truck's
    housings) is there without widening the robot: the lean silhouette and the scale beside gcd hold.
  - **The battery** (`boss.js` `_battery`, `tuning.js` `convoy` and `grind`, kind `'battery'`, open in every
    phase): it folds into the truck or the driller, faces the hero and creeps in while its twin guns walk rounds
    onto him (normal tells, each round cued in flight; a near hero gets slower rounds so the lead holds), stops,
    opens the housings' lids (`Hauler.lidWant`, the lids swing to it), sends a volley up out of the housings'
    cells to fall round him (red, cued in the fall) and folds back into the robot through the unfold, the opening.
    The robot's own missile rain now leaves from its folded housings on the back.
- **Consequences:** a fold is still the long tell of every form move, and every new projectile keeps the 0.35 s
  cue (measured 0.367 s minimum at a 1/30 s step in phases 1 and 3). A pop audit (every joint's travel per
  1/60 s through the ten folds) shows no snap at any fold's end; the largest moves are mid-fold (the legs thrown
  back in the hop). A check run in review (not in `npm test` yet) walks every clip for a joint that differs between
  its two forms with no weight track (it would snap): none. Seen and left: the red cue's tint zone (the shared flare) dyes the floor round
  a volley's landing spots, as the robot's missile rain already did; the truck is shorter than the sheet's long
  hauler (its length is the legs'); the tank's crests stand up through the turret like antennas.
