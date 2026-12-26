import { DIM } from '../../player/heroDims.js';
import { P } from '../../player/anim.js';
import { smoothstep, TAU } from '../../../core/math.js';
import { createDuelPoses } from '../duelist/poses.js';
import { BODY } from '../duelist/bossBodyTuning.js';
import { GUARD, hoverLoco, halDuel } from './poses.js';
import { bound } from './bounds.js';
import { flown, passKeys, pullUp } from './passes.js';
import { glareKeys } from './glares.js';
import { beside, lifts } from './lifts.js';
import { dive } from './dive.js';
import { drawnClips, heaves, tucked } from './drawnClips.js';
import { CLIP_PALMS } from './palms.js';
import { carried } from './carry.js';
import { TUNING } from './tuning.js';

// HALCYON AS HE IS DRAWN (`?anatomy=poses`; duelist/twin.js, ADR-boss-anatomy): his own keys for the eye. The fight is read off
// moves.js; what stands here plays on the same clock, and the hand, the foot or the eyes are where they were at every contact.
//
// Who he is: nothing costs him effort, so nothing in him hurries and he never braces. He stands open, over ONE leg; he looks first and
// the body follows when it suits him; in the air he hangs from the chest, and his legs come after him.

const ANK = DIM.ankle;

/** On the street: chest up, chin level, one leg nearly straight under him (the other: `stand`), the arms hanging clear of him. */
export const GUARD_D = Object.freeze({
  ...GUARD,
  bY: 0.024, bZ: 0, pitch: 0, yaw: -0.1, hip: 0, hipZ: 0, hipX: 0, spX: -0.035, spY: 0.02, spZ: 0, hdX: 0.03, hdY: 0.08, hdZ: 0,
  rH: [-0.09, -0.46, 0.05], rP: [-0.8, -0.2, -0.6], lH: [0.09, -0.46, 0.07], lP: [0.8, -0.2, -0.6],
  rF: [-0.12, ANK, -0.03], lF: [0.135, ANK, 0.07], rK: [-0.22, 0, 1], lK: [0.32, 0, 1], rFy: -0.22, lFy: 0.36,
});
/** The arms folded high on his ribs: the right hand under the left upper arm, the left forearm on the right one. */
export const FOLDED_D = Object.freeze({ rH: [0.31, -0.16, 0.14], rP: [-0.45, -0.88, 0.1], lH: [-0.29, -0.115, 0.21], lP: [0.55, -0.83, 0.05] });

const D = createDuelPoses(GUARD_D, { breath: { k: 1.2, period: 3.8 } });
const SET = { K: D, GUARD: GUARD_D, FOLDED: FOLDED_D };

const SHIFT = 5.2; // s he stands over one leg before he takes the other
/** Which leg carries him: -1 the right .. 1 the left, over a second or so. */
function carries(t) {
  const n = Math.floor(t / SHIFT), u = (t - n * SHIFT) / SHIFT, s = n % 2 ? 1 : -1;
  return s * (1 - 2 * smoothstep(0.76, 1, u));
}

const LONG = 0.8465; // m: the leg that carries him, hip to ankle (its knee at 169 degrees)
/** How high his hips stand when that leg is no shorter than this: they ride over his feet and never pump his knees. */
function tall(p, k) {
  const yaw = p[P.yaw] + p[P.pelvY], c = Math.cos(yaw), s = Math.sin(yaw), up = Math.sin(p[P.pelvZ]);
  let a = 0, b = 0;
  for (let i = 0; i < 2; i++) {
    const w = i ? DIM.hip[0] : -DIM.hip[0], o = i ? P.lF : P.rF, dx = p[o] - p[P.bodyX] - w * c, dz = p[o + 2] - p[P.bodyZ] + w * s;
    const top = p[o + 1] + Math.sqrt(Math.max(0.1, LONG * LONG - dx * dx - dz * dz)) - (DIM.pivot + DIM.pelvis[1] + DIM.hip[1] + w * up);
    if (i) b = top;
    else a = top;
  }
  const h = Math.max(0, 0.02 - Math.abs(a - b)); // (from one leg to the other without a corner)
  p[P.bodyY] += (Math.min(a, b) - (h * h) / 0.08 - p[P.bodyY]) * k;
}

