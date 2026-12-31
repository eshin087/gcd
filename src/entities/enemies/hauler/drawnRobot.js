import * as THREE from 'three';
import { tripoClip, warpTime, AXE_UP } from './tripo.js';
import { loopOf, sample } from './drawnLoop.js';
import { sampleKeys } from './fold.js';
import { ACTS } from './moves.js';
import { Feet, roll } from './drawnFeet.js';
import { STAND, GAIT, CLIP_FEET, ACT_HIPS, ACT_ARMS, DRAWN, LUNGE } from './drawnTuning.js';
import { FOLD } from './drawnFoldKeys.js';
import { X, Y, Z, v3, q4, wrap, clamp, mix, fin, smooth, logQ, expQ, spring, toward, easeV } from './drawnMath.js';

// The Hauler's drawn robot (drawn.js): the Tripo robot's pose for the eye. The motions are the old ones (the block rig's keys
// retargeted, the walk and the run, the attack clips: tripo.js); what is new is what they stand on:
//   ROOT   his body follows his root as something of weight: it does not start, stop or turn dead in a frame, and it goes into
//          a lunge with the foot instead of being pulled after it
//   FEET   a foot that is down stays on its spot of the road; it goes to the next one through the air (drawnFeet.js)
//   LEGS   a heel comes up, then the hips come down for a leg to reach; each leg is solved from the hip to its ankle (two
//          bones, the knee a hinge that keeps its side)
//   TRUNK  the hips turn as far as the feet let them, the chest makes up the rest, the head looks at the hero
//
// Everything is worked out in the BODY FRAME: metres from the point the drawn root stands on, turned with its heading (x to
// his left, y up, z ahead); the feet are kept in the world.

const _a = v3(), _b = v3(), _v = v3(), _v2 = v3(), _v3 = v3(), _u = v3(), _f = v3(), _n = v3(), _g = v3(), _h = v3(), _d = v3(), _e = v3(), _w = v3(), _q = q4(), _q2 = q4(), _q3 = q4(), _m = new THREE.Matrix4();
const SPINE = { Spine: 0.3, Spine1: 0.35, Spine2: 0.35 };

export class DrawnRobot {
  constructor(D) {
    const h = (this.h = D.h), T = (this.T = h.tripo), I = T.index;
    this.D = D;
    this.S = T.K * h.scale; // metres per metre of the model file
    const N = (this.N = T.NB);
    this.par = T.parentI;
    this.I = I;
    this.rest = T.restPos.map((p) => p.clone().multiplyScalar(this.S)); // each joint from its parent (m)
    const Q = () => Array.from({ length: N }, q4), V = () => Array.from({ length: N }, v3);
    this.q = Q(); // the pose: each joint's own turn
    this.was = Q(); // ... last frame, and the one before
    this.was2 = Q();
    this.tmp = Q();
    this.W = Q(); // each joint's turn in the body frame, and its place (m)
    this.P = V();
    this.dq = V(); // what is left of the last motion on each joint (a turn), and its speed
    this.dv = V();
    this.q0 = Q(); // the new motion as it began, and whether how fast it began is still to be taken off
    this.hip0 = v3();
    this.fresh = false;
    this.hip = v3(); // the hips' place over the root
    this.ex = v3(); // ... what a keyed attack adds to it (ACT_HIPS), and whose that is
    this.exOf = '';
    this.hipWas = v3();
    this.hipWas2 = v3();
    this.dh = v3();
    this.dhv = v3();
    this.legs = ['Left', 'Right'].map((s) => ({ hip: I[s + 'UpLeg'], knee: I[s + 'Leg'], foot: I[s + 'Foot'], toe: I[s + 'ToeBase'] }));
    this.arms = ['Left', 'Right'].map((s) => ({ arm: I[s + 'Arm'], fore: I[s + 'ForeArm'], hand: I[s + 'Hand'], l1: this.rest[I[s + 'ForeArm']].length(), l2: this.rest[I[s + 'Hand']].length() }));
    this.isLeg = T.names.map((n) => /UpLeg|Leg|Foot|Toe/.test(n));
    this.L1 = this.rest[this.legs[0].knee].length();
    this.L2 = this.rest[this.legs[0].foot].length();
    // each leg bone's own frame at rest: the knee's hinge across it, the bone down it
    this.bind = this.legs.map((g) => [g.knee, g.foot].map((i) => this._frame(X, _u.copy(this.rest[i]).normalize(), q4()).invert()));
    this.names = new Map(Object.keys(ACTS).map((n) => [ACTS[n], n]));
    this.loops = { walk: loopOf(T.walkC), run: loopOf(T.runC, GAIT.short) };
    this.feet = new Feet(this);
    this.x = this.z = this.yaw = 0; // the drawn root
    this.came = 0; // rad: how far his heading came round in this frame
    this.ox = spring(); // ... how far it is off the root the fight has
    this.oz = spring();
    this.oy = spring();
    this.px = this.pz = this.pyaw = 0;
    this.vx = this.vz = this.vyaw = 0; // that root's speed
    this.rvx = this.rvz = 0; // the drawn one's
    this.go = 0; // what is left of a lunge's step
    this.goAll = -1;
    this.goX = this.goZ = this.leadX = this.leadZ = 0;
    this.cutX = this.cutZ = this.cutT = this.cutA = this.cutC = this.cutYaw = 0; // a corner he takes (`_corner`)
    this.hx = this.h.x;
    this.hz = this.h.z;
    this.acc = 0;
    this.u = 0; // the stride's clock (the walk's loop), the run's share, how far a loop goes
    this.k = 0;
    this.stride = 10;
    this.quick = 1; // (how much quicker than the clips' his steps are, and shorter)
    this.dir = 1;
    this.pace = this.goal = this.walk = 0;
    this.src = ''; // 'keys', 'gait' or 'clip'
    this.own = ''; // the act that has the hips to itself (ACT_HIPS `own`)
    this.faced = NaN; // the way his chest has his face look (the world's), a frame ago
    this.knelt = -1; // getting up off one knee: which foot he knelt on, and for how long (s)
    this.risen = 0;
    this.w = DRAWN.blend;
    this.def = null;
    this.name = '';
    this.idle = 1; // s since his last act was over
    this.heavy = 0; // his root is at a run in one frame (out of a break): he gathers speed after it
    this.late = 0; // s: his act holds back this long, for a leg that is still high up (drawnFeet.js `turnover`)
    this.lid = 0; // m from his standing height: his hips come no higher in this act
    this.frame = 0; // the clip's frame, its own turn of the body
    this.spin = 0;
    this.cut = false;
    this.lost = false;
    this.py = spring(); // the hips' turn, the chest's, the head's and its nod
    this.cy = spring();
    this.hy = spring();
    this.hp = spring();
    this.sway = spring();
    this.side = 1;
    this.swayT = 2;
    this.sink = spring();
    this.lean = spring();
    this.down = 0; // how far the body has come down for its feet, and gone back to them
    this.hold = v3();
    this.off = v3(); // (`foresee`)
    this.stay = this.stayX = this.stayZ = 0; // he does not go along with his root (`_root`)
    this.offX = this.offZ = 0; // how far from it he goes down, killed in a kick (`_settle`)
    this.t = 0;
    this.live = false;
  }

