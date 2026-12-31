import * as THREE from 'three';
import { P, N, to3 } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, lerp, smoothstep, wrapAngle } from '../../../core/math.js';
import { createDuelPoses } from '../duelist/poses.js';
import { mix } from '../duelist/drawnParts.js';
import { GUARD, POCKETS } from './poses.js';

// BAI WUJI AS HE IS DRAWN (`?anatomy=poses`; duelist/twin.js, ADR-boss-anatomy): his own keys for the eye. The fight is read off
// moves/*.js; what stands here plays on the same clock, and what strikes is where it was at every contact.
//
//   the stand     he stood in a small squat with his hips behind his feet and his elbows out like wings. He stands on his left leg
//                 now, that hip out over it, the other foot half a shoe ahead; the elbows hang behind his pockets

const ANK = DIM.ankle;
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

/** The hands in the coat's pockets, the elbows back beside the ribs (standing; in a move they go with his hips: `pocket`). */
const IN = Object.freeze({ rH: [0.02, -0.5, 0.05], rP: [-0.55, -0.1, -0.85], lH: [-0.1, -0.5, 0.05], lP: [0.55, -0.1, -0.85], sw: POCKETS.sw });
/** A pocket, from his pelvis joint (m: out to its side, up, ahead): the hand is down at the top of the thigh. */
const POCKET = [0.128, -0.02, 0.066];
/** Out of them, hanging: a long arm, the elbow behind it. */
const OUT = Object.freeze({ rH: [-0.03, -0.535, 0.06], rP: [-0.45, -0.1, -0.9], lH: [0.03, -0.53, 0.07], lP: [0.45, -0.1, -0.9], sw: POCKETS.sw });

export const GUARD_D = Object.freeze({
  ...GUARD, ...IN,
  bX: 0.035, bY: 0.006, bZ: 0.055, hipZ: 0.11, spZ: -0.14,
  rF: [-0.17, ANK, 0.11], lF: [0.1, ANK, 0.035], rFy: -0.42, lFy: 0.12,
});

const K = createDuelPoses(GUARD_D, { breath: { k: 0.6, period: 4.2 }, run: { hand: IN.rH, pole: IN.rP, blade: IN.sw, flat: [0, 0, 1] } });

// ---------------------------------------------------------------- his hands, where the phase keeps them
const _qp = new THREE.Quaternion(), _qs = new THREE.Quaternion(), _e = new THREE.Euler(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** The hand of side `r` (his right) in its pocket, `k` of the way from where the pose has it: a hand in a pocket is on his hips, so
 *  it goes with them however his chest turns over them. */
function pocket(p, r, k) {
  if (!(k > 0.001)) return;
  const sd = r ? -1 : 1, i = r ? P.rH : P.lH;
  _qp.setFromEuler(_e.set(p[P.pelvX], p[P.pelvY], p[P.pelvZ]));
  _qs.setFromEuler(_e.set(p[P.spX], p[P.spY], p[P.spZ]));
  // from the shoulder to it, body axes
  _a.set(sd * DIM.shoulder[0], DIM.chest[1] + DIM.shoulder[1], 0).applyQuaternion(_qs);
  _a.y += DIM.spine[1];
  _b.set(sd * POCKET[0], POCKET[1], POCKET[2]).sub(_a).applyQuaternion(_qp);
  to3(p, i, _b.x, _b.y, _b.z, k);
  to3(p, r ? P.rP : P.lP, ...(r ? IN.rP : IN.lP), k);
}
/** The hand of side `r` (his right) `k` of the way to where `at` has it. */
function handTo(p, r, at, k) {
  if (!(k > 0.001)) return;
  to3(p, r ? P.rH : P.lH, ...(r ? at.rH : at.lH), k);
  to3(p, r ? P.rP : P.lP, ...(r ? at.rP : at.lP), k);
}
/** An arm out of its pocket as he goes, `k` of it: the walk swung its hand about the pocket (that is where his stance has it); it
 *  swings about where it hangs, and at a run (`run`) both arms go against his legs, the elbows by his ribs (`u`: 0 back .. 1 ahead). */
function swings(p, r, k, run, u) {
  if (!(k > 0.001)) return;
  const h = r ? P.rH : P.lH, q = r ? P.rP : P.lP, s = r ? -1 : 1, a = r ? OUT.rH : OUT.lH, b = r ? IN.rH : IN.lH, g = k * (1 - run);
  for (let i = 0; i < 3; i++) p[h + i] += (a[i] - b[i]) * g;
  to3(p, q, ...(r ? OUT.rP : OUT.lP), g);
  to3(p, h, s * lerp(0.05, -0.03, u), lerp(-0.45, -0.3, u), lerp(-0.13, 0.26, u), k * run);
  to3(p, q, s * 0.35, -0.5, -0.85, k * run);
}
/** Phase 1 keeps both hands in, phase 2 the left (as his blows do), phase 3 none: 0..1, over a third of a second. */
function leftIn(A) {
  const want = fin(A.host?.phase, 1) <= 2 ? 1 : 0, h = (A.wjLeft ??= { k: want, t: A.time });
  h.k += (want - h.k) * Math.min(1, Math.max(0, fin(A.time - h.t)) * 3);
  h.t = A.time;
  return h.k;
}
/** How far the keys themselves have the hand of side `r` (his right) in its pocket. */
function authored(p, r) {
  const q = r ? IN.rH : IN.lH, i = r ? P.rH : P.lH;
  return 1 - smoothstep(0.01, 0.07, Math.hypot(p[i] - q[0], p[i + 1] - q[1], p[i + 2] - q[2]));
}
/** Both hands as far into their pockets as `R` and `L` say; the pose made last says so on its animator (drawnHands.js `pocketed`). */
function pockets(p, A, R, L) {
  const m = (A.wjIn ??= [0, 0]);
  pocket(p, true, (m[0] = R));
  pocket(p, false, (m[1] = L));
}
/** The hand he meets a blade with stays up over his footwork while they swing at him (brain.js `wardK`): that arm, the chest and the
 *  face are the guard's, the other arm does what it did (it went into its pocket). `side`: the hand that met the last one (1 his left).
 *  Returns how far up it is. */
const MEET = new Float32Array(N), CHEST = [P.spX, P.spY, P.hdY, P.bodyY, P.pitch], arm = (h, q) => [h, h + 1, h + 2, q, q + 1, q + 2], ARMS = [arm(P.rH, P.rP), arm(P.lH, P.lP)];
function meeting(p, A, k) {
  const h = (A.wjUp ??= { side: 1, k: 0, own: null });
  h.k = k * k * (3 - 2 * k);
  if (!(h.k > 0.002)) {
    h.side = 1;
    h.own = null;
    return (h.k = 0);
  }
  const c = h.side > 0 ? PALM_UP.l : PALM_UP.r, jolt = A.recoil;
  A.recoil = 0; // (it is in the pose already)
  K.evalClip(MEET, c, 0, A);
  A.recoil = jolt;
  h.own = c.own;
  for (const i of CHEST) p[i] += (MEET[i] - p[i]) * h.k;
  return h.k;
}
/** His footwork: he strolls, upright; the hands in their pockets or loose at his sides, and then they swing as he walks. */
function loco(p, A) {
  const pl = A.player, W = pl && Object.getPrototypeOf(pl)?.wardClip;
  if (W) pl.wardClip = null; // (`meeting` does it)
  K.duelLoco(p, A);
  if (W) pl.wardClip = W;
  const w = clamp(fin(A.wk?.w), 0, 1), g = meeting(p, A, W ? clamp(fin(pl.ward), 0, 1) : 0);
  p[P.pitch] += 0.02 * w;
  p[P.spX] += 0.025 * w;
  p[P.spZ] -= 0.6 * GUARD_D.spZ * w; // (the walk carries less of the hip that is out: walk.js)
  const inR = clamp(fin(pl?.armsK, 1), 0, 1), inL = leftIn(A);
  const run = smoothstep(0, 1, fin(A.wk?.arm)), u = 0.5 - 0.5 * Math.cos(2 * Math.PI * fin(A.phase)) * (A.mz < 0 ? -1 : 1);
  swings(p, true, 1 - inR, run, 1 - u);
  swings(p, false, 1 - inL, run, u);
  pockets(p, A, inR, inL);
  if (!g) return;
  const i = A.wjUp.side > 0 ? 1 : 0;
  for (const c of ARMS[i]) p[c] += (MEET[c] - p[c]) * g;
  A.wjIn[i] *= 1 - g;
}

/** He is never dead still: he breathes, and on one leg he keeps his balance (a centimetre). */
function alive(p, A) {
  const t = fin(A.time), b = Math.sin((t * 2 * Math.PI) / 4.2), k = smoothstep(0.25, 0.5, Math.max(p[P.rF + 1], p[P.lF + 1]) - ANK), w = Math.sin(t * 2.7) + 0.5 * Math.sin(t * 4.3 + 1);
  p[P.spX] -= 0.013 * b;
  p[P.hdX] += 0.008 * b;
  p[P.bodyY] += 0.004 * b;
  p[P.roll] += 0.007 * k * w;
  p[P.bodyX] += 0.005 * k * w;
}

/** His arm goes after the Wrecking Knot from where it will start to where it ends (spells.js `rec`), the chest with it; his face
 *  stays on the hero. */
function follow(p, A) {
  const o = A.def?.own?.aim, h = (A.wjAim ??= { a: 0, t: 0 }), dt = clamp(fin(A.time - h.t), 0, 0.1), d = A.host, R = o && d?.parts?.spells?.rec;
  h.t = A.time;
  let want = 0;
  if (R?.kind === 'wreck') want = clamp(wrapAngle(Math.atan2(fin(R.knot?.x, R.ax) - d.position.x, fin(R.knot?.z, R.az) - d.position.z) - d.yaw), -1.25, 0.95) * at(o, fin(A.player?.animT), 0);
  h.a += (want - h.a) * (1 - Math.exp(-dt / 0.07));
  const a = h.a;
  if (!(Math.abs(a) > 1e-3)) return;
  const x = p[P.rH], z = p[P.rH + 2], c = Math.cos(a), s = Math.sin(a);
  p[P.rH] = x * c + z * s;
  p[P.rH + 2] = z * c - x * s;
  p[P.spY] += 0.32 * a;
  p[P.pelvY] += 0.1 * a;
  p[P.hdY] -= 0.42 * a;
}

/** A move's clip, the hands the phase keeps in their pockets back in them (poses.js wjHandsLayer). A clip of his own does not know the
 *  phase: a hand it leaves in a pocket hangs at his side if this phase has it out. */
function duel(p, A) {
  D.duelClip(p, A);
  alive(p, A);
  follow(p, A);
  const pl = A.player, W = pl?.wjPin, o = A.def?.own;
  let R = authored(p, true), L = authored(p, false);
  if (o?.clip) {
    const inR = clamp(fin(pl?.armsK, 1), 0, 1), inL = leftIn(A);
    handTo(p, true, OUT, R * (1 - inR));
    handTo(p, false, OUT, L * (1 - inL));
    R *= inR;
    L *= inL;
    if (o.side) (A.wjUp ??= { side: 1, k: 0, own: null }).side = o.side;
  }
  pockets(p, A, Math.max(fin(W?.R), R), Math.max(fin(W?.L) * (1 - at(o?.lO, fin(pl?.animT), 0)), L));
}

// ---------------------------------------------------------------- the set
/** How much a foot this high (m) hangs from its shin instead of lying level with the floor. */
export const HANG = Object.freeze([0.06, 0.2]);
const airOf = (p, i) => smoothstep(HANG[0], HANG[1], p[i + 1] - ANK);

/** The set's own fields, which no pose channel has:
 *    `rT`, `lT`   how far (rad) the toes of a foot off the floor point past square to the shin (+ down, - drawn up). Each a track
 *                 [[t, v], ...], read by `toes` (untouched.js _poseParts)
 *    `rS`, `lS`, `rW`, `lW`   the shape of each hand and its wrist (drawnHands.js)
 *    `lO`         0..1: his left hand is out of its pocket already, whatever the phase's hold on it says (`duel`)
 *    `aim`        0..1: how far his right arm goes after the Wrecking Knot on its way across (`follow`)
 *    `rG`, `lG`   [from, to] on the clip's clock: he glides on that leg, its sole a finger's width over the floor (`glide`)
 *    `clip`, `side`   (clipTwin) a clip of his own, no move; which hand meets the blade in it (1 his left, -1 his right) */
const OWN = ['rT', 'lT', 'aim', 'lO', 'rS', 'lS', 'rW', 'lW'], GLIDES = ['rG', 'lG'];
const TOE = 0.42; // (a foot that only hangs; duelist/joints.js)
function own(keys) {
  const o = {};
  for (const f of OWN) {
    const l = keys.filter((k) => k && Number.isFinite(k.t) && k[f] !== undefined).sort((a, b) => a.t - b.t).map((k) => [k.t, k[f]]);
    if (l.length) o[f] = l;
  }
  for (const f of GLIDES) {
    const l = keys.filter((k) => k?.[f]).map((k) => k[f]);
    if (l.length) o[f] = l;
  }
  return o;
}
/** `hold` on a beat's cocked key: the pose the wait before the strike (realise.js) has come to by its end. */
function held(keys) {
  const seen = new Set();
  return keys.map((k) => {
    if (!k.hold) return k;
    const { hold, ...q } = k;
    if (!seen.has(hold)) {
      seen.add(hold);
      return q;
    }
    return { ...q, ...hold, t: k.t };
  });
}
/** His stand in each phase: his right hand is out of its pocket from the second on, both are in the third. */
const R_OUT = { rH: OUT.rH, rP: OUT.rP }, L_OUT = { lH: OUT.lH, lP: OUT.lP };
const STANDS = [GUARD_D, GUARD_D, { ...GUARD_D, ...R_OUT }, { ...GUARD_D, ...R_OUT, ...L_OUT }];
/** A move is over before he is home: from its last pose to his stand he takes `HOME` s, and the walk does what is left of it as the
 *  move ends (the join goes on at the speed he has). It starts and ends with his hands where phase `ph` has them (`home` on its last
 *  key: the phase it leaves him in): one that hangs did not go by way of its pocket. `idle` on a key: they are there in it too. */
const HOME = 0.32;
function homeward(list, dur, ph) {
  const N = STANDS[clamp(ph, 0, 3)], hands = (t, { rH, rP, lH, lP }) => ({ t, rH, rP, lH, lP });
  const keys = list.map((k) => (k.idle ? { ...k, ...hands(k.t, N) } : k)), last = keys.reduce((a, k) => (k.t >= a.t ? k : a), keys[0]);
  const { home = ph, ...z } = last, S = STANDS[clamp(home, 0, 3)], k = (dur - z.t) / HOME, out = keys.map((q) => (q === last ? z : q));
  if (keys.every((q) => q.t > 1e-3)) out.unshift(hands(0, N));
  if (k > 0.05) out.push(k < 1 ? { ...mix(z, S, k), t: dur, e: 'l' } : hands(dur, S));
  return out;
}
function compileClip(list, dur, opt) {
  const all = held(list), keys = typeof opt === 'number' && all.length ? homeward(all, dur, opt) : all;
  const c = K.compileClip(keys, dur, opt && typeof opt === 'object' ? opt : undefined);
  c.own = own(keys);
  c.kit = D;
  return c;
}
function evalClip(p, clip, t, A) {
  K.evalClip(p, clip, t, A);
  // (a foot off the floor goes with its shin: how it points is `toes`'s)
  p[P.rFf] = 1 - airOf(p, P.rF);
  p[P.lFf] = 1 - airOf(p, P.lF);
}
const D = { ...K, compileClip, evalClip };
D.duelClip = (p, A) => {
  const c = A.def?.kit ?? D;
  c.evalClip(p, A.def, A.t, A);
};
D.POSES = Object.freeze({ loco, duel });

const at = (list, t, d) => {
  if (!list) return d;
  let a = list[0];
  if (t <= a[0]) return a[1];
  for (const b of list) {
    if (t <= b[0]) {
      const u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u);
    }
    a = b;
  }
  return a[1];
};
/** After the animator: how the toes of a foot off the floor point (`A`: the drawn animator; `S`: { r, l }, what they do now; `G`:
 *  the feet he glides on). */
export function toes(A, S, G, dt) {
  const c = A.cur, def = A.player?.atk?.def, o = A.key === 'loco' ? null : def?.own;
  for (let i = 0; i < 2; i++) {
    const f = i ? 'l' : 'r', k = airOf(c, i ? P.lF : P.rF), want = o ? at(o[`${f}T`], fin(A.player.animT), TOE) : TOE;
    S[f] += (want - S[f]) * (1 - Math.exp(-Math.max(0, dt) / 0.02));
    const a = (S[f] * k + (G ? (GLIDE.toe + (GLIDE.flat[1] - GLIDE.toe) * fin(G.b)) * smoothstep(0, 1, G[i].k) * (1 - k) : 0)) * 0.5;
    if (!(Math.abs(a) > 1e-4)) continue;
    // (about its own x: + the toes down)
    const q = (i ? A.rig.legs.L : A.rig.legs.R).foot.quaternion, s = Math.sin(a), n = Math.cos(a), x = q.x, y = q.y, z = q.z, w = q.w;
    q.set(x * n + w * s, y * n + z * s, z * n - y * s, w * n - x * s);
  }
}

/** ... and once more after the joints (untouched.js _poseLate): they let every raised foot that strikes nothing hang by the toes, and the
 *  sole he is about to stamp with lies level over the road. Only where a clip says how its foot points. */
