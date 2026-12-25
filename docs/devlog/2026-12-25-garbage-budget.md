## 2026-12-25 — A frame's garbage has a budget (claude/keen-liskov-ac07fb, ADR-206)

**Why.** PR 372 took what a drawn frame leaves for Chrome to clean up from 3.2 MB to 0.44 MB, and nothing in `npm test`
would have failed if it came back. One line of per-frame code can bring back a megabyte without a visible change, and
the goal is 60 fps on every device (ADR-206).

**What changed.** A new suite, `garbage` (`tests/integration/garbage.mjs`), plays one seeded fight on the Ashfall
Courtyard without the picture: the Tripo hero, 600 frames to warm up, 600 counted. It fails when a frame goes over one of these:

| a frame | today | fails over |
|---|---|---|
| garbage, everything but the picture (`KB`) | 690 | 1,001 (x1.45) |
| three.js objects the hero's code makes (`heroObjects`) | 471 | 589 (x1.25) |
| plain lists handed to `Vector3.fromArray`, in all 600 frames | 0 | 0 |

The two baselines are in `tests/garbage-baseline.json` and move on purpose, with `update`, as the cost budget's do. The
room is wide so that ordinary changes pass. No function has a limit of its own: node's figure for a single function
swings from run to run. Nothing is timed. The failure says what usually causes it, who does it now, and points to
ARCHITECTURE.md "Conventions".

**Proof.** Each line was put back in a copy of the game, so this checkout never held it:

| put back | KB | objects | plain lists | the suite |
|---|---|---|---|---|
| nothing, three runs in a row | 690, 690, 690 | 471 | 0 | passes |
| the three-number `Math.hypot` in `TripoSkin.update` | 2,301 | 471 | 0 | fails |
| `Path`'s rows given to `fromArray` (`bladeEffects.js`) | 1,794 | 471 | 12 | fails |
| `tread`'s rows given to `fromArray` (`gait.js`) | 690 | 471 | 2,004 | fails, by the count of lists alone |
| the `bodyClearance.js` before PR 372 | 740 | 956.5 | 0 | fails |
| everything PR 372 changed | 5,305 | 998 | not counted | fails |

**What it taught.**
- **`tread`'s rows never cost anything.** PR 372 took two small readers off `Vector3.fromArray` at once and its entry blames
  both. Put back alone, `tread`'s leaves 690 KB in node, as today, and 436 KB in Chrome 159, where the code without it
  left 445. Its rows hold whole numbers only, and V8 makes them lists of fractions, which is what the matrices are.
  `Path`'s rows are the arguments of the slash's `_draw`, two of them yes / no, so V8 keeps them as lists of objects,
  and from then on `fromArray` makes one of every matrix it reads. That is V8's own answer when node asks it for the
  kind of each list. (Chrome was not measured with `Path`'s rows alone: a game had started on the PC.)
- The rule in "Conventions" stays as strict as it was, no plain list at all, since the code does not show how V8 keeps a
  row; it now says which ones do the harm. And because such a line may cost nothing on the day it is written, the
  suite counts the lists themselves and names the file and line.
- Node's heap figure repeats with V8 on one thread (`--single-threaded`): 689.3 KB three times over, and 689.3 to 689.5
  with three runs squeezed onto one slow core, where V8's default read 698 to 700. Its helper threads finish later on
  a busy PC, and until then a function makes more garbage.
- The sampled list of who makes the garbage names a `Math.hypot` exactly. After a plain list it only names whoever
  multiplies matrices, so the message says that too.

**Files:** `tests/integration/garbage.mjs` (new), `tests/garbage-baseline.json` (new), `tests/run.mjs` (the task, about
10 s here), `tests/changed.mjs` and `tests/changedcheck.mjs` (which changes pick it), `docs/ARCHITECTURE.md` ("Conventions",
"Tests — the garbage budget"), `CLAUDE.md`, `HANDOVER.md`.

**Tested by:** `npm test -- --only garbage,changedcheck`. The suite checks its own footing on every run: the hero is
drawn and fights, all its counters are in three.js's code, and the collector stayed out of the counted frames.

**Open.**
- One fight on one level. A boss or a level that makes a lot of garbage of its own is not seen here, nor is the
  picture's share (`render/pipeline.js`, about 50 KB a frame in Chrome).
