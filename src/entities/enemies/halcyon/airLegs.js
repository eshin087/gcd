import * as THREE from 'three';
import { DIM } from '../../player/heroDims.js';
import { P } from '../../player/anim.js';
import { clamp, lerp, smoothstep, wrapAngle } from '../../../core/math.js';
import { rollSole } from '../duelist/soles.js';
import { reachAnkle } from '../duelist/clipGait.js';

// HIS LEGS BETWEEN THE STREET AND THE AIR (`?anatomy=poses`; the body that is drawn, duelist/drawnBody.js). His root goes up and down
// by itself (flight.js, touch.js): 3 m/s from the first frame, whatever he was doing. The legs hung under it as they had stood, so he
// went up like a lift and hung there on two flat feet, as on a sheet of glass, until the hover's pose came. Here, after the animator
// has its feet and before the leg is solved (`step`), and once more after every layer (`plant`):
//
//   push    a foot he stood on stays on the street while his hip, knee and ankle open over it, and goes off its toes. His body comes up
//           a little behind his root (`lag`), so there is something to push. The knee that is drawn up in the hover goes first
//   trail   it lets go long, from where it stood, and comes to its place in the air in its own time
//   hang    off the floor no foot stands: one that a pose sets level under him hangs as it does in his hover
//   touch   coming down his toes meet the street first, there they stay, the heel comes down after, and his knees take his weight (`give`)
//   swing   his legs come after him: what his root turns or jerks away under them swings them out and back
//
// Lengths in model metres; `h`: his root over the street. Read off his root and the animator alone; the fight's body has none of it.

const ANK = DIM.ankle, LEG = DIM.thigh + DIM.shin, HIP = DIM.pelvis[1] + DIM.hip[1], TAU = Math.PI * 2;
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

export const AIR = {
  low: 0.03, // m: from here up he is off the floor (footwork.js)
  lag: { w: 19, z: 0.8, most: 0.17, blow: 0.03 }, // rad/s, of critical: the spring his body rises on; m behind his root at the most, and at a blow
  give: { by: 1.5, more: 0.7, w: 11, z: 0.9 }, // m/s his hips go on down as he lands, + this much of the speed he falls at; the spring they come up on
  push: { last: 0.24, roll: 1.05, first: 0.3, reach: 0.985 }, // s; rad his heel comes up for it, and the other one's as it lets go; of his leg's length
  trail: [0.24, 0.34], // s: from the street to its place: the leg that is drawn up, the one that hangs
  toes: 0.16, // s: … and its ankle lets go of how it left
  meet: 0.1, // s: a foot goes from where it was drawn in the air to where the planner has it on the street, and back
  hang: { from: 0.06, to: 0.24, ease: [0.1, 0.07] }, // m over the street; s (right, left)
  toe: 0.075, // m: his toes, pointed, reach this far below a flat sole
  point: 0.05, // m: … and are given this much room over the street
  clear: 0.025, // m: … a foot that trails behind him: from its boot's tip, as far as his shin tips it
  swing: { w: [11, 8], z: 0.5, by: 0.42, most: 0.3, jerk: 55, turn: [16, 13], far: 0.75 }, // rad/s (right, left), of critical; m a m/s² of his root's; m; m/s² at the most; the turn's own springs, and rad behind at the most
};
/** The hover's legs (halcyon/poses.js hoverLoco, the owner's pick): the right knee drawn up, the left hanging. */
const HOVER = [
  { foot: [-0.1, ANK + 0.34, 0.12], knee: [-0.1, 0.4, 1], yaw: -0.12 },
  { foot: [0.12, ANK - 0.02, -0.06], knee: [0.1, 0, 1], yaw: 0.1 },
];

/** What `step` writes into his pose. */
const OWN = [P.bodyY, P.bodyZ, P.pitch, P.hdX, P.rFy, P.lFy, P.rFf, P.lFf, ...[P.rF, P.lF, P.rK, P.lK].flatMap((i) => [i, i + 1, i + 2])];

const _roll = { on: 0, up: 0 }, Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _m = new THREE.Matrix4();
const newFoot = () => ({ mode: 0, on: 0, off: false, stood: false, wx: 0, wz: 0, wyaw: 0, up: ANK, a: 0, t: 0, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, hang: 0, st: 0, deep: 0, sx: 0, sz: 0, svx: 0, svz: 0, lag: 0, lagV: 0, fresh: false, over: 0, ty: 0, how: -1, e: 1, ex: 0, ey: 0, ez: 0, d: new THREE.Vector3(), dv: new THREE.Vector3(), dq: new THREE.Quaternion(), eq: new THREE.Quaternion(), q0: new THREE.Quaternion(), q1: new THREE.Quaternion(), q2: new THREE.Quaternion(), q3: new THREE.Quaternion() });

