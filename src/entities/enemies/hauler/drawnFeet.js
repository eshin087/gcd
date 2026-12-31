import * as THREE from 'three';
import { tripoClip, warpTime } from './tripo.js';
import { between, four } from './drawnLoop.js';
import { sampleKeys } from './fold.js';
import { FOOT, STAND, GAIT, CLIP_FEET, ACT_FEET, DRAWN } from './drawnTuning.js';
import { X, Y, RAD, v3, q4, wrap, clamp, mix, smooth, bump, logQ, expQ, addQ } from './drawnMath.js';

// The feet of the Hauler's drawn robot (drawnRobot.js). A foot is DOWN on a spot of the road, where nothing moves it, or on
// its way to the next one through the air:
//   the walk and the run   the clips say when each foot leaves and lands and how it goes through the air; where it lands is
//                          under where he will be then, on the road (so nothing slides however he speeds up, slows or turns)
//   an attack's clip       the same from the clip's own feet, landing where drawnTuning.js CLIP_FEET says
//   a keyed attack         its own steps (ACT_FEET)
//   a step                 anything else: a foot too far off its place under him, or turned too far, takes one
// All of a foot is kept in the world: `b` the point under its ankle with the sole flat, `yaw`, `phi` how far it is rolled (heel up
// > 0, on the ball; toes up < 0, on the heel), `rr` a tilt left over from the air.

const _v = v3(), _v2 = v3(), _f = v3(), _q = q4(), _q2 = q4(), _q3 = q4();

/** The ankle over a foot's place, rolled by phi: `rolled.y` over the road, `rolled.z` ahead of the place. */
export const rolled = { y: 0, z: 0 };
export function roll(phi) {
  const c = Math.cos(phi), s = Math.sin(phi), a = FOOT.ankle;
  if (phi >= 0) {
    const ty = FOOT.toe[0], tz = FOOT.toe[1], y = a - ty;
    // (the front edge of the foot's own plates dips as the heel rises)
    const dip = (ty - FOOT.edge) * c + (FOOT.front - tz) * s - ty;
    rolled.y = ty + y * c + tz * s + Math.max(0, dip - FOOT.dip);
    rolled.z = tz + y * s - tz * c;
  } else {
    rolled.y = a * c + FOOT.heel * s;
    rolled.z = FOOT.heel + a * s - FOOT.heel * c;
  }
  return rolled;
}

export class Foot {
  constructor(s) {
    this.s = s;
    this.sx = s ? -1 : 1;
    this.out = FOOT.out * this.sx;
    this.mode = 'down'; // 'down', 'fly' (on the motion's own way) or 'step'
    this.b = v3();
    this.yaw = 0;
    this.phi = 0;
    this.shown = null; // the roll it was last drawn at (its heel comes up for the leg to reach: drawnRobot.js `_over`)
    this.cap = 0.3; // ... and how far it may
    this.rr = v3();
    this.k = v3(); // the ankle and the foot's turn, in the world
    this.q = q4();
    this.toe = q4(); // the toes' own turn
    this.ax = new THREE.Vector3(1, 0, 0); // the knee's hinge (to his left)
    this.v = v3(); // how fast its place moves
    this.was = v3();
    this.a = v3(); // where it left the road, and how
    this.av = v3();
    this.ayaw = 0;
    this.aphi = 0;
    this.arr = v3();
    this.p0 = 0;
    this.to = v3(); // where it is going
    this.toYaw = 0;
    this.toPhi = 0;
    this.t = 0; // a step's clock and length
    this.T = STAND.secs;
    this.hop = 1; // how much of a step's height it goes up by, and its heel
    this.past = false; // in his stride: it has passed the other foot and is on its way down
    this.brake = 0; // cut short in his stride: the least it still goes on by (m), and once it is down so, 1: the other one steps up first
    this.since = 1; // s since it came down
    this.plan = null; // the attack's own step it is on, and the last it did
    this.done = null;
    this.turn = null;
    this.near = false;
    this.due = 0; // how near it is to coming down on an attack's own way: his body comes down with it
    this.peel = false; // it has just left the road: its toes are still flat
    this.tip = 1; // how much of the clip's own tilt it takes on its way
    this.ride = false; // in the air on an attack's own way (else on the walk's)
    this.ok = v3(); // on an attack's clip: the way from the clip's foot to where it left the road
    this.oq = v3();
    this.wax = v3(); // the hinge the motion asks for (`hinge`: whether it does)
    this.hinge = false;
    this.left = 0; // s until it lands
    this.first = false; // cut short with both feet in the air: this one holds him, whatever is asked of it
    this.along = false; // it left as he had a turn to finish, and goes round with him: from where in his frame, how fast, its heading and tilt
    this.ra = v3();
    this.rv = v3();
    this.rr0 = v3();
    this.ryaw = 0;
    this.ld = v3(); // the way its leg pointed and the hinge it had, last frame (his frame; drawnRobot.js `_legs`)
    this.la = v3();
  }

  /** The ankle and the foot's turn from its place, heading and roll. */
  pose() {
    const g = roll(this.phi), S = Math.sin(this.yaw), C = Math.cos(this.yaw);
    this.k.set(this.b.x + S * g.z, this.b.y + g.y, this.b.z + C * g.z);
    this.q.setFromAxisAngle(Y, this.yaw).multiply(_q.setFromAxisAngle(X, this.phi)).multiply(_q.setFromAxisAngle(Y, -this.out));
    if (this.rr.lengthSq() > 1e-10) this.q.premultiply(expQ(this.rr, _q));
  }

  /** ... and back: its place, heading, roll and tilt from the ankle and the foot's turn. With the heading given (a foot that
   *  hangs by its toes, or past that, has none of its own) the roll is about that one. */
  read(yaw = null) {
    if (yaw === null) {
      _f.set(Math.sin(this.out), 0, Math.cos(this.out)).applyQuaternion(this.q);
      const h = Math.hypot(_f.x, _f.z);
      if (h > 0.2) this.yaw += wrap(Math.atan2(_f.x, _f.z) - this.yaw);
      this.phi = clamp(Math.atan2(-_f.y, h), -1.2, 1.4);
    } else {
      this.yaw = yaw;
      _q.setFromAxisAngle(Y, -yaw).multiply(this.q).multiply(_q2.setFromAxisAngle(Y, this.out));
      this.phi = wrap(2 * Math.atan2(_q.x, _q.w));
    }
    const g = roll(this.phi), S = Math.sin(this.yaw), C = Math.cos(this.yaw);
    this.b.set(this.k.x - S * g.z, this.k.y - g.y, this.k.z - C * g.z);
    _q2.setFromAxisAngle(Y, this.yaw).multiply(_q.setFromAxisAngle(X, this.phi)).multiply(_q.setFromAxisAngle(Y, -this.out));
    logQ(_q3.copy(this.q).multiply(_q2.invert()), this.rr);
  }

