// `?cleanJoin=a` (ADR-hero-refine): the sword arm's way from one drawn pose to another when nothing authored joins the
// two: a cut left early for a run or a guard, a guard let go and another move pressed at once, the first ticks of a step
// back. The joints alone, each on its own shortest turn, take a hand that finished low across him straight through his
// hips, and a sword that has to roll over the long way behind him. The clearances then push it out on one side in one
// frame and on the other in the next. Here the cuff goes round his ribs at arm's length, the sword sweeps round him on
// the side that is clear, the fist turns with the forearm, and all of it has as long as it needs.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { FreeArm, along, moved, near, rot, turned } from './freeArm.js';
import { seatWrist } from './handClearance.js';
import { seatPalm } from './restPose.js';
import { refined, since } from '../refine.js';

const { asin, atan2, hypot, sin, cos, max, min, abs, sqrt, PI } = Math;
const deg = PI / 180;

/** The numbers of a way. Metres, radians, 60ths of a second, in the axes of his ribs. */
export const WAY = {
  behind: 2.3, // rad: a hand further round to his left than this has got there behind his back, not across his chest
  room: 0.37, // how far off his spine the cuff keeps on its way round (never more than its two ends let it)
  body: [0.2, 0.15], // half his width and half his depth: a sword inside that goes through him
  high: 0.36, // and between these heights, off his ribs' joint
  low: -0.8,
  head: [0.13, 0.62], // above that, his hood: how wide it is, and up to where
  steps: 12, // how finely a way is tried
  through: 0.8, // rad: what one step of it through him counts as, against turning further
  back: 0.25, // one step of it across his back
  elbow: 0.09, // m a tick: the fastest his elbow goes round the arm
  steep: 0.15, // one with the sword up or down on end, which neither of its ends asks for
  buried: 0.6, // and one with its point in the floor
  bent: 0.3, // and a way that is not level counts for so much more to begin with
  straight: 1.4, // rad: a sword that has further to go than this goes round him, never straight over or under
  rise: [0, -25, 35, 70], // deg: how much higher or lower than its ends a sword may go on its way round
  // (`?cleanJoin=b`) No wrist holds a sword that points back along its own forearm. A way into a take that asks for more than
  // `most` between the two (rad; none of the good ones is over 1.6) is none: another is looked for, each step of it that is over
  // `free` counting `much` a rad: the sword goes up on his shoulder and over it as his hand comes across in front (`rise`: deg;
  // `at`: when it is highest; `lift`: m the hand goes up with it), and the hand is home before the point comes down (`early`:
  // the power it is ahead by). `tuck`: and that comes down outside his free elbow, this far (deg), as late as that (a power).
  wrist: { most: 2.1, free: 1.75, much: 0.8 },
  past: { rise: [30, 40, 50, 60], at: [0.6, 0.7], early: [2], lift: [0, 0.3, 0.45], tuck: [45, 5] },
  floor: 0.05, // m: how high the point stays off the ground on its way (or as low as its ends are)
  point: 1.05, // from the hilt to the point
  pace: 0.42, // rad a tick: the fastest the sword turns on its way
  twist: 0.5, // and the fist round it
  stride: 0.15, // m a tick: and the fastest the cuff goes
  bend: 0.3, // rad a tick: how fast the wrist goes over from one side of the grip to the other
  grip: 0.64, // and how near the line of the grip it may come on its way there (its cosine)
  slide: [0.4, 0.5], // rad a tick: the fastest the sword turns inside the fist; rad: and what the longer way round has to save the eye
  longest: 20, // ticks
  least: { roll: 7, any: 5 },
  hurry: { block: 0.72, loco: 1.6 }, // a guard is up sooner; a sword let down has time
  far: 5, // ticks a rad: (`?heroStance=c` and on) how long it takes the guard at the least, by how far the sword has to come round to it
  // the frames of its freeze a parry may take to get there (parryMove.js `arrive`): near by, `least`. The crossing turns him on
  // top of the parry's own pose (combat/contactPose.js), and given one frame for both the blade went up to 84 deg in it
  parry: { frames: 3, rate: 0.7, least: 2 },
  slight: 3, // a pose that starts out near how he is drawn is left to do so, this near (Way.apart)
  strays: [0.12, 0.45], // m, rad: a goal whose cuff or sword goes further than this in a tick is another goal
  over: [0.66, 0.28], // m: into a take, a cuff lower than this goes over his knees as he turns; by so much at the most
};

const edge = new Vector3(-0.060243, -0.215106, -0.007788); // (the scanned cuff, on the forearm)
const palm = 0.116; // (from there to the grip)
const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1),
  unit = new Vector3(1, 1, 1);
// The side of the palm the cuff is on, across the grip (handClearance.js): the glove's own axes seen from there.
const palmBase = (() => {
  const y = new Vector3(-0.088047, -0.087236, 0).normalize();
  const basis = new Matrix4().makeBasis(new Vector3().crossVectors(y, Z), y, Z);
  return new Quaternion().setFromRotationMatrix(basis).invert();
})();

