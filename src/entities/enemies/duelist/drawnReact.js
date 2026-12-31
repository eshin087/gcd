import * as THREE from 'three';
import { HeroAnimator, P, N, solveTwoBone } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, lerp, smoothstep, wrapAngle } from '../../../core/math.js';
import { BODY } from './bossBodyTuning.js';
import { rollSole } from './soles.js';
import { caught, line, programOf, styleOf, himOf, toesIn, behindHim, KNEE, TUCK } from './reactPoses.js';

// A BLOW GOES THROUGH HIM (`?anatomy=react`; ADR-boss-anatomy): what a duelist's drawn body does when he is hit, when his guard
// takes a blow, when he is pushed, thrown, brought to his knee and killed. The fight's own body (react.js, his reaction clips)
// answered all of it at once: every part in the same frame, his root shoved out from over his feet, both feet off the floor
// together or neither. What moves his root stays the fight's (how far, how long); here is how a body with weight goes along:
//
//   wave   the part that is struck goes first, along the blow, and hands it on: chest, hips, head, arms, steel, each some hundredths
//          of a second after the one before it, past its place and home. It lies on top of whatever he does (`wave`), and is gone
//          from a blow of his own before it lands (`near`)
//   lag    a shove moves the root in one frame; he is still where the steel met him, and comes after it (`e`)
//   feet   a foot that stands, stands. He is carried over it as far as the leg goes, and by then the one behind him has caught him:
//          the steps of a whole reaction are laid out as it starts, from the way his root will go (`_plan`), one foot at a time
//   legs   hold him up: hips further from a standing foot than its leg reaches come down, then after it; a knee on the floor
//          stays where it came down, his hips over it (`_hold`)
//   lines  a break, a deathblow, a death, a jump out of reach have lines of their own (reactPoses.js), what his hands do there
//          (`_hands`: on the knee, on the planted blade, on the floor) with them
//
// It is only seen. Frames: his root's: +x his left, +y up, +z the way he faces; pitch + forward, yaw + his front to the left;
// lengths are the model's metres (feet on the floor: the world's), times the game's (a freeze holds him).
// Nothing here allocates per frame, throws, or draws from Math.random.

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const ANK = DIM.ankle, LEG = DIM.thigh + DIM.shin;

export const REACTS = {
  // ---- the wave: s after the blow a part sets off, s until it has gone furthest, how much slower it comes home than it went
  //      (rad / m at a light cut's strength; × K, react.js: a heavy one 1.55)
  first: 0.38, // how much of its way the struck part has gone in the hit's own frame (the freeze holds that one)
  body: { chest: 0.2, twist: 0.2, head: 0.25, hips: 0.055, turn: 0.09, shift: 0.05, drop: 0.03, hand: 1.25, steel: 0.7 },
  head: { chest: 0.16, twist: 0.09, head: 0.44, hips: 0.035, turn: 0.03, shift: 0.045, drop: 0.02, hand: 1.35, steel: 0.5 },
  leg: { chest: 0.18, twist: 0.13, head: 0.17, hips: 0.1, turn: 0.17, shift: 0.045, drop: 0.085, hand: 1.3, steel: 0.5, knee: 0.8 },
  jar: { chest: 0.085, twist: 0.05, head: 0.04, hips: 0.02, turn: 0.02, shift: 0.03, drop: 0.032, hand: 0.055, steel: 0.2 },
  at: {
    body: { chest: 0, hips: 0.03, head: 0.04, hand: 0.08, steel: 0.105, drop: 0.045 },
    head: { head: 0, chest: 0.035, hand: 0.08, steel: 0.105, hips: 0.07, drop: 0.08 },
    leg: { hips: 0, drop: 0.005, chest: 0.045, head: 0.085, hand: 0.115, steel: 0.13 },
    jar: { hand: 0, steel: 0.01, chest: 0.035, hips: 0.055, drop: 0.05, head: 0.08 },
  },
  rise: { chest: 0.055, hips: 0.065, head: 0.065, hand: 0.05, steel: 0.05, drop: 0.075 },
  back: 1.55, slow: [1.35, 1.2], // (heavy: rises × , comes home × )
  most: { chest: 0.42, head: 0.55, hand: 0.17 },
  lag: 13, // 1/s: how fast he comes after a root that was shoved
  carry: 6, // m/s: the most his body keeps of the pace his root had when it is stopped (a draw's flit, 2.5 m in a frame, is no man's pace)
  near: [0.1, 0.26, 0.05, 0.22], // s before a blow of his own: none of it is left / all of it; s after: none / all again
  // ---- the feet: m a foot may be off its place and stay; s a step takes and s more a metre, least, most; how high it goes (m, m a
  //      metre, most); how far from under his hip it is set down (m: as a rule, at most), s his weight stays on one before the next
  step: { off: 0.075, dur: [0.085, 0.09, 0.1, 0.2], lift: [0.028, 0.07, 0.085], reach: [0.5, 0.6], dwell: 0.055, roll: 0.3 },
  stand: 0.975, // of a leg's length: a standing one is never asked for more
  sink: [0.1, 0.5, 9], // ... he comes down for it by so much at most (m), and up again at [m/s, 1/s of what is left]
  over: [0.07, 0.15, 11], // his weight stays within so much of the line between his soles (m), or his hips come over them: so far at most, 1/s
  ankle: 0.6, trail: 0.25, heel: [12, 5], // rad: a shin's lean over its sole at the most, and as it hangs from a leg that trails; rad/s: how fast the heel comes up for one that leans further, and goes down
  tiptoe: 0.8, // rad: ... how high it comes for a leg that is at its end
  knee: [240, 11], // how hard and how fast the side a knee bends to comes round (rad/s², rad/s)
  shove: 0.09, // m: down on a knee and pushed this far, he shuffles after it
  drag: [15, 0.55, 0.24, 0.12], // his hands come after his body: [rad/s, damping, how much of it, m at most]
  // how hard a hand can be thrown or stopped and how fast it goes (m/s², m/s; his sword hand, the other), an elbow and the steel swung
  // (rad/s², rad/s): his clips fling them half a metre in two frames; how hard the free one is brought to the hilt (1/s²: all of it 1; in a lock);
  // how near its shoulder a hand passes (m); s it all takes to be his clip's again when the reaction is over; a fist's and an elbow's
  // least height (m); how fast one is pushed out of his own leg (m/s)
  arm: { hand: [[230, 9], [170, 6.5]], swing: [800, 24], grip: [260, 120], by: 0.27, left: 0.17, push: 3.2 },
  // his trunk has weight: how hard the pose of a reaction can throw it (m/s², rad/s²; a head is quicker)
  trunk: { move: 46, turn: 105, head: 170 },
  // thrown back, his arms fly out and do not stay out: how much of the way in the free one comes, the one with the steel; over which
  // s, and how long before the end they are his clip's again
  slack: { on: { stagger: 1, recoil: 1, reeling: 1, trampled: 1, surprised: 1, blinded: 0.7, caught: 0.8 }, hand: [0.62, 0.9], from: [[0.15, 0.46], [0.09, 0.36]], to: [[0.5, 0.16], [0.44, 0.12]],
    elbow: [0.02, 0.2, 0.36, 0.08], // (their elbows hang from here to here, s in, s before the end)
    hangs: [0.8, 0.35], hilt: [0.2, 0.4], // (an arm that hangs so steeply is let be, all of it / none; a hand so near the other's, m)
    // the one with the steel goes home to his stance from there, not up to his clip's line and down again: how long that holds after
    // the end (s: all of it, none; as he begins something); when it sets out, if not as it stops hanging (s before the end, there: a
    // blade that goes back into its scabbard first, sheathed/drawnSheath.js)
    home: [[0.1, 0.38], [0, 0.18]], goes: { caught: [0.36, 0] } },
  // in the air his legs hang: how fast each swings (R, L; rad/s), damping, how far one can stay behind where the pose has it (model m)
  hang: [[11.5, 8.5], 0.4, 0.75],
  fold: 0.7, gives: 1.9, // m/s: how fast his hips go down over a root that is off the floor; once it is on it
  // the lock: how far he sways into it and out (m), how often (Hz, two of them), the tremble of it (m, Hz)
  press: { sway: 0.05, sink: 0.022, lean: 0.06, hz: [0.62, 1.07], shake: [0.0045, 8.3] },
};
const RT = REACTS;
/** The channels of the hand with the steel, its elbow and the steel. */
const ARMED = [P.rH, P.rP, P.swD, P.swF].flatMap((o) => [o, o + 1, o + 2]);

/** What is set swinging by a blow at 0: `r` s until it is furthest (1), then past its place and home, `s` times slower than it went. */
function swing(t, r, s) {
  if (!(t > 0)) return 0;
  const u = t <= r ? t / r : 1 + (t - r) / (r * s);
  return u >= 6.61 ? 0 : (Math.exp(-0.679 * u) * Math.sin(0.9505 * u)) / 0.4127;
}
/** s into a swing at which it has gone `k` of the way out. */
const startOf = (k, r) => {
  let a = 0, b = 1;
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    if ((Math.exp(-0.679 * m) * Math.sin(0.9505 * m)) / 0.4127 < k) a = m;
    else b = m;
  }
  return a * r;
};
const AHEAD = startOf(RT.first, 1); // (of a rise)

const ease = (u) => u * u * (3 - 2 * u); // (brain.js: how a reaction's way is gone)
/** How far from its shoulder a hand is that is wanted `l` m from it: an arm comes to its end softly, and a little bent. */
const ARM0 = 0.92 * (DIM.upperArm + DIM.foreArm), ARM1 = 0.058 * (DIM.upperArm + DIM.foreArm);
const within = (l) => (l > ARM0 ? ARM0 + ARM1 * (1 - Math.exp((ARM0 - l) / ARM1)) : l);
const V3 = () => new THREE.Vector3(), Q4 = () => new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _qB = Q4(), _qP = Q4(), _qS = Q4(), _qi = Q4(), _qd = Q4(), _ql = Q4(), _qe = Q4(), _qBi = Q4();
const _v = V3(), _w = V3(), _u = V3(), _hip = [V3(), V3()], _ank = [V3(), V3()];
const _C = V3(), _Cl = V3(), _H = V3(), _L = V3(), _Pv = V3(), _T = V3(), _W = V3(), _aR = V3(), _aL = V3(), _dC = V3();
const _go = [0, 0], _on = [0, 0], _rl = { on: 0, up: 0 };
const _legs = [0, 1].map(() => [V3(), V3(), V3()]);
const _ra = V3(), _rb = V3(), _qa = Q4(), _qb = Q4(), _qf = Q4();
const _k = V3(), _c = V3(), _an = V3(), _h = V3(), _h0 = V3(), _pl = V3(), _p0 = V3(), _dir = V3(), _d0 = V3(), _qC = Q4(), _grip = V3(), _gDir = V3();

const newSlot = () => ({
  on: false, fresh: false, age: 0, K: 1, slow: 1, back: 1, first: '', at: null,
  c: V3(), // the chest's turn (a rotation vector, his root's frame)
  h: V3(), p: V3(), l: V3(), m: V3(), // the head's, the pelvis', the whole of him; where his hips go
  hR: V3(), hL: V3(), w: V3(), kR: V3(), kL: V3(), // his hands' own way, the steel's turn, his knees'
  arms: 1, drop: 0,
});
const newFoot = () => ({ need: 0, had: 0, reach: 0, k0: 0, x: 0, y: 0, z: 0, yaw: 0, roll: 0, to: 0, fly: false, up: false, s: 0, dur: 0.1, x0: 0, y0: 0, z0: 0, w0: 0, x1: 0, z1: 0, w1: 0, h: 0, r0: 0, r1: 0, keep: 0, by: 0, knee: false, since: 9, pit: 0 });
const newStep = () => ({ k: 0, t: 0, dur: 0.1, x: 0, z: 0, yaw: 0, h: 0.05, roll: 0, keep: 0, by: 0, knee: false, done: true });
const newArm = () => ({ ok: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, down: 0, own: 0, bare: 0, down0: 0, own0: 0, bare0: 0, off: V3() });
const newWay = () => ({ x: 0, y: 0, z: 0, wx: 0, wy: 0, wz: 0 });
const newKnee = () => ({ k: -1, from: 0, land: 0, to: 1e9, x: 0, z: 0, x0: 0, z0: 0, x1: 0, z1: 0, w: 0 });

export class Reacts {
  constructor(anim) {
    this.A = anim;
    anim._worn = new Float32Array(N); // his pose as he was last drawn, with what a blow does to it (`wave`)
    this.slots = [newSlot(), newSlot(), newSlot(), newSlot()];
    this.live = false; // a wave runs
    this.under = null; // (a kit's: its model's own hit clip's hips into the pose, and how much of that clip there is: sheathed/tripo.js)
    this.e = { x: 0, z: 0, vx: 0, vz: 0 }; // his body off his root (world m), and its pace
    this.root = { x: 0, y: 0, z: 0, yaw: 0, ok: false }; // his root as he was last drawn
    this.near = 1;
    this.jolt = 0;
    // ---- a reaction whose feet are this file's
    this.on = false;
    this.air = false; // ... or he hangs in the air through it: his legs swing, the rest is as on the floor
    this.kind = '';
    this.R = null; // the brain's
    this.T = 0; // s since it began
    this.t0 = 0; // ... and s of it he was still in the air: his lines begin as he comes down
    this.soft = 1; // 0..1: how much of that landing is over (`_settled`)
    this.f = [newFoot(), newFoot()]; // R, L: in the world
    this.steps = Array.from({ length: 8 }, newStep);
    this.n = this.m = 0;
    this.late = { k: -1, t: 0, x: 0, z: 0 }; // the foot that shuffles after the other
    this.gv = { x: 0, z: 0 }; // his root's pace last frame
    this.rv = { x: 0, z: 0 }; // ... as it is really going
    this.plan = { travel: NaN, side: NaN };
    this.G = new Float32Array(N); // his stance
    this.gKit = null;
    // ---- a reaction with lines of its own (reactPoses.js)
    this.g = null;
    this.stay = 0; // 1: his reaction is over and he is still on his knee; 2: up from it
    this.lies = false; // it is over, he lies on his back, and what takes him up from there begins in the next frame
    this.felled = false; // he is on his back since a reaction (in a somersault of his own he is not)
    this.S = new Float32Array(N); // his pose as it began
    this.E = new Float32Array(N); // ... as its clip ends
    this.K = new Float32Array(N); // ... this frame, with the feet `feet` gave him (his kit may lay legs of its own over them)
    this.Y = 0; // how high his root is this frame, and how much higher his kit had his pose for its own legs (model m; -1: not drawn yet)
    this.put = -1;
    this.h0 = V3(); // ... the middle of his hips in it
    this.ahead = 0; // the foot that stands ahead (0 right, 1 left)
    this.him = null; // (that man, for the lines he goes down on: reactPoses.js `himOf`)
    this.low = this.raise = 0; // m the animator's floor for a knee is lowered by (drawnAnim.js, bossBody.js), and his joints are set down by (soles.js `raise`)
    this.left = 0; // 1: in a reaction; to 0 as what is left of it goes
    this.home = 0; // how much of the way home to his stance his steel is, as a reaction ends
    this.hung = 0; // how much it hung in this one, at the most
    this.since = 0; // s since it ended
    this.down = 0; // 0..1: he is brought to his knee, or down: his legs are as his lines have them, whatever a standing man's do (joints.js)
    this.sway = 1; // how much of the lock's swaying is this file's (a clip may sway him itself)
    this.ez = 0;
    this.flat = 0; // 0..1: the pitch of his feet is `rollOf`'s alone, none of it his clip's
    this.knees = [newKnee(), newKnee()];
    this.arm = [newArm(), newArm()]; // his hands (R, L) on their way: off the shoulder, body axes
    this.hang = [newArm(), newArm()]; // his feet in the air
    this.fall = { y: 0, Y: 0, on: false }; // … his hips over his root there (model m), and his root over the floor (world m); he has landed, and is on his way down into the clip's crouch
    this.ways = [newWay(), newWay(), newWay()]; // ... his elbows', the steel's
    this.two = { ok: false, x: 0, v: 0 }; // ... how much of the free one is on the hilt
    this.trunk = TRUNK.map(() => ({ x: 0, v: 0 })); // his trunk's channels on their way
    this.bend = [0, 1].map(() => ({ ok: false, x: 0, y: 0, z: 1, v: 0 })); // which way his knees bend (world), and how fast that turns
    this.an = { x: 0, z: 0, tx: 0, tz: 0, yaw: 0 }; // where he went down (world): his planted hands' and his knees' place
    this.d = { x: 0, z: 0, vx: 0, vz: 0, bx: 0, bz: 0, ok: false }; // his hands behind his body (world m)
    this.sink = 0; // how far a leg at its end has brought him down (m), and after it
    this.pull = { x: 0, z: 0 };
    this.lift = this.up = 0; // how high the next act has his root off the floor (world m), and how high it is drawn now (model m)
    this.lean = { x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0 }; // ... and his weight, over his feet again
    this.tight = [0, 0]; // m each leg is still short of its foot
    this.hipAt = [V3(), V3()]; // where his legs hung from as these lines laid them, and how far the passes after them had moved that a frame ago
    this.hipBy = [V3(), V3()];
  }

  reset() {
    for (const s of this.slots) s.on = false;
    this.live = this.on = this.air = this.lies = this.felled = false;
    this.home = 0;
    this.e.x = this.e.z = this.e.vx = this.e.vz = 0;
    this.root.ok = this.d.ok = false;
    this.R = this.g = null;
    this.kind = '';
    this.t0 = this.jolt = this.low = this.raise = this.flat = this.left = this.down = this.sink = this.pull.x = this.pull.z = 0;
    this.lean.x = this.lean.z = this.lean.vx = this.lean.vz = this.lean.tx = this.lean.tz = 0;
  }

  /** Is he in a reaction that stays as it is (the owner's pick: LEAVE)? */
  get kept() {
    const d = this.A.host, k = d?.mode === 'react' ? d.brain.react?.kind : '';
    return !!k && !!LEAVE[d.kit?.id]?.has(k);
  }

