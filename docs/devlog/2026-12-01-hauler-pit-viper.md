## 2026-12-01 — The Hauler rebuilt as Pit Viper (`enemies/hauler-pit-viper`, ADR-hauler-pit-viper)

The owner handed over six turnaround sheets (`docs/art/hauler-pit-viper/turnarounds-v2`) and asked for the Hauler
rebuilt to them, the robot the anchor, the vehicle sheets the finished forms, the folds designed by us, and guns
and missile launchers on the truck and the driller. **Done:**
- `hauler/body.js` (new): every plate of the robot and the kits (bumper, windscreen, nose, bit, guns, barrels,
  rocket faces, launcher housings with lids, track belts, fins, the hull); `parts.js` the Pit Viper palette.
- `hauler/fold.js`: the six forms' poses against the sheets (the truck's six wheels with yellow hubs and its two
  housings with a valley between them; the driller and the tank on the hull kit with skirts over their tracks;
  the jet's wings swept ~50°; the rotor raised), the kits' tracks in the folds; non-uniform kit scales.
- `hauler/hauler.js`: the body module, kit scales as `[x, y, z]`, lids (`lidWant`), the new points (guns, cells).
  Fixed on the way: the wheel angle read `WHEEL_R.rear` after WHEEL_R became a number: NaN, every wheel vanished.
- `hauler/boss.js` + `tuning.js`: the battery (`convoy` the truck's, `grind` the driller's); the charge and the
  undermining unchanged; the unfold still the opening.
- The showcase lost the paint and wing switches and the truck's stack smoke (the truck has no stacks).

**Verified:** six-view sheets of every form beside the sheets (the robot with gcd); the ten folds filmed at the
fight's fold speed (x2.9) at the game camera and close (real time and half speed); both batteries filmed in the
fight (game camera and close); the cue checker over the battery, the charge, the undermining, the missile rain and
the barrels in phases 1 and 3 (every projectile cued >= 0.367 s before it lands); a pop audit of every joint
through the ten folds; a scratch check that every clip tracks every joint that changes (not in `npm test` yet). Glyph, changed, page and
cost checks pass. Review files: `.claude/hauler-review/pit-viper/` in the main checkout.

**Open:** the owner's verdict on the look and the folds; the truck is shorter than the sheet's; the red cue's
tint zone dyes the floor under a volley (the shared flare, as the missile rain did); sounds; an integration suite.
