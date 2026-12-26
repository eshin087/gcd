import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../../../core/math.js';
import { DIM } from '../../player/heroDims.js';

// WHAT HE LIFTS, AS IT IS DRAWN (`?anatomy=poses`): the car, the arm of his statue, the top of a tower. In the fight each jumps from
// where it stands to a place over his palms, and what began high up is seen that much higher than it is held (terrain.js _inHand,
// destructibles.js: a piece's nodes stand at its own height): the statue's arm 3.3 m over his fists, the tower's top 6.5. Here it is
// where he has it.
//
//   the car     its near side comes up first, the far wheels still on the street; then it slides over his palm, level, and lies on it.
//               It keeps the way it was parked: he turns under it
//   the arm     a club: its end in his left hand, the right above it. Where it points is what his two hands say
//   the top     on both palms
//   let go      it leaves from where he has it and is on the fight's line where it lands
//
// Only the piece's nodes are written, once the fight has read them. Where it is for the fight, and what it hits, stays.

const HELD = 3, FLYING = 4;
const H = {
  lift: [0.13, 0.42], up: 0.5, floor: 0.24, // s: it slides over his palm; rad its near side comes up at most; m from the street to its floor
  rock: 0.45, w: 11, z: 0.5, // how it rocks there: with his forearm, on a spring
  off: 0.1, // s before he lets it go it leaves his palm
  tear: 0.1, end: 0.13, turn: 34, // s until the arm is in his hands; m from its end to his left one; 1/s: how it follows them round
  top: 0.24, sway: 0.3, slow: 5, // s until the tower's top lies on his hands; how it sways there
  post: 0.09, // s his arms take to bend again once it has left them
};
const _r = new THREE.Vector3(), _l = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), O = new THREE.Vector3(), I = new THREE.Quaternion();
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

export class Held {
  /** `D`: his DrawnBody. */
  constructor(D) {
    this.D = D;
    this.pc = null; // what he has
    this.kind = '';
    this.t = 0; // s he has had it
    this.post = 0; // how much his arms are two posts under it
    this.half = 1; // m from its middle to its edge, away from him
    this.dx = this.lx = this.lz = this.vx = this.vz = 0; // which way it still is from his hand; how it leans there
    this.dz = 1;
    this.u = new THREE.Vector3(0, 1, 0); // which way the arm points
    this.at = new THREE.Vector3(); // the place of its foot, and how it is turned
    this.q = new THREE.Quaternion();
    this.gone = null; // what he has let go
    this.off = new THREE.Vector3();
    this.qo = new THREE.Quaternion();
  }

  /** Every frame, the drawn body on the rig (halcyon.js lookPose). */
  put(dt) {
    const d = this.D.d, T = d.terrain, pc = T?.held ?? null, act = d.mode === 'act' ? d.brain?.act : null;
    if (this.gone) this._fly(dt);
    if (this.post > 0 && pc?.state !== HELD) {
      this.post = Math.max(0, this.post - dt / H.post);
      this._straight(d.rig, smoothstep(0, 1, this.post));
    }
    if (this.pc && this.pc !== pc) {
      const b = this.pc;
      this.pc = null;
      if (b.state === FLYING) this._let(b, dt);
      else this._home(b);
    }
    if (!pc || pc.state !== HELD || !act || !pc.pivot || !pc.node) return;
    if (this.pc !== pc) this._take(pc, T.heldKind);
    this.t += dt;
    this._hold(pc, act, dt);
    pc.pivot.position.set(this.at.x - pc.x, this.at.y - pc.y0, this.at.z - pc.z);
    pc.pivot.quaternion.copy(this.q);
    this._show(pc);
  }

  _show(b) {
    const W = this.D.d.terrain.W;
    W?._place?.(b);
    W?._pose?.(b);
  }

  _take(b, kind) {
    if (this.gone === b) this._home(b);
    const p = this.D.d.position, dx = b.x - p.x, dz = b.z - p.z, l = Math.hypot(dx, dz) || 1;
    this.pc = b;
    this.kind = kind;
    this.t = this.lx = this.lz = this.vx = this.vz = 0;
    this.dx = dx / l;
    this.dz = dz / l;
    this.half = b.r ?? 1;
    this.u.set(0, 1, 0);
    // (how far it goes on away from him: its own shape, once)
    const P = kind === 'curb' && b.body?.isMesh ? b.body.geometry?.attributes?.position : null;
    if (P) {
      let m = 0;
      for (let i = 0; i < P.count; i++) m = Math.max(m, P.getX(i) * this.dx + P.getZ(i) * this.dz);
      this.half = m;
    }
  }

