## 2026-12-06 — The Hauler's finer letters on every form (claude/hauler-fine-forms, ADR-hauler-fine)

The owner, after the robot's finer letters shipped (PR #321): "make sure all the existing forms and any new future
forms also have the same prints in letters as the boss so its consistent". Until now the set's root was marked
`artFine` only while the Tripo robot was shown, so the truck, the jet and the other forms (and the folds between them)
printed in the frame's letters. The whole Hauler is one rigid set (`batchRigid(U, root)`): every form and every part is
under that root, so the root is now marked once at build, whatever the body and the form, and the pipeline is asked for
the fine grid whenever the switch is on. A form added to his set later prints the same with nothing to do.

The switch moved from `TRIPO_FINE` (hauler/tripo.js) to `HAULER_FINE` (hauler/tuning.js); `?haulerFine=0|1|2` is
unchanged (default 2). The Hauler has no letter-by-letter dissolve (no letGo), so the contract's caveat does not bite.

Filmed at the interchange's game camera, today vs this: the fold into the truck and into the jet; the truck's panels
and the jet's wings print in the same small letters as the robot, and the fold no longer switches letter size halfway.

**Files:** `src/entities/enemies/hauler/hauler.js`, `hauler/tuning.js`, `hauler/tripo.js`; `docs/ARCHITECTURE.md`,
`docs/STYLE.md`, `docs/adr/hauler-fine.md`, `HANDOVER.md`.
**Tested by:** `npm test -- --only glyphcheck,world,whiff,bossmotion,standard,cost,changelogcheck` (all 10 pass: the Hauler builds and
fights; cost unchanged, no geometry added); the films above.
**Next:** nothing open.

**Also: the dev default is the cut's letters.** The owner opened the play links and saw the model's textured view, not
the letters: in dev the robot still defaulted to `?tripoView=b` (the lighter letters over the GLB, picked 2026-12-05,
turned down 2026-12-06), which draws wherever `docs/art/tripo/` is on disk. The live game never had the GLB, so it always
printed the cut's letters. The default is now `0` everywhere (`hauler.js`), so dev matches live; `?tripoView=a|b|plain`
stay as review aids. HANDOVER.md and ADR-hauler-tripo updated.
