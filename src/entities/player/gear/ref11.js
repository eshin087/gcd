import * as THREE from 'three';
import { ellipsoidGeometry } from '../../../render/glyphGeometry.js';
import {
  shellGeometry, gridGeometry, bandGeometry, boxGeometry, kiteGeometry, mergeGeometries, sub, foldLines, lerp, limb, gripFist, arcPlate, orient,
  ribbonCrease, sheetOffset, place,
} from '../heroGeo.js';
import { hangSheet, panelSkirt } from './sheet.js';
import { buildHoodHair } from './shroud.js';
import { buildFreeHand } from './hands.js';
import { shapedHand, fistHand } from './handShape.js';
import { INLAY_ON, INLAY_MODE } from './inlay.js';
import { BODY as BODY0 } from '../heroDims.js';
import { smoothstep } from '../../../core/math.js';

// OUTFIT OPTION "Costume 11" (gear/looks.js `ref11`, ADR-291; the owner's "COSTUME REFERENCE / 11", 2026-11-28:
// "Make the character where this design from the reference art. Make it have the same look and vibe to test out
// separately"). The sheet: a deep hood over a face lost in shadow, a heavy cowl of cloth draped round the neck and
// over both shoulders, pinned by a square silver clasp at the left collarbone; a black wrap tunic, a dark strap
// across the chest from the right shoulder to the left hip, a silver plate belt with a green stone; loose black
// sleeves into articulated silver gauntlets; a long, full cloak to the ankles, black at the shoulders and turning
// to torn lavender rags at the hem, a thin line of pale glyphs down the middle of the back; layered skirts of the
// same torn cloth between its edges; dark trousers into silver plated boots. Over the Wanderer's sword (unchanged).
// Colours: REF11_TINT. Silver plate is `spike`, its lines and the clasp `bevel`, the strap `welt`, the green
// stone `facing`. The owner's third pass (2026-11-28, the sheet "LAYERED WANDERER / ALTERNATIVE 13": "more like
// this"): silver only on the gauntlets (and the boots, the belt and the clasp, as the sheet draws them); no strap,
// no line down the back; the skirts the tunic's own black cloth, so they do not read as a second cloak; the mantle
// over the shoulders in two tiers lying on the hood's rim; the long cloak one wide drape whose black passes through a dusk step
// (`collar`) into the lavender rags; gold hair at the sides of the shadowed face; the free hand a
// closed gauntlet fist. The sword draws in armor / trim / leather / blade / bladeTip / gem: none is tinted.
//   head   ref11.hood    the deep hood (hidesHair, shadowsFace)
//   chest  ref11.tunic   the wrap tunic and its crossing edge, the belt and its stone
//   arms   ref11.arms    loose sleeves, the silver gauntlets (both hands in silver)
//   legs   ref11.legs    trousers, the silver boots
//   waist  ref11.skirt   short fitted skirts in the trousers' charcoal
//   back   ref11.cloak   the tiered mantle, the clasp, REF11_SHEETS (the long cloak)
// Heights in comments are metres in the idle stance. Built from heroGeo.js sheets and shells, nothing sculpted.

// ---------------------------------------------------------------- head: the deep hood
/** Hood rings in head space (y above the neck-base joint, before BODY.headScale; the hair's top is at 0.264): a broad
 *  cowl at the shoulders, up round the head, the brow reaching forward over the face (5 - 6 cm before the hair), the
 *  crown low over the skull (1.7 cm over the hair) with a soft tip falling back, and the back sloping down from it to
 *  the nape as the reference's hood does; the opening a little wider than the brow above it.
 *  (The owner, of the hood pass's renders, arrowing the top-back corner: "i meant make this crown tip lower. i want
 *  the hood to look like the referenced attached image shape". The back stood at -0.165 m from the cowl to 0.26 m up,
 *  a wall with a corner on top: a tall box from the side. It now slopes in from -0.142 at 0.19 to -0.06 at 0.272.)
 *  (The hood pass, the owner: "Lower and soften the crown's peak. Make it follow the skull with a few irregular cloth
 *  folds, not a tall cone or a perfectly round dome"; "slightly widen the opening". It rose to 0.298, 3.4 cm over
 *  the hair, a tall dome from the side; the opening's half-widths 0.066 - 0.084 are now 0.07 - 0.096.) */
// The hood's face (the owner, 2026-11-29, of the hood pass's opening and inside: "Looks like a big hole instead of it
// looking like a face area now"): the opening as narrow as before that pass, no grey rim, the face in the shirt's
// cloth; the lowered crown kept. `?hoodFace=open` the hood pass's wider opening, grey rim and charcoal inside.
const REF11_HOOD_OPEN = (() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('hoodFace') === 'open';
  } catch {
    return false;
  }
})();
/** The opening's half-widths per ring before the hood pass (0.066 - 0.084, read at the lowered rings' heights). */
const REF11_HOOD_GAP_OLD = [0.075, 0.066, 0.08, 0.084, 0.072, 0.049, 0.027, 0.012, 0.001];

// gcd's head and hood (the owner, 2026-11-29: "i also feel like gcd's head size seems much bigger in scaling/proportion
// and kinda feels like a bobble head. analyze and make it a bit smaller and ensure the proportions look good"). The hood
// stood 0.32 m across at the skull (rx 0.15 - 0.16 x the head's 1.08) round a hair cap 0.23 m across, against shoulders
// 0.52 m: half his shoulders wide, a hooded figure reads as a head and a half. REF11_HEAD: `k` the head joint's scale
// for this outfit (BODY.headScale 1.08 for the others), `hood` the hood's rings' girth over the skull (the cowl on the
// shoulders keeps its width, `from` its height index where the slimming starts, all of it from `full`). `?headK=`,
// `?hoodK=` to compare (1.08 / 1 the head and hood before).
const urlNum = (key, lo, hi) => {
  try {
    const q = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get(key)) : NaN;
    return q >= lo && q <= hi ? q : null;
  } catch {
    return null;
  }
};
// THE ROBE'S TONE, THE TROUSERS' LINES, THE CLOAK'S LIFE, THE WORN HEM (the owner, 2026-11-29: "lets try a darker tone
// while keeping the detail and dark blue as a test of the robe color. get rid of the white line looking things in the
// pants ... the top and middle part of the cape is always flat and doesn't move like the bottom of the cape ... i also
// want the bottom of the cloak gray shading not all be ligned up perfectly ... a cool tattered experienced looking cloak
// that has been through many battles but still looks majestic"). `urlPick(key, ids, def, headless)`: the URL's value,
// else the game's default `def`; the headless suites (no `location`) get `headless` (today's build, so no seeded fight
// or budget moves).
const urlPick = (key, ids, def, headless = '0') => {
  try {
    if (typeof location === 'undefined') return headless;
    const q = new URLSearchParams(location.search).get(key);
    return q != null && ids.includes(q) ? q : def;
  } catch {
    return headless;
  }
};
//   `?robe=0|mid|soft|dark|blue|navy`  the cloth's colour (the cloak, the trousers, the skirts, the tunic, the dusk step, the
//                             lining): dark a step darker with its folds' lit ridges kept as bright (the detail), blue a
//                             dark blue, navy a darker blue; blue and navy wear a cool steel-grey hem. '0' today's black.
//                             (the owner, 2026-11-30: "i like black but its too black and hides all the detail from the
//                             original color. do something in between": mid a third of the way back toward the grey the
//                             cloth had before it was darkened (REF11_DARK 0.62 -> 0.72), soft halfway (0.8), both with
//                             the folds' lit ridges a little brighter)
//                             (the owner, 2026-11-30: "i liked the navy robe darkness and detail of the character, so
//                             just copy that but make it color black": ink, navy's fills at the same brightness with
//                             the blue taken out (a hair of cool left), its lit ridges as bright, its hem a neutral grey)
export const REF11_ROBE_IDS = ['0', 'mid', 'soft', 'dark', 'blue', 'navy', 'ink'];
export const REF11_ROBE = urlPick('robe', REF11_ROBE_IDS, 'ink');
//   `?pantLines=0|edge|1`     the white inlays down the trousers, the silver dashes on the front panels and the
//                             silver-grey edge down the panels' opening: 1 all as before; edge the edge alone; 0 none
//                             ("get rid of the white line looking things in the pants")
export const REF11_PANT_LINES_MODE = urlPick('pantLines', ['0', 'edge', '1'], '0', '1');
export const REF11_PANT_LINES = REF11_PANT_LINES_MODE === '1';
//   `?capeBend=0|a|b`         each half of the cloak bends in its middle instead of turning as one plate: the upper
//                             half's lower part takes a share of the lower half's swing (the hinge spread into a curve)
//                             and a slow swell runs down the cloth standing, a bounce on each footfall running (anim.js
//                             _capeBend); a subtle, b more. '0' the two plates as before.
//   `?hemRag=0|a|b`           the worn grey's top edge torn unevenly: long and short tongues, a different line on each
//                             sheet (a), deeper with streaks of grey worn up into the black (b). '0' the even torn line.
//   `?belt=0|a|b`             the belt lower, round his waist (the owner, 2026-11-30: "make the belt a bit lower. right
//                             now its way too high"): a 6 cm, b 9 cm lower (it was at 1.16 m, the skirts' top under it;
//                             the skirts hang from under it with it, as long to their hems; the tunic reaches down to it)
export const REF11_BELT_IDS = { 0: 0, a: 0.06, b: 0.09 };
const REF11_BELT0 = REF11_BELT_IDS[urlPick('belt', ['0', 'a', 'b'], '0')];
//   `?swordHand=0|a|b`        the sword hand as a hand round the grip (the owner, 2026-11-30: "the right hand holding the
//                             sword ... is like the hand is a stump with the sword just pasted onto it"): the silver
//                             bracer (the forearm ends AT the grip's centre) ran on into a ball of finger rings the
//                             bracer's own width. a and b: a hand laid out in the forearm's measured frame (gripHand):
//                             the bracer 6 cm shorter, a narrow dark cloth wrist, then the back of the hand, a knuckle
//                             row off its corner in the brightest silver, four finger rolls round the grip short enough
//                             that the leather shows to the guard and below the little finger, the thumb round the
//                             front. a: the fist in the bracer's silver; b: a dark cloth glove under a silver plate on
//                             the back of the hand and the knuckles, the gem's resting glow a third as strong
export const REF11_SWORD_HAND = urlPick('swordHand', ['0', 'a', 'b'], '0');
//   `?gloves=0|a|b|c|d`       both hands in one glove (the owner, 2026-11-30: "Give both hands the same glove design: ...
//                             a compact brushed-silver knuckle plate, and a short dark cuff that separates the glove from
//                             the forearm guard. End the silver at the wrist ... Match the placement and proportions on
//                             both hands, fitting one to the sword grip and the other to the free fist"; then, of a:
//                             "the hands need to be silver. right now the black hands look like theres no hands. give
//                             me variations of the silver gloves. i think i had an issue because the gloves were too
//                             long and going up to the elbow"): one knuckle plate the same on both hands (REF11_GLOVES),
//                             the sword hand round the grip (gripHand), the free fist (fist2), the free hand on the grip
//                             (gripFist). a the charcoal glove with a steel plate under the full silver bracer (turned
//                             down); the silver gloves, the plate in the brightest silver: b the forearm wrapped in the
//                             sleeve's dark cloth, no metal above the wrist; c a short silver gauntlet cuff (`gaunt` m)
//                             over the wrist, the rest of the forearm wrapped dark; d the bracer cut to its lower part
//                             (`trim` m off its top) and a dark cuff between it and the hand. Takes over from
//                             `?swordHand=` / `?glove=`. '0' the hands as before.
export const REF11_GLOVES_ID = urlPick('gloves', ['0', 'a', 'b', 'c', 'd'], 'c');
/** The gloves (`?gloves=`): `hand` the glove's material, `plateMat` the knuckle plate's, `bracer` how the forearm is
 *  dressed ('full' today's silver bracer, 'cloth' wrapped dark, 'short' wrapped dark over a `gaunt` m silver cuff,
 *  'half' the bracer `trim` m shorter at its top), `cuffMat` the band at the wrist; the knuckle plate [across the row,
 *  down the back of the hand, thick] (m, half sizes), how far it stands off the knuckles, the four bumps' half sizes, the
 *  wrist band's height and how far it stands off the forearm [over the bracer's end, at the hand] (m). */
const GLOVE_SHAPE = { plate: [0.048, 0.016, 0.009], off: 0.006, bump: [0.0095, 0.008, 0.007], cuff: 0.036, cuffR: [0.013, 0.006] };
export const REF11_GLOVE_SETS = {
  a: { ...GLOVE_SHAPE, hand: 'pants', plateMat: 'spike', bracer: 'full', cuffMat: 'coat' },
  b: { ...GLOVE_SHAPE, hand: 'spike', plateMat: 'bevel', bracer: 'cloth', cuffMat: 'coat' },
  c: { ...GLOVE_SHAPE, hand: 'spike', plateMat: 'bevel', bracer: 'short', gaunt: 0.065, cuffMat: 'spike' },
  d: { ...GLOVE_SHAPE, hand: 'spike', plateMat: 'bevel', bracer: 'half', trim: 0.075, cuffMat: 'coat' },
};
export const REF11_GLOVES = REF11_GLOVE_SETS[REF11_GLOVES_ID] ?? null;
//   `?bareHands=0|a`          bare hands and long sleeves (the owner, 2026-11-30, with a costume revision sheet,
//                             "gathered cuffs & bare hands": "Replace the gloves with bare hands and extend the charcoal
//                             sleeves over the forearms to the base of each hand. Let the fabric bunch into a few uneven
//                             folds above a narrow, lightly scuffed cuff. Pose the left hand as a relaxed closed fist just
//                             clear of the hip, and wrap the right hand naturally around the existing sword grip. Use a
//                             muted skin tone that stands out against the dark cuffs"; approved the same day: "Yes, ship
//                             it"). Before it the silver gloves went through four passes the owner turned down the same
//                             day (a bigger fist with a dark wrist, plated power-armour fists, a pearl outline and a
//                             filled print, a fist remade as a block and a thumb): at the game camera one hero letter is
//                             11.5 cm, so a silver hand at the end of a silver arm printed as a stump or a box whatever
//                             its shape; a skin hand at the end of a dark sleeve reads by its tone. The forearm's sleeve
//                             runs on to the wrist (`end` m short of the hand's joint; the sword arm's wrist sits `swEnd`
//                             m up the forearm from the grip), its folds bunched (`folds`, `amp`) and fuller (`full`)
//                             before a narrow cuff (`cuffH` m, `cuffR` m off the forearm) in the trousers' charcoal with
//                             scuffs; no bracer. The hands in a muted skin (`bareSkin`, the model's material made only
//                             then): the free one fist2's closed fist (`k` its size) turned `tw`° and cocked `dev`° out on
//                             its wrist and held `out` m off the hip (refStance.js), the sword hand round the grip
//                             (gripHand: four fingers, palm, back, thumb over the front, knuckle row), the free hand on
//                             the grip gripFist's. Takes over from `?gloves=`. '0' the gloves (glove c by default).
export const REF11_BARE_ID = urlPick('bareHands', ['0', 'a'], 'a');
const BARE = REF11_BARE_ID !== '0'
  ? { end: 0.035, swEnd: 0.085, folds: 3, amp: 0.017, full: 0.022, cuffH: 0.026, cuffR: 0.011, k: 0.95, tw: 30, dev: 10, out: 0.05 }
  : null;
/** The free fist's turn, size and place off the hip with bare hands (refStance.js reads `out`), else null. */
export const REF11_FIST_POSE = BARE;
const D2R11 = Math.PI / 180;
//   `?hemCut=0|a|b`           the cloak's lower half as one draped cloth, not feathers (the owner, 2026-11-30: "replace
//                             the evenly spaced, repeated pointed layers that make it look like feathers ... fewer,
//                             broader overlapping folds ... gray highlights along raised folds and darker valleys
//                             between them, with shading following the fabric instead of forming repeated horizontal
//                             bands ... Concentrate tears and uneven triangular tips near the bottom rather than
//                             repeating them on every layer"): the worn grey's top edge follows each sheet's folds (up
//                             along a raised fold, down in a valley; REF11_HEM_CUT `fold`), the torn points fewer, broader
//                             and of very different lengths, none on the sections under the cloak (their hems torn
//                             ragged instead), the bottom edge itself ragged. a: three points on the middle, two on each
//                             side; b: two on the middle, one on each side, the edge more ragged and the folds' grey
//                             reaching higher. '0' as before (REF11_POINTS).
//                             (the owner, 2026-11-30, of a: "The bottom currently looks like a separate tattered band,
//                             with deep cuts reaching too high. Lower the deepest tears and preserve more continuous
//                             fabric through the middle. Introduce small, uneven frays along the side borders that
//                             gradually become larger toward the hem. Blend the gray wear upward in irregular patches
//                             following the folds, without a sharp horizontal boundary. Vary the tear spacing and depth":
//                             c: short points of very different lengths (the deepest 13 cm), the grey starting lower
//                             with patches of it worn up along the raised folds (gear/sheet.js `wear`), the side edges
//                             frayed, small up high and larger toward the hem (`fray`); d: c with the wear reaching
//                             higher and the frays deeper)
//                             (the owner, 2026-11-30, of c / d, with a reference: "Move the gray worn coloring farther
//                             down, concentrating it near the very bottom edge and keeping more of the lower cloak dark.
//                             Blend it upward subtly in uneven patches rather than a wide gray band. Match the
//                             reference's irregular torn silhouette: unequal tip lengths, varied sharp angles,
//                             occasional shallow notches, and overlapping edges. Remove the evenly spaced, rounded petal
//                             shapes": e: the dusk step from halfway down the lower half, the grey only from 86 % of it
//                             (up the raised folds a little), a few faint patches above; the hem cut into many narrow,
//                             straight-sided tips of very different lengths, leans and widths (shallow notches among
//                             them), overlapping one another, each on its own spring and billowing with the cloth)
export const REF11_HEM_CUT_ID = urlPick('hemCut', ['0', 'a', 'b', 'c', 'd', 'e'], 'e');
//   `?capeAir=0|a|b`          the cloak's cloth billowing as a surface (the owner, 2026-11-30: "The upper-middle cloak
//                             ... still looks rigid and flat. Make this fabric visibly billow away from the back, lift,
//                             and settle as air passes underneath it ... Keep only the shoulder attachment fixed. Let
//                             the cloth below it form changing curved folds"): each vertex of the cloak pushed out from
//                             his back in the vertex shader by a slow gust that runs down it (render/materials.js
//                             clothD), held at the shoulders and freer toward the hem, broad folds across it that wander
//                             and come and go; standing a breath, moving more (REF11_AIR). On top of `?capeBend=`.
// (the owner's picks, 2026-11-30: "i like motion a + air a", "yes i like E", the robe "copy [navy] but make it color black":
// ink, capeBend a, capeAir a, hemCut e the game's defaults; the headless suites keep today's build)
export const REF11_CAPE_AIR = urlPick('capeAir', ['0', 'a', 'b'], 'a');
export const REF11_CAPE_BEND = urlPick('capeBend', ['0', 'a', 'b'], 'a');
export const REF11_HEM_RAG = urlPick('hemRag', ['0', 'a', 'b'], '0');
//   `?capeV=0|a|b|c`          the cloak lean and tapering to a long central tip (the owner, 2026-11-30: "Make the cloak
//                             leaner, tapering inward toward a longer central tip for a V-shaped bottom silhouette—not
//                             a V-shaped cutout. Reduce the lower width and outward flare so it no longer spreads like
//                             a flower. Keep the side tips shorter and closer to the body, with irregular tattered
//                             edges. During running and attacks, let the cloth trail mostly backward with restrained
//                             sideways spread"): the lower halves narrower and held out less (REF11_V `w`, `flare`), the
//                             cloth itself longer down the middle and shorter at the sides, column by column (gear/
//                             sheet.js `vee`: the hem a V, the tips riding it), the side tips shorter and leaning in,
//                             one long sharp tip at the centre, the sideways sway held to `sway` rad. The tip's length
//                             against today's hem: a the same (the sides cut up), b 12 cm lower, c near the ankles.
//                             '0' the cloak as before.
export const REF11_CAPE_V_ID = urlPick('capeV', ['0', 'a', 'b', 'c'], 'b');
//   `?waist=0|a|b`            the waist where a waist is (the owner, 2026-11-30: "the legs look too long ... the waist
//                             belt graphics being too far up and needs to be moved down more near the waist"; their
//                             pick, belt and clothing only, nothing that moves): the belt 6 / 9 cm lower (as `?belt=`)
//                             and the robe's skirts 5 / 9 cm longer below it, so less of the trouser shows and the legs
//                             read shorter. Takes over from `?belt=`. '0' as before.
//   `?capeWave=0|a|b`         the cloak's wave (the owner, 2026-11-30, with arrows on the upper cloth below the right
//                             shoulder and on the hem: "Keep the shoulder attachment anchored, but let the upper cloth
//                             just below it gently lift away from the back and settle. Let that wave travel through the
//                             middle toward the hem. Stagger the lower folds and tips so one can lift or curl while
//                             another is already falling ... the hem ripples like one continuous piece of fabric ...
//                             most of the motion flowing backward and up and down"): each cloak sheet's four pieces
//                             (the root, below the upper bend, the lower half, below the lower bend) lifted out from his
//                             back by a chain of springs, each chasing the one above it, so a lift starts under the
//                             shoulders and runs down to the hem; driven by a slow breath and by his body (a start, a
//                             stop, a cut's turn of the chest: lift, overshoot once, settle); the torn tips each on a
//                             ripple of its own that runs across the hem, every tip at its own pace and reach; the
//                             sideways sway held in further. a gentle, b more. '0' as before (REF11_WAVE; anim.js
//                             _waveDrive, _capeBend, _tips).
export const REF11_CAPE_WAVE = urlPick('capeWave', ['0', 'a', 'b'], 'a');
export const REF11_WAIST_IDS = { 0: [0, 0], a: [0.06, 0.05], b: [0.09, 0.09] };
export const REF11_WAIST_ID = urlPick('waist', ['0', 'a', 'b'], 'b');
export const REF11_BELT = REF11_WAIST_ID !== '0' ? REF11_WAIST_IDS[REF11_WAIST_ID][0] : REF11_BELT0;
const REF11_SKIRT_LONG = REF11_WAIST_IDS[REF11_WAIST_ID][1];

