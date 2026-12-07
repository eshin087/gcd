// THE TRIPO HERO'S GUARD, CHARGE AND RUN SWORD (ADR-tripo-guard-run; the owner, 2026-12-07, of the game's hero, the Tripo
// segmented look: "when guarding, the cloak, leg, and arm angle and character bent pose looks very off and awkward ... the
// foot placement looks unnatural too. same while heavy charging. while running, the sword movement, animation, and angle
// looks off and bad"). Three switches, each OFF by default (today's motion) until the owner picks; only a rig wearing the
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
// `?tripoCharge=a|b` the charge (anim.js chargePose, tripoClip.js _elbow, the cloak's updraft). Measured today: hips 23 cm
//   down over a 91 cm stance with BOTH toes turned out (right 30°, left 23°) and the knees over them (a straddle, bowed
//   from the front); the hips and chest coiled ~52° away, and the updraft lifting the cloak out to his right (a sail from
//   behind); and the Tripo arm solver (tripoElbow) pulling the sword elbow from 25 cm out at his side to the middle of his
//   chest, the forearm standing under the hilt in one line with the blade (the "unnatural angle" Session 26 fixed).
//     a  the front foot points at the foe, the rear turns out, the knees over them; 15 cm down, not 23 (and the gather
//        before it, on the stand's feet, 40 % of its 21 cm squat); the game's elbow
//        (out and a little down), not the solver's; the cloak hangs (no updraft on this look).
//     b  a, and the coil halved: hips and chest turned ~27° away, not ~52°.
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
// toes [right, left] (rad; today -0.5, 0.4); knees: the knees' push [right x, left x] (today -0.5, 0.45); drop: the body's
// height [settled, more at full charge] (m; today -0.2, -0.05); coil: the share of today's hip / chest turn;
// gather: the share of the held press's windup drop kept (anim.js swingPose; today 1: a 21 cm squat on the stand's feet);
// elbow: the sword elbow's pole once lifted (today [-0.92, -0.06, -0.3]); updraft: the share of the cloak's updraft
export const TRIPO_CHARGE = Object.freeze({
  a: Object.freeze({ toes: Object.freeze([-0.75, 0.08]), knees: Object.freeze([-0.6, 0.1]), drop: [-0.15, -0.02], coil: 1, gather: 0.4, elbow: Object.freeze([-0.85, -0.4, -0.25]), updraft: 0 }),
  b: Object.freeze({ toes: Object.freeze([-0.75, 0.08]), knees: Object.freeze([-0.6, 0.1]), drop: [-0.15, -0.02], coil: 0.5, gather: 0.4, elbow: Object.freeze([-0.85, -0.4, -0.25]), updraft: 0 }),
});
// ---------------------------------------------------------------- the run sword
// swing: the share of the clip's sword-arm swing kept about its mean; carry: the blade the wrist holds toward [azimuth + his
// left, elevation] (deg, body axes), hold of the way from the clip's (the rest of its sway kept), up to bend rad off the
// model's wrist (tripoClip.js REST_BEND 0.15: the model's wrist all but fixed); game: the game's own arm and blade
export const TRIPO_RUN_SWORD = Object.freeze({
  a: Object.freeze({ swing: 0.35, carry: Object.freeze([-14, -26]), hold: 0.75, bend: 0.8, game: false }),
  b: Object.freeze({ bend: 0.8, game: true }),
});

// the owner's picks, 2026-12-07 (the decision page): guard b, run sword a; neither charge (a new one is being made)
export const TRIPO_GUARD_ID = pick('tripoGuard', TRIPO_GUARD, 'b');
export const TRIPO_CHARGE_ID = pick('tripoCharge', TRIPO_CHARGE);
export const TRIPO_RUN_SWORD_ID = pick('tripoRunSword', TRIPO_RUN_SWORD, 'a');
/** A rig wearing the Tripo model. */
export const isTripoRig = (rig) => rig?.loadout?.waist === 'tripo.coat';
/** The guard / charge / run-sword option for this rig, or null (today's motion). */
export const tripoGuard = (rig) => (isTripoRig(rig) ? TRIPO_GUARD[TRIPO_GUARD_ID] ?? null : null);
export const tripoCharge = (rig) => (isTripoRig(rig) ? TRIPO_CHARGE[TRIPO_CHARGE_ID] ?? null : null);
export const tripoRunSword = (rig) => (isTripoRig(rig) ? TRIPO_RUN_SWORD[TRIPO_RUN_SWORD_ID] ?? null : null);
