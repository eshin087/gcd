import * as THREE from 'three';
import { P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, lerp, smoothstep } from '../../../core/math.js';
import { TUNING } from './tuning.js';
import { wsTripo } from './tripo.js';
import { endedBy } from './drawnKeys.js';

// THE SWORD BETWEEN HIS HANDS (`?anatomy=poses`; ADR-boss-anatomy): the last thing done to the body he is drawn with.
//
// The fight has three states of the sheath and changes them in one frame (sheathed.js `_setSheath`): the sheathed sword in his
// right fist, the scabbard at his left wrist with the hilt in it, the bare blade in his right. On the body the fight is played on
// the sword hopped from hand to hand, turned end over end as it did, and the blade was home without ever going in. Here the
// sword is placed first, as one thing, and both hands are put on it:
//
//   take    the left hand comes to the scabbard's throat under the right fist; both have it; the right goes up to the hilt
//   hold    the settle: the scabbard at his left hip, hilt at the hero. A thumb's width of it comes out before the cut
//   pull    the last frames before the contact: the hand draws out along the scabbard's own line
//   free    the blade is his right hand's, the scabbard his left's
//   feed    the blade comes round to the scabbard's mouth, the right arm long, until its point finds it
//   slide   home along one line, hilt to throat with the click
//   give    the take, backwards: the right fist is on the scabbard before the left lets go
//   bare    a blow has broken his balance and the fight has the blade out at once: he gets it out as he goes down. While he leans on
//           it with both hands the scabbard is in his sash
//
// `sheathed.sheath`, its sounds, the blade's span and the grove's fall stay the fight's: only what is seen has these phases.
// A place is in his own space (his root's, model metres), `at` from his pelvis joint; a direction runs from the mouth to the tip.

/** Along the sword from the scabbard's mouth (+ toward its tip; m): the right fist on the throat, on the hilt with the blade home,
 *  the left fist under the right one and under the guard; how much of the blade is out when its point is at the mouth. */
const ON = { carry: 0.06, hilt: wsTripo() ? -0.159 : -0.072, under: 0.17, guard: 0.05, blade: wsTripo() ? 0.94 : 1.05 };

/** Where the scabbard is: [x, y, z] from the pelvis, the way it points. */
const AT = {
  hold: { at: [0.25, 0.08, 0.07], z: [0.1, -0.3, -0.95] },
  low: { at: [0.26, 0.12, 0.12], z: [0.16, -0.16, -0.97] },
  feed: { at: [0.31, 0.0, -0.08], z: [0.62, -0.42, -0.66] },
  home: { at: [0.24, 0.08, 0.07], z: [0.2, -0.36, -0.91] },
  sash: { at: [0.2, 0.08, 0.09], z: [0.32, -0.5, -0.8] }, // (this one in his pelvis's own axes)
};
for (const F of Object.values(AT)) {
  F.at = new THREE.Vector3(...F.at);
  F.z = new THREE.Vector3(...F.z).normalize();
}
/** The way an elbow stands off the line from shoulder to hand (his own space): R, L. */
const ELBOW = {
  hold: [[-0.3, -0.75, 0.6], [0.6, -0.3, -0.75]],
  feed: [[-0.6, -0.75, -0.2], [0.5, 0.0, -0.85]],
};
const BLADE = [0.16, 1.1]; // the bare blade in his fist: from the guard to the point
const RIBS = [0.178, 0.14]; // his trunk's half width and depth, an arm's own thickness with it
const LEGS = [0.135, 0.1]; // how near the scabbard comes to the bone of a thigh, of a shin: his trousers, its own width with them
for (const E of Object.values(ELBOW)) for (let i = 0; i < 2; i++) E[i] = new THREE.Vector3(...E[i]).normalize();

export const HANDS = {
  take: 0.36, // of a windup: the whole of the take (the hand is on the hilt a little before)
  pull: 0.052, // s before the contact the blade starts out …
  out: 0.24, // … and how far it is as the cut leaves (m)
  thumb: [0.3, 0.014], // s before the contact the thumb goes to the guard; what it shows (m)
  chain: [0.06, 0.25, 0.46], // a draw after a draw: s after the contact he turns for the scabbard; the point is in; of the next windup: home (the click)
  feed: [0.14, 0.42], // of a recovery: the blade on its way to the mouth, its point there
  slide: [0.42, 0.775], // … and the way in; the last of it goes with the click
  give: [0.86, 0.1], // … the sword on its way back to his right hand; s it goes on past the move's end
  rest: 0.24, // s: a take or a give that no move times
  last: 1.9, // … as he dies: times as long
  bare: [0.15, 0.2, 0.16], // s: the take, the draw, and the hand on its way to where his pose has it, when a break leaves him the blade out
  soon: [0.1, 0.08], // a blade that is out this long before its contact (s) is no draw that is over in a frame: the hand goes over from the hilt to the clip's in so long
  // a draw that a parry stops, before him: his fist, of the way over to the hero's chest, its height (a cut's; one's that rises), how far
  // ahead (and by how much of the way to that chest more) but no nearer to it than this; the chest goes back by so much as the hero parries;
  // the blade past it on the side it comes from (m from the middle of him), how much it rises (rad); s in which it is thrown off from there,
  // and by how much over the top (its point went by the hero's head on its way to his other side); a hero nearer or further was not met by it
  met: { side: 0.4, high: [0.82, 0.68], out: [0.29, 0.16], near: 0.26, back: 0.15, clear: 0.26, rise: [0.04, 0.2], off: 0.18, up: 0.62, from: [0.3, 2.5] },
  aside: [0.62, 0.78, 0.97], // of the reaction to a draw that was turned aside: the blade on its way home, its point in, home
  sash: [0.3, 0.34], // s: the scabbard into his sash; … and out, this long before he is up
  bow: [0.06, 0.1, 0.1], // m: how far the sword is lifted and carried ahead of him between the two hands
  lean: [0.75, -0.62, 0.6], // … and the way its tip passes under them: out at his left
  width: 0.05, // … in the move that is named for it (phase 2's transition)
  choke: 0.07, // m: the right fist nearer the guard while the point is at the mouth
  rise: 0.35, bulge: 0.1, // rad, m: how far the point is lifted, the hand carried ahead of him, on the blade's way to the mouth
  trail: 0.045, // s: the scabbard after the hips as a cut leaves
  past: 5, // rad/s: how fast its point goes round a leg
  round: 13, // rad/s: how fast the elbow of the hand on the scabbard goes round the line from shoulder to hand
  on: [0.13, 5], // s, m/s (rad/s): what the sword was doing as a phase began runs out in it; … the most of it
  leaves: { lateRain: 0.42, lightless: 0.955 }, // of the windup: a move whose blade is out before its contact
  // the sheathed sword in both hands: the beat; of its windup, the left hand on its way to the scabbard; how far from the mouth it holds it,
  // there and as the sword has run out through it (m); s before the contact it begins to, and has let go
  through: { tapStone: 0 }, // the beat of a move he steps through: his left foot ahead as he winds up, his right one as it lands
  brace: { tapStone: { beat: 0, on: [0.04, 0.3], at: [0.44, 0.2], off: [0.13, 0.0] } },
  // carried at a run: from the stand's way (its point down ahead of him) round his right side to behind him [az, el], over `secs`; how
  // much of what his arm does the sword goes along with there, and what a turn leaves behind (s)
  run: { from: [-0.12, -0.95], to: [-2.62, -0.3], out: -0.16, secs: 0.42, rock: 0.16, trail: 0.12 },
  // … in a hop (back, to the side) it keeps the way it had, that much of what his arm does with it: s in, s out
  hop: { backstep: true, sidestep: true, secs: [0.05, 0.24], rock: 0.16 },
};
const BRACE = new THREE.Vector3(0.55, -0.8, 0.0).normalize();
const BOW = new THREE.Vector3(...HANDS.bow), LEAN = new THREE.Vector3(...HANDS.lean).normalize(), ROUND = new THREE.Vector3(-0.55, 0.35, 0.75);

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _n = V(), _n0 = V(), _n1 = V(), _x = V(), _y = V(), _t = V(), _h = V();
const _q = Q(), _q1 = Q(), _q2 = Q(), _qi = Q(), _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(1, 0, 0), HALF = new THREE.Quaternion(0, 0, 1, 0); // (half a turn about its own length: the same sword)
const EDGE = new THREE.Quaternion(0, 0, Math.SQRT1_2, Math.SQRT1_2); // (… a quarter: its edge up)
const _p0 = V(), _u = V(), _v = V(), _w = V(), _z = V();
const frame = () => ({ p: V(), q: Q() });
const ease = (x) => smoothstep(0, 1, x);

