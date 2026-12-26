import { TELL } from '../../../combat/rules.js';
import { DIM } from '../../player/heroDims.js';
import { add, sub } from './figure.js';
import { HANDS } from './hands.js';
import {
  ANK, chin, chest, hips, mixed, toward, long, unit, SET, DRIVE, STEP, LUNGE, WIDE, WAIT, GUARDS_D, mark, pose, between, stretch, elbowed, legged,
  shouldered, legR, legL, signed, homeward, PAUSE, blow, clamp, LINE, THRU,
} from './drawnFrame.js';

// TIAN LEI'S BLOWS AS HE IS DRAWN (drawnFrame.js says how a key is written).
//
//   punches       were thrown off two bent legs with the hips behind the feet, the arm shot out in two frames and drooped. Hips up
//                 and over the front foot, the rear heel turning with them, hips before chest before fist; the arm opens over all the
//                 frames there are, lands long and stays on its line a moment before it goes home. Form 1 throws them from the jaw,
//                 2 and 3 from the hip, the other hand open and low
//   kicks         came up as a folded leg with the foot over the knee, and he fell over behind it: the knee comes up at the hero,
//                 the shin goes last, is folded again and set down, and he stands on the other leg
//   palms         are the open hand, bent back at the wrist (hands.js)

/** Home from a blow, by form: his weight coming back, the hands to where they wait (the next blow, or his own stand, goes on from it). */
const HOMES = [{ yaw: -0.4, hip: -0.05, bY: -0.11, bZ: -0.01, ...SET }, { yaw: -0.3, hip: -0.05, bY: -0.09, bZ: 0, spX: 0.01, ...SET }, { yaw: -0.2, hip: -0.03, bY: -0.07, bZ: 0, spX: -0.02, pitch: 0.01, ...SET }];
export const home = (c, o = {}) => ({ ...HOMES[c.i], ...c.w.r, ...c.w.lead, ...o });

// ---------------------------------------------------------------- the punches
/** Where a fist goes from, by form: beside the jaw, or the hip. */
const FROM_L = [{ L: chin(0.12, -0.07, 0.3), Lp: [0.5, -1, -0.15], hl: HANDS.fist }, { L: chest(0.21, 0.02, 0.21), Lp: [0.6, -0.8, -0.6], hl: HANDS.fist }, { L: chest(0.23, -0.1, 0.14), Lp: [0.6, -0.5, -1], hl: HANDS.cup }];
const FROM_R = [{ R: chin(-0.12, -0.05, 0.19), Rp: [-0.6, -1, -0.4], hr: HANDS.fist }, { R: chest(-0.26, -0.1, 0.02), Rp: [-0.5, -0.3, -1], hr: HANDS.cup }, { R: chest(-0.27, -0.13, 0.03), Rp: [-0.5, -0.3, -1], hr: HANDS.cup }];

