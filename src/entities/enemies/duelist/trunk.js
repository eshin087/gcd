import * as THREE from 'three';
import { P, N } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, layInto, smoothstep, wrapAngle, nearestTurn } from '../../../core/math.js';
import { BODY } from './bossBodyTuning.js';
import { rollSole } from './soles.js';
import { upAt } from './footwork.js';

// HIPS BEFORE CHEST BEFORE ARMS (`?anatomy=trunk`; ADR-boss-anatomy): how the body a duelist is drawn with (drawnBody.js) reads
// his clips. A clip keys every joint on the same moments, so he moved as one block. Here each part of him reads the same clip
// on a clock of its own and the pose is put together out of them, in his root's space: the pelvis where the hips' moment has
// it, the ribs on top of it as the chest's moment has them, the hand that strikes (and its blade) on its own path at its own
// time whatever the body under it does, the free hand after it, the head where the clip looks. The feet, and everything the
// foot planner reads, keep the clip's own moment; on his way home they go with his hips.
//
//   blows    between two contacts the hips are ahead of the arm and the chest between them; `shut` s before a contact, and in
//            it, every part is where the clip has it: a blow lands at its own time and place
//   home     after the last one each part goes home on its own: the hips and the feet under them, the trunk, the hand, the free
//            hand, and his eyes are on the hero
//   spins    a turn right round is not a turntable: the hips go first and stop first, the head stays on the hero till it cannot
//            and is back on him before the rest of him, an arm that does not strike is drawn in while he is fast
//   holds    a pose the clip holds still lives: it goes on a little the way it came, he breathes, his weight sways, and under a
//            long strain his hands shake. Gone before a blow lands
//   round    the fight turns his root (8 to 24 rad/s, both ways of him at once): what is drawn comes after it, on foot and in a
//            move alike: his eyes are on the hero first, the chest and the arms on it follow, the hips come last over feet that
//            step round and turn on their balls. On line before a blow lands
//   leaps    a leap is not a lift: he goes down over his feet first, his legs throw him up and are straight as the toes leave
//            (the rear foot last), he folds in the air, opens for the floor, and it gives as he lands. The way up slows and the
//            way down does not. A blow in the air or as he lands is struck where the clip strikes it
//
// A pure function of the clip and its time, but for what looks at the hero (`eye`) and what comes after his root (`round`): a
// pose looked at and not lived (dt 0) moves nothing. Model metres, radians, seconds; a yaw + turns to his left, a pitch + leans
// him forward.

export const TRUNK = {
  // into a blow, against the striking hand's clock (s): the hips and the chest are ahead, the free hand behind. They are that much
  // ahead from `open` s after the last follow-through; they begin the strike itself that much before the hand does, slowly, and
  // `shut` s before the contact all of them are at one moment (the free hand at `last`). Where the blow meets him is found again on
  // the way in: what a part's moment differs by then it gives up over `over` s
  lead: { hip: 0.075, chest: 0.038, free: 0.045, open: 0.05, shut: 0.055, last: 0.03, late: 0.2, over: 0.05 },
  // the way home: each part's own is read off the clip, `least` m of it at the least, from where it leaves the end pose (or, of one
  // that is less than `back` of as far out as it was when the follow-through is over, from where it turned back, if it has come
  // straight from there). It is there `there` s after the last of them is in the clip (the hips, the chest, the hand that struck,
  // the free one; all of that where there are `room` s for it, `near` of it at the least), takes what the clip takes or `long` s,
  // never `fast` times as fast, and `even` of the way from the clip's own times to `ease`: a quarter, a half, three quarters of it
  // behind him. He gives the end pose up `rest` s before the clip does, up to `soon` s more where there is little time: his clock
  // runs ahead over what stands still in it (less than `stop` of the way), and over the follow-through, no faster there than
  // `quick` [0] times as fast as the clip ever has him, [1] times the clip's own time. A blow that goes on for more than `goes` s
  // is not over until it is: his own moments up to `still` s before its end. Out of a deep knee his legs push him up at `climb` m/s, all
  // of the way taken together, and no faster: what that takes longer, the parts after his hips are later by, too. Down out of a leap he
  // stays in his legs for `sit` s where the clip has him do so
  home: {
    there: [-0.2, -0.095, -0.025, 0.08], room: 0.42, near: 0.75, long: 0.26, fast: 1.6, ease: [0.33, 0.5, 0.67], even: 0.7,
    rest: [0.1, 0.05, 0, -0.03], soon: 0.12, stop: 0.1, quick: [1.15, 2], back: 0.7, least: 0.05, goes: 0.5, still: 0.2, climb: 1.1, deep: 0.14, sit: 0.11,
  },
  // how far a part may be from where the clip has it now (rad: the hips, the chest; m: their place), how far the ribs lean to stay
  // behind hips that go on under them (rad), and how much of its way a hand on its way home keeps to itself while the chest leaves it
  most: { hip: 0.5, chest: 0.36, way: 0.14, lean: 0.24, drag: 0.7 },
  // the head: rad off the chest at the most, s it takes to find the hero, and from where to where round his back he gives him up
  // (rad); in a turn right round it is on its way to the other side from `whip` rad on, and stays on him that long after it (s)
  eye: { most: 1.15, s: 0.09, on: 0.14, back: [1.9, 2.6], whip: 1.75, after: [0.12, 0.35] },
  // a turn right round: from `slow` rad/s on, `least` rad of it at the least. The hips are `by` rad ahead of the chest half way into
  // it and as much behind it half way out of it, or as far as the clip has them within `band` of that, never more than `over`;
  // `hips`: their share of the difference. An arm that does not strike comes in by `arm` of its reach between `fast` rad/s, no
  // nearer than `near` m
  spin: { slow: 5, least: 2.4, by: 0.3, band: 0.07, over: 0.42, hips: 0.6, fast: [9, 18], arm: 0.36, near: 0.27, most: 1 },
  // a pose held: nothing of him faster than `slow` m/s for `least` s (two of them less than `gap` s apart are one). It creeps on by
  // `way` of what the `back` s before it brought, over `ease` s, at the most: his hips (m), a joint (rad), a hand (m), the blade (rad);
  // he breathes (`in`: the share of it he breathes in; `spent`: off his balance) and sways (s, rad, m); in a strain (a blow is
  // coming, a beam burns) his hands shake from `from` s of it on, all of it at `full` (m, the blade rad, Hz). Out over `out` s when
  // he goes on. `kits`: who stands stiller, and by how much
  hold: {
    slow: 0.1, least: 0.15, gap: 0.1, way: 0.07, back: 0.25, ease: 0.4, most: [0.022, 0.055, 0.026, 0.07],
    breath: { s: 2.6, pitch: 0.044, rise: 0.012, in: 0.5 }, spent: { s: 1.35, pitch: 0.11, rise: 0.034, in: 0.38 }, sway: { s: 3.7, by: 0.012, roll: 0.014 },
    shake: { from: 0.45, full: 1.1, hand: 0.0022, blade: 0.006, hz: [9.1, 7.3] },
    out: 0.14, kits: { untouched: 0.55, sheathed: 0.45 },
  },
  // turning round: each part comes after his root, critically damped (the arms a little less), at so many times the kit's own
  // pace (bossBodyTuning.js turn.w, rad/s; `go` more of it as he walks: on the hero's gait, on his own, walk.js), no further
  // behind it than `most` rad (the hips, the chest, the arms), the hips no further off the chest than `twist`. His eyes go ahead
  // of it to the hero (`eye` rad/s), his head no further off his chest than `neck`. A foot steps to where his hips will have it
  // in `step` s, and one that stands turns on its ball past `pivot` rad (out, in), its heel up by `heel`. He sinks `low` m into a
  // fast one and leans `lean` of how far his chest is behind. On line by so long before a contact (s): `by` (the hips, the rest).
  // Carried further than `jump` m at once he is simply there. Down in a deep stop on both feet (`A.stands`) he stays as he is while
  // his root turns, up to `stands` rad behind it, and comes round out of it
  round: { hip: 0.85, chest: 1.3, arm: 1.05, loose: 0.7, go: [1.2, 0.3], most: [1.3, 0.8, 0.95], stands: 2.3, twist: 0.85, eye: 26, neck: 1.2, step: 0.14, pivot: [0.95, 0.4], heel: 0.24, low: 0.035, lean: 0.06, by: [0.22, 0.16], jump: 0.8 },
  // a leap (brain.js `leap`, `lift`: when his root leaves the floor, how high, when it is down): from a small one to a high one
  // (`high` m) his hips go down to `low` m over the floor, on their way for `down` s and there `at` s before he is off, and `out`
  // s later his legs have thrown them up to `tall` m (neither more than `most` m off the clip's own); he leans `lean` rad into
  // it, over his chest. What he does not strike with: the foot that pushes is held to its spot till `rear` s after he is off
  // (from, to), the other till `lead`, on a leg no longer than `long` of itself, its heel up to `heel` rad; folded to `fold` of
  // its length half way (the one that pushed, the other), toes down by `toes`; down for the floor from `open` to `down1` s before
  // it is there. He gives by `give` m, all of it `soft` s after he is down, back up within `back`. The way up is thrown by `push`
  // of its time (s at the least), the way down ends `fall` times as fast as it goes on the whole, no further from the fight's own
  // height than `off` m, and none of it, nor of the floor's give, `near` s from a blow (from, to). Over his head: he leaves the
  // floor upright, `turn` of the whole turn behind the clip at the most, and has caught up by `by` of the way. A foot his clip has
  // taken along in a run before the leap: the spot it stood on is let go as he gets `gone` m from it (from, to). Whatever has him
  // let go of a spot, it takes `lets` s, longer for a leg his clip has far ahead by then (`after` m/s it comes after it). A foot his
  // clip has `stays` m or more over the floor as he lands stays up (from, to)
  leap: {
    high: [0.25, 1.4], low: [0.6, 0.5], tall: [0.9, 0.95], most: 0.26, down: 0.26, at: 0.07, room: [0.04, 0.22], out: 0.11, lean: 0.16,
    rear: [0.05, 0.2], lead: [-0.02, 0.1], drive: [0.03, 0.12], long: 0.97, heel: 0.95, fold: [0.8, 0.66], toes: 0.42, open: 0.17, down1: 0.05, under: 0.085, short: 0.5, stood: 0.05,
    give: [0.05, 0.11], soft: 0.075, back: 0.5, push: [0.22, 0.05], fall: 1.6, off: 0.24, near: [0.03, 0.12], turn: 0.094, by: 0.75,
    gone: [0.65, 0.95], lets: 0.09, after: 5, stays: [0.08, 0.16],
  },
  // the hero nearer than the limb is long (drawnClock.js `near`): what of the way back his hips take under his shoulders; the rest his ribs lean
  near: 0.35,
};
/** How far a radian, or a metre, of each of the pose's channels moves something of him (m): the trunk, the hands, the blade. */
const MOVES = [1, 1, 1, 0.5, 0.35, 0.5, 0.2, 0.2, 0.4, 0.3, 0.4, 0.1, 0.1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0.4, 0.4, 0.4];

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0), ARM = DIM.upperArm + DIM.foreArm;
const HIP = DIM.pivot + DIM.pelvis[1] + DIM.hip[1]; // m: his hip joints over the floor, upright
const NECK = DIM.shoulder[1], LEVER = DIM.chest[1] + NECK; // m: the shoulders over the chest's joint, over the one the ribs turn on
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _t = Q(), _t2 = Q(), _hip = Q(), _rib = Q(), _bi = Q(), _head = Q();
const _to = { x: 0, y: 0, z: 0, yaw: 0 };
const _v = V(), _w = V(), _s = V(), _P = V(), _C = V(), _R = V(), _L = V(), _pR = V(), _pL = V(), _sR = V(), _sL = V();
/** `x` held to about `m`: as it is while it is small. */
const soft = (x, m) => m * Math.tanh(x / m);
/** How much of a way `d` is kept so that it comes to no more than about `m`. */
const kept = (d, m) => (d > 1e-5 ? soft(d, m) / d : 1);
/** `x` as it is to `.6 m`, less and less of it to `m`. */
const upTo = (x, m) => Math.sign(x) * (Math.abs(x) > 0.6 * m ? 0.6 * m + soft(Math.abs(x) - 0.6 * m, 0.4 * m) : Math.abs(x));
/** Something on a spring to `to`: `w` rad/s, critically damped, exact for any `dt`; `z` < 1: looser. */
const lag = () => ({ x: 0, v: 0 });
function ease(S, to, w, dt, z = 1) {
  const x = S.x - to;
  if (z < 1) {
    const d = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(d * dt), s = Math.sin(d * dt) / d, b = S.v + z * w * x;
    S.x = to + e * (x * c + b * s);
    S.v = e * (S.v * c - (z * w * S.v + w * w * x) * s);
  } else {
    const n = S.v + w * x, e = Math.exp(-w * dt);
    S.x = to + (x + n * dt) * e;
    S.v = (S.v - w * n * dt) * e;
  }
}

