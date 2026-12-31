# The boss review

Every movement of every boss in two versions of the same fight, in the shared Motion Lab (`scripts/motion`). PREVIOUS is a frozen checkout
of production (`--previous=<checkout>`; one from after 2026-12-25 draws the new bodies unless `--previous-query=anatomy=0` says otherwise), NEW is any
other checkout with its switches. Five files, no viewer of its own:

| file | what it does |
|---|---|
| `takes.mjs` | the catalogue: every move, state, reaction, form and phase as a take with an id that never changes, and what cannot be staged |
| `record.mjs` (with `stage.js` and `draws.js` in the page) | plays each take once per version and films it with nine cameras at once |
| `changes.mjs` | reads what was changed, and turns the moments it names into pictures of the recorded take |
| `measured.mjs` | reads a recorded pair for what no body does (a foot in the air as the blow lands, a sole in the floor, a slide, a jump): the text of a take nobody wrote about, and the list of what is left |
| `collect.mjs` | writes `library.json`: a card per boss, the playlists, the What Changed texts, the stops and the links into the game |

## From nothing to a review

```sh
node scripts/bosses/inventory.mjs . --json=.moves/lab/inventory.json      # the game's own lists, once (10 s)
node scripts/bosses/lab/record.mjs --inventory=.moves/lab/inventory.json --out=.moves/lab/review
node scripts/bosses/lab/collect.mjs --inventory=.moves/lab/inventory.json --out=.moves/lab/review --play=5200
node scripts/motion/serve.mjs .moves/lab/review --port=5364 --lan
PORT=5200 node scripts/serve.mjs --lan                                    # NEW itself, for the links under a take
```

`--lan` lets a phone on the home network open both. A review server knows the clips it was started with: start it again after a new
`collect`. `--inventory` can be left out everywhere; each command then makes its own, which takes ten seconds.

## Recording

`record.mjs` stops and starts again where it was. Beside the clips it keeps a receipt per take and version (`.record/`) with a key of what the
take was made from: the boss's game code (the other bosses' folders and the practice page do not count, the wyrm's model file counts for him, edits not yet
committed do), the switches, the picture settings, the staging, and the move's own set-up if it has one. A take whose key is the same is skipped, so after a fix only the bosses it touches
are recorded again (committing the fix afterwards changes nothing). A change in the shared engine touches all of them. PREVIOUS does not change, so it
is recorded once.

NEW may be edited while it is recorded: a page holds the code as it was when it was opened, its takes are kept under that code's key, and the last line
says how many are older than the edit. The same command takes those again. For a long recording it is better to give `--new` a checkout nobody works in, or a
plain copy of a branch:

```sh
git archive <branch> | tar -x -C <folder>      # the files as they are committed
git rev-parse <branch> > <folder>/.commit      # so that the review can name the commit
```

A copy needs `node_modules` too: a link to the checkout's. Take that link away before the copy is deleted, or the deletion follows it.

```sh
node scripts/bosses/lab/record.mjs --dry                                   # what would be recorded
node scripts/bosses/lab/record.mjs --only=ash,fox --takes=plumThrust*,stand --phase=1 --build=new
node scripts/bosses/lab/record.mjs --only=ash --takes=plumThrust* --force  # again, whatever the receipt says
node scripts/bosses/lab/record.mjs --only=grove --takes=returning --phase=2 --force --mind  # a pair refused because its fight rolled apart: both builds again, his mind on dice of its own
node scripts/bosses/lab/record.mjs --new=../boss-anatomy --query=anatomy=a # NEW from another checkout
```

- `--takes` answers to a take's id (`ash-plumThrust-P1`), its name (`plumThrust`) or both with `*`. `--only` takes a level or the start of an id,
  `--category` the kinds of take (`heavy,combo`, or `problem` for the earlier problem areas). A name that nothing answers to is printed, and an option that
  does not exist, stands there twice or has no value it could mean ends the command before anything is done: a slip never records the whole library.
- Give it the same `--changes` as `collect.mjs`: the takes that the Highlights list shows (about ten, not all that its entries name) are recorded at 60 pictures a
  second, and so are the changes of shape; the rest at 30. A take that was recorded at 60 once stays at 60. One that joins the list later is recorded again, in
  both versions, and its frame numbers double: a note or a frame link made on it before names another moment. So let the Highlights be settled before the owner
  starts to write.