export const PUNCH = {
  jab(c) {
    const W = long(mark(c, 'hand', 1)), A = FROM_L[c.i];
    const hit = stretch({ yaw: -0.6, hip: -0.14, spY: -0.32, spX: 0.05, pitch: 0.06, bY: -0.12, ...STEP }, 1, W, 158);
    return blow(c, {
      coil: { yaw: -0.42, hip: -0.03, spY: 0.02, bY: -0.12, bZ: -0.05, ...c.w.r, ...A, ...SET },
      via: { L: toward(A.L, W, 0.5), Lp: [0.35, -1, -0.1], hl: HANDS.fist, ...c.w.r },
      hit: { ...hit, L: W, Lp: [0.25, -1, -0.1], hl: HANDS.flat, ...c.w.r },
      after: { L: long(W, 0.012), bZ: hit.bZ + 0.015 },
      home: home(c),
    });
  },
  /** Straight out of his guard: nothing to read but the shoulder, no step. */
  snapJab(c) {
    const W = long(mark(c, 'hand', 1), 0.02), G = GUARDS_D[c.i];
    const hit = stretch({ yaw: -0.62, hip: -0.12, spY: -0.34, spX: 0.05, pitch: 0.05, bY: G.bY - 0.01, ...STEP, lF: [0.18, 0.34], rF: [-0.18, -0.3] }, 1, W, 158, -0.1, 0.42);
    return blow(c, {
      coil: { yaw: -0.4, hip: -0.05, spY: 0.05, bY: G.bY - 0.03, bZ: -0.03, ...c.w.r, ...FROM_L[c.i], ...SET },
      via: { L: toward(FROM_L[c.i].L, W, 0.52), Lp: [0.35, -1, -0.1], hl: HANDS.fist, ...c.w.r },
      hit: { ...hit, L: W, Lp: [0.25, -1, -0.1], hl: HANDS.flat, ...c.w.r },
      back: 0.24, home: home(c),
    });
  },
  cross(c, { big: wind = false } = {}) {
    const W = long(mark(c, 'hand', -1)), black = c.tell === TELL.BLACK, A = FROM_R[c.i];
    const hit = stretch({ yaw: 0.36, hip: 0.18, spY: 0.34, spX: 0.05, pitch: 0.08, bY: black ? -0.18 : -0.13, ...(black ? LUNGE : DRIVE) }, -1, W, 158);
    if (black) (hit.lF = [0.2, Math.min(0.56, hit.bZ + 0.4)]), (hit.rF = [-0.25, hit.bZ - 0.5]); // (the front foot no further out than its knee can be over it)
    // (the charged one: the fist drawn back behind his ear, the other hand aiming it, his weight on the rear leg)
    const wound = { yaw: -0.8, hip: -0.14, spY: -0.2, bX: -0.09, bY: -0.17, bZ: -0.12, pitch: 0.02, R: chest(-0.35, 0.25, 0.05), Rp: [-0.6, -0.15, -1], hr: HANDS.fist, L: chin(0.03, -0.1, 0.5), Lp: [0.4, -1, 0], hl: HANDS.palm, lF: [0.2, 0.36], rF: [-0.22, -0.34], lFy: 0.1, rFy: -1.0 };
    const big = c.held || black || wind, from = big ? wound : A;
    return blow(c, {
      held: c.held || black ? wound : null,
      swing: { R: chest(-0.42, 0.06, 0.1), Rp: [-1, -0.4, 0] }, // (round his shoulder to his ear, not through it)
      coil: big ? { ...wound, yaw: -0.98, spY: -0.26, bX: -0.12, bZ: -0.18, bY: -0.25, spX: 0.09, R: chest(-0.37, 0.22, 0.0) } : { yaw: -0.52, hip: -0.1, spY: -0.1, bY: -0.13, bZ: -0.05, ...A, ...c.w.lead, ...SET },
      via: { R: big ? (f) => add(f.onChest(-0.27, 0.12, 0.2), [0, 0, 0]) : toward(from.R, W, 0.5), Rp: [-0.5, -1, -0.3], hr: HANDS.fist, ...c.w.l },
      hit: { ...hit, R: W, Rp: [-0.25, -1, -0.1], hr: HANDS.flat, ...c.w.l },
      after: { R: long(W, 0.012), bZ: hit.bZ + 0.015 },
      home: home(c, { yaw: -0.18, hip: 0.02, spY: 0.02 }),
    });
  },
  hook(c) {
    // (it goes across: where the fight has it as it lands and a moment on)
    const X = mark(c, 'hand', -1), Y = mark(c, 'hand', -1, THRU), W = long(X, 0.02);
    // (out of a vanish, or first of all, he comes on with it: lower, so the foot behind still reaches the floor; one that lands high he
    //  throws standing taller. `bX`: the contact carries him off to that side for it as it is)
    const tall = clamp(X[1] - 1.24, 0, 0.2) * 0.8, near = c.T.came > -9 || c.start, hit = stretch({ yaw: 0.62, hip: 0.24, spY: 0.34, roll: -0.05, spX: 0.05, pitch: 0.05, bX: 0, bY: tall - (near ? 0.17 : 0.1), ...DRIVE, ...(near ? { rF: [-0.18, -0.24] } : {}), rFy: 0.1 }, -1, W, 114, -0.2, 0.16);
    return blow(c, {
      coil: { yaw: -0.66, hip: -0.12, spY: -0.16, bY: tall * 0.6 - 0.14, bZ: -0.05, roll: 0.05, R: chest(-0.33, 0.2, 0.13), Rp: [-1, -0.75, -0.5], hr: HANDS.fist, ...c.w.lead, ...SET }, // (the fist at his jaw's height over a dropped elbow, which comes up as he swings)
      kh: 0.66, kc: 0.4,
      via: { R: chest(-0.34, 0.17, 0.24), Rp: [-1, -0.05, -0.1], hr: HANDS.turned, ...c.w.l },
      hit: { ...hit, R: W, Rp: [-0.85, 0.2, 0.6], hr: HANDS.turned, ...c.w.l },
      on: { R: long(Y, 0.01), yaw: hit.yaw + 0.04 }, after: { R: [Y[0] + 0.02, Y[1], Y[2]], yaw: hit.yaw + 0.08 },
      home: home(c, { yaw: 0.05, hip: 0.05 }),
    });
  },
  /** The lead hand's hook (the model has a clip of its own for it: this lies under its ends). */
  leadHook(c) {
    const X = mark(c, 'hand', 1);
    const hit = stretch({ yaw: -0.8, hip: -0.22, spY: -0.3, roll: 0.05, spX: 0.05, pitch: 0.05, bX: 0, bY: -0.1, ...STEP, lFy: -0.5 }, 1, X, 104);
    return blow(c, {
      coil: { yaw: -0.05, hip: 0.06, spY: 0.1, bY: -0.14, bZ: -0.03, L: chest(0.33, 0.2, 0.14), Lp: [1, -0.75, -0.4], hl: HANDS.fist, ...c.w.r, ...SET },
      via: { L: chest(0.31, 0.17, 0.28), Lp: [1, -0.05, 0.0], hl: HANDS.turned, ...c.w.r },
      hit: { ...hit, L: X, Lp: [0.85, 0.2, 0.6], hl: HANDS.turned, ...c.w.r },
      home: home(c),
    });
  },
  uppercut(c) {
    const X = mark(c, 'hand', -1);
    const hit = stretch({ yaw: 0.4, hip: 0.18, spY: 0.22, roll: -0.04, spX: -0.08, pitch: -0.06, bX: -0.06, bY: -0.01, ...DRIVE, lF: [0.18, 0.32], rF: [-0.16, -0.2] }, -1, X, 108);
    const low = { yaw: -0.56, hip: -0.12, spY: -0.14, roll: 0.1, pitch: 0.14, spX: 0.16, bY: -0.3, bZ: -0.02, R: hips(-0.28, 0.12, 0.08), Rp: [-0.7, -0.2, -1], hr: HANDS.cup, L: chin(0.09, -0.06, 0.38), Lp: [1, -0.9, 0.3], hl: c.i ? HANDS.palm : HANDS.fist, ...WIDE };
    return blow(c, {
      held: c.held ? low : null,
      coil: c.held ? { ...low, yaw: -0.66, bY: -0.33, R: hips(-0.29, 0.09, 0.02) } : low,
      kh: 0.6, kc: 0.4,
      via: { R: hips(-0.14, 0.3, 0.36), Rp: [-0.6, -1, -0.3], hr: HANDS.up, L: chin(0.1, -0.05, 0.26), Lp: [0.4, -1, 0], hl: HANDS.fist },
      hit: { ...hit, R: X, Rp: [-0.3, -1, 0.35], hr: HANDS.up, ...c.w.l, look: [0, 1.5, 1.7] },
      after: { R: [X[0] + 0.01, X[1] + 0.03, X[2] - 0.02], bY: 0.0 },
      home: home(c, { yaw: -0.1 }),
    });
  },
  backfist(c) {
    const X = mark(c, 'hand', -1), W = long(X, 0.01);
    const hit = stretch({ yaw: -0.04, hip: -0.02, spY: 0.06, spX: 0.04, pitch: 0.05, bY: -0.13, ...STEP }, -1, W, 150);
    const low = { L: chest(0.2, -0.16, 0.16), Lp: [0.6, -0.6, -0.8], hl: HANDS.fist };
    return blow(c, {
      // (folded across him, the elbow at the hero, the back of the fist by the other cheek)
      coil: { yaw: 0.36, hip: 0.08, spY: 0.26, bY: -0.13, bZ: -0.03, R: chin(0.14, -0.07, 0.2), Rp: [-0.5, 0, 1], hr: HANDS.back, L: chest(0.16, -0.02, 0.2), Lp: [0.6, -1, -0.2], hl: HANDS.fist, ...SET },
      kh: 0.7, kc: 0.5,
      via: { R: chin(0.08, -0.09, 0.37), Rp: [-0.9, -0.1, 0.7], hr: HANDS.back, L: chest(0.18, -0.08, 0.2), Lp: [0.5, -1, -0.4], hl: HANDS.fist },
      hit: { ...hit, R: W, Rp: [-0.9, -0.5, 0.1], hr: HANDS.back, ...low },
      after: { R: [W[0] - 0.14, W[1], W[2] - 0.02], yaw: hit.yaw - 0.14, spY: -0.02 },
      home: home(c, { yaw: -0.46 }),
    });
  },
  palm(c, { load = HANDS.load, stay = LINE, back: away = 0.28 } = {}) {
    // (after the burst the fight's own arm is still coming in as it lands)
    const at = mark(c, 'hand', -1), X = c.b4?.def.mo?.fam === 'burst' ? [at[0] - 0.03, at[1] - 0.03, at[2] - 0.03] : at, red = c.tell === TELL.RED, G = heel(X);
    // (out of a kick both feet are still under him: he gathers over them without sitting down between his knees)
    const offKick = /^(round|knee|front|side)$/.test(c.b4?.def.mo?.kind);
    const hit = stretch({ yaw: 0.36, hip: 0.18, spY: 0.34, spX: 0.08, pitch: 0.1, bY: X[1] > 1.12 ? -0.16 : -0.22, ...LUNGE }, -1, G, 160);
    const back = { yaw: -0.62, hip: -0.12, spY: -0.18, bY: red ? -0.27 : offKick ? -0.1 : -0.2, bZ: -0.1, pitch: offKick ? 0.12 : 0.06, R: chest(-0.29, -0.09, 0.01), Rp: [-0.5, -0.2, -1], hr: load, L: chin(0.05, -0.14, 0.49), Lp: [0.45, -1, -0.05], hl: HANDS.palm, ...(red ? WIDE : SET), rFy: -0.9 };
    return blow(c, {
      held: c.held ? back : null,
      coil: c.held ? { ...back, yaw: -0.74, bZ: -0.14, bY: back.bY - 0.03, R: chest(-0.3, -0.11, -0.04) } : back,
      kh: 0.62, kc: 0.42,
      via: { R: toward(chest(-0.26, -0.1, 0.1), G, 0.35), Rp: [-0.6, -0.8, -0.6], hr: HANDS.load, L: chest(0.2, -0.05, 0.24), Lp: [0.6, -0.8, -0.5], hl: HANDS.fist },
      hit: { ...hit, R: G, Rp: [-0.5, -1, -0.1], hr: HANDS.palm, ...HIP_L },
      after: { R: long(G, 0.012), bZ: hit.bZ + 0.015, hr: HANDS.palm }, stay, back: away,
      home: home(c, { yaw: -0.1, bY: -0.16, bZ: 0.03, lF: [0.19, 0.4], rF: [-0.2, -0.3] }),
    });
  },
  double(c, { load = HANDS.load, stay = LINE, back = 0.28 } = {}) {
    // (two open hands side by side want fourteen centimetres)
    const r = heel(mark(c, 'hand', -1)), l = heel(mark(c, 'hand', 1)), m = (r[0] + l[0]) / 2, G = [Math.min(r[0], m - 0.07), r[1], r[2]], H = [Math.max(l[0], m + 0.07), l[1], l[2]];
    const hit = stretch({ yaw: 0, spX: 0.1, pitch: 0.12, bY: -0.24, ...LUNGE }, -1, G, 154);
    return blow(c, {
      coil: { yaw: -0.12, bY: -0.25, bZ: -0.08, pitch: 0.02, spX: -0.02, R: chest(-0.27, -0.09, 0.05), Rp: [-0.5, -0.2, -1], hr: load, L: chest(0.27, -0.09, 0.05), Lp: [0.5, -0.2, -1], hl: load, ...WIDE },
      via: { R: toward(chest(-0.24, -0.05, 0.14), G, 0.45), Rp: [-0.7, -0.8, -0.4], hr: HANDS.load, L: toward(chest(0.24, -0.05, 0.14), H, 0.45), Lp: [0.7, -0.8, -0.4], hl: HANDS.load },
      hit: { ...hit, R: G, Rp: [-0.6, -1, -0.1], hr: HANDS.palm, L: H, Lp: [0.6, -1, -0.1], hl: HANDS.palm },
      after: { R: long(G, 0.012), L: long(H, 0.012), bZ: hit.bZ + 0.015 }, stay, back,
      home: home(c, { yaw: -0.2, bY: -0.16, bZ: 0.04, lF: [0.19, 0.4], rF: [-0.2, -0.3] }),
    });
  },
  /** Both fists down; `down`: on into the floor. */
  hammer(c, { down = false } = {}) {
    const r = mark(c, 'hand', -1), l = mark(c, 'hand', 1), G = [Math.min(r[0], l[0] - 0.15), r[1], r[2]], H = [Math.max(l[0], G[0] + 0.15), l[1], l[2]];
    // (high over him with the arms all but long, never behind his head)
    const up = { bY: -0.03, bZ: down ? -0.02 : 0.02, pitch: down ? 0.2 : 0, spX: down ? 0.1 : -0.1, ...OVERHEAD(0.73, 0.06), ...SET, rFy: -0.45 };
    const hit = { bY: -0.4, bZ: -0.04, pitch: 0.34, hipX: 0.12, spX: 0.4, R: G, Rp: [-1, -0.3, 0], hr: HANDS.down, L: H, Lp: [1, -0.3, 0], hl: HANDS.down, look: [0, 1.0, 1.7], lF: [0.26, 0.22], rF: [-0.26, -0.16], lFy: 0.4, rFy: -0.6 };
    const floor = { ...hit, bY: -0.45, bZ: -0.1, pitch: 0.5, hipX: 0.2, spX: 0.54, R: [G[0], 0.15, 0.5], L: [H[0], 0.15, 0.5] };
    return blow(c, {
      held: c.held ? up : null,
      coil: c.held ? { ...up, spX: down ? 0.0 : -0.16, bY: -0.05, ...OVERHEAD(0.72, 0.0) } : up,
      kh: 0.42, kc: 0.62,
      via: { R: chest(-0.09, 0.46, 0.4), Rp: [-1, -0.2, 0.2], hr: HANDS.fist, L: chest(0.09, 0.46, 0.4), Lp: [1, -0.2, 0.2], hl: HANDS.fist },
      hit: down ? floor : hit, after: down ? { bY: -0.47, spX: 0.57 } : { bY: -0.41 }, stay: down ? 0.16 : 0.1, back: down ? 0.5 : 0.34,
      home: home(c, { bY: -0.24, pitch: 0.16, spX: 0.14, lF: [0.24, 0.22], rF: [-0.24, -0.2] }),
    });
  },
};
/** Both fists side by side over his head: `y` up and `z` ahead of his chest's middle. */
export const OVERHEAD = (y, z) => ({ R: chest(-0.08, y, z), Rp: [-1, 0.1, 0.25], hr: HANDS.fist, L: chest(0.08, y, z), Lp: [1, 0.1, 0.25], hl: HANDS.fist });
/** Where the arm's end goes for a palm bent back at the wrist to stand where a fist had its middle: half the way each. */
export const heel = (X) => [X[0], X[1] - 0.045, X[2] + 0.04];
/** The hand a palm leaves behind: a fist, back at the hip. */
export const HIP_L = { L: chest(0.23, -0.24, 0.0), Lp: [0.5, -0.1, -1], hl: HANDS.cup };