/** Standing: over one leg, that hip up, his shoulders the other way; ribs and folded arms ride his breath. */
function stand(p, A, k) {
  if (!(k > 0.001)) return;
  const s = carries(A.time), ph = (A.time * TAU) / 3.8, br = Math.sin(ph);
  p[P.bodyX] += 0.05 * s * k;
  p[P.pelvZ] += 0.075 * s * k;
  p[P.spZ] -= 0.09 * s * k;
  p[P.hdZ] += 0.02 * s * k;
  p[P.pelvY] += 0.05 * s * k;
  p[P.spY] -= 0.05 * s * k;
  p[P.spX] += 0.014 * br * k;
  p[P.hdX] -= 0.012 * br * k;
  p[P.rH + 1] += 0.01 * br * k;
  p[P.lH + 1] += 0.012 * br * k;
  p[P.rH + 2] += 0.005 * br * k;
  p[P.lH + 2] += 0.006 * br * k;
  tall(p, k);
  // (his body layer lets his hips down with each breath, bossBody.js: a chest does that, not two knees)
  const b = A.host?.drawn?.body, sink = b ? (0.5 - 0.5 * Math.cos(b.ph)) * b.stand * b.k * BODY.hold.breath.sink : 0;
  if (sink > -0.03 && sink < 0.03) p[P.bodyY] += sink * k;
}

/** His footwork, and between his blows (halcyon/poses.js, round the guard above). */
export const POSES = Object.freeze({
  loco: (p, A) => {
    hoverLoco(p, A, SET);
    const T = A.player?.touch;
    // (not before he has let go of his landing: down on both knees for a third of a second, the owner's pick)
    stand(p, A, (1 - Math.min(1, A.wk?.w ?? 0)) * (T ? 1 - Math.max(T.air, smoothstep(0, 1, T.plant)) : 0));
    bound(p, T, SET);
    carried(p, A);
  },
  duel: (p, A) => {
    halDuel(p, A, SET);
    flown(p, A);
    beside(p, A);
    tucked(p, A, FOLDED_D);
    heaves(p, A);
    carried(p, A);
  },
});

/** How the model's own clips end on the drawn body (clipGround.js): the frame he leaves one at, its pace after the contact, how long
 *  his recovery takes to have him (s), and how much before that frame it begins to; `foot`: how long it takes to have the one he
 *  kicked with (down behind him first, then his weight goes back onto it, then the other one). */
export const CLIP_END = {
  clipJab: { to: 34, rate: 1.35, out: 0.34, early: 0.16 },
  clipHook: { to: 40, rate: 1.5, out: 0.34, early: 0.16 },
  clipCross: { to: 57, rate: 1, out: 0.4 },
  clipSideKick: { to: 44, rate: 1.5, out: 0.34, early: 0.1, foot: 0.16 },
  clipSpinKick: { to: 33, rate: 1, out: 0.34 },
};

const moves = {};

// ---------------------------------------------------------------- how a move ends
const secs = (m, phase) => m.recovery * (TUNING.recoveryScale[Math.min(3, Math.max(1, phase)) - 1] ?? 1);
const { gather: _g, settle: _s, ...HOME } = GUARD_D;
/** … and in the air: his hover's legs (airLegs.js), so that the last key does not stand him on the glass first. */
const HANG = { ...HOME, rF: [-0.1, ANK + 0.34, 0.12], lF: [0.12, ANK - 0.02, -0.06], rK: [-0.1, 0.4, 1], lK: [0.1, 0, 1], flat: 0.2 };

const LEGS = new Set(['bX', 'bY', 'bZ', 'flat', 'rFy', 'lFy', 'rF', 'lF', 'rK', 'lK']);
/** A beat's keys with its legs let go `s` seconds after the contact: the builders hold them to the end of the follow-through, over
 *  the first keys of what comes next, and the leg stood out in the air. Trunk and arms keep their own time, or `t` s: the last blow's
 *  are over before he comes home (his chest went to its follow-through, home, and back to it). */
