import { DIM } from '../../player/heroDims.js';
import { createDuelPoses } from '../duelist/poses.js';
import { overlapOn, BOSS_OVERLAP } from '../duelist/bossMotion.js';
import { TELL } from '../../../combat/rules.js';
import { Figure, armFor, add, sub, len } from './figure.js';
import { HANDS, handTracks } from './hands.js';
import { FORM_POSES, GUARDS, RUN, BREATH } from './poses.js';

// TIAN LEI AS HE IS DRAWN (`?anatomy=poses`; duelist/twin.js, ADR-boss-anatomy): his moves keyed again for the eye, on the same
// clock. The fight goes on being read off moves.js; what strikes is where it was there within a few cm at every contact.
//
//   drawnFrame.js   this: places, stands, a beat's clock, and the way a key says all that
//   drawnBlows.js   punches, palms, elbow, shoulder, kicks, the sweep, the leaps
//   drawnKi.js      what he throws, calls down and holds lit; his stances, his ascensions
//   drawnClips.js   what is done to him, his wards, his knees, his entrance
//   drawnKeys.js    which beat gets what
//
// poses.js gives a hand as an offset from a shoulder that is itself on its way, so no fist ever went down a line. Here a hand
// (R, L), an elbow (Rp, Lp), a foot in the air (Ra, La) and its knee (Rk, Lk) are places and ways in his own space, metres before
// him, and figure.js turns them into the offsets they are at that moment of the clip. A key says when it is in seconds from the
// contact. A blow's target comes from the fight's own contact (`mark`) and its body is moved until the arm is as long as asked
// (`stretch`), so a retuned reach carries the pose along.