/** A frame that points along `z`, its flat side as near up as it goes (sheathed.js `_poseOff`). */
function lay(q, z) {
  _y.copy(UP).addScaledVector(z, -z.y);
  if (_y.lengthSq() < 1e-6) _y.set(1, 0, 0);
  _y.normalize();
  _x.crossVectors(_y, z);
  return q.setFromRotationMatrix(_m.makeBasis(_x, _y, z));
}
/** `q`, or the same sword turned over: whichever is nearer `to`. */
const like = (q, to) => (Math.abs(_q2.copy(q).multiply(HALF).dot(to)) > Math.abs(q.dot(to)) ? q.copy(_q2) : q);

export class DrawnSheath {
  constructor(d, D) {
    this.d = d;
    this.D = D;
    this.arms = [0, 1].map(() => ({ at: V(), S: V(), E: V(), W: V(), Qu: Q(), Qf: Q() })); // R, L
    this.bow = { v: V(), n: -9, t: 0, dt: 0 }; // which way his left elbow stood off its line (his chest's axes), and in which frame (t: this one, dt s long)
    this.legs = [0, 1].map(() => [V(), V(), V()]); // R, L: hip, knee, ankle
    this.poles = [V(), V()];
    this.ahead = V(); // the way his hips face, and to his left
    this.across = V();
    this.Bq = Q();
    this.Bi = Q();
    this.Bp = V();
    this.Pp = V();
    this.Pq = Q();
    this.Cq = Q();
    this.sword = frame(); // the blade's frame (his right fist's, as the animator holds it), then where it is drawn
    this.sheath = frame(); // the scabbard's mouth
    this.want = frame();
    this.left = frame(); // the scabbard as his left hand's pose has it
    this.was = frame(); // … as it was drawn last
    this.from = frame(); // where it was as the phase he is in began (from his pelvis)
    this.start = frame(); // … now
    this.steel = frame(); // the blade as it was drawn last
    this.grip = { R: ON.carry, L: ON.under, wR: 0, wL: 0 }; // where his hands had it last, and how surely
    this.held = { ...this.grip }; // … as the phase began
    this.path = { d: V(), p: V(), q: Q(), e: 0 }; // the way of the blade home: its line and his hand as it set out
    this.go = [V(), V(), V()]; // m/s, from his pelvis: the scabbard, the hilt; … and how the blade's line turns
    this.gone = [V(), V(), V()]; // … as the phase began
    this.seen = [V(), V(), V()]; // where they were in the last frame
    this.since = 0; // s in the phase
    this.offP = V(); // the scabbard's lag behind a cut (m; its turn)
    this.offQ = Q();
    this.lag = 0;
    this.put = V(); // how far its point is put aside out of his legs (of its length; his pelvis's axes)
    this.now = { k: 'carry', p: 0, t0: 0, t1: 0, low: false };
    this.k = 'carry'; // the phase he is in
    this.p = 0;
    this.act = null;
    this.cut = false; // (a chain that a draw has ended: it has its own way home by now)
    this.bared = false; // a draw was turned aside: his blade is out, whatever the fight says
    this.met = { on: false, p: V(), z: V(), up: false }; // … where the hero's steel stopped it: his fist, the way of the blade (the world's)
    this.out = 0;
    this.outFrom = 0; // … as the phase began
    this.join = 0; // how much of his right hand's way to its pose is left
    this.soon = this.easy = false; // (the blade is out well before its contact; … and his hand on its way from the hilt to the clip's)
    this.sash = 0; // how far the scabbard is in his sash
    this.far = 0; // how far from his left hand the sword was as he began to take it
    this.t = 0; // the move's time as it was drawn last
    this.run = 0; // how far the carried sword has gone round to its place in the run
    this.fell = 0; // … and to the outside of the leg he goes down on (his thigh comes up level where it hung)
    this.runV = V();
    this.base = V(); // the way it had as it set out, and his heading
    this.hop = 0; // how far it is held to the way it had as he hopped, `way`
    this.way = V();
    this.yaw = NaN;
    this.fresh = true; // nothing drawn yet
    // (a blow he steps through: the stance he winds up in and the one he strikes in are his own, neither is seen in a mirror (footwork.js))
    const F = D.B.footwork, decide = F._decide;
    F._decide = function (i) {
      if (HANDS.through[this.act?.name] === this.act?.beats.indexOf(this.beats[i])) this.mir[i] = 0;
      else decide.call(this, i);
    };
    this.toe = [0, 0]; // R, L: how far a foot lies back (rad, + the heel up) while he is on his knees (drawnKeys.js `toe`)
    const own = this, B = D.B, { update, play, _leg } = B, J = B.joints, { _hips, _leg: joint } = J;
    B._leg = function (leg, p, fi, ki, yi, ffi) {
      _leg.call(this, leg, p, fi, ki, yi, ffi);
      const h = own.toe[fi === P.lF ? 1 : 0];
      if (h > 1e-3) leg.foot.quaternion.multiply(_q.setFromAxisAngle(ACROSS, h));
    };
    // (the joints' pass holds a man up off his knees; one whose own keys kneel says so by how low he is: these say it by his feet)
    J._hips = function (r, k) {
      const c = this.A.cur, y = c[P.bodyY], w = smoothstep(0.6, 1.1, Math.max(own.toe[0], own.toe[1]));
      if (w > 0) c[P.bodyY] = lerp(y, Math.min(y, -0.6), w);
      _hips.call(this, r, k);
      c[P.bodyY] = y;
    };
    J._leg = function (r, i, k, pieces) {
      joint.call(this, r, i, k * (1 - smoothstep(0.6, 1.1, own.toe[i])), pieces);
    };
    B.update = function (dt, a, b, c) {
      if (dt > 0) own._cuts(dt);
      update.call(this, dt, a, b, c);
    };
    B.play = function (key, blend, easeOut) {
      const first = own._aside();
      if (this.joins && (first || own._cutting())) this.joins.velOk = false; // (a cut told in one frame is no speed to go on at: he went a quarter turn past it and whipped back)
      play.call(this, key, blend, easeOut);
      if (first) this.blendT = -1 / 60; // (that frame is the contact's)
    };
  }

