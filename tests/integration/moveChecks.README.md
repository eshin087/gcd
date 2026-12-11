# The move checks (`moveChecks.mjs`): numbers for how a move looks

An opt-in, report-only suite. It plays every move of the hero and of every boss frame by frame on the real rig,
headless, and measures the five things the owner sees in a bad move: **stiff or robotic**, **no weight or
power**, **hard to read** at the game camera, **broken anatomy**, **pops at the joins**. It is for an agent who
has just changed a move: read the numbers instead of guessing, and compare against the version before.

It never fails a build. There are **no pass / fail bars**: every number is shown against the spread over
today's cast (min / median / max, outliers) and against the moves the owner has approved (the provisional
*good set*). The real bars get fitted from the owner's ratings (`--ratings`).

It is not registered in `tests/run.mjs` and changes no game file. To remove it, delete the six files listed at
the end.

## Commands

Run from the repository root. One node process at a time (the owner's PC is shared).

```bash
node tests/integration/moveChecks.mjs . list                    # every actor and its move names
node tests/integration/moveChecks.mjs . all                     # the table over every move of every actor (~3-4 min)
node tests/integration/moveChecks.mjs . good                    # the hero's moves only: the good set (~3 s)
node tests/integration/moveChecks.mjs . ash                     # one actor, every move
node tests/integration/moveChecks.mjs . ash fallingAsh          # ONE move: the one-screen report
node tests/integration/moveChecks.mjs . hero hit5_heavyCrush    # a hero row (combo rows: hit1_.. hit5_, join1to2 ..)
node tests/integration/moveChecks.mjs . ash --moves lotus,crane # some moves of one actor
node tests/integration/moveChecks.mjs . show [--rows file.json] # the table again from saved rows (default: the last all), no simulation
```

Flags (combine freely):

| flag | what |
|---|---|
| `--json <file>` | write the rows (schema below) |
| `--base <checkout>` | measure the same selection in another checkout too (a worktree of `main`, say) and show the difference: the one-move report gets `base` and `Δ` columns, a table run lists the changed headline numbers. The other checkout needs `node_modules/three` |
| `--ratings <file>` | read the owner's `ratings.json`, measure the rated moves, and print per symptom how well each metric separates the moves rated good from those rated bad with that tag |
| `--rows <file>` | with `--ratings`: use the rows of an earlier `--json` instead of measuring (no simulation) |
| `--cast <file>` | the cast spread to compare one move against (default: the last `all`, kept in the OS temp dir as `gcd-moveChecks-cast.json`) |
| `--noCast` | compare against the hero's good set only |
| `--progress` | print each move's time to stderr |
| `--query <a=b&c=d>` | switches, as in the page's URL: the hero (and the bosses) built with them on top of the game's defaults (`--query tripoSkin=1`) |
| `--base-query <a=b>` | with `--base`: the base run's own switches instead (`--base . --query x=1 --base-query x=0` measures a switch off against on in one checkout) |
| `--headless` | the test suites' build instead of the game's (below): how these checks measured before 2026-12-10 |

A one-move report compares the move with the hero's good set (always measured, ~3 s) and, when an `all` has
run from the same checkout before, with the whole cast. Run `all` once per session for the full picture.

A run over several actors measures each actor in a child process of its own, one after another (never two at
once): every build allocates large particle and geometry buffers, one big boss grows a process to ~1.6 GB, and
the whole cast in one process once ended in a segfault. One actor runs in the main process.

### After changing a move

```bash
node tests/integration/moveChecks.mjs . <actor> <move> --base "E:/path/to/a/main/checkout"
```

Read the `Δ` column on the metrics of the symptom you were fixing, then check the other groups did not get
worse. A flag `!` means the move is an outlier of the whole cast on the bad side (Tukey: past 1.5 IQR from
the quartiles); `·` means it is past the good set's range on the bad side. Neither is a fail. The two disagree
on purpose: `!` misses a fault the whole cast shares (today nearly every boss strike peaks on one frame, so
none is an outlier on `peakSpread`); `·` shows it, and says nothing where the good set is itself extreme (the
hero's cuts pop by design).

## Which hero: the game's (ADR-move-checks-game-hero)

About a hundred switches in `src/` take the browser's default only when `location` exists, and the test suites'
build otherwise: the Tripo look's fixes (`TRIPO_FIX`), its segmented arm and grip solver, its own walk and run
clips, the stance held while locked on, the hold, the light step, the polish of the combo. Until 2026-12-10 these
checks ran with no `location`, so they measured a hero no player sees: the Tripo outfit raw (48 k triangles, one
bending part), on the old stance, arm and combo clips. Now the run is given a page address
(`http://localhost:5173/` plus `--query`) before the game is imported, so every switch takes what the game takes
with a bare URL: the hero you play (75 k triangles, the cloak, the skirts and the free hand bending, the game's
hit 3 `flipCut` and hit 4 `straightThrustB`). `--headless` measures the old way. The cast spread saved by `all`
records which build made it and is only compared with a run of the same build.

What changed on the first run (2026-12-10, headless → game): the roll's biggest one-frame move 377 → 3019 (the
sword's tip at 0.33 s, the end of the roll: the owner's 2026-11-30 note "the sword motion from roll to getup
doesn't follow"), the join from hit 3 into hit 4 `jumpV` 27 → 73 cm, the run's `wrist` 15° → 82° and its foot
`slide` 0.26 → 0.71 m.

The other suites (`tests/run.mjs`) keep the test build on purpose: one more object in a build draws more uuids
from the seeded `Math.random` and moves every seeded fight.

## What is played

- **The hero** (on the Ashfall Courtyard, the Ash Disciple standing 14 m north with his AI off, the hero facing
  him): the shipped light combo (`combo a`, the game's default; the headless suites keep production's old combo,
  these checks set the game's) clicked through as each hit's recovery begins, one row per hit
  (`hit1_drawCut` .. `hit5_heavyCrush`, the ending slash last) and one row per join (`join1to2` .. `join4to5`,
  from hit N's contact to hit N+1's); hit 1 from rest (`single_drawCut`, into the hold and back); `dodge` (a roll
  forward); `guard` (the braced guard raised, held 1 s, let go); `parry` (a real parry of the disciple's blue
  falling cut, the tap 0.1 s before its impact); `stand` (explore, 3 s); `hold` (the fight hold, 3 s); `run`
  (north toward the foe, 1.6 s steady); `strafe` (east, across the foe; not in the good set). The hero wears the
  game's default outfit (the Tripo hero) with every browser default on (above).
- **Every duelist-engine boss** (the Ash Disciple, the Starless Lord, Tian Lei, Wen Yao, Lu Wusheng, Xin Yi,
  Halcyon, Bai Wuji, Anselm): every move in its `moves.js` (transitions included, `hidden` ones not), triggered
  through the Lab hook `d.debug.trigger` in its own form (`setForm` / `setPhase` / `enterPhase`), his AI off, the
  hero standing still (god mode) at the middle of the move's band, as `swordAudit.mjs` does. Each move is
  played on a fresh build with the same seed, so a number never depends on what else was measured.
- **The Cinder Wyrm**: every attack in `dragon/attacks.js`, started with `d.brain.startAction` from a settled
  wyrm in its phase, as `integ.mjs wyrmmotion` does. A subset of the metrics (`moveWyrm.mjs`).

Hit-stop is switched off while recording (`game.hitstop` does nothing unless `G.allowHitstop`): a blow landing
on the still hero would freeze the clock for a few frames, and a move with frames cut out shows a fake snap at
the contact (found while building this: the Ash Disciple's falling cut read as a 636°/s chest snap that is
not in the move).

## How it is measured

- **The skeleton** is read with the drawn lean off (`model.js installLean`: the drawn root is `T · lean shear
  · R · draw scale`; gameplay, the IK and the hits read it off), so lengths and angles are the 1.85 m body's in
  metres and every actor shares one body size. **The screen** metrics read the points as drawn (lean and draw
  scale on).
- Frames: *rel* = a point minus the root's position (the body's motion, his turning in it, his travel over the
  ground out of it); *his frame* = rel turned into the root's facing.
- **The game camera** (`config.js camera`, `cameraRig.js`): a fixed yaw looking north, pitched 58° down, 36 m
  from the focus, a 32° vertical field of view, 16:9, read at 720p: 34.9 px per metre at the focus. The actor
  is placed at the focus. The table shows the **game facing**: the hero facing north (his back to the lens, as
  he walks into an arena), a boss facing south (toward him and the lens). The JSON also has every screen metric
  at its worst of the four facings (`four`).
- **A strike** is a boss's beat that is not a feint (its windup start, its impact frame) or a hero hit (its
  first frame, and its contact: the tip's fastest frame inside the hit's active frames). Strike metrics are
  taken per strike; a move shows its **worst** strike for a metric whose bad side is known, else the median.
- **The strike window**: from the end of the held windup pose (or the windup's start when it holds nothing) to
  9 frames past the contact.

## The metrics

`bad`: which side is worse when that is known (`hi` / `lo`); `-` = no side (it depends on the move).
Units: m and m/s on the 1.85 m skeleton; px at 720p; mm/f² = millimetres per frame per frame (60 fps).

### 1 Stiff or robotic

| metric | unit | bad | what it is |
|---|---|---|---|
| `peakSpread` | s | lo | In a strike, the time each link of the chain reaches its peak speed (the hips' turn and the chest's turn as yaw rates in the world, then the sword shoulder, elbow, hand and the blade tip as speeds), and the spread between the earliest and the latest. Near 0 = everything peaks on one frame: no overlap. Links that barely move in the strike are left out. |
| `curveSim` | r | hi | How alike the links' speed curves are over the strike window (the mean Pearson correlation of every pair). Near 1 = they all rise and fall together, like one rigid piece. |
| `holdSnap` | share | - | The share of the move spent in a dead-still stretch (every tracked joint slower than 0.9 m/s in his frame, at least 0.1 s) that ends with a joint faster than 4.5 m/s within 3 frames. A boss's held tell *should* do this; a lot of it elsewhere reads as hold, snap, hold. |
| `stillShare` | share | - | The share of the move with every tracked joint slower than 0.9 m/s (his frame). |
| `elbowRange` | deg | lo | The sword elbow's range of bend through the move (max minus min interior angle). A tiny range is a stick arm. `at`: the min and max. |
| `kneeRange` | deg | lo | The smaller of the two knees' range of bend. |
| `frozen` | joints | hi | Tracked points (14 of them) whose whole path in his own frame is under 2 cm: joints that never move. |

### 2 No weight or power

| metric | unit | bad | what it is |
|---|---|---|---|
| `order` | 0-1 | lo | Whether the peaks come in the order hips, chest, hand, tip: the share of the three pairs (hips→chest, chest→hand, hand→tip) in order (a tie counts a half). |
| `lead` | s | lo | The tip's peak minus the hips' peak: > 0 = the hips lead the blade. |
| `sink` | m | lo | The pelvis lower at the contact than in the ready stance just before the move (his frame). |
| `shift` | m | lo | The pelvis carried toward where he faced at the windup's start, from the windup start to the contact (world: his step counts). |
| `antic` | m | lo | The anticipation: the tip drawn back against the strike's direction (its velocity at the contact) before it, at the farthest. |
| `anticT` | s | lo | The time the tip spends moving against the strike in the windup. |
| `follow` | m | lo | The follow-through: the tip's path past the contact until it slows to a quarter of its contact speed (or the next beat starts). |
| `contrast` | x | lo | The tip's speed at the contact over its mean speed in the windup: a slow load into a fast cut is high. |
| `tipV` | m/s | - | The tip's speed at the contact (its body motion, travel out). |
| `planted` | feet | lo | Feet planted at the contact (an ankle within 4 cm of its lowest in the move and slower than 0.6 m/s). |

### 3 Hard to read (proxies, at the game camera)

| metric | unit | bad | what it is |
|---|---|---|---|
| `held` | s | lo | The longest held stretch of the windup (the hands, elbows, head and pelvis slower than 0.9 m/s in his frame): `motionAudit.mjs`'s `held`. |
| `clearTip` | px | lo | At the contact, the tip's distance outside the body's outline on screen: the convex outline of the head, shoulders, chest, pelvis and hips, minus the body's half-girth (0.12 m drawn). < 0 = the tip is over the body (in front of or behind it). |
| `clearHand` | px | lo | The same for the sword hand. |
| `clearHeld` | px | lo | The same for the tip in the held windup pose. |
| `bladePx` | px | lo | The blade's on-screen length at the contact (guard to tip). |
| `bladeFore` | 0-1 | lo | That length over the blade's length laid flat to the screen: 1 = seen whole, near 0 = a foreshortened dot. |
| `bladeVert` | deg | - | The blade's on-screen angle from upright at the contact: 0 = an upright bar, 90 = level, 45 = a diagonal. |
| `depth` | share | hi | The share of the tip's motion in the strike window that runs along the lens' line of sight (invisible on screen). |
| `strokePx` | px | lo | The tip's on-screen path through the strike window (to 6 frames past the contact), body-relative. |

### 4 Broken anatomy

| metric | unit | bad | what it is |
|---|---|---|---|
| `elbowWrong` | deg | hi | The worst bend of either elbow the wrong way (the forearm behind the upper arm's front: past straight). |
| `kneeWrong` | deg | hi | The same for the knees (the shin in front of the thigh). |
| `wrist` | deg | hi | The widest angle between the forearm (elbow → grip) and the blade, frames with the sword in the hand only. The hero's rule is ≤ 60 (ADR-078, `heroref`'s kink); `swordAudit` holds the sword bosses to ≤ 62. |
| `wristOver` | share | hi | The share of those frames past 60°. |
| `armReach` | x | - | The sword arm's shoulder-to-grip span over its two bones' length, at its smallest: a collapsed arm near 0.3, a straight one 1. |
| `bone` | x | hi | The worst change of an arm or leg bone's length from the move's first frame. **0 on every rig today** (the bones are rigid): kept only as a guard for a rig that scales a bone. |
| `gapHead` | m | lo | The blade's closest pass to his head, minus the head's radius (0.15): < 0 = through it (`swordAudit`'s gap). |
| `gapBody` | m | lo | The same for the torso (the pelvis-chest segment, radius 0.16). |
| `freeIn` | m | hi | The free hand's deepest point inside the torso (radius 0.14). |
| `cross` | m | lo | The feet's side-by-side gap along the hips' left axis at the worst: < 0 = crossed. |
| `neckYaw` | deg | hi | The head turned off the chest (in the chest's frame), worst. |
| `neckPitch` | deg | hi | The head tipped up or down off the chest, worst. |
| `twist` | deg | hi | The chest turned off the hips (in the pelvis' frame), worst. |
| `slide` | m | hi | Planted feet sliding over the ground (summed): an ankle within 3 cm of its lowest, carried slower than 1.5 m/s (a faster foot is in a step or a roll), outside leaps and dashes. |

### 5 Joins

| metric | unit | bad | what it is |
|---|---|---|---|
| `popIn` | mm/f² | hi | The largest pop (a point's second difference: a change of speed in one frame) of the hand, the tip, the free hand, the elbows, the knees, the ankles, the head, the chest, the pelvis (rel) or the root (world), in the move's first frames (its blend in from the ready stance). 100 mm/f² = 360 m/s². |
| `popOut` | mm/f² | hi | The same in its last frames and the 20 frames of the blend back to the ready stance. |
| `popJoin` | mm/f² | hi | The same at the joins between its beats (each beat's first frame, ±3 frames) and, for the hero's `join` rows, at the chained hit's first frame. |
| `popMax` | mm/f² | hi | The largest pop anywhere in the move; `at` names the point and the time. |
| `jumpV` | m/s | hi | The worst one-frame change of the sword hand's velocity at the joins and the ends. |

### The wyrm's subset

The wyrm is a creature on its own rig (`rig.pt`), so it gets the metrics that mean the same on four legs, per
striking part (the claw, the snout, the tail tip, a wing): `peakSpread`, `curveSim`, `order` and `lead` along
its own chain (claw ← elbow ← shoulder ← chest ← hips; snout ← head ← neck base ← chest; tail tip ← tail middle
← hips), `held` (a part slower than 0.9 m/s × its scale, or 20 % of its own strike, as `wyrmAudit`), `antic`,
`anticT`, `follow`, `contrast`, `tipV` (all in metres divided by its scale), `strokePx`, `depth`, `stillShare`,
`slide` (as `wyrmMotion.mjs`: a toe under 0.12 m, carried slower than 2.5 m/s; the worst of its four feet) and the
pops (divided by its scale). No elbows, wrists, blade or human ranges.

## The JSON (`--json`)

```text
{
  root, when, scenario, combo,            the checkout, the time, what ran, the hero's light combo id
  camera: { pitch, distance, fov, height, pxPerM },
  metrics: { <key>: { group, unit, bad, what } },        the catalogue above
  spread:  { <key>: { n, min, med, max, q1, q3, fence, good: [min, med, max] | null, outliers: ["actor/move"] } },
  rows: [ {
    actor, move,                         actor: hero | a level id (cinderwood ash starless ring fox grove code city veil foundry)
    form, frames, secs, beats, scale,    the boss's form, the move's length, its strikes, the drawn scale
    blade, note, kind?,                  a blade (not fists), a note (the parry: parried or not), 'wyrm'
    fail?,                               why it could not be measured (then nothing else)
    m:  { <metric>: number | null },     every metric above (null: does not apply)
    at: { <metric>: "where" },           the point and the time for the pops, the elbow's range, ...
    four: { <screen metric>: number },   the screen metrics at their worst of the four facings
    strikes: [ { tell, held, peakT: { hips, chest, shoulder, elbow, hand, tip }, tipV, antic, follow, order, sink, clearTip, bladeVert, depth } ],
    ms                                   the time it took
  } ]
}
```

`peakT` is each link's peak time relative to the contact (s; null = the link did not move in that strike).

## The owner's ratings (`--ratings`)

```json
{ "ratings": [ { "actor": "hero", "move": "hit1_drawCut", "rating": "good", "tags": [], "note": "" },
               { "actor": "ash", "move": "fallingAsh", "rating": "bad", "tags": ["stiff", "pops"], "note": "" } ] }
```

or keyed `{ "<actor>": { "<move>": { "rating": "good" | "bad", "tags": [...] } } }`. Tags: `stiff` (also
`robotic`), `no-weight`, `hard-to-read`, `broken-anatomy`, `pops` (also `pops at the join`); the spaced forms
are accepted. Move names are the ones `list` prints (bosses: their `moves.js` keys; the hero: the row names).
The rating page's file (`scripts/moves`, `schema: "gcd-move-ratings/1"`) is the list shape: an entry with
`rating: null` (not rated yet) is skipped, the tag `fine` is ignored, and its hero names `idle` (= `hold`) and
`light1` .. `light5` / `join12` .. are mapped to these rows. Its moves these checks do not record (`heavy`,
`backstep`, `perfectParry`, a boss's `idle`, `walk`, `circle`, `react:<kind>`) are listed as "without a
measured row".

For each tag it prints every metric's **AUC** (the chance that a move rated bad with the tag is worse on the
metric than a move rated good: 0.5 = no use, 1 = the metric alone sorts them), the best single cut and its
accuracy. A metric with no known bad side is tried both ways. A bar is worth fitting only for a metric whose
AUC stays high as ratings come in; with ~20 ratings, an AUC under ~0.75 says little.

`tests/integration/moveChecks.ratings.example.json` is a **made-up** file (not the owner's ratings) used to
build and test this path:

```bash
node tests/integration/moveChecks.mjs . all --json moves.json         # once
node tests/integration/moveChecks.mjs . x --ratings tests/integration/moveChecks.ratings.example.json --rows moves.json
```

## Checked against deliberately bad moves

Each was a throwaway variant made in memory (the rig's joints changed after the animator ran, each frame of
the move; no file changed), measured against the same move untouched:

| variant | the move | what moved |
|---|---|---|
| every joint held at its first frame (a statue) | ash/fallingAsh | `frozen` 0 → 14, `elbowRange` 90 → 0, `kneeRange` 45 → 0, `stillShare` 0.23 → 1, `held` 0.22 → 0.60 s, `strokePx` 149 → 0 |
| the blade bent 52° more off the forearm | ash/fallingAsh, starless/lunge | `wrist` 40 → 84 / 40 → 92, `wristOver` 0 → 0.54 / 0.88, `bladeFore` 0.85 → 0.30 |
| the forearms and shins locked at their first frame (stick limbs) | ash/fallingAsh, ring/gates | `elbowRange` 90 → 0 / 132 → 0, `kneeRange` 45 → 0 / 108 → 0 |
| the forearm 57° behind the upper arm, a shin 46° in front of the thigh | ash/fallingAsh | `elbowWrong` 0 → 57, `kneeWrong` 0 → 46 |
| a hips turn eased in 0.35 to 0.1 s before the contact | ash/fallingAsh | `peakSpread` 0.05 → 0.22, `order` 0.5 → 0.83, `lead` −0.02 → +0.22, `curveSim` 0.42 → 0.27 |
| the upper arm 34° off for one frame | ash/fallingAsh, city/backhand | `popMax` 308 → 337 / 82 → 331, found at the right joint (`elR`) and time (0.52 s) |
| the root drifting 0.36 m/s under the feet | ash/fallingAsh | `slide` 0.12 → 0.19 |
| the windup cut from 0.6 to 0.35 s (in a scratch copy of the checkout, through `--base`) | ash/fallingAsh | `held` 0.22 → 0.12, `popMax` 308 → 700, `tipV` 36 → 59; an unchanged copy gave Δ 0 on every metric |

Not checked this way: `jumpV` (the injected pops were on the arm; the grip is placed by its own IK), the
screen metrics `clearTip` / `clearHand` / `depth` (they follow from the projection, checked by hand on a few
poses only), `antic`, `follow`, `sink`, `shift`, `planted`, `cross`, the neck and the twist.

Found while building, and fixed in the method (not in the game):

- the drawn root's lean shear (`installLean`) made rigid bones change length by up to 40 %: the skeleton is now
  read with the lean off;
- hit-stop on a blow that lands on the still hero cut frames out of the move and faked a one-frame snap of the
  hips and chest at the contact: hit-stop is off while recording;
- the elbow angle read the sword's grip, which the animator places by its own IK, so a frozen forearm did not
  show: the arm metrics read the forearm's own end (in a real move the two coincide);
- Halcyon flies, so every frame of his was "in the air" and none of his pops were read: only a one-frame
  teleport (a blink) now skips the body's pops; in the air only the root's own jolt and the feet's slide are
  skipped.

## Not covered

- **Moves that need a context the checks do not build**: `starless/crownFall` (a falling piece of the set),
  `foundry/offertory`, `foundry/crucible`, `foundry/prostration` (a piece within his reach), `code/sentBack`
  (three bolts already held). They print `FAIL trigger refused` with the reason. Terrain moves that need the
  level's pieces are retried on the real set (`moveHarness.mjs` `real`), which covers the rest.
- **The hero**: the other combos (`?combo=0|b|c|d`), the heavy and its charge, the sprint attack, the roll cut,
  the deathblow, the flurry, the riposte cut, the techniques (One Breath, the Long Second), the flask, the put-
  away and draw idles' habits (the 3 s stand catches what plays in it), getting hit. A recipe in
  `moveRecord.mjs` HERO covers one more.
- **The bosses' reactions**: hit reacts, staggers, posture breaks, the deaths, the intros, walking and turning
  (the footwork between moves).
- **The wyrm**: its states (idle, chase, the turn, the deaths, the phase roars), its flight beyond what its
  attacks do; the metrics a creature does not have.
- **Everything that is not the skeleton**: the effects, the cloak and the hair, Wen Yao's copies, Xin Yi's
  bolts, Bai Wuji's barrier and void, Anselm's arsenal.

## Trust: what the numbers can and cannot say

- They are **proxies**. A number says where a move sits against the others, not whether it looks good. The
  owner's eye decides; the ratings will say which numbers follow it.
- **The good set is not smooth by design.** The shipped combo A cuts "leave from a still pose and stop dead in
  another" (ADR-292 and before): the blade crosses most of its arc in one or two frames (tip speeds near
  100 m/s, pops over 1000 mm/f²). So against the good set, high pops and low overlap are *the house style for
  the hero's cuts*, not a defect. Compare a boss's pops with the bosses' spread, not the hero's.
- **Screen metrics ignore the effects** (the crescents, the fire field, the cut flashes) and the cloak: they read
  the skeleton only. Lu Wusheng's draws, which the effects carry, read as tiny strokes.
- **One facing per move in the table**: a boss facing the lens, the hero with his back to it. `four` has the
  worst of four; a real fight sees every angle.
- **The wrist rule is the hero's**: an iai hand on a sheathed hilt (Lu Wusheng) or a reverse grip has a wide
  forearm-to-blade angle by design.
- **Beats come from the engine**: a boss's `impact` frame, a hero hit's fastest frame in its active frames. A
  move whose real contact is elsewhere (a cast, a spell, a thrown object) gets strike numbers about the body's
  gesture, not the projectile.
- The hero stands still in god mode; a move that reacts to the hero (a grab, a riposte answer) plays its
  un-reacted branch.

## Files (delete these to remove it)

- `tests/integration/moveChecks.mjs`: the entry, the printing, `--base`, `--ratings`.
- `tests/integration/moveHarness.mjs`: one headless game for any level.
- `tests/integration/moveRecord.mjs`: plays a move and records every frame (the hero's recipes, the bosses).
- `tests/integration/moveMetrics.mjs`: the metrics, the game camera, the spread.
- `tests/integration/moveWyrm.mjs`: the wyrm's recorder and its subset of the metrics.
- `tests/integration/moveChecks.README.md`: this file.
- `tests/integration/moveChecks.ratings.example.json`: the made-up ratings.