function brief(old, b, s, t = 9) {
  let last = 1, at = null; // (the legs of the contact)
  for (const [u, p] of old) {
    last = Math.max(last, u);
    if (u === 1) at = p;
  }
  const F = (last - 1) * b.F;
  if (!(last > 1.001) || !(F > s)) return old;
  const k = s / F, kt = Math.min(1, t / F), out = [];
  for (const [u, pose] of old) {
    if (!(u > 1)) {
      out.push([u, pose]);
      continue;
    }
    const legs = {}, rest = {};
    for (const f in pose) (LEGS.has(f) ? legs : rest)[f] = pose[f];
    // (the last blow's: his way home begins at where they were, and the builders have them half way under him by then: they went
    // in, out again and in)
    if (t < 9 && at) for (const f of ['rF', 'lF', 'rFy', 'lFy', 'flat']) if (f in at) legs[f] = at[f];
    if (pose.e) legs.e = pose.e;
    out.push([1 + (u - 1) * k, legs], [1 + (u - 1) * kt, rest]);
  }
  return out.sort((p, q) => p[0] - q[0]);
}

/** A close blow's way home (flight.js brings him down in some 0.15 s of it): the leg he had drawn up comes under him and takes him, its
 *  toes first, his weight goes over it, the other comes through from behind and he stands up on the two. (Its sole level at once, the foot
 *  hung flat a hand's breadth over the street until he was down.) */
const toStreet = (old, m, phase) => {
  const T = secs(m, phase), r = (s) => Math.min(0.97, s / T), k = Math.min(1, T / 0.5);
  return [
    [r(0.08), { rF: [-0.12, ANK + 0.03, 0], lF: [0.12, ANK + 0.1, -0.42], rK: [-0.22, 0, 1], flat: 0.3, bY: -0.19, bZ: 0.01, pitch: 0.14, hdX: 0 }],
    [r(0.16), { rF: [-0.12, ANK - 0.035, -0.01], lF: [0.12, ANK + 0.1, -0.35], flat: 1, bY: -0.165, bZ: 0.01, pitch: 0.13 }],
    [r(0.25 * k), { rF: [-0.12, ANK - 0.015, -0.02], lF: [0.125, ANK + 0.1, -0.19], bY: -0.11, bZ: 0.02, pitch: 0.09, rH: [-0.05, -0.3, 0.2], lH: [0.05, -0.3, 0.2] }],
    [r(0.42 * k), { rF: [-0.12, ANK, -0.03], lF: [0.137, ANK, 0.06], bY: -0.03, bZ: 0.01, pitch: 0.03, rFy: -0.22, lFy: 0.36 }],
    [1, HOME],
  ];
};
for (const n of ['meetAndGreet', 'smile', 'tap']) moves[n] = { recovery: toStreet };
/** … out of the Flick, which he throws at his full height: he comes down with his flight, his knees taking no more than that. (With the
 *  others' heights, which start low, his whole body fell a hand and a half in one frame, still in the air.) */
const FLICK_SINK = [0, -0.04, -0.075, -0.05];
moves.flick = { recovery: (old, m, phase) => toStreet(old, m, phase).map((k, i) => (i < FLICK_SINK.length ? [k[0], { ...k[1], bY: FLICK_SINK[i] }] : k)) };
/** … and a kick's: the knee folds first, the foot back before it, while the other leg takes him; then it is set down beside that one. (It
 *  fell from the hero's chest to the street in a tenth of a second.) */
moves.blink = {
  recovery: (old, m, phase) => {
    const T = secs(m, phase), r = (s) => Math.min(0.97, s / T), k = Math.min(1, T / 0.5);
    return [
      [r(0.07), { rF: [-0.08, 0.66, 0.5], rK: [-0.15, 0.75, 0.65], lF: [0.125, ANK + 0.09, 0.02], lK: [0.25, 0.1, 1], flat: 0.3, bY: -0.12, bZ: 0.08, pitch: 0, hdX: 0 }],
      [r(0.16), { rF: [-0.11, 0.4, 0.27], rK: [-0.2, 0.45, 1], lF: [0.13, ANK - 0.035, 0.03], flat: 1, bY: -0.12, bZ: 0.05, pitch: 0.03, rH: [-0.05, -0.3, 0.2], lH: [0.05, -0.3, 0.2] }],
      [r(0.27 * k), { rF: [-0.12, ANK + 0.07, 0.07], rK: [-0.22, 0.1, 1], lF: [0.135, ANK - 0.012, 0.05], bY: -0.07, bZ: 0.03, pitch: 0.03 }],
      [r(0.36 * k), { rF: [-0.12, ANK, -0.02], rK: [-0.22, 0, 1], lF: [0.137, ANK, 0.06], bY: -0.03, bZ: 0.01, pitch: 0.02, rFy: -0.22, lFy: 0.36 }],
      [1, HOME],
    ];
  },
};
/** The Backhand sets him down on its bent front knee: that foot stays where it met the street, he comes up over it with the long leg
 *  walking in under him, and only then does it come back beside the other. */
