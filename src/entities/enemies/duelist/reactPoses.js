import { P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { rollSole } from './soles.js';

// HOW HE GOES DOWN (drawnReact.js plays these; `?anatomy=react`): the break, the deathblow taken, the death, a step out of
// reach, as lines of keys over the time the fight gives them. Written once, for a man whose RIGHT foot stands ahead (`m` = 1:
// his left knee goes down); a guard with the left foot ahead has the same the other way round (`m` = -1), so no leg has to
// change places to kneel. What each of the nine does with his hands, how deep he bows and how he dies is STYLE's.
//
// A line is [t, v, t, v, ...]: smooth through its keys, flat where it turns; before its first key it comes from wherever he
// was when it began. Lengths model m, angles rad, `hip` the middle of his hips in his root's space (y over the floor).

/** The slope at a key between two stretches: none at a turn. */
const slope = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));

/** Line `K` at `t`; `v0`: where he was at 0 (`s0`: and how fast he went there). */
export function line(K, t, v0, s0 = 0) {
  const n = K.length;
  if (!(t < K[n - 2])) return K[n - 1];
  let i = 0;
  while (K[i] <= t) i += 2;
  const t1 = K[i], v1 = K[i + 1], t0 = i ? K[i - 2] : 0, a = i ? K[i - 1] : v0, h = t1 - t0;
  if (!(h > 1e-5)) return v1;
  const d = (v1 - a) / h;
  let m0 = i ? 0 : s0, m1 = 0;
  if (i) {
    const tb = i > 2 ? K[i - 4] : 0, vb = i > 2 ? K[i - 3] : v0;
    if (t0 - tb > 1e-5) m0 = slope((a - vb) / (t0 - tb), d);
  }
  if (i + 2 < n) m1 = slope(d, (K[i + 3] - v1) / (K[i + 2] - t1));
  const u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * v1 + (u3 - u2) * h * m1;
}

/** Keys added to line `K`: from their first time on they are what holds. */
function add(K, ...kv) {
  while (K.length && K[K.length - 2] >= kv[0] - 1e-6) K.length -= 2;
  K.push(...kv);
}

