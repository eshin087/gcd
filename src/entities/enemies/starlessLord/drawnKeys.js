import { P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { contactOf } from '../duelist/drawnParts.js';
import { perPhase } from '../duelist/realise.js';
import { hangTwins } from '../duelist/twin.js';
import { GUARDS, glidePose } from './poses.js';
import { TUNING } from './tuning.js';
import { lordSet } from './drawnSet.js';
import * as cuts from './drawnCuts.js';
import * as casts from './drawnCasts.js';
import * as sabres from './drawnSabres.js';
import * as staff from './drawnStaff.js';
import * as great from './drawnGreat.js';

// VARR NIHIL AS HE IS DRAWN (`?anatomy=poses`; duelist/twin.js, ADR-boss-anatomy): his own keys for the eye, one pose set per blade
// form. The fight is read off moves.js; what stands here plays on the same clock, and the hand or the blade that strikes is where it
// was at every contact.
//
// moves.js makes almost every blow with a dozen generators (a cut along a path, a spin, a somersault, a cast ...). Each of them says
// what it made (`kind`), so its twin is written once here and mends every move that uses it; a blow with keys of its own, or one that
// needs more, stands under `moves`.
//
//   drawnSet.js     the pose sets, and the fields of his own a key may carry
//   drawnFrame.js   where a key puts his hands: a new body under a blow whose hand and blade stay
//   drawnCuts.js    the blades' blows
//   drawnSabres.js  form 2's: a sabre in each hand
//   drawnStaff.js   form 3's: a staff he stands beside
//   drawnGreat.js   form 4's: one long blade in both hands
//   drawnCasts.js   what his left hand throws, drags and crushes; drawnHands.js turns the wrist and shuts the fingers

const KIND = new WeakMap();
/** The keys of a generator, told apart: `gen` its name, `o` what it was asked for. Gives the keys back. */
export const kind = (keys, gen, o = {}) => (KIND.set(keys, { ...o, gen }), keys);
export const kindOf = (keys) => KIND.get(keys) ?? null;

// ---------------------------------------------------------------- the guards
/** A guard of his with what is drawn otherwise; `was`: the one the fight's keys are said round (drawnFrame.js `keep`). */
const guard = (i, o) => Object.defineProperty({ ...GUARDS[i], ...o }, 'was', { value: GUARDS[i] });
export const GUARDS_D = [
  // 1: he stands on his legs, not in them, and the free hand hangs open and low before the hip (it was held out like a cup)
  guard(0, { bY: -0.045, lH: [0.17, -0.34, 0.21], lP: [0.85, -0.05, -0.5], spX: 0 }),
  guard(1, {}),
  guard(2, {}),
  guard(3, great.vigil(GUARDS[3])),
];
const OPT = { breath: { k: 2.2, period: 3.6 } };
const RUN_3 = { hand: [-0.05, -0.34, 0.1], pole: [-0.8, -0.4, -0.3], blade: [-1.3, 0.2], flat: [0, 1, 0] };
const SETS = GUARDS_D.map((G, i) => lordSet(G, i === 2 ? { ...OPT, run: RUN_3 } : OPT));

// ---------------------------------------------------------------- the generators' twins
const TWINS = {
  cut: cuts.cut, thrust: cuts.thrust, peril: cuts.thrust, over: cuts.over, flip: cuts.flip, aerial: cuts.aerial, spin: cuts.spin, sweep: cuts.sweep,
  push: casts.push, bolt: casts.bolt, pull: casts.pull, grip: casts.grip, hurl: casts.hurl, feintHand: casts.feintHand, star: casts.star, storm: casts.storm,
  throw: sabres.toss, backflip: sabres.backflip, fall: cuts.fall,
};
/** … what a form does otherwise. */
const OWN = [{}, {
  cut: sabres.cutR, cutL: sabres.cutL, thrust: sabres.thrustR, peril: sabres.thrustR, over: sabres.overBoth, flip: sabres.flipBoth, aerial: sabres.aerialBoth, sweep: sabres.sweepBoth,
  cross: sabres.cross, catch: sabres.catching, thrustBoth: sabres.thrustBoth,
}, {
  cut: staff.cut, spin: staff.spin, sweep: staff.sweep, over: staff.over, thrust: staff.thrust, peril: staff.thrust, flip: staff.flip, backflip: staff.backflip,
  push: staff.besides(casts.push), bolt: staff.besides(casts.bolt), pull: staff.besides(casts.pull), grip: staff.besides(casts.grip), hurl: staff.besides(casts.hurl),
  star: staff.besides(casts.star), storm: staff.storm, fall: staff.fall, rift: staff.plant,
}, {
  cut: great.cut, spin: great.spin, sweep: great.sweep, thrust: great.thrust, peril: great.thrust, over: great.over, fall: great.fall, rift: great.plant, night: great.night,
}];

/** A long step: the heel of the leg he leaves behind comes up, and its toes turn the way its shin leans over them. At fifty degrees out
 *  he stood on the inner edge of that foot. */
const stride = ([u, k]) => {
  if (!k.rF || !k.lF) return [u, k];
  const z = (f) => f[f.length - 1], back = z(k.rF) < z(k.lF) ? 'r' : 'l', side = back === 'r' ? -1 : 1, d = Math.abs(z(k.rF) - z(k.lF)), out = (k[`${back}Fy`] ?? 0) * side;
  const w = Math.min(1, Math.max(0, (d - 0.88) / 0.25)), to = out + (Math.min(out, 0.45) - out) * w, a = to * side - (k.yaw ?? 0) + 0.12 * side;
  return out - to < 0.02 ? [u, k] : [u, { ...k, [`${back}Fy`]: to * side, [`${back}K`]: [Math.sin(a), 0, Math.cos(a)] }];
};
/** He steps out with the foot in front to the side a blow takes his hips to, and stands there from then on. The long blade's cuts carry them 30 cm past
 *  the line between his feet, and he hung out over the floor beside both of them as they landed. */
const SIDE = { from: 0.1, most: 0.17 };
const under = (keys) => {
  const hit = keys.find(([u, k]) => u > 1 - 1e-6 && u < 1.01 && k.bX !== undefined && k.rF && k.lF)?.[1], z = (f) => f[f.length - 1], up = (f) => f.length > 2 && f[1] > DIM.ankle + 0.03;
  if (!hit || up(hit.rF) || up(hit.lF)) return keys;
  const foot = z(hit.rF) > z(hit.lF) ? 'rF' : 'lF', F = hit[foot], R = hit[foot === 'rF' ? 'lF' : 'rF'], dx = F[0] - R[0], dz = z(F) - z(R);
  const on = Math.min(1, Math.max(0, ((hit.bX - R[0]) * dx + ((hit.bZ ?? 0) - z(R)) * dz) / Math.max(1e-6, dx * dx + dz * dz))), off = hit.bX - R[0] - dx * on;
  if (Math.abs(off) < SIDE.from) return keys;
  const by = Math.sign(off) * Math.min(SIDE.most, (Math.abs(off) - SIDE.from) / Math.max(0.4, on));
  return keys.map(([u, k]) => (u > 1 - 1e-6 && k[foot] && Math.hypot(k[foot][0] - F[0], z(k[foot]) - z(F)) < 0.06 ? [u, { ...k, [foot]: [k[foot][0] + by, ...k[foot].slice(1)] }] : [u, k]));
};
/** What his left hand threw or dragged, and a blow to come: it hangs there open for a third of the time it has, and is half way back as
 *  that blow begins: to the hilt it goes to (`two`), before him, or round his chest (the staff is at his far side). It stood out there to
 *  the last and came home 60 cm in three frames. So does the free hand of a cut that the next blow wants on the hilt. */
const CAST = new Set(['push', 'bolt', 'pull', 'grip', 'hurl', 'star', 'storm']), HALF = [0.16, -0.3, 0.24], ROUND = [-0.02, -0.18, 0.4];
const comesBack = (keys, gen, next, f) => {
  const at = keys.findLastIndex(([, q]) => !q.settle), [u, k] = keys[at], two = f === 4 || (f === 1 && next.def.keys.some(([v, q]) => v < 1 && q.two > 0)), cast = CAST.has(gen);
  if (!(u > 1.4) || k.two > 0 || !k.lH || !(cast || (two && f === 1))) return keys;
  const last = [u, { ...k, ...(two ? { two: 0.5 } : { lH: k.lH.map((v, i) => (v + (f === 3 ? ROUND : HALF)[i]) / 2) }), ...(cast ? { e: 's', lw: 0.5 } : {}) }];
  return [...keys.slice(0, at).map(([v, q]) => [v, two && v > 1 - 1e-6 && v < 1.01 ? { ...q, two: q.two ?? 0 } : q]), ...(cast ? [[1 + (u - 1) * 0.36, k]] : []), last];
};
/** The shortest way home that can wait for a blow to be held at its end (s): in a shorter one he goes as soon as it has gone all of its way (he
 *  stood up and turned back in a twentieth of a second, and the long blade whipped to and fro). */
const HELD = 0.4;
/** Every beat of form `f` that has no keys of its own under `moves`. */
const each = (f) => (old, b, beats, phase, def) => {
  const K = KIND.get(b.def.keys), make = K && (OWN[f - 1][K.gen] ?? TWINS[K.gen]), i = beats.indexOf(b), next = beats[i + 1] ?? null;
  left = last = null;
  rest = b.F - (b.end - b.impact);
  if (!make || !contactOf(old) || (b.def.left && f !== 2)) return null; // (the second sabre's cuts are form 2's alone)
  let keys = make(old, K, { b, form: f, phase, G: GUARDS_D[f - 1], tell: b.def.tell, own: b.def.formKeys ?? b.def.keys, first: i === 0, next, nextK: next && KIND.get(next.def.keys), prev: beats[i - 1] ?? null });
  if (f === 3) left = staff.turnOf(keys ?? old);
  last = K.gen;
  const k = keys?.filter(([, q]) => q.bX !== undefined).at(-1)?.[1];
  off = [k?.bX ?? 0, k?.bZ ?? 0];
  if (keys && K.gen === 'sweep') rest += (cuts.EASY - 1) * b.F;
  if (keys && !next && !def?.recoveryKeys && !(b.S > 0) && def?.recovery * perPhase(TUNING.recoveryScale, f) < HELD && keys.at(-1)[1].settle) {
    keys = keys.filter(([, q]) => !q.settle);
    rest -= (2 - keys.at(-1)[0]) * b.F;
  }
  const back = keys && next && !(b.S > 0) && !CAST.has(KIND.get(next.def.keys)?.gen) ? comesBack(keys, K.gen, next, f) : keys;
  if (!back || K.gen === 'spin' || K.gen === 'sweep') return back; // (whirls: on one foot, the other goes round)
  return f < 3 ? under(back).map(stride) : under(back);
};
/** What the last beat was, how long its follow-through goes on into the way home (s), where it left his hips (x, z) and, form 3, his chest
 *  (the beats of a move are asked for one after the other, then its recovery). */
let left = null, last = null, rest = 0, off = [0, 0];
/** How a move ends as it is drawn (moves.js hangs it on every one; twin.js): on the staff he comes back to his guard round it, with the
 *  long blade to the vigil; in the other two the steel is shaken off at the speed of a hand and not of a blow. None of it before the blow
 *  has gone all of its way: `on(w)`, the part `w` of what is left then; after a string he takes a breath first. */
export const drawnRecovery = (old, def, form) => {
  if (def.transition || (form > 2 && !last)) return null;
  const T = def.recovery * perPhase(TUNING.recoveryScale, form), r = Math.max(0, rest) / T, breath = def.recoveryKeys ? 0.28 / T : 0;
  const on = (w, b = breath) => Math.min(0.95, Math.max(b, r + (1 - r) * w));
  if (form === 3 && left !== null) return staff.recover(left, on, (1 - r) * T, GUARDS_D[2]);
  if (form === 4) return great.recover(last, def, on, off, GUARDS_D[3]);
  if (!(old?.length > 1 && old[0][0] < 0.3)) return null;
  // (out of a blow that fell he comes up first, the steel still before him: swung to his side from down there its point was in the floor,
  // and his arm sprang half a metre to lift it out)
  if (FELL.has(last)) return [[Math.min(0.5, on(0.24)), UP_FIRST[form - 1]], [0.68, { ...old[0][1], e: 's' }], [0.86, old[1][1]]];
  // (and he sets off from rest: the fight's shake starts at its full speed, a quarter turn of the chest and the arm in two frames)
  return old.map(([u, k], i) => (i ? [Math.max(u, 0.66), k] : [Math.min(0.45, on(0.1)), { ...k, e: 's' }]));
};
const FELL = new Set(['over', 'flip', 'fall']);
const UP_FIRST = [
  { e: 's', arm: 0, two: 0, bY: -0.2, yaw: 0.3, rH: [-0.03, -0.32, 0.34], rP: [-0.8, -0.3, -0.2], sw: [-0.25, -0.3] },
  { e: 's', arm: 0, larm: 0, bY: -0.2, yaw: 0.12, rH: [-0.05, -0.3, 0.36], sw: [-0.16, -0.32], lH: [0.06, -0.3, 0.34], lsw: [0.16, -0.32] },
];

// ---------------------------------------------------------------- moves of their own, per form
const MOVES_D = [{}, {}, {}, {}];

/** For makeRealise (`drawn`), one for each form. */
export const DRAWN = SETS.map((D, i) => ({ ...D, set: () => D, each: each(i + 1), moves: MOVES_D[i] }));

/** The twins of his reaction clips, form by form (`CLIPS`: their keys; `BY_FORM`: compiled). */
export function twinClips(CLIPS, BY_FORM) {
  BY_FORM.forEach((C, i) => hangTwins(C, (k) => SETS[i].compileClip(CLIPS[k].keys.map(([t, pose]) => ({ t, ...pose })), CLIPS[k].dur, { hold: !!CLIPS[k].hold })));
}

// ---------------------------------------------------------------- the poses of the body he is drawn with (kit.drawnPoses)
const setOf = (A) => SETS[Math.min(SETS.length, Math.max(1, (A.player?.form ?? 1) | 0)) - 1];
/** (`own`: a clip's pose, which has just said what his left hand does; any other leaves it hanging. On the staff that hand holds
 *  further back than the hilt of one blade has room for, and on the long blade's as far as its arm likes: drawnStaff.js, drawnGreat.js) */
const hands = (p, A, own = false) => {
  const L = A.leftHand;
  if (!own && L) L.k = L.at = 0;
  const form = A.player?.form ?? 1;
  p[P.offAt] = form === 3 ? DIM.offGrip - staff.POLE + (L?.at ?? 0) : form === 4 ? L?.at ?? 0 : 0;
  if (form > 2) A.gripMax = 0; // (a pole or a long hilt lies across the hands: no forearm is swung into its line, as one is into a light sword's)
};
export const DRAWN_POSES = Object.freeze({
  loco: (p, A) => { setOf(A).duelLoco(p, A); hands(p, A); },
  duel: (p, A) => { setOf(A).duelClip(p, A); hands(p, A, true); },
  glide: (p, A) => { glidePose(p, A); hands(p, A); },
});
