import { CLIP_STEP } from '../../player/clipStep.js';
import { lookOf } from './lookSwitch.js';
import { BODY } from './bossBodyTuning.js';

// Which pieces of the bosses' body are on (`?bossBody=`; what each one is: bossBody.js) and the step numbers they give a clip.
//
// Kept apart from bossBody.js because it must never import the hero. The hero's model waits for its parts while it loads
// (a top-level await, player/tripoModel.js), realise.js is read by modules that load late and by the wyrm's attacks, and the hero's
// files import each other in a circle. In the one-file build a wait inside a circle that loads late waits for itself: the page
// stays on its loading screen for ever, with no error, while every test and the dev page are fine (tests/pagecheck.mjs 10).

const NONE = Object.freeze({ chain: false, turn: false, lunge: false, joins: false, ground: false, steps: false, foot: false, hold: false, any: false, how: BODY.how.a });
const PIECES = Object.keys(NONE).filter((k) => k !== 'any' && k !== 'how');
const parsed = new Map();
/** The pieces that are on (read live): `?bossBody=a` all of them, `b` all of them with the larger lean and shift
 *  (BODY.how), a comma list some (`chain,b`: that piece, with b's lean), '0' none. */
export function bodyPieces() {
  const v = lookOf('bossBody', '0');
  let o = parsed.get(v);
  if (!o) {
    const s = String(v).toLowerCase(), all = s === 'a' || s === 'b' || s === 'all', list = s.split(',');
    o = { any: false, how: list.includes('b') ? BODY.how.b : BODY.how.a };
    for (const k of PIECES) if ((o[k] = all || list.includes(k))) o.any = true;
    parsed.set(v, (o = o.any ? Object.freeze(o) : NONE));
  }
  return o;
}

/** The step numbers a reaction's clip plants its feet with (anim.js _feetClip `steps`), or null: as before. */
export function reactSteps(kitId, kind) {
  const S = BODY.steps;
  if (!bodyPieces().steps || !S.kinds.has(kind) || S.leave[kitId]?.has(kind)) return null;
  return S.how;
}

/** The step numbers a move's clip plants its feet with (realise.js), or null: CLIP_STEP, as before. */
export function strikeSteps() {
  const on = bodyPieces();
  return on.lunge ? BODY.lunge.how : on.ground ? GROUND_STEP : null;
}
const GROUND_STEP = Object.freeze({ ...CLIP_STEP, reach: BODY.ground.reach, roll: BODY.ground.roll });
