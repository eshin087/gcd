import * as THREE from 'three';
import { listOf } from '../../../core/math.js';
import { DIM } from '../../player/heroDims.js';
import { chamber, contactOf, mix, room } from '../duelist/drawnParts.js';
import { GUARD_CLIPS } from '../duelist/guard.js';
import { perPhase } from '../duelist/realise.js';
import { rollSole, soleOf } from '../duelist/soles.js';
import { compileClip, completeBeat } from './poses.js';
import { TUNING } from './tuning.js';

// LU WUSHENG AS HE IS DRAWN (`?anatomy=poses`; duelist/twin.js, ADR-boss-anatomy): his own keys for the eye. The fight is read off
// moves.js and form.js; what stands here plays on the same clock, and what strikes is where it was at every contact.
// (Who holds the sword and the scabbard, and both hands on them, is drawnSheath.js, over whatever is keyed here.)
//
//   the free hand   floated open at his chest and flew back at shoulder height: it lies at the sash or on the scabbard, and goes back
//                   to his hip, low, as the other one goes out
//   stances         the back leg was pulled out straight behind him: a shorter stride, his weight between bent legs, the back foot
//                   turned out no further than its knee
//   the raise       he leaned back thirty degrees under it: he stands up into it, the hands go up before his face
//   the kick        a leg swung up from the floor: the knee first
//   the shoulder    it struck with his chest upright: he leans into it, the shoulder ahead of everything
//   the draw        he sinks as fast as a man falls, no faster; the hips turn in the two frames before the cut; past it he settles
//   the way home    up from the lunge with the scabbard's hip, so that the blade's point can come to its mouth
//   on his knees    he sat in the air over them, his shins off the floor: they lie on it, his seat on his heels; he comes up over one foot

const W2B = (wAz, yaw) => wAz - yaw;
const before = (old) => old.filter(([u]) => u < 1 - 1e-6), after = (old) => old.filter(([u]) => u >= 1 - 1e-6);
/** A pose to make another one of: how he came to it (a cut's `e`: at full speed) is not its. */
const plain = ({ e, ...p }) => p;

/** The free hand (from its shoulder, his body's axes): at the sash, low before him, a closed hand drawn back to his hip. */
const SASH = { lH: [-0.08, -0.34, 0.15], lP: [0.9, -0.3, -0.3] };
const AHEAD = { lH: [-0.03, -0.35, 0.22], lP: [0.8, -0.45, -0.15] };
const HIP = { lH: [0.05, -0.41, -0.05], lP: [0.55, -0.1, -0.8] };
const BEHIND = { lH: [0.09, -0.41, -0.15], lP: [0.55, 0.0, -0.85] };
/** … with the scabbard in it while the blade is out: at his hip, its tip out behind him. */
const EMPTY = { ...HIP, lsw: [2.7, -0.42] };

/** A pose on its feet: `rF`, `lF` where they stand, `rFy`, `lFy` how they are turned, and the knees over them (a knee's pole is in the
 *  pelvis's axes, which the body, the hips and a blade held out turn). */
function on(p, rF, lF, rFy = 0.02, lFy = 0.95) {
  const py = (p.yaw ?? 0) + (p.hip ?? 0) + (p.arm ? 0.12 * p.arm * Math.max(-2.3, Math.min(2.2, p.sw?.[0] ?? 0)) : 0), r = rFy - py, l = lFy - py;
  return { ...p, rF, lF, rFy, lFy, rK: [Math.sin(r), 0, Math.cos(r)], lK: [Math.sin(l), 0, Math.cos(l)] };
}
/** A lunge about the hips at `bZ`: the front shin over its foot; the back leg long, turned out, on its ball. (`sit`: how much deeper than
 *  the fight's. He is drawn on the soles of his own boots, 5 cm higher: what strikes has to be where the fight has it.) */
const lunge = (p, front, back, bZ = Math.min(p.bZ ?? 0, 0.22), sit = 0.05) => on({ ...p, bY: Math.max((p.bY ?? -0.2) - sit, -0.46) }, [-0.1, bZ + front], [0.2, bZ - back]);
/** His stand before a blow. */
const set = (p, x = 0) => on(p, [-0.12, 0.3 + x], [0.18, -0.26 - x], 0, 0.75);

const V = (a) => new THREE.Vector3(...a), turn = (x, y, z, o) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, o));
/** His right shoulder in a pose (his root's space) and the way his body is turned there. */
function shoulder(p) {
  const n = (f) => p[f] ?? 0, q = turn(n('pitch'), n('yaw'), n('roll'), 'YXZ'), at = V([n('bX'), DIM.pivot + n('bY'), n('bZ')]), c = q.clone();
  at.add(V(DIM.pelvis).applyQuaternion(c));
  at.add(V(DIM.spine).applyQuaternion(c.multiply(turn(n('hipX'), n('hip'), n('hipZ'), 'XYZ'))));
  at.add(V([-0.165, DIM.chest[1] + 0.175, 0]).applyQuaternion(c.multiply(turn(n('spX'), n('spY'), n('spZ'), 'XYZ'))));
  return { at, q };
}
const SOLE = 0.045; // (how much higher he is drawn than the fight has him: his boots' soles)
/** `q` with his right hand and the sword where `p` has them: he may lean into a blow as he likes, it is where the fight has it. */
function struck(p, q) {
  const a = shoulder(p), b = shoulder(q), back = b.q.clone().invert(), [az, el] = p.sw;
  const h = V(p.rH).applyQuaternion(a.q).add(a.at).sub(b.at);
  h.y -= SOLE;
  h.applyQuaternion(back).clampLength(0, 0.55);
  const s = V([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]).applyQuaternion(back.multiply(a.q));
  return { ...q, rH: listOf(h), sw: [Math.atan2(s.x, s.z), Math.asin(Math.max(-1, Math.min(1, s.y)))] };
}

const isKick = (hit) => hit?.[1].rF?.length === 3 && hit[1].rF[1] > 0.4;