  /** A clip starts, or a part of his move is left out. Is it for a draw that was turned aside, or that landed? The fight goes on from there in
   *  the frame of the hit, before the cut has been seen: he was thrown back from the hold of it with an empty hand in the air (the fight has his
   *  sword back in the scabbard), or went over from the hold of it into what follows, the blade round through his own body. Drawn, that frame,
   *  which the hit-stop holds, is the cut's; and the blade goes home from it. True: he stands in the contact. */
  _aside() {
    const d = this.d, a = this.act, D = this.D, on = d.mode === 'act' && d.brain.act === a;
    if (!a?.beats || (!on && d.mode !== 'react' && d.mode !== 'broken')) return false;
    const q = this._told(a), M = this.met, met = M.on;
    M.on = false;
    if (!q) return false;
    if (!on) {
      if (d.sheath === 'carry' || (d.sheath === 'settled' && a.t > q.end + 0.05)) return false;
      this.bared = true;
    }
    if (this.t >= q.impact) return false;
    const B = D.B;
    M.on = met && !on;
    B.def = M.on ? q.met.clip : D.clipOf(a.clip);
    B.t = M.on ? 0 : q.impact + 1e-3;
    B.poses.duel(B.cur, B);
    // (he stands in it HERE, wherever his dash took him from in this same frame: what a parry does to him goes on from there)
    B.feet.forEach((F, k) => {
      const i = k ? P.lF : P.rF;
      F.init = F.lock = false;
      F.ox = B.cur[i];
      F.oy = B.cur[i + 1];
      F.oz = B.cur[i + 2];
      F.oyaw = B.cur[k ? P.lFy : P.rFy];
    });
    const R = B.reacts?.root;
    if (R) (R.x = d.position.x), (R.z = d.position.z), (R.yaw = d.yaw);
    if (B.trunk?.round) B.trunk.round.put = false; // (nothing of what his turn on the spot adds is in it)
    B._worn?.set(B.cur);
    return true;
  }

  /** The draw that has been told. */
  _told(a) {
    let q = null;
    if (a?.beats) for (const b of a.beats) if ((b.def.draw || b.def.bare) && !b.feint && a.t >= b.impact - 1e-3) q = b;
    return q;
  }

  /** The hero parries a draw: where it is stopped, on its way out before him. It is told in one frame, and the moment before that one the blade
   *  is in its scabbard: his steel was laid on it there, across this one's hip and into him, for as long as the freeze holds. `c`: his chest;
   *  `B`: the blade the fight has (duelist.parryContact), put where it will be drawn. For the eye only: the parry is told already. */
  meet(c, B) {
    const d = this.d, q = this._told(d.brain.act), H = HANDS.met, M = this.met, S = d.drawScale || 1;
    M.on = false;
    if (!q?.met || this.t >= q.impact) return;
    const C = Math.cos(d.yaw), N = Math.sin(d.yaw), X = (c.x - d.position.x) / S, Z = (c.z - d.position.z) / S, x = X * C - Z * N, z = X * N + Z * C + H.back;
    if (!(z - H.back > H.from[0]) || Math.hypot(x, z) > H.from[1]) return;
    const up = q.met.up ? 1 : 0, hx = x * H.side, hz = Math.min(H.out[0] + H.out[1] * z, z - H.near), el = H.rise[up];
    const az = d.yaw + Math.atan2(x - hx, z - hz) + Math.asin(Math.min(0.95, H.clear / Math.hypot(x - hx, z - hz)));
    M.on = true;
    M.up = q.met.up;
    M.p.set(hx * C + hz * N, H.high[up], hz * C - hx * N).multiplyScalar(S).add(d.position);
    M.z.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const [a, b] = BLADE;
    B.ax = M.p.x + M.z.x * a * S;
    B.ay = M.p.y + M.z.y * a * S;
    B.az = M.p.z + M.z.z * a * S;
    B.bx = M.p.x + M.z.x * b * S;
    B.by = M.p.y + M.z.y * b * S;
    B.bz = M.p.z + M.z.z * b * S;
    // (the way it was going: round to his right, or up)
    B.vx = up ? 0 : -Math.cos(az);
    B.vy = up ? 1 : 0.1;
    B.vz = up ? 0 : Math.sin(az);
  }

  /** … as his hand has it there, in his own space now (from his pelvis). */
  _stopped(F) {
    const d = this.d, M = this.met;
    _q.setFromAxisAngle(UP, -d.yaw);
    F.p.copy(M.p).sub(d.position).applyQuaternion(_q).multiplyScalar(1 / (d.drawScale || 1)).sub(this.Pp);
    lay(F.q, _a.copy(M.z).applyQuaternion(_q));
    if (M.up) F.q.multiply(EDGE);
  }

  /** Was a draw's cut in the last frames that were drawn? */
  _cutting() {
    const a = this.act, t = this.t;
    if (a?.beats) for (const b of a.beats) if ((b.def.draw || b.def.bare) && !b.feint && t >= b.impact - 1e-3 && t < b.impact + 0.05) return true;
    return false;
  }

  /** Before the clip is chosen. */
  before() {
    const d = this.d, a = d.mode === 'act' ? d.brain.act : null;
    if (a !== this.act) {
      this.act = a;
      this.cut = false;
      this.t = 0;
      if (a) this.bared = this.met.on = false;
    }
    if (a?.stopped && !this.cut) {
      this.cut = true;
      a.clip.drawn = endedBy(a) ?? a.clip.drawn;
    }
    // (the hilt in one hand and the scabbard in the other belong together; the sheathed sword he strikes with in his right alone. His
    // empty hand held to its path there threw his whole trunk 19 cm aside in a frame for the length of an arm that does not strike)
    this.D.body.both = this.k !== 'carry';
  }

  /** Before the pose: the cut of a draw is over in a frame and all of him with it, his feet too (they came after it, both in the air as
   *  the blow stood in the hero). */
  _cuts(dt) {
    const a = this.act, t0 = this.t, t = this.D.shown;
    this.t = t;
    // (where a reaction has lines of its own (drawnReact.js) they lay his feet: with these on top of them his toes stood up in the air
    // behind him as he knelt)
    const R = this.D.B.pieces?.react ? this.D.B.reacts : null;
    this._toes(this.D.B.key === 'duel' && !(R?.on && R.g) ? this.D.B.def?.toes : null, t, dt);
    if (a) for (const q of a.beats) if ((q.def.draw || q.def.bare) && !q.feint && t0 < q.impact && t >= q.impact) for (const F of this.D.B.feet) F.init = false;
  }

  /** His feet behind him, `T` of his clip at `t`: [[t, R, L], ...] (up to the first of them from flat on the floor); none: what is left
   *  of it goes. */
  _toes(T, t, dt) {
    const o = this.toe;
    if (!T) {
      const k = Math.exp(-25 * dt);
      for (let i = 0; i < 2; i++) o[i] = o[i] > 1e-3 ? o[i] * k : 0;
      return;
    }
    if (t < T[0][0]) {
      for (let i = 0; i < 2; i++) o[i] = T[0][i + 1] * smoothstep(0, T[0][0], t);
      return;
    }
    let n = 0;
    while (n < T.length - 1 && T[n + 1][0] <= t) n++;
    const a = T[n], b = T[Math.min(n + 1, T.length - 1)], u = a === b ? 0 : smoothstep(a[0], b[0], t);
    for (let i = 0; i < 2; i++) o[i] = lerp(a[i + 1], b[i + 1], u);
  }

  // ---------------------------------------------------------------- what his hands do now
  _put(t, k, t0, t1, low = false) {
    if (t < t0) return;
    const N = this.now;
    N.k = k;
    N.t0 = t0;
    N.t1 = t1;
    N.p = clamp((t - t0) / Math.max(1e-3, t1 - t0), 0, 1);
    N.low = low;
  }

