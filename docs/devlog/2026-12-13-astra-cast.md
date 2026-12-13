## 2026-12-13 — Opponent motion study (codex/astra63-cast, ADR-astra-cast)

Crane Spins exposed a reversal in the solved elbow even with a stable input pole. The study fits a pose around the final render, with individual cues for the nine duelist bodies, a brace through the Wyrm's linked joints and wheel contact for the Hauler. The source page opts in with `?astraCast=1`. The ordinary game remains unchanged.

**Files:** `src/main.js`, `src/dev/astraCast/`, `scripts/astraCast/`, `tests/integration/astraCast.mjs`, `tests/integration/astraCastAll.mjs`, `tests/run.mjs`, `tests/changed.mjs`.

**Tested by:** `node tests/integration/astraCast.mjs .`. The fixture compiles the active duelist timelines, measures the eleven featured takes at 60 Hz, checks contact anchors, the Crane Spins sleeve, four knee transitions, the robot's boot surfaces, repeated frozen poses and restoration after a throwing observer. It uses the procedural drake in Node. The rendered GLB, garment clearance and readability at fight distance require browser review.

Run `node tests/integration/astraCastAll.mjs .` for all phase and branch recipes. Use `--terrain` to replay the set-dependent moves or `--supplemental` for the 111 extended takes with hit stop, including eleven interruptions. Append level IDs such as `ash code` to limit the pass.

For a matching source capture with a seeded fresh game, choose a row from `supplemental(game)` in `scripts/astraCast/supplemental.js`. Use the level's own set for `arena === 'native'` and the Lab floor otherwise. Call `prepare(game, row)` from `scripts/astraCast/takes.js`, then `cueFrame(game, row, i)` before each tick at 60 Hz starting at zero. Read `points(game)` inside `game.astraCast.onPose`. Disable `game.astraCast.enabled` for the reference version. Use actual event frames for comparisons because hit stop can delay a nominal impact.

The inventory includes hidden follow-ups and direct debug triggers across phases. Continuous delays use their extrema. These combinations describe a reproducible test surface. A boss may choose a smaller set in an ordinary match. Visual selection and any release change remain open.