  /** How low its sole is, the toes bent as they are. */
  low() {
    const S = Math.sin(this.out), C = Math.cos(this.out), a = -FOOT.ankle;
    let y = 1e9;
    for (let i = 0; i < 4; i++) {
      const x = i & 1 ? 0.34 : -0.34, z = i & 2 ? FOOT.front : FOOT.heel;
      _v2.set(C * x + S * z, i & 2 ? a + FOOT.edge : a, -S * x + C * z).applyQuaternion(this.q);
      y = Math.min(y, _v2.y);
    }
    _v2.set(S * FOOT.toe[1], FOOT.toe[0] + a, C * FOOT.toe[1]).applyQuaternion(this.q);
    const t = _v2.y, z = FOOT.tip - FOOT.toe[1];
    _v2.set(S * z, -FOOT.toe[0], C * z).applyQuaternion(_q3.copy(this.q).multiply(this.toe));
    return this.k.y + Math.min(y, t + _v2.y);
  }

  shift(dx, dz) {
    for (const v of [this.b, this.a, this.to, this.k, this.was]) (v.x += dx), (v.z += dz);
  }
}

// ------------------------------------------------------------------------------------------------ the clips, read once
const SWING = 24, STANCE = 16, COLS = 14;

/** Row u (0..1) of a table of n + 1 rows into `out`. */
function row(T, n, cols, u, out) {
  const x = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), k = x - i, a = i * cols, b = a + cols;
  for (let c = 0; c < cols; c++) out[c] = T[a + c] + (T[b + c] - T[a + c]) * k;
  return out;
}

/** The attacks' own steps in order: when the first begins and the last ends. Going down on his knees he may do it with the other
 *  leg first (`flip`). */
const other = (g) => ({ ...g, to: [-g.to[0], g.to[1], -g.to[2]] });
for (const K of Object.values(ACT_FEET)) if (K.stay) K.flip = { L: K.R.map(other), R: K.L.map(other), stay: true };
for (const L of [CLIP_FEET, ACT_FEET, ...Object.values(ACT_FEET).filter((K) => K.flip)]) {
  for (const K of L.flip ? [L.flip] : Object.values(L)) {
    K.all = [...K.L, ...K.R];
    K.first = Math.min(99, ...K.all.map((g) => g.up));
    K.last = Math.max(-1, ...K.all.map((g) => g.down));
  }
}

export class Feet {
  /** `B` the drawn robot (drawnRobot.js): its skeleton, which motion he is in, where his root is and goes. */
  constructor(B) {
    this.B = B;
    this.L = new Foot(0);
    this.R = new Foot(1);
    this.list = [this.L, this.R];
    this.tables = {};
    this.gaits = null;
    this.free = false; // in the walk: the clips' steps let go (he turns hard, or brakes): steps of his own
    this.freeT = 0;
    this.wait = null; // a foot high up as a kick is cut short: what he does next waits for it
    this.flip = false; // he goes down on his knees the other way round
    this.dir = 1; // the way he went as he set off
    this.slip = 0; // m: how far the foot he goes over is ahead of where the clock has it
    this.slipP = 0;
    this._a = new Float32Array(COLS);
    this._b = new Float32Array(COLS);
    this._w = { k: v3(), q: q4(), toe: q4(), ax: v3(), pitch: 0 };
    this._w2 = { k: v3(), q: q4(), toe: q4(), ax: v3(), pitch: 0 };
    this.at = { down: true, p: 0, i: 0 }; // where in its stride a foot is
    this.away = v3(); // (how far his root goes in the time a step takes)
  }

  /** A clip's feet, frame by frame (his body's frame, m): the ankle, the turn, the toes, the knee's hinge, the heading. */
  table(name) {
    if (this.tables[name]) return this.tables[name];
    const B = this.B, C = B.loops[name] ?? tripoClip(name), N = B.N, F = [], W = Array.from({ length: N }, q4), P = Array.from({ length: N }, v3), yaws = [0, 0];
    for (let f = 0; f < C.n; f++) {
      for (let i = 0; i < N; i++) {
        const o = (f * N + i) * 4, p = B.par[i];
        W[i].set(C.q[o], C.q[o + 1], C.q[o + 2], C.q[o + 3]).normalize();
        if (p < 0) P[i].set(C.hip[f * 3], C.hip[f * 3 + 1], C.hip[f * 3 + 2]).add(B.T.restPos[0]).multiplyScalar(B.S);
        else W[i].premultiply(W[p]), P[i].copy(B.rest[i]).applyQuaternion(W[p]).add(P[p]);
      }
      F.push(B.legs.map((g, s) => {
        const q = W[g.foot].clone(), t = (f * N + g.toe) * 4, fw = v3().set(Math.sin(FOOT.out * (s ? -1 : 1)), 0, Math.cos(FOOT.out)).applyQuaternion(q);
        const y = Math.atan2(fw.x, fw.z);
        yaws[s] = f ? yaws[s] + wrap(y - yaws[s]) : y;
        return { k: P[g.foot].clone(), q, toe: new THREE.Quaternion(C.q[t], C.q[t + 1], C.q[t + 2], C.q[t + 3]).normalize(), ax: v3().set(1, 0, 0).applyQuaternion(W[g.hip]), pitch: Math.atan2(-fw.y, Math.hypot(fw.x, fw.z)), yaw: yaws[s] };
      }));
    }
    return (this.tables[name] = { n: C.n, F, loop: C.loop, C });
  }

  /** A foot of a clip at frame f into `w`; returns its heading (not wrapped). */
  frame(tb, f, s, w) {
    between(tb.n, tb.loop, f);
    const { i, w: k } = four, a = tb.F[i[1]][s];
    let yaw = 0, pitch = 0;
    w.k.set(0, 0, 0), w.ax.set(0, 0, 0), w.q.set(0, 0, 0, 0), w.toe.set(0, 0, 0, 0);
    for (let j = 0; j < 4; j++) {
      const b = tb.F[i[j]][s];
      w.k.addScaledVector(b.k, k[j]);
      w.ax.addScaledVector(b.ax, k[j]);
      addQ(w.q, b.q, a.q, k[j]);
      addQ(w.toe, b.toe, a.toe, k[j]);
      pitch += b.pitch * k[j];
      yaw += wrap(b.yaw - a.yaw) * k[j];
    }
    w.q.normalize(), w.toe.normalize();
    w.pitch = pitch;
    return a.yaw + yaw;
  }

