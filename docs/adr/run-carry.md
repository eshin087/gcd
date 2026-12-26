## ADR-run-carry — Carry the sword through the last running step (2026-12-26)

**Context**

The mirrored arm in ADR-run-swing gave the blade the full rise and fall of
the running forearm. Holding heavy from a sprint started an overhead lift,
then swung the sword down as soon as the charge registered. Green flame
letters could stay behind when the draw changed the sword or the camera.

**Decision**

The owner chose Run 03 (`?runSwing=d`). Keep the distance-driven stride
from ADR-sprint-pose. Phase the shoulder, elbow and blade separately on that
stride. Stage the arm and weapon before the draw graph samples the grip.
On a moving heavy, load the lower boot first and draw toward the low charge
until the input resolves. A tap blends back to the existing swing within its
remaining windup. A hold continues from the planted stance.

Project attached flame letters from the displayed blade using the final
camera. Account for the depth offset when centring them in screen cells.
Keep the emitted sparks on their own trajectories.

**Consequences**

The simulation keeps B's mirrored swing and combat clock. The draw restores
the rig and particle buffers afterward. The previous carry and heavy entry
remain at `?runSwing=b`. Use `=c` to keep the new carry with the old entry.
The earlier `=a` and `=0` switches still work. The `runcarry` and `sprintpose`
tests exercise the visible motion, redraws and the restored simulation.
