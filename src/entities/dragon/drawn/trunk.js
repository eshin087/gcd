import * as THREE from 'three';
import { ANATOMY as A } from '../tuning.js';
import { Back } from './back.js';
import { Soft, SoftTurn, frame } from './pose.js';
import { hang } from './skin.js';

// HIS TRUNK (`?anatomy=wyrm`): a pelvis and a rib cage with a back between them. The hidden drake's trunk is one block that is
// pitched and dropped whole (its hips and its chest turn alike to within two degrees), and it drops the chest to a third of a
// foreleg's length in a claw blow. The drawn one is told by the drake where the hips and the shoulders should be and gets there
// the way a heavy thing does, the hips first; the back bends between the two; and it never sinks so far that the legs under it
// fold flat. When he lies (asleep, falling dead) the floor holds him: belly and flank on it, not in it, and down he stays down.
// Everything in his root's frame, m.

const DEG = Math.PI / 180;
export const TRUNK = {
  hip: [0, 0.36, 0.25], // the drawn hip joints off the drake's (its hips' frame)
  sho: [0, 0.66, 0.45], // ... and the shoulder joints (its chest's)
  long: 6.25, // hip joints to shoulder joints (sculpted 5.37; the drake's is 6.2, and how big he is on the screen is the owner's pick)
  slope: [7.4, 9.9], // degrees the line from the one to the other rises, standing: the drake's, the drawn one's
  rest: [-1.5, 3], // degrees nose-up: the pelvis and the chest on that line, standing
  low: [3.2, 0.7], // the hips never sink under the first (eased over the second above it)
  dip: [5.45, 0.5], // the shoulders under the first sink by the second of what the drake's do
  high: [6, 0.42], // with the forepaws on the ground the shoulders rise to the first, and at most the second over it
  rear: [0.7, 0.4, 27], // on his hind legs the hips are this much higher and further ahead, the line to the shoulders at least so steep (degrees)
  w: { hip: 15, up: 11, down: 19, turn: 14, air: 26 }, // rad/s
  floor: 0.04, // m: how far over it the skin of one that lies stays
};
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** `y`, but never under `lo`: it eases there over `k`. */
const above = (y, lo, k) => (y > lo + k ? y : lo + k * Math.exp((y - lo - k) / k));
/** `y`, but never more than `k` over `hi`. */
const under = (y, hi, k) => (y < hi ? y : hi + k * (1 - Math.exp((hi - y) / k)));

export class Trunk {
  /** `skin`: the drawn body's (skin.js), `K` metres in a GLB unit. */
  constructor(part, skin, K) {
    this.pelvis = part('Root');
    this.loin = part('Spine_0');
    this.ribs = part('Spine_1');
    this.chest = part('Spine_2');
    this.loin.up = this.pelvis;
    this.ribs.up = this.loin;
    this.chest.up = this.ribs;
    const mid = (a, b) => part(a).b.clone().add(part(b).b).multiplyScalar(0.5);
    this.hipB = mid('1_Left_Limb_1', '1_Right_Limb_1');
    this.shoB = mid('0_Left_Limb_1', '0_Right_Limb_1');
    this.d0 = V().subVectors(this.ribs.b, this.loin.b).normalize();
    this.d1 = V().subVectors(this.chest.b, this.ribs.b).normalize();
    this.mid = (this.ribs.b.z - this.loin.b.z) / (this.chest.b.z - this.loin.b.z);
    this.hip = new Soft();
    this.sho = new Soft();
    this.up = new Soft();
    this.pt = new SoftTurn();
    this.ct = new SoftTurn();
    this.H = V(); // the hip joints' middle and the shoulders', as drawn
    this.S = V();
    this.line = Q(); // the turn of the line between them (level, standing: none)
    this.back = new Back(); // what it does between the two
    // what of it can touch the floor, rump to chest: the bone each goes with, the place it swells about
    this.skin = [[['Spine_0'], this.loin], [['wyrmRibs_0'], this.ribs, part('wyrmRibs_0').b], [['wyrmRibs_1', 'bone_4'], this.chest, part('wyrmRibs_1').b]].map(([n, p, at]) => ({ p, at, v: hang(skin, n, K, [-45, 45, 15], [-90, 90, 15]) }));
    this.limp = 0;
    this.lowH = this.lowS = Infinity; // (dead) as low as hips and shoulders have been
    this._h = V();
    this._s = V();
    this._hq = Q();
    this._cq = Q();
    this._t = Q();
    this._q = Q();
    this._u = V();
    this._v = V();
    this._w = V();
    this._x = V().set(1, 0, 0);
    this._y = V().set(0, 1, 0);
    this._z = V().set(0, 0, 1);
  }

