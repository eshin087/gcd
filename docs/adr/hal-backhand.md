## ADR-hal-backhand — Halcyon's Backhand, keyed anew: a wind-up one can read, hips then chest then arm (2026-12-22)

**Context.** The owner rated it "stiff, hard to read, broken anatomy" on 2026-11-30; checked again on his Tripo model on
2026-12-22. What the frames show, the hero 3 m off (the blow at 0.86 s):

- **One block.** His hips and his chest have the same heading, to 0.01 rad, in every frame. They stand still from 0.22 to 0.68 s and
  then turn together at 732 degrees a second, both at their fastest 0.03 s before the blow. The hand is at its fastest before
  they are, and is slowing down as it arrives (9 m/s at its peak, 6 at the blow).
- **Nothing to read.** The wound-up arm is folded on his chest, before it or behind his own back and the cape: at the game's camera
  his fist does not come out of his outline from any side (0 - 2 cm). Only the cue's flash tells the blow.
- **No follow-through.** From the contact the fist goes straight home to his chin while the body stands.
- The builder it comes from authors the hand's place and leaves the elbow to the solver, so the arm's shape in the wind-up is
  nobody's decision. It is shared with two more of his moves.

**Decision.** `?halBackhand=0|a|b` (live; **`b`, the owner's pick, 2026-12-22**: "use the overhead Backhand"; `0` the motion
before, `a` the option not taken): this one beat gets keys of its own (`halcyon/backhand.js`, through the realiser's `keysOf`). Its
clock, bait hold, cue, damage, zone and way over the floor are the beat's, unchanged.

- **The arm is authored as an arm**: a heading and a height for the upper arm and for the forearm, in his own frame. The hand's offset,
  the elbow's side and the fist's turn are solved from them once, through the same chain the rig has.
- **Hips, chest and arm have a track each** and leave one after the other.
- **The hold lives**: he winds the last tenth of the coil through it. (The key at the cock says nothing but `flat`, so the realiser's
  hold repeats that alone and every other field runs on.)
- **The arm carries on** out to his right with the chest behind it, then he gathers himself.
- **`a`**: the arm drawn straight across him at the shoulder's height, the fist out past his far shoulder; then the elbow leads and
  the forearm whips level across. **`b`**: the arm raised across him, the fist over his head on the far side, the whole body drawn
  back, thrown down across. `b` is the bigger warning and the bigger blow. No other blow of his at sword reach starts with a fist
  over his head.
- **The wound-up fist is out of his outline from the front as well as from the side.** The first version of both had it by his far ear,
  ahead of his face: plain from the side and, from the front, inside his outline from the first frame to the flash, less to see
  than before. The camera stands south of the fight and looks down 58 degrees, so with the hero below him his front is what shows:
  the fist has to go to his left, not only ahead of him.

One fault of the engine turned up on the way and is fixed for this option only (`halcyon.js` `_reachStep`): from 0.14 s before a
close blow the contact pass poses him at the blow every frame to see how far he falls short, and the animator remembered that look
ahead as a frame he had lived, so the head jumped 42 degrees and the elbow with it. (Every duelist whose neck is limited probably
shows it: a follow-up, not this change.)

**Consequences.**
- At 3 m: the hips are at their fastest 0.09 s before the blow, the chest 0.06, the hand 0.01; the fist arrives at 14 (`a`) and 16 m/s
  (`b`) where it arrived at 6. The chest is wound up to 36 degrees past the hips (0 before). The same order in phases 2 and 3 and
  out of reach at 6 m.
- Wound up, the fist reaches out of his outline in the game's picture (from the front, his left, his right, behind) by 19, 7, 33 and
  44 cm (`a`) and 10, 4, 51 and 50 cm (`b`), where it was 0, 0, 0 and 2. His left is the weak side: there it lies before his chest.
- The elbow is 156 - 159 degrees at the blow (165 - 167 before) and never folds under 65.
- He steps into it: at the blow the front knee is bent and the other leg is back, where his other blows keep a flier's long legs
  (`?halMotion=b`). `city.mjs` `halmotion` and `limbs` go on checking the Backhand of `?halMotion=`, at `?halBackhand=0`.
- The hero is hit on the same frame as before, from the same distances.
- It plays on both his bodies: the Tripo model, and the one before it, which the release build still draws (ADR-hal-tripo). The rig
  is the same, and the numbers above are within 2 cm and a degree there (filmed and measured on both).
- **Left as it is:** on the page, with gcd at ease, the fist reaches him about 26 ms before the blow, so for one frame it is 8 cm (in
  the city) to 15 cm (in the training room) inside him, and on the frame of the hit the contact pass (`?contact=b`, ADR-259) sets it
  back onto his body, where the hit-stop holds it: 0.36 - 0.43 m of jolt, where the hits of his opening string have 0.20 at most. The
  films the owner picked from have it. The headless suites leave the contact pass off, so their 0.21 m does not count it. To smooth
  it, bring the arm in about a frame and a half later.
- Tested by `tests/integration/halMotion.mjs`.
