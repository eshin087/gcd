// The wyrm's motion pass (ADR-223): its held tells and its quick blow, as data. Read by tellPose.js and
// attacks.js; behind `?wyrmMotion=a|b` and `?wyrmQuick=a` (lookSwitch.js: '0', the wyrm as it shipped, is
// the default until the owner picks).

/** HELD TELLS: a blue or red hit of a string holds its cock (its kind's windup pose at k = 1) `hold` s
 *  longer before the strike (its windup, and so its impact, that much later: the cue and the strike are
 *  as before), and in mode 'a' its body says the colour while it holds. The audit (integ.mjs `wyrmaudit`)
 *  measured the striking part and the body moving through the whole windup of every blue lunge bite,
 *  wing buffet, wing slam and overhead and every red tail blow (held 0.00 - 0.13 s), and the blue and
 *  white windups of a kind alike. Numbers are model units (x SCALE) and pose fields (rig/anim.js
 *  createPose); `w` eases the colour in over the windup's u (0..1 of its own windup, before the hold). */
// THE BLUE TIMING (`?blueTiming=0|a`; 2026-12-01, the owner: "the dragon blue warning attacks are too quick or the
// tells aren't good enough ... i have a hard time doing a perfect parry"; they picked: the flash is the press moment,
// a pause at the top, a glow on the striking part). With `a` (the browser's default; headless '0', so the seeded
// suites and their parry bots replay as before):
//   window  a blue blow of the wyrm's body (not a bullet) is parried by a press from its flash on: the parry window
//           is `window` s for it (flashLead 0.35 + a margin; DEFENSE.parryWindow 0.22 for everything else). The flash
//           stays where it was: a press on seeing it lands ~0.15 - 0.25 s later (a reaction), inside either window;
//           moving the flash into the 0.22 s window instead would have made a reacting press late
//   hold    its held cock (ADR-223, `?wyrmMotion=a`) lasts `hold` s instead of WYRM_HELD.hold: a clear stop at the top
//   glow    blue-white light gathers into the striking part (the claw, the jaws, the wing) through the windup, a heart
//           that brightens to its peak at the flash (ai.js _blueGlow, DuelFx.gather; the black charge's inverse).
//           OFF by default (the owner, 2026-12-01: "b with no glow"); `?blueGlow=1` draws it
const BT_OPTS = ['0', 'a'];
let BT = globalThis.location ? 'a' : '0';
try {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get('blueTiming');
  if (BT_OPTS.includes(q)) BT = q;
} catch {
  /* headless */
}
export const blueTiming = () => BT;
export const setBlueTiming = (k) => {
  if (BT_OPTS.includes(k)) BT = k;
};
let BG = false;
try {
  BG = new URLSearchParams(globalThis.location?.search ?? '').get('blueGlow') === '1';
} catch {
  /* headless */
}
export const blueGlow = () => BG;
export const setBlueGlow = (on) => {
  BG = !!on;
};
export const BLUE_TIMING = Object.freeze({
  window: 0.38,
  hold: 0.32,
  glow: Object.freeze({ rate: 60, from: [1.2, 2.6], life: [0.2, 0.34], size: [0.3, 0.14], heat: [1.0, 1.8], heart: [0.4, 0.95], heartHeat: [1.1, 2.2], tint: 1.2 }),
});