export class AirLegs {
  /** `D`: his DrawnBody. */
  constructor(D) {
    this.D = D;
    this.f = [newFoot(), newFoot()]; // right, left. mode: 0 on the street, 1 pushing off it, 2 on its way up, 3 in the air, 4 its toes down
    this.on = false;
    this.h = this.y = this.vy = 0; // his root's height, his body's
    this.sink = this.sinkV = 0;
    this.near = 0; // how near a blow is, either side
    this.gone = 0; // s since he was put somewhere else, still
    this.flit = 0; // s since he was, in the middle of a blow
    this.air = false; // his legs have air under them
    this.sunk = 0; // m his root's floor is down for them (`solve`)
    this.late = false; // … once a blow has gone through his pose
    this.down = 0; // he is on his way down to the street
    this.px = this.pz = this.yaw = this.vx = this.vz = 0;
    this.x = this.z = this.at = this.hn = 0; // his root now
    this.c = 1;
    this.s = 0;
    this.did = new Float32Array(OWN.length);
  }

  reset() {
    this.on = false;
    this.did.fill(0);
  }

  /** Before the animator keeps pose `cur` to fade out of (anim.js play): as the clip had it. What is added here goes on being added,
   *  and it was in the kept pose already: a blow that ended while his root rose dropped him 8 cm in one frame. */
  untold(cur) {
    for (let i = 0; i < OWN.length; i++) cur[OWN[i]] -= this.did[i];
    this.did.fill(0);
  }

  /** How much of field `i` of his pose that is. */
  told(i) {
    const k = OWN.indexOf(i);
    return k < 0 ? 0 : this.did[k];
  }

