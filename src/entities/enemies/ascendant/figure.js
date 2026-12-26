import { P, N } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { TUNING } from './tuning.js';

// HIS MEASURES, for whoever writes the poses he is drawn in (drawnKeys.js; built once as a move starts, never per frame): where a
// pose puts his joints, and back, what a pose has to say for a hand or a foot to be at a place. The animator takes a hand as an
// offset from its shoulder in his body's axes and an elbow as a direction in them (anim.js _arm), so a fist sent down a line while
// the hips turn under it was a sum of four curves; here the line is given and the offset follows.
//
// Model space: metres of the unscaled rig, the floor at y 0, +x his left, +z ahead of him. A side is -1 his right, 1 his left.

const L = TUNING.limbs, ARM = DIM.upperArm + DIM.foreArm, LEG = DIM.thigh + DIM.shin;
/** The collarbones' give (duelist/joints.js JOINTS.collar), for the bend an elbow will have once it has had its way. */
const COLLAR = { up: 0.06, on: 0.05, back: 0.032, across: 0.028 };

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Ry(y) Rx(x) Rz(z), row by row (the rig's own order). */
function euler(y, x, z) {
  const a = Math.cos(y), b = Math.sin(y), c = Math.cos(x), d = Math.sin(x), e = Math.cos(z), f = Math.sin(z);
  return [a * e + b * d * f, b * d * e - a * f, b * c, c * f, c * e, -d, a * d * f - b * e, b * f + a * d * e, a * c];
}
const mul = (A, B) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return o; };
const turn = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
const undo = (A, v) => [A[0] * v[0] + A[3] * v[1] + A[6] * v[2], A[1] * v[0] + A[4] * v[1] + A[7] * v[2], A[2] * v[0] + A[5] * v[1] + A[8] * v[2]];

/** A length asked of a limb, softened near its end as the animator does it, and the length to ask for to get one. */
const soft = (d, d0, span) => (d > d0 ? d0 + span * (1 - Math.exp(-(d - d0) / span)) : d);
const hard = (d, d0, span) => (d > d0 ? d0 - span * Math.log(Math.max(0.02, 1 - (d - d0) / span)) : d);
const A0 = L.armSoft[0] * ARM, AS = (L.armSoft[1] - L.armSoft[0]) * ARM, G0 = L.legSoft[0] * LEG, GS = (L.legSoft[1] - L.legSoft[0]) * LEG;

const FIELD = { bX: P.bodyX, bY: P.bodyY, bZ: P.bodyZ, pitch: P.pitch, yaw: P.yaw, roll: P.roll, hip: P.pelvY, hipZ: P.pelvZ, hipX: P.pelvX, spX: P.spX, spY: P.spY, spZ: P.spZ };

export class Figure {
  constructor() {
    this.p = new Float32Array(N);
  }

  /** His body as pose `k` has it (its hands and feet where they were). */
  of(k) {
    for (const f in FIELD) this.p[FIELD[f]] = k[f] ?? 0;
    return this.set();
  }

  /** ... and its hands. */
  with(k) {
    if (k.rH) this.p.set(k.rH, P.rH);
    if (k.lH) this.p.set(k.lH, P.lH);
    return this.of(k);
  }

  /** The pose a clip has at `t` (as the animator reads it: the hips ahead of the clock, a free hand behind it). */
  read(clip, t) {
    clip.kit.evalClip(this.p, clip, t, null);
    return this.set();
  }

  /** The joints of the pose in `p`. */
  set() {
    const p = this.p, O = [p[P.bodyX], DIM.pivot + p[P.bodyY], p[P.bodyZ]];
    this.Rb = euler(p[P.yaw], p[P.pitch], p[P.roll]);
    this.pelvis = add(O, turn(this.Rb, DIM.pelvis));
    this.Rp = mul(this.Rb, euler(p[P.pelvY], p[P.pelvX], p[P.pelvZ]));
    const spine = add(this.pelvis, turn(this.Rp, DIM.spine));
    this.Rc = mul(this.Rp, euler(p[P.spY], p[P.spX], p[P.spZ]));
    this.chest = add(spine, turn(this.Rc, DIM.chest));
    this.neck = add(this.chest, turn(this.Rc, DIM.neck));
    return this;
  }

  /** A point fixed in his chest (from its joint, at the ribs' middle) or in his hips. */
  onChest(x, y, z) {
    return add(this.chest, turn(this.Rc, [x, y, z]));
  }

  onHips(x, y, z) {
    return add(this.pelvis, turn(this.Rp, [x, y, z]));
  }

  shoulder(s) {
    return add(this.chest, turn(this.Rc, [s * DIM.shoulder[0], DIM.shoulder[1], 0]));
  }

  /** Where a hand's offsets are counted from (the right one's from a little nearer his middle: model.js gripShoulder). */
  _from(s) {
    return s < 0 ? add(this.chest, turn(this.Rc, [-DIM.gripShoulder[0], DIM.gripShoulder[1], 0])) : this.shoulder(s);
  }

  hip(s) {
    return add(this.pelvis, turn(this.Rp, [s * DIM.hip[0], DIM.hip[1], 0]));
  }