const LEVEL = [0.1, 0.32]; // m off the floor (duelist/joints.js `air`)
export function toesLate(A, S) {
  const o = A.key === 'loco' ? null : A.player?.atk?.def?.own;
  if (!o || !(o.rT || o.lT)) return;
  const c = A.cur;
  for (let i = 0; i < 2; i++) {
    if (!o[i ? 'lT' : 'rT'] || A.feet[i].mode === 1) continue;
    const k = smoothstep(LEVEL[0], LEVEL[1], c[(i ? P.lF : P.rF) + 1] - ANK);
    if (k > 0.001) (i ? A.rig.legs.L : A.rig.legs.R).foot.quaternion.slerp(_qp.setFromAxisAngle(_a.set(1, 0, 0), S[i ? 'l' : 'r']), k);
  }
}

/** CARRIED ON ONE LEG. His root goes on for up to a metre with the other leg drawn up for the kick: the foot he stood on was left
 *  behind until its leg ended, then hung after him by the toes. It goes with him instead, just off the floor, its toes down, and is
 *  set down before the blow where that has it. Round the animator's own `_feet` (untouched.js `_drawnKit`); a clip says when it may
 *  (`rG`, `lG`); one that stands where the blow wants it stays. `S`: per foot { on, k }. */
const GLIDE = { off: 0.2, up: 0.052, toe: 0.24, rise: 0.03, flat: [0.032, 0.1, 0.035], in: 0.09, down: 0.1, on: 0.25, fall: 4.5 }; // m short of its place; m off the floor; rad; m his hips go up (on both feet: `flat`, lower and flatter); s; s; m
// a kick's foot on its way home is the clip's until it is this near the floor (m; the planner had it stand from a hand's breadth up, in
// one frame); the rest of the way it is set down this fast (m/s)
const SET = [0.055, 2.2, 0.17];
export function glide(A, S, feet, dt) {
  const pl = A.player, o = A.key === 'loco' ? null : pl?.atk?.def?.own, t = fin(pl?.animT), w = pl?.swing, W = A.footwork, c = A.cur;
  const both = !!(o && inOne(o.rG, t) && inOne(o.lG, t)); // (into a blow of a hand he goes on both)
  S.b = fin(S.b) + ((both ? 1 : 0) - fin(S.b)) * Math.min(1, dt / 0.06);
  let up = 0;
  for (let i = 0; i < 2; i++) {
    const s = S[i], F = A.feet[i], l = w && o?.[GLIDES[i]];
    const g = l ? inOne(l, t) : null;
    if (!g) {
      // (set down: it stands where it came to)
      if (s.on && l && !F.lock && F.mode !== 1 && Math.abs(F.oy - ANK) < 0.02) {
        F.lock = true;
        F.wx = F.qx;
        F.wz = F.qz;
        F.wyaw = F.qyaw;
        F.s = 1;
      }
      s.on = false;
    } else if (!s.on) s.on = F.lock ? (both || !A.feet[1 - i].lock) && t < g[1] - 0.12 && left(W, F, i, A.drawScale) : F.mode !== 1;
    s.k = clamp(s.k + (s.on && g && t < g[1] - GLIDE.down * 0.5 ? dt : -dt) / GLIDE.in, 0, 1);
    s.to = g ? g[1] - t : 0;
    if (s.on) w[i] = Math.max(fin(w[i]), GLIDE.in);
    else if (o && w && !F.lock && F.mode === 2) {
      const y = A.target[(i ? P.lF : P.rF) + 1] - ANK;
      if (y > SET[0] && y < SET[2]) w[i] = Math.max(fin(w[i]), 0.05);
    }
    up = Math.max(up, smoothstep(0, 1, s.k));
  }
  if (up > 0) c[P.bodyY] += (GLIDE.rise + (GLIDE.flat[2] - GLIDE.rise) * S.b) * up;
  W.level = up > 0;
  feet(dt);
  for (let i = 0; i < 2; i++) {
    const s = S[i], F = A.feet[i], f = i ? P.lF : P.rF, iy = i ? P.lFy : P.rFy;
    if (F.lock) {
      s.y = Math.max(ANK, Math.min(fin(s.y, ANK), 0.4) - Math.max(SET[1], fin(s.v)) * dt);
      c[f + 1] = Math.max(c[f + 1], s.y);
      continue;
    }
    const was = fin(s.y, ANK);
    if (dt > 0) s.v = (was - c[f + 1]) / dt; // (one that is struck down goes on as fast)
    s.y = c[f + 1];
    if (!s.on || F.mode === 1) continue;
    // (down: on to where the blow wants it, while he comes the last of the way)
    const k = 1 - smoothstep(0, 1, clamp(s.to / GLIDE.down, 0, 1));
    if (k > 0 && W.next >= 0) {
      // (in a dash it is far off still: no further ahead of him than a stride)
      const g = W._want(i, W.tc, _spot), x = g.x - c[f], z = g.z - c[f + 2], n = k * Math.min(1, GLIDE.on / Math.max(1e-6, Math.hypot(x, z)));
      c[f] += x * n;
      c[f + 2] += z * n;
    }
    // (a leg still up from the blow before comes down to it, not all in one frame)
    s.y = c[f + 1] = Math.min(c[f + 1], Math.max(ANK + (GLIDE.up + (GLIDE.flat[0] - GLIDE.up) * S.b) * (1 - k), was - GLIDE.fall * dt));
    W._keep(F, c, f, iy, W.c, W.s, A.drawScale, W.px, W.pz, W.yaw);
  }
}
const _spot = { x: 0, y: 0, z: 0, yaw: 0 };
const inOne = (l, t) => {
  if (l) for (const x of l) if (t >= x[0] && t < x[1]) return x;
  return null;
};
/** Is standing foot `i` left behind: he has come over it and the blow wants it further on. */
function left(W, F, i, HS) {
  if (!W.on || !(W.next >= 0) || !(W._needs(i, W.tc) > GLIDE.off)) return false;
  const x = (F.wx - W.px) / HS, z = (F.wz - W.pz) / HS;
  return (x * W.c - z * W.s) * W.G.x + (x * W.s + z * W.c) * W.G.z < 0.02 * Math.hypot(W.G.x, W.G.z);
}

// ---------------------------------------------------------------- the fight's own keys on his drawn stance
const same = (a, b) => (Array.isArray(a) ? Array.isArray(b) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9) : a === b);
/** A pose of the fight's with whatever it only took from the fight's stance taken from the drawn one. */
export function onto(k) {
  const o = { ...k };
  for (const f of Object.keys(k)) if (GUARD[f] !== undefined && same(k[f], GUARD[f])) o[f] = GUARD_D[f];
  return o;
}
const ontoAll = (keys) => keys.map(([u, k]) => [u, onto(k)]);


// ---------------------------------------------------------------- his kicks
// All of the right leg, standing on the left (`left`: mirrored). He steps first and stands: the hips come up over that foot, the
// knee is drawn up high, the foot hangs from it; the hips go into the kick and the shin after the thigh; the knee folds again before
// the foot goes down. (The body layer puts his hips some 8 cm further on at a contact: they are keyed that much further back.)
const swap = (v) => (Array.isArray(v) ? [-v[0], ...v.slice(1)] : -v);
const PAIRS = [['rF', 'lF'], ['rK', 'lK'], ['rH', 'lH'], ['rP', 'lP'], ['rFy', 'lFy']], TURNS = ['bX', 'yaw', 'roll', 'hip', 'hipZ', 'spY', 'spZ', 'hdY', 'hdZ'];
/** A whole pose for his other side. */
export function mirrored(k) {
  const o = { ...k };
  for (const f of TURNS) if (k[f] !== undefined) o[f] = -k[f];
  for (const [r, l] of PAIRS) {
    if (k[l] !== undefined) o[r] = swap(k[l]);
    if (k[r] !== undefined) o[l] = swap(k[r]);
  }
  if (k.rT !== undefined || k.lT !== undefined) {
    o.rT = k.lT;
    o.lT = k.rT;
  }
  return o;
}

/** Standing on the left leg, the other free. */
const ONE = {
  ...GUARD_D, bX: 0.06, bY: 0.03, bZ: 0, pitch: -0.03, yaw: -0.1, roll: 0, hip: 0, hipZ: -0.04, spX: -0.02, spY: 0, spZ: 0.04, hdX: -0.03, hdZ: 0.04,
  lF: [0.1, ANK, 0], lK: [0.2, 0, 1], lFy: 0.35, rFy: -0.2, rT: 0.45,
};
/** The arms against a right leg: that hand back and down behind the hip, the other a little ahead of it. */
const FREE = { rH: [-0.09, -0.46, -0.14], rP: [-0.5, -0.1, -0.85], lH: [0.08, -0.45, 0.17], lP: [0.8, -0.2, -0.55] };
/** Pose `q` on `base`, his face on him whichever way it turns his body (the neck: 70 degrees). */
const facing = (base, q) => {
  const k = { ...base, ...q };
  if (q.hdY === undefined) k.hdY = clamp(-(k.yaw + k.hip + k.spY) * 0.9, -1.22, 1.22);
  return k;
};
const ONE_F = { ...ONE, ...FREE }, one = (q) => facing(ONE_F, q);

const KICK = {
  // the sole goes to him: the knee points at him first, the shin follows it out
  front: {
    load: one({ bY: -0.03, yaw: -0.14, lF: [0.1, ANK, 0.05], rF: [-0.15, ANK + 0.05, -0.02], rK: [-0.2, 0.2, 1] }),
    held: one({ bY: 0.025, yaw: -0.12, pitch: -0.04, lF: [0.1, ANK, 0.05], rF: [-0.1, 0.57, 0.3], rK: [0, 1, 0.5], rT: 0.5 }),
    tight: one({ bY: 0.035, yaw: -0.13, pitch: -0.07, bZ: -0.01, lF: [0.1, ANK, 0.05], rF: [-0.1, 0.6, 0.29], rK: [0, 1, 0.5], rT: 0.45 }),
    mids: [[0.5, one({ e: 'i', bY: 0.02, bZ: 0.005, pitch: -0.11, yaw: -0.09, hip: 0.08, spX: -0.03, lF: [0.1, ANK, 0.05], rF: [-0.1, 0.7, 0.46], rK: [0, 1, 0.35], rT: 0.2 })]],
    hit: one({ bY: 0.01, bZ: 0.032, pitch: -0.19, yaw: -0.08, hip: 0.16, spX: -0.03, spY: -0.1, lF: [0.1, ANK, 0.05], rF: [-0.1, 0.955, 0.95], rK: [0, 1, 0.2], rFy: -0.1, rT: -0.1 }),
    back: one({ bY: 0.01, bZ: 0.0, pitch: -0.07, yaw: -0.12, lF: [0.1, ANK, 0.05], rF: [-0.11, 0.6, 0.32], rK: [0, 1, 0.45], rT: 0.4 }),
    down: one({ bY: 0, bX: 0.045, bZ: 0.03, yaw: -0.16, hipZ: 0.05, spZ: -0.05, lF: [0.1, ANK, 0.05], rF: [-0.16, ANK, 0.09], rK: [-0.25, 0, 1], rFy: -0.35, lFy: 0.2 }),
  },
  // the heel goes to him: the knee drawn up across his belt, the shin hanging over it, then the hip turns over and the leg opens
  side: {
    load: one({ bY: -0.03, yaw: 0.55, bX: 0.05, lF: [0.1, ANK, -0.03], lFy: 0.95, rF: [-0.12, ANK + 0.06, 0.02], rK: [-0.1, 0.3, 1], rT: 0.4 }),
    held: one({ bY: 0.025, yaw: 1.12, roll: -0.05, bX: 0.045, bZ: 0.0, lF: [0.1, ANK, -0.05], lFy: 1.3, rF: [-0.04, 0.6, 0.38], rK: [0.1, 0.55, 0.85], rFy: 0.2, rT: 0.15 }),
    tight: one({ bY: 0.035, yaw: 1.08, roll: -0.03, bX: 0.045, bZ: -0.01, lF: [0.1, ANK, -0.05], lFy: 1.3, rF: [-0.03, 0.62, 0.36], rK: [0.1, 0.6, 0.8], rFy: 0.2, rT: 0.15 }),
    mids: [[0.5, one({ e: 'i', bY: 0.03, yaw: 1.3, roll: -0.13, bX: 0.045, bZ: -0.015, lF: [0.1, ANK, -0.05], lFy: 1.35, rF: [-0.04, 0.72, 0.55], rK: [0, 0.5, 0.9], rFy: 0.15, rT: 0 })]],
    hit: one({ bY: 0.03, yaw: 1.42, roll: -0.25, pitch: 0.02, bX: 0.045, bZ: 0.03, lF: [0.1, ANK, -0.05], lFy: 1.4, rF: [-0.02, 0.95, 1.04], rK: [-0.1, 0.45, 0.9], rFy: 0.1, rT: -0.12 }),
    back: one({ bY: 0.025, yaw: 1.05, roll: -0.08, bX: 0.045, bZ: 0, lF: [0.1, ANK, -0.05], lFy: 1.2, rF: [-0.04, 0.64, 0.36], rK: [0.1, 0.55, 0.85], rFy: 0.15, rT: 0.2 }),
    down: one({ bY: -0.01, bX: 0.05, bZ: 0.02, yaw: 0.5, hipZ: 0.05, spZ: -0.05, lF: [0.1, ANK, -0.01], lFy: 0.35, rF: [-0.16, ANK, 0.1], rK: [-0.25, 0.1, 1], rFy: -0.3 }),
  },
  // the instep comes round: the knee points past him at his side, the shin folded back behind it; the hip turns over, the shin last
  round: {
    load: one({ bY: -0.03, yaw: 0.2, lF: [0.1, ANK, -0.1], lFy: 0.7, rF: [-0.17, ANK + 0.05, -0.05], rK: [-0.4, 0.2, 0.9], rT: 0.45 }),
    held: one({ bY: 0.02, yaw: 0.45, roll: -0.08, bZ: -0.04, lF: [0.1, ANK, -0.12], lFy: 1.0, rF: [-0.43, 0.57, 0.02], rK: [-0.4, 0.5, 0.8], rFy: -0.2, rT: 0.6 }),
    tight: one({ bY: 0.03, yaw: 0.4, roll: -0.06, bZ: -0.05, lF: [0.1, ANK, -0.12], lFy: 1.0, rF: [-0.44, 0.6, 0], rK: [-0.4, 0.5, 0.8], rFy: -0.2, rT: 0.6 }),
    mids: [
      [0.28, one({ bY: 0.03, yaw: 0.7, roll: -0.14, bZ: -0.06, lF: [0.1, ANK, -0.12], lFy: 1.15, rF: [-0.58, 0.73, 0.18], rK: [-0.2, 0.6, 0.8], rFy: 0, rT: 0.75 })],
      [0.55, one({ bY: 0.027, yaw: 1.0, roll: -0.22, bZ: -0.07, lF: [0.1, ANK, -0.12], lFy: 1.3, rF: [-0.4, 0.86, 0.42], rK: [0.2, 0.55, 0.8], rFy: 0.15, rT: 0.9 })],
      [0.82, one({ bY: 0.018, yaw: 1.18, roll: -0.28, bZ: -0.055, lF: [0.1, ANK, -0.12], lFy: 1.4, rF: [-0.04, 0.94, 0.7], rK: [0.7, 0.65, 0.3], rFy: 0.25, rT: 1.0 })],
    ],
    hit: one({ bY: 0.01, yaw: 1.25, roll: -0.3, bZ: -0.02, lF: [0.1, ANK, -0.12], lFy: 1.4, rF: [0.12, 1.06, 1.04], rK: [0.5, 0.8, 0.3], rFy: 0.3, rT: 1.0 }),
    back: one({ bY: 0.01, yaw: 0.85, roll: -0.12, bZ: -0.05, lF: [0.1, ANK, -0.12], lFy: 1.2, rF: [-0.22, 0.62, 0.22], rK: [-0.3, 0.6, 0.75], rFy: 0, rT: 0.6 }),
    down: one({ bY: -0.02, bX: 0.05, bZ: 0.0, yaw: 0.25, hipZ: 0.05, spZ: -0.05, lF: [0.1, ANK, -0.05], lFy: 0.35, rF: [-0.16, ANK, 0.08], rK: [-0.25, 0.1, 1], rFy: -0.2 }),
  },
  // the knee goes up into him, the hips under it, the shin hanging
  knee: {
    load: one({ bY: -0.03, yaw: -0.2, lF: [0.1, ANK, 0.05], rF: [-0.15, ANK + 0.05, -0.08], rK: [-0.2, 0.1, 1], rT: 0.4 }),
    held: one({ bY: 0.0, yaw: -0.24, pitch: 0.03, bZ: 0.0, lF: [0.1, ANK, 0.05], rF: [-0.13, 0.3, -0.12], rK: [-0.1, 0.5, 1], rT: 0.5 }),
    tight: one({ bY: 0.01, yaw: -0.27, pitch: 0.05, bZ: -0.01, lF: [0.1, ANK, 0.05], rF: [-0.13, 0.31, -0.14], rK: [-0.1, 0.5, 1], rT: 0.5 }),
    mids: [[0.5, one({ e: 'i', bY: 0.02, yaw: -0.18, pitch: 0, hip: 0.08, bZ: 0.03, lF: [0.1, ANK, 0.05], rF: [-0.11, 0.38, 0.03], rK: [0, 0.9, 0.7], rT: 0.5 })]],
    hit: one({ bY: 0.035, yaw: -0.1, pitch: -0.14, hip: 0.2, bZ: 0.085, spX: 0.05, spY: -0.1, lF: [0.1, ANK, 0.05], rF: [-0.1, 0.46, 0.2], rK: [0, 1, 0.6], rFy: -0.1, rT: 0.55 }),
    back: one({ bY: 0.015, yaw: -0.18, pitch: -0.03, bZ: 0.01, lF: [0.1, ANK, 0.05], rF: [-0.12, 0.36, 0.08], rK: [0, 0.8, 0.8], rT: 0.5 }),
    down: one({ bY: 0, bX: 0.045, bZ: 0.03, yaw: -0.18, hipZ: 0.05, spZ: -0.05, lF: [0.1, ANK, 0.05], rF: [-0.16, ANK, 0.09], rK: [-0.25, 0, 1], rFy: -0.35, lFy: 0.2 }),
  },
};