  // ---------------------------------------------------------------- what happens to him
  /** A landed blow, as the fight's reaction read it (react.js `hit`; `o` the blow, `last` what it made of it). */
  hit(o, last) {
    const d = this.A.host;
    if (!d || !last) return;
    const yaw = fin(d.yaw), c = Math.cos(yaw), s = Math.sin(yaw);
    let x = fin(o.dir?.x), z = fin(o.dir?.z);
    const l = Math.hypot(x, z);
    if (l > 1e-6) (x /= l), (z /= l);
    const fx = l > 1e-6 ? x * c - z * s : 0, fz = l > 1e-6 ? x * s + z * c : -1;
    let cx = fin(o.cut?.x), cz = fin(o.cut?.z);
    const cl = Math.hypot(cx, cz);
    if (cl > 1e-6) (cx /= cl), (cz /= cl);
    const tx = cx * c - cz * s, tz = cx * s + cz * c;
    // where on him: off his middle (model m), and how high
    let ux = 0, uz = 0.1;
    const pt = o.point, S = d.drawScale > 0 ? d.drawScale : 1;
    if (pt && Number.isFinite(pt.x + pt.z)) {
      const px = (pt.x - d.position.x) / S, pz = (pt.z - d.position.z) / S;
      ux = clamp(px * c - pz * s, -0.3, 0.3);
      uz = clamp(px * s + pz * c, -0.2, 0.3);
    }
    const h = fin(last.height, 1.25), part = last.part === 'head' || last.part === 'leg' ? last.part : 'body', M = RT[part];
    const K = clamp(fin(last.K, 1), 0.2, 2.2), q = this._slot(part, K, !!o.heavy);
    // along the blow: over his hips a blow bends him away from it, under them it takes them from under him
    const up = part === 'body' ? clamp((h - 1.02) / 0.2, -0.7, 1) : 1;
    q.c.set(fz, 0, -fx).multiplyScalar(M.chest * up * K);
    // across it: a cut takes his front with it, one off his middle turns that side of him away
    const tw = clamp((uz * tx - ux * tz) * 6 * (1 - 0.7 * fin(last.thrust)) + (uz * fx - ux * fz) * 2.4, -1, 1);
    q.c.y += tw * M.twist * K;
    q.h.set(fz, 0, -fx).multiplyScalar(M.head * (part === 'head' ? 1 : Math.max(0.35, up)) * K);
    q.h.y += tw * M.twist * (part === 'head' ? 3 : 0.8) * K;
    q.l.set(fz, 0, -fx).multiplyScalar(M.hips * (part === 'leg' ? -0.6 : 1) * K);
    q.p.set(0, tw * M.turn * K, 0);
    q.m.set(fx, 0, fz).multiplyScalar(M.shift * K);
    q.drop = M.drop * K;
    q.arms = M.hand;
    q.hR.set(0, 0, 0);
    q.hL.set(0, 0, 0);
    q.w.copy(q.c).multiplyScalar(M.steel);
    q.kR.set(0, 0, 0);
    q.kL.set(0, 0, 0);
    if (part === 'leg') {
      // the leg it meets gives: its knee goes with the blow, that side of him comes down
      const left = o.limb?.endsWith?.('L') ? 1 : o.limb?.endsWith?.('R') ? 0 : ux > 0 ? 1 : 0;
      const hangs = fin(d.drawn?.on ? d.drawn.high?.a : d.position.y) > 0.05; // (in the air nothing holds it against the blow: it swings by itself, and he does not come down over it)
      (left ? q.kL : q.kR).set(fx, 0, fz).multiplyScalar(M.knee * K * (hangs ? 0.55 : 1));
      if (hangs) q.drop *= 0.3;
      q.p.z = (left ? -1 : 1) * 0.07 * K;
      q.c.multiplyScalar(-1); // (over the leg that gives, his chest the other way)
      q.c.y *= -1;
      q.w.multiplyScalar(-1);
    } else if (/^(upper|fore|hand)/.test(o.limb ?? '')) {
      // an arm: that hand and shoulder first
      const left = o.limb.endsWith('L') ? 1 : 0;
      (left ? q.hL : q.hR).set(fx, -0.2, fz).multiplyScalar(0.06 * K);
      q.c.y += (left ? 1 : -1) * -fz * 0.12 * K;
      q.c.x *= 0.6;
      q.c.z *= 0.6;
    }
    // his root was shoved in this very frame: he was not
    const m = o.moved;
    if (m && Number.isFinite(m.x + m.z)) this._shoved(m.x, m.z);
  }

  /** His guard, or the blow he struck with, meets steel: through the hands, the arms, the chest, into his legs. */
  jar(k, kind = '') {
    if (!(k > 0.01)) return;
    const d = this.A.host, M = RT.jar, K = clamp(k, 0.3, 2.2);
    const p = d.game?.player?.position, yaw = fin(d.yaw), c = Math.cos(yaw), s = Math.sin(yaw);
    let fx = 0, fz = -1;
    if (p) {
      const x = d.position.x - p.x, z = d.position.z - p.z, l = Math.hypot(x, z);
      if (l > 0.2) (fx = (x * c - z * s) / l), (fz = (x * s + z * c) / l);
    }
    const q = this._slot('jar', K, K > 1.2), out = kind === 'deflect' ? -0.6 : 1, sd = kind === 'wardR' ? 1 : kind === 'ward' ? -1 : 0, dn = kind === 'wardHigh' ? 1 : 0;
    q.c.set(fz, 0, -fx).multiplyScalar(M.chest * K * out);
    q.c.y += sd * M.twist * K;
    q.h.set(fz, 0, -fx).multiplyScalar(M.head * K * out);
    q.l.set(fz, 0, -fx).multiplyScalar(M.hips * K);
    q.p.set(0, sd * M.turn * K, 0);
    q.m.set(fx, 0, fz).multiplyScalar(M.shift * K);
    q.drop = M.drop * K * (1 + 0.5 * dn);
    q.arms = 1;
    q.hR.set(fx * (1 - 0.6 * dn) + sd * 0.5, -0.12 - 0.9 * dn, fz * (1 - 0.6 * dn)).multiplyScalar(M.hand * K * out);
    q.hL.copy(q.hR).multiplyScalar(0.8);
    q.w.set(fz, 0, -fx).multiplyScalar(M.steel * K);
    q.w.y += sd * M.steel * 0.7 * K;
    q.kR.set(0, 0, 0);
    q.kL.set(0, 0, 0);
  }

  _slot(part, K, heavy) {
    let q = this.slots[0];
    for (const s of this.slots) if (!s.on || (q.on && s.age > q.age)) q = s;
    q.on = q.fresh = this.live = true;
    q.age = 0;
    q.K = K;
    q.slow = heavy ? RT.slow[0] : 1;
    q.back = RT.back * (heavy ? RT.slow[1] : 1);
    q.first = part === 'jar' ? 'hand' : part === 'body' ? 'chest' : part === 'leg' ? 'hips' : 'head';
    q.at = RT.at[part];
    return q;
  }

  /** How far part `k` of slot `q` has gone, `late` s later than it would. */
  _go(q, k, late = 0) {
    const r = RT.rise[k] * q.slow, on = k === q.first || (q.at[k] ?? 0) < 0.006;
    return swing(q.age - late - (q.at[k] ?? 0) * q.slow + (on && !late ? AHEAD * r : 0), r, q.back);
  }

  _shoved(x, z) {
    this.e.x -= x;
    this.e.z -= z;
  }

  /** The piece is not on: switched off in the middle of a reaction it leaves nothing of it behind (the Lab flips it in a fight). */
  off() {
    if (this.root.ok) this.reset();
    return null;
  }

  /** Is the floor under him? */
  get landed() {
    return fin(this.A.host.position.y) < 0.03 * this.A.drawScale;
  }

  // ---------------------------------------------------------------- each frame, before his pose
  before(dt) {
    const d = this.A.host, b = d.brain, e = this.e, L = this.root;
    if (!L.ok) {
      e.x = e.z = e.vx = e.vz = 0;
      this.R = null;
      this.A._worn.set(this.A.cur);
    }
    this.live = false;
    let young = 9;
    for (const s of this.slots) {
      if (!s.on) continue;
      if (s.fresh) s.fresh = false;
      else s.age += dt;
      if (s.age > 1.1) s.on = false;
      else this.live = true;
      young = Math.min(young, s.age);
    }
    // ---- a blow of his own that is about to land is his: nothing pushes that hand off it
    const N0 = RT.near, a = d.mode === 'act' ? b.act : null;
    let near = 1;
    if (a) for (const q of a.beats) {
      if (q.feint || !Number.isFinite(q.impact)) continue;
      const s = q.impact - a.t;
      near = Math.min(near, s >= 0 ? smoothstep(N0[0], N0[1], s) : smoothstep(N0[2], N0[3], -s));
    }
    this.near = near;
    // ---- a reaction begins, goes on, ends
    const R = d.mode === 'react' ? b.react : null, kind = R ? R.kind : d.mode === 'broken' ? 'broken' : d.mode === 'dying' || (d.mode === 'dead' && this.kind === 'death') ? 'death' : '';
    // (hit in the air and down on the floor in the middle of it: from there it is a standing man's)
    const T = (R ? fin(R.t) : fin(b.modeT)) - this.t0, lands = this.air && this.landed;
    // (the change into his next form that begins on the knee a deathblow brought him to: he stays on it until that clip takes him up)
    this.lies = this.on && !!this.g?.lies && !R && d.mode !== 'act' && b.pendingPhase > d.phase;
    if (this.on && this.g?.stays && !R && this.stay < 2 && (d.mode === 'act' ? b.act?.def.transition : b.pendingPhase > d.phase)) {
      this.stay = 1;
      this.R = null;
      this.T += dt;
    } else if (this.lies) this.T += dt;
    else {
      if (R !== this.R || kind !== this.kind || (kind && (lands || T < this.T - 1e-6))) this._begin(R, kind, lands && R === this.R && kind === this.kind);
      else this.T = kind ? T : 0;
    }
    this.flat = this.on ? Math.min(1, this.flat + dt / 0.08) : 0;
    this._height();
    this.Y = fin(d.position.y);
    this.put = -1;
    this.down = clamp(this.down + (this.on && this.g && this.knees[0].k >= 0 ? dt / 0.12 : -dt / 0.2), 0, 1);
    this.left = this.on || this.air ? 1 : Math.max(0, this.left - dt / RT.arm.left);
    if (this.on || this.air) this.since = 0;
    else if ((this.since += dt) > RT.slack.home[d.mode === 'act' ? 1 : 0][1]) this.home = 0;
    this.felled = (this.on || this.felled) && this.A.cur[P.pitch] < -0.95;
    if (!this.on) for (const f of this.f) f.had = f.need *= Math.exp(-9 * dt); // (a heel that is up goes down with him, not at once)
    // ---- the lag: he comes after his root
    if (dt > 0) {
      if (L.ok && dt > 0.004) {
        const u = 1 - Math.exp(-18 * dt);
        this.rv.x += ((d.position.x - L.x) / dt - this.rv.x) * u;
        this.rv.z += ((d.position.z - L.z) / dt - this.rv.z) * u;
        if (Math.hypot(this.rv.x, this.rv.z) > 14 || !Number.isFinite(this.rv.x + this.rv.z)) this.rv.x = this.rv.z = 0; // (a jump back goes 11 m/s: that is still a speed)
      }
      const v = d.pilot?.groundVel, m = R ? Math.min(1, RT.carry / Math.max(RT.carry, Math.hypot(fin(v?.x), fin(v?.z)))) : 0, vx = fin(v?.x) * m, vz = fin(v?.z) * m;
      if (this.on && R) {
        e.vx -= vx - this.gv.x;
        e.vz -= vz - this.gv.z;
      }
      this.gv.x = vx;
      this.gv.z = vz;
      const w = RT.lag, k = Math.exp(-w * dt), ux = (e.vx + w * e.x) * dt, uz = (e.vz + w * e.z) * dt;
      e.x = (e.x + ux) * k;
      e.z = (e.z + uz) * k;
      e.vx = (e.vx - w * ux) * k;
      e.vz = (e.vz - w * uz) * k;
      if (Math.hypot(e.x, e.z) > 1.2 || !Number.isFinite(e.x + e.z + e.vx + e.vz)) e.x = e.z = e.vx = e.vz = 0;
      this._dragged(dt);
    }
    // (the jolt of a guard's contact, a parry, a blow turned in passing: no slot of the fight's comes with it)
    const j = fin(d.jolt);
    if (j > this.jolt + 0.04 && young > 0.02) this.jar(j < 0.35 ? 0.9 : 0.6 + j, kind);
    this.jolt = j;
  }

  /** How high his root is drawn is these lines' too while they have him (drawnBody.js `_rise`: the twin of a clip may lift him for
   *  feet that are not these): on the floor, and up to where his next act takes him up in the last of them. */
  _height() {
    const d = this.A.host, B = d.drawn, R = this.on && this.g ? B?.rise : null, D = R && this.lift && this.R ? this.R.clip.dur + fin(this.R.extra) - this.t0 : 0;
    const y = D ? this.lift * smoothstep(D - 0.25, D, this.T) : 0;
    this.up = y / this.A.drawScale;
    if (!R || !B.high) return;
    d.position.y = R.was = fin(B.high.a) + y;
    R.gap = 0;
  }

  /** … and after it: his root as he was drawn. */
  after() {
    const d = this.A.host, L = this.root;
    L.x = d.position.x;
    L.y = fin(d.position.y);
    L.z = d.position.z;
    L.yaw = fin(d.yaw);
    L.ok = true;
    const w = this.A._worn, cur = this.A.cur;
    if (this.lies) this._laid(cur);
    if (!this.flier) return;
    // (the pose he was drawn in, over his own floor again)
    const x = this.put >= 0 ? this.put : w[P.bodyY] - cur[P.bodyY];
    if (x > 1e-5) for (const i of LIFT) w[i] -= x;
  }

  /** A kit with legs of its own between the street and the air, which it lays over these (halcyon/airLegs.js, piece `poses`), or null. */
  get flier() {
    const L = this.A.pieces?.poses ? this.A.host.airLegs : null;
    return L?.on ? L : null;
  }

  /** … and how far that holds his body back behind his root (model m). */
  _behind() {
    const L = this.flier;
    return L ? fin(L.y - L.h + L.sink) : 0;
  }

  _begin(R, kind, lands = false) {
    const A = this.A, d = A.host, was = this.on, clip = R?.clip ?? d.brain.clip, T = R ? fin(R.t) : kind ? fin(d.brain.modeT) : 0;
    this.R = R;
    this.kind = kind;
    this.t0 = lands && LINED.has(kind) ? T : 0;
    this.soft = lands ? 0 : 1;
    this.T = T - this.t0;
    this.n = this.stay = 0;
    this.g = null;
    this.lift = this.up = 0; // m (the world's, the joints'): how high his root is drawn (`_height`)
    const flew = this.air, his = KINDS.has(kind) && !!clip && !LEAVE[d.kit?.id]?.has(kind) && !OWN[d.kit?.id]?.has(kind);
    this.on = his && this.landed;
    this.air = his && !this.on;
    this.low = this.raise = 0;
    this.him = null;
    if (!his) return;
    if (kind === 'executed') for (const q of this.slots) q.on = false; // (its lines are that blow's way through him)
    // (caught in a somersault: a whole turn of it is none, he does not go round again to be rid of it)
    if (!was && !flew) for (const i of BODY3) (A.cur[i] = wrapAngle(A.cur[i])), (A._worn[i] = wrapAngle(A._worn[i]));
    // (a guard is there in its first frame)
    const was0 = A._worn, at = AT_ONCE.has(kind);
    // (what the last one's legs still asked of his hips when it was over has gone by now, but for what he still wears of it)
    if (!was && !flew) {
      const k = smoothstep(0, 1, this.left) * this.near;
      this.pull.x *= k;
      this.pull.z *= k;
      this.sink *= k;
    }
    if (!flew) for (const f of this.hang) f.ok = false;
    if (!was) this._knew(was0);
    if (!was && !flew) for (let i = 0; i < TRUNK.length; i++) (this.trunk[i].x = A.cur[TRUNK[i]] - (TRUNK[i] === P.bodyY ? this._behind() : 0)), (this.trunk[i].v = 0);
    this._chest(was0);
    for (let i = 0; i < 2; i++) {
      const a = this.arm[i];
      if (at) a.ok = false;
      else if (!(was || flew) || !a.ok) this._held(i, was0, this.root); // (where his root was, drawn like that)
      // (what is left of the reaction before it; one that is long over, or that he died in, leaves nothing)
      const k = was || flew ? 1 : 0;
      a.down0 = a.down * k;
      a.own0 = a.own * k;
      a.bare0 = a.bare * k;
      a.off.multiplyScalar(k);
      a.down = a.own = a.bare = 0;
    }
    if (at) this.two.ok = false;
    else if (!(was || flew)) (this.two.ok = true), (this.two.x = was0[P.twoHand]), (this.two.v = 0);
    if (kind === 'lock') this.sway = this._stillIn(d.brain.clip ?? clip);
    if (!this.on) {
      if (!flew) this._hung(0), this._hung(1), (this.fall.y = fin(this.A.cur[P.bodyY])), (this.fall.Y = fin(d.position.y));
      return;
    }
    if (!was) this._stand(flew);
    for (const f of this.hang) f.ok = false;
    for (const q of this.hipBy) q.set(0, 0, 0);
    // (out of the air: from where he hung, which is no clip's)
    const C = this.A.cur, y = C[P.bodyY], fell = flew && !this.flier;
    if (fell) C[P.bodyY] = this.fall.y;
    this._lines(R, kind, clip, flew);
    C[P.bodyY] = y;
    this.fall.on = fell && !this.g;
    this._plan();
    // (a foot that comes down with him while the other one steps: to the floor under it)
    const first = this.n ? this.steps[0].k : -1;
    for (let i = 0; i < 2; i++) if (this.on && i !== first && this.f[i].up) this._off(i, 0.08 + 0.2 * this.f[i].y, this.f[i].x, this.f[i].z, this.f[i].yaw, 0, 0, this.f[i].keep, this.f[i].by);
  }

  /** How little a clip moves him while it holds: 1 for a picture, 0.3 for one whose keys sway by themselves. */
  _stillIn(clip) {
    if (!clip?.kit?.evalClip || !(clip.dur > 1)) return 1;
    let z = 0;
    for (let i = 0; i < 4; i++) {
      clip.kit.evalClip(this.E, clip, 0.5 + 0.17 * i, STILL);
      const v = this.E[P.bodyZ] + 0.5 * this.E[P.pitch], w = i ? Math.abs(v - this.ez) : 0;
      this.ez = v;
      z += w;
    }
    return 1 - 0.7 * smoothstep(0.01, 0.04, z);
  }

  /** A clip begins (the animator's `play`): his hands and the pitch of his feet were not his clip's, and go on from where they are. */
  handOver() {
    if (!this.on) return;
    this._given(FLAT);
    if (this.g) this._given(KNEES);
    if (this.g?.front) this._given(ARMS);
  }

  /** The channels `I` as he is drawn, at rest: what lies between them and his clip's is no speed he had (joins.js throws him on at it
   *  into the next clip but one). */
  _given(I) {
    const { cur, _worn: w, joins: J } = this.A;
    for (const i of I) {
      cur[i] = w[i];
      if (J) (J.prev[i] = w[i]), (J.vel[i] = 0);
    }
    if (J && I === ARMS) J.bHas = false; // (the blade)
  }

  /** All of him but his feet as his clip left him lying. */
  _laid(p) {
    for (const I of LAID) for (const i of I) p[i] = this.E[i];
  }