  /** The walk and the run as each foot's stands and swings (GAIT.down): where it lands under him and how it gets there. */
  _gaits() {
    if (this.gaits) return this.gaits;
    const B = this.B, w = this._w, G = (this.gaits = {});
    for (const name of ['walk', 'run']) {
      const tb = this.table(name), n = tb.n, D = tb.C.speed * B.S * tb.C.dur, sh = name === 'run' ? GAIT.shift : 0;
      G[name] = [0, 1].map((s) => {
        const f = new Foot(s), W = GAIT.down[name][s];
        const at = (u, yaw = null) => {
          f.yaw = this.frame(tb, (u + sh) * n, s, w);
          f.k.copy(w.k);
          f.q.copy(w.q);
          f.read(yaw);
          f.phi = soft(f.phi + GAIT.flat * RAD);
          return f;
        };
        // a stand: its place (the middle of it, where the sole is flat), in his frame as it lands
        const stand = W.map(([a, b]) => {
          let x = 0, z = 0, sy = 0, cy = 0, c = 0;
          for (let i = 0; i <= 20; i++) {
            const u = mix(a, b, 0.3 + 0.4 * (i / 20));
            at(u);
            (x += f.b.x), (z += f.b.z + D * (u - a)), (sy += Math.sin(f.yaw)), (cy += Math.cos(f.yaw)), c++;
          }
          const T = new Float32Array((STANCE + 1) * 4);
          for (let i = 0; i <= STANCE; i++) at(mix(a, b, i / STANCE)), T.set([f.phi, w.ax.x, w.ax.y, w.ax.z], i * 4);
          return { a, b, x: x / c, z: z / c, yaw: Math.atan2(sy, cy), D, T };
        });
        // ... and the swing after it, as shares of the way from that place to the next
        const swing = stand.map((A, i) => {
          const E = stand[1 - i], a = A.b, b = E.a + (i ? 1 : 0), z0 = A.z, z1 = E.z + D * (b - A.a), T = new Float32Array((SWING + 1) * COLS), e = [];
          for (let j = 0; j <= SWING; j++) {
            const p = j / SWING, u = mix(a, b, p);
            at(u, A.yaw + wrap(E.yaw - A.yaw) * p);
            const sl = (f.b.z + D * (u - A.a) - z0) / (z1 - z0);
            T.set([sl, f.b.x - mix(A.x, E.x, sl), f.b.y, f.phi, f.rr.x, f.rr.y, f.rr.z, w.toe.x, w.toe.y, w.toe.z, w.toe.w, w.ax.x, w.ax.y, w.ax.z], j * COLS);
          }
          // (what the clip is off by at its ends is taken off along the way)
          for (let c = 0; c < 3; c++) e.push([T[c], T[SWING * COLS + c] - (c ? 0 : 1)]);
          for (let j = 0; j <= SWING; j++) for (let c = 0; c < 3; c++) T[j * COLS + c] -= mix(e[c][0], e[c][1], j / SWING);
          return { T };
        });
        return { stand, swing };
      });
    }
    return G;
  }

  // ---------------------------------------------------------------- the frame
  /** He stands (`at`: where a fold leaves each foot, { x, z, yaw, phi }). */
  start(at) {
    const B = this.B;
    this.free = false;
    for (const f of this.list) {
      f.mode = 'down';
      f.shown = null;
      f.phi = f.t = f.brake = 0;
      f.plan = f.done = f.turn = null;
      f.since = 1;
      f.toe.identity();
      f.hinge = f.first = f.along = false;
      for (const v of [f.rr, f.v, f.av, f.ok, f.oq, f.ld]) v.set(0, 0, 0);
      this._home(f, f.b, B.x, B.z, B.yaw);
      f.yaw = B.yaw + STAND.toe * f.sx;
      const p = at?.[f.s];
      if (p) f.b.set(p.x, 0, p.z), (f.yaw = p.yaw), (f.phi = p.phi ?? 0);
      f.was.copy(f.b);
      f.pose();
      f.ax.set(Math.cos(B.yaw), 0, -Math.sin(B.yaw));
    }
  }

  /** Where a foot stands under a root at (x, z) that looks along yaw. */
  _home(f, out, x, z, yaw) {
    const S = Math.sin(yaw), C = Math.cos(yaw), l = STAND.half * f.sx, a = STAND.stagger * f.sx;
    return out.set(x + C * l + S * a, 0, z - S * l + C * a);
  }

  /** The motion he is in gives way to another. A foot on its way to a place that went with the old one makes for the near side of
   *  his stand, from where it is and as fast as it is going. With both in the air, the one that is nearer to the road holds him;
   *  one that is high up (a kick cut short) comes down before anything else, where what he does next has it. */
  turnover() {
    const src = this.B.src, [L, R] = this.list, keys = src === 'keys';
    this.free = this.flip = false;
    this.wait = null;
    for (const f of this.list) {
      const g = f.plan;
      f.plan = f.turn = f.done = null;
      f.first = false;
      if (f.mode !== 'step' || src === 'gait' || src === 'fold') continue;
      if (g) this._catch(f);
      else this._lift(f, f.T - f.t); // (its place may be another one now)
    }
    if (!keys) return;
    const up = (f) => f.mode === 'fly' || f.mode === 'step', f = up(L) && (!up(R) || L.left < R.left) ? L : up(R) ? R : null;
    const high = f && (f.b.y > STAND.high || Math.abs(this.B.oy.x) > 1), K = this._keys(), flat = K?.stay && K.all.some((g) => !g.heel);
    if (K?.stay && !flat) {
      // (dying: the first on its knee is the one in the air, or the one that is well ahead of him: it passes under him before he
      // is down. A knee that is on the road already stays there, and the other one comes down to it)
      const a = this.B.in(L.b, _v).z - this.B.in(R.b, _v2).z, l = this.kneels(L), r = this.kneels(R);
      this.flip = l !== r ? l : f ? f === L : a > STAND.before;
      const G = this._keys();
      if (l) L.done = G.L[0];
      if (r) R.done = G.R[0];
    } else if (high) this.flip = f === R;
    if (high) {
      this.wait = f;
      this._catch(f);
      f.first = true;
      const g = (f.s ? this._keys()?.R : this._keys()?.L)?.[0];
      if (g) this._bound(f, g); // (where what he does next would have it)
      f.left = f.T = Math.min(0.7, Math.max(f.T, this.B.round)); // (and not across the other one, before he is round)
    } else if (up(L) && up(R)) this.hold(f);
  }

  /** It has to hold him: it comes down at once, about where it is. */
  hold(f) {
    const left = f.left;
    this._lift(f, STAND.catch);
    f.T = clamp(left, 0.06, STAND.catch);
    f.near = f.first = true;
  }

  /** Its knee is on the road, the foot behind on its toes. */
  kneels(f) {
    return f.mode === 'down' && f.phi > 0.9;
  }

  /** The keyed act's own steps, if it has any. */
  _keys() {
    const K = this.B.act && ACT_FEET[this.B.name];
    return K?.flip && this.flip ? K.flip : K;
  }

  /** ... a foot on its way to one of them: from high up it takes as long as it needs. */
  _bound(f, g) {
    f.plan = g;
    this._target(f, 0);
    f.T = Math.min(0.7, Math.max(f.T, Math.hypot(f.to.x - f.b.x, f.b.y, f.to.z - f.b.z) / STAND.swift));
  }

