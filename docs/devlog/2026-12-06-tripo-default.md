## 2026-12-06 — The Tripo segmented look is the game's hero (player/tripo-default, ADR-tripo-default)

**Why:** the owner approved the Tripo hero's arm and hand and asked to make it the default look ("Yes, follow-up PR").

**What changed:**
- `gear/looks.js`: `GAME_LOOK` = `tripo` (was `ref11`).
- `gear/tripo.js` `TRIPO_FIX` and `tripoClip.js` `TRIPO_ARM_SEG`: the fixes are on unless `?tripoFix=0` (still off with no
  `location`: the headless suites).
- Docs: CLAUDE.md, ARCHITECTURE.md (two lines), HANDOVER.md (the Tripo lines), `docs/tripo-hero-tweaks.md`,
  `docs/adr/tripo-default.md`.

**Files:** `src/entities/player/gear/looks.js`, `src/entities/player/gear/tripo.js`, `src/entities/player/tripoClip.js`,
`tests/integration/integ.mjs`, the docs above.
**Tested by:** `integ looks` (GAME_LOOK is `tripo`; the registry; `?heroLook=` falls back to it).

**Next / open:** the owner plays it on the live build; `?guardBlade=a` still unanswered.
