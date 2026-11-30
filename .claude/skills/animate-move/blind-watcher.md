# The blind watcher: how to use it, and how far to trust it

## Run it

```bash
node scripts/moves/blind.mjs .moves/<actor>-<move> [.moves/<other> ...]
```

Writes a masked copy of the two sheets to `.moves/blind/<random id>/` (`sheet-1.png`, `sheet-2.png`,
`legend.txt`) and prints the id and folder. Painted out: the header (actor, move, what it is, contact time,
effector), every tile's phase name and key-frame box, the timeline, the "contact frame" headings, the legends
that name the striking limb, the curves' phase names and key-frame lines; the key rings on the paths are
dimmed. Kept: the pictures, the time stamps, the paths, the curves, the jolt bars. The key (id → move) is in
the source folder's `blind.json` and `.moves/.blind-key.json`: never pass those on.

Spawn the `move-watcher` agent with only the folder path. It has the Read tool only, so it can open what you
name and nothing else. If the agent type is not available (agent definitions load when a session starts),
spawn a general-purpose agent with: *"Read `.claude/agents/move-watcher.md` (below its frontmatter is
addressed to you), then follow it for the blind sheet in `<folder>`. Use only the Read tool and read only that
file and the three files in that folder. Reply with the form only."* One fresh agent per sheet: an agent that
has seen another move compares them.

Run it twice: on the version you will show, and on the unchanged move (film the base on its own, or use
`--base`'s `base/` folder). **The difference between the two forms is the useful part**: alone, it tags nearly
every move with something.

## Compare its form with your intent

Write your intent in the same five lines BEFORE you read its answer (who, what, when it lands, the warning,
the weight). Then line by line:

| its line | a mismatch means |
|---|---|
| MOVE names another move or limb | the move does not read as what it is: the key poses or the staging (ANIMATION.md §4, §6) |
| BLOW LANDS off by more than ~0.1 s | the picture's climax is not the hit: a flash or a dash reads as the blow, or the limb arrives early and waits (the hit must match the picture: [hard]) |
| WARNING "none readable" where you meant a tell | the tell's pose is not distinct from his guard, or too short (COMBAT.md's floors are [hard]) |
| WEIGHT says the arm moves alone where you meant a thrown blow | the overlap / separation is not there (ANIMATION.md §3, §5.3) |
| a WRONG tag the base did not get | something you introduced: look at the cited tile / time |

Its answer is a finding about the move, never a dispute to win: change the move (it counts as a loop) or
report the mismatch.

## How well it did (tested 2026-11-29, 16 shipped moves + 4 damaged ones)

Read this before you lean on it.

- **What the move is: good on blows, bad on motions.** It named 9 of 16 moves right (the hero's draw cut,
  thrust and two-handed crush, the idle, both dashing thrusts, a left jab, a front kick, a dashing cross), 3 in
  part (Halcyon's backhand as "a flying lunge, both hands"; Anselm's three-palm string as two palms; the wyrm's
  bite as "a breath or beam"), and 4 wrong, all moves with no blow: the hero's dodge (read as a cut), the Ash
  Disciple's walk-in (read as "a dash ending in a slash"), the Starless Lord's stagger and Wen Yao's flinch (a
  flourish and a twitch; it never saw a reaction to a hit). After one line was added to its form ("not every
  move is an attack ... say which kind first"), the same four came back: the stagger as "a reaction, not an
  attack, jolted back", the dodge as "a movement, not an attack: a crouching dash up the screen", the flinch as
  "a stance, not an attack" with a twitch, the walk still as a dash ending in a stroke (his arrival into guard
  swings the blade up). For a walk or a reaction, still check the clip.
- **When the blow lands: good.** Within 0.1 s of the game's impact frame on 10 of the 11 moves with a blow.
  The miss is itself a finding: on Tian Lei's snap jab it took the tell's flash (0.03 s) for the hit; the fist
  actually travels 21 cm and lands at 0.28 s.
- **Which limb: good.** Right on 9 of 11 (including the left jab and the kick).
- **The WRONG tags do not discriminate.** Stiff on 15 of 16, pops 14, hard to read 13, no weight 13, `fine`
  never. They agree with the checks on the boss strikes (everything peaks on one frame, no follow-through), but
  it also calls the owner's approved hero cuts stiff. Read the evidence it cites, not the tag.
- **Broken anatomy: false alarms, and a miss.** Before `legend.txt` explained the drawing's sideways lean in the
  front and back views, 7 of 16 forms tagged it as broken anatomy; with the note, 0 of 3 did. But a sword
  bent 63° off the wrist went unseen (it described "a low-held sword, tip at the floor"); the checks caught it
  at once (`wrist` 40 → 103). Anatomy is the checks' job.
- **Damage it caught without being told** (each compared with the same move undamaged): the hips' lead removed
  from the hero's hit 1 ("hips 0.08 → hand 0.09 → tip 0.10" became "all peak together at 0.10"; the checks'
  summary numbers missed this one); a one-frame jump of the sword hand (a red spike at the right time, 0.37 s,
  though it called it "a snap out of stillness"; the strip cannot show a 2-frame pop). In part: the thrust's
  windup pose removed ("the arm never extends or retracts", "the warning is the flash alone"; but it had already
  said the undamaged windup looks like his guard). Missed: the bent wrist.
- It answers in about 40 s and ~100 k tokens per sheet.
