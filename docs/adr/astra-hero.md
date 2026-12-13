## ADR-astra-hero — Preview the hero's final pose at draw time (2026-12-13)

### Context

The Tripo outfit mounts one glove on the sword and the other on either the free wrist or a second socket
on the grip. The third cut into the thrust can reverse an elbow's bend direction in one sample. Releasing
guard can turn the glove more than a quarter turn relative to the bracer. The game reads blade positions
for contact, the attack trail and the effects before drawing. A correction in the animator would change
those inputs. Filtering just the neck also removes the animator's compensation for the spine.

### Decision

Use `?astraHero=1` on a source page. The loader in `src/main.js` runs only when its own URL is the
source module and the build is outside the store. Keep the implementation and review schedules in
`scripts/astraHero/`. The player, boss and ordinary camera run as usual. For the selected Tripo rig the
preview wraps `pipeline.render` once. It reads the posed graph in actor space after removing the root
transform, installs local matrices during the draw and restores them in a `finally` block.

- Author the weight shift against the live action and its phases. Preserve the head's actor-space aim
  while easing large torso changes. Limit torso travel when a fixed palm is near full reach or a
  two-hand grip folds an arm tightly.
- Carry each elbow's or knee's bend direction across changes of reach in the parent frame. Solve both
  bone lengths and turn the sleeve independently about its axis. The left wrist still pivots 24 cm below
  the elbow and the hand target lies another 3 cm along that line.
- Keep the right glove mounted. Fit an axial glove turn and a bracer turn using the actual cuff rims.
  Read the production off-hand socket without ticking its stateful glove controller a second time.
- Curl the fingers of the two closed, segmented gloves around the standard hilt. This is a small
  deformation of the existing cut in its own grip frame. It preserves grip depth, heel, thumb
  crossover and cuff. A roll through the hand, a toss, another weapon, an open hand or a disabled
  production glove adjustment leaves that geometry alone. Only the affected ranges of the rigid
  and shadow batches change. Restore their positions and normals with the source mesh.
- Use the live shoe samples to ease a planted foot. Delay the loose folds and turn the shoulder panels
  with the corrected upper arms. Refresh the CPU garment and wrist geometry for the draw, preserving
  the source arrays and the separate GPU skin palette when present.
- A separate gather smooths only an early windup. It stops before the earliest of the strike light
  and the trail recording threshold. A pending press, active attack sample, clash, hit, follow-up
  riposte, toss or hit pause excludes it. `?astraEntry=0` keeps the production mount on every frame.
- Yield to either explicit contact owner, clear pose history and leave the first returned sample intact.
  Repeated paints at one simulation time never advance a spring. Discontinuous movement releases a foot
  anchor. Long passes inside one attack or an aerial sequence keep their joint history. When a
  move deliberately swaps facing by more than 120 degrees in one sample, resume the authored gaze.

### Consequences

The preview spends extra CPU time fitting the arm and refreshing the visible surfaces. It has no save,
unlock or build switch. Set `game.astraHero.enabled` to switch versions and `game.astraHero.entry` to
isolate the gather. `?astraFingers=0` or `game.astraHero.fingers = false` disables only the finger curl.
`reset()` clears history. `onPose(game, meta)` observes the final matrices in both versions before
restoration. `meta.fingers` counts the closed gloves adjusted for that draw. `dispose()` removes this
wrapper when it still owns the render method.

Run `node tests/integration/astraHero.mjs --all` for the scheduled replays and `--variants` for extra
production guard and parry options. Use `--gpu` to exercise the optional skinned body or `--no-entry` to check the fixed mount. The checks compare independent seeded
simulations, verify the mounted blade at every protected sample and test cleanup on exceptional exits.
The fairy's visit can independently select a side. For those idle replays the harness supplies the
same sampled gaze target to both actors. It also exercises a gear rebuild and repeated paints.
Rotations around a nearly straight limb and deliberately discontinuous root travel need separate visual
inspection. The preview carries no decision about which version should ship.