export const ANK = DIM.ankle;
export const fig = new Figure();
const was = new Figure();
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------------------------------------------------------------- places
/** Off the root of his neck: x out to its side, y up, z ahead. */
export const chin = (x, y, z) => (f) => add(f.neck, [x, y, z]);
/** Fixed in his chest (its middle, at the ribs), in his hips. */
export const chest = (x, y, z) => (f) => f.onChest(x, y, z);
export const hips = (x, y, z) => (f) => f.onHips(x, y, z);
const place = (v, f) => (typeof v === 'function' ? v(f) : v);
export const mixed = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** On the way from one place to another: `k` of it, and off the straight line by `o`. */
export const toward = (a, b, k, o = [0, 0, 0]) => (f) => add(mixed(place(a, f), place(b, f), k), o);
export const long = (X, k = 0.03) => [X[0], X[1], X[2] + k];
export const unit = (v) => { const n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const EYES = [0, 1.42, 1.7]; // where the hero's head is, about

/** The feet he strikes off: the left one leads and stays the one in front. */
export const SET = { lF: [0.19, 0.26], rF: [-0.19, -0.26], lFy: 0.12, rFy: -0.7 };
export const DRIVE = { lF: [0.18, 0.34], rF: [-0.18, -0.42], lFy: 0.05, rFy: -0.2 }; // the rear foot turned over on its ball
export const STEP = { lF: [0.17, 0.42], rF: [-0.18, -0.34], lFy: 0.05, rFy: -0.55 };
export const LUNGE = { lF: [0.2, 0.56], rF: [-0.25, -0.44], lFy: 0.05, rFy: -0.35 };
export const WIDE = { lF: [0.27, 0.24], rF: [-0.27, -0.2], lFy: 0.35, rFy: -0.65 };
export const HORSE = { lF: [0.33, 0.04], rF: [-0.33, 0], lFy: 0.45, rFy: -0.45 };

// ---------------------------------------------------------------- the three guards
/** A guard with its hands, elbows and head given as places. */
function stand(G, { R, L, Rp, Lp, look = EYES, ...k }) {
  const g = { ...G, ...k };
  fig.of(g);
  g.rH = fig.offset(-1, place(R, fig));
  g.lH = fig.offset(1, place(L, fig));
  g.rP = fig.toBody(Rp);
  g.lP = fig.toBody(Lp);
  Object.assign(g, fig.eyes(look, 0.95));
  for (const f of ['rF', 'lF']) if (g[f].length === 2) g[f] = [g[f][0], ANK, g[f][1]];
  return Object.freeze(g);
}
export const GUARDS_D = Object.freeze([
  // the Challenger: both fists up, the chin behind them, on two springy legs (he sat in a deep lunge)
  stand(GUARDS[0], { bY: -0.1, bZ: 0, pitch: 0.04, yaw: -0.46, hip: -0.06, spX: 0.05, spY: -0.02, R: chin(-0.09, -0.05, 0.2), Rp: [-0.4, -1, 0], L: chin(0.09, -0.07, 0.43), Lp: [0.4, -1, 0.05], ...SET, rK: [-0.35, 0, 1], lK: [0.3, 0, 1] }),
  // Sunfire: upright, the open hand at the hero, the other fist loose off his sash
  stand(GUARDS[1], { bY: -0.05, bZ: 0, pitch: 0, yaw: -0.32, hip: -0.06, spX: 0, spY: 0, R: hips(-0.24, 0.1, 0.09), Rp: [-0.7, -0.1, -1], L: [0.08, 1.25, 0.49], Lp: [0.45, -1, -0.05], lF: [0.17, 0.2], rF: [-0.17, -0.2], lFy: 0.12, rFy: -0.55, rK: [-0.25, 0, 1], lK: [0.25, 0, 1] }),
  // Thunder: no guard at all, the hands open and low before his thighs
  stand(GUARDS[2], { bY: -0.02, bZ: 0, pitch: 0, yaw: -0.12, hip: -0.02, spX: -0.06, spY: 0, R: [-0.25, 0.92, 0.16], Rp: [-0.6, -0.2, -1], L: [0.25, 0.92, 0.2], Lp: [0.6, -0.2, -1], look: [0, 1.36, 1.7], lF: [0.14, 0.14], rF: [-0.14, -0.15], lFy: 0.18, rFy: -0.35, rK: [-0.15, 0, 1], lK: [0.15, 0, 1] }),
]);

/** Where a hand waits that is not striking, by form: at the jaw; the fist at his hip and the lead hand open; both low. `lead`: the
 *  left one out before him. */
const JAW_R = { R: chin(-0.09, -0.05, 0.2), Rp: [-0.45, -1, -0.1], hr: HANDS.fist }, JAW_L = { L: chin(0.09, -0.05, 0.21), Lp: [0.45, -1, -0.1], hl: HANDS.fist };
export const WAIT = Object.freeze([
  { r: JAW_R, l: JAW_L, lead: { L: chin(0.08, -0.07, 0.42), Lp: [0.4, -1, 0.05], hl: HANDS.fist } },
  { r: { R: hips(-0.24, 0.11, 0.07), Rp: [-0.6, -0.1, -1], hr: HANDS.loose }, l: { L: chest(0.2, 0, 0.3), Lp: [0.6, -1, -0.2], hl: HANDS.palm }, lead: { L: chin(0.08, -0.2, 0.44), Lp: [0.45, -1, -0.05], hl: HANDS.palm } },
  { r: { R: hips(-0.27, 0.05, 0.1), Rp: [-0.7, -0.1, -1], hr: HANDS.easy }, l: { L: hips(0.26, 0.09, 0.16), Lp: [0.7, -0.1, -1], hl: HANDS.easy }, lead: { L: hips(0.22, 0.16, 0.24), Lp: [0.7, -0.3, -1], hl: HANDS.easy } },
]);

// ---------------------------------------------------------------- a pose set a form
/** Keys that say when they are (`at`, s of the clip) go there: a beat's own clock (realise.js) has no place for one inside a bait
 *  hold, and lays the cocked pose twice. */
function timed(keys) {
  if (!keys.some((k) => k.at !== undefined)) return keys;
  const out = [], had = new Set();
  for (const k of keys) {
    if (k.at === undefined) out.push(k);
    else if (!had.has(k.at)) had.add(k.at), out.push({ ...k, t: k.at });
  }
  return out.sort((a, b) => a.t - b.t);
}
/** One pose set per form; a clip of theirs keeps what the hands do in it. */
export const SETS = GUARDS_D.map((G, i) => {
  const D = createDuelPoses(G, { breath: BREATH, run: RUN[i] }), compile = D.compileClip;
  D.compileClip = (keys, dur, opt) => {
    const list = timed(keys), c = compile(list, dur, opt);
    c.hands = handTracks(list);
    c.form = i;
    return c;
  };
  return D;
});

// ---------------------------------------------------------------- keys made
const clipOf = (D, list) => D.compileClip(D.completeBeat(list.map(({ t, k }) => ({ ...k, t }))), list[list.length - 1].t + 0.6, { hold: true });
/** The keys the fight plays in beat `b` on their times, as realise.js lays them (the cocked pose again as its hold ends). */
function laid(b, keys) {
  const cock = b.def.cock ?? 0.8, out = keys.map(([u, k]) => ({ t: u <= 1 ? b.at(u) : b.impact + (u - 1) * b.F, k }));
  const held = b.H > 1e-3 ? keys.filter(([u]) => u <= cock + 1e-6).sort((x, y) => y[0] - x[0])[0] : null;
  if (held) out.push({ t: b.at(held[0]) + b.H, k: held[1] });
  return out.sort((x, y) => x.t - y.t);
}

const NEAR = armFor(47);
/** What the hand of side `s` at `W` is off its shoulder: never folded flat. */
function offset(f, s, W) {
  const S = f.shoulder(s), v = sub(W, S), d = len(v);
  return f.offset(s, d < NEAR ? add(S, d > 1e-3 ? v : [0, -0.4, 1], NEAR / Math.max(d, 1e-3)) : W);
}
const PLACES = ['R', 'L', 'Rp', 'Lp', 'Ra', 'La', 'Rk', 'Lk', 'look', 'eyes'];
/** The places and ways of pose `k` turned into what a key says, his body as `f` has it (`g`: as his left hand finds it). */
function say(k, f, g = f) {
  if (k.R) k.rH = offset(f, -1, place(k.R, f));
  if (k.Rp) k.rP = f.toBody(place(k.Rp, f));
  if (k.Ra) k.rF = f.foot(-1, place(k.Ra, f));
  if (k.La) k.lF = f.foot(1, place(k.La, f));
  if (k.Rk) k.rK = f.toBody(k.Rk);
  if (k.Lk) k.lK = f.toBody(k.Lk);
  if (k.L) k.lH = offset(g, 1, place(k.L, g));
  if (k.Lp) k.lP = g.toBody(place(k.Lp, g));
  if (k.hdY === undefined) {
    const e = g.eyes(k.look ?? EYES, k.eyes ?? 0.95);
    if (k.hdX !== undefined) e.hdX = k.hdX;
    Object.assign(k, e);
  }
  for (const n of PLACES) delete k[n];
  return k;
}
/** Every key of `list` ([{ t, k }]) said where his body is as it is read. */
function spoken(D, list) {
  const clip = clipOf(D, list.filter(({ k }) => !bare(k))), late = overlapOn() ? -BOSS_OVERLAP.free : 0, also = late ? new Figure() : fig;
  for (const { t, k } of list) if (!bare(k)) say(k, fig.read(clip, t), late ? also.read(clip, t + late) : fig);
  return list;
}
/** Out of his guard the feet are where the load has them before the rest of him is, s: creeping there under the pose each took two
 *  short steps for its one. */
const FEET = 0.13;
function stepped(b, list) {
  const n = list.find(({ k }) => !bare(k));
  if (b.start > 1e-3 || !n?.k.rF || !n.k.lF || n.k.rF.length > 2 || n.k.lF.length > 2 || n.t < FEET + 0.05) return list;
  const { rF, lF, rFy, lFy } = n.k;
  return [{ t: b.start + FEET, k: { rF, lF, rFy, lFy } }, ...list].sort((x, y) => x.t - y.t);
}
/** `keys` ([s from the contact, pose]) as realise.js takes them. */
export function made(D, b, keys) {
  const list = stepped(b, keys.map(([s, k]) => ({ t: b.impact + s, k: { ...k } })).sort((x, y) => x.t - y.t));
  return spoken(D, list).map(({ t, k }) => [t <= b.impact ? Math.max(0, (t - b.start) / Math.max(1e-3, b.impact - b.start)) : 1 + (t - b.impact) / b.F, { ...k, at: t }]);
}
/** `keys` ([s, pose]) as a clip of their own (his reactions, his entrance). */
export function clipFrom(D, keys, dur, opt) {
  return D.compileClip(spoken(D, keys.map(([t, k]) => ({ t, k: { ...k } })).sort((x, y) => x.t - y.t)).map(({ t, k }) => ({ ...k, t })), dur, opt);
}
/** One pose by itself, said standing in it (a recovery's keys: they have no contact to count from). */
export const still = (k) => { const o = pose(k); return say(o, fig.of(o)); };

// ---------------------------------------------------------------- a beat's clock
/** The moments of beat `c.b`, s from its contact: its start; the pose a held tell is in; the cock (and as a bait hold ends); the
 *  contact before; when the next pose is due (`due`); when he comes out of a vanish (`came`) and goes into the next one's (`gone`). */
export function clock(c) {
  const { b, beats } = c, cu = b.def.cock ?? 0.8, i = beats.indexOf(b), p = beats[i - 1], n = beats[i + 1], go = -Math.max(0.09, (1 - cu) * b.W);
  const at = (x, u) => x.start + u * x.W - b.impact, vanish = (x) => (x?.def.flit ? at(x, 0) + 0.004 : x?.def.blink && !x.def.blink.sign ? at(x, 0.1) + 0.004 : NaN);
  return {
    start: b.start - b.impact, at: (u) => at(b, u), held: at(b, Math.min(0.36, cu - 0.2)), cock: go - b.H, go, hold: b.H,
    prev: p ? p.impact - b.impact : -Infinity, next: n ? n.impact - b.impact : Infinity, end: b.end - b.impact, came: vanish(b), gone: vanish(n),
    get due() {
      return n ? c.first(n) - b.impact : b.end - b.impact + 0.4;
    },
  };
}
/** Where the fight has a limb of his at a beat's contact (or `at` s after it): `what` a joint of figure.js, `s` -1 right, 1 left. */
export const mark = (c, what, s, at = 0) => was.read((c.fought ??= clipOf(FORM_POSES[c.i], laid(c.b, c.old))), c.b.impact + at)[what](s);
/** ... and in a pose of the fight's, given alone (a recovery's). */
export const handOf = (k, s) => was.with(k).hand(s);
/** How high he is drawn ([[s, m], ...]) as keys of a beat. */
export const rise = (list) => list.map(([s, up]) => [s, { up }]);
const bare = (k) => k.bY === undefined; // (a key with no body in it: how high he is, where his feet go)

// ---------------------------------------------------------------- poses
const LEVEL = { bX: 0, bY: -0.1, bZ: 0, pitch: 0.04, yaw: 0, roll: 0, hip: 0, hipZ: 0, hipX: 0, spX: 0.03, spY: 0, spZ: 0, flat: 0.95, swF: [0, 0, 1], sw: [0.15, 1.2] };
/** His hips over the line between his feet: back on to the rear leg is across on to it too, and a lunge comes over the front one. */
const ACROSS = 0.75;
function across({ rF, lF, bX, bZ = 0 }) {
  if (bX !== undefined || !rF || !lF) return bX ?? 0;
  const r = rF[rF.length - 1], way = lF[lF.length - 1] - r;
  return way > 0.24 ? ACROSS * (rF[0] + (lF[0] - rF[0]) * clamp((bZ - r) / way, 0, 1)) : 0;
}
/** A pose: what it does not name is level; knees go where their feet point. */
export function pose(p) {
  const o = { ...LEVEL, ...p, bX: across(p) };
  if (o.rF && !o.rK && !o.Rk) o.Rk = [Math.sin((o.rFy ?? -0.5) * 0.8) - 0.1, 0, Math.cos(o.rFy ?? -0.5)];
  if (o.lF && !o.lK && !o.Lk) o.Lk = [Math.sin((o.lFy ?? 0.1) * 0.8) + 0.1, 0, Math.cos(o.lFy ?? 0.1)];
  return o;
}
const HIPS = ['bX', 'bY', 'bZ', 'pitch', 'yaw', 'roll', 'hip', 'hipX', 'hipZ'], TRUNK = ['spX', 'spY', 'spZ'];
/** His body on the way from one pose to the next: the hips `kh` of it done, the chest `kc`. */
export function between(a, z, kh = 0.62, kc = 0.45) {
  const o = {};
  for (const f of HIPS) o[f] = (a[f] ?? 0) + ((z[f] ?? 0) - (a[f] ?? 0)) * kh;
  for (const f of TRUNK) o[f] = (a[f] ?? 0) + ((z[f] ?? 0) - (a[f] ?? 0)) * kc;
  return o;
}
/** Pose `k` moved along his own line until `far(figure)` is `want`. */
function along(k, far, want, lo, hi) {
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    if (far(fig.of({ ...k, bZ: m, bX: across({ ...k, bZ: m }) })) > want) lo = m;
    else hi = m;
  }
  return { ...k, bZ: (lo + hi) / 2 };
}
/** How far ahead his hips may go: over the front foot, no further. */
const over = (k) => Math.max(k.lF?.[k.lF.length - 1] ?? 0.4, k.rF?.[k.rF.length - 1] ?? -1) - 0.06;
/** … until the arm of side `s` has its hand at `W` with `deg` at the elbow (what his hips cannot give without his falling after it
 *  his shoulder does, turned further into the blow); the upper arm its elbow at `E`; the leg its ankle at `W` with `deg` at the
 *  knee; his shoulder as far ahead as `W`. */
