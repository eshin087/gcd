// THE TRIPO HERO'S GUARD, CHARGE AND RUN SWORD (ADR-tripo-guard-run; the owner, 2026-12-07, of the game's hero, the Tripo
// segmented look: "when guarding, the cloak, leg, and arm angle and character bent pose looks very off and awkward ... the
// foot placement looks unnatural too. same while heavy charging. while running, the sword movement, animation, and angle
// looks off and bad"). Three switches; the owner picked guard b and run sword a (2026-12-07: the defaults on this look,
// `=0` the motion before), the charge is still open (OFF by default). Only a rig wearing the
// Tripo model reads them (`tripo`: rig.loadout.waist === 'tripo.coat'), every other look keeps its own. Content is data:
// the numbers live here, anim.js / refStance.js / tripoClip.js / player.js read them.
//
// `?tripoGuard=a|b` the guard (refStance.js refGuard, anim.js blockPose, player.js _startBlock). Measured today (headless,
//   the real rig, ?guardSink=b): the chest bowed 24° forward (spX 0.42) over a crouch of only 9 cm, so he folds at the
//   waist and the cloak, hung from the chest, swings out behind him like a tail; the sword elbow winged 20 cm out at the
//   height of the hands (rP); the feet those of the stand (the owner's ?guardFeet=a), both toes turned out; the hands
//   rise 29 cm in two frames (a 0.08 s cross-fade).
//     a  upright: the chest 12° over the hips, the head level, the sword elbow hanging below the grip (the arm solver's
//        wing let go), the hands up over 0.14 s. The feet stay where he stands (?guardFeet=a kept).
//     b  a, and the feet settle into a fighting base over ~0.25 s: the right (rear) foot slides back and turns out, the
//        left points at the foe (bends ?guardFeet=a: offered beside it, never its replacement unless the owner says).
// `?tripoCharge=c|d|e|f` the charge (anim.js chargePose, tripoClip.js _elbow, the cloak's updraft). Measured today: hips 23 cm
//   down over a 91 cm stance with BOTH toes turned out (right 30°, left 23°) and the knees over them (a straddle, bowed
//   from the front); the hips and chest coiled ~52° away, and the updraft lifting the cloak out to his right (a sail from
//   behind); and the Tripo arm solver (tripoElbow) pulling the sword elbow from 25 cm out at his side to the middle of his
//   chest, the forearm standing under the hilt in one line with the blade (the "unnatural angle" Session 26 fixed).
//   The first round's a (the front foot at the foe, 15 cm down, the game's elbow, no updraft) and b (a with half the coil)
//   were turned down (2026-12-07), then c and d (round 2); e and f below, OFF by default until the owner picks.
// `?tripoRunSword=a|b` the run (tripoClip.js TripoClip / TripoGrip._restHand). Measured today (the model's own run clip,
//   ?tripoAnim on): the sword hand rides the clip's free-swinging arm (the elbow 16° .. 117°) at the model's fixed wrist,
//   so every stride the blade swings from 70° down (the tip at the ground) to 62° up (the tip 1.86 m, over his head),
//   up to 30 cm a frame.
//     a  carried: the clip's sword arm swings a third as far about its own mean, and the wrist holds the blade forward
//        and down beside the right leg (the game's carry, ?runSword=g2's line) as the arm swings.
//     b  the game's own run arm and blade (?runSword=g2, the owner's pick for the game's run) on the clip's legs and body.
const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};
// (`def`: the owner's pick, the default on the Tripo look; `?<switch>=0` brings back the motion before it)
const pick = (name, table, def = '0') => {
  const v = q(name);
  return v === '0' ? '0' : v && Object.hasOwn(table, v) ? v : def;
};