// THE FITTED MANTLE (the owner, 2026-11-29, with the sheet "gcd / A / FITTED MANTLE" and two screenshots of the side
// run: "the arms look really fat, and the cape upper back area looks off"; "Slim the sleeves, create readable elbow
// gaps, and fit the shoulder mantle close to the upper back without a hump. Keep one broad continuous cape"). Measured:
// the mantle's back stood at z -0.24 and the hood's cowl at -0.22 where his back is at -0.11, a shelf 13 cm off his
// upper back with the cloak hung from it; the mantle 0.32 m to a side over arms that end at 0.25; the sleeves 16 cm
// thick over 13 cm arms. REF11_FIT (`?fit=old` all of it as before):
//   sleeve  the sleeves' and the bracer's radii over the arm's (upper [shoulder, elbow, bulge], the shoulder cap, the
//           elbow, fore [elbow, cuff], bracer): fitted, the silver bracer the thickest thing on the arm
//   cowl    the hood's two lowest rings (REF11_HOOD), close to the nape
//   mantle  the two tiers' rings (REF11_MANTLE): compact, over the upper shoulders, 5 - 6 cm off his back
//   cloak   REF11_CLOAK: hung from under the mantle close to his back; `top` the side sheets' widths (narrower at the
//           root, as broad at the hem), `out` how far the upper half stands off him
export const REF11_FIT_ON = (() => {
  try {
    return typeof location === 'undefined' || new URLSearchParams(location.search).get('fit') !== 'old';
  } catch {
    return true;
  }
})();
// THE CLOTH (the owner, 2026-11-29, of the first fitted build, with three sheets, "CLOTH SLEEVE DEPTH", "TROUSERS &
// FRONT PANELS / CLOTH DEPTH", "BROAD CLOAK": "restore the outfit's cloth volume and layered depth. The current arms and
// legs look skin-tight, and the cloak has become too narrow"; "fuller fabric sleeves with broad overlapping folds, elbow
// compression, and gathering above the silver forearm guards"; "loose trousers with fuller thighs, folds around bent
// knees, and gathering above the boots"; "Build depth through cloth shape, dark crease shadows, and subtle gray ridge
// highlights"). Volume as SHAPE, not girth: a sleeve or a trouser leg is a tube of a few broad folds (clothTube), each
// swelling down to an overhang and tucked in under it, with a lit ridge, an ink line and a shadowed valley (foldLines);
// the folds shallower on the outside of the elbow / knee, deeper inside the bend, and the last one gathered over the
// bracer / the boot's cuff. REF11_CLOTH: per tube the radii over the limb's at its two ends [r0, r1], `folds`, their
// depth `amp`, `bulge`, and `end` (the radius it is tucked to over the plate, over the plate's own).
// (the silhouette and cloth target, the owner: "replace rounded sleeve bulges with moderately loose fabric and broad
// overlapping angular folds"; "naturally draped loose trousers, knee folds, and gathers above boots": the folds had
// been rings of round rolls, an arm of stacked tyres. Now each tube hangs a little loose and straight, its folds
// DIAGONAL (`twist` of them start round the limb: a helix) and ANGULAR (a flat rise to an edge, `skew` of the way
// down a fold, and a short tuck under it), each one fading round the limb; `rows` down it. The shin's are the
// gathers over the boot: rounder, nearly level, the cloth bloused out over the cuff (`bulge`).)
// THE FRONT (the owner, 2026-11-29, with the sheet "I. COSTUME DETAIL IDENTITY - CLOAK & CLASP MATERIAL": "Match the
// front outfit design to the attached reference sheet, including its clean chest fabric and small diamond cloak clasp
// centered on the upper chest. Move the existing cloak button down to this position, give it a subtle white glow, and
// let the cloak's front folds meet naturally at the clasp"; "Improve the upper arms so they aren't flat pitch black:
// use a dark charcoal fabric base, muted gray highlights along broad folds, and deep black only in creases"). The
// sheet: "lowered cloak fastening; one diamond clasp; subtle white glow; draped cloak edges (no neck button)".
//   clasp   REF11_CLASP: one diamond on the centre of his upper chest (it was a square plate on the left collarbone):
//           a silver setting `w` x `h` (half sizes, m) and a faceted crystal in it in the white inlays' glowing cloth
//   mantle  its two edges meet at the clasp (the opening closed to a hair there; it was 14 - 20 cm open down the whole
//           front), open above it in a narrow V at the neck and parting again below it; its folds fan from the clasp
//   chest   clean: the white inlays' lines on the chest gone (the trousers' and the panels' stay), no grey arc where
//           the mantle lay on it
//   sleeves in the cloak's cloth again and their cloth's plane lifted (`plane`, the fold shade a plain stretch of the
//           tube takes: lower is lighter): a charcoal base, a muted highlight on each fold's edge, black only in its
//           tuck. In the tunic's cloth they went with the face's shadow: darkened with the rest they printed no
//           letters at all.
// `?front=0` the front as before this pass.
export const REF11_FRONT = REF11_FIT_ON && (() => {
  try {
    return typeof location === 'undefined' || new URLSearchParams(location.search).get('front') !== '0';
  } catch {
    return true;
  }
})();
// (its crystal the brightest white on him: `lit`, the inlay cloth's lift on the crystal alone (model.js tintHero
// `shade`'s ridge: the crystal is plain cloth, the trousers' inlays carry a fold shade just under a line and stay as
// they were). No bloom: the art pass lets only a saturated colour past its white, the blade's and the gems'.)
export const REF11_CLASP = { y: 1.392, z: 0.166, w: 0.03, h: 0.046, tilt: -0.08, gem: [0.72, 0.72, 0.015], lit: 1.6 };
export const REF11_CLOTH = {
  upper: { r: [0.012, 0.02], folds: 2, twist: 2, amp: 0.014, skew: 0.72, cols: 12, rows: 10, plane: REF11_FRONT ? 0.3 : 0.44 },
  fore: { r: [0.02, 0.024], folds: 1, twist: 1, amp: 0.012, skew: 0.66, cols: 12, rows: 6, end: 0.012, plane: REF11_FRONT ? 0.3 : 0.44 },
  thigh: { r: [0.02, 0.04], folds: 2, twist: 2, amp: 0.017, skew: 0.74, bulge: 0.004, cols: 12, rows: 10 },
  shin: { r: [0.04, 0.034], folds: 2, twist: 1, amp: 0.012, skew: 0.6, round: true, bulge: 0.011, bulgeP: 1.4, cols: 12, rows: 8, end: -0.004 },
};
export const REF11_FIT = {
  sleeve: REF11_FIT_ON
    ? { upper: [-0.004, -0.002, 0.004], cap: 0.004, capY: -0.032, elbow: [0.004, 0.002, 0.006], fore: [0.0, 0.008], bracer: 0.009 }
    : { upper: [0.014, 0.016, 0.012], cap: 0.012, capY: -0.02, elbow: [0.02, 0.014, 0.022], fore: [0.018, 0.026], bracer: 0.012 },
  cowl: REF11_FIT_ON ? [{ rx: 0.205, rz: 0.15, cz: -0.014 }, { rx: 0.172, rz: 0.146, cz: -0.01 }] : null,
  // (the cloak broad again below the fitted mantle: "match option A's broad, continuous silhouette and substantial
  // drape. Keep the shoulder mantle fitted close to the upper back, then widen the fabric below it")
  // (the silhouette target: "restore A's broad continuous drape ... Keep it wide and substantial without inflating the
  // shoulders": wider again toward the hem, and its lower half held out from the upper's line (`flare`, rad, the middle's
  // and the sides': an A from the hips down, the upper back fitted); a few BROAD folds (`foldW` m each at the hem; they
  // were 11 cm pleats, fifteen strips across his back, narrower than one of his letters at the game camera) and deeper)
  side: REF11_FIT_ON ? [0.2, 0.4, 0.64] : [0.2, 0.3, 0.38],
  mid: REF11_FIT_ON ? [0.26, 0.5, 0.76] : [0.26, 0.42, 0.56],
  flare: [0.1, 0.2], foldW: 0.2, foldK: 1.2, foldUp: 1.0, pleat: 0.9, rag: 0.03,
  // (the sleeves in the tunic's cloth, not the cloak's: another ink part, so the art pass draws a line round the arm
  // where it lies on the cloak and it reads apart from it)
  cloth: REF11_FIT_ON && !REF11_FRONT ? 'shirt' : 'coat',
  out: REF11_FIT_ON ? 0.03 : 0.06,
};
// THE HOOD AND COLLAR READ (the owner, 2026-11-29, with a concept guide, "HOOD AND COLLAR READABILITY": "Add faint
// charcoal-grey glyph shading along the inner hood walls. Define a raised cloth collar beneath the hidden chin with 2-3
// subtle grey fold highlights. Keep a narrow dark gap between the head and collar so they read as separate shapes. Add
// restrained highlights where the shoulder mantle overlaps the collar and chest. Keep the face concealed"):
//   inner   the hood's inside in its own faint charcoal (`pants`, REF11_TINT), not the cloak's dusk lining
//   collar  the neck roll raised into a collar standing up under the chin (on the chest: the head turns in it), its
//           rings (world idle heights, half widths, the centre's shift); its top stays `gap` m under the chin
//   folds   faint grey fold lines round it (`pants`), and the same grey on the top tier's ring where the mantle meets the
//           collar and on its front where it lies over the chest (`over`: the arc, rad either side of the front)
// `?collar=0` the hood and neck as before (the roll at 1.45 - 1.525 m, the lining inside, no fold lines).
export const REF11_COLLAR_ON = (() => {
  try {
    return typeof location === 'undefined' || new URLSearchParams(location.search).get('collar') !== '0';
  } catch {
    return true;
  }
})();
export const REF11_COLLAR = {
  rings: [[1.45, 0.155, 0.135, 0.0], [1.5, 0.118, 0.108, 0.006], [1.54, 0.098, 0.094, 0.012], [1.562, 0.092, 0.09, 0.014]],
  // (in the hood's faint charcoal, `pants`: in the robe edge's silver-grey, three, they drew a white ladder down his
  // throat and the front's arc a bright smile across his chest)
  folds: [[1.5, 0.004], [1.532, 0.0035]], // height, the band's half height
  meet: [1.505, 0.0035], // the top tier's ring where the collar stands out of it
  over: { y: 1.43, h: 0.004, arc: 0.55 },
};
// THE HAIR UNDER THE HOOD (the owner, 2026-11-29: "make the yellow hair not clip through the hood ... his hair is
// barely visible right now too and hard to tell if its hair"). Measured in head space at rest: the body's left lock
// stood 90 of its 150 tip points and 16 of its 204 others outside the slimmer hood (out through his left side at
// head height, behind the cheek), and the fringe and cap sat inside, a gold mass under the brow. Now the hood builds
// its own gold strands (shroud.js buildHoodHair: [x, y, z of the root, direction x, y, z, length, half-width, curl];
// `sides` mirrored), all inside its front opening: a spiky fringe of five from under the brow across the forehead and
// two locks a side framing the face, strands with a line between neighbours; the body's cap stays under the crown.
// `?hoodHair=old` the cap, the fringe and the left lock as before.
export const REF11_HAIR_OLD = (() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('hoodHair') === 'old';
  } catch {
    return false;
  }
})();
export const REF11_HOOD_HAIR = {
  fringe: [
    [-0.046, 0.226, 0.082, -0.16, -1, 0.42, 0.098, 0.015, 0.22], [-0.023, 0.232, 0.088, -0.07, -1, 0.46, 0.112, 0.016, 0.22],
    [0.0, 0.234, 0.09, 0.02, -1, 0.48, 0.118, 0.016, 0.22], [0.023, 0.232, 0.088, 0.09, -1, 0.46, 0.108, 0.016, 0.22],
    [0.046, 0.226, 0.082, 0.18, -1, 0.42, 0.094, 0.015, 0.22],
  ],
  sides: [[0.062, 0.2, 0.07, 0.1, -1, 0.18, 0.13, 0.015, 0.18], [0.066, 0.15, 0.064, 0.08, -1, 0.1, 0.12, 0.014, 0.16]],
};
//   `?fringe=0|a`             the fringe tucked under the hood (the owner, 2026-11-30, an arrow at the hood's crown at the
//                             game camera: "Fix the blond fringe ... Tuck the hair roots inside the hood and shape a few
//                             short strands to peek out beneath the front brim and along the inner edges of the opening.
//                             Keep the crown clear of stray blond glyphs"). Measured from the game camera's height: the
//                             opening ran on above the brow as a slit 4 - 1.6 cm wide up to the crown, and the gold of the
//                             cap and the fringe's roots showed down it, a gold line up the hood. a: the slit closed above
//                             the brow (REF11_FRINGE.gap, the opening's top rounded off under the brim), three short
//                             strands rooted inside the hood under the brim, reaching forward so their tips show below
//                             its edge from above, two a side along the opening's edges, shorter; the body's gold cap
//                             under the crown left out (it filled the opening over the brow). '0' as before.
export const REF11_FRINGE_ID = urlPick('fringe', ['0', 'a'], 'a');
export const REF11_FRINGE = {
  // the fitted hood's opening above the brow: [ring height, its half width] (m, head space)
  gap: [[0.228, 0.006], [0.255, 0.001], [0.276, 0.001]],
  hair: {
    fringe: [
      [-0.034, 0.214, 0.096, -0.2, -1, 0.62, 0.074, 0.014, 0.24], [0.004, 0.218, 0.1, 0.05, -1, 0.66, 0.086, 0.015, 0.24],
      [0.04, 0.212, 0.094, 0.24, -1, 0.6, 0.07, 0.014, 0.24],
    ],
    sides: [[0.06, 0.196, 0.072, 0.1, -1, 0.22, 0.105, 0.014, 0.18], [0.066, 0.15, 0.066, 0.08, -1, 0.12, 0.085, 0.013, 0.16]],
  },
};
export const REF11_HEAD = { k: urlNum('headK', 0.8, 1.2) ?? 1.0, hood: urlNum('hoodK', 0.7, 1.1) ?? 0.88, from: 1, full: 3 };
export const REF11_HOOD = [
  { y: -0.07, rx: 0.225, rz: 0.18, cz: -0.03, gap: 0.075 },
  { y: 0.0, rx: 0.178, rz: 0.158, cz: -0.016, gap: 0.07 },
  { y: 0.07, rx: 0.162, rz: 0.16, cz: -0.002, gap: 0.09 },
  { y: 0.135, rx: 0.16, rz: 0.164, cz: 0.002, gap: 0.096 },
  { y: 0.19, rx: 0.15, rz: 0.157, cz: 0.014, gap: 0.084 },
  { y: 0.23, rx: 0.13, rz: 0.134, cz: 0.018, gap: 0.054 },
  { y: 0.256, rx: 0.104, rz: 0.1, cz: 0.014, gap: 0.022 },
  { y: 0.272, rx: 0.068, rz: 0.06, cz: 0, gap: 0.006 },
  { y: 0.281, rx: 0.022, rz: 0.03, cz: -0.045, gap: 0.001 },
];
if (!REF11_HOOD_OPEN) REF11_HOOD.forEach((r, i) => { r.gap = REF11_HOOD_GAP_OLD[i] ?? r.gap; });
// (the fitted cowl: REF11_FIT.cowl)
if (REF11_FIT.cowl) REF11_FIT.cowl.forEach((c, i) => Object.assign(REF11_HOOD[i], c));
// (slimmer over the skull, REF11_HEAD.hood: the girth and the opening, eased in from the cowl; the cowl itself keeps
// the size it had at the old head scale, where the mantle and the cloak meet it)
REF11_HOOD.forEach((r, i) => {
  const H = REF11_HEAD, t = Math.min(1, Math.max(0, (i - H.from) / (H.full - H.from))), keep = BODY0.headScale / H.k, k = keep + (H.hood - keep) * t;
  r.rx *= k;
  r.rz *= k;
  r.gap *= k;
});
// THE COMPACT HOOD (the owner, 2026-11-29, the sheet "SILHOUETTE & CLOTH TARGET", its "HOOD PROFILE (TARGET)": "shorten
// the tall, smooth shape into the reference's compact ruffled hood, with a forward brim, folded back, hidden face, and
// small blond fringe"; the sheet: "short, ruffled hood; modest forward brim; compressed, angular folds at back; head
// sized naturally"). Measured: the hood ran as one smooth cone from a cowl 0.41 m across on the shoulders (1.46 m) to
// its tip (1.82 m), 36 cm of cloth with no neck in it, the brow 4.7 cm before the skull. Its own rings now (head
// space, as they are: no slimming on top): tucked in at the neck inside the mantle's top (the head and the shoulders
// two shapes with a neck between), full round the back of the skull where the cloth gathers, the brow reaching 6.5 cm
// before the skull over the opening, the crown low. REF11_HOOD_RUFF: the cloth gathered at the back in three folds
// stacked up from the nape (`rows`: [height, its part in a fold: 1 a fold's edge, standing `amp` m out; below 0 the
// tuck under an edge; between, the cloth running back in above it]), each along a row of the hood's mesh so its
// edge is a clean line with its shadow under it; all of a fold at the back, `back` of it at the sides, none within
// `rim` rad of the opening (the brim's edge stays clean) or over the crown.
export const REF11_HOOD_RUFF = {
  amp: 0.02, rim: [0.6, 1.2], back: 0.2, zig: 0.013,
  rows: [[-0.05, 0], [-0.028, 0.85], [0.006, 0.25], [0.03, -0.45], [0.046, 1], [0.08, 0.3], [0.1, -0.3], [0.116, 0.5], [0.158, 0.15], [0.2, 0], [0.228, 0], [0.255, 0], [0.276, 0], [0.285, 0]],
};
if (REF11_FIT_ON) {
  const KEY = [
    { y: -0.05, rx: 0.124, rz: 0.118, cz: -0.012, gap: 0.05 },
    { y: 0.02, rx: 0.13, rz: 0.128, cz: -0.014, gap: 0.062 },
    { y: 0.09, rx: 0.143, rz: 0.15, cz: -0.016, gap: 0.078 },
    { y: 0.155, rx: 0.146, rz: 0.164, cz: -0.004, gap: 0.078 },
    { y: 0.2, rx: 0.136, rz: 0.162, cz: 0.02, gap: 0.056 },
    { y: 0.228, rx: 0.114, rz: 0.15, cz: 0.03, gap: 0.022 },
    { y: 0.255, rx: 0.084, rz: 0.124, cz: 0.016, gap: 0.008 },
    { y: 0.276, rx: 0.046, rz: 0.078, cz: -0.006, gap: 0.003 },
    { y: 0.285, rx: 0.012, rz: 0.024, cz: -0.03, gap: 0.001 },
  ];
  // (`?fringe=a`: the slit above the brow closed)
  if (REF11_FRINGE_ID === 'a') for (const [y, g] of REF11_FRINGE.gap) { const K = KEY.find((r) => r.y === y); if (K) K.gap = g; }
  REF11_HOOD.length = 0;
  for (const [y, f] of REF11_HOOD_RUFF.rows) {
    let k = 0;
    while (k < KEY.length - 2 && KEY[k + 1].y <= y) k++;
    const A = KEY[k], B = KEY[k + 1], u = Math.min(1, Math.max(0, (y - A.y) / (B.y - A.y)));
    REF11_HOOD.push({ y, rx: A.rx + (B.rx - A.rx) * u, rz: A.rz + (B.rz - A.rz) * u, cz: A.cz + (B.cz - A.cz) * u, gap: A.gap + (B.gap - A.gap) * u, f });
  }
}
/** The crown's irregular folds: a radial offset (m) round the hood, none below `y0`, all of `amp` from `y1` up, made of a
 *  few waves round it ([count, phase, weight]) that wander with the height (`drift` rad/m): folds of different widths
 *  and depths, not an even fluting; never more than `inMax` in (the hair under it). */
