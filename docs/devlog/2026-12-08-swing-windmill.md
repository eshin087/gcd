## 2026-12-08 — The sword's windmill after a light swing (fix/light-swing-windmill)

The owner: "after 1 light attack, hitting nothing from idle the sword will twirl like a windmill for a split sec and it
keeps happening ... 100% once it triggers". The earlier hunt (a one-frame flip in `swordFromEntry`) was not it.

**Root cause.** The Tripo hero's rest hand (`TripoGrip._restHand`, src/entities/player/tripoClip.js) turns the forearm
round its own line by `this.rest`, stepped each frame from the last by at most REST_RATE, the short way. The stored
angle was never wrapped, so while an idle antic turned the wrist round it wound up whole turns (measured: 48° → -312° →
-670° → -1033°). Standing, the hand's weight `w` is 1 and a whole turn shows nothing. In every cut `w` is 0, and out of
it `w` fades back in over 0.2 s (FADE_ROLL), turning the forearm by `rest * w`: the sword swept through every stored
turn. It began after some idle (an antic), then hit every light swing, and grew with each turn wound.

**Fix.** `this.rest` is wrapped into -π..π as it is stored. Nothing changes at `w` 1; out of a cut the twist fades in the
short way. A seeded fuzz (idles of 3 - 60 s, antics on, a light swing after each; 44 swings) had 21 swings with a 125 -
176° frame after the cut before, none over 10° after.

**Files:** src/entities/player/tripoClip.js, tests/integration/tripohands.mjs.
**Tested by:** tripohands, "out of a light swing, after the idle antics": a light swing with the twist wound two turns
(98° a frame without the fix, 4.8° with it; ≤ 25).
