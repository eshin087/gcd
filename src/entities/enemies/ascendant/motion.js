import { TELL } from '../../../combat/rules.js';
import { DIM } from '../../player/model.js';
import { lookOf } from '../duelist/lookSwitch.js';
import { LINE, straightOn } from '../duelist/straight.js';
import { TUNING } from './tuning.js';

// The reworked motion of the bare-handed blows (ADR-225), played through the realiser's `keysOf`
// (duelist/realise.js) behind a live look switch, so a beat's gameplay (tell, windup, zone, damage,
// root motion) never moves; only its pose keys do:
//   ?ascMotion=a   Tian Lei (ascendant/moves.js MOTION.ascKeys)
//   ?halMotion=a   Halcyon: these keys and his flier's legs on top (halcyon/motion.js)
// The builders' beats (moves.js punch / kick / elbow / shoulder; melee.js bolt, the aura burst) carry
// `mo` = { fam, kind, left, step, tell, sign? } saying what they were built from; the shared builders
// themselves are unchanged (the Fox and Xin Yi use them and have no keysOf: their blows are as before).
//
// THE HELD WINDUP (the owner, 2026-11-26: every blue and red blow reads from a held pose). A blue
// (parry) or red (perfect-dodge) blow no longer drifts into its coil at u 0.7 and snaps out of it:
// the body is IN the coil by u HELD_AT (0.36 of the windup), a pose of its own that says which blow
// and which answer, held there while it tightens a little (the striking limb drawn a few cm further,
// the weight a little lower: a held pose that still lives), until the cock; the strike from the cock
// is the beat's own (its timing unchanged). Red holds sink deeper and wider than blue ones: a parry's
// blow is chambered high and close, a perfect dodge's is loaded low. A normal blow keeps its keys.
// HELD (below) is each blow's held pose over its coil; a kind not in it holds its own coil.

const B = TELL.BLUE, R = TELL.RED;
const ANK = DIM.ankle;
/** Where in the windup (u) the held pose is reached; never later than 0.2 before the cock. */
export const HELD_AT = 0.36;

/** The held poses, over each blow's coil (right-side authoring: +x his LEFT, hands off the shoulders,
 *  feet model space). Keyed `fam:kind`, a red one `fam:kind:red` first. */