  /** In a move, at its time `t` (as it is shown). */
  _plan(a, t) {
    const H = HANDS, N = this.now;
    N.k = 'carry';
    N.p = 1;
    N.low = false;
    let left = false, free = false, low = false, hit = 0;
    if (a.def.manual) free = true; // (`resheathe`: a reaction left the blade out)
    if (free) N.k = 'free';
    for (let i = 0; i < a.beats.length; i++) {
      const b = a.beats[i], D = b.def, has = !!(D.draw || D.bare || D.settle);
      if (b.feint && D.draw) continue; // (a chain that was stopped, a cue that never came)
      if (has && !free && !left) {
        low = (D.keys?.[1]?.[1]?.bY ?? 0) < -0.45;
        this._put(t, 'take', b.start, b.start + H.take * Math.min(b.W, 1.3), low);
        left = true;
      } else if (!has && left && !free) {
        this._put(t, 'give', b.start, b.start + Math.min(0.26, 0.5 * b.W));
        left = false;
      } else if (D.draw && free) {
        low = (D.keys?.[1]?.[1]?.bY ?? 0) < -0.45;
        const in1 = b.start + H.chain[2] * b.W;
        this._put(t, 'feed', hit + H.chain[0], hit + H.chain[1]);
        this._put(t, 'slide', hit + H.chain[1], in1, low);
        free = false;
        left = true;
      }
      if (!b.feint && (D.draw || D.bare)) {
        const early = i === 0 ? H.leaves[a.name] : undefined, at = early === undefined ? b.impact : b.at(early);
        if (!free) this._put(t, 'pull', at - H.pull, at, low);
        this._put(t, 'free', at - 1e-4, at + 1);
        this.soon = at < b.impact - H.soon[0];
        free = true;
        hit = b.impact;
      }
    }
    const R = a.recoveryStart, L = Math.max(0.05, a.end - R);
    if (free) {
      this._put(t, 'feed', R + H.feed[0] * L, R + H.feed[1] * L);
      this._put(t, 'slide', R + H.slide[0] * L, R + TUNING.draw.home * L);
      this._put(t, 'give', R + H.give[0] * L, a.end + H.give[1]);
    } else if (left) this._put(t, 'give', R, R + Math.min(0.3, 0.7 * L));
    return N;
  }

  /** In his answer to a draw that was turned aside, `t` s into its `L`. */
  _late(t, L) {
    const [a, b, c] = HANDS.aside, N = this.now;
    N.k = 'free';
    N.p = 1;
    N.low = false;
    this._put(t, 'feed', a * L, b * L);
    this._put(t, 'slide', b * L, c * L);
  }

  // ---------------------------------------------------------------- the pose
  _read(r) {
    this.Bq.copy(r.body.quaternion);
    this.Bi.copy(this.Bq).invert();
    this.Bp.copy(r.body.position);
    this.Pp.copy(r.pelvis.position).applyQuaternion(this.Bq).add(this.Bp);
    this.Pq.copy(this.Bq).multiply(r.pelvis.quaternion);
    _q.copy(this.Pq);
    _c.copy(r.spine.position).applyQuaternion(_q).add(this.Pp);
    _q.multiply(r.spine.quaternion);
    _c.add(_a.copy(r.chest.position).applyQuaternion(_q));
    this.Cq.copy(_q).multiply(r.chest.quaternion);
    for (let i = 0; i < 2; i++) {
      const L = this.legs[i], g = i ? r.legs.L : r.legs.R;
      _q1.copy(this.Pq);
      L[0].copy(g.thigh.position).applyQuaternion(_q1).add(this.Pp);
      L[1].copy(g.shin.position).applyQuaternion(_q1.multiply(g.thigh.quaternion)).add(L[0]);
      L[2].copy(g.foot.position).applyQuaternion(_q1.multiply(g.shin.quaternion)).add(L[1]);
    }
    this.across.subVectors(this.legs[1][0], this.legs[0][0]).setY(0).normalize();
    this.ahead.crossVectors(this.across, UP);
    for (let i = 0; i < 2; i++) {
      const m = this.arms[i], a = i ? r.arms.L : r.arms.R;
      m.at.copy(a.upper.position);
      m.S.copy(m.at).applyQuaternion(this.Cq).add(_c);
      m.Qu.copy(this.Cq).multiply(a.upper.quaternion);
      m.E.copy(a.fore.position).applyQuaternion(m.Qu).add(m.S);
      m.Qf.copy(m.Qu).multiply(a.fore.quaternion);
      m.W.set(0, -DIM.foreArm, 0).applyQuaternion(m.Qf).add(m.E);
    }
  }

  /** A frame of AT, in his own space now. */
  _at(F, out) {
    out.p.copy(this.Pp).add(F.at);
    lay(out.q, F.z);
    return out;
  }

  /** The scabbard in his sash, its tip clear of the floor. */
  _sashed(out) {
    out.p.copy(AT.sash.at).applyQuaternion(this.Pq).add(this.Pp);
    _a.copy(AT.sash.z).applyQuaternion(this.Pq);
    _a.y = Math.max(_a.y, (0.05 - out.p.y) / 0.97);
    lay(out.q, _a.normalize());
    return out;
  }

  _mix(out, a, b, k) {
    out.p.lerpVectors(a.p, b.p, k);
    _q1.copy(b.q);
    like(_q1, a.q);
    out.q.slerpQuaternions(a.q, _q1, k);
    return out;
  }

  /** Between his two hands: from `a` to `b`, lifted and carried ahead of him, the tip passing under them out at his left (the
   *  less of that, the nearer they are). */
  _over(out, a, b, k) {
    _a.set(0, 0, 1).applyQuaternion(a.q);
    const m = 4 * k * (1 - k) * smoothstep(0.15, 1.1, _a.angleTo(_b.set(0, 0, 1).applyQuaternion(b.q)));
    this._mix(out, a, b, k);
    out.p.addScaledVector(BOW, m);
    _a.set(0, 0, 1).applyQuaternion(out.q);
    _b.copy(_a).lerp(LEAN, 0.55 * m).normalize();
    out.q.premultiply(_q.setFromUnitVectors(_a, _b));
  }

  /** Down, with both hands on the blade he leans on: s until he is up (0: he is not). */
  _down() {
    const d = this.d, b = d.brain;
    if (d.sheath !== 'drawn') return 0;
    if (d.mode === 'broken') return b.T.posture.breakTime - b.modeT;
    return d.mode === 'react' && b.react?.kind === 'executed' ? b.react.clip.dur - b.react.t : 0;
  }

  /** Outside of a move: what is still to be done with it, `by` s long. */
  _go(to, by, dt) {
    const N = this.now;
    N.p = to === this.k ? Math.min(1, this.p + dt / by) : 0;
    N.k = to;
  }

