## ADR-rest-twist-idle — The rest hand's forearm turn held through the idles (2026-12-10)

**Context.** The owner, 2026-12-10: "while idle, gcd's sword movement twirls randomly, similar to the previous bug where
it happened after a light attack (PR 345) but this time its happening throughout the different idle animations". A probe
stood the game's hero (`tripohands`' stage, the page's defaults, at ease) 240 s through the idles and measured the rendered
sword every frame. Worst per frame, the rest hand on / `?tripoRest=0` (the pose's own sword): the shoulder carry rolled
51° round the blade / 7°, the figure-eight 72° / 13°, the toss 17° / 3°, the put-away 12° / 5°; the blade's direction
jumped up to 139° in a frame (133° in the shoulder carry, every time it played). Two causes, both in
`TripoGrip._restHand` (`player/tripoClip.js`):
1. its turn of the forearm round its own line (`rest`) is kept relative to the forearm the elbow solver (`_elbow`) has just
   set, and that solver's own turn flips across ±`TWIST_MAX` the short way round (+92° → -92° in one frame; the same flip
   ADR-fore-twist found in the cuts). `rest` kept its value, so the sword flipped with the forearm;
2. where the pose's blade comes near the forearm's own line (onto the shoulder, the eight's loops), every turn of the
   forearm lays the blade about as well; the best one runs round the arm at `REST_RATE` (10 rad/s) and the sword rolls
   round with it.

**Decision.** `REST_TWIST_HOLD` (on; `?restTwist=0` as before): (1) a jump of the solver's turn of `flip` (90°) or more in
one frame is taken back by the rest's turn, so the forearm's whole turn carries on; a smooth turn of the solver's own is
kept (taking those back too swung the blade 27° a frame at the toss's catch, where the solver turns 66° over four frames
to follow the hand); (2) the rest's turn moves at `REST_RATE` times a share of the 24 candidates' spread (max - min of
their scores): none below `c0` 0.6, all of it from `c1` 1.2.

**Tried and dropped.** (a) The whole turn kept continuous, smooth changes included: the toss's catch above. (b) Letting the
blade go to the pose's where the rest hand cannot reach it (the best turn 40 - 60° and more off the pose's blade), as into
a cut: the two swords are up to half a turn apart round the blade, so the fade between them is itself a twirl (salute,
perch, eight 15 - 21° a frame), and a slerp across half a turn changes side (77° in a frame); a blend with the turn's sign
kept from frame to frame took that jump away but not the twirl. (c) The wrist bent further toward the pose's blade: no
better, the roll is round the blade. (d) `REST_RATE` 6 or 4: the shoulder's roll unchanged (16.6°), the blade's worst
step worse (40 - 47°).

**Consequences.** The same 240 s: the blade's worst step 139° → 25° a frame (frames over 25°: 23 → 0, over 15°: 84 → 35;
the pose's own: 0), the eight's roll 72° → 7°, the shoulder carry's 51° → 17°, the put-away's 12° → 7°; the stand, the walk
and the quiet idles unchanged. Left: the shoulder carry's swing up still rolls the sword ~17° a frame for a few frames:
the elbow solver turning the forearm to follow the pose's hand, not the rest hand; the toss's catch 16° (the sword handed
back from the air, as before). `?foreTwist=a` (ADR-fore-twist, the owner's pick pending) removes the solver's flips at
their source; with it on this hold still helps (its taking-back of flips then does nothing). Held by `tripohands`: the
shoulder carry and the figure-eight played at ease (`?restTwist=0`: 130° and 143° a frame, FAIL). The move sheet films
any idle: `scripts/moves/sheet.mjs --actor hero --move idleShoulder|idleEight|idleToss|idleSalute|idleStow`.