export function stretch(k, s, W, deg, lo = -0.25, hi = over(k)) {
  let o = k;
  for (let t = 0; t < 0.56; t += 0.08) {
    o = along({ ...k, yaw: (k.yaw ?? 0) - s * t * 0.6, spY: (k.spY ?? 0) - s * t * 0.4 }, (f) => f.reach(s, W), armFor(deg), lo, hi);
    if (o.bZ < hi - 0.01) break;
  }
  return stands(o);
}
/** … and he stands on it: hips that stay back for a long arm come down by up to `SINK`, and what is left the foot before him comes
 *  nearer (it hung in the air at the end of a leg that is not that long). */
const SINK = 0.07, REACH = 0.815;
function stands(k) {
  if (k.bZ > -0.05) return k;
  const f = fig.of(k), o = { ...k }, front = [['rF', -1], ['lF', 1]].filter(([n, s]) => k[n]?.length === 2 && k[n][1] > f.hip(s)[2]);
  const low = Math.max(0, ...front.map(([n, s]) => f.hip(s)[1] - DIM.ankle - Math.sqrt(Math.max(0, REACH ** 2 - (k[n][0] - f.hip(s)[0]) ** 2 - (k[n][1] - f.hip(s)[2]) ** 2))));
  if (!low) return k;
  o.bY = (k.bY ?? 0) - Math.min(low, SINK);
  for (const [n, s] of low > SINK ? front : []) {
    const h = f.hip(s), x = k[n][0] - h[0], z = k[n][1] - h[2], q = Math.sqrt(Math.max(0, REACH ** 2 - (h[1] - SINK - DIM.ankle) ** 2) / (x * x + z * z));
    if (q < 1) o[n] = [h[0] + x * q, h[2] + z * q];
  }
  return o;
}
export const elbowed = (k, s, E, lo = -0.25, hi = 0.5) => along(k, (f) => len(sub(E, f.shoulder(s))), DIM.upperArm, lo, hi);
export const legged = (k, s, W, deg, lo = -0.35, hi = 0.4) => along(k, (f) => len(sub(W, f.hip(s))), Math.sqrt(DIM.thigh ** 2 + DIM.shin ** 2 - 2 * DIM.thigh * DIM.shin * Math.cos((deg * Math.PI) / 180)), lo, hi);
export const shouldered = (k, s, W, lo = -0.25, hi = 0.5) => along(k, (f) => W[2] - f.shoulder(s)[2], 0, lo, hi);