export const REF11_HOOD_FOLDS = { y0: 0.1, y1: 0.25, amp: 0.009, inMax: 0.004, drift: 9, waves: [[3, 0.7, 0.55], [5, 2.1, 0.35], [8, 0.4, 0.22], [2, 4.0, 0.3]] };
/** The opening's rim (the hood pass: "brighten its inner rim with muted grey ASCII glyphs"): a band `w` m wide round the
 *  opening, `out` x the cloth's radius (a hair outside it), from the cowl's front up both sides and over the brow to
 *  the ring `top`, in the robe's silver-grey edge (`piping`). */
export const REF11_HOOD_RIM = { w: 0.016, out: 1.008, top: 7 };

/** A ring of REF11_HOOD at height index f (0 ... rings - 1), as shellGeometry interpolates it. */
const hoodRing = (f) => {
  const R = REF11_HOOD, k = Math.min(R.length - 2, Math.max(0, Math.floor(f))), u = f - k, A = R[k], B = R[k + 1];
  return { y: lerp(A.y, B.y, u), rx: lerp(A.rx, B.rx, u), rz: lerp(A.rz, B.rz, u), cz: lerp(A.cz, B.cz, u), gap: lerp(A.gap, B.gap, u) };
};
/** The compact hood's gathered folds at height y and angle a (0 = his front): [its part in a fold there (the rows'
 *  `f`, between them), how much of a fold there is at that angle 0..1, the fold's shade (as foldLines: an edge lit, the
 *  tuck under it dark)] (REF11_HOOD_RUFF). */
const hoodRuff = (y, a) => {
  const F = REF11_HOOD_RUFF, R = REF11_HOOD, st = (e0, e1, v) => Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
  let b = Math.abs(a) % (Math.PI * 2);
  if (b > Math.PI) b = Math.PI * 2 - b; // 0 his front ... pi his back
  let i = 0;
  while (i < R.length - 2 && R[i + 1].y <= y + 1e-6) i++;
  const u = st(R[i].y, R[i + 1].y, y), sh = (f) => (f >= 0.45 ? 0.04 : f < 0 ? 0.5 - f * 0.6 : f > 0 ? 0.36 : 0.44);
  // (each fold a little fuller here and there round it: an edge that wanders, not a hoop)
  const k = st(F.rim[0], F.rim[1], b) * (F.back + (1 - F.back) * st(0.8, 2.4, b)) * (0.78 + 0.22 * Math.sin(3 * a + (i + u) * 1.9));
  return [lerp(R[i].f ?? 0, R[i + 1].f ?? 0, u), k, lerp(sh(R[i].f ?? 0), sh(R[i + 1].f ?? 0), u)];
};
/** The crown's fold offset at height y and angle a (0 = his front). */
const hoodFold = (y, a) => {
  if (REF11_FIT_ON) {
    const [f, k] = hoodRuff(y, a);
    return REF11_HOOD_RUFF.amp * k * f;
  }
  const F = REF11_HOOD_FOLDS, k = F.amp * Math.min(1, Math.max(0, (y - F.y0) / (F.y1 - F.y0))) ** 2;
  if (!(k > 0)) return 0;
  let w = 0;
  for (const [n, ph, wt] of F.waves) w += wt * Math.sin(n * a + ph + y * F.drift);
  return Math.max(-F.inMax, k * w);
};
/** Push the shell's points out (or in) along the ring's radius by the crown's folds. */
function foldHood(g) {
  const p = g.attributes.position, R = REF11_HOOD;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let f = 0;
    while (f < R.length - 2 && R[f + 1].y < y) f++;
    const A = R[f], B = R[f + 1], r = hoodRing(f + Math.min(1, Math.max(0, (y - A.y) / (B.y - A.y || 1))));
    const a = Math.atan2(x / r.rx, (z - r.cz) / r.rz), d = hoodFold(y, a);
    // (the compact hood's folds: each edge and tuck runs in angles up and down round the back, `zig` m: creased cloth,
    // not hoops)
    let dy = 0;
    if (REF11_FIT_ON && A.f && Math.abs(y - A.y) < 1e-5 && f > 0) {
      const [, k] = hoodRuff(y, a), q = ((a * 3) / Math.PI + f * 0.7 + 400) % 2;
      dy = REF11_HOOD_RUFF.zig * Math.min(1, k * 1.5) * (q < 1 ? 2 * q - 1 : 3 - 2 * q);
    }
    if (d || dy) p.setXYZ(i, x + Math.sin(a) * d, y + dy, z + Math.cos(a) * d);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}
/** The opening's rim band (REF11_HOOD_RIM), both edges, with the crown's folds as the cloth under it. */
function hoodRim() {
  const H = REF11_HOOD_RIM;
  const strip = (side) => gridGeometry(1, 12, (s, t, o) => {
    const r = hoodRing(t * H.top), a0 = Math.asin(Math.min(0.95, Math.max(0.004, r.gap) / r.rx));
    const a = side > 0 ? a0 + (s * H.w) / r.rx : Math.PI * 2 - a0 - (s * H.w) / r.rx, d = hoodFold(r.y, a);
    o[0] = Math.sin(a) * (r.rx * H.out + d);
    o[1] = r.y;
    o[2] = Math.cos(a) * (r.rz * H.out + d) + r.cz;
    o[3] = (a - Math.PI) * 0.15;
    o[4] = r.y;
  }, side < 0);
  return mergeGeometries([strip(1), strip(-1)]);
}

/** A geometry turned inside out (its triangles wound the other way, its normals reversed): its front faces face in. */
function insideOut(g) {
  if (g.index) {
    const I = g.index.array;
    for (let i = 0; i + 2 < I.length; i += 3) {
      const t = I[i + 1];
      I[i + 1] = I[i + 2];
      I[i + 2] = t;
    }
    g.index.needsUpdate = true;
  } else {
    for (const name in g.attributes) {
      const A = g.attributes[name], k = A.itemSize, arr = A.array;
      for (let v = 0; v + 2 < A.count; v += 3) {
        for (let c = 0; c < k; c++) {
          const t = arr[(v + 1) * k + c];
          arr[(v + 1) * k + c] = arr[(v + 2) * k + c];
          arr[(v + 2) * k + c] = t;
        }
      }
      A.needsUpdate = true;
    }
  }
  const N = g.attributes.normal;
  if (N) {
    for (let i = 0; i < N.array.length; i++) N.array[i] = -N.array[i];
    N.needsUpdate = true;
  }
  return g;
}

function buildHood({ head, M, mesh }) {
  // heavy folds falling from the crown, more of them low on the cowl (the cloth gathers on the shoulders)
  // (the compact hood: its ruffle's own shade, a lit edge on each fold and the tuck under it dark; plain cloth where
  // there is no fold)
  const g = foldLines(foldHood(shellGeometry(REF11_HOOD, { sub: REF11_FIT_ON ? 1 : 2, cols: 24 })), REF11_FIT_ON
    ? (x, y, z) => {
      const [, k, f] = hoodRuff(y, Math.atan2(x, z));
      return lerp(0.44, f, Math.min(1, k * 1.8));
    }
    : (x, y, z, u) => 0.5 + 0.55 * Math.sin(u * 38 + y * 9 + 0.6 * Math.sin(u * 11)) - 0.8 * Math.max(0, (y - 0.25) / 0.05));
  mesh(head, g, M.coat);
  // (its inside in its own faint charcoal: the hood and collar read, REF11_COLLAR; the charcoal draws front faces, so
  // a copy turned inside out: drawn as is it lay over the outside too and greyed the whole hood)
  if (REF11_COLLAR_ON) mesh(head, insideOut(g.clone()), M.pants);
  else mesh(head, g, M.lining);
  if (REF11_HOOD_OPEN) mesh(head, hoodRim(), M.piping);
  // (its own gold strands inside the opening: REF11_HOOD_HAIR)
  if (!REF11_HAIR_OLD) buildHoodHair(head, M, mesh, REF11_FRINGE_ID === 'a' && REF11_FIT_ON ? REF11_FRINGE.hair : REF11_HOOD_HAIR);
}

// ---------------------------------------------------------------- the white inlays (to try: `?inlay=1`)
/** White inlays (the owner, after their "white-ink study 16": "Match the attached reference's white lighting design on
 *  gcd's shirt, pants and front robe panels only. Add restrained white glowing ASCII glyphs along the angular chest
 *  seams and trouser lines, with smaller, quieter accents on the front panels. Keep the fabric dark and the layers
 *  distinct. Make the accents readable at gameplay zoom without excessive bloom"; "Show front, side and running
 *  previews before making it the default"): jagged lines of straight strokes, each a strip `w` m wide just off the
 *  cloth (`off`; 2.6 cm with `?inlay=1`, 4 cm with `?inlay=2`), in their own white-glyph cloth (model.js `inlay`: the silver letters on the trim's part, white, with
 *  a modest glow; REF11_TINT). The owner picked the fine ones: on by default; `?inlay=2` bold, `?inlay=0` none (gear/inlay.js).
 *  - `chest`: on the tunic, [world height m, angle round the body rad (0 his front, + his left)] per corner;
 *  - `thigh`: on each trouser leg, [m down the thigh, angle (0 his front, + outward)], mirrored for the right leg: on
 *    the inner front, in the opening between the robe panels (the panels and the side skirts hide the rest);
 *  - `dash`: short strokes on the front robe panels' lower sheets, in the robe edge's silver-grey (quieter), [s0, s1 across it (about 2 cm), t0, t1 down it], mirrored by
 *    the panel's edge side (sheet.js panelSkirt `inlay`). */
export const REF11_INLAY = {
  w: INLAY_MODE === '2' ? 0.04 : 0.026, off: 0.004,
  chest: [
    [[1.45, 0.52], [1.41, 0.4], [1.385, 0.44], [1.34, 0.28], [1.31, 0.31], [1.26, 0.14], [1.235, 0.17], [1.19, 0.04]],
    [[1.43, -0.5], [1.39, -0.42], [1.36, -0.46], [1.31, -0.33], [1.28, -0.37], [1.24, -0.27]],
    [[1.27, 0.5], [1.23, 0.43], [1.205, 0.46]],
  ],
  thigh: [
    [[0.12, -0.42], [0.22, -0.46], [0.25, -0.62], [0.36, -0.66], [0.39, -0.52], [0.45, -0.5]],
    [[0.24, -0.9], [0.3, -0.94], [0.33, -0.8], [0.42, -0.84]],
  ],
  dash: [[0.6, 0.7, 0.12, 0.34], [0.46, 0.55, 0.46, 0.6]],
};
export const REF11_INLAY_ON = INLAY_ON;
/** A jagged line of straight strokes on a surface, each a strip `w` wide, a little past its corners so they join:
 *  `map(a, b, out)` puts a surface point (a: round the body, rad; b: along it, m) into `out`; `ka(b)` is the metres
 *  per radian round it at b. `flip`: the strokes' faces turned over (a surface whose `b` runs up, as the tunic's
 *  height: built as they are, they faced into the body). */
function inlayLine(pts, map, ka, w, flip = false) {
  const parts = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a0, b0] = pts[i], [a1, b1] = pts[i + 1], k0 = ka((b0 + b1) / 2);
    const dx = (a1 - a0) * k0, dy = b1 - b0, l = Math.hypot(dx, dy) || 1, ext = (0.5 * w) / l;
    parts.push(gridGeometry(1, 1, (s, t, o) => {
      const u = lerp(-ext, 1 + ext, t), b = lerp(b0, b1, u), k = ka(b), e = (s - 0.5) * w;
      map(lerp(a0, a1, u) + ((-dy / l) * e) / k, b + (dx / l) * e, o);
      o[3] = s * 0.1;
      o[4] = b;
    }, flip));
  }
  return mergeGeometries(parts);
}

// ---------------------------------------------------------------- chest: the wrap tunic and the belt
/** The wrap's crossing edge on the chest (world idle heights; its centre's angle round the body, rad: 0 = his
 *  front, + = his left): from his right hip up over his left breast to the left shoulder, a raised fold of the
 *  tunic's own black (the owner, 2026-11-28: "no silver slash on the front": it was a strap drawn in bright lines). */
export const REF11_WRAP = { lo: 1.15, hi: 1.46, cLo: -0.5, cHi: 0.62, half: 0.022, off: 0.014 };

function buildTunic({ spine, M, BODY, REST, mesh }) {
  const ySp = (h) => h - REST.spine;
  const SHELL = BODY.shell, top = SHELL[SHELL.length - 1];
  const at = (h) => {
    let k = 0;
    while (k < SHELL.length - 2 && SHELL[k + 1].y < h) k++;
    const A = SHELL[k], B = SHELL[k + 1], u = Math.min(1, Math.max(0, (h - A.y) / (B.y - A.y)));
    return [lerp(A.rx, B.rx, u), lerp(A.rz, B.rz, u), lerp(A.cz ?? 0, B.cz ?? 0, u)];
  };
  // the wrap tunic: one shell a little off the body, its folds running on the diagonal of the wrap (from his
  // left shoulder down to his right hip in front), straight down at the back
  // (`?belt=`: the tunic reaches on down under the lowered belt)
  const low = REF11_BELT > 0 ? [{ y: SHELL[0].y - REF11_BELT - 0.015, rx: SHELL[0].rx + 0.004, rz: SHELL[0].rz + 0.003, gap: SHELL[0].gap }] : [];
  const rings = [...low, ...SHELL, { y: top.y + 0.02, rx: 0.06, rz: 0.058 }].map((r) => ({ ...r, rx: r.rx + 0.008, rz: r.rz + 0.008, gap: 0, y: ySp(r.y) }));
  const wrap = (x, y, z) => (z > 0 ? 0.5 + 0.6 * Math.sin(40 * (x * 0.8 - (y - ySp(1.3)) * 0.6)) : 0.5 + 0.5 * Math.sin(34 * x));
  // (24 columns: 26 before the white inlays, 28 before the boots; the outfit's triangle budget)
  mesh(spine, foldLines(shellGeometry(rings, { sub: 2, cols: 24 }), wrap), M.shirt);
  // the wrap's crossing edge: a narrow raised fold running round the body as it rises
  {
    const W = REF11_BELT > 0 ? { ...REF11_WRAP, lo: REF11_WRAP.lo - REF11_BELT } : REF11_WRAP;
    const g = sub(gridGeometry(3, 14, (s, t, o) => {
      const h = lerp(W.lo, W.hi, t), R = at(h), a = lerp(W.cLo, W.cHi, t) + (s - 0.5) * 2 * W.half / Math.max(0.1, R[0]);
      o[0] = Math.sin(a) * (R[0] + W.off);
      o[1] = ySp(h);
      o[2] = Math.cos(a) * (R[1] + W.off) + R[2];
      o[3] = s * 0.1;
      o[4] = ySp(h);
    }), 1);
    mesh(spine, g, M.shirt);
  }
  // (the white inlays along the chest's angular seams, `?inlay=1`: REF11_INLAY)
  if (REF11_INLAY_ON && !REF11_FRONT) {
    const I = REF11_INLAY, put = (a, h, o) => {
      const r = at(h);
      o[0] = Math.sin(a) * (r[0] + 0.008 + I.off);
      o[1] = ySp(h);
      o[2] = Math.cos(a) * (r[1] + 0.008 + I.off) + r[2];
    };
    // (the lines run in world height, b up: `put` takes the height)
    mesh(spine, mergeGeometries(I.chest.map((P) => inlayLine(P.map(([h, a]) => [a, h]), put, (h) => at(h)[0] + 0.008, I.w, true))), M.inlay);
  }
  // the silver plate belt, its buckle and the green stone in it
  const hB = 1.16 - REF11_BELT, B = at(hB), front = B[1] + B[2] + 0.02;
  mesh(spine, sub(bandGeometry(B[0] + 0.02, B[1] + 0.02, 0.036, 32), 1), M.spike, 0, ySp(hB), B[2]);
  mesh(spine, mergeGeometries([
    bandGeometry(B[0] + 0.022, B[1] + 0.022, 0.005, 32).translate(0, 0.018, 0),
    bandGeometry(B[0] + 0.022, B[1] + 0.022, 0.005, 32).translate(0, -0.018, 0),
  ]), M.bevel, 0, ySp(hB), B[2]);
  mesh(spine, boxGeometry(0.1, 0.048, 0.016, 0, ySp(hB), front + 0.004), M.spike);
  mesh(spine, kiteGeometry(0.03, 0.014, 0.008).rotateZ(Math.PI / 2).translate(0, ySp(hB), front + 0.016), M.facing);
}

// ---------------------------------------------------------------- arms: loose sleeves, silver gauntlets
/** The free hand as an open gauntlet, in fore space (the arm down -Y, the wrist at y = -len, the back of the left
 *  hand +X, the thumb +Z), shifted into the wrist joint's space when the rig has one (`wp`): the reshaped hand's
 *  palm, its four jointed fingers a little curled and its thumb (handShape.js), drawn larger than the default hand
 *  so the plated fingers read from the game camera. (The owner, 2026-11-28: the fist before "doesn't look like a
 *  fist", then the fist made of finger rolls "looks very stubby from the player's perspective ... make it show more
 *  like a hand": an open hand, the owner's pick of three.) */
export const REF11_HAND = { k: 1.22, curl: 0.32 };
/** The free gauntlet's shape (the owner, 2026-11-29, of the open gauntlet hand above at the game camera: "the left
 *  hand/glove needs to be fixed ... makes it look like a triangle and not like a hand and looks weird in many angles.
 *  make sure it looks good on all angles and looks like a hand/fist from the player camera perspective"): the open
 *  hand's palm and fanned fingers taper to a point, a wedge in every view. `?glove=`:
 *    fist   a closed fist by its overall shape (handShape fistHand, the bare hand's default since ADR-204), plated,
 *           a flared cuff over the wrist, `k` its size
 *    fist2  (the default, after the next playtest) the fist by its outline: a knuckle row, a thumb off the front, a dark
 *           wrist (fist2Parts, REF11_WRIST); `paddle` the hand relaxed with its thumb out; `bright` fist2 in the
 *           brightest silver
 *    plate  the same with a raised plate over the knuckles
 *    curl   the jointed hand curled shut (`curl` 0.95)
 *    open   the open hand before (REF11_HAND) */
export const REF11_GLOVE_IDS = ['fist', 'plate', 'curl', 'open', 'fist2', 'paddle', 'bright'];
export const REF11_GLOVE = (() => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('glove') : null;
    return REF11_GLOVE_IDS.includes(q) ? q : 'fist2';
  } catch {
    return 'fist2';
  }
})();
export const REF11_FIST = { k: 1.26, cuff: 1, curlK: 1.12, curl: 0.95, k2: 1.25 };
/** The gloves after the next playtest read by their OUTLINE (the owner: "the fist/hand area doesn't have a good hand
 *  outline from the players perspective"): at the game camera the hand is 3 - 4 letters across, so no finger shows;
 *  what reads is a wrist narrower than the hand (REF11_WRIST: a dark band of the sleeve's cloth over the bracer's end,
 *  so the bright hand stands apart from the bright bracer) and a hand outline with a thumb standing off it.
 *  In fore space (fistHand's frame: the arm down -Y, the wrist at y = -len, the palm toward -X, the thumb +Z). */
export const REF11_WRIST = { h: 0.045, r: 0.012 };
/** fist2: the closed fist, its knuckle row the widest part (four rolls, a line between each), the fingers folded
 *  under, and a big thumb standing forward off its front, so its outline has a thumb from the side and the front. */
function fist2Parts(len, k) {
  const y0 = -len, Z = [0.031, 0.0105, -0.0105, -0.031], parts = [];
  // the back of the hand, wrist → knuckles: flatter than the knuckle row
  parts.push(ellipsoidGeometry(0.024 * k, 0.048 * k, 0.044 * k, { widthSegs: 12, heightSegs: 7 }).translate(0.002 * k, y0 - 0.044 * k, 0));
  // the knuckle row: four rolls across the bottom, a little apart (a line between each)
  Z.forEach((z, i) => parts.push(sub(ellipsoidGeometry(0.029 * k, 0.022 * k, 0.0118 * k, { widthSegs: 8, heightSegs: 5 }).translate(-0.004 * k, y0 - 0.087 * k, z * k), (i & 1) + 1)));
  // the fingers folded in under the palm
  Z.forEach((z) => parts.push(ellipsoidGeometry(0.013 * k, 0.025 * k, 0.0115 * k, { widthSegs: 7, heightSegs: 4 }).translate(-0.024 * k, y0 - 0.068 * k, z * k)));
  // the thumb: thick, laid down the front edge and standing forward off it
  parts.push(sub(place(ellipsoidGeometry(0.019 * k, 0.036 * k, 0.019 * k, { widthSegs: 8, heightSegs: 6 }), -0.012 * k, y0 - 0.056 * k, 0.05 * k, -0.35, 0, -0.3), 1));
  return parts;
}
/** paddle: the hand relaxed, the fingers together and square at their ends (four capsules side by side, a line between
 *  each, a little curled), the palm under them, and the thumb out forward and down: a mitten's outline, no point. */
