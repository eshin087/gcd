import * as THREE from 'three';
import { P, to3 } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, damp, lerp, smoothstep } from '../../../core/math.js';
import { anatomy } from '../duelist/anatomy.js';

// ANSELM ON HIS JETS BETWEEN MOVES, DRAWN (`?anatomy=poses`; ADR-boss-anatomy): the jet step, its deep stop and the hover of phases 3
// and 4 (moves: boost.js; the layers the fight's body has: posesBoost.js boostLoco). There each of them was on or off, so his arms
// and legs were somewhere else a frame later, he dashed on his knees and stopped a hand's breadth over the floor.
//
//   the step   he sinks into it (`pre`), is stretched out behind his chest in four frames, the legs long and together; at a corner he
//              leans into the turn; before he is there his legs come forward to stop him
//   the stop   on the floor, whatever height the jets had him at: the front sole flat, the chest down over it, then up off that leg
//   the hover  his legs hang from the hip, one behind the other, and lag behind the way he drifts. The trunk is still (no bob)
//
// Laid over his footwork's pose (DRAWN_POSES.loco). While he is off the floor or in the stop his feet are where this has them
// (`pilot.aloft`, anim.js _feet), and the foot planner takes them over again where they are. Drawn only.

const ANK = DIM.ankle;
export const FLIGHT = Object.freeze({
  dash: [0.07, 0.08], stop: [0.075, 0.42], hover: [0.24, 0.1], // s: in, out
  brace: 0.14, // s before he is there his legs come forward
  leave: 0.16, // s: his feet off the floor again as the jets lift him out of the stop (his body comes up in `stop`: his toes trailed over the floor for that long)
  feet: 0.12, // s: from where the planner had a foot to where this has it
  lag: 9, // 1/s: how his legs come after the way he drifts
});

// what a layer sets: [index, value | [x, y, z]] in the order below
const LAY = (o) => Object.freeze(Object.entries(o).map(([k, v]) => [P[k], v]));
const DASH = LAY({ bodyX: 0, bodyY: -0.15, bodyZ: 0, pitch: 0.52, yaw: -0.08, pelvY: 0, pelvX: 0, pelvZ: 0, spX: 0.08, spY: 0, spZ: 0, hdX: -0.46, hdY: 0.06, rH: [-0.1, -0.42, -0.24], rP: [-0.3, 0.1, -1], lH: [0.1, -0.4, -0.28], lP: [0.3, 0.1, -1] });
const BRACE = LAY({ bodyY: -0.19, bodyZ: -0.04, pitch: 0.1, yaw: -0.2, pelvY: -0.06, spX: 0.05, spY: -0.04, hdX: 0.02, hdY: 0.24, rH: [-0.16, -0.24, 0.1], rP: [-0.7, -0.2, -0.7], lH: [0.16, -0.22, 0.28], lP: [0.8, -0.4, -0.4] });
const legs = (rF, lF, rK, lK, flat, rFy = 0, lFy = 0) => ({ rF, lF, rK, lK, flat, rFy, lFy });
const FLY = legs([-0.09, 0.27, -0.67], [0.09, 0.32, -0.62], [-0.1, -0.3, 1], [0.1, -0.2, 1], 0), REACH = legs([-0.21, ANK + 0.06, -0.42], [0.19, ANK + 0.05, 0.46], [-0.3, -0.1, 1], [0.25, 0.3, 0.9], 0.7, -0.4, 0.1);

const ARMS = [P.rH, P.lH];
const toward = (v, to, [up, down], dt) => (to > v ? Math.min(to, v + dt / up) : Math.max(to, v - dt / down));
const ease = (x) => x * x * (3 - 2 * x);

export class Flight {
  /** `D`: the drawn body (duelist/drawnBody.js); `stop`: the pose of the deep stop, whole (drawnBoost.js). */
  constructor(D, stop) {
    this.D = D;
    this.pre = this.dash = this.stop = this.stand = this.air = this.brace = this.vx = this.vz = this.x = this.z = 0;
    this.on = false; // his feet are this one's
    this.hold = 0;
    this.off = new Float64Array(6);
    const [az, el] = stop.sw, c = Math.cos(el);
    this.pose0 = LAY({ bodyX: stop.bX, bodyY: stop.bY, bodyZ: stop.bZ, pitch: stop.pitch, yaw: stop.yaw, roll: stop.roll, pelvX: stop.hipX, pelvY: stop.hip, pelvZ: stop.hipZ, spX: stop.spX, spY: stop.spY, spZ: stop.spZ, hdX: stop.hdX, hdY: stop.hdY, rH: stop.rH, rP: stop.rP, lH: stop.lH, lP: stop.lP, swD: [c * Math.sin(az), Math.sin(el), c * Math.cos(az)], swF: stop.swF });
    // (the foot behind him stands on its ball: its toes were 2 cm in the floor)
    this.legs0 = legs([stop.rF[0], stop.rF[1] + 0.014, stop.rF[2]], stop.lF, stop.rK, stop.lK, stop.flat, stop.rFy, stop.lFy);
    const own = D.body.before;
    D.body.before = (dt) => {
      own.call(D.body, dt);
      this.step(dt);
    };
    Object.defineProperty(D.pilot, 'aloft', { configurable: true, get: () => this.on || Object.getPrototypeOf(D.pilot).aloft });
  }

