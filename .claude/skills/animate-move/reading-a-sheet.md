# Reading a move sheet, panel by panel

Two real sheets as the worked example: the hero's `hit1_drawCut` (a cut the owner approved; it snaps by
design) and the Ash Disciple's `plumThrust` (a dashing thrust with a held tell). Film them yourself to follow
along (`node scripts/moves/sheet.mjs --actor hero --move hit1_drawCut`, then `--actor ash --move plumThrust`).
The tool's own reference is `scripts/moves/README.md`.

## sheet-1.png

**Header.** Who, the move, what it is, then `contact <t> · window · effector <joint> · <commit> · repeat gap`.
Check the **repeat gap** first: it should be `0.0 mm` (the three passes were the same run). If it is not, the
pictures may not be of the frames the data describes; say so and do not trust the poses. Check the
**effector**: the joint the key frames follow (`blade tip` for a sword; for bare hands the fist or foot the tool
guessed). If it names the wrong limb, every key frame on the sheet is about the wrong limb.

**Film strip** (14 tiles). A fixed square of the world round the pelvis at contact, at the game camera, SCALED
UP (the square is printed in the panel's title: 4.6 m for hit 1, 5.6 m for the thrust). It is not true size.
Each tile: time from the trigger, phase (`h1 windup`, `b1 tell`, `b1 impact`, `recovery`, `foot` = his footwork),
and the boxed key frames: amber = anticipation, red = contact, violet = end of follow-through (a move with no
blow: START / PEAK / END, where PEAK is just the pelvis's fastest frame). Read the tiles left to right and ask:
- is there a **pose a player can read before the blow** (hit 1: no, by design: the hero's anticipation is
  minimal; plumThrust: tiles #2-#5 hold a level blade, which looks like his guard, so the only warning is the
  flash);
- is the **blade or limb clear of the body** at contact (not sunk into the silhouette), and does it read as a
  **diagonal**, not an upright bar (ANIMATION.md §6);
- does anything **jump** between neighbouring tiles that the times do not explain.
The strip samples 14 frames: a one- or two-frame pop, or a dash, falls BETWEEN tiles. A thrust that crosses
2 m in 0.15 s shows as "far" in one tile and "merged into the foe" in the next. Use the paths and the jolt bars
for those.

**Timeline.** The phases as coloured spans, A / C / F markers, the strip's tiles as ticks, events as dots
(`flash` = the tell's timing cue, `hurt` = the blow registered), hit-stop hatched, and **red marks under it:
spikes** (a body joint's one-frame jump: over 4 cm/frame² and twice its neighbours). The line under it names
the worst: hit 1 `worst 45 cm, wristR at 0.00 s` (the windup starts with a one-frame snap of the chest,
~57°: real, known, by design); plumThrust `worst 14 cm, ankleR at 1.13 s` (the recovery's turn stops dead).
A spike is a place to look, not a verdict: "pop" (a joint jumping for no reason) and "snap" (a deliberate
start from stillness) look the same here; the clip and the checks' `popMax ... at` tell them apart.

**Contact frame** (bottom left). The whole game frame at the contact, at **half** of true size: this is the
size the player sees, halved. The fill test (ANIMATION.md §4) belongs here: squint; can you tell what he is
doing? At 1080p a man is ~60-80 px tall in the game; here half that.

**Paths** (bottom right). The whole window's paths over the contact frame, one dot per frame: yellow = the
effector, orange = the sword (right) hand, green = the free (left) hand, violet = the pelvis; `S` = start, rings =
key frames in their colours. **Wide spacing = fast, bunched = slow or held.** Read: the arc's shape (hit 1's
tip draws a wide loop: a cut; the thrust's tip is a straight line with the pelvis's straight line beside it:
the body travels and carries the blade); where it bunches (a hold you meant, or a dead stop you did not);
a dot far from its neighbours (a pop); a path that doubles back on itself (a return to guard). These paths
are in the world: a dash's travel is in them.

## sheet-2.png

**Three key poses from four sides** (front, his right, back, his left), close, world hidden. For anatomy and
balance: elbows and knees bend the right way, the hand holds the weapon, the wrist is not folded (look for a
blade that leaves the fist at an angle the forearm does not explain), the weight over the feet. A pose that
reads only from one side fails the free camera.
- **Known artifact:** on a boss the FRONT and BACK views can show the whole body tilted 30-40° as one straight
  plank. That is the drawing's lean toward the game camera (`installLean`), not the pose. Judge balance from the
  two side views. (Every blind watcher that was not told this tagged it as broken anatomy.)

**Speed curves.** Hips' turn and chest's turn (deg/s, world yaw rates), sword hand, effector, free hand (m/s,
in his own frame: the travel is taken OUT, so a dash-carried blow shows a small arm peak). **Each curve is
scaled to its own peak**: a tiny motion draws as tall as a big one, so read the peak values in the legend
(hit 1's tip peaks at 89.9 m/s; the thrust's at 23.7). The dashed coloured lines are the key frames; the grey
lines the phase changes. The line under the legend is the **peak order**:
- hit 1: `chest turn 0.02 → hips turn 0.08 = sword hand 0.10 = blade tip 0.10`. Two bursts: the first (0.0-0.02)
  is the windup's snap; the cut itself is hips at 0.08, then hand and tip at 0.10: the hips lead by two frames.
  That is the body throwing the blade, thinly.
- plumThrust: `sword hand 0.40 = blade tip 0.40 → hips turn 0.47 = chest turn 0.47`. The arm peaks first and the
  body after it, 0.1 s before the impact frame (0.50): the body is carried by the dash and turns after the
  blade; nothing throws it. This is what "no weight" looks like on the curves.
- How to read it: **hips → chest → hand → tip, a frame or more apart = a blow thrown by the body**
  (ANIMATION.md §3, successive breaking). **All on one frame (`ALL ON ONE FRAME` in red) = one rigid piece:
  stiff.** The hand or tip ahead of the hips = the arm moving alone: no weight (unless it is a thrust or guard
  change, where the point leads by design: ANIMATION.md §5.3, Silver's true times).
- Also look at the shapes: a curve that drops from its peak to zero in one or two frames = a dead stop, no
  follow-through; flat zero = a hold (meant in a tell, a hitch anywhere else); a plateau with steps = a linear
  tween.

**Jolt bars** (bottom). Per frame, the largest second difference of a body joint; red = a spike (as on the
timeline). Pops show here even when they fall between strip tiles.

## The tool's limits: do not trust a wrong key frame

- **Key frames are heuristics.** Contact = the hero's fastest blade frame in his active frames, or a boss's
  FIRST beat's impact frame. A string (Anselm's `benediction`: three palms at 0.72, 1.40 and 2.32 s) gets key
  frames for beat 1 only; read the later beats from the curves. Anticipation = the effector's stillest frame
  in the second half of the windup: for a boss who slides in his tell it can land a frame or two off.
  Follow-through end = the effector under 20 % of its peak: on plumThrust that is 1.12 s, the end of the
  recovery's turn, not of the thrust.
- **Bare hands: the striking limb is a guess** (the fist or foot furthest forward at the first impact). Check
  the header's effector against the move's data before reading anything about "the tip".
- **Motions** (walk, circle, idle, dodge, run, guard, reactions) have no blow: START / PEAK / END, PEAK being the
  pelvis's fastest frame. Do not read PEAK as a contact.
- **Effects are in the pictures**: the tell's flash (the timing cue, ~0.3 s before impact on most bosses), hit
  sparks and slash lines can hide the blade on the contact frame. A flash is not the hit.
- **The other fighter stands still** (AI off, god mode): he never reacts, and can stand in front of the subject
  in the crop.
- The wyrm: its near wing covers much of it at the game camera; its curves use hips → chest → neck.
- Fixed staging (side on, the subject facing right): one camera. The game sees every angle.