const HELD = {
  // the rear fist dropped low beside the hip, the elbow back, the lead hand up: the chin tucked over it
  'punch:uppercut': { yaw: -0.62, bY: -0.46, pitch: 0.28, hip: -0.16, spY: -0.08, hdX: 0.2, rH: [-0.02, -0.42, 0.04], rP: [-0.9, -0.4, -0.5], lH: [0.0, 0.14, 0.36], lP: [0.8, -0.6, -0.1] },
  // the right palm drawn back to the hip, the lead hand out flat at the target (a sight)
  'punch:palm': { yaw: -0.8, bY: -0.3, pitch: 0.08, hip: -0.16, rH: [-0.02, -0.17, -0.04], rP: [-0.8, -0.5, -0.6], lH: [0.04, 0.08, 0.5], lP: [0.8, -0.6, -0.2] },
  // the red palm (a perilous thrust): sunk deeper and wider, the body wound further round
  'punch:palm:red': { yaw: -0.95, bY: -0.38, pitch: 0.14, hip: -0.2, spY: -0.06, rH: [-0.05, -0.18, -0.1], rP: [-0.8, -0.5, -0.6], lH: [0.06, 0.1, 0.5], lP: [0.8, -0.6, -0.2], lF: [0.3, 0.44], rF: [-0.3, -0.38], rK: [-0.6, 0, 0.8], lK: [0.6, 0, 0.8], lFy: 0.3, rFy: -0.6 },
  // the rear fist cocked back by the ear, the elbow up, the lead arm out to aim it
  'punch:cross': { yaw: -0.84, bY: -0.22, pitch: 0.04, hip: -0.16, rH: [-0.02, 0.13, 0.0], rP: [-0.85, 0.3, -0.45], lH: [-0.02, 0.1, 0.46], lP: [0.8, -0.5, -0.2] },
  // the arm folded across the chest, the shoulder turned in to show his back
  'punch:backfist': { yaw: 0.8, bY: -0.22, hip: 0.14, rH: [0.36, 0.1, 0.12], rP: [-0.5, 0.3, 0.6], lH: [0.02, 0.02, 0.26] },
  // both fists high over the head, the back arched: the whole body a drawn bow
  'punch:hammer': { bY: -0.02, pitch: -0.22, spX: -0.14, hdX: -0.12, rH: [0.14, 0.58, -0.02], lH: [-0.14, 0.58, -0.02], rP: [-0.7, 0.6, -0.4], lP: [0.7, 0.6, -0.4] },
  // the crane: the kicking knee chambered high and across, the body leaning away, a hand out for balance
  'kick:round': { yaw: 0.55, bY: -0.12, roll: -0.14, rF: [-0.32, 0.62, 0.06], rK: [-0.6, 0.8, 0.4], rH: [0.14, 0.12, 0.2], lH: [0.24, 0.14, 0.24] },
  // the leg held straight up at the top, the arms opened for balance
  'kick:axe': { bY: -0.04, pitch: -0.26, spX: -0.1, rH: [-0.16, 0.2, 0.2], lH: [0.24, 0.22, 0.22] },
  // turned side-on, the heel chambered high and tight
  'kick:side': { yaw: 1.1, roll: -0.16, bY: -0.16, rF: [0.0, 0.56, 0.06], rK: [-0.7, 0.4, 0.5], rH: [0.1, 0.12, 0.22], lH: [0.06, 0.08, 0.22] },
  // the bolt: the right hand raised high by the ear, two fingers up, the lead hand aimed
  bolt: { yaw: -0.7, bY: -0.2, rH: [-0.12, 0.42, 0.0], rP: [-0.7, 0.5, -0.4], lH: [-0.04, 0.08, 0.5] },
  // the burst: crouched lower, the fists pressed down at the hips, the head bowed
  burst: { bY: -0.46, pitch: 0.2, hdX: 0.3, rH: [-0.06, -0.44, -0.02], lH: [0.06, -0.44, -0.02] },
};

/** A hand drawn `k` m further back from where it strikes (the held pose tightening). */
function drawn(h, hit, k) {
  if (!Array.isArray(h) || !Array.isArray(hit)) return h;
  const dx = h[0] - hit[0], dy = h[1] - hit[1], dz = h[2] - hit[2], n = Math.hypot(dx, dy, dz) || 1;
  return [h[0] + (dx / n) * k, h[1] + (dy / n) * k, h[2] + (dz / n) * k];
}

/**
 * The motion's keys for the builders. `X` (moves.js X), the builders' own tables (PUNCH, KICK, ELBOW,
 * SHOULDER: { coil, hit, pre? }), moves.js stepMid (a key between two poses, a moving foot lifted) and
 * melee.js signKeys (a strike re-keyed out of THE SIGN). Returns { keysFor(beat), ascKeys(beat) }.
 */