  /** The lines this reaction is played on, if it has any (reactPoses.js), round this man in this stance. */
  _lines(R, kind, clip, fell) {
    const A = this.A, d = A.host, G = this._guard(), HS = A.drawScale, an = this.an, low = A.pieces?.feet ? A.sole.raise : 0;
    for (const n of this.knees) n.k = -1;
    if (!LINED.has(kind)) return;
    // (which of his feet is ahead now, or will be when it is down)
    const [r, l] = this.f, ahead = (((r.fly ? r.x1 : r.x) - (l.fly ? l.x1 : l.x)) * Math.sin(fin(d.yaw)) + ((r.fly ? r.z1 : r.z) - (l.fly ? l.z1 : l.z)) * Math.cos(fin(d.yaw))) / HS;
    const st = styleOf(d.kit?.id), him = himOf(G, this._mid(G, _u), A.sole, low, st);
    him.fell = fell;
    this._mid(A.cur, this.h0);
    him.was = { z: this.h0.z, pitch: A.cur[P.pitch], sx: A.cur[P.spX] };
    const o = caught(him, Math.abs(ahead) > 0.12 ? Math.sign(ahead) : him.m), D = (kind === 'broken' ? fin(d.brain.T?.posture?.breakTime, clip.dur) : clip.dur + fin(R?.extra)) - this.t0;
    const g0 = this._way(9), yaw = fin(d.yaw), c = Math.cos(yaw), s = Math.sin(yaw), wx = g0[0], wz = g0[1];
    let e = null;
    if (kind === 'executed' && (st.down ? d.brain.pendingPhase : st.flat && d.brain.pendingPhase === st.flat) && clip.kit?.evalClip) {
      // (as the clip he is drawn in leaves him: that is where his next act takes him up. Its keys may have him lifted: `up`, twin.js)
      const own = d.brain.clip ?? clip, up = own.up?.length ? fin(own.up[own.up.length - 1][1]) : 0;
      own.kit.evalClip(this.E, own, D, STILL);
      e = himOf(this.E, this._mid(this.E, _u), A.sole, low, st);
      e.h += up / HS;
      this.lift = up;
    }
    const g = (this.g = programOf(kind, D, o, st, (wx * c - wz * s) / HS, (wx * s + wz * c) / HS, e));
    if (!g) {
      this.on = false;
      return;
    }
    this.him = him;
    this.raise = low;
    this.low = KNEE - him.kn;
    this.ahead = (g.m ?? o.m) > 0 ? 0 : 1;
    this.S.set(A.cur);
    this._mid(this.S, this.h0);
    an.x = an.tx = d.position.x + wx;
    an.z = an.tz = d.position.z + wz;
    an.yaw = yaw;
    for (let i = 0; i < g.knees.length; i++) {
      const n = this.knees[i], q = g.knees[i];
      n.k = q.foot === 'f' ? this.ahead : 1 - this.ahead;
      n.from = q.from;
      n.land = q.land ?? 0;
      n.to = q.to ?? 1e9;
      n.x = an.x + HS * (q.x * c + q.z * s);
      n.z = an.z + HS * (q.z * c - q.x * s);
      n.w = 0;
    }
  }

  // ---------------------------------------------------------------- the feet
  /** His feet as they were last drawn, in the world (`flew`: hanging). */
  _stand(flew) {
    const A = this.A, L = this.root, HS = A.drawScale, c = Math.cos(L.yaw), s = Math.sin(L.yaw), G = this._guard();
    for (let i = 0; i < 2; i++) {
      const F = A.feet[i], f = this.f[i], o = i ? P.lF : P.rF, C = A.cur;
      if (F.init && F.lock) {
        f.x = F.wx;
        f.z = F.wz;
        f.yaw = F.wyaw;
        f.y = 0;
      } else {
        // (a man whose legs hang from a pose has no feet of the planner's: anim.js `aloft`)
        const own = F.init, x = own ? fin(F.ox, G[o]) : C[o], z = own ? fin(F.oz, G[o + 2]) : C[o + 2], y = Math.max(0, (own ? fin(F.oy, ANK) : C[o + 1]) - ANK);
        f.x = L.x + HS * (x * c + z * s);
        f.z = L.z + HS * (z * c - x * s);
        f.yaw = L.yaw + (own ? fin(F.oyaw, G[i ? P.lFy : P.rFy]) : C[i ? P.lFy : P.rFy]);
        f.y = y;
      }
      const q = this.hang[i];
      if (flew && q.ok) (f.x = q.x), (f.z = q.z), (f.y = Math.max(0, (q.y - fin(A.host.position.y)) / HS - ANK));
      f.fly = f.knee = false;
      f.up = f.y > 0.012;
      f.roll = f.to = f.r1 = A.rollAt[i];
    }
  }

  /** His stance, as the animator's channels: the one his reaction starts from and comes back to (a form has its own). */
  _guard() {
    const kit = (this.A.host.brain.clip ?? this.R?.clip)?.kit; // (the clip he is drawn in: a body with a guard of its own has that one)
    if (kit?.duelStance && kit !== this.gKit) {
      this.gKit = kit;
      kit.duelStance(this.G, STILL);
    }
    return this.G;
  }

  /** How far his root still goes in `s` s (world m) → _go. */
  _way(s) {
    const d = this.A.host, R = this.R;
    _go[0] = _go[1] = 0;
    if (!R || !(R.travel || R.side)) return _go;
    const yaw = fin(d.yaw), fx = Math.sin(yaw), fz = Math.cos(yaw), T = Math.max(0.05, Math.min(R.clip.dur, 0.45));
    const k = ease(clamp((R.t + s) / T, 0, 1)) - fin(R.moved);
    _go[0] = (fx * fin(R.travel) - fz * fin(R.side)) * k;
    _go[1] = (fz * fin(R.travel) + fx * fin(R.side)) * k;
    return _go;
  }

  /** Where his hips will be in `s` s (world) → _v. */
  _hipsAt(s, G) {
    const d = this.A.host, e = this.e, w = RT.lag, HS = this.A.drawScale, k = Math.exp(-w * s), g = this._way(s);
    const yaw = fin(d.yaw), c = Math.cos(yaw), q = Math.sin(yaw), x = G[P.bodyX] * HS, z = G[P.bodyZ] * HS;
    _v.set(d.position.x + g[0] + (e.x + (e.vx + w * e.x) * s) * k + x * c + z * q, 0, d.position.z + g[1] + (e.z + (e.vz + w * e.z) * s) * k + z * c - x * q);
    return _v;
  }

  /** The steps of the reaction that begins: the foot behind catches him, the other comes after. */
  _plan() {
    const d = this.A.host, S = RT.step, HS = this.A.drawScale, G = this._guard(), f = this.f, R = this.R, g = this.g, n = this.knees[0];
    this.plan.travel = R?.travel;
    this.plan.side = R?.side;
    this.n = this.m = 0;
    this.late.k = -1;
    for (const q of f) {
      q.r1 = q.roll;
      q.keep = q.since = q.by = 0;
      q.k0 = this.T;
    }
    if (this.kind === 'lock') return; // (he steps as the two of them move: `_track`)
    const w = this._way(9), gx = w[0], gz = w[1], yaw = fin(d.yaw), c = Math.cos(yaw), q = Math.sin(yaw);
    // where each foot will stand at the end of the way: its place in his guard, or where he goes down
    for (let i = 0; i < 2; i++) {
      const sp = g?.spot?.[i === this.ahead ? 'f' : 'b'], o = i ? P.lF : P.rF, a = _at[i];
      const x = (sp ? sp[0] : G[o]) * HS, z = (sp ? sp[1] : G[o + 2]) * HS;
      a.x = f[i].x;
      a.z = f[i].z;
      a.gx = d.position.x + gx + x * c + z * q;
      a.gz = d.position.z + gz + z * c - x * q;
      a.gw = yaw + (sp ? sp[2] : G[i ? P.lFy : P.rFy]);
      a.gone = false;
      // (his first knee comes down on a foot he already has there; the second one's has a step of its own)
      if (g && n.k === i) (f[i].keep = TUCK), (f[i].by = this.T + n.land);
    }
    if (g?.hop) return this._hop();
    if (g?.way) return this._driven();
    let ux = gx - this.e.x, uz = gz - this.e.z;
    const way = Math.hypot(ux, uz);
    if (way > 1e-3) (ux /= way), (uz /= way);
    const far = (a) => Math.hypot(a.gx - a.x, a.gz - a.z) / HS;
    // the one that is further along the way he is driven; one that is in the air already goes on
    let k = f[0].up !== f[1].up ? (f[0].up ? 0 : 1) : (_at[1].x - _at[0].x) * ux + (_at[1].z - _at[0].z) * uz > 0 ? 1 : 0;
    if (way < 0.04 * HS && f[0].up === f[1].up) k = far(_at[1]) > far(_at[0]) ? 1 : 0;
    if (g?.fell) k = n.k; // (the leg he comes down on, back under him)
    let t = this.T + (f[k].up ? 0 : g ? 0.03 : 0.012), idle = 0;
    const hipOff = DIM.hip[0] * HS, reach = g ? 0.78 : S.reach[1], slow = g ? 1.3 : 1;
    while (this.n < 6 && idle < 2) {
      // (the foot under a knee that comes down points ahead: one that is turned out has his shin lie across him, the knee in the air)
      const a = _at[k], m = far(a) + (g && n.k === k ? 0.12 * Math.max(0, Math.abs(wrapAngle(a.gw - f[k].yaw)) - 0.35) : 0);
      if (m < S.off && !(this.n < 2 && f[k].up && !a.gone)) {
        idle++;
        k = 1 - k;
        continue;
      }
      idle = 0;
      const dur = g?.fell && n.k === k ? n.land : clamp((S.dur[0] + S.dur[1] * m) * slow, S.dur[2], S.dur[3]), s = t + dur - this.T;
      const h = this._hipsAt(s, G), sd = k ? hipOff : -hipOff, hx = h.x + sd * c, hz = h.z - sd * q;
      let x = a.gx, z = a.gz;
      // (the foot under a knee that comes down is on its toes: its ankle is nearer than its spot)
      const r = Math.hypot(x - hx, z - hz) / HS, there = r <= reach || (!!g && n.k === k);
      if (!there) {
        x = hx + ((x - hx) * S.reach[0]) / r;
        z = hz + ((z - hz) * S.reach[0]) / r;
      }
      const st = this.steps[this.n++], back = ((x - a.x) * q + (z - a.z) * c) / HS; // (+ forwards)
      st.k = k;
      st.t = t;
      st.dur = dur;
      st.x = x;
      st.z = z;
      st.yaw = a.gw;
      st.h = Math.min(S.lift[2], S.lift[0] + S.lift[1] * m);
      st.roll = back < -0.06 ? S.roll : back > 0.1 ? -0.14 : 0.06;
      st.keep = st.by = 0;
      if (g && n.k === k) (st.keep = TUCK), (st.by = n.land);
      st.done = false;
      a.x = x;
      a.z = z;
      a.gone = true;
      // the other one: once this one has his weight, sooner if its leg comes to an end
      const o = _at[1 - k], so = k ? -hipOff : hipOff;
      let end = t + dur + S.dwell;
      for (let v = t; v < end; v += 0.02) {
        const p = this._hipsAt(v - this.T, G);
        if (Math.hypot(o.x - p.x - so * c, o.z - p.z + so * q) > reach * HS) {
          end = v;
          break;
        }
      }
      t = Math.max(t + dur * 0.96, end);
      k = 1 - k;
    }
  }

  /** Off his knee and back: he is borne over the foot he knelt on; the one that stood ahead has no weight on it, and comes back
   *  first; then that one, behind him. */
  _driven() {
    const g = this.g, first = g.cross ? 1 - this.ahead : this.ahead;
    for (let i = 0; i < g.steps.length; i++) {
      const k = i ? 1 - first : first, a = _at[k], st = this.steps[this.n++], w = g.steps[i];
      st.k = k;
      st.t = w[0];
      st.dur = w[1];
      st.x = a.gx;
      st.z = a.gz;
      st.yaw = a.gw;
      st.h = w[2];
      st.roll = g.heel ?? 0.22;
      st.keep = g.heel ?? 0;
      st.by = 0;
      if (this.knees[0].k === k) (st.keep = TUCK), (st.by = this.knees[0].land);
      st.done = false;
      this.f[k].keep = 0;
    }
    // (its heel comes down as he goes over it)
    this.f[1 - first].by = this.T + 0.2;
  }

