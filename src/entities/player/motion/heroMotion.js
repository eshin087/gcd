// ADR-hero-motion. Solve on the combat clock. Only expose the result
// to the line effect, the contact view and the renderer. Every simulation
// query keeps the original sweep, transforms and movement of the actor.
import * as T from 'three';
import { CONTACT } from '../../../combat/contact.js';
import { DIM } from '../heroDims.js';
import { Clearance } from './clearance.js';
import { Grip } from './limbs.js';
import { SideStep } from './sideStep.js';
import { MotionTrack } from './track.js';

const turn = () => new T.Quaternion();
const point = () => new T.Vector3();

class Saved {
  constructor(joint) {
    this.joint = joint;
    this.position = point();
    this.quaternion = turn();
  }
  take() {
    this.position.copy(this.joint.position);
    this.quaternion.copy(this.joint.quaternion);
    this.visible = this.joint.visible;
  }
  put() {
    this.joint.position.copy(this.position);
    this.joint.quaternion.copy(this.quaternion);
    this.joint.visible = this.visible;
  }
}

export class HeroMotion {
  constructor(player) {
    this.p = player;
    this.turn = turn();
    this.chest = turn();
    this.spine = turn();
    this.head = turn();
    this.sword = turn();
    this.grip = point();
    this.angle = new T.Euler();
    this.transform = new T.Matrix4();
    this.edge = new T.Matrix4();
    this.root = point();
    this.tip = point();
    this.at = point();
    this.footwork = new SideStep();
    this.clearance = new Clearance();
    this.visible = false;
    this.linePending = false;
  }

  bind(r) {
    this.rig = r;
    this.track = null;
    this.deferred = false;
    this.clearance.active = false;
    this.footwork.reset();
    if (this.p.look !== 'tripo' || !r.sword.userData.gripSwap ||
        !r.sword.userData.gripAnchor || !r.arms.L.wrist ||
        !r.skins?.some(s => s.hand === r.offHand && s.end)) return;
    this.track = new MotionTrack();
    this.hands = new Grip(r);
    const { L, R } = r.arms, off = r.offHand;
    this.saved = [r.spine, r.head, r.sword, this.hands.pair.glove, L.upper, L.fore, L.wrist,
      R.upper, R.fore, off.open, off.fingers, off.grip].map(j => new Saved(j));
    this.boots = [new Saved(r.body)];
    for (const leg of [r.legs.R, r.legs.L]) {
      for (const j of [leg.thigh, leg.shin, leg.foot]) this.boots.push(new Saved(j));
    }
    // The paired glove is positioned analytically. Its normal driver
    // keeps its own history. Only refresh the deforming meshes here.
    this.skins = r.skins.filter(s => s.glove || s.joints);
  }

  afterSweep(dt) {
    this.step(dt);
    // Read the edge once, after any crossing adjustments.
    this.linePending = this.p.sweep.valid;
    if (!this.p.game.duelContact) this.sampleLine();
  }

  sampleLine() {
    if (!this.linePending) return;
    this.linePending = false;
    this.p.slashFx?.update();
  }

  step(dt) {
    const p = this.p, r = p.rig, a = p.anim;
    const previous = this.arms;
    this.arms = this.legs = false;
    if (r !== this.rig) this.bind(r);
    if (!this.track || !p.alive || !r.sword.visible || !p.rig.loadout?.weapon ||
        (p.game.state !== 'boss' && p.game.state !== 'explore') || p.hitReact?.active) {
      this.footwork.reset();
      return;
    }
    this.key = a.key;
    this.state = p.state;
    const offset = p.want.x * Math.cos(p.yaw) - p.want.z * Math.sin(p.yaw);
    const lateral = Math.abs(offset) > 0.48 * Math.hypot(p.want.x, p.want.z) ? offset : 0;
    this.footwork.step(p, dt, lateral, a.key === 'loco' || a.key === 'block');
    this.legs = this.footwork.active;
    if (!this.track.advance(p, dt, lateral)) return;
    const pose = this.track.pose;
    const elapsed = this.state === 'flurry' ? p.game.realDt : dt;
    this.hands.solve(r, pose, elapsed, !previous);

    this.place(r, pose);
    this.head.copy(r.head.quaternion);
    if (a.key !== 'roll' && a.key !== 'flurry') {
      const e = this.angle.setFromQuaternion(pose.chest, 'YXZ');
      this.turn.setFromEuler(e.set(-e.x * 0.64, -e.y * 0.74, -e.z * 0.28, 'YXZ'));
      this.head.slerp(this.turn, a.key === 'loco' ? 0.39 : 0.88);
    }

    this.edgePose(r);
  }

  // A glancing blow can be recorded on the last part of the sweep.
  // Check the actual visible edge while the actor is still in hit pause.
  // Allow a small rotation within reach, with the same joint limits.
  refine(r, pose, attack) {
    const body = this.clearance.body, d = this.p.game.dragon;
    if (this.fitted === attack || attack.t - attack.hitAt > 0.006 ||
        !body.fromRig(d.rig, d.drawScale)) return false;
    const start = this.root.set(0, 0, DIM.bladeBase).applyMatrix4(this.edge);
    const tip = this.tip.set(0, 0, DIM.drawnTip).applyMatrix4(this.edge);
    const gap = body.gap(start, tip, CONTACT.edge, this.at);
    if (!(gap > 0.026 && gap < 0.34)) return false;
    const at = this.at.applyMatrix4(this.transform.copy(this.edge).invert());
    if (at.z < 0.25) return false;
    const length = at.length();
    this.fitted = attack;
    at.normalize().applyQuaternion(this.hands.sword);
    start.set(0, 0, 1).applyQuaternion(this.hands.sword);
    const offset = this.turn.identity().rotateTowards(this.chest.setFromUnitVectors(start, at), 0.16);
    const slide = T.MathUtils.clamp(length - DIM.drawnTip, 0, 0.06);
    // Freeze this adjustment into the same guide used by the cut.
    // Chasing a different surface on each frame makes the wrist jitter.
    this.track.guide.premultiply(offset);
    this.track.shift.addScaledVector(at, slide);
    pose.edge.premultiply(offset);
    pose.hand.addScaledVector(at, slide);
    this.hands.solve(r, pose, 0, false);
    this.place(r, pose);
    this.edgePose(r);
    return true;
  }