  /** The turn that lays the axis `a` across a bone and `d` down it. */
  _frame(a, d, out) {
    _n.copy(a).addScaledVector(d, -a.dot(d)).normalize();
    _f.crossVectors(d, _n); // (ahead: the way the knee goes)
    return out.setFromRotationMatrix(_m.makeBasis(_n, _v3.copy(d).negate(), _f));
  }

  // ---------------------------------------------------------------- the frame
  /** He is drawn from now on: standing where his root is. */
  start() {
    const h = this.h;
    this.x = this.px = h.x;
    this.z = this.pz = h.z;
    this.yaw = this.pyaw = h.yaw;
    for (const o of [this.ox, this.oz, this.oy]) o.x = o.v = 0;
    this.vx = this.vz = this.vyaw = this.rvx = this.rvz = 0;
    this.pace = this.goal = this.walk = this.stay = this.offX = this.offZ = 0;
    this.rest0();
    this.src = '';
    this.feet.start();
    this.live = true;
  }

  /** Nothing is left of the motion he was in. */
  rest0() {
    for (const o of [this.py, this.cy, this.hy, this.hp, this.sway, this.sink, this.lean]) o.x = o.v = 0;
    this.acc = this.down = this.go = this.leadX = this.leadZ = 0;
    this.goAll = -1;
    this.hold.set(0, 0, 0);
    for (const d of this.dq) d.set(0, 0, 0);
    for (const d of this.dv) d.set(0, 0, 0);
    this.dh.set(0, 0, 0);
    this.dhv.set(0, 0, 0);
    this.exOf = this.own = '';
    this.w = DRAWN.blend;
    this.ex.set(0, 0, 0);
    this.cut = this.lost = false;
  }

  update(dt) {
    if (!this.live) this.start();
    this.t += dt;
    this._root(dt);
    if (this.D.fold.state === 'form') return; // (he is not there: his root goes on)
    this._motion(dt);
    this.feet.update(dt);
    this._hips(dt);
    this._trunk(dt);
    this._legs(dt);
    this._put();
  }

  // ---------------------------------------------------------------- his root, with weight
  _root(dt) {
    const h = this.h, m = h.game?.dragon?.move, lunge = m && h.act ? LUNGE[m.name] : null, step = lunge && m.def.step, fold = this.D.fold;
    let x = h.x + this.offX, z = h.z + this.offZ;
    // (coming down as the helicopter his root is put back and flies the same way to its spot a second time: he stays over the spot)
    const spot = fold.state === 'back' && !fold.F.road ? m?.spot : null;
    if (spot && (this.stay || Math.hypot(x - this.px, z - this.pz) > 1.2)) (this.stay = DRAWN.over), (this.stayX = spot.x), (this.stayZ = spot.z);
    else if (this.stay) this.stay = Math.hypot(x - this.stayX, z - this.stayZ) < 0.3 ? 0 : Math.max(0, this.stay - dt); // (killed on that way: he comes down over his root)
    if (this.stay) (x = mix(x, this.stayX, smooth(this.stay / DRAWN.over))), (z = mix(z, this.stayZ, smooth(this.stay / DRAWN.over)));
    this.go = 0;
    if (step && h.act.t <= step.to + 0.02) {
      // a lunge: the body goes over the whole of the step, from before the root's own to just before the blow
      const t = h.act.t, S = Math.sin(h.yaw), C = Math.cos(h.yaw), hero = h.game.player?.position;
      if (this.goAll < 0 || t < step.from) {
        // (it stops short of the hero)
        this.goAll = Math.min(step.dist, hero ? Math.max(0, Math.hypot(hero.x - x, hero.z - z) - 2.2) : step.dist);
        this.goX = x;
        this.goZ = z;
      }
      const gone = (x - this.goX) * S + (z - this.goZ) * C, lead = Math.max(0, this.goAll * smooth((t - lunge.from) / (lunge.to - lunge.from)) - gone);
      this.go = Math.max(0, this.goAll - gone);
      x += this.leadX = S * lead;
      z += this.leadZ = C * lead;
    } else {
      this.goAll = -1;
      if (this.leadX || this.leadZ) {
        // (it is over, or was stopped: what he was ahead of the root by is given back like any other start or stop)
        this.ox.x += this.leadX;
        this.oz.x += this.leadZ;
        this.px -= this.leadX;
        this.pz -= this.leadZ;
        this.leadX = this.leadZ = 0;
      }
    }
    const turn = h.yaw + this._corner(m, dt);
    x += this.cutX;
    z += this.cutZ;
    const dx = x - this.px, dz = z - this.pz, dyaw = wrap(turn - this.pyaw), moved = Math.hypot(dx, dz) > 1.2, on = dt > 1e-5;
    if (moved) for (const f of this.feet.list) f.shift(dx, dz); // (put elsewhere, not walked)
    else if (on) {
      // (in a form he has what his engine gives him: only more than that, a start or a turn in one frame, is eased)
      const ax = dx / dt - this.vx, az = dz / dt - this.vz, a = Math.hypot(ax, az), k = fold.state === 'form' ? Math.max(0, 1 - (FOLD.pull * dt) / Math.max(a, 1e-6)) : 1;
      if (fold.state === 'robot' && Math.hypot(this.vx, this.vz) < 2 && a * dt > 6) this.heavy = 1;
      this.ox.v -= ax * k;
      this.oz.v -= az * k;
      this.vx = dx / dt;
      this.vz = dz / dt;
    }
    // (a heading set in one frame is no speed of his: he has all of it still to turn)
    const set = fold.state !== 'robot' && Math.abs(dyaw - this.vyaw * dt) > 0.1;
    if (set) this.oy.x -= dyaw - this.vyaw * dt;
    else if (on) {
      const a = dyaw / dt - this.vyaw;
      this.oy.v -= fold.state === 'form' ? a * Math.max(0, 1 - (FOLD.turn * dt) / Math.max(Math.abs(a), 1e-6)) : a;
      this.vyaw = dyaw / dt;
    }
    this.px = x;
    this.pz = z;
    this.pyaw = turn;
    // (high in the air, with nothing to hit, a dash may leave him farther behind)
    const wx = this.x, wz = this.z, was = this.yaw, wheels = fold.state !== 'robot', high = fold.state === 'form' && fold.y > 3, w0 = high ? FOLD.air : fold.state === 'form' ? FOLD.root : mix(DRAWN.root, DRAWN.start, smooth(this.heavy)), lag = high ? FOLD.lag : DRAWN.lag;
    this.x = x + clamp(toward(this.ox, 0, w0, dt), -lag, lag);
    this.z = z + clamp(toward(this.oz, 0, w0, dt), -lag, lag);
    // (on wheels a heading set in one frame is a skid round: the farther, the longer it takes)
    this._face(turn + (wheels ? toward(this.oy, 0, Math.min(FOLD.yaw, Math.sqrt(FOLD.turn / Math.max(0.01, Math.abs(this.oy.x)))), dt) : this._turn(dt)));
    this.came = wrap(this.yaw - was);
    this.heavy = Math.max(0, this.heavy - dt / 0.6);
    if (on && !moved) {
      const ax = this.rvx, az = this.rvz;
      this.rvx = (this.x - wx) / dt;
      this.rvz = (this.z - wz) / dt;
      this.acc += (((this.rvx - ax) * this.sinY + (this.rvz - az) * this.cosY) / dt - this.acc) * Math.min(1, dt * 14);
    }
    // how fast he goes ahead, and how fast he means to (his mind eases his speed to it at 6-8 a second: boss.js `_brain`)
    this.pace = this.rvx * this.sinY + this.rvz * this.cosY;
    let w = fin(h.walk);
    // (with his mind off, the Lab's, his root still goes to the hero and says nothing of a walk)
    if (!w && !h.act && h.mode === 'robot') {
      const v = this.vx * this.sinY + this.vz * this.cosY;
      if (Math.abs(v) > GAIT.from) w = v;
    }
    if (on) this.goal = Math.abs(w + (w - this.walk) / dt / 7), (this.walk = w);
  }