function paddleParts(len, k) {
  const y0 = -len, parts = [];
  parts.push(ellipsoidGeometry(0.018 * k, 0.042 * k, 0.047 * k, { widthSegs: 12, heightSegs: 7 }).translate(-0.003 * k, y0 - 0.04 * k, 0));
  [[0.031, 0.05], [0.0105, 0.056], [-0.0105, 0.054], [-0.031, 0.046]].forEach(([z, l], i) => {
    const r = 0.0115 * k, g = limb({ length: l * k, r0: r, r1: r * 0.94, radial: 8, rings: 3, capSegs: 2 });
    place(g, 0, 0, 0, 0, 0, -0.28);
    parts.push(sub(g.translate(-0.004 * k, y0 - 0.068 * k, z * k), (i & 1) + 1));
  });
  const th = limb({ length: 0.044 * k, r0: 0.0135 * k, r1: 0.011 * k, radial: 8, rings: 2, capSegs: 2 });
  place(th, 0, 0, 0, -0.75, 0, -0.25);
  parts.push(sub(th.translate(-0.008 * k, y0 - 0.026 * k, 0.04 * k), 1));
  return parts;
}
// (`?gloveK=` sizes the fist to compare, 0.9 - 1.5)
try {
  const q = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('gloveK')) : NaN;
  if (q >= 0.9 && q <= 1.5) REF11_FIST.k = q;
} catch {
  /* the default size */
}
function gauntletHand(len, wp) {
  const G = REF11_GLOVE, F = REF11_FIST;
  let parts = null;
  if (G === 'fist2' || G === 'bright') parts = fist2Parts(len, F.k2);
  else if (G === 'paddle') parts = paddleParts(len, F.k2);
  else if (G === 'fist' || G === 'plate') {
    const H = fistHand(len, 1, F.k, F.cuff);
    parts = [H.palm, H.fingers, H.tips, H.thumb];
    // (the knuckle plate: a raised plate over the back of the knuckle row, fistHand's frame: the palm toward -X)
    if (G === 'plate') parts.push(ellipsoidGeometry(0.009 * F.k, 0.019 * F.k, 0.05 * F.k, { widthSegs: 8, heightSegs: 5 }).translate(0.021 * F.k, -len - 0.082 * F.k, 0.002));
  } else {
    const H = G === 'curl' ? shapedHand(len, 1, F.curlK, F.curl) : shapedHand(len, 1, REF11_HAND.k, REF11_HAND.curl);
    parts = [H.palm, H.fingers, H.tips, H.thumb];
  }
  const g = mergeGeometries(parts);
  if (wp) g.translate(-wp.x, -wp.y, -wp.z);
  return g;
}
/** `?gloves=`: the free fist (fist2's, F.k2) without its knuckle rolls' steel: the whole hand one charcoal glove. */
function gloveFist(len, wp) {
  const g = mergeGeometries(fist2Parts(len, REF11_FIST.k2));
  if (wp) g.translate(-wp.x, -wp.y, -wp.z);
  return g;
}
/** `?gloves=`: the free fist's knuckle plate, as the sword hand's (REF11_GLOVES: the same sizes), laid over the back of
 *  fist2's knuckle row (fistHand's frame: the arm down -Y, the back of the hand +X, the row across Z), its four bumps on
 *  it. */
function glovePlate(len, wp, GL, k) {
  const K2 = REF11_FIST.k2, P = GL.plate, B = GL.bump, y = -len - 0.084 * K2, x = 0.025 * K2 + GL.off;
  const g = mergeGeometries([
    sub(ellipsoidGeometry(P[2] * k, P[1] * k, P[0] * k, { widthSegs: 6, heightSegs: 8 }).translate(x, y, 0), 1),
    ...[0.031, 0.0105, -0.0105, -0.031].map((z, i) => sub(ellipsoidGeometry(B[2] * k, B[1] * k, B[0] * k, { widthSegs: 4, heightSegs: 6 }).translate(x + P[2] * 0.55 * k, y, z * K2), i & 1)),
  ]);
  if (wp) g.translate(-wp.x, -wp.y, -wp.z);
  return g;
}

/** A tube of cloth down a limb (from its joint at y = 0 to y = -len; a = 0 his front, as the inlays'): `folds` broad
 *  folds, each swelling over `per` rows to an overhang and tucked in under it (`amp` m deep; shallower by `comp` on the
 *  side away from `bend` (rad: the inside of the joint's bend) toward the end `compAt` (1: the far end, 0: the near)),
 *  their rings tilted and wandering (`wob` m), between radii r0 and r1 (+ `bulge` at the middle), tucked to `end` at its
 *  far end; `capTop` / `capBot` rows close it in a dome `capH` high (over a joint). Each fold: a lit ridge, an ink line
 *  under its overhang and a shadowed valley (aPart, as foldLines). Returns { g, rad(t, a) }. */
function clothTube(len, r0, r1, o = {}) {
  if (o.twist != null) return drapeTube(len, r0, r1, o);
  const { cols = 10, folds = 3, per = 4, amp = 0.012, bulge = 0, bend = 0, comp = 0.5, compAt = 1, wob = 0.005, tilt = 0.34, seed = 0, end = null, capTop = 0, capBot = 0, capH = 0.03 } = o;
  const rows = folds * per, R = capTop + rows + capBot, SH = [0, 0.6, 0.9, 1];
  const rad = (t, a) => {
    const base = lerp(r0, r1, t) + bulge * Math.sin(Math.PI * t);
    if (t >= 1 - 1e-6) return end ?? base;
    const u = t * folds, f = u - Math.floor(u), k = f * per, i0 = Math.min(per - 1, Math.floor(k)), sh = lerp(SH[i0 % SH.length], i0 + 1 < per ? SH[(i0 + 1) % SH.length] : 0, k - i0);
    const near = compAt ? t : 1 - t;
    // (each fold deep on one side and fading round the limb, the next one's deep side turned from it: overlapping
    // folds, not rings; even rings read as an armour's lames)
    const round = 0.5 + 0.5 * Math.sin(a + seed * 1.3 + Math.floor(u) * 2.3);
    return base + amp * sh * (0.3 + 0.7 * round) * (1 - comp * near * (0.5 - 0.5 * Math.cos(a - bend)));
  };
  const g = gridGeometry(cols, R, (s, tt, out) => {
    const a = s * Math.PI * 2, v = tt * R;
    let r, y;
    if (v < capTop) {
      const q = (v / capTop) * Math.PI * 0.5;
      r = rad(0, a) * Math.max(0.04, Math.sin(q));
      y = capH * Math.cos(q);
    } else if (v <= capTop + rows + 1e-6) {
      const t = Math.min(1, (v - capTop) / rows);
      r = rad(t, a);
      // (the folds run diagonally and unevenly spaced: each ring tilted `tilt` of a fold's height, its tilt turning
      // down the limb, the spacing wandering)
      const env = Math.sin(Math.PI * t);
      y = -len * (t + 0.04 * env * Math.sin(Math.PI * 2 * t * 1.4 + seed)) - (tilt * len / folds) * env * Math.sin(a + seed + 1.9 * t * folds) - wob * env * Math.sin(2 * a + seed);
    } else {
      const q = ((v - capTop - rows) / capBot) * Math.PI * 0.5;
      r = rad(1, a) * Math.max(0.04, Math.cos(q));
      y = -len - capH * Math.sin(q);
    }
    out[0] = Math.sin(a) * r;
    out[1] = y;
    out[2] = Math.cos(a) * r;
    out[3] = a * r0;
    out[4] = y;
  }, true);
  // the fold's shade: the valley round each tuck (the row under an overhang), the ridge lit
  const part = new Float32Array((cols + 1) * (R + 1));
  for (let j = 0; j <= R; j++) {
    const m = j - capTop, tuck = m > 0 && m < rows && m % per === 0;
    for (let i = 0; i <= cols; i++) part[j * (cols + 1) + i] = tuck ? 0.64 : m > 0 && m < rows && m % per === 1 ? 0.4 : 0.2;
  }
  g.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  return { g, rad };
}

/** clothTube with diagonal, angular folds (REF11_CLOTH `twist`): `folds` down the limb and `twist` starting round it (a
 *  helix), each a flat rise over `skew` of its height to an edge and a tuck under it (`round`: a rounder swell, the
 *  gathers over a boot), fading round the limb, shallower by `comp` on the side away from `bend` toward the end
 *  `compAt`; `rows` down it. The fold's shade (aPart): the rise lit toward its edge, the tuck under it dark. */
function drapeTube(len, r0, r1, o) {
  const { cols = 12, rows = 12, folds = 3, twist = 2, amp = 0.012, skew = 0.7, round = false, plane = 0.44, bulge = 0, bulgeP = 1, bend = 0, comp = 0.5, compAt = 1, seed = 0, end = null, capTop = 0, capBot = 0, capH = 0.03 } = o;
  const R = capTop + rows + capBot, TAU = Math.PI * 2;
  // where in its fold a point is (0 the top of a rise ... skew its edge ... 1 the end of the tuck), and which fold
  const phase = (t, a) => folds * t + (twist * a) / TAU + seed * 0.37 + 0.1 * Math.sin(a + seed * 2.1);
  const swell = (s) => {
    const w = s < skew ? s / skew : (1 - s) / (1 - skew);
    return round ? Math.sin(w * Math.PI * 0.5) : w;
  };
  const rad = (t, a) => {
    const base = lerp(r0, r1, t) + bulge * Math.sin(Math.PI * Math.pow(t, bulgeP));
    if (t >= 1 - 1e-6) return end ?? base;
    const ph = phase(t, a), s = ph - Math.floor(ph), near = compAt ? t : 1 - t;
    // (each fold fuller on one side, the next one's full side turned from it; the same point a turn on is `twist` folds
    // further, so the angle's rate makes the two agree)
    const part = 0.5 + 0.5 * Math.sin(a * (1 - (2.3 * twist) / TAU) + seed * 1.3 + Math.floor(ph) * 2.3);
    // (the folds grow in from the joint above and die out at the tuck below)
    const env = Math.min(1, t * 5) * Math.min(1, (1 - t) * 6);
    return base + amp * swell(s) * env * (0.4 + 0.6 * part) * (1 - comp * near * (0.5 - 0.5 * Math.cos(a - bend)));
  };
  const g = gridGeometry(cols, R, (s, tt, out) => {
    const a = s * TAU, v = tt * R;
    let r, y;
    if (v < capTop) {
      const q = (v / capTop) * Math.PI * 0.5;
      r = rad(0, a) * Math.max(0.04, Math.sin(q));
      y = capH * Math.cos(q);
    } else if (v <= capTop + rows + 1e-6) {
      const t = Math.min(1, (v - capTop) / rows);
      r = rad(t, a);
      y = -len * t;
    } else {
      const q = ((v - capTop - rows) / capBot) * Math.PI * 0.5;
      r = rad(1, a) * Math.max(0.04, Math.cos(q));
      y = -len - capH * Math.sin(q);
    }
    out[0] = Math.sin(a) * r;
    out[1] = y;
    out[2] = Math.cos(a) * r;
    out[3] = a * r0;
    out[4] = y;
  }, true);
  const part = new Float32Array((cols + 1) * (R + 1));
  for (let j = 0; j <= R; j++) {
    const m = j - capTop;
    for (let i = 0; i <= cols; i++) {
      let f = plane;
      if (m > 0 && m < rows) {
        const t = m / rows, ph = phase(t, (i / cols) * TAU), s = ph - Math.floor(ph);
        f = s < skew ? lerp(plane, 0.03, s / skew) : lerp(0.9, plane, (s - skew) / (1 - skew));
      }
      part[j * (cols + 1) + i] = f;
    }
  }
  g.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  return { g, rad };
}

/** The sword hand round the grip (`?swordHand=`). Sword space (the grip along Z through the origin, the blade +Z, the
 *  edges ±X, the flats ±Y). The rig ends the forearm AT the grip's centre, coming in from the pommel's side (the wrist
 *  → elbow line in sword space, measured standing, in the fight stance and running: about (0.27, 0.52, -0.81), 35 - 45°
 *  off the grip's line, its azimuth 50 - 88°), so the hand is laid out in that frame: `D` toward the wrist, `N` the
 *  back of the hand (Z × D: outward, away from his thigh, standing), `Wp` the wrist's side square to the grip, `Zh` the
 *  hand's width (toward the index finger). Parts: four finger rolls round the grip (shorter along it than gripFist's,
 *  so the leather shows between the index finger and the guard and below the little finger), the knuckle row standing
 *  off the corner of the back of the hand, the back of the hand a plate from the knuckles to the wrist, the palm under
 *  it, the thumb from the palm's index side round the grip onto the index and middle fingers. `k` the size (BODY.hand
 *  1.12 = these numbers). Returns geometry lists. */
const GH_D = new THREE.Vector3(0.27, 0.52, -0.81).normalize();
const GH_Z = new THREE.Vector3(0, 0, 1);
const GH_N = new THREE.Vector3().crossVectors(GH_Z, GH_D).normalize();
const GH_WP = new THREE.Vector3().crossVectors(GH_N, GH_Z).normalize();
const GH_ZH = new THREE.Vector3().crossVectors(GH_D, GH_N).normalize();
/** g's local X, Y, Z laid along the orthonormal X, Y, Z (right-handed), its origin moved to `at`. */
function ghPlace(g, X, Y, Z, at) {
  return g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(at));
}
/** A point in the hand's frame: d along D, n along N, w along Wp, z along the grip. */
const ghAt = (k, d = 0, n = 0, w = 0, z = 0) => new THREE.Vector3().addScaledVector(GH_D, d * k).addScaledVector(GH_N, n * k).addScaledVector(GH_WP, w * k).addScaledVector(GH_Z, z * k);
export function gripHand(k0, D = GH_D) {
  // (`D`: the wrist's side in sword space, when the forearm comes in another way: gear/tripo.js TRIPO_FIST)
  const N = D === GH_D ? GH_N : new THREE.Vector3().crossVectors(GH_Z, D).normalize();
  const WP = D === GH_D ? GH_WP : new THREE.Vector3().crossVectors(N, GH_Z).normalize();
  const ZH = D === GH_D ? GH_ZH : new THREE.Vector3().crossVectors(D, N).normalize();
  const ghAt = (k, d = 0, n = 0, w = 0, z = 0) => new THREE.Vector3().addScaledVector(D, d * k).addScaledVector(N, n * k).addScaledVector(WP, w * k).addScaledVector(GH_Z, z * k);
  const k = (k0 / 1.12) * 1.06, Z4 = [-0.035, -0.0115, 0.0115, 0.035];
  const fingers = [], knuckles = [];
  Z4.forEach((z, i) => {
    const r = 1 + 0.035 * i; // (the index finger the thickest)
    fingers.push(sub(ghPlace(ellipsoidGeometry(0.035 * r * k, 0.037 * r * k, 0.0162 * k, { widthSegs: 12, heightSegs: 6 }), WP, N, GH_Z, ghAt(k, 0, 0.004, -0.002, z)), i & 1));
    knuckles.push(sub(ghPlace(ellipsoidGeometry(0.0135 * k, 0.0115 * k, 0.0112 * k, { widthSegs: 7, heightSegs: 5 }), WP, N, GH_Z, ghAt(k, 0, 0.037, -0.013, z)), (i + 1) & 1));
  });
  // the back of the hand: a plate from the knuckles to the wrist, flat across the back
  const back = sub(ghPlace(ellipsoidGeometry(0.038 * k, 0.016 * k, 0.046 * k, { widthSegs: 10, heightSegs: 6 }), D, N, ZH, ghAt(k, 0.03, 0.02)), 0);
  // the palm under it (the heel of the hand over the grip's pommel end)
  const palm = sub(ghPlace(ellipsoidGeometry(0.03 * k, 0.02 * k, 0.04 * k, { widthSegs: 10, heightSegs: 6 }), D, N, ZH, ghAt(k, 0.03, -0.006)), 1);
  // the thumb: from the palm's index side, round the grip's front onto the index and middle fingers
  const t0 = ghAt(k, 0.036, -0.02).addScaledVector(ZH, 0.03 * k), t1 = ghAt(k, 0, -0.036, -0.006, 0.022);
  const tx = new THREE.Vector3().subVectors(t1, t0), L = tx.length();
  tx.normalize();
  const ty = new THREE.Vector3().crossVectors(N, tx).normalize(), tz = new THREE.Vector3().crossVectors(tx, ty);
  const thumb = sub(ghPlace(ellipsoidGeometry(L * 0.62, 0.0135 * k, 0.0145 * k, { widthSegs: 8, heightSegs: 5 }), tx, ty, tz, t0.clone().lerp(t1, 0.55)), 1);
  return { fingers, knuckles, back, palm, thumb };
}