  /** The late pass: after his layers, before his drawn points. */
  pose(dt) {
    const d = this.d, r = d.rig, H = HANDS, N = this.now, act = d.mode === 'act' ? d.brain.act : null, t = this.D.shown;
    this._read(r);
    // ---- what his own pose has in his hands
    const sw = this.sword, L = this.left, off = d.sheathParts.off;
    sw.p.copy(r.sword.position).applyQuaternion(this.Bq).add(this.Bp);
    sw.q.copy(this.Bq).multiply(r.sword.quaternion);
    d._poseOff(dt);
    L.q.copy(this.Bq).multiply(off.quaternion);
    L.p.copy(off.position).applyQuaternion(this.Bq).add(this.Bp).addScaledVector(_a.set(0, 0, 1).applyQuaternion(L.q), -ON.guard);
    if (!Number.isFinite(sw.p.x + sw.q.x + L.p.x + L.q.x + this.Pp.x)) return;
    this._along(sw, dt, act);
    // (both hands on the blade he leans on: the scabbard is in his sash until he is all but up)
    const left = this._down(), inSash = left > H.sash[1] ? 1 : 0;
    this.sash = clamp(this.sash + clamp(inSash - this.sash, -dt / H.sash[0], dt / H.sash[0]), 0, 1);

    // ---- the phase: the move's own clock, or what is left to do outside of one
    if (d.mode === 'react' && d.brain.react?.kind === 'caught') this.bared = true; // (what the word means: a tool may start it with no draw before it)
    const late = this.bared && d.mode === 'react' && d.brain.react;
    if (d.mode === 'foot') this.bared = false;
    if (act) this._plan(act, t);
    else if (late) this._late(late.t, late.clip.dur);
    if ((!act && !late) || (act && N.k === 'carry' && this.k !== 'carry')) {
      const k = this.k, s = this.bared && d.mode === 'broken' ? 'drawn' : d.sheath, rest = H.rest * (d.mode === 'dying' ? H.last : 1);
      N.low = false;
      if (s === 'drawn') {
        if (this.bared) this._go('free', 1, dt);
        else if (k === 'carry' || k === 'give' || (k === 'take' && this.p < 1)) this._go('take', H.bare[0], dt);
        else if (k === 'free' || k === 'feed' || (k === 'bare' && this.p >= 1)) this._go('free', 1, dt);
        else this._go('bare', H.bare[1], dt);
      } else if (k === 'free' || k === 'pull' || k === 'bare' || (k === 'feed' && this.p < 1)) this._go('feed', rest * 0.7, dt);
      else if (k === 'feed' || (k === 'slide' && this.p < 1)) this._go('slide', rest * 0.8, dt);
      else if (s === 'settled' && k !== 'carry' && k !== 'give') this._go('left', H.rest, dt);
      else if (k === 'carry' || (k === 'give' && this.p >= 1)) this._go('carry', 1, dt);
      else this._go('give', rest, dt);
    }
    const was = this.k, k = N.k, p = N.p, turned = k !== was, G = this.grip, E = this.held;
    if (turned) this._from(sw);
    // (it goes on as it went for a moment: it stood still for a frame each time it changed hands)
    this.since += dt;
    this.bow.t++;
    this.bow.dt = dt;
    this.on = this.since * (1 - clamp(this.since / H.on[0], 0, 1)) ** 2;
    this.start.p.copy(this.from.p).add(this.Pp).addScaledVector(this.gone[0], this.on);
    this.start.q.copy(this.from.q);
    this.k = k;
    this.p = p;

    // ---- the sword as one thing: where the scabbard's mouth is, how much of the blade is out, where a hand has it
    const S = this.sheath, W = this.want, held = 1 - smoothstep(0.5, 1, this.sash);
    if (this.sash > 0 && (k === 'free' || k === 'feed')) this._mix(L, L, this._sashed(W), ease(this.sash));
    let show = 'settled', out = 0, choke = 0, eR = 1, eL = 1, back = 0, meet = 0, side = null; // (`back`: his elbows, 0 as in the hold, 1 as the blade is fed in)
    if (k === 'carry') this._past(sw.p, sw.q, 0, 0.91, dt), this._off(sw.p, sw.q, 0.91);
    G.R = ON.hilt;
    G.L = ON.guard;
    G.wR = G.wL = 1;
    if (k === 'carry') {
      this._carried(S, sw);
      show = 'carry';
      G.R = ON.carry;
      G.L = ON.under;
      G.wL = 0;
      this._brace(act, t);
      eL = G.wL;
      if (eL > 0) side = BRACE;
    } else if (k === 'take') {
      this._over(S, this.start, this._at(N.low ? AT.low : AT.hold, W), ease(clamp((p - 0.1) / 0.8, 0, 1)));
      // (the sword far from it, out where a thrust ended: his left hand goes to where it is coming to and meets it there; it went for the
      // throat under his other fist, half a yard in three frames)
      if (turned) this.far = E.wL > 0.5 ? 0 : smoothstep(0.4, 0.8, _t.copy(S.p).addScaledVector(_a.set(0, 0, 1).applyQuaternion(S.q), ON.under).distanceTo(this.arms[1].W));
      const far = this.far;
      G.wL = eL = lerp(E.wL, 1, smoothstep(0, lerp(0.36, 0.62, far), p));
      meet = far * (1 - smoothstep(0.45, 0.8, p));
      G.wR = lerp(E.wR, 1, smoothstep(0.1, 0.5, p));
      G.L = lerp(E.wL > 0.5 ? E.L : ON.under, ON.guard, smoothstep(0.55, 0.92, p));
      G.R = lerp(E.R, ON.hilt, smoothstep(lerp(0.48, 0.7, far), lerp(0.92, 0.98, far), p));
      eR = E.wL > 0.5 ? 1 : smoothstep(0, 0.6, p);
    } else if (k === 'left') {
      // (a blow that lands while the sword is at his hip: it stays in the left hand, the right lets go)
      this._mix(S, this.start, L, ease(p));
      G.R = E.R;
      G.wR = eR = E.wR * (1 - smoothstep(0, 0.4, p));
      eL = 1 - p;
    } else if (k === 'give') {
      this._over(S, this.start, this._carried(W, sw), ease(clamp((p - 0.2) / 0.8, 0, 1)));
      G.L = lerp(E.L, ON.under, smoothstep(0, 0.34, p));
      G.R = lerp(E.R, ON.carry, smoothstep(0.08, 0.46, p));
      G.wR = lerp(E.wR, 1, smoothstep(0, 0.4, p));
      G.wL = eL = E.wL * (1 - smoothstep(0.55, 0.95, p));
      eR = 1 - smoothstep(0.5, 1, p);
      if (p >= 1) show = 'carry';
    } else if (k === 'pull') {
      this._at(N.low ? AT.low : AT.hold, S);
      out = lerp(H.thumb[1], H.out, p * p);
      S.p.addScaledVector(_a.set(0, 0, 1).applyQuaternion(S.q), 0.05 * p * p); // (the scabbard drawn back off it)
      show = 'drawn';
    } else if (k === 'bare') {
      // (out the way it goes in, all in one go, the scabbard brought round to where his arm can draw it)
      this._mix(S, this.start, this._at(AT.feed, W), ease(clamp(p / 0.8, 0, 1)));
      out = lerp(this.outFrom, ON.blade, ease(p));
      G.wL = lerp(E.wL, 1, smoothstep(0, 0.3, p));
      G.wR = lerp(E.wR, 1, smoothstep(0, 0.3, p));
      G.R = lerp(E.R, ON.hilt, smoothstep(0, 0.3, p));
      back = smoothstep(0.2, 0.7, p);
      show = 'drawn';
    } else if (k === 'free') {
      S.p.copy(L.p);
      S.q.copy(L.q);
      G.wL = eL = this.sash > 0 ? held : 0;
      if (turned && was === 'bare' && inSash) (this.sash = 1), this._sashed(S), (G.wL = eL = 0);
      show = 'drawn';
    } else if (k === 'feed') {
      const e = ease(p);
      this._mix(S, L, this._at(AT.feed, W), e);
      out = ON.blade;
      choke = H.choke * e;
      eR = eL = e;
      G.wL = held;
      back = 1;
      show = 'drawn';
    } else {
      // slide: slower as the last of it goes in; that last bit goes with the click
      const x = clamp(p / 0.93, 0, 1);
      this._mix(S, this._at(AT.feed, this.start), this._at(this._again(act, t) ? (N.low ? AT.low : AT.hold) : AT.home, W), ease(x));
      out = p < 0.93 ? lerp(ON.blade, 0.02, 0.3 * x + 0.7 * (1 - (1 - x) * (1 - x))) : 0.02 * clamp((1 - p) / 0.07, 0, 1);
      choke = H.choke * (1 - smoothstep(0.3, 0.9, p));
      if (out > 0.001) show = 'drawn';
      back = 1 - smoothstep(0.2, 0.85, p); // (told from one frame to the next, his elbow leapt a foot)
    }
    if (p >= 1 && act && (k === 'take' || k === 'slide')) {
      // the hold: a thumb on the guard as the cut comes
      out = this._thumb(act, t);
      if (out > 0.001) show = 'drawn';
    }
    // (the scabbard comes after his hips when a cut leaves, or a blow takes it out of its way)
    const goesOn = turned && (k === 'free' || (k === 'feed' && was !== 'free'));
    if (this.fresh || k === 'carry') this.lag = 0;
    else if (goesOn) {
      this.offP.subVectors(this.was.p, S.p);
      this.offQ.copy(like(_q1.copy(this.was.q), S.q)).multiply(_qi.copy(S.q).invert());
      this.lag = 1;
    }
    if (this.lag > 0.004) {
      this.lag *= Math.exp(-dt / (this.sash > 0 ? 2 * H.trail : H.trail));
      S.p.addScaledVector(this.offP, this.lag);
      S.q.premultiply(_q1.identity().slerp(this.offQ, this.lag));
      if (k === 'free') (G.wL = this.sash > 0 ? Math.max(G.wL, smoothstep(0.03, 0.4, this.lag)) : 1), (eL = 0);
    }

    if (k !== 'carry') {
      if (turned && (goesOn || k === 'take' || k === 'left' || k === 'give' || k === 'bare')) this.put.set(0, 0, 0); // (it starts from where it was drawn: that is in it)
      this._past(S.p, S.q, 0.06, 0.97, dt);
      this._off(S.p, S.q, 0.97);
    }

    // ---- his hands on it
    const z = _d.set(0, 0, 1).applyQuaternion(S.q), pole = this.poles;
    for (let i = 0; i < 2; i++) pole[i].copy(ELBOW.hold[i]).lerp(ELBOW.feed[i], back).normalize();
    if (k === 'feed') {
      this._swing(sw, S, z, p);
      this._reach(r, 0, _t.copy(sw.p).addScaledVector(_a.set(0, 0, 1).applyQuaternion(sw.q), choke), 1, pole[0], eR);
    } else if (k === 'free') {
      // (out of the scabbard, or his way home cut short: his hand goes to where his pose has it)
      // (or it was stopped by a parry before he was round: held there as long as the freeze lasts, and thrown off, fast at first)
      if (turned) this.easy = was === 'pull' && this.soon && !!act;
      const met = this.met.on, easy = this.easy, by = met ? H.met.off : easy ? H.soon[1] : H.bare[2];
      if (turned) this.join = met ? 1 + dt / by : easy || was === 'bare' || was === 'feed' ? 1 : 0;
      if (this.join > 0) {
        const x = 1 - (this.join = Math.max(0, this.join - dt / by)), e = met ? x * (2 - x) : ease(x);
        if (met) this._stopped(this.path);
        sw.p.lerpVectors(_a.copy(this.path.p).add(this.Pp), sw.p, e).y += (met || easy ? 0 : 0.36) * e * (1 - e); // (its point clears the floor)
        like(sw.q, this.path.q);
        sw.q.slerpQuaternions(this.path.q, _q1.copy(sw.q), e);
        if (met) {
          _a.set(0, 0, 1).applyQuaternion(sw.q);
          sw.q.premultiply(_q.setFromUnitVectors(_a, _b.copy(_a).lerp(UP, 4 * H.met.up * e * (1 - e)).normalize()));
        }
        this._reach(r, 0, sw.p, 1, pole[0], met || easy ? 1 - e : 0);
      } else this.met.on = false;
    } else if (k !== 'carry') {
      sw.p.copy(S.p).addScaledVector(z, ON.hilt - out);
      sw.q.copy(like(_q1.copy(S.q), sw.q));
      if (G.wR > 0 && show !== 'carry') {
        // (from the throat to the hilt the fist goes round the guard)
        const g = clamp((G.R - ON.carry) / (ON.hilt - ON.carry), 0, 1);
        _t.copy(S.p).addScaledVector(z, G.R - out + choke);
        _a.copy(ROUND).addScaledVector(z, -ROUND.dot(z)).normalize();
        this._reach(r, 0, _t.addScaledVector(_a, 0.2 * g * (1 - g)), G.wR, pole[0], eR);
      }
    }
    if (G.wL > 0) {
      _t.copy(S.p).addScaledVector(z, G.L);
      if (meet > 0) _t.lerp(_a.copy(W.p).addScaledVector(_b.set(0, 0, 1).applyQuaternion(W.q), G.L), meet);
      this._reach(r, 1, _t, G.wL, side ?? pole[1], eL);
    }
    // ---- onto the rig (carried, r.sword stays as his fist has it)
    if (show === 'carry' && k !== 'carry') sw.p.copy(S.p).addScaledVector(z, ON.carry), sw.q.copy(like(_q1.copy(S.q), sw.q));
    if (k !== 'free' || this.join > 0) {
      r.sword.position.copy(sw.p).sub(this.Bp).applyQuaternion(this.Bi);
      r.sword.quaternion.copy(this.Bi).multiply(sw.q);
    }
    off.position.copy(S.p).sub(this.Bp).applyQuaternion(this.Bi);
    off.quaternion.copy(this.Bi).multiply(S.q);
    d._looks = show;
    this.was.p.copy(S.p);
    this.was.q.copy(S.q);
    this.steel.p.copy(sw.p);
    this.steel.q.copy(sw.q);
    this.out = out;
    this._speed(dt, k !== was && (k === 'free' || was === 'pull'));
    this.fresh = false;
    r.chest.updateMatrixWorld(true);
    r.sword.updateMatrixWorld(true);
    off.updateMatrixWorld(true);
  }

