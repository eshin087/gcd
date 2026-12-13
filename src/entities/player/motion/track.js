import * as T from 'three';
import { comboMode, DEFAULT_COMBO } from '../combos.js';
import { DIM } from '../heroDims.js';
import { charge, cuts, evasions, gait, sample } from './gestures.js';

const { clamp, smoothstep, DEG2RAD: rad } = T.MathUtils;
const point = () => new T.Vector3();
const turn = () => new T.Quaternion();
const forward = new T.Vector3(0, 0, 1);
const follow = (a, b, dt, rate) => a + (b - a) * (1 - Math.exp(-rate * dt));

class Pose {
  constructor() {
    this.chest = turn();
    this.hand = point();
    this.free = point();
    this.edge = turn();
    this.pair = 0;
    this.pole = 0.64;
  }

  copy(p) {
    this.chest.copy(p.chest);
    this.hand.copy(p.hand);
    this.free.copy(p.free);
    this.edge.copy(p.edge);
    this.pair = p.pair;
    this.pole = p.pole;
  }

  blend(other, w) {
    this.chest.slerp(other.chest, w);
    this.hand.lerp(other.hand, w);
    this.free.lerp(other.free, w);
    this.edge.slerp(other.edge, w);
    this.pair += (other.pair - this.pair) * w;
    this.pole += (other.pole - this.pole) * w;
  }
}

function phase(at) {
  const { windup, active, recovery } = at.def;
  if (at.t < windup) return at.t / windup;
  if (at.t < windup + active) return 1 + (at.t - windup) / active;
  return 2 + Math.min(1, (at.t - windup - active) / recovery);
}

// The chest turns relative to the actor's root. The grip and free
// wrist travel relative to that chest, including during the roll.
export class MotionTrack {
  constructor() {
    this.pose = new Pose();
    this.from = new Pose();
    this.base = new Pose();
    this.local = turn();
    this.pelvis = turn();
    this.rot = turn();
    this.angle = new T.Euler();
    this.dir = point();
    this.center = point();
    this.guide = turn();
    this.shift = point();
    this.matrix = new T.Matrix4();
    this.values = new Float64Array(13);
    this.stride = this.speed = this.side = this.brake = 0;
    this.last = null;
    this.age = this.fade = 0;
  }

  read(r) {
    const b = this.base;
    this.pelvis.copy(r.body.quaternion).multiply(r.pelvis.quaternion);
    b.chest.copy(this.pelvis).multiply(r.spine.quaternion).multiply(r.chest.quaternion);
    const relative = this.local.copy(b.chest).invert().multiply(r.body.quaternion);
    const center = this.dir.copy(r.chest.position).applyQuaternion(r.spine.quaternion)
      .add(r.spine.position).applyQuaternion(r.pelvis.quaternion).add(r.pelvis.position);
    b.hand.copy(r.sword.position).sub(center).applyQuaternion(relative);
    b.edge.copy(relative).multiply(r.sword.quaternion);
    this.dir.copy(forward).applyQuaternion(b.edge);
    b.edge.setFromUnitVectors(forward, this.dir);
    const l = r.arms.L;
    b.free.set(0, -DIM.foreArm, 0).applyQuaternion(l.fore.quaternion).add(l.fore.position)
      .applyQuaternion(l.upper.quaternion).add(l.upper.position);
    b.pair = r.offHand.grip.visible ? 1 : 0;
  }

  keyed(rows, u, rolling) {
    const p = this.pose, k = this.values;
    sample(rows, u, k);
    if (!rolling) p.chest.setFromEuler(this.angle.set(k[2] * rad, k[1] * rad, k[3] * rad, 'YXZ'));
    p.hand.set(k[4], k[5], k[6]);
    p.edge.setFromEuler(this.angle.set(-k[8] * rad, k[7] * rad, 0, 'YXZ'));
    if (!rolling) p.edge.premultiply(this.rot.copy(p.chest).invert());
    p.free.set(k[10], k[11], k[12]);
    p.pair = k[9];
    p.pole = rolling ? 0.20 : 0.74;
  }