// THE SWING (`?wyrmSwing=0|a|b`; 2026-12-01, the owner: "make the dragon swing look natural and have it come to a
// smooth slow transition instead of 1 quick swoop from a to z"; picked from films: `b`, 2026-12-01). The string's hit kinds
// pose themselves from their windup u (0..1) and settle from a recovery u: the swing reshapes those u's in time
// (the strike's active frames, and so every impact and cue, are untouched). `0`: as before (linear).
//   a  wind-back, pause, strike: the windup rises quickly and DECELERATES into the cock (ease-out), holds (above),
//      strikes as before, and the follow-through lingers then settles (ease-in-out on the recovery u)
//   b  an even, smooth arc: the windup eases in AND out (smootherstep: no quick start, no quick arrival), the same
//      slow settle
const SW_OPTS = ['0', 'a', 'b'];
let SW = globalThis.location ? 'b' : '0';
try {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get('wyrmSwing');
  if (SW_OPTS.includes(q)) SW = q;
} catch {
  /* headless */
}
export const wyrmSwing = () => SW;
export const setWyrmSwing = (k) => {
  if (SW_OPTS.includes(k)) SW = k;
};
const cl01 = (k) => (k < 0 ? 0 : k > 1 ? 1 : k);
/** The windup u the hit's kind poses from, for the raw u (0..1 of its own windup, before any hold). */
export function swingWindup(k) {
  k = cl01(k);
  if (SW === 'a') return 1 - (1 - k) * (1 - k) * (1 - k); // fast out of the stance, slowing into the cock
  if (SW === 'b') return k * k * k * (k * (k * 6 - 15) + 10); // smootherstep
  return k;
}
/** The recovery u the hit's kind settles from (the follow-through lingers, then settles). */
export function swingRecover(k) {
  k = cl01(k);
  if (SW === '0') return k;
  return k * k * (3 - 2 * k); // smoothstep
}

export const WYRM_HELD = Object.freeze({
  hold: 0.18, // s more of the cock
  longer: 0.95, // s: a hit wound up this long already reads (the slams): left alone; so is a hit with its own bait `hold`
  w: Object.freeze([0.25, 0.85]),
  // BLUE: it rears up, head high and drawn back over the withers, the jaw open, the chest swelled, the
  // sails lifted: "here it comes, meet it". `rear` lifts the forepaws (rig: a rise past the forelegs'
  // reach sits it back on its haunches instead), for a blow of the head only (a paw or a wing strikes)
  blue: Object.freeze({ lower: 0, pitch: -0.08, rear: 0.32, headUp: 0.6, headBack: 0.45, jaw: 0.25, swell: 0.45, spread: 0.2, tailLift: 0, tailCurl: 0, elbowsOut: 0 }),
  // RED: it sinks onto braced forelegs, head down and low, the sails folded tight, the tail coiled and
  // up: "get out of its way"
  red: Object.freeze({ lower: 0.42, pitch: 0.14, rear: 0, headUp: -0.5, headBack: 0.15, jaw: 0.1, swell: 0, spread: -0.18, tailLift: 0.35, tailCurl: 0.1, elbowsOut: 0.7 }),
});

/** THE QUICK BLOW (`?wyrmQuick=a`): a paw snapped out of its stance, no rear-back (the stance is the
 *  tell; the white glint cue at its very start: windup >= flashLead). Close only, a low weight, never a
 *  string's link. */
export const WYRM_QUICK = Object.freeze({
  weight: [1.1, 1.2, 1.3], // (×0 with the switch off)
});

/** THE STRIKE PASS (ADR-257, strike.js; `?wyrmStrike=a`, the owner's pick, the default; '0' as it shipped): the order a blow runs
 *  through the body. Measured by integ.mjs `wyrmanatomy`. Model units / pose fields / seconds. */
export const WYRM_STRIKE = Object.freeze({
  // BITES: over the last `lead` s of the windup the chest drops to `lower` and pitches to `pitch` (the
  // active's own 0.3 / 0.14, a little past: it settles back over `settle` s of the snap) while the head
  // hangs in the air; the snap runs the head to its goal on u^2 (`ease` its start's share of linear)
  // arriving on the impact, `headRate` the rig's follow (high: the path is the motion)
  // the body also surges `surge` units toward the hero over the lead (only when it stands `surgeFrom` units off)
  bite: Object.freeze({ lead: 0.1, lower: 0.42, pitch: 0.22, settle: 0.12, ease: 0.35, headRate: 70, surge: 0.4, surgeFrom: 4,
    // THE SNAP SPREAD (2026-11-28, the motion audit: `?wyrmFix=0` as before): the head no longer hangs still
    // through the lead and then jumps its 7 - 9 m in the 3 - 4 frames to the impact (a 3 - 4 m step in one
    // frame, the chain whipping after it): it sets off as the body surges, over the lead and the impact
    // (~10 frames), from rest (`v1`: its speed at the contact, x the average), on an arc round the neck's
    // base (a straight line passed 1.7 m from it, nearer than the neck can fold)
    // (`pre`: the head sets off this long before the active, after the cue (0.35 s): ~16 frames for the path;
    // `followRate`: the rig follows the path closely while it runs)
    snap: true, v1: 0.9, pre: 0.2, followRate: 200 }),
});