  step(dt) {
    const { d, B } = this.D, J = d.mode === 'foot' ? d.parts?.boost?.step : null, S = d.T.boost?.step, foot = d.mode === 'foot' && !!B.pieces?.poses;
    const stop = !!J && J.brake >= 0, going = !!J && !stop && J.t >= J.pre, x = d.position.x, z = d.position.z;
    let left = 9;
    if (going && J.leg === J.legs.length - 1) left = Math.sqrt((2 * Math.hypot(J.legs[J.leg].x - x, J.legs[J.leg].z - z)) / (S?.decel ?? 60));
    if (!(dt > 0)) return;
    this.pre = !foot ? 0 : J && !stop && !going ? smoothstep(0, 1, J.t / Math.max(1e-3, J.pre)) : toward(this.pre, 0, FLIGHT.dash, dt);
    this.dash = !foot ? 0 : toward(this.dash, going ? 1 : 0, FLIGHT.dash, dt);
    this.stop = !foot ? 0 : toward(this.stop, stop ? 1 : 0, FLIGHT.stop, dt);
    this.brace = !foot ? 0 : going ? smoothstep(FLIGHT.brace, 0.02, left) : toward(this.brace, 0, FLIGHT.stop, dt);
    const over = d.position.y / B.drawScale, high = foot && !stop && (d.pilot.fsHoverK > 0.02 || over > 0.03);
    this.air = !foot ? 0 : toward(this.air, high ? 1 : 0, FLIGHT.hover, dt);
    this.stand = high ? toward(this.stand, 0, [1, FLIGHT.leave], dt) : this.stop;
    // the way he drifts, as he stands to it
    const s = Math.sin(d.yaw), c = Math.cos(d.yaw), k = 1 / (B.drawScale * dt), wx = (x - this.x) * k, wz = (z - this.z) * k, far = Math.hypot(wx, wz) > 9;
    this.vx = damp(this.vx, far ? 0 : wx * c - wz * s, FLIGHT.lag, dt);
    this.vz = damp(this.vz, far ? 0 : wx * s + wz * c, FLIGHT.lag, dt);
    this.x = x;
    this.z = z;
    const on = foot && (going || stop || this.dash > 0.02 || this.air > 0.02);
    if (on && !this.on) this.hold = 1;
    else this.hold = Math.max(0, this.hold - dt / FLIGHT.feet);
    this.on = B.hangs = on;
    B.stands = stop && foot; // (trunk.js `follow`: the hero ran past him as he braked, and he whirled round on both soles)
    B.rides = on ? Math.max(0, over) : 0; // (trunk.js `leapt`, anim.js `_leg`: how far under his root the street is. His feet stood on the air at its height, in the stop too)
    B.hovers = ease(this.air); // (walk.js: no stride in his hips, his chest and his arms)
  }

  pose(p, A) {
    const h = ease(this.air), k = ease(this.dash) * (1 - this.brace), b = ease(this.stop), m = ease(this.brace) * (1 - b), c = this.pre, l = ease(this.stand), y = this.D.d.position.y / A.drawScale, down = y * Math.max(b, m);
    if (!(h + k + b + m + c > 0.01)) return;
    if (h > 0.01) {
      const w = h * (1 - Math.max(k, m, b)), t = A.time, vz = clamp(this.vz, -3, 3.5), vx = clamp(this.vx, -3, 3);
      p[P.bodyY] = lerp(p[P.bodyY], -0.04, w);
      p[P.pitch] += (0.05 + 0.045 * vz) * w;
      p[P.roll] -= 0.04 * vx * w;
      p[P.hdX] -= (0.04 + 0.036 * vz) * w;
      this._legs(p, A, HANG, h * (1 - Math.max(k, m, l)), -0.03 * vx, 0.012 * vz + 0.008 * Math.sin(t * 1.1), -0.055 * vz + 0.012 * Math.sin(t * 1.35), 0.022 * Math.abs(vz));
      // (his arms as they are when he stands, a little behind the way he drifts)
      for (const o of ARMS) {
        p[o] -= 0.02 * vx * w;
        p[o + 1] += 0.006 * Math.abs(vz) * w;
        p[o + 2] += (-0.04 * vz + 0.008 * Math.sin(t * 1.2 + o)) * w;
      }
    }
    if (c > 0.01) {
      p[P.bodyY] -= 0.1 * c;
      p[P.pitch] += 0.16 * c;
      p[P.spX] += 0.05 * c;
      p[P.hdX] -= 0.14 * c;
      p[P.rH + 2] -= 0.1 * c;
      p[P.lH + 2] -= 0.08 * c;
    }
    if (k > 0.01) {
      lay(p, DASH, k);
      p[P.yaw] += A.turnLag * 0.8 * k;
      p[P.roll] = lerp(p[P.roll], clamp(0.7 * A.turnLag, -0.5, 0.5), k);
      this._legs(p, A, FLY, k, 0, 0, 0);
    }
    if (m > 0.01) {
      lay(p, BRACE, m);
      this._legs(p, A, REACH, m, 0, 0, 0);
    }
    if (b > 0.01) {
      lay(p, this.pose0, b);
      this._legs(p, A, this.legs0, l, 0, 0, 0);
    }
    if (down > 0) {
      const to = y * Math.max(l, m);
      p[P.bodyY] -= down;
      p[P.rF + 1] -= to;
      p[P.lF + 1] -= to;
    }
    // from where the planner had them
    const f = this.off;
    if (this.hold === 1) for (let i = 0; i < 3; i++) (f[i] = A.cur[P.rF + i] - p[P.rF + i]), (f[i + 3] = A.cur[P.lF + i] - p[P.lF + i]);
    if (this.hold > 0) {
      const w = ease(this.hold);
      for (let i = 0; i < 3; i++) (p[P.rF + i] += f[i] * w), (p[P.lF + i] += f[i + 3] * w);
    }
  }

