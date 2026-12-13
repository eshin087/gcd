// ADR-astra-cast. Work in the parent's frame so the leaning root's nonuniform
// view transform can never enter the analytic two-bone solve.
import { Matrix4, Vector3, Quaternion, Euler } from 'three';
import { P, solveTwoBone } from '../../entities/player/anim.js';
import { DIM } from '../../entities/player/heroDims.js';
import { Shape, ease } from './shapes.js';

const v = new Vector3(), w = new Vector3(), axis = new Vector3();
const q = new Quaternion(), identity = new Quaternion(), e = new Euler();
const end = new Vector3();
const reach = 0.9995; // the same extension limit as solveTwoBone
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

class Socket {
  constructor(parent) {
    this.node = parent;
    this.source = new Matrix4();
    this.map = new Matrix4();
    this.turn = new Quaternion();
  }
  update() {
    const m = this.map.copy(this.node.matrixWorld).invert().multiply(this.source);
    this.turn.setFromRotationMatrix(m).normalize();
  }
}

class Limb {
  constructor(socket, upper, lower, tip, side, arm) {
    this.socket = socket;
    this.upper = upper;
    this.lower = lower;
    this.tip = tip;
    this.side = side;
    this.arm = arm;
    this.a = arm ? DIM.upperArm : DIM.thigh;
    this.b = arm ? DIM.foreArm : DIM.shin;
    this.palm = new Vector3();
    this.target = new Vector3();
    this.base = new Vector3();
    this.pole = new Vector3();
    this.prev = new Vector3();
    this.prevAxis = new Vector3();
    this.orientation = new Quaternion();
    this.ok = false;
  }

  read(draw) {
    const U = this.upper, L = this.lower;
    draw.save(U);
    draw.save(L);
    if (this.tip) {
      draw.save(this.tip);
      this.orientation.copy(U.quaternion).multiply(L.quaternion).multiply(this.tip.quaternion);
    }
    this.base.copy(L.position).applyQuaternion(U.quaternion);
    this.palm.set(0, -this.b, 0).applyQuaternion(L.quaternion)
      .applyQuaternion(U.quaternion).add(this.base).add(U.position);
    const distance = this.palm.distanceTo(U.position);
    // A source clip at full reach already owns that reach. Do not force a
    // straighter imported limb to pop into a bent pose on the first frame.
    this.far = Math.max(distance, reach * (this.a + this.b));
    this.near = Math.min(distance, Math.abs(this.a - this.b) + 0.018);
  }

  fits() {
    this.target.copy(this.palm).applyMatrix4(this.socket.map);
    const l = this.target.distanceTo(this.upper.position);
    return l <= this.far + 1e-8 && l >= this.near - 1e-8;
  }

