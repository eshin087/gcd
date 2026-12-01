## 2026-12-01 — Terrain with causes: shaken trees, slam pits, bark off the trunk, no ghost under a falling tree (`dragon/fire-terrain-pass`, ADR-terrain-causes)

The owner picked the bark chips (asked that they come visibly from the falling tree), pit look b, asked what spawns
the pits ("every attack spell terrain interaction needs to make sense"), and that terrain attacking the hero not
show his see-through ghost. Built: trees fall only when the wyrm's roar or a heavy step / landing shakes them (the
opening's clock gone), coming down over the clearing the way an edge tree leans; phase-3 pits only from its slams,
a crack running from the impact toward the hero and caving in at its end; bark chips from the trunk's surface with
its swing, the hinge bursting, the bark splitting at the foot through the creak; `pipeline.seenHold` while a boss's
piece comes down on him. Filmed (frame-stepped headless Edge, seeded `Math.random`): bark now vs the ghost before, and
a phase-3 stomp's crack and pit. world `hazards` rewritten for the causes (and given enough landings for the seeded
chances).

**Open:** the crack's glow is faint against phase 3's burning body; the owner has not played the new causes.
