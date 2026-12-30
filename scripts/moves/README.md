# The move sheet (`scripts/moves/`)

One command turns one move of the hero or of a boss into pictures you can judge it by: a film strip at the
game camera, the contact frame at true size, the paths of the hands, the blade and the pelvis, the three key
poses from four sides, and the speed curves of the hips, chest, hand and blade. Plus a clip at true speed and
the joint data frame by frame. It is for agents (open the PNGs with Read) and for the owner (the clip).

Nothing in `src/` is touched or imported by the game: the tool loads the game page in a headless browser and
drives it through the dev hooks it already has (`__tick`, `__game`, `dragon.debug`, the input's virtual
buttons). Output goes to `.moves/` (git-ignored).

## Commands

```bash
node scripts/moves/sheet.mjs --list                          # every actor and the moves it takes (loads each level, ~1 min)
node scripts/moves/sheet.mjs --list --actor ash              # one actor's moves
node scripts/moves/sheet.mjs --actor hero --move hit1_drawCut          # → .moves/hero-hit1_drawCut/
node scripts/moves/sheet.mjs --actor ash --move plumThrust,walk        # several moves, one browser
node scripts/moves/sheet.mjs --actor hero --move join1to2 --base ../other-checkout   # before / after
node scripts/moves/rate.mjs                                  # the owner's rating page (below)
```

`--actor` is `hero` or a level id / alias (`cinderwood` the wyrm, `ash`, `starless`, `ring`, `fox`, `grove`,
`code`, `city`, `veil`, `foundry`; the boss of that level). Options:

| option | what it does |
|---|---|
| `--out <dir>` | the folder for one move (default `.moves/<actor>-<move>/`) |
| `--out-root <dir>` | where the per-move folders go (default `.moves/`) |
| `--level <id>` | the level the hero is filmed on (default `ash`: a flat courtyard, a duelist in guard) |
| `--dist <m>` | how far apart the two fighters start (each move has its own default) |
| `--with <move>` | for the hero's `parry` / `perfectParry`: which boss move to parry (default the first normal, else blue, tell) |
| `--base <checkout>` | the same move filmed from another checkout too, into `.moves/<actor>-<move>-compare/`: `compare.png` (both strips and phase bars), `compare-curves.png`, `compare.mp4` (clips stacked), with `here/` and `base/` holding each full set. The other checkout needs nothing installed: the tool serves its own page code and, if it has none, its own `node_modules`. A copy made with `git archive` has no git history: its commit shows as `unknown`, its path is printed instead (make one with `git archive <ref> \| tar -x -C <dir>`) |
| `--query a=b&c=d` | extra URL parameters for the game (a look switch, `?hold=b`, `?combo=c` ...) |
| `--size 1920x1080` | the game's frame size (default 1920 x 1080; the letter count is the look, so this changes what you see) |
| `--seed n` | Math.random's seed (default 1234) |
| `--follow <m>` | the clip's close crop tracks the pelvis frame by frame, `m` metres across (a move that travels, like a dash; default: the fixed crop round the whole move) |
| `--no-sides` / `--no-clip` | skip the four-sides passes / the clip (faster) |
| `--keep-frames` / `--keep-parts` | keep the clip's JPEG frames / the sheet's raw pieces |
| `--angles right,front,back,left` / `none` | the move's moving clips from other sides (default `right,front,back`): `clip-<angle>.mp4` per film, `compare-<angle>.mp4` with `--base`; one more run each (~10 s) |
| `--port n` / `--cdp n` | the static server's port (5191; `--base` takes the next one) and the browser's debugging port (9391) |

