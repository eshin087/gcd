## 2026-12-11 — Vaelgrim's polish pass: tail, hind legs, the fire in the jaws, the swat's wrist (dragon/wyrm-polish, ADR-wyrm-polish)

The owner's eight-fault brief on the Cinder Wyrm went to eight agents, one switch each, and three rounds of decision
pages (close and player's-view films, every option side by side). Four ship as defaults, behind their switches:

- **The tail** (`polish/tail.js`, `?tailFlow=b`): an open curve that answers the hips, a smooth whip with the GLB's lag
  held to the hit spheres, no hooked tip, and a slow dog's wag at rest (round 2's pick). With a as the default integ's
  pace check fell short on seed 1337 (3 chains of 5); with b the full integ passes (seed 1337 9/10/7).
- **The hind legs** (`polish/hind.js`, `?wyrmHind=a`): drawn only, the rig's gait untouched (a first build moved the
  gait and changed seeded fights): the weight rocks between them at rest, the haunches sink and push in the melee
  blows, the feet hop round the tail spin instead of skating.
- **The fire in the jaws** (`polish/mouthfire.js`, `?fireMouth=a`): a core gathers inside the jaws through every fire
  windup, each ember / shell / gout leaves it along a thread of heat and grows as it goes; the cough no longer sums
  into a white disc at the lip.
- **The swat's wrist** (`polish/clawwrist.js`, `?clawWrist=a`): the planted paw no longer folds 35-53° toward its pad
  as the body lands on it; the elbow / wrist roll no longer steps 27-33° a frame at the near flanks.

Turned down: the bites' neck, the wings' fold, the leap's arc (round 1); the warning smoke (b scattered; c puffs and
d a column set aside by the owner, kept on the local branch `wp/smoke-scrapped`). The film rig the pages were made
with (`scripts/moves/film-wyrm.mjs`) was temporary and is not in the PR.

**Files:** `src/entities/dragon/polish/{tail,hind,mouthfire,clawwrist}.js`, `dragon.js`, `fx.js`, `glbModel.js`,
`bulletAttacks.js`, `bulletFx.js`, `meleeFx.js`, `ai.js`, `clawKeys.js`, `rig/anim.js`, `src/dev/labLooks.js`,
`src/entities/enemies/duelist/lookSwitch.js`, `tests/integration/integ.mjs`, `tests/integration/tailFlow.mjs`,
`tests/changed.mjs`, `HANDOVER.md`.
**Tested by:** `integ` (`tailflow`, `mouthfire`, the full suite), `lord fxlooks`.

**Next:** the warning smoke, when the owner comes back to it (natural puffs from the nose and mouth that rise).
