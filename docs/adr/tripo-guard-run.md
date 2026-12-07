## ADR-tripo-guard-run — The Tripo hero's guard, charge and run sword, behind switches (2026-12-07)

- **Context:** the owner, 2026-12-07, of the game's hero (the Tripo segmented look, ADR-tripo-default): "when guarding,
  the cloak, leg, and arm angle and character bent pose looks very off and awkward ... the foot placement looks unnatural
  too. same while heavy charging. while running, the sword movement, animation, and angle looks off and bad". Measured
  headless on the real rig with the browser's switches (and filmed):
  - **The guard:** the chest bowed 24° forward (`refGuard` spX 0.42, set for the old 26 cm crouch) over a crouch of only
    9 cm since ADR-guard-sink, so he folds at the waist and the cloak, hung from the chest, swings out behind him; the
    Tripo arm solver (`tripoClip.js` `_elbow`) winged the sword elbow out level with the hands; the feet those of the
    stand (`?guardFeet=a`), both toes out; the hands up 29 cm in two frames (a 0.08 s cross-fade), the elbow jolting
    10-13 cm/frame².
  - **The charge:** hips 23 cm down on a 91 cm stance with BOTH toes turned out (30° / 23°) and the knees over them (a
    straddle from the front); hips and chest coiled ~52° away and the updraft lifting the cloak out to his right; the
    arm solver pulling the sword elbow from 25 cm out at his side to the middle of his chest (the forearm under the
    hilt, Session 26's "unnatural angle" back); and the 0.3 s gather before it a 21 cm squat (knees ~87°) on the stand's
    feet, the heavy thrust's windup drop made for a wide stance the planted feet have not stepped into.
  - **The run:** the model's own run clip (`?tripoAnim`) swings the sword arm freely (elbow 16-117°) and the hand sits
    on the model's all-but-fixed wrist (`REST_BEND` 0.15), so every stride the blade swings from 70° down (the tip at
    the ground) to 62° up (the tip 1.86 m, over his head), up to 30 cm a frame.
- **Decision:** three URL switches, OFF by default (today's motion), read only on a rig wearing the Tripo model; the
  numbers in `src/entities/player/tripoPose.js`:
  - `?tripoGuard=a`: the chest 12° (spX 0.12 + 0.06 k), the head level, the sword elbow hanging (pole down, the arm
    solver kept 0.2 of the way), the hands up over 0.14 s (the block itself is up at once, as before). `b`: `a`, and
    the feet settle into a fighting base (the right foot back 0.17 m and turned out 40°, the left at the foe): it bends
    the owner's `?guardFeet=a`, offered beside it.
  - `?tripoCharge=a`: the front toe at the foe (5°), the rear turned out (43°), knees over them; the body 0.17 m down,
    not 0.25; a held press's gather 40 % of its drop (eased, so a release into the rest of the windup does not pop);
    the game's sword elbow out at his side (the solver eased off over 0.15 s in the charge); no updraft on the cloak.
    `b`: `a` with half the coil.
  - `?tripoRunSword=a`: the clip's sword arm swings 0.35 as far about its own mean, the blade turned 0.75 of the way to
    a carry forward and down beside the right leg (14° out, 26° down) and the wrist free to 0.8 rad to hold it: the
    blade sways 34° (was 132°), the tip 0.12-0.67 m up, at most 8.6 cm a frame. `b`: the game's own sword arm and
    blade on the clip's legs; measured worse (the blade 1.1 m out at his right side, as the game's run puts it on this
    rig) and not put to the owner.
- **Consequences:** nothing changes for a player until the owner picks; every other look reads none of it. The
  headless suites wear the Wanderer and have no `location`, so they never see a switch. A picked option becomes the
  Tripo look's default in `tripoPose.js` (as `GUARD_SINK_TRIPO` did), and its line goes in `HANDOVER.md`.
