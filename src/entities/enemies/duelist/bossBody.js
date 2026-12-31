import * as THREE from 'three';
import { P, N, STEP_PACE, ARM_NEAR, LEG_NEAR, solveTwoBone } from '../../player/anim.js';
import { JOINS } from '../../player/joins.js';
import { DIM } from '../../player/model.js';
import { bodyPieces, strikeSteps } from './bodyPieces.js';
import { BODY } from './bossBodyTuning.js';
import { rollSole } from './soles.js';

// THE BOSSES' BODY (`?bossBody=0|a|b|<pieces>`, the Lab's LOOKS row; numbers: bossBodyTuning.js; ADR-boss-body).
// Every duelist's moves are keyed clips read at one clip time, so hips, chest and hand reach each pose together
// and stop together: the body follows the sword; and his root is moved like a piece on a board: it snaps round onto the
// hero, slides in at one speed, stops dead. These pieces give him a body that throws the blow and a weight to carry:
//
//   chain   the weight behind a blow. The move's own turn is read a little ahead for the hips, less for the chest
//           (`ahead`: what `?bossMotion=b` tried, whose leading chest dragged the hand along); on top of it he winds
//           away from the blow, drives into it from the hips and carries on past the contact. In the wind-up the
//           striking hand and its blade are drawn back with him (`free`), a blade that points at the hero without turning
//           off him (`aim`) and the other hand along with its hilt; as he drives they come onto the move's own path and are
//           exactly on it at the contact, so the hit and the drawn contact are the move's own. The arm that strikes is as
//           long there as the move has it: his trunk stays an arm behind the hand (_behind), and past the contact the hand
//           goes on ahead of him (_arm)
//   hold    nobody stands dead still: a breath in his guard, a hard one through a long recovery
//   turn    he turns onto the hero with weight: the eyes first, then the chest, the hips and the feet (in a move or a
//           reaction; his footwork has the hero's own, anim.js turnTwist); on line again before the contact
//   joins   one clip runs into the next at the speed the body had, as the hero's do (joins.js), a move takes over from
//           the pose he was in across more of its wind-up (brain.startAct), the pose held on what a move's last blow met
//           catches up with its clip over more than a frame or two (`follow`), and a model's own clip cut short fades out
//           of the pose shown (Wen Yao, tripo.js `_leave`)
//   lunge   the step into a blow gathers, springs and is planted as it lands (brain._motion), and it is a step: the front
//           foot takes it, down in its place just before the blow (step), a long way is two, and each comes down under him
//           (`stand`). Into a dash it takes one long step, down as the blow lands (_dashStep), and a dash whose wind-up holds
//           still in the middle of it no longer lurches, freezes and goes (edgeIn)
//   ground  a foot he stands on stays on the floor: its heel comes up, and his hips down, where the leg would not reach,
//           and the heel of the foot behind him comes up before its ankle bends further than an ankle does; his hips
//           come over the one in front of him only as far as its ankle bends (`limit.toe`)
//   steps   a man knocked back steps back (anim.js _feetClip on the reactions; brain.startReact)
//   foot    he gets under way and turns round with weight (brain._foot)
//
// `a` is all of them; `b` (the default, the owner's pick) all of them, and in a blow he leans and shifts his weight about
// twice as far (`chain` x BODY.how.b), for the game's camera. Nobody changes size.
//
// `chain`, `hold`, `turn` and `ground` are this class: a DRAWN layer over the finished pose, as react.js is. Duelist._animate poses
// the plain body and reads every gameplay point off it, then apply() turns the pelvis, the spine and the chest,
// moves the hips and solves the arms and legs again to where they were; restore() takes it all off before the
// animator runs. His hurt spheres, his moves' clocks, their zones and every random number never see it.
//
//   before(dt)         before the animator poses him: the joints as they were (restore), the joins' numbers, and how far
//                      the drawn body trails the root's heading (pilot.turnLag, which turns the spots his feet step to)
//   apply(dt, exact)   after the pose. dt 0: this frame posed once more, as it was; `exact`: another moment of the blow,
//                      the striking hand where the clip has it (duelist._poseAt: a contact is found on this pose)
//   reset()
//
// Everything is worked out in BODY space (the waist pivot's axes) with the joints' own local turns: no matrix is
// read, so the lean and the drawn size do not matter. At rest every spring is at 0 and no joint is touched.
// Nothing here allocates per frame; a bad number leaves the pose as the animator made it.

/** How long move A takes over from the pose he was in (s; brain.startAct). */
export function actBlend(A) {
  const b = A.beats[0], J = BODY.joins;
  return bodyPieces().joins && b ? clamp(J.share * (b.impact - b.start), J.least, J.most) : 0.1;
}

/** The way covered by the share u (0..1) of a step's time: he gathers, springs, is fastest two thirds of the way and
 *  comes to a stand; a longer way (`k` 1) takes him two steps, and he is over the first one as it comes down: under way
 *  sooner, fastest in the middle. */
const stride = (u, k) => u * u * (k * (3 - 2 * u) + (1 - k) * u * (4 - 3 * u));
const _in = { whole: 0, part: 0, next: 0 }, _go = { along: 0 };
/** A blow's step in (brain._motion's close-in, from its first frame to `tc`; `way` m to go, of a man drawn `size` times as
 *  big), or null with the piece off: one speed all the way. Of the way still to go, `part` is this frame's and `next` that
 *  of the `look` s after it; `whole`: how many seconds of its top speed that way can take. The same distance by the same
 *  moment, whatever the hero does. */
export function stepIn(b, t, tc, dt, way = 0, size = 1) {
  if (!bodyPieces().lunge) return null;
  const t0 = (b._in0 ??= t), T = Math.max(dt, tc - t0), two = (b._inTwo ??= smooth(BODY.lunge.two[0], BODY.lunge.two[1], way / size));
  const at = (x) => stride(clamp((x - t0) / T, 0, 1), two);
  const a = at(t), z = at(t + dt), left = 1 - a;
  _in.whole = T * left;
  _in.part = left > 1e-4 ? (z - a) / left : 1;
  _in.next = left > 1e-4 ? (at(t + dt + BODY.lunge.how.look) - z) / left : 0;
  return _in;
}

/** A dash with its wind-up's hold in the middle of it: its clock stands still there, so he lurched, froze and went. The
 *  share `k` of it that falls before the hold is spread from where it begins to where the hold ends (move time `from` ..
 *  `to`), gathering way (brain.js dashShare): he edges in and springs out of it, as far on by then as before. null: no such
 *  hold, or most of the way lies before it (he dashes in, plants himself and strikes). */
export function edgeIn(b, D) {
  const C = BODY.lunge.dash, cock = D.cock ?? 0.8, { from, to } = D.dash;
  if (!bodyPieces().lunge || !(b.H > C.hold) || !(from < cock && cock < to)) return null;
  const u = (cock - from) / (to - from), k = u * u * (3 - 2 * u);
  return k < C.edge ? { from: b.at(from), to: b.at(cock) + b.H, k } : null;
}

/** His footwork's velocity this frame (brain._foot): `x`, `z` m/s toward the (vx, vz) he wants, no faster than his
 *  weight lets it change; `v` its size, `dx`, `dz` its direction. null with the piece off: at once, as before.
 *  `room`: at a run, the m left to where he goes back to a walk of `walk` m/s (he slows on the way, not past it);
 *  -1 at a walk. From rest whenever he comes back to his feet; at once on a way round something (brain's detour), and
 *  for a flier's dash (Halcyon's super speed is his: only his circling has weight). */
export function footWay(b, vx, vz, room, walk, dt) {
  const on = bodyPieces().foot && dt > 0, F = BODY.foot, run = room >= 0;
  if (b.d.pilot) b.d.pilot.stepOn = on;
  if (!on) {
    b.footV = null;
    return null;
  }
  const V = (b.footV ??= { x: 0, z: 0, v: 0, dx: 0, dz: 1, t: -9 }), now = fin(b.d.time);
  if (now - V.t > dt * 1.5 + 1e-3) V.x = V.z = 0;
  V.t = now;
  const pace = Math.hypot(vx, vz), dash = run && !!b.d.flight;
  if (run && !dash) {
    const most = Math.sqrt(walk * walk + (2 * room * pace) / F.brake), k = most < pace ? most / pace : 1;
    vx *= k;
    vz *= k;
  } else if (!run && V.v > walk) {
    // (out of a run, or a dash: he is walking already)
    V.x *= walk / V.v;
    V.z *= walk / V.v;
  }
  const ax = vx - V.x, az = vz - V.z, a = Math.hypot(ax, az), slows = run && vx * vx + vz * vz < V.x * V.x + V.z * V.z;
  // (a wanted pace of 0 stops him in a walk's time: never held at the speed he had)
  const most = (Math.max(pace, walk) / (run ? (slows ? F.brake * 0.9 : F.run) : F.walk)) * dt;
  const k = dash || b._detourT > 0 || a <= most ? 1 : most / a;
  V.x = fin(V.x + ax * k);
  V.z = fin(V.z + az * k);
  V.v = Math.hypot(V.x, V.z);
  if (V.v > 1e-4) {
    V.dx = V.x / V.v;
    V.dz = V.z / V.v;
  }
  return V;
}

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a || 1e-6), 0, 1);
  return u * u * (3 - 2 * u);
};

const TAU = Math.PI * 2;
const MAX = 24; // beats read per move
const ARM = DIM.upperArm + DIM.foreArm, LEG = DIM.thigh + DIM.shin;
const FLOOR = 0.015; // m: the blade's point is never carried lower than this
const KICK = 0.24; // m: a foot this high at the contact is the one that strikes
const KNEE = 0.07; // m: a knee's centre is never carried lower than this (anim.js KNEE_FLOOR)
const KNEE_OUT = 0.3; // rad: swung up from under the floor, a knee opens outward unless the way inward is this much shorter
const HIP_DOWN = -(DIM.pelvis[1] + DIM.hip[1]); // m: a hip joint under the waist pivot
const UP = new THREE.Vector3(0, 1, 0);

const stepTo = () => ({ go: false, hold: false, down: false, hop: false, place: false, dash: false, far: false, land: 0, x: 0, z: 0, yaw: 0, left: 0 });

// a damped spring: x its value, v its speed, t where it is going, w its stiffness (rad/s), z its damping
const spring = () => ({ x: 0, v: 0, t: 0, w: 15, z: 1 });
const settle = (s, x) => {
  s.x = s.t = x;
  s.v = 0;
};
const aim = (s, t, how) => {
  s.t = t;
  s.w = how[0];
  s.z = how[1];
};
const joint = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), on: false });
const keep = (o, j) => {
  j.on = true;
  j.p.copy(o.position);
  j.q.copy(o.quaternion);
};
const put = (o, j) => {
  if (!j.on) return;
  j.on = false;
  o.quaternion.copy(j.q);
  o.position.copy(j.p);
};
// a leg: its foot in the hips' own frame (E), in body space (H), its reach (l), its height (y); `ground`: it stands, the
// ankle with its heel up a little (D), its level sole (Q), how far the heel is up (rad), how level the sole is (0..1);
// `toe`: it stands in front of him (0.. , _hips), pointing F, his hip in the clip's own pose this far too far over it (`past`)
const foot = () => ({ E: new THREE.Vector3(), H: new THREE.Vector3(), l: 0, y: 0, plant: false, D: new THREE.Vector3(), Q: new THREE.Quaternion(), heel: 0, flat: 0, far: 0, F: new THREE.Vector3(), toe: 0, past: 0, side: 0 });
const SIDES = ['R', 'L'], FEET = ['FR', 'FL'];

// the clips are read with this in place of the animator (a pose's breath and jolt at rest)
const READER = { time: 0, recoil: 0, t: 0, off: { az: 0, el: 0 }, player: null };
const _pose = new Float32Array(N);

// scratch (one duelist poses at a time)
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _v = V(), _w = V(), _a = V(), _b = V(), _end = V(), _pole = V(), _pole2 = V(), _tgt = V(), _miss = V(), _dir = V();
const _off = V(), _off2 = V(), _off3 = V(), _qo = Q(), _shin = V(), _knee = V(), _hold = [0, 1];
const _el = V(), _wr = V(), _hp = V(), _kn = V(), _s1 = V(), _s2 = V(), _was0 = V(), _n = V();
_n.on = 0;
const _q = Q(), _q2 = Q(), _qa = Q(), _qb = Q(), _qt = Q(), _inv = Q(), _was = Q(), _bp = V(), _x = new THREE.Vector3(1, 0, 0), _z = new THREE.Vector3(0, 0, 1);

/** Where a striker is at clip time t, root frame, model metres: 'R' | 'L' the fists (`tip` m on along the right
 *  one's blade), 'FR' | 'FL' the feet. Close enough to read which way a blow goes. */
function strikerAt(clip, t, who, tip, out) {
  const p = _pose;
  READER.off.az = READER.off.el = 0;
  clip.kit.evalClip(p, clip, clamp(t, 0, clip.dur), READER);
  if (who === 'FR' || who === 'FL') {
    const i = who === 'FR' ? P.rF : P.lF;
    return out.set(p[i], p[i + 1], p[i + 2]);
  }
  const r = who === 'R', i = r ? P.rH : P.lH, s = r ? -1 : 1;
  // the shoulder rides on the chest's turn, the hand's offset is in the body's own axes
  const tw = p[P.pelvY] + p[P.spY], c = Math.cos(tw), n = Math.sin(tw);
  out.set(s * DIM.shoulder[0] * c + p[i], 0.38 + p[i + 1], -s * DIM.shoulder[0] * n + p[i + 2]);
  if (tip) out.set(out.x + p[P.swD] * tip, out.y + p[P.swD + 1] * tip, out.z + p[P.swD + 2] * tip);
  const y = p[P.yaw], cy = Math.cos(y), sy = Math.sin(y), x = out.x, z = out.z;
  return out.set(x * cy + z * sy + p[P.bodyX], DIM.pivot + p[P.bodyY] + out.y, -x * sy + z * cy + p[P.bodyZ]);
}