  /** After the animator's feet, before its joints (anim.js _feet). */
  step(dt) {
    const B = this.D.B, d = this.D.d, pl = B.player, cur = B.cur, HS = B.drawScale, W = AIR;
    const x = fin(pl.position?.x) / HS, z = fin(pl.position?.z) / HS, h = Math.max(0, fin(pl.position?.y)) / HS, yaw = fin(pl.yaw);
    const c = (this.c = Math.cos(yaw)), s = (this.s = Math.sin(yaw));
    this.x = x;
    this.z = z;
    this.at = yaw;
    this.hn = h;
    for (let i = 0; i < OWN.length; i++) this.did[i] = -cur[OWN[i]];
    const jump = !this.on || Math.abs(h - this.h) > 1.2 || Math.hypot(x - this.px, z - this.pz) > 1.6;
    this.gone = jump ? 0.12 : Math.max(0, this.gone - dt);
    this.flit = jump && this.on ? 0.12 : Math.max(0, this.flit - dt);
    const act = d.mode === 'act' ? d.brain?.act : null, K = B.footwork;
    // (put down somewhere else in the middle of a blow, his root is at the street for a frame (flight.js): his legs are not)
    const air = (this.air = h > W.low || (this.flit > 0 && !!act && !act.def?.halClip && B.target[P.footFlat] < 0.3));
    if (jump) {
      this.on = true;
      this.y = h;
      this.vy = this.sink = this.sinkV = this.vx = this.vz = 0;
      for (const F of this.f) {
        F.mode = air ? 3 : 0;
        F.stood = F.off = false;
        F.hang = smoothstep(W.hang.from, W.hang.to, h);
        F.deep = air ? 1 : 0;
        F.sx = F.sz = F.svx = F.svz = F.lag = F.lagV = 0;
      }
    }
    const go = dt > 1e-5 && !jump, rise = go ? (h - this.h) / dt : 0, by = go ? wrapAngle(yaw - this.yaw) : 0;
    // (his way down to the street: flight.js has his height at 0 next. What his pose stands on then is the street)
    // (or his drawn clip has him on it, its key `up`: drawnBody.js _rise)
    const up = pl.atk?.def?.up, lands = !!up && this.D.riseAt?.(up, fin(this.D.shown) + 0.1) < 0.05;
    const fl = d.flight, T = pl.touch, foot = d.mode === 'foot' && !!T, down = h > W.low && (lands || (foot ? T.st === 'flare' || T.bnd > 0.5 : d.mode === 'act' && fl && !fl.owns() && fl._want() < 0.05));
    this.down += ((down ? 1 : 0) - this.down) * (go ? 1 - Math.exp(-dt / 0.03) : 1);
    this.near = act ? Math.max(1 - smoothstep(0.03, 0.16, fin(K.tc, 9)), 1 - smoothstep(0.03, 0.18, fin(K.since, 9))) : 0;

    // ---- how high his body is: up behind his root, down with it; and what a landing does to his knees
    if (go) {
      const L = W.lag, G = W.give, n = Math.max(1, Math.ceil(dt * 240)), e = dt / n;
      const y0 = this.h;
      for (let i = 0; i < n; i++) {
        const to = y0 + ((h - y0) * (i + 1)) / n;
        this.vy += (L.w * L.w * (to - this.y) - 2 * L.z * L.w * this.vy) * e;
        this.y += this.vy * e;
        this.sinkV += (-G.w * G.w * this.sink - 2 * G.z * G.w * this.sinkV) * e;
        this.sink += this.sinkV * e;
      }
      if (h <= W.low && this.h > W.low && rise < -0.2 && !(d.mode === 'foot') && !act?.def?.halClip) this.sinkV -= G.by + G.more * Math.min(4, -rise);
      const most = lerp(L.most, L.blow, this.near);
      if (this.y > h) {
        this.y = h;
        this.vy = Math.min(this.vy, Math.max(0, rise));
      } else if (this.y < h - most) {
        this.y = h - most;
        this.vy = Math.max(this.vy, rise);
      }
      if (!Number.isFinite(this.y + this.vy + this.sink + this.sinkV)) (this.y = h), (this.vy = this.sink = this.sinkV = 0);
    }
    const off = this.y - h;
    cur[P.bodyY] += off + this.sink;
    cur[P.bodyZ] += -0.25 * this.sink; // (his weight over the balls of his feet as his knees give)
    cur[P.pitch] -= 0.5 * this.sink;
    cur[P.hdX] += 0.5 * this.sink;

    // ---- what his root does to his legs
    const S = W.swing, vx = go ? (x - this.px) / dt : 0, vz = go ? (z - this.pz) / dt : 0;
    let ax = go ? (vx - this.vx) / dt : 0, az = go ? (vz - this.vz) / dt : 0;
    const a0 = Math.hypot(ax, az), q = a0 > S.jerk ? S.jerk / a0 : 1;
    ax *= q;
    az *= q;
    this.vx = vx;
    this.vz = vz;
    const trail = fin(this.D.body?.trail?.y), flat0 = cur[P.footFlat], t = B.time;
    let flatR = cur[P.rFf], flatL = cur[P.lFf];
    for (let i = 0; i < 2; i++) {
      const F = this.f[i], o = i ? P.lF : P.rF, oy = i ? P.lFy : P.rFy, ok = i ? P.lK : P.rK, H = HOVER[i];
      if (go) {
        F.t += dt;
        // (nothing of it while a blow has his legs: what was left of it afterwards took the foot he was to land on up from the street again)
        const want = smoothstep(W.hang.from, W.hang.to, h) * (1 - this.down) * (1 - this.near);
        F.hang += (want - F.hang) * (1 - Math.exp(-dt / W.hang.ease[i]));
        F.deep += ((air ? 1 : 0) - F.deep) * (1 - Math.exp(-dt / 0.03));
        // (its own spring behind him: thrown out by what his root does, and by its turn)
        const w = S.w[i], n = Math.max(1, Math.ceil(dt * 120)), e = dt / n, wt = S.turn[i];
        F.lag = clamp(F.lag - by, -S.far, S.far);
        for (let k = 0; k < n; k++) {
          F.svx += (-w * w * F.sx - 2 * S.z * w * F.svx - S.by * ax) * e;
          F.svz += (-w * w * F.sz - 2 * S.z * w * F.svz - S.by * az) * e;
          F.sx += F.svx * e;
          F.sz += F.svz * e;
          F.lagV += (-wt * wt * F.lag - 1.5 * wt * F.lagV) * e;
          F.lag += F.lagV * e;
        }
        const l = Math.hypot(F.sx, F.sz);
        if (l > S.most) {
          F.sx *= S.most / l;
          F.sz *= S.most / l;
          F.svx *= 0.5;
          F.svz *= 0.5;
        }
        if (!Number.isFinite(F.sx + F.sz + F.svx + F.svz + F.lag + F.lagV)) F.sx = F.sz = F.svx = F.svz = F.lag = F.lagV = 0;
      }
      if (!air) {
        // on the street: the planner's
        if (F.mode !== 0) F.mode = 0;
        F.off = false;
        F.stood = cur[o + 1] < ANK + 0.05 && !(B.clipGoes > 0.5);
        F.wx = x + cur[o] * c + cur[o + 2] * s;
        F.wz = z + cur[o + 2] * c - cur[o] * s;
        F.wyaw = yaw + cur[oy];
        F.up = cur[o + 1];
        F.a = Math.max(0, fin(B.rollAt?.[i]));
        F.sx = F.sz = F.svx = F.svz = F.lag = F.lagV = 0;
        continue;
      }
      if (F.mode === 0) {
        if (this.gone > 0) {
          F.mode = 3; // (he was not there to push off)
          F.hang = 1;
        } else F.mode = F.stood && rise > 0 ? 1 : 2;
        F.t = 0;
        this._from(F, x, z, c, s, yaw, F.up - h);
        if (F.mode === 2) {
          if (foot && !F.stood) F.mode = 3; // (it is on its way already: bounds.js)
          else this._let(F, rise, i);
        }
      }
      // where the pose has it, and in his hover if it only stands there
      // (`flat` 0: its toes are pointed on purpose, long under him; nor does one stand that a pose has under the floor)
      const ty = B.target[o + 1], stand = (1 - smoothstep(ANK + 0.03, ANK + 0.16, ty)) * smoothstep(ANK - 0.08, ANK - 0.03, ty) * smoothstep(0, 0.04, B.target[P.footFlat]);
      F.st = jump ? stand : F.st + (stand - F.st) * (1 - Math.exp(-dt / 0.06)); // (one that only swings through there is on its way)
      const hw = F.hang * F.st * (1 - this.near);
      if (hw > 0) {
        const sway = Math.sin(t * TAU * 0.7 - (i ? 1.5 : 0.9)), slow = Math.sin(t * 0.9 + i * 2.1);
        cur[o] = lerp(cur[o], H.foot[0] + 0.012 * slow, hw);
        cur[o + 1] = lerp(cur[o + 1], H.foot[1] + (i ? 0.012 : 0.02) * sway, hw);
        cur[o + 2] = lerp(cur[o + 2], H.foot[2] + (i ? 0.034 : 0.014) * sway + 0.012 * slow, hw);
        for (let k = 0; k < 3; k++) cur[ok + k] = lerp(cur[ok + k], H.knee[k], hw);
        cur[oy] += wrapAngle(H.yaw - cur[oy]) * hw;
        const f = lerp(1, 0.2 / Math.max(0.2, flat0), hw);
        if (i) flatL *= f;
        else flatR *= f;
      }
      this._hip(cur, i, _p);
      const behind = 1 - 0.8 * smoothstep(0.22, 0.45, _p.z - cur[o + 2]); // (one left behind him meets the street on its toes, not flat)
      if (i) flatL *= behind;
      else flatR *= behind;
      // (the planner eases no foot under his root's floor (footwork.js): a pose has it there, where his legs hang from hips that sank.
      // Only what it kept back: a foot it leaves to the clip is as deep as that already)
      cur[o + 1] += off + Math.min(0, ty - Math.min(ANK, cur[o + 1])) * F.deep * (1 - hw);
      const level = clamp(flat0 * (i ? flatL : flatR), 0, 1);
      let room = W.point * (1 - smoothstep(0.6, 1, level)); // (a flat one has no toes under it)
      if (level < 0.99 && this.down < 0.99) {
        // (one that trails behind him hangs them deeper than one under him: they brushed along the street)
        const l = clamp(_p.distanceTo(_v.set(cur[o], cur[o + 1], cur[o + 2])), 0.2, LEG), bend = Math.acos(clamp((l * l + DIM.shin * DIM.shin - DIM.thigh * DIM.thigh) / (2 * l * DIM.shin), -1, 1));
        const tip = clamp(Math.atan2(_p.z - _v.z, _p.y - _v.y) + bend, 0, 1.3) * (1 - level);
        room = Math.max(room, (rollSole(B.sole, tip, _roll).up + W.clear * (1 - level)) * (1 - this.down));
      }
      const low = ANK + room - h;
      if (cur[o + 1] < low) {
        // (under his root's floor he has air, under the street he has not: the leg goes out along it, as long as it was)
        this._hip(cur, i, _p);
        const dx = cur[o] - _p.x, dz = cur[o + 2] - _p.z, f = Math.hypot(dx, dz), l = Math.min(0.97 * LEG, Math.hypot(f, cur[o + 1] - _p.y)), y = _p.y - low, g = Math.sqrt(Math.max(0, l * l - y * y));
        if (g > f && f > 0.05) {
          const e = 1 + (g / f - 1) * smoothstep(0.1, 0.35, f); // (one that hangs under him has nowhere to go but up)
          cur[o] = _p.x + dx * e;
          cur[o + 2] = _p.z + dz * e;
        }
        cur[o + 1] = low;
      }
      const own = (1 - this.near) * smoothstep(0.02, 0.2, h);
      if (own > 0) {
        // (his leg swung about its hip: as long as it was)
        this._hip(cur, i, _p);
        const g = (F.lag - trail) * own, cg = Math.cos(g), sg = Math.sin(g), dx = cur[o] - cur[P.bodyX], dz = cur[o + 2] - cur[P.bodyZ];
        const l = Math.hypot(cur[o] - _p.x, cur[o + 1] - _p.y, cur[o + 2] - _p.z);
        let nx = cur[P.bodyX] + dx * cg + dz * sg + (F.sx * c - F.sz * s) * own - _p.x, ny = cur[o + 1] - _p.y, nz = cur[P.bodyZ] + dz * cg - dx * sg + (F.sx * s + F.sz * c) * own - _p.z;
        const m = l / Math.max(1e-4, Math.hypot(nx, ny, nz));
        cur[o] = _p.x + nx * m;
        cur[o + 1] = _p.y + ny * m;
        cur[o + 2] = _p.z + nz * m;
        cur[oy] += g;
      }
      if (F.mode === 1) {
        // it pushes: where it stood, until his leg is long and he is on his toes (plant says how far)
        const P0 = W.push;
        if (F.t > P0.last || F.a >= P0.roll || rise < -0.1 || (i === 0 && F.a > P0.first)) this._let(F, rise, i);
        else {
          const dx = F.wx - x, dz = F.wz - z;
          cur[o] = dx * c - dz * s;
          cur[o + 1] = ANK - h;
          cur[o + 2] = dx * s + dz * c;
          cur[oy] = wrapAngle(F.wyaw - yaw);
        }
      }
      // (toes that are down go up with his root again, or with a pose that picks that foot up)
      if (F.mode === 4 && (rise > 0.1 || (stand < 0.35 && cur[o + 1] > F.y + 0.05))) this._let(F, rise, i);
      if (F.mode === 2) {
        const T = F.T, u = clamp(F.t / T, 0, 1), u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * T;
        cur[o] = a * F.x + b * F.vx + (1 - a) * cur[o];
        cur[o + 1] = a * F.y + b * F.vy + (1 - a) * cur[o + 1];
        cur[o + 2] = a * F.z + b * F.vz + (1 - a) * cur[o + 2];
        cur[oy] = F.yaw + wrapAngle(cur[oy] - F.yaw) * (1 - a);
        this._hip(cur, i, _p);
        const nx = cur[o] - _p.x, ny = cur[o + 1] - _p.y, nz = cur[o + 2] - _p.z, l = Math.hypot(nx, ny, nz), m = Math.min(1, (0.985 * LEG) / Math.max(1e-4, l));
        cur[o] = _p.x + nx * m;
        cur[o + 1] = _p.y + ny * m;
        cur[o + 2] = _p.z + nz * m;
        if (u >= 1) F.mode = 3;
      }
      const over = h + cur[o + 1] - ANK, falls = over < F.over + 0.002 && !(ty > ANK + 0.005 && ty > F.ty + 0.002);
      F.over = over;
      F.ty = ty;
      if (!foot && (F.mode === 3 || F.mode === 2) && rise < -0.15 && falls && stand > 0.6 && this.near < 0.2 && over < W.toe) {
        // his toes are down (not a foot he is picking up: it was put down for three frames, and jumped off again)
        F.mode = 4;
        F.t = 0;
        F.fresh = true;
        F.wx = x + cur[o] * c + cur[o + 2] * s;
        F.wz = z + cur[o + 2] * c - cur[o] * s;
        F.wyaw = yaw + cur[oy];
      } else if (F.mode === 4) {
        const dx = F.wx - x, dz = F.wz - z;
        cur[o] = dx * c - dz * s;
        cur[o + 2] = dx * s + dz * c;
        cur[oy] = wrapAngle(F.wyaw - yaw);
      }
    }
    cur[P.rFf] = flatR;
    cur[P.lFf] = flatL;
    for (let i = 0; i < OWN.length; i++) this.did[i] += cur[OWN[i]];
    // (the planner goes on from where they are drawn)
    if (air)
      for (let i = 0; i < 2; i++) {
        const A = B.feet[i], o = i ? P.lF : P.rF;
        A.ox = cur[o];
        A.oy = Math.max(ANK, cur[o + 1]);
        A.oz = cur[o + 2];
        A.oyaw = cur[i ? P.lFy : P.rFy];
        A.qx = (x + A.ox * c + A.oz * s) * HS;
        A.qz = (z + A.oz * c - A.ox * s) * HS;
        A.qyaw = yaw + A.oyaw;
      }
    if (dt > 1e-5 || jump) {
      this.h = h;
      this.px = x;
      this.pz = z;
      this.yaw = yaw;
    }
  }