// ---------------------------------------------------------------- the scabbard's blows
/** A thrust: `k` how far it is drawn back. */
function thrust(old, b, beats) {
  const first = beats.indexOf(b) === 0, k = first ? 1 : 0.4 + 0.6 * room(b, 0.3, 0.5);
  const pre = before(old).map(([u, p]) => [u, { ...p, ...(p.gather ? AHEAD : { lH: [0.0, -0.37, 0.16], lP: [0.8, -0.4, -0.3] }), bZ: (p.bZ ?? 0) - 0.05 * k }]);
  // (out of a kick the sword still hangs down: it comes up to the line all the way to the cock)
  if (!first && isKick(contactOf(beats[beats.indexOf(b) - 1].def.keys))) for (const [, p] of pre) if (p.gather) Object.assign(p, { sw: [-0.85, -0.42], rH: [-0.07, -0.3, 0.07] });
  return [...pre.map(([u, p]) => [u, set(p)]), ...after(old).map(([u, p]) => [u, lunge({ ...p, ...(u < 1.3 ? HIP : BEHIND) }, 0.44, 0.7)])];
}

/** A cut with the scabbard: the free hand before his belly, drawn back to the hip as it goes out. */
function slash(old) {
  return old.map(([u, p]) => {
    if (u < 1 - 1e-6) return [u, set({ ...p, ...(p.gather ? SASH : AHEAD) })];
    return [u, lunge({ ...p, ...(u < 1.3 ? HIP : BEHIND) }, 0.46, 0.52)];
  });
}

const UP = 0.9, lows = new WeakMap(); // m/s: a man getting up out of a lunge; how low each blow leaves him
/** The two-handed blow from over his head. */
function over(old, b, beats) {
  const c = b.def.cock ?? 0.7, quick = room(b, 0.42, 0.66);
  const lift = set({ two: 0, yaw: 0.28, hip: 0.02, bY: -0.17, bZ: -0.02, pitch: 0.07, spX: 0.05, hdX: 0.04, hdY: -0.24, rH: [0.02, -0.16, 0.34], rP: [-0.75, -0.6, -0.2], sw: [-0.2, 0.25], swF: [1, 0, 0], lH: [-0.05, -0.24, 0.3], lP: [0.75, -0.65, 0] });
  const mid = set({ two: 1, yaw: 0.2, hip: 0.02, bY: -0.13, bZ: -0.02, pitch: 0.02, spX: 0, hdX: 0.05, hdY: -0.18, rH: [0.02, 0.12, 0.36], rP: [-0.85, -0.2, -0.1], sw: [-0.35, 1.0], swF: [1, 0, 0] });
  const high = set({ two: 1, yaw: 0.12, hip: 0.0, bY: -0.07, bZ: -0.02, pitch: -0.02, spX: -0.03, hdX: 0.06, hdY: -0.12, rH: [-0.05, 0.33, 0.2], rP: [-0.85, 0.25, -0.2], sw: [W2B(-0.95, 0.12), 1.25], swF: [1, 0, 0] }, 0.02);
  // (straight out of another blow he goes on over the foot he leaves behind: no higher than that leg reaches, he hung 13 cm over the floor;
  // and he gets up out of its lunge no faster than a man does)
  if (beats[0] !== b) {
    const low = lows.get(beats[beats.indexOf(b) - 1]) ?? -0.2, up = (u) => low + UP * u * b.W;
    high.bY = Math.min(-0.16, up(c));
    mid.bY = Math.min(mid.bY, high.bY, up(c * 0.62));
    lift.bY = Math.min(lift.bY, up(c * 0.3));
  }
  return [
    [c * 0.3, { gather: true, ...lift }],
    [c * 0.62, quick > 0.5 ? mid : mix(high, mid, quick)],
    [c, high],
    ...after(old).map(([u, p]) => [u, lunge(p, 0.44, 0.58, p.bZ ?? 0)]),
  ];
}

/** … and up from it: the scabbard's end stays low before him and comes along to his right as he stands; the left hand lets it go. */
const overHome = () => [
  [0.46, lunge({ two: 0.5, yaw: 0.46, hip: 0.04, bY: -0.26, bZ: 0.1, pitch: 0.15, spX: 0.12, hdX: -0.02, hdY: -0.38, rH: [0.06, -0.37, 0.3], rP: [-0.7, -0.5, -0.1], sw: [0.22, -0.86], swF: [1, 0, 0], ...SASH }, 0.36, 0.42)],
  [0.8, set({ two: 0, yaw: 0.35, hip: 0.03, bY: -0.14, bZ: 0.01, pitch: 0.05, spX: 0.08, hdX: 0.08, hdY: -0.3, rH: [-0.05, -0.43, 0.16], rP: [-0.6, -0.8, -0.2], sw: [-0.14, -0.92], ...SASH })],
];

/** The front kick: he stands up on the left leg, the knee drawn up, and pushes. (Straight out of a cut that has gone across to his left
 *  the sword comes back under him as the knee goes up, not in the four frames before that.) */
function kick(old, b, beats) {
  const hit = plain(contactOf(old)[1]), at = hit.rF;
  const post = { bY: -0.13, bZ: -0.06, pitch: 0.0, spX: 0.02, yaw: 0.2, hip: 0.06, hdY: -0.18, hdX: 0.04, lF: [0.13, -0.14], lFy: 0.6, lK: [0.35, 0, 0.95], flat: 0.75, rH: [-0.1, -0.4, 0.02], sw: [-0.7, -0.75], swF: [0, 1, 0], ...AHEAD };
  const up = chamber(post, -1, at, { up: 0.34, fold: 1.1 }), C = { ...hit, ...HIP, lF: [0.13, -0.18], lFy: 0.62 }, back = chamber(C, -1, at, { up: 0.26, fold: 1.15 });
  const across = beats[beats.indexOf(b) - 1]?.def.keys?.some(([u, p]) => u > 1 && p.arm && p.sw?.[0] > 0.3);
  return [
    [0.36, { ...post, bY: -0.2, rF: [-0.12, 0.2, 0.06], rK: [-0.1, 0.2, 1], flat: 0.9, ...(across ? { arm: 0.5, ext: 0.7, lead: -0.1, sw: [-0.02, -0.36], rH: [-0.02, -0.34, 0.2] } : null) }],
    [0.74, { ...post, ...(across ? { arm: 0 } : null), rF: up.foot, rK: up.knee }],
    [1.0, { ...C, e: 'i' }],
    [1.3, { ...C, e: 'o', bZ: (hit.bZ ?? 0) - 0.02 }],
    [1.68, { ...C, pitch: -0.12, rF: back.foot, rK: back.knee }],
    [2.0, { ...C, bY: -0.16, bZ: 0.02, pitch: 0.02, spX: 0.02, rF: [-0.1, 0.2, 0.42], rK: [0, 0.2, 1] }],
  ];
}

