import { DIM } from '../../player/model.js';
import { P, N, to3 } from '../../player/anim.js';
import { createDuelPoses } from '../duelist/poses.js';
import { GUARDS } from '../ascendant/poses.js';
import { lookOf } from '../duelist/lookSwitch.js';
import { TUNING } from './tuning.js';

// Halcyon's stance and the pose functions built round it (duelist/poses.js: the clip format). He fights
// bare-handed (Tian Lei's way: the hands keyed, the engine's blade channel only turns the right fist)
// and he never stands: between his moves he HOVERS (flight.js holds his root at TUNING.fly.hover). His
// footwork pose is not a gait: the legs hang, one knee drawn up, the toes pointed down; he leans into
// the way he glides and the cape streams; in phase 1 the arms are folded (contempt), from phase 2 the
// fists are down and open (pilot.armsK, flight.js).

const ANK = DIM.ankle;

/** His guard: upright, chin up, the fists low (the clips start from and return to it). */
export const GUARD = Object.freeze({
  ...GUARDS[2],
  bY: -0.02, pitch: -0.04, yaw: -0.12, hdX: -0.06, hdY: 0.1,
  rH: [-0.04, -0.42, 0.12], rP: [-0.9, -0.3, -0.3], lH: [0.04, -0.4, 0.14], lP: [0.9, -0.3, -0.3],
  rF: [-0.12, ANK, -0.04], lF: [0.13, ANK, 0.06],
});

const K = createDuelPoses(GUARD, { breath: { k: 0.8, period: 3.6 } });
export const { duelStance, compileClip, completeBeat, evalClip, duelClip } = K;

/** The arms folded across the chest (phase 1's footwork, the wait). */
export const FOLDED = Object.freeze({ rH: [0.2, -0.12, 0.17], rP: [-0.9, -0.3, -0.4], lH: [-0.2, -0.08, 0.19], lP: [0.9, -0.3, -0.4] });

/** What his footwork is posed round; the body that is drawn has its own (drawnKeys.js). */
const HIS = { K, GUARD, FOLDED };

/**
 * The hover (his footwork): the duelist's footwork pose for the body, then the legs hung under him (one
 * knee drawn up), a lean into the glide (A.player.groundVel in his own axes) and the arms folded by
 * A.player.armsK (1 phase 1, 0 later).
 */
export function hoverLoco(p, A, G = HIS) {
  if (A.player?.touch) return touchLoco(p, A, A.player.touch, G); // (`?halTouch=a|b`)
  G.K.duelLoco(p, A);
  const pl = A.player ?? {};
  const t = A.time ?? 0;
  // the legs: the right knee drawn up, the left hanging straight, the toes pointed
  // (ADR-254, `?halMotion=b`: both hang long under him, the knees soft, the feet a little back; after
  // the lean below, so they trail with it: hoverLegs)
  to3(p, P.rF, -0.1, ANK + 0.34, 0.12, 1);
  to3(p, P.lF, 0.12, ANK - 0.02 + 0.02 * Math.sin(t * 1.3), -0.06, 1);
  to3(p, P.rK, -0.1, 0.4, 1, 1);
  to3(p, P.lK, 0.1, 0, 1, 1);
  p[P.footFlat] = 0.2;
  p[P.rFy] = -0.12;
  p[P.lFy] = 0.1;
  // the lean into the glide: forward / back and to the side, from his velocity in his own axes
  const v = pl.groundVel ?? { x: 0, z: 0 }, yaw = pl.yaw ?? 0;
  const fwd = v.x * Math.sin(yaw) + v.z * Math.cos(yaw), side = v.x * Math.cos(yaw) - v.z * Math.sin(yaw);
  const k = Math.min(1, Math.hypot(fwd, side) / 10);
  p[P.pitch] += Math.max(-0.25, Math.min(0.45, fwd * 0.045)) * (0.4 + 0.6 * k);
  p[P.roll] += Math.max(-0.3, Math.min(0.3, -side * 0.03));
  p[P.bodyY] = -0.02;
  // (ADR-289, `?halRefMove=a`) the brake and the bank: his acceleration in his own axes (pilot.halAcc,
  // halcyon.js; zero with the switch off): slowing, he leans back (the long legs of `?halMotion=b` swing
  // forward with the lean, hoverLegs); in a turn he banks into it
  const ac = pl.halAcc;
  if (ac && (ac.f || ac.s)) {
    p[P.pitch] += Math.max(-0.32, Math.min(0.2, ac.f * 0.022));
    p[P.roll] += Math.max(-0.26, Math.min(0.26, -ac.s * 0.02));
  }
  // the arms folded (phase 1), or down and open
  const f = Math.max(0, Math.min(1, pl.armsK ?? 1));
  if (f > 0) folded(p, f, G);
  // a fast glide: the arms swept back along the body (the flier's line)
  const g = Math.max(0, Math.min(1, (Math.abs(fwd) - 6) / 6)) * (1 - f * 0.5);
  if (g > 0) {
    to3(p, P.rH, -0.1, -0.36, -0.3, g);
    to3(p, P.lH, 0.1, -0.36, -0.3, g);
    p[P.pitch] += 0.25 * g;
  }
  zipFly(p, A);
  // (ADR-289, `?halRefMove=a`: the sheets' hover (01 B7, B8), the right knee drawn up, the left hanging, as above)
  if (lookOf('halMotion', '0') === 'b' && lookOf('halRefMove', 'a') === '0') hoverLegs(p, t);
}

