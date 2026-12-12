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

**Update (2026-12-11, rounds 12-16).** The owner re-auditioned the set and kept the original synth for the blue / red
warnings and their timing flashes (no ElevenLabs file maps to `tellBlue`, `tellRed` or `flash`; the blue flare's ping
calls the synth parry with `elev: false`). One parry sound for every blade parry, the perfect one too (t17). The wyrm's
step is `silent` in this set. A review round by another model ("Astra") designed takes from the project's own takes and
synthesized layers; the owner picked five, which the manifest names by `source` (a designed WAV under `.sfx-gen/astra/`,
outside git like every take). The charge (Deep focus) is the one held sound: built at its own rate as a WAV (an MP3's
encoder delay would move the loop points), its manifest `loop: [0.9, 1.9]` reaches `elevenFiles.js`, and `charge.js`
plays it looped from the start until the release, then fades 80 ms. A light cut landing on the wyrm's scales played
three layers within 0.2 s (the whoosh, the scale's thud, the blade's: two takes of one prompt), which the owner found
cluttered; `?cutMix=0|a|b|c` (`elevenList.js`) offered all three, the scale alone, the blade alone and one blended hit,
and the owner picked `c`: the blade leads, the scale's thud plays under it at half level and is cut at 0.16 s, and the
hero's whoosh fades at the contact. Heavy blows, the wings and the duelists are unchanged in every mix.

**Update (2026-12-12): the default.** The owner made the set the default: `samples.js` `DEFAULT_SFX = 'eleven'`. Every
cue and blow still behaves as `old` (a tick on every tell, the flash's ping on every blow); only the sounds that have a
pick play their file, and only once it has loaded (the synth until then). The other bosses keep their synth sounds
(the hero's own still play his picks there). The page now fetches the set's 38 files (~690 KB) at start, on every
level. `?sfx=old` plays the synth alone, `?sfx=new` the recorded set as before.
