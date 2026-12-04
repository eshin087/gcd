## ADR-hero-joins — Smooth joins between the hero's moves, behind `?joins=` (2026-12-02)

**Context.** On 2026-12-02 the owner studied a reference game and picked four of its mechanics to bring into gcd;
one was "smoother joins between moves": nothing popping or stopping dead between a swing, a parry, a roll and the
run. The hero's animator (`player/anim.js`) builds a target pose per clip and, on a clip change, cross-fades from a
SNAPSHOT of the pose he was in (`play()` → `this.from`) with a smoothstep weight over the clip's blend time. The
snapshot has no speed. Measured (`tests/integration/moveChecks.mjs`, the hero's takes, 60 fps): the parry's
recovery into the stand stops the blade dead (the tip at 142 mm a frame falls to 30 on the join frame, then speeds
up again: its worst second difference there, `popOut`, 166 mm/f²); the roll's way out pops at 185 mm/f².

**Decision.** `src/entities/player/joins.js`, the hero only (an animator with `opts.freeHand`), three forms beside
today's, `?joins=0|a|b|c`, default `c` (the owner picked it on film, 2026-12-02; `?joins=0` is the old way):
- `a` inertialization with Bollo's quintic (GDC 2018): the new clip shown at once plus an offset (old pose - new)
  that keeps the old speed and dies to zero exactly when today's fade would end. Fitted on the first frame with the
  new clip's speed taken as 0, fitted again on the second from what was drawn, less the clip's measured speed.
  Its starting pull is capped at the fade's own (6 x / T²; Bollo's 20 x / T² jerked a joint at rest).
- `b` the same offset on an exact critically damped spring (Holden, Spring-Roll-Call), halflife 0.3 × the blend.
- `c` dead blending (Holden 2023): today's cross-fade, but from the old pose CARRIED ON at its speed, that speed
  dying away (halflife 0.5 × the blend, 30-90 ms), instead of from a frozen snapshot.
All closed-form or exact per step (stable at the 42 ms frames of a slow phone); speeds clamped (24 rad/s, 9 m/s);
nothing allocated per frame. The blade's direction keeps the cross-fade's way round the body (`dirLerp`: never
through the back-left below the shoulder): `a`/`b` offset its azimuth and elevation on the fade's branch, `c` carries
its heading and hands it to `dirLerp`. Channels a windup path drives (`pathCh`) and a clip played with blend 0 (an
impact's contact, held by a freeze) get nothing. Hooks in `anim.js`: the constructor, `play()`, `update()` (the fade
branch and one `note()` of the frame's pose before the feet), `reset()` and the NaN guard.

**What the measurements said.** `a` and `b` carry the speed (the parry's recovery no longer stops: 142 → 136 → 75 mm a
frame) but show the new clip's own first frames in full, which the fade's weight used to hide: the hero's clips were
authored for a fade and several start abruptly. The guard raised from the stand got a harder start (`popIn` 160 →
207 with `a`, 243 with `b`), and a guard raised in a swing's recovery showed a new jolt at the join on film. `c` keeps
the fade's weight, so the new clip comes in as gently as today, and only the stop is gone: parry `popOut` 166 → 68,
the roll's 185 → 123, the turning combo's 51 → 44; no hero take measured worse. The light combo's joins do not
change under any form: every swing already starts from the pose he is in (`swings.js` u = 0), with no cross-fade.

**Not done.** A channel mask for upper-body overlays (the reference blends a swing over the run on the upper body
only): the hero has no overlay clips to mask today. The bosses' joins (the duelist engine) are untouched.

**Consequences.** On by default since 2026-12-02: the owner watched the films and picked `c` (the only form with no take worse; `a` and `b` stay behind the switch).
Headless suites stay on `0` (`GCD_JOINS` sets one for a before / after).
Guarded by `node tests/integration/integ.mjs . joins`.
