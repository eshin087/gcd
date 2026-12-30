// `?cleanJoin=c` (ADR-hero-refine): out of one move into the coil of a charge with the swing he is still in.
//
// A cross-fade out of a pose that stands still starts every join from nothing: his whole body stops in the frame a held heavy
// becomes a charge, and starts again in the next. Here the new take plays from its first frame and what he is drawn off it
// (each joint its own turn, as a vector) runs out over the join: from as far off as he is, at the speed he is moving. A fast
// cut is let run on, but only so far (`run`), and the end of it is as soft as it would be out of rest.
import { Quaternion, Vector3 } from 'three';

const { atan2, max, min, sqrt } = Math;
export const CARRY = {
  run: 0.38, // rad: how far a joint may run on past where it was
  slip: 0.07, // m: and his hips
  hand: 0.045, // m a tick: how fast a hand goes there, about, and so how long it takes ...
  turn: 0.06, // ... rad a tick: his chest ...
  blade: 0.11, // ... and the sword
  least: 8, // ticks
  most: 20,
};
const q0 = new Quaternion(), q1 = new Quaternion(), out = new Vector3(), was = new Vector3();

/** The turn `q` as a vector: its axis, as long as its angle. The shorter way round, or the one nearer to `like`. */
function log(v, q, like = null) {
  const s = q.w < 0 ? -1 : 1, n = sqrt(q.x * q.x + q.y * q.y + q.z * q.z);
  if (n < 1e-7) return v.set(0, 0, 0);
  const a = 2 * atan2(n, q.w * s);
  v.set(q.x, q.y, q.z).multiplyScalar((s * a) / n);
  if (like && v.dot(like) < 0 && a > 2.2) v.multiplyScalar((a - 2 * Math.PI) / a);
  return v;
}
function exp(q, v) {
  const a = v.length();
  return a < 1e-7 ? q.identity() : q.setFromAxisAngle(was.copy(v).multiplyScalar(1 / a), a);
}
/** One channel's way home: `x` off at the start, moving at `v` (a tick); `cap`: how far that may carry it. */
function rest(o, x, v, t, n, cap) {
  const u = min(1, t / n), speed = v.length();
  o.copy(x).multiplyScalar((1 - u) ** 2 * (1 + 2 * u));
  if (speed > 1e-7) {
    const long = min(n, cap / (0.1482 * speed)), k = min(1, t / long); // (as far as that goes, whatever the speed)
    o.addScaledVector(v, long * k * (1 - k) ** 2);
  }
  return o;
}

export class Carry {
  t = 0; // ticks
  /**
   * Channels as `performance.js` reads them (`parts`): `now` as he is drawn, `before` a tick of `step` earlier (or null), and
   * the take he goes into at those two moments (`goal`, `earlier`).
   */
  constructor(now, before, step, goal, earlier) {
    this.turns = now.turns.map((q, i) => {
      const x = log(new Vector3(), q1.copy(goal.turns[i]).invert().premultiply(q)), v = new Vector3();
      if (before) v.copy(x).sub(log(out, q1.copy(earlier.turns[i]).invert().premultiply(before.turns[i]), x)).multiplyScalar(1 / step);
      return [x, v];
    });
    this.moves = now.moves.map((p, i) => {
      const x = p.clone().sub(goal.moves[i]), v = new Vector3();
      if (before) v.copy(x).sub(out.copy(before.moves[i]).sub(earlier.moves[i])).multiplyScalar(1 / step);
      return [x, v];
    });
    this.n = CARRY.least;
  }
  /** It takes so long: by how far his hand, his chest and the sword have to go. */
  last(far, chest, blade) {
    this.n = max(CARRY.least, min(CARRY.most, max(far / CARRY.hand, chest / CARRY.turn, blade / CARRY.blade)));
    return this;
  }
  get done() {
    return this.t >= this.n;
  }
  /** A joint's turn in the take, with what he is still off it. */
  turn(i, q) {
    return this.done ? q : q.premultiply(exp(q0, rest(out, ...this.turns[i], this.t, this.n, CARRY.run)));
  }
  move(i, p) {
    return this.done ? p : p.add(rest(out, ...this.moves[i], this.t, this.n, CARRY.slip));
  }
}