const p = new Vector3(),
  a = new Vector3(),
  b = new Vector3(),
  c = new Vector3(),
  s = new Vector3(),
  e = new Vector3(),
  u = new Vector3(),
  v = new Vector3(),
  w = new Vector3(),
  pole = new Vector3(),
  last = new Vector3(),
  seenLast = new Vector3(),
  spot = new Vector3();
const q0 = new Quaternion(),
  q1 = new Quaternion(),
  qa = new Quaternion(),
  arc = new Quaternion(),
  ribs = new Quaternion(),
  fist = new Quaternion(),
  before = new Quaternion(),
  lean = new Quaternion();
const m = new Matrix4(),
  inv = new Matrix4(),
  basis = new Matrix4();

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** How far round to his left he has turned his ribs. */
const facing = ({ elements: k }) => atan2(-k[2], k[0]);
/** How high the point is off the floor, with the cuff there and the sword that way (both in his ribs). */
const tip = ({ elements: k }, cuff, blade) =>
  k[1] * (cuff.x + blade.x * WAY.point) + k[5] * (cuff.y + blade.y * WAY.point) + k[9] * (cuff.z + blade.z * WAY.point) + k[13];
/** How far round him a point is (0 ahead of him, + to his left), with the seam where no hand crosses it. */
const round = (at) => {
  const t = atan2(at.x, at.z);
  return t > WAY.behind ? t - 2 * PI : t;
};
/** How far round `axis` it is from one direction to another. */
const about = (axis, from, to) => atan2(pole.crossVectors(from, to).dot(axis), from.dot(to) - from.dot(axis) * to.dot(axis));
/** How far the sword turns inside the fist from one roll of it to another. */
const slotTurn = (from, to) => {
  qa.copy(from).invert().multiply(to);
  return near(2 * atan2(qa.z, qa.w));
};
/** Along the arc from one direction to another. */
function between(out, from, to, t) {
  const r = from.angleTo(to);
  if (r < 1e-4 || r > PI - 1e-3) return out.copy(t < 0.5 ? from : to);
  const d = sin(r),
    i = sin((1 - t) * r) / d,
    j = sin(t * r) / d;
  return out.set(from.x * i + to.x * j, from.y * i + to.y * j, from.z * i + to.z * j).normalize();
}
/** The fist on a grip that points along `blade`, turned about it to where a forearm along `fore` reaches it easiest. */
function easy(out, blade, fore) {
  v.copy(fore).projectOnPlane(blade);
  if (v.lengthSq() < 1e-8) v.copy(X).projectOnPlane(blade);
  v.normalize();
  basis.makeBasis(w.crossVectors(v, blade), v, blade);
  return rot(out, basis).multiply(palmBase);
}

/** The sword arm as it is drawn, in the axes of his ribs. */
export class Hold {
  upper = new Matrix4(); // (in his ribs)
  lower = new Matrix4(); // (in the upper arm)
  cuff = new Vector3();
  hand = new Quaternion();
  slot = new Quaternion(); // the sword's roll in the fist
  dir = new Vector3(0, -1, 0); // from the cuff to the palm
  z = 0; // how far along the grip the fist is
  chest = new Matrix4(); // where his ribs are
  wound = [0, 0, 0]; // and how far each joint under them is turned (a kept pose only)
  // And from those: how far round him the cuff is, how far off his spine, how high; where the sword and the forearm
  // point; how far about the sword the fist is turned off its easiest hold.
  at = [0, 0, 0];
  blade = new Vector3(0, 0, 1);
  fore = new Vector3(0, -1, 0);
  lean = 0;
  /** Off the solved joints. */
  read(h) {
    const { upper, lower, glove } = h.right;
    this.chest.copy(h.chest.solved);
    inv.copy(this.chest).invert();
    this.upper.multiplyMatrices(inv, upper.solved);
    this.lower.copy(upper.solved).invert().multiply(lower.solved);
    m.multiplyMatrices(h.entry.mount.solved, glove.local).premultiply(inv);
    rot(this.hand, m);
    this.cuff.copy(edge).applyMatrix4(this.lower).applyMatrix4(this.upper);
    this.dir.setFromMatrixPosition(m).sub(this.cuff).normalize();
    rot(this.slot, glove.local);
    this.z = glove.local.elements[14];
    return this.see();
  }
  /** Off a pose performance.js kept (`save`, `idle`, `moving`). */
  kept(old) {
    this.chest.copy(old.nodes[0]);
    for (let i = 1; i < 4; i++) {
      this.chest.multiply(old.nodes[i]);
      this.wound[i - 1] = facing(old.nodes[i]);
    }
    this.upper.copy(old.nodes[14]);
    this.lower.copy(old.nodes[15]);
    this.cuff.copy(edge).applyMatrix4(this.lower).applyMatrix4(this.upper);
    ribs.copy(old.world[3]).invert();
    this.hand.copy(ribs).multiply(old.hand);
    this.slot.copy(old.slot);
    this.dir.copy(old.offset).applyQuaternion(ribs).normalize();
    this.z = old.z;
    return this.see();
  }
  see() {
    const { cuff, at, blade, fore, hand } = this;
    at[0] = round(cuff);
    at[1] = hypot(cuff.x, cuff.z);
    at[2] = cuff.y;
    blade.copy(Z).applyQuaternion(q0.copy(this.slot).invert()).applyQuaternion(hand);
    fore.copy(edge).normalize().applyQuaternion(rot(q0, this.lower)).applyQuaternion(rot(q0, this.upper));
    easy(q0, blade, fore);
    v.copy(X).applyQuaternion(q0);
    w.copy(X).applyQuaternion(hand);
    this.lean = atan2(u.crossVectors(v, w).dot(blade), v.dot(w));
    return this;
  }
  copy(o) {
    for (const k of ['chest', 'upper', 'lower', 'cuff', 'hand', 'slot', 'dir', 'blade', 'fore']) this[k].copy(o[k]);
    for (let i = 0; i < 3; i++) this.at[i] = o.at[i];
    this.z = o.z;
    this.lean = o.lean;
    return this;
  }
}

