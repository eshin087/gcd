## 2026-12-06 — The Tripo hero's cloak shorter and lower in a run, the sword hand on its wrist and closed round the grip, the coat off the hands, a shallower guard (player/tripo-cloak-length, ADR-tripo-hero, ADR-guard-sink)

**Why:** the owner, of `?heroLook=tripo&tripoFix=1`: "make the coat a little shorter so the character's feet isn't
completely hidden from the back view", "the bottom half of the cloak floats too high during a run"; then, on an audit
page of the run up the screen and the stand: "Yes, but lower still", and of the sword hand "it looks like its floating,
clipping, detached ... the sword should look like costume 11 where the the sword side is full visible" (ticked: the hand
hidden in the cloak, the blade showing its thin edge).

**What changed (Tripo look only):**
- `TRIPO_HEM` (`?tripoHem=0`): the cloth below 0.6 m drawn up to 0.66 of its length: the cloak ends ~28 cm off the grass
  standing (was ~3 cm). Kept by the owner on the first page.
- `TRIPO_RUN` (`?tripoRun=0`; `?tripoRun=a` the second cut): in a run the cloak's halves trail 0.15 x / 0.12 x as far
  as costume 11's springs, the hem's flap 0.15 x, the run's air on the bends and the lift 0.3 x, and the sheets sway
  sideways 1.25 x (`wob`, `?tripoWave=0` without): the hem waves from side to side with the stride instead of standing
  out. Straight run at 4.6 m/s, `life=off`, the back hem's lift above its standing drape: ~40° (costume 11's springs),
  ~28° (the first cut, kept), ~9° (the second: "lower still ... and more natural realistic like cloak waving
  movement"), now ~2-5°; side sway ±12 → ±26 cm. `wob` is not linear: 1.0 → ±12 cm, 1.25 → ±26 cm. The first round's
  numbers came from a run screen-left with the aim on the boss (a half strafe): measure a straight run (`runFwd`).
- `tripoRest` (`?tripoRest=0`; `?tripoRest=a` the first try, `tripoClip.js` `TripoGrip._restHand`): outside the cuts
  the hand is set by the forearm at the model's own wrist (`TRIPO_WRIST`). Not while the sword is off the hand (the toss idle,
  `anim.toss.eff`): it would undo the sword's cartwheels mid-air (the PR's code review; the flight now matches `?tripoRest=0`
  angle for angle). The first try bent the wrist up to 0.4 rad
  toward the pose's blade; the owner: "i'm not seeing the bottom tip of the sword. it looks like the sword is the hand".
  Measured: the blade 39° off the forearm's line, the hilt's end (21 cm behind the hand's middle) 9 cm off the forearm,
  inside the model's thick forearm. Now the forearm hangs 0.3 rad straighter at the elbow (`REST_DROP`, the elbow 41° →
  24°, never under 0.2 rad) and the wrist bends at most 0.15 (`REST_BEND`): the blade 19° down (costume 11 20°), 53° off
  the forearm, the hilt's end 14 cm clear, the hand ~7 cm further back. Standing the wrist bend was 76° and the hand
  hung 3 cm off the forearm's end; the blade's flat to the game camera 0.35 → ~0.7. It fades out into a cut with the
  grip's roll, so the cuts are untouched. This reverses, at rest, the edge-on blade of the `gripRoll` pick.
- The guard's crouch, every look (`?guardSink=`, `refStance.js` `GUARD_SINK`, ADR-guard-sink): the owner, "the leg
  movement and bent shape is still looking bad and unnatural during the guard stance". `refGuard` sank the body 25 cm
  with the knees pushed out, numbers made for `REF_GUARD`'s wide feet; since `?guardFeet=a` (ADR-308) the feet stay in
  the stand, so the same sink folded both knees to 92° (standing ~25°) on every press: a frog squat. Costume 11's
  trousers hide it; the Tripo legs, below the shorter cloak, show it. Options, measured in the held guard (the shin's
  local bend, the pelvis's drop): `today` 92°, 26 cm; `a` 74°, 16 cm; `b` 58°, 9 cm; `c` 45°, 5 cm (the knees' push
  out eased with it). The owner picked B ("Use B"), then "Only the Tripo hero": B is the default on the Tripo rig (`tripo.coat`), every
  other look keeps today's 92° (`guardSinkMode(tripo)`); `?guardSink=` forces one on every look. `integ` HEROREF's sink bound follows the table (today ≥ 12 cm; B ≥ 0.6 of its drop from
  the stand, 11 cm measured, and ≥ 2 cm from the already crouched hold, 3 cm).
