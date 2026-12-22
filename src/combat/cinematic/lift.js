// Presentation of detachable scenery in Halcyon Plaza.
// The world stores the original floor of a section on the parent node,
// then carries the pivot in absolute metres. Subtract that floor exactly
// once in the matrix read by RigidBones. The object, pivots, movement,
// sweep, target and its time of flight remain the world's unmodified data.
import { cos, sin, min, max, abs, gate, sat, v3, PI } from './pen.js';

// Support functions for the two real boxes and wheel rims, evaluated
// along the street normal. A turning car touches on its roof or corners,
// not at the centre of its floor pan. Use the view matrix only.
export function clearance(b) {
  const m = b.body.matrixWorld.elements;
  const a = b.def.carRy,
    h = b.def.carHalf,
    w = b.def.carSide;
  const x = abs(m[1] * cos(a) - m[9] * sin(a)),
    z = m[1] * sin(a) + m[9] * cos(a);
  const y = m[5],
    up = max(y, 0),
    down = min(y, 0);
  // Boxes in this set specify their bottoms, not their centres.
  const shell = x * w + max(z * h - 0.9 * down, -z * h - 0.72 * down) - 0.28 * up;
  const cab = x * w * 0.84 + max(abs(z) * h * 0.5 + 0.15 * z - 0.9 * y, abs(z) * h * 0.35 + 0.185 * z - 1.38 * y);
  const wheel = x * (w + 0.05) + abs(z) * (h - 0.62) + 0.32 * (Math.hypot(y, z) - y);
  const lights = x * w * 0.9 + max(-z * (h + 0.02) - y * 0.67, z * (h + 0.02) - y * 0.83) + 0.05 * abs(y);
  return max(shell, cab, wheel, lights);
}