  /** Where foot `F` stands, as his root sees it now; `on`: how far its ankle is out over its toes. */
  _from(F, x, z, c, s, yaw, y, on = 0) {
    const dx = F.wx - x, dz = F.wz - z;
    F.yaw = wrapAngle(F.wyaw - yaw);
    F.x = dx * c - dz * s + on * Math.sin(F.yaw);
    F.y = y;
    F.z = dx * s + dz * c + on * Math.cos(F.yaw);
  }

  /** It lets go of the street: it stays behind as his root goes. */
  _let(F, rise, i) {
    if (F.mode === 1 || F.mode === 4) this._from(F, this.x, this.z, this.c, this.s, this.at, F.y + this.h - this.hn, F.on);
    F.mode = 2;
    F.t = 0;
    F.T = this.D.pilot.touch?.bnd > 0.5 ? 0.1 : AIR.trail[i];
    F.vx = clamp(-(this.vx * this.c - this.vz * this.s), -3, 3);
    F.vz = clamp(-(this.vx * this.s + this.vz * this.c), -3, 3);
    F.vy = clamp(-rise, -2, 0.5);
  }

  /** His hip joint in his root's space, as `cur` has his body. */
  _hip(cur, i, out) {
    const pitch = cur[P.pitch], yaw = cur[P.yaw], cy = Math.cos(yaw), sy = Math.sin(yaw), x0 = i ? DIM.hip[0] : -DIM.hip[0], z1 = HIP * Math.sin(pitch);
    return out.set(x0 * cy + z1 * sy + cur[P.bodyX], DIM.pivot + cur[P.bodyY] + HIP * Math.cos(pitch), z1 * cy - x0 * sy + cur[P.bodyZ]);
  }