  /** The drift's cut turns his root in to the hero in one frame: he takes the corner, `corner` s before it to as long after, and
   *  is on the root's own way again before he is there. How far he is off it goes into `cutX`, `cutZ`; returns the turn. The ring
   *  before that has his root's nose turned out of it, by `slip` off the way it goes: drawn, a car that drifts has it turned in. */
  _corner(m, dt) {
    const h = this.h, B = FOLD.corner, drift = m?.name === 'drift', hero = h.game?.player?.position, vx = dt > 1e-5 ? (h.x - this.hx) / dt : 0, vz = dt > 1e-5 ? (h.z - this.hz) / dt : 0, k = !drift ? 0 : m.stage === 'ring' ? 1 - (m.def.arc - m.st) / B : m.stage === 'cut' ? 1 - m.st / B : 0;
    this.hx = h.x;
    this.hz = h.z;
    const ring = drift && m.stage === 'ring', e = smooth(clamp(k, 0, 1) * 0.5), slip = ring || k > 0 ? -2 * m.dir * m.def.slip * (ring ? 1 - e : e) : 0;
    if (k > 0 && ring && hero) {
      // (it is still to come: from where he is, to where the hero is)
      const x = hero.x - h.x, z = hero.z - h.z, l = Math.max(0.1, Math.hypot(x, z)), v = m.def.cut;
      this.cutA = ((x / l) * v - vx) * B * 0.25;
      this.cutC = ((z / l) * v - vz) * B * 0.25;
      this.cutYaw = wrap(Math.atan2(x, z) - h.yaw);
    } else if (ring && k <= 0) return (this.cutT = slip);
    else if (k <= 0) {
      // (it is over, or was stopped short: what is left of it is given back like any other start or stop)
      this.ox.x += this.cutX;
      this.oz.x += this.cutZ;
      this.oy.x += this.cutT;
      this.px -= this.cutX;
      this.pz -= this.cutZ;
      this.pyaw -= this.cutT;
      return (this.cutYaw = this.cutX = this.cutZ = this.cutT = 0);
    }
    const n = Math.min(1, k);
    this.cutX = this.cutA * n * n;
    this.cutZ = this.cutC * n * n;
    return (this.cutT = this.cutYaw * e * (ring ? 1 : -1) + slip);
  }

  /** His heading comes round to his root's. A turn that is far (a kick cut short) he takes at the speed he has, or gathers,
   *  until he is nearly round. */
  _turn(dt) {
    const o = this.oy, s = o.x > 0 ? -1 : 1, v = Math.min(DRAWN.spin, o.v * s + DRAWN.turn * dt), far = Math.abs(o.x);
    if (far < 0.5 || far * DRAWN.yaw < v) return toward(o, 0, DRAWN.yaw, dt);
    return (o.x += (o.v = v * s) * dt);
  }

  /** ... which takes him this long (s). */
  get round() {
    const { x, v } = this.oy, far = Math.abs(x);
    return far < 0.5 ? 0 : (far + 2 * DRAWN.spin * Math.max(0, v * Math.sign(x)) / DRAWN.turn) / DRAWN.spin + 0.1;
  }

  _face(yaw) {
    this.yaw = yaw;
    this.sinY = Math.sin(yaw);
    this.cosY = Math.cos(yaw);
  }

  /** Cut short in the middle of a kick he has its turn still to turn back: what his hips are turned by, and how fast, goes over
   *  to his heading, and all of him comes round with it on the ball of the foot he stands on: the way that is quicker, back or
   *  on round. */
  _unwind(dt) {
    // (the turn about the upright that leaves the least of his hips' own)
    const [q, p] = [this.was[0], this.was2[0]], a0 = wrap(2 * Math.atan2(q.y, q.w));
    if (Math.abs(a0) < DRAWN.spun || !(dt > 1e-5)) return;
    const d = clamp(wrap(a0 - 2 * Math.atan2(p.y, p.w)), -DRAWN.spin * dt, DRAWN.spin * dt), away = (d / dt) * Math.sign(a0);
    // (against the way he is going it has to be stopped first)
    const back = Math.abs(a0) + (2 * DRAWN.spin * Math.max(0, away)) / DRAWN.turn, on = 2 * Math.PI - Math.abs(a0) + (2 * DRAWN.spin * Math.max(0, -away)) / DRAWN.turn;
    const a = on < back - 0.3 ? a0 - Math.sign(a0) * 2 * Math.PI : a0;
    for (const [q, p, t] of [[this.was[0], this.hipWas, -a], [this.was2[0], this.hipWas2, d - a]]) q.premultiply(_q.setFromAxisAngle(Y, t)), p.applyAxisAngle(Y, t);
    for (const f of this.feet.list) f.ld.applyAxisAngle(Y, -a), f.la.applyAxisAngle(Y, -a);
    this.oy.x += a;
    this.oy.v += d / dt;
    this._face(this.yaw + a);
  }

