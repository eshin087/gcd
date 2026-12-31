import { DIM } from '../../player/heroDims.js';
import { BEHIND } from './poses.js';
import { TUNING } from './tuning.js';
import { ANK, clamp, curve, fly, gripAt, handAt } from './drawnFlight.js';
import { own } from './drawnMoves.js';
import { GUARDS_D, TALL, raised } from './drawnStand.js';

// HOW XIN YI GOES DOWN AND COMES UP AGAIN, AND WHAT HE DOES WHEN HE DOES NOT STRIKE, AS HE IS DRAWN (`?anatomy=poses`;
// ADR-boss-anatomy): the kneel and the coat thrown open (into phase 2), the fall on his back and the rising off his heels (into
// phase 3), the Bend, the Stop, his waiting and the entrance. moves.js has the same for the fight.

const NONE = { hip: 0, hipX: 0, hipZ: 0, spY: 0, spZ: 0, roll: 0, hdZ: 0 };
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// ================================================================ on the floor
const LONG = 0.968; // from the body's joint to the ankles of a man stretched out
const HEELS = 0.04; // where his heels stay, ahead of his root (he lies behind them, away from who threw him down)
const LYING = 1.53;
/** m: his root is that high while he goes on his back, so that his legs are the clip's (footwork.js) and nothing lifts him off his
 *  knees (joints.js); `clear` lets him down by as much. */
const FREE = 0.053;
const clear = (keys, high) => keys.map(([s, k]) => {
  const m = high(s) / TUNING.scale, F = (f) => (f ? [f[0], (f.length === 2 ? ANK : f[1]) - m, f[f.length - 1]] : undefined), o = { ...k };
  if (!(m > 0)) return [s, k];
  if (k.bY !== undefined) o.bY = k.bY - m;
  if (k.rF) o.rF = F(k.rF);
  if (k.lF) o.lF = F(k.lF);
  return [s, o];
});
/** Stretched out, leaning back by `a` rad over his heels; at LYING he lies on his back. */
function plank(a, o = {}) {
  const c = Math.cos(a), s = Math.sin(a), arm = 0.53, ankle = [HEELS + 0.05 * c - 0.05 * s, 0.05 * s + ANK * c]; // (z, y: his heel is what stands)
  // (his arms hang; on the floor they lie flung out)
  const d = Math.min(arm, Math.max(0.02, ankle[1] + (LONG + 0.4) * c - 0.055)), r = Math.sqrt(Math.max(0, arm * arm - d * d)), hand = [0.02 + 0.95 * r, -c * d - 0.24 * s * r, -s * d + 0.24 * c * r], toes = smooth(0.5, 1.5, a);
  return {
    ...NONE, yaw: 0, bX: 0, pitch: -a, bY: ankle[1] + LONG * c - DIM.pivot, bZ: ankle[0] - LONG * s, spX: 0, hdX: 0.02, hdY: 0,
    rH: [-hand[0], hand[1], hand[2]], rP: [-0.6 - 0.4 * s, -0.3, -0.5 * c], lH: hand, lP: [0.6 + 0.4 * s, -0.3, -0.5 * c],
    rF: [-0.13, ankle[1], ankle[0]], lF: [0.13, ankle[1], ankle[0]], rFy: -0.3 - 0.25 * toes, lFy: 0.3 + 0.25 * toes, rK: [-0.15, 0.3 * s, 1], lK: [0.15, 0.3 * s, 1], flat: 0.05 + 0.9 * (1 - smooth(0.12, 0.6, a)), ...o,
  };
}
/** (one knee a little up: it goes straight as something takes hold of him) */
const laid = (k) => { const p = plank(LYING); return { ...p, hdX: -0.04, hdY: 0.22, rF: [-0.15, p.rF[1], p.rF[2] - 0.13 * k], rK: [-0.35, 0.3 + 0.6 * k, 1] }; };
const LAID = laid(1);
/** How far he leans back `s` s into the rising. */
const lean = curve([[0, [LYING]], [0.34, [LYING]], [0.6, [1.38]], [1.2, [0.55]], [1.62, [0.02]], [1.76, [-0.045]], [1.98, [0]]]);