/** The shoulder: he turns it to the hero and sits back behind it, then drives off the leg behind him. It is ahead of everything he has:
 *  his trunk leans into it, the forearm is folded before his ribs, his chin is behind it. */
function shoulderBlow(old, b) {
  const hit = plain(contactOf(old)[1]), arm = { lH: [-0.2, -0.2, 0.19], lP: [0.75, -0.65, 0.1], rP: [-0.5, -0.5, -0.7] };
  const load = on({ ...hit, ...arm, bY: -0.27, bZ: -0.13, pitch: 0.12, roll: 0.09, yaw: -0.8, hip: -0.16, spX: 0.12, spY: -0.04, hdY: 0.78, hdX: 0.02, flat: 0.95 }, [-0.16, -0.26], [0.14, 0.24], -1.05, -0.1);
  const go = on({ ...load, bY: -0.35, bZ: -0.03, roll: -0.12, yaw: -1.0, spY: 0.02, hdY: 0.95 }, [-0.16, -0.28], [0.15, 0.32], -1.1, -0.1);
  const at = (p, k = 1) => struck(p, on({ ...p, ...arm, bY: (p.bY ?? 0) - 0.05, bZ: (p.bZ ?? 0) - 0.08, pitch: 0.1, roll: -0.36 * k, spX: 0.14, spY: 0.12, spZ: -0.08 * k, hdY: 1.0, hdZ: 0.2 * k, hdX: -0.04 }, [-0.14, -0.5], [0.2, 0.66], -1.15, -0.1));
  last = b;
  return [[0.4, { ...load }], [0.8, { ...go }], ...after(old).map(([u, p]) => [u, u > 1.8 ? { ...at(p, 0.7), yaw: p.yaw + 0.18 } : at(p)])];
}
/** … and up out of it: the trunk first, then the foot he stands on comes back under him; the sword hangs steeply as it comes round from
 *  behind him. (`last`: his blow's last key falls on the way home's first in the shorter ones, so that one is told from it.) */
let last = null;
function shoulderHome(old, def, phase) {
  const hit = plain(contactOf(def.beats[0].keys)[1]), over = (last.F - last.A) / (def.recovery * perPhase(TUNING.recoveryScale, phase));
  return [
    [over + 0.25, on({ ...hit, lH: [-0.12, -0.28, 0.2], lP: [0.8, -0.5, 0.1], bY: -0.27, bZ: 0.18, pitch: 0.1, roll: -0.06, yaw: -0.55, hip: -0.1, spX: 0.12, hdY: 0.56, hdX: 0.04, rH: [-0.14, -0.4, -0.04], sw: [-1.85, -1.08] }, [-0.14, -0.4], [0.2, 0.6], -0.8, 0.1)],
    [0.86, set({ yaw: 0.05, hip: 0, bY: -0.18, bZ: 0.15, pitch: 0.06, spX: 0.09, hdY: -0.05, hdX: 0.08, rH: [-0.1, -0.42, 0.06], rP: [-0.6, -0.8, -0.2], sw: [-0.55, -0.95], ...SASH })],
  ];
}

/** The scabbard swept round at the ankles: he winds up against it, the sword drawn low across him to his left; it goes through before
 *  him and on round the way it came, his eyes ahead of the turn, his hand at his hip; the last quarter of it runs out. */
function sweep(old, b) {
  const hit = contactOf(old)[1], c = b.def.cock ?? 0.62;
  const wind = { arm: 0, rP: [-0.5, -0.75, 0.3], swF: [0, 1, 0], ...SASH };
  const down = on({ ...wind, bY: -0.24, bZ: -0.02, yaw: 0.6, hip: 0.1, pitch: 0.16, spX: 0.14, spY: 0.1, hdY: -0.66, hdX: 0.06, rH: [0.12, -0.36, 0.3], sw: [0.3, -0.75] }, [-0.34, 0.3], [0.24, -0.16], -0.35, 0.95);
  const coil = on({ ...wind, bY: -0.45, bZ: -0.02, yaw: 0.95, hip: 0.16, pitch: 0.24, spX: 0.2, spY: 0.2, hdY: -1.0, hdX: 0.02, rH: [0.3, -0.42, 0.2], sw: [0.55, -0.42] }, [-0.44, 0.24], [0.2, -0.12], -0.6, 1.05);
  const eyes = { 1.25: 0.55, 1.5: -0.75, 1.75: -0.95 };
  return [
    [c * 0.45, down], [c, coil],
    ...after(old).map(([u, p]) => {
      if (u < 1 + 1e-6) return [u, { ...on(p, [hit.rF[0], hit.rF[2] ?? hit.rF[1]], [hit.lF[0], hit.lF[2] ?? hit.lF[1]], -0.6, 1.0), ...HIP, spX: 0.16, pitch: 0.22, hdX: 0 }];
      const q = { ...p };
      if (q.lH) Object.assign(q, HIP, { spX: 0.16, pitch: 0.2, hdX: 0.02 });
      const k = Object.keys(eyes).find((x) => Math.abs(x - u) < 1e-3);
      if (k) q.hdY = eyes[k];
      return u > 1.9 ? [u + 0.25, u > 2 ? q : { ...q, e: 'o' }] : [u, q];
    }),
  ];
}
function sweepHome() {
  return [
    [0.5, on({ arm: 0, bY: -0.36, bZ: 0, yaw: 0.62, hip: 0.08, pitch: 0.18, spX: 0.16, hdY: -0.6, hdX: 0.06, rH: [-0.1, -0.38, 0.16], rP: [-0.7, -0.6, -0.2], sw: [-0.75, -0.5], swF: [0, 1, 0], ...SASH }, [-0.32, 0.28], [0.2, -0.14], -0.4, 0.95)],
    [0.82, set({ arm: 0, bY: -0.16, bZ: 0, yaw: 0.4, hip: 0.05, pitch: 0.06, spX: 0.09, hdY: -0.34, hdX: 0.1, rH: [-0.06, -0.44, 0.13], rP: [-0.6, -0.8, -0.2], sw: [-0.3, -0.88], ...SASH })],
  ];
}

