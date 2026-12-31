import * as THREE from 'three';
import { sampleKeys, CLIPS, ROTOR_HUB } from './fold.js';
import { FOLDS, FOLD } from './drawnFoldKeys.js';
import { FOOT } from './drawnTuning.js';
import { roll } from './drawnFeet.js';
import { X, Y, Z, v3, q4, vec, clamp, mix, fin, smooth, bump, wrap, spring, toward } from './drawnMath.js';

// The Hauler's forms and folds for the eye (drawn.js). The old fold plays on, unseen: its times, its beats and what the fight
// reads off it. Drawn is ONE body that goes from the robot to the form and back:
//   HIS BODY   the drawn robot (drawnRobot.js) acts it: he sinks, his legs go back onto the road on the wheels of their shins,
//              and he comes down between them; the way up is the same way back (drawnFoldKeys.js)
//   THE PLATES the block rig (fold.js) hangs on that body: each of its joints goes from the robot's build (its lengths, its
//              places) over to the form's own, and at the robot's end the two sets of plates change over part by part, the one
//              drawing in under the other. The kits run as they always did
//   THE ROAD   a wheel that carries him turns on the road, not in it; no foot and no knee goes through it on its way
// All of it is worked out in his BODY FRAME (drawnRobot.js), heights over the road; `y` is how high his root is drawn.

const PI = Math.PI, SIDES = ['L', 'R'], TURN = 96;
const _v = v3(), _d = v3(), _h = v3(), _f = v3(), _n = v3(), _q = q4(), _q2 = q4(), _q3 = q4(), _q4 = q4(), _qs = q4(), _qe = q4(), _m = new THREE.Matrix4(), _o = { k: v3(), a: v3(), x: v3() }, _b = { H: v3(), l1: 1, l2: 1 };
const _e = new THREE.Euler(), HUB = vec(ROTOR_HUB);

/** The parts he changes over by: the robot's bones, the block rig's joints. */
const PARTS = {
  pelvis: [['Hips'], ['hips', 'bumper', 'hull', 'wfL', 'wfR']],
  trunk: [['Spine', 'Spine1', 'Spine2', 'LeftShoulder', 'RightShoulder'], ['waist', 'glass', 'nose', 'neck', 'head', 'visor', ...SIDES.flatMap((s) => ['bp' + s, 'bx' + s, 'lch' + s, 'lid' + s])]],
  head: [['Neck', 'Head'], []],
};
for (const [s, S] of [['L', 'Left'], ['R', 'Right']]) {
  PARTS['arm' + s] = [[S + 'Arm', S + 'ForeArm', S + 'Hand'], ['sh', 'pad', 'gun', 'el', 'bar', 'tube', 'fist'].map((n) => n + s)];
  PARTS['leg' + s] = [[S + 'UpLeg', S + 'Leg', S + 'Foot', S + 'ToeBase'], ['hip', 'kn', 'fin', 'trk', 'an', 'w1', 'w2'].map((n) => n + s)];
}
const CHAIN = [['sh', 'arm', 'arm'], ['el', 'fore', 'fore'], ['fist', 'hand', 'hand']]; // (the block rig's arm, the robot's)
const BACK = ['bp', 'bx'];
const AIRY = new Set(['jet', 'heli', 'missile', 'bike']); // (the forms whose root pitches and banks)

// ------------------------------------------------------------------------------------------------ the small sums
/** Keys [t, v, 1] are measured from a place that moves (the form's own pelvis): a copy of them, and read with it where it is. */
const free = (keys) => keys.map((k) => [k[0], k[1], k[1], k[2] ? 1 : 0]);
function from(base, keys, u) {
  for (const k of keys) k[1] = k[2] + (k[3] ? base : 0);
  return sampleKeys(keys, u);
}
/** The same way in with his other leg first. */
const other = (o) => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace(/[LR]$/, (c) => (c === 'L' ? 'R' : 'L')), v]));
const flipped = (K) => ({ ...K, legs: other(K.legs), wheel: other(K.wheel), to: other(K.to), x: other(K.x) });
/** From one turn to another the way the two are given, be it the longer one. */
function arc(out, a, b, k) {
  const c = clamp(a.dot(b), -1, 1), w = Math.acos(c), s = Math.sin(w);
  if (s < 1e-3) return out.copy(k < 0.5 && c < 0 ? a : b);
  const x = Math.sin((1 - k) * w) / s, y = Math.sin(k * w) / s;
  return out.set(a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y, a.w * x + b.w * y);
}
/** Eased with no jerk at either end: a limb of a tonne. */
const swing = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
/** The larger of two, rounded off where they are within `w`. */
const over = (a, b, w) => {
  const h = w > 1e-6 ? Math.max(w - Math.abs(a - b), 0) / w : 0;
  return Math.max(a, b) + h * h * w * 0.25;
};
const size = (s) => (typeof s === 'number' ? v3().setScalar(s) : s ? vec(s) : v3().setScalar(1));

