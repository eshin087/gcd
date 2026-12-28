---
name: animate-move
description: Use before changing how any character in gcd moves or is posed — a hero swing or combo hit, a boss beat or tell, a dodge, run, walk, idle, guard, parry, hit reaction, hit feel (hit-stop, recoil), a stance or hold, the wyrm's motion, or a character model's proportions or joints. Also use when asked why a move looks stiff, robotic, weightless, hard to read, broken or poppy. It makes you film the move (scripts/moves/sheet.mjs), measure it (tests/integration/moveChecks.mjs), have a blind watcher read it, and change one thing at a time before anything goes to the owner.
---

# Animate a move: see it, measure it, change one thing

The owner's verdict on agent animation so far: stiff or robotic, no weight, hard to read at the game camera,
broken anatomy, pops at the joins. The cause is not missing craft (it is in `docs/ANIMATION.md`, read it
first, in full, if you have not this session); it is changing pose numbers without watching or measuring the
move, and judging your own work knowing what it was meant to be. This skill is the order of work that fixes
that. Follow it in order. Keep the kind tags of `docs/ANIMATION.md` (ADR-303): only **[hard]** lines are not
crossed; **[owner, date]** picks bind the thing they name; everything else, and every number below, is
guidance. The checks have **no pass / fail bars** yet.

## 0. Setup (once per checkout)

- `npm install` if `node_modules/` is missing (the sheet serves `three` from it; the checks import it).
- The sheet needs Chrome or Edge, a GPU and `ffmpeg`. The checks need nothing else.
- Names: `node tests/integration/moveChecks.mjs . list` (~4 s); the sheet's own `--list --actor <id>` loads the
  level (~50 s) and adds a boss's `idle`, `walk`, `circle`, `react:<kind>`. Actor = `hero` or a level id
  (`cinderwood ash starless ring fox grove code city veil foundry`). The hero's idle is `idle` in the sheet and
  `hold` in the checks.
- **An unchanged checkout for `--base`**, made once: `git worktree add ../<name>-base <your base commit>`, then
  give it `node_modules` (the checks need `three` there; the sheet does not): `npm install` in it, or on Windows
  `cmd //c mklink /J "<base>\node_modules" "<here>\node_modules"`. Check it: the checks' `--base` on a move you
  have not changed must print Δ 0 everywhere.

## 1. Before touching anything: film it, measure it, name the problem

```bash
node scripts/moves/sheet.mjs --actor <actor> --move <move>          # .moves/<actor>-<move>/ (25-40 s, GPU)
node tests/integration/moveChecks.mjs . <actor> <move>              # one-move report (~5 s)
```