  edgePose(r) {
    this.transform.compose(this.grip, this.sword, r.sword.scale);
    if (this.footwork.pivot) {
      this.edge.makeRotationY(this.footwork.pivot).multiply(r.body.matrix)
        .premultiply(r.body.parent.matrixWorld).multiply(this.transform);
    } else this.edge.multiplyMatrices(r.body.matrixWorld, this.transform);
    if (r.blade && r.blade !== r.sword) this.edge.multiply(r.blade.matrix);
    this.arms = Number.isFinite(this.grip.x + this.grip.y + this.grip.z + this.sword.w + this.spine.w);
  }

  // Convert the grip into the final body frame, including hit pause.
  place(r, pose) {
    // The prop is a child of body. Convert both the authored grip and
    // its orientation into that space without a world-space round trip.
    this.chest.copy(r.body.quaternion).invert().multiply(pose.chest);
    this.spine.copy(r.pelvis.quaternion).invert().multiply(this.chest)
      .multiply(this.turn.copy(r.chest.quaternion).invert());
    this.grip.copy(this.hands.hand).applyQuaternion(this.chest);
    this.grip.add(this.hands.axis.copy(r.chest.position).applyQuaternion(this.spine)
      .add(r.spine.position).applyQuaternion(r.pelvis.quaternion)).add(r.pelvis.position);
    this.sword.copy(this.chest).multiply(this.hands.sword);
  }

  matches() {
    const p = this.p;
    return (this.arms || this.legs) && this.rig === p.rig && p.alive && !p.hitReact?.active &&
      this.state === p.state && this.key === p.anim.key;
  }

  show(render) {
    if (render) this.clearance.show();
    if (this.visible || !this.matches()) return;
    const r = this.rig;
    if (this.arms) {
      for (const saved of this.saved) saved.take();
      const h = this.hands, off = r.offHand;
      r.spine.quaternion.copy(this.spine);
      r.head.quaternion.copy(this.head);
      r.arms.R.upper.quaternion.copy(h.right.upper);
      r.arms.R.fore.quaternion.copy(h.right.lower);
      r.arms.L.upper.quaternion.copy(h.left.upper);
      r.arms.L.fore.quaternion.copy(h.left.lower);
      r.arms.L.wrist.quaternion.copy(h.left.end);
      r.sword.position.copy(this.grip);
      r.sword.quaternion.copy(this.sword);
      // The original glove driver already turned this child. The new
      // hand frame includes that roll, so it must be applied only once.
      h.pair.glove.quaternion.identity();
      h.pair.glove.position.z = -h.slide;
      off.grip.visible = this.track.pose.pair >= 0.93;
      off.open.visible = !off.grip.visible;
      off.fingers.visible = false;
      off.grip.position.set(0, 0, 0);
      off.grip.quaternion.copy(h.off);
    }
    if (this.legs) {
      for (const saved of this.boots) saved.take();
      this.footwork.show(r);
    }
    this.visible = true;
    r.body.updateMatrixWorld(true);
  }

  hide() {
    this.clearance.hide();
    if (!this.visible) return;
    if (this.arms) for (const saved of this.saved) saved.put();
    if (this.legs) for (const saved of this.boots) saved.put();
    this.rig.body.updateMatrixWorld(true);
    this.visible = false;
  }

  // A hit can ask for several intermediate poses in one simulation
  // step. Only the final one needs vertices. The glove driver stays
  // on the simulation clock, as do all bones and attachment points.
  defer(rig, skin) {
    if (!this.track || rig !== this.rig || !this.skins.includes(skin)) return false;
    this.deferred = true;
    return true;
  }

  render() {
    if (this.track && this.rig === this.p.rig && (this.deferred || this.visible)) {
      for (const skin of this.skins) skin.update();
      this.deferred = false;
    }
    this.pipeline.render();
  }

  draw(pipeline, view) {
    this.pipeline = pipeline;
    try {
      this.show(true);
      if (view?.active) view.render(this);
      else this.render();
    } finally {
      this.pipeline = null;
      this.hide();
    }
  }

  contact(view) {
    try {
      const clear = this.track && this.clearance.allowed(this.p, view);
      // The incoming edge may first meet an idle parry or held guard
      // inside step(), before any crossing is pending. Read the same
      // arm and grip transforms here that the renderer will see.
      const ready = this.p.state === 'block' || this.p.state === 'idle';
      const approach = ready && this.p.game.dragon?.mode === 'act';
      if (view.pending || view.active || clear || approach) this.show(false);
      if (clear) {
        this.clearance.solve(this.p);
        this.clearance.show();
      } else this.clearance.active = false;
      const p = this.p, a = p.atk;
      if (this.arms && this.visible && a && this.track.impact === a &&
          !view.pending && (view.active ? view.kind === 'strike' : clear) &&
          this.refine(p.rig, this.track.pose, a)) {
        this.hide();
        this.show(true);
      }
      view.step();
    } finally {
      this.hide();
      this.sampleLine();
    }
  }
}
