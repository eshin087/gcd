import * as THREE from 'three';
import { listOf } from '../../../core/math.js';
import { DIM } from '../../player/heroDims.js';
import { contactOf, fieldAt, mix } from '../duelist/drawnParts.js';
import { GUARD } from './poses.js';

// SHEN HUI'S CUTS AS THEY ARE DRAWN (drawnKeys.js; `?anatomy=poses`). The fight's keys say where a blade comes from, what it
// passes and where it goes; the body round it is written here, once for all of them:
//
//   the sword arm   hangs long behind him when the blade trails, is folded by the other shoulder for a backhand and stays bent at
//                   the end of a cut (it was a straight pole pulled down to the stones, or an elbow held up like a wing)
//   the free arm    points at the hero while he winds up from his right, lies under the sword arm when he winds up across himself,
//                   and opens against the cut: a long arm, its elbow under the shoulder (it was folded up beside his ribs)
//   the blade       a cut that falls ends over the stones, not in them; from the end of one cut to the start of the next it goes the
//                   short way, over his head or hanging past his knees, the hand out in front of the hat (it went back across the hero
//                   as fast as it had cut)
//   the legs        between the blows of a string his weight goes back over the rear leg and his feet stay; a red coil sits on a leg
//                   that can hold him
//
// Azimuths: 0 at the hero, + to his left. A key's `sw` is in his body's space (world azimuth less his yaw).

const TAU = Math.PI * 2, ANK = DIM.ankle;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** A direction [azimuth, elevation] as a unit vector, and back (the azimuth the one nearest `by`). */
const unit = ([a, e]) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
const azel = ([x, y, z], by = 0) => {
  const a = Math.atan2(x, z);
  return [a + TAU * Math.round((by - a) / TAU), Math.atan2(y, Math.hypot(x, z))];
};
/** The direction `k` of the way from `a` to `b`, the short way round but never behind him (`ahead`: how much of it points at the
 *  hero at the least) and, hanging, never deeper than `down`. */
function between(a, b, k, ahead = 0.28, down = -0.38) {
  const p = unit(a), q = unit(b), th = Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1)), s = Math.sin(th);
  const v = s < 1e-3 ? p : p.map((x, i) => (x * Math.sin((1 - k) * th) + q[i] * Math.sin(k * th)) / s);
  v[2] = Math.max(v[2], ahead * Math.sin(Math.PI * k));
  const o = azel(v, a[0] + (b[0] - a[0]) * k);
  o[1] = Math.max(down, o[1]);
  return o;
}
/** How far apart two directions are (rad). */
const apart = (a, b) => { const p = unit(a), q = unit(b); return Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1)); };

/** What a beat of the fight's never mentions stands as his guard has it (poses.js completeBeat). */
const REST = Object.freeze(Object.fromEntries(['pitch', 'roll', 'hip', 'hipZ', 'hipX', 'spX', 'spY', 'spZ', 'hdX', 'hdZ', 'two', 'flat', 'rFy', 'lFy', 'swF', 'rK', 'lK'].map((f) => [f, GUARD[f]])));
/** The head's turn that keeps his eyes on the hero. */
const eyes = (k) => clamp(-((k.yaw ?? GUARD.yaw) + (k.spY ?? REST.spY)) - 0.06, -1.15, 1.15);
/** Where a blade carries its hand, the elbow's pole and the turn it gives the chest and hips: poses.js bladeArm, as numbers. Every
 *  pose here has its hand keyed (one that is blended from keyed to blade-driven inside a strike goes twice as fast at its end). */
