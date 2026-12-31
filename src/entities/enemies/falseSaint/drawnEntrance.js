import { reached } from './drawnPose.js';
import { FRAGS } from './poses.js';

// ANSELM GETS UP TO MEET HIM, DRAWN (`?anatomy=poses`; ADR-boss-anatomy): the drawn twin of his entrance (poses.js CLIPS.intro). The old
// keys drew both feet along the floor to one place under him as he rose, and apart again into the guard. He gets up on them now: he
// lifts his head, leans over the foot before him and comes up on it, the other one steps up to where his guard has it; he stands at
// his full height, the arms at his sides, and looks at him; then the first foot goes back, and he sinks between the two.

/** @param G the drawn guard  @param T what drawnMelee.js throws a blow with */
export function entranceKeys(G, T) {
  const { W } = T, KNEEL = reached(FRAGS.KNEEL), mid = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
  /** A foot `k` of the way from the kneel to its place in the guard, `y` up. */
  const foot = (s) => (k, y = 0) => {
    const at = mid(KNEEL[s + 'F'], G[s + 'F'], k);
    return { [s + 'F']: [at[0], at[1] + y, at[2]], [s + 'Fy']: mid(KNEEL[s + 'Fy'], G[s + 'Fy'], k) };
  };
  const R = foot('r'), L = foot('l'), HANG = { rHc: [-0.1, -0.51, 0.06], rPc: [-0.45, 0.1, -0.9], lHc: [0.1, -0.51, 0.06], lPc: [0.45, 0.1, -0.9], hand: { palm: 0.25 }, thumb: [0.8, 0, 0.6] };
  const stands = (p = {}) => W({ ...R(0), ...L(1), ...HANG, bX: 0.08, bY: 0, bZ: 0.25, pitch: 0, spX: 0, yaw: -0.1, hip: 0, spY: 0, hdX: 0.04, rK: [-0.1, 0, 1], lK: [0.25, 0, 1], flat: 1, ...p });
  const parts = (k) => ({ rH: mid(KNEEL.rH, [-0.08, -0.49, 0.08], k), rP: mid(KNEEL.rP, [-0.55, 0, -0.85], k), lH: mid(KNEEL.lH, [0.08, -0.49, 0.08], k), lP: mid(KNEEL.lP, [0.55, 0, -0.85], k) });
  return [
    [0, KNEEL],
    [0.5, { ...KNEEL, hdX: 0.08 }],
    [0.8, { ...KNEEL, ...parts(0.35), ...L(0, 0.02), bX: -0.03, bY: -0.38, bZ: 0.17, pitch: 0.34, spX: 0.1, hdX: -0.2, lK: [0.1, -0.3, 0.95] }],
    [1.0, { ...KNEEL, ...parts(0.75), ...L(0.5, 0.1), bX: -0.05, bY: -0.21, bZ: 0.25, pitch: 0.24, spX: 0.08, hdX: -0.12, lK: [0.12, 0, 1], flat: 0.8 }],
    [1.2, stands({ bX: 0.01, bY: -0.08, pitch: 0.09, spX: 0.03, yaw: -0.04 })],
    [1.42, stands({ yaw: -0.14 })],
    [1.8, stands({ bX: 0.11, bZ: 0.23, yaw: -0.14 })],
    [1.98, stands({ ...R(0.4, 0.09), bX: 0.13, bY: -0.07, bZ: 0.17, pitch: 0.04, yaw: -0.18, flat: 0.9 })],
    [2.18, { ...G, bX: 0.05, bY: -0.15, bZ: 0.05 }],
    [2.4, G],
  ];
}
