import { DIM } from '../../player/heroDims.js';
import { createDuelPoses } from '../duelist/poses.js';
import { chamber, contactOf, heldSide, mix, room, turnThrough } from '../duelist/drawnParts.js';
import { lookOf } from '../duelist/lookSwitch.js';
import { GUARD } from './poses.js';
import { TUNING } from './tuning.js';
import { cutKeys, cutOf, DOWN, drawnBack, free, holds, homeKeys, landed, leapKeys, onALine, pose, SET, spinKeys, STAY } from './drawnForm.js';

// SHEN HUI AS HE IS DRAWN (`?anatomy=poses`; duelist/twin.js, ADR-boss-anatomy): his own keys for the eye. The fight is read off
// moves.js; what stands here plays on the same clock, and the blade is where it was at every contact.
//
//   the guard      the owner's jian guard; the raised hand arcs over behind the hat now, not through its brim
//   cuts, leaps    drawnForm.js: the wind-up, both arms and the end of every cut; the leaps in the air; the spins' arms; and every
//                  move's way back into the guard
//   thrusts        drew back into very nearly his guard: nothing said a thrust was coming. He draws the front foot back past the other
//                  one, turns his chest open, the hilt goes back to his hip (by the cheek for a blue one: the held tell), and the free
//                  hand comes down off the hat to point the way
//   spins          came round to the hero and turned back: they go on the way they came, wound up against it
//   held tells     every blue cut fell from the right shoulder and every red one came from the right hip, also those that are cut from
//                  his left: they are held on the side they come from
//   kicks          a leg swung from the hip out of a squat: the knee is drawn up first, and the standing leg holds him up

export const GUARD_D = Object.freeze({ ...GUARD, lH: [0.13, 0.43, -0.23], lP: [0.85, 0.15, -0.5] });
const D = createDuelPoses(GUARD_D);
const W2B = (wAz, yaw) => wAz - yaw, ANK = DIM.ankle;

// ---------------------------------------------------------------- thrusts
const BACK = { yaw: -0.2, hip: 0.1, spY: -0.22, spX: 0.02, roll: 0.03, two: 0, swF: [1, 0.1, 0], hdY: 0.38, hdX: 0.02, lP: [0.8, -0.5, 0.1], rP: [-0.75, -0.25, -0.7], rF: [-0.16, -0.54], lF: [0.18, -0.1], rFy: -0.75, lFy: 0.12, rK: [-0.5, 0, 0.9], lK: [0.15, 0, 1] };
// (between: the free hand goes back round his side, not over his own shoulder)
const ROUND = { lH: [0.45, -0.14, 0.1], lP: [0.5, -0.8, -0.1] };
// the lunge's end: he does not sink on over his front foot; the hips stay between the feet and the arm behind him is long
const BEHIND = { lH: [0.41, -0.03, -0.36], lP: [-0.35, -0.6, -0.7] };
// (a quick one: the free hand has no time to go all the way round; it only opens at his side)
const ASIDE = { lH: [0.43, -0.16, -0.06], lP: [0.5, -0.8, -0.4] };
const lunged = (old, e = 1) => {
  const hit = contactOf(old)[1], feet = { rF: hit.rF, lF: hit.lF, rK: hit.rK, lK: hit.lK }, behind = mix(ASIDE, BEHIND, e);
  const z = Math.max(0.2, (hit.bZ ?? 0.2) - 0.06), low = (k) => (k.rH ? { rH: [k.rH[0], k.rH[1] - 0.025, k.rH[2]] } : {}); // (his hips stand higher than the fight's; the steel does not)
  return old.filter(([u]) => u >= 1).map(([u, k]) => [u, u < 1 + 1e-6 ? { ...k, ...behind, ...low(k) } : { ...k, ...feet, ...behind, ...low(k), bZ: u < 1.8 ? z : z - 0.06, bY: Math.max(k.bY ?? -0.3, -0.34) + (u < 1.8 ? 0 : 0.04), pitch: 0.06, spX: 0.12 }]);
};
/**
 * The legs go first, `keys` a thrust's wind-up: a tenth of a second before the point is there the front foot is down where he strikes
 * from (in a quick one it steps while the blade is still held), and his hips are `hips` of their way if there is the time for it; the
 * arm goes out last. (All of him arrived in one frame, and where the steel meets the hero sooner than that he was met on one leg.)
 */
