## 2026-12-22 — Boss fights that are clearer and fairer, five switches (claude/boss-clarity, ADR-fighters-apart, ADR-straight-line, ADR-face-the-hero, ADR-limb-memory, ADR-straight-punch)

**The goal.** The owner, away from the PC: "what other improvements can you make to this game in terms of animation, models, and
combat ... focus on polishing all the existing content and making the game feel legit, fun, good visual and combat clarity". A PR of
its own, beside PR 368 (the bosses' body) and PR 369 (Halcyon), based on `main`, nothing on until the owner has picked.

**How they were chosen.** Eleven fights were filmed at the game's camera and every duelist's every move read: the light of the
letters, whether a wind-up shows, where each blow goes when the hero steps, how far each joint moves in each frame. Four things
stood out for a player: boss and hero are equally dark in front of a brighter stage; a thrust turns after a hero who
steps aside as surely as a sweep; limbs cross up to 1.3 m in one frame; and two of the owner's own notes (Snap Jab, Fox
Bite) were still true. The models were looked at too and left alone. The fifth, `face`, came out of a review of the second.

**What changed,** each behind its switch (default `0`, today's game):

- `?apart=a|b` (`render/apart.js`, the ASCII pass): the boss lit in his own colours where he is dark, a dark gap round both
  bodies; `b` also turns the scenery down while the fight is on. Ten levels, not the wyrm's.
- `?commit=a` (`duelist/commit.js`): from its glint on a straight blow goes for the spot the hero stood on. Wide swings, rings and leaps
  as before, and running straight away still saves no one. A roll out of it at the last moment is a perfect dodge whichever way it goes, and it still
  comes to a raised guard or a parry. The beams of Halcyon, Tian Lei and Anselm
  run from their real eyes or palm (`duelist/beamLine.js`), so they reach a hero who stands still whichever way they are fired.
- `?face=a` (`duelist/facing.js`): the aim of every blow goes round the boss's own body, as the hero will, and looks at most 60 degrees ahead (85 in the last
  tenth of a second), so he no longer turns his back on a hero who runs at him.
- `?limbs=a` (`duelist/limbMemory.js`, `followTime.js`, `anim.js`): a pose only tried out leaves nothing behind, a yanked limb gets
  the time to come back, a rush lets the feet go over 0.1 s, in a step's arc when they have far to go.
- `?straight=a` (`duelist/straight.js`): Tian Lei's Snap Jab goes out and back on one line; Wen Yao's Fox Bite lands and is held
  with a long arm.

**Measured** (today -> on): a straight blow hurts a hero who runs aside 81 - 85 % -> 7 - 11 %, one who sprints aside 70 -> 4 %; wide blows
82 -> 82 %. About one blow in four is straight; whole fights against a hero who only circles: hits for every 100 blows 100 -> 88. A last-moment roll aside out of a straight blow is a perfect dodge 74 -> 93 % of the time. His back turned on a hero who
runs straight at him: before 47 % of the blows -> 0; a well-timed parry by that hero meets a wide blow 21 -> 94 % of the time. One-frame jumps in 174 moves 150 -> 81, the longest 133 -> 100 cm;
feet drawn over the ground 159 -> 90 m over 549 moves. Snap Jab side to side 49 -> 9 cm; Fox Bite's elbow at the blow
119 -> 158 - 166 degrees. All 334 contacts of the nine at the same moment with the same result with `limbs`. No cost to the frame.

**What the numbers missed.**
- `limbs` first left the cloth out of the tried-out poses, which is cleaner. On the film Varr Nihil's cape then swung wide at every blow
  and hid the arm that strikes. Every number was green. Today's cloth is close to him by the same accident that makes the elbow
  jump; the cloth keeps it now.
- "Every blow lands with the same result" was first checked by lost health, with the hero unable to lose any: zero against zero. It
  counts the hurt events now. A check that cannot fail is not a check: break the thing once and see it go red.
- The first `commit` held his heading from the glint on. The dodge table (first blows of phase 1) was fine; the full suites, run with
  the switches ON, were not: Xin Yi's Turning Wheel cartwheels aside before it fires and went past a hero who had not moved. It aims at the
  spot now, and a check walks every straight blow of every phase. Run the old suites with a new switch on, not only off.
- The same run found the worst one: with a blow that no longer follows him, a hero who rolls aside at the last moment has left its line when
  it lands, so the game never asked him and the perfect dodge was gone (73 -> 50 % aside, 76 -> 6 % for a roll back out of a run round
  him). Anselm's training situations "Perfect dodge" went red; the dodge table called the same rolls a success, since nobody was hurt.
  The parry had the same hole (out of a run round him 79 -> 10 % met). When a change lets the hero get away, count what he EARNS as well as
  what hurts him. First tried: let the boss keep turning after the glint at 40 - 100 % of the hero's pace. It gave back a third of the
  parries and up to 41 % of the hits. What the hero DOES is the better signal: running is leaving, a guard is staying.