  /** A jump: off the near foot, down on the far one first. */
  _hop() {
    const S = RT.step, g = this.g, T = Math.min(this.R.clip.dur, 0.45) / 0.42, far = g.off === 'f' ? this.ahead : 1 - this.ahead;
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 - far : far, a = _at[k], st = this.steps[this.n++];
      st.k = k;
      st.t = this.T + (i ? 0.125 : 0.02) * T;
      st.dur = (i ? 0.25 : 0.245) * T;
      st.x = a.gx;
      st.z = a.gz;
      st.yaw = a.gw;
      st.h = i ? 0.085 : 0.07;
      st.roll = S.roll;
      st.keep = st.by = 0;
      st.done = false;
    }
  }

  /** Foot `k` off the floor, to (x, z) of the world in `dur` s. */
  _off(k, dur, x, z, yaw, h, roll, keep = 0, by = 0) {
    const f = this.f[k];
    f.fly = true;
    f.up = f.knee = false;
    f.s = 0;
    f.dur = Math.max(0.06, dur);
    f.x0 = f.x;
    f.z0 = f.z;
    f.y0 = f.y;
    f.w0 = f.yaw;
    f.x1 = x;
    f.z1 = z;
    f.w1 = yaw;
    f.h = h;
    f.r0 = f.roll;
    f.r1 = roll;
    f.keep = keep;
    f.by = by;
  }

  /** Down on a knee and pushed: he shuffles after his root, the leg that kneels first, then the other. */
  _shuffle(k, dx, dz) {
    const f = this.f[k], keep = f.keep;
    this._off(k, 0.15, f.x + dx, f.z + dz, f.yaw, 0.03, keep, keep);
    for (const n of this.knees) {
      if (n.k !== k || this.T < n.from || this.T >= n.to) continue;
      f.knee = true;
      n.x0 = n.x;
      n.z0 = n.z;
      n.x1 = n.x + dx;
      n.z1 = n.z + dz;
    }
  }

  /** The lock: the two of them shift over the floor, and he steps under it, one foot at a time. */
  _track(c, s, px, pz, HS) {
    const f = this.f, cur = this.A.cur, S = RT.step;
    if (f[0].fly || f[1].fly || Math.min(f[0].since, f[1].since) < 0.05) return;
    let k = -1, m = 0, gx = 0, gz = 0;
    for (let i = 0; i < 2; i++) {
      const o = i ? P.lF : P.rF, x = cur[o] * HS, z = cur[o + 2] * HS;
      const wx = px + x * c + z * s + this.rv.x * 0.13, wz = pz + z * c - x * s + this.rv.z * 0.13, q = Math.hypot(wx - f[i].x, wz - f[i].z) / HS;
      if (q > m) (m = q), (k = i), (gx = wx), (gz = wz);
    }
    if (m > S.off * (this.T < 0.3 ? 1 : 1.5)) this._off(k, 0.115 + 0.08 * m, gx, gz, fin(this.A.host.yaw) + cur[k ? P.lFy : P.rFy], 0.03 + 0.05 * m, 0.05);
  }

  /** Off the knee his reaction left him on, once his clip has his hips further from it than his thigh goes: that foot to where the
   *  clip has it, and then all of him is the clip's. */
  _getUp(c, s, px, pz, HS) {
    const n = this.knees[0], cur = this.A.cur, f = this.f[n.k];
    if (this.T < n.to) {
      if (this.A.blendT < this.A.blendDur) return;
      this._hips(cur);
      const h = _hip[n.k], K = this._kneeIn(n, c, s, HS);
      if (Math.hypot(h.x - K.x, h.y - K.y, h.z - K.z) < DIM.thigh * 1.03 && Math.hypot(h.x - K.x, h.z - K.z) < DIM.thigh * 0.8) return;
      const o = n.k ? P.lF : P.rF, x = cur[o] * HS, z = cur[o + 2] * HS;
      n.to = this.T;
      this._off(n.k, 0.2, px + x * c + z * s, pz + z * c - x * s, fin(this.A.host.yaw) + cur[n.k ? P.lFy : P.rFy], 0.05, 0);
    } else if (!f.fly) this.stay = 2;
  }

  /** His feet this frame (the animator's channels and its record of them). False: they are not this file's. */
  feet(dt) {
    const A = this.A, d = A.host, g = this.g;
    if (!this.on) return false;
    if (this.R && (this.R.travel !== this.plan.travel || this.R.side !== this.plan.side)) this._plan();
    const cur = A.cur, HS = A.drawScale, yaw = fin(d.yaw), px = fin(d.position.x), pz = fin(d.position.z), c = Math.cos(yaw), s = Math.sin(yaw), T = this.T, an = this.an;
    let still = true;
    for (let i = 0; i < this.n; i++) {
      const st = this.steps[i];
      if (st.done) continue;
      still = false;
      // (in its turn; or now, its leg at its end)
      if (this.f[st.k].fly || (T < st.t && !(this.tight[st.k] > 0.004))) continue;
      st.done = true;
      this.tight[st.k] = 0;
      this._off(st.k, st.dur, st.x, st.z, st.yaw, st.h, st.roll, st.keep, st.by);
    }
    if (this.kind === 'lock') this._track(c, s, px, pz, HS);
    if (this.stay) this._getUp(c, s, px, pz, HS);
    if (g) {
      if (still && this.m < g.more.length && T >= g.more[this.m].t) {
        const q = g.more[this.m++], k = q.foot === 'f' ? this.ahead : 1 - this.ahead;
        this._off(k, q.dur, an.tx + HS * (q.x * c + q.z * s), an.tz + HS * (q.z * c - q.x * s), yaw + q.yaw, q.h, q.roll, q.roll, 0);
      }
      const w = this._way(9), dx = px + w[0] - an.tx, dz = pz + w[1] - an.tz, late = this.late;
      if (late.k >= 0 && T >= late.t && !this.f[late.k].fly) {
        this._shuffle(late.k, late.x, late.z);
        late.k = -1;
      } else if (!g.hop && still && late.k < 0 && !this.f[0].fly && !this.f[1].fly && Math.hypot(dx, dz) > RT.shove * HS) {
        an.tx += dx;
        an.tz += dz;
        const k = this.knees[0].k >= 0 ? this.knees[0].k : 1 - this.ahead;
        this._shuffle(k, dx, dz);
        late.k = 1 - k;
        late.t = T + 0.13;
        late.x = dx;
        late.z = dz;
      }
      const u = 1 - Math.exp(-16 * dt);
      an.x += (an.tx - an.x) * u;
      an.z += (an.tz - an.z) * u;
    }
    for (let i = 0; i < 2; i++) {
      const f = this.f[i], F = A.feet[i], o = i ? P.lF : P.rF, oy = i ? P.lFy : P.rFy;
      if (f.fly) {
        f.s = Math.min(1, f.s + dt / f.dur);
        const e = f.s * f.s * f.s * (10 - 15 * f.s + 6 * f.s * f.s); // (off the floor before it goes anywhere)
        f.x = lerp(f.x0, f.x1, e);
        f.z = lerp(f.z0, f.z1, e);
        f.yaw = f.w0 + wrapAngle(f.w1 - f.w0) * e;
        f.y = f.y0 * (1 - e) + Math.sin(Math.PI * f.s) * f.h;
        if (f.knee) {
          f.to = f.keep;
          for (const n of this.knees) if (n.k === i) (n.x = lerp(n.x0, n.x1, e)), (n.z = lerp(n.z0, n.z1, e));
        } else f.to = lerp(f.r0, f.r1, smoothstep(0.4, 1, f.s)) + (f.r1 < 1 ? 0.35 : 0) * Math.sin(Math.PI * f.s) * (f.r1 > 0.1 ? 1 : 0.6);
        if (f.s >= 1) {
          f.fly = false;
          f.y = f.since = 0;
          f.k0 = T;
        }
      } else {
        f.since += dt;
        f.y = 0;
        f.to = lerp(f.r1, f.keep, f.by > f.k0 + 0.03 ? smoothstep(f.k0, f.by, T) : smoothstep(0, 0.08, f.since));
      }
      const wx = (f.x - px) / HS, wz = (f.z - pz) / HS;
      cur[o] = wx * c - wz * s;
      cur[o + 1] = ANK + f.y;
      cur[o + 2] = wx * s + wz * c;
      cur[oy] = wrapAngle(f.yaw - yaw);
      // (the planners' own record: whoever has his feet next goes on from here)
      F.init = F.own = true;
      F.hold = F.told = F.led = F.down = false;
      F.lock = !f.fly;
      F.mode = f.fly ? 1 : 0;
      F.s = f.fly ? f.s : 1;
      F.wx = F.qx = f.x;
      F.wz = F.qz = f.z;
      F.wyaw = F.qyaw = f.yaw;
      F.prevU = 0;
      F.ox = cur[o];
      F.oy = cur[o + 1];
      F.oz = cur[o + 2];
      F.oyaw = cur[oy];
    }
    this.K.set(cur);
    return true;
  }

  /** Leg `fi` of the pose `p` onto its foot, rolled as this file has it, the knee where `_swivel` turned it. False: it is not this
   *  file's (a heel that is still up as a reaction ends goes down by and by, in whoever's step). */
  _leg(leg, p, fi, ki, yi, ffi) {
    const A = this.A, R = A.rollAt, k = fi === P.lF ? 1 : 0, f = this.f[k], dt = fin(A.frameDt);
    if (this.on) {
      f.roll = f.to;
      f.pit = R[k] = this._rolled(k);
    } else if (this.felled && Math.abs(R[k]) > 1e-3) {
      // (on his back still: his toes come by and by to where his next clip has them, which turns his foot itself)
      HeroAnimator.prototype._leg.call(A, leg, p, fi, ki, yi, ffi);
      const his = this._pitch(leg);
      f.pit = his + (R[k] = (f.pit - his) * Math.exp(-7 * dt));
    } else if (!A.pieces.walk && (Math.abs(R[k]) > 1e-3 || f.need > 1e-3)) R[k] = R[k] < 0 ? R[k] * Math.exp(-40 * dt) : Math.max(R[k] * Math.exp(-40 * dt), f.need);
    else {
      if (f.need > 1e-3) R[k] = Math.max(R[k], f.need * Math.exp(40 * dt));
      return false;
    }
    if (this.on) f.pit = R[k] = this._reached(leg, p, k, R[k]);
    const rate = A.kneeRate, x = p[fi], y = p[fi + 1], z = p[fi + 2], h = R[k];
    if (this.on) A.kneeRate = 0;
    this._ankle(p, k, _w, h);
    p[fi] = _w.x;
    p[fi + 1] = _w.y;
    p[fi + 2] = _w.z;
    HeroAnimator.prototype._leg.call(A, leg, p, fi, ki, yi, ffi);
    if (this.on && this.flat < 0.99) {
      // (just out of the air his toes still hang: they come to the floor and no lower)
      rollSole(A.sole.feet[k], this._pitch(leg), _rl);
      const least = ANK + _rl.up;
      if (_w.y < least - 0.002) {
        p[fi + 1] = least;
        HeroAnimator.prototype._leg.call(A, leg, p, fi, ki, yi, ffi);
      }
    }
    A.kneeRate = rate;
    p[fi] = x;
    p[fi + 1] = y;
    p[fi + 2] = z;
    if (Math.abs(h) > 1e-3) leg.foot.quaternion.multiply(_qi.set(Math.sin(h / 2), 0, 0, Math.cos(h / 2)));
    return true;
  }

  /** The pitch `h` of foot `k` (rad), and more of it if the hip on the rig is that far off: what he was doing as he was hit goes on for
   *  a while once these lines have begun (joins.js, and the joint pass's stance), and a leg at its end behind him brings its heel up
   *  before it drags its toes. */
  _reached(leg, p, k, h) {
    const f = this.f[k], r = this.A.rig, o = k ? P.lF : P.rF, fy = p[P.yaw] + p[k ? P.lFy : P.rFy];
    _v.copy(leg.thigh.position).applyQuaternion(r.pelvis.quaternion).add(r.pelvis.position).applyQuaternion(r.body.quaternion).add(r.body.position);
    this.hipAt[k].copy(_v);
    if (f.fly || f.knee) return h;
    if (this.g) _v.add(this.hipBy[k]);
    if ((_v.x - p[o]) * Math.sin(fy) + (_v.z - p[o + 2]) * Math.cos(fy) < 0.12) return h;
    const most = Math.max(h, Math.min(RT.tiptoe, h + RT.heel[0] * fin(this.A.frameDt)));
    for (let n = 0; n < 3; n++) {
      const short = this._ankle(p, k, _w, h).distanceTo(_v) - 0.985 * LEG;
      if (!(short > 0.002)) break;
      f.had = f.need = h = Math.min(most, h + short / 0.13);
    }
    return h;
  }

  /** The pitch of a leg's foot as it is on the rig now (rad: + its heel up). */
  _pitch(leg) {
    const r = this.A.rig;
    _qd.copy(r.body.quaternion).multiply(r.pelvis.quaternion).multiply(leg.thigh.quaternion).multiply(leg.shin.quaternion).multiply(leg.foot.quaternion);
    _u.set(0, 0, 1).applyQuaternion(_qd);
    return Math.atan2(-_u.y, _u.z);
  }

  /** The pitch of foot `k` (rad: + its heel up) this frame. */
  _rolled(k) {
    const f = this.f[k], at = this.A.rollAt[k], r = at + (f.to - at) * (1 - Math.exp(-40 * fin(this.A.frameDt)));
    return f.need > 1e-3 ? Math.max(r, f.need) : r; // (its toes up as well: on his back, and at a heel that comes down first)
  }

  // ---------------------------------------------------------------- the lines of a break, a deathblow, a death, a jump
  /** The animator's target `p` as his clip has it: with this reaction's own lines over it. */
  perform(p) {
    const g = this.g, t = this.T, S = this.S;
    if (!(this.on || this.air) || this.stay) return;
    if (this.kind === 'lock') return this._press(p, t);
    if (!g) {
      if (this.on && SETTLED.has(this.kind)) this._settled(p);
      return this._breath(p, t);
    }
    for (let i = 0; i < LINES.length; i++) {
      const K = g[LINES[i]];
      if (K) p[CHAN[i]] = line(K, t, S[CHAN[i]]);
    }
    const B = g.breath;
    if (B) {
      const w = smoothstep(B[0], B[0] + 0.5, t) * (1 - smoothstep(B[1] - 0.4, B[1], t)), b = Math.sin((t * TAU) / 2.3);
      if (g.supine) {
        // (on his back: his chest comes up off the floor, his head stays on it)
        const u = (0.5 + 0.5 * b) * w;
        p[P.spX] += 0.024 * u;
        p[P.pitch] += 0.006 * u;
        p[P.hdX] -= 0.1 * u;
      } else {
        p[P.spX] += 0.036 * b * w;
        p[P.pitch] += 0.014 * b * w;
        p[P.hdX] -= 0.022 * Math.sin((t * TAU) / 2.3 - 0.6) * w;
      }
    }
    this._hips(p);
    const H = g.hip, h = this.h0, mx = (_hip[0].x + _hip[1].x) / 2, my = (_hip[0].y + _hip[1].y) / 2, mz = (_hip[0].z + _hip[1].z) / 2;
    let x = H.x ? line(H.x, t, h.x) - mx : 0, y = H.y ? line(H.y, t, h.y, g.fell) : my, z = H.z ? line(H.z, t, h.z) - mz : 0;
    if (g.falls && t < g.falls) {
      // (caught lower than he stands: he goes on down from there, he does not come up to fall)
      const over = y - Math.max(h.y, g.hk) - 0.01, w = 0.03;
      if (over > -w) y -= over < w ? ((over + w) * (over + w)) / (4 * w) : over;
    }
    y -= my;
    // (the leg that is to lift him shakes)
    for (let i = 0; i < g.shake.length; i += 2) {
      const w = smoothstep(g.shake[i], g.shake[i] + 0.14, t) * (1 - smoothstep(g.shake[i + 1] - 0.1, g.shake[i + 1], t));
      if (w > 0) (x += 0.005 * w * Math.sin(47 * t)), (y += 0.004 * w * Math.sin(61 * t + 1));
    }
    // his hips over a knee that is down
    const c = this._cos(), s = this._sin(), HS = this.A.drawScale;
    let up = 0;
    for (const n of this.knees) {
      if (n.k < 0 || t < n.from || t >= n.to) continue;
      this._kneeIn(n, c, s, HS);
      const q = _hip[n.k], dx = q.x + x + (this.e.x * c - this.e.z * s) / HS - _k.x, dz = q.z + z + (this.e.x * s + this.e.z * c) / HS - _k.z;
      up = Math.max(up, (_k.y + Math.sqrt(Math.max(4e-4, THIGH2 - dx * dx - dz * dz)) - q.y - y) * this._bears(n, t));
    }
    p[P.bodyX] += x;
    p[P.bodyY] += y + up - this.up;
    p[P.bodyZ] += z;
  }

  /** A blow taken on a guard sends a man down into his legs: its clip may have him stand up for it, a hand's breadth over his stance. */
  _settled(p) {
    const over = p[P.bodyY] - this._guard()[P.bodyY], w = 0.03;
    this.soft = Math.min(1, this.soft + fin(this.A.frameDt) / 0.14);
    if (over > -w) p[P.bodyY] -= (over < w ? ((over + w) * (over + w)) / (4 * w) : over) * smoothstep(0, 1, this.soft);
  }

  /** What he is left in after a blow is no picture: he breathes in it, and his chest comes up a little and sinks again. */
  _breath(p, t) {
    const R = this.R;
    if (!R || !RT.slack.on[this.kind]) return;
    const D = R.clip.dur + fin(R.extra), w = smoothstep(0.2, 0.5, t) * (1 - smoothstep(D - 0.4, D - 0.1, t)), a = Math.sin((t - 0.2) * 5.2), b = Math.sin((t - 0.32) * 5.2);
    if (!(w > 0)) return;
    p[P.spX] += 0.055 * a * w;
    p[P.pitch] += 0.03 * b * w;
    p[P.bodyY] -= 0.018 * (0.5 + 0.5 * b) * w;
    p[P.hdX] -= 0.05 * b * w;
    p[P.spY] += 0.03 * Math.sin((t - 0.2) * 3.1) * w;
    p[P.rH + 1] += 0.012 * b * w;
    p[P.lH + 1] += 0.016 * a * w;
  }

  _cos() {
    return Math.cos(fin(this.A.host.yaw));
  }
  _sin() {
    return Math.sin(fin(this.A.host.yaw));
  }

  /** How much of him knee `n` holds up at `t`: as he goes over it, less and less (or he drops the last of it in a frame). */
  _bears(n, t) {
    return this.g.lay ? 1 - smoothstep(n.to - 0.14, n.to, t) : 1;
  }

  /** Where knee `n` is on the floor, in his root's space → _k. */
  _kneeIn(n, c, s, HS) {
    const d = this.A.host, x = (n.x - d.position.x) / HS, z = (n.z - d.position.z) / HS, f = this.f[n.k];
    return _k.set(x * c - z * s, KNEE - this.low + (f.knee ? f.y : 0), x * s + z * c);
  }

  /** Steel on steel, both pushing: he leans in and is borne back by turns, his arms give and win, nothing of him is still. */
  _press(p, t) {
    const K = RT.press, on = smoothstep(0.08, 0.5, t), a = Math.sin(TAU * K.hz[0] * t + 0.4), b = Math.sin(TAU * K.hz[1] * t + 2.1);
    const w = (0.68 * a + 0.32 * b) * on * this.sway, was = (0.68 * Math.sin(TAU * K.hz[0] * (t - 0.12) + 0.4) + 0.32 * Math.sin(TAU * K.hz[1] * (t - 0.12) + 2.1)) * on * this.sway;
    const sh = K.shake[0] * on * (0.6 + 0.4 * Math.abs(w)), f = TAU * K.shake[1] * t;
    p[P.bodyZ] += K.sway * w;
    p[P.bodyX] += 0.018 * b * on;
    p[P.bodyY] -= K.sink * (0.5 + 0.5 * w) * on;
    p[P.pitch] += K.lean * w;
    p[P.spX] += 0.05 * was;
    p[P.spY] += 0.05 * b * on;
    p[P.pelvY] -= 0.03 * b * on;
    p[P.roll] += 0.025 * b * on;
    p[P.hdX] -= 0.07 * was;
    p[P.hdZ] += 0.04 * Math.sin(TAU * 0.41 * t) * on;
    // where the blades cross is the two men's: his hands stay there, his elbows take it up
    const y = p[P.yaw], z = -0.8 * K.sway * w + 0.02 * b * on, q = 0.012 * a * on;
    for (let i = P.rH; i <= P.lH; i += P.lH - P.rH) {
      p[i] += -Math.sin(y) * z + sh * Math.sin(f);
      p[i + 1] += q + sh * Math.sin(1.3 * f + 1);
      p[i + 2] += Math.cos(y) * z;
    }
    p[P.swD] += 0.03 * w + 0.6 * sh * Math.sin(1.1 * f);
    p[P.swD + 2] -= 0.05 * was;
  }

  // ---------------------------------------------------------------- the pose as it is drawn
  /** His feet are this file's, or he lies on his back: they are not what he stands on (bossBody.js). */
  get offFeet() {
    return this.on || (!!this.A.pieces?.react && this.A.cur[P.pitch] < -0.95);
  }

  /** Is what of him comes down on the floor, and how low he is, this file's? (halcyon/kneel.js puts a knee down of its own; the last
   *  frames of a fall are these lines' already.) */
  get owns() {
    return !!this.A.pieces?.react && (this.air || (this.on && !!this.g));
  }

  /** Is there anything to lay over the pose this frame? */
  get busy() {
    const e = this.e, q = this.d;
    return !this.kept && (this.live || this.on || this.air || this.left > 0 || this.home > 0 || Math.abs(e.x) + Math.abs(e.z) + Math.abs(q.x) + Math.abs(q.z) > 5e-4);
  }

  /** The wave, the lag and the legs that hold him, on the pose `p` (the animator's channels; a copy of his own). */
  wave(p) {
    const d = this.A.host, HS = this.A.drawScale, near = this.near, yaw = fin(d.yaw), c = Math.cos(yaw), s = Math.sin(yaw), e = this.e;
    if (this.lies) this._laid(p);
    // (his kit's own legs: in a reaction on the floor they are these. In the air it lays him over a lower floor for a moment, his root
    // with it (`solve`), and holds his body back behind his root: neither is his pose)
    const his = this.flier, x = his && !this.on ? Math.max(0, (this.Y - fin(d.position.y)) / fin(this.A.rig.root.scale.y, 1)) : 0, off = this.on ? 0 : this._behind();
    this.put = x;
    if (his && this.on) for (const i of LEGS) p[i] = this.K[i];
    // (a hit clip of the model's own, laid over the pose afterwards: the hips it has, for the legs to hold. It is what the blow does to
    // him: as much as there is of it, nothing else bends him)
    const own = 1 - (this.on && this.under ? fin(this.under(p)) : 0);
    if (x > 0) this._lift(p, -x);
    if (this.on || this.air) this._heavy(p, 1, off);
    else if (this.left > 0) this._heavy(p, smoothstep(0, 1, this.left) * near, off);
    p[P.bodyX] += ((e.x * c - e.z * s) / HS) * near;
    p[P.bodyZ] += ((e.x * s + e.z * c) / HS) * near;
    if (this.live) this._waves(p, near * own);
    this._drag(p, near * own);
    if (this.on) {
      for (const i of FLAT) p[i] += (1 - p[i]) * this.flat;
      if (this.fall.on) this._landing(p);
      this._over(p, !this.g);
      this._hold(p);
      if (this.g?.front) this._hands(p);
      else if (!this.g) this._slack(p);
      this._thrown(p, 1);
    } else if (this.air) {
      this._slack(p);
      this._thrown(p, 1);
      if (his) this.hang[0].ok = this.hang[1].ok = false; // (it hangs them itself)
      else this._aloft(p), this._hang(p, 1);
      this._hips(p);
      for (let i = 0; i < 2; i++) this._swivel(p, i, 0, 1);
    } else if (this.home > 0) {
      const H = RT.slack.home[d.mode === 'act' ? 1 : 0];
      this._homed(p, this.home * (1 - smoothstep(H[0], H[1], this.since)));
    }
    if (!this.on && !this.air && this.left > 0) {
      // (it is over: what is left of it goes by and by)
      const k = smoothstep(0, 1, this.left);
      this._letGo(fin(this.A.frameDt));
      this._over(p, false, k * near);
      p[P.bodyX] += this.pull.x * k * near;
      p[P.bodyY] -= this.sink * k * near;
      p[P.bodyZ] += this.pull.z * k * near;
      this._hips(p);
      for (let i = 0; i < 2; i++) this._swivel(p, i, 0, k);
      this._thrown(p, k * near);
      if (this.hang[0].ok && !his) this._hang(p, k * near);
    }
    if (x > 0) this._lift(p, x);
    return p;
  }

  /** Pose `p` that much higher over a root that much lower (model m). */
  _lift(p, x) {
    for (const i of LIFT) p[i] += x;
    this.A.host.position.y -= x * fin(this.A.rig.root.scale.y, 1);
  }

  /** His trunk goes where his clip has it as fast as such a weight can be thrown (`k` of that): a bow of 45 degrees is no two frames'
   *  work. (A guard is there at once; lines of his own are only come to like that. `off`: how high his body is that is no clip's.) */
  _heavy(p, k, off) {
    const dt = fin(this.A.frameDt), K = RT.trunk, on = this.on || this.air, free = on && AT_ONCE.has(this.kind);
    if (on && this.g) k *= 1 - smoothstep(0.3, 0.45, this.T);
    for (let i = 0; i < TRUNK.length; i++) {
      const q = this.trunk[i], j = TRUNK[i], o = j === P.bodyY ? off : 0, to = p[j] - o;
      if (free || !(dt > 1e-4)) {
        if (free) (q.x = to), (q.v = 0);
        else p[j] = lerp(to, q.x, k) + o;
        continue;
      }
      const A = i < 3 ? K.move : j >= P.hdX && j <= P.hdY || j === P.hdZ ? K.head : K.turn, d = to - q.x, m = Math.abs(d);
      q.v += clamp(Math.sign(d) * Math.min(m / dt, 0.9 * Math.sqrt(2 * A * m)) - q.v, -A * dt, A * dt);
      q.x += q.v * dt;
      if (!Number.isFinite(q.x + q.v)) (q.x = to), (q.v = 0);
      p[j] = lerp(to, q.x, k) + o;
    }
  }

  /** What he does with his arms once they have been thrown out: their elbows hang; the free hand comes in before his ribs; the one
   *  with the steel sinks, later and less. (One that his keys let hang, or bring to the hilt, is where it should be.) */
  _slack(p) {
    const K = RT.slack, n = K.on[this.kind], R = this.R;
    this.home = 0;
    if (!n || !R) return;
    const D = R.clip.dur + fin(R.extra), t = this.T, armed = fin(this.A.host.kit?.blade?.tip) > 0.4, E = K.elbow;
    this._chest(p);
    for (let i = 0; i < 2; i++) {
      const a = K.from[i], b = K.to[i], o = i ? P.lH : P.rH, op = i ? P.lP : P.rP, sd = i ? 1 : -1;
      const his = i ? 1 - clamp(p[P.twoHand], 0, 1) : 1;
      if (i && behindHim(this.G)) continue;
      const e = n * his * smoothstep(E[0], E[1], t) * (1 - smoothstep(D - E[2], D - E[3], t));
      if (e > 0) {
        _pl.set(0.35 * sd, -0.8, -0.45).applyQuaternion(_qBi);
        _v.set(p[op], p[op + 1], p[op + 2]).normalize().lerp(_pl, e);
        for (let j = 0; j < 3; j++) p[op + j] = _v.getComponent(j);
      }
      const steel = !i && armed, own = steel ? K.goes[this.kind] : null, out = smoothstep(D - b[0], D - b[1], t);
      let on = n * his * smoothstep(a[0], a[1], t);
      this._shoulder(i, _an);
      _h0.set(p[o], p[o + 1], p[o + 2]).applyQuaternion(_qB).add(_an);
      if (!i) _T.copy(_h0);
      else if (armed) on *= smoothstep(K.hilt[0], K.hilt[1], _T.distanceTo(_h0));
      on *= smoothstep(K.hangs[0], K.hangs[1], (_an.y - _h0.y) / Math.max(0.05, _h0.distanceTo(_an)));
      // (borne down on his steel, he tears it free: that hand has his clip's line for it)
      if (steel && this.kind === 'trampled') continue;
      if (steel) this.home = (this.hung = t < a[0] ? 0 : Math.max(this.hung, on / n)) * (own ? smoothstep(D - own[0], D - own[1], t) : out);
      const w = on * K.hand[i] * (1 - out * (steel && !own ? 1 - on : 1));
      if (!(w > 0)) {
        if (steel) this._homed(p, this.home);
        continue;
      }
      if (this.kind === 'trampled') {
        // (borne down: it hangs before him)
        _h.set(_an.x + (i ? 0.09 : -0.05), _an.y - (i ? 0.45 : 0.49), _an.z + 0.1);
      } else _h.set(i ? 0.05 : -0.23, i ? 0.06 : -0.06, i ? 0.25 : 0.17).applyQuaternion(_qC).add(_c);
      this._swung(i, w);
      _u.copy(_h).sub(_an).applyQuaternion(_qBi);
      p[o] = _u.x;
      p[o + 1] = _u.y;
      p[o + 2] = _u.z;
      if (!steel) continue;
      _dir.set(-0.32, -0.5, 0.8).normalize().applyQuaternion(_qBi);
      for (let j = 0; j < 3; j++) p[P.swD + j] = lerp(p[P.swD + j], _dir.getComponent(j), w);
      this._homed(p, this.home);
    }
  }

  /** The hand with the steel, its elbow and the steel: `w` of the way from where the pose has them to where his stance does. */
  _homed(p, w) {
    if (!(w > 0)) return;
    const G = this._guard();
    for (const o of ARMED) p[o] = lerp(p[o], G[o], w);
  }

  /** His hands, elbows and steel go where this wants them as fast as such things can: none is there in a frame, or stopped in one
   *  (over the floor: a trunk that is thrown round or away leaves them behind it). */
  _thrown(p, k) {
    const dt = fin(this.A.frameDt), d = this.A.host, HS = this.A.drawScale, c = this._cos(), s = this._sin();
    this._chest(p);
    for (let i = 0; i < 2; i++) {
      const a = this.arm[i], o = i ? P.lH : P.rH, kept = this._kept(i), kk = k * (1 - kept);
      if (!a.ok || kept > 0.999) {
        this._held(i, p);
        continue;
      }
      const A = RT.arm.hand[i][0] * HS, V = RT.arm.hand[i][1] * HS;
      this._shoulder(i, _an);
      _h.set(p[o], p[o + 1], p[o + 2]).applyQuaternion(_qB).add(_an);
      if (dt > 1e-4) {
        _u.set(d.position.x + HS * (_h.x * c + _h.z * s) - a.x, HS * _h.y - a.y, d.position.z + HS * (_h.z * c - _h.x * s) - a.z);
        _w.set(d.position.x + HS * (_an.x * c + _an.z * s) - a.x, HS * _an.y - a.y, d.position.z + HS * (_an.z * c - _an.x * s) - a.z);
        const m = this._round(i ? 1 : -1, RT.arm.by * HS, c, s), v = Math.min(m / dt, V, 0.9 * Math.sqrt(2 * A * m));
        if (m > 1e-6) _u.setLength(v);
        _u.x -= a.vx;
        _u.y -= a.vy;
        _u.z -= a.vz;
        _u.clampLength(0, A * dt);
        a.x += (a.vx += _u.x) * dt;
        a.y += (a.vy += _u.y) * dt;
        a.z += (a.vz += _u.z) * dt;
      }
      if (!Number.isFinite(a.x + a.y + a.z)) {
        a.ok = false;
        continue;
      }
      const x = (a.x - d.position.x) / HS, z = (a.z - d.position.z) / HS;
      _h.set(x * c - z * s, a.y / HS, x * s + z * c).sub(_an).applyQuaternion(_qBi);
      p[o] += (_h.x - p[o]) * kk;
      p[o + 1] += (_h.y - p[o + 1]) * kk;
      p[o + 2] += (_h.z - p[o + 2]) * kk;
      swung(this.ways[i], p, i ? P.lP : P.rP, dt, kk);
      if (!i) swung(this.ways[2], p, P.swD, dt, k);
    }
    // (... nor is the free one on the hilt in two frames)
    const q = this.two, to = p[P.twoHand], m = Math.abs(to - q.x), A = RT.arm.grip[this.kind === 'lock' ? 1 : 0];
    if (!q.ok) (q.ok = true), (q.x = to), (q.v = 0);
    else if (dt > 1e-4) {
      q.v += clamp(Math.sign(to - q.x) * Math.min(m / dt, 0.9 * Math.sqrt(2 * A * m)) - q.v, -A * dt, A * dt);
      q.x = clamp(q.x + q.v * dt, 0, 1);
    }
    p[P.twoHand] = lerp(to, q.x, k);
  }

  /** How far hand `i` is in its pocket (0..1; Bai Wuji: untouched/drawnKeys.js `pockets`). There it goes with his hips, wherever they go. */
  _kept(i) {
    return clamp(fin(this.A.wjIn?.[i]), 0, 1);
  }

  /** The way _u to where a hand is going, with its shoulder _w off it: round that at `r`, not through it (an arm that folds up on its
   *  way throws its elbow over) → _u the way it sets off, and how long all of it is. `sd`: + the left one's. */
  _round(sd, r, c, s) {
    const m = _u.length(), on = m > 1e-6 ? clamp(_w.dot(_u) / (m * m), 0, 1) : 0, k = smoothstep(0, 0.2, on) * smoothstep(1, 0.8, on);
    if (!(k > 0)) return m;
    // (how far off his shoulder it would pass, and on which side: out and ahead of him if on none)
    _v.copy(_u).multiplyScalar(on);
    _T.subVectors(_v, _w).addScaledVector(_L.set(0.75 * sd * c + 0.5 * s, 0, 0.5 * c - 0.75 * sd * s), 0.15 * r);
    const l = _T.length();
    if (!(l < r) || l < 1e-6) return m;
    _T.multiplyScalar(r / l).add(_w);
    _v.lerp(_T, k);
    const far = _v.distanceTo(_u);
    _u.copy(_v);
    return _u.length() + far;
  }

  /** Foot `i` where it was last drawn: what it hangs on from. */
  _hung(i) {
    const f = this.hang[i], F = this.A.feet[i], C = this.A.cur, L = this.root, HS = this.A.drawScale, o = i ? P.lF : P.rF;
    const own = F.init && Number.isFinite(F.ox + F.oy + F.oz), x = own ? F.ox : C[o], y = own ? F.oy : C[o + 1], z = own ? F.oz : C[o + 2], c = Math.cos(L.yaw), s = Math.sin(L.yaw);
    f.ok = true;
    f.x = L.x + HS * (x * c + z * s);
    f.y = L.y + HS * y;
    f.z = L.z + HS * (z * c - x * s);
    f.vx = f.vy = f.vz = 0;
  }

  /** Off the floor he has nothing to go down on: his hips stay as high over his root as they were, but for the little he folds up there,
   *  and come down with it. (As low at once as the clip has a man who is hit on his feet, he sat down on the air.) */
  _aloft(p) {
    const F = this.fall, y = p[P.bodyY];
    p[P.bodyY] = F.y = y < F.y ? Math.max(y, F.y - RT.fold * fin(this.A.frameDt)) : y;
    this._told(F.y, RT.fold);
  }

  /** The weight of his trunk (`_heavy`) goes on from hips that are at `y` and go down at `v` m/s. */
  _told(y, v) {
    const q = this.trunk[TRUNK.indexOf(P.bodyY)];
    if (y - q.x > 0.004) (q.x = y), (q.v = -v);
  }

  /** … and his legs give when he is down: no faster than a man falls into them. */
  _landing(p) {
    const F = this.fall, y = p[P.bodyY], to = F.y - RT.gives * fin(this.A.frameDt);
    if (!(F.on = y < to)) return;
    p[P.bodyY] = F.y = to;
    this._told(to, RT.gives);
  }

  /** In the air his legs hang from him: they trail behind where he is thrown and swing past it, each at its own pace. (They fall as he
   *  does: what his root goes down by, they do.) */
  _hang(p, k) {
    const dt = fin(this.A.frameDt), d = this.A.host, HS = this.A.drawScale, c = this._cos(), s = this._sin(), Y = fin(d.position.y), fell = Math.min(0, Y - this.fall.Y);
    this.fall.Y = Y;
    for (let i = 0; i < 2; i++) {
      const f = this.hang[i], o = i ? P.lF : P.rF, w = RT.hang[0][i], z = RT.hang[1];
      if (!f.ok) this._hung(i);
      else f.y += fell;
      const tx = d.position.x + HS * (p[o] * c + p[o + 2] * s), ty = Y + HS * p[o + 1], tz = d.position.z + HS * (p[o + 2] * c - p[o] * s);
      const n = Math.max(1, Math.ceil(dt * 150)), h = dt / n;
      for (let j = 0; j < n; j++) {
        f.x += (f.vx += (w * w * (tx - f.x) - 2 * z * w * f.vx) * h) * h;
        f.y += (f.vy += (w * w * (ty - f.y) - 2 * (z + 0.2) * w * f.vy) * h) * h;
        f.z += (f.vz += (w * w * (tz - f.z) - 2 * z * w * f.vz) * h) * h;
      }
      // (it hangs from a leg: one that is left behind is drawn along after him, not let go of. A kick parried at its height stood in
      // the air for six frames and was 2.4 m further down in the next. Only where he is somewhere else at once is it there with him)
      const far = Math.hypot(f.x - tx, f.y - ty, f.z - tz), most = RT.hang[2] * HS, keep = far > 1e-4 ? (most * Math.tanh(far / most)) / far : 1;
      if (!(far < 3)) {
        f.ok = false;
        continue;
      }
      const x = (tx + (f.x - tx) * keep - d.position.x) / HS, q = (tz + (f.z - tz) * keep - d.position.z) / HS, y = ty + (f.y - ty) * keep;
      let least = ANK - Y / HS;
      if (Y < 0.2) rollSole(this.A.sole.feet[i], this._pitch(i ? this.A.rig.legs.L : this.A.rig.legs.R), _rl), (least += _rl.up); // (its toes hang lower than it)
      p[o] += (x * c - q * s - p[o]) * k;
      p[o + 1] = Math.max(least, p[o + 1] + ((y - Y) / HS - p[o + 1]) * k);
      p[o + 2] += (x * s + q * c - p[o + 2]) * k;
    }
  }

  /** Arm `i` as pose `p` has it (its chest: `_chest`), at rest: where it goes on from. */
  _held(i, p, at = this.A.host.position) {
    const a = this.arm[i], o = i ? P.lH : P.rH, HS = this.A.drawScale, c = this._cos(), s = this._sin();
    this._shoulder(i, _an);
    _h.set(p[o], p[o + 1], p[o + 2]).applyQuaternion(_qB).add(_an);
    a.ok = true;
    a.x = at.x + HS * (_h.x * c + _h.z * s);
    a.y = HS * _h.y;
    a.z = at.z + HS * (_h.z * c - _h.x * s);
    a.vx = a.vy = a.vz = 0;
    aimed(this.ways[i], p, i ? P.lP : P.rP);
    if (!i) aimed(this.ways[2], p, P.swD);
  }

  /** His hands and his chest come after his body wherever it is taken, and past it as it stops. */
  _dragged(dt) {
    const d = this.A.host, D = this.d, K = RT.drag, x = d.position.x + this.e.x, z = d.position.z + this.e.z;
    if (!D.ok || Math.hypot(x - D.bx, z - D.bz) > 1.2) D.x = D.z = D.vx = D.vz = 0;
    else if (this.on) {
      D.x -= x - D.bx;
      D.z -= z - D.bz;
    }
    D.ok = true;
    D.bx = x;
    D.bz = z;
    const n = Math.max(1, Math.ceil(dt * 150)), h = dt / n, w = K[0];
    for (let i = 0; i < n; i++) {
      D.vx += (-w * w * D.x - 2 * K[1] * w * D.vx) * h;
      D.vz += (-w * w * D.z - 2 * K[1] * w * D.vz) * h;
      D.x += D.vx * h;
      D.z += D.vz * h;
    }
    if (!Number.isFinite(D.x + D.z + D.vx + D.vz)) D.x = D.z = D.vx = D.vz = 0;
  }

  _drag(p, near) {
    const D = this.d, K = RT.drag, HS = this.A.drawScale, k = (K[2] * near) / HS;
    if (Math.abs(D.x) + Math.abs(D.z) < 5e-4) return;
    const c = this._cos(), s = this._sin();
    _u.set((D.x * c - D.z * s) * k, 0, (D.x * s + D.z * c) * k).clampLength(0, K[3]);
    p[P.spX] += _u.z;
    p[P.spZ] -= _u.x;
    p[P.hdX] += 0.5 * _u.z;
    _u.applyQuaternion(_qBi.setFromEuler(_e.set(p[P.pitch], p[P.yaw], p[P.roll])).invert());
    // (a hand in its pocket goes with his hips: it does not swing, and his shoulder leaves it where it is)
    const up = 0.19 + DIM.shoulder[1], r = 1 - (1 + up) * this._kept(0), l = 1.2 - (1.2 + up) * this._kept(1);
    for (let i = 0; i < 3; i++) {
      p[P.rH + i] += r * _u.getComponent(i);
      p[P.lH + i] += l * _u.getComponent(i);
      p[P.swD + i] += 1.5 * _u.getComponent(i);
    }
  }

  _waves(p, near) {
    _C.set(0, 0, 0);
    _Cl.set(0, 0, 0);
    _H.set(0, 0, 0);
    _L.set(0, 0, 0);
    _Pv.set(0, 0, 0);
    _T.set(0, 0, 0);
    _W.set(0, 0, 0);
    _aR.set(0, 0, 0);
    _aL.set(0, 0, 0);
    let drop = 0;
    for (const q of this.slots) {
      if (!q.on) continue;
      const hand = this._go(q, 'hand'), hips = this._go(q, 'hips');
      _C.addScaledVector(q.c, this._go(q, 'chest'));
      _Cl.addScaledVector(q.c, q.arms * this._go(q, 'chest', (q.first === 'hand' ? 0 : q.at.hand - q.at.chest) * q.slow));
      _H.addScaledVector(q.h, this._go(q, 'head'));
      _L.addScaledVector(q.l, hips);
      _Pv.addScaledVector(q.p, hips);
      _T.addScaledVector(q.m, hips);
      _W.addScaledVector(q.w, this._go(q, 'steel'));
      _aR.addScaledVector(q.hR, hand);
      _aL.addScaledVector(q.hL, hand);
      drop += q.drop * this._go(q, 'drop');
      if (q.kR.x || q.kR.z) to3w(p, P.rK, q.kR, hips * near);
      if (q.kL.x || q.kL.z) to3w(p, P.lK, q.kL, hips * near);
    }
    const M = RT.most;
    _C.clampLength(0, M.chest).multiplyScalar(near);
    _Cl.clampLength(0, M.chest * 1.2).multiplyScalar(near);
    _H.clampLength(0, M.head).multiplyScalar(near);
    p[P.bodyX] += _T.x * near;
    p[P.bodyZ] += _T.z * near;
    p[P.bodyY] -= drop * near;
    // his whole trunk, his pelvis under it, his chest on that, his head on that: each about its own joint
    turnAt(p, BODY3, _qi.identity(), _L.multiplyScalar(near));
    _qB.setFromEuler(_e.set(p[P.pitch], p[P.yaw], p[P.roll]));
    turnAt(p, PELVIS3, _qB, _Pv.multiplyScalar(near));
    _qP.copy(_qB).multiply(_qi.setFromEuler(_e.set(p[P.pelvX], p[P.pelvY], p[P.pelvZ])));
    // (his shoulders before and after: a hand that is not struck stays where it is and comes after them)
    _qS.copy(_qP).multiply(_qi.setFromEuler(_e.set(p[P.spX], p[P.spY], p[P.spZ])));
    turnAt(p, SPINE3, _qP, _dC.copy(_C).sub(_Pv));
    _qBi.copy(_qB).invert();
    for (let i = 0; i < 2; i++) {
      const o = i ? P.lH : P.rH, a = i ? _aL : _aR;
      _u.set((i ? 1 : -1) * DIM.shoulder[0], 0.19 + DIM.shoulder[1], 0).applyQuaternion(_qS);
      _w.crossVectors(_Cl, _u).sub(_v.crossVectors(_C, _u)).addScaledVector(a, near).clampLength(0, M.hand).applyQuaternion(_qBi);
      p[o] += _w.x;
      p[o + 1] += _w.y;
      p[o + 2] += _w.z;
    }
    _qS.copy(_qP).multiply(_qi.setFromEuler(_e.set(p[P.spX], p[P.spY], p[P.spZ])));
    turnAt(p, HEAD3, _qS, _dC.copy(_H).sub(_C));
    // the steel, last of all
    const wl = _W.length() * near;
    if (wl > 1e-4) {
      _qd.setFromAxisAngle(_u.copy(_W).normalize().applyQuaternion(_qBi), Math.min(0.5, wl));
      _v.set(p[P.swD], p[P.swD + 1], p[P.swD + 2]).applyQuaternion(_qd);
      p[P.swD] = _v.x;
      p[P.swD + 1] = _v.y;
      p[P.swD + 2] = _v.z;
    }
  }

  /** His legs hold him up: hips further from a foot that stands than its leg reaches come down, then after it. */
  _hold(p) {
    const A = this.A, LS = A.legSoft, L = LEG * Math.min(RT.stand, LS ? LS[0] + 0.03 : 1), T = this.T, dt = fin(A.frameDt);
    this._hips(p);
    // ---- a knee on the floor stays there, his hips a thigh's length over it
    let down = 0, up = 0, x = 0, z = 0, n = 0, kn = 0;
    if (this.g) {
      const c = this._cos(), s = this._sin(), HS = A.drawScale;
      for (const q of this.knees) {
        const on = q.k >= 0 && T >= q.from && T < q.to;
        q.w = clamp(q.w + (on ? 7 : -8) * dt, 0, 1);
        if (!on) continue;
        kn |= 1 << q.k;
        const h = _hip[q.k], K = this._kneeIn(q, c, s, HS), dx = h.x - K.x, dz = h.z - K.z;
        up = Math.max(up, (K.y + Math.sqrt(Math.max(4e-4, THIGH2 - dx * dx - dz * dz)) - h.y) * this._bears(q, T));
      }
      if (up > 0) {
        p[P.bodyY] += up;
        _hip[0].y += up;
        _hip[1].y += up;
      }
    }
    for (let i = 0; i < 2; i++) {
      this.tight[i] = 0;
      // (a foot on its way down is asked for by and by: his hips are there when it lands)
      const f = this.f[i], u = (_on[i] = kn & (1 << i) ? 0 : f.fly ? smoothstep(this.g?.hop ? 0.6 : 0.35, 1, f.s) : 1);
      if (!u) continue;
      const h = _hip[i], q = this._onBall(p, i, L, _ank[i]);
      let ex = q.x - h.x, ez = q.z - h.z, hy = h.y;
      if (f.fly && this.g?.hop) {
        // (a jump: where that foot is from his hips, and how high they are, when it lands. Asked for where it hangs, a long way out behind
        // him, it took him down a hand's breadth in the frame he left the floor)
        const c = this._cos(), s = this._sin(), k = (1 - f.s) * f.dur, wx = (f.x1 - f.x - this.rv.x * k) / A.drawScale, wz = (f.z1 - f.z - this.rv.z * k) / A.drawScale, H = this.g.hip.y;
        ex += wx * c - wz * s;
        ez += wx * s + wz * c;
        hy += line(H, T + k, this.h0.y) - line(H, T, this.h0.y);
      }
      const r = Math.min(L * 0.92, Math.hypot(ex, ez));
      down = Math.max(down, u * (hy - (q.y - f.y + Math.sqrt(L * L - r * r))));
    }
    // (down at once, up again as a man comes up)
    down = kn ? 0 : Math.min(down, RT.sink[0]);
    const w = this.pull, was = this.sink, ax = w.x, az = w.z;
    this._letGo(dt);
    this.sink = down = down > was ? down : Math.max(down, this.sink);
    if (down > 0) p[P.bodyY] -= down;
    for (let i = 0; i < 2; i++) {
      const u = _on[i];
      if (!u) continue;
      const h = _hip[i], q = _ank[i], dx = q.x - h.x, dz = q.z - h.z, y = h.y - down - q.y, r = Math.hypot(dx, dz), m = Math.sqrt(Math.max(0.01, L * L - y * y));
      if (r > m) {
        if (!this.f[i].fly) this.tight[i] = r - m;
        x += (u * dx * (r - m)) / r;
        z += (u * dz * (r - m)) / r;
        n += u;
      }
    }
    if (n && !kn) (x /= Math.max(1, n)), (z /= Math.max(1, n));
    else x = z = 0;
    // (as far as it is asked for, and let go of as the sink is)
    if (Math.abs(x) >= Math.abs(w.x) || x * ax < 0) w.x = x;
    if (Math.abs(z) >= Math.abs(w.z) || z * az < 0) w.z = z;
    p[P.bodyX] += w.x;
    p[P.bodyZ] += w.z;
    for (let i = 0; i < 2; i++) if (this.f[i].fly) this._reined(p, i, w, down);
    if (this.g) this._bent(p, down);
    for (let i = 0; i < 2; i++) {
      this._swivel(p, i, down, 1);
      this._heel(p, i, down);
    }
  }

  /** Ankle `i` → out; one that stands behind him with its leg at its end (`L`) comes up on its ball before he comes down for it. */
  _onBall(p, i, L, out) {
    const f = this.f[i], h = _hip[i], fy = p[P.yaw] + p[i ? P.lFy : P.rFy];
    const dt = fin(this.A.frameDt);
    f.reach = 0;
    if (!f.fly) f.need = Math.max(0, f.had - RT.heel[1] * dt); // (as far down as it can be by now)
    this._ankle(p, i, out);
    if (f.fly || (h.x - out.x) * Math.sin(fy) + (h.z - out.z) * Math.cos(fy) < 0.12) return out;
    const most = Math.min(RT.tiptoe, Math.max(f.had, this.A.rollAt[i]) + RT.heel[0] * dt);
    for (let n = 0; n < 3; n++) {
      const short = Math.hypot(out.x - h.x, out.y - h.y, out.z - h.z) - L;
      if (!(short > 0.002)) break;
      f.need = f.reach = Math.min(most, this._rolled(i) + short / 0.13);
      this._ankle(p, i, out);
    }
    return out;
  }

  /** A foot in the air goes no further from its hip than the leg does, and comes to its end softly (a leg pulled straight and let go of
   *  again throws its knee up in a frame). */
  _reined(p, i, w, down) {
    const f = this.f[i], h = _hip[i], o = i ? P.lF : P.rF, a = 0.9 * LEG, b = 0.07 * LEG;
    this._ankle(p, i, _w);
    _w.x -= h.x + w.x;
    _w.y -= h.y - down;
    _w.z -= h.z + w.z;
    const l = _w.length(), k = l > a ? ((a + b * (1 - Math.exp((a - l) / b))) / l - 1) * (1 - smoothstep(0.7, 1, f.s)) : 0;
    if (!(k < 0)) return;
    p[o] += _w.x * k;
    p[o + 1] += _w.y * k;
    p[o + 2] += _w.z * k;
  }

  /** A clip may hang him behind his feet (or ahead of them) with nothing under him: once they stand, his hips come over them (`k`: how
   *  much of it is his). */
  _over(p, on, k = 1) {
    const W = this.lean, K = RT.over, dt = fin(this.A.frameDt), f = this.f;
    if (!on) W.tx = W.tz = 0;
    else if (!f[0].fly && !f[1].fly) {
      this._hips(p);
      this._chest(p);
      // (his weight: his hips' and his thighs', his trunk's and his arms', his shins'; the line from the middle of one sole to the other's)
      const yr = p[P.yaw] + p[P.rFy], yl = p[P.yaw] + p[P.lFy], rx = p[P.rF] + 0.035 * Math.sin(yr), rz = p[P.rF + 2] + 0.035 * Math.cos(yr), lx = p[P.lF] + 0.035 * Math.sin(yl), lz = p[P.lF + 2] + 0.035 * Math.cos(yl);
      const x = 0.24 * (_hip[0].x + _hip[1].x) + 0.4 * _c.x + 0.06 * (rx + lx), z = 0.24 * (_hip[0].z + _hip[1].z) + 0.4 * _c.z + 0.06 * (rz + lz);
      const ex = lx - rx, ez = lz - rz, u = clamp(((x - rx) * ex + (z - rz) * ez) / Math.max(1e-4, ex * ex + ez * ez), 0, 1), dx = x - rx - u * ex, dz = z - rz - u * ez, l = Math.hypot(dx, dz);
      const m = l > K[0] ? Math.min(K[1], (l - K[0]) / 0.88) / l : 0;
      W.tx = -dx * m;
      W.tz = -dz * m;
    }
    const n = Math.max(1, Math.ceil(dt * 150)), h = dt / n, w = K[2];
    for (let i = 0; i < n; i++) {
      W.x += (W.vx += (w * w * (W.tx - W.x) - 2 * w * W.vx) * h) * h;
      W.z += (W.vz += (w * w * (W.tz - W.z) - 2 * w * W.vz) * h) * h;
    }
    if (!Number.isFinite(W.x + W.z)) W.x = W.z = W.vx = W.vz = 0;
    p[P.bodyX] += W.x * k;
    p[P.bodyZ] += W.z * k;
  }

  /** The side a knee bends to comes round the leg as fast as a hip turns it, not in a frame (`k`: how much of this there is). */
  _swivel(p, i, down, k) {
    const W = this.bend[i], dt = fin(this.A.frameDt), ki = i ? P.lK : P.rK, h = _hip[i], c = this._cos(), s = this._sin();
    this._ankle(p, i, _w).sub(h);
    _w.y += down;
    const l = _w.length();
    if (!(l > 1e-2)) return;
    _w.multiplyScalar(1 / l);
    _u.set(p[ki], p[ki + 1], p[ki + 2]).applyQuaternion(_qB);
    _u.addScaledVector(_w, -_u.dot(_w));
    // (as it was in the world, square to the leg as it is now)
    _v.set(W.x * c - W.z * s, W.y, W.x * s + W.z * c);
    _v.addScaledVector(_w, -_v.dot(_w));
    if (!(_u.lengthSq() > 1e-6)) return void (W.ok = false);
    _u.normalize();
    if (W.ok && _v.lengthSq() > 1e-3 && dt > 1e-4) {
      _v.normalize();
      const a = Math.atan2(_w.dot(_k.crossVectors(_v, _u)), clamp(_v.dot(_u), -1, 1)), K = RT.knee, m = Math.abs(a);
      const to = Math.sign(a) * Math.min(m / dt, K[1], 0.9 * Math.sqrt(2 * K[0] * m));
      W.v += clamp(to - W.v, -K[0] * dt, K[0] * dt);
      _v.applyAxisAngle(_w, W.v * dt);
      if (k < 1) _v.lerp(_u, 1 - k).normalize();
    } else {
      _v.copy(_u);
      W.v = 0;
    }
    // (nor into the floor: out to its own side until it is over it)
    const D = Math.min(l, LEG * 0.999), a = DIM.thigh, on = (a * a + D * D - DIM.shin * DIM.shin) / (2 * D), off = Math.sqrt(Math.max(0, a * a - on * on)), g = Math.sqrt(Math.max(0, 1 - _w.y * _w.y));
    const y = h.y - down + _w.y * on, least = KNEE - this.low + 5e-4;
    if (off * g > 1e-3 && y + _v.y * off < least && this.landed) {
      const q = clamp((least - y) / (off * g), -1, 1), x = (i ? 1 : -1) * Math.sqrt(1 - q * q);
      // (up along the leg's own square, and across it)
      _k.set(-_w.x * _w.y, 1 - _w.y * _w.y, -_w.z * _w.y).multiplyScalar(1 / g);
      _u.crossVectors(_k, _w);
      if (_u.x < 0) _u.negate();
      _v.copy(_k).multiplyScalar(q).addScaledVector(_u, x);
    }
    W.ok = Number.isFinite(_v.x + _v.y + _v.z + W.v);
    if (!W.ok) return;
    W.x = _v.x * c + _v.z * s;
    W.y = _v.y;
    W.z = _v.z * c - _v.x * s;
    _v.applyQuaternion(_qBi.copy(_qB).invert());
    p[ki] = _v.x;
    p[ki + 1] = _v.y;
    p[ki + 2] = _v.z;
  }

  /** Which way his knees bent when he was last drawn (his root where it was). */
  _knew(p) {
    const c = Math.cos(this.root.yaw), s = Math.sin(this.root.yaw);
    this._hips(p);
    for (let i = 0; i < 2; i++) {
      const W = this.bend[i], ki = i ? P.lK : P.rK;
      _u.set(p[ki], p[ki + 1], p[ki + 2]).applyQuaternion(_qB);
      W.ok = _u.lengthSq() > 1e-6;
      W.x = _u.x * c + _u.z * s;
      W.y = _u.y;
      W.z = _u.z * c - _u.x * s;
      W.v = 0;
    }
  }

  /** What a leg at its end asked of his hips is let go of as a man comes up. */
  _letGo(dt) {
    const w = this.pull, k = Math.exp(-RT.sink[2] * dt);
    this.sink = Math.max(0, this.sink - (RT.sink[1] + RT.sink[2] * this.sink) * dt);
    w.x *= k;
    w.z *= k;
  }

  /** Which way his knees go in lines of his own: over their feet (his clip's are for the leg that kneels there, which may be the other
   *  one), the one that is down where it lies; lying himself (`lay`), out to the side; on his back (`back`), up. */
  _bent(p, down) {
    const T = this.T;
    _qBi.copy(_qB).invert();
    const b = smoothstep(0, 0.2, T), lay = this.g.lay ? smoothstep(this.g.lay[0], this.g.lay[1], T) : 0, K = this.g.back, back = K ? smoothstep(K[0], K[1], T) * (1 - smoothstep(K[2], K[3], T)) : 0;
    for (let i = 0; i < 2; i++) {
      const o = i ? P.lK : P.rK, fy = p[i ? P.lFy : P.rFy], sd = i ? 1 : -1;
      _v.set(Math.sin(fy) + sd * lerp(0.12, 1.1, lay), -0.15 * lay, Math.cos(fy) * (1 - 0.8 * lay));
      if (back > 0) _v.lerp(_u.set(sd * 0.28, 1, 0.2), back);
      _v.applyQuaternion(_qBi);
      for (let j = 0; j < 3; j++) p[o + j] = lerp(this.S[o + j], _v.getComponent(j), b);
    }
    for (const q of this.knees) if (q.k >= 0 && q.w > 0) this._kneel(p, q, down, 1 - lay);
  }

  /** A shin leans no further over its sole than an ankle goes (`ankle`): the heel comes up as the knee goes on down. */
  _heel(p, i, down) {
    const f = this.f[i], fy = p[P.yaw] + clamp(wrapAngle(p[i ? P.lFy : P.rFy] - p[P.yaw]), -1.2, 1.2), sx = Math.sin(fy), sz = Math.cos(fy);
    // (from where it was: a long leg stands as well with its heel up as down, and must not go from one to the other and back)
    f.need = f.fly ? 0 : f.had;
    _hip[i].y -= down;
    for (let n = 0; n < 3; n++) {
      this._kneeOf(p, i, _k);
      this._ankle(p, i, _w);
      const to = Math.atan2((_k.x - _w.x) * sx + (_k.z - _w.z) * sz, _k.y - _w.y) - RT.ankle;
      if (to < this._rolled(i) + 0.004 && f.need < 1e-3) break;
      f.need = clamp(to, 0, 1.35);
    }
    if (f.fly) {
      // (a leg that trails through the air: its foot hangs from it, it is not drawn up against the shin)
      this._ankle(p, i, _w);
      const l = Math.atan2((_hip[i].x - _w.x) * sx + (_hip[i].z - _w.z) * sz, _hip[i].y - _w.y) - RT.trail;
      if (l > 0) f.need = Math.max(f.need, Math.min(1.2, l) * smoothstep(0, 0.35, f.s));
    }
    const dt = fin(this.A.frameDt);
    f.need = Math.max(f.need, f.reach);
    f.had = f.need = clamp(f.need, f.had - RT.heel[1] * dt, Math.max(f.had, this.A.rollAt[i]) + RT.heel[0] * dt);
    _hip[i].y += down;
  }

  /** The leg of knee `q` bends to where that knee is on the floor (`k` of it). */
  _kneel(p, q, down, k) {
    const i = q.k, ki = i ? P.lK : P.rK, h = _hip[i], K = this._kneeIn(q, this._cos(), this._sin(), this.A.drawScale);
    _qBi.copy(_qB).invert();
    // (hip to ankle, and which way off that line the knee lies: in his body's axes)
    this._ankle(p, i, _w).sub(h);
    _w.y += down;
    _w.applyQuaternion(_qBi);
    if (!(_w.lengthSq() > 1e-6)) return;
    _w.normalize();
    _u.set(K.x - h.x, K.y - h.y + down, K.z - h.z).applyQuaternion(_qBi);
    _u.addScaledVector(_w, -_u.dot(_w));
    _v.set(p[ki], p[ki + 1], p[ki + 2]);
    _v.addScaledVector(_w, -_v.dot(_w));
    const off = _u.length(); // (a spot right under a leg that is still coming says nothing of its knee)
    if (!(off > 1e-3) || !(_v.lengthSq() > 1e-6)) return;
    _u.multiplyScalar(1 / off);
    // (nor does one that lies behind a foot that is still to go back: no knee bends that way)
    const fy = p[i ? P.lFy : P.rFy];
    _pl.set(Math.sin(fy), 0, Math.cos(fy)).applyQuaternion(_qBi);
    _pl.addScaledVector(_w, -_pl.dot(_w)).normalize();
    _v.normalize().lerp(_u, k * smoothstep(0, 1, q.w) * smoothstep(0.06, 0.2, off) * smoothstep(-0.2, 0.35, _u.dot(_pl)));
    if (_v.lengthSq() < 1e-4) return;
    p[ki] = _v.x;
    p[ki + 1] = _v.y;
    p[ki + 2] = _v.z;
  }

  // ---------------------------------------------------------------- his hands, down there
  /** What each hand holds on to (reactPoses.js `front`, `other`), over the arms of his clip. */
  _hands(p) {
    const A = this.A, g = this.g, t = this.T, len = fin(A.host.kit?.blade?.tip), armed = len > 0.4;
    this._chest(p);
    for (let i = 0; i < 2; i++) {
      const L = (armed ? !i : i === this.ahead) ? g.front : g.other; // (the steel is in his right hand, whichever foot is ahead)
      let j = -1;
      for (let k = 0; k < L.length && t >= L[k]; k += 3) j = k;
      const o = i ? P.lH : P.rH, op = i ? P.lP : P.rP;
      this._shoulder(i, _an);
      if (j >= 0) {
        const w = smoothstep(0, Math.max(0.02, L[j + 2]), t - L[j]), behind = i === 1 && !g.out && behindHim(this.G);
        const now = behind ? 'hid' : L[j + 1], was = j ? (behind ? 'hid' : L[j - 2]) : 'start';
        this._hold1(was, i, p, len);
        _h0.copy(_h);
        _p0.copy(_pl);
        const d0 = _dir.lengthSq() > 0;
        _d0.copy(_dir);
        this._hold1(now, i, p, len);
        // (on the floor, and turned as the hold has it: what the reaction before this one left of either goes by and by)
        const a = this.arm[i], still = 1 - smoothstep(0, 0.12, t);
        a.down = Math.max(a.down0 * still, (LOW.has(now) ? w : 0) + (LOW.has(was) ? 1 - w : 0));
        a.own = Math.max(a.own0 * still, (HIS.has(now) ? 0 : w) + (HIS.has(was) ? 0 : 1 - w));
        a.bare = Math.max(a.bare0 * still, (HIS.has(now) || STEEL.has(now) ? 0 : w) + (HIS.has(was) || STEEL.has(was) ? 0 : 1 - w));
        this._swung(i, w);
        _pl.lerp(_p0, 1 - w);
        _u.copy(_h).sub(_an).applyQuaternion(_qBi);
        const l = _u.length();
        if (l > ARM0) _u.multiplyScalar(lerp(1, within(l) / l, a.own));
        p[o] = _u.x;
        p[o + 1] = _u.y;
        p[o + 2] = _u.z;
        p[op] = _pl.x;
        p[op + 1] = _pl.y;
        p[op + 2] = _pl.z;
        if (i === 0 && (d0 || _dir.lengthSq() > 0)) {
          // (the steel, or the fist: his root's frame here)
          _v.set(p[P.swD], p[P.swD + 1], p[P.swD + 2]).applyQuaternion(_qB);
          if (!d0) _d0.copy(_v);
          if (!(_dir.lengthSq() > 0)) _dir.copy(_v);
          _dir.lerp(_d0, 1 - w).normalize().applyQuaternion(_qBi);
          p[P.swD] = _dir.x;
          p[P.swD + 1] = _dir.y;
          p[P.swD + 2] = _dir.z;
        }
        if (!i) {
          _grip.set(p[o], p[o + 1], p[o + 2]).applyQuaternion(_qB).add(_an);
          _gDir.set(p[P.swD], p[P.swD + 1], p[P.swD + 2]).applyQuaternion(_qB).normalize();
        }
        if (i === 1 && armed) {
          const two = (k) => (k === 'sword' || k === 'plant' || k === 'staff' ? 1 : k === 'clip' ? p[P.twoHand] : k === 'guard' ? this.G[P.twoHand] : k === 'start' ? this.S[P.twoHand] : 0);
          p[P.twoHand] = lerp(two(was), two(now), w);
        }
      }
    }
  }

  /** His chest in pose `p` → _qC, _c (his root's space; _qB, _qBi his body's turn). */
  _chest(p) {
    _qB.setFromEuler(_e.set(p[P.pitch], p[P.yaw], p[P.roll]));
    _qBi.copy(_qB).invert();
    _qC.copy(_qB).multiply(_qi.setFromEuler(_e.set(p[P.pelvX], p[P.pelvY], p[P.pelvZ])));
    _c.set(DIM.pelvis[0], DIM.pelvis[1], DIM.pelvis[2]).applyQuaternion(_qB);
    _c.x += p[P.bodyX];
    _c.y += DIM.pivot + p[P.bodyY];
    _c.z += p[P.bodyZ];
    _c.add(_v.set(DIM.spine[0], DIM.spine[1], DIM.spine[2]).applyQuaternion(_qC));
    _qC.multiply(_qi.setFromEuler(_e.set(p[P.spX], p[P.spY], p[P.spZ])));
    _c.add(_v.set(DIM.chest[0], DIM.chest[1], DIM.chest[2]).applyQuaternion(_qC));
  }

  /** ... and the shoulder its hand `i` is told from. */
  _shoulder(i, out) {
    const r = this.A.rig, arm = i ? r.arms.L : r.arms.R;
    return out.copy(arm.anchor ?? arm.upper.position).applyQuaternion(_qC).add(_c);
  }

  /** A hand on its way from _h0 to _h, `w` of it: round its shoulder (_an), out and ahead of him where that is the long way → _h. */
  _swung(i, w) {
    if (w >= 1) return;
    _u.subVectors(_h0, _an);
    _v.subVectors(_h, _an);
    const a = _u.length(), b = _v.length();
    if (!(a > 0.02 && b > 0.02)) return void _h.lerp(_h0, 1 - w);
    _u.multiplyScalar(1 / a);
    _v.multiplyScalar(1 / b);
    const far = smoothstep(0.3, -0.7, _u.dot(_v)) * Math.sin(Math.PI * w);
    _u.lerp(_v, w);
    _u.x += (i ? 0.75 : -0.75) * far;
    _u.z += 0.5 * far;
    if (!(_u.lengthSq() > 1e-4)) return void _h.lerp(_h0, 1 - w);
    _h.copy(_an).addScaledVector(_u.normalize(), lerp(a, b, w));
  }

  /** Place `k` for hand `i` (0 right): where it is → _h (his root's space), its elbow's side → _pl (body axes), and the way the steel
   *  in it points → _dir (his root's space; 0: as it is). */
  _hold1(k, i, p, len) {
    const sd = i ? 1 : -1, g = this.g, an = this.an, d = this.A.host, HS = this.A.drawScale;
    _dir.set(0, 0, 0);
    if (k === 'clip' || k === 'guard' || k === 'start') {
      const q = k === 'clip' ? p : k === 'start' ? this.S : this.G, o = i ? P.lH : P.rH, op = i ? P.lP : P.rP;
      _h.set(q[o], q[o + 1], q[o + 2]).applyQuaternion(_qB).add(_an);
      _pl.set(q[op], q[op + 1], q[op + 2]);
      if (k !== 'clip' && !i) _dir.set(q[P.swD], q[P.swD + 1], q[P.swD + 2]).applyQuaternion(_qB);
      return;
    }
    if (k === 'hid') {
      // behind his back it goes where his back goes (told from his hips it was in his belly as he bowed)
      const G = this.G, o = i ? P.lH : P.rH, op = i ? P.lP : P.rP;
      _qd.setFromEuler(_e.set(G[P.pelvX], G[P.pelvY], G[P.pelvZ])).multiply(_qi.setFromEuler(_e.set(G[P.spX], G[P.spY], G[P.spZ]))).invert().premultiply(_qC);
      _h.set(G[o], G[o + 1], G[o + 2]).applyQuaternion(_qd).add(_an);
      _pl.set(G[op], G[op + 1], G[op + 2]).applyQuaternion(_qd).applyQuaternion(_qBi);
      return;
    }
    // where he went down, in his root's space as it is now
    const { leg, hand } = styleOf(d.kit?.id), c = this._cos(), s = this._sin(), ox = (an.x - d.position.x) / HS, oz = (an.z - d.position.z) / HS, ax = ox * c - oz * s, az = ox * s + oz * c;
    const ahead = this.T >= g.turns ? 1 - this.ahead : this.ahead;
    if (k === 'sword' || k === 'plant') {
      const q = k === 'sword' ? g.lean : g.stand;
      if (i) _h.copy(_grip).addScaledVector(_gDir, -0.1); // (the hilt under the other one)
      else this._lean(ax + q[0] + Math.sin(q[2]) * len * q[3], az + q[1] + Math.cos(q[2]) * len * q[3], len, q[4], q[5]);
      if (i) _pl.set(sd * 0.6, -0.5, -0.4);
    } else if (k === 'staff') {
      // both hands on the hilt of a blade that stands before him: he hangs on it, his head between his arms, and it rocks about its
      // point as his shoulders go
      if (i) _h.copy(_grip).addScaledVector(_gDir, -0.1);
      else {
        const [x, z, far] = g.staff;
        _v.set(0, DIM.shoulder[1], 0).applyQuaternion(_qC).add(_c);
        const lx = clamp(_v.x - ax - x, -0.2, 0.2), lz = clamp(_v.z + far - az - z, -0.7, -0.08);
        _dir.set(-lx, -Math.sqrt(Math.max(0.01, len * len - lx * lx - lz * lz)), -lz);
        _h.set(ax + x + lx, 0.01 - this.raise - _dir.y, az + z + lz);
        _dir.normalize();
      }
      _pl.set(sd * 0.55, -0.8, 0.15).applyQuaternion(_qBi); // (the elbows hang from them, however far he is bowed over it)
    } else if (k === 'knee') {
      this._kneeOf(p, ahead, _h);
      _h.y += leg[1] + hand;
      _h.z -= 0.02;
      _pl.set(sd * 0.9, 0, -0.42);
      _dir.set(-sd * 0.25, -0.5, 0.8);
    } else if (k === 'across') {
      // his elbow on it, the forearm hanging over it
      this._kneeOf(p, ahead, _h);
      _h.x += sd * 0.03;
      _h.y += leg[1] + 0.03;
      _v.subVectors(_h, _an).setLength(DIM.upperArm);
      _pl.copy(_v).applyQuaternion(_qBi);
      _dir.set(-sd * 0.5, -0.5, 0.7).normalize();
      _h.copy(_an).add(_v).addScaledVector(_dir, DIM.foreArm);
    } else if (k === 'thigh') {
      this._kneeOf(p, i, _h);
      _h.lerp(_hip[i], 0.52);
      _v.subVectors(_h, _hip[i]).normalize();
      const on = (leg[0] + leg[1]) / 2 + hand;
      _h.x += sd * 0.03;
      _h.y += on * Math.abs(_v.z);
      _h.z += on * Math.abs(_v.y);
      _pl.set(sd * 0.7, -0.1, -0.7);
      _dir.copy(_v);
    } else if (k === 'lap') {
      // the steel lies over his thighs, a hand on its hilt and one on the flat of it
      if (i) {
        _h.copy(_grip).addScaledVector(_gDir, 0.22);
        _pl.set(0.5, -0.2, -0.8);
        return;
      }
      this._kneeOf(p, i, _h);
      _h.lerp(_hip[i], 0.42);
      _h.x += 0.03;
      _h.y += 0.115;
      _pl.set(-0.5, -0.2, -0.8);
      _dir.set(0.99, -0.02, 0.1);
    } else if (k === 'floor') {
      _h.set(ax + sd * g.floor[0], 0.06 - this.raise, az + g.floor[1]);
      _pl.set(sd * 0.8, 0.1, -0.6);
      _dir.set(0, -0.9, 0.4);
    } else if (k === 'flung') {
      // he lies on his front: before his face, the elbow out to the side and down on the floor
      _h.set(_an.x + sd * 0.17, 0.06 - this.raise, _an.z + 0.4);
      _pl.set(sd * 0.9, 0, 0.5);
      _dir.set(sd * 0.3, -0.1, 0.9);
    } else if (k === 'left') {
      // ... or where it was as he went over: along his side
      _h.set(_an.x + sd * 0.17, 0.06 - this.raise, _an.z - 0.44);
      _pl.set(sd * 0.8, 0.1, 0.6);
      _dir.set(sd * 0.2, -0.1, -0.9);
    } else if (k === 'slap') {
      // on his back: it comes down on the floor beside him
      _h.set(_an.x + sd * 0.38, 0.06 - this.raise, _an.z + 0.3);
      _pl.set(sd * 0.8, -0.1, -0.3);
      _dir.set(sd * 0.7, -0.1, 0.6);
    } else if (k === 'out') {
      // off to his side, the elbow a little bent
      _h.set(sd * 0.46, 0.0, 0.05).applyQuaternion(_qC).add(_c);
      _pl.set(sd * 0.5, -0.4, -0.75);
      _dir.set(sd * 0.7, -0.5, 0.4).applyQuaternion(_qC);
    } else if (k === 'offer') {
      // half raised, held out before him: the elbow hangs under it
      _h.set(_an.x + sd * 0.03, _an.y - 0.05 - 0.2 * smoothstep(0, 0.8, this.T - fin(g.sinks, 1e9)), _an.z + 0.42);
      _pl.set(sd * 0.45, -0.85, -0.3);
      _dir.set(-sd * 0.1, 0.35, 0.9);
    } else if (k === 'up') {
      // thrown over backwards: it is left behind, up before his face
      _h.set(sd * 0.26, 0.3, 0.42).applyQuaternion(_qC).add(_c);
      _pl.set(sd * 0.9, -0.4, 0.1);
      _dir.set(sd * 0.2, 0.7, 0.6).applyQuaternion(_qC);
    } else if (k === 'side') {
      _h.set(_an.x + sd * 0.05, _an.y - 0.51, _an.z + 0.03);
      _pl.set(sd * 0.35, 0, -0.93);
      _dir.set(0, -1, 0.15);
    } else if (k === 'wide') {
      // ... and off from it, with the steel, beside a leg that is drawn up
      _h.set(_an.x + sd * 0.17, _an.y - 0.43, _an.z + 0.12);
      _pl.set(sd * 0.75, 0, -0.65);
      _dir.set(sd * 0.35, -0.8, 0.5);
    } else {
      // 'chest': pressed on it
      _h.set(-sd * 0.015, 0.075, 0.155).applyQuaternion(_qC).add(_c);
      _pl.set(sd * 0.95, -0.35, 0.1);
      _dir.set(-sd * 0.9, 0.3, 0).applyQuaternion(_qC);
    }
  }

  /** His sword hand as it hangs on the blade whose point is on the stones at (x, z): from his shoulder (_an) the upper arm out to
   *  his side, forearm and steel in one line but for a bend of the wrist → _h, _dir, _pl. A point too far or too near drags. */
  _lean(x, z, len, up, out) {
    const a = DIM.upperArm, b = DIM.foreArm, c = Math.sqrt(b * b + len * len + 2 * b * len * Math.cos(0.42)), y = 0.01 - this.raise;
    let dx = x - _an.x, dz = z - _an.z;
    const dy = y - _an.y, r = Math.hypot(dx, dz) || 1e-3, most = 0.97 * (a + c), least = c - 0.75 * a;
    const q = clamp(Math.hypot(r, dy), least, most), k = Math.sqrt(Math.max(1e-4, q * q - dy * dy)) / r;
    dx *= k;
    dz *= k;
    _w.set(dx, dy, dz);
    const d = _w.length(), on = clamp((a * a - c * c + d * d) / (2 * d), -a, a);
    _w.multiplyScalar(1 / d);
    _u.set(-out, up, -0.3);
    _u.addScaledVector(_w, -_u.dot(_w)).normalize();
    _H.copy(_an).addScaledVector(_w, on).addScaledVector(_u, Math.sqrt(Math.max(0, a * a - on * on))); // the elbow
    _pl.subVectors(_H, _an).applyQuaternion(_qBi);
    _L.set(_an.x + dx, y, _an.z + dz); // the point
    _w.subVectors(_L, _H).normalize();
    const co = clamp((b * b + c * c - len * len) / (2 * b * c), -1, 1);
    _u.set(0, -1, 0).addScaledVector(_w, _w.y).normalize();
    _h.copy(_H).addScaledVector(_w, b * co).addScaledVector(_u, b * Math.sqrt(1 - co * co));
    _dir.subVectors(_L, _h).normalize();
  }

  /** The last thing done to him: a hand that is on the floor gets there (the animator keeps hands a fist's height off it), and none
   *  goes through it, nor an elbow, whatever an arm's own limits made of them (joints.js). */
  finish() {
    if (!this.on && !(this.left > 0)) return;
    if (this.on && this.g) {
      this._shanks();
      for (let i = 0; i < 2; i++) (this.hipBy[i].subVectors(_legs[i][0], this.hipAt[i]).y -= this.A.pieces.feet ? this.A.sole.raise : 0);
    }
    if (this.on && this.g?.front) {
      const r = this.A.rig, S = r.sword, st = styleOf(this.A.host.kit?.id), { fist } = st;
      this._wristAt(_ra, _qa);
      // (his right hand hangs in his body's space, not on the arm: it goes where the arm goes. A bare one is turned as his forearm
      // is, so far as it is not the hold's: the animator keeps the point of the blade it takes it for off the floor)
      if (S) _qf.copy(_qa).invert().multiply(S.quaternion);
      if (fist) _qf.slerp(_qe.set(fist[0], fist[1], fist[2], fist[3]), this.arm[0].own);
      for (let i = 0; i < 2; i++) this._reach(i, this.arm[i].down, st);
      if (S) {
        this._wristAt(_rb, _qb);
        S.position.add(_rb).sub(_ra);
        if (!(fin(this.A.host.kit?.blade?.tip) > 0.3)) S.quaternion.copy(_qb).multiply(_qf);
      }
    }
    this._tipUp();
  }

  /** Where his right arm ends → out, and how its forearm lies → q (his body's space). */
  _wristAt(out, q) {
    const r = this.A.rig, a = r.arms.R;
    out.copy(r.pelvis.position);
    q.copy(r.pelvis.quaternion);
    for (let n = 0; n < 4; n++) {
      const j = n < 2 ? (n ? r.chest : r.spine) : n < 3 ? a.upper : a.fore;
      out.add(_v.copy(j.position).applyQuaternion(q));
      q.multiply(j.quaternion);
    }
    return out.add(_v.set(0, -DIM.foreArm, 0).applyQuaternion(q));
  }

  /** How far under the end of arm `i` what is in his hand, or is it, goes, its forearm turned `q`: whatever is shown there. */
  _past(i, q) {
    const r = this.A.rig, f = i ? r.arms.L.fore : r.arms.R.fore;
    let y = 0;
    if (i) {
      const o = r.arms.L.wrist;
      if (o) y = lowest(o, _qi.copy(q).multiply(o.quaternion), _v.set(0, DIM.foreArm, 0).add(o.position).applyQuaternion(q).y, -9);
    } else {
      y = lowest(f, q, _v.set(0, DIM.foreArm, 0).applyQuaternion(q).y, -0.9 * DIM.foreArm + 0.03);
      if (r.sword) y = Math.min(y, lowest(r.sword, _qi.copy(q).multiply(_qf), 0, -9), r.blade ? lowest(r.blade, _qi, 0, -9) : 0);
    }
    return 0.004 - y;
  }

  /** His legs as they are drawn: hip, knee, ankle of each (his root's space) → _legs. */
  _shanks() {
    const r = this.A.rig;
    _qB.copy(r.body.quaternion);
    _c.copy(r.pelvis.position).applyQuaternion(_qB).add(r.body.position);
    _qP.copy(_qB).multiply(r.pelvis.quaternion);
    for (let i = 0; i < 2; i++) {
      const L = i ? r.legs.L : r.legs.R, o = _legs[i];
      o[0].copy(L.thigh.position).applyQuaternion(_qP).add(_c);
      _qi.copy(_qP).multiply(L.thigh.quaternion);
      o[1].copy(L.shin.position).applyQuaternion(_qi).add(o[0]);
      o[2].copy(L.foot.position).applyQuaternion(_qi.multiply(L.shin.quaternion)).add(o[1]);
    }
  }

  /** How far his hand `i` (_u, its elbow at _H) has to go, and which way, for nothing of that forearm to be in a leg of his → m, _T.
   *  One that hangs where his thigh comes up is taken along over it and out to its own side, the way a man's is. */
  _clear(i, st) {
    const sd = i ? 1 : -1;
    let most = 0;
    for (let n = 0; n < 3; n++) {
      const at = 0.3 + 0.35 * n, round = (n < 2 ? 0.045 : st.hand) - 0.01, by = lerp(0.5, 1, at);
      _v.lerpVectors(_H, _u, at);
      for (let j = 0; j < 4; j++) {
        const L = _legs[j >> 1], a = L[j & 1], shin = j & 1;
        _w.subVectors(L[shin + 1], a);
        const l = _w.length();
        if (!(l > 0.05)) continue;
        _w.multiplyScalar(1 / l);
        _k.subVectors(_v, a);
        const t = _k.dot(_w) / l, u = clamp(t, 0, 1), R = round + (shin ? st.leg[1] * lerp(1, 0.75, u) : lerp(st.leg[0], st.leg[1], u));
        const d = _k.addScaledVector(_w, -u * l).length();
        if (!(d < R)) continue;
        // (off the bone; from where it is no way or the wrong one, over the top of it and out)
        _L.set(0, _w.z, -_w.y).multiplyScalar(0.35 * R);
        _pl.set(sd, 0, 0).addScaledVector(_w, -sd * _w.x);
        if (j >> 1 === i) _L.addScaledVector(_pl, 0.5 * R);
        _L.add(_k);
        if (!(_L.lengthSq() > 1e-8)) continue;
        _L.normalize();
        const q = _k.dot(_L), x = ((Math.sqrt(q * q + R * R - d * d) - q) / by) * (shin ? 1 : smoothstep(-0.05, 0.12, t)); // (his hip is his trunk's)
        if (x > most) (most = x), _T.copy(_L).multiplyScalar(x);
      }
    }
    return most;
  }

  /** Arm `i` with its hand at _u (his root's space), its elbow on the side of _h0 → _H (its elbow), _u (as far as it goes: no arm of
   *  his own lines, `own`, is pulled straight). */
  _bend(arm, own) {
    const at = arm.upper.position;
    _h.copy(_u).sub(_c).applyQuaternion(_qBi);
    const l = _h.distanceTo(at), m = lerp(l, within(l), own);
    if (m < l) _u.copy(_h.sub(at).multiplyScalar(m / l).add(at)).applyQuaternion(_qC).add(_c);
    const b = solveTwoBone(at, _h, _h0, DIM.upperArm, DIM.foreArm, 1, arm.upper.quaternion, _an);
    arm.fore.rotation.set(-b, 0, 0);
    _H.set(0, -DIM.upperArm, 0).applyQuaternion(arm.upper.quaternion).add(at).applyQuaternion(_qC).add(_c);
  }

  _reach(i, w, st) {
    const r = this.A.rig, arm = i ? r.arms.L : r.arms.R, f = arm.fore, { bare, off } = this.arm[i], own = Math.max(this.arm[i].own, w);
    _c.copy(r.pelvis.position).applyQuaternion(_qB.copy(r.body.quaternion)).add(r.body.position);
    _qC.copy(_qB).multiply(r.pelvis.quaternion);
    _c.add(_v.copy(r.spine.position).applyQuaternion(_qC));
    _qC.multiply(r.spine.quaternion);
    _c.add(_v.copy(r.chest.position).applyQuaternion(_qC));
    _qC.multiply(r.chest.quaternion);
    // (his fist now, from his shoulder: the elbow stays on the side it is on)
    _h0.set(0, -DIM.upperArm, 0).applyQuaternion(arm.upper.quaternion);
    _qi.copy(arm.upper.quaternion).multiply(f.quaternion);
    _h.set(0, -DIM.foreArm, 0).applyQuaternion(_qi).add(_h0).add(arm.upper.position);
    _u.copy(_h).applyQuaternion(_qC).add(_c);
    _qBi.copy(_qC).invert();
    _H.copy(_h0).add(arm.upper.position).applyQuaternion(_qC).add(_c);
    // (out of his legs: as fast as a hand is pushed)
    if (bare > 0.01 || off.lengthSq() > 1e-8) {
      _d0.copy(_u);
      if (bare > 0.01) for (let n = 0; n < 3 && this._clear(i, st) > 1e-3; n++) {
        _u.add(_T);
        this._bend(arm, own);
      }
      _T.subVectors(_u, _d0).multiplyScalar(bare).sub(off);
      off.add(_T.clampLength(0, RT.arm.push * fin(this.A.frameDt)));
      _u.addVectors(_d0, off);
      this._bend(arm, own);
    }
    const at = _u.y, reach = st.past[i] - st.hand, shapes = st.shapes && at + this.up < 0.3;
    for (let n = 0; n < (shapes ? 5 : 3); n++) {
      // (a wrist is as high as the hand under it is long where the arm comes down on it, and as the two are thick where it lies)
      const e = clamp((_H.y - _u.y) / DIM.foreArm, 0, 1), past = shapes ? this._past(i, _qd.copy(_qC).multiply(arm.upper.quaternion).multiply(f.quaternion)) : reach * e + st.hand;
      const on = Math.max(past, st.arm * Math.sqrt(1 - e * e)) - this.up, to = Math.max(on, w > 0.01 ? lerp(at, on, w) : at);
      // (what is long in a hand goes up nearly as much as the arm comes down: half way at a time)
      const y = shapes ? (to + _u.y) / 2 : to;
      if (Math.abs(y - _u.y) < 1e-4) break;
      _u.y = y;
      this._bend(arm, own);
    }
    // his elbow: round the line from his shoulder to his fist, no further than out of the stones
    const on = st.elbow - this.up;
    _H.set(0, -DIM.upperArm, 0).applyQuaternion(arm.upper.quaternion).applyQuaternion(_qC); // from his shoulder
    _an.copy(arm.upper.position).applyQuaternion(_qC).add(_c);
    if (!(_an.y + _H.y < on)) return;
    _w.subVectors(_u, _an).normalize();
    const a = _H.dot(_w);
    _H.addScaledVector(_w, -a);
    _v.crossVectors(_w, _H);
    const far = Math.hypot(_H.y, _v.y), up = on - _an.y - _w.y * a;
    if (!(far > 1e-3)) return;
    const top = Math.atan2(_v.y, _H.y), open = up < far ? Math.acos(clamp(up / far, -1, 1)) : 0;
    arm.upper.quaternion.premultiply(_qd.setFromAxisAngle(_w.applyQuaternion(_qBi), top > 0 ? top - open : top + open));
  }

  /** His blade's point out of the stones, however his hand came to be there. */
  _tipUp() {
    const A = this.A, r = A.rig, len = fin(A.host?.kit?.blade?.tip);
    if (!(len > 0.4) || !r.sword) return;
    const B = r.body.quaternion;
    _h.copy(r.sword.position).applyQuaternion(B).add(r.body.position);
    _qC.copy(B).multiply(r.sword.quaternion);
    _dir.set(0, 0, 1).applyQuaternion(_qC);
    const y = Math.min(0.97, (0.006 - _h.y) / len);
    if (!(_dir.y < y)) return;
    const f = Math.hypot(_dir.x, _dir.z), k = Math.sqrt(1 - y * y) / Math.max(f, 1e-3);
    _v.set(f > 2e-3 ? _dir.x * k : 0, y, f > 2e-3 ? _dir.z * k : Math.sqrt(1 - y * y)).normalize();
    _qd.setFromUnitVectors(_dir, _v);
    r.sword.quaternion.copy(_qBi.copy(B).invert().multiply(_qd).multiply(_qC));
  }

  /** Ankle `i` where the roll of its foot has it this frame → out (his root's space). */
  _ankle(p, i, out, h = this._rolled(i)) {
    const o = i ? P.lF : P.rF, fy = p[P.yaw] + clamp(wrapAngle(p[i ? P.lFy : P.rFy] - p[P.yaw]), -1.2, 1.2);
    rollSole(this.A.sole.feet[i], h, _rl);
    let y = Math.max(0.06, p[o + 1] + _rl.up); // (anim.js FOOT_FLOOR)
    if (this.him) y += Math.max(0, toesIn(this.him, h, y + this.raise));
    return out.set(p[o] + _rl.on * Math.sin(fy), y, p[o + 2] + _rl.on * Math.cos(fy));
  }

  /** Leg `i`'s knee as the animator will bend it → out (his root's space). */
  _kneeOf(p, i, out) {
    const ki = i ? P.lK : P.rK, h = _hip[i];
    this._ankle(p, i, _w).sub(h);
    const l = Math.max(0.05, _w.length()), D = Math.min(l, LEG * 0.999), a = DIM.thigh, b = DIM.shin;
    _w.multiplyScalar(1 / l);
    out.set(p[ki], p[ki + 1], p[ki + 2]).applyQuaternion(_qB);
    out.addScaledVector(_w, -out.dot(_w));
    if (out.lengthSq() < 1e-8) out.set(0, 0, 1);
    const ca = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1);
    return out.normalize().multiplyScalar(a * Math.sqrt(1 - ca * ca)).addScaledVector(_w, a * ca).add(h);
  }

  /** The middle of his hips in pose `p` → out (his root's space). */
  _mid(p, out) {
    this._hips(p);
    return out.addVectors(_hip[0], _hip[1]).multiplyScalar(0.5);
  }

  /** His two hips in pose `p` (his root's space) → _hip. */
  _hips(p) {
    _qB.setFromEuler(_e.set(p[P.pitch], p[P.yaw], p[P.roll]));
    _qP.setFromEuler(_e.set(p[P.pelvX], p[P.pelvY], p[P.pelvZ]));
    for (let i = 0; i < 2; i++) {
      _hip[i].set((i ? 1 : -1) * DIM.hip[0], DIM.hip[1], DIM.hip[2] ?? 0).applyQuaternion(_qP);
      _hip[i].x += DIM.pelvis[0];
      _hip[i].y += DIM.pelvis[1];
      _hip[i].z += DIM.pelvis[2];
      _hip[i].applyQuaternion(_qB);
      _hip[i].x += p[P.bodyX];
      _hip[i].y += DIM.pivot + p[P.bodyY];
      _hip[i].z += p[P.bodyZ];
    }
  }
}