/** The Still Hand as he holds it after the rising and against a bolt: the palm where the fight has it (`at`). */
const HELD = { ...NONE, yaw: -0.18, hip: -0.05, pitch: -0.02, spX: -0.03, bY: -0.05, bX: 0, bZ: -0.05, hdX: 0.02, hdY: 0.2, rP: [-0.6, -0.8, -0.2], lH: [0.13, -0.42, 0.08], lP: [0.4, -0.3, -1], rF: [-0.17, -0.22], lF: [0.15, 0.09], rFy: -0.45, lFy: 0.15, rK: [-0.25, 0, 1], lK: [0.22, 0, 1], flat: 0.95 };
const held = (at, o = {}) => ({ ...HELD, ...o, rH: gripAt({ ...HELD, ...o }, -1, raised(handAt(at, -1), TALL)) });
const FOLDED = { rH: [0.19, -0.07, 0.21], rP: [-0.9, -0.5, 0.1], lH: [-0.19, -0.14, 0.24], lP: [0.9, -0.5, 0.1] };
const THROWN = { rH: [-0.44, 0.06, 0.1], rP: [-0.4, -0.7, -0.5], lH: [0.44, 0.06, 0.1], lP: [0.4, -0.7, -0.5] };
const OUT = { rH: [-0.47, 0.0, 0.0], rP: [-0.4, -0.6, -0.7], lH: [0.47, 0.0, 0.0], lP: [0.4, -0.6, -0.7] };

