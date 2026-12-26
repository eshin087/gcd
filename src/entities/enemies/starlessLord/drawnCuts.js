import { DIM } from '../../player/heroDims.js';
import { contactOf, heldSide, mix, room, turned, turnThrough } from '../duelist/drawnParts.js';
import { keep } from './drawnFrame.js';

// HIS BLADES' BLOWS AS THEY ARE DRAWN (drawnKeys.js; `?anatomy=poses`, ADR-boss-anatomy). Each function takes the keys a blow ships
// with (moves.js: its generator's, in whatever form the look switches give them), what the generator was asked for (`K`: the path of
// a cut, a spin's kind ...) and what stands round it (`X`: the beat, the form, the guard), and gives the keys for the eye. The hand
// and the blade are where they were at the contact (drawnFrame.js `keep`); before it he winds up, after it he goes on.
//
//   `fall`  -1 a cut that rises from the hip, 0 a level one, 1 one that comes down from over the shoulder to the other hip
//   `dir`   1 from his right across him, -1 a backhand that opens
//
// Azimuths: 0 at the hero, + to his left (a blade's `sw` is in his body's space: the world's is yaw + az).

const ANK = DIM.ankle, PIV = DIM.pivot, TAU = Math.PI * 2;
const { min, max, sign, abs, sin, cos } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const before = (keys) => keys.filter(([u]) => u < 1 - 1e-6);
export const after = (keys) => keys.filter(([u]) => u > 1 + 1e-6);
/** The body turned to `y`, the blade left where it points in the world. */
export const yawed = (k, y) => ({ ...k, yaw: y, ...(k.sw ? { sw: [k.sw[0] + (k.yaw ?? 0) - y, k.sw[1]] } : {}), ...(k.lsw ? { lsw: [k.lsw[0] + (k.yaw ?? 0) - y, k.lsw[1]] } : {}) });
/** A sword hand set `d` further (body axes): his drawn hips stand a little higher over a deep step than the fight's do (joints.js: a knee
 *  has room under it), and the blow went with them. */
const lower = (k, d) => ((k.arm ?? 0) > 0 ? { ...k, dH: d.map((v, i) => v + (k.dH?.[i] ?? 0)) } : { ...k, rH: k.rH.map((v, i) => v + d[i]) });
/** Fields of a key that says how an arm follows its blade: gone, for one whose hand is placed. */
const placed = ({ arm, ext, lead, ...k }) => ({ ...k, arm: 0 });

// ---------------------------------------------------------------- the free hand of a one-handed cut
// It led nowhere: folded up like a wing, the fist at his chin in every wind-up and the forearm upright beside his head as the blow
// landed. It goes out ahead of him while the blade is drawn back, and down past the hip as it comes round, the elbow open.
const ACROSS = {
  gather: { lH: [0.13, -0.24, 0.32], lP: [0.8, -0.5, -0.1] },
  cock: { lH: [0.1, -0.17, 0.39], lP: [0.75, -0.6, 0.1] },
  strike: { lH: [0.27, -0.38, 0.02], lP: [0.8, 0.0, -0.6] },
  follow: { lH: [0.25, -0.4, -0.13], lP: [0.8, 0.15, -0.6] },
  settle: { lH: [0.24, -0.41, -0.06], lP: [0.8, 0.0, -0.6] },
};
/** … of a backhand: low at his hip under the arm that is drawn across, then flung open the other way. */
const OPEN = {
  gather: { lH: [0.18, -0.38, 0.2], lP: [0.8, -0.2, -0.5] },
  cock: { lH: [0.16, -0.41, 0.16], lP: [0.8, -0.1, -0.6] },
  strike: { lH: [0.32, -0.33, -0.04], lP: [0.7, 0.1, -0.7] },
  follow: { lH: [0.36, -0.25, -0.16], lP: [0.6, 0.0, -0.8] },
  settle: { lH: [0.32, -0.32, -0.1], lP: [0.7, 0.0, -0.7] },
};
/** … behind a thrust: back along the hip, the palm down. */
const REAR = { lH: [0.25, -0.3, -0.27], lP: [0.7, 0.25, -0.65] };