/** The walking staff: both hands on it, his left foot and shoulder to the hero, the point still and level; then the right leg comes
 *  through under a straight arm and the scabbard runs out of his left hand (drawnSheath.js `brace`). */
function staff(old, b) {
  const line = { sw: [0.52, 0.0], swF: [1, 0.1, 0] };
  const take = on({ ...line, sw: [0.3, -0.3], yaw: -0.25, hip: -0.06, bY: -0.16, bZ: -0.05, pitch: 0.06, spX: 0.08, hdY: 0.24, hdX: 0.04, rH: [-0.1, -0.3, 0.1], rP: [-0.7, -0.5, -0.5], lH: [-0.1, -0.24, 0.3], lP: [0.6, -0.75, 0.1] }, [-0.16, -0.12], [0.14, 0.24], -0.6, 0.1);
  const coil = on({ ...line, yaw: -0.55, hip: -0.16, bY: -0.36, bZ: -0.12, pitch: 0.1, spX: 0.14, spY: -0.08, hdY: 0.72, hdX: 0.04, rH: [-0.13, -0.24, -0.1], rP: [-0.5, -0.4, -0.75], lH: [-0.16, -0.22, 0.3], lP: [0.6, -0.75, 0.1], flat: 0.9 }, [-0.2, -0.34], [0.12, 0.32], -1.0, 0.02);
  const out = after(old).map(([u, p]) => [u, lunge({ ...p, ...(u < 1.3 ? HIP : BEHIND) }, 0.44, 0.7)]), hit = out[0][1], arm = mix(coil, hit, 0.6);
  // (his trunk is there two frames before the arm)
  return [[0.32, { gather: true, ...take }], [0.8, coil], [1 - 0.032 / b.W, { ...mix(coil, hit, 0.93), rH: arm.rH, rP: arm.rP, sw: arm.sw, lH: arm.lH, e: 'i' }], ...out];
}
function staffHome(old, def) {
  const hit = plain(contactOf(def.beats[0].keys)[1]);
  return [
    [0.38, lunge({ ...hit, ...BEHIND, bY: -0.28, bZ: 0.18, rH: [-0.1, -0.16, 0.42], sw: [-0.26, -0.2], hdX: 0.06 }, 0.4, 0.5)],
    [0.74, set({ yaw: 0.36, hip: 0.04, bY: -0.14, bZ: 0.02, pitch: 0.05, spX: 0.08, hdY: -0.3, hdX: 0.1, rH: [-0.05, -0.43, 0.16], rP: [-0.6, -0.8, -0.2], sw: [-0.24, -0.86], ...SASH })],
  ];
}

// ---------------------------------------------------------------- the draw
const SEEN = { hdY: -0.72, hdX: 0.08 }; // (his eyes on the hero from a turned chest)
/** The settle: he goes down into it no faster than he would fall, his head there first; it is held; in the last two frames before the
 *  contact the hips go, under a hand that is already drawing; past it the chest swings a little on and comes back.
 *  `rush`: his body over the last of the hold; `sink`: how low he is by the end of it; `seen`: s the cut is seen for before its contact
 *  (drawnSheath.js `leaves` has the blade out as long before). */
function draw(old, b, beats, { rush = null, sink = null, seen = 0 } = {}) {
  const pre = before(old), hit = contactOf(old), post = after(old), W = b.W;
  const settle = pre.find(([, p]) => p.rH && !p.gather && (p.bY ?? 0) < -0.2)?.[1], cock = pre[pre.length - 1];
  if (!settle || !hit) return null;
  const low = settle.bY < -0.45, chained = beats.indexOf(b) > 0 && !low;
  // (his back long, his seat over his heels and not under his knees)
  // (straight out of a blow his feet are wider than this settle's: no lower than the knee behind him has room for)
  // (his weight between his feet: he held his breath for a second leaning back over nothing)
  const deep = low ? { bY: -0.44, bZ: -0.04, pitch: 0.18, spX: 0.1, hdX: 0.06, hdY: -0.74 } : { ...SEEN, bY: chained ? -0.25 : settle.bY, bZ: 0.045 };
  const S = low ? on({ ...plain(settle), ...deep }, [-0.24, 0.36], [0.22, -0.26], -0.15, 1.05) : on({ ...plain(settle), ...deep }, [-0.13, 0.42], [0.21, -0.32], 0, 1.0), C = { ...S, bY: rush ? cock[1].bY : sink ?? S.bY - 0.035, pitch: (S.pitch ?? 0) + 0.02 };
  const at = (s) => 1 - s / W, down = Math.min(0.42, (low ? 0.46 : 0.4) / W), T = hit[1], E = post[post.length - 1][1];
  const go = { ...C, yaw: C.yaw - 0.34, hip: (C.hip ?? 0) - 0.3, spY: (C.spY ?? 0) + 0.12, bY: C.bY + 0.05, bZ: (C.bZ ?? 0) + 0.035, hdY: (C.hdY ?? 0) + 0.24, pitch: (C.pitch ?? 0) + 0.04 };
  const legs = (p) => (p.bY > -0.32 ? lunge(p, 0.4, 0.62) : lunge(p, 0.46, 0.74));
  // (a parry stops it half way out: his feet as in the cut, his hips and his chest half round into it. The sword: drawnSheath.js `meet`)
  const up = (T.sw?.[1] ?? 0) > 0.8;
  b.met = { up, clip: compileClip([{ t: 0, ...legs({ ...plain(T), arm: 0, rH: [0.1, up ? -0.36 : -0.27, 0.42], rP: [-0.6, -0.7, 0.2], sw: [0.9, 0.04], lH: [0.1, -0.44, -0.2], lsw: [2.9, -0.44], yaw: 0.12, hip: -0.13, spY: 0.1, pitch: 0.15, spX: 0.1, hdX: 0.02, hdY: -0.18 }) }], 0.1, { hold: true }) };
  return (b.eye = [
    ...(chained ? [] : [[down * 0.3, { e: 'i', gather: true, hdY: S.hdY * 0.85, hdX: S.hdX, bY: -0.1 }], [down * 0.62, { gather: true, ...mix(S, set({ yaw: 0.45, bY: -0.13, hip: 0.08, pitch: 0.06, spX: 0.08, hdY: S.hdY * 0.92 }), low ? 0.42 : 0.5) }]]),
    [Math.max(down, 0.02), { ...S }],
    [cock[0], { ...C }],
    ...(rush ? [[cock[0] + 0.3 * (1 - cock[0]), { ...C, ...rush }], [at(seen + 0.028), { ...C, ...rush }]] : [[Math.max(cock[0] + 0.004, at(0.05)), { ...C, bY: C.bY - 0.01 }]]),
    [at(seen || 0.017), { ...go, e: 'i' }],
    [1.0, { ...legs(T), e: seen ? 's' : 'h' }],
    // (a blow that has met him is shown held here: where the fight has the blade)
    [1.62, { ...legs(E), e: 'o' }],
    [2.0, { ...legs({ ...E, yaw: (E.yaw ?? 0) - 0.12, spY: (E.spY ?? 0) - 0.08, bZ: (E.bZ ?? 0) + 0.025, hdY: (E.hdY ?? 0) + 0.1, spX: (E.spX ?? 0) + 0.03 }), e: 'o' }],
  ]);
}