moves.backhand = {
  recovery: (old, m, phase) => {
    const T = secs(m, phase), r = (s) => Math.min(0.97, s / T), k = Math.min(1, T / 0.5), front = [-0.17, ANK, 0.31];
    return [
      [r(0.05), { rF: [-0.17, ANK - 0.09, 0.33], lF: [0.17, ANK - 0.05, -0.39], flat: 1, bY: -0.28, bZ: 0.2, pitch: 0.26, spX: 0.12, rH: [-0.2, -0.37, 0.3], lH: [0.15, -0.24, 0.16] }],
      [r(0.14 * k), { rF: [-0.17, ANK - 0.05, 0.31], lF: [0.16, ANK + 0.05, -0.31], bY: -0.21, bZ: 0.21, pitch: 0.18, spX: 0.06, rH: [-0.15, -0.42, 0.17], lH: [0.12, -0.34, 0.16] }],
      [r(0.25 * k), { rF: front, lF: [0.137, ANK + 0.1, -0.04], bY: -0.12, bZ: 0.15, pitch: 0.1, spX: 0.02, rH: [-0.1, -0.44, 0.1], lH: [0.1, -0.42, 0.11] }],
      [r(0.34 * k), { rF: front, lF: [0.137, ANK, 0.06], bY: -0.07, bZ: 0.09, pitch: 0.05, rFy: -0.22, lFy: 0.36 }],
      [r(0.42 * k), { rF: [-0.14, ANK + 0.07, 0.1], lF: [0.137, ANK, 0.06], bY: -0.035, bZ: 0.03, pitch: 0.02 }],
      [1, HOME],
    ];
  },
};
/** … and one that leaves him in the air: the knee that went with the blow stays up, the long leg comes through under him after his
 *  chest is over his hips, and hangs. */
const toAir = (old, m, phase) => {
  const T = secs(m, phase), r = (s) => Math.min(0.97, s / T), k = Math.min(1, T / 0.55);
  return [
    [r(0.14 * k), { ...HANG, bY: -0.12, bZ: 0.08, pitch: 0.16, spX: 0.02, hdX: -0.06, rF: [-0.1, ANK + 0.2, 0.2], lF: [0.115, ANK - 0.04, -0.42], rH: [-0.03, -0.24, 0.26], lH: [0.05, -0.3, 0.2], flat: 0 }],
    [r(0.3 * k), { ...HANG, bY: -0.03, bZ: 0.02, pitch: 0.03, rF: [-0.1, ANK + 0.31, 0.17], lF: [0.12, ANK - 0.05, -0.2], rH: [-0.08, -0.4, 0.12], lH: [0.08, -0.42, 0.12], flat: 0 }],
    [1, HANG],
  ];
};
for (const n of ['riposte', 'streakFlurry']) moves[n] = { recovery: toAir };
/** The palm that has pushed him off stays out there, open, and sinks to his side as he comes upright: drawn back to the chin first, his
 *  hands went in, and down, in seven frames. (`arms`: from the contact on.) */
const palmOut = (beats, arms) => beats.map(([u, p]) => (u > 1.001 && (p.rH || p.lH) ? [u, { ...p, ...arms }] : [u, p]));
Object.assign(moves.riposte, {
  beats: { 0: (old, b, beats, phase) => palmOut(each(old, b, beats, phase), { rH: [-0.12, -0.04, 0.56], lH: [-0.04, -0.26, 0.1] }) },
  recovery: (old, m, phase) => toAir(old, m, phase).map(([r, p], i) => (i === 0 ? [r, { ...p, rH: [-0.13, -0.16, 0.45], lH: [0.03, -0.34, 0.11] }] : i === 1 ? [r, { ...p, rH: [-0.11, -0.38, 0.23] }] : [r, p])),
});
// (the clip has him until his kick is back; then what stands under it. The kick carried him 0.8 m out over his standing foot: the other one
// is set down behind him as his hips come to it. Down a tenth of a second before them, it pulled them 0.18 m down and let them up again)
moves.clipSideKick = {
  recovery: (old, m, phase) => {
    const T = secs(m, phase), r = (s) => Math.min(0.97, s / T);
    return [
      [r(0.24), { ...HOME, bY: -0.1, bZ: 0.46, rF: [-0.13, ANK + 0.2, 0.32], rK: [-0.2, 0.3, 1], rFy: -0.3, flat: 0.4 }],
      [r(0.42), { ...HOME, bY: -0.08, bZ: 0.36, rF: [-0.13, ANK + 0.15, 0.17], rK: [-0.2, 0.2, 1], rFy: -0.3, flat: 0.7 }],
      [r(0.52), { ...HOME, bY: -0.075, bZ: 0.22, rF: [-0.13, ANK + 0.08, 0.04], rK: [-0.2, 0.1, 1], rFy: -0.3 }],
      [r(0.61), { ...HOME, bY: -0.06, bZ: 0.1, rF: [-0.13, ANK, 0], rFy: -0.3 }],
      [1, HOME],
    ];
  },
};