  /** Killed in a kick he goes down where that has taken him, not back over his root: what his hips are off it by, more than
   *  `near`, goes over to it. */
  _settle() {
    const { hipWas: p, hipWas2: o } = this, k = 1 - DRAWN.near / Math.max(DRAWN.near, Math.hypot(p.x, p.z)), x = p.x * k, z = p.z * k, X = this.cosY * x + this.sinY * z, Z = this.cosY * z - this.sinY * x;
    p.x -= x, p.z -= z, o.x -= x, o.z -= z;
    this.offX += X, this.x += X, this.px += X;
    this.offZ += Z, this.z += Z, this.pz += Z;
  }

  /** A point of the body frame in the world, and back; a way (no place). */
  out(p, out) {
    const { x, z } = p;
    return out.set(this.cosY * x + this.sinY * z + this.x, p.y, -this.sinY * x + this.cosY * z + this.z);
  }
  in(p, out) {
    const x = p.x - this.x, z = p.z - this.z;
    return out.set(this.cosY * x - this.sinY * z, p.y, this.sinY * x + this.cosY * z);
  }
  outWay(p, out) {
    const { x, z } = p;
    return out.set(this.cosY * x + this.sinY * z, p.y, -this.sinY * x + this.cosY * z);
  }
  inWay(p, out) {
    const { x, z } = p;
    return out.set(this.cosY * x - this.sinY * z, p.y, this.sinY * x + this.cosY * z);
  }

  /** Where the body will be `left` s from now (a step lands under it), and its heading. */
  foresee(left, out) {
    const h = this.h, yaw = this.yawIn(left), S = Math.sin(yaw), C = Math.cos(yaw), w = this.w, e = Math.exp(-w * left);
    // (its last motion's offset runs out meanwhile; an attack's clip carries the hips along)
    this.feet.hipsIn(left, out);
    const { x: cx, z: cz } = out, ox = (this.dh.x + (this.dhv.x + w * this.dh.x) * left) * e, oz = (this.dh.z + (this.dhv.z + w * this.dh.z) * left) * e;
    // (coming to a stop he covers less; walking on, the foot is set down ahead of him)
    const stop = this.src !== 'gait' || this.goal < 1, k = stop ? (1 - Math.exp(-7 * left)) / 7 : left, k2 = k + (stop ? 0.09 * Math.exp(-7 * left) : 0.12);
    this.off.set(C * cx + S * cz + this.cosY * ox + this.sinY * oz, 0, -S * cx + C * cz - this.sinY * ox + this.cosY * oz); // (... and how much of that his motions have him off his root by)
    return out.set(h.x + this.offX + this.vx * k2, 0, h.z + this.offZ + this.vz * k2).add(this.off);
  }
  yawIn(left) {
    return this.h.yaw + clamp(this.vyaw * Math.min(left, 0.3), -0.9, 0.9);
  }

  /** The act he is drawn in. (Out of a break he begins to get up a little before it is over: he is on both feet by then.) */
  get act() {
    const h = this.h, d = h.game?.dragon;
    return h.act?.def === ACTS.broken && d?.broken && d._brokenT < DRAWN.up ? null : h.act;
  }

  /** How far into it he is (s). */
  get clock() {
    const act = this.act;
    return act ? Math.max(0, act.t - this.late) : 0;
  }