// ---------------------------------------------------------------- the wind-ups that are held (duelist/tellPose.js)
/** His feet and his knees over them: each foot at [x, z] (or [x, y, z]) with its toes at `ry` / `ly` (the world's azimuth) under a body turned
 *  `yaw`; a knee points where its toes do, `out` a little wider. */
export const legs = (yaw, rF, ry, lF, ly, out = 0.12) => ({
  rF, lF, rFy: ry, lFy: ly, rK: [sin(ry - yaw - out), 0, cos(ry - yaw - out)], lK: [sin(ly - yaw + out), 0, cos(ly - yaw + out)],
});
/** A red blow's coil: he sat on a stool, the trunk upright over a level thigh. The hips go back over the rear leg, the trunk hinges
 *  down over the front one, which reaches out ahead; the silhouette stays the low one. */
export const COIL_D = {
  two: 0, bY: -0.35, pitch: 0.42, spX: 0.14, hdX: -0.34, lH: [0.1, -0.06, 0.5], lP: [0.7, -0.4, 0.2], ...legs(0.95, [-0.2, 0.46], -0.1, [0.28, -0.54], 0.75), flat: 1,
};
/** The raise of a blow that both hands bring down: the hilt over the crown, the forearms a gate round the face and not across it. */
export const RAISE_D = { two: 1, rH: [0.16, 0.5, 0.14], rP: [-0.9, 0.1, 0.4], lP: [0.9, 0.05, 0.4], hdX: 0.1 };
/** A held tell on the side its cut comes from (duelist/drawnParts.js). */
const held = (old, X) => (X.tell === 'normal' ? null : heldSide(old, X.own, X.tell));

// ---------------------------------------------------------------- cuts
/** The body of a cut at its contact and where it ends: up and open out of a rising one, down over the front thigh with a falling one. */
export const bodyAt = (fall, dir, u) => (u < 1.01
  ? { bY: -0.285 - 0.03 * fall, bZ: 0.13 + 0.02 * abs(fall), pitch: 0.1 + 0.07 * fall, roll: -0.05 * dir, spX: 0.03 + 0.05 * fall, hdX: -0.04 - 0.05 * fall }
  : { bY: -0.25 - 0.09 * fall, bZ: 0.13 + 0.05 * fall, pitch: 0.08 + 0.17 * fall, roll: -0.1 * dir, spX: 0.02 + 0.1 * fall, hdX: -0.03 - 0.14 * fall });
export const pathOf = (K) => ({ dir: sign(K.to[0] - K.from[0]) || 1, fall: clamp((K.from[1] - K.to[1]) / 1.6, -1, 1) });

/** The point of a blade that waits low is a hand off the floor. */
const low = (k) => (k.sw?.[1] < -0.5 && k.sw[1] > -1 ? { ...k, sw: [k.sw[0], -0.5] } : k);
/** The black one is raised for more than a second: he goes down into his back leg under it as it rises. */
const SLOW = { bY: -0.25, bX: 0.08, bZ: 0.04, pitch: 0.2, roll: 0.0, yaw: 0.0, hdY: -0.2 };
/** A cut of the main blade in one hand (forms 1 and 2). */
export function cut(old, K, X) {
  const { dir, fall } = pathOf(K), FH = X.free?.(dir) ?? (dir > 0 ? ACROSS : OPEN), hit = contactOf(old)[1], out = [];
  for (const [u, k] of before(held(old, X) ?? old)) {
    if (!k.sw) continue; // (the step in: his feet are the planner's, footwork.js)
    if (u >= 0.3 && X.tell === 'red') out.push([u, { ...k, ...COIL_D }]);
    else if (u >= 0.3 && X.tell === 'blue') out.push([u, k]);
    else if (k.gather) out.push([u, { ...k, bY: -0.16, ...(fall < -0.2 ? { sw: [k.sw[0], max(-0.3, k.sw[1])] } : {}), ...FH.gather }]);
    else out.push([u, { ...low(yawed(k, k.yaw - 0.12 * dir)), bY: -0.2 - 0.07 * max(0, -fall) + 0.05 * max(0, fall), bZ: -0.1, pitch: 0.06 - 0.09 * fall, roll: 0.09 * dir, hdX: 0.05 * fall, ...FH.cock, ...(X.tell === 'black' ? SLOW : {}) }]);
  }
  out.push([1, keep(hit, { ...hit, ...bodyAt(fall, dir, 1), ...FH.strike }, X.G)]);
  for (const [u, k] of after(old)) out.push([u, { ...k, ...bodyAt(fall, dir, u), ...(k.settle ? { ...FH.settle, bY: -0.22 - 0.06 * fall, pitch: 0.06 + 0.08 * fall } : FH.follow) }]);
  return out;
}