function drive({ sw: [az, el], ext = 0.75, lead = 0, two = 0 }) {
  const e = clamp(ext, 0, 1), ha = az + lead, hs = Math.sin(ha), hc = Math.cos(ha), top = Math.PI / 2, g = el <= top ? el : top + 0.35 * (el - top);
  const L = (a, b) => a + (b - a) * e, r = L(0.2, 0.46) * (0.5 + 0.5 * Math.max(-0.6, Math.cos(el))) * (1 - 0.2 * two), tw = clamp(az, -2.3, 2.2);
  let x = hs * r + 0.1 * two;
  if (x < -0.1) x += (-0.1 + (x + 0.1) * 0.3 - x) * two;
  return { rH: [x, L(-0.18 + g * 0.3, -0.32 + g * 0.55) + 0.12 * Math.max(0, hs) * e, hc * r + 0.12 * e], rP: [L(-0.85, -0.35), L(-0.4, -0.95), L(-0.3, -0.4)], hip: tw * 0.12, spY: tw * (0.2 + 0.12 * two), spX: (0.08 - 0.08 * clamp(el, 0, top)) * e };
}
/** A whole pose: `yaw` and the blade's world direction `at` (or `sw`, in his body's space) among its fields; the hand where the blade
 *  carries it (`ext`, `lead`) unless it is keyed (`rH`, `rP`); `turn`: how much of the blade's turn the chest and hips take. */
export function pose({ at, ext, lead, turn = 1, ...k }) {
  const o = { ...REST, ...k, arm: 0 };
  if (at) o.sw = [at[0] - o.yaw, at[1]];
  if (o.sw && turn) {
    const d = drive({ sw: o.sw, ext, lead, two: o.two });
    o.hip += d.hip * turn;
    o.spY += d.spY * turn;
    if (!k.rH) { o.rH = d.rH; o.spX += d.spX; }
    if (!k.rP) o.rP = d.rP;
  }
  if (k.hdY === undefined) o.hdY = eyes(o);
  return o;
}

const turned = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), vec = (a) => new THREE.Vector3(a[0], a[1], a[2]);
/**
 * A pose whose hands are at a place: `grip` the sword hand, `tip` where its blade points, `left` the free hand, each [x to his left, y
 * over the floor, z ahead] (m, from where he stands): a blade propped on the stones, a hand on his knee. For data (built once).
 */
export function holds(k, { grip, tip, left }) {
  const { S, I, chest } = trunkOf(k), from = (at, [x, y, z], side) => listOf(vec(at).sub(vec([side * x, y, z]).applyQuaternion(S).add(chest)).applyQuaternion(I));
  const o = { ...k };
  if (grip) o.rH = from(grip, DIM.gripShoulder, -1);
  if (left) o.lH = from(left, DIM.shoulder, 1);
  if (tip) o.sw = azel(listOf(vec(tip).sub(vec(grip)).normalize().applyQuaternion(I)));
  return o;
}
/** How a pose turns his body and his ribs, the body's turn undone, and where his chest is. */
function trunkOf(k) {
  const B = turned(k.pitch, k.yaw, k.roll), P = B.clone().multiply(turned(k.hipX, k.hip, k.hipZ)), S = P.clone().multiply(turned(k.spX, k.spY, k.spZ));
  return { B, S, I: B.clone().invert(), chest: vec([k.bX, DIM.pivot + k.bY, k.bZ]).add(vec(DIM.pelvis).applyQuaternion(B)).add(vec(DIM.spine).applyQuaternion(P)).add(vec(DIM.chest).applyQuaternion(S)) };
}
/** … and where it has his sword hand. */
function gripOf(k) {
  const { B, S, chest } = trunkOf(k), [x, y, z] = DIM.gripShoulder;
  return listOf(vec(k.rH).applyQuaternion(B).add(vec([-x, y, z]).applyQuaternion(S)).add(chest));
}

// ---------------------------------------------------------------- a thrust's line
const LINE = [0.4, 0.58, 0.76, 0.9], UNDER = [-0.45, -0.9, -0.2]; // parts of a strike's time the hand is set at; the elbow under it
/**
 * A thrust goes out on a line: a beat's `keys` with the sword hand led along it, from where it is drawn back to its contact. (His chest
 * comes round faster than his arm goes out: the fist swung in before his belt and out again, a hook; and close to the hero the steel
 * was in his side with the arm still bent.) The elbow goes under the hand, on the same line, and comes out as the arm gets straight (it
 * swung round level with the shoulder). `out`: how far outside that line the hand bows (m): his hips go before these keys (trunk.js)
 * and take as much off it again; `late`: how much of its way it keeps for the end (2: as fast as a blow gets, 3: a jab).
 */