/** A way from a drawn hold to what is solved now, which may itself be moving. */
export class Way {
  from = new Hold(); // where he comes from
  to = new Hold(); // what is solved now
  turn = null; // rad: how far round him the sword goes, and on which side (null: straight there)
  rise = 0;
  late = 0; // (when it is highest: 0 half way, else the power its time is taken to: `WAY.past`)
  early = 1; // (and how far the cuff, and the way round him the sword points, are ahead of that)
  hoist = 0; // m: how much higher the hand goes with it
  tuck = 0; // rad: how far out the point comes down before it is home
  past = false; // (over his shoulder and down past his free arm: that keeps out of the way, freeArm.js `aside`)
  // Round him is round a man who stands up: a run leans his ribs over, and what is level to them is not to the eye.
  start = [0, 0]; // how far round him the sword points (0 ahead of his chest, + to his left), and how high off level
  end = [0, 0];
  level = new Quaternion(); // from there to the axes of his ribs
  wrist = new Vector3(); // from the cuff to the palm as it was drawn last, in the forearm
  side = new Vector3(); // (which side of the arm its elbow was on then, in his ribs)
  own = 0; // rad: how far round his ribs turn themselves meanwhile, into a take
  over = 0; // m: how much higher than its ends the cuff goes there
  height = [0, 0]; // m: how high off the floor the cuff was, and will be (`steady`)
  up = new Vector3(); // (which way that is, in his ribs)
  sides = [new Quaternion(0, 0, 0, 0), new Quaternion(0, 0, 0, 0)]; // (which way round the arm's joints turn)
  rides = false; // the fist goes with the sword, not with the forearm (`ride`) ...
  off = null; // ... and so far about it (rad) as it is then still off
  slide = 0; // rad: how far the sword turns inside the fist meanwhile, and which way round (`slid`)
  t = 0; // ticks
  n = 0;
  /**
   * `n`: at least so many ticks. `hurry`: how much of its own time it is given. `follow`: what is solved starts at what
   * was drawn, or close to it, and moves off (a clip the animator itself fades in): keep up with it, and let go only of
   * how far off it he was. `goal`: he is going into a take, and that is its pose (as `Hold.kept` reads one), not what is
   * solved. `most`: at most so many ticks. `kind`: what he goes to (freeArm.js `along`). `clear`: the hold at the end is as it
   * should be, whatever of him the sword is in front of there: no way is taken to get round that. `steady`: he comes up out
   * of a lunge with the arm out level, and his ribs are up before it is home: they do not take the hand up with them. `out`:
   * he was on his way down past his free arm, this far out (`tuck`), and goes on past it so.
   */
  constructor(h, from, n, { hurry = 1, follow = false, goal = null, kind = '', most = WAY.longest, clear = false, steady = false, out = 0 } = {}) {
    this.goal = goal;
    this.steady = steady;
    this.height[0] = v.copy(from.cuff).applyMatrix4(from.chest).y;
    this.clear = clear;
    this.kind = kind;
    // (three frames are all there is of it: where he is in each of them counts, not what is between)
    this.steps = kind === 'parry' ? WAY.parry.frames : WAY.steps;
    this.from.copy(from);
    this.look(this.from.blade, from.chest, this.start);
    this.low = tip(from.chest, from.cuff, from.blade);
    // (from the cuff to the palm, in the forearm)
    this.wrist.copy(from.dir).applyQuaternion(rot(q1, from.lower).premultiply(rot(q0, from.upper)).invert());
    this.side.setFromMatrixPosition(from.lower).applyMatrix4(from.upper).sub(s.setFromMatrixPosition(from.upper));
    this.side.projectOnPlane(c.copy(from.cuff).sub(s).normalize());
    this.aim(h);
    const own = near(facing(goal ? this.to.chest : h.chest.source) - facing(from.chest));
    if (goal) {
      // (each joint goes its own shorter way, and all of them together may well go the longer one)
      let all = 0;
      for (let i = 0; i < 3; i++) all += near(this.to.wound[i] - from.wound[i]);
      this.own = own + 2 * PI * Math.round((all - own) / (2 * PI));
      this.over = max(0, min(WAY.over[1], WAY.over[0] - v.copy(from.cuff).applyMatrix4(from.chest).y));
    }
    if (follow) {
      this.first = new Hold().copy(from);
      this.then = new Hold().copy(this.to);
    }
    // Which way the sword goes: straight there, or round him on one side or the other.
    let best = this.cost(),
      turn = null,
      rise = 0;
    if (best.travel > 0.5 && max(abs(this.start[1]), abs(this.end[1])) < 1.33) {
      const short = near(this.end[0] - this.start[0]);
      if (best.travel > WAY.straight && kind !== 'parry') best.score = Infinity;
      for (const side of [short, short - 2 * PI * Math.sign(short || 1)])
        for (const k of WAY.rise) {
          this.turn = side;
          this.rise = k * deg;
          const cost = this.cost();
          if (k) cost.score += WAY.bent;
          if (cost.score < best.score) {
            best = cost;
            turn = side;
            rise = this.rise;
          }
        }
    }
    this.turn = turn;
    this.rise = rise;
    const past = (this.past = !!goal && since('cleanJoin', 'b') && !out && this.strain() > WAY.wrist.most);
    if (past) {
      // A second heavy held into its charge: he turns half round under a sword that trails him, and level it points back along
      // the forearm as the hand comes across in front. The wrist gave way there: the sword went out at his foe and over his
      // shoulder, once all the way round to the eye.
      const short = near(this.end[0] - this.start[0]);
      let late = 0,
        early = 1,
        hoist = 0;
      best.score = Infinity;
      const weigh = (side, up, when, ahead, high) => {
        this.turn = side;
        this.rise = up;
        this.late = when;
        this.early = ahead;
        this.hoist = high;
        const cost = this.cost();
        this.strain();
        cost.score += this.strained * WAY.wrist.much + (up ? WAY.bent : 0);
        if (cost.score >= best.score) return;
        best = cost;
        turn = side;
        rise = up;
        late = when;
        early = ahead;
        hoist = high;
      };
      for (const side of [short, short - 2 * PI * Math.sign(short || 1)]) {
        for (const k of WAY.rise) weigh(side, k * deg, 0, 1, 0);
        for (const ahead of WAY.past.early)
          for (const at of WAY.past.at)
            for (const k of WAY.past.rise) for (const high of WAY.past.lift) weigh(side, k * deg, Math.log(0.5) / Math.log(at), ahead, high);
      }
      this.late = late;
      this.early = early;
      this.hoist = hoist;
      this.tuck = Math.sign(turn) * WAY.past.tuck[0] * deg; // (once that is settled: it is only for his elbow)
    }
    if (out) {
      turn ??= near(this.end[0] - this.start[0]);
      this.tuck = out;
    }
    this.turn = turn;
    this.rise = rise;
    // (up past him the sword stands well off the forearm all the way: there that says how the fist is turned)
    this.rides = !follow && !past && kind !== 'parry' && refined('heroStance') !== 'a';
    let twist = 0,
      spun = 0; // (and about the sword alone, with its sign)
    for (let i = 0; i <= WAY.steps; i++) {
      const t = i / WAY.steps;
      this.fist(t, spot.copy(this.from.fore).lerp(this.to.fore, t).normalize(), fist); // (near enough for how long it takes)
      if (i) {
        twist += before.angleTo(fist);
        spun += about(a, v.copy(X).applyQuaternion(before).applyQuaternion(qa.setFromUnitVectors(last, a)), w.copy(X).applyQuaternion(fist));
      }
      before.copy(fist);
      last.copy(a);
    }
    // (and his ribs may have some way to turn themselves: the same way round, the eye sees both)
    const sweep = goal ? max(best.travel, best.seen) : best.travel + max(0, own * Math.sign(turn ?? 0));
    const rate = max(sweep / WAY.pace, best.path / WAY.stride, twist / WAY.twist);
    this.n =
      kind === 'parry'
        ? max(n, min(WAY.parry.frames, Math.round(rate * WAY.parry.rate)))
        : min(most, max(n, min(WAY.longest, 1.5 * rate * hurry)));
    if (this.rides) {
      // What the eye sees turn is the sword: with the fist, and against it inside the fist. Both the same way round, each by its
      // own shorter one, the sword went once all the way round on the way into a roll.
      const short = slotTurn(this.from.slot, this.to.slot),
        long = short - 2 * PI * Math.sign(short || 1);
      this.slide = abs(long) < WAY.slide[0] * this.n && abs(spun - long) + WAY.slide[1] < abs(spun - short) ? long : short;
    }
    this.travel = best.travel;
    this.apart = max(best.travel / 0.08, best.path / 0.03, twist / 0.15); // (under 1 he is there already)
  }
  get share() {
    return along(this.kind, this.t / this.n);
  }
  /** His ribs stand like that now. */
  stand(chest) {
    this.chest = chest;
    lean.setFromAxisAngle(Y, facing(chest));
    this.level.copy(rot(q0, chest)).invert().multiply(lean);
    this.up.copy(Y).applyQuaternion(this.level);
  }
  /** Where a sword in ribs that stand like that points, to the eye. */
  look(blade, chest, out) {
    v.copy(blade).transformDirection(chest);
    out[0] = near(atan2(v.x, v.z) - facing(chest));
    out[1] = asin(max(-1, min(1, v.y)));
  }
  /** What is solved now is where he is going. True: a tick ago that was somewhere else. */
  aim(h) {
    const { from, to, first, start, end } = this;
    s.copy(to.cuff);
    c.copy(to.blade);
    if (this.goal) to.kept(this.goal);
    else to.read(h);
    const strayed = s.distanceTo(to.cuff) > WAY.strays[0] || c.angleTo(to.blade) > WAY.strays[1];
    const solved = to.chest;
    this.stand(solved);
    if (first) {
      this.along();
      this.look(from.blade, solved, start);
    }
    this.look(to.blade, solved, end);
    this.high = tip(solved, to.cuff, to.blade);
    this.height[1] = v.copy(to.cuff).applyMatrix4(solved).y;
    if (this.turn !== null) this.turn += near(end[0] - start[0] - this.turn); // (the same way round)
    return strayed;
  }
  /**
   * Where he is going to stays where it is, though his ribs only come after it: a blow he parries is met there, and the
   * sword does not slide along the other one for as long as they do.
   */
  still(chest) {
    const { to, start, end } = this;
    m.copy(chest).invert().multiply(to.chest);
    rot(arc, m);
    to.cuff.applyMatrix4(m);
    to.upper.premultiply(m);
    to.hand.premultiply(arc);
    to.dir.applyQuaternion(arc);
    to.chest.copy(chest);
    to.see();
    this.stand(chest);
    this.look(to.blade, chest, end);
    if (this.turn !== null) this.turn += near(end[0] - start[0] - this.turn);
  }
  /** How high the point has to be, `t` of the way: off the floor, or as low as his ends have it. */
  ground(t) {
    return min(WAY.floor, this.low + (this.high - this.low) * t);
  }
  /** As far off what is solved now as he was at the start. */
  along() {
    const { from, to, first, then } = this;
    for (let i = 0; i < 3; i++) from.at[i] = first.at[i] + to.at[i] - then.at[i];
    from.at[1] = max(0.05, from.at[1]);
    arc.setFromUnitVectors(then.blade, to.blade);
    from.blade.copy(first.blade).applyQuaternion(arc);
    from.lean = first.lean + near(to.lean - then.lean);
    for (const k of ['upper', 'lower']) moved(from[k], first[k], then[k], to[k]);
  }
  /** Where the cuff is, `t` of the way (0..1). */
  at(t, out) {
    const high = this.hoist ? this.hoist * 4 * t ** this.late * (1 - t ** this.late) : 0;
    if (this.early > 1) t = 1 - (1 - t) ** this.early;
    const [h0, r0, y0] = this.from.at,
      [h1, r1, y1] = this.to.at;
    const k = h0 + (h1 - h0) * t,
      r = r0 + (r1 - r0) * t;
    const far = min(1, abs(h1 - h0) / 1.6); // (a short way needs no room of its own)
    const d = r + max(0, min(WAY.room, max(r0, r1)) - r) * far * 4 * t * (1 - t);
    out.set(d * sin(k), y0 + (y1 - y0) * t, d * cos(k));
    if (this.steady) {
      const [from, to] = this.height;
      out.addScaledVector(this.up, from + (to - from) * t - v.copy(out).applyMatrix4(this.chest).y);
    }
    if (high) out.addScaledVector(this.up, high);
    return this.over ? out.addScaledVector(this.up, this.over * 4 * t * (1 - t)) : out;
  }
  /** Where the sword points there. */
  blade(t, out) {
    if (this.turn === null) return between(out, this.from.blade, this.to.blade, t);
    const [x0, y0] = this.start;
    const home = this.tuck ? t ** WAY.past.tuck[1] : 0;
    const x = x0 + this.turn * (this.early > 1 ? 1 - (1 - t) ** this.early : t) + this.tuck * 4 * home * (1 - home),
      k = this.late ? t ** this.late : t,
      y = max(-1.45, min(1.45, y0 + (this.end[1] - y0) * t + this.rise * 4 * k * (1 - k)));
    return out.set(sin(x) * cos(y), sin(y), cos(x) * cos(y)).applyQuaternion(this.level);
  }
  /**
   * And how the fist is turned about it. The forearm says that (`fore`: where it points): the palm stays as far off its
   * easiest hold as it was at the start, and comes to be as far off it as it is at the end.
   */
  fist(t, fore, out) {
    if (this.rides) return this.ride(t, out);
    const lean = this.from.lean;
    this.blade(t, a);
    easy(out, a, fore);
    return out.premultiply(qa.setFromAxisAngle(a, lean + near(this.to.lean - lean) * t));
  }
  /**
   * Or it goes with the sword: held as at the start, brought along with it without a turn of its own, and about it only what it
   * is then still off at the end. After a thrust the forearm lies along the sword, which leaves nothing for `easy` to go by: the
   * least change of either spun the fist, and the sword with it, once all the way round on the way into a run.
   */
  ride(t, out) {
    u.copy(this.from.blade);
    out.copy(this.from.hand).premultiply(qa.setFromUnitVectors(u, this.blade(0, v)));
    this.bring(out, u.copy(v), 0, t);
    a.copy(u);
    this.bring(q0.copy(out), u, t, 1);
    // (what is left at the end, about the sword: the way round it was last)
    v.copy(X).applyQuaternion(q0);
    w.copy(X).applyQuaternion(this.to.hand);
    const left = about(u, v, w);
    this.off = this.off === null ? left : this.off + near(left - this.off);
    return out.premultiply(qa.setFromAxisAngle(a, this.off * t));
  }
  /** A hand, and the sword in it, from one part of the way to a later one, with no turn about the sword. */
  bring(hand, blade, from, to) {
    for (let i = 1, k = max(1, Math.ceil((to - from) * WAY.steps)); i <= k; i++) {
      this.blade(from + ((to - from) * i) / k, v);
      hand.premultiply(qa.setFromUnitVectors(blade, v));
      blade.copy(v);
    }
  }
  /** The sword's roll inside the fist, `t` of the way to `slot`. */
  slid(slot, t, out) {
    this.slide += near(slotTurn(this.from.slot, slot) - this.slide);
    return out.copy(this.from.slot).multiply(qa.setFromAxisAngle(Z, this.slide * t));
  }
  /** Is the sword in him there, from the hilt to the point? Across his back? */
  meets(t) {
    this.blade(t, a);
    this.at(t, b);
    this.back = false;
    let inside = false;
    const [wide, deep] = WAY.body;
    const [round, top] = WAY.head;
    for (let k = 0.1; k < 1; k += 0.1) {
      const x = b.x + a.x * k,
        y = b.y + a.y * k,
        z = b.z + a.z * k;
      if (y > top || y < WAY.low) continue;
      if (y > WAY.high) {
        if (hypot(x, z) < round) inside = true;
        continue;
      }
      if (hypot(x / wide, z / deep) < 1) inside = true;
      if (z < 0 && abs(x) < 0.25) this.back = true;
    }
    return inside;
  }
  /** The most the sword is off the line of the forearm on that way (rad), and in `strained` how much of it is too much. */
  strain() {
    const { from, to, steps } = this,
      low = edge.length();
    let most = 0;
    this.strained = 0;
    e.setFromMatrixPosition(to.lower).applyMatrix4(to.upper).sub(s.setFromMatrixPosition(to.upper));
    seenLast.copy(e).projectOnPlane(c.copy(to.cuff).sub(s).normalize()); // (which side of the arm its elbow is on in the end)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.blade(t, a);
      this.at(t, b);
      s.setFromMatrixPosition(from.upper).lerp(e.setFromMatrixPosition(to.upper), t);
      const up = e.setFromMatrixPosition(to.lower).length(),
        d = max(abs(up - low) + 0.02, min(up + low - 0.00035, c.copy(b).sub(s).length()));
      c.normalize();
      const on = (d * d + up * up - low * low) / (2 * d);
      last.copy(this.side).lerp(seenLast, t).projectOnPlane(c);
      if (last.lengthSq() > 1e-8) last.setLength(sqrt(max(0, up * up - on * on)));
      const off = e.copy(b).sub(s).addScaledVector(c, -on).sub(last).angleTo(a);
      most = max(most, off);
      this.strained += max(0, off - WAY.wrist.free);
    }
    return most;
  }
  /**
   * What the way as it is costs him: how far the sword turns (`travel` against his ribs, `seen` to the eye, which sees
   * them turn under it) and the cuff goes, and how often it is where it should not be.
   */
  cost() {
    const steep = max(0.8, abs(sin(this.start[1])), abs(sin(this.end[1])));
    const { elements: k } = this.chest;
    qa.copy(this.level).invert();
    let travel = 0,
      seen = 0,
      path = 0,
      most = 0, // (in one step: a parry goes there evenly)
      close = 0, // (steps in him without a break: `clear`)
      score = 0;
    const { steps } = this;
    for (let i = 0; i <= steps; i++) {
      const inside = this.meets(i / steps);
      u.copy(a).applyQuaternion(qa).applyAxisAngle(Y, (this.own * i) / steps);
      if (i) {
        const turn = last.angleTo(a);
        travel += turn;
        most = max(most, turn);
        seen += seenLast.angleTo(u);
        path += c.distanceTo(b);
      }
      last.copy(a);
      seenLast.copy(u);
      c.copy(b);
      close = inside ? close + 1 : 0;
      if (inside) score += WAY.through;
      if (this.back) score += WAY.back;
      if (abs(a.x * k[1] + a.y * k[5] + a.z * k[9]) > steep) score += WAY.steep;
      if (tip(this.chest, b, a) < this.ground(i / steps) - 0.02) score += WAY.buried;
    }
    // (his ribs come back out of the lunge meanwhile: to the eye the cuff goes that much further)
    if (this.steady) path = max(path, c.copy(this.from.cuff).applyMatrix4(this.from.chest).distanceTo(v.copy(this.to.cuff).applyMatrix4(this.chest)));
    if (this.kind === 'parry') score += most;
    if (this.clear) score -= WAY.through * close;
    return { travel, seen, path, score: score + (this.own ? seen : travel) };
  }
  /** Put the cuff of the arm as it is solved where it is `t` of the way: the arm turned about the shoulder, then bent. */
  place(h, t, ticks = 1) {
    const { upper, lower } = h.right;
    if (this.steady) this.stand(h.chest.solved);
    this.at(t, p).applyMatrix4(h.chest.solved);
    s.setFromMatrixPosition(upper.solved);
    e.setFromMatrixPosition(lower.solved).sub(s);
    c.copy(edge).applyMatrix4(lower.solved).sub(s);
    p.sub(s);
    const up = e.length(),
      low = edge.length();
    const d = max(abs(up - low) + 0.02, min(up + low - 0.00035, p.length()));
    p.normalize();
    arc.setFromUnitVectors(a.copy(c).normalize(), p);
    rot(q0, upper.solved).premultiply(arc);
    rot(q1, lower.solved).premultiply(arc);
    e.applyQuaternion(arc);
    c.applyQuaternion(arc).sub(e).normalize();
    pole.copy(e).projectOnPlane(p);
    if (pole.lengthSq() < 1e-4) pole.copy(Z).applyQuaternion(q0).negate().projectOnPlane(p); // (a straight arm: behind the elbow)
    if (pole.lengthSq() < 1e-8) return;
    const along = (d * d + up * up - low * low) / (2 * d);
    const bent = sqrt(max(0, up * up - along * along));
    pole.normalize();
    // (an arm all but straight has its elbow on neither side: bent again it goes round to the other, not over in one tick)
    rot(ribs, h.chest.solved);
    b.copy(this.side).applyQuaternion(ribs).projectOnPlane(p);
    if (ticks && b.lengthSq() > 1e-6) {
      const round = atan2(u.crossVectors(b.normalize(), pole).dot(p), b.dot(pole)),
        most = max((WAY.elbow * ticks) / max(bent, 0.01), abs(round) / max(1, (this.n - this.t) / ticks + 1));
      if (abs(round) > most) pole.copy(b).applyAxisAngle(p, Math.sign(round) * most);
    }
    this.side.copy(pole).applyQuaternion(ribs.invert());
    a.copy(p).multiplyScalar(along).addScaledVector(pole, bent);
    b.copy(p).multiplyScalar(d).sub(a).normalize();
    q1.premultiply(arc.setFromUnitVectors(c, b));
    q0.premultiply(arc.setFromUnitVectors(e.normalize(), b.copy(a).normalize()));
    upper.solved.compose(s, q0, unit);
    upper.relative(h.chest);
    lower.solved.compose(a.add(s), q1, unit);
    lower.relative(upper);
  }
  /** The joints of the arm, each its own shorter way from how it was drawn: the side its elbow is on (`place`). */
  arm(h, t) {
    const { upper, lower } = h.right,
      { from, to } = this;
    turned(upper, h.chest, from.upper, to.upper, t, this.sides[0]);
    turned(lower, upper, from.lower, to.lower, t, this.sides[1]);
  }
  /** The fist, on the arm as it is solved now. */
  grasp(h, t, out) {
    this.stand(h.chest.solved);
    rot(ribs, h.chest.solved);
    spot.copy(edge).normalize().applyQuaternion(rot(q1, h.right.lower.solved)).applyQuaternion(q0.copy(ribs).invert());
    return this.fist(t, spot, out).premultiply(ribs);
  }
  /** The point stays off the floor: a fist at that height, so far along the grip, turned up with the sword where it has to be. */
  lift(hand, slot, y, z, t) {
    a.copy(Z).applyQuaternion(q0.copy(slot).invert()).applyQuaternion(hand);
    const least = (this.ground(t) - y) / (WAY.point - z);
    if (a.y >= least || least >= 0.9) return hand;
    c.set(-a.z, 0, a.x);
    if (c.lengthSq() < 1e-6) return hand;
    return hand.premultiply(qa.setFromAxisAngle(c.normalize(), asin(least) - asin(max(-1, a.y))));
  }
  /** From the cuff to the palm: the bend of the wrist is the forearm's own, taken there with the arm. */
  palm(h, t, out) {
    const { from, to } = this,
      was = this.first ?? from;
    b.copy(to.dir).applyQuaternion(rot(q1, to.lower).premultiply(rot(q0, to.upper)).invert());
    out.copy(was.dir).applyQuaternion(rot(q1, was.lower).premultiply(rot(q0, was.upper)).invert());
    return out.lerp(b, t).normalize().applyQuaternion(rot(q1, h.right.lower.solved));
  }
  /** The wrist goes round the grip to get to its other side, not through it in one frame. */
  bend(h, hand, slot, dir, ticks) {
    rot(q1, h.right.lower.solved);
    b.copy(this.wrist).applyQuaternion(q1);
    const far = b.angleTo(dir),
      most = WAY.bend * ticks;
    if (far > most) {
      between(c, b, dir, most / far);
      a.copy(Z).applyQuaternion(q0.copy(slot).invert()).applyQuaternion(hand);
      const on = c.dot(a);
      if (abs(on) > WAY.grip) {
        c.addScaledVector(a, -on);
        if (c.lengthSq() < 1e-4) c.copy(b).projectOnPlane(a);
        c.setLength(sqrt(1 - WAY.grip * WAY.grip)).addScaledVector(a, Math.sign(on) * WAY.grip);
      }
      dir.copy(c).normalize();
    }
    this.wrist.copy(dir).applyQuaternion(q1.invert());
    return dir;
  }
  /** The arm, the fist and the sword in it `t` of the way to what is solved. */
  carry(h, t, ticks = 1) {
    const { lower, glove } = h.right,
      { from, to } = this,
      { mount } = h.entry;
    this.arm(h, t);
    this.place(h, t, ticks);
    const hand = this.grasp(h, t, new Quaternion()),
      slot = this.rides ? this.slid(to.slot, t, new Quaternion()) : from.slot.clone().slerp(to.slot, t),
      dir = this.palm(h, t, new Vector3()),
      z = from.z + (to.z - from.z) * t;
    // (each end is held as it is held there: the wrist is only kept in hand on the way, and the more so the longer it is)
    c.copy(edge).applyQuaternion(rot(q1, lower.solved)).normalize();
    seatWrist(hand, slot, dir, c, min(1, this.travel) * min(1, 6 * t * (1 - t)));
    this.bend(h, hand, slot, dir, ticks);
    const grip = new Vector3().copy(edge).applyMatrix4(lower.solved).addScaledVector(dir, palm);
    this.lift(hand, slot, grip.y, z, t);
    q1.copy(hand).multiply(q0.copy(slot).invert());
    grip.addScaledVector(a.copy(Z).applyQuaternion(q1), -z);
    mount.solved.compose(grip, q1, unit);
    mount.relative(h.body);
    glove.local.compose(p.set(0, 0, z), slot, unit);
    glove.solved.multiplyMatrices(mount.solved, glove.local);
    seatPalm(h, hand, dir.negate());
  }
}