let ended = null; // the last pose of the two below

/** The cut back with the blade out: he turns away from it, the blade up behind his right shoulder; the hips come round first and it goes
 *  across to his left, where its scabbard is. */
function cutBack(old, b) {
  const at = (s) => 1 - s / b.W, hit = contactOf(old)[1];
  const wind = on({ arm: 1, ext: 0.62, lead: 0.24, swF: [0, 1, 0], yaw: -0.6, hip: -0.14, spX: 0.04, spY: -0.1, bY: -0.34, bZ: 0.13, pitch: 0.04, roll: 0.05, hdY: 0.62, hdX: 0.04, sw: [-1.45, 0.52], ...EMPTY }, [-0.12, 0.56], [0.2, -0.42], -0.05, 0.95);
  const go = { ...wind, yaw: -0.22, hip: 0.12, spY: -0.2, bY: -0.36, bZ: 0.14, roll: 0, hdY: 0.36, sw: [-1.5, 0.36], ext: 0.75, lead: 0.1 };
  const keys = [
    [0.7, wind],
    [at(0.05), { ...go, e: 'i' }],
    ...after(old).map(([u, p]) => [u, { ...lunge({ ...p, ...EMPTY, hdY: -0.7 * (p.yaw ?? hit.yaw), hdX: 0.04, spX: 0.1 }, 0.44, 0.6), ...(u > 1.3 ? { lsw: [2.3, -0.45] } : null) }]),
  ];
  ended = keys[keys.length - 1][1];
  return keys;
}

/** Three strokes out of one draw: across to his right, back down to his left, and through the middle; between them he stands still. Then
 *  he stands with the blade out, and nothing has happened yet. */
function rain(old, b) {
  const settle = before(old)[0][1], hit = contactOf(old)[1], F = [[-0.13, 0.42], [0.21, -0.32], 0, 1.0], at = (s) => s / b.W;
  const S = on({ ...plain(settle), ...SEEN, bY: -0.24 }, ...F), out = { arm: 1, ext: 1, swF: [0, 1, 0], ...EMPTY, spX: 0.1, hdX: 0.04 };
  const right = { ...out, lead: -0.2, yaw: -0.3, hip: -0.1, bY: -0.27, bZ: 0.04, pitch: 0.06, hdY: 0.26, sw: [-1.15, 0.5] };
  const down = { ...out, ext: 0.9, lead: -0.3, yaw: 0.58, hip: 0.08, bY: -0.33, bZ: 0.06, pitch: 0.14, hdY: -0.5, sw: [0.75, -0.42] };
  const mid = { ...out, lead: 0, yaw: 0.3, hip: -0.04, bY: -0.3, bZ: 0.08, pitch: 0.1, hdY: -0.24, sw: [(hit.yaw ?? 0) + hit.sw[0] - 0.3, hit.sw[1]] };
  const end = { ...right, yaw: -0.36, bY: -0.27, bZ: 0.05, hdY: 0.3, sw: [-1.15, 0.34] };
  ended = on({ ...end, yaw: -0.4, sw: [-1.16, 0.37] }, ...F);
  return [
    [0.3, S], [0.4, { ...S, bY: -0.25 }],
    [0.4 + at(0.095), on(right, ...F)], [0.6, { ...on({ ...right, yaw: -0.36, sw: [-1.13, 0.56] }, ...F), e: 'o' }],
    [0.6 + at(0.085), { ...on(down, ...F), e: 'i' }], [0.86, { ...on({ ...down, yaw: 0.62, sw: [0.78, -0.46] }, ...F), e: 'o' }],
    [1.0, { ...on(mid, ...F), e: 'i' }],
    [1.6, { ...on(end, ...F), e: 'o' }], [2.0, { ...ended }],
  ];
}

/** The draw nobody sees: he sinks with the breath he holds. (The fight turns his root once round in that frame; nobody sees that either.) */
const breath = (old, b, beats) => {
  const near = (p) => (p.yaw === undefined ? p : { ...p, yaw: Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)) });
  return draw(old.filter(([u, p]) => u <= 2 && p.sw).map(([u, p]) => [u, near(p)]), b, beats, { sink: -0.42 });
};

/** The hand that brings the blade's point to the scabbard's mouth, and the one that holds that (drawnSheath.js has the last word). */
const TO_MOUTH = { arm: 0, sw: [2.5, -0.4], swF: [0, 1, 0], lsw: [2.85, -0.55], rH: [0.1, -0.2, 0.42], rP: [-0.6, -0.7, 0], lH: [0.04, -0.46, 0.0], lP: [0.5, -0.2, -0.8] };
/** The re-sheathe: the end of the cut held, then up out of the lunge as the scabbard's hip comes round to the blade; he looks at the
 *  hero all the way, and stands before the sword is back in his hand. `from`: the end of the cut it comes out of (`stays`: on that
 *  pose's own feet). */
