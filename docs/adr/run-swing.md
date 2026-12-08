## ADR-run-swing — The Tripo hero's sword arm swings front and back like his free arm as he runs (2026-12-08)

- **Context:** the owner, 2026-12-08: "i don't like how the sword moves left and right left and right while gcd is
  running, especially while running down towards the camera. the sword should be moving front and back based on the arm
  motions of the running animation. lets edit it to make it look natural and cool when he runs with the sword". Measured
  headless (the run straight ahead, body axes; `?tripoRunSword=a`, ADR-tripo-guard-run, is on): each stride the sword
  hand swung 48 cm fore and aft and 26 cm across him, because the model's run clip swings its arms across the chest and
  its chest twists ±16° a stride; the blade's heading turned 14° side to side and its point 34 cm. The move sheet gained
  `runDown` (the run toward the camera, facing it) to film it from the owner's side.
- **Decision:** `?runSwing=a|b` (`tripoPose.js` `RUN_SWING`, `tripoClip.js` `TripoClip`), **`b` by default, the owner's
  pick 2026-12-08** on a decision page over `a` (`?runSwing=0` the swing before).
  - `a` the pendulum (round 1, the owner's first pick): of each sword-arm joint's swing about its mean only the turn
    round the side-to-side axis is kept, the upper arm turned back against the chest's twist, the blade pitched with the
    upper arm and held rigid in the fist. The wrist's side-to-side 24 cm became 6. The owner: "the right hand arm and
    forearm in the front view angle and animation is stiff and looks unnatural. the left arm motion and animation looks
    natural so try to get the right arm to move like that": its elbow bent only 41° .. 57° a stride, the free one 20° .. 90°.
  - `b` (round 2): the sword arm plays the clip's free arm's own motion, mirrored, a quarter cycle on (the two arms match
    best there), at 0.7 of its swing (upper arm and elbow); the blade's carry pitches with the forearm (0.7 of its swing
    about a running mean, never lower than 55° below level, the carry raised 12°), its heading held. The elbow bends
    15° .. 77°, the fist rises and falls 34 cm, the blade's heading stays within 8° and pitches 48° below .. 40° above
    level; its point keeps 14 cm off the ground at the lowest (13 before); the glove sits 27° off its forearm at most
    (`tripohands` limit 35; `a` 25, before 20). The trade-off the owner accepted: like the free hand, the sword hand comes
    in across him as the arm swings forward (the wrist 33 cm side to side; `a` 6, before 24), the blade carried with it
    without turning.
  - Tried and dropped (notes in `tripoPose.js`): the free arm's full swing (the glove 52° off its forearm and the blade
    flipped back: the wrist cannot hold a sword on a forearm swinging ~140°); the arm held against the chest's twist
    (across him 48 cm, worse); a third of the swing across him (no gain: the elbow's hinge brings the fist in as it
    bends); the elbow flared out to keep the fist on a line (the blade swung 35° and popped 23° in two frames); the blade
    pitched with the upper arm (stood the point on the ground); the blade lagging the arm 0.07 s (as `a` at the game
    camera).
- **Consequences:** only the Tripo hero's run clip reads it (the walk mixes in by the clip's own weight); costume 11, the
  other looks and the headless suites' Wanderer keep their run; the sprint and the attacks are untouched. Held by
  `tripohands` (ADR-tripo-hands-test): running straight, the blade turns ≤ 12° left and right a stride (b 7.3, `=0` 17.8)
  and the sword elbow bends ≥ 60° a stride (b 84, `=0` 39, `a` 35; the test's own sampling).
