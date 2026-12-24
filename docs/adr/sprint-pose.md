## ADR-sprint-pose — Keep the original stride until a running attack starts (2026-12-24)

**Context**

The Tripo animator advances the run by distance and follows changes of direction.
PR #366 added a second pose before the draw. Its attack clock started the running
light approach on every sprint and repeated 33 source frames while the button
stayed down. The game still computed the original stride underneath. Watching
the simulation alone missed the change.

**Decision**

Use the approved distance-driven sprint by default. Allow a
previous attack or roll to finish its transition first. Save the last visible
pose in actor space so a running light or heavy can start on either leg. Blend
the opening over seven ticks of the existing strike clock. Give a trailing right
boot 5.7 ticks to load into the heavy before its plant.

On abrupt turns the underlying backstep can place an ankle over half a metre
from its previous position in one tick. Limit this handoff using the same
13 m/s threshold as the existing departure solver. Fit the knee within reach,
keep the sole above the floor and restore the original transforms after drawing.

**Consequences**

The owner approved the restored sprint on 2026-12-24. Use `?sprintPose=attack`
to compare the approach from #366. Both versions use the same Quick attacks, Wild Forks, speed,
lock-on, camera and hit logic. The broader `?heroMotion=0` switch also changes
combat and would confound this comparison. The `sprintpose` test checks the
displayed joints, the restored rig and transitions out of the sprint.
