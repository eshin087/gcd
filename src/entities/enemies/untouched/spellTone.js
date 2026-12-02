import { lookOf } from '../duelist/lookSwitch.js';

// Bai Wuji's spells in ONE colour family of his own (`?wjSpells=a|b|c`; '0' = the blue pull, the red push
// and the violet beam as they shipped, the default until the owner picks). Live: read every draw.
//
// Each family keeps the three spells apart by weight, not by hue: the PULL is the family's light body,
// the PUSH its deep body round a dark core, the BEAM (the Null and the realm's edge) its palest body round
// a dark heart (an erasure). With a family on, the three print in the fire field's VOID slot (fx.js swaps
// the slot's palette per spell); the FIRE slot stays the engine's, so the red cues (the fire kind at a low
// heat) read as they always do. What stays red on purpose: the floor's telegraphs of a red-cued spell
// (the Cast's ring, the Null line's inner stroke), Dark Spark, the realm's red stretch, the fall marks.
// His eyes take the family's pull colour too (they print in the same slot).
//
// Per family: `pal` the fire-field palettes (render/firePalettes.js format) by slot name ('azure' the
// pull and his rest, 'wjPush' the push, 'violet' the beam); `g` the glyph particles' [colour, end] per
// spell; `l` the lights per spell; `eyes` the eye mesh's light (look.js: fill, ink, emissive).
const P = (stops, haze, o = {}) => ({ stops, hdr: 0.6, fill: 0.07, back: [0.5, 0.8], lick: 0.3, erode: 0.7, boil: 11, warp: 0.6, haze, ...o });

export const SPELL_TONES = Object.freeze({
  // a MOON: a cold moon-white pull, a push of pale rim round a dark core, a white beam with a black heart
  a: {
    pal: {
      azure: P([[0.2, 0.22, 0.3], [0.6, 0.64, 0.78], [1.25, 1.3, 1.5], [2.0, 2.05, 2.3], [2.9, 2.95, 3.1]], [0.72, 0.76, 0.9]),
      wjPush: P([[0.42, 0.44, 0.54], [1.2, 1.24, 1.4], [1.5, 1.52, 1.66], [0.5, 0.5, 0.58], [0.1, 0.1, 0.13]], [0.7, 0.72, 0.82], { lick: 0.5, erode: 0.75, boil: 12 }),
      violet: P([[0.5, 0.52, 0.62], [1.45, 1.5, 1.7], [2.1, 2.15, 2.4], [0.7, 0.7, 0.8], [0.08, 0.08, 0.1]], [0.8, 0.82, 0.95], { lick: 0, erode: 0.35, boil: 13, warp: 0.35 }),
    },
    g: { pull: [[1.6, 1.65, 1.9], [0.24, 0.26, 0.34]], push: [[2.1, 2.1, 2.3], [0.06, 0.06, 0.08]], beam: [[1.8, 1.82, 2.1], [0.12, 0.12, 0.16]] },
    l: { pull: [0.8, 0.84, 0.95], push: [0.9, 0.9, 0.96], beam: [0.86, 0.88, 1.0] },
    eyes: { fill: [1.3, 1.35, 1.55], ink: [1.4, 1.45, 1.6], em: [1.2, 1.25, 1.45] },
  },
  // b BONE AND INK (his coat's colours): an ivory pull, a sepia-ink push round an ivory heart, an ivory
  // beam with an ink core
  b: {
    pal: {
      azure: P([[0.3, 0.26, 0.18], [0.82, 0.74, 0.56], [1.45, 1.36, 1.1], [2.2, 2.1, 1.8], [3.0, 2.95, 2.7]], [0.9, 0.84, 0.7]),
      wjPush: P([[0.3, 0.22, 0.13], [0.7, 0.5, 0.3], [1.05, 0.82, 0.54], [1.9, 1.72, 1.38], [2.9, 2.8, 2.5]], [0.75, 0.62, 0.45], { lick: 0.5, erode: 0.75, boil: 12 }),
      violet: P([[0.5, 0.46, 0.36], [1.4, 1.3, 1.05], [2.0, 1.9, 1.6], [0.75, 0.66, 0.5], [0.12, 0.1, 0.08]], [0.9, 0.85, 0.72], { lick: 0, erode: 0.35, boil: 13, warp: 0.35 }),
    },
    g: { pull: [[1.8, 1.65, 1.3], [0.3, 0.26, 0.18]], push: [[1.6, 1.2, 0.75], [0.12, 0.08, 0.05]], beam: [[2.0, 1.88, 1.55], [0.14, 0.12, 0.09]] },
    l: { pull: [0.95, 0.88, 0.72], push: [0.9, 0.72, 0.5], beam: [0.98, 0.92, 0.78] },
    eyes: { fill: [1.4, 1.28, 1.0], ink: [1.5, 1.38, 1.1], em: [1.3, 1.18, 0.9] },
  },
  // c COLD JADE (celadon, greyer and colder than the fox's foxfire): a celadon pull, a deep jade push
  // round a dark core, a pale jade beam with a dark heart
  c: {
    pal: {
      azure: P([[0.08, 0.22, 0.15], [0.3, 0.66, 0.46], [0.66, 1.28, 0.92], [1.35, 2.0, 1.6], [2.4, 2.9, 2.55]], [0.55, 0.88, 0.7]),
      wjPush: P([[0.04, 0.2, 0.12], [0.12, 0.6, 0.34], [0.3, 1.05, 0.6], [0.2, 0.42, 0.28], [0.04, 0.08, 0.06]], [0.4, 0.75, 0.55], { lick: 0.5, erode: 0.75, boil: 12 }),
      violet: P([[0.3, 0.5, 0.4], [0.9, 1.5, 1.15], [1.5, 2.2, 1.8], [0.4, 0.62, 0.5], [0.05, 0.09, 0.07]], [0.6, 0.9, 0.75], { lick: 0, erode: 0.35, boil: 13, warp: 0.35 }),
    },
    g: { pull: [[0.8, 1.7, 1.15], [0.1, 0.28, 0.18]], push: [[0.5, 1.5, 0.85], [0.03, 0.1, 0.06]], beam: [[1.2, 2.0, 1.55], [0.06, 0.14, 0.1]] },
    l: { pull: [0.55, 0.9, 0.68], push: [0.4, 0.8, 0.55], beam: [0.66, 0.95, 0.8] },
    eyes: { fill: [0.6, 1.3, 0.9], ink: [0.7, 1.4, 1.0], em: [0.5, 1.2, 0.8] },
  },
});

/** The family the spells draw in now, or null (`0`: the blue, red and violet as shipped). */
export function spellTone() {
  return SPELL_TONES[lookOf('wjSpells', '0')] ?? null;
}
/** The option's key ('0' when none), for caches that must notice a live switch. */
export function spellToneKey() {
  const k = lookOf('wjSpells', '0');
  return SPELL_TONES[k] ? k : '0';
}