// (zipFly's scratch: the leg channels it blends)
const LEG_CH = [P.rF, P.rF + 1, P.rF + 2, P.lF, P.lF + 1, P.lF + 2, P.rK, P.rK + 1, P.rK + 2, P.lK, P.lK + 1, P.lK + 2, P.footFlat, P.rFy, P.lFy];
const _legs = new Float64Array(LEG_CH.length);

/** (ADR-295, `?halZip=a`) His footwork at super speed flown: in the hover's pose and in the duel stance
 *  between his blows (no clip playing). No allocation. */
function zipFly(p, A) {
  // (ADR-295, `?halZip=a`) at speed he FLIES: pitched along his line, the lead fist out ahead, the other
  // arm along his side, the legs long behind him (the pass's line, moves.js FLY), from `fly.from` m/s
  // forward, all of it by `fly.full`: a flier, not a man gliding upright
  const Z = TUNING.zip;
  if (!Z || lookOf('halZip', 'a') === '0') return;
  // (A.player.halFly: halcyon.js, his speed forward in footwork, eased)
  const z = Math.max(0, Math.min(1, A.player?.halFly ?? 0));
  if (z > 1e-3) {
    p[P.pitch] += Z.fly.pitch * z;
    p[P.hdX] += -0.5 * z;
    to3(p, P.rH, 0.1, 0.42, 0.42, z);
    to3(p, P.rP, -0.8, 0.2, -0.3, z);
    to3(p, P.lH, -0.02, -0.4, -0.2, z);
    to3(p, P.lP, 0.8, -0.5, -0.3, z);
    // the legs long behind him along the body's line (hoverLegs: the trail follows the pitch), by z
    for (let i = 0; i < LEG_CH.length; i++) _legs[i] = p[LEG_CH[i]];
    hoverLegs(p, A.time ?? 0);
    for (let i = 0; i < LEG_CH.length; i++) p[LEG_CH[i]] = _legs[i] + (p[LEG_CH[i]] - _legs[i]) * z;
  }
}

const LEG = DIM.thigh + DIM.shin;
/** (ADR-254, `?halMotion=b`) His legs hung long under the hover: each foot `k` x the leg from its hip,
 *  `trail` rad back from straight down plus the body's lean, the knees soft and pointing forward, the
 *  toes pointed; the left a little longer and further back (no twinning), a slow sway. No allocation. */