function buildArms(ctx) {
  const { arms, sword, M, DIM, BODY, mesh } = ctx;
  const [ua0, ua1] = BODY.upperArm, [fa0, fa1] = BODY.foreArm, HK = BODY.hand;
  const steel = M.spike;
  const GL = REF11_GLOVES, SWH = GL ? 'g' : REF11_SWORD_HAND;
  const BH = REF11_FIT_ON ? BARE : null;
  if (BH) {
    // (`?bareHands=`: the bare hand round the grip: four fingers, the palm, the back of the hand, the thumb over the
    // front, the knuckle row (a line between each, the art pass's), in the muted skin)
    const F = gripHand(HK);
    mesh(sword, mergeGeometries([...F.fingers, F.palm, F.thumb, F.back, ...F.knuckles]), M.bareSkin);
  } else if (GL) {
    // (`?gloves=`: the hand round the grip in the charcoal glove, the back of the hand with it; across the knuckle row one
    // compact plate in the bracer's steel, its four bumps on it: the silver ends at the knuckles)
    const F = gripHand(HK), k = (HK / 1.12) * 1.06;
    mesh(sword, mergeGeometries([...F.fingers, F.palm, F.thumb, F.back]), M[GL.hand]);
    const at = ghAt(k, 0, 0.037 + GL.off, -0.013, 0), P = GL.plate, B = GL.bump;
    mesh(sword, mergeGeometries([
      sub(ghPlace(ellipsoidGeometry(P[1] * k, P[2] * k, P[0] * k, { widthSegs: 8, heightSegs: 6 }), GH_WP, GH_N, GH_Z, at), 1),
      ...[-0.035, -0.0115, 0.0115, 0.035].map((z, i) => sub(ghPlace(ellipsoidGeometry(B[1] * k, B[2] * k, B[0] * k, { widthSegs: 6, heightSegs: 4 }), GH_WP, GH_N, GH_Z, ghAt(k, 0, 0.037 + GL.off + P[2] * 0.55, -0.013, z)), i & 1)),
    ]), M[GL.plateMat]);
  } else if (REF11_SWORD_HAND !== '0') {
    // (`?swordHand=`: a hand round the grip, REF11_SWORD_HAND)
    const F = gripHand(HK);
    if (REF11_SWORD_HAND === 'b') {
      // (b: a dark cloth glove, the sleeve's, round the grip under the silver: the back of the hand a plate, the knuckles in
      // the brightest silver, so the fingers wrapping the grip read dark against the bright bracer and plate)
      mesh(sword, mergeGeometries([...F.fingers, F.palm, F.thumb]), M.coat);
      mesh(sword, mergeGeometries(F.knuckles), M.bevel);
      mesh(sword, F.back, steel);
    } else {
      mesh(sword, mergeGeometries([...F.fingers, F.back, F.palm, F.thumb]), steel);
      mesh(sword, mergeGeometries(F.knuckles), M.bevel);
    }
  } else {
    // the sword hand: an armoured fist round the grip
    const F = gripFist(HK);
    mesh(sword, mergeGeometries([F.fingers, F.thumb, F.ridge]), steel);
  }
  // (`?gloves=`: the band at the wrist, over the silver's end `off` m above the forearm's)
  const gloveWrist = (fore, off) => {
    const fa1 = BODY.foreArm[1];
    mesh(fore, limb({ length: GL.cuff, r0: fa1 + GL.cuffR[0], r1: fa1 + GL.cuffR[1], radial: 12, rings: 2, capSegs: 1 }).translate(0, -DIM.foreArm + off + 0.008, 0), M[GL.cuffMat]);
  };
  const cuffY = -(DIM.foreArm - 0.17); // where the gauntlet's bracer begins on the forearm
  const SL = REF11_FIT.sleeve; // (the sleeves' fit: the fitted mantle)
  for (const side of [-1, 1]) {
    const { upper, fore } = arms[side < 0 ? 'R' : 'L'];
    if (REF11_FIT_ON) {
      // the cloth sleeve (REF11_CLOTH): three broad folds down the upper arm, compressed inside the elbow, two on the
      // forearm, the last gathered over the bracer's top; the shoulder cap under the mantle
      const CU = REF11_CLOTH.upper, CF = REF11_CLOTH.fore, rBr = lerp(fa0, fa1, -cuffY / DIM.foreArm) + SL.bracer + 0.004;
      mesh(upper, mergeGeometries([
        clothTube(DIM.upperArm, ua0 + CU.r[0], ua1 + CU.r[1], { ...CU, bend: 0, comp: 0.5, compAt: 1, seed: side, capBot: 2, capH: 0.03 }).g,
        foldLines(ellipsoidGeometry(...BODY.deltoid.map((v) => v + SL.cap), { widthSegs: 10, heightSegs: 6 }).translate(side * 0.008, SL.capY, 0), () => CU.plane),
      ]), M[REF11_FIT.cloth]);
      if (BH) {
        // (`?bareHands=`: the sleeve on to the wrist, its folds bunched and fuller above a narrow scuffed cuff; no bracer)
        const yC = -DIM.foreArm + (side < 0 ? BH.swEnd : BH.end), L = -yC - BH.cuffH * 0.6, rC = fa1 + BH.cuffR;
        mesh(fore, clothTube(L, fa0 + CF.r[0], fa1 + BH.full, { ...CF, folds: BH.folds, twist: 2, amp: BH.amp, rows: 14, bend: 0, comp: 0.35, compAt: 0, seed: 5 + side * 2, end: rC + 0.004, capTop: 2, capH: 0.028 }).g, M[REF11_FIT.cloth]);
        mesh(fore, foldLines(limb({ length: BH.cuffH, r0: rC + 0.002, r1: rC, radial: 14, rings: 3, capSegs: 1 }), (x, y) => 0.32 + 0.22 * Math.sin(y * 160 + x * 55) * Math.sin(x * 23 - y * 40)), M.pants, 0, yC + BH.cuffH, 0);
        continue;
      }
      mesh(fore, clothTube(-cuffY + 0.02, fa0 + CF.r[0], lerp(fa0, fa1, 0.5) + CF.r[1], { ...CF, bend: 0, comp: 0.5, compAt: 0, seed: 2 + side, end: rBr + CF.end, capTop: 2, capH: 0.028 }).g, M[REF11_FIT.cloth]);
    } else {
    // the loose sleeve: fuller than the arm, gathered at the elbow, a wide cuff over the bracer's top
    mesh(upper, mergeGeometries([
      sub(limb({ length: DIM.upperArm, r0: ua0 + SL.upper[0], r1: ua1 + SL.upper[1], bulge: SL.upper[2] }), 1),
      sub(ellipsoidGeometry(...BODY.deltoid.map((v) => v + SL.cap), { widthSegs: 12, heightSegs: 8 }).translate(side * 0.008, SL.capY, 0), 1),
      sub(ellipsoidGeometry(ua1 + SL.elbow[0], ua1 + SL.elbow[1], ua1 + SL.elbow[2], { widthSegs: 10, heightSegs: 6 }).translate(0, -DIM.upperArm, -0.004), 1),
    ]), M[REF11_FIT.cloth]);
    mesh(fore, sub(limb({ length: -cuffY + 0.03, r0: fa0 + SL.fore[0], r1: lerp(fa0, fa1, 0.5) + SL.fore[1], radial: 12, rings: 4 }), 1), M[REF11_FIT.cloth]);
    }
    // the bracer: plated silver from the sleeve's cuff to the wrist, three lames' edges round it
    const rB = (y) => lerp(fa0, fa1, -y / DIM.foreArm) + SL.bracer;
    // (`?swordHand=`: the sword arm's bracer ends 10 cm short of the grip's centre, its lames closer, so a dark wrist and
    // the hand fit between it and the grip)
    const swH = side < 0 && SWH !== '0';
    const yE = -DIM.foreArm + (swH ? 0.1 : 0.04), BR = GL?.bracer ?? 'full';
    if (BR === 'full') {
      mesh(fore, limb({ length: DIM.foreArm + cuffY - (swH ? 0.1 : 0.04), r0: rB(cuffY) + 0.004, r1: fa1 + 0.01, radial: 12, rings: 3 }), steel, 0, cuffY, 0);
      mesh(fore, mergeGeometries((swH ? [0, 0.025, 0.05] : [0, 0.045, 0.09]).map((d) => bandGeometry(rB(cuffY - d) + 0.006, rB(cuffY - d) + 0.006, 0.006, 14).translate(0, cuffY - 0.012 - d, 0))), M.bevel);
    } else {
      // (`?gloves=` b - d: the silver no higher than its own part, the forearm above it wrapped in the sleeve's dark cloth,
      // fitted, a fold line across it now and then)
      const yS = BR === 'short' ? yE + GL.gaunt : BR === 'half' ? cuffY - GL.trim : yE;
      if (yS < cuffY) mesh(fore, foldLines(limb({ length: cuffY - yS, r0: rB(cuffY), r1: rB(yS) + 0.002, radial: 12, rings: 4 }), (x, y) => 0.3 + 0.25 * Math.sin(y * 70 + x * 40)), M[REF11_FIT.cloth], 0, cuffY, 0);
      if (yS > yE) {
        // the silver: a short gauntlet's cuff, flaring a little at its top (c), or the bracer's lower part (d)
        const fl = BR === 'short' ? 0.006 : 0;
        mesh(fore, limb({ length: yS - yE, r0: rB(yS) + 0.004 + fl, r1: fa1 + 0.01, radial: 12, rings: 3 }), steel, 0, yS, 0);
        mesh(fore, mergeGeometries((BR === 'short' ? [0] : [0, 0.03]).map((d) => bandGeometry(rB(yS - d) + 0.006 + fl, rB(yS - d) + 0.006 + fl, 0.006, 14).translate(0, yS - 0.008 - d, 0))), M.bevel);
      }
    }
  }
  // the sword hand's plated wrist and the back of the hand, meeting the fist on the grip
  if (BH) {
    /* the sleeve's cuff is the wrist */
  } else if (GL) {
    // (`?gloves=`: the cuff, the sleeve's dark cloth from the bracer's end to the glove, as the free hand's)
    gloveWrist(arms.R.fore, 0.1);
  } else if (REF11_SWORD_HAND !== '0') {
    // (`?swordHand=`: the wrist in the sleeve's dark cloth from the bracer's end to the back of the hand (gripHand, on
    // the grip), narrower than both, so the hand reads apart from the arm)
    mesh(arms.R.fore, limb({ length: 0.045, r0: fa1 - 0.006, r1: fa1 - 0.009, radial: 12, rings: 2, capSegs: 1 }).translate(0, -DIM.foreArm + 0.1, 0), M.coat);
  } else {
  mesh(arms.R.fore, mergeGeometries([
    limb({ length: 0.05, r0: fa1 + 0.004, r1: fa1 + 0.006, radial: 8, rings: 2, capSegs: 1 }).translate(0, -DIM.foreArm + 0.07, 0),
    ellipsoidGeometry(0.036 * HK, 0.042 * HK, 0.044 * HK, { widthSegs: 10, heightSegs: 6 }).translate(0, -DIM.foreArm + 0.022, 0.004),
  ]), steel);
  }
  const out = buildFreeHand(ctx, steel);
  const open = out.offHand?.open;
  if (open) {
    open.geometry.dispose();
    const wp = arms.L.wrist?.position, len = DIM.foreArm - 0.03;
    if (BH) {
      // (`?bareHands=`: the bare closed fist, fist2's: the knuckle row, the fingers folded under, the thumb off the front;
      // turned and cocked out on its own wrist, fixed, under whatever the wrist does)
      const g = mergeGeometries(fist2Parts(len, REF11_FIST.k2 * BH.k));
      if (wp) g.translate(-wp.x, -wp.y, -wp.z);
      open.geometry = g;
      open.material = M.bareSkin;
      open.rotation.set(BH.dev * D2R11, BH.tw * D2R11, 0, 'YXZ');
    } else {
      open.geometry = gauntletHand(len, wp);
      // (the brightest silver for `bright`: the hand apart from the bracer by its tone too)
      if (REF11_GLOVE === 'bright') open.material = M.bevel;
      if (GL) {
        // (`?gloves=`: the fist in the glove, the same plate across its knuckle row as the sword hand's, on the hand's
        // own joint so it goes where the hand goes)
        open.geometry.dispose();
        open.geometry = gloveFist(len, wp);
        open.material = M[GL.hand];
        mesh(open, glovePlate(len, wp, GL, (HK / 1.12) * 1.06), M[GL.plateMat]);
      }
    }
  }
  const grip = out.offHand?.grip;
  if (grip && BH) {
    // (`?bareHands=`: the bare hand closed on the grip under the sword hand (two-handed, the fight hold): gripFist's rolls,
    // thumb and the back of the hand)
    const F = gripFist(HK);
    grip.geometry.dispose();
    grip.geometry = mergeGeometries([F.fingers, F.thumb, F.ridge]).translate(0, 0, -DIM.offGrip);
    grip.material = M.bareSkin;
    const fg = out.offHand?.fingers;
    if (fg) fg.material = M.bareSkin;
  } else if (GL && grip) {
    // (`?gloves=`: the free hand closed on the grip under the sword hand (two-handed, the fight hold) in the glove too:
    // gripFist's rolls and thumb in the glove, its knuckle ridge the same plate, its bumps over the rolls)
    const F = gripFist(HK), k = (HK / 1.12) * 1.06, P = GL.plate, B = GL.bump, x = 0.036 * HK + GL.off;
    grip.geometry.dispose();
    grip.geometry = mergeGeometries([F.fingers, F.thumb]).translate(0, 0, -DIM.offGrip);
    grip.material = M[GL.hand];
    mesh(grip, mergeGeometries([
      sub(ellipsoidGeometry(P[2] * k, P[1] * k, P[0] * k, { widthSegs: 6, heightSegs: 8 }).translate(x, 0, 0.006), 1),
      ...[0, 1, 2, 3].map((i) => sub(ellipsoidGeometry(B[2] * k, B[1] * k, B[0] * k, { widthSegs: 4, heightSegs: 6 }).translate(x + P[2] * 0.55 * k, 0, (-0.034 + i * 0.0235) * HK + 0.006), i & 1)),
    ]).translate(0, 0, -DIM.offGrip), M[GL.plateMat]);
    const fg = out.offHand?.fingers;
    if (fg) fg.material = M[GL.hand];
  }
  // the dark wrist (the new gloves): a band of the sleeve's cloth over the bracer's last few cm, on the forearm (it
  // stays when the hand takes the grip; one mesh with the sleeve)
  if (BH) {
    /* the sleeve's cuff is the wrist */
  } else if (GL) {
    // (`?gloves=`: the cuff as the sword hand's, the same height)
    gloveWrist(arms.L.fore, 0.04);
  } else if (REF11_GLOVE === 'fist2' || REF11_GLOVE === 'paddle' || REF11_GLOVE === 'bright') {
    const W = REF11_WRIST, fa1 = BODY.foreArm[1];
    // (the free hand's only: the sword hand's plated wrist stays as it was)
    mesh(arms.L.fore, limb({ length: W.h, r0: fa1 + W.r, r1: fa1 + W.r, radial: 12, rings: 2, capSegs: 1 }).translate(0, -DIM.foreArm + 0.03 + W.h, 0), M.coat);
  }
  return out;
}

// ---------------------------------------------------------------- legs: trousers, silver boots
/** The knight boots (the eleventh pass, the owner: "make his shoes into boots and make it silver up to the next line
 *  near his foot to make it look knight boots ... epic and cool"; the looser trousers of the tenth pass had covered the
 *  greaves but for the feet): on the shin joint (y from the knee, m) a greave from a flared cuff under the knee to the
 *  ankle (`top`, `cuff` the radius added at the cuff, `ankle` at the ankle, `calf` its swell), a bright rim on the cuff,
 *  a knee cop over the knee with a point rising from it, a pointed plate up the shin's front with a ridge down it,
 *  lames at the ankle; the foot in plate with lames over the instep and a capped toe. The trousers end tucked into it. */
// (the owner, 2026-11-29: "shorten the boots height a bit. right now it looks like the boots come up to gcd's knees":
// the greave starts 16 cm under the knee (was 7.5), the shin's ridge with it (`ridge`: its place under the top and its
// length), and the knee cop is gone (`knee`); `?boots=knee` the boots as before)
const REF11_BOOT_KNEE = (() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('boots') === 'knee';
  } catch {
    return false;
  }
})();
export const REF11_BOOT = REF11_BOOT_KNEE
  ? { top: -0.075, cuff: 0.03, ankle: 0.017, calf: 0.012, lames: [0.13, 0.095, 0.06], instep: [-0.01, 0.03, 0.07], ridge: [0.17, 0.15], knee: true }
  : { top: -0.16, cuff: 0.024, ankle: 0.017, calf: 0.008, lames: [0.13, 0.095, 0.06], instep: [-0.01, 0.03, 0.07], ridge: [0.1, 0.1], knee: false };
function buildLegs({ pelvis, legs, M, DIM, BODY, mesh }) {
  {
    const [hx, hy, hz] = BODY.hips.r;
    // (the twelfth pass, the owner: "the pants are way too black still. add some texture and match it with the cloak
    // color": the trousers, the hips and the short skirts are the cloak's own cloth (`coat`: its colour, its letters,
    // and its brightness at the game camera, where the trousers' part kept 35 %), the creases kept)
    mesh(pelvis, orient.up(ellipsoidGeometry(hx, hz, hy)), M.coat, ...BODY.hips.c);
  }
  const [th0, th1, thB] = BODY.thigh, [sh0, sh1, shB] = BODY.shin, F = BODY.foot, B = REF11_BOOT;
  const rS = (y) => lerp(sh0, sh1, -y / DIM.shin) + shB * Math.sin(Math.PI * Math.min(1, -y / DIM.shin));
  // (the trousers' creases: soft diagonal folds, deeper at the knee, so the legs are not one flat black)
  const crease = (x, y, z, u) => 0.5 + 0.55 * Math.sin(u * 26 + y * 9) + 0.25 * Math.sin(u * 61 - y * 17);
  for (const side of [-1, 1]) {
    const { thigh, shin, foot } = legs[side < 0 ? 'R' : 'L'];
    // (looser trousers, the tenth pass: "some loose trouser volume so the legs don't look so thin"), creased, the shin
    // part short: it ends inside the boot's cuff
    // (the loose trousers, REF11_CLOTH: three broad folds down a fuller thigh, compressed behind the knee; the inlays
    // ride just over the folds' crests)
    const CT = REF11_CLOTH.thigh;
    if (REF11_FIT_ON) mesh(thigh, clothTube(DIM.thigh, th0 + CT.r[0], th1 + CT.r[1], { ...CT, bulge: thB + CT.bulge, bend: Math.PI, comp: 0.5, compAt: 1, seed: 4 + side, capTop: 2, capBot: 2, capH: 0.035 }).g, M.coat);
    else mesh(thigh, foldLines(limb({ length: DIM.thigh, r0: th0 + 0.02, r1: th1 + 0.022, bulge: thB + 0.016 }), crease), M.coat);
    // (the white inlays down the trousers, `?inlay=1`: REF11_INLAY, mirrored for the right leg; gone with `?pantLines=0`)
    if (REF11_INLAY_ON && REF11_PANT_LINES) {
      const I = REF11_INLAY, rT = (b) => {
        const t = Math.min(1, Math.max(0, b / DIM.thigh));
        if (REF11_FIT_ON) return lerp(th0 + CT.r[0], th1 + CT.r[1], t) + Math.sin(Math.PI * t) * (thB + CT.bulge) + CT.amp + I.off;
        return lerp(th0 + 0.02, th1 + 0.022, t) + Math.sin(Math.PI * t) * (thB + 0.016) + I.off;
      };
      const put = (a, b, o) => {
        const r = rT(b);
        o[0] = Math.sin(a) * r;
        o[1] = -b;
        o[2] = Math.cos(a) * r;
      };
      // (their fold shade just under a line: the clasp's crystal alone takes the inlay cloth's lift, REF11_CLASP.lit)
      mesh(thigh, foldLines(mergeGeometries(I.thigh.map((P) => inlayLine(P.map(([b, a]) => [a * side, b]), put, rT, I.w))), () => 0.45), M.inlay);
    }
    // (below the knee: two folds, the lower gathered over the boot's cuff)
    const CS = REF11_CLOTH.shin;
    if (REF11_FIT_ON) mesh(shin, clothTube(-B.top + 0.02, sh0 + CS.r[0], rS(B.top) + B.cuff + CS.r[1], { ...CS, bend: Math.PI, comp: 0.4, compAt: 0, seed: 7 + side, end: rS(B.top) + B.cuff + CS.end, capTop: 2, capH: 0.035 }).g, M.coat);
    else mesh(shin, foldLines(limb({ length: -B.top + 0.04, r0: sh0 + 0.016, r1: rS(B.top) + B.cuff - 0.006, radial: 12, rings: 2 }), crease), M.coat, 0, -0.005, 0);
    // the greave: a flared cuff under the knee, the calf's swell, down to the ankle
    const gl = DIM.shin + B.top - 0.008, rG = (y) => lerp(rS(B.top) + B.cuff, sh1 + B.ankle, (B.top - y) / gl) + B.calf * Math.sin(Math.PI * Math.min(1, (B.top - y) / gl));
    mesh(shin, sub(limb({ length: gl, r0: rS(B.top) + B.cuff, r1: sh1 + B.ankle, bulge: B.calf, radial: 14, rings: 5 }), 1), M.spike, 0, B.top, 0);
    // its bright rim, the ridge down the shin, the pointed plate rising to the knee, the ankle's lames
    mesh(shin, mergeGeometries([
      bandGeometry(rS(B.top) + B.cuff + 0.005, rS(B.top) + B.cuff + 0.005, 0.012, 18).translate(0, B.top - 0.004, 0),
      kiteGeometry(0.01, B.ridge[1], 0.007).translate(0, B.top - B.ridge[0], rG(B.top - B.ridge[0]) + 0.003),
      ...B.lames.map((d) => arcPlate(-DIM.shin + d, -DIM.shin + d - 0.009, rG(-DIM.shin + d) + 0.005, rG(-DIM.shin + d) + 0.005, 0, 1.7, 8)),
    ]), M.bevel);
    mesh(shin, kiteGeometry(0.052, 0.085, 0.014, { zNeg: 0.4 }).translate(0, B.top + 0.012, rG(B.top) + 0.006), M.spike);
    // the knee cop: a rounded plate over the knee, a point rising from it up the thigh's front, a rim (`?boots=knee`)
    if (B.knee) mesh(shin, mergeGeometries([
      sub(ellipsoidGeometry(0.058, 0.052, 0.036, { widthSegs: 10, heightSegs: 6 }).translate(0, -0.01, sh0 + 0.03), 1),
      kiteGeometry(0.03, 0.05, 0.01, { zNeg: 0.4 }).translate(0, 0.05, sh0 + 0.04),
    ]), M.spike);
    if (B.knee) mesh(shin, bandGeometry(0.058, 0.04, 0.006, 12).rotateX(Math.PI / 2).translate(0, -0.012, sh0 + 0.052), M.bevel);
    // the sabaton: the foot in plate, the instep plate, the toe cap and the heel; lames over the instep (bright rings
    // across the foot); the sole's welt
    mesh(foot, mergeGeometries([
      ellipsoidGeometry(F.r[0] + 0.008, F.r[1] + 0.006, F.r[2] + 0.008, { widthSegs: 10, heightSegs: 6 }).translate(...F.c),
      sub(ellipsoidGeometry(0.05, 0.026, 0.05, { widthSegs: 8, heightSegs: 4 }).translate(0, F.c[1] + F.r[1] - 0.01, 0.07), 1),
      sub(boxGeometry(0.068, 0.04, 0.056, 0, -0.05, -0.062), 1),
    ]), M.spike);
    mesh(foot, mergeGeometries(B.instep.map((z) => bandGeometry(F.r[0] + 0.012, F.r[1] + 0.01, 0.006, 14).rotateX(Math.PI / 2).translate(F.c[0], F.c[1] + 0.004, F.c[2] + z))), M.bevel);
    mesh(foot, ellipsoidGeometry(F.r[0] + 0.012, 0.008, F.r[2] + 0.012, { widthSegs: 14, heightSegs: 3 }), M.welt, 0, -0.062, F.c[2]);
  }
}

