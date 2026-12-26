import { DIM } from '../../player/heroDims.js';
import { TUNING } from './tuning.js';

// A BODY OFF THE FLOOR, KEYED BY ITS JOINTS (Xin Yi's drawn keys, drawnKeys.js; ADR-boss-anatomy).
//
// A pose keys a foot by its place in the world under him, and the animator solves the leg to it. That is right for a foot that
// stands. In a spin or a flip it is not: from one key to the next the foot goes straight across while the body turns round it, so
// both knees folded to the seat and opened again, twice in a kick. Here a leg in the air is keyed as a leg is: how far the thigh is
// swung up, out and round, and how far the knee is bent. `fly` turns a few such poses into keys the clip can play: the body on the
// curve through them, each leg swung with it from pose to pose, how high he is from the take-off and the landing alone.
//
// A pose here is a clip key's (duelist/poses.js) with, for a leg in the air, in place of its foot and knee:
//   R, L   [flex, out, knee, twist] (rad): the thigh swung forward and up, out to its side; the knee's bend (0 straight); the knee
//          turned outward. 'hold': as the leg was in the key before it. 'on': on its way from the key before to the one after
// Built when a move is realised; nothing here runs in a frame.

export const TAU = Math.PI * 2, ANK = DIM.ankle;
const L1 = DIM.thigh, L2 = DIM.shin, LEG = L1 + L2;
const BODY = ['bX', 'bY', 'bZ', 'pitch', 'yaw', 'roll', 'hip', 'hipX', 'hipZ'];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
export const wrap = (a) => a - TAU * Math.round(a / TAU);

// ---------------------------------------------------------------- turns (+x his left, +y up, +z ahead; the joints' order, YXZ)
const rx = ([x, y, z], a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const ry = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
const rz = ([x, y, z], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
const turn = (v, x, y, z) => ry(rx(rz(v, z), x), y);
const back = (v, x, y, z) => rz(rx(ry(v, -y), -x), -z);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v, d = [0, 0, 1]) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-6 ? [v[0] / l, v[1] / l, v[2] / l] : d;
};

const n = (k, f) => k[f] ?? 0;
/** The hip joint of a side (-1 his right, 1 his left) in body axes, and in the model's. */
const hipIn = (k, side) => add(turn([side * DIM.hip[0], DIM.hip[1], DIM.hip[2]], n(k, 'hipX'), n(k, 'hip'), n(k, 'hipZ')), DIM.pelvis);
const toModel = (k, v) => add(turn(v, n(k, 'pitch'), n(k, 'yaw'), n(k, 'roll')), [n(k, 'bX'), DIM.pivot + n(k, 'bY'), n(k, 'bZ')]);
export const hipAt = (k, side) => toModel(k, hipIn(k, side));