- `commit` first left out the quick blows inside a string. Counted in whole fights, that was most of Shen Hui's, Xin Yi's and Lu Wusheng's
  thrusts: the rule reached 6 % of the blows of the first duelist a player meets, and the same thrust turned after him one time and
  not the next. One rule for all of them passed every check the careful one did. And the "whole fights in every phase" were phase 1
  four times over: the script asked for a phase the boss never took. Print the phase you are in.
- **The film showed a beam going through gcd.** The Stare said "clear" in the test and HIT in the picture, both before and after. Every figure is
  drawn leaning away from the camera; the beam left the drawn eyes and was judged from there, up to a metre beside its mark when fired across the
  screen. So it missed a hero who stood still from two sides of eight and hit one who had stepped aside. All my tests stood the hero
  straight up the screen, the one line on which a lean along that line does not show. I had even written that Rising Tide "is drawn broad, a wave"
  to explain why it still caught a side-stepper: it was this. Test a blow from eight sides, and never judge a hit from a drawn point.
- The eight sides found two more. Tian Lei's beams fixed their own line before the glint, and Varr Nihil's Chained Lightning was live one frame
  into the next bolt's turn, which swung it back over a hero who had stepped out of it.
- **Nobody had run straight AT him.** A fresh reviewer did, and `commit` made him spin round in the middle of his own wind-up: led half a second ahead, a
  hero who runs in ends up behind the boss. All my trials stood the hero still, ran him round or ran him away, and so do the pressure meters. With the
  rule mended he still did it, on the wide blows, and so did the game before any of this: that is `face`. Send the hero in every direction.
- The same review: a beat's own motion (`beatMotion`: a pounce, a vanish) was handed the changed hero and aimed itself wrong; a roll behind cover or
  after the blow was called perfect; the look faded behind the pause menu. And `d.brain.stop?.()` in my own suite did nothing, because there
  is no such method: a `?.` on a name that does not exist is a silent no.
- **Dead centre is one line.** That test ran the hero exactly through the boss's middle, and so did mine for `face`. A second fresh reviewer ran him past, 10 cm
  to 1 m beside it: he slides round the boss's body, the aim that waited in front of it let half of a sprinter's passes go by unhurt (75 of 143 blows, 129 in
  today's game), and every bar was green. The lead goes round the body now, as he does. The test sends him past the shoulder too, and it was
  broken on purpose to see it fail, with fourteen other breaks of these five switches: all fifteen are noticed.
- The same reviewer found the one straight blow whose own hit test never asked about the roll (A Thousand Li, 20 -> 10 of 20 perfect dodges, 20 again), and tests that
  could not fail: a jab out of reach, a pause that never paused. Read what a green line says, not only that it is green.
- The first strengths of `apart` looked right as numbers and did next to nothing at the game's camera.
- With `limbs=a` Xin Yi's suite said his planted feet slide a third more, and I put it down to the older figure it builds. Then every suite was run with
  everything on, and `bossMotionAll` had Anselm's sliding moves at 43 for 21: a foot let go near the floor was drawn over the ground to a spot half a metre
  on. A jump mended by spreading it over six frames is a skate. It is carried in an arc now, and all nine skate less than before. A bar that
  goes red is read to its cause, also when the first excuse is true.

**With the switches off** 132 of 132 pictures from eleven levels are the same to the pixel as before; every fight goes the same way.

**Read blind.** Six readers, one a version, who knew neither the move nor that there were two. Xin Yi's Long Lesson: the two
worst jumps of today's are not in the new one's notes, two smaller ones at the hits are. Fox Bite: "flat, then a small upward hook" -> "a flat line
... arm at full reach". Snap Jab: "the arm then swings out to his left" -> "goes straight out at shoulder height and back". Neither
punch has a wind-up they could read; that is in the plan.

**Also fixed (its own commit, the same lines as in PR 368).** Training's free fight (`?show=fight`) held the boss's own attacks for 99 s. The links
of this review start free fights, so the fix is here as well; whichever of the two merges second drops its line in `changes/`.

**Open.** The owner's six picks (`?freeWrist=`, built before, is on the same page). `docs/roadmap/2026-12-22-boss-clarity.md`.

**Files:** `src/render/apart.js`, `src/entities/enemies/duelist/{commit,facing,beamLine,limbMemory,followTime,straight}.js` (new);
`src/render/pipeline.js`, `src/main.js`, `src/entities/player/anim.js`, `duelist/{brain,duelist,realise,lookSwitch}.js`,
`ascendant/{motion,kiBeam,tripo}.js`, `thousandFox/{limbs,moves}.js`, `halcyon/glare.js`, `falseSaint/arsenal.js`, `sheathed/sheathed.js`, `src/dev/{labLooks,training}.js`; `tests/{run,changed,changedcheck}.mjs`.

**Tested by:** `node tests/integration/clarity.mjs .` (run.mjs `clarity 1/3 .. 3/3`), all nine duelists; the bosses' own suites with the
switches off and on.