// ---------------------------------------------------------------- waist: the layered skirts
/** The tunic's skirts on the pelvis (panelSkirt): short and fitted, to above the knee, in the cloak's cloth with the
 *  trousers (`mat` 'coat', the twelfth pass), plain hems, slow to swing and barely fluttering (`lagK`, `flutK`: anim.js _coat), so only the
 *  cloak flows (the owner, 2026-11-28: "when i'm running left the bottom layer looks like another layer of the
 *  cloak": they were long, black and swung like it). */
export const REF11_PANELS = [
  // the front robe panels (the tenth pass, the owner: "the missing overlapping front robe panels beneath the belt, over
  // the trousers ... broad angled shapes tapering toward the knees, with an opening between the legs ... darker
  // fabric, cleaner edges, less movement, and no pale tattered hem"): the tunic's own black, overlapping at the belt,
  // narrowing to the knee with the hem slanting up toward the opening, clean (`jag`), slow (`lagK`, `flutK`). (The
  // twelfth pass: in the cloak's cloth with the trousers, "too black still"; the silver-grey edge down the opening
  // keeps them apart from it.)
  { az: 0.44, w: [0.21, 0.22, 0.15], len: [0.28, 0.3], strips: [], fork: [], out: 0.012, flare: 0.06, cone: 0.11, skew: -1, slant: 0.08, jag: 0.002, mat: 'coat', lagK: 0.3, flutK: 0.1, edge: 1 },
  { az: -0.44, w: [0.21, 0.22, 0.15], len: [0.28, 0.3], strips: [], fork: [], out: 0.016, flare: 0.06, cone: 0.11, skew: 1, slant: 0.08, jag: 0.002, mat: 'coat', lagK: 0.3, flutK: 0.1, edge: -1 },
  { az: 1.35, w: [0.15, 0.18, 0.21], len: [0.24, 0.15], strips: [], fork: [], out: 0, flare: 0.08, cone: 0.12, jag: 0.006, mat: 'coat', lagK: 0.45, flutK: 0.25 },
  { az: -1.35, w: [0.15, 0.18, 0.21], len: [0.24, 0.15], strips: [], fork: [], out: 0, flare: 0.08, cone: 0.12, jag: 0.006, mat: 'coat', lagK: 0.45, flutK: 0.25 },
  { az: 2.6, w: [0.16, 0.19, 0.22], len: [0.22, 0.12], strips: [], fork: [], out: 0.004, flare: 0.08, cone: 0.12, jag: 0.006, mat: 'coat', lagK: 0.45, flutK: 0.25 },
  { az: -2.6, w: [0.16, 0.19, 0.22], len: [0.22, 0.12], strips: [], fork: [], out: 0.004, flare: 0.08, cone: 0.12, jag: 0.006, mat: 'coat', lagK: 0.45, flutK: 0.25 },
];

function buildSkirt(ctx) {
  // (the white inlays' dashes on the two front robe panels, `?inlay=1`: REF11_INLAY.dash, mirrored by the edge side)
  // (in the robe's silver-grey edge cloth, `piping`, on the joints its edge is on: one mesh with it, and quieter than the
  // chest's and the trousers' white, as the owner asked of the panels)
  const P = REF11_INLAY_ON && REF11_PANT_LINES ? REF11_PANELS.map((Pn) => (Pn.edge ? { ...Pn, inlay: { mat: 'piping', off: REF11_INLAY.off, dashes: REF11_INLAY.dash } } : Pn)) : REF11_PANELS;
  // (`?pantLines=0`: no silver edge down the opening either; the panels keep the coat's cloth)
  // (`?belt=`: hung from under the lowered belt, their upper halves as much shorter, so their hems stay)
  const Q0 = REF11_PANT_LINES_MODE === '0' ? P.map((Pn) => (Pn.edge ? { ...Pn, edge: 0 } : Pn)) : P;
  // (`?waist=`: the skirts' lower halves longer, their hems lower down the thigh)
  const Q = REF11_SKIRT_LONG > 0 ? Q0.map((Pn) => ({ ...Pn, len: [Pn.len[0], Pn.len[1] + REF11_SKIRT_LONG] })) : Q0;
  if (!(REF11_BELT > 0)) return panelSkirt(ctx, Q, { seed: 11 });
  return panelSkirt({ ...ctx, DIM: { ...ctx.DIM, coatY: ctx.DIM.coatY - REF11_BELT } }, Q.map((Pn) => ({ ...Pn, len: [Math.max(0.08, Pn.len[0] - REF11_BELT), Pn.len[1]] })), { seed: 11 });
}

// ---------------------------------------------------------------- back: the tiered mantle, the clasp, the long cloak
/** The cloak (hangSheet, on the chest): ONE connected drape (the owner, 2026-11-28: "i dont want the cloak to be like
 *  feathers from mid to bottom and should be one connected cloak"; in a run its panels had swung apart and opened a
 *  gap). Three sheets on one cone (the side sheets' roots on the middle one's circle at ±`side` rad, a centimetre
 *  out, the same curve, flare and `out`), the side sheets FOLLOWING the middle one's springs (`follow`: anim.js copies
 *  its swing), so the three move as one cloth and the overlaps never open; its roots high under the mantle, so it
 *  runs on from the hood and the mantle (it had begun below the mantle's edge at the sides, apart from them); the
 *  side sheets narrow and close to his back (the cloak was too wide; the arms swung into it). Soft pleats (`pleat`,
 *  `foldK`: the deep ones read as strips, feathers); black, a dusk step from `fadeFrom` of the lower sheet (`collar`,
 *  the coat's own ink part: no line where it turns), the worn lavender from `hemFrom` along a gently torn line. Its
 *  hem is cut into a few broad torn points (REF11_POINTS), part of the sheet (they move with it). The upper segment is
 *  the stiffer and trails less, the lower the freer (`stiff`, `lagS`: anim.js). `inMax`: the roots held a little out,
 *  the lower halves free to wrap in so a roll lifts them off the grass (`floor`). Its life when he stands is the
 *  presence's sway (presence.js, on by default for this look: a slow swell and the wind on the hem). */
// (the owner, 2026-11-28, the seventh pass: "the cape is still not aligned with the end of the hood": the cloak's top
// stood 7 cm inside the hood's rim and the mantle flared out under the rim like a ruff. The cloak now hangs from just
// under the rim (its root at the rim's own height and depth, its cone's curve the rim's), the mantle's top tier lies on
// the rim, and the mantle's lowest edge meets the cloak at his back: hood, mantle and cloak one line. The side sheets
// are back at their width ("add the removed cloak parts on the left and the right"), on the rim's tighter curve.)
// (the eighth pass, the owner: "the cape is too short on the width ... the arms should be partially covered from the
// width of the cloak and make it a little longer": a flatter, wider curve (radius 0.256 through the rim's back, its
// centre further forward) so the side sheets pass BEHIND the arms and wrap round their outer side, the cloak's
// edges out past the arms from behind; 2 cm longer, the lower half swinging in no more than 0.22 rad)
// (the fitted mantle, REF11_FIT: from under the mantle's lower edge at his shoulder blades (1.36 m; it hung from the
// hood's rim at 1.47, one straight line from the hood to the hem), 5 cm off his back; `len` the sheets' halves, the hem
// where it was)
export const REF11_CLOAK = REF11_FIT_ON ? { y: 0.135, z: -0.156, R: 0.25, side: 0.74, len: [0.44, 0.4], lenS: [0.44, 0.38] } : { y: 0.247, z: -0.215, R: 0.256, side: 0.85 };
/** How the cloak moves at a run (the twelfth pass, the owner: "something about the side run cloak lifting and animation
 *  i don't like"; measured at 4.6 m/s, the eleventh pass's upper half trailed 24 degrees and its lower half only 12
 *  more, nearly still: one board from the hood to the hem, a bird's folded wings in profile). `?runCloak=`:
 *  `hang` (default) a heavy cloak: both halves trail far less, it hangs down his back and swings, its hem lifting and
 *  dropping with the run; `billow` the upper half on his back, the lower flaring from the hips and billowing; `old` the
 *  eleventh pass's. `lagS` the halves' trail, `runFlap` the hem's lift and beat (anim.js). */
export const REF11_RUN = {
  hang: { lagS: [0.3, 0.55], runFlap: [0.25, 6.5] },
  // (the fitted mantle, REF11_FIT, its default: "restrained movement at the shoulders and more lag toward the bottom":
  // the upper half stays down his back, the lower streams; the two made one straight line from the hood to the hem)
  fit: { lagS: [0.12, 0.85], runFlap: [0.25, 6.5] },
  billow: { lagS: [0.4, 1.0], runFlap: [0.22, 6.5] },
  old: { lagS: [0.92, 1.08], runFlap: null },
};
export const REF11_RUN_PICK = (() => {
  try {
    const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('runCloak');
    return q && Object.hasOwn(REF11_RUN, q) ? q : REF11_FIT_ON ? 'fit' : 'hang';
  } catch {
    return REF11_FIT_ON ? 'fit' : 'hang';
  }
})();
/** The cloak's bend and its air (`?capeBend=`, REF11_CAPE_BEND; anim.js _capeBend). The owner, 2026-11-30: "Animate
 *  the entire cloak with more natural airflow, especially the upper-middle section ... It currently sways sideways but
 *  stays flat. Add gentle lifting, billowing away from the back, and falling under gravity ... soft waves travel from the
 *  upper cloth through the middle to the hem, with varied timing ... Keep the shoulder attachment stable, with subtle
 *  movement just below it and progressively more freedom toward the bottom ... trail and lift while moving, briefly
 *  overshoot, then settle naturally. Avoid constant bouncing, inflated humps, and body clipping."
 *  `mid` where each half splits (a share of its length). At each split a bend on a spring of its own (`w` rad/s, `zeta`
 *  its damping: under 1, so it overshoots once and settles), pulled toward `share` of the lower half's swing (the turn at
 *  the seam spread into a curve) plus the air: a slow gust per sheet from three swells that never line up, out from his
 *  back only, `air` rad [standing, moving] x `air2` per bend (more toward the hem), reaching the lower bend `delay` s
 *  later (the wave runs down), sideways by `side`; a billow carries the cloth below it out with it (a lift, not a hump).
 *  `root`: a gentle lift of the whole cloak at its root [standing, moving] (rad, out only). `lag0`: the upper half's
 *  trail at a run (REF11_RUN's `fit` 0.12). */
export const REF11_BEND = {
  a: { mid: [0.5, 0.36], share: [0.4, 0.35], air: [0.06, 0.11], air2: [1, 1.45], delay: [0, 0.45], side: 0.5, w: [6.5, 5], zeta: 0.45, root: [0.02, 0.03], lag0: 0.22 },
  b: { mid: [0.5, 0.36], share: [0.5, 0.45], air: [0.09, 0.17], air2: [1, 1.5], delay: [0, 0.55], side: 0.6, w: [5.5, 4.2], zeta: 0.4, root: [0.03, 0.045], lag0: 0.3 },
};
/** The worn hem's uneven top edge (`?hemRag=`, REF11_HEM_RAG; gear/sheet.js `rag`): `amp` (a share of the lower half),
 *  `streaks` tongues of grey worn up, `hem` the sheets' own hemFrom [middle, left, right] (0.58 each before). */
export const REF11_RAG = {
  a: { amp: 0.2, streaks: 2, hem: [0.58, 0.52, 0.63] },
  b: { amp: 0.3, streaks: 4, hem: [0.56, 0.48, 0.64] },
};
/** `?hemCut=` (REF11_HEM_CUT_ID): `points` per sheet as REF11_POINTS ([width share, length, lean]), `amp` / `fold` /
 *  `streaks` the worn grey's edge (gear/sheet.js `rag`; it takes over from `?hemRag=`), `jag` the bottom edge's raggedness
 *  (m), `under` the sections under the cloak's hems (`hemJag`). */
export const REF11_HEM_CUT = {
  a: {
    points: [
      [[0.34, 0.1, 0.02], [0.2, 0.27, 0.045], [0.12, 0.05, -0.01], [0.34, 0.16, -0.03]],
      [[0.62, 0.21, 0.04], [0.38, 0.07, -0.01]],
      [[0.42, 0.05, 0.01], [0.58, 0.24, -0.045]],
      [], [],
    ],
    amp: 0.24, fold: 0.85, streaks: 1, jag: 0.022, under: 0.03, hem: [0.56, 0.5, 0.62],
  },
  b: {
    points: [
      [[0.55, 0.12, 0.03], [0.45, 0.3, -0.05]],
      [[1, 0.2, 0.05]],
      [[1, 0.25, -0.05]],
      [], [],
    ],
    amp: 0.32, fold: 0.9, streaks: 2, jag: 0.034, under: 0.04, hem: [0.5, 0.45, 0.56],
  },
};
REF11_HEM_CUT.c = {
  points: [
    [[0.3, 0.06, 0.01], [0.22, 0.13, 0.03], [0.18, 0.035, -0.01], [0.3, 0.09, -0.02]],
    [[0.55, 0.11, 0.03], [0.45, 0.05, -0.01]],
    [[0.4, 0.04, 0.0], [0.6, 0.12, -0.03]],
    [], [],
  ],
  amp: 0.16, fold: 0.9, streaks: 0, jag: 0.016, under: 0.022, hem: [0.62, 0.57, 0.66],
  fray: 0.024, wear: { from: 0.34, k: 1 },
};
REF11_HEM_CUT.d = { ...REF11_HEM_CUT.c, fray: 0.034, wear: { from: 0.48, k: 1.15 }, amp: 0.2 };
// (e: `gen` the tips per sheet [middle, sides, under] made from the sheet's seed (hemTips), `overlap` x their widths,
// `fade` where the dusk step starts)
REF11_HEM_CUT.e = {
  points: null, gen: [10, 7, 3], overlap: 1.35, fade: 0.55,
  amp: 0.08, fold: 1, streaks: 0, jag: 0.012, under: 0.016, hem: [0.86, 0.84, 0.88],
  fray: 0.02, wear: { from: 0.24, k: 0.8 },
};
/** The torn tips of `?hemCut=e` for one sheet: `n` of them, [width share, length, lean, curl, sharpness], seeded: a few
 *  shallow notches (1 - 3 cm), more of middling length, the rest long (to 20 cm), no two alike and never in step. */
function hemTips(n, seed) {
  let q = (seed * 2246822519 + 3266489917) >>> 0;
  const r = () => ((q = (Math.imul(q, 1664525) + 1013904223) >>> 0) / 4294967296);
  const out = [];
  for (let k = 0; k < n; k++) {
    const kind = r(), L = kind < 0.2 ? 0.012 + 0.02 * r() : kind < 0.6 ? 0.05 + 0.06 * r() : 0.12 + 0.08 * r();
    out.push([0.6 + 0.8 * r(), L, (r() - 0.5) * 0.09, 0.02 + 0.05 * r(), 1 + 0.35 * r()]);
  }
  return out;
}
/** The cloak's air (`?capeAir=`): `billow` m out from his back [standing, moving], `folds` m the wandering folds'
 *  depth [standing, moving] (render/materials.js uHeroCloth; anim.js _streamers sets it). */
export const REF11_AIR = {
  a: { billow: [0.07, 0.11], folds: [0.012, 0.018] },
  b: { billow: [0.11, 0.17], folds: [0.018, 0.026] },
};
/** The lean V cloak (`?capeV=`, REF11_CAPE_V_ID). `w` the sheets' widths [root, split, hem] (REF11_FIT's mid / side
 *  before: the hem 0.76 / 0.64 wide), `flare` how far the lower halves are held out (REF11_FIT.flare's 0.1 / 0.2 before),
 *  the hem's V across the whole cloak (m round it from his spine, `U`): `tip` m longer at the centre, `cut` m shorter at
 *  `reach` (the side sheets' outer edges), a straight taper between, rounded over `round` m at the centre; the torn tips
 *  `tipK` x as long (the V's edge must read through them), `sideK` x again out at the sides, `inLean` m leaning toward the centre, the centre's own tip `centre` m long; `sway` the
 *  cloak's sideways swing (rad; STREAM_B 1.3 before), `wob` its sideways wobble (x). */
export const REF11_V = {
  a: { tip: 0, cut: 0.2, reach: 0.38, round: 0.03, w: { mid: [0.26, 0.46, 0.54], side: [0.2, 0.34, 0.4] }, flare: [0.04, 0.07], tipK: 0.55, sideK: 0.35, inLean: 0.025, centre: 0.17, sway: 0.32, wob: 0.45 },
  b: { tip: 0.13, cut: 0.18, reach: 0.38, round: 0.03, w: { mid: [0.26, 0.46, 0.54], side: [0.2, 0.34, 0.4] }, flare: [0.04, 0.07], tipK: 0.55, sideK: 0.35, inLean: 0.025, centre: 0.2, sway: 0.32, wob: 0.45 },
  c: { tip: 0.26, cut: 0.15, reach: 0.38, round: 0.04, w: { mid: [0.26, 0.46, 0.52], side: [0.2, 0.34, 0.38] }, flare: [0.04, 0.07], tipK: 0.55, sideK: 0.35, inLean: 0.03, centre: 0.22, sway: 0.3, wob: 0.4 },
};
const CAPE_V = REF11_FIT_ON ? REF11_V[REF11_CAPE_V_ID] ?? null : null;
/** The cloak's wave (`?capeWave=`, REF11_CAPE_WAVE; anim.js _waveDrive / _capeBend / _tips). The lift: `lift` rad out
 *  from his back at the root [standing, moving] by a slow breath, `kick` rad more from his body (`acc` m/s² of his
 *  travel's change and `yaw` rad/s of his chest's turn, the smoothstep's ends, `yawK` its share), on a spring of `kw`
 *  rad/s and damping `kz` (it overshoots once and settles). Each sheet's pieces chase the one above (`w` rad/s each, from
 *  the root down, damping `zeta`), each to `gain` x the lift (more freedom toward the hem), never more than `max` rad
 *  out. `sideK` x the bend's sideways air. `tip`: each torn tip's ripple, `amp` rad out [standing, moving] (x its own
 *  0.6 - 1.4), `rate` rad/s (x its own 0.8 - 1.2), `across` rad per m round the cloak (the ripple runs along the hem),
 *  `side` its sideways share. */
export const REF11_WAVE = {
  a: { lift: [0.045, 0.09], kick: 0.2, acc: [3, 14], yaw: [2, 9], yawK: 0.7, kw: 6.5, kz: 0.45, w: [6, 5, 4.4, 3.8], gain: [1, 1.25, 1.5, 1.75], zeta: 0.55, max: 0.36, sideK: 0.4, tip: { amp: [0.07, 0.26], rate: [1.6, 5], across: 7, side: 0.2 } },
  b: { lift: [0.065, 0.13], kick: 0.3, acc: [3, 14], yaw: [2, 9], yawK: 0.8, kw: 6, kz: 0.4, w: [5.5, 4.6, 4, 3.4], gain: [1, 1.3, 1.6, 1.9], zeta: 0.5, max: 0.46, sideK: 0.35, tip: { amp: [0.1, 0.36], rate: [1.6, 5], across: 7, side: 0.22 } },
};
const WAVE = REF11_FIT_ON ? REF11_WAVE[REF11_CAPE_WAVE] ?? null : null;

