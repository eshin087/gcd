import * as T from 'three';
import { comboMode, DEFAULT_COMBO } from '../combos.js';
import { Limb } from './limbs.js';
import { gait } from './gestures.js';

const { clamp, smoothstep, euclideanModulo } = T.MathUtils;
const vector = () => new T.Vector3();
const turn = () => new T.Quaternion();
const up = new T.Vector3(0, 1, 0);

// Translate a lateral stride into two alternating planted intervals.
// The phase moves with displacement and can reverse on the same foot.
// Each supporting sole moves back exactly as far as the root travels.
export class SideStep {
  constructor() {
    this.L = new Limb(true);
    this.R = new Limb(true);
    this.hips = vector();
    this.foot = vector();
    this.start = vector();
    this.rot = turn();
    this.legs = turn();
    this.toHips = turn();
    this.angle = new T.Euler();
    this.weight = this.phase = 0;
    this.prev = vector();
    for (const limb of [this.R, this.L]) {
      limb.exitStart = vector();
      limb.facing = turn();
    }
    this.dashing = false;
    this.yaw = null;
    this.pivot = this.exit = 0;
    this.fading = false;
  }

  step(p, dt, lateral, allowed) {
    const r = p.rig;
    this.dashing = false;
    const dx = p.position.x - this.prev.x, dz = p.position.z - this.prev.z;
    const travel = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw);
    this.prev.copy(p.position);
    const before = this.yaw;
    this.yaw = p.yaw;
    if (dx * dx + dz * dz > 1) this.weight = 0;

