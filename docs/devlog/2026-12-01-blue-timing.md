## 2026-12-01 — The wyrm's blue blows easier to parry; its swings reshaped (`dragon/fire-terrain-pass`, ADR-blue-timing)

The owner found the wyrm's blue attacks too quick to parry perfectly and its swings a quick A-to-Z swoop. Asked, they
picked: the flash is the press moment, a pause at the top, a glow on the striking part, both swing styles filmed, all
melee swings. Found the flash 0.35 s before the impact while the perfect window is 0.22 s (a press on the flash early).
Built `?blueTiming=a` (the blow's own parry window 0.38 s from its flash, a 0.32 s stop at the top, light gathering into
the striking part) and `?wyrmSwing=a|b` (the windup / recovery u reshaped in time). Did NOT move the flash later: a
reacting press would then land late. Filmed before / a / b at a close side view and the game camera (claw combo,
rending flurry); the first glow was too faint at the game camera, turned up (visible ~0.4 s before the flash). Also
wrote the owner's rule into CLAUDE.md: hand over video comparisons, close and from the player's view.

The owner picked swing `b` with no glow: `?wyrmSwing=b` is the browser's default, the glow kept behind `?blueGlow=1`.

**Open:** play-feel of the 0.38 s window.