  move(p, dt, across) {
    const d = this.pose, velocity = p.vel;
    const speed = clamp(Math.hypot(velocity.x, velocity.z) / 7.2, 0, 1);
    const lateral = clamp(across / 4.6, -1, 1);
    const decel = Math.max(0, this.speed - speed);
    this.speed = follow(this.speed, speed, dt, 16);
    this.brake = follow(this.brake, decel, dt, 17);
    this.side = follow(this.side, lateral, dt, 14);
    this.stride += dt * speed * 19.2;
    const run = this.speed, side = this.side;
    const pulse = Math.sin(this.stride);
    const angle = this.angle.setFromQuaternion(d.chest, 'YXZ');
    angle.x = angle.x * gait.runPitch + gait.lean * run - gait.brake * this.brake;
    angle.y = angle.y * 0.46 + gait.turn * side;
    angle.z = angle.z * 0.42 - gait.bank * side;
    d.chest.setFromEuler(angle);
    d.hand.set(gait.carry - 0.046 * run, gait.low + run * (0.07 + 0.07 * pulse),
      gait.reach + run * (gait.pump * pulse - 0.044));
    d.free.set(0.31 + 0.042 * side, -0.16 + run * (0.16 - 0.13 * pulse),
      0.22 + run * (0.04 - 0.15 * pulse));
    d.edge.setFromEuler(angle.set((15 - 11 * run + 6 * pulse * run) * rad, (-18 - 13 * run) * rad, 0, 'YXZ'));
    d.pair = 0;
    d.pole = 0.44;
  }

  // A blade pointing along the surface can start a roll well. Keeping
  // that same local angle as the whole body dives can bury the point.
  clearFloor(r) {
    const p = this.pose;
    const base = this.dir.copy(r.body.position);
    base.add(this.center.copy(r.pelvis.position).applyQuaternion(r.body.quaternion));
    base.add(this.center.copy(r.spine.position).applyQuaternion(this.pelvis));
    this.rot.copy(p.chest).multiply(this.local.copy(r.chest.quaternion).invert());
    base.add(this.center.copy(r.chest.position).applyQuaternion(this.rot));
    base.add(this.center.copy(p.hand).applyQuaternion(p.chest));
    const min = clamp((0.045 - base.y) / DIM.drawnTip, -1, 0.9);
    const dir = this.dir.copy(forward).applyQuaternion(p.edge).applyQuaternion(p.chest);
    if (dir.y >= min) return;
    const target = this.center.copy(dir);
    target.y = 0;
    if (target.lengthSq() < 1e-6) target.x = -1;
    target.setLength(Math.sqrt(1 - min * min));
    target.y = min;
    const inv = this.local.copy(p.chest).invert();
    p.edge.premultiply(this.rot.setFromUnitVectors(dir.applyQuaternion(inv), target.applyQuaternion(inv)));
  }

  // The line effect records the actual, already decided point of contact.
  // Use it as a short-lived visual target, in the chest frame. No target
  // selection, hit testing, extra reach or changes to the attack clock.
  land(p, a) {
    const fx = p.slashFx, pose = this.pose;
    if (fx?.hitRec !== a || !a.hit || a.guarded || a.traded || !(a.hitAt >= 0)) return;
    const u = a.t - a.hitAt;
    if (u >= 0.086) return;
    if (this.impact !== a) {
      this.impact = a;
      const r = p.rig, at = this.center.fromArray(fx.hit);
      at.applyMatrix4(this.matrix.copy(r.body.matrixWorld).invert()).sub(r.pelvis.position)
        .applyQuaternion(this.local.copy(r.pelvis.quaternion).invert()).sub(r.spine.position);
      this.rot.copy(this.pelvis).invert().multiply(pose.chest)
        .multiply(this.local.copy(r.chest.quaternion).invert());
      at.applyQuaternion(this.rot.invert()).sub(r.chest.position)
        .applyQuaternion(this.local.copy(r.chest.quaternion).invert()).sub(pose.hand);
      const dir = this.dir.copy(forward).applyQuaternion(pose.edge);
      const len = at.length();
      this.guide.identity();
      this.shift.setScalar(0);
      if (len > 0.18 && len < 1.7 && at.dot(dir) > 0.4 * len) {
        at.normalize();
        this.rot.setFromUnitVectors(dir, at);
        this.guide.rotateTowards(this.rot, 0.61);
        this.shift.copy(at).multiplyScalar(clamp(len - DIM.drawnTip + 0.035, 0, 0.125));
      }
    }
    const k = 1 - smoothstep(u, 0.008, 0.086);
    pose.edge.premultiply(this.rot.identity().slerp(this.guide, k));
    pose.hand.addScaledVector(this.shift, k);
  }