// ---------------------------------------------------------------- the guard
// spX: the chest's lean [at once, + with the crouch k] (rad; today 0.16 + 0.26 k); hdX: the head's [ , ] (today -0.12 - 0.2 k);
// rP: the sword elbow's pole (today [-0.85, -0.45, -0.25]); solver: the share of the Tripo arm solver kept (tripoClip.js
// _elbow; today 1: it winged the elbow out level with the hands); blend: the cross-fade in (s; today 0.08);
// feet: null = the stand's (today, ?guardFeet=a), else [right x, z, left x, z] the base it settles into, toes [right, left] (rad)
export const TRIPO_GUARD = Object.freeze({
  a: Object.freeze({ spX: [0.12, 0.06], hdX: [-0.08, -0.06], rP: Object.freeze([-0.5, -0.85, -0.15]), solver: 0.2, blend: 0.14, feet: null }),
  b: Object.freeze({ spX: [0.12, 0.06], hdX: [-0.08, -0.06], rP: Object.freeze([-0.5, -0.85, -0.15]), solver: 0.2, blend: 0.14, feet: Object.freeze([-0.2, -0.3, 0.2, 0.2]), toes: Object.freeze([-0.7, 0.12]), knees: Object.freeze([-0.45, 0.12]) }),
});
// ---------------------------------------------------------------- the charge
// (the owner, 2026-12-07, turned down a and b: "i still don't like the leg placement, angles, overall shape, and the way the
// arms and sword are being held. something about the cape gets twisted too. look at costume 11 on how it did the charge
// there for one of the options but think of a way to make the heavy attack charge to look cool natural and good transition")
// Any field left out is today's (anim.js chargePose): feet [right x, z, left x, z] (m; today -0.18, -0.47, 0.17, 0.44);
// toes [right, left] (rad); knees: the knees' push [right x, left x] (today -0.5, 0.45: both out, a straddle); drop: the
// body's height [settled, more at full charge] (m; today -0.2, -0.05); back: the weight over the rear leg (m; today -0.03);
// turn: [hips settled, + at full, chest on the hips settled, + at full] (rad, + = his left; today -0.28, -0.08, -0.4, -0.14)
// or coil, a share of today's; bow: the chest's lean [settled, + at full] (today 0.2, 0.05); hand: the grip from the right
// shoulder [x his left, y, z ahead, rise at full] (today -0.1, -0.11, 0.31, 0.02); elbow / offElbow: the elbows' poles
// (today [-0.92, -0.06, -0.3] / [0.8, -0.45, 0.35]); blade: [azimuth, elevation settled, at full] (deg; today -82, 80, 74);
// gather: the share of the held press's windup drop kept (anim.js swingPose; today 1); updraft: the share of the cloak's
// updraft (today 1: on this cloak a sail out to his right).
//     c  costume 11's charge (the owner's reference): its feet, knees, sink, hands and blade, on this body. The pose is the
//        one costume 11 runs; what reads better there is its long coat over the wide stance and a cloak that hangs straight.
//        So the same total turn (52° at full) is carried by the hips (35°) more than wrung between hips and chest (19°, not
//        31°): this cloak is skinned from the hips to the chest, and the wring twisted it; no updraft (it sailed); the Tripo
//        arm solver off (the elbows as costume 11's).
//     d  a high guard, new: the front foot at the foe, the rear foot back and turned out with its knee over its toes (no
//        straddle), 11 cm down, the weight back; hips and chest turned together ~45° away (a coil of the whole trunk, not
//        a wring between hips and chest: today's 52° wring twisted the cloak, which is skinned from the hips to the
//        chest); upright; both hands beside his right cheek, elbows down, the blade up beside his head and tipping out and back
//        to his right as it charges.
// (the owner, 2026-12-07, turned down c and d: "i dont like the feet also changing position as the charge happens. the feet
// need to be in the final charge pose from the beginning ... i dont want the character to be doing any bending or twisting
// as the cloak looks really bad. its mainly the back and gcd facing the camera poses and angles that look weird". Measured
// today: within 0.1 s of the press the chest wrings 69° to his right over hips at 30° and the knees fold to 86° (21 cm
// down: Piercing Gale's gather, heavyEntry.js); 0.4 s in, both feet step out 33 cm into the charge's straddle. His stand
// is square, hips -3°, chest -1°.) More fields: feet 'keep' (the feet, toes and all, stay where the charge began: nothing
// steps); from: the body's height the charge starts at (m; today -0.12); bow's third: the lean it starts at (today 0.1);
// wind: the share of the held press's windup turn and lean kept (anim.js swingPose; today 1).
//     e  planted, overhead: the feet where he stood, square (no turn), upright, 5 cm down; from the gather's grip in front
//        both hands rise above and before his forehead (34 cm ahead of the shoulders: at 20 cm the hood hid them from the
//        front and the back, and the blade seemed to grow out of his head), the blade back over his head and out to his
//        right (from straight back it pointed at the game camera, 58° down, whenever he faces away), tipping back as it
//        charges.
//     f  planted, high at his right temple: e's body; the hands beside his right temple, the blade up beside his head and
//        out to his right (today's line, without the coil).
const PLANTED = Object.freeze({
  feet: 'keep', drop: Object.freeze([-0.05, -0.02]), from: -0.05, back: 0, turn: Object.freeze([0, 0, 0, 0]), bow: Object.freeze([0.05, 0, 0.05]),
  gather: 0.25, wind: 0, updraft: 0,
});
export const TRIPO_CHARGE = Object.freeze({
  c: Object.freeze({ drop: [-0.2, -0.05], turn: Object.freeze([-0.46, -0.1, -0.22, -0.12]), gather: 1, elbow: Object.freeze([-0.92, -0.06, -0.3]), updraft: 0 }),
  d: Object.freeze({
    feet: Object.freeze([-0.17, -0.34, 0.13, 0.36]), toes: Object.freeze([-0.8, 0.1]), knees: Object.freeze([-0.9, 0.06]),
    drop: [-0.11, -0.04], back: -0.05, turn: Object.freeze([-0.48, -0.06, -0.2, -0.08]), bow: [0.05, 0.02],
    hand: Object.freeze([-0.06, 0.05, 0.24, 0.03]), elbow: Object.freeze([-0.55, -0.8, -0.2]), offElbow: Object.freeze([0.45, -0.85, 0.25]),
    blade: Object.freeze([-112, 76, 66]), gather: 0.4, updraft: 0,
  }),
  e: Object.freeze({ ...PLANTED, hand: Object.freeze([0.17, 0.32, 0.32, 0.03]), elbow: Object.freeze([-0.7, 0.1, 0.6]), offElbow: Object.freeze([0.7, 0.1, 0.6]), blade: Object.freeze([-155, 62, 52]), flat: Object.freeze([0.9, 0, -0.4]) }),
  f: Object.freeze({ ...PLANTED, hand: Object.freeze([0.0, 0.12, 0.22, 0.03]), elbow: Object.freeze([-0.6, -0.7, -0.1]), offElbow: Object.freeze([0.5, -0.8, 0.3]), blade: Object.freeze([-100, 80, 70]) }),
});
// ---------------------------------------------------------------- the run sword
// swing: the share of the clip's sword-arm swing kept about its mean; carry: the blade the wrist holds toward [azimuth + his
// left, elevation] (deg, body axes), hold of the way from the clip's (the rest of its sway kept), up to bend rad off the
// model's wrist (tripoClip.js REST_BEND 0.15: the model's wrist all but fixed); game: the game's own arm and blade
export const TRIPO_RUN_SWORD = Object.freeze({
  a: Object.freeze({ swing: 0.35, carry: Object.freeze([-14, -26]), hold: 0.75, bend: 0.8, game: false }),
  b: Object.freeze({ bend: 0.8, game: true }),
});