export class Lift {
  constructor() {
    this.car = null;
    this.cast = v3();
    this.axis = v3();
    this.grip = v3();
    this.exit = v3();
    this.fade = null;
    this.before = 1;
    this.piece = null;
  }
  reset() {
    if (this.fade) this.fade.value = this.before;
    this.car = null;
    this.cast.set(0, 0, 0);
    this.fade = this.piece = null;
    this.exit.set(0, 0, 0);
  }
  carried(a, c, d) {
    const terr = d.terrain;
    if (!terr) return;
    const b = terr.held,
      k = b?.kind;
    if (k === 'car' && c.name === 'curbside' && a.allows(c.name) && b.def?.carSide) {
      this.car = b;
      const m = b.body.matrixWorld,
        H = c.pose,
        seat = this.grip;
      // The reference pose carries one-handed. The original pose
      // balances the same floor pan on the midpoint of the palms.
      const x = b.px,
        z = b.pz;
      seat.lerpVectors(H.hand, H.off, 0.5);
      if (terr.carryPalm) seat.copy(H.hand);
      const u = c.i ? 1 : gate(c.u, 0.446, 0.671);
      this.cast.set(seat.x - x, seat.y - 0.192 - b.py, seat.z - z);
      m.copy(b.pivot.matrixWorld);
      m.setPosition(b.x + (seat.x - b.x) * u, 0.014 + (seat.y - 0.206) * u, b.z + (seat.z - b.z) * u);
    }
    if (this.car && this.car.state === 4) {
      const p = this.car,
        m = p.body.matrixWorld,
        fade = 1 - sat(p.t / p.T);
      m.copy(p.pivot.matrixWorld);
      // Roll around the cabin rather than its bottom. Blend the
      // seat offset out gently, leaving clearance until the landing.
      const y = p.py + this.cast.y * fade + 0.49 * (1 - m.elements[5]);
      const foot = clearance(p) + 0.014 + 0.163 * fade;
      const height = 0.5 * (y + foot + Math.hypot(y - foot, 0.205 * fade));
      m.setPosition(p.px + this.cast.x * fade, height, p.pz + this.cast.z * fade);
    } else if (this.car !== b || this.car?.state !== 3) this.car = null;
    if (this.piece && this.piece.state !== 3 && this.piece.state !== 4) this.piece = null;
    if (k === 'towerTop' && c.name === 'fallingSky' && a.allows('fallingSky')) this.piece = b;
    if ((k === 'statueArm' || k === 'lamp') && c.name === 'monument' && a.allows('monument')) {
      this.piece = b;
      const m = b.body.matrixWorld,
        H = c.pose;
      // The far end sweeps across with the hand, then stands upright
      // before release. Anchor in the palms used by the live carrier.
      const h = this.grip.lerpVectors(H.hand, H.off, 0.5);
      if (c.b.halArm === 'throw') {
        const d1 = (b.px - h.x) ** 2 + (b.pz - h.z) ** 2;
        const d2 = (b.px - H.hand.x) ** 2 + (b.pz - H.hand.z) ** 2;
        if (d2 < d1) h.lerp(H.hand, gate(c.u, 0.05, 0.28));
      }
      this.exit.set(h.x - b.px, h.y - b.py, h.z - b.pz);
      const x = h.x - H.spine.x,
        z = h.z - H.spine.z,
        yaw = d.yaw;
      const turn = Math.atan2(x * cos(yaw) - z * sin(yaw), max(0.238, x * sin(yaw) + z * cos(yaw)));
      const lift = c.b.halArm === 'throw' ? gate(c.u, 0.09, 0.86) : c.i === 0 ? 1 - gate(c.u, 0.49, 0.972) : 0;
      const angle = yaw + turn * (k === 'lamp' ? 0.81 : 1) * (1 - lift);
      m.makeRotationAxis(this.axis.set(cos(angle), 0, -sin(angle)), 1.52 * (1 - lift));
      m.setPosition(h);
    }
    if (this.piece?.state === 4 && this.piece.kind !== 'towerTop') this.falling(this.piece, false);
    const sky = this.piece?.kind === 'towerTop' ? this.piece : null;
    let open = c.name === 'fallingSky' && c.i === 0 && c.u > 0.386 && a.allows('fallingSky');
    if (sky && (sky === b || sky.state === 4)) {
      if (sky === b) {
        const m = sky.body.matrixWorld;
        m.copy(sky.pivot.matrixWorld);
        m.elements[13] = max(0, sky.py + 0.309);
      } else this.falling(sky, true);
      open = true;
    }
    // Returning passes can place him directly behind the plaza's
    // solid ground floor. Share the depth cut during this flight only.
    if (
      !open &&
      (c.name === 'flyBy' || c.name === 'flyBy2' || c.name === 'flyBy3') &&
      (c.act || c.exit < 0.28) &&
      !c.aborted &&
      a.allows(c.name)
    )
      open = true;
    if (open && !this.fade) {
      const value = a.game.world?.destructibles?.propMat?.uniforms?.uFadeOn;
      if (value?.value === 1) {
        this.before = value.value;
        this.fade = value;
        value.value = 2;
      }
    } else if (!open && this.fade) {
      this.fade.value = this.before;
      this.fade = null;
    }
  }
  falling(b, sky) {
    if (b.state !== 4 || !(b.T > 0)) return;
    // Keep the ballistics, shaving off the residual parent offset
    // linearly so the bottom still meets the road exactly on impact.
    const m = b.body.matrixWorld,
      u = sat(b.t / b.T);
    m.copy(b.pivot.matrixWorld);
    const y = max(0.015, b.py + b.y0 - (b.y0 - (sky ? 0.309 : this.exit.y)) * (1 - u));
    if (!sky && b.ang > PI * 0.5) {
      // Let the underside skim the pavement in the last quarter turn.
      const pitch = min(b.ang, PI * 0.5 + Math.asin(min(1, max(0, y - (b.kind === 'lamp' ? 0.19 : 0.066)) / b.h)));
      m.makeRotationAxis(this.axis.set(b.dz, 0, -b.dx), pitch);
      m.setPosition(b.px, y, b.pz);
    } else m.elements[13] = y;
    if (!sky) {
      m.elements[12] += this.exit.x * (1 - u);
      m.elements[14] += this.exit.z * (1 - u);
    }
  }
}