  // ---------------------------------------------------------------- which motion he is in, and its pose
  _motion(dt) {
    const h = this.h, T = this.T, N = this.N, q = this.q, act = this.act;
    this.name = act ? this.names.get(act.def) ?? '' : '';
    this.idle = h.act ? 0 : this.idle + dt;
    const clip = act?.def.clip && CLIP_FEET[this.name] ? act : null;
    // he walks while he is asked to and until he has slowed to a step's pace
    const on = h.mode === 'robot' && !act && (Math.abs(this.walk) > GAIT.from || (this.src === 'gait' && Math.abs(this.pace) > GAIT.stop));
    const fold = this.D.fold.acting, src = fold ? 'fold' : clip ? 'clip' : on ? 'gait' : 'keys', K = act && !clip ? ACT_HIPS[this.name] : null, own = K?.own ? this.name : '';
    if (src !== this.src || (clip && clip.def !== this.def) || own !== this.own) {
      this.w = fold ? FOLD.blend : this.own && !own ? DRAWN.rise : DRAWN.blend;
      // (up off one knee: over the foot ahead of him first)
      const n = this.own && !own && !fold ? this.feet.list.findIndex((f) => f.mode === 'down' && f.phi > 0.3) : -1;
      this.knelt = n >= 0 && this.feet.list[1 - n].mode === 'down' && this.feet.list[1 - n].phi < 0.3 ? n : -1;
      this.risen = 0;
      this.own = own;
      this.cut = this.src !== '';
      if (this.src === 'clip' && !fold) this._unwind(dt), own === 'fall' && this._settle();
      this.src = src;
      this.def = clip?.def ?? null;
      this.late = 0;
      this.feet.turnover();
      // (going down he never comes up first, however low the blow finds him; on both knees already, he has that behind him)
      this.lid = own ? Math.min(0, this.hipWas.y - T.restPos[0].y * this.S) : 0;
      if (own && this.feet.list.every(this.feet.kneels)) this.late = act.t - DRAWN.knelt;
      if (src === 'gait') (this.dir = this.walk < 0 ? -1 : 1), (this.k = this._runs()), this.feet.setOff();
    }
    const C = this.hip, wait = this.feet.wait;
    this.spin = 0;
    if (act && wait?.first) this.late = act.t - Math.max(0, STAND.lead - wait.left);
    if (fold) this.D.fold.pose(q, C, dt);
    else if (src === 'clip') {
      const d = clip.def, c = tripoClip(d.clip), at = warpTime(d.warp, clip.t);
      this.frame = at * 24;
      sample(c, at, q, C);
      const lean = d.lean ? sampleKeys(d.lean, clip.t) : 0;
      if (lean) for (const n in SPINE) q[this.I[n]].multiply(_q.setFromAxisAngle(X, lean * SPINE[n]));
      this.spin = d.yaw ? sampleKeys(d.yaw, clip.t) : 0;
      if (AXE_UP && d.upright) {
        _v.set(0, 1, 0).applyQuaternion(q[0]);
        q[0].premultiply(_q.identity().slerp(_q2.setFromUnitVectors(_v, Y), clamp(sampleKeys(d.upright, clip.t), 0, 1)));
      }
      C.add(T.restPos[0]).multiplyScalar(this.S).applyAxisAngle(Y, this.spin);
      q[0].premultiply(_q.setFromAxisAngle(Y, this.spin));
    } else if (src === 'gait') {
      this._stride(dt);
      const { walk: W, run: R } = this.loops;
      sample(W, this.u * W.dur, q, C);
      sample(R, (this.u + GAIT.shift) * R.dur, this.tmp, _v);
      for (let i = 0; i < N; i++) q[i].slerp(this.tmp[i], this.k);
      C.lerp(_v, this.k).add(T.restPos[0]).multiplyScalar(this.S);
    } else {
      for (let i = 0; i < N; i++) q[i].copy(T.qBase[i]);
      C.copy(T.restPos[0]);
      if (!own) C.add(T.hipBase);
      C.multiplyScalar(this.S);
      const t = this.clock;
      _v.set(K?.x ? sampleKeys(K.x, t) : 0, K?.y ? Math.min(own ? this.lid : 9, sampleKeys(K.y, t)) : 0, K?.z ? sampleKeys(K.z, t) : 0);
      if (own && K.rx) q[0].premultiply(_q.setFromAxisAngle(X, sampleKeys(K.rx, t)));
      if (this.exOf !== this.name && !this.cut) this.dh.add(this.ex).sub(_v); // (what the last act gave him runs out)
      this.ex.copy(_v);
      this.exOf = this.name;
      C.add(_v);
    }
    if (this.cut) {
      // (the way from this motion's pose to the one he was in, and how fast that one was moving)
      this.cut = false;
      const r = 1 / Math.max(dt, 1 / 240);
      for (let i = 0; i < N; i++) {
        logQ(_q.copy(this.was[i]).multiply(_q2.copy(q[i]).invert()), this.dq[i]);
        logQ(_q.copy(this.was[i]).multiply(_q2.copy(this.was2[i]).invert()), this.dv[i]).multiplyScalar(r).clampLength(0, 24);
        this.q0[i].copy(q[i]);
      }
      // (what his hips are off by stays where it is as he turns: he goes round on his feet, not round his root)
      const o = this.came * r;
      this.dh.copy(this.hipWas).applyAxisAngle(Y, -this.came).sub(C);
      this.dhv.subVectors(this.hipWas, this.hipWas2).multiplyScalar(r).add(_v.set(o * this.dh.z, 0, -o * this.dh.x)).clampLength(0, 8);
      this.hip0.copy(C);
      this.fresh = src !== 'fold';
    } else {
      if (this.came) this.dh.applyAxisAngle(Y, -this.came), this.dhv.applyAxisAngle(Y, -this.came);
      if (this.fresh && dt > 1e-3) {
        // (that motion may be under way at full speed from its first frame: he comes up to it)
        this.fresh = false;
        for (let i = 0; i < N; i++) this.dv[i].sub(logQ(_q.copy(q[i]).multiply(_q2.copy(this.q0[i]).invert()), _v).divideScalar(dt).clampLength(0, 24));
        this.dhv.sub(_v.subVectors(C, this.hip0).divideScalar(dt).clampLength(0, 8));
      }
    }
    const w = this.w;
    for (let i = 0; i < N; i++) {
      // (a limb that has far to go takes longer)
      const far = this.dq[i].length();
      if (far + this.dv[i].lengthSq() > 1e-5) easeV(this.dq[i], this.dv[i], Math.min(w, Math.sqrt(DRAWN.far / Math.max(0.01, far))), dt), q[i].premultiply(expQ(this.dq[i], _q));
      this.was2[i].copy(this.was[i]);
      this.was[i].copy(q[i]);
    }
    // (a leg still up in the air: his weight stays over the one he stands on until it is down)
    // (… and as he gets up off a knee, over the foot ahead of him until the other one is under him)
    const n = this.knelt, up = n >= 0 && !wait?.first, o = up ? this.feet.list[1 - n] : wait?.first ? this.feet.list[1 - wait.s] : null;
    const over = o?.mode === 'down' ? this.in(o.b, _v).sub(C).setY(0) : _v.set(0, 0, 0);
    over.setLength(Math.max(0, over.length() - (up ? DRAWN.bear : DRAWN.above)));
    this.risen += dt;
    if (up && (o.mode !== 'down' || (this.feet.list[n].mode === 'down' && this.feet.list[n].phi < 0.3))) this.knelt = -1;
    this.dh.sub(over);
    if (up) {
      _a.set(this.dh.x, 0, this.dh.z);
      _b.set(this.dhv.x, 0, this.dhv.z);
      easeV(_a, _b, DRAWN.onto, dt);
      easeV(this.dh, this.dhv, w, dt);
      this.dh.set(_a.x, this.dh.y, _a.z);
      this.dhv.set(_b.x, this.dhv.y, _b.z);
    } else easeV(this.dh, this.dhv, w, dt);
    C.add(this.dh.add(over));
    this.hipWas2.copy(this.hipWas);
    this.hipWas.copy(C);
  }

  /** The walk's clock: it runs with the way he covers, and the run comes in with the speed. */
  _stride(dt) {
    const { walk: W, run: R } = this.loops, vW = W.speed * this.S, vR = R.speed * this.S, pace = this.pace;
    if (Math.abs(pace) > 0.4) this.dir = pace < 0 ? -1 : 1;
    this.k += (this._runs() - this.k) * Math.min(1, dt * 10);
    // (his footfalls are heard and leave their marks where the old body's come down: his steps go a little shorter or longer
    // until they are in time with it)
    const off = this.T.wLoco > 0.1 ? clamp(this.beat(this.k, this.u) * GAIT.time, -GAIT.longer, GAIT.shorter) : 0;
    this.quick += (1 + off - this.quick) * (1 - Math.exp(-dt * GAIT.ease));
    this.stride = mix(vW * W.dur, vR * R.dur, this.k) / this.quick;
    let du = (pace * dt) / this.stride;
    const d = Math.abs(du);
    // (as he gathers speed his stride grows under him: the clock keeps with the foot he goes over, or he would leave it too far behind)
    du -= clamp((this.feet.slip / this.stride) * GAIT.keep * dt, -d * 0.7, d * 0.7);
    this.u = (((this.u + du) % 1) + 1) % 1;
  }

  /** How far the clock is behind the old body's at u, in loops (two cycles to a loop: to the nearer), `k` the run's share. */
  beat(k, u) {
    const x = this.T.u - GAIT.shift * k - GAIT.late - u;
    return x - Math.round(x * 2) / 2;
  }

  /** The run's share at a pace. */
  _runs(pace = this.pace) {
    const vW = this.T.walkC.speed * this.S, vR = this.T.runC.speed * this.S;
    return clamp((Math.abs(pace) - vW * 1.05) / Math.max(0.1, vR - vW), 0, 1);
  }