export class BossBody {
  constructor(d) {
    this.d = d;
    this.k = fin(BODY.kits[d.kit?.id], 0);
    this.how = BODY.how.a; // how big (`a`, `b`)
    this.both = BODY.bothHands.has(d.kit?.id);
    this.turned = false; // the joints carry this layer now
    // the hips' turn, the chest's turn, pitch and roll (root frame, rad), the hips' drop and shift (m), how far each
    // hand (wR, wL) and foot (FR, FL) keeps the clip's place (1) or goes with the chest, the hips (0)
    this.S = { hy: spring(), cy: spring(), cp: spring(), cr: spring(), sink: spring(), shift: spring(), wR: spring(), wL: spring(), FR: spring(), FL: spring() };
    this.list = Object.values(this.S);
    this.homes = [[0, 1], [0, 1]]; // how fast the hips', the chest's share of it goes home (_homeward)
    this.stand = 0; // the two breaths' weights and their clock
    this.spent = 0;
    this.ph = 0;
    this.strike = 0; // 0..1: how close he is to the contact (how little a limb may give)
    this.exact = false; // (posed at the contact to come, _pose)
    this.high = 0; // how high his root was last frame (m)
    // the move under way: its beats' own clip times and what each blow is, read as it comes
    this.act = null;
    this.tau = 0;
    this.sig = Array.from({ length: MAX }, () => ({ start: 0, impact: 0, read: false, turn: 0, fwd: 0, down: 0, size: 0, hip: 1, chest: 1, left: false, right: true, kick: '', lean: 1, low: 1, swept: false, foot: -1, up: false, from: 0, to: 0 }));
    this.now = 'rest'; // what the body is doing: rest | coil | drive | through | rebound (the tests, the Lab)
    // the joints as the animator left them (restore)
    this.sv = { body: joint(), pelvis: joint(), spine: joint(), chest: joint(), head: joint(), sword: joint(), armR: [joint(), joint()], armL: [joint(), joint()], legR: [joint(), joint(), joint()], legL: [joint(), joint(), joint()] };
    this.kids = [];
    this.kidSave = [];
    // body space: the pose as made (0) and as this layer turns it (1)
    this.B0 = { P: V(), p: Q(), s: Q(), S: V(), c: Q(), C: V() };
    this.B1 = { P: V(), p: Q(), s: Q(), S: V(), c: Q(), C: V() };
    this.dC = Q(); // the chest's turn in body space (pose 1 over pose 0)
    this.dA = Q(); // … the sword arm's (_swordArm), about its shoulder: as the clip has it (`sh0`) and as the chest carries it (`sh1`)
    this.sh0 = V();
    this.sh1 = V();
    this.tip = V(); // from that shoulder to the blade's point, as the clip has it (root frame), and how low the point may come (m)
    this.low = 0;
    this.dW = Q(); // … and what its wrist gives (_wrist): the other hand on that hilt goes with it
    this.bq = Q();
    this.limb = { R: { E: V(), H: V(), l: 0 }, L: { E: V(), H: V(), l: 0 }, FR: foot(), FL: foot() };
    this.fit = 1; // how much of the turn the limbs allowed last frame (the tests)
    this.go = new THREE.Vector3(); // how far the contact carries him to the hero after this (body space; duelist._reachStep, react.js)
    this.lim = { fh: 1, f: 1, fold: 1, drop: 0, y: 9, toe: 0, fore: 1, aft: -1, gx: 0, gz: 0, dt: 0 }; // … by part, the hips' drop to the feet, the hips kept back from the front foot, the trunk an arm behind the hand: eased, never a step
    this.keep = this.loose = 0; // 0..1: how much the arm that strikes keeps its length: his trunk stays back for it (up to the contact), the hand goes on ahead of him (past it)
    this.gx = this.gz = this.aft = this.fore = this.arm = 0; // … how far the trunk stays back now (m, level, root frame), the furthest back and forward his feet let it, and how much of that is asked in this pose
    this.aloft = false; // he is in the air, as he is drawn
    this.toBlow = 9; // s to the blow under way (9: there is none)
    this.leadK = 0; // 0..1: how much of the move's own turn is read ahead
    this.ah = { hy: 0, cy: 0, cp: 0 }; // … and what that comes to now (rad)
    this.trail = { y: 0, v: 0, yaw: fin(d.yaw), x: fin(d.position?.x), z: fin(d.position?.z) }; // `turn`: how far behind the root's heading he is drawn (rad), how fast he comes round
    this.lunge = { b: null, of: null, on: false, low: [false, false], up: [0, 0], tc: 0, long: false, front: 0, kick: -1, go: 0, gather: false, hop: false, air: 0, down: 0, at: new Float32Array(6), way: { b: null, x: 0, z: 0 } }; // the step into the blow now coming (_stance)
    this.sole = Q(); // … and the turn that keeps a standing foot where it stands (body space)
    this.pinR = this.pinL = false; // a hand that strikes: the shoulders keep to what its arm can do
    this.hitR = this.hitL = true; // … and the hand (both) the blow under way, or just thrown, strikes with
    this.asDrawn = false; // set while the duelist poses the frame he is drawn in once more (strikeContact: nothing met)
    this.kept = [{}, {}]; // the foot planner's state over a pose that is only looked at (keepFeet)
    this.cool = 0;
    this.back = 0; // … how much of it is still drawn back with the chest
    this.aim = this.hilt = 0; // the blade's point is on the hero (it does not turn with the chest); the other hand is on that hilt
    this.slip = V();
    this.up = V(); // straight up, in body space
    this.T = { hy: 0, cy: 0, cp: 0, cr: 0, sink: 0, shift: 0 }; // this frame's turns
    this.own = [0, 0, 0, 0];
    this.hipP = BODY.hipPitch; // the hips' share of the chest's lean now
    this.w = { FR: 1, FL: 1 };
    this._rest();
  }

  /** Every spring at rest, the feet standing. */
  _rest() {
    for (const s of this.list) s.x = s.v = s.t = 0;
    this.S.FR.x = this.S.FR.t = this.S.FL.x = this.S.FL.t = 1;
    this.stand = this.spent = this.ph = this.strike = this.leadK = 0;
    this.lim.fh = this.lim.f = 1;
    this.lim.drop = this.lim.toe = this.lim.gx = this.lim.gz = 0;
    this.keep = this.loose = 0;
    this.lim.fold = this.lim.fore = 1;
    this.lim.aft = -1;
    this.pinR = this.pinL = false;
    this.hitR = this.hitL = true;
    this.back = 0;
    this.act = null;
    this.now = 'rest';
    this.trail.y = this.trail.v = 0;
    this.limb.FR.heel = this.limb.FL.heel = this.limb.FR.flat = this.limb.FL.flat = this.limb.FR.far = this.limb.FL.far = this.limb.FR.side = this.limb.FL.side = 0;
    this.stood = false;
    if (this.d.pilot) this.d.pilot.turnLag = this.d.pilot.hipShift = 0;
  }

  reset() {
    this.restore();
    this._rest();
  }

  /** How far it turned his hips and his chest over the pose the last time (rad; trunk.js: [hips, chest]). */
  over(out) {
    const on = this.k > 0 && this.live;
    out[0] = on ? fin(this.T.hy) * this.lim.fh : 0;
    out[1] = on ? fin(this.T.cy) * this.lim.f : 0;
    return out;
  }

  /** Does the layer move him now? */
  get live() {
    const S = this.S;
    return this.stood || Math.abs(this.trail.y) > 1e-3 || this.stand > 1e-3 || this.spent > 1e-3 || this.leadK > 1e-3 || this.lim.drop > 1e-4 || this.lim.toe > 1e-4 || Math.abs(this.lim.gx) + Math.abs(this.lim.gz) > 1e-4 || Math.abs(S.hy.x) + Math.abs(S.cy.x) + Math.abs(S.cp.x) + Math.abs(S.cr.x) + Math.abs(S.sink.x) + Math.abs(S.shift.x) > 2e-4;
  }

  // ---------------------------------------------------------------- the frame
  before(dt) {
    const d = this.d;
    this.restore();
    if (this.d.mode !== 'act' && this.lunge.b) {
      // (struck, or done, in the middle of a step: no foot goes on to where that blow would have landed)
      this.step(null);
      this.lunge.b = null;
    }
    if (dt > 0) this.d.anim?.joinsOwn(bodyPieces().joins && this.k > 0 ? JOINS.c : null);
    if (this.d.anim) this.d.anim.kneeOver = bodyPieces().ground && this.k > 0;
    d.pilot.hipShift = this.k > 0 ? this.S.shift.x : 0; // (the foot planner's: a step comes down under him as he is drawn)
    this._swing();
    this._turn(dt);
  }

  /** The root has turned (it snaps onto the hero, a full stop to 800 degrees a second in one frame): the body drawn
   *  comes round after it. */
  _turn(dt) {
    const d = this.d, R = this.trail, T = BODY.turn, yaw = fin(d.yaw), x = fin(d.position.x), z = fin(d.position.z);
    const by = turnOf(yaw - R.yaw), far = Math.hypot(x - R.x, z - R.z);
    R.yaw = yaw;
    R.x = x;
    R.z = z;
    if (d.anim.pieces?.trunk) R.y = R.v = 0; // (the body he is drawn with comes round part by part: trunk.js)
    if (!(dt > 0) || d.anim.pieces?.trunk) return;
    const act = d.mode === 'act' ? d.brain.act : null, on = bodyPieces().turn && this.k > 0;
    if (!on || far > T.jump || d.mode === 'dying' || d.mode === 'dead') R.y = R.v = 0;
    else {
      // (his footwork's turns are the animator's own trail: only what is left of this one runs out there)
      if (act || d.mode === 'react') R.y = clamp(R.y - by, -T.most, T.most);
      if (R.y || R.v) {
        const w = T.w[d.kit?.id] ?? 15, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
        for (let i = 0; i < n; i++) {
          R.v += (-w * w * R.y - 2 * w * R.v) * h;
          R.y += R.v * h;
        }
        // on line by the contact
        let left = 9;
        if (act) {
          for (const b of act.beats) {
            if (b.impact > act.t - 1e-6) {
              left = b.impact - act.t;
              break;
            }
          }
        }
        if (left < T.home) {
          const k = left / (left + dt);
          R.y *= k;
          R.v *= k;
        }
        if (!Number.isFinite(R.y + R.v) || (Math.abs(R.y) < 1e-4 && Math.abs(R.v) < 1e-3)) R.y = R.v = 0;
      }
    }
    d.pilot.turnLag = R.y * T.hips;
  }

  apply(dt, exact = false) {
    const on = bodyPieces();
    sole = this.d.anim.pieces?.feet ? this.d.anim.sole : null;
    if (dt > 0) {
      // (a move's or a reaction's feet: his walk rolls over its own, anim.js)
      // (nor where the feet of a reaction are drawnReact.js's: they roll over theirs; nor one who lies on his back)
      this.stood = on.ground && this.k > 0 && (this.d.mode === 'act' || this.d.mode === 'react') && this.d.position.y < 0.02 && !this.d.anim.reacts?.offFeet;
      if (!(this.k > 0) || !(on.chain || on.hold || on.turn || on.ground)) {
        if (this.live || this.act) this._rest(); // (switched off: at rest from this frame)
        return;
      }
      this._aim(dt, on);
      this._run(dt);
    }
    if (this.asDrawn) exact = false;
    this.lim.dt = exact ? 0 : dt;
    if (this.live) this._pose(exact);
  }

  // ---------------------------------------------------------------- the step into a blow
  /** `lunge`: what his feet do in the wind-up of beat b at move time t, with (gx, gz) m of the way still to go until its
   *  contact (brain._motion). For the foot planner, `pilot.stride`: per foot [right, left] a step he is to take now
   *  (`go`: to the world spot x, z, yaw, down in `left` s; `hop`: with the other foot off the ground too; `place`: that spot
   *  is its own in the stance he strikes from; `far`: at the end of a leg that is all but straight, its heel up), a foot that
   *  waits where it stands (`hold`), one that has taken its step and stays down for the blow (`down`). `on` false: a dash
   *  (_dashStep). */
  step(b, t, gx, gz, on = true) {
    const d = this.d, St = (d.pilot.stride ??= [stepTo(), stepTo()]), L = BODY.lunge, R = this.lunge, hs = d.anim.drawScale;
    for (const T of St) T.go = T.hold = T.down = T.hop = T.place = T.dash = T.far = false, (T.land = 0);
    R.way.b = b;
    R.way.x = gx;
    R.way.z = gz;
    // (the frame of the contact too: a foot that is due by then comes down in it. Bai Wuji's blinks: he steps from where he
    // comes out)
    // (a blow that lifted him may leave the fight's own pose a hand's breadth over the floor until the next one does: the body
    // that is drawn has come down, and it steps. The fight's own does not: his shins are hurt spheres)
    const B = d.drawn?.B, high = B && d.anim === B && B.pieces?.legs ? Math.min(d.position.y, d.drawn.high.b) : d.position.y;
    if (!b || !(b.impact - t > -0.02) || b.def.clip || high > 0.02 || (b.def.wjBlink && !b._blinked)) return;
    const left = Math.max(0, b.impact - t);
    if (d.brain.act && d.brain.act !== this.act) this._open(d.brain.act); // (its first frame)
    const c = Math.cos(d.yaw), s = Math.sin(d.yaw), way = Math.hypot(gx, gz);
    if (!on) {
      this._dashStep(b, t, gx, gz, way, c, s);
      return;
    }
    if (R.b !== b) {
      R.on = false;
      // (drawn: with a slow blow still a good while off he goes on with small steps. The foot behind was picked up for it at once
      // and hung in the air for as long as that took, over a second)
      if (way >= L.least * hs && !(left > L.early && d.anim === d.drawn?.B && d.anim.pieces?.legs)) this._stance(b, t, gx, gz); // (else: not under way yet, or no way to go)
    }
    if (!R.on) {
      this._settle(b, left, gx, gz, c, s, hs, true);
      return;
    }
    this._places(St, gx, gz, c, s, hs);
    const f = R.front, r = 1 - f, Fr = St[f], Re = St[r], due = left - R.down;
    if (due <= 0) {
      Fr.down = true;
      this._settle(b, left, gx, gz, c, s, hs, false);
      return;
    }
    Fr.hold = Re.hold = true;
    this._settle(b, left, gx, gz, c, s, hs, false);
    if (due <= R.air) {
      Fr.go = Fr.place = true;
      Fr.hop = R.hop;
      Fr.left = due;
    } else if (R.gather && way > 1e-3) {
      const up = !d.anim.feet[r].lock;
      if (R.gone && !up) {
        R.gather = false; // (he has taken it, as far as his hips had come: it stands)
        return;
      }
      if (up) R.gone = true;
      Re.go = true;
      Re.left = due - R.air;
      Re.x -= (gx / way) * L.slack * hs;
      Re.z -= (gz / way) * L.slack * hs;
    }
  }

  /** The stance he strikes from, however he came to it: a foot of it that is in the air comes down in its place, one that stands
   *  well off it takes a quick step there, just in time, and one that stands in it stays. The front one (`front`: no longer
   *  step has it) is down `land` s before the blow, the other one of a long stance (a lunge: that leg all but straight) with
   *  it, and no other foot he stands on is picked up any more: the string's next blow met him in the middle of a step, his
   *  thrusts on a back leg still bent under him. */
  _settle(b, left, gx, gz, c, s, hs, front) {
    const d = this.d, St = d.pilot.stride, R = this.lunge, L = BODY.lunge, C = L.settle;
    if (left > C.air[1] + L.land) return;
    if (R.of !== b) this._feetOf(b, gx, gz);
    if (R.kick >= 0 || !R.low[R.front]) return;
    this._places(St, gx, gz, c, s, hs);
    for (let i = 0; i < 2; i++) {
      const lead = i === R.front;
      if (lead ? front : R.long) this._comes(i, left - (lead ? L.land : 0), lead, gx, gz, c, s, hs);
      else if (!lead && left < C.air[0] && d.anim.feet[i].lock) St[i].hold = true;
    }
  }

  /** … foot i, due there in `due` s. */
  _comes(i, due, lead, gx, gz, c, s, hs) {
    const C = BODY.lunge.settle, d = this.d, T = d.pilot.stride[i];
    if (!d.anim.feet[i].lock) {
      T.land = Math.max(due, 0.01);
      T.place = true;
      return;
    }
    const go = this._goes(i, gx, gz, c, s, hs) / hs;
    if (go > C.off[lead ? 0 : 1] && due > Math.max(C.least, go * hs * STEP_PACE)) {
      if (due > clamp(go * C.pace, C.air[0], C.air[1])) return;
      T.go = T.place = T.hop = true;
      T.left = due;
    } else T.hold = true;
  }

  /** … into a dash: the front foot takes one long step to its place in the stance he strikes from, off the floor a moment
   *  before he is and down as the blow lands, the other one follows him in. Further than such a step goes, or with a kick
   *  at the end of it, both go along with him off the floor and come down in their places. */
  _dashStep(b, t, gx, gz, way, c, s) {
    const d = this.d, St = d.pilot.stride, R = this.lunge, L = BODY.lunge, D = L.dash, hs = d.anim.drawScale, left = b.impact - t;
    if (R.b !== b) this._stance(b, t, gx, gz, true);
    this._places(St, gx, gz, c, s, hs);
    const f = R.front, Fr = St[f], Re = St[1 - f];
    if (!R.go && R.low[f] && R.kick < 0 && way > L.least * hs) {
      // (a dash of a frame or two is a draw or a vanishing: he stands still until it)
      const full = this._goes(f, gx, gz, c, s, hs) * STEP_PACE, air = clamp(full, D.air[0], D.air[1]);
      if (left <= air) R.go = full < air * D.pace && left > air * 0.7 && b.impact - b.at(b.def.dash.from) > D.least ? 1 : -1;
    }
    if (R.go > 0) {
      Fr.go = Fr.place = Fr.dash = Fr.hop = true;
      Fr.left = left;
      Re.hold = true;
    } else if (b._dash?.edge) Fr.hold = Re.hold = true;
    for (let i = 0; i < 2; i++) {
      if (!R.low[i] || (i === f && R.go > 0)) continue;
      const land = left + (R.kick >= 0 ? -L.land : i === f || R.long ? 0 : L.after);
      if (land > L.touch) continue;
      // (one that stands: it is left behind by what is still to come of the dash, or he strikes from there)
      if (!d.anim.feet[i].lock) {
        St[i].land = Math.max(land, 0.01);
        St[i].place = true;
      } else if (way < L.least * hs && R.kick < 0) this._comes(i, land, i === f, gx, gz, c, s, hs);
    }
  }