const LEGS = 0.09, STEP = 0.08, FEET = ['rF', 'lF', 'rK', 'lK', 'rFy', 'lFy'];
const legsFirst = (old, b, keys, hips = 0.6) => {
  const hit = contactOf(old)[1], last = keys.filter(([, k]) => k.rF).pop(), from = last[1], u1 = 1 - LEGS / b.W, u0 = b.H > 0.03 ? last[0] : Math.min(last[0], u1 - STEP / b.W);
  const of = (k) => Object.fromEntries(FEET.map((f) => [f, k[f]]).filter(([, v]) => v !== undefined)), rest = (k) => Object.fromEntries(Object.entries(k).filter(([f]) => !FEET.includes(f)));
  const over = (u1 - last[0]) * b.W > 0.04 ? { bY: hit.bY, bZ: from.bZ + (hit.bZ - from.bZ) * hips } : {};
  return u0 < last[0] ? [...keys.map(([u, k]) => [u, u > u0 ? rest(k) : k]), [u0, of(from)], [u1, { ...of(hit), ...over }]] : [...keys, [Math.max(u1, u0 + 0.05), { ...of(hit), ...over }]];
};
/** The thrust drawn back: `k` how deep, `cock` when; the lunge itself is `old`'s, as it was. (`step`: how much of the way the front foot
 *  is drawn back; a tenth of a second does not bring it a metre forward.) */
export const thrustDrawn = (k, cock, step = 1) => (old, b) => {
  if (b.def.tell === 'blue') {
    // (the held tell: the blade level at the shoulder, the point on the hero; an archer's stance: the other shoulder to him, as far
    // as a string leaves him time to turn there)
    const full = { ...BACK, yaw: -0.5, hip: 0.08, spY: -0.2, hdY: 0.62, bY: -0.2, bZ: -0.24, rH: [-0.08, 0.02, 0.24], rP: [-0.9, -0.2, -0.45], sw: [W2B(0, -0.5), 0.04], lH: [0.14, -0.02, 0.47] };
    const quick = { ...full, yaw: 0.42, hip: 0.04, spY: -0.1, hdY: -0.3, bZ: -0.1, rH: [-0.08, -0.05, 0.22], sw: [W2B(0, 0.42), 0.04], lH: [0.24, -0.18, 0.34], rF: [-0.13, 0.22], lF: [0.2, -0.32], rFy: -0.3, lFy: 0.75 };
    const r = room(b), aim = { ...mix(quick, full, r), rF: mix(quick, full, r * step).rF }, hold = Math.min(0.8, b.def.cock ?? 0.8);
    return onALine([...legsFirst(old, b, [[0.17, { gather: true, ...DOWN }], [0.4, aim], [hold, { ...aim, bZ: aim.bZ - 0.03, bY: aim.bY - 0.025, e: 'h' }]]), ...(r > 0.4 ? [[hold + (1 - hold) * 0.55, ROUND]] : []), ...lunged(old, r)]);
  }
  const e = room(b, 0.3, 0.5), at = (x) => mix({ ...x, yaw: 0.5, hdY: -0.34, bZ: -0.08, rF: [-0.13, 0.26], lF: [0.2, -0.3], rFy: -0.3, lFy: 0.8, sw: [-0.5, 0.04], lH: [0.24, -0.2, 0.32], rH: [-0.08, -0.2, 0.16] }, x, e);
  return onALine([
    ...legsFirst(old, b, [
      [cock * 0.3, { gather: true, yaw: 0.36, bY: -0.13, bZ: -0.06, hip: 0.0, spY: -0.1, rH: [-0.1, -0.1, 0.3], rP: [-0.75, -0.5, -0.4], sw: [W2B(-0.1, 0.36), 0.1], ...DOWN, hdY: -0.2, rF: [-0.14, 0.02, 0.0], lF: [0.2, -0.26] }],
      [cock * 0.72, { gather: true, ...at({ ...BACK, bY: -0.24 * k, bZ: -0.26, rH: [-0.11, -0.22, 0.1], sw: [W2B(-0.03, -0.2), 0.05], lH: [0.02, 0.02, 0.46] }) }],
      [cock, at({ ...BACK, yaw: -0.27, bY: -0.29 * k, bZ: -0.31, rH: [-0.11, -0.28, 0.05], sw: [W2B(0, -0.27), 0.04], lH: [0.0, 0.0, 0.48] })],
    ], 0.6 * e),
    ...(e > 0.4 ? [[cock + (1 - cock) * 0.55, ROUND]] : []),
    ...lunged(old, e),
  ]);
};

/** A red thrust: the wind-up stays as the owner picked it (Piercing Ash, 2026-11-26); the free arm was folded up beside his ear, a fist
 *  sticking out past the hat. It stays arched over behind him as in his guard, and is thrown back as he goes. */
const ARCH = { lH: [0.26, 0.34, -0.22], lP: [0.85, 0.05, -0.5] };
const perils = (old) => onALine([...old.filter(([u]) => u < 1 - 1e-6).map(([u, k]) => [u, { ...k, ...(k.lH ? ARCH : {}) }]), ...lunged(old)], 0.03);
/** The one that ends a long string is held in the red coil, the blade trailing behind him: a thrust would have to swing it half round
 *  him first. He sinks onto the rear leg as he does for Piercing Ash: the hilt drawn back beside the hip, the point on the hero. */
