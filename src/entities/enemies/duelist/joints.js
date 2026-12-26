import * as THREE from 'three';
import { P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, lerp, smoothstep, wrapAngle } from '../../../core/math.js';
import { outlineOf } from './soles.js';

// A MAN'S JOINTS (`?anatomy=legs|arms|feet`; ADR-boss-anatomy): the last thing done to a duelist's drawn body (drawnAnim.js
// `finish`), after his clip, his body layer and his hit reaction have each had their way with him. Each of them is right on its
// own and their sum was not a man: hips let down behind a blow until he sat on his rear knee, knees that looked past their own
// feet, ankles folded flat under a shin, arms that turned in sockets that never moved.
//
//   legs   hips    no lower than leaves the knee over a standing foot off the floor (a move that means to kneel may: its own
//                  `bodyY` says so); his feet stay, he comes up over them
//          weight  over his feet while he holds a pose: the hips go out under what leans away from them, or nobody could stand like
//                  that. Not on the way into a blow, nor while he goes somewhere (then he falls from one foot onto the other), but for
//                  one thing: they go along with a foot that comes down out in front of him, or he sat back on nothing behind it
//                  until his root came after
//          knees   over their feet, the boots that are seen (soles.js `splay`): the leg swivels about the line from hip to ankle, the
//                  foot and the hip stay. And in the air too no kneecap looks further out or in than a hip turns it: a leg stretched
//                  out before him bent the wrong way round
//   feet   ankles  a shin goes no further forward over a flat sole than an ankle bends; past it the heel comes up, and so it does
//                  behind a leg that would not reach. A foot off the floor is neither folded up onto its shin nor bent down past it
//   arms   collar  the shoulder goes with its hand: up under one over his head, on with one at full reach, back with one drawn back
//          back    no upper arm further behind his chest than a shoulder lets it, least of all at the height of the shoulder: the whole
//                  arm comes down about it, the elbow behind his ribs and the hand at his hip
//          elbow   none on the end of a locked arm, and none held up like a wing over a hand that hangs
//          turn    a forearm folds only the way its shoulder can turn it: one that lay folded back behind an elbow held out before it had
//                  the arm of a doll put on the wrong way round. The elbow goes round the line from shoulder to hand, the hand stays
//          clear   no elbow or forearm in his own ribs or head: the elbow goes round to where there is room, and a free hand on its
//                  way past his face goes round it, and lies on his thigh, not in it. A hand that holds, strikes or is in his pocket
//                  stays where it is
//
// What it is given jumps where he has to (a blow that lands, a clip that starts); what is added to it does not: how far he is
// raised, how much a foot counts as standing and how far an elbow is brought down each follow their own aim over a few frames
// (`ease`). Lengths are the joints' own; model metres, the floor at y = 0, his heading +z.

export const JOINTS = {
  // (one who falls is caught over the last `fall` [0] m of it: his legs take him softer the nearer his knees are to that, from [1] m on,
  // and stiffen over [2] s once he is down)
  knee: { stand: 0.33, step: 0.2, low: 0.07, meant: [-0.4, -0.58], up: 0.42, most: 0.26, fall: [0.35, 0.1, 0.22] }, // m: the least height of a knee over a foot that stands / swings / in a move this low (bodyY; s: out of one, over so long); the most he is lifted
  reach: 0.985, // of a leg's length: past it the heel comes up
  fore: [-0.7, -0.25, 0.16], // … unless the foot stands out before him, or beside him (how its toes lie to the way it is off, cos: from .. to): then he goes to it, this far at most (m)
  // how far inside the ground he stands on his weight is brought (m), by this at most; at rest below / not above these (m/s);
  // from this long before a blow (s: none, all) and this long after it; how fast (rad/s: a hold, a blow that comes)
  weight: { within: 0.015, most: 0.24, still: [0.35, 0.95], before: [0.05, 0.24], after: [0.06, 0.2], rate: [10, 34], half: 0.045,
    along: { slack: 0.04, most: 0.32, rate: 22 }, // (he goes along with a step that takes a foot out in front of him: but for so much, by this at most (m); rad/s)
    step: { slack: 0.16, most: 0.32, goes: [0.9, 1.8], off: [0.45, 0.95], rate: 17 } }, // (he draws a foot back toward the other one: over that one meanwhile but for so much (m), at most this far; not while his root goes on this fast (m/s); let go again over the last of the step; how fast)
  over: { twist: 0.42, soft: 0.14, floor: 0.2 }, // rad: how far a standing knee looks past its own foot (in, past the boot that is seen on it); m: no lower than this for it
  // a leg that goes by behind the other: its foot no further out to its own side than this, or behind (m); its knee so far beside or behind that leg (m); how far
  // it turns out for it (rad), how fast (rad/s), how much of that its foot does
  apart: { near: 0.1, by: 0.08, most: 1.0, quick: 14, foot: 0.5 },
  // rad: how far a kneecap looks out, and how much more of it a leg out to his side has, and one folded deep; in, and how much less of it folded deep; that
  // much more over a foot that stands; how soft that is; from here on round to behind him, back to its neutral; m: a knee no lower than this for it
  hinge: { out: [0.96, 0.6, 0.25], in: [0.66, 0.2], deep: [0.35, 1], stand: 0.3, soft: 0.2, back: [2.1, 3.1], floor: 0.12 },
  ankle: { most: 0.62, roll: 0.95, bent: 0.76, // rad: a shin's lean over its sole; the most a heel comes up for it; and where it goes on up till the shin leans no further
    edge: [0.42, 0.7, 0.3, 0.036] }, // rad: a shin that leans out sideways further than this takes its foot over with it, this share of the rest, at most so far, on the edge of its sole (m from its middle)
  foot: { up: 0.76, down: 1, turn: 0.5, edge: 0.4, soft: 0.15, back: [2.2, 3.1] }, // rad: how far a foot off the floor folds up onto its shin, points down past it, turns out or in under it and goes over on its edge
  air: { from: 0.1, to: 0.32, toe: 0.42, step: [0.15, 0.65], kick: [0.14, 0.3, 0.12, 0.35] }, // m over the floor: a foot carried in the air hangs from its shin by then, toes down (rad; one on a step only as its shin leans over it this far, rad). One that
  //                                                               kicks does not (s before the blow, and after it)
  // m the shoulder goes with its hand. The hand stays, so this folds the arm: by no more than so much of its length, and so much of what it is
  // short of it (`fold`), or every blow lands on a bent elbow (not so one drawn back); one that goes up may fold it, but not this near (s) to a blow of that hand (`blow`). (carry, by kit: his hand goes with the shoulder, so an arm asked for its whole length has it: a kit whose own keys reckon with it)
  collar: { up: 0.06, on: 0.05, back: 0.032, across: 0.028, fold: [0.004, 0.1], blow: [0.06, 0.22], carry: { saint: 1 } },
  // an upper arm: how far behind the chest it goes at the height of the shoulder (sin), how much more for each bit it hangs under it, how
  // soft that is (rad); one held up behind his head is let be (from .. to, rad off hanging); rad/s it is brought down; a sword's share (rad)
  behind: { most: 0.71, hang: 0.32, soft: 0.12, over: [1.75, 2.2], rate: 14, sword: 0.35 },
  ease: { lift: [0.035, 2.4, 1.3], foot: 0.045, wing: 9, theirs: 0.05 }, // s, m/s (up, down): the lift; s: a foot's weight; rad/s: an elbow brought down; s: his legs to a reaction's own lines and back
  // his trunk's half-width and half-depth, from .. to on the chest's own axis, his head (radius, how high its middle is over the
  // neck), what a kit wears on it (radius, height, how high); what an arm keeps off them (elbow, forearm, hand)
  body: { trunk: [0.15, 0.115], span: [-0.42, 0.16], head: [0.11, 0.15], hat: { ashDisciple: [0.27, 0.13, 0.25] }, off: [0.05, 0.045, 0.045], turn: 9, push: 2.6, stay: 0.14, near: 0.31,
    pocket: { untouched: [0.03, 0.16, -0.09, 0.18, -0.06, 0.16] }, // (a hand in this box of his pelvis (x out, y, z: from, to) is in its pocket)
    // his thighs: how thick by the hip, by the knee; from where to where along one (of its length: none, all); what a hand keeps off it, a forearm (m)
    thigh: { r: [0.1, 0.08], from: [0.08, 0.26], off: [0.015, 0.03], not: { untouched: 1 } } }, // (his hands are in his pockets)
  // how far (rad) a shoulder turns an upper arm about its own length to either side of the middle (`_beyond`); from an elbow bent this much on (rad:
  // none, all); the elbow looks for its place in steps, this far round at most (rad); how fast it goes there (rad/s, and for each m/s of its hand; s);
  // what counts for how much against a longer way (rad): one past his shoulder's turn (for each rad), up like a wing, in his ribs (for each m), the way
  // it went before; one that goes round his ribs counts a rad past it as so much more of him (m); from one end of it to the other, further than this (rad),
  // it goes over the middle; an elbow that strikes is let be (s before, after)
  turn: { half: 1.6, bend: [0.35, 0.7], step: 0.15, most: 2.25, rate: 13, with: 3, ease: 0.02, past: 3, wing: 2, deep: 14, kept: 1.5, ribs: 0.1, over: 2.4, blow: [0.2, 0.12] },
  elbow: { straight: 0.9925, wing: 0.2, hang: [0.08, 0.42] }, // of the arm's length; how far up off the line shoulder to hand (sin) it may stand, once the hand hangs this far under the shoulder (of the arm)
};

const UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0), AHEAD = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _n = new THREE.Vector3(), _t = new THREE.Vector3();
const _n0 = new THREE.Vector3(), _n1 = new THREE.Vector3(), _nt = new THREE.Vector3(), _w = new THREE.Vector3(), _qt = new THREE.Quaternion();
/** The turn that takes a bone from direction `d0` to `d1`, and the plane it lies in from normal `n0` (null: as it comes) to `n1`. */
function turnTo(q, d0, d1, n0, n1) {
  q.setFromUnitVectors(d0, d1);
  if (!n0) return q;
  _nt.copy(n0).applyQuaternion(q);
  const by = Math.atan2(_nt.x * (n1.y * d1.z - n1.z * d1.y) + _nt.y * (n1.z * d1.x - n1.x * d1.z) + _nt.z * (n1.x * d1.y - n1.y * d1.x), _nt.dot(n1));
  return q.premultiply(_qt.setFromAxisAngle(d1, by));
}
const _eu = new THREE.Euler();
/** Angle `v` (rad) brought softly within -lo .. hi; one that is near half a turn off comes back to 0, from both sides alike. */
function within(v, lo, hi, soft, back) {
  const a = Math.abs(v), o = a - (v > 0 ? hi : lo) + soft;
  return o > 0 ? Math.sign(v) * (a - o + soft * (1 - Math.exp(-o / soft))) * (1 - smoothstep(back[0], back[1], a)) : v;
}
const LEAN = [['x', 'vx', 'tx'], ['z', 'vz', 'tz']];
const STEPS = (F) => !F.lock && F.mode < 2;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const newLeg = () => ({ ws: 0, fore: 0, H: V(), K: V(), A: V(), Qt: Q(), Qs: Q(), Qf: Q(), a: 0, b: 0, w: 0, low: 0, ball: V(), T: V(), F: Q(), roll: 0, was: 0, sole: null, pts: null });
const newArm = () => ({ pocket: false, wing: 0, turn: 0, hand: V(), side: V(), clear: 0, back: 0, out: V(), I: V(), S: V(), E: V(), W: V(), Qu: Q(), Qf: Q(), a: 0, b: 0, gave: V(), G: Q() });

export class Joints {
  constructor(anim) {
    this.A = anim;
    this.legs = [newLeg(), newLeg()]; // R, L
    this.arms = [newArm(), newArm()];
    this.Bq = Q();
    this.Bp = V();
    this.Pq = Q();
    this.Pp = V();
    this.Cq = Q();
    this.Cp = V();
    this.Ci = Q();
    this.Hq = Q(); // the head
    this.Hi = Q();
    this.Hp = V();
    this.lift = 0; // m he is raised
    this.knelt = 0; // 1: his knees may be down
    this.lean = { x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, wx: NaN, wz: 0, rx: NaN, rz: 0, mx: NaN, mz: 0, on: false, goes: false }; // m his hips are put out, what of it he is after, where his weight was (world), his root, and that weight as it is drawn (his axes)
    this.pads = new Float64Array(16); // (the corners of what he stands on: x, z)
    this.out = [0, 0]; // rad his knees are turned out to go by behind the other leg
    this.mine = 1; // how much of his legs is this file's (a reaction with lines of its own has them: drawnReact.js)
    this.high = this.fell = 0; // model m his root is off the floor (now, in the frame before)
    this.falls = 0; // 1 as he falls, 0 again a moment after he is down
    this.dt = 0;
    this.t = { l: [0, 0, 0], n: [0, 0, 0], b: [0, 0, 0], a: 1, c: 0, s: 0, d: 0, on: 0 }; // an arm laid out for `_beyond`
  }

  /** Before the pose: the shoulders back in their places, and a chest a model's clip has turned (the animator never writes it). */
  begin() {
    const r = this.A.rig, at = this.A.host?.drawn?.byNode;
    if (!at) return;
    for (const o of [r.arms.R.upper, r.arms.L.upper, r.pauldron]) {
      const n = o && at.get(o);
      if (n) o.position.set(n.a[0], n.a[1], n.a[2]); // (the fight's body: it never moves them)
    }
    // (and a left hand that no free wrist turns: the animator never writes it, so what `_arm` gives it back each frame added up)
    const w = r.arms.L.wrist, n = w && !this.A.freeHand && !this.A.freeWrist && at.get(w);
    if (n) w.quaternion.set(n.a[3], n.a[4], n.a[5], n.a[6]);
    // (nobody else puts these two back: a clip of theirs left the chest turned as it ended, whatever came after it)
    if (this.A.kitId === 'ascendant' || this.A.kitId === 'halcyon') r.chest.quaternion.identity();
  }

  apply(pieces, dt) {
    const A = this.A, r = A.rig;
    this.dt = dt;
    if (!(pieces.legs || pieces.feet || pieces.arms)) return;
    this._read(r);
    if (!Number.isFinite(this.Pp.x + this.legs[0].A.y + this.legs[1].A.y + this.arms[0].W.x + this.arms[1].W.x)) return;
    const R = pieces.react ? A.reacts : null, theirs = R?.on && R.g ? 0 : 1;
    this.mine += (theirs - this.mine) * (dt > 0 ? 1 - Math.exp(-dt / JOINTS.ease.theirs) : 0);
    const own = (1 - clamp(A.clipGoes ?? 0, 0, 1)) * this.mine; // (a model's own walk or run has its legs from that clip: clipGait.js)
    if (!(own > 0.02)) {
      this.lift = this.knelt = 0;
      this.lean.x = this.lean.z = this.lean.vx = this.lean.vz = this.lean.tx = this.lean.tz = 0;
      this.out[0] = this.out[1] = 0;
    } else {
      if (pieces.legs) {
        this._weight(r, own);
        this._hips(r, own);
        this._reach(r, own);
      }
      for (let i = 0; i < 2; i++) this._leg(r, i, own, pieces);
      if (pieces.legs) for (let i = 0; i < 2; i++) this._apart(r, i, own);
    }
    if (pieces.arms) {
      this.Ci.copy(this.Cq).invert();
      this.Hq.copy(this.Cq).multiply(r.head.quaternion);
      this.Hi.copy(this.Hq).invert();
      this.Hp.copy(r.head.position).applyQuaternion(this.Cq).add(this.Cp);
      for (let i = 0; i < 2; i++) this._arm(r, i);
    }
  }

  /** The chain as it stands, in his own space (his root's). */
  _read(r) {
    const { Bq, Bp, Pq, Pp, Cq, Cp } = this, S = this.A.sole;
    this.high = Math.max(0, r.root.position.y / (r.root.scale.y * (this.A.drawScale || 1))) || 0; // (his root off the floor, in his own size: nothing of him stands on the air)
    if (!this.legs[0].sole) this.legs.forEach((m, i) => ((m.sole = S.feet[i]), (m.pts = outlineOf(S, i))));
    Bq.copy(r.body.quaternion);
    Bp.copy(r.body.position);
    Pq.copy(Bq).multiply(r.pelvis.quaternion);
    Pp.copy(r.pelvis.position).applyQuaternion(Bq).add(Bp);
    Cp.copy(r.spine.position).applyQuaternion(Pq).add(Pp);
    Cq.copy(Pq).multiply(r.spine.quaternion);
    Cp.add(_a.copy(r.chest.position).applyQuaternion(Cq));
    Cq.multiply(r.chest.quaternion);
    for (let i = 0; i < 2; i++) this._readLeg(i ? r.legs.L : r.legs.R, this.legs[i]);
    for (let i = 0; i < 2; i++) {
      const m = this.arms[i], a = i ? r.arms.L : r.arms.R;
      m.S.copy(a.upper.position).applyQuaternion(Cq).add(Cp);
      m.Qu.copy(Cq).multiply(a.upper.quaternion);
      m.E.copy(a.fore.position).applyQuaternion(m.Qu).add(m.S);
      m.Qf.copy(m.Qu).multiply(a.fore.quaternion);
      m.W.set(0, -DIM.foreArm, 0).applyQuaternion(m.Qf).add(m.E);
      m.a = a.fore.position.length();
      m.b = DIM.foreArm;
    }
  }

  _readLeg(g, m) {
    m.H.copy(g.thigh.position).applyQuaternion(this.Pq).add(this.Pp);
    m.Qt.copy(this.Pq).multiply(g.thigh.quaternion);
    m.K.copy(g.shin.position).applyQuaternion(m.Qt).add(m.H);
    m.Qs.copy(m.Qt).multiply(g.shin.quaternion);
    m.A.copy(g.foot.position).applyQuaternion(m.Qs).add(m.K);
    m.Qf.copy(m.Qs).multiply(g.foot.quaternion);
    m.a = g.shin.position.length();
    m.b = g.foot.position.length();
    // how low its sole is, and what it would roll over: its ball
    let low = Infinity;
    for (const p of m.pts) low = Math.min(low, _a.set(0, p[1], p[0]).applyQuaternion(m.Qf).y);
    m.low = m.A.y + low + this.A.sole.raise + this.high; // (as it is drawn: he is raised by his own sole's thickness after this)
    const w = 1 - smoothstep(0.02, 0.07, m.low);
    if (this.dt > 0) m.ws += (w - m.ws) * (1 - Math.exp(-this.dt / JOINTS.ease.foot));
    m.w = Math.min(m.ws, 1 - smoothstep(0.06, 0.2, m.low));
    m.T.copy(m.A);
    m.F.copy(m.Qf);
    m.was = m.roll;
    m.roll = 0;
  }

