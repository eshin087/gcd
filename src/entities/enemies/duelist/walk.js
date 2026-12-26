import { P, to3, dirLerp } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, lerp, smoothstep, damp, wrapAngle, TAU } from '../../../core/math.js';

// HOW A DUELIST GOES (`?anatomy=walk`, `stand`; ADR-boss-anatomy): the pose of his footwork, for the animator he is drawn with
// (drawnAnim.js). poses.js duelLoco is what it replaces: there his guard was laid over the hero's gait by how fast he went
// (40 % of it at a walk), so a boss shuffled on half steps under a trunk that never moved, his feet on one line when he went
// sideways.
//
//   the stride   whole at any pace: as long as his legs carry, as quick as his speed asks (`walkGait`). The foot planner
//                (anim.js _feet) holds the standing foot in the world, as before
//   the lanes    each foot keeps to its own side of the way he goes, wherever his hips face; and where those change sides under him (he
//                sets off with the wrong foot in front, or turns) a foot goes round the leg he stands on, not through it
//   the hips     come round toward the way he goes, half of it, as far as a back turns; going backward they open the other
//                way. The chest stays with the guard, the eyes on the hero
//   the weight   rides over the foot that stands; the free side's hip drops, the shoulders tilt and turn against the hips
//   the feet     heel first and off the toes going forward, the other way round going back (`roll`, drawnAnim.js _leg)
//   the arms     what he holds up rides a little; a hand that hangs swings against his legs; at a run they pump
//
// Lengths in model metres, angles in radians, pace in model metres a second (his size divided out).

const ANK = DIM.ankle, HIP = DIM.pivot + DIM.pelvis[1] + DIM.hip[1];
const G0 = Object.freeze({
  // the pace at which a walk becomes a run (model m/s) and how long the arms and the blade take to go over to it (s)
  run: [2.15, 3.3], arms: 0.3,
  // a walk's stride: half a stance (m) at no pace and by the pace, the most; how long of the cycle a foot stands; how much nearer
  // to him it lands than it leaves him (m)
  exc: [0.19, 0.11, 0.37], beta: [0.655, 0.045], back: 0.84, off: 0.05,
  // a run's, slow and flat out (at `pace`, model m/s): he goes faster by flying further, not by whirling his legs
  pace: [3, 6.4], rExc: [0.36, 0.385], rBeta: [0.38, 0.27], rOff: [0.1, 0.155], rLow: -0.02, spring: 0.03,
  // a foot in the air goes by the one he stands on this far from it (m), as it is this near to it on its way (m: all of that, none); at a run
  // that much of it; and what it takes for it to land on the other line than its own (rad further round)
  // `apart`: ahead or behind the other one by this much for each m it lands over on that one's side, and this much more (m), as his hips will be by then. Too
  // near for that the step is cut short: to come down `beside` it (m) if no more than `close` of it has to go, or no farther over than `most`; and it is laid
  // up to `push` m further ahead (behind). `cost`: rad for a m of that; a way that has turned by `anew` rad since is planned again. `rate`: how fast a foot in
  // the air is put on another way (m/s); `ahead`: s his hips' turn is read ahead for which way they face it
  by: { clear: 0.14, near: [0.1, 0.34], run: 0.6, other: 0.9, apart: [0.42, 0.09], beside: 0.1, close: 0.6, most: 0.36, push: 0.34, cost: 2.5, ahead: 0.14, anew: 0.7, rate: 2.2 },
  side: 0.75, trail: 0.42, // (cos) going further across than this he sets off with the foot on that side; m the other one may be behind him as it leaves the floor
  // his hips' turn toward the way he goes: how much of it, the most (walk, run), how quick (rad/s)
  most: [0.87, 1.15], quick: 9,
  flip: 0.6, // (rad less of a turn for them if he goes his way the other way about, forward or back: he does)
  // his hips go down for a leg too short for the foot he stands on: past this much (m) that its roll gives it, behind him and ahead (`ahead`: m), by `most`;
  // how fast (1/s: down, up)
  sink: { gives: [0.1, 0.02], ahead: [-0.1, 0.16], most: 0.1, rate: [18, 8] },
  keeps: 0.12, // s
  open: 1.1, // (rad) as far as his feet ever point off his hips
  front: [1.2, 1.95], // rad off his front his way is by now before he goes it backward, and below which he goes it forward (a way that turns fast is read ahead)
});

/** What makes one man's walk his own. `step`: the length of his stride; `width`: half the space between his feet's lines, and
 *  the least of it (across); `lift`; `toe`: his toes turned out; `turn`: how much his hips come round to the way he goes;
 *  `hip`, `list`, `sway`, `bob`: the hips' swing, their drop on the free side, how far his weight goes over the foot that
 *  stands, his rise over it; `counter`: his shoulders against them; `low`, `rise`: how high he goes, and how much of that out
 *  of his guard's crouch (`sit`: lower at a run); `lean`: forward into it; `arm`: how far a hanging arm swings; `pump`: both arms free at a run;
 *  `still`: how much of the standing man's drift (`stand`). */