  /** Where each foot stands at the contact (world), with (gx, gz) m to go until then: into `stride`. */
  _places(St, gx, gz, c, s, hs) {
    const d = this.d, at = this.lunge.at;
    for (let i = 0; i < 2; i++) {
      const o = i * 3, T = St[i], x = at[o] * hs, z = at[o + 1] * hs;
      T.x = d.position.x + gx + x * c + z * s;
      T.z = d.position.z + gz - x * s + z * c;
      T.yaw = d.yaw + at[o + 2];
      T.far = this.lunge.long && i !== this.lunge.front;
    }
  }

  /** The way (world m, { x, z }) he still goes until beat b's contact, or null: what is read of the blow to come is read
   *  from where he will stand (duelist._reachStep: his drawn body closing the last of the gap). */
  toGo(b) {
    const w = this.lunge.way;
    return w.b === b && Math.abs(w.x) + Math.abs(w.z) > 1e-3 ? w : null;
  }

  /** Beat b read once: where his feet are at its contact (`at`: x, z, yaw, his own frame), which of them stand (`low`), which one
   *  is in front the way he goes (`front`), which one strikes (`kick`, -1: none), and whether the leg of the other one is all but
   *  straight (`long`: a lunge). The foot that strikes and its times (_sweep), or null. */
  _feetOf(b, gx, gz) {
    const d = this.d, R = this.lunge, clip = d.brain.clip, p = _pose, way = Math.max(1e-3, Math.hypot(gx, gz)), ahead = way > 0.01;
    R.of = b;
    R.low[0] = R.low[1] = R.long = false;
    R.kick = -1;
    if (!clip?.kit?.evalClip) return null;
    const i = this.act?.beats === d.brain.act?.beats ? this.act.beats.indexOf(b) : -1, own = i >= 0 && i < MAX, tc = (R.tc = own ? this.sig[i].impact : b.impact);
    const g = own ? this._sweep(this.act, i) : null;
    READER.off.az = READER.off.el = 0;
    clip.kit.evalClip(p, clip, clamp(tc, 0, clip.dur), READER);
    if (this.mirrors?.(b)) mirrorFeet(p); // (the drawn body strikes it with the other foot in front: footwork.js)
    const c = Math.cos(d.yaw), s = Math.sin(d.yaw), at = R.at, up = R.up;
    up[0] = p[P.rF + 1];
    up[1] = p[P.lF + 1];
    let on = -9;
    for (let k = 0; k < 2; k++) {
      const q = k ? P.lF : P.rF, x = p[q], z = p[q + 2];
      at[k * 3] = x;
      at[k * 3 + 1] = z;
      at[k * 3 + 2] = p[k ? P.lFy : P.rFy];
      const f = ahead ? ((x * c + z * s) * gx + (z * c - x * s) * gz) / way : z;
      if (f > on + 0.02) {
        on = f;
        R.front = k;
      }
    }
    for (let k = 0; k < 2; k++) R.low[k] = up[k] < DIM.ankle + 0.05 && !(g && g.foot === k);
    R.kick = up[0] > DIM.ankle + 0.1 ? 0 : up[1] > DIM.ankle + 0.1 ? 1 : g && g.foot >= 0 && !g.up ? g.foot : -1;
    const r = 1 - R.front;
    R.long = R.low[r] && R.kick < 0 && legAt(p, r) > BODY.lunge.settle.long * LEG;
    if (R.long) {
      // (that foot stands a little further back than the clip has it: his hip on that side goes back with the turn of the blow)
      const o = r * 3, x = at[o] - p[P.bodyX], z = at[o + 1] - p[P.bodyZ], l = Math.hypot(x, z) || 1;
      at[o] += (x * BODY.lunge.settle.back) / l;
      at[o + 1] += (z * BODY.lunge.settle.back) / l;
    }
    return g;
  }

  /** … as its step begins: which foot steps, and when (`dash`: nothing more). */
  _stance(b, t, gx, gz, dash = false) {
    const d = this.d, R = this.lunge, L = BODY.lunge, clip = d.brain.clip, p = _pose, hs = d.anim.drawScale, way = Math.max(1e-3, Math.hypot(gx, gz));
    R.b = b;
    R.on = R.gone = false;
    R.go = 0;
    const g = this._feetOf(b, gx, gz), c = Math.cos(d.yaw), s = Math.sin(d.yaw), tc = R.tc, up = R.up, kick = R.kick, sweeps = g && g.foot >= 0 && !g.up;
    R.down = L.land;
    R.hop = false;
    if (dash || !clip?.kit?.evalClip) return;
    if (kick >= 0) {
      // (a kick, a sweep: he steps with the other foot, down as this one leaves the ground)
      if (up[1 - kick] > DIM.ankle + 0.05) return; // (both off it)
      R.front = 1 - kick;
      let u = sweeps ? g.from : tc;
      while (!sweeps && u > tc - 0.6) {
        clip.kit.evalClip(p, clip, clamp(u, 0, clip.dur), READER);
        if (p[(kick ? P.lF : P.rF) + 1] < DIM.ankle + 0.05) break;
        u -= 0.02;
      }
      R.down = tc - u;
      // (up already: he skips in on the one he stands on)
      R.hop = b.impact - t - R.down < 0.12;
      if (R.hop) R.down = L.hop.down;
    }
    const due = b.impact - t - R.down;
    if (due < 0.12) return;
    // (a long way: the foot leaves as early as a foot at full pace needs, both off the ground for a while: he bounds in)
    const far = this._goes(R.front, gx, gz, c, s, hs) * STEP_PACE + 0.02;
    R.air = Math.min(due, R.hop ? L.hop.air : Math.max(far, clamp((b.impact - b.start) * L.front, L.times[0], L.times[1])));
    // the other foot: how far it will be left behind, and is there time to bring it up first
    const F = d.anim.feet[1 - R.front], back = this._goes(1 - R.front, gx, gz, c, s, hs), first = due - R.air;
    R.gather = F.lock && first > 0.11 && _go.along / way > L.gather * hs && (back - L.slack * hs) * STEP_PACE < first * 1.25 && kick < 0;
    R.on = true;
  }

  /** How far foot k goes from where it is to its place at the contact (world m; `_go.along`: of it along the way). */
  _goes(k, gx, gz, c, s, hs) {
    const d = this.d, F = d.anim.feet[k], at = this.lunge.at, x = at[k * 3] * hs, z = at[k * 3 + 1] * hs, up = !F.lock && F.own;
    const bx = d.position.x + gx + x * c + z * s - (up ? F.qx : F.wx), bz = d.position.z + gz - x * s + z * c - (up ? F.qz : F.wz);
    _go.along = bx * gx + bz * gz;
    return fin(Math.hypot(bx, bz));
  }

  /** Beat i of the move, read once: does it strike with a foot, or with that leg's knee: which (`foot`: 0 right, 1 left,
   *  -1 none), and `from` .. `to` on the clip's clock that foot is off its place. A kick or a knee has it off the ground
   *  (`up`); a sweep swings it across the floor: by its height it stands. */
  _sweep(act, i) {
    const g = this.sig[i], x = act.beats[i], clip = act.clip, W = BODY.lunge.sweep, h = 1 / 60;
    if (!g || g.swept) return g;
    g.swept = true;
    g.foot = -1;
    g.up = false;
    const part = x?.def?.part ?? '';
    if (!x || !/foot|feet|calf|knee/i.test(part) || x.def.clip || !clip?.kit?.evalClip) return g;
    const tc = g.impact, side = /R$/.test(part) ? 0 : /L$/.test(part) ? 1 : -1;
    feetAt(clip, tc, _f0);
    feetAt(clip, tc + 2 * h, _f1);
    const vr = Math.hypot(_f1[0] - _f0[0], _f1[2] - _f0[2]) / (2 * h), vl = Math.hypot(_f1[3] - _f0[3], _f1[5] - _f0[5]) / (2 * h);
    let k = side;
    if (side >= 0 && _f0[side * 3 + 1] > DIM.ankle + 0.1) g.up = true;
    else {
      k = vr > vl ? 0 : 1;
      if (!(Math.max(vr, vl) > W.fast) || Math.min(vr, vl) > 0.5 * Math.max(vr, vl) || _f0[k * 3 + 1] > DIM.ankle + 0.1) return g;
    }
    g.foot = k;
    // (off its place: up, or on its way)
    for (const way of [-1, 1]) {
      let u = tc;
      feetAt(clip, u, _f0);
      for (let n = 0; n < W.most / h; n++) {
        feetAt(clip, u + way * h, _f1);
        const o = k * 3, v = Math.hypot(_f1[o] - _f0[o], _f1[o + 2] - _f0[o + 2]) / h;
        if (!(v > W.slow || _f1[o + 1] > DIM.ankle + 0.05)) break;
        u += way * h;
        for (let j = 0; j < 6; j++) _f0[j] = _f1[j];
      }
      if (way < 0) g.from = u;
      else g.to = u;
    }
    return g;
  }

  /** The foot his move strikes with at the moment that is posed (`pilot.swing`, s, for anim.js _feetClip): the clip's own
   *  from when it leaves its place, however low (where any other foot that low is set down and stands), and on the clip's
   *  path before the blow. */
  _swing() {
    const d = this.d, w = (d.pilot.swing ??= [0, 0]), act = d.mode === 'act' ? d.brain.act : null;
    w[0] = w[1] = 0;
    if (!act || act !== this.act || !(this.k > 0) || !strikeSteps()) return;
    const t = fin(d.pilot.animT), n = Math.min(MAX, act.beats.length);
    for (let i = 0; i < n; i++) {
      const g = this.sig[i];
      if (t < g.impact - BODY.lunge.sweep.most) break;
      if (this._sweep(act, i).foot < 0 || t < g.from || t > (g.up ? g.impact : g.to)) continue;
      // (a kick, a knee: in most of the time from there to the blow; a sweep in its own)
      w[g.foot] = g.up ? Math.max(0.02, (g.impact - g.from) * BODY.lunge.sweep.join) : 9;
    }
  }

  /** How long the pose shown takes to catch up with its clip once a blow is let go from what it met (s; brain.pinAt): after
   *  the last blow of a move, the longer the further behind it is (`lag`). */
  follow(s, lag) {
    const F = BODY.joins.follow, A = this.d.brain?.act;
    if (!bodyPieces().joins || !A) return s;
    for (const b of A.beats) if (b.impact > A.t + 1e-6) return s; // (more to come: his next wind-up needs the time)
    return Math.max(s, Math.min(F.most, lag * F.k));
  }

  /** How far the drawn body may be eased toward the hero this frame (m; duelist._reachStep, a gap found late). */
  carries(dt) {
    return bodyPieces().lunge && this.k > 0 ? BODY.lunge.carry * dt : Infinity;
  }

