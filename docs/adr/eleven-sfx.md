## ADR-eleven-sfx — gcd's and the Cinder Wyrm's sounds from ElevenLabs, behind ?sfx=eleven (2026-12-10)

**Context.** The sound effects are the original synth (ADR-178): rounds of CC0 recordings and designed sounds were
turned down. The owner asked to try ElevenLabs text to sound effects for every sound of the hero and of the Cinder
Wyrm, automated. Over eleven audition rounds on a LAN page (today's synth through the real engine next to each take,
played over a clip of the game moment, a pick and an independent "make 2 more" box) they picked a take for 39 of the
42 sounds and kept today's synth for the footstep, the heal and the wyrm's windup. Asked whether the wyrm's takes could
sound like one animal (the sound tool has no voice or seed), they chose one shared finish on its voice and turned down
ElevenLabs' Voice Changer (tested on two takes with a library monster voice).

**Decision.** A third sound mode, `?sfx=eleven` (`samples.js`), off by default. `scripts/audio/gen-elevenlabs.mjs`
makes takes from `scripts/audio/elevenlabs-sfx.json` (the prompts and picks); `scripts/audio/build-eleven.py` builds
the picks into `assets/audio/sfx-eleven/` (loudness-matched as build-sfx.py) and `src/audio/elevenFiles.js`. The picks
stand in for synth recipes inside `AudioEngine.play()` (`elevenList.js` `elevenKey`), so every event, its timing and
its place in the world stay the synth's; each file plays at the synth's level, measured by rendering both offline
through the engine. The wyrm's sounds play only on the wyrm; its voice goes through `DRAGON_FINISH` (a low shelf, an
eased upper mid, a rolled-off top, more of the engine's one reverb). The recorded set of `?sfx=new` stays off in it.

**Consequences.** Nothing changes by default; the owner plays `?sfx=eleven` and decides whether it becomes the
default. Sounds that repeat with a motion (wing beats, tail lashes) repeat by their own events. The perfect parry's
bell and the deflect chain's climb are not layered on the picked parry (the owner dislikes bells and climbs). The
other bosses keep their sounds. Takes live outside git (`.sfx-gen/`, gitignored); the picks and prompts are in git.
`node tests/integration/integ.mjs . eleven` checks the data, the mapping and the fallback.
