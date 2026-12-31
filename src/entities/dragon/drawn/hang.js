import * as THREE from 'three';
import { SoftTurn } from './pose.js';

// HOW A LEG HANGS (`?anatomy=wyrm`): in the air, and a foreleg as he rears. The hidden drake holds its four paws on fixed places under
// its trunk, left like right, for as long as a flight lasts: a man in half a squat, a dog that shows both palms. Here a leg is a weight on
// the end of a string: it hangs down from its joint, the air of a pass pulls it back along the tail, it stays behind when the trunk is
// thrown up by a stroke of the wings and swings on when that stops; the paw hangs from its end, a little later. No two of the four are as
// long or swing alike.

const DEG = Math.PI / 180;
/** [hind, fore]; pairs in those: [left, right]. */
export const HANG = {
  long: [[0.92, 0.86], [0.75, 0.66]], // of its reach: hanging free
  fast: [[0.96, 0.93], [0.6, 0.55]], // ... with the air of a fast flight on it (the hind legs trail, the forelegs are folded to the ribs)
  air: 6.5, // m/s: at this pace the air pulls as hard as its weight
  hold: 0.5, // how much of the trunk's own way down it keeps to
  back: [0.25, -0.12], // ... and how far back it is held
  out: [0.15, 0.03], // to its side
  arc: [[-20, 74], [-45, 24]], // degrees: as far ahead (-) and back of straight under the trunk as it goes
  side: [[-2, 26], [-8, 30]], // ... and in under him (-) and out to its own side: his joints are no strings (and in there is the tail)
  w: [[8.2, 9.1], [10.4, 9.5]], // rad/s: how fast it swings, by itself
  damp: [0.42, 0.5],
  free: 0.985, // of its reach: it hangs no further out than this ...
  fold: 11, // /s: ... and that soon after it was taken off the floor further out
  late: 0.75, // how much of what throws the trunk it feels
  most: 9, // m/s: no more of it than this in a frame
  paw: [[66, 58], [64, 76]], // degrees under level its toes hang ...
  bent: [28, 92], // ... from the metatarsus, the forearm: at least and at most so far
};

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Hang {
  /** `leg`: legs.js. */
  constructor(leg) {
    const i = leg.hind ? 0 : 1, k = leg.side > 0 ? 0 : 1, H = HANG, pick = (t) => t[i][k];
    this.leg = leg;
    this.o = { long: pick(H.long), fast: pick(H.fast), back: H.back[i], out: H.out[i] * leg.side, arc: H.arc[i], side: H.side[i].map((a) => Math.sin(a * DEG)), w: pick(H.w), damp: H.damp[i], paw: pick(H.paw) };
    this.link = leg.hind ? leg.c : leg.b; // (the paw hangs from this one)
    this.x = V(); // the paw's joint off the leg's, world axes, and its pace
    this.v = V();
    this.P = V(); // ... his root's frame, m: where it is; the paw's turn
    this.turn = new SoftTurn();
    this.at = V(); // the leg's joint in the world in the last frame, and how fast it goes
    this.go = V();
    this.seen = false;
    this.live = false;
    this.w = 0; // how much it hangs (0: the drake's)
    this.reach = leg.most; // m: how far out it may be now
    this._r = V();
    this._u = V();
    this._f = V();
    this._q = Q();
    this._p = Q();
  }

  reset() {
    this.live = this.seen = false;
    this.w = 0;
  }

  /** Where the leg's joint `j` is (every frame): `F`: feet.js, where he stands. */
  see(dt, F, j) {
    const x = F.px + j.x * F.c + j.z * F.s, z = F.pz - j.x * F.s + j.z * F.c, { at, go } = this;
    if (this.seen && dt > 0) {
      const a = (x - at.x) / dt - go.x, b = (j.y - at.y) / dt - go.y, c = (z - at.z) / dt - go.z, l = Math.hypot(a, b, c), k = l > HANG.most ? HANG.most / l : 1;
      go.x += a;
      go.y += b;
      go.z += c;
      if (this.live) this.v.addScaledVector(this._r.set(a, b, c), -HANG.late * k);
    } else if (!this.seen) go.set(0, 0, 0);
    at.set(x, j.y, z);
    this.seen = true;
  }

  /** It leaves the floor (or the drake's hold): from the paw at `P` on. */
  from(F, j, P, turn) {
    const a = P.x - j.x, b = P.z - j.z;
    this.x.set(a * F.c + b * F.s, P.y - j.y, -a * F.s + b * F.c);
    this.v.set(0, 0, 0);
    this.turn.set(turn);
    this.reach = Math.max(this.x.length(), this.leg.most * HANG.free);
    this.live = true;
  }

  /** One frame of it: `trunk`: the turn of what it hangs from, his root's frame. Leaves this.P and this.turn.q. */
  step(dt, F, j, trunk) {
    const { o, leg, x, v, go, _r: r, _u: u, _f: f } = this;
    dt = dt > 0 ? Math.min(dt, 0.1) : 0;
    // where it would hang still: by its weight, the air, and the trunk (his root's frame)
    const vx = go.x * F.c - go.z * F.s, vz = go.x * F.s + go.z * F.c, pace = Math.hypot(vx, go.y, vz), drag = pace / HANG.air ** 2;
    u.set(0, 1, 0).applyQuaternion(trunk);
    f.set(0, 0, 1).applyQuaternion(trunk);
    r.set(-vx * drag, -1 - go.y * drag, -vz * drag).addScaledVector(u, -HANG.hold);
    const down = -r.dot(u), aft = -r.dot(f) + o.back, a = clamp(Math.atan2(aft, down), o.arc[0] * DEG, o.arc[1] * DEG);
    r.copy(u).multiplyScalar(-Math.cos(a)).addScaledVector(f, -Math.sin(a));
    r.addScaledVector(u.set(1, 0, 0).applyQuaternion(trunk), o.out).normalize();
    const w = clamp((pace - 3) / 7, 0, 1);
    r.multiplyScalar(leg.most * (o.long + (o.fast - o.long) * w));
    // ... and where it is: a pendulum about that (world axes)
    const rx = r.x * F.c + r.z * F.s, rz = -r.x * F.s + r.z * F.c, k = o.w * o.w * dt, c = Math.exp(-2 * o.damp * o.w * dt);
    v.x = (v.x + (rx - x.x) * k) * c;
    v.y = (v.y + (r.y - x.y) * k) * c;
    v.z = (v.z + (rz - x.z) * k) * c;
    x.addScaledVector(v, dt);
    // (it leaves the floor at the end of its toes: from there it takes a moment to come within its reach)
    this.reach += (leg.most * HANG.free - this.reach) * (1 - Math.exp(-HANG.fold * dt));
    const l = x.length(), n = clamp(l, leg.tight * 1.06, this.reach);
    if (Math.abs(l - n) > 1e-6 && l > 1e-3) {
      x.multiplyScalar(n / l);
      const out = v.dot(x) / (n * n);
      if (out * (l - n) > 0) v.addScaledVector(x, -out);
    }
    // (across him it gives only so far)
    u.set(leg.side, 0, 0).applyQuaternion(trunk);
    r.set(u.x * F.c + u.z * F.s, u.y, -u.x * F.s + u.z * F.c);
    const at = x.dot(r), to = clamp(at, o.side[0] * n, o.side[1] * n);
    if (Math.abs(at - to) > 1e-5) {
      x.addScaledVector(r, to - at);
      const out = v.dot(r);
      if (out * (at - to) > 0) v.addScaledVector(r, -out);
    }
    if (!Number.isFinite(x.x + x.y + x.z + v.x + v.y + v.z)) {
      x.set(0, -n, 0);
      v.set(0, 0, 0);
    }
    this.P.set(x.x * F.c - x.z * F.s + j.x, x.y + j.y, x.x * F.s + x.z * F.c + j.z);
    // the paw on its end
    const q = this.link.Q, e = f.set(0, 0, 1).applyQuaternion(q), under = Math.atan2(-e.y, e.x * u.set(0, 0, 1).applyQuaternion(trunk).x + e.z * u.z) / DEG;
    this.turn.step(this._q.copy(q).multiply(this._p.setFromAxisAngle(X, clamp(o.paw - under, HANG.bent[0], HANG.bent[1]) * DEG)), 13, 0.35, dt);
  }
}