- `--hold=<file>`: between two takes it waits for as long as that file is there, for a PC that somebody plays on.
- `--jobs=2` runs two browsers (each has its own ports, `--port` and `--cdp` upward). NEW waits for the PREVIOUS takes it is paired with.
- A take that breaks is written down with its reason and the rest go on. Run the same command again to try only those. Ctrl+C ends after the
  take that is running, a second Ctrl+C at once. It stops by itself when the disk has less than `--min-free` GB left (30).
- A browser that goes down, or a page that says nothing for a quarter of an hour, is replaced, and its take is played once more. What is no take's fault ends the
  run and marks none: a port that is taken (`--port`, `--cdp`), or a page that cannot get the web font the game's letters are drawn from. One that got it
  too late is loaded again, because its pictures would be in other letters than those of the other version.
- **NEW is seen through PREVIOUS's cameras**, picture by picture, and every pair has to pass the Motion Lab's own `checkPair`: the same steps, clock,
  health, states, events and camera. A pair that fails is played once more on a fresh page, then reported and left out of the review. The game's own
  camera may be a hair off in NEW: a black blow shakes it by how near its crater is, and the crater lies where the drawn blade comes down. Less than
  one pixel is written as PREVIOUS's camera (the receipt keeps the number), more does not match. Nothing else may differ: a ball of fire that left the
  drawn jaws, 9 mm beside the fight's, was refused, and it was the fight that had been changed.
- **Close-up** (`close`) is the game's own picture from near him: the same letters, lights and sparks in the same moment, drawn a second time from his right,
  a little in front and above his hips. In the game's own view he is 80 to 90 pixels high, here 300. A take opens on it unless its entry names another camera. The training
  room's floor marks lie flat and fainter in it (as sprites they stood up like posts in front of his feet). It leaves the game's own picture as it is, byte for byte.
- **Left, front and right in the game's letters** (`asciiLeft`, `asciiFront`, `asciiRight`): the game's own camera carried round the place it follows, as the Motion Lab's
  guide asks of a game review (`scripts/motion/record.js` `orbitGameplay`). Drawn the way the close-up is, after the step, with everything put back.