  update(dt) {
    const B = this.B, src = B.src;
    this.slip = this.slipP = 0;
    if (src === 'gait') this._gaitMind(dt);
    if (src === 'fold') B.D.fold.feet(dt);
    for (const f of this.list) {
      f.since += dt;
      f.hinge = false;
      if (src === 'fold') void 0; // (its legs are the fold's: drawnFold.js)
      else if (src === 'gait' && !this.free) this._gaitFoot(f, dt);
      else if (src === 'clip') this._clipFoot(f, dt);
      else if (src === 'keys') this._keyFoot(f, dt);
      else this._own(f, dt);
      if (dt > 1e-5) f.v.subVectors(f.b, f.was).multiplyScalar(1 / dt);
      f.was.copy(f.b);
      if (f.hinge) f.wax.normalize();
      else {
        // (the knee between the way the foot points and the way the hips do)
        const a = B.yaw + B.py.x, m = a + clamp(wrap(f.yaw - a), -1, 1) / 2;
        f.wax.set(Math.cos(m), 0, -Math.sin(m));
      }
      f.ax.lerp(f.wax, 1 - Math.exp(-dt * (!f.hinge ? 9 : src === 'clip' ? 60 : 20))).normalize();
    }
    if (src !== 'fold' && (src !== 'gait' || this.free)) this._mind();
  }

  // ---------------------------------------------------------------- the walk and the run
  /** Where in its stride a foot is at u: `at.down`, how far through (`at.p`, 0..1 the way the clips run) and which one (`at.i`). */
  clock(s, u0 = this.B.u) {
    const A = GAIT.down.walk[s], E = GAIT.down.run[s], k = this.B.k, at = this.at;
    for (let i = 0; i < 2; i++) {
      const j = 1 - i, a = mix(A[i][0], E[i][0], k), b = mix(A[i][1], E[i][1], k), n = mix(A[j][0], E[j][0], k) + i;
      let u = u0;
      while (u < a) u += 1;
      while (u >= a + 1) u -= 1;
      if (u >= n) continue;
      at.i = i;
      at.down = u <= b;
      at.p = at.down ? (u - a) / (b - a) : (u - b) / (n - b);
      at.len = at.down ? b - a : n - b; // (its share of the loop)
      return at;
    }
    at.down = true;
    at.p = 1;
    return at;
  }

  /** He sets off (or takes up his stride again): the clock where the foot that goes first is, early in its swing; or with the
   *  foot that is on its way already, as far as it has come (one that is nearly down comes down). */
  setOff() {
    const up = (f) => f.mode !== 'down' && !(f.mode === 'step' && f.T - f.t < STAND.catch);
    const B = this.B, [L, R] = this.list, S = Math.sin(B.yaw), C = Math.cos(B.yaw), on = up(L) ? L : up(R) ? R : null, run = B._runs(B.goal);
    this.free = false;
    this.dir = B.dir;
    if (B.src === 'gait' && !B.cut) B.cut = true; // (the arms go over to the new place in the stride)
    // (> 0: the right foot is behind. The one behind goes first; side by side, the one that is in time with the old body's steps)
    const back = ((L.b.x - R.b.x) * S + (L.b.z - R.b.z) * C) * B.dir, p0 = on ? clamp(on.mode === 'step' ? on.t / on.T : 0.5, 0.12, 0.8) : 0.12;
    let far = 9;
    for (const f of this.list) {
      if (on ? f !== on : Math.abs(back) > 0.4 && (back > 0) !== (f === R)) continue;
      // (it may be some way into its swing already: a first step is a short one)
      for (let p = p0; p <= (on ? p0 : GAIT.first); p += 0.05) {
        const u = this._swing(f.s, B.dir < 0 ? 1 - p : p), d = Math.abs(B.beat(run, u + GAIT.gains * run)) + (p - p0) * 0.12;
        if (d < far) (far = d), (B.u = u);
      }
    }
  }

  /** The clock at `p` of a foot's swing (the first of its two in a loop). */
  _swing(s, p) {
    const A = GAIT.down.walk[s], E = GAIT.down.run[s], k = this.B.k, b = mix(A[0][1], E[0][1], k), n = mix(A[1][0], E[1][0], k), u = b + (n - b) * p;
    return ((u % 1) + 1) % 1;
  }

  /** Whether the clips' steps can carry him, or he needs steps of his own: turning hard, or coming to a stop. */
  _gaitMind(dt) {
    const B = this.B, hard = Math.abs(B.vyaw) > 1.9, stop = B.goal < 1 && Math.abs(B.pace) > 0;
    this.freeT += dt;
    if (!this.free) {
      let off = stop || B.dir !== this.dir || (hard && Math.abs(B.pace) < 4); // (or he turns back in his stride)
      for (const f of this.list) if (f.mode === 'down' && Math.abs(wrap(f.yaw - STAND.toe * f.sx - B.yaw)) > 0.62) off = true;
      if (off || B.lost) (this.free = true), (this.freeT = 0);
    } else if (!stop && !hard && this.freeT > 0.16) {
      // (his feet look where he goes, and will while he is still coming round)
      const on = dt > 1e-5 ? (B.came / dt) * 0.12 : 0;
      for (const f of this.list) {
        const a = wrap(f.yaw - STAND.toe * f.sx - B.yaw);
        if (Math.max(Math.abs(a), Math.abs(a - on)) > 0.6) return;
      }
      this.setOff();
    }
  }