export function makeMotion({ X, PUNCH, KICK, ELBOW, SHOULDER, stepMid, signKeys }) {
  const { F, mirror, follow } = X;
  const cache = new WeakMap();

  /** The keys of a held-windup strike (see the header). */
  function heldKeys({ coil, held, hit, pre = null, cock, left, tight = 0.045, sink = 0.025 }) {
    const m = left ? mirror : (p) => p;
    const at = Math.min(HELD_AT, cock - 0.2);
    const H = { ...coil, ...held };
    // tightening through the hold: the hands drawn further from their strike, the weight lower
    const T = { ...H, bY: (H.bY ?? -0.16) - sink, rH: drawn(H.rH, hit.rH, tight), lH: drawn(H.lH, hit.lH, tight) };
    const c = F(m(T)), h = F(m(hit)), fo = F(m(follow(hit)));
    const keys = [];
    if (pre) keys.push([at * 0.5, F(m(pre))]);
    keys.push([at, { ...F(m(H)), e: 'o' }]);
    keys.push([cock, c]);
    keys.push([cock + (1 - cock) * 0.5, { ...stepMid(c, h, 0.25), e: 'i' }]);
    keys.push([1.0, { ...h, e: 'l' }]);
    keys.push([1.6, { ...fo, e: 'o' }]);
    keys.push([2.0, fo]);
    return keys;
  }

  /** The source a builder's beat was made from: { coil, hit, pre } or null. */
  function source(mo) {
    switch (mo.fam) {
      case 'punch': return PUNCH[mo.kind] ?? null;
      case 'kick': return mo.kind === 'sweep' ? null : KICK[mo.kind] ?? null;
      case 'elbow': return ELBOW;
      case 'shoulder': return SHOULDER;
      case 'bolt':
      case 'burst': return mo.coil && mo.hit ? { coil: mo.coil, hit: mo.hit } : null;
      default: return null;
    }
  }

  /** The reworked keys of a beat (null: its own keys). Cached per beat. */
  function keysFor(beat) {
    if (!beat?.mo) return null;
    if (cache.has(beat)) return cache.get(beat);
    let keys = null;
    const mo = beat.mo;
    // (the blows that ask for a parry or a perfect dodge; a stepped string blow keeps its own: its feet
    // walk the string)
    if ((mo.tell === B || mo.tell === R) && !mo.step) {
      const src = source(mo);
      if (src) {
        const key = mo.kind ? `${mo.fam}:${mo.kind}` : mo.fam;
        const held = (mo.tell === R ? HELD[`${key}:red`] : null) ?? HELD[key] ?? {};
        const red = mo.tell === R;
        keys = heldKeys({ coil: src.coil, held, hit: src.hit, pre: src.pre ?? null, cock: beat.cock ?? 0.7, left: !!mo.left, tight: red ? 0.06 : 0.045, sink: red ? 0.04 : 0.025 });
        if (mo.sign) keys = signKeys(X, { keys, cock: beat.cock ?? 0.76 });
      }
    }
    cache.set(beat, keys);
    return keys;
  }

  const cacheS = new WeakMap();
  /** `?straight=a` (duelist/straight.js): the Snap Jab's keys with the fist on one line, out and back. */
  function straightKeysFor(beat) {
    if (!cacheS.has(beat)) cacheS.set(beat, straightJab(limbKeysFor(beat)));
    return cacheS.get(beat);
  }

  const cacheB = new WeakMap();
  /** The straight-limb pass's keys of a beat (null: the beat's own): `a`'s keys, the limbs then made straight. */
  function limbKeysFor(beat) {
    if (!beat?.mo) return null;
    if (cacheB.has(beat)) return cacheB.get(beat);
    const base = keysFor(beat) ?? beat.keys;
    const keys = Array.isArray(base) ? straightLimbs(beat, base) : null;
    cacheB.set(beat, keys);
    return keys;
  }

  return {
    keysFor,
    limbKeysFor,
    /** Tian Lei's realiser hook: his reworked keys under `?ascMotion=a`, and the straight limbs on top under `b`. */
    ascKeys: (beat) => {
      const m = lookOf('ascMotion', '0');
      if (m === 'b' && beat.snap && beat.mo?.kind === 'jab' && straightOn()) return straightKeysFor(beat);
      return m === '0' ? null : m === 'b' ? limbKeysFor(beat) : keysFor(beat);
    },
  };
}