// (a break, a deathblow, a death, a jump: reactPoses.js; the lines' names and the channels they drive)
const LINED = new Set(['broken', 'executed', 'death', 'backstep', 'sidestep']);
// (left as they are: rated good by the owner, 2026-11-30. Lu Wusheng's, played from the model's own hit clips, keep the clips, over
// legs that stand: `under`)
const LEAVE = { starlessLord: new Set(['stagger']), thousandFox: new Set(['flinch']) };
// (what a boss has of his own: the Void carries Varr Nihil out of reach)
const OWN = { starlessLord: new Set(['backstep', 'sidestep']) };
const LINES = ['pitch', 'yaw', 'roll', 'px', 'py', 'pz', 'sx', 'sy', 'sz', 'nx', 'ny', 'nz'];
const CHAN = [P.pitch, P.yaw, P.roll, P.pelvX, P.pelvY, P.pelvZ, P.spX, P.spY, P.spZ, P.hdX, P.hdY, P.hdZ];
const ARMS = [P.twoHand, ...[P.rH, P.rP, P.lH, P.lP, P.swD, P.swF].flatMap((i) => [i, i + 1, i + 2])];
const TRUNK = [P.bodyX, P.bodyY, P.bodyZ, P.pitch, P.yaw, P.roll, P.pelvX, P.pelvY, P.pelvZ, P.spX, P.spY, P.spZ, P.hdX, P.hdY, P.hdZ];
const FLAT = [P.footFlat, P.rFf, P.lFf], KNEES = [P.rK, P.lK].flatMap((i) => [i, i + 1, i + 2]);
const LAID = [TRUNK, ARMS, KNEES], LIFT = [P.bodyY, P.rF + 1, P.lF + 1];
const LEGS = [...FLAT, ...KNEES, ...[P.rF, P.lF].flatMap((i) => [i, i + 1, i + 2]), P.rFy, P.lFy, P.bodyY, P.bodyZ, P.pitch, P.hdX]; // (and what goes up and down with them)
const SETTLED = new Set(['ward', 'wardR', 'wardHigh', 'clash', 'deflect']);
const AT_ONCE = new Set(['ward', 'wardR', 'wardHigh', 'clash', 'lock']), LOW = new Set(['floor', 'flung', 'left', 'slap']), HIS = new Set(['clip', 'guard', 'start', 'hid']), STEEL = new Set(['sword', 'plant', 'lap', 'staff']);
const TAU = Math.PI * 2, THIGH2 = DIM.thigh * DIM.thigh;
const STILL = { time: 0, off: { az: 0, el: 0 } }; // (nobody: a stance without a breath)
const _at = [0, 1].map(() => ({ x: 0, z: 0, gx: 0, gz: 0, gw: 0, gone: false }));
const KINDS = new Set([...LINED, 'lock', 'flinch', 'stagger', 'recoil', 'caught', 'reeling', 'ward', 'wardR', 'wardHigh', 'deflect', 'clash', 'trampled', 'surprised', 'blinded']);