  /** Pose `p` onto his joints (`put`: anim.js apply). It keeps an ankle over his root's floor, which is right on the street: in the
   *  air his hips sank for a blow and his legs folded under him, nothing being there. That floor goes down for it, he does not.
   *  (Where a blow goes through him his pose is made in there (drawnReact.js `wave`), on springs that must not see it: `floor` after.) */
  solve(p, put) {
    const B = this.D.B, R = B.reacts, r = B.rig, y = r.root.position.y, late = !!R?.wave && !!B.pieces?.react && R.busy;
    this.sunk = 0;
    this.late = late;
    if (!late) this.floor(p);
    put.call(B, p);
    this.late = false;
    const x = this.sunk;
    if (!(x > 0)) return;
    const q = late ? B._worn : p;
    q[P.bodyY] -= x;
    q[P.rF + 1] -= x;
    q[P.lF + 1] -= x;
    r.root.position.y = y;
    r.body.position.y -= x;
    r.root.updateMatrixWorld(true);
  }

  floor(p) {
    const x = this.on && this.air ? clamp(0.06 - Math.min(p[P.rF + 1], p[P.lF + 1]), 0, this.h) : 0, r = this.D.B.rig;
    if (!(x > 0)) return;
    this.sunk = x;
    r.root.position.y -= x * r.root.scale.y;
    p[P.bodyY] += x;
    p[P.rF + 1] += x;
    p[P.lF + 1] += x;
  }

