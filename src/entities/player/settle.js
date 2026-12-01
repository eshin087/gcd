// Two settles the owner flagged on the move sheets' clips (2026-11-30 ratings, ADR-308):
//
//   ?guardFeet=  the guard's feet. The owner: "its legs seem to move too much unncessary and looks unnatural".
//                Raised from the fight hold (the right foot a short step ahead, ADR-275), the braced guard
//                (REF_GUARD.feet) set the LEFT foot ahead: every guard swapped the feet, each one travelling
//                ~0.6 m in and ~0.6 m out again (1.27 m per foot over a guard raised, held 1 s and lowered,
//                standing still).
//     today   before: the feet swap into REF_GUARD.feet
//     a       (the owner's pick, the default) the feet stay where he stands (the hold's in a fight, the stand's at ease); the crouch, the knees
//             out and the lean make the brace; the hips keep the stance's turn, the chest the guard's
//     b       as a, and the rear foot takes one short brace step back and out (14 cm), and back on release
//
//   ?rollRise=   the dodge roll's get-up. The owner: the roll is good, "the sword motion from roll to getup
//                doesn't follow". The blade swung on its own twice: at the end of the turn (0.33 - 0.43 s) it
//                flipped from ahead of him to trailing back-down, 13° a frame against his spine, the point at
//                ~22 m/s; and after the roll, with the sword hand already home, the stance's settle swung it
//                ~160° round his right side alone (15-17° a frame, 0.62 - 0.83 s).
//     today   before
//     a       the point ahead: from the end of the turn the blade keeps its line in the world (it stops turning
//             over with him), he lands with the point on the grass ahead of him at his right and slides with it
//             there; the get-up lifts it into the hold with the hand, the two together
//     b       (the owner's pick, the default) the point out at his side: the same, the blade held out to his right, low, through the landing and
//             the slide; the get-up brings it round to the front with the hand
//
//   ?rollKnee=   the roll's right knee (ADR-roll-knee). Measured: as the tuck let go (0.36 - 0.44 s) the feet were
//                blended from points on his body (the tuck) to their kneel spots on the GROUND while the body was
//                still turning over at ~20 rad/s, so in his own frame the right foot's target swept up through
//                hip height behind him; the folded leg's knee swung ~180° round the leg's line in three frames
//                (55°, 44°, 85°), falling 1 m, 0.54 m in one frame, and the floor clamp finished the flip.
//     0       before
//     a       (the default) the kneel spots turn over with him until the turn ends: through the tuck's release
//             (now 0.30 - 0.42 s) each is rotated about his pivot by 3/4 of the pitch still to come, so the feet go
//             from the tuck to the kneel below the hip; from 0.44 s (upright) the spots are the ground's, as before
//
//   ?rollTurn=   the end of the roll's turn (ADR-roll-turn). Measured: the body's pitch was piecewise linear and ran
//                fastest last (20 rad/s from 0.32 s) straight into upright at 0.44 s, where it stopped dead: the
//                pelvis turned 17°, 7°, then 0° a frame.
//     0       before
//     a       (the default, the owner's pick 2026-11-30) eased: from 0.32 s the turn slows into upright (0.46 s);
//             0.48 s left him 15° short at the kneel and costume 11's streamer in the grass
//     b       carried: he comes upright at 0.45 s still turning, rolls ~10° on over the kneel and settles back by 0.6 s
//
// Every writer here only writes a pose: no allocation, never throws.
import { smoothstep } from '../../core/math.js';