    // The input can turn the root instantly when the player rolls
    // sideways. Leave the feet in their last stride and carry the
    // visible turn into the tuck. The collision root turns as usual.
    if (!allowed && this.weight) {
      if (!this.fading) {
        this.exit = 0;
        const dy = before - p.yaw;
        this.startYaw = p.anim.key === 'roll' ? Math.atan2(Math.sin(dy), Math.cos(dy)) : 0;
        for (const limb of [this.R, this.L]) {
          limb.exitStart.copy(limb.tip);
          limb.facing.copy(limb.upper).multiply(limb.lower).multiply(limb.end);
        }
      }
      this.fading = true;
      const t = smoothstep(this.exit, 0, 0.113);
      this.exit += dt;
      this.pivot = this.startYaw * (1 - t);
      this.weight = 1 - t;
      if (this.weight) {
        this.hipFrame(r);
        this.exitStep(this.R, r.legs.R, -1, t);
        this.exitStep(this.L, r.legs.L, 1, t);
      }
      return;
    }
    this.pivot = 0;
    this.fading = false;
    if (!allowed) return this.dashStep(p);
    if (!this.weight && !lateral) return;
    if (!this.weight) this.phase = lateral > 0 ? 0 : 0.5;
    this.weight = clamp(this.weight + (lateral ? 10.8 : -8) * dt, 0, 1);
    if (!this.weight) return;
    this.phase = euclideanModulo(this.phase + travel / gait.stride, 1);
    this.hipFrame(r);
    this.plan(this.R, r.legs.R, -1, this.phase);
    this.plan(this.L, r.legs.L, 1, this.phase + 0.5);
  }

  hipFrame(r) {
    this.hips.copy(r.pelvis.position).applyQuaternion(r.body.quaternion).add(r.body.position);
    this.legs.copy(r.body.quaternion).multiply(r.pelvis.quaternion);
    this.toHips.copy(this.legs).invert();
  }

  // The upper clip holds through contact while the dash keeps travelling.
  // Drive the feet from the live attack time so the trailing knee does
  // not have to swing through the full stride on a single catch-up frame.
  dashStep(p) {
    const { rig: r, atk: a, anim } = p;
    const name = a?.def?.name;
    if (anim.key !== 'attack' || (name !== 'cleave' && name !== 'piercingGale') ||
        a.pending || a.exec || a.rip || comboMode() !== DEFAULT_COMBO) return;
    const t = a.t - a.def.windup;
    if (t <= 0 || t >= .23) return;
    const charge = clamp(a.charge || 0, 0, 1);
    this.dashing = true;
    this.hipFrame(r);

    const land = .094 + .042 * charge;
    // Hand back to the planted ankle after its own touchdown, even if
    // the clip is still behind the movement clock after the hit.
    const step = Math.min(t, anim.t - a.def.windup);
    const rear = smoothstep(t, .001, .022) * (1 - smoothstep(step, land, land + .03));
    const lead = smoothstep(t, .008 + charge * .025, .047 + charge * .022) * (1 - smoothstep(step, .19, .23));
    this.swingFoot(this.R, r.legs.R, -1, t / land, -.34 - charge * .18, .21, .19, rear);
    this.swingFoot(this.L, r.legs.L, 1, (t - .045) / .15, -.16 - charge * .17, .57, .155, lead);
  }

  swingFoot(limb, leg, side, time, from, to, lift, mix) {
    const { thigh, shin, foot } = leg;
    if (mix < .02) {
      limb.upper.copy(thigh.quaternion);
      limb.lower.copy(shin.quaternion);
      limb.end.copy(foot.quaternion);
      return;
    }
    const phase = clamp(time, 0, 1);
    const arc = Math.sin(Math.PI * phase);
    const spot = this.foot.set(.16 * side, .078 + lift * arc, T.MathUtils.lerp(from, to, smoothstep(phase, 0, 1)));
    const start = this.start.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position)
      .applyQuaternion(thigh.quaternion).add(thigh.position).applyQuaternion(this.legs).add(this.hips);
    spot.lerp(start, 1 - mix).sub(this.hips).applyQuaternion(this.toHips);
    limb.solve(thigh.position, spot, side, .24);
    const sole = this.rot.copy(this.legs).multiply(thigh.quaternion).multiply(shin.quaternion).multiply(foot.quaternion);
    limb.end.setFromEuler(this.angle.set(.37 * arc, .1 * side, 0, 'YXZ'));
    sole.slerp(limb.end, mix);
    limb.end.copy(this.legs).multiply(limb.upper).multiply(limb.lower).invert().multiply(sole);
  }

  // Interpolating the joint angles independently can pull the ankles
  // through one another or through the floor as the hips drop.
  exitStep(limb, leg, side, t) {
    const { thigh, shin, foot } = leg;
    const target = this.foot.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position)
      .applyQuaternion(thigh.quaternion).add(thigh.position).lerp(limb.exitStart, 1 - t);
    target.x = side * Math.max(0.108, side * target.x);
    target.applyQuaternion(this.legs).add(this.hips);
    target.y = Math.max(0.078, target.y);
    target.sub(this.hips).applyQuaternion(this.toHips);
    limb.solve(thigh.position, target, side, 0.27);
    const ankle = this.rot.copy(thigh.quaternion).multiply(shin.quaternion).multiply(foot.quaternion);
    ankle.slerp(limb.facing, 1 - t);
    limb.end.copy(limb.upper).multiply(limb.lower).invert().multiply(ankle);
  }

  show(r) {
    if (this.pivot) {
      const q = this.rot.setFromAxisAngle(up, this.pivot);
      r.body.quaternion.premultiply(q);
      r.body.position.applyQuaternion(q);
    }
    const k = this.fading ? smoothstep(this.weight, 0, 0.24) : 1;
    for (const side of ['L', 'R']) {
      const leg = r.legs[side], b = this[side];
      leg.thigh.quaternion.slerp(b.upper, k);
      leg.shin.quaternion.slerp(b.lower, k);
      leg.foot.quaternion.slerp(b.end, k);
    }
  }

  plan(limb, leg, side, phase) {
    const { thigh, shin, foot } = leg;
    const k = smoothstep(this.weight, 0, 1);
    const s = euclideanModulo(phase + 0.12, 1);
    const air = clamp((s - 0.24) / 0.76, 0, 1);
    const lift = Math.sin(Math.PI * air) ** 2;
    const slide = 0.12 - s + smoothstep(air, 0, 1);
    const x = gait.hip * side + slide * gait.stride;
    const target = this.foot.set(side * Math.max(0.106, x * side), 0.078 + gait.lift * lift,
      side * 0.062 + 0.062 * lift);
    const start = this.start.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position)
      .applyQuaternion(thigh.quaternion).add(thigh.position).applyQuaternion(this.legs).add(this.hips);
    target.lerp(start, 1 - k);
    target.x = side * Math.max(0.102, target.x * side);
    target.sub(this.hips).applyQuaternion(this.toHips);
    limb.solve(thigh.position, target, side, 0.27);
    const ankle = this.rot.copy(this.legs).multiply(thigh.quaternion).multiply(shin.quaternion).multiply(foot.quaternion);
    limb.end.setFromEuler(this.angle.set(0.22 * lift, side * 0.19, 0, 'YXZ'));
    ankle.slerp(limb.end, k);
    limb.end.copy(this.legs).multiply(limb.upper).multiply(limb.lower).invert().multiply(ankle);
  }
}