// The heel comes down out of the sky: the knee up in front of him first, the shin opened over it, and he stands on one long leg with
// the other straight up. It is his longest wait: the leg goes on stretching a hand's breadth, he breathes under it, and rises once
// more before it falls. The hips fall with it and after it, on to the leg it lands on.
const AXE = {
  load: one({ bY: -0.02, yaw: 0.06, lF: [0.1, ANK, 0.02], rF: [-0.17, ANK + 0.07, 0.0], rK: [-0.25, 0.2, 1], rT: 0.45 }),
  knee: one({ bY: 0.02, yaw: 0.02, pitch: 0.02, bZ: 0.0, lF: [0.1, ANK, 0.02], rF: [-0.17, 0.74, 0.34], rK: [-0.1, 1, 0.4], rT: 0.5, lFy: 0.45 }),
  open: one({ bY: 0.03, yaw: -0.02, pitch: -0.05, bZ: 0.01, lF: [0.1, ANK, 0.02], rF: [-0.24, 1.22, 0.6], rK: [-0.15, 0.85, -0.2], rT: 0.45, lFy: 0.5 }),
  held: one({ bX: 0.075, bY: -0.012, yaw: -0.07, pitch: -0.07, bZ: 0.03, hipZ: -0.06, spX: -0.005, spZ: 0.07, hdX: 0.02, lF: [0.1, ANK, 0.02], rF: [-0.14, 1.46, 0.58], rK: [0, 0.5, -0.86], rFy: -0.1, rT: 0.5, lFy: 0.55 }),
  high: one({ bX: 0.056, bY: 0.044, yaw: -0.08, pitch: -0.17, bZ: 0.012, hipZ: -0.1, spX: -0.03, spZ: 0.1, hdX: 0.08, lF: [0.1, ANK, 0.02], rF: [-0.13, 1.69, 0.445], rK: [0, 0.5, -0.86], rFy: -0.1, rT: 0.3, lFy: 0.55 }),
  fall: one({ bY: 0.02, yaw: -0.05, pitch: -0.06, bZ: 0.06, spX: 0, hdX: 0.08, lF: [0.1, ANK, 0.0], rF: [-0.12, 1.2, 0.74], rK: [0, 0.8, -0.2], rFy: -0.1, rT: 0, lFy: 0.5 }),
  hit: one({ bY: -0.15, yaw: 0.0, pitch: 0.1, bZ: 0.205, hipZ: 0.0, spX: 0.06, hdX: 0.12, lF: [0.12, ANK, -0.02], lK: [0.15, 0, 1], rF: [-0.1, ANK, 0.67], rK: [0, 0.4, 1], rFy: -0.1, rT: -0.25, lFy: 0.4 }),
  sunk: one({ bY: -0.175, yaw: 0.0, pitch: 0.12, bZ: 0.21, hipZ: 0.0, spX: 0.07, hdX: 0.1, lF: [0.12, ANK, -0.02], lK: [0.15, 0, 1], rF: [-0.1, ANK, 0.67], rK: [0, 0.4, 1], rFy: -0.1, rT: -0.1, lFy: 0.4 }),
  home: one({ bY: 0.0, yaw: -0.1, pitch: 0.0, bZ: 0.07, hipZ: 0.06, spZ: -0.04, lF: [0.1, ANK, 0.02], rF: [-0.16, ANK, 0.13], rFy: -0.4, lFy: 0.2 }),
};
function axe(old, b, beats) {
  const D = b.def, c = D.cock ?? 0.8, w = 1 - c, A = AXE, last = beats.indexOf(b) === beats.length - 1, long = b.W > 1;
  // (a short one goes up in the same time, so later in its wind-up)
  const up = long ? 0.28 : Math.min(0.42, c - 0.2), wait = c - up, on = { lG: [carried(b, beats), b.at(c)] };
  return [
    [up * 0.42, { ...A.load, gather: true }],
    [up * 0.66, { ...A.knee, ...on, e: 's' }],
    [up * 0.83, { ...A.open, e: 's' }],
    [up, { ...A.held, e: 'o' }],
    ...(long ? [[up + wait * 0.4, { ...mix(A.held, A.high, 0.42), bX: 0.06, bY: 0.002, e: 'l' }], [up + wait * 0.76, { ...mix(A.held, A.high, 0.76), bX: 0.068, bY: 0.012, e: 'l' }]] : []),
    [c, { ...A.high, hold: A.high, e: 's' }],
    [c + w * 0.45, { ...A.fall, e: 'i' }],
    [1 - 0.012 / b.W, { ...A.hit, e: 'l' }], // (on the floor, his weight coming down on it, in the frame the floor bursts)
    [1.14, { ...A.sunk, e: 'o' }],
    [last ? 1.6 : 1.35, { ...mix(A.sunk, A.home, 0.1), rF: A.sunk.rF, e: 's' }],
    [last ? 2.4 : 2, { ...A.home, e: 's', settle: true }],
  ];
}

/** From when on (s of the clip) he may be carried over the floor on one leg into this beat: a string's next blow takes him along with
 *  the other leg drawn up, out of a blink he is there with it; else he steps first. */
const carried = (b, beats) => (beats.indexOf(b) > 0 ? b.start - 0.01 : b.def.wjBlink ? b.at(b.def.wjBlink.u ?? 0.12) - 0.01 : b.start + 0.1);
const DOWN = 0.045; // s before the blow: the foot he glides on is down
/** A kick's keys. */
function kick(old, b, beats) {
  const D = b.def, m = D.mo, k = KICK[m.kind];
  if (m.kind === 'axe') return axe(old, b, beats);
  if (!k) return null;
  const c = D.cock ?? 0.8, w = 1 - c, S = (p) => (m.left ? mirrored(p) : p), next = beats[beats.indexOf(b) + 1], cue = !!D.tell && D.tell !== 'normal';
  // (a blow with a cue is drawn up early and held, as the fight's is: the wait is its warning)
  const at = cue ? Math.min(0.28, c - 0.25) : c, on = { [m.left ? 'rG' : 'lG']: [carried(b, beats), b.impact - DOWN] };
  return [
    [at * 0.5, { ...S(k.load), gather: true }],
    [at, { ...S(k.held), ...on, e: cue ? 'o' : 's', ...(cue ? null : { hold: S(k.tight) }) }],
    ...(cue ? [[c, { ...S(mix(k.held, k.tight, 0.7)), hold: S(k.tight) }]] : []),
    ...k.mids.map(([u, p]) => [c + w * u, S(p)]),
    [1, { ...S(k.hit), e: 'l' }],
    // (it stays on him for the moment the freeze keeps, then snaps back)
    [1.22, { ...S(mix(k.hit, k.back, 0.04)), e: 'o' }],
    [1.48, { ...S(mix(k.hit, k.back, 0.58)), e: 's' }],
    [next ? 1.75 : 1.85, { ...S(k.back), e: 's' }],
    [next ? 2 : 2.4, { ...S(k.down), e: 's', settle: true }],
  ];
}

/** A wrist that only hangs (drawnHands.js). */
const REST = [0.35, 0, 0];

// ---------------------------------------------------------------- his hands
// One hand, from beside his ribs, over a leg he stands on: the hips turn, the chest after them, the shoulder goes out behind the hand
// and the leg behind him is one long line up to it. He comes on without a step, his feet a finger's width off the road, and is set
// down on them as the hand goes. The other hand is in its pocket, or hangs.
const _qb = new THREE.Quaternion(), _o = new THREE.Vector3();
const ARM = 0.985 * (DIM.upperArm + DIM.foreArm);
/** The shoulder of his right (`r`) or left in pose `k`: from his body's joint, its axes → _a (that joint in the model → _o, _qb). */
function shoulderOf(k, r) {
  const f = (n) => k[n] ?? GUARD[n] ?? 0;
  _qb.setFromEuler(_e.set(f('pitch'), f('yaw'), f('roll')));
  _qp.setFromEuler(_e.set(f('hipX'), f('hip'), f('hipZ')));
  _qs.setFromEuler(_e.set(f('spX'), f('spY'), f('spZ')));
  _a.set((r ? -1 : 1) * DIM.shoulder[0], DIM.chest[1] + DIM.shoulder[1], 0).applyQuaternion(_qs);
  _a.y += DIM.spine[1];
  _a.applyQuaternion(_qp).y += DIM.pelvis[1];
  _o.set(f('bX'), DIM.pivot + f('bY'), f('bZ'));
  return _a;
}
/** Where that hand of pose `k` is (model m), and what a pose asks of it to have it there. */
export function handOf(k, r = true) {
  const h = k[r ? 'rH' : 'lH'];
  _b.set(h[0], h[1], h[2]);
  if (_b.length() > ARM) _b.setLength(ARM);
  _b.add(shoulderOf(k, r)).applyQuaternion(_qb).add(_o);
  return [_b.x, _b.y, _b.z];
}
export function handFor(k, at, r = true) {
  const S = shoulderOf(k, r);
  _b.set(at[0], at[1], at[2]).sub(_o).applyQuaternion(_qb.invert()).sub(S);
  return [_b.x, _b.y, _b.z];
}
/** The pose of keys `old` at `u`, straight from one to the next. */
function between(old, u) {
  let a = old[0];
  for (const b of old) {
    if (b[0] >= u) return b[0] > a[0] ? mix(a[1], b[1], (u - a[0]) / (b[0] - a[0])) : b[1];
    a = b;
  }
  return a[1];
}
/** Pose `k` with its right hand where the fight's has it at `u` (`both`: his left as well), `on` m further out: the body layer has
 *  drawn that shoulder back again by the contact. */
function onHim(k, old, u, both, on = 0) {
  const f = between(old, u), o = { ...k, rH: past(k, f, true, on) };
  if (both) o.lH = past(k, f, false, on);
  return o;
}
const past = (k, f, r, on) => {
  const a = handOf(f, r);
  a[2] += on;
  return handFor(k, a, r);
};

/** On both feet, the left ahead; his left hand hanging. */
const TWO = {
  ...GUARD_D, bX: 0.02, bY: 0.005, bZ: -0.02, pitch: 0, roll: 0, hip: 0, hipZ: 0.02, spX: -0.01, spY: 0, spZ: -0.02, hdX: -0.03, hdZ: 0.04,
  lF: [0.1, ANK, 0.07], lK: [0.2, 0, 1], lFy: 0.1, rF: [-0.14, ANK, -0.1], rK: [-0.25, 0, 1], rFy: -0.45, lH: [0.05, -0.5, 0.1], lP: [0.6, -0.1, -0.8],
};
const two = (q) => facing(TWO, q);
const FRONT = [0.1, ANK, 0.03], REAR = [-0.14, ANK, -0.36]; // (as a hand goes out)
const HOME_R = two({ bX: 0.03, bY: 0.03, bZ: -0.08, pitch: -0.05, spX: -0.05, yaw: -0.14, hipZ: 0.08, spZ: -0.1, lF: FRONT, rF: GUARD_D.rF, rFy: -0.42, rH: [-0.02, -0.47, 0.08], rP: [-0.45, -0.1, -0.9] });