  /** Where the elbow of side `s` is: on the side its pose asks for. */
  elbow(s) {
    const i = s < 0 ? P.rP : P.lP, p = this.p, S = this.shoulder(s), v = sub(this.hand(s), S), d = len(v) || 1e-6, n = v.map((x) => x / d);
    const a = DIM.upperArm, on = Math.min(a, (a * a - DIM.foreArm ** 2 + d * d) / (2 * d)), w = turn(this.Rb, [p[i], p[i + 1], p[i + 2]]), k = w[0] * n[0] + w[1] * n[1] + w[2] * n[2];
    const o = add(w, n, -k), l = len(o) || 1e-6;
    return add(add(S, n, on), o, Math.sqrt(Math.max(0, a * a - on * on)) / l);
  }

  /** Where the hand of side `s` is (the fist's middle). */
  hand(s) {
    const i = s < 0 ? P.rH : P.lH, p = this.p, S = this.shoulder(s), v = sub(add(this._from(s), turn(this.Rb, [p[i], p[i + 1], p[i + 2]])), S), d = len(v) || 1e-6;
    return add(S, v, soft(d, A0, AS) / d);
  }

  /** Where the ankle of side `s` is. */
  ankle(s) {
    const i = s < 0 ? P.rF : P.lF, p = this.p, H = this.hip(s), v = sub([p[i], p[i + 1], p[i + 2]], H), d = len(v) || 1e-6;
    return add(H, v, this._leg(d, H[1] + v[1], v[1] / d) / d);
  }

  /** The length a leg asked for `d` has, its foot at height `y` along a line that climbs by `dy` a metre. */
  _leg(d, y) {
    const K = L.kickStretch, w = step(K[3], K[4], y);
    return soft(d > K[0] * LEG ? d + step(K[0] * LEG, K[1] * LEG, d) * w * K[2] * LEG : d, G0, GS);
  }

  /** The offset that puts the hand of side `s` at `W`. */
  offset(s, W) {
    const S = this.shoulder(s), v = sub(W, S), d = len(v) || 1e-6, T = add(S, v, hard(Math.min(d, A0 + AS * 0.98), A0, AS) / d);
    return undo(this.Rb, sub(T, this._from(s)));
  }

  /** The foot's place that puts the ankle of side `s` at `W` (carried on, stretched and softened as the animator will). */
  foot(s, W) {
    const H = this.hip(s), v = sub(W, H), d = len(v) || 1e-6, want = Math.min(d, G0 + GS * 0.98);
    let lo = 0.1, hi = 1.6;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (this._leg(m, H[1] + (v[1] * m) / d) < want) lo = m;
      else hi = m;
    }
    return add(H, v, (lo + hi) / 2 / d);
  }

  /** A direction of model space in his body's axes (an elbow's or a knee's), and in his pelvis's from there: what a pose says. */
  toBody(v) {
    return undo(this.Rb, v);
  }

  /** The turn of a head whose eyes are on `at`: { hdY, hdX, hdZ }, upright, `k` of the way round. */
  eyes(at, k = 1) {
    const v = undo(this.Rc, sub(at, add(this.neck, turn(this.Rc, [0, 0.1, 0])))), y = Math.atan2(v[0], v[2]) * k;
    const x = -Math.atan2(v[1], Math.hypot(v[0], v[2])) * k, up = undo(euler(y, x, 0), undo(this.Rc, [0, 1, 0]));
    return { hdY: Math.max(-1.2, Math.min(1.2, y)), hdX: Math.max(-0.6, Math.min(0.6, x)), hdZ: Math.max(-0.35, Math.min(0.35, Math.atan2(-up[0], up[1]) * k)) };
  }

  /** How far the hand at `W` is from the shoulder of side `s` once his collarbone has given (joints.js). */
  reach(s, W) {
    const S = this.shoulder(s), v = undo(this.Rc, sub(W, S)), d = len(v) || 1e-6, u = v[1] / d, f = v[2] / d, x = (v[0] / d) * s, far = d / ARM;
    const up = COLLAR.up * step(0.05, 0.85, u) * step(0.35, 0.9, far), across = COLLAR.across * step(0.1, 0.7, -x) * step(0.3, 0.9, far);
    const on = COLLAR.on * step(0.35, 0.95, f) * step(0.78, 0.99, far) - COLLAR.back * step(0.25, 0.9, -f) * step(0.3, 0.8, far);
    return len(sub(W, add(S, turn(this.Rc, [-across * s, up, on + 0.5 * across]))));
  }
}

/** The angle at an elbow whose hand is `d` from its shoulder (deg), and the distance for an angle. */
export const elbowAt = (d) => (Math.acos(Math.max(-1, Math.min(1, (DIM.upperArm ** 2 + DIM.foreArm ** 2 - d * d) / (2 * DIM.upperArm * DIM.foreArm)))) * 180) / Math.PI;
export const armFor = (deg) => Math.sqrt(DIM.upperArm ** 2 + DIM.foreArm ** 2 - 2 * DIM.upperArm * DIM.foreArm * Math.cos((deg * Math.PI) / 180));
export { add, sub, len };