const perilDrawn = (old, b) => {
  const coil = pose({ yaw: 0.86, at: [-0.03, -0.06], turn: 0, hip: 0.14, spY: 0.02, spX: 0.06, bY: -0.31, bZ: -0.13, pitch: 0.05, rH: [-0.12, -0.3, -0.06], rP: [-0.7, -0.35, -0.65], rF: [-0.13, 0.44], lF: [0.22, -0.5], rK: [-0.35, 0, 1], lK: [0.6, 0, 0.8], rFy: -0.2, lFy: 0.95, ...ARCH });
  return onALine([...legsFirst(old, b, [[0.2, { lH: [0.42, 0.12, -0.2], lP: [0.8, -0.4, -0.4] }], [0.42, coil], [0.84, { ...coil, bY: -0.335, bZ: -0.15, rH: [-0.13, -0.32, -0.09] }]]), ...lunged(old)], 0.03);
};

// ---------------------------------------------------------------- kicks
/** A flagstone tipped up on the point of his blade: the point goes into the joint before him with his weight coming down over the front
 *  foot, the hilt is pressed down beside his knee (the point goes up, and the stone with it) and flicked up past his shoulder. (He sat
 *  on the folded rear leg, the hand in his own thigh, and the flick went across his face.) */
const LEVER = (u0, u1, u2) => {
  const k = (o) => ({ ...pose({ yaw: 0.36, at: [0, 0], turn: 0, hip: 0.08, spY: -0.16, bX: 0.03, bZ: 0.1, rF: [-0.12, 0.56], lF: [0.2, -0.34], rK: [-0.4, 0, 1], lK: [0.6, 0, 0.8], rFy: -0.15, lFy: 0.8, flat: 0.75, rP: [-0.85, -0.25, -0.45], lH: [0.42, -0.1, 0.02], lP: [0.5, -0.8, -0.3], hdX: 0.1, ...o }) });
  return [
    [u0, holds(k({ bY: -0.3, pitch: 0.24, spX: 0.16 }), { grip: [-0.32, 0.76, 0.5], tip: [-0.06, 0.02, 1.42] })],
    [u1, holds(k({ bY: -0.36, bZ: 0.06, pitch: 0.3, spX: 0.2, lH: [0.4, -0.02, -0.12] }), { grip: [-0.34, 0.54, 0.44], tip: [-0.08, 0.05, 1.5] })],
    [u2, k({ yaw: 0.3, at: [-0.55, 0.85], bY: -0.2, bZ: -0.03, pitch: -0.02, spX: -0.02, hdX: 0, rH: [-0.16, 0.12, 0.34], rP: [-0.85, -0.35, 0.2], rF: [-0.12, 0.46], lF: [0.2, -0.3], lH: [0.36, -0.06, 0.22], lP: [0.6, -0.75, 0] })],
  ];
};
/** A kick of the right foot: he sinks over both feet (a red one's coil, held), his hips go over the other foot, the knee is drawn up, the
 *  foot goes out along the thigh's line, is folded again and set down. The sword hangs long behind him, the free hand before his chest.
 *  With a `lever` (a flagstone tipped up on the blade's point first) he does that and kicks out of it. */
