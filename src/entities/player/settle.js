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
/** The defaults: the owner's picks (2026-11-30, from the films: the guard's `a`, the roll's `b`; ADR-308). */
export const GUARD_FEET_DEFAULT = 'a';
export const ROLL_RISE_DEFAULT = 'b';
const pick = (ids, v, d) => (ids.includes(String(v)) ? String(v) : d);
const S = {
  feet: pick(GUARD_FEET_IDS, q('guardFeet'), GUARD_FEET_DEFAULT),
  rise: pick(ROLL_RISE_IDS, q('rollRise'), ROLL_RISE_DEFAULT),
};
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
