// The game still advances the garment springs, ambient wind and collision
// response. Delay only the last fold of each animated sheet. The original
// skin bindings and leg clearance pass are retained by Graph.
import { Quaternion, Vector3 } from 'three';

const downArm = new Vector3(),
  direction = new Vector3(),
  identity = new Quaternion();
const target = new Quaternion(),
  lag = new Quaternion();
export class Drape {
  pieces = [];
  constructor(graph, rig, left, right) {
    const seen = new Set();
    // The upper panels are bound to auxiliary joints, not to the humeri.
    // Rebuild the same fraction of each upper-arm swing at the solved pose.
    for (const f of rig.follows ?? []) {
      if (!f.arm || !f.joint || !rig.arms[f.arm] || seen.has(f.joint)) continue;
      seen.add(f.joint);
      const arm = f.arm === 'L' ? left : right;
      this.pieces.push({ frame: graph.add(f.joint), filtered: new Quaternion(), arm, share: f.k, rate: 47, max: 0.06 });
    }
    for (const group of [rig.coat, rig.streamers]) {
      for (const chain of group) {
        const nodes = chain.segs;
        if (!nodes?.length) continue;
        const tail = nodes[nodes.length - 1];
        if (!tail || seen.has(tail)) continue;
        seen.add(tail);
        const hem = group === rig.coat;
        this.pieces.push({
          frame: graph.add(tail),
          filtered: new Quaternion(),
          rate: hem ? 31 : 23,
          max: hem ? 0.062 : 0.103,
        });
      }
    }
  }
  follow(p, dt, fresh) {
    const down = p.state === 'knockdown' || p.state === 'dead' || p.state === 'roll';
    for (const piece of this.pieces) {
      const { frame, filtered, rate, max } = piece;
      const n = frame.node;
      if (piece.arm) {
        const arm = piece.arm;
        downArm.set(arm.left ? 0.12 : -0.12, -1, 0).normalize();
        direction.set(0, -1, 0).transformDirection(arm.upper.local);
        target.setFromUnitVectors(downArm, direction).slerp(identity, 1 - piece.share);
      } else target.copy(n.quaternion);
      if (fresh || down) filtered.copy(target);
      else filtered.slerp(target, 1 - Math.exp(-rate * dt));
      lag.copy(target).rotateTowards(filtered, max);
      frame.local.compose(n.position, lag, n.scale);
    }
  }
}