// ---------------------------------------------------------------- the elbow, the shoulder, his aura
export const BODY = {
  /** The rear elbow driven in point first, the forearm across before him, the other fist pulled back to the hip. */
  elbow(c) {
    const E = mark(c, 'elbow', -1);
    const hit = elbowed({ yaw: 0.92, hip: 0.18, spY: 0.12, bY: -0.2, pitch: 0.1, spX: 0.06, ...LUNGE, rFy: -0.1 }, -1, E);
    const fold = (f) => add(E, unit([0.8, -0.1, -0.55]), DIM.foreArm);
    return blow(c, {
      coil: { yaw: -0.62, hip: -0.12, spY: -0.1, bY: -0.2, bZ: -0.07, pitch: 0.06, R: chin(-0.14, -0.1, 0.18), Rp: [-0.9, -0.4, -0.7], hr: HANDS.fist, L: chin(0.05, -0.12, 0.46), Lp: [0.4, -1, 0], hl: HANDS.palm, ...SET, rFy: -0.8 },
      kh: 0.66, kc: 0.5,
      via: { R: chest(-0.12, 0.2, 0.3), Rp: [-0.9, 0.05, 0.5], hr: HANDS.fist, L: chest(0.2, -0.04, 0.26), Lp: [0.6, -0.8, -0.5], hl: HANDS.fist },
      hit: { ...hit, R: fold, Rp: (f) => sub(E, mixed(f.shoulder(-1), fold(f), 0.5)), hr: HANDS.flat, L: mark(c, 'hand', 1), Lp: [0.8, -1, -0.2], hl: HANDS.fist },
      after: { bZ: hit.bZ + 0.02 },
      home: home(c, { yaw: 0.2, hip: 0.06, bY: -0.16, bZ: 0.02 }),
    });
  },
  /** Side-on behind the lead shoulder, both arms folded in, the rear leg driving: he leans into the hero with his whole side. */
  shoulder(c) {
    const S = mark(c, 'shoulder', 1);
    const arms = { L: hips(-0.1, 0.1, 0.23), Lp: [0.6, -0.8, 0.3], hl: HANDS.fist, R: mark(c, 'hand', -1), Rp: [-0.5, -1, 0], hr: HANDS.fist };
    const hit = shouldered({ yaw: -1.2, hip: -0.16, spY: -0.12, roll: -0.24, spZ: -0.1, bY: -0.24, pitch: 0.1, spX: 0.1, ...arms, ...LUNGE, lFy: -0.15, rFy: -1.1 }, 1, S);
    return blow(c, {
      coil: { yaw: -0.8, hip: -0.1, bY: -0.24, bZ: -0.1, pitch: 0.12, spX: 0.12, roll: 0.04, ...arms, R: chest(0.05, 0.12, 0.24), L: chest(0.02, -0.1, 0.28), ...SET, rFy: -1.0 },
      kh: 0.7, kc: 0.6, via: arms, hit, after: { bZ: hit.bZ + 0.02, roll: -0.28 },
      home: home(c, { yaw: -0.5, bY: -0.2, bZ: 0.0 }),
    });
  },
  /** His aura thrown out: one deep sink with everything drawn in, then the arms open and the chest with them. */
  burst(c) {
    const r = mark(c, 'hand', -1), l = mark(c, 'hand', 1);
    const feet = { lF: [0.32, 0.02], rF: [-0.32, -0.02], lFy: 0.4, rFy: -0.4 };
    const sunk = { bY: -0.36, pitch: 0.2, spX: 0.24, R: chest(-0.09, -0.1, 0.27), Rp: [-1, -0.7, 0], hr: HANDS.fist, L: chest(0.1, -0.02, 0.29), Lp: [1, -0.7, 0], hl: HANDS.fist, look: [0, 0.9, 1.7], ...feet };
    const open = { bY: -0.08, pitch: -0.08, spX: -0.16, R: r, Rp: [-0.7, -1, -0.2], hr: HANDS.wide, L: l, Lp: [0.7, -1, -0.2], hl: HANDS.wide, look: [0, 1.6, 1.7], ...feet };
    return blow(c, {
      held: c.held ? { ...sunk, bY: -0.28 } : null, coil: { ...sunk, bY: -0.4 }, kh: 0.55, kc: 0.6,
      via: { R: chest(-0.3, 0.02, 0.3), Rp: [-1, -0.6, 0], hr: HANDS.wide, L: chest(0.3, 0.04, 0.3), Lp: [1, -0.6, 0], hl: HANDS.wide },
      hit: open, after: { bY: -0.05, spX: -0.2 }, stay: 0.14, back: 0.42,
      home: home(c, { yaw: -0.1, bY: -0.12, lF: [0.26, 0.14], rF: [-0.26, -0.12] }),
    });
  },
};