- The model's own walk and run (`?tripoAnim=0` off, `tripoClip.js`): on by default for the Tripo look. Filmed against
  the game's walk / run on the same model (`walkFwd`, a new hero move at stick 0.4 = 1.8 m/s; `runFwd`; `run`), the
  owner picked the model's for both, though in it the blade drops out of view beside / behind the leg.
- The look's name in the game: "Tripo segmented" (was "Tripo assassin"), the owner: to tell it from "0 - tripo gcd".
- The sword hand (`?tripoFist=0` the model's glove; `gear/tripo.js` `TRIPO_FIST`): very close (5.5° lens, 2.5 m) the
  model's glove on the grip was a block of flat shards that never closed round the hilt. The owner, on the audit page
  of the close photos: "i see a lot of the cloak clipping through the hands and the hand seems to be like clipping out
  and not showing its full hand", and for the fist "Always, on the Tripo look". Costume 11's hand round the grip
  (`ref11.js` `gripHand`, now exported and given the forearm's direction `D`: the rig's wrist comes into the grip 28°
  off costume 11's) replaces it, in the glove's silver plate. The grip's anchor (TripoGrip) is kept.
- The sword hand, again: the model's OWN hand (`?tripoHand=seg`, the default; `fist` the fist above, `0` the cut glove;
  `?tripoFist=0` still reads as `0`). The owner, with two pictures of `gcdsegmentApose.glb`'s gloves: "the right hand
  should look like this. its completely broken. are you sure you're using the right hand". The cause: the body is cut
  from `gcd.glb`, an older model whose sword is one mesh with the right hand; cutting the sword out (`tripo_hero.py` 2)
  left the glove in shards round where the blade had been, and the segmented model had never been used. Its right hand
  (`tripo_part_1`, the 490 faces its weights hang on `RightHand*`) holds no sword: a gloved fist curled round an empty
  grip. `scripts/blender/tripo_hand.py` (`node scripts/blender/build-tripo-hand.mjs`) writes it to
  `src/entities/player/tripoHand.js` in sword space: the grip axis along the finger roots (pinky to index), its centre
  the largest empty circle inside the curl seen along that axis (radius 1.9 cm at his size; the finger bones' own
  circles put it 2.9 cm off, on the fingers), the hand's middle and wrist with it. `gear/tripo.js` `tripoSegHand` turns
  it round the grip until its forearm side lies along this rig's forearm, makes the fist's middle the grip's anchor
  less `TRIPO_SEG_HAND.up` 3.5 cm along the arm (standing, the forearm's cuff ended 2.4 cm short of its wrist), and draws
  it in the free hand's material so the two gloves match. The forearms and the bracers are still `gcd.glb`'s.
- The right arm, from the same model (`?tripoArm=0` `gcd.glb`'s; with `?tripoFix=1`). The owner: "the right hand itself is
  fixed now but everything above it it still broken. im confused, isn't this character based on gcdsegmentApose.glb?
  lets restore the right arm to this model". It is not: the Tripo look is still cut from `gcd.glb` (an A-pose test of the
  segmented model, `?tripoModel=a`, lives uncommitted in another worktree). `tripo_hand.py` now also cuts the model's
  arm segments (`tripo_part_1`'s bracer, `tripo_part_12`'s sleeve, `tripo_part_23`'s strap at the shoulder: the segments
  all on the right arm and lying along it) onto the rig's `upperR` / `foreR` as `tripo_hero.py` cuts `gcd.glb`: each face
  to its bone, turned from the model's bone onto the rig's, widened as `gcd.glb`'s arms (1.3 / 1.45), the faces across
  the elbow copied onto both sides. The forearm ends at the grip's centre (the sword joint), so the hand's rest turn in
  the forearm is the model's own (`TRIPO_ARM_WRIST`, which replaces `gcd.glb`'s run-clip `TRIPO_WRIST` in `tripoClip.js`
  for the elbow and the rest hand). The model's forearm is 0.36 m to the rig's 0.27; its stretch is held to 0.85 as the
  body's, so the cut forearm ends 3.8 cm past the rig's and the hand is anchored there (`TRIPO_ARM_OVER`). At rest the
  blade now lies 16° out to his right and 6° down (the pose asks ~19° down: the wrist bends at most `REST_BEND`).
- The coat and the sleeves off the hands (`?tripoTuck=0`, `TRIPO_TUCK`): the clipping was the model's coat, which flares
  to 0.40 m either side at the hips (the arms hang at 0.26): standing, it hung outside the forearm and over the fist.
  In the rest shape (before the skinning, `bendCloth`) the cloth beside the arms is drawn back behind the forearm's
  line, its depth squeezed so its layers keep their order, its weights taken from where it was. The sleeves' two ragged
  tails, rigid on the upper arm and ~35 cm past the elbow, are cut 5 cm past it. (A red herring on the way: hiding the
  hero's meshes one group at a time left a gauntlet hanging under the fist: the LEFT hand, seen through the hidden
  body; the animator re-shows the free hand every frame.)
- The guard seen from his left (`?guardBlade=a`, `refStance.js` `GUARD_BLADE`, every look; default as before): the owner,
  "guard stance from facing left side doesnt show swords flat side still". Measured (|flat normal · view|): the guard
  holds the blade across his face to his left (82° round, 32° up) with the flat to the foe, so from behind it shows
  0.9 - 0.97 of the flat (costume 11 and Tripo alike) and from his left the blade points at the camera, end-on
  (0.01 - 0.13). Turning the blade on its own line cannot help (tried: the flat's normal is squared to the blade and
  nothing changes). `a` holds it more upright and less to his left (40° round, 55° up), its flat halfway between behind
  him and his left: his left 0.74, behind 0.69, behind-left 0.99, behind-right edge-on. Waiting on the owner's pick.
- `scripts/moves/moves.js`: hero moves `runFwd` (the stick up the screen, his back to the camera, then the stop) and `walkFwd`.

**Measuring notes:** the hero is drawn sheared, so a world quaternion read after the frame is off by ~15°: measure
inside `TripoGrip.step` or in root space. The cloak's springs alone barely move its segments in a run (a few degrees);
the visible lift is the bends' air, the wave and the halves' trail together, and with all of them at zero the hem still
lifts ~6° (the flare). Wind (`life`) makes runs differ: `life=off` and a fresh page per setting.

**Files:** `src/entities/player/gear/tripo.js`, `src/entities/player/tripoHand.js` (generated: the hand and the right arm), `scripts/blender/tripo_hand.py`, `scripts/blender/build-tripo-hand.mjs`, `src/entities/player/gear/ref11.js`, `src/entities/player/tripoClip.js`, `src/entities/player/refStance.js`, `scripts/moves/moves.js`,
`docs/tripo-hero-tweaks.md`, `HANDOVER.md`, `tests/integration/integ.mjs`, `docs/adr/guard-sink.md`.
**Tested by:** `integ`, `duel` (the guard's blade still meets a duelist's blow; the headless hero builds the default guard), (the hero suites build the Wanderer: unchanged); filmed with `sheet.mjs` (`runFwd`, `idle`,
`--base . --base-query`) at the game camera and four sides.

**Next / open:** the owner's go on the new run and hand; then whether `tripoFix` becomes the default of
`?heroLook=tripo`, or the Tripo hero the default look.