// ---------------------------------------------------------------- the arms (anim.js _handTarget, _arm: a hand is keyed off its shoulder, in body axes; a far one is softened)
const ARM = DIM.upperArm + DIM.foreArm, AS = [0.78 * ARM, 0.955 * ARM];
const softArm = (d) => (d > AS[0] ? AS[0] + (AS[1] - AS[0]) * (1 - Math.exp(-(d - AS[0]) / (AS[1] - AS[0]))) : d);
const askArm = (d) => (d > AS[0] ? AS[0] - (AS[1] - AS[0]) * Math.log(1 - Math.min(0.96, (d - AS[0]) / (AS[1] - AS[0]))) : d);
const long = (v) => Math.hypot(v[0], v[1], v[2]);
/** Where the shoulder a hand is keyed from is (side -1 his right, 1 his left), model space. */
export function shoulderAt(k, side) {
  const v = add(DIM.chest, [side < 0 ? -DIM.gripShoulder[0] : DIM.shoulder[0], DIM.shoulder[1], 0]);
  const chest = add(DIM.spine, turn(v, n(k, 'spX'), n(k, 'spY'), n(k, 'spZ')));
  return toModel(k, add(DIM.pelvis, turn(chest, n(k, 'hipX'), n(k, 'hip'), n(k, 'hipZ'))));
}
const inModel = (k, v) => turn(v, n(k, 'pitch'), n(k, 'yaw'), n(k, 'roll'));
export function handAt(k, side) {
  const v = side < 0 ? k.rH : k.lH, d = long(v);
  return add(shoulderAt(k, side), inModel(k, v), softArm(d) / Math.max(1e-6, d));
}
export function elbowAt(k, side) {
  const v = side < 0 ? k.rH : k.lH, P = side < 0 ? k.rP : k.lP, l = Math.max(0.12, softArm(long(v))), d = unit(v), m = unit(add(P, d, -dot(P, d)), [0, -1, 0]);
  const c = clamp((DIM.upperArm ** 2 + l * l - DIM.foreArm ** 2) / (2 * DIM.upperArm * l), -1, 1), s = Math.sqrt(1 - c * c);
  return add(shoulderAt(k, side), inModel(k, add([d[0] * c, d[1] * c, d[2] * c], m, s)), DIM.upperArm);
}
/** The hand of pose `k` keyed so that it is at `to` (model space). */
export function gripAt(k, side, to) {
  const v = add(to, shoulderAt(k, side), -1), d = long(v), o = back(v, n(k, 'pitch'), n(k, 'yaw'), n(k, 'roll')), q = askArm(d) / Math.max(1e-6, d);
  return o.map((x) => x * q);
}
/** A way off the shoulder that goes with his chest, not with his body (a hand kept behind his back as he turns and leans). */
export const onChest = (k, v) => turn(turn(v, n(k, 'spX'), n(k, 'spY'), n(k, 'spZ')), n(k, 'hipX'), n(k, 'hip'), n(k, 'hipZ'));
/** Pose `k` moved along the floor until the arm to `to` is `reach` long; the hand on it. */
export function strike(k, side, to, reach) {
  const S = shoulderAt({ ...k, bZ: 0 }, side), dx = to[0] - S[0], dy = to[1] - S[1], dz = Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dy * dy));
  const o = { ...k, bZ: to[2] - S[2] - dz };
  o[side < 0 ? 'rH' : 'lH'] = gripAt(o, side, to);
  return o;
}
/** The knee of pose `k` (its foot and pole keyed), model space. */
export function kneeAt(k, side) {
  const f = side < 0 ? k.rF : k.lF, F = f.length === 2 ? [f[0], ANK, f[1]] : f, P = side < 0 ? k.rK : k.lK, H = hipAt(k, side);
  const g = bent(back(back(add(F, H, -1), n(k, 'pitch'), n(k, 'yaw'), n(k, 'roll')), n(k, 'hipX'), n(k, 'hip'), n(k, 'hipZ')), back(P, n(k, 'hipX'), n(k, 'hip'), n(k, 'hipZ')));
  return add(H, inModel(k, turn(g.T, n(k, 'hipX'), n(k, 'hip'), n(k, 'hipZ'))), L1);
}
/** ... and the knee of a leg keyed by its joints. */
export function kneeOf(k, side) {
  const g = limb(side < 0 ? k.R : k.L, side);
  return add(hipAt(k, side), inModel(k, turn(g.T, n(k, 'hipX'), n(k, 'hip'), n(k, 'hipZ'))), L1);
}
/** Pose `k` moved so that what is at `at` comes to `to` (its height only by `y` of the way). */
export const carry = (k, at, to, y = 1) => ({ ...k, bX: n(k, 'bX') + to[0] - at[0], bY: n(k, 'bY') + (to[1] - at[1]) * y, bZ: n(k, 'bZ') + to[2] - at[2] });

// ---------------------------------------------------------------- a leg: the thigh's way (T), the way its knee faces (N), its bend (k)
const limb = ([flex, out, knee, twist = 0.1], side) => {
  const R = (v) => rx(rz(ry(v, side * twist), side * out), -flex);
  return { T: R([0, -1, 0]), N: R([0, 0, 1]), k: knee };
};
/** ... to a foot at D from its hip (pelvis axes), the knee toward P. */
function bent(D, P) {
  const l = clamp(Math.hypot(D[0], D[1], D[2]), 0.3, LEG * 0.997), d = unit(D, [0, -1, 0]);
  const m = unit(add(P, d, -dot(P, d)), unit(add([0, 0, 1], d, -d[2])));
  const c = clamp((L1 * L1 + l * l - L2 * L2) / (2 * L1 * l), -1, 1), s = Math.sqrt(1 - c * c);
  return { T: add([d[0] * c, d[1] * c, d[2] * c], m, s), N: add([m[0] * c, m[1] * c, m[2] * c], d, -s), k: Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - l * l) / (2 * L1 * L2), -1, 1)) };
}
function quat({ T, N }) {
  const Y = [-T[0], -T[1], -T[2]], Z = N, X = cross(Y, Z), t = X[0] + Y[1] + Z[2];
  if (t > 0) {
    const s = 2 * Math.sqrt(t + 1);
    return [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4];
  }
  if (X[0] > Y[1] && X[0] > Z[2]) {
    const s = 2 * Math.sqrt(1 + X[0] - Y[1] - Z[2]);
    return [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s];
  }
  if (Y[1] > Z[2]) {
    const s = 2 * Math.sqrt(1 + Y[1] - X[0] - Z[2]);
    return [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s];
  }
  const s = 2 * Math.sqrt(1 + Z[2] - X[0] - Y[1]);
  return [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s];
}
function ofQuat(q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1, x = q[0] / l, y = q[1] / l, z = q[2] / l, w = q[3] / l;
  return { T: [-2 * (x * y - w * z), -(1 - 2 * (x * x + z * z)), -2 * (y * z + w * x)], N: [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)] };
}

