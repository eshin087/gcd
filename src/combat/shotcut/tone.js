// Whose fire it is (ADR-shot-cut): a boss's shot burns in his own colour whatever becomes of it, cut, flying on or going back
// at him. The fire field knows that colour already (each boss's own code sets the `void` slot's palette, render/firePalettes.js); the letters,
// lines, lights and strokes that go with it are kept here, written down once in Tian Lei's gold (the owner picked them on him) and
// painted anew, in place, when it is somebody else's.
import { FIRE_PALETTES } from '../../render/firePalettes.js';

const GOLD = FIRE_PALETTES.gold, all = [];
export const RIM = 0, LOW = 1, BODY = 2, HOT = 3, HEART = 4; // the five colours of a palette (its `stops`)

/** A colour of his: `gold` as it is in gold, after stop `stop` of the palette. The triple to use (always the same one); its first `at` numbers are
 *  no colour. */
export function own(gold, stop, at = 0) {
  const c = [...gold];
  all.push({ c, gold, stop, at, top: Math.max(...gold.slice(at)) });
  return c;
}

/** The palette of the picture's strokes that is his (cinematic/strokes.js `names`). */
export const INK = { body: 2 };
const STROKES = ['fire', 'void', 'gold', 'foxfire', 'moon', 'code', 'pearl', 'moonWarm', 'glare', 'glareDeep', 'azure', 'crimson', 'saint', 'foundry', 'steel'];

let now = GOLD;
/** Paint them in the palette `pal` (none: gold). */
export function paint(pal) {
  if (!pal?.stops) pal = GOLD;
  if (pal === now) return;
  now = pal;
  // (a spell with a dark heart is no light: its body is)
  const S = pal.stops, lit = Math.max(...S[HEART]) > Math.max(...S[BODY]);
  for (const o of all) {
    if (pal === GOLD) {
      for (let i = o.at; i < o.gold.length; i++) o.c[i] = o.gold[i];
      continue;
    }
    const s = S[lit ? o.stop : Math.min(o.stop, BODY)], m = o.top / Math.max(...s, 1e-3), pale = !lit && o.stop > BODY ? 0.6 : 0;
    for (let i = 0; i < 3; i++) o.c[o.at + i] = m * (s[i] + (Math.max(...s) - s[i]) * pale);
  }
  let best = Infinity;
  const hue = (p) => p.stops[BODY].map((v) => v / Math.max(...p.stops[BODY])), h = hue(pal);
  STROKES.forEach((name, i) => {
    const q = FIRE_PALETTES[name];
    if (!q || (pal === GOLD && name !== 'gold')) return;
    const g = hue(q), d = q === pal ? -1 : Math.hypot(g[0] - h[0], g[1] - h[1], g[2] - h[2]);
    if (d >= best) return;
    best = d;
    INK.body = i;
  });
}