function kicked(old, b) {
  const tell = b.def.tell, lever = !!b.def.lever, hit = contactOf(old), at = hit[1].rF;
  const C = { ...hit[1], bX: 0.07, bY: -0.09, bZ: -0.1, pitch: -0.24, spX: 0.02, roll: 0.05, hdY: -0.12, lF: [0.15, -0.17], lFy: 0.8, flat: 0.85, rK: [0, 0.35, 1] };
  const low = tell === 'red', cock = { bX: 0.07, yaw: 0.35, hip: 0.1, bY: low ? -0.24 : -0.13, bZ: -0.13, pitch: low ? 0.12 : -0.04, spX: low ? 0.08 : -0.02, roll: 0.03, hdY: -0.3, lF: [0.15, -0.17], lFy: 0.8, flat: 0.85 };
  const up = chamber(cock, -1, at, { up: low ? 0.1 : 0.28, fold: low ? 1.15 : 1 }), back = chamber(C, -1, at, { up: 0.24, fold: 1.4 });
  const behind = { arm: 0, rH: [-0.26, -0.38, -0.14], rP: [-0.45, -0.35, -0.85], swF: [0, 1, 0], sw: [-2.35, -0.34] }, ward = { lH: [0.2, -0.02, 0.42], lP: [0.6, -0.8, 0.1] };
  const sunk = { ...cock, ...behind, ...ward, bX: 0.03, sw: [-2.6, -0.3], bY: low ? -0.32 : -0.22, bZ: -0.09, pitch: low ? 0.18 : 0.06, rF: [-0.14, 0.32], lF: [0.2, -0.36], lFy: 0.85, rK: [-0.35, 0, 1], lK: [0.6, 0, 0.8], ...(low ? { lH: [0.12, -0.08, 0.46] } : {}) };
  const windup = lever
    ? LEVER(0.22, 0.44, 0.58)
    : [[0.17, { gather: true, ...DOWN }], [low ? 0.36 : 0.42, { gather: !low, ...sunk }], [0.66, { ...sunk, bY: sunk.bY - 0.02, bZ: -0.1 }]];
  return [
    ...windup,
    [0.86, { ...cock, ...behind, ...ward, rF: up.foot, rK: up.knee, lK: [0.4, 0, 0.9] }],
    [1.0, { ...C, ...behind, ...ward, lH: [0.3, 0.0, 0.32], e: 'i' }],
    // (the hold of a hit takes the first of what is left, and he catches up after it: the shin is folded over all the rest)
    [1.08, { ...C, ...behind, ...ward, lH: [0.32, 0.0, 0.3], pitch: -0.22 }],
    [1.68, { ...C, ...behind, ...ward, lH: [0.34, 0.0, 0.28], pitch: -0.1, bZ: -0.06, rF: back.foot, rK: back.knee }],
    [2.0, { ...C, ...behind, ...ward, bX: 0.03, roll: 0, pitch: 0.02, spX: 0.04, bY: -0.18, bZ: 0.0, rF: [-0.12, 0.38], rFy: -0.25, flat: 0.95 }],
  ];
}

// ---------------------------------------------------------------- spins and cuts
const WOUND = { arm: 1, ext: 0.7, lead: -0.15, lH: [0.16, -0.04, 0.42], lP: [0.8, -0.5, 0.1], roll: 0.04 };
/** Every beat without keys of its own above or below (makeRealise's `drawn.each`). */
function each(old, b, beats) {
  const tell = b.def.tell, own = (lookOf('ashForm', '0') !== '0' ? b.def.formKeys : null) ?? b.def.keys, hit = contactOf(old);
  if (!hit) return null;
  const f = hit[1].rF;
  if (f?.length === 3 && f[1] > 0.4 && !b.def.lift) return kicked(old, b);
  const c = cutOf(own), kind = b.def.zone?.kind;
  if (b.def.lift && c) return leapKeys(old, own, b, beats);
  // (the qi cuts are thrown with a blow's own body: `release` stays with them)
  if (!b.def.feint && !b.def.leap && !b.def.spring && !b.def.cast && kind !== 'ring' && kind !== 'line' && c && Math.abs(c.from[0]) > 0.6 && Math.abs(c.to[0] - c.from[0]) > 1.2) return cutKeys(old, own, b, beats);
  if (kind === 'line' && tell === 'red') return beats.length > 1 ? perilDrawn(old, b) : perils(old);
  const side = heldSide(old, own, tell), low = (hit[1].bY ?? 0) < -0.4, next = beats[beats.indexOf(b) + 1];
  const spin = turnThrough(side ?? old, { coil: low ? 1.2 : 1.35, into: next?.def.zone?.kind === 'ring' ? 1.1 : 0, wound: low ? { ...WOUND, lH: [0.2, -0.1, 0.38] } : WOUND });
  return spin ? spinKeys(spin, low, b, beats) : side;
}

// ---------------------------------------------------------------- moves of their own
const ownKeys = (b) => (lookOf('ashForm', '0') !== '0' ? b.def.formKeys : null) ?? b.def.keys;
const cutHere = (old, b, beats) => cutKeys(old, ownKeys(b), b, beats);
const AIR = { rFy: -0.1, lFy: 0.3, flat: 0.1 };
/** A flight from u0 to u1 of a wind-up (his root carries him): off the back foot's toes, the front knee drawn up and the blade long
 *  behind him, a leg reaching down, his knees under him as he lands. */