  /** How fast the scabbard and the blade go, from his pelvis (`cut`: a cut's one frame is no way to go on). */
  _speed(dt, cut) {
    if (!(dt > 0)) return;
    for (let i = 0; i < 3; i++) {
      const g = this.go[i], s = this.seen[i];
      if (i < 2) _a.subVectors(i ? this.steel.p : this.was.p, this.Pp);
      else _a.set(0, 0, 1).applyQuaternion(this.steel.q);
      if (this.fresh || cut) g.set(0, 0, 0);
      else g.subVectors(_a, s).multiplyScalar(1 / dt).clampLength(0, HANDS.on[1]);
      s.copy(_a);
    }
  }

  /** A phase begins: the sword and his hands as they were drawn last. */
  _from(sw) {
    const F = this.from, P = this.path;
    if (this.fresh) this._carried(F, sw);
    else {
      F.p.copy(this.was.p);
      F.q.copy(this.was.q);
    }
    F.p.sub(this.Pp);
    Object.assign(this.held, this.grip);
    if (this.fresh) {
      this.steel.p.copy(sw.p);
      this.steel.q.copy(sw.q);
    }
    P.p.copy(this.steel.p).sub(this.Pp);
    P.q.copy(this.steel.q);
    this.outFrom = this.out;
    P.d.set(0, 0, 1).applyQuaternion(this.steel.q);
    P.e = 0;
    this.since = 0;
    for (let i = 0; i < 3; i++) this.gone[i].copy(this.go[i]);
  }