  /** A foot of the keyed pose itself (the block rig's leg on this skeleton), in the body frame. */
  rigFoot(s, w) {
    const g = this.legs[s], q = this.T.qBase;
    _q.copy(q[0]);
    w.k.copy(this.hip).add(_v2.copy(this.rest[g.hip]).applyQuaternion(_q));
    _q.multiply(q[g.hip]);
    w.ax.set(1, 0, 0).applyQuaternion(_q);
    w.k.add(_v2.copy(this.rest[g.knee]).applyQuaternion(_q));
    _q.multiply(q[g.knee]);
    w.k.add(_v2.copy(this.rest[g.foot]).applyQuaternion(_q));
    w.q.copy(_q.multiply(q[g.foot]));
    w.toe.copy(q[g.toe]);
  }

  /** A step of his own came down, `far` m from where it left. */
  step(far) {
    this.sink.v -= Math.min(0.9, 0.35 + 0.3 * far);
  }

  // ---------------------------------------------------------------- the hips
  _hips(dt) {
    const F = this.feet.list, [L, R] = F, q = this.q, still = this.src === 'keys', own = still || this.feet.free;
    // his weight goes from one leg to the other as he stands
    this.swayT -= dt;
    if (this.swayT <= 0) (this.side = -this.side), (this.swayT = 3.2 + 0.8 * Math.sin(this.t * 7.3));
    let to = still && !this.act && L.mode === 'down' && R.mode === 'down' ? this.side * 0.13 : 0, w = 2.6;
    // (a foot in the air: his weight over the other one, on whichever side of him that is by now)
    if (this.src === 'fold') w = 14;
    else if (own && L.mode !== R.mode) for (const f of F) {
      const stomp = this.name === 'stomp', most = stomp ? 0.42 : 0.28;
      if (f.mode === 'down') (to = clamp(this.in(f.b, _v).x, -most, most)), (w = stomp ? 7 : 11);
    }
    toward(this.sway, to, w, dt);
    toward(this.sink, 0, 15, dt);
    this.hip.x += this.sway.x;
    this.hip.y += this.sink.x - Math.abs(this.sway.x) * 0.1;
    // the hips turn as far as the feet let them
    let py = 0;
    if (own) {
      // (with a turn to finish only a foot that stands counts)
      const l = wrap(L.yaw - STAND.toe - this.yaw), r = wrap(R.yaw + STAND.toe - this.yaw), spun = Math.abs(this.oy.x) > 0.5, a = spun && L.mode !== 'down' ? 0 : 1, b = spun && R.mode !== 'down' ? 0 : 1, m = a + b ? (l * a + r * b) / (a + b) : 0;
      py = clamp(0, m - DRAWN.hipsMax, m + DRAWN.hipsMax);
    }
    toward(this.py, clamp(py, -1.2, 1.2), DRAWN.hips, dt);
    if (Math.abs(this.py.x) > 1e-5) q[0].premultiply(_q.setFromAxisAngle(Y, this.py.x));
    if (Math.abs(this.sway.x) > 1e-5) q[0].multiply(_q.setFromAxisAngle(Z, -this.sway.x * 0.16));
    this.W[0].copy(q[0]);
    // the feet under them: a heel comes up for a leg to reach, then the body comes down (at once, and slowly back up), then
    // the hips wait for the foot
    const cap = this.src === 'gait' && !this.feet.free ? DRAWN.sinkGait : DRAWN.sinkMax;
    let need = 0, hx = 0, hz = 0;
    for (const f of F) {
      // (its heel may come up farther once the other foot is down, but it does not pop up in that frame)
      f.cap += clamp((F[1 - f.s].mode === 'down' ? DRAWN.heelUp : DRAWN.heelOne) - f.cap, -9 * dt, 5 * dt);
      if (f.mode !== 'down') {
        // (one that comes down on the attack's own way, or far ahead of him as he brakes: the body comes down with it, not in the
        // frame it lands)
        if ((f.mode === 'fly' ? f.ride : f.brake) && f.due > 0) need = Math.max(need, Math.min(cap, this._over(f, false) * f.due));
        continue;
      }
      const n = this._over(f, true);
      need = Math.max(need, n);
      if (n > cap) this._hold(f, cap, _v3), (Math.abs(_v3.x) > Math.abs(hx) ? (hx = _v3.x) : 0), (Math.abs(_v3.z) > Math.abs(hz) ? (hz = _v3.z) : 0);
    }
    const hold = this.hold, k = Math.min(1, dt * (hx * hx + hz * hz > hold.x * hold.x + hold.z * hold.z ? 24 : 9)), l = Math.hypot(hx, hz), c = l > DRAWN.hold ? DRAWN.hold / l : 1;
    hold.x += (hx * c - hold.x) * k;
    hold.z += (hz * c - hold.z) * k;
    this.hip.x += hold.x;
    this.hip.z += hold.z;
    this.down += clamp(Math.min(cap, need) - this.down, -1.6 * dt, 7 * dt);
    this.hip.y -= this.down;
    // (on his knees: they lie on the road, not in it)
    for (let i = 0; i < 3; i++) {
      let up = 0;
      for (const f of F) if (f.mode !== 'fold' && (f.phi > 0.8 || this.hip.y < 2.4)) up = Math.max(up, DRAWN.knee - this._kneeY(f));
      if (up <= 1e-3) break;
      this.hip.y += up;
    }
    this.lost = false;
    for (const f of F) {
      if (f.mode === 'down' && this._over(f, false) > 0.09) (this.lost = true), this.feet.release(f);
      f.shown = f.phi;
    }
    this.P[0].copy(this.hip);
  }

  /** How high the knee of a foot's leg is with the hips where they are. */
  _kneeY(f) {
    const { L1, L2 } = this, H = this._hipJoint(f.s, _u), g = roll(f.phi), K = this.in(_v.set(f.b.x + Math.sin(f.yaw) * g.z, f.b.y + g.y, f.b.z + Math.cos(f.yaw) * g.z), _v), d = _v.sub(H);
    const D = Math.min(d.length(), L1 + L2 - DRAWN.slack);
    d.normalize();
    const a = this.inWay(f.ax, _v2);
    a.addScaledVector(d, -a.dot(d)).normalize();
    const x = clamp((L1 * L1 - L2 * L2 + D * D) / (2 * D), -L1, L1), y = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    return H.y + d.y * x + _f.crossVectors(d, a).y * y;
  }