export const FALL_D = {
  /** A Hundred Iron Seeds: a step of the left foot and he comes down on the other knee, sitting on its heel, his head bowed; his arms go
   *  out low and fold over his chest, and as he comes up out of it they throw the coat open. */
  ironSeeds: { recovery: () => [], beats: [(I, old, b) => {
    // (as deep as this he is let down on his knee: joints.js `meant`)
    const t = (x) => x - (b.W + b.H), DOWN = { rF: [-0.14, ANK + 0.07, -0.1], lF: [0.16, 0.34], rFy: -0.12, lFy: 0.12, rK: [-0.1, -0.5, 1], lK: [0.2, 0.3, 1], flat: 0.6 };
    const kneel = (o) => ({ ...NONE, yaw: -0.05, bX: 0.0, bY: -0.59, bZ: 0.0, pitch: 0.12, spX: 0.1, hdX: 0.3, hdY: 0, ...DOWN, ...o });
    return own(I, b, [
      [t(0.13), { ...NONE, yaw: -0.1, bX: -0.02, bY: -0.1, bZ: -0.01, pitch: 0.08, spX: 0.08, hdX: 0.08, hdY: 0.05, rH: [-0.16, -0.42, 0.1], rP: [-0.4, -0.3, -0.9], lH: [0.13, -0.42, 0.06], lP: [0.4, -0.3, -0.9], lF: [0.17, ANK + 0.05, 0.22], lFy: 0.12, flat: 0.95 }],
      [t(0.27), { ...NONE, yaw: -0.08, bX: 0.0, bY: -0.26, bZ: 0.03, pitch: 0.16, spX: 0.14, hdX: 0.18, rH: [-0.2, -0.42, 0.0], lH: [0.2, -0.42, 0.0], ...DOWN, rF: [-0.16, ANK, -0.08], rK: [-0.2, 0, 1], flat: 0.85 }],
      [t(0.46), kneel({ pitch: 0.2, spX: 0.18, bY: -0.57, hdX: 0.36, rH: [-0.24, -0.4, 0.0], rP: [-0.4, -0.2, -0.9], lH: [0.24, -0.4, 0.0], lP: [0.4, -0.2, -0.9] })],
      [t(0.58), kneel({ pitch: 0.18, spX: 0.18, bY: -0.6, hdX: 0.4, rH: [-0.26, -0.38, 0.02], rP: [-0.4, -0.3, -0.9], lH: [0.26, -0.38, 0.02], lP: [0.4, -0.3, -0.9] })],
      [t(0.85), kneel({ pitch: 0.08, spX: 0.04, bY: -0.585, hdX: 0.24, rH: [-0.37, -0.22, 0.12], rP: [-0.4, -0.7, -0.6], lH: [0.37, -0.22, 0.12], lP: [0.4, -0.7, -0.6] })],
      [t(1.15), kneel({ pitch: 0.03, spX: -0.05, bY: -0.58, hdX: 0.12, rH: [-0.43, -0.06, 0.14], rP: [-0.4, -0.85, -0.3], lH: [0.43, -0.06, 0.14], lP: [0.4, -0.85, -0.3] })],
      [t(1.45), kneel({ pitch: 0.12, spX: 0.14, bY: -0.585, hdX: 0.26, rH: [-0.02, 0.0, 0.38], rP: [-0.9, -0.5, 0], lH: [0.04, -0.1, 0.38], lP: [0.9, -0.5, 0] })],
      [t(1.7), kneel({ pitch: 0.24, spX: 0.3, bY: -0.6, hdX: 0.36, ...FOLDED })],
      [t(1.86), kneel({ pitch: 0.28, spX: 0.36, bY: -0.605, hdX: 0.4, ...FOLDED, rH: [0.21, -0.09, 0.18], lH: [-0.21, -0.16, 0.21] })],
      [0, { ...NONE, yaw: 0, bX: 0, bY: -0.25, bZ: 0.1, pitch: -0.04, spX: -0.14, hdX: 0.0, hdY: 0, ...THROWN, ...DOWN, rF: [-0.15, ANK + 0.05, -0.12], rK: [-0.2, -0.2, 1], flat: 0.8 }],
      [0.09, { ...NONE, yaw: 0, bY: -0.07, bZ: 0.11, pitch: -0.12, spX: -0.2, hdX: -0.1, ...OUT }],
      [0.3, { ...NONE, yaw: -0.05, bY: -0.05, bZ: 0.1, pitch: -0.05, spX: -0.1, hdX: 0, rH: [-0.36, -0.24, 0.02], lH: [0.36, -0.26, 0.0], rF: [-0.17, -0.1], rFy: -0.35, rK: [-0.2, 0, 1], lF: [0.17, 0.3], flat: 0.95 }],
    ], { turns: null });
  }] },

  /** The Rising: his chest leads, his head and his arms hang after it, and he turns up over his heels in one piece without a hand; he
   *  settles, folds his arms and throws them open with the ring; then the right palm is up before him, and held. */
  rising: {
    beats: [(I, old, b) => {
      const t = (x) => x - (b.W + b.H), up = [], high = curve([[t(0), [FREE]], [t(1.32), [FREE]], [t(1.6), [0]], [9, [0], 'l']]);
      for (let s = 0; s < 1.97; s += 0.06) {
        const a = lean(s)[0], after = clamp((lean(s - 0.1)[0] - a) * 1.4, 0, 0.3) * (a < 1.2 ? 1 : 0), p = s < 0.34 ? laid(1 - smooth(0.06, 0.34, s)) : plank(a);
        const c = Math.cos(after), n = Math.sin(after), R = (v) => [v[0], v[1] * c - v[2] * n, v[1] * n + v[2] * c]; // (his arms come after him)
        up.push([t(s), { ...p, rH: R(p.rH), lH: R(p.lH), spX: -0.08 * smooth(0.3, 0.6, s) * (1 - smooth(1.4, 1.8, s)), hdX: -0.04 - 0.3 * smooth(0.36, 0.7, s) * (1 - smooth(1.05, 1.6, s)) + 0.1 * smooth(1.3, 1.7, s), hdY: 0.22 * (1 - smooth(0.9, 1.5, s)) }]);
      }
      return own(I, b, [
        ...clear(up, (s) => high(s)[0]),
        [t(2.14), { ...plank(0), bY: -0.13, bZ: 0.03, pitch: 0.12, spX: 0.22, hdX: 0.05, ...FOLDED }],
        [0, { ...plank(0), bY: -0.04, bZ: 0.06, pitch: -0.1, spX: -0.18, hdX: -0.06, ...THROWN }],
        [0.1, { ...plank(0), bY: -0.035, bZ: 0.06, pitch: -0.13, spX: -0.22, hdX: -0.1, ...OUT }],
      ], { turns: null, flights: (s) => high(s)[0], afloat: FREE });
    }],
    recovery: (I, keys) => {
      const K = held(keys[0][1]);
      return [
        [0.02, { ...K, bZ: 0.0, pitch: -0.05, spX: -0.12, rH: [-0.24, -0.2, 0.24], rP: [-0.6, -0.6, -0.5], lH: [0.3, -0.34, 0.02], rF: [-0.17, ANK + 0.05, -0.07] }],
        [0.13, { ...K, rH: raised(K.rH, -0.09) }],
        [0.25, K],
        [0.6, { ...K, spX: -0.05, bY: -0.044, rH: [K.rH[0], K.rH[1] - 0.004, K.rH[2] + 0.006] }],
        [1, K],
      ];
    },
  },
};

