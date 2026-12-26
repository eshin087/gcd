# The Tripo hero: every tweak, model 1 to PR 318 (2026-12-05 .. 2026-12-06)

Every change made to fit a Tripo AI model to gcd, in the order it was made, with its switch, its numbers and why. The
decisions are in `docs/adr/tripo-hero.md` (ADR-tripo-hero) and `docs/adr/heavy-entry.md`; the owner's picks in
`HANDOVER.md`. Written before the next model (an A pose, segmented, the Tripo sword as its own model) is tried AS IS,
with none of this on, to see what it gives untouched: this page is what to turn back on, one item at a time, after.

How to read a row: **switch** (the URL parameter; "always" = no switch), **default** on `?heroLook=tripo`, what it does,
and the owner's words or the measured cause. "Tripo only" rows touch nothing else; "every look" rows changed the game.

## Models tried

| # | Model | Fate |
|---|---|---|
| 1 | unrigged, 5 M triangles, cut by hand-measured bones; its coat on the animator's coat springs | SCRAPPED 2026-12-05 before a pick ("scrap all this"): the springs were stiff (an 81 cm cloak on two stiff segments can't fold clear, its hem sank under the floor in lunges) |
| 2 | `gcd.glb`, Tripo autorig (Mixamo bones), 9.5 k faces, 2048 px texture | the cut pipeline below was built on it; SCRAPPED later that day ("ill give you a new one") |
| 3 | a new `gcd.glb` with Tripo's walk and run clips, the sword in hand | the model of PR 318: shown raw first (`build-tripo-hero.mjs --raw`), then with the fixes |

## 1. The cut (`scripts/blender/tripo_hero.py`, run by `scripts/blender/build-tripo-hero.mjs`)

Always (the pipeline itself, raw or fixed):
- Faces go to the hero's joints by their dominant skin weight; the torso and head stay in model space (Mixamo's Spine2
  sits ~18 cm above the rig's chest).
- The model's sword is cut away (islands on RightHand reaching > 0.2 m, small pieces on the blade line past the fist);
  the game draws its own blade on the `sword` joint. The grip frame is measured from the cut-away sword.
- Scaled to the hero's height, 1.8 m to the hood's crown.
- The material of each face comes from the texture's colour (cloth, pants, metal, belt, gem); the texture's TONE becomes
  the ink-line field (`aPart`): the art pass draws a crease on its 0.5 contour and the fold shade darkens its 0.5-0.95
  band. (A texture with lighting baked in turns its painted shadows into fold shading: ask Tripo for no lighting.)
- The clips (section 6) are turned onto the rig's joints (`TRIPO_CLIPS`).

Only in the fixed cut (`tripoParts.js`; `--raw` writes `tripoPartsRaw.js` without them; picked by `?tripoFix=0` for the raw cut, the fixed one by default since ADR-tripo-default):

| What | Numbers | Why |
|---|---|---|
| Widening per part, blended by weight (`WIDE`) | upper arm 1.3, forearm 1.45, thigh 1.42 across / 1.1 deep, shin trousers 1.4 at the knee to 1.6 at the cuff (bloused over the boot), shin depth 1.2, boots 1.2, torso 1.3 / 1.15, head 1.15 / 1.08 tall, hand 1.1, foot 1.12 | "he's so much skinnier"; "too lean ... liked the old model's pants baggy look and overall thickness". Measured against costume 11: thigh 0.255 m, trousers 0.27 below the knee, forearm 0.17, chest 0.33 |
| Overlap copies across bends (`COPY_TO`, `COPY_W` 0.25, `INSET` 6 mm) | a face whose weights give the next bone ≥ 0.25 is drawn on it too, 6 mm inside | rigid cuts of a skinned mesh open seams at the bends. Left out in the game since round 6 (`?tripoClean`): 884 copied triangles became the loose shards that poke out in a bend; the joints have been filled since round 3 (`TRIPO_JOINT_FILL`). |
| Skirt panels | three panels (right, left, back) hinged at the hips (`SKIRT_Y` = hip − 4 cm), following the thighs (gear/tripo.js `SKIRTS`: front halves take all of their thigh's forward swing and half its back swing; the back panel all of the furthest-back thigh's, 0.6 of a forward one) | the cloak was one board on the pelvis: holes between the legs in the cuts, a plank in the roll |