const HAND = {
  // the heel of the hand to his chest
  palm: {
    load: two({ bY: 0, bZ: -0.04, yaw: -0.12, spY: -0.12, rF: GUARD_D.rF, rH: [-0.02, -0.42, 0.02], rP: [-0.4, -0.1, -0.9] }),
    held: two({ bY: 0.025, bZ: -0.055, yaw: -0.24, hip: 0.08, spY: -0.32, rH: [0.02, -0.3, 0.13], rP: [-0.4, -0.4, -0.82] }),
    tight: two({ bY: 0.015, bZ: -0.07, yaw: -0.27, hip: 0.1, spY: -0.38, rH: [0.02, -0.3, 0.1], rP: [-0.4, -0.4, -0.82] }),
    mid: two({ e: 'i', bY: -0.005, bZ: -0.06, yaw: -0.06, hip: 0.16, spY: -0.22, lF: FRONT, rF: [-0.14, ANK, -0.2], rH: [0.04, -0.24, 0.24], rP: [-0.5, -0.6, -0.6], lH: [0.07, -0.49, 0.02] }),
    on: two({ bY: -0.02, bZ: -0.025, yaw: 0.12, hip: 0.14, spY: 0.1, lF: FRONT, rF: REAR, rP: [-0.55, -0.75, -0.3], lH: [0.09, -0.47, -0.08] }),
    hit: two({ bY: -0.02, bZ: 0.02, yaw: 0.17, hip: 0.14, spY: 0.21, lF: FRONT, rF: REAR, rP: [-0.55, -0.8, -0.25], lH: [0.1, -0.46, -0.12] }),
    back: two({ bY: 0.01, bZ: -0.11, pitch: -0.05, spX: -0.05, yaw: 0.02, hip: 0.04, spY: -0.02, lF: FRONT, rF: [-0.15, ANK, -0.1], rH: [0.02, -0.33, 0.3], rP: [-0.4, -0.6, -0.7], lH: [0.05, -0.5, 0.05] }),
    home: HOME_R,
  },
  // the hand goes up to his brow from beside the chin: a push, the elbow under it
  cross: {
    load: two({ bZ: -0.03, yaw: -0.08, spY: -0.1, rF: GUARD_D.rF, rH: [0.0, -0.36, 0.14], rP: [-0.4, -0.4, -0.82] }),
    held: two({ bY: 0.03, bZ: -0.045, yaw: -0.14, hip: 0.08, spY: -0.2, rH: [0.05, -0.17, 0.25], rP: [-0.35, -0.85, -0.4] }),
    tight: two({ bY: 0.025, bZ: -0.055, yaw: -0.17, hip: 0.1, spY: -0.26, rH: [0.05, -0.16, 0.22], rP: [-0.35, -0.85, -0.4] }),
    mid: two({ e: 'i', bZ: -0.07, yaw: -0.03, hip: 0.16, spY: -0.13, lF: FRONT, rF: [-0.14, ANK, -0.2], rH: [0.07, -0.09, 0.33], rP: [-0.4, -0.88, -0.2], lH: [0.06, -0.49, 0.03] }),
    on: two({ bY: 0, bZ: -0.05, yaw: 0.08, hip: 0.14, spY: 0.1, lF: FRONT, rF: REAR, rP: [-0.45, -0.88, -0.1], lH: [0.08, -0.48, -0.05] }),
    hit: two({ bY: 0, bZ: 0.02, yaw: 0.13, hip: 0.14, spY: 0.2, lF: FRONT, rF: REAR, rP: [-0.45, -0.88, -0.1], lH: [0.09, -0.47, -0.08] }),
    back: two({ bY: 0.01, bZ: -0.1, pitch: -0.05, spX: -0.04, yaw: 0, hip: 0.04, spY: -0.02, lF: FRONT, rF: [-0.15, ANK, -0.1], rH: [0.03, -0.26, 0.3], rP: [-0.4, -0.75, -0.5], lH: [0.05, -0.5, 0.05] }),
    home: HOME_R,
  },
  // the back of the hand: wound over to his left collar, the elbow goes first and the hand is thrown off the end of it
  jab: {
    load: two({ bZ: -0.03, yaw: 0.08, spY: 0.12, rH: [0.12, -0.32, 0.17], rP: [-0.6, -0.45, 0.3] }),
    held: two({ bX: 0.035, bY: 0.03, bZ: -0.04, yaw: 0.12, hip: 0.08, spX: 0.02, spY: 0.3, rH: [0.29, -0.05, 0.18], rP: [-0.35, -0.4, 0.85], lH: [0.04, -0.5, -0.03] }),
    tight: two({ bX: 0.04, bY: 0.025, bZ: -0.045, yaw: 0.15, hip: 0.1, spX: 0.03, spY: 0.37, rH: [0.31, -0.04, 0.15], rP: [-0.35, -0.4, 0.85], lH: [0.04, -0.5, -0.05] }),
    mid: two({ e: 'i', bX: 0.03, bZ: -0.05, yaw: 0.04, hip: -0.12, spY: 0.18, lF: FRONT, rF: [-0.14, ANK, -0.15], rH: [0.12, -0.02, 0.27], rP: [-0.75, -0.25, 0.6] }),
    on: two({ bY: 0, bZ: -0.05, yaw: -0.1, hip: -0.14, spY: -0.05, lF: FRONT, rF: [-0.14, ANK, -0.2], rP: [-0.6, -0.75, 0.2], lH: [0.05, -0.49, 0.1] }),
    hit: two({ bY: 0, bZ: -0.04, yaw: -0.18, hip: -0.14, spY: -0.2, lF: FRONT, rF: [-0.14, ANK, -0.2], rP: [-0.4, -0.9, -0.1], lH: [0.05, -0.48, 0.14] }),
    back: two({ bY: 0.01, bZ: -0.08, pitch: -0.04, spX: -0.04, yaw: -0.14, hip: -0.02, spY: -0.1, lF: FRONT, rF: [-0.15, ANK, -0.08], rH: [-0.13, -0.42, 0.2], rP: [-0.55, -0.35, -0.75], lH: [0.04, -0.5, 0.1] }),
    home: HOME_R,
  },
  // up under his chin from beside the hip: the legs and the back open under it
  uppercut: {
    load: two({ bY: -0.02, bZ: -0.03, yaw: -0.1, spY: -0.1, rH: [-0.03, -0.47, 0.06], rP: [-0.5, -0.1, -0.85] }),
    held: two({ bY: -0.02, bZ: -0.04, yaw: -0.2, hip: 0.06, spX: 0.05, spY: -0.24, spZ: 0.06, rH: [0.0, -0.46, 0.13], rP: [-0.5, -0.2, -0.85] }),
    tight: two({ bY: -0.03, bZ: -0.045, yaw: -0.23, hip: 0.08, spX: 0.06, spY: -0.29, spZ: 0.08, rH: [0.0, -0.46, 0.11], rP: [-0.5, -0.2, -0.85] }),
    mid: two({ e: 'i', bY: -0.02, bZ: -0.05, yaw: -0.05, hip: 0.16, spX: 0.02, spY: -0.12, spZ: 0.02, lF: FRONT, rF: [-0.14, ANK, -0.15], rH: [0.05, -0.32, 0.27], rP: [-0.4, -0.6, -0.7] }),
    on: two({ bY: 0.015, bZ: -0.05, pitch: -0.03, yaw: 0.08, hip: 0.14, spX: -0.04, spY: 0.1, spZ: -0.05, lF: FRONT, rF: [-0.14, ANK, -0.2], rP: [-0.4, -0.9, 0.1], lH: [0.07, -0.48, -0.05] }),
    hit: two({ bY: 0.03, bZ: -0.03, pitch: -0.05, yaw: 0.13, hip: 0.14, spX: -0.08, spY: 0.18, spZ: -0.1, hdX: -0.08, lF: FRONT, rF: [-0.14, ANK, -0.2], rP: [-0.4, -0.85, 0.35], lH: [0.08, -0.47, -0.08] }),
    back: two({ bY: 0.015, bZ: -0.08, pitch: -0.05, spX: -0.05, yaw: 0, hip: 0.04, spY: 0, lF: FRONT, rF: [-0.15, ANK, -0.1], rH: [0.03, -0.24, 0.32], rP: [-0.4, -0.8, -0.45], lH: [0.05, -0.5, 0.05] }),
    home: HOME_R,
  },
  // both hands: the chest gives, the elbows go back beside it, and both shoulders come out behind the push
  double: {
    load: two({ bZ: -0.04, pitch: -0.02, rH: [-0.01, -0.41, 0.06], rP: [-0.45, -0.1, -0.9], lH: [0.01, -0.41, 0.07], lP: [0.45, -0.1, -0.9] }),
    held: two({ bY: 0.03, bZ: -0.06, pitch: -0.03, spX: -0.05, spY: -0.04, rH: [0.03, -0.3, 0.13], rP: [-0.5, -0.45, -0.75], lH: [-0.03, -0.3, 0.16], lP: [0.5, -0.45, -0.75] }),
    tight: two({ bY: 0.02, bZ: -0.075, pitch: -0.04, spX: -0.08, spY: -0.05, rH: [0.03, -0.29, 0.1], rP: [-0.5, -0.45, -0.75], lH: [-0.03, -0.29, 0.13], lP: [0.5, -0.45, -0.75] }),
    mid: two({ e: 'i', bY: -0.015, bZ: -0.09, pitch: 0, spX: -0.03, lF: FRONT, rF: [-0.14, ANK, -0.2], rH: [0.05, -0.24, 0.25], rP: [-0.55, -0.6, -0.55], lH: [-0.05, -0.24, 0.26], lP: [0.55, -0.6, -0.55] }),
    on: two({ bY: -0.025, bZ: -0.02, pitch: 0.05, spX: 0.03, yaw: 0.07, spY: 0.07, lF: FRONT, rF: REAR, rP: [-0.6, -0.75, -0.25], lP: [0.6, -0.75, -0.25] }),
    hit: two({ bY: -0.03, bZ: 0.04, pitch: 0.085, spX: 0.07, yaw: 0.12, spY: 0.1, lF: FRONT, rF: REAR, rP: [-0.6, -0.78, -0.2], lP: [0.6, -0.78, -0.2] }),
    back: two({ bY: 0.01, bZ: -0.11, pitch: -0.05, spX: -0.05, lF: FRONT, rF: [-0.15, ANK, -0.1], rH: [0.02, -0.34, 0.29], rP: [-0.45, -0.6, -0.7], lH: [-0.02, -0.36, 0.27], lP: [0.45, -0.6, -0.7] }),
    home: { ...HOME_R, lH: [0.02, -0.49, 0.08] },
  },
};
HAND.hook = HAND.jab;
// (the same hand at one who stands close: he leans in behind it, it goes across his face and on out to where the fight has it)
HAND.jab = {
  ...HAND.hook,
  mid: two({ e: 'i', bX: 0.03, bZ: -0.01, pitch: 0.02, yaw: 0.06, hip: -0.06, spX: 0.02, spY: 0.24, lF: [0.1, ANK, 0.12], rF: [-0.14, ANK, -0.18], rP: [-0.75, -0.35, 0.5] }),
  on: two({ bX: 0.03, bY: -0.015, bZ: 0.09, pitch: 0.1, yaw: 0.04, hip: -0.04, spX: 0.07, spY: 0.2, lF: [0.1, ANK, 0.12], rF: [-0.14, ANK, -0.2], rP: [-0.6, -0.75, 0.2], lH: [0.05, -0.49, 0.06] }),
  hit: two({ bX: 0.03, bY: -0.01, bZ: 0.05, pitch: 0.05, yaw: -0.16, hip: -0.12, spX: 0.05, spY: -0.14, lF: [0.1, ANK, 0.12], rF: [-0.14, ANK, -0.2], rP: [-0.4, -0.9, -0.1], lH: [0.05, -0.48, 0.12] }),
};
HAND.jab.mid.rH = handFor(HAND.jab.mid, [0.07, 1.41, 0.38]);
HAND.jab.on.rH = handFor(HAND.jab.on, [-0.12, 1.45, 0.63]);
/** A hand blow's keys. */
function hand(old, b, beats) {
  const D = b.def, kind = D.mo.kind, k = HAND[kind];
  if (!k) return null;
  const c = D.cock ?? 0.8, w = 1 - c, i = beats.indexOf(b), last = i === beats.length - 1, cue = !!D.tell && D.tell !== 'normal', both = kind === 'double';
  // (in a string his feet stay under him)
  const near = (q) => (beats.length > 1 && q.rF === REAR ? { ...q, rF: [-0.14, ANK, -0.24] } : q), over = kind === 'jab' || kind === 'hook' ? 0 : kind === 'cross' ? 0.09 : kind === 'uppercut' ? 0.02 : 0.07;
  const at = cue ? Math.min(0.28, c - 0.25) : c, go = carried(b, beats), on = { lG: [go, b.impact - (kind === 'jab' ? 0.06 : 0.085)], rG: [go, b.impact - DOWN] };
  return [
    [at * 0.5, { ...k.load, gather: true }],
    [at, { ...k.held, ...on, e: cue ? 'o' : 's', ...(cue ? null : { hold: k.tight }) }],
    ...(cue ? [[c, { ...mix(k.held, k.tight, 0.7), hold: k.tight }]] : []),
    [c + w * 0.38, k.mid],
    kind === 'jab' ? [c + w * 0.7, { ...k.on, e: 'l' }] : both ? [c + w * 0.8, { ...onHim(near(k.on), old, c + w * 0.8, both, -0.02), e: 'l' }] : [c + w * 0.76, { ...onHim(near(k.on), old, c + w * 0.8, both, over), e: 'l' }],
    [1, { ...onHim(near(k.hit), old, 1, both, over), e: 'l' }],
    [1.3, { ...onHim(near(mix(k.hit, k.back, 0.08)), old, 1, both, over), e: 'o' }],
    [last ? 1.8 : 1.62, { ...k.back, e: 's' }],
    [last ? 2.5 : 2, { ...k.home, e: 's', settle: true }],
  ];
}

/** Every beat without keys of its own (makeRealise's `drawn.each`). */
function each(old, b, beats, phase) {
  const m = b.def.mo;
  return (m?.fam === 'kick' ? kick(old, b, beats, phase) : m?.fam === 'punch' && !b.def.wjYank ? hand(old, b, beats) : null) ?? ontoAll(old);
}

// ---------------------------------------------------------------- his lunges
// The body goes into these: he winds up low over both legs, the hips under him (not a squat over his shins), is carried in so, and
// the front foot is down before the blow; the leg behind him is one long line up on its ball.
/** Up again: the weight goes back on to the rear leg, the front foot comes in after it. */
const RISE = [
  [0.3, two({ bY: -0.045, bZ: -0.02, pitch: 0.02, yaw: 0.04, hip: 0.04, spY: 0.02, lF: [0.12, ANK, 0.4], rF: [-0.15, ANK, -0.18], rFy: -0.55, rH: [-0.04, -0.4, 0.24], rP: [-0.45, -0.5, -0.75], lH: [0.05, -0.47, 0.08] })],
  [0.72, { ...HOME_R, bZ: -0.07 }],
];
const SPARK = {
  load: two({ bY: -0.02, bZ: -0.03, pitch: 0.05, yaw: -0.18, hip: 0.04, spY: -0.18, lF: [0.11, ANK, 0.16], rF: [-0.16, ANK, -0.18], rFy: -0.65, rH: [-0.03, -0.4, 0.03], rP: [-0.4, -0.2, -0.9], lH: [0.03, -0.42, 0.26], lP: [0.7, -0.5, -0.5] }),
  held: two({ bY: -0.035, bZ: -0.05, pitch: 0.1, yaw: -0.3, hip: 0.06, spX: 0.05, spY: -0.32, lF: [0.12, ANK, 0.24], rF: [-0.17, ANK, -0.3], rFy: -0.75, rK: [-0.4, -0.05, 0.9], rH: [0.0, -0.33, 0.04], rP: [-0.45, -0.35, -0.82], lH: [-0.02, -0.2, 0.42], lP: [0.75, -0.6, -0.2] }),
  tight: two({ bY: -0.05, bZ: -0.07, pitch: 0.12, yaw: -0.38, hip: 0.08, spX: 0.06, spY: -0.46, lF: [0.12, ANK, 0.24], rF: [-0.17, ANK, -0.32], rFy: -0.75, rK: [-0.4, -0.05, 0.9], rH: [-0.01, -0.3, -0.03], rP: [-0.45, -0.35, -0.82], lH: [-0.03, -0.18, 0.43], lP: [0.75, -0.6, -0.2] }),
  mid: two({ e: 'i', bY: -0.06, bZ: 0.02, pitch: 0.16, yaw: -0.06, hip: 0.18, spX: 0.08, spY: -0.24, lF: [0.13, ANK, 0.5], rF: [-0.17, ANK, -0.28], rFy: -0.5, rH: [0.0, -0.3, 0.17], rP: [-0.5, -0.5, -0.7], lH: [0.02, -0.3, 0.28], lP: [0.75, -0.5, -0.4] }),
  on: two({ bY: -0.08, bZ: 0.1, pitch: 0.19, yaw: 0.16, hip: 0.14, spX: 0.11, spY: 0.12, lF: [0.14, ANK, 0.56], rF: [-0.16, ANK, -0.24], rFy: -0.35, rP: [-0.6, -0.75, -0.25], lH: [0.06, -0.42, -0.04], lP: [0.7, -0.2, -0.7] }),
  hit: two({ bY: -0.085, bZ: 0.13, pitch: 0.2, yaw: 0.25, hip: 0.14, spX: 0.12, spY: 0.2, lF: [0.14, ANK, 0.56], rF: [-0.16, ANK, -0.24], rFy: -0.3, rP: [-0.6, -0.78, -0.2], lH: [0.07, -0.42, -0.12], lP: [0.7, -0.1, -0.75] }),
};
const PASS = {
  load: two({ bY: -0.01, yaw: -0.08, spY: -0.14, pitch: 0.03, rH: [-0.12, -0.42, 0.05], rP: [-0.6, -0.2, -0.77] }),
  held: two({ bY: 0.005, bZ: -0.03, pitch: 0.16, spX: 0.04, yaw: -0.2, hip: 0.06, spY: -0.28, lF: [0.1, ANK, 0.12], rF: [-0.14, ANK, -0.26], rH: [-0.27, -0.32, -0.12], rP: [-0.4, -0.45, -0.8], lH: [0.08, -0.46, -0.06] }),
  tight: two({ bY: 0.0, bZ: -0.04, pitch: 0.17, spX: 0.05, yaw: -0.24, hip: 0.08, spY: -0.36, lF: [0.1, ANK, 0.12], rF: [-0.14, ANK, -0.28], rH: [-0.31, -0.27, -0.17], rP: [-0.4, -0.45, -0.8], lH: [0.08, -0.46, -0.08] }),
  mid: two({ e: 'i', bY: -0.05, bZ: 0.0, pitch: 0.17, spX: 0.05, yaw: -0.02, hip: 0.18, spY: -0.24, lF: [0.13, ANK, 0.44], rF: [-0.15, ANK, -0.3], rH: [-0.44, -0.13, 0.0], rP: [-0.55, -0.6, -0.5], lH: [0.08, -0.45, -0.1] }),
  on: two({ bY: -0.08, bZ: 0.06, pitch: 0.15, spX: 0.05, yaw: 0.22, hip: 0.14, spY: 0.04, lF: [0.14, ANK, 0.54], rF: [-0.16, ANK, -0.28], rFy: -0.3, rP: [-0.7, -0.65, 0.1], lH: [0.09, -0.44, -0.12] }),
  hit: two({ bY: -0.09, bZ: 0.1, pitch: 0.14, spX: 0.04, yaw: 0.38, hip: 0.14, spY: 0.24, lF: [0.14, ANK, 0.54], rF: [-0.16, ANK, -0.28], rFy: -0.2, rP: [-0.7, -0.6, 0.3], lH: [0.09, -0.44, -0.14] }),
};
/** A lunge's keys (`k`: its poses; `over`: how far past the fight's hand his own is aimed, m). */
const lunge = (k, over) => (old, b, beats) => {
  const c = b.def.cock ?? 0.8, w = 1 - c, go = carried(b, beats), D = b.def.dash, on = { lG: [go, b.impact - (D ? 0 : 0.085)], rG: [go, b.impact - (D ? 0 : 0.02)] }; // (a dash: not before he is there, or that foot goes up again after him)
  return [
    [Math.min(0.16, c * 0.25), { ...k.load, ...on, gather: true }],
    [Math.min(0.34, c * 0.5), { ...k.held, ...on, e: 'o' }],
    [c, { ...mix(k.held, k.tight, 0.8), e: 's' }],
    [c + w * 0.4, k.mid],
    [c + w * 0.8, { ...onHim(k.on, old, c + w * 0.8, false, over), e: 'l' }],
    [1, { ...onHim(k.hit, old, 1, false, over), e: 'l' }],
    [1.5, { ...onHim(sunk(k.hit), old, 1, false, over), e: 'o' }],
  ];
};
const sunk = (k) => ({ ...k, bY: k.bY - 0.02, bZ: k.bZ + 0.015, spX: (k.spX ?? 0) + 0.02 });

// The thread: he has it in his open hand, takes the slack up with the elbow, and the hips pull; what comes with it he meets with the
// heel of the same hand
const YANK = {
  out: two({ bZ: 0.0, yaw: -0.02, spY: 0.14, lF: GUARD_D.lF, rF: GUARD_D.rF, rFy: -0.42, rH: [0.03, -0.1, 0.5], rP: [-0.45, -0.85, -0.25] }),
  taut: two({ bZ: -0.02, yaw: -0.04, spY: 0.08, lF: GUARD_D.lF, rF: GUARD_D.rF, rFy: -0.42, rH: [0.03, -0.12, 0.47], rP: [-0.45, -0.85, -0.25] }),
  pull: two({ bY: -0.015, bZ: -0.07, yaw: -0.2, hip: -0.06, spY: -0.2, lF: [0.1, ANK, 0.05], rF: [-0.16, ANK, -0.14], rFy: -0.55, rH: [0.03, -0.24, 0.17], rP: [-0.4, -0.5, -0.77] }),
  coil: two({ bY: -0.03, bZ: -0.04, pitch: 0.05, yaw: -0.27, hip: 0.08, spX: 0.02, spY: -0.36, lF: [0.11, ANK, 0.26], rF: [-0.15, ANK, -0.2], rFy: -0.55, rH: [0.02, -0.29, 0.09], rP: [-0.4, -0.4, -0.82] }),
  mid: two({ e: 'i', bY: -0.05, bZ: 0.0, pitch: 0.07, yaw: -0.04, hip: 0.18, spX: 0.03, spY: -0.2, lF: [0.12, ANK, 0.32], rF: [-0.15, ANK, -0.24], rFy: -0.45, rH: [0.04, -0.25, 0.24], rP: [-0.5, -0.6, -0.6] }),
  on: two({ bY: -0.055, bZ: 0.03, pitch: 0.09, yaw: 0.12, hip: 0.14, spX: 0.04, spY: 0.1, lF: [0.12, ANK, 0.34], rF: [-0.15, ANK, -0.28], rFy: -0.35, rP: [-0.55, -0.75, -0.3], lH: [0.08, -0.46, -0.08] }),
  hit: two({ bY: -0.06, bZ: 0.045, pitch: 0.1, yaw: 0.18, hip: 0.14, spX: 0.05, spY: 0.2, lF: [0.12, ANK, 0.34], rF: [-0.15, ANK, -0.28], rFy: -0.35, rP: [-0.55, -0.8, -0.25], lH: [0.09, -0.46, -0.12] }),
};
const yank = (old, b) => {
  const c = b.def.cock ?? 0.8, w = 1 - c, k = YANK;
  return [
    [0.12, { ...k.out, e: 'o' }],
    [0.4, { ...k.taut, e: 's' }],
    [0.6, { ...k.pull, e: 'o' }],
    [c, { ...k.coil, e: 's' }],
    [c + w * 0.4, k.mid],
    [c + w * 0.8, { ...onHim(k.on, old, c + w * 0.8, false, -0.06), e: 'l' }],
    [1, { ...onHim(k.hit, old, 1, false, 0.06), e: 'l' }],
    [1.5, { ...onHim(sunk(k.hit), old, 1, false, 0.045), e: 'o' }],
  ];
};