const PLAIN = Object.freeze({
  step: 1, width: [0.085, 0.055], lift: 0.05, toe: 0.14, turn: 0.5, hip: 0.13, list: 0.055, sway: 0.03, bob: 0.016, counter: 0.1,
  low: -0.04, rise: 0.85, sit: 0, lean: 0.035, arm: 1, pump: 0, still: 1,
});
const STYLE = Object.freeze({
  // Shen Hui: a fencer, light, off the balls of his feet
  ashDisciple: { ...PLAIN, lift: 0.058, hip: 0.14, width: [0.08, 0.055], sit: 0.01 },
  // Varr Nihil: a king's pace: long, level, nothing hurried in it
  starlessLord: { ...PLAIN, step: 1.06, width: [0.1, 0.06], lift: 0.045, hip: 0.1, list: 0.045, sway: 0.036, bob: 0.02, low: -0.022, lean: 0 },
  ascendant: { ...PLAIN, lift: 0.055, pump: 1 },
  // Wen Yao: a cat: one line under him, the hips in it
  thousandFox: { ...PLAIN, width: [0.055, 0.05], lift: 0.062, hip: 0.18, list: 0.075, sway: 0.026, counter: 0.13, toe: 0.06, pump: 1 },
  // Lu Wusheng: an old road, no hurry
  sheathed: { ...PLAIN, step: 0.96, hip: 0.1, list: 0.05, sway: 0.032, low: -0.03, lean: 0.02, arm: 0.6, still: 0.6 },
  // Xin Yi: a teacher crossing his own hall
  wokenOne: { ...PLAIN, hip: 0.11, low: -0.022, lean: 0.01, pump: 1, still: 0.9 },
  // Halcyon: a long stride and quiet shoulders; he goes where he looks
  halcyon: { ...PLAIN, step: 1.04, turn: 0.72, width: [0.1, 0.062], lift: 0.058, hip: 0.12, sway: 0.036, counter: 0.08, low: -0.02, lean: 0.03, pump: 1, still: 0.6 },
  // Bai Wuji: he strolls
  untouched: { ...PLAIN, hip: 0.12, list: 0.065, sway: 0.036, low: -0.015, lean: -0.03, toe: 0.2, arm: 0.8, still: 0.5 },
  // Anselm: a big man on wide feet; the weight goes all the way over
  saint: { ...PLAIN, step: 1.02, width: [0.14, 0.08], lift: 0.06, toe: 0.26, hip: 0.12, list: 0.07, sway: 0.05, bob: 0.022, low: -0.045, sit: 0.015, lean: 0.05, pump: 1 },
});
const styleOf = (A) => STYLE[A.kitId] ?? PLAIN;

export const newWalk = () => ({ ok: false, sink: 0, kept: 9, w: 0, run: 0, arm: 0, d: 0, dv: 0, back: false, lane: 0.08, half: 0.08, f: 1, brake: 0, brakes: 0, bv: 0, tall: 0, vs: 0, face: 0, on: [1, 1], by: [0, 0], to: [0, 0], way: [0, 0], over: [false, false], front: [1, 1], short: [0, 0], fore: [0, 0], line: [0, 0], cut: [0, 0], push: [0, 0, 0, 0], at: [0, 0], bow: [0, 0, 0, 0], goes: false, wayW: 0, bend: 0 });

/** The gait's numbers at `sp` m/s (the animator's _gait; anim.js gaitParams is the hero's): the cycle is as long as the
 *  ground his standing foot passes over, so nothing slides at any pace. */
export function walkGait(A, sp) {
  const W = (A.wk ??= newWalk()), S = styleOf(A), G = A.gait, v = Math.max(sp * 0.5 + A.speedS * 0.5, 0) / A.drawScale, s = A.sprintW;
  if (A.key !== 'loco' && !A.strides?.on) (W.ok = false), (W.sink = 0);
  const k = smoothstep(G0.run[0], G0.run[1], v), fa = Math.abs(W.f);
  const r = smoothstep(G0.pace[0], G0.pace[1], v);
  G.beta = lerp(G0.beta[0] - G0.beta[1] * Math.min(2, v), lerp(G0.rBeta[0], G0.rBeta[1], r), k) - 0.02 * s;
  G.exc = lerp(S.step * Math.min(G0.exc[2], G0.exc[0] + G0.exc[1] * v) * lerp(G0.back, 1, W.back ? 0 : fa), lerp(G0.rExc[0], G0.rExc[1], r), k) + 0.02 * s;
  G.off = -lerp(G0.off * W.f, lerp(G0.rOff[0], G0.rOff[1], r), k);
  G.lift = lerp(S.lift * (0.7 + 0.3 * Math.min(1, v)), 0.13, k) + 0.06 * s;
  G.kick = 0.15 * k + 0.1 * s;
  G.peel = 0;
  G.len = (2 * G.exc) / G.beta;
  // (a model's own walk or run is laid over this one: its stride. Past what its legs turn over he flies further between steps)
  const w = Math.min(1, A.clipGoes ?? 0);
  if (w > 0.004) {
    const C = A.clipStep, len = ((2 * C.exc) / C.beta) * C.fast, e = Math.min(C.exc * C.fast, Math.max(C.exc, 0.42));
    G.exc = lerp(G.exc, e, w);
    G.beta = lerp(G.beta, (2 * e) / len, w);
    G.off = lerp(G.off, W.back ? -C.mid : C.mid, w);
    G.len = (2 * G.exc) / G.beta;
  }
}

const O = { along: 0, up: 0, pitch: 0 };
/** A foot at `u` of its cycle: how far along the way he goes from under him, how high, and its pitch (+ up on its ball, - on
 *  its heel). `f`: 1 going the way his hips face, -1 the other way, 0 across; `run` 0..1. */
