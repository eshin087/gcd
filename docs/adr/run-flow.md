## ADR-run-flow — The run: the sword carried, not swung, and one smooth way into and out of every attack (2026-12-26)

- **Context:** the owner, 2026-12-26: "i dont like how the sword is moving during the run. also see if there's anything else to
  improve gcd's run animation to look good natural high quality and works well in transition to all input options (light, heavy,
  charge heavy while running) afterwards". This reopens their pick of 2026-12-08 (`?runSwing=b`, ADR-run-swing). Measured on him as
  DRAWN (`HeroMotion.present()`: the simulated pose is not what the player sees, ADR-sprint-pose):
  - **The sword.** `b` swings the sword arm as hard as the empty one and ties the blade to its forearm: each stride the fist goes
    83 cm fore and aft, 43 up and down and 41 across him, the elbow flies up behind his back with the point at the ground, then the
    blade whips up past his head: 79° in all, 12° a frame, 19° in a sprint. From the game's camera it goes in behind him and
    comes out again every stride.
  - **The run.** The model's clip does not close: every second stride, where its last frame meets its first, the hips jump 9 cm and
    the free forearm 44°. Its 24 poses a second are joined by straight turns, a corner at each. Its left foot is flat on the
    floor a tenth of a second before the hips come down on it, and skids along with him (7 cm in one frame, 10 in a sprint). His hips
    go 8 cm to the right of his own line. The rules that keep his arms off his coat, thigh and ribs come on within a frame or two.
  - **The ways in.** A heavy or its charge took the running pose over in 3 frames, a light in 5: his chest stood up 25° in one
    frame, his head went 25 cm. With the stick let go just before the press he snapped upright first. HEAVY held out of a sprint is the
    running thrust's until it has been held for 0.3 s: he waited for that with the sword up at his right and a foot in the air, then
    fell into the charge's coil, round behind him, within four frames (the blade 35° in one). On a phone the stick pushed right out is the
    sprint, so that is the charge a player holds on the move.
  - **The ways back.** After the second light the sword hand took the way home through his hip and the blade a full turn past his
    back (the hand 38 cm in one frame, the blade 30°); after the sprint's heavy the blade turned 33° in one.
  - **The guard**, raised out of the run and let go on the move. Going up, the blade turned over 47° in one frame and the free hand jumped
    the last 36 cm onto the grip. Let go, the blade went up to 96° in a frame and that hand 48 cm, his head 20 cm after a short press.
- **Decision:** two switches, each on its own, both as before with no parameter until the owner picks from the films.
  - **`?runSwing=c|d`** (`tripoPose.js` `RUN_SWING`, `tripoClip.js` `_carryArm`): he CARRIES the sword. The fist has a path of its own,
    one smooth swing a stride hung from where the clip holds the shoulder, and the arm is solved to it: the elbow works under a blade that
    stays ahead of him, beside the leg, in sight all through the stride. `c` steady: the fist 60 cm fore and aft, 18 up
    and down, 18 across, the blade level within 9°. `d` livelier: 67, 22 and 19 cm, the blade within 19°. The elbow still bends 66° and
    81° a stride on the test's sampling ("stiff" is under 60: round 1's `a`, which the owner called stiff, 35).
  - **`?runFlow=a`** (`runFlow.js`, the numbers and what each does; read in `tripoClip.js`, `motion/`): the clip's loop closed, its corners
    rounded, the hips centred, each foot held off the floor until the hips are over it; the arms' rules drift on and off; 10, 8 and 9 frames
    for the running pose to become a heavy's, a light's, the sprint light's (the legs of a heavy 5: with the body's 10 he stood
    in the charge with one foot straight behind the other), also when the stick was let go just before the press; a heavy held out of a
    sprint sinks from the thrust into the charge's coil all the while it is held (22 frames; let go before it is a charge, the thrust has
    him back in 7, before it goes); 12 at least for a cut to become the run again, the hand led round the outside of his hip. The guard takes both arms over 0.18 s and gives them
    back as slowly; its own pose, once it is up, is the owner's pick and as it was.
  - **Pictures only.** Where he is, how he faces and what state he is in are the same on every tick, and the blows land on the same
    frames (`runflow`); windups, reach, speeds and damage are untouched. The sword is drawn in the same place while a blow lands,
    but for the first three frames of the sprint's light (within 5 cm: a little of the run is still in it) and the sprint's heavy, tapped
    or held a moment (within 3 cm; where his feet were when he pressed moves it by up to 12, with or without the switch).
- **What it does**, the most any one frame changes, before > with `c` and `a` (`d` in brackets where it differs), as
  `node tests/integration/runFlow.mjs . --table` prints it:

  | | the run | the sprint |
  |---|---|---|
  | the sword's point | 26 > 6 (9) cm | 38 > 9 (13) cm |
  | the blade's rise and fall in a stride | 78 > 18 (38)° | 79 > 18 (38)° |
  | the free hand | 15 > 10 cm | 28 > 15 cm |
  | a foot on the floor, sliding | 6.7 > 3.5 cm | 9.4 > 3.4 cm |

  | | light | heavy | charge | the sprint's light | the sprint's charge |
  |---|---|---|---|---|---|
  | into it, his chest | 15 > 10° | 24 > 8° | 24 > 7° | 18 > 12° | 10 > 7° |
  | into it, his head | 14 > 11 cm | 24 > 14 cm | 24 > 6 cm | 27 > 18 cm | 12 > 8 cm |
  | into it, the blade | | | | | 35 > 15 (14)° |

  | | two lights | heavy | the sprint's heavy |
  |---|---|---|---|
  | back into the run, the sword hand | 37 > 16 cm | 17 > 13 cm | 16 > 18 (19) cm |
  | back into the run, the blade | 30 > 17° | 14 > 7° | 31 > 9° |

  | | the blade | the free hand | his head |
  |---|---|---|---|
  | into the guard | 44 > 17° | 35 > 11 cm | 8 > 6 cm |
  | the guard let go, back into the run | 38 > 18° | 41 > 22 cm | 7 > 5 cm |

- **Tried and dropped:** the running pose held 11 frames into the sprint's light (it was still in the cut as the cut landed); a first `c`
  whose elbow bent 48 - 57° (under `tripohands`' limit for "stiff": the carry was changed, not the limit); the sprint's charge with a fade of 14
  frames instead of 4 (no jump left, but the sword still went up for the thrust, stopped, then turned and came down: two motions, what the owner
  turned down in the standing heavy, ADR-heavy-entry); a blade that trails behind him or lies back along the arm was not built again (turned
  down over ~15 rounds, ADR-229).
- **Consequences:** only the Tripo hero reads either switch; costume 11, the other looks and the headless suites' Wanderer keep their run.
  Locked on he runs in the two-handed hold: `runSwing` does not reach there, `runFlow` does. With no parameter every joint is where it was,
  to the last digit. Held by `runflow` (`tests/integration/runFlow.mjs`: this table, on the drawn pose, each join pressed at the moment of the stride it was
  worst before) and `tripohands`. A little more than before: his body rolls into a turn with him by 14 - 19° in a frame at the most (11 - 9 before)
  because the lean now follows the turn instead of being dropped and taken up again.