// ---------------------------------------------------------------- out of the guard into the heavy (ADR-guard-charge)
// The owner, 2026-12-07: "while holding guard and pressing into heavy charge attack, the sword gets all messed up". Measured
// (headless, the guard held 0.65 s, the heavy pressed and held): in the heavy's first 7 frames the sword rolls round its own
// line 102°, 40°, 34°, 45°, 45°, 29°, 13° (~310°; from the stand: at most 28° a frame) and the sword hand drops 93 cm (27 cm
// in one frame; from the stand at most 4.5). Two causes: the swing clip sets the blade's flat to its own at once (anim.js
// swingPose: a 90° flip from the guard's flat, which faces the foe), and the guard's half turn of the sword in the hand
// (tripoClip.js GUARD_HAND) unwinds 180° over 0.12 s on top of it; and the held press plays Piercing Gale's windup to its
// gather at the belly (heavyEntry.js), from hands up before his chest, before the charge lifts them back up.
// carry: s over which the hand and the blade roll from the guard's hold to the heavy's, the shorter way round (tripoClip.js
// TripoGrip: one roll of what is left, instead of a flip and a half turn); hold: a held press from the guard keeps the
// guard's hands until it is let go (a tap: the windup then runs the rest of its time) or becomes the charge (rises from
// the guard), instead of dropping to the gather (anim.js update; the blow lands on the frames it did); ease: a tap's windup
// out of the held guard runs over the time it has left as u^ease (1: evenly, the hands left the guard at 38 cm a frame; 2:
// at most 18, today's tap 27).
//     a  the short roll only
//     b  a, and the hands held up from the guard into the charge (the default, the owner's pick 2026-12-07)
export const GUARD_CHARGE = Object.freeze({
  a: Object.freeze({ carry: 0.08, hold: false }),
  b: Object.freeze({ carry: 0.15, hold: true, ease: 2 }),
});

