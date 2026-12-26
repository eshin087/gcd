import * as THREE from 'three';
import { clamp, lerp, smoothstep, wrapAngle } from '../../../core/math.js';

// WHICH WAY HE FACES (`?anatomy=poses`; the body that is drawn, duelist/drawnBody.js). His root turns by itself: at the start of a
// flight, at each screen he burns, at the top of a run-up it stands the other way round from one frame to the next, and his eyes'
// beams go where they go whatever his head does. Here, for the eye alone:
//
//   the heading   his body comes round after his root (`y`: how far it is off it). Everything of the drawn body reads that heading for
//                 his own (its view and its pilot have it for their `yaw`), so what stands stands and what hangs trails. On his line again
//                 before every contact
//   the face      where his beam goes, as long as it burns; on the hero while he turns to him. The neck first, then his ribs, his body
//                 last and only as far as those two do not get him there
//   the beam      drawn from the eyes he is drawn with
//
// The fight's body, its yaw and the beam's own line are not touched.

export const FACE = {
  from: 0.6, // rad: on the street too a turn as big as this in one frame is his to make
  whirl: 5, // rad/s: between his moves, in the air, what is faster than this is too
  far: 1.6, leap: 2.5, // m in a frame, as many times the way he made in the one before: he was put there
  w: 12, kneel: 8, round: 14, // rad/s: how he comes round; on one knee; after the beam that goes round him
  way: [15, 60, 32], // m/s, m/s, rad/s: … into the line of a flight as fast as this
  up: [0.3, 0.55, 5], // of the way home, rad/s: down on the street after a move, he looks for the hero and turns to him
  home: 0.14, // s before a contact he is on his line
  lead: 0.55, // rad his head goes ahead of his body then
  neck: { yaw: 1.2, up: 0.95, down: 0.85 }, ribs: 0.6, // rad from where his chest points; what the chest turns beyond that
  on: 26, off: 7, turn: 42, // 1/s: his eyes take to it, leave it, follow it
  glance: { on: 11, most: 9, after: 0.1 }, // 1/s, rad/s: to the hero he takes his time; s after a move is over
  eyes: 0.8, // m from the fight's eyes to the drawn ones: a beam that starts no further off is theirs
};

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d), TAU = Math.PI * 2;
const _t = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _eul = new THREE.Euler(0, 0, 0, 'YXZ'), Y = new THREE.Vector3(0, 1, 0);

export class Facing {
  /** `D`: his DrawnBody. */
  constructor(D) {
    const d = D.d, own = Object.getPrototypeOf(D.pilot);
    this.D = D;
    this.y = this.v = 0; // rad his drawn heading is off his root's, and how fast that goes
    this.yaw = this.raw = fin(d.yaw);
    this.x = fin(d.position?.x);
    this.z = fin(d.position?.z);
    this.far = 0; // m he went in the last frame
    this.put = false; // he was put there
    this.up = 0; // how far he is up again, on the street, after a move that ended there: his to turn to the hero
    this.round = false; // his body goes round with the wild beam
    this.k = this.ay = this.ap = this.c = 0; // how much his eyes are on it; the neck's turn and nod for it; the ribs' turn
    this.at = new THREE.Vector3();
    this.eye = new THREE.Vector3(); // his drawn eyes, off his place
    this.seen = this.calm = false; // (calm: it is only the hero he looks at)
    // (the drawn body may have a heading of its own there, with what the clock of his blows turns him by: then that clock is lent
    // his for as long as he is being posed)
    this.lent = 0;
    this.own = [D.view, D.pilot].every((o) => Object.getOwnPropertyDescriptor(o, 'yaw')?.configurable !== false);
    if (!this.own) return;
    Object.defineProperty(D.view, 'yaw', { get: () => d.yaw + this.off() + this.y, set() {}, configurable: true });
    Object.defineProperty(D.pilot, 'yaw', { get: () => own.yaw + this.off() + this.y, set() {}, configurable: true });
  }

  reset() {
    this.back();
    this.y = this.v = this.k = this.c = this.up = 0;
    this.round = this.seen = false;
  }

  /** rad the clock of his blows has him turned off his root (drawnClock.js, `?anatomy=contact`). */
  off() {
    return fin(this.D.clock?.yaw);
  }

  /** The clock has its own again (once he is posed). */
  back() {
    if (this.lent && this.D.clock) this.D.clock.yaw -= this.lent;
    this.lent = 0;
  }