// ---------------------------------------------------------------- Applause
/** One clap: the arms go wide and behind him and his chest opens between them; then the two palms are on each other and all of him is
 *  shut round them. He keeps them there while it runs out over the plaza, looking over his fingers. */
const WIDE = {
  yaw: 0, roll: 0, hip: 0, hipX: 0, hipZ: 0, spY: 0, spZ: 0, hdY: 0, hdZ: 0.06, bX: 0, bY: -0.06, bZ: -0.04, pitch: -0.1, spX: -0.12, hdX: 0.06,
  rH: [-0.5, 0.1, -0.06], rP: [-0.3, -0.5, -0.8], lH: [0.5, 0.1, -0.06], lP: [0.3, -0.5, -0.8],
  rF: [-0.1, ANK + 0.3, 0.16], lF: [0.12, ANK - 0.02, -0.12], rK: [-0.1, 0.4, 1], lK: [0.1, 0, 1], rFy: -0.1, lFy: 0.1, flat: 0,
};
const SHUT = {
  ...WIDE, bY: -0.16, bZ: 0.1, pitch: 0.16, spX: 0.12, hdX: -0.04, hdZ: 0, rH: [0.146, 0.08, 0.5], rP: [-0.85, -0.45, -0.25], lH: [-0.146, 0.08, 0.5], lP: [0.85, -0.45, -0.25],
  rF: [-0.1, ANK + 0.2, -0.14], lF: [0.11, ANK + 0.04, -0.42],
};
moves.applause = {
  beats: {
    0: () => [
      [0.13, { ...WIDE, bY: -0.05, pitch: 0.04, spX: 0.05, hdX: 0.06, rH: [-0.16, -0.24, 0.22], lH: [0.16, -0.24, 0.22] }],
      [0.4, { ...WIDE, rH: [-0.5, 0.08, 0.02], lH: [0.5, 0.08, 0.02], pitch: -0.07, spX: -0.08 }],
      [0.75, { ...WIDE, bY: -0.03 }],
      [1, { ...SHUT, e: 'i' }],
      [1.35, { ...SHUT, bY: -0.18, spX: 0.14 }],
      [1.7, { ...SHUT, bY: -0.16, spX: 0.12, rF: [-0.1, ANK + 0.24, -0.04], lF: [0.115, ANK + 0.02, -0.36] }],
    ],
  },
  recovery: () => [
    [0.55, { ...HANG, bY: -0.05, bZ: 0.04, pitch: 0.05, spX: 0.02, hdX: -0.02, rH: [-0.06, -0.12, 0.42], rP: [-0.85, -0.45, -0.25], lH: [0.06, -0.12, 0.42], lP: [0.85, -0.45, -0.25] }],
    [1, HANG],
  ],
};