function footAt(u, G, f, run) {
  const b = G.beta, e = G.exc;
  const fw = Math.max(0, f), bw = Math.max(0, -f), si = 1 - fw - bw;
  let p;
  if (u < b) {
    const v = u / b;
    O.along = e * (1 - 2 * v);
    O.up = 0;
    // forward: on the heel, flat, and off the ball as the other foot takes him; back: on the ball, off the heel
    p = fw * (-0.3 * (1 - smoothstep(0, 0.2, v)) + 0.68 * smoothstep(0.52, 1, v))
      + bw * (0.42 * (1 - smoothstep(0, 0.32, v)) - 0.24 * smoothstep(0.7, 1, v))
      + si * (0.2 * (1 - smoothstep(0, 0.22, v)) + 0.34 * smoothstep(0.6, 1, v));
    O.pitch = lerp(p, 0.04 * (1 - smoothstep(0, 0.15, v)) + 0.8 * smoothstep(0.3, 1, v), run);
  } else {
    // (its speed at both ends is the ground's: nothing stops or starts where it leaves the floor or meets it)
    const t = (u - b) / (1 - b), m = (-2 * (1 - b)) / b, t2 = t * t, t3 = t2 * t;
    O.along = e * (-4 * t3 + 6 * t2 - 1 + m * (2 * t3 - 3 * t2 + t));
    O.up = G.lift * Math.sin(Math.PI * Math.pow(t, 0.8)) + G.kick * Math.sin(Math.PI * Math.min(1, t * 1.7)) * (1 - t);
    const off = 1 - smoothstep(0.05, 0.5, t), on = smoothstep(0.55, 0.95, t);
    p = fw * (0.68 * off - 0.3 * on) + bw * (-0.24 * (1 - smoothstep(0, 0.3, t)) + 0.42 * on) + si * (0.34 * off + 0.2 * on);
    O.pitch = lerp(p, 0.8 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 2)) - 0.76 * smoothstep(0.3, 0.92, t) - 0.0, run);
  }
  return O;
}

/** How far his hips turn for a way that is `r` rad off them, going it forward or back. */
const hipsTo = (back, r, much, most) => clamp((back ? wrapAngle(r + Math.PI) : r) * much, -most, most);

const angleTo = (a, b, k) => a + wrapAngle(b - a) * k;

/** A leg goes round the one he stands on, never through it: seen from above, with the standing foot in the middle, the foot in the air is at an angle to
 *  its own side (0 beside it, + ahead, - behind), and that angle never goes over half a turn: there the two are crossed, one before the other. */
const round = (x, z, h, sd) => Math.atan2(x * Math.sin(h) + z * Math.cos(h), sd * (x * Math.cos(h) - z * Math.sin(h)));

// where a foot in the air comes down, in his space as it is now: how far he has gone by then (x, z) and which way he goes there (`way`, its mx, mz), `a` m ahead
// of him; his hips' heading `h`
const T = { x: 0, z: 0, way: 0, mx: 0, mz: 0, a: 0, h: 0 };
/** `t` s from now at `v` model m/s, on the curve he is walking (W.bend). */
function ahead(W, A, t, v, a, h) {
  const b = W.bend * t, k = v * t, s = Math.abs(b) < 1e-3 ? 1 : Math.sin(b / 2) / (b / 2); // (a chord of it)
  T.x = k * s * Math.sin(A.mh + b / 2);
  T.z = k * s * Math.cos(A.mh + b / 2);
  T.way = A.mh + b;
  T.mx = Math.sin(T.way);
  T.mz = Math.cos(T.way);
  T.a = a;
  T.h = h;
}

const N = { x: 0, z: 0, over: 0, cut: 0, push: 0 };
/** Foot `fi` to land there (`T`), on its own line or the other's (`on`), with the other foot where it stands now. `front`: 1 before that one if they come
 *  down crossed, -1 behind it. How much of the step is cut short, and how far ahead of (behind) that it is laid, for his legs to be clear of each other as
 *  he stands on both. */
function lands(W, A, fi, on, front) {
  const c = A.cur, j = fi ? P.rF : P.lF, sd = fi ? 1 : -1, B = G0.by, l = W.half * on * sd, ch = Math.cos(T.h), sh = Math.sin(T.h), a = T.a + Math.hypot(T.x, T.z);
  const x = T.x + l * T.mz + T.a * T.mx - c[j], z = T.z - l * T.mx + T.a * T.mz - c[j + 2], go = -sd * (T.mx * ch - T.mz * sh);
  let over = -sd * (x * ch - z * sh), fore = front * (x * sh + z * ch), cut = 0;
  if (go > 0.2 && fore < needs(over)) {
    const all = (over + B.beside) / go;
    cut = all < B.close * a ? all : clamp((over - B.most) / go, 0, Math.max(0, B.close * a));
    over -= cut * go;
    fore -= front * cut * (T.mx * sh + T.mz * ch);
  }
  const push = front * clamp(needs(over) - fore, 0, B.push);
  N.x = x - cut * T.mx + push * sh;
  N.z = z - cut * T.mz + push * ch;
  N.over = over;
  N.cut = cut;
  N.push = push;
}
/** How far before or behind the other foot one has to be that is `over` m over on that one's side. */
const needs = (over) => (over > -G0.by.beside ? G0.by.apart[0] * Math.max(0, over) + G0.by.apart[1] * Math.min(1, 1 + over / G0.by.beside) : -9);

/** Foot `fi` leaves the floor (or its way there has changed): which of the two lines it comes down on, before the other one or behind it, and which way
 *  round that one it goes there. `h0`: his hips' heading now. */