/** The right leg (or the left) with its thigh along `t` and its shin along `s`, ways in his own space. */
const leg = (side, t, s) => (f) => add(add(f.hip(side), unit(t), DIM.thigh), unit(s), DIM.shin);
export const legR = (t, s) => ({ Ra: leg(-1, t, s), Rk: t });
export const legL = (t, s) => ({ La: leg(1, t, s), Lk: t });

/** THE SIGN before a vanish: the flat of the right hand raised before his brow, the elbow out; he is settled, and looks at the hero. */
const SIGN = { ...SET, lF: [0.16, 0.16], rF: [-0.17, -0.14], rFy: -0.45, L: [0.25, 0.93, 0.1], Lp: [0.6, -0.2, -1], hl: HANDS.easy, hr: HANDS.sign };
export const SIGN_UP = () => pose({ ...SIGN, yaw: -0.22, bY: -0.07, spX: 0, R: chin(-0.08, -0.04, 0.27), Rp: [-1, -0.7, 0], L: [0.24, 0.96, 0.14] });
export const SIGN_HELD = () => pose({ ...SIGN, yaw: -0.16, bY: -0.05, pitch: 0, spX: -0.02, R: chin(-0.05, 0.04, 0.24), Rp: [-1, -0.45, 0.1], look: [0, 1.34, 1.7] });
/** … as a beat's first keys: up, held to the vanish (`u` of the windup), and there he stands already in `first`. */
export const signed = (T, u = 0.5) => [[T.at(0.36 * u), SIGN_UP()], [T.at(u) - 0.01, SIGN_HELD()]];