const q = (name) => {
  try {
    return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null;
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------- the switches
export const GUARD_FEET_IDS = Object.freeze(['today', 'a', 'b']);
export const GUARD_FEET_NAMES = Object.freeze({
  today: 'the feet swap into the braced guard (before)',
  a: 'the feet stay where he stands (the owner’s pick, the default)',
  b: 'the feet stay, the rear foot braces back a short step',
});
export const ROLL_RISE_IDS = Object.freeze(['today', 'a', 'b']);
export const ROLL_RISE_NAMES = Object.freeze({
  today: 'the blade flips back for the slide and swings round alone after (before)',
  a: 'the point ahead: the blade keeps its line, lands on the grass ahead, rises with the hand',
  b: 'the point out at his side through the slide, round to the front with the hand (the owner’s pick, the default)',
});
export const ROLL_KNEE_IDS = Object.freeze(['0', 'a']);
export const ROLL_KNEE_NAMES = Object.freeze({
  0: 'the feet swept up past the hip as the tuck let go: the right knee flipped round (before)',
  a: 'the kneel spots turn over with him until he is upright: the knee comes down in front (the default)',
});
export const ROLL_KNEE_DEFAULT = 'a';
export const ROLL_TURN_IDS = Object.freeze(['0', 'a', 'b']);
export const ROLL_TURN_NAMES = Object.freeze({
  0: 'the turn stops dead as he comes upright (before)',
  a: 'eased: the turn slows into upright',
  b: 'carried: he rolls on a little past upright over the kneel and settles back',
});
export const ROLL_TURN_DEFAULT = 'a';
/** The end of the turn per mode: Hermite knots [t (s), pitch (rad), rate (rad/s)] taking over from the roll's own
 *  keys at the first one (0.32 s, its rate there: 16.25 rad/s). */
const TAU = Math.PI * 2;
export const ROLL_TURN = Object.freeze({
  a: Object.freeze([[0.32, 3.85, 16.25], [0.46, TAU, 0]]),
  b: Object.freeze([[0.32, 3.85, 16.25], [0.45, TAU, 8], [0.51, TAU + 0.18, 0], [0.6, TAU, 0]]),
});
/** The defaults: the owner's picks (2026-11-30, from the films: the guard's `a`, the roll's `b`; ADR-308). */
export const GUARD_FEET_DEFAULT = 'a';
export const ROLL_RISE_DEFAULT = 'b';
const pick = (ids, v, d) => (ids.includes(String(v)) ? String(v) : d);
const S = {
  feet: pick(GUARD_FEET_IDS, q('guardFeet'), GUARD_FEET_DEFAULT),
  rise: pick(ROLL_RISE_IDS, q('rollRise'), ROLL_RISE_DEFAULT),
  knee: pick(ROLL_KNEE_IDS, q('rollKnee'), ROLL_KNEE_DEFAULT),
  turn: pick(ROLL_TURN_IDS, q('rollTurn'), ROLL_TURN_DEFAULT),
};
export const rollTurnMode = () => S.turn;
export function setRollTurn(id) {
  S.turn = pick(ROLL_TURN_IDS, id, ROLL_TURN_DEFAULT);
  return S.turn;
}
export const rollKneeMode = () => S.knee;
export function setRollKnee(id) {
  S.knee = pick(ROLL_KNEE_IDS, id, ROLL_KNEE_DEFAULT);
  return S.knee;
}
/** `?rollKnee=a`: the roll's clock (s) over which the kneel spots start turning over with him (the tuck still
 *  holds the feet then, so the launch and the ball are untouched). */
export const ROLL_KNEE_AT = [0.26, 0.34];
/** `?rollKnee=a`: how much of the turn still to come the kneel spots turn by. All of it put the right knee on the
 *  grass at 0.40 s with the body still 25° short of upright, and the robe's and the shroud's rear panel, pushed out
 *  by that knee, under the grass (12 cm); 0.70 - 0.80 keeps the hem up (swept), under 0.7 the knee flips again. */
export const ROLL_KNEE_SHARE = 0.75;
/** `?rollKnee=a`: when the tuck lets the knees go (s; the roll before: 0.34 - 0.42). */
export const ROLL_KNEE_RELEASE = [0.3, 0.42];
export const guardFeetMode = () => S.feet;
export const rollRiseMode = () => S.rise;
/** Lab / tests: switch live. Return the id now set. */
export function setGuardFeet(id) {
  S.feet = pick(GUARD_FEET_IDS, id, GUARD_FEET_DEFAULT);
  return S.feet;
}
export function setRollRise(id) {
  S.rise = pick(ROLL_RISE_IDS, id, ROLL_RISE_DEFAULT);
  return S.rise;
}

// ---------------------------------------------------------------- the guard's feet
/** The rear foot's brace (`b`): back along his facing and out to its own side (model m). */
export const GUARD_BRACE = { back: 0.14, out: 0.03 };
/**
 * Where the guard's feet settle (`a` / `b`): the stance he stands in, at ease (`st`) and in the fight (`rd`),
 * blended by `f` (0 at ease, 1 the fight, eased as the stance's own blend). Writes `out` = [right x, z, left x, z,
 * right toe yaw, left toe yaw]. `stToes` / `rdToes` [right, left].
 */
export function guardFeet(out, f, st, rd, stToes, rdToes, mode) {
  const k = f * f * (3 - 2 * f);
  out[0] = st.rF[0] + (rd.rF[0] - st.rF[0]) * k;
  out[1] = st.rF[1] + (rd.rF[1] - st.rF[1]) * k;
  out[2] = st.lF[0] + (rd.lF[0] - st.lF[0]) * k;
  out[3] = st.lF[1] + (rd.lF[1] - st.lF[1]) * k;
  out[4] = stToes[0] + (rdToes[0] - stToes[0]) * k;
  out[5] = stToes[1] + (rdToes[1] - stToes[1]) * k;
  if (mode === 'b') {
    // the rear foot (the one further back along his facing) braces back and out
    const B = GUARD_BRACE;
    if (out[3] <= out[1]) {
      out[2] += B.out;
      out[3] -= B.back;
    } else {
      out[0] -= B.out;
      out[1] -= B.back;
    }
  }
  return out;
}

// ---------------------------------------------------------------- the roll's line
/** The blade's direction in his upright frame (x his left, y up, z ahead) it lands and slides with: `a` the
 *  point on the grass ahead at his right, `b` out to his right, low. `from` / `to`: the eased hand-over from
 *  the roll's own keys (s) onto the held line, `land`: the line reached. */
export const ROLL_LINE = {
  a: [-0.35, -0.55, 0.76],
  b: [-0.86, -0.42, 0.29],
  from: 0.24, to: 0.32, // the roll's own keys hand over to the held line (from its direction at `at`)
  at: 0.3,
  land: 0.46,
};
/** A direction in his upright frame → body axes under the forward roll's pitch (rad; the body joint turns
 *  about his x axis: upright y' = y cos - z sin, z' = y sin + z cos). Writes p[i..i+2]. */
export function uprightToBody(p, i, x, y, z, pitch) {
  const c = Math.cos(pitch), s = Math.sin(pitch);
  p[i] = x;
  p[i + 1] = y * c + z * s;
  p[i + 2] = -y * s + z * c;
}
/** Body axes → his upright frame under the pitch. Writes out[0..2]. */
export function bodyToUpright(out, x, y, z, pitch) {
  const c = Math.cos(pitch), s = Math.sin(pitch);
  out[0] = x;
  out[1] = y * c - z * s;
  out[2] = y * s + z * c;
  return out;
}
/** How far the roll's blade has been handed over to the held line at roll time t (0..1). */
export const rollLineK = (t) => smoothstep(ROLL_LINE.from, ROLL_LINE.to, t);
/** How far along the held line from the roll's direction at `at` to the landing line (0..1). */
export const rollLineU = (t) => smoothstep(ROLL_LINE.at, ROLL_LINE.land, t);