// ---------------------------------------------------------------- a row's joints, his root's space
/** The body's axes, the pelvis (turn, joint), the ribs (turn, the chest's joint). */
const frame = () => ({ b: Q(), p: Q(), P: V(), s: Q(), C: V() });
function frames(p, F, rig) {
  F.b.setFromEuler(_e.set(p[P.pitch], p[P.yaw], p[P.roll], 'YXZ'));
  F.P.copy(rig.pelvis.position).applyQuaternion(F.b);
  F.P.x += p[P.bodyX];
  F.P.y += DIM.pivot + p[P.bodyY];
  F.P.z += p[P.bodyZ];
  F.p.copy(F.b).multiply(_t.setFromEuler(_e.set(p[P.pelvX], p[P.pelvY], p[P.pelvZ], 'YXZ')));
  F.s.copy(F.p).multiply(_t.setFromEuler(_e.set(p[P.spX], p[P.spY], p[P.spZ], 'YXZ')));
  chestOn(F.C, F.P, F.p, F.s, rig);
}
/** The chest's joint, on a pelvis at `at` turned `p`, the ribs turned `s`. */
const chestOn = (out, at, p, s, rig) => out.copy(rig.spine.position).applyQuaternion(p).add(at).add(_s.copy(rig.chest.position).applyQuaternion(s));
function copy(F, G) {
  F.b.copy(G.b);
  F.p.copy(G.p);
  F.P.copy(G.P);
  F.s.copy(G.s);
  F.C.copy(G.C);
}
/** The shoulder hand `i` (0 right, 1 left) is keyed from, with the ribs turned `s` on the chest's joint `C`. */
const shoulder = (out, i, C, s, rig) => out.copy((i ? rig.arms.L : rig.arms.R).anchor ?? (i ? rig.arms.L : rig.arms.R).upper.position).applyQuaternion(s).add(C);
const HAND = [P.rH, P.lH], POLE = [P.rP, P.lP];
/** Where row `p` has hand `i`. */
function hand(out, i, p, F, rig) {
  const o = HAND[i];
  return out.set(p[o], p[o + 1], p[o + 2]).applyQuaternion(F.b).add(shoulder(_s, i, F.C, F.s, rig));
}
/** Which way a joint faces, round the vertical. */
const heading = (q) => Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
/** … the same for one folded over, whose front looks into the floor and then behind him: what of its turn is about the vertical. (Bai
 *  Wuji came up off his palms and half a turn was read into it: his back stood up by 32 degrees in one frame.) */
const facing = (q) => (1 - 2 * (q.x * q.x + q.z * q.z) > 0.35 ? heading(q) : 2 * Math.atan2(q.y, q.w));

/** How far apart two rows have anything of him (m). */
function moved(p, q) {
  let v = 0;
  for (let k = 0; k < MOVES.length; k++) v = Math.max(v, MOVES[k] * Math.abs(p[k] - q[k]));
  return v;
}

/** 0 at a contact (`C`: their moments) between `a` and `b`, 1 away from it: what a leap does to him is not on him there. */
function clear(C, t, a, b) {
  const G = TRUNK.leap.near;
  let z = 1;
  for (const x of C) if (x > a && x < b) z = Math.min(z, smoothstep(G[0], G[1], Math.abs(t - x)));
  return z;
}

const Q0 = Q(), TAU = Math.PI * 2, _roll = { on: 0, up: 0 };
/** The turn from `a` to `b`, as an axis as long as its angle. */
function turnTo(out, a, b) {
  _t2.copy(b).multiply(_t.copy(a).invert());
  if (_t2.w < 0) _t2.set(-_t2.x, -_t2.y, -_t2.z, -_t2.w);
  const l = Math.hypot(_t2.x, _t2.y, _t2.z);
  return l > 1e-6 ? out.set(_t2.x, _t2.y, _t2.z).multiplyScalar((2 * Math.atan2(l, _t2.w)) / l) : out.set(0, 0, 0);
}
/** … and `k` of it, as a turn. */
function turnBy(v, k) {
  const l = v.length();
  return l > 1e-6 ? _t.setFromAxisAngle(_s.copy(v).multiplyScalar(1 / l), l * k) : _t.identity();
}

const CLIMB = [1, 2, 3, 4, 5].map((j) => 0.5 - Math.sin(Math.asin(1 - j / 3) / 3)); // when a sixth of a climb, two … are behind him (3x² - 2x³, the other way round)
const AT = [0, 4, 8, 11]; // where in a sample of the way home each part is
const STEP = 1 / 60, CAP = 960, AHEAD = 0.9; // s between two samples of a clip read ahead, how many at the most, how far ahead (s)

export class Trunk {
  /** `A`: the drawn animator; its `host` (the duelist as the drawn body sees him) is there from drawnBody.js on. */
  constructor(A) {
    this.A = A;
    this.clip = null; // the clip he is in
    this.as = null; // … and what the pose function is handed for it: every reading of it is this one's
    this.kit = { evalClip: (p, c, t, a) => this._pose(p, t, a) };
    this.act = null;
    this.R = { time: 0, recoil: 0, t: 0, off: { az: 0, el: 0 }, player: null }; // who the clip is read for at any other moment
    // … at the hips' moment, the chest's, the right hand's (the body's axes and the blade with it), the left one's
    this.rows = [0, 1, 2, 3].map(() => new Float32Array(N));
    this.fr = [0, 1, 2, 3].map(frame);
    this.f0 = frame();
    this.at = new Float64Array(4); // those four moments now
    this.off = new Float64Array(4); // … how far each was from the clip's own, last frame
    this.late = new Float64Array(4); // … and what of that is left from a way that was laid anew (_clocks)
    this.dt = 0;
    this.hits = []; // the contacts of the move on the clip's own clock (as they are shown: drawnClock.js), as it is keyed, and their beats
    this.keyed = [];
    this.beats = [];
    this.map = [0, 1, 2, 3].map(() => ({ n: 0, go: 0, by: 0, x: new Float64Array(12), y: new Float64Array(12), m: new Float64Array(12) })); // the way home: each part's own clock, when it sets off and when it is there
    this.way = -1; // which of the ways the clocks are for: into blow i, or (their number) home
    this.lag = 0; // how far the move's clock is ahead of its clip's (s)
    this.cut = false; // … did a blow end it before its time
    this.steps = false; // … do his feet go home with his hips, and how much of that they do now
    this.stepK = 0;
    this.tread = NaN; // … the drawn clock's own moment for them, while the planner is given another (footed)
    this.free = 3; // which of the four is the hand that does not strike the blow to come (0: neither)
    this.S = new Float64Array(0); // … read ahead: where each part is, a row a sample
    this.E = [0, 1, 2, 3].map(() => new Float64Array(97)); // … and how far each gets from home from there on
    // the clip read ahead, a sample every STEP s: which way his hips and his chest face (unwound), and the turns right round in it
    // (from sample a to b, which way, how much of one)
    this.T = { n: 0, h: new Float32Array(CAP), c: new Float32Array(CAP), m: 0, spins: Array.from({ length: 16 }, () => ({ a: 0, b: 0, s: 0, k: 0 })), s: 0, a: 0, up: 1, in: null };
    // … and the poses held in it (s, from a to b); the one he is in: which, how much of it he has gone on (q) and is in it at all (k),
    // since when (s), how strained; and what `way` of his way into it is: the hips, their turn, the chest's, the hands', the blade's
    this.still = { n: 0, on: false, a: -1, row: new Float32Array(N), all: Array.from({ length: 24 }, () => ({ a: 0, b: 0 })) };
    this.held = { j: -1, k: 0, q: 0, s: 0, hard: 0, P: V(), hip: V(), rib: V(), hand: [V(), V()], sw: V() };
    this.kitK = 1;
    this.row = new Float32Array(N);
    this.was = new Float32Array(N);
    this.fT = frame();
    this.fH = frame(); // (what he carries: `turned`)
    // the turn right round he is in: how much of one, how far through, which way, how much its twist is the clip's own no longer (g: in
    // bounds, w: made here), how fast, and how much his eyes stay on the hero for it
    this.turn = { k: 0, u: 0, s: 0, g: 0, w: 0, fast: 0, eye: 0 };
    this.eye = { yaw: 0, ok: false, k: 0 };
    this.more = [0, 0]; // what the body layer turned his hips and his chest over the last pose (bossBody.js)
    // coming round after his root: how far each part is behind it (rad, + ahead) and how fast it turns; what of it is drawn (h, c, k:
    // the hips, the chest, the head); how much he turns (0..1); the pose without it, and is it in the animator's (`cur`)
    this.round = { parts: null, ok: false, yaw: 0, x: 0, z: 0, hip: lag(), chest: lag(), arm: lag(), eye: lag(), h: 0, c: 0, k: 0, f: 0, on: 0, foot: 1, go: 0, way: 0, rate: 0, heel: [0, 0], put: false, was: new Float32Array(N) };
    this.round.parts = [this.round.hip, this.round.chest, this.round.arm, this.round.eye];
    // the leaps of his move: off the floor at a, highest at top, down at b (s, the move's clock), `up` m, from a floor `from` m
    // high to one `to` m high, the blow it is of; is its arc made here; which foot pushes (-1: not settled); over his head: which
    // way round (a channel, -1: not), how far; how high his hips are as he lands. And where his feet stood last (world), how much
    // each is kept there; how much of a foot's height is the arc's (`rose`), and the turn over his head that is put on them, back (`back`)
    this.fly = {
      n: 0, act: null, key: 0, heel: [0, 0], under: [0, 0], held: [0, 0], over: [1, 1], rose: [0, 0], back: { on: false, q: Q(), at: V() }, on: false, spot: [0, 1].map(() => ({ ok: false, t: 0, x: 0, z: 0, yaw: 0, free: 0, by: NaN, w: 0, gap: V() })),
      all: Array.from({ length: 8 }, () => ({ a: 0, top: 0, b: 0, up: 0, from: 0, to: 0, i: 0, arc: false, push: -1, about: -1, turn: 0, by: 1, h: 0 })),
      kicks: [], hits: [], // (which foot each blow of it is struck with: 0, 1, 2 both, -1 neither; when each lands)
    };
  }

  /** The clip the pose is made from now: its stand-in (a kit's own layers on top of it stay theirs). */
  on(clip) {
    if (clip !== this.clip) this._open(clip);
    return this.as;
  }

  /** Is the move's last blow behind him? */
  get homed() {
    return this.hits.length > 0 && this.way === this.hits.length;
  }

  /** A clip begins: the contacts of its move, if it is a move's. */
  _open(clip) {
    this.clip = clip;
    this.as = Object.create(clip, { kit: { value: this.kit } });
    this.hits.length = this.keyed.length = this.beats.length = 0;
    this.way = -1;
    this.off.fill(0);
    this.late.fill(0);
    this.cut = this.steps = false;
    this.stepK = 0;
    for (const m of this.map) m.n = m.by = 0;
    this.T.n = this.T.m = this.T.s = 0;
    this.still.n = 0;
    this.still.on = false;
    this.still.a = this.held.j = -1;
    this.kitK = TRUNK.hold.kits[this.A.kitId] ?? 1;
    this.name = '';
    const h = this.A.host, b = h?.brain, act = h?.mode === 'act' ? b?.act : null;
    this.act = act && !act.def?.transition && (act.clip === clip || b.clip === clip) ? act : null;
    if (!this.act) {
      for (const k in h?.kit?.CLIP) if (h.kit.CLIP[k] === clip || h.kit.CLIP[k]?.drawn === clip) this.name = k;
      return;
    }
    const lag = (this.lag = fin(act.t) - fin(b.clipT));
    for (const x of act.beats) {
      if (x.feint) continue;
      this.hits.push(x.impact - lag);
      this.keyed.push(x.impact - lag);
      this.beats.push(x);
    }
  }

  /** Does the left hand strike blow `i` (and the right one not)? -1: neither does, a kick. */
  _left(i) {
    const x = this.beats[i], g = this.A.host?.bossBody?.sig?.[this.act.beats.indexOf(x)], part = typeof x.def.part === 'string' ? x.def.part : '';
    if (g?.read) return g.kick ? -1 : g.left && !g.right ? 1 : 0;
    return /foot|feet|knee|shin|calf/i.test(part) ? -1 : /L$|^off$/.test(part) ? 1 : 0;
  }

  // ---------------------------------------------------------------- whose moment is when
  /** He is shown held at `tc`, where his blow met what it struck (combat/contact.js), a little after its own time: THAT is the
   *  contact, and nothing of him goes on before it. */
  _met(tc) {
    const c = this.hits;
    for (let i = c.length - 1; i >= 0; i--) {
      if (!(tc > c[i])) continue;
      if (tc - c[i] < 0.16 && tc > c[i] + 1e-4 && !(tc > (c[i + 1] ?? 1e9) - 0.05)) {
        c[i] = tc;
        this.way = -1;
      }
      return;
    }
  }

  /** The four moments at clip time `t` → at. False: all of them the clip's own. */
  _clocks(t) {
    const c = this.hits, o = this.at, dur = this.clip.dur, pin = this.act ? this.A.host.brain.pin : null;
    o[0] = o[1] = o[2] = o[3] = t;
    if (!c.length) return false;
    const clock = this.act ? this.A.host.drawnClock : null;
    if (clock) {
      // (his clip runs on a clock of its own: where each blow meets, or met, what it strikes)
      for (let i = 0; i < c.length; i++) {
        const x = clock.meets(this.beats[i], this.keyed[i]);
        if (Math.abs(x - c[i]) > 1e-4) (c[i] = x), (this.way = -1);
      }
    } else if (pin?.pin) this._met(pin.tc);
    let i = 0, any = false;
    while (i < c.length && t >= c[i]) i++;
    if (this.act?.stopped && !this.cut) (this.cut = true), (this.way = -1);
    const anew = i !== this.way, over = Math.exp(-this.dt / TRUNK.lead.over), left = i < c.length ? c[i] - t : 9;
    if (anew) {
      this.way = i;
      if (i < c.length) this._wayIn(i);
      else this._wayHome();
    }
    for (let k = 0; k < 4; k++) {
      const x = this.map[k].n ? along(this.map[k], t) - t : 0;
      // (a way laid anew under him: no part of him is put on it, it gets there; by the contact it is there)
      let l = anew ? this.off[k] - x : this.late[k] * over;
      if (left < 0.05) l *= left / (left + this.dt);
      this.late[k] = l = Math.abs(l) < 5e-4 ? 0 : l;
      this.off[k] = 0;
      if (!this.map[k].n && !l) continue;
      o[k] = clamp(t + x + l, 0, dur);
      this.off[k] = o[k] - t;
      any = true;
    }
    return any;
  }