function takeOff(W, A, fi, h0) {
  const c = A.cur, i = fi ? P.lF : P.rF, j = fi ? P.rF : P.lF, sd = fi ? 1 : -1, x = c[i] - c[j], z = c[i + 2] - c[j + 2];
  const at = round(x, z, h0, sd), own = W.back ? -1 : 1, B = G0.by;
  let best = Infinity;
  W.way[fi] = T.way + (A.player.yaw || 0); // (the world's)
  for (let n = 0; n < 4; n++) {
    const on = n > 1 ? -own : own, front = n % 2 ? -1 : 1;
    lands(W, A, fi, on, front);
    const to = round(N.x, N.z, T.h, sd), d = to - at, q = Math.abs(d) + (n > 1 ? B.other : 0) + (N.cut + Math.abs(N.push)) * B.cost;
    if (!(q < best - 1e-6)) continue;
    best = q;
    W.on[fi] = on;
    W.front[fi] = N.over > -B.beside ? front : to < 0 ? -1 : 1;
    W.by[fi] = (d < 0 ? -1 : 1) * sd;
    W.to[fi] = Math.atan2(N.x - x, N.z - z) + (A.player.yaw || 0); // (the world's)
  }
}

/** … and its way there, once the planner has laid it (anim.js _feet): by that foot at a leg's breadth, on that side of it. */
export function goBy(A) {
  const W = A.wk, c = A.cur, B = G0.by;
  if (!W?.ok) return;
  const q = B.rate * A.frameDt;
  for (let fi = 0; fi < 2; fi++) {
    const F = A.feet[fi], s = W.by[fi], o = 2 * fi, yaw = A.player.yaw || 0, i = fi ? P.lF : P.rF, j = fi ? P.rF : P.lF;
    if (F.lock) {
      const x = W.bow[o], z = W.bow[o + 1];
      if (x || z) {
        // (what is left of its way round as it lands: it stands where it came down)
        F.wx += (x * Math.cos(yaw) + z * Math.sin(yaw)) * A.drawScale;
        F.wz += (z * Math.cos(yaw) - x * Math.sin(yaw)) * A.drawScale;
        F.ox = c[i] += x;
        F.oz = c[i + 2] += z;
        W.bow[o] = W.bow[o + 1] = 0;
      }
      continue;
    }
    const h = W.to[fi] - yaw, ux = Math.sin(h), uz = Math.cos(h);
    const x = c[i] - c[j], z = c[i + 2] - c[j + 2], need = B.clear * lerp(1, B.run, W.run) - s * (x * uz - z * ux);
    let k = 0;
    if (s && need > 0 && A.cycOn && A.feet[1 - fi].lock) {
      let u = (fi ? A.phase : A.phase + 0.5) - A.gait.beta;
      u = F.mode === 1 ? F.s : (u - Math.floor(u)) / (1 - A.gait.beta);
      k = s * need * (1 - smoothstep(B.near[0], B.near[1], Math.abs(x * ux + z * uz))) * (1 - smoothstep(0.8, 1, u)) * W.w;
    }
    W.bow[o] += clamp(k * uz - W.bow[o], -q, q);
    W.bow[o + 1] += clamp(-k * ux - W.bow[o + 1], -q, q);
    F.ox = c[i] += W.bow[o];
    F.oz = c[i + 2] += W.bow[o + 1];
  }
}

/** … and his hips as low over them as his legs are long: a foot put down further off than that hung over the floor at the end of a straight leg. */
export function sinks(A) {
  const W = A.wk, c = A.cur, S = G0.sink, h = c[P.yaw] + c[P.pelvY], L = 0.985 * (DIM.thigh + DIM.shin);
  let want = 0;
  if (W?.ok && A.cycOn) for (let fi = 0; fi < 2; fi++) {
    const on = A._lands(fi) * W.w, i = fi ? P.lF : P.rF, out = (fi ? 1 : -1) * DIM.hip[0], a = c[i + 1];
    if (!(on > 0)) continue;
    const x = c[i] - c[P.bodyX] - out * Math.cos(h), z = c[i + 2] - c[P.bodyZ] + out * Math.sin(h), toe = c[fi ? P.lFy : P.rFy];
    const gives = lerp(S.gives[0], S.gives[1], smoothstep(S.ahead[0], S.ahead[1], x * Math.sin(toe) + z * Math.cos(toe)));
    want = Math.max(want, on * (HIP + c[P.bodyY] - a - Math.sqrt(Math.max(0, L * L - x * x - z * z)) - gives));
  }
  want = Math.min(want, S.most) * (1 - Math.min(1, A.clipGoes ?? 0));
  W.sink = damp(W.sink, want, S.rate[want > W.sink ? 0 : 1], A.frameDt);
  c[P.bodyY] -= W.sink;
}

/**
 * His footwork's pose over the guard already in `p`. `K` (poses.js createDuelPoses): GUARD, RUN, OFF (an off-hand blade),
 * setOff, setSw, arcHand. False when he stands: the guard is his pose.
 */
