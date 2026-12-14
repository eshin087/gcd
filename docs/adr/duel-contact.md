## ADR-duel-contact — Match the visible crossing during an impact pause (2026-12-12)

**Context**

The reach used to decide a hit extends past the model. The actors can also change pose in
the same tick, after the game has reported an impact. A burst placed on the original sweep
can hang between the weapons or float off the end of the visible model.

**Decision**

Keep the existing hit tests and event times. For a sword duel, defer just the crossing burst
until both actors have stepped. Fit the two drawn segments with bounded rotations of the
chest and shoulders, keeping both hands together on a paired grip. Use a short lead on a
straight approach into an actively raised guard. No spark or contact is awarded by the fit.
Use the original burst if the actors separate too far or an incompatible action takes over.

Apply the rotations for rendering and restore them even if drawing fails. A grounded hit
can also turn the recipient's upper body briefly. This adds no scene nodes or extra passes.

Check separation again on the blend out of the crossing. Two clear end poses can overlap
in between. Start each sample at the same held correction scaled by the remaining weight.
If an elbow and the torso trap the incoming edge, also check an arc above and below it.
Keep a hand on its grip throughout and return to the live guard on the final frame.

**Consequences**

The next tick still sees the original poses. Effects that read the combat event keep its
original position. The short fit uses approximate head, torso and arm volumes, so it cannot
guarantee clearance on every outfit. Inspect new rigs in motion. Compare with
`?duelContact=0` in a development build. Disabling the underlying contact mode also
disables this adjustment.