  reset() {
    this.back.reset();
    this.hip.live = this.sho.live = this.up.live = this.pt.live = this.ct.live = false;
    this.lowH = this.lowS = Infinity;
  }

  /** The turn of the line hips -> shoulders with `up` over it, `slope` degrees taken off. */
  _along(out, h, s, up, slope) {
    if (!frame(out, this._v.subVectors(s, h), up)) out.identity();
    return out.multiply(this._q.setFromAxisAngle(this._x, slope * DEG));
  }

  /** Where the drake has them now -> where the drawn hips and shoulders go, and how each is turned on the line between them. */
  follow(dt, d, rootInv, rootQ, rears = 0) {
    const m = d.model, s = d.rig.s, W = TRUNK.w, h = this._h, c = this._s, hq = this._hq, cq = this._cq;
    m.hips.getWorldQuaternion(hq).premultiply(rootQ);
    m.chest.getWorldQuaternion(cq).premultiply(rootQ);
    h.set(0, A.hipJoint[1], A.hipJoint[2]).applyMatrix4(m.hips.matrixWorld).applyMatrix4(rootInv);
    c.set(0, A.shoulder[1], A.shoulder[2]).applyMatrix4(m.chest.matrixWorld).applyMatrix4(rootInv);
    const u = this._u.set(0, 1, 0).applyQuaternion(hq).add(this._w.set(0, 1, 0).applyQuaternion(cq)).normalize();
    this._along(this._t, h, c, u, TRUNK.slope[0]);
    const air = Math.min(1, s.airborne * 1.5), limp = Math.max(s.sleep, s.dead), up = Math.max(smooth((s.rear - 0.3) / 0.5), air);
    this.free = up;
    this.limp = limp;
    h.add(this._w.set(TRUNK.hip[0], TRUNK.hip[1], TRUNK.hip[2]).applyQuaternion(hq));
    c.add(this._w.set(TRUNK.sho[0], TRUNK.sho[1], TRUNK.sho[2]).applyQuaternion(cq));
    if (limp < 1) {
      h.y += (above(h.y, ...TRUNK.low) - h.y) * (1 - limp);
      const fall = TRUNK.dip[0] - c.y, k = TRUNK.dip[1];
      if (fall > 0) c.y += (fall - (k * fall + ((1 - k) / 2) * (1 - Math.exp(-2 * fall)))) * (1 - limp);
      c.y += (under(c.y, ...TRUNK.high) - c.y) * (1 - up) * (1 - limp);
    }
    if (rears > 0) {
      const [y, z, steep] = TRUNK.rear;
      h.y += y * rears;
      h.z += z * rears;
      c.y += Math.max(0, h.y + TRUNK.long * Math.sin(steep * DEG) - c.y) * rears;
    }
    // (the drake's chest comes up again over its forelegs once it has hit the floor: the drawn one stays down)
    if (s.dead > 0.05) {
      h.y = this.lowH = Math.min(this.lowH, h.y);
      c.y = this.lowS = Math.min(this.lowS, c.y);
    } else this.lowH = this.lowS = Infinity;
    const lead = 0.25 + 0.75 * Math.max(air, limp), w = (g) => g + (W.air - g) * Math.max(air, limp);
    this.hip.step(h, w(W.hip), lead, dt);
    this.sho.step(c, w(c.y > this.sho.x.y ? W.up : W.down), lead, dt);
    this.up.step(u, w(W.turn), lead, dt);
    const inv = this._t.invert();
    this.pt.step(hq.premultiply(inv), w(W.turn + 2), lead, dt);
    this.ct.step(cq.premultiply(inv), w(W.turn - 2), lead, dt);
    const k = this.back, x = this._w.set(1, 0, 0).applyQuaternion(this.line);
    this.H.copy(this.hip.x).addScaledVector(x, k.shiftH);
    this.S.copy(this.sho.x).addScaledVector(x, k.shiftS);
    this.H.y += k.riseH;
    this.S.y += k.riseS;
    this.S.addScaledVector(this._w.set(0, 0, 1).applyQuaternion(this.line), -k.draw);
  }

