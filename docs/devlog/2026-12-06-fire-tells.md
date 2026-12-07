## 2026-12-06 — The wyrm's fire from its mouth: smoke warning, spat spells, a spark per wave; the arm attacks audited (dragon/fire-tells, ADR-fire-tells)

**What changed.** The owner, playing the GLB wyrm: some fire "randomly spawning out of nowhere", the phoenix needing
its spark before the dive, fire not "coming directly from the dragons mouth", and "a clear ascii smoke puffing out
of the dragons nose and mouth and then a white spark when it comes per wave" before every fire attack. Asked first,
they picked: spells spat from the mouth; the wave's spark on the fire itself, 0.35 s out; red kept for dodge-only.
- `fireWarn.js` (new): the smoke warning (`FIRE_WARN`, run by the brain each frame in `ai.js postRig`), the spit
  (`FIRE_SPIT`, `spitTime`, `spitAt`) and the switches `?fireWarn=0`, `?fireSpit=0`, `?waveSpark=0`, `?fireJaws=0`.
- `fx.js`: `fireSmoke` (grey smoke kind from both nostrils and the jaws, a hash stream so the seeded headless
  random is untouched), `spitBolt`, `fireFrom`; `launchFireball(..., flank)` gives a volley's flank shells their own
  white glint (drawn only, no `combat:flash`).
