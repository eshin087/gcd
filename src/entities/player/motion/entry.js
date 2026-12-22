// Optional lead-in for abrupt clip changes. The sword returns to its exact
// production path before the glow, trade window, edge glint or trail sample.
// SlashFx starts recording at half windup. Player._bladeLight is earlier
// on a fast swing. Never adjust active, held, interrupted or finishing hits.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ease } from './phrases.js';

const pos = new Vector3(),
  rot = new Quaternion(),
  size = new Vector3();
const delta = new Vector3(),
  point = new Vector3();
const inverse = new Matrix4();

export function canEase(p) {
  const a = p.atk;
  if (
    p.state !== 'attack' ||
    !a ||
    a.pending ||
    a.exec ||
    a.rip ||
    a.quick ||
    a.def.dash ||
    a.hit ||
    a.gust ||
    a.impact ||
    a.glintZ != null ||
    a.glint ||
    p.anim.toss?.eff > 0.001 ||
    p.hitReact?.active ||
    p.game.hitstopTimer > 0 ||
    p.slashFx?.np > 0 ||
    p.slashFx?.nb > 0
  )
    return false;
  return a.t < Math.min(a.def.windup * 0.5, a.def.windup - 0.06);
}

export class Entry {
  last = new Vector3();
  turn = new Quaternion();
  change = new Matrix4();
  constructor(graph, rig) {
    this.mount = graph.add(rig.sword);
  }
  apply(p, right, body, dt, fresh, enabled) {
    const { mount, change } = this;
    this.changed = false;
    const carried = !fresh && this.gather === p.atk;
    this.gather = null;
    mount.local.copy(mount.node.matrix);
    mount.source.decompose(pos, rot, size);
    change.identity();
    if (enabled && !fresh && canEase(p)) {
      const w = p.atk.def.windup;
      const room = Math.min(0.5 * w, w - 0.06) - p.atk.t;
      const gap = this.last.distanceTo(pos);
      const thrust = p.anim.atkAnim?.clip === 'straightThrustB' && (carried || this.last.x > 0.14);
      const k = Math.min(0.42, 1 - (6 * dt) / Math.max(1e-5, gap)) * ease(room / 0.017);
      if (k > 0 || thrust) {
        if (thrust) {
          // Start the return on the first unlit sample. The fourth cut
          // otherwise pulls the hand behind the body and immediately
          // back through it. Keep the fist in front of the opposite rib
          // until the authored thrust takes over. Units are actor metres.
          this.gather = p.atk;
          const step = dt / (dt + Math.max(room, dt));
          pos.copy(this.last).lerp(point.set(-0.21, 0.97, 0.36), step);
          rot.identity().slerp(this.turn, 1 - 0.86 * step);
        } else {
          pos.lerp(this.last, k);
          rot.slerp(this.turn, k);
        }
        mount.solved.compose(pos, rot, size);
        inverse.copy(mount.source).invert();
        change.multiplyMatrices(mount.solved, inverse);
        // Shorten the path if the proposed mount would be beyond reach.
        const end = point.copy(right.source).applyMatrix4(change);
        const start = right.upper.position;
        delta
          .subVectors(end, start)
          .clampLength(0, right.span - 0.045)
          .add(start)
          .sub(end);
        pos.add(delta);
        mount.solved.setPosition(pos);
        mount.relative(body);
        change.multiplyMatrices(mount.solved, inverse);
        right.goal.copy(right.source).applyMatrix4(change);
        if (right.glove) right.glove.source.premultiply(change);
        this.changed = true;
      }
    }
    this.last.copy(pos);
    this.turn.copy(rot);
  }
}