export function onALine(keys, out = 0.05, late = 2) {
  const n = keys.findIndex(([u]) => Math.abs(u - 1) < 1e-6);
  let c = n - 1;
  while (c >= 0 && !keys[c][1].rH) c--;
  if (c < 0 || !keys[n][1].rH) return keys;
  const whole = (i) => Object.assign({ ...GUARD }, ...keys.slice(0, i + 1).map(([, k]) => k)), k0 = whole(c), k1 = whole(n), from = gripOf(k0), to = gripOf(k1), u0 = keys[c][0];
  const way = LINE.map((s) => {
    const [x, y, z] = from.map((v, i) => v + (to[i] - v) * s ** late);
    return [u0 + (1 - u0) * s, { rH: holds(mix(k0, k1, s * s), { grip: [x - out * 6.75 * s * s * (1 - s), y, z] }).rH, ...(s > 0.5 ? { rP: s < 0.8 ? UNDER : k1.rP } : {}) }];
  });
  // (the hand has its own way into the contact: eased in like the rest it would stop at the line's last point and jump from there)
  const { rH, ...hit } = keys[n][1];
  return [...keys.slice(0, n), ...way, [1, hit], [1, { rH, e: 'l' }], ...keys.slice(n + 1)].sort((p, q) => p[0] - q[0]);
}
/** Pose `k` with the hand and the blade drawn `by` m back along the line the blade has in the pose `hit`. */
export function drawnBack(k, hit, by) {
  const h = { ...GUARD, ...hit }, d = listOf(vec(unit(h.sw)).applyQuaternion(trunkOf(h).B)), grip = gripOf(h).map((v, i) => v - d[i] * by);
  return holds(k, { grip, tip: grip.map((v, i) => v + d[i]) });
}

// ---------------------------------------------------------------- a cut, read off the fight's keys
/** Where a beat's cut comes from, passes and goes (world [az, el]), his turn at each, and when it is cocked; null: not a cut. */
export function cutOf(own) {
  let c = null, f = null;
  for (const [u, k] of own ?? []) if (k.sw) { if (u < 1 - 1e-6) c = [u, k]; else if (u > 1 + 1e-6 && !f) f = [u, k]; }
  const h = contactOf(own);
  if (!c || !f || !h?.[1].sw) return null;
  const y = ([u, k]) => k.yaw ?? fieldAt(own, u, 'yaw', GUARD.yaw), w = (e) => [y(e) + e[1].sw[0], e[1].sw[1]];
  const from = w(c), to = w(f), at = w(h), way = Math.sign(to[0] - from[0]) || 1;
  return { cock: c[0], from, at, to, way, y0: y(c), y1: y(h), y2: y(f), bY: c[1].bY ?? -0.24 };
}

// the free arm: [hand, elbow] against a cut to his left (`l`) and to his right (`r`)
const FREE = {
  l: { cock: [[0.12, -0.06, 0.46], [0.55, -0.75, 0.2]], hit: [[0.36, -0.17, -0.12], [0.45, -0.75, -0.5]], end: [[0.43, -0.1, -0.24], [0.5, -0.7, -0.5]], set: [[0.41, -0.13, -0.19], [0.5, -0.7, -0.5]], via: [[0.44, -0.18, 0.12], [0.5, -0.8, -0.1]] },
  r: { cock: [[-0.02, -0.28, 0.24], [0.7, -0.6, -0.3]], hit: [[0.38, -0.15, 0.1], [0.5, -0.8, -0.2]], end: [[0.46, -0.08, 0.02], [0.5, -0.8, -0.3]], set: [[0.44, -0.11, 0.04], [0.5, -0.8, -0.3]], via: [[0.32, -0.34, 0.04], [0.6, -0.7, -0.3]] },
};
export const free = (side, at) => ({ lH: FREE[side][at][0], lP: FREE[side][at][1] });

/** The free hand's way down from over the hat: out to his left, not through his face. */
export const DOWN = { lH: [0.43, 0.15, 0.14], lP: [0.75, -0.55, 0.0] };

/** The end of a cut: the blade's world direction and the arm behind it, bent. */
export function endOf(c) {
  const el = Math.max(c.to[1], -0.34), low = el < -0.2;
  return { at: [clamp(c.to[0], -1.8, 1.75), el], ext: low ? 0.38 : el > 0.4 ? 0.7 : 0.6, lead: -0.3 * c.way };
}