// (the animator carries a lifted foot that is far from its hip further out, kickStretch, and softens the last of the leg's length,
// legSoftA: what to ask for so that the foot is where it is meant)
const KS = TUNING.kickStretch, LS = TUNING.legSoftA;
function given(d, y) {
  if (d > KS[0] * LEG) d += smooth(KS[0] * LEG, KS[1] * LEG, d) * smooth(KS[3], KS[4], y) * KS[2] * LEG;
  const d0 = LS[0] * LEG, span = (LS[1] - LS[0]) * LEG;
  return d > d0 ? d0 + span * (1 - Math.exp(-(d - d0) / span)) : d;
}
function asked(H, F) {
  const v = add(F, H, -1), want = Math.min(Math.hypot(v[0], v[1], v[2]), LEG * 0.996), d = unit(v, [0, -1, 0]);
  let a = 0.1, b = 1.5 * LEG;
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (given(m, H[1] + d[1] * m) < want) a = m;
    else b = m;
  }
  return add(H, d, (a + b) / 2);
}

// ---------------------------------------------------------------- a curve through keys, as the clip has it (duelist/poses.js)
/** `keys`: [[t, [..], ease], ...]; gives at(t). ('k': gathers speed into its key as 'i' does, half as much: a long leg's.) */
export function curve(keys) {
  const N = keys.length;
  if (!N) return null;
  const T = keys.map((k) => k[0]), V = keys.map((k) => k[1]), E = keys.map((k) => k[2] ?? 's'), dim = V[0].length;
  const MI = [], MO = [];
  for (let k = 0; k < N; k++) {
    const mi = [], mo = [], a = k > 0 ? E[k] : null, b = k < N - 1 ? E[k + 1] : null;
    for (let c = 0; c < dim; c++) {
      const dA = a ? (V[k][c] - V[k - 1][c]) / Math.max(1e-6, T[k] - T[k - 1]) : 0, dB = b ? (V[k + 1][c] - V[k][c]) / Math.max(1e-6, T[k + 1] - T[k]) : 0;
      const same = dA * dB > 0, flow = same ? (2 * dA * dB) / (dA + dB) : 0, cap = (m, d) => Math.sign(d) * Math.min(Math.abs(m), 2.2 * Math.abs(d));
      const i = a === 'l' ? dA : a === 'i' ? 2 * dA : a === 'k' ? 1.5 * dA : a === 's' || a === 'o' ? (b === null || b === 'h' ? 0 : b === 'l' ? (same ? cap(dB, dA) : 0) : flow) : 0;
      mi.push(i);
      mo.push(b === 'l' ? dB : b === 'o' ? ((a === 'i' || a === 'k' || a === 'l') && same ? cap(i, dB) : 2 * dB) : b === 's' || b === 'i' || b === 'k' ? (a === null || a === 'h' ? 0 : a === 'l' || a === 'i' || a === 'k' ? (same ? cap(i, dB) : 0) : flow) : 0);
    }
    MI.push(mi);
    MO.push(mo);
  }
  return (t) => {
    if (t <= T[0]) return V[0];
    if (t >= T[N - 1]) return V[N - 1];
    let i = 1;
    while (t > T[i]) i++;
    if (E[i] === 'h') return V[i - 1];
    const h = Math.max(1e-6, T[i] - T[i - 1]), u = (t - T[i - 1]) / h, u2 = u * u, u3 = u2 * u;
    const a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * h, c = 3 * u2 - 2 * u3, d = (u3 - u2) * h;
    return V[i].map((v, j) => a * V[i - 1][j] + b * MO[i - 1][j] + c * v + d * MI[i][j]);
  };
}

