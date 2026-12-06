## ADR-hal-tripo — Halcyon from the Tripo model, one skinned body on his rig (2026-12-05)

**Context.** The owner had Tripo AI models made for the bosses (rigged, 65 Mixamo bones, one texture, a walk and a run)
and asked for them in game: "use the new rigging and animation, make the existing attacks and moveset look good on the
new model". Halcyon's moves are the duelist engine's: the hero's skeleton posed by `HeroAnimator`, his own poses, flight
and beats, his cape on the hero's spring joints. The hero's earlier Tripo try (worktree `gcdAbyss-tripo`, unpushed)
cut the model into rigid pieces by each vertex's strongest bone; the cuts opened seams at every bend.

**Decision.** Halcyon is drawn from the model (the owner's pick, 2026-12-05: "Switch to the Tripo model"); `?halModel=0`
draws the anchor body before. The default is `tripo` only where there is a URL (`HAL_MODEL_DEFAULT`): the headless suites
keep the body before. The store build never loads it (`STORE_BUILD`).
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
- `?halLand=a` (the owner: "land him on the floor between some moves"; picked from the films, 2026-12-05: "Land him";
  the default with the model, `?halLand=0` he always hovers): he comes down in the recovery
  of a punch or a kick that nothing chains straight onto, and in slow footwork near the hero (`flight.js` `_land`,
  `TUNING.land`); standing, his legs ease straight under him (`tripoClip.js`); his next move lifts him at `liftEase`.
  Landing in footwork alone was tried first: his gaps between moves (0.1 to 0.7 s) are too short to settle, 0 landings
  in 45 s.
- `?halClips=a` (the owner: "yes, try them"; picked from the films, 2026-12-05: "Yes, give him the five", thrown on the
  street rather than hovering; the default with the model, `?halClips=0` none): Tian Lei's model's five fighting clips
  become his blows
  (Stepping Jab, Lead Hook, Rising Cross, Turning Kick, Spinning Heel; `moves.js` clipMoves, `TUNING.clips`), thrown on the
  floor. `tripo_halcyon.py --clips-from` turns the other model's actions onto the rig from ITS bind pose, so a clip made for
  one Tripo model fits another's skin on the same rig. The move data and contacts are Tian Lei's branch's (same clips, same
  rig, same height). The moves join MOVES only with the switch: at weight 0 in MOVES (as the snap blows) they shifted the
  seeded suites' draws; `city.mjs . tripo` holds them to COMBAT.md's floors from `HAL_CLIP_MOVES`.

**Consequences.**
- About 13 k vertices skinned on the CPU per frame while the switch is on: his update 0.48 → 1.03 ms on the
  owner's PC, GPU unchanged, +35 k triangles (DEVLOG 2026-12-05-hal-tripo). A cape vertex's own body share leaves the
  arms and legs for the chest and pelvis, or a punch pulled threads of triangles out of the cape's edge.
- The release bundle does not carry the model (its import path is a variable): the model is the default on the dev
  server only; on the built page he keeps the body before. Letting the build carry `tripoParts.js` (a literal import) waits
  on the licence check below.
- In footwork Halcyon hovers at 0.5 m (`flight.js`), so without `?halLand=a` the walk and run never play in his
  fight. Making him walk in the air was not done (it reads as treading water).
- The GLB is not committed (the owner plans to sell the game); the baked `tripoParts.js` is derived from it. Tripo's
  output licence must be checked before this ships in a sold build.
- Covered by `node tests/integration/city.mjs . tripo`.