  /** The bare blade on its way to the scabbard's mouth (`p` 0..1): swept round in front of him, its point up, never behind him or
   *  through the floor; his hand goes out ahead of him and to the right, so that the point comes to the mouth. */
  _swing(sw, S, z, p) {
    const P = this.path, H = HANDS, e = ease(clamp((p - 0.04) / 0.96, 0, 1)), h = ease(clamp(p / 0.9, 0, 1)), m = Math.sin(Math.PI * e);
    _a.copy(P.d).addScaledVector(this.gone[2], this.on).normalize();
    const az = lerp(Math.atan2(_a.x, _a.z), Math.atan2(z.x, z.z), e), el = lerp(Math.asin(clamp(_a.y, -1, 1)), Math.asin(clamp(z.y, -1, 1)), e) + H.rise * m;
    _b.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    // (turned over no more than its line asks, and the rest of the way flat side up)
    _a.set(0, 0, 1).applyQuaternion(this.steel.q);
    sw.q.copy(this.steel.q).premultiply(_q.setFromUnitVectors(_a, _b));
    if (e > 0.5) {
      like(_q1.copy(lay(_qi, _b)), sw.q);
      sw.q.slerp(_q1, clamp((e - P.e) / Math.max(1e-3, 1 - P.e), 0, 1));
    }
    P.e = Math.max(e, 0.5);
    _t.copy(S.p).addScaledVector(z, ON.hilt - ON.blade);
    sw.p.copy(P.p).add(this.Pp).addScaledVector(this.gone[1], this.on).lerp(_t, h);
    sw.p.z += H.bulge * Math.sin(Math.PI * h);
  }

  /** Is another draw coming in this move (the blade goes home into the next settle)? */
  _again(act, t) {
    if (act) for (const b of act.beats) if (b.def.draw && !b.feint && t < b.impact) return true;
    return false;
  }

  /** How much of the blade his thumb has out (m) before the cut that comes. */
  _thumb(act, t) {
    const H = HANDS;
    for (const b of act.beats) {
      if (!(t < b.impact)) continue;
      if (b.def.draw || b.def.bare) return b.feint ? 0 : H.thumb[1] * smoothstep(b.impact - H.thumb[0], b.impact - 0.4 * H.thumb[0], t);
      if (b.def.settle && b.def.zone) return H.width * smoothstep(0.4, 0.8, (t - b.start) / b.W);
      return 0;
    }
    return 0;
  }

  /** Both hands on the sheathed sword: how surely the left one has it, and where. */
  _brace(act, t) {
    const B = act && HANDS.brace[act.name], b = B && act.beats[B.beat];
    if (!b || b.feint || t < b.start || t >= b.impact) return;
    const u = (t - b.start) / b.W, x = smoothstep(b.impact - B.off[0], b.impact - B.off[1], t);
    this.grip.wL = smoothstep(B.on[0], B.on[1], u) * (1 - smoothstep(0.35, 1, x));
    this.grip.L = lerp(B.at[0], B.at[1], x);
  }

