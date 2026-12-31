import { P, N } from '../../player/anim.js';
import { createDuelPoses } from '../duelist/poses.js';

// HIS POSE SETS FOR THE EYE (drawnKeys.js; `?anatomy=poses`, ADR-boss-anatomy): duelist/poses.js round a guard, with a few fields of
// his own a key may carry beside the shared ones. They live on the clips these sets compile, so nobody else's poses know them:
//
//   dH, dL    [x, y, z]  added to the sword hand / the left hand after everything (body axes): what keeps a hand where the fight has it
//                        while the arm goes on following its blade (drawnFrame.js `keep`)
//   at        m          on the staff: how much nearer the right fist than its place the left one holds (0: a pole's grip)
//   pl        0..1       his steel is in the floor: nothing lifts its point out of it (drawnHands.js `poleAcross`)
//   lD, lN    [x, y, z]  a hand that makes a gesture: where its fingers point, where its palm looks (body axes); `lw` 0..1 how much
//   hand      a name     its shape from this key on (drawnHands.js): 'loose' | 'palm' | 'claw' | 'fist'
//
// Fields are eased as every other is; what a beat does not name goes back to nothing at its ends (completeBeat).

const NONE = { dH: [0, 0, 0], dL: [0, 0, 0], at: 0, pl: 0, lD: [0, 0, 0], lN: [0, 0, 0], lw: 0 };
/** Where each of them is kept while it is compiled and read: a channel of a pose set whose guard is all nothing. */
const AS = { dH: 'rH', dL: 'rP', at: 'two', pl: 'bY', lD: 'rK', lN: 'lK', lw: 'flat' };
const ZERO = createDuelPoses({
  ...Object.fromEntries(['bX', 'bY', 'bZ', 'pitch', 'yaw', 'roll', 'hip', 'hipZ', 'hipX', 'spX', 'spY', 'spZ', 'hdX', 'hdY', 'hdZ', 'two', 'flat', 'rFy', 'lFy'].map((f) => [f, 0])),
  ...Object.fromEntries(['rH', 'rP', 'lH', 'lP', 'swF', 'rK', 'lK', 'rF', 'lF'].map((f) => [f, [0, 0, 0]])), sw: [0, 0],
});
const Q = new Float32Array(N);
const big = (v) => (Array.isArray(v) ? v.some((x) => Math.abs(x) > 1e-5) : Math.abs(v) > 1e-5);

/** The set round `GUARD` (`opt`: createDuelPoses'). */
export function lordSet(GUARD, opt) {
  const base = createDuelPoses(GUARD, opt), D = { ...base };
  D.completeBeat = (keys) => {
    if (!keys.length) return keys;
    const has = new Set(keys.flatMap((k) => Object.keys(k))), last = keys[keys.length - 1];
    base.completeBeat(keys);
    for (const f in NONE) if (!has.has(f)) keys[0][f] = last[f] = NONE[f];
    return keys;
  };
  D.compileClip = (keys, dur, o) => {
    const c = base.compileClip(keys, dur, o);
    c.kit = D;
    c.hands = keys.filter((k) => k?.hand && Number.isFinite(k.t)).sort((a, b) => a.t - b.t).map((k) => [k.t, k.hand]);
    c.own = null;
    const used = Object.keys(NONE).filter((f) => keys.some((k) => k?.[f] !== undefined && big(k[f])));
    if (used.length) {
      const mine = keys.filter((k) => used.some((f) => k?.[f] !== undefined)).map((k) => ({ t: k.t, ...(k.e ? { e: k.e } : {}), ...Object.fromEntries(used.filter((f) => k[f] !== undefined).map((f) => [AS[f], k[f]])) }));
      c.own = ZERO.compileClip(mine, dur, o);
    }
    return c;
  };
  D.evalClip = (p, clip, t, A) => {
    base.evalClip(p, clip, t, A);
    // (the animator he is drawn with: what his hand does is posed after his arm, drawnHands.js)
    const L = A?.pieces ? (A.leftHand ??= { hand: 'loose', at: 0, pl: 0, k: 0, D: [0, 0, 0], N: [0, 0, 0] }) : null;
    if (L) {
      L.hand = 'loose';
      L.at = L.k = L.pl = 0;
      for (const [u, name] of clip?.hands ?? []) if (u <= t + 1e-4) L.hand = name;
    }
    if (!clip?.own) return;
    ZERO.evalClip(Q, clip.own, t, null);
    for (let i = 0; i < 3; i++) {
      p[P.rH + i] += Q[P.rH + i];
      p[P.lH + i] += Q[P.rP + i];
    }
    if (!L) return;
    L.at = Q[P.twoHand];
    L.pl = Q[P.bodyY];
    L.k = Q[P.footFlat];
    for (let i = 0; i < 3; i++) {
      L.D[i] = Q[P.rK + i];
      L.N[i] = Q[P.lK + i];
    }
  };
  D.duelClip = (p, A) => (A.def?.kit?.evalClip ?? D.evalClip)(p, A.def, A.t, A);
  D.POSES = Object.freeze({ loco: D.duelLoco, duel: D.duelClip });
  return D;
}