// ================================================================ his clips
/** Poses by the clock to the keys of a clip: his feet by their legs where they are in the air, `high`: his root over the floor. */
const dense = (G, keys, high) => fly(clear(keys, high), { from: G, turns: null, flights: high, afloat: FREE }).map(([t, { s, ...k }]) => [t, k]);
/** The pelvis `y` m over the floor and `z` ahead of his root, he leaning back by `a`. */
const seated = (y, z, a) => ({ ...NONE, bX: 0, pitch: -a, bY: y + 0.1 * Math.cos(a) - DIM.pivot, bZ: z - 0.1 * Math.sin(a) });
const WAIT = {
  ...NONE, bX: -0.025, bY: -0.022, bZ: 0, pitch: -0.01, yaw: 0, spX: 0.02, hdX: 0.14, hdY: 0, rF: [-0.12, -0.01], lF: [0.14, 0.05], rFy: -0.15, lFy: 0.3, rK: [-0.1, 0, 1], lK: [0.2, 0, 1], flat: 1,
  rH: [0.16, -0.36, -0.2], rP: [-0.6, -0.2, -0.9], ...BEHIND,
};
const BECKON = { rH: [0.02, -0.08, 0.46], rP: [-0.5, -0.9, 0.2], sw: [0.4, -1.3] }, CURL = { rH: [0.02, 0.0, 0.39], rP: [-0.45, -0.8, 0.4], sw: [0.4, -0.5] };