/** The V's hem: how much longer the cloth hangs at U m round the cloak from his spine (- shorter). */
const veeAt = (U) => {
  const V = CAPE_V, a = Math.min(1, Math.sqrt(U * U + V.round * V.round) / V.reach);
  return V.tip - (V.tip + V.cut) * a;
};
const AIR = REF11_FIT_ON ? REF11_AIR[REF11_CAPE_AIR] ?? null : null;
const HEM_CUT = REF11_HEM_CUT[REF11_HEM_CUT_ID] ?? null;
const BEND = REF11_BEND[REF11_CAPE_BEND] ?? null, RAG = HEM_CUT ? { amp: HEM_CUT.amp, streaks: HEM_CUT.streaks, fold: HEM_CUT.fold, hem: HEM_CUT.hem } : REF11_RAG[REF11_HEM_RAG] ?? null;
const cloakSheet = (phi, w, seed, { len = [0.53, 0.41], follow, edge, lagF } = {}) => {
  if (REF11_CLOAK.len) len = phi ? REF11_CLOAK.lenS : REF11_CLOAK.len;
  const C = REF11_CLOAK, R = phi ? C.R + 0.01 : C.R, cz = C.z + C.R;
  return {
    at: [Math.sin(phi) * R, C.y, cz - Math.cos(phi) * R], ry: Math.PI - phi, w, len, out: REF11_FIT.out, wrap: R, lag: 0.42, max: 1.35,
    // (the fitted cloak's side sheets, closer to him and broader: their lower halves swing in less, off his thighs)
    inMax: [-0.0, CAPE_V ? -CAPE_V.flare[phi ? 1 : 0] : REF11_FIT_ON ? -REF11_FIT.flare[phi ? 1 : 0] : phi ? 0.15 : 0.22], floor: true, fadeFrom: [0.06], hemFrom: 0.58, tear: REF11_FIT_ON ? 0.05 : 0.014,
    pleat: REF11_FIT_ON ? REF11_FIT.pleat : 0.75, foldK: REF11_FIT_ON ? REF11_FIT.foldK : 0.8, foldUp: REF11_FIT_ON ? REF11_FIT.foldUp : 2.4, foldW: REF11_FIT_ON ? REF11_FIT.foldW : undefined, foldMid: REF11_FIT_ON ? 0.38 : undefined, irr: 1,
    // (the ninth pass, the owner: "the top middle seems flat and no movement and stuck to the player": the upper half
    // stands a little further off his back (`out`), its folds deeper from the root down (`foldUp`), its spring softer
    // and trailing more (`stiff`, `lagS`), the wave across the panels reaching it too (anim.js))
    // (the run: REF11_RUN, `?runCloak=`)
    stiff: [1.15, 0.88], lagS: REF11_RUN[REF11_RUN_PICK].lagS, runFlap: REF11_RUN[REF11_RUN_PICK].runFlap ?? undefined, follow, phi, edge, lagF, seed,
    // (`?capeBend=`, `?hemRag=`: the halves split and bent, the upper half trailing a little more at a run; the worn
    // grey's top edge torn unevenly, a different line and height on each sheet)
    ...(BEND && REF11_FIT_ON ? { mid: BEND.mid, capeBend: BEND, lagS: [BEND.lag0, REF11_RUN[REF11_RUN_PICK].lagS[1]] } : {}),
    ...(RAG ? { rag: { amp: RAG.amp, streaks: RAG.streaks, fold: RAG.fold, seed: seed * 3 + 1 }, hemFrom: RAG.hem[phi > 0 ? 1 : phi < 0 ? 2 : 0] } : {}),
    ...(HEM_CUT ? { hemJag: HEM_CUT.jag } : {}),
    ...(HEM_CUT?.fray ? { fray: [HEM_CUT.fray, seed * 5 + 3] } : {}),
    ...(HEM_CUT?.wear ? { wear: HEM_CUT.wear } : {}),
    ...(HEM_CUT?.fade ? { fadeFrom: [HEM_CUT.fade] } : {}),
    // (`?capeAir=`: the cloth's place round the whole cloak, so the billow runs on across the sheets' overlaps)
    ...(AIR ? { cloth: { u: phi * (phi ? REF11_CLOAK.R + 0.01 : REF11_CLOAK.R), turn: phi } } : {}),
    // (`?capeV=`: the hem a V down the cloth (sheet.js `vee`, from its place round the cloak), the sideways swing held in)
    ...(CAPE_V ? { vee: { f: veeAt, u0: phi * (phi ? REF11_CLOAK.R + 0.01 : REF11_CLOAK.R) }, side: CAPE_V.sway, wob: CAPE_V.wob } : {}),
    // (`?capeWave=`: the lift running down it and the ripple along its hem)
    ...(WAVE ? { wave: WAVE, waveU: phi * (phi ? REF11_CLOAK.R + 0.01 : REF11_CLOAK.R) } : {}),
  };
};
export const REF11_SHEETS = [
  cloakSheet(0, CAPE_V ? CAPE_V.w.mid : REF11_FIT.mid, 7, { len: [0.53, 0.4] }),
  // (the side sheets' lower halves 2 cm shorter: their points make up the length, the hem curving up from the middle;
  // their outer edges worn grey down the lower half (`edge`: the owner liked the hem's grey "transition and shading")
  // (`lagF`: the lower half reaches the middle's swing at this rate (1/s), a little behind it, each side differently:
  // the hem no longer moves as one rectangle)
  cloakSheet(REF11_CLOAK.side, CAPE_V ? CAPE_V.w.side : REF11_FIT.side, 13, { len: [0.53, 0.39], follow: 0, edge: { s: -1, w: 0.3 }, lagF: 9 }),
  cloakSheet(-REF11_CLOAK.side, CAPE_V ? CAPE_V.w.side : REF11_FIT.side, 19, { len: [0.53, 0.39], follow: 0, edge: { s: 1, w: 0.3 }, lagF: 16 }),
];
/** The two sections under the cloak's middle: `u` m across the middle sheet from its centre, a little longer than its
 *  lower half, each on a freer spring (`stiff`, `lagS`). */
export const REF11_UNDER = [
  { u: 0.12, w: [0.17, 0.2, 0.25], len: [0.02, 0.37], stiff: [1, 0.74], lagS: [1, 1.16], runFlap: [0.2, 7.3], seed: 23 },
  { u: -0.13, w: [0.17, 0.21, 0.26], len: [0.02, 0.36], stiff: [1, 0.7], lagS: [1, 1.2], runFlap: [0.2, 5.9], seed: 29 },
];
/** The torn points along each sheet's hem, left to right across it (as REF11_SHEETS): [width, length, lean] in m
 *  (lean: the point's tip set off sideways). The widths fill the hem edge to edge, so the points' sides meet in V
 *  gaps as deep as the shorter neighbour; a few broad points of different lengths, never evenly spaced (the outer
 *  point of each side sheet gone with its width). */
export const REF11_POINTS = [
  [[0.12, 0.17, 0.02], [0.06, 0.07, -0.01], [0.15, 0.24, 0.035], [0.05, 0.05, 0], [0.11, 0.19, -0.025]],
  [[0.1, 0.12, 0.015], [0.15, 0.22, 0.035], [0.08, 0.06, -0.01]],
  [[0.08, 0.07, 0.01], [0.15, 0.23, -0.035], [0.11, 0.13, -0.02]],
  [[0.13, 0.16, 0.02], [0.15, 0.21, -0.02]],
  [[0.16, 0.2, 0.025], [0.12, 0.1, -0.01]],
];
/** One torn point hanging -Y from its joint: `w` wide at the cut, tapering to a sharp tip `L` down, the tip set off
 *  `lean` sideways, its two sides bitten in here and there (bites a few centimetres deep: frayed threads alone are
 *  lost at the game camera), curling a little outward (+Z). aGUV x across, y down. Seeded. */
function tornPoint(L, w, lean, seed, o = null) {
  let q = (seed * 2654435761) >>> 0;
  const r = () => ((q = (Math.imul(q, 1664525) + 1013904223) >>> 0) / 4294967296);
  const rows = 5, cols = 3;
  const biteL = Array.from({ length: rows + 1 }, (_, j) => (j > 0 && j < rows && r() < 0.4 ? (0.25 + 0.5 * r()) * w * 0.32 : 0));
  const biteR = Array.from({ length: rows + 1 }, (_, j) => (j > 0 && j < rows && r() < 0.4 ? (0.25 + 0.5 * r()) * w * 0.32 : 0));
  // (`o` { curl, sharp }: `?hemCut=e`'s own curl, and its sides straighter (`sharp` > 0.9: a sharper point))
  const curl0 = 0.12 + 0.1 * r(), curl = o?.curl ?? curl0, pw = o?.sharp ?? 0.9;
  return gridGeometry(cols, rows, (s, t, o) => {
    const j = Math.round(t * rows), i = Math.round(s * cols);
    const hw = 0.5 * w * Math.pow(1 - t, pw);
    let x = (s - 0.5) * 2 * hw + lean * Math.pow(t, 1.4);
    if (i === 0) x += biteL[j] * (1 - t);
    if (i === cols) x -= biteR[j] * (1 - t);
    const y = -t * L;
    o[0] = x;
    o[1] = y;
    o[2] = curl * t * t * L;
    o[3] = x;
    o[4] = y;
  }, true);
}
/** The mantle over the shoulders: two capes one over another (the sheet's layered hood and shoulders), each
 *  a shell open at the throat with a scalloped lower edge (soft rounded lobes, `lobes` round it: points read as
 *  feathers), the lowest the widest and longest, over the shoulders and no further (lower, the upper arms swung
 *  through it; wide at its edge so a hanging arm stays inside it) (world idle heights; rx / rz the half
 *  widths, cz the centre's shift, gap the opening at the throat). Each tier starts outside the one under it where
 *  they overlap, so every edge shows. `tear`: how deep its scallops go. */
export const REF11_MANTLE = REF11_FIT_ON ? [
  // (the fitted mantle, REF11_FIT: compact, over the upper shoulders, its back 5 - 6 cm off his)
  // (the front, REF11_FRONT: the last number of a ring, the opening's half width, closes to the clasp at 1.385 m)
  { tear: 0.014, ph: 0, lobes: 7, side: 0.04, rings: [[1.315, 0.27, 0.17, -0.014, REF11_FRONT ? 0.165 : 0.12], [1.355, 0.264, 0.164, -0.012, REF11_FRONT ? 0.1 : 0.1], [1.4, 0.246, 0.156, -0.01, REF11_FRONT ? 0.02 : 0.08]] },
  { tear: 0.012, ph: 2, lobes: 6, side: 0.035, rings: [[1.34, 0.276, 0.174, -0.012, REF11_FRONT ? 0.135 : 0.1], [1.385, 0.262, 0.166, -0.01, REF11_FRONT ? 0.008 : 0.085], [1.43, 0.258, 0.158, -0.008, REF11_FRONT ? 0.014 : 0.07], [1.47, 0.224, 0.142, -0.006, REF11_FRONT ? 0.026 : 0.05], [1.52, 0.114, 0.098, 0, 0.034]] },
] : [
  // the lower tier: under the top one, its edge a little lower, riding up over the arms
  { tear: 0.016, ph: 0, lobes: 7, side: 0.06, rings: [[1.29, 0.318, 0.205, -0.03, 0.12], [1.34, 0.31, 0.2, -0.028, 0.1], [1.4, 0.28, 0.19, -0.022, 0.08]] },
  // the top tier: from inside the hood, out along the hood's rim (at its height as wide and as deep, a hair outside)
  // and down over the shoulders in one long gentle slope: the hood runs on into the mantle (three short tiers
  // stacked under the rim read as a ruff round the neck, apart from the hood)
  { tear: 0.014, ph: 2, lobes: 6, side: 0.05, rings: [[1.33, 0.322, 0.214, -0.026, 0.1], [1.38, 0.302, 0.208, -0.024, 0.085], [1.43, 0.262, 0.205, -0.02, 0.07], [1.47, 0.215, 0.168, -0.01, 0.05], [1.52, 0.12, 0.1, 0, 0.034]] },
];

/** The shoulder cape follows the arms (the owner, 2026-11-28, shown a preview: "yes follow arms"); `?capeArms=0` the
 *  cape fixed on the chest as before (`setCapeArms` for tests): the mantle's sides over each shoulder are cut off its middle (with
 *  an overlap, the sides a hair outside it, so no seam opens) and hung on a joint at that shoulder that follows
 *  `k` of the arm's swing (model.js `follows`, anim.js): a raised arm lifts the cape over it instead of going through.
 *  On by default. */
export const CAPE_ARMS = { x: 0.1, lap: 0.05, k: 0.8, out: 1.012 };
let capeArms = (() => {
  try {
    return typeof location === 'undefined' || new URLSearchParams(location.search).get('capeArms') !== '0';
  } catch {
    return true;
  }
})();
export const capeArmsOn = () => capeArms;
export function setCapeArms(on) {
  capeArms = !!on;
  return capeArms;
}
/** The triangles of a (non-indexed) geometry whose centroid passes `keep(cx, cy, cz)`, as a new geometry with every
 *  attribute kept. */
function pickTris(g, keep) {
  const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position, n = P.count / 3, idx = [];
  for (let t = 0; t < n; t++) {
    const a = 3 * t;
    const cx = (P.getX(a) + P.getX(a + 1) + P.getX(a + 2)) / 3, cy = (P.getY(a) + P.getY(a + 1) + P.getY(a + 2)) / 3, cz = (P.getZ(a) + P.getZ(a + 1) + P.getZ(a + 2)) / 3;
    if (keep(cx, cy, cz)) idx.push(a, a + 1, a + 2);
  }
  const out = new src.constructor();
  for (const name in src.attributes) {
    const A = src.attributes[name], k = A.itemSize, arr = new A.array.constructor(idx.length * k);
    idx.forEach((v, i) => {
      for (let c = 0; c < k; c++) arr[i * k + c] = A.array[v * k + c];
    });
    out.setAttribute(name, new A.constructor(arr, k, A.normalized));
  }
  return out;
}

function buildCloak(ctx) {
  const { chest, M, REST, mesh, joint, DIM } = ctx;
  const follows = [];
  const sides = capeArms
    ? [-1, 1].map((sd) => {
      const j = joint(chest, sd * DIM.shoulder[0], DIM.shoulder[1], DIM.shoulder[2]);
      follows.push({ joint: j, arm: sd < 0 ? 'R' : 'L', k: CAPE_ARMS.k });
      return { sd, j };
    })
    : [];
  const yCh = (h) => h - REST.chest;
  {
    const COLS = 24;
    for (const T of REF11_MANTLE) {
      const rings = T.rings.map(([y, rx, rz, cz, gap]) => ({ y: yCh(y), rx, rz, cz, gap }));
      // (the cloth as shaded surfaces: each fold's lit side the broader, its shadow a narrow valley)
      // (the front: across his front the folds fan from the clasp, up over each shoulder and down to the edge)
      const yc = yCh(REF11_CLASP.y), plain = (u, y) => 0.3 + 0.42 * Math.sin(u * 46 + y * 22 + T.ph * 1.7 + 0.8 * Math.sin(u * 13 + T.ph));
      const g = foldLines(sub(shellGeometry(rings, { sub: 2, cols: COLS }), T.ph & 1), REF11_FRONT
        ? (x, y, z, u) => {
          const af = Math.PI - Math.abs(u) / 0.15, w = Math.min(1, Math.max(0, (1.7 - af) / 0.7)), b = plain(u, y);
          if (!(w > 0)) return b;
          const th = Math.atan2(y - yc, af * 0.26 + 0.02);
          return b + (0.36 + 0.56 * Math.sin(th * 9 + T.ph * 1.3 + 0.5) - b) * w;
        }
        : REF11_FIT_ON
          ? (x, y, z, u) => plain(u, y)
          : (x, y, z, u) => 0.5 + 0.6 * Math.sin(u * 30 + y * 14 + T.ph * 1.7));
      // its scalloped lower edge: rounded lobes round it, each tier's set turned a little from the one under it
      const p = g.attributes.position;
      for (let i = 0; i <= COLS; i++) {
        const c = Math.cos((i / COLS) * Math.PI * 2 * T.lobes + T.ph * 1.9);
        // (the silhouette target's mantle: a torn edge, each column's point a different length, over the soft lobes)
        const h = Math.sin(i * 127.1 + T.ph * 311.7) * 43758.5453, rag = REF11_FIT_ON ? REF11_FIT.rag * (h - Math.floor(h)) * (i % 2 ? 1 : 0.35) : 0;
        p.setY(i, p.getY(i) - T.tear * (0.5 + 0.5 * c) * (0.75 + 0.25 * Math.abs(c)) - rag);
      }
      // over the arms its edge rides higher (`side` m at his flanks, nothing at his back and front, less up the tier):
      // the upper arms swing out and up through a cape that hangs over them
      if (T.side) {
        const y0 = yCh(T.rings[0][0]), y1 = yCh(T.rings[T.rings.length - 1][0]);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i) - T.rings[0][3], y = p.getY(i);
          const s2 = (x * x) / Math.max(1e-6, x * x + z * z), up = 1 - Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
          p.setY(i, y + T.side * s2 * s2 * up);
        }
      }
      g.computeVertexNormals();
      if (sides.length) {
        // the middle (his back and front) stays on the chest; each side, out past `x` (and an overlap in), on its
        // shoulder's joint, a hair larger so it lies over the middle where they overlap
        const C = CAPE_ARMS, mid = pickTris(g, (x) => Math.abs(x) < C.x + C.lap * 0.5);
        mesh(chest, mid, M.coat);
        mesh(chest, mid, M.lining);
        for (const { sd, j } of sides) {
          const sg = pickTris(g, (x) => sd * x > C.x - C.lap * 0.5);
          sg.scale(C.out, C.out, C.out).translate(-j.position.x, -j.position.y, -j.position.z);
          mesh(j, sg, M.coat);
          mesh(j, sg, M.lining);
        }
      } else {
        mesh(chest, g, M.coat);
        mesh(chest, g, M.lining);
      }
    }
    const roll = REF11_COLLAR_ON
      ? REF11_COLLAR.rings.map(([y, rx, rz, cz]) => ({ y: yCh(y), rx, rz, cz, gap: 0.001 }))
      : [
        { y: yCh(1.45), rx: 0.17, rz: 0.15, cz: 0.0, gap: 0.05 },
        { y: yCh(1.49), rx: 0.15, rz: 0.13, cz: 0.004, gap: 0.042 },
        { y: yCh(1.525), rx: 0.11, rz: 0.1, cz: 0.006, gap: 0.034 },
      ];
    mesh(chest, foldLines(sub(shellGeometry(roll, { sub: 1, cols: 24 }), 1), (x, y, z, u) => 0.5 + 0.6 * Math.sin(u * 22 - y * 30)), M.coat);
    if (REF11_COLLAR_ON) {
      // the collar's fold lines, a hair outside it, and the grey where the mantle meets the collar and lies on the chest
      const C = REF11_COLLAR, R = C.rings, at = (y) => {
        let k = 0;
        while (k < R.length - 2 && R[k + 1][0] < y) k++;
        const A = R[k], B = R[k + 1], u = Math.min(1, Math.max(0, (y - A[0]) / (B[0] - A[0])));
        return [lerp(A[1], B[1], u), lerp(A[2], B[2], u), lerp(A[3], B[3], u)];
      };
      const bands = C.folds.map(([y, h]) => {
        const [rx, rz, cz] = at(y);
        return bandGeometry(rx * 1.04, rz * 1.04, 2 * h, 20).translate(0, yCh(y), cz);
      });
      {
        const [y, h] = C.meet, T = REF11_MANTLE[1].rings, k = T.findIndex((r) => r[0] >= y), A = T[Math.max(0, k - 1)], B = T[k], u = (y - A[0]) / (B[0] - A[0] || 1);
        bands.push(bandGeometry(lerp(A[1], B[1], u) * 1.01, lerp(A[2], B[2], u) * 1.01, 2 * h, 24).translate(0, yCh(y), lerp(A[3], B[3], u)));
      }
      if (!REF11_FRONT) {
        const O = C.over, T = REF11_MANTLE[1].rings, k = T.findIndex((r) => r[0] >= O.y), A = T[Math.max(0, k - 1)], B = T[k], u = (O.y - A[0]) / (B[0] - A[0] || 1);
        const rx = lerp(A[1], B[1], u) * 1.012, rz = lerp(A[2], B[2], u) * 1.012, cz = lerp(A[3], B[3], u);
        bands.push(gridGeometry(14, 1, (s, t, o) => {
          const a = (s - 0.5) * 2 * O.arc;
          o[0] = Math.sin(a) * rx;
          o[1] = yCh(O.y) + (t - 0.5) * 2 * O.h;
          o[2] = Math.cos(a) * rz + cz;
          o[3] = a * rx;
          o[4] = o[1];
        }));
      }
      mesh(chest, mergeGeometries(bands), M.pants);
    }
    if (REF11_FRONT) {
      // the clasp (REF11_CLASP): one diamond on the centre of his upper chest where the mantle's edges meet, a silver
      // setting and a faceted crystal standing out of it in the white inlays' cloth (the brightest silver without them)
      const K = REF11_CLASP, cl = joint(chest, 0, yCh(K.y), K.z);
      cl.rotation.x = K.tilt;
      cl.name = 'clasp'; // (player.js finds it by name: the clasp's glint at big moments, lightStep.js `?claspGlint=`)
      mesh(cl, kiteGeometry(K.w, K.h, 0.006), M.spike);
      mesh(cl, kiteGeometry(K.w * K.gem[0], K.h * K.gem[1], K.gem[2]).translate(0, 0, 0.003), M.inlay ?? M.bevel);
    } else {
    // the clasp at the left collarbone, on the top tier: a square silver plate set on its point, a smaller one in
    // it, a mark
    const cl = joint(chest, 0.112, yCh(1.43), 0.15);
    cl.rotation.y = 0.55;
    cl.rotation.x = -0.25;
    mesh(cl, kiteGeometry(0.03, 0.03, 0.008), M.spike);
    // (the inner plate in the outer's silver, one mesh with it: the white inlays' budget, the inlay pass; its raised edge
    // still draws its line)
    mesh(cl, kiteGeometry(0.019, 0.019, 0.006).translate(0, 0, 0.006), M.spike);
    mesh(cl, mergeGeometries([boxGeometry(0.004, 0.016, 0.003, -0.003, 0, 0.011), boxGeometry(0.01, 0.003, 0.003, 0.001, 0.004, 0.011)]), M.welt);
    }
  }
  const hang = (parent, d, si) => {
    const S = hangSheet(ctx, parent, d, { face: M.coat, back: M.lining, hem: M.hem, fade: [M.collar] });
    if (d.wave) S.wave = d.wave;
    // the torn points along its hem: part of the sheet (on joints at the hem that move with it), in the worn
    // lavender, their widths filling the hem edge to edge (the V gaps between them)
    const [w0, , w2] = d.w, [L0, L1] = d.len;
    const P = HEM_CUT?.gen ? hemTips(HEM_CUT.gen[si === 0 ? 0 : si < REF11_SHEETS.length ? 1 : 2], (d.seed ?? 1) * 31 + si) : (HEM_CUT ? HEM_CUT.points : REF11_POINTS)[si] ?? [];
    // (`?capeV=`: the tips where the V's hem has them: out at the sides shorter and leaning in toward the centre, the one
    // nearest the centre of the middle sheet the long sharp point the V runs to)
    const VE = d.vee ?? null, vU = VE ? VE.u0 ?? 0 : 0;
    let cK = -1;
    if (VE && si === 0 && P.length) {
      const sm = P.reduce((a, p) => a + p[0], 0) || 1;
      let x = -0.5, best = 9;
      P.forEach((p, k) => {
        const c = x + 0.5 * p[0] / sm;
        x += p[0] / sm;
        if (Math.abs(c) < best) (best = Math.abs(c)), (cK = k);
      });
    }
    const OV = HEM_CUT?.overlap ?? 1.06;
    const R1 = d.wrap + 0.25 * L0, R2 = R1 + 0.25 * L1, sum = P.reduce((a, p) => a + p[0], 0) || 1;
    let u0 = -0.5 * w2 + sheetOffset(w2, w0, 0), most = 0;
    S.tips = [];
    P.forEach(([pw, pl, lean, curl, sharp], k) => {
      const ww = (pw / sum) * w2, u = u0 + ww / 2, a = u / R2;
      u0 += ww;
      let vy = 0;
      if (VE) {
        const U = vU - u, out = smoothstep(0.06, 0.34, Math.abs(U));
        vy = VE.f(U);
        pl *= CAPE_V.tipK * lerp(1, CAPE_V.sideK, out);
        lean += Math.sign(U) * CAPE_V.inLean * out;
        if (k === cK) (pl = CAPE_V.centre), (lean = 0), (sharp = 1.4), (curl = 0.03);
      }
      // (`?hemCut=e`: every other tip a few mm out, so the overlapping edges lie one over the next)
      const zo = HEM_CUT?.gen && k & 1 ? 0.004 : 0;
      const tj = joint(S.hemJ ?? S.segs[1], Math.sin(a) * (R2 + zo), -L1 + 0.012 + (S.hemOff ?? 0) - vy, (Math.cos(a) - 1) * R2 + Math.cos(a) * zo);
      tj.rotation.y = a;
      const pg = foldLines(tornPoint(pl, ww * OV, lean, 701 + d.seed * 13 + k * 7, curl != null ? { curl, sharp } : null), ribbonCrease(ww, d.seed * 0.9 + k * 1.3));
      if (d.cloth) {
        // (`?capeAir=`: billowing with the hem it hangs from: down the cloth from the hem's line, across from its place)
        const G = pg.attributes.aGUV, n = G.count, arr = new Float32Array(n * 4), top = (d.upper === false ? 0 : L0) + L1 - 0.012 + vy + (d.cloth.dd ?? 0);
        for (let i = 0; i < n; i++) {
          arr[i * 4] = top - G.getY(i);
          arr[i * 4 + 1] = u + G.getX(i) + (d.cloth.u ?? 0);
          arr[i * 4 + 2] = 1;
          arr[i * 4 + 3] = (d.cloth.turn ?? 0) - a;
        }
        pg.setAttribute('aCloth', new pg.attributes.position.constructor(arr, 4));
      }
      mesh(tj, pg, M.hem);
      // (each on a gentle spring of its own, the tenth pass: the points trail the hem a little, by their length)
      const T = { j: tj, a, k: 34 - 40 * pl + 5 * Math.sin(k * 2.3 + si), g: 0.45 + 0.15 * Math.sin(k * 1.7 + si * 0.9), x: 0, z: 0, vx: 0, vz: 0 };
      // (`?capeWave=`: its place round the whole cloak (m, as the V's), and its own pace, reach and start, seeded: the
      // ripple runs along the hem, no two tips in step; the long ones reach a little further)
      if (d.wave) {
        const h = (n) => { const x = Math.sin((k + 1) * 12.9898 + (si + 1) * 78.233 + n * 37.719) * 43758.5453; return x - Math.floor(x); };
        Object.assign(T, { U: (d.waveU ?? 0) - u, wr: 0.8 + 0.4 * h(1), wa: (0.6 + 0.6 * h(2)) * (0.85 + 1.5 * Math.min(0.2, pl)), ph: 6.283 * h(3) });
      }
      S.tips.push(T);
      most = Math.max(most, pl);
    });
    // (the floor bound and the tests see the lower segment reach on to the points)
    S.len0 = L1;
    S.ext = 0.22 * most + (VE ? Math.max(0, CAPE_V.tip) : 0);
    S.len = [L0, L1 + S.ext];
    return S;
  };
  const streamers = REF11_SHEETS.map((d, si) => hang(chest, d, si));
  // (`?capeAir=`: the animator drives the cloth's air through the first sheet: the uniform the hero materials share)
  if (AIR && M.coat?.uniforms?.uHeroCloth) Object.assign(streamers[0], { clothU: M.coat.uniforms.uHeroCloth, clothAir: AIR });
  {
    // the overlapping sections under the cloak's middle (the tenth pass: "overlapping lower sections that separate
    // naturally while running and turning"): hung from the middle sheet's upper segment at its seam, just inside it,
    // each on a freer spring of its own, their points showing in the gaps and as the cloak lifts
    // (`?capeBend=`: from the upper half's lower part, which carries its seam)
    const D = REF11_SHEETS[0], top = streamers[0].mids?.[0] ?? streamers[0].segs[0], up = streamers[0].midOff ?? 0, R1 = D.wrap + 0.25 * D.len[0];
    REF11_UNDER.forEach((U, k) => {
      const a = U.u / R1, Ru = R1 - 0.006;
      const d = {
        at: [Math.sin(a) * Ru, -D.len[0] + 0.04 + up, (Math.cos(a) - 1) * R1 - 0.006], ry: a, w: U.w, len: U.len, out: 0.05, wrap: Ru, lag: 0.42, max: 1.2,
        inMax: [-0.03, -0.02], floor: true, fadeFrom: [0.1], hemFrom: 0.58, tear: 0.016, pleat: 0.45, foldK: 0.5, upper: false, stiff: U.stiff, lagS: U.lagS, runFlap: REF11_RUN[REF11_RUN_PICK].runFlap ? U.runFlap : undefined, seed: U.seed,
        ...(RAG ? { rag: { amp: RAG.amp * 0.8, streaks: 1, fold: RAG.fold, seed: U.seed * 3 + 2 }, hemFrom: RAG.hem[0] + (k ? 0.04 : -0.03), tear: 0.03 } : {}),
        ...(HEM_CUT ? { hemJag: HEM_CUT.under } : {}),
        ...(AIR ? { cloth: { u: U.u, turn: -U.u / (D.wrap + 0.25 * D.len[0]), dd: D.len[0] - 0.04 } } : {}),
        ...(CAPE_V ? { vee: { f: veeAt, u0: -U.u } } : {}),
        ...(WAVE ? { wave: WAVE, waveU: -U.u } : {}),
      };
      streamers.push(hang(top, d, REF11_SHEETS.length + k));
    });
  }
  return { streamers, follows };
}