// ---------------------------------------------------------------- the diagonal run (ADR-diag-run)
// The owner, 2026-12-07: "when you hold forward and left or forward and right at the same time and you run diagonally, gcd
// looks like he's running straight and the run animation looks awkward". Measured (the move sheet, W+A with the cursor up
// the screen): he faces the cursor (yaw 180°, player.js _tickLoco: outside a sprint the aim) and travels at -135°, 45° off
// it; the model's run clip (tripoClip.js TripoClip, forward only) plays at full weight from 0 to ~50° off (FWD), so the hips
// swing ±20° round his facing and the planted foot slides 5.5 cm a frame sideways (3.3 m/s at a 4.6 m/s run).
// The turn toward the way he goes, θ (up to max rad, eased at rate 1/s), is shared out: body: the share the whole figure
// turns (his heading as drawn; the gameplay yaw and the aim are untouched); the hips and the legs always run along θ; chest:
// the share of θ the chest keeps on the aim (turning back on the hips); head: the share the head keeps on the aim. In the
// fight stance (locked on, refStance.js: the guard held through the run) the chest and head keep the aim whatever the option.
//     a  the hips lead: the legs and hips on the line he runs, the chest 60 % and the head 90 % still on the aim
//     b  he turns to run where he goes: the whole figure along θ, the head 40 % back toward the aim (the default, the
//        owner's pick 2026-12-07)
export const DIAG_RUN = Object.freeze({
  a: Object.freeze({ body: 0, chest: 0.6, head: 0.9, max: 1.3, rate: 10 }),
  b: Object.freeze({ body: 1, chest: 0, head: 0.4, max: 1.3, rate: 10 }),
});

