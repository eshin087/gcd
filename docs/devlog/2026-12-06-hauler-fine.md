## 2026-12-06 — The Hauler's robot in finer letters (claude/hauler-tripo-glb, ADR-hauler-fine)

**Why:** the owner found the Tripo robot fuzzy at the game camera, while the truck and the other forms read "very
detailed and clear". Same letters on both: at the interchange's high camera the robot's limbs are 3-4 creature letters
wide (6x9 px at 1080p), the truck's panels 6-10, so the robot printed almost all edge letters.

**What changed:** a second creature letter grid in the ASCII pass. `pipeline.setFineArt(steps)` picks a font that many
steps down `wyrmArtLadder`; `_updateActorBoxes` gathers the sets whose root has `userData.artFine` into `uFineBox`;
`_updateFineArt` writes `uFine` / `tFineArt` / `uFineAtlas`; the wyrm branch of `cellMain` uses `AC = uFine.yz` inside
the box and `artLetters` reads the finer atlas (`gFine`). The Hauler marks its root while the Tripo body is shown
(`_showTripo`) and asks for `TRIPO_FINE` = 2 steps (the owner's pick of 1 or 2; `?haulerFine=0` before).

Tried and dropped first: `?haulerPrint=a|b` (no interior strokes + creased normals, then a side key light; the owner
saw little difference) and panel normals (no visible change at the game camera). The GLB-textured views of the day
before were also turned down ("too dark").

**Files:** `src/render/pipeline.js`, `src/entities/enemies/hauler/hauler.js`, `src/entities/enemies/hauler/tripo.js`,
`docs/ARCHITECTURE.md` (the contract), `docs/STYLE.md` (the owner's exception to one letter size), `HANDOVER.md`,
`docs/adr/hauler-fine.md`.

**Tested by:** filmed at the game camera 1:1 against today on a decision page (the owner picked two sizes smaller);
`npm test -- --changed`.

**Next / open:** the GLB look (`?tripoView`) still needs the untracked GLB and Tripo's licence check; the death of the
robot form does not dissolve letter by letter, so the finer grid does not touch it.