const flight = (u0, u1) => {
  const at = (k) => u0 + (u1 - u0) * k, trail = { rP: [-0.5, -0.5, -0.7], lP: [0.55, -0.75, 0.1] };
  return [
    [at(0.1), pose({ yaw: 0.35, at: [-1.3, -0.2], turn: 0.5, rH: [-0.2, -0.28, 0.16], ...trail, bY: 0.02, bZ: 0.04, pitch: 0.18, spX: 0.08, ...AIR, rF: [-0.1, 0.26, 0.3], lF: [0.17, ANK + 0.03, -0.42], rK: [-0.15, 0.3, 1], lK: [0.35, -0.2, 1], lH: [0.32, 0.12, 0.34] })],
    [at(0.45), pose({ yaw: 0.25, at: [-2.4, -0.15], turn: 0.4, rH: [-0.26, -0.34, -0.22], ...trail, bY: 0.0, pitch: 0.14, spX: 0.06, ...AIR, rF: [-0.1, 0.46, 0.32], lF: [0.16, 0.32, -0.46], rK: [-0.12, 0.6, 1], lK: [0.3, -0.3, 1], lH: [0.16, 0.06, 0.46] })],
    [at(0.82), pose({ yaw: 0.3, at: [-2.3, -0.1], turn: 0.4, rH: [-0.26, -0.3, -0.18], ...trail, bY: -0.02, pitch: 0.02, ...AIR, rF: [-0.11, 0.2, 0.5], lF: [0.18, 0.34, -0.34], rK: [-0.2, 0.2, 1], lK: [0.35, -0.1, 1], lH: [0.24, 0.0, 0.42] })],
    [at(1.03), pose({ yaw: 0.35, at: [-2.2, -0.05], turn: 0.4, rH: [-0.24, -0.34, -0.16], ...trail, bY: -0.36, bZ: 0.02, pitch: 0.17, spX: 0.1, ...STAY, lH: [0.2, -0.08, 0.42] })],
  ];
};