// ---------------------------------------------------------------- on one knee
/** His left knee down, the thigh upright over it, that foot behind him on its toes; the right foot flat, the shin upright over it. */
const KNEE = {
  yaw: 0, roll: 0, hip: 0, hipX: 0, hipZ: 0, spY: 0, spZ: 0, hdY: 0, hdZ: 0, bX: 0.02, bY: -0.46, bZ: 0.02, pitch: 0.14, spX: 0.14, hdX: 0.3,
  rF: [-0.15, ANK, 0.45], lF: [0.125, ANK + 0.13, -0.4], rK: [-0.3, 0.1, 1], lK: [0.06, -0.7, 0.7], rFy: -0.16, lFy: 0.04, flat: 1,
  rH: [0.0, -0.32, 0.22], rP: [-0.75, -0.6, -0.1], lH: [0.1, -0.44, 0.1], lP: [0.85, -0.2, -0.45],
};
/** The breath in: the chest opens over the hips, the elbows stay behind, the head last; one knee still up. */
const BREATH = {
  bX: 0, bY: 0, bZ: 0.02, pitch: -0.06, spX: -0.12, hdX: 0.06, rH: [-0.2, -0.44, -0.08], rP: [-0.8, 0.1, -0.6], lH: [0.2, -0.44, -0.08], lP: [0.8, 0.1, -0.6],
  rF: [-0.11, ANK + 0.24, 0.02], lF: [0.12, ANK + 0.13, -0.3], rK: [-0.1, 0.2, 1], lK: [0.1, 0, 1], rFy: -0.1, lFy: 0.1, flat: 0.1,
};
/** The scream: chest and throat ahead of him, the fists shut low behind his hips, the legs long. */
const SCREAM_D = {
  ...BREATH, bZ: 0.05, pitch: -0.14, spX: -0.24, hdX: -0.16, rH: [-0.25, -0.43, -0.2], lH: [0.25, -0.43, -0.2],
  rF: [-0.12, ANK + 0.13, -0.12], lF: [0.12, ANK + 0.12, -0.28],
};
/** It is let go: thrown open from the breastbone. */
const BURST = {
  ...SCREAM_D, bZ: 0.02, pitch: -0.2, spX: -0.26, hdX: -0.24, rH: [-0.43, -0.24, -0.1], rP: [-0.5, 0.2, -0.8], lH: [0.43, -0.24, -0.1], lP: [0.5, 0.2, -0.8],
  rF: [-0.16, ANK + 0.12, -0.02], lF: [0.17, ANK + 0.12, -0.2],
};
/** Back to his hover out of it. */
const letDown = [
  [0.45, { bZ: 0, pitch: -0.02, spX: -0.08, hdX: 0.06, rH: [-0.2, -0.42, 0.0], lH: [0.2, -0.42, 0.02], rF: [-0.11, ANK + 0.2, 0.06], lF: [0.12, ANK, -0.12] }],
  [1, HOME],
];
/** Out of the hover, or off his two feet, onto one knee: the right foot is on the street before him first, then the left goes back onto
 *  its toes, his weight comes down after. (Both at once, a man who stood there had but one of them to go with: the left went, the right
 *  stayed where it was, behind him, and he sank down on two folded shins.) */
const toKnee = [
  [0.035, { bY: -0.04, pitch: 0.04, hdX: 0.06, rF: [-0.12, ANK + 0.09, 0.08], lF: [0.12, ANK, 0.1], rH: [-0.17, -0.34, 0.12], lH: [0.17, -0.36, 0.1], flat: 0.8 }],
  [0.075, { ...KNEE, bY: -0.13, pitch: 0.09, spX: 0.02, hdX: 0.08, lF: [0.12, ANK, 0.1], lK: [0.12, -0.1, 1], rH: [-0.15, -0.36, 0.13], lH: [0.15, -0.39, 0.1] }],
  [0.115, { ...KNEE, bY: -0.26, pitch: 0.15, spX: 0.07, hdX: 0.1, lF: [0.14, ANK + 0.12, -0.2], rH: [-0.13, -0.38, 0.14], lH: [0.14, -0.42, 0.1] }],
  [0.15, { ...KNEE, bY: -0.38, pitch: 0.2, spX: 0.14, hdX: 0.15, rH: [-0.13, -0.38, 0.14], lH: [0.14, -0.42, 0.1] }],
  [0.185, { ...KNEE, bY: -0.47, pitch: 0.24, spX: 0.2, hdX: 0.2 }],
];