/** How long he stays on the line of a blow, s: what it struck may be met this much after the contact (combat/contact.js, `fwd`), and
 *  he is held there through the stop. */
export const LINE = 0.09, THRU = 0.045;
/** What he needs from his guard into the next blow's load, s. */
export const PAUSE = 0.15;
/** What a pose is on its way to under a breath, a long wind-up half done. */
export const breath = (a, z) => ({ yaw: ((a.yaw ?? 0) + (z.yaw ?? 0)) / 2, bY: ((a.bY ?? -0.1) + (z.bY ?? -0.1)) / 2 + 0.02, spX: (a.spX ?? 0.03) - 0.05 });

/** Home at `t`, and after his last blow on into his own stand (not where the move has a recovery of its own: `after`, its length s). */
export const homeward = (c, t, home) => {
  const g = Math.min(t + 0.22, c.T.end + c.after - 0.03);
  return c.last && g > t + 0.08 ? [[t, pose(home)], [g, GUARDS_D[c.i]]] : [[t, pose(home)]];
};

/**
 * A blow's keys. `coil`: the pose it goes from (held through a bait hold); `held`: the pose a blue or red one is already in by
 * u .36 (ADR-225) and tightens from; `via`: the limbs half way; `hit`; `on`: the limb a moment later, if the fight's goes on through
 * (`THRU` s: a contact met late is held there); `after`: what changes while he stays on the line (`stay` s);
 * `home`: where it leaves him (`back` s, or sooner if the next pose is due). Before a vanish he does not go home: he is gone off
 * the end of the blow, and stands loaded where he comes out.
 */