function hoverLegs(p, t) {
  const H = TUNING.motion.b.hover, pitch = p[P.pitch], yaw = p[P.yaw];
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // the hip joints: body axes (±hip x, below the pivot) turned by the pitch, then the yaw
  const hy = DIM.pelvis[1] + DIM.hip[1];
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1, x0 = side * DIM.hip[0];
    const y1 = hy * cp, z1 = hy * sp;
    const hx = x0 * cy + z1 * sy + p[P.bodyX], hY = DIM.pivot + p[P.bodyY] + y1, hz = -x0 * sy + z1 * cy + p[P.bodyZ];
    // (a foot is held over his root's floor, anim.js FOOT_FLOOR: a low hip takes its leg further back)
    const d = H.k[i] * LEG, low = Math.acos(Math.min(1, Math.max(-1, (hY - ANK - 0.04) / d)));
    const tr = Math.max(H.trail[i] + pitch, low) + 0.03 * Math.sin(t * 1.1 + i * 1.7);
    const fx = side * 0.03, fz = -Math.sin(tr) * d;
    to3(p, i ? P.lF : P.rF, hx + fx * cy + fz * sy, Math.max(ANK + 0.02, hY - Math.cos(tr) * d), hz - fx * sy + fz * cy, 1);
    to3(p, i ? P.lK : P.rK, side * 0.1, -0.35, 1, 1);
  }
  p[P.footFlat] = 0.05;
  p[P.rFy] = -0.08;
  p[P.lFy] = 0.08;
}

// ---- THE LANDING OUT OF HIS DASH (`?halTouch=a|b`, ADR-hal-touch): touch.js says how far he is through it, this draws it.
const clamp01 = (v) => (v > 0 ? (v < 1 ? v : 1) : 0);
// what the stride does to his body, still in the air (it ran on in a dash at fourteen strides a second)
const STILL = [P.bodyX, P.bodyZ, P.pelvX, P.pelvY, P.pelvZ, P.spZ, P.hdZ];
// how he lands on his left foot (on his right: the mirror): that foot out ahead and down, the other still up behind him;
// then his arms out, the one across from the foot ahead of him in front, the other out behind
const REACH = {
  foot: [0.11, ANK, 0.3], knee: [0.12, 0, 1], other: [-0.1, ANK + 0.24, -0.2], knee2: [-0.12, 0.1, 1], bY: -0.05, bZ: -0.05,
  fore: [-0.16, -0.32, 0.24], foreP: [-0.8, -0.5, -0.4], back: [0.27, -0.27, -0.14], backP: [0.6, -0.3, -0.8],
};
// both feet set, the first ahead ('b'): where he stands until he walks on
const PLANT = { foot: [0.17, ANK, 0.2], other: [-0.18, ANK, -0.24], bY: -0.08 };
const _aloft = new Float64Array(N);

function folded(p, f, G) {
  const F = G.FOLDED;
  to3(p, P.rH, F.rH[0], F.rH[1], F.rH[2], f);
  to3(p, P.rP, F.rP[0], F.rP[1], F.rP[2], f);
  to3(p, P.lH, F.lH[0], F.lH[1], F.lH[2], f);
  to3(p, P.lP, F.lP[0], F.lP[1], F.lP[2], f);
}