// a part's plates as the few points of them that are farthest out
const WAYS = Array.from({ length: 56 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 56, r = Math.sqrt(1 - y * y), a = i * PI * (3 - Math.sqrt(5));
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
function far(plates) {
  const best = WAYS.map(() => [-1e9, 0, 0, 0]);
  for (const m of plates) {
    const P = m.geometry?.attributes?.position;
    if (!P) continue;
    m.updateMatrix();
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(m.matrix);
      for (let k = 0; k < WAYS.length; k++) {
        const w = WAYS[k], s = _v.x * w[0] + _v.y * w[1] + _v.z * w[2], b = best[k];
        if (s > b[0]) (b[0] = s), (b[1] = _v.x), (b[2] = _v.y), (b[3] = _v.z);
      }
    }
  }
  return best.flatMap((b) => b.slice(1));
}
/** Points scaled, turned by `q`, moved by `p`; only those `keep` wants. */
function put(pts, k, q, p, keep) {
  const out = [];
  for (let i = 0; i < pts.length; i += 3) {
    _v.set(pts[i], pts[i + 1], pts[i + 2]).multiplyScalar(k);
    if (q) _v.applyQuaternion(q);
    if (p) _v.add(p);
    if (!keep || keep(_v)) out.push(_v.x, _v.y, _v.z);
  }
  return out;
}
/** How far under its joint a part reaches by its pitch, TURN steps to a turn (`sy`: stretched along y). */
function reach(pts, sy = 1) {
  const T = new Float32Array(TURN + 1);
  for (let k = 0; k <= TURN; k++) {
    const c = Math.cos((k / TURN) * 2 * PI), s = Math.sin((k / TURN) * 2 * PI);
    let m = -9;
    for (let i = 0; i < pts.length; i += 3) m = Math.max(m, pts[i + 2] * s - pts[i + 1] * sy * c);
    T[k] = m;
  }
  return T;
}
function under(T, p) {
  const x = ((((p / (2 * PI)) % 1) + 1) % 1) * TURN, i = Math.min(TURN - 1, Math.floor(x));
  return T[i] + (T[i + 1] - T[i]) * (x - i);
}
/** A bone's way down as its pitch (back > 0) and its spread. */
const pitchOf = (d) => Math.atan2(-d.z, -d.y), spreadOf = (d) => Math.asin(clamp(d.x, -1, 1));

export class DrawnFold {
  constructor(D) {
    const h = (this.h = D.h), T = (this.T = h.tripo), I = T.index, B = (this.B = D.body), S = (this.S = h.scale);
    this.D = D;
    this.state = 'robot'; // 'robot', 'in' (into a form), 'form', 'back' (out of it, and up)
    this.clip = null;
    this.form = 'truck';
    this.K = null;
    this.u = 0; // how much of the old fold is gone
    this.rate = 2;
    this.y = 0; // how high his root is drawn
    this.vy = 0;
    this.nosed = false; // the missile's way back out of the road, nose down (else he stands on its feet)
    this.fall = 0; // killed in the air: how long he falls (s; 0: he does not), since when, from how high and how fast
    this.fallT = this.fallY = this.fallV = 0;
    this.tail = 0; // ... over where the fight has it, as the missile
    this.die = 0; // killed in a form or on his way back: how far he has given up getting up, how high he gets (m), and whether
    this.cap = 0; // that is onto his knees: the leg he goes up on, where its foot lies (z), and how far its thigh leaned then
    this.knelt = null; // (NaN: not known yet)
    this.tailZ = this.thigh = this.since = 0;
    this.rx = 0;
    this.sunk = 0; // how far the head is in the chest
    this.skid = false;
    this.slid = false; // he came out of it sliding, and how long he has been the robot again (s)
    this.rest = 0;
    this.fresh = false; // (a way in: which leg goes first is not settled yet)
    this.turning = false; // (his joints are on their way over to the form's or back: `_mix`)
    this.bears = null; // ... and the foot that has to come down first, his weight is on it
    this.legs = [0, 1].map((s) => ({
      s,
      x: 0, // 0 on its foot .. 1 on its wheels
      from: 0, // when it left the road, and from where (the world): its place, how fast that was going, its heading and roll
      kneel: 0, // killed, it stays on the road, on its knee: since when
      up: v3(),
      go: v3(),
      yaw0: 0,
      phi: 0,
      tip: 0, // ... and how far it has gone up on its toes since
      yaw: 0, // the foot's heading and pitch
      pitch: 0,
      wheel: 0, // how far its wheels are out
      at: v3(), // where the ankle stood, or comes down (his frame)
      ax: new THREE.Vector3(1, 0, 0),
      spot: v3(),
      turn: 0,
      slide: v3(),
    }));
    this.k = {}; // how much of the form's build each part has, and how much of the robot's plates
    this.c = {};
    for (const n in PARTS) (this.k[n] = 1), (this.c[n] = 0);
    const art = (n) => D.J[n]?.art ?? (n === 'head' ? D.head.art : null), pts = (g) => far(D.cargo.find((c) => c[1] === g)[2]);
    this.plates = {};
    for (const [n, [a, b]] of Object.entries(PARTS)) {
      this.plates[n] = [a.map((x) => D.bones[I[x]].art).filter(Boolean), b.map(art).filter(Boolean)];
      for (const l of this.plates[n]) for (const g of l) g.stretch = 1;
    }
    // what of him rolls: its radius and half its width (its own units)
    this.rolls = [];
    for (let s = 0; s < 2; s++) for (const n of ['wf', 'w1', 'w2', 'trk']) {
      const j = n + SIDES[s], p = pts(D.J[j].art);
      let r = 0, w = 0, z = 0;
      for (let i = 0; i < p.length; i += 3) (r = Math.max(r, Math.hypot(p[i + 1], p[i + 2]))), (w = Math.max(w, Math.abs(p[i]))), (z = Math.max(z, p[i + 2]));
      this.rolls.push({ n: j, s, d: D.J[j], own: h.J[j], belt: n === 'trk', r: n === 'trk' ? z : r, w, leg: n !== 'wf' });
    }
    // what a foot and a knee need under them: the robot's, the block rig's (the foot stretched to the robot's height) and its own
    const l = B.legs[0], out = q4().setFromAxisAngle(Y, -FOOT.out), an = put(pts(D.J.anL.art), S), knee = (p) => p.y > -0.45;
    const sole = [...put(pts(D.bones[l.foot].art), B.S, out), ...put(put(pts(D.bones[l.toe].art), B.S, null, B.rest[l.toe]), 1, out)];
    this.soles = [reach(sole), reach(an, FOLD.foot), reach(an)];
    this.knees = [reach(put(pts(D.bones[l.knee].art), B.S, B.bind[0][1], null, knee)), reach(put(pts(D.J.knL.art), S, null, null, knee))];
    this.skirt = reach(put(pts(D.bones[l.knee].art), B.S, B.bind[0][1], null, (p) => p.y < -0.9)); // (its shin's lower end)
    // each block joint's turn on the bone that carries it (tripo.js retargets the other way)
    const on = (b, j) => SIDES.map((s, i) => T.qStand[I[(i ? 'Right' : 'Left') + b]].clone().invert().multiply(T.Wr[j + s]));
    this.on = { arm: on('Arm', 'sh'), fore: on('ForeArm', 'el'), hand: on('Hand', 'fist') };
    this.un = {};
    for (const n in this.on) this.un[n] = this.on[n].map((q) => q.clone().invert());
    this.off = { arm: SIDES.map((s) => T.Wr['sh' + s].clone().invert()), fore: SIDES.map((s) => T.Wr['el' + s].clone().invert()) };
    this.tw = Array.from({ length: T.NB }, q4);
    this.kind = T.names.map((n) => {
      const b = n.replace(/^(Left|Right)/, '');
      return [{ Hips: 0, Spine: 1 / 3, Spine1: 2 / 3, Spine2: 1, Neck: 1, Head: 1, Shoulder: 1, Arm: 'arm', ForeArm: 'fore', Hand: 'fore' }[b] ?? 0, n.startsWith('Right') ? 1 : 0];
    });
    // the forms' poses, once: places and turns of the joints that carry the others, the wheels in and out, what they roll on
    const R = h.POSE.robot, at = (j) => ({ p: vec(j.p), q: q4().setFromEuler(new THREE.Euler(...j.r)) });
    let cone = 0;
    for (let i = 1, p = pts(D.J.nose.art); i < p.length; i += 3) cone = Math.max(cone, p[i]);
    this.cone = cone;
    this.forms = {};
    for (const [f, F] of Object.entries(FOLDS)) {
      const P = h.POSE[f], o = (this.forms[f] = { road: 0, turned: !!F.turned, lift: F.lift ?? 0, y: P.hips.p[1] * S, z: P.hips.p[2] * S, rx: P.hips.r[0], hip: P.hipL.r[0], kn: P.knL.r[0], an: P.anL.r[0], aft: (Math.abs(P.knL.p[1]) + 0.4) * S, J: {}, wheels: [[], []] });
      for (const n of ['waist', 'nose', ...SIDES.flatMap((s) => ['sh' + s, 'el' + s, 'fist' + s, 'hip' + s, 'kn' + s, 'an' + s, 'bp' + s, 'bx' + s])]) o.J[n] = Object.assign(at(P[n]), { s: size(P[n].s) });
      // (from his root to the tip of the nose cone)
      o.tip = (P.hips.p[1] + P.waist.p[1] + P.nose.p[1] + cone * (P.nose.s ?? 1)) * S;
      // (plates the old fold has no way for: they are the robot's until the form is there)
      const c = Object.values(CLIPS).find((x) => x.b === f && x.fwd);
      o.own = ['bp', 'bx'].map((n) => !c?.tracks.some((t) => t.j?.includes(n + 'L')));
      for (const r of this.rolls) {
        if (!r.leg) continue;
        const w = { d: r.d, p0: vec(R[r.n].p), p1: vec(P[r.n].p), s0: size(R[r.n].s), s1: size(P[r.n].s) };
        o.wheels[r.s].push(w);
        if (F.road && w.s1.x > 0.8) o.road = Math.max(o.road, r.r * w.s1.x * S);
      }
      const keys = (K) => ({ ...K, y: free(K.y), z: free(K.z), rx: free(K.rx) });
      for (const way of ['in', 'back', 'off']) if (F[way]) (o[way] = keys(F[way])), o[way].kneel && (o[way].kneel = { ...o[way].kneel, rx: free(o[way].kneel.rx) });
      o.flip = flipped(o.in);
    }
    this.F = this.forms.truck;
    // (the plates as they lie down his back)
    this.folded = SIDES.map((s) => ['bp' + s, 'bx' + s].map((n) => Object.assign(at(R[n]), { s: size(R[n].s) })));
    this.seat = { y: 0, z: 0, rx: 0 }; // the form's own pelvis, as it is now
    this.spin = [0, 0];
    this.pitch = spring(); // the air's pitch and bank on him, eased: no attitude is set in a frame
    this.bank = spring();
    this.tilt = q4();
    this.roll = 0;
    this.up = 0; // (on two wheels: how far his leaning over lifts him)
    this.rise = spring(); // (a rocket gathers speed)
    this.alt = this.valt = 0;
    this.nod = 0; // his pelvis' pitch, the air's in it
    this.rotor = { a: 0, w: 0, a0: 0, w0: 0, end: 0, t: 9 };
    this.squat = spring();
    this.brake = spring();
    this.way = v3(); // the way he slides, in his own frame
    this.fired = 0;
    this.kick = [0, 0];
    this.dressed = '';
    this.masted = false;
    this.crest = [D.head.art, D.J.visor?.art].filter(Boolean);
  }

  /** What the drawn robot is doing it for: he goes into a form, or comes out of one. */
  get acting() {
    return this.state === 'in' || this.state === 'back';
  }

  // ---------------------------------------------------------------- where he is in it
  step(dt) {
    const h = this.h, c = h.clip;
    if (c) {
      if (c !== this.clip) (this.clip = c), this._set(c.fwd ? 'in' : 'back', c.b);
      this.u = h.clipT / c.dur;
      this.rate = h.clipRate / c.dur;
    } else {
      this.clip = null;
      if (h.mode !== 'robot') {
        if (this.state !== 'form' || this.form !== h.mode) this._set('form', h.mode);
      } else if (this.state === 'back') {
        // (he is the robot again and still getting up: until he is asked to do something, or his slide is over)
        this.u += dt * this.rate;
        this.rest += dt;
        if (this.u >= this.K.end || h.act || (this.rest > 0.05 && Math.abs(this.B.walk) > 0.4) || (this.slid && this.rest > FOLD.skid.rest)) this._set('robot', this.form);
      } else if (this.state !== 'robot') this._set('robot', this.form);
    }
    this._air(dt);
    if (!this.acting) return void (this.sunk = this.state === 'form' ? 1 : 0);
    const { K, u } = this, back = this.state === 'back', on = (w) => smooth((u - w[0]) / (w[1] - w[0]));
    if (back && this.dying) this._drop(dt);
    for (const n in PARTS) {
      if (K.to[n]) this.k[n] = back ? 1 - on(K.to[n]) : on(K.to[n]);
      if (K.x[n]) this.c[n] = back ? on(K.x[n]) : 1 - on(K.x[n]);
    }
    this.k.pelvis = (this.k.legL + this.k.legR) / 2;
    this.sunk = back ? 1 - on(K.head) : on(K.head);
    if (K.wheel) for (const g of this.legs) g.wheel = back ? 1 - on(K.wheel[SIDES[g.s]]) : on(K.wheel[SIDES[g.s]]);
    for (const g of this.legs) {
      if (!g.kneel) continue;
      const n = 'leg' + SIDES[g.s], t = u - g.kneel, { wheel: w, to: b, x, foot: f } = FOLD.stay;
      g.wheel = Math.min(g.wheel, 1 - smooth((t - w[0]) / (w[1] - w[0])));
      this.k[n] = Math.min(this.k[n], 1 - smooth((t - b[0]) / (b[1] - b[0])));
      this.c[n] = Math.max(this.c[n], smooth((t - x[0]) / (x[1] - x[0])));
      // (the foot turns onto its toes behind it)
      g.yaw = 0;
      g.pitch = mix(-PI / 2, FOLD.toes, swing((t - f[0]) / (f[1] - f[0])));
    }
  }

  get dying() {
    return this.h.game?.dragon?.state === 'dying';
  }

  /** Killed on his way back: he does not get up any more. A leg that has left the road comes down on its foot, one that lies on
   *  its wheels stays there. */
  _drop(dt) {
    const { K, u } = this, [t, low] = K.low;
    if (!this.die) {
      this.cap = u > t ? Math.max(low, from(this.seat.y, K.y, u)) : low;
      this.knelt = null;
      if (K.kneel) for (const g of this.legs) if (g.x >= 1 && u < K.legs[SIDES[g.s]][0]) (g.kneel = Math.max(u, FOLD.stay.from)), (this.knelt = g);
      this.thigh = NaN;
      if (u < FOLD.stay.from) this.die = 1; // (both ways are one yet)
    }
    this.die = Math.min(1, this.die + dt / FOLD.die);
  }

  /** How he hangs in the air and how high he is drawn. */
  _air(dt) {
    const h = this.h, F = this.F, on = this.state !== 'robot';
    if (this.state !== 'back') this.fall = 0;
    else if (!this.fall && this.dying) {
      this.fallY = Math.max(0, this.y - (this.nosed ? F.tip : 0));
      if (this.fallY > 0.05) (this.fall = Math.max(0.1, (FOLD.fall - this.u) / this.rate)), (this.fallV = this.vy), (this.fallT = 0);
    }
    const air = on && AIRY.has(this.form) && !this.nosed && !this.fall, p = toward(this.pitch, air ? fin(h.pitch) : 0, 30, dt), b = toward(this.bank, air ? fin(h.bank) : 0, 24, dt);
    this.tilt.setFromEuler(_e.set(-p, 0, b, 'YXZ'));
    _e.order = 'XYZ';
    this.roll = this.state === 'form' ? 0 : b; // (in a form his root has it)
    this.up = F.road ? (Math.abs(F.J.hipL.p.x) + 0.55) * this.S * Math.abs(Math.sin(b)) : 0;
    const alt = on ? Math.max(0, fin(h.alt)) : 0, v = dt > 1e-5 ? (alt - this.alt) / dt : this.valt;
    let y = alt;
    this.tail = 0;
    if (F.turned && this.state === 'form') {
      // the rocket gathers speed over a few frames; nose down it is longer than its root is held over the road: it comes
      // down on its tip
      const over = smooth((Math.abs(p) - 1.6) / 1.2), len = h.game?.dragon?.move?.def?.len ?? F.tip;
      if (Math.abs(p) > 1) this.rise.x = this.rise.v = 0;
      else if (dt > 1e-5) this.rise.v -= v - this.valt;
      y = Math.max(0, alt + toward(this.rise, 0, FOLD.rocket, dt)) + (F.tip - len) * over;
      this.tail = y - alt;
    } else this.rise.x = this.rise.v = 0;
    if (this.fall) {
      // (nothing carries him any more: his feet are under him by the time he is down)
      const T = this.fall, u = clamp((this.fallT += dt) / T, 0, 1), n = 1 - u;
      y = Math.max(0, this.fallY * (1 + 2 * u) * n * n + this.fallV * T * u * n * n + Math.min(5, this.fallY / T) * T * u * u * n);
    }
    this.alt = alt;
    this.valt = v;
    if (dt > 1e-5) this.vy = (y - this.y) / dt;
    this.y = y;
  }

  restart() {
    this.clip = null;
    this.state = 'robot';
    this.y = this.vy = this.fall = this.die = 0;
    for (const g of this.legs) g.kneel = 0;
    this.nosed = false;
    this.alt = this.valt = 0;
    for (const o of [this.pitch, this.bank, this.squat, this.brake, this.rise]) o.x = o.v = 0;
  }

  _set(state, form) {
    const was = this.state;
    this.state = state;
    this.form = form;
    this.F = this.forms[form] ?? this.forms.truck;
    this.nosed = state === 'back' && this.F.turned && Math.abs(this.pitch.x) > 1.2;
    this.K = state === 'in' ? this.F.in : state === 'back' && this.F.turned && !this.nosed ? this.F.off : this.F.back;
    this.skid = this.slid = this.turning = false;
    this.fresh = state === 'in';
    this.rest = this.die = 0;
    for (const g of this.legs) g.kneel = 0;
    if (state === 'in' && was === 'robot') for (const g of this.legs) g.x = 0;
    if (state === 'back' || state === 'form') {
      this.B.rest0();
      for (const g of this.legs) (g.x = g.wheel = 1), g.slide.set(0, 0, 0);
    }
    if (state === 'back') {
      // (nose down in the road he stays so: the way up is his own)
      if (this.nosed) this.pitch.x = this.pitch.v = this.bank.x = this.bank.v = 0;
      const r = this.rotor, T = FOLD.rotor;
      r.a0 = r.a;
      r.w0 = Math.max(1, r.w);
      r.end = Math.ceil((r.a0 + (r.w0 * T) / 2.6) / PI) * PI;
      r.t = 0;
    }
  }

  /** The form's own pelvis on the road: it noses down and up about the middle of its wheels, not about the front axle, and
   *  sits down on them. */
  _seat(dt) {
    const h = this.h, F = this.F, a = fin(h._lean), shot = Math.max(h._recoil[0], h._recoil[1]);
    if (shot > this.fired + 0.5) this.squat.v -= 2.2;
    this.fired = shot;
    toward(this.squat, 0, 18, dt);
    this.seat.rx = F.rx + (F.road ? a : 0);
    this.seat.z = F.z;
    this.seat.y = this.nosed ? F.tip - F.y : F.y + (this.fall ? 0 : this.y) + (F.road ? this.squat.x - Math.sin(a) * F.aft : 0);
  }

  // ---------------------------------------------------------------- his body: the drawn robot's motion
  /** Every joint's own turn and the hips' place over his root, as an attack's keys would give them. */
  pose(q, C, dt) {
    const { K, u, T, tw, B, seat, way } = this, A = K.arms, N = T.NB, back = this.state === 'back', Z = FOLD.skid;
    this._seat(dt);
    this.rx = from(seat.rx, K.rx, u);
    C.set(0, from(seat.y, K.y, u), from(seat.z, K.z, u));
    let lean = sampleKeys(K.lean, u), tilt = 0;
    if (K.dip && C.y < K.y[0][1]) {
      const [a, b, most] = FOLD.dip, k = most * smooth((this.rate - a) / (b - a)) * smooth((K.dip + 0.08 - u) / 0.08);
      C.y = mix(C.y, K.y[0][1], k);
      lean *= 1 - 0.6 * k;
    }
    const e = back ? smooth(this.die) : 0, D = e && this.knelt ? K.kneel : null;
    if (D) {
      // (over a leg that stays on the road: its foot where it is, on its toes in the end, the shin as it runs out to the robot's
      // length, the knee, the thigh)
      const g = this.knelt, L = SIDES[g.s], J = this.F.J, k = this.k['leg' + L], l1 = mix(B.L1, -J['kn' + L].p.y * this.S, k), l2 = mix(B.L2, -J['an' + L].p.y * this.S, k), t = D.thigh;
      const low = this._lie(g), up = Math.max(0, this._tuck(g, this.c['leg' + L], k) - low), shin = Math.sqrt(Math.max(0, l2 * l2 - up * up));
      this.rx = mix(this.rx, from(seat.rx, D.rx, u), e);
      _h.copy(B.rest[B.legs[g.s].hip]).lerp(_v.copy(J['hip' + L].p).multiplyScalar(this.S), k).applyAxisAngle(X, this.rx);
      if (Number.isNaN(this.thigh)) {
        this.thigh = Math.acos(clamp((C.y + _h.y - low) / l1, 0, 1));
        this.tailZ = C.z + _h.z - Math.sin(this.thigh) * l1 - shin;
        this.since = Math.max(t.from, u);
      }
      const a = mix(this.thigh, Math.min(this.thigh, t.at), swing((u - this.since) / (t.to - t.from)));
      C.y = mix(C.y, low + Math.cos(a) * l1 - _h.y, e);
      C.z = mix(C.z, this.tailZ + roll(clamp(g.pitch, 0, 1.2)).z + shin + Math.sin(a) * l1 - _h.z, e);
      lean = mix(lean, sampleKeys(D.lean, u), e);
    } else if (e && u > K.low[0]) {
      C.y = mix(C.y, Math.min(C.y, this.cap), e);
      lean = mix(lean, Math.max(lean, K.low[2]), e);
    }
    if (this.fall) C.y += this.y;
    // sliding out of a run on wheels he stays low, his weight back off the way he goes
    const v = Math.hypot(B.vx, B.vz), slow = back && this.F.road && this.h.clip ? smooth(v / Z.at) : 0;
    // (and when that stops he goes on a little, over the leg ahead)
    if (this.brake.x > 0.4 && this.slid && !this.h.clip && this.rest <= dt) this.brake.v -= Z.kick;
    toward(this.brake, slow, slow > this.brake.x ? Z.w : Z.w * 0.7, dt);
    if (v > Z.at * 0.4) B.inWay(_v.set(B.vx / v, 0, B.vz / v), way);
    if (back && this.h.clip && v > 3 && u > 0.5) this.slid = true;
    const s = this.brake.x * smooth((u - 0.4) / 0.4) * (D ? 1 - e : 1);
    if (Math.abs(s) > 1e-3) {
      C.y += Math.min(0, Z.low - C.y) * s;
      C.x -= Z.back * s * way.x;
      C.z -= Z.back * s * way.z;
      lean -= Z.lean * s * way.z;
      tilt = Z.lean * s * way.x;
    }
    this.nod = this.rx - this.pitch.x;
    C.y -= this.y;
    C.applyQuaternion(this.tilt).y += this.y + this.up;
    let swingA = sampleKeys(A.swing, u), out = sampleKeys(A.out, u) + Z.arms * s, bend = sampleKeys(A.bend, u);
    if (D) (swingA = mix(swingA, sampleKeys(D.arms.swing, u), e)), (out = mix(out, sampleKeys(D.arms.out, u), e)), (bend = mix(bend, sampleKeys(D.arms.bend, u), e));
    for (let i = 0; i < N; i++) {
      const [k, r] = this.kind[i];
      if (typeof k === 'number') tw[i].setFromEuler(_e.set(mix(this.rx, lean, k), 0, tilt * k));
      else {
        // (the arms are keyed as the block rig's shoulder and elbow; coming up they go apart, one ahead and one back)
        tw[i].setFromEuler(_e.set(lean, 0, tilt)).multiply(_qs.setFromEuler(_e.set(swingA * (K.apart && r ? mix(-K.apart, 1, D ? e : 0) : 1), 0, (r ? -1 : 1) * (0.2 + out))));
        if (k === 'fore') tw[i].multiply(_qe.setFromAxisAngle(X, -0.15 + bend));
        tw[i].multiply(this.off[k][r]);
      }
      tw[i].premultiply(this.tilt).multiply(T.qStand[i]);
      const p = T.parentI[i];
      q[i].copy(p >= 0 ? _q.copy(tw[p]).invert().multiply(tw[i]) : tw[i]);
    }
  }

  // ---------------------------------------------------------------- his legs
  /** Into a form one leg goes first, the one that is behind, and his weight is on the other: if that is in the air (he runs, he
   *  walks) it comes down at once. */
  _bear() {
    const B = this.B, [L, R] = B.feet.list, l = L.mode !== 'down', r = R.mode !== 'down', z = B.in(R.b, _v).z - B.in(L.b, _v).z;
    // (of one on the road and one in the air, that has to be well ahead to be the one that holds him)
    const flip = z > (l === r ? (l ? 0 : FOLD.behind) : l ? -FOLD.ahead : FOLD.ahead), f = flip ? R : L;
    this.fresh = false;
    this.K = flip ? this.F.flip : this.F.in;
    this.bears = f.mode !== 'down' ? f : null;
    if (this.bears) B.feet.hold(f);
  }

  /** Where his feet are: on the road, on their way, or (their wheels on it) out of it. */
  feet(dt) {
    if (this.fresh) this._bear();
    const B = this.B, F = B.feet, { K, u } = this, back = this.state === 'back', Z = FOLD.skid, road = this.F.road, v = Math.hypot(B.rvx, B.rvz);
    const drag = v > Z.from && !this.die; // (killed, his feet stay where they come down, however far his body goes on)
    const end = road ? -PI / 2 : wrap(this.nod + this.F.hip + this.F.kn + this.F.an); // (the foot's pitch in the form)
    let skid = false;
    for (const g of this.legs) {
      const f = F.list[g.s], [a, b] = K.legs[SIDES[g.s]];
      if (g.kneel) {
        this._kneel(g, f, dt);
        if (v > 1) skid = true;
        continue;
      }
      if (back) {
        const t = K.foot[SIDES[g.s]];
        if (u < b || (!road && f.mode === 'fold' && u < b + 0.2 && this._gap(g) > (B.L1 + B.L2) * FOLD.land[0] - FOLD.land[1])) {
          const s = this.brake.x, w = Z.foot[SIDES[g.s]];
          g.spot.set(t[0] + (w[0] + w[1] * this.way.x) * s, 0, t[1] + w[1] * s * this.way.z);
          g.turn = t[2];
          f.mode = 'fold';
          g.x = 1 - clamp((u - a) / (b - a), 0, 1);
          // (it comes over its spot, then down onto it)
          g.at.set(g.spot.x, FOOT.ankle + (road ? 0 : FOLD.drop * smooth(g.x / 0.32)), g.spot.z);
          B.outWay(g.ax.set(Math.cos(g.turn / 2), 0, -Math.sin(g.turn / 2)), f.ax);
          g.yaw = g.turn * (1 - swing(g.x));
          g.pitch = end * swing((g.x - 0.06) / 0.94) + (road ? 0 : 0.3 * bump(g.x, 0, 0.2, 0.55));
          continue;
        }
        g.x = 0;
        if (f.mode === 'fold') {
          // its foot is down: it goes with him as long as he slides, and runs out when he stops
          f.mode = 'down';
          f.since = f.phi = 0;
          f.rr.set(0, 0, 0);
          f.shown = null;
          g.slide.set(0, 0, 0);
          this._place(g, f);
          f.was.copy(f.b);
          skid = v > 1;
          B.step(1.2);
        } else if (this.h.clip && drag) {
          _v.copy(f.b);
          this._place(g, f);
          g.slide.subVectors(f.b, _v).multiplyScalar(1 / Math.max(dt, 1e-3)).clampLength(0, 24);
          skid = true;
        } else if (g.slide.lengthSq() > 0.02) {
          g.slide.multiplyScalar(Math.exp(-dt * Z.stop));
          f.b.addScaledVector(g.slide, dt);
          skid = true;
        }
        F._stay(f, dt, 0);
        continue;
      }
      if (f === this.bears) {
        if (f.mode === 'step' && u < a + (K.trail ?? 0)) {
          g.x = 0;
          F._step(f, dt);
          continue;
        }
        this.bears = null;
      }
      // (off the road when its leg is out of length, pushing off; at `a` at the latest)
      const gap = f.mode === 'down' ? this._gap(g, f) : 0, late = gap && K.trail && a > 0.1 ? K.trail * Math.max(smooth((_h.z - _v.z - 0.1) / 0.6), smooth((2.2 - this.rate) / 0.6)) : 0;
      if (f.mode === 'down' && u < a + late && (road || u < a - 0.1 || gap < (B.L1 + B.L2) * FOLD.off[0] - FOLD.off[1])) {
        g.x = 0;
        F._stay(f, dt, road ? this._heel() : 0);
        continue;
      }
      if (f.mode !== 'fold') this._leave(g, f);
      const x = (g.x = clamp((u - g.from) / Math.max(0.1, b - g.from), 0, 1));
      const yaw = wrap(g.yaw0 - B.yaw);
      g.yaw = yaw * (1 - swing(x));
      if (g.go.y < 0 && g.up.y + g.go.y * dt < FOLD.clear) g.go.y = 0; // (on its way down as he folds: it does not go into the road)
      B.in(g.up.addScaledVector(g.go, dt), g.at);
      g.go.multiplyScalar(Math.exp(-12 * dt));
      if (road) g.pitch = g.phi * (1 - swing(x * 1.6)) + FOLD.heel * smooth(x / 0.34) * smooth((0.66 - x) / 0.36) + end * swing((x - 0.3) / 0.7);
      else {
        // (his leg runs out: the heel comes up, the toes leave last)
        g.at.y += FOOT.ankle;
        g.tip = mix(FOLD.tiptoe * smooth((this._gap(g) - (B.L1 + B.L2) * FOLD.off[0] + FOLD.off[1]) / 0.6), g.tip, Math.exp(-FOLD.tips * dt));
        g.pitch = mix(Math.min(1.2, g.phi + g.tip), end, swing((x - 0.15) / 0.85));
      }
      // (it goes up over its ball, and leaves the road from there)
      const o = roll(clamp(g.pitch, 0, 1.2));
      g.at.x += Math.sin(yaw) * o.z;
      g.at.z += Math.cos(yaw) * o.z;
      g.at.y = g.up.y + o.y;
      B.outWay(g.ax, f.ax);
    }
    this.skid = skid;
  }

  /** A leg that stays on its knee: once its foot is on its toes it stands on them. */
  _kneel(g, f, dt) {
    const B = this.B;
    if (this.u - g.kneel < FOLD.stay.foot[1]) return void (f.mode = 'fold');
    if (f.mode === 'fold') {
      const o = roll(FOLD.toes);
      f.mode = 'down';
      g.x = f.since = 0;
      f.phi = FOLD.toes;
      f.shown = null;
      f.rr.set(0, 0, 0);
      f.b.set(f.k.x - Math.sin(f.yaw) * o.z, 0, f.k.z - Math.cos(f.yaw) * o.z);
      f.was.copy(f.b);
      B.outWay(X, f.ax);
    }
    B.feet._stay(f, dt, FOLD.toes);
  }

  /** How far a foot's ankle is from its hip joint: on its way down (`g.at`), or standing (`f`). */
  _gap(g, f) {
    const B = this.B;
    _h.copy(B.rest[B.legs[g.s].hip]).applyQuaternion(B.q[0]).add(B.hip);
    if (f) B.in(f.k, _v);
    else _v.copy(g.at);
    return _v.distanceTo(_h);
  }

  /** (after `_gap`) How far the heel of the foot he stands on comes up: his shin leans over a flat one as far as `flat`. */
  _heel() {
    const { L1, L2 } = this.B, y = _h.y - _v.y, z = _h.z - _v.z;
    return clamp(Math.atan2(z, y) + Math.acos(Math.min(1, Math.hypot(y, z) / (L1 + L2))) - FOLD.flat, 0, FOLD.toes);
  }

  _place(g, f) {
    this.B.out(g.spot, f.b);
    f.b.y = 0;
    f.yaw = this.B.yaw + g.turn;
  }

  /** The foot leaves the road (or the way it was on through the air). */
  _leave(g, f) {
    const B = this.B;
    if (f.mode === 'down') g.go.set(0, 0, 0);
    else g.go.copy(f.v).clampLength(0, 9);
    B.feet._off(f);
    f.mode = 'fold';
    g.from = this.u;
    g.up.copy(f.b);
    g.phi = f.phi;
    g.tip = 0;
    g.yaw0 = f.yaw;
    B.inWay(f.ax, g.ax);
  }

  /** Two bones from H to A: where the knee is. A comes in where it is farther than `max`, the last `ease` of the way softly. */
  _bend(H, A, L1, L2, ax, K, max, ease) {
    _d.subVectors(A, H);
    let D = _d.length();
    const near = max - ease;
    if (D > near) D = ease > 1e-3 ? near + ease * (1 - Math.exp((near - D) / ease)) : max;
    D = Math.max(D, Math.abs(L1 - L2) + 0.02);
    _d.normalize();
    A.copy(H).addScaledVector(_d, D);
    _n.copy(ax).addScaledVector(_d, -ax.dot(_d)).normalize();
    _f.crossVectors(_d, _n);
    const x = clamp((L1 * L1 - L2 * L2 + D * D) / (2 * D), -L1, L1);
    K.copy(H).addScaledVector(_d, x).addScaledVector(_f, Math.sqrt(Math.max(0, L1 * L1 - x * x)));
  }

  /** How far a foot (`T` the soles) or a knee reaches under its joint at pitch p, of the plates that show (`bent`: the robot's
   *  toes still flat on the road, as `limb` has them). */
  _need(T, p, c, k, bent = 0) {
    const v = mix(1, 0.4, smooth((c - 0.35) / 0.65)), cos = Math.cos(p), robot = mix(0.5, 1, smooth(c / 0.65)) * smooth(c / 0.16), block = mix(v, 1, cos * cos) * smooth((1 - c) / 0.16), own = under(T[0], p);
    return Math.max((bent > 0 ? mix(own, Math.min(own, roll(clamp(p, 0, 1.2)).y), bent) : own) * robot, mix(under(T[1], p), under(T[T.length - 1], p), k) * block);
  }

  /** ... and under the ankle of a leg that stays on its knee: the foot turns over onto its toes clear of the road. */
  _tuck(g, c, k) {
    return this._need(this.soles, g.pitch, c, k, smooth(g.pitch / 0.4)) + FOLD.clear * bump(g.pitch, -1.3, 0, 0.4);
  }

  /** A leg from its hip joint H, `L1` and `L2` long: its knee, its ankle and its hinge into `o` (his body's frame). On its foot
   *  the ankle says where it is (`g.at`), on its wheels the shin lies on the road; from the one to the other its shin and then
   *  its thigh turn over, clear of the road. */
  leg(g, H, L1, L2, o) {
    const x = g.x, F = this.F, n = 'leg' + SIDES[g.s], c = this.state === 'form' ? 0 : this.c[n], k = this.k[n];
    o.a.copy(g.at);
    const near = smooth(x / 0.16) * smooth((1 - x) / 0.16), back = this.state === 'back';
    const need = x <= 0 ? 0 : g.kneel ? this._tuck(g, c, k) : this._need(this.soles, g.pitch, c, k, !back && g.pitch > 0 ? smooth((0.4 - x) / 0.3) : 0) + FOLD.clear * smooth(x / 0.07) * smooth((1 - x) / 0.16);
    // (coming down it goes for a place that far over the road: with the shin upright, turning that alone would throw the foot back)
    if (back && F.road && o.a.y < need) o.a.y = need;
    // (off the road his leg runs out of its length softly; coming down to it the foot feels for it)
    const E = F.road ? FOLD.on : this.state === 'in' ? FOLD.off : FOLD.land;
    this._bend(H, o.a, L1, L2, g.ax, o.k, (L1 + L2) * E[0], E[1]);
    if (x <= 0) return void o.x.copy(g.ax);
    if (this.K?.under && this.state !== 'form') {
      // (drawn in under him, or out from there: the foot goes along over the road, the knee gives as far as his hips are too low)
      const e = smooth(x);
      o.x.copy(g.ax).lerp(X, e).normalize();
      const y = this.y * e + this._need(this.soles, g.pitch, c, k) + FOLD.clear * bump(x, 0, 0.35, 1), high = back ? 0 : Math.max(0, g.at.y - y);
      o.a.copy(g.at).lerp(_v.set(H.x, 0, H.z), e).y = y + high * (1 - smooth(x / 0.6)); // (off the road already it comes down on its way)
      return this._bend(H, o.a, L1, L2, o.x, o.k, L1 + L2, 0.05);
    }
    _d.subVectors(o.k, H).normalize();
    _f.subVectors(o.a, o.k).normalize();
    let th = pitchOf(_d), be = spreadOf(_d), si = pitchOf(_f), bs = spreadOf(_f);
    const et = smooth((x - FOLD.thigh) / (1 - FOLD.thigh)), es = this.K?.slow ? smooth(x * 1.06) : swing(x * FOLD.shin);
    let tw = this.nod + F.hip, sw = tw + F.kn;
    if (F.road) {
      const low = this._lie(g);
      // (as far back as his hips are too low for the thigh to stand on it; it begins before they are, or the knee would leap back)
      const a = 1 - (H.y - low) / L1, e = FOLD.sit * smooth((1 - x) / 0.35);
      tw = Math.acos(clamp(1 - (a + Math.sqrt(a * a + e * e)) / 2, -1, 1));
      sw = PI / 2;
    }
    th = mix(th, tw, et);
    be *= 1 - et;
    si = mix(si, sw, es);
    bs *= 1 - es;
    this._way(o.k, th, be, F.road ? 0 : this.roll * et).multiplyScalar(L1).add(H);
    // the knee over the road (the thigh runs into its sleeve), then the foot: the shin turns up as far as it takes
    o.k.y = over(o.k.y, this._need(this.knees, si, c, k) + FOLD.clear * near, 0.5 * near);
    const r = L2 * Math.cos(bs);
    if (o.k.y - need < r) si = over(si, Math.acos(clamp((o.k.y - need) / r, -0.6, 1)), 0.3 * near);
    this._way(o.a, si, bs, F.road ? 0 : this.roll * es).multiplyScalar(L2).add(o.k);
    o.x.copy(g.ax).lerp(_v.set(Math.cos(this.roll), Math.sin(this.roll), 0), swing(x)).normalize();
  }

  /** On its wheels: how high the shin lies on the road, flat, as they carry it (leaning over, the one side higher than the other). */
  _lie(g) {
    const n = 'leg' + SIDES[g.s], c = this.state === 'form' ? 0 : this.c[n], k = this.k[n], side = this.roll ? this.up + this.F.J['hip' + SIDES[g.s]].p.x * this.S * Math.sin(this.roll) : 0;
    const flat = g.x < 1 || g.wheel < 1 ? Math.max(this._need(this.knees, PI / 2, c, k), this._need(this.soles, -PI / 2, c, k)) : 0;
    return Math.max(flat, this.F.road * mix(FOLD.wheel0, 1, g.wheel) + side);
  }

  /** A bone's way down from its pitch, its spread and the bank on it. */
  _way(out, p, s, roll) {
    const x = Math.sin(s), y = -Math.cos(s) * Math.cos(p), c = Math.cos(roll), n = Math.sin(roll);
    return out.set(x * c - y * n, x * n + y * c, -Math.cos(s) * Math.sin(p));
  }

  /** Where a leg hangs and how long it is, on its way from the robot's build to the form's: the hip joint (his body's frame) and
   *  its two lengths into `out`. Both sets of plates are on this one leg. */
  _build(g, out) {
    const { B, F, S } = this, L = SIDES[g.s], k = this.k['leg' + L], J = F.J;
    out.H.copy(B.rest[B.legs[g.s].hip]).lerp(_v.copy(J['hip' + L].p).multiplyScalar(S), k).applyQuaternion(B.W[0]).add(B.P[0]);
    out.l1 = mix(B.L1, -J['kn' + L].p.y * S, k);
    out.l2 = mix(B.L2, -J['an' + L].p.y * S, k);
    return out;
  }

  /** A foot's own turn in his body's frame (in the form it leans over with him). */
  _sole(g, out) {
    return out.setFromAxisAngle(Z, this.roll * swing(g.x)).multiply(_q.setFromAxisAngle(Y, g.yaw)).multiply(_q.setFromAxisAngle(X, g.pitch));
  }

  /** The drawn robot's leg while it is not on its foot (drawnRobot.js `_legs`). */
  limb(f) {
    const B = this.B, { P, W } = B, l = B.legs[f.s], g = this.legs[f.s], N = this.D.bones, o = this._build(g, _b), H = P[l.hip].copy(o.H);
    this.leg(g, H, o.l1, o.l2, _o);
    P[l.knee].copy(_o.k);
    P[l.foot].copy(_o.a);
    if (N[l.hip].art) N[l.hip].art.stretch = _o.k.distanceTo(H) / B.L1;
    if (N[l.knee].art) N[l.knee].art.stretch = _o.a.distanceTo(_o.k) / B.L2;
    W[l.hip].copy(B._frame(_o.x, _d.subVectors(_o.k, H).normalize(), _q)).multiply(B.bind[f.s][0]);
    W[l.knee].copy(B._frame(_o.x, _d.subVectors(_o.a, _o.k).normalize(), _q)).multiply(B.bind[f.s][1]);
    this._sole(g, W[l.foot]).multiply(_q.setFromAxisAngle(Y, -f.out));
    // (pushing off, the toes are flat on the road until they leave it)
    const lift = _o.a.y - FOOT.ankle - roll(clamp(g.pitch, 0, 1.2)).y;
    f.toe.slerp(_q.setFromAxisAngle(_v.set(Math.cos(f.out), 0, -Math.sin(f.out)), -clamp(g.pitch, 0, g.kneel ? 1.2 : 1) * (g.kneel ? 1 : smooth(1 - lift / 0.3))), g.kneel ? 1 : 0.6);
    W[l.toe].copy(W[l.foot]).multiply(f.toe);
    P[l.toe].copy(B.rest[l.toe]).applyQuaternion(W[l.foot]).add(_o.a);
    // (where it would stand, for whoever takes it from here)
    B.out(_o.a, f.k);
    f.q.setFromAxisAngle(Y, B.yaw).multiply(W[l.foot]);
    f.b.set(f.k.x, Math.max(0, f.k.y - FOOT.ankle), f.k.z);
    f.yaw = B.yaw + g.yaw;
    f.phi = clamp(g.pitch, -1, 1.2);
  }

  /** The robot's shins hang over its heels: lying back, their skirts slide up the leg as far as the road is in the way. */
  hems() {
    const B = this.B, { P, W } = B;
    for (const l of B.legs) {
      const a = this.D.bones[l.knee].art;
      if (!a) continue;
      _q.copy(W[l.knee]).multiply(_q2.copy(B.bind[0][1]).invert());
      const up = 1 - 2 * (_q.x * _q.x + _q.z * _q.z), lack = under(this.skirt, Math.atan2(-2 * (_q.y * _q.z - _q.x * _q.w), up)) + FOLD.hem - P[l.knee].y;
      if (lack > 0) a.position.copy(B.rest[l.foot]).normalize().multiplyScalar(-Math.min(0.32, lack / Math.max(0.35, up)) / B.S);
      else a.position.set(0, 0, 0);
    }
  }

  // ---------------------------------------------------------------- the block rig, and what shows
  update(dt) {
    const D = this.D, s = this.state;
    D.robot.visible = s !== 'form';
    D.block.visible = s !== 'robot';
    if (s !== 'robot') {
      this._wheels(dt);
      this._blades(dt);
      for (let i = 0; i < 2; i++) this.kick[i] *= Math.exp(-FOLD.kick * dt);
      if (s === 'form') this._ride(dt);
      else this._block();
    }
    if (s !== 'robot' || this.dressed !== s) this._dress();
    this._mast();
    this.dressed = s;
  }

  /** His wheels run with the road under them, in the folds as in the forms. */
  _wheels(dt) {
    const h = this.h, half = this.form === 'tank' ? 1.9 : 1.4;
    for (let s = 0; s < 2; s++) this.spin[s] += ((fin(h.speed) - this.B.vyaw * (s ? -half : half) * this.S) * dt) / (0.8 * this.S);
    for (const r of this.rolls) if (!r.belt) r.d.rotation.x = this.spin[r.own.userData.side];
  }

  /** The helicopter's blades turn as they do; out of it they stop square before they fold down his back. */
  _blades(dt) {
    const h = this.h, r = this.rotor, w = this.state === 'back' && this.K.blades;
    if (!w) return void ((r.w = fin(h._rotorW)), (r.a = fin(h._rotorA)));
    r.t += dt;
    const T = FOLD.rotor, x = clamp(r.t / T, 0, 1), a = r.a0 + (r.end - r.a0) * x * x * (3 - 2 * x) + r.w0 * T * x * (1 - x) * (1 - x), F = this.F.J, J = this.D.J, over = Math.round(r.end / PI) % 2 !== 0;
    const k = smooth((this.u - w[0]) / (w[1] - w[0])), kx = smooth((this.u - w[0] + 0.05) / ((w[1] - w[0]) * 0.8));
    _q.setFromAxisAngle(Z, a);
    for (let s = 0; s < 2; s++) {
      // (stopped half a turn round, each blade folds to the other's side)
      const L = SIDES[s], to = this.folded[over ? 1 - s : s], b = J['bp' + L], x = J['bx' + L];
      b.position.copy(F['bp' + L].p).sub(HUB).applyQuaternion(_q).add(HUB).lerp(to[0].p, k);
      b.quaternion.copy(_q).multiply(F['bp' + L].q).slerp(to[0].q, k);
      x.position.copy(F['bx' + L].p).lerp(to[1].p, kx);
      x.quaternion.copy(F['bx' + L].q).slerp(to[1].q, kx);
    }
  }

  /** The helicopter's rotor stands on a mast: the neck, idle in the chest, goes out of his back as far as the hub does. */
  _mast() {
    const J = this.D.J, N = J.neck, a = N.art, on = this.state !== 'robot' && this.form === 'heli', M = FOLD.mast;
    if (!on) {
      if (this.masted) a.position.set(0, 0, 0), a.quaternion.identity();
      this.masted = false;
      return;
    }
    this.masted = true;
    _v.addVectors(J.bpL.position, J.bpR.position).multiplyScalar(0.5);
    const len = M.from - M.hub - _v.z;
    a.visible = len > 0.04;
    if (!a.visible) return;
    // (the neck is a cylinder .42 long, its middle .15 over its joint)
    a.scale.set(M.w, len / 0.42, M.w);
    _q.copy(N.quaternion).invert();
    a.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(X, -PI / 2));
    a.position.set(_v.x, _v.y, M.from - len / 2 + (0.15 * len) / 0.42).sub(N.position).applyQuaternion(_q);
  }

  /** The block rig's root: his own as it is drawn; in a form with the air's pitch and bank on it (in a fold his pelvis has them). */
  _root() {
    const B = this.B, form = this.state === 'form';
    _q.setFromAxisAngle(Y, B.yaw);
    if (form) _q.multiply(this.tilt);
    this.D.block.matrix.compose(_v.set(B.x, this.y + (form ? this.up : 0), B.z), _q, _d.setScalar(this.S));
  }

  /** In a form: his own pose of it, on the road. */
  _ride(dt) {
    const J = this.D.J, F = this.F, B = this.B;
    this._seat(dt);
    this._root();
    if (!F.road) return;
    if (F.lift) for (const s of SIDES) J['bp' + s].position.z += F.lift;
    for (let s = 0; s < 2; s++) this.kick[s] = this.form === 'tank' ? J['bar' + SIDES[s]].position.y : 0;
    // (the fight's own copy has the pelvis' lean about the front axle and the shins in the road: these are on it)
    B.P[0].set(0, this.seat.y + J.hips.position.y * this.S - F.y, this.seat.z);
    B.W[0].setFromAxisAngle(X, this.seat.rx);
    for (const n in PARTS) this.k[n] = 1;
    for (const g of this.legs) (g.x = g.wheel = 1), (g.pitch = -PI / 2), (g.yaw = 0), g.ax.set(1, 0, 0), this._leg(g);
    this._hips();
    this._fk();
    this._grip();
  }

  _hips() {
    const { P, W } = this.B, H = this.D.J.hips;
    H.position.set(P[0].x, P[0].y - this.y, P[0].z).divideScalar(this.S);
    H.quaternion.copy(W[0]);
    H.scale.setScalar(1);
  }

  /** The joints' places in the world, before the frame's own pass (the plates are left to that). */
  _fk() {
    const D = this.D;
    D.block.matrixWorld.copy(D.block.matrix);
    for (const d of D.nodes) {
      d.updateMatrix();
      d.matrixWorld.multiplyMatrices(d.parent.matrixWorld, d.matrix);
    }
  }

  /** What carries him is on the road: a wheel gives in its arch, up as far as it takes, down a little. */
  _grip() {
    const S = this.S, hang = FOLD.hang;
    for (const r of this.rolls) {
      const s = r.d.scale.x, e = r.d.matrixWorld.elements;
      if (r.leg && this.legs[r.s].x < 0.98) continue;
      const ay = Math.min(1, Math.abs(e[1]) / (S * s)), y = e[13] - S * s * (r.belt ? r.r : r.r * Math.sqrt(1 - ay * ay) + r.w * ay);
      const dy = y < 0 ? -y : -y * smooth((2 * hang - y) / hang);
      if (Math.abs(dy) < 1e-4) continue;
      const m = _m.copy(r.d.parent.matrixWorld).invert().elements;
      r.d.position.x += m[4] * dy;
      r.d.position.y += m[5] * dy;
      r.d.position.z += m[6] * dy;
    }
  }

  /** On the way: the robot's build gives way to the form's, joint by joint. */
  _block() {
    const D = this.D, B = this.B, J = D.J, { W, P } = B, { k, S } = this, I = this.T.index, F = this.F;
    this._root();
    this._hips();
    // the trunk
    const hi = _qs.copy(W[0]).invert(), sp = I.Spine, st = mix(FOLD.trunk, 1, k.trunk);
    _v.subVectors(P[sp], P[0]).applyQuaternion(hi).divideScalar(S);
    this._mix(J.waist, _v, _q.copy(hi).multiply(W[I.Spine2]), F.J.waist, k.trunk);
    J.waist.art.stretch = st;
    for (let i = 0; i < 2; i++) if (F.own[i]) for (let s = 0; s < 2; s++) {
      const o = this.folded[s][i], n = BACK[i] + SIDES[s];
      this._mix(J[n], o.p, o.q, F.J[n], k.trunk);
      J[n].scale.lerpVectors(o.s, F.J[n].s, k.trunk);
    }
    if (F.lift) for (const s of SIDES) J['bp' + s].position.z += F.lift * k.trunk;
    // (the tank's barrels come forward out of their last shot as they go in)
    if (this.form === 'tank') for (let s = 0; s < 2; s++) J['bar' + SIDES[s]].position.y += this.kick[s];
    for (const n of ['glass', 'nose', 'neck', 'bpL', 'bpR']) {
      J[n].position.y *= st;
      if (n !== 'neck') J[n].scale.y *= st;
    }
    if (this.K.cone) this._cone(st);
    // the arms, on the trunk
    const wi = _qs.copy(W[I.Spine2]).invert();
    for (let s = 0; s < 2; s++) {
      const L = SIDES[s], a = B.arms[s], ka = k['arm' + L];
      _v.subVectors(P[a.arm], P[sp]).applyQuaternion(wi).divideScalar(S);
      _qe.copy(W[a.arm]).multiply(this.on.arm[s]);
      this._mix(J['sh' + L], _v, _q.copy(wi).multiply(_qe), F.J['sh' + L], ka);
      _q2.copy(W[a.fore]).multiply(this.on.fore[s]);
      this._mix(J['el' + L], _v.set(0, -a.l1 / S, 0), _q.copy(_qe).invert().multiply(_q2), F.J['el' + L], ka);
      _qe.copy(W[a.hand]).multiply(this.on.hand[s]);
      this._mix(J['fist' + L], _v.set(0, -a.l2 / S, 0), _q.copy(_q2).invert().multiply(_qe), F.J['fist' + L], ka);
      if (ka > 0 && this.c['arm' + L] > 0.03) this._arm(s);
    }
    // the legs, each on its own foot or its own wheels
    for (const g of this.legs) {
      const f = B.feet.list[g.s];
      if (f.mode !== 'fold') B.in(f.k, g.at), B.inWay(f.ax, g.ax), (g.x = 0), (g.yaw = f.yaw - B.yaw), (g.pitch = f.phi);
      this._leg(g);
    }
    this.turning = true;
    this._fk();
    if (F.road) this._grip();
  }

  /** Nose down in the road he stands on his cone: its tip stays there and it slides into his chest as he comes down. */
  _cone(st) {
    const { S, K } = this, B = this.B, w = this.D.J.waist, n = this.D.J.nose, f = this.F.J.nose, full = f.s.y;
    n.position.copy(f.p);
    n.position.y *= st;
    _q3.copy(B.W[0]).multiply(w.quaternion);
    const y = _v.copy(n.position).applyQuaternion(w.quaternion).add(w.position).multiplyScalar(S).applyQuaternion(B.W[0]).y + B.P[0].y, a = -_h.set(0, 1, 0).applyQuaternion(_q3).y;
    const k = clamp(y / Math.max(0.2, a) / (this.cone * S), 0, full) * (1 - smooth((this.u - K.cone[0]) / (K.cone[1] - K.cone[0])));
    n.quaternion.identity();
    n.scale.set(full * mix(0.6, 1, k / full), Math.max(k, 0.01), full * mix(0.6, 1, k / full));
  }

  /** A leg of the block rig: the same leg as his, its lengths going over to the form's. */
  _leg(g) {
    const { D, B, F, S } = this, J = D.J, L = SIDES[g.s], k = this.k['leg' + L], W = B.W, H = J['hip' + L], N = J['kn' + L], A = J['an' + L], fk = F.J['kn' + L], fa = F.J['an' + L], o = this._build(g, _b);
    H.position.copy(B.rest[B.legs[g.s].hip]).divideScalar(S).lerp(F.J['hip' + L].p, k);
    _h.copy(o.H);
    this.leg(g, _h, o.l1, o.l2, _o);
    const l1 = _v.subVectors(_o.k, _h).length() / S, l2 = _d.subVectors(_o.a, _o.k).length() / S;
    B._frame(_o.x, _v.normalize(), _qe);
    B._frame(_o.x, _d.normalize(), _q2);
    H.quaternion.copy(W[0]).invert().multiply(_qe);
    N.position.set(0, -l1, 0);
    N.quaternion.copy(_qe).invert().multiply(_q2);
    A.position.set(0, -l2, 0);
    A.quaternion.copy(_q2).invert().multiply(this._sole(g, _qe));
    H.art.stretch = l1 / mix(1.35, -fk.p.y, k);
    N.art.stretch = l2 / mix(1.5, -fa.p.y, k);
    A.art.stretch = mix(FOLD.foot, 1, k);
    for (const w of F.wheels[g.s]) w.d.position.lerpVectors(w.p0, w.p1, g.wheel), w.d.scale.lerpVectors(w.s0, w.s1, g.wheel);
  }

  /** The robot's arm on the block rig's joints: the two sets of plates go over on one arm. */
  _arm(s) {
    const { D, B, S } = this, J = D.J, L = SIDES[s], a = B.arms[s], up = B.par[a.arm], b = D.bones;
    // (the waist's turn and place in his body's frame, then down the arm)
    _q3.copy(B.W[0]).multiply(J.waist.quaternion);
    _h.copy(J.waist.position).multiplyScalar(S).applyQuaternion(B.W[0]).add(B.P[0]);
    let was = B.W[up], at = B.P[up];
    for (const [n, bone, turn] of CHAIN) {
      const j = J[n + L], i = a[bone];
      _h.add(_v.copy(j.position).multiplyScalar(S).applyQuaternion(_q3));
      _q3.multiply(j.quaternion);
      b[i].position.subVectors(_h, at).applyQuaternion(_q4.copy(was).invert()).divideScalar(B.S);
      B.W[i].copy(_q3).multiply(this.un[turn][s]);
      b[i].quaternion.copy(_q4).multiply(B.W[i]);
      was = B.W[i];
      at = B.P[i].copy(_h);
    }
  }

  /** A joint between the robot's place for it and the form's. It keeps to the way round it set out on: a forearm that swings as
   *  he folds can be half a turn from its place in the form, and there the shorter way changes sides from one frame to the next. */
  _mix(o, p, q, f, k) {
    o.position.copy(p).lerp(f.p, k);
    const a = (o.from ??= q4()), c = q.dot(this.turning ? a : f.q) < 0 ? -1 : 1;
    arc(o.quaternion, a.set(q.x * c, q.y * c, q.z * c, q.w * c), f.q, k);
  }

  /** Which plates show: the robot's draw in under the vehicle's, or come out from under them. */
  _dress() {
    const D = this.D, s = this.state, B = this.B;
    for (const n in PARTS) {
      const c = s === 'robot' ? 1 : s === 'form' ? 0 : n === 'head' ? 1 : this.c[n], [bones, plates] = this.plates[n];
      const w = mix(0.5, 1, smooth(c / 0.65)), v = mix(1, 0.4, smooth((c - 0.35) / 0.65));
      for (const a of bones) (a.visible = c > 0.03), a.scale.set(w, mix(w, 1, 0.6) * a.stretch, w), (a.stretch = 1);
      for (const a of plates) (a.visible = c < 0.97), a.scale.set(v, a.stretch, v), (a.stretch = 1);
    }
    // (the block rig's own head is for its forms: on the way the robot's is the one that goes in and comes out)
    if (s !== 'form') for (const a of this.crest) a.visible = false;
    // the head goes down into the chest, and comes up out of it
    if (s !== 'robot' && this.sunk > 0) {
      const k = this.sunk;
      D.bones[this.T.index.Neck].position.y -= (k * 0.7) / B.S;
      for (const a of this.plates.head[0]) (a.visible = k < 0.96), a.scale.setScalar(mix(1, 0.4, smooth(k * 1.3 - 0.3)));
    }
  }
}