  _run(dt) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (const s of this.list) {
      for (let i = 0; i < n; i++) {
        s.v += (s.w * s.w * (s.t - s.x) - 2 * s.z * s.w * s.v) * h;
        s.x += s.v * h;
      }
      if (!Number.isFinite(s.x + s.v)) s.x = s.v = 0;
      if (s.t === 0 && Math.abs(s.x) < 1e-5 && Math.abs(s.v) < 1e-4) s.x = s.v = 0;
    }
  }

  // ---------------------------------------------------------------- what the body is going for
  _aim(dt, on) {
    const d = this.d, b = d.brain, S = this.S, SP = BODY.spring;
    this.how = on.how;
    const act = d.mode === 'act' ? b.act : null;
    if (act !== this.act) this._open(act);
    // the moment that is DRAWN (a parried or a landed blow is shown held at its contact), on the move's clock
    // (a body with a clip clock of its own, drawnClock.js: it is on what it strikes when the blow is told)
    if (act) this.tau = d.drawnClock ? d.drawnClock.tau(act) : act.t - Math.max(0, fin(b.clipT) - fin(d.pilot.animT));
    const held = !!b.pin?.pin && b.pin.rel < 0;
    // in the air the legs go with the hips; a kick's keeps its path there too (_chain). Coming down, his feet are over their
    // own spots again by the time they touch the floor (they slid to them after it, up to 24 cm)
    const y = fin(d.position.y), fall = dt > 0 ? (this.high - y) / dt : 0, air = y > 0.05 && !(y < fall * BODY.ground.lands);
    if (dt > 0) this.high = y;
    this.aloft = y > 0.05;
    this.toBlow = 9;
    aim(S.FR, air ? 0 : 1, fall > 0 ? SP.land : SP.pin);
    aim(S.FL, air ? 0 : 1, fall > 0 ? SP.land : SP.pin);
    let spent = 0, stand = 0, busy = false;
    const kept = this.keep - dt * 10, loose = this.loose - dt * 10;
    this.keep = this.loose = 0;
    const moving = !!act && !act.def?.transition && on.chain;
    if (moving) busy = this._chain(act, b, dt, held);
    this.keep = Math.max(this.keep, kept); // (let go of over a tenth of a second)
    this.loose = Math.max(this.loose, loose);
    // (not while a blow is thrown back off his guard, nor over a blow played from the model's own clip)
    const lead = moving && !(b.back?.t > 0) && !this._clipAt(act) ? smooth(0.04, 0.16, fin(d.pilot.animT)) : 0;
    this.leadK += (lead - this.leadK) * (1 - Math.exp(-dt * 16));
    if (lead === 0 && this.leadK < 1e-3) this.leadK = 0;
    if (!busy) {
      const how = d.mode === 'react' ? SP.off : SP.rest;
      aim(S.hy, 0, how);
      aim(S.cy, 0, how);
      aim(S.cp, 0, how);
      aim(S.cr, 0, how);
      aim(S.sink, 0, how);
      aim(S.shift, 0, how);
      aim(S.wR, 0, SP.pin);
      aim(S.wL, 0, SP.pin);
      this.pinR = this.pinL = false;
      this.hitR = this.hitL = true;
      this.back = 0;
      this.strike = Math.max(0, this.strike - dt * 8);
      this.now = 'rest';
    }
    if (d.mode !== 'react' && d.anim.pieces?.trunk) this._homeward(d.anim.trunk, fin(d.pilot.animT), !!act);
    if (on.hold && !air) {
      const H = BODY.hold;
      if (d.mode === 'foot') stand = 1 - clamp(fin(b.wardK), 0, 1);
      else if (act && !busy && !act.def?.transition && this.tau > act.recoveryStart) spent = smooth(H.spent.from[0], H.spent.from[1], act.end - act.recoveryStart) * smooth(H.spent.up, H.spent.up + 0.3, act.end - this.tau);
      else if (d.mode === 'react' && d.state === 'staggered' && !BODY.steps.leave[d.kit?.id]?.has(b.react?.kind) && b.react.t > H.spent.after && !d.anim.reacts?.g) spent = 1; // (drawnReact.js: a body brought to its knee breathes by its own lines)
    }
    const e = 1 - Math.exp(-dt / BODY.hold.spent.ramp);
    this.stand += (stand - this.stand) * e;
    this.spent += (spent - this.spent) * e;
    if (stand === 0 && this.stand < 1e-3) this.stand = 0;
    if (spent === 0 && this.spent < 1e-3) this.spent = 0;
    const all = this.stand + this.spent;
    if (all > 0) this.ph = (this.ph + (dt * TAU) / mix(BODY.hold.breath.period, BODY.hold.spent.period, this.spent / all)) % TAU;
    else this.ph = 0;
  }

  /** What it threw into a move's last blow goes home with the part it is on (trunk.js), his hips before his chest, and is there
   *  when that part is; over his feet again, at the pace it had. */
  _homeward(T, t, act) {
    const S = this.S, H = BODY.spring.home;
    for (let k = 0; k < 2; k++) {
      const w = act ? T.homeward(k) : null, how = this.homes[k];
      if (act && !(w && t >= w.go)) continue;
      how[0] = w ? clamp(H.by / (w.by - w.go), H.least, H.most) : Math.max(how[0], H.least);
      if (k) {
        aim(S.cy, 0, how);
        aim(S.cp, 0, how);
        aim(S.cr, 0, how);
      } else {
        aim(S.hy, 0, how);
        aim(S.sink, 0, how);
        aim(S.shift, 0, how);
      }
    }
  }

  /** Is the blow under way (or just thrown) played from the model's own clip (Tian Lei, Halcyon, Anselm)? */
  _clipAt(act) {
    let c = null;
    for (const x of act.beats) if (this.tau >= x.start - 1e-6) c = x;
    return !!c?.def?.clip;
  }

  /** The turn and the lean the move's own hips and chest reach a moment from now (BODY.ahead), over the pose drawn. */
  _look() {
    const b = this.d.brain, clip = b.clip, A = BODY.ahead, o = this.ah, t = fin(this.d.pilot.animT);
    o.hy = o.cy = o.cp = 0;
    if (!(this.leadK > 1e-3) || !clip?.kit?.evalClip || !(clip.dur > 0)) return;
    // (`?anatomy=trunk`: his hips and his chest are drawn at moments of their own already: only what is left to be ahead by)
    const own = this.d.anim.pieces?.trunk ? this.d.anim.trunk : null, th = own ? own.when(0, t) : t, tc = own ? own.when(1, t) : t;
    trunkAt(clip, th, _t0);
    trunkAt(clip, Math.max(th, t + A.hip), _t1);
    // (a body thrown flat, a flip: its turn is not round the vertical)
    // (… nor over what trunk.js makes of a turn right round)
    const up = this.leadK * smooth(0.55, 0.85, Math.cos(_t0[3]) * Math.cos(_t0[4])) * (own ? 1 - own.turn.w : 1);
    o.hy = up * soft(turnOf(_t1[0] - _t0[0]), A.most[0]);
    if (own) trunkAt(clip, tc, _t0);
    trunkAt(clip, Math.max(tc, t + A.chest), _t1);
    o.cy = up * soft(turnOf(_t1[1] - _t0[1]), A.most[1]);
    // (a drawn flip ends with its whole turn taken off between two frames: that is no lean)
    o.cp = up * soft(own ? turnOf(_t1[2] - _t0[2]) : _t1[2] - _t0[2], A.most[2]);
  }

  /** A new move (or none): its beats' times on the clip's own clock, before any hold shifts them. */
  _open(act) {
    this.act = act;
    this.tau = 0;
    if (!act) return;
    const n = Math.min(MAX, act.beats.length);
    for (let i = 0; i < n; i++) {
      const g = this.sig[i], x = act.beats[i];
      g.start = x.start;
      g.impact = x.impact;
      g.read = g.swept = false;
    }
  }

  /** The blow's beats: false once the move is spent and nothing is coming. */
  _chain(act, b, dt, held) {
    const C = BODY.chain, SP = BODY.spring, beats = act.beats, n = Math.min(MAX, beats.length), t = this.tau;
    // (held where it met him, a moment before its own time: it has struck, the move's own clock is past it)
    const clock = held ? act.t : t;
    let cur = n;
    for (let i = 0; i < n; i++) {
      if (clock < beats[i].impact - 1e-6) {
        cur = i;
        break;
      }
    }
    const last = cur - 1;
    // a blow the hero's guard threw back: the body goes with it
    if (b.back?.t > 0) {
      const i = act.striking ? beats.indexOf(act.striking) : last, g = this._big(this._read(act, i));
      if (g) {
        const R = C.rebound, k = g.size;
        this._go(SP.through, g.turn * R.hip * k, g.turn * R.chest * k, R.pitch * k, 0, R.sink * k, R.shift * k);
        this._hands(g, 1);
        this.strike = 1;
        this.now = 'rebound';
        return true;
      }
    }
    let from = -1; // when the last blow's follow-through is over
    if (last >= 0 && !beats[last].feint) {
      const next = cur < n ? beats[cur].impact - beats[last].impact : Infinity;
      const run = cur < n ? Math.min(C.through, (cued(beats[cur]) ? C.held.share : C.share) * next) : Math.max(C.through, fin(beats[last].F) + 0.06);
      from = beats[last].impact + run;
      if (t < from || held) {
        const g = this._big(this._read(act, last)), met = held || t - beats[last].impact < dt;
        if (met) {
          // the frame of the contact, and as long as it is held on what it struck: the weight behind it, the hand where it met it
          this._drive(g, SP.drive, true, true);
          this._hands(g, 1);
          if (this.pinR) settle(this.S.wR, 1);
          if (this.pinL) settle(this.S.wL, 1);
          this.strike = 1;
          this.keep = g.kick ? 0 : 1;
        } else {
          this.loose = g.kick ? 0 : 1;
          const T = C.carry, k = g.size, f = Math.max(0, g.down), r = Math.max(0, -g.down);
          this._go(SP.through, g.turn * T.hip * k * g.hip, g.turn * T.chest * k * g.chest,
            (T.pitch + f * C.fall.pitch + r * C.rise.pitch + g.fwd * C.out.pitch) * k * g.lean, g.turn * f * C.fall.roll * k,
            (T.sink + f * C.fall.sink + r * C.rise.sink) * k * g.low, (T.shift * Math.max(0.35, g.fwd) + g.fwd * C.out.shift) * k);
          this._hands(g, 0);
          this.strike = Math.max(0, this.strike - dt * 14);
        }
        this.now = met ? 'drive' : 'through';
        return true;
      }
    }
    if (cur >= n) return false;
    const x = beats[cur], g = this._big(this._read(act, cur));
    const open = Math.max(x.start, from), W = Math.max(0.05, x.impact - open);
    const lead = clamp(C.lead * W, C.leadS[0], C.leadS[1]), go = x.impact - lead;
    this.strike = smooth(x.impact - 0.11, x.impact - 0.01, t);
    this.toBlow = x.impact - t;
    if (!g.kick) this.keep = this.strike;
    // (how far the striking hand is still drawn back with the chest: all of `free` till he goes, none a moment before
    // the contact)
    const back = C.free * (1 - smooth(go - 0.02, x.impact - C.home, t));
    if (t >= go) {
      this._drive(g, SP.drive, true, t >= go + C.lag);
      this._hands(g, 1, back);
      this.now = 'drive';
      return true;
    }
    // the wind-up: away from the blow, and it keeps gathering until he goes
    // (a cue'd blow is read by a pose that is HELD, tellPose.js: he is in it as early as the move is, turns and leans no
    // further, and in a blue one he stands tall)
    const K = C.coil, tell = x.def?.tell, held0 = cued(x);
    const u = clamp((t - open) / Math.max(0.05, go - open), 0, 1), k0 = g.size * (1 + K.creep * u), k = held0 ? g.size * mix(C.held.size[2], 1, smooth(C.held.size[0], C.held.size[1], W)) : k0, f = Math.max(0, g.down), r = Math.max(0, -g.down);
    let how = SP.coil;
    if (held0) {
      how = _hold;
      how[0] = clamp(C.held.by / (C.held.u * W), SP.coil[0], C.held.most);
    }
    this._go(how, -g.turn * K.hip * k * g.hip, -g.turn * K.chest * k * g.chest,
      (K.pitch + f * C.fall.coilPitch + r * C.rise.coilPitch) * k, -g.turn * f * C.fall.roll * 0.6 * k,
      ((held0 && tell === 'blue' ? 0 : K.sink) + f * C.fall.coilSink + r * C.rise.coilSink) * k0, K.shift * Math.max(0.4, g.fwd) * k);
    this._hands(g, 1, back);
    this.now = 'coil';
    return true;
  }

  /** A kick is thrown off one leg: its own size of the body behind it. */
  _big(g) {
    if (g?.kick && this.how.kick) this.how = this.how.kick;
    return g;
  }

  /** Into the blow: the hips first, the chest `lag` after them. */
  _drive(g, how, hips, chest) {
    const D = BODY.chain.drive, S = this.S, k = g.size, X = this.how;
    if (hips) {
      aim(S.hy, g.turn * D.hip * k * g.hip * X.turn, how);
      aim(S.sink, D.sink * k * X.sink, how);
      aim(S.shift, D.shift * Math.max(0.35, g.fwd) * k * X.shift, how);
    }
    if (chest) {
      aim(S.cy, g.turn * D.chest * k * g.chest * X.turn, how);
      aim(S.cp, D.pitch * k * X.lean, how);
      aim(S.cr, 0, how);
    }
  }

  _go(how, hy, cy, cp, cr, sink, shift) {
    const S = this.S, X = this.how;
    aim(S.hy, hy * X.turn, how);
    aim(S.cy, cy * X.turn, how);
    aim(S.cp, cp * X.lean, how);
    aim(S.cr, cr * X.lean, how);
    aim(S.sink, sink * X.sink, how);
    aim(S.shift, shift * X.shift, how);
  }

  /** The striking hand (both, on one hilt) on the clip's own path (k 1), or let go with the chest (0). `back` 0..1:
   *  how much of the way it is still drawn back with the chest (the wind-up). */
  _hands(g, k, back = 0) {
    const S = this.S, pin = BODY.spring.pin;
    this.hitR = this.both || g.right;
    this.hitL = this.both || g.left;
    this.pinR = k > 0 && this.hitR;
    this.pinL = k > 0 && this.hitL;
    this.back = back;
    // (the other hand trails the chest: half on its own path)
    aim(S.wR, this.pinR ? 1 : k > 0 ? BODY.chain.trail : 0, pin);
    aim(S.wL, this.pinL ? 1 : k > 0 ? BODY.chain.trail : 0, pin);
    if (k > 0 && g.kick) aim(S[g.kick], 1, pin);
  }

  /** What blow beat i of the move is, read off its clip once: which way its striker goes round him (`turn`), how
   *  much of it goes straight out (`fwd`) and falls (`down`), and how big the body's share of it is (`size`). */
  _read(act, i) {
    const g = this.sig[i], x = act.beats[i], C = BODY.chain;
    if (!g || !x) return null;
    if (g.read) return g;
    g.read = true;
    g.turn = g.fwd = g.down = g.size = 0;
    g.hip = g.chest = g.lean = g.low = 1;
    g.left = false;
    g.right = true;
    g.kick = '';
    const clip = act.clip, D = x.def ?? {};
    if (!clip?.kit?.evalClip) return g;
    const part = typeof D.part === 'string' ? D.part : '';
    const tip = Math.max(0, Math.min(1.1, fin(this.d.kit.blade?.tip) - 0.12)), tc = g.impact, h = 0.05;
    const speed = (who, l) => {
      strikerAt(clip, tc - h, who, l, _a);
      strikerAt(clip, tc + 0.008, who, l, _b);
      return _v.subVectors(_b, _a).length() / (h + 0.008);
    };
    // who strikes: the part the move names, else the fastest thing on him at the contact
    let who = /foot|knee|shin|calf/i.test(part) ? (/L$/.test(part) ? 'FL' : 'FR') : /L$/.test(part) ? 'L' : 'R';
    const vR = speed('R', tip), vL = speed('L', 0), fr = speed('FR', 0), up = _b.y, fl = speed('FL', 0), upL = _b.y;
    if (!part || /feet|tip|hand|off|hilt|palms|eyes|shoulder/i.test(part)) {
      if (Math.max(fr, fl) > 2.5 && Math.max(fr > fl ? up : upL, 0) > KICK && Math.max(fr, fl) > Math.max(vR * (tip > 0.4 ? 0.6 : 1), vL)) who = fr > fl ? 'FR' : 'FL';
      else if (vL > vR * 1.3 && tip < 0.4) who = 'L';
    }
    if (part === 'off') who = 'L';
    const v = speed(who, who === 'R' ? tip : 0);
    _dir.copy(_v).normalize(); // (the way it goes)
    evalTurn(clip, x, g, this.own);
    if (!(v > 0.05)) return g;
    const r = Math.hypot(_b.x, _b.z) || 1e-3, vx = _v.x / (h + 0.008), vy = _v.y / (h + 0.008), vz = _v.z / (h + 0.008);
    const out = Math.max(0, (vx * _b.x + vz * _b.z) / r) / v, round = (_b.z * vx - _b.x * vz) / r / v;
    g.fwd = clamp(out, 0, 1);
    g.down = clamp(-vy / v, -1, 1);
    g.kick = who === 'FR' || who === 'FL' ? who : '';
    // both hands on the blow: a grip, two palms, two blades swung as one (not a fist, which the move names by its side).
    // The other one goes out with it: one pulled back to the hip as this one goes out, or held behind him, is not on it,
    // whatever the move calls the part
    const grip = _pose[P.twoHand] > 0.5, one = /[a-z][RL]$/.test(part);
    const goes = (hand) => speed(hand, 0) > 2.5 && _v.dot(_dir) / (h + 0.008) > C.pair * v;
    g.right = who === 'R' || part === 'feet' || grip || (part === 'palms' && goes('R'));
    g.left = who === 'L' || grip || (!one && goes('L'));
    // (a blow of one side turns him by that side; of two palms, of both feet, by its own way round him)
    const side = who === 'L' || who === 'FL' ? -1 : 1, two = part === 'feet' || (part === 'palms' && g.left && g.right);
    g.turn = clamp(round + (two ? 0 : side * g.fwd * 0.85), -1, 1);
    // how much of a turn the clip has of its own, the way of the blow
    const own = this.own, L = C.least;
    g.hip = mix(1, L, clamp((Math.sign(g.turn) * own[0]) / C.whole[0], 0, 1));
    g.chest = mix(1, L, clamp((Math.sign(g.turn) * own[1]) / C.whole[1], 0, 1));
    g.lean = mix(1, L, clamp(own[2] / C.whole[2], 0, 1));
    g.low = mix(1, L, clamp(own[3] / C.whole[3], 0, 1));
    const W = Math.max(0, g.impact - g.start);
    g.size = this.k * mix(C.size[2], 1, smooth(C.size[0], C.size[1], W)) * smooth(C.speed[0], C.speed[1], v)
      * (D.clip ? C.clip : 1) * (D.quick || act.def?.quick || act.def?.streak ? C.quick : 1) * (D.tell && D.tell !== 'normal' ? C.heavy : 1) * (x.feint ? C.feint : 1);
    return g;
  }

  // ---------------------------------------------------------------- the joints
  /** A pose that is looked at, not lived (duelist._poseAt: the contact to come): his feet stay as they are over it, or a
   *  heel still up over his head would be set down for that look, where it is going to land. True when it kept them. */
  keepFeet() {
    const A = this.d.anim;
    if (!strikeSteps() || !A.feet) return false;
    this._swing(); // (at the moment looked at)
    for (let i = 0; i < 2; i++) Object.assign(this.kept[i], A.feet[i]);
    this.cool = A.stepCool;
    return true;
  }

  giveFeet() {
    const A = this.d.anim;
    for (let i = 0; i < 2; i++) Object.assign(A.feet[i], this.kept[i]);
    A.stepCool = this.cool;
  }

  /** The same for a whole body only looked at, a moment ahead of the blow (duelist._reachStep): what the frame drawn last
   *  left behind for the next one stays as it was. (Without it the elbows, the knees and the hand on the hilt went over to
   *  the contact's sides in one frame, 0.14 s before every close blow, and the cloth and the hair were thrown there.) */
  keepMind() {
    if (!bodyPieces().any) return false;
    (this.mind ??= new Mind(this.d.anim)).keep();
    return true;
  }

  giveMind() {
    this.mind.give();
  }

  /** The joints apply() turned, back as the animator left them. */
  restore() {
    if (!this.turned) return;
    this.turned = false;
    const r = this.d.rig, s = this.sv;
    put(r.body, s.body);
    put(r.pelvis, s.pelvis);
    put(r.spine, s.spine);
    put(r.chest, s.chest);
    put(r.head, s.head);
    put(r.sword, s.sword);
    for (const k of SIDES) {
      const A = k === 'R' ? s.armR : s.armL, G = k === 'R' ? s.legR : s.legL;
      put(r.arms[k].upper, A[0]);
      put(r.arms[k].fore, A[1]);
      put(r.legs[k].thigh, G[0]);
      put(r.legs[k].shin, G[1]);
      put(r.legs[k].foot, G[2]);
    }
    for (let i = 0; i < this.kids.length; i++) put(this.kids[i], this.kidSave[i]);
    this.kids.length = 0;
  }

  _pose(exact) {
    const r = this.d.rig, S = this.S, L = BODY.limit, H = BODY.hold, s = this.sv;
    this.exact = exact;
    if (!r?.body || !r.chest || !r.legs?.R || !r.arms?.R) return;
    if (this.turned) this.restore();
    const all = this.kids;
    // the breath on top of the springs: 0 as it starts, down and forward as he lets it out
    const br = 0.5 - 0.5 * Math.cos(this.ph), kS = this.stand * this.k, kH = this.spent;
    this._look();
    const ah = this.ah, lim = this.lim, again = !exact && !(lim.dt > 0); // (`again`: the frame he is drawn in, posed once more)
    const sink = S.sink.x + br * (kS * H.breath.sink + kH * H.spent.sink) + kH * H.spent.slump[0] - (exact ? 0 : this._skip());
    const pitch = S.cp.x + br * (kS * H.breath.pitch + kH * H.spent.pitch) + kH * H.spent.slump[1] + ah.cp;
    const wR = exact && this.hitR ? 1 : clamp(S.wR.x, 0, 1) * (this.pinR ? 1 - this.back : 1), feet = this.w;
    feet.FR = clamp(S.FR.x, 0, 1);
    feet.FL = clamp(S.FL.x, 0, 1);
    // (one hilt in two hands: they go together)
    const two = clamp(fin(this.d.anim.cur?.[P.twoHand]), 0, 1);
    const l0 = clamp(S.wL.x, 0, 1) * (this.pinL ? 1 - this.back : 1);
    const wL = exact && this.hitL ? 1 : two > 0.02 ? mix(l0, wR, smooth(0, 0.6, two)) : l0;
    // (a blade whose point is on the hero stays on him while the body winds up behind it: a thrust is read by it)
    const C = BODY.chain.aim;
    this.aim = smooth(C[0], C[1], _v.set(0, 0, 1).applyQuaternion(r.sword.quaternion).applyQuaternion(r.body.quaternion).z);
    const both = (this.hilt = smooth(0, 0.6, two));
    this.slip.set(0, 0, 0);
    this.dW.identity();
    // the pose as made
    const A = this.B0, bq = this.bq.copy(r.body.quaternion), inv = _inv.copy(bq).invert();
    this.up.copy(UP).applyQuaternion(inv);
    A.P.copy(r.pelvis.position);
    A.p.copy(r.pelvis.quaternion);
    A.s.copy(A.p).multiply(r.spine.quaternion);
    A.S.copy(r.spine.position).applyQuaternion(A.p).add(A.P);
    A.c.copy(A.s).multiply(r.chest.quaternion);
    A.C.copy(r.chest.position).applyQuaternion(A.s).add(A.S);
    const M = this.limb;
    this._read0(M.R, r.arms.R.upper, r.arms.R.fore, DIM.upperArm, DIM.foreArm, A.C, A.c);
    this._read0(M.L, r.arms.L.upper, r.arms.L.fore, DIM.upperArm, DIM.foreArm, A.C, A.c);
    this._read0(M.FR, r.legs.R.thigh, r.legs.R.shin, DIM.thigh, DIM.shin, A.P, A.p);
    this._read0(M.FL, r.legs.L.thigh, r.legs.L.shin, DIM.thigh, DIM.shin, A.P, A.p);
    if (!Number.isFinite(M.R.H.x + M.L.H.x + M.FR.H.x + M.FL.H.x + sink + pitch)) return;
    // a foot the planner has standing: at its spot, not where a leg too short for it was left (`ground`; not where
    // something else has drawn that leg since, a model's own clip. On the body he is drawn with, nor where that one only passes
    // the spot, looking elsewhere: its foot was wrung round to the planner's heading for as long)
    for (let i = 0; i < 2; i++) {
      const m = M[FEET[i]], F = this.d.anim.feet[i], c = this.d.anim.cur, o = i ? P.lF : P.rF;
      m.plant = this.stood && F.init && F.lock;
      if (!m.plant) continue;
      _v.set(c[o], c[o + 1], c[o + 2]).sub(r.body.position).applyQuaternion(inv);
      const hip = _a.copy((i ? r.legs.L : r.legs.R).thigh.position).applyQuaternion(A.p).add(A.P), l = _v.distanceTo(hip);
      _b.subVectors(_v, hip).multiplyScalar(Math.min(1, LEG / Math.max(1e-4, l))).add(hip);
      if (!(_b.distanceTo(m.H) < 0.06) || (this.d.anim.pieces?.any && this.d.anim.clipLegs > 0.5 && this._wrung(i ? r.legs.L : r.legs.R, i, bq) > 0.25)) m.plant = false;
      else if (l > LEG_NEAR) m.H.copy(_v); // (else: under him already, as near as its knee folds: where it is drawn)
    }
    // behind the root's heading, all of him but his feet: they stand where they stand (the foot planner has turned the
    // spots they step to, pilot.turnLag). The hips a little more of it, the head less
    const lag = exact ? 0 : this.trail.y, tr = BODY.turn;
    this.sole.identity();
    if (lag) {
      _was.copy(bq);
      _q.setFromAxisAngle(UP, lag * tr.chest);
      bq.premultiply(_q);
      inv.copy(bq).invert();
      _bp.copy(r.body.position).applyQuaternion(_q);
      for (const k of FEET) M[k].H.applyQuaternion(_was).add(r.body.position).sub(_bp).applyQuaternion(inv);
      this.sole.copy(inv).multiply(_was);
    }
    this.sh0.copy(r.arms.R.upper.position).applyQuaternion(A.c).add(A.C);
    _v.set(0, 0, Math.max(0, fin(this.d.kit.blade?.tip))).applyQuaternion(r.sword.quaternion).add(r.sword.position);
    this.low = Math.min(FLOOR, this._height(_v, bq, r));
    this.tip.subVectors(_v, this.sh0).applyQuaternion(bq);
    for (let i = 0; i < 2; i++) {
      const m = M[FEET[i]], c = this.d.anim.cur;
      m.D.copy(m.H);
      if (m.plant) {
        const by = c[P.yaw];
        m.Q.setFromAxisAngle(UP, by + clamp(turnOf(c[i ? P.lFy : P.rFy] - by), -1.2, 1.2)).premultiply(inv); // (as the animator turns it)
        // (the body he is drawn with: the heel only as far as it does come up, `_roll`. One out in front of him stays down, and
        // counted with its heel up his hips stood too high for it: the leg ran out and the foot was drawn in, up to 10 cm)
        let first = BODY.ground.first;
        if (sole) {
          _a.copy((i ? r.legs.L : r.legs.R).thigh.position).applyQuaternion(A.p).add(A.P).sub(m.H);
          first = Math.min(first, this._heelMost(_a, m.Q));
        }
        m.D.add(rolled(first, _v, i).applyQuaternion(m.Q));
      }
    }
    const go = this.d.hitReact?.reach;
    if (go) this.go.set(go[0], go[1], go[2]).applyQuaternion(inv);
    for (let i = 0; i < 2; i++) {
      const m = M[FEET[i]], leg = i ? r.legs.L : r.legs.R;
      m.y = _v.copy(m.H).applyQuaternion(bq).y + r.body.position.y;
      m.toe = this.stood ? stands(m.y) * feet[FEET[i]] : 0;
      if (!(m.toe > 0)) continue;
      m.F.set(0, 0, 1).applyQuaternion(this._sole(leg, _q));
      m.F.addScaledVector(this.up, -m.F.dot(this.up)).normalize();
      _a.copy(leg.thigh.position).applyQuaternion(A.p).add(A.P).add(this.go).sub(m.H);
      const along = _v.set(0, 0, 1).applyQuaternion(inv).dot(m.F), over = _a.dot(m.F);
      m.toe *= along > 0.3 ? (1 - smooth(-0.04, 0.12, over)) / Math.max(0.5, along) : 0;
      m.past = wall(over - overToe(_a.dot(this.up)), L.toeSoft);
    }
    let hy = clamp(S.hy.x + ah.hy + lag * (tr.hips - tr.chest), -L.turn, L.turn), cy = clamp(S.cy.x + ah.cy, -L.turn, L.turn);
    const T = this.T;
    // (a leg folded under him, a deep crouch, swings its knee round for every cm his hips move: they keep still over it)
    let fold = 1;
    for (const k of FEET) fold = Math.min(fold, 1 - feet[k] * (1 - kicks(M[k].y)) * (1 - smooth(L.fold[0], L.fold[1], M[k].l)));
    if (again) fold = lim.fold;
    else if (lim.dt > 0) lim.fold = fold = clamp(fold, lim.fold - L.ease * lim.dt, lim.fold + L.ease * lim.dt);
    // (his model's own walk, stand or attack goes over the legs after this: the hips give way to it, `d.bodyQuiet`)
    const own = fold * (1 - clamp(fin(this.d.bodyQuiet), 0, 1));
    hy *= own;
    {
      // the twist between the hips and the chest kept inside what a spine does, the clip's own counted: each gives half of
      // the way (hips that keep still over a folded leg none of it)
      const o = twistOf(_q.copy(A.p).invert().multiply(A.c)), x = cy - hy - clamp(cy - hy, Math.min(0, -L.twist - o), Math.max(0, L.twist - o));
      hy += x * 0.5 * own;
      cy -= x * (1 - 0.5 * own);
    }
    T.hy = hy;
    T.cy = cy;
    const X = this.how;
    T.cp = clamp(pitch, -X.tilt, X.tilt);
    T.cr = clamp(S.cr.x, -X.tilt, X.tilt);
    T.sink = clamp(sink, -X.drop, X.drop) * own;
    // (standing on both feet, no further out than over the ball of the front one and the heel of the other)
    let fore = X.far, aft = -X.far;
    if (M.FR.plant && M.FL.plant) {
      const zr = M.FR.H.z - A.P.z, zl = M.FL.H.z - A.P.z;
      fore = clamp(Math.max(zr, zl) + BODY.ground.ball[2], 0, X.far);
      aft = clamp(Math.min(zr, zl) - L.heel, -X.far, 0);
    }
    // (… nor further back than a leg out in front of him reaches its foot, his hips half way down to it: it was dragged in
    // as he wound up over the back one, and out again as he struck)
    for (const k of FEET) {
      const m = M[k];
      if (!m.plant) continue;
      _a.copy((k === 'FR' ? r.legs.R : r.legs.L).thigh.position).applyQuaternion(A.p).add(A.P).sub(m.H);
      const u = _a.dot(this.up) - T.sink - L.drop * 0.5, far = BODY.ground.leg * LEG;
      if (_a.z < 0) aft = clamp(-_a.z - Math.sqrt(Math.max(0, far * far - u * u - _a.x * _a.x)), aft, 0);
    }
    if (again) {
      fore = lim.fore;
      aft = lim.aft;
    } else if (lim.dt > 0) {
      const q = L.over * lim.dt;
      lim.fore = fore = clamp(fore, Math.min(lim.fore, X.far) - q, lim.fore + q);
      lim.aft = aft = clamp(aft, lim.aft - q, Math.max(lim.aft, -X.far) + q);
    }
    T.shift = clamp(S.shift.x, aft, fore) * own;
    this.aft = aft;
    this.fore = fore;
    this.hipP = BODY.hipPitch * own;
    // as much of it as the limbs allow: a hand kept on its path bounds what the shoulder may do, a kicking leg the
    // hips. What they allow is eased from frame to frame (`lim`), except at the contact, where the hand comes first
    const sure = exact || this.strike > 0.5, step = BODY.limit.ease * lim.dt;
    const bend = mix(L.bend[0], L.bend[1], exact ? 1 : this.strike), kick = mix(L.kick[0], L.kick[1], exact ? 1 : this.strike);
    this.gx = again ? lim.gx : 0;
    this.gz = again ? lim.gz : 0;
    // (drawn, in the air: the arm is as long as the move has it a little sooner, and the trunk comes back for it over the frames
    // that are left to the blow. Nothing up there pushes a body back in one: he hung, 13 to 29 cm of it, in the frame before he struck)
    const air = sole && this.aloft;
    this.arm = again ? 0 : exact ? 1 : air ? smooth(0, 0.5, this.keep) : this.keep;
    let fh = again ? lim.fh : 1;
    if (!again && !this._legsOk(T, 1, inv, bq, kick)) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 5; i++) {
        const m = (lo + hi) / 2;
        if (this._legsOk(T, m, inv, bq, kick)) lo = m;
        else hi = m;
      }
      fh = lo;
    }
    if (lim.dt > 0) fh = clamp(fh, sure ? 0 : lim.fh - step, lim.fh + step);
    let f = again ? lim.f : 1;
    this._place(T, fh, f, inv, bq, wR, wL);
    if (!again && !this._armsOk(r, wR, wL, bend, exact)) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 6; i++) {
        const m = (lo + hi) / 2;
        this._place(T, fh, m, inv, bq, wR, wL);
        if (this._armsOk(r, wR, wL, bend, exact)) lo = m;
        else hi = m;
      }
      f = lo;
    }
    if (lim.dt > 0) f = clamp(f, sure ? 0 : lim.f - step, lim.f + step);
    this._place(T, fh, f, inv, bq, wR, wL);
    this.fit = Math.min(f, fh);
    if (lim.dt > 0) {
      // (what the trunk stays back is eased too; the contact comes first)
      const x = this.gx - lim.gx, z = this.gz - lim.gz, by = Math.hypot(x, z), more = Math.hypot(this.gx, this.gz) > Math.hypot(lim.gx, lim.gz);
      const ease = L.backV[more ? 0 : 1] * lim.dt;
      const q = !(more && sure) ? ease : air ? Math.max(ease, (by * lim.dt) / Math.max(lim.dt, this.toBlow)) : Infinity;
      if (by > q) {
        this.gx = lim.gx + (x * q) / by;
        this.gz = lim.gz + (z * q) / by;
        this._trunk(T, fh, f, inv, bq);
      }
      lim.gx = this.gx;
      lim.gz = this.gz;
      lim.fh = fh;
      lim.f = f;
      lim.drop = this.drop;
      lim.y = this._tall();
      lim.toe = this.toe;
    }
    const O = this.B1;
    if (!Number.isFinite(O.P.x + O.P.y + O.p.w + O.s.w + O.c.w + O.C.x + O.C.y + O.C.z)) return;

    // ---- write it (everything above only read)
    this.turned = true;
    keep(r.body, s.body);
    if (lag) {
      r.body.position.copy(_bp);
      r.body.quaternion.copy(bq);
    }
    keep(r.pelvis, s.pelvis);
    keep(r.spine, s.spine);
    keep(r.chest, s.chest);
    keep(r.head, s.head);
    r.pelvis.position.copy(O.P);
    r.pelvis.quaternion.copy(O.p);
    r.spine.quaternion.copy(O.p).invert().multiply(O.s);
    r.chest.quaternion.copy(O.s).invert().multiply(O.c);
    // the head: his eyes stay on the hero, a little of the chest's turn in it
    _q.copy(A.c).multiply(r.head.quaternion);
    _q2.identity().slerp(this.dC, BODY.head).multiply(_q);
    if (lag) _q2.premultiply(_q.setFromAxisAngle(this.up, -lag * (tr.chest - tr.head)));
    r.head.quaternion.copy(O.c).invert().multiply(_q2);
    {
      // (as far round as a neck goes; past that the head comes with the chest)
      const t = twistOf(r.head.quaternion), most = Math.max(L.neck, Math.abs(twistOf(s.head.q)));
      if (Math.abs(t) > most) r.head.quaternion.multiply(_q.setFromAxisAngle(UP, clamp(t, -most, most) - t));
    }
    // the arms and what they hold
    keep(r.sword, s.sword);
    this._arm(r.arms.R, M.R, s.armR, wR, this.hitR ? this.loose : 0);
    this.slip.copy(_miss).multiplyScalar(both);
    this._carry(r.sword, wR, this.aim, true);
    this._wrist(r.arms.R, s.armR, r.sword, s.sword);
    // (the other hand on that hilt stays on it: it keeps as much of the clip's path as the blade does)
    const w2 = mix(wL, wR, both);
    this._arm(r.arms.L, M.L, s.armL, w2, this.hitL ? this.loose * (1 - both) : 0);
    _miss.add(this.slip);
    all.length = 0;
    const ch = r.body.children;
    for (let i = 0; i < ch.length; i++) {
      const c = ch[i];
      if (c === r.pelvis || c === r.sword || !c.visible) continue;
      const n = all.length;
      this.kidSave[n] ??= joint(); // (grows to the number of carried parts once)
      keep(c, this.kidSave[n]);
      all.push(c);
      this._carry(c, w2);
    }
    this._leg(r.legs.R, M.FR, s.legR, feet.FR, 'FR');
    this._leg(r.legs.L, M.FL, s.legL, feet.FL, 'FL');
    this._apart(r.legs, s);
  }

  /** Two thighs his hips, turning over his feet, have brought into each other: no nearer than `limit.apart` m, or than the move
   *  has them. Each knee swings out round its own leg (hip to ankle: the foot stays, its sole as it was). */
  _apart(legs, s) {
    const R = legs.R, L = legs.L;
    thighOf(R.thigh.position, s.legR[0].q, _el, _wr);
    thighOf(L.thigh.position, s.legL[0].q, _hp, _kn);
    const least = Math.min(BODY.limit.apart, between(_el, _wr, _hp, _kn));
    _was0.copy(_n);
    for (let i = 0; i < 3; i++) {
      thighOf(R.thigh.position, R.thigh.quaternion, _el, _wr);
      thighOf(L.thigh.position, L.thigh.quaternion, _hp, _kn);
      const x = least - between(_el, _wr, _hp, _kn);
      if (!(x > 1e-3)) return;
      _n.addScaledVector(_was0, 0.5).normalize(); // (from the left one to the right one)
      for (const leg of [R, L]) {
        const S = leg.thigh.position, way = leg === R ? 1 : -1;
        _a.set(0, -DIM.shin, 0).applyQuaternion(leg.shin.quaternion);
        _a.y -= DIM.thigh;
        if (!(_a.applyQuaternion(leg.thigh.quaternion).lengthSq() > 1e-6)) continue;
        _a.normalize(); // hip to ankle
        _b.copy(leg === R ? _wr : _kn).sub(S);
        const go = _b.addScaledVector(_a, -_b.dot(_a)).crossVectors(_a, _b).dot(_n) * way;
        _qa.copy(leg.thigh.quaternion).multiply(leg.shin.quaternion).multiply(leg.foot.quaternion);
        leg.thigh.quaternion.premultiply(_q2.setFromAxisAngle(_a, clamp((x * 0.6 * go) / (go * go + 0.002), -0.3, 0.3)));
        leg.foot.quaternion.copy(_qb.copy(leg.thigh.quaternion).multiply(leg.shin.quaternion).invert().multiply(_qa));
      }
    }
  }

  /** How much higher the hips are on the way of a skip into a kick (m; step): none in a cue'd one, its pose is held. */
  _skip() {
    const R = this.lunge, F = R.on && R.hop && !(R.b && cued(R.b)) ? this.d.anim.feet[R.front] : null;
    return F && F.told && F.mode === 1 && !F.lock ? BODY.lunge.hop.up * Math.sin(Math.PI * clamp(F.s, 0, 1)) : 0;
  }

  /** A foot's sole as the animator set it, in body space (the trail taken out: a standing foot does not turn). */
  _sole(leg, out) {
    return out.copy(this.B0.p).multiply(leg.thigh.quaternion).multiply(leg.shin.quaternion).multiply(leg.foot.quaternion).premultiply(this.sole);
  }

  /** How far (rad) foot `i` as it is drawn looks from where the animator has it (m.Q in _pose). */
  _wrung(leg, i, bq) {
    const c = this.d.anim.cur, by = c[P.yaw], q = _q.copy(this.B0.p).multiply(leg.thigh.quaternion).multiply(leg.shin.quaternion).multiply(leg.foot.quaternion);
    return Math.abs(turnOf(headingOf(q, bq) - by - clamp(turnOf(c[i ? P.lFy : P.rFy] - by), -1.2, 1.2)));
  }

  /** `ground`: ankle `at` and sole `q` (body space) of a standing foot rolled up onto its ball as far as its leg needs,
   *  and as far as its ankle would bend too much with the heel down (`to`: where its knee goes); the toe is dragged after
   *  him past that. A foot just picked up comes level again on its way. */
  _roll(k, m, at, q, to) {
    const G = BODY.ground, most = G.leg * LEG, hip = this._root(k, _a).add(this.go), dt = this.lim.dt, foot = k === 'FL' ? 1 : 0; // (where the contact takes it)
    // (the clip's own sole may point its toes up or into the floor: standing, it lies on it)
    if (dt > 0) m.flat = m.plant ? Math.min(1, m.flat + G.flat * dt) : 0;
    if (m.plant) {
      q.slerp(m.Q, m.flat);
      // … and his hips turning over it take it round on its ball before the leg is twisted further than a hip goes
      // (or than the move itself has it: the clip's own way for that foot, `out`, and the foot he stands on, `now`, both. The
      // second alone let Tian Lei and Xin Yi kick on toes their hips had wound 52 degrees in)
      const side = k === 'FL' ? 1 : -1, y = headingOf(q, this.bq), own = fin(this.d.anim.feet[side > 0 ? 1 : 0].out), now = turnOf(y - headingOf(this.B0.p, this.bq)) * side, out = turnOf(y - headingOf(this.B1.p, this.bq)) * side;
      const over = out - clamp(out, Math.min(-G.inn, Math.max(own, now)), Math.max(G.out, Math.min(own, now)));
      if (over) {
        _b.set(0, 0, G.ball[2]).applyQuaternion(q);
        q.premultiply(_q2.setFromAxisAngle(this.up, -over * side));
        at.add(_b).sub(_b.set(0, 0, G.ball[2]).applyQuaternion(q));
      }
    }
    if (dt > 0) {
      let need = 0;
      // (`ahead`: it starts up before the leg runs out. The back foot of a lunge stays down as he strikes: he drives off a
      // straight leg)
      // (… of a foot behind him: one out in front has nothing to roll over, it slides back; until he is carried on over it
      // so low that its ankle bends too far: that heel comes up too)
      const drives = this.lunge.long && this.strike > 0 && k === FEET[1 - this.lunge.front] ? this.strike : 0, bends = G.ankle + G.drive * drives;
      const far = at.distanceTo(hip), top = this._heelMost(_v.subVectors(hip, at), q), more = m.plant && m.far > 0 ? clamp((far - m.far) / dt, 0, 3) * G.ahead * (1 - drives) : 0;
      m.far = m.plant ? far : 0;
      const bend = m.plant ? ankleOf(hip, at, to, q) : 0;
      if (m.plant && (far + more > most || bend > bends)) {
        let lo = 0, hi = Math.max(top, G.heel * smooth(bends, bends + 0.25, bend));
        for (let i = 0; i < 6; i++) {
          const h = (lo + hi) / 2;
          rolled(h, _b, foot).applyQuaternion(q).add(at);
          if (_b.distanceTo(hip) + more > most || ankleOf(hip, _b, to, q) - h > bends) lo = h;
          else hi = h;
        }
        need = hi;
      }
      m.heel = clamp(need, m.heel - G.down * dt, m.heel + G.up * dt);
      // (a leg already folded under him: no higher than leaves its knee as far open as a knee goes)
      const least = Math.min(LEG_NEAR, m.l);
      if (m.plant && m.heel > 0 && rolled(m.heel, _b, foot).applyQuaternion(q).add(at).distanceTo(hip) < least) {
        let lo = 0, hi = m.heel;
        for (let i = 0; i < 7; i++) {
          const h = (lo + hi) / 2;
          if (rolled(h, _b, foot).applyQuaternion(q).add(at).distanceTo(hip) < least) hi = h;
          else lo = h;
        }
        m.heel = lo;
      }
      if (m.heel < 1e-4) m.heel = 0;
    }
    if (m.heel) {
      // (drawn: a foot he has just picked up rolls of its own, with the clip and with its step, and what is left of the stand's heel comes
      // on top of it: no further than a foot stands on its toes. Past the plumb they pointed back, and the knee was 30 cm out for a frame)
      let h = m.heel;
      if (sole && !m.plant) h = Math.min(h, Math.max(0, G.heel - Math.asin(clamp(-_b.set(0, 0, 1).applyQuaternion(q).dot(this.up), -1, 1))));
      at.add(rolled(h, _b, foot).applyQuaternion(q));
      q.multiply(_q2.setFromAxisAngle(_x, h));
    }
    if (!m.plant) return;
    // (drawn: a leg all but straight for the moment his hips are on their way down to it, before the foot gives)
    const end = sole ? BODY.ground.last * LEG : most;
    const up = _b.subVectors(at, hip).dot(this.up), side = _b.addScaledVector(this.up, -up).length(), far = Math.sqrt(Math.max(0, end * end - up * up));
    if (!(side > far)) return;
    at.addScaledVector(_b, far / side - 1);
    if (sole && dt > 0 && !this.exact) this._drawnIn(k, _b.multiplyScalar(far / side - 1));
  }

  /** A foot his leg ran out on was drawn in by `by` (body space): there it stands from now on. (Its spot left where it was, it
   *  slid in as he wound up and out again as he struck.) */
  _drawnIn(k, by) {
    const d = this.d, F = d.anim.feet[k === 'FL' ? 1 : 0], HS = d.drawScale, c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    by.applyQuaternion(this.bq);
    if (!F.lock || !Number.isFinite(by.x + by.z)) return;
    F.wx += HS * (by.x * c + by.z * s);
    F.wz += HS * (by.z * c - by.x * s);
  }

  /** How far the heel of a standing foot with sole `q` may come up (rad), its hip `to` it (body space): far behind him, or
   *  under a leg he stands tall on; one out in front has nothing to roll over. */
  _heelMost(to, q) {
    const G = BODY.ground, up = to.dot(this.up);
    _w.copy(to).addScaledVector(this.up, -up);
    const lead = _b.set(0, 0, 1).applyQuaternion(q).dot(_w), tall = smooth(G.tall[0], G.tall[1], up / (G.leg * LEG));
    return Math.max(G.heel * smooth(-0.04, 0.12, lead), G.toes * tall);
  }

  _height(v, bq, r) {
    return _w.copy(v).applyQuaternion(bq).y + r.body.position.y;
  }

  /** A limb as the clip has it: its end in its root's own frame (E), in body space (H), its reach (l). */
  _read0(m, upper, fore, a, b, C, c) {
    m.E.set(0, -b, 0).applyQuaternion(fore.quaternion);
    m.E.y -= a;
    m.E.applyQuaternion(upper.quaternion);
    m.l = m.E.length();
    m.E.add(upper.position);
    m.H.copy(m.E).applyQuaternion(c).add(C);
  }

  /** The hips at `kt` of their turn and `km` of their lean, drop and shift (body space, B1.P / B1.p), lower still where
   *  a standing leg would not reach its foot, and no further over a foot in front of him than its ankle bends with the heel
   *  down (no less far than the clip has him), the way the contact carries him counted in. */
  _hips(T, kt, km, inv, bq) {
    const O = this.B1, A = this.B0, L = BODY.limit;
    _q.setFromAxisAngle(UP, T.hy * kt).multiply(_q2.setFromAxisAngle(_x, T.cp * km * this.hipP));
    O.p.copy(inv).multiply(_q).multiply(bq).multiply(A.p);
    O.P.set(this.gx, -T.sink * km, T.shift * km + this.gz).applyQuaternion(inv).add(A.P);
    let drop = 0;
    for (const k of FEET) {
      const m = this.limb[k], w = this.w[k] * stands(m.y);
      if (w < 0.02) continue;
      this._root(k, _v).sub(m.D);
      const l = sole && m.plant ? BODY.ground.leg * LEG : Math.max(L.leg * LEG, m.plant ? 0 : m.l), up = _v.dot(this.up), side = Math.max(0, _v.lengthSq() - up * up);
      const need = (up - Math.sqrt(Math.max(0, l * l - side))) * w;
      if (need > drop) drop = need;
    }
    // (drawn: what the wind-up raises him by is no part of `L.drop`: he does not rise off a foot that stands)
    const was = this.lim.drop, h = this.lim.dt * L.dropV, most = L.drop + (sole ? Math.max(0, -T.sink * km) : 0);
    // (… nor does he come up faster than they let him: as far as the clip has him rise in this frame it may be held back)
    const rise = sole && h > 0 ? clamp(this._tall() - this.lim.y, 0, most) : 0;
    this.drop = h > 0 ? clamp(Math.min(drop, most), was - h * 0.6, was + h + rise) : was;
    if (this.drop > 0) O.P.addScaledVector(this.up, -this.drop);
    let past = 0;
    for (const k of FEET) {
      const m = this.limb[k];
      if (!(m.toe > 0)) continue;
      this._root(k, _v).add(this.go).sub(m.H);
      past = Math.max(past, m.toe * (wall(_v.dot(m.F) - overToe(_v.dot(this.up)), L.toeSoft) - m.past));
    }
    const at = this.lim.toe;
    this.toe = h > 0 ? clamp(past, at - this.lim.dt * L.toeV[1], at + this.lim.dt * L.toeV[0]) : at;
    if (this.toe > 0) O.P.add(_v.set(0, 0, -this.toe).applyQuaternion(inv));
  }

  /** How high his hips are as the clip has them (m over his root). */
  _tall() {
    return this.d.rig.body.position.y + this.B0.P.dot(this.up);
  }

  /** A leg's hip joint in body space, the hips as B1 has them. */
  _root(k, out) {
    const r = this.d.rig;
    return out.copy((k === 'FR' ? r.legs.R : r.legs.L).thigh.position).applyQuaternion(this.B1.p).add(this.B1.P);
  }

  /** Does a kicking leg keep its line with the hips at fh? (A foot on the ground asks nothing: the hips drop to it.) */
  _legsOk(T, fh, inv, bq, bend) {
    const M = this.limb, w = this.w;
    if (!(kicks(M.FR.y) * w.FR > 0.01) && !(kicks(M.FL.y) * w.FL > 0.01)) return true;
    this._hips(T, fh, fh, inv, bq);
    for (const k of FEET) {
      const m = M[k], g = 1 - kicks(m.y);
      if (g > 0.99 || w[k] < 0.02) continue;
      _w.copy(m.E).applyQuaternion(this.B1.p).add(this.B1.P).lerp(m.H, w[k]);
      if (!gives(this._root(k, _v).distanceTo(_w), m.l, DIM.thigh, DIM.shin, bend + g * 1.5, Math.max(BODY.limit.leg * LEG, m.l) + g * 0.12)) return false;
    }
    return true;
  }

  /** The whole trunk (_trunk), an arm behind the hand that strikes. */
  _place(T, fh, f, inv, bq, wR, wL) {
    const arm = this.arm > 0.01, shift = T.shift * Math.min(fh, f);
    if (arm) this.gx = this.gz = 0;
    this._trunk(T, fh, f, inv, bq);
    // (twice: how high his legs let his hips stand goes with where they are)
    for (let i = 0; i < 2 && arm && this._behind(shift, wR, wL, bq); i++) this._trunk(T, fh, f, inv, bq);
  }

  /** The arm that strikes is as long at the contact as the move has it. His body comes up behind a hand that is held to its
   *  path, and the elbow folded (a straight punch landed 10 - 20 degrees more bent than the move's own): the trunk stays
   *  back over the floor instead, by as much as leaves that elbow no more than `limit.long` rad further bent, or comes after
   *  a hand his turn would leave out of its reach (`gx`, `gz`). True when it moved. */
  _behind(shift, wR, wL, bq) {
    const r = this.d.rig, more = this._folds(), x0 = this.gx, z0 = this.gz;
    for (const k of SIDES) {
      const right = k === 'R';
      if (!(right ? this.hitR : this.hitL)) continue;
      const m = this.limb[k];
      _v.copy(r.arms[k].upper.position).applyQuaternion(this.B1.c).add(this.B1.C);
      this._hand(m, right ? wR : wL, _w).sub(_v).applyQuaternion(bq); // from the shoulder to the hand, level
      _w.x -= this.gx - x0;
      _w.z -= this.gz - z0;
      const x = ahead(_w, armAt(m.l, more), _off) || -after(_w, Math.max(BODY.limit.arm * ARM, m.l), _off);
      if (!x) continue;
      this.gx -= _off.x * x;
      this.gz -= _off.z * x;
    }
    // (no further than this, nor than his feet let him)
    const l = Math.hypot(this.gx, this.gz), k = l > BODY.limit.back ? BODY.limit.back / l : 1;
    this.gx *= k;
    this.gz = clamp(this.gz * k, Math.min(0, this.aft - shift), Math.max(0, this.fore - shift));
    return Math.abs(this.gx - x0) + Math.abs(this.gz - z0) > 1e-4;
  }

  /** How much further bent than the move has it the elbow that strikes may be in this pose (rad). */
  _folds() {
    return mix(BODY.limit.bend[0], BODY.limit.long, this.arm);
  }

  /** The trunk: the hips at fh, the chest at f (body space, B1). The shoulders ride on the hips' drop and shift, so those
   *  give way with the chest; the hips' turn does not reach them. */
  _trunk(T, fh, f, inv, bq) {
    const O = this.B1, A = this.B0, r = this.d.rig;
    this._hips(T, fh, Math.min(fh, f), inv, bq);
    _qa.setFromAxisAngle(UP, T.cy * f).multiply(_q2.setFromAxisAngle(_x, T.cp * f)).multiply(_q2.setFromAxisAngle(_z, T.cr * f));
    this.dC.copy(inv).multiply(_qa).multiply(bq); // the chest's turn, body space
    _qb.copy(O.p).multiply(_q2.copy(A.p).invert()); // the hips'
    _qb.slerp(this.dC, 0.5);
    O.s.copy(_qb).multiply(A.s); // the spine half way between them
    O.S.copy(r.spine.position).applyQuaternion(O.p).add(O.P);
    O.c.copy(this.dC).multiply(A.c);
    O.C.copy(r.chest.position).applyQuaternion(O.s).add(O.S);
    this._swordArm(T, f, inv, bq, r);
  }

  /** The turn the sword arm makes, the hand and the blade with it, about the shoulder (`dA`, body space): the chest's. Where
   *  his lean would put the blade's point into the floor it takes less of that lean, and what is still missing is lifted at
   *  the shoulder: the elbow and the wrist stay as the move has them. (The hand held to its own path for it, his body coming
   *  down behind it, folded the elbow and bent the wrist up to 100 degrees.) */
  _swordArm(T, f, inv, bq, r) {
    const O = this.B1, g = this.tip;
    this.sh1.copy(r.arms.R.upper.position).applyQuaternion(O.c).add(O.C);
    this.dA.copy(this.dC);
    const h = this._height(this.sh1, bq, r) - this.low; // how far under the shoulder the point may be
    _qa.setFromAxisAngle(_x, T.cp * f).multiply(_q2.setFromAxisAngle(_z, T.cr * f)); // his lean without his turn
    const y1 = h + _v.copy(g).applyQuaternion(_qa).y, y0 = h + g.y, by = y0 - y1; // … and how much deeper that puts it
    if (sole) {
      // (the drawn body's: a low sweep comes round from behind him, where his lean lifts the point, to before him, where it digs it in.
      // The lean goes out of the arm over that way; at the floor it went out in one frame, the hand 36 cm on)
      const low = Math.max(0, y0), W = BODY.round, room = smooth(0, 0.12, low) * (by > low ? low / by : 1);
      const k = 1 - (1 - room) * smooth(-W, W, by - low);
      if (!(y1 < 0) && k > 0.999) return;
      _q.identity().slerp(_qa, k);
    } else {
      if (!(y1 < 0)) return;
      _q.identity().slerp(_qa, Math.max(by > 1e-6 ? clamp(y0 / by, 0, 1) : 1, 1 - smooth(0, 0.12, by)));
    }
    _v.copy(g).applyQuaternion(_q);
    const l = _v.length(), more = l > 1e-4 ? Math.asin(clamp(-h / l, -1, 1)) - Math.asin(clamp(_v.y / l, -1, 1)) : 0;
    if (more > 0) _q.premultiply(_q2.setFromAxisAngle(_w.set(-_v.z - 0.02, 0, _v.x).normalize(), more));
    this.dA.copy(inv).multiply(_q2.setFromAxisAngle(UP, T.cy * f)).multiply(_q).multiply(bq);
  }

  /** Where a hand goes: from its place on the clip (w 1) to its place on the turned chest (0); body space. */
  _hand(m, w, out) {
    const R = this.limb.R;
    if (m === R) out.subVectors(m.H, this.sh0).applyQuaternion(this.dA).add(this.sh1).lerp(m.H, w);
    else {
      out.copy(m.E).applyQuaternion(this.B1.c).add(this.B1.C).lerp(m.H, w);
      // (the other hand on the hilt goes where the hilt does)
      if (this.hilt > 0.01 && w < 1) out.lerp(this._hand(R, w, _off).add(_off2.subVectors(m.H, R.H).applyQuaternion(this._with(w)).applyQuaternion(this.dW)), this.hilt);
    }
    const k = this._pocket(m);
    if (k > 0) out.lerp(_off3.subVectors(m.H, this.B0.P).applyQuaternion(_q2.copy(this.B0.p).invert()).applyQuaternion(this.B1.p).add(this.B1.P), k);
    return out;
  }

  /** How far that hand is in his pocket (0..1; Bai Wuji, `pilot.wjPin`): there it goes with his hips. */
  _pocket(m) {
    const pin = this.d.pilot?.wjPin;
    return pin ? clamp(fin(m === this.limb.R ? pin.R : pin.L), 0, 1) : 0;
  }

  /** The turn the blade makes with its arm: none on the clip's own path (w 1), none while its point is on the hero. */
  _with(w) {
    return _qo.identity().slerp(this.dA, (1 - w) * (1 - this.aim));
  }

  _armsOk(r, wR, wL, bend, exact) {
    for (const k of SIDES) {
      const right = k === 'R';
      if (!(right ? (exact ? this.hitR : this.pinR) : exact ? this.hitL : this.pinL)) continue;
      const m = this.limb[k];
      _v.copy(r.arms[k].upper.position).applyQuaternion(this.B1.c).add(this.B1.C);
      // (3 mm short of its hand is nothing to see, _arm: it is no reason to leave the blow without its body)
      if (!gives(this._hand(m, right ? wR : wL, _w).distanceTo(_v), m.l, DIM.upperArm, DIM.foreArm, bend, Math.max(BODY.limit.arm * ARM, m.l) + 0.003, this._folds() + 0.03)) return false;
    }
    return true;
  }

  /** An arm solved again to its hand (nothing to do where the hand goes with the chest). `_miss`: how far from its place
   *  the arm leaves the hand (body space): what it holds goes with it. `loose` 0..1: it has struck, and his body comes up
   *  behind it: it goes on ahead of him, the arm as long as the move has it. */
  _arm(arm, m, sv, w, loose = 0) {
    keep(arm.upper, sv[0]);
    keep(arm.fore, sv[1]);
    _miss.set(0, 0, 0);
    const O = this.B1, A = this.B0, S = arm.upper.position, sword = m === this.limb.R;
    if (w < 1e-3 && !sword && !(this.hilt > 0.01) && !(this._pocket(m) > 0)) return;
    this._hand(m, w, _w);
    if (!sword) _w.add(this.slip); // (… off its place by as much as the hilt is)
    if (loose > 0.01) {
      const bq = this.d.rig.body.quaternion;
      _v.copy(arm.upper.position).applyQuaternion(O.c).add(O.C);
      const x = ahead(_a.subVectors(_w, _v).applyQuaternion(bq), armAt(m.l, mix(Math.PI, BODY.limit.long, loose)), _off);
      if (x > 0) _w.add(_miss.copy(_off).multiplyScalar(x).applyQuaternion(_q.copy(bq).invert()));
    }
    _tgt.copy(_w).sub(O.C).applyQuaternion(_q.copy(O.c).invert()); // chest space
    // (no further than an arm goes, and no nearer its shoulder than an elbow folds: his body came up to a folded arm)
    const d = _tgt.distanceTo(S), to = clamp(d, Math.min(ARM_NEAR, m.l), Math.max(BODY.limit.arm * ARM, m.l));
    if (Math.abs(to - d) > 1e-5) {
      _off.copy(_tgt);
      if (d > 1e-3) _tgt.sub(S).multiplyScalar(to / d).add(S);
      else _tgt.copy(m.E);
      _miss.add(_off.subVectors(_tgt, _off).applyQuaternion(O.c));
    }
    _pole.set(0, 0, -1).applyQuaternion(arm.upper.quaternion); // the elbow's side, on the arm as it was
    if (sword) _qt.copy(_q).multiply(this.dA).multiply(A.c);
    else _qt.identity();
    _qt.slerp(_q.multiply(A.c), 0.6 * w); // … more than half of the way to where it was in the room
    this._solve(arm.upper, arm.fore, m, _tgt, _qt, DIM.upperArm, DIM.foreArm, 1);
    // (one that strikes may go round him until just before it lands; a blade in it, not)
    this._clear(arm, m, sv, (sword && fin(this.d.kit.blade?.tip) > 0.3) || this.hilt > 0.5 || this.exact ? 0 : (m === this.limb.R ? this.hitR : this.hitL) ? 1 - smooth(0.9, 1, this.strike) : 1);
  }

  /** A forearm that his chest, turning on ahead of the hand, has come round into: no nearer the line from his hips to his neck
   *  than `limit.rib` m, or than the move has it. The hand goes round him, `free` 0..1 (one on a hilt, or about to strike,
   *  stays where it is), and the elbow swings out about the line from his shoulder to it. */
  _clear(arm, m, sv, free) {
    const O = this.B1, A = this.B0, S = arm.upper.position, neck = this.d.rig.head.position;
    foreOf(S, sv[0].q, sv[1].q);
    const least = Math.min(BODY.limit.rib, between(_el, _wr, _hp.subVectors(A.P, A.C).applyQuaternion(_q.copy(A.c).invert()), neck));
    _was0.copy(_n);
    _hp.subVectors(O.P, O.C).applyQuaternion(_q.copy(O.c).invert());
    for (let i = 0; i < 3; i++) {
      foreOf(S, arm.upper.quaternion, arm.fore.quaternion);
      const x = least - between(_el, _wr, _hp, neck);
      if (!(x > 1e-3)) return;
      _n.addScaledVector(_was0, 0.5).normalize(); // (the way out: the move's own where the two all but cross)
      const v = 0.25 + 0.75 * _n.on; // how far down the forearm (0 the elbow, 1 the hand)
      if (i === 0 && free > 0.01 && v > 0.4) {
        _tgt.addScaledVector(_n, (x * free) / v);
        _miss.add(_off.copy(_n).multiplyScalar((x * free) / v).applyQuaternion(O.c));
        put(arm.upper, sv[0]);
        put(arm.fore, sv[1]);
        this._solve(arm.upper, arm.fore, m, _tgt, _qt, DIM.upperArm, DIM.foreArm, 1);
        continue;
      }
      if (v > 0.9 || !(_a.subVectors(_tgt, S).lengthSq() > 1e-6)) return;
      _a.normalize();
      _b.set(0, -DIM.upperArm, 0).applyQuaternion(arm.upper.quaternion);
      const go = _b.addScaledVector(_a, -_b.dot(_a)).crossVectors(_a, _b).dot(_n) * (1 - v); // how far that point goes that way, a rad of it
      arm.upper.quaternion.premultiply(_q2.setFromAxisAngle(_a, clamp((x * go) / (go * go + 0.0036), -0.35, 0.35))); // (no flip where it hardly goes that way)
    }
  }

  /** What the wrist behind the sword gives: the blade comes round toward the forearm where the two would stand further apart
   *  than a wrist bends (`limit.wrist`), or than the move has them (a blade held on the hero while his chest and that arm turn
   *  under it). `dW`: that turn, body space. */
  _wrist(arm, sv, sword, was) {
    if (!(fin(this.d.kit.blade?.tip) > 0)) return;
    const own = _a.set(0, -1, 0).applyQuaternion(sv[1].q).applyQuaternion(sv[0].q).applyQuaternion(this.B0.c).angleTo(_b.set(0, 0, 1).applyQuaternion(was.q));
    _a.set(0, -1, 0).applyQuaternion(arm.fore.quaternion).applyQuaternion(arm.upper.quaternion).applyQuaternion(this.B1.c);
    const by = _a.angleTo(_b.set(0, 0, 1).applyQuaternion(sword.quaternion)) - Math.max(BODY.limit.wrist, own);
    if (!(by > 1e-3) || !(_b.cross(_a).lengthSq() > 1e-8)) return;
    sword.quaternion.premultiply(this.dW.setFromAxisAngle(_b.normalize(), by));
  }

  /** A leg solved again to its foot, its sole as it stood. w 0: carried with the hips (in the air). */
  _leg(leg, m, sv, w, k) {
    keep(leg.thigh, sv[0]);
    keep(leg.shin, sv[1]);
    keep(leg.foot, sv[2]);
    const O = this.B1, A = this.B0;
    this._sole(leg, _qb);
    _tgt.copy(m.E).applyQuaternion(O.p).add(O.P); // carried
    const up = _v.copy(m.H).sub(_tgt).dot(this.up);
    // (near the floor its height is the clip's own; well off it the whole leg comes with him)
    _tgt.lerp(m.H, w).addScaledVector(this.up, up * (1 - w) * (1 - smooth(0.2, 0.4, m.y + this.d.position.y)));
    if (m.plant || m.heel > 0) this._roll(k, m, _tgt, _qb, _pole.set(0, 0, 1).applyQuaternion(leg.thigh.quaternion).applyQuaternion(A.p).applyQuaternion(this.sole));
    if (!m.plant) this._foldNo(k, m, _tgt);
    _tgt.sub(O.P).applyQuaternion(_q.copy(O.p).invert());
    _pole.set(0, 0, 1).applyQuaternion(leg.thigh.quaternion);
    _qt.identity().slerp(_q.multiply(this.sole).multiply(A.p), w);
    this._solve(leg.thigh, leg.shin, m, _tgt, _qt, DIM.thigh, DIM.shin, -1);
    this._kneeIn(leg, _tgt, sv[0].q);
    this._kneeUp(leg, _tgt, m);
    _qa.copy(O.p).multiply(leg.thigh.quaternion).multiply(leg.shin.quaternion).invert().multiply(_qb);
    leg.foot.quaternion.slerp(_qa, w);
  }

  /** A foot in the air is no nearer its hip than a knee folds (his hips came down on it): it goes on along its leg, and over
   *  the floor. */
  _foldNo(k, m, at) {
    const hip = this._root(k, _a), least = Math.min(LEG_NEAR, m.l), d = at.distanceTo(hip);
    if (!(d < least) || d < 1e-3) return;
    at.sub(hip).multiplyScalar(least / d);
    const base = hip.dot(this.up) + this.d.rig.body.position.y, up = at.dot(this.up), low = Math.min(m.y, DIM.ankle) - base; // the lowest, from the hip
    if (up < low) {
      const side = _b.copy(at).addScaledVector(this.up, -up).length();
      at.copy(side > 1e-3 ? _b.multiplyScalar(Math.sqrt(Math.max(0, least * least - low * low)) / side) : _b.set(0, 0, 0)).addScaledVector(this.up, low);
    }
    at.add(hip);
  }

  /** A thigh turned about its own length further than a hip goes (or than the move has it, `was`): the knee comes in round the
   *  leg's own line (hip to ankle, `T`: the foot stays). His hips had turned on over a foot that was already on its way round. */
  _kneeIn(leg, T, was) {
    kneeIn(leg.thigh, T, was);
  }

  /** A knee carried under the floor is swung up to it round its own leg (hip to ankle, `T`: the foot stays), the short way
   *  (outward where the two are about as long); on the side it came up on (`m.side`) for as long as that is not far the longer
   *  one (kneeling, right over it, it went from one to the other and back). */
  _kneeUp(leg, T, m) {
    const side = m.side;
    if (this.lim.dt > 0) m.side = 0;
    const O = this.B1, S = leg.thigh.position, base = this.d.rig.body.position.y, floor = KNEE - fin(this.d.anim.reacts?.low); // (drawnReact.js)
    _pole.copy(this.up).applyQuaternion(_q2.copy(O.p).invert()); // straight up, in the hips' own frame
    const h0 = O.P.dot(this.up) + base;
    _w.set(0, -DIM.thigh, 0).applyQuaternion(leg.thigh.quaternion); // hip to knee
    if (!(h0 + _pole.dot(S) + _pole.dot(_w) < floor) || this.d.position.y > 0.05) return;
    _a.subVectors(T, S);
    const l = _a.length();
    if (!(l > 1e-4)) return;
    _a.multiplyScalar(1 / l);
    const on = _w.dot(_a);
    _w.addScaledVector(_a, -on); // … square to the leg's line
    _b.crossVectors(_a, _w);
    const a = _pole.dot(_w), b = _pole.dot(_b), A = Math.hypot(a, b), need = floor - (h0 + _pole.dot(S) + _pole.dot(_a) * on);
    if (!(A > 1e-5)) return;
    const top = Math.atan2(b, a);
    let phi = turnOf(top);
    if (A > Math.abs(need)) {
      const half = Math.acos(need / A), p1 = turnOf(top - half), p2 = turnOf(top + half);
      // (shorter by a hair, the way inward took it across under him, and from there it went half a metre back in one frame
      // as he rose: Varr Nihil's Veiled Hand)
      const out = (f) => (_w.x * Math.cos(f) + _b.x * Math.sin(f)) * S.x, by = Math.abs(p1) - Math.abs(p2) - KNEE_OUT * Math.sign(out(p1) - out(p2));
      const to = side && by * side < 1.4 ? side : by <= 0 ? 1 : -1;
      phi = to > 0 ? p1 : p2;
      if (this.lim.dt > 0) m.side = to;
    }
    leg.thigh.quaternion.premultiply(_q2.setFromAxisAngle(_a, phi));
  }

  /** The two bones turned by the DIFFERENCE between the solve to the old end and to the new one: an end that has not
   *  moved leaves the joints exactly as the clip made them, whatever made them. `_pole`: the side the joint bends to,
   *  `turn` where that side goes, then round with the limb's own line. (Square to that line first: folded nearly shut
   *  the bone's own axis lies along it, and the smallest turn throws the elbow over to the other side.) */
  _solve(j1, j2, m, T, turn, a, b, dir) {
    const S = j1.position, l2 = _b.subVectors(m.E, S).lengthSq();
    if (l2 > 1e-8) _pole.addScaledVector(_b, -_pole.dot(_b) / l2);
    _pole2.copy(_pole).applyQuaternion(turn);
    if (l2 > 1e-8 && _a.subVectors(T, S).lengthSq() > 1e-8) _pole2.applyQuaternion(_q2.setFromUnitVectors(_b.applyQuaternion(turn).normalize(), _a.normalize()));
    const ba = solveTwoBone(S, m.E, _pole, a, b, dir, _qa, _end);
    const bb = solveTwoBone(S, T, _pole2, a, b, dir, _q2, _end);
    if (!Number.isFinite(ba + bb + _q2.x + _q2.y + _q2.z + _q2.w + _qa.w)) return;
    j1.quaternion.premultiply(_qa.invert()).premultiply(_q2);
    j2.quaternion.premultiply(_q2.setFromAxisAngle(_x, (ba - bb) * dir));
  }

  /** What hangs in body space (the `sword`, an off-hand blade), with its hand; `aim` 0..1: its point stays where it is. */
  _carry(o, w, aim = 0, sword = false) {
    if (w < 1) {
      const A = this.B0, O = this.B1;
      if (sword) _v.copy(o.position).sub(this.sh0).applyQuaternion(this.dA).add(this.sh1);
      else _v.copy(o.position).sub(A.C).applyQuaternion(this.dC).add(O.C);
      _q.copy(sword ? this.dA : this.dC).multiply(o.quaternion);
      o.position.lerp(_v, 1 - w);
      o.quaternion.slerp(_q, (1 - w) * (1 - aim));
    }
    o.position.add(_miss);
  }
}