moves.smileDrops = {
  beats: {
    0: () => [
      ...toKnee,
      // the back of his hand to his lip; he looks at it, and up
      [0.22, { ...KNEE, pitch: 0.2, spX: 0.18, hdX: 0.36, rH: [0.02, -0.18, 0.28] }],
      [0.3, { ...KNEE, pitch: 0.2, spX: 0.2, hdX: 0.4, rH: [0.12, 0.05, 0.22], rP: [-0.5, -0.85, 0.05] }],
      [0.42, { ...KNEE, pitch: 0.19, spX: 0.17, hdX: 0.42, rH: [0.1, 0.03, 0.24], rP: [-0.5, -0.85, 0.05] }],
      [0.49, { ...KNEE, pitch: 0.18, spX: 0.18, hdX: 0.46, rH: [0.06, -0.12, 0.34], rP: [-0.55, -0.8, 0.0] }],
      [0.55, { ...KNEE, pitch: 0.18, spX: 0.17, hdX: 0.4, rH: [0.05, -0.12, 0.34], rP: [-0.55, -0.8, 0.0] }],
      [0.61, { ...KNEE, pitch: 0.08, spX: 0.02, hdX: -0.1, rH: [-0.04, -0.32, 0.26], rP: [-0.75, -0.6, -0.1] }],
      [0.7, BREATH],
      [0.79, SCREAM_D],
      [0.88, { ...SCREAM_D, bY: 0.01, pitch: -0.16, spX: -0.26 }],
      // drawn together once, and open
      [0.94, { ...BREATH, bY: -0.05, pitch: 0.04, spX: 0.06, hdX: 0.1, rH: [-0.08, -0.32, 0.2], lH: [0.08, -0.32, 0.2], rF: [-0.1, ANK + 0.34, 0.12], lF: [0.11, ANK + 0.16, -0.06] }],
      [1, { ...BURST, e: 'i' }],
      [1.3, BURST],
      [2, { ...BURST, pitch: -0.12, spX: -0.18, rH: [-0.36, -0.32, -0.06], lH: [0.36, -0.32, -0.06] }],
    ],
  },
  recovery: letDown,
};
moves.noOneWatching = {
  beats: {
    0: () => [
      ...toKnee,
      [0.24, { ...KNEE, pitch: 0.26, spX: 0.2, hdX: 0.26, rH: [0.02, -0.3, 0.27], lH: [0.12, -0.4, 0.16] }],
      [0.44, { ...KNEE, pitch: 0.24, spX: 0.17, hdX: 0.26, rH: [0.02, -0.31, 0.27], lH: [0.12, -0.41, 0.15] }],
      [0.6, { ...KNEE, pitch: 0.24, spX: 0.2, hdX: 0.2, rH: [0.02, -0.3, 0.27], lH: [0.12, -0.4, 0.16] }],
      [0.7, BREATH],
      [0.79, SCREAM_D],
      [0.88, { ...SCREAM_D, bY: 0.01, pitch: -0.16, spX: -0.26 }],
      [0.94, { ...BREATH, bY: -0.05, pitch: 0.04, spX: 0.06, hdX: 0.1, rH: [-0.08, -0.32, 0.2], lH: [0.08, -0.32, 0.2], rF: [-0.1, ANK + 0.34, 0.12], lF: [0.11, ANK + 0.16, -0.06] }],
      [1, { ...BURST, e: 'i' }],
      [1.3, BURST],
      [2, { ...BURST, pitch: -0.12, spX: -0.18, rH: [-0.36, -0.32, -0.06], lH: [0.36, -0.32, -0.06] }],
    ],
  },
  recovery: letDown,
};

for (const n of ['flyBy', 'flyBy2', 'flyBy3']) moves[n] = { recovery: (old, m, phase) => pullUp(secs(m, phase), HANG) };
// (he smiles through the first of his health with his arms folded, and does not take them down for this)
moves.stare = { recovery: (old, m, phase) => (phase === 1 ? [[0.45, { ...HANG, ...FOLDED_D }], [1, { ...HOME, ...FOLDED_D }]] : [[1, HOME]]) };
moves.throughTower = { recovery: (old, m, phase) => pullUp(secs(m, phase), HANG, 0.05) };

Object.assign(moves, lifts(HANG, HOME));
moves.meteor = dive(HOME, secs);

/** His two kicks: the knee comes up first and bends before him, up and to his front (body axes) from the gather to the way back. Keyed
 *  along the line of the leg it hung low, folded shut, and flipped 0.7 m over the top in the two frames before the contact.
 *  `side`: the knee to his chest, the heel already at the hero, then driven out. `round`: the thigh first, the shin outside it and
 *  round it. The sole is no floor's (`flat`): it lies across the shin. */