export function goHome(from, stays = false) {
  // (his turn begins as the cut has run out and is spread over the whole way: told between two keys, he whipped round)
  const y0 = from.yaw ?? 0, turned = (k) => y0 + k * (0.78 - y0), y = turned(0.54), y1 = turned(0.12);
  const down = (p, front, back) => (stays ? on(p, from.rF, from.lF, from.rFy, from.lFy) : lunge(p, front, back));
  const at = TO_MOUTH;
  return [
    [0.14, down({ ...from, arm: 0.7 * (from.arm ?? 0), rH: [-0.26, -0.14, 0.48], rP: [-0.7, -0.6, -0.2], lH: [0.15, -0.4, -0.26], lP: [0.5, -0.4, -0.6], lsw: [2.9, -0.45], yaw: y1, hip: (from.hip ?? 0) * 0.8, spY: (from.spY ?? 0) * 0.7, hdY: (from.hdY ?? 0) - 0.9 * (y1 - y0) }, 0.46, 0.74)],
    // (the way the blade is keyed turns his ribs as long as it drives his arm: it stays out at his right until it does not)
    [0.28, down({ ...at, sw: [-0.6, -0.1], yaw: y, hip: 0.02, spX: 0.1, spY: 0.02, bY: Math.min(0.5 * ((from.bY ?? -0.34) - 0.28), -0.3), bZ: 0.04, pitch: 0.1, hdY: -0.93 * y, hdX: 0.06 }, 0.42, 0.42)],
    [0.42, set({ ...at, yaw: 0.78, hip: 0.14, spX: 0.1, spY: 0.06, bY: -0.28, bZ: -0.03, pitch: 0.1, hdY: -0.72, hdX: 0.1 })],
    [0.6, set({ ...at, yaw: 0.76, hip: 0.14, spX: 0.1, spY: 0.06, bY: -0.255, bZ: -0.03, pitch: 0.09, hdY: -0.7, hdX: 0.12 })],
    [0.8, set({ ...at, yaw: 0.66, hip: 0.1, spX: 0.08, spY: 0.0, bY: -0.19, bZ: -0.02, pitch: 0.06, hdY: -0.6, hdX: 0.08, sw: [2.85, -0.55] })],
    [0.95, set({ arm: 0, yaw: 0.38, hip: 0.05, spX: 0.06, spY: -0.05, bY: -0.11, bZ: 0, pitch: 0.03, hdY: -0.33, hdX: 0.1, rH: [0.0, -0.44, 0.14], rP: [-0.6, -0.8, -0.1], sw: [0.0, -0.95], lsw: [2.85, -0.55], ...SASH })],
  ];
}

/** The re-sheathe on its own, after a break or a draw that was turned aside: he stands, the blade low at his right side, and goes home from
 *  there. (He dropped into the lunge of a cut he had not made.) */
const LOW = set({ arm: 0, yaw: 0.12, hip: 0.02, bY: -0.12, bZ: 0, pitch: 0.05, spX: 0.08, hdX: 0.1, hdY: -0.12, rH: [-0.12, -0.42, 0.2], rP: [-0.7, -0.6, -0.3], sw: [-0.75, -0.6], swF: [0, 1, 0], ...EMPTY });
const lowHome = () => [[0.12, { ...LOW, yaw: 0.2, hdY: -0.2 }], ...goHome(LOW, true).slice(2)];

/** A chain that a draw ended by landing (`stopOn`): the clock goes on to the recovery past the cuts that will not come, and the fight's body
 *  is in the end of the last of them at once. Drawn, he goes home from this one. The clip, or null. */
export function endedBy(a) {
  let q = null;
  for (const b of a.beats) if (!b.feint) q = b;
  if (!q?.eye || q === a.beats[a.beats.length - 1]) return null;
  const R = a.recoveryStart, L = a.end - R, eye = q.eye.filter(([u]) => u >= 1), E = eye[eye.length - 1][1];
  const c = compileClip([
    ...completeBeat([{ t: q.start, ...eye[0][1] }, ...eye.map(([u, p]) => ({ t: q.impact + (u - 1) * q.F, ...p }))]),
    { t: R, ...E }, ...goHome(E, true).map(([r, p]) => ({ t: R + r * L, ...p })),
  ], a.end);
  c.name = a.clip.name;
  c.steps = a.clip.steps;
  return c;
}

// ---------------------------------------------------------------- on his knees
const KNEE = 0.078, DROP = -DIM.pelvis[1] - DIM.hip[1]; // m: a knee's middle over the floor it kneels on; his hips under the pivot
const TUCK = 1.25, LAID = 2.6; // rad: a kneeling man's foot on its toes, on its top (+ the heel up; `toe` of a key: R, L, drawnSheath.js plays it)
const roll = { on: 0, up: 0 };
/** On his knees at `z`, his hips `a` rad back of upright over them, his trunk pitched so; `r`, `l`: how that foot lies behind him (null: that leg
 *  is not down). The keys of his body and of those legs. */
