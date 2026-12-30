// ADR-hero-refine (`?thrust=f`): the cloth of the sword's upper arm stays still through a thrust.
//
// The sleeve is a rigid piece on the upper arm, and TripoGrip turns it back about the arm's length by most of the arm's own
// twist, so that its cap sits on the shoulder. It reads that twist off the simulated arm. Behind a thrust that arm is another
// one: it crosses the place where a twist jumps from one side to the other, and it goes on turning while the drawn arm is
// still. The cloth then rolled 200 degrees round a drawn arm in two frames as he launched, or 80 degrees in the hold.
//
// Here a thrust says itself how its sleeve lies on the drawn arm at each frame (level.js, `cloth`), so that seen from outside
// it does not turn from the wind-up until the arm is drawn back. It goes with the arm from the start of the wind-up, and what
// it still has to turn to get there goes out of it at a steady pace; and so it goes back.
import { Quaternion, Vector3 } from 'three';

const PACE = { take: 8, leave: 3 }; // rad/s, into a thrust's own and back to the rule
const Y = new Vector3(0, 1, 0),
  q = new Quaternion();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class SleeveTurn {
  now = 0; // the turn it is drawn with, rad about the upper arm's own y
  goal = 0;
  last = 0; // that, a tick ago
  much = 0;
  asked = false;
  on = false;
  held = false; // it is there, or on its way there: not on the way back
  constructor(player) {
    this.player = player;
  }
  reset() {
    this.asked = this.on = this.held = false;
  }
  free() {
    this.asked = false;
  }
  /** A thrust wants it at `turn`, as far as `much` (0 .. 1); the rest is the rule's. */
  aim(turn, much) {
    if (much <= 0) return;
    this.coming = much >= (this.on ? this.much : 0);
    this.goal = turn;
    this.much = much;
    this.asked = true;
  }
  step(dt) {
    if (!this.asked && !this.on) return;
    const { grip } = this, rule = grip?.sleeve;
    if (!Number.isFinite(rule)) return this.reset();
    if (!this.on) this.now = rule;
    const { goal, asked } = this, come = asked && this.coming;
    if (come && this.held) this.now += wrap(goal - this.last);
    const off = wrap((come ? goal : asked ? rule + wrap(goal - rule) * this.much : rule) - this.now);
    const most = dt * (come ? PACE.take * this.much : PACE.leave);
    this.now += Math.max(-most, Math.min(most, off));
    this.on = asked || Math.abs(off) > most;
    if (!asked) this.much = 0;
    this.held = come;
    this.last = goal;
  }
  get grip() {
    return this.player.anim.tripoGrip;
  }
  put(angle) {
    q.setFromAxisAngle(Y, angle);
    for (const m of this.grip.twistMeshes) {
      m.o.quaternion.copy(m.q).premultiply(q);
      m.o.position.copy(m.p).applyQuaternion(q);
    }
  }
  /** On the pieces as they are shown, and back as the rule has them. */
  show() {
    this.shown = true;
    this.put(this.now);
  }
  restore() {
    if (!this.shown) return;
    this.shown = false;
    this.put(this.grip.sleeve);
  }
}
