import { chamber, contactOf } from '../duelist/drawnParts.js';
import { handAt, whole, behind, putHand, part, reached, jointsOf, inChest, fromChest, add, ANK } from './drawnPose.js';

// ANSELM'S OPEN HANDS, DRAWN (`?anatomy=poses`; ADR-boss-anatomy): the drawn twins (duelist/twin.js) of the melee moves
// (moves/melee.js). The old keys stood him square behind an arm that did the work alone; here a blow is thrown by all of him.
//
//   the wind-up   the shoulder that strikes goes back over the rear leg, the hand to the ribs with its elbow behind it, the other
//                 hand out at the hero: which hand is coming is read off his shoulders before anything moves
//   the blow      hips, then chest, then the arm, over the last six frames; the striking shoulder ends BEHIND the hand, so the arm is
//                 long without a hand's breadth of the contact's place changing (drawnPose.js `behind`)
//   after it      on a little, then back a little; between two blows of a string the end of one is the wind-up of the next, for the
//                 other hand is at the ribs already
//
// Model metres, +x his left, +z at the hero; the feet are where the weight has to be for the pose, and the drawn body steps to them
// (duelist/footwork.js).

/** @param G the drawn guard */
export function meleeKeys(G) {
  const W = (p) => whole(G, p);
  const GUARD = W({ hdY: G.hdY, hdX: G.hdX, rK: G.rK, lK: G.lK });
  const PALM = { palm: 1.1 }, GRASP = { palm: 0.3 };
  const hitOf = (old) => contactOf(old)[1];
  /** The feet under him: from below his hips to each sole, [x, z]. */
  const stand = (k, r, l) => { const p = jointsOf(k).pelvis; return { ...k, rF: [p[0] + r[0], ANK, p[2] + r[1]], lF: [p[0] + l[0], ANK, p[2] + l[1]] }; };

  // ---------------------------------------------------------------- wound up
  /** For the left palm: turned to his left, his weight back on the rear leg, the left hand at the ribs. `deep` 0..1: how far. */
  const coilL = (deep = 1, p = {}) => W({
    bX: -0.05, bZ: -0.07 - 0.05 * deep, bY: -0.13 - 0.05 * deep, pitch: 0.05, yaw: -0.1 + 0.16 * deep, hip: 0.1, spY: 0.14 + 0.12 * deep,
    lHc: [0.03, -0.2, 0.02], lPc: [0.35, -0.35, -0.9], atR: [-0.02, 1.24, 0.54], rP: [-0.45, -0.9, 0],
    rF: [-0.31, -0.24], rFy: -0.55, lF: [0.2, 0.28], lFy: 0.3, ...p,
  });
  /** For the right one: turned to his right, the left hand out at the hero. */
  const coilR = (deep = 1, p = {}) => W({
    bX: -0.04, bZ: -0.07 - 0.06 * deep, bY: -0.14 - 0.05 * deep, pitch: 0.05, yaw: -0.5 - 0.14 * deep, hip: -0.14, spY: -0.14 - 0.12 * deep,
    rHc: [-0.03, -0.2, 0.02], rPc: [-0.35, -0.35, -0.9], atL: [0.03, 1.26, 0.56], lP: [0.45, -0.9, 0],
    rF: [-0.32, -0.26], rFy: -0.75, lF: [0.24, 0.3], lFy: 0.15, ...p,
  });

  // ---------------------------------------------------------------- the straight palms
  /** The left palm out: the chest turned right round behind it, the right hand at its own ribs, the rear leg pushing. */
  const hitL = (at, { az = -0.16, long, r = [-0.22, -0.42], l = [0.14, 0.32], ...p } = {}) => stand(behind(W({
    bY: -0.21, pitch: 0.09, yaw: -0.52, hip: -0.16, spY: -0.28, spX: 0.03, lP: [0.4, -0.9, -0.1],
    rHc: [-0.02, -0.17, 0.08], rPc: [-0.4, -0.45, -0.8], rFy: -0.7, lFy: 0, ...p,
  }), 'L', at, az, long), r, l);
  /** The right palm out, the rear foot turned over on its ball. */
  const hitR = (at, { az = 0.06, long, hand = PALM, thumb = null, r = [-0.2, -0.46], l = [0.13, 0.28], ...p } = {}) => W({ ...stand(behind(W({
    bY: -0.21, pitch: 0.09, yaw: 0.26, hip: 0.2, spY: 0.16, spX: 0.03, rP: [-0.4, -0.9, -0.1],
    lHc: [0.02, -0.17, 0.08], lPc: [0.4, -0.45, -0.8], rFy: 0, lFy: 0.3, ...p,
  }), 'R', at, az, long), r, l), hand, thumb });
  /** On through the contact, and what is left of it: the hand gives, the shoulder stays round. */
  const through = (h, s, by = 0.05) => {
    const H = s === 'R' ? 'rH' : 'lH';
    return { ...h, bZ: h.bZ + 0.6 * by, spY: h.spY + (s === 'R' ? 0.06 : -0.06), pitch: h.pitch + 0.03, [H]: add(h[H], [0, -0.01, 0]) };
  };
  const ease = (h, s, k = 0.88) => { const H = s === 'R' ? 'rH' : 'lH'; return { ...h, bZ: h.bZ + 0.01, [H]: h[H].map((x) => x * k), spY: h.spY * 0.85 }; };

  const S = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  /** The blow itself, `c` to `h` between the cock and the contact: his hips are there first, then the chest, and the hand is thrown by
   *  them. It is fastest before it lands and comes into the contact still going, so nothing starts or stops in one frame. */
  const drive = (c, h, s, cock, { hips = 0.78, chest = [0.1, 0.82], hand = [0.2, 0.92], off = null, via = null, at = [0.2, 0.4, 0.58, 0.76, 0.9] } = {}) => at.map((x) => {
    const A = S((x - hand[0]) / hand[1]) / S((1 - hand[0]) / hand[1]), q = part(c, h, s, { hips: S(x / hips), chest: S((x - chest[0]) / chest[1]), hand: A, off: off ? S((x - off[0]) / off[1]) : S(x / 0.85), pole: A });
    return [cock + (1 - cock) * x, via ? via(q, x) : q];
  });
  /** An arm that goes on round after the contact, `h` to `o` by `end`: along the arc his chest swings it on. A blow that lands is shown
   *  held up to 0.075 s after its contact (combat/contact.js pinAt), so it only bites that far first (`bite` of the way by u 1.3). */
  const swing = (h, o, s, end = 2, bite = 0.05) => [[1.3, bite], [1.5, 0.38], [1.75, 0.8]].map(([u, e]) => [1 + ((u - 1) * (end - 1)), part(h, o, s, { hips: e, chest: e, hand: e, off: e })]).concat([[end, o]]);

  /**
   * A blow's keys. `s` the arm; `c` wound up (at the cock), `c0` on the way there (a held one: formed by `at0`, and it goes on winding);
   * `h` the contact, `o` past it (else `through`; `round`: it goes on round to there), `e` come to rest (else `ease`);
   * `first`: from his guard, the weight going before the hand. `how`: the drive's own times.
   */
  const throwKeys = ({ s, c0, c, h, o = null, e = null, cock, at0 = 0.2, over = 1.35, round = false, first = true, how = {} }) => {
    const k = [];
    if (first) k.push([c0 && at0 >= 0.3 ? at0 * 0.5 : cock * 0.42, { ...part(GUARD, c0 ?? c, s, { hips: 0.55, chest: 0.4, hand: 0.35, off: 0.4 }), gather: true }]);
    if (c0 && !(first && at0 < 0.3)) k.push([at0, c0]);
    k.push([cock, c], ...drive(c, h, s, cock, how), [1, { ...h, e: 'l' }]);
    if (round) k.push(...swing(h, o, s, over));
    else k.push([over, { ...(o ?? through(h, s)), e: 'o' }]);
    if (over < 1.95) k.push([2, { ...(e ?? ease(o ?? h, s)), settle: true }]);
    return k;
  };

  /** The left palm (Benediction, Litany, Interdict). */
  const palmL = (old, b) => {
    const h = hitL(add(handAt(hitOf(old), 'L'), [0.025, 0, 0.01]));
    return throwKeys({ s: 'L', c0: coilL(0.55), c: coilL(1), h, cock: 0.74, first: b.hit === 0 });
  };
  /** The right palm (Litany). */
  const palmR = (old, b) => {
    const h = hitR(add(handAt(hitOf(old), 'R'), [-0.01, 0, 0.01]));
    return throwKeys({ s: 'R', c0: coilR(0.55), c: coilR(1), h, cock: 0.72, first: b.hit === 0 });
  };
  /** The advancing right palm on a long low step (Benediction 2, Sanctus's thrust): the rear leg straight behind it. */
  const LUNGE = { bY: -0.3, pitch: 0.14, yaw: 0.28, hip: 0.22, spY: 0.16, r: [-0.24, -0.62], l: [0.12, 0.4], rFy: -0.1, lFy: 0.15, long: 0.54 };
  // (`short`: the old long ones went a hand's breadth through him: the arm is out when it meets him)
  const lungeR = (cock, held, hand = PALM, short = 0) => (old, b) => {
    const h = hitR(add(handAt(hitOf(old), 'R'), [-0.02, 0, 0.01 - short]), { ...LUNGE, hand });
    return throwKeys({ s: 'R', c0: coilR(held ? 0.7 : 0.5, { bY: -0.2 }), c: coilR(1, { bY: -0.23, yaw: held ? -0.7 : -0.64 }), h, cock, at0: held ? 0.36 : 0.2, first: b.hit === 0 });
  };

  // ---- the delayed quarter turn, held, and the long left palm out of it (Benediction 3)
  const turnL = (deep) => W({
    bX: -0.06, bZ: -0.05 - 0.05 * deep, bY: -0.19 - 0.05 * deep, pitch: 0.07, yaw: 0.2 + 0.24 * deep, hip: 0.2, spY: 0.18 + 0.16 * deep, spX: 0.03,
    lHc: [0.04, -0.21, -0.03], lPc: [0.3, -0.35, -0.9], atR: [0.02, 1.14, 0.5], rP: [-0.45, -0.9, 0.1],
    rF: [-0.3, -0.2], rFy: 0.1, lF: [0.23, 0.26], lFy: 0.6,
  });
  const pivotL = (old) => {
    const h = hitL(add(handAt(hitOf(old), 'L'), [0.03, 0.01, -0.06]), { az: -0.2, long: 0.54, bY: -0.3, pitch: 0.14, yaw: -0.54, hip: -0.22, spY: -0.28, r: [-0.24, -0.58], l: [0.13, 0.42], rFy: -0.75, lFy: 0.02 });
    return throwKeys({ s: 'L', c0: turnL(0.5), c: turnL(1), h, e: { ...h, bZ: h.bZ - 0.01, lH: h.lH.map((x) => x * 0.86), spY: -0.2 }, cock: 0.78, at0: 0.36, first: false, how: { hips: 0.72, chest: [0.14, 0.8], hand: [0.26, 0.86] } });
  };
  /** The heel planted, the hands caught back up (the pack's row 2, 04), then the guard. */
  const caught = (old) => [[0.34, { ...W({ bX: 0, bZ: 0.0, bY: -0.17, pitch: 0.06, yaw: -0.3, hip: -0.08, spY: -0.02, rH: [0.05, -0.16, 0.26], lH: [0.0, -0.14, 0.32], rF: [-0.28, -0.34], rFy: -0.45, lF: [0.2, 0.36], lFy: 0.1 }), e: 'o' }], ...old.slice(1).map(([u]) => [u, GUARD])];

  // ---------------------------------------------------------------- Genuflect: the sweep, the knee
  const sweep = (old) => {
    const H = reached(hitOf(old)), at = [H.lF[0], ANK + 0.11, H.lF[2]], K = { lP: [0.6, -0.8, 0], rP: [-0.6, -0.8, 0] };
    // (the right foot steps in and takes his weight while the left one stands; then he sinks on it, the left leg is drawn out to his
    // side and goes round low, and on across him. The foot is 5 cm higher than the fight's: from there on up it is a kick to the
    // feet's planners (bossBody.js `_feetOf`, footwork.js `small`), so the other one does the stepping)
    const g = W({ ...K, bX: 0.05, bZ: 0.02, bY: -0.13, pitch: 0.07, yaw: -0.24, hip: -0.02, spY: -0.08, rH: [0.0, -0.1, 0.32], lH: [-0.08, -0.03, 0.42], rF: [-0.25, -0.1], rFy: -0.35, lF: [0.18, 0.24], lFy: 0.2 });
    const c0 = W({ ...K, bX: -0.08, bZ: -0.02, bY: -0.19, pitch: 0.1, yaw: -0.06, hip: 0.1, spY: -0.2, roll: 0.05, atR: [-0.14, 1.06, 0.4], atL: [0.04, 1.1, 0.46], rF: [-0.25, -0.1], rFy: -0.35, lF: [0.22, 0.12], lFy: 0.35, flat: 1 });
    const c = W({ ...K, bX: -0.16, bZ: -0.06, bY: -0.3, pitch: 0.16, yaw: 0.18, hip: 0.28, spY: -0.56, roll: 0.12, rHc: [-0.3, -0.16, 0.12], rPc: [-0.8, -0.3, -0.5], atL: [-0.08, 0.98, 0.4], rF: [-0.25, -0.1], rFy: -0.3, lF: [0.48, ANK + 0.17, -0.14], lFy: 0.8, lK: [0.85, 0.4, 0.4], flat: 0.9 });
    const h = W({ ...K, bX: -0.14, bZ: -0.05, bY: -0.4, pitch: 0.06, yaw: -0.34, hip: -0.3, spY: 0.24, spX: 0.1, roll: 0.1, rHc: [-0.26, -0.24, -0.06], rPc: [-0.8, -0.2, -0.5], atL: add(handAt(H, 'L'), [0.02, 0.06, 0]), rF: [-0.25, -0.1], rFy: -0.6, lF: at, lFy: -0.45, lK: [0.2, 0.4, 0.9], flat: 0.9 });
    const o = W({ ...K, bX: -0.12, bZ: 0, bY: -0.29, pitch: 0.08, yaw: -0.5, hip: -0.34, spY: 0.44, spX: 0.08, roll: 0.05, rHc: [-0.2, -0.26, 0.04], rPc: [-0.8, -0.3, -0.5], lHc: [0.12, -0.22, 0.24], lPc: [0.8, -0.4, -0.3], rF: [-0.25, -0.1], rFy: -0.75, lF: [-0.26, ANK + 0.17, 0.48], lFy: -0.7, lK: [0.05, 0.5, 0.86], flat: 0.8 });
    const on = { ...part(h, o, 'L', { hips: 0.2, chest: 0.2, hand: 0.2, off: 0.2 }), lF: [at[0] - 0.09, at[1] + 0.01, at[2] - 0.01] };
    // the foot's way round, by the angle about his standing leg
    const arc = (x) => { const a0 = Math.atan2(c.lF[0] - c.rF[0], c.lF[2] - c.rF[2]), a1 = Math.atan2(at[0] - c.rF[0], at[2] - c.rF[2]), r0 = Math.hypot(c.lF[0] - c.rF[0], c.lF[2] - c.rF[2]), r1 = Math.hypot(at[0] - c.rF[0], at[2] - c.rF[2]), a = a0 + (a1 - a0) * x, r = r0 + (r1 - r0) * x + 0.05 * Math.sin(Math.PI * x); return [c.rF[0] + r * Math.sin(a), c.lF[1] + (at[1] - c.lF[1]) * S(x * 1.5), c.rF[2] + r * Math.cos(a)]; };
    const go = (x) => { const e = S(x / 1.12) / S(1 / 1.12), q = part(c, h, 'L', { hips: S(x / 0.95), chest: S(x), hand: S(x), off: S(x) }); return { ...q, lF: arc(e), lK: c.lK.map((v, i) => v + (h.lK[i] - v) * e) }; };
    return [[0.2, { ...g, gather: true }], [0.46, c0], [0.66, c], ...[0.2, 0.4, 0.6, 0.8].map((x) => [0.66 + 0.34 * x, go(x)]), [1, { ...h, e: 'l' }], [1.38, on], [2, { ...o, e: 'o' }]];
  };
  /** The key at `u` or the last before it. */
  const keyAt = (keys, u) => { let k = keys[0][1]; for (const [t, q] of keys) if (t <= u + 1e-6) k = q; return k; };
  /** The knee: both hands reach for the head as the foot of the sweep comes down before him; then his hips drive the knee up through
   *  what the hands pull down. */
  const knee = (old) => {
    const H = hitOf(old), K = reached(keyAt(old, 0.8)), R = handAt(K, 'R'), L = handAt(K, 'L'), E = { rP: [-0.6, -0.8, 0], lP: [0.6, -0.8, 0], hand: GRASP };
    const c0 = W({ ...E, bX: 0.03, bZ: 0.02, bY: -0.17, pitch: 0.07, yaw: -0.26, hip: -0.08, spY: 0.08, atR: add(R, [0, -0.03, -0.08]), atL: add(L, [0, -0.03, -0.08]), rF: [-0.22, -0.28], rFy: -0.4, lF: [0.13, 0.2], lFy: 0.2 });
    const c = W({ ...E, bX: 0.06, bZ: 0.04, bY: -0.18, pitch: 0.12, yaw: -0.32, hip: -0.12, spY: 0.12, atR: add(R, [0, 0.01, 0.02]), atL: add(L, [0, 0.01, 0.02]), rF: [-0.22, -0.32], rFy: -0.45, lF: [0.13, 0.18], lFy: 0.3 });
    const h = W({ bX: 0.09, bY: -0.05, bZ: 0.04, pitch: -0.1, yaw: 0.04, hip: 0.2, hipX: -0.1, spX: 0.16, spY: -0.14, lF: [0.13, 0.14], lFy: 0.5, lK: [0.4, 0, 0.9], flat: 1, rF: add(H.rF, [0.01, 0.05, -0.08]), rK: [-0.05, 0.75, 0.66], rFy: 0, atR: [R[0], R[1] - 0.15, R[2] - 0.05], atL: [L[0], L[1] - 0.15, L[2] - 0.07], rP: [-0.8, -0.5, -0.1], lP: [0.8, -0.5, -0.1], hand: GRASP });
    // (the thigh comes up first, the shin folded under it; then it goes on into him)
    const lift = (x) => { const q = part(c, h, 'R', { hips: S(x), chest: S(x), hand: S(x), off: S(x) }), e = S(x), y = S(x / 0.82); return { ...q, rF: [c.rF[0] + (h.rF[0] - c.rF[0]) * e, c.rF[1] + (h.rF[1] - c.rF[1]) * y, c.rF[2] + (h.rF[2] - c.rF[2]) * e], rK: unit3([-0.1, 0.75 * y, 1 - 0.3 * y]) }; };
    const o = { ...h, bY: -0.01, bZ: 0.07, rF: add(H.rF, [0.01, 0.1, -0.1]), rH: add(h.rH, [0, -0.03, -0.04]), lH: add(h.lH, [0, -0.03, -0.04]) };
    const e = W({ ...h, hdY: undefined, hdX: undefined, bY: -0.1, pitch: 0.02, hip: 0.06, rF: [-0.18, 0.24, 0.02], rK: [-0.15, 0.3, 1], rH: [0.06, -0.12, 0.28], lH: [-0.04, -0.06, 0.34], hand: 'fist' });
    return [[0.46, c0], [0.74, c], ...[0.25, 0.5, 0.75].map((x) => [0.74 + 0.26 * x, lift(x)]), [1, { ...h, e: 'l' }], [1.35, { ...o, e: 'o' }], [2, { ...e, settle: true }]];
  };
  const unit3 = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

  // ---------------------------------------------------------------- the Long Walk
  /** The walk is drawnWalk.js's; here he is upright over it, the open hands low, and turns into the bow over the last stride. The bow,
   *  held and drawn tight, and the straight out of it are the ones he ships with (the owner's picks): only the way from one to the
   *  other is thrown from the hips, and the palm drawn back past his hip lies beside it, the elbow behind it (it lay behind his shoulder
   *  blade, the forearm folded back over an elbow held out to the side). (No `reached` here: his arms are open in the fight's body too, SAINT_KIT.motion.) */
  const walk = (old) => {
    // (he stops a hand's breadth further off than the fight has him: there the straight arm ends on the hero, whom it had gone through)
    const off = 0.14, back = (k, by = off) => ({ ...k, bZ: k.bZ - by, rF: [k.rF[0], ANK, k.rF[2] - off], lF: [k.lF[0], ANK, k.lF[2] - off] });
    // (in the bow his front foot is under its knee, and the knee looks where the toes do, not in after his hips)
    const over = ([u, k]) => { const a = 0.4 - k.yaw; return [u, back({ ...k, lF: [0.19, ANK, k.lF[2]], lFy: 0.2, lK: [Math.sin(a), 0, Math.cos(a)] })]; };
    const from = old.findIndex(([u]) => u > 0.6);
    /** The palm past his hip. */
    const past = (z) => ([u, k]) => [u, { ...k, rH: [-0.08, z < -0.14 ? -0.41 : -0.43, z], rP: [-0.4, 0.05, -1] }];
    const bow = past(-0.12)(over(old[from])), tight = past(-0.16)(over(old.find(([u], i) => i > from))), h = hitOf(old);
    const go = { ...old[0][1], bY: -0.07, bZ: 0.02, rK: G.rK, lK: G.lK, lFy: 0.2, rFy: -0.2 };
    const turn = part(go, bow[1], 'L', { hips: 0.35, chest: 0.3, hand: 0.45, off: 0.4 });
    // (the joints' pass carries his hips over a rear knee that would touch: that much lower with the hand)
    const low = (k, by) => back({ ...k, rH: add(k.rH, [-0.02, -0.04, -0.02]) }, by), hit = low(h);
    return [[0.1, go], [0.5, go], [0.6, { ...turn, bY: -0.13 }], bow, tight, ...drive(tight[1], hit, 'R', tight[0], { hips: 0.8, chest: [0.08, 0.84], hand: [0.2, 0.9] }), [1, hit], ...old.filter(([u]) => u > 1).map(([u, k]) => [u, low(k, off - 0.06 * S((u - 1.2) / 0.5))])];
  };

  // ---------------------------------------------------------------- Laying On of Hands, the hook
  /** The hand out for the throat: the fingers ahead, all of him behind them. */
  const REACH = { hand: GRASP, long: 0.54, pitch: 0.12, spX: 0.05, r: [-0.2, -0.5], l: [0.13, 0.32], lHc: [0.12, -0.24, 0.0], lPc: [0.6, -0.5, -0.6] };
  const reach = (low) => (old, b) => {
    const h = hitR(add(handAt(hitOf(old), 'R'), [-0.02, 0, 0.02]), REACH);
    const c0 = coilR(0.6, { bY: low + 0.05, rHc: [-0.08, -0.2, 0.06] }), c = coilR(1, { bY: low, yaw: -0.74, rHc: [-0.12, -0.22, 0.0], pitch: 0.1 });
    return throwKeys({ s: 'R', c0, c, h, cock: 0.78, at0: 0.36, first: b.hit === 0, over: 1.5, e: { ...h, rH: h.rH.map((x) => x * 0.95) } });
  };
  /** Missed: he stands on it, the arm sinking as the weight comes back, then the guard. */
  const missed = (old) => { const k = reached(old[0][1]), u0 = old[0][0]; return [[u0, { ...hitR(add(handAt(k, 'R'), [0, -0.03, -0.03]), { ...REACH, long: 0.5, bY: -0.19 }), e: 'o' }], [old[1][0], GUARD]]; };
  /** The lift and the throw: the hand is where the fight's is, for the hero hangs on it; his hips go under the weight, the other arm
   *  out against it, and he turns out of them to throw. */
  const lifted = (old) => {
    const at = (u) => handAt(reached(keyAt(old, u)), 'R'), T = { lP: [0.7, -0.6, -0.2], rP: [-0.5, -0.8, 0.1], hand: GRASP };
    const a = W({ ...T, bY: -0.22, bZ: 0.1, pitch: 0.12, yaw: 0.2, hip: 0.18, spY: 0.12, atR: at(0), lH: [0.24, -0.28, 0.06], rF: [-0.24, -0.4], lF: [0.24, 0.36], lFy: 0.2 });
    const up = (k) => W({ ...T, bX: 0.02, bY: -0.24 + 0.13 * k, bZ: 0.06 - 0.09 * k, pitch: 0.04 - 0.16 * k, spX: -0.08 * k, yaw: 0.14, hip: 0.1, spY: 0.1, atR: k < 1 ? add(at(0), sub3(at(0.9), at(0)).map((v) => v * k)) : at(0.9), lH: [0.34, -0.26, 0.08], rF: [-0.28, -0.26], rFy: -0.35, lF: [0.28, 0.24], lFy: 0.35 });
    const c = up(1), H = hitOf(old);
    const h = W({ ...T, bX: 0.02, bY: -0.27, bZ: 0.13, pitch: 0.2, spX: 0.08, yaw: 0.3, hip: 0.26, spY: 0.26, atR: handAt(H, 'R'), lH: [0.3, -0.24, -0.1], rF: [-0.26, -0.44], rFy: -0.1, lF: [0.26, 0.42], lFy: 0.3 });
    const o = { ...h, bZ: 0.16, spY: 0.34, rH: add(h.rH, [0.05, -0.07, -0.02]) };
    return [[0, a], [0.22, { ...up(0.12) }], [0.55, c], [0.8, { ...c, spY: 0.0, yaw: 0.02 }], ...[0.3, 0.6, 0.85].map((x) => [0.8 + 0.2 * x, part({ ...c, spY: 0.0, yaw: 0.02 }, h, 'R', { hips: S(x / 0.8), chest: S((x - 0.1) / 0.85), hand: x * x, off: S(x) })]), [1, { ...h, e: 'l' }], [1.5, { ...o, e: 'o' }], [2, { ...o, rH: add(o.rH, [0, -0.06, -0.06]), settle: true }]];
  };
  const sub3 = (a, b) => add(a, b, -1);

  // ---------------------------------------------------------------- the elbow (Rebuke, Anathema, Requiem)
  const elbow = (old, b) => {
    const H = reached(hitOf(old)), slip = b.def.fsSlip > 0 ? 1 : 0;
    // (a slip: his root goes to his left through the draw (moves/melee.js `fsSlip`), so the left foot is out there first, his weight
    // follows onto it and the right one closes; without one he only sinks onto that side)
    const c0 = W({ bX: 0.06, bZ: -0.02, bY: -0.19, roll: -0.09, pitch: 0.06, yaw: -0.44, hip: -0.1, spY: -0.08, rHc: [0.05, -0.02, 0.17], rPc: [-0.8, -0.3, -0.5], atL: [0.1, 1.18, 0.5], lP: [0.45, -0.9, 0], rF: [-0.28 - 0.14 * slip, -0.2], rFy: -0.55, lF: [0.28 + 0.14 * slip, 0.18], lFy: 0.3 });
    const c = W({ bX: 0.1, bZ: -0.04, bY: -0.23, roll: -0.08, pitch: 0.08, yaw: -0.58, hip: -0.16, spY: -0.22, rHc: [0.07, 0.03, 0.13], rPc: [-0.8, 0.05, -0.6], atL: [0.12, 1.14, 0.5], lP: [0.45, -0.9, 0], rF: [-0.24, -0.22], rFy: -0.6, lF: [0.27, 0.2], lFy: 0.3 });
    const h = W({ bX: 0.05, bZ: 0.15, bY: -0.22, pitch: 0.08, yaw: 0.52, hip: 0.24, spY: 0.26, rP: [-0.34, 0.1, 1], atR: handAt(H, 'R'), atL: add(handAt(H, 'L'), [-0.02, -0.02, -0.03]), lP: [0.5, -0.5, -0.7], rF: [-0.14, -0.26], rFy: 0.25, lF: [0.26, 0.38], lFy: 0.4 });
    const o = { ...h, bZ: 0.18, spY: 0.36, yaw: 0.55 }, k = throwKeys({ s: 'R', c0, c, h, o, e: { ...h, spY: 0.2, bZ: 0.15 }, cock: 0.68, at0: 0.36, first: false, how: { hips: 0.74, chest: [0.1, 0.9], hand: [0, 0.7] } });
    // (the left foot leaves in the first frames)
    if (b.hit === 0) k.unshift([0.14, { ...W({ bX: 0.04, bZ: -0.01, bY: -0.12, roll: -0.05, pitch: 0.05, yaw: -0.34, hip: -0.06, spY: -0.04, rH: [0.02, -0.12, 0.3], lH: [-0.06, -0.04, 0.4], rF: [-0.2, -0.27], rFy: -0.5, lF: [0.34, ANK + 0.04 * slip, 0.2], lFy: 0.25 }), gather: true }]);
    return k;
  };

  // ---------------------------------------------------------------- the gavel (Interdict, Requiem)
  /** The arm raised over him; then he goes down on one knee under it and it comes over the top, long, with the weight of all of him.
   *  What the blow breaks is the floor before him (its zone and its crater lie there), so there the heel of the hand is as it is
   *  told: the fight's stops at the height of a knee. */
  const gavel = (old, b, beats) => {
    const up = (k) => W({ bX: -0.03, bZ: -0.05 - 0.03 * k, bY: -0.12 + 0.05 * k, pitch: -0.05, yaw: -0.4, hip: -0.12, spY: -0.14, spX: -0.05 - 0.04 * k, rHc: [-0.02, 0.44, 0.0 - 0.06 * k], rPc: [-0.8, 0.35, 0.1], atL: [0.03, 1.28, 0.54], lP: [0.45, -0.9, 0], rF: [-0.29, -0.24], rFy: -0.65, lF: [0.23, 0.26], lFy: 0.2 });
    const h = W({ bX: 0.03, bZ: 0.12, bY: -0.56, pitch: 0.66, yaw: 0.16, hip: 0.12, spY: 0.14, spX: 0.38, rP: [-0.75, -0.5, -0.3], atR: [0.01, 0.01, 0.66], lHc: [0.14, -0.14, 0.0], lPc: [0.7, -0.2, -0.7], rF: [-0.28, -0.54], rFy: -0.25, rK: [-0.3, -0.3, 0.9], lF: [0.26, 0.42], lFy: 0.25, lK: [0.35, 0.3, 0.9], hand: PALM });
    // (the body behind a blow goes on down and over it (bossBody.js): these are drawn that much higher, and the hand stays where it is)
    const on = (y, bY, pitch) => W({ ...h, hdY: undefined, hdX: undefined, bY, pitch, atR: [0.01, y, 0.64], hand: PALM }), c = up(1);
    // (the hand's way round, in the plane its shoulder turns in)
    const a = inChest(c, c.rH), z = inChest(h, h.rH), r = [Math.hypot(a[1], a[2]), Math.hypot(z[1], z[2])], w = [Math.atan2(a[2], a[1]), Math.atan2(z[2], z[1])];
    const go = (x) => {
      const n = S((x - 0.4) / 0.95) / S(0.6 / 0.95), q = part(c, h, 'R', { hips: S(x / 1.08), chest: S((x - 0.12) / 0.95), hand: n, off: S(x) }), R = r[0] + (r[1] - r[0]) * n, A = w[0] + (w[1] - w[0]) * n;
      return { ...q, rH: fromChest(q, [a[0] + (z[0] - a[0]) * n, R * Math.cos(A), R * Math.sin(A)]) };
    };
    // (after the elbow that hand is before his face: it goes up round the side of his head, not through it)
    const by = beats[b.index - 1]?.def.part === 'elbowR' ? [[0.19, W({ bX: 0, bZ: 0.03, bY: -0.17, pitch: 0.02, yaw: 0.02, hip: 0.06, spY: 0.02, rHc: [-0.07, 0.2, 0.28], rPc: [-0.9, 0, 0.2], atL: [0.12, 1.16, 0.42], lP: [0.45, -0.9, 0], rF: [-0.2, -0.26], rFy: -0.1, lF: [0.25, 0.34], lFy: 0.35 })]] : [];
    return [...by, [0.36, up(0.4)], [0.6, c], ...[0.15, 0.3, 0.45, 0.58, 0.7, 0.8, 0.9].map((x) => [0.6 + 0.4 * x, go(x)]), [1, { ...h, e: 'l' }], [1.25, on(0.1, -0.56, 0.52)], [1.55, on(0.24, -0.55, 0.4)], [2, { ...on(0.23, -0.54, 0.42), settle: true }]];
  };

  // ---------------------------------------------------------------- Cast Out: both palms
  const double = (old, b) => {
    const H = hitOf(old), R = add(handAt(H, 'R'), [-0.02, 0, 0.02]), L = add(handAt(H, 'L'), [0.02, 0, 0.02]);
    const coil = (k) => W({ bX: 0, bZ: -0.08 - 0.05 * k, bY: -0.2 - 0.05 * k, pitch: 0.05 + 0.04 * k, yaw: -0.12, hip: -0.02, spY: 0.04, spX: -0.02, rHc: [0.0, -0.2, 0.03 - 0.03 * k], lHc: [0.0, -0.2, 0.03 - 0.03 * k], rPc: [-0.45, -0.35, -0.85], lPc: [0.45, -0.35, -0.85], rF: [-0.29, -0.28], rFy: -0.45, lF: [0.24, 0.26], lFy: 0.25 });
    let h = behind(W({ bY: -0.27, pitch: 0.16, spX: 0.06, yaw: -0.02, hip: 0.02, spY: 0, rP: [-0.5, -0.85, -0.1], lP: [0.5, -0.85, -0.1] }), 'R', R, Math.asin(Math.min(0.6, (R[0] + 0.17) / 0.53)), 0.535);
    h = W({ ...stand(putHand(h, 'L', L), [-0.26, -0.58], [0.24, 0.34]), rFy: -0.25, lFy: 0.15, rK: null, lK: null, hand: PALM });
    const c = coil(1), o = { ...h, bZ: h.bZ + 0.04, pitch: 0.2 };
    return throwKeys({ s: 'R', c0: coil(0.4), c, h, o, e: { ...h, rH: h.rH.map((x) => x * 0.9), lH: h.lH.map((x) => x * 0.9) }, cock: 0.77, at0: 0.36, first: b.hit === 0, how: { chest: [0.05, 0.85], off: [0.2, 0.92] } });
  };

  // ---------------------------------------------------------------- Penance: the rising hand-heel
  const rising = (old) => {
    const at = add(handAt(hitOf(old), 'R'), [-0.02, 0.02, 0]);
    const coil = (k) => W({ bX: -0.05, bZ: -0.06 - 0.04 * k, bY: -0.24 - 0.08 * k, pitch: 0.12 + 0.05 * k, yaw: -0.46 - 0.1 * k, hip: -0.14, spY: -0.14 - 0.08 * k, spX: 0.05, spZ: -0.08 * k, rHc: [-0.06, -0.36, 0.06], rPc: [-0.45, -0.3, -0.85], atL: [0.03, 1.18, 0.52], lP: [0.45, -0.9, 0], rF: [-0.31, -0.22], rFy: -0.6, lF: [0.25, 0.26], lFy: 0.2 });
    const h = W({ ...stand(behind(W({ bY: -0.17, pitch: 0.02, yaw: 0.3, hip: 0.2, spY: 0.16, spX: -0.06, rP: [-0.45, -0.9, 0.15], lHc: [0.03, -0.18, 0.05], lPc: [0.4, -0.45, -0.8] }), 'R', at, 0.1, 0.46), [-0.2, -0.38], [0.14, 0.24]), rFy: 0, lFy: 0.25, rK: null, lK: null, hand: { palm: 1.15 } });
    const o = W({ ...h, bY: -0.12, bZ: h.bZ + 0.02, spX: -0.14, rH: add(h.rH, [0.02, 0.22, -0.07]), rFy: 0.1, hand: { palm: 0.9 } }), c = coil(1);
    return throwKeys({ s: 'R', c0: coil(0.4), c, h, o, e: { ...h, rH: add(h.rH, [0, 0.1, -0.08]), bY: -0.15 }, cock: 0.75, at0: 0.36, over: 1.5, how: { hips: 0.82, chest: [0.06, 0.88], hand: [0.14, 0.95] } });
  };

  /** Out of a long stance on the other foot: up first, so that the legs have the room to change under him (when: drawnFeet.js
   *  `CHANGE`), on bent knees: no higher than that takes (straight up on his toes it was a jump with nothing to push it). */
  const rise = () => {
    const p = { rH: [0.05, -0.2, 0.26], lH: [-0.01, -0.12, 0.32], rF: [-0.24, -0.16], rFy: -0.35, lF: [0.2, 0.2], lFy: 0.2 };
    return [[0.36, W({ ...p, bX: -0.02, bZ: -0.03, bY: -0.17, pitch: 0.1, yaw: 0.06, hip: 0.06, spY: 0.08 })], [0.6, W({ ...p, bX: -0.02, bZ: -0.06, bY: -0.1, pitch: 0.04, yaw: -0.14, hip: 0.0, spY: 0.0 })], [0.95, GUARD]];
  };

  // ---------------------------------------------------------------- Lauds: the low kick, the overhand
  const lowKick = (old) => {
    const at = hitOf(old).rF;
    const c0 = W({ bX: 0.05, bZ: -0.02, bY: -0.14, pitch: 0.04, yaw: -0.36, hip: -0.12, spY: 0.06, rF: [-0.28, -0.24], lF: [0.2, 0.16], lFy: 0.4 });
    const cb = { bX: 0.12, bZ: 0.0, bY: -0.14, pitch: -0.02, roll: -0.04, yaw: -0.24, hip: -0.12, spY: 0.24, lF: [0.18, 0.12], lFy: 0.7, lK: [0.45, 0, 0.9], rH: [-0.04, -0.06, 0.3], lH: [0.0, 0.0, 0.36] };
    const ch = chamber(W(cb), -1, at, { kind: 'round', up: 0.5, fold: 1.15, out: 0.55 }), c = W({ ...cb, rF: ch.foot, rK: ch.knee });
    const h = W({ bX: 0.14, bZ: -0.15, bY: -0.14, pitch: -0.2, roll: -0.1, yaw: 0.34, hip: 0.4, spY: -0.34, spX: 0.12, rF: add(at, [0, 0, 0.02]), rK: [0.1, 0.45, 0.85], lF: [0.18, 0.12], lFy: 1.05, lK: [0.6, 0, 0.8], rHc: [-0.2, -0.26, -0.04], rPc: [-0.8, -0.2, -0.6], lH: [0.0, 0.0, 0.34] });
    const o = W({ ...h, hdY: undefined, hdX: undefined, yaw: 0.42, hip: 0.44, bZ: -0.12, rF: add(at, [0.1, 0.02, -0.03]), hand: 'fist' });
    const cf = { ...cb, yaw: 0.2, hip: 0.2, spY: -0.1, roll: -0.04 }, fo = chamber(W(cf), -1, at, { kind: 'push', up: 0.35, fold: 1.1 }), e = W({ ...cf, rF: fo.foot, rK: fo.knee });
    // (the hip turns over, then the shin is whipped open)
    const whip = (x) => { const a = S(x / 0.75), f = S((x - 0.25) / 0.85) / S(0.75 / 0.85), q = part(c, h, 'R', { hips: a, chest: S(x), hand: S(x), off: S(x) }); return { ...q, rF: ch.foot.map((v, i) => v + (at[i] - v) * f + (i === 1 ? 0.04 * Math.sin(Math.PI * f) : 0)), rK: ch.knee.map((v, i) => v + (h.rK[i] - v) * a) }; };
    return [[0.3, { ...c0, gather: true }], [0.66, c], ...[0.22, 0.45, 0.68, 0.86].map((x) => [0.66 + 0.34 * x, whip(x)]), [1, { ...h, e: 'l' }], [1.25, { ...o, e: 'o' }], [1.9, e]];
  };
  const overhand = (old) => {
    const at = add(handAt(hitOf(old), 'R'), [-0.02, 0, 0.02]);
    const coil = (k) => W({ bX: -0.05, bZ: -0.07 - 0.05 * k, bY: -0.15 - 0.03 * k, pitch: -0.03, yaw: -0.52 - 0.12 * k, hip: -0.16, spY: -0.18, spX: -0.04 * k, spZ: 0.08, rHc: [-0.12, 0.3, -0.06 - 0.06 * k], rPc: [-0.85, 0.2, -0.4], atL: [0.03, 1.28, 0.56], lP: [0.45, -0.9, 0], rF: [-0.32, -0.28], rFy: -0.7, lF: [0.23, 0.26], lFy: 0.2 });
    const h = hitR(at, { bY: -0.25, pitch: 0.2, spX: 0.08, spZ: -0.06, az: 0.1, r: [-0.2, -0.5], l: [0.13, 0.32], hand: { palm: 0.9 } }), c = coil(1);
    // (over the top: the elbow comes by his ear before the hand falls)
    const over = (q, x) => ({ ...q, rH: [q.rH[0], q.rH[1] + 0.16 * Math.sin(Math.PI * S(x)), q.rH[2] + 0.05 * Math.sin(Math.PI * x)] });
    const o = W({ ...h, hdY: undefined, hdX: undefined, bZ: h.bZ + 0.04, pitch: 0.28, spY: 0.26, rH: add(h.rH, [0.06, -0.2, -0.03]), hand: { palm: 0.8 } });
    return throwKeys({ s: 'R', c0: coil(0.4), c, h, o, e: { ...o, rH: add(o.rH, [0.02, -0.06, -0.1]) }, cock: 0.77, at0: 0.36, over: 1.55, first: false, how: { via: over } });
  };

  // ---------------------------------------------------------------- the disguise's weapons: the arm blade, the chain
  /** The slash: the arm out behind his right side, all of him unwinding, the blade level through the hero and on to his left. */
  const slash = (old) => {
    const at = add(handAt(hitOf(old), 'R'), [-0.03, 0, 0.02]);
    const coil = (k) => W({ bX: -0.05, bZ: -0.08 - 0.05 * k, bY: -0.17 - 0.05 * k, pitch: 0.07, yaw: -0.5 - 0.16 * k, hip: -0.18, spY: -0.2 - 0.1 * k, rHc: [-0.32, -0.06, 0.08 - 0.12 * k], rPc: [-0.5, -0.5, -0.7], atL: [0.02, 1.2, 0.5], lP: [0.45, -0.9, 0], rF: [-0.33, -0.26], rFy: -0.75, lF: [0.25, 0.3], lFy: 0.1 });
    const h = hitR(at, { az: 0.1, long: 0.52, hand: 'fist', thumb: [-0.5, 0.8, 0], bY: -0.23, yaw: 0.22, hip: 0.2, spY: 0.16, lHc: [0.14, -0.2, 0.04], lPc: [0.7, -0.4, -0.6] }), c = coil(1);
    // (round, not through him: the arm is long all the way)
    const wide = (q, x) => { const v = inChest(q, q.rH), w = Math.sin(Math.PI * S(x)); return { ...q, rH: fromChest(q, [v[0] - 0.12 * w, v[1], v[2] + 0.16 * w]) }; };
    const o = W({ ...h, hdY: undefined, hdX: undefined, yaw: 0.4, hip: 0.26, spY: 0.32, rH: [0.4, -0.05, 0.3], rP: [-0.3, -0.7, 0.5], hand: 'fist' });
    return throwKeys({ s: 'R', c0: coil(0.35), c, h, o, round: true, over: 2, cock: 0.66, at0: 0.32, how: { via: wide } });
  };
  /** The backhand out of it: the arm folded across him, thrown open again. */
  const backhand = (old) => {
    const H = reached(hitOf(old)), at = add(handAt(H, 'R'), [-0.02, -0.02, 0.02]);
    const c = W({ bX: 0.03, bZ: -0.04, bY: -0.22, pitch: 0.08, yaw: 0.42, hip: 0.24, spY: 0.32, rH: [0.38, -0.04, 0.18], rP: [-0.2, -0.75, 0.6], lHc: [0.1, -0.24, 0.08], lPc: [0.7, -0.4, -0.6], rF: [-0.2, -0.3], rFy: 0.1, lF: [0.26, 0.24], lFy: 0.5 });
    const h = hitR(at, { az: 0.2, long: 0.52, hand: 'fist', thumb: [0.4, 0.9, 0], bY: -0.18, yaw: 0.04, hip: 0.08, spY: 0.08, rP: [-0.5, -0.85, 0], atL: add(handAt(H, 'L'), [0.01, -0.01, -0.12]), lP: [0.7, -0.6, -0.2], r: [-0.24, -0.44], l: [0.16, 0.3], rFy: -0.3, lFy: 0.2 });
    const o = W({ ...h, hdY: undefined, hdX: undefined, yaw: -0.34, hip: -0.12, spY: -0.2, rH: [-0.42, -0.02, 0.24], rP: [-0.4, -0.8, -0.3], rFy: -0.55, lHc: [0.02, -0.14, 0.2], lPc: [0.7, -0.5, -0.4], hand: 'fist' });
    const wide = (q, x) => { const v = inChest(q, q.rH), w = Math.sin(Math.PI * S(x)); return { ...q, rH: fromChest(q, [v[0], v[1], v[2] + 0.1 * w]) }; };
    return throwKeys({ s: 'R', c0: null, c, h, o, round: true, over: 2, cock: 0.64, first: false, how: { via: wide } });
  };
  /** The lash: the hand back by his ear, the elbow leads, then the forearm and the chain. */
  const lash = (old) => {
    const at = add(handAt(hitOf(old), 'R'), [-0.02, 0, 0.01]);
    const coil = (k) => W({ bX: -0.05, bZ: -0.07 - 0.05 * k, bY: -0.15 - 0.04 * k, pitch: -0.02, yaw: -0.5 - 0.16 * k, hip: -0.16, spY: -0.18 - 0.08 * k, spX: -0.05 * k, rHc: [-0.22, 0.2 + 0.08 * k, -0.08 - 0.06 * k], rPc: [-0.85, -0.05, -0.5], atL: [0.03, 1.22, 0.56], lP: [0.45, -0.9, 0], rF: [-0.33, -0.28], rFy: -0.75, lF: [0.24, 0.28], lFy: 0.15 });
    const h = hitR(at, { hand: 'fist', thumb: [0, 1, 0], bY: -0.15, pitch: 0.18, long: 0.52, r: [-0.2, -0.54] }), c = coil(1);
    const over = (q, x) => ({ ...q, rH: [q.rH[0], q.rH[1] + 0.12 * Math.sin(Math.PI * S(x)), q.rH[2]], rP: fromChest(q, [-0.8 + 0.4 * x, -0.05 - 0.6 * S((x - 0.4) / 0.6), -0.5 + 1.3 * Math.sin(Math.PI * S(x) * 0.8)]) });
    const o = W({ ...h, hdY: undefined, hdX: undefined, bZ: h.bZ + 0.03, pitch: 0.24, spY: 0.24, rH: add(h.rH, [0.05, -0.16, -0.02]), hand: 'fist' });
    return throwKeys({ s: 'R', c0: coil(0.35), c, h, o, e: { ...o, rH: add(o.rH, [0, -0.02, -0.12]) }, cock: 0.7, at0: 0.32, over: 1.6, how: { via: over } });
  };
  /** The reel: the chain taken in with his weight, not the arm; then the palm. */
  const reel = (old) => {
    const h = hitR(add(handAt(hitOf(old), 'R'), [-0.02, 0, 0.01])), a = hitR(add(handAt(old[0][1], 'R'), [-0.02, 0, 0.02]), { ...REACH, hand: 'fist' });
    const pull = (k) => coilR(1, { bZ: -0.15 - 0.03 * k, bX: -0.08, bY: -0.24, pitch: -0.02, spX: -0.06, yaw: -0.62, rHc: [-0.06, -0.14, 0.04 - 0.07 * k], lHc: [-0.04, -0.12, 0.26], atL: undefined, lP: [0.5, -0.85, 0], rF: [-0.32, -0.34], lF: [0.24, 0.32] });
    const c0 = pull(0.2), c = pull(1);
    return [[0, a], ...[0.3, 0.6, 0.85].map((x) => [0.52 * x, part(a, c0, 'R', { hips: S(x / 0.8), chest: S((x - 0.05) / 0.9), hand: S((x - 0.12) / 0.95), off: S(x) })]), [0.52, c0], [0.74, c], ...drive(c, h, 'R', 0.74), [1, { ...h, e: 'l' }], [1.35, { ...through(h, 'R'), e: 'o' }], [2, { ...ease(h, 'R'), settle: true }]];
  };

  const moves = {
    benediction: { beats: { 0: palmL, 1: lungeR(0.74, false, PALM, 0.06), 2: pivotL }, recovery: caught },
    genuflect: { beats: { 0: sweep, 1: knee } },
    layHands: { beats: { 0: reach(-0.21) }, recovery: missed },
    layHandsLift: { beats: { 0: lifted } },
    longWalk: { beats: { 0: walk } },
    rebuke: { beats: { 0: elbow } },
    litany: { beats: { 0: palmL, 1: palmR, 2: palmL, 3: palmR, 4: palmL } },
    interdict: { beats: { 0: palmL, 1: gavel } },
    castOut: { beats: { 0: double } },
    penance: { beats: { 0: rising } },
    lauds: { beats: { 0: lowKick, 1: overhand }, recovery: rise },
    anathema: { beats: { 0: elbow, 1: double } },
    sanctus: { beats: { 0: slash, 1: backhand, 2: lungeR(0.78, true, 'fist') }, recovery: caught },
    scourge: { beats: { 0: lash, 1: reach(-0.19) }, recovery: missed },
    scourgeReel: { beats: { 0: reel } },
    requiem: { beats: { 0: elbow, 1: gavel } },
  };
  return { moves, tools: { W, GUARD, PALM, GRASP, hitOf, stand, coilL, coilR, hitL, hitR, through, ease, S, drive, swing, throwKeys, LUNGE, keyAt, rise } };
}
