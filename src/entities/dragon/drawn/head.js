import * as THREE from 'three';
import { hang } from './skin.js';

// HOW HIS HEAD IS TURNED (`?anatomy=wyrm`): as the hidden drake's, with three faults of the drake's taken out of the picture. The
// drake's own head, its mouth and what flies out of it stay as they are; while a fire or a bite leaves the mouth (pose.headExact)
// the way it points is not touched here either.
//
//   whole turns  the drake's head is held level by a roll that is carried from frame to frame, so a turn in a climb or a spin
//                leaves 360 degrees in it: the same picture, until he goes limp and only a part of the roll is laid on, .4 of
//                360 in a stagger. His head then lay upside down (rig/anim.js _lvAng). The whole turns come off as he goes limp
//   the look     what he looks at passes under and behind his head in a dive or in front of his own feet, and the head turned
//                round backward to follow it. The drawn one never looks nearer than NEAR ahead of itself: the head stays in
//                front of the chest and lets the foe pass
//   the roll     free up to ROLL[0] off level (it banks with the body in flight: the owner's pick), never past ROLL[1]
//   the tuck     a bite at what stands under his chest pointed the snout down and on back under his own throat, the skull's top
//                below. The drawn one points straight down at most
//
// And it stays out of the floor: a bite low down, a landing on his chest put the jaw up to .7 m into it.

const NEAR = [3, 5.5]; // m, level: a look point nearer than the first is moved out ahead; past the second the look is the drake's
const TURN = 7; // rad/s: how fast the head swings while it is held there, and back to the drake's
const ROLL = [0.75, 1.2]; // rad off level
const RATE = 11; // rad/s: how fast the drawn head may roll
const TUCK = 0.08; // rad: his snout never points nearer to straight down than this, on its way back under him
const FLOOR = 0.03; // m: his chin, his snout and his horns stay this far over it
const TAU = Math.PI * 2;
const V = () => new THREE.Vector3();
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const wrap = (a) => a - TAU * Math.round(a / TAU);

export class Head {
  /** `skin`: the drawn body's (skin.js); `hinge`: the jaw's (m, as sculpted); `K`: metres in a GLB unit. */
  constructor(skin, hinge, K) {
    this.skull = hang(skin, ['bone_5', 'bone_6'], K);
    this.jaw = hang(skin, ['wyrmJaw'], K);
    this.hinge = hinge;
    this.turns = 0; // whole turns in the drake's level roll, as he was last awake
    this.held = false; // the look is ours, not the drake's
    this.yaw = 0; // where the drawn head looks, off the chest's heading
    this.swung = 0; // ... and off the drake's
    this.roll = 0;
    this.live = false;
    this._f = V();
    this._h = V();
    this._u = V();
    this._l = V();
    this._x = V();
    this._q = new THREE.Quaternion();
  }

  reset() {
    this.live = false;
  }

  /**
   * The drawn head's turn, from the drake's (`Q`, his root's frame; changed in place). `chestQ`: the drawn chest's, `at` where the
   * head sits on the neck, `look` what he looks at (his root's frame, m), `bites`: he does so in this move.
   */
  turn(dt, rig, pose, Q, chestQ, at, look, bites) {
    this._level(rig, Q);
    const a = this._look(dt, pose, Q, chestQ, at, look);
    if (bites || !pose.headExact) this._tuck(Q, chestQ);
    this._roll(dt, rig, Q, chestQ, a);
    this.live = true;
  }

  /** How far it has to come up to lie on the floor, not in it: turned by `Q`, its seat (`seat`, m, as sculpted) at `at`, the jaw open by `gape` rad. */
  up(Q, seat, at, gape) {
    // (which way is down, as the head has it)
    const d = this._x.set(0, 1, 0).applyQuaternion(this._q.copy(Q).invert()), h = this.hinge, c = Math.cos(gape), n = Math.sin(gape);
    let low = Infinity;
    for (const v of this.skull) low = Math.min(low, v.dot(d));
    for (const v of this.jaw) {
      const y = v.y - h.y, z = v.z - h.z;
      low = Math.min(low, v.x * d.x + (h.y + y * c - z * n) * d.y + (h.z + y * n + z * c) * d.z);
    }
    return Math.max(0, FLOOR - (at.y + low - seat.dot(d)));
  }

  /** Down at most, never on under his throat. */
  _tuck(Q, chestQ) {
    const h = this._h.set(0, 0, 1).applyQuaternion(Q), f = this._f.set(0, 0, 1).applyQuaternion(chestQ).setY(0);
    if (h.y > -0.5 || f.lengthSq() < 0.05) return;
    const a = Math.atan2(h.dot(f.normalize()), -h.y);
    if (a >= TUCK) return;
    Q.premultiply(this._q.setFromAxisAngle(this._x.set(0, -1, 0).cross(f), (TUCK - a) * smooth((a + 1.2) / 0.5)));
  }