  /** The way into blow `i`, from the contact before it (or the move's beginning, where the join into the clip takes up what a part
   *  is ahead by). */
  _wayIn(i) {
    const L = TRUNK.lead, c = this.hits, x = this.beats[i], b = c[i], a = i ? c[i - 1] : 0, o = this.keyed;
    for (const m of this.map) m.n = m.by = 0;
    this.free = BODY.bothHands.has(this.A.kitId) ? 0 : this._left(i) === 1 ? 2 : 3;
    // the clip's own moments: the last follow-through is over, the strike begins (from the end of a bait hold)
    const f = i ? Math.min(o[i - 1] + fin(this.beats[i - 1].F, 0.1), a + (b - a) * 0.6) : 0, s = Math.min(o[i] - (1 - fin(x.def.cock, 0.8)) * x.W, b - L.shut - 0.012);
    // (a kick struck off the floor: there is nothing his hips could push off from ahead of it, they fly in with the leg. A few hundredths
    // of a second ahead they were 20 cm nearer to the hero than its key has them, and the leg that was to be thrown out met him folded)
    const aloft = this._left(i) === -1 && !!(x.def.air || x.def.leap);
    for (let k = 0; k < 4; k++) {
      const by = k < 2 && aloft ? 0 : k === 0 ? L.hip : k === 1 ? L.chest : k === this.free ? -L.free : 0;
      if (!by) continue;
      const m = this.map[k], end = by > 0 ? b - L.shut : Math.min(b, o[i]) - L.last; // (it is keyed to be there as the blow is, however much later that meets him)
      // (so close on the last blow that there is no room for it: less)
      const room = s - (i ? a + (f - a) * 0.5 : 0) - 0.05, d = by > 0 ? Math.min(by, room * 0.6) : Math.max(by, -room * 0.6, (s - end) * L.late); // (never so late that it has to jump the rest of its way)
      if (!(Math.abs(d) > 0.004) || !(end > s - d + 0.01)) continue;
      if (i) {
        node(m, a, a);
        node(m, a + (f - a) * 0.5, a + (f - a) * 0.5);
        const q = Math.min(f + L.open, s - Math.abs(d) - 0.02);
        if (q > m.x[1] + 0.03) node(m, q, q + d);
      } else if (d > 0) node(m, 0, d);
      else {
        node(m, 0, 0);
        node(m, Math.min(0.12, s * 0.4), Math.max(0.01, Math.min(0.12, s * 0.4) + d));
      }
      node(m, s - d, s);
      node(m, end, end);
      node(m, b, b);
      slopes(m);
    }
  }

  /** The moment of the clip his hips (`k` 0), his chest (1) are drawn at, `t` being the pose's (bossBody.js reads on from there). */
  when(k, t) {
    return this.A.key === 'duel' && this.A.def === this.clip ? this.at[k] : t;
  }

  /** … and his feet, for the planner (drawnAnim.js `_feetClip`): on his way home as far ahead as his hips are. (The drawn clock has a
   *  moment of its own for them, which the planner goes by: it is set on too, and given back in `leapt`, once they have been put.) */
  footed(t) {
    const by = this.homed && this.A.key === 'duel' && this.A.def === this.clip ? this.off[0] * this.stepK : 0, C = by ? this.A.host?.drawnClock : null;
    if (C) {
      this.tread = C.feet;
      C.feet += by;
    }
    return t + by;
  }

  /** When his hips (`k` 0), his chest (1) set off home after the move's last blow and when they are there ({ go, by }, clip s), or
   *  null: the weight the body layer threw into it goes home with them (bossBody.js _homeward). */
  homeward(k) {
    const m = this.map[k];
    return this.homed && m.by > 0 ? m : null;
  }

  /** The way home after the last contact, read off the clip once: when each part leaves its end pose and when it is there, and the
   *  clock that has them go one after another, each in its own time. */
  _wayHome() {
    for (const m of this.map) m.n = m.by = 0;
    const H = TRUNK.home, clip = this.clip, rig = this.A.rig, last = this.hits.length - 1, c = this.hits[last], F = fin(this.beats[last].F, 0.1) + this.keyed[last] - c, T = clip.dur - c;
    // (a blow of the model's own clip: that lays all of him, at its own moment, on the way home too. His feet alone went ahead of it,
    // and the leg of a kick fell from the hero's head to his knee in two frames)
    if (!(T > 0.12) || this.beats[last].def?.clip) return;
    const n = Math.min(96, Math.max(12, Math.ceil(T * 60))), h = T / n, W = 14;
    if (this.S.length < (n + 1) * W) this.S = new Float64Array((n + 1) * W);
    const S = this.S, p = this.rows[0], f0 = this.fr[0], R = this.R;
    R.time = this.A.time;
    R.recoil = 0;
    R.player = this.A.player;
    for (let i = 0; i <= n; i++) {
      clip.kit.evalClip(p, clip, c + i * h, R);
      frames(p, f0, rig);
      const o = i * W;
      layInto(f0.P, S, o);
      S[o + 3] = facing(f0.p);
      layInto(_v.set(0, NECK, 0).applyQuaternion(f0.s).add(f0.C), S, o + 4); // (his chest: where his shoulders are)
      S[o + 7] = facing(f0.s);
      layInto(hand(_v, 0, p, f0, rig), S, o + 8);
      layInto(hand(_v, 1, p, f0, rig), S, o + 11);
    }
    // how far a part is from its place in one sample when it is where the other has it; the way each still has before it at each moment
    // (as long as it is, round and all) and at the one it sets off from: when it leaves its end pose, when so much of it is left
    const far = [0, 0, 0, 0], apart = (k, i, j) => {
      const a = i * W + AT[k], b = j * W + AT[k];
      return Math.hypot(S[a] - S[b], S[a + 1] - S[b + 1], S[a + 2] - S[b + 2], k < 2 ? 0.2 * wrapAngle(S[a + 3] - S[b + 3]) : 0);
    };
    /** The last moment at which part `k` has `d` of its way before it. */
    const left = (k, d) => {
      const E = this.E[k], m = d * far[k];
      let i = 1;
      while (i < n && E[i] > m) i++;
      return c + (i - clamp((m - E[i]) / Math.max(1e-6, E[i - 1] - E[i]), 0, 1)) * h;
    };
    let end = 0, first = clip.dur;
    for (let k = 0; k < 4; k++) {
      const E = this.E[k];
      E[n] = 0;
      for (let i = n - 1; i >= 0; i--) E[i] = E[i + 1] + apart(k, i, i + 1);
      // (where he follows through to; or, what is well on its way home by then, straight home, from where it turned back)
      const f1 = Math.min(n, Math.ceil(Math.min(F, T * 0.6) / h)), d1 = apart(k, f1, n);
      let i = f1, most = 0;
      for (let j = 0; j <= f1; j++) most = Math.max(most, apart(k, j, n));
      if (d1 < H.back * most) {
        while (i > 0 && apart(k, i, n) < 0.96 * most) i--;
        if (E[i] - E[f1] > 1.3 * (apart(k, i, n) - d1) + 0.02) i = f1;
      }
      far[k] = E[i];
      if (far[k] < H.least) continue;
      first = Math.min(first, left(k, 0.96));
      end = Math.max(end, left(k, 0.03));
    }
    if (!end) return;
    // (his feet with his hips, over which the clip has them; not down out of the air before he is)
    this.steps = !clip.up;
    let sits = -Infinity, down = -Infinity; // (who has just come down out of the air stays down in his legs as long as that before he gets up)
    for (let j = 0; j < this.fly.n; j++) {
      const lit = this.fly.all[j].b - this.lag;
      if (lit > c - 0.02) this.steps = false;
      if (!(lit > c - 0.02 && lit < clip.dur)) continue;
      // (… as long as the clip has him down there: until his hips are a hand's breadth up again)
      let low = Infinity, x = clamp(Math.round((lit - c) / h), 0, n);
      while (x < n && c + x * h < lit + H.sit && S[x * W + 1] < low + 0.04) low = Math.min(low, S[x++ * W + 1]);
      // (with little time left he gets up at once, but not before he is down: his hips would hang in the air behind his root)
      down = Math.min(lit, clip.dur - 0.12);
      sits = Math.max(down, Math.min(c + x * h, clip.dur - H.long - 0.04));
    }
    // (a short one: the same order, nearer each other. A move that its blow ended, brain.js _stopOn: his clock stands at the recovery as
    // it lands, and that is where he follows through from. A blow that goes on, `H.goes` s of it, he rains palms, he holds a beam:
    // whatever moves in that is no way home yet. Read as one, his hands went through the rest of the rain in a few frames)
    // (… and he falls as one: no part of him is ahead of the rest before he is down)
    const goes = F > H.goes && !this.cut, b0 = this.cut ? Math.max(c, this.act.recoveryStart - this.lag) : c, b = Math.max(b0, down), f = Math.max(b, sits, goes ? Math.min(b0 + F, end - 0.1) : Math.min(b0 + F, first));
    const a0 = goes ? Math.max(b, f - H.still) : b;
    const s = clamp((end - f) / H.room, H.near, 1), both = BODY.bothHands.has(this.A.kitId), struck = this._left(last) === 1 ? 3 : 2;
    // (all of them before the move ends; with little time for it he gives the end pose up sooner)
    // (a kick: the hips come home under the leg that struck, not before it. It went after them, and fell from the hero's head to the floor)
    const kick = !!this.A.host?.bossBody?.sig?.[this.act.beats.indexOf(this.beats[last])]?.kick;
    const all = Math.min(end, clip.dur - 0.02 - (both || far[5 - struck] < H.least ? 0 : H.there[3] * s)), soon = clamp(H.room - (all - f), 0, H.soon);
    let later = 0;
    for (let k = 0; k < 4; k++) {
      const as = !k && kick ? 2 : k < 2 ? k : both || k === struck ? 2 : 3, own = far[k] >= H.least, m = this.map[k]; // (what this part is: the hips, the chest, the hand that struck, the free one)
      // (his clock runs ahead over what he holds still of the end pose, and over his follow-through as far as that makes no part of him
      // faster than the clip has it somewhere)
      // (… but goes down into his legs with the clip, and sets off from there)
      const E = this.E[k], sooner = sits > down ? f : f - H.rest[as] - soon;
      let from = a0, rest = Math.max(a0 + 0.5 * (f - a0), sooner), set = a0;
      if (own) {
        const i0 = Math.round((a0 - c) / h);
        let i = Math.round((f - c) / h), top = 1e-6, now = 1e-6;
        const was = E[i] + H.stop * far[k];
        while (i > i0 && E[i - 1] < was) i--;
        from = clamp(c + i * h, a0, f);
        for (let x = i0; x < n; x++) {
          top = Math.max(top, E[x] - E[x + 1]);
          if (x < i) now = Math.max(now, E[x] - E[x + 1]);
        }
        const tail = 0.5 * (f - from);
        set = a0 + (from - a0) / clamp((from - a0) / Math.max(1e-3, sooner - tail - a0), 1, clamp((H.quick[0] * top) / now, 1, H.quick[1]));
        rest = Math.max(set + tail, sooner);
      }
      const at = own ? Math.max(left(k, 0.96), f) : f, there = own ? Math.max(left(k, 0.03), at + 0.02) : end;
      let by = all + H.there[as] * s;
      let up = 0, i0 = 0;
      const go = Math.max(rest + (at - f) / 2, own ? sits : 0, by - Math.max(own ? there - at : 0, Math.min(H.long, by - rest - 0.02)));
      if (own) by = Math.max(by, go + (there - at) / H.fast);
      if (k) by = Math.max(by, Math.min(by + later, clip.dur - 0.02));
      else if (own) {
        // (how high he has to come up from where he is as he sets off)
        i0 = Math.min(n, Math.round((at - c) / h));
        up = S[n * W + 1] - S[i0 * W + 1];
        const slow = Math.min(go + up / H.climb, clip.dur - 0.02);
        if (slow > by) (later = slow - by), (by = slow);
      }
      m.go = go;
      m.by = Math.max(by, go + 0.06);
      if (!own) continue;
      node(m, b, b);
      if (a0 > b + 0.02) node(m, a0, a0);
      if (from > a0 + 0.02) node(m, set, from);
      if (f > b + 0.02) node(m, rest, f);
      node(m, go, at);
      // (a clip has most of a way behind it in a few frames and creeps the rest: he sets off, and he comes to rest. Up from a deep knee it is
      // the height that counts: so much of it at a time, by the same law)
      if (up > H.deep) {
        for (let j = 1, i = i0; j < 6; j++) {
          const y = S[i0 * W + 1] + (up * j) / 6;
          while (i < n && S[i * W + 1] < y) i++;
          const a = S[(i - 1) * W + 1], v = S[i * W + 1], z = c + (i - (v > a ? clamp((v - y) / (v - a), 0, 1) : 0)) * h, x = go + (by - go) * CLIMB[j - 1];
          if (z > m.y[m.n - 1] + 0.004 && z < there - 0.004 && x > m.x[m.n - 1] + 0.012) node(m, x, z);
        }
      } else for (let j = 0; j < 3; j++) {
        const y = clamp(left(k, 0.75 - 0.25 * j), at, there), its = go + ((by - go) * (y - at)) / (there - at), x = its + (go + (by - go) * H.ease[j] - its) * H.even;
        if (x > m.x[m.n - 1] + 0.012 && x < by - 0.012) node(m, x, y);
      }
      node(m, by, there);
      node(m, by + 0.1, there + 0.1);
      slopes(m);
    }
  }