Open `sheet-1.png` and `sheet-2.png` with Read and read them as in [reading-a-sheet.md](reading-a-sheet.md)
(panel by panel, with the tool's known limits). Read the checks' report as in
[checks-cheatsheet.md](checks-cheatsheet.md). Then write ONE sentence that names what is wrong, where, with
the evidence: *"the hips and chest peak on the same frame as the blade (0.47 s, curves), and nothing follows
through: every speed is zero 3 frames after the contact (follow 0)"*. No sentence, no edit. If the owner named
the problem, your sentence must be about that problem; anything else you find goes in the report, not in the
change (ANIMATION.md: change only what the owner named; diagnose freely).

Also film the move it should be compared with: the same move on `main` comes free with `--base` later; for a
look at "good", film one of the owner's approved hero cuts (`hit1_drawCut` .. `hit5_heavyCrush`), but remember
they snap by design (ADR-292): they are a reference for overlap and follow-through, not for smoothness.

## 2. The loop: block, film, check, change ONE thing

1. **Timing first, then three key poses**: anticipation (the tell / coil), contact, end of follow-through
   (ANIMATION.md §1). Check them in the sheet's four-sides rows, the strip and the true-size contact frame before any
   breakdown or overlap.
2. **Change one thing**: one key, one ease, one lead, one channel. Write down what and why in a scratch note.
3. **Film and measure against the unchanged checkout** (a worktree of `main`, or `git worktree add` of your
   base commit):
   ```bash
   node scripts/moves/sheet.mjs --actor <a> --move <m> --base <unchanged checkout>   # .moves/<a>-<m>-compare/
   node tests/integration/moveChecks.mjs . <a> <m> --base <unchanged checkout>       # base and Δ columns
   ```
   The sheet with `--base` films twice with clips: ~2 min; run it in the background and start nothing else
   heavy meanwhile (`--no-clip --no-sides` while iterating: ~1 min). Read `compare.png` / `compare-curves.png`,
   `here/` and `base/` hold the full sheets; then the Δ column of the symptom you are fixing, then check the
   other four groups did not get worse. Exact numbers per frame are in `data.json` if a picture is ambiguous.
4. Back to 2.

**Stop** when any of these is true, and go to step 3:
- the named problem is fixed by the numbers (the Δ moved the right way, past the move's own noise) AND by the
  pictures, and no other group got worse;
- **three loops** on the same problem without both of those: stop, keep the best version, and report the
  diagnosis with its numbers instead of a fix (a cause in the engine or the rig is a finding, ANIMATION.md
  "Look for the cause");
- a fix would cross a **[hard]** rule (COMBAT.md's windup floors, one cue one meaning, the blow lands where it
  is drawn): stop and raise it.
Never more than five loops in total on one move in one session. Polishing past that is how the last passes
lost what worked.

## 3. The blind watcher, before anything goes to the owner

You know what the move is meant to be, so you see it. A fresh reader who does not will tell you what it
actually shows. Details and how far to trust it: [blind-watcher.md](blind-watcher.md). Anatomy is not its
strength (it missed a wrist bent 63°): that is the checks' job.

```bash
node scripts/moves/blind.mjs .moves/<a>-<m>-compare/here .moves/<a>-<m>-compare/base   # an id + folder each
```

First write your intent in the watcher's five lines (who, move, when it lands, warning, weight). Then spawn
the `move-watcher` agent (`.claude/agents/move-watcher.md`) with ONLY a folder's path: no move name, no
intent, no hint; one fresh agent per folder, the changed and the unchanged version. (Agent types load when a
session starts: if `move-watcher` is not available, spawn a general-purpose agent told to read
`.claude/agents/move-watcher.md` and follow it, Read tool only, as in
[blind-watcher.md](blind-watcher.md).) It is good at what the move is, when a blow lands and which limb; weak on
walks and reactions, and its WRONG tags hardly discriminate: compare the two forms. Then compare its form with
your intent, line by line: a
different move, a different contact time, a different limb, no warning where you meant one: **each mismatch
is a finding about the move**, not about the watcher. Fix it (back to step 2, it counts as a loop) or say it
in the report. Do not argue with the watcher, and do not re-run it until it agrees.

## 4. What goes to the owner

- **One narrow change**, behind a URL switch whose **default is today's motion** (`?<name>=a|b|c`, read where
  the move's data is chosen; the Lab gets a row when it is a look the owner will flip). Nothing changes for a
  player until the owner picks.
- **A clip at the game camera against what ships today**: `.moves/<a>-<m>-compare/compare.mp4` (`--base`),
  plus the sheets. A taste call gets **two or three graded options**, each filmed the same way. The owner sees it
  in a **Motion Lab review** (`scripts/motion/README.md`, CLAUDE.md "Whatever the owner must look at and judge"): one
  take per decision, opening on the player's view, a plain **What changed**, questions that jump to the frame to
  watch, and the owner's picks and notes taken in the lab; never a folder of files. The old decision page
  (`scripts/moves/decide.mjs`) is retired.
- A **local** preview, not Vercel: `npm run dev` (http://localhost:5173), every variant spelled out as a full
  clickable link, one per line, e.g. `http://localhost:5173/?level=ash&lab&<switch>=b`.
- The report: the one-sentence problem, what you changed, the checks' Δ for it (and anything that got worse),
  what the watcher read versus what you meant, and any rule from ANIMATION.md you set aside and why.
- Draft PR or `--label hold` if anything is pushed (every PR auto-merges, ADR-185).

## 5. Machine care (the owner games on this PC; ADR-205)

- One sheet at a time (a GPU browser for 25-40 s), one checks run at a time, never both at once. `--no-clip`
  or `--no-sides` while iterating; the full sheet for the final film.
- The tools stop their own server and browser on exit; stop any `npm run dev` / preview you started.
- Logic touched (`duelist/*`, `anim.js`)? `npm test -- --only <suites>` for the moves' bosses, never the full set.