/** THE PAW BLOWS' TELLS (pawTells.js; `?pawBlue=a|b|c`, `?pawRed=a|b`; '0' as they shipped; the owner's picks, the
 *  defaults (2026-11-28, ADR-274): a the scythe, a the leap). The owner (2026-11-27): "the blue and red warning paw attacks from the dragon need to be
 *  completely different ... it kinda uses the same animation". Both rose up out of the stance and came down in
 *  front of the hero: the blue overhead (one paw raised over the shoulder) and the red stomp (reared, both paws
 *  raised). The options split them on what the game camera reads first: blue is ONE paw, its body twisted or
 *  coiled to one side, at the hero's height; red is the WHOLE body, both paws, symmetric. Model units (x SCALE)
 *  in the root frame (x mirrored by the paw's side), pose fields (rig/anim.js createPose). */
export const WYRM_PAW = Object.freeze({
  // BLUE (the overhead's performance when its tell is blue; a white overhead keeps today's)
  // a  THE SCYTHE: the paw swung out wide and back beside the flank at shoulder height, the chest twisted
  //    away and the near wing folded out of its way, the head low on the hero; then a flat sweep across that
  //    chops down on him
  scythe: Object.freeze({ wind: [3.6, 2.7, 0.2], turn: 0.32, twist: 0.42, roll: 0.1, lower: 0.06, spreadNear: 0.15, spreadFar: 0.62, mid: [2.6, 2.2], follow: 0.3, ease: 1.6 }),
  // b  THE JAB: crouched low, the paw drawn back and tucked under the chest, the wings folded tight, the head
  //    down and still on him, a tremble at the end of the cock; then a straight punch along the ground
  jab: Object.freeze({ wind: [0.8, 1.15, 0.5], lower: 0.34, pitch: 0.16, head: -1.1, spread: 0.12, tremble: [0.75, 0.06, 41], mid: 1.1, ease: 2.2, lunge: 0.8 }),
  // c  THE UPPERCUT: the claws dragged low and back along the ground on the paw's side (grit off them), the
  //    body leaning over them; then swept up from below into the hero, ending at his chest
  upper: Object.freeze({ wind: [2.0, 0.35, 1.0], roll: 0.14, lower: 0.2, twist: 0.2, spreadNear: 0.3, top: 1.25, low: 0.35, ease: 2.4, grit: 0.4 }),
  // RED (the stomp, every one)
  // a  THE LEAP: it crouches, then the whole body jumps straight up off the ground with a beat of the wings
  //    (its shadow left behind), hangs at the top with both paws raised and the wings wide; then it falls
  //    onto both paws. Seen from the fight camera's height a blow that leaves the ground cannot be a paw's
  leap: Object.freeze({ crouchEnd: 0.4, lower: 0.36, pitch: 0.16, alt: 2.6, airPitch: -0.32, paws: [1.6, 2.4, 3.2], flap: 0.55, flapHz: 2.4, spread: 1.0, head: [0, 6.4, 3.4] }),
  // b  THE QUAKE: it sinks low, the wings flat over its back, both paws pressed out wide on the ground, the
  //    head down between them, a shudder building through the body; at the end of the windup it heaves up
  //    (the paws off the ground, the wings snapped open) and slams
  quake: Object.freeze({ lower: 0.46, pitch: 0.18, spread: 0.0, paws: [2.4, 3.1], head: [0, 1.6, 4.6], shake: [0.05, 37], heave: 0.78, heavePitch: -0.5, heaveLower: -0.18, heavePaws: [1.7, 2.6, 3.0], heaveSpread: 0.95 }),
});

