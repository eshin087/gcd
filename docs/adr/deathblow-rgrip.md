## ADR-deathblow-rgrip — The reverse grip deathblow: a toss into the backhand grip, close cuts round him, the thrust (2026-12-08)

**Context.** One of the five new deathblow sets the owner picked on 2026-12-06: "he flips the sword to a backhand grip,
a close flurry of short cuts stepping round him, then flips it back for a thrust through him". Five filmed rounds on
2026-12-08. Round 1: the 4th and 6th cuts (a pick driven down) looked bad. Round 2: "gcd should always have the blade in
the reversed natural position after every attack ... he keeps changing grips and poses": one guard between every cut,
the blade on one side of the fist, the pick replaced by a rise. Round 3: the turn of the blade out of the parry looked
off. Round 4: it still read "neutral to reverse grip to reverse grip again", and the backhand out to the right (cuts 1, 3,
5) was "unnatural and awkward"; the owner asked for the sword to be "thrown lightly upwards to the right" and caught in
the reverse grip as it falls. Round 5 was approved: "looks good lets ship it".

**Decision.**
- `?dbMoves=rgrip` (src/entities/player/deathblow.js `REV`), and in the shuffled bag (`MIX_SETS`, ADR-deathblow-moves):
  the first blow steps in to `gap` 0.95 m, each cut after it steps `step` 32 deg round him (one way), the last is
  today's thrust in the forward grip. Never the same cut twice running (`rgSeq`); the first cut is `rgOut1` or `rgHook1`,
  then `rgOut`, `rgHook`, `rgRise`.
- The reverse grip is a joint under the hand (model.js `rig.blade`, child of `rig.sword`; the weapon hangs on it). The
  animator turns it half round about an axis across the forearm (anim.js `_bladeRevPose`, `revHold` / `bladeRev`), so
  every clip key gives the HAND's frame; swings.js writes the reverse-grip keys through `rg(az, el)` from the real blade's
  direction. Every reader of the blade's line (hit sweep, trails, streak effects, the streak counter) reads
  `rig.blade ?? rig.sword`.
- The toss (the first blow's wind-up, `REV.flipWind` 0.72 s): the hand dips, flicks up and out to the right and lets go at
  `REV.toss[0]`; the blade flies in the body's frame (anim.js `_tossBlade`, `REV_TOSS`: a 0.34 m rise over the straight
  line, a half turn over to his right, eased onto the catch's own frame) and is caught point down at `REV.toss[1]`
  (deathblow.js drives `anim.revToss`). The first-cut clips set `ownWind`: the combo's feel warps every wind-up onto an
  early curve, which ran the hand's toss keys long before the blade's flight.
- One guard (`RG_GUARD`: the fist before the right chest, the blade back along the outside of the forearm, the point low
  behind the right hip) between every cut; `REV.settle` lets each cut play out into it before the next starts.
- The out cut keeps the fist within ~0.4 m of the shoulder (`h` is from it), the elbow bent and out to his right, and
  ends before his right shoulder: further out the blade ran in line with the forearm (a broken wrist) and snapped back.

**Consequences.** Four sets in the bag (each once per bag). A reversed blade within ~60 deg of the forearm's line reads
as a broken wrist: keep blade-to-forearm at 110-160 deg with the elbow bent. Turned down: the pick driven down, the
spin of the blade inside the hand (over the knuckles or in place) as the way into the grip. The duel suite's (sets)
rows check the order of the cuts, every cut reversed and the thrust forward, the toss (the blade out of the hand and
caught), the point never in the floor and the steps round him.