// ---------------------------------------------------------------- his eyes in a turn
/** The head's turn on the chest as the chest comes round: `a` how far it faces from the hero (rad), `dir` the way he turns (1 left,
 *  -1 right). It stays on the hero as long as a neck can, comes over the other shoulder ahead of the body, and finds him again. */
export function spot(a, dir) {
  let x = (dir * a) % TAU;
  if (x < -0.6) x += TAU;
  const to = x < 1.3 ? -0.88 * x : x < 2 ? -1.15 : x < 3.7 ? -1.15 + 2.3 * smooth(2, 3.7, x) : x < TAU - 1.3 ? 1.15 : 0.88 * (TAU - x);
  return dir * clamp(to, -1.15, 1.15);
}

// ---------------------------------------------------------------- where he has to be for a kick to land
/** The body's place for a leg stretched from its hip to `foot` (model space): the leg goes out at `az` (0 at the hero, + to his left)
 *  and `el` up; the rest of the pose `k` as it is. */
export function seat(k, side, foot, { az = 0, el = 0, reach = 0.845 } = {}) {
  const d = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)], H = add(foot, d, -reach);
  const o = add(H, hipAt({ ...k, bX: 0, bY: 0, bZ: 0 }, side), -1);
  return { ...k, bX: o[0], bY: o[1], bZ: o[2] };
}
/** ... standing on the other leg: its foot at `foot0` on the floor and that leg `leg` long from hip to ankle (LEG: straight), the
 *  kicking one stretched to `foot`. Gives the pose; how steep the kick goes up is what the two leave. */
export function stand(k, side, foot, foot0, { az = 0, leg = 0.825, reach = 0.845 } = {}) {
  let a = -0.6, b = 1.1;
  for (let i = 0; i < 22; i++) {
    const m = (a + b) / 2, H = hipAt(seat(k, side, foot, { az, el: m, reach }), -side), d = Math.hypot(H[0] - foot0[0], H[1] - ANK, H[2] - foot0[1]);
    if (d > leg) a = m;
    else b = m;
  }
  return seat(k, side, foot, { az, el: (a + b) / 2, reach });
}
/** Pose `k` standing on one leg, or about to leave it: the hip of `side` over its foot (x, z; `dx`, `dz` off it), the leg `leg` long. */
export function onto(k, side, foot, leg = 0.83, dx = 0, dz = 0) {
  const H = hipAt({ ...k, bX: 0, bY: 0, bZ: 0 }, side);
  return { ...k, bX: foot[0] + dx - H[0], bY: ANK + Math.sqrt(leg * leg - dx * dx - dz * dz) - H[1], bZ: foot[1] + dz - H[2] };
}
const AFLOAT = 0.045; // m: as high as his root has to be for his feet to be the clip's own (footwork.js)
export const FALL = 22; // m/s2: how hard the floor pulls him (a jump of a man this size, at the pace of the fight)
/** A flight from the floor to the floor: [take-off s, landing s, how high (m)]. */
export const flight = (from, to, k = 1) => [from, to, (k * FALL * (to - from) ** 2) / 8];
export const heightAt = (flights, s) => {
  if (typeof flights === 'function') return flights(s);
  for (const [a, b, h] of flights) {
    if (s > a && s < b) {
      const x = (2 * (s - a)) / (b - a) - 1;
      return h * (1 - x * x);
    }
  }
  return 0;
};

// ---------------------------------------------------------------- left for right
const SIDE = { rH: 'lH', rP: 'lP', rF: 'lF', rK: 'lK', rFy: 'lFy', R: 'L' };
const OTHER = Object.fromEntries(Object.entries(SIDE).flatMap(([a, b]) => [[a, b], [b, a]]));
const TURNS = new Set(['bX', 'yaw', 'roll', 'hip', 'hipZ', 'spY', 'spZ', 'hdY', 'hdZ', 'rFy', 'lFy']);
/** A pose for his other side. */
export function flip(k) {
  const o = {};
  for (const [f, v] of Object.entries(k)) {
    const to = OTHER[f] ?? f;
    if (TURNS.has(f)) o[to] = -v;
    else if (f === 'R' || f === 'L') o[to] = v;
    else if (Array.isArray(v) && f !== 'sw') o[to] = [-v[0], ...v.slice(1)];
    else o[to] = v;
  }
  return o;
}