- The body views stay on him: 4.6 m wide and 2.6 m high for a man (the end of a blade held high or thrust far leaves it; the game's own camera has it), 15.6 by 8.8 m
  for the Hauler, 31 by 17.6 m for the wyrm, whose body views are as large as the game's picture so that his paws are still to be seen.
- A state that `scripts/bosses/film.js` has no staging for yet (the cuts to his head, his leg, his side and his back, Xin Yi struck down into his last
  phase) is named as not staged, and is a take as soon as it has one. The practice may not know it either (`fresh` in `takes.mjs`): a cut's
  link opens on him standing there with the hero in your hands, so that you give it yourself; the others and the blade lock have none.
- `--check` plays every take without pictures: what the game refuses, how many pictures the library is, and with both builds **which takes are not the same
  fight in the two**, with the value and the picture (`city-approach-P1: Unmatched combat 0 ... (.boss.y from picture 0 by 0.0010)`). Run it before a long
  recording. `--place=arena` tries them in the bosses' own arenas. A move that the training room refuses belongs in `ARENA` in `takes.mjs`.
- Takes are played in the training room. A move that takes hold of something (a slab, a curb, a boulder) is played in the boss's arena, at the place
  nearest the middle where his own rules find a piece in reach, with open floor under both. The same place in both versions. A move that
  `scripts/bosses/stage/<level>.js` sets up (`{ dist, before }`, the film tool's) is set up that way here too. With a `before` the take starts at the
  move's first step, else a fifth of a second earlier.
- Walking in, coming after you, circling, running past, standing behind him and walking into him are played at marks of their own for each kind of boss: a man reaches
  3.4 m, the Hauler 5, the wyrm 8, and the two big ones only walk when you are farther off than that (16 m). None of them is asked for a blow there (Tian Lei's storm comes by itself, as in the game).
- The execution is the hero's own (`seq:execute`): the thrust through a man or the Hauler, the plunge onto the wyrm's head, a second after the break.
- A take of a later phase starts with what the fight leaves him in: his eyes, shell, mantle and light, and Bai Wuji's third phase in the void.
- **Some moves draw a blow from two or three as they start** (`pick` in a boss's move table, 21 moves), or leave one out now and then (`chance`, 5). Such a
  move has a take for each blow it may draw: the first keeps the move's plain id, the others end in `-b` and `-c` ("variant 2", "variant 3"). The dice are
  thrown until they fall that way, the same in both versions, and nothing is left out (`draws.js`). `--takes=judgment-P4*` takes all of them,
  `judgment-P4-b` the second alone.
- **A stance that waits for your cut** (Still Water, the two mirrors, the Still Hand, the smile) is filmed twice: left alone he only stands down; in the take that
  ends in `-cut` the hero's light cut goes into it, once, the moment it is open, and his answer is seen. A take whose cut does not reach the stance fails.
- A take ends `tail` steps after his own movement is over (24). Where something he threw or sent is still on its way then, `AFTER` in `takes.mjs` names the move and
  the steps its takes run on: fire on the ground, plates in the air, paper copies coming down.
- A side that is chosen by chance (which way he steps aside, which way he goes round you) is the one the same dice give in both versions. There is no
  take of the other side.

### The same start for every take

Loading the game is the largest cost, so one page plays many takes. Before each of them `stage.js` puts back every number the two fighters and the
camera hold, the clocks, the dice and the wyrm's tail, throws away the second body that NEW draws, and sets the boss on his mark with
`scripts/bosses/film.js`'s own staging.

What the staging does to him between two steps it does to the body the fight is played on, as the game itself does (`stepBegin`, called after every
step in `stage.js`). The body he is seen in has a height of its own: written on that one, it is gone with the next step. The table reads his place in the
fight at the same moment, and his joints from the body that is seen. A step that is not pictured still brings every body's matrices up to date, as the
game's own drawing does after each step: the next step reads some of them (the fist of a paper man, for the flash before his blow).

`--prove` checks it: each take alone in a page, then all of them in one page, then each of them again. The three tables have to be the same to
the last digit. **Run it on a few takes after a change in the engine**, on the NEW build, with a death and a change of phase among them:

```sh
node scripts/bosses/lab/record.mjs --prove --build=new --only=ash --takes=stand,plumThrust,break,death,execute --phase=1,3
```

`--prove=pictures` compares his rendered views too. A few that are not the same bytes under the same table are a few dots along an edge (seen in one
take). A table that differs names the value and the picture. The usual reason is something the engine keeps outside its objects (a variable of a module).
Keep it on the object, or put it back in `stage.js`.

When a change to the staging makes the old clips wrong, raise `STAGING` in `record.mjs`: everything is recorded again. A change in
`scripts/bosses/film.js` does not do that: the recorder says how many takes were staged by another one. When a NEW take no longer matches its PREVIOUS because of it,
both are taken again by themselves. For a take that both versions still have the old way, use `--force`.

## The changes files

Whoever corrects a boss writes what was corrected in `.moves/overhaul/changes/<level>.json` (the levels are `ash`, `cinderwood`, `starless`, `ring`,
`fox`, `grove`, `code`, `city`, `veil`, `foundry`, `interchange`). `--changes` names another folder, or several: `--changes="../ba-*/.moves/overhaul/changes"`
reads every checkout beside this one, `--changes=one,two` those two. What two of them say of the same boss is put one behind the other: in the order they are
named, and among those a `*` finds, a checkout that speaks of one boss before one that speaks of many. The first entry about a take gives it its camera and
its joint. The same entry in both counts once. One entry is one correction:

```json
{
  "changes": [
    {
      "takes": ["plumThrust*"],
      "part": "Left knee",
      "wrong": "The knee pointed inward while the foot pointed at the hero.",
      "cause": "The knee's direction was read from the body, which had already turned.",
      "corrected": "The knee now follows the line of its own foot.",
      "look": "the left knee from the wind-up to the contact",
      "angle": "bodyFront",
      "joint": "kneeL",
      "kind": "measured",
      "playlists": ["highlights", "legs"],
      "stops": [
        { "frame": 0, "text": "Before the wind-up the knee already points along the foot." },
        { "beat": 1, "text": "At the contact the shin stands straight over the foot." },
        { "beat": 1, "after": 0.2, "text": "He comes back without the knee turning in.", "angle": "bodyLeft" }
      ]
    }
  ]
}
```

| field | |
|---|---|
| `takes` | the takes it is seen in, as patterns: `plumThrust` or `plumThrust*` (all phases), `plumThrust-P2`, `stand`, `robot-jet`. The film tool's names work too: `state-stand`, `react-ward`, `seq-execute`, and `state-phase2` for the change into his second phase, whatever the game calls it. The first one named stands for the entry in the lists |
| `part` | the body part, as the heading of the text |
| `wrong`, `cause`, `corrected`, `look` | what was wrong, why, what is different now, what to look at. Plain sentences. All of them are needed |
| `angle` | the camera that shows it best: `close` (the game's letters, near him), `ascii` (the game, behind the hero), `asciiLeft`, `asciiFront`, `asciiRight` (the game from its other sides), `bodyFront`, `bodyRight`, `bodyBack`, `bodyLeft` (his bare model) |
| `joint` | the joint the viewer marks, by its everyday name (`rightKnee`, `left foot`, `sword tip`, `hips`) or by the viewer's key: `pelvis` `spine` `chest` `head` `grip` `tip`, and with `L` or `R` at the end `shoulder` `elbow` `wrist` `palm` `hip` `knee` `ankle` `sole` `bootLow` (the wyrm: `neck` `mouth` `tail` `forePad` `hindPad`; the Hauler: `neck` `wheelFront` `wheelMid` `wheelRear` `muzzle`; Lu Wusheng: `sheath`, the mouth of his scabbard). The wyrm's forelegs are his arms, `ankle` is his hock. A joint his recording does not have is replaced by the nearest one, and `collect.mjs` says so |
| `kind` | `measured`: seen in the recorded game (the default). `rendered`: seen on the bare model only. `proposal`: not in the game yet |
| `playlists` | `highlights` `anatomy` `legs` `arms` `weapon` `movement` `attacks` `transformations` `concerns`. Without it the entry goes by its body part and the kind of take, never into Highlights or Major anatomical corrections |
| `stops` | the moments to jump to. Each has a `text` and one of `frame`, `time` or `beat`, and may have its own `angle` and `joint`, and `takes` of its own: then it is a stop of those only |

A stop's moment: `beat` is the blow, 1 the first, 99 the last, at its contact, with `after` in seconds (negative for before). It is right in every phase, so prefer it.
`frame` is the number `scripts/bosses/film.mjs` prints on its sheets (`f28`), `time` the seconds beside it: a duelist's own clock while his move lasts, and what is
counted from the first step for everything else (a state, the wyrm, the Hauler, what comes after the move). In the execution both count from the deathblow, as the
film's `executed` does. A `time` or `frame` is one moment of one take: an entry that names several takes gives its stop to all of them, so say it with `beat` there, or give the stop its own `takes`.
An entry without stops gets one, at the picture where its joint moved the most. Whatever is wrong with an entry (a joint that does not exist, a pattern that no
take answers to) is printed by `collect.mjs`.

A take that no entry names says what its two recordings measure (next), or, where they measure nothing, that nothing was changed for it alone, with the
largest difference between the two and where that is.

## What the recordings say

`measured.mjs` reads where every joint is in every picture, of the model that ships, and counts ten things a body does not do: `hang` (a blow lands
and the foot that does not strike is in the air), `float` (both feet off the floor, and he is not leaping), `under` (a sole in the floor), `slide` (a foot that
carries him moves over the ground), `knee` (it points away from its own toes), `ankle` (bent past its limit), `kneel` (a knee on the floor in a move that does
not kneel), `weight` (he holds still with his weight beside his feet) `jump` (a limb goes in one picture what those beside it do not; at 60 pictures a
second only) and `walk` (a foot that carries him slides while he is on his way, in centimetres over the whole of it, whatever his gait). A wyrm and a machine
are read at their feet alone.

- `collect.mjs` writes what PREVIOUS has plainly and NEW has not, or less than half as much of, into the What Changed text of a take that no entry
  names, at the picture where it is worst: three of them at the most. `--found=0` leaves it out. What was found is kept in `.record/found.json`.
- For whoever corrects him, the same rules on NEW: what is left, the worst first.

```sh
node scripts/bosses/lab/measured.mjs --out=.moves/lab/review --only=ash --worst=12 --of=under,slide
```

## The review

`collect.mjs` can be run at any time: it shows what is recorded so far. It prints what failed, what is missing and which lists are still empty.

- Playlists first: Highlights, Major anatomical corrections, Legs, Arms, Weapon handling, Movement, Attacks, Transformations, Remaining concerns, the
  earlier problem areas, and one or more per boss. About ten takes each, one take an entry, the bosses in turn: every boss who has something in a list
  is in it, with the one of his moves or states that the list shows least so far. While no entry is in Highlights the earlier problem areas stand
  in for it, and while none is in Transformations the recorded changes of shape and phase are shown as they are.
- Then a card per boss with everything that is recorded of him, by category.
- `coverage.json` beside it (it is not served): for each boss the takes in the review, those corrected, failed, not recorded, and what cannot be staged and why;
  and how many takes come from which commit. The index names the commit most of them are from.
- `--scope` is the key the picks and notes are saved under. The default stays the same for the whole round. Change it only for a new round, because the owner's
  answers stay with the old one.
- The links under a take open its scene in the running game, on the port given with `--play` (`--play=0` leaves them out):
  `/?bossPractice=1&level=<level>&phase=<n>&do=<move|state|react|seq>:<name>&loop=1&anatomy=a|0&stage=lab` (without `stage=lab` for a move that needs his arena). Both links use that server: PREVIOUS is its switch
  off, because the frozen build has no such scenes. `--play-previous` is for the index page's **Play PREVIOUS** alone, which opens a whole fight.

The marked frames of `scripts/motion/buildFrames.mjs` need a stop on every take. A take where nothing lands and nothing differs has none, so that page is not
made for this review.

Decisions read **Accept New**, **More Edits**, **Keep Previous** and **Revisit**. They are saved with the viewer's own keys. A page made with Save page has the
template's words (Accept, Keep original).

## What it costs

Measured on the PC the game is made on, with one browser at a time, over the whole library of 2026-12-25 (all eleven bosses, both versions).

| | |
|---|---|
| pictures | the game's own, the same from the left, the front and the right, and the close-up at 960 x 540 (WebP, quality 0.45), four body views at 768 x 432 (0.6; the wyrm's 960 x 540), 30 a second. 60 a second for the takes in Highlights and the changes of shape. The fight always steps at 60 |
| one picture, all nine cameras and its row in the table | about 215 KB, 50 to 60 ms. Two to four times as long while somebody plays on the PC |
| one take, one version | 88 pictures on average: 19 MB, 4 to 6 s (Vaelgrim 9 s) |
| opening a page | 5 to 10 s. A page plays up to 250 takes |
| the same while many others capture and test on it | 84 to 191 s for a page with its first take, 6 to 48 s for each take after it, about 140 ms a picture (25 takes) |
| **the whole library** | 1503 takes, 132,000 pictures a version and camera: **57 GB, and 2.2 hours for one version** |
| the first phases only (`--phase=1`) | 524 takes, about a third of that |
| NEW again after a fix to one boss | 8 minutes (the Hauler) to 20 (Varr Nihil), 1.4 to 4.4 GB written over the old ones |
| `collect.mjs` | 21 s for 1503 takes, `library.json` 3.4 MB |
| the viewer with all of it | the index opens in 0.2 s, a card with 229 takes in 0.3 s |

The library by boss, both versions: Vaelgrim 8.7 GB, Varr Nihil 8.6, Tian Lei 6.5, Shen Hui 6.2, Anselm 5.3, Xin Yi 4.7, Wen Yao and Bai Wuji 3.8 each, Halcyon 3.7,
Lu Wusheng 3.3, the Hauler 2.7. To make it smaller: `--phase=1`, `--category=...`, or a lower `--quality=0.4,0.5` (a change of quality records everything again).