export function walkPose(p, A, K) {
  const W = (A.wk ??= newWalk()), S = styleOf(A), G = K.GUARD, dt = A.frameDt, HS = A.drawScale;
  const v = A.speedS / HS, first = !W.ok;
  W.ok = true;
  const go = smoothstep(0.06, 0.5, Math.max(A.speed, 0.6 * A.speedS) / HS), fast = smoothstep(G0.run[0], G0.run[1], v) * smoothstep(-0.1, 0.5, A.mz);
  W.w = first ? go : damp(W.w, go, go > W.w ? 11 : 6.5, dt);
  W.run = first ? fast : damp(W.run, fast, 12, dt);
  W.arm = first ? fast : W.arm + clamp(fast - W.arm, -dt / G0.arms, dt / G0.arms);
  // (pulled up out of a run: he sits back on his heels and sinks, and comes up again over a third of a second)
  const dv = first || !(dt > 0) ? 0 : (v - W.vs) / dt;
  W.vs = v;
  // (down into it in a tenth of a second: all of it at once took his hips a hand's breadth down and back between two steps of the clock)
  W.brakes = Math.max(damp(W.brakes, 0, 5, dt), W.run > 0.05 ? smoothstep(-5, -16, dv) : 0);
  W.bv += (484 * (W.brakes - W.brake) - 44 * W.bv) * Math.min(dt, 0.02);
  W.brake = clamp(W.brake + W.bv * Math.min(dt, 0.02), 0, 1);
  // (he comes up out of his guard as he gets going, not while what is left of a jump back carries him to a stop)
  W.tall = first ? 0 : damp(W.tall, 1 - smoothstep(-1.5, -5, dv), 8, dt);
  const w = W.w, run = W.run;
  if (w < 0.002 && W.arm < 0.002) {
    W.d = W.dv = W.bend = 0;
    W.wayW = A.mh + (A.player.yaw || 0);
    return false;
  }

  // ---- his hips to the way he goes (`late`: how far they are behind his root as he turns round: trunk.js puts it on the trunk)
  // (`turn`: rad/s they turn in the world: what is planned is planned for where they will be)
  const R = A.pieces?.trunk ? A.trunk.round : null, late = R ? R.h : 0, turn = R ? clamp(0.5 * (R.hip.v + R.rate), -7, 7) : 0;
  // (`bend`: rad/s the way he goes turns in the world: he walks round a curve. All at once it is another way, no curve)
  const way = A.mh, hG = lerp(G.yaw + G.hip, 0.03, run), r0 = wrapAngle(way - hG - late), wayW = way + (A.player.yaw || 0), dw = first ? 0 : wrapAngle(wayW - W.wayW);
  W.wayW = wayW;
  W.bend = first || Math.abs(dw) > 0.35 ? 0 : damp(W.bend, dt > 0 ? clamp(dw / dt, -7, 7) : 0, 14, dt);
  const rb = Math.abs(wrapAngle(r0 + (W.bend - turn) * G0.by.ahead)), most = lerp(G0.most[0], G0.most[1], run), much = lerp(S.turn, 0.85, run);
  const was = W.back, may = (W.kept += dt) > G0.keeps || Math.abs(dw) > 0.35; // (what he has just settled he keeps for a moment, but for another way altogether)
  if (first) W.back = rb > Math.PI / 2;
  // (he goes the other way all at once: off he goes the way his hips are facing by now, they do not turn right round for it. Never where the
  // rule after it has him the other way about: they took turns, frame by frame, and his knees with them)
  else if (may && (W.back ? rb <= 1.85 : rb >= 1.35) && Math.abs(hipsTo(W.back, r0, much, most) - W.d) - Math.abs(hipsTo(!W.back, r0, much, most) - W.d) > G0.flip) W.back = !W.back;
  else if (may && (W.back ? rb < 1.35 && Math.abs(way) < G0.front[1] : rb > 1.85 && Math.abs(way) > G0.front[0])) {
    // (not with his legs crossed, or about to be: his hips would turn one of them through the other. Unless it is that turn that takes them apart)
    const c = A.cur, x = c[P.lF] - c[P.rF], z = c[P.lF + 2] - c[P.rF + 2], by = (h) => x * Math.cos(h) - z * Math.sin(h);
    const now = by(hG + W.d + late), then = by(hG + hipsTo(!W.back, r0, much, most) + late);
    if ((!(W.by[0] && W.over[0]) && !(W.by[1] && W.over[1]) && now > 0.04) || then > now + 0.02) W.back = !W.back;
  }
  if (first || W.back !== was) W.kept = first ? 9 : 0;
  const want = hipsTo(W.back, r0, much, most) * Math.min(1, w * 1.1);
  if (first) {
    W.d = want;
    W.dv = 0;
  } else {
    const q = G0.quick;
    W.dv += (q * q * (want - W.d) - 2 * q * W.dv) * dt;
    W.d += W.dv * dt;
  }
  const H0 = hG + W.d, rel = wrapAngle(way - H0 - late), f = Math.cos(rel);
  W.f = first ? f : damp(W.f, f, 12, dt);
  const half = Math.max(S.width[1], S.width[0] * Math.abs(f)) * lerp(1, 0.8, run), lane = W.back ? -half : half;
  W.lane = first ? lane : damp(W.lane, lane, 13, dt);
  W.half = first ? half : damp(W.half, half, 13, dt);

  // ---- the feet
  const gt = A.gait, nx = A.mz, nz = -A.mx; // (n: his left, across the way he goes)
  if (A.cycOn && !W.goes && Math.abs(f) < G0.side) {
    // sets off across his hips: with the foot on that side (the one behind, anim.js's choice, had to cross under hips that had not turned yet),
    // so far into its step that the other one is not left behind
    const c = A.cur, far = (i) => c[i] * A.mx + c[i + 2] * A.mz, l = far(P.lF), r = far(P.rF), i = l > r ? 1 : 0, F = A.feet[i];
    if (F.lock && !A.feet[1 - i].turn) {
      A.phase = gt.beta + clamp(0.5 - (Math.min(l, r) + G0.trail) / gt.len, 0, 0.65 * (1 - gt.beta)) + (i ? 0 : 0.5);
      F.prevU = 1; // (a step from where it stands: anim.js _feet)
    }
  }
  if (A.cycOn !== W.goes) W.by[0] = W.by[1] = 0;
  W.goes = A.cycOn;
  const ph = A.phase, Tc = (gt.len * HS) / Math.max(0.3, A.speed);
  // (over from forward to back it turns from one side of the way to the other: the feet come round, they do not flip)
  const q9 = 9 + 30 * Math.min(1, A.clipGoes ?? 0), side1 = clamp(W.back ? wrapAngle(rel + Math.PI) : rel, -G0.open, G0.open), face = (W.face = first ? side1 : W.face + clamp(side1 - W.face, -q9 * dt, q9 * dt));
  const yaw = lerp(G.yaw, 0.03, run * w); // (the body: what the guard's arms and blade hang on)
  p[P.footFlat] = lerp(p[P.footFlat], 1, w);
  for (let fi = 0; fi < 2; fi++) {
    const sd = fi ? 1 : -1;
    let u = fi ? ph : ph + 0.5;
    u -= Math.floor(u);
    footAt(u, gt, W.f, run);
    const i = fi ? P.lF : P.rF, a = O.along + gt.off, fy = H0 + late + lerp(0.4, 1, Math.min(1, A.clipGoes ?? 0)) * face + sd * S.toe * (1 - 0.6 * run); // (a clip's hips face all of the way he goes: clipWay)
    const air = u >= gt.beta;
    if (first) W.on[fi] = W.back ? -1 : 1;
    if (!air) W.by[fi] = 0;
    else if (A.cycOn && A.feet[1 - fi].lock) {
      // (his hips by the time it lands: on their way to where he goes, and round with the rest of him)
      const t = (1 - u) * Tc, q = G0.quick, to = hipsTo(W.back, wrapAngle(r0 + 0.5 * (W.bend - turn) * t), much, most);
      ahead(W, A, t, Math.max(0.3, A.speed) / HS, gt.exc + gt.off, hG + to + late + (W.d - to + (W.dv + q * (W.d - to)) * t) * Math.exp(-q * t) + turn * t);
      if (!W.by[fi] || Math.abs(wrapAngle(T.way + (A.player.yaw || 0) - W.way[fi])) > G0.by.anew) takeOff(W, A, fi, H0 + late);
      lands(W, A, fi, W.on[fi], W.front[fi]);
      W.over[fi] = N.over > 0;
      W.short[fi] = N.cut;
      W.fore[fi] = N.push;
      W.at[fi] = T.h;
    }
    // (all at once only from the floor: the planner takes it from where it stood)
    const q = first || A.feet[fi].lock ? 9 : G0.by.rate * dt, l = (W.line[fi] += clamp(W.half * W.on[fi] * sd - W.line[fi], -q, q)), cut = (W.cut[fi] += clamp((air ? W.short[fi] : 0) - W.cut[fi], -q, q));
    // (and which way that push goes: planned the other way about in the middle of a step it took the foot 40 cm further in one frame)
    const push = air ? W.fore[fi] : 0, ex = push * Math.sin(W.at[fi]) - W.push[2 * fi], ez = push * Math.cos(W.at[fi]) - W.push[2 * fi + 1], e = Math.sqrt(ex * ex + ez * ez), by = e > q ? q / e : 1;
    const px = (W.push[2 * fi] += ex * by), pz = (W.push[2 * fi + 1] += ez * by);
    to3(p, i, l * nx + (a - cut) * A.mx + px, ANK + O.up, l * nz + (a - cut) * A.mz + pz, w);
    const y = fi ? P.lFy : P.rFy;
    p[y] = angleTo(p[y], fy, w);
    A.rollTo[fi] = O.pitch * w * (O.pitch > 0 ? A.sole.stiff : 1);
    // (the knee between its hip and its foot, a little out)
    const ky = angleTo(H0, fy - late, 0.5) - yaw + sd * 0.1;
    to3(p, fi ? P.lK : P.rK, Math.sin(ky), 0, Math.cos(ky), w);
  }

  // ---- the trunk. cs: +1 as the left foot lands ahead; sL: +1 over the left foot, -1 over the right; st: over either
  // (a man his jets carry leans the way he goes, and nothing of him strides: `hovers`, falseSaint/drawnFlight.js)
  const j = 1 - clamp(A.hovers ?? 0, 0, 1);
  const cs = j * Math.cos(TAU * ph), sL = j * Math.cos(TAU * (ph - gt.beta * 0.5)), st = j * Math.cos(TAU * 2 * (ph - gt.beta * 0.5));
  const pace = Math.min(1, v / 1.1), wf = W.f * pace;
  const accF = A.leanF, accS = A.leanS;
  const over = S.sway * sL * (W.lane > 0 ? 1 : -1) * (1 - 0.65 * run);
  const hip = lerp(S.hip, 0.2, run) * wf * cs, anti = lerp(S.counter, 0.15, run) * wf * cs;
  const C0 = G.yaw + G.hip + G.spY, N0 = C0 + G.hdY;
  const H = H0 - hip * w;
  const C = lerp(C0 + 0.34 * W.d, 0.45 * H0, run * w) + anti * w;
  const Nk = lerp(N0 + 0.08 * W.d, 0.1 * H0, run * w);
  p[P.yaw] = yaw;
  p[P.pelvY] = H - yaw;
  p[P.spY] = C - H;
  p[P.hdY] = Nk - C;
  const low = lerp(lerp(G.bY, S.low, S.rise * W.tall) + S.bob * st, G0.rLow - S.sit - G0.spring * st - 0.015 * A.sprintW, run) - 0.07 * W.brake - 0.03 * Math.abs(accF);
  p[P.bodyY] = lerp(p[P.bodyY], low, w);
  p[P.bodyX] = lerp(p[P.bodyX], over * nx + 0.05 * accS, w);
  p[P.bodyZ] = lerp(p[P.bodyZ], over * nz + 0.08 * accF - 0.05 * W.brake, w);
  const list = S.list * sL * (1 - 0.45 * run);
  p[P.pelvZ] = lerp(p[P.pelvZ], 0.4 * G.hipZ + list, w);
  p[P.pelvX] = lerp(p[P.pelvX], lerp(G.hipX, 0.05, run), w);
  // forward into it, over to the side he goes, back on his heels as he is pulled up; a curve leans him in
  const lean = lerp(S.lean * pace, 0.12, run) * A.mz + 0.55 * accF - 0.1 * W.brake, side = lerp(0.5 * S.lean * pace, 0.05, run) * A.mx + 0.7 * accS + 1.5 * A.bank * run;
  const q = side / Math.max(0.5, Math.cos(yaw));
  const pitch = lean + q * Math.sin(yaw);
  p[P.pitch] = lerp(p[P.pitch], lerp(G.pitch * 0.6, 0, run) + pitch, w);
  p[P.roll] = lerp(p[P.roll], -q, w);
  const spX = lerp(G.spX, 0.05, run) + lerp(0, 0.1, run) * Math.max(0.3, A.mz) + 0.45 * accF;
  p[P.spX] = lerp(p[P.spX], spX, w);
  p[P.spZ] = lerp(p[P.spZ], lerp(G.spZ, 0, run) - 1.15 * list, w);
  p[P.hdX] = lerp(p[P.hdX], lerp(G.hdX, 0.03, run) - 0.8 * (pitch + spX - G.spX) - 0.012 * st, w);
  p[P.hdZ] = lerp(p[P.hdZ], lerp(G.hdZ, 0, run) + 0.5 * q + 0.2 * list, w);

  // ---- the arms: the guard's hands ride the stride, one that hangs swings against his legs
  const hang = (y) => smoothstep(-0.28, -0.42, y), both = clamp(p[P.twoHand], 0, 1);
  const one = (i, y, sg) => {
    const l = hang(y) * S.arm * (1 - both), a = lerp(0.026, 0.115, l) * wf * w * sg * cs;
    p[i + 2] += a;
    p[i + 1] += (-0.014 * st + 0.018 * l * Math.abs(wf * cs)) * w;
    p[i] += 0.012 * l * a;
  };
  one(P.rH, G.rH[1], 1);
  one(P.lH, G.lH[1], -1);
  const k = smoothstep(0, 1, W.arm) * j;
  if (k > 0) {
    const R = K.RUN, kL = 0.5 - 0.5 * cs * (A.mz < 0 ? -1 : 1), kR = 1 - kL;
    if (S.pump) {
      to3(p, P.rH, -lerp(0.07, -0.02, kR), lerp(-0.42, -0.24, kR), lerp(-0.16, 0.27, kR), k);
      to3(p, P.rP, -0.6, -0.55, -0.65, k);
    } else {
      to3(p, P.rH, R.hand[0], R.hand[1] + 0.012 * st, R.hand[2] + 0.055 * cs, k);
      to3(p, P.rP, R.pole[0], R.pole[1], R.pole[2], k);
    }
    // (the steel round his right side at its own height, never across him)
    const el = R.blade[1] + 0.03 * st, c = Math.cos(el);
    dirLerp(p, P.swD, p[P.swD], p[P.swD + 1], p[P.swD + 2], c * Math.sin(R.blade[0]), Math.sin(el), c * Math.cos(R.blade[0]), k);
    to3(p, P.swF, R.flat[0], R.flat[1], R.flat[2], k);
    if (K.OFF) {
      to3(p, P.lH, -R.hand[0], R.hand[1] + 0.012 * st, R.hand[2] - 0.055 * cs, k);
      to3(p, P.lP, -R.pole[0], R.pole[1], R.pole[2], k);
      const o = A.off;
      if (o) K.setOff(A, angleTo(o.az, -R.blade[0], k), lerp(o.el, R.blade[1] - 0.03 * st, k));
    } else {
      K.arcHand(p, lerp(0.07, -0.02, kL), lerp(-0.42, -0.24, kL), lerp(-0.16, 0.27, kL), k);
      to3(p, P.lP, 0.6, -0.55, -0.65, k);
    }
  }
  return true;
}

