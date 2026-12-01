## ADR-costume-bare-hands — Costume picks: the cloak's travelling wave, the hood's fringe, bare hands (2026-11-30)

- **Context:** the owner picked belt b, stance e and the lean cloak b from rendered sheets and asked for the cloak to
  "lift away from the back and settle", the wave to travel to the hem with the tips staggered, the blond slit at the
  hood's crown fixed with a few strands under the brim, and a glove on both hands. The gloves went through five
  rounds the same day (charcoal, three silver gloves, a bigger fist with a dark wrist, plated power-armour fists,
  a pearl outline, a filled print, a fist remade as a rounded block and a thumb), each turned down: at the game
  camera one hero letter is 11.5 cm (ADR-130), so a fist is about one letter, and a silver hand at the end of a silver
  bracer printed as a stump or a white box whatever its shape. The owner then sent a costume sheet, "gathered cuffs &
  bare hands".
- **Decision:**
  - `?capeWave=0|a|b` (gear/ref11.js `REF11_WAVE`, anim.js): each cloak sheet's bend runs as a chain of four springs
    root → hem, driven by the smoothed acceleration and the chest's yaw rate (`_waveDrive`), each link chasing the one
    above with a gain, laid on the sheet's joints as relative turns; the torn tips swing on seeded phases staggered
    across the hem. The shoulders stay anchored, the motion mostly back and up. Default `a` (the owner's approval).
  - `?fringe=0|a`: the fitted hood's rings narrowed at the face, new fringe and side strands, the body's gold cap
    dropped from the hood's hair list. Default `a`.
  - `?bareHands=0|a` (`REF11_BARE_ID`): the forearm's sleeve runs to the wrist, its folds bunched and fuller above a
    narrow cuff in the trousers' charcoal with scuffs (no bracer); the hands in `bareSkin` (model.js, the skin's part
    with a muted fill and a higher far fill, made only when worn): the free fist fist2's, turned 30° and cocked 10° out
    on its wrist and held 5 cm off the hip (refStance.js reads `REF11_FIST_POSE.out`); the sword hand gripHand's; the
    free hand on the grip gripFist's. Default `a` (the owner: "Yes, ship it"); `0` the silver gloves (`?gloves=`).
  - Every switch keeps the headless suites' build as before (`urlPick`'s headless value).
  - The glove experiments (`?fist=`, `?gauntlet=`, `?fistRead=`, `?handFinish=` and its pearl part, `?fistMake=`) were
    removed: turned down and replaced.
- **Consequences:** a skin hand at the end of a dark sleeve reads by its tone at the game camera, where no silver
  hand did. The sleeve's folds read only up close. A future glove must stand apart from the arm by tone, not shape.
