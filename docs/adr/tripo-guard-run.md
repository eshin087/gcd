## ADR-tripo-guard-run — The Tripo hero's guard, charge and run sword; his waist and knees sealed, his left hand his glove (2026-12-07)

- **Context:** the owner, 2026-12-07, of the game's hero (the Tripo segmented look, ADR-tripo-default): "when guarding,
  the cloak, leg, and arm angle and character bent pose looks very off and awkward ... the foot placement looks unnatural
  too. same while heavy charging. while running, the sword movement, animation, and angle looks off and bad". Measured
  headless on the real rig with the browser's switches (and filmed):
  - **The guard:** the chest bowed 24° forward (`refGuard` spX 0.42, set for the old 26 cm crouch) over a crouch of only
    9 cm since ADR-guard-sink, so he folds at the waist and the cloak, hung from the chest, swings out behind him; the
    Tripo arm solver (`tripoClip.js` `_elbow`) winged the sword elbow out level with the hands; the feet those of the
    stand (`?guardFeet=a`), both toes out; the hands up 29 cm in two frames (a 0.08 s cross-fade), the elbow jolting
    10-13 cm/frame².
  - **The charge:** hips 23 cm down on a 91 cm stance with BOTH toes turned out (30° / 23°) and the knees over them (a
    straddle from the front); hips and chest coiled ~52° away and the updraft lifting the cloak out to his right; the
    arm solver pulling the sword elbow from 25 cm out at his side to the middle of his chest (the forearm under the
    hilt, Session 26's "unnatural angle" back); and the 0.3 s gather before it a 21 cm squat (knees ~87°) on the stand's
    feet, the heavy thrust's windup drop made for a wide stance the planted feet have not stepped into.
  - **The run:** the model's own run clip (`?tripoAnim`) swings the sword arm freely (elbow 16-117°) and the hand sits
    on the model's all-but-fixed wrist (`REST_BEND` 0.15), so every stride the blade swings from 70° down (the tip at
    the ground) to 62° up (the tip 1.86 m, over his head), up to 30 cm a frame.
  - Round 1 went to the owner as options on a decision page. Their answers: guard **b**, run sword **a**, neither
    charge ("i still don't like the leg placement, angles, overall shape, and the way the arms and sword are being held.
    something about the cape gets twisted too. look at costume 11 on how it did the charge there for one of the
    options"), and two faults: "when guarding the upper leg torso area of gcd model starts clipping and looks like
    [holes] ... this happens during the heavy charge pose as well", and "the right hand is having the bug where its
    replacing the hand with another close fist" (the fault ADR-tripo-model-fist fixed for open-handed models).
  - **The holes,** found on a bright backdrop: the model's coat has no points at his sides between 0.92 and 1.10 m
    (rest), so with the hands up at the grip (the guard, the charge, two-handed cuts) the background shows straight
    through his waist (standing, the arms hang over the gap); and the trousers were drawn from the outside only, so a
    bent knee or hip, where the rigid pieces part, was see-through. Re-weighting the cloth to the body did not close
    the side gap: it is missing cloth, not a bad weight.
  - **The second fist:** in every two-handed hold the game hides the free hand and shows its stock fist on the grip
    (`hands.js` `buildFreeHand`), a small bare fist of another make pressed against the segmented model's gloved right
    fist (their middles 9-10 cm apart). The left forearm does reach it (its end 4 cm from the fist's middle): the hand
    on it is simply not his.
- **Decision:**
  - `?tripoGuard=b` is the Tripo look's guard (`=0` the guard before; `a` kept): the chest 12° (spX 0.12 + 0.06 k), the
    head level, the sword elbow hanging (pole down, the arm solver kept 0.2 of the way), the hands up over 0.14 s, and
    the feet settle into a fighting base (the right foot back 0.17 m and turned out 40°, the left at the foe). It bends
    ADR-308's `?guardFeet=a` (feet stay where he stands) on the Tripo look only.
  - `?tripoRunSword=a` is the Tripo look's run (`=0` the run before): the clip's sword arm swings 0.35 as far about its
    own mean, the blade turned 0.75 of the way to a carry forward and down beside the right leg (14° out, 26° down), the
    wrist free to 0.8 rad to hold it: the blade sways 34° (was 132°), the tip 0.12-0.67 m up, at most 8.6 cm a frame.
  - The charge's round-1 options are gone; two new ones, off until picked (`tripoPose.js` `TRIPO_CHARGE`; every field
    `anim.js` `chargePose` reads is optional, the rest today's): `c` costume 11's charge (its feet, sink, hands and
    blade; the same 52° turn carried by the hips, 19° wrung between hips and chest, not 31°, because this cloak is
    skinned from the hips to the chest and the wring twisted it; no updraft; the arm solver off), and `d` a high guard
    (the front foot at the foe, the rear turned out 46° with its knee over its toes, 11 cm down, the weight back, upright,
    the trunk turned ~45° as one, both hands beside the right cheek with the elbows down, the blade up beside his head
    tipping out and back as it charges).
  - `?tripoSeal` (on with the Tripo fixes; `=0` as before): a core inside the coat (`TRIPO_CORE`: an elliptic tube from
    the trousers' top to the chest, 1.5-3 cm inside the coat, bent with the body in the cloth's own skin, in the coat's
    ink and fold tone), and the trousers drawn inside too, in the lining, as the cloth already was.
  - `?tripoOffFist` (on wherever the sword hand is a glove, the owner's word 2026-12-07 that the stock fist was the one
    they meant; `=0` the stock fist): the fist on the grip is his right
    glove mirrored into a left one (`tripoHand.js` 'sword.glove'), `TRIPO_OFF_FIST.dz` 0.098 m down the grip, turned
    round it every frame until its wrist faces the left forearm (`ModelFist`, given the mirrored glove's side; it turns
    at once when the hand closes on the grip). Measured: the left forearm's end 2.4 cm from the glove.
- **Round 3** (the owner's second page: charges `c` and `d` turned down, "i dont like the feet also changing position as
  the charge happens. the feet need to be in the final charge pose from the beginning ... i dont want the character to
  be doing any bending or twisting as the cloak looks really bad. its mainly the back and gcd facing the camera poses
  and angles that look weird"; the seal "still off": "there are so many holes and random stuff clipping and floating ...
  do an audit"):
  - **Measured, today's charge:** within 0.1 s of the press the chest wrings 69° to his right over hips at 30° and the
    knees fold to 86° (21 cm down: Piercing Gale's gather, ADR-heavy-entry); 0.4 s in, both feet step out 33 cm into the
    charge's straddle (the game's `stance` spots, a wider base than where the Tripo clip stands him, and settle.js walks
    them there). His stand is square (hips -3°, chest -1°).
  - **`?tripoCharge=e|f`**, off until picked: `chargePose` reads `feet: 'keep'` (the feet, toes and all, stay where the
    charge began: `A.entry`, as the guard's), `from` (the height it starts at) and `bow`'s third (the lean it starts
    at); the held press's gather reads `wind` (the share of its turn and lean kept), on at once with the press. Both: no
    turn, upright (spX 0.05), 5 cm down, the gather's squat at 0.25 and its twist at 0. `e` raises both hands from the
    gather's grip in front over his forehead, the blade above his head tipping back (74° → 64°); `f` holds them beside
    his right temple, the blade up beside his head and out to his right (80° → 70°). Probe: the ankles move 0 cm from the
    press to the release; hips and chest at 0°; knees 35-48° (today 86°); the release's wrist jolt 47 cm/frame² for `e`
    (its hands come down from overhead to the cleave's coil at his right), 32 for `f`, 13-35 today.
  - **The audit:** on a bright backdrop, seven poses (stand, guard, charge, release, run, a cut, the dodge) from six
    sides, a flood fill from the border counting the background enclosed by the body. The commonest hole was a slit under
    the hood, standing too (the hood rides 3.5 cm over a collar that reaches 1.25-1.30 m behind the neck, and nothing was
    inside); then the backs of the shoulders through the chest, the crotch, and every bent limb joint (rigid pieces part
    there). The seal now also carries the core up into the chest and down to 0.84 m (`TRIPO_CORE_UP`), fills the hood's
    lower inside with a plug (a neck-wide one changed nothing: the sightline passed behind it), lines the hood, and puts a
    ball inside each hip, knee, ankle, shoulder and elbow and a tube down each shin (`TRIPO_JOINT_FILL`, radius 0.85 of
    the thinner piece near the joint), each in its piece's cloth. Holes, the seven poses from 36 sides each: 1124 (883k px) with no seal → 563 (333k px); the six largest left are all
    between an arm and the body or hood, or between the legs in the release's lunge. What is left is
    open by design: between an arm and the body, the hands at his head in the guard, between the legs under the split
    coat, the cloak's tatters, the fingers. The owner gets a turntable of every pose, before / after, to audit by eye.
- **Round 4** (the owner, of the build without this PR: "why do we keep having the fist bug? in neutral the hand looks
  all bugged and the guard heavy has double fist. i thought this was fixed"):
  - **The glove on the grip on every Tripo model** (`OFF_FIST`): it was gated on gcd.glb's segmented sword hand or an
    open-handed model's (`TRIPO_MODEL_FIST`); a model whose own sword hand is a fist kept the stock fist on the grip.
  - **Measured, the standing idle** (a close camera on each hand from eight sides, a green backdrop, the hands also
    alone; 30 s of idle sampled): the sword hand's glove keeps within 0-3° of its forearm's line, its curl 1.94 cm round
    a grip of 1.7 cm (snug), its wrist inside the bracer: nothing to fix. The free hand was gcd.glb's own left hand
    (`handL.metal`): a torn glove of 316 triangles of flat plates, with 7 loose shards (10 triangles, ~6 cm each, joined
    to nothing) floating at the cuff and 6 % sliver triangles at its torn fingertips (the sword glove: 1 %); a make
    unlike the glove on the sword; and the pose's sword fingers drew the stock bare hand. Its wrist bends 16-21° and
    turns 36-37° there in the idle, but the hand stays inside the cuff (a ring of the cuff's radius by sector: 0
    vertices out), so the hand itself was the fault, not the wrist.
  - **`?tripoFreeHand`** (on; `=0` each model's own open hand): the open hand and the sword fingers are the segmented
    glove mirrored (`TRIPO_FREE_GLOVE`), laid on the left wrist as the right glove lies on the right forearm at rest
    (`TRIPO_WRIST` with the grip's turn undone, then mirrored: the right glove spans x -8.2..4.7 cm in its forearm, the
    left -4.7..8.2), its own wrist (`TRIPO_HAND_WRIST`) on the forearm's line 1.5 cm under the wrist joint. In the
    idle: 2 of 105 vertices round the cuff stand out of it by at most 1.5 cm; 15.2 cm of hand shows below the cuff
    (the sword hand: 15.7). A loose fist, curled as round a grip; built from the hand table, so every model gets it.
  - **Left for the owner:** in a two-handed hold both gloves sit at the hilt's lower end: the left one's grip span
    (z -15.7..-3.4 cm) overlaps the sword hand's (-5.9..6.4) by 2.5 cm and runs 5.5 cm past the pommel (-10.2), while
    11.3 cm of grip shows bare above the sword hand. The anim reaches the left wrist `DIM.offGrip` (8 cm) under the
    sword joint, and where the sword hand sits on the grip sets the blade's reach, so moving either is a change of the
    hand's place on the grip or of the sword: asked, not built. The dark blocks by his hip in the close shots behind
    the left hand are the coat's torn strip ends (they go with the coat hidden), not the hand.
- **Round 5** (the owner on round 4: standing "its better but make it a closed fist"; the guard "Still a double fist";
  the charge "the right hand clips and it looks like theres 2 left hands holding the sword"; "fix the bugginess of
  the charge attack first"). Measured frame by frame in the charge and the guard (the gloves in sword space against
  the grip and each other, the forearm's end against its glove, the fist's shown frames):
  - **The sword glove is a C.** Round the grip, 4 to 1 cm below the hand's centre, it has a 135° gap with no cloth
    (the curl's open side, centred 338° in sword space). The front and hands cameras of the charge look straight into it:
    the grip shows through the palm ("the right hand clips"). **`?tripoGloveShut`** (on): the glove's ring of vertices
    within 3.5-6 cm of the grip is spun shut round it, each by its angle from the spine (`TRIPO_GLOVE_SHUT`): gap
    135° → 0°. On both gloves on the grip, and on a model's own glove fist.
  - **The forearm was the second hand.** The left arm's IK aimed its END onto the grip's axis, so gcd.glb's left cuff sat
    on the grip beside the glove: a second fist-shaped lump ("2 left hands", "Still a double fist"); the two gloves also
    overlapped 2 cm. And the charge's gather is past the arm's reach for 4 frames (arm 55-56 cm straight, 6-8 cm short):
    the fist blinked off and the open hand showed. **`?tripoGripPair`** (on): the left glove sits 2.5 cm lower
    (`TRIPO_GRIP_PAIR.down`; the bands now right -4.8..5.7 cm, left -17.1..-6.6, apart by 1.8 cm), the IK aims where
    that glove's wrist is when it holds the grip turned to face the elbow (`offHand.gripReach`, an exact solve, so the
    sword's roll after the IK changes nothing), the glove turns to its forearm, follows the IK's shortfall up to 10 cm
    (`gripMiss`) and keeps its fist to 9-10 cm (`snap`). The charge: no blink, the forearm's end on the glove's wrist
    within 0-0.5 cm in the hold (1.7 cm at most early). Left: the release's first 3 frames, where the sword rolls a full
    turn round the grip in 0.2 s and the forearm parts from its glove by 5-11 cm.
  - **The free hand closed.** `?tripoFreeFist` (on): the free glove spun shut (as above) and its hollow pressed in
    (`TRIPO_FREE_FIST`: within 5 cm of its axis, nothing nearer than 2.4 cm stays open).
  - **Not moved: the sword hand.** It sets the blade's reach, so it waits on the owner (the round-4 question: move both
    hands up the grip). With the gloves apart the left one mostly holds the pommel.
- **Round 6: the copies left out** (the owner, 2026-12-07: "theres still a lot of clipping, holes, and random floating
  pieces around the model. why is the model so messy? did something cause this?"; "the mess of the model is apparent
  everywhere regardless of the pose"). Two causes, measured:
  - **gcd.glb itself is tattered.** An AI mesh of 9,599 faces in about 1,300 loose pieces: 538 islands after the cut's
    merge, 435 of them under 20 triangles, and 218 m of open edges (costume 11: 222, 17 and 154 m). Its coat's hem is
    cut into teeth that hang over the trousers, and the art pass outlines each one.
  - **Our own cut multiplied the loose bits.** The fixed cut draws a face near a bend on both joints, the copy 6 mm
    inside (`COPY_TO`), and the faces along the skirt panels' seams and the hip line on both sides (`BAND`): 884 copied
    triangles (564 at a limb's bend, 115 held on the hips or chest, 205 along the seams). In rest space the cut is 448
    loose pieces, 385 under 20 triangles (the raw cut: 126 and 65). Hidden at rest, each copy pokes through as a loose
    shard with its own ink line wherever a joint or the bending coat moves it off its original: the guard's hips and
    knees, the charge, the cuts. Since round 3 the joints are filled (`TRIPO_JOINT_FILL`), which is what the copies were for.
  - **`?tripoClean`** (on, `all`; `=0` every copy drawn; a comma list of `bend,hold,seam` leaves out those kinds): the
    cutter writes each triangle's kind of copy (`c`, two bits a triangle in `tripoParts.js`; the geometry is unchanged)
    and `tripoPart` drops them from the index. Posed and welded in world space at 1 mm: 359 loose pieces, 277 small,
    become 124 and 44 (40 of them within 5 mm of the body; the rest is a strap that hangs from the belt), the same in the
    guard and the charge. Seen in six poses from six sides (an isolated flat render, the small pieces in magenta): the
    shards' area 377k → 90k px; the holes seen through him 213 → 211. The idle's larger hole area (+7k px from his left)
    is the open space between his thigh and the hanging coat tail, there with the copies too: the copies only filled it
    with shards, which closed it to the counter.
  - **Found, not changed:** the bracers (the metal forearms) are open tubes, and seen down the forearm in the guard their
    elbow end shows as a ring (with or without the copies); the coat's torn teeth and the texture's tone lines (`aPart`)
    are the model's design. Each would be its own look option for the owner.
- **Round 7: the cape's stripe and the guard's hand** (the owner, 2026-12-07: "the cape still looks like 2 separate parts
  and the right hand looks all messed up on the guard"; asked for close stills and 360° turntables, in the game's look
  and in the flat hole-finding render).
  - **The stripe down the cape was the letters' seam, not the cloth.** The cutter lays each part's letters (aGUV x) round
    its joint's axis, `atan2(x, z) x 0.14 m`: from -0.44 to +0.44, the two ends meeting straight behind the joint. A
    triangle across that line had corners at +0.42 and -0.42, so the whole grid was squeezed into it (5 - 9 times as dense
    as on its neighbours, measured by ray on the cape's back) and printed as one solid black stripe: down the middle of the
    cloak's back from under the shoulder cape to the hem (what read as "2 separate parts"), and on the hood's crown and the
    back of each limb. Ruled out first: the shadow map (lights' shadows off: the same), the texture's tone (`aPart`
    clamped: the same), flipped normals (82 of 4,095 cloak triangles, none there). **`?tripoSeam`** (on; `=0` the stripe):
    `gear/tripo.js` `seamless()` carries such a triangle's minus-side corners on by a full turn (2 pi r; an indexed part's
    vertices copied), on every part of the cut, both gloves, the left hand's metal and the joint fills. The flat render
    does not draw letters, so it shows no change; the game's own does. Left alone: the core and neck lofts inside the coat
    (34 triangles, unseen), and the bosses' Tripo cuts, which share the cutter's seam (a follow-up).
  - **The guard's right hand: the glove on backwards round the grip.** The guard (`block`) holds the cutting grip, and its
    pose brings the forearm in along the grip from the pommel's side, on the far side from the glove's wrist. Measured
    held for 2 s (`.moves/audit7.js`: the glove's open wrist found as its largest open loop, against the forearm's line):
    the right glove's wrist faced **91°** away from its forearm (standing 6 - 8°, the run 21°), so the forearm went into
    the glove's fingers and its open wrist gaped on the other side, the inside of the glove showing (in the flat render
    orange; over a 72-step turntable of the hands, 1.60M px of the glove's inside seen). **`?tripoGuardHand`** (on; `=0`
    today's): in the guard the sword turns a half turn round its own line in the hand (`tripoClip.js` TripoGrip,
    `GUARD_ROLL_T` 0.12 s in and out): the glove's wrist onto the forearm, **32°** off its line, the fingers round the grip;
    the blade keeps its line (20° up, across him), the hand stays on the forearm's end, the left glove as before (87 - 90°).
    The glove's inside seen over the same turntable: 0.94M px. Tried first and dropped: the guard's hand held as at rest
    (`_restHand`): the wrist 23° off, but the sword moved out of the left hand's reach, the left hand hung open beside the
    grip and the blade fell to 6°.
  - **Found, not changed:** the left glove's wrist is 87 - 90° off its forearm in the guard too (the round-5 pairing keeps it
    on the grip); the bracers' elbow ends are open rings (magenta in the flat render); the coat's inside shows orange from
    the sides where it hangs open.
- **Round 8: the clipping on his legs** (the owner, 2026-12-07, on the round-7 audit: "still some random floating pieces
  on the right of the leg and something floating a bit far from the chracter. i'm still seeing a lot of clipping, is that
  fixable?"). Rendered by layer (the trousers blue, their inside cyan; the coat grey, its inside orange), the clipping had
  two causes:
  - **The trousers have holes where the coat's teeth were fused on.** gcd.glb's trousers are open in a zigzag down each
    thigh and shin, where the AI model joined the coat's torn teeth to them; the cut gave each tooth to the coat, so the
    trouser's inside showed through every gap, and the art pass outlined each one: what read as pieces of cloth clipping
    through his legs, standing and moving. **`?tripoSleeve`** (on; `=0` before): a lining inside each thigh and shin
    (`TRIPO_SLEEVE`, `legGrid` / `sleeveGeometry` in `gear/tripo.js`): rays cast out from the leg's axis (28 round, 16
    along) find the trouser's own surface, gaps filled round the ring, and a tube is laid 8 mm inside it in the
    trousers' material, rigid with the leg. The trousers' inside seen (cyan), idle and charge from three sides:
    74.9k → 10.6k px.
  - **The coat sinks into the legs when they bend.** The coat bends on costume 11's cloth joints and the legs are rigid,
    so as a thigh swings (the roll, the cut, the charge) the coat stays behind and the thigh passes through it; a tooth
    whose middle sinks leaves its tip hanging beside the leg as if loose ("floating pieces on the right of the leg").
    **`?tripoPush`** (on; `=0` before): each frame after the coat is skinned, every place of it is kept from coming
    nearer a thigh's or shin's trouser surface (the same rays, a table of 24 rings) than it sat at rest, and never nearer
    than 12 mm unless it was at rest; pushed straight out from the leg's axis, twice round where the thighs meet. Places
    of the coat sunk into a leg that were not at rest: idle 2 → 0, guard 4 → 0, charge 6 → 0, run 7 → 1 (0.2 cm), cut
    8 → 0 (it was 9 cm deep), roll 119 → 5 (9 cm → 2.5 cm). Standing looks as before. Cost: +0.12 ms a frame on this PC
    (the coat's skin 0.64 ms), each place done once (12,285 corners, 3,194 places) and only those within a leg's reach.
  - **The cloak torn in two in the lunge** (the owner, the same day, on a still of the heavy's release from his right:
    "the cloak here looks all messed up and looks like its 2 separate pieces and about to fall apart"). Each point of the
    cloth takes the nearest joints of its kind (the cape's, the skirt's, the sheet's), so where two kinds meet the weights
    jumped from one row of triangles to the next, and two corners at one place, from parts with different homes, could
    disagree. In the release the cape's joints swing back while the skirt's follow the legs: that row tore open, thin
    bands across the shoulder blades and one over the front thigh, stretched up to 45 times their length (a 50 cm edge
    from 1 cm), printed as streaks: two pieces held by threads. **`?tripoBlend`** (on; `=0` before; `=<n>` n passes, to
    tune): at build time every place takes the mean of its corners' weights, then eases 32 times halfway to its
    neighbours' (`TRIPO_BLEND`, `blendWeights`), the four largest kept. 0.3 s into the release: triangles over 3x their
    length 225 → 12, those stretched more than 3 cm 375 → 31, the stretch summed 36 m → 1.6 m, the worst edge +48 cm →
    +10 cm; standing 50 → 1. 8 passes gave 103, 16 gave 55, 32 gave 12. Nothing per frame; 47 ms once as he is built.
    The roll's sinking with the push on is 21 places with it (5 without): the eased cloth reaches both legs at once.
  - **"Something floating a bit far from the character"**: the wisp (`presence.js`), the owner's pick; not changed.
  - **Left, and why:** the coat's torn teeth that lie on the trousers are the model's design: they no longer clip, but
    they still print as teeth. A model with the cloth made apart from the body would end it; this one cannot be cut
    cleaner without redrawing it.
- **Round 9: the cloak's top, and the owner's sword** (the owner, 2026-12-07: "during the guard or heavy charge pose,
  the upper part of the cloak bends a bit and makes the cloak look a bit weird and makes it kinda look like 2 pieces
  subtly. lets replace the current sword with the new sword model from 1 - gcd testing (sword) that i chose").
  - **The cloak's top.** Painted by stretch (`.moves/r8/stretch.js`), the guard and the charge tear one band across his
    shoulder blades: costume 11's shoulder cape follows 0.8 of each arm's swing (ref11.js `CAPE_ARMS.k`, so a raised arm
    lifts the cape over it), the model's cloak over his shoulders hangs on those joints, and its back on the cloak's
    sheets: with both arms up the shoulders rise off the back. **`?tripoCapeArm`** (on, 0.4; `=0` before, `=<k>` to
    tune): the cape's joints follow 0.4 of that, 0.32 of the arm's swing (`TRIPO_CAPE_ARM`, `gear/tripo.js`; costume
    11's own cloak keeps its 0.8). Triangles stretched over 2x: guard 79 → 6, charge 84 → 27; the stretch summed over 3 cm
    tears: guard 0.31 → 0.07 m, charge 1.49 → 0.2 m. From the front and sides no arm comes through the cloak.
  - **The sword.** The knight sword (PR 331, ADR-knight-sword, size b) is the Tripo look's weapon (`TRIPO_LOADOUT`);
    its size is on whenever the page draws it (`?sword=knight`, or the Tripo look with no other `?sword=`), and
    `?sword=today` gives back the crystal blade. Its grip, 5,333 of its 9,153 triangles in fine wrapped ridges, is
    thinned to 1,065 by Blender's Decimate in `knight_sword.py` (the blade, the guard and the crystal untouched; the
    hands cover it). `npm run perf` on Ashfall: 199k → 216k triangles before the grip was thinned (about 8k fewer after),
    the GPU frame 1.04 → 1.01 ms (noise on this PC), script 5.5 → 5.7 ms.
- **Round 10: the sword arm out of his chest in the heavy charge** (the owner, 2026-12-07: "during the heavy charge up,
  the right arm like disappears and clips"; the third round-9 edit dropped).
  - **Found** by a flat render (the right arm red, the rest of him grey, `.moves/r10/arm.js`): in the held charge the
    coat hid 2/3 of the right arm (83 % from behind, 64 % from his right). The arm solver (`TripoGrip._elbow`) puts the
    elbow where the fist's grip asks for it (TRIPO_WRIST); the charge's blade flat turned the fist so the forearm came
    back from it across his chest, the elbow 9 cm past its middle. Over the charge-up the elbow swept from out at his
    right side into the chest. The solver off (the pose's own elbow, `?tripoCharge=` style) left the glove 137° off its
    forearm; pushing the coat out of the upper arm did nothing (the arm is inside the chest, not the coat in the arm).
  - **`?tripoChargeArm`** (on; `=0` today's; `=x,y,z` another flat to tune): on the Tripo rig the charge holds the
    blade's flat at (-0.9, -0.3, 0.25) (`TRIPO_CHARGE_FLAT`, `tripoPose.js`), turned to from today's round the blade over
    the charge's first quarter second, the shorter way (`turnFlat`, `CHARGE_FLAT_T`, `anim.js`). The fist then asks for
    the elbow out at his side (27 cm right of the chest's middle, 24 cm ahead). As the wind-up's grip comes forward the
    fist still asked for an elbow through his chest's middle (4 cm from it) and back out, a bob; so in the charge the
    solver's elbow pole leans out to his right (`CHARGE_ELBOW_OUT` 1, `tripoClip.js`): the elbow keeps 24 cm or more out,
    its worst jolt 4.3 cm/frame² (without the lean 8.8; 2 keeps 28 cm, 5.4). The arm hidden from behind over the
    charge-up 21-27 %, 46 % at worst (today 71-74 %, 92 %), from his right 2-4 % (today 41-48 %); held, 19-25 % and 0-1 %
    (today 88 % and 50-59 %). The blade's own roll peaks at 17° a frame in the lift (today 8°). Set at once, the flat's
    cross-fade from the stand's (all but opposite) passed through nothing and the steel flicked over, 23° a frame; turned
    over 0.05-0.5 s the elbow still crossed his chest for 0.2 s; the longer way round over 0.3 s rolled the blade 40° a
    frame; turned from the wind-up's own flat, 71°. The release is as today's (the cut's own elbow kick, 35 cm/frame², is
    in both). In the held charge the glove's angle to its forearm and the blade's rise vary from one press to the next in
    both (glove today 12-47°, new 32-48°; rise today 51-66°, new 51-74°): the solver's twist keeps what it found, so it
    depends on the stance he pressed from.
- **Consequences:** guard b and run sword a change the game's hero; every other look reads none of it. The headless
  suites wear the Wanderer and have no `location`, so they never see a switch. The seal adds 260 triangles to the
  cloak's skin (skinned on the CPU with it) and draws the trousers twice (outside and lining), as the cloth already is. The charge waits on
  the owner's pick between `e`, `f` and today's; the picked one becomes the default in `tripoPose.js`, its line in
  `HANDOVER.md`.