const rise = () => RISE;
const spark = lunge(SPARK, 0.05);

/** Point blank: the point burns in his palm, low beside the hip; out of the blink he stands long already, and drives it out. */
const BLANK = {
  load: two({ bY: 0, bZ: -0.02, yaw: -0.16, hip: 0.04, spY: -0.18, lF: [0.12, ANK, 0.28], rF: [-0.15, ANK, -0.24], rFy: -0.6, rH: [-0.01, -0.36, 0.08], rP: [-0.4, -0.2, -0.9] }),
  held: two({ bY: -0.005, bZ: -0.035, pitch: 0.04, yaw: -0.28, hip: 0.06, spX: 0.02, spY: -0.34, lF: [0.12, ANK, 0.28], rF: [-0.15, ANK, -0.24], rFy: -0.6, rH: [0.01, -0.32, 0.12], rP: [-0.42, -0.3, -0.85] }),
  tight: two({ bY: -0.015, bZ: -0.055, pitch: 0.05, yaw: -0.33, hip: 0.08, spX: 0.03, spY: -0.43, lF: [0.12, ANK, 0.28], rF: [-0.15, ANK, -0.24], rFy: -0.6, rH: [0.0, -0.31, 0.06], rP: [-0.42, -0.3, -0.85] }),
  mid: YANK.mid, on: YANK.on, hit: YANK.hit,
};
const blank = (old, b, beats) => lunge(BLANK, 0)(old, b, beats).map(([u, { lG, rG, ...k }]) => [u, { ...k, lF: [0.12, ANK, 0.3] }]);

// ---------------------------------------------------------------- his feints and stamps
/** Half a step: the knee comes up as if it would go on, and he is gone. */
const half = () => [
  [0.3, { ...one({ bY: -0.01, yaw: -0.16, lF: [0.1, ANK, 0.05], rF: [-0.15, ANK + 0.07, 0.0], rK: [-0.2, 0.3, 1], rT: 0.45, rH: [-0.04, -0.44, 0.04] }), gather: true }],
  [0.74, one({ e: 'o', bY: 0.03, yaw: -0.2, spY: -0.1, pitch: -0.05, lF: [0.1, ANK, 0.05], rF: [-0.12, 0.44, 0.2], rK: [0, 1, 0.55], rT: 0.5, rH: [0.02, -0.3, 0.14], rP: [-0.4, -0.35, -0.85] })],
  [1, one({ bY: 0.035, yaw: -0.22, spY: -0.13, pitch: -0.06, lF: [0.1, ANK, 0.05], rF: [-0.12, 0.46, 0.19], rK: [0, 1, 0.55], rT: 0.5, rH: [0.02, -0.29, 0.12], rP: [-0.4, -0.35, -0.85] })],
  [2, two({ bY: 0.0, bZ: -0.03, yaw: -0.2, spY: -0.2, lF: [0.1, ANK, 0.07], rF: [-0.14, ANK, 0.04], rH: [0.02, -0.33, 0.1], rP: [-0.4, -0.35, -0.85] })],
];
/** Gone, and there: he takes the step he was on, and his knees give a finger's width as he stands. */
const drift = () => [
  [0.42, { ...GUARD_D, idle: 1, bZ: 0.075, bY: 0.012, pitch: 0.03, rF: [-0.17, ANK + 0.035, 0.09], rT: 0.3, gather: true }],
  [0.62, { ...GUARD_D, idle: 1, bZ: 0.075, bY: -0.004, pitch: 0.02, spX: 0.0 }],
  [1.3, { ...GUARD_D, idle: 1, bZ: 0.065, bY: -0.022, pitch: 0.0, spX: 0.0, e: 'o' }],
];

/** Both his feet on the road, the right one struck down ahead: the hips fall first, the foot after them, and the knees take it. */
const STOMP = {
  load: one({ bY: -0.02, yaw: -0.12, lF: [0.1, ANK, 0.03], rF: [-0.16, ANK + 0.06, 0.05], rK: [-0.25, 0.3, 1], rT: 0.4 }),
  held: one({ bY: 0.03, yaw: -0.08, pitch: -0.05, bZ: 0.0, hipZ: -0.1, spX: 0.0, spZ: 0.09, hdX: 0.06, lF: [0.1, ANK, 0.03], rF: [-0.15, 0.6, 0.27], rK: [-0.12, 1, 0.5], rT: -0.2, rH: [-0.1, -0.44, 0.02], rP: [-0.6, -0.1, -0.8] }),
  high: one({ bY: 0.042, yaw: -0.07, pitch: -0.07, bZ: -0.005, hipZ: -0.12, spX: 0.0, spZ: 0.1, hdX: 0.08, lF: [0.1, ANK, 0.03], rF: [-0.15, 0.67, 0.26], rK: [-0.12, 1, 0.5], rT: -0.28, rH: [-0.13, -0.42, 0.03], rP: [-0.65, -0.1, -0.75] }),
  mid: one({ e: 'i', bY: -0.01, yaw: -0.05, pitch: 0.0, bZ: 0.05, hipZ: -0.06, spX: 0.02, spZ: 0.06, hdX: 0.1, lF: [0.1, ANK, 0.03], rF: [-0.18, 0.46, 0.3], rK: [-0.2, 0.9, 0.6], rT: -0.2, rH: [-0.12, -0.44, 0.06] }),
  hit: one({ bY: -0.06, yaw: 0.0, pitch: 0.08, bZ: 0.11, hipZ: 0.02, spX: 0.05, spZ: 0, hdX: 0.14, lF: [0.1, ANK, 0.02], lK: [0.3, 0, 1], rF: [-0.2, ANK, 0.27], rK: [-0.35, 0.1, 1], rFy: -0.3, rT: 0, rH: [-0.08, -0.45, 0.14], rP: [-0.7, -0.3, -0.65], lH: [0.1, -0.44, 0.1] }),
  sunk: one({ bY: -0.1, yaw: 0.0, pitch: 0.13, bZ: 0.115, hipZ: 0.02, spX: 0.08, spZ: 0, hdX: 0.12, lF: [0.1, ANK, 0.02], lK: [0.35, 0, 1], rF: [-0.2, ANK, 0.27], rK: [-0.4, 0.1, 1], rFy: -0.3, rT: 0, rH: [-0.07, -0.44, 0.18], rP: [-0.7, -0.3, -0.65], lH: [0.1, -0.43, 0.14] }),
};
const stomp = (old, b, beats) => {
  const c = b.def.cock ?? 0.8, w = 1 - c, k = STOMP;
  return [
    [0.17, { ...k.load, gather: true }],
    [0.46, { ...k.held, e: 'o' }],
    [c, { ...k.high, e: 's' }],
    [c + w * 0.5, k.mid],
    [1, { ...k.hit, e: 'l' }],
    [1.35, { ...k.sunk, e: 'o' }],
    [1.75, { ...mix(k.sunk, k.hit, 0.3), e: 's' }],
  ];
};
/** Up out of a stamp: the hips rise over the front foot and that foot comes home, the hand of that side still ahead of him. */
const OUT_OF_STAMP = [
  [0.42, one({ bY: -0.015, bX: 0.05, bZ: 0.08, yaw: -0.08, pitch: 0.03, hipZ: 0.04, spZ: -0.03, lF: [0.1, ANK, 0.02], rF: [-0.19, ANK + 0.05, 0.22], rFy: -0.35, rT: 0.3, rH: [-0.05, -0.48, 0.12], rP: [-0.6, -0.2, -0.78] })],
  [0.85, { ...GUARD_D, bZ: 0.06, bY: 0.01, rH: OUT.rH, rP: OUT.rP, lH: OUT.lH, lP: OUT.lP }],
];
/** His heel into the road, his hands where they are: the foot no higher than it needs. */
const heel = () => [
  [0.22, { ...STOMP.load, gather: true }],
  [0.5, { ...STOMP.held, bY: 0.032, rF: [-0.15, 0.45, 0.18], rK: [-0.15, 0.9, 0.7], rT: -0.3, spX: -0.02, hdX: -0.02, e: 'o' }],
  [0.82, { ...STOMP.high, bY: 0.04, rF: [-0.15, 0.49, 0.17], rK: [-0.15, 0.9, 0.7], rT: -0.35, spX: -0.03, hdX: -0.04, e: 's' }],
  [1, one({ e: 'i', bY: 0.0, yaw: -0.1, pitch: 0.02, bZ: 0.07, hipZ: 0.03, spZ: -0.01, hdX: 0.05, lF: [0.1, ANK, 0.03], rF: [-0.17, ANK, 0.18], rFy: -0.3, rK: [-0.25, 0.1, 1], rT: -0.1 })],
  [1.35, one({ e: 'o', bY: -0.03, yaw: -0.1, pitch: 0.05, bZ: 0.075, hipZ: 0.04, spX: 0.02, spZ: -0.02, hdX: 0.13, lF: [0.1, ANK, 0.03], rF: [-0.17, ANK, 0.18], rFy: -0.3, rK: [-0.25, 0.1, 1] })],
  [2.3, { ...CALM, bZ: 0.065, bY: 0.005 }],
];
/** Both palms into the road: the arms go up together, the heels leave it, and he folds over his hips until his hands are on it. */
const PLANT = {
  out: two({ bY: 0.0, bZ: 0.01, pitch: 0.02, yaw: 0, hip: 0, hipZ: 0, spX: 0.02, spY: 0, spZ: 0, lF: [0.19, ANK, 0.17], rF: [-0.19, ANK, -0.13], rFy: -0.5, lFy: 0.35, rH: [0.03, -0.27, 0.27], rP: [-0.75, -0.5, -0.3], lH: [-0.03, -0.29, 0.26], lP: [0.75, -0.5, -0.3] }),
  up: two({ bY: 0.02, bZ: 0.0, pitch: -0.08, yaw: 0, hip: 0, hipZ: 0, spX: -0.08, spY: 0, spZ: 0, lF: [0.19, ANK, 0.17], rF: [-0.19, ANK, -0.13], rFy: -0.5, lFy: 0.35, rH: [0.02, 0.36, 0.24], rP: [-0.8, 0.0, 0.4], lH: [-0.02, 0.3, 0.28], lP: [0.8, -0.1, 0.4] }),
  high: two({ bY: 0.03, bZ: -0.015, pitch: -0.13, yaw: 0, hip: 0, hipZ: 0, spX: -0.12, spY: 0, spZ: 0, lF: [0.19, ANK, 0.17], rF: [-0.19, ANK, -0.13], rFy: -0.5, lFy: 0.35, rH: [0.05, 0.47, 0.13], rP: [-0.8, 0.1, 0.4], lH: [-0.05, 0.47, 0.14], lP: [0.8, 0.1, 0.4] }),
  mid: two({ e: 'i', bY: -0.16, bZ: 0.0, pitch: 0.5, yaw: 0, hip: 0, hipZ: 0, spX: 0.12, spY: 0, spZ: 0, hdX: -0.25, lF: [0.19, ANK, 0.17], rF: [-0.19, ANK, -0.13], rFy: -0.5, lFy: 0.35, lK: [0.5, 0, 1], rK: [-0.6, 0, 1], rH: [0.06, 0.25, 0.42], rP: [-0.9, 0, 0.2], lH: [-0.06, 0.25, 0.42], lP: [0.9, 0, 0.2] }),
  hit: two({ bY: -0.44, bZ: 0.02, pitch: 1.28, yaw: 0, hip: 0, hipZ: 0, spX: 0.38, spY: 0, spZ: 0, hdX: -0.55, lF: [0.19, ANK, 0.17], rF: [-0.19, ANK, -0.13], rFy: -0.5, lFy: 0.35, lK: [0.6, 0, 1], rK: [-0.7, 0, 1], rP: [-0.9, 0.3, 0.2], lP: [0.9, 0.3, 0.2] }),
};
/** (his palms: this far apart, off the road at the wrist, ahead of him) */
const FLAT = [0.13, 0.06, 0.53];
const down = (q, y = 0) => ({ ...q, bY: q.bY + y, rH: handFor({ ...q, bY: q.bY + y }, [-FLAT[0], FLAT[1], FLAT[2]]), lH: handFor({ ...q, bY: q.bY + y }, FLAT, false) });
const plant = (old, b) => {
  const c = b.def.cock ?? 0.8, w = 1 - c, k = PLANT;
  return [
    [0.06, { ...KICK.knee.down, bY: 0.01, lO: 0 }],
    [0.24, { ...k.out, lO: 1, e: 's' }],
    [0.44, { ...k.up, e: 's' }],
    [c - 0.06, { ...k.high, e: 'o' }],
    [c, { ...k.high, bY: 0.035 }],
    [c + w * 0.55, k.mid],
    [1, { ...down(k.hit), e: 'l' }],
    [1.35, { ...down(k.hit, 0.03), e: 'o' }],
  ];
};
/** He pushes himself off his palms, the hips go up over the feet, then the back unrolls, the head last. */
const OFF_ROAD = [
  [0.1, down(PLANT.hit, 0.06)],
  [0.44, two({ bY: -0.21, bZ: -0.02, pitch: 0.98, hip: 0, spX: 0.36, hdX: -0.5, lF: [0.18, ANK, 0.16], rF: [-0.19, ANK, -0.12], rFy: -0.5, lFy: 0.32, rH: [0.0, -0.42, 0.3], rP: [-0.7, 0.1, -0.7], lH: [0.0, -0.42, 0.3], lP: [0.7, 0.1, -0.7] })],
  [0.82, two({ bY: -0.055, bZ: -0.01, pitch: 0.42, yaw: -0.05, hip: 0, spX: 0.24, hdX: -0.3, lF: [0.16, ANK, 0.14], rF: [-0.18, ANK, -0.09], rFy: -0.48, lFy: 0.28, rH: [-0.02, -0.47, 0.18], rP: [-0.6, -0.1, -0.8], lH: [0.02, -0.47, 0.18], lP: [0.6, -0.1, -0.8] })],
  [1.18, two({ bY: 0.0, bZ: 0.0, pitch: 0.08, yaw: -0.12, spX: 0.07, hdX: -0.06, hipZ: 0.05, spZ: -0.07, lF: [0.13, ANK, 0.1], rF: [-0.17, ANK, -0.02], rFy: -0.45, lFy: 0.2, rH: OUT.rH, rP: OUT.rP, lH: OUT.lH, lP: OUT.lP })],
];

// ---------------------------------------------------------------- what he does with a hand from where he stands
// He does not step for a spell. The hand comes out of its pocket elbow first, and the shoulder goes with it; where he points or
// throws, the hips turn a little, the chest after them, then the elbow, and the hand last. The rest of him goes on breathing.
const CALM = { ...GUARD_D, bY: 0.008, bZ: 0.045, pitch: -0.01, spX: -0.02, rH: OUT.rH, rP: OUT.rP, lH: OUT.lH, lP: OUT.lP };
/** Pose `q` as he stands, his right hand (and his left) at a place in the model (m). */
const calm = (q, R, L) => {
  const k = facing(CALM, q);
  if (R) k.rH = handFor(k, R);
  if (L) k.lH = handFor(k, L, false);
  return k;
};
const UNDER = [-0.42, -0.86, -0.28]; // the elbow hangs under the hand
/** As it leaves the pocket, up past the belt. */
const leaving = calm({ rS: 'hang', rW: [0.3, 0, 0], yaw: -0.14, spY: -0.02, rP: [-0.5, -0.3, -0.8] }, [-0.25, 1.05, 0.2]);

/** The Cast: the point is at his fingers beside the temple, and leaves them as the arm opens; he holds the hand out after it, and
 *  the fingers close as it bursts. */