  /** Both legs to `L`, by `w` (`up` m higher: a leg that trails hangs its toes); turned with a body that comes round after its root. */
  _legs(p, A, L, w, dx, dy, dz, up = 0) {
    const a = A.turnLag, c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i < 2; i++) {
      const F = i ? L.lF : L.rF, K = i ? L.lK : L.rK, x = F[0] + dx, z = F[2] + dz * (i ? 1 : 1.25);
      to3(p, i ? P.lF : P.rF, x * c + z * s, F[1] + up + dy * (i ? 1 : -1), z * c - x * s, w);
      to3(p, i ? P.lK : P.rK, K[0], K[1], K[2], w);
      const y = i ? P.lFy : P.rFy;
      p[y] = lerp(p[y], (i ? L.lFy : L.rFy) + a, w);
    }
    p[P.footFlat] = lerp(p[P.footFlat], L.flat, w);
  }
}

// ---------------------------------------------------------------- the nozzles
const GIMBAL = 0.7; // rad: how far a nozzle gives toward the way it is to push
const BACK = ['backR', 'backL'];
const _o = new THREE.Vector3(), _l = new THREE.Vector3(), _x = new THREE.Vector3(), _sum = new THREE.Vector3();
/**
 * The flame of `part` leaves along its nozzle: the way it was drawn (`D`, a unit vector, world) stood 60 to 130 degrees off the bell it
 * came out of (a calf's pointed up while its fire went down). The bell turns toward `D` as far as it gives, `D` becomes the way it
 * points then, `P` its mouth. Without a body of his own `D` stays.
 */
export function nozzleWay(d, part, P, D) {
  const W = d.rig?.root?.userData?.fsDress?.weapons, own = !!d.drawn && anatomy().poses, two = part === 'back';
  _sum.set(0, 0, 0);
  for (let i = 0; i < (two ? 2 : 1); i++) {
    const N = W?.[two ? BACK[i] : part], n = N?.meshes?.[0];
    if (!N?.pivot || !n) return D;
    if (!own) {
      if (n.quaternion.w !== 1) n.quaternion.identity();
      continue;
    }
    // (in the pivot's own axes, its stretch taken out)
    const s = N.pivot.scale;
    _o.setFromMatrixPosition(N.pivot.matrixWorld);
    N.pivot.worldToLocal(_l.copy(D).add(_o)).multiply(s).normalize();
    _x.set(_l.z, 0, -_l.x);
    if (!(_x.lengthSq() > 1e-8)) _x.set(1, 0, 0);
    n.quaternion.setFromAxisAngle(_x.normalize(), Math.min(Math.acos(clamp(_l.y, -1, 1)), GIMBAL));
    _l.set(0, 1, 0).applyQuaternion(n.quaternion);
    if (!two) N.pivot.localToWorld(P.copy(_l).multiplyScalar(0.062));
    _sum.add(N.pivot.localToWorld(_l.divide(s)).sub(_o).normalize());
  }
  return _sum.lengthSq() > 0.01 ? D.copy(_sum).normalize() : D;
}

const HANG = legs([-0.12, 0.04, -0.13], [0.1, 0.09, 0.05], [-0.25, 0, 1], [0.2, 0.05, 1], 0.12, -0.3, 0.12);

function lay(p, L, w) {
  for (const [i, v] of L) {
    if (typeof v === 'number') p[i] += (v - p[i]) * w;
    else to3(p, i, v[0], v[1], v[2], w);
  }
}