It needs Chrome or Edge (set `MOVES_BROWSER` to its path if it is not found), a GPU, and `ffmpeg` on the PATH
for the clip (without ffmpeg the clip's frames are kept in `frames/` instead). A move takes about 25 - 40 s:
it loads the page five times. Everything it starts (server, browser, profile folder) is stopped on exit, on
error and on Ctrl-C.

## What it films, and how

- **Staging.** The fight is started with the Lab's own hooks (`flow.debug.toState('boss')`), the boss's AI
  off, the hero in god mode. The two fighters stand side by side across the screen, the subject on the left
  facing right (east): for a hero move the boss stands `dist` m east of him, for a boss move the hero stands
  `dist` m east of the boss. They are held there 50 frames so the boss turns to him and both settle. The
  hero's aim is pinned on the boss (the pad's update hook sets the mouse's ground point), so nothing drifts.
- **Determinism.** The page is loaded with Math.random seeded before any game script runs and the game's own
  frame loop held (its `requestAnimationFrame` never runs once `__game` exists): the sim moves only on
  `__tick(1/60)`. Each pass reloads the page. The sheet's header prints the largest joint gap between the
  passes ("repeat gap"); it has been 0.0 mm on every move tried. If it is not, the pictures may not be of
  the frames the data describes: say so.
- **Pass 1** records the data. From it the tool finds the window (from 0.1 s before the move, or before the
  hit a combo move is about, to its end), the key frames, the 14 strip frames and the crop.
  For the hero these are the numbers of the simulated figure, the one his hits are read from. The figure on screen is
  posed after it (`HeroMotion.present()`, ADR-wild-forks) and may be softer: with `?cleanJoin=a` a red bar at a join is
  often nothing anyone sees. The tiles and the clip show the drawn hero; measure him between `present()` and `restore()`.
- **Pass 2** runs the move again and grabs the strip tiles, the clip frames (the full frame beside the close
  crop) and the contact frame.
- **Pass 3** runs it once more per key frame, stopped at that frame, and films the pose from four sides with
  game time held (`debugTimeScale` 0), the world hidden (`world.debug.setVisible(false)`) and the other
  fighter hidden. (Going round the pose in the middle of a run changed the rest of that run by up to 0.9 m in
  a test, so each side pass ends at its own key frame.)

### The key frames

- **Contact:** the hero's cut: the fastest blade frame of the hit's active frames; a boss's move: the first
  frame of his first real beat's impact (`brain.act.beats`); a parry: the frame of `player:parry`; the wyrm:
  the first frame of a phase named like a strike (`active`, `bite`, `slam` ...). A move with none (a walk,
  a dodge, a stance) takes the pelvis's fastest frame (the middle for `idle`) and is labelled a motion.
- **Anticipation:** the effector's stillest frame in the second half of the way from the move's (or the
  hit's) start to contact: the coil, a tell's cocked hold.
- **End of follow-through:** after contact, the first frame where the effector is under 20 % of its peak,
  skipping hit-stop frames (the game clock nearly still).
- **The effector** is the blade's tip for a sword and the snout for the wyrm. For a bare-handed duelist (his
  `kit.blade` is a fist a hand's width long) it is the fist or foot that reaches furthest forward (in his own
  frame) at the first impact frame (a jab is out and still when it lands, so "fastest" picks the wrong limb),
  or the fastest one over the window when the move has no impact. Speeds for the key frames are in his own
  frame, so a dash's travel does not pick them. The sheet's header names the effector it used.
- **A motion** (walk, circle, dodge, guard, run, idle, a reaction) has no blow: its key frames are named
  START (the trigger), PEAK (the pelvis's fastest frame; the middle for `idle`) and END.

### Phases

Each frame is labelled from the game's own state: the hero's `windup / active / recovery` from his attack's
clock and def (`player.atk`), with `h<n>` for the combo hit; a duelist's `tell / impact / recovery` per beat
(`b<n>`, from the realised move's beats), `react <kind>`, or his mode (`foot` = his footwork / guard); the
wyrm's action phase names; otherwise the actor's state (`roll`, `block`, `parry`, `run`, `idle` ...).

## The outputs

| file | what |
|---|---|
| `sheet-1.png` | header (move, what it is, contact time, window, effector, commit, repeat gap); the film strip: 14 frames over the window at the game camera, a fixed square of the world (sized to everything tracked) scaled up, each tile stamped with its time and phase, the key frames boxed (amber anticipation, red contact, violet end of follow-through); the phase timeline (hit-stop hatched, events dotted, the strip's frames ticked, spikes in red); the contact frame uncropped at half size; the paths panel: the whole window's paths of the effector, the sword (right) hand, the free (left) hand and the pelvis projected on the contact frame, one dot a frame (wide spacing = fast), key frames ringed |
| `sheet-2.png` | the three key poses from his front, his right, his back and his left, close, the world hidden; the speed curves over the window: the hips' turn and the chest's turn (deg/s, the world yaw of the pelvis's and chest's forward axes), the sword hand, the effector and the free hand (m/s, the upright body: root + facing + his own frame, so the camera lean is out), each scaled to its own peak, with the order of the peaks written out (`=` within a frame); the jolt bars |
| `clip.mp4` | the window at 60 fps, true speed, three loops: the full game frame (960 x 540) beside the close crop (540 x 540), each frame stamped with its time and phase |
| `data.json` | every frame of the run (below) |
| `layout.json` | where the panels sit in the sheets (for `--base`) |

**Spikes and jolts.** The jolt of a frame is the largest second difference of a body joint (not the blade's
tip) in his own frame, in m / frame². A spike is a jolt over 4 cm / frame² that is more than twice its
neighbours' two and three frames away: a one-frame jump (a pop, or a snap from stillness), not the steady hard
acceleration in the middle of a fast cut. They are hints for where to look, not a verdict; the checks in
`tests/integration/` measure.

### data.json

```js
{
  schema: 'gcd-move-sheet/1',
  actor: 'hero' | '<level id>', boss, level, move, what,   // what: one line on the move
  commit, root, kind: 'hero' | 'duelist' | 'wyrm', blade: 'sword' | 'fist' | null,
  effector: 'tip' | 'wristR' | ...,                       // the joint the key frames follow
  window: [i0, i1],                                         // the frames the sheet and clip show (indices into frames)
  keys: { antic, contact, follow },                         // frame indices
  strip: [i, ...], size: [w, h], seed, query, cropM,
  determinism: { pass2: { maxGap, frames }, pass3: { maxGap, runs } },   // metres
  beats: [{ start, impact, end, feint, tell }] | null,      // a duelist's realised beats (s on the move's clock)
  fps: 60, preRoll: 15,                                      // the move is triggered at frame preRoll (t = 0)
  joints: ['head', 'chest', 'pelvis', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR',
           'ankleL', 'ankleR', 'guard', 'tip'],              // the wyrm: head, snout, jaw, neck, chest, pelvis, wrists, ankles
  frames: [{
    i, t,                  // frame index; seconds from the trigger (real time, 1/60 a frame)
    gameTime,              // game.time (a hit-stop slows it)
    phase, state,          // the label above; the raw state / move name
    tag, beat, tell,       // the hero's combo hit number (or the parried move); a duelist's beat number and its tell
    events: ['player:attack', ...],   // events emitted during this frame's step
    root: [x, y, z], yaw,  // the actor's position (m) and facing (rad, three.js y rotation; 0 = +z)
    hipsYaw, chestYaw,     // the world yaw of the pelvis's / chest's forward axis (rad)
    joints: { <name>: { world: [x, y, z], actor: [x, y, z] } | null },
    inWindow: true | false,
  }],
}
```

- `world` is the drawn position in the scene (metres; the drawn body is larger than the gameplay body
  and leaned toward the camera: `installLean`, `HERO_SCALE`).
- `actor` is the same point in the actor's own frame: `inverse(object3d.matrixWorld)`, so the lean and the
  draw scale are taken out: the upright gameplay body, x to his left, y up from his feet, z forward (model
  units = metres of the 1.85 m gameplay body). Joint angles and speeds belong in this frame.
- Joints: `wristR` is the end of the sword forearm (0.27 m down the forearm from the elbow); `guard` is the
  sword joint's origin (the grip) or a duelist's `kit.blade.guard`; `tip` is the drawn point of the steel
  (`DIM.drawnTip`, 0.93 m) or `kit.blade.tip` (a fist's knuckles on a bare-handed duelist).

## The moves

`--list` prints them from the checkout itself. The hero's (`scripts/moves/moves.js`):
`hit1_drawCut` .. `hit5_heavyCrush` (the shipped combo's hits; hit 5 is the ending slash; each filmed in a
chain, the sheet about that hit), `join1to2` .. `join4to5` (two hits and the join between them), `combo`
(all five), `heavy`, `dodge` (a roll up the screen), `backstep`, `guard` (up, held 1 s, down), `guardHeld` (held 2 s; its PEAK key frame is the middle, the held pose: a move's `middle: true`), `parry` /
`perfectParry` (the block tapped 0.1 / 0.04 s before the boss's first real beat lands), `run` (to screen-left
1.25 s, then the stop), `idle` (3 s of the stand at ease), and with the boss locked on, as he takes his fighting stance
only then: `guardLock` (the stance, then the guard) and `strafeLock` (a run round him and the stop). Aliases: `light1`..`light5`, `join12`..., `hold`.
The hit names follow combo `a` (`?combo=` changes the cuts, not the names).

A boss's: every Lab ability (`dragon.debug.abilities()`; a move of a later phase puts him in that phase
first, the change not played), plus for a duelist `idle`, `walk` (his approach from 9 m, the AI on with no
move chosen), `circle` (the same at 3 m) and `react:<kind>` (each reaction clip he has: `flinch`, `stagger`,
`recoil`, `deflect`, `broken` ...).

To add a move: an entry in `moves.js` (`{ what, dist, max, tail, setup, start, frame, after, done, focus }`,
the comment at its top says what each does). Keep it to the game's own inputs and debug hooks.

## The decision page (`decide.mjs`, ADR-review-pages)

**Retired 2026-12-27 (the owner; ADR-motion-lab-reviews): make no new one.** What the owner must judge goes in a Motion Lab
review (`scripts/motion/README.md`). The script and this section stay so that an old spec can still be built and read.

How a comparison reaches the owner: ONE web page. Per decision: a heading, a plain sentence, the clip with a blinking
yellow box that fades after a few seconds, the player's camera AND the other angles, and the question. `CLAUDE.md` has the
rule; this is the tool.

```bash
node scripts/moves/sheet.mjs --actor hero --move roll --base <unchanged checkout> --query rollMove=b --base-query rollMove=0
                                       # → .moves/hero-roll-compare/: compare.mp4 (player's camera + close-up), compare-right / -front / -back.mp4
node scripts/moves/decide.mjs grid .moves/hero-roll-compare/compare.mp4 --at 6   # a frame with a labelled 100 px grid: read the box off it
node scripts/moves/decide.mjs spec.json --lan --port 5260                         # build the clips + page and serve it (background it)
node scripts/moves/decide.mjs spec.json --no-serve                                # only build (.moves/decide/<name>/)
```

```json
{ "name": "roll", "title": "The roll",
  "items": [ { "compare": ".moves/hero-roll-compare", "labels": { "today": "TODAY", "new": "rollMove=b" },
    "heading": "Roll: does he get up with the sword out at his side?",
    "text": "Watch the sword hand as he rises. Top: today. Bottom: new.",
    "decide": "Keep today's roll, or turn on rollMove=b?",
    "watch": { "box": [1085, 235, 270, 195], "label": "WATCH THE SWORD HAND", "seconds": 2.5 } } ] }
```

- **The owner answers on the page** (2026-12-03). Each decision gets answer buttons (`"choices"` on the item or the
  spec, default Yes / No) and a note box; `"questions": [{ "q", "options", "multi" }]` adds tap-to-answer questions
  with notes at the bottom; a yellow **Copy everything for Claude** button copies `"brief"` (plus where the page was
  built), every decision with its answer, note, source clip and `"finding"` (default `"text"`), the answers, and
  `"next"`. Answers stay in the browser across reloads. On a phone over plain http the copy may be blocked: the
  text then opens for a manual select-all. Write `"brief"` so the paste alone is enough for a fresh chat.
- **The player's camera is never left out.** A decision is built from a `sheet.mjs --base` folder (`"compare"`): its
  `compare.mp4` is the game camera (left, as he plays) beside the close-up (right), today over new. A bare `"video"` is
  refused unless the spec says `"playerView": true`. The other angles are `compare-right|front|back.mp4`, which
  `sheet.mjs` makes by default (`--angles right,front,back,left | none`; not with `--no-sides` / `--no-clip`): the same run
  once more per angle, the camera at a fixed bearing round him, the ground and the other fighter drawn. With none found
  the tool stops (re-film, or `"angles": false` with the reason in `"text"`).
- Every clip is labelled TODAY (top) / your `labels.new` (bottom), plays at real speed then at 0.4x (stamped), and the
  box blinks on the thing to watch for `seconds` and fades. `box` is x, y, w, h in `compare.mp4`'s pixels for the FIRST row.
- The clips are re-encoded with the index first (browsers need that to play and seek; the dev server also sends
  `.mp4` as a download and has no range requests) and the page is served from its own tiny server that shows only that
  folder (`clipServe.mjs`: a range past a clip's end answers 416 instead of stopping the server; `servecheck` holds it). It prints the link as markdown; with `--lan` the phone opens it. Stop it (TaskStop) once the owner has
  answered. Needs `ffmpeg` / `ffprobe`.

## The rating page

`node scripts/moves/rate.mjs` films the clips listed in its `CLIPS` (what is not filmed yet; `--refilm` all)
and writes `.moves/rate/index.html` with `.moves/rate/clips/`: one self-contained page that works opened from
disk and on a phone. Each clip loops at true speed at the game camera with the close crop beside it (stacked
on a narrow screen; a ½-speed button), its name and a line on when it plays. Under each: Good / Bad, the
reason chips (stiff or robotic, no weight or power, hard to read, broken anatomy, pops at the join, fine) and
a note. A draft is kept in the browser (localStorage) while rating. **Submit** downloads `ratings.json` and
shows the same text to copy:

```js
{ schema: 'gcd-move-ratings/1', submitted, page, tags: { <chip>: <tag> },
  ratings: [{ actor, move, rating: 'good' | 'bad' | null, tags: ['stiff', 'no-weight', 'hard-to-read',
              'broken-anatomy', 'pops', 'fine'], note, title, level, commit }] }
```

`actor` / `move` are the names `sheet.mjs` takes, so a rating can be filmed again with
`node scripts/moves/sheet.mjs --actor <actor> --move <move>`, and each card links its `sheet-1.png`.

## What it does not show well

- The strip is a fixed square of the world, not a camera that follows: a move that travels far (a dash, a
  flier's swoop) is drawn smaller. A pose that reads only in motion still needs the clip.
- The four-sides views are of the drawn body with the lean the side camera gives it (almost none): they are
  for anatomy and silhouette, not for how the game camera sees the pose (that is the strip).
- The wyrm: at the game camera its near wing covers much of its body, and the four sides are wide. Its sheet
  is less legible than a man's; its curves use the hips → chest and chest → neck lines as its turns.
- Effects (hit sparks, flashes, the slash line) are in the pictures as the game draws them; a big flash can
  hide the blade on the contact frame. The red hurt edge is removed.
- The hero's `parry` depends on the boss move chosen; `--with` picks another. A move that needs the hero to
  be somewhere (a terrain move, a grab) may whiff from the default staging; try `--dist`.
- Phase 2+ moves skip the phase change (`setForm` / `enterPhase`), as the Lab does.
- The key frames are heuristics. They are right for the hero's cuts and most sword blows; for a boss who
  slides during his tell the anticipation can land a frame or two before contact, and a bare-handed boss's
  striking limb can be misread (Bai Wuji's `flick` picked his right foot). Read the strip and the curves,
  not only the boxed frames.
- Each move is filmed from one staging (side on, the subject facing right, the other fighter 3 - 5 m away):
  the other fighter can stand in front of the subject in the close crop.
