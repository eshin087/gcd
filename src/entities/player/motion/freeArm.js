// `?cleanJoin=a` (ADR-hero-refine): the free arm, from how it was drawn to how it is solved now, beside the sword arm
// (way.js). Its joints alone, each on its own shortest turn, take the hand through his chest when it goes from one side
// of him to the other, and to that side in one frame once a joint has half a turn to go. Here the wrist goes round his
// ribs at arm's length, the elbow hangs on the side of the arm where elbows hang, and the bones turn with it. It has as
// long as it needs: a hand on its way to the hilt gets there just after the hilt does.
import { Matrix4, Quaternion, Vector3 } from 'three';

const { atan2, hypot, sin, cos, max, min, abs, sqrt, PI } = Math;

/** Metres and radians, in the axes of his ribs. */
export const FREE = {
  behind: 2.3, // a hand further round to his right than this has got there behind his back
  room: 0.34, // how far off his spine the wrist keeps on its way round (never more than its two ends let it)
  bent: 0.05, // an elbow nearer than this to the line from the shoulder to the wrist has no side of its own: behind him
  hangs: [0.3, -0.45, -0.85], // out, down and behind: the side of the arm the elbow is on
  stride: 0.16, // a tick: the fastest the wrist goes
  longest: 18, // ticks
  jump: 0.25, // where it is going has gone further than this in a tick: it is going somewhere else, from where it is
  apart: [0.03, 0.01], // nearer than this it is there: a pose that moves on from about there, one that is all there at once
  // (`?cleanJoin=b`) A sword that comes down over his left shoulder has to get past this arm, and the hand that holds it ends
  // under this one. So this fist is drawn in to his ribs (`at`: m) while the sword goes by outside it, and comes up over the
  // other once that is down. When it is in, lets go, sets out for where it is going and is there: shares of the sword's time.
  aside: { at: [0.29, 0.05, -0.03], in: 0.6, out: 0.85, from: 0.8, home: 1.3 },
};

const unit = new Vector3(1, 1, 1),
  X = new Vector3(1, 0, 0),
  hangs = new Vector3(...FREE.hangs);
const p = new Vector3(),
  s = new Vector3(),
  a = new Vector3(),
  b = new Vector3(),
  u = new Vector3(),
  w = new Vector3(),
  n = new Vector3(),
  line = new Vector3(),
  spot = new Vector3();
const q0 = new Quaternion(),
  q1 = new Quaternion(),
  q2 = new Quaternion(),
  high = new Quaternion(),
  low = new Quaternion();

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/**
 * How far along a way is at `u` of its time, by what it goes to. Out of rest and into it. But a guard sets off at once and
 * settles softly: it is there for a blow already on its way. And a parry has three frames of its freeze, all alike.
 */
export const along = (kind, u) => (kind === 'parry' ? min(1, max(0, u)) : smooth(kind === 'block' ? 1 - (1 - min(1, u)) ** 1.6 : u));
export const near = (x) => x - 2 * PI * Math.round(x / (2 * PI));
export const rot = (out, matrix) => out.setFromRotationMatrix(matrix).normalize();
/** Some way from `out` to `to`, on round the side it set out on (`side`: that `to`, all noughts to begin with). */
function onward(out, to, t, side) {
  if ((side.dot(to) || out.dot(to)) < 0) to.set(-to.x, -to.y, -to.z, -to.w);
  side.copy(to);
  const r = max(-1, min(1, out.dot(to)));
  if (abs(r) > 0.9999) return out.slerp(to, t);
  const turn = Math.acos(r),
    i = Math.sin((1 - t) * turn),
    j = Math.sin(t * turn);
  return out.set(i * out.x + j * to.x, i * out.y + j * to.y, i * out.z + j * to.z, i * out.w + j * to.w).normalize();
}
/**
 * One joint, in the one before it, some way from `from` to `to`. With a `side` of its own it does not turn back when
 * what it goes to comes to be nearer the other way round.
 */
export function turned(bone, parent, from, to, t, side = null) {
  rot(q0, from);
  rot(q1, to);
  if (side) onward(q0, q1, t, side);
  else q0.slerp(q1, t);
  bone.local.compose(p.setFromMatrixPosition(to), q0, unit);
  bone.solved.multiplyMatrices(parent.solved, bone.local);
}
/** A joint as far off `now` as `first` was off `then`. */
export function moved(out, first, then, now) {
  rot(q0, now).multiply(rot(q1, then).invert()).multiply(rot(q2, first));
  return out.compose(p.setFromMatrixPosition(now), q0, unit);
}

const three = () => [new Matrix4(), new Matrix4(), new Matrix4()];
/** Its joints as they are solved, each in the one before it. */
function joints(h, out) {
  const { upper, lower, wrist } = h.left;
  out[0].copy(h.chest.solved).invert().multiply(upper.solved);
  out[1].copy(upper.solved).invert().multiply(lower.solved);
  out[2].copy(wrist.local);
  return out;
}