  /** What he looks at by himself now (into `at`): how much. */
  _sees(d, act) {
    const B = d.glare?.B, M = act?._moment, h = d.game?.player?.position;
    this.calm = false;
    if (d.drawnCarry?.has) return 0; // (the hero in his hand: carry.js)
    if (B?.on && (B.phase === 'lit' || B.phase === 'fade') && Number.isFinite(B.ex + B.ey + B.ez)) {
      this.at.set(B.ex, B.ey, B.ez);
      return 1;
    }
    if (M?.n === 3) {
      // the screen he burns next (halcyon.js select08), and the hero when there is none left
      const q = d._sight08;
      if (q && (q.index > 0 || d.time - q.at > 0.3)) {
        this.at.copy(q.b);
        return 1;
      }
      return 0;
    }
    // (the hero: as he turns to him, and once a move is over, before he does)
    const over = act && d.position.y > 0.12 && !act.def?.transition && !act.def?.grounded ? smoothstep(0, 0.25, act.t - act.recoveryStart - FACE.glance.after) : 0;
    const k = Math.max(over, this.up, clamp((Math.abs(this.y) - 0.12) / 0.4, 0, 1));
    if (!h || !(k > 0)) return 0;
    this.at.set(h.x, h.y + 1.3, h.z);
    this.calm = true;
    return k;
  }

  /** Before his pose (bossBody.js before): his heading. */
  step(dt) {
    this.back();
    const d = this.D.d, p = d.position, yaw = fin(d.yaw) + this.off(), by = wrapAngle(yaw - this.yaw), snap = Math.abs(wrapAngle(fin(d.yaw) - this.raw)), far = Math.hypot(p.x - this.x, p.z - this.z), put = far > FACE.far && far > FACE.leap * this.far;
    const act = d.mode === 'act' ? d.brain?.act : null, B = d.glare?.B, M = act?._moment, wild = M?.n === 2 && B?.on && B.kind === 'wild' && B.phase === 'lit';
    this.yaw = yaw;
    this.raw = fin(d.yaw);
    this.x = p.x;
    this.z = p.z;
    this.put = put;
    if (dt > 0) {
      let goal = 0, w = lerp(FACE.w, FACE.way[2], put ? 0 : smoothstep(FACE.way[0], FACE.way[1], far / dt)), gv = 0;
      this.far = far;
      if (!(this.own || this.D.clock) || put || d.mode === 'dead' || d.mode === 'dying') this.y = this.v = 0;
      else if ((act || d.mode === 'react') && (M || p.y > 0.12 || snap > FACE.from || Math.abs(this.y) > 0.02)) this.y -= by;
      else if (p.y > 0.12 && (snap > FACE.whirl * dt || Math.abs(this.y) > 0.02)) this.y -= by;
      if (wild) {
        // once round with it, his head first
        this.round = true;
        goal = Math.max(0, B.ang - yaw - FACE.lead);
        gv = goal > 0 ? TAU / Math.max(0.2, fin(B.lit, 1.2)) : 0;
        w = FACE.round;
      } else {
        this.round = false;
        this.y = wrapAngle(this.y);
        if (M?.n === 3) {
          // on one knee: what his neck and his ribs do not turn, his body does
          const on = this._sees(d, act) > 0, rel = on ? wrapAngle(Math.atan2(this.at.x - p.x, this.at.z - p.z) - yaw - this.y) : 0, free = FACE.neck.yaw + 0.5 * FACE.ribs;
          goal = this.y + (Math.abs(rel) > free ? rel - Math.sign(rel) * free : 0);
          w = FACE.kneel;
        }
      }
      // (down after the hero he stands as he came, and the hero is somewhere else by then: his root goes round to him when the move
      // is over, his eyes and his feet before that)
      const h0 = d.game?.player?.position, G = act?.def?.grounded && !M ? smoothstep(FACE.up[0], FACE.up[1], (act.t - act.recoveryStart) / Math.max(0.1, act.end - act.recoveryStart)) : 0;
      if (G > 0) this.up = G;
      else if (act || d.mode === 'react' || !h0) this.up = 0;
      if (this.up > 0 && h0) {
        const rel = wrapAngle(Math.atan2(h0.x - p.x, h0.z - p.z) - yaw);
        if (!act && Math.abs(rel) < 0.12) this.up = 0;
        if (Math.hypot(h0.x - p.x, h0.z - p.z) > 0.8) (goal = rel), (w = FACE.up[2]);
        else goal = this.y;
      }
      const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (let i = 0; i < n; i++) {
        this.v += (w * w * (goal - this.y) - 2 * w * (this.v - gv)) * h;
        this.y += this.v * h;
      }
      if (act && !M) {
        let left = 9;
        for (const b of act.beats)
          if (!b.feint && b.impact > act.t - 1e-6) {
            left = b.impact - act.t;
            break;
          }
        if (left < FACE.home) {
          const k = left / (left + dt);
          this.y *= k;
          this.v *= k;
        }
      }
      if (!Number.isFinite(this.y + this.v) || (goal === 0 && Math.abs(this.y) < 1e-4 && Math.abs(this.v) < 1e-3)) this.y = this.v = 0;
    }
    d.object3d.rotation.y = yaw + this.y;
    if (!this.own && this.D.clock && this.y) this.D.clock.yaw += this.lent = this.y;
  }