// ---------------------------------------------------------------- the straight limbs (ADR-248, `?ascMotion=b`)
// What the audit measured on `a` (asc.mjs AUDIT): every straight punch landed with the elbow at 141 - 155 deg
// and its fist a fifth of a metre ACROSS his centre line (the jab at x -0.24, the cross at +0.17 in his own
// frame: the cross's sideways line), every roundhouse with the knee at ~100 deg, a front or side kick at
// ~150 deg, the sweep's leg folded at ~96 deg. Under `b`, at each blow's contact key (and the keys after it, by
// the same amount, so the follow-through keeps its draw-back):
//   - a STRAIGHT blow (jab, cross, palm, double, the back-fist (it landed 0.6 m off to his right), the bolt): the striking hand's target put on the line from
//     its shoulder to a point on his centre line `aim.z` m ahead (the double palms `aim.half` either side),
//     `armReach` x the arm's length out along it, so the soft reach (TUNING.limbs.armSoft, ascendant.js)
//     lands the arm long and in one line; its own height kept;
//   - a KICK (front, side, round, flying, the sweep along the floor; the axe's leg held up at the top): the
//     striking foot `legReach` x the leg from its hip along the key's own line (never under the ankle), and
//     the animator's kickStretch / legSoft land the leg straight.
// Hooks, uppercuts, hammers, elbows, knees, the shoulder: their bend is the blow; untouched.
const L_ARM = DIM.upperArm + DIM.foreArm, L_LEG = DIM.thigh + DIM.shin;
const STRAIGHT = new Set(['jab', 'cross', 'palm', 'double', 'backfist']);
const KICKS = new Set(['front', 'side', 'round', 'flying', 'sweep', 'axe']);
/** A point of pose p round his waist pivot (strikes.js toModel's turn: roll, pitch, then the turn `ya`). */
function bodyPoint(p, x0, y0, ya) {
  const pi = p.pitch ?? 0, ro = p.roll ?? 0;
  const x = x0 * Math.cos(ro) - y0 * Math.sin(ro), y = x0 * Math.sin(ro) + y0 * Math.cos(ro), z = 0;
  const y1 = y * Math.cos(pi) - z * Math.sin(pi), z1 = y * Math.sin(pi) + z * Math.cos(pi);
  return [x * Math.cos(ya) + z1 * Math.sin(ya) + (p.bX ?? 0), y1 + DIM.pivot + (p.bY ?? 0), -x * Math.sin(ya) + z1 * Math.cos(ya) + (p.bZ ?? 0)];
}
/** The hip joint (s +1 his left), and the shoulder (the chest's turn: the hips' yaw and the spine's). */
export const hipOf = (p, s) => bodyPoint(p, s * DIM.hip[0], DIM.pelvis[1] + DIM.hip[1], p.yaw ?? 0);
const shoulderOf = (p, s) => bodyPoint(p, s * DIM.shoulder[0], DIM.spine[1] + DIM.chest[1] + DIM.shoulder[1], (p.yaw ?? 0) + (p.spY ?? 0));
/** A hand offset `o` (the chest's frame) re-aimed: through the shoulder at the point (tx, tz) of his own
 *  frame, `len` m long, its height kept. */
function aimHand(p, s, o, tx, tz, len) {
  const S = shoulderOf(p, s), th = (p.yaw ?? 0) + (p.spY ?? 0), c = Math.cos(th), n = Math.sin(th);
  let dx = tx - S[0], dz = tz - S[2];
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;
  const h = Math.hypot(o[0], o[2]), y = o[1], k = len / (Math.hypot(h, y) || 1);
  const xr = dx * h * k, zr = dz * h * k;
  // (his frame to the chest's: the inverse of x' = x cos + z sin, z' = -x sin + z cos)
  return [xr * c - zr * n, y * k, xr * n + zr * c];
}
/** The hand offset (the chest's frame) that puts the fist of side `s` of pose p at (x, z) of his own frame, `up` m over
 *  its shoulder. */
function handTo(p, s, x, up, z) {
  const S = shoulderOf(p, s), th = (p.yaw ?? 0) + (p.spY ?? 0), c = Math.cos(th), n = Math.sin(th), dx = x - S[0], dz = z - S[2];
  return [dx * c - dz * n, up, dx * n + dz * c];
}
/** The lead jab's keys (the left fist) with the fist on his centre line at every key but the contact's own. */
function straightJab(keys) {
  if (!Array.isArray(keys)) return keys;
  return keys.map(([u, p]) => {
    const at = LINE.jab.find(([v]) => Math.abs(v - u) < 1e-6);
    const q = { ...p, lP: [...LINE.elbow] };
    if (at) q.lH = handTo(p, 1, 0, at[1], at[2]);
    return [u, q];
  });
}
/** A foot `f` of pose p carried out to `want` m from its hip along the same line (along the floor when the
 *  line would go under it). A foot near the hip (a tuck) is left. */
