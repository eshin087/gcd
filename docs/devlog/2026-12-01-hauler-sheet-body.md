## 2026-12-01 — The Hauler's body after the sheet, modelled in Blender; the sculpted armour picked (ADR-hauler-sheet-body)

The owner asked why the boss cannot match its reference, then said to start Blender. Two bodies were made:
- **B, the sculpted armour:** plates modelled in a headless Blender, hung on the block rig.
- **C, modelled from scratch:** the owner asked for it after B and sent a new six-view sheet. Silhouette intersections
  traced off the sheet, built in the interactive Blender over four passes against plain renders laid on the sheet, in
  the sheet's proportions.

All three bodies (block, B, C) were filmed doing the same scripted moves: idle, the combo, the HIGHWAY strike. Synced,
real speed and 0.4x, close (orbiting, lab stage) and from the game camera (`.claude/hauler-review/bodies/`).

**The owner picked B.** It is the default now; the block body is `?haulerBody=box` and C is `?haulerBody=model`.

**Verified:**
- The three bodies in the game from the front, side and rear.
- All seven vehicle forms with B and with C.
- `npm run perf` on the Interchange, block vs B: +4k triangles, same draw calls, no measurable GPU or script change.
- The full `npm test`.

**Open:**
- The viper or cobra face pick (B keeps the rig's head).
- Sounds for the new forms.
- The owner's playtest of the fight.