  /** The sheathed sword in his right hand at a run: his forearm rocked it by fifty degrees a stride and turned it end over end
   *  through his leg as he set off and as he stopped. It goes round his right side to a way of its own there, and stays in it. */
  _along(sw, dt, act) {
    const H = HANDS.run, A = this.D.B, fast = smoothstep(2.4, 4.2, A.speedS ?? 0) * (A.moveW ?? 0);
    const to = !act && this.k === 'carry' && (fast > 0.12 || (this.run > 0.5 && fast > 0.03)) ? 1 : 0;
    _a.set(0, 0, 1).applyQuaternion(sw.q);
    if (fast < 0.02 || this.fresh) this.base.copy(_a); // (as his arm has it, up to the run)
    this.run = clamp(this.run + clamp(to - this.run, -dt / H.secs, dt / H.secs), 0, 1);
    this.fell = clamp(this.fell + (this.d.mode === 'dying' ? dt : -dt) / 0.1, 0, 1);
    const yaw = this.d.yaw, turn = Number.isFinite(this.yaw) ? Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) : 0;
    this.yaw = yaw;
    this.runV.x = clamp((this.runV.x - turn) * Math.exp(-dt / H.trail), -0.5, 0.5); // (its point comes after him round a turn)
    // (his arm swept it out to the side through the knee he draws up under him)
    const O = HANDS.hop, on = !act && this.k === 'carry' && O[this.d.brain?.react?.kind] === true;
    if (this.fresh || !(this.hop > 0)) this.way.copy(_a);
    this.hop = this.fresh ? 0 : clamp(this.hop + (on ? dt / O.secs[0] : -dt / O.secs[1]), 0, 1);
    if (this.hop > 0 && !(this.run > 0)) {
      _b.copy(_a).lerp(this.way, (1 - O.rock) * ease(this.hop)).normalize();
      sw.q.copy(like(lay(_q1, _b), sw.q));
    }
    if (!(this.run > 0)) return;
    const k = ease(this.run), az = lerp(H.from[0], H.to[0], k), el = lerp(H.from[1], H.to[1], k) + H.out * Math.sin(Math.PI * k);
    _b.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    // (what his arm does at the run, a little of it; near the stand, the way it had there)
    _c.copy(_a).sub(_b);
    _b.addScaledVector(_c, H.rock * k).addScaledVector(_c.subVectors(this.base, _b), 1 - smoothstep(0, 0.3, k)).normalize();
    _b.applyAxisAngle(UP, this.runV.x * k);
    sw.q.copy(like(lay(_q1, _b), sw.q));
  }

  /** The scabbard out of his legs (they went through it at every step, and as it changed hands): turned about the hand that has it,
   *  `p`, ahead of his right thigh (at a run and as he goes down, out past it) and out past his left one. `q`: the way it lies, from `a` to `b` along it.
   *  No faster than a wrist gives: a leg that came into it from the side threw its point a foot in one frame. */
  _past(p, q, a, b, dt) {
    const z = _z.set(0, 0, 1).applyQuaternion(q), o = this.put;
    _p0.copy(z);
    for (let i = 0; i < 2; i++) {
      const G = this.legs[i];
      for (let j = 0; j < 2; j++) {
        // the nearest of the two lines
        _u.subVectors(G[j + 1], G[j]);
        _v.subVectors(p, G[j]);
        const e = _u.dot(_u), f = _u.dot(_v), c = z.dot(_v), k = z.dot(_u), D = e - k * k;
        let x = D > 1e-6 ? clamp((k * f - c * e) / D, a, b) : a;
        const t = clamp((k * x + f) / Math.max(1e-6, e), j ? 0.1 : 0.2, 1);
        x = clamp(k * t - c, a, b);
        _w.copy(_v).addScaledVector(z, x).addScaledVector(_u, -t);
        const R = LEGS[j], d2 = _w.lengthSq();
        if (d2 >= R * R || x < 0.12) continue;
        if (i) _n.copy(this.across).addScaledVector(this.ahead, 0.55);
        else _n.copy(this.ahead).lerp(_a.copy(this.across).negate(), Math.max(this.run, this.fell));
        _n.addScaledVector(z, -_n.dot(z)).normalize();
        // (one that comes from behind it is let in a little first)
        const n = _w.dot(_n), by = (Math.sqrt(n * n + R * R - d2) - n) * smoothstep(-0.95 * R, -0.3 * R, n) * smoothstep(0.12, 0.3, x);
        z.addScaledVector(_n, by / x).normalize();
      }
    }
    _w.subVectors(z, _p0).applyQuaternion(_qi.copy(this.Pq).invert()).sub(o);
    o.add(this.fresh ? _w : _w.clampLength(0, HANDS.past * dt));
    if (o.lengthSq() > 1e-9) q.premultiply(_q.setFromUnitVectors(_p0, z.copy(o).applyQuaternion(this.Pq).add(_p0).normalize()));
  }

  /** Its point, `b` along it, off the floor (handed over on his knee it went a hand's breadth into it): up about that hand. */
  _off(p, q, b) {
    const z = _z.set(0, 0, 1).applyQuaternion(q), y = Math.min(1, (0.03 - p.y) / b);
    if (z.y >= y) return;
    const c = Math.sqrt(1 - y * y) / (Math.hypot(z.x, z.z) || 1);
    _p0.copy(z);
    q.premultiply(_q.setFromUnitVectors(_p0, z.set(z.x * c, y, z.z * c).normalize()));
  }

  /** The sheathed sword in his right fist: its mouth. */
  _carried(out, sw) {
    out.q.copy(sw.q);
    out.p.copy(sw.p).addScaledVector(_a.set(0, 0, 1).applyQuaternion(sw.q), -ON.carry);
    return out;
  }

  /** How deep in his ribs an elbow at `along` the line from shoulder to hand (`_h`) and `off` it (`n`) is, or the middle of the
   *  forearm it leaves: under 1 is in them. */
  _depth(m, n, along, off, dd) {
    let least = 9;
    for (let j = 0; j < 2; j++) {
      _a.copy(_h).multiplyScalar(j ? (along + dd) / 2 : along).addScaledVector(n, j ? off / 2 : off).applyQuaternion(_qi.copy(this.Cq).invert()).add(m.at);
      const y = smoothstep(-0.5, -0.38, _a.y) * (1 - smoothstep(0.15, 0.24, _a.y));
      if (y > 0) least = Math.min(least, Math.hypot(_a.x / RIBS[0], _a.z / RIBS[1]) + 1 - y);
    }
    return least;
  }

  /** … and out of them: turned round that line, the way that leads out at his side, no further than it takes. */
  _clear(m, i, along, off, dd) {
    if (this._depth(m, _n, along, off, dd) >= 1) return;
    // (at his side, or ahead of him when the hand is across his body)
    _c.copy(_h).applyQuaternion(_qi.copy(this.Cq).invert());
    _c.set(i ? 1 : -1, -0.25, lerp(-0.2, 1.1, smoothstep(0.05, 0.5, i ? -_c.x : _c.x))).applyQuaternion(this.Cq);
    _c.addScaledVector(_h, -_c.dot(_h)).normalize();
    const by = Math.atan2(_b.crossVectors(_n, _c).dot(_h), _n.dot(_c));
    let lo = 0, hi = 1;
    for (let k = 0; k < 6; k++) {
      const x = (lo + hi) / 2;
      _c.copy(_n).applyQuaternion(_q.setFromAxisAngle(_h, by * x));
      if (this._depth(m, _c, along, off, dd) >= 1) hi = x;
      else lo = x;
    }
    _n.applyQuaternion(_q.setFromAxisAngle(_h, by * hi));
  }

  /** … no faster than an elbow goes round that line: out of his ribs ahead of him in one frame and behind him in the next, it was
   *  on his other side as he drew the blade to lean on it. */
  _round() {
    const B = this.bow;
    if (B.n === B.t - 1 && !this.fresh) {
      _c.copy(B.v).applyQuaternion(this.Cq);
      _c.addScaledVector(_h, -_c.dot(_h));
      if (_c.lengthSq() > 0.04) {
        _c.normalize();
        const by = Math.atan2(_b.crossVectors(_c, _n).dot(_h), _c.dot(_n)), most = HANDS.round * B.dt;
        if (Math.abs(by) > most) _n.copy(_c).applyQuaternion(_q.setFromAxisAngle(_h, Math.sign(by) * most));
      }
    }
    B.v.copy(_n).applyQuaternion(_qi.copy(this.Cq).invert());
    B.n = B.t;
  }

  /** Arm `i` (0 right, 1 left) to `T` by `w`; `pole`: the way its elbow stands, by `e`. */
  _reach(r, i, T, w, pole, e) {
    const m = this.arms[i], a = i ? r.arms.L : r.arms.R, la = a.fore.position.length(), lb = DIM.foreArm;
    _h.copy(m.W).lerp(T, w).sub(m.S);
    const D = _h.length(), dd = clamp(D, Math.abs(la - lb) + 0.05, (la + lb) * 0.992);
    if (!(D > 1e-3)) return;
    _h.multiplyScalar(1 / D);
    _n.subVectors(m.E, m.S);
    _n.addScaledVector(_h, -_n.dot(_h));
    _b.copy(pole).addScaledVector(_h, -pole.dot(_h));
    if (_b.lengthSq() < 1e-4) _b.copy(_n);
    if (_n.lengthSq() < 1e-6) _n.copy(_b);
    _n.normalize();
    _b.normalize();
    // (round the line from shoulder to hand, the short way)
    if (e > 0) {
      const by = Math.atan2(_c.crossVectors(_n, _b).dot(_h), _n.dot(_b));
      _n.applyQuaternion(_q.setFromAxisAngle(_h, by * e));
    }
    const c = clamp((la * la + dd * dd - lb * lb) / (2 * la * dd), -1, 1), s = Math.sqrt(1 - c * c);
    this._clear(m, i, la * c, la * s, dd);
    if (i) this._round();
    _e.copy(_h).multiplyScalar(la * c).addScaledVector(_n, la * s); // shoulder to elbow
    _c.copy(_h).multiplyScalar(dd).sub(_e).normalize(); // elbow to hand
    _e.normalize();
    _a.set(0, -1, 0).applyQuaternion(m.Qu);
    _b.set(0, -1, 0).applyQuaternion(m.Qf);
    _n0.crossVectors(_a, _b);
    _n1.crossVectors(_e, _c);
    const flat = _n0.lengthSq() < 1e-5 || _n1.lengthSq() < 1e-5;
    _n0.normalize();
    _n1.normalize();
    turnTo(_q, _b, _c, flat ? null : _n0, _n1);
    m.Qf.premultiply(_q);
    turnTo(_q, _a, _e, flat ? null : _n0, _n1);
    m.Qu.premultiply(_q);
    a.upper.quaternion.copy(_qi.copy(this.Cq).invert()).multiply(m.Qu);
    a.fore.quaternion.copy(_qi.copy(m.Qu).invert()).multiply(m.Qf);
    m.W.copy(_h).multiplyScalar(dd).add(m.S);
  }
}

const _nt = V(), _qt = Q();
/** The turn that takes a bone from direction `d0` to `d1`, and the plane it lies in from normal `n0` (null: as it comes) to `n1` (joints.js). */
function turnTo(q, d0, d1, n0, n1) {
  q.setFromUnitVectors(d0, d1);
  if (!n0) return q;
  _nt.copy(n0).applyQuaternion(q);
  const by = Math.atan2(_nt.x * (n1.y * d1.z - n1.z * d1.y) + _nt.y * (n1.z * d1.x - n1.x * d1.z) + _nt.z * (n1.x * d1.y - n1.y * d1.x), _nt.dot(n1));
  return q.premultiply(_qt.setFromAxisAngle(d1, by));
}
