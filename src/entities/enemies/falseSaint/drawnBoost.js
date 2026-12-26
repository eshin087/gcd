import { handAt, handOn, part, between, behind, elbowOut, unit, add, clamp, ANK } from './drawnPose.js';

// ANSELM'S BOOSTERS, DRAWN (`?anatomy=poses`; ADR-boss-anatomy): the drawn twins of moves/boost.js. A jet pushes him where it sits: the
// elbow's throws the shoulder and the hips after the fist, the back's carries him by the shoulder blades with the legs behind, the
// calf's drives the shin up. What the old keys did not have: he gathers before he goes, his legs do one thing each while he is off
// the floor (one drawn up, one long), they open to land, and he comes down on a leg that gives.
//
// Model metres. While his root is off the floor the feet are where the keys have them, measured from the root.

/** @param G the drawn guard  @param T what drawnMelee.js throws a blow with */
export function boostKeys(G, T) {
  const { W, GUARD, PALM, hitOf, keyAt, coilR, hitR, drive, S, LUNGE } = T;
  const mix = (a, b, k) => part(a, b, 'R', { hips: k, chest: k, hand: k, off: k });

  // ---------------------------------------------------------------- the deep planted stop
  /** Out of a dash: the front sole flat, its knee over it, the rear leg long behind him, the chest down over that knee, the left hand
   *  by the shin, the other arm low behind. (The old one had his hips at his knees' height and the rear leg flat on the floor.) */
  const stop = (k = 1) => W({
    bZ: 0.03, bY: -0.3 - 0.05 * k, pitch: 0.36 + 0.1 * k, spX: 0.1 + 0.06 * k, yaw: -0.3, hip: -0.14, spY: -0.1,
    lF: [0.2, 0.5], lFy: 0.12, lK: [0.3, 0.6, 0.75], rF: [-0.27, -0.71], rFy: -0.7, rK: [-0.4, -0.1, 0.9], flat: 0.9,
    lH: [0.05, -0.48, 0.22], lP: [0.8, -0.1, -0.5], rHc: [-0.2, -0.32, -0.22], rPc: [-0.6, 0.1, -0.8],
  });
  const STOP = stop(1);
  /** … and up out of it off the front leg. */
  const up = W({ bZ: 0.05, bY: -0.17, pitch: 0.14, yaw: -0.26, hip: -0.06, spY: -0.04, rH: [0.02, -0.26, 0.2], lH: [-0.02, -0.2, 0.32], rF: [-0.27, -0.34], rFy: -0.5, lF: [0.2, 0.32], lFy: 0.15 });
  // (not before the follow-through is over, 0.24 s after a blow, or the two would meet in a frame)
  const braked = () => [[0.36, { ...STOP, e: 'o' }], [0.6, stop(0.75)], [0.82, up], [1, GUARD]];

  // ---------------------------------------------------------------- the booster punch
  const coilV = (k) => coilR(1, { bX: -0.05, bZ: -0.1 - 0.05 * k, bY: -0.21 - 0.04 * k, pitch: 0.09, yaw: -0.62 - 0.08 * k, hip: -0.18, spY: -0.22 - 0.06 * k, rHc: [-0.06, -0.14, -0.06 - 0.05 * k], rPc: [-0.4, 0.15, -0.9], atL: [0.02, 1.22, 0.56], rF: [-0.31, -0.36], lF: [0.24, 0.28] });
  /** The same hung in the air: the front knee drawn up under him, the other leg trailing. */
  const coilA = (k) => coilR(1, { bX: -0.02, bZ: -0.04, bY: -0.03 - 0.03 * k, pitch: 0.14 + 0.06 * k, yaw: -0.6 - 0.08 * k, hip: -0.16, spY: -0.22 - 0.06 * k, rHc: [-0.06, -0.14, -0.06 - 0.05 * k], rPc: [-0.4, 0.15, -0.9], atL: [0.02, 1.36, 0.54], rF: [-0.15, 0.13, -0.34 - 0.06 * k], rFy: -0.2, rK: [-0.2, -0.3, 1], lF: [0.13, 0.34, 0.14 + 0.03 * k], lFy: 0.05, lK: [0.15, 0.3, 1], flat: 0.2 });
  const votive = (old, b, beats) => {
    const D = b.def, go = D.dash.from, cock = D.cock, air = !!D.lift, H = hitOf(old), next = beats[b.index + 1]?.def?.part === 'elbowR';
    const coil = air ? coilA : coilV, c0 = coil(0), c = coil(1), low = air ? 0.15 / 1.62 : 0;
    let h = hitR(add(handAt(H, 'R'), [-0.02, 0, -0.05]), { ...LUNGE, bY: -0.32, pitch: 0.2, yaw: 0.3, hip: 0.24, spY: 0.2, hand: 'fist', long: 0.545, r: [-0.2, -0.78], l: [0.12, 0.42] });
    if (air) h = { ...h, lF: [h.lF[0], ANK - low, h.lF[2] - 0.02], rF: [h.rF[0], ANK + 0.06, h.rF[2] - 0.02], flat: 0.4 };
    // on the jet: carried by the fist's shoulder, the front knee up to land on, the other leg left behind
    const fly = { ...part(c, h, 'R', { hips: 0.5, chest: 0.35, hand: 0.15, off: 0.4 }), bY: -0.19, pitch: 0.42, lF: [0.14, ANK + 0.13, 0.24], lK: [0.15, 0.3, 1], rF: [-0.2, ANK + 0.09, -0.58], rK: [-0.15, -0.3, 0.9], flat: 0.35 };
    const at = (x) => go + (1 - go) * x, o = { ...h, bY: h.bY - 0.01, bZ: h.bZ + 0.03, pitch: 0.23, rH: add(h.rH, [0, -0.01, -0.01]), lF: [h.lF[0], ANK, h.lF[2]], rF: [h.rF[0], ANK, h.rF[2]] };
    const in0 = b.hit === 0 ? [[cock * 0.3, { ...mix(GUARD, c0, 0.45), gather: true }]] : [];
    return [...in0, [cock * 0.72, c0], [cock, mix(c0, c, 0.7)], [go, c], [at(0.24), part(c, fly, 'R', { hips: 0.42, chest: 0.4, hand: 0.4, off: 0.42 })], [at(0.52), fly], [at(0.78), part(fly, h, 'R', { hips: 0.66, chest: 0.72, hand: 0.84, off: 0.66 })], [1, { ...h, e: 'l' }], [1.45, { ...o, e: 'o' }], [2, next ? mix(o, elCoil(0), 0.4) : mix(o, STOP, 0.45)]];
  };

  // ---------------------------------------------------------------- the pistons (Rosary)
  /** One arm, out and back: his hips saw with it, the other hand stays out before him and gives as the blow goes. */
  const piston = (old, b) => {
    const at = add(handAt(hitOf(old), 'R'), [-0.02, 0, 0.01]), low = at[1] < 1 ? 1 : 0, first = b.hit === 0, F = { rF: [-0.25, -0.34], lF: [0.2, 0.28], rFy: -0.5, lFy: 0.15 };
    const c = W({ bX: -0.03, bZ: -0.05, bY: -0.15, pitch: 0.06, yaw: -0.42, hip: -0.12, spY: -0.18, rHc: [-0.02, -0.18, 0.05], rPc: [-0.35, -0.3, -0.9], atL: [0.05, 1.22, 0.46], lP: [0.5, -0.86, 0], ...F });
    const h = { ...hitR(at, { bY: -0.17 - 0.02 * low, pitch: 0.1 + 0.15 * low, yaw: 0.06, hip: 0.16, spY: 0.14, long: 0.53, lHc: [0.02, -0.12, 0.14], lPc: [0.45, -0.6, -0.65] }), ...F, rFy: -0.2 };
    const b1 = part(h, c, 'R', { hips: 0.3, chest: 0.3, hand: 0.35, off: 0.3 }), b2 = part(h, c, 'R', { hips: 0.55, chest: 0.5, hand: 0.6, off: 0.55 });
    return [...(first ? [[0.28, { ...mix(GUARD, c, 0.55), gather: true }]] : []), [0.52, c], ...drive(c, h, 'R', 0.52, { hips: 0.9, chest: [0.06, 0.9], hand: [0.12, 0.98], at: [0.3, 0.6, 0.84] }), [1, { ...h, e: 'l' }], [1.34, { ...h, bZ: h.bZ + 0.01, e: 'o' }], [1.7, b1], [2, { ...b2, settle: true }]];
  };
  const last = (old, b) => {
    const h = hitR(add(handAt(hitOf(old), 'R'), [-0.02, 0, 0.02]), { ...LUNGE, bY: -0.27, r: [-0.22, -0.56], l: [0.12, 0.36] });
    const c = coilR(1, { bY: -0.24, bZ: -0.13, yaw: -0.72, spY: -0.3 }), c0 = coilR(0.5, { bY: -0.2 }), o = { ...h, bZ: h.bZ + 0.04, pitch: 0.18 };
    return [[0.3, c0], [0.64, c], ...drive(c, h, 'R', 0.64), [1, { ...h, e: 'l' }], [1.4, { ...o, e: 'o' }], [2, { ...h, rH: h.rH.map((x) => x * 0.92), settle: true }]];
  };

  // ---------------------------------------------------------------- the jet-spun back elbow
  /** Wound to his left with the forearm across him, the elbow at the hero; the left foot steps across before the other one (`f`): what he
   *  turns on. */
  const elCoil = (k, f = k) => W({ bX: 0.03 - 0.09 * k, bZ: -0.03, bY: -0.15 - 0.05 * k, pitch: 0.07, yaw: 0.34 - 0.14 * k, hip: 0.18 - 0.13 * k, spY: 0.2 + 0.22 * k, rHc: [0.2, -0.04, 0.2], rPc: [-0.8, 0.1, 0.55], lHc: [0.02, -0.16, 0.22], lPc: [0.5, -0.8, -0.2], rF: [-0.26, -0.18], rFy: 0.1 - 0.3 * k, lF: [0.22 - 0.4 * f, 0.24 - 0.04 * f], lFy: 0.45 - 0.5 * f });
  const spun = (old, b) => {
    const D = b.def, cock = D.cock, c = elCoil(1), first = b.hit === 0, H = hitOf(old);
    // the elbow comes round behind him, the head over that shoulder already; his back is on the hero as it lands, on the right foot, which
    // has come round behind the other one
    let h = W({ bX: -0.16, bZ: 0.04, bY: -0.17, pitch: -0.05, spX: -0.06, yaw: -2.62, hip: -0.24, spY: -0.44, rF: [0, -0.03], rFy: -3.1, lF: [-0.2, 0.26], lFy: -2.4, hdY: -1.15, hdX: 0.1, atL: handAt(H, 'L'), lP: [0.75, -0.6, 0.1] });
    h = handOn(elbowOut(h, 'R', [-0.62, 0.12, -0.77], [0.02, 0.1, 1]), 'fist');
    // (each knee over its foot, whichever way the hips are by then)
    const knees = (q) => { const k = (y, s) => { const a = clamp(y - q.yaw, q.hip - 0.75, q.hip + 0.75) + s * 0.06; return [Math.sin(a), 0, Math.cos(a)]; }; return { ...q, rK: k(q.rFy, -1), lK: k(q.lFy, 1) }; };
    const L = (q, x) => { const w = S((x - 0.2) / 0.6), a = Math.PI * (1.12 - 0.62 * w), r = 0.3 - 0.05 * w; return knees({ ...q, hdY: -1, lF: h.lF, lFy: -0.05 - 2.35 * x, rF: [h.lF[0] + Math.sin(a) * r, ANK, h.lF[2] + Math.cos(a) * r], rFy: Math.min(-0.2, q.yaw + q.hip + 0.1) }); };
    const turn = (x) => L(part(c, h, 'R', { hips: S(x / 0.92), chest: S((x - 0.08) / 0.92), hand: S((x - 0.3) / 0.7), off: S((x - 0.1) / 0.9) }), x);
    // … and on round, on that foot, the left one all the way about it (drawnFeet.js `_whirl`) to stand under the kick
    const on = (q) => knees({ ...q, rF: h.rF, rFy: q.yaw + q.hip - 0.2 });
    const o = on(W({ lHc: [0.02, -0.12, 0.28], lPc: [0.55, -0.8, -0.1], bX: -0.04, bZ: 0.02, bY: -0.17, pitch: 0.05, yaw: -4.1, hip: -0.1, spY: -0.04, rHc: [-0.02, -0.14, 0.16], rPc: [-0.5, -0.6, -0.6], lF: [-0.1, -0.2], lFy: -3.9, hdY: -1.1 }));
    const g = { ...GUARD, rF: h.rF, rFy: -0.4, lF: [0.17, ANK, 0.14], lFy: 0.25 }, E = { ...g, yaw: GUARD.yaw - Math.PI * 2, rFy: g.rFy - Math.PI * 2, lFy: g.lFy - Math.PI * 2 };
    const at = (x) => cock * 0.88 + (1 - cock * 0.88) * x;
    return [...(first ? [[cock * 0.4, { ...mix(GUARD, elCoil(0), 0.6), gather: true }]] : []), [cock * 0.62, elCoil(0.6, 1)], [cock * 0.88, c], ...[0.2, 0.4, 0.6, 0.8].map((x) => [at(x), turn(x)]), [1, { ...h, e: 'l' }], [1.3, on({ ...h, yaw: -2.8 })], [1.64, o], [2, E], [2.001, { ...g, e: 'h' }]];
  };

  // ---------------------------------------------------------------- the rising kick
  /** How high he is drawn through the kick that ends its move (`up`, m; twin.js): thrown up from `off` to the blow, over it for a moment,
   *  and down by his own weight (s after the blow). The fight has him back on the floor two frames after it, the leg still up. */
  const FLY = { off: 0.64, over: 0.06, down: 0.27 };
  const flown = (keys, b) => {
    const [, [, H], [, top]] = b.def.lift, u = (s) => 1 + s / b.F;
    const up = (x) => {
      const s = (x - 1) * b.F, r = clamp((x - FLY.off) / (1 - FLY.off), 0, 1), d = clamp((s - FLY.over) / (FLY.down - FLY.over), 0, 1);
      return x <= 1 ? H * r * (2 - r) : s < FLY.over ? H + ((top - H) * s) / FLY.over : top * (1 - d * d);
    };
    return [...keys, [FLY.off, {}], [u(FLY.over), {}], [u(0.225), {}]].map(([x, k]) => [x, { ...k, up: up(x) }]);
  };
  const kick = (old, b, beats) => {
    // (after the spun elbow he has to have come round first: 0.24 s after its blow, 0.09 s of them gone before this one starts)
    const H = hitOf(old), cock = b.def.cock, stays = !!beats[b.index + 1], round = beats[b.index - 1]?.def?.part === 'elbowR' ? 0.17 / b.W : 0, A = { rP: [-0.8, -0.3, -0.5], lP: [0.7, -0.6, -0.4] };
    const c0 = W({ ...A, bX: 0.05, bZ: 0.0, bY: -0.2, pitch: 0.16, yaw: -0.2, hip: -0.08, spY: 0.06, rH: [-0.04, -0.26, 0.16], lH: [0.02, -0.16, 0.3], rF: round ? [0, -0.03] : [-0.24, -0.26], rFy: -0.4, lF: round ? [0.17, 0.14] : [0.16, 0.12], lFy: 0.25 });
    const c = W({ ...A, bX: 0.09, bZ: 0.03, bY: -0.27, pitch: 0.24, yaw: -0.24, hip: -0.14, spY: 0.16, rH: [0.02, -0.2, 0.28], lH: [0.08, -0.36, -0.06], rF: round ? [-0.1, ANK + 0.12, -0.24] : [-0.2, ANK + 0.05, -0.36], rFy: -0.3, rK: [-0.15, 0, 1], lF: round ? [0.17, 0.12] : [0.15, 0.1], lFy: 0.35, flat: round ? 0.4 : 0.8 });
    // up: the knee first, the heel after it, the other leg pushing until it has left the floor and then hanging long
    const k1 = W({ ...A, bX: 0.07, bZ: 0.05, bY: -0.09, pitch: 0.06, yaw: -0.1, hip: 0.02, spY: 0.02, rH: [-0.06, -0.3, 0.12], lH: [0.02, -0.2, 0.24], rF: [-0.12, 0.27, 0.24], rK: [-0.05, 0.3, 0.95], rFy: 0, lF: [0.13, ANK, 0.02], lFy: 0.3, lK: [0.2, 0, 1], flat: 0.5 });
    const k2 = W({ ...A, bX: 0.04, bZ: 0.05, bY: 0, pitch: -0.12, yaw: 0, hip: 0.12, hipX: -0.1, spY: -0.06, rH: [-0.14, -0.38, -0.02], lH: [-0.02, -0.08, 0.32], rF: [-0.1, 0.8, 0.7], rK: [0, 0.97, 0.2], rFy: 0, lF: [0.12, 0.02, -0.12], lFy: 0.2, lK: [0.1, 0, 1], flat: 0.1 });
    const h = W({ ...A, bX: 0.02, bZ: 0.02, bY: 0.02, pitch: -0.32, yaw: 0.06, hip: 0.18, hipX: -0.24, spX: 0.1, spY: -0.14, rH: [-0.18, -0.4, -0.12], lH: [0.02, 0.02, 0.36], rF: H.rF, rK: [0, 0.8, -0.6], rFy: 0, lF: [0.12, 0.03, -0.2], lFy: 0.15, lK: [0.1, 0, 1], flat: 0.05 });
    const o = { ...h, bZ: 0.04, rF: add(H.rF, [0.02, 0.03, -0.03]) };
    // folded before he comes down: the knee, then the shin
    const f = W({ ...A, bX: 0.03, bZ: 0.0, bY: -0.03, pitch: 0.02, yaw: -0.1, hip: 0.04, spY: -0.04, rH: [-0.1, -0.3, 0.12], lH: [0.02, -0.08, 0.32], rF: [-0.13, 0.84, 0.56], rK: [0, 0.95, 0.3], rFy: -0.1, lF: [0.13, 0.05, -0.1], lFy: 0.15, lK: [0.12, 0.05, 1], flat: 0.15 });
    // down on the left leg, long as it meets the floor, which gives; the other one folded beside it
    const dn = W({ ...A, bX: 0.03, bZ: 0.0, bY: -0.05, pitch: 0.1, spX: 0.02, yaw: -0.18, hip: -0.02, spY: 0, rH: [-0.02, -0.24, 0.22], lH: [0.01, -0.12, 0.32], rF: [-0.18, 0.34, 0.08], rK: [-0.15, 0.3, 0.95], rFy: -0.32, lF: [0.17, ANK, 0.12], lFy: 0.22, lK: [0.25, 0.1, 1], flat: 0.55 });
    const give = W({ ...A, bX: 0.05, bZ: 0.03, bY: -0.18, pitch: 0.18, spX: 0.05, yaw: -0.2, hip: -0.04, spY: 0, rH: [0.0, -0.3, 0.2], lH: [0.02, -0.18, 0.32], rF: [-0.22, 0.12, -0.22], rFy: -0.4, rK: [-0.3, 0, 1], lF: [0.17, 0.16], lFy: 0.25, lK: [0.35, 0.2, 0.9] });
    const at = (x) => cock + (1 - cock) * x;
    const keys = [[Math.max(cock * 0.5, round), { ...c0, gather: !stays && !round }], [cock * 0.94, c], [at(0.34), k1], [at(0.7), k2], [1, { ...h, e: 'l' }], [1.34, { ...o, e: 'o' }], [1.72, f]];
    return stays ? [...keys, [2, mix(f, coilA(0), 0.35)]] : flown([...keys, [1 + FLY.down / b.F, dn], [1 + (FLY.down + 0.09) / b.F, { ...give, e: 'o' }]], b);
  };
  /** … and home from there: up off that leg, the right one steps back under him. */
  const landed = () => [[0.74, W({ bZ: 0.02, bY: -0.16, pitch: 0.12, yaw: -0.26, hip: -0.06, rH: [0.04, -0.18, 0.26], lH: [-0.01, -0.1, 0.34], rF: [-0.26, -0.28], rFy: -0.5, lF: [0.2, 0.24], lFy: 0.2 })], [1, GUARD]];

  // ---------------------------------------------------------------- the dive (Descent, the last of Vespers)
  const HANGS = { rP: [-0.7, 0.2, -0.6], lP: [0.7, -0.5, -0.3] };
  /** Hung over the mark: the knee that lands drawn up, the other leg long under him, the fist up by his ear, the left hand down at it. */
  const hang = (k) => W({ ...HANGS, bX: 0, bZ: 0, bY: -0.01 - 0.05 * k, pitch: 0.2 + 0.26 * k, yaw: -0.12 - 0.16 * k, hip: -0.02 - 0.05 * k, spX: 0.04 + 0.08 * k, spY: -0.06 - 0.2 * k, hdX: 0.26 - 0.08 * k, rHc: [-0.2 + 0.03 * k, -0.14 + 0.36 * k, 0.04 - 0.18 * k], rPc: [-0.9, 0.05 * k, -0.55 + 0.15 * k], lH: [0.18 - 0.18 * k, -0.34 + 0.02 * k, 0.18 + 0.24 * k], rF: [-0.12, 0.24 + 0.26 * k, 0.0 + 0.15 * k], rFy: 0, rK: [-0.05, 0.3 + 0.1 * k, 1], lF: [0.1, 0.09 + 0.02 * k, -0.14 - 0.16 * k], lFy: 0.1, lK: [0.1, -0.1, 1], flat: 0.1 });
  const crouch = W({ bY: -0.32, bZ: 0.02, pitch: 0.3, spX: 0.08, yaw: -0.16, hip: 0, spY: 0, rH: [-0.14, -0.42, -0.16], lH: [0.14, -0.42, -0.14], rP: [-0.7, 0, -0.7], lP: [0.7, 0, -0.7], rF: [-0.22, -0.14], rFy: -0.35, lF: [0.2, 0.18], lFy: 0.2 });
  const push = W({ bY: 0.03, pitch: 0.06, yaw: -0.1, hip: 0, spY: 0, spX: -0.04, hdX: 0.2, rH: [-0.14, -0.46, 0.1], lH: [0.14, -0.44, 0.14], rP: [-0.7, 0, -0.6], lP: [0.7, 0, -0.6], rF: [-0.13, 0.02, -0.16], rFy: -0.1, rK: [-0.1, 0, 1], lF: [0.12, 0.05, -0.02], lFy: 0.1, lK: [0.1, 0, 1], flat: 0.05 });
  const rise = W({ bY: 0, pitch: 0.16, yaw: -0.12, hip: 0, spY: -0.04, hdX: 0.26, rH: [-0.18, -0.42, -0.06], lH: [0.16, -0.42, 0.04], rP: [-0.7, 0, -0.6], lP: [0.7, 0, -0.6], rF: [-0.12, 0.12, -0.2], rFy: -0.1, rK: [-0.1, 0.1, 1], lF: [0.11, 0.08, -0.08], lFy: 0.1, lK: [0.1, 0, 1], flat: 0.05 });
  const dive = W({ ...HANGS, bY: -0.05, pitch: 0.66, spX: 0.06, yaw: -0.16, hip: -0.02, spY: -0.2, hdX: -0.3, rHc: [-0.14, 0.24, -0.08], rPc: [-0.9, 0.1, -0.3], lH: [0.12, -0.2, 0.3], rF: [-0.13, 0.46, -0.3], rFy: 0, rK: [-0.08, -0.2, 1], lF: [0.13, 0.3, 0.04], lFy: 0.1, lK: [0.15, 0.2, 1], flat: 0.1 });
  const open = W({ ...HANGS, bY: -0.14, pitch: 0.66, spX: 0.1, yaw: -0.12, hip: 0, spY: -0.12, hdX: -0.4, rHc: [-0.12, 0.1, 0.18], rPc: [-0.8, 0.2, 0.2], lH: [0.24, -0.3, 0.1], rF: [-0.16, 0.32, -0.46], rFy: -0.1, rK: [-0.12, -0.4, 0.9], lF: [0.18, 0.13, 0.28], lFy: 0.15, lK: [0.2, 0.25, 1], flat: 0.5 });
  /** Down on the front sole, the rear knee and the fist, the other arm out behind him. */
  const three = (k) => W({ bY: -0.44 - 0.11 * k, bZ: 0.02, pitch: 0.6 + 0.26 * k, spX: 0.12 + 0.08 * k, yaw: -0.06, hip: 0, spY: 0, hdX: -0.62, rF: [-0.2, 0.2, -0.5], rFy: -0.1, rK: [-0.15, -0.6, 0.8], lF: [0.22, 0.36], lFy: 0.15, lK: [0.3, 0.5, 0.8], flat: 0.45, atR: [-0.13, 0.12 + 0.12 * (1 - k), 0.62 - 0.06 * k], rP: [-0.8, 0.4, -0.1], lH: [0.26, -0.34 - 0.06 * k, -0.12], lP: [0.8, 0.1, -0.6] });
  /** … and up: the fist off the floor, the front leg takes him, the rear foot steps up under him. */
  const risen = (u0, u1) => () => [[u0, three(0.92)], [u0 + (u1 - u0) * 0.42, W({ bY: -0.34, bZ: 0.05, pitch: 0.42, spX: 0.12, yaw: -0.14, hip: -0.02, spY: 0, rH: [-0.02, -0.4, 0.26], lH: [0.1, -0.34, 0.2], rF: [-0.23, -0.44], rFy: -0.35, lF: [0.21, 0.32], lFy: 0.2, lK: [0.3, 0.4, 0.86] })], [1, GUARD]];
  const descent = (old) => {
    const r = old[1][0], fall = old[3][0]; // (moves/boost.js: up by `rise`, down from `fall`)
    return [[0.032, crouch], [0.085, { ...push, e: 'o' }], [r, rise], [r + 0.1, hang(0.1)], [r + 0.1 + (fall - r - 0.1) * 0.55, hang(0.62)], [fall, hang(1)], [fall + (1 - fall) * 0.45, dive], [fall + (1 - fall) * 0.78, open], [1, { ...three(0), e: 'l' }], [1.45, { ...three(1), e: 'o' }], [2, three(0.95)]];
  };

  // ---------------------------------------------------------------- the overclock (Vespers)
  // (his root hangs 0.15 m over the plates from a pass's set until he has braked: his soles are put on them)
  const UP = 0.15 / 1.62, SOLE = ANK - UP;
  const set = (k) => W({ bZ: -0.02, bY: -0.3 - 0.05 * k, pitch: 0.36 + 0.06 * k, spX: 0.08, yaw: -0.4, hip: -0.14, spY: -0.12, rHc: [-0.06, -0.22, 0.0 - 0.05 * k], rPc: [-0.4, 0.1, -0.9], lH: [0.0, -0.16, 0.44], lP: [0.6, -0.8, 0], rF: [-0.24, SOLE, -0.48], rFy: -0.5, rK: [-0.35, 0, 0.95], lF: [0.2, SOLE, 0.24], lFy: 0.1, lK: [0.3, 0.4, 0.86], flat: 1 });
  /** On the way to where a pass starts: on the back's jets, one leg under him, the other trailing. (As low as he is in the brake before it
   *  and the set after it, nearly: 0.4 m up and down again as he came round, it was a hop.) */
  const glide = W({ bY: -0.275, pitch: 0.28, yaw: -0.24, hip: -0.06, spY: -0.06, rHc: [-0.06, -0.24, 0.02], rPc: [-0.5, -0.2, -0.85], lH: [0, -0.18, 0.34], lP: [0.6, -0.8, 0], rF: [-0.13, 0.14, -0.42], rFy: 0, rK: [-0.15, -0.2, 1], lF: [0.12, 0.2, 0.02], lFy: 0, lK: [0.15, 0.2, 1], flat: 0.15 });
  // (up out of the brake of the last pass: he is off the floor a frame after it begins, and springs from the feet he has stopped on)
  const settle = (old, b) => (b.def.fsBlitz.last
    ? [[0.32, { ...rise, e: 'o' }], [0.8, hang(0.25)], [2, hang(0.5)]]
    : [[0.42, { ...glide, e: 's' }], [0.8, set(0.4)], [2, set(0.6)]]);
  /** Where in the last pass he is down to spring up: as the beat behind it begins. */
  const springs = (b, beats) => {
    const n = beats[beats.indexOf(b) + 1];
    return 1 + clamp((n.impact - n.W - n.H + 0.01 - b.impact) / b.F, 0.55, 1);
  };
  const pass = (old, b, beats) => {
    const F = b.def.fsBlitz, up = beats[beats.indexOf(b) + 1]?.def.fsBlitz?.last;
    if (F.last) return [[0.3, hang(0.7)], [0.64, hang(1)], [0.8, dive], [0.91, open], [1, { ...three(0), e: 'l' }], [1.5, { ...three(1), e: 'o' }], [2, three(0.95)]];
    const at = handAt(keyAt(old, 1), 'R');
    const p = (r, l) => {
      const q = behind(W({ bY: -0.05, pitch: 0.92, spX: 0.0, yaw: 0.02, hip: 0.1, spY: 0.12, hdX: -0.66, rP: [-0.7, -0.6, 0.3], lHc: [0.02, -0.34, -0.12], lPc: [0.6, -0.1, -0.8], rFy: 0, rK: [-0.1, -0.5, 0.8], lFy: 0, lK: [0.1, 0.1, 1], flat: 0 }), 'R', add(at, [-0.01, 0, 0]), -0.02, 0.525);
      return handOn({ ...q, rF: [r[0], r[1], q.bZ + r[2]], lF: [l[0], l[1], q.bZ + l[2]] }, 'fist');
    };
    const h = p([-0.09, 0.38, -0.72], [0.1, 0.34, -0.3]), c = set(1);
    // off the rear leg: it is the last of him to leave
    const off = { ...part(c, h, 'R', { hips: 0.5, chest: 0.42, hand: 0.3, off: 0.5 }), rF: [-0.2, SOLE + 0.04, -0.62], lF: [0.15, 0.2, 0.06], lK: [0.15, 0.3, 1], flat: 0.5 };
    const brake = W({ bZ: 0, bY: -0.2, pitch: 0.52, spX: 0.06, yaw: -0.16, hip: -0.08, spY: 0, rHc: [-0.16, -0.16, 0.06], rPc: [-0.8, 0, -0.6], lH: [0.22, -0.3, 0.2], lP: [0.8, 0, -0.5], rF: [-0.2, 0.2, -0.72], rFy: -0.3, rK: [-0.2, -0.3, 0.9], lF: [0.19, 0.13, 0.4], lFy: 0.1, lK: [0.25, 0.5, 0.8], flat: 0.6 });
    return [[0.4, set(0.8)], [0.74, c], [0.84, off], [0.92, part(off, h, 'R', { hips: 0.75, chest: 0.72, hand: 0.75, off: 0.7 })], [1, { ...h, e: 'l' }], [1.16, h], ...(up ? [[1.42, brake], [springs(b, beats), { ...stop(0.8), bY: -0.35 }]] : [[1.46, brake], [1.72, stop(0.8)], [2, STOP]])];
  };

  // ---------------------------------------------------------------- the last grab (Last Rite)
  /** He stands up out of his guard, tall and still, the arms opening from his sides, the chest lifted on the core. */
  const whine = (k) => W({ bX: 0, bZ: 0.04, bY: 0.004 + 0.01 * k, pitch: 0.03, spX: -0.05 - 0.09 * k, yaw: -0.03, hip: 0, spY: 0, hdX: -0.04 - 0.14 * k, rHc: [-0.2 - 0.18 * k, -0.48 + 0.16 * k, 0.08 + 0.02 * k], lHc: [0.2 + 0.18 * k, -0.48 + 0.16 * k, 0.08 + 0.02 * k], rPc: [-0.5, -0.2, -0.8], lPc: [0.5, -0.2, -0.8], hand: { palm: 0.15 }, thumb: [-0.6, 0.1, 0.8], rF: [-0.13, 0.0], rFy: -0.3, lF: [0.13, 0.06], lFy: 0.3 });
  const rite = (old) => {
    const H = hitOf(old), cock = old[1][0], c = whine(1);
    const h = W({ bX: 0, bZ: 0.22, bY: -0.25, pitch: 0.24, spX: 0.1, yaw: -0.02, hip: 0.04, spY: 0, atR: handAt(H, 'R'), atL: handAt(H, 'L'), rP: [-1, 0.1, 0.1], lP: [1, 0.1, 0.1], hand: { palm: 0.2 }, thumb: [0.2, 1, 0], rF: [-0.22, -0.46], rFy: -0.2, lF: [0.2, 0.54], lFy: 0.15 });
    const wide = { ...mix(c, h, 0.45), rH: [-0.36, -0.06, 0.34], lH: [0.36, -0.06, 0.34] }, o = { ...h, spX: 0.18, rH: add(h.rH, [0.03, -0.01, -0.06]), lH: add(h.lH, [-0.03, -0.01, -0.06]) };
    return [[0.1, { ...mix(GUARD, whine(0), 0.6), gather: true }], [0.24, whine(0)], [0.56, whine(0.55)], [cock, c], [0.94, wide], [1, { ...h, e: 'l' }], [1.4, { ...o, e: 'o' }], [2, o]];
  };

  return {
    moves: {
      votiveFist: { beats: { 0: votive }, recovery: braked },
      rosary: { each: piston, last, recovery: () => [[0.42, { ...W({ bZ: 0.05, bY: -0.18, pitch: 0.1, yaw: -0.06, hip: 0.04, rH: [0.05, -0.12, 0.38], lH: [0, -0.14, 0.28], rF: [-0.25, -0.4], rFy: -0.4, lF: [0.19, 0.32], lFy: 0.2, hand: PALM }), e: 'o' }], [1, GUARD]] },
      descent: { beats: { 0: descent }, recovery: risen(0.16, 1) },
      censerWheel: { beats: { 0: votive, 1: spun, 2: kick }, recovery: landed },
      thurible: { beats: { 0: spun, 1: kick, 2: votive }, recovery: braked },
      vespers: { each: (old, b, beats) => (b.def.fsBlitz.set !== undefined ? settle(old, b, beats) : pass(old, b, beats)), recovery: risen(0.12, 1) },
      lastRite: { beats: { 0: rite }, recovery: (old) => [[0.5, old[0][1]], [1, GUARD]] },
    },
    tools: { stop, STOP, up, hang, crouch, push, rise, three, risen, SOLE, mix, between, S },
  };
}