/**
 * What was drawn last, and the way from it when what draws him changes with nothing of its own to join the two: a pose
 * the simulation gives (a guard, a step back, a run) after one that was still on its way somewhere else.
 */
export class Handover {
  drawn = new Hold();
  free = new FreeArm();
  reset() {
    this.known = false;
    this.way = null;
    this.going = this.closing = false; // (the free hand on its way; onto the hilt)
    this.source = '';
  }
  /** How much of the room it keeps from the sword the free hand has now: none on the hilt, all of it once it is away. */
  get room() {
    if (!this.going) return 1;
    return this.closing ? 1 - this.free.share : this.free.share;
  }
  /** Keep what is drawn now. */
  note(h) {
    if (!h.right.glove) return this.reset();
    this.drawn.read(h);
    this.free.note(h);
    this.known = true;
  }
  /**
   * `source`: what draws him now. `joined`: it starts from what was drawn by itself. `whole`: what is solved now is where
   * he is going from its first frame, and does not start where he is. `ticks`: it is given so many at least. True while he
   * is on the way.
   */
  apply(h, source, joined, dt, whole = false, ticks = 0) {
    if (!h.right.glove) {
      this.reset();
      return false;
    }
    if (source !== this.source) {
      this.source = source;
      const least = max(ticks, WAY.least[source] ?? WAY.least.any);
      const how = { follow: !whole, hurry: whole ? WAY.hurry[source] : 1, kind: whole ? source : '', clear: source === 'block' && since('heroStance', 'c') };
      const apart = !joined && this.known;
      this.way = apart ? new Way(h, this.drawn, least, how) : null;
      if (this.way?.apart < (whole ? 1 : WAY.slight)) this.way = null;
      this.going = apart && (!!this.way || source !== 'sprint') && this.free.leave(h, this.way?.n ?? 0, whole, how.kind);
    }
    const { way } = this;
    if (way) {
      way.t += dt * 60;
      if (way.t >= way.n) this.way = null;
      else {
        way.aim(h);
        way.carry(h, way.share, dt * 60);
      }
    }
    // (the other hand has its own time. performance.js closes it on the hilt once it has come)
    this.going &&= this.free.carry(h, dt * 60);
    return !!this.way || this.going;
  }
}