function longFoot(p, f, want) {
  const v = p[f];
  if (!Array.isArray(v) || v.length !== 3) return v;
  const h = hipOf(p, f === 'lF' ? 1 : -1), d = [v[0] - h[0], v[1] - h[1], v[2] - h[2]], l = Math.hypot(...d);
  if (!(l > 0.45 * L_LEG) || l >= want) return v;
  const k = want / l;
  let y = h[1] + d[1] * k, hz = k;
  if (y < ANK) {
    y = ANK;
    const dy = y - h[1], hd = Math.hypot(d[0], d[2]);
    hz = hd > 1e-3 ? Math.sqrt(Math.max(0, want * want - dy * dy)) / hd : k;
  }
  return [h[0] + d[0] * hz, y, h[2] + d[2] * hz];
}
const sub = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b) => a.map((x, i) => x + b[i]);
/** The blows the pass makes straight (tests: asc LIMBS). */
export const LIMBS = Object.freeze({ STRAIGHT, KICKS, L_ARM, L_LEG });
/**
 * A beat's keys with straight limbs (see above). `keys`: [u, pose][] as realised (mirrored already: the
 * striking limb is `beat.part`). The contact key is the one at u 1; the keys after it move with it.
 */
export function straightLimbs(beat, keys) {
  const T = TUNING.limbs, mo = beat.mo ?? {};
  const part = beat.part ?? 'fistR';
  const straight = (mo.fam === 'punch' && STRAIGHT.has(mo.kind)) || mo.fam === 'bolt';
  const kick = mo.fam === 'kick' && KICKS.has(mo.kind);
  if (!straight && !kick) return keys;
  const hit = keys.find(([u]) => Math.abs(u - 1) < 1e-6)?.[1];
  if (!hit) return keys;
  const out = keys.map(([u, p]) => [u, p]);
  if (straight) {
    const dbl = part === 'palms' && mo.kind === 'double';
    const sides = dbl ? [['rH', -1], ['lH', 1]] : part === 'fistL' ? [['lH', 1]] : [['rH', -1]];
    for (const [h, s] of sides) {
      const o = hit[h];
      if (!Array.isArray(o)) continue;
      const n = aimHand(hit, s, o, dbl ? s * T.aim.half : 0, T.aim.z, T.armReach * L_ARM), d = sub(n, o);
      // (the contact key and every key after it: the follow-through keeps its own draw-back)
      for (const k of out) if (k[0] >= 1 - 1e-6 && Array.isArray(k[1][h])) k[1] = { ...k[1], [h]: add(k[1][h], d) };
    }
    // the longer arm reaches further: the body's lunge into the blow is `lungeCut` m shorter, so the fist stops
    // at the hero's body (the long arm put it 0.37 m into his 0.45 m circle)
    for (const k of out) if (k[0] >= 1 - 1e-6 && Number.isFinite(k[1].bZ)) k[1] = { ...k[1], bZ: k[1].bZ - T.lungeCut };
  }
  if (kick) {
    const f = part === 'footL' ? 'lF' : 'rF', want = (mo.kind === 'sweep' ? T.sweepReach : T.legReach) * L_LEG;
    const sweep = mo.kind === 'sweep', cock = beat.cock ?? 0.62;
    if (sweep) {
      dropStance(out, hit, cock, f);
      sweepTurn(out, hit);
    }
    for (const k of out) {
      const [u, p] = k;
      const v = p[f];
      if (!Array.isArray(v) || v.length !== 3) continue;
      // (the contact; the sweep's leg from the drop through its turn along the floor; the axe's leg held up
      // over his head)
      const at = sweep ? u >= cock - 1e-6 && u <= 2.01 : mo.kind === 'axe' ? u < 1 && v[1] > hipOf(p, 1)[1] + 0.2 : Math.abs(u - 1) < 1e-6;
      if (!at) continue;
      const q = longFoot(p, f, want);
      // (the sweep skims the floor `sweepSkim` m up: a foot keyed ON the floor is a planted one to the feet's
      // planner, held in the world against his turn and stepped, the leg folding at the contact)
      k[1] = { ...p, [f]: sweep && Array.isArray(q) ? [q[0], Math.max(q[1], ANK + T.sweepSkim), q[2]] : q };
    }
    // the sweep: he turns ON his planted foot (it stood 0.16 m off his pivot, so it went round a metre of
    // floor with him: sliding feet); it sits `sweepPivot` m from his root, its own side kept
    if (sweep) {
      const g = f === 'rF' ? 'lF' : 'rF', kn = f === 'rF' ? 'rK' : 'lK', s = f === 'rF' ? -1 : 1;
      for (const k of out) {
        // (the sweeping knee points up and out through the drop and the turn: the leg is long the whole way)
        if (k[0] >= cock * 0.5 - 1e-6) k[1] = { ...k[1], [kn]: [s * T.sweepKnee[0], T.sweepKnee[1], T.sweepKnee[2]] };
        const v = k[1][g];
        if (!Array.isArray(v)) continue;
        const z = v.length === 3 ? v[2] : v[1], r = Math.hypot(v[0], z) || 1, q = Math.min(1, T.sweepPivot / r);
        k[1] = { ...k[1], [g]: v.length === 3 ? [v[0] * q, v[1], z * q] : [v[0] * q, z * q] };
      }
    }
  }
  return out;
}