/** The way from the end of the last blow (`e`: its blade, his turn) to `p`, this one's cock: over his head, hanging past his knees, or
 *  straight there when it is near. Two poses on the way, `cu` when he is there. The hand goes out in front of him, on a long arm, and
 *  as far as the blade has come (it waited by the other hip and then went the whole way in three frames). */
function raise(e, p, cu, way) {
  const y0 = p.yaw, to = [p.yaw + p.sw[0], p.sw[1]];
  if (!e || apart(e.at, to) < 1.7) return [];
  const up = to[1] > -0.2, side = way > 0 ? 'l' : 'r', y = (k) => e.yaw + (y0 - e.yaw) * k, end = drive({ sw: [e.at[0] - e.yaw, e.at[1]], ext: 0.5, lead: -0.3 * (e.way ?? way) }).rH;
  const step = (k, rP, more) => {
    const d = between(e.at, to, k), h = end.map((x, i) => x + (p.rH[i] - x) * k);
    h[2] = Math.max(h[2], 0.42 * Math.sin(Math.PI * k));
    const n = Math.max(1, 0.43 / Math.hypot(...h));
    return [cu * (0.24 + 0.6 * k), { arm: 0, sw: [d[0] - y(k), d[1]], rH: h.map((x) => x * n), rP, ...more }];
  };
  return up
    ? [step(0.42, [-0.5, -0.8, 0.2], free(side, 'via')), step(0.75, [-0.75, -0.5, 0.35])]
    : [step(0.5, [-0.6, -0.7, 0.2], free(side, 'via'))];
}

/** The blade of the beat before `b` where it ends (world), and his turn there; null for the first. */
function before(b, beats) {
  const p = beats[beats.indexOf(b) - 1];
  if (!p) return null;
  const own = p.def.formKeys ?? p.def.keys, c = cutOf(own), h = contactOf(own);
  if (!c || !h) return null;
  if (p.def.zone?.kind === 'line' || !(h[1].arm > 0 || h[1].two > 0)) return { at: c.to, yaw: c.y2, way: c.way };
  return { at: endOf(c).at, yaw: c.y2, way: c.way };
}

// ---------------------------------------------------------------- the wind-ups
/** Cocked for a plain cut. */
function cocked(c) {
  const left = c.from[0] > 0, high = c.from[1] > 0.6, k = { yaw: c.y0, at: c.from, bY: clamp(c.bY, -0.34, -0.2), bZ: -0.07, pitch: 0.06, hip: REST.hip * 0.5 };
  if (left) return pose({ ...k, ...free('r', 'cock'), ...(high ? { rH: [0.2, 0.05, 0.3], rP: [-0.4, -0.9, 0.35], pitch: 0.0 } : { rH: [0.23, -0.17, 0.25], rP: [-0.35, -0.9, 0.35] }) });
  if (high) return pose({ ...k, ...free('l', 'cock'), rH: [-0.17, 0.27, 0.1], rP: [-0.85, -0.3, 0.3], pitch: 0.0, spX: 0.0, bY: -0.2 });
  return pose({ ...k, ...free('l', 'cock'), rH: [-0.2, -0.38, -0.2], rP: [-0.55, -0.35, -0.75], pitch: 0.1 });
}
// the held tells (tellPose.js, on the side the cut comes from): blue high over the shoulder, red a coil low behind the hip
const HIGH = {
  r: (c) => pose({ yaw: 0.28, at: [-1.15, clamp(0.55 + 0.6 * Math.max(0, c.from[1]), 0.85, 1.2)], turn: 0.5, rH: [-0.13, 0.36, 0.03], rP: [-0.85, -0.12, 0.45], bY: -0.1, bZ: -0.06, pitch: -0.05, spX: -0.06, ...free('l', 'cock') }),
  l: () => pose({ yaw: 1.0, at: [1.2, 1.0], rH: [0.33, 0.14, 0.24], rP: [-0.5, -0.55, 0.65], bY: -0.12, bZ: -0.06, pitch: -0.03, spX: -0.03, ...free('r', 'cock') }),
};
const COIL_LEGS = { bY: -0.32, bZ: -0.13, rF: [-0.14, 0.42], lF: [0.23, -0.6], rK: [-0.35, 0, 1], lK: [0.6, 0, 0.8], rFy: -0.2, lFy: 0.95, flat: 0.95 };
const COIL = {
  r: () => pose({ yaw: 0.36, at: [-2.3, -0.3], rH: [-0.22, -0.4, -0.2], rP: [-0.6, -0.3, -0.75], pitch: 0.16, spX: 0.1, ...free('l', 'cock'), ...COIL_LEGS }),
  l: () => pose({ yaw: 0.94, at: [2.1, -0.26], turn: 0.5, rH: [0.29, -0.33, 0.13], rP: [-0.5, -0.7, 0.4], pitch: 0.16, spX: 0.1, ...free('r', 'cock'), ...COIL_LEGS, bY: -0.28 }),
};