  /** After his body layer (`B`, bossBody.js): it has his hips go into a blow ahead of the clip's, and off the floor his legs went
   *  round with them: 30 degrees out to one side, and back in the frame of the contact, where the clip's hips are there too. His
   *  hips turn; the legs hang from them as the pose has them. */
  square(B) {
    const w = B.turned ? smoothstep(0.03, 0.12, this.h) : 0;
    if (!(w > 0)) return;
    const L = this.D.B.rig.legs, O = B.B1.p, u = B.up;
    _q.copy(O).multiply(_q2.copy(B.B0.p).invert());
    const by = 2 * Math.atan2(_q.x * u.x + _q.y * u.y + _q.z * u.z, _q.w);
    if (!(Math.abs(by) > 1e-4)) return;
    for (let i = 0; i < 2; i++) {
      // (one that has just let go of the street stood where it was drawn: its knee comes off it with no turn at all)
      const F = this.f[i], own = clamp(1 - fin(i ? B.w.FL : B.w.FR), 0, 1) * w * (F.mode === 2 ? smoothstep(0, AIR.toes, F.t) : 1);
      if (F.mode < 2 || F.mode > 3 || !(own > 0)) continue;
      _q.copy(O).invert().multiply(_q2.setFromAxisAngle(u, -wrapAngle(by) * own)).multiply(O);
      (i ? L.L : L.R).thigh.quaternion.premultiply(_q);
    }
  }