  // ---------------------------------------------------------------- the clip ahead, and its turns right round
  /** Read ahead as far as is needed at `t`: a few samples a frame. A stretch his chest turns one way in, faster than `slow`, for
   *  long enough, on his feet, is a turn right round. */
  _ahead(t) {
    const T = this.T, clip = this.clip, last = Math.min(CAP - 1, Math.ceil(clip.dur / STEP)), must = Math.min(last, Math.ceil((t + 0.45) / STEP)), may = Math.min(last, Math.ceil((t + AHEAD) / STEP));
    const p = this.row, F = this.fT, rig = this.A.rig, R = this.R, W = TRUNK.spin.slow * STEP;
    for (let n = 0; T.n <= may && (T.n <= must || n < 6); n++) {
      const i = T.n;
      clip.kit.evalClip(p, clip, Math.min(clip.dur, i * STEP), R);
      frames(p, F, rig);
      const h = facing(F.p), c = facing(F.s), up = Math.min(1 - 2 * (F.p.x * F.p.x + F.p.z * F.p.z), 1 - 2 * (F.s.x * F.s.x + F.s.z * F.s.z));
      T.n = i + 1;
      T.h[i] = i ? T.h[i - 1] + wrapAngle(h - T.h[i - 1]) : h;
      T.c[i] = i ? T.c[i - 1] + wrapAngle(c - T.c[i - 1]) : c;
      if (i) this._stills(i, p);
      this.was.set(p);
      if (!i) continue;
      const d = T.c[i] - T.c[i - 1], s = Math.abs(d) > W ? Math.sign(d) : 0;
      if (s !== T.s) {
        T.s = s;
        T.a = i - 1;
        T.up = 1;
        T.in = null;
      }
      T.up = Math.min(T.up, up);
      const all = Math.abs(T.c[i] - T.c[T.a]);
      if (!s || !(all > TRUNK.spin.least)) continue;
      const X = (T.in ??= T.m < T.spins.length ? T.spins[T.m++] : null);
      if (X) (X.a = T.a), (X.b = i), (X.s = s), (X.k = T.up > 0.45 ? smoothstep(TRUNK.spin.least, TRUNK.spin.least + 0.5, all) : 0);
    }
  }

  /** Does the clip hold still from its sample `i` - 1 to `i` (`p`)? → still. */
  _stills(i, p) {
    const S = this.still, G = TRUNK.hold, t = (i - 1) * STEP;
    if (moved(p, this.was) > G.slow * STEP) {
      S.a = -1;
      S.on = false;
      return;
    }
    if (S.a < 0) S.a = t;
    const X = S.n ? S.all[S.n - 1] : null;
    // (the same pose again after a flicker: still that one)
    if (!S.on && X && S.a - X.b < G.gap && moved(p, S.row) < 0.03) S.on = true;
    if (S.on) X.b = t + STEP;
    else if (t + STEP - S.a >= G.least && S.n < S.all.length) {
      const Y = S.all[S.n++];
      Y.a = S.a;
      Y.b = t + STEP;
      S.on = true;
    }
    if (S.on) S.row.set(p);
  }

  /** One of its rows at `t`. */
  _of(r, t) {
    const n = this.T.n - 1, x = clamp(t / STEP, 0, n), i = Math.min(n - 1, Math.floor(x));
    return i < 0 ? r[0] : r[i] + (r[i + 1] - r[i]) * (x - i);
  }

  /** 0 in a turn right round (one foot carries him, the other goes round it by the clip's own clock), 1 away from it. */
  _apartFromTurns(t) {
    let k = 1;
    for (let j = 0; j < this.T.m; j++) {
      const { a, b } = this.T.spins[j];
      k = Math.min(k, t < a * STEP ? smoothstep(0, 0.1, a * STEP - t) : smoothstep(0.05, 0.15, t - b * STEP));
    }
    return k;
  }

  /** Is he turning right round at `t`, or just out of it? → turn. */
  _spin(t) {
    const T = this.T, c = T.c, O = this.turn, G = TRUNK.spin;
    O.k = O.w = O.g = O.fast = O.eye = 0;
    let j = T.m - 1;
    while (j >= 0 && T.spins[j].a * STEP > t) j--;
    if (j < 0) return;
    const { a, b, s, k } = T.spins[j];
    if (t > b * STEP) {
      O.eye = k * (1 - smoothstep(TRUNK.eye.after[0], TRUNK.eye.after[1], t - b * STEP));
      return;
    }
    O.u = clamp((this._of(c, t) - c[a]) / (c[b] - c[a]), 0, 1);
    O.s = s;
    O.k = k;
    O.eye = k * smoothstep(0, 0.06, O.u);
    // (round a contact in it the clip's own)
    let g = k;
    for (const x of this.hits) g = Math.min(g, t < x ? 1 - smoothstep(-0.14, -TRUNK.lead.shut, t - x) : smoothstep(0, 0.12, t - x));
    O.g = g * smoothstep(0, 0.05, O.u) * smoothstep(1, 0.95, O.u);
    O.w = g * smoothstep(0, 0.12, O.u) * smoothstep(1, 0.88, O.u);
    O.fast = k * smoothstep(G.fast[0], G.fast[1], Math.abs(this._of(c, t + 0.034) - this._of(c, t - 0.034)) / 0.068);
  }

  // ---------------------------------------------------------------- a pose held
  /** Is he in one at `t`, or just out of it? → held. */
  _hold(t) {
    const S = this.still, G = TRUNK.hold, O = this.held, c = this.hits;
    O.k = O.q = O.hard = 0;
    let j = S.n - 1;
    while (j >= 0 && S.all[j].a > t) j--;
    if (j < 0) return;
    const { a, b: at } = S.all[j], b = at > this.clip.dur - 1.5 * STEP ? Infinity : at;
    // (out of it as he goes on, and before the next contact: one that comes while he is still, a beam, a wave, is none of his)
    let i = 0;
    while (i < c.length && c[i] < Math.max(t, Math.min(b, 1e6) - 0.05)) i++;
    const to = Math.min(b + G.out, (c[i] ?? Infinity) - TRUNK.lead.shut), k = 1 - smoothstep(Math.min(b, to - 0.1), to, t);
    if (!(k > 1e-3)) return;
    if (j !== O.j) {
      O.j = j;
      this._came(O, a);
    }
    // (one that is the end of a blow: from the contact on)
    O.s = t - a;
    for (const x of c) if (x > a - 0.05 && x < a + 0.16) O.s = Math.min(O.s, t - x - 0.02);
    if (!(O.s > 0)) return;
    O.k = k * this.kitK;
    O.q = O.k * (1 - Math.exp(-O.s / G.ease));
    let hard = c[i] - b < 0.4 || this.name === 'lock' ? 1 : 0;
    for (let n = 0; n < c.length && !hard; n++) if (t > c[n] && t < c[n] + fin(this.beats[n].def.sustain?.dur)) hard = 1;
    O.hard = O.k * hard * smoothstep(G.shake.from, G.shake.full, O.s);
  }

  /** What brought him into the pose held from `a` on: `way` of it. */
  _came(O, a) {
    const G = TRUNK.hold, clip = this.clip, rig = this.A.rig, p = this.row, F = this.fT, G0 = this.fr[0], R = this.R, m = G.most, cap = (v, x) => v.multiplyScalar(G.way * kept(v.length() * G.way, x));
    clip.kit.evalClip(p, clip, Math.max(0, a - G.back), R);
    frames(p, G0, rig);
    for (const i of [0, 1]) hand(O.hand[i], i, p, G0, rig).sub(shoulder(_s, i, G0.C, G0.s, rig));
    O.sw.set(p[P.swD], p[P.swD + 1], p[P.swD + 2]).applyQuaternion(G0.b).normalize();
    clip.kit.evalClip(p, clip, a, R);
    frames(p, F, rig);
    cap(O.P.subVectors(F.P, G0.P), m[0]);
    cap(turnTo(O.hip, G0.p, F.p), m[1]);
    cap(turnTo(O.rib, G0.s, F.s), m[1]);
    for (const i of [0, 1]) cap(O.hand[i].multiplyScalar(-1).add(hand(_v, i, p, F, rig)).sub(shoulder(_s, i, F.C, F.s, rig)), m[2]);
    _v.set(p[P.swD], p[P.swD + 1], p[P.swD + 2]).applyQuaternion(F.b).normalize();
    cap(turnTo(O.sw, Q0, _t.setFromUnitVectors(O.sw, _v)), m[3]);
  }

  /** … and he lives in it: over everything the clip has of him, his hands with him. `two`: the left one is on the right one's grip. */
  _alive(O, two) {
    const G = TRUNK.hold, B = this.name === 'broken' ? G.spent : G.breath, W = G.sway, X = G.shake, rig = this.A.rig, dead = this.name === 'death' || this.name === 'executed' ? 1 - smoothstep(0.5, 1.8, O.s) : 1;
    // (a breath the body layer already takes for him is not taken twice)
    const own = this.A.host?.bossBody, up = O.k * dead * (own ? clamp(1 - own.stand - own.spent, 0, 1) : 1);
    const ph = (O.s / B.s) % 1, br = up * (0.5 - 0.5 * Math.cos(Math.PI * (ph < B.in ? ph / B.in : (1 - ph) / (1 - B.in)))), sw = up * Math.sin((TAU * O.s) / W.s), h = heading(_rib), cx = Math.cos(h), cz = -Math.sin(h);
    shoulder(_sR, 0, _C, _rib, rig);
    shoulder(_sL, 1, _C, _rib, rig);
    _P.addScaledVector(O.P, O.q);
    _P.x += cx * W.by * sw;
    _P.z += cz * W.by * sw;
    _P.y += B.rise * br;
    _hip.premultiply(turnBy(O.hip, O.q));
    _rib.premultiply(turnBy(O.rib, O.q)).premultiply(_t.setFromAxisAngle(_v.set(cx, 0, cz), -B.pitch * br)).premultiply(_t.setFromAxisAngle(_v.set(-cz, 0, cx), W.roll * sw));
    chestOn(_C, _P, _hip, _rib, rig);
    // (a hand on the floor stays there, and one that leans on its blade)
    const pr = this.rows[2], tip = _R.y + fin(this.A.host?.kit?.blade?.tip) * _v.set(pr[P.swD], pr[P.swD + 1], pr[P.swD + 2]).normalize().applyQuaternion(this.fr[2].b).y;
    const shake = X.hand * O.hard, f = TAU * O.s, fr = smoothstep(0.1, 0.2, Math.min(_R.y, tip + 0.1)), fl = smoothstep(0.1, 0.2, _L.y);
    _sR.multiplyScalar(-1).add(shoulder(_v, 0, _C, _rib, rig)).addScaledVector(O.hand[0], O.q);
    _sR.y += shake * Math.sin(f * X.hz[0]);
    _sR.x += shake * 0.6 * Math.sin(f * X.hz[1] + 1);
    _sL.multiplyScalar(-1).add(shoulder(_v, 1, _C, _rib, rig)).addScaledVector(O.hand[1], O.q);
    _sL.y += shake * Math.sin(f * X.hz[1] + 2);
    _sL.x += shake * 0.6 * Math.sin(f * X.hz[0] + 4);
    _R.addScaledVector(_sR, fr);
    _L.addScaledVector(_sL.lerp(_sR, two), fl);
  }