## 2. The look (`src/entities/player/gear/tripo.js`) — Tripo only, all on with the fixes (default; `?tripoFix=0` turns the fixes off)

| Switch | Default | What | Why |
|---|---|---|---|
| always | on | the cloth drawn inside too, in `lining` (back faces) | the coat material is front-side only: the thin cloak's inside showed as holes |
| `?tripoCape=0` | on | `borrowCloth`: costume 11's own cloak and skirt joints built on the skeleton, each cloth triangle hung on the nearest one of its region (back = long cloak to the hem, shoulders = shoulder cape, front below the hips = skirts); only the outer sheets (`underY` 1.15), their chain joints (no torn tips), wider sheet overlap (`sheetSeam` 0.06) | "the cloak at the bottom is stuck ... get the same animation from the original"; then "the cape looks like its cut in 2 ... in the middle" (the back had hung on costume 11's two under-sections and ten torn tips, which swing apart) |
| `?tripoBend=0` | on | the cloak as ONE CPU-skinned mesh on the root: each vertex weighted to its 3 nearest cloth joints (1 / (d² + 0.04²)), fading onto chest / spine / pelvis by height where none is near (`BEND_W`) | "theres still like a hole in the cape ... the new tripo 3d model is 1 full cape": the model is ~1,300 loose pieces held together only by skinning; rigid pieces part. Cost ~0.6 ms of script a frame, 11.4 k vertices |
| always | on | the hood lifted 3.5 cm, 1 cm back, tipped back 0.16 rad (`TRIPO_HOOD`) | "neck is hunched too much": the model's low dome hood (the skeleton's lean measured the same as costume 11's) |
| `?tripoStature=0` | on | the belt raised 4.5 cm (`TRIPO_BELT_UP`); the boots in costume 11's silver plate (`spike`, its tint) | "boots same white"; "belt a little more up" |
| `?tripoTrim=0` | on | the belt's pouch at the right hip left out (44 triangles beyond 0.25 m, `TRIPO_BELT_SIDE`); the gloves in the boots' silver | "the belt or something is distracting and off during the run": the pouch was rigid while the bending cape moved round it |
| `?tripoInk=raw` | dim | the cloth and leather ink lines dimmed to costume 11's tone (`TRIPO_PARTS_INK`) | the cut model is full of edges (rags, torn hem, facets) and printed near-white up close |
| `?tripoPants=0` | on | the trousers drawn in the cloak's cloth (`coat`) | "pants are too black ... have his pants be similar to the cloak grayish color and also texture" |
| `?tripoCrease=0` | on | the cloak's fold shade 0.3, was 0.72 (`TRIPO_COAT_SUB`) | the same note: the black seen from behind was the cloak's painted middle crease printed as a black band |
| always | on | presence `sway` + `wisp`, as costume 11 | the same presence as the costume it replaces |
| `?tripoHem=0` | on | the cloth below 0.6 m (rest, root space) drawn up to 0.66 of its length (`TRIPO_HEM`): standing, the cloak ends ~28 cm off the grass, was ~3 cm, the torn hem's shape kept | "make the coat a little shorter so the character's feet isn't completely hidden from the back view" |
| `?tripoRun=0` | on | in a run the cloak's upper half trails 0.15 x, the lower 0.12 x as far as costume 11's, the hem lifts (`runFlap`) 0.15 x, the run's air on the bends and the lift 0.3 x, and the sheets sway sideways 1.25 x (`wob`: the hem waves with the stride; `?tripoWave=0` without) (`TRIPO_RUN`; `?tripoRun=a` the second cut, `TRIPO_RUN_A`); straight run at 4.6 m/s (`life=off`), the back hem's lift above its standing drape: ~40° (costume 11's springs) → ~28° (first cut) → ~9° (second) → ~2-5°, its side sway ±12 → ±26 cm | "the bottom half of the cloak floats too high during a run"; then twice "lower still", the second time "and more natural realistic like cloak waving movement" |

## 3. The motion — Tripo only

| Switch | Default | What | Why |
|---|---|---|---|
| `?tripoAnim=0` | on (the owner's pick 2026-12-06, over the game's walk and run on film) | the model's own walk and run in `loco` (`tripoClip.js`): walk under 2.2 m/s, run over 3.6, paced by his speed; the skirts and cape rerun after the clip so they follow its legs (anim.js `_outfitFollows`) | "try the model's own Tripo preset clips ... the game's own animation the default and the fallback" |
| `?tripoBack=0` | on | the clip fades by velocity · facing (none below 0.25 of his speed along his facing): backing off or sidestepping plays the game's walk | walking back played the Tripo run forward |
| always | on | in the fight stance the clip drives the legs only; the sword's weight settles at 15 locked | "the stance clip: sword too slow" |
| `?tripoStop=0` | on | the game's gait and the clip share one phase (`GAIT_C`: the clips hold two gait cycles a loop); at the stick's release the foot planner takes the feet where the clip drew them; the walk / run mix frozen at the last running frame | "legs skip" at the stop (the hand-over jumped 13 cm) |
| `?gripRoll=0` | on | the sword fist turned a quarter round the grip (`GRIP_ROLL` −90°), turned back outside the cuts and the fight stance; the hand centred on the grip (it was 5 cm off) | "thumbs facing forward" but the blade's flat showed; "the right hand is floating on its own". The cause is game-wide (heroGeo gripFist: thumb on the flat), fixed for this look only |
| `?tripoElbow=0` | on | after the pose the elbow is placed from the hand (`TRIPO_WRIST`, the run clip's mean hand-in-forearm; capped at the lower of shoulder and hand + 3 cm; up to 14 rad/s) and the forearm turns round its own line (≤ 1.6 rad) | "hand detached, elbow wrong": the game's arm hinges the forearm with no twist; the round code sleeve hid it, the detailed model showed it |
| `?tripoHand=seg\|fist\|0` | `seg` (the owner, with pictures of the segmented model's gloves: "the right hand should look like this") | `seg`: the segmented model's own right hand (`tripoHand.js`, `scripts/blender/tripo_hand.py`), the grip through the middle of its curl, turned round the grip to this rig's forearm, the fist's middle the grip's anchor less 3.5 cm along the arm (`TRIPO_SEG_HAND`), in the free hand's material. `gcd.glb`'s own glove was cut from round its fused sword and came out in shards. `fist` (`?tripoFist=0` reads as `0`): the sword hand is costume 11's hand round the grip (`ref11.js` `gripHand`: four fingers, the knuckles, the back of the hand, the palm, the thumb) in the glove's silver plate, laid along this rig's forearm (`TRIPO_WRIST` with the grip's turn); the model's glove on the grip is left out; the grip's anchor kept, so the arm meets the hand where it did (`gear/tripo.js` `TRIPO_FIST`) | of the very close photos: the model's glove "seems to be like clipping out and not showing its full hand" |
| `?tripoArm=0` | on (the owner: "lets restore the right arm to this model") | the right arm's sleeve, bracer and shoulder strap from `gcdsegmentApose.glb` (`tripoHand.js` `TRIPO_ARM_PARTS`, cut by `tripo_hand.py` as `tripo_hero.py` cuts `gcd.glb`'s, widened 1.3 / 1.45), the forearm ending at the grip's centre; the hand's rest turn in the forearm the model's (`TRIPO_ARM_WRIST` replaces `TRIPO_WRIST`), the hand 3.8 cm past the rig's forearm end (`TRIPO_ARM_OVER`: the model's forearm is 0.36 m to the rig's 0.27, its stretch held to 0.85) | "the right hand itself is fixed now but everything above it it still broken" |
| `?tripoTuck=0` | on | the coat's cloth beside the arms (past 0.17 m out, 0.68 - 1.22 m up, rest) drawn back behind the forearm's line, its layers' order kept, its weights from where it was (`TRIPO_TUCK`); the sleeves' two ragged tails cut 0.33 m below the shoulder. The model's coat flared to 0.40 m at the hips and the arms hang at 0.26: it hung over the forearm and the fist | "i see a lot of the cloak clipping through the hands" |
| `?tripoRest=0` | on | outside the cuts the sword hand is set by the forearm at the model's own wrist (`TRIPO_WRIST`): the forearm straightened 0.3 rad at the elbow (`REST_DROP`, never under 0.2 rad of bend), turned round its line so the blade lies nearest the pose's, the wrist bending at most 0.15 rad toward it (`REST_BEND`) (`tripoClip.js` `_restHand`); fades out into a cut with the grip's roll. Standing: the wrist bend 76° → ~9°, the hand on the forearm's end, the blade 19° down and 53° off the forearm, the hilt's end 14 cm clear of the forearm (9 cm with `?tripoRest=a`, the first try: bend 0.4, no drop), the flat to the game camera 0.35 → ~0.7 | "the right hand ... floating, clipping, detached"; "the sword should look like costume 11 where the the sword side is full visible"; of the first try "i'm not seeing the bottom tip of the sword. it looks like the sword is the hand" |
| `?armEnd=0` | on | combo A hit 2 (the backhand) ends with the arm out to the right at shoulder height, the blade in line | the sword reference's second cut; the fist had been pulled in, the point behind him |
| `?armChamber=0` | on | the rising slash's coil hangs the arm down his side (no `rp` key: one keyed pole turns the automatic elbow off for the whole clip) | "the transition from 2nd to 3rd swing ... looks off"; now only with `?hit3=0` |
| `?armStraight=0` | on | hit 2's end fully straight (elbow 141° → 167°) and held until hit 3 (`open: [1.6, 1.9]` lifts the soft reach; `home: 0.8`) | "the hand ... and arm are not fully straight on the way back" |
| `?hit3=0` | on | combo A hit 3 is the flip cut (`flipCut`): the blade turned up with the arm still out, the elbow bends, the cut from over the right shoulder down to the left hip | "gcd quickly flips his right hand to have his fist up with the sword and goes back to a natural right arm bent to swing to the left" |
| `?tripoGuard=a\|b` | `b` (ADR-tripo-guard-run, the owner's pick 2026-12-07; `0` before) | the guard: the chest 12° not 24° over the shallow crouch, the sword elbow hanging (the arm solver kept 0.2), the hands up over 0.14 s; `b` also the feet into a fighting base (bends `?guardFeet=a`) (`tripoPose.js`) | "when guarding, the cloak, leg, and arm angle and character bent pose looks very off and awkward ... the foot placement looks unnatural too" |
| `?tripoCharge=e\|f` | off (awaiting the owner's pick; round 1's `a` / `b` and round 2's `c` / `d` turned down) | `e` planted, overhead: the feet stay where he stood (nothing steps), no turn, upright, 5 cm down; from the gather's grip in front both hands rise over his forehead, the blade above his head tipping back; `f` the same body, the hands beside his right temple, the blade up beside his head and out to his right. Both: the windup's squat and twist gone (`gather` 0.25, `wind` 0). `c` (costume 11's charge) and `d` (a high guard) kept behind the switch | "i dont like the feet also changing position as the charge happens ... i dont want the character to be doing any bending or twisting as the cloak looks really bad" |
| `?tripoRunSword=a` | `a` (the owner's pick 2026-12-07; `0` before) | the run clip's sword arm swings 0.35 as far, the blade held 0.75 of the way to a carry forward and down beside the leg, the wrist free to 0.8 rad: it sways 34° (was 132°, 70° down to 62° up) | "while running, the sword movement, animation, and angle looks off and bad" |
| `?tripoSeal=0` | on (ADR-tripo-guard-run) | a core inside the coat at his waist (the coat has no cloth at his sides 0.92-1.10 m) and the trousers drawn inside too; round 3 (a close audit, seven poses x 36 sides): the core carried up into the chest and down to the crotch, a plug filling the hood's lower inside (the commonest hole: a slit of background under the hood), the hood lined, and a ball inside every limb joint (hip, knee, ankle, shoulder, elbow) plus a tube down the shin: background holes 1124 → 563 (883k → 333k px; what is left is open by design: between arm and body, the fingers, the cloak's tatters) | "when guarding the upper leg torso area of gcd model starts clipping and looks like [holes]"; "so many holes and random stuff clipping and floating" |
| ~~`?tripoOffFist=0`~~ (removed, ADR-tripo-no-stock-hands: the stock fist is no longer built) | always on (the owner confirmed 2026-12-07) | the fist on the grip in two-handed holds is his right glove mirrored, turned to the left forearm, not the game's stock fist; on every Tripo model | "the right hand is having the bug where its replacing the hand with another close fist"; "the guard heavy has double fist" |
| ~~`?tripoFreeHand=0`~~ (removed, ADR-tripo-no-stock-hands) | always on (2026-12-07) | the free (left) hand, open and in the sword fingers, is the same glove mirrored, laid on the left wrist as the right glove lies on the right forearm, its wrist 1.5 cm under the wrist joint (15.2 cm shows below the cuff; the sword hand 15.7); on every Tripo model. Before: gcd.glb's own left hand, a torn glove (316 triangles of flat plates, 7 loose shards at the cuff, 6 % sliver triangles at the torn fingertips) and the stock bare hand for the sword fingers | "in neutral the hand looks all bugged" |
| `?tripoGloveShut=0` | on (round 5, 2026-12-07) | the glove on the grip is spun shut round it: the right glove had a 135° gap with no cloth 4 to 1 cm under the hand (the curl's open side), and the charge's cameras looked through it; both grip gloves (`TRIPO_GLOVE_SHUT`) | "the right hand clips" |
| `?tripoGripPair=0` | on (round 5) | two-handed, the left glove 2.5 cm lower (the gloves apart by 1.8 cm, were overlapping 2 cm), the arm's end aimed at that glove's wrist instead of the grip's axis (gcd.glb's cuff on the grip read as a second fist), the glove turned to its forearm and following what the arm cannot reach (up to 10 cm), its fist kept to 9-10 cm off (the charge's gather blinked it off for 4 frames) | "it looks like theres 2 left hands holding the sword"; "Still a double fist" |
| `?tripoFreeFist=0` | on (round 5) | the free hand is the glove shut and its hollow pressed in (`TRIPO_FREE_FIST`): a closed fist | "its better but make it a closed fist" |
| `?tripoClean=0` | on, `all` (round 6, 2026-12-07) | the fixed cut's copies (the bend copies, the hip / shoulder holds, the skirt seams and hip line; `c` in `tripoParts.js`) left out of the index (`bend,hold,seam`: a list of kinds). Posed: loose pieces 359 → 124, small ones 277 → 44; the shards seen in six poses x six sides 377k → 90k px, the holes the same (213 → 211) | "theres still a lot of clipping, holes, and random floating pieces around the model ... did something cause this?"; "the mess of the model is apparent everywhere regardless of the pose" |
| `?tripoSeam=0` | on (round 7, 2026-12-07) | the letters' seam: a triangle across the line where the cutter's letters wrap (`atan2 x 0.14`, straight behind each joint) had them squeezed 5 - 9x, a solid black stripe down the cape's back, the hood's crown and the limbs' backs; its minus-side corners carried on by a full turn (`seamless`, gear/tripo.js) | "the cape still looks like 2 separate parts" |
| `?tripoGuardHand=0` | on (round 7, 2026-12-07) | in the guard the sword a half turn round its own line in the hand (TripoGrip, 0.12 s): the right glove's open wrist 91° → 32° off its forearm, the blade's line kept (20° up) | "the right hand looks all messed up on the guard" |
| `?tripoSleeve=0` | on (round 8, 2026-12-07) | a lining 8 mm inside each thigh and shin on the trousers' own surface (rays from the leg's axis, `legGrid`), under the zigzag holes where the AI model fused the coat's teeth onto the trousers: their inside seen 74.9k → 10.6k px | "i'm still seeing a lot of clipping" |
| `?tripoPush=0` | on (round 8) | the coat kept out of the legs each frame: no place nearer a thigh's or shin's trouser than at rest (12 mm unless it was), pushed out from the leg's axis; places sunk: roll 119 → 5, cut 8 → 0, charge 6 → 0; +0.12 ms a frame | "random floating pieces on the right of the leg" |
| `?tripoBlend=0` | on, 32 passes (round 8) | the cloth's weights eased across it at build time (each place the mean of its corners', then 32 times halfway to its neighbours'): no row tears open where the cape's joints meet the skirt's; 0.3 s into the heavy's release, triangles over 3x their length 225 → 12; `=<n>` n passes | "the cloak here looks all messed up and looks like its 2 separate pieces and about to fall apart" |
| `?tripoCapeArm=0` | on, 0.4 (round 9, 2026-12-07) | the shoulder cape's joints follow 0.4 of costume 11's lift over a raised arm (0.32 of the arm's swing, not 0.8): no band of cloth stretched across his shoulder blades in the guard and the charge (triangles over 2x: guard 79 → 6, charge 84 → 27); `=<k>` to tune | "the upper part of the cloak bends a bit ... kinda look like 2 pieces subtly" |
| `?tripoChargeArm=0` | on (round 10, 2026-12-07) | in the heavy charge the blade's flat is (-0.9, -0.3, 0.25), turned to over the first 0.25 s, so the fist asks for the elbow out at his side, not across his chest, and the elbow's pole leant out as he lifts (`CHARGE_ELBOW_OUT`): the arm hidden from behind 88 % → 19-25 % held, 71-74 % → 21-27 % over the charge-up; `=x,y,z` to tune | "during the heavy charge up, the right arm like disappears and clips" |
| `?gripOrder=0` | on (2026-12-07, ADR-tripo-grip-order) | in a two-handed hold the sword hand slides 12.3 cm down the grip to the pommel (weighted by `twoHand`, smoothstep 0 - 0.7) and the left glove takes its place on top; the blade, the joint and every hit stay where the pose keys them; the left glove may not slide down onto the right one; the right arm's visible pixels at the cleave's start 120 - 163 -> 666 - 863 | "the right hand needs to be at the bottom of the sword and the left hand on top"; "the right arm is completely missing and its 2 left hands" |
| `?gloveSmooth=0` | on (2026-12-07, ADR-tripo-glove-smooth) | the gloves' `aPart` flat 0 and their welded vertices Taubin-smoothed (6 passes): no rows of lines across the knuckles | "make the gloves texture smooth instead of the multiple bands ... it looks like fingers from far away" |
| `?gloveRoll=0` | on (2026-12-07, ADR-tripo-wrist-roll) | the sword glove (with its wrist anchor) rolls round the grip toward the elbow's side beyond 0.6 rad, 90 rad/s at most, the arm solved to the rolled wrist; the blade and every hit stay; the cuff's gap to the sleeve: guard 4.5 -> 2.5, charge-up 10.8 -> 3.9, cleave 16.9 -> 14.0, combo 16.6 -> 9.4 cm | "the right arm looks like its detaching/floating ... the right hand looks like its floating and detached" |
| `?armTwist=0` / `?cleaveElbow=0` / `?cleaveHold=0` | on (2026-12-07, ADR-cleave-hold) | the sword upper arm's meshes turned back 0.7 of its twist past 0.35 rad; the elbow pushed out at his side through the cleave (0.6 of the charge's); both hands on the grip to the cleave's end | "the right top arm shoulder already looks like its detaching ... the left hand also needs to stay holding the sword" |
| `?handsOut=0` | on (2026-12-08, ADR-cleave-hold) | in the holds the grip eased forward until its top and the swapped glove clear the chest by 6 cm (14 cm at most); the left elbow re-solved out and forward while it is inside his middle | "the left hand and arm clips into the body during the transition to charge heavy" |
| `?elbowEase=0` | on (2026-12-08, ADR-cleave-hold) | the sword elbow's swing round the shoulder-wrist line on a critically damped spring (14 /s holds, 30 cuts), its weight eased in | "the right arm and elbow animation and movement looks unnatural and buggy" |
| `?bootSole=0` | on (2026-12-08, ADR-tripo-model-clean) | the boots lifted onto the sole line, their soles bent up onto a boot-sized ellipsoid, the shin's pieces kept above the sole: standing, guard, charge 3.5 - 5.6 cm under the ground -> 0 - 1.1 | "the feet are clipping into the ground as well" |
| `?wrapSmooth=0` | on (2026-12-08, ADR-tripo-model-clean) | the forearms' metal (bracers to the wrist) flattened and smoothed as the gloves are | "make the gloves wrist area also smooth instead of having the multi rectangle design" |
| `?tuckWeights=0` | on (2026-12-08, ADR-tripo-model-clean) | the cloth TRIPO_TUCK draws behind the arms weighted where it is drawn (the cloak's side), not on the skirt hinge that follows the thigh | "parts of the cloak is hanging mid air on the right side during the attack" |
| `?wristFill=0` | on (2026-12-08, ADR-tripo-model-clean round 3) | a wrist: a tube bent each frame from just inside the sword bracer's lip to just inside the glove's cuff, each end fitted to its rim's shape, in the glove's plate; the cuff 0.8 - 1.8 cm from it in every move | "theres still a hole at the end of the wrist where the hand connects ... this also happens during the heavy swing" |
| `?soleFloor=0` | on (2026-12-08, ADR-tripo-model-clean round 3) | last of the pose: an ankle under DIM.ankle lifted to it (the leg re-solved), then a boot under the floor turned about its ankle until its lowest hull point is on it; the run -6.6, release -8.7, combo -8.2, roll -7.5 cm -> every move within 1.5 cm | "fix the feet clipping into the ground issue"; "yes fix the boots" |
| `?hood=0` | gcdlatest's hood (2026-12-08, ADR-tripo-model-clean) | the hood and face mask of gcdlatest.glb (`tripoHoodParts.js`) on the head joint, no lift or tip; the neck plug 0.7 x, 4 cm back, behind the mask | "the front hood looks like theres a ton of clipping. and the opening of the hood is way too big on the bottom part" |
| `?runSwing=c\|d\|a\|0` | `b` (the owner's pick 2026-12-08, ADR-run-swing; reopened 2026-12-26, `c` / `d` waiting for their pick: ADR-run-flow) | the sword arm as he runs: `b` the free arm's motion mirrored at 0.7, the blade pitched with the forearm; `c` steady, `d` livelier: the fist on a path of its own, the arm solved to it, the blade level within 9 / 19° (`_carryArm`; `tripoPose.js` `RUN_SWING`) | "i dont like how the sword is moving during the run" |
| `?runFlow=a` | `0` (waiting for the owner's pick, ADR-run-flow) | the run clip's loop closed, its corners rounded, the hips centred, each foot down with the hips; the running pose handed to a light, a heavy or a charge over 8 - 10 frames and taken back over 12, the hand round the outside of the hip; a heavy held out of a sprint sinks into the charge as it is held; the guard raised and let go on the move over 0.18 s (`runFlow.js`: every number and what it was) | "see if there's anything else to improve gcd's run animation ... works well in transition to all input options" |
| `?sword=today` | the knight sword (round 9) | the Tripo hero carries the owner's knight sword at size b (ADR-knight-sword; its grip thinned 5,333 → 1,065 triangles); `?sword=today` the crystal blade before | "lets replace the current sword with the new sword model ... that i chose" |

## 4. Made on this model, changed the game for every look

These are game picks now, not model fixes: an untouched test of a new model keeps them, as every other look does.

| Switch | Default | What |
|---|---|---|
| `?stance=lock`, `?hold=e` | lock, e (browser) | locked on he takes the coiled guard (hold E); at ease otherwise |
| `?moveGuard=0` | on | locked on, the arms keep the guard while the legs walk or run |
| `?heavyGrip=0` | a | the tapped heavy's hand takes the grip in front before both draw it back (ADR-heavy-entry) |
| `?chargeIn=0` | a | a held heavy gathers and rises into the charge in one motion |
| (engine) | — | a swing clip may lift the soft reach with `open: [u0, u1]` (anim.js) |

## 5. Lessons for the next model

- Ask Tripo for: an A pose, the arms clear of the body; the cloak a separate layer, one connected sheet; flat distinct
  colours per part (the cut reads materials by colour); NO baked lighting; 2 K texture is enough (one tone per face).
- Rigid per-joint pieces part at the bends wherever the code-built gear was round: expect seams at elbows, knees, the
  cloak. The bending cloak (`tripoBend`) and the overlap copies were the answers.
- Two gait cycles per clip loop; the game's phase 0 is the left foot furthest ahead. Anything that rewrites the game's
  feet happens one frame early.
- Film at the game camera AND from behind: the black crease, the pouch and the cape's split all showed from behind first.
- A model whose hands are open (an A pose, no sword: `--no-sword`) gets a fist on the grip by itself: the cutter writes
  `TRIPO_SWORD_HAND.open` and gear/tripo.js draws the segmented model's gloved fist there, turned to the forearm each
  frame (`?tripoModelFist=0` the open hand; ADR-tripo-model-fist). Without it, every two-handed hold put the game's stock
  left fist under an open right hand: "another hand attached to it".

## 6. The next test: the new model untouched

The owner, 2026-12-06: test the new model (an A pose, segmented, the Tripo sword as its own model) in game "without the
lessons learned / tweaks to see what it looks like in game in terms of visuals and animation". The plan:
- Its files go in `docs/art/tripo/` under new names (`gcd-a.glb`, `sword.glb`); PR 318's model and its tweaks stay as
  they are.
- Cut with `build-tripo-hero.mjs <gcd-a.glb> --raw` into a parts file of its own, picked by a new switch (e.g.
  `?tripoModel=a`). With it on, every Tripo-only row of sections 1-3 is OFF (no widening, copies, skirts, borrowed
  cloak, bending, hood lift, trims, ink, grey trousers, crease, grip roll, elbow, arm keys, flip cut); each can then be
  turned on by its own switch to compare. Section 4 stays (it is the game's, every look).
- The segments: read each part's name from the GLB (cloak panels, cape, hood, ...) instead of guessing cloth from colour,
  so the panels can later go on the cloth joints as they are.
- The sword: today the game cuts the model's sword away and draws its own blade on the `sword` joint (its glow, the
  trail, the hit reach read its length). The untouched test draws `sword.glb` on that joint at its own size, the game's
  hit reach and trail unchanged, so the looks can be compared first.
- If the model brings no walk or run clip, the game's own animation plays it (as every look).