/** His pose off the floor: hung under him, long behind him along a dash (as hoverLoco has them), or reaching to land. */
function aloft(p, A, T, fold, G) {
  const GUARD = G.GUARD, z = T.fly, r = T.reach, t = A.time ?? 0, s = T.first ? 1 : -1;
  for (const i of STILL) p[i] = 0;
  p[P.pitch] = GUARD.pitch + T.pitch;
  p[P.roll] = T.roll;
  p[P.yaw] = GUARD.yaw;
  p[P.spX] = GUARD.spX;
  p[P.spY] = GUARD.spY;
  p[P.hdX] = GUARD.hdX - 0.5 * z;
  p[P.hdY] = GUARD.hdY;
  p[P.bodyY] = -0.02 + REACH.bY * r;
  p[P.bodyZ] = REACH.bZ * r;
  to3(p, P.rH, ...GUARD.rH, 1);
  to3(p, P.rP, ...GUARD.rP, 1);
  to3(p, P.lH, ...GUARD.lH, 1);
  to3(p, P.lP, ...GUARD.lP, 1);
  folded(p, fold, G);
  to3(p, P.rH, 0.1, 0.42, 0.42, z);
  to3(p, P.rP, -0.8, 0.2, -0.3, z);
  to3(p, P.lH, -0.02, -0.4, -0.2, z);
  to3(p, P.lP, 0.8, -0.5, -0.3, z);
  to3(p, P.rF, -0.1, ANK + 0.34, 0.12, 1);
  to3(p, P.lF, 0.12, ANK - 0.02 + 0.02 * Math.sin(t * 1.3), -0.06, 1);
  to3(p, P.rK, -0.1, 0.4, 1, 1);
  to3(p, P.lK, 0.1, 0, 1, 1);
  p[P.footFlat] = 0.2;
  p[P.rFf] = p[P.lFf] = 1;
  p[P.rFy] = -0.12;
  p[P.lFy] = 0.1;
  if (z > 1e-3) {
    for (let i = 0; i < LEG_CH.length; i++) _legs[i] = p[LEG_CH[i]];
    hoverLegs(p, t);
    for (let i = 0; i < LEG_CH.length; i++) p[LEG_CH[i]] = _legs[i] + (p[LEG_CH[i]] - _legs[i]) * z;
  }
  if (r > 0) {
    // (each foot along one curve, from where it trailed as he began to brake and at the speed it had)
    const R = REACH, k = T.k, k2 = k * k, k3 = k2 * k, from = 2 * k3 - 3 * k2 + 1, went = (k3 - 2 * k2 + k) * T.T;
    for (let i = 0; i < 2; i++) {
      const to = i === T.first ? R.foot : R.other, f = i ? P.lF : P.rF;
      for (let c = 0; c < 3; c++) p[f + c] = from * T.f0[i * 3 + c] + went * T.v0[i * 3 + c] + (1 - from) * (c ? to[c] : s * to[c]);
    }
    to3(p, s > 0 ? P.lK : P.rK, s * R.knee[0], R.knee[1], R.knee[2], r);
    to3(p, s > 0 ? P.rK : P.lK, s * R.knee2[0], R.knee2[1], R.knee2[2], r);
    p[P.footFlat] += (0.9 - p[P.footFlat]) * r;
    p[s > 0 ? P.rFf : P.lFf] = 1 - 0.7 * r; // (the toe of the one still up hangs)
  }
}

const AGAINST = 1.25; // how far his shoulders turn against his hips' swing (the hero's own, anim.js loco)
/** How far the stride swings his hips to each side (rad): anim.js loco's `pelvY` without its turn to the way he goes. */
function hipSwing(A) {
  const k = clamp01((A.speedS - 1.7) / 2.5), w = A.moveW;
  return (0.12 + 0.08 * k * k * (3 - 2 * k)) * Math.max(-1, Math.min(1, (A.mz + 0.2) / 0.25)) * w * w;
}

/** His footwork with his weight in it (touch.js): on his feet the duelists' stride, in the air the pose above, and what
 *  a landing does to him: his knees give, his trunk folds after them, his arms go out for balance. No allocation. */