// ---------------------------------------------------------------- the run's sword swing (ADR-run-swing)
// The owner, 2026-12-08: "i don't like how the sword moves left and right left and right while gcd is running, especially
// while running down towards the camera. the sword should be moving front and back based on the arm motions of the running
// animation". Measured (`?tripoRunSword=a`, headless, the run straight ahead, body axes): each stride the sword hand swings
// 48 cm fore and aft AND 26 cm across him (ahead it comes in to his middle, back it goes out past his hip: the clip's
// free arm swings across the chest), the blade's heading 14° side to side, the point 34 cm side to side.
// Joint space, on the clip's sword arm (tripoClip.js TripoClip, `?tripoRunSword=a` only): of each arm joint's swing about
// its mean only the turn round the shoulder's (the elbow's) side-to-side axis is kept (a pendulum along his side: the hand
// stays beside his hip, the arm swings front and back), arm of it (today's a: 0.35), the upper arm first turned back by
// steady of the chest's twist on the hips (the clip's chest turns ±16° a stride and carried the arm with it); the blade's carry pitched with the
// upper arm, pitch of its turn (the point rises as the arm comes forward, drops behind as it goes back), its heading kept,
// held hold of the way (today's a: 0.75, the clip hand's own sway the rest).
//     a  the pendulum: the arm along his side, the blade pitching with it, rigid in the fist (the wrist 24 cm side to side
//        → 6, the point 37 → 6; the hand 45 cm fore and aft → 62, the blade pitching 48° → 66°)
// (the owner, 2026-12-08, picked a, with a note: "the right hand arm and forearm in the front view angle and animation is
// stiff and looks unnatural. the left arm motion and animation looks natural so try to get the right arm to move like
// that". Measured on a: the sword elbow bends 41° .. 57° a stride, the free elbow 20° .. 90°; the free wrist rises and
// falls 37 cm, the sword wrist 22.) mirror: the sword arm plays the free arm's own motion (the clip's left arm, mirrored,
// shift of the cycle on: the clips' two arms match best a quarter cycle apart), arm of the upper arm's swing about its
// mean and fore of the elbow's, side of the turn across him; the blade's carry pitched with the FOREARM, pitch of its
// swing about its running mean, never lower than low deg below level, the carry raised lift deg; held hold of the way.
//     b  the free arm's motion at 0.7 (the elbow 15° .. 77°, the wrist rising and falling 34 cm); the blade's heading held
//        (within 8°), pitching with the forearm (48° below level .. 40° above: front and back with the arm); its point
//        14 cm off the ground at the lowest (today 13); the glove 27° off its forearm at most (a 25, today 20). Like the
//        free hand the sword hand comes in across him as the arm swings forward: 33 cm side to side (a 6, today 24).
//        (the owner's pick, 2026-12-08: the default)
// (tried: all of the free arm's swing (1): the wrist could not hold the blade on a forearm swinging ~140° a stride, the
// glove 52° off its forearm (tripohands' limit 35) and the blade flipped back; the arm held against the chest's twist
// (a's steady): across him 48 cm, worse; a third of the swing across him: 34 cm, no gain (it is the elbow's hinge, which
// brings the fist in as it bends); the elbow flared out as the fist comes forward, to keep the hand on a line (18 cm):
// the wrist could not hold the blade on that forearm, it swung 35° and popped 23° in two frames; the blade pitched with
// the upper arm (as a): its whole swing stood the point on the ground; a blade lagging the arm 0.07 s: as a at the game
// camera)
// (the owner, 2026-12-26, of b: "i dont like how the sword is moving during the run". Measured as drawn: the sword arm
// swings as hard as the empty one with the blade tied to its forearm, so each stride the fist goes 83 cm fore and aft, 43 up
// and down and 41 across him, the elbow flies up behind his back with the point at the ground, then the blade whips up past
// his head: 79° in all, 12° a frame, 19° in a sprint; from the game camera it is hidden behind him, then not.) carry: he
// carries it. The fist has a path of its own, one smooth swing a stride hung from where the clip holds the shoulder, and
// the arm is solved to it (tripoClip.js _carryArm): the elbow works under a blade that stays ahead of him, beside the leg.
// [the walk's, the run's], body axes, m: at the fist's middle from the shoulder; reach, across, rise half its swing ahead,
// inward, up; dip its bob twice a stride; lead its phase (of a stride); follow the share of the shoulder's own way it goes
// along; pole the elbow's side; pitch the blade's [middle, swing either way], deg, lag of a stride behind the fist.
//     c  steady: the fist 60 cm fore and aft, 18 up and down, 18 across him, the elbow 32° .. 85°, the blade level within 9°
//     d  livelier: 67, 22 and 19 cm, the elbow 28° .. 94°, the blade within 19°
//        (both: the blade's heading as b's, 1.5° / 3.1° a frame at most, its forearm 50° .. 91° off it, the steel 11 cm and
//        more off every part of him, b's own; a first c bent the elbow 48°, under tripohands' limit for "stiff")
export const RUN_SWING = Object.freeze({
  a: Object.freeze({ arm: 0.45, steady: 1, pitch: 1.0, hold: 1 }),
  b: Object.freeze({ mirror: true, shift: 0.25, arm: 0.7, fore: 0.7, side: 1, pitch: 0.7, low: 55, lift: 12, hold: 1 }),
  c: Object.freeze({
    hold: 1,
    carry: Object.freeze([
      Object.freeze({ at: [-0.12, -0.5, 0.03], reach: 0.12, across: 0.02, rise: 0.01, dip: 0.012, lead: 0.07, pitch: [-10, 5], lag: 0.06, follow: 0.6, pole: [-0.5, 0.1, -1] }),
      Object.freeze({ at: [-0.14, -0.445, 0.015], reach: 0.246, across: 0.071, rise: 0.016, dip: 0.05, lead: 0.108, pitch: [-4, 9], lag: 0.06, follow: 0.56, pole: [-0.728, 0.352, -1] }),
    ]),
  }),
  d: Object.freeze({
    hold: 1,
    carry: Object.freeze([
      Object.freeze({ at: [-0.12, -0.5, 0.03], reach: 0.12, across: 0.02, rise: 0.01, dip: 0.012, lead: 0.07, pitch: [-10, 5], lag: 0.06, follow: 0.6, pole: [-0.5, 0.1, -1] }),
      Object.freeze({ at: [-0.133, -0.424, -0.038], reach: 0.264, across: 0.079, rise: 0.009, dip: 0.057, lead: 0.08, pitch: [-4.263, 19], lag: 0.06, follow: 0.676, pole: [-0.861, -0.226, -1] }),
    ]),
  }),
});