// ---------------------------------------------------------------- the kicks
/** His arms while he stands on one leg, by form: the guard; or wide and low. */
const BALANCE = [
  { R: chin(-0.14, -0.12, 0.24), Rp: [-0.5, -1, -0.1], hr: HANDS.fist, L: chin(0.12, -0.06, 0.28), Lp: [0.5, -1, 0], hl: HANDS.fist },
  { R: chest(-0.3, -0.1, 0.18), Rp: [-0.8, -0.8, -0.4], hr: HANDS.loose, L: chest(0.24, 0.06, 0.34), Lp: [0.6, -1, -0.1], hl: HANDS.palm },
  { R: chest(-0.34, -0.2, 0.1), Rp: [-0.8, -0.5, -0.8], hr: HANDS.easy, L: chest(0.32, -0.12, 0.22), Lp: [0.8, -0.6, -0.6], hl: HANDS.easy },
];

/**
 * A kick's keys, off the left leg: both feet on the floor until the one he stands on is where it belongs (a string's kick), the knee
 * drawn up (`up`; a blue one is held there), the shin gone last (`via`), the leg out through the contact, folded again, set down.
 * `there`: when it is out (s): a leg that comes round meets what stands nearer before the blow's own moment.
 */
function kicked(c, { set = {}, up, tight = {}, via, whip = null, half = 0.5, hit, there = 0, out = {}, fold, down, kh = 0.7, kc = 0.5 }) {
  const T = c.T, keys = c.sign ? signed(T) : [], U = pose(up), H = pose(hit);
  {
    // (from the last blow: that foot down, this one under him, then the knee; out of a vanish he stands on both at once)
    const there = c.sign ? T.at(0.5) : T.came, came = there > -9, free = came ? there + 0.11 : c.start ? T.start + 0.02 : Math.max(T.start, T.prev + 0.2);
    const lift = Math.min(T.go - 0.12, Math.max(came ? free : free + 0.15, c.held ? T.held - 0.12 : T.go - 0.19));
    const under = { ...U, ...between({ ...home(c), pitch: 0.04 }, U, 0.45, 0.4), ...c.bal, bY: -0.12, Ra: undefined, Rk: undefined, rF: [-0.18, -0.2], rFy: -0.5, rK: undefined, ...set };
    if (came) keys.push([there + 0.05, { ...under, bY: -0.16 }]);
    if (lift > free - 0.02) keys.push([lift, under]);
    const at = c.held ? Math.max(T.held, lift + 0.14) : Math.max(T.cock, lift + 0.1);
    if (T.go - at > 0.05) keys.push([at, { ...pose(up), e: 'o' }]);
  }
  keys.push([T.go, pose({ ...up, ...tight })], [T.go * (1 - half), { ...between(U, H, kh, kc), ...via }]);
  if (whip) keys.push([(T.go * (1 - half) + there) / 2, { ...between(U, H, 0.9, 0.8), ...whip }]);
  keys.push([there, { ...H, e: 'l' }]);
  const on = pose({ ...hit, ...out });
  if (there) keys.push([0, on]);
  if (T.gone > 0) keys.push([Math.max(0.035, T.gone - 0.012), { ...on, e: 'o' }]);
  else {
    // (home first if there is the time, else the leg folded on the way into what comes next: that one sets off sooner, it was back under
    // him in two frames)
    const last = Math.min(0.38, T.due - PAUSE), home = last > 0.2, mid = home ? Math.min(0.21, last * 0.62) : T.due * 0.62;
    keys.push([Math.min(LINE, mid * (home ? 0.6 : 0.3)), { ...on, e: 'o' }]);
    if (fold && mid > 0.09) keys.push([mid, pose({ ...hit, ...fold })]);
    if (down && last > 0.17) keys.push(...homeward(c, last, down));
  }
  for (const [, k] of keys) for (const n of Object.keys(k)) if (k[n] === undefined) delete k[n];
  // (he comes in with it, a skip: the foot he stands on is carried along, and is under him again as the kick lands)
  // (and his body rides ahead of its keys on the way in: back over that foot, or the leg meets the hero half folded)
  if (c.b.def.dash || (T.came > -9 && !c.b.def.flit)) for (const [t, k] of keys) if (t > T.go * 0.8 && t < LINE + 0.01) k.bZ = (k.bZ ?? 0) - 0.045;
  const D = c.b.def.dash ?? (c.b.def.flit && { from: 0.4, to: 1 }), a = D && T.at(D.from), z = D && Math.min(T.at(D.to), -0.055);
  if (D) {
    for (const [t, k] of keys) if (t > a + 0.04 && t < z && k.lF) (k.La = [k.lF[0], ANK + 0.24 * Math.sin((Math.PI * (t - a)) / (z - a)), k.lF[1]]), (k.Lk ??= [Math.sin(k.lFy ?? 0.1), 0, Math.cos(k.lFy ?? 0.1)]), delete k.lF;
  }
  return keys.map(([t, k]) => [t, k.rF || k.Ra ? (k.rK || k.Rk ? k : pose(k)) : k]);
}