/** How far round `axis` it is from one direction to another, both square to it. */
const angle = (from, to, axis) => atan2(spot.crossVectors(from, to).dot(axis), from.dot(to));
/** The side of an arm along `line` its elbow hangs on. */
const natural = (out, line) => out.copy(hangs).projectOnPlane(line).normalize();
/** How far a bone along `along` is turned about its own length off the plane the arm bends in (`across`: square to that). */
function twist(bone, along, across) {
  n.copy(along).normalize();
  return angle(u.copy(across).projectOnPlane(n), w.copy(X).applyQuaternion(bone).projectOnPlane(n), n);
}

/** How an arm stands in the axes of his ribs. */
class Stand {
  upper = new Quaternion();
  lower = new Quaternion();
  a = new Vector3(); // from the shoulder to the elbow
  b = new Vector3(); // from there to the wrist
  line = new Vector3(); // from the shoulder to the wrist
  at = [0, 0, 0]; // how far round him the wrist is (0 ahead of him, + to his left), how far off his spine, how high
  turns = [0, 0, 0]; // how far round that line the elbow is off where it hangs, and each bone off the plane of the arm
  read([upper, lower, wrist]) {
    const { at, turns, line } = this;
    rot(this.upper, upper);
    rot(this.lower, lower).premultiply(this.upper);
    this.a.setFromMatrixPosition(lower).applyQuaternion(this.upper);
    this.b.setFromMatrixPosition(wrist).applyQuaternion(this.lower);
    p.setFromMatrixPosition(upper).add(this.a).add(this.b);
    const t = atan2(p.x, p.z);
    at[0] = t < -FREE.behind ? t + 2 * PI : t;
    at[1] = hypot(p.x, p.z);
    at[2] = p.y;
    line.copy(this.a).add(this.b).normalize();
    a.copy(this.a).projectOnPlane(line);
    natural(b, line);
    a.addScaledVector(b, max(0, FREE.bent - a.length())).normalize();
    turns[0] = angle(b, a, line);
    b.crossVectors(line, a);
    turns[1] = twist(this.upper, this.a, b);
    turns[2] = twist(this.lower, this.b, b);
    return this;
  }
}
const start = new Stand(),
  end = new Stand();

export class FreeArm {
  drawn = three();
  first = three();
  then = three();
  now = three();
  from = three();
  spot = new Vector3(); // where the wrist was going a tick ago
  t = 0; // ticks
  n = 0;
  span = 0; // ticks: the sword's time, when it keeps out of the way of that (`aside`)
  pace = 1; // and how much faster than that it goes by now (`hasten`)
  hurried = false;
  get share() {
    if (this.span) return smooth((this.t / this.span - FREE.aside.from) / (FREE.aside.home - FREE.aside.from));
    return along(this.kind, this.t / this.n);
  }
  /** How much of the push out of the sword's way it takes (bodyClearance.js): in at his ribs it needs none, unless hurried. */
  get room() {
    return this.hurried ? 1 : this.share;
  }
  /** Keep how it is drawn now. */
  note(h) {
    joints(h, this.drawn);
  }
  /**
   * It sets out from there, for at least so many ticks. `whole`: what is solved is where it is going, not where it has got
   * to. `kind`: what it goes to (`along`). `most`: at most so many ticks. False: it is there already.
   */
  leave(h, least, whole, kind = '', most = FREE.longest) {
    const { first, then, drawn, from } = this;
    joints(h, then);
    for (let i = 0; i < 3; i++) from[i].copy(first[i].copy(drawn[i]));
    this.whole = whole;
    this.kind = kind;
    this.most = most;
    this.t = this.span = 0;
    this.hurried = false;
    this.spot.copy(goal(start.read(then)));
    // (round him, at the length of the arm)
    const [h1, r1, y1] = start.at,
      [h0, r0, y0] = end.read(from).at;
    const far = hypot(abs(h1 - h0) * max(r0, r1), r1 - r0, y1 - y0);
    this.n = max(least, min(most, (1.5 * far) / FREE.stride));
    return far > FREE.apart[whole ? 1 : 0];
  }
  /** The same, by way of his ribs, while the sword takes `span` ticks to come down past it. */
  aside(h, span) {
    this.leave(h, 0, true);
    this.span = span;
    this.n = span * FREE.aside.home;
    this.pace = 1;
  }
  /** The sword is not down yet and has `ticks` left: he has let go of the button, and is bound for somewhere else now. */
  hasten(h, ticks) {
    joints(h, this.now);
    this.spot.copy(goal(end.read(this.now)));
    this.pace = (this.span - this.t) / max(1, ticks);
    this.hurried = true;
  }
  /** So many ticks on. False: it is there. */
  carry(h, ticks) {
    const { now, from, first, then } = this,
      { upper, lower, wrist } = h.left;
    joints(h, now);
    goal(end.read(now));
    if (p.distanceTo(this.spot) > FREE.jump) this.leave(h, max(0, this.n - this.t), this.whole, this.kind, this.most);
    this.spot.copy(goal(end.read(now)));
    this.t += this.span ? ticks * this.pace : ticks;
    if (this.t >= this.n) return false;
    const t = this.share;
    if (!this.whole) for (let i = 0; i < 3; i++) moved(from[i], first[i], then[i], now[i]);
    start.read(from);
    const [h0, r0, y0] = start.at,
      [h1, r1, y1] = end.at;
    const k = h0 + (h1 - h0) * t,
      r = r0 + (r1 - r0) * t,
      far = min(1, abs(h1 - h0) / 1.6), // (a short way needs no room of its own)
      out = r + max(0, min(FREE.room, max(r0, r1)) - r) * far * 4 * t * (1 - t);
    s.setFromMatrixPosition(now[0]);
    line.set(out * sin(k), y0 + (y1 - y0) * t, out * cos(k));
    if (this.span) {
      const { aside } = FREE,
        u = this.t / this.span;
      line.lerp(spot.set(aside.at[0], aside.at[1], aside.at[2]), smooth(u / aside.in) * (1 - smooth((u - aside.out) / (aside.home - aside.out))));
    }
    line.sub(s);
    const up = end.a.length(),
      down = end.b.length(),
      d = max(abs(up - down) + 0.02, min(up + down - 0.00035, line.length()));
    line.normalize();
    const turn = (i) => start.turns[i] + (i ? near(end.turns[i] - start.turns[i]) : end.turns[i] - start.turns[i]) * t;
    natural(side, line).applyAxisAngle(line, turn(0));
    const along = (d * d + up * up - down * down) / (2 * d);
    a.copy(line).multiplyScalar(along).addScaledVector(side, sqrt(max(0, up * up - along * along)));
    b.copy(line).multiplyScalar(d).sub(a);
    side.crossVectors(line, side);
    laid(high, end.upper, end.a, a, side, turn(1));
    laid(low, end.lower, end.b, b, side, turn(2));
    upper.local.compose(s, high, unit);
    upper.solved.multiplyMatrices(h.chest.solved, upper.local);
    lower.local.compose(p.setFromMatrixPosition(now[1]), low.premultiply(high.invert()), unit);
    lower.solved.multiplyMatrices(upper.solved, lower.local);
    turned(wrist, lower, from[2], now[2], t);
    return true;
  }
}
/**
 * The arm whose hand is on the hilt goes where the sword does: from where that was solved to where it is drawn, the wrist
 * with it and the elbow on the side it was on.
 */
