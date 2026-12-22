## 2026-12-21 — Combat in ASCII (codex/astra-4-approved, ADR-combat-ink)

Applied the approved mix of effects across eleven arenas. Sparks start at the guard, debris follows the struck surface and boss changes of form follow their own casts. The chain uses the same hand anchor on both throws and the hold. Halcyon looks at each screen before firing at the hero. Tian Lei holds his charge in place and takes the reflected beam to the chest.

**Files:** `src/combat/cinematic/` holds the per-arena profiles, signals and drawing passes. `src/combat/astra*.js` supplies the earlier styles. The combatants and world report positions to these passes. `src/render/fireField.js` and `src/main.js` share the frame and depth data.

**Tested by:** `combatink` exercises both budgets and resets in all arenas. `wildforks`, `duelcontact` and `gripreset` cover the sword. Browser checks cover the Wyrm model, both chain throws, the screen cuts, the reflected beam and selected earlier effects.

**Frame cost.** `src/render/precompile.js` prepares the two attack programs before play. `gear/tripo.js` reuses a coat transform only when the bind position, normal, bone indices and weights match exactly. The display fit has its own bind data. `motion/collar.js` keeps shoulder scratch vectors and skips uploads of unchanged normals. `motion/grip.js` marks the fitted batch buffers for dynamic writes. `combatink` compares both coats against a pass that evaluates every corner and checks that the hidden draws leave the renderer ready for play.

**Follow-up:** Repeat frame measurements on target hardware when testing a release build.