/** The contact, the fight's own: its blade, his turn and his hips, the hand where that blade carries it; the free arm opens against a
 *  cut to his `side`. (A jian is held in one hand; the hand stands where two of them had it.) */
export function landed(old, side) {
  const { arm, ext, lead, hdY, ...body } = contactOf(old)[1];
  return { ...pose({ ...body, ...(arm > 0 ? { ext, lead } : { turn: 0 }), ...free(side, 'hit') }), two: 0, e: 'i' };
}

export const SET = { rF: [-0.12, 0.36], lF: [0.2, -0.3] };
export const STAY = { rF: [-0.12, 0.52], lF: [0.21, -0.37] };

/**
 * A cut on the ground: `old` the keys the fight plays (its held tells in), `own` the beat's own. The contact is `old`'s (its blade, his
 * turn, his hips), the rest is drawn here. `from`: where the blade comes from, when the blow before it is not drawn as the fight has it.
 */
export function cutKeys(old, own, b, beats, from = before(b, beats)) {
  const c = cutOf(own), h = contactOf(old)?.[1];
  if (!c || !h) return null;
  const tell = b.def.tell, left = c.from[0] > 0, s = left ? 'l' : 'r', f = c.way > 0 ? 'l' : 'r', chained = beats.indexOf(b) > 0;
  const held = old !== own && (tell === 'blue' || tell === 'red'), last = !beats[beats.indexOf(b) + 1];
  const feet = { rK: [-0.3, 0, 1], lK: [0.6, 0, 0.8], ...(chained ? STAY : SET) };
  const out = [];
  if (held) {
    const at = old.filter(([u, k]) => u < 1 - 1e-6 && k.sw && !k.gather).map(([u]) => u), p = tell === 'red' ? COIL[s](c) : { ...HIGH[s](c), ...feet };
    const u0 = at[0], u1 = at[at.length - 1];
    if (!chained) out.push([u0 * 0.45, { gather: true, ...DOWN }]);
    out.push(...raise(from, p, u0, c.way));
    out.push([u0, p], [u1, { ...p, bY: p.bY - 0.025, sw: [p.sw[0], p.sw[1] + (tell === 'red' ? 0 : 0.04)] }]);
  } else {
    const p = { ...cocked(c), ...feet, ...(b.W > 0.9 ? { rF: [-0.13, 0.46], lF: [0.23, -0.5], bX: 0.12 } : {}) }; // (a long one: his weight over the line between his feet)
    if (!chained) out.push([c.cock * (b.W > 0.9 ? 0.15 : 0.4), { gather: true, ...DOWN }]);
    out.push(...raise(from, p, c.cock, c.way));
    // (a long wind-up goes on sinking: nobody stands like a post for a second)
    if (b.W > 0.9) out.push([c.cock * 0.36, { ...p, bY: p.bY + 0.09, bZ: -0.03, pitch: p.pitch - 0.05, sw: [p.sw[0], p.sw[1] + 0.12] }], [c.cock, { ...p, bY: p.bY - 0.03, bZ: -0.11, pitch: p.pitch + 0.09, spY: p.spY - 0.08 }]);
    else out.push([c.cock, p]);
    // (the front foot comes down with the blow: the fight's own step)
    if (!chained) out.push(...old.filter(([u, k]) => u > c.cock && u < 1 && k.rF && k.yaw === undefined));
    if (b.W > 0.9) out.push([1, { bX: 0 }]);
  }
  // (a held cut from his left: the fight's falls from the other shoulder. This one falls too and is on the fight's line as it lands)
  if (held && left) {
    const { arm, ext, lead, hdY, sw, ...rest } = h;
    out.push([1 - 0.01 / b.W, pose({ ...rest, at: [c.at[0] + 0.06 * c.way, c.at[1] + 0.22], ext, lead, ...free(f, 'hit') })]);
  }
  out.push([1, landed(old, f)]);
  const E = endOf(c), low = E.at[1] < -0.2;
  const end = (k) => pose({ yaw: c.y2, ...E, bZ: 0.09, pitch: low ? 0.12 : 0.05, hip: -0.12 * c.way, rF: h.rF, lF: h.lF, rK: h.rK, lK: h.lK, lFy: h.lFy ?? REST.lFy, ...k });
  out.push([1.6, { ...end({ bY: h.bY + 0.02, ...free(f, 'end') }), e: 'o' }]);
  out.push([2, { settle: true, ...end({ at: [E.at[0] * 0.95, E.at[1] * 0.85], bY: h.bY + 0.05, bZ: 0.07, ...free(f, 'set') }) }]);
  return out;
}

