// Some moves draw a blow from two or three as they start, or leave one out now and then (`pick` and `chance` in a boss's move
// table; duelist/realise.js). A review shows each of them, in both builds alike: the move is realised from one throw of the dice
// after another until it has the blows that are asked for. stage.js uses this in the page, tests/bosslabcheck.mjs without one.

/** A throw of the dice by number: the same numbers every time, and none taken from the page's own. */
const thrown = (k) => () => {
  k = (k + 0x6d2b79f5) | 0;
  let t = Math.imul(k ^ (k >>> 15), 1 | k);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** The different blows a beat is drawn from (one that stands twice in the list only comes twice as often). */
const from = (beat) => [...new Set(beat?.pick ?? [])];
/** Which of them each drawn blow of a realised move is, in order. null: a blow was left out. */
export function drawn(act) {
  const table = act.def.beats ?? [];
  if (!act.def.streak && table.some((_, i) => !act.beats.some((b) => b.index === i))) return null;
  return act.beats.filter((b) => table[b.index]?.pick).map((b) => from(table[b.index]).indexOf(b.def));
}

/** A kit's `realise` that draws the `n`th of each (0: the first; past the last it begins again) and leaves nothing out. */
export const drawing = (realise, n) => (name, phase, rnd, opts) => {
  for (let k = 0; k < 5000; k++) {
    const act = realise(name, phase, thrown(k), opts);
    if (!act) return act;
    const is = drawn(act), of = act.beats.map((b) => from(act.def.beats?.[b.index]).length).filter(Boolean);
    if (is && is.every((i, j) => i === n % of[j])) return act;
  }
  throw Error(`${name} never came out with its blows drawn as asked (${n})`);
};
