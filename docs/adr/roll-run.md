## ADR-roll-run — The roll runs out into the stride: the run's pose over the roll's tail (`?rollRun=`) (2026-11-30)

- **Context:** the owner (2026-11-30): "after the roll ends, theres a slight pause before the player enters the
  running animation. make it enter the running animation a bit faster". Measured headless (stick held through a
  roll, fight stance and explore, five directions, from a stand and from a run): the root never stalls (4.6 - 6 m/s
  through the landing, the run's 4.6 after), so the pause is the pose. The roll's keys land in a sliding kneel (the
  pelvis ~0.51 m against the run's ~0.84 - 0.90) at 0.40 s and hold it until `moveAfter` (0.52 s; the state turns
  on the next frame, 0.533 s); the run then cross-faded in over 0.12 s from that frozen kneel. Back in the run's
  band at ~0.63 s, the first gait footfall at ~0.88 s, and the foot planner jumped a foot 0.22 m in one frame at the
  hand-over (the run's own steps are ~0.11 m a frame).
- **Decision:** visual only; the roll's i-frames, `attackAfter`, `rollAfter`, `moveAfter` and its velocity curve
  (gameplay, COMBAT.md) are unchanged. `player/rollRun.js` holds `?rollRun=0|a|b`; with a mode set and the stick
  held, `HeroAnimator._rollRun` builds the run's own pose (`loco`) each frame of the roll's tail and blends it over
  the roll's (a smoothstep over the mode's `[t0, t1]` of the roll's clock), with the gait phase set as the blend
  starts to the feet he lands on (the left planted ahead). When the state lets him run, `play('loco')` takes over
  with what is left of the cross-fade (none once the run is fully in), the roll-rise settle of the blade is skipped
  (the blade is the run's already) and the foot planner picks the feet up mid-stride (the stance foot planted where
  it stands, the swinging one on the cycle). The roll slide's skid dust and sword sparks fade as the run takes over.
  The stick read through a damp (`rate` 14/s); once the blend is `commit` (0.3) in, letting go keeps it, so he stops
  out of the run instead of sinking back into the kneel. Never for the backward roll or the lean roll.
  - `b` (**the owner's pick from side-by-side films at the game camera and a side camera, the default in a page**):
    0.34 - 0.46 s, out of the ball into the stride, the kneel skipped: in the run's band at ~0.47 s (~165 ms
    sooner), the first footfall ~0.62 s, the hand-over's biggest step 0.145 m a frame.
  - `a`: 0.40 - 0.52 s, he rises out of the landing into the stride: ~0.52 s (~115 ms sooner), first footfall
    ~0.70 s, ≤ 0.12 m a frame. Kept as a switch.
  - `0`: the roll before. Kept as a switch; with no `location` (the headless suites) the mode is `0`, so every
    suite's measured motion is unchanged; the integ scenario `rollrun` plays `b` against `0` (sooner by ≥ 0.1 s, no
    step over 0.17 m, the state's frames the same, a stick let go mid-roll settling to the same stand).
- **Consequences:** the same in every direction, fight and explore, from a stand and from a run; a strike, a second
  roll or the guard out of the run's tail moves the hand as much as out of a plain run today (0.47 - 0.55 m a frame
  against 0.57 - 0.61). The roll's own right knee still whips ~0.5 m a frame at 0.38 - 0.43 s (before the hand-over,
  in every mode; left for later, docs/roadmap/2026-11-30-roll-run.md). The pattern (blend the next clip's pose into the current clip's
  tail when the input already says what comes next) is ANIMATION.md's note for any other end-of-move pause.
  - Rejected: shortening `moveAfter` or the roll (a gameplay change the owner did not ask for); a shorter
    cross-fade alone (cuts the kneel to the stride in a pop, the planner's 0.22 m foot jump stays).
