// THE REFINEMENT PASS (ADR-hero-refine; the owner's brief, 2026-12-26: "another comprehensive refinement pass on gcd's
// character animations"). One switch for each thing the brief names. The game opens with the ninth round, every part of which the
// owner accepted (2026-12-29); '0' is the motion before:
//   ?cleanJoin=a  a cut that is drawn as a fitted take (motion/) leaves nothing of the clip its hits are read from to show:
//                 the same first heavy after a running or rolling light too (combat.js heavyAfter), the next clip itself
//                 from its first frame (anim.js play), the crossing of two blades solved on the drawn figure (duelContact.js)
//   ?heroStance=a the stance he takes locked on and the guard he blocks from, redrawn (heroStance.js)
//   ?lockRun=a    the run with a foe locked on, every direction: all of him, not only his legs (lockRun.js)
//   ?cloak=a      the drawn cloak hangs and blows as cloth instead of standing off him on three boards (motion/cloak.js)
//   ?thrust=a     the thrusts go straight ahead and the running light's cut goes level: the body put behind them (motion/level.js)
// `?refine=0` turns every one of them off, `?refine=a` a whole round on; a switch of its own beside it wins (`?refine=b&cloak=0`).
// Only the hero the game ships with opens with it: the other outfits (`?heroLook=`) and `?heroMotion=0` keep the motion they were
// fitted to, and so do the suites that build the game with no address.
// The second round (what the owner asked for after the first, 2026-12-27: the stance and guard before, made better, the cloak
// as it was in motion, another right arm for the locked run, no twist in the arm of the thrusts) is each switch's `b`; `a` stays as it
// was shown. `?refine=b` turns the whole round on: the clean joins, which they accepted, are its `a`.
// The third round (their notes on the second: the stance and the guard back in their own poses with the sword held straight
// and better feet, the left arm of the run backward, the right arm of the rolling light, the flat of the charged blade to his
// sides) is `c`. What they accepted of the second stays its `b`: the cloak, the run ahead and sideways, the running light.
// The fourth round (their notes on the third: its stance accepted; the guard and the four thrusts back as they were, the guard's
// sword arm a little lower, the thrusts only level and without a twist; the cloak's lower half as he backs off) is `d`: the
// guard and the thrusts are `d`, the cloak `c`, the run stays `c`. `?heroStance=e` beside it: the same guard, his feet staying
// where he stands.
// The fifth round (their notes on the fourth: the feet of that guard accepted; its sword too steep as the player sees it and
// its sword arm; the left forearm and hand as he stops backing off; the sword hand of the four thrusts as it was) is `e`: the
// guard is `f`, the run `d`, the thrusts `e`. `?heroStance=g` beside it: the guard half as far down.
// The sixth round (their notes on the fifth: the guard between that one and the original; the left hand and wrist as he stops
// backing off; the sword arm of the thrusts must not turn, and goes out straight behind the blade) is `f`: the guard is `h`, the
// run `e`, the thrusts `f`. `?heroStance=i` beside it: the guard a little steeper.
// The seventh round (their notes on the sixth: that steeper guard, the run and three of the thrusts accepted; the arm of the
// rolling light still too high, the running charge's is the one they mean) is `g`: the guard is `i`, the thrusts `g`.
// The eighth round (their notes on the seventh: all of it accepted but two; the sword went once round him between a second heavy
// and the charge it is held into; and with no foe locked on they keep the guard as it was) is `h`: the joins are `b`, the guard `j`.
// The ninth round (their notes on the eighth: the guard accepted; he stutters on the way into a charge, and out of the second
// heavy it goes too fast) is `i`: the joins are `c`. A held heavy and its charge are one motion (motion/clock.js, motion/carry.js).
import { searchLook } from './gear/gameLook.js';

const IDS = Object.freeze({ cleanJoin: ['a', 'b', 'c'], heroStance: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'], lockRun: ['a', 'b', 'c', 'd', 'e'], cloak: ['a', 'b', 'c'], thrust: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] });
const ROUND = Object.freeze({
  a: { cleanJoin: 'a', heroStance: 'a', lockRun: 'a', cloak: 'a', thrust: 'a' },
  b: { cleanJoin: 'a', heroStance: 'b', lockRun: 'b', cloak: 'b', thrust: 'b' },
  c: { cleanJoin: 'a', heroStance: 'c', lockRun: 'c', cloak: 'b', thrust: 'c' },
  d: { cleanJoin: 'a', heroStance: 'd', lockRun: 'c', cloak: 'c', thrust: 'd' },
  e: { cleanJoin: 'a', heroStance: 'f', lockRun: 'd', cloak: 'c', thrust: 'e' },
  f: { cleanJoin: 'a', heroStance: 'h', lockRun: 'e', cloak: 'c', thrust: 'f' },
  g: { cleanJoin: 'a', heroStance: 'i', lockRun: 'e', cloak: 'c', thrust: 'g' },
  h: { cleanJoin: 'b', heroStance: 'j', lockRun: 'e', cloak: 'c', thrust: 'g' },
  i: { cleanJoin: 'c', heroStance: 'j', lockRun: 'e', cloak: 'c', thrust: 'g' },
});
/** The Lab's words for them (dev/lab.js, its `refine` row): what the button says, what the switch does. */
export const REFINE_NAMES = Object.freeze({
  heroStance: ['stance', 'the stance he takes locked on and the guard he blocks from, redrawn'],
  lockRun: ['run', 'the run with a foe locked on, every direction: all of him, not only his legs'],
  cloak: ['cloak', 'the cloak hangs and blows as cloth, close to his legs'],
  thrust: ['thrust', "the thrusts go straight ahead, the running light's cut level"],
  cleanJoin: ['joins', 'no old clip shows through between two moves'],
});
/** The round the game opens with (the owner's pick, 2026-12-29). */
export const REFINE_DEFAULT = 'i';
const chosen = {};
{
  let q = null;
  try {
    q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  } catch { /* no address: the motion before */ }
  const asked = q?.get('refine'), ships = !!q && searchLook(location.search) === 'tripo' && q.get('heroMotion') !== '0';
  const all = asked === '0' ? null : Object.hasOwn(ROUND, asked ?? '') ? ROUND[asked] : ships ? ROUND[REFINE_DEFAULT] : null;
  for (const [name, ids] of Object.entries(IDS)) {
    const own = q?.get(name);
    chosen[name] = own === '0' || ids.includes(own) ? own : all?.[name] ?? '0';
  }
}
/** The option a switch of the pass stands at ('0': the motion before). */
export const refined = (name) => chosen[name] ?? '0';
/** Whether it stands at this option or at a later one: what one round mended, the next ones keep. */
export const since = (name, id) => refined(name) >= id;
export const REFINE_IDS = IDS;
/** What `?refine=<id>` turns on, switch by switch. */
export const REFINE_ROUND = ROUND;
/** Set one live (the Lab, the tests); false for an unknown name or option. */
export function setRefined(name, id) {
  if (!Object.hasOwn(IDS, name) || (id !== '0' && !IDS[name].includes(id))) return false;
  chosen[name] = id;
  return true;
}
