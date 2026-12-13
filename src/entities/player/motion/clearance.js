// Keep a *resting* opposing edge clear of the approaching player's
// silhouette. Incoming attacks, guards and live crossings own their
// entire pose. This is used only by the existing sword contact view.
import * as T from 'three';
import { ContactBody } from '../../../combat/contact.js';
import { ContactPose } from '../../../combat/contactPose.js';

const identity = new T.Quaternion();
export class Clearance {
  constructor() {
    this.pose = new ContactPose();
    this.body = new ContactBody(T);
    this.lift = new T.Quaternion();
    this.lean = new T.Quaternion();
    this.active = this.shown = false;
  }

  allowed(p, view) {
    const d = p.game.dragon;
    return d && view && !view.pending && !p.atk?.rip && !p.atk?.exec &&
      (p.anim.key === 'loco' || p.anim.key === 'attack' || p.anim.key === 'charge' ||
        p.anim.key === 'roll' || p.anim.key === 'backstep' || p.anim.key === 'block') && (!view.active || view.kind === 'strike') &&
      (d.mode === 'foot' || d.mode === 'react') && !d.brain?.act &&
      p.position.distanceToSquared(d.position) < 9 && view.accepts(d);
  }

  solve(p) {
    const { foe } = this.pose, d = p.game.dragon, b = this.body;
    if (!b.fromRig(p.rig, p.drawScale)) {
      this.active = false;
      return;
    }
    foe.read(d.rig, d.rig.sword, d.kit.blade.guard, d.kit.blade.tip);
    // Release progressively so a small change in the closest point
    // cannot flip the bend to the other side of an arm or the hood.
    const dt = p.game.dt;
    const hold = Math.exp(-16 * dt);
    if (!this.active) {
      this.lean.identity();
      this.lift.identity();
    }
    foe.lean.slerp(this.lean, hold);
    foe.lift.slerp(this.lift, hold);
    foe.update();
    // Include the lower legs. A low resting blade can otherwise pass
    // through the forward knee as the actors settle after a dash.
    for (let i = 0; i < 5; i++) {
      let moved = false;
      for (let j = 0; j < b.n; j++) {
        if (foe.repel(b.a[j], b.b[j], b.r[j] + 0.068)) moved = true;
      }
      if (!moved) break;
    }
    this.lean.rotateTowards(foe.lean, dt * 8.5);
    this.lift.rotateTowards(foe.lift, dt * 15);
    this.active = this.lift.angleTo(identity) + this.lean.angleTo(identity) > 0.001;
    foe.lean.copy(this.lean);
    foe.lift.copy(this.lift);
  }

  show() {
    if (!this.active || this.shown) return;
    this.shown = true;
    this.pose.foe.apply(1);
  }

  hide() {
    if (!this.shown) return;
    this.pose.foe.restore();
    this.shown = false;
  }
}
