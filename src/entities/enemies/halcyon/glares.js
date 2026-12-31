import { DIM } from '../../player/heroDims.js';

// WHEN HIS EYES BURN, AS IT IS DRAWN (`?anatomy=poses`): The Stare, White Glare, Crossed Glare, Scorched Avenue. Where his face and his
// beam go is facing.js's; the old keys turned his body 0.5 and his head 0.4 rad on top of that, and nothing in him moved while a street
// burned. Here he fills his chest and lets his chin down as they kindle; as they light his breastbone goes into it; then it lets him up.
//
//   the stare   arms folded, all through (blue)
//   the sweep   his fists at his belt (red)
//   the avenue  arms folded, bent over the street he looks down on; he comes up as the fire runs away from under him

const ANK = DIM.ankle;
const none = { yaw: 0, roll: 0, hip: 0, hipX: 0, hipZ: 0, spY: 0, spZ: 0, hdY: 0, hdZ: 0, bX: 0 };
const BELT = { rH: [-0.15, -0.37, 0.05], rP: [-0.95, 0.1, -0.45], lH: [0.15, -0.37, 0.05], lP: [0.95, 0.1, -0.45] };
const BACK = { ...BELT, rH: [-0.19, -0.36, -0.03], lH: [0.19, -0.36, -0.03] };
/** One knee up, as he hangs; `l`: how long both legs are, `z`: how far behind him. */
const legs = (l, z) => ({
  rF: [-0.1, ANK + 0.34 - 0.22 * l, 0.12 - z], lF: [0.12, ANK + 0.02, -0.06 - 0.8 * z], rK: [-0.1, 0.4 - 0.2 * l, 1], lK: [0.1, 0, 1], rFy: -0.1, lFy: 0.1, flat: 0.15,
});

/** `m`: how much of him goes into it. */
const sweep = (second, m) => [
  second ? [0.3, { ...none, ...BELT, bY: 0, bZ: 0, pitch: -0.04, spX: -0.03, hdX: 0.2, ...legs(0.2, 0) }] : [0.26, { ...none, ...BELT, bY: 0.01, bZ: -0.02, pitch: -0.09, spX: -0.08, hdX: 0.26, ...legs(0, 0) }],
  [0.62, { ...none, ...BELT, bY: 0.01, bZ: -0.03, pitch: -0.12 * m, spX: -0.07 * m, hdX: 0.44, ...legs(-0.15, -0.02) }],
  [0.78, { ...none, ...BACK, bY: -0.02, bZ: 0.06 * m, pitch: 0.11 * m, spX: 0.08 * m, hdX: 0, ...legs(0.7, 0.14) }],
  [1, { ...none, ...BACK, bY: -0.02, bZ: 0.05 * m, pitch: 0.09 * m, spX: 0.07 * m, hdX: 0, ...legs(0.75, 0.16) }],
  [1.6, { ...none, ...BELT, bY: -0.01, bZ: 0.02, pitch: 0.03, spX: 0.04 * m, hdX: 0, ...legs(0.35, 0.05) }],
  [2, { ...none, ...BELT, bY: 0, bZ: 0, pitch: -0.05, spX: -0.04, hdX: 0.1, ...legs(0, 0) }],
];

/** (`calm`: they are folded already as he stands there) */
const stare = (FOLDED, calm) => [
  ...(calm ? [[0, { ...FOLDED }]] : []),
  [0.3, { ...none, ...FOLDED, bY: 0.01, bZ: -0.02, pitch: -0.09, spX: -0.08, hdX: 0.26, ...legs(0, 0) }],
  [0.74, { ...none, ...FOLDED, bY: 0.01, bZ: -0.03, pitch: -0.13, spX: -0.08, hdX: 0.42, ...legs(-0.15, -0.02) }],
  [0.94, { ...none, ...FOLDED, bY: 0.01, bZ: -0.03, pitch: -0.12, spX: -0.08, hdX: 0.44, ...legs(-0.15, -0.02) }],
  [1, { ...none, ...FOLDED, bY: -0.01, bZ: 0.04, pitch: 0.04, spX: 0.04, hdX: 0.1, ...legs(0.4, 0.08), e: 'i' }],
  [1.2, { ...none, ...FOLDED, bY: -0.02, bZ: 0.06, pitch: 0.08, spX: 0.07, hdX: 0.1, ...legs(0.7, 0.14) }],
  [2, { ...none, ...FOLDED, bY: 0, bZ: 0.01, pitch: 0, spX: -0.01, hdX: 0.08, ...legs(0.1, 0.02) }],
];

const avenue = (FOLDED) => [
  [0.24, { ...none, ...FOLDED, bY: 0, bZ: 0, pitch: -0.05, spX: -0.05, hdX: 0.04, ...legs(1.1, 0.12) }],
  [0.6, { ...none, ...FOLDED, bY: 0, bZ: -0.02, pitch: 0.16, spX: 0.16, hdX: 0.5, ...legs(0.5, 0.16) }],
  [0.8, { ...none, ...FOLDED, bY: -0.03, bZ: 0.02, pitch: 0.32, spX: 0.26, hdX: 0.6, ...legs(0.7, 0.3) }],
  [1, { ...none, ...FOLDED, bY: -0.03, bZ: 0.02, pitch: 0.3, spX: 0.25, hdX: 0.55, ...legs(0.75, 0.32) }],
  [1.5, { ...none, ...FOLDED, bY: -0.01, bZ: 0.01, pitch: 0.14, spX: 0.1, hdX: 0.36, ...legs(0.6, 0.16) }],
  [2, { ...none, ...FOLDED, bY: 0, bZ: 0, pitch: -0.02, spX: -0.03, hdX: 0.16, ...legs(0.2, 0) }],
];

/** The keys of a beat of his eyes (drawnKeys.js each); null: not one. */
export function glareKeys(b, beats, phase, FOLDED) {
  const kind = b.def.halGlare;
  if (kind === 'sweep') return sweep(beats[0] !== b, phase > 2 ? 1.35 : 1);
  if (kind === 'stare') return stare(FOLDED, phase === 1);
  return kind === 'high' ? avenue(FOLDED) : null;
}