const GONE = 0.35; // (of its wind-up: the point has left him, tuningSpells.js `fix`)
const cast = (old) => {
  const off = GONE, to = calm({ bZ: 0.055, bY: 0.005, yaw: 0.02, hip: 0.12, spX: 0.0, spY: 0.14, rS: 'open', rW: [1.0, 0.45, 0], rP: [-0.5, -0.84, -0.2] });
  return [
    [0.07, { ...leaving, gather: true }],
    [off * 0.66, { ...calm({ rS: 'half', rW: [0.0, 0.35, 0], bZ: 0.02, yaw: -0.24, hip: 0.04, spY: -0.22, rP: [-0.42, -0.8, 0.42] }, [-0.27, 1.65, 0.13]), e: 'o' }],
    [off * 0.84, { ...calm({ rS: 'half', rW: [0.1, 0.55, 0], bZ: 0.01, yaw: -0.27, hip: 0.05, spY: -0.3, rP: [-0.42, -0.8, 0.42] }, [-0.29, 1.66, 0.07]), e: 's' }],
    [off * 0.93, calm({ rS: 'open', rW: [0.5, 0.6, 0], e: 'i', bZ: 0.05, yaw: -0.1, hip: 0.13, spY: -0.1, rP: [-0.42, -0.9, 0.1] }, [-0.19, 1.6, 0.34])],
    [off * 1.04, { ...beside(to, old, [0, 0.0, 0.045]), e: 'l' }],
    [off * 1.04 + 0.12, { ...beside({ ...to, rW: [1.1, -0.15, 0] }, old, [0.02, -0.04, 0.045]), e: 'o' }],
    // (it draws in and up a little as if by a thread, and the fingers close on it)
    [0.68, { ...beside({ ...to, rW: [1.05, 0.0, 0], bZ: 0.05, spY: 0.1 }, old, [-0.01, -0.015, 0.0]), e: 's' }],
    [0.93, { ...beside({ ...to, rW: [0.95, 0.25, 0], bZ: 0.035, yaw: -0.02, spY: 0.05, spX: -0.02 }, old, [-0.03, 0.02, -0.055]), e: 's' }],
    [1, { ...beside({ ...to, rS: 'fist', rW: [1.1, -0.1, 0], spY: 0.13 }, old, [0, -0.01, 0.04]), e: 's' }],
    [1.5, { ...beside({ ...to, rS: 'fist', rW: [1.0, -0.2, 0], bZ: 0.05, spY: 0.1 }, old, [-0.01, -0.06, 0.0]), e: 'o' }],
    [2.6, { ...CALM, rS: 'hang', rW: REST, settle: true }],
  ];
};
/** Pose `k` with its hand where the fight's is at the blow, `o` (m) off it. */
const beside = (k, old, o) => {
  const a = handOf(between(old, 1));
  return { ...k, rH: handFor(k, [a[0] + o[0], a[1] + o[1], a[2] + o[2]]) };
};
/** The Draw: a finger goes up beside his eye and the knot is open; it draws in to him, against a weight, and is let fall. */
const draw = (old) => {
  const to = calm({ rS: 'two', rW: [1.15, -0.45, 0], bZ: 0.05, yaw: -0.08, hip: 0.06, spY: 0.06, hdX: 0.0, rP: UNDER });
  return [
    [0.045, { ...leaving, gather: true }],
    [0.115, { ...calm({ rS: 'two', rW: [0.5, 0.15, 0], yaw: -0.14, spY: 0.0, hdX: -0.06, rP: UNDER }, [-0.18, 1.7, 0.42]), e: 'o' }],
    [0.3, { ...calm({ rS: 'two', rW: [0.5, 0.2, 0], bZ: 0.05, yaw: -0.13, spY: 0.02, hdX: -0.07, rP: UNDER }, [-0.18, 1.725, 0.43]), e: 's' }],
    [0.55, { ...calm({ rS: 'two', rW: [0.3, -0.35, 0], bZ: 0.03, yaw: -0.2, spY: -0.06, hdX: -0.04, rP: [-0.6, -0.76, -0.2] }, [-0.17, 1.66, 0.31]), e: 's' }],
    [0.78, { ...calm({ rS: 'two', rW: [0.2, -0.5, 0], bZ: 0.01, yaw: -0.26, hip: 0.03, spY: -0.15, hdX: -0.03, rP: [-0.7, -0.68, -0.15] }, [-0.17, 1.6, 0.2]), e: 's' }],
    [0.88, { ...calm({ rS: 'two', rW: [0.2, -0.3, 0], bZ: 0.005, bY: 0.013, yaw: -0.28, hip: 0.04, spY: -0.18, hdX: -0.03, rP: [-0.7, -0.68, -0.15] }, [-0.175, 1.615, 0.18]), e: 's' }],
    [0.95, calm({ rS: 'two', rW: [0.7, 0.3, 0], e: 'i', bZ: 0.04, yaw: -0.15, hip: 0.08, spY: -0.05, rP: [-0.5, -0.86, -0.1] }, [-0.175, 1.53, 0.37])],
    [1, { ...beside(to, old, [0, 0, 0.03]), e: 'l' }],
    [1.35, { ...beside({ ...to, bY: 0.005 }, old, [0.0, -0.045, 0.03]), e: 'o' }],
    [2, { ...beside({ ...to, rW: [1.0, -0.2, 0], bY: 0.01 }, old, [0.0, -0.03, 0.01]), e: 's' }],
  ];
};
/** The Wrecking Knot: the finger goes out to where it will start and takes it across (`aim`: the arm goes after it, live). */
const wreck = (old) => {
  const to = calm({ rS: 'two', rW: [1.0, -0.1, 0], bZ: 0.05, yaw: -0.08, hip: 0.04, spY: 0.05, rP: UNDER });
  return [
    [0.05, { ...leaving, aim: 0, gather: true }],
    [0.14, { ...calm({ rS: 'two', rW: [0.5, 0.15, 0], yaw: -0.14, spY: 0.0, hdX: -0.05, rP: UNDER }, [-0.19, 1.68, 0.4]), aim: 0, e: 'o' }],
    [0.29, { ...calm({ rS: 'two', rW: [0.5, 0.2, 0], yaw: -0.14, spY: 0.01, hdX: -0.05, rP: UNDER }, [-0.19, 1.7, 0.41]), aim: 0, e: 's' }],
    [0.45, { ...calm({ rS: 'two', rW: [1.0, -0.1, 0], bZ: 0.045, yaw: -0.12, spY: 0.02, rP: UNDER }, [-0.18, 1.52, 0.5]), aim: 1, e: 's' }],
    [0.62, { ...calm({ rS: 'two', rW: [1.0, 0.1, 0], bZ: 0.045, yaw: -0.12, spY: 0.02, rP: UNDER }, [-0.18, 1.5, 0.5]), aim: 1, e: 's' }],
    [1, { ...onHim(to, old, 1, false), aim: 1, e: 's' }],
    [1.8, { ...beside(to, old, [0, 0.0, 0.0]), aim: 1, e: 's' }],
    [2, { ...beside({ ...to, rW: [1.0, -0.6, 0] }, old, [0, -0.12, -0.02]), aim: 0.8, e: 'o' }],
  ];
};
/** The Null: one in each hand; they do not want to meet, and his chest closes over them until they do. Then the right arm goes out
 *  down the line, and he leans on it. */
const ROUND = { rS: 'half', rW: [-0.3, 0.25, 0], lS: 'half', lW: [-0.3, 0.25, 0] }; // (each round a ball)
const nul = (old, b) => {
  const feet = { lF: [0.11, ANK, 0.1], rF: [-0.17, ANK, -0.14], rFy: -0.5 }, S = b.F > 0.6 ? 1.4 : 1;
  const line = two({ ...feet, rS: 'two', rW: [0.9, 0.05, 0], bY: -0.01, bZ: 0.0, pitch: 0.04, yaw: 0.02, hip: 0.1, spY: 0.12, hdX: 0.02, rP: [-0.5, -0.82, -0.25] });
  const left = handOf(between(old, 1), false), hang = (q) => ({ ...q, lS: 'hang', lW: REST, lH: handFor(q, [left[0], left[1] - 0.02, left[2]], false), lP: OUT.lP });
  return [
    [0.07, { ...calm({ yaw: -0.08, spY: 0, rP: [-0.5, -0.3, -0.8], lP: [0.5, -0.3, -0.8] }, [-0.25, 1.08, 0.24], [0.26, 1.03, 0.2]), gather: true }],
    [0.19, { ...calm({ yaw: -0.06, hip: 0.02, spY: 0.02, hdX: 0.03, rP: [-0.6, -0.78, -0.2], lP: [0.6, -0.78, -0.2], ...ROUND }, [-0.13, 1.42, 0.33], [0.15, 1.42, 0.32]), e: 'o' }],
    [0.42, { ...calm({ yaw: -0.05, hip: 0.02, spY: 0.02, spX: -0.03, hdX: 0.03, rP: [-0.62, -0.77, -0.2], lP: [0.62, -0.77, -0.2], ...ROUND }, [-0.16, 1.44, 0.34], [0.18, 1.44, 0.33]), e: 's' }],
    [0.6, { ...calm({ ...feet, bY: 0.005, bZ: 0.0, yaw: -0.05, hip: 0.02, spY: 0.02, spX: 0.0, hdX: 0.04, rP: [-0.66, -0.74, -0.2], lP: [0.66, -0.74, -0.2], ...ROUND }, [-0.12, 1.44, 0.36], [0.14, 1.44, 0.35]), e: 's' }],
    [0.81, { ...calm({ ...feet, bY: -0.015, bZ: -0.02, yaw: -0.05, hip: 0.02, spY: 0.02, spX: 0.05, hdX: 0.05, rP: [-0.7, -0.7, -0.2], lP: [0.7, -0.7, -0.2], ...ROUND }, [-0.055, 1.43, 0.38], [0.075, 1.43, 0.37]), e: 's' }],
    [0.92, { ...calm({ ...feet, bY: -0.005, bZ: -0.035, yaw: -0.2, hip: 0.05, spY: -0.14, spX: 0.02, hdX: 0.04, rP: [-0.6, -0.76, -0.25], lP: [0.6, -0.76, -0.25], rS: 'two', rW: [0.3, 0.4, 0], lS: 'half', lW: [0.2, 0.2, 0] }, [-0.13, 1.42, 0.24], [0.07, 1.38, 0.33]), e: 's' }],
    [0.96, hang(calm({ ...feet, e: 'i', bY: -0.01, bZ: -0.01, pitch: 0.02, yaw: -0.06, hip: 0.1, spY: -0.02, rP: [-0.5, -0.82, -0.25] }, [-0.11, 1.44, 0.42]))],
    [1, { ...hang(beside(line, old, [0, 0, 0.03])), e: 'l' }],
    // (it pushes back: the shoulder gives, the hips go on to the leg behind, and he comes back against it)
    [1.14, { ...hang(beside({ ...line, bZ: -0.03, bY: -0.03, spY: 0.02, spX: 0.02 }, old, [-0.01, 0.015, -0.07])), e: 'o' }],
    [1.5 * S, { ...hang(beside({ ...line, bZ: 0.0, bY: -0.02, spY: 0.08, spX: 0.03 }, old, [0, 0, -0.03])), e: 's' }],
    [2, { ...hang(beside({ ...line, bZ: 0.005, bY: -0.01, spY: 0.09 }, old, [0, -0.015, -0.03])), e: 's' }],
  ];
};
/** … the arm comes down, and the leg behind him comes in. */
const lowered = () => [
  [0.4, two({ bY: 0.0, bZ: -0.03, pitch: -0.02, yaw: -0.06, hip: 0.02, spY: 0, lF: [0.1, ANK, 0.08], rF: [-0.17, ANK, -0.06], rFy: -0.45, rH: [-0.01, -0.4, 0.26], rP: [-0.45, -0.5, -0.75], lH: OUT.lH, lP: OUT.lP })],
  [0.85, { ...CALM, bZ: 0.04 }],
];


// ---------------------------------------------------------------- what he does to the city
/** The Kerb: he takes no hand out for it. His face goes up after it as it comes out of the road, and he goes on breathing in under it, one
 *  long slow stretch from his heels, until a nod throws it. (`k`: how far he has gone up) */
const lookUp = (k, q) => ({ ...GUARD_D, bX: 0.035 + 0.012 * k, bY: 0.006 + 0.022 * k, bZ: 0.055 - 0.04 * k, pitch: -0.055 * k, spX: -0.115 * k, spZ: -0.14 + 0.03 * k, hdX: -0.27 * k, hdZ: 0.05 * k, ...q });
const gaze = () => [
  [0.2, { ...lookUp(0.12), gather: true }],
  [0.55, { ...lookUp(0.5), e: 's' }],
  [1, { ...lookUp(0.7), e: 'l' }],
];
const nod = () => [
  [0.5, { ...lookUp(0.88), e: 'l' }],
  [0.84, { ...lookUp(1), e: 'o' }],
  [1, { ...GUARD_D, e: 'l', bY: 0.004, bZ: 0.07, pitch: 0.03, spX: 0.02, hdX: 0.13, hdZ: -0.04 }],
  [1.35, { ...GUARD_D, e: 'o', bY: -0.008, bZ: 0.08, pitch: 0.035, spX: 0.05, hdX: 0.17, hdZ: -0.05 }],
  [2.4, { ...GUARD_D, settle: true }],
];

/** A tower: his open hand comes up under it until the arm is long, and it hangs there; then the elbow comes down to his ribs and the
 *  hand after it, closing, and the knees give as it lands. */
const UP = [-1.25, 0.55, 0], LIFT = [-0.5, -0.8, 0.35];
const raised = (q, R) => calm({ rS: 'open', rW: UP, rP: LIFT, ...q }, R);
const RAISED = raised({ bY: 0.018, bZ: 0.03, pitch: -0.05, yaw: -0.12, hip: 0.05, spX: -0.09, spY: 0.1, spZ: -0.17, hdX: -0.2 }, [-0.2, 1.86, 0.34]);
const raise = () => [
  [0.09, { ...leaving, rS: 'open', rW: [-0.8, 0.3, 0], gather: true }],
  [0.22, raised({ e: 's', yaw: -0.16, spY: -0.02, hdX: -0.06, rP: [-0.5, -0.75, -0.4] }, [-0.23, 1.2, 0.41])],
  // (it is heavy: the hand is a second and a half under it before the arm is long)
  [0.46, raised({ e: 's', bY: 0.01, bZ: 0.045, pitch: -0.02, yaw: -0.15, hip: 0.02, spX: -0.035, spY: 0.03, spZ: -0.145, hdX: -0.11 }, [-0.225, 1.5, 0.45])],
  [0.75, raised({ e: 'l', bY: 0.013, bZ: 0.037, pitch: -0.035, yaw: -0.135, hip: 0.035, spX: -0.06, spY: 0.065, spZ: -0.155, hdX: -0.155 }, [-0.215, 1.68, 0.42])],
  [1, { ...RAISED, bY: 0.016, rH: handFor(RAISED, [-0.205, 1.79, 0.385]), e: 'l' }],
];
/** `f`: from when on it falls (of the wind-up). */
const pull = (f) => (old, b) => {
  const s = (t) => t / b.W, to = calm({ rS: 'fist', rW: [0.2, -0.2, 0], bY: -0.02, bZ: 0.05, pitch: 0.06, yaw: -0.04, hip: 0.1, spX: 0.06, spY: 0.12, spZ: 0.02, hdX: 0.1, rP: [-0.45, -0.8, -0.4] });
  const high = raised({ bY: 0.03, bZ: 0.015, pitch: -0.07, yaw: -0.14, hip: 0.05, spX: -0.12, spY: 0.1, spZ: -0.2, hdX: -0.23, rW: [-1.25, 0.8, 0] }, [-0.2, 1.88, 0.3]);
  return [
    [f * 0.45, { ...RAISED, bY: 0.021, bZ: 0.028, spX: -0.1, rH: handFor(RAISED, [-0.2, 1.84, 0.35]), e: 'l' }],
    [f - s(0.02), { ...high, e: 's' }],
    [f + s(0.05), calm({ e: 'i', rS: 'half', rW: [-0.8, 0.5, 0], bY: 0.01, bZ: 0.04, pitch: 0.0, yaw: -0.12, hip: 0.1, spX: -0.02, spY: 0.0, spZ: -0.08, hdX: -0.1, rP: [-0.5, -0.75, -0.2] }, [-0.23, 1.68, 0.36])],
    [f + s(0.12), { ...beside(to, old, [-0.01, 0.0, 0.02]), e: 'l' }],
    [f + s(0.2), { ...beside({ ...to, bY: -0.03, spX: 0.075, spY: 0.09 }, old, [0.0, -0.05, -0.01]), e: 'o' }],
    [1, { ...beside({ ...to, bY: -0.022 }, old, [0.0, -0.035, 0.0]), e: 's' }],
    [1 + 0.1 / b.F, { ...beside({ ...to, bY: -0.05, spX: 0.09, hdX: 0.08 }, old, [0.0, -0.08, -0.02]), e: 'o' }],
    [2, { ...beside({ ...to, bY: -0.03, spX: 0.05, spY: 0.05 }, old, [-0.01, -0.12, -0.05]), e: 's' }],
  ];
};