const BODY3 = [P.pitch, P.yaw, P.roll], PELVIS3 = [P.pelvX, P.pelvY, P.pelvZ], SPINE3 = [P.spX, P.spY, P.spZ], HEAD3 = [P.hdX, P.hdY, P.hdZ];
/** The turn `v` (a rotation vector, his root's frame) added to the joint whose three angles are at `I`, on a parent turned `q`. */
function turnAt(p, I, q, v) {
  const a = v.length();
  if (a < 1e-5) return;
  _qd.setFromAxisAngle(_u.copy(v).multiplyScalar(1 / a).applyQuaternion(_ql.copy(q).invert()), a);
  _ql.setFromEuler(_e.set(p[I[0]], p[I[1]], p[I[2]]));
  _e.setFromQuaternion(_ql.premultiply(_qd));
  // (one turn has two sets of angles, and past a quarter the other one comes out: the one next to what they were, or whoever reads
  // his pitch or his yaw by itself has him half a turn over)
  const x = p[I[0]], y = p[I[1]], z = p[I[2]], X = _e.x - x, Y = _e.y - y, Z = _e.z - z;
  const x1 = wrapAngle(X), y1 = wrapAngle(Y), z1 = wrapAngle(Z), x2 = wrapAngle(Math.PI - _e.x - x), y2 = wrapAngle(Y + Math.PI), z2 = wrapAngle(Z + Math.PI);
  const two = Math.abs(x2) + Math.abs(y2) + Math.abs(z2) < Math.abs(x1) + Math.abs(y1) + Math.abs(z1);
  p[I[0]] = x + (two ? x2 : x1);
  p[I[1]] = y + (two ? y2 : y1);
  p[I[2]] = z + (two ? z2 : z1);
}