function knees(z, a, pitch, r = LAID, l = LAID) {
  const wide = 0.14, dx = wide - DIM.hip[0], t = Math.sqrt(DIM.thigh ** 2 - dx * dx), y = -t * Math.cos(a), f = t * Math.sin(a), c = Math.cos(pitch), s = Math.sin(pitch);
  const p = { pitch, yaw: 0, hip: 0, bX: 0, bY: KNEE - y + DROP * c - DIM.pivot, bZ: z - f + DROP * s, spY: 0, hdY: 0, flat: 1, toe: [r ?? 0, l ?? 0] };
  for (const [sd, h] of [[-1, r], [1, l]]) {
    if (h === null) continue;
    rollSole(soleOf('sheathed'), h, roll);
    const up = Math.max(0.075, DIM.ankle + roll.up), x = 0.09;
    p[sd < 0 ? 'rF' : 'lF'] = [sd * x, up, z - Math.sqrt(DIM.shin ** 2 - (wide - x) ** 2 - (up - KNEE) ** 2)];
    p[sd < 0 ? 'rK' : 'lK'] = [sd * dx, y * c + f * s, f * c - y * s];
    p[sd < 0 ? 'rFy' : 'lFy'] = sd * 0.1;
  }
  return p;
}
/** The sword across his thighs, his other hand on them. */
const LAP = { rH: [0.08, -0.46, 0.17], rP: [-0.7, -0.6, -0.4], sw: [1.45, -0.06], swF: [0, 1, 0], lH: [-0.04, -0.47, 0.17], lP: [0.7, -0.6, -0.4] };
const ON_FOOT = { rK: [-0.1, 0, 1], lK: [0.25, 0, 1] };
/** On the one knee, his weight on the sheathed sword's end. */
const PROP = { rF: [-0.12, DIM.ankle, 0.26], rK: [-0.1, 0, 1], rFy: -0.08, rH: [-0.12, -0.31, 0.28], rP: [-0.9, -0.4, -0.3], sw: [-0.42, -0.76], swF: [0, 1, 0], lH: [0, -0.4, 0.24], lP: [0.8, -0.5, -0.3] };

// ---------------------------------------------------------------- what is done to him
const BEATEN = GUARD_CLIPS.deflect.keys;
const BACK = [[-0.12, 0.14], [0.2, -0.34], 0, 0.8], OFF = [[-0.12, 0.04], [0.2, -0.46], 0, 0.85];
const clips = {
  /** A draw turned aside: the blade beaten up and away, down at his right, and home as he comes to himself. */
  caught: [
    [0.1, { e: 'o', ...on({ pitch: -0.26, bZ: -0.12, yaw: -0.3, arm: 1, ext: 0.9, sw: [-1.2, 1.3], lH: [0.06, -0.48, 0.1], lsw: [2.6, -0.6], hdX: -0.18, hdY: 0.1 }, ...BACK) }],
    [0.62, on({ pitch: -0.1, bY: -0.21, bZ: -0.08, yaw: -0.24, arm: 1, ext: 0.8, sw: [-1.35, 0.35], ...EMPTY, hdX: 0.02, hdY: 0.16 }, ...OFF)],
    [0.92, on({ pitch: -0.02, bY: -0.2, bZ: -0.06, yaw: 0.0, arm: 1, ext: 0.75, sw: [-1.3, -0.1], ...EMPTY, spX: 0.05, hdX: 0.08, hdY: -0.02 }, ...OFF)],
    [1.18, on({ ...TO_MOUTH, yaw: 0.72, hip: 0.13, bY: -0.24, bZ: -0.06, pitch: 0.08, spX: 0.1, spY: 0.05, hdX: 0.12, hdY: -0.66 }, ...OFF)],
    [1.46, on({ ...TO_MOUTH, yaw: 0.62, hip: 0.1, bY: -0.19, bZ: -0.04, pitch: 0.06, spX: 0.09, hdX: 0.1, hdY: -0.56, sw: [2.85, -0.55] }, ...OFF)],
  ],
  /** A strike beaten away: he stays out where the beat took the blade, and it only sinks (it was back at his side in the last four frames,
   *  and swung on from there under him to his other side and up). */
  deflect: [...BEATEN.slice(0, 2), [0.24, { ...BEATEN[2][1], bY: -0.22, pitch: 0.05, yaw: 0.62, rH: [-0.17, -0.05, 0.35], sw: [-1.22, 0.1] }]],
  meditate: [[0, { ...knees(-0.03, 0.92, 0.04), ...LAP, spX: 0.08, hdX: 0.32 }]],
  /** His head comes up, the weight comes forward onto his toes, the right foot steps out from under him and he stands up over it. */
  intro: [
    [0, { ...knees(-0.03, 0.92, 0.04), ...LAP, spX: 0.08, hdX: 0.32 }],
    [0.34, { ...knees(-0.03, 0.92, 0.04), ...LAP, spX: 0.06, hdX: 0.22 }],
    [0.54, { ...knees(-0.03, 0.84, 0.12), ...LAP, spX: 0.05, hdX: -0.04 }],
    [0.76, { ...knees(-0.03, 0.4, 0.26, TUCK, TUCK), rH: [0.05, -0.34, 0.29], rP: [-0.7, -0.6, -0.4], sw: [1.2, -0.12], swF: [0, 1, 0], lH: [0.02, -0.47, 0.18], lP: [0.7, -0.5, -0.5], spX: 0.08, hdX: -0.16 }],
    [0.92, { ...knees(-0.03, 0.1, 0.22, null, TUCK), toe: [0.7, TUCK], rF: [-0.11, 0.2, -0.03], rK: [-0.15, 0.3, 0.95], rFy: 0, spX: 0.08, hdX: -0.14 }],
    [1.06, { ...knees(-0.03, -0.08, 0.2, null, TUCK), rF: [-0.12, DIM.ankle, 0.26], rK: [-0.1, 0, 1], rFy: -0.05, rH: [0.02, -0.31, 0.33], sw: [0.75, -0.3], spX: 0.1, hdX: -0.12 }],
    [1.2, { ...knees(-0.03, -0.22, 0.3, null, TUCK), rF: [-0.12, DIM.ankle, 0.26], rK: [-0.1, 0, 1], rFy: -0.05, lH: [0.03, -0.46, 0.16], spX: 0.12, hdX: -0.16 }],
    [1.44, { bY: -0.2, bZ: 0.14, pitch: 0.26, yaw: 0.06, ...ON_FOOT, flat: 1, toe: [0, 1.05], rF: [-0.12, DIM.ankle, 0.26], rFy: -0.08, lF: [0.12, 0.2, -0.38], lFy: 0.15, rH: [-0.01, -0.4, 0.26], sw: [0.2, -0.6], lH: [0.06, -0.46, 0.04], spX: 0.08, hdX: -0.12 }],
    [1.64, { bY: -0.105, bZ: 0.1, pitch: 0.13, yaw: 0.14, ...ON_FOOT, toe: [0, 0.6], rF: [-0.12, DIM.ankle, 0.26], rFy: -0.12, lF: [0.14, 0.15, -0.26], lFy: 0.35, rH: [-0.03, -0.43, 0.18], sw: [-0.05, -0.84], spX: 0.05, hdX: 0, hdY: -0.1 }],
    [1.84, { bY: -0.085, bZ: 0.03, pitch: 0.04, yaw: 0.22, hip: 0.03, ...ON_FOOT, toe: [0, 0], rF: [-0.12, DIM.ankle, 0.26], rFy: -0.16, lF: [0.15, DIM.ankle, -0.16], lFy: 0.55, rH: [-0.04, -0.445, 0.14], sw: [-0.16, -0.93], lH: [0.02, -0.42, 0.06], spX: 0.05, hdX: 0.08, hdY: -0.2 }],
    [2.4, { rF: [-0.12, DIM.ankle, 0.26], lF: [0.15, DIM.ankle, -0.16] }],
  ],
  /** Down on the left knee, the sheathed sword under his hand; the other one; and he sits back on his heels and lays it over his thighs. */
  death: [
    [0.14, { bY: -0.2, bX: 0, bZ: -0.03, pitch: 0.02, yaw: 0.16, hip: 0, spX: 0.12, spY: 0, hdX: 0.22, hdY: -0.05, ...ON_FOOT, flat: 1, toe: [0, 0.8], rF: [-0.12, DIM.ankle, 0.26], rFy: -0.08, lF: [0.13, 0.17, -0.36], lFy: 0.2, rH: [-0.12, -0.38, 0.2], rP: [-0.9, -0.4, -0.3], sw: [-0.42, -0.8], swF: [0, 1, 0], lH: [0.03, -0.44, 0.1], lP: [0.7, -0.6, -0.4] }],
    [0.4, { e: 'i', ...knees(-0.06, -0.1, 0.16, null, TUCK), ...PROP, spX: 0.12, hdX: 0.36 }],
    [0.54, { e: 'o', ...knees(-0.06, 0.1, 0.3, null, TUCK), ...PROP, spX: 0.2, hdX: 0.62 }],
    [0.74, { ...knees(-0.06, 0.0, 0.22, null, TUCK), ...PROP, spX: 0.15, hdX: 0.44 }],
    [0.9, { ...knees(-0.06, 0.1, 0.18, null, TUCK), toe: [0.9, TUCK], rF: [-0.11, 0.2, -0.16], rK: [-0.15, 0.1, 1], rFy: -0.1, rH: [0.02, -0.31, 0.33], sw: [0.1, -0.66], spX: 0.13, hdX: 0.4 }],
    [1.06, { ...knees(-0.06, 0.16, 0.14, TUCK, TUCK), rH: [0.05, -0.36, 0.3], sw: [0.85, -0.36], lH: [0.02, -0.46, 0.18], spX: 0.1, hdX: 0.44 }],
    [1.3, { ...knees(-0.06, 0.86, 0.2, LAID, LAID), ...LAP, spX: 0.12, hdX: 0.46 }],
    [1.5, { ...knees(-0.06, 0.92, 0.14, LAID, LAID), ...LAP, spX: 0.1, hdX: 0.56 }],
    [2.4, { ...knees(-0.06, 0.92, 0.2, LAID, LAID), ...LAP, spX: 0.16, hdX: 0.72 }],
  ],
};
const HOLDS = new Set(['deflect', 'meditate', 'death']); // (he stays as they leave him; a compiled clip does not say so)
/** The twin of his clip `name`, or nothing. */
export const twinOf = (name, c) => {
  const keys = clips[name];
  if (!keys) return null;
  const t = compileClip(keys.map(([t, p]) => ({ t, ...p })), c.dur, { hold: HOLDS.has(name) });
  if (keys.some(([, p]) => p.toe)) t.toes = keys.filter(([, p]) => p.toe).map(([t, p]) => [t, ...p.toe]);
  return t;
};