/** What an animator remembers of the frame it drew last: the side of each elbow, each knee and the grip, the neck's turn,
 *  where the cloth and the hair hung. Copied out and back, number by number. */
const MIND = ['elbowR', 'elbowL', 'kneeR', 'kneeL', 'gripSide', 'neckYaw', '_pv', 'coatState', 'coatSide', 'stripState', 'streamState', 'clothRoot', 'clothVel', 'coatPrev', 'coatVel', 'hairState'];
class Mind {
  constructor(anim) {
    this.of = [];
    this.key = [];
    for (const k of MIND) this._walk(anim[k]);
    this.was = new Array(this.of.length);
  }

  _walk(o) {
    if (!o || typeof o !== 'object' || o.isQuaternion || o.isObject3D) return;
    for (const k of Object.keys(o)) {
      if (typeof o[k] === 'number' || typeof o[k] === 'boolean') {
        this.of.push(o);
        this.key.push(k);
      } else this._walk(o[k]);
    }
  }

  keep() {
    for (let i = 0; i < this.of.length; i++) this.was[i] = this.of[i][this.key[i]];
  }

  give() {
    for (let i = 0; i < this.of.length; i++) this.of[i][this.key[i]] = this.was[i];
  }
}

/** The forearm of an arm from shoulder `S`, its joints `q1`, `q2`: from a quarter down it (`_el`) to the wrist (`_wr`), chest space. */
function foreOf(S, q1, q2) {
  _el.set(0, -DIM.upperArm, 0).applyQuaternion(q1).add(S);
  _wr.set(0, -DIM.foreArm, 0).applyQuaternion(q2).applyQuaternion(q1).add(_el);
  _el.lerp(_wr, 0.25);
}