  // ---------------------------------------------------------------- coming round after his root
  /** Before the pose: his root has turned as the fight turns it. */
  follow(dt) {
    this.dt = dt > 0 ? dt : 0;
    const A = this.A, O = this.round, G = TRUNK.round, h = A.host, pl = A.player, at = pl.position, yaw = fin(pl.yaw), x = fin(at?.x), z = fin(at?.z);
    const by = wrapAngle(yaw - O.yaw), far = Math.hypot(x - O.x, z - O.z);
    if (!(dt > 0)) return;
    O.rate = O.ok ? by / dt : 0;
    const on = O.ok && far < G.jump && h && h.mode !== 'dying' && h.mode !== 'dead';
    O.yaw = yaw;
    O.x = x;
    O.z = z;
    O.ok = true;
    const foot = A.key === 'loco', parts = O.parts;
    if (!on) {
      for (const s of parts) s.x = s.v = 0;
      O.h = O.c = O.k = O.f = O.on = O.go = 0;
      O.foot = foot ? 1 : 0;
      return;
    }
    // (`stands`: he is down in a deep stop, both feet where they are: he does not turn on them, and comes round out of it)
    const stands = !!A.stands, h0 = O.hip.x, c0 = O.chest.x, a0 = O.arm.x;
    for (const s of parts) s.x -= by;
    O.foot += ((foot ? 1 : 0) - O.foot) * (1 - Math.exp(-dt / 0.08));
    O.go = foot ? A.wk?.ok ? A.wk.w : clamp(A.moveW * 1.5, 0, 1) : 0;
    if (Math.abs(by) > 0.02) O.way = Math.sign(by);
    O.on = Math.max(O.on * Math.exp(-dt / 0.15), smoothstep(1.5, 4, Math.abs(by) / dt));
    const w = BODY.turn.w[A.kitId] ?? 15, q = 1 + G.go[A.pieces.walk ? 1 : 0] * O.go;
    if (stands) O.hip.v = O.chest.v = O.arm.v = 0;
    else {
      ease(O.hip, 0, w * G.hip * q, dt);
      ease(O.chest, 0, w * G.chest * (1 + (q - 1) * 0.5), dt);
      ease(O.arm, 0, w * G.arm * (1 + (q - 1) * 0.5), dt, G.loose);
    }
    ease(O.eye, h.mode === 'foot' || h.mode === 'act' ? this._toHim(yaw, x, z) : 0, G.eye, dt);
    // on line by the next contact
    const left = this._until();
    for (let i = 0; i < 4; i++) {
      const s = parts[i], m = i < 3 ? Math.max(G.most[i], stands ? G.stands : Math.min(G.stands, Math.abs(i ? (i > 1 ? a0 : c0) : h0))) : G.most[i], b = G.by[i ? 1 : 0];
      if (Math.abs(s.x) > m) {
        s.x = Math.sign(s.x) * m;
        if (s.v * s.x > 0) s.v = 0;
      }
      if (left < b) (s.x *= left / (left + dt)), (s.v *= left / (left + dt));
      if (!Number.isFinite(s.x + s.v) || (Math.abs(s.x) < 1e-4 && Math.abs(s.v) < 1e-3)) s.x = s.v = 0;
    }
    O.h = O.hip.x;
    O.c = O.chest.x;
    O.k = O.eye.x;
    // where his hips will be behind it by the time a foot comes down
    const wh = w * G.hip * q, t = Math.min(G.step, left);
    O.f = (O.h + (O.hip.v + wh * O.h) * t) * Math.exp(-wh * t);
  }

  /** How far round from his root the hero is, while it is still on its way to him (rad), the way it goes. */
  _toHim(yaw, x, z) {
    const O = this.round, p = this.A.host.game?.player?.position;
    if (!p || !(O.on > 1e-3)) return 0;
    const dx = fin(p.x) - x, dz = fin(p.z) - z;
    if (!(Math.hypot(dx, dz) > 0.35)) return 0;
    let a = wrapAngle(Math.atan2(dx, dz) - yaw);
    if (Math.abs(a) > 2.2 && a * O.way < 0) a += TAU * O.way;
    return clamp(a, -2.2, 2.2) * O.on;
  }

  /** s until his next contact. */
  _until() {
    const h = this.A.host, act = h.mode === 'act' ? h.brain?.act : null;
    if (act) for (const b of act.beats) if (b.impact > act.t - 1e-6) return b.impact - act.t;
    return 9;
  }

  /** The pose as his clip has it again (`cur`): a clip takes over from that one. */
  unturned(p) {
    if (this.round.put) p.set(this.round.was);
    this.round.put = false;
  }

  /** On foot, before the planner: the spots his feet step to go round with his hips, and a foot that stands turns on its ball. */
  feetRound(p) {
    const O = this.round, G = TRUNK.round, A = this.A, g = A.hangs ? O.h : O.f * (1 - O.go); // (`hangs`: his jets have his feet, no planner: they go round with his hips)
    O.heel[0] = O.heel[1] = 0;
    if (Math.abs(g) > 1e-4) {
      const c = Math.cos(g), s = Math.sin(g);
      for (let k = 0; k < 2; k++) {
        const i = k ? P.lF : P.rF, x = p[i], z = p[i + 2];
        p[i] = x * c + z * s;
        p[i + 2] = z * c - x * s;
        p[k ? P.lFy : P.rFy] += g;
      }
    }
    if (A.cycOn || !(Math.abs(O.hip.v) > 0.3)) return;
    const own = p[P.yaw] + p[P.pelvY], at = own + O.h, yaw = O.yaw;
    for (let k = 0; k < 2; k++) {
      const F = A.feet[k], sd = k ? 1 : -1;
      if (!F.init || !F.lock) continue;
      const st = wrapAngle(p[k ? P.lFy : P.rFy] - g - own) * sd, rel = wrapAngle(F.wyaw - yaw - at) * sd, hi = Math.max(G.pivot[0], st + 0.15), lo = Math.min(-G.pivot[1], st - 0.15);
      const over = rel > hi ? rel - hi : rel < lo ? rel - lo : 0;
      if (!over) continue;
      const was = F.wyaw;
      F.wyaw = was - over * sd;
      F.wx += TURNS_ON * A.drawScale * (Math.sin(was) - Math.sin(F.wyaw));
      F.wz += TURNS_ON * A.drawScale * (Math.cos(was) - Math.cos(F.wyaw));
      O.heel[k] = G.heel * smoothstep(0.5, 4, Math.abs(O.hip.v));
    }
  }

  /** … and after it, over the whole pose: each part as far behind his root as it is. */
  turned(p) {
    const O = this.round, G = TRUNK.round, foot = O.foot;
    O.put = false;
    let h = O.h;
    const c = O.c;
    if (Math.abs(h) + Math.abs(c) + Math.abs(O.k) + Math.abs(O.arm.x) + Math.abs(O.hip.v) < 1e-3) return;
    O.was.set(p);
    O.put = true;
    // (what he has in his hands is the fight's and goes round with his root: his hands stay on it, over hips and a chest that come after)
    const rig = this.A.rig, held = clamp(fin(this.A.host?.carries), 0, 1);
    if (held > 0) {
      frames(p, this.fH, rig);
      hand(_R, 0, p, this.fH, rig);
      hand(_L, 1, p, this.fH, rig);
    }
    const twist = -p[P.spY], m = Math.max(G.twist, Math.abs(twist));
    h = clamp(twist + h - c, -m, m) - twist + c;
    const ch = Math.cos(h), sh = Math.sin(h), x = p[P.bodyX], z = p[P.bodyZ], low = G.low * foot * smoothstep(1.5, 7, Math.abs(O.hip.v));
    p[P.bodyX] = x * ch + z * sh;
    p[P.bodyZ] = z * ch - x * sh;
    p[P.bodyY] -= low;
    p[P.yaw] += c;
    p[P.pelvY] += h - c;
    p[P.spY] -= h - c;
    p[P.spZ] += G.lean * c * foot;
    p[P.hdY] = upTo(p[P.hdY] + O.k - c, Math.max(G.neck, Math.abs(p[P.hdY])));
    // (his knees go with his hips)
    const cg = Math.cos(h - c), sg = Math.sin(h - c);
    for (const i of KNEES) {
      const a = p[i], b = p[i + 2];
      p[i] = a * cg + b * sg;
      p[i + 2] = b * cg - a * sg;
    }
    if (held > 0) {
      frames(p, this.fH, rig);
      _C.copy(this.fH.C);
      _rib.copy(this.fH.s);
      _bi.copy(this.fH.b).invert();
      for (let i = 0; i < 2; i++) {
        const o = HAND[i], H = i ? _L : _R, a = p[o], b = p[o + 1], e = p[o + 2];
        this._reach(H, i, Math.hypot(a, b, e));
        this._put(p, i, H);
        p[o] = a + (p[o] - a) * held;
        p[o + 1] = b + (p[o + 1] - b) * held;
        p[o + 2] = e + (p[o + 2] - e) * held;
      }
    }
    // the arms swing after the chest, and past it
    const d = (O.arm.x - c) * foot * (1 - clamp(p[P.twoHand], 0, 1));
    if (Math.abs(d) < 1e-4) return;
    const cd = Math.cos(d), sd = Math.sin(d);
    for (const i of SWINGS) {
      const a = p[i], b = p[i + 2];
      p[i] = a * cd + b * sd;
      p[i + 2] = b * cd - a * sd;
    }
    if (this.A.off) this.A.off.az += d;
  }

  // ---------------------------------------------------------------- off the floor
  /** The leaps of his move, read once (and again if a hold on the way shifts it, or he has found where he springs to). */
  _leaps(act) {
    const O = this.fly, B = act.beats, on = this.A.host.terrain?.cur, sy = on?.kind === 'spring' ? fin(on.sy) : 0, U = this.clip?.up ?? null;
    let key = B.length + 7 * sy + (U ? 1e3 : 0);
    for (const b of B) key += b.impact + 3 * fin(b.hl);
    if (act === O.act && key === O.key && this.clip === O.clip) return;
    if (act !== O.act) O.spot[0].ok = O.spot[1].ok = false, O.spot[0].w = O.spot[1].w = 0; // (its clock begins again)
    O.act = act;
    O.clip = this.clip; // (a move that finds no wall is laid anew as it begins)
    O.key = key;
    O.n = 0;
    for (let i = 0; i < B.length; i++) {
      const b = B[i], D = b.def, S = D.spring, k = this.A.host.bossBody?._read?.(act, i)?.kick, part = String(D.part ?? '');
      O.kicks[i] = b.feint ? -1 : k ? (k === 'FL' ? 1 : 0) : /foot|knee|shin|calf/i.test(part) ? (/L$/.test(part) ? 1 : 0) : /feet/i.test(part) ? 2 : -1;
      if (U || D.clip || D.blink || D.wjBlink || D.flit) continue; // (his clip's own keys have him up, below; the model's own; he is simply there)
      if (D.leap) this._off(i, when(b, D.leap.from), b.impact, D.leap.apex);
      else if (S && sy > 0) {
        this._off(i, when(b, S.up[0]), when(b, S.up[1]), sy, 0, sy);
        this._off(i, when(b, S.off), b.impact, sy, sy, 0);
      } else if (D.go?.[2] > 0.1) this._off(i, when(b, D.go[0]), when(b, D.go[1]), D.go[2]);
      else if (D.lift?.length) {
        // (each stretch of it off the floor; one that does not come down: only the way off it)
        const K = D.lift, n = K.length;
        for (let j = 0, m; j < n; j = m) {
          let up = K[j][1];
          for (m = j + 1; m < n && K[m][1] > 0.03; m++) up = Math.max(up, K[m][1]);
          if (up > 0.1) this._off(i, K[j][1] > 0.03 ? -Infinity : when(b, K[j][0]), m < n ? when(b, K[m][0]) : Infinity, up, 0, 0, topOf(b, K, j, Math.min(m, n - 1), 0.95 * up));
        }
      }
    }
    if (U) this._ups(U, B);
  }

  /** … as his clip has him up (`up`, twin.js: how high, by its own clock): off the floor and down again where it says, on the arc it
   *  draws. A long stay up there is a way off the floor and a way down. */
  _ups(U, B) {
    const O = this.fly, n = U.length, lag = this.lag;
    for (let j = 0, m; j < n; j = m) {
      let up = U[j][1];
      for (m = j + 1; m < n && U[m][1] > 0.03; m++) up = Math.max(up, U[m][1]);
      if (!(up > 0.1)) continue;
      let p = j, q = Math.min(m, n - 1);
      while (U[p][1] < 0.95 * up) p++;
      while (U[q][1] < 0.95 * up) q--;
      const a = U[j][1] > 0.03 ? -Infinity : U[j][0] + lag, b = m < n ? U[m][0] + lag : Infinity, long = b - a > 1.4;
      const was = O.n, i = Math.max(0, B.findIndex((x) => x.impact > a)), k = B.findIndex((x) => x.impact > b - 0.06);
      if (long && a > -1e9) this._off(i, a, Infinity, up, 0, 0, U[p][0] + lag);
      if (long && b < 1e9) this._off(k < 0 ? B.length - 1 : k, -Infinity, b, up, 0, 0, U[q][0] + lag);
      if (!long) this._off(i, a, b, up);
      for (let x = was; x < O.n; x++) O.all[x].arc = false;
    }
  }

  /** A leap: `top` (s): one whose arc is made here (brain.js `lift` eases it at the floor too). */
  _off(i, a, b, up, from = 0, to = 0, top = NaN) {
    const O = this.fly;
    if (O.n >= O.all.length || !(b > a + 0.1) || !(a > -1e9 || b < 1e9)) return;
    const X = O.all[O.n++], A = this.A;
    X.i = i;
    X.a = a;
    X.b = b;
    X.top = Number.isFinite(top) ? top : a > -1e9 && b < 1e9 ? (a + b) / 2 : a;
    X.arc = Number.isFinite(top);
    X.up = up;
    X.from = from;
    X.to = to;
    X.push = X.about = -1;
    X.turn = X.h = 0;
    if (!(a > -1e9 && b < 1e9) || !this.clip?.kit) return;
    const p = this.row, R = this.R;
    R.time = A.time;
    R.recoil = 0;
    R.player = A.player;
    this.clip.kit.evalClip(p, this.clip, a, R);
    const pitch = p[P.pitch], roll = p[P.roll];
    this.clip.kit.evalClip(p, this.clip, b - 0.004, R);
    const dp = p[P.pitch] - pitch, dr = p[P.roll] - roll;
    if (Math.max(Math.abs(dp), Math.abs(dr)) < 4) return;
    // (a blow on the way over is struck where the clip has it)
    let by = TRUNK.leap.by;
    for (const x of O.act.beats) if (!x.feint && x.impact > a && x.impact < b - 0.03) by = Math.min(by, (x.impact - TRUNK.lead.shut - a) / (b - a));
    if (!(by > 0.08)) return;
    X.by = by;
    X.about = Math.abs(dp) > Math.abs(dr) ? P.pitch : P.roll;
    X.turn = (X.about === P.pitch ? dp : dr) * (by / TRUNK.leap.by);
  }