  _gaitFoot(f, dt) {
    const B = this.B, at = this.clock(f.s), G = this._gaits(), k = B.k, a = this._a, b = this._b, i = at.i;
    const W = G.walk[f.s], R = G.run[f.s];
    if (at.down) {
      if (f.mode === 'fly') this._land(f);
      row(W.stand[i].T, STANCE, 4, at.p, a);
      row(R.stand[i].T, STANCE, 4, at.p, b);
      B.outWay(_v.set(mix(a[1], b[1], k), mix(a[2], b[2], k), mix(a[3], b[3], k)), f.wax);
      f.hinge = true;
      if (f.mode === 'step') this._step(f, dt);
      else this._stay(f, dt, mix(a[0], b[0], k));
      if (f.mode === 'down' && at.p > this.slipP) {
        const A = W.stand[i], E = R.stand[i];
        this.slipP = at.p;
        this.slip = B.in(f.b, _v).z - mix(A.z - (A.D * (A.b - A.a) * at.p) / B.quick, E.z - (E.D * (E.b - E.a) * at.p) / B.quick, k);
      }
      return;
    }
    const p = B.dir < 0 ? 1 - at.p : at.p, left = (1 - p) * at.len;
    if (f.mode !== 'fly') this._leave(f, p);
    row(W.swing[i].T, SWING, COLS, at.p, a);
    row(R.swing[i].T, SWING, COLS, at.p, b);
    for (let c = 0; c < COLS; c++) a[c] = mix(a[c], b[c], k);
    // where it lands: under where he will be
    const j = B.dir < 0 ? i : 1 - i, A = W.stand[j], E = R.stand[j], x = mix(A.x, E.x, k);
    const z = B.dir < 0 ? mix(A.z - A.D * (A.b - A.a), E.z - E.D * (E.b - E.a), k) : mix(A.z, E.z, k);
    const way = left * B.stride, T = Math.min(0.5, way / Math.max(1.5, Math.abs(B.pace)));
    const yaw = B.yaw + clamp(B.vyaw * T, -0.7, 0.7), S = Math.sin(yaw), C = Math.cos(yaw), m = (B.yaw + yaw) / 2;
    _v.set(B.x + Math.sin(m) * way * B.dir + C * x + S * z, 0, B.z + Math.cos(m) * way * B.dir - S * x + C * z);
    const hold = f.t === 0 ? 1 : 1 - smooth((p - 0.68) / 0.26); // (it does not wander as it comes down)
    f.left = way / Math.max(1.5, Math.abs(B.pace));
    f.past = p > 0.5;
    f.t += dt;
    f.to.lerp(_v, hold);
    f.toYaw = f.t <= dt ? yaw + mix(A.yaw, E.yaw, k) : f.toYaw + wrap(yaw + mix(A.yaw, E.yaw, k) - f.toYaw) * hold;
    // the way there
    const s = B.dir < 0 ? 1 - a[0] : a[0], s0 = f.p0s, w = smooth(f.t / 0.1), e = (s0 < 0.98 ? clamp((s - s0) / (1 - s0), -0.2, 1.1) : 1) * w, t = clamp((p - f.p0) / (1 - f.p0), 0, 1);
    const off = 1 - smooth(f.t / 0.13), lat = a[1] * Math.min(1, t * 3), go = f.t * (1 - w); // (it comes up at once, however slowly he sets off)
    f.b.x = f.a.x + (f.to.x - f.a.x) * e + Math.cos(f.toYaw) * lat + f.av.x * go;
    f.b.z = f.a.z + (f.to.z - f.a.z) * e - Math.sin(f.toYaw) * lat + f.av.z * go;
    if (f.y0 === null) f.y0 = f.a.y - a[2];
    f.b.y = Math.max(0, a[2] + f.y0 * off + f.av.y * go);
    this._round(f, smooth(f.t / 0.12));
    const ph = a[3] > 0 ? a[3] * f.tip : a[3];
    f.phi = ph + (f.aphi - (f.phi0 ??= ph)) * off;
    f.yaw = f.ayaw + wrap(f.toYaw - f.ayaw) * smooth(t * 1.05);
    f.rr.set(a[4], a[5], a[6]).multiplyScalar(Math.min(1, t * 4) * (1 - smooth((t - 0.45) / 0.4))).addScaledVector(f.arr, off); // (it comes down level)
    f.peel = f.t < (f.aphi > 0.8 ? 0.15 : 0.05); // (up off a knee its toes are bent all the way back: they stay on the road longer)
    if (!f.peel) f.toe.slerp(_q.set(a[7], a[8], a[9], a[10]).normalize(), 0.4);
    f.pose();
    const low = f.low(), min = GAIT.clear * smooth(f.t / 0.06) * smooth((1 - t) / 0.18);
    if (low < min) (f.b.y += min - low), (f.k.y += min - low);
    B.outWay(_v.set(a[11], a[12], a[13]), f.wax);
    f.hinge = true;
  }

  /** It leaves the road (or a step of his own, at the speed it has) for the clip's way. */
  _leave(f, p) {
    const at = this.at, G = this._gaits(), B = this.B;
    f.tip = 1;
    if (B.dir > 0) {
      // (out of a stand it leaves from under him, not from a stride behind: its heel comes up that much less; and less again if
      // it is turned out of his way, as after a kick)
      const A = G.walk[f.s].stand[at.i], E = G.run[f.s].stand[at.i], end = mix(A.z - A.D * (A.b - A.a), E.z - E.D * (E.b - E.a), B.k);
      f.tip = mix(0.5, 1, clamp((0.2 - B.in(f.b, _v).z) / (0.2 - end), 0, 1)) * mix(0.4, 1, Math.max(0, Math.cos(f.yaw - STAND.toe * f.sx - B.yaw)));
    }
    if (f.mode === 'down') f.av.set(0, 0, 0);
    else f.av.copy(f.v).clampLength(0, 40);
    this._off(f);
    f.mode = 'fly';
    f.ride = false;
    f.brake = 0;
    f.t = 0;
    f.p0 = Math.min(0.9, p);
    row(G.walk[f.s].swing[at.i].T, SWING, COLS, at.p, this._a);
    row(G.run[f.s].swing[at.i].T, SWING, COLS, at.p, this._b);
    const s = mix(this._a[0], this._b[0], B.k);
    f.p0s = B.dir < 0 ? 1 - s : s;
    f.y0 = null;
    f.phi0 = null;
    this._from(f);
  }

  /** It leaves the road with its heel as it was drawn. */
  _off(f) {
    if (f.mode === 'down' && f.shown !== null) (f.phi = f.shown), f.pose();
  }

  _from(f) {
    f.a.copy(f.b);
    f.ayaw = f.yaw;
    f.aphi = f.phi;
    f.arr.copy(f.rr);
  }

  /** It comes down where it is. */
  _land(f) {
    f.mode = 'down';
    f.since = 0;
    f.turn = null;
    f.first = f.along = false;
    f.cap = Math.min(f.cap, Math.max(0, f.phi)); // (its heel does not pop up in the frame it lands)
  }

  /** It stays on its spot, rolled by `phi` as the motion or the leg's reach wants. */
  _stay(f, dt, phi, k = 40) {
    f.b.y *= Math.exp(-dt / 0.02);
    f.rr.multiplyScalar(Math.exp(-dt / 0.045));
    f.phi += (phi - f.phi) * (1 - Math.exp(-dt * k));
    f.pose();
  }

  // ---------------------------------------------------------------- an attack's clip
  _clipFoot(f, dt) {
    const B = this.B, d = B.def, K = CLIP_FEET[B.name], tb = this.table(d.clip), x = B.frame, w = this._w, w2 = this._w2, home = x >= K.until;
    const list = f.s ? K.R : K.L;
    let on = null, last = null;
    if (!home) for (const g of list) {
      if (x >= g.up && x < g.down) on = g;
      if (x >= g.down) last = g;
    }
    if (!on) {
      if (f.mode === 'fly') f.ride ? this._land(f) : this._catch(f); // (caught in his stride: it still has to come down)
      if (f.mode === 'step') return this._step(f, dt);
      const y = this.frame(tb, x, f.s, w);
      if (last?.turn && x > last.turn) {
        f.turn ??= this.frame(tb, last.turn, f.s, w2);
        this._pivot(f, y - f.turn);
        f.turn = y;
      }
      if (!home) f.wax.copy(w.ax).applyAxisAngle(Y, B.spin + B.yaw), (f.hinge = true);
      return this._stay(f, dt, home ? 0 : (last?.heel ?? 0));
    }
    // (it is over its spot a little before it is down, a frame at the least: the last of the way is straight down)
    const s = (x - on.up) / (on.down - on.up), p = Math.min(1, s / (1 - clamp(0.9 / (on.down - on.up), 0.1, 0.22))), late = on.late ?? on.down; // (a foot that lands before the clip's runs ahead of it)
    const at = on.up + p * (late - on.up), n = 0.25 * (1 - smooth((p - 0.15) / 0.2));
    this.frame(tb, at, f.s, w);
    // (the clips are 24 frames a second and a foot whips off the road between two of them: rounded off as it leaves)
    if (n > 0) for (const d of [-0.8, 0.8]) this.frame(tb, at + d, f.s, w2), w.k.lerp(w2.k, n), w.q.slerp(w2.q, n);
    // what is between the clip's own landing and the place it is to land on is taken up on the way
    this.frame(tb, late, f.s, w2);
    const y = this._spot(f, on, tb, _v), up = on.heel ?? 0, r = roll(up);
    _v.set(_v.x + Math.sin(y) * r.z, r.y, _v.z + Math.cos(y) * r.z).sub(_v2.copy(w2.k).applyAxisAngle(Y, B.spin));
    const e = smooth(p);
    w.k.applyAxisAngle(Y, B.spin).addScaledVector(_v, e);
    _q.setFromAxisAngle(Y, y).multiply(_q2.setFromAxisAngle(X, up)).multiply(_q2.setFromAxisAngle(Y, -f.out));
    logQ(_q.multiply(_q2.setFromAxisAngle(Y, B.spin).multiply(w2.q).invert()), _v2);
    w.q.premultiply(_q.setFromAxisAngle(Y, B.spin)).premultiply(expQ(_v2, _q, e));
    // ... into the world
    B.out(w.k, w.k);
    w.q.premultiply(_q.setFromAxisAngle(Y, B.yaw));
    f.wax.copy(w.ax).applyAxisAngle(Y, B.spin + B.yaw);
    f.hinge = true;
    f.left = (on.down - x) * this._perFrame(B.act);
    this._ride(f, w, p, s, up);
  }