  advance(p, dt, lateral) {
    this.read(p.rig);
    const a = p.anim, key = a.key, attack = p.atk;
    const cut = key === 'attack' && attack && !attack.rip && !attack.exec &&
      comboMode() === DEFAULT_COMBO && cuts[attack.def?.name];
    const evasion = evasions[key];
    const answer = key === 'flurry' && (this.last === 'parry' || this.last === 'answer');
    const current = cut || (key === 'charge' && charge) || evasion || (answer ? 'answer' : key);
    const time = answer ? p.game.realDt : dt;
    const pose = this.pose;
    const changed = this.last !== current;
    if (changed) {
      this.from.copy(this.last === null ? this.base : pose);
      this.age = 0;
      this.fade = this.active ? 0.145 : 0;
      this.returnT = 0;
    } else this.age += time;
    this.last = current;
    pose.copy(this.base);
    const loco = key === 'loco' && !p.rmb.held && !(a.fightW > 0.001) && !(a.toss?.eff > 0);
    if (!loco) this.speed = this.brake = this.side = 0;
    this.active = true;
    if (cut || evasion || key === 'charge') {
      const u = cut ? (attack.pending ? 0 : phase(attack)) : a.t;
      this.keyed(current, u, key === 'roll');
      const lead = cut ? Math.min(0.12, 0.78 * attack.def.windup) : 0.095;
      pose.blend(this.from, 1 - smoothstep(this.age, 0, lead));
      if (key === 'roll') {
        // Keep the leading edge level as the chest dives into the tuck.
        pose.chest.copy(this.base.chest);
        const lift = 0.23 * (1 - smoothstep(this.age, 0, 0.14));
        pose.edge.premultiply(this.rot.setFromEuler(this.angle.set(-lift, 0, 0)));
      }
      if (cut) this.land(p, attack);
      if (key === 'roll') this.clearFloor(p.rig);
      if (key === 'charge') pose.hand.y += 0.009 * Math.sin(a.t * 6.2);
    } else if (key === 'bounce') {
      // The strike can reverse into recoil in the middle of a cut.
      // Start at the last fitted grip and follow the combat clock.
      const u = smoothstep(this.age, 0, 0.143);
      pose.chest.setFromEuler(this.angle.set(-0.214, -0.36, 0.064, 'YXZ'));
      pose.hand.set(-0.296, 0.251, 0.287);
      pose.edge.setFromEuler(this.angle.set(-1.184, -0.61, 0, 'YXZ'));
      pose.pair = 0;
      pose.pole = 0.58;
      pose.free.set(0.344, -0.068, 0.316);
      pose.blend(this.from, 1 - u);
      pose.hand.z += 0.34 * u * (1 - u);
      pose.blend(this.base, smoothstep(this.age, 0.152, 0.39));
    } else if (key === 'block') {
      // Carry the free hand into the existing guard. Let the contact
      // layer turn both arms together if the opponent meets the guard.
      pose.pair = smoothstep(this.age, 0.04, 0.18);
      pose.free.set(0.23, 0.12, 0.34);
      pose.blend(this.from, 1 - smoothstep(this.age, 0, 0.11));
    } else if (loco) {
      this.move(p, dt, lateral);
      const amount = Math.max(gait.rest, smoothstep(this.speed, 0.02, 0.30), smoothstep(Math.abs(this.side), 0.03, 0.36));
      // An outgoing grip can linger under the next idle pose. Wait
      // for the original off hand to clear the centre before returning.
      if (this.base.pair || this.base.free.x < 0.15) this.returnT = 0;
      else this.returnT += dt;
      pose.blend(this.base, (1 - amount) * smoothstep(this.returnT, 0.08, 0.26));
      if (this.age < this.fade) pose.blend(this.from, 1 - smoothstep(this.age, 0, this.fade));
      else if (amount <= 0 && this.returnT >= 0.26) this.active = false;
    } else if (answer && this.age < 0.105) {
      pose.blend(this.from, 1 - smoothstep(this.age, 0, 0.105));
    } else {
      this.active = false;
      // The next counter starts where the rendered parry finished.
      const v = p.game.duelContact;
      if (key === 'parry' && v?.active && v.kind === 'parry') {
        const h = v.pose.hero;
        pose.chest.multiply(h.lean);
        pose.hand.sub(h.origin).applyQuaternion(h.lift).add(h.origin);
        pose.edge.premultiply(h.lift);
      }
    }
    return this.active;
  }
}