  /** Over the whole pose, once the planner has his feet (`p`): what a leap does to his hips, his back and his legs. */
  leapt(p) {
    const O = this.fly, G = TRUNK.leap, A = this.A, h = A.host, act = A.key === 'duel' && h?.mode === 'act' ? h.brain?.act : null, HS = A.drawScale;
    if (Number.isFinite(this.tread)) (h.drawnClock.feet = this.tread), (this.tread = NaN);
    O.heel[0] = O.heel[1] = 0;
    if (!O.on) O.held[0] = O.held[1] = 0;
    O.on = O.back.on = false;
    A.air = fin(A.rides); // (what else carries him: falseSaint/drawnFlight.js)
    if (!act || act.def?.transition) {
      O.n = 0;
      O.act = null;
      return;
    }
    this._leaps(act);
    if (!O.n) return;
    // (the moment that is drawn: of the fight's clock, which has a blow land at its own time; what is read off his clip, by the clip's,
    // which has it where it met him)
    const now = act.t, own = !!this.clip?.up, t = (own ? null : h.drawnClock?.tau(act)) ?? now - Math.max(0, fin(h.brain.clipT) - fin(A.player.animT)), C = O.hits;
    C.length = 0;
    for (let i = 0; i < this.beats.length; i++) C.push(own ? this.hits[i] + this.lag : this.beats[i].impact);
    let X = null; // the one he is in, or about to be
    for (let j = 0; j < O.n && !X; j++) if (t < Math.min(O.all[j].b, O.all[j].b < 1e9 ? 1e9 : O.all[j].top + 0.12)) X = O.all[j];
    // how high he is over what he stands on, or comes from or to
    const ground = X ? X.from + (X.to - X.from) * smoothstep(0.3, 0.7, (t - X.a) / (X.b - X.a)) : 0, y = (fin(h.position.y) - fin(ground)) / HS;
    A.air = Math.max(0, y);
    for (let k = 0; k < 2; k++) {
      const F = A.feet[k], S = O.spot[k];
      if (F.lock) (S.ok = true), (S.free = 0), (S.t = t), (S.x = F.wx), (S.z = F.wz), (S.yaw = F.wyaw), (S.by = NaN);
      else if (X && X.from > 0 && t < X.a) this._spot(S, p, k, t);
      // (one that steps, that runs, that kicks; but not one the clip draws up a little before he is off, nor a step begun after that)
      else if (y < 0.02 && ((F.mode === 1 && !(X && t > X.a)) || !(X && S.t >= Math.max(act.beats[X.i].start, X.a - 0.22)))) S.ok = false;
      // (a run his clip has before the leap: a spot he has left behind him is no longer his)
      if (S.ok && !F.lock && X && t < X.a) {
        S.free = Math.max(S.free, smoothstep(G.gone[0], G.gone[1], Math.hypot(S.x - this.round.x, S.z - this.round.z) / HS));
        if (S.free >= 1) S.ok = false;
      }
    }
    // ---- over his head: off the floor first, then over
    if (X && X.about >= 0 && t > X.a) {
      const x = (t - X.a) / (X.b - X.a) / X.by;
      if (x < 1) this._over(p, X.about, -6.75 * x * (1 - x) * (1 - x) * G.turn * X.turn);
    }
    // ---- his hips and his back
    const upright = clamp(Math.cos(p[P.pitch]) * Math.cos(p[P.roll]), 0, 1) ** 2, low = DIM.pivot + p[P.bodyY] - (DIM.pivot - HIP) * Math.sqrt(upright);
    let sink = 0, lean = 0, give = 0, arc = 0;
    for (let j = 0; j < O.n; j++) {
      const Y = O.all[j];
      if (t < Y.a - G.down - 0.1 || t > Y.b + G.back) continue;
      const big = smoothstep(G.high[0], G.high[1], Y.up / HS), of = (v) => v[0] + (v[1] - v[0]) * big;
      // down over his feet, and up out of it (so close on the last blow, or on the move's beginning, that there is less time: less)
      const from = Math.max(act.beats[Y.i].start, Y.a - G.at - G.down), room = Y.a - from, at = Math.max(from + 0.56 * room, Y.a - G.at), off = at + G.out;
      if (room > G.room[0] && Y.a > -1e9 && t > from && t < off + 0.16) {
        const z = clear(C, t, Y.a, 1e9) * smoothstep(G.room[0], G.room[1], room), w = z * smoothstep(from, at, t) * (1 - clamp((t - at) / G.out, 0, 1) ** 2);
        // (and up out of it no longer than he is off the floor: one that begins with the move is over before he is all out of the push.
        // One that only goes up, a later blow bringing him down, has no end)
        const u = z * clamp((t - at) / G.out, 0, 1) ** 2 * (1 - smoothstep(off, off + 0.16, t)) * (Y.b < 1e9 ? 1 - smoothstep(Y.b - 0.1, Y.b - 0.01, t) : 1);
        sink += clamp(low - of(G.low), 0, G.most) * w - clamp(of(G.tall) - low, 0, G.most) * u;
        lean += G.lean * (w - 0.6 * u);
      }
      // the floor gives (what the clip gives by itself is of it; a blow that is still to come is struck off a floor that does not)
      if (t <= Y.b + 0.017) Y.h = low;
      else {
        const s = (t - Y.b - 0.017) / G.soft;
        let g = s * Math.exp(1 - s) * (1 - smoothstep(G.back - 0.12, G.back, t - Y.b));
        for (const x of C) if (x > Y.b + 0.03) g *= 1 - smoothstep(-G.near[1], -G.near[0], t - x);
        give += clamp(of(G.give) * g - Math.max(0, Y.h - low), 0, Math.max(0, low - 0.42));
        lean += 0.5 * G.lean * g;
      }
      if (Y.arc && now > Y.a && now < Y.b && (now < Y.top ? Y.a > -1e9 : Y.b < 1e9)) arc = this._arc(Y, now) / HS - y;
    }
    if (arc) arc = clamp(arc, -G.off, G.off) * clear(C, now, -1e9, X ? X.b - 0.02 : 1e9);
    if (!X && !(give > 1e-4) && !(Math.abs(sink) > 1e-4)) return;
    lean *= upright;
    p[P.bodyY] += arc - (sink + give) * upright;
    p[P.pelvX] += 0.4 * lean;
    p[P.spX] += 0.6 * lean;
    p[P.hdX] -= 0.8 * lean;
    p[P.rH + 1] += 0.7 * give;
    p[P.lH + 1] += 0.7 * give;
    // (his root is up and down by the fight's clock where the clip says nothing of it, and so his legs find the floor: by the drawn one, which
    // waits for the hand to meet the hero, he was down on it for the whole of the freeze with both feet still 3-6 cm over it)
    if (X && t > X.a - G.down - 0.1) this._legs(p, X, t, y, arc, own ? t : Math.max(t, now));
    else (O.under[0] = O.under[1] = 0), (O.over[0] = O.over[1] = 1);
  }

  /** Foot `k` has come down `v` further on than he had it (his reach into a blow: react.js): that is where a leap finds it. */
  moved(k, v) {
    const S = this.fly.spot[k];
    S.x += v.x;
    S.z += v.z;
  }

  /** Where row `p` has foot `k` is where it stands. */
  _spot(S, p, k, t) {
    const O = this.round, HS = this.A.drawScale, i = k ? P.lF : P.rF, c = Math.cos(O.yaw), s = Math.sin(O.yaw);
    S.ok = true;
    S.t = t;
    S.x = O.x + (p[i] * c + p[i + 2] * s) * HS;
    S.z = O.z + (p[i + 2] * c - p[i] * s) * HS;
    S.yaw = O.yaw + p[k ? P.lFy : P.rFy];
    S.by = NaN;
  }

  /** `by` more of a turn over his head (channel `about`), his feet with him. */
  _over(p, about, by) {
    _t.setFromEuler(_e.set(p[P.pitch], p[P.yaw], p[P.roll], 'YXZ')).invert();
    p[about] += by;
    _t2.setFromEuler(_e.set(p[P.pitch], p[P.yaw], p[P.roll], 'YXZ')).multiply(_t);
    _s.set(p[P.bodyX], DIM.pivot + p[P.bodyY], p[P.bodyZ]);
    for (const i of FEET) _v.set(p[i], p[i + 1], p[i + 2]).sub(_s).applyQuaternion(_t2).add(_s).toArray(p, i);
    const B = this.fly.back;
    B.on = true;
    B.q.copy(_t2).invert();
    B.at.copy(_s);
  }

  /** Foot `k`, drawn at `F`'s ox/oy/oz, without what the leap put on the planner's pose: its arc, the rest of a turn over his head. */
  bare(F, k) {
    const O = this.fly, B = O.back;
    if (!B.on && !O.rose[k]) return false;
    _v.set(F.ox, F.oy - O.rose[k], F.oz);
    if (B.on) _v.sub(B.at).applyQuaternion(B.q).add(B.at);
    F.ox = _v.x;
    F.oy = _v.y;
    F.oz = _v.z;
    return true;
  }

  /** How high his leap `Y` has him at `t` (world m): thrown up, slower and slower, and down faster and faster. */
  _arc(Y, t) {
    const G = TRUNK.leap;
    if (t < Y.top) {
      const T = Y.top - Y.a, k = clamp((t - Y.a) / T, 0, 1), q = clamp(G.push[1] / T, G.push[0], 0.5);
      return Y.up * (k < q ? (k * k) / q : 1 - ((1 - k) * (1 - k)) / (1 - q));
    }
    const k = clamp((t - Y.top) / (Y.b - Y.top), 0, 1);
    return Y.up * (1 - (3 - G.fall) * k * k + (2 - G.fall) * k * k * k);
  }

