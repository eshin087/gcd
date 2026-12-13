## ADR-hero-motion — Separate the visible hero swing from the hit test (2026-12-12)

**Context**

The previous attack poses sometimes moved a hand through the chest or bent the forearm
back across its glove. An attack can be queued before its clock starts. A hit can also
pose the actor again on the same tick. Changing that pose inside a sweep would change
the reach or timing of attacks in existing fights.

**Decision**

- Keep simulation on the original root, clip, sweep and timers. Sample an additional
  track for the equipped hero after combat, using the current phase of each attack.
  Drive the visible line from its edge and use the confirmed impact point briefly
  during a hit. Leave executions, the alternate combo tests and special moves on
  their own controllers.
- Express grip and wrist positions in chest space. Use fixed bone lengths, a moving
  elbow plane, a bounded forearm turn and the glove's fitted attachment points.
  The off hand joins and leaves the grip over time. Give each leg a supporting
  interval during lateral movement, then ease into the first frames of a roll.
- Start a change of direction from the previous drawn step. Hold the takeoff
  position and orientation in the world as the body turns. Measure travel in model
  units and allow a diagonal stride to move in depth. On a stop, start the return from
  the last visible pose. Keep the boots apart while they settle. A second input
  can interrupt this return.
- Carry the feet through the heavy lunge and charged release on the attack
  clock. A contact can hold the chest pose behind the travelling root. Blend
  the ankle targets in model space, then return each foot to the original
  plant as the pose catches up. Footstep cues keep their original timing.
- For a confirmed hit against a sword opponent, allow one adjustment toward
  the drawn body during the first 6 ms of the hold. Keep that angle in the
  existing guide through release so the wrist never chases a moving surface.
  Sample the trail after this step.
- Apply the pose temporarily for the sword contact view and the final draw. A resting
  opponent's edge may turn aside in that view during a step or hit reaction. Attacks
  keep their own poses. Restore the saved transforms in a finally block.
- Keep joint drivers on the simulation clock. Deform cloth and the wrist at the
  final drawn pose, once per draw even if a contact sampled several poses.

**Consequences**

Use `?heroMotion=0` in development to see the previous motion with sword contacts
still enabled. The paths are specific to the current fitted hero. A different rig
needs its own grip calibration. The rendered edge can differ from the reach volume,
especially at maximum range. Capsule and attachment checks cannot rule out cloth
intersections or replace visual review.