  /** How far the hips have to go back to a foot that is down for its leg to reach it, `drop` m lower than they are (his frame). */
  _hold(f, drop, out) {
    const max = this.L1 + this.L2 - DRAWN.slack, H = this._hipJoint(f.s, _u), g = roll(f.phi), K = this.in(_v.set(f.b.x + Math.sin(f.yaw) * g.z, f.b.y + g.y, f.b.z + Math.cos(f.yaw) * g.z), _v);
    const dx = K.x - H.x, dz = K.z - H.z, y = H.y - drop - K.y, r = Math.sqrt(Math.max(0, max * max - y * y)), l = Math.hypot(dx, dz);
    return out.set(dx, 0, dz).multiplyScalar(l > r ? (l - r) / l : 0);
  }

  /** How far the hips are too high for a foot that is down (m); `heel`: its heel comes up first as far as it may (a foot well
   *  ahead of him has nothing from that: the hips come down). */
  _over(f, heel) {
    const max = this.L1 + this.L2 - DRAWN.slack;
    this.out(this._hipJoint(f.s, _u), _u);
    const past = (_u.x - f.b.x) * Math.sin(f.yaw) + (_u.z - f.b.z) * Math.cos(f.yaw), up = f.cap * smooth((past + 0.7) / 0.5);
    let o = this._miss(f, f.phi, max);
    if (o <= 0 || !heel || f.phi >= up) return o;
    let lo = Math.max(0, f.phi), hi = up;
    if (this._miss(f, hi, max) <= 0) for (let i = 0; i < 10; i++) {
      const c = (lo + hi) / 2;
      if (this._miss(f, c, max) > 0) lo = c;
      else hi = c;
    }
    f.phi = hi;
    f.pose();
    return this._miss(f, hi, max);
  }
  _miss(f, phi, max) {
    const g = roll(phi), x = f.b.x + Math.sin(f.yaw) * g.z - _u.x, z = f.b.z + Math.cos(f.yaw) * g.z - _u.z, d2 = x * x + z * z;
    const y = _u.y - f.b.y - g.y;
    // (farther than a leg is long: as far as that)
    return d2 >= max * max ? y + Math.sqrt(d2) - max : y - Math.sqrt(max * max - d2);
  }

  _hipJoint(s, out) {
    return out.copy(this.rest[this.legs[s].hip]).applyQuaternion(this.W[0]).add(this.hip);
  }

  // ---------------------------------------------------------------- the trunk and the head
  _trunk(dt) {
    const { q, W, P, par } = this, names = this.T.names, still = this.src === 'keys', breath = Math.sin(this.t * 1.55);
    // the chest makes up what the hips have not turned; it leans into a start and back out of a stop
    toward(this.cy, clamp(-this.py.x, -DRAWN.chestMax, DRAWN.chestMax), DRAWN.chest, dt);
    toward(this.lean, this.src === 'clip' ? 0 : clamp(this.acc * 0.0045, -0.2, 0.1), 10, dt);
    const arms = this.src === 'keys' ? ACT_ARMS[this.name] : null, low = arms?.lean ? sampleKeys(arms.lean, this.clock) : 0;
    const face = this.py.x + this.cy.x;
    _n.set(Math.cos(face), 0, -Math.sin(face));
    for (let i = 1; i < this.N; i++) {
      if (this.isLeg[i]) continue;
      const p = par[i], n = names[i];
      W[i].copy(W[p]).multiply(q[i]);
      if (SPINE[n]) {
        W[i].premultiply(_q.setFromAxisAngle(Y, this.cy.x / 3)).premultiply(_q.setFromAxisAngle(_n, (this.lean.x + low) / 3));
        if (n === 'Spine2' && still) W[i].multiply(_q.setFromAxisAngle(X, 0.016 * breath));
      } else if (n === 'Neck' || n === 'Head') {
        if (n === 'Neck') this._look(dt);
        const k = n === 'Neck' ? 0.4 : 0.6;
        W[i].premultiply(_q.setFromAxisAngle(Y, this.hy.x * k));
        W[i].premultiply(_q.setFromAxisAngle(_v.set(1, 0, 0).applyQuaternion(W[i]), this.hp.x * k));
      } else if (still && (n === 'LeftArm' || n === 'RightArm')) W[i].premultiply(_q.setFromAxisAngle(Z, (n === 'LeftArm' ? 1 : -1) * 0.012 * breath));
      P[i].copy(this.rest[i]).applyQuaternion(W[p]).add(P[p]);
    }
    if (arms) {
      const k = (this.clock - arms.from) / (arms.to - arms.from);
      for (let s = 0; s < 2; s++) this.lay(s, smooth(k * 1.3 - 0.3), arms.out), this.reach(s, _g.set(...(s ? arms.R : arms.L)), smooth(k));
    }
  }

  /** Lays a hand flat, `k` of the way: the palm down, the fingers ahead and turned out a little. */
  lay(s, k, out) {
    if (!(k > 1e-4)) return;
    const a = this.py.x + (s ? -out : out), up = s ? -1 : 1;
    // (its own axes: the fingers down -y, the palm to the inside)
    _q.setFromRotationMatrix(_m.makeBasis(_v.set(0, up, 0), _v2.set(-Math.sin(a), 0, -Math.cos(a)), _v3.crossVectors(_v, _v2)));
    this.W[this.arms[s].hand].slerp(_q, k);
  }

  /** Brings a wrist `k` of the way to a place of his frame: the elbow opens or closes, the arm turns with it, the hand keeps the
   *  turn it has. */
  reach(s, to, k = 1) {
    if (!(k > 1e-4)) return;
    const { P, W } = this, A = this.arms[s], S = P[A.arm], E = P[A.fore], H = P[A.hand], a = A.l1, b = A.l2;
    _h.copy(H).lerp(to, k).sub(S);
    const D = clamp(_h.length(), Math.abs(a - b) + 0.05, a + b - 0.015);
    _h.normalize();
    _d.subVectors(E, S).normalize();
    _e.subVectors(H, E).normalize();
    // the elbow's side: across the plane the arm is in now, turned with it
    const w = _w.crossVectors(_d, _e);
    if (w.lengthSq() < 1e-4) w.set(-1, 0, 0).applyQuaternion(W[A.arm]);
    w.normalize();
    this._frame(w, _d, _q).invert();
    this._frame(w, _e, _q2).invert();
    const x = clamp((a * a - b * b + D * D) / (2 * D), -a, a), y = Math.sqrt(Math.max(0, a * a - x * x));
    w.addScaledVector(_h, -w.dot(_h)).normalize();
    E.copy(S).addScaledVector(_h, x).addScaledVector(_v.crossVectors(_h, w), y);
    H.copy(S).addScaledVector(_h, D);
    W[A.arm].premultiply(_q).premultiply(this._frame(w, _d.subVectors(E, S).normalize(), _q));
    W[A.fore].premultiply(_q2).premultiply(this._frame(w, _e.subVectors(H, E).normalize(), _q2));
  }