  /** The foot on its way as `w` has it: what is between that and where it left the road is taken off in the air (`s`: how much
   *  of the way's time is gone). */
  _ride(f, w, p, s = p, up = 0) {
    if (f.mode !== 'fly' || !f.ride) {
      this._off(f);
      f.mode = 'fly';
      f.ride = true;
      f.brake = 0; // (he braked on it once: that is over. Held for it, the foot far ahead went home last, and his leg could not reach)
      f.p0 = Math.min(0.9, p);
      f.ok.subVectors(f.k, w.k);
      logQ(_q.copy(f.q).multiply(_q2.copy(w.q).invert()), f.oq);
    }
    const u = (p - f.p0) / Math.max(0.05, 1 - f.p0), a = 1 - smooth(u), b = 1 - smooth(u / 0.45);
    f.k.set(w.k.x + f.ok.x * a, w.k.y + f.ok.y * b, w.k.z + f.ok.z * a);
    f.q.copy(w.q).premultiply(expQ(f.oq, _q, b));
    f.peel = u < 0.15 && f.v.lengthSq() < 9; // (a foot that whips off the road takes its toes along)
    if (!f.peel) f.toe.slerp(_q.copy(w.toe).slerp(_q2.setFromAxisAngle(_f.set(Math.cos(f.out), 0, -Math.sin(f.out)), -up), smooth((s - 0.5) / 0.3)), 0.4); // (they are level as it comes down)
    const low = f.low(), min = 0.07 * Math.max(smooth(u / 0.15), smooth(f.v.length() / 8)) * smooth((1 - s) / 0.16);
    if (low < min) f.k.y += min - low;
    f.read();
    f.due = smooth((s - 0.55) / 0.35);
  }

  /** The ankle over the place a swing lands on (his body's frame); returns the heading it lands in. */
  _spot(f, g, tb, out) {
    if (g.to) return out.set(g.to[0], FOOT.ankle, g.to[1]), g.to[2];
    const n = this._w2b ?? (this._w2b = { k: v3(), q: q4(), toe: q4(), ax: v3(), pitch: 0 }), B = this.B;
    let yaw = this.frame(tb, g.at, f.s, n) + B.spin;
    n.k.applyAxisAngle(Y, B.spin);
    // (the clip's heel may be up there: the place under its ankle with the sole flat)
    let z = -roll(clamp(n.pitch + GAIT.flat * RAD, -0.5, 1)).z;
    out.set(n.k.x + Math.sin(yaw) * z, FOOT.ankle, n.k.z + Math.cos(yaw) * z);
    if (g.turn) {
      // (its ball there, but turned as the clip's is when it begins to turn on it)
      z = FOOT.ball;
      out.x += Math.sin(yaw) * z, out.z += Math.cos(yaw) * z;
      yaw = this.frame(tb, g.turn, f.s, n) + B.spin;
      out.x -= Math.sin(yaw) * z, out.z -= Math.cos(yaw) * z;
    }
    if (g.by) out.x += g.by[0], out.z += g.by[1];
    return yaw;
  }

  /** It turns on its ball. */
  _pivot(f, a) {
    const z = FOOT.ball, S = Math.sin(f.yaw) * z, C = Math.cos(f.yaw) * z;
    f.yaw += a;
    f.b.x += S - Math.sin(f.yaw) * z;
    f.b.z += C - Math.cos(f.yaw) * z;
  }

  // ---------------------------------------------------------------- the keyed motions
  _keyFoot(f, dt) {
    const B = this.B, act = B.act, K = this._keys(), list = K && (f.s ? K.R : K.L), t = B.clock;
    let on = null, kneel = 0;
    // (going down he waits for the other foot, if that one is still on its way)
    if (list) for (const g of list) {
      if (t >= (g.alone && this.kneels(this.list[1 - f.s]) ? g.alone : g.up) && t < (K.stay ? g.down + 0.5 : g.down) && f.done !== g) on = g;
      if (g.heel && f.done === g) kneel = g.heel;
      if (g.rig && t >= g.down && f.mode === 'fly' && f.ride) this._land(f), (f.done = g); // (his weight is on it)
    }
    if (on && f.plan !== on && K.stay) {
      if (f.mode === 'down' && this.list[1 - f.s].mode !== 'down') on = null;
      else if (f.mode === 'down') {
        const S = Math.sin(B.h.yaw), C = Math.cos(B.h.yaw);
        if (Math.hypot(B.h.x + B.offX + C * on.to[0] + S * on.to[1] - f.b.x, B.h.z + B.offZ - S * on.to[0] + C * on.to[1] - f.b.z) < 0.35) (f.done = on), (on = null); // (it is there)
      }
    }
    if (on?.rig) {
      // the keyed leg's own way, and down on its place
      const w = this._w, p = (t - on.up) / (on.down - on.up), e = smooth((p - 0.86) / 0.14);
      B.rigFoot(f.s, w);
      w.k.lerp(_v.set(on.to[0], FOOT.ankle, on.to[1]), e);
      w.q.slerp(_q.setFromAxisAngle(Y, on.to[2] - f.out), e);
      B.out(w.k, w.k);
      w.q.premultiply(_q.setFromAxisAngle(Y, B.yaw));
      B.outWay(w.ax, f.wax);
      f.hinge = true;
      f.left = (on.down - t) / Math.max(0.1, act.rate);
      this._ride(f, w, p);
      return;
    }
    if (f.first && f.mode === 'step') on = null; // (it holds him first)
    if (on && f.plan !== on) {
      this._lift(f, Math.max((on.down - t) / Math.max(0.1, act.rate), K.stay ? STAND.quick : 0));
      this._bound(f, on);
    }
    this._own(f, dt, kneel);
  }

