## ADR-cleave-hold — The heavy's cleave: both hands to the end, the sword arm kept off the chest (2026-12-07)

- **Context:** the owner, 2026-12-07, on the Tripo hero's heavy strike: "the right arm transition from neutral to charge heavy
  still has moments where the right top arm shoulder already looks like its detaching/clipping from the body. during the swing
  the right arm detaches. the left hand also needs to stay holding the sword until the heavy swing animation is over before it
  lets go". Measured (a scratch harness on the real modules): the cleave's clip let the free hand go at u 2.25 (`two` 0) and it
  was 27 - 42 cm off the grip from 0.4 s into the swing; the diagonal cut to his left brought the sword elbow in to 1 - 9 cm of
  his chest's middle, the upper arm through the chest; and in the charge-up the upper arm, one rigid piece, turned 95 degrees
  round its own line (123 with `?gloveRoll=0`), its shoulder cap turning out from under the cloak.
- **Decision:** three switches, each on by default, each `=0` as before:
  - `?cleaveHold=0` (`swings.js` `cleaveHold`, `combat.js` `CLEAVE`): the cleave's finish keys keep both hands on the grip
    (`two` 1, the free hand's own look off); it lets go only as the attack blends back to the stand.
  - `?cleaveElbow=0` (`tripoClip.js` `CLEAVE_ELBOW`): the charge's elbow pole push (`CHARGE_ELBOW_OUT`) also runs through the
    cleave, so the elbow stays out at his right side.
  - `?armTwist=0` (`tripoClip.js` `TRIPO_ARM_TWIST`, `_armTwist`): the sword upper arm's meshes are turned back 0.7 of its twist
    beyond 0.35 rad round the arm's own line, as a twist bone shares a twist down the arm. Only the meshes: the elbow, the
    forearm, the hand and the blade are where they were.
- **Consequences:** the left hand is 11 - 12 cm off the grip through the cleave (the hold's own spacing) until 1.35 s; the
  elbow stays 15 cm or more to his right. The hits, the reach and the timing are the clip's as before.

### Second round (2026-12-08)

The owner, of the filmed page: the shoulder and the swing arm "still detach" ("at the 1.27 s mark the right hand completely gets
detached and looks detached multiple times after"); "the left hand and arm clips into the body during the transition to charge
heavy. the right arm and elbow animation and movement looks unnatural and buggy. smooth it out".

- **The detached hand was a bug, not the pose:** `TripoGrip._wristRoll` rolled the glove round the grip about its rest point,
  ignoring the grip swap (`gripSwapK`, the right glove 12.3 cm down the grip in two-handed holds; ADR-tripo-grip-order): in
  every two-handed swing the glove turned about a point 12 cm away and swung off the forearm. Now it rolls about where it is.
  The cuff's gap to the sleeve in the cleave: 16.3 cm at its worst before, 7.6 after. With it the cleave's elbow push is cut
  to `CLEAVE_ELBOW_OUT` 0.6 of the charge's (the wrist 48 - 54 degrees mid-cut; the elbow still 26 cm to his right).
- `?handsOut=0` (`tripoClip.js` `TRIPO_HANDS_OUT`, `_handsOut`): in the holds (the charge, the guard, the heavy's
  charge-up, the stand) the grip is eased forward just enough that the grip's top and the swapped glove clear his chest by
  6 cm (14 cm at most, at 0.06 s), the anchor shift with it: the left hand no longer sinks into the coat in the charge-up.
- `?handsOut=0` also turns off `_leftElbow` (`TRIPO_LEFT_ELBOW`): in those holds, while the left elbow is inside 27 cm of his
  middle and behind 12 cm in front, the left arm is solved again to the same wrist with its elbow pushed out and forward, its
  forearm's twist kept.
- `?elbowEase=0` (`ELBOW_SPRING`): the sword elbow's swing round the shoulder-wrist line follows a critically damped spring
  (14 /s in the holds, 30 in the cuts) instead of a capped turn, and its weight eases in: the swivel jolts at 0.15 - 0.18 s and
  0.33 s of the charge-up are gone. Left: the hand's first frame out of the stand (0.9 -> 6.6 cm a frame) is the heavy's
  shared entry blend (`ENTRY_EASE`), and the wrist bends ~100 degrees for about two frames at 0.15 - 0.18 s of the release.