/** THE PAW BLOWS MOVED BY THE BODY (ADR-wyrm-paws, `?wyrmPaws=c`; '0' the blows before). The owner marked every
 *  kind of paw blow (2026-12-07): natural the leap stomp, the quake stomp and the pounce, OK the rear-up ("the leg
 *  peak ... not so high"), bad the claw swipe, the claws left and right, the overhead smash and the jab. Measured on
 *  those films (the wrist against the chest, in the body's frame): in every natural one the paw never rises above
 *  the chest (1.1 - 2.2 m under it), stays on its own side (1.3 m or more out), and the HEIGHT comes from the body (the
 *  chest up to 8.7 - 9.3 m in the leap and the pounce, the body pitched up 27 deg in the quake, 47 in the rear-up). In
 *  every bad one the paw went 2.0 - 3.4 m ABOVE the chest, crossed the midline, and the body hardly moved (pitch 9
 *  deg): a leg lifted like an arm. A first rebuild (`b`, lifted paths, the body as before) was turned down too.
 *  Here the body does it: it sits back on its haunches nose-up (a planted foreleg cannot follow the chest up, so the
 *  rig sits it back: the rear-up's way, on one paw), the striking paw held under and beside the chest (chest frame,
 *  as the rear-up holds both, `lift`), then the body drops forward and the paw comes down with it. `pitch` rad,
 *  nose-up negative; positions in model units, x mirrored by the paw's side: `lift` in the chest's frame, the rest in
 *  the root frame. */
export const WYRM_PAWS = Object.freeze({
  // THE SWIPE (claw, emberRake, the swipe): sat back and rolled off the striking side, the paw raised out beside the
  // chest under it; then the body drops forward and twists into it and the paw rakes out-forward and down (p1) to the
  // ground in front of its own shoulder (p2). `hold`: a held claw's paw lifts this much more. The reach's aim (ADR-304)
  // shifts the rake sideways only while it ends no nearer the midline than `inner` (on its own side) and swings out
  // at most to `out`.
  swipe: Object.freeze({ lift: [1.7, -1.6, 1.15], pitch: -0.32, roll: 0.18, coil: 0.14, drop: 0.2, lower: 0.32, twist: 0.32, p1: [2.1, 0.8, 4.0], p2: [0.85, 0.2, 4.4], hold: 0.12, inner: 0.7, out: 2.4, turn: 0.15, lunge: 0.25, set: -0.35 }),
  // THE ONE-PAW STOMP (the white overhead): sat back further (less than the rear-up's 47 deg, "not so high"), the paw
  // raised in front under the chest; then the body drops and the paw comes straight down on the hero over a top
  // `top` above the line between them
  stomp: Object.freeze({ lift: [1.2, -1.5, 1.45], pitch: -0.42, drop: 0.26, lower: 0.34, top: 0.25 }),
});

/** THE KEYED CLAW BLOWS (ADR-wyrm-claws, `?wyrmPaws=d`; clawKeys.js). The owner on `c`: "still looks really stiff and
 *  unnatural". Filmed side-on with the bones drawn, `c`'s windup eased the paw to one spot by 40 % of it and held it
 *  there still for ~0.4 s, the elbow cocked out, up and behind (a wing, not a paw); the strike eased in and out evenly;
 *  the paw a rigid block on the forearm. Here every blow is a timeline of KEYS played on a spline (arcs, slow into
 *  and out of each extreme, fast through the contact, no held pose): `ph` the phase (w windup, a active, r recovery)
 *  and `k` how far through it; `toe` the claws (chest frame: x out on the striking side, y up, z forward; model
 *  units), `dir` the claws' direction from the wrist (curled back as the paw lifts, snapped forward in the strike),
 *  `pole` the elbow's side; the body's `pitch` (nose-down +), `roll` (the striking side up +) and `twist` (the chest turned toward the striking side +: coiled; − into the sweep) and
 *  `lower` (a crouch +) on their own keys, the body a little ahead of the paw. `plant`: the recovery key where the paw
 *  lands (it plants there, at `plantAt`: root frame x, z on the ground, by its home). Every
 *  `toe` key stays within the leg's reach of the shoulder (about 2.7 from (1, -0.12, 0.65)): the body brings it further. `turn` / `lunge`: the root's turn (rad) and travel (model units)
 *  through the active (`turn` into the sweep, away from the striking side; both on a bell leaning early, no jolt at
 *  either end). `lead`: the body's keys play this far (s) ahead of the paw's, so the body moves first. */