/** The sweep's close-in, done by this u of its windup under `b` (brain.js `closeBy`, read live): he stands
 *  for the drop and turns on a planted foot (the root still sliding in under him dragged the foot 0.5 m and
 *  flipped its knee mid-turn). */
export const sweepCloseBy = () => (lookOf('ascMotion', '0') === 'b' ? TUNING.limbs.sweepClose : null);
/**
 * The sweep's turn re-keyed every 60 deg (keys 120 deg apart let the spline cut the corners: the sweeping foot
 * came 0.4 m in toward him between keys and the leg folded mid-turn, the knee jolting): from the contact key
 * (`hit`) round one full turn, the body and the feet turned together, linear between keys; the reset key
 * after u 2 is kept.
 */
function sweepTurn(out, hit) {
  const sg = Math.sign(hit.yaw ?? 1) || 1, n = 6;
  const keep = out.filter(([u]) => u < 1 + 1e-6 || u > 2 + 1e-6);
  const turn = [];
  for (let j = 1; j <= n; j++) {
    const a = (-sg * Math.PI * 2 * j) / n, o = { ...hit, yaw: (hit.yaw ?? 0) + a, e: 'l' };
    for (const g of ['rF', 'lF']) {
      const v = hit[g];
      if (!Array.isArray(v)) continue;
      const z = v.length === 3 ? v[2] : v[1], q = rotXZ(v[0], z, a);
      o[g] = [q[0], v.length === 3 ? v[1] : ANK, q[1]];
    }
    turn.push([1 + j / n, o]);
  }
  out.length = 0;
  out.push(...[...keep, ...turn].sort((x, y) => x[0] - y[0]));
}
const rotXZ = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
/**
 * The sweep's windup as a DROP STANCE (in place of the tuck: the sweeping foot drawn in under his hip
 * folded the leg so tight its knee had no side, and it flipped twice, 0.4 - 0.8 m in a frame): he sinks
 * onto the planted leg, the sweeping leg slid out long along the floor, wound `sweepWind` rad back the way
 * it will go, the hands down before him. The keys at or before the cock become it, built from the contact
 * key (`hit`, already mirrored for a left sweep) by turning its body and its feet back.
 */
function dropStance(out, hit, cock, f) {
  const T = TUNING.limbs, sg = Math.sign(hit.yaw ?? 1) || 1, a = sg * T.sweepWind;
  const turned = (p, k, sink, pitch) => {
    const o = { ...p, yaw: (p.yaw ?? 0) + a * k, bY: sink, pitch };
    for (const g of ['rF', 'lF']) {
      const v = p[g];
      if (!Array.isArray(v)) continue;
      const z = v.length === 3 ? v[2] : v[1], q = rotXZ(v[0], z, a * k);
      o[g] = g === f ? [q[0] * (0.55 + 0.45 * k), ANK, q[1] * (0.55 + 0.45 * k)] : [q[0], ANK, q[1]];
    }
    return o;
  };
  const drop = { ...turned(hit, 1, T.sweepDrop[0], T.sweepDrop[1]), e: 'o' };
  const pre = turned(hit, 0.6, T.sweepDrop[0] * 0.6, T.sweepDrop[1] * 0.5);
  const keep = out.filter(([u]) => u > cock + 1e-6);
  out.length = 0;
  out.push([cock * 0.5, pre], [cock, drop], ...keep);
}

