## ADR-hal-tripo — Halcyon from the Tripo model, one skinned body on his rig (2026-12-05)

**Context.** The owner had Tripo AI models made for the bosses (rigged, 65 Mixamo bones, one texture, a walk and a run)
and asked for them in game: "use the new rigging and animation, make the existing attacks and moveset look good on the
new model". Halcyon's moves are the duelist engine's: the hero's skeleton posed by `HeroAnimator`, his own poses, flight
and beats, his cape on the hero's spring joints. The hero's earlier Tripo try (worktree `gcdAbyss-tripo`, unpushed)
cut the model into rigid pieces by each vertex's strongest bone; the cuts opened seams at every bend.

**Decision.** `?halModel=tripo` draws Halcyon from the model; no switch draws today's anchor body, and the headless
suites never see it (no URL). The store build never loads it (`STORE_BUILD`).
- `scripts/blender/tripo_halcyon.py` (run by `build-tripo-halcyon.mjs`) bakes the GLB into
  `src/entities/enemies/halcyon/tripoParts.js`: the model at the rig's height (1.8 m), every vertex with the model's own
  four skin weights given to the rig's 14 body joints (Mixamo bone → joint), one affine map per joint from the model's
  rest onto the rig's rest (limbs stretched to the rig's lengths), each triangle's part (suit, boots, gold, cape, skin,
  hair) read from the texture, the hands cut away (his code hands stay: the fist is the engine's), the cape's share of
  each vertex (its distance from the bones it was weighted to), the eyes' point, and the two clips per rig joint.
- `tripo.js` skins the whole body on the CPU each frame (`HalSkin`: linear blend of the joints' moves from rest, up to
  eight influences), after the pose and the cape's spring (`kit.dress`); no seam, because it is one mesh. The cape's
  share moves onto the cape spring joints (the chest at the collar, the sheet's two segments down it), so the cape
  billows on the same spring as today's. His colours are the anchor's (`look.js`): the texture only names the parts.
- The skinned meshes are rewritten every frame, so they are not rigid-batched, and the pipeline's human-boss screen box
  is made from batched meshes only: `reachMarks` hangs one three-point, zero-area mesh per joint round the vertices it
  carries, so the box covers the whole body. Nothing in the shared engine changed.
- The beams leave from the model's eyes (`head.userData.halEye`, read by `glare.eyePoint`).
- The walk and run clips (`tripoClip.js`) play only where he moves ON the floor in footwork; Flight is the game's own.

**Consequences.**
- About 13 k vertices skinned on the CPU per frame while the switch is on: his update 0.48 → 1.03 ms on the
  owner's PC, GPU unchanged, +35 k triangles (DEVLOG 2026-12-05-hal-tripo). A cape vertex's own body share leaves the
  arms and legs for the chest and pelvis, or a punch pulled threads of triangles out of the cape's edge.
- The release bundle does not carry the model (its import path is a variable): the switch is a trial on the dev
  server; on the built page he keeps today's body.
- In footwork Halcyon hovers at 0.5 m (`flight.js`), so the clips never play in his fight today; they would play if
  he ever walked on the floor. Making him walk in the air was not done (it reads as treading water).
- The GLB is not committed (the owner plans to sell the game); the baked `tripoParts.js` is derived from it. Tripo's
  output licence must be checked before this ships in a sold build.
- Covered by `node tests/integration/city.mjs . tripo`.