  // ---------------------------------------------------------------- legs
  /** The corners of the sole of `m` that lie on the floor, a little way in from its edge, from `n` on in `pads`: how many there are now. */
  _pad(m, n) {
    const J = JOINTS.weight, P = this.pads;
    let low = Infinity, z0 = 0, z1 = 0;
    _q.copy(m.Qf).multiply(_q2.setFromAxisAngle(RIGHT, m.was)); // (a heel that comes up under this leg carries nothing)
    for (const p of m.pts) low = Math.min(low, _a.set(0, p[1], p[0]).applyQuaternion(_q).y);
    let has = false;
    for (const p of m.pts) {
      if (_a.set(0, p[1], p[0]).applyQuaternion(_q).y > low + 0.02) continue;
      if (!has || p[0] < z0) z0 = p[0];
      if (!has || p[0] > z1) z1 = p[0];
      has = true;
    }
    const by = Math.min(J.within, (z1 - z0) / 2);
    for (const z of [z0 + by, z1 - by]) {
      for (const sd of [-1, 1]) {
        _a.set(sd * (J.half - J.within), 0, z).applyQuaternion(m.Qf);
        P[n++] = m.A.x + _a.x;
        P[n++] = m.A.z + _a.z;
      }
    }
    return n;
  }

  /** His weight over the ground he stands on while he holds still. */
  _weight(r, own) {
    const J = JOINTS.weight, O = this.lean, A = this.A, W = A.footwork, dt = this.dt, [R, L] = this.legs, at = r.root.position, HS = r.root.scale.y;
    if (!(dt > 0)) return this._shift(r, O.x, O.z);
    // where it is (his head, his trunk, his arms and legs, each at its own middle)
    _w.copy(r.head.position).applyQuaternion(this.Cq).add(this.Cp);
    let x = 0.08 * _w.x + 0.5 * lerp(this.Pp.x, _w.x, 0.42), z = 0.08 * _w.z + 0.5 * lerp(this.Pp.z, _w.z, 0.42);
    for (const a of this.arms) {
      x += 0.028 * lerp(a.S.x, a.E.x, 0.45) + 0.022 * lerp(a.E.x, a.W.x, 0.6);
      z += 0.028 * lerp(a.S.z, a.E.z, 0.45) + 0.022 * lerp(a.E.z, a.W.z, 0.6);
    }
    for (const m of this.legs) {
      x += 0.1 * lerp(m.H.x, m.K.x, 0.43) + 0.06 * lerp(m.K.x, m.A.x, 0.6);
      z += 0.1 * lerp(m.H.z, m.K.z, 0.43) + 0.06 * lerp(m.K.z, m.A.z, 0.6);
    }
    const yaw = r.root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), wx = at.x + HS * (x * c + z * s), wz = at.z + HS * (z * c - x * s);
    const v = Number.isFinite(O.wx) ? Math.hypot(wx - O.wx, wz - O.wz) / dt : 9;
    O.wx = wx;
    O.wz = wz;
    const goes = Number.isFinite(O.rx) ? Math.hypot(at.x - O.rx, at.z - O.rz) / dt : 9;
    O.rx = at.x;
    O.rz = at.z;
    const tc = W?.on ? W.tc : Infinity, since = W?.on ? W.since : Infinity, soon = Math.min(smoothstep(J.before[0], J.before[1], tc), smoothstep(J.after[0], J.after[1], since));
    const k = this.high > 0.01 || !(W?.on || A.speedS < 0.05) ? 0 : own * (1 - smoothstep(J.still[0], J.still[1], v)) * soon, F = A.feet;
    const on = this.high > 0.01 || !W?.on ? -1 : this._backs(F, W, x, z, c, s), S = J.step, ks = on < 0 ? 0 : own * soon * (1 - smoothstep(S.goes[0], S.goes[1], goes)) * (1 - smoothstep(S.off[0], S.off[1], F[1 - on].lock ? 0 : F[1 - on].s));
    if (O.goes) O.tx = O.tz = 0;
    O.goes = false;
    if (ks > 0) {
      const g = this._out(x, z, this._pad(this.legs[on], 0)), l = g ? Math.hypot(g.x, g.z) : 0, by = l > S.slack ? (ks * Math.min(S.most, (l - S.slack) / 0.9)) / l : 0; // (one leg goes with him)
      O.tx = by ? g.x * by : 0;
      O.tz = by ? g.z * by : 0;
      this._both(O, 1);
    } else if (!(k > 0)) O.tx = O.tz = 0;
    else if (!F.some(STEPS)) { // (a step is over in no time: he waits for it)
      let n = 0;
      if (R.ws > 0.5) n = this._pad(R, n);
      if (L.ws > 0.5) n = this._pad(L, n);
      const g = n ? this._out(x, z, n) : null;
      O.tx = g ? (k * g.x) / 0.84 : 0; // (his feet stay, so not all of his weight goes with the hips)
      O.tz = g ? (k * g.z) / 0.84 : 0;
      this._both(O, Math.min(1, J.most / Math.max(1e-4, Math.hypot(O.tx, O.tz))));
    }
    // (and he goes along with a foot that steps out in front: the one behind closed up to the other before his root set out, and until that came
    // he sat back on nothing)
    const g = this.high > 0.01 || !W?.on ? null : this._along(x, z, F, W), l = g ? Math.hypot(g.x, g.z) : 0, by = Math.min(J.along.most, (l - J.along.slack) / 0.9) * own * soon;
    if (by > Math.hypot(O.tx, O.tz)) {
      O.tx = (g.x / l) * by;
      O.tz = (g.z / l) * by;
      this._both(O, 1);
      O.goes = true;
    }
    const w = lerp(J.rate[1], O.goes ? J.along.rate : ks > 0 ? S.rate : J.rate[0], soon), e = Math.exp(-w * dt);
    for (const [q, u, t] of LEAN) {
      const d = O[q] - O[t], n = (O[u] + w * d) * dt;
      O[q] = O[t] + (d + n) * e;
      O[u] = (O[u] - w * n) * e;
    }
    this._shift(r, O.x, O.z);
    O.mx = x + 0.88 * O.x;
    O.mz = z + 0.88 * O.z;
  }

  /** How far his weight (x, z) will be from the ground between his feet, where each of them stands or where its step takes it, once that is down and
   *  his root has gone on until then: null if it is over it, or a foot goes to no spot of its own. With one leg up (a kick's), from under the other one
   *  if that is in front of him. */
  _along(x, z, F, W) {
    let n = 0, t = 0, up = 0;
    for (let i = 0; i < 2; i++) {
      const f = F[i], m = this.legs[i], n0 = n;
      if (!f.lock && (f.mode === 2 || f.mode === 3) && !f.rush && F[1 - i].lock) {
        up = 1;
        continue;
      }
      if (!f.lock && (f.mode !== 1 || !f.aim || f.rush || f.split)) return null;
      n = this._pad(m, n);
      if (f.lock) continue;
      t = Math.max(t, f.dur * (1 - f.s));
      const HS = this.A.drawScale, gx = (f.gx - W.px) / HS, gz = (f.gz - W.pz) / HS, dx = gx * W.c - gz * W.s - m.A.x, dz = gx * W.s + gz * W.c - m.A.z;
      for (let k = n0; k < n; k += 2) (this.pads[k] += dx), (this.pads[k + 1] += dz);
    }
    const way = W.goes(t), g = this._out(x + way[0], z + way[1], n);
    if (!g || !up) return g;
    _a.set(0, 0, 1).applyQuaternion(this.Pq);
    return g.x * _a.x + g.z * _a.z > 0 ? g : null;
  }

  /** What he is after, by `u` of it at the most and no further than both legs reach. */
  _both(O, u) {
    const l2 = O.tx * O.tx + O.tz * O.tz;
    if (!(l2 > 1e-8)) return;
    for (const m of this.legs) {
      if (!(m.ws > 0.5)) continue;
      const dx = m.T.x - m.H.x, dz = m.T.z - m.H.z, dy = m.H.y - m.T.y, far = dx * dx + dz * dz, len = JOINTS.reach * (m.a + m.b), most = Math.max(len * len - dy * dy, far), on = dx * O.tx + dz * O.tz;
      u = Math.min(u, Math.max(0, (on + Math.sqrt(Math.max(0, on * on - l2 * (far - most)))) / l2));
    }
    O.tx *= u;
    O.tz *= u;
  }

  /** The foot that carries him while he draws the other one back toward it (or is about to: footwork.js `_bears`), or -1. (x, z): his weight. */
  _backs(F, W, x, z, c, s) {
    for (let i = 0; i < 2; i++) {
      const f = F[1 - i], o = F[i];
      if (!o.lock || (f.lock ? !(f.waited > 0) : f.mode !== 1 || f.rush || f.split || f.told || f.down)) continue;
      if (f.lock) return i;
      if (!f.aim) continue;
      const HS = W.A.drawScale, gx = f.gx - f.wx, gz = f.gz - f.wz, ox = (o.wx - W.px) / HS, oz = (o.wz - W.pz) / HS;
      if ((gx * c - gz * s) * (x - (ox * c - oz * s)) + (gx * s + gz * c) * (z - (ox * s + oz * c)) < 0) return i;
    }
    return -1;
  }

  /** How far (x, z) is from the ground between the first `n` / 2 corners in `pads` (null: it is over it). */
  _out(x, z, n) {
    const P = this.pads;
    let bx = 0, bz = 0, best = Infinity;
    for (let i = 0; i < n; i += 2) {
      for (let j = i + 2; j < n; j += 2) {
        const ex = P[j] - P[i], ez = P[j + 1] - P[i + 1], l2 = ex * ex + ez * ez, u = l2 > 1e-9 ? clamp(((x - P[i]) * ex + (z - P[i + 1]) * ez) / l2, 0, 1) : 0;
        const dx = P[i] + ex * u - x, dz = P[i + 1] + ez * u - z, d = dx * dx + dz * dz;
        if (d < best) (best = d), (bx = dx), (bz = dz);
      }
    }
    // (outside it: all of it lies beyond the nearest point)
    for (let i = 0; i < n; i += 2) if ((P[i] - x - bx) * bx + (P[i + 1] - z - bz) * bz < -1e-7) return null;
    _w.set(bx, 0, bz);
    return _w;
  }

  /** All of him but his feet, this far over (and up). */
  _shift(r, x, z, y = 0) {
    if (!(Math.abs(x) + Math.abs(z) + Math.abs(y) > 1e-4)) return;
    r.body.position.x += x;
    r.body.position.y += y;
    r.body.position.z += z;
    for (const v of [this.Bp, this.Pp, this.Cp, this.legs[0].H, this.legs[1].H]) (v.x += x), (v.y += y), (v.z += z);
    for (const m of this.arms) for (const v of [m.S, m.E, m.W]) (v.x += x), (v.y += y), (v.z += z);
  }

  /** A leg too short for a foot that stands out before him or beside him: he goes to it. (On its toes it hung hooked from the end of a straight leg.) */
  _reach(r, own) {
    const J = JOINTS.fore;
    for (const m of this.legs) {
      _t.set(0, 0, 1).applyQuaternion(m.F);
      const x = m.T.x - m.H.x, z = m.T.z - m.H.z;
      m.fore = smoothstep(J[0], J[1], (_t.x * x + _t.z * z) / Math.max(1e-4, Math.hypot(x, z) * Math.hypot(_t.x, _t.z)));
    }
    for (let n = 0; n < 3; n++) {
      let x = 0, y = 0, z = 0;
      for (const m of this.legs) {
        const w = m.w * own * m.fore;
        if (!(w > 0.01)) continue;
        _a.subVectors(m.T, m.H);
        const d = _a.length(), by = (Math.min(J[2], Math.max(0, d - JOINTS.reach * (m.a + m.b))) * w) / d;
        x += _a.x * by;
        y += _a.y * by;
        z += _a.z * by;
      }
      if (!(Math.abs(x) + Math.abs(y) + Math.abs(z) > 1e-4)) return;
      this._shift(r, x, z, y);
    }
  }

  /** A knee's height with his hips `y` higher: the leg to the same ankle, bent to the same side. */
  _kneeAt(m, y) {
    _a.copy(m.H);
    _a.y += y;
    _b.subVectors(m.T, _a);
    const d = _b.length(), D = clamp(d, 0.05, m.a + m.b - 1e-3);
    _b.multiplyScalar(1 / Math.max(1e-4, d));
    const on = clamp((m.a * m.a + D * D - m.b * m.b) / (2 * m.a * D), -1, 1);
    _n.subVectors(m.K, m.H);
    _n.addScaledVector(_b, -_n.dot(_b));
    const l = _n.length();
    return _a.y + _b.y * m.a * on + (l > 1e-4 ? (_n.y / l) * m.a * Math.sqrt(Math.max(0, 1 - on * on)) : 0);
  }

  _hips(r, own) {
    const J = JOINTS.knee, c = this.A.cur, by = c?.[P.bodyY] ?? 0, up = this.high, down = this.dt > 0 ? Math.max(0, this.fell - up) : 0;
    this.fell = up;
    this.falls = up > 0.02 && down > 0.01 ? 1 : Math.max(0, this.falls - this.dt / J.fall[2]);
    // (a knee that was down comes off the floor with him. Asked for at a stand's height as soon as he set off, it threw him up a hand's
    // breadth in every frame)
    const meant = (this.knelt = Math.max(smoothstep(J.meant[0], J.meant[1], by), this.knelt - this.dt / J.up));
    let want = 0;
    for (const m of this.legs) {
      if (up > (this.falls > 0 ? J.fall[0] : 0.05)) break;
      const least = lerp(lerp(J.step, J.stand, m.w), J.low, meant) - up, soft = this.falls > 0 ? J.fall[1] : 0;
      if (!(m.K.y - soft < least) || (soft && !(this._kneeAt(m, -soft) < least))) continue;
      // (how much higher that knee needs him: it goes up all the way with the hips, so halve it down)
      let lo = -soft, hi = J.most;
      if (this._kneeAt(m, hi) < least) lo = hi;
      else for (let i = 0; i < 10; i++) {
        const y = (lo + hi) / 2;
        if (this._kneeAt(m, y) < least) lo = y;
        else hi = y;
      }
      if (soft) lo = lerp(Math.max(0, lo), lo + soft * Math.exp(-(lo + soft) / soft), smoothstep(0, 1, this.falls));
      want = Math.max(want, lo * smoothstep(0, 0.35, Math.max(m.w, this.legs[0].w, this.legs[1].w)));
    }
    want *= own;
    // (not off a foot that stands flat before him: no higher than its leg reaches with the heel a little up)
    for (const m of this.legs) {
      if (!(m.w > 0.01)) continue;
      const far = Math.hypot(m.T.x - m.H.x, m.T.z - m.H.z), L = JOINTS.reach * (m.a + m.b), top = Math.sqrt(Math.max(0, L * L - far * far)) + m.T.y + 0.07 - m.H.y;
      want = Math.min(want, Math.max(0, lerp(want, top, m.w)));
    }
    const E = JOINTS.ease.lift;
    if (this.dt > 0) this.lift += clamp((want - this.lift) * (1 - Math.exp(-this.dt / (this.falls > 0 ? lerp(E[0], 0.008, this.falls) : E[0]))), -E[2] * this.dt, E[1] * this.dt + 1.2 * down);
    want = this.lift;
    if (!(want > 1e-4)) return;
    r.body.position.y += want;
    this.Bp.y += want;
    this.Pp.y += want;
    this.Cp.y += want;
    for (const m of this.legs) m.H.y += want;
    for (const m of this.arms) (m.S.y += want), (m.E.y += want), (m.W.y += want);
  }

  /** How far the shin of `m` leans on over its sole (rad). */
  _lean(m) {
    _a.subVectors(m.K, m.T).normalize();
    return Math.atan2(_a.dot(_b.set(0, 0, 1).applyQuaternion(m.F)), Math.max(0.05, _a.dot(_c.set(0, 1, 0).applyQuaternion(m.F))));
  }

  /** The foot of `m` rolled `h` rad further up on its ball. */
  _roll(m, h) {
    if (!(Math.abs(h) > 1e-4)) return;
    const S = m.sole;
    _a.set(0, -S.flat, S.fore[0][0] + 0.04).applyQuaternion(m.F); // ankle to ball
    _q.setFromAxisAngle(RIGHT, h);
    m.T.add(_a);
    m.F.multiply(_q);
    m.T.sub(_a.set(0, -S.flat, S.fore[0][0] + 0.04).applyQuaternion(m.F));
    m.roll += h;
  }

  /** The foot of `m` over on its edge, under a shin that leans out sideways: the back foot of a long lunge. */
  _edge(m, w) {
    const E = JOINTS.ankle.edge, low = m.sole.flat;
    _a.subVectors(m.K, m.T).normalize();
    const by = Math.atan2(_a.dot(_b.set(1, 0, 0).applyQuaternion(m.F)), Math.max(0.05, _a.dot(_c.set(0, 1, 0).applyQuaternion(m.F))));
    const h = Math.min((Math.abs(by) - E[0]) * E[1], E[2]) * w, x = Math.sign(by) * E[3];
    if (!(h > 0.004)) return;
    m.T.add(_a.set(x, -low, 0).applyQuaternion(m.F));
    m.F.multiply(_q.setFromAxisAngle(AHEAD, -Math.sign(by) * h));
    m.T.sub(_a.set(x, -low, 0).applyQuaternion(m.F));
    this._place(m);
  }

  _leg(r, i, own, pieces) {
    const g = i ? r.legs.L : r.legs.R, m = this.legs[i], J = JOINTS, L = J.reach * (m.a + m.b), w = m.w * own;
    if (pieces.feet && w > 0.01) {
      // the heel: up behind a leg too short for it flat, and under a shin that leans on further than an ankle goes
      for (let n = 0; n < 3; n++) {
        const far = m.H.distanceTo(m.T) - L;
        this._place(m);
        const h = Math.max(far > 1e-3 ? (far / 0.13) * (1 - m.fore) : 0, this._lean(m) - J.ankle.most);
        if (!(h > 0.004)) break;
        this._roll(m, Math.min(h * 0.9 * w, J.ankle.roll - m.roll));
      }
    }
    this._place(m);
    if (pieces.legs) this._hinge(m, i, own);
    if (pieces.legs && w > 0.01) this._kneeOver(m, i, w);
    if (pieces.feet && w > 0.01) this._edge(m, w);
    // (its knee over it, the shin may lean on further than the ankle goes all the same: the heel goes on up)
    for (let n = 0; n < 6 && pieces.feet && w > 0.01; n++) {
      const h = this._lean(m) - J.ankle.bent;
      if (!(h > 0.004)) break;
      this._roll(m, Math.min(h * 0.9 * w, J.ankle.roll - m.roll));
      this._place(m);
    }
    if (pieces.feet && w < 0.99) {
      this._hang(m, i, own);
      this._ankle(m, own - w);
    }
    // onto the joints
    g.thigh.quaternion.copy(_qi.copy(this.Pq).invert()).multiply(m.Qt);
    g.shin.quaternion.copy(_qi.copy(m.Qt).invert()).multiply(m.Qs);
    g.foot.quaternion.copy(_qi.copy(m.Qs).invert()).multiply(m.F);
  }

  /** A leg in the air behind the one he stands on goes by with its knee turned out to its own side, as far as it takes: the knee came up ahead of him
   *  through that thigh. */
  _apart(r, i, own) {
    const m = this.legs[i], o = this.legs[1 - i], F = this.A.feet[i], J = JOINTS.apart, sd = i ? 1 : -1;
    let go = 0;
    if (own > 0.5 && F.init && !F.lock && this.A.feet[1 - i].lock) {
      // (level, his pelvis's own: out to the leg's side, ahead)
      _d.set(sd, 0, 0).applyQuaternion(this.Pq).setY(0).normalize();
      _e.set(0, 0, 1).applyQuaternion(this.Pq).setY(0).normalize();
      if (_t.subVectors(m.T, o.T).dot(_e) < 0 && _t.dot(_d) < J.near) {
        _a.subVectors(m.T, m.H).normalize();
        _b.subVectors(m.K, m.H);
        _c.copy(_a).multiplyScalar(_b.dot(_a)).add(m.H);
        _b.subVectors(m.K, _c); // (the knee off the line from hip to ankle, and what that turns to)
        _n.crossVectors(_a, _b);
        const side = Math.sign(_n.dot(_d)) || 1;
        let was = Infinity;
        for (let n = 0; n <= 6; n++) {
          const q = (n / 6) * J.most, x = Math.cos(q), y = side * Math.sin(q);
          _t.copy(_c).addScaledVector(_b, x).addScaledVector(_n, y);
          // the other leg at that height
          const A = _t.y >= o.K.y ? o.H : o.K, B = _t.y >= o.K.y ? o.K : o.T, k = clamp((A.y - _t.y) / Math.max(1e-3, A.y - B.y), 0, 1);
          _t.sub(A).addScaledVector(_w.subVectors(B, A), -k);
          const in1 = Math.min(J.by - _t.dot(_d), J.by + _t.dot(_e)); // (m it is in it: neither beside it nor behind it)
          if (in1 <= 0) {
            go = n ? lerp(((n - 1) / 6) * J.most, q, clamp(was / (was - in1), 0, 1)) : 0;
            break;
          }
          if (in1 < was) go = q;
          was = in1;
        }
        go *= side;
      }
    }
    const out = (this.out[i] += clamp(go - this.out[i], -J.quick * this.dt, J.quick * this.dt));
    if (Math.abs(out) < 0.004) return;
    _a.subVectors(m.T, m.H).normalize();
    _q.setFromAxisAngle(_a, out);
    m.Qt.premultiply(_q);
    m.Qs.premultiply(_q);
    m.K.set(0, -m.a, 0).applyQuaternion(m.Qt).add(m.H);
    m.F.premultiply(_q.setFromAxisAngle(_a, out * J.foot));
    const g = i ? r.legs.L : r.legs.R;
    g.thigh.quaternion.copy(_qi.copy(this.Pq).invert()).multiply(m.Qt);
    g.shin.quaternion.copy(_qi.copy(m.Qt).invert()).multiply(m.Qs);
    g.foot.quaternion.copy(_qi.copy(m.Qs).invert()).multiply(m.F);
  }

  /** The leg's two bones to its ankle at `T`: the knee opens or folds about its own hinge, then all of it swings about the hip. */
  _place(m) {
    const d = clamp(m.H.distanceTo(m.T), Math.abs(m.a - m.b) + 0.02, (m.a + m.b) * 0.9995);
    _d.set(0, -m.a, 0).applyQuaternion(m.Qt); // hip to knee
    _e.set(0, -m.b, 0).applyQuaternion(m.Qs); // knee to ankle
    _n.crossVectors(_t.copy(_d).negate(), _e);
    if (_n.lengthSq() < 1e-8) _n.set(-1, 0, 0).applyQuaternion(m.Qt);
    _n.normalize();
    const now = Math.acos(clamp(-_d.dot(_e) / (m.a * m.b), -1, 1)), to = Math.acos(clamp((m.a * m.a + m.b * m.b - d * d) / (2 * m.a * m.b), -1, 1));
    _q.setFromAxisAngle(_n, to - now);
    m.Qs.premultiply(_q);
    _e.applyQuaternion(_q).add(_d);
    _t.subVectors(m.T, m.H);
    if (_e.lengthSq() > 1e-8 && _t.lengthSq() > 1e-8) {
      _q.setFromUnitVectors(_e.normalize(), _t.normalize());
      m.Qs.premultiply(_q);
      m.Qt.premultiply(_q);
    }
    m.K.set(0, -m.a, 0).applyQuaternion(m.Qt).add(m.H);
  }

  /** Where a kneecap looks with his hip not turned at all, for a leg along `d` → _n; how sure that is (0..1). Ahead, as his pelvis does, carried along with the
   *  leg the short way from hanging to where it is; one lifted before him over the height of his hip goes up past his chest, whichever way was the shorter. */
  _ahead(d) {
    const x = _b.copy(RIGHT).applyQuaternion(this.Pq).dot(d), y = _b.copy(UP).applyQuaternion(this.Pq).dot(d), z = _b.copy(AHEAD).applyQuaternion(this.Pq).dot(d);
    // (as his pelvis sees it)
    const s = smoothstep(0, 0.35, y) * (1 - smoothstep(0.6, 0.85, Math.abs(x))), r = Math.hypot(y, z), k = 1 / Math.max(1e-3, 1 - y);
    let nx = -x * z * k, ny = z, nz = 1 - z * z * k; // (ahead, turned by what turns down into d)
    if (s > 0) {
      nx *= 1 - s;
      ny += (z / r - ny) * s;
      nz += (-y / r - nz) * s;
    }
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-3)) return 0;
    _n.set(nx / l, ny / l, nz / l).applyQuaternion(this.Pq);
    return smoothstep(0.25, 0.65, l) * smoothstep(0.03, 0.2, 1 - y + s);
  }

  /** No kneecap looks further out or in than a hip turns it: the leg swivels about the line from hip to ankle. (Which way it looks is told from that line and not
   *  from the thigh: that one goes round with it, and a leg folded deep had two answers to flicker between.) */
  _hinge(m, i, own) {
    const J = JOINTS.hinge, side = i ? -1 : 1;
    _a.subVectors(m.T, m.H).normalize();
    const k = own * this._ahead(_a);
    if (!(k > 0.01)) return;
    _e.copy(AHEAD).applyQuaternion(m.Qt);
    _e.addScaledVector(_a, -_e.dot(_a));
    if (!(_e.lengthSq() > 1e-3)) return;
    _d.subVectors(m.K, m.H);
    const on = _d.dot(_a), deep = smoothstep(J.deep[0], J.deep[1], Math.acos(clamp(on / m.a, -1, 1))), by = clamp(_b.copy(RIGHT).applyQuaternion(this.Pq).dot(_a) * -side, 0, 1);
    const out = side * Math.atan2(_b.crossVectors(_n, _e).dot(_a), _n.dot(_e)); // (+ out)
    let go = side * k * (within(out, J.in[0] - J.in[1] * deep + J.stand * m.w, J.out[0] + J.out[1] * by + J.out[2] * deep + J.stand * m.w, J.soft, J.back) - out);
    if (!(Math.abs(go) > 1e-3)) return;
    // (never down into the floor on its way: the knee goes round the line at `r`, highest at `top` from here)
    _c.copy(_d).addScaledVector(_a, -on);
    const up = _b.crossVectors(_a, _c).y, r = Math.hypot(_c.y, up), low = Math.min(J.floor, m.K.y) - (m.K.y - _c.y);
    if (r > 1e-3) {
      const top = Math.atan2(up, _c.y), far = Math.acos(clamp(low / r, -1, 1));
      go = top + clamp(wrapAngle(go - top), -far, far);
    }
    _q.setFromAxisAngle(_a, go);
    m.Qt.premultiply(_q);
    m.Qs.premultiply(_q);
    m.K.set(0, -m.a, 0).applyQuaternion(m.Qt).add(m.H);
  }

  /** A foot off the floor goes no further under its shin than an ankle does: up, down, round, over (`w`: how much of it is off). */
  _ankle(m, w) {
    const J = JOINTS.foot;
    if (!(w > 0.01)) return;
    for (let n = 0; n < 2; n++) {
      _eu.setFromQuaternion(_q.copy(m.Qs).invert().multiply(m.F), 'YXZ');
      const { x, y, z } = _eu, nx = within(x, J.up, J.down, J.soft, J.back), ny = within(y, J.turn, J.turn, J.soft, J.back), nz = within(z, J.edge, J.edge, J.soft, J.back);
      if (Math.abs(nx - x) + Math.abs(ny - y) + Math.abs(nz - z) < 0.004) return;
      _q.setFromEuler(_eu.set(nx, ny, nz, 'YXZ'));
      m.F.slerp(_q.premultiply(m.Qs), w);
      // (its toes stay out of the floor)
      let low = Infinity;
      for (const p of m.pts) low = Math.min(low, _a.set(0, p[1], p[0]).applyQuaternion(m.F).y);
      low += m.T.y + this.A.sole.raise + this.high;
      if (!(low < 0)) return;
      m.T.y -= low;
      this._place(m);
    }
  }

  /** A standing knee looks where its foot does: no further out than the joint's own way, no further in than the boot that is seen on it (some models'
   *  are built with the toes turned out: soles.js `splay`). */
  _kneeOver(m, i, w) {
    const O = JOINTS.over;
    _a.subVectors(m.T, m.H).normalize();
    _n.subVectors(m.K, m.H);
    _n.addScaledVector(_a, -_n.dot(_a));
    const l = _n.length();
    if (!(l > 0.004)) return;
    _n.multiplyScalar(1 / l);
    _t.set(0, 0, 1).applyQuaternion(m.F);
    _t.y = 0;
    if (_t.lengthSq() < 1e-6) return;
    _t.normalize().addScaledVector(_a, -_t.dot(_a));
    if (_t.lengthSq() < 0.02) return;
    _t.normalize();
    const out = i ? 1 : -1, splay = 0.5 * (this.A.sole.splay?.[i] ?? 0);
    const by = Math.atan2(_b.crossVectors(_n, _t).dot(_a), _n.dot(_t)), off = out * by - splay, e = Math.abs(off) - O.twist + splay; // (`off`: how far out from the middle)
    if (!(e > -O.soft)) return;
    // (eased in; and not the long way round for a knee that looks right away from its foot)
    let go = out * Math.sign(off) * (e < O.soft ? ((e + O.soft) * (e + O.soft)) / (4 * O.soft) : e) * (1 - smoothstep(2.5, 3.05, Math.abs(by))) * w * smoothstep(0.004, 0.03, l);
    // (never down into the floor on its way: a leg far out from under him has its foot's side below its line)
    const low = O.floor + 0.001, at = _c.copy(_n).multiplyScalar(Math.cos(go)).addScaledVector(_b.crossVectors(_a, _n), Math.sin(go)).y * l, now = _n.y * l, y = m.K.y - now;
    if (y + at < low) go *= now > at ? clamp((y + now - low) / (now - at), 0, 1) : 1;
    _q.setFromAxisAngle(_a, go);
    m.Qt.premultiply(_q);
    m.Qs.premultiply(_q);
    m.K.set(0, -m.a, 0).applyQuaternion(m.Qt).add(m.H);
  }

  /** A foot his move carries through the air hangs from its shin, the toes a little down; one that strikes is the move's. One on a step has the
   *  step's own roll, but for one drawn up behind him: that stood square under a shin that lay level. */
  _hang(m, i, own) {
    const J = JOINTS.air, F = this.A.feet[i];
    if (this.A.host?.bossBody?.lunge?.kick === i) return;
    const k = smoothstep(J.from, J.to, m.low) * own * (1 - this._strikes(i)) * (F.mode === 1 ? smoothstep(J.step[0], J.step[1], this._lean(m)) : 1);
    if (!(k > 0.01)) return;
    _q.copy(m.Qs).multiply(_q2.setFromAxisAngle(RIGHT, J.toe));
    m.F.slerp(_q, k);
  }

  /** Is this foot what the blow that comes, or has just landed, is struck with (0..1)? A knee's foot hangs. */
  _strikes(i) {
    const W = this.A.footwork, sig = this.A.host?.bossBody?.sig, who = i ? 'FL' : 'FR', T = JOINTS.air.kick;
    if (!W?.on || !sig) return 0;
    const n = W.next, last = (n < 0 ? W.hits.length : n) - 1;
    const is = (b) => b >= 0 && sig[b]?.kick === who && !/knee/i.test(W.beats[b]?.def?.part ?? '');
    return Math.max(is(n) ? 1 - smoothstep(T[0], T[1], W.tc) : 0, is(last) ? 1 - smoothstep(T[2], T[3], W.since) : 0);
  }

  // ---------------------------------------------------------------- arms
  _arm(r, i) {
    const a = i ? r.arms.L : r.arms.R, m = this.arms[i], C = JOINTS.collar, out = i ? 1 : -1, L = m.a + m.b;
    // the hand from its shoulder, as the chest sees it
    _qi.copy(this.Cq).invert();
    _d.subVectors(m.W, m.S).applyQuaternion(_qi);
    const d = _d.length();
    if (!(d > 1e-3)) return;
    const u = _d.y / d, f = _d.z / d, x = (_d.x / d) * out, far = d / L;
    const up = C.up * smoothstep(0.05, 0.85, u) * smoothstep(0.35, 0.9, far);
    const on = C.on * smoothstep(0.35, 0.95, f) * smoothstep(0.78, 0.99, far) - C.back * smoothstep(0.25, 0.9, -f) * smoothstep(0.3, 0.8, far);
    const across = C.across * smoothstep(0.1, 0.7, -x) * smoothstep(0.3, 0.9, far);
    m.gave.set(-across * out, up, on + 0.5 * across);
    if (!C.carry[this.A.kitId]) {
      const by = Math.max(0, (m.gave.x * _d.x + m.gave.z * Math.max(0, _d.z)) / d) + Math.max(0, up * u) * (1 - smoothstep(C.blow[0], C.blow[1], this._struck(i)));
      const over = by - L * (C.fold[0] + C.fold[1] * Math.max(0, 1 - far));
      if (over > 0) m.gave.addScaledVector(_d, -over / d);
    }
    a.upper.position.add(m.gave);
    if (!i && r.pauldron) r.pauldron.position.addScaledVector(m.gave, 0.8);
    _t.copy(m.gave).applyQuaternion(this.Cq);
    // the arm again, from there to the same hand; the elbow on the side it was
    m.G.copy(m.Qf);
    m.S.add(_t);
    _w.copy(m.W);
    if (C.carry[this.A.kitId]) m.W.addScaledVector(_t, C.carry[this.A.kitId]);
    const K = JOINTS.body.pocket[this.A.kitId];
    if (K) {
      _c.subVectors(m.W, this.Pp).applyQuaternion(_q.copy(this.Pq).invert());
      const px = _c.x * out;
      m.pocket = px > K[0] && px < K[1] && _c.y > K[2] && _c.y < K[3] && _c.z > K[4] && _c.z < K[5];
    }
    this._behind(r, m, i, out);
    this._past(m, i);
    // (his right hand hangs on the sword joint: where its wrist goes, it goes)
    if (!i && r.sword) r.sword.position.add(_c.subVectors(m.W, _w).applyQuaternion(_q.copy(this.Bq).invert()));
    _a.subVectors(m.W, m.S);
    const D = _a.length(), dd = clamp(D, Math.abs(m.a - m.b) + 0.02, Math.max(JOINTS.elbow.straight * L, Math.min(d, L * 0.9995)));
    _a.multiplyScalar(1 / Math.max(1e-4, D));
    _n.subVectors(m.E, m.S);
    _n.addScaledVector(_a, -_n.dot(_a));
    if (_n.lengthSq() < 1e-8) return;
    _n.normalize();
    this._wing(m, i, _a, _n, L, dd);
    this._turn(m, i, _a, _n, dd);
    this._round(m, _a, _n, dd);
    const c = clamp((m.a * m.a + dd * dd - m.b * m.b) / (2 * m.a * dd), -1, 1), s = Math.sqrt(1 - c * c);
    _e.copy(_a).multiplyScalar(m.a * c).addScaledVector(_n, m.a * s); // shoulder to elbow
    _c.copy(_a).multiplyScalar(dd).sub(_e).normalize(); // elbow to hand
    _e.normalize();
    // each bone is turned from where it lay to where it goes, the plane of the arm with it, so whatever turn about its own length
    // it had (a grip's, a clip's) it keeps
    _d.set(0, -1, 0).applyQuaternion(m.Qu);
    _t.set(0, -1, 0).applyQuaternion(m.Qf);
    const n0 = _n0.crossVectors(_d, _t), n1 = _n1.crossVectors(_e, _c), flat = n0.lengthSq() < 1e-5 || n1.lengthSq() < 1e-5;
    n0.normalize();
    n1.normalize();
    turnTo(_q, _t, _c, flat ? null : n0, n1);
    m.Qf.premultiply(_q);
    turnTo(_q, _d, _e, flat ? null : n0, n1);
    m.Qu.premultiply(_q);
    a.upper.quaternion.copy(_qi).multiply(m.Qu);
    a.fore.quaternion.copy(_q.copy(m.Qu).invert()).multiply(m.Qf);
    // (the hand itself as it was turned)
    if (a.wrist) a.wrist.quaternion.premultiply(_q.copy(m.Qf).invert().multiply(m.G));
  }

  /** An upper arm further back than the shoulder lets it: all of the arm comes down about the shoulder, the hand with it. */
  _behind(r, m, i, out) {
    const J = JOINTS.behind, A = this.A, c = A.cur, armed = !i && (A.host?.kit?.blade?.tip ?? 0) > 0.3;
    let to = 0;
    if (!(m.pocket || c[P.twoHand] > 0.25 || (i && (Math.abs(c[P.offAt]) > 0.04 || A.offBlade)))) {
      _t.subVectors(m.E, m.S).applyQuaternion(this.Ci).normalize();
      const rho = Math.hypot(_t.y, _t.z), at = Math.atan2(-_t.z, -_t.y); // (rad from hanging, back and up)
      if (at > 0 && rho * Math.hypot(1, J.hang) > J.most) {
        const o = at - Math.atan(J.hang) - Math.asin(Math.min(1, J.most / (rho * Math.hypot(1, J.hang)))) + J.soft;
        if (o > 0) to = (o < 2 * J.soft ? (o * o) / (4 * J.soft) : o - J.soft) * (1 - smoothstep(J.over[0], J.over[1], at)) * smoothstep(0.02, JOINTS.body.stay, this._struck(i));
        if (armed) to = Math.min(to, J.sword);
      }
    }
    if (this.dt > 0) m.back += clamp(to - m.back, -J.rate * this.dt, J.rate * this.dt);
    if (!(m.back > 1e-4)) return;
    _q.setFromAxisAngle(RIGHT, -m.back).premultiply(this.Cq).multiply(this.Ci);
    for (const v of [m.E, m.W]) v.sub(m.S).applyQuaternion(_q).add(m.S);
    m.G.premultiply(_q);
    if (i || armed || !r.sword) return;
    // (a bare right hand hangs on the sword joint: it turns with its forearm, about the wrist)
    _q2.copy(this.Bq).invert();
    _q.premultiply(_q2).multiply(this.Bq);
    _c.copy(_w).sub(this.Bp).applyQuaternion(_q2); // (the wrist as it was, in his body's space)
    r.sword.position.sub(_c).applyQuaternion(_q).add(_c);
    r.sword.quaternion.premultiply(_q);
  }

  /** How near (s) the blow is that hand `i` strikes, before it or after. */
  _struck(i) {
    const F = this.A.footwork, B = F.beats, armed = (this.A.host?.kit?.blade?.tip ?? 0) > 0.3, n = F.next < 0 ? B.length : F.next;
    const with_ = (b) => {
      const p = b?.def.part;
      if (!b) return false;
      if (armed) return !i || /^(off|hand|palms)|L$/.test(p ?? '');
      return !p || (/^(fist|palm|elbow|arm|hand)/.test(p) && !(i ? /R$/ : /L$/).test(p));
    };
    return Math.min(with_(B[n]) ? F.tc : 9, with_(B[n - 1]) ? F.since : 9);
  }

  // ---- out of his own body
  /** How deep a point (root space) with `off` m of flesh round it is in his trunk, head or hat; the way out → `out`. */
  _deep(p, off, out) {
    const B = JOINTS.body, r = this.A.rig, c = _t.subVectors(p, this.Cp).applyQuaternion(this.Ci);
    let deep = 0;
    if (c.y > B.span[0] && c.y < B.span[1]) {
      const a = B.trunk[0] + off, b = B.trunk[1] + off, e = Math.hypot(c.x / a, c.z / b);
      if (e < 1) {
        deep = (1 - e) * b * smoothstep(0, 0.06, Math.min(c.y - B.span[0], B.span[1] - c.y));
        if (out) out.set(c.x / (a * a), 0, c.z / (b * b) || 1e-3).normalize().applyQuaternion(this.Cq);
      }
    }
    _t.subVectors(p, this.Hp).applyQuaternion(this.Hi);
    const s = r.head.scale.x, hy = _t.y - B.head[1] * s, R = B.head[0] * s + off, d = Math.hypot(_t.x, hy, _t.z);
    if (R - d > deep) {
      deep = R - d;
      if (out) out.set(_t.x, hy, _t.z).multiplyScalar(1 / Math.max(1e-3, d)).applyQuaternion(this.Hq);
    }
    const hat = B.hat[this.A.kitId];
    if (hat) {
      const a = hat[0] * s + off * 0.5, h = hat[1] * s + off * 0.5, y = _t.y - hat[2] * s, e = Math.hypot(_t.x / a, y / h, _t.z / a), by = (1 - e) * h;
      if (e < 1 && by > deep) {
        deep = by;
        // (out past the brim, not up through the crown)
        if (out) out.set(_t.x / a, (y / h) * 0.4, _t.z / a).normalize().applyQuaternion(this.Hq);
      }
    }
    return deep;
  }

  /** How far (m) point `p` has to go, and which way (→ `out`), to be `off` m off the thigh of leg `g`: out where it is nearest, more
   *  and more over the front of it (what a hand is laid on) the deeper it is. */
  _thigh(p, g, off, out) {
    const T = JOINTS.body.thigh;
    _t.subVectors(g.K, g.H);
    const l = _t.length() || 1, u = out.subVectors(p, g.H).dot(_t) / (l * l), in_ = smoothstep(T.from[0], T.from[1], u) * (1 - smoothstep(1, 1.12, u));
    if (!(in_ > 0)) return 0;
    out.addScaledVector(_t, -Math.min(1, u)); // (from its axis)
    const R = lerp(T.r[0], T.r[1], Math.min(1, u)) + off, d = out.length();
    if (d >= R) return 0;
    _t.set(0, 0, 1).applyQuaternion(g.Qt);
    _nt.copy(out);
    out.addScaledVector(_t, R - d);
    if (out.lengthSq() < 1e-6) out.copy(_t);
    out.normalize();
    const b = _nt.dot(out);
    return (Math.sqrt(b * b + R * R - d * d) - b) * in_;
  }

  /** Is this hand free to go another way round: it holds nothing, strikes nothing, rests nowhere. */
  _free(i) {
    const A = this.A, c = A.cur, F = A.footwork;
    if (this.arms[i].pocket) return 0;
    if (i ? c[P.twoHand] > 0.25 || Math.abs(c[P.offAt]) > 0.04 || A.offBlade : (A.host?.kit?.blade?.tip ?? 0) > 0.3) return 0; // (a fist's `blade` is a hand's length)
    return smoothstep(0.02, JOINTS.body.stay, Math.min(F.tc, F.since));
  }

  /** A free hand in his face, hat or ribs goes round them. */
  _past(m, i) {
    const B = JOINTS.body, k = this._free(i);
    _d.set(0, 0, 0);
    if (k > 0) {
      let most = 0;
      for (let n = 0; n < 3; n++) {
        // (the hand, a little past the wrist, and the forearm behind it)
        _c.lerpVectors(m.E, m.W, n === 0 ? 1.18 : n === 1 ? 0.95 : 0.7);
        const by = this._deep(_c, B.off[2], _e);
        if (by > most) {
          most = by;
          _d.copy(_e).multiplyScalar(by * k);
        }
      }
      const T = B.thigh;
      if (!T.not[this.A.kitId]) {
        // (a hand laid on his thigh sank right through it as he knelt down on)
        for (const g of this.legs) {
          let far = 0;
          for (let n = 0; n < 3; n++) {
            _c.lerpVectors(m.E, m.W, n === 0 ? 1.18 : n === 1 ? 0.95 : 0.7).add(_d);
            const by = this._thigh(_c, g, T.off[n === 0 ? 0 : 1], _e);
            if (by > far) {
              far = by;
              _b.copy(_e).multiplyScalar(by * k);
            }
          }
          if (far > 0) _d.add(_b);
        }
      }
      // (and no nearer his own shoulder than a forearm folds)
      _c.copy(m.W).add(_d).sub(m.S);
      const l = _c.length(), near = B.near * (m.a + m.b);
      if (l < near) _d.addScaledVector(_c, (k * (near - l)) / Math.max(1e-3, l));
    }
    if (this.dt > 0) {
      _d.sub(m.out);
      const l = _d.length(), most = B.push * this.dt;
      m.out.addScaledVector(_d, l > most ? most / l : 1);
    }
    m.W.add(m.out);
  }

  /** How far (rad) the upper arm would be turned past what its shoulder lets it (less than nothing: within it), the elbow `th` round the line from
   *  shoulder to hand from where it is (`_turn` lays the arm out for it, as his chest stands, +x out to its own side). */
  _beyond(th) {
    const T = this.t, c = Math.cos(th) * T.s, s = Math.sin(th) * T.s, { l, n, b, a, d } = T;
    const ux = (l[0] * T.c + n[0] * c + b[0] * s) / a, uy = (l[1] * T.c + n[1] * c + b[1] * s) / a, uz = (l[2] * T.c + n[2] * c + b[2] * s) / a;
    let gx = l[0] * d - ux * a, gy = l[1] * d - uy * a, gz = l[2] * d - uz * a;
    // the way the forearm folds in the middle of it: ahead for an arm that hangs, ahead and up for one held out to the side, in and up for one that
    // reaches ahead, in and back over his head, down for one drawn back
    let vx = -0.4 - 0.3 * uy - 0.54 * Math.max(0, uz) + 0.4 * ux, vy = 0.34 + 1.5 * Math.min(0, uz) * clamp(1 - ux / 0.7, 0, 1), vz = 0.15 - 0.85 * uy + 0.79 * ux;
    const g = gx * ux + gy * uy + gz * uz, v = vx * ux + vy * uy + vz * uz;
    gx -= g * ux; gy -= g * uy; gz -= g * uz;
    vx -= v * ux; vy -= v * uy; vz -= v * uz;
    return Math.atan2(Math.hypot(vy * gz - vz * gy, vz * gx - vx * gz, vx * gy - vy * gx), vx * gx + vy * gy + vz * gz) - JOINTS.turn.half;
  }

  _laid(to, v, out) {
    _d.copy(v).applyQuaternion(this.Ci);
    to[0] = _d.x * out;
    to[1] = _d.y;
    to[2] = _d.z;
  }

  /** The arm laid out as his chest stands, for `_beyond`: the line `l` from shoulder to hand (`dd` long), the elbow's side `n` of it. */
  _lay(m, i, l, n, dd) {
    const T = this.t, out = i ? 1 : -1, c = clamp((m.a * m.a + dd * dd - m.b * m.b) / (2 * m.a * dd), -1, 1);
    _b.crossVectors(l, n);
    this._laid(T.l, l, out);
    this._laid(T.n, n, out);
    this._laid(T.b, _b, out);
    T.a = m.a;
    T.d = dd;
    T.c = m.a * c;
    T.s = m.a * Math.sqrt(1 - c * c);
    return T;
  }

  /** A forearm folded the way no shoulder turns it: the elbow goes round the line `l` from shoulder to hand, the shorter way, till it folds as one does. */
  _turn(m, i, l, n, dd) {
    const J = JOINTS.turn, T = this.t;
    let th = 0;
    // (as much of it as the elbow is bent: a straight arm folds no way at all)
    const k = m.pocket || this._elbow(i) ? 0 : smoothstep(J.bend[0], J.bend[1], Math.PI - Math.acos(clamp((m.a * m.a + m.b * m.b - dd * dd) / (2 * m.a * m.b), -1, 1)));
    T.on = k;
    if (k > 0) {
      this._lay(m, i, l, n, dd);
      const now = this._beyond(0);
      if (now > 0) {
        // (each place round the circle by what is wrong with it: one its shoulder does not turn it to, the way there, a wing, his ribs)
        let least = J.past * now;
        for (const sg of [1, -1]) {
          const kept = Math.abs(m.turn) > 0.05 && Math.sign(m.turn) === sg ? J.kept : 0;
          let was = now;
          for (let j = 1; j * J.step <= J.most; j++) {
            const o = this._beyond(sg * j * J.step), at = sg * J.step * (o > 0 || was <= 0 ? j : j - 1 + was / (was - o)); // (where it comes within it, to the point)
            const cost = J.past * Math.max(0, o) + Math.abs(at) + this._amiss(m, l, n, at, T) - (o > 0 ? 0 : kept);
            if (cost < least) {
              least = cost;
              th = at;
            }
            if (o <= 0) break;
            was = o;
          }
        }
        th *= k;
      }
    }
    _t.copy(l).multiplyScalar(dd).applyQuaternion(this.Ci);
    _w.copy(n).applyQuaternion(this.Ci);
    // (from one end of what his shoulder lets to the other it goes over the middle of it, not on over where no arm goes)
    if (m.turn * th < 0 && Math.abs(m.turn - th) > J.over) m.turn += 2 * Math.PI * Math.sign(th);
    else if (th === 0) m.turn = wrap(m.turn);
    if (this.dt > 0) {
      const most = J.rate * this.dt + J.with * _t.distanceTo(m.hand) + _w.angleTo(m.side); // (a quick hand has a quick elbow, and it is as quick as the pose's)
      m.turn += clamp((th - m.turn) * (1 - Math.exp(-this.dt / J.ease)), -most, most);
    }
    m.hand.copy(_t);
    m.side.copy(_w);
    if (!(Math.abs(m.turn) > 1e-4)) return;
    _b.crossVectors(l, n);
    n.multiplyScalar(Math.cos(m.turn)).addScaledVector(_b, Math.sin(m.turn));
  }

  /** Is it this elbow that strikes, or has just struck? It is where the blow is, then. */
  _elbow(i) {
    const F = this.A.footwork, B = F.beats, n = F.next < 0 ? B.length : F.next, T = JOINTS.turn.blow;
    const is = (b) => /^elbow/.test(b?.def.part ?? '') && !(i ? /R$/ : /L$/).test(b.def.part);
    return (is(B[n]) && F.tc < T[0]) || (is(B[n - 1]) && F.since < T[1]);
  }

  /** What stands against an elbow `th` round from where it is: that it would be up like a wing over a hand that hangs, or in his own ribs. */
  _amiss(m, l, n, th, T) {
    const J = JOINTS.elbow, B = JOINTS.body, c = Math.cos(th), s = Math.sin(th), most = lerp(1, J.wing, smoothstep(J.hang[0], J.hang[1], (-T.l[1] * T.d) / (m.a + m.b)));
    _b.crossVectors(l, n);
    _e.copy(m.S).addScaledVector(l, T.c).addScaledVector(n, T.s * c).addScaledVector(_b, T.s * s);
    const deep = this._deep(_e, B.off[0], null);
    _c.lerpVectors(_e, m.W, 0.5);
    return JOINTS.turn.wing * Math.max(0, T.n[1] * c + T.b[1] * s - most) + JOINTS.turn.deep * (deep + this._deep(_c, B.off[1], null));
  }

  /** The elbow goes round the line `l` from shoulder to hand to where neither it nor the forearm is in him: `n` its side of it. */
  _round(m, l, n, dd) {
    const B = JOINTS.body, R = JOINTS.turn.ribs * this.t.on, c = clamp((m.a * m.a + dd * dd - m.b * m.b) / (2 * m.a * dd), -1, 1), s = Math.sqrt(1 - c * c);
    let th = 0;
    if (!m.pocket) {
      _b.crossVectors(l, n);
      const past = (a) => (R > 0 ? R * Math.max(0, this._beyond(m.turn + a)) : 0);
      const deep = (a) => {
        _e.copy(m.S).addScaledVector(l, m.a * c).addScaledVector(n, m.a * s * Math.cos(a)).addScaledVector(_b, m.a * s * Math.sin(a));
        const at = this._deep(_e, B.off[0], null);
        _c.lerpVectors(_e, m.W, 0.5);
        return at + this._deep(_c, B.off[1], null);
      };
      const now = deep(0);
      if (now > 0.012) {
        let best = now + past(0);
        for (let k = 1; k <= 8; k++) for (const sg of m.clear < 0 ? [-1, 1] : [1, -1]) {
          const a = sg * k * 0.2, d = deep(a) + past(a) + 0.004 * k;
          if (d < best - 0.004) {
            best = d;
            th = a;
          }
        }
      }
    }
    if (this.dt > 0) m.clear += clamp((th - m.clear) * (1 - Math.exp(-this.dt / 0.03)), -B.turn * this.dt, B.turn * this.dt);
    if (Math.abs(m.clear) > 1e-4) {
      _b.crossVectors(l, n);
      n.multiplyScalar(Math.cos(m.clear)).addScaledVector(_b, Math.sin(m.clear));
    }
  }

  /** An elbow over a hand that hangs comes down: `n`, its side of the line `l` from shoulder to hand, turned about that line the
   *  short way, or the one a shoulder turns, until it stands no more than `wing` up (as his chest stands). */
  _wing(m, i, l, n, L, dd) {
    const J = JOINTS.elbow, up = _b.copy(UP).applyQuaternion(this.Cq), drop = -_t.subVectors(m.W, m.S).dot(up) / L, k = smoothstep(J.hang[0], J.hang[1], drop);
    const most = lerp(1, J.wing, k), y = n.dot(up);
    _t.crossVectors(l, n);
    const z = _t.dot(up), R = Math.hypot(y, z);
    let th = 0;
    if (k > 0 && y > most && R > most) {
      const at = Math.atan2(z, y), half = Math.acos(clamp(most / R, -1, 1)), t1 = wrap(at + half), t2 = wrap(at - half);
      // (the way it went last time, unless the other is far the shorter)
      this._lay(m, i, l, n, dd);
      const past = JOINTS.turn.past * (Math.max(0, this._beyond(t1)) - Math.max(0, this._beyond(t2)));
      th = Math.abs(t1) - Math.abs(t2) - 0.5 * Math.sign(m.wing) * Math.sign(t1) + past < 0 ? t1 : t2;
    }
    if (this.dt > 0) m.wing += clamp(th - m.wing, -JOINTS.ease.wing * this.dt, JOINTS.ease.wing * this.dt);
    if (Math.abs(m.wing) > 1e-4) n.multiplyScalar(Math.cos(m.wing)).addScaledVector(_t, Math.sin(m.wing));
  }
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
