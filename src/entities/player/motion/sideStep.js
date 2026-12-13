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
// Match the supporting sole to root travel in model units.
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
    this.phase = 0;
    this.prev = vector();
    for (const limb of [this.R, this.L]) {
      limb.exitStart = vector();
      limb.takeoff = vector();
      limb.neutral = vector();
      limb.facing = turn();
    }
    this.reset();
  }

  reset() {
    this.dashing = this.forward = this.stepping = false;
    this.weight = this.settle = this.age = this.bias = this.room = this.slope = 0;
    this.yaw = null;
    this.pivot = this.exit = 0;
    this.fading = false;
  }

  get active() {
    return !!(this.weight || this.dashing || this.room);
  }

  step(p, dt, lateral, allowed) {
    const r = p.rig;
    this.dashing = false;
    const dx = p.position.x - this.prev.x, dz = p.position.z - this.prev.z;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const travel = dx * c - dz * s, advance = dx * s + dz * c;
    this.prev.copy(p.position);
    const before = this.yaw;
    this.yaw = p.yaw;
    this.room = 0;
    if (dx * dx + dz * dz > 1) {
      this.reset();
      return;
    }
    if (!allowed) {
      this.stepping = this.forward = false;
      this.settle = this.bias = this.slope = 0;
    }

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
    if (this.fading && allowed) this.stepping = this.weight > 0;
    this.fading = false;
    if (!allowed) return this.dashStep(p);
    // Take off from the actual last stride. The next locomotion frame
    // may already have reassigned the supporting leg to the new heading.
    if (!lateral && !this.settle && !this.weight) {
      this.forward = Math.abs(advance) > 1.5 * dt;
      this.slope = 0;
      if (this.forward) {
        this.hipFrame(r);
        this.ankle(r.legs.R, this.R.takeoff);
        this.ankle(r.legs.L, this.L.takeoff);
        this.sole(r.legs.R, this.R.facing);
        this.sole(r.legs.L, this.L.facing);
      }
      return;
    }
    if (!!lateral !== this.stepping) {
      // A tap can end or restart halfway through a step.
      if (this.weight) {
        for (const leg of [this.L, this.R]) {
          leg.takeoff.copy(leg.tip).applyQuaternion(this.legs).add(this.hips);
          leg.facing.copy(this.legs).multiply(leg.upper).multiply(leg.lower).multiply(leg.end);
        }
      }
      this.bias = (this.forward || this.weight) ? Math.sign(lateral) : 0;
      if (lateral) this.phase = (lateral > 0 ? 0 : 0.5) + 0.088 * this.bias;
      else this.weight = 1;
      this.age = 0;
    }
    this.stepping = !!lateral;
    this.forward = false;
    this.settle = lateral ? 0.45 : Math.max(0, this.settle - dt);
    this.weight = clamp(this.weight + (lateral ? 10.8 : -7.5) * dt, 0, 1);
    this.age += dt;
    if (this.age >= 0.17) this.bias = 0;
    if (this.bias || (!lateral && this.weight)) {
      // Keep the takeoff in world space as the root turns under it.
      const delta = this.start.set(dx, 0, dz).multiplyScalar(1 / p.drawScale);
      delta.applyQuaternion(this.rot.setFromAxisAngle(up, -p.yaw));
      this.rot.setFromAxisAngle(up, before - p.yaw);
      this.L.takeoff.applyQuaternion(this.rot).sub(delta);
      this.R.takeoff.applyQuaternion(this.rot).sub(delta);
      this.L.facing.premultiply(this.rot);
      this.R.facing.premultiply(this.rot);
    }

    // Let a diagonal step follow the floor along both axes.
    const diagonal = Math.abs(travel) > 1.5 * dt && Math.abs(advance) > 2.1 * dt;
    const slope = diagonal ? clamp(advance / travel, -1.1, 1.1) : 0;
    this.slope = T.MathUtils.damp(this.slope, slope, 20, dt);
    this.phase = euclideanModulo(this.phase + travel / (gait.stride * p.drawScale), 1);
    this.hipFrame(r);
    const left = this.ankle(r.legs.L, this.L.neutral);
    const right = this.ankle(r.legs.R, this.R.neutral);
    if (!lateral) {
      // A foot can still be on its way to rest after the input ends.
      // Share the clearance only when the boots are close in depth.
      const near = 1 - smoothstep(Math.abs(left.z - right.z), 0.12, 0.28);
      this.room = 0.5 * Math.max(0, 0.195 - left.x + right.x) * near * smoothstep(this.settle, 0, 0.1);
      if (!this.active) return;
    }
    this.plan(this.R, r.legs.R, -1, this.phase);
    this.plan(this.L, r.legs.L, 1, this.phase + 0.5);
  }

  ankle({ thigh, shin, foot }, point) {
    return point.copy(foot.position).applyQuaternion(shin.quaternion).add(shin.position)
      .applyQuaternion(thigh.quaternion).add(thigh.position).applyQuaternion(this.legs).add(this.hips);
  }

  sole({ thigh, shin, foot }, out) {
    return out.copy(this.legs).multiply(thigh.quaternion).multiply(shin.quaternion).multiply(foot.quaternion);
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
    spot.lerp(this.ankle(leg, this.start), 1 - mix).sub(this.hips).applyQuaternion(this.toHips);
    limb.solve(thigh.position, spot, side, .24);
    const sole = this.sole(leg, this.rot);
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
    const k = this.stepping || this.dashing ? 1 :
      Math.max(smoothstep(this.weight, 0, 0.24), smoothstep(this.room, 0, 0.022));
    for (const side of ['L', 'R']) {
      const leg = r.legs[side], b = this[side];
      leg.thigh.quaternion.slerp(b.upper, k);
      leg.shin.quaternion.slerp(b.lower, k);
      leg.foot.quaternion.slerp(b.end, k);
    }
  }

  plan(limb, leg, side, phase) {
    const { thigh } = leg;
    const k = smoothstep(this.weight, 0, 1);
    const s = euclideanModulo(phase + 0.12, 1);
    const air = clamp((s - 0.24) / 0.76, 0, 1);
    const lift = Math.sin(Math.PI * air) ** 2;
    const slide = 0.12 - s + smoothstep(air, 0, 1);
    const x = gait.hip * side + slide * gait.stride;
    const target = this.foot.set(side * Math.max(0.106, x * side), 0.078 + gait.lift * lift,
      side * 0.062 + 0.062 * lift);
    target.z += this.slope * slide * gait.stride;
    const from = limb.takeoff;
    if (!this.stepping) {
      target.copy(limb.neutral);
      target.x += side * this.room;
      target.lerp(from, k);
      target.y += 0.037 * Math.sin(Math.PI * k) * Math.min(1, target.distanceToSquared(from) * 24);
    } else if (this.bias) {
      // Lead with the outside foot and let the trailing foot push off
      // before it travels across. Preserve the depth of a running step.
      const lead = side === this.bias, t = this.age;
      const advance = lead ? smoothstep(t, 0, 0.13) : smoothstep(t, 0.052, 0.166);
      const height = smoothstep(t, 0, lead ? 0.127 : 0.154);
      target.x = T.MathUtils.lerp(from.x, target.x, advance);
      target.z = T.MathUtils.lerp(from.z, target.z, smoothstep(t, 0, 0.15));
      const liftOff = Math.sin(Math.PI * clamp((t - 0.01) / 0.14, 0, 1));
      target.y = T.MathUtils.lerp(from.y, target.y, height) +
        0.055 * liftOff * clamp(1 - (from.y - 0.078) * 7, 0, 1);
    } else target.lerp(limb.neutral, 1 - k);
    const spread = this.stepping ? smoothstep(this.age, 0, 0.1) : 0;
    target.x = side * Math.max(-0.095 + 0.197 * spread, target.x * side);
    target.sub(this.hips).applyQuaternion(this.toHips);
    limb.solve(thigh.position, target, side, 0.27);
    const ankle = this.sole(leg, this.rot);
    limb.end.setFromEuler(this.angle.set(0.22 * lift, side * 0.19, 0, 'YXZ'));
    // The original clip can already be pointing the other toe down.
    // Carry the orientation from the same instant as the ankle.
    if (this.bias) ankle.copy(limb.facing);
    if (!this.stepping) limb.end.copy(limb.facing);
    ankle.slerp(limb.end, this.bias ? smoothstep(this.age, 0, 0.137) : k);
    limb.end.copy(this.legs).multiply(limb.upper).multiply(limb.lower).invert().multiply(ankle);
  }
}