const moves = {
  // the feint: he drew the hilt to his chest and stood. He draws a thrust, lets half of it go, stops it dead and takes it back; the
  // true one waits behind it as every held thrust of his does (the hilt was held up at the hat's brim, the elbow in the air)
  hesitate: {
    beats: {
      0: () => [
        [0.24, { gather: true, ...DOWN }],
        [0.6, pose({ yaw: 0.34, at: [0, 0.05], turn: 0, hip: 0.06, spY: -0.16, bY: -0.24, bZ: -0.14, pitch: 0.04, rH: [-0.1, -0.24, 0.08], rP: [-0.75, -0.3, -0.65], rF: [-0.13, 0.24], lF: [0.2, -0.32], lH: [0.06, -0.04, 0.46], lP: [0.7, -0.6, 0.1] })],
        [1.0, { ...pose({ yaw: 0.4, at: [0, 0.03], turn: 0, spY: -0.1, bY: -0.27, bZ: 0.08, pitch: 0.08, spX: 0.1, rH: [-0.02, -0.06, 0.42], rP: [-0.75, -0.5, -0.3], rF: [-0.12, 0.5], lF: [0.21, -0.36], lH: [0.36, -0.06, -0.14], lP: [0.5, -0.75, -0.4] }), e: 'i' }],
        [1.4, pose({ yaw: 0.42, at: [0.02, 0.05], turn: 0, spY: -0.1, bY: -0.25, bZ: 0.05, pitch: 0.05, spX: 0.08, rH: [-0.02, -0.08, 0.38], rP: [-0.75, -0.5, -0.3], rF: [-0.12, 0.5], lF: [0.21, -0.36], lH: [0.37, -0.08, -0.1], lP: [0.5, -0.75, -0.4] })],
        [2.0, { settle: true, ...pose({ yaw: 0.46, at: [0.04, 0.08], turn: 0, spY: -0.12, bY: -0.22, bZ: -0.02, pitch: 0.03, rH: [-0.04, -0.14, 0.24], rP: [-0.75, -0.5, -0.4], rF: [-0.12, 0.44], lF: [0.2, -0.34], lH: [0.3, -0.06, 0.3], lP: [0.6, -0.7, 0] }) }],
      ],
      1: thrustDrawn(1, 0.75, 0.55),
    },
  },
  // a cut begun over his right shoulder and stopped there: the hand off to one side of the hat, the free one out at the hero
  mirrorFeint: {
    beats: {
      0: () => {
        const up = (k) => pose({ yaw: 0.28, at: [-1.0, 1.05], turn: 0.5, rH: [-0.13, 0.35, 0.05], rP: [-0.85, -0.15, 0.45], bY: -0.14, bZ: -0.06, pitch: -0.03, spX: -0.04, ...SET, ...free('l', 'cock'), ...k });
        return [
          [0.24, { gather: true, ...DOWN }],
          [0.62, up()],
          [0.84, up({ bY: -0.16, at: [-1.05, 1.12] })],
          [1.0, { ...up({ yaw: 0.36, at: [-0.75, 0.85], rH: [-0.1, 0.27, 0.16], bZ: 0.03, bY: -0.2, pitch: 0.04, rF: [-0.12, 0.48], lF: [0.2, -0.34] }), e: 'i' }],
          [2.0, { settle: true, ...up({ yaw: 0.6, at: [-0.2, 0.9], rH: [0.02, 0.18, 0.3], bZ: 0.0, bY: -0.18, rF: [-0.12, 0.48], lF: [0.2, -0.34] }) }],
        ];
      },
    },
  },
  // the two quick ones out of his guard: the free hand stays back over the hat until the blade goes
  needleDart: {
    beats: {
      0: (old) => onALine([
        [0.5, pose({ yaw: 0.72, at: [0.05, 0.08], turn: 0, hip: 0.03, spY: -0.32, bY: -0.22, bZ: -0.08, pitch: 0.04, rH: [-0.06, -0.17, 0.1], rP: [-0.75, -0.45, -0.5], ...SET, lH: [0.16, 0.41, -0.22], lP: [0.85, 0.1, -0.5] })],
        [0.72, { lH: [0.44, 0.3, -0.18], lP: [0.3, -0.5, -0.8] }], // (round his side, not down behind his back)
        ...lunged(old).map(([u, k]) => [u, u < 1.2 ? { ...k, lH: [0.44, 0.09, -0.29] } : k]),
      ]),
    },
  },
  wristFlick: {
    beats: {
      0: (old) => {
        const h = contactOf(old)[1], end = (k) => pose({ yaw: 0.34, at: [-0.98, -0.32], ext: 0.5, lead: 0.25, bY: h.bY + 0.02, bZ: 0.09, pitch: 0.08, hip: 0.08, rF: h.rF, lF: h.lF, lFy: h.lFy, ...k });
        return [
          [0.5, pose({ yaw: 0.74, at: [0.72, 0.98], turn: 0.4, rH: [0.1, 0.12, 0.36], rP: [-0.5, -0.8, 0.35], bY: -0.19, bZ: -0.06, pitch: 0.0, spX: 0.0, ...SET, lH: [0.22, 0.36, -0.2], lP: [0.85, 0, -0.5] })],
          [1, { ...landed(old, 'r'), lH: [0.38, 0.1, -0.18], lP: [0.6, -0.6, -0.5] }],
          [1.6, { ...end({ lH: [0.45, 0.0, -0.1], lP: [0.5, -0.8, -0.4] }), e: 'o' }],
          [2, { settle: true, ...end({ at: [-0.9, -0.26], bY: h.bY + 0.05, lH: [0.44, -0.02, -0.08], lP: [0.5, -0.8, -0.4] }) }],
        ];
      },
    },
  },
  // five thrusts, high and low by turns: his weight goes back and forth between his feet and the hilt from hip and chest; the free arm
  // stays long behind him and only answers (it went from before his chest to his ear and back, five times). A high one comes in from the
  // shoulder, a low one is drawn back down the very line it strikes on
  needles: {
    beats: {
      ...Object.fromEntries([0, 1, 2, 3].map((i) => [i, (old, b, beats) => {
        const high = i % 2, h = contactOf(old)[1], arm = (k) => ({ lH: [0.36 + 0.05 * k, 0.04 - 0.1 * k, -0.33 + 0.2 * k], lP: [0.6, -0.7, -0.4] });
        const from = pose({ yaw: 0.76, at: [0, 0.09], turn: 0, hip: 0.12, spY: -0.08, spX: 0.04, bY: -0.21, bZ: -0.08, pitch: 0.05, rH: [-0.08, -0.06, 0.12], rP: high ? [-0.8, -0.35, -0.5] : [-0.7, -0.45, -0.6], rF: i ? h.rF : [-0.12, 0.36], lF: i ? h.lF : [0.2, -0.32], ...arm(1) });
        const back = (by) => (high ? from : drawnBack(from, h, by));
        const out = (k) => pose({ yaw: 0.32, sw: h.sw, turn: 0, hip: -0.05, spY: -0.04, spX: 0.12, bY: -0.3, bZ: 0.12, pitch: 0.07, rH: high ? [-0.17, 0.03, 0.55] : [-0.22, -0.06, 0.55], rP: h.rP ?? [-0.6, -0.8, 0], rF: h.rF, lF: h.lF, rK: h.rK, lK: h.lK, lFy: h.lFy, ...arm(0), ...k });
        return onALine([
          ...(i ? [] : [[0.24, { gather: true, lH: [0.42, 0.18, -0.12], lP: [0.8, -0.35, -0.4] }]]),
          ...(i === 2 ? [[0.56, back(0.46)], [0.72, back(0.49)]] : [[0.6, back(0.48)]]),
          [1, { ...h, ...arm(0), e: 'i' }],
          [1.6, { ...out(), e: 'o' }],
          [2, { settle: true, ...out({ bZ: 0.09 }) }],
        ], 0, i ? 2 : 3);
      }])),
      4: thrustDrawn(1, 0.6),
    },
  },
  // the hand he raises over his hat goes round to the hilt, not through his face; he lands in a deep front stance and stays in it, the
  // steel over the stones (he bowed to them with the hilt at his shin, his back knee in the ground)
  heavenFall: {
    beats: {
      0: (old) => {
        const h = contactOf(old)[1], legs = { rF: h.rF, lF: h.lF, rK: h.rK, lK: h.lK, flat: 0.8 };
        const low = (k) => ({ ...h, ...legs, two: 1, yaw: 0.38, bZ: 0.08, pitch: 0.17, spX: 0.1, hdX: -0.12, sw: [W2B(0.18, 0.38), -0.34], rH: [0.03, -0.27, 0.43], ...k });
        return [
          [0.11, { gather: true, lH: [0.44, 0.18, 0.08], lP: [0.8, -0.4, 0] }],
          ...old.filter(([u]) => u < 1 - 1e-6).map(([u, k]) => [u, u < 0.3 ? { ...k, two: 0, lH: [0.2, -0.05, 0.42], lP: [0.6, -0.8, 0.1] } : k]),
          [1, h],
          [1.4, low({ bY: -0.46, e: 'o' })],
          [2, low({ bY: -0.43, sw: [W2B(0.24, 0.38), -0.32], pitch: 0.14 })],
        ];
      },
    },
  },
  // the storm: he cut the same cut four times over. The second comes back up the way the first fell, off his other shoulder
  qiStorm: {
    beats: {
      1: (old) => {
        const h = contactOf(old)[1], legs = { rF: h.rF, lF: h.lF, rK: h.rK, lK: h.lK, lFy: h.lFy };
        const end = (k) => pose({ yaw: 0.26, at: [-0.85, -0.32], ext: 0.45, lead: 0.3, bY: h.bY + 0.02, bZ: 0.09, pitch: 0.11, hip: 0.08, ...legs, ...k });
        return [
          [0.3, { arm: 0, rH: [0.2, -0.16, 0.36], rP: [-0.5, -0.8, 0.3], ...free('r', 'via') }],
          [0.74, pose({ yaw: 0.92, at: [1.15, 1.0], turn: 0.6, rH: [0.25, 0.1, 0.28], rP: [-0.45, -0.6, 0.6], bY: -0.19, bZ: -0.05, pitch: 0.0, spX: 0.0, ...STAY, rK: [-0.3, 0, 1], lK: [0.6, 0, 0.8], ...free('r', 'cock') })],
          [1, landed(old, 'r')],
          [1.6, { ...end(free('r', 'end')), e: 'o' }],
          [2, { settle: true, ...end({ ...free('r', 'set'), at: [-0.8, -0.28], bY: h.bY + 0.05, bZ: 0.07 }) }],
        ];
      },
      2: (old, b, beats) => cutKeys(old, ownKeys(b), b, beats, { at: [-0.85, -0.32], yaw: 0.26, way: -1 }),
    },
  },
  // three flagstones tipped up and cut through in the air with one level cut
  flagFan: { beats: { 0: (old, b, beats) => [...LEVER(0.2, 0.36, 0.5), ...cutHere(old, b, beats).filter(([u]) => u > 0.6)] } },
  // the bell: a flight in his standing legs, a hand before his mouth. Three blows of a man who strikes a bell with his whole back
  bellToll: {
    beats: {
      0: (old, b, beats) => [...flight(b.def.go[0], b.def.go[1]), ...cutHere(old, b, beats).filter(([u]) => u > b.def.go[1] + 0.05)],
      1: cutHere, 2: cutHere,
    },
  },
  // off a pillar: he flies at it with a leg reaching for the stone, takes it on both knees, comes round on it, and goes off it like a
  // bow: a long line from the heels to the point, the legs under him again as he lands
  swallowReturn: {
    beats: {
      0: (old, b, beats) => {
        const end = leapKeys(old, ownKeys(b), { ...b, def: { ...b.def, lift: [[0.64, 0], [0.8, 0.8], [1, 0]] } }, beats).filter(([u]) => u >= 1);
        const over = { at: [-0.9, 1.2], turn: 0.3, rH: [-0.12, 0.38, 0.08], rP: [-0.85, -0.2, 0.4] };
        return [
          ...flight(0.02, 0.62).slice(0, 2),
          [0.46, pose({ yaw: 0.2, at: [-1.6, 0.3], turn: 0.3, rH: [-0.24, -0.12, 0.06], rP: [-0.7, -0.6, -0.3], bY: 0.0, bZ: -0.1, pitch: -0.24, ...AIR, rF: [-0.12, 0.56, 0.5], lF: [0.16, 0.36, 0.36], rK: [-0.2, 0.8, 1], lK: [0.3, 0.6, 1], lH: [0.36, 0.04, 0.24], lP: [0.4, -0.85, 0] })],
          [0.54, pose({ yaw: 0.1, at: [-1.2, 0.8], turn: 0.3, rH: [-0.16, 0.14, 0.18], rP: [-0.8, -0.5, 0], bY: -0.18, bZ: 0.0, pitch: 0.12, ...AIR, rF: [-0.13, 0.4, 0.16], lF: [0.17, 0.36, -0.02], rK: [-0.3, 0.7, 1], lK: [0.4, 0.6, 1], lH: [0.36, -0.06, 0.22], lP: [0.4, -0.85, 0] })],
          [0.63, pose({ yaw: 0.16, ...over, bY: -0.3, bZ: -0.04, pitch: 0.42, spX: 0.12, hdX: -0.3, ...AIR, rF: [-0.13, 0.3, -0.3], lF: [0.18, 0.5, -0.34], rK: [-0.3, 0.2, 1], lK: [0.4, 0.3, 1], lH: [0.24, -0.02, 0.42], lP: [0.5, -0.8, 0.1] })],
          [0.74, pose({ yaw: 0.2, ...over, bY: 0.02, bZ: 0.1, pitch: 0.66, spX: 0.1, hdX: -0.45, ...AIR, rF: [-0.1, 0.42, -0.66], lF: [0.17, 0.62, -0.74], rK: [-0.1, -0.5, 1], lK: [0.2, -0.5, 1], lH: [0.16, 0.06, 0.48], lP: [0.5, -0.8, 0.1] })],
          [0.88, pose({ yaw: 0.26, at: [-0.7, 0.95], turn: 0.5, rH: [-0.08, 0.32, 0.3], rP: [-0.85, -0.3, 0.3], bY: 0.0, bZ: 0.08, pitch: 0.28, spX: 0.08, hdX: -0.15, ...AIR, rF: [-0.1, 0.26, 0.3], lF: [0.18, 0.42, -0.46], rK: [-0.2, 0.3, 1], lK: [0.3, -0.2, 1], lH: [0.42, -0.02, 0.16], lP: [0.4, -0.85, -0.2] })],
          ...end,
        ];
      },
    },
  },
};