// ---------------------------------------------------------------- thrusts
/** Drawn back: the chest opened to his right, the hilt back past the ribs, the blade level beside them with its point on the hero, and
 *  the free hand out ahead, sighting along it. */
const DRAWN_BACK = {
  arm: 0, two: 0, yaw: -0.24, hip: 0.1, spY: -0.2, spX: 0.03, roll: 0.02, bY: -0.25, bZ: -0.17, pitch: 0.03, hdY: 0.38, hdX: 0.0,
  rH: [-0.13, -0.22, -0.1], rP: [-0.75, -0.2, -0.7], sw: [0.22, 0.04], swF: [1, 0.1, 0], lH: [0.06, -0.01, 0.46], lP: [0.75, -0.5, 0.15],
  ...legs(-0.24, [-0.15, 0.1], -0.35, [0.2, -0.36], 0.75),
};
/** … the blue one, held (tellPose.js `aim`): the hilt up by the cheek, he stands taller. */
const AIMED = { ...DRAWN_BACK, yaw: -0.3, spY: -0.16, bY: -0.19, bZ: -0.18, pitch: 0.0, hdY: 0.44, rH: [-0.02, 0.05, 0.05], rP: [-0.85, 0.2, -0.6], sw: [0.27, 0.05], lH: [0.12, 0.02, 0.46] };
/** In the time a string leaves he turns less far. */
const quick = (k) => ({ ...k, yaw: 0.32, hip: 0.04, spY: -0.1, hdY: -0.2, bZ: -0.09, sw: [-0.34, 0.04], rH: [k.rH[0] + 0.02, k.rH[1] + 0.03, k.rH[2] + 0.1], rF: [-0.13, 0.24], lF: [0.2, -0.32], rFy: -0.3 });

export function thrust(old, K, X) {
  const { b, tell, G } = X, hit = contactOf(old)[1], red = tell === 'red', out = [];
  if (red) {
    // (the perilous one: the low coil held, the blade trailing behind him from a hand past his hip)
    for (const [u, k] of before(old)) if (k.sw) out.push([u, u < 0.3 ? k : { ...placed(k), ...COIL_D, pitch: 0.38, rH: [-0.15, -0.42, -0.11], rP: [-0.6, -0.1, -0.9] }]);
  } else {
    const e = room(b, 0.34, 0.56), back = (k) => mix(quick(k), k, e), cock = K.cock;
    if (tell === 'blue' && before(old).some(([, k]) => k.e === 'h')) {
      const at = back(AIMED);
      out.push([0.36, at], [0.76, { ...at, bZ: at.bZ - 0.03, bY: at.bY - 0.02, e: 'h' }]);
    } else {
      const at = back(DRAWN_BACK);
      out.push([cock * 0.45, { gather: true, ...at, yaw: at.yaw + 0.25, bY: -0.18, bZ: -0.08, rH: [-0.08, -0.24, 0.1], sw: [at.sw[0] - 0.25, 0.0], lH: [0.12, -0.14, 0.38] }], [cock, at]);
    }
  }
  const deep = !!b.def.mikiri, lunge = { bY: hit.bY, yaw: 0.44, hip: -0.1, spX: 0.14, hdY: -0.34, ...((hit.two ?? 0) > 0.5 ? {} : REAR) };
  out.push([1, lower(keep(hit, { ...hit, ...lunge }, G), [0, -0.045, 0.015])]);
  for (const [u, k] of after(old)) out.push([u, { ...k, ...lunge, bY: k.settle ? k.bY : k.bY - (deep ? 0 : 0.02), sw: [k.sw[0] + (k.yaw ?? 0.3) - 0.44, k.sw[1]] }]);
  return out;
}

// ---------------------------------------------------------------- the overhead, and what turns over in the air
/** Up the middle of his chest with bent arms, and over the crown: it went from the hip to overhead in five frames, a forearm across the
 *  face. Then down with the chest square to it, both elbows still a little bent, and a lean he can stand up from. */