- `incantation.js`: a ground circle waits for the bolt and starts where it lands (its clock held). `brood.js` /
  `phoenix.js`: a phoenix rides the bolt's arc out of the jaws during its emerge, then bursts out as before; a red
  dive flashes on its body (`?phoenixSpark=0` at the hero's feet). `hazards.js`: each meteor blazes red on itself.
- `bulletAttacks.js`, `fireAttacks.js` (meteor bolts), `meleeFx.js` (the snap), `skyFx.js` (pillar, throat): from
  `fx.fireFrom` (the GLB's jaws). `attacks.js`: FIRE_SNAP is `fire: true` (its windup smokes).
- The arm audit: the 16 moves that use the forelegs filmed one by one (`sheet.mjs --actor cinderwood`, `.moves/arm/`)
  on one review page with the fire's before / after; `decide.mjs` items take `play` links. Measured on them: every
  move opens with a ~30 cm one-frame head jump in its `turn` (the snap to face him), and the flurries throw a fore
  paw 60 - 75 cm in one frame (rendingFlurry 3.40 s, frenzy 0.98 s, stormFlurry 4.13 s).

- The owner's marks on the audit: the swipe, snap swipe, claw combo, rending flurry, frenzy, storm / cinder flurry,
  wing rend, tail lash and sky hammer: "the left hand angle and bent angle looks unnatural" ("right arm also" on four);
  then "both arms follow their anatomy correctly".
  - First try, turned down ("no got worse"): an IK fix in `glbModel.js` footIK (`?wyrmArms=b`: the elbow held open at
    75 degrees or more, the lifted paw straightened along its forearm). Removed. The owner's direction: "these dragon arm
    types can only do up and down stomp attacks or a swipe. study the skeleton rig and how the legs look".
  - The study: the GLB foreleg is a cat's or a lizard's (bind pose: the elbow below, behind and outside the shoulder,
    ~110 degrees; the forearm down and forward to a long flat paw, claws forward; the hind leg digitigrade). The model's
    wrist sits exactly on the drake's (footIK's target), so what was wrong was the drake's paths: the rake cocked at
    y 3.3 model units (the arm straight up), the overhead raised to y 5.0 (over the head), the scythe wound to
    (3.6, 2.7, 0.2) (out, up and behind the shoulder), and the reach's aim (ADR-304) could drag a rake 1.6 sideways
    past the far shoulder.
  - Second try, turned down ("still look bad"): `?wyrmPaws=b`, the paw paths lifted in front of the shoulder at about
    its height (rake (1.6, 1.35, 3.3), overhead (1.2, 1.6, 3.3), scythe wound to the side), the body as before. Removed.
  - Then every kind of paw blow filmed alone, cut to the blow (`.moves/pawtypes/`, one page). The owner's marks:
    natural the leap stomp, the quake stomp, the pounce; OK the rear-up ("the leg peak angle" too high); bad the claw
    swipe, the claws left and right, the white overhead, the jab; the scythe and the uppercut "can't tell" from that
    camera. Measured (the wrist against the chest in the body's frame): the natural ones keep the paw 1.1 - 2.2 m under
    the chest and 1.3 m or more out on its own side, and get their height from the body (chest up to 9 m in a jump,
    pitched 27 - 47 degrees nose-up); the bad ones lift the paw 2 - 3.4 m over the chest, across the midline, with the
    body still (9 degrees).
  - `?wyrmPaws=c` (ADR-wyrm-paws, `tuningMotion.js WYRM_PAWS`, `pawTells.js pawsOn`, `attacks.js` `pawSwipeWindup`,
    `chestPt`, `pawAimX`, OVERHEAD): the swipe sits back nose-up (pitch -0.32), rolls off the striking side and coils;
    the paw is held in the chest's frame under it (measured 1.1 m under at the top), then the body drops and twists into
    the rake ahead of the paw, which lands in front of its own shoulder (the aim held to its side, `inner` 0.7). The white
    overhead sits back further (pitch -0.42, under the rear-up's), the body drops (0.26) into the slam over a low top.
    Found on the way (a headless gait trace, `.moves/steprobe.mjs`): every rake today turns the root 0.6 rad at ~140
    deg/s, the standing forepaw's spot swings round at ~35 m/s and the gait scrambles that paw 5 - 6 m in a 0.13 s step
    (up to 1.2 m in a frame; the sky hammer's worst frame 2 m). Under `c` the weight stays on the standing leg (roll 0.18
    held), that paw is set back under the chest in the windup, and the rake turns 0.15 rad and lunges 0.25: one 0.18 s
    step at most (worst frame: swipe 102 -> 49 cm, claw combo 120 -> 46, sky hammer 198 -> 84). Still open, today too:
    the raking paw jumps 25 - 40 cm on the frame it plants (the rig clamps it into reach, `pawPlant`).
    Timings, cues, damage and the hit spheres (on the drawn paw) unchanged. Off by default until the owner picks.
    `sheet.mjs --angles armsL,armsR`: close on the forelegs.
  - `c` turned down (2026-12-07): "it still looks really stiff and unnatural ... do whatever you need to do on the
    rigging or model as a test". Filmed side-on with the bones drawn: `c`'s windup eased the paw to one spot by 40 % of
    it and held it still ~0.4 s, the elbow cocked out, up and behind (a wing), the strike eased in and out evenly, and
    the GLB paw (one bone, 741 vertices) rode its forearm as a block. `?wyrmPaws=d` (ADR-wyrm-claws): every claw blow
    is a timeline of keys (`tuningMotion.js WYRM_CLAW`, played by the new `clawKeys.js` on monotone splines): the claws'
    point, the claws' direction (curled back lifting, snapped forward striking) and the elbow's side, keyed in the
    chest's frame, with the body's pitch, roll, twist and crouch on their own keys a little ahead of the paw. The rake
    coils (chest turned to the paw), uncoils into the sweep, crosses the front at full speed and follows through; the
    root turns 0.15 and lunges 0.3 on a bell. `anim.js`: `pose.pawAim` hands the GLB's footIK the claws' direction and
    the elbow's pole (`glbModel.js`), `pose.pawSoft` / `pawLanded` let a planted paw's wrist ease into the stance (the
    65 cm plant snap gone). The aim is taken once, on the swept path as drawn (hit spheres on the paw). In a string the
    rake's recovery runs under the next windup, which sits the body back (the shoulders up 1.5 m before the lunge
    bite): the paw falls 0.14 s onto its stance spot pulled each frame into the shoulder's reach (a fixed spot jumped
    3 - 6 m on the plant frame), and the body eases into that windup at the soft rate (at 20 the chest bounced 0.44 m in
    a frame). The white overhead (`WYRM_CLAW.smash`) keyed the same way: cocked in front under the chest (3.8 m of
    paw travel against 9.3 today), straight down on his spot, planted on the impact.
    Filmed (`sheet.mjs --base . --base-query wyrmPaws=0`, `.moves/clawsd/`) and read by two blind watchers
    (`move-watcher`): today's swipe "a held windup from about 0.32 to 0.95 s", the chest's turn jumping to its peak in
    one frame; the first keyed swipe "the limb pulls and the body follows" (the paw's speed peak 1.02 s, the chest's
    and hips' 1.09: the rig smooths the body ~0.05 s behind its keys). So the body's keys play 0.1 s ahead (`lead`) and
    the root's turn and lunge lean early (12k(1-k)², `swipeActive`): the pelvis peaks at 0.97, the chest at 1.00, the
    turn and the paw at 1.03. Also from the films: a wide first strike key made the paw rush out and stall (46 -> 15
    cm a frame) before the sweep, and the claws flipping over in 0.075 s dragged the wrist back: the first key nearer
    the cock and the claws turning earlier. Found, not changed: the bite's windup in the claw combo has a one-frame
    head jump at 2.40 s today too (0.21 m; 0.32 keyed).
    Measured headless (`.moves/jolt.mjs`, the worst foreleg joint's frame-to-frame jolt, cm/frame², today -> `d`):
    swipe 100 -> 62, snap swipe 73 -> 52, claw combo 123 -> 110, frenzy 133 -> 108, sky hammer 235 -> 59, cinder
    flurry 146 -> 129, wing rend 140 -> 82, tail lash 166 -> 90, furnace maw 151 -> 110; the rending and storm
    flurries' worst frame (~150 - 170, their blue scythe and lunge bite, untouched) about the same. The swipe's worst
    is its elbow on the strike's first frame since the root's turn leans early (39 before; the bell's slope at k = 0,
    a smoother bell is the next thing to try). The chest moves more by design (the body leads): its worst jolt
    12 -> 19 on the swipe, 24 -> 54 on the sky hammer's impact.
  - `d` turned down (2026-12-07): "the claw hand area is bending down unnaturally. the bending of the arm pieces needs to
    be only [at] the joints" (the owner marked the shoulder, elbow and wrist on the model), "it needs to look like normal
    arm movements". Measured on the GLB's bones against its rest pose (`.moves` scratch probe `joints.js`): `d`'s swipe
    bent the wrist up to 157 degrees off the forearm's line, twisted it 88, and bent the elbow 91 sideways; the leap and
    quake stomps and the pounce keep the wrist within ~40 and the elbow's sideways bend under 34. `?wyrmPaws=e`
    (`pawTells.js clawsShaped`, `clawKeys.js`): `d`'s keys with `pawAim` off, the paw following its forearm and the
    model's own elbow: the swipe's wrist within 25 degrees of bend and 26 of twist, the elbow's sideways bend under 32.
    The drake's arm (the hit spheres, the wrist the GLB reaches for) is solved to the claws with the hand in line with
    the forearm (`pose.pawLine`, anim.js, soft near full reach): hanging straight under the wrist, the swipe's wrist
    went past the arm's reach and the arm snapped straight (42 cm in a frame on film). Jolts (today -> `e`): swipe
    100 -> 32, snap swipe 73 -> 39, claw combo 123 -> 89, frenzy 133 -> 108, sky hammer 235 -> 50, cinder flurry 146 ->
    129, wing rend 140 -> 82, tail lash 166 -> 90, furnace maw 151 -> 73. The hits at the 24 positions are today's.
  - `e` stiff (2026-12-07): "make it like look its going to swat a fly and do a sideways swipe and hit the ground
    naturally. right now it looks like its hitting the air with no impact and weight". Probed headless
    (`.moves/armprobe.mjs`: the paw in the chest's frame and the world each frame), `e`'s paw crossed the front 0.4 - 0.9 m
    up, skimmed the ground for two frames and landed 0.35 s after the strike. `?wyrmPaws=f` (`WYRM_CLAW.swat` in the
    rake's place, `clawsSwat`): cocked out wide with the elbow folded and the wrist curled (`pose.pawCurl`, the GLB's
    paw turned about its wrist's hinge while lifted, glbModel.js), swung across and slapped into the ground inside the
    strike (the plant key at 0.72 of it, its speed kept), the claws dragging on 0.1 s, the body's drop keyed onto the
    slap and the paw held there 0.3 s under the weight (`pose.pawHold`: the gait locks it). The slap (attacks.js
    `clawSlap`): dust, the step's thud, a 0.1 shake, a three-claw gash. Bugs on the way: the body fell 1.7 m before the
    paw (a 0.1 s lead and a drop keyed through the strike); the gait stepped the slapped paw home on the next frame (it
    lands a stride out); in strings the next windup sat the body back and the planted paw hung out of reach and jumped
    0.6 - 1.8 m (a keyed step home did not cure it: the home left the reach too), so in a string it slaps nearer, drags
    0.05 s, plants inside the strike and the gait steps it home at once; the aim's reach limit, taken with the cocked
    shoulder (raised past the arm's length), pulled the slap 4.5 m short and the swipe missed at seven of eight spots
    (`clampPaw`'s new `shY`: the reach with the shoulder as it will be at the slap), and applied to the whole sweep it
    made the combo's second blow miss a knocked-back hero at four: now only the slap key is pulled in (`slapW`) and the
    body lunges on after a far hero (`lungeFar`, at most 0.75 m).
  - `f` "getting better" (2026-12-07), with "get rid of the animation trail effects ... the dragon claw direction and
    angle opening up the wrong way. the paw bottom needs to be showing when it lifts its paw for both left and right
    attacks". The swat draws no claw trail (attacks.js `swipeHit`). Measured on the GLB's bones (`joints.js` pad
    metrics), the cocked pad faced out to the side and a little down on both paws, and the game's camera (58 degrees
    down, from the south) saw the paw's back. The lifted paw now rolls palm up about the forearm (glbModel.js
    `PAD_TURN`, half the forearm's roll and half the wrist's, 90 degrees at most; keyed weight `sole` ->
    `pose.pawSole`): pad up 0.76 (was -0.33), to the camera 0.43 (was -0.76), claws to the hero 0.62 (was 0.30); the
    wrist twists 43 degrees, the elbow 45. Bugs on the way: aimed at the hero the pad turned DOWN toward him (still its
    back to the camera); aimed up the shorter way round flipped palm down to palm up in 0.1 s as the forearm rose, so
    it turns one way only (continuous: a target just the other way eases the turn back to 0). `?wyrmPad=0` the paw
    before.
  - Palm up: "no its doing it the opposite way" (both paws). The roll goes the other way round now, the pad toward the
    hero (0.70 at the cock, from -0.15), the wrist 43 degrees, the elbow 47; palm up behind `?wyrmPad=up`. This way
    the aim swung 38 degrees and back in three frames as the paw swept past the hero (a pop): eased (`PAD_TURN.rate`)
    and keyed out sooner in the strike, at most 5 degrees a frame.
- The furnace maw's note: "the fire wall spell needs to spawn naturally from the dragons mouth. right now it randomly
  together to the left at the same time": the fire snap's burning ground was laid from under the neck to 7 m out at
  45 m/s with the grass lit at three points at once. `FIRE_GROUND` (`?fireGround=0` before): from under the jaws, a
  13 m/s front along the gout, the grass catching as the front reaches it (hazards strip `ignite`).

**Files:** src/entities/dragon/{fireWarn,clawKeys,fx,ai,attacks,incantation,brood,phoenix,hazards,bulletAttacks,fireAttacks,
meleeFx,skyFx,pawTells,tuningMotion,glbModel}.js, src/entities/dragon/rig/anim.js, src/dev/labLooks.js, scripts/moves/{decide.mjs,sheet.mjs,page.js}, tests/integration/integ.mjs (phoenix: the height check skips the spit).
**Tested by:** integ phoenix, brood, broodbusy, spells, firesource; integ timing (the fire moves' cues unchanged);
`?wyrmPaws=d`, `e` and `f`: the hits at 24 hero positions (swipe, claw combo, sky hammer) unchanged
(`.moves/hitprobe.mjs`), the jolts above and in ADR-wyrm-claws; the GLB's joint angles in the browser (scratch probe
`joints.js`; the pad's facing against the hero and the game's camera on both paws, swipe and claw combo).

**Picked:** `?wyrmPaws=f` with the pad rolled toward the hero, the default (the claw combo "Yes, keep it", then "Yes,
ship both"; `pawTells.js` `PAWS_MODE`, the Lab row). As the default, the white overhead's keyed smash landed 0.13 -
0.17 s before its cue (integ `pawtells` pawBlue=0, `timing`'s sky hammer; and through it `pressure` and `broodbusy`):
its middle strike key moved to k 0.7, the paw higher (`tuningMotion.js` `smash`); it lands 0.05 s early, all pass.
Three seeded checks still landed just over their bars with the swat; the attack rate is unchanged (~50 cues a minute),
only the melee share falls, and the lunge is not the cause (tested). The owner's call: the bars rise. integ `pressure`
P1 mean longest gap 5.5 -> 6.0 s (`tuning.js`), whiff's share 4 -> 5 % (`whiff.mjs`), and `broodbusy` plays the claws
as before (`pawTells.js` `setPawsMode`). (A trap on the way: `integ.mjs` runs only its FIRST scenario argument;
several go comma-separated.)

**Next:** the scythe and the uppercut from more
angles, the rear-up's peak lowered; the moves' own pops (the turn's head jump, the flurries'
paw throws) are the drake's motion, still open. Open:
whether flame wall 1 (springs up ~8.7 m out) and the meteors' vortex read as the wyrm's.
