import { clamp, wrapAngle } from '../../../core/math.js';
import { lookOf } from './lookSwitch.js';

// HE KEEPS FACING A HERO WHO COMES AT HIM (`?face=0|a`, the Lab's LOOKS row; ADR-face-the-hero). Every windup, step-in and
// dash is aimed where the hero will BE by the blow, up to 0.5 s ahead (brain.js _lead), as if nothing stood in his way. But
// the boss does: a hero who runs straight at him was led THROUGH him, to a spot behind his back, so the boss spun round and
// struck the other way. Measured 2026-12-22 in whole fights, all nine: his back was turned for 0.1 s or more before 44 %
// of the blows at a hero who ran at him and 47 % at a sprint (up to 1.9 s), and as good as never at one who circled him,
// which is why no test had seen it.
// With 'a':
//   the lead stops at his body    where the hero's own way would run into him, that is as far as he can get
//   and 60 degrees to the side    one who runs past close by is still led, but never so far that the boss turns away from
//                                 him before he has passed
// A hero who stands, backs away or circles is led exactly as before; so is one under a boss in the air (he can run under
// him). Its timing, reach and damage never change. Read live.
export const FACE = Object.freeze({
  /** rad: the furthest he looks ahead of where the hero is now. At sword's reach a hero who circles is led 44 degrees at a
   *  run and 56 at a sprint, so his aim at that one is untouched. */
  cap: Math.PI / 3,
});

export const faceOn = () => lookOf('face', '0') === 'a';

/** How long, at most `k` s, the hero of `s` (brain._sense) can go on the way he is going before the boss's own body stops
 *  him, `r` m from its middle. */
export function untilMet(s, k, r) {
  const b = s.dx * s.vx + s.dz * s.vz; // (< 0: he is coming closer)
  if (!(b < 0)) return k;
  const c = s.dx * s.dx + s.dz * s.dz - r * r;
  if (c <= 0) return 0;
  const a = s.vx * s.vx + s.vz * s.vz, q = b * b - a * c;
  return q < 0 ? k : Math.min(k, (-b - Math.sqrt(q)) / a); // (q < 0: he goes by without touching him)
}

/** The hero as led, `out` (dx, dz, dist, ang), kept within FACE.cap of where he is now, `ang`. */
export function capTurn(out, ang) {
  const w = wrapAngle(out.ang - ang);
  if (Math.abs(w) <= FACE.cap) return out;
  out.ang = ang + clamp(w, -FACE.cap, FACE.cap);
  out.dx = Math.sin(out.ang) * out.dist;
  out.dz = Math.cos(out.ang) * out.dist;
  return out;
}