  /** His legs in leap `X` at `t`, his root `y` m up and his body `arc` more: what he does not strike with. `td`: the same moment by the clock
   *  that has his root down. */
  _legs(p, X, t, y, arc, td) {
    const O = this.fly, G = TRUNK.leap, A = this.A, HS = A.drawScale, F = this.fT, rig = A.rig, L = DIM.thigh + DIM.shin;
    frames(p, F, rig);
    const yr = p[P.rF + 1] - DIM.ankle, yl = p[P.lF + 1] - DIM.ankle;
    // (the one he does not kick with; the one that is still down; the one behind)
    if (X.push < 0 && t > X.a - 0.06) X.push = O.kicks[X.i] === 0 || O.kicks[X.i] === 1 ? 1 - O.kicks[X.i] : Math.abs(yr - yl) > 0.06 ? (yr < yl ? 0 : 1) : p[P.rF + 2] < p[P.lF + 2] ? 0 : 1;
    const up = F.p, level = 1 - 2 * (up.x * up.x + up.z * up.z), flat = smoothstep(0.5, 0.85, level), under = smoothstep(0.1, 0.95, level); // (out of a turn over his head his feet come down under him as he comes upright, not all at once)
    const off = X.a > -1e9, a0 = off ? X.a : X.top, b0 = Math.min(X.b, a0 + 1.2), brisk = clamp((X.b - X.a) / G.short, 0.25, 1); // (off the floor, down again: the time he folds in; a quick hop is all of it quicker)
    const lets = fin(A.frameDt) / (G.lets * brisk);
    let kick = -1, hit = Infinity; // the foot he strikes with now, and when that lands
    for (let i = 0; i < O.act.beats.length && kick < 0; i++) {
      const b = O.act.beats[i];
      if (O.kicks[i] >= 0 && t > when(b, fin(b.def.cock, 0.8)) - 0.12 && t < b.impact + fin(b.F, 0.1)) (kick = O.kicks[i]), (hit = b.impact);
    }
    for (let k = 0; k < 2; k++) {
      const strikes = kick === k || kick === 2;
      O.rose[k] = 0;
      // (a leg he strikes with is as his clip has it: over to that and back in his own time, all of it as the blow lands. A folded leg
      // was a long one in a frame)
      const over = (O.over[k] = strikes ? clamp(Math.max(O.over[k] + lets, 1 - (hit - t) / (G.lets * brisk)), 0, 1) : Math.max(0, O.over[k] - lets));
      if (strikes && !(O.held[k] > lets)) {
        O.held[k] = O.spot[k].w = 0; // (none of it is kept for the freeze of the blow, where a frame is next to no time: it had the foot back off him)
        if (over >= 1) continue;
      }
      const i = k ? P.lF : P.rF, yi = k ? P.lFy : P.rFy, S = O.spot[k], push = X.push < 0 || X.push === k, E = push ? G.rear : G.lead;
      const hip = _w.copy((k ? rig.legs.L : rig.legs.R).thigh.position).applyQuaternion(F.p).add(F.P);
      O.on = true;
      if (strikes && O.held[k] > 0) {
        O.over[k] = 1;
        O.held[k] -= lets;
        O.heel[k] = this._keep(p, k, y, hip, O.held[k]) * O.held[k];
        continue;
      }
      let heel = 0;
      const ff = k ? P.lFf : P.rFf, x0 = p[i], y0 = p[i + 1], z0 = p[i + 2], w0 = p[yi], f0 = p[ff];
      // in the air: with him, folded towards his hip, the toes down
      if (y > 0) {
        const u = clamp((t - a0) / (b0 - a0), 0, 1), w = X.b < 1e9 ? Math.sin(Math.PI * u) * smoothstep(0.1, 0.5, X.up / HS) : 0;
        p[i + 1] += arc;
        _v.set(p[i], p[i + 1], p[i + 2]).sub(hip);
        const d = _v.length(), to = G.fold[push ? 0 : 1] * L;
        if (d > to && w > 0) {
          _v.multiplyScalar(1 + ((to - d) / d) * w).add(hip);
          _v.toArray(p, i);
        }
        heel = G.toes * smoothstep(0, 0.12, Math.min(off ? t - a0 : 1, X.b - td)) * flat;
      } else if (arc > 0) p[i + 1] += arc; // (his body is up before his root is: what is not held down goes with it, not all of it a frame later)
      // off his spot last of all, and down for the next one first
      // (he springs off one leg: the other knee is on its way up before he is off the floor, and is not kept down)
      if (y < 0.02) S.free = Math.max(S.free, smoothstep(G.drive[0], G.drive[1], k ? yl : yr) * (1 - smoothstep(G.drive[0], G.drive[1], k ? yr : yl)));
      // (the leap takes a foot over as he begins to sink for it, not all at once: its heel stood up for a frame)
      const held = S.ok && off ? smoothstep(X.a - G.down - 0.1, X.a - G.down, t) * (1 - smoothstep(X.a + E[0] * brisk, X.a + E[1] * brisk, t)) * (1 - smoothstep(0.3, 0.5, t - S.t)) * (1 - S.free) * flat : 0, goes = X.b < 1e9 && y > 0 && A.footwork?.on && !A.feet[k].lock && X.b - t < 0.3, up1 = goes ? A.footwork._want(k, Math.max(0, X.b - t), _to).y - DIM.ankle : 0;
      if (goes) A.footwork._want(k, Math.max(0, X.b - td) + G.stood, _to);
      // (he comes down on the one the clip has near the floor then: the other one reached for it too, and stood up again as he landed)
      const want = X.b < 1e9 ? smoothstep(X.b - G.open * brisk, X.b - G.down1 * brisk, td) * under * (1 - smoothstep(G.stays[0], G.stays[1], up1)) : 0, down = (O.under[k] = Math.min(want, O.under[k] + fin(A.frameDt) / G.under));
      // (a step begun as he springs, a back that goes over at once: he is let go of in his own time all the same)
      const still = (O.held[k] = Math.max(held, O.held[k] - (S.w > 0 ? Math.min(lets, fin(A.frameDt) * (G.after / Math.max(S.gap.length(), 1e-3))) : lets)));
      if (still > 0) heel += (this._keep(p, k, y, hip, still) - heel) * still;
      else S.w = 0;
      const sole = Math.max(still, y > 0 ? down : 0);
      if (sole > 0) p[ff] += (Math.max(p[ff], 1 / Math.max(0.2, p[P.footFlat])) - p[ff]) * sole; // (it lies flat, but for the heel)
      // (one the planner has put down already, his root a hair over the floor, is where the planner has it)
      if (down > 0 && y * HS > (A.feet[k].mode === 1 ? 0.03 : 0)) {
        // (it reaches for the spot it is going to stand on: under the place the clip has it at on its way there he came down half a
        // step beside that, and had to step again as he landed, the other leg still up)
        let x = p[i], z = p[i + 2];
        if (goes && _to.y < DIM.ankle + 0.06) {
          x += (_to.x - x) * down;
          z += (_to.z - z) * down;
          p[yi] += wrapAngle(_to.yaw - p[yi]) * down;
        }
        const a = this._stand(_v.set(x, DIM.ankle - y, z), hip, p[yi], k);
        for (let q = 0; q < 3; q++) p[i + q] += (_v.getComponent(q) - p[i + q]) * down;
        heel += (Math.max(a * 0.5, 0.3 * smoothstep(0, 0.06, X.b - td)) - heel) * down;
      }
      if (y > 0 || arc > 0) O.rose[k] = arc * (1 - still) * (1 - down);
      if (over > 0) {
        const g = smoothstep(0, 1, over);
        p[i] += (x0 - p[i]) * g;
        p[i + 1] += (y0 - p[i + 1]) * g;
        p[i + 2] += (z0 - p[i + 2]) * g;
        p[yi] += wrapAngle(w0 - p[yi]) * g;
        p[ff] += (f0 - p[ff]) * g;
        heel *= 1 - g;
        O.rose[k] *= 1 - g;
      }
      O.heel[k] = heel;
    }
  }

  /** Foot `k` kept `w` (0..1) of it where it stood last, he being `y` m up, as far as its leg goes from `hip`, the knee over it
   *  whichever way he goes over (`fT`: his pose). How high its heel is for that. */
  _keep(p, k, y, hip, w) {
    const S = this.fly.spot[k], R = this.round, HS = this.A.drawScale, i = k ? P.lF : P.rF, j = KNEES[k], yi = k ? P.lFy : P.rFy, c = Math.cos(R.yaw), s = Math.sin(R.yaw);
    const x = (S.x - R.x) / HS, z = (S.z - R.z) / HS, yaw = S.yaw - R.yaw, heel = this._stand(_v.set(x * c - z * s, DIM.ankle - y, x * s + z * c), hip, yaw, k);
    // (the same way round from frame to frame, the knee with its foot: he whirls on over it, and past half a turn it was drawn back the
    // other way, toes and knee flung round in a frame)
    const by = (S.by = nearestTurn(wrapAngle(yaw - p[yi]), Number.isFinite(S.by) ? S.by : 0)) * w, n = Math.cos(by), m = Math.sin(by);
    p[yi] += by;
    _s.set(p[j], p[j + 1], p[j + 2]).applyQuaternion(this.fT.b);
    _s.set(_s.x * n + _s.z * m, _s.y, _s.z * n - _s.x * m).lerp(_P.set(Math.sin(p[yi]), 0, Math.cos(p[yi])), w).applyQuaternion(_t.copy(this.fT.b).invert());
    // (let go of, it has less and less of the way back to its spot in it, and what it was off its clip as it left, which turns with his
    // hips. Drawn from the spot to a foot that was on its way at a kick's pace, it had both ways to go: a metre in a frame)
    const g = _P.set(p[i], p[i + 1], p[i + 2]);
    if (w < S.w) {
      // (`_stand` has it where his leg reaches with that heel up: an ankle over a flat sole is further than that)
      const reach = Math.max(g.distanceTo(hip), _v.distanceTo(hip), (DIM.thigh + DIM.shin) * TRUNK.leap.long), low = Math.min(g.y, DIM.ankle - y);
      _v.sub(g).multiplyScalar(w).addScaledVector(_C.copy(S.gap).applyQuaternion(this.fT.p), 1 - w).multiplyScalar(w).add(g).sub(hip).clampLength(0, reach).add(hip);
      if (_v.y < low) _v.y = low;
    } else {
      _v.sub(g);
      S.gap.copy(_v).applyQuaternion(_t.copy(this.fT.p).invert());
      _v.multiplyScalar(w).add(g);
      S.w = w;
    }
    for (let q = 0; q < 3; q++) {
      p[i + q] = _v.getComponent(q);
      p[j + q] = _s.getComponent(q);
    }
    return heel;
  }

  /** Foot `k` to stand at `T` (its ankle over a flat sole, his root's axes) under `hip`, turned `yaw`: how far its heel has to come up
   *  for his leg to reach there (rad); where it does not, T is as far as it does. */
  _stand(T, hip, yaw, k) {
    const G = TRUNK.leap, L = (DIM.thigh + DIM.shin) * G.long, sx = Math.sin(yaw), sz = Math.cos(yaw), far = (h) => {
      rollSole(this.A.sole.feet[k], h, _roll);
      return Math.hypot(T.x + _roll.on * sx - hip.x, T.y + _roll.up - hip.y, T.z + _roll.on * sz - hip.z);
    };
    if (far(0) <= L) return 0;
    let lo = 0, hi = G.heel;
    if (far(hi) <= L) {
      for (let n = 0; n < 6; n++) {
        const m = (lo + hi) / 2;
        if (far(m) <= L) hi = m;
        else lo = m;
      }
      return hi;
    }
    const by = 1 - L / far(hi);
    T.x -= (T.x + _roll.on * sx - hip.x) * by;
    T.y -= (T.y + _roll.up - hip.y) * by;
    T.z -= (T.z + _roll.on * sz - hip.z) * by;
    return hi;
  }

  // ---------------------------------------------------------------- the pose
  /** The clip at `t` for the animator `a`, every part at its own moment, into `p`. */
  _pose(p, t, a) {
    this._parts(p, t, a);
    this.stoodBack(p);
  }

  /** … and he stands back from the hero who is nearer than the limb he strikes with is long (drawnClock.js `near`): his shoulders, the hips
   *  under them for a share of it, for a kick his hips; the hand that strikes, and every foot, where they were. */
  stoodBack(p) {
    const N = this.A.host?.drawnClock?.near, d = fin(N?.by);
    if (!(d > 1e-4)) return;
    const F = (this.fN ??= frame()), rig = this.A.rig, foot = N.limb === 'foot', hips = d * (foot ? 1 : TRUNK.near);
    frames(p, F, rig);
    _bi.copy(F.b).invert();
    _head.copy(F.s).multiply(_t.setFromEuler(_e.set(p[P.hdX], p[P.hdY], p[P.hdZ], 'YXZ')));
    hand(_R, 0, p, F, rig);
    hand(_L, 1, p, F, rig);
    p[P.bodyX] += N.x * hips;
    p[P.bodyZ] += N.z * hips;
    if (foot) return;
    _P.set(F.P.x + N.x * hips, F.P.y, F.P.z + N.z * hips);
    _rib.copy(F.s).premultiply(_t.setFromAxisAngle(_v.set(N.z, 0, -N.x), (d - hips) / LEVER));
    chestOn(_C, _P, F.p, _rib, rig);
    turned(p, P.spX, P.spY, P.spZ, _t.copy(F.p).invert().multiply(_rib));
    turned(p, P.hdX, P.hdY, P.hdZ, _t.copy(_rib).invert().multiply(_head));
    if (N.limb !== 'L') this._put(p, 0, _R);
    if (N.limb !== 'R') this._put(p, 1, _L);
  }

  _parts(p, t, a) {
    const clip = this.clip, kit = clip.kit, R = this.R, rig = this.A.rig, rows = this.rows, fr = this.fr, f0 = this.f0, o = this.at, M = TRUNK.most;
    kit.evalClip(p, clip, t, a);
    if (!clip.tracks) return;
    R.time = a.time;
    R.recoil = a.recoil;
    R.player = a.player;
    this._ahead(t);
    this._spin(t);
    this._hold(t);
    const apart = this._clocks(t), turn = this.turn, look = this._eye(t), held = this.held;
    // (what he carries is the fight's: his hands go up with it, not after it)
    const has = clamp(fin(this.A.host?.carries), 0, 1);
    if (has > 0) for (let k = 0; k < 4; k++) o[k] = t + (o[k] - t) * (1 - has);
    if (!apart && !(look > 1e-3) && !(turn.k > 0) && !(turn.eye > 0) && !(held.k > 0)) return;
    // (… and in a turn no further from now than so much of it)
    if (apart) for (let k = 0; k < 4; k++) {
      const row = k ? this.T.c : this.T.h, way = Math.abs(this._of(row, o[k]) - this._of(row, t)), m = k < 2 ? TRUNK.spin.most : TRUNK.spin.most * 0.35;
      if (way > m) o[k] = t + ((o[k] - t) * m) / way;
    }
    frames(p, f0, rig);
    for (let k = 0; k < 4; k++) {
      if (Math.abs(o[k] - t) < 1e-5) {
        rows[k].set(p);
        copy(fr[k], f0);
        if (k === 3 && a.off) (R.off.az = a.off.az), (R.off.el = a.off.el);
      } else {
        kit.evalClip(rows[k], clip, o[k], R);
        frames(rows[k], fr[k], rig);
        // (a clip that has him off the floor by itself: as high as he is then, seen from where he is now)
        const by = clip.up ? (upAt(clip.up, o[k]) - upAt(clip.up, t)) / this.A.drawScale : 0;
        fr[k].P.y += by;
        fr[k].C.y += by;
      }
    }
    const pr = rows[2], pl = rows[3], [h, c, r, l] = fr, home = this.homed;
    // ---- the hips at their moment, no further from where they are now than `most`, and the chest on them at its own
    // (in a turn right round no further than the chest)
    _hip.copy(f0.p).slerp(h.p, home ? 1 : kept(h.p.angleTo(f0.p), M.hip + (M.chest - M.hip) * turn.k));
    _P.subVectors(h.P, f0.P);
    _P.multiplyScalar(home ? 1 : kept(_P.length(), M.way)).add(f0.P);
    _rib.copy(f0.s).slerp(c.s, home ? 1 : kept(c.s.angleTo(f0.s), M.chest));
    chestOn(_C, _P, _hip, _rib, rig);
    this._after(c, M.lean);
    this.A.host?.bossBody?.over?.(this.more); // (a paper self has no body layer)
    if (turn.g > 1e-3) this._whirl(turn);
    // ---- the head where the clip looks now, and on the hero
    _head.copy(f0.s).multiply(_t.setFromEuler(_e.set(p[P.hdX], p[P.hdY], p[P.hdZ], 'YXZ')));
    if (look > 1e-3 || turn.eye > 1e-3) this._look(look, turn.eye);
    // ---- the hands on their own ways, the left one on the grip with the right one
    _bi.copy(r.b).invert();
    const two = clamp(Math.max(pr[P.twoHand], pl[P.twoHand]), 0, 1), strikes = home ? -1 : this.free === 2 ? 1 : this.free === 3 ? 0 : 2;
    this._hand(_R, _pR, 0, strikes === 0 || strikes === 2 ? 1 : home ? M.drag : 0);
    this._hand(_L, _pL, 1, strikes === 1 || strikes === 2 ? 1 : home ? M.drag : 0);
    if (two > 0) {
      _L.lerp(hand(_v, 1, pr, r, rig), two);
      _pL.lerp(_v.set(pr[P.lP], pr[P.lP + 1], pr[P.lP + 2]), two);
    }
    if (turn.fast > 1e-3 && this.free && two < 1) this._draw(this.free === 2 ? _R : _L, turn.fast * (1 - two));
    if (held.k > 0) this._alive(held, two);
    this._reach(_R, 0, Math.hypot(pr[P.rH], pr[P.rH + 1], pr[P.rH + 2]));
    this._reach(_L, 1, Math.hypot(pl[P.lH], pl[P.lH + 1], pl[P.lH + 2]));

    // ---- back into the pose's own fields. The right hand's moment has the body's axes: the blade is keyed in them
    p[P.pitch] = pr[P.pitch];
    p[P.yaw] = pr[P.yaw];
    p[P.roll] = pr[P.roll];
    _v.copy(rig.pelvis.position).applyQuaternion(r.b);
    p[P.bodyX] = _P.x - _v.x;
    p[P.bodyY] = _P.y - _v.y - DIM.pivot;
    p[P.bodyZ] = _P.z - _v.z;
    turned(p, P.pelvX, P.pelvY, P.pelvZ, _t.copy(_bi).multiply(_hip));
    turned(p, P.spX, P.spY, P.spZ, _t.copy(_hip).invert().multiply(_rib));
    turned(p, P.hdX, P.hdY, P.hdZ, _t.copy(_rib).invert().multiply(_head));
    this._put(p, 0, _R);
    this._put(p, 1, _L);
    for (let j = 0; j < 3; j++) {
      p[P.swD + j] = pr[P.swD + j];
      p[P.swF + j] = pr[P.swF + j];
    }
    if (held.k > 0) {
      const a = TRUNK.hold.shake.blade * held.hard * Math.sin(TAU * held.s * TRUNK.hold.shake.hz[0] + 0.7);
      for (const o of [P.swD, P.swF]) {
        _v.set(p[o], p[o + 1], p[o + 2]).applyQuaternion(r.b).applyQuaternion(turnBy(held.sw, held.q)).applyAxisAngle(UP, a).applyQuaternion(_bi);
        _v.toArray(p, o);
      }
    }
    for (const j of WITH_BLADE) p[j] = pr[j];
    this.stepK = home && this.steps ? this._apartFromTurns(t) : 0;
    if (this.stepK > 0) for (const j of LEGS) p[j] += (rows[0][j] - p[j]) * this.stepK;
    _pR.toArray(p, P.rP);
    _pL.toArray(p, P.lP);
    // (what the left hand holds, a scabbard or a second blade, lies as at its own moment)
    if (a.off && (o[2] !== t || o[3] !== t)) {
      const ce = Math.cos(R.off.el);
      _v.set(ce * Math.sin(R.off.az), Math.sin(R.off.el), ce * Math.cos(R.off.az)).applyQuaternion(l.b).applyQuaternion(_bi);
      a.off.az = Math.atan2(_v.x, _v.z);
      a.off.el = Math.asin(clamp(_v.y, -1, 1));
    }
  }

