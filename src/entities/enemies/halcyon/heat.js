import { lookOf } from '../duelist/lookSwitch.js';

// HIS EYES' HEAT, ITS COLOUR (`?halHeat=0|a|b`; ADR-halcyon-colours: the owner picked a, 2026-12-01, lookSwitch
// PICKED; '0' the crimson before). Colour only: where a beam is lit, what it hits, when, its tells (glare.js,
// the blue / red cues COMBAT.md gives them) are untouched. An option swaps, together:
//   the fire field's void slot (fx.js HalFx: his eyes, his beams, the Falling Sky's ring, the screens from
//   phase 2), the lights his heat casts, the eyes' own material (look.js), the sparks and the shimmer off a
//   beam and its molten spot on the floor (fxEyes.js), and the strokes along Scorched Avenue's line.
//   a  WHITE-GOLD: an amber rim, a pale gold body, a white heart (no red in it).
//   b  WHITE-HOT: a pale steel-white body, never blue, with a hot straw-white heart.
// '0' returns null everywhere: every caller keeps today's numbers.

export const halHeatNow = () => {
  const o = lookOf('halHeat', '0');
  return HEAT[o] ? o : '0';
};

/** The option's colours, or null for '0'. */
export const heatOf = () => HEAT[halHeatNow()] ?? null;

const HEAT = {
  a: {
    pal: {
      stops: [[0.5, 0.26, 0.03], [1.3, 0.82, 0.14], [2.1, 1.6, 0.5], [2.8, 2.45, 1.4], [3.2, 3.1, 2.7]],
      hdr: 0.6, fill: 0.08, back: [0.5, 0.8], lick: 0.35, erode: 0.6, boil: 12, warp: 0.5, haze: [1.0, 0.82, 0.42],
    },
    light: [1.0, 0.78, 0.36],
    eyes: { fill: [1.0, 0.78, 0.3], ink: [1.6, 1.3, 0.6], em: [1.4, 1.05, 0.4] },
    spark: [3.4, 2.6, 1.2], sparkEnd: [0.6, 0.32, 0.05],
    shim: [1.6, 1.3, 0.6], shimEnd: [0.3, 0.2, 0.05],
    mark: [3.0, 2.1, 0.6], markEnd: [0.8, 0.4, 0.06],
  },
  b: {
    pal: {
      stops: [[0.34, 0.33, 0.32], [1.15, 1.13, 1.08], [2.0, 1.98, 1.9], [2.8, 2.7, 2.3], [3.3, 3.1, 2.4]],
      hdr: 0.6, fill: 0.08, back: [0.5, 0.8], lick: 0.35, erode: 0.6, boil: 12, warp: 0.5, haze: [0.9, 0.88, 0.84],
    },
    light: [0.95, 0.93, 0.88],
    eyes: { fill: [1.0, 0.98, 0.92], ink: [1.6, 1.55, 1.4], em: [1.4, 1.35, 1.15] },
    spark: [3.3, 3.1, 2.4], sparkEnd: [0.5, 0.45, 0.35],
    shim: [1.5, 1.45, 1.35], shimEnd: [0.25, 0.24, 0.22],
    mark: [2.8, 2.7, 2.4], markEnd: [0.5, 0.48, 0.42],
  },
};