export function over(old, K, X) {
  const hit = contactOf(old)[1], out = [], pre = before(old).filter(([, k]) => k.sw), up = pre[0][0];
  // (out of the blow before it his hands are still on their way back: a little later)
  out.push([X.first ? up * 0.42 : min(0.27, up * 0.6), { two: 1, yaw: 0.16, bY: -0.24, bZ: -0.02, pitch: 0.04, rH: [0.12, -0.02, 0.33], rP: [-0.9, -0.2, 0.1], lP: [0.9, -0.2, 0.1], sw: [-0.5, 0.95], hdY: -0.1 }]);
  pre.forEach(([u, k], i) => out.push([i || X.first ? u : max(u, 0.45), { ...k, ...RAISE_D, bY: i || X.first ? k.bY : -0.18, ...(k.e === 'h' ? { bY: k.bY - 0.03, bZ: -0.07 } : {}) }]));
  out.push([1, chopAt(hit, X)], ...after(old).map(([u, k]) => [u, chopEnd(u, k, X)]));
  return out;
}
const chopAt = (hit, X) => lower(keep(hit, { ...hit, yaw: 0.1, hip: -0.04, spY: 0, spX: 0.1, hdX: -0.12, hdY: -0.06, rP: [-0.85, -0.2, 0.1], lP: [0.85, -0.2, 0.1], flat: 0.95 }, X.G), [0.015, -0.055, 0.04]);
/** The chop goes on across him to his left knee and is stopped by his back, the point a hand over the floor. */
const chopEnd = (u, k, X) => ({ ...k, yaw: 0.34, hip: -0.04, sw: [0.42, (u < 1.8 ? -0.56 : -0.52) + (X.form === 4 ? 0.13 : 0)], rH: [0.1, -0.3, 0.4], pitch: (k.pitch > 1 ? TAU : 0) + 0.22, spX: 0.12, hdX: -0.24, hdY: -0.2, bY: max(k.bY ?? -0.34, -0.36), rP: [-0.85, -0.2, 0.1], lP: [0.85, -0.2, 0.1], flat: 0.95 });

/** A foot of a body pitched `th` forward, the leg drawn up to `L`. */
const flipFoot = (th, x, L) => [x, PIV - 0.12 - L * cos(th), -L * sin(th)];
/** The somersault: he sinks, pushes off the balls of both feet with the hilt going up, tucks, opens, reaches for the floor, and lands
 *  with the chop. */
export function flip(old, K, X) {
  const c = K.cock ?? 0.36, v = (k) => c + (1 - c) * k, kn = { rK: [-0.2, 0.2, 1], lK: [0.25, 0.2, 1] }, hit = contactOf(old)[1];
  const air = (k, pitch, el, R, L, flat) => [v(k), { e: 'l', two: 1, bY: -0.04, pitch, yaw: 0.04, rH: [0.08, 0.16, 0.27], sw: [0, el], rF: flipFoot(pitch, -0.1, R), lF: flipFoot(pitch, 0.12, L), ...kn, flat }];
  return [
    [c * 0.55, { two: 1, bY: -0.36, pitch: 0.24, yaw: 0.1, rH: [0.08, -0.2, 0.3], sw: [0, 0.4], rF: [-0.14, 0.2], lF: [0.17, -0.22], rK: [-0.2, 0, 1], lK: [0.3, 0, 1], flat: 1 }],
    [c * 0.98, { e: 'i', two: 1, bY: -0.02, pitch: 0.14, yaw: 0.05, rH: [0.08, 0.12, 0.31], sw: [0, 1.2], rF: [-0.13, ANK + 0.015, 0.1], lF: [0.15, ANK + 0.03, -0.24], ...kn, flat: 0.6 }],
    air(0.12, 0.62, 1.5, 0.8, 0.82, 0.1), air(0.32, TAU * 0.31, 2.2, 0.54, 0.6, 0), air(0.46, TAU * 0.465, 2.35, 0.5, 0.56, 0), air(0.6, TAU * 0.62, 2.5, 0.5, 0.56, 0), air(0.8, TAU * 0.85, 2.3, 0.62, 0.7, 0.35),
    // (his feet are down and his back is folding before the steel is: the blow is held as it meets the hero, a frame or two before this is over)
    [v(0.9), { e: 'l', two: 1, pitch: TAU - 0.04, bY: -0.12, yaw: 0.07, rH: [0.05, 0.16, 0.32], sw: [-0.2, 1.3], rF: [-0.1, ANK + 0.05, 0.36], lF: [0.2, ANK + 0.08, -0.45], ...kn, flat: 0.8 }],
    [v(0.96), { e: 'l', two: 1, pitch: TAU + 0.15, bY: -0.25, yaw: 0.08, rH: [0.05, 0.0, 0.42], sw: [-0.1, 0.55], rF: [-0.1, ANK, 0.42], lF: [0.2, ANK + 0.01, -0.54], ...kn, flat: 0.95 }],
    [1, { ...chopAt(hit, X), e: 'l' }],
    ...after(old).map(([u, k]) => [u, u < 1.01 ? k : chopEnd(u, k, X)]),
  ];
}