export const KICK = {
  round(c) {
    const there = c.T.go * 0.26, Y = mark(c, 'ankle', -1), X = add(Y, [-0.2, -0.01, 0.01]); // (round to the mark on a long leg)
    const hit = legged({ yaw: 1.05, hip: 0.2, roll: -0.3, hipZ: -0.28, spZ: 0.2, spY: -0.2, pitch: 0, bX: 0.03, bY: 0.0, lF: [0.1, 0], lFy: 1.35, Lk: [0.8, 0, 0.6] }, -1, Y, 160);
    const arms = { R: chin(-0.24, -0.18, 0.18), Rp: [-0.8, -0.9, -0.3], hr: HANDS.fist, L: chin(0.13, -0.05, 0.26), Lp: [0.6, -1, 0], hl: c.i ? HANDS.palm : HANDS.fist };
    return kicked(c, {
      up: { yaw: 0.6, hip: 0.12, roll: -0.16, hipZ: -0.2, spZ: 0.08, spY: -0.16, bX: 0.03, bY: -0.03, bZ: 0.0, lF: [0.1, 0], lFy: 0.85, Lk: [0.6, 0, 0.8], ...arms, ...legR([-0.5, 0.1, 1], [-0.55, -0.7, -0.75]) },
      tight: { yaw: 0.68, ...legR([-0.45, 0.14, 1], [-0.6, -0.55, -0.85]) },
      half: 0.36, there,
      via: { ...legR([-0.24, 0.18, 1], [-1, -0.05, -0.3]), lF: [0.1, 0], lFy: 1.15, R: chin(-0.32, -0.28, 0.06), Rp: [-0.8, -0.8, -0.5], hr: HANDS.fist, L: chin(0.12, -0.04, 0.24), Lp: [0.6, -1, 0], hl: HANDS.fist },
      // (the shin comes round from his side, all but straight before it is in front of him: never a folded leg into a near man)
      whip: { ...legR([-0.2, 0.17, 1], [-0.66, 0.02, 0.75]), lF: [0.1, 0], lFy: 1.25 },
      // (the knee still ahead of the shin that comes round behind it, as in the keys on either side: turned over to his right it stood wrong way
      // about on a leg that is all but straight, and shook there)
      hit: { ...hit, Ra: X, Rk: [0.5, 0.75, 0.2], R: chin(-0.32, -0.38, -0.1), Rp: [-0.7, -0.6, -0.8], hr: HANDS.fist, L: chin(0.12, -0.03, 0.23), Lp: [0.6, -1, 0], hl: HANDS.fist },
      out: { yaw: 1.08, Ra: Y },
      // (the arm he threw back comes round his side, not through him)
      fold: { ...legR([-0.1, 0.1, 1], [-0.9, -0.5, -0.5]), yaw: 0.85, bY: -0.04, R: chin(-0.4, -0.3, 0.2), Rp: [-1, -0.5, 0.2] },
      down: c.n?.def.sweep ? null : home(c, { yaw: 0.1, bY: -0.12, rF: [-0.17, -0.12], lF: [0.15, 0.08], rFy: -0.3, lFy: 0.5 }),
    });
  },
  front(c) {
    const X = mark(c, 'ankle', -1);
    const up = { yaw: 0.1, hip: 0.08, bY: -0.04, bZ: 0.0, pitch: -0.04, spX: 0.04, bX: 0.02, lF: [0.12, 0.02], lFy: 0.6, ...c.bal };
    return kicked(c, {
      up: { ...up, ...legR([-0.05, 0.12, 1], [0, -1, -0.12]) },
      tight: { bZ: -0.03, ...legR([-0.05, 0.2, 1], [0, -1, -0.16]) },
      half: 0.45, kh: 0.6,
      via: { ...legR([-0.05, 0.16, 1], [0, -0.62, 0.8]), lF: [0.12, 0.02], lFy: 0.7, ...c.bal },
      hit: { ...legged({ ...up, yaw: 0.3, hip: 0.2, pitch: -0.2, spX: 0.12, bY: -0.02, lFy: 0.75 }, -1, X, 160), Ra: X, Rk: [-0.05, 1, 0.3], ...c.bal },
      fold: { ...legR([-0.05, 0.08, 1], [0, -0.9, 0.25]), pitch: -0.08 },
      down: home(c, { yaw: 0.1, bY: -0.12, bZ: 0.08, rF: [-0.16, 0.24], lF: [0.17, -0.12], rFy: -0.1, lFy: 0.6 }),
    });
  },
  side(c) {
    const X = mark(c, 'ankle', -1);
    const up = { yaw: 0.95, hip: 0.2, roll: -0.12, hipZ: -0.14, spZ: 0.08, spY: -0.2, bX: 0.02, bY: -0.05, lF: [0.1, -0.02], lFy: 1.3, Lk: [0.8, 0, 0.6] };
    const arms = { R: chin(-0.12, -0.2, 0.24), Rp: [-0.5, -1, 0.2], hr: HANDS.fist, L: chin(0.16, -0.08, 0.18), Lp: [0.8, -0.8, 0], hl: HANDS.fist };
    return kicked(c, {
      up: { ...up, ...arms, ...legR([0.25, 0.2, 1], [-0.3, -0.8, -0.7]) },
      tight: legR([0.28, 0.28, 1], [-0.3, -0.75, -0.75]),
      half: 0.45, kh: 0.6,
      via: { ...legR([0.05, 0.12, 1], [-0.1, -0.6, 0.35]), lF: [0.1, -0.02], lFy: 1.4, ...arms },
      hit: { ...legged({ ...up, yaw: 1.3, hip: 0.24, roll: -0.4, hipZ: -0.32, spZ: 0.3, bY: -0.02, lFy: 1.6 }, -1, X, 162), Ra: X, Rk: [-0.3, 0.8, 0.2], R: chin(-0.14, -0.32, 0.28), Rp: [-0.3, -1, 0.5], hr: HANDS.fist, L: chin(0.18, -0.07, 0.15), Lp: [0.8, -0.8, -0.1], hl: HANDS.fist },
      fold: { ...legR([0.05, 0.08, 1], [-0.2, -0.85, -0.1]), yaw: 1.1 },
      down: home(c, { yaw: 0.2, bY: -0.12, bZ: 0.06, rF: [-0.16, 0.2], lF: [0.17, -0.14], rFy: -0.1, lFy: 0.6 }),
    });
  },
  axe(c) {
    if (c.b.def.leap) return KICK.falling(c);
    // (off the foot that is in front already: he goes up over it, not back from it)
    // (and the heel comes down a long step ahead of that foot, as far as a straight leg swings: it was drawn in under him on its way down,
    // folded to 90 degrees, and stood on the floor before it was near anybody)
    const T = c.T, z = c.sign || c.start ? 0.04 : LEAD[c.b4?.def.mo?.kind] ?? 0.26, M = mark(c, 'ankle', -1), X = [M[0], M[1], clamp(z + 0.52, M[2], M[2] + 0.3)], down = axeDown(c, X, z);
    const tall = { yaw: -0.05, hip: 0.1, bX: 0.03, bY: 0.0, bZ: z - 0.03, pitch: -0.04, spX: -0.08, hipX: -0.06, lF: [0.13, z], lFy: 0.55, Lk: [0.4, 0, 0.9], ...AXE_ARMS };
    const rise = { ...tall, yaw: 0.14, bY: -0.05, Ra: [-0.5, 0.66, z + 0.38], Rk: [-0.8, 0.2, 1] };
    const top = { ...tall, Ra: [-0.1, 1.5, z + 0.54], Rk: [-0.35, 0.2, 1] }, keys = [];
    if (c.sign) keys.push(...signed(T), [T.at(0.5) + 0.05, pose(rise)]);
    else {
      // (the leg swung up long, out at the side and over: a crescent)
      const free = c.start ? T.start + 0.04 : Math.max(T.start, T.prev + 0.12), at = Math.max(T.held, free + 0.3), lift = Math.max(free, at - 0.26);
      keys.push([lift, pose({ ...tall, bY: -0.1, bZ: z - 0.1, yaw: 0.1, rF: [-0.2, z - 0.5], rFy: -0.3 })], [at - 0.1, pose(rise)], [at, { ...pose(top), e: 'o' }]);
    }
    keys.push([T.go, pose({ ...top, bY: 0.02, spX: -0.12, Ra: [-0.1, 1.53, z + 0.5] })]);
    const fall = (k, y, far) => ({ ...pose(top), ...between(pose(top), pose(down), k, k), Ra: [-0.1, y, z + far], Rk: [-0.2, 0.4, 1], lF: [0.13, z], ...AXE_ARMS });
    keys.push([T.go * 0.45, fall(0.4, 1.02, 0.78)], [T.go * 0.2, fall(0.75, 0.56, 0.78)]);
    return keys.concat(axeEnd(c, down));
  },
  /** … out of a leap: he crouches, springs, draws both legs up under him, throws the one up at the top and comes down behind its heel. */
  falling(c) {
    const X = mark(c, 'ankle', -1), T = c.T, L = c.b.def.leap, off = T.at(L.from), t = (k) => off * (1 - k); // (k: of his flight)
    const air = { yaw: 0, bX: 0.02, bY: -0.02, flat: 0.2, ...AXE_ARMS }, down = axeDown(c, X, -0.16);
    const top = { ...air, yaw: -0.05, hip: 0.1, pitch: -0.04, spX: -0.1, hipX: -0.06, Ra: [-0.1, 1.46, 0.6], Rk: [-0.3, 0.2, 1], ...legL([0.16, -0.75, 0.75], [0.02, -0.5, -0.9]) };
    return [
      [Math.max(T.start + 0.1, off - 0.16), pose({ yaw: -0.2, bY: -0.27, bZ: 0.02, pitch: 0.24, spX: 0.16, R: hips(-0.3, 0.05, -0.12), Rp: [-0.6, 0, -1], hr: HANDS.loose, L: hips(0.3, 0.05, -0.1), Lp: [0.6, 0, -1], hl: HANDS.loose, ...WIDE })],
      [off - 0.015, pose({ yaw: -0.12, bY: -0.33, bZ: 0.05, pitch: 0.3, spX: 0.16, R: hips(-0.3, 0.08, -0.2), Rp: [-0.6, 0.2, -1], hr: HANDS.loose, L: hips(0.3, 0.08, -0.18), Lp: [0.6, 0.2, -1], hl: HANDS.loose, ...WIDE, rFy: -0.45 })],
      // (off the floor long: his toes the last of him)
      [off + 0.075, pose({ yaw: -0.05, bY: -0.01, pitch: 0.04, spX: -0.04, R: chest(-0.2, 0.36, 0.28), Rp: [-1, -0.4, 0], hr: HANDS.loose, L: chest(0.2, 0.38, 0.3), Lp: [1, -0.4, 0], hl: HANDS.loose, Ra: [-0.14, 0.02, -0.12], Rk: [-0.1, 0, 1], La: [0.14, 0.02, 0.02], Lk: [0.1, 0, 1], flat: 0.1 })],
      [t(0.3), pose({ ...air, pitch: 0.1, spX: 0.16, ...legR([-0.15, 0.25, 1], [0, -1, -0.35]), ...legL([0.2, 0.05, 1], [0, -1, -0.45]) })],
      [t(0.58), { ...pose(top), e: 'o' }],
      [Math.min(-0.2, t(0.76)), pose({ ...top, bY: 0.01, spX: -0.1, Ra: [-0.1, 1.5, 0.55] })],
      [-0.075, { ...pose(top), ...between(pose(top), pose(down), 0.5, 0.5), Ra: [-0.1, 0.86, 0.84], Rk: [-0.2, 0.4, 1], La: [0.16, 0.14, -0.2], Lk: [0.4, 0, 1], ...AXE_ARMS }],
      ...axeEnd(c, { ...down, bY: -0.25 }, 0.12, 0.4),
    ];
  },
  knee(c) {
    // (his hips stay behind it: the thigh comes up level with the shin hanging from it, and what he has hold of comes down on to it)
    const X = mark(c, 'ankle', -1), G = [X[0], X[1] + 0.02, X[2] + 0.04];
    const reach = { R: [-0.08, 1.44, 0.46], Rp: [-0.6, -0.9, 0.1], hr: HANDS.grab, L: [0.08, 1.45, 0.48], Lp: [0.6, -0.9, 0.1], hl: HANDS.grab };
    return blow(c, {
      coil: { yaw: -0.2, bY: -0.13, bZ: 0.0, pitch: 0.08, spX: 0.06, ...reach, ...STEP, lF: [0.15, 0.2], rF: [-0.17, -0.36] },
      half: 0.5, kh: 0.6, kc: 0.4,
      via: { R: [-0.1, 1.28, 0.45], Rp: [-0.8, -0.8, -0.2], hr: HANDS.grab, L: [0.1, 1.29, 0.46], Lp: [0.8, -0.8, -0.2], hl: HANDS.grab, Ra: [-0.14, 0.34, -0.06], Rk: [0, 0.3, 1], lF: [0.14, 0.1] },
      hit: { yaw: 0.16, hip: 0.14, bX: 0.02, bY: -0.035, bZ: 0.05, pitch: -0.1, hipX: -0.1, spX: 0.24, R: [-0.16, 1.02, 0.44], Rp: [-0.9, -0.5, -0.7], hr: HANDS.grab, L: [0.15, 1.04, 0.45], Lp: [0.9, -0.5, -0.7], hl: HANDS.grab, Ra: G, Rk: [0, 0.9, 1], lF: [0.13, 0.06], lFy: 0.35 },
      after: { bY: -0.025, bZ: 0.07 }, back: 0.26,
      home: home(c, { yaw: 0, bZ: 0.02, rF: [-0.17, -0.2], lF: [0.17, 0.16] }),
    });
  },
  /** Off the floor from both feet, the knees up under him, the right heel driven out along his hips; down on that foot, his knees
   *  taking it. (`up`: how high he is drawn, twin.js: the fight has him back on the floor in a tenth of a second; no higher before the
   *  blow than in it, or his foot goes over the hero's head.) */
  flying(c) {
    const X = mark(c, 'ankle', -1), T = c.T, K = c.b.def.lift, off = T.at(K[0][0]), H = K[2][1];
    const arms = { R: chin(-0.12, -0.28, 0.42), Rp: [-0.7, -0.8, -0.2], hr: HANDS.fist, L: chin(0.2, -0.1, 0.18), Lp: [0.8, -0.8, 0], hl: HANDS.fist };
    const hit = legged({ yaw: 1.0, hip: 0.22, roll: -0.3, hipZ: -0.2, spZ: 0.22, spY: -0.16, bX: 0.0, bY: -0.05, flat: 0.1, ...arms, ...legL([0.45, 0.05, 0.8], [-0.4, -0.75, -0.7]) }, -1, X, 160);
    const low = { yaw: -0.1, bY: -0.28, bZ: 0.04, pitch: 0.26, spX: 0.16, R: hips(-0.3, 0.06, -0.14), Rp: [-0.6, 0, -1], hr: HANDS.fist, L: hips(0.28, 0.1, -0.06), Lp: [0.6, 0, -1], hl: HANDS.fist, ...SET, up: 0 };
    const dip = Math.max(T.start + 0.09, off - 0.1);
    // (his arms swing down past his hips and back: straight there, folded, the elbow went over in one frame)
    const swing = c.start && dip - T.start > 0.12 ? [[(T.start + dip) / 2, pose({ ...between(GUARDS_D[c.i], pose(low), 0.5, 0.5), ...SET, R: chest(-0.33, -0.27, 0.2), Rp: [-0.6, -0.4, -0.8], hr: HANDS.fist, L: chest(0.32, -0.25, 0.26), Lp: [0.6, -0.4, -0.8], hl: HANDS.fist })]] : [];
    return [
      ...swing,
      [dip, pose(low)],
      [off - 0.005, pose({ ...low, bY: -0.3, bZ: 0.08, rFy: -0.35 })],
      [off + 0.05, pose({ yaw: 0.15, bY: -0.02, bZ: -0.04, pitch: 0.12, ...arms, L: chest(0.2, 0.2, 0.32), Ra: [-0.12, 0.3, -0.02], Rk: [-0.1, 0.3, 1], La: [0.16, 0.05, -0.2], Lk: [0.1, 0, 1], flat: 0.1, up: H * 0.3 })],
      [Math.min(-0.11, (off + 0.05) * 0.62), pose({ ...between(low, hit, 0.6, 0.55), bY: -0.04, bZ: -0.34, ...arms, ...legR([0.1, 0.25, 1], [-0.25, -0.8, -0.6]), ...legL([0.35, 0.1, 0.9], [-0.2, -0.85, -0.6]), flat: 0.1, up: H * 0.55 })],
      // (the leg is out while his hips are still behind, and he flies in after it: it is a straight leg that meets the hero. No
      //  further behind than this: half a metre back, he slowed down in the air and then shot forward)
      [-0.062, { ...pose({ ...hit, bZ: hit.bZ - 0.3, Ra: [X[0], X[1] + 0.05, X[2] - 0.3], Rk: [-0.3, 0.8, 0.3], up: H * 0.72 }), e: 'l' }],
      [0, { ...pose({ ...hit, Ra: X, Rk: [-0.3, 0.8, 0.3], up: H }), e: 'l' }],
      [LINE, { ...pose({ ...hit, Ra: [X[0], X[1] - 0.02, X[2]], Rk: [-0.3, 0.8, 0.3], up: H * 0.86 }), e: 'o' }],
      // (the leg folded under him to land on, the other after it)
      [0.18, pose({ yaw: 0.6, hip: 0.1, bY: -0.08, pitch: 0.06, ...arms, Ra: [-0.07, 0.16, 0.44], Rk: [-0.1, 0.2, 1], La: [0.16, 0.24, -0.14], Lk: [0.3, 0, 1], up: H * 0.42 })],
      [0.25, pose({ yaw: 0.4, bY: -0.16, bZ: 0.08, pitch: 0.16, spX: 0.1, ...arms, rF: [-0.1, 0.42], rFy: 0.1, La: [0.17, 0.14, -0.2], Lk: [0.3, 0, 1], up: 0 })],
      [0.34, pose({ yaw: 0.2, bY: -0.31, bZ: 0.13, pitch: 0.24, spX: 0.16, ...arms, rF: [-0.1, 0.42], rFy: 0.1, lF: [0.17, -0.2], lFy: 0.7, up: 0 })],
      ...homeward(c, 0.56, home(c, { yaw: -0.1, bY: -0.14, rF: [-0.16, 0.24], lF: [0.17, -0.2], rFy: 0, lFy: 0.6, up: 0 })),
    ];
  },
  /** Down on the right leg folded under him, the trunk over it and that hand to the floor; the other leg long and low, once round. */
  sweep(c) {
    const X = mark(c, 'ankle', 1), T = c.T, foot = [-0.04, ANK, -0.05], full = Math.PI * 2;
    const low = { bX: 0.03, bY: -0.46, bZ: 0.0, pitch: 0.42, spX: 0.4, roll: 0.12, hdX: -0.5, flat: 0.9 };
    const arms = { R: chest(-0.26, -0.28, 0.3), Rp: [-0.9, 0.1, -0.5], hr: HANDS.press, L: chest(0.38, 0.05, 0.18), Lp: [1, -0.4, -0.2], hl: HANDS.fist };
    const end = [0.24, 0.2], to = (a, b, k) => a + (b - a) * k;
    // (`in_`: how far that leg is drawn in to where it stands afterwards, 0..1)
    const round = (a, o = {}, in_ = 0) => {
      const x = to(X[0], end[0], in_) - foot[0], z = to(X[2], end[1], in_) - foot[2], s = Math.sin(a), k = Math.cos(a);
      return pose({ ...low, yaw: 0.2 + a, ...arms, rF: [foot[0], foot[2]], rFy: -0.3 + a, La: [foot[0] + x * k + z * s, to(X[1], ANK, in_), foot[2] + z * k - x * s], Lk: [Math.sin(a + 0.9), 0.9, Math.cos(a + 0.9)], lFy: to(0.6, 0.3, in_) + a, ...o });
    };
    const over = Math.min(0.44, Math.max(0.3, T.due - 0.07)), n = Math.ceil(over * 40);
    // (a key every fortieth of a second: between four of them his foot cut the corners, near him and far, fast and slow by turns)
    const goes = Array.from({ length: n - 1 }, (_, i) => {
      const u = (i + 1) / n, in_ = Math.max(0, (u - 0.5) / 0.5);
      return [over * u, round(full * (1 - (1 - u) ** 1.45), { bY: -0.46 + 0.13 * u ** 2.4 }, in_ * in_ * (3 - 2 * in_))];
    });
    return [
      // (out of the kick before: that foot down first, and he drops round on to it, as fast as a man falls and no faster)
      [T.at(0.28), pose({ yaw: 0.42, hip: 0.05, bX: 0.02, bY: -0.1, pitch: 0.1, spX: 0.14, R: chest(-0.3, -0.12, 0.2), Rp: [-0.9, -0.3, -0.6], hr: HANDS.easy, L: chest(0.3, -0.04, 0.22), Lp: [0.9, -0.5, -0.4], hl: HANDS.fist, rF: [-0.08, -0.03], rFy: -0.2, lF: [0.13, -0.08], lFy: 0.9 })],
      [T.go, pose({ ...low, bY: -0.27, yaw: -0.08, pitch: 0.28, spX: 0.3, ...arms, rF: [-0.06, -0.04], rFy: -0.45, La: [0.22, 0.14, 0.12], Lk: [0.5, 0.5, 1], lFy: 0.4 })],
      [T.go * 0.5, pose({ ...low, bY: -0.39, yaw: 0.02, pitch: 0.36, spX: 0.36, ...arms, rF: [-0.05, -0.05], rFy: -0.38, La: [0.6, 0.13, 0.27], Lk: [0.6, 0.8, 1], lFy: 0.5 })],
      [0, { ...round(0), e: 'l' }],
      ...goes,
      [over - 0.002, round(full, { bY: -0.33, pitch: 0.24, spX: 0.24, L: chest(0.36, 0.04, 0.2), hdX: undefined, La: undefined, Lk: undefined, lF: end, lFy: 0.3 + full, rF: [-0.2, -0.12], rFy: -0.6 + full })],
      [over, { ...round(0, { bY: -0.33, pitch: 0.24, spX: 0.24, L: chest(0.36, 0.04, 0.2), hdX: undefined, La: undefined, Lk: undefined, lF: end, lFy: 0.3, rF: [-0.2, -0.12], rFy: -0.6 }), e: 'h' }],
    ].map(([t, k]) => { for (const n of Object.keys(k)) if (k[n] === undefined) delete k[n]; return [t, pose(k)]; });
  },
};
const AXE_ARMS = { R: chin(-0.3, -0.16, 0.2), Rp: [-0.8, -0.8, -0.2], hr: HANDS.loose, L: chin(0.32, -0.12, 0.24), Lp: [0.8, -0.8, -0.2], hl: HANDS.loose };
/** Where the lead foot stands after a blow (z). */
const LEAD = { jab: 0.42, cross: 0.34, hook: 0.34, uppercut: 0.32, backfist: 0.4, palm: 0.5, double: 0.5, elbow: 0.5, shoulder: 0.5, hammer: 0.22, round: 0.06, knee: 0.1, front: 0.02, side: 0.02, sweep: 0.2 };
/** The heel down before him, his weight coming after it on to that leg; the other foot at `z`. */
const axeDown = (c, X, z) => ({ yaw: 0.05, bX: 0.0, bY: -0.17, bZ: clamp((z + X[2]) / 2 + 0.02, 0.16, 0.4), pitch: 0.2, spX: 0.16, lF: [0.14, z], lFy: 0.6, Ra: [X[0], ANK + 0.02, X[2]], Rk: [-0.1, 0.2, 1], ...c.bal });
const axeEnd = (c, down, stay = LINE, back = 0.34) => {
  const t = Math.min(back, c.T.due - PAUSE), keys = [[0, { ...pose(down), e: 'l' }], [Math.min(stay, c.T.due - 0.06), { ...pose({ ...down, bY: down.bY - 0.04, bZ: down.bZ + 0.02, pitch: down.pitch + 0.04 }), e: 'o' }]];
  // (his weight back off it, then that foot goes back to where it lives)
  if (t > stay + 0.08) keys.push(...homeward(c, t, home(c, { yaw: 0.1, bY: -0.13, bZ: down.bZ - 0.14, rF: [-0.13, down.Ra[2] - 0.04], lF: down.lF, rFy: -0.05, lFy: 0.6 })));
  return keys;
};
export const balance = (i) => BALANCE[clamp(i, 0, 2)];
