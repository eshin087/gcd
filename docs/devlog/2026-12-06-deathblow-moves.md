## 2026-12-06 — The deathblow's sets: today's and the iai, dealt from a shuffled bag (combat/deathblow-fixes, ADR-deathblow-moves)

**Why:** the owner found the deathblow's blows "boring" ("look like the normal attack") and asked for new ones, and
for the screen-wide slash lines to go. Ten rounds on decision pages followed (clips at the game camera and four close
angles, before over after).

**What changed:**
- The deathblow draws no screen-wide slash line (`?dbScreenCut=1` the before), and the boss keeps 1 hp until its last
  blow, so the whole combo plays and its finisher fells him.
- `?dbMoves=0|iai|mix` (deathblow.js), default `mix` (headless `0`). The iai: crouch, zip through, stillness, every
  cut at once, the last knocks him back along the zip; its clip `dbIaiDraw` (swings.js) with `ownHand` (anim.js).
- `?iaiWhen=` (default `bag`: `bagDeal`, a shuffled bag of `MIX_SETS` from the run's stream).
- killLance.js: the iai's beam stops 1 m short of the hero (`iaiRoom`); `?iaiBurst=0|a|b|c`, default `c` (the cuts).
- decide.mjs: a compare clip's caption names its rows by their labels.
- Heavy, the air juggle and brutal were built, turned down and deleted.

**How the pose was found:** a scratch probe ran the iai headless in a browser and measured the blade's points against
the hero's meshes, his elbows and hands, at the crouch, through the draw every 3 ms, and at the finish. Round 9's fist
on the blade (holding a scabbard the game does not draw) was the "clipping" the owner kept seeing; both hands on the
hilt fixed it.

**Files:** src/entities/player/{deathblow.js, swings.js, anim.js}, src/combat/killLance.js,
src/entities/enemies/duelist/duelist.js, src/ui/hud.js, scripts/moves/decide.mjs, tests/integration/duel.mjs,
docs/adr/deathblow-moves.md, HANDOVER.md
**Tested by:** `node tests/integration/duel.mjs . deathblow` ((sets): each set's 7 blows, never hurt; the iai behind
him, knocked back along the zip, the beam short of the hero for every burst; the when rules; the bag's deal of 40).

**Next:** the five combos the owner picked (phantom steps, reverse grip, whirlwind, the pin, sheathe and open), each a
set in `MIX_SETS`, filmed and reviewed the same way. **Open:** none known.