/** The great leap: sunk only as long as he stands on something, then thrown up off both legs with the hilt going over his head, one knee
 *  up and the other leg trailing; both reach for the floor, and give under him as he comes down on it with the chop. (He sat in the coil
 *  all the way up and down.) The blade is down a frame or three before his feet are: it is there that the blow is held (combat/contact.js). */
export function fall(old, K, X) {
  const hit = contactOf(old)[1], c = X.b.def.leap?.from ?? 0.36, v = (k) => c + (1 - c) * k, up = { rK: [-0.15, 0.3, 1], lK: [0.25, 0, 1] };
  const air = (k, o) => [v(k), { two: 1, arm: 0, yaw: 0.08, ...RAISE_D, ...up, flat: 0.1, ...o }];
  const land = chopAt({ ...hit, rF: [-0.12, 0.45], lF: [0.2, -0.42] }, X), down = { ...hit, rF: land.rF, lF: land.lF };
  return [
    [c * 0.64, { ...COIL_D, bY: -0.41, bZ: -0.02, yaw: 0.6, pitch: 0.44, rH: [-0.14, -0.4, -0.05], rP: [-0.6, -0.2, -0.85], sw: [-2.95, -0.3], ...legs(0.6, [-0.17, 0.26], -0.1, [0.22, -0.3], 0.75) }],
    [c, { e: 'i', two: 1, arm: 0, bY: 0.02, bZ: 0.03, pitch: 0.0, yaw: 0.12, spX: -0.04, hdX: -0.06, rH: [0.12, 0.08, 0.3], rP: [-0.9, -0.2, 0.1], lP: [0.9, -0.2, 0.1], sw: [-0.4, 1.0], rF: [-0.13, ANK + 0.02, 0.1], lF: [0.15, ANK + 0.03, -0.24], rK: [-0.2, 0, 1], lK: [0.3, 0, 1], flat: 0.35 }],
    air(0.2, { bY: 0.02, pitch: -0.12, sw: [0, 1.35], hdX: 0.14, rF: [-0.12, 0.42, 0.32], lF: [0.14, 0.17, -0.3] }),
    air(0.5, { bY: 0.02, pitch: -0.08, spX: -0.06, sw: [0, 1.9], hdX: 0.2, rF: [-0.12, 0.52, 0.34], lF: [0.15, 0.4, -0.36], flat: 0 }),
    air(0.78, { bY: 0.0, pitch: 0.06, sw: [0, 1.7], hdX: 0.16, rF: [-0.12, 0.3, 0.46], lF: [0.18, 0.24, -0.34], flat: 0.4 }),
    [0.95, { ...land, e: 'i', bY: land.bY + 0.14, pitch: land.pitch - 0.16, rH: [land.rH[0], land.rH[1] + 0.16, land.rH[2]], sw: [land.sw[0], land.sw[1] + 0.42], rF: [-0.12, ANK + 0.05, 0.45], lF: [0.2, ANK + 0.07, -0.4], flat: 0.8 }],
    [1, { ...land, e: 'l' }],
    [1.4, { ...chopEnd(1.4, down, X), bY: -0.41, pitch: 0.3, e: 'o' }],
    ...after(old).map(([u, k]) => [u, { ...chopEnd(u, { ...k, bY: -0.36 }, X), bY: -0.36 }]),
  ];
}