// (a shape's furthest points in 26 directions: looked for once)
const ENDS = new WeakMap();
function endsOf(geo) {
  let E = ENDS.get(geo);
  if (E) return E;
  const at = geo.attributes.position;
  E = new Float32Array(26 * 3);
  for (let n = 0, k = 0; n < 27; n++) {
    const x = (n % 3) - 1, y = (((n / 3) | 0) % 3) - 1, z = ((n / 9) | 0) - 1;
    if (!x && !y && !z) continue;
    let far = -Infinity, j = 0;
    for (let i = 0; i < at.count; i++) {
      const d = x * at.getX(i) + y * at.getY(i) + z * at.getZ(i);
      if (d > far) (far = d), (j = i);
    }
    E[k++] = at.getX(j);
    E[k++] = at.getY(j);
    E[k++] = at.getZ(j);
  }
  ENDS.set(geo, E);
  return E;
}
/** The lowest point of what is shown on joint `o`, turned `q`, its middle at height `y` (m; 0: nothing under 0). A shape that begins over
 *  `top` (its own y: a sleeve) is not counted. */
function lowest(o, q, y, top) {
  const mx = 2 * (q.x * q.y + q.w * q.z), my = 1 - 2 * (q.x * q.x + q.z * q.z), mz = 2 * (q.y * q.z - q.w * q.x); // (what of x, y, z goes up)
  let low = 0;
  for (const m of o.children) {
    if (!m.isMesh || !m.visible || !m.geometry?.attributes?.position) continue;
    const E = endsOf(m.geometry), { x, y: up, z } = m.position;
    let l = 0, over = -Infinity;
    for (let i = 0; i < E.length; i += 3) {
      if (E[i + 1] + up > over) over = E[i + 1] + up;
      l = Math.min(l, y + mx * (E[i] + x) + my * (E[i + 1] + up) + mz * (E[i + 2] + z));
    }
    if (top < -1 || over < top) low = Math.min(low, l);
  }
  return low;
}

