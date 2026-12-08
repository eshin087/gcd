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
- **Consequences:** the boots stand on the ground standing, in the guard and the charge (0 to -1.1 cm); in the lunge and the run
  they dip 5.7 - 6.6 cm, as deep as the game's own foot planner puts the foot (-5 to -6 cm), an engine matter left open. The
  hood adds ~2,300 vertices to the hero. The hood is a look: the owner picks it on the decision page.
