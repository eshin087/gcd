# scripts/bosses — looking at every boss, and measuring him

What the pass on the bosses' bodies was made with (ADR-boss-anatomy). Everything here reads the game's own tables, so a new boss, move
or phase needs no change, except where a line says so. Nothing here ships.

A duelist has two bodies with `?anatomy=` on: the one the fight is played on (exactly the one before) and the one that is drawn.
Every tool names both: old → new. `a` ships since 2026-12-25 (the owner's pick), so a tool that is given no switch shows the new body;
`--query=anatomy=0` is the bosses before it.

| Tool | What it answers |
|---|---|
| `inventory.mjs` | What is there: every boss, phase, move, form, state and reaction clip, out of the level registry. |
| `film.mjs` | What does it look like? Contact sheets of any move or state in the real page: the bare body from any side (right limbs blue, left amber, weapon pale, cloth dark, whatever is under the floor red) and the game's own picture. |
| `meter.mjs` | What is wrong with how he stands, headless, all nine duelists: feet in the air at a blow, slides, knees off their feet, ankles, elbows, arms through his body, jumps, poses he would fall out of. |
| `rawKeys.mjs` | A duelist's moves as they are keyed, without the foot planner, the layers or the drawn clock: where a limb leaps because its keys do, ways home after the last blow that rush (`--home`), or any channel frame by frame (`starless riposte2 3 1.3-1.5 bodyY,yaw,rH.x`). A leap that is not here is made by a layer: `meter.mjs --at=pop`. |
| `contactMeter.mjs` | Is a blow drawn once, and where the fight has it? Every blow against a hero who is hit, guards, parries, dodges or is not there. `contactFilm.mjs` films the same, close, with the hero. |
| `trunk.mjs` | Do hips, chest and arms go one after the other, into a blow and home from it? `--curve` prints one of them. |
| `reactMeter.mjs` | What a hit, a break, a fall and a death do with him: slides, knees, soles, what goes through the floor. |
| `clothMeter.mjs` | What hangs on him: through the floor, through his legs, level like a board, folded, still. Slow: name a few moves. |
| `wyrmMeter.mjs`, `wyrmSheet.mjs` | The same two questions for Vaelgrim, who has a rig of his own (`wyrmStage.mjs` plays him headless). |
| `haulerMeter.mjs` | … and for the Hauler: soles, folds, joints, plates under the road. |
| `parity.mjs` | Is it still the same fight? The same seeds and inputs in the real page on two or three builds, frame by frame. |
| `report.mjs` | The meter's files as two tables: `measurements.md` (before → after) and `coverage.md` (what was filmed, recorded and looked at). |
| `soles.mjs` | How far a shoe's sole is under its ankle, read off the shipped models (`duelist/soles.js`). |
| `stage/<level>.js` | Sets up the moves that refuse to start in an empty arena (a pillar to kick, a car to throw). |
| `lab/` | Records the review for the Motion Lab: its own README. |

```bash
node scripts/bosses/inventory.mjs .                                   # the whole roster (--only=ash, --json=file)
node scripts/bosses/film.mjs --level=ash --moves=plumThrust --phase=1 --views=fr,right --ascii --query=anatomy=a --out=.moves/x
node scripts/bosses/film.mjs --level=ash --moves= --states=approach,pass --phase=1 --views=fr --out=.moves/x   # (--moves= : no move)
node scripts/bosses/meter.mjs ash,fox --states=0 --phases=1           # one line a boss, and the worst takes
node scripts/bosses/meter.mjs ash --moves=plumThrust --at=jump,twist  # when, and what did it
node scripts/bosses/meter.mjs ash --moves=plumThrust --rows=0.5,0.8   # both feet, frame by frame
node scripts/bosses/meter.mjs ash --walk=1 --all=1                    # on foot: the hero stands, circles, runs past, weaves, runs along a wall (--walk=wall: one)
node scripts/bosses/meter.mjs ash --moves=leapSpin --at=pop --look=walk,stand,feet,legs,arms,poses   # with some pieces only: which layer makes it
node scripts/bosses/rawKeys.mjs foundry                              # every leap in his keys · --home: ways home that rush
node scripts/bosses/contactMeter.mjs ash --moves=crane --heroes=hit,guard --trace
node scripts/bosses/parity.mjs ash --secs=40 --seeds=2 --previous=../<old checkout>
node scripts/bosses/parity.mjs veil --moves --phase=2                 # every move of a phase instead of a fight
```

How to use them, in this order: film the move and look; find the first wrong frame, then the first wrong joint in it; `--at` and `--rows` say
which layer did it; mend it there; film again, and measure the other bosses the same layer moves. A number says that something changed, never
that it looks right.

- `film.mjs`, `parity.mjs` and the recorder take turns at the machine (a few browsers at once, whichever checkout they come from).
- The headless meters play the older figures' joints without their skins; the page shows the shipped models. A fault of a skin, a hand or a cloth is only
  seen on film.
- Pictures and recordings go to `.moves/` (git-ignored). Delete them when they have been looked at.
- The bars that must hold are tests: `tests/integration/anatomy.mjs` (`twin`, `fight`, `joints`, `legs`, `walks`).
