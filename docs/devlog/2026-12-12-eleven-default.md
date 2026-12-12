## 2026-12-12 — The ElevenLabs sounds are the default (audio/eleven-default, ADR-eleven-sfx)

After PR 353 merged the owner played main and asked why the new sounds did not play: they were behind `?sfx=eleven`.
They asked for them as the default. `samples.js` `DEFAULT_SFX` is now `'eleven'`; nothing else in the engine changes
(`eleven` already plays every cue as `old` and only swaps the picked sounds' files in). Docs follow: CLAUDE.md,
ARCHITECTURE.md (Audio), COMBAT.md, HANDOVER.md, the Lab's `sfx` labels, the ADR's update.

The page fetches the 38 files (~690 KB) at start on every level (the hero's picks play everywhere, the wyrm's only on
the wyrm). `?sfx=old` brings the synth back.

**Files:** `src/audio/samples.js`, `src/dev/lab.js`, `tests/integration/integ.mjs`, `CLAUDE.md`, `HANDOVER.md`,
`docs/ARCHITECTURE.md`, `docs/COMBAT.md`, `docs/adr/eleven-sfx.md`.
**Tested by:** `integ.mjs` `sfx` and `eleven` (the default asserted), `duel.mjs` `sfx`; the dev server with no switch.

Next: the other bosses' sounds, if the owner wants them in this set.