// ---------------------------------------------------------------- the nine
// `hands`: what his front hand (the side whose foot stands ahead) and the other one do when he is down: 'sword' leans on the
// blade, its point on the stones; 'knee' on the raised knee ('across': the forearm over it); 'floor' the fist on the ground; 'thigh' hangs on the one that
// kneels; 'chest' pressed on it; 'clip' as his own clip has it. `bow`: how far forward he hangs (1: propped, upright enough
// for a hand on the knee; 2 and more: sat back on his heel with his chest on his thigh). `tries`: how he tries to get up. `end`: how he
// dies: 'seiza' kneels, both hands on the planted blade ('lap': the blade across his knees, both hands on it); 'fall' both knees,
// then forward; 'hands' forward onto his hands; 'knee' stays on the one knee. `down`: his next form's change begins on the knee.
// `flat`: a deathblow throws him flat on his back; the change into this form begins as he lies there.
// `fist`: how a bare right hand sits on its forearm, the wrist straight (the `sword` joint off the forearm's: a fist is drawn round
// that joint's z, an open hand along it).
const GRIP = Object.freeze([0, 0, -Math.SQRT1_2, Math.SQRT1_2]), PALM = Object.freeze([Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
// `knee`, `past`, `arm`, `elbow`, `toe`, `tip`: what is round his bones where they come to the floor, m (his plates, his sleeves): a knee's middle
// over the floor it kneels on, his right and his left hand on past the wrist (`hand`: half its thickness), a wrist and an elbow that lie on it, his toes under a
// foot laid back, and on past the sole it is rolled over. `shapes`: his hands open, close and take things up, what is past a wrist is read
// off what hangs on it.
// `leg`: how thick his thigh is round its bone, near his hip and at the knee: a hand lies on it.
// `lies`: how a man who fell on his front lies: his hips' height, his trunk's pitch, his head's. `nape`: his head's as he lies on his back.
const S = (o) => Object.freeze({ front: 'knee', other: 'thigh', bow: 1, tries: 1, end: 'fall', knee: 0.07, past: [0.07, 0.07], hand: 0.035, arm: 0.055, elbow: 0.06, leg: [0.09, 0.08], toe: 0.045, tip: 0, nape: -0.2, lies: Object.freeze([0.115, 1.47, -0.24]), ...o });
export const STYLE = Object.freeze({
  ashDisciple: S({ front: 'sword', other: 'thigh', end: 'seiza', arm: 0.067, elbow: 0.074, leg: [0.104, 0.088], toe: 0.004 }),
  starlessLord: S({ front: 'sword', other: 'knee', knee: 0.121, past: [0.07, 0.104], arm: 0.075, elbow: 0.089, leg: [0.095, 0.08], toe: 0.066, lies: Object.freeze([0.14, 1.47, -0.24]) }),
  ascendant: S({ other: 'chest', down: true, past: [0.075, 0.075], arm: 0.05, leg: [0.1, 0.095], tip: 0.018, lies: Object.freeze([0.115, 1.44, -0.1]) }),
  thousandFox: S({ other: 'floor', bow: 2, past: [0.107, 0.107], hand: 0.025, arm: 0.045, elbow: 0.074, leg: [0.1, 0.1], lies: Object.freeze([0.155, 1.62, -0.24]) }),
  sheathed: S({ front: 'sword', other: 'sword', end: 'lap', past: [0.06, 0.06], leg: [0.105, 0.11] }),
  wokenOne: S({ other: 'floor', bow: 2, flat: 3, fist: GRIP, past: [0.125, 0.08], hand: 0.025, shapes: true, arm: 0.07, elbow: 0.073, leg: [0.104, 0.09], toe: 0.004, nape: 0.02, lies: Object.freeze([0.1, 1.47, -0.05]) }),
  halcyon: S({ other: 'floor', bow: 2.35, end: 'hands', fist: GRIP, knee: 0.04, past: [0.045, 0.085], arm: 0.063, elbow: 0.068, leg: [0.105, 0.075] }),
  untouched: S({ other: 'thigh', end: 'hands', fist: GRIP, past: [0.05, 0.06], arm: 0.062, leg: [0.075, 0.063], toe: 0.004 }),
  saint: S({ other: 'thigh', end: 'knee', fist: PALM, knee: 0.062, past: [0.055, 0.085], leg: [0.089, 0.077] }),
});
export const styleOf = (kitId) => STYLE[kitId] ?? STYLE.ascendant;

// ---------------------------------------------------------------- one knee
const _r = { on: 0, up: 0 };
export const KNEE = 0.07; // (a knee's middle over the floor it kneels on, for the animator: anim.js, bossBody.js)
/** Is his left hand behind his back in his guard `G` (m from its shoulder)? It stays there: how he fights. (Up behind his head it is not.) */
export const behindHim = (G) => G[P.lH + 2] < -0.12 && G[P.lH + 1] < -0.1;
export const TUCK = 1.25; // rad: a kneeling man's foot on its toes, the heel up (less, and his ankle folds further than one goes)
const LEAST = 0.06; // m: the lowest an ankle is drawn (anim.js FOOT_FLOOR)
/** How deep in the floor the toes of a foot are that is rolled by `h`, its ankle `y` over it (m; under 0: over it): their tops, where it is
 *  laid back, and their tips, longer than the sole its roll is reckoned with (`o`: `sole`, `toe`, `tip`). */
export function toesIn(o, h, y) {
  if (!(h > 1)) return 0;
  const e = o.sole.fore[o.sole.fore.length - 1], c = Math.cos(h), s = Math.sin(h);
  return Math.max((e[0] - 0.01) * s - Math.min(0.03, e[1] + o.toe) * c, (e[0] + o.tip) * s - (e[1] + 0.01) * c) - y;
}
/** The ankle of a foot rolled by `h` on the floor (as his joints stand), its toes on it → its height; `_r`: how far on it is. */
function ankleOf(o, h) {
  rollSole(o.sole, h, _r);
  const y = Math.max(LEAST, DIM.ankle + _r.up);
  return y + Math.max(0, toesIn(o, h, y + o.low));
}
/** ... and laid back on its top, under him: the furthest roll with which its toes are on the floor (a thick shoe's ankle comes no
 *  lower than `LEAST`: laid back all the way its toes would be off it). */
function laidOf(o) {
  const toes = (h) => -toesIn(o, h, ankleOf(o, h) + o.low);
  let best = 1;
  for (let h = 1.9; h < 2.65; h += 0.05) best = Math.min(best, toes(h));
  best = Math.max(0.004, best + 0.003);
  for (let h = 2.64; h > 1.9; h -= 0.02) if (toes(h) <= best) return h;
  return 1.9;
}

/** Where the knee of a leg of his (`o`) comes to the floor whose foot (side `sd`: + his left) stands with its flat spot at (x, z), rolled
 *  by `h` → [x, z]. */
function kneeAt(o, sd, x, z, h) {
  const y = ankleOf(o, h) - o.kn, kx = (x + sd * DIM.hip[0]) / 2, r2 = DIM.shin * DIM.shin - y * y - (x - kx) * (x - kx);
  return [kx, z + _r.on + Math.sqrt(Math.max(0.01, r2))];
}
/** ... and the flat spot's z of a foot whose knee is to be at `zk`. */
function footFor(o, sd, x, zk, h) {
  return zk - kneeAt(o, sd, x, 0, h)[1];
}

/** What a builder needs of him: `m` which foot stands ahead, his guard's hips and trunk, his feet's places, his sole; `low`: how far
 *  his soles are off the floor his joints stand on (soles.js `raise`), `kn` a knee's middle that is down there. */
export function himOf(G, hip, sole, low, { knee, toe, tip }) {
  const m = G[P.rF + 2] >= G[P.lF + 2] ? 1 : -1, f = m > 0 ? P.rF : P.lF, b = m > 0 ? P.lF : P.rF;
  return {
    m, sole, low, kn: knee - low, toe, tip, hid: behindHim(G), h: hip.y, hx: hip.x, hz: hip.z,
    fx: G[f], fz: G[f + 2], fw: G[m > 0 ? P.rFy : P.lFy], bx: G[b], bz: G[b + 2], bw: G[m > 0 ? P.lFy : P.rFy],
    pitch: G[P.pitch], yaw: G[P.yaw], roll: G[P.roll], px: G[P.pelvX], py: G[P.pelvY], pz: G[P.pelvZ],
    sx: G[P.spX], sy: G[P.spY], sz: G[P.spZ], nx: G[P.hdX], ny: G[P.hdY], nz: G[P.hdZ],
    was: { z: hip.z, pitch: G[P.pitch], sx: G[P.spX] }, // (where he was caught: drawnReact.js `_lines`)
  };
}

/** That man as he is caught: with his other foot ahead (`now`: 1 the right one, -1), he goes down like his mirror image, on the leg that
 *  is behind him, and changes them over as he gets up (`end`: his guard). */
export function caught(o, now) {
  if (now === o.m) return (o.end = o);
  const q = { ...o, m: now, end: o };
  for (const k of ['hx', 'fx', 'fw', 'bx', 'bw', 'yaw', 'roll', 'py', 'pz', 'sy', 'sz', 'ny', 'nz']) q[k] = -q[k];
  return q;
}

const PUT = 0.427; // m: his hips over a knee that stands on the floor, the thigh all but upright
/** `t` s, and `k` s more for each unit of `way` over `free`: who is caught far from where he goes takes longer to get there. */
const slow = (t, way, free, k, most) => Math.min(most, t + Math.max(0, Math.abs(way) - free) * k);
/** Down onto the knee of the foot behind at `tk`, and what holds there. */
function kneel(o, st, tk) {
  const { m } = o, deep = st.bow > 1, low = st.other === 'floor', zf = Math.max(o.fz, 0.14), zk = zf - 0.36, bx = m * 0.13, hk = o.kn + PUT;
  const drop = Math.max(0.1, o.h - hk); // (slowly, then faster and faster, from however low a guard)
  const g = {
    zk, hk, falls: tk,
    spot: { f: [o.fx, zf, o.fw], b: [bx, footFor(o, m, bx, zk, TUCK), m * 0.12] },
    knees: [{ foot: 'b', from: 0, land: tk, x: 0, z: 0 }],
    sit: deep ? zk - (low ? 0.24 - 1.3 * (KNEE - st.knee) : 0.19) : zk + 0.05, // (no lower on his heel than a leg folds)
  };
  const k = kneeAt(o, m, g.spot.b[0], g.spot.b[1], TUCK);
  g.knees[0].x = k[0];
  g.knees[0].z = k[1];
  g.hip = {
    x: [0.2, -0.015 * m, tk, -0.02 * m],
    y: [0.07, o.h - 0.03 * drop, 0.2, o.h - 0.2 * drop, tk, hk, tk + 0.07, hk - 0.12],
    z: [slow(0.18, o.was.z - zk - 0.02, 0.12, 0.7, tk - 0.06), zk + 0.02, tk, zk + 0.05, tk + 0.14, zk + (deep ? 0 : 0.1), tk + 0.45, g.sit],
  };
  // the blow to his balance throws him back; the knee stops, and the rest of him goes on: chest, then head
  // (bowed right down over a raised thigh his seat does not go all the way with his back: a hip folds only so far)
  const more = st.bow - 2, seat = low ? 0.12 + 0.25 * more : 0, a = low ? 0.7 + 0.2 * more : deep ? 0.62 : 0.28, c = (low ? 0.4 + 0.14 * more : deep ? 0.34 : 0.17) + seat, n = deep ? 0.2 : 0.36;
  g.pitch = [slow(0.1, o.was.pitch + 0.13, 0.3, 0.14, 0.2), -0.13, 0.27, -0.05, tk, 0.06];
  g.sx = [slow(0.1, o.was.sx + 0.08, 0.3, 0.14, 0.2), -0.08, 0.27, -0.04, tk + 0.03, 0.03];
  g.nx = [0.08, 0.1, 0.2, -0.18, tk, 0];
  if (deep) {
    // (a back that goes all the way down falls, nothing throws it: it takes as long as that takes, and his head hangs back from it)
    add(g.pitch, tk + 0.17, 0.06 + 0.24 * a, tk + 0.42, a + 0.05, tk + 0.72, a);
    add(g.sx, tk + 0.21, 0.03 + 0.27 * c, tk + 0.48, c + 0.06, tk + 0.82, c);
    add(g.nx, tk + 0.24, -0.16, tk + 0.46, 0.02, tk + 0.62, n + 0.14, tk + 0.96, n);
  } else {
    add(g.pitch, tk + 0.16, a + 0.1, tk + 0.45, a);
    add(g.sx, tk + 0.22, c + 0.1, tk + 0.52, c);
    add(g.nx, tk + 0.3, n + 0.2, tk + 0.64, n);
  }
  g.yaw = [0.12, o.yaw * 0.7, tk, 0.13 * m, tk + 0.3, 0.1 * m];
  g.roll = [tk, 0.02 * m, tk + 0.2, (low ? -0.09 - 0.2 * more : 0.05) * m];
  g.py = [tk, 0.04 * m];
  g.sy = [tk, 0, tk + 0.25, -0.05 * m];
  g.ny = [0.2, o.ny * 0.5, tk + 0.3, -0.06 * m];
  g.nz = [0.2, 0, tk + 0.3, 0.05 * m, tk + 0.7, 0.03 * m];
  g.sz = low ? [tk, 0, tk + 0.25, -0.07 * m] : [tk, 0];
  g.px = [tk, 0, tk + 0.4, -seat];
  g.pz = [tk, 0];
  g.a = a;
  g.c = c;
  g.n = n;
  // where the point of the blade he leans on is: from [x, z] a share of its length the way [rad], his elbow up or down [y] and out
  // [x]; a hand on the floor: [x, z]
  g.lean = [-0.24, zf + 0.2, -0.4, 0.8, 0.2, 0.85];
  g.stand = [0.05, zk + 0.04, 0.03, 0.8, -0.9, 0.1];
  g.staff = [0, zf + 0.78, 0.44]; // (both hands on it: its point [x, z], and how far ahead of his shoulders he holds it)
  g.floor = [0.25, zk + 0.2]; // (right under his shoulder)
  if (o.fell) {
    // (out of the air: he is on his way down, and goes on down; no stagger first)
    const to = 0.25;
    for (const K of [g.pitch, g.sx, g.nx]) while (K[0] < tk) K.splice(0, 2);
    for (const K of [g.hip.x, g.hip.z, g.pitch, g.sx, g.nx, g.yaw, g.roll, g.py, g.sy, g.ny, g.nz]) for (let i = 0; i < K.length; i += 2) K[i] = K[i] < tk ? (K[i] * to) / tk : K[i] - tk + to;
    g.hip.y = [to, hk, to + 0.07, hk - 0.12];
    g.knees[0].land = g.falls = to;
    g.fell = -1.2; // (m/s)
  }
  return g;
}

/** He tries to get up at `t`, by `k` (1: his knee leaves the floor; under it only his chest and his head do), and comes down. */
function tryUp(g, t, k = 1) {
  const { hk, zk, sit, a, c, n } = g;
  if (k > 0.5) {
    add(g.hip.y, t + 0.06, hk - 0.12, t + 0.42, hk + 0.075 * k, t + 0.58, hk + 0.06 * k, t + 0.78, hk - 0.14);
    add(g.hip.z, t, sit, t + 0.4, zk + 0.17, t + 0.58, zk + 0.15, t + 0.84, zk + 0.02, t + 1.15, sit);
    g.shake.push(t + 0.2, t + 0.66);
  }
  add(g.pitch, t, a, t + 0.22, a + 0.11 * k, t + 0.5, a - 0.05 * k, t + 0.66, a, t + 0.86, a + 0.16 * k, t + 1.2, a);
  add(g.sx, t + 0.04, c, t + 0.28, c + 0.03, t + 0.56, c - 0.15 * k, t + 0.7, c - 0.08 * k, t + 0.92, c + 0.13 * k, t + 1.28, c);
  add(g.nx, t - 0.1, n, t + 0.26, n - 0.28, t + 0.54, n - 0.46 * (0.6 + 0.4 * k), t + 0.72, n - 0.36, t + 1.0, n + 0.18 * k, t + 1.4, n);
}

/** Up over the front foot by `D`, into his guard. */
function rise(g, { m, end: o }, D) {
  const { hk, zk, sit, a, c, n } = g;
  add(g.hip.y, D - 0.72, hk - 0.12, D - 0.5, hk + 0.08, D - 0.26, o.h - 0.13, D - 0.06, o.h - 0.012, D + 0.04, o.h);
  add(g.hip.z, D - 0.8, sit, D - 0.5, zk + 0.2, D - 0.26, o.hz + 0.05, D - 0.04, o.hz);
  add(g.hip.x, D - 0.6, g.hip.x.at(-1), D - 0.35, -0.035 * m, D, o.hx);
  add(g.pitch, D - 0.86, a, D - 0.55, a + 0.14, D - 0.28, o.pitch + 0.15, D - 0.08, o.pitch + 0.03, D + 0.02, o.pitch);
  add(g.sx, D - 0.82, c, D - 0.5, c + 0.02, D - 0.24, o.sx + 0.03, D, o.sx);
  add(g.nx, D - 1, n, D - 0.64, n - 0.4, D - 0.3, o.nx - 0.08, D, o.nx);
  for (const k of ['yaw', 'roll', 'py', 'sy', 'ny', 'nz', 'sz', 'px', 'pz']) add(g[k], D - 0.5, g[k].at(-1), D, o[k]);
  if (m === o.m) g.more.push({ foot: 'b', t: D - 0.33, dur: 0.2, x: o.bx, z: o.bz, yaw: o.bw, h: 0.06, roll: 0 });
  else {
    // (the leg he knelt on comes through to the front; the other goes back behind it)
    g.more.push({ foot: 'b', t: D - 0.52, dur: 0.25, x: o.fx, z: o.fz, yaw: o.fw, h: 0.08, roll: 0 });
    g.more.push({ foot: 'f', t: D - 0.25, dur: 0.2, x: o.bx, z: o.bz, yaw: o.bw, h: 0.05, roll: 0 });
  }
  g.knees[0].to = g.more[0].t - 0.01;
}

/** His hands down there: [t, place, s to get there, ...], the front one's and the other's. */
function handsOf(g, st, tk) {
  const both = st.front === 'sword' && st.other === 'sword' ? 'staff' : '';
  g.front = [0, 'side', 0.36, tk - (st.front === 'sword' ? 0.2 : 0.1), both || st.front, 0.3];
  g.other = [0, 'side', 0.36, tk + (st.other === 'floor' ? 0.12 : -0.06), both || st.other, 0.34]; // (to the floor as his chest comes down over it)
}

function broken(D, o, st) {
  // (one who stands taller has further to fall)
  const g = kneel(o, st, 0.42 + Math.min(0.08, Math.max(0, o.h - o.kn - PUT - 0.37))), tk = g.falls;
  g.shake = [];
  g.more = [];
  handsOf(g, st, tk);
  // (bowed over his raised knee: that arm lies across it, and pushes on it whenever he means to get up)
  const arm = st.bow > 1 && st.front === 'knee', rest = (t) => arm && g.front.push(t, 'across', 0.3), push = (t) => arm && g.front.push(t, 'knee', 0.24);
  rest(tk + (st.bow > 1 ? 0.34 : 0.12));
  if (st.tries && D > (st.bow > 1 ? 3.1 : 2.9)) {
    const t = Math.min(1.5, D - 1.95); // (that he is down again before he gets up)
    push(t - 0.04);
    tryUp(g, t);
    rest(t + 0.74);
    if (D > 4.2) tryUp(g, 3.05, 0.45);
  }
  push(D - 0.96);
  rise(g, o, D);
  // up with a hand on the knee, or on the sword; then his guard
  if (st.other !== 'sword' && st.front === 'sword') g.other.push(D - 0.98, 'knee', 0.26);
  if (st.other === 'floor') g.other.push(D - 0.72, 'thigh', 0.24);
  g.front.push(D - 0.4, 'guard', 0.36);
  g.other.push(D - 0.42, 'guard', 0.36);
  g.breath = [tk + 0.48, D - 0.9];
  return g;
}

/** The deathblow taken: up off his knee and back over that foot, two steps, down over them, and into his guard as it ends; or
 *  (`e`: his pose as his clip ends) down on a knee again, where the change into his next form begins. */
function executed(D, { m: now, end: o }, st, e) {
  const { m } = o, g = kneel(e ?? o, st, 0.66), { hk } = g;
  g.m = (e ?? o).m;
  g.cross = g.m !== now; // (the foot that stood ahead goes behind)
  g.shake = [];
  g.more = [];
  g.way = true; // (his feet go after his root: drawnReact.js `_driven`)
  g.falls = 0;
  g.steps = [[0.05, 0.25, 0.09], [0.31, 0.21, 0.07]];
  // round the blow: his seat goes back, his chest and his head stay behind and he is bent double over it; then they are flung up as his
  // feet get under him, and all of him folds again
  g.hip.y = [0.07, hk + 0.05, 0.2, 0.66, 0.34, 0.69, 0.5, 0.6];
  g.hip.z = [0.08, g.zk - 0.02, 0.22, -0.1, 0.5, -0.06];
  g.hip.x = [0.5, 0];
  g.pitch = [0.07, 0.3, 0.19, 0.36, 0.34, 0.08, 0.5, 0.18];
  g.sx = [0.08, 0.36, 0.2, 0.38, 0.37, 0.12, 0.54, 0.24];
  g.nx = [0.05, 0.1, 0.14, 0.48, 0.25, 0.3, 0.4, -0.14, 0.56, 0.2];
  for (const k of ['yaw', 'roll', 'py', 'sy', 'ny', 'nz', 'sz', 'px', 'pz']) g[k] = [0.25, k === 'yaw' ? o.yaw * 0.4 : 0];
  // a hand to where it went in
  g.other = [0, 'start', 0.01, 0.05, 'chest', 0.17];
  g.front = st.front === 'sword' ? [0, 'start', 0.01, 0.05, 'wide', 0.26] : [0, 'start', 0.01, 0.05, 'side', 0.26, 0.4, 'thigh', 0.26];
  if (e) {
    g.knees[0].from = 0.52;
    add(g.hip.y, 0.5, 0.6, 0.66, hk, 0.74, e.h - 0.03, 0.9, e.h);
    add(g.hip.z, 0.4, -0.05, 0.6, g.zk + 0.04, 0.68, g.zk + 0.05, 0.9, e.hz);
    add(g.pitch, 0.66, 0.18, 0.82, e.pitch + 0.16, 1.1, e.pitch);
    add(g.sx, 0.68, 0.2, 0.88, e.sx + 0.13, 1.14, e.sx);
    add(g.nx, 0.66, 0.16, 0.96, e.nx + 0.22, D, e.nx);
    for (const k of ['yaw', 'roll', 'py', 'sy', 'ny', 'nz', 'sz', 'px', 'pz']) add(g[k], 0.66, g[k].at(-1), 0.95, e[k]);
    g.breath = [0.95, 99];
    g.stays = true;
    g.front.push(0.56, 'clip', 0.34);
    g.other.push(0.8, 'clip', 0.34);
    return g;
  }
  g.spot.b = [m * 0.16, Math.min(o.bz - 0.2, -0.36), m * 0.2];
  g.knees.length = 0;
  add(g.hip.y, 0.62, 0.54, 0.7, 0.53, D - 0.34, 0.64, D - 0.17, 0.8, D - 0.03, o.h - 0.01, D, o.h);
  add(g.hip.z, 0.72, -0.05, 0.98, o.hz, D, o.hz);
  add(g.hip.x, D, o.hx);
  add(g.pitch, 0.66, 0.42, 0.8, 0.4, 1.04, 0.18, D, o.pitch);
  add(g.sx, 0.7, 0.32, 0.86, 0.28, 1.08, 0.06, D, o.sx);
  add(g.nx, 0.78, 0.46, 0.96, 0.24, 1.13, -0.08, D, o.nx);
  for (const k of ['yaw', 'roll', 'py', 'sy', 'ny', 'nz', 'sz', 'px', 'pz']) g[k].push(0.75, g[k].at(-1), D, o[k]);
  g.more.push({ foot: 'b', t: D - 0.3, dur: 0.16, x: o.bx, z: o.bz, yaw: o.bw, h: 0.05, roll: 0 });
  g.front.push(D - 0.42, 'guard', 0.36);
  g.other.push(D - 0.38, 'guard', 0.34);
  return g;
}

/** The deathblow throws him flat on his back: his hips go out from over his foot, one leg goes up and the other after it; he sits
 *  down hard, his back after that, his arms, his head. He lies there until the change into his next form begins (`e`: as that has
 *  him), or he gets up by `D`: up on a hand, a foot under him, the other leg back through under his hips. */
function thrownDown(D, o, st, e) {
  let { m } = o;
  const { sole } = o, hk = o.kn + PUT, lie = 0.125 - o.low, zl = e ? e.hz : -0.04, HEEL = -1.25, more = [];
  rollSole(sole, HEEL, _r);
  const on = _r.on, f = { x: -m * 0.16, z: zl + 0.71 - on }, b = { x: m * 0.18, z: zl + 0.78 - on };
  if (e) {
    const [p, q] = e.m === m ? ['f', 'b'] : ['b', 'f'];
    (f.x = e[p + 'x']), (f.z = e[p + 'z'] - on), (b.x = e[q + 'x']), (b.z = e[q + 'z'] - on);
  }
  const g = { zk: 0, hk, falls: 0, shake: [], breath: [0.8, 99], supine: true, knees: [], more, way: true, heel: HEEL, back: [0.16, 0.4, 98, 99] };
  g.spot = { f: [f.x, f.z, -0.12 * m], b: [b.x, b.z, 0.2 * m] };
  g.steps = [[0.1, 0.42, 0.34]];
  more.push({ foot: 'b', t: 0.18, dur: 0.38, x: b.x, z: b.z, yaw: 0.2 * m, h: 0.2, roll: HEEL });
  g.hip = {
    x: [0.3, 0],
    y: [0.07, hk + 0.03, 0.15, hk + 0.05, 0.22, 0.49, 0.285, 0.34, 0.34, 0.175, 0.375, lie, 0.43, lie + 0.03, 0.5, lie],
    z: [0.08, -0.12, 0.2, 0.02, 0.37, zl],
  };
  g.pitch = [0.07, 0.34, 0.16, 0.16, 0.28, -0.62, 0.37, -1, 0.44, -1.42, 0.48, -1.52, 0.56, -1.45, 0.66, -1.5];
  g.sx = [0.08, 0.36, 0.22, 0.36, 0.37, 0.3, 0.47, 0, 0.54, -0.05, 0.66, 0];
  const hn = st.nape; // (what of his hair or his collar is under his head: it comes down last)
  g.nx = [0.05, 0.1, 0.15, 0.5, 0.34, 0.5, 0.48, 0.46, 0.6, hn - 0.1, 0.68, hn + 0.1, 0.8, hn];
  g.yaw = [0.25, 0.12 * m, 0.45, 0];
  for (const k of ['roll', 'py', 'sy', 'ny', 'nz', 'sz', 'px', 'pz']) g[k] = [0.25, 0];
  g.front = [0, 'start', 0.01, 0.05, 'chest', 0.15, 0.2, 'up', 0.16, 0.38, 'slap', 0.2];
  g.other = [0, 'start', 0.01, 0.04, 'up', 0.22, 0.4, 'slap', 0.23];
  // (a hand he keeps behind his back comes out from under him)
  const kept = o.hid ? (m < 0 ? 'front' : 'other') : '';
  if (kept) (g.out = true), (g[kept] = [0, 'start', 0.01, 0.1, 'out', 0.2, 0.36, 'slap', 0.16]);
  // (thrown further than a man falls: he is longer in the air)
  const far = Math.max(0, Math.min(1, (-0.45 - zl) / 0.35));
  if (far > 0) {
    const late = (K, n = 2) => { for (let i = 0; i < K.length; i += n) if (K[i] > 0.12) K[i] = 0.12 + (K[i] - 0.12) * (1 + 0.3 * far); };
    g.hip.z[3] -= 0.24 * far;
    for (const K of [g.hip.y, g.hip.z, g.pitch, g.sx, g.nx]) late(K);
    late(g.front, 3);
    late(g.other, 3);
    for (const q of more) q.dur *= 1 + 0.2 * far;
    g.steps[0][1] += 0.08 * far;
  }
  // (dazed: his head rolls over to one side)
  add(g.ny, 0.85, 0, 1.3, 0.4 * m);
  if (e) {
    const t = D - 0.45;
    add(g.ny, t - 0.25, 0.4 * m, D - 0.1, e.ny);
    add(g.hip.x, t, 0, D, e.hx);
    add(g.hip.y, t, lie, D, e.h);
    add(g.hip.z, t, zl, D, e.hz);
    add(g.pitch, t, -1.5, D, e.pitch);
    add(g.sx, t, 0, D, e.sx);
    add(g.nx, t, hn, D, e.nx);
    for (const k of ['yaw', 'roll', 'py', 'sy', 'nz', 'sz', 'px', 'pz']) add(g[k], t, 0, D, e[k]);
    g.front.push(t, 'clip', 0.42);
    g.other.push(t, 'clip', 0.42);
    g.lies = true;
    return g;
  }
  // up: he sits up and rolls onto that hand, a foot under him; his hips come off the floor over the two of them, the other leg goes
  // back through under him; then over the front foot and up (the way round his guard is)
  const u = D - 1.3, was = m, same = o.end.m === m;
  ({ m } = o = o.end);
  const [front, other] = same ? [g.front, g.other] : [g.other, g.front];
  if (!same) g.turns = u; // (s: from here on the raised knee is the other one)
  g.breath = [0.8, u];
  g.back[2] = u + 0.12;
  g.back[3] = u + 0.42;
  add(g.nx, u - 0.12, hn, u + 0.1, 0.42, u + 0.42, 0.16, u + 0.8, -0.2, D, o.nx);
  add(g.ny, u - 0.12, 0.4 * was, u + 0.12, 0.05 * m, D - 0.2, o.ny);
  add(g.sx, u - 0.04, 0, u + 0.14, 0.26, u + 0.4, 0.34, u + 0.86, 0.24, D, o.sx);
  add(g.pitch, u, -1.5, u + 0.24, -0.78, u + 0.42, -0.3, u + 0.7, 0.06, u + 0.94, 0.46, u + 1.08, 0.34, D, o.pitch);
  add(g.roll, u + 0.08, 0, u + 0.36, -0.44 * m, u + 0.52, -0.62 * m, u + 0.68, -0.52 * m, u + 0.95, -0.06 * m, D - 0.06, o.roll);
  add(g.yaw, u + 0.1, 0, u + 0.42, -0.3 * m, u + 0.75, -0.14 * m, D, o.yaw);
  for (const k of ['py', 'sy', 'nz', 'sz', 'px', 'pz']) add(g[k], u + 0.5, 0, D, o[k]);
  add(g.hip.y, u + 0.26, lie, u + 0.44, 0.24, u + 0.6, 0.38, u + 0.8, 0.46, u + 0.98, 0.62, u + 1.14, o.h - 0.08, D - 0.05, o.h - 0.01, D + 0.02, o.h);
  add(g.hip.z, u, zl, u + 0.32, -0.07, u + 0.62, 0.01, u + 0.9, o.hz + 0.05, D, o.hz);
  add(g.hip.x, u + 0.1, 0, u + 0.45, -0.03 * m, D, o.hx);
  more.push({ foot: same ? 'f' : 'b', t: u + 0.1, dur: 0.24, x: o.fx, z: o.fz, yaw: o.fw, h: 0.08, roll: 0 });
  more.push({ foot: same ? 'b' : 'f', t: u + 0.52, dur: 0.27, x: o.bx, z: o.bz, yaw: o.bw, h: 0.07, roll: 0.3 });
  g.floor = [0.42, -0.2];
  other.push(u - 0.02, 'floor', 0.26, u + 0.74, 'guard', 0.44);
  front.push(u + 0.06, 'knee', 0.36, u + 0.8, 'guard', 0.4);
  if (kept) g[kept].splice(-3, 3, u + 0.72, 'side', 0.26, u + 0.96, 'guard', 0.34); // (and goes back there, round his side)
  return g;
}

/** The death. The steps of it: one knee, the other, and then whatever is left. */
function death(D, o, st) {
  // (on one knee for a moment only: he has no time to go down over it)
  const g = kneel(o, D > 3.2 || st.bow <= 1 ? st : { ...st, bow: 1, other: 'thigh' }, 0.48), tk = g.falls, { m } = o, { zk, hk } = g;
  g.shake = [];
  g.more = [];
  g.breath = null;
  handsOf(g, st, tk);
  if (st.end === 'knee') {
    // (on the one knee, an arm half raised to the hero: it sinks as he goes out)
    g.front = [tk - 0.1, 'knee', 0.3];
    g.other = [0.1, 'offer', 0.45];
    g.sinks = 1.95;
    add(g.pitch, 1.1, g.a, 1.7, g.a - 0.06, 2.5, g.a + 0.16);
    add(g.sx, 1.2, g.c, 1.75, g.c - 0.08, 2.6, g.c + 0.16);
    add(g.nx, 1.15, g.n, 1.6, g.n - 0.34, 2.0, g.n - 0.3, 2.7, g.n + 0.26);
    return g;
  }
  if (st.tries && D > 3.2) tryUp(g, 1.05, 0.9);
  // the second knee: the foot ahead comes back beside the other
  const t2 = D > 3.2 ? 2.35 : 1.02, fx = -m * 0.13, sits = st.end === 'seiza' || st.end === 'lap', LAID = laidOf(o), roll = sits ? LAID : TUCK, z2 = zk + 0.015;
  const back = (sd, x) => footFor(o, sd, x, z2, roll);
  g.more.push({ foot: 'f', t: t2 - 0.38, dur: 0.36, x: fx, z: back(-m, fx), yaw: 0, h: 0.07, roll });
  const k2 = kneeAt(o, -m, fx, back(-m, fx), roll);
  g.knees.push({ foot: 'f', from: t2 - 0.11, land: t2, x: k2[0], z: k2[1] });
  if (sits) {
    // the first foot lies back too, and he sits down on them
    g.more.push({ foot: 'b', t: t2 + 0.03, dur: 0.18, x: m * 0.13, z: footFor(o, m, m * 0.13, zk, LAID), yaw: 0, h: 0.02, roll: LAID });
    add(g.hip.x, t2, 0);
    add(g.hip.z, t2 - 0.3, g.hip.z.at(-1), t2, zk + 0.08, t2 + 0.16, zk + 0.05, t2 + 0.46, zk - 0.345);
    add(g.hip.y, t2 + 0.1, hk - 0.12, t2 + 0.46, hk - 0.24); // (as low as his thighs let him: `perform`)
    add(g.pitch, t2 - 0.2, 0.26, t2 + 0.05, 0.12, t2 + 0.3, 0.3, t2 + 0.62, 0.12);
    add(g.sx, t2 - 0.1, 0.16, t2 + 0.1, 0.06, t2 + 0.4, 0.2, t2 + 0.75, 0.14);
    add(g.nx, t2 - 0.2, 0.36, t2 + 0.12, 0.1, t2 + 0.42, 0.12, t2 + 0.95, 0.62);
    for (const k of ['yaw', 'roll', 'py', 'sy', 'ny', 'nz']) add(g[k], t2 - 0.2, g[k].at(-1), t2 + 0.3, 0);
    // both hands on the hilt before him, or on the blade across his knees
    const lap = st.end === 'lap';
    g.front = [tk - 0.14, 'sword', 0.24, t2 + (lap ? 0.14 : 0.06), lap ? 'lap' : 'plant', lap ? 0.44 : 0.34];
    g.other = [tk - 0.08, 'thigh', 0.3, t2 + (lap ? 0.24 : 0.1), lap ? 'lap' : 'plant', 0.36];
    return g;
  }
  for (const k of ['yaw', 'roll', 'py', 'sy', 'ny', 'nz', 'px']) add(g[k], t2 - 0.2, g[k].at(-1), t2 + 0.25, k === 'yaw' ? 0.1 * m : k === 'roll' ? -0.03 * m : 0);
  // upright on both knees for a moment, his arms hanging
  const tf = t2 + 0.3, on = st.end === 'hands';
  add(g.hip.x, t2, 0);
  add(g.hip.z, t2 - 0.25, g.hip.z.at(-1), t2, zk + 0.06, t2 + 0.22, zk + 0.02);
  add(g.pitch, t2 - 0.2, 0.26, t2 + 0.02, 0.08, tf, 0.12);
  add(g.sx, t2 - 0.15, 0.16, t2 + 0.06, 0.05, tf + 0.04, 0.12);
  add(g.nx, t2 - 0.15, 0.36, t2 + 0.1, 0.22, tf + 0.05, 0.5);
  if (on) {
    // forward onto his hands: his shoulders come down to where a bent arm has the floor
    add(g.hip.z, tf, zk + 0.02, tf + 0.38, zk - 0.09);
    add(g.pitch, tf + 0.36, 1.16, tf + 0.5, 1.09, tf + 1.3, 1.17);
    add(g.sx, tf + 0.38, 0.46, tf + 0.62, 0.38, tf + 1.4, 0.5);
    add(g.nx, tf + 0.4, -0.05, tf + 0.66, 0.34, tf + 1.3, 0.5);
    g.floor = [0.23, zk + 0.5];
    g.front = [tk - 0.18, 'thigh', 0.3, tf + 0.08, 'floor', 0.24];
    g.other = [tk, 'thigh', 0.3, tf + 0.12, 'floor', 0.24];
    return g;
  }
  // over he goes: a hand gets to the floor and gives, his chest, his head; he lies on it all, one knee drawn out to the side, that arm
  // bent before his face and the other one where it was left, along his side
  const lies = zk + 0.425, [ly, lp, ln] = st.lies, fore = st.front === 'sword' ? -1 : -m, hid = o.hid && fore > 0; // (`fore`: that hand's side; the left one stays behind the back of who has it there)
  // (his thighs tip over his knees, faster and faster)
  add(g.hip.z, tf, zk + 0.02, tf + 0.3, zk + 0.16, tf + 0.42, zk + 0.276, tf + 0.5, zk + 0.365, tf + 0.56, zk + 0.413, tf + 0.62, lies);
  add(g.hip.y, tf + 0.4, 0.36, tf + 0.6, ly - o.low);
  add(g.pitch, tf + 0.3, 0.78, tf + 0.57, lp + 0.02, tf + 0.66, lp - 0.04, tf + 0.8, lp);
  add(g.sx, tf + 0.3, 0.2, tf + 0.54, 0.06, tf + 0.74, 0.05);
  add(g.nx, tf + 0.3, 0.1, tf + 0.54, ln - 0.18, tf + 0.7, ln + 0.04, tf + 0.9, ln);
  add(g.ny, tf + 0.35, 0, tf + 0.7, hid ? -0.5 : 0.5 * fore);
  for (const n of g.knees) n.to = tf + 0.6;
  g.lay = [tf + 0.3, tf + 0.62];
  for (const [k, sd, x, t, far] of [['b', m, m * 0.15, tf + 0.38, 0.71], ['f', -m, fx, tf + 0.46, 0.8]]) {
    // (`far`: how far from his hip its ankle comes to lie)
    rollSole(o.sole, LAID, _r);
    g.more.push({ foot: k, t, dur: 0.16, x: x + sd * 0.02, z: lies - far - _r.on, yaw: 0, h: 0.03, roll: LAID });
  }
  g.floor = [0.2, zk + 0.72];
  const takes = [tk, 'thigh', 0.35, t2, 'side', 0.3, tf + 0.16, 'floor', 0.18, tf + 0.42, 'flung', 0.2];
  const trails = [tk, 'thigh', 0.35, t2, 'side', 0.3, tf + 0.22, 'left', 0.34];
  (hid ? trails : takes)[0] -= 0.18; // (on the thigh that is drawn up as it comes up)
  g.front = hid ? trails : takes;
  g.other = hid ? takes : trails;
  return g;
}

/** A jump out of reach: down over the pushing leg, off it, the foot on the far side down first, the other after it. `way`: the
 *  root's own, model m (x to his left, z ahead). */
function away(D, o, wx, wz) {
  const l = Math.hypot(wx, wz) || 1, ux = wx / l, uz = wz / l, side = Math.abs(ux) > 0.6;
  const g = { m: o.m, hip: {}, more: [], knees: [], shake: [], spot: { f: [o.fx, o.fz, o.fw], b: [o.bx, o.bz, o.bw] }, hop: true };
  g.hip.y = [0.07, o.h - 0.1, 0.17, o.h - 0.02, 0.24, o.h - 0.04, 0.34, o.h - 0.19, D + 0.02, o.h - 0.1, D + 0.2, o.h];
  g.hip.x = [0.1, o.hx - ux * 0.02, D, o.hx + ux * 0.05, D + 0.2, o.hx];
  g.hip.z = [0.1, o.hz - uz * 0.02, D, o.hz + uz * 0.05, D + 0.2, o.hz];
  // his chest stays behind his hips as they go, and comes past them as they stop
  g.pitch = [0.08, o.pitch - uz * 0.2, 0.2, o.pitch - uz * 0.12, 0.35, o.pitch + uz * 0.12, D + 0.16, o.pitch];
  g.roll = [0.08, o.roll + ux * 0.12, 0.2, o.roll + ux * 0.08, 0.35, o.roll - ux * 0.13, D + 0.16, o.roll];
  g.nx = [0.12, o.nx + uz * 0.12, 0.38, o.nx - uz * 0.1, D + 0.2, o.nx];
  g.nz = [0.12, o.nz - ux * 0.08, 0.38, o.nz + ux * 0.08, D + 0.2, o.nz];
  g.off = side ? (ux > 0) === (o.m > 0) ? 'b' : 'f' : uz > 0 ? 'f' : 'b'; // the foot on the far side
  return g;
}

/** The lines of reaction `kind` over `D` s for a man like `o` (himOf; `e`: as its clip leaves him, if his next form begins there), or null. */
export function programOf(kind, D, o, st, wx, wz, e) {
  const g = kind === 'broken' ? broken(D, o, st) : kind === 'executed' ? (st.flat ? thrownDown(D, o, st, e) : executed(D, o, st, e)) : kind === 'death' ? death(D, o, st)
    : kind === 'backstep' || kind === 'sidestep' ? away(D, o.end, wx, wz) : null;
  // (an arm that is not told yet hangs, on its way from where he had it)
  for (const L of [g?.front, g?.other]) if (L && L[0] > 0) L.unshift(0, 'side', 0.36);
  return g;
}
