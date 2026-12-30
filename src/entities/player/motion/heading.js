// Allow the feet and robe to follow an instantaneous retarget at the
// start of a chain link. The gameplay transform never lags. The visual
// frame catches up during startup and is restored before the next tick.
import { Matrix4 } from 'three';
import { refined } from '../refine.js';
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const wrap = (t) => Math.atan2(Math.sin(t), Math.cos(t));
const strikes = new Set(['fallingCut', 'risingCut', 'whirl', 'stab', 'slam', 'sprintSlash', 'rollCut', 'piercingGale']);
// `?cleanJoin=a`: 1/s, how soon he is seen facing his foe again out of a roll.
// The game turns him back at its fastest from the first tick; he gets up
// speed for it and settles into it.
const back = 26;
export class ActorHeading {
  original = new Matrix4();
  adjustment = new Matrix4();
  reset() {
    this.last = null;
    this.action = null;
    this.offset = 0;
    this.error = 0;
    this.turning = false;
    this.speed = this.since = 0;
  }
  present(p, root, dt, fresh) {
    if (fresh) this.reset();
    const a = p.atk;
    if (dt > 0 || fresh) {
      const e = root.matrix.elements;
      const yaw = Math.atan2(e[8], e[10]);
      const start = a && p.state === 'attack' && a !== this.action && strikes.has(a.def?.name) && !a.rip && !a.exec;
      const difference = this.last == null ? 0 : wrap(this.last - yaw);
      if (start && Math.abs(difference) > 0.175 * dt * 60) {
        this.length = clamp(
          Math.abs(difference) / 0.175 + 1.6,
          2.5,
          Math.min(10, Math.max(2.5, a.def.windup * 60 - 1))
        );
        this.time = 0;
        this.error = difference;
      } else if (!a || a !== this.action || p.state !== 'attack') this.error = 0;
      this.offset = 0;
      if (this.error) {
        this.time += dt * 60;
        const u = clamp(this.time / this.length, 0, 1);
        if (u >= 1 || a.t + 1 / 120 >= a.def.windup) this.error = 0;
        else this.offset = this.error * (1 - u) ** 2 * (1 + 1.24 * u);
      } else this.settle(p, difference, dt);
      this.state = p.state;
      this.action = a;
      this.last = yaw + this.offset;
    }
    if (!this.offset) return;
    this.root = root;
    this.original.copy(root.matrix);
    this.auto = root.matrixAutoUpdate;
    root.matrixAutoUpdate = false;
    root.matrix.multiply(this.adjustment.makeRotationY(this.offset));
    root.updateMatrixWorld(true);
  }
  settle(p, behind, dt) {
    if (this.state === 'roll' && p.state !== 'roll') {
      this.turning = !!p.lockOn && refined('cleanJoin') !== '0';
      this.speed = this.since = 0;
    }
    if (!this.turning) return;
    if (p.atk || p.state === 'roll') {
      this.turning = false;
      return;
    }
    const pull = (this.speed + back * behind) * dt,
      fade = Math.exp(-back * dt);
    this.offset = (behind + pull) * fade;
    this.speed = (this.speed - back * pull) * fade;
    this.since += dt;
    if (this.since < 0.2 || Math.abs(this.offset) + Math.abs(this.speed) * 0.02 > 0.003) return;
    this.turning = false;
    this.offset = 0;
  }
  restore() {
    if (!this.root) return;
    const root = this.root;
    this.root = null;
    root.matrix.copy(this.original);
    root.matrixAutoUpdate = this.auto;
    root.updateMatrixWorld(true);
  }
}