// ---------------------------------------------------------------- leaps
/**
 * A leap into a cut (a beat with `lift`: his root goes up and comes down on the contact). He sinks first, both arms back; drives off
 * his toes as they swing up; the front knee comes up and the other heel to the seat, the free arm out like a wing; one leg reaches
 * down before the other; and his knees take the ground as the blade goes on.
 */
export function leapKeys(old, own, b, beats) {
  const c = cutOf(own), h = contactOf(old)?.[1], L = b.def.lift;
  if (!c || !h || !L) return null;
  const u0 = L[0][0], ua = L[1][0], q = clamp(L[1][1] / 0.8, 0.42, 1), red = b.def.tell === 'red', chained = beats.indexOf(b) > 0, y0 = 0.16;
  const at = (k) => ua + (1 - ua) * k, up = (y) => ANK + (y - ANK) * q;
  const LEGS = { rK: [-0.2, 0.2, 1], lK: [0.35, 0, 0.95], rFy: -0.1, lFy: 0.35 };
  const top = pose({ yaw: y0 + 0.06, at: red ? [-1.75, 0.8] : [-1.05, 1.25], turn: 0.4, rH: [-0.13, 0.39, 0.02], rP: [-0.85, -0.1, 0.45], bY: -0.03, bZ: 0, pitch: -0.08, spX: -0.12, ...LEGS, rF: [-0.1, up(0.44), 0.28], lF: [0.16, up(0.36), -0.42], rK: [-0.12, 0.6, 1], lK: [0.3, -0.3, 1], flat: 0.1, lH: [0.46, 0.08, 0.12], lP: [0.4, -0.9, -0.2] });
  const out = [];
  const sink = pose({ yaw: y0, at: [-0.7, 0.2], rH: [-0.12, -0.26, 0.2], rP: [-0.7, -0.6, -0.4], bY: -0.36, bZ: 0.02, pitch: 0.2, spX: 0.12, ...LEGS, rF: [-0.12, 0.32], lF: [0.18, -0.28], flat: 0.75, lH: [0.36, -0.28, -0.16], lP: [0.4, -0.6, -0.7] });
  if (!chained) out.push([u0 * 0.4, { gather: true, lH: [0.44, 0.12, 0.06], lP: [0.6, -0.7, -0.2] }]);
  else out.push(...raise(before(b, beats), sink, u0 * 0.7, c.way));
  out.push([u0 * 0.94, sink]);
  out.push([u0 + (ua - u0) * 0.36, pose({ yaw: y0, at: red ? [-1.2, 0.7] : [-0.7, 0.95], turn: 0.5, rH: [-0.08, 0.16, 0.32], rP: [-0.8, -0.5, 0.2], bY: 0.0, bZ: 0.04, pitch: -0.02, spX: -0.02, ...LEGS, rF: [-0.1, up(0.2), 0.2], lF: [0.17, ANK + 0.02, -0.26], flat: 0, lH: [0.32, -0.02, 0.34], lP: [0.5, -0.8, 0.1] })]);
  out.push([ua, top]);
  out.push([at(0.5), pose({ yaw: 0.28, at: red ? [-1.2, 0.85] : [-0.6, 0.85], turn: 0.7, rH: [-0.06, 0.27, 0.36], rP: [-0.85, -0.3, 0.3], bY: -0.02, bZ: 0.05, pitch: 0.04, spX: 0.04, ...LEGS, rF: [-0.1, up(0.16), 0.52], lF: [0.18, up(0.32), -0.4], flat: 0.2, lH: [0.46, -0.02, 0.0], lP: [0.4, -0.85, -0.3] })]);
  const E = endOf(c);
  const legs = { rF: h.rF ?? [-0.12, 0.6], lF: h.lF ?? [0.2, -0.45], rK: h.rK ?? REST.rK, lK: h.lK ?? REST.lK, lFy: h.lFy ?? REST.lFy };
  out.push([1, landed(old, 'l')]);
  out.push([1.6, { ...pose({ yaw: c.y2, ...E, ...legs, bY: (h.bY ?? -0.3) - 0.07, bZ: 0.1, pitch: 0.16, hip: -0.1, ...free('l', 'end') }), e: 'o' }]);
  out.push([2, { settle: true, ...pose({ yaw: c.y2, ...E, ...legs, at: [E.at[0] * 0.95, E.at[1] * 0.85], bY: h.bY ?? -0.3, bZ: 0.08, pitch: 0.08, hip: -0.1, ...free('l', 'set') }) }]);
  return out;
}

