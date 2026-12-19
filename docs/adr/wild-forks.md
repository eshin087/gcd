## ADR-wild-forks — Quick sword attacks and Wild Forks (2026-12-18)

**Context**

The equipped sword follows a different path after the two hands, coat and
feet have been fitted for the draw. The old ending slash could point away
from that path. A planar spark on the forward thrust could also disappear
edge-on.

**Decision**

Use the Quick cadence with the default Tripo hero and combo A. Set each
light's windup from the pose span and its advance in 60 Hz ticks. After
any light, both a tap and a held heavy enter Piercing Gale. Keep the
second tap or charged release as a rising motion. The running heavy spends
0.56 m of travel during the cut. Cancel that travel on a pending charge.

Apply the pose after simulation, inside the contact pass. The contact
solver keeps the hero for guard, clash and recoil. The hero retains his
own swing on a player strike. Restore both graphs in reverse order.
Read the final blade endpoints once per moving frame. Keep a gap between
successive bursts. On the first tap and charge, lock the forward axis
and move each spark in two transverse directions on one side of the
sword. Both have the same shape rules with more energy on a charge.

**Consequences**

The light preparation times, heavy branching and running-heavy displacement
change gameplay. The visual fit never changes the next hit test. A second
heavy's rising motion retains the existing combat definition. Other combos
and ripostes retain their original heavy definitions. Compare the old
behavior with ?heroMotion=0. Revert this change as a unit to restore the
old defaults. No save data changes.
