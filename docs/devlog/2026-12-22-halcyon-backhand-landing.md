## 2026-12-22 — Halcyon's Backhand and his landing out of the dash (claude/halcyon-motion, ADR-hal-backhand, ADR-hal-touch)

**The goal.** The two motions the owner rated worst on 2026-11-30: his Backhand ("stiff, hard to read, broken anatomy") and his
walk ("bad, stiff"). Each got two options behind a switch, filmed beside the motion before on a decision page. **The owner picked
`b` of both the same day** ("use the overhead Backhand and the planted landing", then "put both motions in the game now"): they
are the default, `a` and the motion before stay behind the switches.

**What was wrong**, read frame by frame before any change:

- **Backhand.** Hips and chest have one heading in every frame and turn only 0.03 s before the blow; the hand is at its fastest
  before they are and slows down as it arrives. The wound-up arm lies folded on his chest, against him or behind the cape from every
  side. After the contact the fist goes straight home.
- **The approach.** His root steps from 22 to 7 m/s, turned by 66 degrees, in one frame, and the lean is read straight off that
  number: the body tips up 60 degrees and the ankle moves 1.36 m in that frame. He then never lands (he circles at 7 m/s, landing
  waits for 3.6), and the foot planner steps his feet on the air.

**What changed.**

- `?halBackhand=0|a|b`: this one beat has keys of its own (`halcyon/backhand.js`). The arm is written as the directions of the upper
  arm and the forearm, not as a hand's place; hips, chest and arm have a track each and leave one after the other; he
  winds on a little through the hold; the arm carries on past the blow. `a`: the arm drawn straight across him, the fist out past
  his far shoulder, whipped level across. `b`: the arm raised across him, the fist over his head, the body drawn back, thrown down
  across. Clock, cue, damage, zone, reach: the beat's own.
- `?halTouch=0|a|b`: his footwork has weight (`halcyon/touch.js`). The root gathers speed and brakes; three states, in the air, the
  flare (chest up, legs under him, one foot reaching), down (that foot, then the other, the hips giving on a spring). `a` lands
  running and goes on round the hero at the 7 m/s he had, `b` plants a deep lunge, holds it a third of a second, rises and walks
  at 3 m/s. On his feet the hips go where he goes, the shoulders swing against them, the eyes stay on the hero.
- His skin is mended under either switch (`tripo.js`): 17 loose pieces of his boots' cuffs were bound partly to the cape and
  stretched into a blade up to 0.9 m long; four long triangles of the cape's inner cloth came out through its back in a deep wind-up.
- A review link can land on a duelist's footwork: `?show=approach` stands the hero 9 m off again and again, he comes in, goes round and
  never attacks.

**Decisions.** The landing's `b` takes speed out of his circling (7 to 3 m/s), `a` does not: that is the choice between them. The
engine's look-ahead before a close blow (the head and elbow jump 0.14 s before it) is repaired for the new Backhand only, so that
nothing else moves. The same for the walk's missing counter-turn, which every duelist has: repaired for him, a follow-up for the rest.

**Verification.** With both switches at `0` every joint in ten seconds of a fight is where it was, to the last digit. Numbers, at 3 m
(before, `a`, `b`): the hips are at their fastest 0.03, 0.09, 0.09 s before the blow, the chest 0.03, 0.06, 0.06, the hand 0.09,
0.01, 0.01; wound up, his fist reaches out of his outline at the game's camera by 0, 19, 10 cm from the front and 0, 33, 51 from
his right; he is hit on the same frame.
From 9 m: the largest move of a joint in one frame 0.94, 0.20, 0.20 m; frames with a foot planted on the air 72, 0, 0. In fights of 20 - 30 s
in all three phases: no joint past 0.27 m in a frame of footwork.

**What the numbers missed.** The boot's blade and the hole in the cape (seen on a pose sheet), the feet's jump in speed at the flare (seen
on a strip), and the walk's block: hips, chest and eyes swung 20 degrees together with every stride, which a blind reader
called "hips and chest turn as one" while every check was green. And the first wind-ups of the Backhand: the fist by his far ear stood
clear of him from the side, my count of the arm's visible pixels called it better from the front too, and on the film from the front,
which is what the player sees with him above them, the arm lay inside his outline until the flash: less to read than before. The arm now
goes out to his left as well. Each has a check now.

**Read blind.** A fresh reader for every version (`move-watcher`), told nothing. The Backhand before: "it says he is coming, not what
will hit", "stops dead: no follow-through". `a`: "a right backfist from past his left shoulder, across his front at chest height", the
warning pose from 0.27 s, "the body drives the arm"; from his right side "cape covers the cocked arm", only the fist stands clear of
it. `b`: "a flying backhand chop", "right fist cocked overhead", the pose from 0.3 s, "the body drives the arm". Both also name the
stop at the blow, which is the game's hit-stop, and the glare over the fist there. (Two readers before them had the wind-ups from
before the arm went out to his left.) The approach before: "body snaps round in about 3 frames as the rush ends". `a`: small jolts at
the footfalls, "can't tell running from gliding" under the cape. `b`: "one foot plants ahead and the pelvis dips", and the low hold
"could pass for a wind-up".

**With the pick on.** The Backhand plays on the body before the model too (the release build and the headless suites draw that
one): the same rig, the same numbers, a check of its own, filmed beside the old one there too. That film showed what the headless
test cannot (it runs without the contact pass): for one frame the fist is up to 15 cm inside gcd, then it is set back onto him for
the hit. The approved films have it; ADR-hal-backhand says how to smooth it if anyone minds. The landing needs the model's legs, so on
the live site he hovers until the model ships. His fights in the pressure meter are the same to the last digit with the new
Backhand and the old.

**The release build** (what the live site will show). It starts; the new Backhand plays on the older body (the fist 21 cm over his
head, the old one's 18 cm under it, gcd hit within a frame of the blow) and he never lands. In the dev page, on his model, the
landing is what the headless test says: no joint past 0.20 m in a frame, where the motion before has 1.11 there.

**Moved.** Built on top of the bosses' body layer (draft PR 368, whose own pick is open), then moved onto `main` alone: neither
motion needs it. Found on the way, in that PR only: its release build never starts, because a module that waits at load time gets into
the circle of imports of the wyrm's attacks. Its session has the cause and a patch.

**Open.** In phases 2 and 3 his moves chain so fast that a landing seldom finishes. The shared causes (the walk's block, the
look-ahead) are follow-ups.

**Files:** `src/entities/enemies/halcyon/backhand.js`, `touch.js` (new); `halcyon.js`, `flight.js`, `moves.js`, `poses.js`, `tripo.js`,
`tripoClip.js`, `tuning.js`; `src/entities/player/anim.js` (one condition: a flier off the floor plants no foot);
`duelist/lookSwitch.js`, `src/dev/labLooks.js`, `src/dev/training.js`.

**Tested by:** `node tests/integration/halMotion.mjs . backhand|landing|fights` (run.mjs `halmotion 1/3 .. 3/3`); the link's situation by
`node tests/integration/duel.mjs . training`.