  /** The bones from the drawn hips and shoulders (H, S: moved since `follow` by what the legs can reach); one that lies is on the floor. */
  lay() {
    this._lay();
    const k = Math.min(1, this.limp * 10), X = this.skin;
    for (let n = 0; k > 0 && n < 4; n++) {
      const a = Math.max(0, TRUNK.floor - this._low(X[0])), b = Math.max(0, TRUNK.floor - this._low(X[1])), c = Math.max(0, TRUNK.floor - this._low(X[2]));
      if (a + b + c < 0.01) return;
      this.H.y += k * Math.max(a, b * 0.6);
      this.S.y += k * Math.max(c, b * 0.6);
      this._lay();
    }
  }

  /** How high the lowest of a part's skin is (full of air, the ribs are bigger). */
  _low({ p, at, v }) {
    const d = this._w.set(0, 1, 0).applyQuaternion(this._t.copy(p.Q).invert()), up = p.P.y - p.b.dot(d), { x: a, y: b, z: c } = this.back.ribs;
    let low = Infinity;
    for (const x of v) low = Math.min(low, at ? (at.x + (x.x - at.x) * a) * d.x + (at.y + (x.y - at.y) * b) * d.y + (at.z + (x.z - at.z) * c) * d.z : x.dot(d));
    return up + low;
  }

  _lay() {
    const { H, S, pelvis: R, loin: L, ribs: M, chest: C, _v: v, _w: w, _q: q } = this, k = this.back, a = k.arch;
    // (the back keeps its length: the shoulders come nearer or go out along their line)
    v.subVectors(S, H);
    const l = v.length(), most = TRUNK.long * 1.04, least = TRUNK.long * 0.9;
    if (l > 1e-3 && (l > most || l < least)) S.copy(H).addScaledVector(v, (l > most ? most : least) / l);
    this._along(this.line, H, S, this.up.x, TRUNK.slope[1]);
    R.Q.copy(this.line).multiply(q.setFromAxisAngle(this._y, k.yawH)).multiply(q.setFromAxisAngle(this._z, k.rollH));
    R.Q.multiply(this.pt.q).multiply(q.setFromAxisAngle(this._x, -TRUNK.rest[0] * DEG - a * 0.55));
    C.Q.copy(this.line).multiply(q.setFromAxisAngle(this._y, k.yawC)).multiply(q.setFromAxisAngle(this._z, k.rollC));
    C.Q.multiply(this.ct.q).multiply(q.setFromAxisAngle(this._x, -TRUNK.rest[1] * DEG + a * 0.45));
    R.P.copy(H).sub(w.subVectors(this.hipB, R.b).applyQuaternion(R.Q));
    C.P.copy(S).sub(w.subVectors(this.shoB, C.b).applyQuaternion(C.Q));
    R.carry(L.b, L.P);
    L.Q.slerpQuaternions(R.Q, C.Q, 0.12);
    // the ribs' joint on the curve that leaves the loin and comes into the chest the way the back does as sculpted
    const u = this.mid, n = L.P.distanceTo(C.P), u2 = u * u, u3 = u2 * u;
    M.P.copy(L.P).multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(C.P, 3 * u2 - 2 * u3);
    M.P.addScaledVector(v.copy(this.d0).applyQuaternion(R.Q), n * (u3 - 2 * u2 + u));
    M.P.addScaledVector(w.copy(this.d1).applyQuaternion(C.Q), n * (u3 - u2));
    M.Q.slerpQuaternions(R.Q, C.Q, 0.56);
  }
}
