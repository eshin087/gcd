// ADR-hero-refine (`?thrust=e`): the sword turned in a fist that stays as it is.
//
// In the takes the forearm, the hand and the fist of a thrust are on one line, a few degrees up, and the sword rises 15 to 20
// degrees out of it. Laid level from the wrist the hand bends down on the forearm, and from the side that is the first thing
// one sees. So the arm and the hand are the take's own here and only the grip lies differently in the palm, slanted across it,
// as a sword is held to reach with its point.
//
// It is put on the joints as they are shown (graph.js), after everything else. What the wrist allows, what joins two poses and
// what is kept from one frame for the next all read the sword on the line the glove holds it on (the glove's own z).
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ease } from './phrases.js';

const rad = Math.PI / 180;
const CANT = {
  free: 17 * rad, // so far the grip turns in the palm as it is asked to ...
  most: 22 * rad, // ... and never further than this: past it the pommel is in his sleeve
  take: 9, // rad/s: the fastest it turns while a thrust asks for it (his hand turns under it meanwhile) ...
  leave: 3.5, // ... and back to the glove's own line when none does
};
// The grip leans on the first finger then, that is furthest up it, and would come out through its knuckle. So the fingers give
// way with it: from the middle of the fist up, on the side it leans to (m in the glove's axes), and by this much of its way.
const GIVE = { from: 0.006, side: [-0.004, 0.026], by: 0.6 };
const at = new Vector3(),
  axis = new Vector3(),
  back = new Quaternion(),
  held = new Matrix4(),
  tilt = new Matrix4();

export class Cant {
  turn = new Quaternion(); // the sword off the line the glove holds it on, in the glove's axes
  goal = new Quaternion();
  from = new Quaternion(); // as it was when this take began
  asked = false;
  on = false;
  reset() {
    this.turn.identity();
    this.from.identity();
    this.free();
    this.on = false;
  }
  /** Nothing asks for it now. */
  free() {
    this.goal.identity();
    this.asked = false;
  }
  /** He is on his way out of the thrust, so far (0 .. 1): it settles back into his fist as he goes, not all at once. */
  ease(home) {
    this.goal.copy(this.from).slerp(back.identity(), home);
    this.asked = true;
  }
  /** Another take begins, or his way out of one: it comes in from the sword as it lies in his hand now. */
  begin() {
    this.from.copy(this.turn);
  }
  /**
   * `line`: where the blade is to point, with the fist turned as `hand` is (one frame for both); `much`: how much of the take is
   * shown, `into`: how far he is into it from what came before (both 0 .. 1).
   */
  aim(sword, glove, hand, line, much, into) {
    this.sword = sword;
    this.glove = glove;
    at.copy(line).applyQuaternion(back.copy(hand).invert());
    axis.set(-at.y, at.x, 0);
    const far = Math.atan2(axis.length(), at.z);
    if (far > 1e-5) {
      const over = CANT.most - CANT.free;
      const angle = far <= CANT.free ? far : CANT.free + over * (1 - Math.exp((CANT.free - far) / over));
      this.goal.setFromAxisAngle(axis.normalize(), angle * Math.min(1, much));
    }
    if (into < 1) this.goal.copy(back.copy(this.from).slerp(this.goal, into));
    this.asked = true;
  }
  /** `dt` s on. */
  step(dt) {
    if (!this.asked && !this.on) return;
    this.turn.rotateTowards(this.goal, dt * (this.asked ? CANT.take : CANT.leave));
    this.on = this.asked || this.turn.angleTo(this.goal) > 1e-6;
  }
  /** The glove's skin (in its own axes) with the fingers out of the grip's way: the palm, the thumb and the tips stay. */
  give(points) {
    const out = (this.skin ??= new Float32Array(points.length));
    out.set(points);
    axis.set(0, 0, 1).applyQuaternion(this.turn);
    const x = axis.x / axis.z, y = axis.y / axis.z, lean = Math.sqrt(x * x + y * y);
    if (!(lean > 1e-5)) return out;
    const [side, wide] = GIVE.side;
    for (let k = 0; k < out.length; k += 3) {
      const up = out[k + 2] - GIVE.from;
      if (up <= 0) continue;
      const much = GIVE.by * up * ease(((out[k] * x + out[k + 1] * y) / lean - side) / wide);
      out[k] += x * much;
      out[k + 1] += y * much;
    }
    return out;
  }
  /** On the two joints as they are shown: the sword goes round the middle of the fist, and the glove on it stays put. */
  show() {
    const sword = this.sword.node.matrix, glove = this.glove.node.matrix;
    held.copy(glove);
    glove.multiply(tilt.makeRotationFromQuaternion(back.copy(this.turn).invert())); // the glove on the turned sword
    sword.multiply(held).multiply(tilt.copy(glove).invert());
  }
}
