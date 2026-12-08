## ADR-tripo-model-clean — gcd's model cleaned up close: the hood, the cloak's loose scraps, the boots, the wrists (2026-12-08)

- **Context:** the owner, 2026-12-08, of the decision page on the guard and heavy strike: "in the close up, the front hood looks
  like theres a ton of clipping. and the opening of the hood is way too big on the bottom part. i need you to do a good review
  of the model and fix all these issues ... i put gcdlatest.glb ... for you to use as reference on what a clean model should
  look like"; "parts of the cloak is hanging mid air on the right side during the attack"; "the feet are clipping into the
  ground"; "make the gloves wrist area also smooth instead of having the multi rectangle design". Found by dumping the posed
  hero (every mesh, the cloth's skin as drawn) to OBJ and rendering it plain in Blender from four sides, standing, in the guard,
  through the charge and the cut (a scratch tool, not kept):
  - the hood: gcd.glb's hood is open from the brow to the collar with nothing inside, and the neck plug that fills it
    (`TRIPO_CORE_UP.neck`, ADR-tripo-guard-run) is an oval 25 cm deep that stood out past the rim in front and ran down onto
    the chest: the big dark opening and the clipping at the face;
  - the cloak: a dozen loose scraps of cloth at his right hip were drawn behind the arm by `TRIPO_TUCK` but weighted from where
    they were before the tuck: in front of the hip, past every joint of costume 11's, so on the skirt hinge that follows the
    right thigh. In the charge's wide stance the thigh carried them 20 cm off the cloak's side: torn shards in the air;
  - the boots: their soles sank 3.5 - 5.6 cm under the ground standing, in the guard and the charge (the model's boot is
    deeper than the rig's ankle-to-sole);
  - the forearms: the bracers' wrist ends were the model's ridged bands.
- **Decision:** each behind a switch, on by default, `=0` as before:
  - `?hood=0` (`gear/tripo.js` `HOOD_LOOK`, `tripoHoodParts.js`): the hood and face mask of gcdlatest.glb (its `head.cloth`
    cut by `scripts/blender/build-tripo-hero.mjs --no-sword --out`), on the head joint without TRIPO_HOOD's lift and tip; the
    neck plug kept only behind the mask (`TRIPO_HOOD_PLUG`: 0.7 x its size, 4 cm back, its dome 6 cm lower), so the nape's
    sightline under the rim stays closed;
  - `?tuckWeights=0` (`TUCK_WEIGHTS`): the tucked cloth weighted where it is drawn (the cloak's side sheet);
  - `?bootSole=0` (`BOOT_SOLE`, `soleOnGround`, `shaftOffSole`): the boot lifted onto the sole line and its sole bent up onto an
    ellipsoid the size of the boot; the shin's pieces kept above the sole;
  - `?wrapSmooth=0` (`WRAP_SMOOTH`, `smoothPart`): the forearms' metal (the bracers to the wrist) flattened and smoothed as the
    gloves are (ADR-tripo-glove-smooth).
- **Turned down on the way:** blending the cloth's weights by distance across the loose pieces (every point the mean of all
  within 6 - 14 cm): the scraps' neighbours were the same skirt, so it changed nothing; and the skirt hinges not following the
  thigh at all: the scraps still floated.
- **Consequences:** the boots stand on the ground standing, in the guard and the charge (0 to -1.1 cm). The hood adds ~2,300
  vertices to the hero.
- **Round 2's answers (the owner, 2026-12-08):** kept the hood, the cloak's tucked scraps, the swing hand, the left hand out
  of the coat and the smooth wrists; of the guard's right hand: "much better but theres still a hole at the end of the wrist
  where the hand connects and doesn't look natural. this also happens during the heavy swing"; of the boots, "no": "fix the
  feet clipping into the ground issue", and of the run and the lunge, "yes fix the boots". Found (the same OBJ renders, and
  the boots' lowest point measured every frame):
  - the wrist: the sword glove rides the grip and the bracer the forearm, and the bracer's end is an open, flared, oval tube
    (rim ~5 cm round; the glove's cuff 3.5): the glove sat beside its opening and the eye saw into the empty bracer;
  - the boots: the model's own run clip (TripoClip) brings the ankle down to 2.7 cm off the floor where the game's legs keep
    it at DIM.ankle (7 cm), and in the cuts and the roll the foot tips 50 - 67° with the shin, the toe or the heel through the
    floor: the run -6.6 cm, the release -8.7, the light combo -8.2, the roll -7.5.
- **Decision, round 3:**
  - `?wristFill=0` (`gear/tripo.js` `TRIPO_WRIST_FILL`, `WristFill`): a wrist, a tube bent every frame from just inside the
    bracer's lip to just inside the glove's cuff, each end fitted to its rim's own shape and leaving along its own line, in
    the glove's plate (a rig skin, after the grip's turn; kept out of the joint's merged mesh);
  - `?soleFloor=0` (`tripoClip.js` `TRIPO_SOLE_FLOOR`, `TripoFeet`, last of the pose): an ankle under DIM.ankle is lifted to
    it, the leg re-solved; then a boot still under the floor turns about its ankle until its lowest point (from the boot's
    hull, 96 directions) is on it. The flat sole's outline alone missed the toe's tip on the push-off (-6.6 cm left).
  - Measured after: every move's boots within 1.5 cm of the floor (stand, guard, charge, release, run, combo, roll), the
    glove's cuff 0.8 - 1.8 cm from the wrist; the run's planted foot slides as before (3.3 cm a frame on the diagonal).