  /** The whole turns out of the drake's roll. */
  _level(rig, Q) {
    const s = rig.s, limp = Math.max(s.sleep, s.dead, s.stagger * 0.6);
    if (!(limp > 0.001) || !this.live) this.turns = Math.round((rig._lvAng || 0) / TAU);
    if (!this.turns || !(limp > 0.001)) return;
    const on = (1 - s.sleep) * (1 - s.dead) * (1 - limp);
    Q.premultiply(this._q.setFromAxisAngle(this._h.set(0, 0, 1).applyQuaternion(Q), -TAU * this.turns * on));
  }

  /** The look, brought back in front of him: turns `Q` about the upright; how far (rad). */
  _look(dt, pose, Q, chestQ, at, look) {
    const f = this._f.set(0, 0, 1).applyQuaternion(chestQ), h = this._h.set(0, 0, 1).applyQuaternion(Q);
    let fx = f.x, fz = f.z;
    const n = Math.hypot(fx, fz), flat = Math.hypot(h.x, h.z);
    if (n < 0.25) {
      fx = 0;
      fz = 1;
    } else {
      fx /= n;
      fz /= n;
    }
    const dx = look.x - at.x, dz = look.z - at.z, ahead = dx * fx + dz * fz, aside = dx * fz - dz * fx, far = Math.hypot(dx, dz);
    const near = !pose.headExact && far < NEAR[1] && ahead < NEAR[0], out = 1 - smooth((far - NEAR[0]) / (NEAR[1] - NEAR[0]));
    const his = flat > 0.05 ? Math.atan2(h.x * fz - h.z * fx, h.x * fx + h.z * fz) : this.yaw;
    const to = near ? Math.atan2(aside, ahead + (Math.max(NEAR[0], ahead) - ahead) * out) : his;
    if (!this.live) {
      this.held = near;
      this.yaw = to;
    } else {
      if (!this.held && near) {
        this.held = true;
        this.yaw = his;
      }
      if (this.held && dt > 0) {
        const max = (pose.headExact ? 2.5 : 1) * TURN * dt, step = to - this.yaw; // (from side to side by the front, never round behind)
        this.yaw += Math.max(-max, Math.min(max, step));
        if (!near && Math.abs(step) <= max) this.held = false;
      }
    }
    if (!this.held) this.yaw = his;
    const a = this.yaw - his;
    if (Math.abs(a) > 1e-4) Q.premultiply(this._q.setFromAxisAngle(this._x.set(0, 1, 0), a));
    this.swung = a;
    return a;
  }

  /** The roll about the snout, off level (his chest's in flight, the sky's at rest: as the drake's), kept in its limits. */
  _roll(dt, rig, Q, chestQ, swung) {
    const h = this._h.set(0, 0, 1).applyQuaternion(Q), u = this._u.set(0, 1, 0).applyQuaternion(Q), rest = Math.max(rig.s.rest, rig.s.stagger, rig.s.dead);
    const l = this._l.set(0, 1, 0).applyQuaternion(chestQ).multiplyScalar(1 - rest);
    l.y += rest;
    const n = l.length();
    l.addScaledVector(h, -l.dot(h));
    const clear = n > 1e-3 ? l.length() / n : 0; // how well "level" is defined: nothing with the snout straight up or down it
    // (there its top is where a nod straight out of the chest's own way has it: the head hung upside down on its neck, .5 s of a bite)
    const f = this._f.set(0, 0, 1).applyQuaternion(chestQ), w = f.dot(h) > -0.9 ? 1 - smooth((clear - 0.12) / 0.3) : 0;
    if (!(clear > 1e-3) && !(w > 0)) return;
    l.normalize();
    if (w > 0) l.multiplyScalar(1 - w).addScaledVector(this._x.set(0, 1, 0).applyQuaternion(chestQ).applyQuaternion(this._q.setFromUnitVectors(f, h)), w).normalize();
    const now = Math.atan2(this._x.crossVectors(l, u).dot(h), l.dot(u)), free = ROLL[0] * (1 - 0.8 * smooth(Math.abs(swung) / 0.8));
    const over = Math.abs(now) - free, room = Math.max(0.12, ROLL[1] - free);
    const to = over > 0 ? Math.sign(now) * (free + room * (1 - Math.exp(-over / room))) : now;
    if (!this.live || (Math.abs(to - now) < 1e-3 && Math.abs(wrap(now - this.roll)) < 2 * RATE * dt)) this.roll = to; // (his own)
    else if (dt > 0) this.roll += Math.max(-RATE * dt, Math.min(RATE * dt, wrap(to - this.roll)));
    this.roll = wrap(this.roll);
    const c = wrap(this.roll - now);
    if (Math.abs(c) > 1e-4) Q.premultiply(this._q.setFromAxisAngle(h, c));
  }
}