/** A turn on the spot or on the way (`A.turnLag`: how far his body trails the way he now faces): the eyes are there first, the
 *  chest and the guard with it follow, the hips come last over feet that step round. */
export function turnBody(p, A) {
  const L = A.turnLag;
  if (Math.abs(L) < 1e-4) return;
  const w = A.wk?.w ?? 0, a = L * lerp(1, 0.4, w), g = a * (1 - w);
  p[P.yaw] += 0.68 * a;
  p[P.pelvY] += 0.32 * a;
  p[P.spY] -= 0.36 * a;
  p[P.hdY] -= 0.4 * a;
  p[P.spZ] += 0.05 * a;
  const c = Math.cos(g), s = Math.sin(g);
  for (let k = 0; k < 2; k++) {
    const i = k ? P.lF : P.rF, x = p[i], z = p[i + 2];
    p[i] = x * c + z * s;
    p[i + 2] = z * c - x * s;
  }
  p[P.rFy] += a;
  p[P.lFy] += a;
}

// ---- STANDING: nobody stands like a post. His weight goes from one foot to the other and comes back, never twice alike; the
// hips tilt over the leg that has it and the shoulders the other way; what he holds drifts.
export function standLife(p, A, K) {
  const S = styleOf(A), k = S.still * (1 - (A.wk?.w ?? 0)) * (1 - clamp(A.player?.ward ?? 0, 0, 1));
  if (!(k > 0.01)) return;
  const t = A.time + (A.kitId?.length ?? 0) * 3.7, two = clamp(p[P.twoHand], 0, 1), G = K.GUARD;
  const s = 0.62 * Math.sin((t * TAU) / 5.3) + 0.38 * Math.sin((t * TAU) / 8.7 + 1.1);
  const a = Math.sin((t * TAU) / 6.1 + 0.6), b = Math.sin((t * TAU) / 4.3 + 2.2), c = Math.sin((t * TAU) / 7.4 + 4);
  // toward the left foot (+) and the right (-)
  let ex = G.lF[0] - G.rF[0], ez = G.lF[2] - G.rF[2];
  const l = Math.hypot(ex, ez) || 1;
  ex /= l;
  ez /= l;
  p[P.bodyX] += 0.034 * s * ex * k;
  p[P.bodyZ] += 0.034 * s * ez * k;
  p[P.bodyY] -= 0.01 * s * s * k;
  p[P.pelvZ] += 0.04 * s * k;
  p[P.spZ] -= 0.05 * s * k;
  p[P.pelvY] += 0.03 * s * k;
  p[P.spY] += (0.035 * a - 0.03 * s) * k;
  p[P.hdY] -= 0.03 * a * k;
  p[P.hdZ] += 0.015 * s * k;
  p[P.rH] += 0.012 * a * k;
  p[P.rH + 1] += 0.02 * b * k;
  p[P.rH + 2] += 0.014 * c * k;
  const f = k * (1 - two);
  p[P.lH] += 0.016 * c * f;
  p[P.lH + 1] += 0.024 * a * f;
  p[P.lH + 2] += 0.018 * b * f;
  // (the blade: its point draws a slow figure)
  const h = Math.hypot(p[P.swD], p[P.swD + 2]), az = Math.atan2(p[P.swD], p[P.swD + 2]) + 0.05 * c * k * smoothstep(0.05, 0.3, h), el = Math.atan2(p[P.swD + 1], h) + 0.045 * b * k;
  K.setSw(p, az, el);
  if (K.OFF && A.off) K.setOff(A, A.off.az + 0.05 * a * k, A.off.el + 0.04 * c * k);
}