// ---------------------------------------------------------------- the snap blows (ADR-225)
// A SNAP is a normal (white) blow with a short windup (TUNING.snap: ~0.3 s, unscaled by form or phase),
// thrown from the guard he stands in: its keys move only the striking arm and the hips that drive it, so
// every field it does not key is his stance's (duelist/poses.js completeBeat) and the blow reads from
// the stance itself, not from a wind-up. The coil at u 0.5 is a few centimetres of draw and a shoulder
// loading; the strike eases in from there. Its fairness: white (block or parry), little damage, short
// range (he does not lunge for it), and the flash still comes after the tell (tests DATA).
const hd = (p, yaw0 = -0.42) => ({ ...p, hdY: p.hdY ?? -((p.yaw ?? yaw0) + (p.spY ?? 0)) * 0.82 });
/** The keys of each snap (right-side authoring as the builders'; the lead hand is the LEFT). */
export const SNAP_KEYS = Object.freeze({
  // the lead hand straight out from the guard
  jab: [
    [0.5, hd({ lH: [0.02, 0.05, 0.27], yaw: -0.5, bY: -0.17 })],
    [0.75, hd({ lH: [0.0, 0.05, 0.42], yaw: -0.6, bZ: 0.04, e: 'i' })],
    [1.0, hd({ lH: [-0.04, 0.03, 0.56], lP: [0.8, -0.3, -0.4], yaw: -0.72, bZ: 0.1, bY: -0.2, pitch: 0.08, spY: -0.1, e: 'l' })],
    [1.6, hd({ lH: [-0.02, 0.05, 0.42], lP: [0.8, -0.5, -0.25], yaw: -0.6, bZ: 0.06, e: 'o' })],
    [2.0, hd({ lH: [0.0, 0.07, 0.34], yaw: -0.5, bZ: 0.02 })],
  ],
  // the rear fist turned over short and level, the hips snapping round behind it
  hook: [
    [0.5, hd({ rH: [-0.16, 0.06, 0.16], rP: [-0.9, 0.1, -0.3], yaw: -0.58, hip: -0.12 })],
    [0.75, hd({ rH: [0.0, 0.06, 0.34], rP: [-0.8, 0.4, 0.0], yaw: -0.1, hip: 0.04, e: 'i' })],
    [1.0, hd({ rH: [0.26, 0.04, 0.42], rP: [-0.6, 0.5, 0.2], yaw: 0.5, hip: 0.2, spY: 0.1, bZ: 0.08, roll: -0.05, e: 'l' })],
    [1.6, hd({ rH: [0.16, 0.05, 0.3], rP: [-0.7, 0.2, -0.1], yaw: 0.25, hip: 0.1, bZ: 0.05, e: 'o' })],
    [2.0, hd({ rH: [0.12, 0.06, 0.24], yaw: -0.2 })],
  ],
  // the back of the right hand flicked out across him (Halcyon's contempt: barely a blow)
  flick: [
    [0.5, hd({ rH: [0.2, -0.16, 0.16], rP: [-0.6, 0.1, 0.5], yaw: 0.3 })],
    [0.75, hd({ rH: [0.0, -0.1, 0.34], rP: [-0.8, 0.2, 0.1], yaw: 0.0, e: 'i' })],
    [1.0, hd({ rH: [-0.24, -0.1, 0.5], rP: [-0.9, 0.2, -0.2], yaw: -0.5, bZ: 0.06, pitch: 0.06, e: 'l' })],
    [1.6, hd({ rH: [-0.2, -0.1, 0.36], rP: [-0.9, -0.1, -0.3], yaw: -0.35, e: 'o' })],
    [2.0, hd({ rH: [-0.08, -0.3, 0.16], yaw: -0.15 })],
  ],
});

/** The switch's options (the Lab's LOOKS row). */
export const MOTION_OPTS = Object.freeze(['0', 'a', 'b']);
/** (ANK for the flier's legs: halcyon/motion.js) */
export { ANK };
