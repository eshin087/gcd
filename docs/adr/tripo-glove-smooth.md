## ADR-tripo-glove-smooth — The gloves print smooth, not as bands (2026-12-07)

- **Context:** the owner, 2026-12-07: "lets make the gloves texture smooth instead of the multiple bands. the glove band design
  is making it look like fingers from far away". The glove part (`tripoHand.js` 'sword.glove', 490 triangles, both hands: the
  free hand is its mirror) printed two things that read as fingers: a 0 - 0.84 field in `aPart` (the hero's ink pass draws a line
  wherever the sub-id changes: its contours were rows of lines across the knuckles) and the knuckle grooves in the mesh.
- **Decision:** `?gloveSmooth=0` is the bands before. By default (`gear/tripo.js` `gloveMesh()`, every glove built from the
  part: the sword hand, the left on the grip, the free fist) the glove's `aPart` is flat 0 (the outline and the lit relief only)
  and its welded vertices are smoothed by Taubin passes (`TRIPO_GLOVE_SMOOTH`: 6 passes, lambda 0.5, mu -0.53: it keeps its
  size), the normals made again. Triangle count, uv and the grip/cuff geometry are as before (the cost budget is unchanged).
- **Consequences:** the glove reads as one smooth mitt from the game camera and close up; the finger rows are gone. `?gloveSmooth=0`
  brings them back. `tripohands` (cuff, shut glove, hollow) runs on the smoothed glove.