/** Is this beat's blow one the hero is warned of (blue, red, black)? */
const cued = (b) => !b.feint && (b.def?.tell ?? 'normal') !== 'normal';

/** How near two stretches come (a0 to a1, b0 to b1; m); `_n`: the way from the second to the first there, `_n.on`: how far along
 *  the first that is (0..1). */
function between(a0, a1, b0, b1) {
  _s1.subVectors(a1, a0);
  _s2.subVectors(b1, b0);
  _n.subVectors(a0, b0);
  const a = Math.max(1e-9, _s1.lengthSq()), e = Math.max(1e-9, _s2.lengthSq()), f = _s2.dot(_n), c = _s1.dot(_n), b = _s1.dot(_s2), den = a * e - b * b;
  let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / e;
  if (t < 0) {
    t = 0;
    s = clamp(-c / a, 0, 1);
  } else if (t > 1) {
    t = 1;
    s = clamp((b - c) / a, 0, 1);
  }
  _n.addScaledVector(_s1, s).addScaledVector(_s2, -t);
  _n.on = s;
  return _n.length();
}

/** The half of a thigh next to its knee (`a`, `b`: the knee), hip joint `S`, turned by `q` (pelvis space). */
function thighOf(S, q, a, b) {
  b.set(0, -DIM.thigh, 0).applyQuaternion(q);
  a.copy(b).multiplyScalar(0.45).add(S);
  b.add(S);
}