// the owner's picks, 2026-12-07 (the decision page): guard b, run sword a; neither charge (a new one is being made)
export const TRIPO_GUARD_ID = pick('tripoGuard', TRIPO_GUARD, 'b');
export const TRIPO_CHARGE_ID = pick('tripoCharge', TRIPO_CHARGE);
export const TRIPO_RUN_SWORD_ID = pick('tripoRunSword', TRIPO_RUN_SWORD, 'a');
// the owner's picks, 2026-12-07 (the decision page): guard into the charge b, the diagonal run b (`=0` the motion before)
export const GUARD_CHARGE_ID = pick('guardCharge', GUARD_CHARGE, 'b');
export const DIAG_RUN_ID = pick('diagRun', DIAG_RUN, 'b');
// the owner's pick, 2026-12-08 (round 2 of the decision page): the run's sword swing b (`=a` the pendulum, `=0` the swing before)
export const RUN_SWING_ID = pick('runSwing', RUN_SWING, 'b');
/** A rig wearing the Tripo model. */
export const isTripoRig = (rig) => rig?.loadout?.waist === 'tripo.coat';
/** The guard / charge / run-sword option for this rig, or null (today's motion). */
export const tripoGuard = (rig) => (isTripoRig(rig) ? TRIPO_GUARD[TRIPO_GUARD_ID] ?? null : null);
export const tripoCharge = (rig) => (isTripoRig(rig) ? TRIPO_CHARGE[TRIPO_CHARGE_ID] ?? null : null);
export const tripoRunSword = (rig) => (isTripoRig(rig) ? TRIPO_RUN_SWORD[TRIPO_RUN_SWORD_ID] ?? null : null);
export const diagRun = (rig) => (isTripoRig(rig) ? DIAG_RUN[DIAG_RUN_ID] ?? null : null);
export const guardCharge = (rig) => (isTripoRig(rig) ? GUARD_CHARGE[GUARD_CHARGE_ID] ?? null : null);
export const runSwing = (rig) => (isTripoRig(rig) ? RUN_SWING[RUN_SWING_ID] ?? null : null);

// THE SWORD ARM OUT OF HIS CHEST IN THE CHARGE (ADR-tripo-guard-run, round 10; the owner, 2026-12-07: "during the heavy
// charge up, the right arm like disappears and clips"). In today's charge (no `?tripoCharge=`) the arm solver (tripoClip.js
// _elbow) sets the elbow from the fist: the forearm runs out of the fist as the model's wrist holds it, and with the
// blade's flat turned as today's (anim.js chargePose: 0.8, 0.3, -0.5) the forearm came from his left: the elbow 9 cm past
// the middle of his chest and 5 cm before it, the upper arm through his chest, and the coat hid two thirds of the arm
// (from behind 83 %, from his right 64 %). Here the fist is turned half round the upright blade (the flat's plane all
// but the same, so the blade reads as it did): the forearm comes from his right, the elbow 27 cm out to his right and
// 24 cm ahead, a little below the shoulder; the arm hidden 18 % (behind 23 %, his right 4 %), posed at once. (The glove's
// angle to its forearm when he presses the charge depends on the stance he pressed from, as today's: 32-48°, today 12-47°.) Turning the solver off instead brought the elbow out but left the glove 137° off its forearm.
// `?tripoChargeArm=0`: today's fist. Only with no `?tripoCharge=` option (each option keeps its own flat).
// (with tripoClip.js CHARGE_ELBOW_OUT, the elbow's pole leant out in the charge, and anim.js turnFlat: turned to over 0.25 s)
export const TRIPO_CHARGE_FLAT = Object.freeze([-0.9, -0.3, 0.25]);
// (`?tripoChargeArm=x,y,z`: another flat, to tune)
const CHARGE_ARM = (() => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('tripoChargeArm') : null;
    if (v === '0') return null;
    const a = v ? v.split(',').map(Number) : null;
    return a && a.length === 3 && a.every(Number.isFinite) ? a : TRIPO_CHARGE_FLAT;
  } catch {
    return TRIPO_CHARGE_FLAT;
  }
})();
/** The blade's flat in today's charge on the Tripo rig (TRIPO_CHARGE_FLAT), or null (today's). */
export const tripoChargeFlat = (rig) => (CHARGE_ARM && isTripoRig(rig) && !tripoCharge(rig) ? CHARGE_ARM : null);