/** His eyes: the head's turn on the chest for a body that faces `a` from the hero, leaning `tilt` forward; `up`: how upright he is
 *  (head down, a neck turns the other way to look at the same man). */
const eyes = (a, tilt, up, o) => {
  const x = wrap(a);
  o.hdY = clamp(-0.88 * x, -1.15, 1.15) * up;
  o.hdX = clamp(-0.7 * tilt * Math.cos(x), -0.45, 0.55);
  return o;
};

/**
 * Poses at moments (`list`: [[s, pose], ...], s from the blow's contact) to keys on the clock (twin.js). `from`: the pose before
 * them (what a field is where none has said it yet); `flights`: see `flight`, or how high he is at s; `turns`: the way he spins
 * (spot), 0: his eyes stay on the hero, null: they are the poses' own (`hdX` always, where one gives it); `dt`: how close the keys stand (s; over 1: only where the
 * poses are, with their eases); `afloat`: how high (m) his root stays at the least while a leg hangs under it.
 */
export function fly(list, { from, flights = [], turns = 0, dt = 1 / 40, afloat = AFLOAT } = {}) {
  list = list.slice().sort((a, b) => a[0] - b[0]);
  const at = {}, S = list.map(([s]) => s), G = from;
  const track = (f, d) => {
    const ks = list.filter(([, k]) => k[f] !== undefined).map(([s, k]) => [s, [k[f]], k.e]);
    if (!ks.length) return () => [d];
    if (ks[0][0] > S[0] + 1e-6) ks.unshift([S[0], [d]]);
    return curve(ks);
  };
  for (const f of [...BODY, 'spX', 'spY', 'spZ', 'hdX']) at[f] = track(f, G[f] ?? 0);
  const nods = list.some(([, k]) => k.hdX !== undefined);
  const body = (s) => {
    const k = {};
    for (const f of BODY) k[f] = at[f](s)[0];
    return k;
  };
  const up = (s) => heightAt(flights, s);
  const leg = (side) => {
    const [A, F, K, Y] = side < 0 ? ['R', 'rF', 'rK', 'rFy'] : ['L', 'lF', 'lK', 'lFy'];
    let foot = G[F].length === 2 ? [G[F][0], ANK, G[F][1]] : G[F], pole = G[K], off = null, was = null, lastQ = null, stood = G[Y] ?? 0;
    const ks = list.filter(([, k]) => k[A] !== 'on').map(([s, k]) => {
      const b = body(s), yaw = b.yaw;
      let g, air = false;
      if (k[A]) {
        g = k[A] === 'hold' ? was : limb(k[A], side);
        air = true;
        off = k[Y] !== undefined ? wrap(k[Y] - yaw) : side * 0.12;
      } else {
        if (k[F]) foot = k[F].length === 2 ? [k[F][0], ANK, k[F][1]] : k[F];
        if (k[K]) pole = k[K];
        if (k[Y] !== undefined) stood = k[Y];
        air = foot[1] > ANK + 0.03 || up(s) > 0.01;
        off = air && k[Y] === undefined && foot[1] > ANK + 0.2 ? side * 0.12 : wrap(stood - yaw);
        const o = back(add(foot, [b.bX, DIM.pivot + b.bY, b.bZ], -1), b.pitch, b.yaw, b.roll);
        g = bent(back(add(o, hipIn(b, side), -1), b.hipX, b.hip, b.hipZ), back(pole, b.hipX, b.hip, b.hipZ));
      }
      was = g;
      const q = quat(g);
      if (lastQ && q[0] * lastQ[0] + q[1] * lastQ[1] + q[2] * lastQ[2] + q[3] * lastQ[3] < 0) for (let i = 0; i < 4; i++) q[i] = -q[i];
      lastQ = q;
      return { s, air, foot, pole, fy: yaw + off, off, q, k: g.k, e: k.e };
    });
    const turnAt = curve(ks.map((x) => [x.s, [...x.q, x.k], x.e])), offAt = curve(ks.map((x) => [x.s, [x.off]]));
    const floor = curve(ks.map((x) => [x.s, [...x.foot, ...x.pole, x.fy], x.e]));
    return (s, b, high = up(s)) => {
      let i = 0;
      while (i < ks.length - 2 && s > ks[i + 1].s) i++;
      const a = ks[i], c = ks[Math.min(ks.length - 1, i + 1)];
      if (!a.air && !c.air) {
        const v = floor(s);
        return { [F]: v.slice(0, 3), [K]: v.slice(3, 6), [Y]: v[6] };
      }
      const v = turnAt(s), { T, N } = ofQuat(v), kn = v[4], Sh = add([T[0] * Math.cos(kn), T[1] * Math.cos(kn), T[2] * Math.cos(kn)], N, -Math.sin(kn));
      const D = turn(add([T[0] * L1, T[1] * L1, T[2] * L1], Sh, L2), b.hipX, b.hip, b.hipZ);
      const f = toModel(b, add(hipIn(b, side), D)), low = ANK - high / TUNING.scale;
      lowest = Math.min(lowest, f[1]);
      if (f[1] < low) f[1] = low;
      return { [F]: asked(hipAt(b, side), f), [K]: turn(N, b.hipX, b.hip, b.hipZ), [Y]: b.yaw + offAt(s)[0] };
    };
  };
  let lowest = Infinity; // (of the feet in the air at the key being made, model space)
  const R = leg(-1), L = leg(1), out = [], lifts = typeof flights === 'function' || flights.length > 0;
  const dense = new Set([...BODY, 'R', 'L', 'rF', 'lF', 'rK', 'lK', 'rFy', 'lFy', 'up']);
  if (turns !== null) dense.add('hdY').add('hdX');
  for (const [s, k] of list) out.push([s, { s, ...Object.fromEntries(Object.entries(k).filter(([f]) => !dense.has(f))) }]);
  // (how far a leg swings about his hip from `a` to `b`, rad)
  const swing = (leg, side, F, a, b) => {
    const [p, q] = [a, b].map((s) => {
      const k = body(s), f = leg(s, k)[F];
      return add([f[0], f.length === 2 ? ANK : f[1], f[f.length - 1]], hipAt(k, side), -1);
    });
    return Math.acos(clamp((p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / Math.max(1e-6, Math.hypot(...p) * Math.hypot(...q)), -1, 1));
  };
  const put = (s, e) => {
    lowest = Infinity;
    const b = body(s);
    let high = lifts ? up(s) : 0, k = { s, ...b, ...R(s, b), ...L(s, b), up: high };
    // (the animator draws no foot lower than the floor his root stands on: a leg that hangs under him has its room from his root's
    //  height, which is that much less, and he is that much higher over it)
    const more = Math.min(ANK - lowest, (high - afloat) / TUNING.scale);
    if (more > 0.002) {
      b.bY += more;
      high -= more * TUNING.scale;
      k = { s, ...b, ...R(s, b, high), ...L(s, b, high), up: high };
    }
    if (e) k.e = e;
    if (turns !== null) {
      const a = b.yaw + b.hip + at.spY(s)[0];
      eyes(a, b.pitch * Math.cos(b.hip + at.spY(s)[0]) + at.spX(s)[0], Math.cos(b.roll), k);
      if (turns) k.hdY = spot(a, turns);
      if (nods) k.hdX = at.hdX(s)[0];
    }
    out.push([s, k]);
  };
  for (let i = 0; i < S.length; i++) {
    put(S[i], dt > 1 ? list[i][1].e : undefined); // (between keys that stand close there is nothing to ease)
    if (i === S.length - 1) break;
    const T = S[i + 1] - S[i], m = Math.max(1, Math.ceil(T / dt - 0.2));
    for (let j = 0; j < m; j++) {
      const a = S[i] + (T * j) / m, b = S[i] + (T * (j + 1)) / m;
      if (j) put(a);
      // (a straight leg that swings far between two of them goes the straight way over, not round: its knee gave for a frame)
      const n = dt > 1 ? 1 : Math.min(4, Math.ceil(Math.max(swing(R, -1, 'rF', a, b), swing(L, 1, 'lF', a, b)) / 0.2));
      for (let k = 1; k < n; k++) put(a + ((b - a) * k) / n);
    }
  }
  return out;
}

/** Whole turns taken off at the end of a spin or a flip (`turns`: { yaw, roll, pitch }, in turns), between two frames: the next key
 *  counts from here. */
export function unwind(keys, s, turns) {
  const o = { s: s + 0.002, e: 'h' };
  for (const [f, by] of Object.entries(turns)) {
    for (const g of f === 'yaw' ? ['yaw', 'rFy', 'lFy'] : [f]) {
      const last = keys.filter(([t, k]) => t <= s + 1e-6 && k[g] !== undefined).pop();
      if (last) o[g] = last[1][g] + by * TAU;
    }
  }
  return [...keys, [s + 0.002, o]];
}