/** Way `w` is the direction at `p[i]` (his body's axes, turned _qB), at rest. */
function aimed(w, p, i) {
  _v.set(p[i], p[i + 1], p[i + 2]).normalize().applyQuaternion(_qB);
  w.x = _v.x;
  w.y = _v.y;
  w.z = _v.z;
  w.wx = w.wy = w.wz = 0;
}

/** The direction at `p[i]`, come to from `w` as fast as an arm can swing it → there (`k` of it). */
function swung(w, p, i, dt, k) {
  if (dt > 1e-4) {
    _u.set(w.x, w.y, w.z);
    _v.set(p[i], p[i + 1], p[i + 2]).normalize().applyQuaternion(_qB);
    const a = Math.acos(clamp(_u.dot(_v), -1, 1)), A = RT.arm.swing[0];
    _w.crossVectors(_u, _v);
    let l = _w.length();
    // (right behind it: round the way it is going already, or out to the side)
    if (l < 0.05 && a > 1) l = _w.set(w.wx, w.wy, w.wz).addScaledVector(_u, -_w.dot(_u)).length();
    if (l < 1e-5 && a > 1) l = _w.set(-_u.z, 0.01, _u.x).length();
    if (l > 1e-6) _w.multiplyScalar(Math.min(a / dt, RT.arm.swing[1], 0.9 * Math.sqrt(2 * A * a)) / l);
    else _w.set(0, 0, 0);
    _w.x -= w.wx;
    _w.y -= w.wy;
    _w.z -= w.wz;
    _w.clampLength(0, A * dt);
    _w.set((w.wx += _w.x), (w.wy += _w.y), (w.wz += _w.z));
    l = _w.length();
    if (l > 1e-5) _u.applyQuaternion(_qd.setFromAxisAngle(_w.multiplyScalar(1 / l), l * dt)).normalize();
    if (!Number.isFinite(_u.x + _u.y + _u.z)) return aimed(w, p, i);
    w.x = _u.x;
    w.y = _u.y;
    w.z = _u.z;
  }
  _u.set(w.x, w.y, w.z).applyQuaternion(_qBi);
  if (k < 1) _u.lerp(_v.set(p[i], p[i + 1], p[i + 2]).normalize(), 1 - k);
  p[i] = _u.x;
  p[i + 1] = _u.y;
  p[i + 2] = _u.z;
}

/** `v` (his root's frame) × `k` added to the direction at `i` (body axes: near enough his root's for a knee's side). */
function to3w(p, i, v, k) {
  p[i] += v.x * k;
  p[i + 1] += v.y * k;
  p[i + 2] += v.z * k;
}
