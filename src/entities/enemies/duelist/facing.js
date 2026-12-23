import { clamp, wrapAngle } from '../../../core/math.js';
import { lookOf } from './lookSwitch.js';

// HE KEEPS FACING A HERO WHO COMES AT HIM (`?face=0|a`, the Lab's LOOKS row; ADR-face-the-hero). Every windup, step-in and
// dash is aimed where the hero will BE by the blow, up to 0.5 s ahead (brain.js _lead), as if nothing stood in his way. But
// the boss does: a hero who runs straight at him was led THROUGH him, to a spot behind his back, so the boss spun round and
// struck the other way. Measured 2026-12-22 in whole fights, all nine: his back was turned for 0.1 s or more (up to 1.9 s)
// before 47 % of the blows at a hero who ran or sprinted at him, and as good as never at one who circled him, which is why
// no test had seen it.
// With 'a':
//   the lead goes round his body  where the hero's own way runs into the boss he is led as he will really go: pushed off it, round it
//                                 and on. (Ended there instead, a hero who sprinted past his shoulder from 3 m off was
//                                 missed by half of the blows, where the game before hit him with seven of eight.)
//   and 60 degrees to the side    never so far ahead that the boss turns away from a hero who is still coming; only in the last
//                                 tenth of a second that he turns, 85: he whirls round with one who runs past
// A hero who stands, backs away or circles is led exactly as before; so is one under a boss in the air (he can run under
// him). Its timing, reach and damage never change. Read live. `a` is the owner's pick ("Running straight at a boss",
// 2026-12-22), '0' = as before.
export const FACE = Object.freeze({
  /** rad: the furthest he looks ahead of where the hero is now. At sword's reach a hero who circles is led 44 degrees at a
   *  run and 56 at a sprint, so his aim at that one is untouched. */
  cap: Math.PI / 3,
  /** rad, s: and in the last `late` s before he stops turning (by then the hero is at his shoulder). */
  lateCap: 1.48,
  late: 0.1,
  /** s: the way round his body is followed in steps of at most this. */
  step: 0.025,
});

export const faceOn = () => lookOf('face', '0') === 'a';

/** How long, at most `k` s, the hero of `s` (brain._sense) can go on the way he is going before he runs into the boss's own
 *  body, `r` m from its middle. */
export function untilMet(s, k, r) {
  const b = s.dx * s.vx + s.dz * s.vz; // (< 0: he is coming closer)
  if (!(b < 0)) return k;
  const c = s.dx * s.dx + s.dz * s.dz - r * r;
  if (c <= 0) return 0;
  const a = s.vx * s.vx + s.vz * s.vz, q = b * b - a * c;
  return q < 0 ? k : Math.min(k, (-b - Math.sqrt(q)) / a); // (q < 0: he goes by without touching him)
}

/** The hero of `s` in `k` s, written into `out` (dx, dz, dist, ang), as a boss sees him who turns for `togo` s more: on his way,
 *  round the boss's body (`r` m from its middle) where he runs into it (the push of player._collide), and no further round than FACE says. */
export function leadRound(s, k, r, togo, out) {
  const met = untilMet(s, k, r);
  let x = s.dx + s.vx * met, z = s.dz + s.vz * met;
  if (met < k) {
    const n = Math.ceil((k - met) / FACE.step), h = (k - met) / n;
    for (let i = 0; i < n; i++) {
      x += s.vx * h;
      z += s.vz * h;
      const l = Math.hypot(x, z);
      if (l < r && l > 1e-4) {
        x *= r / l;
        z *= r / l;
      }
    }
  }
  out.dx = x;
  out.dz = z;
  out.dist = Math.hypot(x, z);
  out.ang = Math.atan2(x, z);
  const cap = FACE.cap + (FACE.lateCap - FACE.cap) * (1 - clamp(togo / FACE.late, 0, 1)), w = wrapAngle(out.ang - s.ang);
  if (Math.abs(w) > cap) {
    out.ang = s.ang + clamp(w, -cap, cap);
    out.dx = Math.sin(out.ang) * out.dist;
    out.dz = Math.cos(out.ang) * out.dist;
  }
  return out;
}