/** BossBody._kneeIn, for a leg solved again after this layer too (react.js): joint `thigh`, its ankle at `T`, `was` its turn as
 *  the move has it. Of a thigh that hangs: raised out to the side or up, its turn about its own length says little of the hip
 *  (pointing up, nothing: a kicking leg's knee went round it half a metre in one frame), and the knee stays the move's. */
export function kneeIn(thigh, T, was) {
  if (!bodyPieces().any) return;
  const hangs = 1 - smooth(1, 1.4, swingOf(thigh.quaternion));
  if (!(hangs > 0)) return;
  // (counted from the move's own turn: a leg thrown right round him went back the one way in one frame, the other way in the next)
  const own = twistOf(was), most = Math.max(BODY.limit.thigh, Math.abs(own)), t = own + turnOf(twistOf(thigh.quaternion) - own);
  const goal = t + hangs * (clamp(t, -most, most) - t), room = 1.6 * hangs;
  for (let i = 0, turned = 0; i < 4; i++) {
    const by = clamp(turnOf(twistOf(thigh.quaternion) - goal), -room - turned, room - turned); // (round a leg bent that far, never further than it hangs)
    if (!(Math.abs(by) > 1e-3) || !(_a.subVectors(T, thigh.position).lengthSq() > 1e-6)) return;
    thigh.quaternion.premultiply(_q2.setFromAxisAngle(_a.normalize(), by));
    turned += by;
  }
}

