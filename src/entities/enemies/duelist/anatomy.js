import { lookOf } from './lookSwitch.js';

// THE BOSSES' ANATOMY (`?anatomy=0|a|twin|<pieces>`, the Lab's LOOKS row; ADR-boss-anatomy): which pieces of the overhaul of
// how the bosses are built and move are on. `a` ships (the owner's pick, 2026-12-25); '0' draws every boss exactly as before it.
// What it changes is DRAWN: each duelist gets a second animator on the same skeleton (drawnBody.js) and the pose the fight is played on (hurt
// spheres, where a shot leaves, the blade a parry meets) stays the old one, frame for frame.
//
//   walk    he walks: full strides, his hips and shoulders against each other, his feet either side of his line (walk.js)
//   stand   he stands on one leg and the other, never as one block
//   poses   his moves' own new keys, on the same clock (a clip's `drawn` twin; realise.js)
//   contact a blow meets him once: the blade arrives on him in the frame of the hit, and nothing of his body jumps there
//   trunk   hips before chest before arms: spins, leaps, recoveries, a turn round, a held pose that still lives
//   arms    the collarbone goes with a long reach, no elbow locks, no arm through his own body
//   legs    his feet read the move ahead (footwork.js), knees over their feet, a stance that carries him
//   feet    the heel lifts and the toe pushes; a drawn sole lies on the floor, not in it
//   react   a blow goes through him from where it lands
//   cloth   capes, coats, scarves and tails that hang, swing and stay out of the floor
//   selves  Wen Yao's paper selves: the same body as his
//   wyrm    Vaelgrim's own pieces (dragon/)
//   hauler  the Hauler's own (hauler/)
//
// `a` is all of them, a comma list some, `twin` none of them with the second animator running: the figure must be the old
// one to the last digit (tests/integration/anatomy.mjs).
//
// This file must never import the hero (bodyPieces.js says why): realise.js, the wyrm and the Hauler read it.

const PIECES = Object.freeze(['walk', 'stand', 'poses', 'contact', 'trunk', 'arms', 'legs', 'feet', 'react', 'cloth', 'selves', 'wyrm', 'hauler']);
const NONE = Object.freeze({ ...Object.fromEntries(PIECES.map((k) => [k, false])), any: false, body: false });
const parsed = new Map([['0', NONE]]);

/** The pieces that are on (read live; a frozen object): each of PIECES, `any` of them, and `body`: the duelists' second
 *  animator runs. */
export function anatomy() {
  const v = lookOf('anatomy', '0');
  let o = parsed.get(v);
  if (!o) {
    const s = String(v).toLowerCase(), all = s === 'a' || s === 'all', list = s.split(',');
    o = { ...NONE };
    for (const k of PIECES) if ((o[k] = all || list.includes(k))) o.any = true;
    o.body = list.includes('twin') || PIECES.some((k) => o[k] && k !== 'wyrm' && k !== 'hauler' && k !== 'selves');
    parsed.set(v, Object.freeze(o));
  }
  return o;
}