export function clasp(h, was, now) {
  const { upper, lower, wrist } = h.left;
  held.copy(was).invert().premultiply(now).multiply(wrist.solved);
  s.setFromMatrixPosition(upper.solved);
  a.setFromMatrixPosition(lower.solved).sub(s); // (to the elbow, and on to the wrist)
  b.setFromMatrixPosition(wrist.solved).sub(s);
  line.setFromMatrixPosition(held).sub(s);
  const up = a.length(),
    down = b.distanceTo(a),
    d = max(abs(up - down) + 0.02, min(up + down - 0.00035, line.length()));
  line.normalize();
  high.setFromUnitVectors(u.copy(b).normalize(), line);
  a.applyQuaternion(high);
  b.applyQuaternion(high).sub(a).normalize();
  side.copy(a).projectOnPlane(line);
  if (side.lengthSq() < 1e-6) return;
  const along = (d * d + up * up - down * down) / (2 * d);
  p.copy(line).multiplyScalar(along).addScaledVector(side.normalize(), sqrt(max(0, up * up - along * along)));
  low.copy(high).premultiply(q0.setFromUnitVectors(b, w.copy(line).multiplyScalar(d).sub(p).normalize()));
  high.premultiply(q0.setFromUnitVectors(a.normalize(), u.copy(p).normalize()));
  upper.solved.compose(s, high.multiply(rot(q0, upper.solved)), unit);
  lower.solved.compose(p.add(s), low.multiply(rot(q0, lower.solved)), unit);
  upper.relative(h.chest);
  lower.relative(upper);
  wrist.solved.compose(p.setFromMatrixPosition(wrist.node.matrix).applyMatrix4(lower.solved), rot(q0, held), unit);
  wrist.relative(lower);
}
const held = new Matrix4();
const side = new Vector3();
/** Where that wrist is. */
function goal({ at }) {
  return p.set(at[1] * sin(at[0]), at[2], at[1] * cos(at[0]));
}
/** A bone that was along `was`, laid along `to` and turned about its own length so far off the plane of the arm. */
function laid(out, bone, was, to, across, turn) {
  out.setFromUnitVectors(u.copy(was).normalize(), n.copy(to).normalize()).multiply(bone);
  return out.premultiply(q0.setFromAxisAngle(n.copy(to).normalize(), turn - twist(out, to, across)));
}