/** A foot of a body rolled `ro` round its fore-and-aft axis. */
const rollFoot = (ro, side, L) => [side * 0.14 * cos(ro) + L * sin(ro), PIV - 0.1 + side * 0.14 * sin(ro) - L * cos(ro), -side * 0.12];
/** The cartwheel without hands: off the right foot, one leg after the other over him, the left one down first, and the falling cut. */
export function aerial(old, K, X) {
  const c = K.cock ?? 0.34, v = (k) => c + (1 - c) * k, hit = contactOf(old)[1], kn = { rK: [-0.35, 0.2, 1], lK: [0.35, 0.2, 1] };
  const one = !K.two && !X.air, two = K.two ? { two: 1 } : {}, arm = X.air ?? (K.two ? {} : { lH: [0.34, 0.14, 0.06], lP: [0.7, -0.4, -0.5] });
  const H = { ...two, arm: 0, larm: 0, rH: K.two ? [-0.2, 0.24, 0.1] : [-0.24, 0.28, 0.06], rP: [-0.9, 0.4, -0.2], sw: [-0.4, 1.25], hdY: -0.2, ...arm };
  const air = (k, roll, split, R, L, flat) => [v(k), { e: 'l', ...H, ...kn, bY: -0.04, pitch: 0.08, yaw: 0.35, roll, rF: rollFoot(roll - split, -1, R), lF: rollFoot(roll + split, 1, L), flat }];
  const land = keep({ ...hit, roll: 0 }, { ...hit, roll: 0, ...bodyAt(1, 1, 1), bY: hit.bY, ...(X.free?.(1) ?? ACROSS).strike, ...(K.two ? { lH: undefined, lP: undefined } : {}) }, X.G);
  if (K.two) { delete land.lH; delete land.lP; }
  return [
    [c * 0.55, { ...two, bY: -0.36, pitch: 0.18, yaw: 0.3, roll: -0.1, rH: [-0.1, -0.22, 0.24], sw: [-0.9, 0.55], ...(K.two ? {} : { lH: [0.16, -0.24, 0.32], lP: [0.8, -0.5, -0.1] }), rF: [-0.18, 0.2], lF: [0.2, -0.2], rK: [-0.3, 0, 1], lK: [0.4, 0, 1], flat: 1 }],
    [c * 0.98, { ...H, e: 'i', bY: -0.03, pitch: 0.1, yaw: 0.33, roll: 0.14, rH: [-0.14, 0.16, 0.18], rF: [-0.18, ANK + 0.015, 0.16], lF: rollFoot(0.55, 1, 0.82), ...kn, flat: 0.6 }],
    air(0.14, 0.95, 0.8, 0.86, 0.82, 0.1), air(0.36, 2.4, 0.95, 0.74, 0.76, 0), air(0.56, 3.75, 0.9, 0.72, 0.74, 0), air(0.665, 4.5, 0.74, 0.72, 0.78, 0.1), air(0.77, 5.25, 0.5, 0.74, 0.82, 0.3),
    [v(0.9), { ...H, ...(one ? { lH: [0.37, -0.08, 0.05] } : {}), e: 'l', roll: 6.02, bY: -0.05, pitch: 0.1, yaw: 0.42, rH: [-0.16, 0.12, 0.28], sw: [-0.6, 0.82], rF: [-0.16, ANK + 0.13, 0.36], lF: [0.22, ANK + 0.04, -0.34], ...kn, flat: 0.9 }],
    [v(0.96), { ...H, ...(one ? { lH: [0.33, -0.27, 0.03] } : {}), e: 'l', roll: 6.18, bY: -0.16, pitch: 0.12, yaw: 0.47, rH: [-0.1, -0.03, 0.4], sw: [-0.58, 0.5], rF: [-0.13, ANK + 0.03, 0.52], lF: [0.22, ANK, -0.38], ...kn, flat: 0.95 }],
    [1, { ...land, e: 'l', roll: TAU }],
    ...after(old).map(([u, k]) => (u < 1.01 ? [u, k] : [u, { ...k, ...bodyAt(1, 1, u), ...(K.two ? {} : (X.free?.(1) ?? ACROSS)[u > 1.8 ? 'settle' : 'follow']) }])),
  ];
}