export const WYRM_CLAW = Object.freeze({
  rake: Object.freeze({
    turn: 0.15, lunge: 0.3, plant: 0.36, plantAt: [1.5, 2.3], plantAim: 0.2, hold: 0.1, restep: null, lead: 0.1,
    keys: Object.freeze([
      // the weight comes off the paw: a small dip, the heel peels up, the claws last off the ground
      { ph: 'w', k: 0.22, toe: [1.36, -2.5, 1.32], dir: [0.05, -0.97, -0.15], pole: [0.25, -0.35, -0.9], pitch: -0.04, roll: 0.08, twist: 0.03, lower: 0.05 },
      // lifted under the chest, curled (the claws back), the body sitting back and rolling onto the other foreleg
      { ph: 'w', k: 0.58, toe: [1.55, -1.95, 1.45], dir: [0.1, -0.6, -0.8], pole: [0.4, -0.55, -0.7], pitch: -0.2, roll: 0.14, twist: 0.1, lower: -0.04 },
      // cocked: raised in front of the shoulder and a little out, the paw curled and hanging (claws back), the elbow
      // down under the forearm, the chest turned toward the paw (its shoulder drawn back: the coil), slow into it
      { ph: 'w', k: 1.0, toe: [1.7, -1.35, 1.35], dir: [0.15, -0.75, -0.65], pole: [0.3, -0.8, -0.5], pitch: -0.3, roll: 0.17, twist: 0.2, lower: -0.08 },
      // the body leads: it uncoils (the chest turning into the sweep) and starts down while the paw swings out wide,
      // the wrist still trailing
      // (a short way from the cock: a strike from rest keeps speeding up into the contact. Out 0.65 and 0.7 forward
      // here, the paw rushed out and slowed (46 -> 15 cm a frame on film, a hitch) before the sweep)
      // (the claws already turning forward: flipped from out [0.6, -0.7, 0.1] in the next 0.075 s they dragged the
      // wrist back against the swing, 41 -> 18 cm a frame)
      { ph: 'a', k: 0.3, toe: [1.95, -1.55, 1.75], dir: [0.3, -0.75, 0.45], pole: [0.6, -0.45, -0.6], pitch: -0.04, roll: 0.15, twist: 0.06, lower: 0.12 },
      // the contact: across the front at full speed, the chest turned into it, the claws snapped forward and in
      { ph: 'a', k: 0.6, toe: [1.35, -1.95, 2.55], dir: [-0.45, -0.5, 0.74], pole: [0.5, -0.6, -0.6], pitch: 0.16, roll: 0.1, twist: -0.16, lower: 0.18 },
      // the follow-through: still going, slowing, down toward the ground in front of the chest
      { ph: 'a', k: 1.0, toe: [1.0, -1.45, 2.3], dir: [-0.75, -0.55, 0.35], pole: [0.4, -0.75, -0.5], pitch: 0.2, roll: 0.06, twist: -0.28, lower: 0.22 },
      // the body sinks on (overshoots a little) as the paw is drawn back out under its shoulder, the claws turning
      // down to land; it is set down at its home (`plant`), the weight comes onto it, the body settles back up
      { ph: 'r', k: 0.12, toe: [1.3, -1.15, 1.95], dir: [-0.2, -0.75, 0.6], pole: [0.3, -0.5, -0.8], pitch: 0.22, roll: 0.03, twist: -0.26, lower: 0.25 },
      { ph: 'r', k: 0.28, dir: [0.05, -0.88, 0.47], pole: [0.15, -0.1, -0.98] },
      { ph: 'r', k: 0.45, pitch: 0.1, roll: 0, twist: -0.12, lower: 0.14 },
      { ph: 'r', k: 1.0, pitch: 0, roll: 0, twist: 0, lower: 0 },
    ]),
  }),
  // THE SWAT (`?wyrmPaws=f`, the rake's place). The owner on `e`: "the arm is too stiff and make it like look its going to
  // swat a fly and do a sideways swipe and hit the ground naturally. right now it looks like its hitting the air with no
  // impact and weight". On `e`'s film the paw crossed the front 0.4 - 0.9 m off the ground, skimmed it for two frames
  // (0.97 s), rose again and only landed 0.35 s after the strike: a sweep through the air. Here the paw is cocked OUT
  // WIDE on its own side (in front of the shoulder, the elbow folded, the paw cocked back on its wrist: `curl`, rad,
  // the GLB's paw about its wrist's hinge while lifted; -23 degrees of bend at the cock on the model, inside the stomps'
  // -39 .. 6; `sole`, 0 .. 1: how far the lifted paw is rolled, its pad and claws toward the hero, the owner
  // 2026-12-07: "the paw bottom needs to be showing when it lifts its paw" (palm up was "the opposite way");
  // glbModel.js PAD_TURN),
  // swings out and across the front, the elbow opening and
  // the wrist trailing, and comes down INTO the ground in the strike (`slap`: the plant key in the active, its speed
  // kept into the ground; the claws then drag `drag` model units on the way it was going over `dragT` s, slowing, and
  // plant): dust, a short gash, a small shake. The body falls with it: its drop is keyed onto the slap (a short `lead`:
  // with `e`'s 0.1 s and the drop keyed through the strike, the chest fell 1.7 m before the paw was down and the ground
  // came up to meet the paw out wide, half way through the sweep), sinks on as the paw lands (the crouch's overshoot)
  // and the paw stays planted under the weight `slap.hold` s (the gait would step it home at once: it lands a stride
  // from its home) before it steps home. `plantAt`: the slap, root frame (x on the striking side, z ahead); `chainAt`
  // the same in a string (nearer its home: the next windup sits the body back).
  swat: Object.freeze({
    // (`lungeFar`: model units the body lunges on, at most, after a hero standing past the paw's reach of the ground:
    // the shoulder and the slap carried on together; clawKeys.js clawAim)
    turn: 0.18, lunge: 0.3, lungeFar: 0.4, plantPh: 'a', plant: 0.72, plantAt: [0.95, 3.7], chainAt: [1.15, 3.4], plantAim: 1, hold: 0.1, restep: null, lead: 0.05,
    // (`chainDrag` / `chainDragT`: in a string the drag is shorter and ends inside the strike, the paw is not held and the
    // gait steps it home at once: clawKeys.js SWAT_CHAIN. `shY`: the shoulder's height at the slap, model units (measured
    // 3.41 m), for the aim's reach: clawKeys.js clawAim)
    slap: Object.freeze({ drag: 0.35, dragT: 0.1, shake: 0.1, hold: 0.3, chainDrag: 0.2, chainDragT: 0.05, shY: 1.85 }),
    keys: Object.freeze([
      // the weight comes off the paw: a small dip, the heel peels up, the wrist starting to curl
      { ph: 'w', k: 0.18, toe: [1.42, -2.45, 1.38], curl: 0.15, sole: 0.1, pitch: -0.04, roll: 0.08, twist: 0.04, lower: 0.06 },
      // lifting out to its side, the elbow folding, the body sitting back and rolling onto the other foreleg
      { ph: 'w', k: 0.55, toe: [2.0, -1.75, 1.4], curl: 0.45, sole: 0.75, pitch: -0.2, roll: 0.17, twist: 0.15, lower: -0.03 },
      // cocked: out wide in front of the shoulder, the elbow folded, the paw curled; the chest turned toward it (the coil)
      { ph: 'w', k: 1.0, toe: [2.55, -1.1, 1.65], curl: 0.6, sole: 1, pitch: -0.3, roll: 0.22, twist: 0.26, lower: -0.08 },
      // the body starts to uncoil; the paw starts across and down, the elbow opening, the wrist still curled (trailing)
      { ph: 'a', k: 0.3, toe: [2.5, -1.35, 2.05], curl: 0.45, sole: 0.6, pitch: -0.14, roll: 0.15, twist: 0.1, lower: 0.03 },
      // across the front and down, speeding up, the wrist opening
      { ph: 'a', k: 0.55, toe: [1.95, -1.6, 2.45], curl: 0.15, sole: 0.1 },
      // (the slap at plant, `plantAt`: flat)
      { ph: 'a', k: 0.72, curl: 0, sole: 0 },
      // the body falls with the slap: pitched onto the paw, dropped, turned into the sweep
      { ph: 'a', k: 0.85, pitch: 0.22, roll: -0.02, twist: -0.22, lower: 0.3 },
      // the weight lands on it: the body sinks on (overshoots), holds, settles back up
      { ph: 'r', k: 0.15, pitch: 0.28, roll: -0.04, twist: -0.27, lower: 0.38 },
      { ph: 'r', k: 0.35, pitch: 0.25, roll: -0.03, twist: -0.24, lower: 0.34 },
      { ph: 'r', k: 0.65, pitch: 0.08, roll: 0, twist: -0.08, lower: 0.1 },
      { ph: 'r', k: 1.0, pitch: 0, roll: 0, twist: 0, lower: 0 },
    ]),
  }),
  // (the rake inside a string, clawCombo and the flurries, `rakeChain`: its recovery runs squeezed under the next blow's
  // windup, so the paw is not drawn home: it comes down where the strike left it, straight down, and stands there for
  // the next blow; the gait steps it when it must: clawKeys.js CHAIN, built from the rake)
  // THE ONE-PAW SMASH (the white overhead: the sky hammer's): sat back, the paw raised in front under the chest,
  // curled; then the body drops forward and the paw comes over and down onto the hero, the claws turning down to land
  // flat, at full speed into the ground (the strike's last key is the smash point, OVERHEAD's aim: `to`); it plants
  // there as the strike ends (`plantPh` 'a', `plant` 1) and the body sinks onto it, then pushes back up. No sideways
  // aim (`aim` false: the smash point is the aim).
  smash: Object.freeze({
    turn: 0, lunge: 0, plantPh: 'a', plant: 1, plantAt: null, aim: false, hold: 0.1, restep: null, lead: 0.1,
    keys: Object.freeze([
      // the weight comes off the paw, the body starts to sit back
      { ph: 'w', k: 0.2, toe: [1.3, -2.45, 1.4], dir: [0.05, -0.97, -0.1], pole: [0.2, -0.35, -0.9], pitch: -0.08, roll: 0.04, twist: 0.04, lower: 0.03 },
      // lifting, curled, the body sitting back onto its haunches
      { ph: 'w', k: 0.55, toe: [1.35, -1.75, 1.6], dir: [0.05, -0.6, -0.8], pole: [0.25, -0.6, -0.75], pitch: -0.26, roll: 0.07, twist: 0.1, lower: -0.03 },
      // raised in front of the shoulder and out beside the chest (it reads from the front), the elbow down under it,
      // the paw hanging curled; slow into it
      { ph: 'w', k: 1.0, toe: [1.6, -1.3, 1.7], dir: [0.05, -0.55, -0.83], pole: [0.3, -0.85, -0.45], pitch: -0.36, roll: 0.08, twist: 0.12, lower: -0.05 },
      // the body leads down; the paw pushed forward over the top, uncurling (kept high until late: at k 0.4 and 1.25
      // under the chest it met the hero 0.13 s before its cue; integ pawtells, timing)
      { ph: 'a', k: 0.7, toe: [1.5, -0.6, 2.1], dir: [0, -0.85, 0.5], pole: [0.2, -0.6, -0.75], pitch: -0.08, roll: 0.03, twist: 0.04, lower: 0.06 },
      // (the smash point, `to`) the claws down and forward, flat to land, the elbow back as it stands
      { ph: 'a', k: 1.0, dir: [0.05, -0.88, 0.47], pole: [0.15, -0.1, -0.98], pitch: 0.24, roll: -0.04, twist: -0.04, lower: 0.3 },
      // the weight lands on it: the body sinks on (overshoots), then pushes back up
      { ph: 'r', k: 0.12, pitch: 0.28, roll: -0.04, twist: -0.04, lower: 0.36 },
      { ph: 'r', k: 0.5, pitch: 0.1, roll: 0, twist: 0, lower: 0.12 },
      { ph: 'r', k: 1.0, pitch: 0, roll: 0, twist: 0, lower: 0 },
    ]),
  }),
});