// ---------------------------------------------------------------- spins
/**
 * The arms of a spin (`keys`: drawnParts.js turnThrough's, the turn already going on the way it came): the blade trails low behind him
 * as he winds up with the free hand out over the way he will turn; it goes round on a bent arm, the free arm folded in while he turns
 * fast and opened to stop him. In a low one he stays down on the leg he turns on till he is round, the other long over the floor
 * (footwork.js `spin.deep`), and comes up on the way home: he stood up in the middle of it, in a sixth of a second.
 */
export function spinKeys(keys, low, b, beats) {
  const turn = [[1, [0.36, -0.16, 0.12]], [1.25, [0.17, -0.17, 0.25]], [1.5, [0.15, -0.17, 0.27]], [1.75, [0.3, -0.15, 0.14]], [2, [0.44, -0.12, -0.05]]];
  const freeAt = (u) => { let i = 1; while (i < turn.length - 1 && u > turn[i][0]) i++; const [a, p] = turn[i - 1], [z, q] = turn[i], k = clamp((u - a) / (z - a), 0, 1); return p.map((x, j) => x + (q[j] - x) * k); };
  const y = keys.find(([u]) => Math.abs(u - 1) < 1e-6)?.[1].bY ?? -0.3, up = low ? (u) => ({ bY: Math.min(y + 0.1 * clamp(u - 1, 0, 1), -0.38) }) : () => ({});
  const out = keys.map(([u, k]) => {
    if (!k.sw && u > 1) return [u, { ...k, ...up(u), lH: freeAt(u), lP: [0.5, -0.8, -0.2] }];
    if (u < 1 - 1e-6) {
      if (!k.sw || !(k.arm > 0.9)) return [u, k];
      const { arm, ext, lead, ...body } = k;
      return [u, pose({ ...body, ...(low ? { bY: Math.max(k.bY ?? -0.36, -0.36), rF: [-0.14, 0.36], lF: [0.24, -0.46], rFy: -0.2, lFy: 0.95 } : { bY: Math.max(k.bY ?? -0.25, -0.3) }), sw: [Math.min(k.sw[0], -2.2), low ? -0.3 : k.sw[1]], turn: 0.5, rH: [-0.25, low ? -0.36 : -0.38, -0.21], rP: [-0.5, -0.45, -0.75], lH: [0.14, -0.08, 0.45], lP: [0.55, -0.75, 0.2] })];
    }
    const { arm, ext, lead, ...body } = k;
    if (u > 1) Object.assign(body, up(u));
    if (u > 1.4) Object.assign(body, { pitch: Math.min(k.pitch ?? 0, 0.04), spX: Math.min(k.spX ?? 0, 0.03) }); // (he comes out of it over his feet)
    if (low && k.sw) body.sw = u > 1.2 ? [k.sw[0], Math.max(k.sw[1], -0.1)] : [k.sw[0], k.sw[1] + 0.05]; // (the point clear of the stones, and up off them as he stops)
    return [u, { ...(k.sw ? { ...pose({ ...body, ext: low ? 0.8 : 0.72, lead: -0.12, turn: 0.6 }), ...(k.e ? { e: k.e } : {}) } : body), lH: freeAt(Math.min(u, 2)), lP: [0.5, -0.8, -0.2] }];
  });
  // (out of the blow before it the hand comes round in front of him: it went through his own shoulder)
  const e = before(b, beats), i = out.findIndex(([u, k]) => u < 1 - 1e-6 && k.arm === 0 && k.sw && k.yaw !== undefined);
  return e && i >= 0 ? [...raise(e, out[i][1], out[i][0], e.way), ...out.slice(i)] : out;
}

