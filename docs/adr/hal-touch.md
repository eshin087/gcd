## ADR-hal-touch — Halcyon comes down out of his dash on his feet (2026-12-22)

**Context.** The owner rated his approach "bad, stiff" on 2026-11-30, and it held on his Tripo model when it was checked again
on 2026-12-22. Filmed and read frame by frame, coming in from 9 m:

- His right ankle jumps 1.36 m in one frame at 0.18 s, his hips swing 60 degrees round with it. Before that, from 0.10 to 0.18 s,
  he flies bent double: the trunk level, both legs straight down as if he stood on something.
- **The lean is read straight off a velocity that steps.** The brain hands his root 22 m/s in one frame and 7 m/s, turned by 66
  degrees, in the next. The drawn lean is a function of that number, and his legs hang from it. The same step at the start of
  the dash makes the smaller jump there.
- **The foot planner runs in the air.** It plants a foot a metre up at 22 m/s, drags it, lets go; then, while he circles half a
  metre over the street, it steps his feet on nothing.
- **He never comes down.** Landing between moves is the owner's pick (`?halLand=a`), but it waits for 3.6 m/s and his super speed
  (`?halZip=a`, also a pick) circles at 7: in a minute at 9 m he landed 0 times.
- His model's own walk and run only go forward, and in footwork he goes round the hero.

**Decision.** `?halTouch=0|a|b` (live; **`b`, the owner's pick, 2026-12-22**: "the planted landing"; `0` the motion before, `a` the
option not taken), with `?halLand=a` on his model only. Under it his footwork has weight, and the poses have something true to
follow (`halcyon/touch.js`, drawn by `poses.js` `touchLoco`):

- **His root gathers speed and brakes** instead of stepping: 680 m/s² into the dash, 140 - 160 out of it. His top speed (34 m/s)
  is untouched. From 9 m he reaches the hero in 0.30 s where he took 0.21.
- **Three states.** `air`: his legs hang or trail along the dash and none of them is planted (`pilot.aloft`, one condition in
  `anim.js` `_feet`; undefined for everybody else). `flare`, the last 0.18 - 0.25 s: his chest comes up, his legs swing under him,
  each along one curve from where it was and at the speed it had, and the first foot reaches for the street. `down`: that foot, then
  the other; his hips go on down at the speed he fell, on a spring, and come up; his trunk folds a moment after them.
- **He lands on the outside foot** of the way he goes round next, and does not change his mind about the way while he lands.
- **On his feet he goes where his hips point**: up to 60 degrees off the hero, his eyes on the hero, the arms swinging at a run.
- **His shoulders turn against his hips.** The duelists' walk takes the hips' swing from the hero's and leaves out the shoulders that
  answer it, so hips, chest and eyes went 20 degrees to and fro as one block with every stride (a blind reader: "hips and chest turn
  as one"). Now the hips swing, the chest moves by 4 - 10 degrees and the eyes stay on the hero.
- **`a` lands running** and goes on round the hero at the 7 m/s he circled at before. **`b` plants himself**: a deep lunge held a third
  of a second, arms out, then he rises, folds his arms and walks round at 3 m/s. `b` is the calmer, prouder one and the easier to
  read; it also takes some speed out of his footwork, which `a` does not.

His skin is mended under either of the two new switches (this one and `?halBackhand`; `tripo.js` `skin.mend`), and is as baked again with
both off. Seventeen small pieces of his boots' cuffs were bound partly to his cape in the bake, and stretched into a thin blade up
to 0.9 m long whenever boot and cape parted (0.77 m in the approach before; a blind reader saw "a thin strand joins cape hem to
boot"): they ride the leg. Four long triangles of the cape's inner cloth lay straight across the line it bends at, and came
out through its back as a dark hole in a deep wind-up: they are folded away.

**Consequences.**
- From 9 m no joint moves more than 20 cm in a frame, in his own frame, and the largest jolt is 15 cm (before: 95 and 164 headless;
  136 on the film). In a minute of a fight in which the hero keeps 9 m away: 0 frames past 30 cm (before: 90), 8 landings with `a`, 4
  with `b`.
- Phases 2 and 3 chain his moves so fast that a landing seldom finishes (0 or 1 in 35 s): he mostly dashes from one move into
  the next, and there it is the dash and its brake one sees.
- He attacks as often as before: his cues a minute with `0` / `a` / `b` are 48.7 / 46.5 / 47.8 in phase 1, 56.7 / 57.5 / 57.1 in phase 2
  and 58.1 / 58.0 / 58.1 in phase 3 (the pressure meter, `city.mjs . pace`, a minute a phase, 11 seeds; each +- 0.9 to 1.9).
- A hero who runs from `b` makes him hop after them: he gathers speed slowly on foot.
- Stopped by a wall or a car he runs his stride down in a few frames rather than in one.
- `b`'s lunge is held low for a third of a second with nothing after it. One of the two readers of the options thought it could
  pass for a wind-up. His blows carry their cue, the landing none.
- Every duelist's walk has the block above (hips, chest and head as one): a follow-up for the shared engine, not this change.
- His moves do not know about any of it: `glide` and `height` act in footwork only, so windups, hits and the way into a blow
  are as they were. At `0` every joint is where it was, to the last digit.
- The release build leaves his model out (ADR-hal-tripo), and the body it draws has no legs for the floor: on the live site he
  still hovers between moves until the model ships.
- Tested by `tests/integration/halMotion.mjs`.