export const REF11_ITEMS = [
  // (the sheet's gold locks at the sides of the shadowed face: the cap, the fringe and the left lock under the hood)
  // (`shadeMat`: the hood pass drew the face in its shadow in the old trouser cloth, tinted charcoal (REF11_TINT.pants);
  // undone by the owner, 2026-11-29 (REF11_HOOD_OPEN): the shirt's cloth again; `?hoodFace=open` the charcoal)
  { id: 'ref11.hood', slot: 'head', name: 'Deep Hood', headScale: REF11_HEAD.k, hair: REF11_HAIR_OLD ? ['cap', 'fringe', 'left'] : REF11_FRINGE_ID === 'a' && REF11_FIT_ON ? [] : ['cap'], shadowsFace: true, shadeMat: REF11_HOOD_OPEN ? 'pants' : undefined, build: buildHood },
  // (`mats`: the white inlays' own material, made for this rig only while they are on: gear/inlay.js)
  { id: 'ref11.tunic', slot: 'chest', name: 'Wrap Tunic and Plate Belt', mats: REF11_INLAY_ON ? ['inlay'] : [], build: buildTunic },
  { id: 'ref11.arms', slot: 'arms', name: 'Loose Sleeves and Silver Gauntlets', mats: REF11_FIT_ON && BARE ? ['bareSkin'] : [], build: buildArms },
  { id: 'ref11.legs', slot: 'legs', name: 'Silver Plated Boots', mats: REF11_INLAY_ON ? ['inlay'] : [], build: buildLegs },
  { id: 'ref11.skirt', slot: 'waist', name: 'Short Fitted Skirts', build: buildSkirt },
  // (`mats`: the clasp's crystal is in the white inlays' cloth)
  { id: 'ref11.cloak', slot: 'back', name: 'Tiered Mantle and Long Torn Cloak', mats: REF11_INLAY_ON && REF11_FRONT ? ['inlay'] : [], build: buildCloak },
];

export const REF11_LOADOUT = Object.freeze({
  head: 'ref11.hood', chest: 'ref11.tunic', shoulders: null, arms: 'ref11.arms',
  legs: 'ref11.legs', waist: 'ref11.skirt', back: 'ref11.cloak', weapon: 'wanderer.sword',
});

/** Its colours (model.js tintHero, this rig only): the cloak and the hood today's black cloth (`coat` untinted);
 *  a near-black tunic, its skirts and trousers; the cloak's dusk step and its lavender rags (the owner: not
 *  near white at the bottom, a subtle change); bright silver plate (`spike`: gauntlets, boots, belt, clasp) and its
 *  lines (`bevel`); the clasp's mark near black (`welt`); the belt's green stone self-lit (`facing`). */
/** Its slash line's colours (slashFx.js, HERO_LOOKS.ref11.slash): the flash, the line, what it cools to, the heavy
 *  line's side rows; a soft white, under today's white-hot. */
export const REF11_SLASH = Object.freeze({
  // (the eleventh pass, the owner: "make the instant slash color from purple to white but not too bright": a soft
  // white, well under the white-hot of today's line, cooling to a grey)
  light: { hot: [1.55, 1.55, 1.65], core: [1.0, 1.0, 1.08], end: [0.24, 0.24, 0.3] },
  heavy: { hot: [1.5, 1.5, 1.62], core: [0.95, 0.95, 1.05], end: [0.26, 0.26, 0.32], edge: [0.6, 0.6, 0.68] },
});

// THE CLOTH AS SHADED SURFACES (the owner, 2026-11-29, with the sheet "gcd / A / SILHOUETTE & CLOTH TARGET": "Reduce
// the thin bright outlines that make the outfit look like wireframe. Make cloth readable through shaded surfaces:
// charcoal fabric, dark fold valleys, and broad muted-gray ridge highlights"). Measured: the cloth's fill was its
// colour x (0.2 + 0.95 x the key light), so every side the key (the camera's upper left) does not reach printed
// black, and at the game camera the figure was a lit left rim round a black middle; its folds only darkened (a fold
// field's shadow side), nothing lit a ridge; and up close each fold, pleat and layer edge drew a line 2 - 4 times
// brighter than the letters under it. REF11_SHADE (model.js tintHero `shade` [flat, key, ridge], `sub`, `rim`): the
// cloth's plane lit on every side, less of the key, each fold field's ridge lifted and its valley dark; REF11_PARTS
// (model.js partsHero): the cloth's own lines down to the tone of its lit letters, so a fold reads by its shade.
// HOW BLACK THE CLOTH IS (the owner, 2026-11-29, of the shaded build: "this looks much better but lets make the color
// overall from gray to more darker black"). The shaded build lit the cloth's plane on every side, and lit black cloth
// prints grey letters. REF11_DARK (`?dark=0..3`): the cloth's own colours x REF11_DARK_LEVELS (0 the grey of the shaded
// build; the cloak's hem and dusk step by half as much, so the cloak still pales toward its hem), its lines dimmed with
// it so they do not stand out of the darker cloth again, and the cool rim light on its edge with it; the fold shading
// (ridge, valley) as it is. Silver, the white inlays, the hair and the sword keep their own.
export const REF11_DARK_LEVELS = [1, 0.8, 0.62, 0.46];
export const REF11_DARK = (() => {
  try {
    const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('dark'), n = Number(q);
    return q != null && q !== '' && Number.isInteger(n) && n >= 0 && n < REF11_DARK_LEVELS.length ? n : 2;
  } catch {
    return 2;
  }
})();
const DK = REF11_FIT_ON ? REF11_DARK_LEVELS[REF11_DARK] : 1, DKH = 0.5 + 0.5 * DK, dk = (c, k = DK) => c.map((v) => v * k);
const REF11_SHADE = {
  // (the cloth's own colours as they were: the cloak's black, its dusk step and the hem's lavender; what changes is
  // how they are lit. At these numbers a lit ridge is 1.4 x the old lit cloth, a lit plane 0.85 x, a side the key
  // light does not reach prints charcoal letters where it printed none, and a valley stays near black on both.)
  coat: { fill: dk([0.15, 0.143, 0.172]), sub: 0.65, shade: [0.5, 0.34, 0.7], rim: 0.6 * DK },
  collar: { fill: dk([0.19, 0.16, 0.26], DKH), sub: 0.62, shade: [0.5, 0.34, 0.7], rim: 0.6 * DKH },
  // (the tunic and the face's shadow: darkened by half as much with the front pass, REF11_FRONT, so the clean chest
  // keeps faint letters where it is lit; the face stays without any)
  shirt: { fill: dk([0.1, 0.095, 0.125], REF11_FRONT ? DKH : DK), sub: 0.55, shade: [0.5, 0.34, 0.6], rim: 0.6 * DK },
  hem: { fill: dk([0.27, 0.22, 0.38], DKH), ink: [0.5, 0.42, 0.68], sub: 0.5, shade: [0.4, 0.4, 0.5] },
};
export const REF11_PARTS = REF11_FIT_ON ? {
  coat: { line: [0.85, 0.85, 1.0, 0.2 * DK], rimLine: [0.6, 0.64, 1.0, 0.6], farFill: 0.85 },
  collar: { line: [0.85, 0.85, 1.0, 0.2 * DK], rimLine: [0.6, 0.64, 1.0, 0.6], farFill: 0.85 },
  shirt: { line: [0.9, 0.9, 1.0, 0.18 * DK], rimLine: [0.6, 0.64, 1.0, 0.55], farFill: 0.6 },
  lining: { line: [0.8, 0.78, 1.0, 0.28 * DK] },
  hem: { line: [0.8, 0.78, 1.0, 0.15 * DKH], rimLine: [0.72, 0.72, 1.0, 0.8] },
  piping: { line: [0.95, 0.93, 1.0, 0.55] },
} : null;

export const REF11_TINT = {
  // the cloak's and the hood's black a little lifted, so the back shows its folds and shades (the owner: "have the back
  // show some shading and folds subtly as well instead of it being just pure black")
  // (the eleventh pass, the owner, of the run: "everything on the black cloak has the same color ... make it look a bit
  // more different and alive": its folds shaded deeper (`sub`), its inside a dusk violet-grey of its own (`lining`),
  // seen as it lifts and turns)
  coat: REF11_FIT_ON ? REF11_SHADE.coat : { fill: [0.15, 0.142, 0.165], sub: 0.85 },
  lining: { fill: dk([0.13, 0.11, 0.17]) },
  // (the eleventh pass: "the pants area is way too pitch black": the tunic lifted from near-black, a silver-grey edge
  // down the robe's opening (`piping`); the twelfth pass put the trousers, the skirts and the robe panels in the
  // cloak's own cloth, `coat` above, so they need no tint of their own)
  shirt: REF11_FIT_ON ? REF11_SHADE.shirt : { fill: [0.1, 0.095, 0.125] },
  piping: { fill: [0.36, 0.35, 0.42] },
  // (the hood pass: the face inside the hood in faint charcoal letters (the hood's `shadeMat`); the gold strands under
  // the brow a little brighter and with less glow on their letters: "slightly clearer ... without making them glow")
  // (the hood's inside since the hood and collar read, REF11_COLLAR: a faint charcoal; the face stays the shirt's black)
  pants: { fill: dk([0.23, 0.222, 0.245]) },
  // (the white inlays, `?inlay=1`: white glyphs with a modest glow, "readable at gameplay zoom without excessive bloom")
  inlay: { fill: [0.95, 0.95, 1.0], ink: [1.3, 1.3, 1.4], inkGlow: 0.7, emissive: [1.1, 1.1, 1.2], shade: REF11_FRONT ? [0, 1, REF11_CLASP.lit] : undefined },
  hair: { fill: [0.72, 0.5, 0.13], inkGlow: 0.12 },
  hairTip: { fill: [0.92, 0.68, 0.24], inkGlow: 0.14 },
  // the cloak's dusk step: `collar`, the coat's own ink part, so the art pass draws no line where the black turns
  // to it (a step in another part drew a line across the cloak: another layer's edge)
  collar: REF11_FIT_ON ? REF11_SHADE.collar : { fill: [0.19, 0.16, 0.26] },
  welt: { fill: [0.07, 0.07, 0.08] },
  hem: REF11_FIT_ON ? REF11_SHADE.hem : { fill: [0.27, 0.22, 0.38], ink: [0.5, 0.42, 0.68] },
  spike: { fill: [0.5, 0.52, 0.58], sub: 0.55, spec: [1.3, 22] },
  bevel: { fill: [0.72, 0.74, 0.82] },
  facing: { fill: [0.12, 0.6, 0.22], ink: [0.4, 1.35, 0.5], inkGlow: 0.5, glowK: 0.7 },
};

// THE ROBE'S TONE (`?robe=`, REF11_ROBE above): the cloth's fills (the cloak, the trousers and skirts in `coat`, the
// tunic `shirt`, the dusk step `collar`, the inside `lining`, the hood's inside and the collar's bands `pants`) and the
// fold shade's lit ridge (model.js tintHero `shade` [flat, key, ridge]: the letters on a fold's crest, the detail).
// dark: x `k` with the ridge lifted, so the plane goes darker and the folds stay; blue / navy: their own dark blues and
// a cool steel-grey hem in place of the lavender.
export const REF11_ROBE_PAL = {
  dark: { k: 0.5, pantsK: 0.7, ridge: 1.0 },
  mid: { k: 0.72 / 0.62, pantsK: 0.72 / 0.62, ridge: 0.82 },
  ink: { coat: [0.06, 0.06, 0.068], collar: [0.1, 0.098, 0.112], shirt: [0.052, 0.051, 0.058], lining: [0.047, 0.046, 0.053], pants: [0.1, 0.099, 0.11], ridge: 1.0, hem: { fill: [0.2, 0.2, 0.215], ink: [0.48, 0.48, 0.53] } },
  soft: { k: 0.8 / 0.62, pantsK: 0.8 / 0.62, ridge: 0.85 },
  blue: { coat: [0.062, 0.086, 0.17], collar: [0.1, 0.135, 0.255], shirt: [0.056, 0.072, 0.135], lining: [0.05, 0.066, 0.13], pants: [0.11, 0.13, 0.2], ridge: 0.85, hem: { fill: [0.19, 0.215, 0.3], ink: [0.42, 0.48, 0.66] } },
  navy: { coat: [0.042, 0.06, 0.13], collar: [0.072, 0.1, 0.2], shirt: [0.04, 0.052, 0.105], lining: [0.036, 0.048, 0.1], pants: [0.085, 0.1, 0.16], ridge: 1.0, hem: { fill: [0.17, 0.19, 0.27], ink: [0.4, 0.45, 0.62] } },
};
if (REF11_FIT_ON && REF11_ROBE !== '0') {
  const P = REF11_ROBE_PAL[REF11_ROBE];
  for (const k of ['coat', 'collar', 'shirt', 'lining', 'pants']) {
    const T = REF11_TINT[k];
    if (!T) continue;
    T.fill = P[k] ? P[k].slice() : T.fill.map((v) => v * (k === 'pants' ? P.pantsK : P.k));
    if (T.shade) T.shade = [T.shade[0], T.shade[1], P.ridge];
  }
  if (P.hem) Object.assign(REF11_TINT.hem, { fill: P.hem.fill.slice(), ink: P.hem.ink.slice() });
}