/** What turns round him: it comes up with his hands, the palms under it, the elbows by his ribs. */
const HELD_UP = (q, r, l) => calm({ rS: 'open', rW: [-1.3, 0.25, 0], lS: 'open', lW: [-1.3, 0.25, 0], rP: [-0.3, -0.8, -0.5], lP: [0.3, -0.8, -0.5], yaw: -0.1, spY: 0, spZ: -0.08, hipZ: 0.07, ...q }, [-0.41, r, 0.27], [0.42, l, 0.26]);
const conduct = () => [
  [0.09, { ...HELD_UP({ yaw: -0.12, rW: [-0.6, 0.1, 0], lW: [-0.5, 0.1, 0] }, 1.06, 0.98), gather: true }],
  [0.34, { ...HELD_UP({ bY: 0.015, spX: -0.05, hdX: -0.05 }, 1.25, 1.13), e: 'o' }],
  [0.66, { ...HELD_UP({ bY: 0.008, spX: -0.02, hdX: -0.02, yaw: -0.02, spY: 0.09, spZ: -0.05 }, 1.16, 1.25), e: 's' }],
  [1, { ...HELD_UP({ bY: 0.016, spX: -0.045, hdX: -0.03, yaw: -0.14, spY: -0.04, spZ: -0.1 }, 1.26, 1.14), e: 's' }],
];
/** One of them goes: from beside the shoulder, from the other hip, over the top (`kind`), each off the ends of his fingers. */
const throwIt = (kind, last) => (old, b) => {
  const c = 0.8, w = 1 - c, L = [0.28, 1.12, 0.3], low = { lS: 'open', lW: [-1.1, 0.2, 0], lP: [0.42, -0.6, -0.7] };
  const to = calm({ ...low, rS: 'open', rW: [1.1, -0.1, 0], bZ: 0.06, bY: 0.005, yaw: -0.02, hip: 0.12, spY: 0.14, spZ: -0.02, hdX: 0.02, rP: UNDER }, null, L);
  const T = {
    fore: {
      wind: calm({ ...low, rS: 'half', rW: [0.2, 0.6, 0], bZ: 0.025, bY: 0.013, yaw: -0.24, hip: 0.03, spY: -0.26, spX: -0.04, rP: [-0.6, -0.7, -0.3] }, [-0.42, 1.44, 0.1], [0.24, 1.2, 0.36]),
      mid: calm({ ...low, e: 'i', rS: 'half', rW: [0.6, 0.7, 0], bZ: 0.045, yaw: -0.12, hip: 0.12, spY: -0.08, rP: [-0.6, -0.75, -0.1] }, [-0.34, 1.45, 0.34], [0.27, 1.16, 0.33]),
      past: [0.12, -0.1, -0.05], W: [1.2, -0.5, 0],
    },
    back: {
      wind: calm({ ...low, rS: 'half', rW: [0.6, -0.6, 0], bZ: 0.04, bY: 0.007, yaw: 0.1, hip: 0.06, spY: 0.32, spX: 0.0, rP: [-0.6, -0.3, 0.6] }, [0.13, 1.2, 0.3], [0.33, 1.08, 0.24]),
      mid: calm({ ...low, e: 'i', rS: 'half', rW: [0.3, -0.6, 0], bZ: 0.05, yaw: 0.02, hip: 0.0, spY: 0.18, rP: [-0.7, -0.4, 0.4] }, [-0.02, 1.32, 0.46], [0.31, 1.1, 0.27]),
      past: [-0.16, 0.05, -0.06], W: [-0.2, 0.5, 0],
    },
    over: {
      wind: calm({ ...low, rS: 'half', rW: [0.1, 0.7, 0], bZ: 0.0, bY: 0.022, pitch: -0.07, yaw: -0.26, hip: 0.02, spY: -0.26, spX: -0.12, spZ: -0.18, hdX: -0.04, rP: [-0.75, -0.2, -0.5] }, [-0.36, 1.78, -0.04], [0.2, 1.3, 0.4]),
      mid: calm({ ...low, e: 'i', rS: 'half', rW: [0.6, 0.6, 0], bZ: 0.04, bY: 0.015, pitch: 0.0, yaw: -0.1, hip: 0.14, spY: -0.04, spX: -0.02, spZ: -0.1, rP: [-0.7, -0.5, 0.1] }, [-0.3, 1.76, 0.3], [0.26, 1.2, 0.34]),
      past: [0.1, -0.34, -0.08], W: [1.0, -0.7, 0],
    },
  }[kind];
  const hit = kind === 'over' ? { ...to, bZ: 0.08, bY: -0.01, pitch: 0.06, spX: 0.06, spY: 0.18 } : kind === 'back' ? { ...to, yaw: -0.12, hip: -0.02, spY: -0.02, rW: [0.0, 0.1, 0] } : to;
  return [
    [0.3, { ...mix(HELD_UP({ yaw: -0.12, spX: -0.03 }, 1.24, 1.15), T.wind, 0.25), rS: 'open', e: 's' }],
    [c - 0.12, { ...T.wind, e: 's' }],
    [c, mix(T.wind, { ...T.wind, bZ: T.wind.bZ - 0.01, spY: T.wind.spY * 1.15 }, 1)],
    [c + w * 0.5, T.mid],
    [1, { ...beside(hit, old, [0, 0, 0.0]), e: 'l' }],
    [1.35, { ...beside({ ...hit, rW: T.W, bY: hit.bY - 0.015, spY: hit.spY * 1.2 }, old, T.past), e: 'o' }],
    [2, last ? { ...CALM, rS: 'hang', rW: REST, lS: 'hang', lW: REST, settle: true } : { ...HELD_UP({ yaw: -0.12, spX: -0.03 }, 1.18, 1.14), e: 's' }],
  ];
};

// ---------------------------------------------------------------- the changes of his phases
/** The band comes off: a finger goes under it at his temple, he dips his face into the hand, pulls it down to his throat and shakes the
 *  hair out of his eyes. */
const unveil = () => {
  const at = (q, R) => calm({ lH: IN.lH, lP: IN.lP, rS: 'half', rW: [-0.3, -0.35, 0], rP: [-0.8, -0.35, 0.3], ...q }, R);
  const hook = at({ yaw: -0.12, spX: -0.03, spY: -0.02, hdX: 0.08, hdZ: 0.07, bY: 0.01 }, [-0.13, 1.64, 0.24]);
  return [
    [0.2, { ...GUARD_D, bY: 0.01, spX: -0.02, hdX: 0.03 }],
    [0.34, { ...leaving, lH: IN.lH, lP: IN.lP, e: 's' }],
    [0.54, { ...hook, e: 'o' }],
    [0.72, { ...at({ yaw: -0.09, spX: 0.0, spY: 0.01, hdX: 0.17, hdZ: 0.1, bY: 0.004, rP: [-0.86, -0.18, 0.26] }, [-0.12, 1.625, 0.25]), e: 's' }],
    [0.86, { ...at({ yaw: -0.15, spX: -0.075, spY: -0.06, hdX: -0.02, hdZ: 0.05, bY: 0.02, rP: [-0.84, -0.1, 0.24] }, [-0.138, 1.668, 0.24]), e: 's' }],
    [1, { ...at({ yaw: -0.18, spX: 0.05, spY: 0.0, hdX: 0.2, hdY: -0.06, hdZ: -0.02, bY: 0.005, rS: 'fist', rW: [-0.2, -0.3, 0], rP: [-0.7, -0.65, 0.1] }, [-0.06, 1.47, 0.24]), e: 'i' }],
    [1.25, { ...at({ yaw: -0.18, spX: 0.06, spY: 0.05, hdX: 0.16, hdY: 0.34, hdZ: -0.12, bY: 0.0, rS: 'fist', rW: [-0.2, -0.3, 0], rP: [-0.6, -0.75, 0.0] }, [-0.07, 1.44, 0.25]), e: 'o' }],
    [1.5, { ...at({ yaw: -0.16, spX: 0.01, spY: 0.0, hdX: -0.05, hdY: 0.02, hdZ: 0.08, bY: 0.007, rS: 'fist', rP: [-0.55, -0.75, -0.2] }, [-0.12, 1.36, 0.27]), e: 's' }],
    [2.2, { ...GUARD_D, ...R_OUT, rS: 'hang', rW: REST, home: 2, settle: true }],
  ];
};
/** The sign: the left hand comes up between them, the elbow under it, two fingers up; he has his face bowed over them, and both rise
 *  slowly, the face first, until they are before his mouth. As the world closes he sinks a little under it, and is still. */
const signed = (q, L) => calm({ rH: IN.rH, rP: IN.rP, lW: [0.15, 0.0, 0], lP: [0.5, -0.86, -0.1], yaw: -0.06, spY: -0.04, spZ: -0.08, hdX: 0.03, ...q }, null, L);
const SIGNED = [0.03, 1.5, 0.3];
const sign = () => [
  [0.12, { ...signed({ lP: [0.5, -0.5, -0.7] }, [0.24, 1.08, 0.24]), gather: true }],
  [0.32, { ...signed({ bY: 0.0, spX: 0.02, hdX: 0.15 }, [0.04, 1.37, 0.32]), e: 'o' }],
  [0.65, { ...signed({ bY: 0.006, spX: -0.005, hdX: 0.08 }, [0.035, 1.42, 0.315]), e: 's' }],
  [1, { ...signed({ bY: 0.013, spX: -0.03, hdX: 0.02 }, [0.03, 1.47, 0.305]), e: 'l' }],
];
const closing = () => [
  [0.4, { ...signed({ bY: 0.018, spX: -0.04, hdX: 0.0 }, SIGNED), e: 'l' }],
  [0.8, { ...signed({ bY: 0.028, spX: -0.06, hdX: -0.02 }, [0.03, 1.535, 0.3]), e: 'o' }],
  [1, { ...signed({ bY: 0.0, spX: 0.03, hdX: 0.07 }, [0.02, 1.505, 0.295]), e: 'i' }],
  [1.4, { ...signed({ bY: -0.018, spX: 0.045, hdX: 0.08 }, [0.02, 1.47, 0.3]), e: 'o' }],
  [2, { ...signed({ bY: 0.005, spX: 0.0, hdX: 0.03 }, [0.03, 1.48, 0.3]), home: 3, e: 's' }],
];

// ---------------------------------------------------------------- what each hand is as it goes (drawnHands.js: shape, wrist)
const PUSH = [1.4, 1.1, 0];
/** `T`: { pose: [shape, wrist] or [shape, wrist, his left's shape, its wrist] }, put on the poses of `K`. */
function shaped(K, T) {
  for (const [n, [rS, rW, lS, lW]] of Object.entries(T)) K[n] = { ...K[n], rS, rW, ...(lS ? { lS, lW } : null) };
}
shaped(HAND.palm, { load: ['hang', REST], held: ['half', [1.0, 0.7, 0]], tight: ['half', [1.05, 0.85, 0]], mid: ['open', [1.25, 1.0, 0]], on: ['open', PUSH], hit: ['open', PUSH], back: ['hang', [0.8, 0.1, 0]], home: ['hang', REST] });
shaped(HAND.cross, { load: ['half', [0.2, 0, 0]], held: ['fist', [0.1, -0.1, 0]], tight: ['fist', [0.0, -0.15, 0]], mid: ['fist', [0.7, 0, 0]], on: ['fist', [1.3, 0.05, 0]], hit: ['fist', [1.35, 0.05, 0]], back: ['hang', [0.7, 0, 0]], home: ['hang', REST] });
shaped(HAND.jab, { load: ['half', [0.4, -0.2, 0]], held: ['half', [0.7, -0.55, 0]], tight: ['half', [0.7, -0.7, 0]], mid: ['open', [0.4, -0.6, 0]], on: ['open', [0.0, 0.1, 0]], hit: ['open', [-0.1, 0.45, 0]], back: ['hang', [0.2, 0.1, 0]], home: ['hang', REST] });
shaped(HAND.uppercut, { load: ['hang', REST], held: ['half', [-0.4, -0.1, 0]], tight: ['fist', [-0.6, -0.15, 0]], mid: ['fist', [-1.0, -0.15, 0]], on: ['fist', [-1.3, -0.1, 0]], hit: ['fist', [-1.35, -0.1, 0]], back: ['hang', [-0.3, 0, 0]], home: ['hang', REST] });
shaped(HAND.double, {
  load: ['hang', REST, 'hang', REST], held: ['half', [1.0, 0.7, 0], 'half', [1.0, 0.7, 0]], tight: ['half', [1.05, 0.85, 0], 'half', [1.05, 0.85, 0]], mid: ['open', [1.25, 1.0, 0], 'open', [1.25, 1.0, 0]],
  on: ['open', PUSH, 'open', PUSH], hit: ['open', PUSH, 'open', PUSH], back: ['hang', [0.8, 0.1, 0], 'hang', [0.8, 0.1, 0]], home: ['hang', REST, 'hang', REST],
});
shaped(SPARK, { load: ['half', REST], held: ['fist', [0.1, -0.1, 0]], tight: ['fist', [0.0, -0.15, 0]], mid: ['fist', [0.6, -0.05, 0]], on: ['fist', [1.25, 0.05, 0]], hit: ['fist', [1.35, 0.05, 0]] });
shaped(PASS, { load: ['hang', REST], held: ['half', [0.2, 0.2, 0]], tight: ['open', [0.1, 0.3, 0]], mid: ['open', [0.0, 0.25, 0]], on: ['open', [0.0, 0.0, 0]], hit: ['open', [0.0, -0.3, 0]] });
shaped(YANK, { out: ['open', [-0.8, 0.15, 0]], taut: ['fist', [-0.2, 0, 0]], pull: ['fist', [-0.3, -0.2, 0]], coil: ['half', [0.8, 0.4, 0]], mid: ['open', [1.25, 0.85, 0]], on: ['open', PUSH], hit: ['open', PUSH] });
shaped(BLANK, { load: ['half', [-0.6, 0.2, 0]], held: ['half', [-0.9, 0.35, 0]], tight: ['half', [-0.8, 0.45, 0]], mid: ['open', [0.7, 0.9, 0]], on: ['open', PUSH], hit: ['open', PUSH] });
shaped(PLANT, {
  out: ['half', [0.8, 0.2, 0], 'half', [0.8, 0.2, 0]], up: ['open', [0.9, 0.4, 0], 'open', [0.9, 0.4, 0]], high: ['open', [1.0, 0.6, 0], 'open', [1.0, 0.6, 0]],
  mid: ['open', [1.2, 0.9, 0], 'open', [1.2, 0.9, 0]], hit: ['open', [1.4, 1.35, 0], 'open', [1.4, 1.35, 0]],
});
RISE[0][1] = { ...RISE[0][1], rS: 'hang', rW: [0.8, 0.1, 0] };
for (const k of [1, 2]) OFF_ROAD[k][1] = { ...OFF_ROAD[k][1], rS: 'hang', rW: [0.9, 0.1, 0], lS: 'hang', lW: [0.9, 0.1, 0] };

const moves = {
  darkSpark: { beats: [spark], recovery: rise },
  doubleSpark: { beats: [spark, spark], recovery: rise },
  passThrough: { beats: [lunge(PASS, 0)], recovery: rise },
  azureYank: { beats: [yank], recovery: rise },
  crimsonPalm: { beats: [blank], recovery: rise },
  feintPalm: { beats: [half] },
  lazyStep: { beats: [drift] },
  stomp: { beats: [stomp], recovery: () => OUT_OF_STAMP },
  risePlant: { beats: [null, plant], recovery: () => OFF_ROAD },
  roadItself: { beats: [heel] },
  crimsonCast: { beats: [cast] },
  azureDraw: { beats: [draw] },
  wreckingKnot: { beats: [wreck], recovery: () => [[1, { ...CALM, rS: 'hang', rW: REST, aim: 0 }]] }, // (his chest comes back from it before he goes)
  violetNull: { beats: [nul], recovery: lowered },
  lastNull: { beats: [nul], recovery: lowered },
  curbPull: { beats: [gaze, nod] },
  bringDown: { beats: [raise, pull(0.635)] },
  overhead: { beats: [raise, pull(0.61)] },
  theOrbit: { beats: [conduct, throwIt('fore'), throwIt('back'), throwIt('over', true)] },
  castOff: { beats: [conduct, throwIt('fore'), throwIt('back', true)] },
  unveil: { beats: [unveil] },
  measureless: { beats: [sign, closing] },
};

export const DRAWN = { ...D, set: () => D, each, moves };

// ---------------------------------------------------------------- his own clips
/** What he does as a blade comes: one hand half out of its pocket, the palm to it, the elbow in by his ribs; his face leans away from it
 *  and the weight goes on to the leg behind. (`side`: 1 his left, -1 his right; `high`: it comes from over his head) */
function warding(side, high) {
  const l = side > 0, at = high ? [side * 0.17, 1.7, 0.34] : [side * 0.27, 1.24, 0.36], w = high ? [0.9, 0.95, 0] : [1.3, 0.8, 0], pole = [side * 0.35, -0.9, -0.25];
  const q = { bX: 0.015, bY: 0.005, bZ: 0.035, yaw: -0.18 + side * 0.1, hipZ: 0.06, spX: high ? -0.05 : -0.03, spY: side * 0.1, spZ: -0.1 + side * 0.04, hdX: high ? -0.12 : -0.05, hdZ: 0.04 - side * 0.13 };
  return l ? calm({ ...q, rH: IN.rH, rP: IN.rP, lS: 'open', lW: w, lP: pole }, null, at) : calm({ ...q, lH: IN.lH, lP: IN.lP, rS: 'open', rW: w, rP: pole }, at);
}
const WARDS = { ward: warding(1), wardR: warding(-1), wardHigh: warding(1, true) }, MEETS = { ward: 1, wardR: -1, wardHigh: 1, wardHold: 1, clash: 1, deflect: 1 };
/** One of them held up over his footwork (`meeting`). */
const PALM_UP = { l: compileClip([{ t: 0, ...WARDS.ward }], 1, { hold: true }), r: compileClip([{ t: 0, ...WARDS.wardR }], 1, { hold: true }) };
/** ... and it meets what he has round him: the hand gives, the face goes a hair further, and he stands as he stood. */
const metAt = (W, side) => {
  const h = side > 0 ? 'lH' : 'rH', give = (k, z) => ({ ...k, [h]: [k[h][0], k[h][1] + 0.01, k[h][2] - z] });
  return [
    [0, W],
    [0.055, { ...give(W, 0.055), e: 'o', bZ: W.bZ - 0.03, spX: W.spX - 0.05, hdX: W.hdX - 0.07, bY: W.bY - 0.008 }],
    [0.2, { ...give(W, 0.01), bZ: W.bZ - 0.012, e: 's' }],
  ];
};
/** A shove he had not reckoned with: the chest goes, the hands come out of the pockets low and open, one after the other, the elbows
 *  behind them; the right heel catches him half a step back. */
const LOW = { rS: 'open', rW: [0.5, 0.35, 0], lS: 'open', lW: [0.6, 0.3, 0], rP: [-0.45, -0.75, -0.5], lP: [0.45, -0.75, -0.5] };
const BACK_R = { lF: [0.11, ANK, 0.07], rF: [-0.16, ANK, -0.2], rFy: -0.55 };
const startled = (q, R, L) => ({ ...LOW, ...two({ ...LOW, ...BACK_R, ...q }), ...(R ? { rH: handFor(two({ ...BACK_R, ...q }), R) } : null), ...(L ? { lH: handFor(two({ ...BACK_R, ...q }), L, false) } : null) });
const HIT_BACK = startled({ bX: 0.01, bY: -0.025, bZ: -0.08, pitch: -0.1, yaw: -0.2, spX: -0.13, spY: -0.06, spZ: -0.04, hdX: -0.12, hdZ: 0.02 }, [-0.4, 1.16, 0.16], [0.36, 1.06, 0.24]);
const CAUGHT = startled({ bX: 0.0, bY: -0.03, bZ: -0.09, pitch: -0.02, yaw: -0.2, spX: 0.02, spY: -0.04, spZ: -0.05, hdX: 0.03 }, [-0.32, 1.04, 0.24], [0.3, 1.0, 0.26]);
/** On one knee (the left, his hips over it), the other shin upright; his right hand on that knee, the left on the road beside him. */
const DOWN_ON_IT = facing(GUARD_D, {
  bX: 0.02, bY: -0.385, bZ: -0.02, pitch: 0.12, yaw: 0, roll: 0, hip: 0, hipZ: 0, spX: 0.14, spY: 0, spZ: 0, hdX: 0.24, hdZ: 0,
  rF: [-0.14, ANK, 0.41], lF: [0.12, ANK + 0.05, -0.41], rK: [-0.1, 1, 0.3], lK: [0.05, -0.5, 1], rFy: -0.1, lFy: 0.05, lT: 0.0,
  rH: [0.02, -0.38, 0.33], rP: [-0.75, -0.2, -0.5], lH: [0.05, -0.51, 0.08], lP: [0.6, -0.1, -0.75], rS: 'hang', rW: [1.0, 0, 0], lS: 'hang', lW: [0.6, 0, 0],
});
/** His back half to them, his face over his shoulder. */
const TURNED = {
  ...GUARD_D, bX: -0.02, bY: 0.02, bZ: 0.02, yaw: -1.42, hip: -0.08, spX: -0.02, spY: 0.3, spZ: -0.08, hipZ: 0.08, hdY: 1.06, hdX: -0.03, hdZ: 0.1,
  lF: [0.0, ANK, 0.1], rF: [-0.09, ANK, -0.1], lFy: -1.2, rFy: -1.6, rK: [-1, 0, 0.1], lK: [-1, 0, 0.3],
};
/** … and before he has heard them. */
const WAITING = { ...TURNED, spY: 0.06, hdY: 0.16, hdX: 0.17, hdZ: 0.03 };
const TURNS_ROUND = { ...GUARD_D, yaw: -0.18, hip: 0.05 };

