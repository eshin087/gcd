## ADR-wyrm-polish — Vaelgrim's polish pass: tail, hind legs, jaws' fire and swat wrist, drawn only (2026-12-11)

- **Context:** the owner's brief named eight faults in the Cinder Wyrm's GLB model at play: the tail, the hind legs,
  the fire leaving the mouth, the warning smoke, the swat's wrist, the bites, the wings and the leap slam. Eight
  agents built one switch each (`polish/<name>.js`), every option filmed close and from the player's view on two
  decision pages (rounds 1-3).
- **Decision:** the owner's picks ship as defaults, each behind its switch (`0` = the wyrm before):
  - `?tailFlow=b`: an open curve that sways with the hips, a smooth whip, no hooked tip, a slow dog's wag at rest
    (`a` the curve without the wag, `c` b with a lift; round 2: "Keep the RIGHT: do b").
  - `?wyrmHind=a`: the hind legs carry the weight (rock and re-plant standing, crouch and push in the bites and swats,
    hop round the tail spin).
  - `?fireMouth=a`: the fire builds inside the jaws through the windup and is pulled out of them (a core, a thread of
    heat, the shot growing as it leaves).
  - `?clawWrist=a`: the swat's paw no longer folds limp under the landing (`b` also eases the landing).
  Turned down: the bites' neck (`biteNeck`), the wings' fold (`wingFold`) and the leap's arc (`leapArc`) in round 1;
  the warning smoke in round 3 (b scattered; c / d set aside: "lets scrap the smoke change, we'll worry about it
  later"; the code is on the local branch `wp/smoke-scrapped`).
- **Consequences:** every kept piece is DRAWN ONLY: laid on the joints just before the GLB reads them, or heat in the
  fire field with its own random stream, so no hit sphere, cue, launch time or seeded fight moves (integ's
  `tailflow` and `mouthfire` scenarios, and the full `integ` suite, hold it). The warning smoke is as before.