  place(dt, bias, lock, shape) {
    const U = this.upper, L = this.lower, turn = this.socket.turn;
    axis.subVectors(this.target, U.position);
    if (!(axis.lengthSq() > 1e-8)) return;
    axis.normalize();
    const pole = this.pole.copy(this.base).applyQuaternion(turn);
    // During the twin form's cross-step the leg straightens as the hips
    // turn. Carry the bend plane onto the new ankle line before projecting
    // it. Otherwise even a small hip turn can reverse the tiny bend.
    if (shape.twinStep && !this.arm) {
      const extension = this.palm.distanceTo(U.position) / (this.a + this.b);
      if (extension > 0.985) {
        v.subVectors(this.palm, U.position).normalize().applyQuaternion(turn);
        q.setFromUnitVectors(v, axis);
        pole.applyQuaternion(q.slerp(identity, clamp((0.998 - extension) / 0.013, 0, 1)));
      }
    }
    pole.addScaledVector(axis, -pole.dot(axis));
    if (!(pole.lengthSq() > 1e-9)) return;
    pole.normalize();
    if (bias) pole.applyAxisAngle(axis, bias * (1 - lock));

    // A stationary ankle can leave the knee on the wrong side of the
    // chest for several frames. Guide the bend plane through the chamber
    // around that ankle, giving its original pose back before the hit.
    if (!this.arm && this.side === 'R' && shape.chamber) {
      v.set(-0.95, -0.25, 0.27).lerp(w.set(-0.28, -0.09, -0.95), shape.sweep);
      v.cross(axis);
      if (v.lengthSq() > 1e-8) {
        pole.lerp(v.normalize(), shape.chamber).normalize();
        lock *= 1 - shape.chamber;
      }
    }

    // Parallel transport the PREVIOUS DRAWN elbow around the moving line.
    // The animator's input pole can be smooth while the final solution still
    // flips after its grip and ground constraints. Never interpolate through
    // the centre of the limb. Use the signed, shortest arc on its bend circle.
    if (this.ok && lock < 1) {
      q.setFromUnitVectors(this.prevAxis, axis);
      v.copy(this.prev).applyQuaternion(q);
      const angle = Math.atan2(w.crossVectors(v, pole).dot(axis), v.dot(pole));
      const limit = dt * (this.arm ? 16 : 21);
      // A partial lock must not accumulate more correction on repeated
      // draws of the same simulation frame, including slow hit stop.
      const free = Math.pow(1 - lock, Math.min(1, dt * 60));
      if (Math.abs(angle) > limit) pole.applyAxisAngle(axis, (clamp(angle, -limit, limit) - angle) * free);
    }
    this.ok = true;
    this.prevAxis.copy(axis);
    this.prev.copy(pole);
    if (lock >= 1) return;

    // Keep a one-axis hinge at the elbow or knee. Moving only the elbow
    // point and leaving the original axial twist would still flip a sleeve.
    const sign = this.arm ? 1 : -1;
    const bend = solveTwoBone(U.position, this.target, pole, this.a, this.b, sign, U.quaternion, end);
    L.rotation.set(-sign * bend, 0, 0);
    if (this.tip) {
      q.copy(U.quaternion).multiply(L.quaternion).invert().multiply(turn).multiply(this.orientation);
      if (this.arm) this.tip.quaternion.rotateTowards(q, 0.38);
      else this.tip.quaternion.copy(q);
    }
  }
}

export class DuelPose {
  constructor(d) {
    this.d = d;
    const r = d.rig;
    this.hip = new Socket(r.pelvis);
    this.shoulder = new Socket(r.chest);
    this.limbs = [];
    for (const side of ['L', 'R']) {
      const a = r.arms[side], l = r.legs[side];
      this.limbs.push(new Limb(this.shoulder, a.upper, a.fore, a.wrist, side, true));
      this.limbs.push(new Limb(this.hip, l.thigh, l.shin, l.foot, side, false));
    }
    this.shape = new Shape();
  }

  reset() {
    for (const l of this.limbs) l.ok = false;
  }

  fit(k) {
    const r = this.d.rig, s = this.shape;
    r.pelvis.position.copy(this.pelvis.p).addScaledVector(v.set(s.x, s.y, s.z), k);
    r.pelvis.quaternion.copy(this.pelvis.q).multiply(q.setFromEuler(e.set(0, s.hips * k, 0)));
    r.spine.quaternion.copy(this.spine.q).multiply(q.setFromEuler(e.set(s.lean * k * 0.6, -s.hips * k * 0.6, s.roll * k)));
    r.chest.quaternion.copy(this.chest.q).multiply(q.setFromEuler(e.set(s.lean * k * 0.4, (s.turn - 0.4 * s.hips) * k, 0)));
    if (this.braced) {
      // The visible props follow both wrists, the gun kick and its own aim.
      // Rotate the hips about the lumbar joint instead of moving those sockets.
      r.pelvis.quaternion.copy(this.pelvis.q).multiply(q.setFromEuler(e.set(
        s.y * 3 * k, s.hips * k, -s.x * 4 * k)));
      r.pelvis.position.copy(this.pelvis.p)
        .add(v.copy(r.spine.position).applyQuaternion(this.pelvis.q))
        .sub(v.copy(r.spine.position).applyQuaternion(r.pelvis.quaternion));
      r.spine.quaternion.copy(r.pelvis.quaternion).invert().multiply(this.pelvis.q).multiply(this.spine.q);
      r.chest.quaternion.copy(this.chest.q);
    }
    r.pelvis.updateWorldMatrix(false, false);
    r.spine.updateWorldMatrix(false, false);
    r.chest.updateWorldMatrix(false, false);
    this.hip.update();
    this.shoulder.update();
    let fits = true;
    for (const l of this.limbs) if (!l.fits()) fits = false;
    return fits;
  }

