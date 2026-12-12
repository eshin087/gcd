## 2026-12-10 — gcd's and the Cinder Wyrm's sounds from ElevenLabs (audio/elevenlabs-pilot, ADR-eleven-sfx)

The owner set up ElevenLabs (the official plugin and an API key in the worktree's gitignored `.env`) and asked to
remake every sound of gcd and the Cinder Wyrm. A generator (`scripts/audio/gen-elevenlabs.mjs`: prompts and takes per
sound from `scripts/audio/elevenlabs-sfx.json`, two requests at a time, a JSON note beside each take) fed eleven
audition rounds on a LAN page: today's synth (the real AudioEngine, the wind bed and music muted) beside each take,
played over a filmed clip at the sound's moment, repeating on each beat of a repeating motion; a pick, a note and an
independent "make 2 more" box; settled sounds leave the page. 39 takes picked; the footstep, the heal and the windup
stay synth. The wyrm's voice shares one finish (picked by ear on the page); Voice Changer was tried and turned down.

Wired in behind `?sfx=eleven` (Lab: the `sfx` row's `eleven`): `scripts/audio/build-eleven.py` builds the picks
(trim, loudest 100 ms to -18 dBFS, peak under -1) into `assets/audio/sfx-eleven/` (528 KB) and `src/audio/elevenFiles.js`;
`src/audio/elevenList.js` maps each synth recipe (and its opts: a heavy swing, a cut's weight, a blue parry, a scale hit,
the wyrm's claw or tail) to its pick, with a gain matched to the synth (both rendered offline through the engine, the
loudest 100 ms compared); `audio.js` `play()` plays the pick in the recipe's own voice, bus, pan and reverb; the wyrm's
only on the wyrm, its voice through `DRAGON_FINISH`. `samples.js` gains `ElevenBank` and `recOn()` (the recorded set of
`new` only in `new`).

Prompt lessons (memory: owner-audio-taste): negations backfire ("not human" made creatures more human); "dry, close
mic" read cheap and high at first, yet the owner later wrote full prompts of their own and asked for them as written.

**Files:** `src/audio/elevenList.js`, `src/audio/elevenFiles.js`, `src/audio/samples.js`, `src/audio/audio.js`,
`src/dev/lab.js`, `scripts/audio/build-eleven.py`, `scripts/audio/gen-elevenlabs.mjs`, `scripts/audio/elevenlabs-sfx.json`,
`assets/audio/sfx-eleven/`, `assets/audio/CREDITS.md`.
**Tested by:** `node tests/integration/integ.mjs . eleven` (the data, the mapping, the fallback, the stand-in); `sfx` in
integ and duel unchanged.

Next: the owner plays it (`?sfx=eleven`) and decides whether it becomes the default; the other bosses' sounds.