  /** After his body layer, before the hit's and the contact's (react.js): his legs as they are. */
  keep() {
    const L = this.D.B.rig.legs;
    for (let i = 0; i < 2; i++) {
      const g = i ? L.L : L.R, F = this.f[i];
      F.q0.copy(g.thigh.quaternion);
      F.q1.copy(g.shin.quaternion);
      F.q2.copy(g.foot.quaternion);
    }
  }

  /** After those: they moved his body and left his feet where they were, which is right on the street. In the air his legs go with
   *  his hips: a contact that carried him 0.2 m folded both his knees under him. */
  along() {
    const L = this.D.B.rig.legs, w = smoothstep(0.08, 0.2, this.h);
    if (!(w > 0)) return;
    for (let i = 0; i < 2; i++) {
      const g = i ? L.L : L.R, F = this.f[i];
      if (F.mode === 0 || F.mode === 1 || F.mode === 4) continue;
      g.thigh.quaternion.slerp(F.q0, w);
      g.shin.quaternion.slerp(F.q1, w);
      g.foot.quaternion.slerp(F.q2, w);
    }
  }

  /** After every layer (drawnAnim.js finish): a foot that pushes, has its toes down or stands, on the street. */
  plant(dt, knees) {
    const D = this.D, B = D.B, r = B.rig, S = B.sole, own = !(B.clipGoes > 0.004) && !(D.d.bodyQuiet > 0.01), go = dt > 1e-5;
    r.root.updateMatrixWorld(true);
    _m.copy(r.root.matrixWorld).invert();
    r.root.getWorldQuaternion(_qr);
    for (let i = 0; i < 2; i++) {
      const F = this.f[i], leg = i ? r.legs.L : r.legs.R, up = _t.setFromMatrixPosition(leg.foot.matrixWorld).applyMatrix4(_m).y + this.h - S.low;
      // (one behind a knee that is down is on its toes, kneel.js: laid flat there, its ankle folded up onto a shin that lay on the street)
      const stands = F.mode === 0 && own && F.stood && B.feet[i].lock && Math.abs(B.rollAt?.[i] ?? 0) < 0.02 && !(knees[i] > 0.02);
      // how it is drawn: by a clip, in the air (or on its way up), the planner's, standing, on its toes under a man who comes down
      const how = F.mode === 4 ? 3 : F.mode !== 0 ? 0 : !own ? -1 : stands ? 2 : 1;
      if (F.mode === 2 && F.off && F.t < AIR.toes) {
        // (from where and how it was drawn on the street, into what his layers make of the leg: a turn of his hips took it 9 cm
        // along in the frame it let go)
        const o = i ? P.lF : P.rF, c = B.cur, w = 1 - smoothstep(0, AIR.toes, F.t);
        leg.foot.quaternion.slerp(F.q3, w);
        reachAnkle(leg, _t.lerp(_p.set(c[o], c[o + 1] + S.raise, c[o + 2]), w).applyMatrix4(r.root.matrixWorld));
      } else if (stands) {
        // (the solvers stop at a knee of 160 degrees and take the foot up instead: he stands on a straighter leg than that)
        if (up > 0.0015) this._put(leg, F, 0, 0.997);
      } else if (F.mode === 1 || F.mode === 4) {
        // (its ankle as high as the pose has it: toes, then ball, then heel)
        let least = 0;
        if (F.mode === 4) while (least < 0.7 && rollSole(S, least, _roll).up < up) least += 0.05;
        if (F.fresh) {
          // (it comes down where his layers have drawn it, not where his pose alone has it: that was up to 14 cm off)
          const w = wrapAngle(F.wyaw - this.at), ax = _t.x - _roll.on * Math.sin(w), az = _t.z - _roll.on * Math.cos(w);
          F.fresh = false;
          F.wx = this.x + ax * this.c + az * this.s;
          F.wz = this.z + az * this.c - ax * this.s;
        }
        F.a = this._put(leg, F, least, AIR.push.reach);
        F.y = S.low + _roll.up - this.h - S.raise;
        F.on = _roll.on;
        F.q3.copy(leg.foot.quaternion);
        F.off = true;
      }
      _t.setFromMatrixPosition(leg.foot.matrixWorld).applyMatrix4(_m);
      leg.foot.getWorldQuaternion(_q3).premultiply(_q2.copy(_qr).invert());
      if (how !== F.how) {
        // (the same the other way about, for one that was on its way when he went up, and one that is set down on the street where
        // the solvers had it over it)
        F.e = how > 0 || (how === 0 && F.how > 0) ? 0 : 1;
        F.ex = F.d.x + F.dv.x - _t.x;
        F.ey = F.d.y + F.dv.y - _t.y;
        F.ez = F.d.z + F.dv.z - _t.z;
        F.eq.copy(_q3).invert().premultiply(F.dq);
        if (how > 0 && F.how === 0) F.ey = Math.max(0, F.ey); // (not into the street, toes first)
        F.how = how;
      } else if (go) F.e += dt;
      const meets = F.e < AIR.meet;
      if (meets) {
        const w = 1 - smoothstep(0, AIR.meet, F.e);
        _t.x += F.ex * w;
        _t.y += F.ey * w;
        _t.z += F.ez * w;
        // (and turned as it was: over on its toes at once, its ankle still as high as a flat foot's, it lay 5 cm in the street, and for
        // as long as the blow that did it held him there)
        _q3.premultiply(_q2.identity().slerp(F.eq, w));
      }
      // (and wherever it is on its way from or to, none of its sole is in the street)
      const deep = -this.h - _t.y - this._sole(_q3);
      if (deep > 0.001) _t.y += deep;
      if (meets || deep > 0.001) reachAnkle(leg, _p.copy(_t).applyMatrix4(r.root.matrixWorld), _q2.copy(_qr).multiply(_q3));
      if (go) {
        F.dv.subVectors(_t, F.d).clampLength(0, 0.05);
        F.d.copy(_t);
        F.dq.copy(_q3);
      }
    }
  }