function touchLoco(p, A, T, G) {
  const fold = clamp01(A.player.armsK ?? 1), s = T.first ? 1 : -1;
  G.K.duelLoco(p, A);
  // (his arms folded at a walk, phase 1's; at a run they swing with the stride, one against the other)
  const run = clamp01((A.speedS - 3.6) / 2) * A.moveW, cs = Math.cos(2 * Math.PI * A.phase);
  folded(p, fold * (1 - run), G);
  to3(p, P.rH, -0.07, -0.33, 0.08 + 0.15 * cs, run);
  to3(p, P.rP, -0.6, -0.5, -0.7, run);
  to3(p, P.lH, 0.07, -0.33, 0.08 - 0.15 * cs, run);
  to3(p, P.lP, 0.6, -0.5, -0.7, run);
  // the stride swings his hips; the shoulders turn against them and the head stays on the hero, as in the hero's own walk
  // (duelLoco takes its hips and leaves its shoulders: hips, chest and eyes went 20 degrees to and fro as one block; the
  // walk he is drawn with, duelist/walk.js, has both, and turns his hips to the way he goes itself)
  const own = !!A.pieces?.walk, swing = own ? 0 : hipSwing(A) * cs;
  p[P.spY] += AGAINST * swing;
  p[P.hdY] -= (AGAINST - 1) * swing;
  // his hips to the way he goes: what the stride already turns them (its pelvis), the rest his whole body; the chest half
  // way back, the eyes on the hero; each foot in its own lane beside the other
  const T1 = own ? 0 : T.turn;
  if (T1) {
    const more = T1 - A.strafeYaw * A.moveW, c = Math.cos(T1), sn = Math.sin(T1);
    p[P.yaw] += more;
    p[P.spY] -= more * 0.62;
    p[P.hdY] -= more * 0.36;
    for (let i = 0; i < 2; i++) {
      const f = i ? P.lF : P.rF, o = i ? 0.075 : -0.075;
      p[f] += o * (c - 1);
      p[f + 2] -= o * sn;
      p[i ? P.lFy : P.rFy] += T1 * 0.9;
    }
  }
  p[P.pitch] += T.pitch;
  // (the stride banks into a curve as a runner does who faces the way he goes: he faces the hero he goes round)
  p[P.roll] += T.roll + A.bank * A.moveW * (1 - clamp01(A.mz));
  const w = T.plant;
  if (w > 0) {
    to3(p, s > 0 ? P.lF : P.rF, s * PLANT.foot[0], PLANT.foot[1], PLANT.foot[2], w);
    to3(p, s > 0 ? P.rF : P.lF, s * PLANT.other[0], PLANT.other[1], PLANT.other[2], w);
    p[P.bodyY] += PLANT.bY * w;
  }
  if (T.air > 0) {
    for (let i = 0; i < N; i++) _aloft[i] = p[i];
    aloft(_aloft, A, T, fold, G);
    const a = T.air;
    for (let i = 0; i < N; i++) p[i] += (_aloft[i] - p[i]) * a;
  }
  const k = T.arms;
  if (k > 0) {
    const R = REACH, f = s > 0 ? P.rH : P.lH, b = s > 0 ? P.lH : P.rH; // (the pole follows its hand)
    to3(p, f, s * R.fore[0], R.fore[1], R.fore[2], k);
    to3(p, f + 3, s * R.foreP[0], R.foreP[1], R.foreP[2], k);
    to3(p, b, s * R.back[0], R.back[1], R.back[2], k);
    to3(p, b + 3, s * R.backP[0], R.backP[1], R.backP[2], k);
  }
  p[P.bodyY] += T.sink;
  p[P.bodyZ] += 0.3 * T.sink;
  p[P.pitch] += 0.5 * T.fold;
  p[P.spX] += 0.5 * T.fold;
  p[P.hdX] -= 0.6 * T.fold;
  if (T.rel > 0) {
    // (off the floor: each foot from where it stood)
    const e = T.rel * T.rel * (3 - 2 * T.rel), O = T.off;
    to3(p, P.rF, O[0], O[1], O[2], e);
    p[P.rFy] += (O[3] - p[P.rFy]) * e;
    to3(p, P.lF, O[4], O[5], O[6], e);
    p[P.lFy] += (O[7] - p[P.lFy]) * e;
  }
}

/** The duel key: his clips, and between them (footwork in a fight: no clip) the stance, flown at speed. */
export function halDuel(p, A, G = HIS) {
  G.K.POSES.duel(p, A);
  // (ADR-289, `?halRefMove=a`) between his blows the sheets' hover (01 B7, B8): the right knee drawn up,
  // the left hanging, the toes pointed, not a stance planted on the air (A.player.halFoot, eased)
  const h = Math.max(0, Math.min(1, A.player?.halFoot ?? 0));
  if (h > 1e-3) {
    const t = A.time ?? 0;
    to3(p, P.rF, -0.1, ANK + 0.34, 0.12, h);
    to3(p, P.lF, 0.12, ANK - 0.02 + 0.02 * Math.sin(t * 1.3), -0.06, h);
    to3(p, P.rK, -0.1, 0.4, 1, h);
    to3(p, P.lK, 0.1, 0, 1, h);
    p[P.footFlat] += (0.2 - p[P.footFlat]) * h;
    p[P.rFy] += (-0.12 - p[P.rFy]) * h;
    p[P.lFy] += (0.1 - p[P.lFy]) * h;
    // (upright over the drawn-up knee: the stance's lean back read as a plank tipping over)
    p[P.pitch] += 0.1 * h;
  }
  zipFly(p, A);
}

/** The pose table HeroAnimator takes for him. */
export const HAL_POSES = Object.freeze({ loco: hoverLoco, duel: halDuel });