  /** The turn and the nod that bring his eyes onto the hero, held to what a neck allows. */
  _look(dt) {
    const N = this.I.Neck, H = this.I.Head, p = this.par[N], hero = this.h.game?.player?.position;
    const none = !hero || this.name === 'broken' || this.name === 'fall' || this.name === 'rise' || this.D.fold.sunk > 0.8;
    let y = 0, x = 0;
    if (!none) {
      _f.set(0, 0, 1).applyQuaternion(_q.copy(this.W[N]).multiply(this.q[H]));
      _v2.copy(this.rest[N]).applyQuaternion(this.W[p]).add(this.P[p]);
      this.in(_v.set(hero.x, 1.5, hero.z), _v).sub(_v2);
      const far = Math.hypot(_v.x, _v.z), share = this.src === 'clip' ? 0.55 : this.src === 'gait' ? 0.75 : 1;
      if (far > 0.3) {
        const a = wrap(Math.atan2(_v.x, _v.z) - Math.atan2(_f.x, _f.z));
        y = Math.abs(a) > 2.4 ? 0 : clamp(a, -DRAWN.headMax, DRAWN.headMax) * share;
        x = clamp(Math.atan2(-_v.y, far) - Math.atan2(-_f.y, Math.hypot(_f.x, _f.z)), -0.5, DRAWN.headDown) * share;
      }
    }
    // (his chest turns under his head: that stays where it looks, it does not go with the chest first and come back after)
    const b = Math.atan2(_f.x, _f.z) + this.yaw, d = wrap(b - this.faced);
    this.faced = none ? NaN : b;
    if (!none && this.src !== 'clip' && Math.abs(d) < 0.5) this.hy.x = clamp(this.hy.x - d, -DRAWN.headMax, DRAWN.headMax);
    toward(this.hy, y, DRAWN.head, dt);
    toward(this.hp, x, DRAWN.head, dt);
  }

  // ---------------------------------------------------------------- the legs
  _legs(dt) {
    const { W, P, L1, L2 } = this;
    for (const f of this.feet.list) {
      if (f.mode === 'fold') {
        f.ld.set(0, 0, 0);
        this.D.fold.limb(f);
        continue;
      }
      const g = this.legs[f.s], H = this._hipJoint(f.s, P[g.hip]), K = this.in(f.k, P[g.foot]), d = _v.subVectors(K, H), max = L1 + L2 - DRAWN.slack;
      let D = d.length();
      // (out of reach: in the air the foot comes in; on the road the shin runs out of its sleeve a little)
      const far = f.mode === 'down' ? max + DRAWN.slide : max, near = max - DRAWN.soft;
      if (D > far) K.copy(H).addScaledVector(d, far / D);
      D = Math.min(D, far);
      // (the last of a leg's reach comes out of the shin, not out of the knee: it neither locks nor snaps out of a lock)
      if (D > near) D = near + DRAWN.soft * 0.8 * (1 - Math.exp((near - D) / (DRAWN.soft * 0.8)));
      d.normalize();
      const a = this.inWay(f.ax, _v2);
      a.addScaledVector(d, -a.dot(d));
      const l = a.length();
      if (l < 1e-3) a.set(1, 0, 0);
      a.normalize();
      if (f.ld.lengthSq() > 0.5) {
        // (the hinge goes with the leg, and round it no faster than a knee does: a leg that swings through its hinge does not flip over)
        const o = f.la.applyQuaternion(_q.setFromUnitVectors(f.ld, d)).addScaledVector(d, -f.la.dot(d)).normalize();
        const t = Math.atan2(_f.crossVectors(o, a).dot(d), o.dot(a)), most = DRAWN.hinge * dt * (0.25 + 0.75 * smooth(l / 0.4));
        if (Math.abs(t) > most) a.copy(o).applyAxisAngle(d, Math.sign(t) * most);
      }
      f.ld.copy(d);
      f.la.copy(a);
      _f.crossVectors(d, a); // (ahead: the way the knee goes)
      const x = clamp((L1 * L1 - L2 * L2 + D * D) / (2 * D), -L1, L1), y = Math.sqrt(Math.max(0, L1 * L1 - x * x));
      const N = P[g.knee].copy(H).addScaledVector(d, x).addScaledVector(_f, y);
      W[g.hip].copy(this._frame(a, _u.subVectors(N, H).normalize(), _q)).multiply(this.bind[f.s][0]);
      W[g.knee].copy(this._frame(a, _u.subVectors(K, N).normalize(), _q)).multiply(this.bind[f.s][1]);
      W[g.foot].setFromAxisAngle(Y, -this.yaw).multiply(f.q);
      // the toes stay on the road as the heel comes up, and leave it last: over it they point down no farther than their tip is up
      if (f.mode !== 'fly' || f.peel) f.toe.slerp(_q.setFromAxisAngle(_u.set(Math.cos(f.out), 0, -Math.sin(f.out)), -Math.max(0, f.phi - Math.asin(clamp((f.b.y - 0.04) / 0.62, 0, 0.9)))), f.mode === 'down' || f.b.y < 0.12 ? 0.9 : 0.6);
      W[g.toe].copy(W[g.foot]).multiply(f.toe);
      P[g.toe].copy(this.rest[g.toe]).applyQuaternion(W[g.foot]).add(K);
    }
  }

  // ---------------------------------------------------------------- onto the drawn joints
  _put() {
    const D = this.D, B = D.bones, { W, P } = this, k = 1 / this.S;
    D.robot.matrix.makeRotationY(this.yaw).scale(_v.setScalar(this.S)).setPosition(this.x, 0, this.z);
    for (let i = 0; i < this.N; i++) {
      const p = this.par[i];
      if (p < 0) B[i].quaternion.copy(W[i]), B[i].position.copy(this.hip).multiplyScalar(k);
      else B[i].quaternion.copy(_q3.copy(W[p]).invert()).multiply(W[i]);
    }
    for (const g of this.legs) {
      B[g.hip].position.subVectors(P[g.hip], P[0]).applyQuaternion(_q3.copy(W[0]).invert()).multiplyScalar(k);
      B[g.knee].position.subVectors(P[g.knee], P[g.hip]).applyQuaternion(_q3.copy(W[g.hip]).invert()).multiplyScalar(k);
      B[g.foot].position.subVectors(P[g.foot], P[g.knee]).applyQuaternion(_q3.copy(W[g.knee]).invert()).multiplyScalar(k);
    }
    D.fold.hems();
  }
}