const UP = [-0.05, 0.6, 0.8];
const KICKS = {
  side: (u) => (u < 0.75 ? { rF: [0, 0.58, 0.3], rK: UP } : { rK: UP }),
  round: (u) => (u < 0.75 ? { rK: [-0.4, 0.7, 0.6] } : u < 0.999 ? { rF: [-0.44, 0.8, 0.16], rK: UP } : { rK: UP }),
};
const WHIP = { round: [0.92, { rF: [-0.36, 0.93, 0.66], rK: UP, e: 'l' }] }; // (round, not across)

/** A blow in the air, its legs hung from his hips: the keys have them over his root's floor, and he sinks 0.3 m into a blow, so his
 *  heels were at his seat. The foot that kicks is the blow's. (He gathers from the shoulders: a deep crouch with nothing under it
 *  only folds his knees.) */
function hung(old, b) {
  const kick = b.def.mo.fam === 'kick' ? ((b.def.part ?? 'footR').endsWith('L') ? 'lF' : 'rF') : null;
  const own = kick === 'rF' ? KICKS[b.def.mo.kind] : null, whip = own && WHIP[b.def.mo.kind], out = old.map(([u, p]) => {
    const o = { ...p }, y = Math.min(0, u < 0.999 ? Math.max(p.bY ?? 0, -0.24) : p.bY ?? 0);
    if (p.bY < y) o.bY = y;
    // (a fist drawn back to its own shoulder joint is nowhere: the arm folds shut there and comes out of it on the other side. To his
    // ribs, the elbow behind him, and forward again under the shoulder)
    if (u < 0.999 && !kick) {
      const h = p.rH, back = h?.[2] < 0.1;
      if (Array.isArray(h) && Math.hypot(h[0], h[1], h[2]) < 0.23) {
        o.rH = u > 0.8 ? [-0.07, -0.16, 0.17] : !back ? [0.02, -0.14, 0.2] : u < 0.5 ? [-0.12, -0.22, 0.08] : [-0.1, -0.18, -0.14];
        if (back) o.rP = u < 0.5 ? [-0.75, -0.2, -0.6] : [-0.6, -0.05, -0.8];
      }
    }
    for (const f of ['rF', 'lF']) if (f !== kick && Array.isArray(p[f]) && p[f].length === 3) o[f] = [p[f][0], p[f][1] + y, p[f][2]];
    if (!kick) o.flat = 0;
    // (the leg he does not kick with hangs until the other goes out, and is drawn up against it then)
    else if (u < 0.999) {
      const f = kick === 'rF' ? 'lF' : 'rF', k = u > 0.6 ? 0.45 : 0, [, h, z] = p[f].length === 2 ? [0, ANK, p[f][1]] : p[f]; // (two numbers: a foot on the floor)
      o[f] = [f === 'lF' ? 0.11 : -0.11, ANK - 0.02 + y + (h - ANK) * k, -0.16 + (z + 0.16) * k];
    }
    if (own) Object.assign(o, own(u), { flat: 0 });
    return [u, o];
  });
  if (whip) out.splice(out.findIndex(([u]) => u > whip[0]), 0, whip);
  return out;
}

/** Every beat: his flights and his eyes are their own; a fist or a foot that struck last of its move comes home at once. */
const each = (old, b, beats, phase) => {
  const own = passKeys(b) ?? glareKeys(b, beats, phase, FOLDED_D);
  if (own || !b.def.mo || b.def.clip || b.S > 0) return own;
  const last = b === beats[beats.length - 1], kick = b.def.mo.fam === 'kick';
  return brief(hung(old, b), b, kick ? 0.14 : last ? 0.09 : 0.07, last ? b.end - b.impact + 0.03 : 9);
};
const CLIPS_D = drawnClips({ HOME, HANG, FOLDED: FOLDED_D, KNEE });
/** Reaction clip `k` as it is drawn (`c`: the fight's, in keys): his own, or the same keys round the guard above. */
const clip = (k, c) => {
  const o = D.compileClip((CLIPS_D[k] ?? c.keys).map(([t, pose]) => ({ t, ...pose })), c.dur, { hold: !!c.hold });
  if (CLIP_PALMS[k]) o.palms = CLIP_PALMS[k]; // (when a hand of his is open in it)
  return o;
};
export const DRAWN = { ...D, set: () => D, each, moves, clip };