// ---- CARRIED over the floor, his feet off it (Varr Nihil's glide): what hangs from him lags. Taken up to speed the legs swing
// back and he leans into it, set down they swing on under him and he leans back; between, one leg drifts past the other, the hips
// with it and the shoulders against them.
const HANG = { w: 6.2, z: 0.42, pull: 0.055, most: 0.3, drift: 0.075 };
export function glideLife(p, A) {
  const W = (A.wk ??= newWalk()), t = A.time, dt = W.gt === undefined ? 0 : clamp(t - W.gt, 0, 0.05);
  const vx = (A.mx ?? 0) * A.speedS, vz = (A.mz ?? 0) * A.speedS;
  if (W.gt === undefined || t - W.gt > 0.1) W.gx = W.gz = W.gu = W.gw = 0;
  else if (dt > 0) {
    const ax = clamp((vx - W.gvx) / dt, -30, 30), az = clamp((vz - W.gvz) / dt, -30, 30), k = HANG.w * HANG.w, c = 2 * HANG.z * HANG.w;
    W.gu += (-k * W.gx - c * W.gu - HANG.pull * k * ax * 0.5) * dt;
    W.gw += (-k * W.gz - c * W.gw - HANG.pull * k * az * 0.5) * dt;
    W.gx = clamp(W.gx + W.gu * dt, -HANG.most, HANG.most);
    W.gz = clamp(W.gz + W.gw * dt, -HANG.most, HANG.most);
  }
  W.gt = t;
  W.gvx = vx;
  W.gvz = vz;
  const d = Math.sin(t * 2.05), e = Math.sin(t * 1.27 + 0.7), D = HANG.drift, gx = W.gx, gz = W.gz;
  p[P.rF] += 0.8 * gx;
  p[P.lF] += gx;
  p[P.rF + 1] += 0.2 * Math.abs(gz) + 0.025 * e;
  p[P.lF + 1] += 0.25 * Math.abs(gz) - 0.025 * e;
  p[P.rF + 2] += gz + D * d;
  p[P.lF + 2] += 1.15 * gz - D * d;
  p[P.pitch] -= 0.5 * gz;
  p[P.roll] += 0.4 * gx;
  p[P.spX] -= 0.25 * gz - 0.02 * e;
  p[P.hdX] += 0.6 * gz;
  p[P.pelvY] -= 0.07 * d;
  p[P.spY] += 0.1 * d;
  p[P.hdY] -= 0.03 * d;
  p[P.spZ] += 0.03 * e;
  const f = 1 - clamp(p[P.twoHand], 0, 1);
  p[P.lH + 1] += 0.03 * e * f;
  p[P.lH + 2] -= (0.5 * gz + 0.02 * d) * f;
}