  // ---------------------------------------------------------------- steps of his own
  _own(f, dt, phi = 0) {
    if (f.mode === 'fly') this._catch(f);
    if (f.mode === 'step') this._step(f, dt);
    else this._stay(f, dt, phi || this._swivel(f, dt), phi ? 14 : f.phi > 0.3 ? 9 : 40);
  }

  /** Where he turns faster than he steps, the foot he stands on comes round on its ball; returns how far its heel is up. */
  _swivel(f, dt) {
    const B = this.B, off = wrap(B.yaw + B.py.x + STAND.toe * f.sx - f.yaw), over = Math.abs(off) - STAND.twist;
    if (over <= 0) return 0;
    this._pivot(f, Math.sign(off) * over * (1 - Math.exp(-dt * 25)));
    return 0.22 * smooth(over / 0.15);
  }

  /** Caught on its way through the air: it comes down soon, at the near side of its place; one that is on its way down in his
   *  stride, as soon as it would have. */
  _catch(f) {
    const gait = f.mode === 'fly' && !f.ride, down = gait && f.past;
    if (down && f.left < STAND.touch && f.b.y < STAND.clear) return this._land(f), (f.brake = 1); // (it is as good as down)
    this._lift(f, Math.max(down ? Math.min(f.left, STAND.quick) : STAND.quick, f.b.y / STAND.swift));
    f.near = true;
    if (down) f.hop = STAND.hop;
    // (it is on its way ahead of him: he brakes on it. It is not pulled back under him through the air)
    if (gait && !f.along) f.brake = Math.max(1e-3, Math.hypot(f.av.x, f.av.z) * f.T * STAND.glide);
  }

  _lift(f, T) {
    const B = this.B, stood = f.mode === 'down';
    this._off(f);
    f.mode = 'step';
    f.since = 0;
    f.t = 0;
    f.T = clamp(T, 0.1, 0.7);
    this._from(f);
    f.av.copy(f.v);
    f.hop = stood ? 1 : clamp(0.5 + f.v.y / 4, STAND.hop, 1); // (coming down already, it does not go up again)
    if (stood) f.av.set(0, 0, 0);
    else if (f.b.y < 0.15) f.av.y = Math.max(0, f.av.y); // (it does not go into the road)
    f.along = !stood && Math.abs(B.oy.x) > 0.5;
    if (f.along) {
      // (round his hips: they are where it hangs from)
      const w = B.oy.v, H = B.hipWas;
      B.in(f.a, f.ra).x -= H.x, f.ra.z -= H.z;
      B.inWay(f.av, f.rv), (f.rv.x -= w * f.ra.z), (f.rv.z += w * f.ra.x), f.rv.clampLength(0, 32);
      B.inWay(f.arr, f.rr0);
      f.ryaw = f.ayaw - B.yaw;
    } else f.av.clampLength(0, 24);
    f.to.copy(f.b);
    f.toYaw = f.yaw;
    f.toPhi = 0;
    f.near = false;
    f.brake = 0;
  }

  _step(f, dt) {
    f.t += dt;
    const s = clamp(f.t / f.T, 0, 1), r = 1 - s, B = this.B;
    f.left = r * f.T;
    f.due = f.brake ? smooth((s - 0.3) / 0.5) : 0;
    if (s < 0.75 || f.plan) this._target(f, r * f.T, s === 0 || f.t <= dt ? 1 : 1 - smooth((s - 0.6) / 0.15));
    if (f.along) {
      _v.set(f.ra.x + B.hipWas.x, f.ra.y, f.ra.z + B.hipWas.z);
      B.out(_v, f.a), B.outWay(f.rv, f.av), B.outWay(f.rr0, f.arr), (f.ayaw = B.yaw + f.ryaw);
    }
    // (the last of the way is straight down)
    const T = f.T - STAND.over, u = clamp(f.t / T, 0, 1), v = 1 - u, far = Math.hypot(f.to.x - f.a.x, f.to.z - f.a.z), h0 = (1 + 2 * u) * v * v, h1 = u * v * v * T, e = 1 - h0;
    f.b.x = f.a.x * h0 + f.av.x * h1 + f.to.x * e;
    f.b.z = f.a.z * h0 + f.av.z * h1 + f.to.z * e;
    f.b.y = Math.max(0, f.a.y * h0 + f.av.y * h1) + f.hop * (STAND.lift + STAND.liftFar * Math.min(2.4, far)) * Math.min(1, f.T / STAND.quick) * Math.pow(4 * s * r, 1.7) * (1.1 - 0.2 * s);
    // (heel first off the road, heel first onto it; one whose heel is high as it leaves has done that, and comes level by the
    // middle; one whose toes are up as it is caught comes down so)
    const p = f.aphi, n = clamp(far / 0.8, 0.35, 1.3), up = n * f.hop * 0.42 * bump(s, 0, 0.36, 0.68) * (1 - clamp(p / 0.6, 0, 1));
    f.phi = p * (1 - smooth(p > 0 ? s / 0.64 : (s - 0.45) / 0.55)) + f.toPhi * smooth((s - 0.4) / 0.6) + up - (f.toPhi ? 0 : 0.2 * n * clamp(1 + p / 0.2, 0, 1)) * bump(s, 0.55, 0.82, 1);
    f.yaw = f.ayaw + wrap(f.toYaw - f.ayaw) * smooth(s * 1.08);
    f.rr.copy(f.arr).multiplyScalar(h0);
    this._round(f, smooth(s / 0.3));
    f.pose();
    // (nothing of it touches the road before it is over its place)
    const low = f.low(), min = STAND.clear * smooth(f.t / 0.06) * smooth(v / 0.14);
    if (low < min) (f.b.y += min - low), (f.k.y += min - low);
    if (s >= 1) {
      this._land(f);
      f.done = f.plan;
      f.plan = null;
      f.b.y = 0;
      this.B.step(far);
    }
  }

  /** Two legs do not go through each other: he may have turned past the foot he stands on, and the other one, on its way
   *  straight to its place, would. It goes round, on its own side. */
  _round(f, on) {
    const B = this.B, o = this.list[1 - f.s], m = B.in(f.b, _v), n = B.in(o.b, _v2), [a, b] = STAND.past;
    const w = on * (1 - smooth((Math.abs(m.z - n.z) - a) / (b - a))), x = STAND.gap - (m.x - n.x) * f.sx;
    if (w <= 0 || x <= 0 || o.mode === 'fold') return;
    const d = (w * f.sx * x * x) / (x + 0.1);
    f.b.x += Math.cos(B.yaw) * d;
    f.b.z -= Math.sin(B.yaw) * d;
  }