  // The free sleeve comes around to the last two-handed lift in Crane Spins.
  // Start after the second active end. Arc around the outside of the elbow
  // instead of running straight through it. Let go before the fingers close.
  gather() {
    const d = this.d, a = d.brain.act;
    if (d.game.level.id !== 'ash' || a?.name !== 'crane' || !a.beats[2]) return;
    const l = this.limbs[0];
    if (this.shape.brim) l.base.normalize().lerp(v.set(-0.04, -0.03, 1).normalize(), this.shape.brim);
    const t = (a.t - a.beats[1].end) / (a.beats[2].W * 0.35);
    if (t <= 0 || t >= 1 || d.anim.gripGap < 0.12) return;
    const weight = ease(t / 0.18) * ease((1 - t) / 0.21) * ease((0.90 - d.anim.cur[P.twoHand]) / 0.30);
    // Cubic through the free hand's arc in shoulder coordinates. Let it
    // trail the spin, arc out past the face, then meet the lifted grip.
    const u = Math.min(1, t / 0.94), h = 1 - u;
    const p = h * h * h, m = 3 * h * h * u, n = 3 * h * u * u, z = u * u * u;
    v.set(
      0.296 * p + 0.247 * m - 0.022 * n - 0.39 * z,
      0.024 * p + 0.253 * m + 0.050 * n + 0.354 * z,
      -0.097 * p - 0.194 * m + 0.336 * n + 0.16 * z
    );
    l.palm.lerp(v.add(l.upper.position), weight);
  }

  apply(draw, dt) {
    const d = this.d, r = d.rig, s = this.shape;
    if (d.mode === 'dead' || d.mode === 'dying' || d.mode === 'sleep') {
      this.reset();
      return 0;
    }
    s.sample(d);
    this.braced = d.game.level.id === 'code' && (d.phase > 1 || !!r.root.userData.dress?.guns?.[0]?.visible);
    this.pelvis = draw.save(r.pelvis);
    this.spine = draw.save(r.spine);
    this.chest = draw.save(r.chest);
    this.hip.source.copy(r.pelvis.matrixWorld);
    this.shoulder.source.copy(r.chest.matrixWorld);
    for (const l of this.limbs) l.read(draw);
    this.gather();

    // A shoulder or hip approaching its limit scales the pose, never a bone.
    let k = 1 - s.lock;
    if (!this.fit(k)) {
      let lo = 0, hi = k;
      for (let i = 0; i < 7; i++) {
        const m = (lo + hi) / 2;
        if (this.fit(m)) lo = m;
        else hi = m;
      }
      this.fit(k = lo);
    }
    for (const l of this.limbs) {
      const bias = l.arm ? l.side === 'L' ? s.left : s.right : l.side === 'L' ? s.knee : -s.knee;
      const freeze = l.arm && this.braced ? 1 : l.arm ? l.side === 'L' ? s.lockL : s.lockR : l.side === 'L' ? s.lockKL : s.lockKR;
      l.place(dt, bias * (1 - s.lock), freeze, s);
    }
    // Counter the shoulder turn. In the overhead lift, tip the brim aside.
    draw.save(r.head);
    r.head.quaternion.premultiply(this.shoulder.turn);
    if (s.brim) {
      r.head.rotateX(-0.33 * s.brim);
      r.head.rotateZ(-0.19 * s.brim);
    }
    return k;
  }
}
