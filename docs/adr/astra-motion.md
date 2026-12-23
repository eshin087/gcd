## ADR-astra-motion — Separate observed poses from rig proposals (2026-12-13)

**Context**

We kept adjusting arms and feet from a single view. A camera-dependent lean or a different attack clock can make a correction appear better while moving the actual contact. A good-looking guide alone says little about a clothed character on the final screen.

**Decision**

Record in a seeded game page with isolated storage, using the game's fixed clock and the submitted world transforms. Apply alternate camera angles in the render pass and restore the camera, player and opponent lean, and shared uniforms in a finally block. Keep event locations distinct from the nearest visible limb. Label the single-recording solver, cross-character transfer, matched second render and optional inspection surface separately. Record timings, health, guard, invulnerability, movement and event results. Reject mismatches before playing two renders as a pair. Tie feedback to the review scope and take name.

Keep the browser tools under `scripts/motion`. Nothing in the game imports them. Use the local game for interactive recording and a read-only set of named files for reviewing matched captures. A guide can move joints on an overlay while the original remains unchanged. A mesh claim requires a second real render.

**Consequences**

Review playback costs storage proportional to the number of images. The static viewer only fetches the selected take and angle. Recording or importing local data never submits picks, changes a save or chooses a game default. A pose discontinuity or small gap is a review prompt. Biomechanical plausibility, clarity at speed and performance on other devices still need separate checks. Camera or simulation changes require new recordings.