  /** Where a step is going, `left` s before it lands (`k`: how freely it still changes its mind). */
  _target(f, left, k = 1) {
    const B = this.B, g = f.plan, o = this.list[1 - f.s], short = f.first && f.T <= STAND.catch;
    if (g) {
      // (over his root as a lunge leaves it)
      const h = B.h, S = Math.sin(h.yaw), C = Math.cos(h.yaw), x = h.x + B.offX + S * B.go, z = h.z + B.offZ + C * B.go;
      f.to.set(x + C * g.to[0] + S * g.to[1], 0, z - S * g.to[0] + C * g.to[1]);
      f.toYaw = h.yaw + g.to[2];
      f.toPhi = g.heel ?? 0;
      return;
    }
    const a = B.foresee(left, this.away), yaw = B.yawIn(left), o2 = B.off, l = Math.hypot(o2.x, o2.z), home = l > 1e-3 && this._over() ? Math.min(1, STAND.settle / l) : 0;
    // (an attack that is over leaves him off his root, and he is on his way back over it: he steps to where he will stand then,
    // not to where he is as it comes down, as far as its leg reaches from there)
    this._home(f, _v, a.x - o2.x * home, a.z - o2.z * home, yaw);
    if (f.near) {
      const S = Math.sin(yaw), C = Math.cos(yaw), n = clamp((f.a.x - _v.x) * S + (f.a.z - _v.z) * C, -STAND.near, STAND.near * 1.5);
      (_v.x += S * n), (_v.z += C * n);
    }
    if (short) _v.sub(f.a).clampLength(0, 5 * f.T).add(f.a).setY(0); // (it has to hold him at once: it comes down about where it is)
    else if (f.brake && f.mode === 'step') {
      // (on along its way by `brake` from where it was caught, or as far ahead of him as its leg reaches)
      const v = Math.max(0.5, Math.hypot(f.av.x, f.av.z)), x = f.av.x / v, z = f.av.z / v;
      const on = Math.min(f.brake, STAND.stride - (f.a.x - a.x) * x - (f.a.z - a.z) * z) - (_v.x - f.a.x) * x - (_v.z - f.a.z) * z;
      if (on > 0) (_v.x += x * on), (_v.z += z * on);
    }
    f.to.lerp(_v, k);
    // (turning, it is set down some way into the turn: he goes round over it; it opens wide, but its toes do not go in over the other's)
    const off = clamp(wrap(yaw + clamp(B.vyaw * STAND.ahead, -0.5, 0.5) + STAND.toe * f.sx - o.yaw) * f.sx, -STAND.inward, STAND.reach);
    f.toYaw += wrap(o.yaw + off * f.sx - f.toYaw) * k;
  }

  /** A foot too far out of its place takes a step, one at a time and not in the way of an attack's own. */
  _mind() {
    const B = this.B, [L, R] = this.list, act = B.act, run = this.free ? smooth((Math.abs(B.pace) - 5) / 5) : 0;
    if (this._aloft(L, run) || this._aloft(R, run)) return;
    const K = B.src === 'clip' ? CLIP_FEET[B.name] : this._keys();
    if (K) {
      const t = B.src === 'clip' ? B.frame : B.clock, per = B.src === 'clip' ? this._perFrame(act) : 1 / Math.max(0.1, act.rate), lead = (STAND.quick + 0.04) / per;
      if (t > K.first - lead && t < (K.until ?? K.hold ?? K.last)) return;
      if (K.stay && t >= K.last) return;
    }
    const fast = this.free, up = B.src === 'keys' && (B.h.act ? !act : B.idle < 0.07); // (getting up: only the foot he knelt on; the one ahead waits for what comes next)
    if (Math.min(L.since, R.since) < (fast ? 0.01 : 0.035)) return;
    if (B.knelt >= 0 && B.risen < DRAWN.push) return; // (his weight goes over the other one first)
    let best = null, most = 1;
    for (const f of this.list) {
      if (f.mode !== 'down' || (up && f.phi < 0.3)) continue;
      f.plan = null;
      const y = f.toYaw;
      f.toYaw = f.yaw;
      this._target(f, fast ? STAND.quick : STAND.secs);
      const far = Math.hypot(f.to.x - f.b.x, f.to.z - f.b.z) / STAND.far, turn = Math.abs(wrap(f.toYaw - f.yaw)) / STAND.turn;
      f.toYaw = y;
      // (turning, the foot on the side he turns to opens first; then the one that has stood longer)
      // (and one he has braked on stands until the other has come up)
      const m = Math.hypot(far, turn) * (Math.sign(B.vyaw) === f.sx && Math.abs(B.vyaw) > 0.5 ? 1.15 : 1) * (f.since > 0.3 ? 1 : 0.85) * (f.brake && f.since < 0.5 && this.list[1 - f.s].since > f.since ? 0.2 : 1);
      if (m > most) (most = m), (best = f);
    }
    if (!best) return;
    this._lift(best, fast ? mix(STAND.quick, STAND.run, run) : mix(STAND.secs, STAND.quick, clamp((most - 1.2) / 1.5, 0, 1)));
    this._target(best, best.T);
    best.T = Math.max(best.T, Math.min(STAND.secs, Math.hypot(best.to.x - best.b.x, best.to.z - best.b.z) / STAND.fast)); // (a long one takes longer)
  }

  /** He is done with his attack, or in none. */
  _over() {
    const B = this.B;
    return B.src === 'clip' ? B.frame >= CLIP_FEET[B.name].until : B.src === 'keys' && !B.act;
  }

  /** On its way (`run`: running, the one behind pushes off before the one ahead is down). */
  _aloft(f, run) {
    return f.mode !== 'down' && !(run > 0.3 && f.mode === 'step' && f.t > 0.72 * f.T);
  }

  /** The leg cannot reach this spot any more: the foot lets go of it. */
  release(f) {
    const B = this.B;
    if (B.src === 'fold' && B.D.fold.state === 'back') return;
    if (B.src === 'gait') {
      if (!this.free) (this.free = true), (this.freeT = 0);
    }
    if (f.mode === 'down') this._lift(f, STAND.quick);
  }

  /** Seconds a frame of the clip takes now. */
  _perFrame(act) {
    const d = act.def, a = warpTime(d.warp, act.t), b = warpTime(d.warp, act.t + 0.05);
    return 0.05 / Math.max(0.1, act.rate) / Math.max(0.05, (b - a) * 24);
  }

  /** Where the hips of the attack he is in will be `left` s from now (his body's frame), into out. */
  hipsIn(left, out) {
    const B = this.B, d = B.def, act = B.act;
    out.set(0, 0, 0);
    if (B.src !== 'clip' || !act) return out;
    // (it is over by then: what is left of its last pose by the time the leg comes down)
    const C = tripoClip(d.clip), t = Math.min(d.dur, act.t + left * act.rate), gone = Math.max(0, left - (d.dur - act.t) / Math.max(0.1, act.rate)) * B.w;
    const x = clamp(warpTime(d.warp, t) * 24, 0, C.n - 1), i = Math.floor(x), j = Math.min(C.n - 1, i + 1), H = C.hip;
    return out.set(mix(H[i * 3], H[j * 3], x - i), 0, mix(H[i * 3 + 2], H[j * 3 + 2], x - i)).multiplyScalar(B.S * (1 + gone) * Math.exp(-gone)).applyAxisAngle(Y, d.yaw ? sampleKeys(d.yaw, t) : 0);
  }
}

/** A sole within a few degrees of flat is flat. */
function soft(phi) {
  return phi * smooth((Math.abs(phi) / RAD - 1) / GAIT.slack);
}
