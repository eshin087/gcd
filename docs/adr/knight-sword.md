## ADR-knight-sword — The owner's knight sword, behind ?sword=knight (2026-12-07)

**Context.** The owner made a sword in Tripo AI (`docs/art/tripo/gcdknightsword.glb`, not committed: a pale-blue
crystal blade, a silver cross guard round a blue crystal, a black grip, a silver pommel) and asked to try it on the
production hero. The sword before it (`gcdsword.glb`, never merged) was scrapped the same day after
three rounds: too thin, then too bulky and blunt. Its slices showed why: 33-44 mm thick with ~10 mm edges.

**Decision.** The knight sword is a weapon item, `knight.sword` (`gear/knightSword.js`), worn with `?sword=knight` on any
outfit; the default sword is unchanged. `scripts/blender/knight_sword.py` (`node scripts/blender/build-knight-sword.mjs`)
splits the model by place and colour into blade, edge, gem, grip and guard parts (`src/entities/player/knightSword.js`).
It is drawn as modelled for its first look: scaled whole so its point meets `DIM.drawnTip`, the grip centred on the
sword joint, so the reach, the trail and the flame keep the game's numbers. Its crystal takes the blade's materials (the
`?blade=` look colours it), the silver the hardware's (`M.trim`), the grip `M.leather`. Measured at game size it is
59 mm across and 35 mm through, its edges ground to ~2 mm (today's: 90-140 mm across, 24 mm through).

Its size (`?knightSize=a|b|c`, the owner's "a bit bigger" of round 1): the blade past the guard 1.4x / 1.6x / 1.8x
as wide and 0.06 / 0.12 / 0.18 m longer; the drawn and steel points move out with it, the hilt keeps its size. The owner picked b (round 4); with no `?knightSize` the knight sword is drawn at b,
`?knightSize=0` as modelled. Built on
PR 328's run (the blade carried low beside the leg), the owner's pick for the run.

**Consequences.** Nothing changes for a player without the switch. The model is 9,153 triangles (the grip alone 5,333):
if it becomes the default, decimate the grip first and run `npm run perf`. Where it goes once picked (every outfit or
only the Tripo hero) is the owner's to say when they are done editing; do not ask.

**Later (2026-12-07, ADR-tripo-guard-run round 9).** The owner: "lets replace the current sword with the new sword model
... that i chose". It is the Tripo hero's sword (`TRIPO_LOADOUT`, the game's look); the other outfits keep theirs. Its
size b is on whenever the page draws it (`?sword=knight`, or the Tripo look with no other `?sword=`); `?sword=today` is
the crystal blade before. The grip is thinned to 1,065 triangles in `knight_sword.py` (Blender's Decimate, the UVs kept,
its tone sampled again; a third argument sets the share kept, 1 as modelled).