// ---------------------------------------------------------------- every beat
function each(old, b, beats) {
  const keys = drawn(old, b, beats);
  if (keys) lows.set(b, Math.min(...keys.filter(([u]) => u > 1.3).map(([, p]) => p.bY ?? 0)));
  return keys;
}
function drawn(old, b, beats) {
  const D = b.def, hit = contactOf(old), c = hit?.[1];
  if (!c) return null;
  if (D.draw) return draw(old, b, beats);
  if (D.settle || D.bare || D.zone?.kind === 'ring') return null;
  if (c.two) return over(old, b, beats);
  if (isKick(hit)) return kick(old, b, beats);
  if (c.arm) return slash(old);
  return D.zone?.kind === 'line' ? thrust(old, b, beats) : null;
}

const home = (old) => (old?.length ? goHome(old[0][1]) : null);
/** … out of the last pose of the beat laid just before (realise.js asks for a move's beats, then for its recovery). */
const homeNow = () => goHome(ended, true);

/** Low and long, his chest over his thigh and his eyes up, the hand on the hilt all the way across. */
const RUSH = { yaw: 0.6, hip: 0.1, bY: -0.36, bZ: 0.08, pitch: 0.34, spX: 0.14, spY: 0.06, hdX: -0.12, hdY: -0.55 };

const moves = {
  lintel: { recovery: overHome },
  shutDoor: { beats: { 0: shoulderBlow }, recovery: shoulderHome },
  reedCutter: { beats: { 0: sweep }, recovery: sweepHome },
  tapStone: { beats: { 0: staff }, recovery: staffHome },
  oneBreath: { recovery: home },
  lightless: { beats: { 0: (old, b, beats) => draw(old, b, beats, { rush: RUSH, seen: 0.075 }) }, recovery: home },
  resheathe: { beats: { 0: () => [[1, LOW]] }, recovery: lowHome },
  moonRise: { recovery: home },
  thousandLi: { recovery: home },
  refusalDraw: { recovery: home },
  answerDraw: { recovery: home },
  threeAutumns: { recovery: home },
  heldBreath: { beats: { 0: breath }, recovery: home },
  returning: { beats: { 1: cutBack }, recovery: homeNow },
  lateRain: { beats: { 0: rain }, recovery: homeNow },
};

export const DRAWN = { each, moves };
