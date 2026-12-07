## ADR-hauler-fine — The Hauler's robot in finer letters (2026-12-06)

**Context.** The Hauler's robot form is the owner's Tripo model cut into letter parts (ADR-hauler-tripo). The owner,
2026-12-06: the close-up "looks really good but on camera angle its very fuzzy", the textured looks were "too dark and
doesn't fit the games artstyle", and the truck and the other forms "look very detailed and clear and thats the feel i
want on the boss itself too". Measured at the interchange's game camera (high and far, to frame him at 1.8x): the
truck's flat panels are 6-10 creature letters across (6x9 px at 1080p) and print as even blocks inside their outline;
the robot's limbs are 3-4 letters across, so nearly every letter on them is an edge letter. The letters, sets, ramp and
colours are the same on both.

Tried first and turned down by the owner ("not really seeing much of a difference"): `?haulerPrint=a` (no stroke
glyphs inside the body, the cut's facets shaded smooth), `b` (that and a side key light); not shown, measured as no
change at the game camera: the cut's facets grown into flat panels sharing one normal. At 3-4 letters across a limb,
how each letter is shaded matters less than how many letters there are.

**Decision.** The robot prints on a second creature grid two fonts down the zoom ladder (the owner's pick of one or two
sizes smaller, 2026-12-06): the same letters from the smaller fonts the game already has (`wyrmArtLadder`: 6x9 -> 5x8
-> 4x6 at 1080p, the phone's 4x6 the smallest). `pipeline.setFineArt(steps)`; a rigid set's root with
`userData.artFine` (the Hauler while its Tripo body is shown) gets its own screen box `uFineBox`, inside which the wyrm
branch counts cells on `uFine.yz` and `artLetters` reads `tFineArt` (ARCHITECTURE.md, the contract). `TRIPO_FINE`
(hauler/tripo.js) defaults to 2; `?haulerFine=0` the letters before, `1` one size smaller.

**Amended the same day: every form.** The owner, once the robot shipped (PR #321): "make sure all the existing forms
and any new future forms also have the same prints in letters as the boss so its consistent". The whole Hauler is one
rigid set, so its root is marked `artFine` at build, whatever the body and whatever the form: the robot, the truck, the
jet, the tank, the heli, the bike, the missile, the car, the folds between them and any form added to the set later.
The switch moved to `HAULER_FINE` (hauler/tuning.js); `?haulerFine` is unchanged.

**Consequences.** This bends the house style's one letter size (STYLE.md item 1, a [hard] rule the owner reopened for
the Hauler only). Every form of his prints finer (the amendment above); his effects that are not in his set (the swap's
sparks, the fire field, the dust) and the rest of the level keep the frame's letters.
The close-up barely changes (he already has many letters there). At the smallest font (a phone, or a far zoom step) there
is no finer font, so he prints as before. A creature that dissolves letter by letter must not be marked `artFine` (its
material counts the main grid's cells). The extra shader work is one box test per creature pixel and a second atlas
texture bound; no new geometry.