/** A step of one foot between two keys: off the floor half way, down a little before the second (partial keys; `r`: his right). */
const stepped = (r, t0, t1, a, b, up = 0.05) => {
  const f = r ? 'rF' : 'lF', m = (i) => a[i] + (b[i] - a[i]) * 0.55;
  return [[t0, { [f]: a }], [t0 + (t1 - t0) * 0.5, { [f]: [m(0), ANK + up, m(2)] }], [t1, { [f]: b }]];
};
const HOME_AT = (r) => (r ? GUARD_D.rF : GUARD_D.lF);
const CLIPS_D = {
  ward: () => metAt(WARDS.ward, 1),
  wardR: () => metAt(WARDS.wardR, -1),
  wardHigh: () => metAt(WARDS.wardHigh, 1),
  clash: () => metAt(WARDS.ward, 1),
  wardHold: () => [[0, WARDS.ward]],
  // the back of the hand takes the blade across in front of him, and is where it was
  deflect: () => [
    [0, WARDS.ward],
    [0.075, { ...calm({ e: 'o', bZ: 0.045, yaw: -0.3, hip: 0.02, spY: -0.2, hdZ: 0.0, rH: IN.rH, rP: IN.rP, lS: 'open', lW: [0.1, 0.5, 0], lP: [0.6, -0.75, 0.1] }, null, [-0.02, 1.36, 0.46]) }],
    [0.14, { ...calm({ e: 's', bZ: 0.045, yaw: -0.3, hip: 0.02, spY: -0.22, hdZ: 0.0, rH: IN.rH, rP: IN.rP, lS: 'open', lW: [-0.1, 0.65, 0], lP: [0.6, -0.75, 0.1] }, null, [-0.09, 1.36, 0.43]) }],
  ],
  // two palms' breadths of steel: his hand flat to it before his chest, and what is behind it: the shoulder, the hips, the leg
  lock: () => {
    const p = (y, z, q = {}) => two({
      bX: 0.02, bY: -0.045 + y, bZ: 0.05 + z, pitch: 0.07 + z, yaw: -0.3, hip: -0.05, spX: 0.05, spY: -0.18, spZ: -0.02, hdX: -0.02, lF: [0.13, ANK, 0.28], rF: [-0.16, ANK, -0.3], rFy: -0.6, lFy: 0.05,
      rH: IN.rH, rP: IN.rP, lS: 'open', lW: [1.35, 1.15, 0], lP: [0.55, -0.8, -0.2], ...q,
    }), at = (k, z) => ({ ...k, lH: handFor(k, [0.05, 1.4, 0.53 + z], false) });
    return [
      [0.1, { ...at(p(0, 0), 0), e: 'o' }],
      [0.55, at(p(-0.012, 0.025, { spX: 0.075 }), 0.02)],
      [0.95, at(p(0.004, -0.02, { spX: 0.03 }), -0.025)],
      [1.4, at(p(-0.018, 0.03, { spX: 0.085 }), 0.03)],
      [1.85, at(p(-0.006, 0.0, { spX: 0.05 }), 0.0)],
      [2.2, at(p(0.0, -0.022, { spX: 0.03 }), -0.03)],
      [3, at(p(-0.025, 0.035, { spX: 0.09 }), 0.035)],
    ];
  },
  stagger: () => [
    [0.07, { ...HIT_BACK, rH: [-0.08, -0.45, 0.1], lH: [0.06, -0.47, 0.1], e: 'o' }],
    [0.15, { ...HIT_BACK, bZ: -0.095, hdX: -0.05, e: 's' }],
    [0.42, { ...CAUGHT, e: 's' }],
    ...stepped(true, 0, 0.09, HOME_AT(true), BACK_R.rF),
    ...stepped(true, 0.46, 0.68, BACK_R.rF, HOME_AT(true)),
  ],
  surprised: () => [
    [0.07, { ...HIT_BACK, rH: [-0.08, -0.45, 0.1], lH: [0.06, -0.47, 0.1], hdX: -0.18, e: 'o' }],
    [0.16, { ...HIT_BACK, bZ: -0.095, hdX: -0.06, e: 's' }],
    [0.45, { ...CAUGHT, hdX: 0.1, e: 's' }], // (he looks at where it went in)
    [0.7, { ...CAUGHT, bY: -0.005, bZ: -0.05, spX: -0.01, hdX: -0.02, rH: [-0.08, -0.47, 0.14], lH: [0.05, -0.49, 0.12], e: 's' }],
    ...stepped(true, 0, 0.09, HOME_AT(true), BACK_R.rF),
    ...stepped(true, 0.7, 0.92, BACK_R.rF, HOME_AT(true)),
  ],
  // the arm that struck is flung off its line, the shoulder after it, and he goes back over his right leg
  recoil: () => [
    [0.09, { ...startled({ bX: 0, bY: -0.01, bZ: -0.09, pitch: -0.1, yaw: -0.42, hip: -0.06, spX: -0.1, spY: -0.2, spZ: -0.08, hdX: -0.1, rF: [-0.2, ANK, -0.32], rFy: -0.8 }, [-0.55, 1.5, 0.06], [0.28, 1.12, 0.26]), rP: [-0.4, -0.7, -0.6], e: 'o' }],
    [0.3, { ...startled({ bX: -0.01, bY: -0.04, bZ: -0.11, pitch: -0.03, yaw: -0.42, hip: -0.02, spX: 0.0, spY: -0.14, spZ: -0.03, hdX: 0.0, rF: [-0.2, ANK, -0.32], rFy: -0.8 }, [-0.5, 1.12, 0.06], [0.26, 1.02, 0.24]), e: 's' }],
    [0.62, { ...startled({ bX: 0.01, bY: -0.01, bZ: -0.05, yaw: -0.28, spY: -0.06, spX: 0, hdX: -0.01, rF: [-0.2, ANK, -0.32], rFy: -0.7 }), rH: [-0.05, -0.49, 0.1], lH: [0.04, -0.5, 0.1], rS: 'hang', lS: 'hang', e: 's' }],
    ...stepped(true, 0, 0.1, HOME_AT(true), [-0.2, ANK, -0.32], 0.06),
    ...stepped(true, 0.6, 0.84, [-0.2, ANK, -0.32], HOME_AT(true)),
  ],
  // thrown back whole: the head goes last and comes last, one leg shoots out behind to catch him, he hangs over it, and comes up
  reeling: () => [
    [0.11, { ...startled({ bX: 0.02, bY: -0.05, bZ: -0.12, pitch: -0.2, yaw: -0.1, spX: -0.14, spY: 0.05, hdX: 0.05, rF: [-0.13, ANK, 0.04], rFy: -0.3, lF: [0.18, ANK, -0.4], lFy: 0.55, lK: [0.4, 0, 1] }, [-0.44, 1.34, 0.2], [0.46, 1.2, 0.16]), e: 'o' }],
    [0.24, { ...startled({ bX: 0.03, bY: -0.09, bZ: -0.16, pitch: -0.14, yaw: -0.06, spX: -0.12, spY: 0.04, hdX: -0.2, rF: [-0.13, ANK, 0.04], rFy: -0.3, lF: [0.18, ANK, -0.4], lFy: 0.55, lK: [0.4, 0, 1] }, [-0.52, 1.18, 0.08], [0.5, 1.12, 0.02]), e: 's' }],
    [0.58, { ...startled({ bX: 0.03, bY: -0.13, bZ: -0.14, pitch: 0.12, yaw: -0.1, spX: 0.14, spY: 0.0, hdX: 0.16, rF: [-0.14, ANK, 0.02], rFy: -0.3, lF: [0.18, ANK, -0.4], lFy: 0.55, lK: [0.4, 0, 1] }, [-0.3, 0.92, 0.26], [0.34, 0.9, 0.12]), rS: 'hang', lS: 'hang', e: 's' }],
    [0.92, { ...startled({ bX: 0.02, bY: -0.05, bZ: -0.08, pitch: 0.06, yaw: -0.16, spX: 0.06, hdX: 0.0, rF: [-0.15, ANK, 0.04], rFy: -0.35, lF: [0.18, ANK, -0.4], lFy: 0.5 }), rH: [-0.04, -0.48, 0.14], lH: [0.05, -0.49, 0.1], rS: 'hang', lS: 'hang', e: 's' }],
    ...stepped(false, 0, 0.12, HOME_AT(false), [0.18, ANK, -0.4], 0.08),
    ...stepped(false, 0.94, 1.2, [0.18, ANK, -0.4], HOME_AT(false)),
  ],
  // his foot is nailed to the road under him: he pitches over the long leg, his hand on that knee, and is thrown up off it
  trampled: () => {
    const over = (y, q = {}) => {
      const k = two({
        bX: 0.03, bY: -0.27 + y, bZ: 0.13, pitch: 0.3, yaw: 0.05, spX: 0.2, spY: 0.05, spZ: 0, hdX: -0.18, lF: [0.18, ANK, 0.6], lFy: 0.05, lK: [0.15, 0.2, 1], rF: [-0.11, ANK, -0.42], rFy: -0.45, rK: [-0.3, -0.1, 1],
        lP: [0.7, 0.1, -0.7], rP: [-0.7, -0.1, -0.7], lS: 'hang', lW: [1.2, 0.2, 0], rS: 'open', rW: [0.7, 0.4, 0], ...q,
      });
      return { ...k, lH: handFor(k, [0.17, 0.66 + y, 0.5], false), rH: handFor(k, [-0.3, 0.6 + y, 0.42]) };
    };
    return [
      [0.1, { ...over(0), e: 'o' }],
      [0.28, { ...over(-0.03, { spX: 0.24, hdX: -0.1 }), e: 's' }],
      [0.72, { ...over(-0.01, { spX: 0.2, hdX: -0.22 }), e: 's' }],
      [0.93, { ...startled({ bX: 0.02, bY: -0.05, bZ: -0.08, pitch: -0.13, yaw: -0.12, spX: -0.13, hdX: -0.02, rF: [-0.17, ANK, -0.34], rFy: -0.6, lF: [0.14, ANK, 0.08] }, [-0.42, 1.2, 0.14], [0.38, 1.1, 0.22]), e: 'o' }],
      [1.15, { ...startled({ bX: 0.0, bY: -0.05, bZ: -0.09, pitch: 0.0, yaw: -0.16, spX: 0.03, hdX: 0.04, rF: [-0.17, ANK, -0.34], rFy: -0.6, lF: [0.14, ANK, 0.08] }, [-0.32, 0.98, 0.18], [0.3, 0.98, 0.2]), e: 's' }],
      ...stepped(false, 0, 0.09, HOME_AT(false), [0.18, ANK, 0.6]),
      ...stepped(false, 0.74, 0.92, [0.18, ANK, 0.6], [0.14, ANK, 0.08], 0.09),
      ...stepped(true, 1.16, 1.4, [-0.17, ANK, -0.34], HOME_AT(true)),
    ];
  },
  broken: () => [
    [0.12, { ...HIT_BACK, bY: -0.06, e: 'o' }],
    [0.46, { ...DOWN_ON_IT, bY: -0.4, spX: 0.2, hdX: 0.36, e: 'i' }],
    [0.75, { ...DOWN_ON_IT, spX: 0.16, hdX: 0.34, e: 'o' }],
    [1.5, { ...DOWN_ON_IT, spX: 0.13, bY: -0.378, hdX: 0.32 }],
    [2.4, { ...DOWN_ON_IT, spX: 0.17, hdX: 0.26 }],
    [2.9, { ...DOWN_ON_IT, spX: 0.12, hdX: -0.12 }],
    [3.6, { ...DOWN_ON_IT, spX: 0.14, hdX: -0.1 }],
    [4.5, { ...DOWN_ON_IT, bY: -0.33, bZ: 0.06, spX: 0.14, hdX: -0.04 }],
  ],
  executed: () => [
    [0, DOWN_ON_IT],
    [0.14, { ...DOWN_ON_IT, e: 'o', pitch: -0.12, bZ: -0.06, spX: -0.16, hdX: 0.1, rH: [-0.1, -0.42, 0.16], lH: [0.14, -0.44, 0.1], rS: 'open', lS: 'open' }],
    [0.26, { ...DOWN_ON_IT, e: 's', pitch: -0.1, bZ: -0.07, spX: -0.12, hdX: -0.24, rH: [-0.14, -0.42, 0.12], lH: [0.18, -0.44, 0.06], rS: 'open', lS: 'open' }],
    [0.75, { ...DOWN_ON_IT, pitch: 0.2, spX: 0.26, hdX: 0.4, bY: -0.41 }],
    [1.2, { ...DOWN_ON_IT, pitch: 0.18, spX: 0.24, hdX: 0.42, bY: -0.405 }],
  ],
  death: () => {
    const f = facing(DOWN_ON_IT, { bY: -0.45, bZ: 0.14, pitch: 0.62, spX: 0.42, hdX: 0.5, lF: [0.12, ANK + 0.02, -0.38] });
    return [
      [0.22, { ...HIT_BACK, e: 'o' }],
      [0.8, { ...DOWN_ON_IT, bY: -0.4, spX: 0.2, hdX: 0.3, e: 'i' }],
      [1.15, { ...DOWN_ON_IT, spX: 0.16, hdX: 0.36, e: 'o' }],
      [1.8, { ...DOWN_ON_IT, spX: 0.18, hdX: 0.5 }],
      [2.6, { ...f, rH: handFor(f, [-0.17, 0.11, 0.62]), lH: handFor(f, [0.17, 0.11, 0.6], false), rP: [-0.9, 0.2, 0], lP: [0.9, 0.2, 0], rS: 'open', lS: 'open', rW: [1.4, 1.2, 0], lW: [1.4, 1.2, 0], e: 's' }],
      [3, { ...f, spX: 0.46, hdX: 0.56, rH: handFor({ ...f, spX: 0.46 }, [-0.17, 0.11, 0.62]), lH: handFor({ ...f, spX: 0.46 }, [0.17, 0.11, 0.6], false), rP: [-0.9, 0.2, 0], lP: [0.9, 0.2, 0], rS: 'open', lS: 'open', rW: [1.4, 1.2, 0], lW: [1.4, 1.2, 0], e: 's' }],
    ];
  },
  // he waits with his back half to whoever comes, his face down; it comes round over the shoulder first, then the chest, the hips, and
  // last one foot and the other (he stood facing them, and was turned away in a tenth of a second as they came)
  meditate: () => [[0, WAITING]],
  intro: () => [
    [0, WAITING],
    [0.12, { ...WAITING, hdX: 0.13 }],
    [0.5, { ...TURNED, bY: 0.024 }],
    [0.78, { ...TURNED, hdZ: 0.17, hdX: -0.06, spX: -0.04, bY: 0.026, e: 's' }],
    [1.05, { ...TURNED, spY: 0.62, hdY: 0.8, hdZ: 0.1, hip: 0.0, yaw: -1.36, spX: -0.01, e: 's' }],
    [1.3, { ...TURNS_ROUND, bX: 0.0, bY: 0.022, bZ: 0.05, yaw: -0.95, hip: 0.1, spY: 0.4, hdY: 0.5, hdZ: 0.05, lF: [0.07, ANK, 0.1], lFy: -0.7, rF: [-0.12, ANK + 0.05, 0.02], rFy: -1.0, rK: [-0.7, 0, 0.7], lK: [-0.6, 0, 0.8], e: 's' }],
    [1.62, { ...TURNS_ROUND, bX: 0.02, yaw: -0.4, hip: 0.08, spY: 0.14, hdY: 0.2, hdZ: 0.04, lF: [0.09, ANK, 0.07], lFy: -0.35, rF: [-0.16, ANK, 0.1], rFy: -0.5, rK: [-0.3, 0, 1], lK: [-0.2, 0, 1], e: 's' }],
    [1.78, { lF: [0.095, ANK + 0.03, 0.05] }],
    [2.0, { ...TURNS_ROUND, spX: 0.01, hdZ: 0.12, lF: [0.1, ANK, 0.035], lFy: 0.12, e: 's' }],
    [2.2, { ...GUARD_D }],
  ],
};

/** The twin of a clip of his (moves.js CLIP): keys of its own, or its keys on the drawn stance. */
export function clipTwin(name, c) {
  const mine = CLIPS_D[name]?.(), k = compileClip((mine ?? c.keys.map(([t, pose]) => [t, onto(pose)])).map(([t, pose]) => ({ t, ...pose })), c.dur, { hold: !!c.hold });
  Object.assign(k.own, { clip: 1, side: MEETS[name] });
  return k;
}