export function blow(c, { coil, held = null, swing = null, via = {}, hit, after = {}, on: past = null, home, kh, kc, half = 0.5, stay = LINE, back = 0.28 }) {
  const T = c.T, keys = [], C = pose(coil), H = pose(hit);
  if (c.sign) keys.push(...signed(T), [T.at(0.5) + 0.05, pose(coil)]);
  else if (T.came > -9) {
    // (out of a vanish: loaded on two feet within a few frames, tightening from there)
    keys.push([T.came + 0.075, pose({ ...coil, ...(held ?? {}), bY: (coil.bY ?? -0.1) - 0.02 })]);
    if (T.go - T.cock > 0.05) keys.push([T.cock, pose(coil)]);
  } else if (held) {
    if (swing && c.start && T.held - T.start > 0.3) keys.push([(T.start + T.held) / 2, pose({ ...held, ...between(GUARDS_D[c.i], pose(held), 0.5, 0.5), ...swing })]);
    keys.push([T.held, { ...pose(held), e: 'o' }]);
    if (T.go - T.held > 0.5) keys.push([T.held + (T.go - T.held) * 0.45, pose({ ...held, ...breath(held, coil) })]); // (a long one goes on living: he winds on under a breath)
  } else {
    if (c.start && T.cock - T.start > 0.2) {
      keys.push([T.start + (T.cock - T.start) * 0.62, pose({ ...coil, ...between(GUARDS_D[c.i], C, 0.8, 0.7) })]); // (drawn early, so it can be read, and tightened from there)
    }
    if (T.go - T.cock > 0.05) keys.push([T.cock, pose(coil)]);
  }
  keys.push([T.go, C], [T.go * (1 - half), { ...between(C, H, kh, kc), swF: C.swF, sw: C.sw, ...via }], [0, { ...H, e: 'l' }]);
  const on = pose({ ...hit, ...after });
  if (T.gone > 0) keys.push([Math.max(0.04, T.gone - 0.012), { ...on, e: 'o' }]);
  else {
    const t = Math.min(back, T.due - PAUSE);
    if (past && T.due > THRU + 0.1) keys.push([THRU, pose({ ...hit, ...past })]);
    keys.push([Math.min(stay, T.due - 0.06), { ...on, e: 'o' }]);
    if (home && t > stay + 0.08) keys.push(...homeward(c, t, home)); // (no time to: he goes from this blow straight into the next one's load)
  }
  return keys;
}
export const heldTell = (mo) => mo?.tell === TELL.BLUE || mo?.tell === TELL.RED;