  /** Where it is in his hands: its foot (`at`) and how it is turned (`q`). */
  _hold(b, act, dt) {
    const r = this.D.d.rig, s = this.D.B.drawScale || 1;
    if (this.kind === 'sky' && b.state === HELD) this._straight(r, (this.post = smoothstep(H.top, H.top + 0.16, this.t)));
    _r.setFromMatrixPosition(r.sword.matrixWorld);
    _l.set(0, -DIM.foreArm - 0.03, 0).applyMatrix4(r.arms.L.fore.matrixWorld);
    if (!Number.isFinite(_r.x + _r.y + _r.z + _l.x + _l.y + _l.z)) return;
    if (this.kind === 'arm') this._club(b, dt);
    else if (this.kind === 'sky') this._top(b, dt, s);
    else this._car(b, act, dt, s);
    if (!Number.isFinite(this.at.x + this.at.y + this.at.z + this.q.x + this.q.w)) {
      this.at.set(fin(b.px, b.x), fin(b.py) + b.y0, fin(b.pz, b.z));
      this.q.identity();
    }
  }

  /** It leans `lx, lz` (rad, the way its top goes) towards `tx, tz`, on a spring. */
  _lean(tx, tz, w, dt) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.vx += (w * w * (tx - this.lx) - 2 * H.z * w * this.vx) * h;
      this.vz += (w * w * (tz - this.lz) - 2 * H.z * w * this.vz) * h;
      this.lx += this.vx * h;
      this.lz += this.vz * h;
    }
  }
  _tilt(x, z) {
    const a = Math.hypot(x, z);
    if (a > 1e-4) this.q.setFromAxisAngle(_v.set(z / a, 0, -x / a), a);
    else this.q.identity();
  }

  _car(b, act, dt, s) {
    const k = smoothstep(H.lift[0], H.lift[1], this.t), hx = _r.x, hy = _r.y + 0.06 * s, hz = _r.z;
    const x = lerp(b.x, hx, k), z = lerp(b.z, hz, k), dx = x - hx, dz = z - hz, far = Math.hypot(dx, dz);
    if (far > 0.05) (this.dx = dx / far), (this.dz = dz / far);
    const y = hy - H.floor, up = Math.min(H.up, Math.asin(clamp(y / (far + this.half), 0, 0.9))) * (1 - smoothstep(0.45, 1, k));
    _e.setFromMatrixPosition(this.D.d.rig.arms.R.fore.matrixWorld).sub(_r).normalize();
    this._lean(-_e.x * H.rock * k, -_e.z * H.rock * k, H.w, dt);
    this.at.set(x, Math.max(0, y - far * Math.sin(up)), z);
    // (it leaves his palm a little before the fight has it fly, and flies from where the fight throws it)
    let left = 9;
    for (const c of act.beats) if (c.def.halCurb === 'throw') left = c.impact - act.t;
    const go = 1 - smoothstep(0, H.off, left);
    if (go > 0) this.at.lerp(_v.set(fin(b.px, x), fin(b.py) + b.y0, fin(b.pz, z)), go);
    this._tilt((this.dx * up + this.lx) * (1 - go), (this.dz * up + this.lz) * (1 - go));
  }

  _club(b, dt) {
    _v.copy(_r).sub(_l);
    const l = _v.length();
    if (l > 0.08) {
      _v.multiplyScalar(1 / l);
      const f = this.t > dt * 1.5 ? 1 - Math.exp(-dt * H.turn) : 1;
      this.u.lerp(_v, f);
      if (this.u.lengthSq() > 1e-4) this.u.normalize();
      else this.u.copy(_v);
    }
    this.at.copy(_l).addScaledVector(this.u, -H.end);
    this.q.setFromUnitVectors(UP, this.u);
    const k = smoothstep(0, H.tear, this.t);
    if (k < 1) {
      this.at.lerp(_v.set(b.x, b.y0, b.z), 1 - k);
      this.q.slerp(I, 1 - k);
    }
  }

  /** Under its weight his arms are two straight posts (his shoulders have come up to them since they were posed: joints.js). */
  _straight(r, k) {
    if (!(k > 0.01)) return;
    r.chest.updateWorldMatrix(true, true);
    for (let i = 0; i < 2; i++) {
      const a = i ? r.arms.L : r.arms.R;
      _p.set(0, -DIM.foreArm, 0).applyMatrix4(a.fore.matrixWorld);
      _v.copy(_p).sub(_e.setFromMatrixPosition(a.upper.matrixWorld)).normalize();
      for (let n = 0; n < 2; n++) {
        const j = n ? a.fore : a.upper;
        // (which way the bone goes, and how his arm must turn for it to go to the hand)
        _e.setFromMatrixColumn(j.matrixWorld, 1).normalize().negate();
        _q.setFromUnitVectors(_e, _v);
        _q2.identity().slerp(_q, k);
        j.parent.getWorldQuaternion(_q);
        j.quaternion.premultiply(_q3.copy(_q).invert().multiply(_q2).multiply(_q));
        j.updateWorldMatrix(false, true);
      }
      if (i) continue;
      // (his right hand is a joint of its own, on his body)
      _e.set(0, -DIM.foreArm, 0).applyMatrix4(a.fore.matrixWorld).sub(_p).add(_v.setFromMatrixPosition(r.sword.matrixWorld));
      r.sword.position.copy(r.sword.parent.worldToLocal(_e));
      r.sword.updateMatrixWorld(true);
    }
  }

  _top(b, dt, s) {
    const k = smoothstep(0, H.top, this.t), a = this.D.d.rig.arms;
    _e.setFromMatrixPosition(a.R.fore.matrixWorld).sub(_r).normalize();
    _p.setFromMatrixPosition(a.L.fore.matrixWorld).sub(_l).normalize();
    this._lean(-(_e.x + _p.x) * 0.5 * H.sway * k, -(_e.z + _p.z) * 0.5 * H.sway * k, H.slow, dt);
    this.at.copy(_r).add(_l).multiplyScalar(0.5);
    this.at.y += 0.05 * s;
    this.at.lerp(_v.set(b.x, b.y0, b.z), 1 - k);
    this._tilt(this.lx, this.lz);
  }

  /** He lets it go: from here to where the fight has it land (destructibles.js _fly moves it, after this). */
  _let(b, dt) {
    const act = this.D.d.mode === 'act' ? this.D.d.brain?.act : null;
    if (this.kind === 'curb' || !b.node) return this._home(b);
    if (act) this._hold(b, act, dt);
    this.gone = b;
    this.off.set(this.at.x - fin(b.px, b.x), this.at.y - fin(b.py) - b.y0, this.at.z - fin(b.pz, b.z));
    this.qo.copy(this.q);
    this._fly(dt);
  }

  _fly(dt) {
    const b = this.gone;
    if (b.state !== FLYING) return this._home(b);
    const t = fin(b.t) + dt, k = 1 - clamp(t / Math.max(0.05, fin(b.T, 0.3)), 0, 1);
    // (a piece that is only dropped comes to rest at its own height for the world: here it is on the street)
    b.node.position.set(b.x + this.off.x * k, b.y0 + lerp(-(b.y0 + fin(b.landY)), this.off.y, k), b.z + this.off.z * k);
    b.node.updateMatrix();
    if (b.body?.isMesh) b.body.matrix.compose(O, _q.copy(this.qo).slerp(I, smoothstep(0, 0.22, t)), ONE);
    this.D.d.terrain.W?._place?.(b);
  }

  /** Its nodes as the world built them. */
  _home(b) {
    if (this.gone === b) this.gone = null;
    if (!b?.node) return;
    b.node.position.set(b.x, b.y0, b.z);
    b.node.updateMatrix();
    if (b.body?.isMesh) b.body.matrix.identity();
    this.D.d.terrain?.W?._place?.(b);
  }

  /** The switch is off, or he begins again. */
  reset() {
    if (this.gone) this._home(this.gone);
    this.pc = null;
    this.post = 0;
  }
}