  /** How far the lowest point of a foot turned `q` lies under its ankle (m, below 0). */
  _sole(q) {
    const S = this.D.B.sole;
    let low = 0;
    for (const p of S.fore) low = Math.min(low, _v.set(0, p[1], p[0]).applyQuaternion(q).y);
    for (const p of S.aft) low = Math.min(low, _v.set(0, p[1], p[0]).applyQuaternion(q).y);
    return low;
  }

  /** Foot `F` of `leg` on the street over its spot: no flatter than the leg (`most` of its length) lets it lie, no higher on its
   *  toes than it has to be, `least` rad at the least. How far its heel is up. */
  _put(leg, F, least, most) {
    const m = this.D.B.rig.root.matrixWorld, H = _p.setFromMatrixPosition(leg.thigh.matrixWorld).applyMatrix4(_m), L = most * LEG;
    const dx = F.wx - this.x, dz = F.wz - this.z, x = dx * this.c - dz * this.s, z = dx * this.s + dz * this.c, yaw = wrapAngle(F.wyaw - this.at), sx = Math.sin(yaw), cz = Math.cos(yaw);
    let a = 0;
    for (; a < AIR.push.roll; a += 0.07) if (this._ankle(x, z, sx, cz, a).distanceTo(H) <= L) break;
    if (a > 0 && a < AIR.push.roll) {
      const e = Math.max(0, this._ankle(x, z, sx, cz, a - 0.07).distanceTo(H) - L), f = Math.max(0, L - this._ankle(x, z, sx, cz, a).distanceTo(H));
      a -= 0.07 * (f / Math.max(1e-6, e + f));
    }
    // (no way of standing on it is left: it lets go next. A foot ahead of him only gets further off as its heel comes up)
    const over = a >= AIR.push.roll;
    a = clamp(over ? Math.min(F.a + 0.1, a) : a, least, AIR.push.roll);
    // (… and is off it as far as his leg is short of it: drawn out straight for one frame, his knee went 20 cm down and up again)
    const A = this._ankle(x, z, sx, cz, a), d = A.distanceTo(H);
    if (d > L) A.sub(H).multiplyScalar(L / d).add(H);
    reachAnkle(leg, A.applyMatrix4(m), _q.setFromAxisAngle(Y, yaw).multiply(_q2.setFromAxisAngle(X, a)).premultiply(_qr));
    return over ? AIR.push.roll : a;
  }

  /** The ankle of a foot that lies over (x, z), turned to (sx, cz), its heel `a` rad up: in his root's space. */
  _ankle(x, z, sx, cz, a) {
    const S = this.D.B.sole;
    rollSole(S, a, _roll);
    return _t.set(x + _roll.on * sx, S.low + _roll.up - this.h, z + _roll.on * cz);
  }
}
