## 2026-12-13 — Practice one answer at a time (codex/astra63-practice, ADR-astra-practice)

The Training Room offers eleven one-move drills with a replay, the next lesson and field practice. A sprint across Plum Thrust needs room, so the movement lesson starts farther back than the parry. The Wyrm's breath still chips health on a successful guard. A blade clash can precede the incoming hit, so the drill listens for the clash event too.

**Files:** `src/dev/astraPractice.js`, `src/main.js`, `src/game/flow.js`, `tests/integration/astraPractice.mjs`, `tests/run.mjs`, `tests/changed.mjs`.

**Tested by:** `node tests/integration/astraPractice.mjs .` exercises unaided hits and timed responses, pause and replay, breath damage, death and quick retry, held inputs across pause and retry, single advances, remapped prompts, phase changes on the Interchange and all practice rush splits with accelerated wins. The same check covers returning to a scored Rush from the field or a lesson, the interrupted fight warning, a stale save and zero writes to the scored session during practice. The ordinary records suite tests storage, reload and travel separately.

Next checks include owner review of the game camera, physical controller and phone play, and human assessment of difficulty and cue clarity.
