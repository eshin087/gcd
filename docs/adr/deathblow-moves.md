## ADR-deathblow-moves — The deathblow's sets: today's and the iai, dealt from a shuffled bag (2026-12-06)

**Context.** The owner (2026-12-06): "the deathblow animations and sword motion/attacks look boring and look like the
normal attack. lets think of completely new cool epic weight impactful new hits instead of reusing the default
attacks". Four sets were built behind `?dbMoves=` and filmed on decision pages over ten rounds: heavy, the iai
(an iaido flash draw, after a reference clip the owner sent), brutal close combat and an air juggle. Also asked the
same day: no screen-wide slash lines on the deathblow, and the boss alive until its last blow.

**Decision.**
- `?dbMoves=0|iai|phantom|mix` (src/entities/player/deathblow.js). `0` today's blows from the light combo's clips (kept: "i
  really like the 'today' one"; its tempo quickens blow by blow on purpose). `iai`: a crouch with the sword sheathed
  (swings.js `dbIaiDraw`), he zips through the foe to stand `IAI.pass` m behind him on his line, the world goes still
  (`IAI.stillScale`), every cut lands as a straight line within ~0.4 s, the last knocks him backwards along the zip.
  `mix` (the default; the headless suites keep `0`): one set per deathblow.
- Which set the mix plays: `?iaiWhen=turns|streak|kill|big|bag`, default `bag` (the owner's pick: "big or killing
  makes it too rare ... dynamic and random"). `bagDeal` shuffles `MIX_SETS` from the run's seeded stream (`S.rng`)
  into a bag and deals it out: each set once per bag, so none plays more than twice running and each gets its
  share. A new set joins by being listed in `MIX_SETS`.
- The iai's ending (src/combat/killLance.js): its beam leaves the foe's back along the zip and stops `iai.gapMin` m
  before the hero (`iaiRoom`), and `?iaiBurst=0|a|b|c` replaces the round burst, crescent and sprays; default `c`,
  the cuts (each cut a thin line across him that splits and slides apart into needles).
- The pose (ten rounds, measured with a probe: the blade's points against his body's meshes, his elbows and hands,
  and the draw every 3 ms): the hilt beside his left waist, the blade near level with its flat toward his body
  (keyed `f`), both hands on the hilt (`two`), the hips and chest turned to his left; the finish arm out to his side
  a little behind the shoulder, the blade rising, the free hand at his chest. `ownHand` (anim.js) keeps a clip's
  keyed free hand from offHand.js's look.
- The HUD's screen-wide slash line (`.ab-slash`) is not drawn on deathblow blows (`?dbScreenCut=1` brings it back;
  the dodge flurry keeps it), and the foe keeps 1 hp through every blow before the last (takeHit's `spare`).

- The phantom steps (`phantom`, 2026-12-07, joined `MIX_SETS` on the owner's yes in round 2): `PHANTOM`'s flicker to
  a point round him before each blow but the X (bearings `bear` off his front, each `minTurn` from the last;
  `phantomStep` is the iai's teleport), today's cuts never the X's own (`phantomX`), the X from his front, no
  run-through. Its finisher `fallingBackhandRest` (swings.js) keys its free hand down to the stand's rest (`FH.rest`,
  `ownHand`): offHand.js's look lingers after every one-handed attack, and the owner wanted the hand down after it.

**Turned down and deleted.** Heavy: its contact froze with the blade at the coil ("hitting empty air"); the sets now
wait for their clip's contact key (`deathblowWaits`). The air juggle and brutal close combat: the owner kept today's.
In the iai: a fist round the blade holding the scabbard (we draw no scabbard, so it read as the blade clipping
through the hand), a crouch with the hands at his chest over an upright back, a deep forward lean with the hilt
low, a full side-on twist (the blade hid inside his cloak), a finish raised over his shoulder; bursts a (the cross)
and b (needles).

**Consequences.** Four more sets are next (reverse grip, whirlwind, the pin, sheathe and open; the phantom steps joined), each
joining `MIX_SETS`. `node tests/integration/duel.mjs . deathblow` ((sets) block) holds every set's run, the iai's
knockback and beam room for every burst, the when rules and the bag's deal.