// ---------------------------------------------------------------- the way home
const HOME = { yaw: 0.62, sw: GUARD.sw, turn: 0, hip: GUARD.hip, spY: GUARD.spY, spX: GUARD.spX, hdY: GUARD.hdY, rH: GUARD.rH, rP: GUARD.rP, rF: [-0.12, 0.36], lF: [0.2, -0.3] };
/**
 * Every move's way back into his guard: the weight comes back between his feet and the blade onto the hero first; the free hand goes
 * last, long and low out to his left and up outside the hat's brim (it went straight up past his ear and through the hat).
 */
export function homeKeys(rec, def, scale = 1) {
  const last = def.beats[def.beats.length - 1], b = Array.isArray(last?.pick) ? last.pick[0] : last, own = b?.formKeys ?? b?.keys, c = cutOf(own), h = contactOf(own)?.[1];
  const line = b?.zone?.kind === 'line', kick = h?.rF?.length === 3 && h.rF[1] > 0.4, ring = b?.zone?.kind === 'ring';
  const e = c && !line && !kick && !ring ? endOf(c).at : ring ? [-0.5, -0.2] : [0, 0.04], low = (h?.bY ?? 0) < -0.4;
  // (the last blow's own follow-through runs on into it: he turns back once that is done)
  const R = def.recovery * scale, both = h?.two > 0.5 && (ring || !c);
  const r0 = ((ring ? 0.3 : 0.24) - (b?.active ?? 0.1) + 0.09) / R, r1 = Math.max(both ? 0.58 : 0.4, r0), r2 = Math.max(both ? 0.82 : 0.72, Math.min(0.8, r1 + 0.13 / R));
  const back = [
    [r1, pose({ yaw: line ? 0.42 : c && !kick && !ring ? 0.62 + (c.y2 - 0.62) * 0.45 : 0.5, at: [e[0] * 0.55, e[1] * 0.45], turn: 0.4, bY: low && !ring ? -0.32 : ring ? -0.21 : -0.25, bZ: 0.05, pitch: 0.05, rH: line ? [0.0, -0.12, 0.4] : [0.02 + 0.08 * Math.sign(e[0]), -0.24, 0.33], rP: [-0.6, -0.8, -0.1], rF: [-0.12, 0.5], lF: [0.21, -0.38], lH: [0.47, -0.03, -0.11], lP: [0.45, -0.85, -0.35] })],
    [r2, pose({ ...HOME, bY: -0.17, bZ: 0.02, lH: [0.43, 0.25, -0.12], lP: [0.8, -0.35, -0.45] })],
  ];
  // (from the hilt it goes round his side, not over his own shoulder)
  if (both) back.unshift([Math.max(r1 * 0.62, r0 - 0.06), { two: 0, lH: [0.4, -0.26, 0.24], lP: [0.6, -0.8, 0] }]);
  return r2 - r1 < 0.1 ? back.slice(1) : back;
}