export const CLIPS_D = {
  /** THE FALL: struck in the chest, one step back that does not hold him; he sits down behind it and goes over, back, shoulders, head
   *  and arms one after the other, and lies where his heels are at his root. */
  executed: (G) => dense(G, [
    [0, { ...seated(0.84, -0.04, 0.1), yaw: -0.12, spX: -0.08, hdX: 0.3, hdY: 0.1, rH: [-0.14, -0.14, 0.36], rP: [-0.7, -0.6, -0.2], lH: [0.14, -0.1, 0.36], lP: [0.7, -0.6, -0.2], rF: [-0.17, -0.16], lF: [0.16, 0.13], rFy: -0.4, lFy: 0.2, rK: [-0.25, 0, 1], lK: [0.22, 0, 1], flat: 0.95 }],
    [0.07, { ...seated(0.8, -0.15, 0.34), yaw: -0.12, spX: -0.16, hdX: 0.48, rH: [-0.12, 0.0, 0.44], lH: [0.12, 0.04, 0.44], rF: [-0.18, ANK + 0.07, -0.3], flat: 0.8 }],
    [0.13, { ...seated(0.7, -0.29, 0.48), yaw: -0.1, spX: -0.14, hdX: 0.5, rH: [-0.18, 0.1, 0.42], lH: [0.18, 0.14, 0.42], rF: [-0.2, -0.46], rFy: -0.6, rK: [-0.4, 0.1, 1], flat: 0.75 }],
    [0.2, { ...seated(0.5, -0.45, 0.58), yaw: -0.07, spX: -0.08, hdX: 0.5, rH: [-0.26, 0.2, 0.34], rP: [-0.8, -0.5, -0.1], lH: [0.26, 0.24, 0.32], lP: [0.8, -0.5, -0.1], rF: [-0.2, -0.4], lF: [0.16, 0.13], flat: 0.5 }],
    [0.27, { ...seated(0.27, -0.6, 0.68), yaw: -0.04, spX: 0.0, hdX: 0.5, rH: [-0.34, 0.2, 0.22], lH: [0.34, 0.24, 0.2], rF: [-0.2, -0.32], lF: [0.17, 0.18, 0.12], lK: [0.25, 0.3, 1], flat: 0.4 }],
    [0.33, { ...seated(0.125, -0.68, 0.78), yaw: -0.02, spX: 0.1, hdX: 0.52, rH: [-0.4, 0.14, 0.12], lH: [0.4, 0.18, 0.1], rF: [-0.2, -0.26], rK: [-0.35, 0.5, 0.9], lF: [0.18, 0.33, 0.1], lK: [0.25, 0.5, 0.9], flat: 0.3 }],
    [0.4, { ...seated(0.105, -0.735, 1.18), yaw: 0, spX: 0.08, hdX: 0.5, rH: [-0.43, 0.1, 0.06], rP: [-0.6, -0.2, -0.8], lH: [0.43, 0.14, 0.05], lP: [0.6, -0.2, -0.8], rF: [-0.19, -0.18], lF: [0.18, 0.42, 0.16] }],
    [0.46, { ...seated(0.1, -0.765, 1.5), spX: 0.0, hdX: 0.36, rH: [-0.44, 0.02, 0.02], lH: [0.44, 0.06, 0.03], rF: [-0.18, -0.12], lF: [0.17, 0.36, 0.2], flat: 0.2 }],
    [0.52, { ...seated(0.118, -0.78, 1.46), spX: -0.03, hdX: -0.12, rH: [-0.45, -0.08, -0.05], lH: [0.45, -0.05, -0.04], rF: [-0.17, -0.06], lF: [0.16, 0.2, 0.2], flat: 0.12 }],
    [0.58, { ...seated(0.1, -0.788, 1.53), spX: 0.0, hdX: 0.03, hdY: 0.1, rH: [-0.44, -0.12, -0.03], lH: [0.45, -0.1, -0.05], rF: [-0.16, -0.01], rK: [-0.3, 0.6, 0.8], lF: [0.15, ANK + 0.02, 0.15], flat: 0.08 }],
    [0.68, { ...seated(0.098, -0.793, 1.54), hdX: -0.05, hdY: 0.18, rH: [-0.44, -0.14, -0.05], lH: [0.44, -0.12, -0.05], rF: [-0.15, 0.0], lF: [0.14, ANK, 0.04], lK: LAID.lK, flat: 0.05 }],
    [0.85, { ...LAID, spX: 0.02 }],
    [1.6, { ...LAID }],
    [0.5 + TUNING.fall.lie, { ...LAID }],
  ], (t) => FREE * smooth(0.2, 0.32, t)),

  /** THE BEND: his knees go forward over his toes and he goes back over them, trunk, head and arms one after the other, until his chest
   *  is flat to the hall's ceiling; he comes up from the knees, his head last. */
  bend: (G) => {
    const T = TUNING.bend.open, BENT = { ...NONE, yaw: -0.08, bX: 0, bY: -0.42, bZ: 0.08, pitch: -1.0, hipX: -0.1, spX: -0.36, hdX: -0.34, hdY: 0.06, rK: [-0.25, 0.2, 1], lK: [0.25, 0.2, 1], flat: 0.62 };
    return [
      [0, { ...NONE, yaw: -0.1, bY: -0.14, bZ: 0.03, pitch: -0.12, spX: 0.02, hdX: 0.16, hdY: 0.1, rH: [-0.14, -0.14, 0.34], rP: [-0.6, -0.7, -0.2], lH: [0.14, -0.16, 0.32], lP: [0.6, -0.7, -0.2], rK: G.rK, lK: G.lK, flat: 0.85 }],
      [0.055, { ...NONE, yaw: -0.09, bY: -0.3, bZ: 0.06, pitch: -0.5, spX: -0.1, hdX: 0.12, rH: [-0.22, 0.02, 0.34], lH: [0.24, 0.02, 0.32], rK: BENT.rK, lK: BENT.lK, flat: 0.66 }],
      [0.11, { ...BENT, bY: -0.42, pitch: -0.95, spX: -0.26, hdX: -0.12, rH: [-0.36, 0.16, 0.14], rP: [-0.5, -0.4, -0.8], lH: [0.38, 0.18, 0.1], lP: [0.5, -0.4, -0.8] }],
      [0.18, { ...BENT, rH: [-0.4, 0.14, -0.16], lH: [0.42, 0.16, -0.14] }],
      [0.27, { ...BENT, bY: -0.437, spX: -0.39, hdX: -0.3, rH: [-0.36, 0.06, -0.27], lH: [0.38, 0.1, -0.24] }],
      [T * 0.7, { ...BENT, bY: -0.45, spX: -0.4, hdX: -0.32, rH: [-0.35, 0.03, -0.28], lH: [0.37, 0.07, -0.26] }],
      [T * 0.85, { ...BENT, bY: -0.32, bZ: 0.08, pitch: -0.6, hipX: -0.04, spX: -0.3, hdX: -0.34, rH: [-0.34, -0.14, -0.16], lH: [0.36, -0.12, -0.14], flat: 0.75 }],
      [T, { ...NONE, yaw: -0.1, bY: -0.12, bZ: 0.0, pitch: -0.14, spX: -0.08, hdX: -0.06, hdY: 0.1, rH: [-0.22, -0.3, 0.12], rP: [-0.5, -0.4, -0.8], lH: [0.22, -0.32, 0.08], lP: [0.5, -0.4, -0.8], rK: G.rK, lK: G.lK, flat: 0.92 }],
    ];
  },

  /** THE STOP: the palm up before what comes, and the arm gives a little as it takes it. */
  stop: (G, old) => {
    const K = held(old[1][1], { rF: G.rF, lF: G.lF, rFy: G.rFy, lFy: G.lFy, bZ: -0.03 }), T = TUNING.stop.root;
    return [
      [0, { ...K, bY: -0.06, bZ: 0, rH: [K.rH[0] - 0.05, K.rH[1] - 0.18, K.rH[2] - 0.12] }],
      [0.075, { ...K }],
      [0.13, { ...K, bZ: -0.06, spX: -0.05, bY: -0.07, rH: [K.rH[0], K.rH[1] + 0.005, K.rH[2] - 0.045] }],
      [0.3, { ...K, bZ: -0.045, bY: -0.06, rH: [K.rH[0], K.rH[1], K.rH[2] - 0.02] }],
      [T, { ...K }],
    ];
  },

  /** He waits: his weight on one leg, his hands behind him, his head bowed. */
  meditate: () => [[0, WAIT]],
  /** The entrance: he hears him, looks over his shoulder with the shoulder after it, turns round to him, and beckons twice. */
  intro: () => [
    [0, WAIT],
    [0.3, { ...WAIT, spX: -0.03, bY: -0.015, hdX: 0.0, hdY: 0.1 }],
    [0.62, { ...WAIT, bX: -0.035, spX: -0.02, yaw: 0.07, spY: 0.2, hdX: 0.03, hdY: 1.0, hdZ: 0.05 }],
    [0.95, { ...WAIT, bX: -0.035, spX: -0.02, yaw: 0.09, spY: 0.24, hdX: 0.05, hdY: 1.04, hdZ: 0.06 }],
    [1.3, { ...WAIT, bX: 0.0, yaw: 0.02, spY: 0.12, hdX: 0.04, hdY: 0.4, rH: [-0.02, -0.42, -0.08], rP: [-0.7, -0.2, -0.8] }],
    [1.52, { ...WAIT, bX: 0.01, yaw: -0.08, spY: 0.02, hdX: 0.03, hdY: 0.1, rH: [-0.12, -0.26, 0.26], rP: [-0.5, -0.6, -0.7], rF: [-0.13, -0.08], rFy: -0.3 }],
    [1.7, { ...WAIT, bX: 0.01, bZ: 0.015, yaw: -0.14, spY: 0.1, spX: 0.02, hdX: 0.05, hdY: 0.06, ...BECKON, rF: [-0.14, -0.12], rFy: -0.35, lF: [0.15, 0.12] }],
    [1.9, { ...WAIT, bX: 0.01, bZ: 0.0, yaw: -0.15, spY: 0.05, spX: -0.01, hdX: 0.0, hdY: 0.1, ...CURL, rF: [-0.14, -0.12], rFy: -0.35, lF: [0.15, 0.12] }],
    [2.08, { ...WAIT, bX: 0.01, bZ: 0.015, yaw: -0.14, spY: 0.1, spX: 0.02, hdX: 0.05, hdY: 0.06, hdZ: 0.06, ...BECKON, rF: [-0.14, -0.12], rFy: -0.35, lF: [0.15, 0.12] }],
    [2.28, { ...WAIT, bX: 0.01, bZ: 0.0, yaw: -0.16, spY: 0.05, spX: -0.01, hdX: 0.0, hdY: 0.1, hdZ: 0.04, ...CURL, rF: [-0.14, -0.12], rFy: -0.35, lF: [0.15, 0.12] }],
    [2.6, { ...GUARDS_D[0] }],
  ],
};
