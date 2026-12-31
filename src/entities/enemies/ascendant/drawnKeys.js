import { TELL } from '../../../combat/rules.js';
import { SETS, WAIT, clamp, clock, made } from './drawnFrame.js';
import { PUNCH, KICK, BODY, balance } from './drawnBlows.js';
import { kiMaker, RECOVER, ascend } from './drawnKi.js';
import { TUNING } from './tuning.js';
import { KNELT } from './drawnClips.js';

// WHICH OF TIAN LEI'S BEATS IS DRAWN BY WHAT (drawnFrame.js): makeRealise asks `each` for the drawn keys of every beat, `moves` for
// what belongs to one move alone. A beat with no maker here keeps the keys the fight plays.

/** The maker of beat `def`: a function of its context (below) that gives [[s from the contact, pose], ...]. */
function maker(def) {
  const ki = kiMaker(def), mo = def.mo;
  if (ki || !mo) return ki;
  if (mo.fam === 'punch') return def.cast?.kind === 'ringBreaker' ? (c) => PUNCH.hammer(c, { down: true }) : def.snap && mo.kind === 'jab' ? PUNCH.snapJab : mo.left ? (mo.kind === 'hook' ? PUNCH.leadHook : null) : PUNCH[mo.kind];
  if (mo.fam === 'kick') return mo.left && mo.kind !== 'sweep' ? null : KICK[mo.kind];
  return mo.left ? null : BODY[mo.fam];
}

/** What a move's beats know of each other: one context a beat, kept with the realised list. */
const acts = new WeakMap();
function contextOf(of, b, beats, phase) {
  const { i, keysOf, moveOf } = of;
  let L = acts.get(beats);
  if (!L) acts.set(beats, (L = new Map()));
  let c = L.get(b);
  if (c) return c;
  const mo = b.def.mo, tell = mo?.tell ?? b.def.tell, n = beats[beats.indexOf(b) + 1] ?? null, W = WAIT[i], move = moveOf(b.def);
  c = {
    i, b, beats, phase, tell, n, old: keysOf(b.def), sign: !!(mo?.sign ?? b.def.blink?.sign), start: b === beats[0], last: !n, b4: beats[beats.indexOf(b) - 1] ?? null, bal: balance(i),
    form: Math.min(...[move?.phase ?? i + 1].flat()) - 1, w: { r: W.r, l: W.l, lead: W.lead }, first: (x) => first(of, x, beats, phase),
    after: move && !move.recoveryKeys?.length ? move.recovery * TUNING.recoveryScale[clamp(phase, 1, 3) - 1] : 0,
  };
  c.held = (tell === TELL.BLUE || tell === TELL.RED) && !mo?.step && !c.sign;
  c.T = clock(c);
  L.set(b, c);
  return c;
}
const raw = (c) => (c.raw ??= maker(c.b.def)?.(c) ?? []);
/** When the first pose of beat `b` is due (s of the clip). */
function first(of, b, beats, phase) {
  const k = raw(contextOf(of, b, beats, phase));
  return k.length ? b.impact + Math.min(...k.map(([s]) => s)) : b.at(Math.min(0.4, b.def.cock ?? 0.4));
}

/** For makeRealise and the kit: the drawn keys of form `i` (0..2). `keysOf(def)`: the keys the fight plays in a beat; `moveOf(def)`:
 *  the move it is of. */
export function drawnFor(i, keysOf, moveOf) {
  const D = SETS[i], of = { i, moveOf, keysOf: (def) => { const k = keysOf(def); return (Array.isArray(k) ? k : k?.keys) ?? def.keys ?? []; } };
  const up = { beats: [(old, b) => made(D, b, ascend(KNELT)(old, b))] };
  return {
    ...D, set: () => D,
    each: (old, b, beats, phase) => { const k = raw(contextOf(of, b, beats, phase)); return k.length ? made(D, b, k) : null; },
    moves: { ascend2: up, ascend3: up, ...Object.fromEntries(Object.entries(RECOVER).map(([n, recovery]) => [n, { recovery }])) },
  };
}
export const drawnPoses = (form) => SETS[clamp(form | 0, 1, SETS.length) - 1];