// ---------------------------------------------------------------- turns
const WOUND = { lH: [0.12, -0.12, 0.4], lP: [0.8, -0.5, 0.1], roll: 0.04 };
/** A whirl: wound up against its way, and it goes on the way it came. */
export function spin(old, K, X) {
  const t = turnThrough(old, { coil: 1.2, wound: K.two || K.twin ? null : WOUND, into: X.next?.def.zone?.kind === 'ring' ? 1.1 : 0 }) ?? old;
  return t.map(([u, k]) => [u, u >= 1 && !K.two && !K.twin && k.lH ? { ...k, lH: [0.42, -0.24, 0.02], lP: [0.3, -0.8, -0.5] } : k]);
}

/** Once round low on one foot, the other leg swept with the blade: when (u) how much of the turn is done, an eighth at a time (a foot goes
 *  straight from key to key: at every quarter that leg was pulled in and thrown out again), and how far out the leg is by then. One that
 *  ends a move takes half as long again: nothing waits for him. */
const RING = [[1.11, 0.11], [1.22, 0.22], [1.335, 0.36], [1.45, 0.5], [1.575, 0.64], [1.7, 0.78], [1.85, 0.89]].map(([u, t]) => [u, t, Math.min(1, Math.min(t, 1 - t) / 0.22)]);
export const EASY = 1.5;
export const round = (X, at) => {
  // (one that ends the move is thrown at the contact and runs out: its last eighth takes four times as long as its first)
  const S = X.next ? 1 : EASY, when = (u, t) => (X.next ? u - 1 : (EASY * (1.6 - Math.sqrt(2.56 - 2.4 * t))) / 1.2), [end, back] = at(1, 0);
  return [...RING.map(([u, t, w]) => [1 + when(u, t), { ...at(t, w)[0], e: 'l' }]), [1 + S, { ...end, e: 'l' }], [1.001 + S, { ...back, e: 'h' }]];
};
/** The steel (both) `up` rad higher. */
const wing = (k, up) => ({ ...(k.sw && { sw: [k.sw[0], k.sw[1] + up] }), ...(k.lsw && { lsw: [k.lsw[0], k.lsw[1] + up] }) });
/** The low sweep: he sat on a knee folded shut, stepped twice inside the held tell, and turned back at the contact with both feet sliding
 *  round. He winds himself to the right over his left leg, the right one out, and goes round once on the left foot the way the blade
 *  comes, the right leg sweeping with it. */
export function sweep(old, K, X) {
  const hit = contactOf(old)[1], y1 = hit.yaw ?? 0.9, one = !(K.two || K.twin), arm = one ? { lH: [0.42, -0.24, 0.02], lP: [0.3, -0.8, -0.5] } : {};
  const out = (y, r, a, up) => { const [x, z] = turned(0, r, y + a), [lx, lz] = turned(0.07, -0.08, y); return legs(y, up ? [x, ANK + up, z] : [x, z], y + a + 0.1, [lx, lz], y + 0.35); };
  const wound = { ...COIL_D, yaw: -0.15, hip: 0.05, spY: -0.25, bY: -0.33, bZ: -0.1, pitch: 0.3, roll: 0.04, hdY: 0.3, hdX: -0.3, sw: [-2.2, -0.32], arm: 1, ext: 0.6, lead: 0.1, lH: [0.06, -0.08, 0.48], ...legs(-0.15, [-0.46, 0.36], -0.55, [0.09, -0.12], 0.5) };
  const low = { pitch: 0.24, spX: 0.08, bY: -0.4, hdX: -0.2, ...arm };
  return [
    ...before(old).filter(([, k]) => k.sw).map(([u, k]) => [u, u < 0.3 ? k : { ...k, ...wound, ...(k.e ? { e: k.e } : {}) }]),
    [1, keep(hit, { ...hit, ...low, ...out(y1, 0.6, -0.95) }, X.G)],
    // (the steel comes up off the floor behind the leg, his arms out against it)
    ...round(X, (t, w) => [{ ...hit, ...low, ...wing(hit, 0.22 * Math.min(1, t / 0.25)), yaw: y1 + TAU * t, ...out(y1 + TAU * t, 0.6 + 0.12 * w, -0.95 - 0.1 * w, 0.16 * w) }, { yaw: y1, ...out(y1, 0.6, -0.95) }]),
  ];
}
