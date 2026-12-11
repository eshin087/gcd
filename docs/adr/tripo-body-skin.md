## ADR-tripo-body-skin — The Tripo hero's body skinned on the GPU (2026-12-10)

### Context
The game's hero (the Tripo model, ADR-tripo-default) is cut into rigid pieces, one per joint (tripo_hero.py cuts gcd.glb by
its skin weights). Wherever two joints swing apart the pieces part, and since 2026-12-07 a stack of patches hides it:
balls inside the hip, knee, ankle, shoulder and elbow and a tube down the shin (TRIPO_JOINT_FILL), the copies across a
bend (TRIPO_CLEAN), the trousers' linings (TRIPO_SLEEVE). Every new pose risked a seam the patches did not cover; this is
step 3 of the owner's animation plan (2026-12-10): a body that bends as one surface, so future moves start from a body
that cannot open.

Measured on the game's hero, every other frame through the stand, the guard, the heavy's charge and release, the light
combo, the run and the roll (tests/integration/bodyskin.mjs), how far apart the two edges of a seam come:

| seam | rigid pieces (today, under the patches) | skinned |
|---|---|---|
| knee | up to 28.7 cm | 0.3 cm |
| ankle | up to 9.5 cm | 0.1 cm |
| elbow | up to 13.9 cm (the sword arm's) | 1.0 cm |

### Decision
`?tripoSkin=a|b` (gear/tripoBodySkin.js). Once the hero is built as today, the pieces hung on the body's 14 joints are
lifted into one mesh per material on the root, each point weighted to its own joint and, within a bend's half width of a
pivot, blended into the joint above or below (the arms and thighs only near their own line, so the chest's middle never
follows an arm). Three's SkinnedMesh bends it on the GPU (the art material reads USE_SKINNING, materials.js; the shadow
pass's depth material does too). The hands, the sword, the hood's joint and the cloak are untouched.

- `a` (or `1`): the skin over today's hero, every patch kept.
- `b`: without the patches the skin replaces: the knee's, shin's, ankle's and elbow's fills (~3,500 fewer points). The
  hip's and the shoulder's balls stay: those pieces meet the coat and the cloak, which the body's skin does not hold. The
  trousers' linings stay: the trousers are open under the coat's teeth standing still too.

Off by default until the owner picks from the film.

### Consequences
- Script: none per frame (the prototype bent the points on the CPU: 1.2 ms a frame on this PC, too much for a phone).
  GPU: five skinned meshes, 25,786 points, 14 bones; the triangles drawn 43,356 with `b` against today's ~44,500.
- The checks: `bodyskin` (in `npm test`) holds the three seams with `?tripoSkin=b`; it fails if a seam opens past 1.5 cm,
  or if the rigid pieces stop parting (the measure would then see nothing).
- Not here: the hip and the shoulder (pieces against the cloth), and the arm solver's own faults (the forearm twist, branch player/arm-solver).
