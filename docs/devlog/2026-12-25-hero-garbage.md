## 2026-12-25 — The hero's frame without its garbage (claude/silly-yalow-4c2fe2)

**Why.** The hero's own code made 2.9 of the 3.2 MB of garbage a drawn frame left in Chrome. It was found while
counting what the boss overhaul costs a frame. The browser has to stop the game for a moment to collect it, and the
goal is 60 fps on every device (ADR-206). Nothing about how he looks, moves or plays was to change.

| a frame (the Ashfall Courtyard, the same seeded fight) | before | after |
|---|---|---|
| Chrome 159, everything | 3,187 KB | 439 KB |
| Chrome 159, the hero's code | 2,893 KB | 257 KB |
| node 22, everything but the picture | 5,246 KB | 693 KB |
| node 22, the hero's code | 4,888 KB | 541 KB |
| three.js objects the hero makes | 998 | 471 |
| Chrome 159 on a second level (the Hall of Falling Script), everything | 2,488 KB | 325 KB |
| Chrome 159 on that level, the hero's code | 2,234 KB | 176 KB |
| Chrome 159, the time its script takes on this PC | 6.3 ms | 4.8 ms |
| Chrome 159, stops to collect the garbage | one in 10 frames | one in about 80 |

The time is the mean of three runs of each code, by turns, over the same 600 frames (headless, 640x360, an
i9-14900KF; before 6.2 to 6.5 ms, after 4.7 to 4.9). The stops were short here, 0.04 ms a frame before and 0.01
after, so the gain is in the frame's own work: numbers no longer put into objects, and the cloak's fixed weights worked
out once.

**What it was.** Hardly any of it was written as `new`. V8 makes a small object of a number with a fraction when
it is handed to a function, or comes back from one, that was not built into its caller, and of every
`Math.hypot` result.
- **One plain list made every matrix in the game cost garbage: about 1,590 KB a frame.** `Vector3.fromArray` also
  reads the matrices' columns. Two small readers in the hero's motion gave it plain rows (`bladeEffects.js` `Path`,
  `gait.js` `tread`). From then on Chrome turned each matrix it read from a list of raw numbers into a list of
  objects, and every product of those matrices made more. The two now read their rows by hand. The rule is in
  ARCHITECTURE.md "Conventions".
- `TripoSkin.update` (`gear/tripo.js`) took a three-number `Math.hypot` for every point of the model, twice a
  frame: about 710 KB more. `Math.sqrt` of the same sum makes nothing, and it only scales the normals.
- The loops over his points moved them with `fromArray` / `toArray`, and three's `computeVertexNormals` with
  `setXYZ`, which the whole game calls with every kind of list. They use `points.js` now (`take`, `put`,
  `vertexNormals`): the same sums, on lists of floats only.
- `finishMantle` (`motion/floor.js`) was one function too long for V8 to keep its numbers as numbers. Each fold is
  a function of its own, in the same order, and what hangs on the rest pose alone (how much of each wrap a point
  takes, where the ribbon lies) is worked out once.
- The coat's push had two shapes of record for its four legs, so V8 kept giving up on the loop that reads them.
  They share one shape now, and the clearance is left in the record instead of being returned.
- `bodyClearance.js` made four or five vectors for each pair of an arm's sample and a part of the body: half of all
  the objects the hero made. They are reused.

**Proof that nothing visible changed.** The code before and after, side by side on the same random numbers:
- every vertex list the hero owns (positions and normals: 1.6 million numbers a frame), every joint and the fight's
  state, compared by a hash of their raw bits over 14,310 frames: a fight, all 99 situations of the training room
  (`src/dev/training.js`), charged blows in a row, and the fight again in costume 11, as the Wanderer, with the crystal
  blade and with the raw model (`?tripoFix=0`). Every position and every joint is the same to the bit. In one frame one
  number of one normal is the next float up (0.35392115, now 0.35392118): `Math.sqrt` rounded where `Math.hypot` did not;
- every changed line ran in one of those, or, where no fight reaches it, in a direct call of the old and the new
  function on the same random inputs: 6.8 million numbers, 0 differences;
- 1,800 pictures from the real page (Chrome, 1280x720), the same fight seen by the game's camera, close from the front
  and close from behind, with light and heavy blows, guard, parry, run, roll and idle; one run of the new code, three of
  the old. By their hashes 435 to 573 pictures are not quite the same between old and new, and 499 to 641 between two
  runs of the old. Of the 36 compared pixel by pixel, old against new differs in at most 27 pixels of one, the old
  against itself in up to 30: the graphics card's own noise, single letter strokes that sit on a threshold;
- in that page, over 1,800 frames of the same fight, the points he is drawn with (1.3 million numbers) and his joints are
  the same to the bit, so no stray pixel comes from here.

**Left as it is, on purpose** (KB a frame in Chrome): `tripo.js` `put` / `put2` take a three-number `Math.hypot`, but
only once, when the coat's core is built. `foldHem` (14) uses `Math.hypot` where it sets positions, and its result can
differ from `Math.sqrt` in the last bit. The cloth springs (`anim.js` `_coat`, `_streamers`, `_tips`, `_capeBend`: 36)
and the performance and gait layers (`performance.js`, `gait.js`: 42) keep many small vectors and quaternions between
frames: that is a redesign, not a reused scratch object. Not the hero's: `render/pipeline.js` (52), the living world
and the bosses.

**Files:** `src/entities/player/points.js` (new), `src/entities/player/gear/tripo.js`, `src/entities/player/anim.js`,
`docs/ARCHITECTURE.md` and, in `src/entities/player/motion/`, `bladeEffects.js`, `bodyClearance.js`, `collar.js`,
`digits.js`, `floor.js`, `gait.js`, `gripContact.js`, `limbs.js`, `palm.js`, `reach.js`, `seam.js`, `sleeve.js`,
`wrist.js`.

**Tested by:** nothing in `npm test` counts garbage, so no suite would fail if this were undone. The meters were
session scripts: Chrome's sampling heap profiler over the devtools protocol, and node's exact heap growth with the
collector held off. What the change must not break is held by the suites that build the Tripo hero (`tripohands`,
`gripreset`, `bodyskin`, `sprintpose`, `wildforks`, `duelcontact`, `dbfx`, `dbmatrix`) and by integ's `hero` and `looks`.

**Open.**
- Less for an iPhone than the table says, and not measured on one. Safari, and Chrome on an iPhone too, run WebKit's
  engine, which stores a fraction inside the value itself (NaN-boxing) and never makes an object of it, so most of this
  garbage never existed there. What it does gain is the halved number of real objects. The 1.5 ms is Chrome's, on a PC.