  /** In a turn right round: his hips ahead of his chest as he gets going, behind it as he stops. */
  _whirl(O) {
    const G = TRUNK.spin, L = this.round, now = wrapAngle(heading(_hip) + this.more[0] + L.h - heading(_rib) - this.more[1] - L.c) * O.s, m = G.by * Math.sin(2 * Math.PI * O.u);
    const by = (clamp(now, -G.over, G.over) - now) * O.g, to = ((clamp(now, m - G.band, m + G.band) - now - by) * O.w + by) * O.s;
    _hip.premultiply(_t.setFromAxisAngle(UP, to * G.hips));
    _rib.premultiply(_t.setFromAxisAngle(UP, to * (G.hips - 1)));
    chestOn(_C, _P, _hip, _rib, this.A.rig);
  }

  /** … and an arm that does not strike drawn in, `k` of the way (not one on the floor). */
  _draw(H, k) {
    const G = TRUNK.spin, x = H.x - _C.x, z = H.z - _C.z, r = Math.hypot(x, z);
    k *= smoothstep(0.2, 0.4, H.y);
    if (!(r > G.near) || !(k > 0)) return;
    const to = Math.max(G.near, r * (1 - G.arm * k)) / r;
    H.x = _C.x + x * to;
    H.z = _C.z + z * to;
  }

  /** The ribs lean so that the shoulders are where the chest's own moment (`c`) has them, over hips that are on their way before
   *  them: no further than `most`. */
  _after(c, most) {
    _v.set(0, NECK, 0).applyQuaternion(c.s).add(c.C);
    _w.set(0, NECK, 0).applyQuaternion(_rib).add(_C);
    const x = _v.x - _w.x, z = _v.z - _w.z, d = Math.hypot(x, z);
    if (d < 1e-4) return;
    _rib.premultiply(_t.setFromAxisAngle(_v.set(z / d, 0, -x / d), soft(d / LEVER, most)));
    chestOn(_C, _P, _hip, _rib, this.A.rig);
  }

  /** Hand `i` at its own moment, and its elbow's side (the body's axes): on its own way through the room (`k` 1), or going with the
   *  chest as it is now, that arm's shape kept (0). In between it drags behind a chest that leaves it, never one that comes up to it. */
  _hand(out, pole, i, k) {
    const rig = this.A.rig, p = this.rows[2 + i], F = this.fr[2 + i], o = POLE[i];
    hand(out, i, p, F, rig);
    pole.set(p[o], p[o + 1], p[o + 2]).applyQuaternion(F.b);
    if (k < 1) {
      shoulder(_v, i, F.C, F.s, rig);
      const own = out.distanceTo(_v);
      _t.copy(_rib).multiply(_t2.copy(F.s).invert()); // (as the chest has turned since)
      _v.subVectors(out, _v).applyQuaternion(_t).add(shoulder(_w, i, _C, _rib, rig));
      k *= smoothstep(0.6, 1.1, out.distanceTo(_w) / Math.max(own, 0.1));
      if (out.y < 0.2) k = Math.max(k, 1 - smoothstep(0.1, 0.2, out.y)); // (a hand on the floor stays there)
      out.lerpVectors(_v, out, k);
      _w.copy(pole).applyQuaternion(_t);
      pole.lerpVectors(_w, pole, k);
    }
    pole.applyQuaternion(_bi);
  }

  /** … and no further from the shoulder it is drawn on now than the clip's own arm (`own` m) or one that keeps a bend. */
  _reach(H, i, own) {
    shoulder(_w, i, _C, _rib, this.A.rig);
    const d = H.distanceTo(_w), m = Math.max(own, 0.9 * ARM);
    if (d > m) H.sub(_w).multiplyScalar((m + soft(d - m, 0.03)) / d).add(_w);
  }

  /** … and into the pose: off that shoulder, in the body's axes. */
  _put(p, i, H) {
    const o = HAND[i];
    _w.subVectors(H, shoulder(_v, i, _C, _rib, this.A.rig)).applyQuaternion(_bi);
    p[o] = _w.x;
    p[o + 1] = _w.y;
    p[o + 2] = _w.z;
  }

  // ---------------------------------------------------------------- his eyes
  /** How much his head is held on the hero now (0..1), whatever the clip has it do: on the way home. (In a turn: _look.) */
  _eye(t) {
    const c = this.hits, n = c.length, E = this.eye, h = this.A.host, dt = this.A.frameDt;
    const to = n && t > c[n - 1] ? smoothstep(0, TRUNK.eye.on, t - c[n - 1] - Math.min(0.1, fin(this.beats[n - 1].F) * 0.5)) : 0;
    const pl = h?.game?.player?.position;
    if (!pl || !h.position) return 0;
    const x = fin(pl.x) - h.position.x, z = fin(pl.z) - h.position.z;
    // (where the hero is, in the world; one who is on top of him he looks at the way he did)
    const way = Math.hypot(x, z) > 0.35 ? Math.atan2(x, z) : E.yaw;
    if (!E.ok || !(E.k > 0)) E.yaw = way;
    else if (dt > 0) E.yaw += wrapAngle(way - E.yaw) * (1 - Math.exp(-dt / TRUNK.eye.s));
    E.ok = true;
    if (dt > 0) E.k = Math.max(to, this.turn.eye);
    return to;
  }

  /** The head turned about the vertical onto him, `k` of the way, by the front, no further off the chest than a neck goes; one who
   *  is right behind him he does not look round for. `spin`: he is turning right round: he is on him as long as he can be. */
  _look(k, spin) {
    _v.set(0, 0, 1).applyQuaternion(_head);
    const E = TRUNK.eye, flat = smoothstep(0.25, 0.6, Math.hypot(_v.x, _v.z)); // (a face turned to the floor or the sky looks no way round)
    if (!(flat > 1e-3)) return;
    const L = this.round, chest = heading(_rib) + this.more[1] * (1 - BODY.head) + L.c, now = wrapAngle(Math.atan2(_v.x, _v.z) + L.k - chest), his = wrapAngle(this.eye.yaw - fin(this.A.host.yaw) - chest);
    k = Math.max(k * (1 - smoothstep(E.back[0], E.back[1], Math.abs(his))), spin) * flat;
    _head.premultiply(_t.setFromAxisAngle(UP, (neck(his) - now) * k));
  }
}

/** How far his head turns for a hero `x` rad round from his chest: all of it, to about 40 degrees, less and less of it to where a
 *  neck ends; and as he goes round behind him, by the front to the other side. */
function neck(x) {
  const E = TRUNK.eye, a = Math.abs(x);
  return Math.sign(x) * (a <= E.whip ? upTo(a, E.most) : upTo(E.whip, E.most) * Math.cos((((a - E.whip) / (Math.PI - E.whip)) * Math.PI) / 2));
}

/** The moment of the move beat `b`'s windup gets to `u` (past 1: how much of its active time), its holds included. */
function when(b, u) {
  const t = b.at(u);
  return b.hl > 0 && t > b.hf ? t + b.hl : t;
}

/** Half way between when beat `b`'s track `K` is first and last as high as `y`, from its key `i` to `j` (brain.js eases between them). */
function topOf(b, K, i, j, y) {
  let from = NaN, to = NaN;
  for (let n = i + 1; n <= j; n++) {
    const [u0, y0] = K[n - 1], [u1, y1] = K[n];
    if (y0 >= y && !(from <= 1e9)) from = when(b, u0);
    if (y1 >= y) to = when(b, u1);
    if ((y0 - y) * (y1 - y) >= 0) continue;
    const t = when(b, u0 + (u1 - u0) * (0.5 - Math.sin(Math.asin(1 - (2 * (y - y0)) / (y1 - y0)) / 3)));
    if (y1 > y) from = from <= t ? from : t;
    else to = t;
  }
  return (from + to) / 2;
}

const TURNS_ON = 0.13; // m: the ball of a foot, ahead of its ankle
const SWINGS = [P.rH, P.rP, P.lH, P.lP, P.swD, P.swF], KNEES = [P.rK, P.lK], FEET = [P.rF, P.lF];
const WITH_BLADE = [P.twoHand, P.offAt, P.hs, P.lk, P.flask];
const LEGS = [P.rF, P.rF + 1, P.rF + 2, P.lF, P.lF + 1, P.lF + 2, P.rK, P.rK + 1, P.rK + 2, P.lK, P.lK + 1, P.lK + 2, P.footFlat, P.rFy, P.lFy, P.rFf, P.lFf];
function turned(p, x, y, z, q) {
  _e.setFromQuaternion(q, 'YXZ');
  p[x] = _e.x;
  p[y] = _e.y;
  p[z] = _e.z;
}

// ---------------------------------------------------------------- a clock: x → y through its nodes, never back
function node(m, x, y) {
  const n = m.n;
  if (n && !(x > m.x[n - 1] + 1e-4)) {
    m.y[n - 1] = Math.max(m.y[n - 1], y);
    return;
  }
  m.x[n] = x;
  m.y[n] = n ? Math.max(y, m.y[n - 1]) : y;
  m.n = n + 1;
}
/** Its speed at each node: the clip's own at both ends and where a stretch on the clip's own time begins or ends (a sword that is out in
 *  two milliseconds asks for exactly that), between them what keeps it from ever going back. */
function slopes(m) {
  const { n, x, y, m: s } = m, by = (i) => (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  if (n < 2) return;
  for (let i = 1; i < n - 1; i++) {
    const a = by(i - 1), b = by(i), own = x[i] === y[i] && (x[i + 1] === y[i + 1] || x[i - 1] === y[i - 1]);
    s[i] = own ? Math.min(1, 3 * a, 3 * b) : a > 0 && b > 0 ? (2 * a * b) / (a + b) : 0;
  }
  s[0] = Math.min(1, 3 * by(0));
  s[n - 1] = Math.min(1, 3 * by(n - 2));
}
function along(m, t) {
  const { n, x, y, m: s } = m;
  if (n < 2 || t <= x[0]) return t;
  if (t >= x[n - 1]) return y[n - 1] + (t - x[n - 1]);
  let i = 1;
  while (t > x[i]) i++;
  if (x[i] === y[i] && x[i - 1] === y[i - 1]) return t; // (on the clip's own time: into a blow)
  const h = x[i] - x[i - 1], u = (t - x[i - 1]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y[i - 1] + (u3 - 2 * u2 + u) * h * s[i - 1] + (3 * u2 - 2 * u3) * y[i] + (u3 - u2) * h * s[i];
}
