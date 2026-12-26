import { P, N } from '../../player/anim.js';
import { clamp, wrapAngle } from '../../../core/math.js';

// HE RUNS THROUGH A BLOW (`?anatomy=legs`; ADR-boss-anatomy): one that stays lit (`sustain`) while his root goes a good way: Xin Yi
// round the hero, both guns on him. The clip has one stance for all of it, and the planner of a move's steps (footwork.js) is for
// steps, not for a run: he slid sideways at 6.5 m/s with a leg dragged after him. Here the clip keeps his chest, his head and his
// arms, on what he aims at, and his legs and hips are those of his run (walk.js), turned to the way he goes as far as a back turns.

// model m/s from which on he runs; rad his hips turn from his chest; how quick the hips come and go (rad/s); m in one frame: put there
const PACE = 1.8, TWIST = 1, W = 15, PUT = 0.3;
const HIP = 0, LEAN = 5, CH = [P.pelvY, P.bodyY, P.bodyX, P.bodyZ, P.pelvX, P.pitch, P.roll, P.pelvZ];
const LEGS = [P.rF, P.rF + 1, P.rF + 2, P.lF, P.lF + 1, P.lF + 2, P.rFy, P.lFy, P.rFf, P.lFf, P.footFlat];

export class Strides {
  /** `A`: the drawn animator. */
  constructor(A) {
    this.A = A;
    this.on = false;
    this.q = new Float32Array(N); // his run, whole
    this.at = new Float32Array(CH.length); // what his hips have of it, and how fast that changes
    this.v = new Float32Array(CH.length);
    this.to = new Float32Array(CH.length);
    this.live = false;
    this.px = this.pz = 0;
  }

  /** Does he go on foot through the blow that is on? */
  _goes() {
    const A = this.A, h = A.host, pl = A.player, act = h?.mode === 'act' ? h.brain?.act : null;
    if (!act || pl.aloft || pl.position.y > 0.03 || !pl.atk?.def?.kit?.duelLoco || A.speedS / A.drawScale < (this.on ? 0.5 : 1) * PACE) return false;
    for (const b of act.beats) {
      const S = b.def.sustain;
      if (S && act.t > b.impact && act.t < b.impact + S.dur) return true;
    }
    return false;
  }

  /** The run's legs and hips into the pose; true: his feet are the walk's (anim.js _feet). */
  step(dt) {
    const A = this.A, cur = A.cur, D = this.to, was = this.on, at = A.player.position, jx = at.x - this.px, jz = at.z - this.pz;
    this.px = at.x;
    this.pz = at.z;
    this.on = this._goes();
    if (!this.on && !this.live) return false;
    D.fill(0);
    if (this.on) {
      if (Math.hypot(jx, jz) > PUT) {
        // (the fight sets him on his ring in one frame: his feet go with him)
        for (const F of A.feet) {
          F.wx += jx;
          F.wz += jz;
        }
        A.speedSV = 0;
      }
      if (!was) {
        // (the foot behind goes first; the other one's place in the stride is in the air already: it takes a step to it)
        const [R, L] = A.feet, along = (F) => F.ox * A.mx + F.oz * A.mz, first = along(L) < along(R) ? L : R;
        A.phase = A.gait.beta + (first === L ? 0 : 0.5);
        for (const F of A.feet) F.prevU = F === first ? 0 : 1;
        A.yawWas = undefined; // (they lift off as they stood: drawnAnim.js _round)
      }
      const q = this.q, o = A.off, az = o?.az, el = o?.el;
      q.set(cur);
      A.player.atk.def.kit.duelLoco(q, A);
      if (o) (o.az = az), (o.el = el);
      const chest = cur[P.yaw] + cur[P.pelvY] + cur[P.spY];
      CH.forEach((c, i) => { D[i] = i === LEAN || i === LEAN + 1 ? q[c] : q[c] - cur[c]; });
      D[HIP] = chest + clamp(wrapAngle(q[P.yaw] + q[P.pelvY] - chest), -TWIST, TWIST) - cur[P.yaw] - cur[P.pelvY];
      for (const i of LEGS) cur[i] = q[i];
      // (a knee's way is told from his body's front)
      const by = q[P.yaw] - cur[P.yaw], c = Math.cos(by), s = Math.sin(by);
      for (const i of [P.rK, P.lK]) {
        cur[i] = q[i] * c + q[i + 2] * s;
        cur[i + 1] = q[i + 1];
        cur[i + 2] = q[i + 2] * c - q[i] * s;
      }
    }
    this.live = this.on;
    for (let i = 0; i < CH.length; i++) {
      this.v[i] += (W * W * (D[i] - this.at[i]) - 2 * W * this.v[i]) * dt;
      this.at[i] += this.v[i] * dt;
      if (Math.abs(this.at[i]) > 1e-3 || Math.abs(this.v[i]) > 1e-2) this.live = true;
      cur[CH[i]] += this.at[i];
    }
    cur[P.spY] -= this.at[HIP]; // (his chest stays)
    cur[P.spZ] -= 0.6 * this.at[7];
    return this.on;
  }
}