/** How far joint `q` is turned about its own length (rad, -pi .. pi), and how far it swings from hanging straight down (rad). */
const twistOf = (q) => turnOf(2 * Math.atan2(q.y, q.w));
const swingOf = (q) => Math.acos(clamp(1 - 2 * (q.x * q.x + q.z * q.z), -1, 1));

/** Which way joint `q` (body space) points on the floor, the body turned by `bq` (rad, root frame). */
function headingOf(q, bq) {
  _w.set(0, 0, 1).applyQuaternion(q).applyQuaternion(bq);
  return Math.atan2(_w.x, _w.z);
}

/** How far the ankle of a leg from `hip` to `at` bends over a level sole `q`, the knee going `to` (rad, 0: the shin square to it). */
function ankleOf(hip, at, to, q) {
  const a = DIM.thigh, b = DIM.shin;
  _shin.subVectors(hip, at);
  const l = _shin.length();
  if (!(l > 1e-4)) return 0;
  _shin.multiplyScalar(1 / l);
  _knee.copy(to).addScaledVector(_shin, -to.dot(_shin)).normalize();
  const n = clamp(l, Math.abs(a - b) + 1e-3, a + b), c = clamp((b * b + n * n - a * a) / (2 * b * n), -1, 1);
  _shin.multiplyScalar(c).addScaledVector(_knee, Math.sqrt(1 - c * c)); // ankle to knee
  return Math.atan2(_knee.set(0, 0, 1).applyQuaternion(q).dot(_shin), _knee.set(0, 1, 0).applyQuaternion(q).dot(_shin));
}

/** How far ahead of its ankle a hip `up` m above it may come (m; negative: behind it) before that ankle bends further than
 *  `limit.toe` rad over its flat foot. */
function overToe(up) {
  const a = DIM.thigh, b = DIM.shin, v = up - b * Math.cos(BODY.limit.toe);
  return v >= a ? 9 : b * Math.sin(BODY.limit.toe) - Math.sqrt(Math.max(0, a * a - v * v));
}
/** How much of x is too much, the limit (0) met softly from `s` before it. */
const wall = (x, s) => (x <= -s ? 0 : x < s ? (x + s) ** 2 / (4 * s) : x);

/** How far the ankle of foot `i` (0 right, 1 left) is from its place on a flat foot with the heel up by h rad, the ball where it was
 *  (foot space). */
function rolled(h, out, i) {
  if (sole) {
    rollSole(sole.feet[i], h, _rs);
    return out.set(0, _rs.up, _rs.on);
  }
  const y = BODY.ground.ball[1], z = BODY.ground.ball[2], c = Math.cos(h), s = Math.sin(h);
  return out.set(0, y - y * c + z * s, z - y * s - z * c);
}
/** (his own sole, soles.js, for the body he is drawn with, `?anatomy=feet`: of the pose this layer is at work on) */
let sole = null;
const _rs = { on: 0, up: 0 };

/** `ground`, for a body moved over its feet after this layer (react.js: CONTACT's reach, a hit's shove): a low foot `at`
 *  (sole `q`) that its leg no longer reaches from `hip` goes up on its ball, as high as that takes, and past that the toe
 *  comes after him over the floor: it never hangs off it by its leg. World, size 1; `at` and `q` are changed in place. `helps` (the
 *  body he is drawn with): a heel goes up as far as that brings his leg any nearer. Toes turned across the way he leans had it go
 *  all the way up, 62 degrees, in the frame that angle passed a right one. */
export function onToe(hip, at, q, helps = false, i = 0) {
  const G = BODY.ground, most = G.leg * LEG;
  if (!bodyPieces().ground || !(at.distanceTo(hip) > most)) return false;
  let top = G.heel - Math.asin(clamp(-_b.set(0, 0, 1).applyQuaternion(q).y, -1, 1));
  const on = (hip.x - at.x) * _b.x + (hip.z - at.z) * _b.z;
  if (helps && top > 0) top *= smooth(0, 0.6, on / (Math.hypot(hip.x - at.x, hip.z - at.z) || 1));
  if (top > 0 && on > 0) {
    let lo = 0, hi = top;
    for (let n = 0; n < 7; n++) {
      const h = (lo + hi) / 2;
      if (rolled(h, _b, i).applyQuaternion(q).add(at).distanceTo(hip) > most) lo = h;
      else hi = h;
    }
    at.add(rolled(hi, _b, i).applyQuaternion(q));
    q.multiply(_q2.setFromAxisAngle(_x, hi));
  }
  const x = at.x - hip.x, z = at.z - hip.z, side = Math.hypot(x, z), far = Math.sqrt(Math.max(0, most * most - (at.y - hip.y) ** 2));
  if (side > far && side > 1e-4) {
    at.x = hip.x + (x * far) / side;
    at.z = hip.z + (z * far) / side;
  }
  return true;
}

/** Is a limb at distance d (l before) still inside its reach, its joint's bend changed by no more than `bend` (`more`: that
 *  way)? */
function gives(d, l, a, b, bend, reach, more = bend) {
  if (!(d <= reach + 1e-6)) return false;
  const by = bendAt(d, a, b) - bendAt(l, a, b);
  return by <= more && by >= -bend;
}
const bendAt = (d, a, b) => Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
/** How long (shoulder to wrist, m) an arm of length l is with its elbow bent by `more` rad on top. */
const armAt = (l, more) => {
  const a = DIM.upperArm, b = DIM.foreArm, k = Math.min(Math.PI, bendAt(l, a, b) + more);
  return Math.sqrt(Math.max(0, a * a + b * b + 2 * a * b * Math.cos(k)));
};
/** How far over the floor (m; 0: not at all) a hand, `w` from its shoulder (level), has to go for the two to be `need` apart,
 *  and which way (`out`, level: away from the shoulder, straight ahead when it is over or under it). */
function ahead(w, need, out) {
  const short = need * need - w.lengthSq();
  if (!(short > 1e-7)) return 0;
  out.set(w.x, 0, w.z + 0.1).normalize();
  const on = w.x * out.x + w.z * out.z;
  return fin(Math.sqrt(on * on + short) - on);
}

/** … and how far the shoulder has to come after a hand further than `most` from it (`out`: level, to the hand). */
function after(w, most, out) {
  const on = Math.hypot(w.x, w.z), far = most * most - w.y * w.y;
  if (!(w.lengthSq() > most * most + 1e-7) || !(far > 0)) return 0;
  out.set(w.x / on, 0, w.z / on);
  return fin(on - Math.sqrt(far));
}

/** By the ankle's height (model m; 0.07 on the ground): 1 a foot he stands on, and 1 a foot that kicks. One between
 *  the two is on its way somewhere: it asks nothing of the hips, and may fall a little short. */
const stands = (y) => 1 - smooth(0.08, 0.13, y);
const kicks = (y) => smooth(0.2, 0.34, y);
/** An angle's difference the short way round, and one eased to at most `most`. */
const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const soft = (x, most) => x / Math.sqrt(1 + (x / most) ** 2);

/** Pose p's legs seen in a mirror: the other foot in front. */
function mirrorFeet(p) {
  const swap = (a, b, sign) => {
    const u = p[a];
    p[a] = p[b] * sign;
    p[b] = u * sign;
  };
  for (const [a, b] of [[P.rF, P.lF], [P.rK, P.lK]]) for (let n = 0; n < 3; n++) swap(a + n, b + n, n ? 1 : -1);
  swap(P.rFy, P.lFy, -1);
}

/** How long leg k (0 right, 1 left) is in pose p, from its hip to its ankle (m; longer than a leg goes where the foot hangs off it). */
function legAt(p, k) {
  const by = p[P.yaw] + p[P.pelvY], f = -HIP_DOWN * Math.sin(p[P.pitch]), sd = k ? DIM.hip[0] : -DIM.hip[0], c = Math.cos(by), s = Math.sin(by), o = k ? P.lF : P.rF;
  return Math.hypot(p[P.bodyX] + sd * c + f * s - p[o], DIM.pivot + p[P.bodyY] - HIP_DOWN * Math.cos(p[P.pitch]) - p[o + 1], p[P.bodyZ] - sd * s + f * c - p[o + 2]);
}

/** Both feet at clip time t, root frame: [right x, y, z, left x, y, z]. */
const _f0 = [0, 0, 0, 0, 0, 0], _f1 = [0, 0, 0, 0, 0, 0];
function feetAt(clip, t, out) {
  const p = _pose;
  READER.off.az = READER.off.el = 0;
  clip.kit.evalClip(p, clip, clamp(t, 0, clip.dur), READER);
  for (let j = 0; j < 3; j++) {
    out[j] = p[P.rF + j];
    out[3 + j] = p[P.lF + j];
  }
}

/** The trunk at clip time t: [the hips' turn, the chest's turn, the chest's lean, the body's pitch, its roll, its height]. */
const _t0 = [0, 0, 0, 0, 0, 0], _t1 = [0, 0, 0, 0, 0, 0];
function trunkAt(clip, t, out) {
  const p = _pose;
  READER.off.az = READER.off.el = 0;
  clip.kit.evalClip(p, clip, clamp(t, 0, clip.dur), READER);
  out[0] = p[P.yaw] + p[P.pelvY];
  out[1] = out[0] + p[P.spY];
  out[2] = p[P.pitch] + p[P.pelvX] + p[P.spX];
  out[3] = p[P.pitch];
  out[4] = p[P.roll];
  out[5] = p[P.bodyY];
}

/** What the clip does itself from the cock (the end of the hold) through the contact, into `out`: the hips' turn, the
 *  chest's (rad), the lean forward (rad), the drop (m). */
function evalTurn(clip, x, g, out) {
  const t = typeof x.at === 'function' ? x.at((x.def?.cock ?? 0.8) + 1e-4) : g.start + 0.8 * Math.max(0, g.impact - g.start);
  trunkAt(clip, t, _t0);
  trunkAt(clip, g.impact + 0.08, _t1);
  out[0] = turnOf(_t1[0] - _t0[0]);
  out[1] = turnOf(_t1[1] - _t0[1]);
  out[2] = _t1[2] - _t0[2];
  out[3] = _t0[5] - _t1[5];
}
