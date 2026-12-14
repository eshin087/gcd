## 2026-12-13 — Practice one answer at a time (codex/astra63-practice, ADR-astra-practice)

The Training Room offers 38 one-move drills for eleven bosses with a replay, the next lesson and field practice. A sprint across Plum Thrust needs room, so the movement lesson starts farther back than the parry. The Wyrm's breath still chips health on a successful guard. A blade clash can precede the incoming hit, so the drill listens for the clash event too.

**Files:** `src/dev/astraPractice.js`, `src/dev/astraLessons.js`, `src/ui/{dom,hud,screens,titleMenu}.js`, `src/main.js`, `src/game/flow.js`, `tests/integration/astraPractice.mjs`, `tests/run.mjs`, `tests/changed.mjs`.

**Tested by:** `node tests/integration/astraPractice.mjs .` exercises unaided hits and timed responses, pause and replay, breath damage, death and quick retry, held inputs across pause and retry, single advances, remapped prompts, phase changes on the Interchange and all practice rush splits with accelerated wins. The same check covers returning to a scored Rush from the field or a lesson, the interrupted fight warning, a stale save and zero writes to the scored session during practice. The ordinary records suite tests storage, reload and travel separately.

On `codex/astra-p5`, all 38 encounters take a real hit at 60 Hz and pass a timed response at 30 Hz. The integration suite also exercises a field defeat, remapped drill entry, an ungraded Falling Star replay, the hazard fallback, tab-only progress and D-pad navigation across simulation steps. Chrome checks covered an emulated pad and touch guard against Fire Breath. The owner deferred rewards. Practice victories grant no techniques or collectibles. Only cleared drills carry over, and earlier practice reward data is ignored. Resume Rush reopened the eligible fight.

Performance sample on this PC in headless Chrome at 854 × 480, Ashfall boss on the Lab stage with AI off, 90 frames per case after warmup. Mean script time was 4.46 ms without practice, 4.59 ms in the field and 4.25 ms waiting in the guard drill. Game flow took 0.04, 0.05 and 0.05 ms respectively. A live unaided guard drill over 274 frames averaged 4.94 ms of script with a 5.8 ms p95. The idle practice update caused no DOM mutations in 90,000 calls per mode. These short samples do not establish phone performance or a speedup.

Next checks include owner review of the game camera, physical controller and phone play, and human assessment of difficulty and cue clarity.