// the two changes of phase: he stood in the coil like a picture for most of a second. He breathes in, sinks as it goes out, and draws
// together round the blade (which stays where the fire gathers on it) before he opens from the hips
const gathered = (keys, a, z) => {
  const K = keys.filter(([u, k]) => u <= a + 1e-6 && k.sw).pop()?.[1];
  if (!K) return keys;
  const at = (k) => a + (z - a) * k, arm = (y, z1) => ({ lH: [K.lH[0] + (0.0 - K.lH[0]) * z1, K.lH[1] + y, K.lH[2] - 0.16 * z1], lP: [0.7, -0.65, 0.05] });
  return [
    ...keys.filter(([u]) => u <= a + 1e-6),
    [at(0.34), { ...K, bY: K.bY + 0.025, pitch: K.pitch - 0.05, spX: K.spX - 0.04, hdX: (K.hdX ?? 0) - 0.06, ...arm(0.05, 0) }],
    [at(0.72), { ...K, bY: K.bY - 0.02, pitch: K.pitch + 0.02, spX: K.spX + 0.03, spY: (K.spY ?? 0) - 0.05, ...arm(-0.03, 0.4) }],
    [at(1), { ...K, bY: K.bY - 0.045, bZ: (K.bZ ?? 0) - 0.03, pitch: K.pitch + 0.05, spX: K.spX + 0.06, spY: (K.spY ?? 0) - 0.12, hip: (K.hip ?? 0) + 0.08, ...arm(-0.12, 1) }],
    ...keys.filter(([u]) => u > z + 1e-6),
  ];
};
Object.assign(moves, {
  kindle: {
    beats: {
      0: (old) => gathered(old, 0.4, 0.82).map(([u, k]) => (u < 1 - 1e-6 ? [u, k] : [u, { ...k, lH: [0.44, u > 1.5 ? 0.0 : 0.06, 0.06], lP: [0.5, -0.8, -0.3], ...(u > 1.5 ? { bY: -0.17, pitch: -0.05, spX: 0.0 } : {}) }])),
    },
  },
  ashWind: { beats: { 0: (old, b, beats) => gathered(each(old, b, beats), 0.4, 0.8) } },
});

// every move's way home (realise.js asks a move for its `recovery` here first)
const homed = (name) => ({ recovery: (rec, def, phase) => homeKeys(rec, def, TUNING.recoveryScale[phase - 1]), ...moves[name] });
const all = new Proxy({}, { get: (_, name) => (typeof name === 'string' ? homed(name) : undefined) });

export const DRAWN = { ...D, set: () => D, each, moves: all };