  /** After every layer (drawnAnim.js finish): his face, and where his eyes are. */
  look(dt) {
    const d = this.D.d, r = d.rig, h = r.head, chest = r.chest, act = d.mode === 'act' ? d.brain?.act : null, N = FACE.neck;
    const to = this._sees(d, act), E = h.userData?.halEye, ey = E ? E[1] : 0.128, ez = E ? E[2] + 0.02 : 0.11;
    if (dt > 0) this.k += (to - this.k) * (1 - Math.exp(-dt * (to > this.k ? (this.calm ? FACE.glance.on : FACE.on) : FACE.off)));
    if (to === 0 && this.k < 0.004) this.k = this.c = 0;
    if (this.k > 0) {
      chest.updateWorldMatrix(true, true);
      _e.set(0, ey, ez).applyMatrix4(h.matrixWorld);
      _t.copy(this.at).sub(_e);
      if (_t.lengthSq() > 0.04) {
        // (in the space of his chest)
        _t.normalize().transformDirection(_m.copy(chest.matrixWorld).invert());
        const ty = Math.atan2(_t.x, _t.z), tp = -Math.asin(clamp(_t.y, -1, 1)), f = dt > 0 ? 1 - Math.exp(-dt * FACE.turn) : 1;
        const c = clamp(Math.abs(ty) > N.yaw ? ty - Math.sign(ty) * N.yaw : 0, -FACE.ribs, FACE.ribs) * to;
        this.c += (c - this.c) * (dt > 0 ? 1 - Math.exp(-dt * FACE.on) : 0);
        const y1 = clamp(ty - this.c, -N.yaw, N.yaw), p1 = clamp(tp, -N.up, N.down);
        if (this.seen) {
          const most = this.calm ? FACE.glance.most * dt : 9;
          this.ay += clamp((y1 - this.ay) * f, -most, most);
          this.ap += clamp((p1 - this.ap) * f, -most, most);
        } else {
          this.ay = y1;
          this.ap = p1;
        }
        this.seen = true;
      }
      if (Math.abs(this.c * this.k) > 1e-4) {
        // (his right hand is a joint of its own, on his body: it goes round with the chest)
        const S = r.sword;
        _m.copy(r.body.matrixWorld).invert().multiply(chest.matrixWorld);
        _t.setFromMatrixPosition(_m);
        _q2.setFromRotationMatrix(_m);
        _q.setFromAxisAngle(Y, this.c * this.k);
        chest.quaternion.multiply(_q);
        _q.premultiply(_q2).multiply(_q2.invert());
        S.position.sub(_t).applyQuaternion(_q).add(_t);
        S.quaternion.premultiply(_q);
      }
      h.quaternion.slerp(_q.setFromEuler(_eul.set(this.ap, this.ay, 0)), this.k);
      chest.updateMatrixWorld(true);
    } else {
      this.seen = false;
      h.updateWorldMatrix(true, false);
    }
    this.eye.set(0, ey, ez).applyMatrix4(h.matrixWorld).sub(d.position);
  }

  /** His beams leave the eyes he is drawn with (fx.js beam; `returned`: they come back into them). */
  wrapBeam(fx) {
    if (!fx?.beam) return;
    if (!fx.halFace) {
      const beam = fx.beam;
      fx.beam = function (ax, ay, az, bx, by, bz, w, k, dt, form) {
        const F = fx.halFace, d = F.D.d, e = F.eye;
        if (d.drawn === F.D && F.D.B.pieces?.poses && Number.isFinite(e.x + e.y + e.z)) {
          const x = d.position.x + e.x, y = d.position.y + e.y, z = d.position.z + e.z;
          if (Math.hypot(ax - x, ay - y, az - z) < FACE.eyes) (ax = x), (ay = y), (az = z);
          else if (Math.hypot(bx - x, by - y, bz - z) < FACE.eyes) (bx = x), (by = y), (bz = z);
        }
        return beam.call(this, ax, ay, az, bx, by, bz, w, k, dt, form);
      };
    }
    fx.halFace = this;
  }
}
